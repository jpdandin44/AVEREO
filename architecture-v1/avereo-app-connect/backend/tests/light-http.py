"""Isolated CONNECT to Rapport Light review. Only synthetic identities on loopback."""
import argparse
import http.client
import json
import os
from pathlib import Path
import secrets
import shutil
import socket
import sqlite3
import subprocess
import tempfile
import time
from urllib.parse import urlsplit

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--serve', action='store_true')
parser.add_argument('--package', action='store_true')
args = parser.parse_args()
backend = Path(__file__).resolve().parents[1]
rapport = backend.parent.parent / 'avereo-app-rapport' / 'frontend'
php = shutil.which('php')
assert php
with socket.socket() as check_port:
    check_port.bind(('127.0.0.1', (5203 if args.package else 5202) if args.serve else 0))
    port = check_port.getsockname()[1]
origin = f'http://127.0.0.1:{port}'
root = '/api/v1/admin/organizations/7/users/2/applications/'
launch = '/api/v1/apps/rapport-light/launch'
checks = []


def call(path, body=None, actor=2, csrf=True, cookie=''):
    client = http.client.HTTPConnection('127.0.0.1', port, timeout=8)
    headers = {'Cookie': f'profiles_fixture_actor={actor}; {cookie}', 'Origin': origin}
    if csrf:
        headers['X-CSRF-Token'] = 'local-ui-csrf'
    if body is not None:
        headers['Content-Type'] = 'application/json'
    client.request('GET' if body is None else 'PUT', path, None if body is None else json.dumps(body), headers)
    response = client.getresponse()
    content = response.read()
    client.close()
    return response.status, content, response.headers


def check(label, condition):
    if not condition:
        raise AssertionError(label)
    checks.append(label)


def grant(code, value):
    status = call(root + code, {'status': 'active' if value else 'revoked'}, actor=1)[0]
    check(f'{code} {value} HTTP {status}', status == 200)


def catalog():
    return {entry['code'] for entry in json.loads(call('/api/v1/catalog')[1])['data']}


