import test from 'node:test';
import assert from 'node:assert/strict';
import { rgaData } from '../preview/light/rgaData.mjs';

const headers = { host: '127.0.0.1:5196', 'sec-fetch-site': 'same-origin', 'sec-fetch-dest': 'script' };

async function request(url, overrides = {}) {
  const req = { url, method: 'GET', socket: { remoteAddress: '127.0.0.1' }, headers, ...overrides };
  const result = {};
  await rgaData(req, {
    writeHead(status, responseHeaders) {
      result.status = status;
      result.headers = responseHeaders;
      return this;
    },
    end(body) { result.body = body; },
  }, () => { result.next = true; });
  return result;
}

test('Light reprend les seules données de dessin de Full vérifiées par empreinte', async () => {
  for (const file of ['meta', 'coarse', 'fine_13', 'fine_31', 'fine_2A']) {
    const { status, headers, body } = await request('/rga/data/' + file + '.js');
    assert.equal(status, 200, file);
    assert.ok(body.length > 0);
    assert.equal(headers['Cross-Origin-Resource-Policy'], 'same-origin');
    assert.equal(headers['Cache-Control'], 'no-store');
    assert.match(headers['Content-Type'], /^text\/javascript/);
  }
});

test('Les scripts de contours restent limités à la page locale', async () => {
  for (const options of [{ method: 'POST' }, { socket: { remoteAddress: '192.0.2.1' } }, { headers: {} },
    { headers: { ...headers, host: 'example.org' } }, { headers: { ...headers, 'sec-fetch-site': 'cross-site' } },
    { headers: { ...headers, 'sec-fetch-dest': 'document' } }]) {
    const result = await request('/rga/data/meta.js', options);
    assert.equal(result.status, 404);
    assert.equal(result.body, undefined);
  }
});

test('Aucune carte autonome, route de session ou ressource absente du manifeste', async () => {
  for (const path of ['/', '/access.php', '/carte.php', '/data/fine_75.js', '/data/fine_99.js',
    '/data/../carte.html', '/data/meta.js?autre', '/data/..%2fprovenance.json', '/data/meta.js/extra']) {
    const result = await request('/rga' + path);
    assert.equal(result.status, 404, path);
    assert.equal(result.body, undefined);
  }
  assert.deepEqual(await request('/api/building'), { next: true });
});
