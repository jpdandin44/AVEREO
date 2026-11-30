---
project: avereo-app-saisie-unique
document_type: architecture
title: Architecture de Saisie unique
status: active
version: git
created: 2026-11-06
updated: 2026-11-30
owner: jpdandin
tags: [avereo, saisie-unique, documentation]
---

# Architecture de Saisie unique

Le frontal React consomme les configurations de `frontend/src/config`, les fonctions métier de `src/lib` et les écrans de `src/ui`. Le store utilise le stockage local du navigateur. esbuild assemble scripts et styles dans un HTML autonome ; l'application n'appelle aucun service réseau (politique de sécurité `connect-src 'none'`).

Documents : les aperçus suivent `src/config/documents.js`. Les modèles originaux sont remplis dans le navigateur par `src/lib/formulaires.js` (pdf-lib pour les PDF, JSZip pour les Word), à partir d'un pack privé produit par `workflows/preparer-modeles.py` et injecté à l'assemblage (`--templates`). Les sources et le pack ne sont jamais versés.

Hébergement de préproduction : `workflows/preparer-livraison.mjs` produit `public/` (copie de `hosting/public/` : `index.php`, `connect/entry.php`, `connect/logout.php`) et `private/` (`app.html`, et `gate.php` copié de `../avereo-platform/shared/connect-gate.php`), avec un manifeste d'empreinte. `connect/entry.php` échange le ticket de CONNECT contre un cookie de session ; `index.php` sert `private/app.html` si le cookie est valide, sinon renvoie vers CONNECT.

Le composant Mon espace est importé de `../avereo-platform/shared/account-menu.js` et ses actions appellent la navigation existante. Il ne crée ni compte ni synchronisation. [Implémentation métier détaillée](docs/01-developpement-local.md).
