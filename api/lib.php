<?php
require __DIR__ . '/config.php';
date_default_timezone_set('America/Lima');
if (!function_exists('mb_strlen')) {   // respaldo si el hosting no tiene mbstring
  function mb_strlen($s) { return preg_match_all('/./us', (string) $s); }
  function mb_substr($s, $a, $l = null) { return implode('', array_slice(preg_split('//u', (string) $s, -1, PREG_SPLIT_NO_EMPTY), $a, $l)); }
}

function db() {
  static $p;
  if (!$p) {
    $p = new PDO('mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4', DB_USER, DB_PASS, [
      PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_EMULATE_PREPARES => false]);
    $p->exec("SET time_zone='-05:00'");
  }
  return $p;
}
function out($d, $c = 200) { http_response_code($c); header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: no-store'); echo json_encode($d, JSON_UNESCAPED_UNICODE); exit; }
function fail($m, $c = 400) { out(['err' => $m], $c); }
function start() {
  if (session_status() !== PHP_SESSION_ACTIVE) {
    session_name('sigma_sid');
    session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'httponly' => true, 'samesite' => 'Lax', 'secure' => !empty($_SERVER['HTTPS'])]);
    session_start();
  }
}
function me() {
  start(); if (empty($_SESSION['uid'])) return null;
  $s = db()->prepare('SELECT * FROM usuarios WHERE id=? AND activo=1'); $s->execute([$_SESSION['uid']]);
  return $s->fetch() ?: null;
}
function need($perfiles = null) {
  $u = me(); if (!$u) fail('Tu sesión expiró. Vuelve a iniciar sesión.', 401);
  if ($perfiles && !in_array($u['perfil'], $perfiles, true)) fail('Tu perfil no tiene permiso para esta operación.', 403);
  return $u;
}
function version() { return (int) db()->query("SELECT valor FROM ajustes WHERE clave='version'")->fetchColumn(); }
function bump() { db()->exec("UPDATE ajustes SET valor=CAST(valor AS UNSIGNED)+1 WHERE clave='version'"); }
function fdt($s) { return $s ? date('Y-m-d\TH:i', strtotime($s)) : ''; }
function inScope($u, $sede) { return in_array($u['ambito'], ['Ambas sedes', 'Institucional'], true) || $u['ambito'] === $sede; }
function body() { $j = json_decode(file_get_contents('php://input'), true); return is_array($j) ? $j : []; }
function pubUser($u) { return ['id' => (int) $u['id'], 'name' => $u['nombre'], 'email' => $u['email'], 'perfil' => $u['perfil'], 'scope' => $u['ambito'], 'last' => fdt($u['ultimo_acceso']), 'active' => (bool) $u['activo']]; }

function logEvt($mov, $quien, $det, $sede, $resp, $res, $tono) {
  db()->prepare('INSERT INTO bitacora(fecha,movimiento,estudiante,detalle,sede,responsable,resultado,tono) VALUES(NOW(),?,?,?,?,?,?,?)')
    ->execute([$mov, $quien, $det, $sede, $resp, $res, $tono]);
}

const ENR_SQL = 'SELECT m.codigo,e.dni,e.nombres,e.apellidos,e.nacimiento,e.telefono,e.correo,e.apoderado,e.apoderado_tel,m.ciclo,m.sede,m.turno,m.grupo_id,m.estado,m.registrada_en,
  p.operacion,p.monto,p.concepto,p.fecha,p.estado AS pest,p.observacion,p.verificado_por,p.verificado_en
  FROM matriculas m JOIN estudiantes e ON e.id=m.estudiante_id JOIN pagos p ON p.matricula_id=m.id';
function mapEnr($r) {
  return ['code' => $r['codigo'], 'dni' => $r['dni'], 'nombres' => $r['nombres'], 'apellidos' => $r['apellidos'], 'nac' => $r['nacimiento'] ?: '', 'tel' => $r['telefono'],
    'email' => $r['correo'], 'ref' => $r['apoderado'], 'reft' => $r['apoderado_tel'], 'cycle' => $r['ciclo'], 'sede' => $r['sede'], 'turno' => $r['turno'], 'group' => $r['grupo_id'],
    'status' => $r['estado'], 'reg' => fdt($r['registrada_en']),
    'pay' => ['op' => $r['operacion'], 'amount' => (float) $r['monto'], 'concept' => $r['concepto'], 'date' => fdt($r['fecha']), 'st' => $r['pest'], 'obs' => $r['observacion'], 'by' => $r['verificado_por'], 'at' => fdt($r['verificado_en'])]];
}
function enrByCode($code) { $s = db()->prepare(ENR_SQL . ' WHERE m.codigo=?'); $s->execute([$code]); $r = $s->fetch(); return $r ? mapEnr($r) : null; }

function state($u) {
  $pdo = db(); $st = [];
  $st['groups'] = array_map(fn($g) => ['id' => $g['id'], 'sede' => $g['sede'], 'turno' => $g['turno'], 'cap' => (int) $g['capacidad']], $pdo->query('SELECT * FROM grupos ORDER BY sede DESC, turno, id')->fetchAll());
  $st['enr'] = array_map('mapEnr', $pdo->query(ENR_SQL . ' ORDER BY m.registrada_en DESC, m.id DESC')->fetchAll());
  $cat = ['ciclos' => [], 'sedes' => [], 'turnos' => []];
  foreach ($pdo->query('SELECT tipo,valor FROM catalogo ORDER BY id') as $r) $cat[$r['tipo']][] = $r['valor'];
  $st['catalog'] = $cat;
  $st['users'] = $u['perfil'] === 'Administrador' ? array_map('pubUser', $pdo->query('SELECT * FROM usuarios ORDER BY id')->fetchAll()) : [];
  $st['backup'] = json_decode($pdo->query("SELECT valor FROM ajustes WHERE clave='respaldo'")->fetchColumn(), true);
  $st['log'] = array_map(fn($l) => ['id' => (int) $l['id'], 't' => fdt($l['fecha']), 'mov' => $l['movimiento'], 'who' => $l['estudiante'], 'sub' => $l['detalle'], 'sede' => $l['sede'], 'resp' => $l['responsable'], 'res' => $l['resultado'], 'tone' => $l['tono']],
    $pdo->query('SELECT * FROM bitacora ORDER BY id DESC LIMIT 50')->fetchAll());
  $st['version'] = version();
  $st['cfg'] = ['reset' => ALLOW_RESET];
  return $st;
}

/* Ejecuta un archivo .sql (schema/demo) sentencia por sentencia */
function runSql($file) {
  $sql = preg_replace('/^\s*--.*$/m', '', file_get_contents($file));
  foreach (array_filter(array_map('trim', preg_split('/;\s*\n/', $sql))) as $q) db()->exec($q);
}
function installDemo($pass = 'Sigma2026') {
  $root = dirname(__DIR__) . '/database/';
  runSql($root . 'schema.sql'); runSql($root . 'demo.sql');
  db()->prepare('UPDATE usuarios SET pass_hash=?')->execute([password_hash($pass, PASSWORD_DEFAULT)]);
  bump();
}
