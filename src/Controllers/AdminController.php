<?php
declare(strict_types=1);

namespace Sigma\Controllers;

use Sigma\Core\Request;
use Sigma\Services\AdminService;
use Sigma\Services\DashboardService;

final class AdminController
{
    public function __construct(
        private readonly AdminService $admin = new AdminService(),
        private readonly DashboardService $dashboard = new DashboardService()
    ) {
    }

    public function saveUser(Request $req, array $ctx): array
    {
        $id = isset($ctx['params']['id']) ? (int) $ctx['params']['id'] : null;
        $b = $req->body();
        $saved = $this->admin->saveUser($ctx['user'], $b, $id, $req->ip);
        return [
            'user'  => $saved,
            'state' => $this->dashboard->buildState($ctx['user'], (string) ($b['cycle'] ?? '')),
        ];
    }

    public function resetPassword(Request $req, array $ctx): array
    {
        $id = (int) ($ctx['params']['id'] ?? 0);
        $b = $req->body();
        $this->admin->resetUserPassword($ctx['user'], $id, (string) ($b['password'] ?? ''), $req->ip);
        return ['ok' => true, 'state' => $this->dashboard->buildState($ctx['user'])];
    }

    public function addCatalog(Request $req, array $ctx): array
    {
        $type = (string) ($ctx['params']['type'] ?? '');
        $b = $req->body();
        $this->admin->addCatalog($ctx['user'], $type, $b, $req->ip);
        return ['state' => $this->dashboard->buildState($ctx['user'])];
    }

    public function removeCatalog(Request $req, array $ctx): array
    {
        $type = (string) ($ctx['params']['type'] ?? '');
        $b = $req->body();
        $val = (string) ($b['value'] ?? $req->query['value'] ?? '');
        $this->admin->removeCatalog($ctx['user'], $type, $val, $req->ip);
        return ['state' => $this->dashboard->buildState($ctx['user'])];
    }

    public function toggleCiclo(Request $req, array $ctx): array
    {
        $codigo = (string) ($ctx['params']['codigo'] ?? '');
        $b = $req->body();
        $this->admin->toggleCicloStatus($ctx['user'], $codigo, (string) ($b['estado'] ?? ''), $req->ip);
        return ['state' => $this->dashboard->buildState($ctx['user'])];
    }

    public function createBackup(Request $req, array $ctx): array
    {
        $res = $this->admin->createBackup($ctx['user'], $req->ip);
        $res['state'] = $this->dashboard->buildState($ctx['user']);
        return $res;
    }

    public function resetDemo(Request $req, array $ctx): array
    {
        $this->admin->resetDemoData($ctx['user'], $req->ip);
        return ['ok' => true];
    }
}
