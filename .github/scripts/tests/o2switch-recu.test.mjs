import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createDevelopmentStore } from '../../../architecture-v1/avereo-app-projet/workflows/development-store.mjs';
import { execFileSync } from 'node:child_process';
import { BLOCS, integrer, produire, verifierPromotionUni, versionAuCommit } from '../o2switch/recu.mjs';

const depot = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const suiviReel = readFileSync(join(depot, 'architecture-v1/avereo-platform/data/suivi-livraisons.json'), 'utf8').replace(/\r\n/g, '\n');
const recu = (application, cible, champs = {}) => ({
  application,
  cible,
  sourceSha: 'a'.repeat(40),
  artifactSha256: 'c'.repeat(64),
  lancement: 'https://github.com/jpdandin44/AVEREO/actions/runs/999',
  observedAt: '2027-01-02T10:11:12Z',
  ...champs,
});
// Texte d'un autre bloc, tel qu'écrit dans le fichier : il ne doit pas être reformaté.
const extrait = (texte, cle) => texte.slice(texte.indexOf(`\n  "${cle}": {`), texte.indexOf('\n  }', texte.indexOf(`\n  "${cle}": {`)));

function dossierLivraison(source, empreinte) {
  const dossier = mkdtempSync(join(tmpdir(), 'recu-'));
  writeFileSync(join(dossier, 'source.txt'), `${source}\n`);
  writeFileSync(join(dossier, 'empreinte.txt'), `${empreinte}\n`);
  return dossier;
}

test('produit un reçu limité aux champs prévus', () => {
  const dossier = dossierLivraison('a'.repeat(40), 'c'.repeat(64));
  const env = { APPLICATION: 'coupe', CIBLE: 'production', GITHUB_RUN_ID: '999', O2SWITCH_HOST: 'serveur.test', CPANEL_API_TOKEN: 'jeton' };
  assert.deepEqual(produire(dossier, env, new Date('2027-01-02T10:11:12.345Z')), recu('coupe', 'production'));
  rmSync(dossier, { recursive: true, force: true });
});

test('refuse toute valeur hors format et tout champ en plus', () => {
  const dossier = dossierLivraison('203.0.113.9', 'c'.repeat(64));
  assert.throws(() => produire(dossier, { APPLICATION: 'coupe', CIBLE: 'production', GITHUB_RUN_ID: '999' }), /sourceSha/);
  rmSync(dossier, { recursive: true, force: true });
  assert.throws(() => integrer(suiviReel, recu('inconnue', 'production')), /application/);
  assert.throws(() => integrer(suiviReel, recu('coupe', 'production', { lancement: 'https://exemple.test/actions/runs/1' })), /lancement/);
  assert.throws(() => integrer(suiviReel, { ...recu('coupe', 'production'), adresse: '203.0.113.9' }), /champs attendus/);
});

test('remplace un seul bloc, garde les points ouverts et ne reformate pas le reste', () => {
  const avant = JSON.parse(suiviReel);
  const { texte, cle, nouveau } = integrer(suiviReel, recu('connect', 'preproduction'), 'https://github.com/jpdandin44/AVEREO/pull/999');
  const apres = JSON.parse(texte);
  assert.equal(cle, 'connectSshPreproduction');
  assert.equal(nouveau, false);
  assert.equal(apres.updatedAt, '2027-01-02');
  assert.equal(apres.connectSshPreproduction.iterationId, avant.connectSshPreproduction.iterationId);
  assert.equal(apres.connectSshPreproduction.github.prUrl, 'https://github.com/jpdandin44/AVEREO/pull/999');
  for (const point of avant.connectSshPreproduction.openItems) assert.ok(apres.connectSshPreproduction.openItems.includes(point));
  for (const autre of Object.keys(avant).filter((k) => k !== cle && avant[k]?.delivery)) assert.equal(extrait(texte, autre), extrait(suiviReel, autre));
});

test('ajoute un bloc absent et conserve les fins de ligne Windows', () => {
  // Le suivi réel peut déjà contenir ce bloc : il est retiré pour partir d'un bloc absent.
  const { rapportProduction, ...sansBloc } = JSON.parse(suiviReel);
  const windows = `${JSON.stringify(sansBloc, null, 2)}\n`.replace(/\n/g, '\r\n');
  const { texte, cle, nouveau } = integrer(windows, recu('rapport', 'production'));
  assert.equal(cle, 'rapportProduction');
  assert.equal(nouveau, true);
  assert.equal(JSON.parse(texte).rapportProduction.delivery.target, 'https://rapport.avereo.fr/');
  assert.equal(texte.replace(/\r\n/g, '').includes('\n'), false);
});

test('ne réécrit pas un reçu déjà intégré et refuse un reçu plus ancien', () => {
  const premier = integrer(suiviReel, recu('coupe', 'preproduction')).texte;
  const second = integrer(premier, recu('coupe', 'preproduction'));
  assert.equal(second.inchange, true);
  assert.equal(second.texte, premier);
  const ancien = recu('coupe', 'preproduction', { lancement: 'https://github.com/jpdandin44/AVEREO/actions/runs/998', observedAt: '2027-01-01T00:00:00Z' });
  assert.throws(() => integrer(premier, ancien), /plus récente/);
});

