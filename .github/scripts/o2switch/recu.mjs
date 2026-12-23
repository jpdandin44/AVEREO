// Reçu d'une livraison O2Switch réussie, et son intégration au suivi lu par le cockpit.
//   node recu.mjs produire <dossier-livraison> <recu.json>   (GitHub Actions, après les contrôles)
//   node recu.mjs integrer <recu.json> [suivi.json]          (sur le poste, puis PR vers main)
// Le dépôt est public : le reçu ne contient que les champs de FORMATS, tous contrôlés. Rien n'y est
// lu sur le serveur et rien n'est écrit dans le dépôt par le workflow.
import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const DEPOT = 'jpdandin44/AVEREO';
const SUIVI = 'architecture-v1/avereo-platform/data/suivi-livraisons.json';
const APPLICATIONS = { connect: 'CONNECT', rapport: 'Rapport', coupe: 'Coupe', 'passeport-immo': 'Passeport Immo',
  thermo: 'Thermo', drone: 'Drone', recherche: 'Recherche', projet: 'Projet', vision: 'AVEREO Vision', uni: 'AVEREO UNI' };

// Un bloc fixe par application et par cible : le registre privé du cockpit désigne chaque bloc par
// son nom, qui ne doit donc plus changer. Les noms déjà inscrits au registre sont repris.
export const BLOCS = {
  'connect/preproduction': 'connectSshPreproduction',
  'connect/production': 'connectProduction',
  'rapport/preproduction': 'rapportPreproduction',
  'rapport/production': 'rapportProduction',
  'coupe/preproduction': 'coupePreproduction',
  'coupe/production': 'coupeProduction',
  'passeport-immo/preproduction': 'passeportImmoPreproduction',
  'passeport-immo/production': 'passeportImmoProduction',
  'thermo/preproduction': 'thermoPreproduction',
  'thermo/production': 'thermoProduction',
  'drone/preproduction': 'dronePreproduction',
  'drone/production': 'droneProduction',
  'recherche/preproduction': 'recherchePreproduction',
  'recherche/production': 'rechercheProduction',
  'projet/preproduction': 'projetPreproduction',
  'projet/production': 'projetProduction',
  'vision/preproduction': 'visionPreproduction',
  'vision/production': 'visionProduction',
  'uni/preproduction': 'uniPreproduction',
  'uni/production': 'uniProduction',
};

const FORMATS = {
  application: /^(connect|rapport|coupe|passeport-immo|thermo|drone|recherche|projet|uni|vision)$/,
  cible: /^(preproduction|production)$/,
  sourceSha: /^[0-9a-f]{40}$/,
  artifactSha256: /^[0-9a-f]{64}$/,
  lancement: new RegExp(`^https://github\\.com/${DEPOT}/actions/runs/[0-9]{1,20}$`),
  observedAt: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/,
};
// Numéro lu dans versions.json au commit livré. Facultatif : les reçus antérieurs n'en ont pas.
const VERSION = /^\d+\.\d+\.\d+$/;
const VERSIONS = 'architecture-v1/avereo-platform/data/versions.json';
const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

