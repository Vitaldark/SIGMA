<?php
declare(strict_types=1);

namespace Sigma\Repositories;

use PDO;
use Sigma\Core\Database;

final class GroupRepository
{
    private PDO $pdo;

    public function __construct(?PDO $pdo = null)
    {
        $this->pdo = $pdo ?? Database::connection();
    }

    public function all(?string $cicloCodigo = null): array
    {
        $sql = 'SELECT g.id, c.codigo AS ciclo, s.nombre AS sede, t.nombre AS turno, t.horario, g.capacidad, g.activo,
                       COALESCE(SUM(CASE WHEN m.estado = "Activa" THEN 1 ELSE 0 END), 0) AS ocupados
                FROM grupos g
                JOIN ciclos c ON c.id = g.ciclo_id
                JOIN sedes s ON s.id = g.sede_id
                JOIN turnos t ON t.id = g.turno_id
                LEFT JOIN matriculas m ON m.grupo_id = g.id';
        $params = [];
        if ($cicloCodigo !== null && $cicloCodigo !== '') {
            $sql .= ' WHERE c.codigo = ?';
            $params[] = $cicloCodigo;
        }
        $sql .= ' GROUP BY g.id, c.codigo, s.nombre, t.nombre, t.horario, g.capacidad, g.activo
                  ORDER BY s.nombre DESC, t.nombre ASC, g.id ASC';

        $st = $this->pdo->prepare($sql);
        $st->execute($params);
        return array_map(static fn(array $r): array => [
            'id'       => $r['id'],
            'ciclo'    => $r['ciclo'],
            'sede'     => $r['sede'],
            'turno'    => $r['turno'],
            'horario'  => $r['horario'],
            'cap'      => (int) $r['capacidad'],
            'occ'      => (int) $r['ocupados'],
            'active'   => (bool) $r['activo'],
        ], $st->fetchAll());
    }

    public function findForUpdate(string $id): ?array
    {
        $st = $this->pdo->prepare(
            'SELECT g.*, c.codigo AS ciclo_codigo, c.estado AS ciclo_estado, s.nombre AS sede_nombre, t.nombre AS turno_nombre
             FROM grupos g
             JOIN ciclos c ON c.id = g.ciclo_id
             JOIN sedes s ON s.id = g.sede_id
             JOIN turnos t ON t.id = g.turno_id
             WHERE g.id = ? FOR UPDATE'
        );
        $st->execute([$id]);
        return $st->fetch() ?: null;
    }

    public function activeOccupancy(string $groupId): int
    {
        $st = $this->pdo->prepare("SELECT COUNT(*) FROM matriculas WHERE grupo_id = ? AND estado = 'Activa'");
        $st->execute([$groupId]);
        return (int) $st->fetchColumn();
    }

    public function nextGroupId(int $cicloId, int $sedeId, int $turnoId, string $prefix): string
    {
        $st = $this->pdo->prepare('SELECT id FROM grupos WHERE id LIKE ? ORDER BY id');
        $st->execute([$prefix . '%']);
        $existing = $st->fetchAll(PDO::FETCH_COLUMN);
        $n = 1;
        while (in_array($prefix . str_pad((string) $n, 2, '0', STR_PAD_LEFT), $existing, true)) {
            $n++;
        }
        return $prefix . str_pad((string) $n, 2, '0', STR_PAD_LEFT);
    }

    public function upsert(string $id, int $cicloId, int $sedeId, int $turnoId, int $capacidad): void
    {
        $st = $this->pdo->prepare(
            'INSERT INTO grupos (id, ciclo_id, sede_id, turno_id, capacidad, activo)
             VALUES (?, ?, ?, ?, ?, 1)
             ON DUPLICATE KEY UPDATE capacidad = VALUES(capacidad)'
        );
        $st->execute([$id, $cicloId, $sedeId, $turnoId, $capacidad]);
    }
}