test('le cockpit lit chaque bloc produit comme une livraison documentée', async () => {
  const racine = mkdtempSync(join(tmpdir(), 'cockpit-'));
  mkdirSync(join(racine, 'data'));
  let texte = suiviReel;
  const attendus = Object.keys(BLOCS).map((nom, rang) => {
    const [application, cible] = nom.split('/');
    texte = integrer(texte, recu(application, cible, { lancement: `https://github.com/jpdandin44/AVEREO/actions/runs/${1000 + rang}`, version: '2.7.1' })).texte;
    return { id: `bloc-${rang}`, application: 'Livraisons AVEREO', applicationIds: [application], root: racine, file: 'data/suivi-livraisons.json', dataPath: BLOCS[nom], deliveryEnvironment: cible, writable: false };
  });
  writeFileSync(join(racine, 'data/suivi-livraisons.json'), texte);
  const magasin = await createDevelopmentStore(attendus);
  for (const entree of attendus) {
    const [declaration] = (await magasin.get(entree.id)).versions.declarations;
    assert.equal(declaration.environment, entree.deliveryEnvironment, entree.dataPath);
    assert.equal(declaration.verification.status, 'documented', entree.dataPath);
    assert.equal(declaration.artifactSha256, 'c'.repeat(64), entree.dataPath);
    assert.equal(declaration.version, '2.7.1', entree.dataPath);
  }
  rmSync(racine, { recursive: true, force: true });
});

test('le numéro de version est lu dans versions.json au commit livré, jamais deviné', () => {
  const tete = execFileSync('git', ['-C', depot, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  const versions = JSON.parse(execFileSync('git', ['-C', depot, 'show', `${tete}:architecture-v1/avereo-platform/data/versions.json`], { encoding: 'utf8' }));
  assert.equal(versionAuCommit(depot, tete, 'coupe'), versions.coupe);
  assert.equal(versionAuCommit(depot, tete, 'uni'), versions['saisie-unique']);
  assert.equal(versionAuCommit(depot, 'f'.repeat(40), 'coupe'), null);
  const dossier = dossierLivraison(tete, 'c'.repeat(64));
  const env = { APPLICATION: 'coupe', CIBLE: 'preproduction', GITHUB_RUN_ID: '999' };
  assert.equal(produire(dossier, env, new Date('2027-01-02T10:11:12Z'), depot).version, versions.coupe);
  rmSync(dossier, { recursive: true, force: true });
});

test('la version est facultative, contrôlée et écrite dans la livraison', () => {
  assert.throws(() => integrer(suiviReel, recu('coupe', 'production', { version: 'v2' })), /version/);
  assert.throws(() => integrer(suiviReel, recu('coupe', 'production', { version: 2 })), /version/);
  const avec = JSON.parse(integrer(suiviReel, recu('coupe', 'production', { version: '2.3.1' })).texte);
  assert.equal(avec.coupeProduction.delivery.version, '2.3.1');
  assert.equal(avec.coupeProduction.checks[0].version, undefined);
  const sans = JSON.parse(integrer(suiviReel, recu('coupe', 'production')).texte);
  assert.equal(Object.hasOwn(sans.coupeProduction.delivery, 'version'), false);
});

test('un reçu déjà intégré sans version ne reçoit que son numéro', () => {
  const premier = integrer(suiviReel, recu('rapport', 'production')).texte;
  const relu = JSON.parse(premier);
  relu.rapportProduction.status = 'validated_by_owner';
  relu.rapportProduction.openItems = [];
  const revu = `${JSON.stringify(relu, null, 2)}\n`;
  const { texte, inchange } = integrer(revu, recu('rapport', 'production', { version: '2.5.1' }));
  assert.equal(inchange, false);
  const apres = JSON.parse(texte);
  assert.deepEqual(apres.rapportProduction, { ...relu.rapportProduction, delivery: { ...relu.rapportProduction.delivery, version: '2.5.1' } });
  assert.equal(integrer(texte, recu('rapport', 'production', { version: '2.5.1' })).inchange, true);
  assert.equal(integrer(revu, recu('rapport', 'production', { version: '2.5.1', sourceSha: 'b'.repeat(40) })).inchange, true);
});

test('UNI : le reçu de préproduction est lié au lancement, au commit et à l’empreinte', () => {
  const preuve = recu('uni', 'preproduction');
  const env = { GITHUB_SHA: preuve.sourceSha, UNI_SHA256: preuve.artifactSha256, PREPROD_RUN_ID: '999' };
  verifierPromotionUni(preuve, env);
  for (const delta of [{ application: 'rapport' }, { cible: 'production' }, { sourceSha: 'b'.repeat(40) },
    { artifactSha256: 'd'.repeat(64) }, { lancement: preuve.lancement + '1' }, { contenu: 'privé' }]) {
    assert.throws(() => verifierPromotionUni({ ...preuve, ...delta }, env));
  }
  assert.equal(integrer(suiviReel, recu('uni', 'production')).cle, 'uniProduction');
});
