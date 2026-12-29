"""Copie en ligne : contenu de l'archive, et envoi vers un faux serveur (ssh et scp simulés dans un dossier)."""
import os
import sqlite3
import tarfile
import unittest
from pathlib import Path
from unittest import mock

import envoyer_site
import indexer
from tests.test_collecter_site import CollectTestCase

SSH = '#!/bin/sh\nwhile [ "$1" = "-o" ]; do shift 2; done\nshift\ncd "$FAUX_SERVEUR" && exec sh -c "$*"\n'
SCP = ('#!/bin/sh\nshift\nwhile [ "$1" = "-o" ]; do shift 2; done\ncp "$1" "$FAUX_SERVEUR/${2#*:}"\n'
       '[ -z "$ABIMER" ] || echo x >> "$FAUX_SERVEUR/${2#*:}"\n')


class SendTest(CollectTestCase):
    def setUp(self):
        super().setUp()
        local = self.root / 'sources'
        local.mkdir()
        (local / 'prive.txt').write_text('Contenu reserve de Confidentia', encoding='utf-8')
        indexer.run({'sources': [{'code': 'AUTRE', 'formation': 'Confidentia', 'chemin': str(local)}]}, self.data,
                    log=lambda *a: None)
        self.collect()

    def test_archive_holds_only_the_site(self):
        archive, summary = envoyer_site.prepare(self.data)
        self.assertEqual(summary['sources présentes'], ['SITE_TEST'])
        self.assertEqual((summary['documents'], summary['visuels']), (4, 1))
        with tarfile.open(archive) as tar:
            tar.extractall(self.root / 'lu')
        base = next((self.root / 'lu').rglob('index.sqlite'))
        content = base.read_bytes()
        for word in (b'Confidentia', b'reserve', str(self.root).encode()):
            self.assertNotIn(word, content)
        conn = sqlite3.connect(base)
        paths = [row[0] for row in conn.execute('SELECT path FROM documents UNION SELECT chemin FROM visuels')]
        found = conn.execute("SELECT COUNT(*) FROM passages WHERE passages MATCH 'capillaires'").fetchone()[0]
        active = conn.execute('SELECT actif FROM sources').fetchall()
        conn.close()
        self.assertTrue(all((base.parent / path).is_file() for path in paths))
        self.assertEqual((found, active), (1, [(0,)]))

    def test_windows_paths_become_relative(self):
        self.assertEqual(envoyer_site._relative('C:\\GED\\02_SITES\\PAGES\\00001_v1.html'), 'PAGES/00001_v1.html')

    def test_missing_file_stops_everything(self):
        next(self.data.rglob('PAGES/*.html')).unlink()
        with self.assertRaisesRegex(envoyer_site.Failure, 'introuvables'):
            envoyer_site.prepare(self.data)

    def test_local_database_is_unchanged(self):
        before = indexer.db_path(self.data).read_bytes()
        envoyer_site.prepare(self.data)
        self.assertEqual(indexer.db_path(self.data).read_bytes(), before)

    @unittest.skipIf(os.name == 'nt', 'faux serveur écrit pour un interpréteur sh')
    def test_transfer_is_checked_and_switches_the_link(self):
        tools, server = self.root / 'outils', self.root / 'serveur'
        tools.mkdir(), server.mkdir()
        for name, text in (('ssh', SSH), ('scp', SCP)):
            (tools / name).write_text(text)
            (tools / name).chmod(0o755)
        archive, _ = envoyer_site.prepare(self.data)
        environment = {'PATH': f'{tools}{os.pathsep}{os.environ["PATH"]}', 'FAUX_SERVEUR': str(server)}
        with mock.patch.dict(os.environ, {**environment, 'ABIMER': '1'}):
            with self.assertRaises(envoyer_site.Failure):
                envoyer_site.send(archive, 'faux')
        self.assertFalse((server / envoyer_site.REMOTE / 'actuel').exists())
        with mock.patch.dict(os.environ, environment):
            envoyer_site.send(archive, 'faux')
        folder = server / envoyer_site.REMOTE
        self.assertTrue((folder / 'actuel' / 'index.sqlite').is_file())
        self.assertEqual(folder.stat().st_mode & 0o777, 0o700)

    def test_server_must_be_a_plain_alias(self):
        with self.assertRaises(envoyer_site.Failure):
            envoyer_site.send(Path('x'), '-oProxyCommand=calc')


if __name__ == '__main__':
    unittest.main()
