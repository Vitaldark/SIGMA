<?php
declare(strict_types=1);

namespace Sigma\Services;

use Sigma\Core\Config;
use Sigma\Core\ConflictException;
use Sigma\Core\Database;
use Sigma\Core\NotFoundException;
use Sigma\Core\ValidationException;
use Sigma\Core\Validator;
use Sigma\Middleware\RoleMiddleware;
use Sigma\Repositories\AuditRepository;
use Sigma\Repositories\EnrollmentRepository;
use Sigma\Repositories\PaymentRepository;
use Sigma\Repositories\SettingRepository;

final class PaymentService
{
    private const ALLOWED_MIMES = [
        'image/jpeg'      => 'jpg',
        'image/png'       => 'png',
        'image/webp'      => 'webp',
        'application/pdf' => 'pdf',
    ];

    public function __construct(
        private readonly PaymentRepository $payments = new PaymentRepository(),
        private readonly EnrollmentRepository $enrollments = new EnrollmentRepository(),
        private readonly SettingRepository $settings = new SettingRepository(),
        private readonly AuditRepository $audit = new AuditRepository()
    ) {
    }

    public function verifyOrObserve(array $user, string $code, string $status, string $obs, ?int $paymentId, string $ip): void
    {
        if (!in_array($status, ['Verificado', 'Observado'], true)) {
            throw new ValidationException('Estado de pago no válido.');
        }
        $obs = trim($obs);
        if ($status === 'Observado' && mb_strlen($obs) < 5) {
            throw new ValidationException('Escribe el motivo de la observación (mín. 5 caracteres).');
        }

        Database::transaction(function () use ($user, $code, $status, $obs, $paymentId, $ip): void {
            $pago = $paymentId
                ? $this->payments->findByIdForUpdate($paymentId)
                : $this->payments->findLatestByEnrollmentCodeForUpdate($code);

            if (!$pago) {
                throw new NotFoundException('El comprobante o matrícula no existe.');
            }
            if ($pago['matricula_estado'] !== 'Activa') {
                throw new ConflictException('No se puede procesar pagos de una matrícula anulada.');
            }
            RoleMiddleware::assertScope($user, $pago['sede']);

            $studentFullName = $pago['nombres'] . ' ' . $pago['apellidos'];
            if ($status === 'Verificado') {
                $this->payments->markVerified((int) $pago['id'], (int) $user['id'], $user['nombre']);
                $this->audit->log(
                    (int) $user['id'],
                    'Pago verificado',
                    'pago',
                    (string) $pago['id'],
                    $studentFullName,
                    $pago['matricula_codigo'] . ' · Operación ' . $pago['operacion'],
                    $pago['sede'],
                    $user['nombre'],
                    'Habilitada',
                    'ok',
                    $ip
                );
            } else {
                $this->payments->markObserved((int) $pago['id'], mb_substr($obs, 0, 255));
                $this->audit->log(
                    (int) $user['id'],
                    'Comprobante observado',
                    'pago',
                    (string) $pago['id'],
                    $studentFullName,
                    $pago['matricula_codigo'] . ' · ' . $obs,
                    $pago['sede'],
                    $user['nombre'],
                    'No habilitada',
                    'bad',
                    $ip
                );
            }
            $this->settings->bumpVersion();
        });
    }

