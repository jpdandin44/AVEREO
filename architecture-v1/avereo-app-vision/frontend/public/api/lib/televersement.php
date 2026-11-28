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
/** Lit un morceau borné. Une coupure/erreur remet le fichier à l'offset SQL. */
function vision_upload_append($file, $input, int $offset, int $length): int
{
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
        fflush($file);
        return $offset + $count;
    } catch (Throwable $e) { ftruncate($file, $offset); throw $e; }
}
/** Transaction et verrou projet communs aux photos : sérialise créations, abandon et PATCH. */
function vision_upload_operation(PDO $pdo, array $project, array $identity, string $method, ?string $id, string $directory, array $headers, $input = null): array
{
    $pdo->beginTransaction(); $file = null; $part = null; $initial = null; $renamed = null;
    try {
        // Verrou du projet seulement à la création (brève). Un PATCH peut durer (réseau lent, SHA-256 d'1 Go) :
        // il ne verrouille que sa ligne vision_uploads, pour ne pas bloquer photos, synchronisation et clés étrangères du projet.
        $q = $pdo->prepare('SELECT status FROM vision_projects WHERE id = ?' . ($method === 'POST' ? ' FOR UPDATE' : '')); $q->execute([$project['id']]);
        if ($q->fetchColumn() !== 'active') throw new VisionHttpException(409, 'project_archived', 'Projet archivé.');
        $folder = vision_upload_folder($directory, $project);
        if ($method === 'POST') {
            $data = vision_upload_metadata($headers['metadata'], $headers['length']);
            // Purge bornée, seulement ce projet autorisé et jamais les médias terminés.
            $q = $pdo->prepare('SELECT * FROM vision_uploads WHERE project_id=? AND completed_at IS NULL AND expires_at < UTC_TIMESTAMP(3) LIMIT 5'); $q->execute([$project['id']]);
            foreach ($q->fetchAll() as $expired) {
                $path = vision_upload_path($folder, $expired);
                if (is_file($path)) unlink($path);
                $pdo->prepare('DELETE FROM vision_uploads WHERE id=?')->execute([$expired['id']]);
            }
            $q = $pdo->prepare('SELECT * FROM vision_media WHERE project_id=? AND id=?'); $q->execute([$project['id'], $data['media']]); $old = $q->fetch();
            if ($old) {
                if ($old['deleted_at'] !== null || $old['kind'] !== 'video' || !hash_equals($old['sha256'], $data['sha256'])) throw new VisionHttpException(409, 'media_conflict', 'Média déjà utilisé.');
                $pdo->commit(); return ['status'=>200, 'offset'=>(int)$old['size_bytes'], 'length'=>(int)$old['size_bytes']];
            }
            $q = $pdo->prepare('SELECT * FROM vision_uploads WHERE project_id=? AND media_id=?'); $q->execute([$project['id'], $data['media']]); $upload = $q->fetch();
            if ($upload && ($upload['sha256'] !== $data['sha256'] || (int)$upload['length'] !== $data['length'] || $upload['mime'] !== $data['mime'])) throw new VisionHttpException(409, 'media_conflict', 'Envoi différent déjà présent.');
            if (!$upload) {
                $hex = bin2hex(random_bytes(16)); $id = substr($hex,0,8).'-'.substr($hex,8,4).'-'.substr($hex,12,4).'-'.substr($hex,16,4).'-'.substr($hex,20);
                $pdo->prepare('INSERT INTO vision_uploads (id,project_id,media_id,`length`,mime,sha256,created_by,expires_at) VALUES (?,?,?,?,?,?,?,DATE_ADD(UTC_TIMESTAMP(3), INTERVAL 24 HOUR))')->execute([$id,$project['id'],$data['media'],$data['length'],$data['mime'],$data['sha256'],$identity['id']]);
                $q = $pdo->prepare('SELECT * FROM vision_uploads WHERE id=?'); $q->execute([$id]); $upload = $q->fetch();
            }
            $status = 201;
        } else {
            $q = $pdo->prepare('SELECT * FROM vision_uploads WHERE project_id=? AND id=? FOR UPDATE'); $q->execute([$project['id'],$id]); $upload = $q->fetch();
            if (!$upload) throw new VisionHttpException(404, 'not_found', 'Envoi introuvable.');
            if (!$upload['completed_at'] && strtotime($upload['expires_at'].' UTC') <= time()) throw new VisionHttpException(410, 'upload_expired', 'Envoi expiré.');
            $part = vision_upload_path($folder, $upload);
            $status = $method === 'HEAD' ? 200 : 204;
            if ($method === 'DELETE') {
                if (is_file($part)) unlink($part);
                $pdo->prepare('DELETE FROM vision_uploads WHERE id=?')->execute([$upload['id']]);
            } elseif ($method === 'PATCH') {
                if ($headers['type'] !== 'application/offset+octet-stream') throw new VisionHttpException(415, 'invalid_content_type', 'Type de morceau invalide.');
                if (!preg_match('/^(0|[1-9][0-9]*)$/D', $headers['offset']) || $headers['offset'] !== (string)$upload['offset']) throw new VisionHttpException(409, 'offset_conflict', 'Offset différent.');
                if (!$upload['completed_at']) {
                    $initial = (int)$upload['offset'];
                    $recovery = $folder . '/' . $upload['media_id'];
                    if (!is_file($part) && is_file($recovery) && !is_link($recovery)) rename($recovery,$part);
                    $file = fopen($part, 'c+b');
                    if (!$file || !chmod($part,0600) || !flock($file,LOCK_EX)) throw new RuntimeException('Verrou média indisponible.');
                    $offset = vision_upload_append($file, $input, $initial, (int)$upload['length']);
                    if ($offset === (int)$upload['length']) {
                        try { vision_video_validate($part,$upload['mime'],$upload['sha256']); }
                        catch (VisionHttpException $e) {
                            fclose($file); $file=null; unlink($part);
                            $pdo->prepare('DELETE FROM vision_uploads WHERE id=?')->execute([$upload['id']]); $pdo->commit(); throw $e;
                        }
                        $final = $folder . '/' . $upload['media_id'];
                        if (is_link($final)) throw new RuntimeException('Lien média refusé.');
                        if (!rename($part,$final)) throw new RuntimeException('Finalisation impossible.');
                        $renamed=$final;
                        $pdo->prepare("INSERT INTO vision_media (id,project_id,kind,mime,size_bytes,sha256,created_by) VALUES (?,?,'video',?,?,?,?)")->execute([$upload['media_id'],$project['id'],$upload['mime'],$offset,$upload['sha256'],$upload['created_by']]);
                        $pdo->prepare('UPDATE vision_uploads SET completed_at=UTC_TIMESTAMP(3) WHERE id=?')->execute([$upload['id']]);
                    }
                    $pdo->prepare('UPDATE vision_uploads SET `offset`=? WHERE id=?')->execute([$offset,$upload['id']]); $upload['offset']=$offset;
                }
            }
        }
        $pdo->commit();
        return ['status'=>$status, 'id'=>$upload['id'], 'offset'=>(int)$upload['offset'], 'length'=>(int)$upload['length'], 'expires'=>$upload['expires_at']];
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) { $pdo->rollBack(); if($renamed !== null) rename($renamed,$part); if (is_resource($file) && $initial !== null) ftruncate($file,$initial); }
        throw $e;
    } finally { if (is_resource($file)) fclose($file); }
}
