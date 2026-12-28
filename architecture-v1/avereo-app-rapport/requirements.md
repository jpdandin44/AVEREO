---
project: avereo-app-rapport
document_type: requirements
title: Exigences de Rapport AVEREO
status: active
version: git
created: 2026-09-10
updated: 2026-12-28
owner: jpdandin
tags:
  - rapport
  - exigences
  - habitologie
---

## 28 décembre — Identité du Club

Garder AVEREO en tête. Dans la variante Club uniquement, présenter le visuel validé sur deux lignes à ses proportions d’origine, avec un nom accessible. Si l’image manque, conserver le nom en texte et la recherche utilisable. Vérifier également le retour à CONNECT sur téléphone.

## 17 décembre — Rapport Light depuis CONNECT

Réserver l’entrée Light à une session CONNECT autorisée dans l’organisation de recette. Fermer en cas de perte du droit. La consultation ne doit initialiser ni éditeur, ni sauvegarde, ni accès aux dossiers Full. L’accès à la carte RGA autonome reste indépendant.

Toute nouvelle entrée web du générateur doit charger le menu AVEREO. Pour Light, contrôler le profil du même environnement, la sortie limitée à Light, l’absence de Missions et de sauvegarde ainsi que l’accès aux informations d’usage. Distinguer une notice de consultation de CGU publiées. Voir le [contrôle de recette](docs/essai-rapport-light.md#compte-et-informations-de-light).

## 16 décembre — Rapport Light et Full en local

Réserver le droit applicatif `rapport-light` à la consultation Light, à contenu technique identique pour tous les métiers. Aucun droit sur les dossiers, les observations, les exports ou les autres applications ne découle de cette autorisation. Les droits indépendants doivent rester séparés. En Full, afficher les données BDNB et DPE sur demande au point confirmé sans enrichir automatiquement les fichiers du dossier. Les deux parcours appliquent les mêmes réserves sur le bâtiment et le logement.

Déclencher les deux consultations de risques sur le repère confirmé, distinguer zonage, adresse et commune et invalider les résultats dès correction du lieu. Permettre de visualiser les zones sur les deux fonds pendant le déplacement et conserver la consultation textuelle si les contours manquent. [Critères et contrôles](docs/essai-rapport-light.md).

## 12 décembre — Sauvegarde et reprise APP11-03

Afficher attente/résultat réel, préserver les anciennes copies et la saisie lors d’un refus, ne pas masquer un brouillon par lecture lente ou erreur d’un autre emplacement. Sérialiser les sauvegardes et écarter celles devenues obsolètes après changement de dossier. Conserver export JSON, avertissement de fermeture, droits et distinction confirmation serveur/échec local. [Contrat, preuves et revue locale](docs/sauvegarde-reprise-brouillon.md). Le plafond applicatif de 100 000 000 octets reste distinct de la capacité du navigateur.

## Compléments confirmés du 8 décembre

À classer repliable ; vue compacte facultative ; commentaire photo distinct et date en option ; 1/2 photos par ligne dans les deux Word, défaut1 ; même version privée et reçu durable pour la liaison. [Critères et conservation](docs/suite-lecture-sauvegarde-photos.md). Les réserves métier antérieures demeurent.


## 7 décembre — Lecture rapide OPT07-01/02

Terrain repliable, vue synthétique gardant les groupes et titres/numéros, ouverture d’une fiche et retour détaillé. Protéger toute saisie ou activité en cours ; conserver ordre, données, photos/plans, repères T1/T2 et exports. Périmètre Analyse globale, Technique inchangé. [Critères LR-01 à LR-06 et limites](docs/lecture-rapide.md).


## 30 novembre — Visibilité de sauvegarde APP30-02

Afficher l’état près du geste sur mobile, après défilement, avec chargement animé indéterminé pendant l’attente et respect de la préférence de réduction des animations : en cours, version confirmée avec compteurs serveur, erreur et prochaine action. Distinguer les modifications plus récentes et une actualisation locale en échec ; conserver la saisie, les identifiants de reprise, droits et contenus. [Critères SAV-01 à SAV-07](docs/etat-sauvegarde-mobile.md). Aucun délai garanti ni correction de session/réseau déduit des logs. Avant fermeture, demander une copie JSON locale de la version courante et sa confirmation de récupération, réarmer après modification, conserver les droits d’export et expliquer les limites de la confirmation native du navigateur.

## 29 novembre — Protection contre la suppression involontaire

Le responsable a choisi RET28-01 : demander confirmation avant de supprimer une observation, dans les deux parcours. Annuler/Échap conserve tous les contenus ; confirmer retire la seule cible présentée, en conservant les autres observations, médias, plans et droits. La récupération après suppression n’est pas incluse. [Critères SUP-01 à SUP-07, limites et revue](docs/suppression-observation.md). Ce choix direct ne vaut pas débrief tenu ni décision sur les autres fiches.

## 26 novembre — Contexte observations et export

Les exigences AM26-01 à AM26-09 et la précision du responsable sur Projet sont tenues dans le [contrat du lot](docs/contexte-observations-export.md). Il remplace, pour ce candidat, l’attribution des interventions au seul profil Habitologue décrite dans les étapes historiques ci-dessous. Les données antérieures restent conservées ; l’accès Projet ne conditionne pas leur saisie sur les profils admissibles.

## Exigence confirmée — valider les Word avant le PDF

L’expert relit et valide les Word, pas les PDF. Le serveur refuse un PDF final avant cette décision, un mauvais Word de référence et une publication sans PDF préparé/contrôlé. Les anciennes décisions PDF ne deviennent pas des approbations Word. [Source fonctionnelle et critères](workflows/relecture-validation-pdf.md).


## Premier candidat — Relecture, décision et publication

Désignation explicite du relecteur, auto-validation permise, refus motivé, nouvelle soumission sans perte, décision périmée refusée et publication propriétaire séparée. Les destinataires documentaires ne reçoivent ni source complète, ni PDF expert, ni remarques. Le PDF publié doit être identique au PDF client approuvé ; aucune conversion silencieuse après validation. Les parcours existants et droits de création technique restent conservés. [Contrat et procédure](workflows/relecture-validation-pdf.md).


## 24 novembre — Droit technique limité à la création

Demande confirmée : droit administrable depuis CONNECT, sans quatrième profil professionnel ; anciens dossiers toujours consultables, modifiables et exportables selon leurs droits actuels. L’administrateur n’est pas implicitement habilité à créer ; une nouvelle copie exige l’autorisation. [Règle et preuve](docs/rapport-technique.md#droit-administré-depuis-connect--24-novembre).

## 24 novembre — Deux choix distincts et Terrain complet

La création doit présenter les deux familles et expliquer un éventuel refus d’accès. La spécialité technique est choisie dans Mission et conservée dans les deux Word et le JSON. Un global sans profil doit conserver le bloc Terrain, son fil horizontal et les Tn ; aucun défaut CONNECT ne conditionne sa présence. [Critères et correction](docs/rapport-technique.md#correction-après-retour-utilisateur--choix-des-types-et-terrain).

## 24 novembre — Première tranche Rapport Technique

Les critères RT-01 à RT-08, les champs indispensables réutilisés et les limites de la première tranche sont définis dans le [contrat technique](docs/rapport-technique.md#contrat-de-la-première-tranche-locale). Habilitation serveur explicite, un constat ouvert, détails facultatifs, continuité JSON/serveur et confidentialité expert/client. Analyse globale et anciens dossiers conservés ; pas de conversion automatique.

## 24 novembre — Exigence de simplicité pour Rapport Technique

Préparer un second parcours expert du bâtiment, avec constats/observations, détails techniques à la demande et fonctions communes conservées. Audience confirmée : AVEREO et experts habilités dans CONNECT ; le métier déclaré ne suffit pas. [Exigences proposées, décisions acquises et critères RT-01 à RT-08](docs/rapport-technique.md). Le parcours en trois écrans et les champs minimaux restent à valider avant développement.

## 22 novembre — Plafond de préproduction appliqué

Le contrat à 100 000 000 octets avant et après reconstitution est livré en préproduction. Rapport conserve les garde-fous mémoire/MySQL et la récupération complète, Passeport les contrôles de paquet et de confidentialité. Aucun changement des octets autorisés par paquet, fichier ou lot. La capacité réelle du dossier complet de Philippe reste TBD. [Portée du contrôle hébergé](docs/volume-sans-perte.md#préproduction).

## 21 novembre — Volume sans perte demandé

Conserver intégralement les contenus, originaux et versions préparées, légendes, annotations et repères. La proposition locale est un JSON de 100 000 000 octets avant/après reconstitution ; le paquet reste limité à 524 288 000 octets. Refus explicite et récupération complète, sans réduction destructive. [Critères source, preuves et réserves](docs/volume-sans-perte.md). Taille et qualification du dossier réel de Philippe : TBD.


## 19 novembre — Dossiers finalisés vers Passeport Immo

[Cadrage du parcours](docs/publication-passeport-immo.md) demandé : stockage d’une restitution finalisée, partage nominatif et conservation du dossier source. Contenu confirmé : rapport final et copie complète privée, réouverture métier dans Rapport ; poursuite en préproduction autorisée. Le partage actuel des documents actifs futurs du bien impose de distinguer la restitution partageable d’une éventuelle copie complète privée. Candidat de publication implémenté et contrôles locaux en cours ; aucune livraison de ce lot déclarée à ce stade.

## Nom de prestation — 17 novembre

Appliquer la décision Analyse globale au seul parcours de mission correspondant à la clé habitologue, dans Dossier et les deux restitutions. Le complément demandé avant revue applique Conseils de l’expert aux intitulés des conseils, y compris au contexte extérieur et aux deux Word. Préserver métier CONNECT, règles des autres parcours, textes des conseils, valeurs historiques, contenus, médias et permissions. Les six critères LIB-01 à LIB-06 restent dans leur source de cadrage liée au [contrat](docs/profils-professionnels.md#libellé-de-prestation--17-novembre), qui documente ce complément direct sans copie concurrente.

## Plans et vues multiples — 17 novembre

Importer plusieurs images, choisir leur type, récupérer cadastre/satellite/satellite + parcelles et rattacher un constat à plusieurs vues. Conserver les repères, numéros Terrain/bâti, anciens JSON, propriétaires et filtrage client ; erreurs explicites et limites existantes. [Exigences et qualification](docs/reperage-observations.md). PDF multipage séparé.

## 17 novembre — Actions autorisées par le profil administré

Exiger les droits de consultation/création/modification/suppression/export,
en plus de la propriété et des habilitations existantes. Le métier déclaré ne
donne aucun droit. Les sections doivent rester consultables en lecture seule ;
les options de restitution permises ne donnent pas de droit de sauvegarde.
[Critères et limites des exports navigateur](../avereo-app-connect/docs/profils-et-droits.md).
## Profils et CONNECT — périmètre confirmé le 16 novembre

CONNECT est explicitement inclus dans ce lot. Un défaut personnel déclaré, sans rôle/droit nouveau, préremplit uniquement les nouvelles missions après correspondance exacte du compte. Chaque dossier reste modifiable et indépendant du défaut du compte. Architecte et Maître d’œuvre adaptent les étapes 4–6, les deux Word et gardent Terrain/contexte/photos/plans/conseils/modalités ; ancien profil absent/non reconnu conservant le parcours historique. Bascule réversible, JSON et sauvegarde/réouverture conservés, choix manuel en cas d’indisponibilité. [Matrice et critères](docs/profils-professionnels.md).

## 16 novembre — Planning Projet des interventions

Sélection volontaire distincte du client, date/capacité/charges explicites, horizon libre non interprété ; aperçu informatif cohérent avec le moteur Projet. Sauvegarde/réouverture des estimations, fichier borné sans troncature, références valides, nouveau projet indépendant et conservation de l’existant. Aucune réalisation/validation déduite, API/droits nouveaux ou synchronisation automatique. [Contrat et critères](docs/interventions-projet.md). Le parcours par fichier de cette première tranche est explicitement confirmé par le responsable le 16 novembre ; revue humaine du candidat à effectuer.

## Allègement des écrans — organisation acceptée le 16 novembre

Dossier, Observations et Export doivent proposer des résumés et des ouvertures individuelles/globales, conserver les choix entre onglets et ouvrir les nouveaux éléments. Aucun repli ne modifie données, champs techniques, numéros, repères, photos, dictée, signature, sauvegardes ou restitutions. Alertes et statut client réel restent accessibles ; clavier et écran étroit pris en compte. [Contrat et critères](docs/organisation-ecrans.md). La revue du candidat reste distincte de l’accord de cadrage.


## Interventions après Recommandations — 16 novembre

Une seule liste decision.actions pour Habitologue, liée explicitement aux constats et attentes ; Correctif confirmé, Préventif et Évolutif conservés. Modalités libres, priorité et horizon sans dates inventées. Sélection explicite pour la synthèse ; exclusion entière dès qu’un constat lié est absent, ambigu ou non retenu. Préalables/justification dans l’expert ; aucun rétablissement des projections 4–6. Brouillon, JSON, serveur et deux restitutions cohérents. [Critères et limites](docs/interventions-proposees.md). Raccordement Projet/Gantt dans un sous-lot séparé.

## Complément Attentes — 16 novembre

Reprendre explicitement les deux textes de l’écoute sans extraction ni attente inventée ; conserver verbatim/provenance, corrections et identifiants ; signaler les sources modifiées sans écraser les liens. Ajouter des notes dictables, soumises à l’accord existant, conservées dans le dossier et l’expert, exclues du client. Anciens dossiers et données adjacentes préservés. [Critères et preuves](docs/attentes-ecoute-client.md). Audio enregistré, Projet, autres profils et activation privée gardent leurs lots distincts.


## Terrain et bâti — décision confirmée du 14 novembre

Fil conducteur horizontal : 0 Le terrain de la propriété dans un cadre vert, Bâti contenant les quatre phases dans un cadre rouge. Saisie Terrain dans Observations avec les mêmes fonctions que les constats existants ; repères T1/T2… sans consommer de numéro Eau/Air/Terre/Feu. Réorganisation uniquement dans son groupe ; identifiants et liens stables. Retirer la nouvelle rubrique de Site, préserver et rendre accessibles les anciennes notes sans conversion automatique. Cadrer un fond cadastral puis conserver une image fixe avec source/date et repères ; un autre cadrage ajoute une vue. Import manuel et saisie sans carte disponibles. Sauvegarde complète et reprise serveur, sélection client commune de trois constats au plus, Word cohérents. [Contrat détaillé et limites](docs/environnement-terrain.md).

## Photos préparées — reprise du 13 novembre

Proposer recadrage, rectangle, flèche, commentaire, annuler/rétablir et choix explicite de la copie utilisée dans le rapport, sans réécrire `photo.src` ou le lien privé. Conserver les opérations et le choix après reprise du brouillon et export/import JSON. Les restitutions expert/client suivent le même choix tout en respectant le filtrage client. La copie peut retirer des métadonnées EXIF ; les octets d’origine restent conservés. Aucun gain de poids total du dossier n’est garanti : l’original et la copie restent dans le JSON, soumis au [contrat commun de volume](../avereo-platform/shared/report-volumes.json).

Avant activation du stockage privé, les fichiers sans ligne SQL et les temporaires abandonnés doivent consommer le quota. Les réservations SQL restent comptées si le fichier manque ; aucun effacement automatique. [Critères, bornes et vérifications](docs/photos-rapport-edition.md). La recette MariaDB et les paramètres hébergés restent à qualifier.

## Dossier complet — demande du 13 novembre

Le responsable doit pouvoir charger et récupérer le contenu complet présent dans le dossier : écoute, textes, explications, conseils, photos, plans, signature et champs inconnus compatibles. Une ligne de résumé ou un horodatage seul ne constitue pas un dossier. Une copie de structure fictive doit être identifiée avant chargement ; elle ne peut reconstituer ce qui a été retiré.

Le téléchargement serveur conserve les octets et les droits existants. Avant remplacement d’un brouillon, présenter les compteurs et permettre son export ou l’annulation. Un import est indépendant du source ; une confirmation de sauvegarde en ligne doit correspondre au contenu relu, sans effacer les saisies intervenues pendant l’envoi. [Critères et réserves](docs/partage-tests-et-stockage.md).

## Photos — état vérifié le 13 novembre

La première tranche locale conserve et rouvre les octets originaux JPEG/PNG/WebP sous le propriétaire courant du dossier, avec empreinte contrôlée, refus des autres propriétaires et sauvegarde/restauration locale conjointe. Le lien facultatif ne doit altérer aucun champ existant ni `photo.src`. Une opération tardive ne doit pas rattacher un résultat à une photo ou un dossier remplacé ; l’enregistrement en ligne attend la fin d’un envoi.

L’allègement du JSON, la version recadrée/annotée, le choix avant export et la qualification hébergée restent des exigences à réaliser. Les limites d’hébergement, la rétention et les transferts de propriété sont encore à décider. [État par critère](docs/photos-originales-et-annotations.md).

## Reprise des attentes de l'écoute client — demande de clôture, réalisée

Éviter la ressaisie des attentes de Dossier dans Export : proposer des attentes reprises de l'écoute, relisibles et modifiables, avec un espace de notes complémentaires et de dictée en texte. Préserver le verbatim, les corrections et les liens existants ; éviter les doublons à la reprise. Ce besoin est **réalisé** par la PR159 (fusionnée et installée en préproduction le 16 novembre ; revue métier hébergée à recueillir) : le texte entier est repris, sans découpage en plusieurs attentes, et aucun fichier audio n'est conservé. [Spécification et état](docs/attentes-ecoute-client.md) ; le [cadrage d'origine](docs/aide-decision-demo.md#évolution-demandée-à-la-clôture--reprendre-lécoute-client) reste consigné.

## Lot 0 du 12 novembre — observations

Ordre, numérotation et sélection cohérents entre saisie, plans et Word ; réorganisation dans une même phase sans perdre les données ; libellé partagé « Conseils habitologue » et nouvelle création en Visite Globale. Les [critères du lot 0](docs/lot-0-observations.md#critères-fonctionnels) sont la référence de ce complément et précisent les évolutions par rapport au candidat Habitologue ci-dessous.

## Lot Habitologue du 12 novembre — premier candidat

Choix explicite et réversible du profil ; Observations avec Constat, Explications et Conseils d’habitologue ; URL sûres et persistantes ; rubriques 4–6 masquées pour Habitologue dans l’écran et les deux Word. Anciens dossiers et données de décision conservés. [Critères](docs/profil-habitologue.md).


Le propriétaire doit pouvoir partager une copie indépendante du seul rapport ouvert avec les choix métier nécessaires aux tests. [Périmètre des champs et accès](docs/partage-tests-et-stockage.md).

## Photos originales et versions annotées — besoin du 12 novembre

Conserver les originaux dans un espace privé du dossier en ligne, accessible avec CONNECT, puis proposer recadrage, commentaires et formes sur une version dérivée du rapport. Aucune optimisation ne supprime le seul exemplaire d'un original : la compression de nouvelles photos (2400 px, JPEG 0,88, réglage proposé) reste un [module isolé non activé](docs/compression-photos.md) tant que les originaux ne sont pas conservés et qualifiés. Les plafonds Passeport Immo et Rapport restent distincts, selon le [contrat commun](../avereo-platform/shared/report-volumes.json) : le JSON Rapport est limité à 100 000 000 octets. Cette limite applicative ne garantit pas la capacité du brouillon local. [Critères, phases et décisions à prendre](docs/photos-originales-et-annotations.md).

## Essai temporaire — besoin du 2 novembre

Limiter un compte personnel à Rapport et RGA pendant une période explicite de sept jours, avec refus des appels serveur après échéance, y compris depuis une session déjà ouverte. Vérifier la propriété des dossiers et distinguer brouillon de navigateur et dossier serveur. [État et critères](docs/essais-temporaires.md).


## Repérage sur les vues du Cricq

Localiser manuellement les constats sur les trois plans de niveau et les deux coupes fournis ; conserver les coordonnées, le lien au constat et les images avec le dossier. Même numérotation dans les vues et les restitutions. L’expert reçoit toutes les vues ; le client reçoit uniquement les repères des constats explicitement retenus. Les anciens dossiers doivent rester utilisables. [Critères détaillés](docs/reperage-observations.md#contrôles-attendus).


## Saisie de Validation et export — 2 novembre 2026

Les champs textuels de Validation et export doivent proposer la dictée selon l'accord existant de Visite Globale. Chaque attente doit disposer d'un enregistrement explicite, avec distinction visible entre brouillon local et copie serveur et sans validation métier implicite. [Comportement et critères](docs/aide-decision-demo.md#saisie-vocale-et-enregistrement-explicite-des-attentes).


## Droits RGA — précision du responsable

RGA doit être déclarée comme application distincte dans CONNECT. À la première déclaration, reprendre les droits actuels de Rapport puis les rendre indépendants. L’ouverture de la carte, son iframe et la superposition dans Rapport requièrent une session RGA valide. Les résultats déjà enregistrés dans un dossier restent consultables et exportables avec les droits de Rapport.


## RGA — demande du 2 novembre 2026

Complément demandé après essai : voir simultanément les couleurs RGA, les
parcelles, les bâtiments et le repère. Transparence réglable, masquage réversible
et recentrage sans déplacer ni reconfirmer le bien. Les contours simplifiés
conservent leurs limites de précision malgré le fond cadastral.

Rechercher un bien depuis une tuile CONNECT ou depuis Rapport, localiser son point, conserver séparément la lecture indicative de la carte et la réponse Géorisques datée. Aucun écrasement automatique de brouillon, aucune reprise depuis un autre point, aucune interprétation « sans risque » d’une absence de données. [Critères et parcours](api/rga.md).

## Aide à la décision demandée le 30 octobre

La séance du 3 novembre réserve une durée égale aux Tilleuls et au Cricq. Attentes/projet distincts, liens, actions et comparaison sont définis par la [spécification du lot](docs/aide-decision-demo.md), source unique des critères. La structure et les corrections du 1er novembre sont livrées et contrôlées en préproduction ; leurs preuves restent distinctes de celles du 24 octobre.

Le pourcentage de complétude représente les champs essentiels saisis, sans valoir revue métier ou accord des habitants, même à 100 %. Photo/caméra et dictée doivent être décrites selon leurs accords indépendants. Les cas de présentation conservent les inconnues et leurs sources ; l'âge d'un composant n'entraîne pas de durée résiduelle calculée. La séance de 90 minutes doit prévoir le renouvellement CONNECT de la session applicative de 30 minutes.


## Intégration des livrables — 24 octobre 2026

Le choix expert/client, le branding, quatre illustrations pédagogiques et les
annexes propres au dossier sont implémentés. Le Word est un `.docx` incorporant
les images ; le JSON conserve tous les champs même en mode client. Les anciens
dossiers s'ouvrent en expert sans visuel ajouté automatiquement. La synthèse
client est rédigée par le professionnel, avec au plus trois constats choisis.
Les valeurs libres importées restent affichées sans reclassement de gravité.
Critères et procédure : [procédure de transmission](docs/transmission-generation-rapports.md). Qualification hébergée et revue métier distinctes.

# Exigences de Rapport AVEREO

## Livrables expert et client demandés le 24 octobre

Le même dossier doit permettre de produire un rapport détaillé pour validation
experte, utilisable ensuite par les professionnels, et une synthèse illustrée
limitée à l'essentiel pour le client. Les deux doivent porter le branding
AVEREO et présenter des visuels lisibles, légendés et reliés au raisonnement.
Ces sorties sont distinctes des catégories de visite existantes. Leurs contenus,
critères de présentation, référence Maison du Cricq et circuit de revue sont
centralisés dans le [workflow Habitologie](workflows/workflow-habitologie.md#deux-livrables-avereo-demandés-le-24-octobre).
Modèles locaux préparés et rendus pour revue (26 pages expert, 6 pages client) ;
références éditoriales conservées. Les deux sorties sont désormais intégrées et livrées en préproduction ; voir le point de reprise. Chaque visuel doit être sourcé, relié à une question de l’expertise et identifié comme constat, principe ou simulation ; les résultats illustratifs ne sont pas des mesures du bâtiment. L’exemple Cricq conserve cinq
observations et quatre photos. Les listes doivent afficher fidèlement les
valeurs importées, notamment une gravité non qualifiée, sans substitution
visuelle par « Mineure » ; correction et recette à réaliser.

## Lot demandé le 24 octobre — critères à vérifier

- En préproduction, modifier un constat du cas fictif Tilleuls, sauvegarder en ligne, rouvrir depuis la liste, retrouver la modification dans l’aperçu et l’export Word/JSON.
- Conserver les photos et les champs existants ; proposer une sauvegarde JSON du brouillon avant remplacement. Vérifier erreur réseau, absence de rapport, refus d’accès et reprise d’un ancien dossier.
- Afficher explicitement le RGA, sa source et la date de consultation ; ne jamais assimiler une donnée absente à une absence de risque.
- Ouvrir les cartes France et Haute-Garonne depuis Rapport préproduction avec accès CONNECT obligatoire. Distinguer la carte territoriale du statut au point interrogé.
- Maintenir « Suivant » accessible : déconnexion dans l’en-tête, sans chevauchement sur bureau et écran étroit ; conserver la dernière saisie avant sortie.
- Garder AVEREO en maintenance. La nouvelle version n’a aucune autorisation de production ni de fusion implicite.

Ces critères ne sont pas encore tous exécutés : voir le [point de reprise](docs/reprise-demo-philippe.md).


## Exigences fonctionnelles durables

- Le moteur de rapport technique, ses brouillons, photos, dictee, signature et
  exports restent disponibles sans regression volontaire.
- Une nouvelle création propose uniquement `Visite Globale` et commence dans
  cette catégorie. Les dossiers techniques existants conservent leur catégorie
  et leurs sous-catégories ; ce type est masqué à la création depuis le lot 0 local.
- `Visite Globale` demande un type d'habitation parmi `Maison`, `Appartement`,
  `Immeuble collectif` et `Autre habitation`, avec `A preciser` comme valeur
  transitoire non validante.
- Toute `Visite Globale` suit un seul parcours d'analyse dans l'ordre
  `Eau -> Air -> Terre -> Feu`. Ces dimensions ne sont ni des types
  d'habitation ni des sous-categories exclusives.
- L'etape `Protocoles` de `Visite Globale` accueille le fil conducteur en
  en-tete. Les nouveaux dossiers commencent sans controle selectionne ; seuls
  les sujets explicitement identifies a l'ecoute suggerent des selections.
  Les choix manuels priment et les anciens brouillons conservent leurs choix.
  Un controle non retenu n'est jamais presente comme verifie.
- Chaque phase peut etre desactivee depuis son numero ou son nom, puis
  reactivee avec les choix precedents. Une exclusion manuelle prime sur les
  suggestions de l'ecoute ; aucun constat ni photo n'est supprime. La phase
  reste visible et explicitement non retenue dans l'interface et les exports.
  L'ajout/rattachement de nouveaux constats a cette phase demande sa
  reactivation. Les anciens brouillons sans indicateur restent disponibles
  dans les quatre phases, sans selection globale de controles.
- L'etape `Observations` de `Visite Globale` regroupe les constats par phase et
  permet de les rattacher a un point du protocole. Une observation historique
  sans phase reste visible dans `A classer` et n'est jamais reclassee
  automatiquement.
- Un dossier `Visite Globale` affiche dans l'etape `Dossier` une section
  `Ecoute client` pour le motif de visite, les attentes, les preoccupations,
  les usages du logement et le contexte d'occupation, ainsi que le choix du
  bien, les travaux passes, le besoin reformule, les criteres de reussite et
  les contraintes. La reformulation peut etre confirmee avec le client ; sa
  modification annule cette confirmation. Aucun besoin n'est deduit par IA.
- Les accords pour les photos et la dictee sont conserves dans le dossier. Les
  commandes correspondantes restent desactivees tant que l'accord n'est pas
  enregistre. La dictee produit uniquement du texte et aucun fichier audio
  n'est conserve.
- Les donnees d'ecoute utilisent le brouillon, l'import/export JSON, la
  sauvegarde serveur et l'export Word existants. Elles ne sont pas affichees
  dans un rapport technique.
- `Assistance avant-projet`, `Diagnostic specifique` et
  `Reception de travaux` restent disponibles dans le code comme modules
  complementaires masques dans l'interface de creation.
- Tous les rapports utilisent le meme assistant : `Dossier`, `Site`,
  `Protocoles`, `Observations` et `Export`, avec des adaptations futures
  conditionnees par la categorie principale.
- Les brouillons historiques restent lisibles. Les anciennes denominations
  sont normalisees vers les categories actives et les sous-categories
  techniques historiques sont conservees sans reclassement metier arbitraire.
- Un ancien dossier `Reception de travaux` reste lisible mais ce type n'est
  plus selectionnable pour un nouveau dossier.
- Un ancien brouillon du prototype Habitologie ou du type
  `Rapport Habitologue` est converti vers `Visite Globale` sans ouvrir un
  second moteur ni lui attribuer artificiellement un type d'habitation. Une
  ancienne valeur `Eau`, `Air`, `Terre` ou `Feu` devient `A preciser`.
- Apres une recherche d'adresse ayant fourni des coordonnees valides, l'etape
  `Site` propose l'ouverture du rapport officiel Georisques correspondant.
- La meme recherche affiche une synthese des risques naturels et
  technologiques presents selon Georisques, avec le statut a l'adresse et sur
  la commune, la source et la date de consultation.
- L'absence de parcelle cadastrale ne bloque ni la localisation du bien ni la
  synthese Georisques. Une indisponibilite de Georisques est signalee sans
  produire de resultat artificiel.
- Le lien Georisques reste disponible pour tous les types de rapport : il fait
  partie du socle commun de localisation et ne modifie pas le dossier.
- La carte IGN doit afficher les parcelles cadastrales dans `Site`, sur plan
  ou photographies aeriennes, sans compte Google ni cle API. L'adresse saisie
  et le resultat geocode restent distincts. Les boutons permettent de confirmer
  le bien ou de revenir directement au champ adresse, sans valeur de bornage.
- Une erreur ou un delai de chargement des tuiles doit etre signale sans
  empecher la saisie. Le recentrage et un lien externe restent disponibles.
- Une confirmation de lieu est liee a l'adresse et aux coordonnees. Elle
  devient caduque apres modification ou nouvelle recherche. Un deplacement
  dans la carte integree ne modifie pas implicitement le dossier.
- Le professionnel doit pouvoir corriger explicitement le point de visite,
  par clic, glisser-deposer ou coordonnees, puis valider ou annuler. Une
  correction conserve l'adresse et les notes, invalide les anciennes donnees
  derivees et exige une nouvelle confirmation. L'actualisation doit utiliser
  ce point sans le remplacer implicitement par le resultat du geocodage.

## Exigences techniques et securite

- Apres confirmation du lieu, proposer GoRenove et Pro'Reno dans Site pour
  les deux parcours, sans attribuer automatiquement de fiche au bien.
- Ouverture directe du bien reportee sur decision utilisateur : conserver
  les acces actuels et la recherche manuelle, sans pre-remplissage d'adresse.
  Pro'Reno reste une ressource typologique, pas une fiche a l'adresse. Voir
  les [conditions d'une reprise future](api/ressources-batiment.md#liens-directs-au-bien--evolution-reportee).
- Conserver liens choisis, notes et dates de consultation dans le dossier
  et ses exports. Distinguer simulations, donnees publiees et typologies generales.
- Invalider le rattachement d'une fiche apres changement de lien ou de lieu,
  sans supprimer les notes ; ne pas le restaurer implicitement.
- Refuser la navigation vers des URL non autorisees ; aucun scraping,
  abonnement, compte, cle ni acceptation de conditions automatique.

- Les accords de Visite Globale precedent l'entretien dans Dossier, sans
  accord photo ou dictee coche implicitement.
- Rapport des risques ouvre la synthese dans Site ; les erreurs sont
  explicites et une relance independante du cadastre est disponible.
- Carte PLU / regles restitue les informations sourcees au point d'adresse,
  sans deduire une interdiction du seul code de zone.
- Le relief est un reperage MNT indicatif, source et date visibles, sans
  confondre une erreur de couverture et un resultat plat.
- Les neuf altitudes doivent etre placees sur le fond cadastral a leurs
  coordonnees, avec point de visite, extremes relatifs, emprise explicite
  et tableau de secours. Ne pas confondre emprise mesuree et parcelle,
  altitude au sol et toit, ni contraste de couleur et risque.
- L'orientation de facade reste une saisie humaine, distincte du nord du plan.
- Notes et contexte enrichi suivent le dossier et les exports existants.

- La classification repose sur les champs existants `categorie` et
  `sous_categorie`. Pour `Visite Globale`, le second champ transporte le type
  d'habitation afin d'eviter une rupture de schema pendant le prototype.
- Les secrets et donnees d'authentification restent hors du navigateur et du
  depot.
- En environnement heberge, AVEREO CONNECT reste le point d'acces unique.
- Les sources externes futures doivent afficher leur origine et leur date, et
  disposer d'une saisie manuelle de secours lorsque le parcours l'exige.
- Pendant la phase de prototype fonctionnel, les evolutions privilegient la
  validation du besoin et du parcours utilisateur. Le TDD et la strategie de
  tests automatisee complete sont reportes a la phase d'industrialisation en
  vue de la commercialisation ; les controles existants et les validations
  proportionnees au risque restent executes.
- Les coordonnees transmises au service Georisques sont validees et aucun nom,
  email, commentaire, photo ou autre contenu du dossier n'est inclus dans le
  lien externe.
- L'integration Georisques utilise l'endpoint public V1 sans jeton et envoie
  uniquement les coordonnees longitude/latitude issues du geocodage. Les
  libelles et statuts affiches proviennent de la reponse officielle.
- Les interruptions ponctuelles peuvent être reprises un nombre limité de fois,
  avec délai et annulation. Un échec ne doit pas effacer une consultation datée
  au même point, ni conserver une synthèse pour un nouveau point. [Contrat](api/georisques.md).

## Limites du lot courant

Le lot courant livre la phase `Ecoute` dans l'etape `Dossier`, le protocole
ordonne `Eau -> Air -> Terre -> Feu`, le classement des observations par phase
et la synthese Georisques dans `Site`. Les controles d'ecoute restent non
bloquants : un motif ou des attentes absents produisent une alerte metier,
sans empecher le brouillon.

L'enrichissement de `Observation/Analyse`, puis les phases `Explication` et
`Pistes d'accompagnement`, ainsi que la machine d'etats proposee, restent en etude dans
[`workflows/workflow-habitologie.md`](workflows/workflow-habitologie.md).

## Consultation des rapports en ligne

Afficher les cinq dernières sauvegardes accessibles et permettre de porter la limite à cinquante. La recherche s’applique avant cette limite. La confirmation doit être visible au-dessus des résultats avant de remplacer un brouillon. [Contrat](api/README.md#recherche-des-sauvegardes-en-ligne).


## Planning par périodes demandé le 19 novembre

Le parcours Rapport vers Projet doit accepter des périodes relatives explicitement renseignées sans inventer de dates, préserver les projets datés et vérifier sauvegarde/réouverture serveur. Périmètre et limites : [Planning Rapport vers Projet](docs/interventions-projet.md).
