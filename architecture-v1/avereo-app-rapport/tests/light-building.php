<?php
declare(strict_types=1);

use function Avereo\Building\consult;
use function Avereo\Building\diagnostics;
require dirname(__DIR__).'/frontend/public/api/building-service.php';

$count = 0;
function check(bool $ok, string $what): void {
    global $count;
    if (!$ok) throw new RuntimeException($what);
    $count++;
}
$ban = '00123_4567_00025';
$rnb = 'AABBCC112233';
$home = ['rnb_id'=>$rnb,'status'=>'constructed','addresses'=>[['id'=>$ban]],'shape'=>[
    'type'=>'Polygon','coordinates'=>[[[1,42],[2,42],[2,43],[1,43],[1,42]]]]];
$base = ['numero_dpe'=>'A','identifiant_ban'=>$ban,'id_rnb'=>$rnb,'type_batiment'=>'maison',
    'date_etablissement_dpe'=>'2023-08-15','date_fin_validite_dpe'=>'2033-08-14','etiquette_dpe'=>'C','etiquette_ges'=>'B'];
$group = ['batiment_groupe_id'=>'G','cle_interop_adr'=>$ban,'nb_log'=>1,'usage_principal_bdnb_open'=>'Résidentiel individuel'];
$source = [
    'rnb'=>['results'=>[$home]], 'groups'=>[$group],
    'construction'=>[['rnb_id'=>$rnb,'batiment_groupe_id'=>'G','fictive_geom_cstr'=>false]],
    'energy'=>['total'=>1,'results'=>[$base]],'parcel'=>['features'=>[['properties'=>['idu'=>'TEST']]]],
];
$input = ['action'=>'inspect','point'=>[1.5,42.5],'ban'=>$ban];
$read = static fn(array $overrides=[], array $change=[]) => consult($change+$input,
    static fn(array $requests) => array_intersect_key($overrides+$source,$requests));
$result = $read();
check($result['linked'] && $result['id']===$rnb && $result['parcels']===['TEST'],'coherent footprint');
check($read([],['point'=>[1,42.5]])['state']==='ambiguous','boundary');
check($read([],['point'=>[4,42]])['state']==='outside','outside');
check($read(['rnb'=>['results'=>[$home,['rnb_id'=>'BBBBCCCCDDDD']+$home]]])['state']==='ambiguous','overlap');
$courtyard=$home;
$courtyard['shape']['coordinates'][]=[[1.4,42.4],[1.6,42.4],[1.6,42.6],[1.4,42.6],[1.4,42.4]];
check($read(['rnb'=>['results'=>[$courtyard]]])['state']==='outside','courtyard');
check(!$read(['rnb'=>['next'=>true,'results'=>[$home]]])['linked'],'partial contours');
check(!$read(['rnb'=>['results'=>[['addresses'=>[]]+$home]]])['linked'],'unlinked');
check(!$read(['construction'=>[['fictive_geom_cstr'=>true]+$source['construction'][0]]])['linked'],'fictive');
check($read(['energy'=>null])['dpe']===null,'unavailable');
check($read(['energy'=>['total'=>0,'results'=>[]]])['dpe']['total']===0,'no result');
$diag = static fn(array $rows, string $scope='maison', ?int $total=null) => diagnostics(
    ['results'=>$rows,'total'=>$total ?? count($rows)],$ban,$rnb,$scope,'2026-12-16');
$update=['numero_dpe'=>'B','numero_dpe_remplace'=>'A']+$base;
check($diag([$update,$base,$update])['record']['reference']==='B','replacement');
check(!isset($diag([$base,['etiquette_dpe'=>'B']+$base])['record']),'contradiction');
check(!isset($diag([$base],'maison',201)['record']),'truncated');
check(!isset($diag([$base,['numero_dpe'=>'B']+$base])['record']),'competing');
foreach ([['id_rnb'=>null],['identifiant_ban'=>'other'],['date_etablissement_dpe'=>'2023-02-29'],
    ['date_fin_validite_dpe'=>'2026-12-15'],['type_batiment'=>'appartement']] as $change) {
    check(!isset($diag([$change+$base])['record']),'mismatch');
}
$whole=$diag([['type_batiment'=>'appartement','numero_dpe'=>'PRIVATE']+$base,
    ['type_batiment'=>'immeuble','numero_dpe'=>'PUBLIC']+$base],'immeuble');
check($whole['record']['reference']==='PUBLIC' && !str_contains(json_encode($whole),'PRIVATE'),'apartment privacy');
foreach ([['url'=>'invalid'],['point'=>[190,42]],['point'=>[1,'42']],['ban'=>'abc/def'],['action'=>'bad']] as $change) {
    try { $read([], $change); throw new RuntimeException('Unexpected input accepted'); }
    catch (InvalidArgumentException) { $count++; }
}
echo "PASS Rapport building service ($count checks)\n";
