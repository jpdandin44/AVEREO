"""Collecte lente et respectueuse d'un site de formation, avec accord de son éditeur.

    python collecter_site.py --donnees "<dossier des données>" --pages 5

Sans IA et sans dépendance nouvelle. L'e-mail et le mot de passe sont demandés à l'écran. Avec l'accord de
l'utilisateur, ils sont gardés dans le coffre de Windows, jamais dans un fichier (--oublier les efface). Le bilan écrit dans 90_EXPORTS ne contient ni titre, ni texte, ni adresse de page.
"""
import argparse
import getpass
import hashlib
import json
import mimetypes
import re
import shutil
import sqlite3
import struct
import sys
import time
import urllib.error
import urllib.request
from collections import Counter, deque
from datetime import date
from http.cookiejar import CookieJar
from pathlib import Path
from urllib.parse import parse_qsl, quote, urldefrag, urlencode, urljoin, urlsplit, urlunsplit

import extract
import indexer
import vault
import web_page

USER_AGENT = 'AVEREO-Collector/0.1 (collecte autorisee, usage interne)'
SITES_FILE = 'sites.json'       # réglages propres à chaque site, dans le dossier des données : jamais dans le dépôt
RULES = 2                       # à augmenter quand les liens suivis changent : les pages connues sont relues
FILE_DELAY = 5                  # secondes entre deux fichiers ou images
MAX_SITE = 2 * 1024 ** 3        # place maximale prise par le site
MIN_FREE = 10 * 1024 ** 3       # place à laisser libre sur le disque
MAX_FILE = 100 * 1024 ** 2
MAX_PAGE = 10 * 1024 ** 2
MIN_IMAGE_SIDE = 150            # en dessous : pictogramme ou logo
MAX_ERRORS = 3                  # erreurs de suite avant arrêt
MAX_MISSING = 10                # pages introuvables (404) de suite avant arrêt
IMAGES = {'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/svg+xml': 'svg'}
FILES = set(extract.KINDS) | {'.zip', '.doc', '.ppt', '.xls'}
VIDEOS = {'.mp4', '.webm', '.mov', '.m4v', '.mp3', '.m4a'}
# Adresses jamais suivies : elles agissent sur le compte, ou montrent des personnes.
FORBIDDEN = re.compile(r'(?<![a-z])(?:log-?out|d[ée]connexion|sign-?out|reset|delete|supprimer|terminer|termin[ée]e?|'
                       r'completed?|valider|validate|quiz|comment(?:s|er|aires?)?|unsubscribe|desinscription|profile?s?|'
                       r'accounts?|(?:mon-)?compte|messages?|messagerie|members?|membres?|communaut[ée]|community|'
                       r'signaler|signalement|contact|forums?|panier|cart|checkout|paiement)(?![a-z])', re.I)


class Stop(Exception):
    """Arrêt volontaire de la collecte ; le message est destiné à l'utilisateur."""


def load_sites(data_dir):
    """Réglages des sites (modèle : sites.exemple.json) ; l'adresse, le rythme et l'accord sont dans la base."""
    path = Path(data_dir) / SITES_FILE
    if not path.is_file():
        raise Stop(f'Réglages des sites introuvables : {path} (modèle : sites.exemple.json).')
    try:
        sites = json.loads(path.read_text(encoding='utf-8-sig'))
        for site in sites.values():
            if not re.fullmatch(r'02_SITES/[A-Za-z0-9_-]+', site['dossier']):
                raise ValueError
            for name in ('chemins', 'téléchargements'):
                site[name] = tuple(site[name])
                if not all(re.fullmatch(r'/.+/', prefix) for prefix in site[name]):
                    raise ValueError
            site['non envoyés'] = tuple(site.get('non envoyés', ()))
            site['fichiers'] = {host.lower() for host in site['fichiers']}
            site['paramètres'] = tuple(site['paramètres'])
    except (ValueError, KeyError, TypeError, AttributeError):
        raise Stop(f'Réglages des sites illisibles : {path} (modèle : sites.exemple.json).')
    return sites


def pick_site(sites, code=None):
    """Source demandée, ou la seule décrite."""
    if code is None and len(sites) == 1:
        return next(iter(sites))
    if code not in sites:
        raise Stop(f'Précisez --source parmi : {", ".join(sorted(sites))}.')
    return code


class Limit(Exception):
    """Fichier trop gros, vidéo ou son."""


def _local(host):
    return host == '127.0.0.1'


def normalize(base, address):
    """Adresse absolue sans fragment, ou None si elle n'est pas une adresse web."""
    try:
        parts = urlsplit(urldefrag(urljoin(base, address.strip()))[0])
        if parts.scheme not in ('http', 'https') or not re.fullmatch(r'[a-z0-9.-]+', parts.hostname or ''):
            return None
        path = quote(parts.path or '/', safe="/%:@!$&'()*+,;=~-._")
        return urlunsplit((parts.scheme, parts.netloc.lower(), path, quote(parts.query, safe="=&%+:/?@!$'()*,;~-._"), ''))
    except ValueError:
        return None


