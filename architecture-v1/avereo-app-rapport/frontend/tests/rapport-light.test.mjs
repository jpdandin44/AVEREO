import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { moveVisitPoint } from '../src/visitPoint.js';
import { locationConfirmed } from '../src/locationMap.js';
import { match, initialReport, confirm } from '../preview/light/match.js';

const { cases: [house, block], observedAt } = JSON.parse(readFileSync(new URL('../preview/light/cases.json', import.meta.url)));
const at = (sample, point) => confirm(moveVisitPoint(initialReport(sample), ...point, observedAt));
const main = block.buildings.find(b => b.rnb_id === block.target);

test('Un point non confirmé ou une autre adresse ne fournit aucune correspondance', () => {
  const initial = initialReport(house);
  assert.equal(match(house, initial).state, 'pending');
  assert.equal(match(block, confirm(initial)).state, 'pending');
  assert.equal(match(house, { ...confirm(initial), adresse_logement: block.query }).state, 'pending');
});

test('Le point BAN du pavillon recoupe le seul contour lié. Aucun DPE attribuable', () => {
  const { state, building, group } = match(house, confirm(initialReport(house)));
  assert.equal(state, 'linked');
  assert.equal(building.rnb_id, 'GGGRPBEJXS16');
  assert.equal(group.nb_log, 1);
  assert.equal(group.annee_construction, 1988);
  assert.equal(building.s_geom_cstr, 98);
  assert.equal(house.dpe.total, 0);
  assert.equal(building.dpe.maison, 0);
  assert.deepEqual(house.startParcels, house.targetParcels);
});

test('Marseille exige un déplacement. La correction Full invalide la confirmation et garde l’adresse', () => {
  const start = confirm(initialReport(block));
  assert.equal(match(block, start).state, 'outside');
  const moved = moveVisitPoint(start, ...main.point, observedAt);
  assert.equal(locationConfirmed(moved), false);
  assert.equal(match(block, moved).state, 'pending');
  assert.equal(moved.adresse_logement, start.adresse_logement);
  assert.notDeepEqual(block.startParcels, block.targetParcels);
  assert.equal(match(block, confirm(moved)).state, 'conflict');
});

test('Une dépendance, une limite, un chevauchement ou une géométrie absente ne valident pas la cible', () => {
  for (const b of block.buildings.filter(b => b !== main)) {
    assert.equal(match(block, at(block, b.point)).state, 'other');
  }
  assert.equal(match(block, at(block, main.shape.coordinates[0][0][0])).state, 'ambiguous');
  for (const [buildings, expected] of [[[main, main], 'ambiguous'], [[{ ...main, shape: null }], 'outside'],
    [[{ ...main, fictive_geom_cstr: true }], 'outside']]) {
    assert.equal(match({ ...block, buildings }, at(block, main.point)).state, expected);
  }
});

test('Un point dans une cour intérieure ne touche pas le bâtiment', () => {
  const square = n => [[-n, -n], [n, -n], [n, n], [-n, n], [-n, -n]];
  const shape = { type: 'Polygon', coordinates: [square(2), square(1)] };
  const sample = { ...block, buildings: [{ ...main, shape }] };
  assert.equal(match(sample, at(sample, [0, 0])).state, 'outside');
  assert.equal(match(sample, at(sample, [1, 0])).state, 'ambiguous');
  assert.equal(match(sample, at(sample, [1.5, 0])).state, 'conflict');
});

test('Les DPE des appartements et la classe représentative restent distincts du collectif', () => {
  const { group, building } = match(block, at(block, main.point));
  assert.equal(group.type_batiment_dpe, 'appartement');
  assert.equal(block.dpe.appartement, 57);
  assert.equal(block.dpe.both, 3);
  assert.equal(building.dpe.appartement, 3);
  assert.equal(block.dpe.immeuble, 0);
  assert.equal(building.dpe.immeuble, 0);
  assert.doesNotMatch(JSON.stringify([house, block]), /numero_dpe|complement_adresse_logement/);
});
