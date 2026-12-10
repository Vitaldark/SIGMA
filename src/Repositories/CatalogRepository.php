<?php
declare(strict_types=1);

namespace Sigma\Repositories;

use PDO;
use Sigma\Core\Database;

final class CatalogRepository
{
    private PDO $pdo;

    public function __construct(?PDO $pdo = null)
    {
        $this->pdo = $pdo ?? Database::connection();
    }

    public function all(): array
    {
        $ciclos = $this->pdo->query('SELECT id, codigo, nombre, estado, monto_matricula, monto_mensualidad, fecha_inicio, fecha_fin FROM ciclos ORDER BY id DESC')->fetchAll();
        $sedes = $this->pdo->query('SELECT id, codigo, nombre, direccion, activo FROM sedes ORDER BY id')->fetchAll();
        $turnos = $this->pdo->query('SELECT id, codigo, nombre, horario, activo FROM turnos ORDER BY id')->fetchAll();

        return [
            'ciclos'       => array_map(static fn(array $c): string => $c['codigo'], array_filter($ciclos, static fn(array $c): bool => $c['estado'] === 'Abierto')) ?: array_map(static fn(array $c): string => $c['codigo'], $ciclos),
            'ciclosDetail' => array_map(static fn(array $c): array => [
                'id'               => (int) $c['id'],
                'codigo'           => $c['codigo'],
                'nombre'           => $c['nombre'],
                'estado'           => $c['estado'],
                'montoMatricula'   => (float) $c['monto_matricula'],
                'montoMensualidad' => (float) $c['monto_mensualidad'],
                'fechaInicio'      => $c['fecha_inicio'] ?: '',
                'fechaFin'         => $c['fecha_fin'] ?: '',
            ], $ciclos),
            'sedes'        => array_map(static fn(array $s): string => $s['nombre'], array_filter($sedes, static fn(array $s): bool => (bool) $s['activo'])),
            'sedesDetail'  => array_map(static fn(array $s): array => [
                'id'        => (int) $s['id'],
                'codigo'    => $s['codigo'],
                'nombre'    => $s['nombre'],
                'direccion' => $s['direccion'],
                'activo'    => (bool) $s['activo'],
            ], $sedes),
            'turnos'       => array_map(static fn(array $t): string => $t['nombre'], array_filter($turnos, static fn(array $t): bool => (bool) $t['activo'])),
            'turnosDetail' => array_map(static fn(array $t): array => [
                'id'      => (int) $t['id'],
                'codigo'  => $t['codigo'],
                'nombre'  => $t['nombre'],
                'horario' => $t['horario'],
                'activo'  => (bool) $t['activo'],
            ], $turnos),
        ];
    }

    public function findCicloByCode(string $codigo): ?array
    {
        $st = $this->pdo->prepare('SELECT * FROM ciclos WHERE codigo = ?');
        $st->execute([$codigo]);
        return $st->fetch() ?: null;
    }

    public function findSedeByName(string $nombre): ?array
    {
        $st = $this->pdo->prepare('SELECT * FROM sedes WHERE nombre = ?');
        $st->execute([$nombre]);
        return $st->fetch() ?: null;
    }

    public function findTurnoByName(string $nombre): ?array
    {
        $st = $this->pdo->prepare('SELECT * FROM turnos WHERE nombre = ?');
        $st->execute([$nombre]);
        return $st->fetch() ?: null;
    }

    public function addCiclo(string $codigo, string $nombre, float $mat = 100.0, float $men = 350.0): void
    {
        $this->pdo->prepare('INSERT INTO ciclos (codigo, nombre, estado, monto_matricula, monto_mensualidad) VALUES (?, ?, "Abierto", ?, ?)')
            ->execute([$codigo, $nombre, $mat, $men]);
    }

    public function setCicloStatus(string $codigo, string $estado): void
    {
        $this->pdo->prepare('UPDATE ciclos SET estado = ? WHERE codigo = ?')->execute([$estado, $codigo]);
    }

    public function addSede(string $nombre): void
    {
        $code = strtoupper(mb_substr($nombre, 0, 1));
        $exists = $this->pdo->prepare('SELECT COUNT(*) FROM sedes WHERE codigo = ?');
        $exists->execute([$code]);
        if ((int) $exists->fetchColumn() > 0) {
            // Buscar primera letra disponible A-Z si colisiona la inicial
            foreach (range('A', 'Z') as $ch) {
                $exists->execute([$ch]);
                if ((int) $exists->fetchColumn() === 0) {
                    $code = $ch;
                    break;
                }
            }
        }
        $this->pdo->prepare('INSERT INTO sedes (codigo, nombre, activo) VALUES (?, ?, 1)')->execute([$code, $nombre]);
    }

    public function addTurno(string $nombre, string $horario = ''): void
    {
        $code = strtoupper(mb_substr($nombre, 0, 1));
        $exists = $this->pdo->prepare('SELECT COUNT(*) FROM turnos WHERE codigo = ?');
        $exists->execute([$code]);
        if ((int) $exists->fetchColumn() > 0) {
            foreach (range('A', 'Z') as $ch) {
                $exists->execute([$ch]);
                if ((int) $exists->fetchColumn() === 0) {
                    $code = $ch;
                    break;
                }
            }
        }
        $this->pdo->prepare('INSERT INTO turnos (codigo, nombre, horario, activo) VALUES (?, ?, ?, 1)')->execute([$code, $nombre, $horario]);
    }

    public function isCicloInUse(string $codigo): bool
    {
        $st = $this->pdo->prepare('SELECT COUNT(*) FROM matriculas m JOIN ciclos c ON c.id = m.ciclo_id WHERE c.codigo = ?');
        $st->execute([$codigo]);
        if ((int) $st->fetchColumn() > 0) {
            return true;
        }
        $st2 = $this->pdo->prepare('SELECT COUNT(*) FROM grupos g JOIN ciclos c ON c.id = g.ciclo_id WHERE c.codigo = ?');
        $st2->execute([$codigo]);
        return (int) $st2->fetchColumn() > 0;
    }

    public function isSedeInUse(string $nombre): bool
    {
        $st = $this->pdo->prepare('SELECT COUNT(*) FROM grupos g JOIN sedes s ON s.id = g.sede_id WHERE s.nombre = ?');
        $st->execute([$nombre]);
        return (int) $st->fetchColumn() > 0;
    }

    public function isTurnoInUse(string $nombre): bool
    {
        $st = $this->pdo->prepare('SELECT COUNT(*) FROM grupos g JOIN turnos t ON t.id = g.turno_id WHERE t.nombre = ?');
        $st->execute([$nombre]);
        return (int) $st->fetchColumn() > 0;
    }

    public function deleteCiclo(string $codigo): void
    {
        $this->pdo->prepare('DELETE FROM ciclos WHERE codigo = ?')->execute([$codigo]);
    }

    public function deleteSede(string $nombre): void
    {
        $this->pdo->prepare('DELETE FROM sedes WHERE nombre = ?')->execute([$nombre]);
    }

    public function deleteTurno(string $nombre): void
    {
        $this->pdo->prepare('DELETE FROM turnos WHERE nombre = ?')->execute([$nombre]);
    }
}
