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

## Quatre phases

| Phase | État et limites |
| --- | --- |
| Cadrage | APP30-02 choisi directement ; logs récupérés et analysés avec leurs limites. Bandeau non modal retenu pour la réalisation locale. |
| Développement local | Branche `feat/rapport-etat-sauvegarde-mobile`, basée sur `recette/rapport-pr221-preproduction` à `64f02bc4e8f1bb6fb4c672afd3722e5698002b4a`, afin de conserver la PWA PR219 et PR221 déjà hébergées. La PR ne porte que le delta APP30-02 ; ses dépendances ne sont pas fusionnées par ce lot. |
| Préproduction | APP30-02 non livré ; la recette locale ne vaut pas installation ni validation humaine sur l’hébergement. Les autres lots restent dans leur état propre. |
| Mise en production | Non engagée. Aucun merge, déploiement ou ouverture autorisé par la demande de démarrage. |

## Contrôles et revue locale

Tests Node ciblés : compteurs de confirmation, zéro plan, réponse incomplète, modifications récentes, distinction serveur/stockage local, erreurs et conseil de récupération. Suite existante : 289 tests réussis. Construction avec `VITE_ENABLE_ONLINE_SYNC=true`, avertissement Vite de taille existant. API PHP réelle et MariaDB temporaire : 60 contrôles réussis, notamment isolement des propriétaires, sauvegarde/relecture complète, refus d’une écriture tronquée et conservation de l’identifiant de reprise.

Recette navigateur sur dossier fictif, base locale jetable et source produit exacte : Global et Technique, écrans 390×844, 320×740 et bureau 1280×850. Message en cours après défilement, confirmation 12 observations/2 photos/1 plan, saisie pendant une latence fictive de huit secondes, avertissement puis nouvel envoi, réduction/réouverture, erreurs 503 simulées dans le routeur temporaire et reprise explicite. Aucun échec simulé n’est attribué au serveur de préproduction. Contrôle du JSON Global local/serveur identique ; copie Technique identique après import/envoi, hors horodatage et lien serveur natifs. Le défaut de style comprimant l’état en cours détecté au premier essai est corrigé et revérifié. Le débordement éventuel d’anciens éléments de page à 320 px n’est pas qualifié comme corrigé par ce lot ; le nouveau bandeau est mesuré dans les limites du viewport.

Entrée de revue locale temporaire : [compte fictif A](http://127.0.0.1:5202/fixture/), dossier **APP30-02-TECHNIQUE-FICTIF** et dossier global **TEST DOSSIER COMPLET**. Cette entrée utilise une identité et une base jetables sur cet ordinateur, sans accès CONNECT réel. Ouvrir un dossier, faire défiler puis utiliser « Enregistrer en ligne » dans le bandeau supérieur ; constater la confirmation, saisir une modification puis vérifier le besoin d’un nouvel envoi. Réduire et réafficher l’état. Les erreurs et latences sont des essais de l’agent, sans option cachée dans le produit à manipuler par le relecteur.

Les preuves privées sont dans `archives/rapport-app30-02-20261130/` du cockpit. Les sept modifications documentaires antérieures sont conservées hors du delta de cette PR. Aucun test réel sur le téléphone de Philippe, nouvelle revue humaine ou succès de son parcours complet annoncé. Les réserves R12-18/photos/Projet/thermique/liaison Passeport restent ouvertes.

Word expert/client exacts → relecture/corrections → validation des Word (auteur possible, second expert facultatif) → conversion manuelle du Word client approuvé → contrôle PDF → publication distincte conservé.
