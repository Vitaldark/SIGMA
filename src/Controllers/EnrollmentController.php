<?php
declare(strict_types=1);

namespace Sigma\Controllers;

use Sigma\Core\Request;
use Sigma\Services\DashboardService;
use Sigma\Services\EnrollmentService;

final class EnrollmentController
{
    public function __construct(
        private readonly EnrollmentService $enrollments = new EnrollmentService(),
        private readonly DashboardService $dashboard = new DashboardService()
    ) {
    }

    public function lookupDni(Request $req, array $ctx): array
    {
        $dni = (string) ($ctx['params']['dni'] ?? '');
        $cycle = (string) ($req->query['cycle'] ?? '');
        return $this->enrollments->lookupByDni($dni, $cycle);
    }

    public function updateStudent(Request $req, array $ctx): array
    {
        $dni = (string) ($ctx['params']['dni'] ?? '');
        $b = $req->body();
        $this->enrollments->updateStudent($ctx['user'], $dni, $b, $req->ip);
        return ['state' => $this->dashboard->buildState($ctx['user'], (string) ($b['cycle'] ?? ''))];
    }

    public function detail(Request $req, array $ctx): array
    {
        $code = (string) ($ctx['params']['code'] ?? '');
        return ['enrollment' => $this->enrollments->getDetail($ctx['user'], $code)];
    }

    public function register(Request $req, array $ctx): array
    {
        $d = $req->body();
        $e = $this->enrollments->register($ctx['user'], $d, $req->ip);
        return [
            'e'     => $e,
            'state' => $this->dashboard->buildState($ctx['user'], (string) ($d['cycle'] ?? '')),
        ];
    }

    public function transferGroup(Request $req, array $ctx): array
    {
        $code = (string) ($ctx['params']['code'] ?? '');
        $b = $req->body();
        $e = $this->enrollments->transferGroup($ctx['user'], $code, (string) ($b['group'] ?? ''), $req->ip);
        return [
            'e'     => $e,
            'state' => $this->dashboard->buildState($ctx['user'], $e['cycle']),
        ];
    }

    public function cancel(Request $req, array $ctx): array
    {
        $code = (string) ($ctx['params']['code'] ?? '');
        $b = $req->body();
        $e = $this->enrollments->cancel($ctx['user'], $code, (string) ($b['reason'] ?? ''), $req->ip);
        return [
            'e'     => $e,
            'state' => $this->dashboard->buildState($ctx['user'], $e['cycle']),
        ];
    }
}
