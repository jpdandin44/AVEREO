<?php
declare(strict_types=1);
require __DIR__ . '/guard.php';
avereo_gate_clear_cookie($light);
header('Location: ' . avereo_gate_portal($light) . '/', true, 303);
exit;
