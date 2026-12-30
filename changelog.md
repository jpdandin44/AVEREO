---
project: avereo
document_type: changelog
title: Changelog du dépôt AVEREO
status: active
version: git
created: 2026-10-03
updated: 2026-12-21
owner: jpdandin
tags: [avereo, documentation, local]
---

## 2026-12-21 — Toutes les applications repartent de 1.0.0

Sans utilisateur en production, les dix numéros de `versions.json` passent à 1.0.0. La [règle de version](architecture-v1/avereo-platform/docs/versionnage.md#remise-à-100-du-21-décembre-2026) décrit l'exception unique admise par la CI et conserve les anciens numéros. À fusionner après la mise en production du lot en cours ; les numéros 1.0.0 apparaîtront à la livraison suivante de chaque application.

## 2026-12-21 — Numéro de version dans les reçus de livraison

Le [reçu de livraison](docs/livraison-o2switch-ssh.md#reçu-de-livraison-et-suivi-du-cockpit) porte le numéro lu dans `versions.json` au commit livré, champ facultatif : les reçus antérieurs restent valables et le reprennent du dépôt local à l’intégration. Le cockpit Projet l’affiche sur ses cartes. Aucun changement du workflow de livraison ni du serveur.

## 2026-12-18 — Menu et versions des dix applications

Le planning Projet charge le lien du [cockpit privé](architecture-v1/avereo-app-projet/docs/preproduction-developpements.md#entrée-du-planning) après contrôle des droits. Les [paquets](architecture-v1/avereo-platform/docs/versionnage.md) identifient le menu et la version de la page ouverte. Les tests couvrent un cache antérieur et UNI hors connexion. Recette hébergée à réaliser.

## 2026-12-18 — Contrôle des environnements et promotion privée d’UNI

Les dix chaînes de livraison vérifient les approbations et la restriction à `main` en production. La [promotion d’UNI](docs/livraison-o2switch-ssh.md#promotion-privée-en-production) contrôle le reçu et l’empreinte du fichier installé en préproduction, avec sauvegarde et restauration séparées par site. Le lot global reste limité à la préproduction.

## 2026-12-17 — CONNECT et contrôle des dix paquets

La [CI des paquets](docs/livraison-o2switch-ssh.md#contrôle-des-dix-paquets-en-ci) construit les dix applications, dont UNI en version générique. Le filtre vérifie `src/Config.php` de CONNECT au chemin exact et compare son contenu au commit. Les tests couvrent les variantes de casse, les altérations et la séparation des fichiers privés.

## 2026-12-17 — Vérification du paquet Vision

La [chaîne de livraison](docs/livraison-o2switch-ssh.md#avereo-vision) vérifie le chargeur public de Vision contre le commit avant d’accepter le paquet. La CI Vision exécute désormais cette étape. Les tests couvrent les fichiers modifiés, absents, liés ou placés hors du chemin autorisé.

## 2026-12-17 — Livraison des dix applications

Le [lancement commun](docs/livraison-o2switch-ssh.md#livraison-avereo-global-préproduction) ajoute Vision et UNI. RGA est identifié dans le paquet Rapport. Le contrôle préalable de Recherche vérifie HTTPS. Les sauvegardes de Vision et le candidat confidentiel UNI restent sur le serveur. Les accès CONNECT et les installations ne changent pas à la fusion.

### 2026-12-18 — Contrôle de version d’UNI

La [livraison d’UNI](docs/livraison-o2switch-ssh.md#vérification-locale-et-sécurité-des-données) vérifie la balise de version directement dans le fichier privé. Une longue ligne JavaScript citant cette balise pouvait provoquer un refus malgré une version exacte. Le test reproduit ce cas avec des données fictives.

## 2026-12-11 — Thermo, Drone, Recherche et Projet rejoignent la chaîne de livraison

Préproduction puis production par SSH, comme CONNECT, Rapport, Coupe et Passeport Immo, et « Livraison AVEREO Global » les propose en préproduction. Les anciens workflows (clé du serveur non vérifiée, environnements sans relecteur) sont remplacés. [Réglages à faire avant la première livraison](docs/livraison-o2switch-ssh.md#thermo-drone-recherche-et-projet--première-livraison).

## 2026-11-09 — Texte du médaillon « Mon compte »

CONNECT permet de personnaliser le texte du médaillon partagé. [Réglage et compatibilité des modèles existants](architecture-v1/avereo-platform/docs/modele-affichage.md#administration-connect).

## 2026-11-07 — CI du module Développements privé

Alignement du candidat sur main en préservant la copie antérieure ; contrôles PHP et Node explicites, ordre de préparation du sas adapté au checkout neuf, source propre et SHA du paquet vérifiés. Aucun compte, donnée réelle, accord humain ou déploiement. [Workflow de référence](architecture-v1/avereo-app-projet/workflows/ci-developpements.md).


## 4 novembre 2026 — Applications indépendantes de la durée CONNECT

Candidat local : sélection d’applications en temporaire et respect de la période existante, contrôles des sessions concernés et socles documentaires du socle partagé/Coupe complétés. [Périmètre et qualification](architecture-v1/avereo-app-connect/docs/acces-temporaires-applications.md).

## 2026-11-04 — Finition des accès CONNECT

Clarification locale du passage d’un essai en permanent avant attribution d’une autre application. [Parcours, contrôles et réserves](architecture-v1/avereo-app-connect/docs/administration-comptes.md#passer-un-compte-en-permanent-et-ajouter-une-application).


## 2026-11-02 — Candidat RGA CONNECT/Rapport

Nouvelle carte, géocodage IGN, lecture indicative conservée séparément de Géorisques, double accès et restitutions. [Périmètre et qualification](architecture-v1/avereo-app-rapport/api/rga.md).

## 2026-10-30 Aide à la décision de Rapport

Lot Visite Globale reliant attentes, constats et actions à deux options comparables ; conservation JSON et restitution Word. Candidat `9a4f414` livré en préproduction après sauvegarde et restauration répétée ; deux copies de démonstration sauvées et rouvertes, quatre Word expert/client contrôlés. [Périmètre, critères et limites](architecture-v1/avereo-app-rapport/docs/aide-decision-demo.md). Les preuves et accords de l’ancienne version restent distincts ; aucune livraison de production.


# Changelog du dépôt AVEREO

## 2026-10-16 — Préparation de production après les PR #83 et #84

Les dossiers #85 et #86 sont ensuite fusionnés humainement le 16 octobre au
soir. Le complément de clôture est préparé sur `docs/closure-production-20261016`,
avec les prérequis de production maintenus. Drupal #23 est ensuite fusionnée
dans `main` à 20:34:34 UTC ; la reprise porte sur la qualification de production.

Fusions et attestations humaines relues. Le [dossier commun](outillage/acces-preproduction/preparation-production-rapport-passeport.md)
prépare la livraison exacte de Rapport, constate Passeport Immo déjà activé et son
cron réel réussi, puis identifie le blocage OAuth restant en production. Le correctif
Drupal et son préalable Core/Symfony sont désormais livrés sur l’identité de
préproduction, avec restauration privée, retour arrière et contrôles techniques
réussis. Le responsable confirme ensuite dans Chrome une nouvelle connexion et
l’accès à Rapport/Passeport ; la réserve d’accès est levée. La fusion humaine OAuth
#22 dans Gin #24 est constatée, ainsi que la livraison technique du site suivie
dans #25. Les fusions humaines #24/#25 sont ensuite constatées dans Core #23,
dont les quatre contrôles passent sans conflit avec `main`. La description de #23,
les suivis et le point de reprise sont réalignés pour clôture ; accords conditionnels
Drupal conservés, sans livraison ni nouvelle approbation de production.
Reçus, opérations,
contrôles de passage et suivi canonique alignés. Les décisions existantes et les
travaux Passeport Immo/Projet menés dans leur copie propre sont conservés.

## 2026-10-16 — Rapport et Passeport Immo en préproduction

Rapport est livré avec Expertise & Visite technique et Visite Globale. Passeport Immo conserve son candidat actuel, déjà installé. La [recette ciblée](outillage/acces-preproduction/livraison-rapport-passeport.md) documente sauvegardes restaurées en privé, contrôle des fichiers, parcours authentifiés et candidats exacts. La divergence avec un ancien relevé de droits CONNECT est résolue par confirmation humaine : le compte famille conserve Rapport et Passeport Immo en préproduction. Réserve levée dans la PR #84 et les suivis ; aucune habilitation ni production modifiée. Les observations antérieures et les validations de phase sont conservées.


## 2026-10-15 — Résolution des conflits de la PR #80

Intégration de `main` au commit `db7858ff110f5ceb954079532257d6619ca28e0c`
dans la branche de la PR #80. Le rapport Passeport Immo conserve ses observations
plus récentes et le journal conserve les entrées des deux branches. Les apports
CONNECT de la PR #79 restent intacts ; aucun fichier exécutable de Passeport Immo
ne change par rapport à la tête précédente de la PR. La résolution ne constitue
ni la fusion de la PR dans `main`, ni une nouvelle qualification hébergée.

## 2026-10-15 — Environnement de validation des PR

Le modèle de PR nomme la phase et l'environnement réellement soumis à validation :
local pour les phases 0 et 1, préproduction pour les phases 2 et 3. La livraison et
les contrôles après livraison de phase 3 concernent toujours la production.
La première case désigne l'environnement de validation. Pour la PR #80, la cible est la
préproduction privée de Passeport Immo, accessible depuis CONNECT. Les quatre
attestations humaines et le vérificateur strict restent conservés ; les essais
locaux ne constituent pas une validation de cette cible. Le contrôle lit les libellés
du modèle ; son implémentation et les workflows de déploiement restent inchangés.

## 2026-10-14 — Préparation CONNECT et activation

Ajout du [lot de préparation CONNECT](outillage/acces-preproduction/preparer-connect-activation.md),
du ZIP reproductible issu des blobs de main, du helper de sauvegarde privée et
de la restauration sur base de test distincte. Tests de refus, répétition MariaDB
et CI sans accès distant préparés. Le suivi et ses vues distinguent préparation,
sauvegarde réellement exécutée, migration et livraison après accord exact.
Vérification du candidat documentaire Passeport Immo et de ses prérequis,
sans installation ni création de compte, secret ou validation humaine.

## 2026-10-03
Ajout du socle documentaire racine manquant sous forme d’index et du chantier local
[Passeport Immo](architecture-v1/avereo-app-passeport-immo/changelog.md).
Les évolutions historiques des autres applications ne sont pas reconstruites ici.

Ajout du [socle transverse GitHub et cockpit](outillage/protocole-developpement/README.md),
des skills `dev` et `developpement-github-cockpit`, de leur installateur utilisateur
et des contrôles ciblés. Les applications et déploiements restent sous leurs lots propres.

## 2026-10-06

Reprise de la PR #76 : inventaire cPanel de onze préproductions, confirmation du
filtrage IP de CONNECT et préparation privée de son remplacement par Basic sur
HTTPS. Raccordement du lot au cockpit avec conservation du suivi initial, et
contrôles d’accès portables sur Windows. Pilote CONNECT appliqué après accord direct,
avec sauvegarde privée vérifiée, contrôle HTTPS 401/Basic et refus HTTP 403 sans
challenge. Accès avec le bon compte et recette métier en attente ; aucune modification
de production. Voir le [relevé](outillage/acces-preproduction/releve-heberge.md).

Après fusion de la PR #76, diagnostic en lecture seule de l’échec de connexion
sur le fournisseur d’identité de préproduction. Le suivi identifie une installation
Simple OAuth incomplète, avec deux bibliothèques PHP absentes ; la recette reste
bloquée avant le lancement des applications. Aucune réparation distante ni
modification des comptes ou secrets effectuée pendant ce diagnostic.

Réparation demandée puis appliquée au seul serveur d’identité : contrat Composer
exact conservé dans Git, ajout des bibliothèques manquantes, disposition et
empreinte du cœur Drupal préservées. Premier candidat restauré après échec de
chargement ; second candidat qualifié et recette technique réussie, avec écran
OAuth de connexion accessible. Huit tests locaux de réparation et 22 tests CI
réussis. Parcours avec le compte du responsable et lancement des applications
encore à recetter ; aucune livraison de production ni modification de compte.

Clarification des liens de revue de la PR #77 : accès de recette CONNECT,
fournisseur d’identité, tests locaux du correctif et cockpit de suivi distingués.
Une première correction de la case de test pointait vers la procédure de
validation ; elle est corrigée pour ouvrir directement CONNECT préproduction.
Le lien a été cliqué depuis la PR : destination CONNECT confirmée, protection
HTTPS 401 Basic contrôlée. Le navigateur intégré bloque sur l’authentification ;
le parcours avec le compte du responsable reste à recetter. Le suivi conserve
ce contrôle et sa limite. Les serveurs et validations humaines sont inchangés.

Après confirmation utilisateur du fonctionnement de l’accès, contrôle en lecture
seule de la version Rapport ouverte depuis CONNECT. La cible configurée est bien
Rapport préproduction, mais elle sert encore un ancien bundle sans Visite Globale.
Le catalogue à deux choix est déjà dans `main`, via la PR #61 fusionnée le
14 septembre. L’écart de livraison est enregistré dans le suivi et le relevé ;
aucun fichier hébergé, compte ou donnée modifié pendant ce diagnostic.

Qualification multi-applications demandée avant production : préparation locale
de huit candidats depuis la même référence intégrée, sept builds réussis, suites
métier existantes et test transversal du véritable émetteur CONNECT vers six sas.
Ajout des contrôles d’intégrité et d’exclusion des fichiers privés dans les archives.
Observations HTTP anonymes enregistrées ; version ancienne Rapport, PR Coupe #54
ouverte, adresse Recherche non résolue et Passeport Immo fermé explicités.
La première lecture cPanel était interrompue ; la reprise complète maintenant
l’inventaire des huit applications. Les cinq bundles hébergés et sept fichiers
CONNECT diffèrent des candidats. Sept sauvegardes/restaurations privées des
fichiers passent, avec source active inchangée ; aucune base n’est sauvegardée
par ce reçu. CONNECT manque les colonnes de la migration d’activation, Recherche
n’a pas de cible/configuration/catalogue, Passeport n’a que sa fermeture.
Un lot exact de cinq cibles existantes est préparé avec règles d’accès et plan de
recette/retour arrière ; aucun candidat applicatif installé ni production modifiée.

Clôture de session demandée par le responsable : [point de reprise](outillage/acces-preproduction/point-session.md)
enregistré, avec les sources, archives privées à conserver, limites des sauvegardes
et ordre de reprise. L'accord sur le lot exact de cinq applications reste en attente ;
aucun déploiement ni validation de phase ajouté par cette clôture.

## 2026-10-09

Reprise demandée avec session cPanel et revue dans Claude. État GitHub actualisé,
archives originales vérifiées et huit cibles réexaminées en lecture seule ; les
sept sauvegardes et copies privées de fichiers/modes correspondent toujours aux
racines actives. Les configurations dédiées et les prérequis SQL sont inchangés.

Correction de la préparation du lot de cinq applications : règle OAuth de Coupe
conservée, fichiers identiques après normalisation LF laissés en place, opérations
de création/remplacement et retour arrière explicites, modes d'origine conservés.
Six tests du préparateur passent ; suite locale : 33 tests, dont six Apache sautés
sur ce poste. Le plan corrigé possède une nouvelle empreinte et reste en attente
d'accord de préproduction. Le [point de session](outillage/acces-preproduction/point-session.md)
et le suivi canonique portent les preuves datées ; aucune application remplacée,
aucune base migrée et aucune production modifiée.

## 6 novembre 2026 — Mon espace partagé

Candidat de présentation commune et règle transversale, raccordés aux applications existantes. [Qualification](architecture-v1/avereo-platform/docs/qualification-mon-espace.md). Aucun déploiement réalisé par ce lot.

## 2026-11-08 — Candidat d’affichage commun

Le bandeau et le menu Mon compte utilisent le même modèle dans les applications et RGA. L’administration CONNECT prépare le réglage commun. [Guide](architecture-v1/avereo-platform/docs/modele-affichage.md).

## 2026-11-09 — Candidat de navigation et recherche

Le bandeau commun couvre le portail CONNECT et les applications. Rapport permet de rechercher les dossiers accessibles et de confirmer l’ouverture en tête de liste. [Suivi](architecture-v1/avereo-platform/data/suivi-navigation-rapports.json).
