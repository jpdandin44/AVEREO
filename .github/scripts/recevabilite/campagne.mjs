// Campagne de recevabilité de la préproduction : un compte de test dédié se connecte comme un
// utilisateur, ouvre chaque application depuis CONNECT et exerce ses fonctions critiques.
// Elle n'écrit que des données marquées RECETTE-AUTO, qu'elle efface avant de terminer.
// Usage (GitHub Actions) : APPLICATIONS='["connect","rapport"]' COMMIT_ATTENDU=<sha>
//   RECETTE_IDENTIFIANT=… RECETTE_MOT_DE_PASSE=… node campagne.mjs
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const DOMAINE = 'avereo.fr';
export const MARQUE = 'RECETTE-AUTO';

// Codes du catalogue CONNECT ouverts par chaque application livrée. « facultatifs » : droit
// nominatif, signalé s'il manque au compte de test sans rendre l'application irrecevable.
export const APPLICATIONS = {
  connect: { nom: 'CONNECT', codes: [] },
  rapport: { nom: 'Rapport', codes: ['rapport', 'rga'], facultatifs: ['rapport-light'] },
  coupe: { nom: 'Coupe', codes: ['coupe'] },
  'passeport-immo': { nom: 'Passeport Immo', codes: ['passeport-immo'] },
  thermo: { nom: 'Thermo', codes: ['thermo'] },
  drone: { nom: 'Drone', codes: ['drone'] },
  recherche: { nom: 'Recherche', codes: ['recherche'] },
  projet: { nom: 'Projet', codes: ['projet'] },
  vision: { nom: 'AVEREO Vision', codes: ['vision'] },
  uni: { nom: 'AVEREO UNI', codes: ['uni'], sansVersion: true },
};

export const site = (application) => `https://${application}-preprod.${DOMAINE}`;

// L'hébergeur limite le débit par adresse (HTTP 429) : pause entre deux appels, reprises espacées.
export const PAUSE_MS = 1500;
export const REPRISES = 4;
export const patienter = (ms) => new Promise((fin) => setTimeout(fin, ms));

/** Délai avant reprise d'une réponse 429/503 : Retry-After s'il est donné (plafonné), sinon croissant. */
export function delaiReprise(essai, retryAfter) {
  const secondes = Number.parseInt(retryAfter ?? '', 10);
  if (Number.isFinite(secondes) && secondes >= 0) return Math.min(secondes, 60) * 1000;
  return 5000 * 2 ** essai;
}
export const aReprendre = (status) => status === 429 || status === 503;

/** Code d'erreur que CONNECT place dans l'adresse quand il refuse un retour de connexion. */
/** Étape du parcours de connexion, sans paramètre d'adresse (jetons, codes OAuth). */
export function etape(adresse, status) {
  const url = new URL(adresse);
  return `${url.hostname.split('.')[0]}${url.pathname} ${status}`;
}

/** Code d'erreur d'une réponse JSON de CONNECT (`{"error":{"code":…}}`), sinon chaîne vide. */
export function codeErreurJson(texte) {
  try {
    const code = JSON.parse(texte)?.error?.code ?? '';
    return /^[A-Z0-9_]{1,64}$/.test(code) ? code : '';
  } catch { return ''; }
}

export function erreurRetour(adresse) {
  const code = new URL(adresse).searchParams.get('auth_error') ?? '';
  return /^[A-Z0-9_]{1,64}$/.test(code) ? code : (code ? 'code illisible' : '');
}

/** Liste des applications à contrôler, dans l'ordre de livraison ; CONNECT toujours en tête. */
export function selection(brut) {
  let liste = [];
  try { liste = JSON.parse(brut || '[]'); } catch { throw new Error('APPLICATIONS doit être une liste JSON.'); }
  if (!Array.isArray(liste)) throw new Error('APPLICATIONS doit être une liste JSON.');
  const inconnues = liste.filter((a) => !Object.hasOwn(APPLICATIONS, a));
  if (inconnues.length) throw new Error(`Application inconnue : ${inconnues.join(', ')}`);
  const choisies = liste.length ? liste : Object.keys(APPLICATIONS);
  return Object.keys(APPLICATIONS).filter((a) => a === 'connect' || choisies.includes(a));
}

