<?php
declare(strict_types=1);
require __DIR__ . '/guard.php';
header('Content-Type: application/json; charset=utf-8');
echo json_encode([
    'session' => hash('sha256', $_COOKIE[$light['connect_gate_cookie']]),
    'light' => true, 'full' => false, 'authorized' => true,
    'portal' => avereo_gate_portal($light),
    'appearance' => ($light['club_slh'] ?? false) === true ? 'club-slh' : 'avereo',
    'clubLogo' => light_club_logo($light) !== null,
], JSON_THROW_ON_ERROR);
