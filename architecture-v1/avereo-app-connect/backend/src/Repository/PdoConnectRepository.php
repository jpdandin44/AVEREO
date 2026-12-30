<?php

declare(strict_types=1);

namespace Avereo\Connect\Repository;

use Avereo\Connect\Http\ApiException;
use Avereo\Connect\Administration\ApplicationAccessDelegations;

final class PdoConnectRepository implements ConnectRepository
{
    public function __construct(private readonly \PDO $pdo, private readonly ?ApplicationAccessDelegations $delegations = null,
        private readonly ?\Avereo\Connect\Administration\ProfileCatalog $profiles = null)
    {
    }

    public function isExplicitAccount(int $id):bool
    {
        $s=$this->pdo->prepare('SELECT application_access_mode FROM users WHERE id=?');$s->execute([$id]);return $s->fetchColumn()==='explicit';
    }

    public function databaseStatus(): string
    {
        try {
            $this->pdo->query(
                'SELECT '
                . '(SELECT COUNT(*) FROM users) AS users_count, '
                . '(SELECT COUNT(*) FROM pending_identities) AS pending_count, '
                . '(SELECT COUNT(*) FROM organizations) AS organizations_count, '
                . '(SELECT COUNT(*) FROM applications) AS applications_count',
            );
            return 'ok';
        } catch (\PDOException) {
            return 'unavailable';
        }
    }

    public function findUserIdByDrupalSubject(string $drupalSubject): ?int
    {
        $statement = $this->pdo->prepare(
            'SELECT id FROM users WHERE drupal_subject = :drupal_subject',
        );
        $statement->execute(['drupal_subject' => $drupalSubject]);
        $userId = $statement->fetchColumn();
        return $userId === false ? null : (int) $userId;
    }

    public function isAccountSessionRevoked(int $userId, ?int $authenticatedAt): bool
    {
        $statement = $this->pdo->prepare('SELECT sessions_revoked_at FROM users WHERE id=?');
        $statement->execute([$userId]);
        $revokedAt = (int) $statement->fetchColumn();
        return $revokedAt > 0 && ($authenticatedAt ?? 0) <= $revokedAt;
    }

    public function findIdentityStatusByDrupalSubject(string $drupalSubject): ?string
    {
        $userStatement = $this->pdo->prepare(
            'SELECT status, onboarding_status AS onboardingStatus, access_starts_at, access_ends_at '
            . 'FROM users WHERE drupal_subject = :drupal_subject',
        );
        $userStatement->execute(['drupal_subject' => $drupalSubject]);
        $user = $userStatement->fetch();
        if (is_array($user)) {
            $status = (string) ($user['status'] ?? '');
            if ($status === 'active' && ($user['onboardingStatus'] ?? null) !== 'completed') {
                return 'activation_required';
            }
            if ($status === 'active' && $user['access_starts_at'] !== null && strtotime($user['access_starts_at'].' UTC') > time()) return 'not_started';
            if ($status === 'active' && $user['access_ends_at'] !== null && strtotime($user['access_ends_at'].' UTC') <= time()) return 'expired';
            return $status;
        }

        $pendingStatement = $this->pdo->prepare(
            'SELECT status FROM pending_identities WHERE drupal_subject = :drupal_subject',
        );
        $pendingStatement->execute(['drupal_subject' => $drupalSubject]);
        $pendingStatus = $pendingStatement->fetchColumn();
        return is_string($pendingStatus) ? $pendingStatus : null;
    }

    public function registerPendingIdentity(
        string $drupalSubject,
        ?string $email,
        ?string $displayName,
    ): void {
        $statement = $this->pdo->prepare(
            'INSERT INTO pending_identities '
            . '(drupal_subject, email_normalized, display_name, status) '
            . 'VALUES (:drupal_subject, :email, :display_name, \'pending\') '
            . 'ON DUPLICATE KEY UPDATE '
            . 'email_normalized = VALUES(email_normalized), '
            . 'display_name = VALUES(display_name), '
            . 'last_seen_at = UTC_TIMESTAMP(6)',
        );
        $statement->execute([
            'drupal_subject' => $drupalSubject,
            'email' => $email,
            'display_name' => $displayName,
        ]);
    }

    public function canLaunchApplication(int $userId, string $applicationCode): bool
    {
        return $this->hasApplicationAccess($userId, $applicationCode);
    }

    public function hasApplicationAccess(int $userId, string $applicationCode, ?int $organizationId = null, bool $lock = false): bool
    {
        $statement = $this->pdo->prepare(
            'SELECT 1 '
            . 'FROM users u '
            . 'INNER JOIN memberships m ON m.user_id = u.id AND m.status = \'active\' '
            . 'INNER JOIN organizations o ON o.id = m.organization_id AND o.status = \'active\' '
            . 'INNER JOIN entitlements e ON e.organization_id = o.id AND e.status = \'active\' '
            . 'INNER JOIN applications a ON a.id = e.application_id AND a.status = \'active\' '
            . 'LEFT JOIN user_application_access ua ON ua.organization_id = o.id '
            . 'AND ua.user_id = u.id AND ua.application_id = a.id '
            . 'WHERE u.id = :user_id AND u.status = \'active\' '
            . 'AND u.onboarding_status = \'completed\' AND a.code = :application_code '
            . 'AND ((ua.status IS NULL AND u.application_access_mode = \'inherit\' AND a.code <> \'rapport-light\') OR ua.status = \'active\') '
            . 'AND (u.access_starts_at IS NULL OR u.access_starts_at <= UTC_TIMESTAMP(6)) '
            . 'AND (u.access_ends_at IS NULL OR u.access_ends_at > UTC_TIMESTAMP(6)) '
            . 'AND (e.valid_from IS NULL OR e.valid_from <= UTC_TIMESTAMP(6)) '
            . 'AND (e.valid_to IS NULL OR e.valid_to > UTC_TIMESTAMP(6)) '
            . ($organizationId !== null ? 'AND o.id = :organization_id ' : '')
            . 'LIMIT 1' . ($lock && $this->pdo->getAttribute(\PDO::ATTR_DRIVER_NAME) === 'mysql' ? ' FOR UPDATE' : ''),
        );
        $parameters = ['user_id' => $userId, 'application_code' => $applicationCode];
        if ($organizationId !== null) $parameters['organization_id'] = $organizationId;
        $statement->execute($parameters);
        return $statement->fetchColumn() !== false && ($this->profiles===null || $this->profiles->allowsApplication($userId,$applicationCode));
    }

