import { store } from '../core/store.js';
import { ui } from '../core/ui.js';

const filter = { sede: 'Ambas sedes', turno: 'Todos los turnos' };

export function renderGroups() {
  const st = store.get();
  const adm = store.user().perfil === 'Administrador';
  const cycle = st.activeCycle || (st.catalog.ciclos[0] || '2026-II');
  const cicloObj = (st.catalog.ciclosDetail || []).find((c) => c.codigo === cycle);
  const cicloOpen = !cicloObj || cicloObj.estado === 'Abierto';

  const G = st.groups.filter((g) =>
    (filter.sede === 'Ambas sedes' || g.sede === filter.sede) &&
    (filter.turno === 'Todos los turnos' || g.turno === filter.turno)
  );
  const cap = G.reduce((a, g) => a + g.cap, 0);
  const oc = G.reduce((a, g) => a + store.occ(g.id), 0);

  const rows = G.map((g) => {
    const o = store.occ(g.id);
    const vac = g.cap - o;
    const full = vac <= 0;
    return `<tr>
      <td><b>${ui.esc(g.id)}</b></td>
      <td>${ui.esc(g.sede)}</td>
      <td>${ui.esc(g.turno)}</td>
      <td>${g.cap}</td>
      <td><div style="display:flex;gap:8px;align-items:center;min-width:150px"><div class="bar" style="flex:1"><i class="${full ? 'g' : ''}" style="width:${g.cap ? (o / g.cap) * 100 : 0}%"></i></div><small class="mut">${o}/${g.cap}</small></div></td>
      <td><b class="${full ? '' : 't-ok'}">${vac}</b></td>
      <td>${full ? ui.pill('Lleno · No seleccionable') : ui.pill('Disponible', 'ok')}</td>
      ${adm ? `<td><button class="link" data-cap="${ui.esc(g.id)}" type="button">Editar capacidad</button></td>` : ''}
    </tr>`;
  }).join('') || '<tr><td colspan="8">No hay grupos con estos filtros.</td></tr>';

  const catHtml = adm
    ? `<div class="cols" style="grid-template-columns:1.2fr 1fr">
        <div class="card">
          <h3>Configuración de catálogos</h3><p class="sub">Acceso exclusivo del Administrador</p>
          ${[
            ['ciclos', 'Ciclos académicos', (st.catalog.ciclosDetail || []).map((c) => `${c.codigo} (${c.estado})`).join(' · ')],
            ['sedes', 'Sedes oficiales', st.catalog.sedes.join(' y ')],
            ['turnos', 'Turnos', st.catalog.turnos.join(' · ')],
          ].map(([k, title, val]) => `<div class="row" style="padding:8px 0"><div><b>${title}</b><small class="mut" style="display:block">${ui.esc(val)}</small></div><button class="btn ghost sm" data-cat="${k}" type="button">⚙ Configurar</button></div>`).join('')}
        </div>
        <div>
          <div class="note warn"><div><b>La capacidad nunca se excede</b>Los grupos llenos no pueden seleccionarse en una nueva matrícula. No se reduce la capacidad por debajo de los estudiantes ya inscritos.</div></div>
          <div class="note"><div><b>Visibilidad entre sedes</b>Secretaría consulta las vacantes de todas las sedes; solo el Administrador configura los catálogos y la capacidad.</div></div>
        </div>
      </div>`
    : '<div class="note"><div><b>Visibilidad entre sedes</b>Consultas las vacantes de todas las sedes. Solo el Administrador configura catálogos y capacidad.</div></div>';

  const allCiclos = (st.catalog.ciclosDetail || []).map((c) => c.codigo);
  return `
    <div class="head">
      <div><h1>Grupos y vacantes</h1><p class="sub">${adm ? 'Administra la oferta académica y consulta la capacidad de ambas sedes.' : 'Consulta la capacidad y las vacantes disponibles de ambas sedes.'}</p></div>
      ${adm ? '<button class="btn" id="nw" type="button">＋ Crear grupo</button>' : ''}
    </div>
    <div class="g3">
      <div class="card kpi"><small>Grupos del ciclo</small><b>${G.length}</b><span>${st.catalog.sedes.map((s) => `${G.filter((g) => g.sede === s).length} en ${s}`).join(' · ')}</span></div>
      <div class="card kpi"><small>Capacidad total</small><b>${cap}</b><span>${st.catalog.sedes.map((s) => `${G.filter((g) => g.sede === s).reduce((a, g) => a + g.cap, 0)} ${s}`).join(' · ')}</span></div>
      <div class="card kpi"><small>Vacantes disponibles</small><b>${Math.max(0, cap - oc)}</b><span>${ui.pct(cap ? (oc / cap) * 100 : 0)} de ocupación</span></div>
    </div>
    <div class="filters">
      ${ui.fld('Ciclo académico', `<select id="cy">${ui.opts(allCiclos.length ? allCiclos : st.catalog.ciclos, cycle)}</select>`)}
      ${ui.fld('Sede', `<select id="sd">${ui.opts(['Ambas sedes', ...st.catalog.sedes], filter.sede)}</select>`)}
      ${ui.fld('Turno', `<select id="tn">${ui.opts(['Todos los turnos', ...st.catalog.turnos], filter.turno)}</select>`)}
    </div>
    <div class="card" style="margin-bottom:16px">
      <div class="row">
        <div><h3>Oferta académica · ${ui.esc(cycle)}</h3><p class="sub" style="margin-bottom:0">La asignación de estudiantes corresponde a Secretaría.</p></div>
        ${ui.pill(cicloOpen ? 'Ciclo abierto' : 'Ciclo cerrado', cicloOpen ? 'ok' : 'warn')}
      </div>
      <div class="tw" style="margin-top:12px"><table><thead><tr><th>Grupo</th><th>Sede</th><th>Turno</th><th>Capacidad</th><th>Ocupación</th><th>Vacantes</th><th>Disponibilidad</th>${adm ? '<th></th>' : ''}</tr></thead><tbody>${rows}</tbody></table></div>
    </div>
    ${catHtml}`;
}

