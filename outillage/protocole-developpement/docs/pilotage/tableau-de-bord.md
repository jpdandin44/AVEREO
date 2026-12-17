---
project: protocole-developpement
document_type: generated-dashboard
title: Tableau de pilotage
status: active
version: git
created: 2026-10-03
updated: 2026-12-17
owner: jpdandin
tags: [cockpit, derive]
---


# Contrôles communs AVEREO

| Étape | Contrôle |
| --- | --- |
| Cadrage | Toutes les applications AVEREO et leurs entrées secondaires. |
| Développement local | Inventaire et contrôleur vérifiés. Revue humaine en attente. |
| Préproduction | Non engagée |
| Mise en production | Non engagée |

- 10 applications construites et 17 entrées inventoriées, dont des écrans secondaires et intégrés.
- 40 tests du menu et des entrées, 21 tests du protocole et de son suivi réussis.
- 14 entrées comportent des réserves historiques dans le relevé statique. Vérifier les contenus réels et traiter les écarts avant les passages concernés.

Examiner les contrôles et les réserves du manifeste. La PR commune dépend du correctif Light nº 257. Aucune livraison applicative.

## Historique du socle initial

| Étape | État | Prochaine action |
| --- | --- | --- |
| Cadrage | En cours | Examiner le cadrage et la règle de regroupement. |
| Développement local | À valider | Examiner la PR #75, la règle commune et les preuves locales ; aucune validation héritée du merge #73. |
| Préproduction | Non commencée | Choisir le projet pilote, qualifier la cible puis obtenir l’accord applicable. |
| Mise en production | Non commencée | Attendre la recette et l’accord exact ; contrôler et archiver après livraison. |

Aucune décision humaine ni livraison de ce socle n’est créée par la génération.
