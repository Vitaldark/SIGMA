<?php
declare(strict_types=1);

namespace Sigma\Core;

/**
 * Manejo de sesiones PHP endurecidas y tokens CSRF por sesión.
 */
final class Session
{
    public static function start(): void
    {
        if (session_status() === PHP_SESSION_ACTIVE) {
            return;
        }

        $secureCfg = strtolower(Config::get('SESSION_SECURE', 'auto'));
        $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
        $secure = $secureCfg === 'auto' ? $isHttps : in_array($secureCfg, ['1', 'true', 'yes'], true);

        session_name(Config::get('SESSION_NAME', 'sigma_sid'));
        session_set_cookie_params([
            'lifetime' => Config::getInt('SESSION_LIFETIME', 28800),
            'path'     => '/',
            'httponly' => true,
            'samesite' => 'Lax',
            'secure'   => $secure,
        ]);
        session_start();

        if (empty($_SESSION['csrf_token'])) {
            $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        }
    }

    public static function userId(): ?int
    {
        self::start();
        return isset($_SESSION['uid']) ? (int) $_SESSION['uid'] : null;
    }

    public static function loginUser(int $userId): void
    {
        self::start();
        session_regenerate_id(true);
        $_SESSION['uid'] = $userId;
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }

    public static function csrfToken(): string
    {
        self::start();
        return (string) $_SESSION['csrf_token'];
    }

    public static function verifyCsrf(string $token): bool
    {
        self::start();
        $expected = (string) ($_SESSION['csrf_token'] ?? '');
        return $expected !== '' && $token !== '' && hash_equals($expected, $token);
    }

    public static function destroy(): void
    {
        self::start();
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $p = session_get_cookie_params();
            setcookie(session_name(), '', time() - 42000, $p['path'], $p['domain'], $p['secure'], $p['httponly']);
        }
        session_destroy();
    }
}
