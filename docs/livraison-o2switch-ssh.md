---
project: avereo
document_type: deployment-guide
title: Livraison O2Switch par SSH — applications AVEREO et module Drupal
status: active
version: git
created: 2026-12-01
updated: 2026-12-23
owner: jpdandin
tags: [avereo, deploiement, o2switch, securite]
---

# Livraison O2Switch par SSH — applications AVEREO et module Drupal

La [vérification du menu et des versions](../architecture-v1/avereo-platform/docs/versionnage.md#vérification-de-la-livraison) fait partie des dix constructions avant prise d’empreinte. La livraison Projet préserve le cockpit installé séparément. Vérifier [son entrée depuis le planning](../architecture-v1/avereo-app-projet/docs/preproduction-developpements.md#entrée-du-planning) avec les droits de recette.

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

Les dix workflows individuels utilisent [le modèle commun](../.github/workflows/_livraison-o2switch.yml). Le lancement global s'en sert pour construire les paquets, puis publie lui-même avec [lot.sh](../.github/scripts/o2switch/lot.sh), qui appelle les mêmes scripts. Les scripts sont dans `.github/scripts/o2switch/`. Ce tableau décrit le circuit standard. Les [particularités de Vision](#avereo-vision) et [le fichier privé UNI](#avereo-uni) sont détaillés ci-dessous.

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
| Contrôles | HTTPS strict ; 303 vers CONNECT, 403 sans ticket, sonde de santé complète ; pour CONNECT, `status: ok` ; pour Passeport Immo, API sans session en 401 à la place de la sonde ; un 503 juste après la publication est retenté pendant 30 s environ, un 503 durable reste un échec | idem |
| Reçu | si tout a réussi : artefact `recu-<application>-preproduction` et résumé du lancement | idem, `recu-<application>-production` |

**CONNECT** publie `public/`, `src/`, `bin/` et `database/` dans le dossier du site (le parent de `public/`) ; les autres dossiers (par exemple `tests/`) ne sont pas touchés. Les **migrations ne sont pas exécutées** par le workflow. Elles restent une opération manuelle, précédée d'une sauvegarde vérifiée de la base (`MEP_etape1_point_de_restauration`, N07 et N12).

**Passeport Immo** publie `public/` (la racine web) et `outils/` (les quatre scripts de migration en ligne de commande, hors racine web, droits privés). Le contenu de `public/` est le candidat contrôlé par sa CI (`package-candidate.py`). C'est la seule application dont le `.user.ini` est livré, pour ses limites d'envoi de documents. La chaîne ne publie ni la configuration privée ni les documents, qui restent dans `~/.avereo/`.

Les **migrations de Passeport Immo ne sont pas exécutées** non plus, et la nouvelle version en a besoin. Ordre : sauvegarde vérifiée de la base, puis migrations, puis livraison. En production, les scripts peuvent être lancés depuis la copie de préproduction (`~/passeport-immo-preprod.avereo.fr/outils/`) avec la configuration de production, avant la livraison : `php <script> <config.php> <base>` contrôle sans écrire, `--apply` applique. Scripts : `migrate-document-organisation.php`, `migrate-document-sharing.php`, `migrate-report-publications.php`, `migrate-report-reviews.php`.

**Protection des dix applications.** Le [contrôle commun](../.github/scripts/o2switch/global.mjs) s’exécute avant de présenter une livraison à l’approbation, y compris pour un retour arrière. Il exige un environnement existant, un relecteur nominatif distinct du compte de lancement, l’interdiction de l’auto-approbation et du contournement administrateur. En production, la seule règle admise est la branche `main`. Une règle de tag du même nom est refusée. Le lancement global vérifie aussi la sélection et l'environnement `lot-preprod` avant toute préparation. Un contrôle illisible ou incomplet bloque la livraison.

**Retour arrière** : relancer le workflow avec la même cible et `retour_run_id` = le numéro du lancement à annuler. Sa sauvegarde est republiée directement sur le serveur, après une nouvelle sauvegarde. Si le lancement a été relancé, c'est la sauvegarde de sa première tentative qui est reprise. Un dossier absent au moment de la sauvegarde n'est jamais utilisé pour effacer le site.

### Livraison AVEREO Global

Ouvrir **Actions → Livraison AVEREO Global**, choisir la branche revue, puis cocher les applications ou **Toutes les applications**. [Le sélecteur](../.github/scripts/o2switch/global.mjs) fixe l'ordre. **Une seule approbation engage tout le lot** : pour exclure une application, la décocher avant de lancer.

1. Choisir la cible. Le lancement vérifie la sélection et l'environnement du lot, `lot-preprod` ou `lot-prod`. Utiliser un compte de lancement différent du compte d'approbation. Si UNI est dans le lot, fournir l'empreinte publique du candidat préparé en privé.
2. GitHub prépare les paquets publics sans secret et teste la version générique d'UNI. Une sélection de Recherche exige aussi un domaine accessible en HTTPS. Si une préparation échoue, aucune approbation n'est demandée.
3. Relire la révision et les versions dans le résumé **Lot à approuver**, puis approuver une fois via **Review deployments**.
4. Une seule tâche contrôle toutes les applications sur le serveur : racine du site, configuration privée, empreinte du paquet ou du candidat UNI, suppressions et pertes de réglages. Toutes les anomalies sont listées. S'il y en a une, rien n'est publié.
5. Elle publie ensuite dans l'ordre CONNECT → Coupe → Passeport Immo → Rapport (Full, Light et RGA) → Thermo → Drone → Recherche → Projet → Vision → UNI. Chaque application est sauvegardée, publiée, puis contrôlée. Le premier échec arrête la suite ; les applications déjà livrées restent installées et gardent leur reçu.
6. Le bilan nomme les applications à relancer. Conserver le numéro du lancement pour un éventuel retour individuel.
7. En préproduction, la [campagne de recevabilité](recevabilite-preproduction.md) se lance ensuite d'elle-même sur les applications publiées, sans nouvelle approbation. Son verdict s'affiche dans le résumé du lancement.

Une exception pour une suppression ou un remplacement se décide dans le workflow individuel de l'application, après examen de la simulation.

**En production**, trois différences :

- le lancement part de `main`, avec la phrase exacte `DEPLOYER LE LOT EN PRODUCTION` ;
- aucun paquet n'est reconstruit : chacun vient d'une [préproduction réussie](#promotion-après-un-reçu), validée par une [campagne de recevabilité](recevabilite-preproduction.md) réussie. S'il en manque une seule, aucune approbation n'est demandée. UNI reprend le fichier installé en préproduction, avec la même empreinte ;
- les **migrations de CONNECT, Passeport Immo et Vision ne sont pas exécutées**. Les traiter et vérifier la sauvegarde de la base avant d'approuver.

**Environnements `lot-preprod` et `lot-prod`, à créer une fois par le responsable** : les six secrets de la cible du [tableau des environnements](#32-github-settings--environments-settings--variables), un relecteur distinct, l'auto-approbation et le contournement administrateur interdits. `lot-prod` n'autorise que la branche `main`. Sans l'environnement de la cible, le lancement global s'arrête avant de construire.

**Promotion** : un déploiement `lot-preprod` qualifie une application pour la production si son reçu existe dans ce lancement. UNI exige en plus que le lot entier ait réussi.

#### Contrôle des dix paquets en CI

Le [workflow de contrôle](../.github/workflows/ci-paquets.yml) construit les dix applications sur chaque PR et à chaque mise à jour de `main`. Les travaux sont indépendants. Une erreur laisse les neuf autres contrôles se terminer. Le [test de la matrice](../.github/scripts/tests/o2switch-global.test.mjs) compare les applications à l’ordre du [sélecteur de livraison](../.github/scripts/o2switch/global.mjs).

Chaque travail exécute [la construction de livraison](../.github/scripts/o2switch/construire.sh) sur un poste GitHub temporaire. Vision utilise MySQL jetable. Le dépôt est accessible en lecture seule. La CI ne reçoit aucun secret de livraison, ne cible aucun environnement et ne conserve aucune archive. Le résumé indique la révision et l’empreinte des neuf paquets publics. Pour UNI, seul le fichier générique est construit et contrôlé. Il est refusé si des modèles ou des réglages privés y sont injectés. Préparer séparément [le candidat privé UNI](#avereo-uni) pour le commit de livraison.

Le [filtre commun](../.github/scripts/o2switch/verifier-paquet.sh) refuse les liens et les fichiers spéciaux. Il recherche les fichiers d’environnement, les clés, les certificats et les fichiers `config.php` sans distinction de casse. Deux fichiers de code sont obligatoires chacun dans son application, uniquement au chemin indiqué.

| Application | Chemin exact dans le paquet | Source du commit |
| --- | --- | --- |
| CONNECT | `src/Config.php` | [Classe de lecture de l’environnement](../architecture-v1/avereo-app-connect/backend/src/Config.php) |
| Vision | `racine/api/lib/config.php` | [Chargeur des paramètres privés](../architecture-v1/avereo-app-vision/frontend/public/api/lib/config.php) |

Chaque fichier doit être ordinaire, non vide et identique octet par octet au fichier Git de la révision contrôlée (`GITHUB_SHA`, ou `HEAD` en local). Une référence introuvable, un changement de casse ou un autre emplacement bloque le paquet. Relire le code source lors de toute modification de ces fichiers. Pour reproduire le contrôle localement, conserver les fins de ligne du commit. Les contrôles et les approbations de la livraison réelle restent distincts de cette CI.

#### Rapport et RGA

Le répertoire `/rga/` est construit et sauvegardé avec Rapport. Une seule case fournit une seule version et un seul retour arrière. Les contrôles vérifient les fichiers protégés à la construction et le refus des entrées directes Light et RGA en préproduction. Vérifier ensuite les lancements par les tuiles avec les comptes autorisés. Le [droit RGA](../architecture-v1/avereo-app-rapport/api/rga.md) reste distinct de Full et Light.

#### Recherche et le catalogue CONNECT

Cocher Recherche ne crée aucune tuile. Avant une première livraison, suivre les [prérequis du site](#thermo-drone-recherche-et-projet--première-livraison). Vérifier séparément le catalogue, les habilitations de l’organisation, les accès du compte et les éventuels filtres de profil. L’URL d’entrée et la clé doivent correspondre à la configuration privée de la cible. Le contrôle HTTPS préalable ne vérifie ni la clé ni le catalogue. Toute activation relève d’une décision distincte. Vérifier le lancement réel avec un compte habilité et le refus pour un compte sans droit.

#### AVEREO Vision

La [CI Vision](../.github/workflows/ci-vision.yml) vérifie aussi le paquet avec les [règles communes](#contrôle-des-dix-paquets-en-ci) et les tests sur base temporaire.

Le workflow individuel `deploy-vision-o2switch.yml` et le lancement global utilisent le même modèle de construction et les mêmes scripts de publication. Le candidat conserve les tests PHP, MySQL jetable et Node, les contrôles du dossier privé de médias et les tests HTTPS propres à Vision. Les sauvegardes demeurent sur le serveur. Les migrations sont exclues du lancement global et désactivées par défaut en individuel. Avant une migration autorisée, vérifier la sauvegarde de la base et les accès dédiés. Un retour de fichiers ne restaure aucune donnée métier. Pour Vision, la production exige le commit exact de préproduction, y compris si seuls les suivis ont évolué.

#### AVEREO UNI

1. Préparer sur un poste privé la version de [Saisie unique](../architecture-v1/avereo-app-saisie-unique/docs/procedure-remplacement-preproduction.md) du commit retenu, avec les modèles validés. Contrôler les documents de démonstration et comparer l’empreinte SHA-256 du fichier `private/app.html` à celle de son manifeste. Conserver le lien entre source, empreinte et recette dans le suivi privé.
2. Après accord pour le transfert, déposer uniquement ce fichier sous `~/private/candidats-livraison/uni-preprod/<commit Git complet>/app.html` sur la cible, hors racine web. Utiliser des dossiers privés et un fichier en mode 600. La passerelle et le site doivent déjà être installés. Vérifier que la racine publique est `uni-preprod.avereo.fr/public`.
3. Dans le lancement global, cocher UNI et renseigner `uni_sha256` avec les 64 caractères hexadécimaux en minuscules. Laisser ce champ vide si UNI est décochée. Le workflow individuel `deploy-uni-o2switch.yml` utilise le même contrôle. Aucun fichier, modèle, lien de téléchargement ou secret ne doit être transmis à GitHub.
4. Après approbation, [le script privé](../.github/scripts/o2switch/publier-uni.sh) vérifie le chemin, l’empreinte et la version, puis sauvegarde le fichier en place avant de le remplacer par renommage. Le contrôle de présence des modèles ne remplace pas leur recette. Les fichiers de la passerelle, les configurations et les dossiers sont préservés. Seul le reçu de livraison est envoyé sur GitHub pour UNI.
5. Pour revenir en arrière avec accord, choisir la même cible dans le workflow individuel et renseigner `retour_run_id`, empreinte vide. La confirmation de production reste obligatoire pour cette cible. La première sauvegarde complète du lancement est vérifiée puis restaurée. Les copies UNI restent privées et leur conservation doit être suivie séparément.

##### Promotion privée en production

Le [workflow individuel UNI](../.github/workflows/deploy-uni-o2switch.yml) propose `preproduction` par défaut. La production nécessite une décision distincte après la recette et une installation initiale déjà protégée sur le même hébergement. Vérifier la racine `uni.avereo.fr/public`, la passerelle, les droits CONNECT, la configuration privée de production et le fichier initial à sauvegarder. La création de l’environnement GitHub ne prépare aucun de ces éléments.

1. Sur `main`, choisir `production`, saisir `DEPLOYER UNI EN PRODUCTION` et l’empreinte SHA-256 exacte du fichier validé. La préproduction doit avoir réussi au **même commit**, y compris après un changement de suivi. Le retour arrière utilise le numéro du lancement de production à annuler et une empreinte vide.
2. Avant approbation, GitHub vérifie le déploiement `uni-preprod` et le succès du lancement manuel individuel ou global du dépôt. Seul l’artefact `recu-uni-preproduction` est téléchargé. Le reçu doit correspondre à UNI, à la préproduction, au commit, au numéro de lancement et à l’empreinte saisie. Si le reçu est absent ou expiré, refaire la préproduction et la recette.
3. Après approbation, le serveur copie dans un fichier temporaire privé le document **installé** en préproduction. Il vérifie le chemin, les droits, la version, les modèles et l’empreinte avant remplacement. Les sauvegardes sont séparées par site. Une erreur de contenu ou de cible bloque le remplacement. La passerelle et les modèles ne sont jamais envoyés à GitHub.
4. Vérifier la redirection vers CONNECT de production et le refus sans ticket. Contrôler ensuite le lancement avec les droits de recette, les documents et la confidentialité. Le reçu de production est distinct de celui de préproduction. Une erreur HTTPS peut survenir **après** la publication. Examiner l’état en ligne avant toute relance ou restauration.

#### Vérification locale et sécurité des données

Depuis la racine du dépôt, ces commandes testent la sélection, les refus et les retours sur fichiers fictifs. Le test Bash demande Linux, Bash et rsync. Il utilise un dossier temporaire et simule les services distants.

Pour UNI, le [test de livraison](../.github/scripts/tests/o2switch-livraison.sh) reproduit une longue ligne JavaScript qui cite aussi `avereo-version`. Le script vérifie directement la ligne de la [balise générée](../architecture-v1/avereo-app-saisie-unique/frontend/scripts/build.mjs) au format `AAAA.MM.JJ-Vx.y.z`. Il refuse une version absente, différente ou dont seule une partie correspond, avant toute sauvegarde ou modification du fichier actif. En cas de refus, vérifier la version du commit et l’empreinte du candidat privé. Ne jamais copier le contenu du fichier dans les journaux.

```bash
node --test .github/scripts/tests/o2switch-*.test.mjs architecture-v1/avereo-app-projet/tests/development-deliveries.test.mjs
bash .github/scripts/tests/o2switch-livraison.sh
```

Contrôler le refus d’une empreinte invalide, d’un candidat générique ou lié et d’une sauvegarde altérée. Vérifier la préservation des journaux de Vision et le maintien des contrôles sur les huit autres applications. La CI et ces tests ne déclenchent aucune livraison. Après toute installation autorisée, vérifier les droits, la version, la confidentialité et les dossiers témoins sur la cible.

**Dans tous les workflows de cette chaîne** (global ou par application) :

- une seule publication à la fois par cible, lot ou application seule ; les suivantes attendent leur tour ;
- « Annuler » arrête désormais la publication en cours. L'autorisation SSH du runner est tout de même retirée. Si l'annulation tombe pendant la publication, relivrer ou revenir en arrière.

### Reçu de livraison et suivi du cockpit

Le cockpit affiche le dernier lot **déclaré** dans `architecture-v1/avereo-platform/data/suivi-livraisons.json`, pas l'état des serveurs. Une livraison réussie rédige donc son reçu (`recu.mjs produire`) : application, cible, commit du paquet, empreinte, adresse du lancement et heure, plus le numéro de version lu dans `versions.json` à ce commit quand le clone de livraison le contient. Rien d'autre, et rien n'est lu sur le serveur. Le workflow n'écrit pas dans le dépôt.

Pour l'intégrer, depuis une branche neuve à jour de `main` (le résumé du lancement donne les deux commandes avec le bon numéro) :

```powershell
gh run download <lancement> -R jpdandin44/AVEREO -n recu-<application>-<cible> -D ../recu-<lancement>
```

```powershell
node .github/scripts/o2switch/recu.mjs integrer ../recu-<lancement>/recu.json
```

La commande remplace un seul bloc, fixe pour chaque application et chaque cible. Les points ouverts déjà notés sont conservés : retirer à la relecture ceux qui sont réglés. Un reçu plus ancien que le bloc est refusé. Un reçu sans numéro de version le reprend du dépôt local, au commit livré ; réintégrer un reçu déjà intégré sans numéro ajoute seulement ce numéro, sans toucher au reste du bloc. Ouvrir ensuite une PR qui ne modifie que le suivi, **sans entrée de changelog**. Après la fusion, l'envoi des suivis au cockpit reste manuel.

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
| `visionPreproduction`, `visionProduction`, `uniPreproduction`, `uniProduction` | Vision et UNI | Actualiser le lecteur privé des reçus avant leur première utilisation |

Pour les blocs à inscrire, la commande d'intégration affiche la ligne à ajouter à `construire-registre.mjs`. Ensuite, plus aucune ligne n'est nécessaire.

#### Consignation automatique

Après chaque lancement de livraison, le workflow « Journal des livraisons » consigne aussi le reçu sur la branche `suivi/recus`, sans PR. Une fois la [lecture activée sur le cockpit](../architecture-v1/avereo-app-projet/docs/consignation-versions.md), les commandes ci-dessus et l'envoi manuel ne sont plus nécessaires pour les livraisons. Elles restent le mode de secours.

#### Promotion après un reçu

Hors Vision et UNI, la production accepte une préproduction réussie sur un commit antérieur si les seuls fichiers différents sont les suivis de livraison : `architecture-v1/avereo-platform/data/suivi-livraisons.json` et `architecture-v1/avereo-platform/docs/livraisons-*.md`. Ils n'entrent dans aucun paquet. Le reçu de préproduction peut donc être fusionné avant la production (choix du responsable, 05/12/2026).

Toute autre différence, changelog compris, refuse la production et le message nomme les fichiers : relivrer alors la préproduction. La règle porte sur le contenu : une préproduction livrée depuis une branche est aussi promouvable après fusion si `main` n'en diffère que par ces fichiers, ou pas du tout. Le reçu de production désigne le commit qui a construit le paquet.

### Dépôt public : ce qui ne doit pas sortir du serveur

Le dépôt est public : ses artefacts sont téléchargeables par tout utilisateur GitHub, et ses journaux lisibles. La première préproduction de CONNECT (05/12/2026) avait enregistré en artefact la racine web, dont des copies de `.htaccess` contenant des adresses IP ; l'artefact et les journaux ont été supprimés. Depuis, les seuls artefacts de la livraison commune sont le paquet construit depuis le dépôt et le reçu (un fichier dont chaque champ est contrôlé par son format), une règle de CI l'impose, et les noms ou lignes affichés par la simulation ont leurs adresses IP masquées. Le workflow du module Drupal garde lui aussi sa sauvegarde sur le serveur.

Les sauvegardes Vision et les modèles UNI restent privés. Les anciennes exécutions ne sont pas modifiées par ce changement.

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
4. **GitHub, Environments**. Contrôler les six secrets de chaque cible, le relecteur obligatoire, les restrictions de branche et l’interdiction d’auto-approbation avant le lancement.

La première simulation d'une cible installée à la main peut lister des suppressions ou des lignes de
`.htaccess` : les comparer sur le serveur avant de relancer avec les autorisations. Pour Projet, le dossier
`developpements/` n'est ni publié ni supprimé, et le planning de production
(`~/.avereo/projet/planning.php`) démarre vide : rien n'est repris de la préproduction.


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
| `<application>-preprod` | `CPANEL_USERNAME`, `CPANEL_SERVER`, `CPANEL_API_TOKEN`, `O2SWITCH_HOST`, `O2SWITCH_USER`, `O2SWITCH_SSH_KEY` | relecteur distinct, auto-approbation et contournement administrateur interdits |
| `lot-preprod` | mêmes six noms, valeurs de préproduction | mêmes protections |
| `lot-prod` | mêmes six noms, valeurs de production | mêmes protections et branche `main` exclusivement |
| `<application>` | mêmes noms, valeurs de production à qualifier séparément | mêmes protections et branche `main` exclusivement |
| `recette-preprod` | `RECETTE_IDENTIFIANT`, `RECETTE_MOT_DE_PASSE` : compte de test de la [campagne de recevabilité](recevabilite-preproduction.md) | aucun relecteur, branche `main` exclusivement |

Les dix noms sont `connect`, `coupe`, `passeport-immo`, `rapport`, `thermo`, `drone`, `recherche`, `projet`, `vision` et `uni`. Contrôler l’origine des six secrets de chaque cible et la variable `O2SWITCH_HOST_KEY`. La présence d’un nom hérité du dépôt ne prouve ni l’autorisation de la clé SSH ni la conformité du compte. Vision conserve des accès séparés pour les migrations lorsqu’elles sont autorisées.

Variable de dépôt : `O2SWITCH_HOST_KEY` = la ligne relevée en 3.1.2 (information publique, pas un secret).

Les workflows d'appel transmettent les secrets au modèle commun (`secrets: inherit`). Sans cela, le modèle réutilisable ne voit aucun secret, pas même ceux de son environnement (constat du premier lancement, 01/12/2026). Un secret d'environnement est prioritaire sur un secret de dépôt de même nom. Tant que les secrets de dépôt existent, l'absence d'un secret d'environnement serait donc comblée sans bruit par celui du dépôt : d'où l'intérêt de les supprimer une fois la migration faite.

`O2SWITCH_SSH_KEY` : clé privée **sans phrase de passe** (un workflow ne peut pas en saisir : `ssh-add` échoue). Une clé dédiée à la livraison, révocable seule, est recommandée : `ssh-keygen -t ed25519 -C github-livraison-apps`, puis import et autorisation de la clé publique dans cPanel → Accès SSH → Gérer les clés SSH (autoriser la clé importée ne suffit pas à l'ajouter : il faut cliquer sur « Autoriser »). cPanel garde alors une copie de la clé privée dans `~/.ssh` si elle est collée à l'import : la supprimer ensuite. Le lancement affiche l'empreinte publique de la clé chargée, à comparer à `~/.ssh/authorized_keys`. L'ancienne clé de Vision peut aussi servir.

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

Les adresses qui ne viennent pas de GitHub ne sont jamais retirées, et aucune adresse de la liste n'est écrite dans les journaux, qui sont publics. Si GitHub ne permet pas de vérifier les lancements en cours, rien n'est retiré. Vision utilise désormais le mécanisme commun.
