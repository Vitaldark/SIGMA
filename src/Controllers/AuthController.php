<?php
declare(strict_types=1);

namespace Sigma\Controllers;

use Sigma\Core\Request;
use Sigma\Core\Session;
use Sigma\Services\AuthService;
use Sigma\Services\DashboardService;

final class AuthController
{
    public function __construct(
        private readonly AuthService $auth = new AuthService(),
        private readonly DashboardService $dashboard = new DashboardService()
    ) {
    }

    public function login(Request $req, array $ctx): array
    {
        $b = $req->body();
        $user = $this->auth->login((string) ($b['email'] ?? ''), (string) ($b['pass'] ?? ''), $req->ip);
        $rawUser = ['perfil' => $user['perfil'], 'ambito' => $user['scope']];
        return [
            'user'      => $user,
            'csrfToken' => Session::csrfToken(),
            'state'     => $this->dashboard->buildState($rawUser, (string) ($b['cycle'] ?? '')),
        ];
    }

    public function logout(Request $req, array $ctx): array
    {
        $this->auth->logout($ctx['user'] ?? null, $req->ip);
        Session::start();
        return ['ok' => true, 'csrfToken' => Session::csrfToken()];
    }

    public function changePassword(Request $req, array $ctx): array
    {
        $b = $req->body();
        $this->auth->changePassword(
            $ctx['user'],
            (string) ($b['currentPassword'] ?? ''),
            (string) ($b['newPassword'] ?? ''),
            $req->ip
        );
        return ['ok' => true];
    }
}
