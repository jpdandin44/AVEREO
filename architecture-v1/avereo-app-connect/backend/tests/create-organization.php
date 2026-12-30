<?php

declare(strict_types=1);

// Run after integration.php on the same isolated CI database.
// Nouvelle organisation, puis membre approuvé, puis droit Recherche relu par l'adaptateur du site.
use Avereo\Connect\Config;
use Avereo\Connect\Database;
use Avereo\Connect\Security\RechercheAccess;

require dirname(__DIR__) . '/src/autoload.php';
$config = Config::fromEnvironment();
if ($config->environment !== 'test' || !str_contains((string) $config->databaseDsn, 'dbname=avereo_connect_ci')) {
    throw new RuntimeException('Base isolée requise.');
}
$pdo = Database::connect($config);
$value = static function (string $sql, array $parameters = []) use ($pdo): mixed {
    $statement = $pdo->prepare($sql);
    $statement->execute($parameters);
    return $statement->fetchColumn();
};
$owner = (int) $value("SELECT id FROM users WHERE drupal_subject = 'drupal-owner'");
if (!$owner) {
    throw new RuntimeException('Run integration.php first.');
}

$root = sys_get_temp_dir() . '/test-organisation-' . bin2hex(random_bytes(12));
mkdir("$root/connect-preprod", 0700, true);
file_put_contents("$root/connect-preprod/config.php", <<<'PHP'
<?php
return ['APP_ENV' => 'preprod', 'DB_DSN' => getenv('TEST_DSN'), 'DB_USER' => getenv('TEST_USER'),
    'DB_PASSWORD' => getenv('TEST_PASSWORD')];
PHP);
file_put_contents("$root/cli.php", <<<'PHP'
<?php
return ['APP_ENV' => 'test', 'DB_DSN' => getenv('TEST_DSN'), 'DB_USER' => getenv('TEST_USER'),
    'DB_PASSWORD' => getenv('TEST_PASSWORD')];
PHP);
putenv('TEST_DSN=' . $config->databaseDsn);
putenv('TEST_USER=' . getenv('DB_USER'));
putenv('TEST_PASSWORD=' . getenv('DB_PASSWORD'));

$run = static function (string $script, array $arguments) use ($root): array {
    $command = [PHP_BINARY];
    if (php_ini_loaded_file()) {
        array_push($command, '-c', php_ini_loaded_file());
    }
    array_push($command, dirname(__DIR__) . "/bin/$script", "--config=$root/cli.php", ...$arguments);
    $process = proc_open($command, [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes);
    $output = stream_get_contents($pipes[1]) . stream_get_contents($pipes[2]);
    return [proc_close($process), $output];
};
$check = static function (bool $condition, string $label): void {
    if (!$condition) {
        throw new RuntimeException($label);
    }
};

$slug = 'club-essai';
$arguments = ["--organization-slug=$slug", '--organization-name=Club d essai', '--applications=recherche',
    '--actor-subject=drupal-owner'];
$addedApplication = false;
try {
    if ($value("SELECT id FROM applications WHERE code = 'recherche'") === false) {
        $pdo->exec("INSERT INTO applications(code,name,description,launch_url,display_order,status)
            VALUES('recherche','Recherche','','https://recherche.invalid/',60,'active')");
        $addedApplication = true;
    }

    [$code, $output] = $run('create-organization.php', $arguments);
    $check($code === 0 && str_contains($output, '"write": false'), 'Aperçu attendu : ' . $output);
    $check($value('SELECT COUNT(*) FROM organizations WHERE slug = ?', [$slug]) == 0, 'Un aperçu n écrit rien');
    [$code] = $run('create-organization.php', [...array_slice($arguments, 0, 3), '--actor-subject=drupal-member', '--confirm']);
    $check($code === 1, 'Un simple membre ne crée pas d organisation');
    [$code] = $run('create-organization.php', [$arguments[0], $arguments[1], '--applications=inconnue', $arguments[3], '--confirm']);
    $check($code === 1, 'Application absente du catalogue refusée');
    $check($value('SELECT COUNT(*) FROM organizations WHERE slug = ?', [$slug]) == 0, 'Aucune écriture après un refus');

    [$code, $output] = $run('create-organization.php', [...$arguments, '--confirm']);
    $check($code === 0 && str_contains($output, '"created": true'), 'Création attendue : ' . $output);
    $org = (int) $value('SELECT id FROM organizations WHERE slug = ?', [$slug]);
    $check($value('SELECT m.role FROM organizations o JOIN memberships m ON m.id = o.owner_membership_id '
        . 'WHERE o.id = ?', [$org]) === 'owner', 'Propriétaire désigné');
    $check($value("SELECT COUNT(*) FROM audit_events WHERE organization_id = ? AND action = 'organization.create'", [$org]) == 1,
        'Création journalisée');
    [$code] = $run('create-organization.php', [...$arguments, '--confirm']);
    $check($code === 1, 'Une organisation existante n est pas recréée');

    // Membre du club : demande en attente, approbation par le script existant, droit relu comme sur le site.
    $pdo->exec("INSERT INTO pending_identities(drupal_subject,email_normalized,display_name,status)
        VALUES('drupal-club','club@example.invalid','Club Test','pending')");
    [$code, $output] = $run('approve-pending-user.php', ['--email=club@example.invalid', ...$arguments,
        '--role=member', '--confirm']);
    $check($code === 0, 'Approbation attendue : ' . $output);
    $member = (int) $value("SELECT id FROM users WHERE drupal_subject = 'drupal-club'");
    $allows = RechercheAccess::preproduction("$root/connect-preprod/config.php");
    $other = (int) $value("SELECT id FROM organizations WHERE slug = 'espace-test'");
    $check($allows($member, [$org, $other]) === [$org], 'Le membre n a que son organisation');
    $pdo->prepare("UPDATE memberships SET status = 'revoked' WHERE organization_id = ? AND user_id = ?")->execute([$org, $member]);
    $check($allows($member, [$org, $other]) === [], 'Sortie du club : plus d accès');
    echo "PASS MariaDB organisation: preview, refusals, creation, member approval, live Recherche access\n";
} finally {
    $pdo->exec("DELETE FROM pending_identities WHERE drupal_subject = 'drupal-club'");
    $id = (int) $value('SELECT id FROM organizations WHERE slug = ?', [$slug]);
    if ($id) {
        $pdo->prepare('UPDATE organizations SET owner_membership_id = NULL WHERE id = ?')->execute([$id]);
        foreach (['audit_events', 'entitlements', 'memberships'] as $table) {
            $pdo->prepare("DELETE FROM $table WHERE organization_id = ?")->execute([$id]);
        }
        $pdo->prepare('DELETE FROM organizations WHERE id = ?')->execute([$id]);
    }
    $pdo->exec("DELETE FROM users WHERE drupal_subject = 'drupal-club'");
    if ($addedApplication) {
        $pdo->exec("DELETE FROM applications WHERE code = 'recherche'");
    }
    foreach (["$root/connect-preprod/config.php", "$root/cli.php"] as $file) {
        @unlink($file);
    }
    @rmdir("$root/connect-preprod");
    @rmdir($root);
}
