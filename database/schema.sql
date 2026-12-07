-- SIGMA-FP · Esquema MySQL/MariaDB (utf8mb4, InnoDB)
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS=0;
DROP TABLE IF EXISTS bitacora, pagos, matriculas, estudiantes, grupos, catalogo, usuarios, ajustes;
SET FOREIGN_KEY_CHECKS=1;

CREATE TABLE ajustes (
  clave VARCHAR(40) PRIMARY KEY,
  valor TEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE usuarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(120) NOT NULL,
  email VARCHAR(120) NOT NULL UNIQUE,
  perfil ENUM('Secretaría','Tesorería','Dirección','Administrador') NOT NULL,
  ambito VARCHAR(30) NOT NULL DEFAULT 'Ambas sedes',
  activo TINYINT(1) NOT NULL DEFAULT 1,
  pass_hash VARCHAR(255) NOT NULL DEFAULT '',
  ultimo_acceso DATETIME NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE catalogo (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tipo ENUM('ciclos','sedes','turnos') NOT NULL,
  valor VARCHAR(40) NOT NULL,
  UNIQUE KEY uq_cat (tipo, valor)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE grupos (
  id VARCHAR(10) PRIMARY KEY,
  sede VARCHAR(40) NOT NULL,
  turno VARCHAR(40) NOT NULL,
  capacidad SMALLINT UNSIGNED NOT NULL,
  CONSTRAINT ck_cap CHECK (capacidad BETWEEN 1 AND 200)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE estudiantes (            -- RF-01: registro único para ambas sedes
  id INT AUTO_INCREMENT PRIMARY KEY,
  dni CHAR(8) NOT NULL UNIQUE,
  nombres VARCHAR(80) NOT NULL,
  apellidos VARCHAR(100) NOT NULL,
  nacimiento DATE NULL,
  telefono VARCHAR(15) NOT NULL,
  correo VARCHAR(120) NOT NULL DEFAULT '',
  apoderado VARCHAR(120) NOT NULL DEFAULT '',
  apoderado_tel VARCHAR(15) NOT NULL DEFAULT '',
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE matriculas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  codigo VARCHAR(16) NOT NULL UNIQUE,
  estudiante_id INT NOT NULL,
  ciclo VARCHAR(40) NOT NULL,
  sede VARCHAR(40) NOT NULL,
  turno VARCHAR(40) NOT NULL,
  grupo_id VARCHAR(10) NOT NULL,
  estado ENUM('Activa','Inactiva') NOT NULL DEFAULT 'Activa',
  registrada_en DATETIME NOT NULL,
  UNIQUE KEY uq_estudiante_ciclo (estudiante_id, ciclo),   -- RN-01
  KEY ix_grupo (grupo_id, estado),
  CONSTRAINT fk_mat_est FOREIGN KEY (estudiante_id) REFERENCES estudiantes(id),
  CONSTRAINT fk_mat_gru FOREIGN KEY (grupo_id) REFERENCES grupos(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE pagos (                  -- RN-03: todo pago pertenece a una matrícula
  id INT AUTO_INCREMENT PRIMARY KEY,
  matricula_id INT NOT NULL UNIQUE,
  operacion VARCHAR(20) NOT NULL,
  monto DECIMAL(8,2) NOT NULL,
  concepto VARCHAR(120) NOT NULL,
  fecha DATETIME NOT NULL,
  estado ENUM('Pendiente','Verificado','Observado') NOT NULL DEFAULT 'Pendiente',
  observacion VARCHAR(255) NOT NULL DEFAULT '',
  verificado_por VARCHAR(120) NOT NULL DEFAULT '',
  verificado_en DATETIME NULL,
  CONSTRAINT fk_pag_mat FOREIGN KEY (matricula_id) REFERENCES matriculas(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE bitacora (
  id INT AUTO_INCREMENT PRIMARY KEY,
  fecha DATETIME NOT NULL,
  movimiento VARCHAR(60) NOT NULL,
  estudiante VARCHAR(160) NOT NULL,
  detalle VARCHAR(255) NOT NULL,
  sede VARCHAR(40) NOT NULL,
  responsable VARCHAR(120) NOT NULL,
  resultado VARCHAR(40) NOT NULL,
  tono ENUM('ok','warn','bad') NOT NULL DEFAULT 'ok',
  KEY ix_fecha (fecha)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO ajustes (clave, valor) VALUES ('version','1'), ('next_code','1'), ('respaldo','{"at":"","name":"Sin respaldos","size":"—"}');
