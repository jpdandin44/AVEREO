"""Indexation incrémentale des dossiers sources dans un index SQLite (recherche plein texte FTS5).

Les originaux ne sont jamais modifiés. Chaque fichier des sources est inscrit dans la table
`documents` avec un statut et sa raison, y compris les fichiers rangés dans une archive zip ;
le texte des documents lus va dans la table `passages`. Une nouvelle exécution ne relit que les
fichiers nouveaux, modifiés ou dont la règle a changé.
"""
import fnmatch
import hashlib
import json
import os
import re
import sqlite3
import zipfile
from collections import Counter
from datetime import datetime
from pathlib import Path

import extract

SCHEMA = """
CREATE TABLE IF NOT EXISTS documents (
    id INTEGER PRIMARY KEY,
    path TEXT NOT NULL UNIQUE,
    source TEXT NOT NULL,
    formation TEXT NOT NULL,
    rel_path TEXT NOT NULL,
    module TEXT NOT NULL DEFAULT '',
    title TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT '',
    size INTEGER NOT NULL,
    mtime REAL NOT NULL,
    sha256 TEXT,
    status TEXT NOT NULL,
    reason TEXT NOT NULL DEFAULT '',
    duplicate_of INTEGER,
    units INTEGER NOT NULL DEFAULT 0,
    passage_count INTEGER NOT NULL DEFAULT 0,
    rights TEXT NOT NULL DEFAULT 'RIGHTS_UNKNOWN',
    client TEXT NOT NULL DEFAULT 'INTERNAL_ONLY',
    indexed_at TEXT NOT NULL,
    url TEXT
);
CREATE INDEX IF NOT EXISTS documents_sha256 ON documents (sha256);
CREATE VIRTUAL TABLE IF NOT EXISTS passages USING fts5 (
    text, title, context,
    doc_id UNINDEXED, loc UNINDEXED, page UNINDEXED,
    tokenize = 'unicode61 remove_diacritics 2'
);
CREATE TABLE IF NOT EXISTS runs (
    id INTEGER PRIMARY KEY,
    started_at TEXT NOT NULL,
    ended_at TEXT NOT NULL,
    summary TEXT NOT NULL
);
"""

# Statut de chaque fichier dans l'index.
INDEXED = 'INDEXE'
NO_TEXT = 'SANS_TEXTE'
DUPLICATE = 'DOUBLON'
EXCLUDED = 'EXCLU'
UNSUPPORTED = 'NON_PRIS_EN_CHARGE'
FAILED = 'ECHEC'
ARCHIVE = 'ARCHIVE'   # archive zip : ses fichiers sont inscrits un par un
PENDING = 'EN_COURS'

ADMINISTRATIVE = 'Administratif'  # catégorie indexée mais masquée par défaut dans la recherche
MEMBER_SEPARATOR = '|'            # fichier d'une archive : « C:\…\archive.zip|dossier/fichier.pdf »

IGNORED_NAMES = {'desktop.ini', 'thumbs.db', '.ds_store'}
IGNORED_FOLDERS = {'__macosx'}
UNSUPPORTED_REASONS = {
    '.zip': 'archive zip imbriquée',
    '.webm': 'vidéo', '.mp4': 'vidéo', '.mov': 'vidéo',
    '.png': 'image', '.jpg': 'image', '.jpeg': 'image', '.gif': 'image', '.bmp': 'image', '.tif': 'image',
    '.doc': 'ancien format Word (.doc) : à réenregistrer en .docx',
    '.reno': 'projet CAP RENOV+',
    '.skp': 'maquette SketchUp',
    '.exe': 'programme',
}
SNIFF_LIMIT = 200 * 1024 * 1024  # un fichier sans extension plus gros n'est pas examiné


def db_path(data_dir):
    return Path(data_dir) / 'SYSTEM' / 'index.sqlite'


def connect(path):
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(path)
    conn.row_factory = sqlite3.Row
    conn.executescript(SCHEMA)
    columns = {row['name'] for row in conn.execute('PRAGMA table_info(documents)')}
    if 'category' not in columns:
        conn.execute("ALTER TABLE documents ADD COLUMN category TEXT NOT NULL DEFAULT ''")  # index du 29/09/2026
    if 'url' not in columns:
        conn.execute('ALTER TABLE documents ADD COLUMN url TEXT')  # adresse d'un document collecté sur un site
    return conn


def long_path(path):
    """Chemin lisible au-delà de 260 caractères sous Windows."""
    path = os.path.abspath(path)
    if os.name == 'nt' and not path.startswith('\\\\?\\'):
        return '\\\\?\\' + path
    return path


