---
project: avereo-app-vision
document_type: decision
title: Vidéos du relevé et envoi reprenable (tus maison)
status: active
version: git
created: 2026-11-28
updated: 2026-11-28
owner: jpdandin
tags: [vision, video, tus, stockage, migration]
---

# Vidéos du relevé et envoi reprenable (lot 3B)

Date : 2026-11-28. Exigences : R14 (filmer ou choisir une vidéo et la joindre au relevé), R15 (envoi reprenable, même après coupure), R16 (vidéo liée à une pièce, consultable depuis le plan). Plan : `plan-lot-3b-video-v1.md` (27/11/2026).

## Décisions du responsable

| Date | Sujet | Décision |
| --- | --- | --- |
| 26/11/2026 | Découpage | Lot 3 en 3A puis 3B (vidéo) |
| 26/11/2026 | Limites | 10 minutes et 1 Go au plus par vidéo |
| 26/11/2026 | Stockage | Dossier privé O2Switch hors racine web, comme les photos (ADR 0002) |
| 26/11/2026 | Protocole | tus 1.0.0 avec un serveur PHP maison |
| 27/11/2026 | Réseau | Envoi en Wi-Fi par défaut ; en données mobiles, la vidéo attend avec un bouton « Envoyer maintenant » |
| 27/11/2026 | Schéma | « Oui, étendre » : migration 005, ajout de `video` aux ENUM livrés et nouvelle table `vision_uploads` |
| 28/11/2026 | Client | **Client tus maison, sans dépendance**, au lieu de tus-js-client |

## Pourquoi un client tus maison

`tus-js-client` 4.3.1 est sous MIT, mais son arbre de dépendances contient `combine-errors` 3.0.3 **sans licence déclarée** et trois paquets **ISC** (`custom-error-instance`, livré au navigateur ; `graceful-fs` et `signal-exit`, côté Node). Ces licences sont hors de la liste acceptée (AGENTS.md). Le besoin réel est petit : création, envoi par morceaux, lecture de l'offset, reprise. Un client d'environ 150 lignes, testé, sans dépendance, évite toute question de licence.

## Décision technique

- **Serveur** (`api/televersement.php`, `api/lib/televersement.php`) : tus 1.0.0, extensions *creation*, *termination* et *expiration*. Contrôles identiques à `api/medias.php` : identité, droits `update`, projet actif, identifiants validés, chemins construits depuis la base. Fin d'envoi : type vérifié aux octets (MP4 `ftyp`, WebM EBML), SHA-256 recalculé et comparé, déplacement atomique dans `media_directory/<projet>/<média>`, ligne `vision_media` de type `video`. Envoi abandonné : expiration au bout de 24 h.
- **Lecture** : `api/medias.php` sert les vidéos avec `Range` (206) pour l'avance rapide.
- **Navigateur** (`src/sync/tus.js`) : morceaux de 5 Mo, offset relu par `HEAD` avant de reprendre, adresse d'envoi gardée dans Dexie. Wi-Fi par défaut via `navigator.connection.type` (Android Chrome) ; type inconnu traité comme Wi-Fi.
- **Migration 005** : ajout final de `video` à `vision_media.kind`, `vision_objects.kind` et `vision_sync_log.kind` (ordres et ordinaux conservés, aucune donnée modifiée, même méthode que la 004) ; création idempotente de `vision_uploads`.

## Conséquences et points À VÉRIFIER

- Les limites LiteSpeed et PHP d'O2Switch pour une requête de 5 Mo ne sont pas connues (pas d'accès au php.ini) : essai en préproduction prévu **après** la démo du 28/11/2026 ; si refus, morceaux plus petits.
- Garder 1 Go sur le téléphone avant l'envoi demande de la place : l'alerte de stockage du lot 2C s'applique.
- iPhone hors périmètre de ce lot.
- Les octets des vidéos supprimées restent sur le serveur (suppression logique, comme les photos) ; purge hors périmètre.
