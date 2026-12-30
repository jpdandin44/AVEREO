import test from 'node:test';
import assert from 'node:assert/strict';
import { createDraftStorage, DRAFT_KEY, LEGACY_DRAFT_KEY, SupersededDraftError } from './draftStorage.js';

const deferred = () => { let resolve, reject; const promise = new Promise((ok, no) => { resolve = ok; reject = no; }); return { promise, resolve, reject }; };
const report = (titre = 'Dossier fictif') => ({ titre, observations: [{ id: 'o', photos: [{ src: 'original', reportVersion: { src: 'prepared' }, caption: 'légende' }], reperes: [{ planId: 'p', x: .2, y: .4 }] }], plans: [{ id: 'p', src: 'plan' }], future: { preserved: true } });
function fixture(options = {}) {
  const idb = new Map(), fallback = new Map(), writes = [];
  const local = { getItem: key => fallback.get(key) ?? null, setItem(key, value) { writes.push(['local', key]); fallback.set(key, value); } };
  const store = createDraftStorage({ get: async key => idb.get(key), set: async (key, value) => { writes.push(['idb', key]); idb.set(key, structuredClone(value)); }, local: () => local, ...options });
  return { store, idb, fallback, writes, local };
}

test('one confirmed canonical write preserves all legacy and fallback copies and complete content', async () => {
  const f = fixture(), old = report('ancienne copie');
  f.idb.set(LEGACY_DRAFT_KEY, old); f.fallback.set(DRAFT_KEY, JSON.stringify(old)); f.fallback.set(LEGACY_DRAFT_KEY, JSON.stringify(old));
  const before = structuredClone([...f.fallback]), source = report(), expected = structuredClone(source);
  const saved = await f.store.save(source);
  assert.deepEqual(f.writes, [['idb', DRAFT_KEY]]);
  assert.deepEqual(f.idb.get(LEGACY_DRAFT_KEY), old); assert.deepEqual([...f.fallback], before);
  assert.deepEqual(source, expected); assert.deepEqual(f.idb.get(DRAFT_KEY), saved);
  assert.equal(f.store.getSnapshot().phase, 'saved'); assert.equal(f.store.getSnapshot().pending, 0);
});

test('a pending native write cannot trigger fallback or report success before its actual completion', async () => {
  const gate = deferred(), f = fixture({ set: () => gate.promise });
  const pending = f.store.save(report()); await Promise.resolve();
  assert.equal(f.store.getSnapshot().phase, 'saving'); assert.equal(f.store.getSnapshot().pending, 1);
  assert.equal(f.writes.length, 0);
  gate.resolve(); await pending; assert.equal(f.store.getSnapshot().phase, 'saved'); assert.equal(f.writes.length, 0);
});

test('fallback writes one key only after genuine IDB rejection and preserves its other old key', async () => {
  const f = fixture({ set: async () => { throw new Error('IDB unavailable'); } });
  const old = JSON.stringify(report('ancienne secours')); f.fallback.set(LEGACY_DRAFT_KEY, old);
  await f.store.save(report());
  assert.deepEqual(f.writes, [['local', DRAFT_KEY]]); assert.equal(f.fallback.get(LEGACY_DRAFT_KEY), old);
  assert.equal(f.store.getSnapshot().medium, 'localStorage');
});

test('quota refusal preserves the prior complete draft and surfaces an actionable failure, not success', async () => {
  const f = fixture({ set: async () => { throw new Error('IDB quota'); }, local: () => ({ getItem: () => null, setItem() { throw new DOMException('full', 'QuotaExceededError'); } }) });
  const old = report('copie conservée'); f.idb.set(DRAFT_KEY, old);
  await assert.rejects(f.store.save(report('nouvelle saisie')), { name: 'DraftStorageError' });
  assert.deepEqual(f.idb.get(DRAFT_KEY), old); assert.equal(f.store.getSnapshot().phase, 'error'); assert.equal(f.store.getSnapshot().pending, 0);
});

test('queue serializes real writes and rejects superseded waiting snapshots without losing the latest', async () => {
  const first = deferred(), contents = [];
  const f = fixture({ set: async (_key, value) => { if (!contents.length) { contents.push(value.titre); await first.promise; } else contents.push(value.titre); } });
  const a = f.store.save(report('A')); await Promise.resolve();
  const b = f.store.save(report('B')); const rejectedB = assert.rejects(b, SupersededDraftError);
  const c = f.store.save(report('C')); first.resolve(); await Promise.all([a, rejectedB, c]);
  assert.deepEqual(contents, ['A', 'C']); assert.equal(f.store.getSnapshot().report.titre, 'C'); assert.equal(f.store.getSnapshot().pending, 0);
});

