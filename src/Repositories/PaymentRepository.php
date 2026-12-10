<?php
declare(strict_types=1);

namespace Sigma\Repositories;

use PDO;
use Sigma\Core\Database;

final class PaymentRepository
{
    private PDO $pdo;

    public function __construct(?PDO $pdo = null)
    {
        $this->pdo = $pdo ?? Database::connection();
    }

    public function listByEnrollment(int $matriculaId): array
    {
        $st = $this->pdo->prepare('SELECT * FROM pagos WHERE matricula_id = ? ORDER BY id DESC');
        $st->execute([$matriculaId]);
        return array_map(static fn(array $r): array => [
            'id'      => (int) $r['id'],
            'type'    => $r['tipo'],
            'method'  => $r['metodo'],
            'op'      => $r['operacion'],
            'amount'  => (float) $r['monto'],
            'concept' => $r['concepto'],
            'receipt' => $r['comprobante_archivo'] ?? '',
            'date'    => $r['fecha'] ? date('Y-m-d\TH:i', strtotime($r['fecha'])) : '',
            'st'      => $r['estado'],
            'obs'     => $r['observacion'],
            'by'      => $r['verificado_por_nombre'],
            'at'      => $r['verificado_en'] ? date('Y-m-d\TH:i', strtotime($r['verificado_en'])) : '',
        ], $st->fetchAll());
    }

    public function findByIdForUpdate(int $paymentId): ?array
    {
        $st = $this->pdo->prepare(
            'SELECT p.*, m.codigo AS matricula_codigo, m.estado AS matricula_estado, s.nombre AS sede,
                    e.nombres, e.apellidos
             FROM pagos p
             JOIN matriculas m ON m.id = p.matricula_id
             JOIN sedes s ON s.id = m.sede_id
             JOIN estudiantes e ON e.id = m.estudiante_id
             WHERE p.id = ? FOR UPDATE'
        );
        $st->execute([$paymentId]);
        return $st->fetch() ?: null;
    }

    public function findLatestByEnrollmentCodeForUpdate(string $code): ?array
    {
        $st = $this->pdo->prepare(
            'SELECT p.*, m.codigo AS matricula_codigo, m.estado AS matricula_estado, s.nombre AS sede,
                    e.nombres, e.apellidos
             FROM pagos p
             JOIN matriculas m ON m.id = p.matricula_id
             JOIN sedes s ON s.id = m.sede_id
             JOIN estudiantes e ON e.id = m.estudiante_id
             WHERE m.codigo = ?
             ORDER BY p.id DESC LIMIT 1 FOR UPDATE'
        );
        $st->execute([$code]);
        return $st->fetch() ?: null;
    }

    public function create(array $data): int
    {
        $st = $this->pdo->prepare(
            "INSERT INTO pagos (matricula_id, tipo, metodo, operacion, monto, concepto, comprobante_archivo, fecha, estado)
             VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), 'Pendiente')"
        );
        $st->execute([
            $data['matricula_id'],
            $data['tipo'] ?? 'Matricula',
            $data['metodo'] ?? 'Depósito',
            $data['operacion'],
            $data['monto'],
            $data['concepto'],
            $data['comprobante_archivo'] ?? null,
        ]);
        return (int) $this->pdo->lastInsertId();
    }

    public function markVerified(int $paymentId, int $userId, string $userName): void
    {
        $this->pdo->prepare(
            "UPDATE pagos
             SET estado = 'Verificado', observacion = '', verificado_por_id = ?, verificado_por_nombre = ?, verificado_en = NOW()
             WHERE id = ?"
        )->execute([$userId, $userName, $paymentId]);
    }

    public function markObserved(int $paymentId, string $obs): void
    {
        $this->pdo->prepare(
            "UPDATE pagos
             SET estado = 'Observado', observacion = ?, verificado_por_id = NULL, verificado_por_nombre = '', verificado_en = NULL
             WHERE id = ?"
        )->execute([$obs, $paymentId]);
    }

    public function attachReceipt(int $paymentId, string $filename, ?string $operacion = null): void
    {
        if ($operacion !== null && $operacion !== '') {
            $this->pdo->prepare("UPDATE pagos SET comprobante_archivo = ?, operacion = ?, estado = 'Pendiente', observacion = '' WHERE id = ?")
                ->execute([$filename, $operacion, $paymentId]);
        } else {
            $this->pdo->prepare("UPDATE pagos SET comprobante_archivo = ?, estado = IF(estado='Observado','Pendiente',estado), observacion = IF(estado='Observado','',observacion) WHERE id = ?")
                ->execute([$filename, $paymentId]);
        }
    }
}
