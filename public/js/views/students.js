import { store } from '../core/store.js';
import { ui } from '../core/ui.js';

const listFilter = { q: '', sede: 'Ambas sedes', grupo: 'Todos', pago: 'Todos los estados', hab: 'Todas', estado: 'Activas', page: 1 };
const PER_PAGE = 8;

function filteredList() {
  const q = listFilter.q.toLowerCase();
  return store.allIncludingCancelled().filter((e) =>
    (listFilter.estado === 'Todas' || (listFilter.estado === 'Activas' ? e.status === 'Activa' : e.status === 'Anulada')) &&
    (listFilter.sede === 'Ambas sedes' || e.sede === listFilter.sede) &&
    (listFilter.grupo === 'Todos' || e.group === listFilter.grupo) &&
    (listFilter.pago === 'Todos los estados' || e.pay.st === listFilter.pago) &&
    (listFilter.hab === 'Todas' || (listFilter.hab === 'Habilitados') === store.hab(e)) &&
    (!q || (e.dni + ' ' + e.nombres + ' ' + e.apellidos + ' ' + e.code).toLowerCase().includes(q))
  );
}

function renderTable() {
  const l = filteredList();
  const pages = Math.max(1, Math.ceil(l.length / PER_PAGE));
  listFilter.page = Math.min(listFilter.page, pages);
  const rows = l.slice((listFilter.page - 1) * PER_PAGE, listFilter.page * PER_PAGE).map((e) => `
    <tr>
      <td><b>${ui.esc(e.nombres + ' ' + e.apellidos)}</b><small>DNI ${ui.esc(e.dni)}</small></td>
      <td><b>${ui.esc(e.code.replace('FP-', 'FP '))}</b><small>${ui.esc(e.cycle)}</small></td>
      <td><b>${ui.esc(e.sede)}</b><small>${ui.esc(e.group)}</small></td>
      <td>${ui.pill(e.status, e.status === 'Activa' ? 'pri' : 'bad')}</td>
      <td>${ui.payPill(e.pay.st)}</td>
      <td>${ui.habPill(e)}</td>
      <td><a class="link" href="#/ficha/${encodeURIComponent(e.code)}">Ver ficha →</a></td>
    </tr>`).join('') || '<tr><td colspan="7">No hay matrículas con estos filtros.</td></tr>';

  return `<div class="tw"><table><thead><tr><th>Estudiante / DNI</th><th>Matrícula / ciclo</th><th>Sede / grupo</th><th>Matrícula</th><th>Pago</th><th>Habilitación</th><th>Acción</th></tr></thead><tbody>${rows}</tbody></table></div>${ui.pager(l.length, PER_PAGE, listFilter.page, 'matrículas')}`;
}

export function renderStudents() {
  const st = store.get();
  const E = store.enr();
  const nh = E.filter(store.hab).length;
  const u = store.user();

  return `
    <div class="head">
      <div><h1>Estudiantes y matrículas</h1><p class="sub">Consulta el registro único de estudiantes y sus matrículas del ciclo ${ui.esc(st.activeCycle)}.</p></div>
      ${u.perfil === 'Secretaría' ? '<a class="btn" href="#/nueva">＋ Nueva matrícula</a>' : ''}
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">
      <span class="pill pri">• ${E.length} matrículas activas</span>
      <span class="pill ok">• ${nh} habilitados</span>
      <span class="pill warn">• ${E.length - nh} no habilitados</span>
    </div>
    <div class="card" style="margin-bottom:16px">
      <div class="filters">
        ${ui.fld('Buscar estudiante', `<input id="q" type="search" placeholder="DNI, nombres o código" value="${ui.esc(listFilter.q)}">`)}
        ${ui.fld('Estado matrícula', `<select id="es">${ui.opts(['Activas', 'Anuladas', 'Todas'], listFilter.estado)}</select>`)}
        ${ui.fld('Sede', `<select id="sd">${ui.opts(['Ambas sedes', ...st.catalog.sedes], listFilter.sede)}</select>`)}
        ${ui.fld('Grupo', `<select id="gp">${ui.opts(['Todos', ...st.groups.map((g) => g.id)], listFilter.grupo)}</select>`)}
        ${ui.fld('Pago', `<select id="pg">${ui.opts(['Todos los estados', 'Verificado', 'Pendiente', 'Observado'], listFilter.pago)}</select>`)}
        ${ui.fld('Habilitación', `<select id="hb">${ui.opts(['Todas', 'Habilitados', 'No habilitados'], listFilter.hab)}</select>`)}
        <button class="link" id="clr" type="button" style="padding-bottom:10px">Limpiar filtros</button>
      </div>
    </div>
    <div class="card">
      <div class="row">
        <div><h3>Registro de matrículas</h3><p class="sub" style="margin-bottom:0">Un DNI identifica al estudiante entre Juliaca y Azángaro.</p></div>
        <button class="btn ghost" id="dni" type="button">🪪 Consultar por DNI</button>
      </div>
      <div id="tbl" style="margin-top:12px">${renderTable()}</div>
    </div>
    <div class="note"><div><b>Matrícula y habilitación son estados diferentes</b>Una matrícula activa conserva la vacante asignada. Solo un pago verificado habilita académicamente; un pago pendiente u observado no habilita.</div></div>`;
}

