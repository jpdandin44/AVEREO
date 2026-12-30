<?php

declare(strict_types=1);

// Crée une organisation supplémentaire (club, entreprise cliente). Rien n'est écrit sans --confirm.
// Le compte opérateur en devient propriétaire : il pourra ensuite y approuver des membres.

use Avereo\Connect\Config;
use Avereo\Connect\Database;

require dirname(__DIR__) . '/src/autoload.php';

$options = getopt('', [
    'organization-slug:',
    'organization-name:',
    'applications:',
    'actor-subject:',
    'confirm',
    'config:',
]);

try {
    $slug = strtolower(trim((string) ($options['organization-slug'] ?? '')));
    $name = trim((string) ($options['organization-name'] ?? ''));
    $subject = trim((string) ($options['actor-subject'] ?? ''));
    $codes = array_values(array_unique(array_filter(array_map(
        static fn (string $code): string => strtolower(trim($code)),
        explode(',', (string) ($options['applications'] ?? '')),
    ))));

    if (!preg_match('/^[a-z0-9][a-z0-9-]{1,118}[a-z0-9]$/', $slug)) {
        throw new InvalidArgumentException('--organization-slug est invalide.');
    }
    if ($name === '' || strlen($name) > 191) {
        throw new InvalidArgumentException('--organization-name est invalide.');
    }
    if ($codes === []) {
        throw new InvalidArgumentException('--applications est requis.');
    }
    if ($subject === '') {
        throw new InvalidArgumentException('--actor-subject est requis pour la tracabilite.');
    }

    loadPrivateConfiguration($options['config'] ?? null);
    $pdo = Database::connect(Config::fromEnvironment());
    if (!$pdo instanceof PDO) {
        throw new RuntimeException('DB_DSN doit etre configure.');
    }

    $actor = $pdo->prepare(
        'SELECT u.id, u.email_normalized AS email FROM users u '
        . 'INNER JOIN memberships m ON m.user_id = u.id AND m.status = \'active\' AND m.role IN (\'owner\', \'admin\') '
        . 'INNER JOIN organizations o ON o.id = m.organization_id AND o.status = \'active\' '
        . 'WHERE u.drupal_subject = :subject AND u.status = \'active\' LIMIT 1',
    );
    $actor->execute(['subject' => $subject]);
    $operator = $actor->fetch();
    if (!is_array($operator)) {
        throw new RuntimeException('Le compte operateur doit etre un compte actif, owner ou admin.');
    }

    $existing = $pdo->prepare('SELECT 1 FROM organizations WHERE slug = :slug');
    $existing->execute(['slug' => $slug]);
    if ($existing->fetchColumn() !== false) {
        throw new RuntimeException('Cette organisation existe deja : rien n est modifie.');
    }

    $applications = [];
    $lookup = $pdo->prepare('SELECT id FROM applications WHERE code = :code AND status = \'active\'');
    foreach ($codes as $code) {
        $lookup->execute(['code' => $code]);
        $id = $lookup->fetchColumn();
        if ($id === false) {
            throw new RuntimeException("Application {$code} absente du catalogue actif.");
        }
        $applications[$code] = (int) $id;
    }

    $summary = ['organization' => $slug, 'name' => $name, 'applications' => $codes, 'owner' => $operator['email']];
    if (!array_key_exists('confirm', $options)) {
        report(['write' => false] + $summary + ['nextStep' => 'Relancer avec --confirm apres verification.']);
        exit;
    }

    $actorId = (int) $operator['id'];
    $pdo->beginTransaction();
    try {
        $pdo->prepare('INSERT INTO organizations (name, slug, status) VALUES (:name, :slug, \'active\')')
            ->execute(['name' => $name, 'slug' => $slug]);
        $organizationId = (int) $pdo->lastInsertId();
        $pdo->prepare(
            'INSERT INTO memberships (organization_id, user_id, role, status) VALUES (:organization, :user, \'owner\', \'active\')',
        )->execute(['organization' => $organizationId, 'user' => $actorId]);
        $pdo->prepare('UPDATE organizations SET owner_membership_id = :membership WHERE id = :organization')
            ->execute(['membership' => (int) $pdo->lastInsertId(), 'organization' => $organizationId]);
        $entitlement = $pdo->prepare(
            'INSERT INTO entitlements (organization_id, application_id, status, granted_by_user_id) '
            . 'VALUES (:organization, :application, \'active\', :actor)',
        );
        foreach ($applications as $applicationId) {
            $entitlement->execute(['organization' => $organizationId, 'application' => $applicationId, 'actor' => $actorId]);
        }
        $pdo->prepare(
            'INSERT INTO audit_events '
            . '(actor_user_id, organization_id, action, target_type, target_id, outcome, request_id, metadata_json) '
            . 'VALUES (:actor, :organization, \'organization.create\', \'organization\', :target, \'success\', :request, :metadata)',
        )->execute([
            'actor' => $actorId,
            'organization' => $organizationId,
            'target' => (string) $organizationId,
            'request' => bin2hex(random_bytes(16)),
            'metadata' => json_encode(['applications' => $codes], JSON_THROW_ON_ERROR),
        ]);
        $pdo->commit();
    } catch (Throwable $exception) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $exception;
    }

    report(['created' => true, 'organizationId' => $organizationId] + $summary);
} catch (Throwable $exception) {
    fwrite(STDERR, 'Creation echouee : ' . $exception->getMessage() . PHP_EOL);
    exit(1);
}

function report(array $data): void
{
    fwrite(STDOUT, json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) . PHP_EOL);
}

function loadPrivateConfiguration(mixed $option): void
{
    $path = is_string($option) ? trim($option) : '';
    if ($path === '') {
        $path = trim((string) (getenv('AVEREO_PRIVATE_CONFIG') ?: ''));
    }
    if ($path === '' || !is_readable($path)) {
        throw new RuntimeException('Fichier prive absent; utiliser --config ou AVEREO_PRIVATE_CONFIG.');
    }
    $values = require $path;
    if (!is_array($values)) {
        throw new RuntimeException('Configuration privee invalide.');
    }
    foreach (['APP_ENV', 'DB_DSN', 'DB_USER', 'DB_PASSWORD'] as $key) {
        if (isset($values[$key]) && is_string($values[$key])) {
            putenv($key . '=' . $values[$key]);
        }
    }
}
