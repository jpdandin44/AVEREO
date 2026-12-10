---
project: avereo-platform
document_type: standard
title: Numéros de version des applications AVEREO
status: active
version: git
created: 2026-12-09
updated: 2026-12-09
owner: jpdandin
tags: [avereo, version, livraison]
---

# Numéros de version

## Ce qui est affiché

`2026.12.09-V2.0.0 (f89f814)` : date de construction du paquet, numéro de l'application, commit.

- Dans l'application, ouvrir « Mon compte » : la version est en bas du menu, précédée de « Préproduction » ou « Local » hors production.
- Sans connexion, à l'adresse `/version.json` de l'application, par exemple `https://rapport.avereo.fr/version.json`.
- AVEREO UNI (fichier autonome) : dans « Mon compte » également.

La chaîne de livraison reprend en production le paquet de la préproduction : la même version porte donc la même date sur les deux. Les applications encore livrées sans cette chaîne (Drone, Projet, Recherche, Thermo) sont reconstruites à chaque publication : leur date est celle de la publication, comparer le numéro et le commit.

Une application ouverte hors ligne depuis son cache n'affiche pas de version.

## Quand changer le numéro

Les numéros sont dans [versions.json](../data/versions.json), un par application.

| Changement | Exemple |
| --- | --- |
| Correction | 2.0.0 → 2.0.1 |
| Nouvelle fonction | 2.0.1 → 2.1.0 |
| Refonte | 2.1.0 → 3.0.0 |

Toute PR qui modifie les fichiers publiés d'une application augmente son numéro. Un changement dans `architecture-v1/avereo-platform/shared/` concerne toutes les applications. La documentation, les tests et les fichiers de suivi ne comptent pas. La CI refuse la PR sinon (`.github/scripts/check-versions.mjs`).

Deux PR ouvertes sur la même application demandent le même numéro : la seconde à être fusionnée doit l'augmenter à nouveau.
