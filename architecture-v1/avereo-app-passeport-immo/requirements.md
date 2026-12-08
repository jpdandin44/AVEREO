---
project: avereo-app-passeport-immo
document_type: requirements
title: Exigences Passeport Immo
status: active
version: git
created: 2026-10-03
updated: 2026-12-08
owner: jpdandin
tags: [avereo, documentation, local]
---

## Revue privée directe — 8 décembre

Reprendre LD-01 à07 et vérifier même compte frais, choix explicites, version et reçu exacts, refus des autres origines/comptes et rejeu sans doublon. [Contrat et preuves locales](docs/liaison-directe-rapport.md#candidat-local-20261208).


## Import de lots — correction locale du 26 novembre

Une sélection de 27 fichiers doit être répartie selon la limite effective du PHP web, sans intervention de l’utilisateur pour la découpe. Repli à 20 par requête si la limite n’est pas fournie ; l’aide affiche la même borne. Conserver les fichiers entiers, tailles utiles, ordre, catégories, propriétaires et contrôle d’effectif serveur. Une erreur arrête la suite, conserve les confirmations acquises et permet une reprise sans doublon. [Critères et preuves](docs/source-audit-import-lots.md). Aucun assouplissement de la validation Word avant PDF. [Besoin de liaison directe préparé](docs/liaison-directe-rapport.md), non implémenté.

## Exigence confirmée — valider les Word avant le PDF

L’expert relit et valide les Word, pas les PDF. Le serveur refuse un PDF final avant cette décision, un mauvais Word de référence et une publication sans PDF préparé/contrôlé. Les anciennes décisions PDF ne deviennent pas des approbations Word. [Source fonctionnelle et critères](../avereo-app-rapport/workflows/relecture-validation-pdf.md).


## Premier candidat — Relecture, décision et publication

Désignation explicite du relecteur, auto-validation permise, refus motivé, nouvelle soumission sans perte, décision périmée refusée et publication propriétaire séparée. Les destinataires documentaires ne reçoivent ni source complète, ni PDF expert, ni remarques. Le PDF publié doit être identique au PDF client approuvé ; aucune conversion silencieuse après validation. Les parcours existants et droits de création technique restent conservés. [Contrat et procédure](../avereo-app-rapport/workflows/relecture-validation-pdf.md).


## 24 novembre — UX/UI Bibliothèque

UX01 : repères bien/client et quatre rubriques. UX02 : dossiers, liste et aperçu/téléchargement. UX03 : import guidé, progression des lots confirmés, reprise sans renvoyer les lots confirmés. UX04 : classement/personnalisation/ordre et corbeille conservés. UX05 : filtres et brouillons maintenus, clavier et adaptation petit écran. UX06 : partage du seul bien en lecture seule, copies privées exclues. [Critères de recette](docs/ux-ui-bibliotheque.md#recette-locale-à-effectuer-par-le-responsable).


## 22 novembre — Plafond de préproduction appliqué

Le contrat à 100 000 000 octets avant et après reconstitution est livré en préproduction. Rapport conserve les garde-fous mémoire/MySQL et la récupération complète, Passeport les contrôles de paquet et de confidentialité. Aucun changement des octets autorisés par paquet, fichier ou lot. La capacité réelle du dossier complet de Philippe reste TBD. [Portée du contrôle hébergé](../avereo-app-rapport/docs/volume-sans-perte.md#préproduction).

## 21 novembre — Copies complètes volumineuses

JSON privé proposé à 100 000 000 octets avant et après reconstitution. Plafonds fichier/lot/paquet conservés à 524 288 000 octets, soit 524,288 Mo (500 Mio) : les anciens libellés « 500 Mo » ci-dessous décrivent ce même plafond binaire. Refus sans dépôt partiel, contenus et médias intacts, copie privée inaccessible au destinataire. [Qualification et limites](../avereo-app-rapport/docs/volume-sans-perte.md).


## 19 novembre — Versions finalisées provenant de Rapport

Importer un paquet préparé dans Rapport, confirmer son rattachement au bien/client et l’effet sur les destinataires existants. Conserver séparément la restitution partageable et la copie complète privée avec originaux. Réouverture du travail dans Rapport ; refus de tout accès source par un destinataire partagé ou compte étranger. Envoi identique idempotent ; aucune version ni document antérieur écrasé. Maximum 500 Mo, entrées stockées sans expansion de ZIP, hashes vérifiés avant écriture. Sauvegarde/restauration couvrant métadonnées et octets privés.
# Exigences Passeport Immo

## Partage nominatif demandé

PART01 : accès nominatif, lecture seule à la liste et au téléchargement des documents actifs ; révocation possible. PART02 : éligibilité CONNECT et activation normales, confirmation exacte du destinataire. PART03 : archives/corbeille/autres biens exclus, aucune écriture accordée au destinataire. PART04 : échec fermé si annuaire périmé, sauvegarde des droits et exclusion des transferts entre environnements. [Recette](docs/partage-documents.md).


## Organisation documentaire demandée le 13 novembre

- DOC01 : corbeille sans délai automatique, restauration conservant catégorie, contenu, client et état archivé.
- DOC02 : purge unitaire confirmée, refus hors corbeille ou hors propriétaire, suppression de la ligne et du fichier actif. Les sauvegardes antérieures suivent leur rétention existante.
- DOC03 : dossiers parents repliables par catégorie, recherche et filtres conservés.
- DOC04 : icône choisie dans huit symboles et couleur hexadécimale personnalisables pour chaque catégorie de chaque bien.
- DOC05 : ordre manuel par dossier, partagé entre sessions serveur ; conflits de réglages refusés.
- DOC06 : corbeille et organisation incluses dans sauvegarde/restauration et transfert ciblé ; anciens transferts compatibles.
- DOC07 : importer un doublon dans la corbeille doit expliquer la restauration ou la purge, sans import partiel.
- DOC08 : migration additive simulable, idempotente et réservée à la base explicitement nommée. Installation privée PR153 autorisée séparément, sans extension des privilèges applicatifs ; recette humaine hébergée distincte.

## Formats compressés — demande du 12 novembre 2026

- ARCH01 : accepter ZIP, 7z, RAR, TAR/USTAR, GZ et TGZ comme documents du bien.
- ARCH02 : conserver nom et octets de l’archive entière ; ne pas extraire ses membres, conformément au choix humain.
- ARCH03 : réutiliser client/bien, catégories, doublons, archivage réversible, droits, téléchargement privé et sauvegarde.
- ARCH04 : accepter 500 Mo par fichier et par lot, cent fichiers par requête ; reconnaître le conteneur et refuser atomiquement chaque lot invalide. Candidat PR146 livré en préproduction ; réception réelle jusqu’à 500 Mo vérifiée, recette humaine des archives d’origine en attente.
- ARCH05 : rendre visibles l’association du client, l’étape d’import et son enregistrement automatique ; désactiver l’import jusqu’à l’association confirmée et préciser si les fichiers sont conservés dans le navigateur ou sur le serveur privé.
- ARCH06 : répartir automatiquement les grandes sélections en lots successifs, sans découper ou extraire les fichiers ; conserver progression, résultats confirmés et dédoublonnage lors d’une reprise.
- ARCH07 : nommer le fichier trop gros avant envoi et distinguer l’enregistrement partiel confirmé du succès global. [Guide et limites](docs/import-volumineux.md).

[Périmètre et recette](docs/documents-compresses.md). La reconnaissance n’est pas une analyse exhaustive ni une garantie du contenu des membres.

## Évolution CIL proposée — 16 octobre

Le responsable demande un plan pour proposer un CIL complet, en parallèle de la
production de la version actuelle. Le [plan d’action](docs/plan-action-cil.md)
conserve les quatorze évolutions proposées, leurs dépendances et critères, ainsi
que les douze scénarios de recette. Son cadrage, ses moyens et son calendrier restent
à valider dans une itération distincte ; ces propositions ne sont ni des fonctions
déjà livrées ni de nouveaux prérequis ajoutés au candidat autorisé par D06.

## Préparation de production après fusion du 15 octobre 2026

Conserver le candidat vérifié en préproduction et établir son équivalence avec
l'archive de `main`. Qualifier la cible de production, CONNECT, la configuration
privée, le contenu initial et la récupération avant livraison. Enregistrer la
décision de préproduction et l'accord précis de déploiement sans les déduire du merge.
Les contrôles et inconnues de ce lot sont décrits dans le
[dossier de mise en production](docs/04-mise-en-production.md).

Pour la suite après PR nº81, préparer un lot CONNECT limité aux fichiers observés
et refuser sa pose si leurs empreintes divergent. Les sauvegardes doivent accepter
l'environnement de production avec des emplacements et un bloc cron distincts,
sans modifier la tâche de préproduction. Les erreurs, tâches non identifiées,
blocs incomplets et destinations publiques restent bloquants. La qualification
locale de cet outillage n'autorise pas son installation.

Les données initiales choisies par le responsable sont celles du dossier SCI de
préproduction. Conserver le bien, le client lié, les métadonnées, les documents
actifs et les archives ; vérifier leur intégrité et leur correspondance avec le
propriétaire CONNECT de production. La reprise doit préserver les sources,
détecter doublons et conflits et attendre l'accord exact de transfert. Voir le
[plan de reprise](docs/04-mise-en-production.md#reprise-du-dossier-sci).

## Raccordement privé de production — 16 octobre

L’activation doit refuser toute dérive du candidat, des deux configurations, du
catalogue, du crontab ou de la copie SCI préparée. Limiter les droits aux membres
actuels sélectionnés, préserver les rôles et les autres applications, fermer le
site en cas d’échec et conserver les données pour inspection. Le compte famille
reste autorisé en préproduction selon le choix humain ; son isolement vis-à-vis
du dossier SCI est vérifié côté serveur. Le premier vrai succès cron est vérifié ;
la recette navigateur reste bloquée
par le service de jetons du fournisseur d’identité en maintenance. Voir
[l’activation privée](workflows/activation-production.md).

## Sauvegarde automatique demandée le 15 octobre 2026

- E25 : sauvegarder automatiquement la base applicative et tous les documents de préproduction, archives incluses.
- E26 : vérifier chaque copie, conserver trente succès et préserver le dernier en cas d’échec.
- E27 : exécuter sur l’hébergement sans dépendre du PC ; conserver les autres tâches et les sauvegardes manuelles.

Procédure et limites : [sauvegarde automatique](docs/sauvegarde-automatique.md).

## Lot serveur autorisé le 15 octobre 2026

- E20 : conserver biens, clients, tarifs et métadonnées dans une base dédiée en préproduction.
- E21 : conserver les fichiers privés sur le serveur, accessibles au propriétaire CONNECT du bien.
- E22 : retrouver le même dossier depuis plusieurs sessions, refuser les écritures périmées et les accès d’un autre compte.
- E23 : migrer les neuf documents du cas SCI sans perte des archives ni modification des octets.
- E24 : vérifier une sauvegarde des données et fichiers avant activation ; garder les données locales et les sources.

La description [du lot g](docs/stockage-serveur.md) complète les exigences locales historiques.

## Accès continu demandé le 15 octobre 2026

- E24 : après la porte visiteur de CONNECT et l'identification habituelle,
  ouvrir Passeport Immo selon les droits CONNECT sans nouvelle saisie du mot de passe.
- E25 : protéger aussi les assets de Passeport Immo par la session signée ;
  refuser leur lecture anonyme ou avec un cookie altéré avant de retirer sa porte Basic redondante.

Cette correction de préproduction ne crée pas d'identité métier dans le prototype.
Le compte de démonstration interne et le stockage par navigateur restent documentés.

## Préparation CONNECT demandée le 14 octobre 2026

- E20 : protéger le HTML et les routes SPA par le sas existant, refuser tickets
  absents, altérés, expirés, d'une autre application ou rejoués.
- E21 : déclarer les clés de lancement dans CONNECT sans accorder de droit implicite.
- E22 : garder paramètres privés et documents hors archive ; fermer le ZIP initial,
  vérifier restauration locale et préparer la recette/récupération hébergée.
- E23 : préserver les cinq livrables et décisions approuvés, ainsi que le parcours
  local du prototype ; documenter l'absence d'identité métier dans son interface.

Le [rapport de raccordement](docs/02-integration-connect.md) décrit l'écart f
autorisé par cette demande et les critères qui restent à qualifier sur le serveur.

## Fonctionnelles
- E01 : conserver création, édition, suppression et consultation des biens.
- E02 : conserver composition, pièces, interventions et trois gammes de chiffrage.
- E03 : conserver pièces jointes, PDF et partage avec leurs limites historiques.
- E04 : conserver édition du catalogue et import CSV.
- E05 : conserver connexion/abonnement simulés et persistance locale.

## Techniques et contraintes
Parité selon [la matrice](docs/00-etat-des-lieux.md). Les changements initiaux de
reprise V4 sont renommage/clés, remplacement CDN/Tailwind et extraction des calculs.
Tout correctif supplémentaire requiert une justification et une autorisation.
Pas de donnée personnelle réelle dans les tests ; domaine `example.test`.
Le lot initial était local. La demande suivante autorise son raccordement GitHub/cockpit
et la correction de pagination PDF, sans intégrer CONNECT ni déployer.

## Inconnues
Le compte de production `dandin` et son appartenance active sont relus et le responsable
confirme ce destinataire. Le domaine fermé, HTTPS, la base et son utilisateur dédié
sont créés ; l’inventaire SCI est actualisé à neuf documents. Le mécanisme de reprise
ciblée est qualifié sur données fictives et reste à exécuter sur le dossier réel.
Le stockage privé est initialisé mais désactivé, quatre tables vides et cinq droits
utiles vérifiés. TBD : installation et recette authentifiée de la cible, export stabilisé et transfert
réel du dossier SCI, volumétrie et objectifs de récupération en production,
qualification de sauvegarde/retour arrière et suppression future du frontend historique.
Le stockage partagé et l'identité CONNECT sont réalisés en préproduction dans le
lot serveur du 15 octobre ; les questions historiques Q01… restent conservées dans le suivi.

## Exigences de l'itération initiale du 3 octobre 2026
- E06 : supprimer la page blanche finale du PDF court sans perdre un pixel de contenu
  et conserver les documents de deux ou trois pages ; quatre tests de régression.
- E07 : rattacher PR, candidat, preuves, blocages et prochaine action au suivi existant.
- E08 : appliquer le contrôleur du skill installé ; conserver les décisions antérieures.
- E09 : qualifier la cible réelle et l'accord exact avant un passage distant.
La correction PDF d est le seul nouvel écart fonctionnel autorisé dans cette itération.

## Préparation de préproduction après fusion du suivi

La demande de continuation du 2026-10-03 permet de préparer le lot local suivant.
E10 : conserver le candidat identifié et refuser une archive ou un manifeste différents.
E11 : préparer une fermeture initiale et vérifier sa prise en compte sur la cible réelle.
E12 : distinguer récupération locale, récupération hébergée et accord d'installation.
Les inconnues de cible et d'accès restent bloquantes ; le choix d'une préproduction
ne constitue pas un accord de livraison distante.

## Lot documents demandé le 14 octobre 2026

- E13 : associer un client existant ou nouveau au bien ; un client peut posséder plusieurs biens.
- E14 : importer fichiers/dossier local, classer, renommer, rechercher et consulter les documents du bien.
- E15 : conserver les Blob sur le PC, dédoublonner par contenu et protéger les lots invalides/concurrents.
- E16 : archiver/restaurer sans suppression définitive ; garder les fichiers sources et anciennes pièces jointes.
- E17 : retourner les scans dans le dossier fourni et conserver les originaux ; signaler les références divergentes.
- E18 : maintenir un statut sourcé face aux 14 fonctionnalités ExamIn, sans convertir leurs anciennes recettes en validations actuelles.
- E19 : préparer dans Coupe une comparaison avant/après à partir des plans fournis, distinguer cotes et hypothèses, puis intégrer le PDF au dossier du bien.

L’écart e est autorisé par cette demande. L’initiale conservation stricte concerne
le reste du prototype ; le stockage serveur, l’identité réelle, les droits et le
partage sécurisé restent hors de ce lot local.
