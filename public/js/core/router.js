/**
 * Permisos de navegación por perfil y enrutador hash.
 */
export const ROLE_ROUTES = {
  'Secretaría': ['resumen', 'matriculas', 'grupos', 'ficha', 'padron'],
  'Tesorería': ['resumen', 'pagos'],
  'Dirección': ['resumen', 'padron', 'reportes'],
  'Administrador': ['resumen', 'grupos', 'seguridad'],
};

export const NAV_META = {
  resumen: ['Resumen de gestión', 'grid'],
  matriculas: ['Estudiantes y matrículas', 'users'],
  grupos: ['Grupos y vacantes', 'table'],
  ficha: ['Ficha y documentos', 'file'],
  padron: ['Padrón consolidado', 'list'],
  pagos: ['Pagos y habilitación', 'wallet'],
  reportes: ['Reportes', 'chart'],
  seguridad: ['Seguridad y administración', 'shield'],
};

export function isRouteAllowed(route, user) {
  if (!user) return false;
  const list = ROLE_ROUTES[user.perfil] || [];
  if (list.includes(route)) return true;
  if (route === 'nueva' && user.perfil === 'Secretaría') return true;
  if (route === 'ficha' && user.perfil !== 'Administrador') return true;
  return false;
}

export function parseHash() {
  const raw = (location.hash.slice(2) || 'resumen').split('/');
  return {
    route: raw[0] || 'resumen',
    arg: decodeURIComponent(raw[1] || ''),
  };
}
