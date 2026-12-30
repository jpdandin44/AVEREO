<?php
declare(strict_types=1);

// Included only by the loopback account fixture, never by the deployed front controller.
if (!isset($lightReview, $db, $repo) || !$lightReview || getenv('APP_ENV') !== 'local') {
    http_response_code(403);
    exit;
}
if (!in_array($path, ['/fixture/light-entry', '/fixture/light-access'], true)) return;

header('Cache-Control: no-store');
header('Referrer-Policy: no-referrer');
require dirname($db) . '/light-gate.php';
$config = [
    'environment' => 'local',
    'connect_launch_secret' => getenv('APP_LAUNCH_RAPPORT_LIGHT_SECRET'),
    'connect_launch_nonce_directory' => dirname($db) . '/nonces',
    'connect_gate_cookie' => 'AVEREO_RAPPORT_LIGHT_LOCAL',
    'connect_trial_access_file' => $db . '.policy.json',
];
try {
    if ($_SERVER['REQUEST_METHOD'] !== 'GET' || AVEREO_GATE_APP !== 'rapport-light') throw new RuntimeException();
    if ($path === '/fixture/light-entry') {
        $ticket = (string)($_GET['ticket'] ?? '');
        $payload = avereo_gate_decode_signed($ticket, $config['connect_launch_secret']);
        $identity = avereo_gate_normalize_identity($payload['identity'] ?? null);
    } else {
        $identity = avereo_gate_identity($config);
    }
    $id = (int)$identity['id'];
    $rule = $policy->locked(fn() => $policy->priorRule($id));
    if ($id !== $fixtureActor || !$repo->canLaunchApplication($id, AVEREO_GATE_APP)
        || !in_array(AVEREO_GATE_APP, $rule['applications'] ?? [], true)) throw new RuntimeException();
    if ($path === '/fixture/light-entry') {
        avereo_gate_exchange_ticket($config, $ticket);
        header('Location: http://127.0.0.1:5198/#club-slh', true, 303);
        exit;
    }
    header('Content-Type: application/json');
    echo json_encode(['application' => AVEREO_GATE_APP,
        'session' => hash_hmac('sha256', $_COOKIE[$config['connect_gate_cookie']], $config['connect_launch_secret'])], JSON_THROW_ON_ERROR);
} catch (Throwable) {
    http_response_code(403);
    echo 'Accès à Rapport Light indisponible.';
}
exit;
