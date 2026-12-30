"""Collecte testée sur un faux site local : aucune requête ne sort du poste."""
import json
import sqlite3
import struct
import ctypes
import io
import tempfile
import threading
import unittest
import zlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from unittest import mock

import collecter_site as cs
import indexer
import search
import vault
import web_page
import web_schema
from tests import samples


def png(width, height):
    def chunk(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data))
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, 8, 0, 0, 0, 0))
            + chunk(b'IDAT', zlib.compress(b''.join(b'\0' * (width + 1) for _ in range(height)))) + chunk(b'IEND', b''))


LOGIN = ('<html><body><form method="post" action="/login/"><input type="hidden" name="jeton" value="abc">'
         '<input type="email" name="email"><input type="password" name="pass"><button type="submit">Connexion</button>'
         '</form></body></html>')
HOME = """<html><head><title>Espace Formation</title></head><body>
<nav>Bonjour Jeanne Martin <a href="/logout/">Sortir</a><a href="/formation/mon-compte/">Compte</a></nav>
<h1>Sommaire</h1><p>Contact : jeanne@example.org ou 06 12 34 56 78, suivi par Jeanne Martin.</p>
<a href="/formation/module-1/">Module 1</a><a href="/formation/module-2/#haut">Module 2</a>
<a href="/formation/module-1/?done=1">Marquer comme lu</a><a href="/projet-x/">Projet</a>
<a href="https://www.example.org/norme?session=secret">Norme</a></body></html>"""
MODULE_1 = """<html><head><title>Module 1 - Humidite</title></head><body><h2>Les remontées capillaires</h2>
<p>Un mur ancien doit rester perspirant.</p><img src="/img/schema.png" alt="Schéma du mur"><img src="/img/logo.png">
<a href="/files/cours.pdf?signature=secret">Support</a><iframe src="https://video.example.org/embed/1"></iframe>
<div class="comments"><p>Paul Durand : merci !</p></div><script>var x = 'invisible';</script></body></html>"""


class Site(ThreadingHTTPServer):
    daemon_threads = True

    def __init__(self):
        super().__init__(('127.0.0.1', 0), Handler)
        self.log, self.status, self.names = [], {}, {}
        self.pages = {
            '/formation/home/': HOME, '/formation/module-1/': MODULE_1,
            '/formation/module-2/': '<html><head><title>Module 2</title></head><body><p>La ventilation.</p></body></html>',
        }
        self.files = {'/files/cours.pdf': ('application/pdf', samples.pdf(['Support de cours sur le salpetre'])),
                      '/img/schema.png': ('image/png', png(400, 300)), '/img/logo.png': ('image/png', png(40, 40))}
        self.robots = 'User-agent: *\nDisallow: /projet*\n'
        self.login = LOGIN


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, code, body=b'', kind='text/html; charset=utf-8', **headers):
        self.send_response(code)
        for name, value in headers.items():
            self.send_header(name.replace('_', '-'), value)
        self.send_header('Content-Type', kind)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = self.path.split('?')[0]
        self.server.log.append(('GET', self.path))
        if path == '/robots.txt':
            return self.reply(200, self.server.robots.encode(), 'text/plain')
        if 'session=ok' not in self.headers.get('Cookie', ''):
            return self.reply(200, self.server.login.encode())
        if path in self.server.status:
            return self.reply(self.server.status[path])
        if self.path in self.server.pages or path in self.server.pages:
            return self.reply(200, self.server.pages.get(self.path, self.server.pages.get(path)).encode('utf-8'))
        if path in self.server.files:
            kind, data = self.server.files[path]
            tag = f'"{zlib.crc32(data)}"'
            if self.headers.get('If-None-Match') == tag:
                return self.reply(304)
            extra = {'Content_Disposition': self.server.names[path].encode('utf-8').decode('latin-1')} \
                if path in self.server.names else {}
            return self.reply(200, data, kind, ETag=tag, **extra)
        self.reply(404)

    def do_POST(self):
        body = self.rfile.read(int(self.headers['Content-Length'])).decode()
        self.server.log.append(('POST', self.path))
        good = 'pass=bon' in body and 'jeton=abc' in body and 'email=jeanne%40example.org' in body
        self.reply(302, Location='/formation/home/', **({'Set_Cookie': 'session=ok; Path=/'} if good else {}))


