import { store } from '../core/store.js';
import { ui } from '../core/ui.js';

const filter = { sede: 'Ambas sedes' };

export function renderOverview() {
  const st = store.get();
  const u = store.user();
  const cycle = st.activeCycle || (st.catalog.ciclos[0] || '2026-II');
  const all = filter.sede === 'Ambas sedes';
  const E = store.enr().filter((e) => all || e.sede === filter.sede);
  const G = st.groups.filter((g) => all || g.sede === filter.sede);

  const countPay = (arr, p) => arr.filter((e) => e.pay.st === p).length;
  const V = countPay(E, 'Verificado');
  const P = countPay(E, 'Pendiente');
  const O = countPay(E, 'Observado');
  const cap = G.reduce((a, g) => a + g.cap, 0);
  const N = E.length;
  const sedes = st.catalog.sedes.filter((s) => all || s === filter.sede);

  const perSede = sedes.map((s) => {
    const x = E.filter((e) => e.sede === s);
    const cp = st.groups.filter((g) => g.sede === s).reduce((a, g) => a + g.cap, 0);
    return `<div class="sede">
      <div class="t"><b>${ui.esc(s)}</b><span class="mut">${x.length} / ${cp} vacantes</span></div>
      <div class="bar"><i style="width:${cp ? (x.length / cp) * 100 : 0}%"></i></div>
      <small><span class="t-ok">${countPay(x, 'Verificado')} verificados</span><span class="t-warn">${countPay(x, 'Pendiente')} pendientes</span><span class="t-bad">${countPay(x, 'Observado')} observados</span></small>
    </div>`;
  }).join('');

  const full = G.filter((g) => store.occ(g.id) >= g.cap);
  const rows = st.log
    .filter((l) => all || l.sede === filter.sede || l.sede === 'Institucional')
    .slice(0, 5)
    .map((l) => `<tr><td>${ui.dt(l.t, 'hm')}</td><td><b>${ui.esc(l.mov)} · ${ui.esc(l.who)}</b><small>${ui.esc(l.sub)}</small></td><td>${ui.esc(l.sede)}</td><td>${ui.esc(l.resp)}</td><td>${ui.pill(l.res, l.tone)}</td></tr>`)
    .join('') || '<tr><td colspan="5">Sin movimientos para esta sede.</td></tr>';

  const hr = new Date().getHours();
  const gr = hr < 12 ? 'Buenos días' : hr < 19 ? 'Buenas tardes' : 'Buenas noches';
  const first = u.name.split(' ')[0];
  const msg = {
    'Secretaría': `Hoy hay ${full.length} grupo(s) lleno(s) y ${O} pago(s) observado(s) por seguir.`,
    'Tesorería': `Tienes ${P} pagos por verificar y ${O} observados.`,
    'Dirección': `${N - V} estudiantes aún no están habilitados.`,
    'Administrador': 'Todo listo para gestionar grupos, usuarios, ciclos y respaldos.',
  }[u.perfil];

  const QA = {
    'Secretaría': [['＋', 'Nueva matrícula', 'Registrar un estudiante', '#/nueva'], ['🔍', 'Buscar ficha', 'Documentos y carné', '#/ficha'], ['▦', 'Ver vacantes', 'Capacidad por grupo', '#/grupos']],
    'Tesorería': [['✓', 'Verificar pagos', `${P} pendientes`, '#/pagos'], ['⚠', 'Pagos observados', `${O} por subsanar`, '#/pagos']],
    'Dirección': [['☰', 'Padrón consolidado', 'Exportar PDF o CSV', '#/padron'], ['📊', 'Reportes', 'Ocupación y pagos', '#/reportes']],
    'Administrador': [['▦', 'Grupos y vacantes', 'Crear o ajustar', '#/grupos'], ['🛡', 'Usuarios y respaldos', 'Seguridad', '#/seguridad']],
  }[u.perfil];
  const qa = `<div class="qs">${QA.map((q) => `<a class="qa" href="${q[3]}"><i>${q[0]}</i><div><b>${q[1]}</b><small>${q[2]}</small></div></a>`).join('')}</div>`;

  const inc = E.filter((e) => e.pay.st === 'Verificado').reduce((a, e) => a + e.pay.amount, 0);
  const pc = Math.round(cap ? (N / cap) * 100 : 0);
  const hello = `<div class="hero">
    <div><small>CICLO ${ui.esc(cycle)}</small><h2>El próximo ingreso empieza aquí.</h2><p>${gr}, ${ui.esc(first)}. ${msg}</p></div>
    <div class="hv"><div class="row"><span>${N} de ${cap} vacantes</span><b>${pc}%</b></div><div class="bar"><i style="width:${pc}%"></i></div><small>Matrículas activas · ${Math.max(0, cap - N)} vacantes disponibles</small></div>
  </div>`;

  const seg = (x, c, off) => (N ? `<circle r="15.9155" cx="21" cy="21" fill="none" stroke="${c}" stroke-width="5" stroke-dasharray="${(x / N) * 100} ${100 - (x / N) * 100}" stroke-dashoffset="${(-off / N) * 100}" transform="rotate(-90 21 21)"/>` : '');
  const donut = `<div class="donut">
    <svg viewBox="0 0 42 42" width="150" role="img" aria-label="Estado de pagos">
      <circle r="15.9155" cx="21" cy="21" fill="none" stroke="var(--line)" stroke-width="5"/>
      ${seg(V, 'var(--c1)', 0)}${seg(P, 'var(--c2)', V)}${seg(O, 'var(--c3)', V + P)}
      <text x="21" y="22.6" text-anchor="middle" font-size="6.5" font-weight="600" fill="currentColor">${Math.round(N ? (V / N) * 100 : 0)} %</text>
    </svg>
    <div class="lg">
      <div><i style="background:var(--c1)"></i>Verificados · <b>${V}</b></div>
      <div><i style="background:var(--c2)"></i>Pendientes · <b>${P}</b></div>
      <div><i style="background:var(--c3)"></i>Observados · <b>${O}</b></div>
    </div>
  </div>`;

  const days = {};
  E.forEach((e) => { const k = e.reg.slice(0, 10); if (k) days[k] = (days[k] || 0) + 1; });
  const ks = Object.keys(days).sort().slice(-7);
  const mx = Math.max(...ks.map((k) => days[k]), 1);
  const cbar = `<div class="cbar">${ks.map((k) => `<div><b style="color:var(--tx)">${days[k]}</b><i style="height:${(days[k] / mx) * 85}%"></i>${k.slice(8)}/${k.slice(5, 7)}</div>`).join('') || '<span class="mut">Sin registros.</span>'}</div>`;

  const allCiclos = (st.catalog.ciclosDetail || []).map((c) => c.codigo);
  return `
    <div class="row" style="align-items:flex-start;flex-wrap:wrap">
      <div>
        <div class="eyebrow">${new Date().toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase()}</div>
        <h1>Resumen de gestión</h1>
        <p class="sub">Bienvenido. Así marcha Full Praxis hoy · matrícula y habilitación académica.</p>
      </div>
      ${u.perfil === 'Secretaría' ? '<a class="btn" href="#/nueva">＋ Nueva matrícula</a>' : ''}
    </div>
    <div class="filters">
      ${ui.fld('Ciclo académico', `<select id="cy">${ui.opts(allCiclos.length ? allCiclos : st.catalog.ciclos, cycle)}</select>`)}
      ${ui.fld('Sede', `<select id="sd">${ui.opts(['Ambas sedes', ...st.catalog.sedes], filter.sede)}</select>`)}
      <span class="mut" style="margin-left:auto">Consolidado de ${ui.esc(filter.sede.toLowerCase())}</span>
    </div>
    ${hello}${qa}
    <div class="g4">
      <div class="card kpi"><small>Matrículas activas</small><b>${N}</b><span>${sedes.map((s) => `${E.filter((e) => e.sede === s).length} ${s}`).join(' · ')}</span></div>
      <div class="card kpi"><small>Estudiantes habilitados</small><b>${V}</b><span>${ui.pct(N ? (V / N) * 100 : 0)} con pago verificado</span></div>
      <div class="card kpi"><small>Pagos pendientes</small><b>${P}</b><span>${O} pagos observados adicionales</span></div>
      <div class="card kpi"><small>Ingresos verificados</small><b>${ui.money(inc)}</b><span>${V} pagos verificados</span></div>
    </div>
    <div class="cols2">
      <div class="card"><h3>Estado de pagos</h3><p class="sub">Habilitación según verificación de Tesorería</p>${donut}</div>
      <div class="card"><h3>Matrículas por día</h3><p class="sub">Últimos 7 días con registros</p>${cbar}</div>
    </div>
    <div class="cols">
      <div class="card">
        <div class="row"><div><h3>Distribución por sede</h3><p class="sub" style="margin-bottom:14px">Matrículas activas del ciclo ${ui.esc(cycle)}</p></div><span class="pill pri">• ${ui.esc(filter.sede)}</span></div>
        ${perSede}
        <div class="row" style="background:var(--bg);border-radius:9px;padding:12px"><span class="mut">Vacantes disponibles (${ui.esc(filter.sede.toLowerCase())})</span><b style="color:var(--pri);font-size:18px">${Math.max(0, cap - N)}</b></div>
      </div>
      <div class="card">
        <h3>Por atender</h3><p class="sub">Prioridades del día</p>
        <div class="kv"><div><b>${P} pagos por verificar</b><small>Tesorería revisa los comprobantes vinculados a cada matrícula.</small></div></div>
        <div class="kv"><div><b>${O} pagos observados</b><small>Requieren subsanación antes de habilitar al estudiante.</small></div></div>
        ${full.map((g) => `<div class="note warn"><div><b>${ui.esc(g.id)} sin vacantes</b>El grupo de ${ui.esc(g.turno.toLowerCase())} de ${ui.esc(g.sede)} llegó a ${store.occ(g.id)} de ${g.cap}. Asigna otro grupo disponible.</div></div>`).join('')}
      </div>
    </div>
    <div class="card">
      <div class="row"><div><h3>Actividad reciente</h3><p class="sub">Movimientos registrados en bitácora</p></div><span class="mut">Últimos ${Math.min(5, st.log.length)} registros</span></div>
      <div class="tw"><table><thead><tr><th>Hora</th><th>Movimiento</th><th>Sede</th><th>Responsable</th><th>Resultado</th></tr></thead><tbody>${rows}</tbody></table></div>
    </div>`;
}

export function mountOverview(root, _arg, rerender) {
  root.querySelector('#sd').onchange = (e) => {
    filter.sede = e.target.value;
    rerender();
  };
  root.querySelector('#cy').onchange = async (e) => {
    await store.refresh(e.target.value);
    rerender();
  };
}
