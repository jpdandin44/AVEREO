import assert from 'node:assert/strict';
import test from 'node:test';
import { trouverPreproduction } from '../o2switch/verifier-promotion.mjs';

const SHA = 'a'.repeat(40);
const AVANT = 'b'.repeat(40);
const SUIVI = 'architecture-v1/avereo-platform/data/suivi-livraisons.json';
const run = (id) => [{ state: 'success', log_url: `https://github.com/o/r/actions/runs/${id}/job/1` }];

function api(routes) {
  return async (url) => {
    const chemin = new URL(url).pathname.replace('/repos/o/r/', '') + new URL(url).search.replace(/[?&]per_page=100&page=\d+/, '');
    const corps = Object.entries(routes).find(([cle]) => chemin.startsWith(cle))?.[1];
    if (corps === undefined && chemin.startsWith('deployments?environment=lot-preprod')) return { ok: true, status: 200, json: async () => [] };
    if (corps === undefined) return { ok: false, status: 404, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => corps };
  };
}

// Aucune préproduction sur SHA, une préproduction réussie sur le commit AVANT.
function anterieure(ecart) {
  return api({
    'deployments?environment=connect-preprod&sha=': [],
    'deployments?environment=connect-preprod&per_page=100': [{ id: 7, sha: AVANT, environment: 'connect-preprod' }],
    'deployments/7/statuses': run(777),
    ...(ecart ? { [`compare/${AVANT}...${SHA}`]: ecart } : {}),
  });
}
const fichiers = (...noms) => ({ status: 'ahead', files: noms.map((filename) => ({ filename })) });
const promouvoir = (request) => trouverPreproduction('o/r', SHA, 'connect', 't', request);

test('retient le lancement de préproduction réussi sur le même commit', async () => {
  const request = api({
    'deployments?environment=rapport-preprod': [
      { id: 2, sha: SHA, environment: 'rapport-preprod' },
      { id: 1, sha: SHA, environment: 'rapport-preprod' },
    ],
    'deployments/2/statuses': [{ state: 'failure', log_url: 'https://github.com/o/r/actions/runs/222/job/9' }],
    'deployments/1/statuses': run(111),
  });
  assert.deepEqual(await trouverPreproduction('o/r', SHA, 'rapport', 't', request), { runId: '111', sha: SHA });
});

test('refuse la production sans préproduction réussie', async () => {
  const request = api({
    'deployments?environment=coupe-preprod': [{ id: 3, sha: SHA, environment: 'coupe-preprod' }],
    'deployments/3/statuses': [{ state: 'failure', log_url: 'https://github.com/o/r/actions/runs/333/job/1' }],
  });
  await assert.rejects(trouverPreproduction('o/r', SHA, 'coupe', 't', request), /préproduction \(coupe-preprod\)/);
});

test('ignore un autre environnement et un commit sans lien connu', async () => {
  const request = api({
    'deployments?environment=connect-preprod': [
      { id: 4, sha: AVANT, environment: 'connect-preprod' },
      { id: 5, sha: SHA, environment: 'connect' },
    ],
    'deployments/4/statuses': run(444),
    'deployments/5/statuses': run(555),
  });
  await assert.rejects(promouvoir(request), /Production refusée/);
});

test('promeut une préproduction antérieure quand seuls les suivis de livraison ont changé', async () => {
  const request = anterieure(fichiers(SUIVI, 'architecture-v1/avereo-platform/docs/livraisons-20261127-20261204.md'));
  assert.deepEqual(await promouvoir(request), { runId: '777', sha: AVANT });
});

test('refuse dès qu\'un autre fichier a changé, et le nomme', async () => {
  for (const autre of [
    'architecture-v1/avereo-platform/changelog.md',
    'architecture-v1/avereo-platform/shared/report-volumes.js',
    'architecture-v1/avereo-platform/data/suivi-missions.json',
    '.github/workflows/_livraison-o2switch.yml',
    'architecture-v1/avereo-platform/docs/livraisons-x/piege.md',
  ]) {
    await assert.rejects(promouvoir(anterieure(fichiers(SUIVI, autre))), (e) => e.message.includes(autre) && !e.message.includes(`${SUIVI},`));
  }
});

test('refuse un code renommé en suivi, un historique divergent et une liste tronquée', async () => {
  const renomme = { status: 'ahead', files: [{ filename: SUIVI, previous_filename: 'api/index.php' }] };
  await assert.rejects(promouvoir(anterieure(renomme)), /api\/index\.php/);
  await assert.rejects(promouvoir(anterieure({ status: 'diverged', files: [] })), /Production refusée/);
  await assert.rejects(promouvoir(anterieure({ status: 'behind', files: [] })), /Production refusée/);
  await assert.rejects(promouvoir(anterieure(fichiers(...Array(300).fill(SUIVI)))), /trop de fichiers/);
  await assert.rejects(promouvoir(anterieure(null)), /Production refusée/);
});

