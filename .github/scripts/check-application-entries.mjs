import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkStamp } from './menu-release.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const platform = 'architecture-v1/avereo-platform/';
const prefix = 'architecture-v1/avereo-app-';
const read = file => readFileSync(join(root, file), 'utf8');
const menuScript = /<script\b[^>]*\bsrc=["']\/account-menu\.js["']/i;
const stripComments = text => text.replace(/<!--[\s\S]*?-->|\{\/\*[\s\S]*?\*\/\}/g, '');

export function verifyEntry(app, entry, page, code, pending = [], shared = '') {
  const key = app.id + '/' + entry.id;
  const source = stripComments(page);
  const component = stripComments(code);
  const gaps = [];
  if (entry.frame) {
    assert.ok(menuScript.test(source) && component.includes('/' + entry.frame) && /<iframe\b/.test(component),
      key + ' : chargement de l’éditeur intégré absent');
    assert.ok(app.entries.some(child => child.output === entry.frame && !child.frame), key + ' : éditeur non contrôlé');
    return [];
  }
  const tags = component.match(/<avereo-account-menu\b[^>]*>/g) ?? [];
  const bundled = /import ['"][^'"]*\/shared\/account-menu\.js['"]/;
  const loaded = entry.bundled
    ? source.includes('/' + entry.component.replace(/^frontend\//, '')) && bundled.test(component)
    : app.sourceBundled ? bundled.test(source) : menuScript.test(source);
  if (!loaded || !tags.length) gaps.push('account');
  const capabilities = entry.module ? app.moduleCapabilities?.[entry.module] : app.capabilities;
  assert.ok(capabilities, key + ' : capacités non déclarées');
  for (const tag of tags) {
    assert.equal(/\bno-missions\b/.test(tag), !capabilities.includes('missions'), key + ' : Missions incohérent');
    if (capabilities.includes('logout')) assert.doesNotMatch(tag, /\bno-logout\b/, key + ' : déconnexion masquée');
  }
  if (key === 'rapport/light') {
    assert.match(component, /logout-path="\/light\/exit\.php"/, 'Sortie Light incorrecte');
    assert.doesNotMatch(component, /data-avereo-save|\/connect\/logout\.php|Mes projets/, 'Action Full dans Light');
  }
  if (key === 'projet/developments') {
    assert.match(source, /<meta name="avereo-local-shell"/);
    assert.match(tags[0] ?? '', /\bno-save\b/);
    assert.match(tags[0] ?? '', /\bconnect-only\b/);
    assert.doesNotMatch(component, /data-avereo-save|slot="(?:items|administration)"/);
  }
  if (key === 'recherche/main') {
    assert.match(tags[0] ?? '', /\bconnect-only\b/);
    assert.doesNotMatch(component, /https:\/\/connect\.avereo\.fr/);
    assert.match(component, /menu\.portal/);
  }
  // Light also keeps its own footer and service-specific notice after sign-out.
  const common = loaded && tags.length && key !== 'rapport/light' ? shared : '';
  if (!/politique-de-confidentialite/.test(component + common)) gaps.push('privacy');
  if (!/Conditions d[’']utilisation|conditions-generales-d-utilisation/i.test(component + common)) gaps.push('terms');
  assert.deepEqual(gaps, pending, key + ' : écart du menu ou des informations d’usage, constat ' + gaps.join(', '));
  return gaps;
}

export function checkInventory(manifest, files, readText = read) {
  const versions = JSON.parse(readText(platform + 'data/versions.json'));
  const apps = manifest.applications.map(a => a.id).sort();
  assert.deepEqual(apps, Object.keys(versions).sort(), 'Inventaire différent du catalogue des versions');
  const paths = new Set();
  const ids = new Set();
  const pending = manifest.pendingReview;
  const shared = readText(manifest.source);
  for (const app of manifest.applications) {
    assert.ok(app.entries?.length, app.id + ' : aucune entrée contrôlée');
    for (const entry of app.entries) {
      const file = app.id + '/' + entry.source;
      const key = app.id + '/' + entry.id;
      assert.ok(entry.id && !ids.has(key) && !paths.has(file), key + ' : entrée manquante ou en double');
      paths.add(file);
      ids.add(key);
      const html = readText(prefix + file);
      const code = entry.component ? readText(prefix + app.id + '/' + entry.component) : html;
      verifyEntry(app, entry, html, code, pending[key], shared);
    }
  }
  for (const id of Object.keys(pending)) assert.ok(ids.has(id), 'Réserve sans entrée : ' + id);
  const technical = manifest.technicalPages;
  for (const [file, reason] of Object.entries(technical)) {
    assert.ok(reason.trim() && !paths.has(file) && files.includes(prefix + file), 'Page technique à revoir : ' + file);
  }
  for (const file of files) {
    if (!file.startsWith(prefix)) continue;
    const relative = file.slice(prefix.length);
    assert.ok(apps.includes(relative.split('/')[0]), 'Application non déclarée : ' + relative);
    if (!/^[^/]+\/(?:frontend\/|backend\/public\/|data\/rga\/)/.test(relative)
        || /\/(?:tests?|preview|node_modules|dist)\//.test(relative)) continue;
    if (/\.html?$/i.test(file) || (/\.php$/i.test(file) && /<html\b/i.test(readText(file)))) {
      assert.ok(paths.has(relative) || technical[relative], 'Entrée non déclarée : ' + relative);
    }
  }
  for (const link of ['/#profile', 'https://connect.avereo.fr/mentions-legales', 'https://connect-preprod.avereo.fr/mentions-legales',
    'https://www.avereo.fr/politique-de-confidentialite', 'https://preprod.avereo.fr/politique-de-confidentialite']) {
    assert.ok(shared.includes(link), 'Destination commune absente : ' + link);
  }
  assert.match(shared, /<a class="privacy"[^>]+>Politique de confidentialité<\/a>/);
  assert.match(shared, /<button [^>]+>Conditions d’utilisation<\/button>/);
  return { applications: apps.length, entries: ids.size, pending: Object.keys(pending).length };
}

// A PR may reduce historical gaps, never add one.
export function checkPending(current, baseline) {
  for (const [key, gaps] of Object.entries(current)) {
    assert.ok(gaps.every(gap => baseline[key]?.includes(gap)), 'Nouvelle réserve interdite : ' + key);
  }
}

export function checkSources(manifest) {
  const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', 'architecture-v1'],
    { cwd: root, encoding: 'utf8' }).split('\0');
  const result = checkInventory(manifest, files);
  const base = process.env.AVEREO_MENU_BASE;
  if (base) {
    assert.match(base, /^[0-9a-f]{40}$/);
    const previous = JSON.parse(execFileSync('git', ['show', base + ':' + platform + 'data/account-menu-applications.json'],
      { cwd: root, encoding: 'utf8' }));
    // The first adoption of the inventory establishes the reviewed baseline.
    if (previous.pendingReview) checkPending(manifest.pendingReview, previous.pendingReview);
  }
  for (const [id, gaps] of Object.entries(manifest.pendingReview)) {
    console.log('À qualifier : ' + id + ' (' + gaps.join(', ') + ')');
  }
  console.log(result.applications + ' applications, ' + result.entries + ' entrées, ' + result.pending +
    ' entrées avec réserves historiques à qualifier (pendingReview).');
}

export function checkPackage(app, dist, technicalPages = {}) {
  for (const entry of app.entries) {
    if (!entry.output) continue;
    const page = stripComments(readFileSync(join(dist, entry.output), 'utf8'));
    if (app.id === 'vision') checkStamp(page, JSON.parse(readFileSync(join(dist, 'version.json'), 'utf8')));
    else if (!app.sourceBundled) assert.match(page, menuScript, app.id + '/' + entry.output + ' : menu absent du paquet');
    if (entry.output.endsWith('.php') && app.id === 'rapport') {
      assert.match(page, /^<\?php\s+require(?:_once)?\s+__DIR__\s*\.\s*['"]\/guard\.php['"]/, 'Protection absente : ' + entry.output);
    }
  }
  for (const file of readdirSync(dist, { recursive: true })) {
    const path = file.replaceAll('\\', '/');
    if (!/\.html?$/i.test(path) && !(/\.php$/i.test(path) && /<html\b/i.test(readFileSync(join(dist, file), 'utf8')))) continue;
    if (technicalPages[app.id + '/frontend/public/' + path]) continue;
    if (app.id === 'rapport' && technicalPages['rapport/data/' + path.replace(/\.php$/, '.html')]) continue;
    assert.ok(app.entries.some(e => e.output === path), app.id + ' : page livrée non déclarée ' + path);
  }
}
