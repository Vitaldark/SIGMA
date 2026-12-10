<?php
declare(strict_types=1);

namespace Sigma\Core;

/**
 * Carga y expone variables de configuración desde .env sin exponer secretos en código.
 */
final class Config
{
    private static array $values = [];
    private static string $basePath = '';

    public static function load(string $basePath): void
    {
        self::$basePath = rtrim($basePath, '/\\');
        $envFile = self::$basePath . '/.env';

        if (is_file($envFile) && is_readable($envFile)) {
            $lines = file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
            if ($lines !== false) {
                foreach ($lines as $line) {
                    $line = trim($line);
                    if ($line === '' || str_starts_with($line, '#')) {
                        continue;
                    }
                    $pos = strpos($line, '=');
                    if ($pos === false) {
                        continue;
                    }
                    $key = trim(substr($line, 0, $pos));
                    $val = trim(substr($line, $pos + 1));
                    if (
                        (str_starts_with($val, '"') && str_ends_with($val, '"')) ||
                        (str_starts_with($val, "'") && str_ends_with($val, "'"))
                    ) {
                        $val = substr($val, 1, -1);
                    }
                    self::$values[$key] = $val;
                    if (getenv($key) === false) {
                        putenv("$key=$val");
                    }
                }
            }
        }

        date_default_timezone_set(self::get('APP_TIMEZONE', 'America/Lima'));
    }

    public static function get(string $key, string $default = ''): string
    {
        if (array_key_exists($key, self::$values)) {
            return self::$values[$key];
        }
        $env = getenv($key);
        return $env !== false ? (string) $env : $default;
    }

    public static function getInt(string $key, int $default = 0): int
    {
        $val = self::get($key, '');
        return $val === '' ? $default : (int) $val;
    }

    public static function getBool(string $key, bool $default = false): bool
    {
        $val = strtolower(self::get($key, ''));
        if ($val === '') {
            return $default;
        }
        return in_array($val, ['1', 'true', 'yes', 'on'], true);
    }

    public static function basePath(string $sub = ''): string
    {
        return $sub === '' ? self::$basePath : self::$basePath . '/' . ltrim($sub, '/\\');
    }
}
