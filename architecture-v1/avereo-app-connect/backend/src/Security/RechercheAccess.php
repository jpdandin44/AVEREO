<?php
declare(strict_types=1);

namespace Avereo\Connect\Security;

use Avereo\Connect\Config;
use Avereo\Connect\Database;
use Avereo\Connect\Repository\PdoConnectRepository;

/** Server-only adapter between CONNECT and Recherche, for sites of the same environment on one host. */
final class RechercheAccess
{
    private const SITES = [
        'preprod' => ['connect-preprod', ['preprod', 'preproduction']],
        'production' => ['connect-production', ['production']],
    ];

    /** @return \Closure(int, int[]): int[] */
    public static function preproduction(string $file): \Closure
    {
        return self::adapter('preprod', $file);
    }

    /** @return \Closure(int, int[]): int[] */
    public static function production(string $file): \Closure
    {
        return self::adapter('production', $file);
    }

    /**
     * Organisations, among the candidates, through which the account may open Recherche right now.
     *
     * @param int[] $organizationIds
     * @return int[]
     */
    public static function allowed(\PDO $pdo, int $userId, array $organizationIds): array
    {
        $repository = new PdoConnectRepository($pdo);
        return array_values(array_filter(
            $organizationIds,
            static fn (int $organization): bool => $organization > 0
                && $repository->hasApplicationAccess($userId, 'recherche', $organization),
        ));
    }

    private static function adapter(string $site, string $file): \Closure
    {
        [$directory, $names] = self::SITES[$site];
        if (basename(dirname($file)) !== $directory || !is_readable($file) || is_link($file)) {
            throw new \RuntimeException('Configuration CONNECT absente pour Recherche : ' . $site . '.');
        }
        $values = require $file;
        if (!in_array($values['APP_ENV'] ?? '', $names, true)) {
            throw new \RuntimeException('Configuration CONNECT d un autre environnement.');
        }
        $connection = new Config($site, false, $values['DB_DSN'], $values['DB_USER'],
            $values['DB_PASSWORD'], 'UNUSED', 1800, 43200);
        return static function (int $userId, array $organizationIds) use ($connection): array {
            $pdo = Database::connect($connection);
            $pdo->exec('SET TRANSACTION READ ONLY');
            $pdo->beginTransaction();
            try {
                return self::allowed($pdo, $userId, $organizationIds);
            } finally {
                $pdo->rollBack();
            }
        };
    }
}
