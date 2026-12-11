<?php
declare(strict_types=1);

namespace Sigma\Repositories;

use PDO;
use Sigma\Core\Database;

final class StudentRepository
{
    private PDO $pdo;

    public function __construct(?PDO $pdo = null)
    {
        $this->pdo = $pdo ?? Database::connection();
    }

    public function findByDni(string $dni, bool $forUpdate = false): ?array
    {
        $sql = 'SELECT * FROM estudiantes WHERE dni = ?' . ($forUpdate ? ' FOR UPDATE' : '');
        $st = $this->pdo->prepare($sql);
        $st->execute([$dni]);
        return $st->fetch() ?: null;
    }

    public function create(array $data): int
    {
        $st = $this->pdo->prepare(
            'INSERT INTO estudiantes (dni, nombres, apellidos, nacimiento, telefono, correo, apoderado, apoderado_tel)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $st->execute([
            $data['dni'],
            $data['nombres'],
            $data['apellidos'],
            $data['nacimiento'],
            $data['telefono'],
            $data['correo'],
            $data['apoderado'],
            $data['apoderado_tel'],
        ]);
        return (int) $this->pdo->lastInsertId();
    }

    public function updateContact(int $id, array $data): void
    {
        $st = $this->pdo->prepare(
            'UPDATE estudiantes
             SET nombres = ?, apellidos = ?, nacimiento = COALESCE(?, nacimiento),
                 telefono = ?, correo = ?, apoderado = ?, apoderado_tel = ?
             WHERE id = ?'
        );
        $st->execute([
            $data['nombres'],
            $data['apellidos'],
            $data['nacimiento'],
            $data['telefono'],
            $data['correo'],
            $data['apoderado'],
            $data['apoderado_tel'],
            $id,
        ]);
    }

    public function updateDetails(int $id, array $data): void
    {
        $st = $this->pdo->prepare(
            'UPDATE estudiantes
             SET nombres = ?, apellidos = ?, nacimiento = ?, telefono = ?, correo = ?,
                 apoderado = ?, apoderado_tel = ?
             WHERE id = ?'
        );
        $st->execute([
            $data['nombres'],
            $data['apellidos'],
            $data['nacimiento'],
            $data['telefono'],
            $data['correo'],
            $data['apoderado'],
            $data['apoderado_tel'],
            $id,
        ]);
    }

    public function activeEnrollmentSites(int $studentId): array
    {
        $st = $this->pdo->prepare(
            "SELECT DISTINCT s.nombre
             FROM matriculas m
             JOIN sedes s ON s.id = m.sede_id
             WHERE m.estudiante_id = ? AND m.estado = 'Activa'"
        );
        $st->execute([$studentId]);
        return $st->fetchAll(PDO::FETCH_COLUMN);
    }
}
