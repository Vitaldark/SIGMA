<?php
declare(strict_types=1);

namespace Sigma\Controllers;

use Sigma\Core\Request;
use Sigma\Services\DashboardService;
use Sigma\Services\GroupService;

final class GroupController
{
    public function __construct(
        private readonly GroupService $groups = new GroupService(),
        private readonly DashboardService $dashboard = new DashboardService()
    ) {
    }

    public function create(Request $req, array $ctx): array
    {
        $b = $req->body();
        $g = $this->groups->create($ctx['user'], $b, $req->ip);
        return [
            'group' => $g,
            'state' => $this->dashboard->buildState($ctx['user'], (string) ($b['ciclo'] ?? '')),
        ];
    }

    public function updateCapacity(Request $req, array $ctx): array
    {
        $id = (string) ($ctx['params']['id'] ?? '');
        $b = $req->body();
        $this->groups->updateCapacity($ctx['user'], $id, (int) ($b['cap'] ?? 0), $req->ip);
        return ['state' => $this->dashboard->buildState($ctx['user'], (string) ($b['ciclo'] ?? ''))];
    }
}