// Version de l'application dans versions.json au commit donné, ou null si le commit ou le numéro est
// introuvable (clone superficiel, application sans numéro) : aucune valeur n'est devinée.
export function versionAuCommit(racine, sha, application) {
  try {
    const versions = JSON.parse(execFileSync('git', ['-C', racine, 'show', `${sha}:${VERSIONS}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
    const version = versions[application === 'uni' ? 'saisie-unique' : application];
    return typeof version === 'string' && VERSION.test(version) ? version : null;
  } catch {
    return null;
  }
}

export function controler(recu) {
  const champs = Object.keys(FORMATS);
  const attendus = recu && Object.hasOwn(recu, 'version') ? [...champs, 'version'] : champs;
  if (!recu || typeof recu !== 'object' || !isDeepStrictEqual(Object.keys(recu).sort(), [...attendus].sort())) {
    throw new Error(`Reçu invalide : champs attendus ${champs.join(', ')} (version facultative).`);
  }
  if (Object.hasOwn(recu, 'version') && (typeof recu.version !== 'string' || !VERSION.test(recu.version))) throw new Error('Reçu invalide : version.');
  for (const champ of champs) {
    if (typeof recu[champ] !== 'string' || !FORMATS[champ].test(recu[champ])) throw new Error(`Reçu invalide : ${champ}.`);
  }
  if (!Object.hasOwn(BLOCS, `${recu.application}/${recu.cible}`)) throw new Error('Reçu invalide : cible indisponible.');
  return recu;
}

export function verifierPromotionUni(recu, env) {
  controler(recu);
  if (recu.application !== 'uni' || recu.cible !== 'preproduction'
      || recu.sourceSha !== env.GITHUB_SHA || recu.artifactSha256 !== env.UNI_SHA256
      || recu.lancement !== `https://github.com/${DEPOT}/actions/runs/${env.PREPROD_RUN_ID}`) {
    throw new Error('Le reçu UNI ne correspond pas à la préproduction sélectionnée.');
  }
}

export function produire(dossier, env, maintenant = new Date(), racine = RACINE) {
  const lire = (nom) => readFileSync(join(dossier, nom), 'utf8').trim();
  const sourceSha = lire('source.txt');
  const version = FORMATS.sourceSha.test(sourceSha) ? versionAuCommit(racine, sourceSha, env.APPLICATION) : null;
  return controler({
    application: env.APPLICATION,
    cible: env.CIBLE,
    sourceSha,
    artifactSha256: lire('empreinte.txt'),
    lancement: `https://github.com/${DEPOT}/actions/runs/${env.GITHUB_RUN_ID}`,
    observedAt: maintenant.toISOString().replace(/\.\d{3}Z$/, 'Z'),
    ...(version ? { version } : {}),
  });
}

function construireBloc(recu, ancien, prUrl) {
  const { application, cible, sourceSha, artifactSha256, lancement, observedAt, version } = recu;
  const production = cible === 'production';
  const target = `https://${application}${production ? '' : '-preprod'}.avereo.fr/`;
  const run = lancement.split('/').pop();
  const aFaire = [production ? 'Contrôles après livraison en production à consigner' : 'Recette de cette version en préproduction à faire'];
  if (application === 'connect' || application === 'passeport-immo') aFaire.push('Migrations de la base non exécutées par la chaîne : à vérifier');
  const preuve = { sourceSha, artifactSha256, target, evidence: lancement, observedAt };
  return {
    iterationId: ancien?.iterationId ?? `livraison-${application}-${production ? 'production' : 'preprod'}`,
    title: `${APPLICATIONS[application]}, livraison par SSH — ${production ? 'production' : 'préproduction'}`,
    stage: cible,
    status: 'installed_awaiting_human_review',
    updatedAt: observedAt.slice(0, 10),
    candidate: { sourceSha, artifactSha256 },
    delivery: { status: 'delivered_verified', ...preuve, ...(version ? { version } : {}) },
    checks: [{ id: `${application}-${cible}-run-${run}`, title: 'Publication par SSH et contrôles HTTPS publics réussis', kind: cible, status: 'passed', ...preuve }],
    ...(prUrl ? { github: { prUrl } } : {}),
    // Les points déjà notés sont gardés : seul le responsable retire ceux qui sont réglés.
    openItems: [...new Set([...(ancien?.openItems ?? []), ...aFaire])],
    nextAction: `${production ? 'Contrôler la production' : 'Faire la recette en préproduction avant la production'} ; retour arrière : retour_run_id=${run}.`,
  };
}

// Remplace (ou ajoute) un seul bloc dans le texte du suivi, sans reformater le reste du fichier.
export function integrer(texte, recu, prUrl = null) {
  controler(recu);
  const cle = BLOCS[`${recu.application}/${recu.cible}`];
  const crlf = texte.includes('\r\n');
  let suite = texte.replace(/\r\n/g, '\n');
  const suivi = JSON.parse(suite);
  const ancien = suivi[cle];
  const memeLancement = ancien?.delivery?.evidence === recu.lancement;
  // Même lancement déjà intégré : seul le numéro de version manquant peut être ajouté, le reste du
  // bloc (statut, points ouverts relus par le responsable) n'est pas touché.
  if (memeLancement && (ancien.delivery.version || !recu.version || ancien.delivery.sourceSha !== recu.sourceSha)) return { texte, cle, nouveau: false, inchange: true };
  if (Date.parse(ancien?.delivery?.observedAt) > Date.parse(recu.observedAt)) {
    throw new Error(`Reçu refusé : le bloc ${cle} décrit déjà une livraison plus récente.`);
  }
  const bloc = memeLancement ? { ...ancien, delivery: { ...ancien.delivery, version: recu.version } } : construireBloc(recu, ancien, prUrl);
  const ecrit = `  "${cle}": ${JSON.stringify(bloc, null, 2).replace(/\n/g, '\n  ')}`;
  if (ancien) {
    const debut = suite.indexOf(`\n  "${cle}": {`);
    const fin = suite.indexOf('\n  }', debut + 1);
    if (debut < 0 || fin < 0) throw new Error(`Mise en forme inattendue du suivi : bloc ${cle} à intégrer à la main.`);
    suite = suite.slice(0, debut + 1) + ecrit + suite.slice(fin + '\n  }'.length);
  } else {
    const fin = suite.lastIndexOf('\n}');
    suite = `${suite.slice(0, fin)},\n${ecrit}${suite.slice(fin)}`;
  }
  const updatedAt = suivi.updatedAt > bloc.updatedAt ? suivi.updatedAt : bloc.updatedAt;
  suite = suite.replace(/^ {2}"updatedAt": "[^"]*"/m, `  "updatedAt": "${updatedAt}"`);
  if (!isDeepStrictEqual(JSON.parse(suite), { ...suivi, updatedAt, [cle]: bloc })) {
    throw new Error('Mise en forme inattendue du suivi : intégrer le reçu à la main.');
  }
  return { texte: crlf ? suite.replace(/\n/g, '\r\n') : suite, cle, nouveau: !ancien, inchange: false };
}

function pullRequest(racine, sha) {
  try {
    const sujet = execFileSync('git', ['-C', racine, 'log', '-1', '--format=%s', sha], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    const numero = sujet.match(/^Merge pull request #(\d+) /)?.[1];
    return numero ? `https://github.com/${DEPOT}/pull/${numero}` : null;
  } catch {
    return null;
  }
}

function commandeProduire(dossier, sortie) {
  const recu = produire(dossier, process.env);
  mkdirSync(dirname(resolve(sortie)), { recursive: true });
  const json = `${JSON.stringify(recu, null, 2)}\n`;
  writeFileSync(sortie, json);
  console.log(json);
  if (!process.env.GITHUB_STEP_SUMMARY) return;
  const run = recu.lancement.split('/').pop();
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, [
    '', '### Reçu de livraison', '```json', json.trim(), '```',
    'Pour l’intégrer au suivi du cockpit, depuis une branche à jour de `main` :', '```',
    `gh run download ${run} -R ${DEPOT} -n recu-${recu.application}-${recu.cible} -D ../recu-${run}`,
    `node .github/scripts/o2switch/recu.mjs integrer ../recu-${run}/recu.json`,
    '```', '',
  ].join('\n'));
}

function commandeIntegrer(chemin, suivi) {
  const racine = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
  const fichier = suivi ?? join(racine, SUIVI);
  const lu = controler(JSON.parse(readFileSync(chemin, 'utf8')));
  // Un reçu sans numéro (antérieur, ou commit absent du clone de livraison) le reprend du dépôt local.
  const version = lu.version ?? versionAuCommit(racine, lu.sourceSha, lu.application);
  const recu = version ? { ...lu, version } : lu;
  const resultat = integrer(readFileSync(fichier, 'utf8'), recu, pullRequest(racine, recu.sourceSha));
  if (resultat.inchange) {
    console.log(`Rien à faire : le bloc ${resultat.cle} contient déjà ce lancement.`);
    return;
  }
  writeFileSync(fichier, resultat.texte);
  console.log(`Bloc ${resultat.cle} écrit dans ${fichier}.`);
  console.log('Relire le diff, retirer les points ouverts réglés, puis ouvrir une PR qui ne touche que le suivi (pas le changelog).');
  if (resultat.nouveau) {
    console.log('Nouveau bloc : à inscrire une seule fois dans le registre privé du cockpit (construire-registre.mjs) :');
    console.log(`  bloc('livraison-${recu.application}-${recu.cible === 'production' ? 'production' : 'preprod'}', '${resultat.cle}', '${recu.cible}', ['${recu.application}']),`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [mode, premier, second] = process.argv.slice(2);
  try {
    if (mode === 'verifier-uni' && premier) {
      verifierPromotionUni(JSON.parse(readFileSync(premier, 'utf8')), process.env);
      console.log('Reçu UNI vérifié sur le commit et le lancement de préproduction.');
    } else if (mode === 'produire' && premier && second) commandeProduire(premier, second);
    else if (mode === 'integrer' && premier) commandeIntegrer(premier, second);
    else throw new Error('Usage : recu.mjs produire <dossier-livraison> <recu.json> | integrer <recu.json> [suivi.json] | verifier-uni <recu.json>');
  } catch (error) {
    // « ::error:: » rend l'échec visible dans le lancement, même si l'étape ne le fait pas échouer.
    // Une erreur JSON ne doit jamais recopier un extrait de l’artefact dans le journal.
    const message = mode === 'verifier-uni' ? 'Reçu de préproduction UNI absent, illisible ou non conforme.' : error.message;
    console.error(`${process.env.GITHUB_ACTIONS ? '::error::' : ''}${message}`);
    process.exitCode = 1;
  }
}