class CollectTestCase(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.data = self.root / 'donnees'
        self.site = Site()
        threading.Thread(target=self.site.serve_forever, args=(0.02,), daemon=True).start()
        conn = indexer.connect(indexer.db_path(self.data))
        web_schema.ensure(conn)
        conn.execute("INSERT INTO sources (code, nom, type, url_base) VALUES ('SITE_TEST', 'Site test', 'SITE_WEB', ?)",
                     (f'http://127.0.0.1:{self.site.server_port}/formation/home/',))
        conn.execute("INSERT INTO autorisations (source_id, forme, date_accord, collecte_site, illustrations, "
                     "mention_credit) VALUES (1, 'ORAL', '2026-01-01', 1, 1, '© Test')")
        conn.commit()
        conn.close()
        self.settings()
        self.waits = []
        free = mock.patch.object(cs, 'MIN_FREE', 0)
        free.start()
        self.addCleanup(free.stop)

    def settings(self, **changes):
        site = {'dossier': '02_SITES/TEST', 'chemins': ['/formation/'], 'téléchargements': ['/formation/fichiers/'],
                'fichiers': [],
                'paramètres': ['idcours', 'idbloc', 'idlecon'], **changes}
        (self.data / cs.SITES_FILE).write_text(json.dumps({'SITE_TEST': site}), encoding='utf-8')

    def tearDown(self):
        self.site.shutdown()
        self.site.server_close()
        self.tmp.cleanup()

    def collect(self, pages=10, password='bon'):
        self.site.log.clear()
        return cs.collect(self.data, 'SITE_TEST', pages, lambda: ('jeanne@example.org', password),
                          ['Jeanne', ' Martin'], sleep=self.waits.append, log=lambda *a: None)[0]

    def sql(self, query, *params):
        conn = sqlite3.connect(indexer.db_path(self.data))
        conn.row_factory = sqlite3.Row
        try:
            rows = conn.execute(query, params).fetchall()
            conn.commit()
            return [dict(row) for row in rows]
        finally:
            conn.close()

    def requested(self):
        return [path for _, path in self.site.log]


class CollectTest(CollectTestCase):
    def test_first_run_stores_pages_files_and_images(self):
        summary = self.collect()
        self.assertEqual(summary['arrêt'], 'terminé')
        self.assertEqual(summary['compteurs']['pages vues'], 3)
        documents = self.sql('SELECT * FROM documents ORDER BY id')
        self.assertEqual([d['kind'] for d in documents], ['Page web', 'Page web', 'PDF', 'Page web'])
        self.assertEqual({(d['client'], d['rights'], d['version']) for d in documents},
                         {('INTERNAL_ONLY', 'INTERNAL_REFERENCE_ONLY', 1)})
        self.assertTrue(all(Path(d['path']).is_file() for d in documents))
        visuals = self.sql('SELECT * FROM visuels')
        self.assertEqual([(v['largeur'], v['hauteur'], v['legende_source'], v['credit']) for v in visuals],
                         [(400, 300, 'Schéma du mur', '© Test')])
        self.assertEqual(len(self.sql('SELECT * FROM versions')), 4)
        run = self.sql('SELECT * FROM runs')[-1]
        self.assertEqual((run['source_id'], run['pages_vues'], run['erreurs']), (1, 3, 0))

    def test_collected_text_is_searchable(self):
        self.collect()
        conn = indexer.connect(indexer.db_path(self.data))
        try:
            self.assertEqual(search.search(conn, 'capillaire')['total'], 1)
            self.assertEqual(search.search(conn, 'salpetre')['results'][0]['page'], 1)
        finally:
            conn.close()

    def test_no_personal_data_or_secret_is_kept(self):
        summary = self.collect()
        stored = json.dumps([self.sql(f'SELECT * FROM {t}') for t in ('documents', 'pages', 'passages', 'visuels', 'runs')],
                            ensure_ascii=False)
        stored += ''.join(p.read_text(encoding='utf-8') for p in self.data.rglob('*.html'))
        stored += ''.join(p.read_text(encoding='utf-8') for p in self.data.rglob('*.json'))
        for word in ('Jeanne', 'Martin', 'example.org ou', 'jeanne@', '06 12', 'Durand', 'secret', 'invisible', 'jeton'):
            self.assertNotIn(word, stored)
        self.assertNotIn('module', json.dumps(summary, ensure_ascii=False).lower())

    def test_account_and_forbidden_addresses_are_never_requested(self):
        self.collect()
        for path in self.requested():
            self.assertNotRegex(path, 'logout|mon-compte|done=1|projet')

    def test_requests_are_spaced(self):
        self.collect()
        self.assertGreater(max(self.waits), 29)
        self.assertGreaterEqual(len(self.waits), len(self.site.log) - 2)

    def test_page_limit_and_resume(self):
        self.assertEqual(self.collect(pages=1)['pages connues restant à lire'], 2)
        self.collect(pages=2)
        self.assertIn('/formation/module-1/', self.requested())
        self.assertNotIn('/formation/module-2/', self.requested())
        self.collect(pages=2)
        self.assertIn('/formation/module-2/', self.requested())

    def test_second_run_changes_nothing(self):
        self.collect()
        before = self.sql('SELECT * FROM documents')
        summary = self.collect()
        self.assertEqual(self.sql('SELECT * FROM documents'), before)
        self.assertNotIn('nouveaux', summary['compteurs'])
        self.assertNotIn('octets écrits', summary['compteurs'])

    def test_change_adds_a_version_and_keeps_the_old_file(self):
        self.collect()
        self.site.pages['/formation/module-2/'] = '<html><title>Module 2</title><body><p>La VMC hygroréglable.</p></body></html>'
        self.assertEqual(self.collect()['compteurs']['modifiés'], 1)
        versions = self.sql("SELECT v.* FROM versions v JOIN documents d ON d.id = v.document_id "
                            "WHERE d.title = 'Module 2' ORDER BY v.version")
        self.assertEqual([v['version'] for v in versions], [1, 2])
        self.assertTrue(all(Path(v['chemin_brut']).is_file() for v in versions))
        self.assertIn('ventilation', Path(versions[0]['chemin_brut']).read_text(encoding='utf-8'))
        self.assertEqual(self.sql("SELECT COUNT(*) AS n FROM passages WHERE passages MATCH 'ventilation'")[0]['n'], 0)

    def test_new_page_is_found_on_the_next_run(self):
        self.collect()
        self.site.pages['/formation/home/'] = HOME.replace('</body>', '<a href="/formation/module-3/">M3</a></body>')
        self.site.pages['/formation/module-3/'] = '<html><title>Module 3</title><body><p>Isolation.</p></body></html>'
        self.assertEqual(self.collect()['compteurs']['nouveaux'], 1)

    def test_missing_page_is_reported_not_erased(self):
        self.collect()
        self.site.status['/formation/module-2/'] = 404
        self.assertEqual(self.collect()['compteurs']['disparus'], 1)
        self.assertEqual(len(self.sql("SELECT * FROM documents WHERE title = 'Module 2'")), 1)

    def test_refusal_stops_at_once(self):
        self.site.status['/formation/module-1/'] = 429
        self.assertIn('429', self.collect()['arrêt'])
        self.assertNotIn('/formation/module-2/', self.requested())

    def test_repeated_errors_stop_the_run(self):
        self.site.pages['/formation/home/'] = ''.join(f'<a href="/formation/m{n}/">x</a>' for n in range(9))
        self.site.status = {f'/formation/m{n}/': 500 for n in range(9)}
        self.assertIn('3 erreurs de suite', self.collect()['arrêt'])

    def test_a_few_missing_pages_do_not_stop_the_run(self):
        self.site.pages['/formation/home/'] = ''.join(f'<a href="/formation/m{n}/">x</a>' for n in range(20))
        self.site.pages['/formation/m5/'] = '<html><title>M5</title><body><p>Presente.</p></body></html>'
        summary = self.collect(pages=30)
        self.assertIn('10 pages introuvables', summary['arrêt'])
        self.assertEqual(len(self.sql("SELECT * FROM documents WHERE title = 'M5'")), 1)

    def test_paths_outside_the_settings_are_never_read(self):
        self.settings(chemins=['/formation/home/', '/formation/module-1/'])
        self.collect()
        self.assertNotIn('/formation/module-2/', self.requested())

    def test_known_addresses_follow_the_new_settings(self):
        self.site.files['/formation/fichiers/a1/'] = ('application/pdf', samples.pdf(['Guide sur la capillarite']))
        self.site.pages['/formation/home/'] = HOME.replace('</body>', '<a href="/formation/fichiers/a1/">G</a></body>')
        self.settings(**{'téléchargements': []})
        self.collect(pages=1)
        self.settings(chemins=['/formation/home/', '/formation/module-1/'])
        summary = self.collect(pages=1)
        self.assertEqual(self.sql("SELECT etat FROM pages WHERE url LIKE '%module-2/'"), [{'etat': 'SKIPPED'}])
        self.assertEqual(summary['compteurs']['fichiers reçus'], 1)

    def test_downloads_without_extension(self):
        self.site.pages['/formation/home/'] = ''.join(f'<a href="/formation/fichiers/{n}/">x</a>' for n in 'abcd')
        self.site.names = {'/formation/fichiers/a/': 'attachment; filename="Fiche salpêtre.pdf"'}
        for n, item in zip('abcd', (('application/octet-stream', samples.pdf(['Fiche salpetre'])),
                                    ('image/png', png(500, 300)), ('video/mp4', b'video'),
                                    ('application/x-msdownload', b'MZ'))):
            self.site.files[f'/formation/fichiers/{n}/'] = item
        summary = self.collect()
        documents = self.sql("SELECT title, kind FROM documents WHERE kind != 'Page web'")
        self.assertEqual(documents, [{'title': 'Fiche salpêtre', 'kind': 'PDF'}])
        self.assertEqual(len(self.sql('SELECT * FROM visuels')), 1)
        self.assertEqual((summary['compteurs']['fichiers trop gros, vidéos ou sons'],
                          summary['compteurs']['fichiers à vérifier']), (1, 1))

    def test_images_need_the_authorization(self):
        self.sql('UPDATE autorisations SET illustrations = 0')
        self.collect()
        self.assertEqual(self.sql('SELECT * FROM visuels'), [])
        self.assertNotIn('/img/schema.png', self.requested())

    def test_size_limit(self):
        with mock.patch.object(cs, 'MAX_SITE', 10):
            self.assertIn('2 Go', self.collect()['arrêt'])


class LessonTest(CollectTestCase):
    links = ('<a href="?idlecon=7&amp;idbloc=2&amp;idcours=1">L7</a><a href="?idcours=1&amp;idbloc=2&amp;idlecon=7">L7</a>'
             '<a href="?idcours=1&amp;idbloc=2&amp;idlecon=8">L8</a><a href="?idlecon=8&amp;suite=1">Suite</a>')

    def setUp(self):
        super().setUp()
        self.site.pages['/formation/module-2/'] = f'<html><title>Module 2</title><body><p>Plan.</p>{self.links}</body></html>'
        for n in (7, 8):
            self.site.pages[f'/formation/module-2/?idcours=1&idbloc=2&idlecon={n}'] = (
                f'<html><title>Lecon {n}</title><body><p>Plan.</p><p>Texte de la lecon {n}.</p></body></html>')

    def test_lessons_are_read_once_and_kept_apart(self):
        summary = self.collect()
        self.assertEqual(sorted(row['title'] for row in self.sql("SELECT title FROM documents WHERE title LIKE 'Lecon%'")),
                         ['Lecon 7', 'Lecon 8'])
        self.assertEqual(sum('idlecon=7' in path for path in self.requested()), 1)
        self.assertFalse(any('suite' in path for path in self.requested()))
        self.assertGreater(summary['texte répété d’une page à l’autre (%)'], 0)

    def test_known_pages_are_read_again_when_the_rules_change(self):
        self.settings(paramètres=[])
        with mock.patch.object(cs, 'RULES', 1):
            self.collect()
        self.settings()
        self.assertFalse(any('idlecon' in path for path in self.requested()))
        self.collect(pages=4)
        self.assertEqual(sum('idlecon' in path for path in self.requested()), 1)
        self.collect(pages=2)
        self.assertEqual(sum('idlecon' in path for path in self.requested()), 1)


class GuardTest(CollectTestCase):
    def refused(self, text, **options):
        with self.assertRaisesRegex(cs.Stop, text):
            self.collect(**options)
        self.assertEqual(self.sql('SELECT * FROM documents'), [])

    def test_inactive_source_sends_nothing(self):
        self.sql('UPDATE sources SET actif = 0')
        self.refused('coupée')
        self.assertEqual(self.site.log, [])

    def test_settings_are_required_and_stay_in_the_data_folder(self):
        self.settings(dossier='../ailleurs')
        self.refused('illisibles')
        (self.data / cs.SITES_FILE).unlink()
        self.refused('introuvables')
        self.assertEqual(self.site.log, [])

    def test_example_settings_are_valid(self):
        example = Path(cs.__file__).with_name('sites.exemple.json').read_text(encoding='utf-8')
        (self.data / cs.SITES_FILE).write_text(example, encoding='utf-8')
        self.assertEqual(cs.pick_site(cs.load_sites(self.data)), 'EXEMPLE_SITE')

    def test_expired_authorization_sends_nothing(self):
        self.sql("UPDATE autorisations SET fin_validite = '2026-01-02'")
        self.refused('Aucune autorisation')
        self.assertEqual(self.site.log, [])

    def test_robots_refusal(self):
        self.site.robots = 'User-agent: *\nDisallow: /formation/\n'
        self.refused('robots.txt')

    def test_wrong_password(self):
        self.refused('Connexion non établie', password='mauvais')

    def test_captcha_is_never_bypassed(self):
        self.site.login = LOGIN.replace('<button', '<div class="g-recaptcha"></div><button')
        self.refused('humain')
        self.assertNotIn('POST', [method for method, _ in self.site.log])

    def test_password_is_not_sent_to_another_site(self):
        self.site.login = LOGIN.replace('/login/', 'https://ailleurs.example.org/login/')
        self.refused('par prudence')
        self.assertNotIn('POST', [method for method, _ in self.site.log])


class CredentialsTest(CollectTestCase):
    """Le coffre est simulé : son appel réel n'existe que sous Windows."""

    def run_main(self, answers=(), password='bon', store=None):
        store = {} if store is None else store
        output = io.StringIO()
        with mock.patch.multiple(vault, available=lambda: True, load=store.get, save=lambda code, *v: store.update({code: v}),
                                 forget=lambda code: store.pop(code, None) is not None), \
                mock.patch('builtins.input', side_effect=list(answers)), \
                mock.patch.object(cs.getpass, 'getpass', return_value=password), \
                mock.patch.object(cs.time, 'sleep'), mock.patch.object(cs, 'Client', self.fast_client()), \
                mock.patch.object(cs.sys, 'stdout', output), mock.patch.object(cs.sys, 'stderr', output), \
                mock.patch.object(output, 'reconfigure', create=True):
            try:
                cs.main(self.arguments)
            except SystemExit as error:
                output.write(str(error))
        return store, output.getvalue()

    arguments = ()

    def fast_client(self):
        real = cs.Client
        return lambda hosts, delay, sleep=None: real(hosts, 0, 0, sleep=lambda seconds: None)

    def setUp(self):
        super().setUp()
        self.arguments = ['--donnees', str(self.data), '--pages', '1']

    def test_saved_after_success_then_reused_without_question(self):
        store, output = self.run_main(['jeanne@example.org', 'Jeanne, Martin', 'o'])
        self.assertEqual(store, {'SITE_TEST': ('jeanne@example.org', 'bon', ['Jeanne', 'Martin'])})
        self.assertNotIn('bon', output.split('{')[0].replace('bonne', ''))
        _, output = self.run_main([], store=store)
        self.assertIn('lus dans le coffre', output)
        self.assertIn('nombre de pages demandé atteint', output)

    def test_not_saved_without_agreement_or_after_a_refusal(self):
        self.assertEqual(self.run_main(['jeanne@example.org', '', 'n'])[0], {})
        self.assertEqual(self.run_main(['jeanne@example.org', '', 'o'], password='mauvais')[0], {})

    def test_refused_saved_password_is_tried_once_and_explained(self):
        self.site.log.clear()
        _, output = self.run_main([], store={'SITE_TEST': ('jeanne@example.org', 'ancien', [])})
        self.assertIn('oublier', output)
        self.assertEqual([method for method, _ in self.site.log].count('POST'), 1)

    def test_forget(self):
        self.arguments = ['--donnees', str(self.data), '--oublier']
        store, output = self.run_main([], store={'SITE_TEST': ('a', 'b', [])})
        self.assertEqual(store, {})
        self.assertIn('effacés', output)
        self.assertIn('Aucun', self.run_main([])[1])

    def test_structure_matches_windows_64_bits(self):
        self.assertEqual((ctypes.sizeof(vault._Credential), vault._Credential.CredentialBlob.offset,
                          vault._Credential.UserName.offset), (80, 40, 72))


@unittest.skipUnless(vault.available(), 'coffre réel : Windows seulement')
class WindowsVaultTest(unittest.TestCase):
    def test_round_trip(self):
        code = 'TEST-UNITAIRE'
        self.addCleanup(vault.forget, code)
        vault.save(code, 'essai@example.org', 'é&"%!', ['Zoé'])
        self.assertEqual(vault.load(code), ('essai@example.org', 'é&"%!', ['Zoé']))
        self.assertTrue(vault.forget(code))
        self.assertIsNone(vault.load(code))


class IndexerCoexistenceTest(CollectTestCase):
    def index(self, files):
        sources = self.root / 'sources'
        sources.mkdir(exist_ok=True)
        for name, data in files.items():
            (sources / name).write_bytes(data)
        return indexer.run({'sources': [{'code': 'TEST', 'formation': 'Test', 'chemin': str(sources)}]}, self.data,
                           log=lambda *a: None)

    def test_indexing_folders_keeps_the_collected_pages(self):
        self.collect()
        before = self.sql('SELECT * FROM documents')
        self.assertEqual(self.index({'note.txt': b'Une note locale'})['disparus'], 0)
        self.assertEqual(self.sql('SELECT * FROM documents WHERE url IS NOT NULL'), before)

    def test_file_already_on_the_computer_is_a_duplicate(self):
        self.index({'cours.pdf': self.site.files['/files/cours.pdf'][1]})
        self.assertEqual(self.collect()['compteurs']['déjà présents sur le PC'], 1)
        (self.root / 'sources' / 'cours.pdf').unlink()
        self.index({})
        self.site.files['/files/cours.pdf'] = self.site.files['/files/cours.pdf']
        self.sql("UPDATE pages SET etag = NULL")
        self.collect()
        self.assertEqual(self.sql("SELECT status FROM documents WHERE kind = 'PDF'"), [{'status': 'INDEXE'}])


class TitleTest(CollectTestCase):
    def test_lessons_and_their_documents_get_their_real_names(self):
        self.site.pages['/formation/home/'] = '<a href="/formation/m/">M</a>'
        self.site.pages['/formation/m/'] = (
            '<html><title>Parcours</title><body><h3>2. Essai</h3><h1>2.1 La leçon témoin</h1><p>Texte.</p>'
            '<a href="/formation/fichiers/a123456789abc/">Téléchargez le pdf du cours. <b>Retranscription</b> Faites un clic-droit '
            'et cliquez</a></body></html>')
        self.site.files['/formation/fichiers/a123456789abc/'] = ('application/pdf', samples.pdf(['Convection naturelle']))
        self.collect()
        found = self.sql("SELECT title, module FROM documents WHERE module != '' ORDER BY id")
        self.assertEqual(found, [{'title': '2.1 La leçon témoin', 'module': 'Parcours — 2. Essai'},
                                 {'title': '2.1 La leçon témoin — Pdf du cours. Retranscription', 'module': 'Parcours — 2. Essai'}])
        self.assertEqual(self.sql("SELECT titre FROM pages WHERE url LIKE '%/m/'"), [{'titre': 'Parcours'}])


class PageTest(unittest.TestCase):
    def test_robots_rules(self):
        robots = cs.Robots('User-agent: X\nDisallow: /\n\nUser-agent: *\nDisallow: /*id_product\nDisallow: /a\nAllow: /a/b$')
        cases = {'/x?id_product=1': False, '/a/c': False, '/a/b': True, '/a/b/c': False, '/formation/': True}
        for path, allowed in cases.items():
            self.assertEqual(robots.allowed('https://s.fr' + path), allowed, path)

    def test_numbers_of_a_course_are_not_masked(self):
        text = 'Epaisseur 0,12 m, R = 7.5, DTU 45.11, 2026, 0123456789012'
        self.assertEqual(web_page.masker()(text), text)

    def test_forbidden_words_do_not_catch_course_titles(self):
        self.assertIsNotNone(cs.FORBIDDEN.search('/formation/aide/signaler/'))
        for path in ('/formation/determiner-le-risque/', '/formation/cartographie/', '/formation/validite-dtu/'):
            self.assertIsNone(cs.FORBIDDEN.search(path), path)


if __name__ == '__main__':
    unittest.main()
