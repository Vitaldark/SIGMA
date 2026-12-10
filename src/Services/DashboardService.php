<?php
declare(strict_types=1);

namespace Sigma\Services;

use Sigma\Core\Config;
use Sigma\Repositories\AuditRepository;
use Sigma\Repositories\CatalogRepository;
use Sigma\Repositories\EnrollmentRepository;
use Sigma\Repositories\GroupRepository;
use Sigma\Repositories\SettingRepository;
use Sigma\Repositories\UserRepository;

final class DashboardService
{
    public function __construct(
        private readonly CatalogRepository $catalog = new CatalogRepository(),
        private readonly GroupRepository $groups = new GroupRepository(),
        private readonly EnrollmentRepository $enrollments = new EnrollmentRepository(),
        private readonly UserRepository $users = new UserRepository(),
        private readonly AuditRepository $audit = new AuditRepository(),
        private readonly SettingRepository $settings = new SettingRepository()
    ) {
    }

    public function buildState(array $user, ?string $ciclo = null): array
    {
        $cat = $this->catalog->all();
        $activeCycle = $ciclo && $ciclo !== '' ? $ciclo : ($cat['ciclos'][0] ?? '2026-II');
        $isAdmin = $user['perfil'] === 'Administrador';
        $scope = $isAdmin ? null : $user['ambito'];

        return [
            'activeCycle' => $activeCycle,
            'catalog'     => $cat,
            'groups'      => $this->groups->all($activeCycle),
            'enr'         => $this->enrollments->allForCycle($activeCycle, $scope),
            'users'       => $isAdmin ? $this->users->allPublic() : [],
            'backup'      => $this->settings->getBackupInfo(),
            'log'         => $this->audit->recent($isAdmin ? 120 : 60, $scope),
            'version'     => $this->settings->version(),
            'cfg'         => [
                'reset' => Config::getBool('ALLOW_DEMO_RESET', false),
                'env'   => Config::get('APP_ENV', 'production'),
            ],
        ];
    }

    public function version(): int
    {
        return $this->settings->version();
    }
}