def lesson_address(url, names):
    """Adresse d'une leçon, paramètres dans un ordre fixe ; None si un paramètre n'est pas prévu."""
    parts = urlsplit(url)
    values = parse_qsl(parts.query, keep_blank_values=True)
    if any(name not in names or not value.isdigit() for name, value in values) or len(dict(values)) != len(values):
        return None
    query = urlencode(sorted(values, key=lambda item: names.index(item[0])))
    return urlunsplit((parts.scheme, parts.netloc, parts.path, query, ''))


class Robots:
    """Règles de robots.txt pour tous les robots, jokers « * » et « $ » compris."""

    def __init__(self, text=''):
        self.rules, applies, reading_agents = [], False, False
        for line in text.splitlines():
            name, separator, value = line.split('#', 1)[0].partition(':')
            name, value = name.strip().lower(), value.strip()
            if not separator:
                continue
            if name == 'user-agent':
                applies = (applies if reading_agents else False) or value == '*' or 'avereo' in value.lower()
                reading_agents = True
                continue
            reading_agents = False
            if applies and name in ('allow', 'disallow') and value:
                pattern = re.escape(value).replace(r'\*', '.*')
                pattern = pattern[:-2] + '$' if pattern.endswith(r'\$') else pattern
                self.rules.append((len(value), name == 'allow', re.compile(pattern)))

    def allowed(self, url):
        parts = urlsplit(url)
        path = parts.path + (f'?{parts.query}' if parts.query else '')
        matches = [(size, allow) for size, allow, pattern in self.rules if pattern.match(path)]
        return max(matches)[1] if matches else True


class _Redirects(urllib.request.HTTPRedirectHandler):
    def __init__(self, hosts):
        self.hosts = hosts

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        parts = urlsplit(newurl)
        if parts.netloc.lower() not in self.hosts or (parts.scheme != 'https' and not _local(parts.hostname)):
            raise urllib.error.HTTPError(newurl, code, 'redirection hors du site', headers, fp)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


class Client:
    """Requêtes HTTP vers les seuls serveurs autorisés, avec un délai entre elles."""

    def __init__(self, hosts, page_delay, file_delay=FILE_DELAY, sleep=time.sleep):
        self.hosts, self.delays, self.sleep = hosts, {'page': page_delay, 'file': file_delay}, sleep
        self.last = None
        self.opener = urllib.request.build_opener(
            urllib.request.HTTPCookieProcessor(CookieJar()), _Redirects(hosts))

    def get(self, url, kind='page', data=None, etag=None, modified=None, referer=None):
        """(code, adresse finale, en-têtes, contenu) ; 304 et erreurs HTTP sont renvoyés comme codes."""
        parts = urlsplit(url)
        if parts.netloc.lower() not in self.hosts or (parts.scheme != 'https' and not _local(parts.hostname)):
            raise Stop('Adresse hors du site : requête refusée.')
        if self.last is not None:
            wait = self.delays[kind] - (time.monotonic() - self.last)
            if wait > 0:
                self.sleep(wait)
        headers = {'User-Agent': USER_AGENT, 'Accept-Language': 'fr'}
        headers.update({name: value for name, value in (('If-None-Match', etag), ('If-Modified-Since', modified),
                                                        ('Referer', referer)) if value})
        body = urlencode(data).encode('utf-8') if data is not None else None
        limit = MAX_PAGE if kind == 'page' else MAX_FILE
        try:
            with self.opener.open(urllib.request.Request(url, data=body, headers=headers), timeout=60) as answer:
                if kind == 'file' and answer.headers.get_content_maintype() in ('video', 'audio'):
                    raise Limit()
                content = answer.read(limit + 1)
                if len(content) > limit:
                    raise Limit()
                return answer.status, answer.url, answer.headers, content
        except urllib.error.HTTPError as error:
            return error.code, url, error.headers, b''
        finally:
            self.last = time.monotonic()


def decode(headers, content):
    charset = headers.get_content_charset() or 'utf-8'
    try:
        return content.decode(charset, errors='replace')
    except LookupError:
        return content.decode('utf-8', errors='replace')


def login(client, url, email, password):
    """Remplit le formulaire de connexion de la page ; lève Stop si l'accès n'est pas ouvert."""
    code, final, headers, content = client.get(url)
    if code != 200:
        raise Stop(f'Page de connexion indisponible (code {code}).')
    page = web_page.read(decode(headers, content))
    form = page.login_form
    if form is None:
        raise Stop('Aucun formulaire de connexion reconnu sur la page : rien n’a été envoyé.')
    if page.captcha:
        raise Stop('Le site demande de prouver que vous êtes humain : la collecte s’arrête, sans contourner ce contrôle.')
    action = normalize(final, form.action) if form.action else final
    if form.method != 'post' or action is None or urlsplit(action).netloc != urlsplit(url).netloc:
        raise Stop('Formulaire de connexion inhabituel : par prudence, le mot de passe n’a pas été envoyé.')
    names = [name for kind, name, _ in form.fields if name and kind in ('email', 'text')]
    user = next((n for n in names if re.search(r'mail|login|user|identifiant', n, re.I)), names[0] if names else None)
    if user is None:
        raise Stop('Champ e-mail introuvable dans le formulaire : rien n’a été envoyé.')
    data, submitted = [], False
    for kind, name, value in form.fields:
        if not name:
            continue
        if kind == 'password':
            data.append((name, password))
        elif name == user:
            data.append((name, email))
        elif kind == 'submit' and not submitted:
            data.append((name, value))
            submitted = True
        elif kind in ('hidden', 'text', 'email'):
            data.append((name, value))
    code, _, _, _ = client.get(action, data=data, referer=final)
    if code >= 400:
        raise Stop(f'Connexion refusée par le site (code {code}).')
    code, _, headers, content = client.get(url)
    if code != 200 or web_page.read(decode(headers, content)).login_form:
        raise Stop('Connexion non établie : e-mail ou mot de passe refusé, ou connexion par un autre moyen que le formulaire.')