export function mountStudents(root, _arg, rerender) {
  const T = root.querySelector('#tbl');
  const redraw = () => { T.innerHTML = renderTable(); };
  ui.bindPager(T, listFilter, redraw);
  root.querySelector('#q').oninput = (e) => { listFilter.q = e.target.value; listFilter.page = 1; redraw(); };
  [['es', 'estado'], ['sd', 'sede'], ['gp', 'grupo'], ['pg', 'pago'], ['hb', 'hab']].forEach(([id, key]) => {
    root.querySelector('#' + id).onchange = (e) => { listFilter[key] = e.target.value; listFilter.page = 1; rerender(); };
  });
  root.querySelector('#clr').onclick = () => {
    Object.assign(listFilter, { q: '', sede: 'Ambas sedes', grupo: 'Todos', pago: 'Todos los estados', hab: 'Todas', estado: 'Activas', page: 1 });
    rerender();
  };
  root.querySelector('#dni').onclick = () => {
    const m = ui.modal(
      '<h2>Consultar por DNI</h2><p class="sub">Identidad única entre ambas sedes.</p><input id="d" maxlength="8" inputmode="numeric" placeholder="8 dígitos"><div id="res" style="margin-top:12px"></div><div class="actions"><button class="btn ghost" id="x" type="button">Cerrar</button><button class="btn" id="go" type="button">Consultar</button></div>'
    );
    m.querySelector('#x').onclick = ui.close;
    m.querySelector('#go').onclick = async () => {
      const d = m.querySelector('#d').value.trim();
      const o = m.querySelector('#res');
      if (!/^\d{8}$/.test(d)) {
        o.innerHTML = '<div class="note bad">Ingresa un DNI de 8 dígitos.</div>';
        return;
      }
      const res = await store.lookupDni(d, store.get().activeCycle);
      if (res.err) {
        o.innerHTML = `<div class="note bad">${ui.esc(res.err)}</div>`;
        return;
      }
      if (res.activeEnrollment) {
        const e = res.activeEnrollment;
        o.innerHTML = `<div class="note ok"><div><b>${ui.esc(e.nombres + ' ' + e.apellidos)}</b>${ui.esc(e.code)} · ${ui.esc(e.sede)} · ${ui.esc(e.group)}<br><a class="link" href="#/ficha/${encodeURIComponent(e.code)}" onclick="document.getElementById('modal').hidden=true">Ver ficha →</a></div></div>`;
      } else if (res.student) {
        const s = res.student;
        o.innerHTML = `<div class="note"><div><b>${ui.esc(s.nombres + ' ' + s.apellidos)}</b>Persona registrada sin matrícula activa en ${ui.esc(store.get().activeCycle)}. Puedes matricularlo en “Nueva matrícula”.</div></div>`;
      } else {
        o.innerHTML = '<div class="note warn">No existe un registro con ese DNI. Puedes crear la matrícula desde “Nueva matrícula”.</div>';
      }
    };
  };
}

