<?php
declare(strict_types=1);

/**
 * Canal en tiempo real (Server-Sent Events) compatible con Plesk Apache/Nginx.
 * Cierra la sesión inmediatamente para no bloquear peticiones concurrentes.
 */

require dirname(__DIR__) . '/src/autoload.php';

use Sigma\Core\Config;
use Sigma\Core\Session;
use Sigma\Repositories\SettingRepository;
use Sigma\Repositories\UserRepository;

Config::load(dirname(__DIR__));

$uid = Session::userId();
if ($uid === null) {
    http_response_code(401);
    exit;
}

$user = (new UserRepository())->findById($uid);
if (!$user || !(bool) $user['activo']) {
    http_response_code(401);
    exit;
}
session_write_close();

@ini_set('zlib.output_compression', '0');
@ini_set('output_buffering', '0');
@ini_set('implicit_flush', '1');
while (ob_get_level() > 0) {
    ob_end_flush();
}

header('Content-Type: text/event-stream; charset=utf-8');
header('Cache-Control: no-cache, no-transform');
header('X-Accel-Buffering: no');
header('Connection: keep-alive');

set_time_limit(35);
ignore_user_abort(false);

echo "retry: 1500\n\n";

$settings = new SettingRepository();
$last = -1;
$t0 = time();
$hb = time();

while (time() - $t0 < 25) {
    $v = $settings->version();
    if ($v !== $last) {
        echo "event: v\ndata: {$v}\n\n";
        $last = $v;
        $hb = time();
    } elseif (time() - $hb >= 10) {
        echo ": ping\n\n";
        $hb = time();
    }
    @flush();
    if (connection_aborted()) {
        break;
    }
    sleep(1);
}
