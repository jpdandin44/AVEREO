<?php
declare(strict_types=1);

// Local adapter only. No PHP file or private data directory is served by Vite.
if (PHP_SAPI !== 'cli') exit(1);
require_once __DIR__ . '/../../public/connect/gate.php';
require_once __DIR__ . '/../../public/api/profile-access.php';

const LOCAL_GATE = 'AVEREO_RAPPORT_GATE_LOCAL';
const FULL_ACTIONS = ['read', 'create', 'update', 'delete', 'export'];

function rapport_modes(array $access, array $profiles): array
{
    $id = $access['profile']['id'] ?? null;
    if (($access['managed'] ?? false) !== true || !is_string($id) || $id === '') {
        throw new RuntimeException('Profil requis.');
    }
    // A profile assignment, not a name, theme, membership or payment, identifies SLH.
    $modes = $profiles[$id] ?? null;
    if (!is_array($modes) || !array_is_list($modes) || array_diff($modes, ['light', 'full'])) {
        throw new RuntimeException('Profil non activé.');
    }
    $light = in_array('light', $modes, true);
    // The local offline editor cannot safely represent a partial set of dossier rights.
    $full = $id !== 'slh' && in_array('full', $modes, true)
        && !array_diff(FULL_ACTIONS, $access['actions'] ?? []);
    if (!$light && !$full) throw new RuntimeException('Aucun mode disponible.');
    return ['light' => $light, 'full' => $full, 'slh' => $id === 'slh'];
}

function rapport_connect_modes(array $config, string $cookie): array
{
    if (!avereo_gate_environment_is_local($config) || ($config['auth_mode'] ?? '') !== 'connect_gateway'
        || ($config['connect_gate_cookie'] ?? '') !== LOCAL_GATE) {
        throw new RuntimeException('Configuration locale requise.');
    }
    $file = $config['connect_trial_access_file'] ?? '';
    if (!is_file($file) || is_link($file) || filesize($file) > 65536) throw new RuntimeException('Projection requise.');
    $before = hash_file('sha256', $file);
    $_COOKIE[LOCAL_GATE] = $cookie;
    $identity = avereo_gate_identity($config);
    $access = api_profile_access($config, $identity);
    if (!$before || $before !== hash_file('sha256', $file)) throw new RuntimeException('Projection modifiée.');
    $modes = rapport_modes($access, $config['local_report_modes'] ?? []);
    return $modes + ['demo' => false, 'session' => hash_hmac('sha256', $cookie, $config['connect_launch_secret'])];
}

function rapport_demo_modes(string $id): array
{
    $profiles = ['slh' => ['light'], 'full' => ['full'], 'both' => ['light', 'full']];
    return rapport_modes([
        'managed' => true, 'profile' => ['id' => $id], 'actions' => $id === 'slh' ? [] : FULL_ACTIONS,
    ], $profiles) + ['demo' => true, 'session' => 'demo-' . $id];
}
