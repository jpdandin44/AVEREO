---
project: avereo-connect
document_type: readme
title: AVEREO CONNECT
status: active
version: git
created: 2026-07-08
updated: 2026-12-17
owner: jpdandin
tags: [connect, documentation]
---

## 17 décembre — Rapport Light depuis CONNECT

Le [guide commun](../avereo-app-rapport/docs/essai-rapport-light.md) permet de lancer la revue du paquet avec des comptes fictifs, puis de préparer la configuration privée de recette. Aucun droit n’est attribué par la livraison.

## 2026-12-16 — Rapport Light dans les accès aux applications

Dans **Gérer les comptes**, l’administrateur peut attribuer Rapport Light parmi les applications autorisées. Ouvrir la [procédure de test avec deux comptes fictifs](docs/administration-comptes.md) pour lancer CONNECT et le générateur Rapport en local.

## 24 novembre — Droit de créer un Rapport Technique

Le propriétaire global peut cocher « Créer un Rapport Technique » sur la fiche de chaque compte dans Gérer les comptes. Le droit ne modifie ni les profils professionnels ni les dossiers techniques déjà enregistrés. [Contrat, contrôles et revue locale](docs/profils-et-droits.md#droit-de-création-rapport-technique--complément-du-24-novembre). Complément local à PR197, sans attribution réelle ni livraison hébergée.

## 24 novembre — registre anti-rejeu des développements

Un correctif local récupère les seules empreintes expirées sous verrou, tout en conservant la limite 4096 et la création exclusive. Le rôle global, l’identité exacte et les contrôles frais sont inchangés. [Contrat et qualification](api/developments-authorization.md). Aucun déploiement de ce correctif attesté.

## 19 novembre — Rapprochement documentaire PR98

La connexion par identifiant ou e-mail a été livrée et recettée en préproduction le 3 novembre. Le [contrat](docs/connexion-identifiant-email.md) identifie la version, l’empreinte et les preuves historiques en remplacement de l’ancien état « non installé ». Actualisation documentaire seulement : aucun nouveau déploiement, changement de compte ou de validation.

## 18 novembre — PR170 livrée en préproduction

Les choix fixes de profil affichent **Analyse globale** et les deux aperçus Rapport sont refermables. Le dossier fictif complet, son propriétaire, les noms libres et les droits sont conservés. [Livraison coordonnée et preuves](../avereo-app-rapport/docs/source-audit.md#livraison-en-préproduction-de-la-pr170). Les états de préparation ci-dessous restent historiques.

## 18 novembre — Analyse globale, candidat PR170

Le choix professionnel et le parcours Rapport de référence utilisent désormais **Analyse globale**. La clé historique et les noms libres des types administrés sont conservés. [Périmètre, compatibilité et recette locale](docs/profils-et-droits.md#libellé-analyse-globale--18-novembre). Cette extension est prête pour revue locale, sans nouvelle livraison hébergée ; les états datés suivants sont historiques.

## 17 novembre — Administration des profils et droits : cadrage

PR164 est fusionnée et conserve son périmètre : défaut personnel dans Mon profil,
trois métiers fixes, sans habilitation associée. Le responsable demande maintenant
un catalogue administrable dans Gérer les comptes, avec accès aux applications et
actions dans Rapport. [Cadrage, critères et arbitrages](docs/profils-et-droits.md).
Le candidat est implémenté et qualifié localement ; la préproduction reste différée.

## 16 novembre — Profil professionnel déclaré, candidat local

Mon compte → Mon profil propose un défaut Habitologue/Architecte/Maître d’œuvre, stocké sur le seul compte connecté. Il préremplit les nouvelles missions Rapport sans modifier les droits ni les anciens dossiers. Médaillon et lecteur antérieur conservés. [Parcours, qualification et limites](../avereo-app-rapport/docs/profils-professionnels.md). Aucun déploiement de ce nouveau lot.

## 9 novembre — contrôle global compatible Drupal 11

Le contrôleur relit l’utilisateur, ses rôles réellement attribués et leur indicateur `isAdmin()`, après invalidation des caches d’entités. L’ancien champ `user.settings.admin_role` n’est plus consulté. L’identité propriétaire exacte, le contrôle frais, le refus des autres profils et la lecture seule sont conservés ; aucun rôle ou droit n’est modifié. Non-régression : absence de l’ancien champ acceptée seulement avec rôle global attribué, retrait du rôle et changement de définition refusés. Les essais de contrôleur passent sur doubles ; la recette du vrai noyau et l’installation restent des contrôles séparés.


## Reprise — session Projet et préparation de préproduction

Le [lecteur PHP Projet](../avereo-app-projet/docs/preproduction-developpements.md) consomme localement le contrat d'habilitation existant avec la session native signée de Projet. Aucun code CONNECT/Drupal modifié par cette reprise, pas de secret/configuration active ni déploiement. Les tests restent fictifs et la qualification réelle du pont ouverte.

## 7 novembre — pont et stockage, état local courant

Pont d'habilitation local, désactivé par défaut. Propriétaire exact et rôle Drupal actuel, sans ajout au ticket ni modification de compte. [Contrat/configuration/recette](api/developments-authorization.md). Lecteur Projet local, aucun service déployé.

## Choisir les applications d’un compte temporaire

Le candidat permet de choisir les applications indépendamment de la durée. Les dates de **Période d’accès** sont conservées lors d’une attribution. [Règles, qualification et installation coordonnée](docs/acces-temporaires-applications.md). La préproduction conserve la PR #105 tant que ce nouveau lot n’est pas livré.

## Première connexion — invitation AVEREO

Le [parcours d’invitation](docs/parcours-invitation-simplifie.md) utilise un seul e-mail français, un formulaire dédié au premier mot de passe et un retour signé réessayable. Les identifiants d’entrée de préproduction sont distincts de la connexion personnelle. Le candidat, sa qualification et les preuves sont suivis dans le cockpit.

## Archivage et suppression des comptes

Le [cycle de vie des comptes](docs/administration-comptes.md#cycle-de-vie-des-comptes--candidat-du-4-novembre) couvre l’archivage, la restauration et la suppression confirmée des comptes éligibles. La conservation des dossiers Rapport est proposée par défaut. Les PR #101 à #103 sont livrées en préproduction ; leur recette technique est consignée dans le suivi canonique. La revue métier de l’administration hébergée et la production restent distinctes.


## Rattachement des comptes créés et invités

Le [correctif de raccordement](docs/rattachement-identite.md) aligne le sujet de création sur celui d'OIDC et vérifie l'identité lors de l'invitation/reset. Il conserve le compte et ses accès ; la qualification hébergée nominative reste distincte du cycle natif fictif. L'état exact et les sauvegardes sont dans le suivi canonique.


## Connexion par identifiant ou e-mail — préproduction

Le formulaire Identité accepte un login natif ou une adresse e-mail unique avant les contrôles Drupal habituels. Un ajustement ciblé du nom de connexion conserve le compte et le mot de passe ; le provisionnement prend la langue configurée. [Fonctionnement, tests et préparation](docs/connexion-identifiant-email.md). Candidat installé et vérifié en préproduction ; les preuves sont conservées dans le suivi canonique.

## Réinitialisation administrative — candidat local

Bouton distinct pour envoyer le reset d’un compte déjà initialisé, confirmation du destinataire et résultat explicite. Le mot de passe reste géré par Drupal ; runtime installé sur CONNECT et Identité préproduction après accord, sans migration. Réception réelle, sauvegarde personnelle et nouvelle connexion Identité vérifiées après réparation ciblée de la langue du compte testé. Le correctif de langue est également installé en préproduction. [Fonctionnement, preuves et livraison](docs/reinitialisation-mot-de-passe.md).


## Parcours des comptes — préproduction du 3 novembre

[Paquet, recette et procédure](docs/preproduction-comptes.md). Le go après démonstration a été reçu ; le runtime `e76f3d77634bafb4056e3f753e31331bbaa613b2` est installé en préproduction. Les contrôles techniques, l’entrée nominative HTTP et l’envoi d’invitation sont vérifiés ; réception et activation personnelles restent distinctes. Aucun merge ni changement de production.


## Création des comptes — comportement installé

Création sans notification automatique, applications explicites, période et invitation séparée sont implémentées dans le portail PHP. La restriction initiale Rapport/RGA reste celle du runtime hébergé précédent ; le [candidat courant](docs/acces-temporaires-applications.md) la remplace après installation coordonnée. Migration et paramètres privés installés ; envoi d’invitation métier enregistré dans le suivi privé. [Fonctionnement et réserves](docs/administration-comptes.md).


## Historique — préparation avant la démonstration

Le [dossier de reprise](docs/reprise-administration-comptes.md) prépare création, choix explicite des applications, période et invitation séparée. Le [parcours fonctionnel](docs/administration-comptes.md) reste la référence. Au moment de cette préparation initiale, ce parcours n’était pas encore implémenté ou livré ; le contrôle temporaire des sas était seulement qualifié localement.


## Application RGA — candidat du 2 novembre

RGA est une application distincte du catalogue, administrable avec ses propres droits. À sa première déclaration, les habilitations de Rapport sont copiées une fois, puis évoluent indépendamment. Son ticket et son cookie sont propres à RGA ; aucun nouveau compte utilisateur. [Parcours et contrat commun](../avereo-app-rapport/api/rga.md).

# AVEREO CONNECT

## Mon espace — candidat commun du 6 novembre 2026

Le portail PHP regroupe Mon compte, Mes applications, Gérer les comptes selon les droits et la confirmation de déconnexion. Le menu est masqué pour les visiteurs non authentifiés. Le frontend historique reprend seulement la présentation et conserve ses actions locales.

[Règle commune](../avereo-platform/docs/fonctionnalites-communes.md) · [Qualification et suivi](../avereo-platform/docs/qualification-mon-espace.md). Ce candidat local ne prouve pas une installation hébergée.

[Architecture](architecture.md) · [Exigences](requirements.md) ·
[Suite](roadmap.md) · [Décisions](decisions.md) · [Changelog](changelog.md).

Le raccordement Passeport Immo ajoute ses deux clés de lancement dans la configuration
du backend ; catalogue et droits hébergés restent distincts.
Voir le [rapport d'intégration](../avereo-app-passeport-immo/docs/02-integration-connect.md).

- Slug : `connect`
- Domaine cible : `connect.avereo.fr`
- Fournisseur d'identité : Drupal avec Simple OAuth
- Frontend historique : React/Vite
- Candidat C7/V2 : backend PHP 8.3 et schéma MariaDB/MySQL

## Architecture

Le frontend V1 reste présent sans modification fonctionnelle. Le candidat C7/V2
ajoute un backend API séparé dans `backend/`, les migrations dans `database/` et
un environnement Docker local éphémère dans `compose.c7.yaml`.

Le backend délègue l'authentification à Drupal par Authorization Code avec PKCE
S256. CONNECT conserve la session applicative, applique les autorisations côté
serveur et ne stocke aucun mot de passe Drupal.

## Environnement local Docker

Le portail CONNECT actuel est servi par le backend PHP. Le répertoire
`frontend/` reste la source historique V1 et ne constitue pas l'IHM locale de
validation de CONNECT.

Depuis la racine de l'application :

```powershell
docker compose -f compose.c7.yaml up -d database
docker compose -f compose.c7.yaml run --rm php php bin/migrate.php --direction=up
docker compose -f compose.c7.yaml up -d --build web
```

Ouvrir ensuite <http://127.0.0.1:8080/>. Le port est lié exclusivement à
`127.0.0.1` et n'est pas exposé sur le réseau local.

Le bandeau `Mode local Docker` permet d'ouvrir deux sessions fictives :

- `Administrateur local`, propriétaire de l'organisation `AVEREO local` ;
- `Client local`, membre de cette organisation.

Ces profils sont recréés de manière idempotente au démarrage du service `web`.
Ils permettent de contrôler le catalogue, les rôles et l'administration des
droits sans solliciter Drupal. Les adresses utilisent le domaine réservé
`example.invalid` et ne correspondent à aucun compte réel.

Les six cartes ouvrent aussi un récepteur applicatif fictif sur
`127.0.0.1:8080`. Le parcours utilise le même ticket HMAC court que les
applications hébergées, consomme son nonce une seule fois et établit un cookie
de sas local avant d'afficher une page de confirmation. Les clés présentes dans
le récepteur Docker sont distinctes, explicitement factices et ne sont chargées
que lorsque les deux garde-fous du mode local sont actifs. Aucune application
hébergée n'est contactée. Pour Recherche, la page de confirmation propose en plus
un lien vers son conteneur local (`LOCAL_APP_RECHERCHE_URL`, par défaut
`http://127.0.0.1:5174/`, voir `avereo-app-recherche/compose.local.yaml`).

Les contrôles backend restent disponibles séparément :

```powershell
docker compose -f compose.c7.yaml run --rm php php tests/run.php
docker compose -f compose.c7.yaml run --rm php php tests/integration.php
docker compose -f compose.c7.yaml run --rm -e CONNECT_LOCAL_DEMO_EXPECTED=true php php tests/local-web.php
docker compose -f compose.c7.yaml down
```

L'identité AVEREO externe et les applications hébergées ne sont pas configurées
dans cet environnement. Le mécanisme de session fictive appartient uniquement
au routeur Docker, exige simultanément `APP_ENV=local` et
`LOCAL_DEMO_ENABLED=true`, et n'est pas chargé par le point d'entrée de
production.

## Déploiement

Deux workflows manuels et protégés réutilisent l'environnement GitHub
`connect` :

- `deploy-connect-o2switch.yml` déploie le backend CONNECT ;
- `deploy-drupal-identity-bridge-o2switch.yml` déploie uniquement le module
  Drupal `avereo_identity_bridge`, sauvegarde sa version précédente et
  reconstruit le cache Drupal.

Aucun de ces workflows ne se déclenche automatiquement. La branche `main`, une
confirmation textuelle exacte et l'approbation humaine de l'environnement
restent obligatoires. Voir `docs/deployment.md` et
`docs/production-readiness-c7.md`.

### Comptes non propriétaires

Le [candidat d’alignement](docs/administration-comptes.md#alignement-des-comptes-non-propriétaires--candidat-local) étend le parcours d’administration aux droits hérités et précise le traitement de l’identité et des dossiers.

## Retour à la connexion après activation — préproduction

La PR #118 est installée en préproduction après accord. La confirmation ferme la session précédente puis revient à la connexion AVEREO ; Drupal conserve le mot de passe. Le parcours réel d’un compte neuf avec une ancienne identité ouverte est vérifié : premier mot de passe, retour à la connexion et entrée avec le même mot de passe. Le compte fictif est archivé après recette. [Diagnostic, tests et livraison](docs/retour-activation-connexion.md).

## Espaces applicatifs — candidat PR #121

Le portail PHP ajoute ses préférences de tri et de visibilité du catalogue, enregistrées dans ce navigateur. Mon compte et Mes applications restent les destinations communes ; CONNECT ne possède pas de rubrique Mes projets. Aucun contrôle de droit ni parcours d’activation n’est modifié.

[Règle et portée](../avereo-platform/docs/fonctionnalites-communes.md) · [Qualification](../avereo-platform/docs/qualification-mon-espace.md).

## Habilitations par organisation — candidat local

[Choisir une organisation et gérer les accès applicatifs délégués](../../docs/administration-acces-exports.md).
