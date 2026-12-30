import test from 'node:test';
import assert from 'node:assert/strict';
import { confirmObservationDeletion } from './observationDeletion.js';

const fixture = () => {
  const photo = { id: 'shared', src: 'data:image/png;base64,b3JpZ2luYWw=', reportVersion: { src: 'prepared', operations: { crop: [0, 0, 1, 1] } } };
  return { onlineReportId: 'private-report', owner: 'owner-a', unknown: { preserved: true },
    plans: [{ id: 'site', src: 'plan-original' }], decision: { liens: [{ observationId: 'keep' }] },
    observations: [
      { id: 'target', titre: 'Mur extérieur', observations: 'Texte à relire', photos: [photo], reperes: [{ vue_id: 'site', x: .2, y: .3 }] },
      { id: 'keep', titre: 'Terrain T1', observations: 'Autre constat', photos: [photo], reperes: [{ vue_id: 'site', x: .7, y: .8 }] },
    ] };
};

test('opening or cancelling a deletion never changes the dossier', () => {
  const report = fixture(), before = structuredClone(report);
  for (const confirmed of [undefined, false, 'true']) {
    assert.equal(confirmObservationDeletion(report, report.observations[0], { confirmed }), report);
    assert.deepEqual(report, before);
  }
});

test('confirmation removes only its exact target and preserves shared media, plans and other fields', () => {
  const report = fixture(), before = structuredClone(report), keep = report.observations[1];
  const next = confirmObservationDeletion(report, report.observations[0], { confirmed: true });
  assert.deepEqual(next.observations.map(item => item.id), ['keep']);
  assert.equal(next.observations[0], keep);
  assert.equal(next.observations[0].photos[0], report.observations[0].photos[0]);
  for (const key of Object.keys(report).filter(key => key !== 'observations')) assert.equal(next[key], report[key]);
  assert.deepEqual(report, before);
});

test('a changed, missing or ambiguous observation cannot be deleted by an old confirmation', () => {
  const report = fixture(), target = report.observations[0];
  assert.equal(confirmObservationDeletion(report, { ...target }, { confirmed: true }), report);
  assert.equal(confirmObservationDeletion(report, { id: 'missing' }, { confirmed: true }), report);
  const changed = { ...report, observations: [{ ...target, observations: 'Saisie arrivée après ouverture' }, report.observations[1]] };
  assert.equal(confirmObservationDeletion(changed, target, { confirmed: true }), changed);
  const duplicate = { ...report, observations: [target, { ...target }] };
  assert.equal(confirmObservationDeletion(duplicate, target, { confirmed: true }), duplicate);
});

test('the last confirmed observation is replaced only by the supplied empty entry', () => {
  const report = fixture(); report.observations = [report.observations[0]];
  const target = report.observations[0], replacement = { id: 'new', observations: '', photos: [], reperes: [] };
  assert.equal(confirmObservationDeletion(report, target, { confirmed: true }), report);
  const next = confirmObservationDeletion(report, target, { confirmed: true, replacement });
  assert.deepEqual(next.observations, [replacement]);
  assert.equal(next.plans, report.plans);
  assert.equal(confirmObservationDeletion(next, target, { confirmed: true, replacement }), next);
});
