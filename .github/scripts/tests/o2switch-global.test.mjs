// Livraison globale : script, et conditions réellement écrites dans les deux workflows, évaluées
// pour chaque cas (sans réseau ni GitHub).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ORDRE, bilan, selectionner, verifierCible, verifierEnvironnement } from '../o2switch/global.mjs';

const lire = (nom) => readFileSync(new URL(`../../workflows/${nom}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const global = lire('deploy-global-o2switch.yml');
const modele = lire('_livraison-o2switch.yml');

function bloc(texte, job) {
  const trouve = texte.match(new RegExp(`\\n  ${job}:\\n([\\s\\S]*?)(?=\\n  [a-z][a-z-]*:\\n|\\n  #|$)`));
  assert.ok(trouve, `job ${job} introuvable`);
  return trouve[1];
}

// Évalue une condition « if » de GitHub Actions, limitée aux formes employées ici.
function condition(texte, job, { inputs = {}, needs = {}, annule = false }) {
  const source = bloc(texte, job).match(/\n? {4}if: \$\{\{ (.*) \}\}/)[1]
    .replace(/!cancelled\(\)/g, String(!annule))
    .replace(/contains\(fromJSON\('(\[[^\]]*\])'\), ([^)]+)\)/g, '$1.includes($2)')
    .replace(/needs\.([a-z-]+)\.result/g, "needs['$1'].result");
  return Boolean(new Function('inputs', 'needs', `return (${source});`)(inputs, needs));
}

test('livraison globale : une seule tâche protégée, donc une seule approbation, après tous les paquets', () => {
  // Seul autre environnement : recette-preprod, sans approbation, réservé à la campagne de recevabilité.
  assert.equal(global.match(/^    environment:/gm).length, 2);
  assert.equal(global.match(/^    environment: recette-preprod$/gm).length, 1);
  assert.match(bloc(global, 'recevabilite'), /^    environment: recette-preprod$/m);
  const publier = bloc(global, 'publier');
  assert.ok(publier.includes("environment:\n      name: ${{ inputs.cible == 'production' && 'lot-prod' || 'lot-preprod' }}\n"));
  // Sans « if », GitHub ignore la tâche si un paquet échoue ou si le lancement est annulé.
  assert.match(publier, /needs: \[plan, paquets\]\n/);
  assert.doesNotMatch(publier, /^    if:/m);
  assert.ok(publier.indexOf('lot.sh controler') > 0 && publier.indexOf('lot.sh controler') < publier.indexOf('lot.sh publier'));
});

test('livraison globale : préproduction par défaut, secrets réservés à la tâche approuvée', () => {
  assert.match(global, /options: \[preproduction, production\]\n        default: preproduction\n/);
  assert.match(bloc(global, 'paquets'), /cible: \$\{\{ inputs\.cible \}\}\n      confirmation: \$\{\{ inputs\.confirmation \}\}\n/);
  // Les paquets de production viennent d'une préproduction qualifiée, jamais d'une construction.
  assert.match(bloc(modele, 'paquet'), /Retrouver la préproduction qualifiée\n        id: promotion\n        if: inputs\.cible == 'production'\n/);
  assert.match(bloc(modele, 'paquet'), /Construire et tester\n        if: inputs\.cible == 'preproduction'\n/);
  assert.match(bloc(global, 'recus'), /name: recu-\$\{\{ matrix\.application \}\}-\$\{\{ inputs\.cible \}\}\n/);
  assert.match(bloc(global, 'paquets'), /etape: paquet\n/);
  assert.doesNotMatch(global, /secrets: inherit/);
  for (const job of ['plan', 'paquets', 'recus', 'bilan']) assert.doesNotMatch(bloc(global, job), /secrets\./);
  // Dépôt public : seuls les reçus et l'état du lot deviennent des artefacts.
  assert.equal(global.match(/actions\/upload-artifact/g).length, 2);
});

test('recevabilité : préproduction publiée seulement, sans autre secret que le compte de test', () => {
  const recevabilite = bloc(global, 'recevabilite');
  for (const [inputs, publier, attendu] of [['preproduction', 'success', true], ['production', 'success', false],
    ['preproduction', 'failure', false], ['preproduction', 'skipped', false]]) {
    assert.equal(condition(global, 'recevabilite', { inputs: { cible: inputs }, needs: { publier: { result: publier } } }), attendu);
  }
  assert.deepEqual(recevabilite.match(/secrets\.[A-Z_]+/g), ['secrets.RECETTE_IDENTIFIANT', 'secrets.RECETTE_MOT_DE_PASSE']);
  assert.match(recevabilite, /commit: \$\{\{ github\.sha \}\}\n/);
});

test('une publication à la fois par cible, lot et applications seules confondus, sans annulation', () => {
  for (const job of [bloc(global, 'publier'), bloc(modele, 'livrer')]) {
    assert.match(job, /group: publication-\$\{\{ inputs\.cible \}\}\n      queue: max\n/);
  }
});

test('production du lot : main et phrase unique exactes', () => {
  const confirmation = 'DEPLOYER LE LOT EN PRODUCTION';
  verifierCible({ cible: 'production', confirmation }, 'refs/heads/main');
  verifierCible({ cible: 'preproduction', confirmation: '' }, 'refs/heads/essai');
  assert.throws(() => verifierCible({ cible: 'production', confirmation }, 'refs/heads/essai'), /uniquement depuis main/);
  for (const autre of ['', 'deployer le lot en production', 'DEPLOYER RAPPORT EN PRODUCTION', undefined]) {
    assert.throws(() => verifierCible({ cible: 'production', confirmation: autre }, 'refs/heads/main'), /Confirmation attendue/);
  }
  assert.throws(() => verifierCible({ cible: 'autre' }, 'refs/heads/main'), /Cible inconnue/);
});

const attendu = (etape, retour, paquet, livrer) => ({ etape, retour, paquet, livrer });
test('modèle commun : « complet » est inchangé, « paquet » ne publie pas', () => {
  const cas = [
    attendu('complet', '', true, true),
    attendu('complet', '123', false, true),
    attendu('paquet', '', true, false),
  ];
  for (const { etape, retour, paquet, livrer } of cas) {
    const inputs = { etape, retour_run_id: retour };
    const needs = { environnement: { result: 'success' }, paquet: { result: paquet ? 'success' : 'skipped' } };
    assert.equal(condition(modele, 'paquet', { inputs, needs }), paquet, `paquet ${etape} ${retour}`);
    assert.equal(condition(modele, 'livrer', { inputs, needs }), livrer, `livrer ${etape} ${retour}`);
  }
});

test('modèle commun : ni environnement refusé, ni paquet en échec, ni annulation ne publient', () => {
  const inputs = { etape: 'complet', retour_run_id: '' };
  const ok = { environnement: { result: 'success' }, paquet: { result: 'success' } };
  assert.equal(condition(modele, 'livrer', { inputs, needs: { ...ok, environnement: { result: 'failure' } } }), false);
  assert.equal(condition(modele, 'livrer', { inputs, needs: { ...ok, paquet: { result: 'failure' } } }), false);
  assert.equal(condition(modele, 'livrer', { inputs, needs: ok, annule: true }), false);
});

test('sélection : ordre fixe, Passeport avant Rapport, au moins une application', () => {
  assert.deepEqual(selectionner({ rapport: true, passeport_immo: true, connect: false, coupe: 'false' }), ['passeport-immo', 'rapport']);
  assert.throws(() => selectionner({ connect: false }), /au moins une application/);
  assert.deepEqual(selectionner({ toutes: true, uni_sha256: 'b'.repeat(64) }), ORDRE);
  assert.throws(() => selectionner({ toutes: true }), /empreinte/i);
});

test('environnement : relecteur exigé, lancement par le seul relecteur refusé', async () => {
  const reponse = (regles, ok = true) => async () => ({ ok, status: ok ? 200 : 404, json: async () => ({ protection_rules: regles, can_admins_bypass: false }) });
  const regle = (logins, prevent = true) => [{ type: 'required_reviewers', prevent_self_review: prevent,
    reviewers: logins.map((login) => ({ type: 'User', reviewer: { login } })) }];
  const verifier = (acteur, request) => verifierEnvironnement('o/r', acteur, 'rapport', 'jeton', request);
  await verifier('auteur', reponse(regle(['relecteur'])));
  await verifier('relecteur', reponse(regle(['relecteur', 'autre'])));
  await assert.rejects(verifier('relecteur', reponse(regle(['relecteur'], false))), /auto-approbation/);
  await assert.rejects(verifier('relecteur', reponse(regle(['relecteur']))), /personne ne pourrait approuver/);
  await assert.rejects(verifier('auteur', reponse([])), /sans relecteur/);
  await assert.rejects(verifier('auteur', reponse([], false)), /absent ou illisible/);
  let adresse;
  await verifierEnvironnement('o/r', 'auteur', 'lot', 'jeton', async (url) => { adresse = url; return reponse(regle(['relecteur']))(); });
  assert.match(adresse, /\/environments\/lot-preprod$/);
});

test('bilan : un lot partiel n’est jamais annoncé comme réussi', () => {
  const versions = { connect: '2.0.0', coupe: '2.0.1', rapport: '2.1.0' };
  const contexte = { sha: 'a'.repeat(40), run: '42', cible: 'preproduction' };
  const paquets = { result: 'success' };
  const partiel = bilan(['connect', 'coupe', 'rapport'], versions, { paquets, publier: { result: 'failure' } },
    { connect: 'livree', coupe: 'commencee' }, contexte);
  assert.match(partiel, /Lot incomplet/);
  assert.match(partiel, /\| CONNECT \| 2\.0\.0 \| livrée et contrôlée \|/);
  assert.match(partiel, /\| Coupe \| 2\.0\.1 \| \*\*échec/);
  assert.match(partiel, /\| Passeport Immo \| — \| non sélectionnée \|/);
  assert.match(partiel, /\| Rapport \| 2\.1\.0 \| non commencée \|/);
  assert.match(partiel, /À relancer après correction : Coupe, Rapport\./);
  assert.match(partiel, /retour_run_id=42/);
  assert.match(bilan(['connect'], versions, { paquets, publier: { result: 'success' } }, { connect: 'livree' }, contexte), /Lot livré en entier/);
  assert.match(bilan(['connect'], versions, { paquets, publier: { result: 'failure' } }, {}, contexte), /Lot incomplet[\s\S]*non commencée/);
  assert.match(bilan(['connect'], versions, { paquets: { result: 'failure' } }, {}, contexte), /tous les paquets n’étaient pas prêts/);
});

test('dix cases alignées sur les versions, avec RGA intégré et UNI privé', () => {
  const versions = JSON.parse(readFileSync(new URL('../../../architecture-v1/avereo-platform/data/versions.json', import.meta.url)));
  assert.deepEqual(ORDRE.map(a => a === 'uni' ? 'saisie-unique' : a).sort(), Object.keys(versions).sort());
  assert.equal(ORDRE.length, 10);
  assert.match(global, /description: Rapport .*Light.*RGA/);
  const choix = { uni: true, uni_sha256: 'b'.repeat(64), rapport: true, vision: true };
  const selection = selectionner(choix);
  assert.deepEqual(selection, ['rapport', 'vision', 'uni']);
  const resume = bilan(selection, versions, { paquets: { result: 'success' } }, {}, { sha: 'a'.repeat(40), run: '1', cible: 'production' });
  assert.match(resume, /livraison globale en production/);
  assert.match(resume, /cible production/);
  assert.ok(resume.includes('| AVEREO UNI | ' + versions['saisie-unique'] + ' |'));
  assert.match(resume, /RGA/);
  assert.throws(() => selectionner({ uni: true }), /empreinte/i);
  assert.throws(() => selectionner({ ...choix, uni_sha256: 'x'.repeat(64) }), /empreinte/i);
  assert.throws(() => selectionner({ ...choix, uni: false }), /UNI/);
});

test('CI : toutes les applications de la livraison globale, sans publication', () => {
  const ci = lire('ci-paquets.yml');
  assert.match(ci, /^  pull_request:$/m);
  assert.match(ci, /^  push:\n    branches: \[main\]$/m);
  assert.match(ci, /^permissions:\n  contents: read$/m);
  assert.doesNotMatch(ci, /paths:|paths-ignore:|pull_request_target|secrets\b|environment:|upload-artifact|_livraison-o2switch|continue-on-error|: write\b/);
  const paquets = bloc(ci, 'paquets');
  assert.match(paquets, /fail-fast: false/);
  const applications = JSON.parse(paquets.match(/application: (\[.*\])/)[1]);
  assert.deepEqual(applications, ORDRE);
  const construire = 'bash .github/scripts/o2switch/construire.sh "$APPLICATION" "$RUNNER_TEMP/livraison"';
  for (const job of [paquets, bloc(modele, 'paquet')]) assert.ok(job.includes(construire));
  assert.match(paquets, /APPLICATION: \$\{\{ matrix\.application \}\}/);
  assert.match(paquets, /persist-credentials: false/);
});

test('les dix workflows individuels passent par le modèle, sans archive serveur publique', () => {
  const journal = lire('journal-livraisons.yml');
  for (const app of ORDRE) {
    const texte = lire('deploy-' + app + '-o2switch.yml');
    assert.match(texte, /uses: \.\/\.github\/workflows\/_livraison-o2switch\.yml/);
    assert.ok(texte.includes('application: ' + app + '\n'));
    const nom = texte.match(/^name: (.*)$/m)[1];
    assert.ok(journal.includes('      - ' + nom + '\n'), nom);
    assert.doesNotMatch(texte, /upload-artifact|ssh-keyscan|vision-backup/);
  }
  assert.match(bloc(modele, 'paquet'), /Conserver le paquet\n +if: inputs.application != 'uni'/);
  assert.match(bloc(modele, 'livrer'), /publier-uni\.sh/);
  assert.match(modele, /verifier-prive\.php/);
  assert.doesNotMatch(global, /migrations:/);
});

test('les dix productions exigent un approbateur distinct, sans contournement et uniquement la branche main', async () => {
  const regle = { type: 'required_reviewers', prevent_self_review: true,
    reviewers: [{ type: 'User', reviewer: { login: 'autre' } }] };
  const env = { protection_rules: [regle], can_admins_bypass: false,
    deployment_branch_policy: { custom_branch_policies: true, protected_branches: false } };
  const branches = { total_count: 1, branch_policies: [{ name: 'main', type: 'branch' }] };
  for (const app of [...ORDRE, 'lot']) {
    const verifier = (config = env, regles = branches) => verifierEnvironnement('o/r', 'acteur', app, 'jeton', async (url) => {
      const prefixe = `https://api.github.com/repos/o/r/environments/${app === 'lot' ? 'lot-prod' : app}`;
      assert.ok([prefixe, prefixe + '/deployment-branch-policies'].includes(url));
      return { ok: true, json: async () => url === prefixe ? config : regles };
    }, 'production');
    await verifier();
    await assert.rejects(verifier({ ...env, can_admins_bypass: true }), /contournement/);
    await assert.rejects(verifier({ ...env, protection_rules: [] }), /sans relecteur/);
    await assert.rejects(verifier({ ...env, deployment_branch_policy: null }), /main/);
    await assert.rejects(verifier(env, { ...branches, total_count: 2 }), /main/);
    await assert.rejects(verifier(env, { ...branches, branch_policies: [{ type: 'tag', name: 'main' }] }), /main/);
    await assert.rejects(verifier(env, { ...branches, branch_policies: [{ type: 'branch', name: '*' }] }), /main/);
  }
  assert.match(bloc(modele, 'environnement'), /global\.mjs verifier/);
});

test('UNI en production ne télécharge que le reçu et passe par le workflow individuel', () => {
  const individuel = lire('deploy-uni-o2switch.yml');
  assert.match(individuel, /options: \[preproduction, production\]\s+default: preproduction/);
  assert.match(individuel, /confirmation: \$\{\{ inputs.confirmation \}\}/);
  const paquet = bloc(modele, 'paquet');
  assert.match(paquet, /name: recu-uni-preproduction/);
  assert.match(paquet, /recu\.mjs verifier-uni/);
  assert.match(paquet, /Récupérer le paquet qualifié en préproduction\s+if: inputs.cible == 'production' && inputs.application != 'uni'/);
  assert.match(bloc(modele, 'livrer'), /\$valeur \$version \$CIBLE/);
});
