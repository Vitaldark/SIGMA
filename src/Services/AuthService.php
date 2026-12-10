<?php
declare(strict_types=1);

namespace Sigma\Services;

use Sigma\Core\AuthException;
use Sigma\Core\Config;
use Sigma\Core\ForbiddenException;
use Sigma\Core\Session;
use Sigma\Core\TooManyRequestsException;
use Sigma\Core\ValidationException;
use Sigma\Repositories\AuditRepository;
use Sigma\Repositories\UserRepository;

final class AuthService
{
    public function __construct(
        private readonly UserRepository $users = new UserRepository(),
        private readonly AuditRepository $audit = new AuditRepository()
    ) {
    }

    public function login(string $email, string $pass, string $ip): array
    {
        $email = strtolower(trim($email));
        if ($email === '' || $pass === '') {
            throw new ValidationException('Ingresa tu correo institucional y contraseña.');
        }

        $maxAttempts = Config::getInt('LOGIN_MAX_ATTEMPTS', 5);
        $lockMinutes = Config::getInt('LOGIN_LOCKOUT_MINUTES', 15);
        $attempt = $this->users->getLoginAttempt($email, $ip);
        if ($attempt && !empty($attempt['bloqueado_hasta']) && strtotime($attempt['bloqueado_hasta']) > time()) {
            $mins = max(1, (int) ceil((strtotime($attempt['bloqueado_hasta']) - time()) / 60));
            throw new TooManyRequestsException("Demasiados intentos fallidos. Espera {$mins} min e intenta nuevamente.");
        }

        $user = $this->users->findByEmail($email);
        $valid = false;
        if ($user) {
            if ($user['pass_hash'] !== '') {
                $valid = password_verify($pass, $user['pass_hash']);
            } elseif ($pass === Config::get('DEMO_DEFAULT_PASS', 'Sigma2026')) {
                // Primer acceso tras importar SQL demo directamente desde phpMyAdmin: convierte a bcrypt real
                $hash = password_hash($pass, PASSWORD_DEFAULT);
                $this->users->updatePassword((int) $user['id'], $hash, false);
                $valid = true;
            }
        }

        if (!$valid) {
            $this->users->recordFailedAttempt($email, $ip, $maxAttempts, $lockMinutes);
            usleep(250000);
            throw new AuthException('Usuario o contraseña incorrectos.');
        }

        if (!(bool) $user['activo']) {
            throw new ForbiddenException('Tu acceso está suspendido. Contacta al administrador.');
        }

        $this->users->clearLoginAttempts($email, $ip);
        $this->users->touchLastLogin((int) $user['id']);
        Session::loginUser((int) $user['id']);
        $user['ultimo_acceso'] = date('Y-m-d H:i:s');

        $this->audit->log(
            (int) $user['id'],
            'Inicio de sesión',
            'usuario',
            (string) $user['id'],
            $user['nombre'],
            $user['email'] . ' · ' . $user['perfil'],
            $user['ambito'],
            $user['nombre'],
            'Acceso autorizado',
            'ok',
            $ip
        );

        return UserRepository::toPublic($user);
    }

    public function logout(?array $user, string $ip): void
    {
        if ($user) {
            $this->audit->log(
                (int) $user['id'],
                'Cierre de sesión',
                'usuario',
                (string) $user['id'],
                $user['nombre'],
                $user['email'],
                $user['ambito'],
                $user['nombre'],
                'Sesión finalizada',
                'ok',
                $ip
            );
        }
        Session::destroy();
    }

    public function changePassword(array $user, string $currentPass, string $newPass, string $ip): void
    {
        if (!password_verify($currentPass, $user['pass_hash'])) {
            throw new ValidationException('La contraseña actual no es correcta.');
        }
        if (mb_strlen($newPass) < 8) {
            throw new ValidationException('La nueva contraseña debe tener al menos 8 caracteres.');
        }
        if ($newPass === $currentPass) {
            throw new ValidationException('La nueva contraseña debe ser diferente a la actual.');
        }

        $hash = password_hash($newPass, PASSWORD_DEFAULT);
        $this->users->updatePassword((int) $user['id'], $hash, false);
        $this->audit->log(
            (int) $user['id'],
            'Cambio de contraseña',
            'usuario',
            (string) $user['id'],
            $user['nombre'],
            'Actualización propia de credenciales',
            $user['ambito'],
            $user['nombre'],
            'Actualizada',
            'ok',
            $ip
        );
    }
}