export function mountGroups(root, _arg, rerender) {
  const st = store.get();
  root.querySelector('#cy').onchange = async (e) => { await store.refresh(e.target.value); rerender(); };
  root.querySelector('#sd').onchange = (e) => { filter.sede = e.target.value; rerender(); };
  root.querySelector('#tn').onchange = (e) => { filter.turno = e.target.value; rerender(); };

  const nw = root.querySelector('#nw');
  if (nw) {
    nw.onclick = () => {
      const m = ui.modal(
        `<h2>Crear grupo</h2><p class="sub">El código se genera automáticamente por sede y turno en el ciclo ${ui.esc(st.activeCycle)}.</p>
         <div class="field"><label>Sede</label><select id="s">${ui.opts(st.catalog.sedes)}</select></div>
         <div class="field"><label>Turno</label><select id="t">${ui.opts(st.catalog.turnos)}</select></div>
         <div class="field"><label>Capacidad</label><input id="c" type="number" min="1" max="200" value="40"><div class="err" id="e" style="color:var(--ba);font-size:12px"></div></div>
         <div class="actions"><button class="btn ghost" id="x" type="button">Cancelar</button><button class="btn" id="ok" type="button">Crear grupo</button></div>`
      );
      m.querySelector('#x').onclick = ui.close;
      m.querySelector('#ok').onclick = async () => {
        const cap = +m.querySelector('#c').value;
        if (!(cap >= 1 && cap <= 200)) return (m.querySelector('#e').textContent = 'La capacidad debe estar entre 1 y 200.');
        const res = await store.createGroup({
          ciclo: st.activeCycle,
          sede: m.querySelector('#s').value,
          turno: m.querySelector('#t').value,
          cap,
        });
        if (res.err) return (m.querySelector('#e').textContent = res.err);
        ui.close();
        ui.toast('Grupo ' + res.group.id + ' creado');
        rerender();
      };
    };
  }

  root.onclick = (e) => {
    const b = e.target.closest('[data-cap]');
    const c = e.target.closest('[data-cat]');
    if (b) {
      const g = store.get().groups.find((x) => x.id === b.dataset.cap);
      if (!g) return;
      const o = store.occ(g.id);
      const m = ui.modal(
        `<h2>Capacidad de ${ui.esc(g.id)}</h2><p class="sub">${o} estudiantes inscritos. No puedes reducirla por debajo de ese número.</p>
         <input id="c" type="number" min="${o}" max="200" value="${g.cap}">
         <div id="e" style="color:var(--ba);font-size:12px;margin-top:4px"></div>
         <div class="actions"><button class="btn ghost" id="x" type="button">Cancelar</button><button class="btn" id="ok" type="button">Guardar</button></div>`
      );
      m.querySelector('#x').onclick = ui.close;
      m.querySelector('#ok').onclick = async () => {
        const n = +m.querySelector('#c').value;
        if (!(n >= o && n <= 200)) return (m.querySelector('#e').textContent = `Ingresa un valor entre ${o} y 200.`);
        const res = await store.updateGroupCap(g.id, n);
        if (res.err) return (m.querySelector('#e').textContent = res.err);
        ui.close();
        ui.toast('Capacidad actualizada');
        rerender();
      };
    } else if (c) {
      openCatalogModal(c.dataset.cat, rerender);
    }
  };
}

