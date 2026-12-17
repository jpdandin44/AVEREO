import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import applicationInstallable from './pwa/plugin.js';

export default defineConfig({
  build: { rollupOptions: { input: ['index.html', 'light.html'] } },
  define: { __CLUB_MARK_AVAILABLE__: 'false' },
  plugins: [react(), applicationInstallable()],
});
