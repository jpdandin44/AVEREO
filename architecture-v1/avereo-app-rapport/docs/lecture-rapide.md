---
project: avereo-app-rapport
document_type: feature-contract
title: Lecture rapide des observations — Terrain et titres
status: active
version: git
created: 2026-12-07
updated: 2026-12-08
owner: jpdandin
tags: [rapport, lecture, terrain, observations, preproduction]
---

## 2026-12-08 — Retour Android et extension locale

Le responsable confirme le fonctionnement général sur Android. À classer est maintenant repliable dans le nouveau candidat local, avec les mêmes gardes, commandes globales et accès depuis un plan ; densité facultative ajoutée. [Contrat et preuve JSON](suite-lecture-sauvegarde-photos.md). Les réserves détaillées de la livraison antérieure ne sont pas cochées automatiquement.


# Lecture rapide dans Analyse globale

Le responsable retient le lot OPT07-01/02 le 7 décembre et demande son développement puis la préparation du passage en préproduction. Le lot concerne l’écran Observations d’Analyse globale. L’installation, le merge et la production restent des opérations distinctes ; aucun accord n’est déduit des contrôles techniques.

## Comportement

Terrain dispose du même mécanisme de repli que Bâti. Il reste ouvert initialement ; Bâti garde son comportement initial. Tout replier inclut les deux groupes. Lecture synthétique ouvre Terrain et Bâti et replie les fiches : chaque constat garde son numéro et son titre, y compris Sans titre et les observations à classer. Les détails, commandes d’ordre et corbeilles de ces fiches repliées sont masqués dans cette vue ; ouvrir un titre les retrouve. Tout déplier réaffiche les fiches et leur présentation détaillée.

Les titres des chapitres Eau, Air, Terre, Feu restent présents. Terrain et Terre ne sont pas regroupés ; T1/T2 restent indépendants des numéros du Bâti. L’ordre ne change pas. Un lien depuis un plan, une localisation ou l’ajout d’un constat Terrain rouvre le groupe nécessaire.

Le repli réutilise la protection existante : une fiche contenant une dictée, un dialogue photo ou un traitement photo actif reste ouverte avec un message. Aucun arrêt de traitement ni effacement de saisie n’est déclenché. Les états restent des préférences d’interface ; les éléments sont montés et leur corps est masqué, sans filtre sur le dossier.

## Données, sécurité et compatibilité

Aucun champ JSON, schéma SQL, API, règle de compte ou droit n’est ajouté. Textes, photos originales/préparées, plans, repères, signature et champs inconnus restent conservés. Le parcours Technique garde Mission → Constats → Rapport ; il ne reçoit pas la nouvelle commande de lecture globale. La confirmation avant suppression, la visibilité de sauvegarde et la protection avant fermeture demeurent en place.

Le code des restitutions Word et de publication est inchangé. Les replis ne déterminent jamais les constats exportés. Word expert/client exacts → relecture/corrections → validation → conversion manuelle du client approuvé → contrôle PDF → publication distincte reste la règle ; auteur possible, second expert facultatif.

Les commentaires/légendes photo, la date affichée, deux photos par ligne, la densité de l’interface, la liaison directe Passeport et la livraison PR216 ne sont pas ajoutés à ce lot. Les réserves de volume, photothèque, Projet et de la revue Word réelle restent dans leurs suivis.

## Critères et preuves locales

| Critère | Résultat local établi |
| --- | --- |
| LR-01 — Terrain | Repli/réouverture au clavier dans le navigateur, T1/T2 conservés. |
| LR-02 — Titres | Sept titres visibles dans le cas fictif : Terrain, quatre chapitres du Bâti, Sans titre et À classer ; pas de commandes d’ordre/corbeilles dans les fiches repliées synthétiques. |
| LR-03 — Navigation | Ouverture d’une fiche, édition fictive puis restauration du texte, Tout déplier et accès depuis Voir la fiche T1 contrôlés. |
| LR-04 — Activité | Fixture du composant réel : états simulés de dictée, transfert photo et éditeur photo retiennent la fiche ouverte. Fin d’activité permet le repli ; texte intact. Aucun microphone/caméra réel testé. |
| LR-05 — Conservation | Deux téléchargements encadrant uniquement des replis sont strictement égaux en JSON. Les textes et empreintes des médias des deux Word restent identiques après changement de vue. La première comparaison incluant une édition fictive restaurée ne diffère que par updatedAt, conservé comme trace distincte. |
| LR-06 — Voisinage | Confirmation de suppression puis annulation contrôlées dans Global et Technique ; sept constats conservés. Protection de copie locale présente ; règles et tests de sauvegarde PR225 conservés, sans nouvelle sauvegarde serveur dans cette vue sans compte. |

Vue étroite de 390 pixels : sept titres visibles, pas de débordement horizontal constaté. Ce contrôle navigateur ne remplace pas un essai physique Android. Les deux Word fictifs sont vérifiés dans leurs conteneurs et contenus ; la pagination native et la recette hébergée de cette version restent à effectuer.

[Preuves locales](<C:/Users/examg/OneDrive/Documents/AVEREO_2/preprod-acces-local/outillage/acces-preproduction/archives/rapport-lecture-rapide-20261207/browser-local.json>). Les tests Node existants et la construction du candidat sont consignés dans la même archive ; les fichiers de recette navigateur ne font pas partie de l’entrée de construction publiée.

## Revue locale

1. Ouvrir [le service local de revue](http://127.0.0.1:5266/), puis Reprendre le dossier fictif LR-FICTIF-20261207. Ce service sans compte n’utilise pas CONNECT et ne prouve pas une connexion hébergée.
2. Dans Observations, replier/réouvrir Terrain, puis Lecture synthétique. Vérifier les titres T1/T2, les quatre chapitres et le constat à classer.
3. Ouvrir un titre, lire son contenu, puis Tout déplier. Depuis les plans, Voir la fiche T1 doit aussi rouvrir Terrain.
4. Demander une suppression puis Annuler. Comparer les compteurs ; sauvegarder une copie JSON avant de fermer.

Le [scénario de protection fictif](../frontend/tests/lecture-rapide-guard.html) est servi localement à [cette adresse de recette](http://127.0.0.1:5266/tests/lecture-rapide-guard.html) : sélectionner une activité simulée, saisir du texte et demander la lecture synthétique. La fiche reste ouverte jusqu’à Aucun traitement. Aucun matériel ou service réel n’est sollicité.

## Phases et passage

| Phase | État du lot |
| --- | --- |
| Cadrage | Périmètre retenu par le responsable ; références OPT07-01/02 et critères conservés. |
| Développement local | Implémentation et vérifications locales réalisées ; candidat/PR et CI suivis dans le cockpit. Revue humaine distincte. |
| Préproduction | Préparation du paquet et du plan ; aucune installation par cette demande. Vérifier la cible, les accès, l’inventaire courant, la sauvegarde fraîche et la restauration sur copie avant toute future écriture. |
| Mise en production | Non engagée. |

La référence opérationnelle est [le suivi canonique](<C:/Users/examg/OneDrive/Documents/AVEREO_2/preprod-acces-local/outillage/acces-preproduction/suivi-chantier.json>), bloc `rapportV2Technique20261124.lectureRapide20261207`. La branche existante de recette conserve la PWA, PR221 et PR225 ; les sept changements documentaires antérieurs restent hors du commit de ce lot. L’artefact destiné à une installation future doit préserver les deux fichiers d’accès hébergés déjà signalés, sans réinstaller tout le paquet historique.
