import test from 'node:test';
import assert from 'node:assert/strict';
import { localBackupRequired, sameLocalBackupVersion, warnBeforeUnload } from './localBackupProtection.js';

const fixture = () => ({ titre: 'Fictif', observations: [{ id: 'o', photos: [{ src: 'photo-originale' }] }],
  plans: [{ id: 'p', src: 'plan' }], futureField: { preserved: true }, updatedAt: 'before', onlineReportId: '' });
test('an opened dossier needs a confirmed independent copy even if its browser draft or server version exists', () => {
  const report = fixture();
  assert.equal(localBackupRequired(null, null), false);
  assert.equal(localBackupRequired(report, null), true);
  assert.equal(localBackupRequired({ ...report, onlineReportId: 'server-confirmed' }, null), true);
  assert.equal(localBackupRequired(report, report), false);
});
test('new text, photos, plans or unknown fields reactivate protection; timestamps and server ID alone do not', () => {
  const report = fixture();
  assert.equal(sameLocalBackupVersion({ ...report, updatedAt: 'after', onlineReportId: 'server-id' }, report), true);
  for (const patch of [{ titre: 'Edited' }, { observations: [...report.observations, { id: 'new' }] },
    { plans: [] }, { futureField: { preserved: false } }, { newField: 'unknown' }]) {
    assert.equal(localBackupRequired({ ...report, ...patch }, report), true);
  }
  const removed = { ...report }; delete removed.futureField;
  assert.equal(localBackupRequired(removed, report), true);
});
test('an older export acknowledgement cannot release a newer dossier or an in-flight save', () => {
  const exported = fixture(), newer = { ...exported, titre: 'Newer' };
  assert.equal(localBackupRequired(newer, exported), true);
  assert.equal(localBackupRequired(exported, exported, true), true);
  assert.equal(sameLocalBackupVersion(exported, null), false);
});
test('close warning cancels navigation and supplies legacy returnValue without downloading or mutating the report', () => {
  const report = fixture(), before = structuredClone(report);
  let prevented = false;
  const event = { preventDefault() { prevented = true; }, returnValue: '' };
  warnBeforeUnload(event);
  assert.equal(prevented, true);
  assert.equal(event.returnValue, true);
  assert.deepEqual(report, before);
});
