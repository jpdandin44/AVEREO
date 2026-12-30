"""Sommaire cliquable d'un site collecté : formations, modules, leçons et documents joints.

    python sommaire_site.py --donnees "<dossier des données>"

Le fichier SOMMAIRE.html est écrit dans le dossier du site, à côté de PAGES et VISUELS. Il contient des titres
de cours : il ne doit jamais être versionné. La base est seulement lue.
"""
import argparse
import re
import sqlite3
import sys
from html import escape
from pathlib import Path
from urllib.parse import urlsplit

import indexer
from collecter_site import Stop, load_sites, pick_site
from web_page import lesson_titles

PAGE = '''<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><title>Sommaire de la collecte</title>
<meta name="viewport" content="width=device-width, initial-scale=1"><style>
:root{color-scheme:light dark}
body{font:16px/1.5 "Segoe UI",system-ui,sans-serif;max-width:60rem;margin:0 auto;padding:1.5rem}
h1{font-size:1.5rem;margin:0}.note{opacity:.75;margin:.25rem 0 1rem}
#q{font:inherit;width:100%;box-sizing:border-box;padding:.6rem .8rem;position:sticky;top:.5rem;border:1px solid #888;border-radius:6px}
details{margin:.5rem 0 .5rem .25rem;padding-left:.75rem;border-left:2px solid #8886}
summary{cursor:pointer;font-weight:600;padding:.2rem 0}.f>summary{font-size:1.2rem}
ul{margin:.2rem 0;padding-left:1.2rem}li{margin:.25rem 0}small{opacity:.75}
</style></head><body><h1>Sommaire de la collecte</h1>
<p class="note">@@NOTE@@</p>
<input id="q" type="search" placeholder="Filtrer : un mot du titre, ou un numéro de fichier" aria-label="Filtrer le sommaire">
@@CORPS@@
<script>
const q=document.getElementById('q'),fold=t=>t.normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase();
const rows=[...document.querySelectorAll('li.r')].map(e=>[e,fold(e.textContent+' '+e.dataset.f)]);
const groups=[...document.querySelectorAll('details')].reverse();
q.addEventListener('input',()=>{const w=fold(q.value).split(/\\s+/).filter(Boolean);
for(const[e,t]of rows)e.hidden=!w.every(x=>t.includes(x));
for(const d of groups){const n=d.querySelector('li.r:not([hidden])');d.hidden=!n;d.open=w.length?!!n:d.classList.contains('f')}});
</script></body></html>
'''


def _local(path):
    return '/'.join(re.split(r'[\\/]', path)[-2:])


