import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import config from '../vite.config.js';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { lightManual } from '../scripts/light-manual.mjs';

const root = new URL('../', import.meta.url);
const read = file => readFile(new URL(file, root), 'utf8');
const portal = 'https://connect-preprod.avereo.fr';

test('Le manuel Light est protégé, autonome et reprend les sept étapes illustrées', () => {
  const manual = lightManual();
  assert.ok(manual.startsWith('<?php'));
  assert.match(manual.slice(0, manual.indexOf('<!doctype')), /require __DIR__ \. '\/guard\.php'/);
  assert.match(manual, /light_club_logo\(\$light\) !== null[\s\S]*?src="club.php"/);
  assert.doesNotMatch(manual, /https?:\/\/|(?:file|javascript):|<iframe|<object|token=|ticket=/i);
  const chapters = [...manual.matchAll(/<h2 id="([^"]+)"/g)].map(match => match[1]);
  assert.equal(chapters.length, 7);
  assert.deepEqual([...manual.matchAll(/<a href="#(etape-\d+)"/g)].map(match => match[1]), chapters);
  assert.equal(manual.match(/<img src="data:image\/png;base64,iVBOR/g)?.length, 11);
  assert.ok(manual.includes('Aucune étiquette attribuée'));
});

test('Un portail externe, une session incertaine ou des droits Full ne peuvent pas ouvrir Light', async () => {
  const { validLightSession } = await import('../src/light/lightSession.js');
  const hosted = 'https://rapport-preprod.avereo.fr';
  const session = { authorized: true, light: true, full: false, portal };
  const local = { ...session, portal: 'http://127.0.0.1:5203' };
  assert.equal(validLightSession(session, hosted), true);
  assert.equal(validLightSession(local, 'http://127.0.0.1:5199'), true);
  assert.equal(validLightSession(local, hosted), false);
  const production = { ...session, portal: 'https://connect.avereo.fr' };
  assert.equal(validLightSession(production, 'https://rapport.avereo.fr'), true);
  assert.equal(validLightSession(session, 'https://rapport.avereo.fr'), false);
  assert.equal(validLightSession(local, 'https://rapport.avereo.fr'), false);
  assert.equal(validLightSession(production, 'https://rapport.avereo.fr.example.org'), false);
  for (const change of [{ authorized: false }, { authorized: undefined }, { light: false }, { full: true },
    { portal: portal + '.example.org' }, { portal: portal + '/?url=test' }, { portal: 'https://connect.avereo.fr' }]) {
    assert.equal(validLightSession({ ...session, ...change }, hosted), false);
  }
});

test('Light charge le composant commun et garde une sortie protégée propre à Light', async () => {
  const entries = config.build.rollupOptions.input;
  assert.ok(entries.includes('light.html'));
  for (const entry of entries) {
    assert.match(await read(entry), /<script defer src="\/account-menu\.js"/, entry + ' doit charger Mon compte');
  }
  assert.match(await read('src/light/LightMode.jsx'), /<LightAccount portal=\{portal\}/);
  const exit = await read('public/light/exit.php');
  assert.match(exit, /guard\.php[\s\S]+avereo_gate_clear_cookie\(\$light\)[\s\S]+avereo_gate_portal\(\$light\)/);
});

test('Compte, information et limites restent distincts des fonctions de Full', async t => {
  const server = await createServer({
    root: fileURLToPath(root), configFile: false, appType: 'custom',
    server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true },
  });
  t.after(() => server.close());
  const { default: LightAccount } = await server.ssrLoadModule('/src/light/LightAccount.jsx');
  const render = (portal, origin) => renderToStaticMarkup(React.createElement(LightAccount, { portal, origin }));
  const html = render(portal);
  assert.match(html, /<avereo-account-menu [^>]*no-missions=""/);
  assert.ok(html.includes('portal="' + portal + '"'));
  assert.match(html, /preferences-app="rapport-light"/);
  for (const view of [html, render('https://connect.avereo.fr', 'https://rapport.avereo.fr')]) {
    assert.match(view, /slot="items" href="\/light\/manuel\.php" target="_blank" rel="noopener noreferrer"[^>]*>Manuel utilisateur<\/a>/);
  }
  assert.doesNotMatch(render(undefined), /manuel\.php/);
  assert.match(html, /logout-path="\/light\/exit\.php"/);
  assert.match(html, /slot="logout" href="\/light\/exit\.php">Se déconnecter de Light/);
  assert.doesNotMatch(html, /data-avereo-save|Mes projets|\/connect\/logout|\/api\/|\/rga\//);
  for (const view of [html, render(undefined)]) {
    assert.ok(view.includes(portal + '/mentions-legales'));
    assert.match(view, /https:\/\/preprod\.avereo\.fr\/politique-de-confidentialite/);
    assert.match(view, /Conditions d’utilisation/);
    assert.match(view, /CGU à publier/);
    assert.match(view, /Géorisques/);
    assert.doesNotMatch(view, /https:\/\/connect\.avereo\.fr/);
  }
  assert.doesNotMatch(render(undefined), /avereo-account-menu/);
  const production = render('https://connect.avereo.fr', 'https://rapport.avereo.fr');
  assert.ok(production.includes('portal="https://connect.avereo.fr"'));
  assert.ok(production.includes('href="https://connect.avereo.fr/mentions-legales"'));
  assert.ok(production.includes('href="https://www.avereo.fr/politique-de-confidentialite"'));
  assert.doesNotMatch(production, /preprod\.avereo\.fr|site de préproduction|slot="account"/);
});
