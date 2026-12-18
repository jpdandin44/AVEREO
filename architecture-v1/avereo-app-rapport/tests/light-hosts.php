<?php
declare(strict_types=1);
// Vérifie sur le paquet construit que chaque site Light n'accepte que sa propre configuration privée.
$dist = dirname(__DIR__) . '/frontend/dist';
$root = sys_get_temp_dir() . '/light-hosts-' . bin2hex(random_bytes(8));
$home = $root . '/home/essai';
$sites = ['rapport-preprod.avereo.fr' => ['rapport-preprod', 'preprod', 'https://connect-preprod.avereo.fr'],
    'rapport.avereo.fr' => ['rapport', 'production', 'https://connect.avereo.fr']];

function write(string $file, string $content): void
{
    if (!is_dir(dirname($file))) mkdir(dirname($file), 0700, true);
    file_put_contents($file, $content);
}
function light(string $environment, string $portal): string
{
    $policy = var_export($GLOBALS['root'] . '/acces.json', true);
    return "<?php return ['environment'=>'$environment','organization'=>7,'connect_portal_url'=>'$portal',"
        . "'connect_launch_secret'=>str_repeat('essai-',8),'connect_trial_access_file'=>$policy,'allows'=>static fn(int \$id): bool=>true];";
}
/** Renvoie 200 si la configuration du site est acceptée, sinon le code du refus. */
function probe(string $site, string $host, string $https = 'on'): int
{
    global $home;
    $code = '$_SERVER=array_replace($_SERVER,' . var_export(['HTTP_HOST' => $host, 'HTTPS' => $https,
        'DOCUMENT_ROOT' => "$home/$site", 'REQUEST_METHOD' => 'GET', 'REMOTE_ADDR' => '192.0.2.1'], true) . ');'
        . 'register_shutdown_function(static function():void{ob_end_clean();echo isset($GLOBALS["light"])?200:http_response_code();});'
        . 'ob_start();require ' . var_export("$home/$site/light/guard.php", true) . ';';
    return (int)shell_exec(escapeshellarg(PHP_BINARY) . ' -r ' . escapeshellarg($code));
}
function check(string $label, bool $ok): void
{
    if (!$ok) throw new RuntimeException($label);
    echo "PASS $label\n";
}

try {
    foreach (array_keys($sites) as $site) {
        write("$home/$site/light/guard.php", file_get_contents("$dist/light/guard.php"));
        // Le répertoire personnel d’essai est temporaire : aucun fichier réel de /home n’est lu ni écrit.
        $gate = str_replace("'#^(/home/", "'#^($root/home/", file_get_contents("$dist/light/connect-gate.php"), $count);
        check("$site : paquet isolé", $count === 1);
        write("$home/$site/light/connect-gate.php", $gate);
    }
    foreach ($sites as $site => [$directory, $environment, $portal]) {
        $private = "$home/.avereo/$directory/light.php";
        check("$site : fermé sans configuration", probe($site, $site) === 503);
        write($private, light($environment, $portal));
        check("$site : configuration propre acceptée", probe($site, $site) === 200);
        check("$site : HTTPS exigé", probe($site, $site, '') === 403);
        check("$site : autre hôte refusé", probe($site, 'rapport.example.org') === 403);
        [, $otherEnvironment, $otherPortal] = $sites[$site === 'rapport.avereo.fr' ? 'rapport-preprod.avereo.fr' : 'rapport.avereo.fr'];
        write($private, light($otherEnvironment, $portal));
        check("$site : autre environnement refusé", probe($site, $site) === 503);
        write($private, light($environment, $otherPortal));
        check("$site : autre portail refusé", probe($site, $site) === 503);
        unlink($private);
    }
} finally {
    $files = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($root, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST);
    foreach ($files as $file) $file->isDir() ? rmdir($file->getPathname()) : unlink($file->getPathname());
    rmdir($root);
}
