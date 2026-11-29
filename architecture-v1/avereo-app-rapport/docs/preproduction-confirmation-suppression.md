---
project: avereo-app-rapport
document_type: deployment-preparation
title: Préproduction de la confirmation avant suppression
status: active
version: git
created: 2026-11-29
updated: 2026-11-29
owner: jpdandin
tags: [rapport, preproduction, ret28, preservation]
---

## État après livraison du 29 novembre

Installation effectuée et contrôlée sur le candidat `285a10cfed3fe4b546745d249446693573831ef7`, sans fusion des PR. [Reçu, sauvegardes et conservation](<C:/Users/examg/OneDrive/Documents/AVEREO_2/preprod-acces-local/outillage/acces-preproduction/archives/rapport-pr221-preproduction-20261129/installation-et-controles.md>). La connexion native via CONNECT a réussi et l’accueil Rapport est ouvert sur le JS du candidat exact, sans modification de dossier. La revue humaine des deux parcours reste à effectuer après protection du brouillon présent. La préparation détaillée ci-dessous est conservée comme historique du passage.

# Préproduction de la confirmation avant suppression

## Demande et candidat

Le 29 novembre, le responsable signale ne pas accéder à CONNECT local et demande de pousser en préproduction pour effectuer ses tests. Cet accord autorise l’installation de RET28-01 dans Rapport préproduction, après contrôles, sauvegarde fraîche et restauration sur copie. Il ne constitue ni une revue fonctionnelle réussie, ni un merge, ni un accord de production ou de changement de droits.

Le correctif reste dans [PR221](https://github.com/jpdandin44/AVEREO/pull/221), source `890fe3d8ae986b990a70682db5a77761edb3a1e3`. L’inspection de la cible a trouvé le mode application installable de [PR219](https://github.com/jpdandin44/AVEREO/pull/219), source `0c0df8b4e8d91dc65738a37056c5d856100039c4`, déjà servi. Le JS principal est identique ; manifeste et service worker sont équivalents après normalisation des fins de ligne.

Installer le frontend de PR221 seul retirerait le comportement installé. Une branche de recette `recette/rapport-pr221-preproduction`, dans la même copie Git, conserve donc le frontend installable et y intègre les seules modifications de suppression de PR221. Aucune nouvelle fonction PWA n’est développée, aucun autre chat ou compte n’est modifié. PR221 et PR219 restent séparées et ouvertes ; cette branche de recette ne doit pas être fusionnée automatiquement. L’intégration automatique des deux frontends est sans conflit ; les documents des deux lots restent sous leurs sources respectives.

## Contrôles et installation prévue

- 284 tests frontend réussis, construction avec `VITE_ENABLE_ONLINE_SYNC=true` réussie. Le candidat combiné et sa CI sont identifiés dans le suivi canonique avant installation.
- Cible exclusive : [Rapport préproduction](https://rapport-preprod.avereo.fr/), racine cPanel `/home/daje3540/rapport-preprod.avereo.fr`, entrée depuis [CONNECT préproduction](https://connect-preprod.avereo.fr/?app=rapport).
- Transfert privé, inventaire frais de la cible et vérification des empreintes avant toute écriture. Les différences autorisées sont celles des nouveaux fichiers d’interface, de l’index et du service worker. Aucun backend, configuration privée, règle d’accès hébergée ou ancien asset n’est remplacé par commodité.
- Sauvegarde des fichiers publics/configuration, base Rapport et stockages privés actifs ; restauration sur copie et comparaison des empreintes. La restauration SQL sur tables temporaires doit rester distinguée d’une reconstruction autonome de toutes les contraintes dans une base vide.
- Ordre de publication : nouveaux assets, index, puis service worker, afin que le nouveau cache trouve la nouvelle page et tous ses fichiers. Les anciennes ressources restent disponibles.
- Retour arrière limité aux fichiers effectivement écrits, avec contrôle des octets ; aucune restauration automatique de la base active.

## Revue humaine à effectuer après livraison

Le [contrat SUP-01 à SUP-07](suppression-observation.md) reste la référence. Préparer une copie fictive, protéger le brouillon présent, puis vérifier Annuler, Échap et confirmation ciblée dans Analyse globale et Rapport Technique. Contrôler les médias/plans des autres observations, la saisie vierge après le dernier constat et la conservation après sauvegarde/réouverture. Le dossier local ne doit pas être présenté comme automatiquement présent sur le serveur hébergé.

La livraison conserve Word expert/client exacts → relecture/corrections → validation Word → conversion manuelle du Word client approuvé → contrôle PDF → publication distincte. Elle ne crée aucune décision sur un rapport et ne republie aucun document.

## Phases et sources

| Phase | État à la préparation |
| --- | --- |
| Cadrage | Confirmation choisie ; revue déplacée en préproduction sur demande directe. |
| Développement local | Correctif PR221 et intégration de préservation contrôlés ; aucune revue humaine locale attestée. |
| Préproduction | Installation autorisée ; préparation, récupération et contrôles hébergés à consigner avant remise à la revue humaine. |
| Mise en production | Non engagée. |

Source canonique : `rapportV2Technique20261124.suppressionObservation20261129` dans [suivi-chantier.json](<C:/Users/examg/OneDrive/Documents/AVEREO_2/preprod-acces-local/outillage/acces-preproduction/suivi-chantier.json>). Les reçus de cette opération sont dans [l’archive dédiée](<C:/Users/examg/OneDrive/Documents/AVEREO_2/preprod-acces-local/outillage/acces-preproduction/archives/rapport-pr221-preproduction-20261129>). Leur état réel prime sur la présente liste de préparation ; aucun succès de livraison n’est anticipé ici. Les réserves V1.2/volume/R12-18, les autres RET28, PR216 non livrée et la liaison directe demeurent dans leurs lots.
