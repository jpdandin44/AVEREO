<?php

declare(strict_types=1);

namespace Avereo\Connect;

use Avereo\Connect\Http\ApiException;
use Avereo\Connect\Http\Request;
use Avereo\Connect\Http\Response;
use Avereo\Connect\Identity\AccountActivationNotifier;
use Avereo\Connect\Identity\AccountPasswordResetNotifier;
use Avereo\Connect\Repository\ConnectRepository;
use Avereo\Connect\Repository\PdoConnectRepository;
use Avereo\Connect\Security\AppLaunchTicketIssuer;
use Avereo\Connect\Security\AuthContext;
use Avereo\Connect\Security\CsrfGuard;
use Avereo\Connect\Security\IdentityLogoutUrlSigner;
use Avereo\Connect\Security\IdentityAccountActivationCompletionVerifier;

final class Application
{
    public function __construct(
        private readonly Config $config,
        private readonly ConnectRepository $repository,
        private readonly ?AppLaunchTicketIssuer $appLaunchTickets = null,
        private readonly ?IdentityLogoutUrlSigner $identityLogout = null,
        private readonly ?AccountActivationNotifier $accountActivation = null,
        private readonly ?IdentityAccountActivationCompletionVerifier $activationCompletion = null,
        private readonly ?\Avereo\Connect\Administration\AccountAdministration $accountAdministration = null,
        private readonly ?AccountPasswordResetNotifier $passwordReset = null,
        private readonly ?\Avereo\Connect\Administration\AccountLifecycle $accountLifecycle = null,
        private readonly ?\Avereo\Connect\Developments\AuthorizationBroker $developmentAuthorization = null,
        private readonly ?\Avereo\Connect\Administration\Appearance $appearance = null,
        private readonly ?\Avereo\Connect\Account\Preferences $accountPreferences = null,
        private readonly ?\Avereo\Connect\Administration\ReportTransfers $reportTransfers = null,
        private readonly ?\Avereo\Connect\Administration\ProfileAdministration $profileAdministration = null,
        private readonly ?\Avereo\Connect\Administration\ProfileCatalog $profileCatalog = null,
    ) {
    }

    /** @param callable(): void $logout */
    public function handle(
        Request $request,
        AuthContext $auth,
        string $csrfToken,
        callable $logout,
        ?callable $beginIdentity = null,
        ?callable $completeIdentity = null,
    ): Response {
        try {
            return $this->route($request, $auth, $csrfToken, $logout, $beginIdentity, $completeIdentity);
        } catch (ApiException $exception) {
            if ($request->path === '/api/v1/auth/callback') {
                return Response::redirect(
                    '/?auth_error=' . rawurlencode($exception->errorCode),
                    $request->requestId,
                );
            }
            if (str_starts_with($request->path, '/api/v1/auth/')) {
                error_log(json_encode([
                    'event' => 'api.identity_error',
                    'requestId' => $request->requestId,
                    'path' => $request->path,
                    'status' => $exception->status,
                    'code' => $exception->errorCode,
                ], JSON_UNESCAPED_SLASHES));
            }
            return Response::error(
                $exception->status,
                $exception->errorCode,
                $exception->getMessage(),
                $request->requestId,
                $exception->details,
            );
        } catch (\Throwable $exception) {
            error_log(json_encode([
                'event' => 'api.exception',
                'requestId' => $request->requestId,
                'type' => $exception::class,
            ], JSON_UNESCAPED_SLASHES));

            $details = $this->config->debug ? ['type' => $exception::class] : [];
            return Response::error(500, 'INTERNAL_ERROR', 'Une erreur interne est survenue.', $request->requestId, $details);
        }
    }

    private function urlOrigin(string $url): ?string
    {
        $parts = parse_url($url);
        if (!is_array($parts) || !isset($parts['scheme'], $parts['host']) || isset($parts['user']) || isset($parts['pass'])) return null;
        $scheme = strtolower($parts['scheme']);
        $host = strtolower($parts['host']);
        if ($scheme !== 'https' && !($this->config->environment === 'local' && $scheme === 'http' && in_array($host, ['127.0.0.1', 'localhost', '[::1]'], true))) return null;
        $port = $parts['port'] ?? ($scheme === 'https' ? 443 : 80);
        return $scheme . '://' . $host . (in_array([$scheme, $port], [['https',443], ['http',80]], true) ? '' : ':' . $port);
    }

