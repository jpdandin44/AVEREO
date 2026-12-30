import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

// Local display data only. No PHP, session, standalone map or arbitrary file serving.
const source = new URL('../../../data/rga/interactive/', import.meta.url);
const contourPath = /^\/rga\/(data\/(?:meta|coarse|fine_(?:[0-9]{2}|2[AB]))\.js)$/;

export async function rgaData(req, res, next) {
  if (!req.url.startsWith('/rga/')) return next();
  const file = contourPath.exec(req.url)?.[1];
  if (!file || req.method !== 'GET' || req.socket.remoteAddress !== '127.0.0.1'
    || !['127.0.0.1:5196','127.0.0.1:5197','127.0.0.1:5198'].includes(req.headers.host) || req.headers['sec-fetch-site'] !== 'same-origin'
    || req.headers['sec-fetch-dest'] !== 'script') {
    res.writeHead(404).end();
    return;
  }
  try {
    const manifest = JSON.parse(await readFile(new URL('provenance.json', source), 'utf8'));
    const entry = manifest.sourceFiles.find(item => item.file === file);
    if (!entry) {
      res.writeHead(404).end();
      return;
    }
    const bytes = await readFile(new URL(entry.file, source));
    if (createHash('sha256').update(bytes).digest('hex') !== entry.sha256) throw new Error();
    res.writeHead(200, {
      'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store',
      'Cross-Origin-Resource-Policy': 'same-origin', 'X-Content-Type-Options': 'nosniff',
    }).end(bytes);
  } catch {
    res.writeHead(503).end();
  }
}
