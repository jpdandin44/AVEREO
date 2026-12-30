---
project: avereo-app-rapport
document_type: readme
title: Rapport AVEREO Pro
status: active
version: git
created: 2026-07-08
updated: 2026-12-30
owner: jpdandin
tags:
  - rapport
  - application
  - connect
---

## Utiliser Rapport Light

Dans le candidat 1.2.0, ouvre **Mon compte** puis **Manuel utilisateur**. Le [guide illustré](docs/manuel-utilisateur-light.md) s’ouvre dans un nouvel onglet. Ferme cet onglet pour reprendre la recherche en cours. Le [contrôle de l’intégration](docs/essai-rapport-light.md#manuel-light) décrit les vérifications locales.

## 28 décembre — Logo dans Rapport Light

La variante Club affiche le logo secondaire « Le Club / SOIGNER L’HABITAT ». Voir la [mise en place du PNG privé](docs/essai-rapport-light.md#logo-club) et le contrôle du texte de secours.

## 17 décembre — Rapport Light depuis CONNECT

Le [guide de recette](docs/essai-rapport-light.md) décrit le lancement du paquet local et les conditions du test privé depuis CONNECT. Le générateur contient une entrée de consultation protégée. Elle reste fermée sans configuration et droit dédiés.

Sur le candidat commun 2.5.0, **Mon compte** ouvre le profil CONNECT. Les [informations d’usage](docs/essai-rapport-light.md#compte-et-informations-de-light) sont aussi accessibles en pied de page.

## 16 décembre — Essai local Rapport Light pour le Club SLH

Pour ouvrir Rapport Light avec un droit applicatif, suivre [l’essai CONNECT avec comptes fictifs](../avereo-app-connect/docs/administration-comptes.md). Pour une simulation sans portail, depuis `frontend/`, avec les dépendances installées et PHP 8.4 en ligne de commande, lancer `node preview/light/serve.mjs`. Dans le même [Rapport local](http://127.0.0.1:5196/), choisir Light ou Full. Le [droit SLH simulé](http://127.0.0.1:5197/#club-slh) ouvre uniquement Light, avec AVEREO en premier. La [procédure d’essai](docs/essai-rapport-light.md) précise la consultation BDNB et DPE dans les deux parcours, la superposition RGA, la reprise et les limites des droits d’essai.

## 12 décembre — Correctif de brouillon disponible en local

Rapport 2.0.2 prépare la sauvegarde et la reprise robustes : attente réelle, une seule copie active, anciennes copies lisibles et états visibles dans les deux parcours. [Contrat, preuves et revue locale](docs/sauvegarde-reprise-brouillon.md). Revue humaine locale sur copies fictives à effectuer ; aucun déploiement de ce candidat. Les états des livraisons antérieures ci-dessous restent historiques.

## Suite locale du 8 décembre

Repli À classer, vue compacte, copie autonome contrôlée, légendes et options 1/2 photos : [contrat et revue locale](docs/suite-lecture-sauvegarde-photos.md). [Liaison directe privée vers Passeport](../avereo-app-passeport-immo/docs/liaison-directe-rapport.md#candidat-local-20261208). Aucun nouveau passage hébergé par ce candidat.


## 7 décembre — Lecture rapide, candidat local

Terrain devient repliable ; Lecture synthétique garde les titres et numéros des constats visibles, puis Tout déplier retrouve les détails. Plans, données, Technique et Word conservés. [Contrat, preuves, sécurité et revue locale](docs/lecture-rapide.md). Préparation de préproduction seulement ; aucune installation ni validation humaine créée.


## 30 novembre — État de sauvegarde mobile, candidat local

APP30-02 ajoute un bandeau persistant sous les commandes, avec anneau de chargement animé et indéterminé : envoi, confirmation serveur avec compteurs, modifications encore à envoyer et erreur avec reprise explicite. Le bouton natif et les droits existants restent utilisés dans les deux parcours. [Contrat, limites et revue locale](docs/etat-sauvegarde-mobile.md). Une protection de fermeture demande une copie JSON locale confirmée : le simple téléchargement, le brouillon automatique et la copie serveur ne lèvent pas seuls l’avertissement. [Règles et limites du navigateur](docs/etat-sauvegarde-mobile.md#protection-de-fermeture). Ce candidat dépend de la branche de recette préservant PWA/PR221 ; il n’est pas livré.

## 29 novembre — Confirmation avant suppression, candidat local

La corbeille des observations ouvre une confirmation ciblée dans Analyse globale et Rapport Technique. Annuler ou Échap conserve le dossier ; confirmer retire uniquement le constat présenté. La [fiche du lot RET28-01](docs/suppression-observation.md) décrit le comportement, les preuves et la revue sur [le service local temporaire](http://127.0.0.1:5198/fixture/). Candidat en attente de revue humaine, sans merge ni livraison par cette session ; les autres fiches RET28 restent à arbitrer. Les sections suivantes conservent leurs états datés.

## 26 novembre — Améliorations en revue locale

Le candidat ajoute les mesures intérieures/extérieures distinctes, les écarts en Mixte, le bâti repliable, les suggestions de zones/éléments et les entrées Passeport plus visibles. Les interventions sont proposées aux profils Architecte/Maître d’œuvre ; seul leur transfert vers Projet demande l’accès CONNECT correspondant. [Contrat, compatibilité, contrôles et revue](docs/contexte-observations-export.md).

Revue locale sur [le service séparé](http://127.0.0.1:5262/) en mode sans compte, avec un dossier fictif. Les tests du droit Projet côté serveur sont des preuves distinctes ; la recette authentifiée hébergée reste à faire. Aucun déploiement de ce nouveau lot. La livraison PR202 du 26 novembre est suivie dans le cockpit ; les sections datées ci-dessous gardent les états des candidats précédents.

## Relecture et validation sur Word — correction confirmée

La relecture et la décision de l’expert portent sur les documents Word privés. Après leur approbation seulement, le propriétaire convertit le Word client en PDF, contrôle le rendu et confirme sa publication. La conversion reste manuelle ; l’auto-validation et le second expert facultatif sont conservés. [Source fonctionnelle et critères](workflows/relecture-validation-pdf.md).


## Premier candidat — Relecture experte et PDF client — développement local

Le circuit privé de relecture est développé en local : préparation depuis Rapport, nomination CONNECT dans Passeport, corrections ou validation explicite puis publication séparée du PDF client exact. L’expert rédacteur peut se désigner lui-même ; second expert facultatif. Conversion Word → PDF manuelle dans cette tranche ; aucune livraison hébergée. [Contrat et procédure](workflows/relecture-validation-pdf.md).


## 24 novembre — Droit de création piloté depuis CONNECT

Le choix Technique est autorisé par la case « Créer un Rapport Technique » de la fiche du compte, sans profil métier supplémentaire. Aucune habilitation implicite par rôle administrateur ou liste locale. Le retrait laisse les anciens dossiers à leurs droits habituels. [Parcours et source du droit](docs/rapport-technique.md#droit-administré-depuis-connect--24-novembre).

## 24 novembre — Choix des parcours et Terrain corrigés

[Complément à PR197](docs/rapport-technique.md#correction-après-retour-utilisateur--choix-des-types-et-terrain) : Nouveau rapport propose explicitement Analyse globale et Rapport Technique ; spécialité et titre sont modifiables dans Mission. Toute Analyse globale conserve Terrain, indépendamment du profil. Revue locale sur le même service fictif, sans conversion des dossiers existants.

## 24 novembre — Rapport Technique en revue locale

Le [parcours technique](docs/rapport-technique.md) propose Mission → Constats → Rapport, avec détails à la demande et fonctions communes conservées. Candidat local à tester depuis [les deux comptes fictifs](http://127.0.0.1:5240/fixture/) : A habilité, B sans création technique. Les étapes suivantes datées conservent l’historique ; aucune livraison V2 en préproduction.

## 24 novembre — Préparation de Rapport Technique

Le [cadrage de Rapport Technique](docs/rapport-technique.md) propose trois écrans minimalistes sur le socle commun, en conservant Analyse globale. Audience confirmée : AVEREO et experts habilités. Proposition en revue ; aucun code V2 ni droit modifié. Les réserves V1.2 ci-dessous restent distinctes.

## 22 novembre — Volume sans perte en préproduction

PR178 fusionnée et installée en préproduction, source `15f537a05b06a0ba589885b0945109c978afbc24`. Le plafond JSON est appliqué à **100 000 000 octets (100 Mo)** dans Rapport et Passeport, sans réduire les médias ni changer les 524 288 000 octets autorisés par paquet. Sauvegardes et restauration temporaire réussies ; 32 dossiers Rapport et leurs propriétaires, quatre tables Passeport et 30 fichiers privés exacts après livraison. [Reçu de conservation](<C:/Users/examg/OneDrive/Documents/AVEREO_2/preprod-acces-local/outillage/acces-preproduction/archives/rapport-volume-sans-perte-20261120/preproduction-20261122/final-verification.json>). [Contrat, version et réserves](docs/volume-sans-perte.md). La recette complète après reconnexion reste à effectuer ; aucune livraison en production.

## 21 novembre — Dossiers volumineux, candidat local

Le [lot sans perte](docs/volume-sans-perte.md) reproduit le refus à 50 Mio et propose un JSON de 100 Mo dans toute la chaîne Rapport/Passeport, sans dégrader les médias. Source commune de limites, API et copies générées contrôlées. Revue locale en préparation ; aucune livraison de ce lot. Les réserves de génération Word, de capacité réelle et de performance sont explicites.


## 19 novembre — Publication Passeport livrée en préproduction

[PR173](https://github.com/jpdandin44/AVEREO/pull/173), runtime `4b6696ca24fc678465327bb31a3eeb0777365029` : restitution client Word partageable et copie complète privée. Recette fictive hébergée via les services natifs authentifiés : dépôt, idempotence, exclusion de la copie privée du partage, nouvelle connexion, téléchargement exact et révocation réussis. La copie se réouvre dans Rapport et se sauvegarde comme dossier indépendant, source et propriétaire conservés. 26 documents Passeport et 30 dossiers Rapport préexistants exacts ; accès temporaires rétablis.

[Parcours, preuves et limites](docs/publication-passeport-immo.md). Revue humaine encore attendue ; aucun merge ni production. Les étapes datées suivantes conservent l’historique, sans redéclarer une nouvelle validation.

## 18 novembre — PR170 livrée en préproduction

CONNECT et Rapport sont alignés sur la PR170 fusionnée : Analyse globale dans les choix CONNECT, fermeture des aperçus client/expert contrôlée après réouverture serveur d’un dossier fictif complet. Données, propriétaire et droits conservés. [Livraison, preuves et limites](docs/source-audit.md#livraison-en-préproduction-de-la-pr170). Les sections suivantes conservent les étapes antérieures ; le suivi canonique porte l’état courant.

## Aperçu du rapport — correction locale du 18 novembre

Le [correctif de fermeture de l’aperçu](docs/source-audit.md#fermeture-de-laperçu--candidat-local-du-18-novembre) est prêt pour revue locale : bouton visible au-dessus du bandeau AVEREO, retour au dossier et clavier vérifiés. Il n’est pas encore déployé ; les états datés ci-dessous sont historiques et le suivi canonique porte les livraisons courantes.

## Analyse globale — libellé de prestation, 17 novembre

Le parcours de mission de clé habitologue est présenté comme **Analyse globale** dans Dossier et les couvertures expert/client. Le complément demandé avant revue remplace le libellé des conseils par **Conseils de l’expert**, dans les observations, le contexte extérieur et les deux restitutions. Métier personnel CONNECT et textes saisis conservés. [Périmètre et revue](docs/profils-professionnels.md#libellé-de-prestation--17-novembre). Développement local ; livraison des profils toujours différée.

## Plans et vues du dossier — 17 novembre

Bibliothèque compacte et trois fonds Terrain : cadastre, satellite et satellite + parcelles. Plusieurs images et types de plans, liens directs depuis les constats et repères stables. [Parcours et limites](docs/reperage-observations.md). Candidat local, PDF multipage séparé ; aucune livraison de ce lot.

## 17 novembre — Droits du compte administrés dans CONNECT, candidat local

Lecture/création/modification/suppression/export selon le profil administré ;
consultation détaillée et options de restitution conservées. Dossiers sans
affectation inchangés. [Organisation, revue locale et limites](../avereo-app-connect/docs/profils-et-droits.md).
Préproduction différée à la demande du responsable.
## 16 novembre — Profils et CONNECT, candidat local

Profils Architecte et Maître d’œuvre disponibles dans Dossier, étapes 4–6 et deux restitutions adaptées. Défaut déclaré sur le compte CONNECT proposé uniquement à la création ; dossiers existants et données conservés. Terrain/contexte, conseils et modalités gardés. [Revue, contrat et limites](docs/profils-professionnels.md). PR163 reste la version de préproduction ; ce nouveau lot est soumis à revue locale.

## 16 novembre — PR163 livrée et alignée en préproduction

Planning informatif et fichier Projet livrés après validation humaine. Candidat de0edf3 et fusion 9f8645b de contenu identique ; même archive qualifiée, cinq fichiers installés. Interface, fichier Projet et deux Word contrôlés ; 24 dossiers/propriétaires et brouillon initial conservés. [Preuves et limites](docs/interventions-projet.md#préproduction).

## 16 novembre — Planning informatif vers Projet, candidat local

Sous les interventions Habitologue, sélection Projet distincte, estimations explicites, aperçu du calendrier et fichier pour « Importer un projet » indépendant. Paramètres conservés dans le dossier ; aucun changement de Projet ou des Word. [Contrat, revue et preuves](docs/interventions-projet.md). PR162 reste la version hébergée ; les états datés suivants sont historiques.

## 16 novembre — PR162 livrée et alignée en préproduction

Après tests et merge humains, Dossier, Observations et Export repliables sont livrés sur le même artefact qualifié. Trois écrans, signature et deux Word contrôlés ; 24 dossiers/propriétaires, configuration, production et brouillon initial conservés. [Livraison, preuves et limites](docs/organisation-ecrans.md#préproduction). Les étapes datées suivantes sont historiques ; le suivi canonique porte l’état courant.

## 16 novembre — Écrans repliables prêts à tester localement

Dossier, Observations et Export suivent l’organisation validée : résumés, ouverture individuelle/globale, nouvelles fiches ouvertes et champs conservés. Qualification locale de saisie, photos/plans/signature, sauvegarde/réouverture et deux Word réussie ; préproduction inchangée. [Revue locale, preuves et limites](docs/organisation-ecrans.md#revue-locale). Les états de proposition ci-dessous sont historiques.


## 16 novembre — Proposition pour alléger les écrans

Le [cadrage de l’organisation des écrans](docs/organisation-ecrans.md) propose des sections d’écoute et des fiches d’observations/interventions repliables avec résumés utiles. Proposition à examiner avant toute modification : aucun code ou écran applicatif changé. La recette Interventions terminée et les états datés suivants restent conservés.


## 16 novembre — Recette Interventions réussie

Trois interventions, modalités et liens conservés après deux sauvegardes puis ouverture serveur dans une nouvelle session CONNECT sans brouillon. Les 23 dossiers antérieurs et leurs propriétaires restent exacts ; brouillon initial restauré et relu après rechargement. [Preuves et accès de revue](docs/interventions-proposees.md#recette-complète-du-16-novembre). La prochaine priorité choisie porte sur le [contenu et la disposition des écrans](roadmap.md#16-novembre--prochaine-priorité--contenu-et-disposition-des-écrans). Les états datés suivants conservent l’historique.


## 16 novembre — PR161 livrée en préproduction

Le lot Interventions est livré sur le même contenu qualifié, après tests et merge humains. Interface, validation PHP active et deux Word hébergés contrôlés ; 23 dossiers/colonnes/propriétaires et brouillon initial conservés. [Preuves et limites](docs/interventions-proposees.md#préproduction). Les états datés suivants restent historiques ; le suivi canonique porte l’état courant.

## Interventions proposées — candidat local du 16 novembre

Habitologue dispose sous Recommandations d’une liste unique d’interventions reliées aux constats et attentes, avec nature, priorité, horizon et modalités de réalisation. Sélection client explicite et filtrage des constats conservés. [Parcours local, contrat et preuves](docs/interventions-proposees.md). La préproduction reste la version PR159 ; les sections datées suivantes sont historiques.

## 16 novembre — Recette Attentes réussie

Le complément Attentes de PR159 a passé la recette serveur en préproduction : trois attentes, notes et deux liens conservés après deux sauvegardes puis réouverture dans une nouvelle session sans brouillon. Les dossiers/propriétaires antérieurs et le brouillon initial sont préservés. [Recette, dossier de revue et limites](docs/attentes-ecoute-client.md#recette-complète-du-16-novembre). La revue métier humaine reste distincte ; les états datés suivants conservent l’historique.

## 16 novembre — PR159 livrée en préproduction

Le complément Attentes est livré et aligné après validation et merge humains. Interface, validation PHP active et deux Word hébergés vérifiés ; 22 dossiers/colonnes/propriétaires et brouillon initial conservés. [Preuves et limites](docs/attentes-ecoute-client.md#préproduction). Les paragraphes locaux datés suivants conservent l’historique du candidat ; le suivi canonique porte l’état courant.

## Attentes et écoute client — 16 novembre

Complément local : reprise explicite de deux textes de Dossier dans Export, attentes modifiables avec provenance et notes complémentaires dictables. Liens stables et données historiques conservés ; notes dans le Word expert, exclues du client. [Parcours, revue locale et limites](docs/attentes-ecoute-client.md). Préproduction non engagée pour ce candidat ; les états datés suivants restent historiques, le suivi canonique porte les livraisons et recettes Terrain/photo du 14.


## 14 novembre — Terrain horizontal, candidat local PR158

Protocoles présente 0 Terrain et le Bâti Eau/Air/Terre/Feu à l’horizontale. Observations contient les constats T1/T2… et le fond cadastral cadré/enregistré, sans décaler les numéros du bâti. Site est allégé ; les anciennes notes restent dans un volet de reprise. 202 tests, PHP, deux compilations et 38 contrôles HTTP/MariaDB locaux réussis ; réouverture serveur et Word contrôlés. [Parcours, preuves, limites et revue locale](docs/environnement-terrain.md). Revue humaine en attente ; aucune livraison de cette révision. Les états datés suivants restent historiques.

## Photos du rapport — candidat local du 13 novembre

Dans Observations, **Préparer la photo du rapport** permet de recadrer, tracer un rectangle ou une flèche et placer un commentaire. Annuler/rétablir, fermer sans appliquer et revenir à l’original restent possibles. Le choix de la copie préparée est repris dans les deux restitutions ; l’original reste dans le dossier et continue à servir à la conservation privée. [Parcours de revue, contrat et limites](docs/photos-rapport-edition.md).

186 tests Node et les contrôles PHP passent ; les deux compilations sont réussies. Recette locale sur mire synthétique : annulation, trois annotations, choix réversible, reprise du brouillon et réimport JSON, images exactes dans les deux DOCX. La recette HTTP/MariaDB ne redémarre pas : Docker Desktop échoue avant lancement de la base. Aucune qualification serveur de ce nouveau candidat ou PDF déduite de la recette locale. Le stockage hébergé des originaux reste désactivé.

PR154 est depuis validée, fusionnée et alignée en préproduction ; les mentions de brouillon ci-dessous conservent leur état historique de préparation. Ce nouveau lot photo n’est pas livré.

## Correction de pagination — préproduction vérifiée le 13 novembre

Les deux réserves Word/PDF sont corrigées et vérifiées en préproduction : 26 pages relues, expert 20 pages et synthèse 6 pages, textes et médias conservés. Les 176 tests et les deux compilations réussissent ; PR154 ouverte en brouillon pour revue humaine, sans fusion ni production. [Critères, suivi et limites](docs/partage-tests-et-stockage.md#correction-de-pagination--13-novembre).


## PR152 en préproduction — 13 novembre 2026

[Entrer par CONNECT préproduction](https://connect-preprod.avereo.fr/?app=rapport). Le paquet qualifié du correctif dossiers complets est installé ; les 18 dossiers existants, leurs propriétaires et contenus sont conservés. Sauvegarde et retour arrière applicatif vérifiés ; aucun changement de production ni activation des originaux privés. La recette technique entre deux comptes fictifs est ensuite réussie : sauvegarde complète, réouverture dans une nouvelle session sans brouillon local, copie indépendante et source conservé. [Contrôles réalisés et limites](docs/partage-tests-et-stockage.md#préproduction). Les exports Word et leur conversion PDF dans Word conservent les contenus vérifiés ; deux réserves de pagination sont alors ouvertes, puis résolues par le correctif décrit ci-dessus. [Résultats et limites](docs/partage-tests-et-stockage.md#contrôle-des-exports-word-et-pdf--13-novembre). Les mentions locales ci-dessous conservent la chronologie de préparation.


## Dossiers complets — correctif local du 13 novembre

Depuis l’accueil, **Charger un dossier JSON** affiche les observations, photos, plans et la présence d’une signature avant confirmation. Dans la liste serveur, **Télécharger JSON complet** récupère les octets du dossier sauvegardé, vérifiés par empreinte. Dans Export, **Télécharger le dossier complet (JSON)** conserve le dossier ouvert ; **Créer une structure de test sans textes ni photos** reste une action distincte, explicitement expurgée.

La sauvegarde en ligne relit le contenu écrit et affiche ses compteurs. L’import crée une copie locale indépendante : une sauvegarde en ligne crée un autre dossier sous le compte destinataire, sans remplacer le source. Les changements de saisie survenus pendant l’envoi restent dans le brouillon et doivent être sauvés à nouveau. [Usage, preuve et limites](docs/partage-tests-et-stockage.md).

Ce paragraphe décrit la préparation locale initiale, suivie de la livraison PR152 documentée ci-dessus. La branche intègre les originaux privés de PR150, fusionnée dans `main` ; les deux fonctionnalités sont conservées et le stockage privé reste désactivé par défaut. Le lot 0 PR149 a été livré en préproduction le 13 novembre ; ses paragraphes « candidat local » ci-dessous restent historiques.

## Photos originales — première tranche locale du 13 novembre

Dans Observations, **Voir la photo** ouvre une vue agrandie avec zoom. Lorsque le stockage privé est configuré et le dossier sauvé en ligne, **Conserver l’original en ligne** envoie le fichier sans le modifier ; sauver ensuite le dossier conserve son lien. **Ouvrir l’original privé** vérifie et rouvre ce fichier à la demande, avec téléchargement possible.

La fonction serveur est désactivée par défaut. La photo du rapport et les exports existants restent inchangés : ce premier incrément n’allège pas encore le JSON ni le Word. Recadrage et annotations restent à développer. [Usage, contrat, recette locale et prérequis d’activation](docs/photos-originales-et-annotations.md) ; [commandes de vérification](tests/README.md).

Au premier contrôle de cette tranche photo, le lot 0 était fusionné en PR149 et livré en préproduction, sa recette fonctionnelle hébergée encore ouverte. Les mentions « candidat local » antérieures ci-dessous décrivent leur étape historique. La recette complète PR152 et les contrôles d’exports ultérieurs sont décrits plus haut ; le stockage des originaux reste désactivé.


## Lot 0 — observations, candidat local vérifié

Les fiches, plans et Word suivent désormais le même ordre ; les observations se déplacent dans leur phase, avec une vue compacte. Le libellé « Conseils habitologue » s'applique à tous les profils et les nouvelles créations commencent en Visite Globale. [Usage, critères et limites de qualification](docs/lot-0-observations.md). La PR #148 reste distincte de ce complément, sans nouvelle livraison.

## Profil Habitologue — candidat local précédent

Le premier lot ajoute le profil explicite de mission et les explications des observations. Le parcours historique reste disponible. [Périmètre, critères et état](docs/profil-habitologue.md).


Depuis **Export**, le propriétaire peut transmettre une [copie pour les tests](docs/partage-tests-et-stockage.md) du dossier ouvert.

## Essais temporaires — candidat local

Contrôle de période et de révocation par identité préparé pour Rapport et RGA, testé localement, sans ouverture de compte. [Contrat, preuves et limites](docs/essais-temporaires.md).


## Repérage des observations — candidat local du 2 novembre

Dans Observations, importer les plans et coupes du dossier, placer et déplacer les repères, puis retrouver les vues annotées dans le Word. Les cinq vues du Cricq sont préparées dans une copie privée locale, sans localisation métier inventée. [Parcours, données et limites](docs/reperage-observations.md). La validation de l’expert est reportée au futur circuit des PDF finaux vers Passeport Immo.


## Validation et export — livré en préproduction le 2 novembre

Boutons micro dans les champs textuels et « Enregistrer cette attente », avec confirmation locale ; « Sauver en ligne » conserve la copie serveur. Candidat fonctionnel `63ec279` installé sur [Rapport préproduction via CONNECT](https://connect-preprod.avereo.fr/?app=rapport), après accord explicite. Sauvegarde fraîche des 148 fichiers et de la configuration privée ; installation/restauration répétée sur copie privée, puis trois fichiers livrés et 147 fichiers préexistants conservés. Configuration inchangée, aucune migration ni écriture SQL de livraison. Les reçus sont rattachés à `finalisation20261102.exportInput20261102` dans le suivi canonique. [Qualification et réserves](docs/reprise-demo-philippe.md).


## Nouvelle recherche RGA — candidat du 2 novembre

Application RGA distincte dans CONNECT et carte à l’adresse dans Site → Rapport des risques, avec un accès RGA propre. Les droits Rapport sont copiés une fois lors de la déclaration, puis gérés indépendamment. Lecture cartographique indicative 2026 et synthèse Géorisques séparées ; création explicite d’un dossier depuis la carte et conservation dans les restitutions. [Parcours, sources, lancement local et limites](api/rga.md). État hébergé dans le suivi canonique référencé par ce contrat.

## Reprise Géorisques — candidat local

Un correctif local de récupération Géorisques est préparé : tentatives espacées
et conservation de la dernière synthèse datée au même point. Il n'est pas livré
et le service externe reste intermittent. [État et limites](api/georisques.md).

## Corrections livrées le 1er novembre

Le candidat `9ce22fd` est livré en préproduction le 1er novembre à 20 h 38 (Paris), après sauvegarde des 31 fichiers et de la configuration privée, puis restauration répétée sur copie privée. « Complétude de saisie » distingue le remplissage de la revue métier ; le message photo/dictée correspond aux accords existants. Les deux copies DEMO sont enrichies, sauvegardées et rouvertes, puis quatre Word natifs hébergés sont contrôlés : Tilleuls expert/client 17/5 pages, Cricq 27/7. [Preuves et reprise](docs/reprise-demo-philippe.md). La session applicative dure 30 minutes ; relancer Rapport depuis CONNECT avant chaque maison pendant la démo de 90 minutes.

## Aide à la décision en préproduction

Dans une Visite Globale, ouvrir Export puis Aide à la décision : attentes et projet séparés, liens aux constats, actions classées et deux options comparables. Le JSON et les deux restitutions reprennent le même bloc. Aucune décision ni estimation automatique. [Périmètre et critères](docs/aide-decision-demo.md).

Candidat `9a4f414` livré le 30 octobre après sauvegarde et répétition du retour arrière. Entrée : [CONNECT préproduction → Rapport](https://connect-preprod.avereo.fr/?app=rapport). Deux copies sont disponibles dans la liste serveur : `DEMO TILLEULS DECISION` et `DEMO CRICQ DECISION`. Leur sauvegarde/réouverture, JSON et Word expert/client sont contrôlés. [Reprise et récupération](docs/reprise-demo-philippe.md). La revue métier reste au responsable.


## Deux livrables AVEREO — 24 octobre 2026

Le générateur propose un rapport expert complet et une synthèse client illustrée
à partir du même dossier. Choisir le destinataire dans Export, sélectionner les
visuels et exporter en vrai Word `.docx` avec images incorporées. Les pièces et
choix sont conservés dans le JSON existant. Voir la [procédure de transmission](docs/transmission-generation-rapports.md) pour l'usage, les
sources, la recette et la reprise. L'état hébergé est dans le point de reprise.

# Rapport AVEREO Pro

## Préparation démo Philippe — 24 octobre 2026

La branche `feat/rapport-demo-rga-20261024` prépare la réouverture des sauvegardes en ligne et l’accès à la carte RGA dans Rapport. Le candidat `7082d422` est livré en préproduction, avec la correction du chevauchement déconnexion/Suivant ; recette authentifiée complète restante. Le [point de reprise](docs/reprise-demo-philippe.md) distingue les contrôles acquis et les étapes restantes.

L’état du 16 octobre ci-dessous est historique : le suivi opérationnel du 23 octobre enregistre depuis la livraison de Rapport, le rétablissement OAuth et la confirmation humaine de connexion/ouverture en production. AVEREO reste en maintenance. Cette itération modifie uniquement Rapport préproduction ; aucune écriture en production.

`npm run build` assemble désormais également les deux cartes sous PHP, avec contrôle de leurs empreintes. Pour un candidat hébergé, construire avec `VITE_ENABLE_ONLINE_SYNC=true` et conserver les protections propres à la cible. Le serveur Vite seul n’exécute pas les pages PHP RGA.


## État de livraison — 16 octobre 2026

Les deux types de Rapport sont livrés et vérifiés en préproduction ; la PR #84 est
fusionnée. La production sert encore l'ancienne interface. Le [dossier de passage
en production](../../outillage/acces-preproduction/preparation-production-rapport-passeport.md)
décrit le candidat exact, les opérations préparées et les conditions encore à lever.

Application autonome de creation de rapports d'expertise terrain dans le monorepo AVEREO.

- Slug : `rapport`
- URL locale : `http://rapport.avereo.localhost`
- Port HTTP technique direct : `8100`
- URL de production : `https://rapport.avereo.fr`
- Frontend : React 18 et Vite 7
- API : PHP sous `/api`
- Donnees : MySQL dediee
- Authentification cible : AVEREO CONNECT, adosse a Drupal OAuth/OpenID Connect

## Decision de depot

Rapport reste dans le monorepo. Son dossier, ses ports, sa base, son workflow, son sous-domaine, ses roles et sa configuration sont isoles. Voir `docs/architecture.md` pour les criteres qui pourraient justifier un depot separe plus tard.

## Source importee

La source historique `Rapport_AVEREO_Pro.txt` est conservee dans le ZIP d'audit local, exclu de Git. Le frontend integre preserve et etend ses fonctions. Voir `docs/source-audit.md` et `docs/migration-matrix.md`.

## Installation et build

```powershell
cd frontend
npm ci
npm test
npm run build
```

Le build produit `frontend/dist/`, y compris l'API PHP venant de `frontend/public/api/`.

Pour le prototype frontend hors ligne, depuis `frontend/` :
`npm.cmd run dev -- --host 127.0.0.1 --port 52872 --strictPort`, puis ouvrir
<http://127.0.0.1:52872/>. Garder le terminal ouvert ; un redemarrage du PC
necessite de relancer cette commande. Ce serveur Vite ne remplace pas le
parcours CONNECT/MySQL sur Docker. Exporter regulierement une copie JSON.

## Types de rapport

Rapport conserve un seul assistant : `Dossier`, `Site`, `Protocoles`,
`Observations` et `Export`. Pour une nouvelle creation, l'etape `Dossier`
affiche uniquement `Expertise & Visite technique` et `Visite Globale`.
Les autres categories restent dans le catalogue du code comme modules
complementaires masques. Elles peuvent donc etre relues dans les anciens
dossiers et reactivees ulterieurement sans recreer un second moteur.

Pour `Visite Globale`, l'etape `Dossier` contient maintenant une premiere
tranche `Ecoute client` : histoire du bien, travaux passes, vecu quotidien,
attentes, besoin reformule, criteres de reussite, contraintes et accords pour
les photos et la dictee. Ces donnees suivent le
meme brouillon, la meme sauvegarde JSON et les memes exports que le reste du
rapport. Les photos et la dictee sont desactivees tant que l'accord
correspondant n'est pas enregistre. L'import de photos reste inchange : aucune
compression n'est active. La conservation des originaux dans un espace prive du
dossier en ligne est cadree dans
[photos et annotations](docs/photos-originales-et-annotations.md).

Les accords de Visite Globale sont places juste sous « Informations de base,
client et mission », avant l'entretien, pour autoriser la dictee des le debut.
Dans Site, quatre vues separent validation cadastrale, synthese des risques,
urbanisme et relief/orientation. Voir le
[parcours et les limites du contexte du bien](api/contexte-du-bien.md).

Dans `Relief / orientation`, `Etudier le relief` affiche maintenant les
neuf altitudes sur le fond cadastral (plan ou photo aerienne). La zone
mesuree est distincte des limites de la parcelle ; le tableau reste disponible.

Si le repere ne correspond pas au batiment, choisir `Deplacer le point`,
cliquer ou faire glisser le repere, puis `Utiliser ce point` et confirmer
de nouveau le bien. L'adresse reste inchangee ; les recherches utilisent
ensuite le point ajuste. La procedure et ses effets sur les donnees sont
decrits dans [le contexte du bien](api/contexte-du-bien.md#correction-manuelle-du-point-de-visite).

Apres confirmation du lieu, le bloc `Informations deja disponibles` propose
GoRenove et les typologies Pro'Reno. Les fiches sont choisies manuellement,
avec date et notes conservees dans le dossier et l'export ; aucun resultat
n'est importe automatiquement. Voir [l'evolution 2 et sa recette](api/ressources-batiment.md).
Son apercu isole utilise `npm.cmd run dev -- --host 127.0.0.1 --port 52873 --strictPort`
depuis `frontend/`, puis <http://127.0.0.1:52873/>.

Le choix complementaire de `Visite Globale` correspond au type d'habitation :
`Maison`, `Appartement`, `Immeuble collectif` ou `Autre habitation`. `Eau`,
`Air`, `Terre` et `Feu` ne sont pas des sous-categories : ils forment le fil
conducteur de l'analyse, dans cet ordre. Le perimetre retenu peut exclure une
phase sans la supprimer du fil conducteur.

Dans l'etape `Protocoles`, ces quatre phases portent maintenant les controles
terrain adaptes : eau et humidite, renouvellement d'air, interfaces de
l'enveloppe, puis chauffage et confort. L'etape `Observations` reprend le meme
ordre et permet de rattacher chaque constat a une phase et a un point de
controle, sans perdre les anciennes observations non classees.

Le fil conducteur est en en-tete de `Protocoles`. Les nouveaux dossiers
Habitologie n'ont aucun controle coche par defaut ; les sujets explicitement
identifies a l'ecoute suggerent des controles que le professionnel ajuste.
Ses choix manuels et les selections des anciens brouillons sont preserves.

Cliquer sur le numero ou le nom d'une phase permet de la suspendre puis de
restaurer ses choix. Une phase non retenue reste grisee ; ses observations et
photos restent visibles et exportees avec cette mention. Voir les regles et
la [recette des phases activables](workflows/workflow-habitologie.md#recette-de-levolution-1).

L'etape `Site` interroge l'endpoint JSON public Georisques V1 apres le
geocodage et affiche directement les risques naturels et technologiques
identifies, avec les statuts a l'adresse et sur la commune. La source, la date
de consultation et le lien vers le rapport officiel sont conserves dans le
brouillon et l'export. L'echec du cadastre ne bloque plus cette synthese.

Une carte cadastrale IGN est integree directement dans `Site` : parcelles
sur plan ou vue aerienne, repere du bien, recentrage et confirmation avec le
client. Aucun compte Google ni cle API n'est necessaire. Le rendu local a ete
verifie sur un lieu public ; la qualification hebergee reste a effectuer.
Voir [`api/cartographie.md`](api/cartographie.md) pour les sources et limites.

La suite du workflow cible reste en partie une proposition en etude documentee dans
[`workflows/workflow-habitologie.md`](workflows/workflow-habitologie.md).

## Environnement local

Pour l'apercu fonctionnel React sans Docker et le depannage d'une connexion
locale refusee, suivre [`docs/local-development.md`](docs/local-development.md).
Les commandes ci-dessous concernent le parcours integre avec API et base.

```powershell
powershell -ExecutionPolicy Bypass -File .\local\rapport-local.ps1 token-up
powershell -ExecutionPolicy Bypass -File .\local\rapport-local.ps1 oauth-up
powershell -ExecutionPolicy Bypass -File .\local\rapport-local.ps1 gateway-up
powershell -ExecutionPolicy Bypass -File .\local\rapport-local.ps1 health
powershell -ExecutionPolicy Bypass -File .\local\rapport-local.ps1 gateway-down
```

Les secrets locaux sont generes dans des fichiers ignores. Aucun identifiant de production n'est requis pour developper.

`gateway-up` construit Rapport avec sa synchronisation en ligne, demarre sa
base isolee puis surcharge uniquement l'URL et le secret Rapport du CONNECT
Docker local. Les quatre autres applications conservent leurs pages de
demonstration. `gateway-down` arrete Rapport et restaure le catalogue CONNECT
local par defaut.

Ports locaux : application `8100`, MySQL `3310`, Adminer `8101`, mock OAuth `8102`.

## Production

Le workflow racine `.github/workflows/deploy-rapport-o2switch.yml` construit et publie uniquement `frontend/dist/` en FTPS. La configuration reelle reste hors document root dans `/home/CPANEL_USERNAME/.avereo/rapport/config.php`.

En environnement heberge, CONNECT est l'unique point d'authentification. Son
ticket signe ouvre le sas Rapport et etablit une identite applicative locale ;
Rapport ne redemande pas un second OAuth Drupal. Le mode `api_token` reste
strictement local et ne doit pas servir de raccourci en preproduction ou en
production.

Le workflow de production construit l'application avec
`VITE_ENABLE_ONLINE_SYNC=true`. La configuration privee Rapport doit utiliser
`auth_mode=connect_gateway` pour activer la persistance MySQL avec l'identite
signee par CONNECT. La procedure de bascule preproduction est detaillee dans
`docs/preproduction-connect-cutover.md`.

Le merge, la creation des ressources cPanel/Drupal et le deploiement restent des actions humaines.

## Documentation structurante

Dans Site, « Superposer le RGA » affiche les couleurs sous les parcelles ;
« Intensité des couleurs » règle leur transparence. La nouvelle carte RGA
propose également « Cadastre + RGA » et « Vue des territoires ». Le repère
ne change pas lors de ces réglages. [Usage et limites](api/rga.md).

- `architecture.md` : index de l'architecture et sources techniques de reference.
- `requirements.md` : exigences durables et limites du parcours Habitologie.
- `decisions.md` : decisions structurantes et consequences.
- `changelog.md` : evolutions significatives, sans recopier l'historique Git.
- `roadmap.md` : priorites fonctionnelles et dette technique non bloquante.
- `docs/habitologie-light-plan.md` : parcours leger, sources, validation du prototype, lots et estimation.
- `docs/architecture.md` : architecture et frontieres de l'application.
- `docs/authentication.md` : authentification et sas CONNECT.
- `docs/deployment.md` : procedure de deploiement O2Switch.
- `database/README.md` : persistance MySQL et migrations.

## Mon espace — candidat commun du 6 novembre 2026

L’en-tête Rapport réutilise le menu et conserve la sauvegarde avant déconnexion. RGA autonome reçoit le même menu et une sortie qui expire seulement le cookie RGA ; la carte intégrée masque le menu redondant.

[Règle commune](../avereo-platform/docs/fonctionnalites-communes.md) · [Qualification et suivi](../avereo-platform/docs/qualification-mon-espace.md). Ce candidat local ne prouve pas une installation hébergée.

## Espaces applicatifs — candidat PR #121

Mes projets revient à la liste native avec sauvegarde du brouillon avant sortie. Les préférences proposent le format expert/client pour les nouveaux rapports uniquement. RGA conserve ses points repérés et ses réglages dans des espaces de stockage locaux distincts de Rapport ; les résultats de risque sont consultés à nouveau à l’ouverture.

[Règle et portée](../avereo-platform/docs/fonctionnalites-communes.md) · [Qualification](../avereo-platform/docs/qualification-mon-espace.md).

## Retrouver un rapport en ligne

Dans **Rapports sauvegardés en ligne**, les cinq derniers dossiers sont visibles. Le menu **Afficher** permet d’en voir jusqu’à cinquante. La recherche par référence, titre ou adresse porte aussi sur les dossiers plus anciens accessibles au compte. Si un brouillon existe, sélectionner **Ouvrir** place en haut de la liste la confirmation, l’export JSON et l’annulation. [Contrat de recherche](api/README.md#recherche-des-sauvegardes-en-ligne). [Aperçu sur données fictives](docs/illustrations/rapports-en-ligne.png).

**Supprimer** (version 2.3.0) retire la copie en ligne d’un dossier, après une confirmation qui précise que l’action est définitive. Le bouton est grisé si le profil du compte n’a pas l’action « delete ». Le brouillon du navigateur et les JSON téléchargés ne sont pas touchés ; si le brouillon était lié au dossier supprimé, il est détaché pour que son prochain enregistrement ne recrée pas la copie. Les originaux de photos privés (stockage désactivé par défaut) ne sont pas effacés par cette action : leur procédure d’effacement reste à décider (voir `database/migrations/003_photo_originals.sql`).

## Habilitations par organisation — candidat local

[Exporter un rapport en JSON depuis les dossiers autorisés](../../docs/administration-acces-exports.md).


## 19 novembre — Planning indicatif par périodes

[Planning Rapport vers Projet](docs/interventions-projet.md) : mode sans dates P1/P2, positionnement explicite, échange JSON et création indépendante. Implémenté et qualifié en préproduction dans la PR175 ; revue humaine et fusion restent distinctes. Le contrat lié porte les preuves et réserves courantes.