def file_name(url, headers, content):
    """Nom d'un fichier : celui annoncé par le site, sinon celui de l'adresse ; l'extension est déduite au besoin."""
    name = headers.get_filename() or urllib.request.unquote(urlsplit(url).path.rstrip('/').rsplit('/', 1)[-1])
    try:
        name = name.encode('latin-1').decode('utf-8')  # en-tête UTF-8 lu comme du latin-1
    except (UnicodeEncodeError, UnicodeDecodeError):
        pass
    name = re.split(r'[\\/]', name)[-1].strip()
    if indexer.file_extension(name) in FILES:
        return name
    return name + (extract.sniff(content) or mimetypes.guess_extension(headers.get_content_type()) or '')


def image_size(data, kind):
    """(largeur, hauteur) lue dans l'en-tête, ou (None, None)."""
    try:
        if kind == 'png':
            return struct.unpack('>II', data[16:24])
        if kind == 'gif':
            return struct.unpack('<HH', data[6:10])
        if kind == 'webp' and data[12:16] == b'VP8X':
            return 1 + int.from_bytes(data[24:27], 'little'), 1 + int.from_bytes(data[27:30], 'little')
        if kind == 'webp' and data[12:16] == b'VP8 ':
            width, height = struct.unpack('<HH', data[26:30])
            return width & 0x3FFF, height & 0x3FFF
        if kind == 'webp' and data[12:16] == b'VP8L':
            bits = int.from_bytes(data[21:25], 'little')
            return 1 + (bits & 0x3FFF), 1 + (bits >> 14 & 0x3FFF)
        if kind == 'jpg':
            position = 2
            while position < len(data):
                marker, length = data[position + 1], struct.unpack('>H', data[position + 2:position + 4])[0]
                if marker in range(0xC0, 0xD0) and marker not in (0xC4, 0xC8, 0xCC):
                    height, width = struct.unpack('>HH', data[position + 5:position + 9])
                    return width, height
                position += 2 + length
    except (struct.error, IndexError):
        pass
    return None, None


