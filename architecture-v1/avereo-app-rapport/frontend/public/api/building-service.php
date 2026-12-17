<?php
declare(strict_types=1);

namespace Avereo\Building;

const ADDRESS = 'https://data.geopf.fr/geocodage/search';
const RNB = 'https://rnb-api.beta.gouv.fr/api/alpha/buildings/';
const BDNB = 'https://api.bdnb.io/v1/bdnb/donnees/';
const ENERGY = 'https://data.ademe.fr/data-fair/api/v1/datasets/dpe03existant/lines';
const CADASTRE = 'https://apicarto.ign.fr/api/cadastre/parcelle';
const GROUP = 'batiment_groupe_id,cle_interop_adr,annee_construction,nb_log,nb_niveau,mat_mur_txt,mat_toit_txt,usage_principal_bdnb_open';
const CONSTRUCTION = 'batiment_groupe_id,rnb_id,s_geom_cstr,hauteur,fictive_geom_cstr';
const FIELDS = 'numero_dpe,date_etablissement_dpe,date_fin_validite_dpe,numero_dpe_remplace,id_rnb,provenance_id_rnb,identifiant_ban,type_batiment,etiquette_dpe,etiquette_ges,surface_habitable_logement,surface_habitable_immeuble,type_energie_principale_chauffage,type_ventilation,conso_5_usages_par_m2_ep,emission_ges_5_usages_par_m2';

// Only server-defined URLs. No redirect, credentials, address logging or disk cache.
function fetchBatch(array $requests): array
{
    $multi = curl_multi_init();
    $handles = $buffers = $result = [];
    try {
        foreach ($requests as $name => [$base, $params]) {
            $handle = curl_init($base . '?' . http_build_query($params, '', '&', PHP_QUERY_RFC3986));
            $handles[$name] = $handle;
            $buffers[$name] = '';
            curl_setopt_array($handle, [
                CURLOPT_PROTOCOLS => CURLPROTO_HTTPS, CURLOPT_FOLLOWLOCATION => false,
                CURLOPT_CONNECTTIMEOUT_MS => 2500, CURLOPT_TIMEOUT_MS => 6500,
                CURLOPT_HTTPHEADER => ['Accept: application/json'], CURLOPT_ENCODING => '',
                CURLOPT_WRITEFUNCTION => static function ($handle, string $part) use (&$buffers, $name): int {
                    if (strlen($buffers[$name]) + strlen($part) > 3145728) return 0;
                    $buffers[$name] .= $part;
                    return strlen($part);
                },
            ]);
            if (PHP_OS_FAMILY === 'Windows' && defined('CURLSSLOPT_NATIVE_CA')) {
                curl_setopt($handle, CURLOPT_SSL_OPTIONS, CURLSSLOPT_NATIVE_CA);
            }
            curl_multi_add_handle($multi, $handle);
        }
        do {
            if (curl_multi_exec($multi, $active) !== CURLM_OK) throw new \RuntimeException();
            if ($active && curl_multi_select($multi, 0.3) === -1) usleep(10000);
        } while ($active);
        while ($info = curl_multi_info_read($multi)) {
            $handle = $info['handle'];
            $name = array_search($handle, $handles, true);
            if ($info['result'] !== CURLE_OK || curl_getinfo($handle, CURLINFO_RESPONSE_CODE) !== 200) continue;
            $data = json_decode($buffers[$name], true, 32);
            if (is_array($data)) $result[$name] = $data;
        }
    } finally {
        foreach ($handles as $handle) curl_multi_remove_handle($multi, $handle);
        curl_multi_close($multi);
    }
    return $result;
}

function validPoint(mixed $p): bool
{
    return is_array($p) && array_is_list($p) && count($p) === 2
        && (is_float($p[0]) || is_int($p[0])) && (is_float($p[1]) || is_int($p[1]))
        && abs($p[0]) <= 180 && abs($p[1]) <= 90;
}

function validBan(mixed $ban): bool
{
    return is_string($ban) && preg_match('/^[a-zA-Z0-9_-]{5,80}$/D', $ban);
}