    /** @param callable(): void $logout */
    private function route(
        Request $request,
        AuthContext $auth,
        string $csrfToken,
        callable $logout,
        ?callable $beginIdentity,
        ?callable $completeIdentity,
    ): Response {
        if ($request->path === '/api/v1/developments/authorize') {
            if ($request->method !== 'POST') throw new ApiException(405, 'METHOD_NOT_ALLOWED', 'Méthode refusée.');
            if ($this->developmentAuthorization === null) throw new ApiException(503, 'DEVELOPMENTS_NOT_CONFIGURED', 'Service privé indisponible.');
            try { return Response::success($this->developmentAuthorization->authorize($request->body), $request->requestId); }
            catch (\Throwable) { throw new ApiException(403, 'DEVELOPMENTS_DENIED', 'Accès refusé.'); }
        }
        if ($request->method === 'GET' && $request->path === '/api/v1/health') {
            $database = $this->repository->databaseStatus();
            return Response::success([
                'status' => $database === 'ok' ? 'ok' : 'degraded',
                'service' => 'avereo-connect-api',
                'database' => $database,
                'time' => gmdate('Y-m-d\TH:i:s\Z'),
            ], $request->requestId);
        }

        [$auth, $accountStatus] = $this->refreshAccountContext($auth);
        if ($request->method === 'GET' && $request->path === '/api/v1/session') {
            $registrationUrl = $this->config->oauthIssuer === ''
                ? null
                : rtrim($this->config->oauthIssuer, '/') . '/user/register';
            $session = [
                'authenticated' => $auth->isAuthenticated(),
                'approved' => $accountStatus === 'active' && $auth->userId !== null,
                'accountStatus' => $accountStatus,
                'remembered' => $auth->remembered,
                'csrfToken' => $csrfToken,
                'registrationUrl' => $registrationUrl,
            ];
            return Response::success($session, $request->requestId);
        }

        if (
            in_array($request->method, ['GET', 'POST'], true)
            && $request->path === '/api/v1/auth/login'
        ) {
            if ($beginIdentity === null) {
                throw new ApiException(503, 'IDENTITY_PROVIDER_NOT_CONFIGURED', 'Le service d’identité AVEREO n’est pas encore configuré.');
            }
            if ($request->method === 'POST') {
                CsrfGuard::assertValid($request, $csrfToken);
            }
            return $beginIdentity($request);
        }

        if ($request->method === 'GET' && $request->path === '/api/v1/auth/callback') {
            if ($completeIdentity === null) {
                throw new ApiException(503, 'IDENTITY_PROVIDER_NOT_CONFIGURED', 'Le service d’identité AVEREO n’est pas encore configuré.');
            }
            return $completeIdentity($request);
        }

        if ($request->method === 'POST' && $request->path === '/api/v1/auth/logout') {
            CsrfGuard::assertValid($request, $csrfToken);
            if ($this->config->isIdentityProviderConfigured() && $this->identityLogout === null) {
                throw new ApiException(
                    503,
                    'IDENTITY_LOGOUT_NOT_CONFIGURED',
                    'La déconnexion AVEREO n’est pas encore configurée.',
                );
            }
            $redirectUrl = $this->identityLogout?->issue() ?? '/?logout=1';
            $logout();
            return Response::success([
                'authenticated' => false,
                'redirectUrl' => $redirectUrl,
            ], $request->requestId);
        }

        if (
            $request->method === 'GET'
            && $request->path === '/api/v1/identity/account-activation-complete'
        ) {
            if ($this->activationCompletion === null) {
                throw new ApiException(
                    503,
                    'ACCOUNT_ACTIVATION_NOT_CONFIGURED',
                    'La confirmation d’activation AVEREO n’est pas configurée.',
                );
            }
            $targetUserId = $this->activationCompletion->verify($request->query);
            if ($this->identityLogout === null) {
                throw new ApiException(
                    503,
                    'IDENTITY_LOGOUT_NOT_CONFIGURED',
                    'Le retour vers la connexion AVEREO n’est pas encore configuré.',
                );
            }
            $redirectUrl = $this->identityLogout->issue();
            $complete = fn()=>$this->repository->completeAccountActivation($targetUserId, $request->requestId);
            if ($this->accountAdministration !== null) $this->accountAdministration->synchronize($targetUserId,$complete);
            elseif (method_exists($this->repository,'isExplicitAccount') && $this->repository->isExplicitAccount($targetUserId)) {
                throw new ApiException(503,'ACCOUNT_ADMIN_NOT_CONFIGURED','La gestion des accès doit être configurée.');
            } else $complete();
            // Activation proves the target account, not the identity already in this browser.
            $logout();
            return Response::redirect($redirectUrl, $request->requestId);
        }

        $this->requireAuthenticated($auth);
        if ($request->method === 'GET' && $request->path === '/api/v1/catalog') {
            return Response::success($this->applicationCatalog($auth), $request->requestId);
        }

        if (
            $request->method === 'GET'
            && preg_match('#^/api/v1/apps/([a-z0-9][a-z0-9_-]{1,63})/launch$#', $request->path, $matches)
        ) {
            if ($auth->userId === null) {
                throw new ApiException(
                    403,
                    'CONNECT_ACCOUNT_NOT_PROVISIONED',
                    'Le compte CONNECT doit etre approuve avant d ouvrir une application.',
                );
            }
            if (!$this->canLaunch($auth->userId, $matches[1])) {
                throw new ApiException(
                    403,
                    'APPLICATION_ACCESS_DENIED',
                    'Le compte CONNECT n est pas habilite pour cette application.',
                );
            }
            if ($this->appLaunchTickets === null) {
                throw new ApiException(
                    503,
                    'APPLICATION_GATE_NOT_CONFIGURED',
                    'Le sas de lancement des applications n est pas configure.',
                );
            }

            $location = $this->appLaunchTickets->issueLocation(
                $matches[1],
                $auth->userId,
                $auth->remembered,
            );
            return Response::redirect($location, $request->requestId);
        }

        if ($request->path === '/api/v1/me/preferences' && $accountStatus !== 'active') {
            throw new ApiException(403, 'ACCOUNT_INACTIVE', 'Compte indisponible.');
        }
        if ($auth->userId === null) {
            throw new ApiException(503, 'CONNECT_ACCOUNT_NOT_PROVISIONED', 'Le compte CONNECT n’est pas encore provisionné.');
        }
        $userId = (int) $auth->userId;

        if ($request->path==='/api/v1/profile-types' || str_starts_with($request->path,'/api/v1/admin/profiles')
            || preg_match('#^/api/v1/admin/organizations/[1-9]\d*/users/[1-9]\d*/(?:profile|technical-report-creation)$#',$request->path)) {
            if ($accountStatus!=='active') throw new ApiException(403,'ACCOUNT_INACTIVE','Compte indisponible.');
            if ($this->profileCatalog===null || $this->profileAdministration===null) throw new ApiException(503,'PROFILES_NOT_CONFIGURED','La gestion des profils n’est pas configurée.');
            if ($request->method==='GET' && $request->path==='/api/v1/profile-types') return Response::success($this->profileCatalog->choices(),$request->requestId);
            if ($request->method==='GET' && $request->path==='/api/v1/admin/profiles') return Response::success($this->profileAdministration->listing($userId),$request->requestId);
            CsrfGuard::assertValid($request,$csrfToken);
            if ($request->header('origin')!==null) {
                $origin=$this->urlOrigin($this->config->oauthRedirectUri);
                if ($origin===null && $this->config->environment==='local') $origin=$this->urlOrigin('http://'.($request->header('host')??''));
                if ($origin===null || $request->header('origin')!==$origin) throw new ApiException(403,'PROFILE_ORIGIN_REFUSED','Origine de modification refusée.');
            }
            if ($request->method==='POST' && $request->path==='/api/v1/admin/profiles') return Response::success($this->profileAdministration->update($userId,null,$request->body,$request->requestId),$request->requestId);
            if ($request->method==='PUT' && preg_match('#^/api/v1/admin/profiles/([a-z][a-z0-9_-]{1,63})$#',$request->path,$matches)) return Response::success($this->profileAdministration->update($userId,$matches[1],$request->body,$request->requestId),$request->requestId);
            if ($request->method==='PUT' && preg_match('#^/api/v1/admin/organizations/([1-9]\d*)/users/([1-9]\d*)/profile$#',$request->path,$matches)) return Response::success($this->profileAdministration->assign($userId,(int)$matches[1],(int)$matches[2],$request->body,$request->requestId),$request->requestId);
            if ($request->method==='PUT' && preg_match('#^/api/v1/admin/organizations/([1-9]\d*)/users/([1-9]\d*)/technical-report-creation$#',$request->path,$matches)) return Response::success($this->profileAdministration->setTechnicalCreation($userId,(int)$matches[1],(int)$matches[2],$request->body,$request->requestId),$request->requestId);
            throw new ApiException(405,'METHOD_NOT_ALLOWED','Méthode refusée.');
        }

        if ($request->path === '/api/v1/me/preferences') {
            if ($this->accountPreferences === null) throw new ApiException(503, 'PREFERENCES_UNAVAILABLE', 'Préférences indisponibles.');
            $context = hash_hmac('sha256', 'account-preferences:' . $userId, $csrfToken);
            $headers = [];
            $origin = $request->header('origin');
            if ($origin !== null) {
                $portalOrigin = $this->urlOrigin($this->config->oauthRedirectUri);
                if ($portalOrigin === null && $this->config->environment === 'local') {
                    $portalOrigin = $this->urlOrigin('http://' . ($request->header('host') ?? ''));
                }
                if ($origin !== $portalOrigin) {
                    $code = $request->query['application'] ?? '';
                    $entry = is_string($code) ? $this->config->appLaunchEntryUrl($code) : '';
                    if ($request->method !== 'GET' || $origin !== $this->urlOrigin($entry)
                        || !is_string($code) || !$this->canLaunch($userId, $code)) {
                        throw new ApiException(403, 'PREFERENCES_ORIGIN_DENIED', 'Origine ou application refusée.');
                    }
                    $headers = ['Access-Control-Allow-Origin' => $origin, 'Access-Control-Allow-Credentials' => 'true', 'Vary' => 'Origin'];
                }
            }
            if ($request->method === 'GET') {
                $response = Response::success($this->accountPreferences->read($userId) + ['accountContext' => $context, 'accountId' => $userId,
                    'accessProfile'=>$this->profileCatalog?->profileFor($userId)], $request->requestId);
                return new Response($response->status, $response->payload, $response->requestId, $headers);
            }
            if ($request->method !== 'PUT') throw new ApiException(405, 'METHOD_NOT_ALLOWED', 'Méthode refusée.');
            CsrfGuard::assertValid($request, $csrfToken);
            if (!hash_equals($context, $request->header('x-account-context') ?? '')) {
                throw new ApiException(409, 'ACCOUNT_CONTEXT_CHANGED', 'Le compte a changé. Rouvrez les préférences avant d’enregistrer.');
            }
            return Response::success($this->accountPreferences->save($userId, $request->body), $request->requestId);
        }

        if ($request->path === '/api/v1/admin/appearance') {
            if ($accountStatus !== 'active' || !$this->appearance?->canEdit($this->repository->listOrganizations($userId))) {
                throw new ApiException(403, 'APPEARANCE_FORBIDDEN', 'Administration du modèle réservée à AVEREO.');
            }
            if ($request->method === 'GET') return Response::success($this->appearance->read(), $request->requestId);
            if ($request->method !== 'PUT') throw new ApiException(405, 'METHOD_NOT_ALLOWED', 'Méthode refusée.');
            CsrfGuard::assertValid($request, $csrfToken);
            return Response::success($this->appearance->save($request->body), $request->requestId);
        }

        if (
            $request->method === 'GET'
            && preg_match('#^/api/v1/admin/organizations/([1-9]\d*)/accounts$#', $request->path, $matches)
        ) {
            $snapshot = $this->repository->getAccountAdministration($userId, (int) $matches[1]);
            $snapshot = $this->accountLifecycle?->describe($userId, $snapshot) ?? $snapshot;
            $snapshot['reportTransferAvailable'] = $this->reportTransfers?->enabledFor($userId, (int)$matches[1], $snapshot['actorRole']) ?? false;
            $snapshot['accountCreationAvailable'] = $this->accountAdministration !== null && $snapshot['actorRole'] !== 'access_manager';
            return Response::success($snapshot, $request->requestId);
        }

        if (preg_match('#^/api/v1/admin/organizations/([1-9]\d*)/users/([1-9]\d*)/report-transfers$#', $request->path, $matches)) {
            if ($this->reportTransfers === null) throw new ApiException(403, 'TRANSFER_FORBIDDEN', 'Transfert indisponible.');
            $organization = (int)$matches[1];
            $source = (int)$matches[2];
            if ($request->method === 'GET') {
                return Response::success($this->reportTransfers->listing($userId, $organization, $source), $request->requestId);
            }
            if ($request->method !== 'POST') throw new ApiException(405, 'METHOD_NOT_ALLOWED', 'Méthode refusée.');
            CsrfGuard::assertValid($request, $csrfToken);
            $this->assertKnownFields($request->body, ['reportId','operationId','recipientId','reason']);
            return Response::success($this->reportTransfers->transfer($userId, $organization, $source, $request->body), $request->requestId);
        }

        if ($request->method === 'POST' && preg_match('#^/api/v1/admin/organizations/([1-9]\d*)/accounts$#',$request->path,$matches)) {
            CsrfGuard::assertValid($request,$csrfToken);
            if ($this->accountAdministration===null) throw new ApiException(503,'ACCOUNT_ADMIN_NOT_CONFIGURED','La création de comptes doit être configurée.');
            return Response::success($this->accountAdministration->create($userId,(int)$matches[1],$request->body,$request->requestId),$request->requestId,201);
        }
        if (in_array($request->method, ['PATCH', 'DELETE'], true)
            && preg_match('#^/api/v1/admin/organizations/([1-9]\d*)/users/([1-9]\d*)/lifecycle$#', $request->path, $matches)) {
            CsrfGuard::assertValid($request, $csrfToken);
            if ($this->accountLifecycle === null) {
                throw new ApiException(503, 'ACCOUNT_LIFECYCLE_NOT_CONFIGURED', 'Le cycle de vie des comptes doit être configuré.');
            }
            $organization = (int) $matches[1];
            $target = (int) $matches[2];
            if ($request->method === 'PATCH') {
                $this->assertKnownFields($request->body, ['archived']);
                if (!is_bool($request->body['archived'] ?? null)) {
                    throw new ApiException(422, 'VALIDATION_ERROR', 'Indiquez si le compte doit être archivé.');
                }
                $result = $this->accountLifecycle->setArchived($userId, $organization, $target, $request->body['archived'], $request->requestId);
            } else {
                $this->assertKnownFields($request->body, ['confirmationEmail', 'keepReports']);
                if (!is_string($request->body['confirmationEmail'] ?? null) || !is_bool($request->body['keepReports'] ?? null)) {
                    throw new ApiException(422, 'VALIDATION_ERROR', 'Confirmez le compte et le choix de conservation des dossiers.');
                }
                $result = $this->accountLifecycle->delete($userId, $organization, $target, $request->body['confirmationEmail'], $request->body['keepReports'], $request->requestId);
            }
            return Response::success($result, $request->requestId);
        }

        if ($request->method === 'PATCH' && preg_match('#^/api/v1/admin/organizations/([1-9]\d*)/users/([1-9]\d*)/access-period$#',$request->path,$matches)) {
            CsrfGuard::assertValid($request,$csrfToken);
            if ($this->accountAdministration===null) throw new ApiException(503,'ACCOUNT_ADMIN_NOT_CONFIGURED','La gestion des périodes doit être configurée.');
            return Response::success($this->accountAdministration->updatePeriod($userId,(int)$matches[1],(int)$matches[2],$request->body,$request->requestId),$request->requestId);
        }

        if (
            $request->method === 'POST'
            && preg_match(
                '#^/api/v1/admin/organizations/([1-9]\d*)/pending-identities/([1-9]\d*)/approve$#',
                $request->path,
                $matches,
            )
        ) {
            CsrfGuard::assertValid($request, $csrfToken);
            $approved = $this->repository->approvePendingIdentity(
                $userId,
                (int) $matches[1],
                (int) $matches[2],
                $this->validateApprovalRole($request->body),
                $request->requestId,
            );
            $approved['activationEmail'] = $this->deliverAccountActivation(
                $userId,
                (int) $matches[1],
                $approved,
                $request->requestId,
            );
            unset($approved['drupalSubject']);
            return Response::success(
                $approved,
                $request->requestId,
            );
        }

        if (
            $request->method === 'POST'
            && preg_match(
                '#^/api/v1/admin/organizations/([1-9]\d*)/pending-identities/([1-9]\d*)/reject$#',
                $request->path,
                $matches,
            )
        ) {
            CsrfGuard::assertValid($request, $csrfToken);
            $this->assertKnownFields($request->body, []);
            return Response::success(
                $this->repository->rejectPendingIdentity(
                    $userId,
                    (int) $matches[1],
                    (int) $matches[2],
                    $request->requestId,
                ),
                $request->requestId,
            );
        }

        if (
            $request->method === 'POST'
            && preg_match(
                '#^/api/v1/admin/organizations/([1-9]\d*)/users/([1-9]\d*)/activation-email$#',
                $request->path,
                $matches,
            )
        ) {
            CsrfGuard::assertValid($request, $csrfToken);
            $this->assertKnownFields($request->body, []);
            $organizationId = (int) $matches[1];
            $target = $this->repository->accountActivationTarget(
                $userId,
                $organizationId,
                (int) $matches[2],
            );
            return Response::success(
                $this->mutateAccount($userId,$organizationId,(int)$matches[2],fn()=>$this->deliverAccountActivation(
                    $userId,
                    $organizationId,
                    $target,
                    $request->requestId,
                )),
                $request->requestId,
            );
        }

        if ($request->method === 'POST'
            && preg_match('#^/api/v1/admin/organizations/([1-9]\d*)/users/([1-9]\d*)/password-reset-email$#', $request->path, $matches)) {
            CsrfGuard::assertValid($request, $csrfToken);
            $this->assertKnownFields($request->body, []);
            $organizationId = (int) $matches[1];
            $target = $this->repository->accountPasswordResetTarget($userId, $organizationId, (int) $matches[2]);
            $outcome = 'failure';
            $delivery = ['status' => 'not_configured', 'expiresInSeconds' => 0, 'supportEmail' => $this->config->supportEmail];
            if ($this->passwordReset !== null) {
                try {
                    $sent = $this->passwordReset->sendPasswordReset((int) $target['id'], (string) $target['drupalSubject'], (string) $target['email'], (string) $target['displayName'], $request->requestId);
                    if (($sent['status'] ?? null) !== 'sent' || !is_int($sent['expiresInSeconds'] ?? null) || $sent['expiresInSeconds'] <= 0) {
                        throw new \RuntimeException('Réponse de réinitialisation invalide.');
                    }
                    $delivery = array_merge($delivery, $sent);
                    $outcome = 'success';
                } catch (\Throwable $exception) {
                    error_log(json_encode(['event' => 'identity.password_reset_email_failed', 'requestId' => $request->requestId, 'targetUserId' => (int) $target['id'], 'type' => $exception::class]));
                    $delivery['status'] = 'failed';
                }
            }
            $this->repository->recordAccountPasswordResetDelivery($userId, $organizationId, (int) $target['id'], $outcome, $request->requestId);
            return Response::success($delivery, $request->requestId);
        }

        if (
            $request->method === 'PATCH'
            && preg_match(
                '#^/api/v1/admin/organizations/([1-9]\d*)/users/([1-9]\d*)/status$#',
                $request->path,
                $matches,
            )
        ) {
            CsrfGuard::assertValid($request, $csrfToken);
            return Response::success(
                $this->mutateAccount($userId,(int)$matches[1],(int)$matches[2],fn()=>$this->repository->updateUserStatus(
                    $userId,
                    (int) $matches[1],
                    (int) $matches[2],
                    $this->validateUserStatus($request->body),
                    $request->requestId,
                )),
                $request->requestId,
            );
        }

        if (
            $request->method === 'PUT'
            && preg_match(
                '#^/api/v1/admin/organizations/([1-9]\d*)/users/([1-9]\d*)/applications/([a-z0-9][a-z0-9_-]{1,63})$#',
                $request->path,
                $matches,
            )
        ) {
            CsrfGuard::assertValid($request, $csrfToken);
            return Response::success(
                $this->mutateAccount($userId,(int)$matches[1],(int)$matches[2],fn()=>$this->repository->updateUserApplicationAccess(
                    $userId,
                    (int) $matches[1],
                    (int) $matches[2],
                    $matches[3],
                    $this->validateUserApplicationAccess($request->body),
                    $request->requestId,
                ),[$matches[3],$this->validateUserApplicationAccess($request->body)]),
                $request->requestId,
            );
        }

        if ($request->method === 'GET' && $request->path === '/api/v1/me') {
            return Response::success($this->repository->findUserProfile($userId), $request->requestId);
        }

        if ($request->method === 'GET' && $request->path === '/api/v1/organizations') {
            return Response::success($this->repository->listOrganizations($userId), $request->requestId);
        }

        if ($request->method === 'GET' && $request->path === '/api/v1/apps') {
            $organizationId = $this->positiveInt($request->query['organization_id'] ?? null, 'organization_id');
            return Response::success(
                $this->repository->listApplications($userId, $organizationId),
                $request->requestId,
            );
        }

        if (
            $request->method === 'GET'
            && preg_match('#^/api/v1/organizations/([1-9]\d*)/entitlements$#', $request->path, $matches)
        ) {
            return Response::success(
                $this->repository->listEntitlements($userId, (int) $matches[1]),
                $request->requestId,
            );
        }

        if (
            $request->method === 'PUT'
            && preg_match('#^/api/v1/organizations/([1-9]\d*)/entitlements/([a-z0-9][a-z0-9_-]{1,63})$#', $request->path, $matches)
        ) {
            CsrfGuard::assertValid($request, $csrfToken);
            [$status, $validFrom, $validTo] = $this->validateEntitlement($request->body);
            return Response::success(
                $this->repository->upsertEntitlement(
                    $userId,
                    (int) $matches[1],
                    $matches[2],
                    $status,
                    $validFrom,
                    $validTo,
                    $request->requestId,
                ),
                $request->requestId,
            );
        }

        throw new ApiException(404, 'NOT_FOUND', 'La route demandée est introuvable.');
    }

