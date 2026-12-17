import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { verifyEntry, checkInventory, checkPackage, checkPending } from '../check-application-entries.mjs';

const page = '<script defer src="/account-menu.js"></script>';
const menu = '<avereo-account-menu no-missions="" logout-path="/light/exit.php"></avereo-account-menu>';
const info = '<a href="/politique-de-confidentialite">Confidentialité</a><button>Conditions d’utilisation</button>';
const entry = { id: 'light', source: 'frontend/light.html', component: 'frontend/light.jsx', output: 'index.html' };
const app = { id: 'rapport', entries: [entry], capabilities: ['account', 'logout'] };

test('Light exige le script et le menu effectifs, une sortie propre et les informations d’usage', () => {
  const verify = (html, body) => verifyEntry(app, entry, html, body);
  assert.deepEqual(verify(page, menu + info), []);
  assert.throws(() => verify('<!--' + page + '-->', menu + info));
  assert.throws(() => verify(page, info));
  assert.throws(() => verify(page, menu + info.replace('Conditions d’utilisation', '')));
  assert.throws(() => verify(page, menu + info.replace('politique-de-confidentialite', '')));
  assert.throws(() => verify(page, menu.replace('no-missions', '') + info));
  assert.throws(() => verify(page, menu.replace('/light/exit.php', '/connect/logout.php') + info));
  assert.throws(() => verify(page, menu + info + '<button data-avereo-save="local"/>'));
});

test('Une application ou une page supplémentaire sans inventaire bloque le contrôle', () => {
  const manifest = { applications: [app], technicalPages: {}, pendingReview: {}, source: 'shared.js' };
  const shared = `/#profile https://connect.avereo.fr/mentions-legales https://connect-preprod.avereo.fr/mentions-legales
    <a class="privacy" href="https://www.avereo.fr/politique-de-confidentialite">Politique de confidentialité</a>
    https://preprod.avereo.fr/politique-de-confidentialite <button type="button">Conditions d’utilisation</button>`;
  const read = file => file.endsWith('versions.json') ? '{"rapport":"1.0.0"}' :
    file.endsWith('html') ? page : file.endsWith('jsx') ? menu + info : file === 'shared.js' ? shared : '<html>';
  const audit = files => checkInventory(manifest, files, read);
  assert.equal(audit([]).entries, 1);
  for (const gap of ['Conditions d’utilisation', 'class="privacy"', 'https://preprod.avereo.fr/politique-de-confidentialite']) {
    assert.throws(() => checkInventory(manifest, [], file => file === 'shared.js' ? shared.replace(gap, '') : read(file)));
  }
  for (const file of ['nouvelle/frontend/index.html', 'rapport/frontend/mobile.html', 'rapport/frontend/public/outil/index.php']) {
    assert.throws(() => audit(['architecture-v1/avereo-app-' + file]), /non déclarée/);
  }
  assert.throws(() => checkInventory(manifest, [], file => file === 'shared.js' ? '' : read(file)), /Destination commune/);
});

test('Une réserve existante ne dispense pas de contrôler les autres éléments', () => {
  const legacy = { ...entry, id: 'historical' };
  assert.deepEqual(verifyEntry(app, legacy, page, menu, ['privacy', 'terms']), ['privacy', 'terms']);
  assert.throws(() => verifyEntry(app, legacy, '', menu, ['privacy', 'terms']));
  assert.throws(() => verifyEntry(app, legacy, page, menu + info, ['privacy', 'terms']));
});

test('Une PR peut seulement réduire la liste des réserves existantes', () => {
  const base = { 'a/main': ['privacy', 'terms'] };
  checkPending({ 'a/main': ['terms'] }, base);
  assert.throws(() => checkPending({ 'a/main': ['account'] }, base));
  assert.throws(() => checkPending({ 'b/light': ['terms'] }, base));
});

test('Le paquet doit charger le menu et refuser une nouvelle page non répertoriée', t => {
  const dir = mkdtempSync(join(tmpdir(), 'avereo-menu-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, 'index.html'), '');
  assert.throws(() => checkPackage(app, dir), /menu absent/);
  writeFileSync(join(dir, 'index.html'), page);
  checkPackage(app, dir);
  writeFileSync(join(dir, 'oublie.php'), '<html>');
  assert.throws(() => checkPackage(app, dir), /non déclarée/);
  writeFileSync(join(dir, 'oublie.php'), '<?php return;');
  writeFileSync(join(dir, 'oubli.html'), page);
  assert.throws(() => checkPackage(app, dir), /non déclarée/);
});
