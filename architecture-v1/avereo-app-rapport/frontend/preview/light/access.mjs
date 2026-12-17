import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./resolve.php', import.meta.url));

export function resolveModes(profile, cookie = '') {
  return new Promise((resolve, reject) => {
    const child = execFile('php', [script, profile], { timeout: 4000, windowsHide: true, maxBuffer: 4096 },
      (error, output) => {
        if (!error) {
          try {
            const modes = JSON.parse(output);
            if (modes.light === true || modes.full === true) return resolve(modes);
          } catch { /* Deny malformed responses. */ }
        }
        reject(new Error('Accès à Rapport refusé.'));
      });
    child.stdin.on('error', () => {});
    child.stdin.end(cookie);
  });
}

// The local CONNECT reviewer checks the signed Light session and the active grant on each call.
async function reviewAccess(request) {
  const cookies = (request.headers.cookie || '').split(/;\s*/).filter(value =>
    /^(?:profiles_fixture_actor=[12]|AVEREO_RAPPORT_LIGHT_LOCAL=[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.test(value));
  const response = await fetch('http://127.0.0.1:5202/fixture/light-access', {
    headers: { Cookie: cookies.join('; ') }, signal: AbortSignal.timeout(4000), redirect: 'error',
  });
  const result = response.ok && await response.json();
  if (result.application !== 'rapport-light' || !/^[a-f0-9]{64}$/.test(result.session)) throw new Error();
  return { session: result.session, light: true, full: false, review: true };
}

export async function accessFor(profile, port) {
  const demo = ['connect', 'connect-light'].includes(profile) ? null : await resolveModes(profile);
  const host = '127.0.0.1:' + port;
  return async (req, res, next) => {
    const reply = (code, data) => res.writeHead(code, {
      'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Cross-Origin-Resource-Policy': 'same-origin',
    }).end(JSON.stringify(data));
    if (req.socket.remoteAddress !== '127.0.0.1' || req.headers.host !== host ||
        (req.headers.origin && req.headers.origin !== 'http://' + host)) return reply(403, {});
    if (!req.url.startsWith('/api/') && !req.url.startsWith('/rga/')) return next();
    const status = req.url === '/api/rapport-modes' && req.method === 'GET';
    const building = req.url === '/api/building' && req.method === 'POST';
    const overlay = req.url === '/rga/access.php' && req.method === 'GET';
    if (!status && !building && !overlay && !req.url.startsWith('/rga/data/')) return reply(404, {});
    const cookie = req.headers.cookie?.match(/(?:^|; *)AVEREO_RAPPORT_GATE_LOCAL=([^;]+)/)?.[1];
    let modes = demo;
    if (profile === 'connect-light') {
      try { modes = await reviewAccess(req); } catch { return reply(403, {}); }
    } else if (!modes) {
      if (!cookie || cookie.length > 4096) return reply(403, {});
      try { modes = await resolveModes('connect', cookie); } catch { return reply(403, {}); }
    }
    if (status) return reply(200, modes);
    // Local map fixtures do not authorize a CONNECT session to use the RGA application.
    const localContours = modes.demo === true || modes.review === true;
    if (overlay) return reply(200, { authorized: localContours });
    if (!building && !localContours) return reply(403, {});
    next();
  };
}