function openCatalogModal(k, rerender) {
  const st = store.get();
  const items = k === 'ciclos' ? (st.catalog.ciclosDetail || []) : st.catalog[k];
  const rows = k === 'ciclos'
    ? items.map((x) => `<div class="row" style="padding:6px 0"><span><b>${ui.esc(x.codigo)}</b> <small class="mut">(${ui.esc(x.estado)} · Mat ${ui.money(x.montoMatricula)} / Men ${ui.money(x.montoMensualidad)})</small></span><span style="display:flex;gap:8px"><button class="link" data-tg="${ui.esc(x.codigo)}" data-st="${x.estado === 'Abierto' ? 'Cerrado' : 'Abierto'}" type="button">${x.estado === 'Abierto' ? 'Cerrar' : 'Abrir'}</button><button class="link" data-rm="${ui.esc(x.codigo)}" type="button">Quitar</button></span></div>`).join('')
    : items.map((x) => `<div class="row" style="padding:6px 0"><span>${ui.esc(x)}</span><button class="link" data-rm="${ui.esc(x)}" type="button">Quitar</button></div>`).join('');

  const m2 = ui.modal(
    `<h2>Configurar ${ui.esc(k)}</h2><p class="sub">Agrega o depura valores. Los registros en uso están protegidos por integridad referencial.</p>
     <div id="li">${rows}</div>
     <div style="display:flex;gap:8px;margin-top:10px"><input id="nv" placeholder="${k === 'ciclos' ? 'Ej. 2027-I' : 'Nuevo valor'}"><button class="btn" id="ad" type="button">Agregar</button></div>
     <div id="e" style="color:var(--ba);font-size:12px;margin-top:4px"></div>
     <div class="actions"><button class="btn ghost" id="x" type="button">Cerrar</button></div>`
  );
  m2.querySelector('#x').onclick = () => { ui.close(); rerender(); };
  m2.querySelector('#ad').onclick = async () => {
    const val = m2.querySelector('#nv').value.trim();
    if (!val) return;
    const res = await store.addCatalog(k, { value: val });
    if (res.err) return (m2.querySelector('#e').textContent = res.err);
    ui.toast('Catálogo actualizado');
    openCatalogModal(k, rerender);
  };
  m2.querySelector('#li').onclick = async (ev) => {
    const rm = ev.target.closest('[data-rm]');
    const tg = ev.target.closest('[data-tg]');
    if (tg) {
      const res = await store.toggleCicloStatus(tg.dataset.tg, tg.dataset.st);
      if (res.err) return (m2.querySelector('#e').textContent = res.err);
      ui.toast('Estado del ciclo actualizado');
      openCatalogModal(k, rerender);
    } else if (rm) {
      const res = await store.removeCatalog(k, rm.dataset.rm);
      if (res.err) return (m2.querySelector('#e').textContent = res.err);
      ui.toast('Valor eliminado');
      openCatalogModal(k, rerender);
    }
  };
}
