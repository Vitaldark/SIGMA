<?php
declare(strict_types=1);

namespace Sigma\Repositories;

use PDO;
use Sigma\Core\Database;

final class EnrollmentRepository
{
    private PDO $pdo;

    public function __construct(?PDO $pdo = null)
    {
        $this->pdo = $pdo ?? Database::connection();
    }

    public function allForCycle(?string $cicloCodigo = null, ?string $sedeScope = null): array
    {
        $sql = 'SELECT * FROM v_padron_academico WHERE 1=1';
        $params = [];
        if ($cicloCodigo !== null && $cicloCodigo !== '') {
            $sql .= ' AND ciclo = ?';
            $params[] = $cicloCodigo;
        }
        if ($sedeScope !== null && !in_array($sedeScope, ['Ambas sedes', 'Institucional'], true)) {
            $sql .= ' AND sede = ?';
            $params[] = $sedeScope;
        }
        $sql .= ' ORDER BY registrada_en DESC, matricula_id DESC';
        $st = $this->pdo->prepare($sql);
        $st->execute($params);
        return array_map([self::class, 'mapViewRow'], $st->fetchAll());
    }

    public function findByCode(string $codigo): ?array
    {
        $st = $this->pdo->prepare('SELECT * FROM v_padron_academico WHERE codigo = ?');
        $st->execute([$codigo]);
        $row = $st->fetch();
        return $row ? self::mapViewRow($row) : null;
    }

    public function findActiveByDniAndCycle(string $dni, string $cicloCodigo): ?array
    {
        $st = $this->pdo->prepare("SELECT * FROM v_padron_academico WHERE dni = ? AND ciclo = ? AND estado = 'Activa' LIMIT 1");
        $st->execute([$dni, $cicloCodigo]);
        $row = $st->fetch();
        return $row ? self::mapViewRow($row) : null;
    }

    public function findRawByCodeForUpdate(string $codigo): ?array
    {
        $st = $this->pdo->prepare(
            'SELECT m.*, e.dni, e.nombres, e.apellidos, s.nombre AS sede_nombre, c.codigo AS ciclo_codigo, t.nombre AS turno_nombre
             FROM matriculas m
             JOIN estudiantes e ON e.id = m.estudiante_id
             JOIN sedes s ON s.id = m.sede_id
             JOIN ciclos c ON c.id = m.ciclo_id
             JOIN turnos t ON t.id = m.turno_id
             WHERE m.codigo = ? FOR UPDATE'
        );
        $st->execute([$codigo]);
        return $st->fetch() ?: null;
    }

    public function findActiveByStudentAndCycle(int $studentId, int $cicloId): ?array
    {
        $st = $this->pdo->prepare(
            "SELECT m.id, m.codigo, s.nombre AS sede
             FROM matriculas m
             JOIN sedes s ON s.id = m.sede_id
             WHERE m.estudiante_id = ? AND m.ciclo_id = ? AND m.estado = 'Activa'
             LIMIT 1"
        );
        $st->execute([$studentId, $cicloId]);
        return $st->fetch() ?: null;
    }

    public function create(array $data): int
    {
        $st = $this->pdo->prepare(
            "INSERT INTO matriculas (codigo, estudiante_id, ciclo_id, sede_id, turno_id, grupo_id, descuento, estado, registrado_por_id, registrada_en)
             VALUES (?, ?, ?, ?, ?, ?, ?, 'Activa', ?, NOW())"
        );
        $st->execute([
            $data['codigo'],
            $data['estudiante_id'],
            $data['ciclo_id'],
            $data['sede_id'],
            $data['turno_id'],
            $data['grupo_id'],
            $data['descuento'],
            $data['registrado_por_id'],
        ]);
        return (int) $this->pdo->lastInsertId();
    }

    public function transferGroup(int $matriculaId, int $sedeId, int $turnoId, string $grupoId): void
    {
        $this->pdo->prepare('UPDATE matriculas SET sede_id = ?, turno_id = ?, grupo_id = ? WHERE id = ?')
            ->execute([$sedeId, $turnoId, $grupoId, $matriculaId]);
    }

    public function cancel(int $matriculaId, string $motivo): void
    {
        $this->pdo->prepare("UPDATE matriculas SET estado = 'Anulada', motivo_anulacion = ? WHERE id = ?")
            ->execute([$motivo, $matriculaId]);
    }

    public static function mapViewRow(array $r): array
    {
        return [
            'id'        => (int) $r['matricula_id'],
            'code'      => $r['codigo'],
            'dni'       => $r['dni'],
            'nombres'   => $r['nombres'],
            'apellidos' => $r['apellidos'],
            'nac'       => $r['nacimiento'] ?: '',
            'tel'       => $r['telefono'],
            'email'     => $r['correo'],
            'ref'       => $r['apoderado'],
            'reft'      => $r['apoderado_tel'],
            'cycle'     => $r['ciclo'],
            'sede'      => $r['sede'],
            'turno'     => $r['turno'],
            'group'     => $r['grupo_id'],
            'discount'  => (float) $r['descuento'],
            'status'    => $r['estado'],
            'cancelReason' => $r['motivo_anulacion'] ?? '',
            'enabled'   => (bool) $r['habilitado'],
            'reg'       => $r['registrada_en'] ? date('Y-m-d\TH:i', strtotime($r['registrada_en'])) : '',
            'pay'       => [
                'id'      => $r['pago_id'] ? (int) $r['pago_id'] : null,
                'type'    => $r['pago_tipo'] ?? 'Matricula',
                'method'  => $r['pago_metodo'] ?? 'Depósito',
                'op'      => $r['operacion'] ?? '',
                'amount'  => (float) ($r['monto'] ?? 0),
                'concept' => $r['concepto'] ?? '',
                'receipt' => $r['comprobante_archivo'] ?? '',
                'date'    => !empty($r['pago_fecha']) ? date('Y-m-d\TH:i', strtotime($r['pago_fecha'])) : '',
                'st'      => $r['pago_estado'] ?? 'Pendiente',
                'obs'     => $r['observacion'] ?? '',
                'by'      => $r['verificado_por'] ?? '',
                'at'      => !empty($r['verificado_en']) ? date('Y-m-d\TH:i', strtotime($r['verificado_en'])) : '',
            ],
        ];
    }
}
