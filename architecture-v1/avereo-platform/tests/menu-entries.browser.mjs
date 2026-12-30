// Run after building Recherche. Only synthetic responses are served to Chromium.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from '../../avereo-app-projet/frontend/node_modules/vite/dist/node/index.js';

const { chromium } = createRequire(new URL('../../avereo-app-saisie-unique/frontend/package.json', import.meta.url))('playwright-core');
const project = new URL('../../avereo-app-projet/', import.meta.url);
const search = new URL('../../avereo-app-recherche/frontend/dist/', import.meta.url);
const preprod = 'https://connect-preprod.avereo.fr';
const production = 'https://connect.avereo.fr';

test('Menu privé et retour CONNECT de Recherche, sans serveur distant', async t => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  t.after(() => browser.close());
  const output = await build({ configFile: fileURLToPath(new URL('workflows/development-hosted.config.mjs', project)),
    logLevel: 'error', build: { write: false } });
  const assets = new Map(output.output.map(item => [item.fileName, item.code ?? item.source]));
  const bootstrap = await readFile(new URL('backend/developments/public/bootstrap.php', project), 'utf8');
  const policy = bootstrap.match(/Content-Security-Policy: (default-src [^"]+)/)[1];
  assert.match(policy, /style-src 'self';/);

  for (const [site, portal, allowed] of [
    ['projet-preprod', preprod, true],
    ['recherche-preprod', preprod, true],
    ['recherche', production, true],
    ['recherche-preprod', production, false],
    ['recherche', '', false],
  ]) {
    const privatePage = site === 'projet-preprod';
    const origin = 'https://' + site + '.avereo.fr';
    const entry = privatePage ? '/developpements/' : '/';
    const page = await browser.newPage({ viewport: { width: 360, height: 760 }, serviceWorkers: 'block' });
    const violations = [];
    page.on('pageerror', e => violations.push(e.message));
    page.on('console', m => { if (/content security policy/i.test(m.text())) violations.push(m.text()); });
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin || route.request().method() !== 'GET') {
        if (privatePage || !allowed || url.origin !== portal) violations.push(url.origin);
        return route.abort();
      }
      const path = url.pathname;
      if (path === entry) {
        const html = privatePage ? assets.get('developments.html') : await readFile(new URL('index.html', search), 'utf8');
        const meta = '<meta name="avereo-connect-portal" content="' + portal + '">';
        return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html.replace('</head>', meta + '</head>'),
          headers: privatePage ? { 'Content-Security-Policy': policy } : {} });
      }
      if (path === '/developpements/api.php') return route.fulfill({ status: 403, json: {} });
      const asset = assets.get(path.slice(1));
      if (privatePage && asset) return route.fulfill({ body: asset, contentType: path.endsWith('.css') ? 'text/css' : 'text/javascript' });
      if (/^\/(assets\/[\w.-]+|account-menu\.js)$/.test(path)) return route.fulfill({ path: fileURLToPath(new URL(path.slice(1), search)) });
      return route.fulfill({ json: {} });
    });
    await page.goto(origin + entry);
    const menu = page.locator('avereo-account-menu');
    await menu.locator('.trigger').click();
    await menu.locator('nav').waitFor();
    assert.equal(await menu.locator('.account:visible').count(), Number(allowed));
    if (allowed) assert.equal(await menu.locator('.applications').getAttribute('href'), portal + '/');
    if (privatePage) {
      assert.equal(await menu.locator('.missions:visible, [data-action=online]:visible, [data-action=local]:visible').count(), 0);
      assert.equal(await menu.locator('.logout').getAttribute('href'), '/connect/logout.php');
      assert.equal(await page.getByText('Retour à mes projets').getAttribute('href'), '/');
      assert.equal(await menu.locator('.trigger').evaluate(el => getComputedStyle(el).position), 'fixed');
    } else {
      const back = page.getByRole('link', { name: '← CONNECT' });
      assert.equal(await back.count(), Number(allowed));
      if (allowed) assert.equal(await back.getAttribute('href'), portal + '/');
    }
    await menu.locator('.terms-button').click();
    await menu.getByText('CGU à publier.', { exact: true }).waitFor();
    await page.keyboard.press('Escape');
    await menu.locator('.terms-dialog').waitFor({ state: 'hidden' });
    assert.equal(page.url(), origin + entry);
    assert.deepEqual(violations, []);
    await page.close();
  }
});
