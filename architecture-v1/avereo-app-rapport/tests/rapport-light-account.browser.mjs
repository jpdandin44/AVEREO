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
  for (const width of [1280, 360, 320]) {
    const page = await browser.newPage({ viewport: { width, height: 740 }, serviceWorkers: 'block' });
    page.setDefaultTimeout(5000);
    const unexpected = [];
    let authorized = true;
    let appearance = 'club-slh';
    let clubLogo = true;
    let failedImage = false;
    let logoRequests = 0;
    page.on('pageerror', error => unexpected.push(error.message));
    await page.route('**/*', route => {
      const request = route.request();
      const url = new URL(request.url());
      const path = url.pathname;
      if (request.method() === 'GET' && url.origin === origin) {
        if (path === '/light/') return route.fulfill({ contentType: 'text/html', body: entry.slice(entry.indexOf('<!doctype')) });
        if (path === '/light/session.php') return route.fulfill({ json: {
          session: 'fixture', authorized, light: true, full: false, portal, appearance, clubLogo,
        } });
        if (path === '/light/club.php') {
          logoRequests++;
          if (failedImage) return route.fulfill({ status: 404, body: '' });
          // Synthetic image. The Club artwork is never part of the repository.
          return route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="489" height="144"/>' });
        }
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
    const mark = page.locator('.club-mark');
    const logo = mark.getByRole('img', { name: 'Club Soigner l’Habitat' });
    await logo.waitFor();
    await logo.evaluate(el => el.decode());
    assert.equal(logoRequests, 1);
    assert.equal(await page.getByRole('link', {name:'Retour à CONNECT'}).isVisible(), true);
    const menu = page.locator('avereo-account-menu');
    const trigger = menu.getByRole('button', { name: /Mon compte/ });
    await trigger.press('Enter');
    await menu.locator('nav').waitFor();
    const guide = menu.getByRole('link', {name:'Manuel utilisateur', exact:true});
    assert.equal(await guide.isVisible(), true);
    assert.equal(await guide.getAttribute('href'), '/light/manuel.php');
    assert.equal(await guide.getAttribute('target'), '_blank');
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
    await page.fill('#address', 'Saisie conservée');
    appearance = 'avereo';
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await mark.waitFor({state:'detached'});
    assert.equal(await page.inputValue('#address'), 'Saisie conservée');
    appearance = 'club-slh';
    failedImage = true;
    await page.reload();
    await mark.getByText('Club Soigner l’Habitat').waitFor();
    assert.equal(logoRequests, 2);
    clubLogo = false;
    await page.reload();
    await mark.getByText('Club Soigner l’Habitat').waitFor();
    appearance = 'avereo';
    clubLogo = true;
    await page.goto(origin + '/light/?test=avereo#club-slh');
    await page.locator('#address').waitFor();
    assert.equal(await mark.count(), 0);
    assert.equal(logoRequests, 2);
    await page.fill('#address', 'Exemple sans envoi');
    authorized = false;
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.getByRole('alert').waitFor();
    assert.equal(await page.locator('#address, avereo-account-menu').count(), 0);
    assert.equal(await page.getByRole('link', {name:'Manuel utilisateur'}).count(), 0);
    assert.equal(await page.getByRole('link', { name: 'Mentions légales' }).isVisible(), true);
    assert.deepEqual(unexpected, []);
    await page.close();
  }
});
