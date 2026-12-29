"""Lecture d'une page web : texte utile, liens, images, vidéos, formulaire de connexion et copie nettoyée.

Les scripts, menus, formulaires et commentaires sont écartés ; les adresses e-mail, les téléphones et
les mots donnés à masquer sont remplacés, pour ne garder aucune donnée personnelle.
"""
import re
from dataclasses import dataclass, field
from html import escape
from html.parser import HTMLParser

VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}
DROPPED = {'script', 'style', 'noscript', 'template', 'svg', 'form', 'nav', 'header', 'footer', 'button', 'select'}
BLOCKS = {'p', 'div', 'li', 'section', 'article', 'tr', 'table', 'ul', 'ol', 'dl', 'dd', 'dt', 'blockquote', 'figure',
          'figcaption', 'main', 'aside', 'br', 'hr', 'body', 'pre', 'td', 'th'}
HEADINGS = {'h1', 'h2', 'h3', 'h4', 'h5', 'h6'}
PERSONAL = re.compile(r'(?<![a-z])(comments?|commentaires?|profile?|avatar)(?![a-z])', re.I)
CAPTCHA = re.compile(r'g-recaptcha|h-captcha|cf-turnstile', re.I)
EMAIL = re.compile(r'[\w.+-]+@[\w-]+(?:\.[\w-]+)+')
PHONE = re.compile(r'(?<![\d.,])(?:(?:\+|00)33[\s.-]?(?:\(0\)[\s.-]?)?|0)[1-9](?:[\s.-]?\d{2}){4}(?![\d])')
KEPT_ATTRIBUTES = {'href', 'src', 'alt', 'title', 'colspan', 'rowspan'}


@dataclass
class Form:
    action: str = ''
    method: str = 'get'
    fields: list = field(default_factory=list)  # (type, nom, valeur)

    @property
    def has_password(self):
        return any(kind == 'password' for kind, _, _ in self.fields)


@dataclass
class Page:
    title: str = ''
    paragraphs: list = field(default_factory=list)  # (texte, est_un_titre)
    links: list = field(default_factory=list)       # toutes les adresses, menus compris (pour trouver les leçons)
    images: list = field(default_factory=list)      # (adresse, texte alternatif), hors menus
    videos: list = field(default_factory=list)
    forms: list = field(default_factory=list)
    captcha: bool = False
    html: str = ''

    @property
    def login_form(self):
        return next((form for form in self.forms if form.has_password), None)

    @property
    def text(self):
        return '\n'.join(text for text, _ in self.paragraphs)


def masker(words=()):
    """Fonction qui remplace les coordonnées et les mots donnés (nom, prénom…)."""
    words = sorted({word.strip() for word in words if len(word.strip()) > 1}, key=len, reverse=True)
    names = re.compile(r'(?<!\w)(?:' + '|'.join(map(re.escape, words)) + r')(?!\w)', re.I) if words else None

    def mask(text):
        text = PHONE.sub('[téléphone masqué]', EMAIL.sub('[e-mail masqué]', text))
        return names.sub('[nom masqué]', text) if names else text
    return mask


class _Reader(HTMLParser):
    def __init__(self, mask):
        super().__init__(convert_charrefs=True)
        self.page, self.mask = Page(), mask
        self.stack = []       # (balise, écartée)
        self.buffer, self.heading, self.in_title, self.out = [], False, False, []
        self.form = None

    @property
    def dropped(self):
        return bool(self.stack) and self.stack[-1][1]

    def handle_starttag(self, tag, attrs):
        attrs = {name: value or '' for name, value in attrs}
        label = f"{attrs.get('class', '')} {attrs.get('id', '')}"
        if CAPTCHA.search(label):
            self.page.captcha = True
        dropped = self.dropped or tag in DROPPED or (tag not in ('html', 'body') and bool(PERSONAL.search(label)))
        self._collect(tag, attrs, dropped)
        if tag == 'title' and not self.page.title:
            self.in_title = True
        if not dropped:
            if tag in BLOCKS or tag in HEADINGS:
                self._flush()
            if tag in HEADINGS:
                self.heading = True
            if tag not in ('html', 'head', 'body', 'meta', 'link', 'base', 'title', 'input'):
                kept = ''.join(f' {name}="{escape(self.mask(strip_query(value)) if name in ("href", "src") else self.mask(value))}"'
                               for name, value in attrs.items() if name in KEPT_ATTRIBUTES)
                self.out.append(f'<{tag}{kept}>')
        if tag not in VOID:
            self.stack.append((tag, dropped))

    def _collect(self, tag, attrs, dropped):
        if tag == 'form':
            self.form = Form(attrs.get('action', ''), attrs.get('method', 'get').lower())
            self.page.forms.append(self.form)
        elif tag in ('input', 'button') and self.form is not None:
            kind = attrs.get('type', 'text' if tag == 'input' else 'submit').lower()
            self.form.fields.append((kind, attrs.get('name', ''), attrs.get('value', '')))
        elif tag == 'a' and attrs.get('href'):
            self.page.links.append(attrs['href'])
        elif tag == 'img' and not dropped:
            address = attrs.get('data-src') or attrs.get('data-lazy-src') or attrs.get('src', '')
            if address and not address.startswith('data:'):
                self.page.images.append((address, self.mask(attrs.get('alt', '').strip())))
        elif tag in ('iframe', 'video', 'source') and not dropped:
            address = attrs.get('src') or attrs.get('data-src', '')
            if address and not (tag == 'source' and not any(name == 'video' for name, _ in self.stack)):
                self.page.videos.append(address)

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID:
            self.handle_endtag(tag)

    def handle_endtag(self, tag):
        if tag == 'title':
            self.in_title = False
        if tag == 'form':
            self.form = None
        index = next((i for i in range(len(self.stack) - 1, -1, -1) if self.stack[i][0] == tag), None)
        if index is None:
            return
        dropped = self.stack[index][1]
        del self.stack[index:]
        if not dropped:
            if tag in BLOCKS or tag in HEADINGS:
                self._flush()
            if tag not in ('html', 'head', 'body', 'title'):
                self.out.append(f'</{tag}>')

    def handle_data(self, data):
        if self.in_title:
            self.page.title += data
        elif not self.dropped and not any(name == 'head' for name, _ in self.stack):
            self.buffer.append(data)
            self.out.append(escape(self.mask(data), quote=False))

    def _flush(self):
        text = self.mask(' '.join(''.join(self.buffer).split()))
        if text:
            self.page.paragraphs.append((text, self.heading))
        self.buffer, self.heading = [], False


def strip_query(address):
    """Adresse sans paramètres : ils peuvent porter une signature ou un jeton de session."""
    return re.split(r'[?#]', address, maxsplit=1)[0]


def read(html, mask=None):
    reader = _Reader(mask or masker())
    reader.feed(html)
    reader.close()
    reader._flush()
    page = reader.page
    page.title = reader.mask(' '.join(page.title.split()))
    page.html = ('<!DOCTYPE html>\n<html lang="fr"><head><meta charset="utf-8">'
                 f'<title>{escape(page.title)}</title></head><body>{"".join(reader.out)}</body></html>\n')
    return page