with tempfile.TemporaryDirectory(prefix='connect-light-') as scratch:
    private = Path(scratch)
    db = private / 'accounts.sqlite'
    gate = (rapport / 'public/connect/gate.php').read_text(encoding='utf-8')
    marker = "const AVEREO_GATE_APP = 'rapport';"
    assert gate.count(marker) == 1
    (private / 'light-gate.php').write_text(gate.replace(marker, "const AVEREO_GATE_APP = 'rapport-light';"), encoding='utf-8')
    env = dict({k: v for k, v in os.environ.items() if not k.startswith('APP_LAUNCH_') and k != 'RAPPORT_LIGHT_ORGANIZATION_ID'},
               APP_ENV='local', ACCOUNT_UI_FIXTURE='true', PROFILES_UI_FIXTURE='true',
               LIGHT_UI_FIXTURE='true', ACCOUNT_UI_DB=str(db), ACCOUNT_ADMIN_MYSQL_TEMPORARY='false',
               APP_LAUNCH_RAPPORT_LIGHT_URL=origin + '/fixture/light-entry',
               APP_LAUNCH_RAPPORT_LIGHT_SECRET=secrets.token_hex(40))
    if not args.serve:
        # Only the test requests the second signed redirect. It never follows it.
        env.update(APP_LAUNCH_COUPE_URL=origin + '/fixture/coupe', APP_LAUNCH_COUPE_SECRET=secrets.token_hex(40))
    if args.package:
        with socket.socket() as sock:
            sock.bind(('127.0.0.1', 5199 if args.serve else 0))
            site = f'http://127.0.0.1:{sock.getsockname()[1]}'
        env.update(FIXTURE_ORIGIN=origin, RAPPORT_LIGHT_ORGANIZATION_ID='7',
                   APP_LAUNCH_RAPPORT_LIGHT_URL=site + '/light/entry.php',
                   APP_LAUNCH_RAPPORT_URL=site + '/connect/entry.php',
                   APP_LAUNCH_RAPPORT_SECRET=secrets.token_hex(40))
    command = [php]
    if os.name == 'nt':
        command += ['-d', f'extension_dir={Path(php).parent / "ext"}', '-d', 'extension=pdo_sqlite', '-d', 'extension=sqlite3']
    command += ['-S', f'127.0.0.1:{port}', '-t', str(backend / 'public'), str(backend / 'tests/account-ui-router.php')]
    process = subprocess.Popen(command, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        deadline = time.monotonic() + 12
        while True:
            try:
                status = call('/api/v1/session')[0]
                check(f'CONNECT HTTP {status}', status == 200)
                break
            except OSError:
                assert time.monotonic() < deadline and process.poll() is None
                time.sleep(.1)
        sql = sqlite3.connect(db)
        sql.executescript("""
            UPDATE users SET application_access_mode='explicit', display_name='Membre SLH' WHERE id=2;
            INSERT INTO applications(id,code,name,description,display_order,status)
                VALUES(4,'rapport-light','Rapport Light','Consulter le bâtiment, les DPE et les risques à partir d’une adresse.',4,'active');
            INSERT INTO entitlements(organization_id,application_id,status) VALUES(7,4,'active');
        """)
        before = Path(str(db) + '.profiles.json').read_bytes()
        check('No implicit Light in inherited catalogue', 'rapport-light' not in {
            app['code'] for app in json.loads(call('/api/v1/catalog', actor=1)[1])['data']})
        check('Light absent from professional profiles', 'rapport-light' not in {
            app['code'] for app in json.loads(call('/api/v1/admin/profiles', actor=1)[1])['data']['applications']})
        sql.execute("UPDATE users SET application_access_mode='inherit' WHERE id=2")
        sql.commit()
        inherited = catalog()
        check('No automatic Light for legacy accounts', 'rapport-light' not in inherited)
        grant('rapport-light', True)
        check('Inherited subscriptions and Light', catalog() == inherited | {'rapport-light'})
        grant('coupe', False)
        check('Inherited policy follows withdrawal of Coupe', 'coupe' not in
              json.loads(Path(str(db) + '.policy.json').read_text())['accounts']['2']['applications'])
        grant('coupe', True)
        grant('rapport-light', False)
        check('No change to subscriptions on withdrawal', catalog() == inherited)
        grant('coupe', False)
        check('Inherited policy stays current after Light', 'coupe' not in
              json.loads(Path(str(db) + '.policy.json').read_text())['accounts']['2']['applications'])
        sql.execute("UPDATE users SET application_access_mode='explicit' WHERE id=2")
        sql.commit()
        check('Invalid organization denied', call(root.replace('/7/', '/8/') + 'rapport-light', {'status':'active'}, actor=1)[0] in (403,404))
        check('No implicit grant', catalog() == set() and call(launch)[0] == 403)
        check('Member cannot self-assign', call(root + 'rapport-light', {'status':'active'})[0] == 403)
        check('CSRF enforced', call(root + 'rapport-light', {'status':'active'}, actor=1, csrf=False)[0] == 403)
        grant('rapport-light', True)
        check('Light alone', catalog() == {'rapport-light'})
        check('Full launch refused', call('/api/v1/apps/rapport/launch')[0] == 403)
        check('No independent RGA', call('/api/v1/apps/rga/launch')[0] == 403)
        if args.package:
            from light_package import verify_package
            verify_package(backend, rapport / 'dist', env, php, db, sql, call, check, grant, catalog, args.serve, checks)
            raise SystemExit(0)
        status, _, headers = call(launch)
        check('Signed launch', status in (302, 303) and headers['Location'].startswith(origin + '/fixture/light-entry?ticket='))
        location = urlsplit(headers['Location'])
        target = location.path + '?' + location.query
        check('Incorrect identity refused', call(target, actor=1)[0] == 403)
        status, _, headers = call(target)
        check('Exchange to the generator', status == 303 and headers['Location'] == 'http://127.0.0.1:5198/#club-slh')
        cookie = headers['Set-Cookie'].split(';')[0]
        check('Single use', call(target)[0] == 403)
        access = '/fixture/light-access'
        check('Light session', call(access, cookie=cookie)[0] == 200 and call(access)[0] == 403)
        grant('coupe', True)
        check('Second subscription retained', catalog() == {'coupe', 'rapport-light'})
        sql.execute("UPDATE entitlements SET valid_to='2020-01-01' WHERE application_id=3")
        sql.commit()
        check('Expired Coupe leaves Light active', catalog() == {'rapport-light'} and call(access, cookie=cookie)[0] == 200)
        sql.execute('UPDATE entitlements SET valid_to=NULL WHERE application_id=3')
        sql.commit()
        grant('rapport-light', False)
        check('Revocation without loss of Coupe', catalog() == {'coupe'} and call(access, cookie=cookie)[0] == 403)
        if not args.serve:
            check('Independent Coupe launch permitted', call('/api/v1/apps/coupe/launch')[0] in (302, 303))
        grant('rapport-light', True)
        grant('rapport', True)
        check('Full remains independent', catalog() == {'rapport', 'coupe', 'rapport-light'})
        grant('rapport-light', False)
        check('Full and Coupe retained', catalog() == {'rapport', 'coupe'})
        grant('rapport', False)
        grant('rapport-light', True)
        sql.execute("UPDATE entitlements SET valid_to='2020-01-01' WHERE application_id=4")
        sql.commit()
        check('Expired entitlement denied even during a session', catalog() == {'coupe'} and call(access, cookie=cookie)[0] == 403)
        sql.execute('UPDATE entitlements SET valid_to=NULL WHERE application_id=4')
        sql.commit()
        grant('coupe', False)
        check('Light unaffected by other removal', catalog() == {'rapport-light'})
        check('Professional profiles and technical rights unchanged', Path(str(db) + '.profiles.json').read_bytes() == before)
        check('Only Light in policy', json.loads(Path(str(db)+'.policy.json').read_text())['accounts']['2']['applications'] == ['rapport-light'])
        sql.close()
        print(f'{len(checks)} checks passed. {origin}/fixture/profiles-account?actor=2', flush=True)
        if args.serve:
            process.wait()
    finally:
        if 'sql' in locals():
            sql.close()
        process.terminate()
        process.wait(timeout=8)
