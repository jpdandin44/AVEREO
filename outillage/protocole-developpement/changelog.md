---
project: protocole-developpement
document_type: changelog
title: Évolutions du protocole commun
status: active
version: git
created: 2026-10-03
updated: 2026-12-17
owner: jpdandin
tags: [developpement, github, cockpit]
---

# Changelog

## 2026-12-17

Contrôle des accès et de l’information des utilisateurs pour chaque entrée des applications AVEREO. Vérification des preuves par environnement, avec conservation du comportement des autres projets.

## 2026-10-03

- Création du processus local → préproduction → production et prochaine itération.
- Skill commun, modèle de preuves, contrôleur de passage et raccordement au cockpit de revue local.
- Référencement utilisateur pour les développements futurs ; les décisions existantes et les déploiements des projets restent distincts.
- Installation dans les deux emplacements utilisateur par liens vers une source unique, et ajout de la règle 23 aux consignes globales.
- Validation du skill, douze tests du contrôleur et contrôle du cockpit local ; aucune livraison distante de projet réalisée.
- Ajout de l'appel court `$dev` et du mot-clé `DEV :`, avec un alias installé qui renvoie au protocole existant.
- Rattachement du socle à AVEREO pour une distribution commune aux dépôts ; installateur utilisateur et CI ciblée du protocole. Les projets conservent leurs suivis et accords.

## 2026-10-04

- Règle et modèle de suivi à quatre phases, avec conservation de l’historique et des checklists obligatoires.
- Adaptation du cockpit du protocole ; les décisions humaines restent inchangées.
