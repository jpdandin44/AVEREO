<?php
declare(strict_types=1);

require_once __DIR__ . '/connect-gate.php';

function light_reject(int $status = 403): never
{
    http_response_code($status);
    header('Content-Type: text/plain; charset=utf-8');
    echo 'Accès à Rapport Light indisponible. Revenir à CONNECT.';
    exit;
}

function light_config(): array
{
    $host = strtolower($_SERVER['HTTP_HOST'] ?? '');
    $local = PHP_SAPI === 'cli-server' && ($_SERVER['REMOTE_ADDR'] ?? '') === '127.0.0.1'
        && preg_match('/^127\.0\.0\.1:\d+$/D', $host);
    // Chaque site a son propre fichier privé, son environnement et son portail. Sans fichier, Light reste fermé.
    [$directory, $environment, $portal] = match ($host) {
        'rapport-preprod.avereo.fr' => ['rapport-preprod', 'preprod', 'https://connect-preprod.avereo.fr'],
        'rapport.avereo.fr' => ['rapport', 'production', 'https://connect.avereo.fr'],
        default => ['', 'local', ''],
    };
    if (!$local && ($directory === ''
        || !in_array($_SERVER['HTTPS'] ?? '', ['on','1'], true))) light_reject();
    $file = $local ? (string)getenv('AVEREO_LIGHT_CONFIG_FILE')
        : avereo_gate_home_from_path(__DIR__) . '/.avereo/' . $directory . '/light.php';
    $private = realpath($file);
    $root = realpath($_SERVER['DOCUMENT_ROOT']);
    if (!$file || !$root || !$private || !is_file($private) || is_link($file)
        || str_starts_with($private, $root . DIRECTORY_SEPARATOR)) light_reject(503);
    $config = require $private;
    if (($config['environment'] ?? '') !== $environment
        || !is_int($config['organization'] ?? null) || $config['organization'] < 1
        || !($config['allows'] ?? null) instanceof Closure
        || strlen(trim($config['connect_launch_secret'] ?? '')) < 32
        || empty($config['connect_trial_access_file']) || is_link($config['connect_trial_access_file'])
        || (!$local && avereo_gate_portal($config) !== $portal)) light_reject(503);
    return array_replace($config, [
        'connect_gate_cookie' => 'AVEREO_RAPPORT_LIGHT_' . $config['organization'],
        'connect_launch_nonce_directory' => dirname($private) . '/light-nonces',
        'club_logo_path' => dirname($private) . '/logo-club.png',
        'connect_gate_session_seconds' => 1800,
    ]);
}

// Only the approved two-line Club PNG can leave the site's private directory.
function light_club_logo(array $config): ?string
{
    if (($config['club_slh'] ?? false) !== true) return null;
    $file = $config['club_logo_path'];
    if (is_link($file) || !is_file($file) || !is_readable($file)) return null;
    // Read one byte beyond the approved size to reject appended data.
    $png = @file_get_contents($file, false, null, 0, 7280 + 1);
    if ($png === false || hash('sha256', $png) !== 'cde9b1af1861945d61df4fdb7ef9ef77825f3bf0da0bf2000d6a891781e601da') return null;
    return $png;
}

function light_require_access(array $config, array $identity): void
{
    // Legacy Rapport accepts an absent trial record. Light always needs a named grant.
    $path = $config['connect_trial_access_file'];
    if (!is_file($path) || filesize($path) > 65536) light_reject();
    $policy = json_decode(file_get_contents($path), true, 16, JSON_THROW_ON_ERROR);
    $rule = $policy['accounts'][$identity['id']] ?? [];
    if (($rule['status'] ?? '') !== 'active' || !in_array(AVEREO_GATE_APP, $rule['applications'] ?? [], true)
        || ($config['allows'])((int)$identity['id']) !== true) light_reject();
}

header('Cache-Control: no-store');
header('Referrer-Policy: no-referrer');
header('X-Robots-Tag: noindex, nofollow');
header('X-Content-Type-Options: nosniff');
header("Content-Security-Policy: frame-ancestors 'none'; base-uri 'none'; object-src 'none'");
try {
    $light = light_config();
    if (defined('LIGHT_EXCHANGE')) {
        if ($_SERVER['REQUEST_METHOD'] !== 'GET') light_reject(405);
        $ticket = (string)($_GET['ticket'] ?? '');
        $payload = avereo_gate_decode_signed($ticket, $light['connect_launch_secret']);
        avereo_gate_assert_payload($payload, 300);
        if (($payload['organization'] ?? null) !== $light['organization'] || isset($payload['kind'])) light_reject();
        $identity = avereo_gate_normalize_identity($payload['identity'] ?? null);
        avereo_gate_assert_trial_access($light, $identity, null, $payload['iat']);
        light_require_access($light, $identity);
        avereo_gate_exchange_ticket($light, $ticket);
        header('Location: /light/', true, 303);
        exit;
    }
    light_require_access($light, avereo_gate_identity($light));
} catch (Throwable) {
    light_reject();
}
