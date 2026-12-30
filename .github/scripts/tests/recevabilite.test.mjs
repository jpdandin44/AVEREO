import assert from 'node:assert/strict';
import test from 'node:test';
import { aReprendre, codeErreurJson, commitConforme, delaiReprise, erreurRetour, etape, rapportMarkdown, resume, selection, verdicts } from '../recevabilite/campagne.mjs';
import { readFileSync } from 'node:fs';
import { RECEVABILITE_BLOQUANTE, verifierRecevabilite } from '../o2switch/verifier-promotion.mjs';

test('recevabilité provisoirement non bloquante, de façon cohérente dans le lot et la promotion', () => {
  const global = readFileSync(new URL('../../workflows/deploy-global-o2switch.yml', import.meta.url), 'utf8');
  const tache = global.slice(global.indexOf('\n  recevabilite:'));
  assert.equal(RECEVABILITE_BLOQUANTE, false);
  assert.match(tache, /^    continue-on-error: true$/m);
});

const SHA = 'a'.repeat(40);

test('sélection : CONNECT toujours contrôlée, ordre de livraison, applications inconnues refusées', () => {
  assert.deepEqual(selection('["vision","rapport"]'), ['connect', 'rapport', 'vision']);
  assert.equal(selection('').length, 10);
  assert.throws(() => selection('["inconnue"]'), /inconnue/);
  assert.throws(() => selection('{"a":1}'), /liste JSON/);
});

test('commit publié comparé au commit attendu', () => {
  assert.equal(commitConforme('aaaaaaa', SHA), true);
  assert.equal(commitConforme('bbbbbbb', SHA), false);
  assert.equal(commitConforme('', SHA), false);
  assert.equal(commitConforme('aaa', SHA), false);
});

test('verdicts : une réserve ne bloque pas, un échec bloque, sans CONNECT tout est irrecevable', () => {
  const lignes = verdicts([
    { application: 'connect', libelle: 'connexion', ok: true },
    { application: 'rapport', libelle: 'light', ok: false, avertissement: true },
    { application: 'coupe', libelle: 'ouverture', ok: false },
  ]);
  assert.deepEqual(lignes.map((l) => [l.application, l.recevable]), [['connect', true], ['rapport', true], ['coupe', false]]);
  const sansSession = verdicts([{ application: 'connect', libelle: 'connexion', ok: false }, { application: 'thermo', libelle: 'x', ok: true }]);
  assert.ok(sansSession.every((l) => !l.recevable));
});

test('limitation de l\'hébergeur : 429 et 503 repris, Retry-After respecté et plafonné', () => {
  assert.equal(aReprendre(429), true);
  assert.equal(aReprendre(503), true);
  assert.equal(aReprendre(404), false);
  assert.equal(delaiReprise(0, '7'), 7000);
  assert.equal(delaiReprise(0, '900'), 60000);
  assert.deepEqual([0, 1, 2].map((e) => delaiReprise(e)), [5000, 10000, 20000]);
});

test('retour de connexion refusé par CONNECT : code lu dans l\'adresse, rien d\'autre', () => {
  assert.equal(erreurRetour('https://connect-preprod.avereo.fr/?auth_error=INVALID_STATE'), 'INVALID_STATE');
  assert.equal(erreurRetour('https://connect-preprod.avereo.fr/'), '');
  assert.equal(erreurRetour('https://connect-preprod.avereo.fr/?auth_error=%3Cscript%3E'), 'code illisible');
});

test('parcours de connexion : adresse sans paramètres, code d\'erreur JSON de CONNECT', () => {
  assert.equal(etape('https://connect-preprod.avereo.fr/api/v1/auth/callback?code=SECRET&state=X', 400), 'connect-preprod/api/v1/auth/callback 400');
  assert.equal(codeErreurJson('{"error":{"code":"OAUTH_STATE_INVALID","message":"x"}}'), 'OAUTH_STATE_INVALID');
  assert.equal(codeErreurJson('<html>'), '');
  assert.equal(codeErreurJson('{"error":{"code":"<b>"}}'), '');
});

test('rapport de calibration sans commit attendu', () => {
  assert.match(rapportMarkdown([], { commit: '', date: 'd' }), /Calibration : commit publié non vérifié/);
});

test('rapport lisible, sans adresse ni contenu long', () => {
  const md = rapportMarkdown(verdicts([{ application: 'coupe', libelle: 'ouverture', ok: false, detail: 'HTTP 403' }]), { commit: SHA, date: 'd' });
  assert.match(md, /non recevable/);
  assert.match(md, /\| Coupe \| \*\*non recevable\*\* \| 0\/1 \| échec : ouverture \(HTTP 403\) \|/);
  assert.equal(resume('refus pour jean.dupont+recette@gmail.com'), 'refus pour [adresse]');
  assert.equal(resume('x'.repeat(500)).length, 400);
});

function api(routes) {
  return async (url) => {
    const chemin = new URL(url).pathname.replace('/repos/o/r/', '') + new URL(url).search;
    const corps = Object.entries(routes).find(([cle]) => chemin.startsWith(cle))?.[1];
    return corps === undefined ? { ok: false, status: 404, json: async () => ({}) } : { ok: true, status: 200, json: async () => corps };
  };
}
const lot = { path: '.github/workflows/deploy-global-o2switch.yml', created_at: '2026-12-23T10:00:00Z' };
const individuel = { path: '.github/workflows/deploy-rapport-o2switch.yml', created_at: '2026-12-23T10:00:00Z' };
const campagne = (extra = {}) => ({ path: '.github/workflows/recevabilite-preprod.yml', head_sha: SHA, conclusion: 'success',
  head_repository: { full_name: 'o/r' }, display_title: 'Recevabilité de la préproduction', created_at: '2026-12-23T11:00:00Z', ...extra });
const verifier = (routes) => verifierRecevabilite('o/r', '9', SHA, 't', api(routes));
const sansCampagne = { 'actions/workflows/recevabilite-preprod.yml/runs': { workflow_runs: [] } };

test('recevabilité : le lot qualifié par sa propre campagne réussie', async () => {
  await verifier({ 'actions/runs/9/jobs': { jobs: [{ name: 'Recevabilité / Campagne', conclusion: 'success' }] }, 'actions/runs/9': lot });
});

test('recevabilité : refusée si la campagne du lot a échoué ou n\'a pas eu lieu', async () => {
  for (const jobs of [[{ name: 'Recevabilité / Campagne', conclusion: 'failure' }], [{ name: 'Bilan du lot', conclusion: 'success' }]]) {
    await assert.rejects(verifier({ 'actions/runs/9/jobs': { jobs }, 'actions/runs/9': lot, ...sansCampagne }), /aucune campagne de recevabilité/);
  }
});

test('recevabilité : une campagne seule, sur le même commit et après la livraison, suffit', async () => {
  const avec = (c) => ({ 'actions/runs/9': individuel, 'actions/workflows/recevabilite-preprod.yml/runs': { workflow_runs: [c] } });
  await verifier(avec(campagne()));
  for (const refus of [campagne({ head_sha: 'b'.repeat(40) }), campagne({ created_at: '2026-12-23T09:00:00Z' }),
    campagne({ display_title: 'Recevabilité de la préproduction (calibration)' }), campagne({ head_repository: { full_name: 'x/r' } })]) {
    await assert.rejects(verifier(avec(refus)), /Production refusée/);
  }
});