function search(string $query, callable $get): array
{
    $rows = $get(['address' => [ADDRESS, ['q'=>trim($query), 'index'=>'address', 'limit'=>5]]])['address']['features'] ?? null;
    if (!is_array($rows)) throw new \RuntimeException();
    $choices = [];
    foreach (array_slice($rows, 0, 5) as $row) {
        $p = $row['properties'] ?? [];
        $start = $row['geometry']['coordinates'] ?? null;
        if (validPoint($start) && validBan($p['id'] ?? null) && is_string($p['label'] ?? null)) {
            $choices[] = ['label'=>$p['label'], 'start'=>$start, 'ban'=>$p['id'], 'type'=>$p['type'] ?? ''];
        }
    }
    return compact('choices');
}

function area(array $point, string $ban, callable $get): ?array
{
    [$x,$y] = $point;
    $shapes = [];
    foreach ([.00135, .00055] as $radius) {
        $bbox = sprintf('%.7F,%.7F,%.7F,%.7F', $x-$radius, $y-.75*$radius, $x+$radius, $y+.75*$radius);
        $data = $get(['rnb'=>[RNB, ['bbox'=>$bbox, 'status'=>'constructed','limit'=>100,'with_geometry'=>1]]])['rnb'] ?? null;
        if (!is_array($data['results'] ?? null)) return null;
        foreach ($data['results'] as $b) {
            $id = $b['rnb_id'] ?? '';
            if (!preg_match('/^[A-Z0-9]{12}$/D', $id) || ($b['status'] ?? '') !== 'constructed'
                || !in_array($b['shape']['type'] ?? '', ['Polygon','MultiPolygon'], true)) continue;
            $addresses = $b['addresses'] ?? [];
            $shapes[$id] = ['rnb_id'=>$id,'shape'=>array_intersect_key($b['shape'], ['type'=>1,'coordinates'=>1]),
                'point'=>$b['point']['coordinates'] ?? null, 'addressed'=>count($addresses)>0,
                'linked'=>in_array($ban, array_column($addresses, 'id'), true)];
        }
        if (empty($data['next'])) break;
    }
    return ['shapes'=>array_values($shapes), 'partial'=>!empty($data['next'])];
}

// Same boundary and courtyard rules as building/match.js. Never infer the nearest roof.
function ringPosition(array $point, array $ring): string
{
    [$x,$y] = $point;
    $inside = false;
    if (count($ring) < 4 || $ring[0] != end($ring)) throw new \RuntimeException();
    for ($i = 1; $i < count($ring); $i++) {
        [$a,$b] = $ring[$i-1];
        [$c,$d] = $ring[$i];
        $cross = ($x-$a)*($d-$b) - ($y-$b)*($c-$a);
        if (abs($cross) <= 1e-10*hypot($c-$a, $d-$b)
            && $x >= min($a,$c) && $x <= max($a,$c) && $y >= min($b,$d) && $y <= max($b,$d)) return 'edge';
        if (($b > $y) !== ($d > $y) && $x < ($c-$a)*($y-$b)/($d-$b)+$a) $inside = !$inside;
    }
    return $inside ? 'inside' : 'outside';
}

function locate(?array $area, array $point): array
{
    if (!$area) return ['unavailable', null];
    $hit = null;
    foreach ($area['shapes'] as $item) {
        $shape = $item['shape'];
        $polygons = $shape['type'] === 'Polygon' ? [$shape['coordinates']] : $shape['coordinates'];
        foreach ($polygons as $polygon) {
            $rings = array_map(fn($ring) => ringPosition($point,$ring), $polygon);
            if (in_array('edge', $rings, true)) return ['ambiguous', null];
            if (array_shift($rings) !== 'inside' || in_array('inside',$rings,true)) continue;
            if ($hit !== null) return ['ambiguous', null];
            $hit = $item;
            break;
        }
    }
    return [$hit ? 'inside' : 'outside', $hit];
}

