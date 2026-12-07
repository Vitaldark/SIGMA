/* Permisos de navegación por perfil. Los datos ya no están en el cliente: viven en MySQL y llegan por la API. */
var SG = { views: {} };
SG.ROLE = { 'Secretaría': ['resumen','matriculas','grupos','ficha','padron'], 'Tesorería': ['resumen','pagos'], 'Dirección': ['resumen','padron','reportes'], 'Administrador': ['resumen','grupos','seguridad'] };
