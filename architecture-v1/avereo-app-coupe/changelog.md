---
project: avereo-app-coupe
document_type: changelog
title: Historique des changements
status: active
version: git
created: 2026-11-04
updated: 2026-12-10
owner: jpdandin
tags: [avereo, acces, documentation]
---

# Historique des changements

## 17 décembre 2026 — Supprimer un projet en ligne (2.2.0, candidat local)

Bouton « Supprimer en ligne » : choix du projet dans la liste du compte, puis confirmation définitive. L’API de suppression existait depuis la base de projets en ligne mais l’écran ne l’appelait pas. Les fichiers enregistrés sur l’appareil ne sont pas touchés.

## 4 novembre 2026

Candidat local : contrôle de la période et des droits par la politique privée CONNECT, y compris pour une session déjà créée. Socle documentaire complété depuis les sources existantes ; aucune livraison hébergée par ce lot. [Qualification](../avereo-app-connect/docs/acces-temporaires-applications.md).

## 6 novembre 2026 — Mon espace commun

Candidat local : Le menu est au pied de la barre latérale. Ouvrir en ligne et l’action d’authentification existante sont conservés ; le mode jeton API local reste accessible. [Suivi du lot](../avereo-platform/data/suivi-fonctions-communes.json).

## 2026-11-06 — Projets et préférences propres

Mes projets ouvre le sélecteur natif des projets en ligne. Les préférences propres à Coupe règlent la grille et l’aimantation de l’éditeur dans ce navigateur. Le candidat de livraison doit appliquer ces raccordements à la variante HTML hébergée en conservant ses traitements OAuth et ses API. Candidat local PR #121 ; installation hébergée distincte.

## 7 novembre 2026 — Missions depuis le dossier

Le candidat local raccorde le dossier au module commun. [Adaptation et preuves](docs/source-audit.md).

## 10 décembre 2026 — Version 2.0.1 : faille PDF.js

Correction de CVE-2024-4367 : un PDF importé comme plan ne peut plus exécuter de code. PDF.js passe de 2.16.105 à 4.4.168, chargé à la demande, avec `isEvalSupported: false`. Candidat local ; aucune livraison hébergée par ce lot. [Détail et limites](docs/source-audit.md).
