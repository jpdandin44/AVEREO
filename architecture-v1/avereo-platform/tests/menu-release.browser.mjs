// Run after the generic UNI build. No page interception: Chromium must keep its HTTP cache.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { once } from 'node:events';
import { stampMenu, menuUrl } from '../../../.github/scripts/menu-release.mjs';
import { versionOf } from '../../../.github/scripts/prepare-version.mjs';

const uni = new URL('../../avereo-app-saisie-unique/frontend/', import.meta.url);
const { chromium } = createRequire(new URL('package.json', uni))('playwright-core');
const read = file => readFile(new URL(file, import.meta.url), 'utf8');

test('ancien cache, versions du lot et accès au cockpit dans le planning intégré', async t => {
  const menu = await read('../shared/account-menu.js');
  const bridge = await read('../../avereo-app-projet/backend/developments/public/module-link.js');
  const editor = await read('../../avereo-app-projet/frontend/public/legacy-app.html');
  const scripts = editor.match(/<script defer src="\/(?:account-menu|developpements\/module-link)\.js"><\/script>/g);
  assert.equal(scripts.length, 2);
  const component = editor.match(/<avereo-account-menu\b[^]*?<\/avereo-account-menu>/)[0];
  const apps = JSON.parse(await read('../data/versions.json'));
  let pageBody = '<script src="/account-menu.js"></script>', owner = false;
  const requests = [];
  const server = createServer((req, res) => {
    requests.push(req.url);
    const send = (type, body, cache = 'no-store') => {
      res.writeHead(200, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': cache });
      res.end(body);
    };
    if (req.url === '/') return send('text/html', '<iframe src="/editor"></iframe>');
    if (req.url === '/editor') return send('text/html', pageBody);
    if (req.url === '/account-menu.js') return send('text/javascript', 'window.stale=true', 'max-age=3600');
    if (req.url.startsWith('/account-menu.js?')) return send('text/javascript', menu);
    if (req.url === '/developpements/module-link.js') return send('text/javascript', bridge);
    if (req.url === '/developpements/api.php?route=capability' && owner) {
      return send('application/json', JSON.stringify({ available: true, scope: 'single_global_administrator',
        identity: { connectRoleVerified: true, connectSsoVerified: true } }));
    }
    res.writeHead(403).end();
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 360, height: 760 } });
  page.setDefaultTimeout(5000);
  const root = 'http://127.0.0.1:' + server.address().port;
  await page.goto(root);
  await page.goto(root);
  assert.equal(await page.frames()[1].evaluate(() => window.stale), true);
  assert.equal(requests.filter(path => path === '/account-menu.js').length, 1, 'ancien script bien en cache');

  for (const id of [...Object.keys(apps).filter(key => key !== 'saisie-unique'), 'projet']) {
    const data = await versionOf(id);
    const project = id === 'projet';
    if (project) owner = !owner;
    pageBody = stampMenu((project ? scripts.join('') : scripts[0]) + component, data);
    const capability = project && page.waitForResponse(root + '/developpements/api.php?route=capability');
    await page.goto(root);
    if (project) assert.equal((await capability).status(), owner ? 200 : 403);
    const frame = page.frameLocator('iframe');
    const control = frame.locator('avereo-account-menu');
    await control.locator('.trigger').click();
    assert.equal(await control.locator('.version').innerText(), 'Local · Version ' + data.libelle + ' (' + data.commit + ')');
    assert.ok(requests.includes(menuUrl(data)));
    assert.equal(await control.locator('.terms-button:visible').count(), 1);
    const link = control.getByRole('link', { name: 'Développements' });
    if (project && owner) assert.equal(await link.getAttribute('href'), '/developpements/');
    else assert.equal(await link.count(), 0);
  }
  assert.equal(requests.filter(path => path === '/account-menu.js').length, 1);
  assert.ok(!requests.some(path => path.includes('version.json')));

  const file = new URL('dist/index.html', uni);
  assert.doesNotMatch(await readFile(file, 'utf8'), /window\.__AVEREO_UNI_(TEMPLATES|LOCAL)__=/);
  await page.context().setOffline(true);
  await page.goto(file.href);
  const standalone = page.locator('avereo-account-menu');
  await standalone.locator('.trigger').click();
  const commit = (await versionOf('saisie-unique')).commit;
  assert.ok((await standalone.locator('.version').innerText()).endsWith('-V' + apps['saisie-unique'] + ' (' + commit + ')'));
});
