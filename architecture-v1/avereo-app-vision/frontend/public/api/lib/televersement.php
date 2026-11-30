<?php
declare(strict_types=1);
require_once __DIR__ . '/medias.php';
const VISION_VIDEO_MAX_BYTES = 1073741824;
const VISION_UPLOAD_CHUNK_MAX = 8388608;

function vision_upload_metadata(string $header, string $length): array
{
    if (!preg_match('/^[1-9][0-9]{0,9}$/D', $length) || (int)$length > VISION_VIDEO_MAX_BYTES)
        throw new VisionHttpException(413, 'invalid_length', 'Longueur vidéo invalide.');
    $data = [];
    foreach (explode(',', $header) as $entry) {
        $pair = explode(' ', trim($entry));
        if (count($pair) !== 2 || isset($data[$pair[0]]) || !in_array($pair[0], ['media','mime','sha256'], true)
            || ($value = base64_decode($pair[1], true)) === false)
            throw new VisionHttpException(422, 'invalid_metadata', 'Métadonnées invalides.');
        $data[$pair[0]] = $value;
    }
    if (!vision_media_uuid($data['media'] ?? null) || !in_array($data['mime'] ?? '', ['video/mp4','video/webm'], true)
        || preg_match('/^[0-9a-f]{64}$/D', $data['sha256'] ?? '') !== 1)
        throw new VisionHttpException(422, 'invalid_metadata', 'Métadonnées invalides.');
    return $data + ['length'=>(int)$length];
}

/** Tous les segments proviennent de lignes SQL contrôlées, jamais de noms client. */
function vision_upload_folder(string $directory, array $project): string
{
    if (is_link($directory) || !($root = realpath($directory))) throw new RuntimeException('Stockage indisponible.');
    $folder = $root . '/' . $project['public_id'];
    foreach ([$folder, $folder . '/.envois'] as $path) {
        if (is_link($path) || (!is_dir($path) && !mkdir($path, 0700)) || !chmod($path, 0700)) throw new RuntimeException('Stockage indisponible.');
    }
    return $folder;
}
function vision_upload_path(string $folder, array $upload): string
{
    $path = $folder . '/.envois/' . $upload['id'] . '.part';
    if (is_link($path)) throw new RuntimeException('Lien média refusé.');
    return $path;
}
function vision_video_validate(string $path, string $mime, string $sha): void
{
    $head = file_get_contents($path, false, null, 0, 12);
    $valid = $mime === 'video/mp4' ? substr($head, 4, 4) === 'ftyp' : ($mime === 'video/webm' && str_starts_with($head, "\x1a\x45\xdf\xa3"));
    if (!$valid) throw new VisionHttpException(422, 'type_refuse', 'Type vidéo refusé.');
    if (!hash_equals($sha, hash_file('sha256', $path))) throw new VisionHttpException(422, 'empreinte_differente', 'Empreinte vidéo différente.');
}
// Bornes d'envois ouverts (relecture de sécurité du 29/11/2026) : un compte ne peut pas remplir le stockage partagé
// avec des envois jamais terminés. Le client envoie une vidéo à la fois ; ces plafonds laissent une marge.
const VISION_UPLOAD_OPEN_MAX_PROJECT = 3;
const VISION_UPLOAD_OPEN_MAX_ACCOUNT = 6;
const VISION_UPLOAD_BYTES_MAX_ACCOUNT = 4 * VISION_VIDEO_MAX_BYTES;
const VISION_UPLOAD_PURGE_BATCH = 10;

/**
 * Lit un morceau borné. Le fichier temporaire doit contenir au moins les octets déjà reconnus (offset SQL) :
 * plus court, des octets ont disparu et l'envoi doit recommencer (410), jamais être complété par des zéros.
 * Une coupure ou une erreur remet le fichier à l'offset SQL.
 */
