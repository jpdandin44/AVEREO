---
project: avereo-app-projet
document_type: operation-guide
title: Consignation automatique des versions livrées
status: active
version: git
created: 2026-12-12
updated: 2026-12-12
owner: jpdandin
tags: [projet, cockpit, livraison, versions]
---

# Consignation automatique des versions livrées

**État : code proposé, non activé. Rien n'est installé sur l'hébergement.** Choix du responsable du 12/12/2026 : journal des reçus et relevé des versions installées.

## Fonctionnement

1. Une livraison réussie rédige son reçu (six champs contrôlés et le numéro de version facultatif, voir `.github/scripts/o2switch/recu.mjs`).
2. Le workflow « Journal des livraisons » l'écrit sur la branche `suivi/recus` (`recus.json`, dernier reçu de chaque application et de chaque cible ; l'historique des commits garde les précédents). Il s'exécute depuis `main`, sans secret ni accès au serveur.
3. Le publicateur du cockpit, déjà planifié toutes les cinq minutes, lit le suivi de `main`, les reçus et les fichiers `version.json` des sites. Il publie seulement si quelque chose a changé.

| Ce que montre le cockpit | Source | Limite |
|---|---|---|
| Lot déclaré par application et environnement | suivi de `main` complété par les reçus | ne décrit pas l'état du serveur |
| Version installée (numéro, commit) | `version.json` du site | paquets construits depuis le 09/12/2026 ; sinon « non relevée » |
| Écart entre les deux | comparaison du commit | signalé en réserve sur la fiche « installé » |

Un reçu n'apporte aucun accord ni validation : les fiches sont construites à partir des seuls champs contrôlés. Un reçu nouveau n'est retenu que si son lancement est un workflow `deploy-*` de ce dépôt, lancé à la main. Toute personne ayant le droit d'écriture sur le dépôt peut écrire sur `suivi/recus` : cette vérification limite ce risque sans le supprimer.

Les copies lues vont dans `<workDirectory>/livraisons/`. Les sources admises ne sont pas modifiées : un envoi manuel depuis le poste ne remplace donc pas les fiches de livraison. Si GitHub est illisible, la publication échoue et l'ancienne copie reste affichée, comme pour la collecte existante.

## Activation (accord du responsable requis)

Cette PR ne fournit pas les commandes d'activation sur l'hébergement : elles sont à préparer après fusion, avec sauvegarde, essai sur copie et retour arrière, comme pour les envois précédents.

1. Installer les fichiers du publicateur. Ajouter `development-deliveries.mjs`, et installer **`.github/scripts/o2switch/recu.mjs` lui-même** sous le nom `recu.mjs` (celui de `workflows/` n'est qu'un renvoi vers lui).
2. Compléter la configuration privée du publicateur :

```json
"deliveries": {
  "repository": "jpdandin44/AVEREO",
  "sites": [
    {"application": "rapport", "environment": "production", "file": "<dossier du site>/version.json"}
  ]
}
```

Une entrée par site à relever ; le chemin réel reste dans la configuration privée. Sans le bloc `deliveries`, le publicateur se comporte comme avant.

3. L'essai sur copie des envois précédents refuse toute fiche ajoutée hors de l'envoi : il doit admettre les fiches de livraison et de versions installées.
4. Le jeton GitHub du publicateur doit rester valable et lire les contenus, les références et les lancements de `jpdandin44/AVEREO`. **À VÉRIFIER** à l'essai.

**Retour arrière :** retirer le bloc `deliveries` puis republier la copie précédente.

## Hors périmètre

- Vision ne produit pas de reçu : elle n'apparaît que par le relevé de sa version installée.
- Un retour arrière ne produit pas de reçu : la fiche « installé » montre la version restaurée et signale l'écart.
- Les autres suivis (critères, projets hors livraison) passent toujours par l'envoi manuel.
- Une nouvelle application ajoutée à la chaîne demande de réinstaller `recu.mjs` sur l'hébergement, et son nom dans la liste du workflow « Journal des livraisons ».
