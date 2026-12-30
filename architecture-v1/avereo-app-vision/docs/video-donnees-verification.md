---
project: avereo-app-vision
document_type: verification
title: T-12 — données vidéo et envoi reprenable
status: active
version: git
created: 2026-11-28
updated: 2026-11-28
owner: jpdandin
tags: [vision, video, tus, tests]
---

# T-12 — rapport pour intégration

Branche `vision/lot-3b-video`. Changements dans l'arbre de travail, sans commit, push, PR, déploiement ni accès serveur/préproduction. Aucun écran ni dépendance ajouté par T-12. ADR 0003 et brief préexistants conservés. Des fichiers de capture vidéo non suivis sont apparus en parallèle (`frontend/src/features/video/`, `frontend/tests/video-capture.test.mjs`) ; ils n'ont pas été modifiés par T-12. Le build porte sur l'arbre de travail partagé observé.

## Statut et contrôles

**Qualification incomplète**, suivie dans `data/suivi-vision.json`, entrée `videoT12`. Cadrage réalisé ; Développement local réalisé avec réserves ; Préproduction et Mise en production exclues de cette intervention. Aucune validation humaine créée.

- `npm.cmd test`, depuis frontend : **320 réussis**, aucun échec, aucun ignoré (dont 11 nouveaux tests T-12).
- `node --test deploiement/*.test.mjs` : **26 réussis**, aucun échec.
- PHP **8.4.23** installé : `php tests/api/run.php`, configuration explicitement absente pour éviter les services existants : **112 réussis, 0 échec, 44 ignorés**. Les tests HTTP/MySQL sont écrits, non exécutés. Ce résultat ne vaut pas passage strict.
- `php -l` sur les huit fichiers PHP créés/modifiés : réussi.
- `bash -n deploiement/transmettre-migrations.sh` via Git Bash installé : réussi. Aucun script de transfert exécuté.
- `npm.cmd run build` : échec de chargement de configuration esbuild (`Access is denied` sur un parent du workspace).
- `npm.cmd run build -- --configLoader runner` : réussi, PWA générée, avertissement de bundle >500 ko.
- Docker : moteur indisponible ; aucune installation tentée.
- Relecture des sources, du diff et des fichiers créés ; cohérence des contrats, métadonnées et liens documentaires locaux contrôlée. `git diff --check` réussi.

## API exposée aux écrans

Les fonctions sont sans React ni DOM, sauf les URL blob du service média. Les écrans doivent persister leurs modifications du bâtiment par le moteur existant.

```js
const service = creerMedias(moteur, projetId, niveauId, options /* existantes : compresser, empreinte photo, uuid */);
await service.ajouterVideo(fichierBlob, { pieceId, xMm, yMm, dureeS }); // => objet vidéo avec id
await service.urlVideo(id); // => URL blob locale, sinon téléchargement authentifié
await service.supprimerVideo(id, choix = "detacher");
service.fermer(); // libère les URL

supprimerCible(niveau, { type: "piece", pieceId }, "supprimer" | "detacher");
supprimerCible(niveau, { type: "video", videoId }, "supprimer" | "detacher");
commentairesConcernes(niveau, cible);
positionCommentaire(niveau, { cible: { type: "video", videoId } });

await moteur.envoyerVideoMaintenant(projetId, id);
await moteur.reessayerMedia(projetId, id);
moteur.abonner(evenement => { /* {type:"video-progression",id,envoyes,total} */ });
await moteur.compterEnAttente(projetId);

envoiAutorise({ type, choixUtilisateur }); // cellular attend, sauf "envoyer-maintenant"
await empreinteParMorceaux(blob, tailleMorceau = 1024 * 1024); // hex SHA-256

const tus = creerTus({fetchImpl, endpoint, entetes, uploadUrl, onEtat});
await tus.creerEnvoi({media: id, mime, sha256}, longueur, signal);
await tus.lireOffset(signal);
await tus.envoyerMorceaux(blob, {debut, tailleMorceau:5*1024*1024, onProgression, signal});
await tus.abandonner(signal);
```

