---
project: avereo
document_type: documentation-index
title: Index workflows AVEREO
status: active
version: git
created: 2026-10-03
updated: 2026-12-18
owner: jpdandin
tags: [avereo, documentation, local]
---

# Index workflows AVEREO

Le [guide de livraison](../docs/livraison-o2switch-ssh.md#contrôle-des-dix-paquets-en-ci) décrit le contrôle des dix paquets sur les PR et sur `main`, la préparation privée d’UNI et le lancement manuel en préproduction. Les dix workflows individuels vérifient les protections GitHub. La [promotion privée d’UNI](../docs/livraison-o2switch-ssh.md#promotion-privée-en-production) exige le reçu et le fichier du même commit.

Les sources propres aux applications restent dans leurs sous-projets.
Le chantier local actuel est [Passeport Immo](../architecture-v1/avereo-app-passeport-immo/workflows/README.md).
TBD : inventaire global des autres applications ; il n’a pas été audité dans ce lot.

Le [protocole transverse](../outillage/protocole-developpement/skills/developpement-github-cockpit/references/protocole.md)
décrit le cycle local, préproduction et production. Le [guide du socle](../outillage/protocole-developpement/README.md)
décrit son installation utilisateur pour les différents dépôts.

La [preparation CONNECT et de sa migration d’activation](../outillage/acces-preproduction/preparer-connect-activation.md) documente les candidats backend/pont, les sauvegardes privees, la restauration et les controles avant accord exact. La verification Passeport Immo reste dans son suivi propre.
