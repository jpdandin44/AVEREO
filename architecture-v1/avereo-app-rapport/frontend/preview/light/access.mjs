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

export async function accessFor(profile, port) {
  const demo = profile === 'connect' ? null : await resolveModes(profile);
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
    if (!modes) {
      if (!cookie || cookie.length > 4096) return reply(403, {});
      try { modes = await resolveModes('connect', cookie); } catch { return reply(403, {}); }
    }
    if (status) return reply(200, modes);
    // Local map fixtures do not authorize a CONNECT session to use the RGA application.
    if (overlay) return reply(200, { authorized: modes.demo === true });
    if (!building && !modes.demo) return reply(403, {});
    next();
  };
}
