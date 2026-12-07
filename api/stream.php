<?php
/* Canal de tiempo real (Server-Sent Events). Compatible con cualquier hosting PHP de Plesk (sin WebSockets ni procesos extra).
   Cada conexión dura ~25 s; el navegador reconecta solo. Avisa cuando cambia la "versión" de los datos. */
require __DIR__ . '/lib.php';
$u = me(); session_write_close();
if (!$u) { http_response_code(401); exit; }
@ini_set('zlib.output_compression', '0'); @ini_set('output_buffering', '0'); @ini_set('implicit_flush', '1');
while (ob_get_level()) ob_end_flush();
header('Content-Type: text/event-stream'); header('Cache-Control: no-cache, no-transform'); header('X-Accel-Buffering: no'); header('Connection: keep-alive');
set_time_limit(40); ignore_user_abort(false);
echo "retry: 1500\n\n";
$last = -1; $t0 = time(); $hb = time();
while (time() - $t0 < 25) {
  $v = version();
  if ($v !== $last) { echo "event: v\ndata: $v\n\n"; $last = $v; $hb = time(); }
  elseif (time() - $hb >= 10) { echo ": ping\n\n"; $hb = time(); }
  @flush(); if (connection_aborted()) break;
  sleep(1);
}
