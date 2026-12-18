// Contrôle des environnements pour les deux cibles et sélection du lot de préproduction.
//   node global.mjs verifier   (APPLICATION, CIBLE, GH_TOKEN, variables GitHub Actions)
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
export async function verifierEnvironnement(repository, acteur, application, token, request = fetch, cible = 'preproduction') {
  if (!ORDRE.includes(application) || !['preproduction', 'production'].includes(cible)) throw new Error('Cible inconnue.');
  const nom = cible === 'production' ? application : `${application}-preprod`;
  async function lire(suite = '') {
    const reponse = await request(`https://api.github.com/repos/${repository}/environments/${nom}${suite}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(20000),
    });
    if (!reponse.ok) throw new Error(`Environnement GitHub « ${nom} » absent ou illisible (HTTP ${reponse.status}).`);
    return reponse.json();
  }
  const env = await lire();
  const regle = env.protection_rules?.find((r) => r.type === 'required_reviewers');
  if (!regle?.reviewers?.length) throw new Error(`Environnement GitHub « ${nom} » sans relecteur obligatoire.`);
  if (regle.prevent_self_review !== true || env.can_admins_bypass !== false) {
    throw new Error(`${nom} : interdire l’auto-approbation et le contournement administrateur.`);
  }
  if (!regle.reviewers.some((r) => r.type === 'User' && r.reviewer?.login && r.reviewer.login !== acteur)) {
    throw new Error(`Lancement par le compte d'approbation : personne ne pourrait approuver ${NOMS[application]}.`);
  }
  if (cible === 'production') {
    const politique = env.deployment_branch_policy;
    const branches = await lire('/deployment-branch-policies');
    const [seule] = branches.branch_policies ?? [];
    if (politique?.custom_branch_policies !== true || politique.protected_branches !== false
        || branches.total_count !== 1 || branches.branch_policies?.length !== 1
        || seule?.type !== 'branch' || seule.name !== 'main') {
      throw new Error(`${nom} : seule la branche main doit être autorisée.`);
    }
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
    if (process.argv[2] === 'verifier') {
      const env = process.env;
      await verifierEnvironnement(env.GITHUB_REPOSITORY, env.GITHUB_ACTOR, env.APPLICATION, env.GH_TOKEN, fetch, env.CIBLE);
    } else if (process.argv[2] === 'preparer') await preparer(process.env);
    else if (process.argv[2] === 'bilan') ecrireBilan(process.env);
    else throw new Error('Usage : global.mjs verifier | preparer | bilan');
  } catch (error) {
    console.error(`${process.env.GITHUB_ACTIONS ? '::error::' : ''}${error.message}`);
    process.exitCode = 1;
  }
}
