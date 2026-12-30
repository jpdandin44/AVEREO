---
project: avereo-app-passeport-immo
document_type: documentation-index
title: Documentation Passeport Immo
status: active
version: git
created: 2026-10-03
updated: 2026-12-08
owner: jpdandin
tags: [passeport-immo, local]
---

## 8 décembre — Candidat local de liaison directe

[Liaison développée et qualification locale](liaison-directe-rapport.md#candidat-local-20261208) · [delta source et parité](source-audit-liaison-rapport.md), distincte des anciennes preuves de livraison et de la future revue hébergée.


## 26 novembre — imports en lots et liaison directe

[Correctif local, matrice de parité et recette des 27 fichiers](source-audit-import-lots.md) · [Préparation de la liaison directe Rapport vers Passeport](liaison-directe-rapport.md). Le premier est un candidat local à relire ; la seconde reste une proposition. Les reçus et audits approuvés ci-dessous sont conservés.

# Documentation Passeport Immo

## Organisation documentaire

[Corbeille, dossiers par catégorie, icônes, couleurs et ordre manuel](organisation-documents.md) : PR153 fusionnée, [livraison privée et recette humaine](preproduction-organisation.md). Les preuves locales/CI et la qualification hébergée restent distinctes.

## Reprise courante et fichiers compressés

[Import de rapports et archives volumineux](import-volumineux.md) : candidat PR146 à 500 Mo livré en préproduction privée ; [livraison, preuves et recette humaine](preproduction-import-volumineux.md).

[État des lieux et reprise](reprise-documents-compresses.md) · [Guide et recette des archives](documents-compresses.md) · [Annexe de parité](source-audit-documents-compresses.md) · [Suivi de l’évolution](../data/suivi-documents-compresses.json). Les dossiers datés et approuvés restent des références historiques ; le nouveau lot a sa propre revue.

[Livraison privée après PR144](preproduction-archives.md) : candidat fusionné et installé dans la seule préproduction, récupération fraîche et retour arrière vérifiés, recette HTTPS/navigateur réussie ; revue humaine en attente dans le reçu lié.

[Préparation de la mise en production après PR nº82 et D06](04-mise-en-production.md) ·
[Validation récupérée et archives vérifiées](../api/production-readiness-observation.json).
La phase 2 est approuvée ; son commentaire autorise le passage en production.
La phase 3 est en préparation, avec les prérequis techniques décrits dans le suivi.
Les six livrables de Préproduction approuvés sont figés ; leur suite est documentée
dans le dossier de production sans réécrire les preuves humaines.

[Raccordement CONNECT et écart f](02-integration-connect.md) ·
[Installation privée et retour arrière](deployment.md).
Les audits initiaux et les cinq livrables approuvés restent figés ; le rapport
d'intégration documente le nouvel écart sans les réécrire.

[État des lieux](00-etat-des-lieux.md) · [Audit source](source-audit.md) ·
[Reprise et recette](01-reprise-identique.md) · [Accès au suivi](acces-suivi-local.md) ·
[Point de session](point-session.md).

Le [suivi JSON](suivi-chantier.json) fait foi pour les statuts et décisions de phase.
[Tableau Markdown](tableau-de-bord.md) et [tableau HTML](tableau-de-bord.html) sont dérivés.

[Itération générée](iteration-developpement.md) ·
[Preuves du raccordement et du PDF](raccordement-cockpit.md) ·
[Raccordement au protocole](../workflows/developpement-github-cockpit.md).
Le bloc `developmentWorkflow` du même JSON pilote l'itération ; aucune seconde
source de statuts ni d'accords.

[Qualification de la cible o2switch](qualification-preproduction.md).
[Préparation du lot privé](../workflows/preparer-preproduction.md).

## Documents du client et progression

[Guide documentaire](documents-bien.md) · [Comparatif ExamIn](progression-examin.md) ·
[Audit de l’écart documentaire](source-audit-documents.md) · [Mapping des quatre phases](mapping-phases.md).
L’audit et la matrice initiaux validés restent des preuves historiques inchangées.

[Coupes avant/après et reprise dans Coupe](coupes-bien.md) : sources, hypothèses,
exports et intégration dans le dossier documentaire local.

La [vérification de préproduction et des prérequis CONNECT](verification-preproduction.md)
conserve les contrôles du candidat documentaire, la préparation fermée et les
blocages observés avant installation. Le [rapport de préproduction](03-preproduction.md)
et les reçus liés décrivent les installations et contrôles ultérieurs.

## Identité du devis — candidat local

[Audit de l’écart i et matrice de conservation](source-audit-identite-livrables.md).
L’identité AVEREO est commune ; les preuves historiques de parité restent intactes.
