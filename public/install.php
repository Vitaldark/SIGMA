<?php
declare(strict_types=1);

/**
 * Asistente web de instalación única para despliegues en Plesk sin acceso SSH.
 * Se bloquea automáticamente al crear storage/installed.lock.
 */

require dirname(__DIR__) . '/src/autoload.php';

use Sigma\Core\Config;
use Sigma\Core\Database;

Config::load(dirname(__DIR__));

$lockFile = Config::basePath('storage/installed.lock');
if (is_file($lockFile)) {
    http_response_code(403);
    exit('SIGMA-FP ya se encuentra instalado. Elimina public/install.php si deseas mayor seguridad.');
}

$error = '';
$success = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    try {
        $pdo = Database::connection();
        $mode = $_POST['mode'] ?? 'demo';
        $adminPass = trim((string) ($_POST['admin_pass'] ?? ''));

        if ($mode === 'clean' && mb_strlen($adminPass) < 8) {
            throw new RuntimeException('Para instalación limpia, la contraseña del Administrador debe tener al menos 8 caracteres.');
        }

        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS migraciones (
                id INT AUTO_INCREMENT PRIMARY KEY,
                archivo VARCHAR(120) NOT NULL UNIQUE,
                ejecutada_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
        );

        $migrations = glob(Config::basePath('database/migrations/*.sql'));
        sort($migrations);
        foreach ($migrations as $file) {
            $name = basename($file);
            $chk = $pdo->prepare('SELECT 1 FROM migraciones WHERE archivo = ?');
            $chk->execute([$name]);
            if (!$chk->fetchColumn()) {
                execSqlFile($pdo, $file);
                $pdo->prepare('INSERT INTO migraciones (archivo) VALUES (?)')->execute([$name]);
            }
        }

        if ($mode === 'demo') {
            execSqlFile($pdo, Config::basePath('database/seeds/demo_seed.sql'));
            $demoPass = $adminPass !== '' ? $adminPass : Config::get('DEMO_DEFAULT_PASS', 'Sigma2026');
            $pdo->prepare('UPDATE usuarios SET pass_hash = ?')->execute([password_hash($demoPass, PASSWORD_DEFAULT)]);
        } else {
            // Datos iniciales mínimos para producción limpia
            $pdo->exec("INSERT IGNORE INTO sedes (id, codigo, nombre, direccion, activo) VALUES (1, 'J', 'Juliaca', '', 1), (2, 'A', 'Azángaro', '', 1)");
            $pdo->exec("INSERT IGNORE INTO turnos (id, codigo, nombre, horario, activo) VALUES (1, 'M', 'Mañana', '8:00 a. m. – 1:00 p. m.', 1), (2, 'T', 'Tarde', '2:00 p. m. – 7:00 p. m.', 1)");
            $pdo->exec("INSERT IGNORE INTO ciclos (id, codigo, nombre, estado, monto_matricula, monto_mensualidad) VALUES (1, '2026-II', 'Ciclo Intensivo 2026-II', 'Abierto', 100.00, 350.00)");
            $adminEmail = strtolower(trim((string) ($_POST['admin_email'] ?? 'admin@fullpraxis.edu.pe')));
            $adminName = trim((string) ($_POST['admin_name'] ?? 'Administrador Institucional'));
            $pdo->prepare(
                "INSERT INTO usuarios (nombre, email, perfil, sede_id, ambito, activo, pass_hash)
                 VALUES (?, ?, 'Administrador', NULL, 'Institucional', 1, ?)
                 ON DUPLICATE KEY UPDATE pass_hash = VALUES(pass_hash)"
            )->execute([$adminName, $adminEmail, password_hash($adminPass, PASSWORD_DEFAULT)]);
        }

        file_put_contents($lockFile, date('c') . "\n");
        $success = 'Instalación completada correctamente. Ya puedes ingresar al sistema.';
    } catch (Throwable $e) {
        $error = $e->getMessage();
    }
}

function execSqlFile(PDO $pdo, string $path): void
{
    $raw = file_get_contents($path);
    $clean = preg_replace('/^\s*--.*$/m', '', $raw);
    foreach (preg_split('/;\s*(?:\r?\n|$)/', $clean) as $sql) {
        $sql = trim($sql);
        if ($sql !== '') {
            $pdo->exec($sql);
        }
    }
}
?>
<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Instalador · SIGMA-FP</title>
<style>
  body{font-family:Inter,system-ui,sans-serif;background:#f6f5f1;color:#1c1b18;margin:0;display:grid;place-items:center;min-height:100vh;padding:20px}
  .card{background:#fff;border:1px solid #e5e2d9;border-radius:14px;padding:28px;max-width:480px;width:100%;box-shadow:0 8px 30px rgba(0,0,0,.06)}
  h1{margin:0 0 6px;font-size:22px}p{color:#646056;font-size:14px}
  label{display:block;font-size:13px;font-weight:600;margin:14px 0 6px}
  input,select{width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #e5e2d9;border-radius:8px;font:inherit}
  .btn{width:100%;margin-top:18px;padding:12px;border:0;border-radius:9px;background:#23211d;color:#fff;font-weight:600;cursor:pointer;display:block;text-align:center;text-decoration:none}
  .msg{padding:12px;border-radius:8px;font-size:13px;margin-top:14px}.err{background:#fce8e7;color:#b42318}.ok{background:#e4f4ec;color:#146c43}
</style>
</head>
<body>
<div class="card">
  <h1>SIGMA–FP · Instalador Plesk</h1>
  <p>Configura la base de datos MySQL/MariaDB definida en tu archivo <code>.env</code>.</p>
  <?php if ($error): ?><div class="msg err"><?= htmlspecialchars($error, ENT_QUOTES, 'UTF-8') ?></div><?php endif; ?>
  <?php if ($success): ?>
    <div class="msg ok"><?= htmlspecialchars($success, ENT_QUOTES, 'UTF-8') ?></div>
    <a class="btn" href="./">Ir a SIGMA–FP →</a>
  <?php else: ?>
    <form method="post">
      <label>Modo de instalación</label>
      <select name="mode">
        <option value="demo">Con datos de demostración (240 estudiantes, 6 grupos)</option>
        <option value="clean">Instalación limpia para producción</option>
      </select>
      <label>Correo del Administrador (solo modo limpio)</label>
      <input name="admin_email" type="email" value="admin@fullpraxis.edu.pe">
      <label>Nombre del Administrador (solo modo limpio)</label>
      <input name="admin_name" value="Administrador Institucional">
      <label>Contraseña inicial (opcional en demo, mín. 8 caracteres en producción)</label>
      <input name="admin_pass" type="password" placeholder="Sigma2026">
      <button class="btn" type="submit">Ejecutar instalación en MySQL →</button>
    </form>
  <?php endif; ?>
</div>
</body>
</html>
