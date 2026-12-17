// Livraison AVEREO Global (préproduction) : choix du lot, contrôle des environnements avant toute
// construction, et bilan. La publication reste dans _livraison-o2switch.yml.
//   node global.mjs preparer   (CHOIX=toJSON(inputs), GH_TOKEN, variables GitHub Actions)
//   node global.mjs bilan      (CHOIX=toJSON(inputs), RESULTATS=toJSON(needs))
import { appendFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Ordre de publication, repris par les « needs » de deploy-global-o2switch.yml (vérifié par les
// tests). Passeport Immo précède Rapport.
export const ORDRE = ['connect', 'coupe', 'passeport-immo', 'rapport', 'thermo', 'drone', 'recherche', 'projet', 'vision', 'uni'];
const NOMS = { connect: 'CONNECT', coupe: 'Coupe', 'passeport-immo': 'Passeport Immo', rapport: 'Rapport',
  thermo: 'Thermo', drone: 'Drone', recherche: 'Recherche', projet: 'Projet', vision: 'AVEREO Vision', uni: 'AVEREO UNI' };

export function selectionner(choix) {
  // Les entrées d'un workflow ne portent pas de tiret : passeport_immo désigne passeport-immo.
  const lot = ORDRE.filter((application) => String(choix[application.replace('-', '_')]) === 'true');
  if (!lot.length) throw new Error('Aucune application cochée : cocher au moins une application.');
  if (lot.includes('uni')) {
    if (!/^[a-f0-9]{64}$/.test(choix.uni_sha256 ?? '')) throw new Error('UNI exige une empreinte SHA-256 en minuscules.');
  } else if (choix.uni_sha256) throw new Error('Empreinte UNI fournie sans sélection de UNI.');
  return lot;
}

// Avant de construire : l'environnement existe, exige un relecteur, et quelqu'un d'autre que l'auteur
// du lancement peut approuver (sinon le lancement resterait bloqué).
export async function verifierEnvironnement(repository, acteur, application, token, request = fetch) {
  const nom = `${application}-preprod`;
  const reponse = await request(`https://api.github.com/repos/${repository}/environments/${nom}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
    signal: AbortSignal.timeout(20000),
  });
  if (!reponse.ok) throw new Error(`Environnement GitHub « ${nom} » absent ou illisible (HTTP ${reponse.status}).`);
  const regle = (await reponse.json()).protection_rules?.find((r) => r.type === 'required_reviewers');
  if (!regle?.reviewers?.length) throw new Error(`Environnement GitHub « ${nom} » sans relecteur obligatoire : l'ajouter avant de livrer.`);
  if (regle.prevent_self_review && regle.reviewers.every((r) => r.reviewer?.login === acteur)) {
    throw new Error(`Lancement par le compte d'approbation (${acteur}) : personne ne pourrait approuver ${NOMS[application]}. Relancer avec l'autre compte.`);
  }
}

export function bilan(lot, versions, besoins, { sha, run }) {
  const paquetsPrets = besoins.paquets?.result === 'success';
  const etat = (application) => {
    if (!lot.includes(application)) return 'non sélectionnée';
    const resultat = besoins[`publier-${application}`]?.result;
    if (resultat === 'success') return 'livrée et contrôlée';
    if (resultat === 'failure') return '**échec ou approbation refusée** : vérifier le site';
    if (resultat === 'cancelled') return '**interrompue** : vérifier le site';
    return paquetsPrets ? 'non commencée' : 'non publiée : tous les paquets n’étaient pas prêts';
  };
  const complet = lot.every((application) => besoins[`publier-${application}`]?.result === 'success');
  return [
    '## Bilan de la livraison globale en préproduction',
    complet ? 'Lot livré en entier. Recette à faire avant toute production.' : '**Lot incomplet : ne pas le considérer comme qualifié.**',
    '',
    `Commit : \`${sha}\``,
    '',
    '| Application | Version | Résultat |',
    '| --- | --- | --- |',
    ...ORDRE.map((a) => `| ${NOMS[a]} | ${lot.includes(a) ? versions[a === 'uni' ? 'saisie-unique' : a] ?? '?' : '—'} | ${etat(a)} |`),
    '',
    ...(lot.includes('rapport') ? ['Rapport comprend Full, Light et RGA. Les droits restent indépendants.', ''] : []),
    `Retour arrière d’une application : son workflow « Deploy », cible préproduction, \`retour_run_id=${run}\`.`,
    '',
  ].join('\n');
}

async function preparer(env) {
  const lot = selectionner(JSON.parse(env.CHOIX));
  for (const application of lot) {
    await verifierEnvironnement(env.GITHUB_REPOSITORY, env.GITHUB_ACTOR, application, env.GH_TOKEN);
  }
  appendFileSync(env.GITHUB_OUTPUT, `applications=${JSON.stringify(lot)}\n`);
  console.log(`Lot : ${lot.map((a) => NOMS[a]).join(', ')}.`);
}

function ecrireBilan(env) {
  const racine = resolve(fileURLToPath(import.meta.url), '../../../..');
  const versions = JSON.parse(readFileSync(resolve(racine, 'architecture-v1/avereo-platform/data/versions.json'), 'utf8'));
  const texte = bilan(selectionner(JSON.parse(env.CHOIX)), versions, JSON.parse(env.RESULTATS),
    { sha: env.GITHUB_SHA, run: env.GITHUB_RUN_ID });
  console.log(texte);
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, texte);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    if (process.argv[2] === 'preparer') await preparer(process.env);
    else if (process.argv[2] === 'bilan') ecrireBilan(process.env);
    else throw new Error('Usage : global.mjs preparer | bilan');
  } catch (error) {
    console.error(`${process.env.GITHUB_ACTIONS ? '::error::' : ''}${error.message}`);
    process.exitCode = 1;
  }
}
