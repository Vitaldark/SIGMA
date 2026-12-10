/**
 * Cliente HTTP centralizado para la API RESTful v1 de SIGMA-FP.
 * Maneja automáticamente token CSRF, credenciales de sesión, uploads y expiración 401.
 */
let csrfToken = '';

export function setCsrfToken(token) {
  if (token) csrfToken = token;
}

export async function request(method, route, body = null, options = {}) {
  const cleanRoute = route.replace(/^\/+/, '');
  const url = 'api/v1/' + cleanRoute;
  const headers = { 'X-Requested-With': 'sigma' };

  const init = {
    method: method.toUpperCase(),
    credentials: 'same-origin',
    cache: 'no-store',
    headers,
  };

  if (init.method !== 'GET' && init.method !== 'HEAD') {
    if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
    if (body instanceof FormData) {
      init.body = body;
    } else if (body !== null) {
      headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(body);
    }
  }

  let res;
  try {
    res = await fetch(url, init);
  } catch {
    return { err: 'Sin conexión con el servidor.', status: 0 };
  }

  let data;
  try {
    data = await res.json();
  } catch {
    data = { err: 'Respuesta no válida del servidor.' };
  }
  data.status = res.status;

  if (data.csrfToken) setCsrfToken(data.csrfToken);

  if (res.status === 401 && !options.skipAuthEvent) {
    window.dispatchEvent(new Event('sigma:logout'));
  }
  if (res.status === 419 && !options.retried) {
    // Refresca token CSRF silenciosamente una vez
    const st = await request('GET', 'state', null, { skipAuthEvent: true, retried: true });
    if (st.csrfToken) {
      return request(method, route, body, { ...options, retried: true });
    }
  }

  return data;
}

export const api = {
  get: (route, opts) => request('GET', route, null, opts),
  post: (route, body, opts) => request('POST', route, body, opts),
  put: (route, body, opts) => request('PUT', route, body, opts),
  del: (route, body, opts) => request('DELETE', route, body, opts),
};