    private function canLaunch(int $userId, string $code): bool
    {
        if ($code !== 'rapport-light' || ($this->config->environment === 'local' && !$this->config->lightOrganizationId)) {
            return $this->repository->canLaunchApplication($userId, $code);
        }
        // The private review targets one organization. A grant elsewhere is insufficient.
        return $this->config->lightOrganizationId > 0 && $this->repository instanceof PdoConnectRepository
            && $this->repository->hasApplicationAccess($userId, $code, $this->config->lightOrganizationId);
    }

    /** @return list<array{code: string, name: string, description: string, launchUrl: string, available: bool, status: string}> */
    private function applicationCatalog(AuthContext $auth): array
    {
        if ($auth->userId === null) {
            return [];
        }

        $catalog = [];
        foreach ($this->repository->listCatalog($auth->userId) as $application) {
            $code = (string) ($application['code'] ?? '');
            if (!preg_match('/^[a-z0-9][a-z0-9_-]{1,63}$/', $code)) {
                continue;
            }
            if ($code === 'rapport-light' && !$this->canLaunch($auth->userId, $code)) continue;
            $configured = $this->appLaunchTickets?->isConfigured($code) ?? false;
            $catalog[] = [
                'code' => $code,
                'name' => (string) ($application['name'] ?? $code),
                'description' => (string) ($application['description'] ?? ''),
                'launchUrl' => '/api/v1/apps/' . rawurlencode($code) . '/launch',
                'available' => $configured,
                'status' => $configured ? 'available' : 'configuration_required',
            ];
        }

        return $catalog;
    }

