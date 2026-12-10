import { store } from '../core/store.js';
import { ui } from '../core/ui.js';

const f = { tab: 'Pendiente', q: '', sede: 'Ambas sedes', lim: 6, sel: null, month: 'all' };

function list() {
  const q = f.q.toLowerCase();
  return store.enr()
    .filter((e) =>
      e.pay.st === f.tab &&
      (f.sede === 'Ambas sedes' || e.sede === f.sede) &&
      (!q || (e.dni + ' ' + e.pay.op + ' ' + e.nombres + ' ' + e.apellidos).toLowerCase().includes(q))
    )
    .sort((a, b) => (b.pay.date < a.pay.date ? -1 : 1));
}

function renderLeft() {
  const l = list();
  if (!l.some((e) => e.code === f.sel)) f.sel = l[0] ? l[0].code : null;
  return l.slice(0, f.lim).map((e) => `
    <tr class="cl ${e.code === f.sel ? 'sel' : ''}" data-c="${ui.esc(e.code)}">
      <td>
        <b>${ui.esc(e.nombres + ' ' + e.apellidos)}</b>
        <small>${ui.esc(e.code)} · ${ui.esc(e.sede)}</small>
        <small style="color:var(--pri)">Op. ${ui.esc(e.pay.op)} · ${ui.dt(e.pay.date, 'dm')}</small>
        ${ui.payPill(e.pay.st)}
      </td>
      <td style="white-space:nowrap">${ui.money(e.pay.amount)}</td>
    </tr>`).join('') || '<tr><td>No hay pagos en esta bandeja.</td></tr>';
}

function renderFoot() {
  const n = list().length;
  return `<div class="row" style="padding-top:12px;color:var(--mut);font-size:13px"><span>1–${Math.min(n, f.lim)} de ${n} ${f.tab.toLowerCase()}s</span>${n > f.lim ? '<button class="link" id="mo-more" type="button">Ver más →</button>' : ''}</div>`;
}

