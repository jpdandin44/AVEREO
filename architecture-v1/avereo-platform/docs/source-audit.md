---
project: avereo-platform
document_type: source-audit
title: Audit source du socle
status: active
version: git
created: 2026-11-04
updated: 2026-12-18
owner: jpdandin
tags: [avereo, acces, documentation]
---

## 18 décembre 2026 — Ancien menu en cache

Une ancienne copie du script à adresse fixe masquait la version et les liens juridiques après livraison. La [préparation des pages](versionnage.md#identité-du-paquet-ouvert) lie ces informations au paquet. Rejouer le changement de version sans vider le cache sur les versions installées.

## 17 décembre 2026 — Menu commun

Les quatorze réserves initiales de détection sont levées dans les sources du candidat. Le contrôle porte sur les entrées, les liens et la notice. Les essais locaux sur deux tailles d’écran complètent l’inventaire. La disponibilité des documents hébergés, leur validation et les droits en situation réelle restent à vérifier. [Périmètre et tests](fonctionnalites-communes.md#informations-dutilisation-dans-mon-compte).

## 17 décembre 2026 — Inventaire des entrées

Le contrôle antérieur portait surtout sur les fichiers communs et les pages principales. Le [contrôle par entrée](fonctionnalites-communes.md#vérifier-chaque-entrée) inclut désormais Rapport Light, les deux accès RGA, les éditeurs intégrés, le portail CONNECT, Vision et le fichier autonome. Lors du relevé initial, le module Développements de Projet ne montre pas de menu commun dans les sources examinées. Examiner son contexte d’ouverture et les réserves d’information du manifeste en recette. Aucune modification du comportement des applications dans ce lot.

## 21 novembre — Contrat commun de volumes

Ajout générique limité aux nombres d’octets, unités décimales/binaires et budget mémoire PHP. Les validations métier et droits restent dans les applications. Copies API dérivées contrôlées à l’octet, sans source concurrente ni modification de configuration privée. [Qualification locale et réserves](../../avereo-app-rapport/docs/volume-sans-perte.md).


## 12 novembre 2026 — Préférence personnelle du médaillon

Nouvelle source commune et stockage privé CONNECT, sans réimplémentation dans chaque application. Les copies sont générées, pas modifiées manuellement. Le modèle public #137 reste historique ; Saisie unique autonome est l'exception hors ligne explicitée. Les fonctions métier et contrôles privés restent inchangés. [Contrat et limites](medaillon-personnel.md).

## 8 novembre 2026 — Outils complémentaires

La version livrée de #127 présentait Missions dans Coupe, RGA et Passeport Immo. Dans le candidat local, ces surfaces ne chargent ni le formulaire ni les modèles de mission. Rapport conserve son générateur sur le domaine partagé avec RGA. [Suivi et étendue des essais](../data/recette-missions/outils-complementaires.json).

## 2026-11-06 — Qualification hébergée du correctif RGA

PR #122 est fusionnée et son fichier RGA identique au candidat testé est installé. Le [reçu](livraison-mon-espace.md) confirme la navigation depuis la carte intégrée et la conservation de tous les autres fichiers, configurations et plannings. Les constats de correction locale ci-dessous deviennent historiques.


# Audit source

## 6 novembre 2026 — Livraison et recette hébergée

Les 40 fichiers PR #121 sont installés après accord explicite et contrôle de leur
empreinte. Le [reçu de livraison](livraison-mon-espace.md) sépare conservation,
résultats du navigateur et réserves RGA/Coupe. Le correctif RGA est limité au
déclenchement de la liste de projets ; il est testé localement, non installé.
Le composant partagé ne change pas, deux tests de navigation complètent sa suite.

Le lot du 4 novembre conserve le sas partagé et son mécanisme de génération. Le cookie conserve désormais l’identité signée ; le paramètre `connect_trial_access_file` active le contrôle de période, révocation et applications. Les tests ciblent le code réellement copié, avec transport HTTP local. Les modèles d’application et l’infrastructure locale restent inchangés. [Périmètre](../../avereo-app-connect/docs/acces-temporaires-applications.md).

## 6 novembre 2026 — Composant de compte

Le premier composant #119 ne lit aucune identité et ne stocke aucune donnée. Les actions natives sont raccordées par emplacements ; son style reste indépendant des feuilles applicatives. Les liens CONNECT utilisent la métadonnée publique après contrôle d’accès. [Intégration, tests et limites](qualification-mon-espace.md).

La [préparation après fusion](preparation-mon-espace.md) compare les cibles réelles
au build. Les traitements de connexion Coupe, le sas Passeport et le classement
Projet installés sont préservés. Les outils ne travaillent que dans les copies
privées ; le manifeste réduit trace les 37 fichiers proposés.

## Extension PR #121

Le composant conserve désormais uniquement des préférences par application, dans des clés localStorage séparées. Les catalogues restent métier ; Thermo et RGA possèdent leurs listes locales distinctes. Les 37 fichiers de la préparation #119 sont historiques. La [règle révisée](fonctionnalites-communes.md) et la [qualification](qualification-mon-espace.md) décrivent le candidat courant, ses limites et ses contrôles.

## 2026-11-06 — Source partagée des livrables

Le logo historique de Rapport est déplacé sans transformation vers la source
commune ; son export initial reste compatible. Les raccordements ne modifient ni
calcul, ni données, ni habilitations. [Audit et qualification](identite-livrables.md).

## 7 novembre 2026 — Source du module Missions

Le nouveau module commun produit des copies de travail à partir du dossier ouvert. Les modèles Word restent privés, le catalogue porte leur empreinte et les intégrations métier restent explicites. [Périmètre et preuves](preparation-missions.md).

Les ordres Projet et Coupe de la livraison #125 comportaient la fiche d’intervention et aucune tâche métier. La version #127 installée en préproduction a livré les étapes des quatre offres et les coordonnées du client depuis les deux cadres. [Constat et suivi](../data/recette-missions/ordres-prestations.json) · [Preuve hébergée](../data/recette-missions/livraison-ordres-preproduction.json).

## 2026-11-08 — Affichage partagé

Le composant participe à la construction des neuf applications et du module RGA. [Comportements et limites du candidat](modele-affichage.md).
