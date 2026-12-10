<?php
declare(strict_types=1);

namespace Sigma\Core;

use RuntimeException;

class AppException extends RuntimeException
{
    public function __construct(string $message, int $status = 400, public readonly array $details = [])
    {
        parent::__construct($message, $status);
    }

    public function statusCode(): int
    {
        $code = $this->getCode();
        return $code >= 400 && $code < 600 ? $code : 400;
    }
}

final class ValidationException extends AppException
{
    public function __construct(string $message, array $details = [])
    {
        parent::__construct($message, 422, $details);
    }
}

final class AuthException extends AppException
{
    public function __construct(string $message = 'Tu sesión expiró. Vuelve a iniciar sesión.')
    {
        parent::__construct($message, 401);
    }
}

final class ForbiddenException extends AppException
{
    public function __construct(string $message = 'No tienes permiso para esta operación.')
    {
        parent::__construct($message, 403);
    }
}

final class NotFoundException extends AppException
{
    public function __construct(string $message = 'Recurso no encontrado.')
    {
        parent::__construct($message, 404);
    }
}

final class ConflictException extends AppException
{
    public function __construct(string $message)
    {
        parent::__construct($message, 409);
    }
}

final class TooManyRequestsException extends AppException
{
    public function __construct(string $message)
    {
        parent::__construct($message, 429);
    }
}
