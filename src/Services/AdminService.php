<?php
declare(strict_types=1);

namespace Sigma\Services;

use Sigma\Core\Config;
use Sigma\Core\ConflictException;
use Sigma\Core\Database;
use Sigma\Core\ForbiddenException;
use Sigma\Core\NotFoundException;
use Sigma\Core\ValidationException;
use Sigma\Core\Validator;
use Sigma\Repositories\AuditRepository;
use Sigma\Repositories\CatalogRepository;
use Sigma\Repositories\EnrollmentRepository;
use Sigma\Repositories\GroupRepository;
use Sigma\Repositories\SettingRepository;
use Sigma\Repositories\UserRepository;

final class AdminService
{
    private const PERFILES = ['Secretaría', 'Tesorería', 'Dirección', 'Administrador'];

    public function __construct(
        private readonly UserRepository $users = new UserRepository(),
        private readonly CatalogRepository $catalog = new CatalogRepository(),
        private readonly GroupRepository $groups = new GroupRepository(),
        private readonly EnrollmentRepository $enrollments = new EnrollmentRepository(),
        private readonly SettingRepository $settings = new SettingRepository(),
        private readonly AuditRepository $audit = new AuditRepository()
    ) {
    }

    public function saveUser(array $actor, array $data, ?int $targetId, string $ip): array
    {
        $nombre = Validator::nonEmpty((string) ($data['name'] ?? ''), 'Nombres y apellidos', 3, 120);
        $perfil = (string) ($data['perfil'] ?? '');
        $scope = (string) ($data['scope'] ?? '');
        if (!in_array($perfil, self::PERFILES, true)) {
            throw new ValidationException('Perfil de usuario no válido.');
        }

        $cat = $this->catalog->all();
        $allowedScopes = array_merge(['Ambas sedes', 'Institucional'], $cat['sedes']);
        if (!in_array($scope, $allowedScopes, true)) {
            throw new ValidationException('Ámbito de sede no válido.');
        }

        $sedeRow = $this->catalog->findSedeByName($scope);
        $sedeId = $sedeRow ? (int) $sedeRow['id'] : null;

        return Database::transaction(function () use ($actor, $targetId, $nombre, $perfil, $sedeId, $scope, $data, $ip): array {
            if ($targetId !== null) {
                $existing = $this->users->findById($targetId);
                if (!$existing) {
                    throw new NotFoundException('Usuario no encontrado.');
                }
                $activo = $targetId === (int) $actor['id'] ? true : (bool) ($data['active'] ?? $existing['activo']);
                $this->users->update($targetId, $nombre, $perfil, $sedeId, $scope, $activo);
                $this->audit->log(
                    (int) $actor['id'],
                    'Usuario actualizado',
                    'usuario',
                    (string) $targetId,
                    $nombre,
                    "{$existing['email']} · {$perfil} ({$scope})",
                    'Institucional',
                    $actor['nombre'],
                    $activo ? 'Activo' : 'Suspendido',
                    $activo ? 'ok' : 'warn',
                    $ip
                );
                $this->settings->bumpVersion();
                return UserRepository::toPublic($this->users->findById($targetId));
            }

            $email = strtolower(trim((string) ($data['email'] ?? '')));
            if (!preg_match('/^[a-z0-9._-]+@fullpraxis\.edu\.pe$/', $email)) {
                throw new ValidationException('El correo institucional debe terminar en @fullpraxis.edu.pe.');
            }
            if ($this->users->findByEmail($email)) {
                throw new ConflictException('Ya existe un usuario registrado con ese correo.');
            }

            $rawPass = (string) ($data['password'] ?? '');
            if ($rawPass !== '' && mb_strlen($rawPass) < 8) {
                throw new ValidationException('La contraseña inicial debe tener al menos 8 caracteres.');
            }
            $initialPass = $rawPass !== '' ? $rawPass : Config::get('DEMO_DEFAULT_PASS', 'Sigma2026');
            $hash = password_hash($initialPass, PASSWORD_DEFAULT);

            $newId = $this->users->create($nombre, $email, $perfil, $sedeId, $scope, $hash, true);
            $this->audit->log(
                (int) $actor['id'],
                'Usuario creado',
                'usuario',
                (string) $newId,
                $nombre,
                "{$email} · {$perfil} ({$scope})",
                'Institucional',
                $actor['nombre'],
                'Activo',
                'ok',
                $ip
            );
            $this->settings->bumpVersion();
            return UserRepository::toPublic($this->users->findById($newId));
        });
    }

