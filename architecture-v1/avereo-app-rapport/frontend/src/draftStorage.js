import { latestDraft } from './draftRecovery.js';

export const DRAFT_KEY = 'avereo-rapport-draft-v2';
export const LEGACY_DRAFT_KEY = 'draftReport';
const keys = [DRAFT_KEY, LEGACY_DRAFT_KEY];

export class SupersededDraftError extends Error {
  constructor() { super('Une version plus récente du dossier a pris le relais.'); this.name = 'SupersededDraftError'; }
}

// One confirmed write, with no deadline that could outlive an apparent failure.
// Old keys remain readable and are never deleted or rewritten as a side effect.
export function createDraftStorage({ get, set, local = () => globalThis.localStorage,
  normalize = value => value, now = () => new Date().toISOString() }) {
  let tail = Promise.resolve(), scope = 0, sequence = 0, reading = null;
  let snapshot = { phase: 'idle', pending: 0, report: null, medium: null, error: null };
  const listeners = new Set();
  const publish = patch => { snapshot = { ...snapshot, ...patch }; listeners.forEach(fn => fn()); };

  const save = (report, { scope: expectedScope = scope, replace = false } = {}) => {
    if (expectedScope !== scope) return Promise.reject(new SupersededDraftError());
    if (replace) scope += 1;
    const operationScope = scope, id = ++sequence;
    const payload = { ...report, updatedAt: now() };
    publish({ phase: 'saving', pending: snapshot.pending + 1, error: null });
    const operation = tail.then(async () => {
      if (operationScope !== scope || id !== sequence) throw new SupersededDraftError();
      let medium = 'indexeddb';
      try { await set(DRAFT_KEY, payload); }
      catch (primaryError) {
        // This runs only after a real rejection, never while an IDB write is pending.
        try { local().setItem(DRAFT_KEY, JSON.stringify(payload)); medium = 'localStorage'; }
        catch (fallbackError) {
          const error = new Error('Brouillon non enregistré sur cet appareil. Gardez le dossier ouvert et exportez une copie JSON complète. Les copies précédentes ne sont pas effacées.', { cause: fallbackError });
          error.name = 'DraftStorageError'; error.primaryError = primaryError;
          throw error;
        }
      }
      if (id === sequence) publish({ phase: 'saved', report, medium, error: null });
      return payload;
    });
    tail = operation.catch(() => undefined);
    return operation.catch(error => {
      if (id === sequence && !(error instanceof SupersededDraftError)) publish({ phase: 'error', error });
      throw error;
    }).finally(() => publish({ pending: snapshot.pending - 1 }));
  };

  function load({ onProgress } = {}) {
    if (reading) {
      if (onProgress) { reading.listeners.add(onProgress); onProgress(reading.progress); }
      return reading.promise;
    }
    const task = { listeners: new Set(onProgress ? [onProgress] : []), progress: { pending: true, report: null, errors: [] } };
    reading = task;
    const candidates = [], errors = [];
    const update = pending => {
      task.progress = { pending, report: latestDraft(candidates), errors: [...errors] };
      task.listeners.forEach(fn => fn(task.progress));
    };
    const accept = value => {
      if (value == null) return;
      if (!latestDraft([value])) throw new Error('Copie de brouillon illisible.');
      candidates.push(normalize(value));
    };
    // Defer work until reading.promise exists, including for a second StrictMode effect.
    task.promise = Promise.resolve().then(async () => {
      update(true);
      for (const key of keys) {
        try { accept(JSON.parse(local().getItem(key))); }
        catch (error) { errors.push({ source: 'localStorage', key, code: error.name }); }
      }
      update(true);
      await Promise.all(keys.map(async key => {
        try { accept(await get(key)); }
        catch (error) { errors.push({ source: 'indexeddb', key, code: error.name }); }
        update(true);
      }));
      update(false);
      return task.progress;
    }).finally(() => { if (reading === task) reading = null; });
    return task.promise;
  }

  return { save, replace: report => save(report, { replace: true }), load,
    getScope: () => scope, getSnapshot: () => snapshot,
    subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn); } };
}
