<?php
declare(strict_types=1);

// Local adapter only. No PHP file or private data directory is served by Vite.
if (PHP_SAPI !== 'cli') exit(1);
require_once __DIR__ . '/../../public/connect/gate.php';
require_once __DIR__ . '/../../public/api/profile-access.php';

const LOCAL_GATE = 'AVEREO_RAPPORT_GATE_LOCAL';
const FULL_ACTIONS = ['read', 'create', 'update', 'delete', 'export'];

// A signed Light launch is scoped to consultation. The generic Full editor needs
// the independent Rapport grant and every normal action because it works offline.
function rapport_modes(array $applications, array $actions): array
{
    $light = in_array('rapport-light', $applications, true);
    $full = in_array('rapport', $applications, true) && !array_diff(FULL_ACTIONS, $actions);
    if (!$light && !$full) throw new RuntimeException('Aucun mode disponible.');
    return ['light' => $light, 'full' => $full];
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
    $projection = json_decode((string)file_get_contents($file), true, 16, JSON_THROW_ON_ERROR);
    $rule = $projection['accounts'][$identity['id']] ?? null;
    if (!is_array($rule)) throw new RuntimeException('Compte absent de la projection.');
    $access = api_profile_access($config, $identity);
    if (!$before || $before !== hash_file('sha256', $file)) throw new RuntimeException('Projection modifiée.');
    $modes = rapport_modes($rule['applications'], $access['managed'] ? $access['actions'] : []);
    return $modes + ['demo' => false, 'session' => hash_hmac('sha256', $cookie, $config['connect_launch_secret'])];
}

function rapport_demo_modes(string $id): array
{
    $apps = match ($id) {
        'slh' => ['rapport-light'],
        'full' => ['rapport'],
        'both' => ['rapport-light','rapport'],
        default => [],
    };
    return rapport_modes($apps, FULL_ACTIONS) + ['demo' => true, 'session' => 'demo-' . $id];
}
