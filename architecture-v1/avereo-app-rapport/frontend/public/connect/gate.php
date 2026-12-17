<?php

declare(strict_types=1);

const AVEREO_GATE_APP = 'rapport';

function avereo_gate_base64url_encode(string $value): string
{
    return rtrim(strtr(base64_encode($value), '+/', '-_'), '=');
}

function avereo_gate_base64url_decode(string $value): string
{
    if ($value === '' || !preg_match('/^[A-Za-z0-9_-]+$/', $value)) {
        throw new RuntimeException('Encodage de ticket invalide.');
    }
    $padding = (4 - strlen($value) % 4) % 4;
    $decoded = base64_decode(strtr($value . str_repeat('=', $padding), '-_', '+/'), true);
    if ($decoded === false) {
        throw new RuntimeException('Encodage de ticket invalide.');
    }
    return $decoded;
}

function avereo_gate_home_from_path(string $path): string
{
    $normalized = str_replace('\\', '/', trim($path));
    if (preg_match('#^(/home/[A-Za-z0-9._-]+)(?:/|$)#', $normalized, $matches)) {
        return $matches[1];
    }
    return '';
}

/** @param array<string, mixed> $config */
function avereo_gate_environment_is_local(array $config): bool
{
    return strtolower(trim((string) ($config['environment'] ?? 'production'))) === 'local';
}

/** @param array<string, mixed> $config */
function avereo_gate_portal_url_is_allowed(array $config, string $url): bool
{
    $parts = parse_url($url);
    if (!is_array($parts) || isset($parts['user']) || isset($parts['pass'])) {
        return false;
    }

    $scheme = strtolower((string) ($parts['scheme'] ?? ''));
    $host = strtolower((string) ($parts['host'] ?? ''));
    if (avereo_gate_environment_is_local($config)) {
        return in_array($scheme, ['http', 'https'], true)
            && ($host === '127.0.0.1' || $host === 'localhost' || str_ends_with($host, '.localhost'));
    }

    return $scheme === 'https'
        && ($host === 'avereo.fr' || str_ends_with($host, '.avereo.fr'));
}

/** @param array<string, mixed> $config */
function avereo_gate_cookie_is_secure(array $config): bool
{
    return !avereo_gate_environment_is_local($config);
}

/** @param array<string, mixed> $config */
function avereo_gate_portal(array $config): string
{
    $url = trim((string) ($config['connect_portal_url'] ?? ''));
    if (!avereo_gate_portal_url_is_allowed($config, $url)) {
        throw new RuntimeException('Le portail AVEREO CONNECT n est pas configure.');
    }
    return rtrim($url, '/');
}

/** @return array<string, mixed> */
function avereo_gate_config(): array
{
    $configured = trim((string) (getenv('AVEREO_CONFIG_FILE') ?: ($_SERVER['AVEREO_CONFIG_FILE'] ?? '')));
    $candidates = $configured === '' ? [] : [$configured];
    $documentRoot = strtolower(str_replace('\\', '/', (string) ($_SERVER['DOCUMENT_ROOT'] ?? '')));
    $configNames = str_contains($documentRoot, 'preprod')
        ? ['rapport-preprod']
        : [AVEREO_GATE_APP];
    // Une configuration indiquee explicitement est la seule candidate, meme absente.
    foreach ($configured !== '' ? [] : [
        getenv('HOME') ?: '',
        $_SERVER['HOME'] ?? '',
        $_SERVER['DOCUMENT_ROOT'] ?? '',
        __DIR__,
    ] as $path) {
        $home = avereo_gate_home_from_path((string) $path);
        if ($home !== '') {
            foreach ($configNames as $configName) {
                $candidates[] = $home . '/.avereo/' . $configName . '/config.php';
            }
        }
    }

    $fileConfig = [];
    foreach (array_unique($candidates) as $candidate) {
        if (is_file($candidate)) {
            $loaded = require $candidate;
            if (is_array($loaded)) {
                $fileConfig = $loaded;
                break;
            }
        }
    }

    return array_merge([
        'environment' => 'production',
        'connect_portal_url' => '',
        'connect_launch_secret' => '',
        'connect_launch_nonce_directory' => '',
        'connect_launch_max_seconds' => 300,
        'connect_gate_cookie' => 'AVEREO_RAPPORT_GATE',
        'connect_gate_session_seconds' => 1800,
    ], $fileConfig);
}

