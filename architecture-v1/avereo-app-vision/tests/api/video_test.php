<?php
declare(strict_types=1);
require_once __DIR__.'/http_support.php';
require_once __DIR__.'/migrations_test.php';
require_once __DIR__.'/../../frontend/public/api/lib/http.php';
require_once __DIR__.'/../../frontend/public/api/lib/sync.php';
require_once __DIR__.'/../../frontend/public/api/lib/televersement.php';
function vision_video_fixture(): string { return "\x00\x00\x00\x18ftypmp42".str_repeat('video-fictive',100); }
function vision_video_meta(string $id, string $raw): string {
    return 'media '.base64_encode($id).',mime '.base64_encode('video/mp4').',sha256 '.base64_encode(hash('sha256',$raw));
}
vision_test('video : métadonnées, signature, empreinte, plages et validation stricte',function() {
    $raw=vision_video_fixture(); $id='87654321-1234-4234-8234-123456789012';
    $m=vision_video_meta($id,$raw);
    vision_assert_same(strlen($raw),vision_upload_metadata($m,(string)strlen($raw))['length']);
    foreach (['0','1073741825','-1','1.2'] as $n) vision_assert_throws(fn()=>vision_upload_metadata($m,$n),VisionHttpException::class);
    foreach (['','media !!!',$m.',mime eA==',str_replace(base64_encode($id),'Li4v',$m)] as $bad) vision_assert_throws(fn()=>vision_upload_metadata($bad,'10'),VisionHttpException::class);
    $path=tempnam(sys_get_temp_dir(),'vision-video-');
    try {
        file_put_contents($path,$raw);vision_video_validate($path,'video/mp4',hash('sha256',$raw));
        vision_assert_throws(fn()=>vision_video_validate($path,'video/mp4',str_repeat('0',64)),VisionHttpException::class);
        file_put_contents($path,'texte.mp4');vision_assert_throws(fn()=>vision_video_validate($path,'video/mp4',hash('sha256','texte.mp4')),VisionHttpException::class);
    } finally {unlink($path);}
    foreach (['bytes=2-5'=>[2,5],'bytes=5-'=>[5,9],'bytes=-3'=>[7,9],'bytes=0-99'=>[0,9]] as $range=>$expected) vision_assert_same($expected,vision_media_range($range,10));
    foreach (['bytes=10-','bytes=5-2','bytes=-0','bytes=0-2,4-6','xxx'] as $range) vision_assert_throws(fn()=>vision_media_range($range,10),VisionHttpException::class);
    $data=['pieceId'=>'salon','xMm'=>0,'yMm'=>1,'prisLe'=>'2026-11-28T12:00:00Z','dureeS'=>600,'tailleOctets'=>1073741824,'mime'=>'video/mp4','sha256'=>hash('sha256',$raw)];
    vision_assert_true(vision_terrain_valid('video',$data));
    foreach (['dureeS'=>601,'tailleOctets'=>1073741825,'mime'=>'text/plain','pieceId'=>'../','intrus'=>1] as $key=>$value) vision_assert_false(vision_terrain_valid('video',[$key=>$value]+$data));
    unset($data['pieceId']);vision_assert_false(vision_terrain_valid('video',$data));
});
vision_test('video : streaming borné et rollback du morceau excessif',function() {
    $file=tmpfile();$input=tmpfile();fwrite($input,str_repeat('x',8388609));rewind($input);
    fwrite($file,'abc');
    try {vision_assert_throws(fn()=>vision_upload_append($file,$input,3,1073741824),VisionHttpException::class);vision_assert_same(3,fstat($file)['size']);}
    finally {fclose($file);fclose($input);}
});
vision_test('video : un temporaire plus court que l\'offset reconnu n\'est jamais complété par des zéros (410)',function() {
    $file=tmpfile();$input=tmpfile();fwrite($input,'X');rewind($input);fwrite($file,'abc');
    try {
        $e=null; try {vision_upload_append($file,$input,5,100);} catch (VisionHttpException $x) {$e=$x;}
        vision_assert_true($e instanceof VisionHttpException);vision_assert_same(410,$e->status);
        vision_assert_same(3,fstat($file)['size']);
    } finally {fclose($file);fclose($input);}
});
vision_test('video API (relecture sécurité) : identifiant réservé, plafond d\'envois ouverts, purge des envois expirés',function() {
    $user=vision_api_user();$config=vision_api_test_config();
    $project=vision_api('POST','/api/projects.php',$user,['name'=>'Vidéo fictive relecture'])['json']['project']['id'];
    $raw=vision_video_fixture();
    $url='/api/televersement.php?project='.$project;
    $h=['Authorization'=>'Bearer '.$config['api_token'],'X-Vision-Local-User'=>$user,'X-Vision-Expected-Identity'=>'local:'.$user,'Tus-Resumable'=>'1.0.0'];
    $ids=[];$locations=[];
    for ($i=1;$i<=3;$i++) {
        $ids[$i]=sprintf('12345678-1234-4234-8234-%012d',$i);
        $c=vision_http('POST',$url,['Upload-Length'=>(string)strlen($raw),'Upload-Metadata'=>vision_video_meta($ids[$i],$raw)]+$h);
        vision_assert_same(201,$c['status']);$locations[$i]='/api/'.$c['headers']['location'];
    }
    // Une photo ne peut pas prendre l'identifiant réservé par un envoi vidéo.
    $png=vision_test_png();
    $put=vision_http('PUT','/api/medias.php?project='.$project.'&id='.$ids[1],['Content-Type'=>'image/png','X-Vision-Sha256'=>hash('sha256',$png)]+$h,$png);
    vision_assert_same(409,$put['status']);vision_assert_same('media_conflict',$put['json']['error']);
    // Quatrième envoi ouvert sur le même projet : refusé.
    $quatre=vision_http('POST',$url,['Upload-Length'=>(string)strlen($raw),'Upload-Metadata'=>vision_video_meta('12345678-1234-4234-8234-000000000004',$raw)]+$h);
    vision_assert_same(429,$quatre['status']);vision_assert_same('too_many_uploads',$quatre['json']['error']);
    // Un envoi expiré libère sa place : la création suivante le purge (ligne supprimée).
    vision_assert_same(204,vision_http('PATCH',$locations[2],['Content-Type'=>'application/offset+octet-stream','Upload-Offset'=>'0']+$h,substr($raw,0,50))['status']);
    parse_str(parse_url($locations[2],PHP_URL_QUERY),$query);$pdo=vision_migration_test_pdo();
    $pdo->prepare('UPDATE vision_uploads SET expires_at=DATE_SUB(UTC_TIMESTAMP(),INTERVAL 1 HOUR) WHERE id=?')->execute([$query['upload']]);
    vision_assert_same(201,vision_http('POST',$url,['Upload-Length'=>(string)strlen($raw),'Upload-Metadata'=>vision_video_meta('12345678-1234-4234-8234-000000000005',$raw)]+$h)['status']);
    $reste=$pdo->prepare('SELECT COUNT(*) FROM vision_uploads WHERE id=?');$reste->execute([$query['upload']]);
    vision_assert_same(0,(int)$reste->fetchColumn());
    foreach ([1,3] as $i) vision_assert_same(204,vision_http('DELETE',$locations[$i],$h)['status']);
});
vision_test('video API : trois morceaux, reprise, droits, expiration, abandon, idempotence et Range',function() {
    $user=vision_api_user();$config=vision_api_test_config();
    $project=vision_api('POST','/api/projects.php',$user,['name'=>'Vidéo fictive T12'])['json']['project']['id'];
    $raw=vision_video_fixture(); $id='87654321-1234-4234-8234-123456789012';
    $url='/api/televersement.php?project='.$project;
    $h=['Authorization'=>'Bearer '.$config['api_token'],'X-Vision-Local-User'=>$user,'X-Vision-Expected-Identity'=>'local:'.$user,'Tus-Resumable'=>'1.0.0'];
    $post=['Upload-Length'=>(string)strlen($raw),'Upload-Metadata'=>vision_video_meta($id,$raw)]+$h;
    vision_assert_same(401,vision_http('POST',$url,['Tus-Resumable'=>'1.0.0'])['status']);
    vision_assert_same(413,vision_http('POST',$url,['Upload-Length'=>'1073741825']+$post)['status']);
    vision_assert_same(422,vision_http('POST',$url,['Upload-Metadata'=>'media !!!']+$post)['status']);
    $created=vision_http('POST',$url,$post);vision_assert_same(201,$created['status']);
    $location='/api/'.$created['headers']['location'];
    vision_assert_same(404,vision_api('HEAD',$location,vision_api_user(),null,['Tus-Resumable'=>'1.0.0'])['status']);
    vision_assert_same(409,vision_http('HEAD',$location,['X-Vision-Expected-Identity'=>'local:autre']+$h)['status']);
    vision_assert_same('0',vision_http('HEAD',$location,$h)['headers']['upload-offset']);
    $patch=['Content-Type'=>'application/offset+octet-stream']+$h;
    vision_assert_same(409,vision_http('PATCH',$location,['Upload-Offset'=>'1']+$patch,'x')['status']);
    vision_assert_same(413,vision_http('PATCH',$location,['Upload-Offset'=>'0']+$patch,str_repeat('x',8388609))['status']);
    vision_assert_same('0',vision_http('HEAD',$location,$h)['headers']['upload-offset']);
    $pos=0;
    foreach ([substr($raw,0,100),substr($raw,100,100),substr($raw,200)] as $chunk) {
        // HEAD relit la vérité serveur après l'interruption simulée entre chaque requête.
        vision_assert_same((string)$pos,vision_http('HEAD',$location,$h)['headers']['upload-offset']);
        $reply=vision_http('PATCH',$location,['Upload-Offset'=>(string)$pos]+$patch,$chunk);
        vision_assert_same(204,$reply['status']);$pos+=strlen($chunk);vision_assert_same((string)$pos,$reply['headers']['upload-offset']);
    }
    vision_assert_same(200,vision_http('POST',$url,$post)['status']);
    $other=vision_video_meta($id,$raw.'x');vision_assert_same(409,vision_http('POST',$url,['Upload-Metadata'=>$other]+$post)['status']);
    $get='/api/medias.php?project='.$project.'&id='.$id;
    $read=vision_http('GET',$get,$h);vision_assert_same(200,$read['status']);vision_assert_same(hash('sha256',$raw),hash('sha256',$read['raw']));
    foreach (['bytes=0-9'=>substr($raw,0,10),'bytes=10-'=>substr($raw,10),'bytes=-10'=>substr($raw,-10)] as $range=>$expected) {
        $read=vision_http('GET',$get,['Range'=>$range]+$h);vision_assert_same(206,$read['status']);vision_assert_same($expected,$read['raw']);
    }
    vision_assert_same(416,vision_http('GET',$get,['Range'=>'bytes=999999-']+$h)['status']);
    vision_api('PATCH','/api/projects.php?id='.$project,$user,['status'=>'archived']);
    vision_assert_same(409,vision_http('HEAD',$location,$h)['status']);
    vision_api('PATCH','/api/projects.php?id='.$project,$user,['status'=>'active']);
    vision_assert_same(204,vision_http('DELETE',$location,$h)['status']);
    vision_assert_same(200,vision_http('DELETE',$get,$h)['status']);
    // Trois envois distincts : empreinte fausse, type faux, expiration forcée en base locale.
    foreach (['empreinte','type','expiration'] as $case) {
        $mid=sprintf('87654321-1234-4234-8234-%012d',random_int(1,999999999));
        $body=$case==='type'?'texte.mp4':$raw;
        $metadata=vision_video_meta($mid,$case==='empreinte'?$body.'x':$body);
        $create=vision_http('POST',$url,['Upload-Metadata'=>$metadata,'Upload-Length'=>(string)strlen($body)]+$h);
        vision_assert_same(201,$create['status']);$loc='/api/'.$create['headers']['location'];
        if($case==='expiration') {
            parse_str(parse_url($loc,PHP_URL_QUERY),$query);$pdo=vision_migration_test_pdo();
            $pdo->prepare('UPDATE vision_uploads SET expires_at=DATE_SUB(UTC_TIMESTAMP(),INTERVAL 1 HOUR) WHERE id=?')->execute([$query['upload']]);
            vision_assert_same(410,vision_http('HEAD',$loc,$h)['status']);
        } else {
            $reply=vision_http('PATCH',$loc,['Upload-Offset'=>'0']+$patch,$body);
            vision_assert_same(422,$reply['status']);vision_assert_same($case==='type'?'type_refuse':'empreinte_differente',$reply['json']['error']);
        }
    }
});
vision_test('video migration 005 : deux passages préservent données, ordinaux et autres colonnes',function() {
    $pdo=vision_migration_test_pdo();$tables=['vision_objects','vision_sync_log','vision_media'];
    $snapshot=static function($table) use($pdo) {
        $cols=$pdo->query("SHOW COLUMNS FROM $table")->fetchAll();
        $fields=array_map(fn($c)=>"COALESCE(CAST(`{$c['Field']}` AS CHAR),'NULL')",$cols);
        $hash=$pdo->query("SELECT COUNT(*) n,COALESCE(BIT_XOR(CRC32(CONCAT_WS('#',".implode(',',$fields).",kind+0))),0) h FROM $table")->fetch();
        return [$hash,array_values(array_filter($cols,fn($c)=>$c['Field']!=='kind'))];
    };
    foreach($tables as $t) $before[$t]=$snapshot($t);
    $sql=file_get_contents(__DIR__.'/../../database/migrations/005_extend_vision_media_video.sql');
    for($i=0;$i<2;$i++) {$q=$pdo->query($sql);do {} while($q->nextRowset());}
    foreach($tables as $t) vision_assert_same($before[$t],$snapshot($t),$t);
});
