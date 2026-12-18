// Livraison globale : script, et conditions réellement écrites dans les deux workflows, évaluées
// pour chaque cas (sans réseau ni GitHub).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ORDRE, bilan, selectionner, verifierEnvironnement } from '../o2switch/global.mjs';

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

// Rejoue la chaîne des publications comme GitHub : un job dont la condition est fausse est ignoré.
function rejouer(inputs, { paquets = 'success', echecs = [] } = {}) {
  const needs = { paquets: { result: paquets } };
  for (const application of ORDRE) {
    const job = `publier-${application}`;
    const lance = condition(global, job, { inputs, needs });
    needs[job] = { result: lance ? (echecs.includes(application) ? 'failure' : 'success') : 'skipped' };
  }
  return Object.fromEntries(ORDRE.map((a) => [a, needs[`publier-${a}`].result]));
}

const combinaisons = Array.from({ length: 2 ** ORDRE.length }, (_, n) => Object.fromEntries(
  ORDRE.map((a, i) => [a.replace('-', '_'), Boolean(n & (1 << i))])));

test('sans échec, toutes les applications cochées sont publiées, et elles seules', () => {
  for (const inputs of combinaisons) {
    for (const [application, resultat] of Object.entries(rejouer(inputs))) {
      assert.equal(resultat, inputs[application.replace('-', '_')] ? 'success' : 'skipped', `${application} ${JSON.stringify(inputs)}`);
    }
  }
});

test('un échec arrête toutes les publications suivantes, quelle que soit la sélection', () => {
  for (const inputs of combinaisons) {
    for (const [rang, fautive] of ORDRE.entries()) {
      if (!inputs[fautive.replace('-', '_')]) continue;
      const resultats = rejouer(inputs, { echecs: [fautive] });
      for (const suivante of ORDRE.slice(rang + 1)) {
        assert.equal(resultats[suivante], 'skipped', `${suivante} après l'échec de ${fautive}`);
      }
    }
  }
});

test('un paquet en échec ou un lancement annulé : rien n’est publié', () => {
  const tout = combinaisons.at(-1);
  for (const paquets of ['failure', 'cancelled', 'skipped']) {
    assert.deepEqual(Object.values(rejouer(tout, { paquets })), ORDRE.map(() => 'skipped'));
  }
  const needs = Object.fromEntries(['paquets', ...ORDRE.map((a) => `publier-${a}`)].map((j) => [j, { result: 'success' }]));
  for (const application of ORDRE) {
    assert.equal(condition(global, `publier-${application}`, { inputs: tout, needs, annule: true }), false);
  }
});

test('le workflow global publie en préproduction seulement, secrets transmis à la publication seule', () => {
  assert.doesNotMatch(global, /cible: (?!preproduction\b)/);
  assert.equal(global.match(/cible: preproduction/g).length, ORDRE.length + 1);
  assert.doesNotMatch(bloc(global, 'paquets'), /secrets:/);
  for (const application of ORDRE) {
    const publication = bloc(global, `publier-${application}`);
    assert.match(publication, new RegExp(`application: ${application}\\n`));
    assert.match(publication, /etape: livraison\n/);
    assert.match(publication, /secrets: inherit/);
  }
});

const attendu = (etape, retour, paquet, livrer) => ({ etape, retour, paquet, livrer });
test('modèle commun : « complet » est inchangé, « paquet » ne publie pas, « livraison » ne reconstruit pas', () => {
  const cas = [
    attendu('complet', '', true, true),
    attendu('complet', '123', false, true),
    attendu('paquet', '', true, false),
    attendu('livraison', '', false, true),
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
  assert.match(bloc(modele, 'livrer'), /group: publication-\$\{\{ inputs\.application \}\}-\$\{\{ inputs\.cible \}\}/);
});

test('sélection : ordre fixe, Passeport avant Rapport, au moins une application', () => {
  assert.deepEqual(selectionner({ rapport: true, passeport_immo: true, connect: false, coupe: 'false' }), ['passeport-immo', 'rapport']);
  assert.throws(() => selectionner({ connect: false }), /au moins une application/);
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
});

test('bilan : un lot partiel n’est jamais annoncé comme réussi', () => {
  const versions = { connect: '2.0.0', coupe: '2.0.1', rapport: '2.1.0' };
  const contexte = { sha: 'a'.repeat(40), run: '42' };
  const partiel = bilan(['connect', 'coupe', 'rapport'], versions, {
    paquets: { result: 'success' }, 'publier-connect': { result: 'success' },
    'publier-coupe': { result: 'failure' }, 'publier-rapport': { result: 'skipped' },
  }, contexte);
  assert.match(partiel, /Lot incomplet/);
  assert.match(partiel, /\| CONNECT \| 2\.0\.0 \| livrée et contrôlée \|/);
  assert.match(partiel, /\| Coupe \| 2\.0\.1 \| \*\*échec/);
  assert.match(partiel, /\| Passeport Immo \| — \| non sélectionnée \|/);
  assert.match(partiel, /\| Rapport \| 2\.1\.0 \| non commencée \|/);
  assert.match(partiel, /retour_run_id=42/);
  assert.match(bilan(['connect'], versions, { paquets: { result: 'success' }, 'publier-connect': { result: 'success' } }, contexte), /Lot livré en entier/);
  assert.match(bilan(['connect'], versions, { paquets: { result: 'failure' } }, contexte), /tous les paquets n’étaient pas prêts/);
});

test('dix cases alignées sur les versions, avec RGA intégré et UNI privé', () => {
  const versions = JSON.parse(readFileSync(new URL('../../../architecture-v1/avereo-platform/data/versions.json', import.meta.url)));
  assert.deepEqual(ORDRE.map(a => a === 'uni' ? 'saisie-unique' : a).sort(), Object.keys(versions).sort());
  assert.equal(ORDRE.length, 10);
  assert.match(global, /description: Rapport .*Light.*RGA/);
  const choix = { uni: true, uni_sha256: 'b'.repeat(64), rapport: true, vision: true };
  const selection = selectionner(choix);
  assert.deepEqual(selection, ['rapport', 'vision', 'uni']);
  const resume = bilan(selection, versions, { paquets: { result: 'success' } }, { sha: 'a'.repeat(40), run: '1' });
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
  for (const app of ORDRE) {
    const verifier = (config = env, regles = branches) => verifierEnvironnement('o/r', 'acteur', app, 'jeton', async (url) => {
      const prefixe = `https://api.github.com/repos/o/r/environments/${app}`;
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
