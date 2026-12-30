<?php
declare(strict_types=1);

namespace Avereo\Connect\Security;

use Avereo\Connect\Config;
use Avereo\Connect\Database;
use Avereo\Connect\Repository\PdoConnectRepository;

/** Server-only adapter between CONNECT and Rapport Light, for sites of the same environment on one host. */
final class LightAccess
{
    private const SITES = [
        'preprod' => ['connect-preprod', ['preprod', 'preproduction'],
            'https://connect-preprod.avereo.fr', 'https://rapport-preprod.avereo.fr/light/entry.php'],
        'production' => ['connect-production', ['production'],
            'https://connect.avereo.fr', 'https://rapport.avereo.fr/light/entry.php'],
    ];

    public static function preproduction(string $file): array
    {
        return self::configuration('preprod', $file);
    }

    public static function production(string $file): array
    {
        return self::configuration('production', $file);
    }

    /** The launch address must belong to the environment that signs the ticket. */
    public static function isEntryFor(string $environment, string $url): bool
    {
        foreach (self::SITES as [, $names, , $entry]) {
            if (in_array($environment, $names, true)) return $url === $entry;
        }
        return false;
    }

    private static function configuration(string $site, string $file): array
    {
        [$directory, $names, $portal, $entry] = self::SITES[$site];
        if (basename(dirname($file)) !== $directory || !is_readable($file) || is_link($file)) {
            throw new \RuntimeException('Configuration CONNECT absente pour Light : ' . $site . '.');
        }
        $values = require $file;
        $org = (int)($values['RAPPORT_LIGHT_ORGANIZATION_ID'] ?? 0);
        $url = $values['APP_LAUNCH_RAPPORT_LIGHT_URL'] ?? '';
        $secret = trim($values['APP_LAUNCH_RAPPORT_LIGHT_SECRET'] ?? '');
        if (!in_array($values['APP_ENV'] ?? '', $names, true)
            || $org < 1 || $url !== $entry
            || strlen($secret) < 32 || empty($values['TRIAL_ACCESS_POLICY_FILE'])) {
            throw new \RuntimeException('Configuration Light incomplète.');
        }
        foreach ($values as $key => $value) {
            if ($key !== 'APP_LAUNCH_RAPPORT_LIGHT_SECRET' && preg_match('/^APP_LAUNCH_.*_SECRET$/', $key)
                && hash_equals($secret, trim((string)$value))) throw new \RuntimeException('Clé Light distincte requise.');
        }
        $connection = new Config($site, false, $values['DB_DSN'], $values['DB_USER'],
            $values['DB_PASSWORD'], 'UNUSED', 1800, 43200);
        return [
            'environment' => $site,
            'organization' => $org,
            'connect_portal_url' => $portal,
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
