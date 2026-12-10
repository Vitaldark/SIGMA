<?php
declare(strict_types=1);

namespace Sigma\Repositories;

use PDO;
use Sigma\Core\Database;

final class AuditRepository
{
    private PDO $pdo;

    public function __construct(?PDO $pdo = null)
    {
        $this->pdo = $pdo ?? Database::connection();
    }

    public function log(
        ?int $userId,
        string $movimiento,
        string $entidad,
        string $entidadId,
        string $estudiante,
        string $detalle,
        string $sede,
        string $responsable,
        string $resultado,
        string $tono = 'ok',
        string $ip = ''
    ): void {
        $st = $this->pdo->prepare(
            'INSERT INTO bitacora (fecha, usuario_id, movimiento, entidad, entidad_id, estudiante, detalle, sede, responsable, resultado, tono, ip_origen)
             VALUES (NOW(), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $st->execute([$userId, $movimiento, $entidad, $entidadId, $estudiante, $detalle, $sede, $responsable, $resultado, $tono, $ip]);
    }

    public function recent(int $limit = 80, ?string $sedeScope = null): array
    {
        $limit = max(1, min(500, $limit));
        $sql = 'SELECT id, fecha, movimiento, entidad, entidad_id, estudiante, detalle, sede, responsable, resultado, tono
                FROM bitacora';
        $params = [];
        if ($sedeScope !== null && !in_array($sedeScope, ['Ambas sedes', 'Institucional'], true)) {
            $sql .= ' WHERE sede IN (?, "Institucional")';
            $params[] = $sedeScope;
        }
        $sql .= ' ORDER BY id DESC LIMIT ' . $limit;
        $st = $this->pdo->prepare($sql);
        $st->execute($params);
        return array_map(static fn(array $r): array => [
            'id'     => (int) $r['id'],
            't'      => $r['fecha'] ? date('Y-m-d\TH:i', strtotime($r['fecha'])) : '',
            'mov'    => $r['movimiento'],
            'entity' => $r['entidad'],
            'eid'    => $r['entidad_id'],
            'who'    => $r['estudiante'],
            'sub'    => $r['detalle'],
            'sede'   => $r['sede'],
            'resp'   => $r['responsable'],
            'res'    => $r['resultado'],
            'tone'   => $r['tono'],
        ], $st->fetchAll());
    }
}