def short_path(path):
    return path[4:] if path.startswith('\\\\?\\') else path


def read_document(path):
    """Contenu d'un document inscrit : fichier du disque ou fichier rangé dans une archive zip."""
    container, _, member = path.partition(MEMBER_SEPARATOR)
    if not member:
        return _read(long_path(container))
    with zipfile.ZipFile(long_path(container)) as archive:
        return archive.read(member)


def walk(root):
    """Fichiers d'une source dans un ordre stable : (chemin complet, chemin relatif avec des /)."""
    base = long_path(root)
    for folder, subfolders, files in os.walk(base):
        subfolders[:] = sorted(name for name in subfolders if name.lower() not in IGNORED_FOLDERS)
        for name in sorted(files):
            if not _ignored(name):
                full = os.path.join(folder, name)
                yield full, full[len(base) + 1:].replace('\\', '/')


def _ignored(name):
    return name.lower() in IGNORED_NAMES or name.startswith(('~$', '._'))


def member_name(member):
    """Nom lisible d'un fichier d'archive : sans l'indicateur UTF-8, Python le décode en cp437."""
    if member.flag_bits & 0x800:
        return member.filename
    raw = member.filename.encode('cp437')
    try:
        return raw.decode('utf-8')
    except UnicodeDecodeError:
        return raw.decode('cp850')  # archive créée par Windows avec la page de code des consoles françaises


def _real_extension(ext):
    return bool(re.fullmatch(r'\.[A-Za-z0-9]{1,5}', ext))


def file_extension(rel_path):
    ext = os.path.splitext(rel_path)[1].lower()
    return ext if _real_extension(ext) else ''


def title_from(rel_path):
    name = rel_path.rsplit('/', 1)[-1]
    stem, ext = os.path.splitext(name)
    return re.sub(r'[_\s]+', ' ', stem if _real_extension(ext) else name).strip() or name


def module_label(rel_path):
    """Module lisible, tiré du premier dossier sous la source (ex. « J21 — Chauffage J1 (30/03/2026) »)."""
    parts = rel_path.split('/')
    if len(parts) < 2:
        return ''
    name, date = parts[0], ''
    match = re.search(r'\((\d{2})(\d{2})(\d{4})\)\s*$', name)
    if match:
        date = f' ({match[1]}/{match[2]}/{match[3]})'
        name = name[:match.start()]
    name = re.sub(r'\(\d*\)\s*$', '', name)                  # date mal formée
    name = re.sub(r'-\d{8}T\d{6}Z-\d+-\d+$', '', name)        # suffixe des téléchargements Google Drive
    name = re.sub(r'_?(Formation_)?(Cdp_)?la_Solive(_Cours)?(_J\d+)?', '', name, flags=re.I)
    lead = re.match(r'(\d+)_', name)
    if lead:
        name = re.sub(rf'_(Cours_)?J{lead[1]}$', '', name)
    name = re.sub(r'^Habitologue_', '', name)
    name = re.sub(r'[_\s]+', ' ', name).strip(' -')
    lead = re.match(r'(\d+) (.+)', name)
    if lead:
        name = f'J{lead[1]} — {lead[2]}'
    return name + date


def is_excluded(rel_path, patterns):
    rel_path = rel_path.lower()
    return any(fnmatch.fnmatchcase(rel_path, pattern.lower()) for pattern in patterns)


def _category(source, rel_path):
    return ADMINISTRATIVE if is_excluded(rel_path, source.get('administratif', [])) else ''


def _now():
    return datetime.now().strftime('%Y-%m-%d %H:%M:%S')


def _print(message):
    print(message, flush=True)  # le journal reste lisible pendant l'indexation, même redirigé vers un fichier


