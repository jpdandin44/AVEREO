"""Contrôles de sécurité de l'API Coupe sur un vrai serveur PHP, sans build.

Copie temporaire de frontend/public. Seuls le connecteur de base (SQLite privé), la migration
(remplacée par un témoin), la syntaxe de l'upsert et la recherche du dossier personnel sont adaptés.
Aucun service hébergé, identifiant réel ni donnée client n'est utilisé.
"""
from contextlib import closing
from pathlib import Path
import base64, hashlib, hmac, http.client, json, os, re, secrets, shutil, socket, sqlite3, subprocess, tempfile, time

APP = Path(__file__).resolve().parents[1]
PHP = shutil.which('php'); assert PHP
scratch = Path(tempfile.mkdtemp(prefix='avereo-coupe-securite-')).resolve()
root = scratch / 'site' / 'web'
shutil.copytree(APP / 'frontend/public', root)

def patch(path, pattern, replacement):
    text, count = re.subn(pattern, lambda _: replacement, path.read_text(encoding='utf-8'), count=1, flags=re.S)
    assert count == 1, f'{path.name} : point de greffe introuvable'
    path.write_text(text, encoding='utf-8')

bootstrap, gate = root / 'api/bootstrap.php', root / 'connect/gate.php'
patch(gate, r'function avereo_gate_home_from_path\(string \$path\): string\s*\{.*?\n\}',
      "function avereo_gate_home_from_path(string $path): string\n{\n    return (string) getenv('AVEREO_TEST_HOME');\n}")
patch(bootstrap, r'function api_pdo\(array \$config\): PDO\n\{.*?\n\}',
      "function api_pdo(array $config): PDO\n{\n    return new PDO('sqlite:' . $config['test_sqlite_file'], null, null, [\n"
      "        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);\n}")
patch(bootstrap, r'function api_ensure_schema\(PDO \$pdo\): void\n\{.*?\n\}',
      "function api_ensure_schema(PDO $pdo): void\n{\n    file_put_contents((string) getenv('AVEREO_TEST_MARKER'), 'migration');\n}")
patch(root / 'api/projects.php', r"ON DUPLICATE KEY UPDATE.*?updated_at = CURRENT_TIMESTAMP'",
      "ON CONFLICT(public_id) DO UPDATE SET name = excluded.name, payload_json = excluded.payload_json,\n"
      "            owner_drupal_uid = COALESCE(owner_drupal_uid, excluded.owner_drupal_uid)'")

db, marker = scratch / 'coupe.sqlite', scratch / 'migration.marker'
with closing(sqlite3.connect(db)) as cx, cx:
    cx.execute('''CREATE TABLE coupe_projects (public_id TEXT PRIMARY KEY, name TEXT, address TEXT, sources TEXT,
        payload_json TEXT, payload_bytes INTEGER, owner_drupal_uid TEXT, owner_email TEXT, created_by_drupal_uid TEXT,
        updated_by_drupal_uid TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP)''')

def rows(sql, args=()):
    with closing(sqlite3.connect(db)) as cx, cx:
        return cx.execute(sql, args).fetchall()

def phpstr(value):
    return "'" + str(value).replace('\\', '\\\\').replace("'", "\\'") + "'"

def write_config(path, values):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text('<?php return [' + ','.join(phpstr(k) + '=>' + phpstr(v) for k, v in values.items()) + '];', encoding='utf-8')

key = secrets.token_hex(32)
with socket.socket() as s:
    s.bind(('127.0.0.1', 0)); port = s.getsockname()[1]
origin = f'http://127.0.0.1:{port}'
config_file = scratch / 'coupe.php'
write_config(config_file, {
    'environment': 'local', 'auth_mode': 'connect_gateway', 'test_sqlite_file': db,
    'db_host': 'fixture', 'db_name': 'fixture', 'db_user': 'fixture', 'db_password': 'fixture',
    'connect_portal_url': origin, 'connect_launch_secret': key, 'connect_gate_cookie': 'AVEREO_COUPE_GATE',
    'connect_launch_nonce_directory': scratch / 'nonces',
})

env = dict(os.environ, AVEREO_CONFIG_FILE=str(config_file), AVEREO_TEST_MARKER=str(marker))
php_args = [PHP]
ext = Path(PHP).parent / 'ext/php_pdo_sqlite.dll'
if os.name == 'nt':
    php_args += ['-d', 'extension_dir=' + str(ext.parent), '-d', 'extension=pdo_sqlite']

failures, passed = [], 0
def check(name, ok, detail=''):
    global passed
    if ok:
        passed += 1
    else:
        failures.append(f'{name} {detail}'.strip())

def req(path, cookie='', method='GET', body=None, headers=None):
    c = http.client.HTTPConnection('127.0.0.1', port, timeout=5)
    sent = {'Cookie': cookie, 'Origin': origin, 'Content-Type': 'application/json'}
    sent.update(headers or {})
    c.request(method, path, None if body is None else json.dumps(body), sent)
    r = c.getresponse(); out = (r.status, dict(r.getheaders()), r.read()); c.close()
    return out

def b64(raw):
    return base64.urlsafe_b64encode(raw).rstrip(b'=').decode()

def enter(account):
    now = int(time.time())
    payload = {'v': 1, 'app': 'coupe', 'iat': now, 'exp': now + 90, 'nonce': secrets.token_urlsafe(24),
               'identity': {'provider': 'avereo_connect', 'id': account}}
    enc = b64(json.dumps(payload, separators=(',', ':')).encode())
    r = req('/connect/entry.php?ticket=' + enc + '.' + b64(hmac.new(key.encode(), enc.encode(), hashlib.sha256).digest()))
    assert r[0] == 303, r
    return r[1]['Set-Cookie'].split(';')[0]