function characteristics(array $data, string $ban, ?string $id, callable $get): ?array
{
    $groups = $data['groups'] ?? null;
    $rows = $id ? ($data['construction'] ?? null) : [];
    if (!is_array($groups) && (!$id || !is_array($rows))) return null;
    $construction = count($rows ?? []) === 1 && ($rows[0]['rnb_id'] ?? null) === $id
        && ($rows[0]['fictive_geom_cstr'] ?? true) === false
        ? array_intersect_key($rows[0],array_flip(explode(',',CONSTRUCTION))) : null;
    $key = $construction['batiment_groupe_id'] ?? '';
    $group = null;
    $partial = $groups === null || $rows === null || count($groups) > 20;
    foreach ($groups ?? [] as $candidate) {
        if ($key && $candidate['batiment_groupe_id'] === $key && $candidate['cle_interop_adr'] === $ban) {
            $group = $candidate;
            break;
        }
    }
    $coherent = $group !== null;
    if (!$group && preg_match('/^[A-Za-z0-9_-]+$/D',$key)) {
        $fallback = $get(['group'=>[BDNB.'batiment_groupe_complet_adresse',
            ['batiment_groupe_id'=>'eq.'.$key,'select'=>GROUP,'limit'=>1]]]);
        if (!isset($fallback['group'])) $partial = true;
        if (($fallback['group'][0]['batiment_groupe_id'] ?? null) === $key) $group = $fallback['group'][0];
    }
    $columns = array_flip(explode(',',GROUP));
    return compact('construction','coherent','partial') + ['groups'=>isset($groups) ? count($groups) : null,
        'group'=>$group ? array_intersect_key($group,$columns) : null,
        'addressOnly'=>!$construction && count($groups ?? []) === 1 ? array_intersect_key($groups[0],$columns) : null];
}

function validDate(mixed $value): bool
{
    return is_string($value) && preg_match('/^(\d{4})-(\d{2})-(\d{2})$/D',$value,$m)
        && checkdate((int)$m[2], (int)$m[3], (int)$m[1]);
}

// Count apartments, but never return their DPE references or individual characteristics.
function diagnostics(?array $data, string $ban, ?string $rnb, ?string $scope, string $today): ?array
{
    if (!is_array($data['results'] ?? null) || !is_int($data['total'] ?? null)) return null;
    $unique = $replaced = [];
    $total = $data['total'];
    $incomplete = count($data['results']) !== $total;
    foreach ($data['results'] as $row) {
        $id = trim($row['numero_dpe'] ?? '');
        if ($id === '') { $incomplete = true; continue; }
        unset($row['_score']);
        ksort($row);
        if (isset($unique[$id]) && $unique[$id] !== $row) $incomplete = true;
        $unique[$id] = $row;
        if (!empty($row['numero_dpe_remplace'])) $replaced[trim($row['numero_dpe_remplace'])] = true;
    }
    $types = $buildingTypes = ['maison'=>0, 'immeuble'=>0, 'appartement'=>0];
    $atAddress = $atBuilding = $both = 0;
    $mixed = false;
    $current = [];
    foreach ($unique as $id=>$row) {
        $type = $row['type_batiment'] ?? '';
        $address = ($row['identifiant_ban'] ?? '') === $ban;
        $building = $rnb !== null && ($row['id_rnb'] ?? '') === $rnb;
        if ($address) {
            $atAddress++;
            if (isset($types[$type])) $types[$type]++;
            if ($building) $both++;
        }
        if ($building) {
            $atBuilding++;
            if (isset($buildingTypes[$type])) $buildingTypes[$type]++;
            if ($type !== 'maison') $mixed = true;
        }
        if (!isset($replaced[$id]) && $type === $scope && ($building || (empty($row['id_rnb']) && $address))
            && validDate($row['date_etablissement_dpe'] ?? null) && validDate($row['date_fin_validite_dpe'] ?? null)
            && $row['date_etablissement_dpe'] <= $today && $row['date_fin_validite_dpe'] >= $today) $current[] = $row;
    }
    $summary = compact('total','incomplete','atAddress','types','atBuilding','buildingTypes','both');
    if (!$scope || !$rnb || !validDate($today) || $incomplete || count($current) !== 1
        || ($scope === 'maison' && $mixed)) return $summary;
    $d = $current[0];
    if (($d['id_rnb'] ?? '') !== $rnb || ($d['identifiant_ban'] ?? '') !== $ban
        || !preg_match('/^[A-G]$/D',$d['etiquette_dpe'] ?? '') || !preg_match('/^[A-G]$/D',$d['etiquette_ges'] ?? '')) return $summary;
    $summary['record'] = [
        'scope'=>$scope, 'reference'=>$d['numero_dpe'], 'issued'=>$d['date_etablissement_dpe'],
        'until'=>$d['date_fin_validite_dpe'], 'energy'=>$d['etiquette_dpe'], 'climate'=>$d['etiquette_ges'],
        'link'=>$d['provenance_id_rnb'] ?? null, 'consumption'=>$d['conso_5_usages_par_m2_ep'] ?? null,
        'emissions'=>$d['emission_ges_5_usages_par_m2'] ?? null,
        'area'=>$d[$scope === 'maison' ? 'surface_habitable_logement' : 'surface_habitable_immeuble'] ?? null,
        'heating'=>$d['type_energie_principale_chauffage'] ?? null, 'ventilation'=>$d['type_ventilation'] ?? null,
    ];
    return $summary;
}