/** @return array<string, mixed> */
function avereo_gate_decode_signed(string $value, string $secret): array
{
    if (strlen($value) > 4096 || substr_count($value, '.') !== 1 || strlen($secret) < 32) {
        throw new RuntimeException('Ticket invalide.');
    }
    [$encodedPayload, $encodedSignature] = explode('.', $value, 2);
    $providedSignature = avereo_gate_base64url_decode($encodedSignature);
    $expectedSignature = hash_hmac('sha256', $encodedPayload, $secret, true);
    if (!hash_equals($expectedSignature, $providedSignature)) {
        throw new RuntimeException('Signature de ticket invalide.');
    }
    $payload = json_decode(
        avereo_gate_base64url_decode($encodedPayload),
        true,
        16,
        JSON_THROW_ON_ERROR,
    );
    if (!is_array($payload)) {
        throw new RuntimeException('Contenu de ticket invalide.');
    }
    return $payload;
}

/** @param array<string, mixed> $payload */
function avereo_gate_assert_payload(array $payload, int $maxLifetimeSeconds): void
{
    $issuedAt = filter_var($payload['iat'] ?? null, FILTER_VALIDATE_INT);
    $expiresAt = filter_var($payload['exp'] ?? null, FILTER_VALIDATE_INT);
    $nonce = (string) ($payload['nonce'] ?? '');
    $remembered = $payload['remembered'] ?? false;
    $version = $payload['v'] ?? null;
    $now = time();
    if (
        !in_array($version, [1, 2], true)
        || ($payload['app'] ?? null) !== AVEREO_GATE_APP
        || $issuedAt === false
        || $expiresAt === false
        || $issuedAt > $now + 30
        || $issuedAt < $now - $maxLifetimeSeconds
        || $expiresAt <= $now
        || $expiresAt - $issuedAt > $maxLifetimeSeconds
        || !is_bool($remembered)
        || !preg_match('/^[A-Za-z0-9_-]{24,128}$/', $nonce)
    ) {
        throw new RuntimeException('Ticket expire ou non conforme.');
    }
    if ($version === 2) {
        avereo_gate_normalize_identity($payload['identity'] ?? null);
    }
}

/** @return array{provider: string, id: string} */
function avereo_gate_normalize_identity(mixed $identity): array
{
    if (!is_array($identity)) {
        throw new RuntimeException('Identite CONNECT absente.');
    }
    $provider = (string) ($identity['provider'] ?? '');
    $id = (string) ($identity['id'] ?? '');
    if (
        $provider !== 'avereo_connect'
        || !preg_match('/^[1-9][0-9]{0,18}$/', $id)
        || array_diff(array_keys($identity), ['provider', 'id']) !== []
    ) {
        throw new RuntimeException('Identite CONNECT invalide.');
    }

    return [
        'provider' => $provider,
        'id' => $id,
    ];
}

