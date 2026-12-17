"""Cross the real CONNECT launcher and the protected Rapport package on separate loopback ports."""
from pathlib import Path
import http.client
import json
import os
import subprocess
import time
from urllib.parse import urlsplit


def verify_package(backend, dist, env, php, db, sql, call, check, grant, catalog, serve, checks):
    assert (dist / 'light/index.php').is_file() and not (dist / 'light.html').exists()
    assert not (dist / 'light/index.html').exists()
    config = db.parent / 'light.php'
    config.write_text(r"""<?php
require getenv('FIXTURE_BACKEND').'/src/autoload.php';
require getenv('FIXTURE_BACKEND').'/tests/account-administration-fixture.php';
return [
    'environment'=>'local', 'organization'=>7, 'club_slh'=>true,
    'connect_portal_url'=>getenv('FIXTURE_ORIGIN'),
    'connect_launch_secret'=>getenv('APP_LAUNCH_RAPPORT_LIGHT_SECRET'),
    'connect_trial_access_file'=>getenv('ACCOUNT_UI_DB').'.policy.json',
    'allows'=>static function (int $id): bool {
        $pdo = accountTestDatabase(getenv('ACCOUNT_UI_DB'));
        return (new \Avereo\Connect\Repository\PdoConnectRepository($pdo))->hasApplicationAccess($id,'rapport-light',7);
    },
];""", encoding='utf-8')
    full = db.parent / 'full.php'
    full.write_text("""<?php return [
    'environment'=>'local', 'auth_mode'=>'connect_gateway', 'building_enabled'=>true,
    'connect_portal_url'=>getenv('FIXTURE_ORIGIN'),
    'connect_launch_secret'=>getenv('APP_LAUNCH_RAPPORT_SECRET'),
    'connect_launch_nonce_directory'=>__DIR__.'/full-nonces',
    'connect_trial_access_file'=>getenv('ACCOUNT_UI_DB').'.policy.json',
];""", encoding='utf-8')
    origin = env['APP_LAUNCH_RAPPORT_LIGHT_URL'].split('/light/')[0]
    port = urlsplit(origin).port
    command = [php]
    if os.name == 'nt':
        command += ['-d', f'extension_dir={Path(php).parent / "ext"}', '-d', 'extension=pdo_sqlite', '-d', 'extension=curl']
    command += ['-S', f'127.0.0.1:{port}', '-t', str(dist)]
    cfg = dict(env, AVEREO_LIGHT_CONFIG_FILE=str(config), AVEREO_CONFIG_FILE=str(full), FIXTURE_BACKEND=str(backend))
    process = subprocess.Popen(command, env=cfg, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    def visit(path, cookie='', data=None, source=origin):
        http_client = http.client.HTTPConnection('127.0.0.1', port, timeout=10)
        try:
            headers = {'Cookie': cookie, 'Origin': source, 'Content-Type': 'application/json'}
            http_client.request('POST' if data is not None else 'GET', path,
                                None if data is None else json.dumps(data), headers)
            reply = http_client.getresponse()
            return reply.status, reply.read(), reply.headers
        finally:
            http_client.close()

    def ticket(code):
        status, _, headers = call('/api/v1/apps/' + code + '/launch')
        check('CONNECT ticket ' + code, status == 303 and headers['Location'].startswith(origin + '/'))
        return headers['Location'][len(origin):]

    try:
        status = None
        for _ in range(100):
            try:
                status = visit('/light/session.php')[0]
                break
            except OSError:
                assert process.poll() is None
                time.sleep(.08)
        check('Unauthenticated session denied', status == 403)
        check('Direct entry refused', visit('/light/')[0] == 403)
        check('Direct lookup refused', visit('/light/building.php', data={})[0] == 403)
        target = ticket('rapport-light')
        check('Light ticket rejected by Full', visit(target.replace('/light/', '/connect/'))[0] == 403)
        status, _, headers = visit(target)
        check('Redirect without ticket', status == 303 and headers['Location'] == '/light/')
        cookie = headers['Set-Cookie'].split(';')[0]
        check('Dedicated HTTP-only cookie', cookie.startswith('AVEREO_RAPPORT_LIGHT_7=') and 'httponly' in headers['Set-Cookie'].lower())
        check('Replay denied', visit(target)[0] == 403)
        status, html, headers = visit('/light/', cookie)
        check('Protected Light document', status == 200 and b'avereo-light' in html and 'no-store' in headers['Cache-Control'])
        session = '/light/session.php'
        access = json.loads(visit(session, cookie)[1])
        check('Light only with secondary theme', access['light'] and not access['full'] and access['appearance']=='club-slh')
        check('Full page requires its own login', visit('/index.php', cookie)[0] == 303)
        check('No Full lookup with Light', visit('/api/building.php', cookie, {})[0] == 403)
        check('Malformed lookup refused', visit('/light/building.php', cookie, {})[0] == 400)
        check('Foreign origin refused', visit('/light/building.php', cookie, {}, 'https://example.invalid')[0] == 403)
        check('No autonomous RGA', not json.loads(visit('/rga/access.php',cookie)[1])['authorized'])
        policy = Path(str(db) + '.policy.json')
        saved = policy.read_bytes()
        policy.write_text('{"version":1,"accounts":{}}', encoding='utf-8')
        check('Absent private projection denied', visit(session, cookie)[0] == 403)
        policy.write_bytes(saved)
        # Another organization must not be sufficient for the configured review site.
        sql.executescript("""
        INSERT INTO organizations(id,name,slug,status) VALUES(8,'Autre','autre','active');
        INSERT INTO memberships(organization_id,user_id,role,status) VALUES(8,2,'member','active');
        INSERT INTO entitlements(organization_id,application_id,status) VALUES(8,4,'active');
        INSERT INTO user_application_access(organization_id,user_id,application_id,status,granted_by_user_id)
            VALUES(8,2,4,'active',1);
        UPDATE entitlements SET valid_to='2020-01-01' WHERE application_id=4 AND organization_id=7;""")
        check('Different organization does not reopen session', visit(session,cookie)[0] == 403)
        check('Different organization does not grant launch', catalog() == set() and call('/api/v1/apps/rapport-light/launch')[0] == 403)
        sql.executescript("""
        DELETE FROM user_application_access WHERE organization_id=8;
        DELETE FROM entitlements WHERE organization_id=8;
        DELETE FROM memberships WHERE organization_id=8;
        DELETE FROM organizations WHERE id=8;
        UPDATE entitlements SET valid_to=NULL WHERE application_id=4;""")
        grant('rapport',True)
        full_target = ticket('rapport')
        check('Full ticket rejected by Light', visit(full_target.replace('/connect/', '/light/'))[0] == 403)
        status, _, headers = visit(full_target)
        check('Separate Full launch', status == 303)
        other = headers['Set-Cookie'].split(';')[0]
        check('Full cannot substitute a Light session', visit(session,other)[0] == 403)
        check('Shared service on authorized Full', visit('/api/building.php',other,{})[0] == 400)
        grant('rapport-light',False)
        check('Open session revoked', visit(session,cookie)[0] == 403 and visit('/light/building.php',cookie,{})[0] == 403)
        check('Full retained', visit('/index.php',other)[0] == 200)
        grant('rapport',False)
        grant('rapport-light',True)
        check('Full no longer valid', visit('/api/building.php',other,{})[0] == 403)
        check('Review state', catalog() == {'rapport-light'})
        sql.close()
        print(f"{len(checks)} checks passed. {env['FIXTURE_ORIGIN']}/fixture/profiles-account?actor=2", flush=True)
        if serve:
            process.wait()
    finally:
        process.terminate()
        process.wait(timeout=8)
