-- SIGMA-FP v2.0 · Migración 002: Vistas SQL para consultas consolidadas y reportes
SET NAMES utf8mb4;

CREATE OR REPLACE VIEW v_resumen_grupos AS
SELECT
  g.id,
  c.codigo AS ciclo,
  s.nombre AS sede,
  t.nombre AS turno,
  t.horario,
  g.capacidad,
  g.activo,
  COALESCE(SUM(CASE WHEN m.estado = 'Activa' THEN 1 ELSE 0 END), 0) AS ocupados,
  (g.capacidad - COALESCE(SUM(CASE WHEN m.estado = 'Activa' THEN 1 ELSE 0 END), 0)) AS vacantes
FROM grupos g
JOIN ciclos c ON c.id = g.ciclo_id
JOIN sedes s ON s.id = g.sede_id
JOIN turnos t ON t.id = g.turno_id
LEFT JOIN matriculas m ON m.grupo_id = g.id
GROUP BY g.id, c.codigo, s.nombre, t.nombre, t.horario, g.capacidad, g.activo;

CREATE OR REPLACE VIEW v_padron_academico AS
SELECT
  m.id AS matricula_id,
  m.codigo,
  e.id AS estudiante_id,
  e.dni,
  e.nombres,
  e.apellidos,
  e.nacimiento,
  e.telefono,
  e.correo,
  e.apoderado,
  e.apoderado_tel,
  c.codigo AS ciclo,
  s.nombre AS sede,
  t.nombre AS turno,
  m.grupo_id,
  m.descuento,
  m.estado,
  m.motivo_anulacion,
  m.registrada_en,
  p.id AS pago_id,
  p.tipo AS pago_tipo,
  p.metodo AS pago_metodo,
  p.operacion,
  p.monto,
  p.concepto,
  p.comprobante_archivo,
  p.fecha AS pago_fecha,
  p.estado AS pago_estado,
  p.observacion,
  p.verificado_por_nombre AS verificado_por,
  p.verificado_en,
  (m.estado = 'Activa' AND EXISTS (
    SELECT 1 FROM pagos px WHERE px.matricula_id = m.id AND px.estado = 'Verificado'
  )) AS habilitado
FROM matriculas m
JOIN estudiantes e ON e.id = m.estudiante_id
JOIN ciclos c ON c.id = m.ciclo_id
JOIN sedes s ON s.id = m.sede_id
JOIN turnos t ON t.id = m.turno_id
LEFT JOIN pagos p ON p.id = (
  SELECT p2.id FROM pagos p2 WHERE p2.matricula_id = m.id ORDER BY p2.id DESC LIMIT 1
);
