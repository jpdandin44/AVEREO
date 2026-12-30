---
project: avereo-platform
document_type: delivery-record
title: Essais en production des livraisons 2.0.1 des 10 et 11 décembre 2026
status: active
version: git
created: 2026-12-11
updated: 2026-12-11
owner: jpdandin
tags: [livraison, production, cockpit]
---

# Essais en production des livraisons 2.0.1

Pièce de référence du suivi [suivi-livraisons.json](../data/suivi-livraisons.json), lu par le cockpit. Les livraisons elles-mêmes sont prouvées par leurs lancements GitHub ; ce document consigne les essais faits ensuite par le responsable, avec son compte. Il ne vaut pas validation d'un critère.

| Application | Date | Constat | Non essayé |
| --- | --- | --- | --- |
| CONNECT | 10/12 | Connexion réussie, avec ouverture de Passeport Immo | Création et suppression de comptes, non configurées |
| Rapport | 11/12 | Le responsable confirme que l'application fonctionne ; le détail des gestes n'est pas précisé | Exports d'organisation, photos originales, transferts |
| Passeport Immo | 10/12 | La liste des biens s'affiche | Affichage d'un document |

## Constats à suivre

- Passeport Immo : « Documents partagés avec moi » et « Mes revues de rapports » affichent une erreur. La liste des comptes CONNECT que lit le partage n'est pas encore produite en production. Son activation est reportée par le responsable.
- Rapport : les migrations de base 002 à 004 ne sont pas vérifiées en production. D'après le code, elles ne servent qu'à des fonctions désactivées par défaut ; l'état de ces réglages sur le serveur n'est pas contrôlé.
- Coupe : aucun essai consigné depuis sa livraison 2.0.1.
