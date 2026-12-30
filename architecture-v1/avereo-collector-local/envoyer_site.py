"""Copie privée en ligne des contenus d'UN site collecté, limitée aux nouveautés.

    python envoyer_site.py --donnees "<dossier des données>"                       montre ce qui serait envoyé
    python envoyer_site.py --donnees "<dossier des données>" --serveur <alias SSH>  envoie, après confirmation

La base envoyée est neuve : elle ne contient que la source demandée, jamais les autres formations ni les
chemins du poste. Les fichiers déjà présents en local (doublons) et les chemins « non envoyés » de sites.json
restent sur le poste. Sur le serveur, chaque fichier est gardé une seule fois, sous son empreinte.
L'envoi utilise ssh et scp ; l'adresse et la clé restent dans la configuration SSH du poste.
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
from urllib.parse import urlsplit

import indexer
import web_schema
from collecter_site import Stop, load_sites, pick_site

REMOTE = 'private/collector-preprod'  # sous le dossier personnel du compte, hors des dossiers publiés
BATCH = 200 * 1024 ** 2                # taille visée d'un lot : un envoi interrompu reprend au lot suivant
SSH = ['-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=yes', '-o', 'ConnectTimeout=30']
# Échéance de l'accès au site : elle concerne le compte qui a collecté, pas les lecteurs de la copie.
ACCESS_END = re.compile(r"Cette formation est accessible jusqu['’]au\s*(?:<strong>\s*)?\d{1,2}(?:er)?\s+[^\W\d_]+\s+\d{4}"
                        r'\s+à\s+\d{1,2}\s*h\s*\d{2}(?:\s*</strong>)?[ \t]*\n?')


class Failure(Exception):
    """Échec expliqué à l'utilisateur."""


def _relative(path):
    """« PAGES/00012_v1.html » à partir du chemin complet, quel que soit le séparateur du poste."""
    return '/'.join(re.split(r'[\\/]', path)[-2:]) if path else path


def _kept_back(origin, source_id, prefixes):
    """Pages sous un chemin « non envoyé », avec les fichiers, images et liens trouvés sur elles."""
    rows = origin.execute('SELECT id, url, parent_id, type_unite FROM pages WHERE source_id = ?', (source_id,)).fetchall()
    kept = {row['id'] for row in rows if prefixes and urlsplit(row['url'])._replace(scheme='', netloc='').geturl().startswith(prefixes)}
    return kept | {row['id'] for row in rows if row['type_unite'] != 'LEARNING_RESOURCE' and row['parent_id'] in kept}


def export(data_dir, code, site, target):
    """Écrit la base réduite dans `target` ; renvoie les fichiers à joindre (nom relatif -> chemin)."""
    folder = data_dir / site['dossier']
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
        kept = _kept_back(origin, source['id'], site['non envoyés'])
        for table in ('autorisations', 'runs'):
            for row in origin.execute(f'SELECT * FROM {table} WHERE source_id = ? ORDER BY id', (source['id'],)):
                insert(table, row)
        documents = [doc for doc in origin.execute(
            'SELECT * FROM documents WHERE source_id = ? AND source = ? ORDER BY id', (source['id'], code))
            if doc['page_id'] not in kept]
        local = {doc['page_id'] for doc in documents if doc['status'] == 'DOUBLON'}
        for row in origin.execute('SELECT * FROM pages WHERE source_id = ? ORDER BY id', (source['id'],)):
            if row['id'] not in kept:
                insert('pages', row, parent_id=None if row['parent_id'] in kept else row['parent_id'],
                       chemin_brut=None if row['id'] in local else attach(row['chemin_brut']))
        for doc in documents:
            twin = doc['page_id'] in local
            insert('documents', doc, path=_relative(doc['path']) if twin else attach(doc['path']), duplicate_of=None,
                   reason='identique à un document local non envoyé' if twin else doc['reason'])
            for row in origin.execute('SELECT * FROM versions WHERE document_id = ? ORDER BY id', (doc['id'],)):
                insert('versions', row, chemin_brut=None if twin else attach(row['chemin_brut']))
            for row in origin.execute('SELECT text, title, context, doc_id, loc, page FROM passages WHERE doc_id = ? '
                                      'ORDER BY rowid', (doc['id'],)):
                insert('passages', row, text=ACCESS_END.sub('', row['text']))
        sent = {doc['id'] for doc in documents}
        for row in origin.execute('SELECT v.* FROM visuels v JOIN pages p ON p.id = v.page_id WHERE p.source_id = ? '
                                  'ORDER BY v.id', (source['id'],)):
            if row['page_id'] not in kept and (row['document_id'] is None or row['document_id'] in sent):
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


