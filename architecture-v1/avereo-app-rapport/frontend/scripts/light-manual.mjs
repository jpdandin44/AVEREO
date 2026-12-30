import { readFileSync } from 'node:fs';
import { Marked } from 'marked';

const guide = new URL('../../docs/manuel-utilisateur-light.md', import.meta.url);
const read = file => readFileSync(new URL(file, guide));
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;');

// Seuls le Markdown du dépôt et ses captures recadrées entrent dans le paquet.
export function lightManual() {
  const links = [];
  const markdown = new Marked({ renderer: {
    html() { throw new Error('HTML brut interdit dans le manuel Light.'); },
    link() { throw new Error('Le manuel Light doit rester autonome.'); },
    heading({ depth, text }) {
      if (depth !== 2) return '<h' + depth + '>' + escape(text) + '</h' + depth + '>';
      const id = 'etape-' + (links.length + 1);
      links.push(`<a href="#${id}">${escape(text)}</a>`);
      return `<h2 id="${id}" tabindex="-1">${escape(text)}</h2>`;
    },
    image({ href, text }) {
      if (!/^illustrations\/light\/[a-z-]+\.png$/.test(href)) throw new Error('Illustration Light inattendue.');
      const png = read(href).toString('base64');
      return `<button class="zoom" type="button" aria-haspopup="dialog">
        <img src="data:image/png;base64,${png}" alt="${escape(text)}"><span>Agrandir</span></button>`;
    },
  } });
  const source = read(guide).toString('utf8').replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '');
  const article = markdown.parse(source);
  if (!links.length || article.includes('<?')) throw new Error('Manuel Light invalide.');
  const template = readFileSync(new URL('../public/light/manuel.php', import.meta.url), 'utf8');
  return template.replace('<!-- sommaire -->', () => links.join('\n'))
    .replace('<!-- manuel -->', () => article);
}
