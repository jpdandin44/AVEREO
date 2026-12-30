import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { isGreater, modifiedApplications, problems } from '../check-versions.mjs';
import { versionOf, writeVersion } from '../prepare-version.mjs';
import { checkStamp, menuUrl, stampMenu } from '../menu-release.mjs';

const apps = ['connect', 'rapport'];
const base = { connect: '2.0.0', rapport: '2.0.0' };
const source = 'architecture-v1/avereo-app-rapport/frontend/src/App.jsx';

test('menu : une livraison ne réutilise ni la clé fixe ni celle du lot précédent', async () => {
  const data = await versionOf('projet');
  const previous = { ...data, commit: data.commit === 'bad0000' ? 'abc1234' : 'bad0000' };
  const page = '<script defer src="/account-menu.js"></script>';
  const cached = new Map([['/account-menu.js', 'ancien'], [menuUrl(previous), 'ancien']]);
  const html = stampMenu(page, data);
  const url = html.match(/src="([^"]+)"/)[1];
  assert.equal(cached.has(url), false);
  assert.equal(url, menuUrl(data));
  assert.throws(() => checkStamp(html, previous));
  assert.throws(() => checkStamp(html.replace(data.libelle, 'périmé'), data));
  assert.throws(() => stampMenu(page + page, data));
  assert.throws(() => stampMenu('<!--' + page + '-->', data));
  assert.throws(() => stampMenu(page, { ...data, commit: 'invalide' }));
});

test('les pages protégées conservent leur garde PHP avant le menu', async () => {
  const guard = "<?php require __DIR__ . '/guard.php'; ?>";
  const html = stampMenu(guard + '<script defer src="/account-menu.js"></script>', await versionOf('rapport'));
  assert.ok(html.startsWith(guard));
});

test('le libellé joint la date de Paris et le numéro', async () => {
  const data = await versionOf('rapport', new Date('2026-12-08T23:30:00Z'));
  assert.equal(data.date, '2026.12.09');
  assert.equal(data.libelle, `2026.12.09-V${data.version}`);
  assert.match(data.commit, /^[0-9a-f]{7}$/);
  await assert.rejects(versionOf('inconnue'), /Numéro de version/);
});

test('version.json est écrit dans chaque dossier demandé', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'version-'));
  try {
    const data = await writeVersion('coupe', [directory]);
    assert.deepEqual(JSON.parse(await readFile(join(directory, 'version.json'), 'utf8')), data);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('les numéros se comparent champ par champ', () => {
  assert.ok(isGreater('2.0.10', '2.0.9'));
  assert.ok(isGreater('2.1.0', '2.0.9'));
  assert.ok(!isGreater('2.0.0', '2.0.0'));
  assert.ok(!isGreater('1.9.9', '2.0.0'));
});

test('documentation, tests et suivi ne demandent pas de nouveau numéro', () => {
  assert.deepEqual(modifiedApplications([
    'architecture-v1/avereo-app-rapport/changelog.md',
    'architecture-v1/avereo-app-rapport/docs/guide.txt',
    'architecture-v1/avereo-app-rapport/tests/a.test.mjs',
    'architecture-v1/avereo-app-rapport/data/suivi.json',
    'architecture-v1/avereo-app-rapport/api/preproduction-observation.json',
    '.github/workflows/ci.yml',
  ], apps), []);
  assert.deepEqual(modifiedApplications([source], apps), ['rapport']);
  assert.deepEqual(modifiedApplications(['architecture-v1/avereo-app-rapport/data/rga/sources.json'], apps), ['rapport']);
  assert.deepEqual(modifiedApplications(['architecture-v1/avereo-platform/shared/account-menu.js'], apps), apps);
});

test('une application modifiée doit augmenter son numéro', () => {
  assert.match(problems([source], base, base).join(), /rapport : application modifiée/);
  assert.deepEqual(problems([source], { ...base, rapport: '2.0.1' }, base), []);
  assert.match(problems([], { ...base, rapport: '1.0.0' }, base).join(), /numéro en baisse/);
  assert.match(problems([], { connect: '2.0.0' }, base).join(), /numéro supprimé/);
  assert.match(problems([], { ...base, rapport: '2.1' }, base).join(), /numéro invalide/);
  assert.deepEqual(problems([source], base, null), []);
});

test('la remise à 1.0.0 est admise une seule fois, avec les anciens numéros exacts', () => {
  const base = { connect: '2.3.1', rapport: '2.5.1' }, apres = { connect: '1.0.0', rapport: '1.0.0' };
  const reset = { date: '2026-12-21', avant: { rapport: '2.5.1', connect: '2.3.1' } };
  assert.deepEqual(problems([], apres, base, reset), []);
  assert.match(problems([], apres, base).join(), /numéro en baisse/);
  assert.match(problems([], apres, base, { ...reset, avant: { connect: '2.3.0', rapport: '2.5.1' } }).join(), /anciens numéros/);
  assert.match(problems([], apres, base, { avant: reset.avant }).join(), /date/);
  assert.match(problems([], { ...apres, rapport: '1.2.0' }, base, reset).join(), /rapport : la remise à zéro demande 1\.0\.0/);
  assert.match(problems([], { connect: '1.0.0' }, base, reset).join(), /rapport : .*supprimé/);
  assert.match(problems([], apres, apres, 'modifie').join(), /ne plus le modifier/);
});
