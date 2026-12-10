import { store } from '../core/store.js';
import { ui } from '../core/ui.js';

const dPad = { sede: 'Ambas sedes', grupo: 'Todos los grupos', hab: 'Todos', q: '' };
let apPad = { ...dPad };
let asc = true;
const stPad = { page: 1 };
const PER = 8;

function padronList() {
  const q = apPad.q.toLowerCase();
  return store.enr()
    .filter((e) =>
      (apPad.sede === 'Ambas sedes' || e.sede === apPad.sede) &&
      (apPad.grupo === 'Todos los grupos' || e.group === apPad.grupo) &&
      (apPad.hab === 'Todos' || (apPad.hab === 'Habilitados') === store.hab(e)) &&
      (!q || (e.dni + ' ' + e.apellidos + ' ' + e.nombres).toLowerCase().includes(q))
    )
    .sort((a, b) => {
      const x = (a.apellidos + a.nombres).localeCompare(b.apellidos + b.nombres, 'es');
      return asc ? x : -x;
    });
}

const padronRow = (e) => [
  e.apellidos + ', ' + e.nombres,
  e.dni,
  e.code,
  e.sede,
  e.group,
  e.status,
  store.hab(e) ? 'Habilitado' : 'No habilitado',
  e.pay.st === 'Verificado' ? 'Pago verificado' : e.pay.st,
];

function padronTable() {
  const l = padronList();
  stPad.page = Math.min(stPad.page, Math.max(1, Math.ceil(l.length / PER)));
  const r = l.slice((stPad.page - 1) * PER, stPad.page * PER).map((e) => `
    <tr>
      <td><b>${ui.esc(e.apellidos + ', ' + e.nombres)}</b><small>DNI ${ui.esc(e.dni)}</small></td>
      <td>${ui.esc(e.code)}</td>
      <td>${ui.esc(e.sede)}</td>
      <td>${ui.esc(e.group)}</td>
      <td>${ui.pill(e.status, 'pri')}</td>
      <td>${store.hab(e) ? ui.pill('Habilitado', 'ok') : ui.pill('No habilitado')}</td>
      <td class="${e.pay.st === 'Verificado' ? 't-ok' : e.pay.st === 'Pendiente' ? 't-warn' : 't-bad'}">${e.pay.st === 'Verificado' ? 'Pago verificado' : ui.esc(e.pay.st)}</td>
    </tr>`).join('') || '<tr><td colspan="7">Sin resultados.</td></tr>';
  return `<div class="tw"><table><thead><tr><th>Estudiante / DNI</th><th>Matrícula</th><th>Sede</th><th>Grupo</th><th>Matrícula</th><th>Habilitación</th><th>Verificación</th></tr></thead><tbody>${r}</tbody></table></div>${ui.pager(l.length, PER, stPad.page, 'estudiantes · Sin duplicados')}`;
}

