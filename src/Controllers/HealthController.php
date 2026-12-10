<?php
declare(strict_types=1);

namespace Sigma\Controllers;

use Sigma\Core\Config;
use Sigma\Core\Database;
use Sigma\Core\Request;

final class HealthController
{
    public function check(Request $req, array $ctx): array
    {
        $dbOk = false;
        $version = null;
        try {
            $pdo = Database::connection();
            $version = (int) $pdo->query("SELECT valor FROM ajustes WHERE clave = 'version'")->fetchColumn();
            $dbOk = true;
        } catch (\Throwable $e) {
            $dbOk = false;
        }

        return [
            'status'    => $dbOk ? 'ok' : 'degraded',
            'app'       => Config::get('APP_NAME', 'SIGMA-FP'),
            'env'       => Config::get('APP_ENV', 'production'),
            'database'  => $dbOk ? 'connected' : 'unavailable',
            'version'   => $version,
            'timestamp' => date('c'),
        ];
    }
}