def authorization(conn, code):
    """Source active et autorisation valide, ou Stop."""
    tables = {row[0] for row in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
    if not {'sources', 'autorisations', 'pages', 'versions', 'visuels'} <= tables:
        raise Stop('La base n’a pas les tables de la collecte de sites.')
    source = conn.execute("SELECT * FROM sources WHERE code = ? AND type = 'SITE_WEB'", (code,)).fetchone()
    if source is None:
        raise Stop(f'Source inconnue dans la base : {code}.')
    if not source['actif']:
        raise Stop('La collecte de ce site est coupée (actif = 0).')
    today = date.today().isoformat()
    grant = conn.execute("SELECT * FROM autorisations WHERE source_id = ? AND collecte_site = 1 AND date_accord <= ? "
                         "AND (fin_validite IS NULL OR fin_validite = '' OR fin_validite >= ?) ORDER BY id DESC LIMIT 1",
                         (source['id'], today, today)).fetchone()
    if grant is None:
        raise Stop('Aucune autorisation valide pour collecter ce site.')
    return source, grant


class Collector:
    def __init__(self, conn, data_dir, source, grant, client, robots, mask, site, log=print):
        self.conn, self.source, self.grant, self.client = conn, source, grant, client
        self.robots, self.mask, self.log = robots, mask, log
        self.scope, self.downloads = site['chemins'], site['téléchargements']
        self.file_hosts, self.lesson = site['fichiers'], site['paramètres']
        self.host = urlsplit(source['url_base']).netloc.lower()
        self.data_dir, self.folder = data_dir, data_dir / site['dossier']
        self.used = sum(f.stat().st_size for f in self.folder.rglob('*') if f.is_file())
        self.stats, self.codes, self.hosts, self.parameters = Counter(), Counter(), Counter(), Counter()
        self.page_sizes, self.seen_assets, self.blocks = [], set(), Counter()

    # --- Parcours -----------------------------------------------------------------

    def run(self, max_pages):
        base = normalize(self.source['url_base'], '')
        home = self._row(base, None, 'LEARNING_RESOURCE')
        self._sort_known()
        done, errors, missing, queue = set(), 0, 0, deque([home['id'], *self._to_read_again(home['id'])])
        reason = 'terminé'
        try:
            self._waiting_files(base)
            while self.stats['pages vues'] < max_pages:
                page_id = queue.popleft() if queue else self._next(done)
                if page_id is None:
                    break
                done.add(page_id)
                self._check_space()
                row = self.conn.execute('SELECT * FROM pages WHERE id = ?', (page_id,)).fetchone()
                self.log(f'Page {self.stats["pages vues"] + 1}/{max_pages}…')
                try:
                    result = self._page(row)
                except (urllib.error.URLError, OSError, Limit) as error:
                    self._failed(row, None, type(error).__name__)
                    result = 'erreur'
                self.conn.commit()
                errors = errors + 1 if result == 'erreur' else 0
                missing = missing + 1 if result == 'introuvable' else 0
                if missing >= MAX_MISSING:
                    raise Stop(f'{MAX_MISSING} pages introuvables de suite : arrêt par prudence.')
                if errors >= MAX_ERRORS:
                    raise Stop(f'{MAX_ERRORS} erreurs de suite : arrêt par prudence.')
            else:
                reason = 'nombre de pages demandé atteint'
        except Stop as stop:
            reason = str(stop)
        except KeyboardInterrupt:
            reason = 'arrêté par l’utilisateur'
        self.conn.commit()
        return reason

    def _sort_known(self):
        """Applique les chemins réglés aux adresses déjà connues : fichiers d'un côté, pages à écarter de l'autre."""
        for row in self.conn.execute("SELECT id, url FROM pages WHERE source_id = ? AND type_unite = 'LEARNING_RESOURCE' "
                                     "AND etat != 'SKIPPED'", (self.source['id'],)).fetchall():
            path = urlsplit(row['url']).path
            if path.startswith(self.downloads):
                self.conn.execute("UPDATE pages SET type_unite = 'DOWNLOAD' WHERE id = ?", (row['id'],))
            elif not path.startswith(self.scope) or FORBIDDEN.search(path):
                self.conn.execute("UPDATE pages SET etat = 'SKIPPED' WHERE id = ?", (row['id'],))
                self.stats['adresses connues écartées'] += 1
        self.conn.commit()

    def _waiting_files(self, base):
        """Fichiers repérés lors d'un passage précédent et jamais reçus."""
        rows = [row for row in self.conn.execute(
            "SELECT * FROM pages WHERE source_id = ? AND type_unite = 'DOWNLOAD' AND vue_le IS NULL ORDER BY id",
            (self.source['id'],)) if urlsplit(row['url']).path.startswith(self.downloads)]
        for number, row in enumerate(rows, start=1):
            self.log(f'Fichier en attente {number}/{len(rows)}…')
            self._asset(row['url'], {'id': row['parent_id']}, base, self._file)
            self.conn.commit()

    def _to_read_again(self, home):
        """Pages déjà lues, si les règles ont changé depuis : elles peuvent mener à des leçons ignorées jusque-là."""
        last = self.conn.execute('SELECT summary FROM runs WHERE source_id = ? ORDER BY id DESC LIMIT 1',
                                 (self.source['id'],)).fetchone()
        if last is None or json.loads(last['summary']).get('règles') == RULES:
            return []
        return [row['id'] for row in self.conn.execute(
            "SELECT id FROM pages WHERE source_id = ? AND type_unite = 'LEARNING_RESOURCE' AND collectee_le IS NOT NULL "
            'AND id != ? ORDER BY id', (self.source['id'], home))]

    def _next(self, done):
        """D'abord les pages jamais lues, leçons en tête, puis celles vues il y a le plus longtemps."""
        for row in self.conn.execute(
                "SELECT id FROM pages WHERE source_id = ? AND type_unite = 'LEARNING_RESOURCE' AND etat != 'SKIPPED' "
                "ORDER BY vue_le IS NOT NULL, CASE WHEN vue_le IS NULL THEN instr(url, '?') = 0 END, vue_le, id", (self.source['id'],)):
            if row['id'] not in done:
                return row['id']
        return None

    def _check_space(self):
        if self.used >= MAX_SITE:
            raise Stop('Limite de 2 Go atteinte pour ce site.')
        if shutil.disk_usage(self.folder).free < MIN_FREE:
            raise Stop('Moins de 10 Go libres sur le disque.')

    def _row(self, url, parent, kind, etat='DISCOVERED'):
        """Ligne de `pages` pour cette adresse, créée au besoin. Les paramètres ne sont jamais enregistrés."""
        url = web_page.strip_query(url) if kind != 'LEARNING_RESOURCE' else url
        row = self.conn.execute('SELECT * FROM pages WHERE url = ?', (url,)).fetchone()
        if row is None:
            self.conn.execute('INSERT INTO pages (source_id, url, parent_id, type_unite, etat) VALUES (?, ?, ?, ?, ?)',
                              (self.source['id'], url, parent, kind, etat))
            row = self.conn.execute('SELECT * FROM pages WHERE url = ?', (url,)).fetchone()
        return row

    def _update(self, row, **values):
        values['vue_le'] = indexer._now()
        names = ', '.join(f'{name} = ?' for name in values)
        self.conn.execute(f'UPDATE pages SET {names} WHERE id = ?', [*values.values(), row['id']])

    def _failed(self, row, code, reason):
        gone = code in (404, 410)
        self.stats['disparus' if gone and row['collectee_le'] else 'erreurs'] += 1
        self.hosts[f'erreur : {reason}'] += 0 if gone else 1
        self._update(row, etat='FAILED', code_http=code)

    def _answer(self, row, address, kind, referer=None):
        """Contenu si la ressource est nouvelle ou à comparer ; None si inchangée ou en erreur."""
        code, final, headers, content = self.client.get(
            address, kind, etag=row['etag'], modified=row['derniere_modif'], referer=referer)
        self.codes[code] += 1
        if code in (401, 403, 429):
            self._update(row, etat='REQUIRES_AUTH' if code != 429 else 'QUEUED', code_http=code)
            if kind == 'page' or code == 429:
                raise Stop(f'Le site refuse ou limite l’accès (code {code}) : arrêt immédiat.')
            self.stats['fichiers refusés'] += 1
            return None
        if code == 304:
            self._update(row, etat='UNCHANGED', code_http=304)
            self.stats['inchangés'] += 1
            return None
        if code != 200:
            self._failed(row, code, f'code {code}')
            return None
        return final, headers, content

    # --- Pages --------------------------------------------------------------------

    def _page(self, row):
        self.stats['pages vues'] += 1
        answer = self._answer(row, row['url'], 'page')
        if answer is None:
            code = self.conn.execute('SELECT code_http FROM pages WHERE id = ?', (row['id'],)).fetchone()[0]
            return 'lue' if code == 304 else 'introuvable' if code in (404, 410) else 'erreur'
        final, headers, content = answer
        if headers.get_content_type() not in ('text/html', 'application/xhtml+xml'):
            self._update(row, etat='REQUIRES_REVIEW', code_http=200)
            return 'lue'
        page = web_page.read(decode(headers, content), self.mask)
        if page.login_form:
            self._update(row, etat='REQUIRES_AUTH', code_http=200)
            raise Stop('La session est fermée : le site redemande la connexion.')
        self.page_sizes.append(len(content))
        self.blocks.update({text for text, _ in page.paragraphs})
        digest = hashlib.sha256(page.text.encode('utf-8')).hexdigest()
        passages = extract._sections(page.paragraphs)
        self.stats['pages sans texte'] += 0 if passages else 1
        module, lesson = web_page.lesson_titles(page.html)
        doc_id = self._store(row, digest, page.html.encode('utf-8'), 'html', lesson or page.title or 'Page sans titre',
                             'Page web', passages, headers, len(passages), mark_duplicates=False, page_title=page.title,
                             module=' — '.join(filter(None, (page.title, module))) if module else '')
        self._links(row, final, page)
        self._images(row, final, page, doc_id)
        return 'lue'

    def _links(self, row, base, page):
        files = []
        for address in dict.fromkeys(page.links):
            url = normalize(base, address)
            if url is None:
                continue
            parts = urlsplit(url)
            extension = indexer.file_extension(parts.path)
            on_site = parts.netloc == self.host
            if on_site and (FORBIDDEN.search(parts.path) or not self.robots.allowed(url)):
                self.stats['adresses exclues'] += 1
            elif extension in VIDEOS:
                page.videos.append(url)
            elif (on_site and parts.path.startswith(self.downloads)) or (
                    extension in FILES and (on_site or parts.netloc in self.file_hosts)):
                files.append(url)
            elif not on_site:
                self.hosts[parts.netloc] += 1
                self._row(url, row['id'], 'EXTERNAL_LINK', 'SKIPPED')
            elif parts.query and not (parts.path.startswith(self.scope) and lesson_address(url, self.lesson)):
                self.stats['adresses à paramètres ignorées'] += 1
                self.parameters.update(name for name, _ in parse_qsl(parts.query, keep_blank_values=True))
            elif parts.path.startswith(self.scope):
                url = lesson_address(url, self.lesson)
                known = self.conn.execute('SELECT 1 FROM pages WHERE url = ?', (url,)).fetchone()
                self._row(url, row['id'], 'LEARNING_RESOURCE')
                self.stats['pages découvertes'] += 0 if known else 1
            else:
                self.stats['pages du site hors formation'] += 1
        for address in dict.fromkeys(page.videos):
            url = normalize(base, address)
            if url:
                self._row(url, row['id'], 'EXTERNAL_LINK', 'SKIPPED')
                self.stats['vidéos signalées'] += 1
        for url in files:
            self._asset(url, row, base, self._file)

    def _images(self, row, base, page, doc_id):
        if not self.grant['illustrations']:
            return
        for address, caption in dict.fromkeys(page.images):
            url = normalize(base, address)
            if url is None:
                continue
            host = urlsplit(url).netloc
            if host != self.host and host not in self.file_hosts:
                self.hosts[f'image : {host}'] += 1
            elif host != self.host or self.robots.allowed(url):
                self._asset(url, row, base, lambda *args: self._image(*args, caption, doc_id))

    def _asset(self, url, parent, referer, store):
        """Télécharge un fichier ou une image une seule fois par passage."""
        key = web_page.strip_query(url)
        if key in self.seen_assets:
            return
        self.seen_assets.add(key)
        self._check_space()
        row = self._row(url, parent['id'], 'DOWNLOAD')
        try:
            answer = self._answer(row, url, 'file', web_page.strip_query(referer))
            if answer:
                store(row, answer[1], answer[2])
        except Limit:
            self._update(row, etat='SKIPPED')
            self.stats['fichiers trop gros, vidéos ou sons'] += 1
        except (urllib.error.URLError, OSError) as error:
            self._failed(row, None, type(error).__name__)

    def _file(self, row, headers, content):
        name = file_name(row['url'], headers, content)
        extension = indexer.file_extension(name)
        if headers.get_content_type() in IMAGES:
            doc = self.conn.execute('SELECT id FROM documents WHERE page_id = ?', (row['parent_id'],)).fetchone()
            if self.grant['illustrations']:
                self._image(row, headers, content, self.mask(indexer.title_from(name)), doc['id'] if doc else None)
            else:
                self._update(row, etat='SKIPPED', code_http=200)
            return
        if extension not in FILES:
            self._update(row, etat='REQUIRES_REVIEW', code_http=200)
            self.stats['fichiers à vérifier'] += 1
            return
        passages, units, kind = [], 0, extract.KINDS.get(extension, extension.lstrip('.').upper())
        if extension in extract.KINDS:
            try:
                result = extract.extract(content, extension)
                kind, units = result.kind, result.units
                passages = [extract.Passage(p.loc, self.mask(p.text), p.page) for p in result.passages]
            except Exception as error:  # un document illisible est signalé, la collecte continue
                self.stats['fichiers illisibles'] += 1
                self.hosts[f'lecture : {type(error).__name__}'] += 1
        parent = self.conn.execute('SELECT d.title, d.module, d.path FROM documents d WHERE d.page_id = ?',
                                   (row['parent_id'],)).fetchone()
        html = Path(parent['path']).read_text(encoding='utf-8') if parent and Path(parent['path']).is_file() else ''
        title = web_page.file_title(self.mask(indexer.title_from(name)), row['url'], parent['title'] if parent else '', html)
        self._store(row, hashlib.sha256(content).hexdigest(), content, extension.lstrip('.'), title, kind, passages,
                    headers, units, module=parent['module'] if parent else '')
        self.stats['fichiers reçus'] += 1

    def _image(self, row, headers, content, caption, doc_id):
        kind = IMAGES.get(headers.get_content_type())
        width, height = image_size(content, kind) if kind else (None, None)
        if kind is None or (width and min(width, height) < MIN_IMAGE_SIDE):
            self._update(row, etat='SKIPPED', code_http=200)
            self.stats['petites images ignorées'] += 1
            return
        digest = hashlib.sha256(content).hexdigest()
        changed = row['empreinte'] not in (None, digest)
        relative = f'VISUELS/{digest[:20]}.{kind}'
        if row['empreinte'] != digest and not self.conn.execute(
                'SELECT 1 FROM visuels WHERE empreinte = ?', (digest,)).fetchone():
            self._write(relative, content)
            self.conn.execute(
                'INSERT INTO visuels (document_id, page_id, mode_obtention, chemin, empreinte, largeur, hauteur, format, '
                "legende_source, credit, rights) VALUES (?, ?, 'DIRECT_RESOURCE', ?, ?, ?, ?, ?, ?, ?, "
                "'INTERNAL_REFERENCE_ONLY')",
                (doc_id, row['id'], str(self.folder / relative), digest, width, height, kind, caption or None,
                 self.grant['mention_credit']))
            self.stats['visuels ajoutés'] += 1
        self._seen(row, headers, digest, str(self.folder / relative), changed)

    # --- Enregistrement -------------------------------------------------------------

    def _write(self, relative, content):
        path = self.folder / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content)
        self.used += len(content)
        self.stats['octets écrits'] += len(content)
        return path

    def _seen(self, row, headers, digest, path, changed):
        now = indexer._now()
        same = row['empreinte'] == digest
        self._update(row, etat='UNCHANGED' if same else 'UPDATED' if changed else 'COLLECTED', code_http=200,
                     etag=headers.get('ETag'), derniere_modif=headers.get('Last-Modified'), empreinte=digest,
                     chemin_brut=path, collectee_le=row['collectee_le'] if same else now)
        self.stats['inchangés' if same else 'modifiés' if changed else 'nouveaux'] += 1

    def _store(self, row, digest, content, extension, title, kind, passages, headers, units, mark_duplicates=True,
               page_title=None, module=''):
        """Inscrit une page ou un fichier ; une nouvelle version s'ajoute, l'ancienne reste sur le disque."""
        doc = self.conn.execute('SELECT * FROM documents WHERE page_id = ?', (row['id'],)).fetchone()
        if doc and row['empreinte'] == digest and not self._orphan(doc):
            self._seen(row, headers, digest, row['chemin_brut'], False)
            return doc['id']
        same = bool(doc) and row['empreinte'] == digest
        version = doc['version'] + (0 if same else 1) if doc else 1
        path = self._write(f'PAGES/{row["id"]:05d}_v{version}.{extension}', content)
        twin = self.conn.execute(
            "SELECT id, rel_path FROM documents WHERE sha256 = ? AND id != ? AND status IN ('INDEXE', 'SANS_TEXTE') "
            'ORDER BY id LIMIT 1', (digest, doc['id'] if doc else -1)).fetchone() if mark_duplicates else None
        status, reason = ('INDEXE', '') if passages else ('SANS_TEXTE', 'aucun texte lisible')
        if twin:
            status, reason, passages = 'DOUBLON', f'identique à « {twin["rel_path"]} »', []
            self.stats['déjà présents sur le PC'] += 1
        now = indexer._now()
        values = {
            'path': str(path), 'source': self.source['code'], 'formation': self.source['nom'],
            'rel_path': self.mask(urlsplit(row['url'])._replace(scheme='', netloc='').geturl()), 'module': module, 'title': title, 'kind': kind, 'size': len(content),
            'mtime': path.stat().st_mtime, 'sha256': digest, 'status': status, 'reason': reason,
            'duplicate_of': twin['id'] if twin else None, 'units': units, 'passage_count': len(passages),
            'rights': 'INTERNAL_REFERENCE_ONLY', 'client': 'INTERNAL_ONLY', 'indexed_at': now,
            'source_id': self.source['id'], 'page_id': row['id'], 'url': row['url'], 'version': version,
        }
        if doc:
            doc_id = doc['id']
            self.conn.execute(f'UPDATE documents SET {", ".join(f"{name} = ?" for name in values)} WHERE id = ?',
                              [*values.values(), doc_id])
            self.conn.execute('DELETE FROM passages WHERE doc_id = ?', (doc_id,))
        else:
            doc_id = self.conn.execute(f'INSERT INTO documents ({", ".join(values)}) VALUES '
                                       f'({", ".join("?" * len(values))})', list(values.values())).lastrowid
        self.conn.executemany(
            'INSERT INTO passages (text, title, context, doc_id, loc, page) VALUES (?, ?, ?, ?, ?, ?)',
            [(p.text, title, f"{self.source['nom']} {module}".strip(), doc_id, p.loc, p.page) for p in passages])
        if not same:
            self.conn.execute(
                'INSERT INTO versions (document_id, version, empreinte, chemin_brut, collectee_le, resume_changement) '
                'VALUES (?, ?, ?, ?, ?, ?)',
                (doc_id, version, digest, str(path), now, 'contenu modifié sur le site' if doc else 'première collecte'))
        self._update(row, titre=page_title or title)
        self._seen(row, headers, digest, str(path), bool(doc))
        return doc_id

    def _orphan(self, doc):
        """Vrai pour un doublon dont l'original n'est plus indexé : son texte doit être relu."""
        return doc['status'] == 'DOUBLON' and not self.conn.execute(
            "SELECT 1 FROM documents WHERE id = ? AND status IN ('INDEXE', 'SANS_TEXTE') AND sha256 = ?",
            (doc['duplicate_of'], doc['sha256'])).fetchone()

    def report(self, started, reason):
        """Bilan sans contenu : ni titre, ni texte, ni adresse de page."""
        ended = indexer._now()
        waiting = self.conn.execute(
            "SELECT COUNT(*) FROM pages WHERE source_id = ? AND type_unite = 'LEARNING_RESOURCE' AND vue_le IS NULL "
            "AND etat != 'SKIPPED'",
            (self.source['id'],)).fetchone()[0]
        sizes = self.page_sizes
        total = sum(len(text) * n for text, n in self.blocks.items())
        repeated = sum(len(text) * n for text, n in self.blocks.items() if n > 1)
        summary = {
            'source': self.source['code'], 'règles': RULES, 'début': started, 'fin': ended, 'arrêt': reason,
            'compteurs': dict(self.stats), 'codes HTTP': {str(code): n for code, n in self.codes.items()},
            'pages connues restant à lire': waiting,
            'taille moyenne d’une page (octets)': round(sum(sizes) / len(sizes)) if sizes else 0,
            'texte répété d’une page à l’autre (%)': round(100 * repeated / total) if total else 0,
            'place prise par le site (octets)': self.used,
            'autres serveurs et erreurs': {name: n for name, n in self.hosts.items() if n},
            'noms des paramètres ignorés': dict(self.parameters),
        }
        self.conn.execute(
            'INSERT INTO runs (started_at, ended_at, summary, source_id, pages_vues, pages_changees, erreurs) '
            'VALUES (?, ?, ?, ?, ?, ?, ?)',
            (started, ended, json.dumps(summary, ensure_ascii=False), self.source['id'], self.stats['pages vues'],
             self.stats['nouveaux'] + self.stats['modifiés'], self.stats['erreurs']))
        self.conn.commit()
        folder = self.data_dir / '90_EXPORTS'
        folder.mkdir(exist_ok=True)
        path = folder / f'bilan-collecte-{re.sub("[^0-9]", "", ended)}.json'
        path.write_text(json.dumps(summary, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        return summary, path


def collect(data_dir, code, max_pages, credentials, words=(), sleep=time.sleep, log=print, connected=lambda: None):
    """Un passage complet ; `credentials` est appelée seulement si l'accord et la place sont bons."""
    data_dir = Path(data_dir).resolve()
    site = load_sites(data_dir)[code]
    database = indexer.db_path(data_dir)
    if not database.is_file():
        raise Stop(f'Base introuvable : {database}')
    conn = sqlite3.connect(database, timeout=10)
    conn.row_factory = sqlite3.Row
    try:
        source, grant = authorization(conn, code)
        base = source['url_base']
        host = urlsplit(base).netloc.lower()
        (data_dir / site['dossier']).mkdir(parents=True, exist_ok=True)
        client = Client({host} | site['fichiers'], 60 / source['rythme_max'], sleep=sleep)
        status, _, headers, content = client.get(urljoin(base, '/robots.txt'))
        if status >= 500 or status in (401, 403, 429):
            raise Stop(f'Règles du site (robots.txt) illisibles, code {status} : arrêt par prudence.')
        robots = Robots(decode(headers, content) if status == 200 else '')
        if not robots.allowed(base):
            raise Stop('Les règles du site (robots.txt) interdisent cette collecte.')
        email, password = credentials()
        login(client, base, email, password)
        del password
        connected()
        log('Connexion établie. La collecte est lente : c’est voulu. Ctrl+C pour arrêter.')
        started = indexer._now()
        collector = Collector(conn, data_dir, source, grant, client, robots, web_page.masker([*words, email]), site,
                              log)
        reason = collector.run(max_pages)
        return collector.report(started, reason)
    finally:
        conn.close()


class Credentials:
    """Identifiants lus dans le coffre de Windows, ou demandés à l'écran."""

    def __init__(self, code):
        self.code, self.names, self.stored, self.to_save = code, [], False, None

    def ask(self):
        saved = None
        if vault.available():
            try:
                saved = vault.load(self.code)
            except Exception:  # le coffre est un confort : son échec ne bloque pas la collecte
                print('Coffre de Windows illisible : saisie à l’écran.')
        if saved:
            email, password, names = saved
            self.stored = True
            self.names.extend(names)
            print('Identifiants lus dans le coffre de Windows.')
            return email, password
        email = input('E-mail : ').strip()
        password = getpass.getpass('Mot de passe (rien ne s’affiche, c’est normal) : ')
        self.names.extend(name.strip() for name in input(
            'Vos prénom et nom, à masquer dans les pages (séparés par une virgule) : ').split(',') if name.strip())
        if vault.available() and input('Les garder dans le coffre de Windows si la connexion réussit ? (o/n) : '
                                       ).strip().lower() in ('o', 'oui'):
            self.to_save = (email, password, list(self.names))
        return email, password

    def remember(self):
        """Appelée une fois la connexion établie : un mot de passe refusé n'est jamais enregistré."""
        if self.to_save is None:
            return
        try:
            vault.save(self.code, *self.to_save)
            print('Identifiants enregistrés dans le coffre de Windows.')
        except Exception:
            print('Le coffre de Windows a refusé l’enregistrement : la collecte continue sans lui.')
        self.to_save = None


def main(argv=None):
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding='utf-8', errors='replace')
    parser = argparse.ArgumentParser(description='Collecte d’un site de formation')
    parser.add_argument('--donnees', type=Path, required=True, help='dossier des données')
    parser.add_argument('--source', help='code de la source ; inutile si un seul site est réglé')
    parser.add_argument('--pages', type=int, default=5, help='nombre maximal de pages lues (5 par défaut)')
    parser.add_argument('--oublier', action='store_true', help='effacer les identifiants du coffre de Windows')
    args = parser.parse_args(argv)
    if args.pages < 1:
        parser.error('--pages doit valoir au moins 1')
    try:
        code = pick_site(load_sites(args.donnees), args.source)
    except Stop as stop:
        raise SystemExit(str(stop))
    if args.oublier:
        try:
            erased = vault.available() and vault.forget(code)
        except OSError as error:
            raise SystemExit(f'Le coffre de Windows a refusé l’effacement ({type(error).__name__}).')
        print('Identifiants effacés du coffre de Windows.' if erased else 'Aucun identifiant enregistré.')
        return
    session = Credentials(code)
    try:
        summary, path = collect(args.donnees, code, args.pages, session.ask, session.names,
                                connected=session.remember)
    except Stop as stop:
        hint = ' Pour ressaisir vos identifiants : collecter_site.cmd oublier' if session.stored else ''
        raise SystemExit(f'Collecte arrêtée : {stop}{hint}')
    except (urllib.error.URLError, OSError) as error:
        raise SystemExit(f'Collecte arrêtée : site ou base injoignable ({type(error).__name__}).')
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    print(f'Bilan enregistré : {path}')


if __name__ == '__main__':
    main()
