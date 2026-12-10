<?php
declare(strict_types=1);

namespace Sigma\Core;

/**
 * Validaciones de dominio reutilizables para Perú / SIGMA-FP.
 */
final class Validator
{
    public static function dni(string $val): string
    {
        $dni = trim($val);
        if (!preg_match('/^\d{8}$/', $dni)) {
            throw new ValidationException('El DNI debe tener exactamente 8 dígitos numéricos.');
        }
        return $dni;
    }

    public static function phone(string $val, bool $required = true): string
    {
        $tel = preg_replace('/\s+/', '', trim($val));
        if ($tel === '' && !$required) {
            return '';
        }
        if (!preg_match('/^9\d{8}$/', $tel)) {
            throw new ValidationException('El celular debe tener 9 dígitos e iniciar en 9.');
        }
        return $tel;
    }

    public static function email(string $val, bool $required = false): string
    {
        $mail = strtolower(trim($val));
        if ($mail === '' && !$required) {
            return '';
        }
        if (!filter_var($mail, FILTER_VALIDATE_EMAIL)) {
            throw new ValidationException('El correo electrónico no tiene un formato válido.');
        }
        return $mail;
    }

    public static function nonEmpty(string $val, string $label, int $min = 1, int $max = 120): string
    {
        $clean = trim($val);
        $len = mb_strlen($clean);
        if ($len < $min) {
            throw new ValidationException("El campo «{$label}» es obligatorio (mín. {$min} caracteres).");
        }
        if ($len > $max) {
            throw new ValidationException("El campo «{$label}» excede el máximo de {$max} caracteres.");
        }
        return $clean;
    }

    public static function date(?string $val): ?string
    {
        $d = trim((string) $val);
        if ($d === '') {
            return null;
        }
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $d) || $d > date('Y-m-d')) {
            throw new ValidationException('La fecha de nacimiento no es válida.');
        }
        return $d;
    }
}