`creerTus` est un client par envoi. Appeler `creerEnvoi` au moins une fois pour disposer des métadonnées nécessaires à une recréation après 410. Le service API le fait à chaque cycle (POST idempotent), puis lit HEAD. `onEtat({uploadUrl,offset})` est asynchrone et persiste la reprise. Les URL serveur sont restreintes au même endpoint/origine ; les en-têtes d'identité sont transmis. Le signal AbortSignal interrompt fetch. Coupure conservée pour reprise au cycle suivant ; 409 offset et 410/404 récupérés avec trois essais maximum ; 401 remonte au moteur pour reconnexion.

## Choix et conventions

- `id` est dans l'enveloppe synchronisée et dans le domaine ; pas dans `data` (comme photo). Le diff générique prend en charge vidéo via l'aplatissement, sans branche spéciale ajoutée à `diff.js`.
- `pieceId` obligatoire à l'ajout. Conservation après suppression de pièce : `pieceId:null`, coordonnées inchangées, commentaires détachés en point. Ce cas résout le besoin de vidéo conservée sans pièce. La validation serveur accepte ce marqueur ; elle ne prouve pas l'historique de suppression.
- `dureeS` est un entier 1–600 fourni par l'appelant ; l'écran doit lire et arrondir la durée réelle avant l'ajout. Taille et MIME validés ; signature et empreinte vérifiées au serveur. Pas d'analyse complète du conteneur ni de métadonnées vidéo par dépendance externe.
- Stockage Dexie v3 : ajout d'index seulement, blobs et files conservés ; stockage mémoire existant déjà compatible, testé via le moteur. `kind` absent sur les anciennes photos reste traité comme photo.
- Vidéos après photos, une à la fois par projet sous verrou existant, seulement après acquittement de l'objet. Les cycles existants assurent reprise réseau/réouverture. États, URL, offset conservés. Intentions de suppression vidéo persistées avant retrait de l'objet ; une vidéo supprimée via une pièce est aussi détectée par le moteur.
- Les octets supprimés sont conservés en serveur par suppression logique. DELETE tus abandonne le temporaire ; ce n'est pas la suppression du média terminé.
- Migration 005 additive seulement. Le test historique de préservation ne rejoue plus 004 seule sur une base post-005 : cela réduirait l'ENUM et refuserait les vidéos déjà présentes. Le nouveau test contrôle les trois tables, données, ordinaux et autres colonnes après deux passages de 005.
- Contrat complet : [synchronisation](synchronisation.md), décisions : [ADR 0003](adr/0003-videos-envoi-reprenable.md). Licences vérifiées : aucun paquet ajouté, manifeste et verrou npm inchangés.

## À VÉRIFIER et reprise

1. **PHP 8.3 + MySQL 8.4 strict en local**, migrations 005 deux fois sur données représentatives, API HTTP (droits, interruption, finalisation, expiration, abandon et Range), permissions Linux et refus des symlinks. Les tests correspondants sont prêts. Aucun succès HTTP/MySQL n'est attesté ici.
2. Essai vidéo réelle de **200 Mo**, coupure à 50 %, réouverture et comparaison SHA-256 final ; vitesse du SHA incrémental et quota IndexedDB Android/PC. Les tests unitaires utilisent des blobs fictifs et un fetch injecté.
3. Interface capture/import, confirmation suppression/garder, lecteur et marqueur plan : lot séparé Claude Code. Android/PC à recetter ; iPhone différé.
4. Limites PHP/LiteSpeed/O2Switch pour les PATCH 5 Mio et quota disque : après la démo du 28/11, uniquement avec autorisation distincte d'accès/livraison. Aucune commande distante à lancer dans T-12.
5. Build standard à requalifier dans un environnement sans le refus d'accès esbuild observé. Le mode runner réussit localement.

## Fichiers T-12

