<?php
declare(strict_types=1);

namespace Sigma\Middleware;

use Sigma\Core\AppException;
use Sigma\Core\Request;
use Sigma\Core\Session;

/**
 * Protección CSRF criptográfica por sesión para peticiones que modifican estado.
 */
final class CsrfMiddleware
{
    public static function verify(): callable
    {
        return function (Request $req, array $ctx): array {
            if (in_array($req->method, ['GET', 'HEAD', 'OPTIONS'], true)) {
                return $ctx;
            }
            if ($req->header('X-Requested-With') !== 'sigma') {
                throw new AppException('Cabecera de solicitud no válida.', 403);
            }
            $token = $req->header('X-CSRF-Token');
            if (!Session::verifyCsrf($token)) {
                throw new AppException('Token de seguridad expirado. Recarga la página e intenta nuevamente.', 419);
            }
            return $ctx;
        };
    }
}
