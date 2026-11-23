/* Resumen de gestión */
SG.views.resumen = (function () {
  var f = { sede: 'Ambas sedes' };
  function v() {
    var S = SG.store, U = SG.ui, st = S.get(), u = S.user(), all = f.sede === 'Ambas sedes';
    var E = S.enr().filter(function (e) { return all || e.sede === f.sede; }), G = st.groups.filter(function (g) { return all || g.sede === f.sede; });
    var c = function (a, p) { return a.filter(function (e) { return e.pay.st === p; }).length; };
    var V = c(E, 'Verificado'), P = c(E, 'Pendiente'), O = c(E, 'Observado'), cap = G.reduce(function (a, g) { return a + g.cap; }, 0), N = E.length;
    var sedes = st.catalog.sedes.filter(function (s) { return all || s === f.sede; });
    var perSede = sedes.map(function (s) {
      var x = E.filter(function (e) { return e.sede === s; }), cp = st.groups.filter(function (g) { return g.sede === s; }).reduce(function (a, g) { return a + g.cap; }, 0), v1 = c(x, 'Verificado'), p1 = c(x, 'Pendiente'), o1 = c(x, 'Observado');
      return '<div class="sede"><div class="t"><b>' + s + '</b><span class="mut">' + x.length + ' / ' + cp + ' vacantes</span></div><div class="bar"><i style="width:' + (cp ? x.length / cp * 100 : 0) + '%"></i></div><small><span class="t-ok">' + v1 + ' verificados</span><span class="t-warn">' + p1 + ' pendientes</span><span class="t-bad">' + o1 + ' observados</span></small></div>';
    }).join('');
    var full = G.filter(function (g) { return S.occ(g.id) >= g.cap; });
    var rows = st.log.filter(function (l) { return all || l.sede === f.sede; }).slice(0, 3).map(function (l) {
      return '<tr><td>' + U.dt(l.t, 'hm') + '</td><td><b>' + U.esc(l.mov) + ' · ' + U.esc(l.who) + '</b><small>' + U.esc(l.sub) + '</small></td><td>' + l.sede + '</td><td>' + U.esc(l.resp) + '</td><td>' + U.pill(l.res, l.tone) + '</td></tr>';
    }).join('') || '<tr><td colspan="5">Sin movimientos para esta sede.</td></tr>';
    var hr = new Date().getHours(), gr = hr < 12 ? 'Buenos días' : hr < 19 ? 'Buenas tardes' : 'Buenas noches', first = u.name.split(' ')[0];
    var msg = { 'Secretaría': 'Hoy hay ' + full.length + ' grupo(s) lleno(s) y ' + O + ' pago(s) observado(s) por seguir.', 'Tesorería': 'Tienes ' + P + ' pagos por verificar y ' + O + ' observados.', 'Dirección': (N - V) + ' estudiantes aún no están habilitados.', 'Administrador': 'Todo listo para gestionar grupos, usuarios y respaldos.' }[u.perfil];
    var QA = { 'Secretaría': [['＋', 'Nueva matrícula', 'Registrar un estudiante', '#/nueva'], ['🔍', 'Buscar ficha', 'Documentos y carné', '#/ficha'], ['▦', 'Ver vacantes', 'Capacidad por grupo', '#/grupos']], 'Tesorería': [['✓', 'Verificar pagos', P + ' pendientes', '#/pagos'], ['⚠', 'Pagos observados', O + ' por subsanar', '#/pagos']], 'Dirección': [['☰', 'Padrón consolidado', 'Exportar PDF o CSV', '#/padron'], ['📊', 'Reportes', 'Ocupación y pagos', '#/reportes']], 'Administrador': [['▦', 'Grupos y vacantes', 'Crear o ajustar', '#/grupos'], ['🛡', 'Usuarios y respaldos', 'Seguridad', '#/seguridad']] }[u.perfil];
    var qa = '<div class="qs">' + QA.map(function (q) { return '<a class="qa" href="' + q[3] + '"><i>' + q[0] + '</i><div><b>' + q[1] + '</b><small>' + q[2] + '</small></div></a>'; }).join('') + '</div>';
    var inc = E.filter(function (e) { return e.pay.st === 'Verificado'; }).reduce(function (a, e) { return a + e.pay.amount; }, 0), due = E.filter(function (e) { return e.pay.st !== 'Verificado'; }).reduce(function (a, e) { return a + e.pay.amount; }, 0), pc = Math.round(cap ? N / cap * 100 : 0);
    var hello = '<div class="hero"><div><small>CICLO INTENSIVO 2026-II</small><h2>El próximo ingreso empieza aquí.</h2><p>' + gr + ', ' + U.esc(first) + '. ' + msg + '</p></div><div class="hv"><div class="row"><span>' + N + ' de ' + cap + ' vacantes</span><b>' + pc + '%</b></div><div class="bar"><i style="width:' + pc + '%"></i></div><small>Matrículas abiertas · ' + (cap - N) + ' disponibles</small></div></div>';
    var seg = function (x, c, off) { return N ? '<circle r="15.9155" cx="21" cy="21" fill="none" stroke="' + c + '" stroke-width="5" stroke-dasharray="' + (x / N * 100) + ' ' + (100 - x / N * 100) + '" stroke-dashoffset="' + (-off / N * 100) + '" transform="rotate(-90 21 21)"/>' : ''; };
    var donut = '<div class="donut"><svg viewBox="0 0 42 42" width="150" role="img" aria-label="Estado de pagos"><circle r="15.9155" cx="21" cy="21" fill="none" stroke="var(--line)" stroke-width="5"/>' + seg(V, 'var(--c1)', 0) + seg(P, 'var(--c2)', V) + seg(O, 'var(--c3)', V + P) + '<text x="21" y="22.6" text-anchor="middle" font-size="6.5" font-weight="600" fill="currentColor">' + Math.round(N ? V / N * 100 : 0) + ' %</text></svg><div class="lg"><div><i style="background:var(--c1)"></i>Verificados · <b>' + V + '</b></div><div><i style="background:var(--c2)"></i>Pendientes · <b>' + P + '</b></div><div><i style="background:var(--c3)"></i>Observados · <b>' + O + '</b></div></div></div>';
    var days = {}; E.forEach(function (e) { var k = e.reg.slice(0, 10); days[k] = (days[k] || 0) + 1; });
    var ks = Object.keys(days).sort().slice(-7), mx = Math.max.apply(null, ks.map(function (k) { return days[k]; }).concat(1));
    var cbar = '<div class="cbar">' + (ks.map(function (k) { return '<div><b style="color:var(--tx)">' + days[k] + '</b><i style="height:' + days[k] / mx * 85 + '%"></i>' + k.slice(8) + '/' + k.slice(5, 7) + '</div>'; }).join('') || '<span class="mut">Sin registros.</span>') + '</div>';
    var charts = '<div class="cols2"><div class="card"><h3>Estado de pagos</h3><p class="sub">Habilitación según verificación de Tesorería</p>' + donut + '</div><div class="card"><h3>Matrículas por día</h3><p class="sub">Últimos 7 días con registros</p>' + cbar + '</div></div>';
    return '<div class="row" style="align-items:flex-start;flex-wrap:wrap"><div><div class="eyebrow">' + new Date().toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase() + '</div><h1>Resumen de gestión</h1><p class="sub">Bienvenido. Así marcha Full Praxis hoy · matrícula y habilitación académica.</p></div>' +
      (u.perfil === 'Secretaría' ? '<a class="btn" href="#/nueva">＋ Nueva matrícula</a>' : '') + '</div>' +
      '<div class="filters">' + U.fld('Ciclo académico', '<select id="cy">' + U.opts(st.catalog.ciclos, '2026-II') + '</select>') + U.fld('Sede', '<select id="sd">' + U.opts(['Ambas sedes'].concat(st.catalog.sedes), f.sede) + '</select>') + '<span class="mut" style="margin-left:auto">Consolidado de ' + f.sede.toLowerCase() + '</span></div>' +
      hello + qa + '<div class="g4"><div class="card kpi"><small>Matrículas activas</small><b>' + N + '</b><span>' + sedes.map(function (s) { return E.filter(function (e) { return e.sede === s; }).length + ' ' + s; }).join(' · ') + '</span></div>' +
      '<div class="card kpi"><small>Estudiantes habilitados</small><b>' + V + '</b><span>' + U.pct(N ? V / N * 100 : 0) + ' con pago verificado</span></div>' +
      '<div class="card kpi"><small>Pagos pendientes</small><b>' + P + '</b><span>' + O + ' pagos observados adicionales</span></div>' +
      '<div class="card kpi"><small>Ingresos verificados</small><b>' + U.money(inc) + '</b><span>' + V + ' pagos verificados</span></div></div>' +
      charts + '<div class="cols"><div class="card"><div class="row"><div><h3>Distribución por sede</h3><p class="sub" style="margin-bottom:14px">Matrículas activas del ciclo 2026-II</p></div><span class="pill pri">• ' + f.sede + '</span></div>' + perSede +
      '<div class="row" style="background:var(--bg);border-radius:9px;padding:12px"><span class="mut">Vacantes disponibles entre ' + f.sede.toLowerCase() + '</span><b style="color:var(--pri);font-size:18px">' + (cap - N) + '</b></div></div>' +
      '<div class="card"><h3>Por atender</h3><p class="sub">Prioridades del día</p><div class="kv"><div><b>' + P + ' pagos por verificar</b><small>Tesorería revisa los comprobantes vinculados a cada matrícula.</small></div></div><div class="kv"><div><b>' + O + ' pagos observados</b><small>Requieren subsanación antes de habilitar al estudiante.</small></div></div>' +
      full.map(function (g) { return '<div class="note warn"><div><b>' + g.id + ' sin vacantes</b>El grupo de ' + g.turno.toLowerCase() + ' de ' + g.sede + ' llegó a ' + S.occ(g.id) + ' de ' + g.cap + '. Asigna otro grupo disponible.</div></div>'; }).join('') + '</div></div>' +
      '<div class="card"><div class="row"><div><h3>Actividad reciente</h3><p class="sub">Movimientos de ambas sedes</p></div><span class="mut">Últimos 3 registros</span></div><div class="tw"><table><thead><tr><th>Hora</th><th>Movimiento</th><th>Sede</th><th>Responsable</th><th>Resultado</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
  }
  v.mount = function (root, a, re) { root.querySelector('#sd').onchange = function (e) { f.sede = e.target.value; re(); }; };
  return v;
})();
