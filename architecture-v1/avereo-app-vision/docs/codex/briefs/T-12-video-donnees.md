# Brief Codex T-12 — Lot 3B : vidéos, serveur tus maison et envoi reprenable (sans écran)

Lot : 3B — Branche : `vision/lot-3b-video` (depuis `main` `7915ded`) — Rédigé par Claude Code le 28/11/2026

## Contexte
Lis `architecture-v1/avereo-app-vision/AGENTS.md`, `docs/exigences.md` (R14, R15, R16), **`docs/adr/0003-videos-envoi-reprenable.md`** (décisions), `docs/adr/0002-medias-prives.md`, `docs/synchronisation.md`, puis les fichiers cités. Ce lot reprend le modèle des photos du lot 3A (brief `T-10-terrain-donnees.md`) : lis-le pour les conventions.

Décisions du responsable : vidéos de **10 min et 1 Go au plus** ; stockage privé O2Switch (`media_directory`) ; protocole **tus 1.0.0** avec un **serveur PHP maison** et un **client maison sans dépendance** (tus-js-client refusé pour des raisons de licence) ; **Wi-Fi par défaut** (en données mobiles, attente + « Envoyer maintenant ») ; **migration 005 autorisée** (« Oui, étendre ») : ajout de `video` aux ENUM livrés et nouvelle table `vision_uploads`. Android et PC seulement (iPhone plus tard).

**Ce brief couvre les données, le serveur, la synchronisation et le moteur d'envoi.** L'interface (capture, écrans, repère sur le plan, lecteur) sera faite par Claude Code : expose des fonctions propres, documentées et testées, sans écrire d'écran.

Fichiers à lire : `database/migrations/003_create_vision_media.sql`, `004_extend_vision_sync_kinds.sql`, `frontend/public/api/medias.php`, `api/lib/medias.php`, `api/lib/sync.php`, `api/lib/terrain.php`, `api/lib/http.php`, `api/lib/config.php`, `api/lib/droits.php`, `tests/api/terrain_test.php`, `tests/api/migrations_test.php`, `tests/api/support.php`, `frontend/src/sync/medias.js`, `sync/images.js`, `sync/moteur.js` (`envoyerMedias`), `sync/stockage-dexie.js`, `sync/stockage-memoire.js`, `sync/objets.js`, `sync/assembler.js`, `sync/diff.js`, `domain/terrain.js` (`supprimerCible`, `commentairesConcernes`), `deploiement/transmettre-migrations.sh` (+ test), `deploiement/verifier-candidat.sh`.

## Ce que tu fais
### 1. Base de données
- **`005_extend_vision_media_video.sql`** : ajout final de `'video'` à `vision_media.kind`, `vision_objects.kind` et `vision_sync_log.kind` (append only, ordinaux conservés, réexécutable à l'identique, comme la 004) ; `CREATE TABLE IF NOT EXISTS vision_uploads` : `id` CHAR(36) (identifiant d'envoi tiré au hasard par le serveur), `project_id`, `media_id` CHAR(36), `length` BIGINT UNSIGNED (≤ 1 073 741 824), `offset` BIGINT UNSIGNED, `mime`, `sha256` CHAR(64) attendu, `created_by`, `created_at`, `expires_at`, `completed_at` NULL ; clés, index, contrainte vers `vision_projects`. Ajoute-la à `transmettre-migrations.sh` (test des dépendances à jour). Test de migration : données et autres colonnes intactes après deux passages.