function renderRight() {
  const e = store.byCode(f.sel);
  if (!e) return '<div class="card"><h3>Revisar pago</h3><p class="sub">Selecciona un comprobante de la bandeja.</p></div>';
  const p = e.pay;
  const hab = p.st === 'Verificado';

  const receiptHtml = p.receipt
    ? (p.receipt.endsWith('.pdf')
        ? `<div class="comp"><small class="mut">📎 ${ui.esc(p.receipt)}</small><div><a class="btn ghost sm" href="api/v1/payments/${p.id}/receipt" target="_blank" rel="noopener">📄 Abrir comprobante PDF</a></div></div>`
        : `<div class="comp"><small class="mut">📎 ${ui.esc(p.receipt)}</small><div style="padding:8px"><img src="api/v1/payments/${p.id}/receipt" alt="Comprobante" style="max-width:100%;max-height:260px;border-radius:6px"></div></div>`)
    : `<div class="comp"><small class="mut">📎 Sin imagen adjunta (registro manual)</small><div style="margin-top:8px"><small class="mut">RESUMEN DE COMPROBANTE</small><strong>${ui.money(p.amount)}</strong><hr style="border:0;border-top:1px solid var(--line)"><div class="kv"><small>Operación</small><span>${ui.esc(p.op)}</span></div><div class="kv"><small>Método</small><span>${ui.esc(p.method || 'Depósito')}</span></div><div class="kv"><small>Fecha</small><span>${ui.dt(p.date).replace(',', ' ·')}</span></div><small class="mut">Academia Full Praxis E.I.R.L.</small></div></div>`;

  return `
    <div class="card">
      <div class="row" style="align-items:flex-start">
        <div><h3>Revisar pago</h3><p class="sub" style="margin:0 0 14px">${ui.esc(e.nombres + ' ' + e.apellidos)} · DNI ${ui.esc(e.dni)}</p></div>
        ${ui.payPill(p.st)}
      </div>
      <div class="row" style="background:var(--bg);border-radius:10px;padding:12px;margin-bottom:14px">
        <div><b>🔗 ${ui.esc(e.code)} · Matrícula ${ui.esc(e.status.toLowerCase())}</b><small class="mut" style="display:block">${ui.esc(e.cycle)} · ${ui.esc(e.sede)} · ${ui.esc(e.turno)} · ${ui.esc(e.group)}</small></div>
        <a class="link" href="#/ficha/${encodeURIComponent(e.code)}">Ver ficha ↗</a>
      </div>
      <div class="form2" style="grid-template-columns:repeat(3,1fr);margin-bottom:14px">
        <div><small class="mut">N.º de operación</small><br><b style="font-size:18px">${ui.esc(p.op)}</b></div>
        <div><small class="mut">Monto registrado</small><br><b style="font-size:18px;font-weight:500">${ui.money(p.amount)}</b></div>
        <div><small class="mut">Fecha de pago</small><br><b>${ui.dt(p.date, 'dmy')}</b></div>
      </div>
      <div class="kv" style="margin-bottom:10px"><small>Concepto</small><b>${ui.esc(p.concept || 'Mensualidad')}</b></div>
      ${receiptHtml}
      <div class="note"><div><b>Actualmente: ${hab ? 'habilitado' : 'no habilitado'}</b>${hab ? `Verificado por ${ui.esc(p.by)} · ${ui.dt(p.at)}.` : 'Al verificar el pago, la matrícula se habilita automáticamente. Pendiente u observado no habilita.'}${p.obs ? `<br>Observación: ${ui.esc(p.obs)}` : ''}</div></div>
      ${hab ? '' : `
        <div class="field" style="margin-top:14px"><label for="ob">Observación de Tesorería</label><input id="ob" placeholder="Escribe el motivo si el comprobante requiere subsanación" value="${ui.esc(p.obs)}"><div class="err" id="oe"></div></div>
        <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">
          <button class="btn bad" id="bo" type="button">⚠ Observar pago</button>
          <button class="btn" id="bv" type="button">✓ Verificar y habilitar</button>
        </div>`}
      <p class="mut" style="font-size:12.5px;margin-bottom:0">Validación exclusiva de Tesorería · Registro inmutable en bitácora.</p>
    </div>`;
}

