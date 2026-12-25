// Production : retrouve le lancement du paquet ou du reçu privé UNI à promouvoir (sans
// reconstruction), sur le même commit ou sur un commit antérieur après lequel seuls les suivis de
// livraison ont changé. La campagne de recevabilité doit avoir validé cette préproduction.
// Sorties dans GITHUB_OUTPUT : run_id et source_sha (commit du paquet).
// Usage (GitHub Actions) : APPLICATION=rapport GH_TOKEN=… node verifier-promotion.mjs
import { appendFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// Suivis de livraison, absents de tout paquet publié : leur changement ne remet pas en cause la
// préproduction. Toute autre différence, changelog compris, impose de la relivrer.
const TOLERES = [
  /^architecture-v1\/avereo-platform\/data\/suivi-livraisons\.json$/,
  /^architecture-v1\/avereo-platform\/docs\/livraisons-[^/]+\.md$/,
];
const COMMITS_EXAMINES = 10;
// L'API de comparaison de GitHub ne liste pas plus de 300 fichiers.
const LIMITE_FICHIERS = 300;

export async function trouverPreproduction(repository, sha, application, token, request = fetch) {
  const environnement = `${application}-preprod`;
  // Livraison individuelle, ou lot de la livraison globale (une seule approbation pour plusieurs sites).
  const environnements = [environnement, 'lot-preprod'];
  const appeler = (chemin) => request(`https://api.github.com/repos/${repository}/${chemin}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
    signal: AbortSignal.timeout(20000),
  });
  async function lire(reponse) {
    if (!reponse.ok) throw new Error(`Contrôle de préproduction impossible : HTTP ${reponse.status}`);
    return reponse.json();
  }
  async function liste(chemin) {
    const lot = await lire(await appeler(chemin));
    if (!Array.isArray(lot)) throw new Error('Réponse GitHub inattendue.');
    return lot;
  }
  async function lister(chemin) {
    const lignes = [];
    for (let page = 1; ; page++) {
      const separateur = chemin.includes('?') ? '&' : '?';
      const lot = await liste(`${chemin}${separateur}per_page=100&page=${page}`);
      lignes.push(...lot);
      if (lot.length < 100) return lignes;
    }
  }
  const deploiements = async (lire, suite) => (await Promise.all(environnements.map(
    (nom) => lire(`deployments?environment=${encodeURIComponent(nom)}&${suite}`)))).flat()
    .filter((deploiement) => environnements.includes(deploiement.environment))
    .sort((a, b) => b.id - a.id);
  // Lot : il a pu s'arrêter après avoir livré cette application. Seul son reçu, rédigé après les
  // contrôles publics, la qualifie.
  async function lotReussi(deploiement) {
    const statuts = await lister(`deployments/${deploiement.id}/statuses`);
    const runId = statuts.map((s) => `${s.log_url ?? ''} ${s.target_url ?? ''}`.match(/\/actions\/runs\/(\d+)/)?.[1]).find(Boolean);
    if (!runId) return null;
    const reponse = await appeler(`actions/runs/${runId}`);
    if (reponse.status === 404) return null; // lancement supprimé
    const lancement = await lire(reponse);
    if (lancement.path !== '.github/workflows/deploy-global-o2switch.yml' || lancement.event !== 'workflow_dispatch'
        || lancement.head_repository?.full_name !== repository || lancement.head_sha !== deploiement.sha) return null;
    const recu = `recu-${application}-preproduction`;
    const { artifacts } = await lire(await appeler(`actions/runs/${runId}/artifacts?name=${recu}`));
    return artifacts?.some((a) => a.name === recu && !a.expired) ? runId : null;
  }
  async function lancementReussi(deploiement) {
    if (deploiement.environment === 'lot-preprod') return lotReussi(deploiement);
    const statuts = await lister(`deployments/${deploiement.id}/statuses`);
    const reussi = statuts.find((statut) => statut.state === 'success');
    const lien = `${reussi?.log_url ?? ''} ${reussi?.target_url ?? ''}`;
    return lien.match(/\/actions\/runs\/(\d+)/)?.[1] ?? null;
  }

  // Du plus récent au plus ancien : le premier réussi est retenu.
  for (const deploiement of await deploiements(lister, `sha=${encodeURIComponent(sha)}`)) {
    if (deploiement.sha !== sha) continue;
    const runId = await lancementReussi(deploiement);
    if (!runId) continue;
    if (application === 'uni') {
      // Un succès de job isolé ne suffit pas à qualifier un lot incomplet.
      const lancement = await lire(await appeler(`actions/runs/${runId}`));
      if (String(lancement.id) !== runId || lancement.head_sha !== sha
          || lancement.head_repository?.full_name !== repository
          || lancement.event !== 'workflow_dispatch' || lancement.conclusion !== 'success'
          || !['.github/workflows/deploy-uni-o2switch.yml', '.github/workflows/deploy-global-o2switch.yml'].includes(lancement.path)) {
        throw new Error('Lancement de préproduction UNI non qualifié.');
      }
    }
    return { runId, sha };
  }

  if (application === 'uni') throw new Error('UNI exige une préproduction réussie sur ce commit exact.');
  // Vision exige historiquement une préproduction au même commit, suivis compris.
  if (application === 'vision') throw new Error('Vision exige une préproduction réussie sur ce commit exact.');
  const examines = new Set([sha]);
  let motif = '';
  for (const deploiement of await deploiements(liste, 'per_page=100')) {
    if (examines.size > COMMITS_EXAMINES) break;
    if (examines.has(deploiement.sha)) continue;
    const runId = await lancementReussi(deploiement);
    if (!runId) continue;
    examines.add(deploiement.sha);
    const reponse = await appeler(`compare/${deploiement.sha}...${sha}`);
    if (reponse.status === 404) continue; // commit disparu (branche réécrite)
    const ecart = await lire(reponse);
    // « ahead » : le commit livré en préproduction est un ancêtre de celui à mettre en production.
    if (ecart.status !== 'ahead' || !Array.isArray(ecart.files)) continue;
    const autres = ecart.files.flatMap((f) => [f.filename, f.previous_filename].filter(Boolean))
      .filter((nom) => !TOLERES.some((motifTolere) => motifTolere.test(nom)));
    if (!autres.length && ecart.files.length < LIMITE_FICHIERS) return { runId, sha: deploiement.sha };
    motif ||= ` Depuis la préproduction du commit ${deploiement.sha.slice(0, 7)}, ${autres.length
      ? `ces fichiers ont changé : ${autres.slice(0, 5).join(', ')}${autres.length > 5 ? ` (et ${autres.length - 5} autres)` : ''}.`
      : 'trop de fichiers ont changé pour être vérifiés.'}`;
  }
  throw new Error(`Production refusée : ce commit doit avoir été livré avec succès en préproduction (${environnement}), ou n'en différer que par les suivis de livraison.${motif}`);
}

const CAMPAGNE = '.github/workflows/recevabilite-preprod.yml';

// PROVISOIRE (25/12/2026) : la campagne ne bloque pas la production tant qu'elle tourne sur les machines
// de GitHub, que l'hébergeur bride. Repasser à true à la bascule sur le VPS (docs/recevabilite-preproduction.md),
// en retirant aussi « continue-on-error » de la tâche Recevabilité de deploy-global-o2switch.yml.
export const RECEVABILITE_BLOQUANTE = false;

/** Production refusée tant qu'une campagne de recevabilité réussie n'a pas validé la préproduction retenue :
 *  celle du lot lui-même, ou une campagne lancée seule sur le même commit, après la livraison. */
export async function verifierRecevabilite(repository, runId, sha, token, request = fetch) {
  const lire = async (chemin) => {
    const reponse = await request(`https://api.github.com/repos/${repository}/${chemin}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(20000),
    });
    if (!reponse.ok) throw new Error(`Contrôle de recevabilité impossible : HTTP ${reponse.status}`);
    return reponse.json();
  };
  const livraison = await lire(`actions/runs/${runId}`);
  if (livraison.path === '.github/workflows/deploy-global-o2switch.yml') {
    const { jobs = [] } = await lire(`actions/runs/${runId}/jobs?per_page=100`);
    if (jobs.some((job) => job.name.startsWith('Recevabilité') && job.conclusion === 'success')) return;
  }
  const { workflow_runs: campagnes = [] } = await lire(
    `actions/workflows/${CAMPAGNE.split('/').pop()}/runs?head_sha=${encodeURIComponent(sha)}&status=success&per_page=100`);
  const valide = campagnes.some((c) => c.path === CAMPAGNE && c.head_sha === sha && c.conclusion === 'success'
    && c.head_repository?.full_name === repository && !/calibration/i.test(c.display_title ?? '')
    && Date.parse(c.created_at) >= Date.parse(livraison.created_at));
  if (!valide) {
    throw new Error(`Production refusée : aucune campagne de recevabilité réussie après la préproduction du commit ${sha.slice(0, 7)} (lancement ${runId}). Relancer la préproduction par lot, ou la campagne « Recevabilité de la préproduction » sur ce commit.`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const { runId, sha } = await trouverPreproduction(process.env.GITHUB_REPOSITORY, process.env.GITHUB_SHA,
      process.env.APPLICATION, process.env.GH_TOKEN);
    try {
      await verifierRecevabilite(process.env.GITHUB_REPOSITORY, runId, sha, process.env.GH_TOKEN);
      console.log(`Préproduction qualifiée et recevable : lancement ${runId}, commit ${sha}`);
    } catch (erreur) {
      if (RECEVABILITE_BLOQUANTE) throw erreur;
      console.log(`::warning title=Recevabilité non bloquante::${erreur.message} La production repose sur la recette manuelle.`);
      console.log(`Préproduction qualifiée sans campagne réussie : lancement ${runId}, commit ${sha}`);
    }
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `run_id=${runId}\nsource_sha=${sha}\n`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
