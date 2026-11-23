/* Estado global + reglas de negocio, persistido en localStorage */
SG.store = (function () {
  var KEY = 'sigma-fp-v2', s = null;
  try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  if (!s || !s.enr) s = SG.seed();
  var save = function () { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} };
  var now = function () { var d = new Date(), p = function (n) { return String(n).padStart(2, '0'); }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()); };
  var S = {
    get: function () { return s; }, save: save, now: now,
    reset: function () { try { localStorage.removeItem(KEY); } catch (e) {} location.hash = ''; location.reload(); },
    user: function () { return s.users.filter(function (u) { return u.id === s.session && u.active; })[0] || null; },
    login: function (email, pass) {
      var u = s.users.filter(function (x) { return x.email.toLowerCase() === email.trim().toLowerCase(); })[0];
      if (!u || u.pass !== pass) return { err: 'Usuario o contraseña incorrectos.' };
      if (!u.active) return { err: 'Tu acceso está suspendido. Contacta al administrador.' };
      u.last = now(); s.session = u.id; save(); return { user: u };
    },
    logout: function () { s.session = null; save(); },
    all: function () { return s.enr; },
    enr: function () { var u = S.user(); return s.enr.filter(function (e) { return !u || u.scope === 'Ambas sedes' || u.scope === 'Institucional' || u.scope === e.sede; }); },
    byCode: function (c) { return s.enr.filter(function (e) { return e.code === c; })[0]; },
    hab: function (e) { return e.pay.st === 'Verificado'; },
    occ: function (gid) { return s.enr.filter(function (e) { return e.group === gid && e.status === 'Activa'; }).length; },
    log: function (e, mov, sub, res, tone) { var u = S.user(); s.log.unshift({ t: now(), mov: mov, who: e.nombres + ' ' + e.apellidos, sub: sub, sede: e.sede, resp: u ? u.name : '', res: res, tone: tone }); s.log = s.log.slice(0, 50); },
    addEnr: function (d) {
      var g = s.groups.filter(function (x) { return x.id === d.group; })[0];
      if (!g || S.occ(g.id) >= g.cap) return { err: 'El grupo ' + d.group + ' no tiene vacantes.' };
      if (s.enr.some(function (e) { return e.dni === d.dni && e.cycle === d.cycle; })) return { err: 'El estudiante ya tiene una matrícula en ' + d.cycle + '.' };
      var e = { code: 'FP-2026-' + String(s.nextCode++).padStart(4, '0'), dni: d.dni, nombres: d.nombres, apellidos: d.apellidos, nac: d.nac, tel: d.tel, email: d.email, ref: d.ref, reft: d.reft, cycle: d.cycle, sede: g.sede, turno: g.turno, group: g.id, status: 'Activa', reg: now(),
        pay: { op: '0084' + String(Math.floor(10000 + Math.random() * 89999)), amount: d.amount, concept: 'Derecho de matrícula + 1.ª mensualidad', date: now(), st: 'Pendiente', obs: '', by: '', at: '' } };
      s.enr.unshift(e); S.log(e, 'Matrícula registrada', e.code + ' · Grupo ' + g.id, 'Pago pendiente', 'warn'); save(); return { e: e };
    },
    setPay: function (code, st, obs) {
      var e = S.byCode(code), u = S.user(); if (!e) return;
      e.pay.st = st; e.pay.obs = obs || '';
      if (st === 'Verificado') { e.pay.by = u.name; e.pay.at = now(); S.log(e, 'Pago verificado', e.code + ' · Operación ' + e.pay.op, 'Habilitada', 'ok'); }
      else { e.pay.by = ''; e.pay.at = ''; S.log(e, 'Comprobante observado', e.code + ' · ' + obs, 'No habilitada', 'bad'); }
      save();
    }
  };
  return S;
})();
