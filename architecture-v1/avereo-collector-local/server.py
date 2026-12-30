"""Serveur local de la recherche : page, API JSON et ouverture des documents indexés.

Il n'écoute que sur 127.0.0.1, refuse les requêtes dont l'en-tête Host n'est pas local et ne
donne accès qu'aux fichiers inscrits dans l'index. Ouvrir un document dans son application
exige un POST avec l'en-tête X-Collector-Local, qu'un autre site ne peut pas envoyer.
"""
import json
import os
import re
import sqlite3
import stat
import tempfile
import threading
import webbrowser
import zipfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, quote, urlparse

import search
from indexer import MEMBER_SEPARATOR, read_document

PAGE = Path(__file__).with_name('search.html')
OPEN_FOLDER = Path(tempfile.gettempdir()) / 'avereo-collector-local'
SAFE_PATH_LENGTH = 250  # au-delà, Word et PowerPoint n'ouvrent pas le fichier : on ouvre une copie


class LocalServer(ThreadingHTTPServer):
    allow_reuse_address = os.name != 'nt'  # sous Windows, cette option laisserait deux serveurs partager le port
    daemon_threads = True


def serve(db_file, port, open_browser=False):
    url = f'http://127.0.0.1:{port}/'
    if not db_file.is_file():
        raise SystemExit(f'Index introuvable : {db_file}. Lancez d’abord l’indexation.')
    try:
        httpd = LocalServer(('127.0.0.1', port), make_handler(db_file, port))
    except OSError:
        print(f'Le port {port} est déjà utilisé : la recherche tourne sans doute déjà sur {url}')
        if open_browser:
            webbrowser.open(url)
        return
    print(f'Recherche locale ouverte sur {url} — fermez cette fenêtre pour l’arrêter.')
    if open_browser:
        threading.Timer(0.5, webbrowser.open, args=[url]).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass


def make_handler(db_file, port):
    hosts = {f'127.0.0.1:{port}', f'localhost:{port}'}
    database = db_file.resolve().as_uri() + '?mode=ro'

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def _query(self, work):
            conn = sqlite3.connect(database, uri=True)
            conn.row_factory = sqlite3.Row
            try:
                return work(conn)
            finally:
                conn.close()

        def _allowed(self):
            if self.headers.get('Host') in hosts:
                return True
            self.send_error(403)
            return False

        def _send(self, body, content_type, status=200):
            self.send_response(status)
            self.send_header('Content-Type', content_type)
            self.send_header('Content-Length', str(len(body)))
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            self.wfile.write(body)

        def _json(self, data):
            self._send(json.dumps(data, ensure_ascii=False).encode('utf-8'), 'application/json; charset=utf-8')

        def do_GET(self):
            if not self._allowed():
                return
            url = urlparse(self.path)
            params = {name: values[0] for name, values in parse_qs(url.query).items()}
            if url.path == '/':
                return self._send(PAGE.read_bytes(), 'text/html; charset=utf-8')
            if url.path == '/api/etat':
                return self._json(self._query(search.state))
            if url.path == '/api/recherche':
                offset = int(params['offset']) if params.get('offset', '').isdigit() else 0
                return self._json(self._query(lambda conn: search.search(
                    conn, params.get('q', ''), params.get('source', ''), params.get('kind', ''),
                    include_admin=params.get('admin') == '1', offset=offset)))
            match = re.fullmatch(r'/fichier/(\d+)', url.path)
            if match:
                return self._pdf(int(match[1]))
            self.send_error(404)

        def do_POST(self):
            if not self._allowed():
                return
            match = re.fullmatch(r'/ouvrir/(\d+)', urlparse(self.path).path)
            if not match or self.headers.get('X-Collector-Local') != '1':
                return self.send_error(403)
            doc = self._query(lambda conn: conn.execute(
                'SELECT id, path FROM documents WHERE id = ?', (int(match[1]),)).fetchone())
            if doc is None:
                return self.send_error(404)
            try:
                os.startfile(_openable(doc['id'], doc['path']))
            except (OSError, KeyError, zipfile.BadZipFile) as error:
                return self._send(str(error).encode('utf-8'), 'text/plain; charset=utf-8', 500)
            self._json({})

        def _pdf(self, doc_id):
            """Sert un PDF indexé pour l'ouvrir dans le navigateur ; l'adresse peut finir par #page=N."""
            doc = self._query(lambda conn: conn.execute(
                "SELECT path, title FROM documents WHERE id = ? AND kind = 'PDF'", (doc_id,)).fetchone())
            if doc is None:
                return self.send_error(404)
            try:
                data = read_document(doc['path'])
            except (OSError, KeyError, zipfile.BadZipFile):
                return self.send_error(404)
            self.send_response(200)
            self.send_header('Content-Type', 'application/pdf')
            self.send_header('Content-Length', str(len(data)))
            self.send_header('Content-Disposition', f"inline; filename*=UTF-8''{quote(doc['title'] + '.pdf')}")
            self.end_headers()
            try:
                self.wfile.write(data)
            except (ConnectionError, OSError):
                pass  # le navigateur a interrompu le téléchargement

    return Handler


def _openable(doc_id, path):
    """Fichier à ouvrir : l'original, ou une copie en lecture seule s'il est rangé dans une archive zip
    ou si son chemin est trop long pour Office."""
    if MEMBER_SEPARATOR not in path and len(path) < SAFE_PATH_LENGTH:
        return path
    OPEN_FOLDER.mkdir(exist_ok=True)
    name = path.rpartition(MEMBER_SEPARATOR)[2].replace('\\', '/').rsplit('/', 1)[-1]
    copy = OPEN_FOLDER / f'{doc_id}-{name[-80:]}'
    if copy.exists():
        os.chmod(copy, stat.S_IWRITE)
        copy.unlink()
    copy.write_bytes(read_document(path))
    os.chmod(copy, stat.S_IREAD)
    return str(copy)
