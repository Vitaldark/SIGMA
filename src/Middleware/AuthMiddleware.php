<?php
declare(strict_types=1);

namespace Sigma\Middleware;

use Sigma\Core\AuthException;
use Sigma\Core\ForbiddenException;
use Sigma\Core\Request;
use Sigma\Core\Session;
use Sigma\Repositories\UserRepository;

/**
 * Verifica que exista una sesión activa y que el usuario no esté suspendido.
 */
final class AuthMiddleware
{
    public static function requireAuth(): callable
    {
        return function (Request $req, array $ctx): array {
            $uid = Session::userId();
            if ($uid === null) {
                throw new AuthException('Tu sesión expiró. Vuelve a iniciar sesión.');
            }
            $repo = new UserRepository();
            $user = $repo->findById($uid);
            if ($user === null) {
                Session::destroy();
                throw new AuthException('Tu sesión no es válida. Inicia sesión nuevamente.');
            }
            if (!(bool) $user['activo']) {
                Session::destroy();
                throw new ForbiddenException('Tu acceso está suspendido. Contacta al administrador.');
            }
            $ctx['user'] = $user;
            return $ctx;
        };
    }
}
