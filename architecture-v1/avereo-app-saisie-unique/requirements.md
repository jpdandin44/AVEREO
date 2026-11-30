---
project: avereo-app-saisie-unique
document_type: requirements
title: Exigences de Saisie unique
status: active
version: git
created: 2026-11-06
updated: 2026-11-30
owner: jpdandin
tags: [avereo, saisie-unique, documentation]
---

# Exigences de Saisie unique

Les exigences E01 à E12 restent dans le [cadrage](docs/00-cadrage.md) et les champs dans le [catalogue](docs/00-catalogue-champs.md). Application autonome, exemples fictifs et aucun backend métier dans le périmètre courant.

Mon espace conserve les actions locales et masque les fonctions de compte indisponibles. Le nom des données doit indiquer leur portée locale. Connexion en ligne : l'accès hébergé passe par AVEREO CONNECT (ticket de lancement signé, puis session UNI de 30 minutes), sans compte propre à UNI ni synchronisation des dossiers. Données réelles : soumises à une décision distincte d'hébergement et de conformité ; l'[état des lieux du 30 novembre](docs/02-etat-des-lieux-audit.md) signale aussi le cloisonnement des dossiers par utilisateur comme prérequis.