test('replacement fences queued/late saves from the prior dossier and accepts the new scope', async () => {
  const first = deferred(), contents = [];
  const f = fixture({ set: async (_key, value) => { contents.push(value.titre); if (contents.length === 1) await first.promise; } });
  const scope = f.store.getScope(), a = f.store.save(report('ancien actif'), { scope }); await Promise.resolve();
  const queued = f.store.save(report('ancien en attente'), { scope }); const cancelled = assert.rejects(queued, SupersededDraftError);
  const replacement = f.store.replace(report('import confirmé'));
  await assert.rejects(f.store.save(report('ancien tardif'), { scope }), SupersededDraftError);
  first.resolve(); await Promise.all([a, cancelled, replacement]);
  await f.store.save(report('import complété'), { scope: f.store.getScope() });
  assert.deepEqual(contents, ['ancien actif', 'import confirmé', 'import complété']);
});

test('failure of replacement does not poison the queue; the previous dossier can be saved again', async () => {
  let fails = true;
  const f = fixture({ set: async () => { if (fails) throw new Error('unavailable'); }, local: () => ({ setItem() { throw new Error('full'); } }) });
  await assert.rejects(f.store.replace(report('import')), { name: 'DraftStorageError' });
  fails = false; await f.store.save(report('ancienne saisie préservée'), { scope: f.store.getScope() });
  assert.equal(f.store.getSnapshot().phase, 'saved');
});

test('slow reads remain pending and deliver the exact complete draft when they really finish', async () => {
  const gate = deferred(), updates = [], complete = report();
  const f = fixture({ get: key => key === DRAFT_KEY ? gate.promise : Promise.resolve(null) });
  const pending = f.store.load({ onProgress: state => updates.push(state) }); await Promise.resolve(); await Promise.resolve();
  assert.equal(updates.at(-1).pending, true);
  gate.resolve(complete); const result = await pending;
  assert.equal(result.pending, false); assert.deepEqual(result.report, complete); assert.deepEqual(result.errors, []);
});

test('failed primary read cannot hide a valid legacy copy; retry can discover a more recent primary', async () => {
  let failed = true;
  const legacy = { ...report('historique'), updatedAt: '2026-12-11T00:00:00Z' }, current = { ...report('récente'), updatedAt: '2026-12-12T00:00:00Z' };
  const f = fixture({ get: async key => { if (key === DRAFT_KEY) { if (failed) throw new Error('read refused'); return current; } return legacy; } });
  let result = await f.store.load(); assert.deepEqual(result.report, legacy); assert.equal(result.errors.length, 1);
  failed = false; result = await f.store.load(); assert.deepEqual(result.report, current); assert.equal(result.errors.length, 0);
});

test('malformed or unnormalizable copies do not mask another valid local or IDB copy', async () => {
  const f = fixture({ normalize: value => { if (value.invalidPlan) throw new Error('invalid plan'); return value; } });
  f.fallback.set(DRAFT_KEY, '{broken'); f.fallback.set(LEGACY_DRAFT_KEY, JSON.stringify(report('secours')));
  f.idb.set(DRAFT_KEY, { invalidPlan: true, updatedAt: '2099-01-01' });
  const result = await f.store.load(); assert.equal(result.report.titre, 'secours'); assert.equal(result.errors.length, 2);
});

test('all unreadable copies are an explicit read error; genuinely absent copies are distinguishable', async () => {
  const broken = fixture({ get: async () => { throw new Error('denied'); }, local: () => { throw new Error('denied'); } });
  let result = await broken.store.load(); assert.equal(result.report, null); assert.equal(result.errors.length, 4);
  result = await fixture().store.load(); assert.equal(result.report, null); assert.equal(result.errors.length, 0);
});

test('concurrent recovery subscribers share native reads, receive completion and do not write or delete', async () => {
  const gate = deferred(); let calls = 0;
  const f = fixture({ get: async () => { calls++; return gate.promise; } });
  const a = f.store.load(), progress = [], b = f.store.load({ onProgress: s => progress.push(s) });
  assert.equal(a, b); gate.resolve(report()); await Promise.all([a, b]);
  assert.equal(calls, 2); assert.equal(progress.at(-1).pending, false); assert.deepEqual(f.writes, []);
});
