---
project: avereo-app-passeport-immo
document_type: changelog
title: Changelog Passeport Immo
status: active
version: git
created: 2026-10-03
updated: 2026-12-10
owner: jpdandin
tags: [passeport-immo, local]
---

## 2026-12-10 — Identité de société après immatriculation (2.0.1)

L’estimation de travaux PDF porte le SIREN 132 975 160, le SIRET du siège et le RCS de Toulouse ; la mention « Société en cours de formation » est retirée. Aucun écran, calcul ni stockage modifié ; aucune livraison.

## 2026-12-08 — Réception privée depuis Rapport

Nouveau dialogue de réception sans téléchargement ZIP imposé, vérification des comptes et fichiers, dépôt confirmé puis ouverture de la revue exacte. Réutilisation des API et du circuit Word existants. [Preuves et limites](docs/liaison-directe-rapport.md#candidat-local-20261208).


## 2026-12-08 — raccordement à la chaîne de livraison SSH (préparé)

Passeport Immo rejoint la [livraison commune par SSH](../../docs/livraison-o2switch-ssh.md) : paquet issu du candidat contrôlé, scripts de migration hors racine web, `.user.ini` livré et comparé, environnement GitHub protégé exigé. Aucune ligne de l’application n’est modifiée. Aucun merge, aucune livraison.

## 2026-11-26 — correction locale de l’import des 27 fichiers

Lots dimensionnés d’après la limite du PHP web, repli à 20 et affichage cohérent. Reprise à partir des lots confirmés et dédoublonnage conservés ; pas de transformation des fichiers ni de changement des validations Word/PDF. Qualification locale réussie ; aucune installation de ce candidat. [Audit](docs/source-audit-import-lots.md). [Liaison directe préparée](docs/liaison-directe-rapport.md), sans code de transfert ajouté.

## 2026-11-25 — Circuit Word puis PDF final

Suppression de l’exigence de PDF à la demande de revue ; téléchargement privé et décision sur les Word. Ajout du dépôt PDF après validation Word, du contrôle de rendu et des versions PDF privées conservées. Publication client séparée et sauvegarde de toutes les mises en page. Les états du premier candidat ci-dessous restent historiques. [Source fonctionnelle et critères](../avereo-app-rapport/workflows/relecture-validation-pdf.md).


## Relecture experte et publication PDF — candidat local

Ajout de la préparation des demandes dans Rapport, de leur import privé dans Passeport, de la relecture des deux PDF, du refus motivé, de la validation et du retrait de demande. Publication séparée du PDF client validé, historique et sources privées conservés ; migration additive et sauvegarde adaptées. Paquets historiques préservés. Aucun merge ou déploiement de ce complément. [Contrat et procédure](../avereo-app-rapport/workflows/relecture-validation-pdf.md).


## 24 novembre — Bibliothèque livrée en préproduction

Livraison privée de la PR191 : navigation du bien et bibliothèque avec aperçu, import guidé et actions regroupées. Sauvegarde/restauration et retour arrière vérifiés sur copie, 212 assertions HTTPS et contrôle navigateur. Biens, documents, partages, API, accès, configuration et production conservés. [Reçu et limites](docs/preproduction-ux-ui.md).


## 24 novembre — Candidat UX/UI local

Navigation du bien, liste documentaire avec aperçu, actions secondaires repliables, import guidé et reprise des lots non confirmés, palette AVEREO, focus sur petit écran et conservation des filtres au rafraîchissement du dossier partagé. [Qualification](docs/ux-ui-bibliotheque.md). Aucun déploiement.


## 2026-11-22 — PR178 livrée en préproduction

PR178 fusionnée et installée en préproduction, source `15f537a05b06a0ba589885b0945109c978afbc24`. Le plafond JSON est appliqué à **100 000 000 octets (100 Mo)** dans Rapport et Passeport, sans réduire les médias ni changer les 524 288 000 octets autorisés par paquet. Sauvegardes et restauration temporaire réussies ; 32 dossiers Rapport et leurs propriétaires, quatre tables Passeport et 30 fichiers privés exacts après livraison. [Reçu de conservation](<C:/Users/examg/OneDrive/Documents/AVEREO_2/preprod-acces-local/outillage/acces-preproduction/archives/rapport-volume-sans-perte-20261120/preproduction-20261122/final-verification.json>).

Configuration privée Passeport préservée ; droits, règles d’accès et données existantes conservés. [Vérifications et limites](../avereo-app-rapport/docs/volume-sans-perte.md#préproduction).

## 2026-11-21 — Préparation locale des volumes Rapport

Complément PR178 : import par navigateur du paquet avec Word client réel, copie privée retrouvée dans une session neuve et réimportée dans Rapport, source et propriétaires conservés. Word finalisé exactement égal au paquet ; sauvegarde/restauration du paquet réel réussie. Rendu PDF indépendant relu, réserve Microsoft Word explicite. Aucun déploiement ni changement applicatif supplémentaire. [Qualification](../avereo-app-rapport/docs/volume-sans-perte.md#reprise-du-21-novembre-et-parcours-réel-dans-le-navigateur-local).

JSON privé à 100 Mo, contrôle préalable de mémoire et de taille réouverte, libellés Mo/Mio cohérents. Les plafonds documentaires restent identiques en octets. Tests PHP/HTTP sur le gros paquet, nouvelle session, sauvegarde/restauration, partage et révocation réussis. [Annexe de parité et limites](docs/source-audit-volumes.md). Aucun déploiement.


## 2026-11-19 — Publications Rapport en préproduction

Import propriétaire confirmé, copie complète privée et restitution client Word attachée au bien. Versions idempotentes vérifiées, téléchargement privé avec empreinte et sauvegarde des paquets. Livraison et recette native fictive réussies après sauvegarde/restauration ; copie récupérée dans une nouvelle session et réouverte dans Rapport comme dossier indépendant. 26 documents historiques conservés, droits ALTER temporaires et accès fictifs rétablis. Revue humaine PR173 attendue ; production inchangée.
# Changelog Passeport Immo

## 2026-11-13 — Partage nominatif livré en préproduction privée

Diagnostic confirmé : le partage historique envoyait seulement l’URL du site. Parcours nominatif et routes de consultation installés, huit tests d’interface ajoutés, 140 assertions HTTP/API en CI et 210 assertions HTTPS sur le site ; 26 documents préservés. Projection CONNECT privée renouvelée chaque minute ; schéma de sauvegarde préproduction réaligné. Confirmation du nouvel accès et activation du destinataire encore en attente, aucun partage réel ouvert à ce stade. [Périmètre et recette](docs/partage-documents.md).


## 2026-11-13 — Corbeille et classement livrés en préproduction

Après fusion PR153 et accord explicite, même paquet CI installé : six écritures, deux colonnes additives via administration existante, aucune extension des droits SQL. Sauvegarde et restauration temporaire avant/après, 28 documents et leurs téléchargements exacts conservés, 247 assertions HTTPS, dossiers/commandes de l’écran SCI vérifiés. Trente-deux tests Python réussissent. [Livraison et recette humaine](docs/preproduction-organisation.md) ; aucune production modifiée.

## 2026-11-12 — Imports à 500 Mo livrés en préproduction

Après fusion des PR145/146 et demande explicite, installation du même paquet CI : six écritures, dix-huit chemins vérifiés, récupération de quatre tables et treize documents, retour arrière testé sur copie. Réception HTTPS réelle de 173 et 500 Mo, refus de 501 Mo, 106 contrôles de préservation et écran SCI à 500 Mo vérifiés. [Reçu et recette humaine](docs/preproduction-import-volumineux.md). Aucun document fictif ajouté aux biens, aucune production modifiée.

## 2026-11-12 — Imports volumineux en préparation locale

Nouveau candidat à 500 Mo, enveloppe PHP de 512 Mo, répartition automatique des
grandes sélections et progression par lot. Contrôle préalable, résultats confirmés
après erreur et décomptes serveur corrigés. Rapport de 173 Mo et quatorze archives
de 203 Mo ajoutés à la recette. [Limites et état](docs/import-volumineux.md) ;
aucune installation du correctif n’est déduite de la livraison PR144.

## 2026-11-12 — Fichiers compressés en revue locale

Ajout ZIP/7z/RAR/TAR/GZ/TGZ dans les validations et le sélecteur, consultation adaptée et téléchargement de l’original. Tests de conservation, faux conteneurs, doublons, limites, affichage et API/backup étendus avec données fictives. État des lieux et suivi du lot ajoutés sans réécrire les documents approuvés. [Recette](docs/documents-compresses.md) ; aucune installation hébergée de ce nouveau candidat.

La PR144 est ensuite fusionnée et son paquet est livré en préproduction privée après accord explicite et récupération fraîche. Sept écritures, dix-huit chemins contrôlés, 106 assertions HTTPS et treize documents privés inchangés ; dossier SCI et PDF vérifiés dans le navigateur. Revue humaine et premier ajout hébergé restent à valider. [Livraison et réserves](docs/preproduction-archives.md). Aucune production modifiée.

Après retour d’utilisation, les boutons d’import restent visibles avant l’association du client, avec l’étape nécessaire pour les activer. L’écran explique l’enregistrement automatique des fichiers et distingue le navigateur du serveur privé. Le client reste obligatoire ; les erreurs d’association n’activent pas l’import. Guide et tests de parcours complétés.

## 2026-10-16 — Accord OAuth et précontrôle du fournisseur

Accord reçu pour les trois routes, intégrées dans la PR Drupal nº21 ; 66 contrôles
locaux et CI réussis. Audit du fournisseur hébergé en échec sur six alertes / quatre
composants ; mises à jour distinctes à autoriser. Aucune installation OAuth ni
nouvelle recette Passeport Immo ; candidat, données et validations conservés.

## 2026-10-16 — Activation privée et sauvegarde de production vérifiées

Activation exécutée par le responsable pour dandin ; autres comptes actuels refusés,
stockage et sas actifs. Premier vrai cron de sauvegarde réussi sur quatre tables
et neuf fichiers, entrée temporaire retirée et autres tâches conservées. Recette
applicative de 57 contrôles HTTPS réussie, deux sessions et neuf téléchargements
exacts par session, données inchangées. Recette navigateur bloquée par OAuth/503
côté site AVEREO en maintenance. Correctif limité à trois routes préparé et testé
isolément avec 27 assertions ; accord d’extension demandé, sans changement Drupal.

## 2026-10-16 — Candidat fermé installé et dossier SCI repris

Reprise réelle du seul bien/client SCI, six documents actifs et trois archivés,
avec stabilité de source, import, rejeu sans doublon et sauvegarde restaurée sur
quatre tables temporaires et neuf fichiers privés séparés. Candidat de seize
fichiers posé fermé après qualification de récupération et retour arrière hébergés.
Raccordement final préparé et répété isolément, sans activation réelle. Script,
procédure, reçu, suivi et documents structurants actualisés ; D06 et les preuves
figées préservés. Sauvegarde planifiée et recette de production restent à terminer.

## 2026-10-16 — Réserve sur les accès de préproduction levée

Le responsable confirme le maintien de Rapport et Passeport Immo pour le compte
famille en préproduction. Le [complément de contrôle](docs/controle-candidat-preproduction.md)
et le cockpit clôturent cette seule réserve ; les droits, D06, ses quinze documents
approuvés et les autres prérequis de production restent conservés.

## 2026-10-16 — Initialisation privée et réduction des droits vérifiées

Après exécution humaine avec saisie masquée, quatre tables vides, configuration 0600
et dossiers 0700 vérifiés. CREATE et REFERENCES retirés ; cinq droits utiles relus
dans SQL et opérations vérifiées en table temporaire. Stockage désactivé et site fermé,
sans candidat, changement CONNECT ou transfert SCI. Reçu d’exécution, suivi et
documents structurants actualisés ; réserve parallèle de préproduction conservée
à cette étape, puis levée par la confirmation humaine consignée ci-dessus.

## 2026-10-16 — Ressources de production créées et fermées

Dossier dédié créé vide et fermé avant enregistrement du sous-domaine ; base dédiée
créée sans utilisateur applicatif ni schéma. Certificat DNS-01 installé et HTTPS
contrôlé avec vérification stricte : 403 anonyme. Compte destinataire confirmé par
le responsable, inventaire SCI relu et neuf fichiers vérifiés ; préconditions du
delta CONNECT inchangées. Reçu, suivi et procédures actualisés. Initialisation,
récupération, reprise et raccordement restent à effectuer ; aucun document client,
compte/droit CONNECT ou candidat applicatif modifié. CI nº83 réussie et ZIP public
identique au candidat autorisé.

Le responsable crée ensuite le compte SQL dédié et autorise les sept droits bootstrap
sur cette seule base ; enregistrement cPanel vérifié. Les cinq sources privées de
sauvegarde/reprise sont déposées avec contrôle d’empreintes, sans donnée ni exécution.
UAPI est indisponible dans le terminal rouvert ; la configuration privée passe par
une initialisation humaine avec saisie masquée, puis réduction aux droits utiles.
Le schéma, la configuration et la clé de sas ne sont pas encore créés.

## 2026-10-16 — Plan CIL et reprise ciblée de production

Plan proposé de quatorze actions et douze scénarios de recette, source Markdown
et Word de dix pages généré puis contrôlé visuellement. Le périmètre CIL futur
reste distinct du candidat actuel. Reprise privée d’un bien/client/documents,
avec correspondance explicite des propriétaires, simulation et rejeu sans doublon,
qualifiée par 35 assertions MariaDB. Les 30 assertions API/stockage, 22 de sauvegarde
et 19 tests Python passent. Aucun transfert réel ni déploiement ; D06 et les
21 références de preuves approuvées sont conservés.

## 2026-10-16 — Comparatif CIL et conditions d’utilisation pour AVEREO

Étude du guide propriétaire de huit pages, du modèle officiel distinct et des
textes/sources institutionnelles : réutilisation commerciale, attribution, limites
des marques et services tiers. Comparatif avec le code documentaire, l’export de
devis et les reçus de stockage ; écarts et évolution CIL proposés, sans changement
du runtime, des pièces client, du candidat ou des décisions de phase.

## 2026-10-16 — Validation D06 récupérée et suite de la PR nº82 préparée

Préproduction approuvée dans le cockpit : six livrables et huit critères, dont la
sauvegarde nocturne. L'accord de production explicite du commentaire D06 est repris
dans le suivi sans nouvelle décision humaine. Phase 3 en préparation, PR nº82 fusionnée,
policy stricte et CI vérifiées, candidat de fusion identique, lots privés relus.
Inventaire cPanel actualisé : domaine et base de production encore absents.
Dossier, reçu, point de reprise et vues alignés ; quinze preuves approuvées conservées.
Les prérequis de cible, reprise SCI et récupération restent ouverts ; aucune livraison.

## 2026-10-16 — Reprise et première échéance nocturne observée

Cockpit et prototype local relancés. Lecture cPanel de la sauvegarde automatique
terminée à 03 h 20 min 02 s Europe/Paris : quatre tables, neuf documents et deux
copies conservées. Statut, pointeur, marqueur de fin et journal concordants ;
contrôles de fichiers et récupération temporaire déclarés réussis par le travailleur.
Reçu, suivi, point de reprise, procédure, roadmap et vues dérivées actualisés.
Critère 07 et phase 2 laissés à la validation humaine ; aucune modification hébergée.

## 2026-10-15 — Données initiales de production choisies

Le responsable choisit la reprise du dossier SCI de préproduction. Le suivi
canonique enregistre cette sélection et le dossier de production décrit la
préparation : inventaire à actualiser, propriétaire CONNECT à qualifier,
documents actifs et archivés, intégrité, absence de doublons et récupération.
Point de reprise, exigences, roadmap et tableaux dérivés alignés. Ce choix
n'autorise ni transfert, ni déploiement, ni changement de phase.

## 2026-10-15 — Qualification de production après fusion de la PR nº81

Fusion et CI vérifiées ; DNS et inventaire cPanel lus sans modification hébergée.
Domaine, dossier et raccordement Passeport Immo absents en production. Archive fermée
et delta CONNECT préparés contre les deux fichiers réellement observés. L'outillage
privé de sauvegarde accepte la production, isole ses chemins et son bloc cron, tout
en conservant les tâches existantes. Neuf cas supplémentaires portent la recette
sauvegarde à 22 assertions, toutes réussies avec les 30 contrôles API/stockage.
Dossier, exigences, point de reprise et suivi actualisés. Aucun déploiement,
changement de droits, transfert de données ni validation de phase effectué.

## 2026-10-15 — Adresse de production confirmée

Le responsable retient `https://passeport-immo.avereo.fr`. Suivi canonique, dossier
de production, point de reprise et tableaux actualisés. Ce choix d'adresse laisse
la qualification technique et l'accord de déploiement à traiter séparément.

## 2026-10-15 — Préparation de production après fusion de la PR nº80

Fusion et CI de `main` observées ; archive publique identique au candidat de
préproduction, seize fichiers relus et lot privé de sauvegarde vérifié. Dossier
de production ajouté, suivi et point de reprise actualisés, ancienne référence
circulaire au numéro de phase corrigée dans les critères non approuvés de phase 3.
Les quatre phases, décisions et neuf documents approuvés sont conservés.
Le tableau dérivé signale la revue de phase attendue même lorsqu'aucune demande
distincte n'a encore été créée dans la liste des décisions.
Cible, récupération et accords de production restent à qualifier. L'échec distinct
du workflow prototype GitHub Pages est consigné sans modification de son paramétrage.

## 2026-10-15 — Recette humaine et revue PR nº80 préparées

Guide de recette, fichier d'essai sans donnée client, six livrables décrits et
huit critères observables dans le cockpit. La Préproduction passe en revue
technique « À valider », en cohérence avec l'installation déjà autorisée et
réalisée ; aucune approbation, autorisation de production ou case humaine ajoutée.
Les preuves approuvées des phases précédentes restent inchangées.

## 2026-10-15 — Sauvegarde automatique installée et exécutée

Travailleur CLI quotidien, conservation de trente copies complètes réussies, verrou, diagnostic
privé et protection du dernier succès. Treize contrôles de rotation/échec/récupération
sont intégrés à la recette MariaDB et à la CI. Tâche privée installée, premier
succès cron constaté le 15 octobre à 13:34 UTC : quatre tables, neuf documents,
empreintes et restitution temporaire vérifiées. Les autres tâches sont conservées
et l’entrée de qualification est retirée ; rythme définitif 03 h 20 Europe/Paris.
Les seize fichiers publics de l’application restent identiques.

## 2026-10-15 — Stockage serveur installé et cas SCI migré

API PHP et schéma MySQL dédiés, fichiers privés, identité CONNECT conservée,
anti-CSRF, accès par propriétaire, imports atomiques et contrôle de révision.
Le mode hébergé charge l’API et affiche les erreurs ; le mode local est conservé.
Sauvegarde et restauration temporaire des lignes ajoutées ; recette MariaDB isolée.
Seize fichiers publics relus, neuf documents migrés, 34 assertions HTTPS avec deux
sessions indépendantes. Import dédoublonné, métadonnées, PDF deux pages, téléchargement
exact et rechargement vérifiés dans l’interface. Répertoire API corrigé en 0755 ;
fichiers et répertoire documentaires privés restent en 0600/0700. Quatre tables
et neuf fichiers sauvegardés, retour des lignes et empreintes vérifiés.
Voir [le lot serveur](docs/stockage-serveur.md) ; aucune production ou fusion.

## 2026-10-15 — Correction hébergée et import du dossier de recette

Le sas protège aussi les assets, la porte Basic redondante de Passeport Immo est
retirée ; CONNECT conserve sa porte et ses droits. Une page 403 héritée est
reproduite sous Apache puis remplacée par le refus standard. Douze fichiers
installés vérifiés, neuf contrôles CI réussis et douze contrôles HTTPS conformes.
Le ticket du compte autorisé ouvre l'application sans nouvelle saisie dans le
navigateur intégré ; styles, scripts, worker PDF et deux pages des coupes chargés.
Le bien de la SCI est importé dans ce navigateur, six actifs et trois archives,
persistance et neuf restitutions identiques aux sources vérifiées. Stockage non
partagé avec Chrome, bouton interne de démonstration conservé ; disparition de
la troisième fenêtre ensuite confirmée dans Chrome par le responsable.
Aucun merge ni livraison de production.

## 2026-10-15 — Correction locale du lancement sans troisième identification

Retour humain : Passeport Immo s'ouvre depuis CONNECT, mais la porte Basic de
son sous-domaine redemande le compte visiteur. L'entrée PHP et le routage Apache
protègent désormais aussi les assets par cookie signé. Lecture anonyme, cookie
altéré, fichiers interdits et accès aux internes sont refusés ; 67 assertions
HTTP locales réussies. Aucun changement du sas commun, des droits ou du frontend.
Réinstallation privée préparée, recette hébergée et import du dossier encore ouverts.

## 2026-10-15 — Installation privée et sauvegarde du cas reçue

Installation des douze fichiers applicatifs et du delta CONNECT compatible de
deux fichiers, après récupération des fichiers et restauration ciblée des données
de catalogue/droits. Paramètres privés et clé dédiée sur serveur ; habilitation
du compte choisi, refus des deux autres comptes existants et autres droits conservés.
Protection visiteur maintenue en configuration d'environnement ; correction des
deux sous-dossiers publics en 0755 après détection des refus 403 dus au masque privé.
Six contrôles HTTPS anonymes reçoivent ensuite 401 Basic ; tickets réels de
l'émetteur installés, refus et rejeu contrôlés sur le serveur. Copie privée du cas
reçue ; recette navigateur et import effectif du bien restent à terminer.

## 2026-10-15 — Transfert préparé et diagnostic d'accès

Après demande d'installation privée, export local du dossier de recette : six
documents actifs, trois archivés et métadonnées conservés hors Git. Archive et
manifeste vérifiés par tailles, SHA-256, octets et CRC. Le transfert vers la
préproduction reste non réalisé. Diagnostic d'accès : TLS valide, porte visiteur
Basic active et échec d'identification dans le navigateur intégré avant CONNECT.
Reconnexion cPanel et identification du compte habituel nécessaires ; aucun
nouveau droit ni secret créé. Application et cockpit locaux relancés.

## 2026-10-15 — Contrôle hébergé et delta compatible

Catalogue et configuration CONNECT contrôlés en lecture seule ; cible Passeport
Immo déclarée et fermée, raccordement absent. Reçu structuré sans secrets et
relecture de la sauvegarde/restauration existante du fichier de fermeture, puis
nouvelle sauvegarde et restauration hébergées en dossier privé : arbre Passeport
Immo, deux fichiers CONNECT et configuration privée, permissions et actifs vérifiés.
Les secrets restent sur le serveur ; aucune base n'est incluse.
Préparateur du delta étendu pour ne modifier que trois lignes sur le runtime
historique exact, avec refus d'une empreinte ou d'un contexte différent.
19 tests Python, 32 tests du backend historique et 15 assertions du sas réussis.
Aucune installation ni création de droits ou de secrets hébergés.

## 2026-10-14 — Sas CONNECT et préparation privée

Sas commun copié au build ; entrypoint PHP, contrôle du HTML/routes et déconnexion.
Configuration CONNECT étendue à Passeport Immo, sans droits automatiques.
Contrat d'inventaire public commun aux deux packagers ; fichiers privés et sas
incomplet refusés, ZIP initialement fermé avec politique runtime identifiée.
Tests de contrat et recette Apache isolée, procédure de catalogue/installation
et socle CONNECT documentés. Aucune installation hébergée effectuée.

## 2026-10-14 — Documents et cas de coupes

Gestion locale de documents associés au client et au bien, lecteur PDF intégré,
classement, recherche, téléchargement et archives. Comparatif sourcé des
exigences ExamIn ; suivi regroupé en quatre phases avec conservation des
validations et preuves historiques. Deux scènes CAO avant/après préparées dans
Coupe, SVG natifs exportés, PDF comparatif de deux pages intégré au cas local.
Les données du cas restent privées ; le code de Coupe est inchangé. Les dix
pages inversées de deux PDF source sont corrigées et le DPE remis dans l’ordre,
avec originaux conservés. Le nouveau candidat reste soumis à recette humaine.

Complément des coupes : zones thermiques natives, interfaces et support bas
renseignés depuis les sources historiques et les précisions du responsable.
PDF comparatif enrichi avec légende et réserves, projets modifiables et archives
conservés ; le pas de 5 cm du tableau de repérage est signalé et les cotes CAO
lues sur les plans sont préservées.

Reprise du suivi après arrêt du serveur : fusion de la PR nº78 constatée et
publication actualisée. Sur clarification du responsable, le lot documents/coupes
est remis à revue avec cinq livrables et trois critères ; CONNECT et ses preuves
attendues restent un prérequis non livré de Préproduction. Historique et accords
existants conservés, aucune approbation de phase ajoutée.

## 2026-10-03
Socle documentaire et suivi initialisés ; audit des sources et matrice de 40 fonctions.
Reprise locale autorisée en conversation : renommage et clés distinctes, bibliothèques
npm/Tailwind, extraction des calculs. Lanceur local, modèle Docker et fixtures fictives.
Dix tests, construction Vite, contrôle de parité et configuration Compose réussis.
Parcours navigateur et PDF inspectés ; page blanche finale consignée pour décision.
Recette humaine préparée, statuts et validations formels préservés.

## Suite du 2026-10-03 — GitHub/cockpit et PDF
Raccordement du protocole commun au suivi, projection des trois étapes et contrôleur
de passage installé. Packaging vérifié et workflow CI Passeport Immo ajouté.
Correction autorisée de la page blanche finale ; régression reproduite avant correctif,
quatorze tests réussis après correctif. Même export fictif téléchargé : une page A4,
contenu complet inspecté. Préproduction et production restent à qualifier.

Fusion PR nº71 vérifiée après confirmation du responsable ; checklist GitHub humaine
observée. Préproduction dédiée o2switch choisie, informations de cible encore TBD.
Complément de pilotage préparé séparément après fusion, sans nouveau changement métier.

Enveloppe du contrôleur corrigée pour produire du JSON UTF-8 lors des appels
successifs sous Windows. Les trois contrôles de passage sont exécutés et consignés ;
leurs refus correspondent aux cibles, accords et preuves de récupération manquants.

PR nº72 rebasée sans conflit après fusion du protocole commun nº73. Contenu des deux
commits de suivi préservé ; documentation et paramètre local raccordés à la source
commune. Le candidat nº71, les statuts formels et les accords humains sont conservés.

Après signalement du responsable, champ de revues complémentaires corrigé selon
le contrat réel du cockpit : PR nº72 fusionnée visible en phase 0, fiche d'itération
proposée dès cette phase et état réel de préparation de préproduction explicite.
Contrôle automatique de raccordement ajouté ; aucun accord de phase déduit du merge.

Préparation privée après fusion nº72 : archive vérifiée du même candidat avec
fermeture initiale, restauration sur fichiers locaux et six tests d'intégrité/version/
chemins, exécutés par la CI Passeport Immo. Cible et accès distants restent non qualifiés.

Reprise explicitement demandée dans le nouveau chat AVEREO_2 : clone et changements
conservés, disponibilité locale contrôlée, tests de préparation et parité réussis.
Le suivi garde la clôture antérieure et affiche la reprise ; la publication du lot
est tracée séparément du candidat métier et des décisions humaines.

Préférence d'hébergement retenue par le responsable : sous-domaine de test proposé
et lune gratuite si disponible. Choix enregistré dans le suivi ; l'accès o2switch
reste sur l'écran de connexion, sans création ni installation distante.

Après correction de l'URL et connexion du responsable : session cPanel vérifiée,
cinq lunes gratuites libres constatées et formulaire d'activation préparé. La saisie
et la validation du nouveau mot de passe sont laissées au responsable ; aucun
compte, sous-domaine ou déploiement déclaré comme créé.

Diagnostic du navigateur : affichage Mon Univers Web bloqué à 817 pixels, utilisable
à 1280 pixels ; Chrome non exposé aux outils. Lune préparée constatée active, accès
à son cPanel vérifié. Restriction des sous-domaines entre comptes confirmée chez
o2switch ; le responsable conserve l'adresse demandée sur le compte parent, avec
un dossier dédié protégé. Suivi et vues actualisés ; reconnexion cPanel requise avant
création du dossier et du sous-domaine.

Après reconnexion du responsable : sous-domaine demandé et dossier dédié hors
`public_html` créés dans le compte parent. Modèle `.htaccess` fermé enregistré puis
relu ; certificat gratuit simulé puis installé par validation DNS. Adresse HTTPS
contrôlée dans le navigateur et avec le contexte SSL par défaut de Python : accès
refusé 403, en-tête d'interdiction d'indexation présent. L'application n'est pas
installée ; accès privé de test et récupération restent à qualifier. Observations,
documentation et vues actualisées, candidat et décisions humaines conservés.

## Clôture du 2026-10-03 — Cockpit et preuves

Conservation des vues approuvées lors de la génération, avec quatre tests de
protection supplémentaires exécutés par la CI. Le moteur Projet de cette copie
actualise les PR, conserve la revue en cours et permet un passage forcé motivé.
Le responsable a validé les phases 0 et 1 et démarré la phase 2 dans le cockpit.
Ces événements restent dans le suivi canonique ; aucune installation applicative
distante. Nouveau lot cockpit conservé localement, non publié à la clôture.

## 2026-10-14 — Documents par client et bien

Module documentaire local : client, import multiple/dossier, Blob persistants,
titres/catégories, lecteur PDF/image, téléchargement, recherche et archive réversible.
Contrôles de volume, de doublons et de séparation des biens. Douze nouveaux tests
portent le frontend à 26 tests ; chiffrage et export conservés par le contrôle a/b/c/d/e.
Comparatif des sources ExamIn et regroupement du cockpit en quatre phases avec
conservation de l’instantané, des décisions et preuves historiques.

## 2026-10-14 — Vérification des prérequis de préproduction

Archive du candidat documentaire contrôlée et préparation fermée créée séparément ;
option de destination de préparation ajoutée. Rapport et preuves du suivi actualisés,
avec prérequis CONNECT et limites d’origine navigateur explicites. Les décisions
humaines et assets sont conservés ; aucune installation hébergée.

## 2026-11-04 — Révocation CONNECT

Candidat local de vérification de la politique d’accès sur les tickets et sessions Passeport Immo. [Intégration et configuration](docs/02-integration-connect.md#cycle-de-vie-connect--candidat-local).

## 6 novembre 2026 — Mon espace commun

Candidat local : Le menu regroupe Mes biens, l’administration métier conditionnée au rôle et la déconnexion native. Le stockage serveur ou local conserve son mode existant. [Suivi du lot](../avereo-platform/data/suivi-fonctions-communes.json).

Le script commun passe par le contrôleur d’accès protégé. La recette Apache isolée
vérifie son type JavaScript, son contenu et les refus sans session ou sous fermeture.

## 2026-11-06 — Projets et préférences propres

Mes projets reprend la liste native des biens. Les préférences de ce navigateur règlent le tri par adresse et l’affichage de la composition ; les biens et documents conservent leur stockage existant. Mon compte et Mes applications ouvrent CONNECT. Candidat local PR #121 ; installation hébergée distincte.

## 2026-11-06 — Présentation AVEREO des livrables, locale

Nom et logo raccordés à la source commune ; contenus métier et stockages conservés.
Informations légales et configuration par organisation encore à compléter.
[Qualification et limites](../avereo-platform/docs/identite-livrables.md). Aucun déploiement de ce candidat.

## 2026-11-07 — Informations provisoires AVEREO

Le livrable ajoute sous le logo l’identité de société en formation fournie par le
responsable. Les futurs champs d’immatriculation vides restent omis ; identité
fixe commune, sans réglage libre pour les membres. [Source, portée et contrôles](../avereo-platform/docs/identite-livrables.md).
Préparation locale, non déployée.

## 7 novembre 2026 — Missions depuis le dossier

Le candidat local raccorde le dossier au module commun. [Adaptation et preuves](docs/source-audit-identite-livrables.md).
