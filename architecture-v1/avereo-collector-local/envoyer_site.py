"""Prépare une copie des contenus d'UN site collecté, puis l'envoie dans un dossier privé en ligne.

    python envoyer_site.py --donnees "<dossier des données>"                       prépare l'archive seulement
    python envoyer_site.py --donnees "<dossier des données>" --serveur <alias SSH>  prépare puis envoie

La base envoyée est neuve : elle ne contient que la source demandée, jamais les autres formations ni les
chemins du poste. L'envoi utilise ssh et scp ; l'adresse et la clé restent dans la configuration SSH du poste.
"""
import argparse
import hashlib
import io
import json
import re
import sqlite3
import subprocess
import sys
import tarfile
import tempfile
from datetime import datetime
from pathlib import Path

import indexer
import web_schema
from collecter_site import Stop, load_sites, pick_site

REMOTE = 'private/collector-preprod'  # sous le dossier personnel du compte, hors des dossiers publiés
SSH = ['-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=yes', '-o', 'ConnectTimeout=30']


class Failure(Exception):
    """Échec expliqué à l'utilisateur."""


def _relative(path):
    """« PAGES/00012_v1.html » à partir du chemin complet, quel que soit le séparateur du poste."""
    return '/'.join(re.split(r'[\\/]', path)[-2:]) if path else path


def export(data_dir, code, dossier, target):
    """Écrit la base réduite dans `target` ; renvoie les fichiers à joindre (nom relatif -> chemin)."""
    folder = data_dir / dossier
    origin = sqlite3.connect(indexer.db_path(data_dir).as_uri() + '?mode=ro', uri=True)
    origin.row_factory = sqlite3.Row
    copy = indexer.connect(target)
    web_schema.ensure(copy)
    files = {}

    def insert(table, row, **changes):
        values = {**dict(row), **changes}
        copy.execute(f'INSERT INTO {table} ({", ".join(values)}) VALUES ({", ".join("?" * len(values))})',
                     list(values.values()))

    def attach(path):
        name = _relative(path)
        if name:
            files[name] = folder / name
        return name
    try:
        source = origin.execute('SELECT * FROM sources WHERE code = ?', (code,)).fetchone()
        if source is None:
            raise Failure(f'Source inconnue : {code}')
        insert('sources', source, actif=0)  # la copie en ligne ne collecte pas
        for table in ('autorisations', 'pages', 'runs'):
            for row in origin.execute(f'SELECT * FROM {table} WHERE source_id = ? ORDER BY id', (source['id'],)):
                insert(table, row, **({'chemin_brut': attach(row['chemin_brut'])} if table == 'pages' else {}))
        for doc in origin.execute('SELECT * FROM documents WHERE source_id = ? AND source = ? ORDER BY id',
                                  (source['id'], code)).fetchall():
            twin = doc['duplicate_of'] is not None
            insert('documents', doc, path=attach(doc['path']), duplicate_of=None,
                   reason='identique à un document local non envoyé' if twin else doc['reason'])
            for row in origin.execute('SELECT * FROM versions WHERE document_id = ? ORDER BY id', (doc['id'],)):
                insert('versions', row, chemin_brut=attach(row['chemin_brut']))
            for row in origin.execute('SELECT text, title, context, doc_id, loc, page FROM passages WHERE doc_id = ? '
                                      'ORDER BY rowid', (doc['id'],)):
                insert('passages', row)
        for row in origin.execute('SELECT v.* FROM visuels v JOIN pages p ON p.id = v.page_id WHERE p.source_id = ? '
                                  'ORDER BY v.id', (source['id'],)):
            insert('visuels', row, chemin=attach(row['chemin']))
        copy.commit()
        copy.execute('VACUUM')
        if copy.execute('PRAGMA integrity_check').fetchone()[0] != 'ok':
            raise Failure('La copie de la base est abîmée : rien n’est envoyé.')
    finally:
        origin.close()
        copy.close()
    missing = [name for name, path in files.items() if not path.is_file()]
    if missing:
        raise Failure(f'{len(missing)} fichiers de la base sont introuvables sur le disque : rien n’est envoyé.')
    return files