def _without_access_date(files, workspace):
    """Remplace les pages qui portent l'échéance par une copie sans elle ; renvoie leur nombre."""
    cleaned = 0
    for name, path in list(files.items()):
        if not name.endswith('.html'):
            continue
        text, found = ACCESS_END.subn('', path.read_bytes().decode('utf-8', errors='surrogateescape'))
        if found:
            files[name] = workspace / 'nettoyees' / name
            files[name].parent.mkdir(parents=True, exist_ok=True)
            files[name].write_bytes(text.encode('utf-8', errors='surrogateescape'))
            cleaned += 1
    return cleaned


def prepare(data_dir, workspace, code=None):
    """Base réduite et empreintes ; renvoie (fichiers, empreintes, bilan). Rien n'est écrit hors de `workspace`."""
    data_dir, workspace = Path(data_dir).resolve(), Path(workspace)
    sites = load_sites(data_dir)
    code = pick_site(sites, code)
    if not indexer.db_path(data_dir).is_file():
        raise Failure('Base introuvable dans le dossier des données.')
    base = workspace / 'index.sqlite'
    files = {**export(data_dir, code, sites[code], base), 'index.sqlite': base}
    if any(not re.fullmatch(r'[A-Za-z0-9_-]+/[A-Za-z0-9_.-]+|index\.sqlite', name) for name in files):
        raise Failure('Nom de fichier inattendu : rien n’est envoyé.')
    cleaned = _without_access_date(files, workspace)
    sums = {name: _digest(path) for name, path in sorted(files.items())}
    conn = sqlite3.connect(base)
    try:
        counts = {table: conn.execute(f'SELECT COUNT(*) FROM {table}').fetchone()[0]
                  for table in ('documents', 'passages', 'visuels', 'versions')}
        sources = [row[0] for row in conn.execute('SELECT DISTINCT source FROM documents')]
    finally:
        conn.close()
    return files, sums, {'fichiers': len(files), 'Mo': round(sum(p.stat().st_size for p in files.values()) / 1e6, 1),
                         **counts, 'sources présentes': sources,
                         'pages sans la date d’accès': cleaned, 'chemins non envoyés': list(sites[code]['non envoyés'])}


def _digest(path):
    digest = hashlib.sha256()
    with open(path, 'rb') as file:
        for block in iter(lambda: file.read(1024 * 1024), b''):
            digest.update(block)
    return digest.hexdigest()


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


def _batches(files):
    """Lots d'environ BATCH octets : listes de (empreinte, chemin)."""
    batch, size = [], 0
    for digest, path in files:
        weight = path.stat().st_size
        if batch and size + weight > BATCH:
            yield batch
            batch, size = [], 0
        batch.append((digest, path))
        size += weight
    if batch:
        yield batch


def check_server(server):
    if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._-]*', server):
        raise Failure('Le serveur se désigne par son alias dans la configuration SSH du poste.')


def missing_files(files, sums, server):
    """Fichiers que le serveur n'a pas encore : liste de (empreinte, chemin)."""
    check_server(server)
    present = set(_run(['ssh', *SSH, server, f'umask 077 && mkdir -p {REMOTE}/objets {REMOTE}/versions && '
                        f'chmod 700 {REMOTE} && ls {REMOTE}/objets'], 'Connexion au serveur').split())
    return [(digest, files[name]) for digest, name in {digest: name for name, digest in sums.items()}.items()
            if digest not in present]


