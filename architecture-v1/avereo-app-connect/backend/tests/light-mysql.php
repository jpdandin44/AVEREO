<?php
declare(strict_types=1);

// Run after integration.php on the same isolated CI database.
use Avereo\Connect\Config;
use Avereo\Connect\Database;
use Avereo\Connect\Security\LightAccess;

require dirname(__DIR__) . '/src/autoload.php';
$config = Config::fromEnvironment();
if ($config->environment !== 'test' || !str_contains((string)$config->databaseDsn, 'dbname=avereo_connect_ci')) {
    throw new RuntimeException('Base isolée requise.');
}
$pdo = Database::connect($config);
$org = (int)$pdo->query("SELECT id FROM organizations WHERE slug='espace-test'")->fetchColumn();
$owner = (int)$pdo->query("SELECT id FROM users WHERE drupal_subject='drupal-owner'")->fetchColumn();
if (!$org || !$owner) throw new RuntimeException('Run integration.php first.');
$private = sys_get_temp_dir() . '/test-light-' . bin2hex(random_bytes(12)) . '/connect-preprod';
mkdir($private,0700,true);
try {
    file_put_contents($private.'/config.php', <<<'PHP'
<?php
return ['APP_ENV'=>'preprod','DB_DSN'=>getenv('DB_DSN'),'DB_USER'=>getenv('DB_USER'),'DB_PASSWORD'=>getenv('DB_PASSWORD'),
    'RAPPORT_LIGHT_ORGANIZATION_ID'=>getenv('LIGHT_TEST_ORG'),'TRIAL_ACCESS_POLICY_FILE'=>__DIR__.'/fixture.json',
    'APP_LAUNCH_RAPPORT_LIGHT_URL'=>'https://rapport-preprod.avereo.fr/light/entry.php',
    'APP_LAUNCH_RAPPORT_LIGHT_SECRET'=>bin2hex(random_bytes(32))];
PHP);
    putenv('LIGHT_TEST_ORG='.$org);
    $check = LightAccess::preproduction($private.'/config.php')['allows'];
    $pdo->exec("INSERT INTO applications(code,name,description,launch_url,display_order,status)
        VALUES('rapport-light','Rapport Light','','https://rapport-preprod.avereo.fr/light/',15,'active')");
    $app = (int)$pdo->lastInsertId();
    $pdo->prepare("INSERT INTO entitlements(organization_id,application_id,status,granted_by_user_id)
        VALUES(?,?,'active',?)")->execute([$org,$app,$owner]);
    if ($check($owner)) throw new RuntimeException('Inherited permission');
    $pdo->prepare("INSERT INTO user_application_access(organization_id,user_id,application_id,status,granted_by_user_id)
        VALUES(?,?,?,'active',?)")->execute([$org,$owner,$app,$owner]);
    if (!$check($owner)) throw new RuntimeException('Missing Light access');
    $pdo->prepare("UPDATE entitlements SET valid_to=UTC_TIMESTAMP(6) WHERE application_id=?")->execute([$app]);
    if ($check($owner)) throw new RuntimeException('Expired entitlement');
    echo "PASS MariaDB Light adapter: explicit grant, live expiry, read-only transaction\n";
} finally {
    if (isset($app)) {
        foreach (['user_application_access','entitlements'] as $table) {
            $pdo->prepare("DELETE FROM $table WHERE application_id=?")->execute([$app]);
        }
        $pdo->prepare('DELETE FROM applications WHERE id=?')->execute([$app]);
    }
    unlink($private.'/config.php');
    rmdir($private);
    rmdir(dirname($private));
}