    private function requireAuthenticated(AuthContext $auth): void
    {
        if (!$auth->isAuthenticated()) {
            throw new ApiException(401, 'AUTHENTICATION_REQUIRED', 'Une session CONNECT valide est requise.');
        }
    }

    /**
     * @param array<string, mixed> $target
     * @return array{status: string, expiresInSeconds: int, supportEmail: string}
     */
    private function deliverAccountActivation(
        int $actorUserId,
        int $organizationId,
        array $target,
        string $requestId,
    ): array {
        $targetUserId = (int) ($target['id'] ?? 0);
        if ($this->accountActivation === null) {
            $this->repository->recordAccountActivationDelivery(
                $actorUserId,
                $organizationId,
                $targetUserId,
                'failure',
                $requestId,
            );
            return [
                'status' => 'not_configured',
                'expiresInSeconds' => 86400,
                'supportEmail' => $this->config->supportEmail,
            ];
        }

        try {
            $delivery = $this->accountActivation->send(
                $targetUserId,
                (string) ($target['drupalSubject'] ?? ''),
                (string) ($target['email'] ?? ''),
                (string) ($target['displayName'] ?? ''),
                $requestId,
            );
            $this->repository->recordAccountActivationDelivery(
                $actorUserId,
                $organizationId,
                $targetUserId,
                'success',
                $requestId,
            );
            return [
                'status' => (string) ($delivery['status'] ?? 'sent'),
                'expiresInSeconds' => (int) ($delivery['expiresInSeconds'] ?? 86400),
                'supportEmail' => $this->config->supportEmail,
            ];
        } catch (\Throwable $exception) {
            error_log(json_encode([
                'event' => 'identity.activation_email_failed',
                'requestId' => $requestId,
                'targetUserId' => $targetUserId,
                'type' => $exception::class,
            ], JSON_UNESCAPED_SLASHES));
            $this->repository->recordAccountActivationDelivery(
                $actorUserId,
                $organizationId,
                $targetUserId,
                'failure',
                $requestId,
            );
            return [
                'status' => 'failed',
                'expiresInSeconds' => 86400,
                'supportEmail' => $this->config->supportEmail,
            ];
        }
    }