- `README.md`
- `changelog.md`
- `data/suivi-vision.json`
- `deploiement/transmettre-migrations.sh`
- `deploiement/transmettre-migrations.test.mjs`
- `docs/architecture.md`
- `docs/deploiement-mutualise.md`
- `docs/exigences.md`
- `docs/synchronisation.md`
- `frontend/public/api/lib/medias.php`
- `frontend/public/api/lib/sync.php`
- `frontend/public/api/lib/terrain.php`
- `frontend/public/api/medias.php`
- `frontend/src/domain/terrain.js`
- `frontend/src/services/api.js`
- `frontend/src/sync/assembler.js`
- `frontend/src/sync/medias.js`
- `frontend/src/sync/moteur.js`
- `frontend/src/sync/objets.js`
- `frontend/src/sync/stockage-dexie.js`
- `tests/api/terrain_test.php`
- `database/migrations/005_extend_vision_media_video.sql` (créé)
- `frontend/public/api/televersement.php` (créé)
- `frontend/public/api/lib/televersement.php` (créé)
- `frontend/src/sync/sha256.js` (créé)
- `frontend/src/sync/tus.js` (créé)
- `frontend/tests/video.test.mjs` (créé)
- `tests/api/video_test.php` (créé)
- `docs/video-donnees-verification.md` (ce rapport)

## Bilan documentaire

Politique documentaire globale appliquée dans le périmètre Vision, sources existantes réutilisées. Socle du monorepo présent ; documents Vision équivalents sous `docs/`, sans duplication de sources. README, changelog, architecture, exigences, synchronisation, déploiement et suivi canonique actualisés. Statut : **Partiellement à jour** au sens de qualification globale, car HTTP/MySQL et appareils restent non vérifiés ; ces limites sont explicites. Aucun problème documentaire supplémentaire détecté dans le périmètre vérifié. La politique AGENTS.md n'est pas modifiée.


## Qualification et relecture de sécurité par Claude Code (29/11/2026)

**Qualification locale stricte** : PHP 8.3 + MySQL 8.4, **158 tests sur 158** (dont 6 tests vidéo) ; frontend 325 tests ; build réussi.

**Recette locale** (ision-revue.ps1, branche ision/lot-3b-video) : vidéo WebM de 55,5 Mo générée par Chrome, choisie dans « Choisir une vidéo », envoi bridé à 1 Mo/s, **réseau coupé à 36 %**, reprise à 45 % sans redémarrage, fin « envoyée » ; **SHA-256 du fichier serveur identique à l'original** ( 220d156…f034c), deux passages ; dossiers 700, fichiers 600, aucun temporaire restant ; lecture depuis l'API (/api/medias.php, Range) dans le lecteur.

**Relecture de sécurité adversariale (Codex, lecture seule)** : aucun constat critique ; cinq constats importants, tous corrigés par Claude Code :

| Constat | Correction | Test |
| --- | --- | --- |
| Une photo pouvait prendre l'identifiant d'un envoi vidéo ; la « récupération » pouvait déplacer et tronquer ce fichier ; la publication pouvait écraser un fichier existant | PUT photo refusé (409) si l'identifiant est réservé par ision_uploads ; récupération supprimée ; publication sans écrasement (lien physique, sinon renommage après contrôle) | ideo API (relecture sécurité) |
| La purge pouvait effacer le temporaire d'un PATCH en cours ; cycle de verrous possible | Purge globale bornée FOR UPDATE OF u SKIP LOCKED, lignes supprimées puis fichiers effacés **après** validation | idem (purge d'un envoi expiré) |
| Un PATCH pouvait être validé après l'archivage du projet | Relecture de l'état en verrou **partagé** (FOR SHARE) avant de valider ; sinon retour à l'offset précédent (409) | revue de code |
| Nombre d'envois ouverts et octets réservés non bornés | Plafonds au POST : 3 envois ouverts par projet, 6 et 4 Gio réservés par compte (429 / 507) ; purge à chaque création, tous projets | idem (4ᵉ envoi refusé) |
| Après certaines erreurs, un temporaire plus court que l'offset était complété par des zéros | 410 upload_incomplete (le client recrée l'envoi) ; suppressions de fichiers après validation SQL ; flush et compensations contrôlés | 	emporaire plus court que l'offset |

Le verrou du projet n'est pris qu'à la création d'un envoi (bref) : un PATCH lent ne bloque ni les photos ni la synchronisation.

**À VÉRIFIER** : link() autorisé chez O2Switch (repli prévu par renommage) ; limites LiteSpeed/PHP pour des morceaux de 5 Mo ; purge sans création d'envoi pendant longtemps (aucune tâche planifiée : une tâche cPanel serait une nouvelle infrastructure, accord requis) ; plafond par compte approximatif si deux créations simultanées visent deux projets différents.