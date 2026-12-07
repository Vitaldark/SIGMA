/* Pagos y habilitación (Tesorería) */
SG.views.pagos = (function () {
  var f = { tab: 'Pendiente', q: '', sede: 'Ambas sedes', lim: 4, sel: null, month: 'all' };
  function list() {
    var q = f.q.toLowerCase();
    return SG.store.enr().filter(function (e) { return e.pay.st === f.tab && (f.sede === 'Ambas sedes' || e.sede === f.sede) && (!q || (e.dni + ' ' + e.pay.op + ' ' + e.nombres + ' ' + e.apellidos).toLowerCase().indexOf(q) > -1); })
      .sort(function (a, b) { return b.pay.date < a.pay.date ? -1 : 1; });
  }
  function left() {
    var U = SG.ui, l = list(); if (!l.some(function (e) { return e.code === f.sel; })) f.sel = l[0] ? l[0].code : null;
    return l.slice(0, f.lim).map(function (e) {
      return '<tr class="cl ' + (e.code === f.sel ? 'sel' : '') + '" data-c="' + e.code + '"><td><b>' + U.esc(e.nombres + ' ' + e.apellidos) + '</b><small>' + e.code + ' · ' + e.sede + '</small><small class="t-ok" style="color:var(--pri)">Op. ' + e.pay.op + ' · ' + U.dt(e.pay.date, 'dm') + '</small>' + U.payPill(e.pay.st) + '</td><td style="white-space:nowrap">' + U.money(e.pay.amount) + '</td></tr>';
    }).join('') || '<tr><td>No hay pagos en esta bandeja.</td></tr>';
  }
  function foot() { var n = list().length; return '<div class="row" style="padding-top:12px;color:var(--mut);font-size:13px"><span>1–' + Math.min(n, f.lim) + ' de ' + n + ' ' + f.tab.toLowerCase() + 's</span>' + (n > f.lim ? '<button class="link" id="mo">Ver más →</button>' : '') + '</div>'; }
  function right() {
    var U = SG.store && SG.ui, e = SG.store.byCode(f.sel); if (!e) return '<div class="card"><h3>Revisar pago</h3><p class="sub">Selecciona un comprobante de la bandeja.</p></div>';
    var p = e.pay, hab = p.st === 'Verificado';
    return '<div class="card"><div class="row" style="align-items:flex-start"><div><h3>Revisar pago</h3><p class="sub" style="margin:0 0 14px">' + U.esc(e.nombres + ' ' + e.apellidos) + ' · DNI ' + e.dni + '</p></div>' + U.payPill(p.st) + '</div>' +
      '<div class="row" style="background:var(--bg);border-radius:10px;padding:12px;margin-bottom:14px"><div><b>🔗 ' + e.code + ' · Matrícula ' + e.status.toLowerCase() + '</b><small class="mut" style="display:block">' + e.cycle + ' · ' + e.sede + ' · ' + e.turno + ' · ' + e.group + '</small></div><a class="link" href="#/ficha/' + e.code + '">Ver ficha ↗</a></div>' +
      '<div class="form2" style="grid-template-columns:repeat(3,1fr);margin-bottom:14px"><div><small class="mut">N.º de operación</small><br><b style="font-size:18px">' + p.op + '</b></div><div><small class="mut">Monto registrado</small><br><b style="font-size:18px;font-weight:500">' + U.money(p.amount) + '</b></div><div><small class="mut">Fecha de pago</small><br><b>' + U.dt(p.date, 'dmy') + '</b></div></div>' +
      '<div class="kv" style="margin-bottom:10px"><small>Concepto</small><b>' + U.esc(p.concept || 'Mensualidad') + '</b></div><div class="comp"><small class="mut">📎 comprobante_' + e.code.slice(-4) + '.jpg · 842 KB</small><div style="margin-top:8px"><small class="mut">COMPROBANTE ILUSTRATIVO</small><strong>' + U.money(p.amount) + '</strong><hr style="border:0;border-top:1px solid var(--line)"><div class="kv"><small>Operación</small><span>' + p.op + '</span></div><div class="kv"><small>Fecha</small><span>' + U.dt(p.date).replace(',', ' ·') + '</span></div><small class="mut">Academia Full Praxis E.I.R.L. · Datos de demostración</small></div></div>' +
      '<div class="note"><div><b>Actualmente: ' + (hab ? 'habilitado' : 'no habilitado') + '</b>' + (hab ? 'Verificado por ' + U.esc(p.by) + ' · ' + U.dt(p.at) + '.' : 'Al verificar el pago, la matrícula se habilita automáticamente. Pendiente u observado no habilita; la matrícula permanece activa.') + (p.obs ? '<br>Observación: ' + U.esc(p.obs) : '') + '</div></div>' +
      (hab ? '' : '<div class="field" style="margin-top:14px"><label for="ob">Observación de Tesorería</label><input id="ob" placeholder="Escribe el motivo si el comprobante requiere subsanación" value="' + U.esc(p.obs) + '"><div class="err" id="oe"></div></div><div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn bad" id="bo">⚠ Observar pago</button><button class="btn" id="bv">✓ Verificar y habilitar</button></div>') +
      '<p class="mut" style="font-size:12.5px;margin-bottom:0">Validación manual de Tesorería · No hay conexión bancaria ni procesamiento de pagos.</p></div>';
  }
  function v() {
    var S = SG.store, U = SG.ui, E = S.enr(), n = function (s) { return E.filter(function (e) { return e.pay.st === s; }).length; };
    var tb = [['Pendiente', 'Pendientes'], ['Verificado', 'Verificados'], ['Observado', 'Observados']].map(function (t) { return '<button data-t="' + t[0] + '" class="' + (f.tab === t[0] ? 'on' : '') + '">' + t[1] + ' · ' + n(t[0]) + '</button>'; }).join('');
    var L = left(), MN = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'], mk = Object.keys(E.reduce(function (a, e) { a[e.pay.date.slice(0, 7)] = 1; return a; }, {})).sort();
    var EM = E.filter(function (e) { return f.month === 'all' || e.pay.date.slice(0, 7) === f.month; }), vv = EM.filter(function (e) { return e.pay.st === 'Verificado'; }), pp = EM.filter(function (e) { return e.pay.st !== 'Verificado'; });
    var inc = vv.reduce(function (a, e) { return a + e.pay.amount; }, 0), due = pp.reduce(function (a, e) { return a + e.pay.amount; }, 0), rate = inc + due ? inc / (inc + due) * 100 : 0;
    var fin = '<div class="row" style="margin:4px 0 10px"><span class="mut">Resumen financiero · montos en soles (PEN)</span><select id="mo" style="width:auto"><option value="all">Todo el ciclo</option>' + mk.map(function (k) { return '<option value="' + k + '" ' + (f.month === k ? 'selected' : '') + '>' + MN[+k.slice(5) - 1] + ' ' + k.slice(0, 4) + '</option>'; }).join('') + '</select></div><div class="g3" style="margin-top:0"><div class="card kpi"><small>Ingresos verificados</small><b>' + U.money(inc) + '</b><span>' + vv.length + ' pagos recibidos</span></div><div class="card kpi"><small>Por cobrar</small><b class="t-warn">' + U.money(due) + '</b><span>' + pp.length + ' cuotas pendientes u observadas</span></div><div class="card kpi dark"><small>Tasa de recaudación</small><b>' + U.pct(rate) + '</b><span style="color:var(--gold)">Del total programado</span></div></div>';
    return '<div class="head"><div><h1>Pagos y habilitación</h1><p class="sub">Revisa cada comprobante y verifica su vínculo con una matrícula.</p></div><span class="pill pri">• Revisión de Tesorería</span></div>' + fin + '<div class="tabs" id="tabs">' + tb + '<select id="sd" style="width:auto">' + U.opts(['Ambas sedes'].concat(S.get().catalog.sedes), f.sede) + '</select></div>' +
      '<div class="cols" style="grid-template-columns:1fr 1.3fr;align-items:start"><div><div class="card" style="padding:0"><div style="padding:18px 18px 8px"><h3>Comprobantes ' + f.tab.toLowerCase() + 's</h3><p class="sub" style="margin-bottom:12px">' + n(f.tab) + ' pagos vinculados a matrículas activas</p><input id="q" type="search" placeholder="Buscar DNI o número de operación" value="' + U.esc(f.q) + '"></div><div class="tw"><table><thead><tr><th>Estudiante / matrícula</th><th>Monto</th></tr></thead><tbody id="lt">' + L + '</tbody></table></div><div style="padding:0 18px 14px" id="ft">' + foot() + '</div></div>' +
      '<p class="mut" style="font-size:12.5px">Los comprobantes observados permanecen sin habilitación hasta su subsanación y verificación.</p></div><div id="rt">' + right() + '</div></div>';
  }
  v.mount = function (root, a, re) {
    var S = SG.store, U = SG.ui, $ = function (i) { return root.querySelector('#' + i); };
    function bind() {
      var mo = $('mo'); if (mo) mo.onclick = function () { f.lim += 4; re(); };
      var bv = $('bv'), bo = $('bo');
      if (bv) bv.onclick = function () { S.setPay(f.sel, 'Verificado', '', function (r) { U.toast(r.err || 'Pago verificado · el estudiante quedó habilitado'); re(); }); };
      if (bo) bo.onclick = function () { var o = $('ob').value.trim(); if (o.length < 5) { $('oe').textContent = 'Escribe el motivo de la observación (mín. 5 caracteres).'; return $('ob').focus(); } S.setPay(f.sel, 'Observado', o, function (r) { U.toast(r.err || 'Pago observado · sin habilitación hasta subsanar'); re(); }); };
    }
    $('tabs').onclick = function (e) { var b = e.target.closest('[data-t]'); if (b) { f.tab = b.dataset.t; f.lim = 4; f.sel = null; re(); } };
    $('sd').onchange = function (e) { f.sede = e.target.value; f.lim = 4; re(); };
    $('mo').onchange = function (e) { f.month = e.target.value; re(); };
    $('q').oninput = function (e) { f.q = e.target.value; f.lim = 4; $('lt').innerHTML = left(); $('ft').innerHTML = foot(); $('rt').innerHTML = right(); bind(); };
    $('lt').onclick = function (e) { var r = e.target.closest('[data-c]'); if (r) { f.sel = r.dataset.c; $('lt').innerHTML = left(); $('rt').innerHTML = right(); bind(); } };
    bind();
  };
  return v;
})();
