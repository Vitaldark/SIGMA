<?php
declare(strict_types=1);

namespace Sigma\Repositories;

use PDO;
use Sigma\Core\Database;

final class UserRepository
{
    private PDO $pdo;

    public function __construct(?PDO $pdo = null)
    {
        $this->pdo = $pdo ?? Database::connection();
    }

    public function findById(int $id): ?array
    {
        $st = $this->pdo->prepare('SELECT * FROM usuarios WHERE id = ?');
        $st->execute([$id]);
        return $st->fetch() ?: null;
    }

    public function findByEmail(string $email): ?array
    {
        $st = $this->pdo->prepare('SELECT * FROM usuarios WHERE email = ?');
        $st->execute([strtolower(trim($email))]);
        return $st->fetch() ?: null;
    }

    public function allPublic(): array
    {
        $rows = $this->pdo->query('SELECT * FROM usuarios ORDER BY id')->fetchAll();
        return array_map([self::class, 'toPublic'], $rows);
    }

    public function touchLastLogin(int $id): void
    {
        $this->pdo->prepare('UPDATE usuarios SET ultimo_acceso = NOW() WHERE id = ?')->execute([$id]);
    }

    public function updatePassword(int $id, string $hash, bool $forceChange = false): void
    {
        $this->pdo->prepare('UPDATE usuarios SET pass_hash = ?, debe_cambiar_clave = ? WHERE id = ?')
            ->execute([$hash, $forceChange ? 1 : 0, $id]);
    }

    public function create(string $nombre, string $email, string $perfil, ?int $sedeId, string $ambito, string $passHash, bool $forceChange = true): int
    {
        $st = $this->pdo->prepare(
            'INSERT INTO usuarios (nombre, email, perfil, sede_id, ambito, activo, pass_hash, debe_cambiar_clave)
             VALUES (?, ?, ?, ?, ?, 1, ?, ?)'
        );
        $st->execute([$nombre, $email, $perfil, $sedeId, $ambito, $passHash, $forceChange ? 1 : 0]);
        return (int) $this->pdo->lastInsertId();
    }

    public function update(int $id, string $nombre, string $perfil, ?int $sedeId, string $ambito, bool $activo): void
    {
        $this->pdo->prepare(
            'UPDATE usuarios SET nombre = ?, perfil = ?, sede_id = ?, ambito = ?, activo = ? WHERE id = ?'
        )->execute([$nombre, $perfil, $sedeId, $ambito, $activo ? 1 : 0, $id]);
    }

    public function getLoginAttempt(string $email, string $ip): ?array
    {
        $st = $this->pdo->prepare('SELECT * FROM login_intentos WHERE email = ? AND ip = ?');
        $st->execute([$email, $ip]);
        return $st->fetch() ?: null;
    }

    public function recordFailedAttempt(string $email, string $ip, int $maxAttempts, int $lockMinutes): void
    {
        $row = $this->getLoginAttempt($email, $ip);
        $attempts = $row ? ((int) $row['intentos'] + 1) : 1;
        $lockedUntil = $attempts >= $maxAttempts
            ? date('Y-m-d H:i:s', time() + ($lockMinutes * 60))
            : null;
        $st = $this->pdo->prepare(
            'INSERT INTO login_intentos (email, ip, intentos, bloqueado_hasta)
             VALUES (?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE intentos = VALUES(intentos), bloqueado_hasta = VALUES(bloqueado_hasta)'
        );
        $st->execute([$email, $ip, $attempts, $lockedUntil]);
    }

    public function clearLoginAttempts(string $email, string $ip): void
    {
        $this->pdo->prepare('DELETE FROM login_intentos WHERE email = ? AND ip = ?')->execute([$email, $ip]);
    }

    public static function toPublic(array $u): array
    {
        return [
            'id'              => (int) $u['id'],
            'name'            => $u['nombre'],
            'email'           => $u['email'],
            'perfil'          => $u['perfil'],
            'scope'           => $u['ambito'],
            'active'          => (bool) $u['activo'],
            'mustChangePass'  => (bool) ($u['debe_cambiar_clave'] ?? false),
            'last'            => !empty($u['ultimo_acceso']) ? date('Y-m-d\TH:i', strtotime($u['ultimo_acceso'])) : '',
        ];
    }
}
