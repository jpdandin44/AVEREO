---
project: avereo-app-rapport
document_type: feature-contract
title: Suite de lecture, sauvegarde complète et présentation photo
status: active
version: git
created: 2026-12-08
updated: 2026-12-08
owner: jpdandin
tags: [rapport, lecture, sauvegarde, passeport, word]
---

# Candidat local du 8 décembre

Le responsable rapporte Lecture rapide fonctionnelle sur Android, demande le repli de **À classer** et autorise les autres points de la suite proposée. Ce retour général ne vaut pas validation détaillée de la caméra, dictée, édition Technique habilitée ou pagination. Les réserves V1.2/volume et les preuves hébergées antérieures restent ouvertes dans le suivi canonique.

## Cadrage

- **Affichage** : À classer utilise le même composant protégé que Terrain/Bâti. Tout replier, Tout déplier et Lecture synthétique l'incluent. L'accès depuis un plan ouvre le groupe de la cible. La vue compacte est facultative ; elle conserve police lisible, commandes, données montées et ordre métier. Aucun champ de présentation ajouté au dossier.
- **Copie complète** : le JSON déjà autonome reste identique. Pour les originaux privés référencés, la copie résout la référence du bon dossier par l'API existante, contrôle taille/SHA-256, réintègre les octets originaux et retire le rattachement serveur. Plans, champs futurs, légendes et version préparée sont conservés ; la source reste intacte. Limites existantes inchangées. Un refus ne produit pas de confirmation de copie complète.
- **Session** : la garde d'export en ligne explique le refus précédemment observé quand la session expire. Aucun contournement ajouté : refus explicite, brouillon conservé, reconnexion CONNECT puis nouvelle tentative. Le contrôle initial de session et celui du téléchargement restent actifs. Hors ligne, aucune garantie de récupération des originaux privés ni de nouvelle copie autorisée.
- **Photos** : champ distinct de commentaire sous l'image (`photo.caption`). Une annotation dans l'image exige un placement puis l'application de la version préparée ; un texte encore non placé empêche de l'ignorer silencieusement. Les deux exemples réels de Philippe restent à identifier, sans diagnostic généralisé.
- **Word et aperçu** : options `livrable.photosParLigne` 1/2, défaut 1 ; commentaire, sinon nom de photo ; date visible seulement avec `afficherDatePhotos=true`, métadonnée conservée. Table Word de deux cellules, ratios conservés, ordre et photo impaire maintenus. Les plans et figures pédagogiques ne changent pas. Le client garde sa première photo par constat retenu ; l'option explicite `toutesPhotosClient` permet de restituer les autres sans inclure les constats exclus. Ces choix et leurs défauts sont confirmés par le responsable ; la mise en page ne vaut pas validation de contenu.

## Développement local

Candidat dans la copie existante, branche `feat/rapport-suite-fiabilite`, base main `f4d8e9e`. Les neuf documents déjà modifiés sont archivés et rapprochés des contributions de main ; leur contenu préexistant est conservé hors du nouveau commit. Les nouveaux changements de cette tranche sont isolés dans l'index.

Contrôles : JSON téléchargés strictement identiques après les seules vues ; clavier, titre conservé et repli global À classer ; tests des originaux altérés/refusés/étrangers et source inchangée ; HTML/Word avec trois photos, légende longue et lignes de deux cellules dans les deux Word. Les exports sont effectués par l'interface réelle. Le contrôle structurel XML ne qualifie pas la pagination : le rendu automatique a échoué faute de LibreOffice disponible ; contrôle natif Word à réaliser humainement.

La [liaison privée directe](../../avereo-app-passeport-immo/docs/liaison-directe-rapport.md#candidat-local-20261208) a sa qualification et son contrat ; elle ne recrée pas le circuit de décision PR202. PR216 est déjà ancêtre de main : son import 27 fichiers est réutilisé et testé, sans nouvelle implémentation.

Revue locale : [Rapport connecté, comptes fictifs](http://127.0.0.1:5278/fixture/) ; [Passeport, même compte fictif](http://127.0.0.1:5277/fixture/) ; [prototype lecture/photos](http://127.0.0.1:5276/). Ces services sont locaux et temporaires, sans identité hébergée. Examiner replis puis légende, date et 1/2 photos, préparer les Word, utiliser la liaison, choisir le bien et `fixture-42`, contrôler la revue exacte sans valider le contenu par simple réussite du test.

## Préproduction

Préparation seulement. Aucun nouveau candidat installé par cette tranche. Prévoir une livraison coordonnée Rapport/Passeport avec versions et empreintes exactes, contrôle des cibles et sessions CONNECT, inventaire, sauvegarde fraîche et restauration sur copie avant toute écriture autorisée. Inclure l'API session Passeport ; aucun schéma, migration, nouvelle organisation ou droit réel. Requalifier ouverture de fenêtre/opener après l'authentification CONNECT hébergée et mémoire sur Android ; le canal local seul ne les prouve pas.

## Mise en production

Non engagée. La liaison par défaut est proposée uniquement pour les origines de préproduction ; elle est absente d'une origine non configurée. Aucun accord de production, merge ou publication créé. Contrôles après livraison et prochaine itération restent conditionnés aux accords du candidat exact.

[Suivi canonique](<C:/Users/examg/OneDrive/Documents/AVEREO_2/preprod-acces-local/outillage/acces-preproduction/suivi-chantier.json>), `rapportV2Technique20261124.nextStepsProposal20261208.execution20261208` ; [preuves locales](<C:/Users/examg/OneDrive/Documents/AVEREO_2/preprod-acces-local/outillage/acces-preproduction/archives/rapport-suite-developpement-20261208/>).

**Word expert/client exacts → relecture/corrections → validation → conversion manuelle du client approuvé → contrôle PDF → publication distincte.** Aucun réimport automatique des corrections Word.
