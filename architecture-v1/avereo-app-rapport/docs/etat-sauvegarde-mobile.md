---
project: avereo-app-rapport
document_type: functional-contract
title: État visible de sauvegarde en ligne sur mobile
status: active
version: git
created: 2026-11-30
updated: 2026-11-30
owner: jpdandin
tags: [rapport, mobile, sauvegarde, app30-02]
---

# APP30-02 — état de sauvegarde

Le responsable demande le 30 novembre de développer APP30-02 en s’appuyant sur les traces de synchronisation. La [source humaine du débrief](<C:/Users/examg/Documents local/Habitologue/Opportunité_Connect/docs/synchros-philippe/suivi-2026-11-30.md#application>) reste gérée par Synchros. Le suivi opérationnel est `rapportV2Technique20261124.app30SaveFeedback20261130` dans le cockpit canonique.

## Constats et choix

Le bouton commun du bandeau supérieur déclenche déjà l’action native de Rapport. L’état détaillé se trouvait dans le panneau de sauvegarde en fin de page, peu visible après défilement sur téléphone. Un bandeau non modal, réductible et persistant est ajouté sous les commandes existantes. Il ne vole pas le focus, ne ferme aucun formulaire et ne disparaît pas après quelques secondes. Sa position utilise la hauteur réelle du bandeau commun ; aucune modification du composant partagé ou des autres applications.

Les traces filtrées du 30 novembre comportent trois POST `reports.php` en HTTP 200 (10:13:33, 14:33:17, 14:36:01 Europe/Paris), sans identité de compte ni corps de réponse. L’heure surveillée du compte ciblé ne comporte aucun changement détecté. Des GET d’authentification en 403 existent hors de cette fenêtre, sans cause ni attribution établies. Aucun diagnostic de session, de réseau, de capacité ou d’intégrité complète de Philippe n’est déduit. Ces traces motivent une confirmation visible et des erreurs accessibles, sans correction du stockage. L’analyse et les journaux restent privés dans `archives/rapport-surveillance-synchronisation-20261130/` du cockpit, hors de la PR.

## Comportement et critères

| Critère | Comportement attendu |
| --- | --- |
| SAV-01 | Global et Technique : l’envoi s’affiche sous les commandes, même après défilement. Anneau animé indéterminé pendant l’attente, y compris en mode réduit ; texte explicite, aucun pourcentage ni durée inventés. Le mouvement est désactivé si la préférence de réduction des animations est active. Après réponse API, le texte indique l’actualisation locale, puis le résultat est affiché. |
| SAV-02 | La réponse positive existante fournit observations/photos/plans relus côté serveur. Le bandeau confirme la **version envoyée** avec ces compteurs, dont zéro ; des compteurs absents ou invalides donnent une invitation à vérifier, sans réussite verte. |
| SAV-03 | Saisie pendant l’envoi ou après confirmation : les modifications restent dans le dossier et sont signalées comme restant à envoyer. Un nouvel envoi est explicite. |
| SAV-04 | Échec réseau/API/refus : erreur visible avec conseils de connexion/accès et copie JSON. Réessayer utilise le gestionnaire natif et son identifiant existant, sans relance automatique ni double envoi concurrent. |
| SAV-05 | Échec d’actualisation locale après réponse serveur : confirmation serveur conservée, avertissement distinct et invitation à garder le dossier ouvert/exporter le JSON. |
| SAV-06 | Réduire garde un accès à l’état ; aucune attente bloquant la saisie. Message accessible par rôle status/alert, texte et icône ; mise en page bornée sur petit écran, commandes d’au moins 44 px et masquage à l’impression. |
| SAV-07 | Changement de dossier/démontage : réponse périmée ignorée, y compris après attente de stockage local. Aucun nouveau champ métier, API, droit, propriétaire, SQL, média ou circuit Word/PDF. |

`onlineSaveFeedback.js` décrit les messages ; `OnlineSaveFeedback.jsx` leur présentation ; le gestionnaire existant `handleOnlineSave` conserve l’envoi et ses contrôles de génération. Les styles d’état sont préfixés pour éviter le conflit avec les anciennes barres de progression.

<a id="protection-de-fermeture"></a>

## Protection de fermeture

Complément demandé directement par le responsable : demander une copie locale minimale et prévenir le risque de perte avant de fermer l’onglet. La copie minimale retenue est le **fichier JSON du dossier, téléchargé puis déclaré récupéré par l’utilisateur**. Le clic sur un lien de téléchargement ne prouve pas l’écriture effective sur disque : une fenêtre demande de vérifier le fichier avant de confirmer. Un export refusé, annulé ou non confirmé ne crée aucun repère de copie.

| Critère | Comportement |
| --- | --- |
| FER-01 | Sur un dossier ouvert/récupéré, afficher le risque de perte et l’action de copie locale. La protection persiste sur l’accueil tant qu’une copie récente n’est pas confirmée. |
| FER-02 | Tentative de fermeture, rechargement ou navigation externe : demander la confirmation native lorsque la copie manque ou qu’un enregistrement/traitement est actif. Aucun téléchargement ni appel réseau dans ce gestionnaire. |
| FER-03 | La confirmation de récupération porte sur le snapshot exporté ; une nouvelle saisie, média, plan ou champ inconnu réarme l’avertissement. Un téléchargement ancien ne libère pas une version plus récente. Les horodatages et l’identifiant de copie serveur seuls sont ignorés. |
| FER-04 | La copie serveur et le brouillon automatique restent distincts du fichier local. Les contrôles d’export ordinaires sont conservés ; aucun droit accordé pour satisfaire la demande de copie. |
| FER-05 | Sur visibilité cachée, tenter la persistance du brouillon courant sans la présenter comme une preuve de copie indépendante. Les marqueurs de confirmation restent éphémères, sans clé JSON métier ni migration. |
| FER-06 | Avertissement lisible et dialogue utilisable sur mobile, clavier/Échap et retour au dossier. Aucune décision Word/PDF ni suppression de données ; envoi et photos en cours restent signalés. |

Limites vérifiées dans la [documentation Mozilla du navigateur](https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeunload_event) : le texte natif est générique, une interaction préalable est nécessaire et les fermetures forcées sur mobile peuvent ne pas déclencher l’événement. Le navigateur garde le dernier choix de sortie. Il n’est donc pas possible d’imposer absolument une sauvegarde avant tout arrêt ; l’application exige une confirmation de copie pour lever son avertissement et présente le risque en amont.

Le repère est conservé seulement dans l’ouverture courante. Recharger ou rouvrir le dossier peut redemander une copie, car le navigateur ne permet pas de vérifier qu’un fichier précédemment téléchargé existe encore. La comparaison des branches immuables est conservatrice et n’encode pas les médias à chaque frappe.

Contrôles du complément : quatre tests de protection/versions/événement, suite complète **293 tests**, construction en ligne. Recette fictive Global/Technique : avertissement natif de rechargement observé et annulation conservant la saisie ; téléchargement sans confirmation encore protégé ; rechargement autorisé après confirmation ; nouvelle saisie réarmant l’alerte ; export 403 simulé n’ouvrant aucune confirmation et gardant la protection ; fichiers JSON contrôlés avec médias/plans/champs inconnus exacts. Les événements après le rechargement autorisé ont un flux tronqué : l’absence de dialogue n’est pas déduite de ce flux, mais du rechargement réellement effectué. Aucune fermeture forcée d’Android qualifiée. Un style de notice mobile hérité a été isolé après le premier contrôle visuel.

## Quatre phases

| Phase | État et limites |
| --- | --- |
| Cadrage | APP30-02 choisi directement ; logs récupérés et analysés avec leurs limites. Bandeau non modal retenu pour la réalisation locale. |
| Développement local | Branche `feat/rapport-etat-sauvegarde-mobile`, basée sur `recette/rapport-pr221-preproduction` à `64f02bc4e8f1bb6fb4c672afd3722e5698002b4a`, afin de conserver la PWA PR219 et PR221 déjà hébergées. La PR ne porte que le delta APP30-02 ; ses dépendances ne sont pas fusionnées par ce lot. |
| Préproduction | APP30-02 non livré ; la recette locale ne vaut pas installation ni validation humaine sur l’hébergement. Les autres lots restent dans leur état propre. |
| Mise en production | Non engagée. Aucun merge, déploiement ou ouverture autorisé par la demande de démarrage. |

## Contrôles et revue locale

Tests Node ciblés : compteurs de confirmation, zéro plan, réponse incomplète, modifications récentes, distinction serveur/stockage local, erreurs et conseil de récupération. Suite existante : 293 tests réussis, y compris la protection de fermeture. Construction avec `VITE_ENABLE_ONLINE_SYNC=true`, avertissement Vite de taille existant. API PHP réelle et MariaDB temporaire : 60 contrôles réussis, notamment isolement des propriétaires, sauvegarde/relecture complète, refus d’une écriture tronquée et conservation de l’identifiant de reprise.

Recette navigateur sur dossier fictif, base locale jetable et source produit exacte : Global et Technique, écrans 390×844, 320×740 et bureau 1280×850. Message en cours après défilement, confirmation 12 observations/2 photos/1 plan, saisie pendant une latence fictive de huit secondes, avertissement puis nouvel envoi, réduction/réouverture, erreurs 503 simulées dans le routeur temporaire et reprise explicite. Aucun échec simulé n’est attribué au serveur de préproduction. Contrôle du JSON Global local/serveur identique ; copie Technique identique après import/envoi, hors horodatage et lien serveur natifs. Le défaut de style comprimant l’état en cours détecté au premier essai est corrigé et revérifié. Le débordement éventuel d’anciens éléments de page à 320 px n’est pas qualifié comme corrigé par ce lot ; le nouveau bandeau est mesuré dans les limites du viewport.

Entrée de revue locale temporaire : [compte fictif A](http://127.0.0.1:5202/fixture/), dossier **APP30-02-TECHNIQUE-FICTIF** et dossier global **TEST DOSSIER COMPLET**. Cette entrée utilise une identité et une base jetables sur cet ordinateur, sans accès CONNECT réel. Ouvrir un dossier, faire défiler puis utiliser « Enregistrer en ligne » dans le bandeau supérieur ; constater la confirmation, saisir une modification puis vérifier le besoin d’un nouvel envoi. Réduire et réafficher l’état. Les erreurs et latences sont des essais de l’agent, sans option cachée dans le produit à manipuler par le relecteur.

Les preuves privées sont dans `archives/rapport-app30-02-20261130/` du cockpit. Les sept modifications documentaires antérieures sont conservées hors du delta de cette PR. Aucun test réel sur le téléphone de Philippe, nouvelle revue humaine ou succès de son parcours complet annoncé. Les réserves R12-18/photos/Projet/thermique/liaison Passeport restent ouvertes.

Word expert/client exacts → relecture/corrections → validation des Word (auteur possible, second expert facultatif) → conversion manuelle du Word client approuvé → contrôle PDF → publication distincte conservé.
