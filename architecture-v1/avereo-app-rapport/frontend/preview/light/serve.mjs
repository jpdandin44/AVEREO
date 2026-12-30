import { build, preview } from 'vite';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { rgaData } from './rgaData.mjs';
import { endpoint } from '../../src/building/sources.mjs';
import { accessFor } from './access.mjs';
import { fileURLToPath } from 'node:url';
import { AVEREO_LOGO } from '../../../../avereo-platform/shared/report-identity.js';

const accountMenu = await readFile(new URL('../../../../avereo-platform/shared/account-menu.js', import.meta.url));
const primary = Buffer.from(AVEREO_LOGO.split(',')[1], 'base64');

// The optional Club artwork stays outside Git and both dist directories.
const png = await readFile(new URL('../../.cache/logo-club.png', import.meta.url)).catch(() => null);
const hasClubMark = Boolean(png && createHash('sha256').update(png).digest('hex') ===
  'cde9b1af1861945d61df4fdb7ef9ef77825f3bf0da0bf2000d6a891781e601da');

// Build Rapport's normal entry once. Only the local adapter and approved static data are exposed.
const profile = process.argv[2] || (process.env.RAPPORT_LOCAL_CONNECT_CONFIG ? 'connect' : 'demo');
if (!['demo', 'slh', 'full', 'both', 'connect', 'connect-light'].includes(profile)) throw new Error('Profil local inconnu.');
if (process.env.RAPPORT_LOCAL_CONNECT_CONFIG && profile !== 'connect') throw new Error('Configuration CONNECT active.');
const config = {
  root: fileURLToPath(new URL('../../', import.meta.url)), configFile: false, publicDir: false,
  mode: 'rapport-local', appType: 'mpa', build: { outDir: profile === 'connect-light' ? 'preview/light/connect/dist' : 'preview/light/dist', emptyOutDir: true },
  define: { __CLUB_MARK_AVAILABLE__: JSON.stringify(hasClubMark) },
  plugins: [{ name: 'local-rapport', transformIndexHtml: { order: 'pre', handler(html) {
    return html.replace('<link rel="manifest" href="/manifest.webmanifest" />',
      '<meta name="referrer" content="no-referrer"><meta name="avereo-offline-appearance" content="local">');
  } } }],
};
await build(config);

async function start(id, port) {
  const access = await accessFor(id, port);
  const server = await preview({
    ...config,
    plugins: [{
      name: 'local-access',
      configurePreviewServer(server) {
        server.middlewares.use(access);
        server.middlewares.use(endpoint);
        server.middlewares.use(rgaData);
        server.middlewares.use((request, response, next) => {
          if (request.method !== 'GET') return next();
          const menu = request.url === '/account-menu.js';
          const asset = menu ? accountMenu : ['/light/avereo.png', '/assets/avereo-logo.png'].includes(request.url)
            ? primary : request.url === '/light/club.png' && hasClubMark ? png : null;
          if (!asset) return next();
          response.writeHead(200, {
            'Content-Type': menu ? 'text/javascript; charset=utf-8' : 'image/png',
            'Cache-Control': 'no-store', 'Cross-Origin-Resource-Policy': 'same-origin',
          }).end(asset);
        });
      },
    }],
    preview: { cors: false, host: '127.0.0.1', port, strictPort: true, headers: { 'Cache-Control': 'no-store' } },
  });
  server.printUrls();
}

await start(profile === 'demo' ? 'both' : profile, profile === 'connect-light' ? 5198 : 5196);
if (profile === 'demo') await start('slh', 5197);
