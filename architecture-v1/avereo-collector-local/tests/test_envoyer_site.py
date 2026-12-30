"""Copie en ligne : contenu, exclusions, et envoi vers un faux serveur (ssh et scp simulés dans un dossier)."""
import os
import sqlite3
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import envoyer_site
import indexer
from tests import samples
from tests.test_collecter_site import CollectTestCase

SSH = '#!/bin/sh\nwhile [ "$1" = "-o" ]; do shift 2; done\nshift\ncd "$FAUX_SERVEUR" && exec sh -c "$*"\n'
SCP = ('#!/bin/sh\nshift\nwhile [ "$1" = "-o" ]; do shift 2; done\ncp "$1" "$FAUX_SERVEUR/${2#*:}"\n'
       'echo "$2" >> "$FAUX_SERVEUR/journal"\n'
       '[ -z "$ABIMER" ] || printf X | dd of="$FAUX_SERVEUR/${2#*:}" bs=1 seek=1600 conv=notrunc 2>/dev/null\n')


class SendTestCase(CollectTestCase):
    def setUp(self):
        super().setUp()
        self.local = self.root / 'sources'
        self.local.mkdir()
        (self.local / 'prive.txt').write_text('Contenu reserve de Confidentia', encoding='utf-8')
        self.workspace = tempfile.TemporaryDirectory()
        self.addCleanup(self.workspace.cleanup)

    def index_and_collect(self):
        indexer.run({'sources': [{'code': 'AUTRE', 'formation': 'Confidentia', 'chemin': str(self.local)}]}, self.data,
                    log=lambda *a: None)
        self.collect()

    def prepare(self):
        folder = tempfile.mkdtemp(dir=self.workspace.name)
        return envoyer_site.prepare(self.data, folder)

    def read(self, files, query):
        conn = sqlite3.connect(files['index.sqlite'])
        try:
            return conn.execute(query).fetchall()
        finally:
            conn.close()


class ContentTest(SendTestCase):
    def test_copy_holds_only_the_site(self):
        self.index_and_collect()
        files, sums, summary = self.prepare()
        self.assertEqual(summary['sources présentes'], ['SITE_TEST'])
        self.assertEqual((summary['documents'], summary['visuels']), (4, 1))
        self.assertEqual(set(files), set(sums))
        content = files['index.sqlite'].read_bytes()
        for word in (b'Confidentia', b'reserve', str(self.root).encode()):
            self.assertNotIn(word, content)
        self.assertEqual(self.read(files, "SELECT COUNT(*) FROM passages WHERE passages MATCH 'capillaires'"), [(1,)])
        self.assertEqual(self.read(files, 'SELECT actif FROM sources'), [(0,)])
        for name, in self.read(files, 'SELECT path FROM documents UNION SELECT chemin FROM visuels'):
            self.assertIn(name, files)

    def test_documents_already_on_the_computer_stay_there(self):
        (self.local / 'cours.pdf').write_bytes(self.site.files['/files/cours.pdf'][1])
        self.index_and_collect()
        files, _, _ = self.prepare()
        self.assertFalse(any(name.endswith('.pdf') for name in files))
        self.assertEqual(self.read(files, "SELECT status, reason FROM documents WHERE kind = 'PDF'"),
                         [('DOUBLON', 'identique à un document local non envoyé')])

    def test_kept_back_paths_leave_with_everything_found_on_them(self):
        self.index_and_collect()
        self.settings(**{'non envoyés': ['/formation/module-1/']})
        files, _, summary = self.prepare()
        self.assertEqual((summary['documents'], summary['visuels']), (2, 0))
        self.assertFalse(any(name.endswith(('.pdf', '.png')) for name in files))
        text = files['index.sqlite'].read_bytes()
        for word in (b'capillaires', b'salpetre', b'module-1', b'video.example.org'):
            self.assertNotIn(word, text)

    def test_access_date_stays_on_the_computer(self):
        self.index_and_collect()
        page = next(self.data.rglob('PAGES/*.html'))
        mention = 'Cette formation est accessible jusqu’au <strong>1er Juin 2031 à 08h05</strong>'
        page.write_text(page.read_text(encoding='utf-8').replace('</body>', f'<p>{mention}</p></body>'), encoding='utf-8')
        conn = sqlite3.connect(indexer.db_path(self.data))
        with conn:
            conn.execute("UPDATE passages SET text = 'Cette formation est accessible jusqu''au 01 Juin 2031 à 08h05' "
                         "|| char(10) || text")
        conn.close()
        files, sums, summary = self.prepare()
        self.assertEqual(summary['pages sans la date d’accès'], 1)
        self.assertNotIn(b'2031', files['index.sqlite'].read_bytes())
        for name, path in files.items():
            if name.endswith('.html'):
                self.assertNotIn('accessible jusqu', path.read_text(encoding='utf-8'))
            self.assertEqual(sums[name], envoyer_site._digest(path))
        self.assertIn('2031', page.read_text(encoding='utf-8'))

    def test_windows_paths_become_relative(self):
        self.assertEqual(envoyer_site._relative('C:\\GED\\02_SITES\\PAGES\\00001_v1.html'), 'PAGES/00001_v1.html')

    def test_missing_file_stops_everything(self):
        self.index_and_collect()
        next(self.data.rglob('PAGES/*.html')).unlink()
        with self.assertRaisesRegex(envoyer_site.Failure, 'introuvables'):
            self.prepare()

    def test_local_database_is_unchanged(self):
        self.index_and_collect()
        before = indexer.db_path(self.data).read_bytes()
        self.prepare()
        self.assertEqual(indexer.db_path(self.data).read_bytes(), before)

    def test_server_must_be_a_plain_alias(self):
        with self.assertRaises(envoyer_site.Failure):
            envoyer_site.check_server('-oProxyCommand=calc')


