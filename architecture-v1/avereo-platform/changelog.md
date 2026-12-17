---
project: avereo-platform
document_type: changelog
title: Historique des changements
status: active
version: git
created: 2026-11-04
updated: 2026-12-17
owner: jpdandin
tags: [avereo, acces, documentation]
---

## 17 décembre 2026 — Menu partagé des dix applications

Ajout des [accès aux informations d’utilisation](docs/fonctionnalites-communes.md#informations-dutilisation-dans-mon-compte), intégration privée dans Projet et harmonisation du retour CONNECT de Recherche. Light conserve sa notice dédiée. Les [versions des candidats](data/versions.json) progressent d’une version mineure pour cette nouvelle fonction du menu. Aucune livraison hébergée dans ce lot.

## 17 décembre 2026 — Contrôles communs de développement

Ajout du [contrôle des entrées](docs/fonctionnalites-communes.md#vérifier-chaque-entrée) et des tests de non-régression des menus et informations d’usage. Aucune nouvelle version applicative.

## 10 décembre 2026 — Immatriculation dans l’identité des livrables

AVEREO est immatriculée depuis le 19 novembre (132 975 160 R.C.S. Toulouse). Le profil commun perd la mention de formation et porte le SIREN, le SIRET du siège et le greffe ; les quatre modèles de lettres sont repréparés et le catalogue suit leurs empreintes. Huit applications passent en 2.0.1. Aucune livraison. [Détail](docs/identite-livrables.md#10-décembre-2026--immatriculation).

## 5 décembre 2026 — Reçu de la préproduction CONNECT

La livraison de CONNECT en préproduction du 5 décembre est consignée dans le suivi des livraisons lu par le cockpit. Aucun code, accès ou déploiement. [Faits et limites](docs/livraisons-20261127-20261204.md#5-décembre--connect-préproduction).

## 4 décembre 2026 — Suivi des livraisons pour le cockpit

Les livraisons constatées du 27 novembre au 1er décembre (préproductions, correctif de passerelle en production, Coupe en production) sont consignées dans un suivi lisible par le cockpit. Aucun code, accès ou déploiement. [Faits et limites](docs/livraisons-20261127-20261204.md).

## 12 novembre 2026 — Médaillon individuel, candidat local

Préférences CONNECT enregistrées par compte dans un stockage privé, affichage dans les menus connectés, droits de lecture interorigines bornés et protection contre un formulaire d'une ancienne session. Le modèle public ne remplace plus le médaillon personnel. Pas de migration, de changement d'accès privé ou de déploiement. [Contrat et preuves](docs/medaillon-personnel.md).

## 8 novembre 2026 — Périmètre de génération des missions

Le candidat local retire Missions dans Coupe, les pages RGA et Passeport Immo. Rapport, Drone et Thermo conservent la génération des lettres et des ordres. [Périmètre vérifié](docs/protocole-missions.md#applications-qui-génèrent-des-missions).

## 8 novembre 2026 — Vérification des options dans Projet et Coupe

Les quatre offres ont été exercées dans les deux cadres en préproduction. Les Word ne contiennent que les options cochées, consignes et traces comprises. La rubrique facultative disparaît quand la sélection est vide. [Recette dans Chrome](docs/recette-options-ordres.md#vérification-dans-chrome-du-8-novembre-2026).

## 7 novembre 2026 — Préremplissage des ordres de mission

La PR #127 a été installée sur les sept sites de préproduction. Les quatre ordres de Projet et les quatre ordres de Coupe ont livré les consignes, les traces à conserver et les coordonnées attendues. [Recette hébergée](docs/preparation-missions.md#ordres-détaillés-de-la-pr-127-en-préproduction).

Une recette complémentaire couvre les options ajoutées et retirées, avec cinq Word téléchargés dans Coupe et toutes les combinaisons sur les deux générateurs. [Procédure et résultats](docs/recette-options-ordres.md).

## 2026-11-06 — Correction RGA PR #122 livrée

Un fichier remplacé après fusion, accord explicite et sauvegarde/restauration sur copie. Ouverture, fermeture, réouverture de Mes projets depuis la carte intégrée et nouvel essai après rechargement réussis. Réserve RGA levée, réserve Coupe conservée. [Preuves](docs/livraison-mon-espace.md).


## 2026-11-06 — Livraison autorisée et recette hébergée

PR #121 installée sur les sept cibles ; conservation et protections vérifiées. Rubriques et préférences contrôlées, réserve RGA avec correctif local testé et réserve antérieure Coupe OAuth consignées dans le [reçu de livraison](docs/livraison-mon-espace.md). Aucun changement de production.


# Historique des changements

## 4 novembre 2026

Candidat local : contrôle de la période et des droits par la politique privée CONNECT, y compris pour une session déjà créée. Socle documentaire complété depuis les sources existantes ; aucune livraison hébergée par ce lot. [Qualification](../avereo-app-connect/docs/acces-temporaires-applications.md).

## 6 novembre 2026 — Mon espace

Candidat local du menu commun, adaptations applicatives, règle transverse et contrôles de parité/accessibilité. Les données et habilitations restent hors périmètre. [Qualification](docs/qualification-mon-espace.md).

Préparation après fusion : neuf compilations actualisées, sept cibles déclarées,
paquet réduit de 37 fichiers et retour arrière vérifié sur copies privées. Les
écarts antérieurs au menu restent hors du lot ; Coupe conserve sa connexion
historique. [Dossier de livraison](docs/preparation-mon-espace.md). Aucun fichier
applicatif actif remplacé.

## 2026-11-06 — Extension des espaces applicatifs dans PR #121

Menus métier « Mes projets » et « Préférences », profil/catalogue CONNECT communs, listes locales Thermo/RGA, préférences séparées et erreurs de stockage explicites. CONNECT conserve son rôle de portail. Contrat, contrôles et préparation révisés dans le [suivi canonique](data/suivi-fonctions-communes.json). Aucun déploiement induit par ces changements.

Nouveau paquet de 40 fichiers comparé aux sept cibles et restauré sur copies privées ;
sept configurations et treize fichiers de planning Projet préservés. Quatre contrôles
techniques GitHub réussis, validation humaine encore attendue. La préparation #119
reste attachée à son ancien candidat de 37 fichiers.

## 2026-11-06 — Identité des livrables préparée localement

Nom et logo officiel mutualisés dans quatre applications ; modèle de configuration
réservée à l’administrateur d’organisation documenté. Les informations légales
restent à confirmer. Aucun déploiement. [Détail](docs/identite-livrables.md).

## 2026-11-07 — Identité provisoire de l’entreprise

Ajout de la source JSON d’entreprise et de l’affichage conditionnel dans les quatre
livrables. Valeurs fournies par le responsable ; champs d’immatriculation préparés
et vides. Nouvelles preuves locales sans remplacement des preuves du 6 novembre.
Word expert/client et Thermo, PDF Passeport téléchargés puis rendus ; Drone reste
qualifié sur composant d’impression. Aucun déploiement. [Contrat](docs/identite-livrables.md).

## 7 novembre 2026 — Lettres, ordres et recette des rapports

Préparation locale de quatre lettres AVEREO et d’un ordre Word depuis Mon espace. Le parcours vérifie les documents Rapport, Thermo, Drone et Passeport Immo, les citations Recherche et les formulaires Saisie unique. [Qualification](docs/preparation-missions.md).

Le contrôle préalable sur les sept sites de préproduction a vérifié les 27 opérations sur copies privées. Le paquet nécessite un nouveau répertoire dans la racine publique de CONNECT. [Comparaison hébergée](docs/preparation-missions.md#comparaison-sur-lhébergement-du-7-novembre-2026).

Après fusion de #125, le paquet a été livré sur les sept cibles. La recette des sept applications et de l’entrée RGA a permis de vérifier 32 lettres et huit ordres dans Word. Dans Chrome sur Windows, Projet et Coupe ont ensuite remis chacun quatre lettres et un ordre depuis leur cadre intégré, en conservant l’onglet ouvert. [Vérification des téléchargements en préproduction](docs/preparation-missions.md#vérification-des-cadres-dans-google-chrome).
