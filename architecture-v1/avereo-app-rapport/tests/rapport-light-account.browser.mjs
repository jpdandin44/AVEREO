import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import test from 'node:test';

const requireBrowser = createRequire(new URL('../../avereo-app-saisie-unique/frontend/package.json', import.meta.url));
const { chromium } = requireBrowser('playwright-core');
const dist = new URL('../frontend/dist/', import.meta.url);
const origin = 'https://rapport-preprod.avereo.fr';
const portal = 'https://connect-preprod.avereo.fr';

test('Light sur ordinateur et mobile, compte et retrait de session sans requête distante', async t => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  t.after(() => browser.close());
  // The separate PHP package test covers the actual gate, tickets and cookie.
  const entry = await readFile(new URL('light/index.php', dist), 'utf8');
  assert.ok(entry.startsWith("<?php require __DIR__ . '/guard.php'; ?>"));
  for (const width of [1280, 360]) {
    const page = await browser.newPage({ viewport: { width, height: 740 }, serviceWorkers: 'block' });
    page.setDefaultTimeout(5000);
    const unexpected = [];
    let authorized = true;
    page.on('pageerror', error => unexpected.push(error.message));
    await page.route('**/*', route => {
      const request = route.request();
      const url = new URL(request.url());
      const path = url.pathname;
      if (request.method() === 'GET' && url.origin === origin) {
        if (path === '/light/') return route.fulfill({ contentType: 'text/html', body: entry.slice(entry.indexOf('<!doctype')) });
        if (path === '/light/session.php') return route.fulfill({ json: {
          session: 'fixture', authorized, light: true, full: false, portal, appearance: 'club-slh',
        } });
        if (path === '/version.json') return route.fulfill({ json: {} });
        if (path === '/account-menu.js' || path === '/light/avereo.png' || path.startsWith('/assets/')) {
          return route.fulfill({ path: fileURLToPath(new URL(path.slice(1), dist)) });
        }
      }
      if (request.method() === 'GET' && url.origin === portal &&
          ['/api/v1/appearance', '/api/v1/me/preferences?application=rapport-light'].includes(path + url.search)) {
        return route.fulfill({ json: { data: {} }, headers: {
          'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Credentials': 'true',
        } });
      }
      unexpected.push(request.method() + ' ' + path);
      return route.abort();
    });

    await page.goto(origin + '/light/');
    const menu = page.locator('avereo-account-menu');
    const trigger = menu.getByRole('button', { name: /Mon compte/ });
    await trigger.press('Enter');
    await menu.locator('nav').waitFor();
    assert.equal(await menu.locator('.account').getAttribute('href'), portal + '/#profile');
    assert.equal(await menu.locator('.applications').getAttribute('href'), portal + '/');
    assert.equal(await menu.getByRole('link', {name:'Politique de confidentialité'}).count(), 1);
    assert.equal(await menu.locator('.privacy').getAttribute('href'), 'https://preprod.avereo.fr/politique-de-confidentialite');
    assert.equal(await menu.locator('.legal').getAttribute('href'), portal + '/mentions-legales');
    assert.equal(await menu.locator('[data-action="logout"]').getAttribute('aria-disabled'), 'false');
    assert.equal(await menu.getByRole('button', { name: /Enregistrer|Missions/ }).count(), 0);
    assert.equal(await menu.locator('a[slot="logout"]').getAttribute('href'), '/light/exit.php');
    const dialog = page.locator('dialog[open]');
    for (const area of [menu, page.locator('.light-links')]) {
      await area.getByRole('button', { name: 'Conditions d’utilisation' }).click();
      await dialog.waitFor();
      assert.match(await dialog.innerText(), /CGU à publier/);
      assert.match(await dialog.innerText(), /DPE/);
      assert.equal(await dialog.evaluate(el => el.scrollTop), 0);
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    await page.fill('#address', 'Exemple sans envoi');
    authorized = false;
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.getByRole('alert').waitFor();
    assert.equal(await page.locator('#address, avereo-account-menu').count(), 0);
    assert.equal(await page.getByRole('link', { name: 'Mentions légales' }).isVisible(), true);
    assert.deepEqual(unexpected, []);
    await page.close();
  }
});