def build(conn, folder, source_id):
    """Contenu HTML du sommaire ; renvoie (html, nombre de leçons, nombre de documents)."""
    attached = {}
    for row in conn.execute("SELECT p.parent_id, d.title, d.path, d.kind, d.status, d.size FROM documents d JOIN pages p "
                            "ON p.id = d.page_id WHERE d.source_id = ? AND d.kind != 'Page web' ORDER BY p.id", (source_id,)):
        note = {'DOUBLON': ', déjà sur le PC', 'SANS_TEXTE': ', sans texte lisible'}.get(row['status'], '')
        attached.setdefault(row['parent_id'], []).append(
            (row['path'], row['title'], f'{row["kind"]}, {max(row["size"] / 1e6, 0.1):.1f} Mo{note}'))
    documents = sum(map(len, attached.values()))
    for row in conn.execute('SELECT v.document_id, v.chemin, v.legende_source, v.largeur, v.hauteur, d.page_id FROM visuels v '
                            'JOIN documents d ON d.id = v.document_id WHERE d.source_id = ? ORDER BY v.id', (source_id,)):
        size = f', {row["largeur"]} × {row["hauteur"]}' if row['largeur'] else ''
        attached.setdefault(row['page_id'], []).append(
            (row['chemin'], row['legende_source'] or 'Illustration', f'image{size}'))
    formations, lessons = {}, 0
    for row in conn.execute("SELECT p.id, p.url, p.titre, d.path FROM pages p JOIN documents d ON d.page_id = p.id "
                            "WHERE p.source_id = ? AND d.kind = 'Page web' ORDER BY p.id", (source_id,)):
        path = folder / _local(row['path'])
        module, title = lesson_titles(path.read_text(encoding='utf-8')) if path.is_file() else ('', '')
        is_lesson = bool(module)
        formation = row['titre'] or 'Sans titre' if is_lesson else 'Autres pages'
        lessons += is_lesson
        formations.setdefault(formation, {}).setdefault(module or 'Pages', []).append((row, title, attached.pop(row['id'], [])))
    leftovers = [item for items in attached.values() for item in items]
    parts = []
    for formation in sorted(formations, key=lambda name: name == 'Autres pages'):
        modules = formations[formation]
        count = sum(map(len, modules.values()))
        parts.append(f'<details class="f" open><summary>{escape(formation)} ({count})</summary>')
        for module, items in modules.items():
            parts.append(f'<details><summary>{escape(module)} ({len(items)})</summary><ul>')
            parts += [_lesson(*item) for item in items]
            parts.append('</ul></details>')
        parts.append('</details>')
    if leftovers:
        parts.append(f'<details class="f" open><summary>Autres documents ({len(leftovers)})</summary><ul>')
        parts += [_document(*item) for item in leftovers]
        parts.append('</ul></details>')
    note = (f'{lessons} leçons, {documents} documents. Usage interne seulement. Laissez ce fichier dans son dossier : '
            'ses liens en dépendent.')
    return PAGE.replace('@@NOTE@@', note).replace('@@CORPS@@', '\n'.join(parts)), lessons, documents


def _lesson(row, title, items):
    name = _local(row['path'])
    online = f' <small>(<a href="{escape(row["url"])}" target="_blank" rel="noreferrer">en ligne</a>)</small>' \
        if urlsplit(row['url']).scheme == 'https' else ''
    items = [(path, text.removeprefix(f'{title} — '), note) for path, text, note in items]  # la leçon est juste au-dessus
    inner = f'<ul>{"".join(_document(*item) for item in items)}</ul>' if items else ''
    return (f'<li class="r" data-f="{escape(name)}"><a href="{escape(name)}" target="_blank">{escape(title or name)}</a>'
            f'{online}{inner}</li>')


def _document(path, title, note):
    name = _local(path)
    return f'<li class="r" data-f="{escape(name)}"><a href="{escape(name)}" target="_blank">{escape(title)}</a> <small>{escape(note)}</small></li>'


def write(data_dir, code=None):
    data_dir = Path(data_dir).resolve()
    sites = load_sites(data_dir)
    code = pick_site(sites, code)
    folder = data_dir / sites[code]['dossier']
    if not indexer.db_path(data_dir).is_file():
        raise Stop('Base introuvable dans le dossier des données.')
    conn = sqlite3.connect(indexer.db_path(data_dir).as_uri() + '?mode=ro', uri=True)
    conn.row_factory = sqlite3.Row
    try:
        source = conn.execute('SELECT id FROM sources WHERE code = ?', (code,)).fetchone()
        if source is None:
            raise Stop(f'Source inconnue : {code}')
        html, lessons, documents = build(conn, folder, source['id'])
    finally:
        conn.close()
    path = folder / 'SOMMAIRE.html'
    path.write_text(html, encoding='utf-8')
    return path, lessons, documents


def main(argv=None):
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding='utf-8', errors='replace')
    parser = argparse.ArgumentParser(description='Sommaire d’un site collecté')
    parser.add_argument('--donnees', type=Path, required=True)
    parser.add_argument('--source')
    args = parser.parse_args(argv)
    try:
        path, lessons, documents = write(args.donnees, args.source)
    except Stop as stop:
        raise SystemExit(str(stop))
    print(f'{lessons} leçons et {documents} documents : {path}')


if __name__ == '__main__':
    main()
