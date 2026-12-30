import unittest

import extract
from tests import samples


class ExtractTest(unittest.TestCase):
    def test_pdf_passages_by_page_skip_blank_pages(self):
        result = extract.extract(samples.pdf(['Les ponts thermiques du plancher', '']), '.pdf')
        self.assertEqual(result.units, 2)
        self.assertEqual([(p.loc, p.page) for p in result.passages], [('p. 1', 1)])
        self.assertIn('ponts thermiques', result.passages[0].text)

    def test_docx_headings_open_new_passages(self):
        data = samples.docx([
            ('Étanchéité à l’air', 'Titre1'), ('Traiter les interfaces des menuiseries.', ''),
            ('Ventilation', 'Heading1'), ('Débit de la cuisine.', ''),
        ])
        result = extract.extract(data, '.docx')
        self.assertEqual([p.loc for p in result.passages],
                         ['partie 1 — Étanchéité à l’air', 'partie 2 — Ventilation'])
        self.assertIn('interfaces des menuiseries', result.passages[0].text)

    def test_pptx_slides_with_speaker_notes(self):
        data = samples.pptx([('Pont thermique', 'Insister sur la condensation'), ('Isolation', '')])
        result = extract.extract(data, '.pptx')
        self.assertEqual([p.loc for p in result.passages], ['diapo 1', 'diapo 2'])
        self.assertTrue(result.passages[0].text.endswith('Notes : Insister sur la condensation'))

    def test_xlsx_rows_joined_by_sheet(self):
        data = samples.xlsx('Débits', [['Cuisine', 135, 'm3/h'], ['Salle de bain', 30, 'm3/h']])
        result = extract.extract(data, '.xlsx')
        self.assertEqual(result.passages[0].loc, 'feuille « Débits »')
        self.assertIn('Cuisine | 135 | m3/h', result.passages[0].text)

    def test_transcript_keeps_timestamps_drops_speaker_labels(self):
        result = extract.extract(samples.TRANSCRIPT.encode('utf-8'), '.txt')
        self.assertEqual(result.kind, 'Transcript')
        self.assertEqual(result.passages[0].loc, '00:00:02 – 00:01:10')
        self.assertIn('VMC double flux', result.passages[0].text)
        self.assertNotIn('Speaker', result.passages[0].text)

    def test_plain_text_in_windows_encoding(self):
        result = extract.extract('Note sur l’hygrométrie\n\nÀ relire.'.encode('cp1252'), '.txt')
        self.assertEqual(result.kind, 'Texte')
        self.assertIn('hygrométrie', result.passages[0].text)

    def test_sniff_recognises_content(self):
        self.assertEqual(extract.sniff(samples.pdf(['Arrêté'])), '.pdf')
        self.assertEqual(extract.sniff(samples.docx([('Texte', '')])), '.docx')
        self.assertIsNone(extract.sniff(b'\x89PNG\r\n\x1a\n'))


if __name__ == '__main__':
    unittest.main()
