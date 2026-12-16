import test from 'node:test';
import assert from 'node:assert/strict';
import { diagnostics } from '../preview/light/dpe.js';
import { inspect } from '../preview/light/sources.mjs';

const options = { ban: '00123_4567_00025', rnb: 'AABBCC112233', today: '2026-12-16', scope: 'maison' };
const base = {
  numero_dpe: 'A', identifiant_ban: options.ban, id_rnb: options.rnb, type_batiment: 'maison',
  date_etablissement_dpe: '2023-08-15', date_fin_validite_dpe: '2033-08-14', etiquette_dpe: 'C', etiquette_ges: 'B',
};
const series = (...results) => ({ total: results.length, results });
const chosen = (...rows) => diagnostics(series(...rows), options).record;

test('Un DPE remplacé disparaît, même si sa nouvelle fiche est répétée', () => {
  const update = { ...base, numero_dpe: 'B', numero_dpe_remplace: 'A' };
  assert.equal(chosen(update, base, update).reference, 'B');
  assert.equal(chosen(base, { ...update, date_fin_validite_dpe: '2025-01-01' }), undefined);
});

test('Les doublons contradictoires, lots tronqués et dossiers concurrents restent sans classe', () => {
  assert.equal(chosen(base, { ...base, etiquette_dpe: 'B' }), undefined);
  assert.equal(chosen(base, { ...base, numero_dpe: 'B' }), undefined);
  assert.equal(diagnostics({ total: 201, results: [base] }, options).record, undefined);
});

test('Les deux identifiants, les dates réelles et le bon type sont nécessaires', () => {
  for (const change of [{ id_rnb: null }, { identifiant_ban: 'ailleurs' }, { id_rnb: 'AUTRE' },
    { date_etablissement_dpe: '2023-02-29' }, { date_etablissement_dpe: '2027-01-01' },
    { date_fin_validite_dpe: '2026-12-15' }, { type_batiment: 'appartement' }, { type_batiment: 'immeuble' }]) {
    assert.equal(chosen({ ...base, ...change }), undefined);
  }
  assert.equal(chosen({ ...base, date_fin_validite_dpe: options.today }).reference, 'A');
});

test('Seul le DPE collectif est extrait, sans transmettre les fiches des appartements', () => {
  const flat = { ...base, type_batiment: 'appartement', numero_dpe: 'PRIVATE' };
  const whole = { ...base, type_batiment: 'immeuble', numero_dpe: 'PUBLIC', surface_habitable_immeuble: 900 };
  const result = diagnostics(series(flat, whole), { ...options, scope: 'immeuble' });
  assert.equal(result.record.reference, 'PUBLIC');
  assert.equal(result.record.area, 900);
  assert.equal(result.types.appartement, 1);
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE/);
});

const key = 'bdnb-bg-TEST';
const home = { rnb_id: options.rnb, status: 'constructed', addresses: [{ id: options.ban }],
  shape: { type: 'Polygon', coordinates: [[[1,42],[2,42],[2,43],[1,43],[1,42]]] } };
const group = { batiment_groupe_id: key, cle_interop_adr: options.ban, nb_log: 1, usage_principal_bdnb_open: 'Résidentiel individuel' };
const point = { ban: options.ban, point: [1.5, 42.5] };
function sources(overrides = {}) {
  const responses = {
    'rnb-api.beta.gouv.fr': { results: [home] },
    'data.ademe.fr': series(base),
    'apicarto.ign.fr': { features: [{ properties: { idu: 'TEST' } }] },
    batiment_groupe_complet_adresse: [group],
    batiment_construction: [{ batiment_groupe_id: key, rnb_id: options.rnb, fictive_geom_cstr: false }],
    ...overrides,
  };
  return async endpoint => {
    const url = new URL(endpoint);
    const value = responses[url.hostname === 'api.bdnb.io' ? url.pathname.split('/').pop() : url.hostname];
    if (!value) throw new Error('indisponible');
    return value;
  };
}

test('Recherche sans cible prédéfinie et liaison BDNB par le bâtiment réellement pointé', async () => {
  const a = await inspect(point, sources(), options.today);
  assert.equal(a.linked, true);
  assert.equal(a.dpe.record.energy, 'C');
  const b = await inspect({ ...point, point: [4,42] }, sources(), options.today);
  assert.equal(b.state, 'outside');
  assert.equal(b.info.addressOnly.nb_log, 1);
  assert.equal(b.dpe.record, undefined);
});

test('Géométrie fictive, adresse divergente, groupe de maisons ou contours partiels empêchent une attribution', async () => {
  for (const override of [{ batiment_construction: [{ rnb_id: options.rnb, fictive_geom_cstr: true }] },
    { 'rnb-api.beta.gouv.fr': { results: [{ ...home, addresses: [{ id: 'ailleurs' }] }] } },
    { 'rnb-api.beta.gouv.fr': { results: [home], next: true } },
    { batiment_groupe_complet_adresse: [{ ...group, nb_log: 8 }] }]) {
    const result = await inspect(point, sources(override), options.today);
    assert.equal(result.dpe.record, undefined);
  }
});

test('L’indisponibilité des sources est distincte d’une réponse sans résultats', async () => {
  const empty = await inspect(point, sources({ 'data.ademe.fr': series() }), options.today);
  assert.equal(empty.dpe.total, 0);
  const missing = await inspect(point, sources({ 'data.ademe.fr': null, 'apicarto.ign.fr': null }), options.today);
  assert.equal(missing.dpe, null);
  assert.equal(missing.parcels, null);
  assert.equal(missing.info.group.nb_log, 1);
  const rnbDown = await inspect(point, sources({ 'rnb-api.beta.gouv.fr': null }), options.today);
  assert.equal(rnbDown.state, 'unavailable');
  assert.equal(rnbDown.dpe.atAddress, 1);
  assert.equal(rnbDown.dpe.record, undefined);
});
