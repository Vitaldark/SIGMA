<?php
declare(strict_types=1);

/**
 * Autoloader PSR-4 nativo para SIGMA-FP (no requiere Composer en producción).
 */
spl_autoload_register(function (string $class): void {
    $prefix = 'Sigma\\';
    if (strncmp($class, $prefix, strlen($prefix)) !== 0) {
        return;
    }
    $relative = substr($class, strlen($prefix));
    $file = __DIR__ . '/' . str_replace('\\', '/', $relative) . '.php';
    if (is_file($file)) {
        require $file;
    }
});

// Respaldo si el hosting PHP no tiene habilitada la extensión mbstring
if (!function_exists('mb_strlen')) {
    function mb_strlen(string $s): int {
        return (int) preg_match_all('/./us', $s);
    }
    function mb_substr(string $s, int $start, ?int $length = null): string {
        $chars = preg_split('//u', $s, -1, PREG_SPLIT_NO_EMPTY);
        return $chars ? implode('', array_slice($chars, $start, $length)) : '';
    }
}