export function renderPadron() {
  const st = store.get();
  const c = st.catalog;
  const cycle = st.activeCycle || (c.ciclos[0] || '2026-II');
  const E = store.enr();
  const nh = E.filter(store.hab).length;
  const allCiclos = (c.ciclosDetail || []).map((x) => x.codigo);

  return `
    <div class="head">
      <div><h1>Padrón consolidado</h1><p class="sub">Relación académica actualizada entre sedes, sin duplicidad por ciclo.</p></div>
      <div style="display:flex;gap:8px"><button class="btn ghost" id="pdf" type="button">📄 PDF</button><button class="btn" id="csv" type="button">⬇ CSV</button></div>
    </div>
    <div class="card" style="margin-bottom:14px">
      <div class="filters">
        ${ui.fld('Ciclo académico', `<select id="cy">${ui.opts(allCiclos.length ? allCiclos : c.ciclos, cycle)}</select>`)}
        ${ui.fld('Sede', `<select id="sd">${ui.opts(['Ambas sedes', ...c.sedes], dPad.sede)}</select>`)}
        ${ui.fld('Grupo', `<select id="gp">${ui.opts(['Todos los grupos', ...st.groups.map((g) => g.id)], dPad.grupo)}</select>`)}
        ${ui.fld('Habilitación', `<select id="hb">${ui.opts(['Todos', 'Habilitados', 'No habilitados'], dPad.hab)}</select>`)}
        <button class="btn" id="ap" type="button">⏷ Aplicar filtros</button>
      </div>
      <div class="row"><input id="q" type="search" placeholder="Buscar por DNI o apellidos" style="max-width:300px" value="${ui.esc(dPad.q)}"><button class="link" id="ord" type="button">Orden: apellidos, de ${asc ? 'A a Z' : 'Z a A'}</button></div>
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;align-items:center">
      <span class="pill pri">• ${E.length} matrículas activas</span>
      <span class="pill ok">• ${nh} habilitados</span>
      <span class="pill warn">• ${E.length - nh} no habilitados</span>
      <span class="mut" style="font-size:12.5px">Actualización: ${ui.dt(store.now())}</span>
    </div>
    <div class="card">
      <div class="row"><div><h3>Padrón académico · ${ui.esc(cycle)}</h3><p class="sub" style="margin-bottom:0">Los archivos exportados respetan los filtros aplicados.</p></div>${ui.pill('Solo lectura')}</div>
      <div id="tbl" style="margin-top:12px">${padronTable()}</div>
    </div>
    <div class="note"><div><b>El padrón distingue la habilitación académica</b>Las ${E.length} matrículas están activas. Los ${E.length - nh} estudiantes no habilitados corresponden a pagos pendientes u observados; no se excluyen de la relación académica.</div></div>`;
}

