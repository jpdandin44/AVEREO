<?php

declare(strict_types=1);

// API de la recherche dans les formations. Chaque appel revérifie la session ET les organisations du compte.

const AVEREO_GATE_APP = 'recherche';
require __DIR__ . '/../connect/gate.php';
require __DIR__ . '/lib.php';

header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');

function collector_answer(array $data, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

$config = avereo_gate_config();
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    collector_answer(['erreur' => 'methode'], 405);
}
if (!avereo_gate_cookie_is_valid($config)) {
    collector_answer(['erreur' => 'session'], 401);
}
$text = static fn (string $name): string => is_string($_GET[$name] ?? null) ? $_GET[$name] : '';

try {
    $session = avereo_gate_decode_signed(
        (string) $_COOKIE[(string) $config['connect_gate_cookie']],
        trim((string) $config['connect_launch_secret']),
    );
    $sources = collector_allowed_sources($config, $session['identity'] ?? null);
    if ($sources === []) {
        collector_answer(['erreur' => 'acces'], 403);
    }
    $directory = (string) ($config['collector_data'] ?? '');
    $db = collector_open($directory);

    switch ($text('action')) {
        case 'etat':
            collector_answer(collector_state($db, $sources));
        case 'recherche':
            collector_answer(collector_search($db, $sources, $text('q'), $text('kind'), (int) $text('offset')));
        case 'document':
            $document = collector_document($db, $sources, $directory, (int) $text('id'));
            if ($document === null) {
                collector_answer(['erreur' => 'introuvable'], 404);
            }
            collector_send($document);
        default:
            collector_answer(['erreur' => 'action'], 404);
    }
} catch (Throwable $error) {
    error_log('Recherche Collector : ' . $error->getMessage());
    collector_answer(['erreur' => 'indisponible'], 503);
}

/** PDF et pages s'affichent ; les autres fichiers se téléchargent. Les pages copiées d'un site sont isolées. */
function collector_send(array $document): never
{
    $types = ['pdf' => 'application/pdf', 'html' => 'text/html; charset=utf-8', 'txt' => 'text/plain; charset=utf-8'];
    $extension = $document['extension'];
    $type = $types[$extension] ?? 'application/octet-stream';
    $name = preg_replace('/[\x00-\x1F\x7F\/\\\\"]+/', ' ', $document['title']) . '.' . $extension;
    header('Content-Type: ' . $type);
    header('Content-Disposition: ' . (isset($types[$extension]) ? 'inline' : 'attachment')
        . "; filename*=UTF-8''" . rawurlencode($name));
    if ($extension === 'html') {
        header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; sandbox; base-uri 'none'; form-action 'none'");
        echo '<!DOCTYPE html><meta charset="utf-8"><style>body{font:16px/1.6 system-ui,sans-serif;color:#16232B;background:#fff;max-width:48rem;margin:2rem auto;padding:0 1rem}img{display:none}</style>';
    }
    if ($extension !== 'html') {
        header('Content-Length: ' . filesize($document['file']));
    }
    readfile($document['file']);
    exit;
}
