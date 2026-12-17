<?php
declare(strict_types=1);
require dirname(__DIR__) . '/connect/gate.php';
require __DIR__ . '/profile-access.php';

header('Cache-Control: no-store');
try {
    $config = avereo_gate_config();
    if (($config['building_enabled'] ?? false) !== true
        || !in_array($config['environment'] ?? '', ['local','preprod','preproduction'], true)
        || ($config['auth_mode'] ?? '') !== 'connect_gateway') throw new RuntimeException();
    $access = api_profile_access($config, avereo_gate_identity($config));
    if (!in_array('read', $access['actions'], true)) throw new RuntimeException();
} catch (Throwable) {
    http_response_code(403);
    exit('{}');
}
require __DIR__ . '/building-service.php';
\Avereo\Building\respond();
