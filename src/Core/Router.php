<?php
declare(strict_types=1);

namespace Sigma\Core;

/**
 * Enrutador RESTful con soporte para parámetros de ruta y middlewares.
 */
final class Router
{
    private array $routes = [];

    public function add(string $method, string $pattern, callable $handler, array $middlewares = []): void
    {
        $regex = preg_replace('/\{([a-zA-Z_][a-zA-Z0-9_]*)\}/', '(?P<$1>[^/]+)', trim($pattern, '/'));
        $this->routes[] = [
            'method'      => strtoupper($method),
            'regex'       => '#^' . $regex . '$#',
            'handler'     => $handler,
            'middlewares' => $middlewares,
        ];
    }

    public function get(string $pattern, callable $handler, array $mw = []): void { $this->add('GET', $pattern, $handler, $mw); }
    public function post(string $pattern, callable $handler, array $mw = []): void { $this->add('POST', $pattern, $handler, $mw); }
    public function put(string $pattern, callable $handler, array $mw = []): void { $this->add('PUT', $pattern, $handler, $mw); }
    public function patch(string $pattern, callable $handler, array $mw = []): void { $this->add('PATCH', $pattern, $handler, $mw); }
    public function delete(string $pattern, callable $handler, array $mw = []): void { $this->add('DELETE', $pattern, $handler, $mw); }

    public function dispatch(Request $req): never
    {
        $route = trim($req->route, '/');
        foreach ($this->routes as $entry) {
            if ($entry['method'] !== $req->method) {
                continue;
            }
            if (!preg_match($entry['regex'], $route, $matches)) {
                continue;
            }
            $params = [];
            foreach ($matches as $k => $v) {
                if (!is_int($k)) {
                    $params[$k] = urldecode($v);
                }
            }
            $ctx = ['params' => $params, 'user' => null];
            foreach ($entry['middlewares'] as $mw) {
                $ctx = $mw($req, $ctx);
            }
            $result = ($entry['handler'])($req, $ctx);
            if (is_array($result)) {
                Response::json($result);
            }
            exit;
        }
        throw new NotFoundException('Operación o ruta no encontrada.');
    }
}
