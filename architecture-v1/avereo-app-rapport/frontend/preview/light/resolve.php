<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') exit(1);
require_once __DIR__ . '/modes.php';

try {
    $id = $argv[1] ?? '';
    if ($id === 'connect') {
        $path = getenv('RAPPORT_LOCAL_CONNECT_CONFIG');
        if (!$path || !is_file($path) || is_link($path)) exit(1);
        $config = require $path;
        $modes = rapport_connect_modes($config, stream_get_contents(STDIN, 4097));
    } else {
        $modes = rapport_demo_modes($id);
    }
    echo json_encode($modes, JSON_THROW_ON_ERROR);
} catch (Throwable) {
    exit(1);
}