export function renderNewEnrollment() {
  const c = store.get().catalog;
  const activeCiclos = (c.ciclosDetail || []).filter((x) => x.estado === 'Abierto').map((x) => x.codigo);
  return `
    <div class="crumb2"><a href="#/matriculas">Estudiantes y matrículas</a> / Nuevo registro</div>
    <div class="head"><div><h1>Nueva matrícula</h1><p class="sub">Busca primero al estudiante por DNI para evitar registros duplicados entre sedes.</p></div><a class="btn ghost" href="#/matriculas">← Volver al listado</a></div>
    <div class="stepper" id="stp"><span>1 Identificar estudiante</span><span>2 Asignar vacante</span><span>3 Confirmar matrícula</span></div>
    <div class="note bad" id="blk" hidden></div>
    <div class="cols" style="margin-top:14px">
      <div>
        <div class="card">
          <h3>Datos del estudiante</h3><p class="sub">Identidad única por DNI en ambas sedes</p>
          <div class="form2">
            <div class="field full">
              <label class="req" for="dni">DNI del estudiante</label>
              <div style="display:flex;gap:8px"><input id="dni" maxlength="8" inputmode="numeric" placeholder="8 dígitos"><button class="btn" id="bd" type="button">Buscar DNI</button></div>
              <div id="dm" class="mut" style="font-size:12.5px;margin-top:4px"></div>
            </div>
            <div class="field"><label class="req" for="nom">Nombres</label><input id="nom"></div>
            <div class="field"><label class="req" for="ape">Apellidos</label><input id="ape"></div>
            <div class="field"><label for="nac">Fecha de nacimiento</label><input id="nac" type="date"></div>
            <div class="field"><label class="req" for="tel">Teléfono del estudiante</label><input id="tel" inputmode="tel" maxlength="9" placeholder="9 dígitos"></div>
            <div class="field full"><label for="mail">Correo electrónico</label><input id="mail" type="email"></div>
            <div class="field"><label for="ref">Contacto de referencia</label><input id="ref" placeholder="Nombre · Parentesco"></div>
            <div class="field"><label for="reft">Teléfono de contacto</label><input id="reft" maxlength="9"></div>
          </div>
        </div>
        <div class="card" style="margin-top:14px">
          <h3>Asignación académica y pago inicial</h3><p class="sub">La consulta de vacantes no reserva ni registra una matrícula.</p>
          <div class="form2">
            <div class="field"><label class="req">Ciclo académico</label><select id="cy">${ui.opts(activeCiclos.length ? activeCiclos : c.ciclos)}</select></div>
            <div class="field"><label class="req">Sede solicitada</label><select id="sd">${ui.opts(c.sedes)}</select></div>
            <div class="field"><label class="req">Turno</label><select id="tn">${ui.opts(c.turnos)}</select></div>
            <div class="field"><label class="req">Grupo</label><select id="gp"></select></div>
            <div class="field"><label for="met">Método de pago</label><select id="met">${ui.opts(['Depósito', 'Yape/Plin', 'Transferencia', 'Efectivo'])}</select></div>
            <div class="field"><label for="op">N.º de operación (opcional)</label><input id="op" maxlength="30" placeholder="Se genera si se omite"></div>
          </div>
          <div class="field" style="margin-top:14px"><label for="dsc">Descuento (S/)</label><input id="dsc" type="number" min="0" max="350" step="0.01" value="0" style="max-width:200px"></div>
          <div class="row" id="gi" style="background:var(--bg);border-radius:9px;padding:12px;margin-top:14px"></div>
          <p class="mut" id="gn" style="font-size:12.5px;margin-bottom:0"></p>
        </div>
      </div>
      <div><div class="card" id="cf"></div><p class="mut" style="font-size:12.5px">Secretaría registra y asigna. La verificación del pago corresponde únicamente a Tesorería.</p></div>
    </div>`;
}

