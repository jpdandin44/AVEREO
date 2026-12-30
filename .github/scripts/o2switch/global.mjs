// Contrôle des environnements pour les deux cibles et sélection du lot de la livraison globale.
//   node global.mjs verifier   (APPLICATION, CIBLE, GH_TOKEN, variables GitHub Actions)
//   node global.mjs preparer   (CHOIX=toJSON(inputs), GH_TOKEN, variables GitHub Actions)
//   node global.mjs bilan      (CHOIX=toJSON(inputs), BESOINS=toJSON(needs), RESULTATS=dossier de lot.sh)
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Ordre de publication, suivi par lot.sh. Passeport Immo précède Rapport.
export const ORDRE = ['connect', 'coupe', 'passeport-immo', 'rapport', 'thermo', 'drone', 'recherche', 'projet', 'vision', 'uni'];
const NOMS = { connect: 'CONNECT', coupe: 'Coupe', 'passeport-immo': 'Passeport Immo', rapport: 'Rapport',
  thermo: 'Thermo', drone: 'Drone', recherche: 'Recherche', projet: 'Projet', vision: 'AVEREO Vision', uni: 'AVEREO UNI' };

const LIBELLES = { preproduction: 'préproduction', production: 'production' };
const PHRASE = 'DEPLOYER LE LOT EN PRODUCTION';

const version = (versions, application) => versions[application === 'uni' ? 'saisie-unique' : application] ?? '?';

export function selectionner(choix) {
  // Les entrées d'un workflow ne portent pas de tiret : passeport_immo désigne passeport-immo.
  const coche = (entree) => String(choix[entree]) === 'true';
  const lot = ORDRE.filter((application) => coche('toutes') || coche(application.replace('-', '_')));
  if (!lot.length) throw new Error('Aucune application cochée : cocher au moins une application.');
  if (lot.includes('uni')) {
    if (!/^[a-f0-9]{64}$/.test(choix.uni_sha256 ?? '')) throw new Error('UNI exige une empreinte SHA-256 en minuscules.');
  } else if (choix.uni_sha256) throw new Error('Empreinte UNI fournie sans sélection de UNI.');
  return lot;
}

// Avant de construire : l'environnement existe, exige un relecteur, et quelqu'un d'autre que l'auteur
// du lancement peut approuver (sinon le lancement resterait bloqué). « lot » : approbation unique du
// lancement global.
export async function verifierEnvironnement(repository, acteur, application, token, request = fetch, cible = 'preproduction') {
  if (![...ORDRE, 'lot'].includes(application) || !['preproduction', 'production'].includes(cible)) throw new Error('Cible inconnue.');
  const nom = cible === 'preproduction' ? `${application}-preprod` : application === 'lot' ? 'lot-prod' : application;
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
    throw new Error(`Lancement par le compte d'approbation : personne ne pourrait approuver ${NOMS[application] ?? 'le lot'}.`);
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

export function bilan(lot, versions, besoins, etats, { sha, run, cible }) {
  const paquetsPrets = besoins.paquets?.result === 'success';
  const etat = (application) => {
    if (!lot.includes(application)) return 'non sélectionnée';
    if (etats[application] === 'livree') return 'livrée et contrôlée';
    if (etats[application]) return '**échec ou interruption** : vérifier le site';
    return paquetsPrets ? 'non commencée' : 'non publiée : tous les paquets n’étaient pas prêts';
  };
  const complet = besoins.publier?.result === 'success' && lot.every((application) => etats[application] === 'livree');
  const restantes = lot.filter((application) => etats[application] !== 'livree');
  return [
    `## Bilan de la livraison globale en ${LIBELLES[cible]}`,
    complet ? `Lot livré en entier. ${cible === 'production' ? 'Contrôles après livraison à faire sur la production.' : 'Recette à faire avant toute production.'}` : '**Lot incomplet : ne pas le considérer comme qualifié.**',
    '',
    `Commit : \`${sha}\``,
    '',
    ...(restantes.length ? [`À relancer après correction : ${restantes.map((a) => NOMS[a]).join(', ')}.`, ''] : []),
    '| Application | Version | Résultat |',
    '| --- | --- | --- |',
    ...ORDRE.map((a) => `| ${NOMS[a]} | ${lot.includes(a) ? version(versions, a) : '—'} | ${etat(a)} |`),
    '',
    ...(lot.includes('rapport') ? ['Rapport comprend Full, Light et RGA. Les droits restent indépendants.', ''] : []),
    `Retour arrière d’une application : son workflow « Deploy », cible ${LIBELLES[cible]}, \`retour_run_id=${run}\`.`,
    '',
  ].join('\n');
}

// La production se livre depuis main, avec une phrase unique pour tout le lot.
export function verifierCible({ cible, confirmation }, ref) {
  if (!Object.hasOwn(LIBELLES, cible)) throw new Error('Cible inconnue.');
  if (cible !== 'production') return;
  if (ref !== 'refs/heads/main') throw new Error('La production se livre uniquement depuis main.');
  if (confirmation !== PHRASE) throw new Error(`Confirmation attendue : ${PHRASE}`);
}

async function preparer(env) {
  const choix = JSON.parse(env.CHOIX);
  verifierCible(choix, env.GITHUB_REF);
  const lot = selectionner(choix);
  await verifierEnvironnement(env.GITHUB_REPOSITORY, env.GITHUB_ACTOR, 'lot', env.GH_TOKEN, fetch, choix.cible);
  appendFileSync(env.GITHUB_OUTPUT, `applications=${JSON.stringify(lot)}\n`);
  // Récapitulatif à relire avant l'unique approbation.
  const versions = lireVersions();
  const migrations = lot.filter((a) => ['connect', 'passeport-immo', 'vision'].includes(a)).map((a) => NOMS[a]);
  const texte = ['## Lot à approuver', `Cible : **${LIBELLES[choix.cible]}**, commit \`${env.GITHUB_SHA}\`. Une seule approbation engage tout le lot.`, '',
    ...lot.map((a) => `- ${NOMS[a]} ${version(versions, a)}`), '',
    ...(migrations.length ? [`Migrations de base **non exécutées** par le lot, à vérifier avant d’approuver : ${migrations.join(', ')}.`, ''] : [])].join('\n');
  console.log(texte);
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, texte);
}

function lireVersions() {
  const racine = resolve(fileURLToPath(import.meta.url), '../../../..');
  return JSON.parse(readFileSync(resolve(racine, 'architecture-v1/avereo-platform/data/versions.json'), 'utf8'));
}

function ecrireBilan(env) {
  const choix = JSON.parse(env.CHOIX);
  const lot = selectionner(choix);
  const etats = Object.fromEntries(lot.map((a) => [a, resolve(env.RESULTATS, `${a}.etat`)])
    .filter(([, fichier]) => existsSync(fichier)).map(([a, fichier]) => [a, readFileSync(fichier, 'utf8').trim()]));
  const texte = bilan(lot, lireVersions(), JSON.parse(env.BESOINS), etats,
    { sha: env.GITHUB_SHA, run: env.GITHUB_RUN_ID, cible: choix.cible });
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
