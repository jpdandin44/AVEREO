---
project: avereo-app-saisie-unique
document_type: readme
title: AVEREO Saisie unique
status: active
version: git
created: 2026-11-06
updated: 2026-11-30
owner: jpdandin
tags: [avereo, saisie-unique, documentation]
---

# AVEREO Saisie unique

Application statique AVEREO UNI pour renseigner un dossier, préremplir ses documents (aperçus et modèles PDF/Word originaux) et suivre les dossiers. Elle utilise React, esbuild et le stockage du navigateur ; les exemples sont fictifs. Aucun backend métier ni compte propre à UNI : en préproduction, l'accès passe par AVEREO CONNECT (passerelle PHP), et les dossiers restent dans le navigateur.

Prérequis : Node.js et npm. Dans `frontend/` : `npm install`, `npm test`, `npm run build`. Ouvrir ensuite `frontend/dist/index.html`. Les paramètres privés facultatifs `frontend/valeurs-locales.json` restent ignorés par Git.

Sources : [cadrage](docs/00-cadrage.md), [catalogue](docs/00-catalogue-champs.md), [développement local](docs/01-developpement-local.md), [état des lieux et audit du 30 novembre 2026](docs/02-etat-des-lieux-audit.md), [suivi humain](docs/suivi-chantier.json). Le suivi humain conserve ses événements ; le versement du code ne les remplace pas.

Le menu **Mon espace** donne accès aux dossiers locaux et aux préférences. [Règle commune](../avereo-platform/docs/fonctionnalites-communes.md).

[Architecture](architecture.md) · [Exigences](requirements.md) · [Suite](roadmap.md) · [Décisions](decisions.md) · [Changelog](changelog.md).