    public function resetUserPassword(array $actor, int $targetId, string $newPass, string $ip): void
    {
        if (mb_strlen($newPass) < 8) {
            throw new ValidationException('La contraseña temporal debe tener al menos 8 caracteres.');
        }
        $target = $this->users->findById($targetId);
        if (!$target) {
            throw new NotFoundException('Usuario no encontrado.');
        }
        $hash = password_hash($newPass, PASSWORD_DEFAULT);
        $this->users->updatePassword($targetId, $hash, true);
        $this->audit->log(
            (int) $actor['id'],
            'Clave restablecida',
            'usuario',
            (string) $targetId,
            $target['nombre'],
            $target['email'],
            'Institucional',
            $actor['nombre'],
            'Cambio requerido',
            'warn',
            $ip
        );
        $this->settings->bumpVersion();
    }

    public function addCatalog(array $actor, string $type, array $data, string $ip): void
    {
        $val = Validator::nonEmpty((string) ($data['value'] ?? ''), 'Valor', 2, 40);
        Database::transaction(function () use ($actor, $type, $val, $data, $ip): void {
            if ($type === 'ciclos') {
                if ($this->catalog->findCicloByCode($val)) {
                    throw new ConflictException("El ciclo {$val} ya existe.");
                }
                $nombre = trim((string) ($data['name'] ?? ("Ciclo {$val}")));
                $mat = max(0, (float) ($data['montoMatricula'] ?? 100));
                $men = max(0, (float) ($data['montoMensualidad'] ?? 350));
                $this->catalog->addCiclo($val, $nombre, $mat, $men);
            } elseif ($type === 'sedes') {
                if ($this->catalog->findSedeByName($val)) {
                    throw new ConflictException("La sede {$val} ya existe.");
                }
                $this->catalog->addSede($val);
            } elseif ($type === 'turnos') {
                if ($this->catalog->findTurnoByName($val)) {
                    throw new ConflictException("El turno {$val} ya existe.");
                }
                $horario = trim((string) ($data['horario'] ?? ''));
                $this->catalog->addTurno($val, $horario);
            } else {
                throw new ValidationException('Tipo de catálogo no válido.');
            }

            $this->audit->log(
                (int) $actor['id'],
                'Catálogo actualizado',
                'catalogo',
                $type,
                $val,
                "Agregado en {$type}",
                'Institucional',
                $actor['nombre'],
                'Registrado',
                'ok',
                $ip
            );
            $this->settings->bumpVersion();
        });
    }

    public function removeCatalog(array $actor, string $type, string $value, string $ip): void
    {
        Database::transaction(function () use ($actor, $type, $value, $ip): void {
            $cat = $this->catalog->all();
            if ($type === 'ciclos') {
                if (count($cat['ciclosDetail']) <= 1) {
                    throw new ValidationException('Debe permanecer al menos un ciclo académico.');
                }
                if ($this->catalog->isCicloInUse($value)) {
                    throw new ConflictException("El ciclo «{$value}» tiene grupos o matrículas asociadas y no se puede eliminar.");
                }
                $this->catalog->deleteCiclo($value);
            } elseif ($type === 'sedes') {
                if (count($cat['sedes']) <= 1) {
                    throw new ValidationException('Debe permanecer al menos una sede.');
                }
                if ($this->catalog->isSedeInUse($value)) {
                    throw new ConflictException("La sede «{$value}» está en uso por grupos y no se puede eliminar.");
                }
                $this->catalog->deleteSede($value);
            } elseif ($type === 'turnos') {
                if (count($cat['turnos']) <= 1) {
                    throw new ValidationException('Debe permanecer al menos un turno.');
                }
                if ($this->catalog->isTurnoInUse($value)) {
                    throw new ConflictException("El turno «{$value}» está en uso por grupos y no se puede eliminar.");
                }
                $this->catalog->deleteTurno($value);
            } else {
                throw new ValidationException('Tipo de catálogo no válido.');
            }

            $this->audit->log(
                (int) $actor['id'],
                'Catálogo depurado',
                'catalogo',
                $type,
                $value,
                "Eliminado de {$type}",
                'Institucional',
                $actor['nombre'],
                'Eliminado',
                'warn',
                $ip
            );
            $this->settings->bumpVersion();
        });
    }

