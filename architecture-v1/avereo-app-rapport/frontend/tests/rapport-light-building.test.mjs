import test from 'node:test';
import assert from 'node:assert/strict';
import { confirm, initialReport } from '../src/building/match.js';
import { inspectionInput } from '../src/building/inspection.js';
import { moveVisitPoint } from '../src/visitPoint.js';

const ban = '31324_pfqfjy_00006';
const start = [1.019242, 43.198218];
const draft = initialReport({ query: 'Adresse de démonstration', start });

test('Full et Light n’envoient que le repère confirmé et la référence BAN', () => {
  const full = { ...draft, observations: ['privé'], client: { name: 'privé' }, id: 123 };
  for (const report of [full, draft]) {
    assert.equal(inspectionInput(report, ban), null);
    assert.deepEqual(inspectionInput(confirm(report), ban), { action: 'inspect', ban, point: start });
  }
});
test('une adresse modifiée ou une référence absente impose une nouvelle vérification', () => {
  const report = confirm(draft);
  for (const value of [undefined, '', {}, 'a/b c']) assert.equal(inspectionInput(report, value), null);
  assert.equal(inspectionInput({ ...report, adresse_logement: 'Autre adresse' }, ban), null);
});
test('déplacer le point invalide la consultation et la nouvelle confirmation utilise le point déplacé', () => {
  const moved = moveVisitPoint(confirm(draft), 1.01924, 43.19821, new Date().toISOString());
  assert.equal(inspectionInput(moved, ban), null);
  assert.deepEqual(inspectionInput(confirm(moved), ban).point, [1.01924, 43.19821]);
});