def run(config, data_dir, log=_print):
    """Met l'index à jour, écrit le rapport et renvoie le bilan de l'exécution."""
    data_dir = Path(data_dir).resolve()
    conn = connect(db_path(data_dir))
    started = _now()
    stats = Counter()
    files = {}
    for source in config['sources']:
        for full, rel_path in walk(source['chemin']):
            files[short_path(full)] = (source, rel_path, full)
    # Les documents collectés sur un site (url renseignée) ne viennent pas des dossiers : on n'y touche pas.
    for row in conn.execute('SELECT id, path, source FROM documents WHERE url IS NULL').fetchall():
        if row['path'].partition(MEMBER_SEPARATOR)[0] not in files:
            _forget(conn, data_dir, row)
            stats['disparus'] += 1
    conn.commit()

    # Les archives passent en dernier : un fichier présent à la fois dans un dossier et dans un zip
    # est lu dans le dossier, d'où il s'ouvre directement ; sa copie zippée devient le doublon.
    ordered = sorted(files.items(), key=lambda item: file_extension(item[1][1]) == '.zip')
    log(f'{len(ordered)} fichiers dans les sources.')
    for number, (path, (source, rel_path, full)) in enumerate(ordered, start=1):
        status = _process(conn, data_dir, source, rel_path, full, path)
        conn.commit()
        if status:
            stats['traités'] += 1
            stats[status] += 1
            log(f'[{number}/{len(ordered)}] {status:<18} {source["code"]} — {rel_path}')
        else:
            stats['inchangés'] += 1
    if stats['traités'] > 50:
        conn.execute("INSERT INTO passages (passages) VALUES ('optimize')")
    ended = _now()
    conn.execute('INSERT INTO runs (started_at, ended_at, summary) VALUES (?, ?, ?)',
                 (started, ended, json.dumps(stats, ensure_ascii=False)))
    conn.commit()
    report = write_report(conn, data_dir, stats, started, ended)
    conn.close()
    log(f"Terminé : {stats['traités']} fichiers traités, {stats['inchangés']} inchangés, {stats['disparus']} disparus.")
    log(f'Rapport : {report}')
    return stats


def _needs_update(row, stat, ext, excluded, category):
    if row['category'] != category or (row['status'] == EXCLUDED) != excluded:
        return True
    if row['status'] in (FAILED, PENDING):
        return True
    if row['status'] == UNSUPPORTED and (ext in extract.KINDS or ext == '.zip'):
        return True
    return row['size'] != stat.st_size or row['mtime'] != stat.st_mtime


def _process(conn, data_dir, source, rel_path, full, path):
    """Traite un fichier s'il a changé ; renvoie son nouveau statut, ou None s'il est inchangé."""
    stat = os.stat(full)
    ext = file_extension(rel_path)
    excluded = is_excluded(rel_path, source.get('exclure', []))
    category = _category(source, rel_path)
    row = conn.execute('SELECT id, source, size, mtime, status, category FROM documents WHERE path = ?',
                       (path,)).fetchone()
    if row and not _needs_update(row, stat, ext, excluded, category):
        return None
    doc = _document(source, rel_path, path, stat.st_size, stat.st_mtime, category)
    doc_id = _begin(conn, data_dir, doc, row)
    if excluded:
        return _set(conn, doc_id, EXCLUDED, reason='exclu par la configuration')
    if ext == '.zip':
        return _index_archive(conn, data_dir, source, doc, doc_id, full)
    return _index_file(conn, data_dir, doc, doc_id, ext, lambda: _read(full))


def _document(source, rel_path, path, size, mtime, category, module=None, title=None):
    return {
        'path': path, 'source': source['code'], 'formation': source['formation'], 'rel_path': rel_path,
        'module': module_label(rel_path) if module is None else module, 'title': title or title_from(rel_path),
        'category': category, 'size': size, 'mtime': mtime, 'indexed_at': _now(),
    }


def _begin(conn, data_dir, doc, row):
    """Inscrit le fichier, ou remet à zéro son inscription, avant de le lire."""
    if row is None:
        columns = ', '.join(doc)
        return conn.execute(f'INSERT INTO documents ({columns}, status) VALUES ({", ".join("?" * len(doc))}, ?)',
                            [*doc.values(), PENDING]).lastrowid
    conn.execute('DELETE FROM passages WHERE doc_id = ?', (row['id'],))
    conn.execute('UPDATE documents SET mtime = -1 WHERE duplicate_of = ?', (row['id'],))  # ses doublons seront relus
    _remove_raw(data_dir, row['source'], row['id'])
    _set(conn, row['id'], PENDING, kind='', sha256=None, reason='', duplicate_of=None, units=0, passage_count=0, **doc)
    return row['id']


