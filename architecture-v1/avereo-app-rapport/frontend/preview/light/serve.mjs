import { build, preview } from 'vite';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { rgaData } from './rgaData.mjs';
import { endpoint } from './sources.mjs';
import { fileURLToPath } from 'node:url';
import { AVEREO_LOGO } from '../../../../avereo-platform/shared/report-identity.js';

const primary = Buffer.from(AVEREO_LOGO.split(',')[1], 'base64');

// The optional Club artwork stays outside Git and both dist directories.
const png = await readFile(new URL('../../.cache/logo-club.png', import.meta.url)).catch(() => null);
const hasClubMark = Boolean(png && createHash('sha256').update(png).digest('hex') ===
  'cde9b1af1861945d61df4fdb7ef9ef77825f3bf0da0bf2000d6a891781e601da');

// No Full index, service worker, PHP files, public directory or CONNECT gateway.
const config = {
  root: fileURLToPath(new URL('.', import.meta.url)), configFile: false, publicDir: false,
  appType: 'mpa', build: { outDir: 'dist' },
  define: { __CLUB_MARK_AVAILABLE__: JSON.stringify(hasClubMark) },
  plugins: [{ name: 'local-address', configurePreviewServer(server) {
    server.middlewares.use(endpoint);
    server.middlewares.use(rgaData);
    server.middlewares.use((request, response, next) => {
      if (request.method !== 'GET') return next();
      const logo = request.url === '/light/avereo.png' ? primary
        : request.url === '/light/club.png' && hasClubMark ? png : null;
      if (!logo) return next();
      response.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'no-store', 'Cross-Origin-Resource-Policy': 'same-origin' });
      response.end(logo);
    });
  } }],
  preview: { cors: false, host: '127.0.0.1', port: 5196, strictPort: true, headers: { 'Cache-Control': 'no-store' } },
};
await build(config);
const server = await preview(config);
server.printUrls();
