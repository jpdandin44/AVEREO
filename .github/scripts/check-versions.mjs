// Refuse une PR qui modifie une application sans augmenter son numéro de version.
// Usage : node check-versions.mjs <commit-de-base>
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { VERSIONS } from './prepare-version.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
// Documentation, tests et fichiers de suivi : rien de tout cela n'est publié.
const NOT_SHIPPED = /\.md$|\/(docs|tests?|__tests__)\/|\.test\.[cm]?[jt]sx?$|\/test_[^/]*\.py$|^architecture-v1\/avereo-app-[^/]+\/data\/(?!rga\/)|-observation\.json$/i;

export function modifiedApplications(files, applications) {
  const modified = new Set();
  for (const file of files) {
    if (NOT_SHIPPED.test(file)) continue;
    // Le code partagé est embarqué dans toutes les applications.
    if (file.startsWith('architecture-v1/avereo-platform/shared/')) return [...applications];
    const name = /^architecture-v1\/avereo-app-([a-z-]+)\//.exec(file)?.[1];
    if (name && applications.includes(name)) modified.add(name);
  }
  return applications.filter(name => modified.has(name));
}

export function isGreater(next, previous) {
  const left = next.split('.').map(Number), right = previous.split('.').map(Number);
  for (let i = 0; i < 3; i++) if (left[i] !== right[i]) return left[i] > right[i];
  return false;
}

// Remise à 1.0.0 décidée le 21/12/2026 : seule baisse admise, une fois, si la PR ajoute ce fichier.
export const REINITIALISATION = 'architecture-v1/avereo-platform/data/versions-reinitialisation.json';

// reset : contenu du fichier ajouté par la PR, ou 'modifie' si une PR touche un fichier déjà fusionné.
export function problems(files, current, base, reset = null) {
  const list = Object.entries(current).filter(([, version]) => !/^\d+\.\d+\.\d+$/.test(version))
    .map(([name, version]) => `${name} : numéro invalide « ${version} » (attendu x.y.z)`);
  if (list.length || !base) return list;
  if (reset === 'modifie') return [`${REINITIALISATION} : déjà fusionné, ne plus le modifier`];
  if (reset) {
    // Les anciens numéros doivent être exactement ceux de la base, et tous passer à 1.0.0.
    if (!/^\d{4}-\d{2}-\d{2}$/.test(reset.date || '') || !reset.avant || JSON.stringify(Object.entries(reset.avant).sort()) !== JSON.stringify(Object.entries(base).sort())) {
      return [`${REINITIALISATION} : date ou anciens numéros différents de la base`];
    }
    return Object.keys(base).filter(name => current[name] !== '1.0.0').map(name => `${name} : la remise à zéro demande 1.0.0 (actuel ${current[name] ?? 'supprimé'})`);
  }
  for (const name of Object.keys(base)) {
    if (!current[name]) list.push(`${name} : numéro supprimé`);
    else if (isGreater(base[name], current[name])) list.push(`${name} : numéro en baisse (${base[name]} → ${current[name]})`);
  }
  for (const name of modifiedApplications(files, Object.keys(current))) {
    if (base[name] && !isGreater(current[name], base[name])) {
      list.push(`${name} : application modifiée, augmenter son numéro (actuel ${base[name]}) dans ${VERSIONS}`);
    }
  }
  return list;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const ref = process.argv[2];
  if (!ref) throw new Error('Usage : check-versions.mjs <commit-de-base>');
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const files = git('diff', '--name-only', ref, 'HEAD').split('\n').filter(Boolean);
  // La base d'avant le versionnage n'a pas encore le fichier.
  const base = git('ls-tree', '--name-only', ref, VERSIONS).trim() ? JSON.parse(git('show', `${ref}:${VERSIONS}`)) : null;
  const inBase = git('ls-tree', '--name-only', ref, REINITIALISATION).trim() !== '';
  const reset = !files.includes(REINITIALISATION) ? null : inBase ? 'modifie' : JSON.parse(await readFile(resolve(root, REINITIALISATION), 'utf8'));
  const list = problems(files, JSON.parse(await readFile(resolve(root, VERSIONS), 'utf8')), base, reset);
  if (list.length) {
    console.error('Numéros de version à corriger :\n- ' + list.join('\n- '));
    process.exitCode = 1;
  } else console.log(base ? 'Numéros de version cohérents.' : 'Numéros de version créés par ce changement.');
}
