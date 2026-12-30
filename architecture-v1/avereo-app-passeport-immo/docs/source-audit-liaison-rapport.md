---
project: avereo-app-passeport-immo
document_type: source-audit
title: Delta de la liaison privée Rapport vers Passeport Immo
status: active
version: git
created: 2026-12-08
updated: 2026-12-08
owner: jpdandin
tags: [passeport, rapport, audit, revue]
---

# Delta local du 8 décembre

L’audit historique `source-audit.md` conserve exactement ses octets approuvés. Le présent complément porte uniquement la liaison nouvelle ; il ne remplace ni cet audit ni le suivi canonique.

Le lot ajoute le canal contrôlé, le contexte de navigation éphémère et `connectAccount` issu de la session signée ; conservation, calculs et décision sur les Word restent dans les moteurs existants. La parité historique reste intégrale : cinq raccordements exacts et uniques sont déclarés dans [review-bridge-parity.json](../tests/review-bridge-parity.json), puis inversés avant les anciens contrôles. Aucune assertion sur les calculs, écritures ou anciens écrans n’est supprimée.

Tests locaux : origines/fenêtres/comptes/empreintes, refus d’une version retirée, réponse perdue et transfert réel entre fenêtres du cas fictif61 Mo, avec source et deux Word exacts. [Contrat, phases et limites hébergées](liaison-directe-rapport.md#candidat-local-20261208). Les décisions humaines et la production sont inchangées.
