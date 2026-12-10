<?php
declare(strict_types=1);

namespace Sigma\Middleware;

use Sigma\Core\ForbiddenException;
use Sigma\Core\Request;

/**
 * Control de acceso basado en roles (RBAC) y ámbito por sede.
 */
final class RoleMiddleware
{
    public static function allow(array $perfiles): callable
    {
        return function (Request $req, array $ctx) use ($perfiles): array {
            $user = $ctx['user'] ?? null;
            if (!$user || !in_array($user['perfil'], $perfiles, true)) {
                throw new ForbiddenException('Tu perfil no tiene permiso para realizar esta operación.');
            }
            return $ctx;
        };
    }

    public static function userInScope(array $user, string $sede): bool
    {
        return in_array($user['ambito'], ['Ambas sedes', 'Institucional'], true) || $user['ambito'] === $sede;
    }

    public static function assertScope(array $user, string $sede): void
    {
        if (!self::userInScope($user, $sede)) {
            throw new ForbiddenException("Tu ámbito institucional no autoriza operaciones en la sede {$sede}.");
        }
    }
}
