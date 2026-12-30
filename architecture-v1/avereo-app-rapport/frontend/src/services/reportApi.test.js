import test from 'node:test';
import assert from 'node:assert/strict';
import { loadOnlineReport, saveOnlineReport, downloadOnlineReport, deleteOnlineReport } from './reportApi.js';

test('la suppression appelle DELETE sur ce seul dossier, avec le jeton et le signal d’annulation', async t => {
  const controller = new AbortController();
  let appel;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    appel = { url, ...options };
    return new Response(JSON.stringify({ ok: true, deleted: true }));
  });
  assert.equal(await deleteOnlineReport('a'.repeat(32), 'jeton-local-fictif', { signal: controller.signal }), true);
  assert.equal(appel.method, 'DELETE');
  assert.ok(appel.url.endsWith(`reports.php?id=${'a'.repeat(32)}`));
  assert.equal(appel.headers.Authorization, 'Bearer jeton-local-fictif');
  assert.equal(appel.credentials, 'same-origin');
  assert.equal(appel.signal, controller.signal);
  assert.equal(appel.body, undefined);
});
test('un identifiant invalide n’envoie aucune requête', async t => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => new Response('{}'));
  for (const id of ['', undefined, '../x', 'A'.repeat(32), 'a'.repeat(31), `${'a'.repeat(32)}&all=1`]) {
    await assert.rejects(deleteOnlineReport(id, ''), /invalide/);
  }
  assert.equal(fetchMock.mock.callCount(), 0);
});
test('un dossier déjà absent ou d’un autre compte n’est pas présenté comme supprimé', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ ok: true, deleted: false })));
  await assert.rejects(deleteOnlineReport('a'.repeat(32), ''), /rien n’a été supprimé/);
});
test('un refus du serveur garde son message et son code', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ ok: false, error: 'profile_action_refused', message: 'Cette action n’est pas autorisée par le profil de votre compte.' }), { status: 403 }));
  await assert.rejects(deleteOnlineReport('a'.repeat(32), ''), error => error.status === 403 && error.code === 'profile_action_refused' && /profil/.test(error.message));
});

test('sans réseau, une erreur lisible marquée « network » ; une annulation reste une annulation', async t => {
  t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('Failed to fetch'); });
  await assert.rejects(loadOnlineReport('a'.repeat(32), ''), error => error.code === 'network' && /Réseau indisponible/.test(error.message));
  t.mock.method(globalThis, 'fetch', async () => { throw new DOMException('Arrêt', 'AbortError'); });
  await assert.rejects(loadOnlineReport('a'.repeat(32), ''), error => error.name === 'AbortError');
});
test('la réouverture refuse une réponse contenant seulement les métadonnées', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ ok: true, report: { id: 'a'.repeat(32), payload: { updatedAt: '2026-11-13' } } })));
  await assert.rejects(loadOnlineReport('a'.repeat(32), ''), /dossier complet/);
});
test('la sauvegarde envoie tout le dossier, son identifiant explicite et le signal d’annulation', async t => {
  const report = { observations: [{ observations: 'Constat conservé', photos: [{ src: 'data:image/png;base64,AQID' }] }], signature: 'signature conservée' };
  const controller = new AbortController();
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.deepEqual(JSON.parse(options.body), { id: '', report });
    assert.equal(options.signal, controller.signal);
    assert.equal(options.credentials, 'same-origin');
    return new Response(JSON.stringify({ ok: true, report: { id: 'b'.repeat(32), content: { observations: 1, photos: 1 } } }));
  });
  assert.equal((await saveOnlineReport(report, '', '', { signal: controller.signal })).content.photos, 1);
});
test('une écriture non confirmée garde l’identifiant pour éviter une nouvelle ligne au prochain envoi', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ ok: false, error: 'report_write_unconfirmed', reportId: 'b'.repeat(32), message: 'Confirmation manquante' }), { status: 409 }));
  await assert.rejects(saveOnlineReport({ observations: [] }, ''), error => error.reportId === 'b'.repeat(32) && error.code === 'report_write_unconfirmed');
});
test('le téléchargement complet utilise une lecture authentifiée et conserve le fichier reçu', async t => {
  const raw = '{"observations":[],"compteur":9007199254740993}';
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))), b => b.toString(16).padStart(2, '0')).join('');
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.ok(url.includes('download=1'));
    assert.equal(options.headers.Authorization, 'Bearer jeton-local-fictif');
    assert.equal(options.credentials, 'same-origin');
    assert.equal(options.redirect, 'error');
    return new Response(raw, { headers: { 'Content-Disposition': 'attachment; filename="rapport.json"', 'X-Avereo-Payload-Sha256': hash } });
  });
  assert.equal(await (await downloadOnlineReport('a'.repeat(32), 'jeton-local-fictif')).blob.text(), raw);
});
