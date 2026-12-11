import { api, setCsrfToken } from './api.js';

/**
 * Estado reactivo centralizado sincronizado con el backend RESTful.
 */
let state = null;
let currentUser = null;
let seenLogId = 0;
let demoLoginEnabled = false;

function applyResponse(res) {
  if (res.csrfToken) setCsrfToken(res.csrfToken);
  if (typeof res.demo === 'boolean') demoLoginEnabled = res.demo;
  if (res.user) currentUser = res.user;
  if (res.state) {
    if (!state) state = {};
    Object.keys(res.state).forEach((k) => {
      state[k] = res.state[k];
    });
    if (state.log && state.log[0]) {
      seenLogId = Math.max(seenLogId, state.log[0].id);
    }
  }
}

const pad2 = (n) => String(n).padStart(2, '0');

export const store = {
  get: () => state,
  user: () => (state ? currentUser : null),
  isDemoLogin: () => demoLoginEnabled,

  now() {
    const d = new Date();
    return (
      d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) +
      'T' + pad2(d.getHours()) + ':' + pad2(d.getMinutes())
    );
  },

  async boot(cycle = '') {
    const q = cycle ? '?cycle=' + encodeURIComponent(cycle) : '';
    const res = await api.get('state' + q, { skipAuthEvent: true });
    applyResponse(res);
    return res;
  },

  async login(email, pass) {
    const res = await api.post('auth/login', { email, pass }, { skipAuthEvent: true });
    if (res.err) return { err: res.err };
    applyResponse(res);
    return { user: currentUser };
  },

  async logout() {
    await api.post('auth/logout', {}, { skipAuthEvent: true });
    state = null;
    currentUser = null;
  },

  async changePassword(currentPassword, newPassword) {
    return api.post('auth/password', { currentPassword, newPassword });
  },

  async fetchVersion() {
    const res = await api.get('version');
    return res.version || 0;
  },

  async refresh(cycle = '') {
    const oldSeen = seenLogId;
    const active = cycle || (state ? state.activeCycle : '');
    const q = active ? '?cycle=' + encodeURIComponent(active) : '';
    const res = await api.get('state' + q);
    let news = [];
    if (res.state) {
      news = (res.state.log || []).filter((l) => l.id > oldSeen);
      applyResponse(res);
    }
    return { res, news };
  },

  clearSession() {
    state = null;
    currentUser = null;
  },

  /* Consultas sobre estado sincronizado */
  all: () => (state ? state.enr : []),

  enr() {
    if (!state) return [];
    const u = store.user();
    return state.enr.filter(
      (e) =>
        e.status === 'Activa' &&
        (!u || u.scope === 'Ambas sedes' || u.scope === 'Institucional' || u.scope === e.sede)
    );
  },

  allIncludingCancelled() {
    if (!state) return [];
    const u = store.user();
    return state.enr.filter(
      (e) => !u || u.scope === 'Ambas sedes' || u.scope === 'Institucional' || u.scope === e.sede
    );
  },

  byCode: (code) => (state ? state.enr.find((e) => e.code === code) || null : null),
  hab: (e) => Boolean(e && e.enabled),
  occ: (gid) => (state ? state.enr.filter((e) => e.group === gid && e.status === 'Activa').length : 0),

  /* Operaciones mutadoras en servidor */
  async lookupDni(dni, cycle) {
    return api.get('students/' + encodeURIComponent(dni) + '?cycle=' + encodeURIComponent(cycle));
  },

  async updateStudent(dni, payload) {
    const res = await api.put('students/' + encodeURIComponent(dni), {
      ...payload,
      cycle: state ? state.activeCycle : '',
    });
    if (res.err) return { err: res.err };
    applyResponse(res);
    return {};
  },

  async getEnrollmentDetail(code) {
    return api.get('enrollments/' + encodeURIComponent(code));
  },

  async addEnrollment(payload) {
    const res = await api.post('enrollments', payload);
    if (res.err) return { err: res.err };
    applyResponse(res);
    return { e: res.e };
  },

  async transferGroup(code, group) {
    const res = await api.post('enrollments/' + encodeURIComponent(code) + '/transfer', { group });
    if (res.err) return { err: res.err };
    applyResponse(res);
    return { e: res.e };
  },

  async cancelEnrollment(code, reason) {
    const res = await api.post('enrollments/' + encodeURIComponent(code) + '/cancel', { reason });
    if (res.err) return { err: res.err };
    applyResponse(res);
    return { e: res.e };
  },

  async setPay(code, st, obs = '', paymentId = null) {
    const res = await api.post('payments/' + encodeURIComponent(code) + '/verify', {
      st,
      obs,
      paymentId,
      cycle: state ? state.activeCycle : '',
    });
    if (res.err) return { err: res.err };
    applyResponse(res);
    return {};
  },

  async addPayment(code, payload) {
    const res = await api.post('enrollments/' + encodeURIComponent(code) + '/payments', payload);
    if (res.err) return { err: res.err };
    applyResponse(res);
    return { e: res.e };
  },

  async uploadReceipt(paymentId, formData) {
    if (state && state.activeCycle) formData.append('cycle', state.activeCycle);
    const res = await api.post('payments/' + paymentId + '/receipt', formData);
    if (res.err) return { err: res.err };
    applyResponse(res);
    return res;
  },

  async createGroup(payload) {
    const res = await api.post('groups', payload);
    if (res.err) return { err: res.err };
    applyResponse(res);
    return { group: res.group };
  },

  async updateGroupCap(id, cap) {
    const res = await api.put('groups/' + encodeURIComponent(id), {
      cap,
      ciclo: state ? state.activeCycle : '',
    });
    if (res.err) return { err: res.err };
    applyResponse(res);
    return {};
  },

  async saveUser(id, payload) {
    const res = id
      ? await api.put('admin/users/' + id, payload)
      : await api.post('admin/users', payload);
    if (res.err) return { err: res.err };
    applyResponse(res);
    return { user: res.user };
  },

  async resetUserPassword(id, password) {
    const res = await api.post('admin/users/' + id + '/reset-password', { password });
    if (res.err) return { err: res.err };
    applyResponse(res);
    return {};
  },

  async addCatalog(type, payload) {
    const res = await api.post('admin/catalog/' + encodeURIComponent(type), payload);
    if (res.err) return { err: res.err };
    applyResponse(res);
    return {};
  },

  async removeCatalog(type, value) {
    const res = await api.del('admin/catalog/' + encodeURIComponent(type), { value });
    if (res.err) return { err: res.err };
    applyResponse(res);
    return {};
  },

  async toggleCicloStatus(codigo, estado) {
    const res = await api.post('admin/ciclos/' + encodeURIComponent(codigo) + '/status', { estado });
    if (res.err) return { err: res.err };
    applyResponse(res);
    return {};
  },

  async createBackup() {
    const res = await api.post('admin/backup', {});
    if (res.err) return { err: res.err };
    applyResponse(res);
    return res;
  },

  async resetDemo() {
    const res = await api.post('admin/reset-demo', {});
    if (res.err) return { err: res.err };
    return { ok: true };
  },
};