export function renderPayments() {
  const st = store.get();
  const E = store.enr();
  const count = (s) => E.filter((e) => e.pay.st === s).length;
  const tb = [['Pendiente', 'Pendientes'], ['Verificado', 'Verificados'], ['Observado', 'Observados']]
    .map(([k, lbl]) => `<button data-t="${k}" type="button" class="${f.tab === k ? 'on' : ''}">${lbl} · ${count(k)}</button>`)
    .join('');

  const MN = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const mk = Object.keys(E.reduce((a, e) => { const m = e.pay.date.slice(0, 7); if (m) a[m] = 1; return a; }, {})).sort();
  const EM = E.filter((e) => f.month === 'all' || e.pay.date.slice(0, 7) === f.month);
  const vv = EM.filter((e) => e.pay.st === 'Verificado');
  const pp = EM.filter((e) => e.pay.st !== 'Verificado');
  const inc = vv.reduce((a, e) => a + e.pay.amount, 0);
  const due = pp.reduce((a, e) => a + e.pay.amount, 0);
  const rate = inc + due ? (inc / (inc + due)) * 100 : 0;

  return `
    <div class="head"><div><h1>Pagos y habilitación</h1><p class="sub">Revisa cada comprobante y verifica su vínculo con una matrícula.</p></div><span class="pill pri">• Revisión de Tesorería</span></div>
    <div class="row" style="margin:4px 0 10px">
      <span class="mut">Resumen financiero · montos en soles (PEN)</span>
      <select id="mo" style="width:auto"><option value="all">Todo el ciclo</option>${mk.map((k) => `<option value="${k}" ${f.month === k ? 'selected' : ''}>${MN[+k.slice(5) - 1]} ${k.slice(0, 4)}</option>`).join('')}</select>
    </div>
    <div class="g3" style="margin-top:0">
      <div class="card kpi"><small>Ingresos verificados</small><b>${ui.money(inc)}</b><span>${vv.length} pagos recibidos</span></div>
      <div class="card kpi"><small>Por cobrar</small><b class="t-warn">${ui.money(due)}</b><span>${pp.length} cuotas pendientes u observadas</span></div>
      <div class="card kpi dark"><small>Tasa de recaudación</small><b>${ui.pct(rate)}</b><span style="color:var(--gold)">Del total programado</span></div>
    </div>
    <div class="tabs" id="tabs">${tb}<select id="sd" style="width:auto">${ui.opts(['Ambas sedes', ...st.catalog.sedes], f.sede)}</select></div>
    <div class="cols" style="grid-template-columns:1fr 1.3fr;align-items:start">
      <div>
        <div class="card" style="padding:0">
          <div style="padding:18px 18px 8px"><h3>Comprobantes ${f.tab.toLowerCase()}s</h3><p class="sub" style="margin-bottom:12px">${count(f.tab)} pagos vinculados a matrículas activas</p><input id="q" type="search" placeholder="Buscar DNI o número de operación" value="${ui.esc(f.q)}"></div>
          <div class="tw"><table><thead><tr><th>Estudiante / matrícula</th><th>Monto</th></tr></thead><tbody id="lt">${renderLeft()}</tbody></table></div>
          <div style="padding:0 18px 14px" id="ft">${renderFoot()}</div>
        </div>
        <p class="mut" style="font-size:12.5px">Los comprobantes observados permanecen sin habilitación hasta su subsanación y verificación.</p>
      </div>
      <div id="rt">${renderRight()}</div>
    </div>`;
}

export function mountPayments(root, _arg, rerender) {
  const $ = (id) => root.querySelector('#' + id);

  function bindRight() {
    const more = $('mo-more');
    if (more) more.onclick = () => { f.lim += 6; rerender(); };
    const bv = $('bv');
    const bo = $('bo');
    if (bv) {
      bv.onclick = async () => {
        bv.disabled = true;
        const e = store.byCode(f.sel);
        const r = await store.setPay(f.sel, 'Verificado', '', e ? e.pay.id : null);
        ui.toast(r.err || 'Pago verificado · el estudiante quedó habilitado');
        rerender();
      };
    }
    if (bo) {
      bo.onclick = async () => {
        const obs = $('ob').value.trim();
        if (obs.length < 5) {
          $('oe').textContent = 'Escribe el motivo de la observación (mín. 5 caracteres).';
          return $('ob').focus();
        }
        bo.disabled = true;
        const e = store.byCode(f.sel);
        const r = await store.setPay(f.sel, 'Observado', obs, e ? e.pay.id : null);
        ui.toast(r.err || 'Pago observado · sin habilitación hasta subsanar');
        rerender();
      };
    }
  }

  $('tabs').onclick = (e) => {
    const b = e.target.closest('[data-t]');
    if (b) { f.tab = b.dataset.t; f.lim = 6; f.sel = null; rerender(); }
  };
  $('sd').onchange = (e) => { f.sede = e.target.value; f.lim = 6; rerender(); };
  $('mo').onchange = (e) => { f.month = e.target.value; rerender(); };
  $('q').oninput = (e) => {
    f.q = e.target.value;
    f.lim = 6;
    $('lt').innerHTML = renderLeft();
    $('ft').innerHTML = renderFoot();
    $('rt').innerHTML = renderRight();
    bindRight();
  };
  $('lt').onclick = (e) => {
    const r = e.target.closest('[data-c]');
    if (r) {
      f.sel = r.dataset.c;
      $('lt').innerHTML = renderLeft();
      $('rt').innerHTML = renderRight();
      bindRight();
    }
  };
  bindRight();
}
