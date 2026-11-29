---
project: avereo-app-rapport
document_type: functional-contract
title: Confirmation avant suppression d’une observation
status: active
version: git
created: 2026-11-29
updated: 2026-11-29
owner: jpdandin
tags: [rapport, observations, ret28, relecture]
---

# Confirmation avant suppression d’une observation

## Décision et périmètre

Le responsable a demandé le démarrage des développements puis choisi explicitement **RET28-01 : confirmation avant suppression** dans le chat Rapport V2 le 29 novembre. Ce choix direct ne constitue pas un débrief tenu avec Philippe. Les autres fiches RET28 restent à arbitrer dans la [source humaine existante](<C:/Users/examg/Documents local/Habitologue/Opportunité_Connect/docs/rapport-v1-2/cadrage-retours-philippe.md#preparation-retour-terrain>), sans copie du plan ici. Le signal initial est un risque perçu de suppression involontaire, sans perte de données avérée.

Ce candidat protège la corbeille des observations dans **Analyse globale** et **Rapport Technique**. La restauration après suppression n’est pas développée dans ce lot. La confirmation retire le contenu de la cible ; les sauvegardes antérieures restent soumises à leur fonctionnement habituel.

## Comportement et critères

| Référence | Résultat attendu |
| --- | --- |
| SUP-01 | La corbeille ouvre un dialogue identifiant le numéro affiché et le titre, avec le nombre de photos et de repères. L’ouverture ne modifie pas le dossier. |
| SUP-02 | Le focus initial est sur **Annuler**. Annuler ou Échap ferme le dialogue sans retirer texte, photo, version préparée, légende, lien ou repère. |
| SUP-03 | **Supprimer l’observation** retire seulement l’objet exact présenté. Une cible disparue, remplacée depuis l’ouverture ou ambiguë par identifiant dupliqué est refusée. Une cible modifiée impose une nouvelle demande. |
| SUP-04 | Les autres observations et leurs médias restent identiques. Les plans du dossier, champs inconnus, liens conservés et identifiants de propriété ne sont pas réécrits par cette action. Les numéros affichés suivent toujours le classement existant, Terrain T1/T2 distinct du bâti. |
| SUP-05 | La suppression du dernier constat conserve le comportement antérieur : une observation vierge permet de poursuivre la saisie. Aucun fichier original privé n’est supprimé du stockage par ce dialogue. |
| SUP-06 | Les boutons restent soumis à la lecture seule existante ; les deux gestionnaires vérifient aussi ce mode. La confirmation n’ajoute aucun droit ni action serveur. |
| SUP-07 | Les sauvegardes JSON et serveur conservent le résultat confirmé. Le circuit Word expert/client exacts → validation Word → conversion manuelle du Word client approuvé → contrôle PDF → publication distincte est conservé. |

L’implémentation est limitée à l’écran commun des constats, un dialogue natif et une fonction de suppression ciblée. Elle n’ajoute ni état métier persistant ni migration SQL, API, compte ou droit. Les liens externes à l’observation restent conservés selon le comportement existant ; les filtres de restitution continuent de traiter les références absentes.

## Correction nécessaire constatée pendant la recette

L’ouverture d’un constat technique exposait une référence `surfacesOptions` inexistante dans les détails facultatifs, provoquant une page vide. Ce défaut était présent dans la base du candidat. La liste réutilise maintenant `contextOptions.elements`, déjà calculée pour la fiche ; les valeurs enregistrées restent proposées par `optionsWithCurrent`. L’affichage du constat et de ses détails a été revérifié dans le navigateur après cette correction minimale.

## Qualification locale

- Tests existants du frontend : **276 réussis**, dont quatre nouveaux cas sur la suppression ciblée (annulation, conservation, cible périmée/ambiguë, dernier constat).
- Construction du frontend réussie ; avertissement Vite préexistant sur la taille des fichiers regroupés, sans changement de dépendance.
- Recette HTTP existante sur PHP et MariaDB temporaires avec comptes fictifs : sauvegarde complète, propriétaires séparés et droit Technique. Elle ne constitue pas une connexion CONNECT hébergée ni une recette des droits réels.
- Navigateur interne sur `http://127.0.0.1:5198/` : identification, focus Annuler, annulation et Échap dans les deux parcours ; suppression ciblée ; dernier constat Technique remplacé par une saisie vierge.
- Comparaison des téléchargements JSON : annulation exacte ; une seule observation retirée après confirmation, autres contenus et plans identiques ; conservation après rechargement local et téléchargement depuis le serveur local. Seul l’horodatage de sauvegarde peut évoluer à la reprise.
- Brouillon fictif antérieur exporté avant recette puis rétabli par l’import natif, sans sauvegarde sur son ancien serveur ; le lien serveur est détaché par le comportement normal d’import. Le fichier exporté reste conservé.

Preuves et résultats détaillés : [archive locale du lot](<C:/Users/examg/OneDrive/Documents/AVEREO_2/preprod-acces-local/outillage/acces-preproduction/archives/rapport-suppression-observation-20261129>). La lecture seule est contrôlée dans le code et les contrôles existants ; aucune nouvelle recette avec droits réels n’est annoncée. La revue humaine, la préproduction et la production ne sont pas déduites des essais locaux.

## Revue locale du candidat

1. Ouvrir [l’entrée locale](http://127.0.0.1:5198/fixture/), puis **Compte fictif A**. Les tickets sont temporaires : repasser par cette entrée si la session expire.
2. Dans les rapports en ligne, ouvrir **RET28-01-REVUE-LOCALE** (12 observations, 2 photos, 1 plan). Avant tout remplacement, exporter le brouillon proposé si vous souhaitez le garder. Le dossier initial du navigateur a déjà été protégé et rétabli à la fin de la recette technique.
3. Ouvrir **Observations**, déplier **Le bâti**, puis utiliser la corbeille d’un constat identifié. Vérifier titre/numéro et **Annuler** ; répéter avec Échap. Le constat, ses photos et ses repères doivent rester présents.
4. Recommencer, confirmer sur cette copie fictive et vérifier que les autres constats et médias sont conservés. Télécharger le JSON ; enregistrer en ligne si vous voulez vérifier la réouverture de cette copie.
5. Pour Technique, créer un dossier fictif après protection du brouillon, ajouter deux constats distincts et refaire le contrôle. La suppression du dernier laisse une fiche vierge. Ne pas effacer le brouillon d’une autre revue sans l’exporter.

Le service local est temporaire et dépend de son processus de recette ; il n’est pas une adresse hébergée. La décision humaine et les quatre cases de PR restent réservées au responsable.

## Phases et reprise

| Phase | État de RET28-01 |
| --- | --- |
| Cadrage | Confirmation choisie par le responsable ; autres fiches et débrief ouverts. |
| Développement local | Candidat développé et contrôlé, soumis à revue humaine locale. |
| Préproduction | Non engagée ; merge et livraison soumis aux accords applicables. |
| Mise en production | Non engagée. |

Le [suivi canonique](<C:/Users/examg/OneDrive/Documents/AVEREO_2/preprod-acces-local/outillage/acces-preproduction/suivi-chantier.json>) porte `rapportV2Technique20261124.suppressionObservation20261129`. Les réserves V1.2/volume/R12-18, PR216 non livrée et la liaison directe Rapport → Passeport restent dans leurs lots ; ce candidat ne les clôt pas. Aucun transfert automatique des corrections Word dans Rapport n’est ajouté.
