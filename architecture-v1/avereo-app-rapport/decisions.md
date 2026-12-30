---
project: avereo-app-rapport
document_type: decisions
title: Decisions structurantes de Rapport AVEREO
status: active
version: git
created: 2026-09-10
updated: 2026-12-28
owner: jpdandin
tags:
  - rapport
  - decisions
  - architecture
---

## 28 décembre — Conservation du visuel du Club

Le dépôt est public et le kit graphique reste privé. Conserver le PNG approuvé séparément sur chaque site et vérifier son empreinte avant de le servir. Ce choix permet de livrer le même paquet avec ou sans le visuel. Un changement de fichier nécessite une nouvelle vérification du visuel et de son empreinte.

## 17 décembre — Rapport Light depuis CONNECT

Pour réutiliser le générateur en séparant ses droits, construire deux entrées dans le même paquet. Écarter le sélecteur de simulation de la livraison. Conserver l’activation du panneau bâtiment Full indépendante de la recette Light.

## 16 décembre — Mode Light dans Rapport

Light est un mode de consultation. Ajouter un type de rapport déclencherait le cycle de création d’un dossier. Le choix du mode intervient donc avant l’éditeur. Pour [l’essai local](docs/essai-rapport-light.md), le droit applicatif `rapport-light` ouvre la consultation dans le même générateur. L’accès aux dossiers et le métier ne suffisent jamais à ouvrir Light. Un lancement Light dispose de son propre ticket, même si le compte détient aussi Rapport.

### Géorisques dans Rapport Light

Dans [l’essai local](docs/essai-rapport-light.md), la synthèse de Full peut associer une adresse voisine au point demandé. Afficher séparément le zonage RGA au repère pour rendre cet écart visible. Pour visualiser les limites pendant le déplacement, retenir en local la couche de Full sans déduire de niveau de sa couleur. La carte territoriale autonome conserve ses accès propres.

## 12 décembre — Une écriture active confirmée sans purge des anciennes copies

Contexte : quota de repli et reprise grisée reproduits sur copie fictive. Décision du correctif local autorisé : attendre le résultat réel IndexedDB, écrire une seule clé active, préserver la lecture des clés historiques et isoler les anciennes sauvegardes lors d’un remplacement. Une erreur de quota ne doit pas suivre une simple attente de 800 ms. Conséquences : aucun stockage neuf, migration ou suppression ; anciennes copies conservées, état d’attente possible tant que le navigateur ne répond pas, export de secours toujours nécessaire. [Contrat, preuves et revue locale](docs/sauvegarde-reprise-brouillon.md).

## 2026-12-08 — Transport privé et choix de restitution

Contexte : compléter la lecture et supprimer le passage ZIP obligatoire. Décision locale : canal entre fenêtres d’origines exactes, compte frais identique, choix et dépôt dans Passeport, API de revue existante. Pas de nouveau relais serveur ou élargissement CORS ; le ZIP reste un secours de la même version. Le responsable confirme 1/2 photos dans les deux Word (défaut1) et commentaire avec date en option. [Contrat](docs/suite-lecture-sauvegarde-photos.md).


## 2026-11-26 — Conserver les interventions sans donner implicitement Projet

Contexte : le document de demande retire les interventions d’Analyse globale et interroge les profils sans Projet. Décision explicite du responsable : conserver les interventions ; réserver l’envoi vers Projet aux comptes habilités. Conséquence : la présentation dépend du profil de mission, le transfert dépend du droit CONNECT relu côté serveur ; aucun droit nouveau n’est attribué. Les actions historiques restent dans le dossier. [Contrat et portée](docs/contexte-observations-export.md).

## 2026-11-25 — Valider le document Word

Contexte : le premier candidat associait la revue aux PDF. Décision explicite du responsable : « la relecture et la validation doivent être sur le document word et non pas sur le pdf ». Conséquence : approbation des empreintes DOCX ; conversion et contrôle du PDF client après approbation. Les anciens accords PDF sont conservés sans réinterprétation, et les corrections métier restent dans le dossier Rapport. [Source fonctionnelle et critères](workflows/relecture-validation-pdf.md).


## Premier candidat — Décision du 25 novembre — nomination par version et PDF figé

