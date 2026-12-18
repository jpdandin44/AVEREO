import { defineConfig } from "vite";
import { readFileSync } from "node:fs";
import { menuUrl, stampMenu } from "../../../.github/scripts/menu-release.mjs";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { OPTIONS_PWA } from "./pwa.config.js";
import { boucleLocaleSeulement } from "./vite-plugins/boucle-locale.js";

// En développement, l'API PHP locale (local/vision-local.ps1 up) est jointe par le même site : /api/… et /connect/…
const API_LOCALE = "http://127.0.0.1:8110";

// Workbox doit voir la page définitive et précacher exactement le script qu'elle demande.
const version = () => JSON.parse(readFileSync(new URL("./public/version.json", import.meta.url), "utf8"));
const menu = {
  name: "avereo-menu-version",
  apply: "build",
  transformIndexHtml: html => stampMenu(html, version()),
};
const pwa = {
  ...OPTIONS_PWA,
  workbox: {
    ...OPTIONS_PWA.workbox,
    manifestTransforms: [async entries => ({
      manifest: entries.map(entry => entry.url === "account-menu.js"
        ? { ...entry, url: menuUrl(version()).slice(1) } : entry),
      warnings: [],
    })],
  },
};

export default defineConfig({
  // Vision est publiée à la racine ; conserver /account-menu.js dans le livrable.
  base: "/",
  // Application installable et service worker (R09, fin de R04) : voir pwa.config.js.
  plugins: [react(), boucleLocaleSeulement(), menu, VitePWA(pwa)],
  server: {
    proxy: {
      "/api": { target: API_LOCALE, changeOrigin: true },
      "/connect": { target: API_LOCALE, changeOrigin: true },
    },
  },
});