export function mountPadron(root, _arg, rerender) {
  const T = root.querySelector('#tbl');
  const redraw = () => { T.innerHTML = padronTable(); };
  ui.bindPager(T, stPad, redraw);

  root.querySelector('#cy').onchange = async (e) => { await store.refresh(e.target.value); rerender(); };
  [['sd', 'sede'], ['gp', 'grupo'], ['hb', 'hab']].forEach(([id, k]) => {
    root.querySelector('#' + id).onchange = (e) => { dPad[k] = e.target.value; };
  });
  root.querySelector('#q').oninput = (e) => { dPad.q = e.target.value; };
  root.querySelector('#q').onkeydown = (e) => { if (e.key === 'Enter') root.querySelector('#ap').click(); };
  root.querySelector('#ap').onclick = () => { apPad = { ...dPad }; stPad.page = 1; redraw(); ui.toast('Filtros aplicados · ' + padronList().length + ' resultados'); };
  root.querySelector('#ord').onclick = () => { asc = !asc; rerender(); };
  root.querySelector('#csv').onclick = () => {
    const cy = store.get().activeCycle || '2026-II';
    ui.csv(`padron_${cy}.csv`, ['Estudiante', 'DNI', 'Matrícula', 'Sede', 'Grupo', 'Estado', 'Habilitación', 'Verificación'], padronList().map(padronRow));
  };
  root.querySelector('#pdf').onclick = () => {
    const cy = store.get().activeCycle || '2026-II';
    const l = padronList();
    ui.print(`<div style="font-family:Arial,sans-serif"><h2>SIGMA–FP · Padrón académico ${ui.esc(cy)}</h2><p>Academia Full Praxis E.I.R.L. · ${l.length} registros · Emitido ${ui.dt(store.now())}</p><table style="width:100%;border-collapse:collapse;font-size:11px"><thead><tr>${['Estudiante', 'DNI', 'Matrícula', 'Sede', 'Grupo', 'Estado', 'Habilitación', 'Verificación'].map((h) => `<th style="border-bottom:2px solid #333;text-align:left;padding:4px">${h}</th>`).join('')}</tr></thead><tbody>${l.map((e) => `<tr>${padronRow(e).map((x) => `<td style="border-bottom:1px solid #ddd;padding:4px">${ui.esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
    ui.toast('Elige “Guardar como PDF” en el cuadro de impresión');
  };
}

const dRep = { sede: 'Ambas sedes', grupo: 'Todos los grupos' };
let apRep = { ...dRep };

function repData() {
  const st = store.get();
  const E = store.enr().filter((e) =>
    (apRep.sede === 'Ambas sedes' || e.sede === apRep.sede) &&
    (apRep.grupo === 'Todos los grupos' || e.group === apRep.grupo)
  );
  const G = st.groups.filter((g) =>
    (apRep.sede === 'Ambas sedes' || g.sede === apRep.sede) &&
    (apRep.grupo === 'Todos los grupos' || g.id === apRep.grupo)
  );
  return { E, G, st };
}

export function renderReports() {
  const { E, G, st } = repData();
  const c = st.catalog;
  const cycle = st.activeCycle || (c.ciclos[0] || '2026-II');
  const N = E.length;
  const count = (arr, p) => arr.filter((e) => e.pay.st === p).length;
  const P = count(E, 'Pendiente');
  const O = count(E, 'Observado');
  const cap = G.reduce((a, g) => a + g.cap, 0);
  const sedes = c.sedes.filter((s) => apRep.sede === 'Ambas sedes' || s === apRep.sede);

  const bars = sedes.map((s) => {
    const x = E.filter((e) => e.sede === s);
    return `<div class="sede"><div class="t"><b>${ui.esc(s)}</b><span>${x.length} matrículas</span></div><div class="bar" style="width:${Math.max(8, (x.length / Math.max(1, E.length)) * 100)}%"><i style="width:${(count(x, 'Verificado') / Math.max(1, x.length)) * 100}%"></i><i class="w" style="width:${(count(x, 'Pendiente') / Math.max(1, x.length)) * 100}%"></i><i class="b" style="width:${(count(x, 'Observado') / Math.max(1, x.length)) * 100}%"></i></div><small class="mut">${count(x, 'Verificado')} verificados · ${count(x, 'Pendiente')} pendientes · ${count(x, 'Observado')} observados</small></div>`;
  }).join('');

  const pend = sedes.map((s) => {
    const x = E.filter((e) => e.sede === s);
    const p = count(x, 'Pendiente');
    return `<tr><td>${ui.esc(s)}</td><td class="t-warn"><b style="font-size:18px;font-weight:500">${p}</b></td><td>${ui.pct(x.length ? (p / x.length) * 100 : 0)}</td></tr>`;
  }).join('') + `<tr><td>Total</td><td><b style="font-size:18px;font-weight:500">${P}</b></td><td>${ui.pct(N ? (P / N) * 100 : 0)}</td></tr>`;

  const occ = G.map((g) => {
    const o = E.filter((e) => e.group === g.id).length;
    const full = o >= g.cap;
    return `<tr><td><b>${ui.esc(g.id)}</b></td><td>${ui.esc(g.sede)}</td><td>${o}</td><td>${g.cap}</td><td><div style="display:flex;gap:8px;align-items:center;min-width:160px"><div class="bar" style="flex:1"><i style="width:${g.cap ? (o / g.cap) * 100 : 0}%"></i></div><small class="mut">${Math.round(g.cap ? (o / g.cap) * 100 : 0)} %</small></div></td><td>${g.cap - o}</td><td>${full ? ui.pill('Lleno') : ui.pill('Disponible', 'ok')}</td></tr>`;
  }).join('');

  const allCiclos = (c.ciclosDetail || []).map((x) => x.codigo);
  return `
    <div id="rep">
      <div class="head">
        <div><h1>Reportes de gestión</h1><p class="sub">Indicadores para la toma de decisiones, consolidados entre sedes.</p></div>
        <div style="display:flex;gap:8px"><button class="btn ghost" id="pdf" type="button">📄 Exportar PDF</button><button class="btn" id="csv" type="button">⬇ Exportar CSV</button></div>
      </div>
      <div class="filters">
        ${ui.fld('Ciclo académico', `<select id="cy">${ui.opts(allCiclos.length ? allCiclos : c.ciclos, cycle)}</select>`)}
        ${ui.fld('Sede', `<select id="sd">${ui.opts(['Ambas sedes', ...c.sedes], dRep.sede)}</select>`)}
        ${ui.fld('Grupo', `<select id="gp">${ui.opts(['Todos los grupos', ...st.groups.map((g) => g.id)], dRep.grupo)}</select>`)}
        <button class="btn ghost" id="ap" type="button">⟳ Actualizar reporte</button>
      </div>
      <div class="g3">
        <div class="card kpi"><small>Matrículas activas</small><b>${N}</b><span>Ciclo ${ui.esc(cycle)} · ${ui.esc(apRep.sede)}</span></div>
        <div class="card kpi"><small>Activas con pago pendiente</small><b>${P}</b><span>${ui.pct(N ? (P / N) * 100 : 0)} del total · No habilitadas</span></div>
        <div class="card kpi"><small>Ocupación consolidada</small><b>${Math.round(cap ? (N / cap) * 100 : 0)} %</b><span>${N} / ${cap} · ${Math.max(0, cap - N)} vacantes disponibles</span></div>
      </div>
      <div class="cols">
        <div class="card"><h3>Matrículas por ciclo y sede</h3><p class="sub">${ui.esc(cycle)} · ${N} matrículas activas</p>${bars}<small class="mut">🟢 Verificado · 🟡 Pendiente · 🔴 Observado</small></div>
        <div class="card"><h3>Activas con pago pendiente</h3><p class="sub">Matrícula activa no equivale a habilitación</p><table><thead><tr><th>Sede</th><th>Pendientes</th><th>% de activas</th></tr></thead><tbody>${pend}</tbody></table><small class="mut">Además: ${O} pagos observados. Total no habilitados: ${P + O}.</small></div>
      </div>
      <div class="card">
        <div class="row"><div><h3>Ocupación por grupo</h3><p class="sub">Capacidad configurada, matrícula activa y vacantes restantes.</p></div>${ui.pill(G.length + ' grupos', 'pri')}</div>
        <div class="tw"><table><thead><tr><th>Grupo</th><th>Sede</th><th>Matriculados</th><th>Capacidad</th><th>Ocupación</th><th>Vacantes</th><th>Estado</th></tr></thead><tbody>${occ}</tbody></table></div>
      </div>
    </div>`;
}

export function mountReports(root, _arg, rerender) {
  root.querySelector('#cy').onchange = async (e) => { await store.refresh(e.target.value); rerender(); };
  root.querySelector('#sd').onchange = (e) => { dRep.sede = e.target.value; };
  root.querySelector('#gp').onchange = (e) => { dRep.grupo = e.target.value; };
  root.querySelector('#ap').onclick = () => { apRep = { ...dRep }; ui.toast('Reporte actualizado'); rerender(); };
  root.querySelector('#csv').onclick = () => {
    const D = repData();
    const cy = D.st.activeCycle || '2026-II';
    ui.csv(`reporte_ocupacion_${cy}.csv`, ['Grupo', 'Sede', 'Matriculados', 'Capacidad', 'Ocupación %', 'Vacantes', 'Verificados', 'Pendientes', 'Observados'], D.G.map((g) => {
      const x = D.E.filter((e) => e.group === g.id);
      return [g.id, g.sede, x.length, g.cap, Math.round((x.length / g.cap) * 100), g.cap - x.length, x.filter((e) => e.pay.st === 'Verificado').length, x.filter((e) => e.pay.st === 'Pendiente').length, x.filter((e) => e.pay.st === 'Observado').length];
    }));
  };
  root.querySelector('#pdf').onclick = () => {
    ui.print(`<div style="font-family:Arial,sans-serif;padding:10px">${root.querySelector('#rep').innerHTML.replace(/<button[^>]*>.*?<\/button>/g, '')}</div>`);
    ui.toast('Elige “Guardar como PDF” en el cuadro de impresión');
  };
}
