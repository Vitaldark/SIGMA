<?php
declare(strict_types=1);

namespace Sigma\Core;

/**
 * Representa la petición HTTP entrante (JSON, multipart, query, headers, IP).
 */
final class Request
{
    private array $jsonBody;

    public function __construct(
        public readonly string $method,
        public readonly string $route,
        public readonly array $query,
        public readonly array $headers,
        public readonly array $files,
        public readonly string $ip,
        ?array $parsedJson = null
    ) {
        $this->jsonBody = $parsedJson ?? $this->parseBody();
    }

    public static function capture(): self
    {
        $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
        $route = trim((string) ($_GET['route'] ?? ''), '/');
        if ($route === '' && isset($_SERVER['PATH_INFO'])) {
            $route = trim((string) $_SERVER['PATH_INFO'], '/');
        }

        $headers = [];
        foreach ($_SERVER as $k => $v) {
            if (str_starts_with($k, 'HTTP_')) {
                $name = str_replace('_', '-', strtolower(substr($k, 5)));
                $headers[$name] = (string) $v;
            }
        }

        $ip = trim(explode(',', (string) ($_SERVER['HTTP_X_FORWARDED_FOR'] ?? $_SERVER['REMOTE_ADDR'] ?? '127.0.0.1'))[0]);

        return new self($method, $route, $_GET, $headers, $_FILES, $ip);
    }

    private function parseBody(): array
    {
        $contentType = strtolower($_SERVER['CONTENT_TYPE'] ?? '');
        if (str_contains($contentType, 'multipart/form-data')) {
            return $_POST;
        }
        $raw = file_get_contents('php://input');
        if ($raw === false || $raw === '') {
            return [];
        }
        $decoded = json_decode($raw, true);
        return is_array($decoded) ? $decoded : [];
    }

    public function body(): array
    {
        return $this->jsonBody;
    }

    public function input(string $key, mixed $default = null): mixed
    {
        return $this->jsonBody[$key] ?? $this->query[$key] ?? $default;
    }

    public function header(string $name, string $default = ''): string
    {
        return $this->headers[strtolower($name)] ?? $default;
    }

    public function file(string $key): ?array
    {
        return isset($this->files[$key]) && is_array($this->files[$key]) ? $this->files[$key] : null;
    }
}
