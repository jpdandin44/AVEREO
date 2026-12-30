---
project: avereo-app-recherche
document_type: decisions
title: Décisions
status: active
version: git
created: 2026-11-06
updated: 2026-12-30
owner: jpdandin
tags: [avereo, interface, fonctions-communes]
---

# Décisions

## 6 novembre 2026 — Réutiliser le menu commun

Contexte : le responsable demande de reprendre Mon espace de Projet dans toutes les applications. Décision : intégrer le composant du socle et conserver les actions natives. Raison : même présentation sans dupliquer la gestion des comptes. Conséquence : la source du socle accompagne chaque build ; aucun nouveau stockage métier.

[Règle et adaptations](../avereo-platform/docs/fonctionnalites-communes.md).

## 30 décembre 2026 — Formations servies par le serveur

Contexte : le responsable veut ouvrir en ligne la base de Collector aux membres d'une organisation, d'autres organisations voyant d'autres sources. Décision : une API PHP en lecture seule, derrière le sas, filtre les sources selon les organisations du compte, relues dans CONNECT à chaque appel. Raison : un corpus téléchargé dans le navigateur ne permet ni de cloisonner ni de retirer un accès. Conséquence : Recherche n'est plus entièrement statique, ce que son AGENTS.md réservait à la V2 ; le corpus personnel reste dans le navigateur.
