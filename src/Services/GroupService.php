<?php
declare(strict_types=1);

namespace Sigma\Services;

use Sigma\Core\ConflictException;
use Sigma\Core\Database;
use Sigma\Core\NotFoundException;
use Sigma\Core\ValidationException;
use Sigma\Repositories\AuditRepository;
use Sigma\Repositories\CatalogRepository;
use Sigma\Repositories\GroupRepository;
use Sigma\Repositories\SettingRepository;

final class GroupService
{
    public function __construct(
        private readonly GroupRepository $groups = new GroupRepository(),
        private readonly CatalogRepository $catalog = new CatalogRepository(),
        private readonly SettingRepository $settings = new SettingRepository(),
        private readonly AuditRepository $audit = new AuditRepository()
    ) {
    }

    public function create(array $user, array $data, string $ip): array
    {
        $cicloCodigo = trim((string) ($data['ciclo'] ?? ''));
        $sedeNombre = trim((string) ($data['sede'] ?? ''));
        $turnoNombre = trim((string) ($data['turno'] ?? ''));
        $cap = (int) ($data['cap'] ?? 0);

        if ($cap < 1 || $cap > 200) {
            throw new ValidationException('La capacidad del grupo debe estar entre 1 y 200 vacantes.');
        }

        return Database::transaction(function () use ($user, $cicloCodigo, $sedeNombre, $turnoNombre, $cap, $ip): array {
            $ciclo = $this->catalog->findCicloByCode($cicloCodigo);
            $sede = $this->catalog->findSedeByName($sedeNombre);
            $turno = $this->catalog->findTurnoByName($turnoNombre);
            if (!$ciclo || !$sede || !$turno) {
                throw new NotFoundException('Ciclo, sede o turno no válido.');
            }

            $prefix = $sede['codigo'] . '-' . $turno['codigo'];
            $id = trim((string) ($data['id'] ?? ''));
            if ($id === '') {
                $id = $this->groups->nextGroupId((int) $ciclo['id'], (int) $sede['id'], (int) $turno['id'], $prefix);
            } elseif (!preg_match('/^[A-Za-z0-9]{1,3}-[A-Za-z0-9]{1,3}\d{2}$/', $id)) {
                throw new ValidationException('El código del grupo debe tener formato tipo J-M01.');
            }

            $this->groups->upsert($id, (int) $ciclo['id'], (int) $sede['id'], (int) $turno['id'], $cap);

            $this->audit->log(
                (int) $user['id'],
                'Grupo creado',
                'grupo',
                $id,
                $id,
                "{$cicloCodigo} · {$sedeNombre} · {$turnoNombre} · Cap. {$cap}",
                $sedeNombre,
                $user['nombre'],
                'Disponible',
                'ok',
                $ip
            );
            $this->settings->bumpVersion();
            return ['id' => $id, 'ciclo' => $cicloCodigo, 'sede' => $sedeNombre, 'turno' => $turnoNombre, 'cap' => $cap, 'occ' => 0, 'active' => true];
        });
    }

    public function updateCapacity(array $user, string $groupId, int $cap, string $ip): void
    {
        if ($cap < 1 || $cap > 200) {
            throw new ValidationException('La capacidad debe estar entre 1 y 200.');
        }

        Database::transaction(function () use ($user, $groupId, $cap, $ip): void {
            $g = $this->groups->findForUpdate($groupId);
            if (!$g) {
                throw new NotFoundException("El grupo {$groupId} no existe.");
            }
            $occ = $this->groups->activeOccupancy($groupId);
            if ($cap < $occ) {
                throw new ConflictException("La capacidad de {$groupId} no puede ser menor a los {$occ} inscritos actuales.");
            }

            $this->groups->upsert($groupId, (int) $g['ciclo_id'], (int) $g['sede_id'], (int) $g['turno_id'], $cap);

            $this->audit->log(
                (int) $user['id'],
                'Capacidad actualizada',
                'grupo',
                $groupId,
                $groupId,
                "Nueva capacidad: {$cap} vacantes (ocupados: {$occ})",
                $g['sede_nombre'],
                $user['nombre'],
                'Actualizado',
                'ok',
                $ip
            );
            $this->settings->bumpVersion();
        });
    }
}