def _index_file(conn, data_dir, doc, doc_id, ext, read):
    """Lit un document et range son texte ; `read` renvoie son contenu (fichier ou membre d'archive)."""
    if doc['size'] == 0:
        return _set(conn, doc_id, NO_TEXT, kind=extract.KINDS.get(ext, ''), reason='fichier vide (0 octet)')
    try:
        data = None
        if not ext and doc['size'] <= SNIFF_LIMIT:  # sans extension : format deviné par le contenu
            data = read()
            ext = extract.sniff(data) or ''
        if ext not in extract.KINDS:
            reason = UNSUPPORTED_REASONS.get(ext, f'format {ext} non pris en charge' if ext else 'format inconnu')
            return _set(conn, doc_id, UNSUPPORTED, kind=ext.lstrip('.').upper(), reason=reason)
        data = data if data is not None else read()
    except Exception as error:  # fichier verrouillé, membre d'archive illisible…
        return _set(conn, doc_id, FAILED, kind=extract.KINDS.get(ext, ''), reason=f'lecture impossible : {error}'[:300])

    sha256 = hashlib.sha256(data).hexdigest()
    twin = conn.execute('SELECT id, rel_path FROM documents WHERE sha256 = ? AND id != ? AND status IN (?, ?) '
                        'ORDER BY id LIMIT 1', (sha256, doc_id, INDEXED, NO_TEXT)).fetchone()
    if twin:
        return _set(conn, doc_id, DUPLICATE, kind=extract.KINDS[ext], sha256=sha256, duplicate_of=twin['id'],
                    reason=f'identique à « {twin["rel_path"]} »')
    try:
        result = extract.extract(data, ext)
    except Exception as error:  # un document illisible est signalé, l'indexation continue
        return _set(conn, doc_id, FAILED, kind=extract.KINDS[ext], sha256=sha256,
                    reason=f'{type(error).__name__} : {error}'[:300])

    context = f"{doc['formation']} {doc['module']}"
    conn.executemany('INSERT INTO passages (text, title, context, doc_id, loc, page) VALUES (?, ?, ?, ?, ?, ?)',
                     [(p.text, doc['title'], context, doc_id, p.loc, p.page) for p in result.passages])
    if result.passages:
        if doc['category'] != ADMINISTRATIVE:  # le texte des documents administratifs n'est pas recopié
            _write_raw(data_dir, doc_id, doc, result, sha256)
        return _set(conn, doc_id, INDEXED, kind=result.kind, sha256=sha256, units=result.units,
                    passage_count=len(result.passages))
    reason = 'aucun texte lisible : document scanné ?' if ext == '.pdf' else 'document sans texte'
    return _set(conn, doc_id, NO_TEXT, kind=result.kind, sha256=sha256, units=result.units, reason=reason)


def _index_archive(conn, data_dir, source, container, container_id, full):
    """Inscrit un à un les fichiers d'une archive zip, sans rien décompresser sur le disque."""
    prefix = container['path'] + MEMBER_SEPARATOR
    for row in conn.execute('SELECT id, path, source FROM documents WHERE substr(path, 1, ?) = ?',
                            (len(prefix), prefix)).fetchall():
        _forget(conn, data_dir, row)
    try:
        archive = zipfile.ZipFile(long_path(full))
    except (zipfile.BadZipFile, OSError) as error:
        return _set(conn, container_id, FAILED, kind='ZIP', reason=f'{type(error).__name__} : {error}'[:300])
    counts = Counter()
    with archive:
        for member in archive.infolist():
            name = member_name(member)
            parts = name.split('/')
            if member.is_dir() or _ignored(parts[-1]) or any(p.lower() in IGNORED_FOLDERS for p in parts[:-1]):
                continue
            rel_path = f"{container['rel_path']} › {name}"
            doc = _document(source, rel_path, prefix + member.filename, member.file_size, container['mtime'],
                            _category(source, rel_path), module=container['module'] or container['title'],
                            title=title_from(name))
            doc_id = _begin(conn, data_dir, doc, None)
            if is_excluded(rel_path, source.get('exclure', [])):
                counts[_set(conn, doc_id, EXCLUDED, reason='exclu par la configuration')] += 1
            else:
                counts[_index_file(conn, data_dir, doc, doc_id, file_extension(name),
                                   lambda member=member: archive.read(member))] += 1
    detail = ', '.join(f'{count} {status}' for status, count in counts.most_common())
    return _set(conn, container_id, ARCHIVE, kind='ZIP', reason=f'{sum(counts.values())} fichiers : {detail}')


def _read(full):
    with open(full, 'rb') as file:
        return file.read()


def _set(conn, doc_id, status, **fields):
    fields['status'] = status
    assignments = ', '.join(f'{name} = ?' for name in fields)
    conn.execute(f'UPDATE documents SET {assignments} WHERE id = ?', [*fields.values(), doc_id])
    return status


def _forget(conn, data_dir, row):
    """Retire un fichier disparu ; ses éventuels doublons seront relus à la place."""
    conn.execute('DELETE FROM passages WHERE doc_id = ?', (row['id'],))
    conn.execute('DELETE FROM documents WHERE id = ?', (row['id'],))
    conn.execute('UPDATE documents SET mtime = -1 WHERE duplicate_of = ?', (row['id'],))
    _remove_raw(data_dir, row['source'], row['id'])


