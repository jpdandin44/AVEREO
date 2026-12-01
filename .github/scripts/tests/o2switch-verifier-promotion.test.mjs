import assert from 'node:assert/strict';
import test from 'node:test';
import { trouverPreproduction } from '../o2switch/verifier-promotion.mjs';

const SHA = 'a'.repeat(40);
function api(routes) {
  return async (url) => {
    const chemin = new URL(url).pathname.replace('/repos/o/r/', '') + new URL(url).search.replace(/[?&]per_page=100&page=\d+/, '');
    const corps = Object.entries(routes).find(([cle]) => chemin.startsWith(cle))?.[1];
    if (corps === undefined) return { ok: false, status: 404, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => corps };
  };
}

test('retient le lancement de préproduction réussi sur le même commit', async () => {
  const request = api({
    'deployments?environment=rapport-preprod': [
      { id: 2, sha: SHA, environment: 'rapport-preprod' },
      { id: 1, sha: SHA, environment: 'rapport-preprod' },
    ],
    'deployments/2/statuses': [{ state: 'failure', log_url: 'https://github.com/o/r/actions/runs/222/job/9' }],
    'deployments/1/statuses': [{ state: 'success', log_url: 'https://github.com/o/r/actions/runs/111/job/8' }],
  });
  assert.equal(await trouverPreproduction('o/r', SHA, 'rapport', 't', request), '111');
});

test('refuse la production sans préproduction réussie', async () => {
  const request = api({
    'deployments?environment=coupe-preprod': [{ id: 3, sha: SHA, environment: 'coupe-preprod' }],
    'deployments/3/statuses': [{ state: 'failure', log_url: 'https://github.com/o/r/actions/runs/333/job/1' }],
  });
  await assert.rejects(trouverPreproduction('o/r', SHA, 'coupe', 't', request), /préproduction \(coupe-preprod\)/);
});

test('ignore un déploiement d\'un autre commit ou d\'un autre environnement', async () => {
  const request = api({
    'deployments?environment=connect-preprod': [
      { id: 4, sha: 'b'.repeat(40), environment: 'connect-preprod' },
      { id: 5, sha: SHA, environment: 'connect' },
    ],
    'deployments/4/statuses': [{ state: 'success', log_url: 'https://github.com/o/r/actions/runs/444/job/1' }],
    'deployments/5/statuses': [{ state: 'success', log_url: 'https://github.com/o/r/actions/runs/555/job/1' }],
  });
  await assert.rejects(trouverPreproduction('o/r', SHA, 'connect', 't', request), /Production refusée/);
});

test('signale une erreur de l\'API GitHub', async () => {
  await assert.rejects(trouverPreproduction('o/r', SHA, 'rapport', 't', api({})), /HTTP 404/);
});
