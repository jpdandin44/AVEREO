---
project: avereo-connect
document_type: requirements
title: Exigences CONNECT
status: active
version: git
created: 2026-10-14
updated: 2026-12-17
owner: jpdandin
tags: [connect, documentation, preproduction]
---

## 17 décembre — Rapport Light depuis CONNECT

En préproduction, une autorisation dans une autre organisation ne suffit jamais à ouvrir Light. Exiger une clé distincte, une cible HTTPS fixe, un compte actif et une autorisation en cours. Refuser ce lancement en production.

## 2026-12-16 — Rapport Light dans les accès aux applications

Permettre [la consultation par adresse](docs/administration-comptes.md) sans accès implicite à Rapport Full. Le droit Light doit pouvoir être ajouté et retiré indépendamment du métier, des droits techniques et des autres applications souscrites.

## 24 novembre — Création technique, indépendante du métier

Le droit doit être modifiable depuis Gérer les comptes par le seul propriétaire global, avec confirmation, contrôle de révision, CSRF et rôle frais. Valeur absente = refus. Le retrait garde les droits actuels sur les dossiers existants ; les trois profils métier et les accès ordinaires restent inchangés. [Exigences et qualification](docs/profils-et-droits.md#droit-de-création-rapport-technique--complément-du-24-novembre).

## 17 novembre — Catalogue de profils et droits administrables

Demande confirmée : créer et gérer des types de profils depuis Gérer les comptes,
les affecter et configurer leurs applications et actions Rapport. Distinguer le
métier déclaré d'une affectation administrative qui donne des droits ; conserver
les contrôles d'organisation, période, propriétaire et refus explicites. Le catalogue commun est réservé au propriétaire global ; types initiaux sans droit
ni affectation automatique, exports officiels contrôlés et copies déjà lues hors garantie. [Exigences détaillées et limites réelles](docs/profils-et-droits.md).

## Transfert avant fermeture

Un administrateur habilité doit pouvoir transférer un dossier identifié à un autre compte disposant de Rapport dans la même organisation. [Parcours, habilitation et critères](../../docs/administration-acces-exports.md#transférer-un-rapport-avant-fermeture).

## Profil de connexion et nouvelles missions — 16 novembre

Défaut personnel déclaré et optionnel, jamais une habilitation ou une qualification. Édition du seul compte actif, session/CSRF/contexte actuels et PUT de même origine ; lecture applicative sur origine exacte et droit actuel. Choix du dossier conservé après modification du défaut. Une préférence modifiée à la fois, autre préférence intacte ; retour arrière du lecteur sans altération du médaillon. [Critères](../avereo-app-rapport/docs/profils-professionnels.md).

## 7 novembre — pont et stockage, état local courant

Exiger propriétaire exact ET compte actif ET accès Projet ET session non révoquée ET rôle global actuel Drupal. Autre ID, rôle d'organisation, signature/rejeu/temps invalide ou panne = refus fermé, sans ancien accord. Lecture seule des comptes/suivis ; défaut désactivé. [Contrat](api/developments-authorization.md). Aucun déploiement.

## Enregistrement du mode permanent et attribution des applications

L’administration doit distinguer le mode sélectionné du mode réellement enregistré. Le choix des applications ne dépend pas du mode temporaire/permanent. Une conversion en permanent exige une confirmation explicite, puis une réponse serveur réussie avant de supprimer la date de fin. L’annulation conserve la période. Le mode permanent ne donne aucun droit automatiquement. L’interface explique que les dates enregistrées s’appliquent à toutes les applications cochées et présente le message métier des erreurs. Les contrôles de rôle, organisation, CSRF et catalogue restent applicables. [Parcours](docs/administration-comptes.md#passer-un-compte-en-permanent-et-ajouter-une-application).


## Cycle de vie des comptes

Le propriétaire peut archiver et restaurer un compte membre éligible. La suppression définitive requiert la confirmation explicite de son adresse et le choix sur les dossiers Rapport. Le choix par défaut est la conservation. Les reprises conservent ce choix et l’identité ciblée. [Périmètre](docs/administration-comptes.md#cycle-de-vie-des-comptes--candidat-du-4-novembre).

## Invitation et première connexion

Un seul e-mail français, un premier mot de passe défini une seule fois, retour fiable à CONNECT et identifiant par e-mail. Les contrôles d’identité, rôles, applications et période restent obligatoires. [Critères du parcours](docs/parcours-invitation-simplifie.md).


## Continuité du compte créé et invité

La création doit enregistrer le sujet natif que le fournisseur OIDC renverra à la connexion. Activation et authentification retrouvent le même identifiant CONNECT, sans nouveau compte en attente ni rapprochement implicite par e-mail. Toute réconciliation d'un compte existant conserve mot de passe, droits et période. [Contrat et critères](docs/rattachement-identite.md).


## Connexion par login lisible ou adresse e-mail — attente confirmée

Un libellé « login ou adresse mail » engage les deux possibilités. Le nom de profil CONNECT ne doit pas être présenté comme un login utilisable s’il ne correspond pas à l’identité. Le reset conserve les identifiants et l’identité existants. La résolution de l’e-mail par le formulaire, le refus des collisions et la validation native conservée appartiennent à la PR #98, livrée et recettée en préproduction le 3 novembre. [Contrat, version et preuves historiques](docs/connexion-identifiant-email.md). Le rapprochement documentaire du 19 novembre n’est pas une nouvelle recette ou une attestation du runtime courant.

## 2026-11-03 — Retour de recette et langue des comptes

La langue de toute identité créée doit appartenir aux langues configurées dans Drupal. Utiliser la langue par défaut du site ; ne pas imposer une langue indisponible. Correction livrée dans la PR #98 le 3 novembre, sans correction automatique des profils existants. [Périmètre et preuves](docs/connexion-identifiant-email.md).

## Envoi administratif du reset

Compte actif initialisé et adhésion active ; rôles et organisation contrôlés côté serveur, confirmation du destinataire, CSRF et HMAC, anti-rejeu et quota. Conservation du mot de passe courant, de la période et des droits lors de l’envoi ; succès transport distinct de la réception. [Critères et preuve](docs/reinitialisation-mot-de-passe.md).


## Périmètre implémenté localement le 3 novembre

Créer un compte membre, sélectionner ses applications, fixer une période ou un accès permanent, puis envoyer séparément l’invitation. L’accès temporaire concerne les applications sélectionnées du catalogue ; aucun mot de passe géré par CONNECT. Vérifier les routes, les sessions ouvertes et le transport réel avant installation. [Critères et état](docs/administration-comptes.md).


## Reprise du 3 novembre — préparation close

Le responsable demande de préparer le développement et la mise en préproduction du parcours de compte avant la démo de 9 h 30. Priorité : création sans notification automatique, applications explicites, période d’essai et invitation séparée. Réinitialisation administrative d’un mot de passe existant en suite. [Ordre de travail et critères](docs/reprise-administration-comptes.md). Aucun démarrage automatique, candidat installé ou accès réel déduit de cette préparation.


## Administration des nouveaux comptes — demande du 2 novembre

Préparer un compte depuis CONNECT, choisir ses applications et sa période, puis envoyer séparément un lien personnel de définition du mot de passe géré par Drupal. Distinguer activation et réinitialisation d’un mot de passe existant ; tracer les états réels sans prétendre à une réception de mail. [Cadrage](docs/administration-comptes.md). Aucun nouveau parcours livré.


## RGA — 2 novembre 2026

Le responsable confirme une tuile RGA distincte et l’accès depuis Rapport. Les droits initiaux de Rapport doivent être repris exactement, refus et périodes de validité compris, puis gérés indépendamment. Rapport seul ne doit pas ouvrir RGA et RGA seule ne doit pas ouvrir Rapport. [Critères d’intégration](../avereo-app-rapport/api/rga.md).

# Exigences CONNECT

- Conserver identité Drupal/OAuth/PKCE, sessions, CSRF, rôles et refus par défaut.
- Lancement réservé aux comptes approuvés et aux droits applicatifs courants.
- Paramètres privés et dumps hors document root, Git et conversation.
- Migrations hébergées et déploiements distincts des PR de préparation.
- Reconnaître les clés URL/SECRET de Passeport Immo sans accorder de droit implicite.

Le [contrat OpenAPI](backend/api/openapi.yaml) et la
[qualification C7](docs/production-readiness-c7.md) portent les détails existants.
Runtime installé : `e76f3d77634bafb4056e3f753e31331bbaa613b2`. Recette technique et réserves dans [le parcours des comptes](docs/administration-comptes.md). Restent l’entrée HTTP nominative, l’invitation métier, sa réception et l’activation personnelle ; les dates définitives doivent suivre l’envoi effectif.

## Alignement du cycle de vie des comptes

Les droits hérités et le rôle administrateur d’un compte non propriétaire n’excluent pas son archivage. Le propriétaire conserve la responsabilité de son organisation. La restauration restitue les droits effectifs. La suppression respecte les identités utilisées dans Drupal et la conservation des dossiers Rapport. [Périmètre et conditions](docs/administration-comptes.md#alignement-des-comptes-non-propriétaires--candidat-local).

## Création visible et invitation facultative

La création confirmée est visible immédiatement dans l’administration. L’envoi d’invitation est une décision distincte. Un échec d’envoi ne remet pas en cause la création. Le propriétaire peut confirmer un rattachement à une identité conservée sous les conditions du [parcours de recréation](docs/administration-comptes.md#recréer-un-compte-dont-lidentité-avereo-existe).

## Première connexion après activation

Une confirmation réussie doit ramener à la connexion avec le mot de passe AVEREO existant, même si une autre session est ouverte. Aucun mot de passe Drupal ne doit être dupliqué dans CONNECT. [Critères et contrôles](docs/retour-activation-connexion.md).