def save(cookie, ident, name, headers=None):
    return req('/api/projects.php', cookie, 'POST',
               {'id': ident, 'project': {'meta': {'projectInfo': {'name': name}}}}, headers)[0]

def row(ident):
    found = rows('SELECT name, owner_drupal_uid FROM coupe_projects WHERE public_id = ?', (ident,))
    return found[0] if found else None

log = (scratch / 'server.log').open('w', encoding='utf-8')
server = subprocess.Popen(php_args + ['-S', f'127.0.0.1:{port}', '-t', str(root)], env=env, stdout=log, stderr=log)
try:
    for _ in range(80):
        try:
            with socket.create_connection(('127.0.0.1', port), timeout=.1):
                break
        except OSError:
            assert server.poll() is None, 'serveur PHP non démarré'; time.sleep(.05)

    # La sonde publique ne doit jamais lancer la migration.
    status = req('/api/health.php')[0]
    check('sonde disponible', status == 200, status)
    check('sonde sans migration', not marker.exists())

    cookie = enter('42')
    mine = 'a' * 32
    check('creation meme origine', save(cookie, mine, 'Mon dossier') == 200)
    check('migration conservee pour un utilisateur connecte', marker.exists())
    check('modification meme origine', save(cookie, mine, 'Version 2', {'Sec-Fetch-Site': 'same-origin'}) == 200)
    check('modification enregistree', row(mine) == ('Version 2', '42'), row(mine))

    refused = {
        'autre sous-domaine': {'Origin': 'https://autre.avereo.fr', 'Sec-Fetch-Site': 'same-site'},
        'autre site': {'Origin': 'https://tiers.invalid', 'Sec-Fetch-Site': 'cross-site'},
        'navigateur sans Sec-Fetch-Site': {'Origin': 'https://autre.avereo.fr'},
        'origine null': {'Origin': 'null'},
        'formulaire texte': {'Origin': 'https://autre.avereo.fr', 'Content-Type': 'text/plain'},
    }
    for label, headers in refused.items():
        check('ecriture refusee : ' + label, save(cookie, mine, 'Intrusion', headers) == 403)
        check('dossier intact : ' + label, row(mine) == ('Version 2', '42'), row(mine))
    status = req('/api/projects.php?id=' + mine, cookie, 'DELETE', headers=refused['autre sous-domaine'])[0]
    check('suppression refusee depuis un autre sous-domaine', status == 403, status)
    check('dossier toujours present', row(mine) is not None)
    status = req('/api/projects.php?id=' + mine, cookie, headers={'Sec-Fetch-Site': 'same-site'})[0]
    check('lecture non bloquee', status == 200, status)

    # Dossiers sans propriétaire : ni modification ni appropriation par un compte ordinaire.
    for label, ident, owner in [('NULL', 'b' * 32, None), ('vide', 'c' * 32, ''), ('autre compte', 'd' * 32, '43')]:
        rows('INSERT INTO coupe_projects (public_id, name, owner_drupal_uid) VALUES (?, ?, ?)', (ident, 'Ancien', owner))
        check('reprise refusee : proprietaire ' + label, save(cookie, ident, 'Capture') == 403)
        check('dossier inchange : proprietaire ' + label, row(ident) == ('Ancien', owner), row(ident))

    status = req('/api/projects.php?id=' + mine, cookie, 'DELETE')[0]
    check('suppression meme origine', status == 200 and row(mine) is None, status)

    # La préproduction ne doit jamais charger la configuration de production.
    home = scratch / 'home'
    write_config(home / '.avereo/coupe/config.php', {'connect_launch_secret': 'secret-production'})
    write_config(scratch / 'site/.avereo/coupe/config.php', {'db_name': 'base-production'})

    def resolve(docroot, explicit=''):
        script = ('$_SERVER["DOCUMENT_ROOT"] = $argv[1]; require $argv[2]; require $argv[3];'
                  'echo json_encode(["gate" => avereo_gate_config()["connect_launch_secret"] ?? "",'
                  ' "api" => api_config()["db_name"] ?? ""]);')
        local = dict(os.environ, AVEREO_TEST_HOME=str(home))
        local.pop('AVEREO_CONFIG_FILE', None)
        for name in ('AVEREO_DB_NAME',):
            local.pop(name, None)
        if explicit:
            local['AVEREO_CONFIG_FILE'] = explicit
        out = subprocess.run(php_args + ['-r', script, docroot, str(gate), str(bootstrap)],
                             env=local, capture_output=True, text=True, check=True)
        return json.loads(out.stdout)

    check('production lit sa configuration', resolve('/sites/coupe') == {'gate': 'secret-production', 'api': 'base-production'})
    check('preproduction sans configuration ne lit rien', resolve('/sites/coupe-preprod') == {'gate': '', 'api': ''}, resolve('/sites/coupe-preprod'))
    write_config(home / '.avereo/coupe-preprod/config.php', {'connect_launch_secret': 'secret-preprod'})
    write_config(scratch / 'site/.avereo/coupe-preprod/config.php', {'db_name': 'base-preprod'})
    check('preproduction lit sa configuration', resolve('/sites/coupe-preprod') == {'gate': 'secret-preprod', 'api': 'base-preprod'})
    check('configuration explicite absente : aucun repli', resolve('/sites/coupe', str(scratch / 'absente.php')) == {'gate': '', 'api': ''}, resolve('/sites/coupe', str(scratch / 'absente.php')))
finally:
    server.terminate(); server.wait(timeout=10); log.close()
    shutil.rmtree(scratch)

if failures:
    raise SystemExit('FAIL securite Coupe (%d reussis)\n- %s' % (passed, '\n- '.join(failures)))
print(f'PASS securite Coupe ({passed} controles)')
