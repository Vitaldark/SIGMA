-- SIGMA-FP v2.0 · Migración 001: Esquema relacional normalizado (MySQL 8.0+ / MariaDB 10.4+, InnoDB, utf8mb4)
SET NAMES utf8mb4;
SET time_zone = '-05:00';

CREATE TABLE IF NOT EXISTS migraciones (
  id INT AUTO_INCREMENT PRIMARY KEY,
  archivo VARCHAR(120) NOT NULL UNIQUE,
  ejecutada_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ajustes (
  clave VARCHAR(50) PRIMARY KEY,
  valor TEXT NOT NULL,
  actualizado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sedes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  codigo CHAR(1) NOT NULL UNIQUE,
  nombre VARCHAR(40) NOT NULL UNIQUE,
  direccion VARCHAR(160) NOT NULL DEFAULT '',
  activo TINYINT(1) NOT NULL DEFAULT 1,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS turnos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  codigo CHAR(1) NOT NULL UNIQUE,
  nombre VARCHAR(40) NOT NULL UNIQUE,
  horario VARCHAR(60) NOT NULL DEFAULT '',
  activo TINYINT(1) NOT NULL DEFAULT 1,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ciclos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  codigo VARCHAR(40) NOT NULL UNIQUE,
  nombre VARCHAR(80) NOT NULL,
  estado ENUM('Abierto','Cerrado') NOT NULL DEFAULT 'Abierto',
  monto_matricula DECIMAL(8,2) NOT NULL DEFAULT 100.00,
  monto_mensualidad DECIMAL(8,2) NOT NULL DEFAULT 350.00,
  fecha_inicio DATE NULL,
  fecha_fin DATE NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS usuarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(120) NOT NULL,
  email VARCHAR(120) NOT NULL UNIQUE,
  perfil ENUM('Secretaría','Tesorería','Dirección','Administrador') NOT NULL,
  sede_id INT NULL,
  ambito VARCHAR(40) NOT NULL DEFAULT 'Ambas sedes',
  activo TINYINT(1) NOT NULL DEFAULT 1,
  pass_hash VARCHAR(255) NOT NULL,
  debe_cambiar_clave TINYINT(1) NOT NULL DEFAULT 0,
  ultimo_acceso DATETIME NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY ix_usuarios_perfil (perfil, activo),
  CONSTRAINT fk_usu_sede FOREIGN KEY (sede_id) REFERENCES sedes(id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS grupos (
  id VARCHAR(12) PRIMARY KEY,
  ciclo_id INT NOT NULL,
  sede_id INT NOT NULL,
  turno_id INT NOT NULL,
  capacidad SMALLINT UNSIGNED NOT NULL,
  activo TINYINT(1) NOT NULL DEFAULT 1,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_grupos_filtro (ciclo_id, sede_id, turno_id),
  CONSTRAINT ck_grupos_cap CHECK (capacidad BETWEEN 1 AND 200),
  CONSTRAINT fk_gru_ciclo FOREIGN KEY (ciclo_id) REFERENCES ciclos(id) ON UPDATE CASCADE,
  CONSTRAINT fk_gru_sede FOREIGN KEY (sede_id) REFERENCES sedes(id) ON UPDATE CASCADE,
  CONSTRAINT fk_gru_turno FOREIGN KEY (turno_id) REFERENCES turnos(id) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS estudiantes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  dni CHAR(8) NOT NULL UNIQUE,
  nombres VARCHAR(80) NOT NULL,
  apellidos VARCHAR(100) NOT NULL,
  nacimiento DATE NULL,
  telefono VARCHAR(15) NOT NULL,
  correo VARCHAR(120) NOT NULL DEFAULT '',
  apoderado VARCHAR(120) NOT NULL DEFAULT '',
  apoderado_tel VARCHAR(15) NOT NULL DEFAULT '',
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY ix_est_nombre (apellidos, nombres)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS matriculas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  codigo VARCHAR(20) NOT NULL UNIQUE,
  estudiante_id INT NOT NULL,
  ciclo_id INT NOT NULL,
  sede_id INT NOT NULL,
  turno_id INT NOT NULL,
  grupo_id VARCHAR(12) NOT NULL,
  descuento DECIMAL(8,2) NOT NULL DEFAULT 0.00,
  estado ENUM('Activa','Anulada') NOT NULL DEFAULT 'Activa',
  activo_unico TINYINT AS (CASE WHEN estado = 'Activa' THEN 1 ELSE NULL END) STORED,
  motivo_anulacion VARCHAR(255) NOT NULL DEFAULT '',
  registrado_por_id INT NULL,
  registrada_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizada_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_est_ciclo_activa (estudiante_id, ciclo_id, activo_unico),
  KEY ix_mat_grupo_estado (grupo_id, estado),
  KEY ix_mat_ciclo_sede (ciclo_id, sede_id, estado),
  KEY ix_mat_fecha (registrada_en),
  CONSTRAINT fk_mat_est FOREIGN KEY (estudiante_id) REFERENCES estudiantes(id) ON UPDATE CASCADE,
  CONSTRAINT fk_mat_ciclo FOREIGN KEY (ciclo_id) REFERENCES ciclos(id) ON UPDATE CASCADE,
  CONSTRAINT fk_mat_sede FOREIGN KEY (sede_id) REFERENCES sedes(id) ON UPDATE CASCADE,
  CONSTRAINT fk_mat_turno FOREIGN KEY (turno_id) REFERENCES turnos(id) ON UPDATE CASCADE,
  CONSTRAINT fk_mat_gru FOREIGN KEY (grupo_id) REFERENCES grupos(id) ON UPDATE CASCADE,
  CONSTRAINT fk_mat_usu FOREIGN KEY (registrado_por_id) REFERENCES usuarios(id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pagos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  matricula_id INT NOT NULL,
  tipo ENUM('Matricula','Mensualidad','Otro') NOT NULL DEFAULT 'Matricula',
  metodo ENUM('Transferencia','Yape/Plin','Depósito','Efectivo') NOT NULL DEFAULT 'Depósito',
  operacion VARCHAR(30) NOT NULL,
  monto DECIMAL(8,2) NOT NULL,
  concepto VARCHAR(140) NOT NULL,
  comprobante_archivo VARCHAR(255) NULL,
  fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  estado ENUM('Pendiente','Verificado','Observado') NOT NULL DEFAULT 'Pendiente',
  observacion VARCHAR(255) NOT NULL DEFAULT '',
  verificado_por_id INT NULL,
  verificado_por_nombre VARCHAR(120) NOT NULL DEFAULT '',
  verificado_en DATETIME NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY ix_pag_matricula (matricula_id, id),
  KEY ix_pag_estado (estado, fecha),
  KEY ix_pag_op (operacion),
  CONSTRAINT fk_pag_mat FOREIGN KEY (matricula_id) REFERENCES matriculas(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_pag_verif FOREIGN KEY (verificado_por_id) REFERENCES usuarios(id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bitacora (
  id INT AUTO_INCREMENT PRIMARY KEY,
  fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  usuario_id INT NULL,
  movimiento VARCHAR(60) NOT NULL,
  entidad VARCHAR(30) NOT NULL DEFAULT 'sistema',
  entidad_id VARCHAR(40) NOT NULL DEFAULT '',
  estudiante VARCHAR(160) NOT NULL DEFAULT '',
  detalle VARCHAR(255) NOT NULL DEFAULT '',
  sede VARCHAR(40) NOT NULL DEFAULT 'Institucional',
  responsable VARCHAR(120) NOT NULL,
  resultado VARCHAR(50) NOT NULL DEFAULT '',
  tono ENUM('ok','warn','bad') NOT NULL DEFAULT 'ok',
  ip_origen VARCHAR(45) NOT NULL DEFAULT '',
  KEY ix_bit_fecha (fecha),
  KEY ix_bit_entidad (entidad, entidad_id),
  CONSTRAINT fk_bit_usu FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS login_intentos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(120) NOT NULL,
  ip VARCHAR(45) NOT NULL,
  intentos SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  bloqueado_hasta DATETIME NULL,
  actualizado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_login_email_ip (email, ip)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO ajustes (clave, valor) VALUES
  ('version', '1'),
  ('next_code', '1'),
  ('respaldo', '{"at":"","name":"Sin respaldos","size":"—"}');
