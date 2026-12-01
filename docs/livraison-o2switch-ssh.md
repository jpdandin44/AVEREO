---
project: avereo
document_type: deployment-guide
title: Livraison O2Switch par SSH — CONNECT, Rapport, Coupe et module Drupal
status: active
version: git
created: 2026-12-01
updated: 2026-12-01
owner: jpdandin
tags: [avereo, deploiement, o2switch, securite]
---

# Livraison O2Switch par SSH — CONNECT, Rapport, Coupe et module Drupal

Ce document remplace, pour ces quatre livraisons, les sections FTPS et mot de passe de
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

Workflows : `deploy-connect-o2switch.yml`, `deploy-rapport-o2switch.yml` et `deploy-coupe-o2switch.yml`, qui appellent `_livraison-o2switch.yml`. Scripts : `.github/scripts/o2switch/`.

| Étape | Préproduction | Production |
|---|---|---|
| Branche | toute branche | `main` uniquement, et phrase `DEPLOYER <APPLICATION> EN PRODUCTION` |
| Paquet | construit et testé **sans secret** (`construire.sh`), empreinte SHA-256 enregistrée | **pas de reconstruction** : paquet du lancement de préproduction réussi sur le **même commit**, empreinte revérifiée |
| Environnement GitHub | `<application>-preprod` | `<application>` |
| Racine du site | résolue par l'API cPanel (jeton), puis comparée à la valeur attendue (`connect-preprod.avereo.fr/public`, `rapport-preprod.avereo.fr`…) | même contrôle (`connect.avereo.fr/public`, `rapport.avereo.fr`…) |
| Accès SSH | autorisation temporaire du runner (jeton, port 22, entrante), retirée à la fin | idem |
| Clé du serveur | épinglée (variable `O2SWITCH_HOST_KEY`), jamais apprise à la connexion | idem |
| Configuration privée | doit exister et être propre à la préproduction (`~/.avereo/<app>-preprod/config.php`, `~/private/connect-preprod/config.php`) : pas de repli sur la production (N03) | `~/.avereo/<app>/config.php`, `~/private/connect-production/config.php` |
| Sauvegarde | état distant copié avant toute écriture (artefact `sauvegarde-<app>-<cible>`, 30 jours) | idem |
| Simulation | suppressions listées ; **arrêt** si une suppression hors `assets/` n'est pas autorisée (`autoriser_suppressions`) | idem |
| Publication | rsync ; fichiers mis en place ensemble à la fin, anciens fichiers retirés ensuite ; jamais `.well-known/`, `cgi-bin/`, `.user.ini`, `php.ini`, `error_log` | idem |
| Contrôles | HTTPS strict ; 303 vers CONNECT, 403 sans ticket, sonde de santé complète ; pour CONNECT, `status: ok` | idem |

**CONNECT** publie `public/`, `src/`, `bin/` et `database/` dans le dossier du site (le parent de `public/`) ; les autres dossiers (par exemple `tests/`) ne sont pas touchés. Les **migrations ne sont pas exécutées** par le workflow. Elles restent une opération manuelle, précédée d'une sauvegarde vérifiée de la base (`MEP_etape1_point_de_restauration`, N07 et N12).

**Retour arrière** : relancer le workflow avec la même cible et `retour_run_id` = le numéro du lancement à annuler. Sa sauvegarde est republiée, après une nouvelle sauvegarde.

**Module Drupal** (`deploy-drupal-identity-bridge-o2switch.yml`) : même transport (jeton, port 22, clé épinglée, rsync), racine fixe `public_html`, sauvegarde et retour automatique inchangés.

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

Variable de dépôt : `O2SWITCH_HOST_KEY` = la ligne relevée en 3.1.2 (information publique, pas un secret).

Les workflows d'appel transmettent les secrets au modèle commun (`secrets: inherit`). Sans cela, le modèle réutilisable ne voit aucun secret, pas même ceux de son environnement (constat du premier lancement, 01/12/2026). Un secret d'environnement est prioritaire sur un secret de dépôt de même nom. Tant que les secrets de dépôt existent, l'absence d'un secret d'environnement serait donc comblée sans bruit par celui du dépôt : d'où l'intérêt de les supprimer une fois la migration faite.

`O2SWITCH_SSH_KEY` : clé privée **sans phrase de passe** (un workflow ne peut pas en saisir : `ssh-add` échoue). Une clé dédiée à la livraison, révocable seule, est recommandée : `ssh-keygen -t ed25519 -C github-livraison-apps`, puis import et autorisation de la clé publique dans cPanel → Accès SSH → Gérer les clés SSH (autoriser la clé importée ne suffit pas à l'ajouter : il faut cliquer sur « Autoriser »). cPanel garde alors une copie de la clé privée dans `~/.ssh` si elle est collée à l'import : la supprimer ensuite. Le lancement affiche l'empreinte publique de la clé chargée, à comparer à `~/.ssh/authorized_keys`. L'ancienne clé de Vision peut aussi servir. Le workflow commun ne lit **que** des secrets d'environnement. Après une première livraison réussie de chaque application, supprimer le secret de dépôt `CPANEL_PASSWORD` s'il ne sert plus. Projet, Thermo, Drone et Recherche l'utilisent encore : leurs workflows restent à convertir avant leur ouverture en production.

## 4. Première utilisation (ordre conseillé)

1. Réglages 3.1 et 3.2.
2. **À VÉRIFIER** : présence de `~/.avereo/rapport-preprod/config.php`, `~/.avereo/coupe-preprod/config.php` et `~/private/connect-preprod/config.php`. Sinon, le lancement s'arrête sans rien publier.
3. Préproduction de chaque application, depuis `main` : relire la liste des suppressions dans le résumé du lancement. La préproduction a été mise à jour à la main jusqu'ici, des écarts sont donc attendus. Relancer avec `autoriser_suppressions` après relecture, puis faire la recette.
4. Production, sur le même commit, avec la phrase de confirmation et l'approbation du second compte.

**Constats du premier essai (Coupe, 01/12/2026)** : la sonde de santé exige `authConfigured:true`. La configuration `~/.avereo/coupe-preprod/config.php` imposait encore l'ancien mode `auth_mode = drupal_oauth` et a dû passer à `connect_gateway`, comme en production. Les `error_log` créés par le serveur dans les sous-dossiers ne sont jamais supprimés. Une préproduction qui diffère de la production par sa configuration est donc détectée par les contrôles, avant la promotion.

**Décisions à prendre avant la première livraison en production** :

- La production a 3 à 4 mois de retard sur `main` (79 commits pour CONNECT, 124 pour Rapport). La première livraison apportera toutes ces évolutions : la recette en préproduction est indispensable.
- Le paquet Rapport construit depuis `main` **contient RGA** (`rga/`), absent aujourd'hui de la production. Sa passerelle est celle de `main`, déjà corrigée (PR 224).
- CONNECT : migrations éventuelles à appliquer à la main, après sauvegarde de la base.

## 5. Limites

- Un seul compte cPanel sert la préproduction et la production : une fuite des secrets de préproduction donne accès à la production. La protection des environnements (3.2) est la barrière principale.
- La publication n'est pas strictement atomique. La mise en place groupée réduit la fenêtre d'incohérence sans la supprimer (N09).
- Le paquet de préproduction est conservé 30 jours : au-delà, il faut relivrer la préproduction avant de promouvoir.
