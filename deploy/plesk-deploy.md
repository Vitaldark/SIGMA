# Guía de Despliegue en Plesk (PHP 8.2+ & MySQL/MariaDB)

## 1. Elección tecnológica para Plesk
Para entornos **Plesk Obsidian** (Linux o Windows), la arquitectura más robusta, compatible y libre de fricciones es:
- **Base de datos SQL**: **MySQL 8.0+ o MariaDB 10.6+** (motor `InnoDB`, codificación `utf8mb4_unicode_ci`). Plesk la gestiona de forma nativa con copias automáticas, phpMyAdmin integrado y soporte transaccional ACID (`SELECT ... FOR UPDATE`) para control estricto de vacantes y duplicidad de matrículas.
- **Backend**: **PHP 8.1 / 8.2 / 8.3 (FPM)** con arquitectura en capas PSR-4 (`Core`, `Middleware`, `Repositories`, `Services`, `Controllers`) sin dependencias externas obligatorias.
- **Frontend**: **SPA modular ES6 nativo** (sin paso de compilación requerido en el servidor).

---

## 2. Preparación de la Base de Datos en Plesk
1. En Plesk, ve a **Sitios web y dominios → Bases de datos → Añadir base de datos**.
2. Crea la base de datos (ejemplo: `lapreperu_sigmafp`) y un usuario con todos los privilegios (ejemplo: `lapreperu_adminsigma`) con una contraseña robusta.
3. Anota el **host** (`127.0.0.1` o `localhost`), nombre de BD, usuario y contraseña.

---

## 3. Subida del proyecto y configuración de Document Root
### Opción A: Con Git en Plesk (Recomendado)
1. En **Sitios web y dominios → Git**, conecta tu repositorio.
2. Configura las acciones adicionales de despliegue ejecutando `bash deploy/plesk-post-deploy.sh`.

### Opción B: Subida manual (ZIP / FTP)
1. Sube el contenido completo del proyecto a `/httpdocs` (incluyendo `src/`, `database/`, `public/`, `storage/`, `.env.example`, `.htaccess`).

### Configuración del Document Root (Seguridad)
- **Recomendado**: En **Configuración de hosting**, cambia la **Raíz de documentos** de `httpdocs` a **`httpdocs/public`**. Con esto, `src/`, `database/`, `storage/` y `.env` quedan físicamente fuera del alcance web.
- **Alternativa si no puedes cambiar la raíz**: Déjala en `httpdocs`. El archivo `.htaccess` en la raíz bloquea `src/`, `database/`, `storage/`, `deploy/`, `.env` y redirige internamente hacia `public/`.

---

## 4. Archivo de entorno (`.env`)
Copia `.env.example` a `.env` en la raíz del proyecto (`httpdocs/.env`) y edita los valores reales:

```ini
APP_ENV=production
APP_DEBUG=false
APP_TIMEZONE=America/Lima
APP_URL=https://tudominio.com

DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=lapreperu_sigmafp
DB_USER=lapreperu_adminsigma
DB_PASS=TU_CONTRASEÑA_SEGURA

SESSION_SECURE=auto
ALLOW_DEMO_RESET=false
LOGIN_MAX_ATTEMPTS=5
LOGIN_LOCKOUT_MINUTES=15
```

> ⚠️ **Importante**: En producción mantén `APP_DEBUG=false` y `ALLOW_DEMO_RESET=false`.

---

## 5. Inicialización del esquema SQL (elige 1 método)

> **Fuente del esquema actual:** usa las migraciones de `database/migrations/` o el instalador indicado a continuación. No importes `database/schema.sql` para una instalación nueva: es un esquema simplificado anterior y no coincide con las tablas que usa la aplicación actual. Elige un solo método de instalación; no combines métodos ni cargues la semilla demo en producción.

### Método 1: Vía SSH (CLI)
```bash
# Solo estructura y vistas (producción limpia):
php database/migrate.php

# Con datos de demostración (240 estudiantes, 6 grupos, 5 usuarios):
php database/migrate.php --seed
```

### Método 2: Vía phpMyAdmin en Plesk (sin SSH)
1. Abre **Bases de datos → phpMyAdmin** sobre tu BD.
2. Ve a la pestaña **Importar** y selecciona el archivo `database/install_plesk.sql` (incluye esquema 3NF, vistas y datos demo) o `database/migrations/001_initial_schema.sql` + `002_views_and_procs.sql` para producción limpia.

### Método 3: Asistente web único (`/install.php`)
1. Tras subir los archivos y configurar `.env`, abre `https://tudominio.com/install.php`.
2. Elige **Instalación limpia** o **Con datos de demostración** y define la contraseña del Administrador.
3. El asistente creará `storage/installed.lock` y bloqueará el instalador automáticamente (opcionalmente elimina `public/install.php` después).

---

## 6. Ajustes recomendados en Plesk (PHP, SSL y SSE)
1. **PHP**: En **Configuración de PHP**, selecciona **PHP 8.2** o **8.3 (FPM servido por Apache o nginx)**. Extensiones requeridas: `pdo_mysql`, `mbstring`, `fileinfo`, `json`.
2. **SSL/TLS**: Activa **Let's Encrypt** y marca **Redireccionamiento permanente de HTTP a HTTPS (301)**.
3. **Tiempo real (SSE `stream.php`)**:
   - El backend ya envía `X-Accel-Buffering: no` y `Cache-Control: no-cache, no-transform`.
   - Si usas nginx como proxy inverso en Plesk y notas retrasos en las notificaciones en vivo, agrega en **Configuración de Apache y nginx → Directivas adicionales de nginx**:
     ```nginx
     location ~ ^/stream\.php$ {
         proxy_buffering off;
         gzip off;
     }
     ```
4. **Permisos de escritura**: Asegúrate de que el usuario del sitio en Plesk tenga permisos de escritura en `storage/logs`, `storage/backups` y `storage/uploads`.

---

## 7. Verificación Post-Despliegue y Tareas Programadas
1. Comprueba el estado del sistema y base de datos en:
   `https://tudominio.com/api/v1/health`
   Debe responder `{"status":"ok","database":"connected",...}`.
2. Comprueba el inicio de sesión y los flujos principales con las cuentas y permisos adecuados antes de habilitar el sistema para usuarios.
3. Configura en Plesk una copia de seguridad programada de la base de datos y de los archivos del sitio, incluyendo `storage/uploads/`.

## 8. Alcance y recuperación de respaldos

El botón **Generar respaldo** del módulo **Seguridad y administración** crea un JSON operativo en `storage/backups/` y descarga una copia. Es útil como exportación complementaria, pero **no es una copia completa de la base de datos ni tiene una función de restauración**: no conserva el historial íntegro de pagos ni el contenido de los comprobantes adjuntos.

Para recuperación ante pérdida de datos:
1. Conserva copias programadas de la base de datos y de `storage/uploads/` mediante Plesk u otra herramienta de respaldo administrada.
2. Guarda las copias fuera del servidor y restringe su acceso, ya que pueden contener datos personales y comprobantes.
3. Prueba periódicamente la restauración en un entorno separado y verifica que la aplicación pueda consultar matrículas, pagos y comprobantes.
