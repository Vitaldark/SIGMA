<?php
declare(strict_types=1);

namespace Sigma\Services;

use Sigma\Core\ConflictException;
use Sigma\Core\Database;
use Sigma\Core\NotFoundException;
use Sigma\Core\ValidationException;
use Sigma\Core\Validator;
use Sigma\Middleware\RoleMiddleware;
use Sigma\Repositories\AuditRepository;
use Sigma\Repositories\CatalogRepository;
use Sigma\Repositories\EnrollmentRepository;
use Sigma\Repositories\GroupRepository;
use Sigma\Repositories\PaymentRepository;
use Sigma\Repositories\SettingRepository;
use Sigma\Repositories\StudentRepository;

final class EnrollmentService
{
    public function __construct(
        private readonly StudentRepository $students = new StudentRepository(),
        private readonly EnrollmentRepository $enrollments = new EnrollmentRepository(),
        private readonly PaymentRepository $payments = new PaymentRepository(),
        private readonly GroupRepository $groups = new GroupRepository(),
        private readonly CatalogRepository $catalog = new CatalogRepository(),
        private readonly SettingRepository $settings = new SettingRepository(),
        private readonly AuditRepository $audit = new AuditRepository()
    ) {
    }

    public function lookupByDni(string $dni, string $cycle): array
    {
        $dni = Validator::dni($dni);
        $student = $this->students->findByDni($dni);
        $existing = $cycle !== '' ? $this->enrollments->findActiveByDniAndCycle($dni, $cycle) : null;
        return [
            'student' => $student ? [
                'dni'       => $student['dni'],
                'nombres'   => $student['nombres'],
                'apellidos' => $student['apellidos'],
                'nac'       => $student['nacimiento'] ?: '',
                'tel'       => $student['telefono'],
                'email'     => $student['correo'],
                'ref'       => $student['apoderado'],
                'reft'      => $student['apoderado_tel'],
            ] : null,
            'activeEnrollment' => $existing,
        ];
    }

    public function updateStudent(array $user, string $dni, array $data, string $ip): void
    {
        $dni = Validator::dni($dni);
        $studentData = [
            'nombres'       => Validator::nonEmpty((string) ($data['nombres'] ?? ''), 'Nombres', 2, 80),
            'apellidos'     => Validator::nonEmpty((string) ($data['apellidos'] ?? ''), 'Apellidos', 2, 100),
            'nacimiento'    => Validator::date(isset($data['nac']) ? (string) $data['nac'] : null),
            'telefono'      => Validator::phone((string) ($data['tel'] ?? ''), true),
            'correo'        => Validator::email((string) ($data['email'] ?? ''), false),
            'apoderado'     => trim((string) ($data['ref'] ?? '')),
            'apoderado_tel' => Validator::phone((string) ($data['reft'] ?? ''), false),
        ];
        if (mb_strlen($studentData['apoderado']) > 120) {
            throw new ValidationException('El contacto de referencia no debe superar los 120 caracteres.');
        }

        Database::transaction(function () use ($user, $dni, $studentData, $ip): void {
            $student = $this->students->findByDni($dni, true);
            if (!$student) {
                throw new NotFoundException('No existe un estudiante con ese DNI.');
            }

            $sites = $this->students->activeEnrollmentSites((int) $student['id']);
            foreach ($sites as $site) {
                RoleMiddleware::assertScope($user, (string) $site);
            }

            $this->students->updateDetails((int) $student['id'], $studentData);
            $auditSite = count($sites) > 1
                ? 'Ambas sedes'
                : ($sites[0] ?? ($user['ambito'] === 'Ambas sedes' ? 'Institucional' : $user['ambito']));

            $this->audit->log(
                (int) $user['id'],
                'Datos del estudiante actualizados',
                'estudiante',
                $dni,
                $studentData['nombres'] . ' ' . $studentData['apellidos'],
                "Ficha personal actualizada · DNI {$dni}",
                $auditSite,
                $user['nombre'],
                'Actualizado',
                'ok',
                $ip
            );
            $this->settings->bumpVersion();
        });
    }

    public function getDetail(array $user, string $code): array
    {
        $enr = $this->enrollments->findByCode($code);
        if (!$enr) {
            throw new NotFoundException('La matrícula solicitada no existe.');
        }
        RoleMiddleware::assertScope($user, $enr['sede']);
        $enr['payments'] = $this->payments->listByEnrollment($enr['id']);
        return $enr;
    }

