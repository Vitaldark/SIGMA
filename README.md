# SIGMA–FP v2.0 · Sistema Integrado de Gestión de Matrícula y Acreditación de Pagos

Plataforma académica y financiera para **Academia Full Praxis E.I.R.L.** (Sedes **Juliaca** y **Azángaro**), diseñada con arquitectura limpia en capas sobre **PHP 8.1+**, **MySQL/MariaDB (InnoDB)** y **JavaScript ES6 modular**, lista para despliegue en **Plesk**.

## Arquitectura del Proyecto

```text
SIGMA-FP/
├── public/                 # Document Root recomendado en Plesk
│   ├── api.php             # Front Controller RESTful (/api/v1/*)
│   ├── stream.php          # Canal de notificaciones en tiempo real (SSE)
│   ├── install.php         # Instalador web único para hosting sin SSH
│   ├── index.html          # Shell SPA
│   ├── css/                # Diseño modular (tokens, base, layout, components)
│   └── js/                 # Módulos ES6 (core, components, views)
├── src/                    # Backend PSR-4 fuera del webroot público
│   ├── Core/               # Config (.env), Database (PDO), Router, Request, Response, Session, Validator
│   ├── Middleware/         # AuthMiddleware, RoleMiddleware (RBAC + ámbito), CsrfMiddleware
│   ├── Repositories/       # Consultas SQL preparadas y mapeo de entidades
│   ├── Services/           # Reglas de negocio transaccionales (RN-01, RN-02, RN-03)
│   └── Controllers/        # Controladores HTTP RESTful
├── database/
│   ├── migrations/         # Esquema normalizado 3NF y vistas SQL
│   ├── seeds/              # Semilla demo con 240 estudiantes reales
│   ├── install_plesk.sql   # Archivo único listo para importar en phpMyAdmin
│   └── migrate.php         # Ejecutor CLI de migraciones
├── deploy/                 # Guía paso a paso y script post-deploy para Plesk
└── storage/                # Logs, respaldos y comprobantes adjuntos (protegido por .htaccess)
```

## Reglas de Negocio y Seguridad Implementadas

- **RN-01 (Unicidad por DNI y ciclo)**: Restricción tanto en servicio transaccional como en MySQL (`UNIQUE KEY uq_est_ciclo_activa` con columna generada para matrículas activas).
- **RN-02 (Control estricto de vacantes)**: Bloqueo pesimista `SELECT ... FOR UPDATE` al registrar matrículas o trasladar grupos.
- **RN-03 (Matrícula vs. Habilitación)**: Solo los pagos verificados por Tesorería habilitan académicamente al estudiante y desbloquean la emisión de Constancia.
- **Edición de ficha del estudiante**: Secretaría puede actualizar los datos personales desde la ficha; la operación valida el ámbito de las matrículas activas y queda registrada en la bitácora.
- **Seguridad**:
  - Credenciales aisladas en `.env` (sin secretos en el código).
  - Token CSRF criptográfico por sesión (`X-CSRF-Token`) + `HttpOnly` / `SameSite=Lax`.
  - Protección contra fuerza bruta en login (`login_intentos`).
  - Subida segura de comprobantes (validación MIME real con `finfo`, almacenamiento fuera de `public/` y descarga autorizada por ámbito).
  - Auditoría completa en tabla `bitacora`.

## Despliegue en Plesk
Consulta la guía detallada en [`deploy/plesk-deploy.md`](deploy/plesk-deploy.md).
