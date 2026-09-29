import os
import tempfile
import unittest
from pathlib import Path

import indexer
import search
from tests import samples


def silent(*args):
    pass


class IndexerTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        root = Path(self.tmp.name)
        self.sources, self.data = root / 'sources', root / 'donnees'
        fiche = samples.docx([('Étanchéité à l’air', 'Titre1'), ('Traiter les interfaces des menuiseries.', '')])
        files = {
            'J11_Ventilation/cours-transcript.txt': samples.TRANSCRIPT.encode('utf-8'),
            'J16_Etancheite/fiche.docx': fiche,
            'J16_Etancheite/fiche - copie.docx': fiche,
            'thermique.pdf': samples.pdf(['Les ponts thermiques du plancher', '']),
            'schema.png': b'\x89PNG\r\n\x1a\n',
            'Contrat-Signed-2025.pdf': samples.pdf(['Contrat de formation']),
            'vide.docx': b'',
        }
        for rel_path, data in files.items():
            path = self.sources / rel_path
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
        self.config = {'sources': [{'code': 'TEST', 'formation': 'Formation test',
                                    'chemin': str(self.sources), 'exclure': ['*Signed-*']}]}

    def tearDown(self):
        self.tmp.cleanup()

    def index(self):
        return indexer.run(self.config, self.data, log=silent)

    def query(self, work):
        conn = indexer.connect(indexer.db_path(self.data))
        try:
            return work(conn)
        finally:
            conn.close()

    def statuses(self):
        return self.query(lambda conn: {row['rel_path']: row['status']
                                        for row in conn.execute('SELECT rel_path, status FROM documents')})

    def find(self, text):
        return self.query(lambda conn: search.search(conn, text))

    def test_every_file_gets_a_status(self):
        self.index()
        statuses = self.statuses()
        self.assertEqual(statuses['J11_Ventilation/cours-transcript.txt'], 'INDEXE')
        self.assertEqual(statuses['thermique.pdf'], 'INDEXE')
        self.assertEqual(statuses['schema.png'], 'NON_PRIS_EN_CHARGE')
        self.assertEqual(statuses['Contrat-Signed-2025.pdf'], 'EXCLU')
        self.assertEqual(statuses['vide.docx'], 'SANS_TEXTE')
        self.assertEqual(sorted([statuses['J16_Etancheite/fiche.docx'], statuses['J16_Etancheite/fiche - copie.docx']]),
                         ['DOUBLON', 'INDEXE'])

    def test_search_ignores_accents_and_plurals(self):
        self.index()
        found = self.find('etancheite menuiserie')['results']
        self.assertEqual(len(found), 1)
        self.assertTrue(found[0]['title'].startswith('fiche'))
        thermal = self.find('pont thermique')['results'][0]
        self.assertEqual((thermal['title'], thermal['loc'], thermal['page']), ('thermique', 'p. 1', 1))
        self.assertIn('\x02', thermal['extrait'])

    def test_transcript_results_carry_their_timestamps(self):
        self.index()
        result = self.find('double flux')['results'][0]
        self.assertEqual(result['kind'], 'Transcript')
        self.assertTrue(result['loc'].startswith('00:00:02'))
        self.assertEqual(result['module'], 'J11 Ventilation')

    def test_title_matches_do_not_hide_the_matching_page(self):
        (self.sources / 'ventilation double flux.pdf').write_bytes(
            samples.pdf(['Introduction generale et sommaire du cours', 'La double flux recupere la chaleur']))
        self.index()
        result = next(r for r in self.find('double flux')['results'] if r['title'] == 'ventilation double flux')
        self.assertEqual((result['loc'], result['count'], result['autres']), ('p. 2', 1, []))

    def test_falls_back_to_any_word(self):
        self.index()
        response = self.find('ventilation chaudière')
        self.assertEqual(response['operator'], 'OR')
        self.assertEqual(response['total'], 1)

    def test_excluded_files_are_never_searchable(self):
        self.index()
        self.assertEqual(self.find('contrat')['total'], 0)

    def test_second_run_only_reads_changes(self):
        self.index()
        self.assertEqual(self.index()['traités'], 0)
        (self.sources / 'thermique.pdf').write_bytes(samples.pdf(['Isolation des combles perdus']))
        (self.sources / 'schema.png').unlink()
        stats = self.index()
        self.assertEqual((stats['traités'], stats['disparus']), (1, 1))
        self.assertEqual(self.find('combles')['total'], 1)
        self.assertEqual(self.find('plancher')['total'], 0)

    def test_duplicate_is_read_when_original_disappears(self):
        self.index()
        indexed = [path for path, status in self.statuses().items() if path.startswith('J16') and status == 'INDEXE']
        (self.sources / indexed[0]).unlink()
        self.index()
        self.assertEqual(self.find('menuiseries')['total'], 1)

    def test_duplicate_is_read_when_original_changes(self):
        self.index()
        indexed = [path for path, status in self.statuses().items() if path.startswith('J16') and status == 'INDEXE']
        (self.sources / indexed[0]).write_bytes(samples.docx([('Ventilation hygroréglable', '')]))
        self.index()
        self.assertEqual(self.find('menuiseries')['total'], 1)
        self.assertEqual(self.find('hygroreglable')['total'], 1)

    def test_relative_data_folder(self):
        previous = os.getcwd()
        os.chdir(self.data.parent)
        try:
            indexer.run(self.config, Path('donnees'), log=silent)
        finally:
            os.chdir(previous)
        self.assertEqual(len(list((self.data / '01_FORMATIONS' / 'TEST' / 'RAW').glob('*.md'))), 3)

    def test_raw_text_and_report_are_written(self):
        self.index()
        raw = list((self.data / '01_FORMATIONS' / 'TEST' / 'RAW').glob('* thermique.md'))
        self.assertEqual(len(raw), 1)
        self.assertIn('## p. 1', raw[0].read_text(encoding='utf-8'))
        report = next((self.data / '90_EXPORTS').glob('rapport-indexation-*.md')).read_text(encoding='utf-8')
        self.assertIn('`schema.png`', report)
        self.assertIn('Exclus par la configuration (1)', report)


class LabelTest(unittest.TestCase):
    def test_module_labels(self):
        cases = {
            '21_Chauffage_J1_Formation_Cdp_la_Solive_Cours_J21(30032026)/a.pdf': 'J21 — Chauffage J1 (30/03/2026)',
            '44_Auto_évaluation 7  étude de cas_J44(05062026)/a.pdf': 'J44 — Auto évaluation 7 étude de cas (05/06/2026)',
            'Habitologue_Module_5_Isolation/a.pdf': 'Module 5 Isolation',
            'Cours thermographie-20260429T145843Z-3-001/x/a.pptx': 'Cours thermographie',
            'racine.pdf': '',
        }
        for rel_path, label in cases.items():
            self.assertEqual(indexer.module_label(rel_path), label)

    def test_files_without_extension_keep_their_full_title(self):
        self.assertEqual(indexer.title_from('J26/2. Arrêté du 24 mars 1982'), '2. Arrêté du 24 mars 1982')
        self.assertEqual(indexer.file_extension('J26/2. Arrêté du 24 mars 1982'), '')
        self.assertEqual(indexer.title_from('M1/1_1 Le role.pdf'), '1 1 Le role')


if __name__ == '__main__':
    unittest.main()