    public function listCatalog(int $userId): array
    {
        return $this->applicationCatalog($userId, true);
    }

    public function listLifecycleApplications(int $userId, bool $includeUpcoming = false): array
    {
        return array_column($this->applicationCatalog($userId, false, $includeUpcoming), 'code');
    }

    private function applicationCatalog(int $userId, bool $availableNow, bool $includeUpcoming = false): array
    {
        $statement = $this->pdo->prepare(
            'SELECT DISTINCT a.code, a.name, a.description, a.display_order AS displayOrder '
            . 'FROM users u '
            . 'INNER JOIN memberships m ON m.user_id = u.id AND m.status = \'active\' '
            . 'INNER JOIN organizations o ON o.id = m.organization_id AND o.status = \'active\' '
            . 'INNER JOIN entitlements e ON e.organization_id = o.id AND e.status = \'active\' '
            . 'INNER JOIN applications a ON a.id = e.application_id AND a.status = \'active\' '
            . 'LEFT JOIN user_application_access ua ON ua.organization_id = o.id '
            . 'AND ua.user_id = u.id AND ua.application_id = a.id '
            . 'WHERE u.id = :user_id '
            . 'AND ((ua.status IS NULL AND u.application_access_mode = \'inherit\' AND a.code <> \'rapport-light\') OR ua.status = \'active\') '
            . ($availableNow
                ? 'AND u.status = \'active\' AND u.onboarding_status = \'completed\' '
                    . 'AND (u.access_starts_at IS NULL OR u.access_starts_at <= UTC_TIMESTAMP(6)) '
                    . 'AND (u.access_ends_at IS NULL OR u.access_ends_at > UTC_TIMESTAMP(6)) '
                : '')
            . ($includeUpcoming ? '' : 'AND (e.valid_from IS NULL OR e.valid_from <= UTC_TIMESTAMP(6)) ')
            . 'AND (e.valid_to IS NULL OR e.valid_to > UTC_TIMESTAMP(6)) '
            . 'ORDER BY a.display_order, a.name, a.code',
        );
        $statement->execute(['user_id' => $userId]);
        $applications=$statement->fetchAll();
        return $this->profiles===null ? $applications : $this->profiles->filterApplications($userId,$applications);
    }

    public function findUserProfile(int $userId): array
    {
        $statement = $this->pdo->prepare(
            'SELECT id, drupal_subject AS drupalSubject, email_normalized AS email, '
            . 'display_name AS displayName, status FROM users '
            . 'WHERE id = :user_id AND status = \'active\' AND onboarding_status = \'completed\'',
        );
        $statement->execute(['user_id' => $userId]);
        $user = $statement->fetch();
        if (!is_array($user)) {
            throw new ApiException(401, 'ACCOUNT_UNAVAILABLE', 'Le compte CONNECT est indisponible.');
        }

        return $user;
    }

    public function listOrganizations(int $userId): array
    {
        $statement = $this->pdo->prepare(
            'SELECT o.id, o.name, o.slug, o.status, m.role '
            . 'FROM organizations o '
            . 'INNER JOIN memberships m ON m.organization_id = o.id '
            . 'WHERE m.user_id = :user_id AND m.status = \'active\' AND o.status = \'active\' '
            . 'ORDER BY o.name, o.id',
        );
        $statement->execute(['user_id' => $userId]);
        $organizations = $statement->fetchAll();
        if ($this->delegations !== null) {
            $allowed = $this->delegations->organizations($userId);
            foreach ($organizations as &$organization) {
                $organization['canManageApplicationAccess'] = in_array((int) $organization['id'], $allowed, true);
            }
            unset($organization);
        }
        return $organizations;
    }

    public function listApplications(int $userId, int $organizationId): array
    {
        $this->roleForOrganization($userId, $organizationId);
        $statement = $this->pdo->prepare(
            'SELECT a.code, a.name, a.launch_url AS launchUrl, a.required_scope AS requiredScope, '
            . 'e.status AS entitlementStatus, e.valid_from AS validFrom, e.valid_to AS validTo '
            . 'FROM entitlements e '
            . 'INNER JOIN applications a ON a.id = e.application_id '
            . 'INNER JOIN users u ON u.id = :access_user_id '
            . 'LEFT JOIN user_application_access ua ON ua.organization_id = e.organization_id '
            . 'AND ua.user_id = :user_id AND ua.application_id = a.id '
            . 'WHERE e.organization_id = :organization_id '
            . 'AND e.status = \'active\' AND a.status = \'active\' '
            . 'AND ((ua.status IS NULL AND u.application_access_mode = \'inherit\' AND a.code <> \'rapport-light\') OR ua.status = \'active\') '
            . 'AND (u.access_starts_at IS NULL OR u.access_starts_at <= UTC_TIMESTAMP(6)) '
            . 'AND (u.access_ends_at IS NULL OR u.access_ends_at > UTC_TIMESTAMP(6)) '
            . 'AND (e.valid_from IS NULL OR e.valid_from <= UTC_TIMESTAMP(6)) '
            . 'AND (e.valid_to IS NULL OR e.valid_to > UTC_TIMESTAMP(6)) '
            . 'ORDER BY a.name, a.id',
        );
        $statement->execute(['organization_id' => $organizationId, 'user_id' => $userId, 'access_user_id'=>$userId]);
        $applications=$statement->fetchAll();
        return $this->profiles===null ? $applications : $this->profiles->filterApplications($userId,$applications);
    }

