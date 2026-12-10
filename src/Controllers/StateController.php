<?php
declare(strict_types=1);

namespace Sigma\Controllers;

use Sigma\Core\Config;
use Sigma\Core\Request;
use Sigma\Core\Session;
use Sigma\Repositories\UserRepository;
use Sigma\Services\DashboardService;

final class StateController
{
    public function __construct(
        private readonly DashboardService $dashboard = new DashboardService(),
        private readonly UserRepository $users = new UserRepository()
    ) {
    }

    public function getState(Request $req, array $ctx): array
    {
        Session::start();
        $uid = Session::userId();
        $cycle = (string) ($req->query['cycle'] ?? '');

        if ($uid === null) {
            return [
                'anon'      => true,
                'csrfToken' => Session::csrfToken(),
                'demo'      => Config::get('APP_ENV', 'production') !== 'production',
            ];
        }

        $user = $this->users->findById($uid);
        if (!$user || !(bool) $user['activo']) {
            Session::destroy();
            Session::start();
            return [
                'anon'      => true,
                'csrfToken' => Session::csrfToken(),
                'demo'      => Config::get('APP_ENV', 'production') !== 'production',
            ];
        }

        return [
            'user'      => UserRepository::toPublic($user),
            'csrfToken' => Session::csrfToken(),
            'state'     => $this->dashboard->buildState($user, $cycle),
        ];
    }

    public function getVersion(Request $req, array $ctx): array
    {
        return ['version' => $this->dashboard->version()];
    }
}
