---
project: avereo
document_type: deployment-guide
title: Livraison O2Switch par SSH — applications AVEREO et module Drupal
status: active
version: git
created: 2026-12-01
updated: 2026-12-11
owner: jpdandin
tags: [avereo, deploiement, o2switch, securite]
---

# Livraison O2Switch par SSH — applications AVEREO et module Drupal

Ce document remplace, pour CONNECT, Rapport, Coupe, Passeport Immo et le module Drupal (et depuis le 11/12/2026
Thermo, Drone, Recherche et Projet), les sections FTPS et mot de passe de
[o2switch-deployment.md](o2switch-deployment.md). Il reprend le modèle éprouvé par Vision
(`architecture-v1/avereo-app-vision/docs/deploiement-mutualise.md`).

## 1. Pourquoi

Constats de l'audit de mise en production du 01/12/2026 :

- **B1** : depuis la double authentification cPanel, l'API refuse le mot de passe (HTTP 401). Les workflows de production ne pouvaient plus livrer.
- **B4** : le mot de passe cPanel complet était un secret de dépôt, utilisable depuis n'importe quelle branche.
- **B5** : le script FTPS supprimait d'abord tout fichier distant absent du build, `.well-known/` compris, puis publiait fichier par fichier.
- **N10** : clé SSH du serveur non vérifiée, contrôles HTTPS tolérant un certificat invalide.
- **N11** : le jeton ne suffisait pas, car le mot de passe restait prioritaire.
- **N13** : sondes de santé « vertes » même avec une configuration incomplète.

Le serveur FTP présente en outre une chaîne de certificats non validable (constat du 26/11/2026).

## 2. Fonctionnement

