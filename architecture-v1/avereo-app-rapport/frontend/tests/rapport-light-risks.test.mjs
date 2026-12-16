import assert from 'node:assert/strict';
import test from 'node:test';
import { moveVisitPoint } from '../src/visitPoint.js';
import { confirm, initialReport } from '../preview/light/match.js';
import { pointRisks } from '../preview/light/risks.js';

const start = initialReport({ query: 'A', label: 'B', start: [1, 45] });
const moved = moveVisitPoint(confirm(start), -1.02, 46, new Date().toISOString());
const report = confirm(moved);
const payload = {
  url: 'https://www.georisques.gouv.fr/mes-risques/?lon=-1.02&lat=46',
  adresse: { libelle: 'Autre voie' }, commune: { libelle: 'Commune' },
  risquesNaturels: {
    argile: { present: true, libelleStatutAdresse: 'Modéré', libelleStatutCommune: 'Important' },
    seisme: { present: true, libelle: 'Séisme' }, autre: { present: false },
  },
  risquesTechnologiques: { icpe: { present: true, libelle: 'Installations' } },
};
function query(summary = payload, exposure = { exposition: 'Exposition forte' }, inputs = []) {
  return pointRisks(report, new AbortController().signal, async (url, options) => {
    inputs.push([new URL(url), options]);
    return Response.json(url.includes('/rga?') ? exposure : summary);
  });
}

test('Aucune consultation avant confirmation, après déplacement ou sur une confirmation périmée', () => {
  let calls = 0;
  for (const invalid of [start, moved, { ...report, adresse_logement: 'C' }, { ...report, cadastre: start.cadastre },
    confirm({ ...start, cadastre: { lon: 45, lat: 100 } })]) {
    assert.equal(pointRisks(invalid, new AbortController().signal, () => calls++), null);
  }
  assert.equal(calls, 0);
});

test('Les deux requêtes utilisent exclusivement le point déplacé et reconfirmé, longitude puis latitude', async () => {
  const calls = [];
  const { exposure, summary } = query(undefined, undefined, calls);
  await Promise.all([exposure, summary]);
  assert.deepEqual(calls.map(([url]) => url.pathname).sort(), ['/api/v1/resultats_rapport_risque', '/api/v1/rga']);
  for (const [url, options] of calls) {
    assert.equal(url.origin, 'https://www.georisques.gouv.fr');
    assert.deepEqual([...url.searchParams], [['latlon', '-1.02,46']]);
    assert.equal(options.cache, 'no-store');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.referrerPolicy, 'no-referrer');
    assert.equal(options.redirect, 'error');
  }
});

test('Zonage, adresse et commune restent distincts et le RGA apparaît une seule fois', async () => {
  const { exposure, summary } = query();
  const data = await summary;
  assert.equal(await exposure, 'Exposition forte');
  assert.equal(data.addressLabel, 'Autre voie');
  assert.equal(data.rga.addressStatus, 'Modéré');
  assert.equal(data.rga.communeStatus, 'Important');
  assert.deepEqual(data.naturels.map(r => r.label), ['Séisme']);
  assert.deepEqual(data.technologiques.map(r => r.label), ['Installations']);
  assert.equal(data.reportUrl, payload.url);
});

test('Un zonage absent reste inconnu et les libellés RGA explicites sont conservés même si present est faux', async () => {
  const { exposure, summary } = query({ ...payload, risquesNaturels: {
    rga: { present: false, libelleStatutCommune: 'Important' },
  } }, { codeExposition: '0' });
  await assert.rejects(exposure);
  assert.equal((await summary).rga.addressStatus, 'Information non disponible');
  assert.equal((await summary).rga.communeStatus, 'Important');
});

test('Une synthèse incomplète ne masque pas le zonage et ne vaut pas absence de risque', async () => {
  const { exposure, summary } = query({ risquesNaturels: {} });
  await assert.rejects(summary);
  assert.equal(await exposure, 'Exposition forte');
});

test('Un lien externe, sans position ou décalé ne remplace jamais le repère', async () => {
  for (const url of ['https://example.org/', payload.url.split('?')[0], payload.url + '&lat=45', payload.url.replace('46', '45')]) {
    const { summary } = query({ ...payload, url });
    assert.equal((await summary).reportUrl, '');
  }
});

test('Un changement de lieu interrompt le zonage et la synthèse, y compris les reprises automatiques', async () => {
  const controller = new AbortController();
  const requests = pointRisks(report, controller.signal, (_, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  }));
  controller.abort();
  for (const task of Object.values(requests)) await assert.rejects(task, { name: 'AbortError' });
});
