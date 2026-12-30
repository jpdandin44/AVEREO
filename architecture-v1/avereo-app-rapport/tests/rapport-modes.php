<?php
declare(strict_types=1);
require __DIR__ . '/../frontend/preview/light/modes.php';

$count = 0;
function expectMode(bool $ok): void {
    global $count;
    if (!$ok) throw new LogicException('Contrôle en échec au rang ' . ($count + 1));
    $count++;
}
function deniedMode(callable $fn): void {
    try { $fn(); } catch (RuntimeException) { expectMode(true); return; }
    expectMode(false);
}

$lightOnly = ['light' => true, 'full' => false];
expectMode(rapport_demo_modes('slh') === $lightOnly + ['demo' => true, 'session' => 'demo-slh']);
expectMode(!rapport_demo_modes('full')['light'] && rapport_demo_modes('full')['full']);
expectMode(rapport_demo_modes('both')['light'] && rapport_demo_modes('both')['full']);
deniedMode(fn() => rapport_demo_modes('unknown'));
deniedMode(fn() => rapport_modes([], FULL_ACTIONS));
deniedMode(fn() => rapport_modes(['rapport'], ['read']));

$file = tempnam(sys_get_temp_dir(), 'rapport-modes-');
$secret = bin2hex(random_bytes(32));
$config = ['environment' => 'local', 'auth_mode' => 'connect_gateway', 'connect_gate_cookie' => LOCAL_GATE,
    'connect_launch_secret' => $secret, 'connect_trial_access_file' => $file,
];
$now = time();
$payload = ['v' => 2, 'kind' => 'gate', 'app' => 'rapport', 'iat' => $now, 'exp' => $now + 600,
    'nonce' => bin2hex(random_bytes(16)), 'identity' => ['provider' => 'avereo_connect', 'id' => '42']];
$body = avereo_gate_base64url_encode(json_encode($payload, JSON_THROW_ON_ERROR));
$cookie = $body . '.' . avereo_gate_base64url_encode(hash_hmac('sha256', $body, $secret, true));
$rule = ['status' => 'active', 'applications' => ['rapport-light', 'rapport'], 'not_before' => $now - 60, 'not_after' => $now + 700,
    'access_profile' => ['id' => 'habitologue', 'name' => 'Habitologue', 'template' => 'habitologue'], 'report_actions' => []];
$write = function (array $changes = []) use ($file, $rule): void {
    file_put_contents($file, json_encode(['version' => 1, 'accounts' => ['42' => array_replace($rule, $changes)]], JSON_THROW_ON_ERROR));
};
try {
    $write();
    $access = rapport_connect_modes($config, $cookie);
    expectMode(!$access['demo'] && array_intersect_key($access, $lightOnly) === $lightOnly);
    deniedMode(fn() => rapport_connect_modes($config, ''));
    deniedMode(fn() => rapport_connect_modes($config, $cookie . 'x'));
    deniedMode(fn() => rapport_connect_modes(['environment' => 'preproduction'] + $config, $cookie));
    // No métier or technical action can add an application. A Full session still needs its own grant.
    $write(['applications'=>['rapport-light','coupe'], 'report_actions'=>FULL_ACTIONS, 'report_technical_create'=>true]);
    deniedMode(fn() => rapport_connect_modes($config, $cookie));
    $rights = api_profile_access($config, $payload['identity']);
    expectMode($rights['actions'] === [] && !$rights['technicalReport']);
    expectMode(rapport_modes(['rapport-light', 'coupe'], FULL_ACTIONS) === $lightOnly);
    $write(['applications'=>['projet']]);
    deniedMode(fn() => rapport_connect_modes($config, $cookie));
    foreach ([['habitologue', false], ['architecte', false], ['habitologue', true]] as [$id, $light]) {
        $apps = $light ? ['rapport','rapport-light'] : ['rapport'];
        $profile = ['id'=>$id, 'name'=>ucfirst($id), 'template'=>$id];
        $write(['applications'=>$apps, 'access_profile'=>$profile, 'report_actions'=>FULL_ACTIONS]);
        $modes = rapport_connect_modes($config, $cookie);
        expectMode($modes['full'] && $modes['light'] === $light);
    }
    $write(['applications'=>['rapport'], 'report_actions'=>[]]);
    deniedMode(fn() => rapport_connect_modes($config, $cookie));
    foreach ([['status' => 'disabled'], ['not_after' => $now], ['sessions_revoked_at' => $now]] as $change) {
        $write($change);
        deniedMode(fn() => rapport_connect_modes($config, $cookie));
    }
    file_put_contents($file, '{"version":1,"accounts":{}}');
    deniedMode(fn() => rapport_connect_modes($config, $cookie));
    echo "$count contrôles des modes Rapport réussis.\n";
} finally {
    unlink($file);
}
