<?php

declare(strict_types=1);

use Avereo\Connect\Application;
use Avereo\Connect\Config;
use Avereo\Connect\Http\ApiException;
use Avereo\Connect\Http\Request;
use Avereo\Connect\Http\Response;
use Avereo\Connect\Identity\AccountActivationNotifier;
use Avereo\Connect\Identity\IdentityAccountActivationClient;
use Avereo\Connect\Repository\ConnectRepository;
use Avereo\Connect\Security\AppLaunchTicketIssuer;
use Avereo\Connect\Security\AuthContext;
use Avereo\Connect\Security\IdentityLogoutUrlSigner;
use Avereo\Connect\Security\IdentityAccountActivationCompletionVerifier;
use Avereo\Connect\Security\OAuthTransactionStore;

require dirname(__DIR__) . '/src/autoload.php';

final class FakeRepository implements ConnectRepository
{
    public bool $allowMutation = true;
    public int $auditCount = 0;
    public int $accountAuditCount = 0;
    public int $activationAuditCount = 0;
    public ?int $completedActivationUserId = null;
    /** @var list<string> */
    public array $allowedApps = ['rapport', 'coupe'];

    public function databaseStatus(): string
    {
        return 'ok';
    }

    public function findUserIdByDrupalSubject(string $drupalSubject): ?int
    {
        return match ($drupalSubject) {
            'drupal-test' => 42,
            'drupal-member' => 43,
            'drupal-suspended' => 52,
            default => null,
        };
    }

    public function findIdentityStatusByDrupalSubject(string $drupalSubject): ?string
    {
        return match ($drupalSubject) {
            'drupal-test' => 'active',
            'drupal-member' => 'active',
            'drupal-suspended' => 'suspended',
            'drupal-rejected' => 'rejected',
            default => null,
        };
    }

    public function registerPendingIdentity(
        string $drupalSubject,
        ?string $email,
        ?string $displayName,
    ): void {
    }

    public function canLaunchApplication(int $userId, string $applicationCode): bool
    {
        return $userId === 42 && in_array($applicationCode, $this->allowedApps, true);
    }

    public function listCatalog(int $userId): array
    {
        if ($userId !== 42) {
            return [];
        }
        return array_map(
            static fn (string $code): array => [
                'code' => $code,
                'name' => ucfirst($code),
                'description' => 'Application de test ' . $code,
                'displayOrder' => 10,
            ],
            $this->allowedApps,
        );
    }

    public function findUserProfile(int $userId): array
    {
        return ['id' => $userId, 'displayName' => 'Test AVEREO', 'status' => 'active'];
    }

    public function listOrganizations(int $userId): array
    {
        return [['id' => 7, 'name' => 'Espace test', 'slug' => 'espace-test', 'role' => 'owner']];
    }

    public function listApplications(int $userId, int $organizationId): array
    {
        return [['code' => 'rapport', 'name' => 'Rapport', 'entitlementStatus' => 'active']];
    }

    public function listEntitlements(int $userId, int $organizationId): array
    {
        return [['applicationCode' => 'rapport', 'status' => 'active']];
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
        if (!$this->allowMutation) {
            $this->auditCount++;
            throw new ApiException(403, 'FORBIDDEN', 'Mutation refusée.');
        }
        $this->auditCount++;
        return [
            'applicationCode' => $applicationCode,
            'status' => $status,
            'validFrom' => $validFrom,
            'validTo' => $validTo,
        ];
    }

    public function getAccountAdministration(int $actorUserId, int $organizationId): array
    {
        if ($actorUserId !== 42 || $organizationId !== 7) {
            throw new ApiException(403, 'ACCOUNT_ADMINISTRATION_DENIED', 'Administration refusee.');
        }
        return [
            'organization' => ['id' => 7, 'name' => 'Espace test', 'slug' => 'espace-test'],
            'actorRole' => 'owner',
            'assignableRoles' => ['owner', 'admin', 'member', 'viewer'],
            'applications' => [
                ['code' => 'rapport', 'name' => 'Rapport'],
                ['code' => 'coupe', 'name' => 'Coupe'],
            ],
            'pendingIdentities' => [[
                'id' => 9,
                'email' => 'pending@example.invalid',
                'displayName' => 'Pending Test',
            ]],
            'users' => [[
                'id' => 42,
                'email' => 'owner@example.invalid',
                'displayName' => 'Owner Test',
                'status' => 'active',
                'role' => 'owner',
                'canChangeStatus' => false,
                'canManageApplications' => true,
                'applications' => [
                    ['code' => 'rapport', 'name' => 'Rapport', 'status' => 'active', 'inherited' => true],
                    ['code' => 'coupe', 'name' => 'Coupe', 'status' => 'active', 'inherited' => true],
                ],
            ]],
        ];
    }