test('signale une erreur de l\'API GitHub', async () => {
  await assert.rejects(trouverPreproduction('o/r', SHA, 'rapport', 't', api({})), /HTTP 404/);
});

test('Vision refuse un autre commit même pour un simple changement de suivi', async () => {
  const request = api({ 'deployments?environment=vision-preprod&sha=': [] });
  await assert.rejects(trouverPreproduction('o/r', SHA, 'vision', 'jeton', request), /commit exact/);
});

test('UNI exige le commit exact et un lancement de livraison réussi du même dépôt', async () => {
  const deploy = { id: 8, sha: SHA, environment: 'uni-preprod' };
  const lancement = { id: 12, head_sha: SHA, event: 'workflow_dispatch', conclusion: 'success',
    head_repository: { full_name: 'o/r' }, path: '.github/workflows/deploy-global-o2switch.yml' };
  const essayer = (delta, dep = deploy) => trouverPreproduction('o/r', SHA, 'uni', 't', api({
    'deployments?environment=uni-preprod': [dep], 'deployments/8/statuses': run(12),
    'actions/runs/12': { ...lancement, ...delta },
  }));
  assert.deepEqual(await essayer({}), { runId: '12', sha: SHA });
  await essayer({ path: '.github/workflows/deploy-uni-o2switch.yml' });
  await assert.rejects(essayer({}, { ...deploy, sha: AVANT }), /commit exact/);
  for (const delta of [{ id: 11 }, { conclusion: 'failure' }, { head_sha: AVANT },
    { path: '.github/workflows/ci.yml' }, { event: 'pull_request' }, { head_repository: null }]) {
    await assert.rejects(essayer(delta), /non qualifié/);
  }
});

// Lot de la livraison globale : un seul déploiement, sur lot-preprod, pour plusieurs applications.
function lot({ application = 'rapport', sha = SHA, delta = {}, recus = [{ name: `recu-${application}-preproduction`, expired: false }], autres = {} } = {}) {
  return api({
    [`deployments?environment=${application}-preprod`]: [],
    'deployments?environment=lot-preprod': [{ id: 20, sha, environment: 'lot-preprod' }],
    'deployments/20/statuses': [{ state: 'failure', log_url: 'https://github.com/o/r/actions/runs/900/job/1' }],
    [`actions/runs/900/artifacts?name=recu-${application}-preproduction`]: { artifacts: recus },
    'actions/runs/900': { id: 900, head_sha: sha, event: 'workflow_dispatch', conclusion: 'failure',
      head_repository: { full_name: 'o/r' }, path: '.github/workflows/deploy-global-o2switch.yml', ...delta },
    ...autres,
  });
}
const parLot = (options, application = 'rapport') => trouverPreproduction('o/r', SHA, application, 't', lot({ application, ...options }));

test('lot : une application livrée est promouvable, même si le lot s’est arrêté ensuite', async () => {
  assert.deepEqual(await parLot(), { runId: '900', sha: SHA });
  const avant = lot({ sha: AVANT, autres: { [`compare/${AVANT}...${SHA}`]: fichiers(SUIVI) } });
  assert.deepEqual(await trouverPreproduction('o/r', SHA, 'rapport', 't', avant), { runId: '900', sha: AVANT });
});

test('lot : sans reçu de cette application, ou venu d’ailleurs, la production est refusée', async () => {
  for (const options of [{ recus: [] }, { recus: [{ name: 'recu-rapport-preproduction', expired: true }] },
    { recus: [{ name: 'recu-coupe-preproduction', expired: false }] }, { delta: { path: '.github/workflows/ci.yml' } },
    { delta: { event: 'pull_request' } }, { delta: { head_sha: AVANT } }, { delta: { head_repository: { full_name: 'x/r' } } }]) {
    await assert.rejects(parLot(options), /Production refusée/);
  }
});

test('lot : UNI exige toujours un lot entièrement réussi', async () => {
  await assert.rejects(parLot({}, 'uni'), /non qualifié/);
  assert.deepEqual(await parLot({ delta: { conclusion: 'success' } }, 'uni'), { runId: '900', sha: SHA });
});

test('la préproduction la plus récente l’emporte entre livraison seule et lot', async () => {
  const seule = (id) => lot({ autres: { 'deployments?environment=rapport-preprod': [{ id, sha: SHA, environment: 'rapport-preprod' }], [`deployments/${id}/statuses`]: run(111) } });
  assert.equal((await trouverPreproduction('o/r', SHA, 'rapport', 't', seule(10))).runId, '900');
  assert.equal((await trouverPreproduction('o/r', SHA, 'rapport', 't', seule(30))).runId, '111');
});