    /** @return array{AuthContext, ?string} */
    private function refreshAccountContext(AuthContext $auth): array
    {
        if (!$auth->isAuthenticated() || $auth->drupalSubject === null) {
            return [$auth, null];
        }

        $status = $this->repository->findIdentityStatusByDrupalSubject($auth->drupalSubject) ?? 'pending';
        $userId = $status === 'active' || $this->repository instanceof PdoConnectRepository
            ? $this->repository->findUserIdByDrupalSubject($auth->drupalSubject)
            : null;

        if ($userId !== null && $this->repository instanceof PdoConnectRepository
            && $this->repository->isAccountSessionRevoked($userId, $auth->authenticatedAt)) {
            return [AuthContext::anonymous(), null];
        }
        return [
            new AuthContext($status === 'active' ? $userId : null, $auth->authenticatedAt, $auth->drupalSubject, $auth->remembered),
            $status,
        ];
    }

    private function mutateAccount(int $actor,int $organization,int $target,callable $operation,?array $app=null): mixed
    {
        if($this->accountAdministration===null) {
            if (($app[0] ?? null) === 'rapport-light'
                || (method_exists($this->repository,'isExplicitAccount') && $this->repository->isExplicitAccount($target)))
                throw new ApiException(503,'ACCOUNT_ADMIN_NOT_CONFIGURED','La gestion des accès doit être configurée.');
            return $operation();
        }
        return $this->accountAdministration->synchronize($target,$operation,fn()=> $app===null
            ? $this->accountAdministration->authorize($actor,$organization,$target)
            : $this->accountAdministration->authorizeApplication($actor,$organization,$target,$app[0],$app[1]),
            applicationChange: $app !== null, lightChange: ($app[0] ?? null) === 'rapport-light');
    }

