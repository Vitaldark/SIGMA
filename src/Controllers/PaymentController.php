<?php
declare(strict_types=1);

namespace Sigma\Controllers;

use Sigma\Core\Request;
use Sigma\Core\Response;
use Sigma\Services\DashboardService;
use Sigma\Services\PaymentService;

final class PaymentController
{
    public function __construct(
        private readonly PaymentService $payments = new PaymentService(),
        private readonly DashboardService $dashboard = new DashboardService()
    ) {
    }

    public function verifyOrObserve(Request $req, array $ctx): array
    {
        $b = $req->body();
        $code = (string) ($ctx['params']['code'] ?? $b['code'] ?? '');
        $paymentId = isset($b['paymentId']) ? (int) $b['paymentId'] : null;
        $this->payments->verifyOrObserve(
            $ctx['user'],
            $code,
            (string) ($b['st'] ?? ''),
            (string) ($b['obs'] ?? ''),
            $paymentId,
            $req->ip
        );
        return ['state' => $this->dashboard->buildState($ctx['user'], (string) ($b['cycle'] ?? ''))];
    }

    public function addPayment(Request $req, array $ctx): array
    {
        $code = (string) ($ctx['params']['code'] ?? '');
        $b = $req->body();
        $e = $this->payments->addPayment($ctx['user'], $code, $b, $req->ip);
        return [
            'e'     => $e,
            'state' => $this->dashboard->buildState($ctx['user'], $e['cycle']),
        ];
    }

    public function uploadReceipt(Request $req, array $ctx): array
    {
        $paymentId = (int) ($ctx['params']['id'] ?? 0);
        $op = $req->input('op');
        $file = $req->file('receipt');
        $saved = $this->payments->uploadReceipt($ctx['user'], $paymentId, $file, is_string($op) ? $op : null, $req->ip);
        return [
            'filename' => $saved,
            'state'    => $this->dashboard->buildState($ctx['user'], (string) ($req->input('cycle') ?? '')),
        ];
    }

    public function downloadReceipt(Request $req, array $ctx): never
    {
        $paymentId = (int) ($ctx['params']['id'] ?? 0);
        $info = $this->payments->resolveReceiptPath($ctx['user'], $paymentId);
        Response::file($info['path'], $info['mime'], $info['name']);
    }
}