    public function register(array $user, array $d, string $ip): array
    {
        $dni = Validator::dni((string) ($d['dni'] ?? ''));
        $nombres = Validator::nonEmpty((string) ($d['nombres'] ?? ''), 'Nombres', 2, 80);
        $apellidos = Validator::nonEmpty((string) ($d['apellidos'] ?? ''), 'Apellidos', 2, 100);
        $tel = Validator::phone((string) ($d['tel'] ?? ''), true);
        $email = Validator::email((string) ($d['email'] ?? ''), false);
        $nac = Validator::date($d['nac'] ?? null);
        $ref = trim((string) ($d['ref'] ?? ''));
        $reft = Validator::phone((string) ($d['reft'] ?? ''), false);
        $cicloCodigo = Validator::nonEmpty((string) ($d['cycle'] ?? ''), 'Ciclo académico', 2, 40);
        $grupoId = Validator::nonEmpty((string) ($d['group'] ?? ''), 'Grupo', 2, 12);
        $metodo = (string) ($d['method'] ?? 'Depósito');
        if (!in_array($metodo, ['Transferencia', 'Yape/Plin', 'Depósito', 'Efectivo'], true)) {
            $metodo = 'Depósito';
        }
        $operacion = trim((string) ($d['op'] ?? ''));
        $descuento = round((float) ($d['discount'] ?? 0), 2);

        $code = Database::transaction(function () use (
            $user, $dni, $nombres, $apellidos, $nac, $tel, $email, $ref, $reft,
            $cicloCodigo, $grupoId, $metodo, $operacion, $descuento, $ip
        ): string {
            $grupo = $this->groups->findForUpdate($grupoId);
            if (!$grupo || !(bool) $grupo['activo']) {
                throw new NotFoundException('El grupo seleccionado no existe o está inactivo.');
            }
            if ($grupo['ciclo_codigo'] !== $cicloCodigo) {
                throw new ValidationException("El grupo {$grupoId} no pertenece al ciclo {$cicloCodigo}.");
            }
            if ($grupo['ciclo_estado'] !== 'Abierto') {
                throw new ConflictException("El ciclo {$cicloCodigo} está cerrado para nuevas matrículas.");
            }
            RoleMiddleware::assertScope($user, $grupo['sede_nombre']);

            $ciclo = $this->catalog->findCicloByCode($cicloCodigo);
            if (!$ciclo) {
                throw new NotFoundException('El ciclo académico no existe.');
            }
            $baseTotal = (float) $ciclo['monto_matricula'] + (float) $ciclo['monto_mensualidad'];
            $maxDiscount = (float) $ciclo['monto_mensualidad'];
            if ($descuento < 0 || $descuento > $maxDiscount) {
                throw new ValidationException("El descuento debe estar entre S/ 0.00 y S/ " . number_format($maxDiscount, 2) . '.');
            }
            $monto = round($baseTotal - $descuento, 2);

            $occ = $this->groups->activeOccupancy($grupoId);
            if ($occ >= (int) $grupo['capacidad']) {
                throw new ConflictException("El grupo {$grupoId} ya no tiene vacantes disponibles.");
            }

            $student = $this->students->findByDni($dni, true);
            $studentPayload = [
                'dni'           => $dni,
                'nombres'       => $nombres,
                'apellidos'     => $apellidos,
                'nacimiento'    => $nac,
                'telefono'      => $tel,
                'correo'        => $email,
                'apoderado'     => mb_substr($ref, 0, 120),
                'apoderado_tel' => $reft,
            ];

            if ($student) {
                $eid = (int) $student['id'];
                $dup = $this->enrollments->findActiveByStudentAndCycle($eid, (int) $ciclo['id']);
                if ($dup) {
                    throw new ConflictException("El estudiante ya tiene una matrícula activa en {$cicloCodigo} ({$dup['sede']} · {$dup['codigo']}).");
                }
                $this->students->updateContact($eid, $studentPayload);
            } else {
                $eid = $this->students->create($studentPayload);
            }

            $newCode = $this->settings->nextEnrollmentCode();
            $mid = $this->enrollments->create([
                'codigo'            => $newCode,
                'estudiante_id'     => $eid,
                'ciclo_id'          => (int) $ciclo['id'],
                'sede_id'           => (int) $grupo['sede_id'],
                'turno_id'          => (int) $grupo['turno_id'],
                'grupo_id'          => $grupoId,
                'descuento'         => $descuento,
                'registrado_por_id' => (int) $user['id'],
            ]);

            $opNum = $operacion !== '' ? mb_substr($operacion, 0, 30) : ('0084' . random_int(10000, 99999));
            $this->payments->create([
                'matricula_id' => $mid,
                'tipo'         => 'Matricula',
                'metodo'       => $metodo,
                'operacion'    => $opNum,
                'monto'        => $monto,
                'concepto'     => 'Derecho de matrícula + 1.ª mensualidad',
            ]);

            $this->audit->log(
                (int) $user['id'],
                'Matrícula registrada',
                'matricula',
                $newCode,
                "{$nombres} {$apellidos}",
                "{$newCode} · Grupo {$grupoId}",
                $grupo['sede_nombre'],
                $user['nombre'],
                'Pago pendiente',
                'warn',
                $ip
            );
            $this->settings->bumpVersion();
            return $newCode;
        });

        return $this->enrollments->findByCode($code);
    }