/** @param array<string, mixed> $config */
function avereo_gate_consume_nonce(array $config, string $nonce, int $expiresAt): void
{
    $directory = rtrim((string) ($config['connect_launch_nonce_directory'] ?? ''), '/\\');
    $environment = strtolower((string) ($config['environment'] ?? 'production'));
    if ($directory === '') {
        throw new RuntimeException('Stockage anti-rejeu non configure.');
    }
    if ($environment !== 'local' && !preg_match('#^/home/[A-Za-z0-9._-]+/#', $directory . '/')) {
        throw new RuntimeException('Stockage anti-rejeu invalide.');
    }
    if (!is_dir($directory) && !mkdir($directory, 0700, true) && !is_dir($directory)) {
        throw new RuntimeException('Stockage anti-rejeu indisponible.');
    }

    $path = $directory . DIRECTORY_SEPARATOR . hash('sha256', $nonce) . '.used';
    $handle = @fopen($path, 'x');
    if ($handle === false) {
        throw new RuntimeException('Ticket deja utilise.');
    }
    fwrite($handle, (string) $expiresAt);
    fclose($handle);
    @chmod($path, 0600);

    if (random_int(1, 20) === 1) {
        foreach (glob($directory . DIRECTORY_SEPARATOR . '*.used') ?: [] as $candidate) {
            if (is_file($candidate) && filemtime($candidate) < time() - 600) {
                @unlink($candidate);
            }
        }
    }
}