    public function listEntitlements(int $userId, int $organizationId): array
    {
        $this->roleForOrganization($userId, $organizationId);
        $statement = $this->pdo->prepare(
            'SELECT a.code AS applicationCode, a.name AS applicationName, e.status, '
            . 'e.valid_from AS validFrom, e.valid_to AS validTo, e.updated_at AS updatedAt '
            . 'FROM entitlements e INNER JOIN applications a ON a.id = e.application_id '
            . 'WHERE e.organization_id = :organization_id ORDER BY a.name, a.id',
        );
        $statement->execute(['organization_id' => $organizationId]);
        return $statement->fetchAll();
    }

    public function upsertEntitlement(
        int $actorUserId,
        int $organizationId,
        string $applicationCode,
        string $status,
        ?string $validFrom,
        ?string $validTo,
        string $requestId,
    ): array {
        $role = $this->roleForOrganization($actorUserId, $organizationId);
        if (!in_array($role, ['owner', 'admin'], true)) {
            $this->recordAudit(
                $actorUserId,
                $organizationId,
                'entitlement.upsert',
                'application_code',
                $applicationCode,
                'denied',
                $requestId,
                ['reason' => 'role_insufficient', 'role' => $role],
            );
            throw new ApiException(403, 'FORBIDDEN', 'Le rôle ne permet pas de gérer les habilitations.');
        }

        $applicationStatement = $this->pdo->prepare(
            'SELECT id FROM applications WHERE code = :code AND status = \'active\'',
        );
        $applicationStatement->execute(['code' => $applicationCode]);
        $applicationId = $applicationStatement->fetchColumn();
        if ($applicationId === false) {
            throw new ApiException(404, 'APPLICATION_NOT_FOUND', 'L’application demandée est introuvable.');
        }

        try {
            $this->pdo->beginTransaction();
            $statement = $this->pdo->prepare(
                'INSERT INTO entitlements '
                . '(organization_id, application_id, status, valid_from, valid_to, granted_by_user_id) '
                . 'VALUES (:organization_id, :application_id, :status, :valid_from, :valid_to, :actor_id) '
                . 'ON DUPLICATE KEY UPDATE status = VALUES(status), valid_from = VALUES(valid_from), '
                . 'valid_to = VALUES(valid_to), granted_by_user_id = VALUES(granted_by_user_id), '
                . 'updated_at = UTC_TIMESTAMP(6)',
            );
            $statement->execute([
                'organization_id' => $organizationId,
                'application_id' => (int) $applicationId,
                'status' => $status,
                'valid_from' => $validFrom,
                'valid_to' => $validTo,
                'actor_id' => $actorUserId,
            ]);

            $this->recordAudit(
                $actorUserId,
                $organizationId,
                'entitlement.upsert',
                'application',
                (string) $applicationId,
                'success',
                $requestId,
                ['applicationCode' => $applicationCode, 'status' => $status],
            );
            $this->pdo->commit();
        } catch (\Throwable $exception) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            throw $exception;
        }

        $statement = $this->pdo->prepare(
            'SELECT a.code AS applicationCode, e.status, e.valid_from AS validFrom, '
            . 'e.valid_to AS validTo, e.updated_at AS updatedAt '
            . 'FROM entitlements e INNER JOIN applications a ON a.id = e.application_id '
            . 'WHERE e.organization_id = :organization_id AND e.application_id = :application_id',
        );
        $statement->execute(['organization_id' => $organizationId, 'application_id' => (int) $applicationId]);
        $entitlement = $statement->fetch();
        if (!is_array($entitlement)) {
            throw new \RuntimeException('Habilitation introuvable après écriture.');
        }