function consult(array $input, callable $get): array
{
    $action = $input['action'] ?? null;
    if ($action === 'search' && count($input) === 2 && is_string($input['query'] ?? null)
        && preg_match('/^.{3,180}$/uD',trim($input['query']))) return search($input['query'],$get);
    $point = $input['point'] ?? null;
    $ban = $input['ban'] ?? null;
    if (!in_array($action, ['area','inspect'], true) || count($input) !== 3 || !validPoint($point) || !validBan($ban)) {
        throw new \InvalidArgumentException();
    }
    $area = area($point,$ban,$get);
    if ($action === 'area') return $area ?? throw new \RuntimeException();
    [$state,$hit] = locate($area,$point);
    $id = $hit['rnb_id'] ?? null;
    $query = 'identifiant_ban:"'.$ban.'"' . ($id ? ' OR id_rnb:"'.$id.'"' : '');
    $requests = [
        'groups'=>[BDNB.'batiment_groupe_complet_adresse', ['cle_interop_adr'=>'eq.'.$ban,'select'=>GROUP,'limit'=>21]],
        'energy'=>[ENERGY,['qs'=>$query,'size'=>200,'select'=>FIELDS]],
        'parcel'=>[CADASTRE,['geom'=>json_encode(['type'=>'Point','coordinates'=>$point], JSON_THROW_ON_ERROR)]],
    ];
    if ($id) $requests['construction'] = [BDNB.'batiment_construction',['rnb_id'=>'eq.'.$id,'select'=>CONSTRUCTION,'limit'=>2]];
    $data = $get($requests);
    $parcels = isset($data['parcel']['features']) ? array_values(array_filter(array_map(
        fn($p)=>$p['properties']['idu'] ?? null, $data['parcel']['features']))) : null;
    $info = characteristics($data,$ban,$id,$get);
    $linked = !empty($hit['linked']) && !$area['partial'] && !empty($info['coherent']) && !$info['partial'];
    $group = $info['group'] ?? [];
    $usage = $group['usage_principal_bdnb_open'] ?? '';
    $count = $group['nb_log'] ?? null;
    $scope = null;
    if ($linked && $count === 1 && $usage === 'Résidentiel individuel') $scope = 'maison';
    if ($linked && $count > 1 && $usage === 'Résidentiel collectif') $scope = 'immeuble';
    $now = new \DateTimeImmutable('now', new \DateTimeZone('Europe/Paris'));
    $dpe = diagnostics($data['energy'] ?? null,$ban,$id,$scope,$now->format('Y-m-d'));
    $checkedAt = $now->format(DATE_ATOM);
    return compact('area','state','id','linked','info','dpe','parcels','checkedAt');
}

function respond(): never
{
    header('Cache-Control: no-store');
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    $origin = (PHP_SAPI === 'cli-server' ? 'http://' : 'https://') . $_SERVER['HTTP_HOST'];
    try {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST' || ($_SERVER['HTTP_ORIGIN'] ?? '') !== $origin
            || ($_SERVER['CONTENT_TYPE'] ?? '') !== 'application/json') {
            http_response_code(403);
            exit('{}');
        }
        $bytes = file_get_contents('php://input',false,null,0,2049);
        $input = strlen($bytes) <= 2048 ? json_decode($bytes,true,5) : null;
        if (!is_array($input)) throw new \InvalidArgumentException();
        echo json_encode(consult($input, __NAMESPACE__ . '\\fetchBatch'), JSON_THROW_ON_ERROR);
        exit;
    } catch (\InvalidArgumentException) {
        http_response_code(400);
    } catch (\Throwable) {
        http_response_code(502);
    }
    exit('{}');
}
