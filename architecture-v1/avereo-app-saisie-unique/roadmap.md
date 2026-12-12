---
project: avereo-app-saisie-unique
document_type: roadmap
title: Suivi de Saisie unique
status: active
version: git
created: 2026-11-06
updated: 2026-12-12
owner: jpdandin
tags: [avereo, saisie-unique, documentation]
---

# Suivi de Saisie unique

Le développement local de la PR #113 est présent. Les statuts et événements humains restent dans [le suivi existant](docs/suivi-chantier.json) ; leur décalage avec le versement du code est documenté dans [le livrable local](docs/01-developpement-local.md).

Le lot transversal du 6 novembre ajoute Mon espace, sans modifier ces événements ni engager un backend. [Fiche canonique du seul lot de menu](../avereo-platform/data/suivi-fonctions-communes.json).

## État au 23 novembre 2026

- La PR #179 (pilotage des dossiers, formulaires de démonstration, entrée CONNECT et candidat PHP protégé) est fusionnée depuis le 22 novembre. Le candidat reste local : [candidat de démonstration](docs/demo-2026-11-23.md).
- UNI est présent en préproduction : le 23 novembre, `https://uni-preprod.avereo.fr/` redirige vers CONNECT (`?app=uni`) et `connect/entry.php` sans ticket répond 403. L'empreinte du fichier installé (SHA-256 de `private/app.html`, installé le 21 novembre) est relevée et rapprochée du manifeste du chat de fabrication dans le [plan](docs/plan-installation-preproduction.md). La recette hébergée n'est pas faite, hormis l'accès direct refusé, et la tuile UNI est visible dans le catalogue CONNECT de préproduction selon le responsable (23 novembre), sans date d'activation documentée ; elle est observée pour l'organisation AVEREO. Première passe de recette partielle du 23 novembre : accès et ouverture OK, gel du devis OK, export et réimport OK ; deux écarts constatés (procuration pour les fonds inutilisable par un écart d'identifiant PRP/PRF, liste des dossiers en débordement mobile), corrigés par les PR #184 et #185. Le candidat qui les contient (SHA-256 `dcb934db…`) est installé en préproduction le 23 novembre et l'ouverture, la procuration (fonds) et l'affichage à 375 px y sont constatés OK . Complément : 12 modèles sur 12 générés sur la cible, parcours R7 constaté ; la déconnexion UNI ne ferme pas la session CONNECT, comportement voulu selon le responsable (23 novembre) ; R9 OK avec réserve, R5 partiel (refus constatés sans second compte), R3, R4 et R12 non faits. Le [plan d'installation](docs/plan-installation-preproduction.md) est un brouillon à reprendre comme plan de requalification de cette cible.
- Le suivi `docs/suivi-chantier.json` n'a pas changé depuis le 6 novembre (phase 0 en cours, aucun événement de revue, questions Q01 à Q33 ouvertes). Seul le responsable l'actualise, par AVEREO Projet.
## État au 30 novembre 2026

- [État des lieux et audit](docs/02-etat-des-lieux-audit.md) : 14 constats et améliorations par priorité. Priorité 1 : terminer la recette (R3, R4, R5 avec un second compte, R12, contrôles manuels), nettoyer la cible et le poste, corriger la passerelle CONNECT partagée dans un lot séparé, mettre à jour la documentation, enregistrer les événements de revue. Avant toute donnée réelle : décision d'hébergement et de conformité, cloisonnement des dossiers par utilisateur.

- 12 décembre : la passerelle corrigée (PR #224) est sur la cible UNI depuis le 30 novembre ([reçu des livraisons](../avereo-platform/docs/livraisons-20261127-20261204.md)) ; empreinte relue le 12 décembre, [détail](docs/procedure-remplacement-passerelle-preproduction.md). Le constat A1 n'a plus d'action sur la préproduction UNI.

## Points ouverts

- Ouvert : test de téléchargement puis réimport en local, rendu des Word, test Edge, absence de `package-lock.json`, persistance serveur non intégrée.
