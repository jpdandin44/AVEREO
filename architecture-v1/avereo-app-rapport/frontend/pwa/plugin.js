// Plugin Vite maison (sans dépendance) : écrit dist/sw.js à partir de pwa/sw-modele.js,
// avec une version tirée des noms des assets et de l’adresse du menu du paquet.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { menuUrl } from '../../../../.github/scripts/menu-release.mjs';

export function serviceWorkerSource(nomsFichiers, modele = readFileSync(new URL('./sw-modele.js', import.meta.url), 'utf8'), menu = '/account-menu.js') {
  const fichiers = nomsFichiers.filter((nom) => nom.startsWith('assets/')).map((nom) => `/${nom}`).sort();
  const version = createHash('sha256').update([menu, ...fichiers].join('\n')).digest('hex').slice(0, 12);
  return modele.replace('__VERSION__', version).replace('__FICHIERS__', JSON.stringify(fichiers)).replace('__MENU__', menu);
}

export default function applicationInstallable() {
  return {
    name: 'rapport-application-installable',
    apply: 'build',
    generateBundle(_options, bundle) {
      const data = JSON.parse(readFileSync(new URL('../public/version.json', import.meta.url), 'utf8'));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: serviceWorkerSource(Object.keys(bundle), undefined, menuUrl(data)) });
    },
  };
}