def prepare(data_dir, code=None):
    """Crée l'archive dans 90_EXPORTS/ENVOIS ; renvoie (chemin, bilan)."""
    data_dir = Path(data_dir).resolve()
    sites = load_sites(data_dir)
    code = pick_site(sites, code)
    if not indexer.db_path(data_dir).is_file():
        raise Failure('Base introuvable dans le dossier des données.')
    stamp = datetime.now().strftime('%Y%m%d-%H%M%S')
    folder = data_dir / '90_EXPORTS' / 'ENVOIS'
    folder.mkdir(parents=True, exist_ok=True)
    archive = folder / f'collector-{code.lower()}-{stamp}.tar.gz'
    with tempfile.TemporaryDirectory() as temporary:
        base = Path(temporary) / 'index.sqlite'
        files = {**export(data_dir, code, sites[code]['dossier'], base), 'index.sqlite': base}
        sums = {name: hashlib.sha256(path.read_bytes()).hexdigest() for name, path in sorted(files.items())}
        manifest = ''.join(f'{value}  {name}\n' for name, value in sums.items()).encode('utf-8')
        with tarfile.open(archive, 'x:gz') as tar:
            for name, content in [('EMPREINTES.sha256', manifest)] + [(n, files[n].read_bytes()) for n in sums]:
                info = tarfile.TarInfo(f'{stamp}/{name}')
                info.size, info.mode, info.mtime = len(content), 0o600, int(datetime.now().timestamp())
                tar.addfile(info, io.BytesIO(content))
        conn = sqlite3.connect(base)
        try:
            counts = {table: conn.execute(f'SELECT COUNT(*) FROM {table}').fetchone()[0]
                      for table in ('documents', 'passages', 'visuels', 'versions')}
            sources = [row[0] for row in conn.execute('SELECT DISTINCT source FROM documents')]
        finally:
            conn.close()
    return archive, {'archive': archive.name, 'octets': archive.stat().st_size, 'fichiers': len(files), **counts,
                     'sources présentes': sources}


def _run(command, step):
    try:
        done = subprocess.run(command, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=1800)
    except FileNotFoundError:
        raise Failure(f'{command[0]} est introuvable sur ce poste.')
    except subprocess.TimeoutExpired:
        raise Failure(f'{step} : délai dépassé.')
    if done.returncode:
        raise Failure(f'{step} : {(done.stderr.strip().splitlines() or ["échec sans message"])[-1]}')
    return done.stdout


def send(archive, server):
    """Envoi sous un nom provisoire, contrôle de l'empreinte et des fichiers, puis bascule du lien « actuel »."""
    if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._-]*', server):
        raise Failure('Le serveur se désigne par son alias dans la configuration SSH du poste.')
    name, stamp = archive.name, re.search(r'(\d{8}-\d{6})\.tar\.gz$', archive.name)[1]
    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
    _run(['ssh', *SSH, server, f'umask 077 && mkdir -p {REMOTE}/archives {REMOTE}/versions && chmod 700 {REMOTE}'],
         'Connexion au serveur')
    _run(['scp', '-q', *SSH, str(archive), f'{server}:{REMOTE}/archives/{name}.partiel'], 'Envoi')
    script = (f'set -e; umask 077; cd {REMOTE}; echo "{digest}  archives/{name}.partiel" | sha256sum -c --quiet -; '
              f'test ! -e versions/{stamp}; mv archives/{name}.partiel archives/{name}; '
              f'tar -xzf archives/{name} -C versions; (cd versions/{stamp} && sha256sum -c --quiet EMPREINTES.sha256); '
              f'ln -sfn versions/{stamp} actuel; echo ENVOI_OK')
    if 'ENVOI_OK' not in _run(['ssh', *SSH, server, script], 'Contrôle sur le serveur'):
        raise Failure('Le serveur n’a pas confirmé l’envoi.')
    return f'~/{REMOTE}/actuel'


def main(argv=None):
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding='utf-8', errors='replace')
    parser = argparse.ArgumentParser(description='Copie en ligne d’un site collecté')
    parser.add_argument('--donnees', type=Path, required=True)
    parser.add_argument('--source', help='code de la source ; inutile si un seul site est réglé')
    parser.add_argument('--serveur', help='alias SSH ; sans lui, rien n’est envoyé')
    args = parser.parse_args(argv)
    try:
        archive, summary = prepare(args.donnees, args.source)
        print(json.dumps(summary, ensure_ascii=False, indent=2))
        if not args.serveur:
            print(f'Archive prête, rien n’a été envoyé : {archive}')
            return
        if input('Envoyer cette archive sur le serveur ? (o/n) : ').strip().lower() not in ('o', 'oui'):
            print('Rien n’a été envoyé.')
            return
        print(f'Envoi réussi et contrôlé : {send(archive, args.serveur)}')
    except (Failure, Stop) as failure:
        raise SystemExit(f'Arrêt : {failure}')


if __name__ == '__main__':
    main()
