<?php
declare(strict_types=1);

/**
 * Entry point único de la API RESTful v1 de SIGMA-FP.
 */

require dirname(__DIR__) . '/src/autoload.php';

use Sigma\Controllers\AdminController;
use Sigma\Controllers\AuthController;
use Sigma\Controllers\EnrollmentController;
use Sigma\Controllers\GroupController;
use Sigma\Controllers\HealthController;
use Sigma\Controllers\PaymentController;
use Sigma\Controllers\StateController;
use Sigma\Core\AppException;
use Sigma\Core\Config;
use Sigma\Core\Database;
use Sigma\Core\Request;
use Sigma\Core\Response;
use Sigma\Core\Router;
use Sigma\Middleware\AuthMiddleware;
use Sigma\Middleware\CsrfMiddleware;
use Sigma\Middleware\RoleMiddleware;

Config::load(dirname(__DIR__));

try {
    $req = Request::capture();
    $router = new Router();

    $csrf = CsrfMiddleware::verify();
    $auth = AuthMiddleware::requireAuth();

    // Salud y estado de sesión
    $healthCtrl = new HealthController();
    $stateCtrl = new StateController();
    $authCtrl = new AuthController();
    $enrCtrl = new EnrollmentController();
    $payCtrl = new PaymentController();
    $grpCtrl = new GroupController();
    $admCtrl = new AdminController();

    $router->get('health', [$healthCtrl, 'check']);
    $router->get('state', [$stateCtrl, 'getState']);
    $router->get('version', [$stateCtrl, 'getVersion'], [$auth]);

    // Autenticación
    $router->post('auth/login', [$authCtrl, 'login'], [$csrf]);
    $router->post('auth/logout', [$authCtrl, 'logout'], [$csrf]);
    $router->post('auth/password', [$authCtrl, 'changePassword'], [$csrf, $auth]);

    // Estudiantes y matrículas
    $router->get('students/{dni}', [$enrCtrl, 'lookupDni'], [$auth, RoleMiddleware::allow(['Secretaría'])]);
    $router->put('students/{dni}', [$enrCtrl, 'updateStudent'], [$csrf, $auth, RoleMiddleware::allow(['Secretaría'])]);
    $router->get('enrollments/{code}', [$enrCtrl, 'detail'], [$auth, RoleMiddleware::allow(['Secretaría', 'Tesorería', 'Dirección'])]);
    $router->post('enrollments', [$enrCtrl, 'register'], [$csrf, $auth, RoleMiddleware::allow(['Secretaría'])]);
    $router->post('enrollments/{code}/transfer', [$enrCtrl, 'transferGroup'], [$csrf, $auth, RoleMiddleware::allow(['Secretaría'])]);
    $router->post('enrollments/{code}/cancel', [$enrCtrl, 'cancel'], [$csrf, $auth, RoleMiddleware::allow(['Secretaría', 'Administrador'])]);

    // Pagos y comprobantes
    $router->post('payments/{code}/verify', [$payCtrl, 'verifyOrObserve'], [$csrf, $auth, RoleMiddleware::allow(['Tesorería'])]);
    $router->post('enrollments/{code}/payments', [$payCtrl, 'addPayment'], [$csrf, $auth, RoleMiddleware::allow(['Secretaría', 'Tesorería'])]);
    $router->post('payments/{id}/receipt', [$payCtrl, 'uploadReceipt'], [$csrf, $auth, RoleMiddleware::allow(['Secretaría', 'Tesorería'])]);
    $router->get('payments/{id}/receipt', [$payCtrl, 'downloadReceipt'], [$auth, RoleMiddleware::allow(['Secretaría', 'Tesorería', 'Dirección'])]);

    // Grupos y vacantes
    $router->post('groups', [$grpCtrl, 'create'], [$csrf, $auth, RoleMiddleware::allow(['Administrador'])]);
    $router->put('groups/{id}', [$grpCtrl, 'updateCapacity'], [$csrf, $auth, RoleMiddleware::allow(['Administrador'])]);

    // Administración y seguridad
    $router->post('admin/users', [$admCtrl, 'saveUser'], [$csrf, $auth, RoleMiddleware::allow(['Administrador'])]);
    $router->put('admin/users/{id}', [$admCtrl, 'saveUser'], [$csrf, $auth, RoleMiddleware::allow(['Administrador'])]);
    $router->post('admin/users/{id}/reset-password', [$admCtrl, 'resetPassword'], [$csrf, $auth, RoleMiddleware::allow(['Administrador'])]);
    $router->post('admin/catalog/{type}', [$admCtrl, 'addCatalog'], [$csrf, $auth, RoleMiddleware::allow(['Administrador'])]);
    $router->delete('admin/catalog/{type}', [$admCtrl, 'removeCatalog'], [$csrf, $auth, RoleMiddleware::allow(['Administrador'])]);
    $router->post('admin/ciclos/{codigo}/status', [$admCtrl, 'toggleCiclo'], [$csrf, $auth, RoleMiddleware::allow(['Administrador'])]);
    $router->post('admin/backup', [$admCtrl, 'createBackup'], [$csrf, $auth, RoleMiddleware::allow(['Administrador'])]);
    $router->post('admin/reset-demo', [$admCtrl, 'resetDemo'], [$csrf, $auth, RoleMiddleware::allow(['Administrador'])]);

    $router->dispatch($req);
} catch (AppException $e) {
    Response::error($e->getMessage(), $e->statusCode(), $e->details);
} catch (PDOException $e) {
    if (Database::hasConnection() && Database::connection()->inTransaction()) {
        Database::connection()->rollBack();
    }
    logSigmaError($e);
    if ($e->getCode() === '23000') {
        Response::error('Registro duplicado o restringido por integridad referencial.', 409);
    }
    $msg = Config::getBool('APP_DEBUG', false) ? $e->getMessage() : 'Error en la base de datos.';
    Response::error($msg, 500);
} catch (Throwable $e) {
    if (Database::hasConnection() && Database::connection()->inTransaction()) {
        Database::connection()->rollBack();
    }
    logSigmaError($e);
    $msg = Config::getBool('APP_DEBUG', false) ? $e->getMessage() : 'Error interno del servidor.';
    Response::error($msg, 500);
}

function logSigmaError(Throwable $e): void
{
    $line = sprintf("[%s] %s: %s in %s:%d\n", date('c'), $e::class, $e->getMessage(), $e->getFile(), $e->getLine());
    $logFile = Config::basePath('storage/logs/app.log');
    if (is_dir(dirname($logFile))) {
        @file_put_contents($logFile, $line, FILE_APPEND);
    }
    error_log('SIGMA-FP: ' . $e->getMessage());
}