/** Le commit publié (version.json) doit être celui de la campagne. */
export function commitConforme(publie, attendu) {
  if (!attendu) return true;
  const court = String(publie ?? '').toLowerCase();
  return court.length >= 7 && String(attendu).toLowerCase().startsWith(court);
}

/** Verdict par application : recevable seulement si aucun contrôle obligatoire n'échoue. */
export function verdicts(resultats) {
  const parApplication = new Map();
  for (const r of resultats) {
    const ligne = parApplication.get(r.application) ?? { application: r.application, controles: [], recevable: true };
    ligne.controles.push(r);
    if (!r.ok && !r.avertissement) ligne.recevable = false;
    parApplication.set(r.application, ligne);
  }
  // Sans session CONNECT, aucune autre application n'a pu être réellement contrôlée.
  const connect = parApplication.get('connect');
  if (connect && !connect.recevable) for (const ligne of parApplication.values()) ligne.recevable = false;
  return [...parApplication.values()];
}

export function rapportMarkdown(lignes, contexte) {
  const total = lignes.filter((l) => l.recevable).length;
  const entete = [
    '## Campagne de recevabilité de la préproduction',
    '',
    total === lignes.length
      ? `**Préproduction recevable** : ${total} application(s) sur ${lignes.length}.`
      : `**Préproduction non recevable** : ${lignes.length - total} application(s) en échec sur ${lignes.length}. La production est refusée tant qu'une campagne réussie n'a pas validé ce commit.`,
    '',
    `${contexte.commit ? `Commit attendu : \`${contexte.commit.slice(0, 7)}\`` : 'Calibration : commit publié non vérifié'} · lancement du ${contexte.date}`,
    '',
    '| Application | Verdict | Contrôles réussis | Détail des échecs ou réserves |',
    '| --- | --- | --- | --- |',
  ];
  const corps = lignes.map((l) => {
    const echecs = l.controles.filter((c) => !c.ok).map((c) => `${c.avertissement ? 'réserve' : 'échec'} : ${c.libelle}${c.detail ? ` (${c.detail})` : ''}`);
    const nom = APPLICATIONS[l.application]?.nom ?? l.application;
    return `| ${nom} | ${l.recevable ? 'recevable' : '**non recevable**'} | ${l.controles.filter((c) => c.ok).length}/${l.controles.length} | ${echecs.join(' ; ').replaceAll('|', '/') || '-'} |`;
  });
  return [...entete, ...corps, ''].join('\n');
}

// Les détails remontés ne doivent jamais contenir d'identifiant ni de contenu de page complet.
export function resume(valeur) {
  return String(valeur ?? '').replace(/\s+/g, ' ').replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[adresse]').slice(0, 400);
}

async function campagne({ applications, commit, identifiant, motDePasse, sortie }) {
  const { chromium } = await import('playwright');
  const resultats = [];
  const navigateur = await chromium.launch();
  const contexteNav = await navigateur.newContext({ locale: 'fr-FR', ignoreHTTPSErrors: false });
  const page = await contexteNav.newPage();
  const erreursPage = [];
  page.on('pageerror', (e) => erreursPage.push(resume(e.message)));

  async function controle(application, libelle, action, { avertissement = false } = {}) {
    try {
      const detail = await action();
      resultats.push({ application, libelle, ok: true, detail: detail ? resume(detail) : '' });
      return true;
    } catch (erreur) {
      resultats.push({ application, libelle, ok: false, avertissement, detail: resume(erreur.message) });
      return false;
    }
  }
  const lireJson = async (url) => {
    for (let essai = 0; ; essai += 1) {
      await patienter(PAUSE_MS);
      const reponse = await page.request.get(url, { failOnStatusCode: false, timeout: 20000 });
      if (aReprendre(reponse.status()) && essai < REPRISES) {
        await patienter(delaiReprise(essai, reponse.headers()['retry-after']));
        continue;
      }
      if (!reponse.ok()) throw new Error(`HTTP ${reponse.status()}${aReprendre(reponse.status()) ? ' après reprises (limitation de l\'hébergeur)' : ''}`);
      return reponse.json();
    }
  };
  // Navigation avec les mêmes reprises : une page refusée par l'hébergeur est rechargée plus tard.
  const ouvrir = async (url, options) => {
    for (let essai = 0; ; essai += 1) {
      await patienter(PAUSE_MS);
      const reponse = await page.goto(url, options);
      if (reponse && aReprendre(reponse.status()) && essai < REPRISES) {
        await patienter(delaiReprise(essai, reponse.headers()['retry-after']));
        continue;
      }
      return reponse;
    }
  };
  // Requête lancée depuis la page de l'application : même origine et mêmes cookies qu'un utilisateur.
  const appeler = (url, options = {}) => page.evaluate(async ([cible, opts]) => {
    const reponse = await fetch(cible, { credentials: 'same-origin', ...opts });
    let corps = null;
    try { corps = await reponse.json(); } catch { corps = null; }
    return { status: reponse.status, corps };
  }, [url, options]);

  const connect = site('connect');
  let session = false;

  try {
    // 1. Version publiée de chaque site.
    for (const application of applications) {
      if (APPLICATIONS[application].sansVersion) continue;
      await controle(application, 'version publiée conforme au commit', async () => {
        const version = await lireJson(`${site(application)}/version.json`);
        if (!commitConforme(version.commit, commit)) throw new Error(`commit publié ${version.commit ?? 'absent'}`);
        return `${version.version ?? '?'} (${version.commit ?? '?'})`;
      });
    }

    // 2. Connexion du compte de test, par le parcours réel CONNECT → Drupal → CONNECT.
    session = await controle('connect', 'connexion du compte de test', async () => {
      if (!identifiant || !motDePasse) throw new Error('secrets RECETTE_IDENTIFIANT ou RECETTE_MOT_DE_PASSE absents');
      const accueil = await ouvrir(`${connect}/api/v1/auth/login`, { waitUntil: 'domcontentloaded', timeout: 30000 });
      if (!accueil || accueil.status() >= 400) throw new Error(`page de connexion HTTP ${accueil?.status() ?? 'sans réponse'} sur ${new URL(page.url()).hostname}`);
      if (!(await page.locator('#edit-name').count())) {
        throw new Error(`formulaire de connexion absent sur ${new URL(page.url()).hostname} (page « ${resume(await page.title())} »)`);
      }
      await page.locator('#edit-name').fill(identifiant);
      await page.locator('#edit-pass').fill(motDePasse);
      // Parcours de la page principale après l'envoi : chaque adresse traversée et son code HTTP.
      const parcours = [];
      page.on('response', (reponse) => {
        if (reponse.request().isNavigationRequest() && reponse.frame() === page.mainFrame()) parcours.push(etape(reponse.url(), reponse.status()));
      });
      const echec = async (motif) => {
        const corps = await page.locator('body').innerText().catch(() => '');
        const code = codeErreurJson(corps);
        return new Error(`${motif}${code ? ` ; code CONNECT ${code}` : ''} ; parcours : ${parcours.slice(-6).join(' > ') || 'aucune navigation'}`);
      };
      await Promise.all([page.waitForLoadState('domcontentloaded'), page.locator('#edit-submit').click()]);
      // Retour complet : le rappel /api/v1/auth/callback ouvre la session puis redirige vers l'accueil.
      const retour = (url) => url.hostname === new URL(connect).hostname && !url.pathname.startsWith('/api/v1/auth/');
      await page.waitForURL(retour, { timeout: 30000 }).catch(async () => {
        const message = await page.locator('.messages--error').first().innerText({ timeout: 2000 }).catch(() => '');
        throw await echec(message ? `refus de connexion : ${message}` : 'connexion non revenue sur l\'accueil CONNECT');
      });
      const codeErreur = erreurRetour(page.url());
      if (codeErreur) throw await echec(`CONNECT a refusé le retour de connexion : ${codeErreur}`);
      const etat = await lireJson(`${connect}/api/v1/session`);
      if (!etat.data?.authenticated) throw await echec('session CONNECT non ouverte');
      if (!etat.data?.approved) throw new Error(`compte non approuvé (${etat.data?.accountStatus ?? 'statut inconnu'})`);
    });

    let catalogue = [];
    if (session) {
      await controle('connect', 'profil du compte', async () => { await lireJson(`${connect}/api/v1/me`); });
      await controle('connect', 'catalogue des applications', async () => {
        catalogue = (await lireJson(`${connect}/api/v1/catalog`)).data ?? [];
        return `${catalogue.length} application(s)`;
      });
    }

    // 3. Chaque application : présente au catalogue, ouverte par le ticket CONNECT, page affichée.
    for (const application of applications.filter((a) => a !== 'connect')) {
      if (!session) {
        resultats.push({ application, libelle: 'ouverture depuis CONNECT', ok: false, detail: 'connexion CONNECT impossible' });
        continue;
      }
      const definition = APPLICATIONS[application];
      for (const code of [...definition.codes, ...(definition.facultatifs ?? [])]) {
        const facultatif = (definition.facultatifs ?? []).includes(code);
        await controle(application, `ouverture de « ${code} » depuis CONNECT`, async () => {
          const entree = catalogue.find((a) => a.code === code);
          if (!entree) throw new Error('absente du catalogue du compte de test (droit manquant)');
          if (!entree.available) throw new Error(`indisponible au catalogue (${entree.status})`);
          erreursPage.length = 0;
          const reponse = await ouvrir(`${connect}/api/v1/apps/${encodeURIComponent(code)}/launch`, { waitUntil: 'load', timeout: 45000 });
          const arrivee = new URL(page.url());
          if (arrivee.hostname !== new URL(site(application)).hostname) throw new Error(`arrivée sur ${arrivee.hostname}`);
          if (!reponse || reponse.status() >= 400) throw new Error(`HTTP ${reponse?.status() ?? 'sans réponse'}`);
          await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
          const texte = (await page.locator('body').innerText().catch(() => '')).trim();
          if (texte.length < 20) throw new Error('page vide');
          if (erreursPage.length) throw new Error(`erreur JavaScript : ${erreursPage[0]}`);
        }, { avertissement: facultatif });
      }
      if (application === 'rapport') await allerRetourRapport();
    }

    // 4. Déconnexion : la session de test ne reste pas ouverte.
    if (session) {
      await controle('connect', 'déconnexion', async () => {
        await ouvrir(connect, { waitUntil: 'domcontentloaded', timeout: 30000 });
        const { csrfToken } = (await lireJson(`${connect}/api/v1/session`)).data ?? {};
        const reponse = await page.request.post(`${connect}/api/v1/auth/logout`, {
          headers: { 'X-CSRF-Token': csrfToken ?? '', Origin: connect }, failOnStatusCode: false,
        });
        if (!reponse.ok()) throw new Error(`HTTP ${reponse.status()}`);
        if ((await lireJson(`${connect}/api/v1/session`)).data?.authenticated) throw new Error('session toujours ouverte');
      });
    }
  } finally {
    await navigateur.close();
  }

  // Dossier Rapport : création, relecture, recherche, modification puis suppression.
  async function allerRetourRapport() {
    const api = `${site('rapport')}/api/reports.php`;
    const reference = `${MARQUE}-${Date.now()}`;
    const dossier = (titre) => ({ titre, reference_dossier: reference, adresse_logement: 'Adresse fictive de recette',
      observations: [{ id: 'recette', observations: 'Contrôle automatique', photos: [] }] });
    let id = '';
    // Retour dans Rapport complet : Light et RGA ont leur propre session.
    const ouvert = await controle('rapport', 'retour dans Rapport pour les dossiers', async () => {
      await ouvrir(`${site('connect')}/api/v1/apps/rapport/launch`, { waitUntil: 'load', timeout: 45000 });
      if (new URL(page.url()).hostname !== new URL(site('rapport')).hostname) throw new Error(`arrivée sur ${new URL(page.url()).hostname}`);
    });
    if (!ouvert) return;
    try {
      await controle('rapport', 'création d\'un dossier', async () => {
        const r = await appeler(api, { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ report: dossier(`${MARQUE} dossier de recette`) }) });
        id = r.corps?.report?.id ?? '';
        if (r.status !== 200 && r.status !== 201) throw new Error(`HTTP ${r.status} ${r.corps?.error ?? ''}`);
        if (!/^[a-f0-9]{32}$/.test(id)) throw new Error('identifiant absent de la réponse');
      });
      if (!id) return;
      await controle('rapport', 'relecture du dossier', async () => {
        const r = await appeler(`${api}?id=${id}`);
        if (r.status !== 200 || r.corps?.report?.payload?.reference_dossier !== reference) throw new Error(`HTTP ${r.status}`);
      });
      await controle('rapport', 'dossier retrouvé dans la liste', async () => {
        const r = await appeler(`${api}?limit=100&q=${encodeURIComponent(reference)}`);
        if (r.status !== 200 || !(r.corps?.reports ?? []).some((d) => d.id === id)) throw new Error(`HTTP ${r.status}`);
      });
      await controle('rapport', 'modification du dossier', async () => {
        const titre = `${MARQUE} dossier modifié`;
        const r = await appeler(api, { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, report: dossier(titre) }) });
        if (r.status >= 300) throw new Error(`HTTP ${r.status} ${r.corps?.error ?? ''}`);
        const relu = await appeler(`${api}?id=${id}`);
        if (relu.corps?.report?.payload?.titre !== titre) throw new Error('modification non relue');
      });
    } finally {
      if (id) {
        await controle('rapport', 'suppression du dossier de recette', async () => {
          const r = await appeler(`${api}?id=${id}`, { method: 'DELETE' });
          if (r.status !== 200 || r.corps?.deleted !== true) throw new Error(`HTTP ${r.status}`);
          if ((await appeler(`${api}?id=${id}`)).status !== 404) throw new Error('dossier encore présent');
        });
      }
    }
  }

  return resultats;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const sortie = resolve(process.env.SORTIE || 'recevabilite');
  mkdirSync(sortie, { recursive: true });
  try {
    const applications = selection(process.env.APPLICATIONS);
    const commit = (process.env.COMMIT_ATTENDU || '').trim();
    const resultats = await campagne({ applications, commit, identifiant: process.env.RECETTE_IDENTIFIANT,
      motDePasse: process.env.RECETTE_MOT_DE_PASSE, sortie });
    const lignes = verdicts(resultats);
    const markdown = rapportMarkdown(lignes, { commit, date: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC' });
    writeFileSync(`${sortie}/verdicts.json`, `${JSON.stringify({ commit, lignes }, null, 2)}\n`);
    writeFileSync(`${sortie}/rapport.md`, markdown);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
    console.log(markdown);
    if (lignes.some((l) => !l.recevable)) process.exitCode = 1;
  } catch (erreur) {
    console.error(`Campagne interrompue : ${erreur.message}`);
    process.exitCode = 1;
  }
}
