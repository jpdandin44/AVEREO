import test from 'node:test';
import assert from 'node:assert/strict';
import { confirmedOnlineSave, failedOnlineSave } from './onlineSaveFeedback.js';

const saved = { id: 'a'.repeat(32), content: { observations: 13, photos: 28, plans: 0 } };
test('success is based on server counters including zero plans, not local content', () => {
  const result = confirmedOnlineSave(saved);
  assert.equal(result.tone, 'success');
  assert.match(result.message, /13 observation\(s\), 28 photo\(s\), 0 plan\(s\)/);
  assert.deepEqual(saved.content, { observations: 13, photos: 28, plans: 0 });
});
test('missing or invalid confirmation never presents a green success', () => {
  for (const content of [undefined, {}, { observations: 13, photos: 28 }, { observations: -1, photos: 28, plans: 0 }]) {
    assert.equal(confirmedOnlineSave({ id: saved.id, content }).tone, 'warning');
    assert.match(confirmedOnlineSave({ content }).message, /Rouvrez la copie en ligne/);
  }
});
test('newer edits need a new explicit send, even after confirmed server success', () => {
  const result = confirmedOnlineSave(saved, { newerChanges: true });
  assert.equal(result.tone, 'warning');
  assert.match(result.title, /modifications à envoyer/);
  assert.match(result.message, /enregistrez de nouveau/);
});
test('a local storage failure does not deny the already confirmed server write', () => {
  const result = confirmedOnlineSave(saved, { localDraftFailed: true });
  assert.equal(result.tone, 'warning');
  assert.match(result.message, /relus sur le serveur/);
  assert.match(result.message, /copie locale n’a pas pu être actualisée/);
});
test('network, permission, refusal or unconfirmed write preserve the error and recovery advice', () => {
  for (const message of ['Réseau indisponible.', 'Accès refusé.', 'Écriture non confirmée.']) {
    const result = failedOnlineSave(new Error(message));
    assert.equal(result.tone, 'error');
    assert.ok(result.message.startsWith(message));
    assert.match(result.message, /Conservez une copie JSON/);
  }
});
