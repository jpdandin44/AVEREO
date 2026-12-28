<?php
declare(strict_types=1);
require __DIR__ . '/guard.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') light_reject(405);
$png = light_club_logo($light);
if ($png === null) light_reject(404);
header('Cross-Origin-Resource-Policy: same-origin');
header('Content-Type: image/png');
echo $png;