    public function addPayment(array $user, string $code, array $data, string $ip): array
    {
        $tipo = (string) ($data['type'] ?? 'Mensualidad');
        if (!in_array($tipo, ['Matricula', 'Mensualidad', 'Otro'], true)) {
            $tipo = 'Mensualidad';
        }
        $metodo = (string) ($data['method'] ?? 'Depósito');
        if (!in_array($metodo, ['Transferencia', 'Yape/Plin', 'Depósito', 'Efectivo'], true)) {
            $metodo = 'Depósito';
        }
        $op = Validator::nonEmpty((string) ($data['op'] ?? ''), 'Número de operación', 3, 30);
        $concepto = Validator::nonEmpty((string) ($data['concept'] ?? ''), 'Concepto', 3, 140);
        $monto = round((float) ($data['amount'] ?? 0), 2);
        if ($monto <= 0 || $monto > 5000) {
            throw new ValidationException('El monto del pago debe ser mayor a S/ 0.00.');
        }

        Database::transaction(function () use ($user, $code, $tipo, $metodo, $op, $concepto, $monto, $ip): void {
            $mat = $this->enrollments->findRawByCodeForUpdate($code);
            if (!$mat) {
                throw new NotFoundException('La matrícula no existe.');
            }
            if ($mat['estado'] !== 'Activa') {
                throw new ConflictException('No se pueden registrar pagos en una matrícula anulada.');
            }
            RoleMiddleware::assertScope($user, $mat['sede_nombre']);

            $pid = $this->payments->create([
                'matricula_id' => (int) $mat['id'],
                'tipo'         => $tipo,
                'metodo'       => $metodo,
                'operacion'    => $op,
                'monto'        => $monto,
                'concepto'     => $concepto,
            ]);

            $this->audit->log(
                (int) $user['id'],
                'Pago registrado',
                'pago',
                (string) $pid,
                $mat['nombres'] . ' ' . $mat['apellidos'],
                "{$code} · {$concepto} (Op. {$op})",
                $mat['sede_nombre'],
                $user['nombre'],
                'Pendiente de verificación',
                'warn',
                $ip
            );
            $this->settings->bumpVersion();
        });

        return $this->enrollments->findByCode($code);
    }

    public function uploadReceipt(array $user, int $paymentId, ?array $file, ?string $newOp, string $ip): string
    {
        if (!$file || ($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
            throw new ValidationException('Adjunta un archivo de comprobante válido (JPG, PNG, WEBP o PDF).');
        }
        $maxBytes = Config::getInt('UPLOAD_MAX_BYTES', 5242880);
        if ((int) ($file['size'] ?? 0) > $maxBytes) {
            throw new ValidationException('El comprobante supera el tamaño máximo permitido de 5 MB.');
        }

        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->file($file['tmp_name']) ?: '';
        if (!isset(self::ALLOWED_MIMES[$mime])) {
            throw new ValidationException('Formato no permitido. Solo se aceptan imágenes JPG, PNG, WEBP o PDF.');
        }

        $ext = self::ALLOWED_MIMES[$mime];
        $safeName = 'comp_' . $paymentId . '_' . bin2hex(random_bytes(8)) . '.' . $ext;
        $uploadDir = Config::basePath('storage/uploads');
        if (!is_dir($uploadDir)) {
            mkdir($uploadDir, 0755, true);
        }
        $dest = $uploadDir . '/' . $safeName;
        if (!move_uploaded_file($file['tmp_name'], $dest)) {
            throw new ValidationException('No se pudo almacenar el comprobante en el servidor.');
        }

        Database::transaction(function () use ($user, $paymentId, $safeName, $newOp, $ip): void {
            $pago = $this->payments->findByIdForUpdate($paymentId);
            if (!$pago) {
                throw new NotFoundException('El pago indicado no existe.');
            }
            RoleMiddleware::assertScope($user, $pago['sede']);

            $this->payments->attachReceipt($paymentId, $safeName, $newOp ? trim($newOp) : null);
            $this->audit->log(
                (int) $user['id'],
                'Comprobante adjuntado',
                'pago',
                (string) $paymentId,
                $pago['nombres'] . ' ' . $pago['apellidos'],
                $pago['matricula_codigo'] . ' · Archivo ' . $safeName,
                $pago['sede'],
                $user['nombre'],
                'En revisión',
                'warn',
                $ip
            );
            $this->settings->bumpVersion();
        });

        return $safeName;
    }

    public function resolveReceiptPath(array $user, int $paymentId): array
    {
        $pago = Database::transaction(fn() => $this->payments->findByIdForUpdate($paymentId));
        if (!$pago || empty($pago['comprobante_archivo'])) {
            throw new NotFoundException('Comprobante no encontrado.');
        }
        RoleMiddleware::assertScope($user, $pago['sede']);

        $file = basename((string) $pago['comprobante_archivo']);
        $path = Config::basePath('storage/uploads/' . $file);
        if (!is_file($path)) {
            throw new NotFoundException('El archivo físico del comprobante no existe.');
        }
        $ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
        $mime = match ($ext) {
            'jpg', 'jpeg' => 'image/jpeg',
            'png'         => 'image/png',
            'webp'        => 'image/webp',
            'pdf'         => 'application/pdf',
            default       => 'application/octet-stream',
        };
        return ['path' => $path, 'mime' => $mime, 'name' => $file];
    }
}
