---
project: avereo
document_type: runbook
title: Campagne de recevabilité de la préproduction
status: active
version: git
created: 2026-12-23
updated: 2026-12-23
owner: jpdandin
tags: [avereo, recette, preproduction, livraison]
---

# Campagne de recevabilité de la préproduction

> **Provisoire depuis le 25/12/2026 : la campagne ne bloque pas la production.** Lancée sur les machines de GitHub, elle est bridée par l'hébergeur. Elle tourne toujours et signale son verdict, mais la production repose sur la recette manuelle. Elle redeviendra bloquante à la bascule sur un VPS dédié (`RECEVABILITE_BLOQUANTE` à `true`, et retrait de `continue-on-error` dans la tâche Recevabilité).

Une préproduction n'est recevable que si un compte de test peut se connecter et utiliser les fonctions critiques de chaque application. La campagne le vérifie automatiquement. **Sans campagne réussie sur le commit de la préproduction, la mise en production est refusée** avant toute approbation ([contrôle de promotion](../.github/scripts/o2switch/verifier-promotion.mjs)).

## Quand elle tourne

- **Après chaque livraison globale en préproduction** : la tâche « Recevabilité » contrôle les applications du lot, sans nouvelle approbation. Elle ne tourne pas en production.
- **Seule**, depuis **Actions → Recevabilité de la préproduction** sur `main`. Elle contrôle alors les dix applications. Une livraison individuelle en préproduction doit être suivie de ce lancement pour pouvoir passer en production.
- **En calibration** (case cochée) : le commit publié n'est pas comparé et le lancement ne qualifie jamais la production. À utiliser pour régler le compte de test ou un nouveau contrôle.

## Ce qui est contrôlé

| Application | Contrôles |
|---|---|
| Toutes sauf UNI | `version.json` publié sur le commit de la campagne |
| CONNECT | connexion du compte de test par le parcours réel CONNECT → Drupal → CONNECT, session approuvée, profil, catalogue, déconnexion |
| Chaque application du lot | présence au catalogue du compte, ouverture par le ticket CONNECT, arrivée sur son site, page affichée sans erreur JavaScript |
| Rapport | ouverture de `rapport` et `rga` ; `rapport-light` signalé en réserve s'il manque au compte ; dossier créé, relu, retrouvé, modifié puis supprimé |

Une **réserve** est signalée sans bloquer. Un **échec** rend l'application non recevable. Si la connexion CONNECT échoue, aucune application n'est recevable.

L'hébergeur limite le débit par adresse : la campagne marque une pause entre deux appels et reprend jusqu'à quatre fois une réponse 429 ou 503, en respectant `Retry-After`. Un refus persistant est signalé comme tel.

Les données écrites portent la marque `RECETTE-AUTO` et sont supprimées en fin de contrôle, même en cas d'échec intermédiaire. Le rapport, sans identifiant ni contenu de page, reste 90 jours dans l'artefact `recevabilite-preproduction`.

## Compte de test et réglages

1. Créer un compte dédié dans l'identité de préproduction, par exemple avec une adresse `prénom+recette@…`. Ne jamais réutiliser un compte personnel.
2. Dans CONNECT de préproduction, l'approuver et lui donner les dix applications, dans une organisation de recette. Pour Rapport, le profil doit permettre lecture, écriture et suppression.
3. Dans GitHub, créer l'environnement `recette-preprod` : aucun relecteur, branche `main` exclusivement. Y enregistrer `RECETTE_IDENTIFIANT` et `RECETTE_MOT_DE_PASSE`. Ne pas les poser dans `lot-preprod` : la campagne déclencherait une approbation supplémentaire.

## En cas d'échec

Lire le tableau du résumé du lancement : il nomme chaque contrôle en échec. Un droit manquant au catalogue se corrige dans CONNECT, puis on relance la campagne seule. Une anomalie applicative se corrige par une PR, puis par une nouvelle préproduction.

## Limites

- Thermo, Drone, Recherche, Projet, Coupe, Passeport Immo, Vision et UNI ne sont contrôlés qu'à l'ouverture. Leurs parcours de données sont à ajouter dans [la campagne](../.github/scripts/recevabilite/campagne.mjs), application par application, après un lancement de calibration.
- La campagne ne remplace pas la recette humaine des écrans et des documents produits.
- Elle ne tourne jamais en production : aucune donnée de test n'y est écrite.