### 2. Serveur tus (`frontend/public/api/televersement.php` + `api/lib/televersement.php`)
- Protocole **tus 1.0.0**, extensions `creation`, `termination`, `expiration` ; en-têtes `Tus-Resumable: 1.0.0`, `Tus-Version`, `Tus-Extension`, `Tus-Max-Size: 1073741824`.
- `OPTIONS` : capacités. `POST ?project=<id>` : `Upload-Length` (1 à 1 Go), `Upload-Metadata` (base64) : `media` (UUID du média, choisi par le client), `mime` (`video/mp4` ou `video/webm`), `sha256` (64 hex) → 201 + `Location: televersement.php?project=<id>&upload=<id>` ; même `media` déjà envoyé avec la même empreinte → 200 sans nouvel envoi ; autre empreinte → 409.
- `HEAD` : `Upload-Offset`, `Upload-Length`, `Cache-Control: no-store`. `PATCH` : `Content-Type: application/offset+octet-stream`, `Upload-Offset` égal à l'offset en base sinon **409** ; corps lu par blocs depuis `php://input` (jamais tout en mémoire), au plus **8 Mo par requête** ; ajout au fichier `media_directory/<public_id>/.envois/<upload>.part` sous `flock` ; offset mis à jour en base dans la même opération ; `204` + nouvel `Upload-Offset`.
- Quand l'offset atteint la longueur : vérifie le type aux octets (MP4 : `ftyp` à l'octet 4 ; WebM : `1A 45 DF A3`), **recalcule le SHA-256** (`hash_file`) et compare ; si tout est bon, `rename` atomique vers `media_directory/<public_id>/<media>`, ligne `vision_media` (kind `video`, taille, empreinte), `completed_at` ; sinon supprime le `.part`, 422 avec un code clair (`type_refuse`, `empreinte_differente`).
- `DELETE` : abandon de l'envoi (fichier `.part` supprimé). Expiration : 24 h ; `expires_at` renvoyé en `Upload-Expires` ; un envoi expiré répond 410 ; purge des envois expirés à chaque `POST` (au plus quelques fichiers, sans bloquer).
- Contrôles identiques à `api/medias.php` : session et identité attendue (`X-Vision-Expected-Identity`), droits `update` sur le projet, projet actif (409 si archivé), 404 si inaccessible ; identifiants validés (UUID) ; **chemins construits uniquement depuis la base** ; refus de liens symboliques ; dossier `.envois` en 700, fichiers en 600.
- **`api/medias.php`** : `GET` d'un média `video` avec prise en charge de **`Range`** (`bytes=a-b`, `bytes=a-`, `bytes=-n`) → 206, `Content-Range`, `Accept-Ranges: bytes`, envoi par blocs ; plage invalide → 416. Photos inchangées. `DELETE` d'une vidéo : suppression logique comme les photos.
- Tests PHP (`tests/api/video_test.php`) : création, `HEAD`, envoi en 3 morceaux, **reprise après interruption** (offset relu), offset faux (409), morceau trop gros, empreinte différente, faux type (texte nommé mp4), taille > 1 Go refusée, métadonnées invalides, droits (projet d'autrui 404, archivé 409, sans session 401), expiration (410), `DELETE`, idempotence, lecture `Range` (206, 416), et fichier final de même SHA-256 que l'original.

### 3. Synchronisation
- Nouveau type d'objet **`video`** (parent : le niveau) dans `objets.js`, `assembler.js`, `diff.js` et côté serveur (`VISION_SYNC_KINDS`, validation stricte) : `{id, pieceId, xMm, yMm, prisLe (ISO), dureeS (1 à 600), tailleOctets (≤ 1 Go), mime, sha256, largeurPx?, hauteurPx?}`. `pieceId` obligatoire (R16).
- `domain/terrain.js` : `supprimerCible` et `commentairesConcernes` étendus aux vidéos (supprimer une pièce propose « supprimer aussi » / « garder » ; garder = vidéo détachée en point) ; un commentaire peut cibler une vidéo (`{type: "video", videoId}`).
- `docs/synchronisation.md` à jour.

### 4. Moteur d'envoi côté navigateur (sans écran)
- **`src/sync/tus.js`** : client tus maison, **sans dépendance**, testable avec un `fetch` injecté : `creerEnvoi`, `lireOffset` (HEAD), `envoyerMorceaux(blob, {debut, tailleMorceau: 5 * 1024 * 1024, onProgression, signal})`, `abandonner` ; reprend à l'offset lu par le serveur ; erreurs 409/410 → relecture ou recréation ; 401 → même signal que la synchronisation.
- Dexie : nouvelle version du schéma, sans perte ; les vidéos dans la table `medias` (comme les photos) avec `kind: "video"`, l'adresse d'envoi (`uploadUrl`), l'offset connu et l'état `a-envoyer` | `attente-wifi` | `en-cours` | `envoye` | `erreur`. Équivalent dans `stockage-memoire.js`.
- `sync/medias.js` : `ajouterVideo(fichier, {pieceId, xMm, yMm, dureeS})` (empreinte SHA-256 calculée **par morceaux**, sans charger 1 Go en mémoire ; refus si > 1 Go ou > 600 s), `urlVideo(id)`, `supprimerVideo(id, choix)`.
- `sync/moteur.js` : envoi des vidéos **après** la synchronisation réussie de l'objet `video`, une à la fois, **après les photos** ; reprise au retour du réseau et à la réouverture de l'application ; **Wi-Fi par défaut** : fonction pure `envoiAutorise({type, choixUtilisateur})` (`navigator.connection.type` : `cellular` → attente, sauf « Envoyer maintenant » ; inconnu → autorisé) ; progression notifiée (`{type: "video-progression", id, envoyes, total}`) ; l'indicateur d'enregistrement compte les vidéos en attente.
- Tests Node : client tus (création, morceaux, reprise après coupure au milieu, 409, 410, abandon), empreinte par morceaux = empreinte globale, `envoiAutorise`, migration Dexie, ordre photo → vidéo, suppression avec choix.

### 5. Documentation et configuration
- `docs/exigences.md` : R14 à R16 « en cours » (ce qui est fait, ce qui reste : interface, essais Android).
- `docs/deploiement-mutualise.md` : migration 005, dossier `.envois`, essai de limites O2Switch à faire **après la démo du 28/11**.
- `docs/licences.md` : rien de nouveau (aucune dépendance).

## Ce que tu ne fais pas
- Pas d'écran ni de composant d'interface ; pas de capture caméra (Claude Code).
- Pas de déploiement, pas de connexion au serveur ni à la préproduction (**démo en cours le 28/11**), pas de secret.
- Pas de modification d'un autre sous-projet ; pas de changement des tables livrées au-delà de la migration 005 décrite.
- **Aucune dépendance nouvelle.**

## Terminé quand
- `npm test` (frontend), `node --test deploiement/*.test.mjs` et `php tests/api/run.php` passent (Claude Code relancera le mode strict PHP 8.3 + MySQL) ; `npm run build` réussit ; `php -l` / `bash -n` sur les fichiers touchés.
- Changements laissés dans l'arbre de travail (Claude Code commitera) avec un rapport final : fichiers, API exposée aux écrans (signatures), choix, limites et « À VÉRIFIER ».