Contexte : demander une revue depuis Passeport sans exposer les brouillons aux partages du bien. Décision explicite du responsable : « L’expert rédacteur peut valider ; second expert facultatif ». Choix d’implémentation : nomination limitée à une version, conservation privée, décision tracée et publication du PDF client exact sous confirmation propriétaire. Raisons : réutiliser l’identité CONNECT et protéger le dossier expert. Conséquences : colonne nullable et sauvegarde privée à aligner lors d’une future livraison ; conversion Word → PDF contrôlée dans cette tranche, aucun déploiement implicite. [Contrat et procédure](workflows/relecture-validation-pdf.md).


## 2026-11-24 — Remplacer la liste privée par un droit administré de création

Sur demande du responsable avant merge, le droit est désormais piloté par compte dans CONNECT. La portée confirmée est la création seulement, en conservant l’accès ordinaire aux anciens dossiers. Les administrateurs Rapport et anciens identifiants configurés ne contournent pas ce droit. Les décisions initiales ci-dessous sont historiques et remplacées pour ce point. [Source de la nouvelle règle](../avereo-app-connect/docs/profils-et-droits.md#droit-de-création-rapport-technique--complément-du-24-novembre).

## 2026-11-24 — Premier mécanisme d’habilitation technique

Le serveur Rapport accorde la création technique aux administrateurs Rapport existants et aux identifiants CONNECT explicitement listés dans sa configuration privée. Cette capacité ne découle ni du métier déclaré, ni du modèle de profil, ni du nom d’organisation. Les actions du profil restent requises. Raisons : conserver le catalogue et l’authentification CONNECT, borner cette tranche à Rapport et vérifier le refus côté serveur. Les anciens dossiers restent soumis à leurs droits habituels ; une copie nouvelle ou une conversion globale → technique exige l’habilitation. [Contrat et limites administratives](docs/rapport-technique.md#contrat-de-la-première-tranche-locale).

## 2026-11-24 — Audience du futur Rapport Technique

Contexte : le responsable demande de rétablir le parcours technique en privilégiant une interface simple. Décision confirmée : AVEREO et experts explicitement habilités dans CONNECT, avec choix du parcours à la création. Conséquence : ne pas déduire une autorisation d’un profil personnel et conserver le type des anciens dossiers. Le mécanisme d’habilitation et l’interface restent à valider/implémenter ; aucun droit changé. [Cadrage et périmètre](docs/rapport-technique.md).

## 2026-11-21 — Proposition bornée et conservation des types JSON

Contexte : refus à 50 Mio reproduit sur 61 Mo de dossier complet ; le JSON réel de Philippe manque. Choix du candidat local : plafond commun explicite de 100 000 000 octets, paquet STORE inchangé et contrôle de la reconstitution avant traitement. Ce choix couvre le cas mesuré sans imposer de nouveau format ni dégrader les médias ; son adéquation au dossier réel et à l’hébergement reste à valider. Conserver séparément l’arbre JSON natif et sa vue de validation évite la conversion historique des objets vides en listes. Aucune migration ni réécriture rétroactive. [Mesures et conséquences](docs/volume-sans-perte.md).


## 2026-11-19 — Conservation d’une version complète privée

Le responsable demande une restitution finalisée partageable et une copie complète privée réouvrable dans Rapport. Le premier raccordement utilise un paquet vérifié, importé explicitement dans Passeport. Raisons : réutiliser les accès et contrôles propres à chaque application, embarquer les originaux, laisser choisir le bien/client et éviter de confondre préparation locale et publication serveur. Conséquences : le fichier préparé n’est pas encore publié ; Passeport ne devient pas éditeur de visite. [Contrat et limites](docs/publication-passeport-immo.md).
## 17 novembre — Renommer la prestation sans migrer les dossiers

Complément demandé avant validation de PR168 : remplacer aussi l’intitulé Conseils habitologue, avec proposition alternative autorisée par le responsable. Choix de rédaction annoncé : **Conseils de l’expert**, commun aux observations, au contexte extérieur et aux deux restitutions. Raisons : vocabulaire compréhensible et applicable aux différents profils. Conséquences : libellé partagé, aucun nouveau métier, titre de qualification ou droit ; les valeurs des champs actions/conseils restent intactes. Ce complément remplace la réserve initiale sur ce seul libellé, conservée dans le contexte ci-dessous.

Contexte : le responsable confirme Analyse globale et demande de continuer après la fusion de PR167. Décision : changer la présentation de la mission et préfixer les titres de couverture existants des deux Word, tout en conservant la clé habitologue et le métier CONNECT Habitologue. Raisons : distinguer prestation, profession et droits, préserver les dossiers. Conséquences : aucune migration, aucun titre utilisateur écrasé ; conseils et autres formulations secondaires conservés jusqu’à une décision distincte. [Périmètre](docs/profils-professionnels.md#libellé-de-prestation--17-novembre).

## 17 novembre — Des fonds figés et des repères propres à chaque vue

Contexte : bibliothèque et fonds Terrain approuvés ; incident de sélection à qualifier. Décision : garder le modèle plans/reperes, ajouter les types sans migration, figer chaque capture et son cadrage, ne copier aucun point entre deux fonds. Raisons : stabilité des anciens dossiers et des exports, sans recalage arbitraire. Conséquences : nouveau cadrage = nouvelle vue ; retrait confirmé d’une vue = retrait de ses seuls points. [Contrat](docs/reperage-observations.md).

## 16 novembre — Défaut de compte et profil de mission distincts

Contexte : le responsable demande les autres métiers et inclut explicitement CONNECT dès le lot. Décision : défaut personnel privé dans les préférences CONNECT existantes, contrôlé par son compte/session, puis copie à la création d’une mission seulement. Raisons : plusieurs missions possibles, conservation des dossiers, aucun métier déduit d’une habilitation. Conséquences : compte courant vérifié côté Rapport, sélection manuelle conservée, pas de profil d’organisation ou d’accréditation automatique ; mêmes actions/options et médias dans les parcours reconnus. [Contrat](docs/profils-professionnels.md).

## 16 novembre — Réutiliser le moteur et l’import natifs Projet

Contexte : prochain lot demandé après PR162, transmission volontaire et projets existants à conserver. Choix de réalisation annoncé : aperçu Rapport avec planning-core.js canonique, puis fichier natif importé comme projet indépendant. Raisons : même calendrier/validations, pas de deuxième moteur ni nouveau droit/API. Conséquences : paramètres optionnels sur les interventions existantes, sélection distincte du client, projections indépendantes après téléchargement ; dates/charges explicites. Le responsable confirme ensuite le 16 novembre « Oui, commencer par le fichier Projet » : ce choix de parcours est accepté explicitement. Revue du candidat, tests, merge et livraison gardent leurs validations distinctes. [Contrat](api/interventions-projet.md).

## 16 novembre — Séparer les ouvertures de fiche des données métier

Contexte : les écrans sont jugés trop chargés ; le responsable valide l’organisation et les ouvertures par défaut avant réalisation. Décision : sections/fiches repliables avec résumés, état de présentation en mémoire du wizard et enfants conservés montés. Raisons : navigation plus légère, conservation des saisies/outils et absence de modification du payload ou des restitutions. Conséquences : reprise dans une nouvelle session avec les valeurs par défaut, contexte remis à zéro à l’import, API et droits inchangés ; revue locale puis décisions de livraison distinctes. [Organisation et qualification](docs/organisation-ecrans.md).


## 16 novembre — Réutiliser les actions pour les interventions Habitologue

Contexte : le responsable demande la suite de la priorité 4 après Attentes. Décision : rendre la liste existante decision.actions accessible sous Recommandations pour Habitologue, ajouter les modalités et une inclusion client explicite, sans réactiver les projections. Une liste unique évite la divergence avec les constats, attentes et options historiques. Le responsable confirme Correctif ; aucune reclassification des valeurs anciennes. Conséquences : données historiques et identifiants conservés, client filtré selon ses constats, contrat Projet/dates/Gantt à qualifier dans le sous-lot suivant. [Contrat](docs/interventions-proposees.md).

## 16 novembre — Reprise explicite de l’écoute dans les attentes

Contexte : le responsable demande un préremplissage depuis Écoute client et des notes dans Export. Décision : proposer les deux textes source entiers, puis une copie explicite identifiée avec un instantané du verbatim ; conserver une seule liste d’attentes liée aux constats. Cela évite l’extraction arbitraire et l’écrasement après une nouvelle saisie d’écoute. La provenance reste facultative pour les anciens dossiers ; notes libres et dictée réutilisent les stockages et accords existants. [Conséquences et contrat](docs/attentes-ecoute-client.md).


## 2026-11-14 — Terrain horizontal et numérotation indépendante confirmés

Contexte : Site jugé trop chargé ; le responsable accepte T1/T2… et impose le fil horizontal. Décision : bloc 0 Terrain contenant visuellement le Bâti ; constats dans le tableau existant avec phase terrain, labels Tn dérivés et numéros du bâti inchangés ; trois constats client au total. Capture cadastrale figée comme nouvelle vue, sans déplacement des anciens repères. Raisons : continuité du parcours, mêmes outils de saisie/photo, stabilité des références et du bâti. Conséquences : nouvelle valeur cadastre admise par le frontend et PHP, sans migration SQL ; conserver contexte_exterieur dans un volet de reprise, sans conversion. Cette décision remplace l’interface Site et le modèle de nouvelle saisie du premier candidat décrit ci-dessous ; son ancien choix client reste uniquement pour ses notes conservées. [Contrat](docs/environnement-terrain.md).

## 2026-11-14 — Terrain comme contexte indépendant des observations

Contexte : décrire les abords du bien sans décaler les observations et leurs repères. Le responsable choisit explicitement une rubrique de contexte séparée, sans modifier les numéros Eau/Air/Terre/Feu. Décision : champ facultatif `contexte_exterieur` hors de `observations`, lié à une vue existante sans repère numéroté ; ajout à la synthèse client sur un choix distinct. Raisons : stabilité du protocole, compatibilité des dossiers et distinction contexte/constat numéroté. Conséquences : aucune cinquième phase, aucun tri/déplacement terrain parmi les observations, pas de migration SQL ; un contexte et une photo facultative dans cette tranche. [Contrat et qualification](docs/environnement-terrain.md).


## 2026-11-13 — Version photo du rapport séparée de l’original

Contexte : annoter et recadrer une photo sans perdre la possibilité de revoir son détail. Décision : conserver `photo.src` intact ; ajouter une copie JPEG avec les opérations normalisées et un choix explicite, sans migration du dossier. Les coordonnées restent relatives à l’image complète pour permettre le retour au cadrage entier ; l’historique de travail permet annuler/rétablir avant application, et les opérations enregistrées restent modifiables à la réouverture. Raisons : compatibilité des anciens JSON, original encore exportable et même choix dans les deux restitutions. Conséquences : le JSON porte encore les deux images, son plafond n’est pas augmenté et aucun allègement global n’est annoncé.

Pour le quota, additionner les réservations SQL et les octets non enregistrés sur disque sous le verrou existant. Un crash entre publication et insertion SQL ne doit pas permettre de contourner le quota ; aucun fichier orphelin n’est supprimé automatiquement. Paramètres réels et politique d’effacement restent distincts et non activés. [Contrat et qualification](docs/photos-rapport-edition.md).

## 2026-11-13 — Export complet distinct de la structure de test

Contexte : un fichier « copie de test » expurgé a été compris comme une sauvegarde du dossier. Décision : conserver cette fonction de test, la renommer explicitement et marquer les nouvelles copies `copie_test: true` ; reconnaître les anciennes copies correspondantes. Mettre en avant l’export complet et confirmer le contenu à l’import. Raisons : empêcher une confusion sans divulguer silencieusement des données par une action auparavant expurgée.

Un import retire uniquement le lien au dossier serveur et conserve les identifiants métier : sa sauvegarde crée un autre dossier sous le compte destinataire. L’ouverture depuis la liste continue à viser la sauvegarde d’origine selon les droits existants. Le téléchargement serveur diffuse les octets conservés ; les entiers hors précision JavaScript restent téléchargeables, mais l’édition/import est refusé avec explication pour éviter un arrondi silencieux. Ni nouveau droit, transfert de propriété, historique de versions ou synchronisation automatique ajouté. [Contrat et limites](docs/partage-tests-et-stockage.md).

## 2026-11-13 — Conserver les originaux privés sans transformer les dossiers

Contexte : rouvrir un détail après une visite tout en conservant les dossiers existants. Décision de cette tranche locale : fichiers immuables hors racine web, métadonnées dans une table additive, référence optionnelle dans la photo ; lecture et envoi sous le seul propriétaire courant, sans exception administrateur ni partage implicite. Raisons : préserver les octets, éviter une URL publique, vérifier les refus sans changer les droits CONNECT.

Conséquences : activation désactivée par défaut, taille et quota obligatoires à choisir sur la cible ; sauvegarde SQL et fichiers indissociables. Le JSON conserve encore son image complète et le Word continue à l’utiliser. Pas de clé étrangère vers le rapport pour préserver sa suppression existante : fichiers et métadonnées restent conservés et comptés, mais inaccessibles après suppression ; rétention/effacement à définir avant activation. Un changement de propriétaire ne transfère aucun original. [Contrat et réserves](docs/photos-originales-et-annotations.md).


## 2026-11-12 — Numéros dérivés de l'ordre commun, références stables

Contexte : une saisie hors protocole produisait des numéros différents de l'ordre attendu dans la lecture du dossier. Décision : utiliser une fonction d'ordre commune pour la présentation et les restitutions, conserver l'identifiant comme référence persistante et ne réordonner le tableau que sur action explicite dans une même phase. Raisons : maintenir plans, données et sélection client cohérents sans migration ni reclassement automatique. Conséquences : les numéros peuvent changer après déplacement ; le client garde les numéros globaux, avec des trous. La création est restreinte à Visite Globale, les dossiers techniques restent conservés. [Contrat du lot 0](docs/lot-0-observations.md).

## 2026-11-12 — Métier du dossier distinct des droits

Contexte : adapter le parcours Habitologue sans transformer les anciens dossiers. Décision : profil explicite dans le payload du dossier, absence de valeur conservant le parcours historique ; présentation des projections réversible, données inchangées. Raisons : préserver les archives et séparer métier, catégorie de visite et droits CONNECT. Conséquences : aucun rôle ni défaut de compte modifié dans ce lot. [Contrat](docs/profil-habitologue.md).


## 2026-11-02 — Repères séparés des fonds et revue expert reportée

Contexte : localiser les observations du Cricq et les reprendre dans le Word. Décision : conserver les images privées et les coordonnées normalisées dans le dossier existant ; produire uniquement une image dérivée pour le DOCX. Raisons : maintenir les fonds d’origine, permettre le déplacement sans dégrader les images et sauvegarder le dossier complet. Conséquences : liaison par identifiant, un point par observation et par vue, placement manuel sur chaque coupe/niveau. Le responsable reporte explicitement les statuts de validation expert au futur circuit PDF final/Passeport Immo. [Spécification](docs/reperage-observations.md).

## 2026-11-02 — RGA devient une application distincte

Cette décision remplace le rattachement des droits décrit plus bas pour la première livraison. Sur demande explicite du responsable, RGA utilise une entrée native CONNECT, sa propre clé de lancement et son propre cookie. Les droits Rapport sont copiés une fois au départ puis séparés. Le même hébergement et les données publiques cartographiques sont conservés, ainsi que les résultats des dossiers. [Contrat et procédure](api/rga.md).


## 2026-11-02 — Carte RGA liée aux droits de Rapport

Contexte : nouvelle carte fournie et double accès confirmé par le responsable. Décision : héberger le module dans Rapport, avec un raccourci CONNECT contrôlé par les droits Rapport, sans compte ni base supplémentaire. Séparer la lecture géométrique simplifiée de la synthèse officielle et conserver les deux sources. Conséquences : échange limité au même point, transfert explicite et pas de modification du sas partagé hébergé. [Contrat](api/rga.md).

## 2026-10-24 — Deux restitutions sur le même dossier

Contexte : la livraison attendue est le rapport, avec deux niveaux de lecture
et des illustrations. Décision : conserver le formulaire et le payload existants,
ajouter `livrable` et générer un vrai DOCX dans le navigateur avec `docx`.
Raisons : incorporer durablement les images sans service tiers, conserver les
anciens dossiers et éviter des copies concurrentes de l'information.
Conséquences : les textes client et sélections sont explicites, les pièces
spécifiques sont stockées dans le dossier, la pagination est vérifiée sous Word.
Le statut reste document de travail jusqu'à validation professionnelle externe.

# Decisions structurantes de Rapport AVEREO

## 2026-10-24 — Intégrer les cartes existantes dans Rapport protégé

Le responsable a choisi l’intégration à Rapport préproduction. Le sous-domaine `rga.avereo.fr` ne résout pas lors du contrôle de cette session. Les exports existants sont conservés comme sources figées et empaquetés derrière le sas CONNECT, sans créer un autre hébergement. Les empreintes assurent la traçabilité ; aucune modification manuelle des géométries n’est prévue. Cette décision ne vaut pas qualification des données au niveau parcellaire ni livraison en production.


## 2026-09-15 - Distinguer adresse et point reel de visite

Contexte : un resultat de geocodage peut viser la rue ou le mauvais batiment.
Decision : correction manuelle explicite du repere, sans changer l'adresse,
avec annulation possible avant validation et nouvelle confirmation du bien.
Raisons : garder un parcours simple et eviter une correction perdue lors de
l'actualisation ou des donnees de l'ancien point attribuees au nouveau.
Consequences : invalidation des donnees derivees, conservation des notes a
reverifier et stockage JSON compatible ; voir
[les regles detaillees](api/contexte-du-bien.md#correction-manuelle-du-point-de-visite).

## 2026-09-15 - Ressources externes choisies par le professionnel

Contexte : exploiter les informations deja disponibles apres validation du bien.
Decision : deux acces complementaires GoRenove/Pro'Reno, consultation externe
et rattachement manuel date, sans API ni extraction automatique. Le changement
de lieu invalide l'association sans effacer les notes.
Raisons : prototype simple, pas d'ID BDNB suppose ni de typologie appliquee par
defaut ; distinction entre donnees, simulations et diagnostic terrain.
Consequences : ajout JSON compatible, limites d'acces externes explicites,
validation humaine des correspondances. Voir [la source de reference](api/ressources-batiment.md).

Confirmation utilisateur du meme jour : faute d'accord GoRenove, conserver
les acces actuels et reporter l'ouverture directe du bien. Aucune integration
RNB ni recherche pre-remplie a activer dans ce lot.

## 2026-09-15 - Suspendre une phase sans effacer le travail

Contexte : adapter le perimetre de la visite au besoin client, depuis le fil
conducteur de Protocoles, sans desactiver chaque point individuellement.

Decision : ajouter un etat reversible par phase. La desactivation fige les
choix effectifs avant de les suspendre ; la reactivation retrouve cet instantane.
Les sujets d'ecoute modifies ensuite ne remplacent pas cette decision manuelle.

Raisons : eviter toute perte de constat/photo, toute reactivation implicite
et toute assimilation entre une phase non retenue et une verification realisee.

Consequences : etat et instantane dans le JSON existant, mention explicite
dans l'interface et les exports, ajout de constat apres reactivation. Les
rapports techniques restent inchanges. Livraison en PR distincte ; les liens
GoRenove/Pro'Reno (evolution 2) ne sont pas implementes dans ce lot.

## 2026-09-14 - Distinguer donnees publiques et interpretation du bien

Contexte : demande de restitution integree des risques, contraintes connues,
relief et orientation.

Decision : vues separees dans Site, attributs GPU restitues avec leurs sources,
reperage MNT de neuf points a la demande et orientation de facade manuelle.
Conserver notes, sources et limites dans le payload et l'export.
Aucun moteur juridique ou hydrologique automatique.

Raisons : exploiter les donnees publiques sans fabriquer de regle ou de sens
d'ecoulement a partir d'une information insuffisante.

Consequences : pas d'infrastructure supplementaire ; couverture ponctuelle
non exhaustive, validation terrain/reglementaire necessaire. Voir
[`api/contexte-du-bien.md`](api/contexte-du-bien.md).

## 2026-09-13 - Afficher le cadastre directement sans compte cartographique

Contexte : l'iframe IGN presentait un fond noir. L'utilisateur ne dispose pas
de projet Google Maps et privilegie le cadastre deja consulte pour le bien.

Decision : utiliser Leaflet 1.9.4 et les images WMTS publiques IGN pour
superposer les parcelles au plan ou aux photographies aeriennes. Ne pas
introduire de compte Google, de cle, de nouveau serveur ou de migration.

Raisons : identifier visuellement le lieu avec le client, conserver les sources
cadastre/PLU existantes et eviter de dependre de l'application externe embed.

Consequences : une dependance frontend supplementaire ; attribution IGN/DGFiP
visible ; requetes de tuiles depuis le navigateur. Les deplacements ne
modifient pas le point du dossier. La confirmation reste humaine, revocable et
distincte d'un bornage. La qualification locale ne vaut pas validation hebergee.

## 2026-09-12 - Faire partir le protocole de l'ecoute explicite

Contexte : tous les controles etaient selectionnes avant de connaitre le
besoin, et le fil d'analyse encombrait le dossier.

Decision : deplacer le fil en en-tete de `Protocoles`, enrichir l'entretien
par des questions ouvertes, une reformulation et des criteres de reussite.
Les sujets coches suggerent des controles ; aucun texte libre n'est interprete
automatiquement. Les choix manuels restent prioritaires et les anciens choix
sont preserves. Le protocole technique n'est pas modifie.

Raison : rendre visible le lien entre besoin exprime et perimetre de visite
sans confondre besoin, symptome, solution demandee et diagnostic.

Consequence : nouveaux champs dans le payload JSON existant, sans migration
MySQL. La grille reste un support de conversation non bloquant ; les supports
de formation a venir permettront de l'affiner. Le choix initial de l'iframe
IGN et sa limite de rendu sont remplaces par la decision du 13 septembre.

## 2026-09-12 - Porter le fil Habitologie dans le protocole et les observations

### Contexte

Le fil `Eau -> Air -> Terre -> Feu` etait annonce dans le dossier mais ne
guidait pas encore les controles de l'etape `Protocoles` ni la saisie des
observations. La consultation des risques restait limitee a l'ouverture d'un
rapport externe.

### Decision

Conserver les cinq etapes de l'assistant et adapter uniquement `Visite Globale` :

- detailler dans `Protocoles` les controles successifs Eau, Air, Terre et Feu ;
- regrouper `Observations` dans le meme ordre et rattacher chaque constat a une
  phase et, facultativement, a un point de controle ;
- conserver toute observation historique non rattachee dans une zone
  `A classer` ;
- appeler directement l'endpoint public Georisques V1
  `resultats_rapport_risque` avec les seules coordonnees et afficher une
  synthese sourcee dans `Site` ;
- ne pas bloquer la synthese des risques lorsque la parcelle cadastrale n'est
  pas retournee par l'API Carto.

### Raisons principales

- faire du fil metier le guide concret de la visite ;
- reutiliser les fonctions de photos, dictee, brouillon et export deja en
  place ;
- eviter un jeton Georisques pendant le prototype ;
- ne pas inventer de classement lors de la lecture d'anciens dossiers.

### Consequences

Le payload JSON est enrichi sans rupture : nouveaux protocoles par phase,
phase et point de controle des observations, puis synthese Georisques
horodatee. L'indisponibilite d'une source externe reste explicite. Les
rapports techniques conservent leur protocole et leurs observations actuels.

## 2026-09-11 - Distinguer le type d'habitation du parcours d'analyse

### Contexte

La premiere modelisation de `Visite Globale` presentait `Eau`, `Air`, `Terre`
et `Feu` comme quatre sous-categories au choix. Cette representation contredit
le sens metier : ces quatre dimensions forment les etapes successives d'une
analyse globale coherente.

### Decision

Pour `Visite Globale`, utiliser le choix complementaire comme type
d'habitation : `Maison`, `Appartement`, `Immeuble collectif` ou
`Autre habitation`. Conserver `A preciser` tant que ce choix n'est pas fait.

Faire de `Eau -> Air -> Terre -> Feu` un parcours ordonne commun a chaque
visite globale. Conserver techniquement le champ `sous_categorie` pour le type
d'habitation pendant le prototype afin de ne pas modifier le schema de
sauvegarde.

### Raisons principales

- representer correctement le raisonnement Habitologie ;
- eviter qu'un dossier soit artificiellement limite a un seul element ;
- qualifier le bien avec une information utile au contexte de visite ;
- preserver la compatibilite du payload et de la base existants.

### Consequences

Les anciennes valeurs `Eau`, `Air`, `Terre` ou `Feu` utilisees comme
sous-categories sont normalisees vers `A preciser`, sans inventer un type
d'habitation. L'interface affiche le fil conducteur complet et l'export nomme
explicitement le type d'habitation. La decision de catalogue ci-dessous reste
historique mais sa consequence attribuant un seul element a une visite est
remplacee par la presente decision.

## 2026-09-11 - Integrer Ecoute dans l'etape Dossier existante

### Contexte

Le prototype doit rendre le workflow `Visite Globale` progressivement
utilisable sans dupliquer l'assistant Rapport ni figer des transitions encore
a arbitrer.

### Decision

Ajouter la premiere tranche `Ecoute client` dans l'etape `Dossier`, uniquement
pour la categorie `Visite Globale`. Conserver ses champs et accords dans un
objet JSON `ecoute` du payload existant. Reutiliser la dictee texte, le
brouillon, la sauvegarde serveur, l'import/export JSON et l'export Word.

Conditionner les commandes photo et dictee par leurs accords respectifs. Ne
pas conserver d'audio brut et ne pas ajouter de nouvelle table ou API.

### Raisons principales

- livrer rapidement un parcours observable et testable sur le terrain ;
- conserver un seul moteur et la compatibilite des anciens brouillons ;
- rendre les accords operationnels, et pas seulement informatifs ;
- eviter une migration MySQL pour des champs encore en phase de prototype.

### Consequences

Le rapport technique reste inchangé. Un dossier `Visite Globale` peut saisir
et exporter l'ecoute client ; l'absence de motif ou d'attentes produit une
alerte non bloquante. Les phases suivantes seront ajoutees progressivement
dans l'assistant existant.

## 2026-09-11 - Privilegier le prototype fonctionnel avant le TDD

### Contexte

Le produit doit d'abord permettre de valider rapidement les parcours metier et
l'utilite des fonctions Rapport. La strategie de tests destinee a un produit
commercialisable n'est pas encore definie.

### Decision

Pendant la phase de prototype, prioriser les evolutions fonctionnelles courtes
et demonstrables. Ne pas imposer le TDD comme condition de demarrage. Continuer
les controles existants et les validations manuelles proportionnees au risque.

Etudier le TDD, la couverture automatisee et les controles d'industrialisation
au moment de preparer la commercialisation.

### Raisons principales

- valider l'usage et le besoin avant d'investir dans un dispositif complet ;
- eviter de ralentir les iterations fonctionnelles du prototype ;
- ne pas figer trop tot une strategie ou un outillage de test ;
- conserver un niveau de verification coherent avec les risques actuels.

### Consequences

Les prochaines tranches sont pilotees par un resultat fonctionnel observable.
Les tests deja presents ne sont ni supprimes ni contournes. La strategie TDD
reste un sujet explicite de la future phase d'industrialisation.

## 2026-09-11 - Limiter le catalogue visible a deux parcours

> Statut : partiellement remplacee par la decision ci-dessus concernant le
> sens de la classification de `Visite Globale`.

### Contexte

La coexistence de plusieurs categories rend le demarrage du rapport moins
lisible alors que les travaux portent maintenant sur l'expertise technique et
la visite globale d'habitologie.

### Decision

Afficher uniquement `Expertise & Visite technique` et `Visite Globale` pour
une nouvelle creation. Conserver les autres definitions dans le catalogue du
code avec `selectable: false`, afin qu'elles restent compatibles avec les
anciens dossiers et reactivables comme modules complementaires.

La denomination `Visite Globale` remplace la denomination visible
`Rapport Habitologue`. Son futur workflow est documente comme proposition en
etude ; il n'est pas presente comme implemente.

### Raisons principales

- reduire les choix au perimetre fonctionnel actuellement prioritaire ;
- conserver un seul moteur de rapport et une seule structure de donnees ;
- ne pas supprimer les modules ni casser les brouillons historiques ;
- separer clairement l'interface actuelle du workflow encore a valider.

### Consequences

Les nouveaux rapports techniques utilisent quatre sous-categories. La
classification initiale des visites globales par element a ensuite ete
remplacee par un type d'habitation et un parcours ordonne couvrant les quatre
elements. Les anciennes classifications sont normalisees de maniere defensive.
La decision du 10 septembre ci-dessous est conservee comme historique et
remplacee uniquement sur la denomination et le catalogue visible.

## 2026-09-10 - Ajouter Rapport Habitologue comme type de dossier

### Contexte

Le demonstrateur technique doit rester utilisable tandis qu'un parcours client
plus simple est developpe progressivement.

### Decision

Conserver une seule application et un seul assistant. Remplacer la tuile
`Reception de travaux` par `Rapport Habitologue` pour les nouvelles creations.
Identifier ces dossiers avec le champ `categorie` deja sauvegarde dans la
charge JSON afin de pouvoir conditionner progressivement le workflow.

### Raisons principales

- eviter une nouvelle application, une nouvelle authentification et une nouvelle base ;
- reutiliser directement la navigation, le brouillon, les photos, la dictee,
  la sauvegarde et l'export existants ;
- eviter la duplication d'un second moteur de formulaire ;
- permettre des lots fonctionnels courts et reversibles.

### Consequences

Les brouillons historiques restent compatibles. `Reception de travaux` reste
reconnu en lecture mais disparait des choix de creation. Les prototypes
Habitologie precedents sont normalises vers `Rapport Habitologue`. Les
adaptations Habitologie sont ajoutees progressivement dans les etapes
existantes en fonction de la categorie.


## 2026-11-19 — Distinguer périodes et calendrier

Contexte : le responsable demande un Gantt non daté pour les interventions Rapport. Décision de conception : mode optionnel P1/P2, dates nulles et coordonnées saisies ; charge de travail distincte. Les anciens projets conservent leur mode daté. Conséquence : JSON complet pour préserver les périodes, sans conversion automatique en semaines. [Planning Rapport vers Projet](docs/interventions-projet.md).
