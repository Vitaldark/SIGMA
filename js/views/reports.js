/* Padrón consolidado y Reportes (Dirección) */
SG.views.padron = (function () {
  var d = { sede: 'Ambas sedes', grupo: 'Todos los grupos', hab: 'Todos', q: '' }, ap = Object.assign({}, d), asc = true, st = { page: 1 }, PER = 8;
  function list() {
    var S = SG.store, q = ap.q.toLowerCase();
    return S.enr().filter(function (e) { return (ap.sede === 'Ambas sedes' || e.sede === ap.sede) && (ap.grupo === 'Todos los grupos' || e.group === ap.grupo) && (ap.hab === 'Todos' || (ap.hab === 'Habilitados') === S.hab(e)) && (!q || (e.dni + ' ' + e.apellidos + ' ' + e.nombres).toLowerCase().indexOf(q) > -1); })
      .sort(function (a, b) { var x = (a.apellidos + a.nombres).localeCompare(b.apellidos + b.nombres, 'es'); return asc ? x : -x; });
  }
  var row = function (e, U, S) { return [e.apellidos + ', ' + e.nombres, e.dni, e.code, e.sede, e.group, e.status, S.hab(e) ? 'Habilitado' : 'No habilitado', e.pay.st === 'Verificado' ? 'Pago verificado' : e.pay.st]; };
  function tbl() {
    var U = SG.ui, S = SG.store, l = list(); st.page = Math.min(st.page, Math.max(1, Math.ceil(l.length / PER)));
    var r = l.slice((st.page - 1) * PER, st.page * PER).map(function (e) { return '<tr><td><b>' + U.esc(e.apellidos + ', ' + e.nombres) + '</b><small>DNI ' + e.dni + '</small></td><td>' + e.code + '</td><td>' + e.sede + '</td><td>' + e.group + '</td><td>' + U.pill(e.status, 'pri') + '</td><td>' + (S.hab(e) ? U.pill('Habilitado', 'ok') : U.pill('No habilitado')) + '</td><td class="' + (e.pay.st === 'Verificado' ? 't-ok' : e.pay.st === 'Pendiente' ? 't-warn' : 't-bad') + '">' + (e.pay.st === 'Verificado' ? 'Pago verificado' : e.pay.st) + '</td></tr>'; }).join('') || '<tr><td colspan="7">Sin resultados.</td></tr>';
    return '<div class="tw"><table><thead><tr><th>Estudiante / DNI</th><th>Matrícula</th><th>Sede</th><th>Grupo</th><th>Matrícula</th><th>Habilitación</th><th>Verificación</th></tr></thead><tbody>' + r + '</tbody></table></div>' + U.pager(l.length, PER, st.page, 'estudiantes · Sin duplicados');
  }
  function v() {
    var S = SG.store, U = SG.ui, c = S.get().catalog, E = S.enr(), nh = E.filter(S.hab).length;
    return '<div class="head"><div><h1>Padrón consolidado</h1><p class="sub">Relación académica actualizada de Juliaca y Azángaro, sin duplicidad por ciclo.</p></div><div style="display:flex;gap:8px"><button class="btn ghost" id="pdf">📄 PDF</button><button class="btn" id="csv">⬇ CSV</button></div></div>' +
      '<div class="card" style="margin-bottom:14px"><div class="filters">' + U.fld('Ciclo académico', '<select>' + U.opts(c.ciclos) + '</select>') + U.fld('Sede', '<select id="sd">' + U.opts(['Ambas sedes'].concat(c.sedes), d.sede) + '</select>') + U.fld('Grupo', '<select id="gp">' + U.opts(['Todos los grupos'].concat(S.get().groups.map(function (g) { return g.id; })), d.grupo) + '</select>') + U.fld('Habilitación', '<select id="hb">' + U.opts(['Todos', 'Habilitados', 'No habilitados'], d.hab) + '</select>') + '<button class="btn" id="ap">⏷ Aplicar filtros</button></div>' +
      '<div class="row"><input id="q" type="search" placeholder="Buscar por DNI o apellidos" style="max-width:300px" value="' + U.esc(d.q) + '"><button class="link" id="ord">Orden: apellidos, de ' + (asc ? 'A a Z' : 'Z a A') + '</button></div></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;align-items:center"><span class="pill pri">• ' + E.length + ' matrículas activas</span><span class="pill ok">• ' + nh + ' habilitados</span><span class="pill warn">• ' + (E.length - nh) + ' no habilitados</span><span class="mut" style="font-size:12.5px">Actualización: ' + U.dt(S.now()) + '</span></div>' +
      '<div class="card"><div class="row"><div><h3>Padrón académico · 2026-II</h3><p class="sub" style="margin-bottom:0">Consulta de Dirección · Los archivos exportados respetan los filtros aplicados.</p></div>' + U.pill('Solo lectura') + '</div><div id="tbl" style="margin-top:12px">' + tbl() + '</div></div>' +
      '<div class="note"><div><b>El padrón distingue la habilitación académica</b>Las ' + E.length + ' matrículas están activas. Los ' + (E.length - nh) + ' estudiantes no habilitados corresponden a pagos pendientes u observados; no se excluyen de la relación académica.</div></div>';
  }
  v.mount = function (root, a, re) {
    var S = SG.store, U = SG.ui, T = root.querySelector('#tbl'), r = function () { T.innerHTML = tbl(); };
    U.bindPager(T, st, r);
    ['sd:sede', 'gp:grupo', 'hb:hab'].forEach(function (p) { var k = p.split(':'); root.querySelector('#' + k[0]).onchange = function (e) { d[k[1]] = e.target.value; }; });
    root.querySelector('#q').oninput = function (e) { d.q = e.target.value; }; root.querySelector('#q').onkeydown = function (e) { if (e.key === 'Enter') root.querySelector('#ap').click(); };
    root.querySelector('#ap').onclick = function () { ap = Object.assign({}, d); st.page = 1; r(); U.toast('Filtros aplicados · ' + list().length + ' resultados'); };
    root.querySelector('#ord').onclick = function () { asc = !asc; re(); };
    root.querySelector('#csv').onclick = function () { U.csv('padron_2026-II.csv', ['Estudiante', 'DNI', 'Matrícula', 'Sede', 'Grupo', 'Estado', 'Habilitación', 'Verificación'], list().map(function (e) { return row(e, U, S); })); };
    root.querySelector('#pdf').onclick = function () {
      var l = list(); U.print('<div style="font-family:Arial,sans-serif"><h2>SIGMA–FP · Padrón académico 2026-II</h2><p>Academia Full Praxis E.I.R.L. · ' + l.length + ' registros · Emitido ' + U.dt(S.now()) + '</p><table style="width:100%;border-collapse:collapse;font-size:11px"><thead><tr>' + ['Estudiante', 'DNI', 'Matrícula', 'Sede', 'Grupo', 'Estado', 'Habilitación', 'Verificación'].map(function (h) { return '<th style="border-bottom:2px solid #333;text-align:left;padding:4px">' + h + '</th>'; }).join('') + '</tr></thead><tbody>' + l.map(function (e) { return '<tr>' + row(e, U, S).map(function (x) { return '<td style="border-bottom:1px solid #ddd;padding:4px">' + U.esc(x) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>'); U.toast('Elige “Guardar como PDF” en el cuadro de impresión');
    };
  };
  return v;
})();

SG.views.reportes = (function () {
  var d = { sede: 'Ambas sedes', grupo: 'Todos los grupos' }, ap = Object.assign({}, d);
  function data() {
    var S = SG.store, st = S.get(), E = S.enr().filter(function (e) { return (ap.sede === 'Ambas sedes' || e.sede === ap.sede) && (ap.grupo === 'Todos los grupos' || e.group === ap.grupo); });
    var G = st.groups.filter(function (g) { return (ap.sede === 'Ambas sedes' || g.sede === ap.sede) && (ap.grupo === 'Todos los grupos' || g.id === ap.grupo); });
    return { E: E, G: G, st: st, S: S };
  }
  function v() {
    var U = SG.ui, D = data(), E = D.E, G = D.G, S = D.S, c = D.st.catalog, N = E.length, n = function (a, p) { return a.filter(function (e) { return e.pay.st === p; }).length; }, P = n(E, 'Pendiente'), O = n(E, 'Observado');
    var cap = G.reduce(function (a, g) { return a + g.cap; }, 0), sedes = c.sedes.filter(function (s) { return ap.sede === 'Ambas sedes' || s === ap.sede; });
    var bars = sedes.map(function (s) { var x = E.filter(function (e) { return e.sede === s; }), mx = Math.max(1, N); return '<div class="sede"><div class="t"><b>' + s + '</b><span>' + x.length + ' matrículas</span></div><div class="bar" style="width:' + Math.max(8, x.length / Math.max(1, E.length) * 100) + '%"><i style="width:' + n(x, 'Verificado') / Math.max(1, x.length) * 100 + '%"></i><i class="w" style="width:' + n(x, 'Pendiente') / Math.max(1, x.length) * 100 + '%"></i><i class="b" style="width:' + n(x, 'Observado') / Math.max(1, x.length) * 100 + '%"></i></div><small class="mut">' + n(x, 'Verificado') + ' verificados · ' + n(x, 'Pendiente') + ' pendientes · ' + n(x, 'Observado') + ' observados</small></div>'; }).join('');
    var pend = sedes.map(function (s) { var x = E.filter(function (e) { return e.sede === s; }), p = n(x, 'Pendiente'); return '<tr><td>' + s + '</td><td class="t-warn"><b style="font-size:18px;font-weight:500">' + p + '</b></td><td>' + U.pct(x.length ? p / x.length * 100 : 0) + '</td></tr>'; }).join('') + '<tr><td>Total</td><td><b style="font-size:18px;font-weight:500">' + P + '</b></td><td>' + U.pct(N ? P / N * 100 : 0) + '</td></tr>';
    var occ = G.map(function (g) { var o = E.filter(function (e) { return e.group === g.id; }).length, full = o >= g.cap; return '<tr><td><b>' + g.id + '</b></td><td>' + g.sede + '</td><td>' + o + '</td><td>' + g.cap + '</td><td><div style="display:flex;gap:8px;align-items:center;min-width:160px"><div class="bar" style="flex:1"><i style="width:' + (g.cap ? o / g.cap * 100 : 0) + '%"></i></div><small class="mut">' + Math.round(g.cap ? o / g.cap * 100 : 0) + ' %</small></div></td><td>' + (g.cap - o) + '</td><td>' + (full ? U.pill('Lleno') : U.pill('Disponible', 'ok')) + '</td></tr>'; }).join('');
    return '<div id="rep"><div class="head"><div><h1>Reportes de gestión</h1><p class="sub">Indicadores para la toma de decisiones, consolidados entre ambas sedes.</p></div><div style="display:flex;gap:8px"><button class="btn ghost" id="pdf">📄 Exportar PDF</button><button class="btn" id="csv">⬇ Exportar CSV</button></div></div>' +
      '<div class="filters">' + U.fld('Ciclo académico', '<select>' + U.opts(c.ciclos) + '</select>') + U.fld('Sede', '<select id="sd">' + U.opts(['Ambas sedes'].concat(c.sedes), d.sede) + '</select>') + U.fld('Grupo', '<select id="gp">' + U.opts(['Todos los grupos'].concat(D.st.groups.map(function (g) { return g.id; })), d.grupo) + '</select>') + '<button class="btn ghost" id="ap">⟳ Actualizar reporte</button></div>' +
      '<div class="g3"><div class="card kpi"><small>Matrículas activas</small><b>' + N + '</b><span>Ciclo 2026-II · ' + ap.sede + '</span></div><div class="card kpi"><small>Activas con pago pendiente</small><b>' + P + '</b><span>' + U.pct(N ? P / N * 100 : 0) + ' del total · No habilitadas</span></div><div class="card kpi"><small>Ocupación consolidada</small><b>' + Math.round(cap ? N / cap * 100 : 0) + ' %</b><span>' + N + ' / ' + cap + ' · ' + (cap - N) + ' vacantes disponibles</span></div></div>' +
      '<div class="cols"><div class="card"><h3>Matrículas por ciclo y sede</h3><p class="sub">2026-II · ' + N + ' matrículas activas</p>' + bars + '<small class="mut">🔵 Verificado · 🟠 Pendiente · 🔴 Observado</small></div><div class="card"><h3>Activas con pago pendiente</h3><p class="sub">Matrícula activa no equivale a habilitación</p><table><thead><tr><th>Sede</th><th>Pendientes</th><th>% de activas</th></tr></thead><tbody>' + pend + '</tbody></table><small class="mut">Además: ' + O + ' pagos observados. Total no habilitados: ' + (P + O) + '.</small></div></div>' +
      '<div class="card"><div class="row"><div><h3>Ocupación por grupo</h3><p class="sub">Capacidad configurada, matrícula activa y vacantes restantes.</p></div>' + U.pill(G.length + ' grupos', 'pri') + '</div><div class="tw"><table><thead><tr><th>Grupo</th><th>Sede</th><th>Matriculados</th><th>Capacidad</th><th>Ocupación</th><th>Vacantes</th><th>Estado</th></tr></thead><tbody>' + occ + '</tbody></table></div></div></div>';
  }
  v.mount = function (root, a, re) {
    var U = SG.ui, S = SG.store;
    root.querySelector('#sd').onchange = function (e) { d.sede = e.target.value; }; root.querySelector('#gp').onchange = function (e) { d.grupo = e.target.value; };
    root.querySelector('#ap').onclick = function () { ap = Object.assign({}, d); U.toast('Reporte actualizado'); re(); };
    root.querySelector('#csv').onclick = function () {
      var D = data(); U.csv('reporte_ocupacion_2026-II.csv', ['Grupo', 'Sede', 'Matriculados', 'Capacidad', 'Ocupación %', 'Vacantes', 'Verificados', 'Pendientes', 'Observados'], D.G.map(function (g) { var x = D.E.filter(function (e) { return e.group === g.id; }); return [g.id, g.sede, x.length, g.cap, Math.round(x.length / g.cap * 100), g.cap - x.length, x.filter(function (e) { return e.pay.st === 'Verificado'; }).length, x.filter(function (e) { return e.pay.st === 'Pendiente'; }).length, x.filter(function (e) { return e.pay.st === 'Observado'; }).length]; }));
    };
    root.querySelector('#pdf').onclick = function () { U.print('<div style="font-family:Arial,sans-serif;padding:10px">' + root.querySelector('#rep').innerHTML.replace(/<button[^>]*>.*?<\/button>/g, '') + '</div>'); U.toast('Elige “Guardar como PDF” en el cuadro de impresión'); };
  };
  return v;
})();