    public function transferGroup(array $user, string $code, string $targetGroupId, string $ip): array
    {
        $targetGroupId = Validator::nonEmpty($targetGroupId, 'Nuevo grupo', 2, 12);

        Database::transaction(function () use ($user, $code, $targetGroupId, $ip): void {
            $mat = $this->enrollments->findRawByCodeForUpdate($code);
            if (!$mat) {
                throw new NotFoundException('La matrícula no existe.');
            }
            if ($mat['estado'] !== 'Activa') {
                throw new ConflictException('No se puede trasladar una matrícula anulada.');
            }
            RoleMiddleware::assertScope($user, $mat['sede_nombre']);

            if ($mat['grupo_id'] === $targetGroupId) {
                throw new ValidationException('El estudiante ya pertenece a ese grupo.');
            }

            $grupo = $this->groups->findForUpdate($targetGroupId);
            if (!$grupo || !(bool) $grupo['activo']) {
                throw new NotFoundException('El grupo de destino no existe o está inactivo.');
            }
            if ((int) $grupo['ciclo_id'] !== (int) $mat['ciclo_id']) {
                throw new ValidationException('El grupo de destino corresponde a otro ciclo.');
            }
            RoleMiddleware::assertScope($user, $grupo['sede_nombre']);

            $occ = $this->groups->activeOccupancy($targetGroupId);
            if ($occ >= (int) $grupo['capacidad']) {
                throw new ConflictException("El grupo {$targetGroupId} no tiene vacantes disponibles.");
            }

            $this->enrollments->transferGroup(
                (int) $mat['id'],
                (int) $grupo['sede_id'],
                (int) $grupo['turno_id'],
                $targetGroupId
            );

            $this->audit->log(
                (int) $user['id'],
                'Traslado de grupo',
                'matricula',
                $code,
                $mat['nombres'] . ' ' . $mat['apellidos'],
                "{$code} · {$mat['grupo_id']} → {$targetGroupId}",
                $grupo['sede_nombre'],
                $user['nombre'],
                'Trasladado',
                'ok',
                $ip
            );
            $this->settings->bumpVersion();
        });

        return $this->enrollments->findByCode($code);
    }

    public function cancel(array $user, string $code, string $reason, string $ip): array
    {
        $reason = Validator::nonEmpty($reason, 'Motivo de anulación', 5, 255);

        Database::transaction(function () use ($user, $code, $reason, $ip): void {
            $mat = $this->enrollments->findRawByCodeForUpdate($code);
            if (!$mat) {
                throw new NotFoundException('La matrícula no existe.');
            }
            if ($mat['estado'] === 'Anulada') {
                throw new ConflictException('La matrícula ya se encuentra anulada.');
            }
            RoleMiddleware::assertScope($user, $mat['sede_nombre']);

            $this->enrollments->cancel((int) $mat['id'], $reason);

            $this->audit->log(
                (int) $user['id'],
                'Matrícula anulada',
                'matricula',
                $code,
                $mat['nombres'] . ' ' . $mat['apellidos'],
                "{$code} · {$reason}",
                $mat['sede_nombre'],
                $user['nombre'],
                'Vacante liberada',
                'bad',
                $ip
            );
            $this->settings->bumpVersion();
        });

        return $this->enrollments->findByCode($code);
    }
}