function vision_upload_append($file, $input, int $offset, int $length): int
{
    $stat = fstat($file);
    if ($stat === false) throw new RuntimeException('Lecture impossible.');
    if ($stat['size'] < $offset) throw new VisionHttpException(410, 'upload_incomplete', 'Envoi incomplet sur le serveur : il doit recommencer.');
    if (!ftruncate($file, $offset) || fseek($file, $offset) !== 0) throw new RuntimeException('Écriture impossible.');
    $count = 0;
    try {
        while (!feof($input)) {
            $block = fread($input, 65536);
            if ($block === false) throw new RuntimeException('Lecture impossible.');
            $count += strlen($block);
            if ($count > VISION_UPLOAD_CHUNK_MAX || $offset + $count > $length) throw new VisionHttpException(413, 'chunk_too_large', 'Morceau trop volumineux.');
            if (fwrite($file, $block) !== strlen($block)) throw new RuntimeException('Écriture impossible.');
        }
        if (!fflush($file)) throw new RuntimeException('Écriture impossible.');
        return $offset + $count;
    } catch (Throwable $e) {
        if (!ftruncate($file, $offset)) error_log('vision televersement : remise à l\'offset impossible');
        throw $e;
    }
}

/**
 * Purge bornée, tous projets : envois expirés non terminés et lignes d'envois terminés depuis plus d'un jour.
 * SKIP LOCKED : jamais un envoi dont un PATCH tient le verrou (pas d'attente, pas de cycle avec le verrou projet).
 * Retourne les fichiers temporaires à effacer APRÈS validation de la transaction.
 */
function vision_upload_purge(PDO $pdo, string $directory): array
{
    $root = realpath($directory);
    $q = $pdo->query('SELECT u.id, u.completed_at, p.public_id FROM vision_uploads u JOIN vision_projects p ON p.id = u.project_id'
        . ' WHERE (u.completed_at IS NULL AND u.expires_at < UTC_TIMESTAMP(3))'
        . ' OR (u.completed_at IS NOT NULL AND u.completed_at < UTC_TIMESTAMP(3) - INTERVAL 1 DAY)'
        . ' ORDER BY u.expires_at LIMIT ' . VISION_UPLOAD_PURGE_BATCH . ' FOR UPDATE OF u SKIP LOCKED');
    $files = [];
    foreach ($q->fetchAll() as $row) {
        $pdo->prepare('DELETE FROM vision_uploads WHERE id = ?')->execute([$row['id']]);
        if ($row['completed_at'] === null && $root) $files[] = $root . '/' . $row['public_id'] . '/.envois/' . $row['id'] . '.part';
    }
    return $files;
}

function vision_upload_unlink_all(array $paths): void
{
    foreach ($paths as $path) {
        if (is_link($path) || !is_file($path)) continue;
        if (!unlink($path)) error_log('vision televersement : suppression impossible d\'un envoi temporaire');
    }
}

/** Publication sans écrasement : lien physique (échoue si la destination existe), sinon renommage après contrôle. */
function vision_upload_publish(string $part, string $final): string
{
    if (is_link($final) || file_exists($final)) throw new VisionHttpException(409, 'media_conflict', 'Média déjà présent.');
    if (@link($part, $final)) return 'lien';
    if (file_exists($final)) throw new VisionHttpException(409, 'media_conflict', 'Média déjà présent.');
    if (!rename($part, $final)) throw new RuntimeException('Finalisation impossible.');
    return 'renomme';
}

/**
 * Verrous (relecture du 29/11/2026) : POST prend le verrou du projet (bref) ; PATCH, HEAD et DELETE ne verrouillent que leur
 * ligne vision_uploads, puis PATCH relit l'état du projet en verrou PARTAGÉ avant de valider (archivage pris en compte,
 * compatible avec les clés étrangères). La purge saute les lignes verrouillées : aucun cycle d'attente.
 * Les fichiers ne sont effacés qu'après la validation de la transaction.
 */