    public function toggleCicloStatus(array $actor, string $codigo, string $estado, string $ip): void
    {
        if (!in_array($estado, ['Abierto', 'Cerrado'], true)) {
            throw new ValidationException('Estado de ciclo no válido.');
        }
        $c = $this->catalog->findCicloByCode($codigo);
        if (!$c) {
            throw new NotFoundException('Ciclo no encontrado.');
        }
        $this->catalog->setCicloStatus($codigo, $estado);
        $this->audit->log(
            (int) $actor['id'],
            'Estado de ciclo actualizado',
            'ciclo',
            $codigo,
            $codigo,
            "Ciclo marcado como {$estado}",
            'Institucional',
            $actor['nombre'],
            $estado,
            $estado === 'Abierto' ? 'ok' : 'warn',
            $ip
        );
        $this->settings->bumpVersion();
    }

    public function createBackup(array $actor, string $ip): array
    {
        $payload = [
            'sistema'  => 'SIGMA-FP v2.0',
            'generado' => date('c'),
            'autor'    => $actor['email'],
            'catalog'  => $this->catalog->all(),
            'groups'   => $this->groups->all(),
            'users'    => $this->users->allPublic(),
            'enr'      => $this->enrollments->allForCycle(),
            'log'      => $this->audit->recent(500),
        ];

        $json = json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
        $name = 'SIGMA_FP_' . date('Ymd_His');
        $dir = Config::basePath('storage/backups');
        if (!is_dir($dir)) {
            mkdir($dir, 0755, true);
        }
        file_put_contents($dir . '/' . $name . '.json', $json);

        $sizeKb = number_format(strlen($json) / 1024, 1, ',', '') . ' KB';
        $meta = ['at' => date('Y-m-d\TH:i'), 'name' => $name, 'size' => $sizeKb];
        $this->settings->set('respaldo', json_encode($meta, JSON_UNESCAPED_UNICODE));

        $this->audit->log(
            (int) $actor['id'],
            'Respaldo generado',
            'sistema',
            $name,
            $actor['nombre'],
            "{$name}.json · {$sizeKb}",
            'Institucional',
            $actor['nombre'],
            'Completado',
            'ok',
            $ip
        );
        $this->settings->bumpVersion();

        return ['meta' => $meta, 'filename' => $name . '.json', 'content' => $payload];
    }

    public function resetDemoData(array $actor, string $ip): void
    {
        if (!Config::getBool('ALLOW_DEMO_RESET', false)) {
            throw new ForbiddenException('El restablecimiento de demostración está deshabilitado en este entorno.');
        }

        $pdo = Database::connection();
        $seedFile = Config::basePath('database/seeds/demo_seed.sql');
        if (!is_file($seedFile)) {
            throw new NotFoundException('No se encontró el archivo semilla demo_seed.sql.');
        }
        $raw = file_get_contents($seedFile);
        $clean = preg_replace('/^\s*--.*$/m', '', $raw);
        foreach (preg_split('/;\s*(?:\r?\n|$)/', $clean) as $stmt) {
            $stmt = trim($stmt);
            if ($stmt !== '') {
                $pdo->exec($stmt);
            }
        }
        $hash = password_hash(Config::get('DEMO_DEFAULT_PASS', 'Sigma2026'), PASSWORD_DEFAULT);
        $pdo->prepare('UPDATE usuarios SET pass_hash = ?')->execute([$hash]);
        $this->audit->log(
            (int) $actor['id'],
            'Datos restablecidos',
            'sistema',
            'demo',
            $actor['nombre'],
            'Restablecimiento completo de entorno demo',
            'Institucional',
            $actor['nombre'],
            'Reiniciado',
            'warn',
            $ip
        );
        $this->settings->bumpVersion();
    }
}
