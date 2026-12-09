// Écrit version.json (numéro, date de construction, commit) dans un dossier publié.
// Usage : node prepare-version.mjs <application> <dossier> [<dossier>…]
// La date est celle de la construction : le paquet promu en production garde celle de la préproduction.
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
export const VERSIONS = 'architecture-v1/avereo-platform/data/versions.json';

function commit() {
  try {
    return execFileSync('git', ['rev-parse', '--short=7', 'HEAD'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch { return (process.env.GITHUB_SHA || '').slice(0, 7); }
}

export async function versionOf(application, now = new Date()) {
  const version = JSON.parse(await readFile(resolve(root, VERSIONS), 'utf8'))[application];
  if (!/^\d+\.\d+\.\d+$/.test(version || '')) throw new Error('Numéro de version absent ou invalide : ' + application);
  const date = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(now).replaceAll('-', '.');
  return { application, version, date, commit: commit(), libelle: `${date}-V${version}` };
}

export async function writeVersion(application, directories) {
  const data = await versionOf(application);
  for (const directory of directories) {
    await mkdir(resolve(root, directory), { recursive: true });
    await writeFile(resolve(root, directory, 'version.json'), JSON.stringify(data) + '\n');
  }
  return data;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [application, ...directories] = process.argv.slice(2);
  if (!application || !directories.length) throw new Error('Usage : prepare-version.mjs <application> <dossier>…');
  const data = await writeVersion(application, directories.map(directory => resolve(directory)));
  console.log(`Version ${application} : ${data.libelle} (${data.commit || 'commit inconnu'})`);
}