function vision_upload_operation(PDO $pdo, array $project, array $identity, string $method, ?string $id, string $directory, array $headers, $input = null): array
{
    $pdo->beginTransaction();
    $file = null; $part = null; $initial = null; $published = null; $mode = null; $after = []; $restore = false;
    try {
        $q = $pdo->prepare('SELECT status FROM vision_projects WHERE id = ?' . ($method === 'POST' ? ' FOR UPDATE' : ''));
        $q->execute([$project['id']]);
        if ($q->fetchColumn() !== 'active') throw new VisionHttpException(409, 'project_archived', 'Projet archivé.');
        $folder = vision_upload_folder($directory, $project);
        if ($method === 'POST') {
            $data = vision_upload_metadata($headers['metadata'], $headers['length']);
            $after = vision_upload_purge($pdo, $directory);
            $q = $pdo->prepare('SELECT * FROM vision_media WHERE project_id=? AND id=?'); $q->execute([$project['id'], $data['media']]); $old = $q->fetch();
            if ($old) {
                if ($old['deleted_at'] !== null || $old['kind'] !== 'video' || !hash_equals($old['sha256'], $data['sha256'])) throw new VisionHttpException(409, 'media_conflict', 'Média déjà utilisé.');
                $pdo->commit(); vision_upload_unlink_all($after);
                return ['status' => 200, 'offset' => (int)$old['size_bytes'], 'length' => (int)$old['size_bytes']];
            }
            $q = $pdo->prepare('SELECT * FROM vision_uploads WHERE project_id=? AND media_id=?'); $q->execute([$project['id'], $data['media']]); $upload = $q->fetch();
            if ($upload && ($upload['sha256'] !== $data['sha256'] || (int)$upload['length'] !== $data['length'] || $upload['mime'] !== $data['mime'])) throw new VisionHttpException(409, 'media_conflict', 'Envoi différent déjà présent.');
            if (!$upload) {
                $q = $pdo->prepare('SELECT COUNT(*) FROM vision_uploads WHERE project_id=? AND completed_at IS NULL AND expires_at >= UTC_TIMESTAMP(3)'); $q->execute([$project['id']]);
                if ((int)$q->fetchColumn() >= VISION_UPLOAD_OPEN_MAX_PROJECT) throw new VisionHttpException(429, 'too_many_uploads', 'Trop d\'envois vidéo en cours pour ce projet.');
                $q = $pdo->prepare('SELECT COUNT(*), COALESCE(SUM(`length`),0) FROM vision_uploads WHERE created_by=? AND completed_at IS NULL AND expires_at >= UTC_TIMESTAMP(3)'); $q->execute([$identity['id']]);
                [$open, $bytes] = $q->fetch(PDO::FETCH_NUM);
                if ((int)$open >= VISION_UPLOAD_OPEN_MAX_ACCOUNT) throw new VisionHttpException(429, 'too_many_uploads', 'Trop d\'envois vidéo en cours pour ce compte.');
                if ((int)$bytes + $data['length'] > VISION_UPLOAD_BYTES_MAX_ACCOUNT) throw new VisionHttpException(507, 'upload_quota', 'Espace réservé aux envois en cours dépassé.');
                $hex = bin2hex(random_bytes(16)); $newId = substr($hex,0,8).'-'.substr($hex,8,4).'-'.substr($hex,12,4).'-'.substr($hex,16,4).'-'.substr($hex,20);
                $pdo->prepare('INSERT INTO vision_uploads (id,project_id,media_id,`length`,mime,sha256,created_by,expires_at) VALUES (?,?,?,?,?,?,?,DATE_ADD(UTC_TIMESTAMP(3), INTERVAL 24 HOUR))')->execute([$newId,$project['id'],$data['media'],$data['length'],$data['mime'],$data['sha256'],$identity['id']]);
                $q = $pdo->prepare('SELECT * FROM vision_uploads WHERE id=?'); $q->execute([$newId]); $upload = $q->fetch();
            }
            $status = 201;
        } else {
            $q = $pdo->prepare('SELECT * FROM vision_uploads WHERE project_id=? AND id=? FOR UPDATE'); $q->execute([$project['id'],$id]); $upload = $q->fetch();
            if (!$upload) throw new VisionHttpException(404, 'not_found', 'Envoi introuvable.');
            if (!$upload['completed_at'] && strtotime($upload['expires_at'].' UTC') <= time()) throw new VisionHttpException(410, 'upload_expired', 'Envoi expiré.');
            $part = vision_upload_path($folder, $upload);
            $status = $method === 'HEAD' ? 200 : 204;
            if ($method === 'DELETE') {
                $pdo->prepare('DELETE FROM vision_uploads WHERE id=?')->execute([$upload['id']]);
                $after[] = $part;
            } elseif ($method === 'PATCH') {
                if ($headers['type'] !== 'application/offset+octet-stream') throw new VisionHttpException(415, 'invalid_content_type', 'Type de morceau invalide.');
                if (!preg_match('/^(0|[1-9][0-9]*)$/D', $headers['offset']) || $headers['offset'] !== (string)$upload['offset']) throw new VisionHttpException(409, 'offset_conflict', 'Offset différent.');
                if (!$upload['completed_at']) {
                    $initial = (int)$upload['offset'];
                    if ($initial > 0 && !is_file($part)) throw new VisionHttpException(410, 'upload_incomplete', 'Envoi incomplet sur le serveur : il doit recommencer.');
                    $file = fopen($part, 'c+b');
                    if (!$file || !chmod($part,0600) || !flock($file,LOCK_EX)) throw new RuntimeException('Verrou média indisponible.');
                    $offset = vision_upload_append($file, $input, $initial, (int)$upload['length']);
                    $restore = true;
                    // Archivage pendant l'écriture : relu en verrou partagé avant de valider quoi que ce soit.
                    $q = $pdo->prepare('SELECT status FROM vision_projects WHERE id = ? FOR SHARE'); $q->execute([$project['id']]);
                    if ($q->fetchColumn() !== 'active') throw new VisionHttpException(409, 'project_archived', 'Projet archivé.');
                    if ($offset === (int)$upload['length']) {
                        try { vision_video_validate($part,$upload['mime'],$upload['sha256']); }
                        catch (VisionHttpException $e) {
                            $pdo->prepare('DELETE FROM vision_uploads WHERE id=?')->execute([$upload['id']]);
                            $pdo->commit(); $restore = false;
                            fclose($file); $file = null; vision_upload_unlink_all([$part]);
                            throw $e;
                        }
                        $final = $folder . '/' . $upload['media_id'];
                        $mode = vision_upload_publish($part, $final); $published = $final;
                        $pdo->prepare("INSERT INTO vision_media (id,project_id,kind,mime,size_bytes,sha256,created_by) VALUES (?,?,'video',?,?,?,?)")->execute([$upload['media_id'],$project['id'],$upload['mime'],$offset,$upload['sha256'],$upload['created_by']]);
                        $pdo->prepare('UPDATE vision_uploads SET completed_at=UTC_TIMESTAMP(3) WHERE id=?')->execute([$upload['id']]);
                        if ($mode === 'lien') $after[] = $part;
                    }
                    $pdo->prepare('UPDATE vision_uploads SET `offset`=? WHERE id=?')->execute([$offset,$upload['id']]); $upload['offset']=$offset;
                }
            }
        }
        $pdo->commit();
        $restore = false;
        vision_upload_unlink_all($after);
        return ['status'=>$status, 'id'=>$upload['id'], 'offset'=>(int)$upload['offset'], 'length'=>(int)$upload['length'], 'expires'=>$upload['expires_at']];
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            try { $pdo->rollBack(); } catch (Throwable $r) { error_log('vision televersement : annulation SQL impossible'); }
            // Fichier publié mais base annulée : retirer la publication (le temporaire reste disponible pour la reprise).
            if ($published !== null) {
                $ok = $mode === 'lien' ? unlink($published) : rename($published, $part);
                if (!$ok) error_log('vision televersement : retrait de la publication impossible');
            }
            if ($restore && is_resource($file) && $initial !== null && !ftruncate($file, $initial)) error_log('vision televersement : remise à l\'offset impossible');
        }
        throw $e;
    } finally { if (is_resource($file)) fclose($file); }
}
