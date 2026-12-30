<?php
declare(strict_types=1);

// Organisations ouvrant Recherche, sur une base SQLite fictive en mémoire.
use Avereo\Connect\Security\RechercheAccess;

require dirname(__DIR__) . '/src/autoload.php';

$pdo = new PDO('sqlite::memory:', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$pdo->sqliteCreateFunction('UTC_TIMESTAMP', static fn (): string => gmdate('Y-m-d H:i:s'));
$pdo->exec("
    CREATE TABLE users(id INTEGER PRIMARY KEY, status TEXT, onboarding_status TEXT, application_access_mode TEXT,
        access_starts_at TEXT, access_ends_at TEXT);
    CREATE TABLE organizations(id INTEGER PRIMARY KEY, status TEXT);
    CREATE TABLE memberships(user_id INTEGER, organization_id INTEGER, status TEXT);
    CREATE TABLE applications(id INTEGER PRIMARY KEY, code TEXT, status TEXT);
    CREATE TABLE entitlements(organization_id INTEGER, application_id INTEGER, status TEXT, valid_from TEXT, valid_to TEXT);
    CREATE TABLE user_application_access(organization_id INTEGER, user_id INTEGER, application_id INTEGER, status TEXT);
    INSERT INTO users VALUES(1,'active','completed','inherit',NULL,NULL);
    INSERT INTO organizations VALUES(10,'active'),(20,'active'),(30,'active');
    INSERT INTO memberships VALUES(1,10,'active'),(1,20,'active');
    INSERT INTO applications VALUES(5,'recherche','active');
    INSERT INTO entitlements VALUES(10,5,'active',NULL,NULL),(20,5,'active',NULL,NULL),(30,5,'active',NULL,NULL);
");

$expect = static function (array $expected, string $label) use ($pdo): void {
    $found = RechercheAccess::allowed($pdo, 1, [10, 20, 30]);
    if ($found !== $expected) {
        throw new RuntimeException($label . ' : ' . json_encode($found));
    }
};

$expect([10, 20], 'Seules les organisations dont le compte est membre');
$pdo->exec("UPDATE memberships SET status = 'disabled' WHERE organization_id = 20");
$expect([10], 'Adhésion retirée');
$pdo->exec("INSERT INTO user_application_access VALUES(10,1,5,'disabled')");
$expect([], 'Accès retiré au compte');
$pdo->exec('DELETE FROM user_application_access');
$pdo->exec("UPDATE entitlements SET valid_to = '2000-01-01 00:00:00' WHERE organization_id = 10");
$expect([], 'Droit de l organisation échu');
$pdo->exec("UPDATE entitlements SET valid_to = NULL");
$pdo->exec("UPDATE users SET status = 'disabled'");
$expect([], 'Compte désactivé');

$directory = sys_get_temp_dir() . '/recherche-access-' . bin2hex(random_bytes(8));
foreach (['connect-preprod', 'connect-production'] as $name) {
    mkdir("$directory/$name", 0700, true);
}
file_put_contents("$directory/connect-preprod/config.php", "<?php return ['APP_ENV'=>'production'];");
$refused = 0;
foreach (["$directory/connect-preprod/config.php", "$directory/connect-production/config.php"] as $file) {
    try {
        RechercheAccess::preproduction($file);
    } catch (RuntimeException) {
        $refused++;
    }
}
unlink("$directory/connect-preprod/config.php");
foreach (['connect-preprod', 'connect-production', ''] as $name) {
    rmdir(rtrim("$directory/$name", '/'));
}
if ($refused !== 2) {
    throw new RuntimeException('Un autre environnement ne doit pas être accepté.');
}
echo "PASS accès Recherche : adhésion, droit, échéance, compte, cloisonnement des environnements\n";
