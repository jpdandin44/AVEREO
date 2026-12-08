<?php
declare(strict_types=1);
const AVEREO_GATE_APP = 'passeport-immo';
require dirname(__DIR__) . '/connect/session.php';
require __DIR__ . '/storage.php';
require __DIR__ . '/sharing.php';
require __DIR__ . '/publications.php';
require __DIR__ . '/reviews.php';
header('Cache-Control: private, no-store');
header('X-Content-Type-Options: nosniff');
header('Content-Type: application/json; charset=utf-8');
function passeport_json(mixed $data, int $status=200): never {
    http_response_code($status); echo json_encode($data,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE); exit;
}
try {
    $config=avereo_gate_config();
    if (empty($config['storage_enabled'])) throw new PasseportError(503,'Stockage serveur non configuré.');
    try { $session=passeport_session($config); } catch (Throwable) { throw new PasseportError(401,'Votre session a expiré. Rouvrez Passeport Immo depuis CONNECT.'); }
    $owner=passeport_identity($session);
    $method=$_SERVER['REQUEST_METHOD'] ?? 'GET';
    if (!in_array($method,['GET','PUT','POST','PATCH','DELETE'],true)) throw new PasseportError(405,'Méthode non autorisée.');
    if ($method !== 'GET') {
        $origin=(string)($config['storage_origin'] ?? '');
        if ($origin === '' || ($_SERVER['HTTP_ORIGIN'] ?? '') !== $origin
            || !hash_equals(passeport_csrf($config,$session),(string)($_SERVER['HTTP_X_PASSEPORT_CSRF'] ?? ''))) {
            throw new PasseportError(403,'Origine ou autorisation d’écriture invalide.');
        }
        if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0)>avereo_volume_limits()['uploadRequestBytes']) throw new PasseportError(413,'Cet envoi dépasse la limite de '.avereo_volume_label(avereo_volume_limits()['documentBatchBytes']).' de fichiers. Répartissez les documents entiers en plusieurs lots.');
    }
    $path=(string)parse_url($_SERVER['REQUEST_URI'] ?? '',PHP_URL_PATH);
    if ($path==='/api/session' && $method==='GET') {
        $profile=$config['storage_profiles'][$owner] ?? ['name'=>'Compte CONNECT','role'=>'user','plan'=>'pro'];
        $fileLimit=filter_var(ini_get('max_file_uploads'),FILTER_VALIDATE_INT,['options'=>['min_range'=>1]]);
        passeport_json(['connectAccount'=>['provider'=>'avereo_connect','id'=>(string)$session['identity']['id']], 'user'=>$profile,'csrf'=>passeport_csrf($config,$session),'expiresAt'=>$session['exp'],'storage'=>'server',
            'documentUploadLimits'=>['filesPerBatch'=>min(100,$fileLimit===false?20:$fileLimit)]]);
    }
    $store=new PasseportStorage($config,$owner);
    $body=[];
    if ($method!=='GET' && !str_starts_with($_SERVER['CONTENT_TYPE'] ?? '', 'multipart/form-data')) {
        if (!str_starts_with($_SERVER['CONTENT_TYPE'] ?? '', 'application/json')) throw new PasseportError(415,'JSON requis.');
        $raw=file_get_contents('php://input',false,null,0,2*1024*1024+1);
        if (strlen($raw)>2*1024*1024) throw new PasseportError(413,'Dossier trop volumineux.');
        try { $body=json_decode($raw,true,64,JSON_THROW_ON_ERROR); } catch (Throwable) { throw new PasseportError(422,'JSON invalide.'); }
        if (!is_array($body)) throw new PasseportError(422,'Corps invalide.');
    }
    if ($path==='/api/workspace') {
        if ($method==='GET') passeport_json($store->workspace());
        if ($method==='PUT') passeport_json($store->saveWorkspace($body));
    }
    if ($path==='/api/share-recipient' && $method==='POST') {
        $store->bien((string)($body['bienId']??''));
        passeport_json((new PasseportSharing($store,$config))->resolve((string)($body['recipient']??'')));
    }
    if ($path==='/api/review-recipient' && $method==='POST') {
        $store->bien((string)($body['bienId']??''));
        passeport_json((new PasseportReviews($store,$config))->resolve((string)($body['recipient']??'')));
    }
    if ($path==='/api/report-reviews' && $method==='GET') passeport_json((new PasseportReviews($store,$config))->listing());
    if (preg_match('#^/api/biens/([A-Za-z0-9_-]{1,64})/report-reviews$#D',$path,$m)) {
        $reviews=new PasseportReviews($store,$config);
        if ($method==='GET') passeport_json($reviews->listing($m[1]));
        if ($method==='POST') {
            $file=$_FILES['review']??null;
            if (!is_array($file) || ($file['error']??-1)!==UPLOAD_ERR_OK || !is_string($file['tmp_name']??null)) throw new PasseportError(422,'Fichier de revue absent ou limite serveur dépassée.');
            $revision=$_POST['revision']??'';
            if (!is_string($revision) || !preg_match('/^(0|[1-9][0-9]{0,8})$/D',$revision)) throw new PasseportError(422,'Révision de revue invalide.');
            passeport_json($reviews->submit($m[1],$file['tmp_name'],['revision'=>(int)$revision,'confirm'=>($_POST['confirm']??'')==='true','recipient'=>$_POST['recipient']??'','expectedRecipient'=>$_POST['expectedRecipient']??'']),201);
        }
        throw new PasseportError(405,'Méthode de revue non autorisée.');
    }
    if (preg_match('#^/api/report-reviews/([a-f0-9]{32})/pdf$#D',$path,$m)) {
        if ($method!=='POST') throw new PasseportError(405,'Méthode PDF non autorisée.');
        $file=$_FILES['pdf']??null;$revision=$_POST['revision']??'';
        if (!is_array($file) || ($file['error']??-1)!==UPLOAD_ERR_OK || !is_string($file['tmp_name']??null)) throw new PasseportError(422,'PDF absent ou limite serveur dépassée.');
        if (!is_string($revision) || !preg_match('/^(0|[1-9][0-9]{0,8})$/D',$revision)) throw new PasseportError(422,'Révision de revue invalide.');
        passeport_json((new PasseportReviews($store,$config))->attachPdf($m[1],$file['tmp_name'],['revision'=>(int)$revision,'confirmLayout'=>($_POST['confirmLayout']??'')==='true','fromWordSha256'=>$_POST['fromWordSha256']??'']),201);
    }
    if (preg_match('#^/api/report-reviews/([a-f0-9]{32})(?:/file/(source|client|expert|word-client|word-expert|final))?$#D',$path,$m)) {
        $reviews=new PasseportReviews($store,$config);
        if ($method==='PATCH' && !isset($m[2])) passeport_json($reviews->change($m[1],$body));
        if ($method==='GET' && isset($m[2])) {
            $file=$reviews->file($m[1],$m[2]);
            header('Content-Type: '.$file['mime']); header('Content-Length: '.$file['size']);
            header('X-Avereo-Review-Sha256: '.$file['sha256']);
            header('Content-Disposition: attachment; filename="'.$file['name'].'"');
            header("Content-Security-Policy: sandbox; default-src 'none'");
            try { readfile($file['path']); } finally { if ($file['temporary']) @unlink($file['path']); }
            exit;
        }
        throw new PasseportError(405,'Méthode de revue non autorisée.');
    }
    if (preg_match('#^/api/biens/([A-Za-z0-9_-]{1,64})/report-publications(?:/([a-f0-9]{32})/source)?$#D',$path,$m)) {
        $publications=new PasseportPublications($store);
        if ($method==='GET' && !isset($m[2])) passeport_json($publications->listing($m[1]));
        if ($method==='POST' && !isset($m[2])) {
            if (($_POST['confirm']??'')!=='true') throw new PasseportError(422,'Confirmez le dépôt de la restitution partageable et de la copie privée.');
            $file=$_FILES['publication']??null;
            if (!is_array($file) || ($file['error']??-1)!==UPLOAD_ERR_OK || !is_string($file['tmp_name']??null)) throw new PasseportError(422,'Fichier absent ou limite serveur dépassée.');
            passeport_json($publications->publish($m[1],$file['tmp_name']),201);
        }
        if ($method==='GET' && isset($m[2])) {
            $source=$publications->source($m[1],$m[2]); $record=$source['record'];
            header('Content-Type: application/zip'); header('Content-Length: '.$record['size']);
            header('X-Avereo-Publication-Sha256: '.$record['sha256']);
            header('Content-Disposition: attachment; filename="rapport-'.$record['id'].'.avereo.zip"');
            header("Content-Security-Policy: sandbox; default-src 'none'"); readfile($source['path']); exit;
        }
    }
    if (preg_match('#^/api/biens/([A-Za-z0-9_-]{1,64})/shares(?:/([a-f0-9]{32}))?$#D',$path,$m)) {
        $sharing=new PasseportSharing($store,$config);
        if($method==='GET' && !isset($m[2]))passeport_json($sharing->outgoing($m[1]));
        if($method==='POST' && !isset($m[2]))passeport_json($sharing->change($m[1],$body),201);
        if($method==='DELETE' && isset($m[2]))passeport_json($sharing->change($m[1],$body,$m[2]));
    }
    if (preg_match('#^/api/shared(?:/([a-f0-9]{32})(?:/documents/([a-f0-9]{32})/file)?)?$#D',$path,$m)) {
        if($method!=='GET')throw new PasseportError(405,'Ce partage est en lecture seule.');
        $sharing=new PasseportSharing($store,$config);
        if(!isset($m[1]))passeport_json(['shares'=>$sharing->incoming()]);
        if(!isset($m[2]))passeport_json($sharing->load($m[1]));
        $row=$sharing->document($m[1],$m[2]);$file=$store->filePath($row);
        header('Content-Type: '.$row['mime']);header('Content-Length: '.$row['size']);
        header("Content-Disposition: attachment; filename=\"document\"; filename*=UTF-8''".rawurlencode($row['name']));
        header("Content-Security-Policy: sandbox; default-src 'none'");readfile($file);exit;
    }
    if (preg_match('#^/api/biens/([A-Za-z0-9_-]{1,64})/(documents|client|document-settings)(?:/([a-f0-9]{32})(/file)?)?$#D',$path,$m)) {
        [, $bien, $kind]=$m; $document=$m[3] ?? null; $file=isset($m[4]);
        if ($kind==='client' && !$document && $method==='POST') passeport_json($store->linkClient($bien,$body));
        if ($kind==='document-settings' && !$document && $method==='PUT') passeport_json($store->saveDocumentSettings($bien,$body));
        if ($kind==='documents') {
            if (!$document && $method==='GET') passeport_json($store->load($bien));
            if (!$document && $method==='POST') {
                $upload=$_FILES['files'] ?? null; $files=[];
                if (!is_array($upload) || !is_array($upload['name'] ?? null)) throw new PasseportError(422,'Aucun fichier reçu ou limite serveur dépassée.');
                if (filter_var($_POST['expectedCount'] ?? null,FILTER_VALIDATE_INT)!==count($upload['name'])) throw new PasseportError(422,'Le nombre de fichiers reçus diffère du lot demandé. Réduisez le lot et réessayez.');
                foreach ($upload['name'] as $i=>$name) {
                    if (($upload['error'][$i] ?? -1)!==UPLOAD_ERR_OK) throw new PasseportError(422,'Un fichier n’a pas été reçu entièrement.');
                    $files[]=['path'=>$upload['tmp_name'][$i],'name'=>$name];
                }
                passeport_json($store->addFiles($bien,$files,(string)($_POST['category'] ?? 'autres')),201);
            }
            if ($document && !$file && $method==='PATCH') passeport_json($store->updateDocument($bien,$document,$body));
            if ($document && !$file && $method==='DELETE') {
                if (($body['confirm'] ?? null)!==true) throw new PasseportError(422,'Confirmation de suppression définitive requise.');
                passeport_json($store->deleteDocument($bien,$document));
            }
            if ($document && $file && $method==='GET') {
                $row=$store->findDocument($bien,$document); $file=$store->filePath($row);
                header('Content-Type: '.$row['mime']); header('Content-Length: '.$row['size']);
                header("Content-Disposition: attachment; filename=\"document\"; filename*=UTF-8''".rawurlencode($row['name']));
                header("Content-Security-Policy: sandbox; default-src 'none'"); readfile($file); exit;
            }
        }
    }
    throw new PasseportError(404,'Ressource introuvable.');
} catch (PasseportError $error) { passeport_json(['error'=>$error->getMessage()],$error->status); }
catch (Throwable $error) {
    $reference=bin2hex(random_bytes(6));
    // No filenames, identities, paths or credentials are returned to the browser or log.
    error_log('Passeport storage '.$reference.' '.get_class($error));
    passeport_json(['error'=>'Stockage serveur indisponible. Référence '.$reference],503);
}
