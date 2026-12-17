<?php
declare(strict_types=1);

namespace Avereo\Connect\Security;

use Avereo\Connect\Config;
use Avereo\Connect\Database;
use Avereo\Connect\Repository\PdoConnectRepository;

/** Server-only adapter for the two private review sites on the same host. */
final class LightAccess
{
    public static function preproduction(string $file): array
    {
        if (basename(dirname($file)) !== 'connect-preprod' || !is_readable($file) || is_link($file)) {
            throw new \RuntimeException('Configuration CONNECT de préproduction absente.');
        }
        $values = require $file;
        $org = (int)($values['RAPPORT_LIGHT_ORGANIZATION_ID'] ?? 0);
        $url = $values['APP_LAUNCH_RAPPORT_LIGHT_URL'] ?? '';
        $secret = trim($values['APP_LAUNCH_RAPPORT_LIGHT_SECRET'] ?? '');
        if (!in_array($values['APP_ENV'] ?? '', ['preprod','preproduction'], true)
            || $org < 1 || $url !== 'https://rapport-preprod.avereo.fr/light/entry.php'
            || strlen($secret) < 32 || empty($values['TRIAL_ACCESS_POLICY_FILE'])) {
            throw new \RuntimeException('Configuration Light incomplète.');
        }
        foreach ($values as $key => $value) {
            if ($key !== 'APP_LAUNCH_RAPPORT_LIGHT_SECRET' && preg_match('/^APP_LAUNCH_.*_SECRET$/', $key)
                && hash_equals($secret, trim((string)$value))) throw new \RuntimeException('Clé Light distincte requise.');
        }
        $connection = new Config('preprod', false, $values['DB_DSN'], $values['DB_USER'],
            $values['DB_PASSWORD'], 'UNUSED', 1800, 43200);
        return [
            'environment' => 'preprod',
            'organization' => $org,
            'connect_portal_url' => 'https://connect-preprod.avereo.fr',
            'connect_launch_secret' => $secret,
            'connect_trial_access_file' => $values['TRIAL_ACCESS_POLICY_FILE'],
            'allows' => static function (int $id) use ($connection, $org): bool {
                $pdo = Database::connect($connection);
                $pdo->exec('SET TRANSACTION READ ONLY');
                $pdo->beginTransaction();
                try {
                    return (new PdoConnectRepository($pdo))->hasApplicationAccess($id, 'rapport-light', $org);
                } finally {
                    $pdo->rollBack();
                }
            },
        ];
    }
}