Workflows : `deploy-connect-o2switch.yml`, `deploy-rapport-o2switch.yml`, `deploy-coupe-o2switch.yml` et `deploy-passeport-immo-o2switch.yml`, qui appellent `_livraison-o2switch.yml`. Scripts : `.github/scripts/o2switch/`.
Depuis le 11/12/2026 : `deploy-thermo-o2switch.yml`, `deploy-drone-o2switch.yml`, `deploy-recherche-o2switch.yml` et
`deploy-projet-o2switch.yml` (voir [leur première livraison](#thermo-drone-recherche-et-projet-première-livraison)).

| Étape | Préproduction | Production |
|---|---|---|
| Branche | toute branche | `main` uniquement, et phrase `DEPLOYER <APPLICATION> EN PRODUCTION` |
| Paquet | construit et testé **sans secret** (`construire.sh`), empreinte SHA-256 enregistrée | **pas de reconstruction** : paquet d'une préproduction réussie sur le **même commit**, ou sur un commit antérieur si [seuls les suivis de livraison ont changé](#promotion-après-un-reçu), empreinte revérifiée |
| Environnement GitHub | `<application>-preprod` | `<application>` |
| Racine du site | résolue par l'API cPanel (jeton), puis comparée à la valeur attendue (`connect-preprod.avereo.fr/public`, `rapport-preprod.avereo.fr`…) | même contrôle (`connect.avereo.fr/public`, `rapport.avereo.fr`, `passeport-immo.avereo.fr/public`…) |
| Accès SSH | autorisation temporaire du runner (jeton, port 22, entrante), retirée à la fin | idem |
| Clé du serveur | épinglée (variable `O2SWITCH_HOST_KEY`), jamais apprise à la connexion | idem |
| Configuration privée | doit exister et être propre à la préproduction (`~/.avereo/<app>-preprod/config.php`, `~/private/connect-preprod/config.php`) : pas de repli sur la production (N03) | `~/.avereo/<app>/config.php`, `~/private/connect-production/config.php` |
| Sauvegarde | avant toute écriture, **sur le serveur** : `~/private/sauvegardes-livraison/<site>/<lancement>-<tentative>/` (droits privés, dix conservées par site). **Rien n'est envoyé sur GitHub** | idem |
| Simulation | suppressions listées, et lignes de `.htaccess` (pour Passeport Immo, aussi `.user.ini`) du serveur absentes du paquet ; **arrêt** si une suppression hors `assets/` (`autoriser_suppressions`) ou une perte de lignes (`autoriser_remplacements`) n'est pas autorisée ; adresses IP masquées | idem |
| Publication | rsync ; fichiers mis en place ensemble à la fin, anciens fichiers retirés ensuite ; jamais `.well-known/`, `cgi-bin/`, `.user.ini` (sauf Passeport Immo), `php.ini`, `error_log` | idem |
| Contrôles | HTTPS strict ; 303 vers CONNECT, 403 sans ticket, sonde de santé complète ; pour CONNECT, `status: ok` ; pour Passeport Immo, API sans session en 401 à la place de la sonde | idem |
| Reçu | si tout a réussi : artefact `recu-<application>-preproduction` et résumé du lancement | idem, `recu-<application>-production` |

**CONNECT** publie `public/`, `src/`, `bin/` et `database/` dans le dossier du site (le parent de `public/`) ; les autres dossiers (par exemple `tests/`) ne sont pas touchés. Les **migrations ne sont pas exécutées** par le workflow. Elles restent une opération manuelle, précédée d'une sauvegarde vérifiée de la base (`MEP_etape1_point_de_restauration`, N07 et N12).

**Passeport Immo** publie `public/` (la racine web) et `outils/` (les quatre scripts de migration en ligne de commande, hors racine web, droits privés). Le contenu de `public/` est le candidat contrôlé par sa CI (`package-candidate.py`). C'est la seule application dont le `.user.ini` est livré, pour ses limites d'envoi de documents. La chaîne ne publie ni la configuration privée ni les documents, qui restent dans `~/.avereo/`.

Les **migrations de Passeport Immo ne sont pas exécutées** non plus, et la nouvelle version en a besoin. Ordre : sauvegarde vérifiée de la base, puis migrations, puis livraison. En production, les scripts peuvent être lancés depuis la copie de préproduction (`~/passeport-immo-preprod.avereo.fr/outils/`) avec la configuration de production, avant la livraison : `php <script> <config.php> <base>` contrôle sans écrire, `--apply` applique. Scripts : `migrate-document-organisation.php`, `migrate-document-sharing.php`, `migrate-report-publications.php`, `migrate-report-reviews.php`.

**Garde-fou d'environnement (Passeport Immo)** : le lancement s'arrête avant tout autre travail si l'environnement GitHub visé n'existe pas ou n'a pas de relecteur obligatoire (`verifier-environnement.sh`). GitHub créerait sinon l'environnement à la volée, sans protection, et les secrets de dépôt de même nom suffiraient à publier sans approbation.

**Retour arrière** : relancer le workflow avec la même cible et `retour_run_id` = le numéro du lancement à annuler. Sa sauvegarde est republiée directement sur le serveur, après une nouvelle sauvegarde. Si le lancement a été relancé, c'est la sauvegarde de sa première tentative qui est reprise. Un dossier absent au moment de la sauvegarde n'est jamais utilisé pour effacer le site.

### Livraison AVEREO Global (préproduction)

`deploy-global-o2switch.yml` livre plusieurs applications en préproduction avec un seul lancement : **Actions → Livraison AVEREO Global**, cocher les applications parmi CONNECT, Coupe, Passeport Immo et Rapport. Les workflows par application restent disponibles.

1. **Lot à livrer** : au moins une application ; chaque environnement `<application>-preprod` existe, exige un relecteur, et le lancement n'a pas été fait par ce seul relecteur.
2. **Préparer** : tous les paquets sont construits et testés, sans secret. Un seul échec et rien n'est publié.
3. **Publier** : une application à la fois, dans l'ordre CONNECT, Coupe, Passeport Immo, Rapport, Thermo, Drone, Recherche, Projet, avec les mêmes étapes que le tableau ci-dessus. Un échec ou une approbation refusée arrête toute la suite. Chaque publication demande son approbation (« Review deployments »), au fur et à mesure, dans le même lancement.
4. **Bilan** : résumé du lancement, avec la version et le résultat de chaque application. Un lot incomplet n'est pas qualifié.

La liste des suppressions et des lignes de `.htaccess` ne s'autorise pas en bloc : si la simulation arrête une application, la livrer ensuite avec son propre workflow, après contrôle. Un retour arrière se fait aussi application par application, avec `retour_run_id` = le numéro du lancement global. Les reçus et leur intégration au suivi ne changent pas.

**Production** : pas de lancement global. Chaque application se promeut avec son workflow, qui reprend le paquet construit par le lancement global (même commit, mêmes règles). À confirmer à la première promotion.

**Dans tous les workflows de cette chaîne** (global ou par application) :

- une seule publication à la fois par application et par cible ;
- « Annuler » arrête désormais la publication en cours. L'autorisation SSH du runner est tout de même retirée. Si l'annulation tombe pendant la publication, relivrer ou revenir en arrière.

### Reçu de livraison et suivi du cockpit

Le cockpit affiche le dernier lot **déclaré** dans `architecture-v1/avereo-platform/data/suivi-livraisons.json`, pas l'état des serveurs. Une livraison réussie rédige donc son reçu (`recu.mjs produire`) : application, cible, commit du paquet, empreinte, adresse du lancement et heure. Rien d'autre, et rien n'est lu sur le serveur. Le workflow n'écrit pas dans le dépôt.

Pour l'intégrer, depuis une branche neuve à jour de `main` (le résumé du lancement donne les deux commandes avec le bon numéro) :

```powershell
gh run download <lancement> -R jpdandin44/AVEREO -n recu-<application>-<cible> -D ../recu-<lancement>
```

```powershell
node .github/scripts/o2switch/recu.mjs integrer ../recu-<lancement>/recu.json
```

La commande remplace un seul bloc, fixe pour chaque application et chaque cible. Les points ouverts déjà notés sont conservés : retirer à la relecture ceux qui sont réglés. Un reçu plus ancien que le bloc est refusé. Ouvrir ensuite une PR qui ne modifie que le suivi, **sans entrée de changelog**. Après la fusion, l'envoi des suivis au cockpit reste manuel.

| Bloc | Application, cible | Registre privé du cockpit |
|---|---|---|
| `connectSshPreproduction` | CONNECT, préproduction | déjà inscrit |
| `connectProduction` | CONNECT, production | **à inscrire** à la première livraison |
| `rapportPreproduction` | Rapport, préproduction | déjà inscrit |
| `rapportProduction` | Rapport, production | **à inscrire** à la première livraison |
| `coupePreproduction` | Coupe, préproduction | déjà inscrit |
| `coupeProduction` | Coupe, production | déjà inscrit |
| `passeportImmoPreproduction` | Passeport Immo, préproduction | **à inscrire** à la première livraison |
| `passeportImmoProduction` | Passeport Immo, production | **à inscrire** à la première livraison |
| `thermo…`, `drone…`, `recherche…`, `projet…` (`Preproduction` et `Production`) | les quatre applications ajoutées | **à inscrire** à la première livraison |

Pour les blocs à inscrire, la commande d'intégration affiche la ligne à ajouter à `construire-registre.mjs`. Ensuite, plus aucune ligne n'est nécessaire.

#### Consignation automatique

Après chaque lancement de livraison, le workflow « Journal des livraisons » consigne aussi le reçu sur la branche `suivi/recus`, sans PR. Une fois la [lecture activée sur le cockpit](../architecture-v1/avereo-app-projet/docs/consignation-versions.md), les commandes ci-dessus et l'envoi manuel ne sont plus nécessaires pour les livraisons. Elles restent le mode de secours.

#### Promotion après un reçu

La production accepte une préproduction réussie sur un commit antérieur si les seuls fichiers différents sont les suivis de livraison : `architecture-v1/avereo-platform/data/suivi-livraisons.json` et `architecture-v1/avereo-platform/docs/livraisons-*.md`. Ils n'entrent dans aucun paquet. Le reçu de préproduction peut donc être fusionné avant la production (choix du responsable, 05/12/2026).

Toute autre différence, changelog compris, refuse la production et le message nomme les fichiers : relivrer alors la préproduction. La règle porte sur le contenu : une préproduction livrée depuis une branche est aussi promouvable après fusion si `main` n'en diffère que par ces fichiers, ou pas du tout. Le reçu de production désigne le commit qui a construit le paquet.

### Dépôt public : ce qui ne doit pas sortir du serveur

Le dépôt est public : ses artefacts sont téléchargeables par tout utilisateur GitHub, et ses journaux lisibles. La première préproduction de CONNECT (05/12/2026) avait enregistré en artefact la racine web, dont des copies de `.htaccess` contenant des adresses IP ; l'artefact et les journaux ont été supprimés. Depuis, les seuls artefacts de la livraison commune sont le paquet construit depuis le dépôt et le reçu (un fichier dont chaque champ est contrôlé par son format), une règle de CI l'impose, et les noms ou lignes affichés par la simulation ont leurs adresses IP masquées. Le workflow du module Drupal garde lui aussi sa sauvegarde sur le serveur.

**Non traité ici** : le workflow de Vision envoie encore la sauvegarde de sa racine web en artefact.

### Protections de CONNECT

`architecture-v1/avereo-app-connect/backend/public/.htaccess` refuse désormais les fichiers cachés, `error_log` et les `.bak`, et redirige HTTP vers HTTPS (hors `.well-known/`). La préproduction portait ces protections, ajoutées à la main, avec `SSLRequireSSL` (refus du HTTP) et `SetEnv AVEREO_PRIVATE_CONFIG`. La redirection remplace `SSLRequireSSL` : l'authentification HTTP Basic qui le justifiait n'est plus en place. `SetEnv` est inutile, car `public/index.php` retrouve la configuration privée d'après la racine web. La production répondait en HTTP simple au 05/12/2026 : elle redirigera désormais.

**Module Drupal** (`deploy-drupal-identity-bridge-o2switch.yml`) : même transport (jeton, port 22, clé épinglée, rsync), racine fixe `public_html`, sauvegarde et retour automatique inchangés.

### Thermo, Drone, Recherche et Projet : première livraison

Applications statiques derrière le sas CONNECT, sans base de données. La chaîne exige un relecteur sur
leurs deux environnements et la configuration privée de la cible. Elle n'a pas de sonde de santé :
**le secret de lancement ne se vérifie qu'en ouvrant l'application depuis CONNECT**.

À préparer par le responsable, pour chaque application `<app>` et chaque cible (`<app>-preprod`, puis `<app>`) :

1. **cPanel, Domaines** : le sous-domaine, racine `<sous-domaine>` (pas `public/`), avec HTTPS. En préproduction,
   ceux de Thermo, Drone et Projet existent déjà ; `recherche-preprod` est à créer. Les quatre sous-domaines
   de production sont à créer.
2. **Configuration privée** `~/.avereo/<app>[-preprod]/config.php` (droits 600) : `environment`,
   `connect_portal_url`, `connect_launch_secret` (propre à l'application et à la cible, 32 caractères aléatoires
   au moins) et `connect_launch_nonce_directory` (dossier privé existant).
3. **Configuration CONNECT** de la même cible : `APP_LAUNCH_<APP>_URL=https://<sous-domaine>/connect/entry.php`
   et `APP_LAUNCH_<APP>_SECRET` (le même secret), puis vérifier la ligne de catalogue et les droits
   (`bin/manage-catalog.php`).
4. **GitHub, Environments** : `<app>-preprod` et `<app>`, avec les six secrets du tableau 3.2 et un relecteur
   obligatoire. `thermo`, `drone` et `projet` existent déjà **sans protection** et avec d'anciens secrets :
   ajouter le relecteur, limiter à `main`, compléter les secrets.

La première simulation d'une cible installée à la main peut lister des suppressions ou des lignes de
`.htaccess` : les comparer sur le serveur avant de relancer avec les autorisations. Pour Projet, le dossier
`developpements/` n'est ni publié ni supprimé, et le planning de production
(`~/.avereo/projet/planning.php`) démarre vide : rien n'est repris de la préproduction.

**Saisie unique (UNI) hors chaîne** : son `private/app.html` contient des modèles privés, qui ne doivent pas
passer par le dépôt public. La préproduction se remplace comme documenté dans
`architecture-v1/avereo-app-saisie-unique/docs/procedure-remplacement-preproduction.md` ; la production se
fait par copie sur le serveur du candidat recetté en préproduction. **Vision** garde son propre workflow
(`deploy-vision-o2switch.yml`).

## 3. Réglages à faire par le responsable (une fois)

### 3.1 cPanel (Terminal, connecté vous-même)

1. **Jeton d'API dédié**. La page « Gérer les jetons d'API » est cassée chez O2Switch ; passer par la commande :
   `uapi Tokens create_full_access name=github-livraison-apps`
   Noter le jeton affiché : il ne sera plus montré. Un jeton distinct de celui de Vision peut être révoqué seul.
2. **Clé du serveur SSH** : `cat /etc/ssh/ssh_host_ed25519_key.pub`. Garder les deux premiers champs (`ssh-ed25519 AAAA…`), sans le commentaire final.
3. **Liste blanche SSH** : garder au moins une place libre (5 au maximum).

### 3.2 GitHub (Settings → Environments, Settings → Variables)

| Environnement | Secrets | Protection |
|---|---|---|
| `connect`, `rapport`, `coupe` (production) | `CPANEL_USERNAME`, `CPANEL_SERVER`, `CPANEL_API_TOKEN`, `O2SWITCH_HOST`, `O2SWITCH_USER`, `O2SWITCH_SSH_KEY` | branches : `main` uniquement ; relecteur obligatoire : le second compte ; interdire l'auto-approbation |
| `connect-preprod`, `rapport-preprod`, `coupe-preprod` (à créer) | mêmes secrets | toutes branches ; relecteur obligatoire **recommandé** : les secrets donnent accès à tout le compte cPanel, préproduction comprise |

**Passeport Immo (à créer avant sa première livraison)** : les environnements `passeport-immo-preprod` et `passeport-immo`, avec les mêmes six secrets, un **relecteur obligatoire sur les deux**, et la branche `main` uniquement pour la production. Sans cela, le lancement est refusé.

Variable de dépôt : `O2SWITCH_HOST_KEY` = la ligne relevée en 3.1.2 (information publique, pas un secret).

Les workflows d'appel transmettent les secrets au modèle commun (`secrets: inherit`). Sans cela, le modèle réutilisable ne voit aucun secret, pas même ceux de son environnement (constat du premier lancement, 01/12/2026). Un secret d'environnement est prioritaire sur un secret de dépôt de même nom. Tant que les secrets de dépôt existent, l'absence d'un secret d'environnement serait donc comblée sans bruit par celui du dépôt : d'où l'intérêt de les supprimer une fois la migration faite.

`O2SWITCH_SSH_KEY` : clé privée **sans phrase de passe** (un workflow ne peut pas en saisir : `ssh-add` échoue). Une clé dédiée à la livraison, révocable seule, est recommandée : `ssh-keygen -t ed25519 -C github-livraison-apps`, puis import et autorisation de la clé publique dans cPanel → Accès SSH → Gérer les clés SSH (autoriser la clé importée ne suffit pas à l'ajouter : il faut cliquer sur « Autoriser »). cPanel garde alors une copie de la clé privée dans `~/.ssh` si elle est collée à l'import : la supprimer ensuite. Le lancement affiche l'empreinte publique de la clé chargée, à comparer à `~/.ssh/authorized_keys`. L'ancienne clé de Vision peut aussi servir. Le workflow commun ne lit **que** des secrets d'environnement. Après une première livraison réussie de chaque application, supprimer le secret de dépôt `CPANEL_PASSWORD` s'il ne sert plus. Projet, Thermo, Drone et Recherche l'utilisent encore : leurs workflows restent à convertir avant leur ouverture en production.

## 4. Première utilisation (ordre conseillé)

1. Réglages 3.1 et 3.2.
2. **À VÉRIFIER** : présence de `~/.avereo/rapport-preprod/config.php`, `~/.avereo/coupe-preprod/config.php` et `~/private/connect-preprod/config.php`. Sinon, le lancement s'arrête sans rien publier.
3. Préproduction de chaque application, depuis `main` : relire la simulation dans le résumé du lancement. La préproduction a été mise à jour à la main jusqu'ici, des écarts sont donc attendus. Comparer sur le serveur, puis relancer avec `autoriser_suppressions` et, si besoin, `autoriser_remplacements`, puis faire la recette. Pour CONNECT préproduction sont attendus : 19 copies `.bak` à supprimer, et la perte de `SetEnv` et `SSLRequireSSL` dans `public/.htaccess`.
4. Production, sur le même commit (ou après fusion du seul [reçu](#reçu-de-livraison-et-suivi-du-cockpit) de préproduction), avec la phrase de confirmation et l'approbation du second compte.

**Constats du premier essai (Coupe, 01/12/2026)** : la sonde de santé exige `authConfigured:true`. La configuration `~/.avereo/coupe-preprod/config.php` imposait encore l'ancien mode `auth_mode = drupal_oauth` et a dû passer à `connect_gateway`, comme en production. Les `error_log` créés par le serveur dans les sous-dossiers ne sont jamais supprimés. Une préproduction qui diffère de la production par sa configuration est donc détectée par les contrôles, avant la promotion.

**Décisions à prendre avant la première livraison en production** :

- La production a 3 à 4 mois de retard sur `main` (79 commits pour CONNECT, 124 pour Rapport). La première livraison apportera toutes ces évolutions : la recette en préproduction est indispensable.
- Le paquet Rapport construit depuis `main` **contient RGA** (`rga/`), absent aujourd'hui de la production. Sa passerelle est celle de `main`, déjà corrigée (PR 224).
- CONNECT : migrations éventuelles à appliquer à la main, après sauvegarde de la base.

**Passeport Immo, première livraison** : à faire après les environnements ci-dessus.

- **À VÉRIFIER** à la préproduction : racine web `passeport-immo-preprod.avereo.fr/public` et configuration `~/.avereo/passeport-immo-preprod/config.php` (chemins documentés par l'application), lignes de `.htaccess` ou `.user.ini` ajoutées à la main sur le serveur, fichiers du serveur absents du paquet.
- Production : la version en ligne est ancienne. Migrations, réglages et raccordement aux droits CONNECT sont à préparer avant la livraison.

## 5. Limites

- Un seul compte cPanel sert la préproduction et la production : une fuite des secrets de préproduction donne accès à la production. La protection des environnements (3.2) est la barrière principale.
- La publication n'est pas strictement atomique. La mise en place groupée réduit la fenêtre d'incohérence sans la supprimer (N09).
- Le paquet de préproduction est conservé 30 jours : au-delà, il faut relivrer la préproduction avant de promouvoir.
- Les sauvegardes restent sur le même hébergement : elles servent au retour arrière, pas à la reprise après sinistre.
- Un retour arrière ne produit pas de reçu : le suivi montre encore la version annulée jusqu'à correction à la main.
- Le reçu est conservé 90 jours. S'il n'a pas pu être rédigé, le lancement reste réussi et affiche une erreur : consigner la livraison à la main.
- Un retour arrière en préproduction compte comme une préproduction réussie alors qu'il n'a pas de paquet : si la production le retient, elle s'arrête au téléchargement. Relivrer la préproduction.
- La simulation ne compare que les `.htaccess` (et le `.user.ini` de Passeport Immo) ligne à ligne : un autre fichier modifié à la main sur le serveur est remplacé sans alerte, et reste récupérable dans la sauvegarde.

## Liste blanche SSH pleine

O2Switch limite la liste à 5 adresses. Quand elle est pleine, l'étape « Autoriser temporairement SSH » :

1. attend jusqu'à 10 minutes si un autre lancement de livraison est en cours, sans rien retirer ;
2. sinon retire les adresses restées des runners GitHub (plages `actions` de `api.github.com/meta`), puis réessaie une fois ;
3. s'il n'y a aucune adresse GitHub à retirer, s'arrête en demandant de libérer une place dans cPanel > Autorisation SSH.

Les adresses qui ne viennent pas de GitHub ne sont jamais retirées, et aucune adresse de la liste n'est écrite dans les journaux, qui sont publics. Si GitHub ne permet pas de vérifier les lancements en cours, rien n'est retiré. Vision garde son propre script, sans ce nettoyage.
