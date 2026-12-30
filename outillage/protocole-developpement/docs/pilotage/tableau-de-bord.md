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
| Développement local | Rapport Light, contrôles et menu commun regroupés. Revue humaine en attente. |
| Préproduction | Non engagée |
| Mise en production | Non engagée |

- 10 applications construites et 17 entrées inventoriées, dont des écrans secondaires et intégrés.
- Le contrôle initial signalait 14 entrées. Après intégration du menu, aucune réserve de détection ne subsiste. Les tests de navigation utilisent une identité fictive.
- 43 tests du menu et des entrées, 21 tests du protocole et de son suivi réussis.

Revoir la PR unique nº 259 vers main et contrôler les conditions de recette avant toute livraison. Les CGU restent à publier. La disponibilité des pages, les autorisations et la révocation restent à vérifier en situation réelle.

https://github.com/jpdandin44/AVEREO/pull/259

## Historique du socle initial

| Étape | État | Prochaine action |
| --- | --- | --- |
| Cadrage | En cours | Examiner le cadrage et la règle de regroupement. |
| Développement local | À valider | Examiner la PR #75, la règle commune et les preuves locales ; aucune validation héritée du merge #73. |
| Préproduction | Non commencée | Choisir le projet pilote, qualifier la cible puis obtenir l’accord applicable. |
| Mise en production | Non commencée | Attendre la recette et l’accord exact ; contrôler et archiver après livraison. |

Aucune décision humaine ni livraison de ce socle n’est créée par la génération.
