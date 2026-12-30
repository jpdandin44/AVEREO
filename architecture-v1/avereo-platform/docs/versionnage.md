---
project: avereo-platform
document_type: standard
title: Numéros de version des applications AVEREO
status: active
version: git
created: 2026-12-09
updated: 2026-12-18
owner: jpdandin
tags: [avereo, version, livraison]
---

# Numéros de version

## Ce qui est affiché

`2026.12.09-V2.0.0 (f89f814)` : date de construction du paquet, numéro de l'application, commit.

- Dans l'application, ouvrir « Mon compte » : la version est en bas du menu, précédée de « Préproduction » ou « Local » hors production.
- Pour les neuf paquets web, comparer avec `/version.json` sur le même site. Ce fichier identifie le paquet du serveur.
- UNI embarque la date, le numéro et le commit dans son fichier autonome. L’ouverture du menu fonctionne sans réseau.

## Identité du paquet ouvert

La [construction commune](../../../.github/scripts/o2switch/construire.sh) contrôle les fichiers interdits, puis [prépare les pages](../../../.github/scripts/o2switch/preparer-menu.mjs) avant le calcul de l’empreinte. Chaque entrée web référence le menu par une URL qui inclut la date, le numéro et le commit. Les valeurs proviennent du même `version.json` et restent dans la page. Les sources et le répertoire de travail ne sont pas des paquets de livraison.

Une page déjà ouverte ou disponible hors connexion garde son propre numéro. Après une livraison, enregistrer le travail en cours puis rouvrir l’application. Une page sans version intégrée interroge `/version.json` sans cache à l’ouverture du menu, par exemple le cockpit privé sur le site Projet. Dans ce dernier cas, le numéro du site ne prouve pas la révision du module installé séparément.

Vision prépare sa page avant que Workbox calcule les révisions. Le rechargement proposé reste volontaire pour préserver le relevé en cours. Rapport prépare la même URL dans son cache hors ligne. Les requêtes d’accès et les données de compte restent hors de ce cache. Le fichier UNI doit être remplacé pour changer de version. La construction générique ne valide pas les modèles privés.

## Vérification de la livraison

1. Partir d’un navigateur ayant déjà ouvert la version précédente. Rouvrir l’application sans vider le cache. Comparer le bas du menu au reçu de la livraison et au numéro attendu.
2. Vérifier les cadres et éditeurs, Light et les deux vues RGA. Dans Projet, rejouer les [contrôles du cockpit](../../avereo-app-projet/docs/preproduction-developpements.md#entrée-du-planning). Sur chaque écran, contrôler les liens juridiques en revenant à la tâche en cours.
3. Vérifier la réouverture hors ligne de Rapport et Vision après installation, puis ouvrir le fichier UNI de démonstration hors ligne. Ne jamais présenter l’ancienne copie comme la dernière version en ligne.

Les [tests communs](fonctionnalites-communes.md#vérification-locale-et-limites) séparent l’inventaire, les simulations dans le navigateur et la recette hébergée. Toute promotion autorisée reprend le paquet qualifié en préproduction avec son empreinte originale.

## Quand changer le numéro

Les numéros sont dans [versions.json](../data/versions.json), un par application.

| Changement | Exemple |
| --- | --- |
| Correction | 2.0.0 → 2.0.1 |
| Nouvelle fonction | 2.0.1 → 2.1.0 |
| Refonte | 2.1.0 → 3.0.0 |

Toute PR qui modifie les fichiers publiés d'une application augmente son numéro. Un changement dans `architecture-v1/avereo-platform/shared/` concerne toutes les applications. La documentation, les tests et les fichiers de suivi ne comptent pas. La CI refuse la PR sinon (`.github/scripts/check-versions.mjs`).

Deux PR ouvertes sur la même application demandent le même numéro : la seconde à être fusionnée doit l'augmenter à nouveau.

## Remise à 1.0.0 du 21 décembre 2026

Aucun utilisateur n'étant en production, toutes les applications repartent de 1.0.0. Les anciens numéros sont conservés dans [versions-reinitialisation.json](../data/versions-reinitialisation.json). C'est la seule baisse admise par la CI : elle exige que la PR ajoute ce fichier avec les numéros exacts de la base, et refuse ensuite toute modification du fichier. Les reçus de livraison antérieurs gardent leurs numéros 2.x : jusqu'à la livraison suivante de chaque application, le cockpit peut afficher une production en 2.x et une préproduction en 1.x.
