---
project: avereo-app-passeport-immo
document_type: source-audit
title: Écart de présentation AVEREO dans le devis
status: active
version: git
created: 2026-11-06
updated: 2026-12-10
owner: jpdandin
tags: [avereo, livrables, organisation]
---

# Écart de présentation AVEREO dans le devis

Les audits et matrices historiques approuvés restent figés. Cette annexe documente
l’écart **i**, demandé par le responsable pour les livrables de toutes les applications.

| Élément | Écart i | Conservation |
| --- | --- | --- |
| Source | Import du nom et du logo officiel communs | Aucune lecture des préférences ou rôles simulés |
| Devis PDF | Logo embarqué et nom commun dans le titre | Données, montants et mise en page native |
| Pied de devis | Nom fourni par la même source | Date et libellé Passeport conservés |
| Parité | Inversion des trois raccordements exacts | Comparaison complète au frontend historique ensuite |

Le [contrat commun](../../avereo-platform/docs/identite-livrables.md) porte la
configuration future par administrateur d’organisation. Elle n’existe pas dans ce
candidat et n’utilisera pas le profil de démonstration pour autoriser les écritures.

Quatre tests de pagination et le contrôle de parité réussissent. Un PDF réel de
démonstration est généré puis rendu : une page A4, logo présent, montants inchangés.
Le test témoin de divergence hors des substitutions doit continuer à être refusé.

## 2026-11-07 — Écart j, informations provisoires d’entreprise

Le responsable fournit les données de société en formation et demande la zone
d’immatriculation future. Deux raccordements précis sont ajoutés : import des
lignes d’entreprise, puis bloc de paragraphes sous le logo dans `PdfLayout`.
Le contrôle de parité inverse exactement ces deux ajouts avant les écarts antérieurs.
Les audits historiques et la matrice approuvée restent inchangés.

Le PDF de démonstration a été téléchargé de nouveau et rendu : une page A4,
quatre lignes complètes, montants inchangés. Champs vides omis, quatre tests PDF
et comparaison intégrale réussis. [Identité de référence et preuves datées](../../avereo-platform/docs/identite-livrables.md).

## 7 novembre 2026 — Module Missions en recette locale

Écart **k**. Le nom du client lié au bien dans Documents apparaît sur son estimation. La liaison utilise l’identifiant du bien actif et se réinitialise au changement de bien. La garde inverse exactement cinq substitutions, puis compare le reste du frontend à la source figée. Une altération étrangère a été détectée sur une copie. Les calculs et le stockage restent ceux du dossier. [Recette commune](../../avereo-platform/docs/preparation-missions.md).

## 10 décembre 2026 — Identité de société

Écart volontaire de contenu imprimé : le profil commun [report-organization.json](../../avereo-platform/data/report-organization.json) reflète l’immatriculation du 19 novembre 2026. L’estimation porte six lignes d’entreprise au lieu de quatre. Les champs TVA et assurance restent vides et non imprimés. La note figure ici parce que `source-audit.md` est une preuve approuvée, verrouillée par empreinte. [Détail](../../avereo-platform/docs/identite-livrables.md).