/** @param array<string, mixed> $config */
function avereo_gate_issue_cookie(array $config, bool $remembered, ?array $identity = null): void
{
    $secret = trim((string) ($config['connect_launch_secret'] ?? ''));
    $lifetime = max(300, min(43200, (int) ($config['connect_gate_session_seconds'] ?? 1800)));
    $issuedAt = time();
    $cookiePayload = [
        'v' => $identity === null ? 1 : 2,
        'app' => AVEREO_GATE_APP,
        'kind' => 'gate',
        'iat' => $issuedAt,
        'exp' => $issuedAt + $lifetime,
        'nonce' => avereo_gate_base64url_encode(random_bytes(24)),
    ];
    if ($identity !== null) {
        $cookiePayload['identity'] = avereo_gate_normalize_identity($identity);
    }
    $payload = avereo_gate_base64url_encode(json_encode(
        $cookiePayload,
        JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR,
    ));
    $value = $payload . '.' . avereo_gate_base64url_encode(hash_hmac('sha256', $payload, $secret, true));
    setcookie((string) $config['connect_gate_cookie'], $value, [
        'expires' => $remembered ? $issuedAt + $lifetime : 0,
        'path' => '/',
        'secure' => avereo_gate_cookie_is_secure($config),
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

/** @param array<string, mixed> $config */
function avereo_gate_clear_cookie(array $config): void
{
    setcookie((string) $config['connect_gate_cookie'], '', [
        'expires' => time() - 42000,
        'path' => '/',
        'secure' => avereo_gate_cookie_is_secure($config),
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

/** @param array<string, mixed> $config */
function avereo_gate_assert_trial_access(array $config, ?array $identity, ?int $now = null, ?int $issuedAt = null): void
{
    $path = trim((string) ($config['connect_trial_access_file'] ?? ''));
    if ($path === '') {
        return;
    }
    if ($identity === null || !preg_match('~^(?:/|[A-Za-z]:[\\\\/])~', $path)
        || str_contains($path, '://') || !is_file($path) || !is_readable($path)
        || filesize($path) > 65536) {
        throw new RuntimeException('Politique d essai indisponible.');
    }
    $real = realpath($path);
    $root = (string) ($_SERVER['DOCUMENT_ROOT'] ?? '');
    $root = $root === '' ? false : realpath($root);
    if ($real === false || ($root !== false
        && str_starts_with(str_replace('\\', '/', $real), rtrim(str_replace('\\', '/', $root), '/') . '/'))) {
        throw new RuntimeException('La politique d essai doit rester privee.');
    }
    $policy = json_decode((string) file_get_contents($real), true, 16, JSON_THROW_ON_ERROR);
    if (!is_array($policy) || ($policy['version'] ?? null) !== 1
        || !is_array($policy['accounts'] ?? null)) {
        throw new RuntimeException('Politique d essai invalide.');
    }
    $identity = avereo_gate_normalize_identity($identity);
    if (!array_key_exists($identity['id'], $policy['accounts'])) {
        return;
    }
    $rule = $policy['accounts'][$identity['id']];
    if (!is_array($rule) || ($rule['status'] ?? '') !== 'active'
        || !is_int($rule['not_before'] ?? null) || !is_int($rule['not_after'] ?? null)
        || $rule['not_before'] < 0 || $rule['not_after'] <= $rule['not_before']
        || !is_array($rule['applications'] ?? null)
        || !in_array(AVEREO_GATE_APP, $rule['applications'], true)) {
        throw new RuntimeException('Essai non autorise.');
    }
    $now ??= time();
    if (($rule['sessions_revoked_at'] ?? 0) > 0 && ($issuedAt ?? 0) <= $rule['sessions_revoked_at']) {
        throw new RuntimeException('Session antérieure à la révocation.');
    }
    if ($now < $rule['not_before'] || $now >= $rule['not_after']) {
        throw new RuntimeException('Essai hors periode autorisee.');
    }
}

function avereo_gate_cookie_payload(array $config): array
{
    $cookieName = (string) ($config['connect_gate_cookie'] ?? '');
    $value = (string) ($_COOKIE[$cookieName] ?? '');
    $payload = avereo_gate_decode_signed($value, trim((string) ($config['connect_launch_secret'] ?? '')));
    if (($payload['kind'] ?? null) !== 'gate') {
        throw new RuntimeException('Cookie de passerelle attendu.');
    }
    avereo_gate_assert_payload(
        $payload,
        max(300, min(43200, (int) ($config['connect_gate_session_seconds'] ?? 1800))),
    );
    avereo_gate_assert_trial_access(
        $config,
        ($payload['v'] ?? null) === 2 ? avereo_gate_normalize_identity($payload['identity'] ?? null) : null,
        null,
        (int) $payload['iat'],
    );
    return $payload;
}

/** @param array<string, mixed> $config */
function avereo_gate_cookie_is_valid(array $config): bool
{
    try {
        avereo_gate_cookie_payload($config);
        return true;
    } catch (Throwable) {
        return false;
    }
}

/** @param array<string, mixed> $config
 *  @return array{provider: string, id: string}
 */
function avereo_gate_identity(array $config): array
{
    $payload = avereo_gate_cookie_payload($config);
    if (($payload['v'] ?? null) !== 2) {
        throw new RuntimeException('La session CONNECT ne porte pas d identite.');
    }
    return avereo_gate_normalize_identity($payload['identity'] ?? null);
}

/** @param array<string, mixed> $config */
function avereo_gate_redirect_to_connect(array $config): never
{
    $url = trim((string) ($config['connect_portal_url'] ?? ''));
    if (!avereo_gate_portal_url_is_allowed($config, $url)) {
        http_response_code(503);
        header('Content-Type: text/plain; charset=utf-8');
        echo 'Le portail AVEREO CONNECT n est pas configure.';
        exit;
    }
    $separator = str_contains($url, '?') ? '&' : '?';
    header('Cache-Control: no-store');
    header('Location: ' . $url . $separator . 'app=' . rawurlencode(AVEREO_GATE_APP), true, 303);
    exit;
}

/** @param array<string, mixed> $config */
function avereo_gate_exchange_ticket(array $config, string $ticket): void
{
    $secret = trim((string) ($config['connect_launch_secret'] ?? ''));
    $maxLifetime = max(30, min(300, (int) ($config['connect_launch_max_seconds'] ?? 300)));
    $payload = avereo_gate_decode_signed($ticket, $secret);
    if (array_key_exists('kind', $payload)) {
        throw new RuntimeException('Un cookie ne peut pas servir de ticket.');
    }
    avereo_gate_assert_payload($payload, $maxLifetime);
    avereo_gate_consume_nonce($config, (string) $payload['nonce'], (int) $payload['exp']);
    $identity = array_key_exists('identity', $payload)
        ? avereo_gate_normalize_identity($payload['identity'])
        : null;
    avereo_gate_assert_trial_access($config, $identity, null, (int) $payload['iat']);
    avereo_gate_issue_cookie(
        $config,
        ($payload['remembered'] ?? false) === true,
        $identity,
    );
}
