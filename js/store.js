/* Estado del cliente sincronizado con el servidor (API PHP + MySQL).
   Las reglas de negocio se validan en el servidor; aquí solo hay una copia local para pintar la interfaz. */
SG.store = (function () {
  var s = null, user = null, seen = 0;
  function api(a, body, cb) {
    var o = body ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'sigma' }, body: JSON.stringify(body), credentials: 'same-origin' } : { credentials: 'same-origin', cache: 'no-store' };
    fetch('api/index.php?a=' + a, o).then(function (r) { return r.json().then(function (j) { j.status = r.status; return j; }, function () { return { err: 'Respuesta no válida del servidor.', status: r.status }; }); })
      .catch(function () { return { err: 'Sin conexión con el servidor.', status: 0 }; })
      .then(function (j) { if (j.status === 401 && a !== 'login' && user) { user = null; s = null; SG.live.stop(); window.dispatchEvent(new Event('sigma:logout')); } cb(j); });
  }
  function apply(j) {
    if (j.user) user = j.user;
    if (j.state) { if (!s) s = {}; Object.keys(j.state).forEach(function (k) { s[k] = j.state[k]; }); if (s.log[0]) seen = Math.max(seen, s.log[0].id); }
  }
  var now = function () { var d = new Date(), p = function (n) { return String(n).padStart(2, '0'); }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()); };
  var S = {
    get: function () { return s; }, now: now,
    user: function () { return s ? user : null; },
    boot: function (cb) { api('state', null, function (j) { if (j.state) { apply(j); SG.live.start(); } cb(); }); },
    login: function (email, pass, cb) { api('login', { email: email, pass: pass }, function (j) { if (j.err) return cb({ err: j.err }); apply(j); SG.live.start(); cb({ user: user }); }); },
    logout: function (cb) { api('logout', {}, function () { s = null; user = null; SG.live.stop(); if (cb) cb(); }); },
    /* tiempo real */
    ver: function (cb) { api('version', null, function (j) { cb(j.version); }); },
    refresh: function (cb) { var old = seen; api('state', null, function (j) { var news = []; if (j.state) { news = j.state.log.filter(function (l) { return l.id > old; }); apply(j); } cb(j, news); }); },
    /* consultas */
    all: function () { return s.enr; },
    enr: function () { var u = S.user(); return s.enr.filter(function (e) { return !u || u.scope === 'Ambas sedes' || u.scope === 'Institucional' || u.scope === e.sede; }); },
    byCode: function (c) { return s.enr.filter(function (e) { return e.code === c; })[0]; },
    hab: function (e) { return e.pay.st === 'Verificado'; },
    occ: function (gid) { return s.enr.filter(function (e) { return e.group === gid && e.status === 'Activa'; }).length; },
    /* operaciones (el servidor valida duplicidad, vacantes, permisos y ámbito) */
    addEnr: function (d, cb) { api('matricula', d, function (j) { if (j.err) return cb({ err: j.err }); apply(j); cb({ e: j.e }); }); },
    setPay: function (code, st, obs, cb) { api('pago', { code: code, st: st, obs: obs }, function (j) { if (j.err) return cb({ err: j.err }); apply(j); cb({}); }); },
    save: function (cb) {   /* administración: usuarios, grupos, catálogos y respaldo */
      api('admin', { users: s.users, groups: s.groups, catalog: s.catalog, backup: s.backup }, function (j) {
        if (j.err) { SG.ui.toast(j.err); return S.refresh(function () { window.dispatchEvent(new Event('sigma:rerender')); }); }
        s.users.forEach(function (u) { var m = j.state.users.filter(function (x) { return x.email === u.email; })[0]; if (m) u.id = m.id; });
        s.version = j.state.version; if (j.state.log[0]) seen = Math.max(seen, j.state.log[0].id); if (cb) cb(j);
      });
    },
    reset: function () { api('reset', {}, function (j) { if (j.err) return SG.ui.toast(j.err); location.hash = ''; location.reload(); }); }
  };
  return S;
})();
