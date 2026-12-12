// Consigne sur la branche suivi/recus les reçus d'un lancement de livraison, sans PR. Le cockpit y lit
// le dernier reçu de chaque application et de chaque cible ; l'historique des commits garde les autres.
//   node journal.mjs consigner <dossier-des-recus> <numéro-du-lancement>   (GitHub Actions)
// Le dépôt est public : seuls les six champs contrôlés par recu.mjs sont écrits.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BLOCS, controler } from './recu.mjs';

const DEPOT = 'jpdandin44/AVEREO';
export const BRANCHE = 'suivi/recus';
export const FICHIER = 'recus.json';

export function lireRecus(dossier, lancement) {
  if (!/^[0-9]{1,20}$/.test(lancement)) throw new Error('Numéro de lancement invalide.');
  const attendu = `https://github.com/${DEPOT}/actions/runs/${lancement}`;
  return readdirSync(dossier, { recursive: true, withFileTypes: true })
    .filter((entree) => entree.isFile() && entree.name === 'recu.json')
    .map((entree) => {
      const recu = controler(JSON.parse(readFileSync(join(entree.parentPath, entree.name), 'utf8')));
      // Un lancement ne consigne que ses propres livraisons.
      if (recu.lancement !== attendu) throw new Error('Reçu d’un autre lancement.');
      return recu;
    });
}

// Un reçu par bloc : le plus récent gagne, un lancement rejoué tardivement ne remplace rien.
export function ajouter(journal, recus) {
  const suite = { schema: 'avereo-journal-livraisons', version: 1, recus: { ...journal?.recus } };
  const ajoutes = [];
  for (const recu of [...recus].sort((a, b) => a.observedAt.localeCompare(b.observedAt))) {
    const bloc = BLOCS[`${recu.application}/${recu.cible}`];
    if (Date.parse(suite.recus[bloc]?.observedAt) >= Date.parse(recu.observedAt)) continue;
    suite.recus[bloc] = controler(recu);
    ajoutes.push(bloc);
  }
  return { journal: suite, ajoutes };
}

const git = (dossier, ...args) => execFileSync('git', ['-C', dossier, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

// Écrit et pousse la branche dans un dossier de travail séparé ; si un autre lancement a poussé
// entre-temps, repart de la branche à jour.
export function consigner(depot, recus, lancement, essais = 5) {
  if (!recus.length) return [];
  for (let essai = 1; ; essai++) {
    const parent = mkdtempSync(join(tmpdir(), 'journal-'));
    const dossier = join(parent, 'branche');
    try {
      let journal = null;
      if (git(depot, 'ls-remote', '--heads', 'origin', BRANCHE)) {
        git(depot, 'fetch', '--quiet', 'origin', BRANCHE);
        git(depot, 'worktree', 'add', '--quiet', '--detach', dossier, 'FETCH_HEAD');
        journal = JSON.parse(readFileSync(join(dossier, FICHIER), 'utf8'));
      } else {
        // Première consignation : branche sans lien avec main, qui ne contient que le journal.
        git(depot, 'worktree', 'add', '--quiet', '--detach', dossier, 'HEAD');
        git(dossier, 'switch', '--quiet', '--orphan', `journal-${lancement}-${essai}-${Date.now()}`);
      }
      const { journal: suite, ajoutes } = ajouter(journal, recus);
      if (!ajoutes.length) return [];
      writeFileSync(join(dossier, FICHIER), `${JSON.stringify(suite, null, 2)}\n`);
      git(dossier, 'add', FICHIER);
      git(dossier, '-c', 'user.name=github-actions[bot]', '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com',
        'commit', '--quiet', '-m', `chore(suivi): reçus du lancement ${lancement}`);
      try {
        git(dossier, 'push', '--quiet', 'origin', `HEAD:refs/heads/${BRANCHE}`);
        return ajoutes;
      } catch (error) {
        if (essai >= essais) throw error;
      }
    } finally {
      try { git(depot, 'worktree', 'remove', '--force', dossier); } catch { /* dossier jamais créé */ }
      rmSync(parent, { recursive: true, force: true });
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [mode, dossier, lancement] = process.argv.slice(2);
  try {
    if (mode !== 'consigner' || !dossier || !lancement) throw new Error('Usage : journal.mjs consigner <dossier-des-recus> <numéro-du-lancement>');
    const depot = resolve(fileURLToPath(new URL('../../../', import.meta.url)));
    const ajoutes = consigner(depot, lireRecus(dossier, lancement), lancement);
    console.log(ajoutes.length ? `Consigné sur ${BRANCHE} : ${ajoutes.join(', ')}.` : 'Aucun reçu nouveau à consigner.');
  } catch (error) {
    console.error(`::error::Livraison non consignée. ${error.message}`);
    process.exitCode = 1;
  }
}