    private function positiveInt(mixed $value, string $field): int
    {
        $validated = filter_var($value, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        if ($validated === false) {
            throw new ApiException(422, 'VALIDATION_ERROR', 'Un paramètre est invalide.', ['field' => $field]);
        }
        return (int) $validated;
    }

    /** @param array<string, mixed> $body */
    private function validateApprovalRole(array $body): string
    {
        $this->assertKnownFields($body, ['role']);
        $role = $body['role'] ?? null;
        if (!is_string($role) || !in_array($role, ['owner', 'admin', 'member', 'viewer'], true)) {
            throw new ApiException(
                422,
                'VALIDATION_ERROR',
                'Le role d approbation est invalide.',
                ['field' => 'role'],
            );
        }
        return $role;
    }

    /** @param array<string, mixed> $body */
    private function validateUserStatus(array $body): string
    {
        $this->assertKnownFields($body, ['status']);
        $status = $body['status'] ?? null;
        if (!is_string($status) || !in_array($status, ['active', 'suspended', 'disabled'], true)) {
            throw new ApiException(
                422,
                'VALIDATION_ERROR',
                'Le statut du compte est invalide.',
                ['field' => 'status'],
            );
        }
        return $status;
    }

    /** @param array<string, mixed> $body */
    private function validateUserApplicationAccess(array $body): string
    {
        $this->assertKnownFields($body, ['status']);
        $status = $body['status'] ?? null;
        if (!is_string($status) || !in_array($status, ['active', 'revoked'], true)) {
            throw new ApiException(
                422,
                'VALIDATION_ERROR',
                'Le droit applicatif est invalide.',
                ['field' => 'status'],
            );
        }
        return $status;
    }

    /**
     * @param array<string, mixed> $body
     * @param list<string> $knownFields
     */
    private function assertKnownFields(array $body, array $knownFields): void
    {
        $unknownFields = array_values(array_diff(array_keys($body), $knownFields));
        if ($unknownFields !== []) {
            throw new ApiException(
                422,
                'VALIDATION_ERROR',
                'Le corps contient un champ inconnu.',
                ['field' => (string) $unknownFields[0]],
            );
        }
    }

    /**
     * @param array<string, mixed> $body
     * @return array{string, ?string, ?string}
     */
    private function validateEntitlement(array $body): array
    {
        $unknownFields = array_values(array_diff(array_keys($body), ['status', 'validFrom', 'validTo']));
        if ($unknownFields !== []) {
            throw new ApiException(
                422,
                'VALIDATION_ERROR',
                'Le corps contient un champ inconnu.',
                ['field' => (string) $unknownFields[0]],
            );
        }

        $status = $body['status'] ?? null;
        if (!is_string($status) || !in_array($status, ['active', 'suspended', 'revoked'], true)) {
            throw new ApiException(422, 'VALIDATION_ERROR', 'Le statut d’habilitation est invalide.', ['field' => 'status']);
        }

        $validFrom = $this->normalizeDate($body['validFrom'] ?? null, 'validFrom');
        $validTo = $this->normalizeDate($body['validTo'] ?? null, 'validTo');
        if ($validFrom !== null && $validTo !== null && $validTo <= $validFrom) {
            throw new ApiException(422, 'VALIDATION_ERROR', 'validTo doit être postérieur à validFrom.', ['field' => 'validTo']);
        }

        return [$status, $validFrom, $validTo];
    }

    private function normalizeDate(mixed $value, string $field): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }
        if (!is_string($value) || strlen($value) > 40) {
            throw new ApiException(422, 'VALIDATION_ERROR', 'La date est invalide.', ['field' => $field]);
        }
        $date = \DateTimeImmutable::createFromFormat(DATE_RFC3339_EXTENDED, $value)
            ?: \DateTimeImmutable::createFromFormat(DATE_RFC3339, $value);
        if (!$date instanceof \DateTimeImmutable) {
            throw new ApiException(422, 'VALIDATION_ERROR', 'La date est invalide.', ['field' => $field]);
        }

        return $date->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d H:i:s.u');
    }
}
