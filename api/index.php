<?php
require __DIR__ . '/lib.php';
$a = $_GET['a'] ?? '';
if ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '') !== 'sigma') fail('Solicitud no válida.', 403);   // protección CSRF básica
try {
  switch ($a) {

    case 'login': {
      $b = body(); $email = strtolower(trim($b['email'] ?? '')); $pass = (string) ($b['pass'] ?? '');
      $s = db()->prepare('SELECT * FROM usuarios WHERE email=?'); $s->execute([$email]); $u = $s->fetch();
      if (!$u || !password_verify($pass, $u['pass_hash'])) { usleep(400000); fail('Usuario o contraseña incorrectos.', 401); }
      if (!$u['activo']) fail('Tu acceso está suspendido. Contacta al administrador.', 403);
      start(); session_regenerate_id(true); $_SESSION['uid'] = (int) $u['id'];
      db()->prepare('UPDATE usuarios SET ultimo_acceso=NOW() WHERE id=?')->execute([$u['id']]);
      $u['ultimo_acceso'] = date('Y-m-d H:i:s');
      out(['user' => pubUser($u), 'state' => state($u)]);
    }

    case 'logout': start(); $_SESSION = []; session_destroy(); out(['ok' => true]);

    case 'state': { $u = me(); if (!$u) out(['anon' => true]); out(['user' => pubUser($u), 'state' => state($u)]); }

    case 'version': { need(); out(['version' => version()]); }

    /* ---- M1/M3: matrícula con validación de duplicidad entre sedes (RN-01) y de aforo (RN-02) ---- */
    case 'matricula': {
      $u = need(['Secretaría']); $d = body(); $pdo = db();
      $dni = trim($d['dni'] ?? ''); $nom = trim($d['nombres'] ?? ''); $ape = trim($d['apellidos'] ?? ''); $tel = preg_replace('/\s/', '', $d['tel'] ?? '');
      $mail = trim($d['email'] ?? ''); $monto = (float) ($d['amount'] ?? 0); $ciclo = trim($d['cycle'] ?? ''); $gid = trim($d['group'] ?? '');
      if (!preg_match('/^\d{8}$/', $dni)) fail('El DNI debe tener 8 dígitos.');
      if ($nom === '' || $ape === '') fail('Nombres y apellidos son obligatorios.');
      if (!preg_match('/^9\d{8}$/', $tel)) fail('El celular debe tener 9 dígitos e iniciar en 9.');
      if ($mail !== '' && (!filter_var($mail, FILTER_VALIDATE_EMAIL) || !preg_match('/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/', $mail))) fail('Correo no válido.');
      if ($monto < 100 || $monto > 450) fail('El monto de la matrícula no es válido.');
      $nac = trim($d['nac'] ?? ''); if ($nac !== '' && (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $nac) || $nac > date('Y-m-d'))) fail('Fecha de nacimiento no válida.'); if ($nac === '') $nac = null;
      $pdo->beginTransaction();
      $g = $pdo->prepare('SELECT * FROM grupos WHERE id=? FOR UPDATE'); $g->execute([$gid]); $g = $g->fetch();
      if (!$g) { $pdo->rollBack(); fail('El grupo seleccionado no existe.'); }
      if (!inScope($u, $g['sede'])) { $pdo->rollBack(); fail('Tu ámbito no permite matricular en la sede ' . $g['sede'] . '.', 403); }
      $c = $pdo->prepare('SELECT 1 FROM catalogo WHERE tipo="ciclos" AND valor=?'); $c->execute([$ciclo]); if (!$c->fetch()) { $pdo->rollBack(); fail('El ciclo no existe.'); }
      $oc = $pdo->prepare("SELECT COUNT(*) FROM matriculas WHERE grupo_id=? AND estado='Activa'"); $oc->execute([$gid]);
      if ((int) $oc->fetchColumn() >= (int) $g['capacidad']) { $pdo->rollBack(); fail('El grupo ' . $gid . ' no tiene vacantes.', 409); }
      $e = $pdo->prepare('SELECT id FROM estudiantes WHERE dni=? FOR UPDATE'); $e->execute([$dni]); $eid = $e->fetchColumn();
      if ($eid) {
        $dup = $pdo->prepare('SELECT sede FROM matriculas WHERE estudiante_id=? AND ciclo=?'); $dup->execute([$eid, $ciclo]);
        if ($x = $dup->fetch()) { $pdo->rollBack(); fail('El estudiante ya tiene una matrícula en ' . $ciclo . ' (' . $x['sede'] . ').', 409); }
        $pdo->prepare('UPDATE estudiantes SET nombres=?,apellidos=?,nacimiento=COALESCE(?,nacimiento),telefono=?,correo=?,apoderado=?,apoderado_tel=? WHERE id=?')
            ->execute([$nom, $ape, $nac, $tel, $mail, trim($d['ref'] ?? ''), trim($d['reft'] ?? ''), $eid]);
      } else {
        $pdo->prepare('INSERT INTO estudiantes(dni,nombres,apellidos,nacimiento,telefono,correo,apoderado,apoderado_tel) VALUES(?,?,?,?,?,?,?,?)')
            ->execute([$dni, $nom, $ape, $nac, $tel, $mail, trim($d['ref'] ?? ''), trim($d['reft'] ?? '')]);
        $eid = $pdo->lastInsertId();
      }
      $n = (int) $pdo->query("SELECT valor FROM ajustes WHERE clave='next_code' FOR UPDATE")->fetchColumn();
      $pdo->prepare("UPDATE ajustes SET valor=? WHERE clave='next_code'")->execute([$n + 1]);
      $code = 'FP-' . date('Y') . '-' . str_pad((string) $n, 4, '0', STR_PAD_LEFT);
      $pdo->prepare("INSERT INTO matriculas(codigo,estudiante_id,ciclo,sede,turno,grupo_id,estado,registrada_en) VALUES(?,?,?,?,?,?, 'Activa', NOW())")
          ->execute([$code, $eid, $ciclo, $g['sede'], $g['turno'], $gid]);
      $pdo->prepare("INSERT INTO pagos(matricula_id,operacion,monto,concepto,fecha,estado) VALUES(?,?,?,?,NOW(),'Pendiente')")
          ->execute([$pdo->lastInsertId(), '0084' . random_int(10000, 99999), $monto, 'Derecho de matrícula + 1.ª mensualidad']);
      logEvt('Matrícula registrada', "$nom $ape", "$code · Grupo $gid", $g['sede'], $u['nombre'], 'Pago pendiente', 'warn');
      bump(); $pdo->commit();
      out(['e' => enrByCode($code), 'state' => state($u)]);
    }

    /* ---- M2: verificación del comprobante y habilitación (RN-03) ---- */
    case 'pago': {
      $u = need(['Tesorería']); $d = body(); $pdo = db();
      $code = $d['code'] ?? ''; $st = $d['st'] ?? ''; $obs = trim($d['obs'] ?? '');
      if (!in_array($st, ['Verificado', 'Observado'], true)) fail('Estado de pago no válido.');
      if ($st === 'Observado' && mb_strlen($obs) < 5) fail('Escribe el motivo de la observación (mín. 5 caracteres).');
      $pdo->beginTransaction();
      $s = $pdo->prepare('SELECT m.id,m.sede,m.codigo,e.nombres,e.apellidos,p.operacion FROM matriculas m JOIN estudiantes e ON e.id=m.estudiante_id JOIN pagos p ON p.matricula_id=m.id WHERE m.codigo=? FOR UPDATE'); $s->execute([$code]); $m = $s->fetch();
      if (!$m) { $pdo->rollBack(); fail('La matrícula no existe.', 404); }
      if (!inScope($u, $m['sede'])) { $pdo->rollBack(); fail('Tu ámbito no incluye la sede ' . $m['sede'] . '.', 403); }
      if ($st === 'Verificado') {
        $pdo->prepare("UPDATE pagos SET estado='Verificado',observacion='',verificado_por=?,verificado_en=NOW() WHERE matricula_id=?")->execute([$u['nombre'], $m['id']]);
        logEvt('Pago verificado', $m['nombres'] . ' ' . $m['apellidos'], $m['codigo'] . ' · Operación ' . $m['operacion'], $m['sede'], $u['nombre'], 'Habilitada', 'ok');
      } else {
        $pdo->prepare("UPDATE pagos SET estado='Observado',observacion=?,verificado_por='',verificado_en=NULL WHERE matricula_id=?")->execute([$obs, $m['id']]);
        logEvt('Comprobante observado', $m['nombres'] . ' ' . $m['apellidos'], $m['codigo'] . ' · ' . $obs, $m['sede'], $u['nombre'], 'No habilitada', 'bad');
      }
      bump(); $pdo->commit();
      out(['state' => state($u)]);
    }

    /* ---- M3/M6: administración de usuarios, grupos, catálogos y respaldo ---- */
    case 'admin': {
      $u = need(['Administrador']); $d = body(); $pdo = db(); $pdo->beginTransaction();
      $perfiles = ['Secretaría', 'Tesorería', 'Dirección', 'Administrador'];
      $sedes = array_map(fn($x) => $x['valor'], $pdo->query("SELECT valor FROM catalogo WHERE tipo='sedes'")->fetchAll());
      $ambitos = array_merge(['Ambas sedes', 'Institucional'], $sedes);
      foreach (($d['users'] ?? []) as $x) {
        $email = strtolower(trim($x['email'] ?? '')); $nom = trim($x['name'] ?? '');
        if (!in_array($x['perfil'] ?? '', $perfiles, true) || !in_array($x['scope'] ?? '', $ambitos, true) || mb_strlen($nom) < 3) { $pdo->rollBack(); fail('Datos de usuario no válidos.'); }
        $q = $pdo->prepare('SELECT id FROM usuarios WHERE email=?'); $q->execute([$email]); $id = $q->fetchColumn();
        if ($id) {
          $act = !empty($x['active']) || (int) $id === (int) $u['id'] ? 1 : 0;
          $pdo->prepare('UPDATE usuarios SET nombre=?,perfil=?,ambito=?,activo=? WHERE id=?')->execute([$nom, $x['perfil'], $x['scope'], $act, $id]);
        } else {
          if (!preg_match('/^[a-z0-9._-]+@fullpraxis\.edu\.pe$/', $email)) { $pdo->rollBack(); fail('El correo debe terminar en @fullpraxis.edu.pe.'); }
          $pdo->prepare('INSERT INTO usuarios(nombre,email,perfil,ambito,activo,pass_hash) VALUES(?,?,?,?,1,?)')->execute([$nom, $email, $x['perfil'], $x['scope'], password_hash('Sigma2026', PASSWORD_DEFAULT)]);
        }
      }
      // catálogos: agregar nuevos y quitar solo los que no estén en uso
      foreach (['ciclos', 'sedes', 'turnos'] as $k) {
        if (!isset($d['catalog'][$k]) || !is_array($d['catalog'][$k])) continue;
        $want = array_values(array_unique(array_filter(array_map(fn($v) => trim((string) $v), $d['catalog'][$k]))));
        if (!$want) { $pdo->rollBack(); fail('Debe quedar al menos un valor en el catálogo.'); }
        $have = array_map(fn($r) => $r['valor'], $pdo->query("SELECT valor FROM catalogo WHERE tipo='$k'")->fetchAll());
        foreach (array_diff($want, $have) as $v) $pdo->prepare('INSERT INTO catalogo(tipo,valor) VALUES(?,?)')->execute([$k, mb_substr($v, 0, 40)]);
        foreach (array_diff($have, $want) as $v) {
          $col = ['ciclos' => ['matriculas', 'ciclo'], 'sedes' => ['grupos', 'sede'], 'turnos' => ['grupos', 'turno']][$k];
          $q = $pdo->prepare("SELECT COUNT(*) FROM {$col[0]} WHERE {$col[1]}=?"); $q->execute([$v]);
          if ($q->fetchColumn() > 0) { $pdo->rollBack(); fail('«' . $v . '» está en uso y no se puede quitar.'); }
          $pdo->prepare('DELETE FROM catalogo WHERE tipo=? AND valor=?')->execute([$k, $v]);
        }
      }
      foreach (($d['groups'] ?? []) as $g) {
        $cap = (int) ($g['cap'] ?? 0); $id = trim($g['id'] ?? '');
        if (!preg_match('/^[A-Za-zÁÉÍÓÚÑ]-[A-Za-zÁÉÍÓÚÑ]\d{2}$/u', $id) || $cap < 1 || $cap > 200) { $pdo->rollBack(); fail('Datos de grupo no válidos.'); }
        $oc = $pdo->prepare("SELECT COUNT(*) FROM matriculas WHERE grupo_id=? AND estado='Activa'"); $oc->execute([$id]);
        if ($cap < (int) $oc->fetchColumn()) { $pdo->rollBack(); fail('La capacidad de ' . $id . ' no puede ser menor a los inscritos.'); }
        $pdo->prepare('INSERT INTO grupos(id,sede,turno,capacidad) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE capacidad=VALUES(capacidad)')->execute([$id, $g['sede'] ?? '', $g['turno'] ?? '', $cap]);
      }
      if (isset($d['backup']['name'])) $pdo->prepare("UPDATE ajustes SET valor=? WHERE clave='respaldo'")->execute([json_encode(['at' => date('Y-m-d\TH:i'), 'name' => mb_substr((string) $d['backup']['name'], 0, 60), 'size' => mb_substr((string) ($d['backup']['size'] ?? ''), 0, 20)], JSON_UNESCAPED_UNICODE)]);
      bump(); $pdo->commit();
      out(['state' => state($u)]);
    }

    case 'reset': {
      $u = need(['Administrador']); if (!ALLOW_RESET) fail('El restablecimiento está deshabilitado.', 403);
      installDemo(); out(['ok' => true]);
    }

    default: fail('Operación no encontrada.', 404);
  }
} catch (Throwable $ex) {
  if (db()->inTransaction()) db()->rollBack();
  error_log('SIGMA: ' . $ex->getMessage());
  fail(($ex instanceof PDOException && $ex->getCode() === '23000') ? 'Registro duplicado: ya existe un dato con esa clave.' : 'Error interno del servidor.', 500);
}