# --- Texte extrait (RAW) et rapport ------------------------------------------------

def _raw_folder(data_dir, source_code):
    return Path(data_dir) / '01_FORMATIONS' / source_code / 'RAW'


def _remove_raw(data_dir, source_code, doc_id):
    for old in _raw_folder(data_dir, source_code).glob(f'{doc_id:05d} *.md'):
        os.remove(long_path(str(old)))


def _write_raw(data_dir, doc_id, doc, result, sha256):
    """Texte extrait, lisible sans l'outil : un fichier Markdown par document, un titre par passage."""
    folder = _raw_folder(data_dir, doc['source'])
    folder.mkdir(parents=True, exist_ok=True)
    name = re.sub(r'\s+', ' ', re.sub(r'[<>:"/\\|?*\x00-\x1f]', ' ', doc['title'])).strip(' .')[:80] or 'document'
    lines = [
        f"# {doc['title']}", '',
        f"- Formation : {doc['formation']}",
        f"- Module : {doc['module'] or '—'}",
        f"- Fichier : {doc['path']}",
        f'- Type : {result.kind}',
        f'- Empreinte SHA-256 : {sha256}',
        '- Droits : RIGHTS_UNKNOWN · usage client : INTERNAL_ONLY',
        f"- Texte extrait le : {doc['indexed_at']}", '',
    ]
    for passage in result.passages:
        lines += [f'## {passage.loc}', '', passage.text, '']
    with open(long_path(str(folder / f'{doc_id:05d} {name}.md')), 'w', encoding='utf-8') as file:
        file.write('\n'.join(lines))


REPORT_SECTIONS = (
    (NO_TEXT, 'Documents sans texte lisible (scans probables : OCR à prévoir)'),
    (FAILED, 'Échecs de lecture'),
    (EXCLUDED, 'Exclus par la configuration'),
    (UNSUPPORTED, 'Formats non pris en charge'),
    (DUPLICATE, 'Doublons (lus une seule fois)'),
    (ARCHIVE, 'Archives zip lues'),
)


def write_report(conn, data_dir, stats, started, ended):
    folder = Path(data_dir) / '90_EXPORTS'
    folder.mkdir(parents=True, exist_ok=True)
    report = folder / f'rapport-indexation-{ended[:10]}.md'
    lines = [
        f'# Rapport d’indexation — {ended[:10]}', '',
        f'Exécution du {started} au {ended} : {stats["traités"]} fichiers traités, {stats["inchangés"]} inchangés, '
        f'{stats["disparus"]} disparus.', '',
        '## État de l’index', '',
        '| Formation | Indexés | dont administratifs | Sans texte | Doublons | Exclus | Non pris en charge | Échecs '
        '| Archives lues | Passages |',
        '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|',
    ]
    for row in conn.execute('SELECT formation, SUM(status = ?), SUM(status = ? AND category = ?), SUM(status = ?), '
                            'SUM(status = ?), SUM(status = ?), SUM(status = ?), SUM(status = ?), SUM(status = ?), '
                            'SUM(passage_count) FROM documents GROUP BY source ORDER BY formation',
                            (INDEXED, INDEXED, ADMINISTRATIVE, NO_TEXT, DUPLICATE, EXCLUDED, UNSUPPORTED, FAILED,
                             ARCHIVE)):
        lines.append('| ' + ' | '.join(str(value) for value in row) + ' |')
    for status, heading in REPORT_SECTIONS:
        rows = conn.execute('SELECT formation, rel_path, reason FROM documents WHERE status = ? '
                            'ORDER BY reason, formation, rel_path', (status,)).fetchall()
        lines += ['', f'## {heading} ({len(rows)})', '']
        current = None
        for row in rows:
            if status == UNSUPPORTED and row['reason'] != current:
                current = row['reason']
                count = sum(1 for other in rows if other['reason'] == current)
                lines += ['', f'### {current} ({count})', '']
            detail = f' : {row["reason"]}' if status in (FAILED, DUPLICATE, ARCHIVE) else ''
            lines.append(f'- {row["formation"]} — `{row["rel_path"]}`{detail}')
    admin = conn.execute('SELECT formation, rel_path FROM documents WHERE category = ? AND status = ? '
                         'ORDER BY formation, rel_path', (ADMINISTRATIVE, INDEXED)).fetchall()
    lines += ['', f'## Documents administratifs, masqués par défaut dans la recherche ({len(admin)})', '']
    lines += [f'- {row["formation"]} — `{row["rel_path"]}`' for row in admin]
    report.write_text('\n'.join(lines) + '\n', encoding='utf-8')
    return report
