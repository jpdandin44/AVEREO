---
project: avereo-app-saisie-unique
document_type: phase-audit
title: AVEREO UNI — état des lieux et audit du 30 novembre 2026
status: draft
version: git
created: 2026-11-30
updated: 2026-11-30
owner: jpdandin
tags: [avereo, uni, audit, preproduction]
---

# AVEREO UNI — état des lieux et audit du 30 novembre 2026

Base : `main` au commit `7915ded` ; cible : `https://uni-preprod.avereo.fr`. Ce document est un constat. Il ne vaut ni
recette, ni accord de livraison, ni décision du responsable.

## 1. Synthèse

AVEREO UNI est fonctionnel sur données fictives et installé en préproduction derrière AVEREO CONNECT, avec le candidat
du 23 novembre (SHA-256 `dcb934db…504a`, [reçu](procedure-remplacement-preproduction.md)). Tests unitaires, build, tests
d'écran et CI réussissent. La préproduction n'est pas recettée : R3, R4, R5 avec un second compte et R12 restent à faire,
ainsi que les contrôles manuels des Word, de l'impression et des PDF ([fiche de recette](recette-preproduction.md)).

**Mise à jour du 12 décembre 2026 :** A1 est corrigé dans `main` (PR #224) et sur la préproduction UNI depuis le
30 novembre ([reçu des livraisons](../../avereo-platform/docs/livraisons-20261127-20261204.md)). A12 ne porte plus sur le fichier installé, identique à la version de `main`
(11 523 octets). La suite du document reste l'état du 30 novembre.

Points prioritaires : un constat de sécurité sur la passerelle CONNECT partagée (traité dans un lot séparé), l'absence de
cloisonnement des dossiers par utilisateur (bloquant avant toute donnée réelle), et une documentation ou un suivi en
décalage avec l'état réel.

## 2. Méthode

Contrôles du 30 novembre 2026 :

| Contrôle | Résultat |
|---|---|
| `npm test` | 47 tests sur 47 |
| `node scripts/build.mjs` | `dist/index.html` de 1 861 Ko (valeurs génériques, sans modèles) |
| `node tests/e2e/ecrans.test.mjs` sous Chrome | 10 tests sur 10 |
| CI « Saisie unique CI » | 5 dernières exécutions réussies, dont la fusion de la PR #187 |
| Requêtes anonymes sur la cible | `/` : 303 vers CONNECT ; `connect/entry.php` sans ticket : 403 ; `private/app.html` : 404 ; `connect/` : 403 |
| Lecture | documents de l'application, `frontend/src`, `hosting/`, `workflows/`, passerelle partagée |

Non fait : connexion à la cible ou à CONNECT, ouverture des Word, essais sous Edge, Firefox, Safari ou sur téléphone,
revue des droits CONNECT et de la configuration privée du serveur.

## 3. État des lieux

### 3.1 Fonctions

- Fiche en cinq onglets ; 251 champs aux identifiants stables ; trois types de dossier.
- 13 aperçus de documents et 12 modèles originaux remplis depuis un pack privé : 8 PDF (PF, AVA, ACO, DAP, CEE, EXC,
  PRS, PRP) et 4 Word (ATD, ATF, RFA, DPE). La synthèse du logement s'imprime depuis l'application.
- Plans Devis et Factures, « Figer au dépôt », écarts par poste et au total.
- Pilotage : tableau de bord, recherche, alertes et relances, programmes, territoires, ratios au m².
- Journal des modifications (200 entrées conservées, 12 affichées) ; export et import des dossiers en JSON.
- Menu commun Mon espace, module Missions, bandeau « Données fictives » et mention de démonstration sur les PDF générés.

### 3.2 Technique

| Élément | État |
|---|---|
| Pile | React 19.2.8, esbuild 0.28.2, pdf-lib 1.17.1, JSZip 3.10.1 ; testeur de Node et Playwright 1.56.0 |
| Livrable | un fichier HTML ; politique de sécurité `default-src 'none'`, `connect-src 'none'` ; aucune ressource externe |
| Taille | 1,86 Mo sans modèles ; 7,87 Mo avec le pack (fichier installé) |
| Code | environ 8 400 lignes, dont 4 790 de configuration des champs |
| Données | stockage local du navigateur, clé `avereo-uni-dossiers` |
| Dépendances | pas de `package-lock.json` ; la CI lance `npm install` |

### 3.3 Hébergement et accès

- `public/` : `index.php`, `connect/entry.php`, `connect/logout.php`, `.htaccess` ; `private/` hors racine web :
  `app.html`, `gate.php`, sauvegarde de l'ancien fichier.
- Accès par CONNECT : ticket de lancement signé à usage unique, échangé contre un cookie de session UNI de 30 minutes
  (`HttpOnly`, `Secure`, `SameSite=Lax`). La déconnexion UNI laisse la session CONNECT ouverte (comportement voulu).
- En-têtes servis : `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`.

### 3.4 Gouvernance

- PR fusionnées : #179, puis #183 à #187 (plan, recette, correctifs PRP et affichage mobile, consignation).
- `docs/suivi-chantier.json` inchangé depuis le 6 novembre : phase 0 en cours, aucun événement de revue, questions Q01 à
  Q33 ouvertes. Seul le responsable le met à jour.

## 4. Constats

Niveaux : I important, M moyen, F faible ou durcissement.

| Id | Niv. | Constat | Suite proposée |
|---|---|---|---|
| A1 | I | Passerelle CONNECT partagée (`avereo-platform/shared/connect-gate.php`) : le contrôle du cookie de session ne distingue pas assez les jetons qu'il accepte ; constat reproduit localement avec un secret fictif. Détails réservés au lot de correction. | Lot plateforme séparé, avec tests pour chaque application concernée ; modification d'authentification soumise à l'accord du responsable. |
| A2 | I avant données réelles | Les dossiers ne sont pas cloisonnés par compte CONNECT : le stockage local dépend du site, et la déconnexion ne l'efface pas. Sur un poste partagé, l'utilisateur suivant voit les dossiers du précédent. | Avant toute donnée réelle : stockage par identité ou persistance serveur, effacement à la déconnexion, décision d'hébergement et de conformité. |
| A3 | M | Le pack de modèles privés (environ 6 Mo) est intégré à `app.html` : tout compte autorisé peut l'extraire. Des copies locales existent sur le poste de fabrication. | Accepter et documenter ce choix, ou servir le pack à part après contrôle d'accès ; nettoyer les copies locales. |
| A4 | M | Documents de référence en retard sur le code (raccordement CONNECT, génération PDF et Word, nombre de tests). | Mis à jour par la PR de ce document, sauf `AGENTS.md` de l'application (instructions, à modifier par le responsable). |
| A5 | M | Suivi de chantier resté en phase 0 alors que le code est fusionné et installé en préproduction. | Événements de revue à enregistrer par le responsable dans AVEREO Projet. |
| A6 | M | Pas de `package-lock.json` : dépendances indirectes non figées, build non reproductible. | Versionner le fichier et passer la CI en `npm ci` (accès au registre npm requis). |
| A7 | M | Recette de la phase 2 incomplète (R3, R4, R5, R12, Word, impression, PDF, autres navigateurs). | Priorité 1 ci-dessous. |
| A8 | F | Pas de HSTS ni de protection contre l'intégration dans un cadre (`frame-ancestors` ne peut pas être posé par la balise `meta`). | En-têtes dans `.htaccess` ou `index.php`. |
| A9 | F | Déconnexion par simple lien (GET) : un site tiers peut déconnecter un utilisateur, sans fuite. | À arbitrer au niveau plateforme. |
| A10 | F | L'import vérifie la structure des dossiers, pas le type ni la taille des valeurs ; effet sur l'interface non vérifié. | Validation des types et des longueurs. |
| A11 | F | Stockage local limité (environ 5 Mo par site), sans sauvegarde automatique ; un stockage plein est signalé. | Rappel d'export régulier ; persistance serveur à terme. |
| A12 | F | `gate.php` installé (11 231 octets) : un octet de plus que le fichier du dépôt (11 230), écart non expliqué. | Comparer le contenu lors du nettoyage de la cible. |
| A13 | F | `npm run test:e2e` ne rend pas la main sur le poste de travail ; tests d'écran sous Chromium seulement. | Diagnostiquer `node --test` ; ajouter Edge ou Firefox. |
| A14 | F | Limites des modèles : postes plafonnés par modèle, texte trop long refusé, photos du rapport de fin non gérées, rendu Word non garanti, validité réglementaire non attestée. | Annexes, photos, suivi des versions des formulaires (Q21). |

Points solides : application sans réseau et sans ressource externe, affichage échappé par React, signature vérifiée en
temps constant, anti-rejeu des tickets, cookie `HttpOnly` et `Secure`, `private/` hors racine web, refus explicites des
modèles invalides, tests et CI au vert, retour arrière documenté avec empreintes.

## 5. Améliorations envisagées

### Priorité 1 : terminer et assainir la préproduction

| # | Amélioration | Qui | Constat |
|---|---|---|---|
| P1.1 | R3 et R4 avec les outils de développement du navigateur, R5 avec un compte sans `uni:use`, R12 | responsable, administrateur CONNECT | A7 |
| P1.2 | Ouvrir les 4 Word, imprimer la synthèse, contrôler mise en page, cases et signatures des 8 PDF | responsable | A7, A14 |
| P1.3 | Nettoyer la cible (sauvegarde, comparaison de `gate.php`) et le poste de fabrication | assistant, sur accord, une suppression à la fois | A3, A12 |
| P1.4 | Corriger la passerelle partagée | lot plateforme, sur accord | A1 |
| P1.5 | Mettre à jour la documentation de référence | assistant (cette PR) | A4 |
| P1.6 | Enregistrer les événements de revue | responsable | A5 |

### Priorité 2 : fiabilité et durcissement

| # | Amélioration | Constat |
|---|---|---|
| P2.1 | `package-lock.json` versionné, CI en `npm ci` | A6 |
| P2.2 | HSTS et `frame-ancestors 'none'` (ou `X-Frame-Options: DENY`) | A8 |
| P2.3 | Validation des types et des tailles à l'import | A10 |
| P2.4 | Date du dernier export affichée, rappel d'export | A11 |
| P2.5 | Tests d'écran sous Edge ou Firefox, blocage de `node --test` corrigé | A13 |
| P2.6 | Pack de modèles servi à part après contrôle d'accès | A3 |
| P2.7 | Polices Montserrat et Source Sans 3 embarquées (licence SIL Open Font), prévu au cadrage | — |

### Priorité 3 : prérequis avant des données réelles

- Décision d'hébergement et de conformité : RGPD, durée de conservation, information des ménages, analyse d'impact
  éventuelle.
- Cloisonnement des dossiers par utilisateur ou persistance serveur avec comptes et droits ; effacement local à la
  déconnexion (A2).
- Sauvegarde et restauration côté serveur ; journal des accès.
- Retrait du bandeau « Données fictives » seulement après ces décisions.

### Priorité 4 : évolutions fonctionnelles

| Piste | Source |
|---|---|
| Annexe automatique quand les postes dépassent la capacité du modèle | génération actuelle |
| Photos du rapport de fin (21 emplacements) | [développement local](01-developpement-local.md) |
| Contrôles de format : SIRET, année, dates | Q19 |
| Versions des formulaires officiels | Q21 |
| Calcul de la TVA, des aides, des plafonds et des mensualités | [cadrage §9](00-cadrage.md) |
| Export des champs de suivi vers l'interface actuelle du partenaire | cadrage §9 |
| Filtre des ratios par période et par statut de subvention | cadrage, écart 8.6 |
| Texte enrichi des observations | Q20 |
| Scénarios 1 à 3, trésorerie par étapes, calculateurs de surfaces | Q29 |
| Lecture automatique des devis et factures, rangement des pièces | cadrage §9 |
| Signature électronique | cadrage §9 |
| Passerelles avec la plateforme de l'Anah et le logiciel d'audit | cadrage §9 |
| Multi-utilisateurs ; programmes et EPCI gérés comme entités | cadrage §9 |

## 6. Décisions attendues du responsable

1. Lot plateforme pour A1 : périmètre, applications concernées, calendrier.
2. Sort de la sauvegarde de l'ancien `app.html` sur la cible.
3. Choix sur l'intégration des modèles privés au HTML (A3).
4. Mise à jour de `AGENTS.md` de l'application, dont les règles datent du cadrage.
5. Ordre des pistes fonctionnelles et réponses aux questions ouvertes.
6. Toute décision vers des données réelles ou la production.

## 7. Limites

- Constats fondés sur le code de `main`, les documents et des requêtes anonymes ; la cible n'a pas été ouverte avec un
  compte le 30 novembre.
- A1 est reproduit sur le code du dépôt avec un secret fictif, pas sur la cible.
- A10 et A11 viennent de la lecture du code, sans essai de saturation ni fichier malveillant.
- Aucune revue juridique ni réglementaire des imprimés.
