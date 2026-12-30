import re
import unittest

import sommaire_site
from tests import samples
from tests.test_collecter_site import CollectTestCase


class SummaryTest(CollectTestCase):
    def test_lessons_are_grouped_with_their_documents(self):
        self.site.pages['/formation/home/'] = '<a href="/formation/f/?idbloc=1&amp;idlecon=2">L</a>'
        self.site.pages['/formation/f/'] = (
            '<html><title>Ma formation</title><body><h3>1. Bases</h3><h1>1.2 L\'air &amp; l\'eau</h1><p>Texte.</p>'
            '<h3>1. Bases</h3><a href="/formation/fichiers/x/">Fiche</a><img src="/img/schema.png" alt="Coupe"></body></html>')
        self.site.files['/formation/fichiers/x/'] = ('application/pdf', samples.pdf(['Fiche air']))
        self.site.names['/formation/fichiers/x/'] = 'attachment; filename="Fiche <air>.pdf"'
        self.collect()
        before = self.sql('SELECT * FROM documents')
        path, lessons, documents = sommaire_site.write(self.data)
        html = path.read_text(encoding='utf-8')
        self.assertEqual((lessons, documents), (1, 1))
        for text in ('Ma formation (1)', '1. Bases (1)', '1.2 L&#x27;air &amp; l&#x27;eau', 'Fiche &lt;air&gt;', 'Coupe'):
            self.assertIn(text, html)
        links = [link for link in re.findall(r'href="([^"]+)"', html) if not link.startswith('http')]
        self.assertEqual(len(links), 4)
        self.assertTrue(all((path.parent / link).is_file() for link in links))
        self.assertEqual(self.sql('SELECT * FROM documents'), before)


if __name__ == '__main__':
    unittest.main()
