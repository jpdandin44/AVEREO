<?php

declare(strict_types=1);

// API de la recherche dans les formations, par HTTP, sur une base fictive : sas, cloisonnement, révocation.

$root = sys_get_temp_dir() . '/collector-api-' . bin2hex(random_bytes(8));
$public = dirname(__DIR__) . '/frontend/public';
mkdir("$root/site/api", 0700, true);
mkdir("$root/site/connect", 0700, true);
mkdir("$root/data/PAGES", 0700, true);
mkdir("$root/nonces", 0700, true);
copy("$public/api/index.php", "$root/site/api/index.php");
copy("$public/api/lib.php", "$root/site/api/lib.php");
copy(dirname(__DIR__, 2) . '/avereo-platform/shared/connect-gate.php', "$root/site/connect/gate.php");

$db = new PDO('sqlite:' . "$root/data/index.sqlite", null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$db->exec("
    CREATE TABLE documents(id INTEGER PRIMARY KEY, path TEXT, source TEXT, formation TEXT, module TEXT, title TEXT,
        kind TEXT, category TEXT, status TEXT);
    CREATE VIRTUAL TABLE passages USING fts5(text, title, context, doc_id UNINDEXED, loc UNINDEXED, page UNINDEXED,
        tokenize = 'unicode61 remove_diacritics 2');
    CREATE TABLE runs(id INTEGER PRIMARY KEY, ended_at TEXT);
    INSERT INTO runs VALUES(1, '2030-01-01T00:00:00');
    INSERT INTO documents VALUES
        (1, 'PAGES/club.html', 'CLUB', 'Formation club', '', 'Ventilation du club', 'Page web', '', 'INDEXE'),
        (2, 'PAGES/interne.pdf', 'INTERNE', 'Cours interne', '', 'Ventilation interne', 'PDF', '', 'INDEXE'),
        (3, 'PAGES/admin.pdf', 'CLUB', 'Formation club', '', 'Attestation', 'PDF', 'administratif', 'INDEXE'),
        (4, '../secret.txt', 'CLUB', 'Formation club', '', 'Sortie du dossier', 'Texte', '', 'INDEXE');
    INSERT INTO passages VALUES
        ('Les débits de ventilation thermiques', 'Ventilation du club', '', 1, 'partie 1', NULL),
        ('Ventilation réservée au personnel', 'Ventilation interne', '', 2, 'p. 3', 3),
        ('Attestation ventilation', 'Attestation', '', 3, 'p. 1', 1);
");
unset($db);
file_put_contents("$root/data/PAGES/club.html", '<p>Page du club</p>');
file_put_contents("$root/data/PAGES/interne.pdf", '%PDF-1.4 interne');
file_put_contents("$root/data/PAGES/admin.pdf", '%PDF-1.4 admin');
file_put_contents("$root/secret.txt", 'hors du dossier');

$secret = bin2hex(random_bytes(32));
$members = "$root/members.json";
// Comptes fictifs : 1 = club, 2 = AVEREO, 3 = organisation sans source déclarée.
$setMembers = static fn (array $map) => file_put_contents($members, json_encode($map));
$setMembers(['1' => [10], '2' => [20], '3' => [30]]);
file_put_contents("$root/config.php", '<?php return ' . var_export([
    'environment' => 'local', 'connect_launch_secret' => $secret, 'connect_launch_nonce_directory' => "$root/nonces",
    'connect_portal_url' => 'https://connect-preprod.avereo.fr', 'collector_data' => "$root/data",
    'collector_sources' => [10 => ['CLUB'], 20 => '*'],
], true) . " + ['collector_memberships' => static fn (int \$user, array \$organizations): array => "
    . "array_values(array_intersect(\$organizations, json_decode(file_get_contents(" . var_export($members, true)
    . "), true)[\$user] ?? []))];");

$socket = stream_socket_server('tcp://127.0.0.1:0');
$address = stream_socket_get_name($socket, false);
fclose($socket);
$command = [PHP_BINARY];
if (php_ini_loaded_file()) {
    array_push($command, '-c', php_ini_loaded_file());
}
array_push($command, '-S', $address, '-t', "$root/site");
$server = proc_open($command, [1 => ['file', "$root/server.log", 'a'], 2 => ['file', "$root/server.log", 'a']], $pipes,
    $root, ['AVEREO_CONFIG_FILE' => "$root/config.php"] + getenv());
for ($try = 0; $try < 50 && !($probe = @fsockopen('127.0.0.1', (int) substr(strrchr($address, ':'), 1))); $try++) {
    usleep(100000);
}

$encode = static fn (string $value): string => rtrim(strtr(base64_encode($value), '+/', '-_'), '=');
$cookie = static function (string $user) use ($encode, $secret): string {
    $payload = $encode(json_encode(['v' => 1, 'app' => 'recherche', 'kind' => 'gate', 'iat' => time(), 'exp' => time() + 600,
        'identity' => ['provider' => 'avereo_connect', 'id' => $user], 'nonce' => $encode(random_bytes(24))]));
    return 'AVEREO_RECHERCHE_GATE=' . $payload . '.' . $encode(hash_hmac('sha256', $payload, $secret, true));
};
$call = static function (string $query, ?string $user = null) use ($address, $cookie): array {
    $context = stream_context_create(['http' => ['ignore_errors' => true,
        'header' => $user === null ? '' : 'Cookie: ' . $cookie($user)]]);
    $body = (string) file_get_contents("http://$address/api/index.php?$query", false, $context);
    $headers = $http_response_header;
    return ['status' => (int) substr($headers[0], 9, 3), 'body' => $body, 'json' => json_decode($body, true),
        'headers' => implode("\n", $headers)];
};
$checks = 0;
$check = static function (bool $condition, string $label) use (&$checks): void {
    if (!$condition) {
        throw new RuntimeException($label);
    }
    $checks++;
};
$ids = static fn (array $answer): array => array_column($answer['json']['results'] ?? [], 'doc_id');
$sorted = static function (array $values): array {
    sort($values);
    return $values;
};

try {
    $check($call('action=etat')['status'] === 401, 'Sans session : refus');
    $check($call('action=etat', '3')['status'] === 403, 'Organisation sans source déclarée : refus');
    $check($call('action=etat', '4')['status'] === 403, 'Compte sans organisation : refus');

    $check($ids($call('action=recherche&q=ventilation', '1')) === [1], 'Le club ne voit que sa source');
    $check($sorted($ids($call('action=recherche&q=ventilation', '2'))) === [1, 2], 'AVEREO voit toutes les sources');
    $check($ids($call('action=recherche&q=personnel', '1')) === [], 'Aucun passage d une autre source');
    $check($ids($call('action=recherche&q=attestation', '2')) === [], 'Documents administratifs jamais servis');
    $check($ids($call('action=recherche&q=debit+thermique', '1')) === [1], 'Accents et pluriels');
    $check($ids($call('action=recherche&q=' . urlencode('"ventilation" OR *'), '1')) === [1], 'Syntaxe FTS neutralisée');
    $check($ids($call('action=recherche&q[]=a', '1')) === [], 'Paramètre inattendu');
    $state = $call('action=etat', '1')['json'];
    $check($state['documents'] === 2 && $state['derniere'] === '2030-01-01T00:00:00', 'Chiffres limités à la source');

    $page = $call('action=document&id=1', '1');
    $check($page['status'] === 200 && str_contains($page['body'], 'Page du club'), 'Ouverture autorisée');
    $check(str_contains($page['headers'], 'sandbox'), 'Page copiée isolée');
    $check($call('action=document&id=2', '1')['status'] === 404, 'Document d une autre source : introuvable');
    $check($call('action=document&id=2', '2')['status'] === 200, 'AVEREO ouvre la source interne');
    $check($call('action=document&id=3', '2')['status'] === 404, 'Document administratif : introuvable');
    $check($call('action=document&id=4', '1')['status'] === 404, 'Aucune sortie du dossier');

    $setMembers(['2' => [20]]);
    $check($call('action=recherche&q=ventilation', '1')['status'] === 403, 'Sortie du club : coupure immédiate');
    $check($call('action=document&id=1', '1')['status'] === 403, 'Sortie du club : documents fermés');
    echo "PASS API Collector : $checks contrôles\n";
} finally {
    proc_terminate($server);
    proc_close($server);
    foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($root, FilesystemIterator::SKIP_DOTS),
        RecursiveIteratorIterator::CHILD_FIRST) as $entry) {
        $entry->isDir() ? @rmdir($entry->getPathname()) : @unlink($entry->getPathname());
    }
    @rmdir($root);
}
