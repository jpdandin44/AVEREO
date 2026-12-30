---
project: avereo-app-rapport
document_type: source-audit
title: Audit de la source Rapport
status: active
version: git
created: 2026-07-13
updated: 2026-12-30
owner: jpdandin
tags:
  - rapport
  - audit
  - securite
---

## 30 décembre — Manuel illustré de Light

Le [générateur](../frontend/scripts/light-manual.mjs) transforme le Markdown du dépôt à la construction. Les captures PNG sont intégrées à la réponse protégée. La source privée du logo et les éditions HTML et PDF de travail restent hors du paquet. Le [contrôle de session existant](../frontend/public/light/guard.php) précède le contenu du manuel et interdit sa mise en cache. Le lien ne transmet ni adresse recherchée ni identifiant de session dans l’URL. Voir le [scénario de vérification](essai-rapport-light.md#manuel-light).

## 28 décembre — Marque secondaire de Light

La compilation de préproduction excluait le visuel de l’aperçu local. La [variante Club](essai-rapport-light.md#logo-club) du paquet prend maintenant en charge un PNG vérifié, disponible uniquement après le contrôle de session. Le [test navigateur](../tests/rapport-light-account.browser.mjs) emploie une image fictive.

## 18 décembre — Cache du menu

La [référence du menu](../../avereo-platform/docs/versionnage.md) participe à la version du cache installable. Le précache reprend la même adresse que la page livrée. Les exclusions des API, de Light, du sas et de RGA sont conservées.

## 17 décembre — Entrée de consultation

L’entrée Light de Rapport 2.4.0 omettait le menu partagé. Le [correctif](essai-rapport-light.md#compte-et-informations-de-light) contrôle le composant livré et vérifie le portail retourné par la session. Le [menu commun](../../avereo-platform/docs/fonctionnalites-communes.md#informations-dutilisation-dans-mon-compte) gère désormais le masquage des sauvegardes par son attribut `no-save`. Light lui fournit sa propre notice. Rejouer le test navigateur à chaque évolution de ce composant. Les textes légaux du portail restent à vérifier séparément.

## 16 décembre — Essai local Rapport Light pour le Club SLH

La [recherche libre et ses deux exemples](essai-rapport-light.md) documentent les appels publics, les données réduites et les divergences observées. L’entrée locale de Rapport propose les modes autorisés avant d’ouvrir un dossier. Light réutilise la carte et partage le rapprochement BDNB et DPE avec Full. La page reprend le logo officiel AVEREO et ajoute un aperçu visuel facultatif du Club. Le mode Light fonctionne sans commandes de sauvegarde. La [synthèse de Full et le zonage RGA](../api/georisques.md) sont interrogés en direct au repère confirmé. Les réponses peuvent différer et restent séparées. Le [dessin territorial](../api/rga.md) réutilise les fichiers existants vérifiés par empreinte, sans appel de risques pendant le déplacement. [Lancement signé par CONNECT](../../avereo-app-connect/docs/administration-comptes.md), refus des dossiers et retrait de Light en cours de consultation vérifiés avec des données synthétiques. Les [contrôles HTTP des dossiers](../tests/trial-http.py) vérifient que Light seul bloque la liste, la lecture, l’écriture et la suppression, y compris avec une ancienne session Full, et qu’un droit Full indépendant conserve l’accès au dossier. Aucun compte réel testé.

## 12 décembre — Correctif APP11-03 qualifié localement

[Contrat, preuves et revue locale](sauvegarde-reprise-brouillon.md) : défauts de délai/repli traités, copies anciennes conservées sans purge, écriture/lecture réelles et travaux obsolètes distingués. 314 tests et huit scénarios navigateur aboutis sur profils fictifs isolés ; import de 90 Mo, refus sans écrasement des copies et états au format mobile dans les deux parcours. Revue humaine et Android physique restent distincts ; incident réel non attribué. Aucun changement de droits ou publication.

## 2026-12-08 — Suite locale qualifiée

[Écarts et preuves](suite-lecture-sauvegarde-photos.md) : affichage éphémère, récupération des originaux autorisés, commentaires légendés, tables Word et transport entre applications. Le refus de copie sur session expirée est explicité ; l’autorisation d’export reste active. Les deux photos de Philippe ne sont pas diagnostiquées par le cas fictif.


## 2026-12-08 — Report des évolutions de la recette sur main

Les évolutions APP30-02 (retour de sauvegarde et protection avant fermeture, PR #225) et OPT07-01/02 (lecture rapide, PR #233), fusionnées jusqu’ici dans la seule branche de recette, sont reportées sur `main` par reprise de leurs quatre commits. Le code de l’application est identique à celui de la branche de recette ; `main` ajoute le correctif de la passerelle CONNECT du 30 novembre, absent de la recette. Les consignations de l’ancienne installation de préproduction ne sont pas reprises.

## 2026-12-07 — Lecture rapide et sécurité des données

Delta limité à App.jsx, ScreenDisclosure.jsx et son CSS. Les corps restent montés ; la vue ne filtre ni ne réordonne le JSON, les médias ou les exports. React conserve l’échappement des titres ; aucune API, règle de droits, dépendance ou écriture serveur nouvelle. Replis protégés pendant les activités simulées ; confirmations de suppression et sauvegarde conservées. Les fixtures sont fictives et ne sont pas une preuve de compte ou de matériel réel. [Contrat, preuves et limites](lecture-rapide.md).


## 2026-11-30 — APP30-02, retour de sauvegarde Rapport

Le bandeau commun conserve son composant et les actions natives : la nouvelle présentation est propre à Rapport, sous sa hauteur réelle. Aucun équivalent de compte, nouveau droit, API ou stockage métier. L’anneau animé reste indéterminé, avec rôle de progression sans valeur numérique ; la réponse serveur reçue déclenche le texte d’actualisation locale, sans pourcentage ni durée inventés. La préférence de réduction des animations est respectée. Retours de serveur, changements récents et erreur locale distingués ; envoi concurrent gardé, réponses périmées ignorées. Logs filtrés sans attribution de compte HTTP, pas de cause réseau/session inventée. [Contrat et contrôles](etat-sauvegarde-mobile.md). Protection de fermeture : listener natif seulement quand nécessaire, confirmation de récupération du JSON dans la session courante, export soumis à l’autorisation native inchangée, persistance locale au passage en arrière-plan au mieux des capacités du navigateur. Aucun téléchargement ou envoi réseau forcé pendant beforeunload. Les derniers exports autorisés effacent le message de refus devenu périmé. Aucun changement Word/PDF ni preuve d’intégrité du dossier réel de Philippe.

## 30 novembre — Résolution des conflits de PR221

La branche de confirmation est alignée sur `main` à `0371dd847de6eb18e0c51666d0ae5d50f8652e6e`. Les trois conflits documentaires conservent les ajouts sur la suppression et sur la PWA installable. Le répertoire `frontend/` résultant est identique par arbre Git à celui de `64f02bc4e8f1bb6fb4c672afd3722e5698002b4a`, source de la recette combinée : aucun nouveau comportement ni circuit Word/PDF introduit par cette résolution. Les preuves de recette antérieures gardent leur périmètre ; aucune nouvelle installation ni validation humaine créée. Le suivi canonique porte la nouvelle tête et les contrôles sous `suppressionObservation20261129.conflictResolution20261130`.

## 2026-11-29 — Confirmation ciblée des observations

Écart explicite à la corbeille immédiate : dialogue commun aux parcours global/technique, annulation sans mutation et suppression de l’objet exact après confirmation. Cible modifiée ou ambiguë refusée, lecture seule vérifiée par les gestionnaires en plus du verrouillage existant. Les originaux privés ne sont pas supprimés par cette action. Le test natif a aussi révélé `surfacesOptions` inexistant dans les détails techniques ; remplacement minimal par les suggestions déjà calculées pour le constat. [Critères, preuves et réserves](suppression-observation.md). Aucun backend, SQL, droit, propriétaire ou circuit Word/PDF changé ; autres RET28 non développés.

## 27 novembre — Application installable et hors ligne (Android)

Écart volontaire : la source exigeait le réseau au démarrage. Rapport garde désormais dans le téléphone la dernière identité confirmée par le serveur (30 jours, effacée à la déconnexion) pour rouvrir le brouillon local sans réseau. Aucune réponse d'API, du sas ou de l'authentification n'est mise en cache ; le serveur reste seul juge des droits à chaque envoi. [Détails](application-installable.md).

## 26 novembre — Nouveau candidat local AM26

Écarts au comportement historique : mesures de visite séparées avec reprise non destructive, bâti repliable, suggestions libres selon le contexte, présentation Export et interventions déplacées vers les profils Architecte/Maître d’œuvre. Le contrôle Projet est additionnel aux actions ordinaires et ne donne aucun droit ; projection privée existante relue à chaque transfert officiel. Une intervention exclue du client ne réapparaît plus par les références d’une variante ou une alerte. [Contrat et qualification](contexte-observations-export.md). Pas de changement Passeport/CONNECT, SQL, compte réel ou hébergement ; les limites du contrôle navigateur et de la pagination Word restent explicites.

## 25 novembre — Relecture sur Word confirmée

La décision porte désormais sur les Word privés. Le PDF client est préparé après approbation et contrôle du rendu ; les anciennes décisions PDF et les fichiers sont conservés sans conversion implicite en approbation Word. Pas de nouveau rôle ni migration SQL dans cette correction ; la sauvegarde inclut chaque mise en page PDF privée. [Contrat de référence](../workflows/relecture-validation-pdf.md).


## 25 novembre — Relecture et PDF, évolution locale

Écart explicite au parcours de finalisation historique : demande privée avec les deux PDF, nomination par version, refus/validation et publication client séparée. Les anciennes sources et partages sont conservés. Nouvelle colonne nullable Passeport, archives de revue incluses dans la sauvegarde et transfert historique refusé avant export partiel. [Contrat, droits, migration et limites](../workflows/relecture-validation-pdf.md). Aucun déploiement.


## 24 novembre — Autorité native CONNECT pour la création technique

Le lecteur de politique existant expose le nouveau booléen strict ; la capacité ne dépend plus des identifiants configurés ou du rôle administrateur. Les refus, actions, propriétaires et contenus existants restent préservés. [Contrat, tests couplés et portée](../../avereo-app-connect/docs/profils-et-droits.md#droit-de-création-rapport-technique--complément-du-24-novembre). Ce complément autorisé inclut le portail natif CONNECT, sans changement du frontend historique ni d’Identité Drupal.

## 24 novembre — Terrain global et choix des types, correction de PR197

Le test de non-régression reproduit l’absence de Terrain avec profil vide ; la catégorie globale pilote maintenant sa présence, sans modifier les données. Nouveau choix de famille explicite, spécialité technique sans privilège nouveau, annulation et deux réouvertures serveur qualifiées. [Cause, périmètre et preuves](rapport-technique.md#correction-après-retour-utilisateur--choix-des-types-et-terrain). Aucun changement d’authentification, API ou quota pour ce complément.

## 24 novembre — Première tranche technique locale

[Contrat, contrôles et réserves du candidat](rapport-technique.md#qualification-locale). Nouveaux composants de présentation bornés à Rapport ; réutilisation des outils photo/plans/dictée et des garde-fous de récupération. Capacité de création vérifiée par PHP, identités CONNECT explicites et propriétés/actions existantes conservées. Les restitutions historiques ne sont pas converties automatiquement ; les nouveaux détails internes sont exclus de la synthèse client. Aucune modification CONNECT, compte réel, secret, table ou préproduction.

## 22 novembre — Livraison préproduction du volume sans perte

PR178 fusionnée et installée en préproduction, source `15f537a05b06a0ba589885b0945109c978afbc24`. Le plafond JSON est appliqué à **100 000 000 octets (100 Mo)** dans Rapport et Passeport, sans réduire les médias ni changer les 524 288 000 octets autorisés par paquet. Sauvegardes et restauration temporaire réussies ; 32 dossiers Rapport et leurs propriétaires, quatre tables Passeport et 30 fichiers privés exacts après livraison. [Reçu de conservation](<C:/Users/examg/OneDrive/Documents/AVEREO_2/preprod-acces-local/outillage/acces-preproduction/archives/rapport-volume-sans-perte-20261120/preproduction-20261122/final-verification.json>).

La configuration privée Rapport a été alignée de 52 428 800 à 100 000 000 octets ; tous ses autres paramètres et la configuration Passeport restent exacts. Aucun ajout de colonne, droit, compte ou règle d’accès. Sept fichiers publics Rapport sont aussi vérifiés par HTTPS ; le sas Passeport refuse toujours les fichiers et API aux sessions anonymes. Les 24 chemins des deux candidats sont vérifiés sur le serveur, avec 16 écritures publiques au total. Les 227 autres fichiers Rapport et 33 autres fichiers Passeport restent exacts.

[Réserves et prochaine recette](volume-sans-perte.md#préproduction).

## 21 novembre — Lot volume sans perte, préparation locale

Complément PR178 : [recette du navigateur et des vrais Word](volume-sans-perte.md#reprise-du-21-novembre-et-parcours-réel-dans-le-navigateur-local) réussie sur les services natifs locaux ; contenu, confidentialité et propriétaires exacts. Aucun changement applicatif supplémentaire. Le rendu indépendant LibreOffice est vérifié ; il ne valide pas l'export PDF Microsoft Word qui n'a pas abouti.

[Audit du candidat](volume-sans-perte.md) : contrat de limites partagé et copies API, contrôles sur le JSON reconstitué, garde de ressources, récupération JSON et préservation objet/liste. Les moteurs Word, champs métier, images, SQL et droits restent conservés. Les preuves du codec et des services locaux ne constituent pas une génération Word native ou une recette hébergée.


## 19 novembre — Publication Passeport livrée en préproduction

[PR173](https://github.com/jpdandin44/AVEREO/pull/173), runtime `4b6696ca24fc678465327bb31a3eeb0777365029` : restitution client Word partageable et copie complète privée. Recette fictive hébergée via les services natifs authentifiés : dépôt, idempotence, exclusion de la copie privée du partage, nouvelle connexion, téléchargement exact et révocation réussis. La copie se réouvre dans Rapport et se sauvegarde comme dossier indépendant, source et propriétaire conservés. 26 documents Passeport et 30 dossiers Rapport préexistants exacts ; accès temporaires rétablis.

[Parcours, preuves et limites](publication-passeport-immo.md). Revue humaine encore attendue ; aucun merge ni production. Les étapes datées suivantes conservent l’historique, sans redéclarer une nouvelle validation.

## 17 novembre — Libellé Analyse globale, candidat local

Cinq fichiers de présentation : reportProfiles, reportDelivery, reportHtml, EnvironmentContext et le message de reprise du métier dans connectedMissionProfile. Le complément Conseils de l’expert reste un changement d’intitulé ; les tests existants d’ordre/filtrage sont alignés. Aucune API, préférence, permission ou donnée modifiée ; le nom de profession CONNECT reste Habitologue. Les titres libres, textes des conseils et archives ne sont pas réécrits. [Périmètre et contrôles](profils-professionnels.md#libellé-de-prestation--17-novembre).

## 17 novembre — Plans et vues multiples, candidat local

Périmètre : ObservationPlans, App pour navigation des fiches, capture/carte IGN, validation de plan et libellés des vues dans les restitutions. Modèle de stockage, moteur Word, règles client et droits/propriété conservés. Fonds publics IGN uniquement ; aucun dossier réel, secret ou rôle natif changé. [Contrat et limites de preuve](reperage-observations.md). Les nouveaux types doivent être livrés côté validation avant qu’un client puisse les enregistrer. Sauvegarde/restauration et alignement de version à qualifier lors d’une future livraison autorisée.

## 17 novembre — Droits administrés et parcours de restitution

Les droits viennent de la projection privée de l'identité authentifiée, jamais
du JSON du dossier ou du métier déclaré. GET/POST/DELETE et téléchargement
vérifient leur action ; originaux conservent leur contrôle de propriétaire.
Génération/téléchargements/partage officiels vérifiés fraîchement et liés au
même compte ; cela ne rappelle pas les fichiers déjà lus. Interface de
consultation corrigée pour conserver les sections et vues ouvrables.
[Preuves, garanties et réserves](../../avereo-app-connect/docs/profils-et-droits.md).
Aucune donnée hébergée ni permission native modifiée.
## 16 novembre — Profils CONNECT et conservation des missions

Aucun droit accordé par le métier déclaré. Lecture du portail validé par le composant commun, correspondance obligatoire entre compte retourné et identité Rapport ; absence/inconnu/autre compte/délai donnent un choix manuel. Le défaut ne modifie jamais un dossier courant ou chargé. Contrôles de session/CSRF/contexte/origine CONNECT conservés, aucun compte cible accepté. Le fichier compagnon du métier garde l’ancien format du médaillon et permet un retour arrière du lecteur. Candidats testés sur identités/données fictives ; ancien propriétaire et toutes les colonnes conservés. [Matrice, nouvelles fonctions et réserves](profils-professionnels.md).

## 16 novembre — Conservation après livraison PR163

Cinq fichiers qualifiés installés sur la cible isolée : aucune nouvelle API, permission, migration ou activation privée. Les 24 dossiers/toutes colonnes/propriétaires, configuration et production sont exacts avant/après installation puis navigation. CONNECT renouvelé normalement ; import fictif complet, aperçu et fichier Projet conformes au moteur canonique, refus de capacité 0, aucune erreur console observée. Deux Word : mêmes textes/liens et neuf/huit médias. Brouillon initial exact dans quatre emplacements après restauration/rechargement. Réserve antérieure des quatre contrôles de protocole vides explicitée, sans modification du serveur. [Preuves et limites](interventions-projet.md#préproduction).

## 16 novembre — Sécurité du fichier Interventions vers Projet

Projection sur liste blanche, sélection explicite et indépendante du rapport client, sans session/secret, média ou identité/adresse dédiée. Modalités/préalables et références lisibles présents : relire ce contenu professionnel avant transmission. Aucun transfert réseau automatique, point d’entrée, permission ou rôle nouveau. Bornes/types/dates/charges validés, blocs vides refusés pour ces nouvelles données. Ancien dossier intact à la lecture ; fichier refusé si références ambiguës/volume incompatible. HTTP fictif : sauvegarde et nouvelles sessions, erreurs conservant colonnes/propriétaire, Projet existant intact et projet importé exact. Word existants inchangés. [Portée et réserves](interventions-projet.md#qualification-locale).

## 16 novembre — Conservation après livraison des écrans PR162

Cible préproduction et base distincte vérifiées ; quatre ressources de l’archive qualifiée installées, sauvegarde/restauration sur copie contrôlées. Les 24 dossiers/toutes colonnes/propriétaires restent exacts, ainsi que configuration, production, journal et autres fichiers ; aucune migration, écriture de dossier ou activation d’originaux privés. CONNECT normal et import fictif local : JSON métier exact, seul le lien serveur source est retiré conformément au contrat d’import. Deux Word identiques aux références en textes/liens/images. Brouillon initial restauré dans les quatre emplacements et relu après rechargement. [Preuves et portée](organisation-ecrans.md#préproduction). Réserve PHP objet vide/liste séparée.

## 16 novembre — Sécurité et conservation des écrans repliables

Nouvel état client de présentation, absent du payload et réinitialisé à l’import. Aucun code API, rôle, propriété, schéma, secret ou permission changé ; références et textes rendus par React et mêmes filtres client. Dictée active protégée, accords conservés ; simulation sans accès au microphone. Tests locaux de refus/propriété et sauvegarde/réouverture du dossier fictif réussis ; brouillon initial restauré et relu. [Preuves et limites](organisation-ecrans.md#qualification-effectuée). Normalisation PHP préexistante distincte ; aucune validation hébergée déduite.


## 16 novembre — Conservation après recette Interventions

Deux audits serveur en lecture seule confirment les 23 dossiers/colonnes/propriétaires antérieurs exacts et un seul dossier fictif ajouté. Nouvelle ligne et propriétaire inchangés entre sauvegarde et réouverture ; code/assets, configuration, production et journal exacts, schéma inchangé hors compteur normal. Connexion normale, ouverture serveur sans brouillon et restauration exacte des quatre emplacements initiaux vérifiées. [Preuves et limites](interventions-proposees.md#recette-complète-du-16-novembre). Sauvegarde SQL privée conservée côté serveur ; aucun compte/droit ou original privé activé.


## 16 novembre — Alignement hébergé de PR161

Quatre fichiers exacts et trois ressources HTTPS comparées ; cible/base isolées et configuration qualifiées, autorisation directe consignée. Deux refus sur les nouveaux champs prouvent la validation PHP active, identifiant volontairement invalide empêchant toute écriture même avec une ancienne validation. Après navigation : 23 dossiers/toutes colonnes/propriétaires exacts, 205 fichiers préservés à l’installation, configuration/production intactes ; une seule ligne de refus attendue au journal, préfixe conservé. CONNECT normal, interface et deux Word contrôlés ; ancien brouillon restauré. [Preuves et réserves](interventions-proposees.md#préproduction).

## 16 novembre — Périmètre et sécurité des interventions

Panneau limité au profil Habitologue en Visite Globale ; champs facultatifs bornés, texte échappé, aucune nouvelle route/table ou modification de reports.php/contrôles de propriétaire. Inclusion client strictement booléenne et explicite ; tous les constats reliés doivent être uniques et retenus, sinon l’intervention entière reste exclue. Les préalables, justification et notes d’attentes restent dans l’expert. Réutilisation de VoiceField avec accord existant ; aucun accès Projet ou microphone réel. [Tests, preuves et réserves](interventions-proposees.md#qualification-locale).

## 16 novembre — Conservation après recette Attentes

Deux audits serveur en lecture seule confirment les 22 lignes/colonnes/propriétaires antérieurs exacts et un seul dossier fictif ajouté. La ligne source Terrain est intacte ; nouvelle ligne et propriétaire inchangés entre sauvegarde et réouverture. Code, ressources, journal, configuration et production exacts à ces relevés ; schéma inchangé hors avance normale du compteur. Déconnexion normale, accès serveur sans brouillon et restauration exacte du brouillon initial vérifiés. [Preuves et portée](attentes-ecoute-client.md#recette-complète-du-16-novembre). Aucun compte/droit ou stockage privé activé ; les constats datés suivants restent historiques.

## 16 novembre — Alignement hébergé de PR159

Fusion 58d6aab identique au candidat 73c4447 ; cinq fichiers exacts et ressources HTTPS comparées. Cible, base distincte, sas et configuration qualifiés ; autorisation directe consignée, aucune production. Contrôle après navigation : 22 dossiers/toutes colonnes/propriétaires exacts, configuration/production et 202 fichiers préservés ; une seule ligne de refus attendue au journal CONNECT, préfixe intact. SSO normal, interface et deux Word contrôlés ; ancien brouillon restauré. [Preuves et réserves](attentes-ecoute-client.md#préproduction). Difficultés de navigation cPanel, dossier déjà créé et encodage du contrôleur résolues avant livraison ; aucune donnée de dossier modifiée.

## 16 novembre — Portée du complément Attentes

Copie locale isolée fondée sur main fc77690, PR158 constatée fusionnée ; fichiers Terrain déjà modifiés dans l’ancienne copie conservés. Nouveau périmètre : panneau et aide à la décision, helper de reprise, styles limités, validation PHP facultative et tests. Aucun changement de reports.php, autorisation/propriétaire, secret, table ou migration. Les textes rendus utilisent les échappements existants ; aucune extraction IA ni conservation audio. Réserve préexistante des objets vides PHP consignée, sans affaiblir les assertions HTTP. [Revue sécurité/données et limites](attentes-ecoute-client.md#données-et-compatibilité).


## 2026-11-14 — Terrain horizontal, révision locale de PR158

Les constats utilisent les mêmes validations, textes échappés, liens HTTP/HTTPS, accord de dictée, outils photo et permissions du dossier. Seul le type de vue cadastre est ajouté à la validation PHP ; bornes et références inchangées. Capture de tuiles IGN à URL prédéfinies, sans cookies/referrer ni données du dossier dans les requêtes, lots bornés et délai 25 secondes ; image/date/source conservées dans le JSON privé. Changement de dossier/référence/lieu : résultat tardif ignoré. Les anciens fonds et repères restent fixes. La copie de structure exclut médias, lieux, textes et notes historiques. L’ancienne rubrique reste accessible dans Observations sans conversion ni nouvelle création.

202 tests client, 13 cas PHP, téléchargement, deux builds et 38 contrôles HTTP/MariaDB locaux réussis. Reprise navigateur sans brouillon, capture réelle et source/propriétaire conservés ; brouillon initial restauré avec empreintes identiques. Word natif lu sans réparation, 25 pages expert / 10 client en vue d’ensemble ; équivalence expert final et image finale vérifiées. Lecture protégée conservée, aucune nouvelle conversion PDF. Les preuves antérieures ci-dessous restent historiques. Aucune donnée réelle, identité, droit, hébergement ou activation privée modifiés. [Contrat et preuves](environnement-terrain.md).

## 2026-11-14 — Contexte extérieur, candidat local

Champ facultatif séparé, sans modification du tri, des identifiants ou repères des observations. Validation client des types/images, textes échappés, liens HTTP/HTTPS et photo PNG/JPEG bornée ; l'import refuse une structure invalide en conservant le brouillon. La lecture photo attend l'accord existant et un résultat tardif ne recrée pas un contexte supprimé ni ne rejoint un dossier remplacé. Le verrou existant bloque la sauvegarde pendant la lecture. La copie de structure retire tous les textes, lieux, liens, photos et références du contexte ; l'import complet conserve les champs inconnus compatibles et retire seulement le lien serveur.

38 contrôles HTTP/PHP/MariaDB locaux : stockage et téléchargement exacts, nouvelle session signée, copie indépendante, refus croisés et propriétaire source inchangé. Le navigateur local confirme sauvegarde/réouverture sans brouillon, sélection 2/9, suppression ciblée et largeur simulée de 390 px ; aucune erreur console observée. Quatre DOCX ouverts sans réparation, PDF convertis dans Word et 57 pages inspectées ; empreintes DOCX inchangées. Le premier contrôle de texte PDF a signalé les en-têtes répétés et le caractère de coupure d'URL de PDFium ; contrôle adapté à l'extraction, textes et pages rendues vérifiés sans perte.

Aucune écriture hébergée, configuration, identité, droit, migration, photothèque privée ou production modifiée. Une photo simple de contexte n'utilise pas encore l'éditeur ni l'API d'originaux privés ; ces fonctions existantes restent attachées aux photos d'observation. [Contrat, limites et preuves](environnement-terrain.md).


## 2026-11-13 — Édition des photos et quota des originaux, candidat local

Travail isolé sur `feat/rapport-photos-edition`, base PR154 fusionnée `e7302bc`. Copie JPEG avec recadrage/rectangle/flèche/texte et choix explicite, original et référence privée préservés. Application à la photo d’origine recontrôlée ; formats limités aux data URL JPEG/PNG/WebP, rendu canvas sans HTML de commentaire, source distante refusée. Bornes de l’éditeur et limites de preuve dans le [guide](photos-rapport-edition.md).

La réserve du quota est reproduite avec des résidus de crash synthétiques : l’ancien code accepte l’envoi à tort, le code corrigé le refuse. Le comptage réserve aussi les lignes sans fichier et le surplus physique d’un fichier altéré, refuse les liens et ne supprime rien. Tests PHP complets réussis (SQLite, concurrence, restauration, refus, routes HTTP hors base), ainsi que 186 tests Node et deux builds. Le test HTTP/MariaDB est arrêté avant lancement de la base : Docker Desktop ne démarre pas (socket local inaccessible). Une relance et une tentative de mise à l’écart de ce seul socket échouent sans le modifier ; aucun reset, purge ou configuration de Docker changé. Ce point ne vaut pas réussite de la recette MariaDB.

Navigateur local : annuler/rétablir, fermer sans appliquer, trois annotations, retour à l’original, reprise du brouillon dans un autre onglet et réimport JSON réussis ; origine des octets et présence exacte de la copie dans les deux Word vérifiées. Aucun Word natif/PDF, appareil physique, écriture hébergée, rôle ou transfert de propriétaire qualifié par ce lot. Stockage hébergé toujours désactivé, PR et revue humaines distinctes.

## 2026-11-13 — Correction des deux réserves de pagination vérifiée

PR154 sur `fix/rapport-pagination-exports`, source livrée `5bf8efe` : regroupement borné des constats client, photo/légende et conclusion de décision ; espacements resserrés uniquement dans la décision. Trois tests OOXML rouges avant correction, puis 176 tests et deux compilations réussis ; CI source réussie. Livraison de trois fichiers statiques avec sauvegarde et répétition du retour arrière sur copie privée. Les 20 dossiers (toutes colonnes et propriétaires), la configuration et les fichiers de production restent inchangés. Aucun SQL écrit, compte modifié, schéma migré ou original privé activé.

Word générés depuis la préproduction puis convertis en PDF par Word natif : 26 pages relues, expert 20 pages et client 6 pages. Les deux réserves sont résolues ; contenu et médias identiques à l’export antérieur, brouillon initial restauré par empreintes. Les textes et blocs dépassant une page restent soumis à la pagination Word. PR ouverte en brouillon, aucune acceptation humaine ni fusion créée. [Preuves et limites](partage-tests-et-stockage.md#correction-de-pagination--13-novembre).


## 2026-11-13 — Contrôle Word/PDF et réserves de pagination

Les deux DOCX générés en préproduction conservent les champs attendus ; les PDF sont obtenus par conversion native Microsoft Word, sans export PDF direct proposé par l’application. Le rendu empaqueté échoue faute de LibreOffice, puis le parcours Word et le rendu PDF fourni permettent l’inspection des 27 pages. Deux réserves restent ouvertes : conseil client isolé page 3, mention de décision expert isolée page 20. La synthèse actuelle ne comporte pas de signature et ne reprend que les deux constats sélectionnés. [Preuves, limites de la fixture et suite](partage-tests-et-stockage.md#contrôle-des-exports-word-et-pdf--13-novembre). Aucun code ou accord humain modifié.


## 2026-11-13 — Recette hébergée complète PR152

La recette entre les deux comptes fictifs existants utilise le `SessionManager` installé, le broker CONNECT et les API réels ; OAuth Drupal non rejoué. Import/sauvegarde puis réouverture sans brouillon local dans une nouvelle session réussis, source et dossiers antérieurs inchangés, refus symétriques lecture/téléchargement/écriture, comptes et navigateur restaurés. Écart documentaire relevé et expliqué : quatre collections de contrôles vides passent de `[]` à `{}` au rechargement ; contenu renseigné et médias identiques. [Détail, preuves et limites](partage-tests-et-stockage.md#recette-complète-entre-deux-comptes-fictifs--13-novembre). Aucun correctif de code ou de schéma nécessaire pour ce contrôle ciblé.


## 2026-11-13 — PR152 livrée en préproduction

Fusion `d8dad46`, artefact qualifié de `cea3177` promu sans reconstruction : huit fichiers installés et vérifiés, 188 préexistants préservés. Les 18 dossiers, toutes leurs colonnes et propriétaires sont identiques avant/après ; configuration privée et fichiers de production inchangés. Sauvegarde fraîche des fichiers/configuration/JSON relue et retour arrière applicatif répété sur copie séparée, sans restauration SQL. Aucune migration, compte, droit, donnée réelle ou activation d’original modifié. [Livraison, vérifications et réserves](partage-tests-et-stockage.md#préproduction).

Le script privé de déploiement a été adapté à Python 3.6 (`stdout/stderr=PIPE`) ; aucun code de l’artefact modifié. Le contrôle a d’abord arrêté la livraison pour des écarts existants : deux composants partagés antérieurs, relus et conservés à leurs empreintes exactes, plus huit variantes LF/CRLF normalisées sans réécriture. Les opérations restent bornées aux huit fichiers prévus. Menu/préférences, accès CONNECT, aperçu sans confirmation et téléchargement fictif sont contrôlés sur cible. La recette hébergée complète avec écriture et deux comptes était encore ouverte lors de ce contrôle initial ; elle est ensuite réussie dans la recette décrite plus haut.


## 2026-11-13 — Réconciliation de PR152 avec les originaux privés

Après fusion de PR150 dans `main` (`1978ab8`), résolution des conflits dans les imports et le verrou de sauvegarde de `App.jsx`, ainsi que sept documents. Les imports photo sont conservés ; l’enregistrement refuse à la fois un second envoi de dossier et une sauvegarde pendant un transfert d’original. Le maintien des saisies récentes et la relecture du contenu enregistré de PR152 restent intacts. Les autres fichiers de code des deux branches sont conservés sans réécriture. Le réalignement ne modifie ni donnée, droit, configuration hébergée ni statut d’activation des originaux. [Parcours et limites](partage-tests-et-stockage.md).

## 2026-11-13 — Dossier complet et copies de structure

Le fichier signalé correspond au générateur de structure fictive, qui retire volontairement les textes et médias. Diagnostic réel en lecture seule : aucun contenu complet retrouvé pour ce compte dans la base actuelle et la sauvegarde privée PR149 contrôlée ; aucune prétention de récupération depuis d’autres sources.

Le correctif réutilise les permissions de lecture de `reports.php` pour la pièce jointe complète ; l’export délégué par habilitation reste distinct. Aucun droit, configuration hébergée ou migration modifié. Import confirmé sans `onlineReportId` afin de ne pas viser le source ; références métier et images conservées. Rejet d’un résumé seul et d’entiers non éditables sans perte ; octets du téléchargement jamais réencodés. Après écriture, relecture et empreinte avant accusé ; une saisie pendant l’envoi reste locale et est signalée. [Contrat et preuves](partage-tests-et-stockage.md).

## 2026-11-13 — Originaux privés, candidat local

Nouvelle route `photo-originals.php`, service indépendant `photo-original-store.php` et migration 003 additive. Le client conserve les données existantes ; le navigateur ne reçoit aucun chemin privé. Le propriétaire courant est vérifié avant traitement, sous le verrou puis dans la transaction d’insertion ; les autres comptes et l’administrateur non propriétaire sont refusés. Le sas et la révocation existants sont réutilisés sans modification. Aucun accès organisationnel ou transfert ajouté.

Les tests PHP/SQLite et HTTP/MariaDB isolés couvrent immutabilité, contrôle des octets, refus inter-comptes, quota concurrent, sauvegarde/restauration et conservation des propriétaires. La recette du navigateur utilise une mire fictive et des tickets locaux ; elle ne vaut pas recette OAuth/CONNECT hébergée. Le proxy de démonstration conserve le Host initial afin de respecter le contrôle Origin ; le serveur produit n’a pas été assoupli. [Preuves et réserves](photos-originales-et-annotations.md#développement-local).

## 2026-11-13 — PR149 installée en préproduction

Promotion de quatre fichiers statiques du paquet qualifié, après fusion dont les arbres Rapport/partagés sont identiques. Sauvegarde des fichiers/configuration et retour arrière répété en copie privée ; sauvegarde des 17 dossiers relue. Empreintes hébergées contrôlées, lignes intégrales et propriétaires conservés ; configuration privée et fichiers de production inchangés. Entrée CONNECT et reprise du brouillon existant contrôlées, sans modification de ses champs. Recette fonctionnelle complète hébergée encore ouverte. [Livraison, preuves et limites](lot-0-observations.md#livraison-du-13-novembre-2026).

## 2026-11-12 — Lot 0 Observations, intégration locale

Ordre commun sans identifiant remplacé, numéro stocké ni migration ; vues et client filtrés après tri. Les 135 tests Node et les deux builds complets passent après corrections, déplacement réel et aller-retour JSON contrôlés ; DOCX expert/client inspectés en OOXML sans fuite constatée dans la fixture. Les rendus Microsoft Word (15 pages expert, 5 client) et la reprise dans un nouvel onglet sont contrôlés. [Preuves, périmètre et limites](lot-0-observations.md#qualification-réalisée-par-codex). La PR #148 et sa qualification antérieure restent distinctes.

## 2026-11-12 — Lot Habitologue local

Profil métier explicite, sans modification de sécurité ; ancien parcours conservé. Restitution échappée et liens HTTP/HTTPS intégrés ; filtrage client vérifié dans les deux Word fictifs et leurs rendus. 123 tests Node, 27 contrôles PHP, deux builds et recette navigateur locale réussis. Aucune qualification hébergée du candidat. [État réel et réserves](profil-habitologue.md).


## 2026-11-12 — Photos : originaux privés et compression non activée

Aucune compression destructive n'est active : l'import garde `src` octet-identique tant que les originaux privés du dossier en ligne ne sont pas implémentés et qualifiés. Le module de compression est testé (12 tests) mais isolé ; ses essais sur images synthétiques sont ceux du candidat initial, sans conservation d'original. Aucun changement de consentement photo, de sécurité, d'authentification, de propriété, d'API ou de limite. Le [cadrage des originaux et annotations](photos-originales-et-annotations.md) relève les risques (accès inter-comptes, administrateur, sauvegarde des fichiers hors SQL, copie vers un autre propriétaire) ; les besoins d'originaux privés et d'annotations sont confirmés, leur implémentation et leurs paramètres restent à préparer. [Module isolé](compression-photos.md).

## 8 novembre 2026 — Menus de Rapport et de RGA

Le candidat désactive Missions sur l’accueil et la carte RGA. Dans la carte intégrée, « Mes projets » s’ouvre toujours depuis le menu parent. Rapport conserve son formulaire de mission sur la même origine et produit les lettres et les ordres des quatre prestations. [Recette du périmètre](../../avereo-platform/docs/protocole-missions.md#applications-qui-génèrent-des-missions).

## 2026-11-06 — Correctif RGA livré

Le seul fichier `rga/workspace.js` est remplacé après fusion de PR #122 et accord explicite. L’ouverture depuis la carte intégrée, la fermeture, la réouverture et le nouvel essai après rechargement complet sont vérifiés sur la préproduction. Les contrôles complets de conservation réussissent. [Livraison et recette](../../avereo-platform/docs/livraison-mon-espace.md).


## 2026-11-06 — Recette hébergée du menu et correction RGA locale

PR #121 est déployée. Le lien Mes projets de la page RGA ne réagit pas au fragment reçu après chargement de la carte intégrée. Le correctif local traite `hashchange`, conserve les autres paramètres et n’écrit aucune donnée de projet. Reproduction en échec puis 22 contrôles du menu réussis, compilation et revue du navigateur local effectuées. Il attend sa propre autorisation de livraison. [Livraison et réserves](../../avereo-platform/docs/livraison-mon-espace.md).


## 2026-11-04 — Révocation des comptes CONNECT

Le sas vérifie la date de révocation de la projection privée. Les écritures de dossiers utilisent le verrou partagé. Le contrôle d’identité et de propriété des dossiers est conservé. Aucun changement de payload ou de schéma Rapport.


## 2026-11-02 — Qualification locale des essais temporaires

La suspension CONNECT ne réévalue pas les cookies déjà délivrés aux applications. Un contrôle de politique privée est préparé dans les sas ; RGA doit conserver l’identité signée. Les essais HTTP isolés et leurs limites sont décrits dans le [contrat](essais-temporaires.md). Aucune preuve hébergée créée par ces essais.


## Plans et repères — candidat local du 2 novembre

Après fusion des PR #93 et #95 par le responsable, la branche de la PR #94 est
réalignée sur `main` (`a7fa3cb`). Le seul conflit porte sur `decisions.md` :
les décisions relatives aux repères et à l'application RGA distincte sont
toutes deux conservées. Les ajouts/retraits des onze fichiers de code de la
PR #94 sont identiques à ceux de son candidat initial `cee43b7` ; le code
de dictée, les droits RGA et les reprises Géorisques de `main` sont conservés.
Les 98 tests Node, 12 contrôles PHP des plans, 8 contrôles du sas RGA,
la syntaxe PHP, le build authentifié et le contrôle du socle passent.
Les recettes visuelles antérieures restent attachées au candidat initial ;
ce réalignement n'est pas une nouvelle recette hébergée ni un déploiement.

Images PNG/JPEG incorporées au dossier, sans URL distante, SVG actif ni publication des plans du Cricq dans les assets. Types, tailles, dimensions, identifiants et coordonnées sont bornés ; les références orphelines et doublons sont refusés explicitement. Le serveur vérifie aussi les octets et dimensions réels. Les contrôles de rôle et de propriété de `reports.php` restent inchangés. Le Word incorpore les repères au rendu dérivé ; la synthèse client filtre aussi les légendes. Les originaux et les dossiers hébergés ne sont pas modifiés. [Contrat et critères](reperage-observations.md).


## Saisie vocale et sauvegarde explicite — préproduction du 2 novembre

Après fusion de la PR RGA #92, la branche de la PR #93 est réalignée sur
`main` (`069e2c5`). Les trois conflits portent uniquement sur le changelog,
les exigences et cet audit ; les sections des deux lots sont conservées.
Les 86 tests Rapport, les 8 contrôles du sas RGA et les 17 contrôles HTTP
passent. Le build authentifié reproduit exactement le HTML et le JavaScript
du paquet RGA/dictée déjà livré ; quatre fichiers PHP ne diffèrent que par
les fins de ligne. Cette résolution ne remplace pas les preuves hébergées
du paquet installé et ne déclenche aucune nouvelle livraison.

Extraction du mécanisme SpeechRecognition existant vers `VoiceField.jsx` afin de le réutiliser dans la décision et les livrables. Aucune nouvelle bibliothèque, clé, intégration IA, permission accordée automatiquement ou configuration serveur. Les autorisations du navigateur et l'accord métier restent nécessaires. Seul le texte rejoint les champs du dossier ; aucun fichier audio n'est ajouté au rapport.

Le bouton d'attente appelle le stockage de brouillon existant, sans appel réseau de sauvegarde. Erreur de stockage simulée contrôlée sans fausse confirmation ; retrait de l'accord et démontage arrêtent le contrôleur. Un accès au microphone résolu tardivement ne relance pas un ancien contrôleur. Voix testée par simulation locale seulement ; matériel et service réel non qualifiés. Les essais hébergés du candidat conservent le contenu des deux maisons, hors horodatage de sauvegarde. [Spécification et réserves](aide-decision-demo.md#saisie-vocale-et-enregistrement-explicite-des-attentes).



Candidat fonctionnel `63ec279` installé sur [Rapport préproduction via CONNECT](https://connect-preprod.avereo.fr/?app=rapport), après accord explicite. Sauvegarde fraîche des 148 fichiers et de la configuration privée ; installation/restauration répétée sur copie privée, puis trois fichiers livrés et 147 fichiers préexistants conservés. Configuration inchangée, aucune migration ni écriture SQL de livraison. Les reçus sont rattachés à `finalisation20261102.exportInput20261102` dans le suivi canonique.

Tilleuls et Cricq : confirmation « Enregistrer cette attente », reprise après rechargement, sauvegarde/réouverture serveur et conservation de toutes les données métier contrôlées (seul `updatedAt` évolue). Quatre DOCX hébergés valides ; textes et médias des deux Tilleuls identiques à la présentation, synthèse client Cricq identique. L'expert Cricq reflète des modifications antérieures de localisation, risques, cadastre, terrain et urbanisme ; ses notes détaillées terrain/urbanisme ont été remplacées ou vidées avant cette installation. Copie récente préservée, arbitrage de contenu demandé au responsable. Les quatre fichiers de présentation restent inchangés. Brouillon initial du navigateur restauré exactement avant nouvel enregistrement local.

Microphone et service vocal réels à essayer avec le responsable ; les essais vocaux antérieurs sont simulés. Contrôles micro présents et cohérents avec l'accord enregistré, sans nouvel accord ni permission micro accordée par l'agent. Revue métier et validation humaine restent distinctes ; aucun merge ni production.

## 2026-11-02 — Candidat de droits RGA distincts

Sas RGA indépendant du sas Rapport, contrôles sur les composants cartographiques et tests HTTP réels avec données fictives. Le diagnostic Géorisques ci-dessous reste valable et ne décrit aucune correction API livrée. Les essais de ce candidat et la version hébergée sont distingués dans le [contrat RGA](../api/rga.md) et le suivi canonique.


## Diagnostic Géorisques du 2 novembre

Le contrôle réseau constate une coupure avant réponse dans le navigateur et
des résultats intermittents depuis le poste et o2switch. Le relais préparé
n'est pas retenu ni livré : son efficacité n'est pas établie. Aucun changement
d'authentification, de configuration, de données ou de code applicatif.
[Constats, limites et reprise](../api/georisques.md#diagnostic-de-disponibilité--2-novembre-2026).

Le complément local suivant ajoute des reprises bornées dans le client commun
et conserve les risques datés lors d'un échec au même point. Aucun relais PHP,
secret, permission, stockage ou flux de données externe supplémentaire. Les
tests distinguent interruption suivie d'un succès, échec persistant, réponse
invalide, quota, annulation et déplacement du bien. Les essais réels restent en
échec intermittent ; ne pas confondre ces contrôles simulés avec une correction
du fournisseur ou une livraison hébergée. [État actuel](../api/georisques.md#correctif-local-du-2-novembre--récupération-et-conservation).

## Lot RGA du 2 novembre

La correction de superposition réutilise les mêmes 97 fichiers, sans modifier
leurs géométries. Inverse Lambert-93 comparé à PROJ sur cinq points ; décodage
des anneaux et absence de mutation contrôlés. Leaflet est servi localement.
Les nouvelles tuiles de données ne transportent aucun contenu de dossier ; les
requêtes IGN portent seulement le secteur visible. La livraison incrémentale
vérifie le manifeste de la version précédemment installée avant sauvegarde.

100 fichiers source inventoriés, dont 97 données géographiques avec SHA-256 vérifié au build. Seules les pages PHP passent par le sas ; aucun dossier client dans les assets. Le résultat géométrique simplifié est distinct de Géorisques et du diagnostic. Transfert même origine/fenêtre/point, dates contrôlées et brouillon protégé par confirmation. `connect/gate.php` hébergé diffère du dépôt et reste hors du lot. [Contrat, sources et limites](../api/rga.md).

## Corrections du 1er novembre

Deux changements de présentation dans `App.jsx` : libellé de complétude avec rappel de revue métier et message conditionnel des deux accords. Les booléens d'autorisation, le calcul, la persistance, l'API et la génération Word restent identiques. Les sources privées des maisons conservent observations, images, annexes et écoute ; seuls l'analyse, les recommandations, le contexte urbanisme du Cricq et les marqueurs de calendrier sont préparés pour mise à jour. Aucun dossier privé ou renseignement personnel dans Git.

Après rétablissement des accès, la matrice locale des quatre accords et le rappel à 100 % réussissent. `9ce22fd` est livré après sauvegarde des 31 fichiers et de la configuration privée, avec installation/restauration répétée sur copie. Deux fichiers remplacés ou ajoutés, 30 conservés ; arbre de 32 fichiers et configuration vérifiés avant puis après les essais. Les trois ressources publiques correspondent aux empreintes attendues, les refus anonymes sont conservés et AVEREO reste en maintenance.

Les deux copies DEMO sont mises à jour par l'API existante après export serveur frais : seuls les quatre chemins Tilleuls et sept chemins Cricq prévus diffèrent. Réouverture serveur et JSON exactement attendus ; identifiants, écoute, accords, observations, photos et annexes conservés. Quatre DOCX téléchargés du générateur hébergé, 56 pages rendues et identiques aux préparations relues ; médias identiques. Aucun changement de schéma ou de configuration. La session de 30 minutes nécessite une relance CONNECT, contrôlée sans changement de droits ou de réglage. Les preuves du 30 octobre ci-dessous restent rattachées à `9a4f414`. [Reprise et limites](reprise-demo-philippe.md).

## Audit du lot aide à la décision du 30 octobre

Les données `decision` sont saisies par le professionnel ; aucun appel IA, nouvelle dépendance ni accès externe. Les valeurs sont échappées dans les deux restitutions. L’API accepte le bloc optionnel après contrôle de forme et de volume ; ses contrôles de propriétaire/organisation sont conservés. Les références absentes/ambiguës et incontournables omis sont signalés, sans supprimer les identifiants ni fabriquer un accord. Le JSON intégral garde les données même lorsque la catégorie technique masque la rubrique. Les cas privés et leurs photos restent hors Git. Voir les [critères de compatibilité](aide-decision-demo.md).

Contrôles du lot : 75 tests Node, 15 tests PHP, syntaxe API, build authentifié et CI réussis. Deux imports privés, modification puis conservation locale et JSON ; alerte d’omission constatée à l’écran. Le candidat `9a4f414` est ensuite livré en préproduction : sauvegarde de 28 fichiers et configuration privée, restauration répétée sur copie, six fichiers contrôlés. Deux nouvelles copies de démonstration sont sauvées et rouvertes par la liste serveur ; toutes les données importées sont conservées après la modification volontaire de calendrier. Word expert 17/26 pages, client 5/7 pages rendus et contrôlés. La livraison n’écrit pas en base ; la recette crée les deux copies attendues. Le script privé de livraison est adapté à Python 3.6 avant toute installation. Configuration, OAuth et production restent inchangés. La recette avec un second compte et la revue métier restent distinctes.


## Intégration des livrables du 24 octobre

L'écart d'affichage des listes importées est corrigé : la valeur conservée est
ajoutée aux options, sans reclassement. Les deux restitutions consomment le même
payload. Les images externes et schémas inconnus sont rejetés à l'export ; seules
les images bitmap data URI sont incorporées. Aucun appel IA ou document externe.
Les photographies/risques/Ubakus du Cricq restent dans le JSON privé, pas dans le
bundle commun. API, configuration privée et droits inchangés. Le catalogue
pédagogique tiers conserve les crédits ; diffusion commerciale plus large à vérifier.
Les réserves de recette hébergée restent dans le point de reprise.

# Audit de la source Rapport

## Exemple importé et modèles éditoriaux du 24 octobre

Deux modèles locaux ont été préparés pour revue, sans changement du code ni
intégration au générateur. La recette locale Cricq révèle un écart de présentation :
les listes `piece`, `surface` et `gravite` ne représentent pas les valeurs libres
importées. « Non qualifiée » est conservé en JSON et dans le Word natif, mais
le sélecteur affiche « Mineure ». La correction doit préserver la donnée et
ne pas déduire une sévérité. Voir les preuves et la suite dans le
[point de reprise](reprise-demo-philippe.md#prochaine-action-exacte).

## État du lot démo au 24 octobre

L’interface de réouverture depuis la liste serveur est implémentée et livrée en préproduction, en réutilisant les opérations API existantes. Le RGA dispose d’un affichage explicite et les cartes d’origine sont empaquetées derrière CONNECT. Le lien de déconnexion flottant a été remplacé par une action d’en-tête, contrôlée sur écran large et étroit ; le brouillon le plus récent est repris entre les deux stockages. Ces écarts et leurs sources sont décrits dans le [point de reprise](reprise-demo-philippe.md) et l’[architecture](architecture.md). Le build authentifié et les 60 tests réussissent ; les empreintes livrées, la restauration et les refus anonymes sont vérifiés ; la recette authentifiée et la revue native Word restent à effectuer.

Les états du 16 octobre ci-dessous sont historiques ; la production du 23 octobre est enregistrée dans le suivi opérationnel. Aucune preuve antérieure n’est réattribuée au nouveau code.


## Passage en production après fusion de la PR #84

La [préparation du 16 octobre](../../../outillage/acces-preproduction/preparation-production-rapport-passeport.md)
confirme l'identité des sources exécutables avec `main`, l'ancienne version encore
servie en production et le plan ciblé de cinq écritures. Le point OAuth répond 503 ;
la récupération et le retour arrière Rapport restent à qualifier. Aucun comportement
applicatif ni statut de qualification fonctionnelle n'est changé par ce dossier.

## Préproduction du 16 octobre 2026

Les deux types de rapport, leur sauvegarde/relecture en ligne, reprise du brouillon, aperçus et exports JSON/Word sont contrôlés sur le candidat livré. Les données métier existantes et le brouillon initial sont conservés. Le [compte rendu transverse](../../../outillage/acces-preproduction/livraison-rapport-passeport.md) fournit les empreintes et limites exactes. Cette recette ciblée ne requalifie pas les services géographiques, photos, dictée ni le rendu natif Word ; les limites spécifiques de la matrice restent valables.


## Source et integrite

- Archive recue : `architecture-v1/avereo-app-rapport.zip` (exclue de Git).
- SHA-256 : `A54889BD6A11E58ADD977034970EA0BD39A591AD96098318D1E517FBDBFF27BF`.
- Contenu : 6 065 entrees, 70 242 196 octets decompressed.
- Chemins absolus, traversants ou hors destination : aucun.
- Source historique : `Rapport_AVEREO_Pro.txt`.
- Extraction d'audit : `.codex-imports/rapport-gemini-source` (exclue de Git).

Le ZIP est un snapshot AVEREO deja prepare, et non un export Google AI Studio brut. Il contient 6 018 fichiers sous `frontend/node_modules/` ainsi qu'un build `frontend/dist/`; ces fichiers ne sont pas importes. Le `frontend/src/App.jsx` du ZIP est identique au frontend de travail au debut de cette mission.

## Architecture initiale

- React 18, Vite 7 et JavaScript JSX apres mise a niveau de la chaine de build.
- Aucun backend Node.js, Firebase, Supabase ou service serverless.
- Stockage des brouillons dans IndexedDB avec repli `localStorage`.
- Appels navigateur directs vers BAN, API Carto IGN et Geoportail.
- Export JSON et document bureautique genere dans le navigateur.
- Aucun hook `preinstall`, `install`, `postinstall` ou `prepare` dans `package.json`.

## Constats

### Relief visuel sur fond cadastral

Les altitudes auparavant affichees seulement en grille sont maintenant
placees sur la carte aux coordonnees mesurees. Valeurs validees et libelles
de grille controles avant insertion dans les etiquettes ; ancien lieu et
donnees incompletes refuses. Pas de nouveau fournisseur, schema, secret,
dependance ou estimation hydraulique. Calcul et exports existants inchanges.
Recette et limites : [contexte du bien](../api/contexte-du-bien.md#altitudes-sur-le-fond-cadastral).

### Correction du point de visite

Le repere fixe ne permettait pas de corriger un geocodage decale. Le frontend
propose maintenant un ajustement explicite, sans modification implicite de
l'adresse ni perte des notes/photos. Les donnees de l'ancien point sont
invalidees ; un compteur de recherche ignore les retours obsoletes. Aucun
changement d'authentification, secret, base, fournisseur ou deploiement.
La procedure, les controles realises et limites sont centralises dans
[le contexte du bien](../api/contexte-du-bien.md#correction-manuelle-du-point-de-visite).

### Evolution 2 — ressources du batiment

Demande complementaire du 15 septembre : ouverture directe du bien, puis
report explicite par l'utilisateur qui confirme l'absence d'accord GoRenove.
Les acces actuels sont conserves. Aucun changement du code ni appel au
service de redirection RNB. Constat et conditions de reprise centralises dans
[`../api/ressources-batiment.md`](../api/ressources-batiment.md).

Perimetre : frontend Rapport uniquement, aucune modification de secret,
authentification, base ou deploiement. Liens ouverts sur action, routes HTTPS
et domaines autorises, parametres inutiles retires, notes echappees dans le
document. Aucun ID de batiment ou choix typologique automatique. Les anciennes
associations sont marquees a verifier apres modification du lieu sans perte
des notes. Donnees, risques, rollback et limites :
[`../api/ressources-batiment.md`](../api/ressources-batiment.md).

### Evolutions precedentes

Evolution 1 du 15 septembre : etat reversible par phase, conservation des
choix et de toutes les observations/photos, sans nouvel appel reseau ni
secret. Perimetre limite au frontend Rapport et a sa documentation. Le payload
conserve `enabled` et les controles ; aucune migration ni modification API.
Les exclusions sont affichees dans l'apercu et l'export. Une ancienne version
anterieure a ce lot ne comprend pas `enabled` : ne pas y reexporter un dossier
en supposant ses exclusions respectees. Conserver son JSON avant un retour
arriere. La recette et ses limites sont centralisees dans le
[workflow](../workflows/workflow-habitologie.md#recette-de-levolution-1).

Lot du 14 septembre : correction du bouton de risques qui ouvrait uniquement
le rapport externe et de la disparition silencieuse du bloc sans resultat.
Ajout des vues urbanisme et relief/orientation, erreurs explicites, reprise
JSON defensive et liens documentaires limites a HTTPS sans identifiants.
39 tests et build final passent ; vues, reprise du brouillon et apercu
verifies localement. Le controle a aussi corrige deux commandes de dictee
de l'etape Export non verrouillees sans accord pour Visite Globale.
Ni interpretation juridique automatique ni simulation des eaux pluviales.
Limites de qualification : voir [le bilan du lot](../api/contexte-du-bien.md).

| Niveau | Fichier/zone | Constat et impact | Correction | Statut |
| --- | --- | --- | --- | --- |
| IMPORTANT | ZIP, `frontend/node_modules/` et `frontend/dist/` | Dependances et build fournis dans la source, non reproductibles et trop volumineux pour Git. | Exclusion; installation par `npm ci`; build par Vite. | corrige |
| IMPORTANT | `frontend/src/App.jsx`, stockage des brouillons | Des donnees personnelles, photos et signatures peuvent rester dans le navigateur. | Mode hors ligne conserve et documente; persistance serveur authentifiee ajoutee; aucun jeton n'est persiste par le frontend. | mitige |
| IMPORTANT | `frontend/src/App.jsx`, import JSON | La source ne fixe pas une limite serveur et accepte des donnees utilisateur. | Limites cote frontend et API, controle de taille du corps et validation JSON. | corrige |
| IMPORTANT | `frontend/src/App.jsx`, apercu `srcDoc` | Des URLs d'images importees sont reinserees dans l'apercu; le cadre n'est pas sandboxe. | `iframe` sandboxee sans permission et politique `no-referrer`. | corrige |
| IMPORTANT | `frontend/src/App.jsx`, appels BAN/IGN | Dependances externes appelees directement par le navigateur, avec disponibilite et CORS hors controle. | Conservees pour le fonctionnement; documentees; proxy PHP a envisager si les conditions d'usage l'exigent. | accepte |
| IMPORTANT | `frontend/src/App.jsx`, rapport Georisques | Le bouton de rapport des risques de la source historique avait ete omis pendant la migration statique de juillet 2026. | Lien officiel retabli apres validation des coordonnees; seuls longitude et latitude sont transmis; tests unitaires ajoutes. | corrige |
| IMPORTANT | `frontend/src/App.jsx`, synthese Georisques | La consultation externe ne presentait pas les risques dans l'assistant et la recherche echouait entierement lorsqu'aucune parcelle n'etait retournee. | Endpoint JSON V1 public appele avec les seules coordonnees; synthese sourcee et horodatee; cadastre rendu non bloquant; indisponibilite explicite. | valide localement, a qualifier en environnement heberge |
| AMELIORATION | `frontend/src/reportClassification.js`, catalogue | Les categories historiques surchargeaient le choix de creation et Eau, Air, Terre, Feu avaient ete modelises a tort comme sous-categories exclusives. | Deux categories restent selectionnables; Visite Globale utilise le type d'habitation et affiche les quatre dimensions comme parcours ordonne commun; les modules historiques restent masques sans suppression. | a valider |
| AMELIORATION | `frontend/src/App.jsx`, `Visite Globale` | La phase `Ecoute` et ses accords etaient documentes mais absents du parcours fonctionnel. | Section conditionnelle ajoutee dans `Dossier`; donnees incluses dans le payload et le Word; photos et dictee bloquees sans leur accord. | valide localement, a qualifier via CONNECT |
| AMELIORATION | `frontend/src/App.jsx`, protocole Habitologie | Le fil Eau, Air, Terre, Feu etait informatif mais ne guidait ni les controles ni le classement des observations. | Points de controle par phase, observations rattachees et anciennes observations preservees dans `A classer`; export Word aligne. | valide localement, a qualifier via CONNECT |
| AMELIORATION | `frontend/package.json` | La source ne definissait aucun test unitaire frontend. | La suite `node:test` couvre notamment le catalogue visible, les modules masques, la preservation de Reception, la normalisation et les migrations des prototypes; le lint et les tests de composants restent a definir dans la strategie globale. | mitige |
| INFORMATION | `Rapport_AVEREO_Pro.txt` | La source historique presente un encodage mojibake. | La refonte JSX corrige l'affichage et reste la cible. | corrige |
| INFORMATION | `frontend/package.json` | Vite 5 exposait des alertes de dependances de developpement. | Passage a Vite 7 et plugin React 5. Au 11 septembre 2026, `npm audit --omit=dev` est sans alerte; l'audit complet signale `browserslist` et `baseline-browser-mapping`, a traiter en dette non bloquante. | mitige |
| IMPORTANT | `frontend/public/api/`, mode local | Une faute de mode aurait pu activer le jeton administrateur hors local. | Modes stricts; `api_token` exige `environment=local` et un hote `.localhost`. | corrige |
| IMPORTANT | `frontend/public/api/`, schema | Le schema ne doit pas etre cree par le compte runtime. | DDL retire de l'API; migration versionnee appliquee separement. | corrige |
| IMPORTANT | `frontend/src/App.jsx`, export | Une source image importee pouvait etre interpolee dans le document HTML. | Seules les images `data:` bitmap conformes sont integrees; les autres valeurs sont echappees ou ignorees. | corrige |
| IMPORTANT | Entree publique Rapport | L'OAuth Rapport seul permettait de contourner le portail CONNECT. | `index.php`, l'OAuth applicatif et l'API metier exigent un cookie issu d'un ticket CONNECT HMAC court et a usage unique; seul le healthcheck reste public. | a qualifier en preproduction |
| IMPORTANT | Routage Apache des assets | O2Switch reecrivait les fichiers JS/CSS vers `index.html`, produisant une page blanche avec `nosniff`. | Exclusion explicite de `assets`, `api`, `auth` et `connect` avant le fallback SPA. | valide en preproduction |
| IMPORTANT | Qualification locale CONNECT | Le catalogue Docker ouvrait une page Rapport simulee et ne qualifiait donc ni le vrai sas, ni le frontend, ni l'API Rapport. | Mode `gateway-up` propre a Rapport, secret local ignore, surcharge Compose limitee a Rapport et restauration explicite du placeholder. | corrige |
| IMPORTANT | Cookie du sas local | Le cookie et la redirection imposaient HTTPS meme sur `127.0.0.1`, rendant la vraie application inaccessible depuis CONNECT Docker. | HTTP local et cookie non-`Secure` autorises uniquement avec `environment=local`; HTTPS et `Secure` restent obligatoires hors local. | corrige |

## Controle des secrets

### Qualification du lot ecoute et localisation des 12 et 13 septembre

- Les nouveaux choix de protocole sont vides ; les sujets explicites de
  l'ecoute suggerent des controles, les choix manuels restant prioritaires.
  Les anciens booleens sont preserves. Aucun texte client n'est transmis a
  un modele IA ni utilise pour une inference automatique.
- La carte IGN charge uniquement les tuiles du secteur consulte, avec
  `referrerPolicy: no-referrer` : ni nom, ni email, ni notes. Le service
  externe recoit la requete reseau du navigateur et peut en deduire le secteur.
  Leaflet est livre localement, sans script tiers charge depuis un CDN.
- Les confirmations besoin/lieu sont des mentions de travail, pas des
  signatures electroniques. Leur modification invalide la confirmation liee.
- L'ancien fond noir est resolu dans l'integration directe : plan, parcelles
  et photographies aeriennes observes dans le navigateur integre sur un lieu
  public nantais. La parcelle peut rester absente du resultat API Carto meme
  lorsque les tuiles cadastrales sont visibles : aucune reference n'est inventee.
  Restent a qualifier : hebergement et coupure reseau pendant une visite.
- Audit npm : aucune vulnerabilite de production ; les deux alertes de
  developpement deja referencees dans DT-RAP-09 restent hors perimetre.
- Aucun changement d'authentification, de secret, de base ou de workflow de
  deploiement dans ce lot.

Aucune cle Gemini/Google, cle Firebase/Supabase, cle privee, valeur de mot de passe ou jeton reel n'a ete detecte dans les fichiers applicatifs audites. Les references `secrets.*` des workflows sont des noms de secrets GitHub, pas leurs valeurs.

## Ecart d'instructions resolu

Les anciens `AGENTS.md` applicatif et plateforme imposaient une V1 statique sans backend ni MySQL. Le proprietaire a confirme le 13 juillet 2026 l'evolution d'architecture. Les instructions ont ete adaptees pour autoriser l'API PHP, MySQL, OAuth et le gateway HTTP local tout en conservant l'isolation applicative.

## 6 novembre 2026 — Menu de compte commun

L’en-tête Rapport réutilise le menu et conserve la sauvegarde avant déconnexion. RGA autonome reçoit le même menu et une sortie qui expire seulement le cookie RGA ; la carte intégrée masque le menu redondant.

Le périmètre transverse est demandé explicitement par le responsable. [Contrat commun](../../avereo-platform/docs/fonctionnalites-communes.md) et [preuve du lot](../../avereo-platform/docs/qualification-mon-espace.md). Aucune migration, modification de secret ou de droit ; tests sur données fictives.

## 6 novembre 2026 — Extension de PR #121

Mes projets revient à la liste native avec sauvegarde du brouillon avant sortie. Les préférences proposent le format expert/client pour les nouveaux rapports uniquement. RGA conserve ses points repérés et ses réglages dans des espaces de stockage locaux distincts de Rapport ; les résultats de risque sont consultés à nouveau à l’ouverture.

Les contrôles actualisés sont dans la [qualification transversale](../../avereo-platform/docs/qualification-mon-espace.md). Les preuves précédentes restent attachées à leur candidat.

## 2026-11-06 — Identité du livrable

Raccordement au nom et au logo officiels partagés, demandé transversalement par le
responsable. Les contenus, protocoles, calculs, dossiers et accès restent inchangés.
[Contrat et preuves locales](../../avereo-platform/docs/identite-livrables.md).

## 2026-11-07 — Bloc d’entreprise provisoire

Le responsable fournit les informations de société en formation. L’export ajoute
les lignes non vides du profil commun sous le logo ; données métier et stockage
inchangés. Les champs futurs sont préparés sans formulaire d’administration.
[Preuves actuelles et réserves](../../avereo-platform/docs/identite-livrables.md).

## 7 novembre 2026 — Module Missions en recette locale

La fiche ouverte fournit client, site, référence et date. Le reporter met à jour le formulaire. Les deux restitutions Word, dans chacun des deux types de rapport testés, conservent la séparation entre données expert et synthèse client. [Recette commune](../../avereo-platform/docs/preparation-missions.md).

## 2026-11-08 — Modèle commun

L’éditeur raccorde sa copie JSON et sa sauvegarde en ligne. RGA garde sa sortie propre et son dialogue de sauvegarde du point. [Modèle partagé](../../avereo-platform/docs/modele-affichage.md).

Rapport affiche directement l’accueil ou le contenu de l’étape sous le bandeau commun.

## 9 novembre 2026 — Recherche et sélection

Le contrôle HTTP utilise des comptes fictifs distincts, un dossier situé au-delà des cinquante derniers et des recherches littérales. Le contrôle Chrome vérifie le retour au panneau de confirmation, l’export, l’annulation et l’ouverture. [Parcours](../README.md#retrouver-un-rapport-en-ligne).

Dans l’éditeur, le pied de page rassemble Mon compte, Précédent et Suivant sur une ligne. Les sauvegardes restent dans le bandeau supérieur.

## Habilitations par organisation — candidat local

Le candidat ajoute un export délégué en lecture seule pour les dossiers dont le rattachement est vérifié. [Périmètre et recette](../../../docs/administration-acces-exports.md).

## Interruption du téléchargement délégué

Dans la version de préproduction de la PR #140, une erreur de transport remonte directement dans le panneau d’export. Le correctif local affiche un message français qui invite à consulter les téléchargements puis à relancer manuellement si le fichier manque. Le [test Chrome](../tests/organization-exports.browser.mjs) simule une interruption, contrôle la réussite du clic suivant, le contenu du fichier, le refus après retrait du droit et la conservation du brouillon.

## 18 novembre — Correction de pagination des interventions

Correction ciblée livrée et qualifiée en préproduction : voir [le périmètre et la qualification](interventions-proposees.md#18-novembre--correction-de-pagination-des-interventions). Réserve levée après lecture native des deux Word et des 51 pages PDF ; textes, médias et propriétaire conservés. Revue humaine de la PR169 et production restent distinctes.

## Fermeture de l’aperçu — candidat local du 18 novembre

Le bandeau commun utilise des popovers dans la couche supérieure du navigateur. Il peut masquer la croix de l’aperçu, qui était une simple superposition. Le test navigateur reproduit l’interception du clic avec le bandeau réel sur quatre tailles d’écran, de 320 à 1280 pixels. La correction de Rapport reprend le dialogue natif déjà utilisé pour les photos ; le bandeau commun reste inchangé.

Le bouton visible **Fermer l’aperçu** ferme la fenêtre et replace le focus sur **Aperçu**. Échap ferme depuis les commandes de l’aperçu. Après un clic dans le document intégré, **Maj+Tab** revient au bouton de fermeture puis **Entrée** ferme. Le document conserve son `sandbox=""` : aucun script ni accès supplémentaire n’est accordé pour transmettre ses événements clavier. La taille suit la fenêtre, la barre se replie sur écran étroit et le document défile dans son propre cadre.

Le test [report-preview.browser.mjs](../tests/report-preview.browser.mjs) vérifie les deux restitutions expert/client sur 1280×820, 640×450, 390×844 et 320×640 : clic accessible, Échap depuis les commandes, sortie clavier depuis le document, retour du focus, brouillon exact et absence de requête d’écriture. Les huit parcours passent ; 246 tests Node et compilation connectée réussis. Le HTML du rapport, les Word, données, API et droits ne changent pas. Ces preuves sont locales ; le correctif n’est pas installé en préproduction.

Revue locale sur [le dossier fictif complet](http://127.0.0.1:5214/fixture/) : Reprendre → Export → Aperçu. Ce service de revue écoute uniquement sur cet ordinateur et refuse les écritures serveur. Les données hébergées ne sont pas utilisées par ce service. La PR169 est fusionnée en `b9c9efb` ; son frontend est identique au candidat qualifié installé. La PR170 est réalignée sur main sans conflit et ajoute le [libellé professionnel CONNECT approuvé](../../avereo-app-connect/docs/profils-et-droits.md#libellé-analyse-globale--18-novembre).

**Cadrage** terminé, extension CONNECT confirmée ; **Développement local** qualifié ; **Préproduction** du nouveau correctif non livrée ; **Mise en production** non autorisée. Le [suivi canonique](<C:/Users/examg/OneDrive/Documents/AVEREO_2/preprod-acces-local/outillage/acces-preproduction/suivi-chantier.json>) porte `rapportV12CadrageProfils20261112.apercuFermeture20261118`.

### Recette humaine de la PR170

Sur les deux points locaux fictifs ci-dessus, sans connexion à un compte réel :

1. CONNECT → Mon profil : **Analyse globale**, Architecte, Maître d’œuvre et « À choisir dans chaque dossier » sont disponibles ; le choix fixe Habitologue n’est plus proposé.
2. Enregistrer **Analyse globale**, recharger puis rouvrir CONNECT dans une nouvelle fenêtre privée : retrouver ce choix. Sélectionner Architecte puis **Annuler la modification du profil** : le choix enregistré reste Analyse globale.
3. Mon compte → Gérer les comptes → Types de profils et droits → Créer un type : le **Parcours Rapport de référence** propose Analyse globale. Les noms des types déjà créés et leurs droits restent identiques ; un ancien nom libre Habitologue peut donc encore apparaître dans le catalogue.
4. Rapport → Reprendre → Export → Aperçu : le bouton **Fermer l’aperçu** reste visible, sur grand écran puis dans une fenêtre étroite. Fermer, rouvrir et vérifier le maintien du dossier et des textes.
5. Vérifier **Échap** depuis les commandes de l’aperçu ; après clic dans le document, **Maj+Tab puis Entrée** revient au dossier. Le focus revient sur Aperçu.
6. Options du livrable : répéter avec **Rapport expert détaillé**, puis **Synthèse client** ; parcourir le document et vérifier que le bouton reste accessible. Le service Rapport local refuse les écritures serveur ; ces tests ne remplacent pas la future recette CONNECT/Rapport hébergée.

## Livraison en préproduction de la PR170

Le 18 novembre, après tests et fusion humains, le responsable autorise CONNECT et Rapport en préproduction. La source qualifiée `9dfb105` et la fusion `d81ad24` ont le même arbre. Six fichiers sont installés : deux libellés CONNECT, trois assets et index Rapport. L’artefact Rapport qualifié est conservé sans reconstruction. Sauvegarde fraîche des interfaces et configurations vérifiée et restaurée sur copie privée ; anciens assets conservés. [Reçu de livraison](<C:/Users/examg/OneDrive/Documents/AVEREO_2/preprod-acces-local/outillage/acces-preproduction/archives/rapport-apercu-fermeture-20261118/livraison-preproduction/livraison.json>).

Les fichiers publics sont servis à l’identique. Nouvelle connexion native du compte fictif37 ; dans une nouvelle fenêtre privée sans brouillon initial, le dossier complet est rouvert depuis la liste serveur. Son JSON de 4 416 622 octets est exact et son propriétaire37 conservé. Les deux aperçus affichent la fermeture au-dessus du bandeau ; fermeture client au clic et expert par Échap réussies, retour au dossier observé. Aucun dossier serveur enregistré pendant ce contrôle. La préférence CONNECT existante, Architecte, reste inchangée ; Analyse globale est servi comme choix et parcours de référence. [Recette technique](<C:/Users/examg/OneDrive/Documents/AVEREO_2/preprod-acces-local/outillage/acces-preproduction/archives/rapport-apercu-fermeture-20261118/livraison-preproduction/recette-finale.json>).

Les 248 autres fichiers préexistants et configurations sont exacts. Les données des 19 tables CONNECT/Rapport sont comparées à l’instantané frais, hors comptes fictifs37/38 et nouveaux événements de recette ajoutés ensuite. Expiration et règle prolongées pour le seul compte fictif37 puis rétablies ; politique complète identique, catalogue et préférences conservés. La fenêtre privée créée pour le test est refermée. Le contrôle hébergé est réalisé sur ordinateur ; les scénarios mobiles locaux restent des preuves distinctes. Le focus n’est pas déterminable par l’accessibilité Windows et conserve sa preuve automatique locale. Les Word/PDF précédemment qualifiés restent suivis séparément, sans nouvelle génération par ce lot.

**Cadrage** approuvé ; **Développement local** validé et fusionné ; **Préproduction** livrée et recette technique réussie ; **Mise en production** non autorisée. Le [suivi canonique](<C:/Users/examg/OneDrive/Documents/AVEREO_2/preprod-acces-local/outillage/acces-preproduction/suivi-chantier.json>) porte le résultat courant. Cette mise à jour documentaire ne change aucun fichier applicatif et ne demande aucun redéploiement.


## 19 novembre — Planning par périodes

Mode optionnel sans dates, sans migration SQL, avec coordonnées explicites et import comme nouveau projet privé. Le calendrier existant, les droits et les données antérieures sont conservés. [Contrat, compatibilité, limites et recette](interventions-projet.md). Le contrôle hébergé reste distinct des tests locaux ; son résultat est enregistré dans le suivi canonique.

## 10 décembre 2026 — Identité de société

Écart volontaire de contenu imprimé : le profil commun [report-organization.json](../../avereo-platform/data/report-organization.json) reflète l’immatriculation du 19 novembre 2026. Les champs TVA et assurance restent vides et non imprimés. [Détail](../../avereo-platform/docs/identite-livrables.md).

## 16 décembre 2026 — Écritures et configuration de l’API

Toute requête d’écriture de l’API est refusée (`403 origin_refused`) lorsque le navigateur la déclare d’une autre origine, y compris un autre sous-domaine. En préproduction, ou lorsque `AVEREO_CONFIG_FILE` est défini, une configuration absente n’est plus remplacée par celle de la production. Contrôles : [tests/securite-http.py](../tests/securite-http.py). Aucun changement de données ni de schéma.
