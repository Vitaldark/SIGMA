<?php
declare(strict_types=1);

/**
 * Ejecutor CLI de migraciones y semillas SQL para SIGMA-FP.
 * Uso:
 *   php database/migrate.php
 *   php database/migrate.php --seed
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("Solo ejecutable por línea de comandos (CLI).\n");
}

require dirname(__DIR__) . '/src/autoload.php';

use Sigma\Core\Config;
use Sigma\Core\Database;

Config::load(dirname(__DIR__));
$pdo = Database::connection();

$seed = in_array('--seed', $argv, true);
$migrationsDir = __DIR__ . '/migrations';
$files = glob($migrationsDir . '/*.sql');
sort($files);

// Asegurar tabla de migraciones primero si no existe
$pdo->exec(
    'CREATE TABLE IF NOT EXISTS migraciones (
        id INT AUTO_INCREMENT PRIMARY KEY,
        archivo VARCHAR(120) NOT NULL UNIQUE,
        ejecutada_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
);

$executed = $pdo->query('SELECT archivo FROM migraciones')->fetchAll(PDO::FETCH_COLUMN);

foreach ($files as $file) {
    $name = basename($file);
    if (in_array($name, $executed, true)) {
        echo "[SKIP] $name ya aplicada.\n";
        continue;
    }
    echo "[RUN ] Aplicando $name...\n";
    runSqlFile($pdo, $file);
    $stmt = $pdo->prepare('INSERT INTO migraciones (archivo) VALUES (?)');
    $stmt->execute([$name]);
    echo "[ OK ] $name completada.\n";
}

if ($seed) {
    $seedFile = __DIR__ . '/seeds/demo_seed.sql';
    if (is_file($seedFile)) {
        echo "[SEED] Cargando datos de demostración...\n";
        runSqlFile($pdo, $seedFile);
        $pass = Config::get('DEMO_DEFAULT_PASS', 'Sigma2026');
        $hash = password_hash($pass, PASSWORD_DEFAULT);
        $pdo->prepare('UPDATE usuarios SET pass_hash = ?')->execute([$hash]);
        $pdo->exec("UPDATE ajustes SET valor = CAST(valor AS UNSIGNED) + 1 WHERE clave = 'version'");
        echo "[ OK ] Seed aplicado. Contraseña demo: $pass\n";
    }
}

function runSqlFile(PDO $pdo, string $path): void
{
    $raw = file_get_contents($path);
    $clean = preg_replace('/^\s*--.*$/m', '', $raw);
    $statements = preg_split('/;\s*(?:\r?\n|$)/', $clean);
    foreach ($statements as $sql) {
        $sql = trim($sql);
        if ($sql !== '') {
            $pdo->exec($sql);
        }
    }
}