export function mountNewEnrollment(root) {
  const $ = (id) => root.querySelector('#' + id);
  let dup = null;
  let checked = false;

  const setMsg = (t, k = 'ok') => { $('dm').innerHTML = t ? `<span class="t-${k}">${ui.esc(t)}</span>` : ''; };
  const lockPerson = (b) => { ['nom', 'ape', 'nac'].forEach((i) => { $(i).readOnly = b; }); };

  function getCycleFees() {
    const c = (store.get().catalog.ciclosDetail || []).find((x) => x.codigo === $('cy').value);
    return { mat: c ? c.montoMatricula : 100, men: c ? c.montoMensualidad : 350 };
  }

  async function searchDni() {
    const d = $('dni').value.trim();
    dup = null;
    checked = false;
    if (!/^\d{8}$/.test(d)) {
      setMsg('Ingresa un DNI de 8 dígitos.', 'bad');
      lockPerson(false);
      return sync();
    }
    setMsg('Consultando registro centralizado…', 'mut');
    const res = await store.lookupDni(d, $('cy').value);
    if (res.err) {
      setMsg(res.err, 'bad');
      return sync();
    }
    if (res.student) {
      const s = res.student;
      $('nom').value = s.nombres;
      $('ape').value = s.apellidos;
      $('nac').value = s.nac || '';
      $('tel').value = s.tel || '';
      $('mail').value = s.email || '';
      $('ref').value = s.ref || '';
      $('reft').value = s.reft || '';
      lockPerson(true);
      setMsg('✓ Estudiante encontrado · No se creará otro registro de persona');
      dup = res.activeEnrollment || null;
    } else {
      lockPerson(false);
      setMsg('DNI nuevo · se creará el registro del estudiante.', 'mut');
    }
    checked = true;
    sync();
  }

  function groups() {
    return store.get().groups.filter((g) => g.ciclo === $('cy').value && g.sede === $('sd').value && g.turno === $('tn').value);
  }

  function sync() {
    const G = groups();
    const cur = $('gp').value;
    $('gp').innerHTML = G.length
      ? G.map((g) => {
          const vac = g.cap - store.occ(g.id);
          return `<option value="${ui.esc(g.id)}" ${vac <= 0 ? 'disabled' : ''}>${ui.esc(g.id)} · ${vac > 0 ? vac + ' vacantes' : 'Lleno'}</option>`;
        }).join('')
      : '<option value="">Sin grupos</option>';
    const ok = G.filter((g) => g.cap - store.occ(g.id) > 0);
    const sel = G.find((g) => g.id === cur && g.cap - store.occ(g.id) > 0) || ok[0];
    if (sel) $('gp').value = sel.id;

    const full = G.filter((g) => store.occ(g.id) >= g.cap);
    $('gi').innerHTML = sel
      ? `<span>${ui.esc(sel.id)} · ${store.occ(sel.id)} inscritos de ${sel.cap}</span>${ui.pill(sel.cap - store.occ(sel.id) + ' disponibles', 'ok')}`
      : '<span>No hay grupos con vacantes para esta sede y turno.</span>';
    $('gn').textContent = full.length
      ? full.map((g) => `${g.id}: ${g.cap}/${g.cap} · Lleno, no seleccionable.`).join(' ') + ' Nunca se excede la capacidad del grupo.'
      : 'Nunca se excede la capacidad del grupo.';

    const s = $('stp').children;
    s[0].className = checked ? 'done' : 'on';
    s[1].className = checked ? (sel ? 'done' : 'on') : '';
    s[2].className = checked && sel && !dup ? 'on' : '';

    const b = $('blk');
    b.hidden = !dup;
    if (dup) {
      b.innerHTML = `<div><b>Registro bloqueado: el estudiante ya tiene una matrícula activa en ${ui.esc(dup.cycle)}</b>${ui.esc(dup.nombres + ' ' + dup.apellidos)} · DNI ${ui.esc(dup.dni)} · ${ui.esc(dup.code)} · Sede ${ui.esc(dup.sede)} · Grupo ${ui.esc(dup.group)}. No se permite otra matrícula en el mismo ciclo, aunque sea en otra sede.</div>`;
    }

    const fees = getCycleFees();
    $('dsc').max = fees.men;
    const dsc = Math.min(fees.men, Math.max(0, parseFloat($('dsc').value) || 0));
    const tot = fees.mat + fees.men - dsc;
    const hr = sel ? (sel.horario || (sel.turno === 'Mañana' ? '8:00 a. m. – 1:00 p. m.' : '2:00 p. m. – 7:00 p. m.')) : '—';

    $('cf').innerHTML = `
      <div class="row"><h3>Resumen de matrícula</h3>${dup ? ui.pill('Bloqueada', 'bad') : checked ? ui.pill('Lista', 'ok') : ui.pill('Sin identificar')}</div>
      <p class="mut" style="margin:2px 0 10px">${ui.esc($('cy').value)} · ${ui.esc(($('nom').value + ' ' + $('ape').value).trim() || 'Estudiante sin identificar')}</p>
      <div class="kv"><small>Derecho de matrícula</small><b>${ui.money(fees.mat)}</b></div>
      <div class="kv"><small>Primera mensualidad</small><b>${ui.money(fees.men)}</b></div>
      <div class="kv"><small>Descuento</small><b>- ${ui.money(dsc)}</b></div>
      <div class="kv" style="border-top:1px solid var(--line);margin-top:6px;padding-top:10px"><small>Total a pagar</small><b style="font-size:20px">${ui.money(tot)}</b></div>
      <small class="t-warn">Estado inicial: pendiente de pago</small>
      ${dup ? `<div class="note bad"><div><b>Matrícula existente en ${ui.esc(dup.sede)}</b>Consulta la ficha ${ui.esc(dup.code)}. No es posible confirmar este nuevo registro.</div></div>` : ''}
      <div class="grp"><small>TU GRUPO</small><h3>${sel ? ui.esc(sel.id + ' · ' + $('sd').value) : 'Sin grupo'}</h3><p>Lunes a viernes · ${ui.esc(hr)}</p><p>Modalidad presencial · Turno ${ui.esc($('tn').value.toLowerCase())}</p></div>
      <div class="note warn"><div><b>El pago se registra por separado</b>Confirmar la matrícula no marca la mensualidad como pagada.</div></div>
      <div style="display:flex;gap:8px;flex-direction:column;margin-top:14px">
        <button class="btn" id="ok" type="button" ${dup || !sel ? 'disabled' : ''}>Confirmar matrícula →</button>
        ${dup ? `<a class="btn ghost" href="#/ficha/${encodeURIComponent(dup.code)}">Ver matrícula existente</a>` : '<a class="btn ghost" href="#/matriculas">Cancelar</a>'}
      </div>`;
    $('ok').onclick = confirmar;
  }

  async function confirmar() {
    root.querySelectorAll('.err').forEach((x) => x.remove());
    const fees = getCycleFees();
    const dsc = parseFloat($('dsc').value || 0);
    const d = {
      dni: $('dni').value.trim(),
      nombres: $('nom').value.trim(),
      apellidos: $('ape').value.trim(),
      nac: $('nac').value,
      tel: $('tel').value.replace(/\s/g, ''),
      email: $('mail').value.trim(),
      ref: $('ref').value.trim(),
      reft: $('reft').value.trim(),
      cycle: $('cy').value,
      group: $('gp').value,
      method: $('met').value,
      op: $('op').value.trim(),
      discount: dsc,
    };

    const bad = [];
    if (!/^\d{8}$/.test(d.dni)) bad.push(['dni', 'El DNI debe tener 8 dígitos.']);
    if (!d.nombres) bad.push(['nom', 'Obligatorio.']);
    if (!d.apellidos) bad.push(['ape', 'Obligatorio.']);
    if (!/^9\d{8}$/.test(d.tel)) bad.push(['tel', 'Ingresa un celular de 9 dígitos (inicia en 9).']);
    if (d.email && !/^\S+@\S+\.\S+$/.test(d.email)) bad.push(['mail', 'Correo no válido.']);
    if (!(dsc >= 0 && dsc <= fees.men)) bad.push(['dsc', `El descuento debe estar entre S/ 0 y ${ui.money(fees.men)}.`]);
    if (d.nac && new Date(d.nac) > new Date()) bad.push(['nac', 'Fecha no válida.']);
    bad.forEach(([id, msg]) => $(id).closest('.field').insertAdjacentHTML('beforeend', `<div class="err">${msg}</div>`));
    if (bad.length) return $(bad[0][0]).focus();

    $('ok').disabled = true;
    $('ok').textContent = 'Registrando…';
    const r = await store.addEnrollment(d);
    if (r.err) {
      ui.toast(r.err);
      return searchDni();
    }

    const tot = fees.mat + fees.men - dsc;
    const m = ui.modal(
      `<div style="text-align:center"><div class="okc">✓</div><h2>¡Matrícula registrada!</h2><p class="sub">${ui.esc(d.nombres + ' ' + d.apellidos)} ya tiene su lugar en el ciclo ${ui.esc(d.cycle)} · ${ui.esc(r.e.sede)} ${ui.esc(r.e.group)}.</p><div class="box"><div><span class="mut">N.º de matrícula</span><b>${ui.esc(r.e.code)}</b></div><div><span class="mut">Estado de pago</span><b class="t-warn">Pendiente · ${ui.money(tot)}</b></div></div><button class="btn" style="width:100%" id="m1" type="button">Ver ficha y documentos</button><button class="link" style="margin-top:12px;color:var(--mut)" id="m2" type="button">Cerrar</button></div>`
    );
    m.querySelector('#m1').onclick = () => { ui.close(); location.hash = '#/ficha/' + encodeURIComponent(r.e.code); };
    m.querySelector('#m2').onclick = () => { ui.close(); location.hash = '#/matriculas'; };
  }

  $('bd').onclick = searchDni;
  $('dni').oninput = function () {
    this.value = this.value.replace(/\D/g, '');
    if (this.value.length === 8) searchDni();
    else if (checked) { checked = false; dup = null; lockPerson(false); setMsg(''); sync(); }
  };
  ['sd', 'tn', 'gp', 'cy'].forEach((id) => {
    $(id).onchange = () => {
      if (id === 'cy' && checked) return searchDni();
      sync();
    };
  });
  ['nom', 'ape', 'dsc'].forEach((id) => { $(id).oninput = sync; });
  sync();
}
