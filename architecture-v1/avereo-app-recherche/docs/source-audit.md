---
project: avereo-app-recherche
document_type: reference
title: source-audit
status: active
version: git
created: 2026-11-06
updated: 2026-12-30
owner: jpdandin
tags: [avereo, interface, fonctions-communes]
---

# Audit source - AVEREO Collector Recherche

## 17 décembre — Retour au portail

Le raccourci **← CONNECT** utilisait par défaut le portail de production, même en préproduction. Il reprend maintenant la destination validée par [Mon compte](../../avereo-platform/docs/fonctionnalites-communes.md#informations-dutilisation-dans-mon-compte). Le sas fournit `connect_portal_url`. Sans portail valide, le raccourci reste masqué. `VITE_CONNECT_URL` ne sert qu’en local pour une adresse de boucle locale. Le corpus, les sauvegardes et les onglets ne changent pas.

## Source

- Pas de source historique `.txt` : application nouvelle, créée le 24/09/2026.
- Spécification : `04_Proposition_Collector_Recherche-v1.md` et `03_Prompt_AVEREO_Collector_Optimise.md` (§ 20, 21, 25, 29), dans le dossier AVEREO COLLECTOR.

## Intégration CONNECT

- Même schéma que Thermo et Drone : `public/index.php`, `public/connect/entry.php` et `public/connect/logout.php` avec `AVEREO_GATE_APP = 'recherche'`.
- `public/connect/gate.php` est copié depuis `avereo-platform/shared/connect-gate.php` par `prepare-connect-gate.mjs`.
- `public/.htaccess` est identique à celui de Thermo : toutes les pages passent par `index.php`, `/connect` reste accessible.

## Dépendances

- Runtime : react, react-dom, zustand, minisearch (recherche plein texte), idb-keyval (IndexedDB, déjà utilisé par Thermo et Rapport).
- Dev : @vitejs/plugin-react, vite 5, vitest 2.
- Aucun CDN ni police externe : polices système.

## APIs navigateur utilisées

- IndexedDB (corpus), sessionStorage (dernière recherche).
- File API (import), Blob et URL.createObjectURL (sauvegarde).
- navigator.clipboard, avec un repli `execCommand('copy')`.

## Validation

Voir la description de la pull request.

## 6 novembre 2026 — Menu de compte commun

Le menu est dans l’en-tête, avec le lien vers les sauvegardes existantes. Le corpus reste dans IndexedDB ; ce menu n’ajoute pas de synchronisation en ligne.

Le périmètre transverse est demandé explicitement par le responsable. [Contrat commun](../../avereo-platform/docs/fonctionnalites-communes.md) et [preuve du lot](../../avereo-platform/docs/qualification-mon-espace.md). Aucune migration, modification de secret ou de droit ; tests sur données fictives.

## 7 novembre 2026 — Module Missions en recette locale

Le corpus ne contient pas de dossier client. Missions ouvre un formulaire autonome. Les six formats de citation ont été contrôlés dans le navigateur sur des références fictives. [Recette commune](../../avereo-platform/docs/preparation-missions.md).

## 2026-11-08 — Modèle commun

L’export du corpus chargé est accessible depuis les écrans de recherche. [Modèle partagé](../../avereo-platform/docs/modele-affichage.md).

## 9 novembre 2026 — Navigation commune

Les onglets métier et le retour vers CONNECT suivent le bandeau commun. [Modèle](../../avereo-platform/docs/modele-affichage.md).

## 10 décembre 2026 — Identité de société

Écart volontaire de contenu imprimé : le profil commun [report-organization.json](../../avereo-platform/data/report-organization.json) reflète l’immatriculation du 19 novembre 2026. Les champs TVA et assurance restent vides et non imprimés. [Détail](../../avereo-platform/docs/identite-livrables.md).

## 30 décembre — Onglet Formations

Écart avec la V1 statique : `public/api/` lit la base de Collector sur le serveur. La recherche reprend `search.py` de Collector (mots, pluriels, tous les mots puis au moins un, classement). Voir [le déploiement](deployment.md#recherche-dans-les-formations-base-de-collector).
