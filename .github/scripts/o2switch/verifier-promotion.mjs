// Production : retrouve le lancement de préproduction réussi sur le même commit, dont le paquet sera
// promu tel quel (sans reconstruction). Sortie : numéro du lancement (run_id) dans GITHUB_OUTPUT.
// Usage (GitHub Actions) : APPLICATION=rapport GH_TOKEN=… node verifier-promotion.mjs
import { appendFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export async function trouverPreproduction(repository, sha, application, token, request = fetch) {
  const environnement = `${application}-preprod`;
  async function lister(chemin) {
    const lignes = [];
    for (let page = 1; ; page++) {
      const separateur = chemin.includes('?') ? '&' : '?';
      const reponse = await request(`https://api.github.com/repos/${repository}/${chemin}${separateur}per_page=100&page=${page}`, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
        signal: AbortSignal.timeout(20000),
      });
      if (!reponse.ok) throw new Error(`Contrôle de préproduction impossible : HTTP ${reponse.status}`);
      const lot = await reponse.json();
      if (!Array.isArray(lot)) throw new Error('Réponse GitHub inattendue.');
      lignes.push(...lot);
      if (lot.length < 100) return lignes;
    }
  }
  const deploiements = await lister(`deployments?environment=${encodeURIComponent(environnement)}&sha=${encodeURIComponent(sha)}`);
  // Les déploiements sont listés du plus récent au plus ancien : le premier réussi est retenu.
  for (const deploiement of deploiements) {
    if (deploiement.sha !== sha || deploiement.environment !== environnement) continue;
    const statuts = await lister(`deployments/${deploiement.id}/statuses`);
    const reussi = statuts.find((statut) => statut.state === 'success');
    if (!reussi) continue;
    const lien = `${reussi.log_url ?? ''} ${reussi.target_url ?? ''}`;
    const trouve = lien.match(/\/actions\/runs\/(\d+)/);
    if (trouve) return trouve[1];
  }
  throw new Error(`Production refusée : ce même commit doit avoir été livré avec succès en préproduction (${environnement}).`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const runId = await trouverPreproduction(process.env.GITHUB_REPOSITORY, process.env.GITHUB_SHA,
      process.env.APPLICATION, process.env.GH_TOKEN);
    console.log(`Préproduction qualifiée : lancement ${runId}`);
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `run_id=${runId}\n`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
