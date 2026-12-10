<?php
declare(strict_types=1);

namespace Sigma\Core;

/**
 * Emisor estandarizado de respuestas JSON o archivos seguros.
 */
final class Response
{
    public static function json(array $payload, int $status = 200): never
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store, no-cache, must-revalidate');
        echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    public static function error(string $message, int $status = 400, array $details = []): never
    {
        $body = ['err' => $message];
        if ($details !== []) {
            $body['details'] = $details;
        }
        self::json($body, $status);
    }

    public static function file(string $path, string $mime, string $downloadName = ''): never
    {
        if (!is_file($path) || !is_readable($path)) {
            self::error('Archivo no encontrado.', 404);
        }
        http_response_code(200);
        header('Content-Type: ' . $mime);
        header('Content-Length: ' . filesize($path));
        header('Cache-Control: private, max-age=300');
        if ($downloadName !== '') {
            $safe = preg_replace('/[^A-Za-z0-9._-]/', '_', $downloadName);
            header('Content-Disposition: inline; filename="' . $safe . '"');
        }
        readfile($path);
        exit;
    }
}