        return $entitlement;
    }

    public function getAccountAdministration(int $actorUserId, int $organizationId): array
    {
        $actorRole = $this->applicationAccessRole($actorUserId, $organizationId);
        $delegate = $actorRole === 'access_manager';
        $organizationStatement = $this->pdo->prepare(
            'SELECT id, name, slug, status FROM organizations '
            . 'WHERE id = :organization_id AND status = \'active\'',
        );
        $organizationStatement->execute(['organization_id' => $organizationId]);
        $organization = $organizationStatement->fetch();
        if (!is_array($organization)) {
            throw new ApiException(404, 'ORGANIZATION_NOT_FOUND', 'L organisation est introuvable.');
        }
        $organization['role'] = $actorRole;

        $pending = $delegate ? [] : $this->pdo->query(
            'SELECT id, email_normalized AS email, display_name AS displayName, '
            . 'first_seen_at AS firstSeenAt, last_seen_at AS lastSeenAt '
            . 'FROM pending_identities WHERE status = \'pending\' '
            . 'ORDER BY first_seen_at, id LIMIT 200',
        )->fetchAll();

        $usersStatement = $this->pdo->prepare(
            'SELECT u.id, u.email_normalized AS email, u.display_name AS displayName, '
            . 'u.status, u.onboarding_status AS onboardingStatus, '
            . 'u.activation_email_sent_at AS activationEmailSentAt, u.access_starts_at AS accessStartsAt, u.access_ends_at AS accessEndsAt, u.application_access_mode AS applicationAccessMode, '
            . 'm.role, m.status AS membershipStatus, u.created_at AS createdAt '
            . 'FROM memberships m INNER JOIN users u ON u.id = m.user_id '
            . 'WHERE m.organization_id = :organization_id '
            . 'ORDER BY u.display_name, u.email_normalized, u.id',
        );
        $usersStatement->execute(['organization_id' => $organizationId]);
        $users = $usersStatement->fetchAll();

        $activeOwnerStatement = $this->pdo->prepare(
            'SELECT COUNT(*) FROM memberships m INNER JOIN users u ON u.id = m.user_id '
            . 'WHERE m.organization_id = :organization_id AND m.role = \'owner\' '
            . 'AND m.status = \'active\' AND u.status = \'active\'',
        );
        $activeOwnerStatement->execute(['organization_id' => $organizationId]);
        $activeOwnerCount = (int) $activeOwnerStatement->fetchColumn();
        $applicationsStatement = $this->pdo->prepare(
            'SELECT a.code, a.name FROM entitlements e '
            . 'INNER JOIN applications a ON a.id = e.application_id '
            . 'WHERE e.organization_id = :organization_id '
            . 'AND e.status = \'active\' AND a.status = \'active\' '
            . 'AND (e.valid_from IS NULL OR e.valid_from <= UTC_TIMESTAMP(6)) '
            . 'AND (e.valid_to IS NULL OR e.valid_to > UTC_TIMESTAMP(6)) '
            . 'ORDER BY a.display_order, a.name, a.code',
        );
        $applicationsStatement->execute(['organization_id' => $organizationId]);
        $applications = $applicationsStatement->fetchAll();

        $accessStatement = $this->pdo->prepare(
            'SELECT ua.user_id AS userId, a.code, ua.status '
            . 'FROM user_application_access ua '
            . 'INNER JOIN applications a ON a.id = ua.application_id '
            . 'WHERE ua.organization_id = :organization_id',
        );
        $accessStatement->execute(['organization_id' => $organizationId]);
        $accessByUser = [];
        foreach ($accessStatement->fetchAll() as $access) {
            $accessByUser[(int) $access['userId']][(string) $access['code']] = (string) $access['status'];
        }

        if ($delegate) {
            $users = array_values(array_filter($users, static fn(array $user): bool =>
                ApplicationAccessDelegations::eligibleTarget($actorUserId, (int) $user['id'], $user)));
        }
        $profileSnapshot=$this->profiles?->read();
        foreach ($users as &$user) {
            $targetRole = (string) ($user['role'] ?? '');
            $targetUserId = (int) ($user['id'] ?? 0);
            $profileId=$profileSnapshot['assignments'][(string)$targetUserId]??null;
            $user['accessProfile']=$profileId===null?null:$profileSnapshot['profiles'][$profileId];
            $user['canChangeStatus'] = $actorRole === 'owner'
                && $targetUserId !== $actorUserId
                && ($targetRole !== 'owner' || $activeOwnerCount > 1);
            $user['canManageApplications'] = $actorRole === 'owner'
                || ($actorRole === 'admin' && in_array($targetRole, ['member', 'viewer'], true));
            $user['canSendActivationEmail'] = ($user['onboardingStatus'] ?? null) !== 'completed'
                && (
                    $actorRole === 'owner'
                    || ($actorRole === 'admin' && in_array($targetRole, ['member', 'viewer'], true))
                );
            $user['canSendPasswordResetEmail'] = ($user['onboardingStatus'] ?? null) === 'completed'
                && ($user['status'] ?? null) === 'active'
                && ($user['membershipStatus'] ?? null) === 'active'
                && $user['canManageApplications'];
            $accessMode = (string)($user['applicationAccessMode'] ?? 'inherit');
            $user['canChangePeriod'] = $accessMode === 'explicit' && $user['canManageApplications'];
            $user['applications'] = array_map(
                static function (array $application) use ($accessByUser, $targetUserId, $accessMode): array {
                    $code = (string) ($application['code'] ?? '');
                    $explicitStatus = $accessByUser[$targetUserId][$code] ?? null;
                    $inherited = $accessMode === 'inherit' && $code !== 'rapport-light';
                    return [
                        'code' => $code,
                        'name' => (string) ($application['name'] ?? $code),
                        'status' => $explicitStatus ?? ($inherited ? 'active' : 'revoked'),
                        'inherited' => $explicitStatus === null && $inherited,
                    ];
                },
                $applications,
            );
        }
        unset($user);
        if ($delegate) {
            foreach ($users as &$user) {
                $user = array_intersect_key($user, array_flip(['id','displayName','role','membershipStatus','status','applications']));
                $user['canManageApplications'] = true;
            }
            unset($user);
        }

        return [
            'organization' => $organization,
            'actorRole' => $actorRole,
            'assignableRoles' => $delegate ? [] : ($actorRole === 'owner'
                ? ['owner', 'admin', 'member', 'viewer']
                : ['member', 'viewer']),
            'applications' => $applications,
            'pendingIdentities' => $pending,
            'users' => $users,
        ];
    }

    public function approvePendingIdentity(
        int $actorUserId,
        int $organizationId,
        int $pendingIdentityId,
        string $role,
        string $requestId,
    ): array {
        $actorRole = $this->administrationRole($actorUserId, $organizationId);
        if ($actorRole !== 'owner' && in_array($role, ['owner', 'admin'], true)) {
            $this->recordAudit(
                $actorUserId,
                $organizationId,
                'identity.approve',
                'pending_identity',
                (string) $pendingIdentityId,
                'denied',
                $requestId,
                ['reason' => 'role_insufficient', 'requestedRole' => $role],
            );
            throw new ApiException(403, 'FORBIDDEN', 'Seul un owner peut attribuer un role d administration.');
        }

        try {
            $this->pdo->beginTransaction();
            $pendingStatement = $this->pdo->prepare(
                'SELECT id, drupal_subject, email_normalized, display_name, status '
                . 'FROM pending_identities WHERE id = :pending_id FOR UPDATE',
            );
            $pendingStatement->execute(['pending_id' => $pendingIdentityId]);
            $pending = $pendingStatement->fetch();
            if (!is_array($pending)) {
                throw new ApiException(404, 'PENDING_IDENTITY_NOT_FOUND', 'La demande est introuvable.');
            }
            if (($pending['status'] ?? null) !== 'pending') {
                throw new ApiException(409, 'PENDING_IDENTITY_ALREADY_DECIDED', 'La demande a deja ete traitee.');
            }

            $email = strtolower(trim((string) ($pending['email_normalized'] ?? '')));
            if (filter_var($email, FILTER_VALIDATE_EMAIL) === false || strlen($email) > 254) {
                throw new ApiException(
                    409,
                    'PENDING_IDENTITY_EMAIL_INVALID',
                    'La demande ne contient pas une adresse e-mail exploitable.',
                );
            }
            $subject = trim((string) ($pending['drupal_subject'] ?? ''));
            $displayName = trim((string) ($pending['display_name'] ?? ''));
            if ($displayName === '') {
                $displayName = $email;
            }

            $conflictStatement = $this->pdo->prepare(
                'SELECT id, drupal_subject, application_access_mode FROM users '
                . 'WHERE drupal_subject = :subject OR email_normalized = :email FOR UPDATE',
            );
            $conflictStatement->execute(['subject' => $subject, 'email' => $email]);
            foreach ($conflictStatement->fetchAll() as $existingUser) {
                if ($existingUser['application_access_mode'] === 'explicit') {
                    throw new ApiException(409, 'ACCOUNT_ALREADY_MANAGED', 'Ce compte est déjà géré dans l’administration.');
                }
                if (($existingUser['drupal_subject'] ?? null) !== $subject) {
                    throw new ApiException(
                        409,
                        'IDENTITY_CONFLICT',
                        'Cette adresse e-mail est deja rattachee a une autre identite Drupal.',
                    );
                }
            }

            $userStatement = $this->pdo->prepare(
                'INSERT INTO users '
                . '(drupal_subject, email_normalized, display_name, status, onboarding_status) '
                . 'VALUES (:subject, :email, :display_name, \'active\', \'required\') '
                . 'ON DUPLICATE KEY UPDATE email_normalized = VALUES(email_normalized), '
                . 'display_name = VALUES(display_name), status = \'active\', '
                . 'onboarding_status = \'required\', activation_email_sent_at = NULL, '
                . 'updated_at = UTC_TIMESTAMP(6)',
            );
            $userStatement->execute([
                'subject' => $subject,
                'email' => $email,
                'display_name' => substr($displayName, 0, 191),
            ]);
            $userLookup = $this->pdo->prepare(
                'SELECT id FROM users WHERE drupal_subject = :subject FOR UPDATE',
            );
            $userLookup->execute(['subject' => $subject]);
            $userId = $userLookup->fetchColumn();
            if ($userId === false) {
                throw new \RuntimeException('Le compte approuve est introuvable.');
            }

            $membership = $this->pdo->prepare(
                'INSERT INTO memberships (organization_id, user_id, role, status) '
                . 'VALUES (:organization_id, :user_id, :role, \'active\') '
                . 'ON DUPLICATE KEY UPDATE role = VALUES(role), status = \'active\', '
                . 'updated_at = UTC_TIMESTAMP(6)',
            );
            $membership->execute([
                'organization_id' => $organizationId,
                'user_id' => (int) $userId,
                'role' => $role,
            ]);
            if ($role === 'owner') {
                $ownerMembership = $this->pdo->prepare(
                    'SELECT id FROM memberships '
                    . 'WHERE organization_id = :organization_id AND user_id = :user_id',
                );
                $ownerMembership->execute([
                    'organization_id' => $organizationId,
                    'user_id' => (int) $userId,
                ]);
                $ownerMembershipId = $ownerMembership->fetchColumn();
                $assignOwner = $this->pdo->prepare(
                    'UPDATE organizations SET owner_membership_id = :membership_id '
                    . 'WHERE id = :organization_id AND owner_membership_id IS NULL',
                );
                $assignOwner->execute([
                    'membership_id' => (int) $ownerMembershipId,
                    'organization_id' => $organizationId,
                ]);
            }

            $approval = $this->pdo->prepare(
                'UPDATE pending_identities SET status = \'approved\', approved_user_id = :user_id, '
                . 'approved_by_user_id = :actor_id, approved_at = UTC_TIMESTAMP(6), '
                . 'last_seen_at = UTC_TIMESTAMP(6) '
                . 'WHERE id = :pending_id AND status = \'pending\'',
            );
            $approval->execute([
                'user_id' => (int) $userId,
                'actor_id' => $actorUserId,
                'pending_id' => $pendingIdentityId,
            ]);
            if ($approval->rowCount() !== 1) {
                throw new ApiException(409, 'PENDING_IDENTITY_ALREADY_DECIDED', 'La demande a deja ete traitee.');
            }

            $this->recordAudit(
                $actorUserId,
                $organizationId,
                'identity.approve',
                'user',
                (string) $userId,
                'success',
                $requestId,
                ['pendingIdentityId' => $pendingIdentityId, 'role' => $role],
            );
            $this->pdo->commit();
        } catch (\Throwable $exception) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            throw $exception;
        }

        return [
            'id' => (int) $userId,
            'drupalSubject' => $subject,
            'email' => $email,
            'displayName' => substr($displayName, 0, 191),
            'status' => 'active',
            'role' => $role,
            'onboardingStatus' => 'required',
        ];
    }

    public function rejectPendingIdentity(
        int $actorUserId,
        int $organizationId,
        int $pendingIdentityId,
        string $requestId,
    ): array {
        $this->administrationRole($actorUserId, $organizationId);
        try {
            $this->pdo->beginTransaction();
            $pendingStatement = $this->pdo->prepare(
                'SELECT id, email_normalized, display_name, status '
                . 'FROM pending_identities WHERE id = :pending_id FOR UPDATE',
            );
            $pendingStatement->execute(['pending_id' => $pendingIdentityId]);
            $pending = $pendingStatement->fetch();
            if (!is_array($pending)) {
                throw new ApiException(404, 'PENDING_IDENTITY_NOT_FOUND', 'La demande est introuvable.');
            }
            if (($pending['status'] ?? null) !== 'pending') {
                throw new ApiException(409, 'PENDING_IDENTITY_ALREADY_DECIDED', 'La demande a deja ete traitee.');
            }

            $rejection = $this->pdo->prepare(
                'UPDATE pending_identities SET status = \'rejected\', approved_by_user_id = :actor_id, '
                . 'approved_at = UTC_TIMESTAMP(6), last_seen_at = UTC_TIMESTAMP(6) '
                . 'WHERE id = :pending_id AND status = \'pending\'',
            );
            $rejection->execute(['actor_id' => $actorUserId, 'pending_id' => $pendingIdentityId]);
            if ($rejection->rowCount() !== 1) {
                throw new ApiException(409, 'PENDING_IDENTITY_ALREADY_DECIDED', 'La demande a deja ete traitee.');
            }
            $this->recordAudit(
                $actorUserId,
                $organizationId,
                'identity.reject',
                'pending_identity',
                (string) $pendingIdentityId,
                'success',
                $requestId,
                ['email' => $pending['email_normalized'] ?? null],
            );
            $this->pdo->commit();
        } catch (\Throwable $exception) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            throw $exception;
        }

        return [
            'id' => $pendingIdentityId,
            'status' => 'rejected',
            'displayName' => (string) ($pending['display_name'] ?? ''),
        ];
    }

    public function accountActivationTarget(
        int $actorUserId,
        int $organizationId,
        int $targetUserId,
    ): array {
        return $this->accountMailTarget($actorUserId, $organizationId, $targetUserId, false);
    }

    public function accountPasswordResetTarget(int $actorUserId, int $organizationId, int $targetUserId): array
    {
        return $this->accountMailTarget($actorUserId, $organizationId, $targetUserId, true);
    }

    private function accountMailTarget(int $actorUserId, int $organizationId, int $targetUserId, bool $passwordReset): array
    {
        $actorRole = $this->administrationRole($actorUserId, $organizationId);
        if ($passwordReset) {
            $actor = $this->pdo->prepare('SELECT onboarding_status FROM users WHERE id = ?');
            $actor->execute([$actorUserId]);
            if ($actor->fetchColumn() !== 'completed') {
                throw new ApiException(403, 'ACCOUNT_ADMINISTRATION_DENIED', 'Le compte administrateur doit avoir terminé son activation.');
            }
        }
        $statement = $this->pdo->prepare(
            'SELECT u.id, u.drupal_subject AS drupalSubject, '
            . 'u.email_normalized AS email, u.display_name AS displayName, '
            . 'u.onboarding_status AS onboardingStatus, m.role '
            . 'FROM memberships m INNER JOIN users u ON u.id = m.user_id '
            . 'WHERE m.organization_id = :organization_id AND u.id = :user_id '
            . 'AND m.status = \'active\' AND u.status = \'active\'',
        );
        $statement->execute([
            'organization_id' => $organizationId,
            'user_id' => $targetUserId,
        ]);
        $target = $statement->fetch();
        if (!is_array($target)) {
            throw new ApiException(404, 'USER_NOT_FOUND', 'Le compte est introuvable dans cette organisation.');
        }
        if (
            $actorRole === 'admin'
            && !in_array((string) ($target['role'] ?? ''), ['member', 'viewer'], true)
        ) {
            throw new ApiException(
                403,
                'FORBIDDEN',
                'Un administrateur ne peut pas renvoyer l’activation d’un autre administrateur.',
            );
        }
        if ($passwordReset && ($target['onboardingStatus'] ?? null) !== 'completed') {
            throw new ApiException(409, 'ACCOUNT_ACTIVATION_REQUIRED', 'Utilisez le lien d’activation pour initialiser ce compte.');
        }
        if (!$passwordReset && ($target['onboardingStatus'] ?? null) === 'completed') {
            throw new ApiException(
                409,
                'ACCOUNT_ACTIVATION_ALREADY_COMPLETED',
                'Le mot de passe de ce compte a déjà été initialisé.',
            );
        }
        return $target;
    }

    public function recordAccountActivationDelivery(
        int $actorUserId,
        int $organizationId,
        int $targetUserId,
        string $outcome,
        string $requestId,
    ): void {
        if (!in_array($outcome, ['success', 'failure'], true)) {
            throw new \InvalidArgumentException('Résultat d’activation invalide.');
        }
        if ($outcome === 'success') {
            $statement = $this->pdo->prepare(
                'UPDATE users SET onboarding_status = \'sent\', '
                . 'activation_email_sent_at = UTC_TIMESTAMP(6), updated_at = UTC_TIMESTAMP(6) '
                . 'WHERE id = :user_id AND onboarding_status IN (\'required\', \'sent\')',
            );
            $statement->execute(['user_id' => $targetUserId]);
        }
        $this->recordAudit(
            $actorUserId,
            $organizationId,
            'identity.activation_email',
            'user',
            (string) $targetUserId,
            $outcome,
            $requestId,
            ['expiresInSeconds' => 86400],
        );
    }

    public function recordAccountPasswordResetDelivery(int $actorUserId, int $organizationId, int $targetUserId, string $outcome, string $requestId): void
    {
        if (!in_array($outcome, ['success', 'failure'], true)) {
            throw new \InvalidArgumentException('Résultat de réinitialisation invalide.');
        }
        $this->recordAudit($actorUserId, $organizationId, 'identity.password_reset_email', 'user', (string) $targetUserId, $outcome, $requestId, []);
    }

    public function completeAccountActivation(int $targetUserId, string $requestId): void
    {
        try {
            $this->pdo->beginTransaction();
            $target = $this->pdo->prepare(
                'SELECT u.id, u.status, u.onboarding_status AS onboardingStatus, '
                . '(SELECT m.organization_id FROM memberships m '
                . 'WHERE m.user_id = u.id AND m.status = \'active\' ORDER BY m.id LIMIT 1) AS organizationId '
                . 'FROM users u WHERE u.id = :user_id FOR UPDATE',
            );
            $target->execute(['user_id' => $targetUserId]);
            $user = $target->fetch();
            if (!is_array($user)) {
                throw new ApiException(404, 'USER_NOT_FOUND', 'Le compte CONNECT est introuvable.');
            }
            if ($user['status'] !== 'active') {
                throw new ApiException(409, 'ACCOUNT_INACTIVE', 'Le compte CONNECT est indisponible.');
            }
            if (($user['onboardingStatus'] ?? null) !== 'completed') {
                $update = $this->pdo->prepare(
                    'UPDATE users SET onboarding_status = \'completed\', updated_at = UTC_TIMESTAMP(6) '
                    . 'WHERE id = :user_id',
                );
                $update->execute(['user_id' => $targetUserId]);
                $this->recordAudit(
                    null,
                    isset($user['organizationId']) ? (int) $user['organizationId'] : null,
                    'identity.activation_complete',
                    'user',
                    (string) $targetUserId,
                    'success',
                    $requestId,
                    [],
                );
            }
            $this->pdo->commit();
        } catch (\Throwable $exception) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            throw $exception;
        }
    }

    public function updateUserStatus(
        int $actorUserId,
        int $organizationId,
        int $targetUserId,
        string $status,
        string $requestId,
    ): array {
        $actorRole = $this->administrationRole($actorUserId, $organizationId);
        if ($actorRole !== 'owner') {
            $this->recordAudit(
                $actorUserId,
                $organizationId,
                'user.status.update',
                'user',
                (string) $targetUserId,
                'denied',
                $requestId,
                ['reason' => 'role_insufficient', 'requestedStatus' => $status],
            );
            throw new ApiException(403, 'FORBIDDEN', 'Seul un owner peut modifier le statut d un compte.');
        }
        if ($actorUserId === $targetUserId) {
            throw new ApiException(409, 'SELF_STATUS_CHANGE_DENIED', 'Vous ne pouvez pas modifier votre propre statut.');
        }

        try {
            $this->pdo->beginTransaction();
            $targetStatement = $this->pdo->prepare(
                'SELECT u.id, u.email_normalized AS email, u.display_name AS displayName, '
                . 'u.status, u.archived_from_status, m.role FROM memberships m INNER JOIN users u ON u.id = m.user_id '
                . 'WHERE m.organization_id = :organization_id AND u.id = :user_id FOR UPDATE',
            );
            $targetStatement->execute([
                'organization_id' => $organizationId,
                'user_id' => $targetUserId,
            ]);
            $target = $targetStatement->fetch();
            if (!is_array($target)) {
                throw new ApiException(404, 'USER_NOT_FOUND', 'Le compte est introuvable dans cette organisation.');
            }

            if ($target['archived_from_status'] !== null) {
                throw new ApiException(409, 'ACCOUNT_ARCHIVED', 'Restaurez le compte depuis son action dédiée.');
            }

            if (($target['role'] ?? null) === 'owner' && $status !== 'active') {
                $ownerCountStatement = $this->pdo->prepare(
                    'SELECT COUNT(*) FROM memberships m INNER JOIN users u ON u.id = m.user_id '
                    . 'WHERE m.organization_id = :organization_id AND m.role = \'owner\' '
                    . 'AND m.status = \'active\' AND u.status = \'active\'',
                );
                $ownerCountStatement->execute(['organization_id' => $organizationId]);
                if ((int) $ownerCountStatement->fetchColumn() <= 1) {
                    throw new ApiException(
                        409,
                        'LAST_OWNER_STATUS_CHANGE_DENIED',
                        'Le dernier owner actif ne peut pas etre suspendu ou desactive.',
                    );
                }
            }

            $update = $this->pdo->prepare(
                'UPDATE users SET status = :status, updated_at = UTC_TIMESTAMP(6) WHERE id = :user_id',
            );
            $update->execute(['status' => $status, 'user_id' => $targetUserId]);
            $this->recordAudit(
                $actorUserId,
                $organizationId,
                'user.status.update',
                'user',
                (string) $targetUserId,
                'success',
                $requestId,
                ['previousStatus' => $target['status'] ?? null, 'status' => $status],
            );
            $this->pdo->commit();
        } catch (\Throwable $exception) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            throw $exception;
        }

        return [
            'id' => $targetUserId,
            'email' => (string) ($target['email'] ?? ''),
            'displayName' => (string) ($target['displayName'] ?? ''),
            'role' => (string) ($target['role'] ?? ''),
            'status' => $status,
        ];
    }

    public function updateUserApplicationAccess(
        int $actorUserId,
        int $organizationId,
        int $targetUserId,
        string $applicationCode,
        string $status,
        string $requestId,
    ): array {
        $actorRole = $this->applicationAccessRole($actorUserId, $organizationId);
        $targetStatement = $this->pdo->prepare(
            'SELECT u.id, u.display_name AS displayName, u.status, m.role, m.status AS membershipStatus '
            . 'FROM memberships m INNER JOIN users u ON u.id = m.user_id '
            . 'WHERE m.organization_id = :organization_id AND u.id = :user_id',
        );
        $targetStatement->execute([
            'organization_id' => $organizationId,
            'user_id' => $targetUserId,
        ]);
        $target = $targetStatement->fetch();
        if (!is_array($target)) {
            throw new ApiException(404, 'USER_NOT_FOUND', 'Le compte est introuvable dans cette organisation.');
        }
        if (
            ($actorRole === 'access_manager' && !ApplicationAccessDelegations::eligibleTarget($actorUserId, $targetUserId, $target))
            || ($actorRole !== 'owner'
            && !in_array((string) ($target['role'] ?? ''), ['member', 'viewer'], true))
        ) {
            $this->recordAudit(
                $actorUserId,
                $organizationId,
                'user.application_access.update',
                'user',
                (string) $targetUserId,
                'denied',
                $requestId,
                ['reason' => 'role_insufficient', 'applicationCode' => $applicationCode],
            );
            throw new ApiException(
                403,
                'FORBIDDEN',
                'Un administrateur ne peut pas modifier les applications d un autre administrateur.',
            );
        }

        $applicationStatement = $this->pdo->prepare(
            'SELECT a.id, a.name FROM entitlements e '
            . 'INNER JOIN applications a ON a.id = e.application_id '
            . 'WHERE e.organization_id = :organization_id AND a.code = :application_code '
            . 'AND e.status = \'active\' AND a.status = \'active\' '
            . 'AND (e.valid_from IS NULL OR e.valid_from <= UTC_TIMESTAMP(6)) '
            . 'AND (e.valid_to IS NULL OR e.valid_to > UTC_TIMESTAMP(6))',
        );
        $applicationStatement->execute([
            'organization_id' => $organizationId,
            'application_code' => $applicationCode,
        ]);
        $application = $applicationStatement->fetch();
        if (!is_array($application)) {
            throw new ApiException(
                404,
                'APPLICATION_NOT_ENTITLED',
                'L application n est pas disponible pour cette organisation.',
            );
        }

        try {
            $this->pdo->beginTransaction();
            if ($actorRole === 'access_manager') {
                $allowed = $this->delegations?->organizations($actorUserId, $organizationId) ?? [];
                if (!in_array($organizationId,$allowed,true)) {
                    throw new ApiException(403,'ACCOUNT_ADMINISTRATION_DENIED','Délégation retirée.');
                }
                $lock = $this->pdo->getAttribute(\PDO::ATTR_DRIVER_NAME) === 'mysql' ? ' FOR UPDATE' : '';
                $targetCheck = $this->pdo->prepare($targetStatement->queryString . $lock);
                $targetCheck->execute(['organization_id'=>$organizationId,'user_id'=>$targetUserId]);
                $current = $targetCheck->fetch();
                $appCheck = $this->pdo->prepare($applicationStatement->queryString . $lock);
                $appCheck->execute(['organization_id'=>$organizationId,'application_code'=>$applicationCode]);
                if (!$current || !ApplicationAccessDelegations::eligibleTarget($actorUserId,$targetUserId,$current)
                    || !$appCheck->fetchColumn()) {
                    throw new ApiException(403,'APPLICATION_ACCESS_DENIED','Accès hors du périmètre délégué.');
                }
            }
            $update = $this->pdo->prepare(
                'INSERT INTO user_application_access '
                . '(organization_id, user_id, application_id, status, granted_by_user_id) '
                . 'VALUES (:organization_id, :user_id, :application_id, :status, :actor_id) '
                . ($this->pdo->getAttribute(\PDO::ATTR_DRIVER_NAME) === 'sqlite'
                    ? 'ON CONFLICT(organization_id,user_id,application_id) DO UPDATE SET status=excluded.status, granted_by_user_id=excluded.granted_by_user_id'
                    : 'ON DUPLICATE KEY UPDATE status = VALUES(status), granted_by_user_id = VALUES(granted_by_user_id), updated_at = UTC_TIMESTAMP(6)'),
            );
            $update->execute([
                'organization_id' => $organizationId,
                'user_id' => $targetUserId,
                'application_id' => (int) $application['id'],
                'status' => $status,
                'actor_id' => $actorUserId,
            ]);
            $this->recordAudit(
                $actorUserId,
                $organizationId,
                'user.application_access.update',
                'user',
                (string) $targetUserId,
                'success',
                $requestId,
                ['applicationCode' => $applicationCode, 'status' => $status],
            );
            $this->pdo->commit();
        } catch (\Throwable $exception) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            throw $exception;
        }

        return [
            'userId' => $targetUserId,
            'applicationCode' => $applicationCode,
            'applicationName' => (string) ($application['name'] ?? $applicationCode),
            'status' => $status,
            'inherited' => false,
        ];
    }

    private function applicationAccessRole(int $userId, int $organizationId): string
    {
        $role = $this->roleForOrganization($userId, $organizationId);
        if (in_array($role, ['owner', 'admin'], true)) return $role;
        if (in_array($organizationId, $this->delegations?->organizations($userId) ?? [], true)) return 'access_manager';
        throw new ApiException(403, 'ACCOUNT_ADMINISTRATION_DENIED', 'Gestion des accès non autorisée.');
    }

    private function administrationRole(int $userId, int $organizationId): string
    {
        $role = $this->roleForOrganization($userId, $organizationId);
        if (!in_array($role, ['owner', 'admin'], true)) {
            throw new ApiException(403, 'ACCOUNT_ADMINISTRATION_DENIED', 'La gestion des comptes est reservee aux administrateurs.');
        }
        return $role;
    }

    private function roleForOrganization(int $userId, int $organizationId): string
    {
        $statement = $this->pdo->prepare(
            'SELECT m.role FROM memberships m INNER JOIN organizations o ON o.id = m.organization_id '
            . 'INNER JOIN users u ON u.id = m.user_id '
            . 'WHERE m.user_id = :user_id AND m.organization_id = :organization_id '
            . 'AND m.status = \'active\' AND o.status = \'active\' AND u.status = \'active\'',
        );
        $statement->execute(['user_id' => $userId, 'organization_id' => $organizationId]);
        $role = $statement->fetchColumn();
        if (!is_string($role)) {
            throw new ApiException(403, 'ORGANIZATION_ACCESS_DENIED', 'Accès à l’Espace Pro refusé.');
        }

        return $role;
    }

    /** @param array<string, mixed> $metadata */
    private function recordAudit(
        ?int $actorUserId,
        ?int $organizationId,
        string $action,
        string $targetType,
        string $targetId,
        string $outcome,
        string $requestId,
        array $metadata,
    ): void {
        $audit = $this->pdo->prepare(
            'INSERT INTO audit_events '
            . '(actor_user_id, organization_id, action, target_type, target_id, outcome, request_id, metadata_json) '
            . 'VALUES (:actor_id, :organization_id, :action, :target_type, :target_id, :outcome, :request_id, :metadata)',
        );
        $audit->execute([
            'actor_id' => $actorUserId,
            'organization_id' => $organizationId,
            'action' => $action,
            'target_type' => $targetType,
            'target_id' => $targetId,
            'outcome' => $outcome,
            'request_id' => $requestId,
            'metadata' => json_encode($metadata, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES),
        ]);
    }
}