    public function approvePendingIdentity(
        int $actorUserId,
        int $organizationId,
        int $pendingIdentityId,
        string $role,
        string $requestId,
    ): array {
        if ($actorUserId !== 42 || $organizationId !== 7) {
            throw new ApiException(403, 'ACCOUNT_ADMINISTRATION_DENIED', 'Administration refusee.');
        }
        $this->accountAuditCount++;
        return [
            'id' => 51,
            'drupalSubject' => 'drupal-pending',
            'email' => 'pending@example.invalid',
            'displayName' => 'Pending Test',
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
        if ($actorUserId !== 42 || $organizationId !== 7) {
            throw new ApiException(403, 'ACCOUNT_ADMINISTRATION_DENIED', 'Administration refusee.');
        }
        $this->accountAuditCount++;
        return ['id' => $pendingIdentityId, 'status' => 'rejected', 'displayName' => 'Pending Test'];
    }

    public function accountActivationTarget(
        int $actorUserId,
        int $organizationId,
        int $targetUserId,
    ): array {
        if ($actorUserId !== 42 || $organizationId !== 7) {
            throw new ApiException(403, 'ACCOUNT_ADMINISTRATION_DENIED', 'Administration refusee.');
        }
        return [
            'id' => $targetUserId,
            'drupalSubject' => 'drupal-pending',
            'email' => 'pending@example.invalid',
            'displayName' => 'Pending Test',
            'onboardingStatus' => 'sent',
            'role' => 'member',
        ];
    }

    public function recordAccountActivationDelivery(
        int $actorUserId,
        int $organizationId,
        int $targetUserId,
        string $outcome,
        string $requestId,
    ): void {
        $this->activationAuditCount++;
    }

    public function accountPasswordResetTarget(int $actorUserId, int $organizationId, int $targetUserId): array
    {
        return array_replace($this->accountActivationTarget($actorUserId, $organizationId, $targetUserId), ['onboardingStatus' => 'completed']);
    }

    public function recordAccountPasswordResetDelivery(int $actorUserId, int $organizationId, int $targetUserId, string $outcome, string $requestId): void
    {
        $this->accountAuditCount++;
    }

    public function completeAccountActivation(int $targetUserId, string $requestId): void
    {
        $this->completedActivationUserId = $targetUserId;
        $this->activationAuditCount++;
    }

    public function updateUserStatus(
        int $actorUserId,
        int $organizationId,
        int $targetUserId,
        string $status,
        string $requestId,
    ): array {
        if ($actorUserId !== 42 || $organizationId !== 7) {
            throw new ApiException(403, 'ACCOUNT_ADMINISTRATION_DENIED', 'Administration refusee.');
        }
        if ($targetUserId === $actorUserId) {
            throw new ApiException(409, 'SELF_STATUS_CHANGE_DENIED', 'Statut propre protege.');
        }
        $this->accountAuditCount++;
        return [
            'id' => $targetUserId,
            'email' => 'member@example.invalid',
            'displayName' => 'Member Test',
            'status' => $status,
            'role' => 'member',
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
        if ($actorUserId !== 42 || $organizationId !== 7) {
            throw new ApiException(403, 'ACCOUNT_ADMINISTRATION_DENIED', 'Administration refusee.');
        }
        $this->accountAuditCount++;
        if ($targetUserId === 42) {
            if ($status === 'revoked') {
                $this->allowedApps = array_values(array_diff($this->allowedApps, [$applicationCode]));
            } elseif (!in_array($applicationCode, $this->allowedApps, true)) {
                $this->allowedApps[] = $applicationCode;
            }
        }
        return [
            'userId' => $targetUserId,
            'applicationCode' => $applicationCode,
            'status' => $status,
            'inherited' => false,
        ];
    }
}

final class FakeAccountActivationNotifier implements AccountActivationNotifier
{
    public int $sentCount = 0;

    public function send(
        int $connectUserId,
        string $drupalSubject,
        string $email,
        string $displayName,
        string $requestId,
    ): array {
        $this->sentCount++;
        return ['status' => 'sent', 'expiresInSeconds' => 86400];
    }
}

function request(string $method, string $path, array $body = [], array $headers = [], array $query = []): Request
{
    return new Request($method, $path, $headers, $query, $body, 'test-request-0001');
}

function assertSameValue(mixed $expected, mixed $actual, string $label): void
{
    if ($expected !== $actual) {
        throw new RuntimeException(
            $label . ' — attendu ' . var_export($expected, true) . ', reçu ' . var_export($actual, true),
        );
    }
}

$config = new Config('test', true, null, '', '', 'AVEREO_TEST', 1800, 43200);
$repository = new FakeRepository();
$application = new Application($config, $repository);
$anonymous = AuthContext::anonymous();
$identified = new AuthContext(null, time(), 'drupal-identified');
$authenticated = new AuthContext(42, time(), 'drupal-test', true);
$logoutCalled = false;
$logout = static function () use (&$logoutCalled): void {
    $logoutCalled = true;
};

$tests = [];

$tests['shared appearance authorization, CSRF and persistence'] = static function () use ($config, $repository, $authenticated, $anonymous, $logout): void {
    $path = sys_get_temp_dir() . '/appearance-' . bin2hex(random_bytes(8)) . '.json';
    $store = new \Avereo\Connect\Administration\Appearance($path, 7);
    $app = new Application($config, $repository, appearance: $store);
    $route = '/api/v1/admin/appearance';
    $values = ['headerHeight'=>56, 'logoWidth'=>136, 'accountTone'=>'white'];
    $headers = ['x-csrf-token'=>'fixture'];
    try {
        assertSameValue(401, $app->handle(request('GET',$route),$anonymous,'fixture',$logout)->status, 'anonymous');
        assertSameValue(false, $store->canEdit([['id'=>7,'role'=>'member'],['id'=>8,'role'=>'admin']]), 'no cross-organization privilege');
        assertSameValue(403, $app->handle(request('PUT',$route,$values),$authenticated,'fixture',$logout)->status, 'CSRF');
        assertSameValue(422, $app->handle(request('PUT',$route,['headerHeight'=>999]+$values,$headers),$authenticated,'fixture',$logout)->status, 'invalid settings');
        assertSameValue(false, is_file($path), 'no write after rejected requests');
        file_put_contents($path, json_encode($values, JSON_THROW_ON_ERROR));
        assertSameValue($values + ['accountBadge'=>'MOI'], $store->read(), 'legacy file');
        $custom = $values + ['accountBadge'=>'É2A'];
        $store->save($custom);
        foreach (['', 'ABCD', '<b>', [], null, "A\n"] as $invalid) {
            $response = $app->handle(request('PUT',$route,['accountBadge'=>$invalid]+$values,$headers),$authenticated,'fixture',$logout);
            assertSameValue(422, $response->status, 'invalid badge');
            assertSameValue($custom, $store->read(), 'rejected change preserves model');
        }
        assertSameValue(200, $app->handle(request('PUT',$route,$values,$headers),$authenticated,'fixture',$logout)->status, 'write');
        assertSameValue($custom, $store->read(), 'legacy writer preserves badge');
        $other = new Application($config,$repository,appearance:new \Avereo\Connect\Administration\Appearance($path, 8));
        assertSameValue(403, $other->handle(request('PUT',$route,$values,$headers),$authenticated,'fixture',$logout)->status, 'foreign organization');
    } finally {
        if (is_file($path)) unlink($path);
        if (is_file($path.'.lock')) unlink($path.'.lock');
    }
};

$tests['health'] = static function () use ($application, $anonymous, $logout): void {
    $response = $application->handle(request('GET', '/api/v1/health'), $anonymous, 'csrf-test', $logout);
    assertSameValue(200, $response->status, 'health status');
    assertSameValue('ok', $response->payload['data']['database'], 'health database');
};

$tests['anonymous session'] = static function () use ($application, $anonymous, $logout): void {
    $response = $application->handle(request('GET', '/api/v1/session'), $anonymous, 'csrf-test', $logout);
    assertSameValue(false, $response->payload['data']['authenticated'], 'anonymous');
    assertSameValue(false, $response->payload['data']['approved'], 'anonymous approval');
    assertSameValue(null, $response->payload['data']['accountStatus'], 'anonymous account status');
    assertSameValue('csrf-test', $response->payload['data']['csrfToken'], 'csrf token');
};

$tests['suspended account is refreshed from repository'] = static function () use ($application, $logout): void {
    $response = $application->handle(
        request('GET', '/api/v1/session'),
        new AuthContext(52, time(), 'drupal-suspended'),
        'csrf-test',
        $logout,
    );
    assertSameValue(true, $response->payload['data']['authenticated'], 'suspended authenticated');
    assertSameValue(false, $response->payload['data']['approved'], 'suspended approval');
    assertSameValue('suspended', $response->payload['data']['accountStatus'], 'suspended account status');
};

$tests['approved account is refreshed without reconnecting'] = static function () use ($application, $logout): void {
    $response = $application->handle(
        request('GET', '/api/v1/session'),
        new AuthContext(null, time(), 'drupal-test'),
        'csrf-test',
        $logout,
    );
    assertSameValue(true, $response->payload['data']['approved'], 'refreshed approval');
    assertSameValue('active', $response->payload['data']['accountStatus'], 'refreshed account status');
};

$tests['protected route denied'] = static function () use ($application, $anonymous, $logout): void {
    $response = $application->handle(request('GET', '/api/v1/organizations'), $anonymous, 'csrf-test', $logout);
    assertSameValue(401, $response->status, 'protected status');
    assertSameValue('AUTHENTICATION_REQUIRED', $response->payload['error']['code'], 'protected code');
};

$tests['anonymous catalog denied'] = static function () use ($application, $anonymous, $logout): void {
    $response = $application->handle(request('GET', '/api/v1/catalog'), $anonymous, 'csrf-test', $logout);
    assertSameValue(401, $response->status, 'anonymous catalog status');
    assertSameValue('AUTHENTICATION_REQUIRED', $response->payload['error']['code'], 'anonymous catalog code');
};

$tests['identified catalog'] = static function () use ($application, $identified, $logout): void {
    $response = $application->handle(request('GET', '/api/v1/catalog'), $identified, 'csrf-test', $logout);
    assertSameValue(200, $response->status, 'catalog status');
    assertSameValue(0, count($response->payload['data']), 'unapproved catalog is empty');
};

$tests['preproduction catalog'] = static function () use ($repository, $identified, $logout): void {
    $preproductionConfig = new Config(
        'preprod',
        false,
        null,
        '',
        '',
        'AVEREO_PREPROD_TEST',
        1800,
        43200,
        'https://auth-preprod.avereo.fr/',
    );
    $preproductionApplication = new Application($preproductionConfig, $repository);
    $response = $preproductionApplication->handle(
        request('GET', '/api/v1/catalog'),
        new AuthContext(42, time(), 'drupal-test'),
        'csrf-test',
        $logout,
    );
    assertSameValue(
        '/api/v1/apps/rapport/launch',
        $response->payload['data'][0]['launchUrl'],
        'preproduction catalog url',
    );
    assertSameValue(
        '/api/v1/apps/coupe/launch',
        $response->payload['data'][1]['launchUrl'],
        'preproduction coupe url',
    );
    assertSameValue(false, $response->payload['data'][1]['available'], 'preproduction coupe fail closed');
    $sessionResponse = $preproductionApplication->handle(
        request('GET', '/api/v1/session'),
        $identified,
        'csrf-test',
        $logout,
    );
    assertSameValue(
        'https://auth-preprod.avereo.fr/user/register',
        $sessionResponse->payload['data']['registrationUrl'],
        'preproduction registration url',
    );
};

$tests['launch requires approved CONNECT account'] = static function () use (
    $application,
    $identified,
    $logout,
): void {
    $response = $application->handle(
        request('GET', '/api/v1/apps/rapport/launch'),
        $identified,
        'csrf-test',
        $logout,
    );
    assertSameValue(403, $response->status, 'unprovisioned launch status');
    assertSameValue(
        'CONNECT_ACCOUNT_NOT_PROVISIONED',
        $response->payload['error']['code'],
        'unprovisioned launch code',
    );
};

$tests['launch ticket is signed and application bound'] = static function () use (
    $repository,
    $authenticated,
    $logout,
): void {
    $secret = str_repeat('launch-secret-', 4);
    $launchConfig = new Config(
        environment: 'preprod',
        debug: false,
        databaseDsn: null,
        databaseUser: '',
        databasePassword: '',
        sessionCookieName: 'AVEREO_LAUNCH_TEST',
        sessionIdleSeconds: 1800,
        sessionAbsoluteSeconds: 43200,
        appLaunchEntryUrls: [
            'rapport' => 'https://rapport-preprod.avereo.fr/connect/entry.php',
            'coupe' => 'https://coupe-preprod.avereo.fr/connect/entry.php',
            'rga' => 'https://rapport-preprod.avereo.fr/rga/entry.php',
        ],
        appLaunchSecrets: [
            'rapport' => $secret,
            'coupe' => str_repeat('coupe-secret-', 4),
            'rga' => str_repeat('rga-secret-', 4),
        ],
        appLaunchTtlSeconds: 90,
    );
    $launchApplication = new Application(
        $launchConfig,
        $repository,
        new AppLaunchTicketIssuer($launchConfig),
    );
    $catalogResponse = $launchApplication->handle(
        request('GET', '/api/v1/catalog'),
        $authenticated,
        'csrf-test',
        $logout,
    );
    assertSameValue(true, $catalogResponse->payload['data'][0]['available'], 'rapport gate available');
    assertSameValue(true, $catalogResponse->payload['data'][1]['available'], 'coupe gate available');
    assertSameValue(false, in_array('rga', array_column($catalogResponse->payload['data'], 'code'), true), 'Rapport does not grant RGA');
    $deniedRga = $launchApplication->handle(request('GET', '/api/v1/apps/rga/launch'), $authenticated, 'csrf-test', $logout);
    assertSameValue(403, $deniedRga->status, 'RGA denied without its own permission');
    $repository->allowedApps = ['rga'];
    $rgaCatalog = $launchApplication->handle(request('GET', '/api/v1/catalog'), $authenticated, 'csrf-test', $logout);
    assertSameValue(['rga'], array_column($rgaCatalog->payload['data'], 'code'), 'RGA alone in catalogue');
    assertSameValue('/api/v1/apps/rga/launch', $rgaCatalog->payload['data'][0]['launchUrl'], 'distinct launch');
    $rgaResponse = $launchApplication->handle(request('GET', '/api/v1/apps/rga/launch'), $authenticated, 'csrf-test', $logout);
    assertSameValue(303, $rgaResponse->status, 'RGA alone allowed');
    parse_str((string) parse_url($rgaResponse->headers['Location'], PHP_URL_QUERY), $rgaQuery);
    [$rgaEncoded, $rgaSignature] = explode('.', $rgaQuery['ticket']);
    $rgaPayload = json_decode(base64_decode(strtr($rgaEncoded, '-_', '+/')), true);
    assertSameValue('rga', $rgaPayload['app'], 'ticket bound to RGA');
    $actualSignature = base64_decode(strtr($rgaSignature, '-_', '+/'));
    assertSameValue(true, hash_equals(hash_hmac('sha256', $rgaEncoded, str_repeat('rga-secret-', 4), true), $actualSignature), 'own RGA secret');
    assertSameValue(false, hash_equals(hash_hmac('sha256', $rgaEncoded, $secret, true), $actualSignature), 'Rapport secret cannot sign RGA');
    $deniedRapport = $launchApplication->handle(request('GET', '/api/v1/apps/rapport/launch'), $authenticated, 'csrf-test', $logout);
    assertSameValue(403, $deniedRapport->status, 'RGA does not grant Rapport');
    $repository->allowedApps = ['rapport', 'coupe'];
    $legacy = $launchApplication->handle(request('GET', '/api/v1/apps/rapport/launch', [], [], ['view' => 'rga']), $authenticated, 'csrf-test', $logout);
    assertSameValue(false, str_contains($legacy->headers['Location'], 'view=rga'), 'legacy shortcut never grants RGA');



    $response = $launchApplication->handle(
        request('GET', '/api/v1/apps/rapport/launch'),
        $authenticated,
        'csrf-test',
        $logout,
    );
    assertSameValue(303, $response->status, 'launch redirect status');

    $location = (string) ($response->headers['Location'] ?? '');
    $parts = parse_url($location);
    parse_str((string) ($parts['query'] ?? ''), $query);
    $ticket = (string) ($query['ticket'] ?? '');
    [$encodedPayload, $encodedSignature] = explode('.', $ticket, 2);
    $expectedSignature = rtrim(
        strtr(base64_encode(hash_hmac('sha256', $encodedPayload, $secret, true)), '+/', '-_'),
        '=',
    );
    assertSameValue($expectedSignature, $encodedSignature, 'launch signature');

    $padding = (4 - strlen($encodedPayload) % 4) % 4;
    $payload = json_decode(
        base64_decode(strtr($encodedPayload . str_repeat('=', $padding), '-_', '+/'), true),
        true,
        16,
        JSON_THROW_ON_ERROR,
    );
    assertSameValue('rapport', $payload['app'] ?? null, 'launch application binding');
    assertSameValue(1, $payload['v'] ?? null, 'launch ticket version');
    assertSameValue(true, $payload['remembered'] ?? null, 'launch remember binding');
    assertSameValue('avereo_connect', $payload['identity']['provider'] ?? null, 'launch identity provider');
    assertSameValue('42', $payload['identity']['id'] ?? null, 'launch identity id');
    assertSameValue(true, ($payload['exp'] ?? 0) > ($payload['iat'] ?? 0), 'launch expiry');

    $repository->allowedApps = ['rapport'];
    $denied = $launchApplication->handle(
        request('GET', '/api/v1/apps/coupe/launch'),
        $authenticated,
        'csrf-test',
        $logout,
    );
    assertSameValue(403, $denied->status, 'application entitlement status');
    assertSameValue(
        'APPLICATION_ACCESS_DENIED',
        $denied->payload['error']['code'],
        'application entitlement code',
    );
    $repository->allowedApps = ['rapport', 'coupe'];
};

$tests['Rapport Light requires a separate launch secret'] = static function (): void {
    $shared = random_bytes(40);
    foreach ([[$shared, false], ['', false], [random_bytes(40), true]] as [$lightSecret, $expected]) {
        $config = new Config('local', true, null, '', '', 'TEST', 1800, 43200,
            appLaunchEntryUrls: ['rapport-light'=>'http://127.0.0.1/fixture/light-entry'],
            appLaunchSecrets: ['rapport'=>$shared, 'rapport-light'=>$lightSecret]);
        assertSameValue($expected, (new AppLaunchTicketIssuer($config))->isConfigured('rapport-light'),
            'Independent secret required for the consultation ticket');
    }
};

$tests['Rapport Light is bound to the site of its environment and to one organization'] = static function (): void {
    $target = 'https://rapport-preprod.avereo.fr/light/entry.php';
    $production = 'https://rapport.avereo.fr/light/entry.php';
    $secret = bin2hex(random_bytes(32));
    foreach ([['preprod', 7, $target, true], ['preproduction', 7, $target, true], ['production', 7, $target, false],
        ['production', 7, $production, true], ['production', 0, $production, false], ['production', 7, '', false],
        ['test', 7, $production, false], ['preprod', 0, $target, false], ['preprod', 7, $production, false]] as [$env,$org,$url,$allowed]) {
        $config = new Config($env, false, null, '', '', 'TEST', 1800, 43200,
            appLaunchEntryUrls:['rapport-light'=>$url], appLaunchSecrets:['rapport-light'=>$secret], lightOrganizationId:$org);
        $issuer = new AppLaunchTicketIssuer($config);
        assertSameValue($allowed, $issuer->isConfigured('rapport-light'), 'Only the configured target of the environment may open');
    }
};

$tests['Passeport Immo catalog and launch keep explicit authorization'] = static function () use ($repository, $authenticated, $anonymous, $logout): void {
    $original = $repository->allowedApps;
    $settings = new Config(
        environment: 'preprod', debug: false, databaseDsn: null, databaseUser: '', databasePassword: '',
        sessionCookieName: 'PASSEPORT_TEST', sessionIdleSeconds: 1800, sessionAbsoluteSeconds: 43200,
        appLaunchEntryUrls: ['passeport-immo' => 'https://passeport-immo-preprod.avereo.fr/connect/entry.php'],
        appLaunchSecrets: ['passeport-immo' => str_repeat('fixture-passeport-', 3)],
    );
    $portal = new Application($settings, $repository, new AppLaunchTicketIssuer($settings));
    try {
        $route = request('GET', '/api/v1/apps/passeport-immo/launch');
        assertSameValue(401, $portal->handle($route, $anonymous, 'csrf-test', $logout)->status, 'anonymous launch denied');
        $repository->allowedApps = [];
        assertSameValue(403, $portal->handle($route, $authenticated, 'csrf-test', $logout)->status, 'ungranted launch denied');
        assertSameValue([], $portal->handle(request('GET', '/api/v1/catalog'), $authenticated, 'csrf-test', $logout)->payload['data'], 'ungranted application absent');
        $repository->allowedApps = ['passeport-immo'];
        $catalog = $portal->handle(request('GET', '/api/v1/catalog'), $authenticated, 'csrf-test', $logout)->payload['data'];
        assertSameValue('passeport-immo', $catalog[0]['code'], 'granted catalog entry');
        assertSameValue(true, $catalog[0]['available'], 'configured launch available');
        $launch = $portal->handle($route, $authenticated, 'csrf-test', $logout);
        assertSameValue(303, $launch->status, 'granted launch redirect');
        assertSameValue(true, str_starts_with($launch->headers['Location'], 'https://passeport-immo-preprod.avereo.fr/connect/entry.php?ticket='), 'dedicated entry');
    } finally {
        $repository->allowedApps = $original;
    }
};

$tests['Vision catalog and launch keep explicit authorization and the Vision ticket contract'] = static function () use ($repository, $authenticated, $anonymous, $logout): void {
    $original = $repository->allowedApps;
    $secret = str_repeat('fixture-vision-', 3);
    $settings = new Config(
        environment: 'preprod', debug: false, databaseDsn: null, databaseUser: '', databasePassword: '',
        sessionCookieName: 'VISION_TEST', sessionIdleSeconds: 1800, sessionAbsoluteSeconds: 43200,
        appLaunchEntryUrls: ['vision' => 'https://vision-preprod.avereo.fr/connect/entry.php'],
        appLaunchSecrets: ['vision' => $secret],
    );
    $portal = new Application($settings, $repository, new AppLaunchTicketIssuer($settings));
    try {
        $route = request('GET', '/api/v1/apps/vision/launch');
        assertSameValue(401, $portal->handle($route, $anonymous, 'csrf-test', $logout)->status, 'anonymous launch denied');
        $repository->allowedApps = [];
        assertSameValue(403, $portal->handle($route, $authenticated, 'csrf-test', $logout)->status, 'ungranted launch denied');
        assertSameValue([], $portal->handle(request('GET', '/api/v1/catalog'), $authenticated, 'csrf-test', $logout)->payload['data'], 'ungranted application absent');
        $repository->allowedApps = ['vision'];
        $catalog = $portal->handle(request('GET', '/api/v1/catalog'), $authenticated, 'csrf-test', $logout)->payload['data'];
        assertSameValue('vision', $catalog[0]['code'], 'granted catalog entry');
        assertSameValue(true, $catalog[0]['available'], 'configured launch available');
        $launch = $portal->handle($route, $authenticated, 'csrf-test', $logout);
        assertSameValue(303, $launch->status, 'granted launch redirect');
        $location = (string) $launch->headers['Location'];
        assertSameValue(true, str_starts_with($location, 'https://vision-preprod.avereo.fr/connect/entry.php?ticket='), 'dedicated entry');

        // Contrat avec AVEREO Vision (docs/authentication.md de l'application) : charge signée en HMAC-SHA256
        // avec le secret de l'application, destinée à « vision », identité CONNECT numérique, courte durée, nonce.
        $ticket = rawurldecode((string) substr($location, strpos($location, 'ticket=') + 7));
        [$encoded, $signature] = explode('.', $ticket, 2);
        $decode = static fn (string $v): string => (string) base64_decode(strtr($v, '-_', '+/') . str_repeat('=', (4 - strlen($v) % 4) % 4), true);
        assertSameValue(true, hash_equals(hash_hmac('sha256', $encoded, $secret, true), $decode($signature)), 'ticket signed with the Vision secret');
        $payload = json_decode($decode($encoded), true, 8, JSON_THROW_ON_ERROR);
        assertSameValue(1, $payload['v'], 'ticket version');
        assertSameValue('vision', $payload['app'], 'ticket bound to Vision');
        assertSameValue('avereo_connect', $payload['identity']['provider'], 'ticket identity provider');
        assertSameValue(true, ctype_digit((string) $payload['identity']['id']) && strlen((string) $payload['identity']['id']) <= 20, 'ticket identity is a numeric CONNECT id');
        assertSameValue(true, $payload['exp'] > $payload['iat'] && $payload['exp'] - $payload['iat'] <= 600, 'ticket is short lived');
        assertSameValue(true, is_bool($payload['remembered']) && preg_match('/^[A-Za-z0-9_-]{24,128}$/', (string) $payload['nonce']) === 1, 'ticket nonce and flag');
        $wrongSecret = hash_hmac('sha256', $encoded, str_repeat('another-secret-', 3), true);
        assertSameValue(false, hash_equals($wrongSecret, $decode($signature)), 'ticket is not valid with another secret');
    } finally {
        $repository->allowedApps = $original;
    }
};

$tests['identity disabled'] = static function () use ($application, $anonymous, $logout): void {
    $response = $application->handle(request('GET', '/api/v1/auth/login'), $anonymous, 'csrf-test', $logout);
    assertSameValue(503, $response->status, 'identity status');
    assertSameValue('IDENTITY_PROVIDER_NOT_CONFIGURED', $response->payload['error']['code'], 'identity code');
};

$tests['identity navigation'] = static function () use ($application, $anonymous, $logout): void {
    $response = $application->handle(
        request('GET', '/api/v1/auth/login'),
        $anonymous,
        'csrf-test',
        $logout,
        static fn (Request $request): Response => Response::redirect(
            'https://avereo.fr/oauth/authorize',
            $request->requestId,
        ),
    );
    assertSameValue(303, $response->status, 'identity redirect status');
    assertSameValue('https://avereo.fr/oauth/authorize', $response->headers['Location'] ?? null, 'identity redirect');
};

$tests['organizations'] = static function () use ($application, $authenticated, $logout): void {
    $response = $application->handle(request('GET', '/api/v1/organizations'), $authenticated, 'csrf-test', $logout);
    assertSameValue(200, $response->status, 'organizations status');
    assertSameValue('owner', $response->payload['data'][0]['role'], 'organization role');
};

$tests['missing organization parameter'] = static function () use ($application, $authenticated, $logout): void {
    $response = $application->handle(request('GET', '/api/v1/apps'), $authenticated, 'csrf-test', $logout);
    assertSameValue(422, $response->status, 'apps validation status');
};

$tests['csrf denied'] = static function () use ($application, $authenticated, $logout, $repository): void {
    $response = $application->handle(
        request('PUT', '/api/v1/organizations/7/entitlements/rapport', ['status' => 'active']),
        $authenticated,
        'csrf-test',
        $logout,
    );
    assertSameValue(403, $response->status, 'csrf status');
    assertSameValue(0, $repository->auditCount, 'no audit on rejected csrf');
};

$tests['invalid entitlement'] = static function () use ($application, $authenticated, $logout): void {
    $response = $application->handle(
        request(
            'PUT',
            '/api/v1/organizations/7/entitlements/rapport',
            ['status' => 'unknown'],
            ['x-csrf-token' => 'csrf-test'],
        ),
        $authenticated,
        'csrf-test',
        $logout,
    );
    assertSameValue(422, $response->status, 'entitlement validation status');
};

$tests['role denied'] = static function () use ($application, $authenticated, $logout, $repository): void {
    $repository->allowMutation = false;
    $response = $application->handle(
        request(
            'PUT',
            '/api/v1/organizations/7/entitlements/rapport',
            ['status' => 'active'],
            ['x-csrf-token' => 'csrf-test'],
        ),
        $authenticated,
        'csrf-test',
        $logout,
    );
    assertSameValue(403, $response->status, 'role status');
    assertSameValue(1, $repository->auditCount, 'one denied audit');
    $repository->allowMutation = true;
};

$tests['entitlement audited once'] = static function () use ($application, $authenticated, $logout, $repository): void {
    $response = $application->handle(
        request(
            'PUT',
            '/api/v1/organizations/7/entitlements/rapport',
            ['status' => 'active', 'validFrom' => '2026-07-21T00:00:00Z'],
            ['x-csrf-token' => 'csrf-test'],
        ),
        $authenticated,
        'csrf-test',
        $logout,
    );
    assertSameValue(200, $response->status, 'entitlement status');
    assertSameValue(2, $repository->auditCount, 'one event per attempted mutation');
};

$tests['account administration owner snapshot'] = static function () use (
    $application,
    $authenticated,
    $logout,
): void {
    $response = $application->handle(
        request('GET', '/api/v1/admin/organizations/7/accounts'),
        $authenticated,
        'csrf-test',
        $logout,
    );
    assertSameValue(200, $response->status, 'account administration status');
    assertSameValue('owner', $response->payload['data']['actorRole'], 'account administration role');
    assertSameValue(1, count($response->payload['data']['pendingIdentities']), 'pending identity count');
};

$tests['account administration denied to member'] = static function () use ($application, $logout): void {
    $response = $application->handle(
        request('GET', '/api/v1/admin/organizations/7/accounts'),
        new AuthContext(43, time(), 'drupal-member'),
        'csrf-test',
        $logout,
    );
    assertSameValue(403, $response->status, 'member account administration status');
    assertSameValue(
        'ACCOUNT_ADMINISTRATION_DENIED',
        $response->payload['error']['code'],
        'member account administration code',
    );
};

$tests['account approval denied to member'] = static function () use ($application, $logout): void {
    $response = $application->handle(
        request(
            'POST',
            '/api/v1/admin/organizations/7/pending-identities/9/approve',
            ['role' => 'member'],
            ['x-csrf-token' => 'csrf-test'],
        ),
        new AuthContext(43, time(), 'drupal-member'),
        'csrf-test',
        $logout,
    );
    assertSameValue(403, $response->status, 'member account approval status');
    assertSameValue(
        'ACCOUNT_ADMINISTRATION_DENIED',
        $response->payload['error']['code'],
        'member account approval code',
    );
};

$tests['account approval requires csrf'] = static function () use (
    $application,
    $authenticated,
    $logout,
    $repository,
): void {
    $response = $application->handle(
        request(
            'POST',
            '/api/v1/admin/organizations/7/pending-identities/9/approve',
            ['role' => 'member'],
        ),
        $authenticated,
        'csrf-test',
        $logout,
    );
    assertSameValue(403, $response->status, 'approval csrf status');
    assertSameValue(0, $repository->accountAuditCount, 'approval csrf audit count');
};

$tests['account approval is audited'] = static function () use (
    $application,
    $authenticated,
    $logout,
    $repository,
): void {
    $response = $application->handle(
        request(
            'POST',
            '/api/v1/admin/organizations/7/pending-identities/9/approve',
            ['role' => 'member'],
            ['x-csrf-token' => 'csrf-test'],
        ),
        $authenticated,
        'csrf-test',
        $logout,
    );
    assertSameValue(200, $response->status, 'approval status');
    assertSameValue('member', $response->payload['data']['role'], 'approval role');
    assertSameValue(1, $repository->accountAuditCount, 'approval audit count');
    assertSameValue(
        'not_configured',
        $response->payload['data']['activationEmail']['status'] ?? null,
        'approval activation configuration',
    );
};

$tests['account approval sends a one-time activation email'] = static function () use (
    $config,
    $authenticated,
    $logout,
): void {
    $notifier = new FakeAccountActivationNotifier();
    $activationRepository = new FakeRepository();
    $activationApplication = new Application($config, $activationRepository, null, null, $notifier);
    $response = $activationApplication->handle(
        request(
            'POST',
            '/api/v1/admin/organizations/7/pending-identities/9/approve',
            ['role' => 'member'],
            ['x-csrf-token' => 'csrf-test'],
        ),
        $authenticated,
        'csrf-test',
        $logout,
    );
    assertSameValue(200, $response->status, 'activation approval status');
    assertSameValue('sent', $response->payload['data']['activationEmail']['status'] ?? null, 'activation sent');
    assertSameValue(1, $notifier->sentCount, 'activation send count');
};

$tests['account activation email can be resent by an administrator'] = static function () use (
    $config,
    $authenticated,
    $logout,
): void {
    $notifier = new FakeAccountActivationNotifier();
    $activationRepository = new FakeRepository();
    $activationApplication = new Application($config, $activationRepository, null, null, $notifier);
    $response = $activationApplication->handle(
        request(
            'POST',
            '/api/v1/admin/organizations/7/users/51/activation-email',
            [],
            ['x-csrf-token' => 'csrf-test'],
        ),
        $authenticated,
        'csrf-test',
        $logout,
    );
    assertSameValue(200, $response->status, 'activation resend status');
    assertSameValue('sent', $response->payload['data']['status'] ?? null, 'activation resend result');
    assertSameValue(1, $notifier->sentCount, 'activation resend count');
};

$tests['signed activation request never contains a password'] = static function (): void {
    $captured = [];
    $client = new IdentityAccountActivationClient(
        'https://identity.example/avereo/account/activation',
        str_repeat('a', 32),
        'contact@avereo.fr',
        static function (string $url, array $headers, string $body) use (&$captured): array {
            $captured = compact('url', 'headers', 'body');
            return [
                'status' => 200,
                'body' => '{"status":"sent","expiresInSeconds":86400}',
            ];
        },
    );
    $result = $client->send(51, 'drupal-pending', 'pending@example.invalid', 'Pending Test', 'request-1');
    assertSameValue('sent', $result['status'], 'signed activation result');
    assertSameValue(false, str_contains(strtolower($captured['body']), 'password'), 'password absent');
    $issuedAt = $captured['headers']['X-AVEREO-Issued-At'];
    $nonce = $captured['headers']['X-AVEREO-Nonce'];
    $expected = hash_hmac(
        'sha256',
        $issuedAt . "\n" . $nonce . "\n" . hash('sha256', $captured['body']),
        str_repeat('a', 32),
    );
    assertSameValue($expected, $captured['headers']['X-AVEREO-Signature'], 'activation signature');
};

$tests['signed activation completion unlocks the CONNECT account'] = static function () use (
    $config,
    $anonymous,
    $logout,
): void {
    $repository = new FakeRepository();
    $secret = str_repeat('c', 32);
    $verifier = new IdentityAccountActivationCompletionVerifier($secret);
    $signer = new IdentityLogoutUrlSigner(
        'https://identity.example/avereo/session/logout',
        str_repeat('s', 32),
        'https://connect.example/api/v1/auth/callback',
    );
    $completionApplication = new Application($config, $repository, null, $signer, null, $verifier);
    $issuedAt = time();
    $nonce = str_repeat('n', 32);
    $userId = 51;
    $signature = hash_hmac(
        'sha256',
        $issuedAt . "\n" . $nonce . "\n" . $userId,
        $secret,
    );
    $response = $completionApplication->handle(
        request(
            'GET',
            '/api/v1/identity/account-activation-complete',
            [],
            [],
            [
                'iat' => (string) $issuedAt,
                'nonce' => $nonce,
                'user_id' => (string) $userId,
                'signature' => $signature,
            ],
        ),
        $anonymous,
        'csrf-test',
        $logout,
    );
    assertSameValue(303, $response->status, 'activation completion redirect');
    assertSameValue(51, $repository->completedActivationUserId, 'activation completed user');
};

$tests['activation completion clears an existing identity before returning to login'] = static function () use ($config): void {
    $secret = str_repeat('c', 32);
    $logoutSecret = str_repeat('s', 32);
    $signer = new IdentityLogoutUrlSigner(
        'https://identity.example/avereo/session/logout', $logoutSecret,
        'https://connect.example/api/v1/auth/callback',
    );
    foreach ([AuthContext::anonymous(), new AuthContext(42, time(), 'drupal-test', true),
        new AuthContext(null, time(), 'drupal-other-pending')] as $previousIdentity) {
        $repository = new FakeRepository();
        $portal = new Application($config, $repository, null, $signer, null,
            new IdentityAccountActivationCompletionVerifier($secret));
        $query = ['iat' => (string) time(), 'nonce' => str_repeat('n', 32), 'user_id' => '51'];
        $query['signature'] = hash_hmac('sha256', implode("\n", $query), $secret);
        $cleared = false;
        $response = $portal->handle(request('GET', '/api/v1/identity/account-activation-complete', [], [], $query),
            $previousIdentity, 'csrf-test', static function () use (&$cleared, $repository): void {
                assertSameValue(51, $repository->completedActivationUserId, 'confirmation precedes logout');
                $cleared = true;
            });
        assertSameValue(303, $response->status, 'completion redirect');
        assertSameValue(true, $cleared, 'previous CONNECT identity cleared');
        $location = parse_url($response->headers['Location']);
        assertSameValue('identity.example', $location['host'] ?? null, 'identity logout host');
        assertSameValue('/avereo/session/logout', $location['path'], 'identity logout path');
        parse_str($location['query'], $logoutQuery);
        assertSameValue('https://connect.example/?logout=1', $logoutQuery['return'], 'existing allowed login return');
        assertSameValue(hash_hmac('sha256', $logoutQuery['iat'] . "\n" . $logoutQuery['nonce'] . "\n" . $logoutQuery['return'],
            $logoutSecret), $logoutQuery['signature'], 'identity logout signature');
    }
};

$tests['invalid activation never clears the current session or changes onboarding'] = static function () use ($config, $authenticated): void {
    $secret = str_repeat('c', 32);
    foreach (['tampered', 'expired', 'missing-logout'] as $scenario) {
        $repository = new FakeRepository();
        $signer = $scenario === 'missing-logout' ? null : new IdentityLogoutUrlSigner(
            'https://identity.example/avereo/session/logout', str_repeat('s', 32),
            'https://connect.example/api/v1/auth/callback');
        $portal = new Application($config, $repository, null, $signer, null,
            new IdentityAccountActivationCompletionVerifier($secret));
        $query = ['iat' => (string) (time() - ($scenario === 'expired' ? 600 : 0)),
            'nonce' => str_repeat('n', 32), 'user_id' => '51'];
        $query['signature'] = hash_hmac('sha256', implode("\n", $query), $secret);
        if ($scenario === 'tampered') $query['user_id'] = '52';
        $cleared = false;
        $response = $portal->handle(request('GET', '/api/v1/identity/account-activation-complete', [], [], $query),
            $authenticated, 'csrf-test', static function () use (&$cleared): void { $cleared = true; });
        assertSameValue($scenario === 'missing-logout' ? 503 : 403, $response->status, $scenario . ' refused');
        assertSameValue(false, $cleared, $scenario . ' retains session');
        assertSameValue(null, $repository->completedActivationUserId, $scenario . ' retains onboarding');
    }
};

$tests['account rejection is audited'] = static function () use (
    $application,
    $authenticated,
    $logout,
    $repository,
): void {
    $response = $application->handle(
        request(
            'POST',
            '/api/v1/admin/organizations/7/pending-identities/9/reject',
            [],
            ['x-csrf-token' => 'csrf-test'],
        ),
        $authenticated,
        'csrf-test',
        $logout,
    );
    assertSameValue(200, $response->status, 'rejection status');
    assertSameValue('rejected', $response->payload['data']['status'], 'rejection result');
    assertSameValue(2, $repository->accountAuditCount, 'rejection audit count');
};

$tests['account status validation'] = static function () use ($application, $authenticated, $logout): void {
    $response = $application->handle(
        request(
            'PATCH',
            '/api/v1/admin/organizations/7/users/51/status',
            ['status' => 'deleted'],
            ['x-csrf-token' => 'csrf-test'],
        ),
        $authenticated,
        'csrf-test',
        $logout,
    );
    assertSameValue(422, $response->status, 'account status validation');
};

$tests['account suspension is audited'] = static function () use (
    $application,
    $authenticated,
    $logout,
    $repository,
): void {
    $response = $application->handle(
        request(
            'PATCH',
            '/api/v1/admin/organizations/7/users/51/status',
            ['status' => 'suspended'],
            ['x-csrf-token' => 'csrf-test'],
        ),
        $authenticated,
        'csrf-test',
        $logout,
    );
    assertSameValue(200, $response->status, 'account suspension status');
    assertSameValue('suspended', $response->payload['data']['status'], 'account suspension result');
    assertSameValue(3, $repository->accountAuditCount, 'account suspension audit count');
};

$tests['application access revocation hides and blocks the application'] = static function () use (
    $application,
    $authenticated,
    $logout,
    $repository,
): void {
    $response = $application->handle(
        request(
            'PUT',
            '/api/v1/admin/organizations/7/users/42/applications/coupe',
            ['status' => 'revoked'],
            ['x-csrf-token' => 'csrf-test'],
        ),
        $authenticated,
        'csrf-test',
        $logout,
    );
    assertSameValue(200, $response->status, 'application access update status');
    assertSameValue('revoked', $response->payload['data']['status'], 'application access update result');
    assertSameValue(4, $repository->accountAuditCount, 'application access audit count');

    $catalogResponse = $application->handle(
        request('GET', '/api/v1/catalog'),
        $authenticated,
        'csrf-test',
        $logout,
    );
    assertSameValue(
        false,
        in_array('coupe', array_column($catalogResponse->payload['data'], 'code'), true),
        'revoked application hidden from catalog',
    );
    $launchResponse = $application->handle(
        request('GET', '/api/v1/apps/coupe/launch'),
        $authenticated,
        'csrf-test',
        $logout,
    );
    assertSameValue(403, $launchResponse->status, 'revoked application launch blocked');
    assertSameValue(
        'APPLICATION_ACCESS_DENIED',
        $launchResponse->payload['error']['code'],
        'revoked application launch code',
    );
};

$tests['logout csrf'] = static function () use ($application, $authenticated, $logout, &$logoutCalled): void {
    $response = $application->handle(
        request('POST', '/api/v1/auth/logout', [], ['x-csrf-token' => 'csrf-test']),
        $authenticated,
        'csrf-test',
        $logout,
    );
    assertSameValue(200, $response->status, 'logout status');
    assertSameValue(true, $logoutCalled, 'logout callback');
};

$tests['portal is installable on Android without caching session data'] = static function (): void {
    $public = dirname(__DIR__) . '/public';
    $manifest = json_decode((string) file_get_contents($public . '/manifest.webmanifest'), true, 16, JSON_THROW_ON_ERROR);
    assertSameValue('AVEREO CONNECT', $manifest['name'] ?? null, 'manifest name');
    assertSameValue('standalone', $manifest['display'] ?? null, 'manifest display');
    assertSameValue('/', $manifest['start_url'] ?? null, 'manifest start_url');
    assertSameValue('/', $manifest['scope'] ?? null, 'manifest scope');
    $sizes = [];
    foreach ($manifest['icons'] ?? [] as $icon) {
        $path = $public . $icon['src'];
        $png = (string) file_get_contents($path);
        assertSameValue("\x89PNG\r\n\x1a\n", substr($png, 0, 8), 'PNG signature ' . $icon['src']);
        $size = unpack('Nwidth/Nheight', substr($png, 16, 8));
        assertSameValue($icon['sizes'], $size['width'] . 'x' . $size['height'], 'icon size ' . $icon['src']);
        $sizes[] = $icon['sizes'] . ' ' . ($icon['purpose'] ?? 'any');
    }
    foreach (['192x192 any', '512x512 any', '512x512 maskable'] as $expected) {
        assertSameValue(true, in_array($expected, $sizes, true), 'icon ' . $expected);
    }

    $worker = (string) file_get_contents($public . '/sw.js');
    assertSameValue(true, str_contains($worker, 'requete.mode !== "navigate"'), 'service worker only handles navigations');
    assertSameValue(true, str_contains($worker, 'url.pathname !== "/" && url.pathname !== "/index.html"'), 'service worker only handles the home page');
    assertSameValue(false, str_contains($worker, 'cache.put'), 'service worker never stores network responses');
    assertSameValue(false, str_contains($worker, '/api/'), 'service worker never names the API');

    $portal = (string) file_get_contents($public . '/index.html');
    assertSameValue(true, str_contains($portal, '<link rel="manifest" href="/manifest.webmanifest">'), 'portal links the manifest');
    assertSameValue(true, str_contains($portal, "navigator.serviceWorker.register('/sw.js')"), 'portal registers the service worker');
    $offline = (string) file_get_contents($public . '/hors-ligne.html');
    assertSameValue(true, str_contains($offline, 'Hors ligne'), 'offline page has a text label');
    assertSameValue(false, stripos($offline, 'Drupal') !== false, 'identity engine name absent from the offline page');
    $htaccess = (string) file_get_contents($public . '/.htaccess');
    assertSameValue(true, str_contains($htaccess, 'AddType application/manifest+json .webmanifest'), 'manifest content type');
};

$tests['portal logout is branded and uses the signed bridge'] = static function (): void {
    $portal = file_get_contents(dirname(__DIR__) . '/public/index.html');
    if ($portal === false) {
        throw new RuntimeException('Le portail CONNECT ne peut pas être lu.');
    }

    assertSameValue(
        true,
        str_contains($portal, 'id="logout-dialog"'),
        'AVEREO logout confirmation dialog',
    );
    assertSameValue(
        false,
        stripos($portal, 'Drupal') !== false,
        'identity engine name absent from the portal',
    );
    assertSameValue(
        true,
        str_contains($portal, 'mailto:contact@avereo.fr'),
        'support contact on the CONNECT portal',
    );
    assertSameValue(
        true,
        str_contains($portal, 'function loginUrl(remembered)'),
        'native login navigation helper',
    );
    assertSameValue(
        true,
        str_contains($portal, 'window.location.assign(loginUrl(rememberInput.checked));'),
        'native login navigation',
    );
    assertSameValue(
        false,
        str_contains($portal, 'requestAuthorizeUrl'),
        'login does not depend on a preliminary JSON request',
    );
    assertSameValue(
        true,
        str_contains($portal, 'Applications autorisées : ${applications.map((item) => item.name)'),
        'profile lists authorized applications independently of gateway readiness',
    );
};

$tests['signed identity logout URL'] = static function (): void {
    $secret = str_repeat('s', 32);
    $signer = new IdentityLogoutUrlSigner(
        'https://identity.example/avereo/session/logout',
        $secret,
        'https://connect.example/api/v1/auth/callback',
    );
    $url = $signer->issue(1_780_000_000, str_repeat('a', 32));
    $query = [];
    parse_str((string) parse_url($url, PHP_URL_QUERY), $query);
    assertSameValue('https://connect.example/?logout=1', $query['return'] ?? null, 'logout return');
    $payload = "1780000000\n" . str_repeat('a', 32) . "\nhttps://connect.example/?logout=1";
    assertSameValue(hash_hmac('sha256', $payload, $secret), $query['signature'] ?? null, 'logout signature');
};

$tests['oauth transaction fallback is one-time and bound'] = static function (): void {
    $directory = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'avereo-oauth-' . bin2hex(random_bytes(8));
    $store = new OAuthTransactionStore($directory, 'test-integrity-key');
    $binding = str_repeat('a', 64);
    $store->save('state-test', 'nonce-test', 'verifier-test', $binding);

    $transaction = $store->consume('state-test', $binding);
    assertSameValue('nonce-test', $transaction['nonce'], 'oauth fallback nonce');
    assertSameValue('verifier-test', $transaction['verifier'], 'oauth fallback verifier');

    try {
        $store->consume('state-test', $binding);
        throw new RuntimeException('La transaction OAuth a été rejouée.');
    } catch (ApiException $exception) {
        assertSameValue('OAUTH_TRANSACTION_MISSING', $exception->errorCode, 'oauth replay denied');
    }

    rmdir($directory);
};

$tests['oauth transaction fallback rejects another browser'] = static function (): void {
    $directory = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'avereo-oauth-' . bin2hex(random_bytes(8));
    $store = new OAuthTransactionStore($directory, 'test-integrity-key');
    $store->save(
        'state-bound',
        'nonce-bound',
        'verifier-bound',
        str_repeat('b', 64),
    );

    try {
        $store->consume('state-bound', str_repeat('c', 64));
        throw new RuntimeException('La liaison navigateur OAuth n’a pas été contrôlée.');
    } catch (ApiException $exception) {
        assertSameValue('OAUTH_TRANSACTION_INVALID', $exception->errorCode, 'oauth binding denied');
    }

    rmdir($directory);
};

$tests['private config allows every application launch key'] = static function (): void {
    // Chaque application déclarée dans Config.php doit pouvoir être configurée
    // depuis le fichier privé ; sinon elle reste invisible dans le catalogue.
    $configSource = (string) file_get_contents(dirname(__DIR__) . '/src/Config.php');
    $entrySource = (string) file_get_contents(dirname(__DIR__) . '/public/index.php');
    preg_match_all("/=> self::env\\('APP_LAUNCH_([A-Z_]+)_URL'\\)/", $configSource, $matches);
    assertSameValue(true, count($matches[1]) >= 6, 'launch codes declared in Config');
    foreach ($matches[1] as $code) {
        foreach (["APP_LAUNCH_{$code}_URL", "APP_LAUNCH_{$code}_SECRET"] as $key) {
            assertSameValue(true, str_contains($entrySource, "'{$key}'"), "{$key} allowed in private config");
        }
    }
};

$tests['personal badge: authenticated account isolation, defaults and persistence'] = static function () use ($config, $repository, $authenticated, $anonymous, $logout): void {
    $directory = sys_get_temp_dir() . '/badge-' . bin2hex(random_bytes(8));
    $store = new \Avereo\Connect\Account\Preferences($directory);
    $app = new Application($config, $repository, accountPreferences:$store);
    $route = '/api/v1/me/preferences';
    try {
        assertSameValue(401, $app->handle(request('GET',$route),$anonymous,'fixture',$logout)->status, 'anonymous denied');
        assertSameValue(false, is_dir($directory), 'GET never creates storage');
        $initial = $app->handle(request('GET',$route),$authenticated,'fixture',$logout)->payload['data'];
        assertSameValue('MOI', $initial['accountBadge'], 'default');
        $headers = ['x-csrf-token'=>'fixture', 'x-account-context'=>$initial['accountContext']];
        assertSameValue(403, $app->handle(request('PUT',$route,['accountBadge'=>'JPD']),$authenticated,'fixture',$logout)->status, 'CSRF required');
        assertSameValue(200, $app->handle(request('PUT',$route,['accountBadge'=>'É2A'],$headers),$authenticated,'fixture',$logout)->status, 'own preference saved');
        $other = new \Avereo\Connect\Security\AuthContext(43,time(),'drupal-member');
        $otherInitial=$app->handle(request('GET',$route),$other,'fixture',$logout)->payload['data'];
        assertSameValue('MOI', $otherInitial['accountBadge'], 'other account unchanged');
        assertSameValue(409, $app->handle(request('PUT',$route,['accountBadge'=>'B'],$headers),$other,'fixture',$logout)->status, 'stale account form refused');
        $otherHeaders=['x-csrf-token'=>'fixture', 'x-account-context'=>$otherInitial['accountContext']];
        assertSameValue(200, $app->handle(request('PUT',$route,['accountBadge'=>'B'],$otherHeaders),$other,'fixture',$logout)->status, 'ordinary member can edit own badge');
        $fresh = new Application($config,$repository,accountPreferences:new \Avereo\Connect\Account\Preferences($directory));
        assertSameValue('É2A', $fresh->handle(request('GET',$route),$authenticated,'fixture',$logout)->payload['data']['accountBadge'], 'persisted beyond instance');
        foreach (['', 'ABCD', '<b>', 'A B', '🙂', 42, null, []] as $invalid) {
            assertSameValue(422, $app->handle(request('PUT',$route,['accountBadge'=>$invalid],$headers),$authenticated,'fixture',$logout)->status, 'invalid badge');
        }
        assertSameValue(422, $app->handle(request('PUT',$route,['accountBadge'=>'X','userId'=>43],$headers),$authenticated,'fixture',$logout)->status, 'no target account accepted');
        assertSameValue(['accountBadge'=>'B','professionalProfile'=>''], $store->read(43), 'foreign account still intact');
        $inactive = new \Avereo\Connect\Security\AuthContext(52,time(),'drupal-suspended');
        assertSameValue(403, $app->handle(request('GET',$route),$inactive,'fixture',$logout)->status, 'inactive denied');
        assertSameValue(405, $app->handle(request('DELETE',$route),$authenticated,'fixture',$logout)->status, 'delete denied');
    } finally {
        foreach (glob($directory.'/*') ?: [] as $file) unlink($file);
        if (is_dir($directory)) rmdir($directory);
    }
};

$tests['personal badge: exact entitled CORS origin, no cross-origin mutations or public wildcard'] = static function () use ($repository,$authenticated,$logout): void {
    $config = new Config('test',true,null,'','','TEST',1800,43200,
        oauthRedirectUri:'https://connect-preprod.avereo.fr/api/v1/auth/callback',
        appLaunchEntryUrls:['rapport'=>'https://rapport-preprod.avereo.fr/connect/callback.php', 'coupe'=>'https://coupe-preprod.avereo.fr/connect/callback.php']);
    $directory=sys_get_temp_dir().'/badge-cors-'.bin2hex(random_bytes(8));
    $app=new Application($config,$repository,accountPreferences:new \Avereo\Connect\Account\Preferences($directory));
    $route='/api/v1/me/preferences';
    $response=$app->handle(request('GET',$route,[],['origin'=>'https://rapport-preprod.avereo.fr'],['application'=>'rapport']),$authenticated,'fixture',$logout);
    assertSameValue(200,$response->status,'entitled origin');
    assertSameValue('https://rapport-preprod.avereo.fr',$response->headers['Access-Control-Allow-Origin'],'exact origin');
    assertSameValue('true',$response->headers['Access-Control-Allow-Credentials'],'cookie required');
    foreach ([['https://evil.example','rapport'],['https://rapport-preprod.avereo.fr.evil.example','rapport'],['null','rapport'],['https://rapport-preprod.avereo.fr','coupe'],['https://rapport-preprod.avereo.fr', ['rapport']]] as [$origin,$code]) {
        $response=$app->handle(request('GET',$route,[],['origin'=>$origin],['application'=>$code]),$authenticated,'fixture',$logout);
        assertSameValue(403,$response->status,'origin/code denied');
        assertSameValue([], $response->headers,'no CORS on denial');
    }
    $other=new \Avereo\Connect\Security\AuthContext(43,time(),'drupal-member');
    assertSameValue(403,$app->handle(request('GET',$route,[],['origin'=>'https://rapport-preprod.avereo.fr'],['application'=>'rapport']),$other,'fixture',$logout)->status,'unentitled account denied');
    assertSameValue(403,$app->handle(request('PUT',$route,['accountBadge'=>'X'],['origin'=>'https://rapport-preprod.avereo.fr','x-csrf-token'=>'fixture'],['application'=>'rapport']),$authenticated,'fixture',$logout)->status,'cross-origin PUT denied even with CSRF');
    assertSameValue(false,is_dir($directory),'no storage writes during CORS tests');
};

$tests['professional default: legacy badge compatibility, account binding, isolation and no lost partial update'] = static function () use ($config,$repository,$authenticated,$logout): void {
    $directory=sys_get_temp_dir().'/professional-profile-'.bin2hex(random_bytes(8));
    $store=new \Avereo\Connect\Account\Preferences($directory);
    $app=new Application($config,$repository,accountPreferences:$store);
    $route='/api/v1/me/preferences';
    try {
        $initial=$app->handle(request('GET',$route),$authenticated,'fixture',$logout)->payload['data'];
        assertSameValue(42,$initial['accountId'],'only authenticated account ID is returned');
        assertSameValue('',$initial['professionalProfile'],'no profession inferred from role');
        assertSameValue(false,is_dir($directory),'reading a default does not create a file');
        $headers=['x-csrf-token'=>'fixture','x-account-context'=>$initial['accountContext']];
        $store->save(42,['accountBadge'=>'OLD']);
        file_put_contents($directory.'/42.json','{"accountBadge":"OLD"}');
        assertSameValue(['accountBadge'=>'OLD','professionalProfile'=>''],$store->read(42),'legacy badge-only file stays readable');
        assertSameValue(403,$app->handle(request('PUT',$route,['professionalProfile'=>'architecte']),$authenticated,'fixture',$logout)->status,'profile CSRF required');
        assertSameValue(200,$app->handle(request('PUT',$route,['professionalProfile'=>'architecte'],$headers),$authenticated,'fixture',$logout)->status,'own declared default saved');
        assertSameValue(['accountBadge'=>'OLD','professionalProfile'=>'architecte'],$store->read(42),'profession does not replace badge');
        $store->save(42,['accountBadge'=>'NEW']);
        assertSameValue(['accountBadge'=>'NEW','professionalProfile'=>'architecte'],$store->read(42),'old badge-only client retains profession');
        $other=new \Avereo\Connect\Security\AuthContext(43,time(),'drupal-member');
        $otherInitial=$app->handle(request('GET',$route),$other,'fixture',$logout)->payload['data'];
        assertSameValue(43,$otherInitial['accountId'],'second account is bound independently');
        assertSameValue(409,$app->handle(request('PUT',$route,['professionalProfile'=>'maitre_oeuvre'],$headers),$other,'fixture',$logout)->status,'previous-account form rejected');
        $otherHeaders=['x-csrf-token'=>'fixture','x-account-context'=>$otherInitial['accountContext']];
        assertSameValue(200,$app->handle(request('PUT',$route,['professionalProfile'=>'maitre_oeuvre'],$otherHeaders),$other,'fixture',$logout)->status,'ordinary account can edit its own declared default');
        $before=file_get_contents($directory.'/42.json');
        $beforeProfile=file_get_contents($directory.'/42.professional-profile.json');
        assertSameValue(['accountBadge'=>'NEW'],json_decode($before,true),'previous CONNECT release can still read the badge file');
        foreach ([null,42,[],true,'Architecte','admin','<script>'] as $invalid)
            assertSameValue(422,$app->handle(request('PUT',$route,['professionalProfile'=>$invalid],$headers),$authenticated,'fixture',$logout)->status,'invalid profession refused');
        foreach ([[],['professionalProfile'=>'habitologue','accountBadge'=>'X'],['professionalProfile'=>'habitologue','userId'=>43],['professionalProfile'=>'habitologue','role'=>'owner']] as $invalid)
            assertSameValue(422,$app->handle(request('PUT',$route,$invalid,$headers),$authenticated,'fixture',$logout)->status,'no target ID or access role accepted');
        assertSameValue($before,file_get_contents($directory.'/42.json'),'invalid requests leave all bytes unchanged');
        assertSameValue($beforeProfile,file_get_contents($directory.'/42.professional-profile.json'),'invalid requests leave profile bytes unchanged');
        $fresh=new \Avereo\Connect\Account\Preferences($directory);
        assertSameValue('architecte',$fresh->read(42)['professionalProfile'],'new instance reads persisted first default');
        assertSameValue('maitre_oeuvre',$fresh->read(43)['professionalProfile'],'second persisted default stays isolated');
        $store->save(42,['professionalProfile'=>'']);
        assertSameValue(['accountBadge'=>'NEW','professionalProfile'=>''],$store->read(42),'explicit reset keeps badge');
    } finally {
        foreach (glob($directory.'/*') ?: [] as $file) unlink($file);
        if(is_dir($directory))rmdir($directory);
    }
};

$passed = 0;
foreach ($tests as $name => $test) {
    $test();
    fwrite(STDOUT, "PASS {$name}\n");
    $passed++;
}

fwrite(STDOUT, "Tests réussis : {$passed}/" . count($tests) . "\n");