@unittest.skipIf(os.name == 'nt', 'faux serveur écrit pour un interpréteur sh')
class TransferTest(SendTestCase):
    def setUp(self):
        super().setUp()
        self.index_and_collect()
        tools, self.server = self.root / 'outils', self.root / 'serveur'
        tools.mkdir(), self.server.mkdir()
        for name, text in (('ssh', SSH), ('scp', SCP)):
            (tools / name).write_text(text)
            (tools / name).chmod(0o755)
        fake = mock.patch.dict(os.environ, {'PATH': f'{tools}{os.pathsep}{os.environ["PATH"]}',
                                            'FAUX_SERVEUR': str(self.server)})
        fake.start()
        self.addCleanup(fake.stop)
        self.folder = self.server / envoyer_site.REMOTE

    def send(self):
        files, sums, _ = self.prepare()
        missing = envoyer_site.missing_files(files, sums, 'faux')
        envoyer_site.send(files, sums, missing, 'faux', tempfile.mkdtemp(dir=self.workspace.name), log=lambda *a: None)
        return files, missing

    def test_first_transfer_in_several_batches(self):
        with mock.patch.object(envoyer_site, 'BATCH', 1):
            files, missing = self.send()
        self.assertEqual(len(missing), len(files))
        self.assertEqual(sum('lot-' in line for line in (self.server / 'journal').read_text().splitlines()), len(files))
        for name, path in files.items():
            self.assertEqual((self.folder / 'actuel' / name).read_bytes(), path.read_bytes())
        self.assertEqual(self.folder.stat().st_mode & 0o777, 0o700)
        self.assertEqual({path.name for path in self.folder.iterdir()}, {'objets', 'versions', 'actuel'})

    def test_next_transfer_only_sends_what_is_new(self):
        self.send()
        first = (self.folder / 'actuel').resolve()
        self.site.pages['/formation/module-2/'] = '<html><title>Module 2</title><body><p>Texte neuf.</p></body></html>'
        self.collect()
        with mock.patch.object(envoyer_site, 'datetime') as clock:
            clock.now.return_value.strftime.return_value = '20300101-000000'
            _, missing = self.send()
        self.assertEqual(sorted(path.suffix for _, path in missing), ['.html', '.sqlite'])
        self.assertNotEqual((self.folder / 'actuel').resolve(), first)
        self.assertTrue((first / 'index.sqlite').is_file())
        pdf = next((self.folder / 'actuel' / 'PAGES').glob('*.pdf'))
        self.assertEqual(pdf.stat().st_nlink, 3)

    def test_damaged_transfer_changes_nothing(self):
        with mock.patch.dict(os.environ, {'ABIMER': '1'}), self.assertRaises(envoyer_site.Failure):
            self.send()
        self.assertFalse((self.folder / 'actuel').exists())
        self.assertEqual(list((self.folder / 'objets').iterdir()), [])


if __name__ == '__main__':
    unittest.main()