def send(files, sums, missing, server, workspace, log=print):
    """Envoie les fichiers absents par lots contrôlés, assemble la version, la contrôle, puis bascule « actuel »."""
    check_server(server)
    stamp = datetime.now().strftime('%Y%m%d-%H%M%S')
    batches = list(_batches(missing))
    for number, batch in enumerate(batches, start=1):
        log(f'Lot {number}/{len(batches)} : {sum(path.stat().st_size for _, path in batch) / 1e6:.0f} Mo…')
        name = f'lot-{stamp}-{number}'
        archive = Path(workspace) / f'{name}.tar'
        with tarfile.open(archive, 'w') as tar:
            manifest = ''.join(f'{digest}  {digest}\n' for digest, _ in batch).encode('ascii')
            for item, path in [('LISTE', None), *batch]:
                info = tarfile.TarInfo(f'{name}/{item}')
                info.mode, info.size = 0o600, len(manifest) if path is None else path.stat().st_size
                with (io.BytesIO(manifest) if path is None else open(path, 'rb')) as content:
                    tar.addfile(info, content)
        _run(['scp', '-q', *SSH, str(archive), f'{server}:{REMOTE}/{name}.tar'], 'Envoi')
        archive.unlink()
        _remote(server, f'tar -xf {name}.tar; rm {name}.tar; (cd {name} && sha256sum -c --quiet LISTE); rm {name}/LISTE; '
                        f'mv {name}/* objets/; rmdir {name}')
    listing = Path(workspace) / 'EMPREINTES.sha256'
    listing.write_bytes(''.join(f'{digest}  {name}\n' for name, digest in sums.items()).encode('ascii'))
    folder = f'versions/{stamp}'
    _remote(server, f'mkdir {folder}')
    _run(['scp', '-q', *SSH, str(listing), f'{server}:{REMOTE}/{folder}/EMPREINTES.sha256'], 'Envoi de la liste')
    _remote(server, f'cd {folder}; mkdir PAGES VISUELS; while read -r h n; do ln ../../objets/$h $n; done < EMPREINTES.sha256; '
                    f'sha256sum -c --quiet EMPREINTES.sha256; cd ../..; ln -sfn {folder} actuel')
    return f'~/{REMOTE}/actuel'


def _remote(server, commands):
    if 'ETAPE_OK' not in _run(['ssh', *SSH, server, f'set -e; umask 077; cd {REMOTE}; {commands}; echo ETAPE_OK'],
                              'Contrôle sur le serveur'):
        raise Failure('Le serveur n’a pas confirmé l’étape.')


def main(argv=None):
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding='utf-8', errors='replace')
    parser = argparse.ArgumentParser(description='Copie en ligne d’un site collecté')
    parser.add_argument('--donnees', type=Path, required=True)
    parser.add_argument('--source', help='code de la source ; inutile si un seul site est réglé')
    parser.add_argument('--serveur', help='alias SSH ; sans lui, rien n’est envoyé')
    args = parser.parse_args(argv)
    try:
        with tempfile.TemporaryDirectory() as workspace:
            files, sums, summary = prepare(args.donnees, workspace, args.source)
            print(json.dumps(summary, ensure_ascii=False, indent=2))
            if not args.serveur:
                print('Rien n’a été envoyé.')
                return
            missing = missing_files(files, sums, args.serveur)
            size = sum(path.stat().st_size for _, path in missing) / 1e6
            print(f'À envoyer : {len(missing)} fichiers, {size:.1f} Mo. Les autres sont déjà sur le serveur.')
            if input('Envoyer ? (o/n) : ').strip().lower() not in ('o', 'oui'):
                print('Rien n’a été envoyé.')
                return
            print(f'Envoi réussi et contrôlé : {send(files, sums, missing, args.serveur, workspace)}')
    except (Failure, Stop) as failure:
        raise SystemExit(f'Arrêt : {failure}')


if __name__ == '__main__':
    main()
