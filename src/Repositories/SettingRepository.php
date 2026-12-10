<?php
declare(strict_types=1);

namespace Sigma\Repositories;

use PDO;
use Sigma\Core\Database;

final class SettingRepository
{
    private PDO $pdo;

    public function __construct(?PDO $pdo = null)
    {
        $this->pdo = $pdo ?? Database::connection();
    }

    public function get(string $key, string $default = ''): string
    {
        $st = $this->pdo->prepare('SELECT valor FROM ajustes WHERE clave = ?');
        $st->execute([$key]);
        $val = $st->fetchColumn();
        return $val !== false ? (string) $val : $default;
    }

    public function set(string $key, string $value): void
    {
        $st = $this->pdo->prepare(
            'INSERT INTO ajustes (clave, valor) VALUES (?, ?)
             ON DUPLICATE KEY UPDATE valor = VALUES(valor)'
        );
        $st->execute([$key, $value]);
    }

    public function version(): int
    {
        return (int) $this->get('version', '1');
    }

    public function bumpVersion(): int
    {
        $this->pdo->exec("UPDATE ajustes SET valor = CAST(valor AS UNSIGNED) + 1 WHERE clave = 'version'");
        return $this->version();
    }

    public function nextEnrollmentCode(): string
    {
        $st = $this->pdo->query("SELECT valor FROM ajustes WHERE clave = 'next_code' FOR UPDATE");
        $n = (int) $st->fetchColumn();
        if ($n < 1) {
            $n = 1;
        }
        $this->pdo->prepare("UPDATE ajustes SET valor = ? WHERE clave = 'next_code'")->execute([(string) ($n + 1)]);
        return 'FP-' . date('Y') . '-' . str_pad((string) $n, 4, '0', STR_PAD_LEFT);
    }

    public function getBackupInfo(): array
    {
        $raw = $this->get('respaldo', '{"at":"","name":"Sin respaldos","size":"—"}');
        $decoded = json_decode($raw, true);
        return is_array($decoded) ? $decoded : ['at' => '', 'name' => 'Sin respaldos', 'size' => '—'];
    }
}
