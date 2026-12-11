import { store } from '../core/store.js';
import { ui } from '../core/ui.js';
import { LOGO_URI } from '../core/logo.js';

let currentTab = 'ficha';
let cachedPayments = {};

function buildSheet(e, kind) {
  const who = ui.esc(e.nombres + ' ' + e.apellidos);
  const h = `<div class="sh-h"><img src="${LOGO_URI}" alt="" width="40" height="40" style="border-radius:8px"><div><b>ACADEMIA FULL PRAXIS E.I.R.L.</b><br><small>Academia preuniversitaria · Sedes Juliaca y Azángaro</small></div></div><hr>`;
  if (kind === 'ficha') {
    return `<div class="sheet">${h}<h3>FICHA DE MATRÍCULA</h3><div class="c">${ui.esc(e.code)} · Ciclo ${ui.esc(e.cycle)}</div><p>Estudiante: ${who}</p><p>DNI: ${ui.esc(e.dni)}</p><p>Sede: ${ui.esc(e.sede)} · Turno: ${ui.esc(e.turno)}</p><p>Grupo: ${ui.esc(e.group)}</p><p>Estado: Matrícula ${ui.esc(e.status.toLowerCase())} · ${store.hab(e) ? 'Habilitada' : 'No habilitada'}</p><p style="margin-top:28px"><small>Emitido por Secretaría · ${ui.dt(store.now(), 'dmy')}</small></p></div>`;
  }
  return `<div class="sheet">${h}<h3>CONSTANCIA DE MATRÍCULA</h3><div class="c">N.º ${ui.esc(e.code)}-C · Ciclo ${ui.esc(e.cycle)}</div><p style="line-height:1.8">La Academia Full Praxis E.I.R.L. deja constancia de que <b>${who}</b>, identificado(a) con DNI ${ui.esc(e.dni)}, se encuentra matriculado(a) en el ciclo ${ui.esc(e.cycle)}, sede ${ui.esc(e.sede)}, turno ${ui.esc(e.turno.toLowerCase())}, grupo ${ui.esc(e.group)}, y <b>habilitado(a) académicamente</b> por pago verificado (operación ${ui.esc(e.pay.op)}).</p><p style="margin-top:28px"><small>Emitida el ${ui.dt(store.now(), 'dmy')}</small></p></div>`;
}

function buildCarne(e) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 215"><rect width="360" height="215" rx="12" fill="#fff" stroke="#e5e2d9"/><path d="M12 0h336a12 12 0 0112 12v46H0V12A12 12 0 0112 0z" fill="#1c1b18"/><rect y="58" width="360" height="3" fill="#dfae2c"/><image href="${LOGO_URI}" x="14" y="9" width="40" height="40"/><text x="62" y="28" fill="#faf9f5" font-family="Arial" font-weight="700" font-size="15">FULL PRAXIS</text><text x="62" y="42" fill="#d4d0c5" font-family="Arial" font-size="9">Academia preuniversitaria</text><text x="346" y="34" fill="#dfae2c" font-family="Arial" font-weight="700" font-size="12" text-anchor="end">${ui.esc(e.cycle)}</text><text x="18" y="92" fill="#1c1b18" font-family="Arial" font-weight="700" font-size="16">${ui.esc(e.nombres + ' ' + e.apellidos)}</text><text x="18" y="115" fill="#555" font-family="Arial" font-size="12">DNI ${ui.esc(e.dni)}</text><text x="18" y="134" fill="#555" font-family="Arial" font-size="12">${ui.esc(e.sede)} · ${ui.esc(e.group)} · ${ui.esc(e.turno)}</text><text x="18" y="154" fill="#8c6405" font-family="Arial" font-weight="700" font-size="12">${ui.esc(e.code)}</text>${ui.qr(e.code + '|' + e.dni, { x: 255, y: 74, s: 90 })}<rect y="183" width="360" height="32" rx="0" fill="#f6f1e1"/><text x="180" y="203" fill="#6e5008" font-family="Arial" font-size="9.5" text-anchor="middle">USO EXCLUSIVO DE IDENTIFICACIÓN · FULL PRAXIS</text></svg>`;
}

export function renderEnrollmentDoc(code) {
  const e = store.byCode(code);
  const u = store.user();
  if (!e) {
    const res = store.allIncludingCancelled().slice(0, 8).map((x) =>
      `<tr class="cl"><td><b>${ui.esc(x.nombres + ' ' + x.apellidos)}</b><small>DNI ${ui.esc(x.dni)}</small></td><td>${ui.esc(x.code)}</td><td>${ui.esc(x.sede)} · ${ui.esc(x.group)}</td><td><a class="link" href="#/ficha/${encodeURIComponent(x.code)}">Abrir ficha →</a></td></tr>`
    ).join('');
    return `<h1>Ficha y documentos</h1><p class="sub">Busca al estudiante para consultar su matrícula y emitir documentos.</p><div class="card"><input id="fq" type="search" placeholder="DNI, nombres o código" style="max-width:380px;margin-bottom:12px"><div class="tw"><table><tbody id="fr">${res}</tbody></table></div></div>`;
  }

  const hab = store.hab(e);
  const p = e.pay;
  const isSec = u.perfil === 'Secretaría';
  const active = e.status === 'Activa';
  const doc = currentTab === 'constancia' && !hab
    ? `<div class="note warn"><div><b>Constancia no disponible</b>Solo se emite con matrícula activa y pago verificado. Estado actual: ${ui.esc(p.st.toLowerCase())}.</div></div>`
    : buildSheet(e, currentTab);

  const hist = cachedPayments[e.code] || [p];
  const histRows = hist.map((x) => `
    <tr>
      <td><b>${ui.esc(x.concept || x.type)}</b><small>${ui.esc(x.method || 'Depósito')} · Op. ${ui.esc(x.op)} · ${ui.dt(x.date, 'dm')}</small></td>
      <td><b>${ui.money(x.amount)}</b></td>
      <td>${ui.payPill(x.st)}</td>
      <td>${x.receipt ? `<a class="link" href="api/v1/payments/${x.id}/receipt" target="_blank" rel="noopener">📎 Ver</a>` : (isSec && active && x.id ? `<button class="link" data-up="${x.id}" type="button">📎 Adjuntar</button>` : '<span class="mut">—</span>')}</td>
    </tr>`).join('');

  return `
    <div class="crumb2"><a href="#/matriculas">Estudiantes</a> / ${ui.esc(e.code)}</div>
    <div class="head">
      <div><h1>Ficha de matrícula y documentos</h1><p class="sub">Consulta la matrícula, gestiona traslados/pagos y emite los documentos del estudiante.</p></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        ${isSec ? '<button class="btn ghost" id="eds" type="button">Editar datos</button>' : ''}
        ${isSec && active ? '<button class="btn ghost" id="trf" type="button">⇄ Trasladar grupo</button>' : ''}
        ${isSec && active ? '<button class="btn bad" id="cnl" type="button">✕ Anular matrícula</button>' : ''}
        <a class="btn ghost" href="#/matriculas">← Volver al listado</a>
      </div>
    </div>
    ${!active ? `<div class="note bad" style="margin-bottom:14px"><div><b>Matrícula anulada</b>Motivo: ${ui.esc(e.cancelReason || 'Sin especificar')}</div></div>` : ''}
    <div class="card row" style="margin-bottom:14px;flex-wrap:wrap">
      <div style="display:flex;gap:14px;align-items:center">
        <span class="av" style="width:50px;height:50px;border-radius:12px;font-size:17px">${ui.init(e.nombres + ' ' + e.apellidos.split(' ')[0])}</span>
        <div><h3 style="font-size:20px;font-weight:500">${ui.esc(e.nombres + ' ' + e.apellidos)}</h3><span class="mut">DNI ${ui.esc(e.dni)} · Matrícula ${ui.esc(e.code)} · Registrada el ${ui.dt(e.reg, 'dmy')}</span></div>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        ${ui.pill('Matrícula ' + e.status.toLowerCase(), active ? 'pri' : 'bad')}
        ${ui.pill('Pago ' + p.st.toLowerCase(), p.st === 'Verificado' ? 'ok' : p.st === 'Pendiente' ? 'warn' : 'bad')}
        ${ui.pill(hab ? 'Habilitada académicamente' : 'No habilitada', hab ? 'ok' : '')}
      </div>
    </div>
    <div class="cols2">
      <div class="card">
        <h3>Datos académicos</h3>
        <div class="form2" style="margin:14px 0 8px">
          <div><small class="mut">Ciclo académico</small><br><b>${ui.esc(e.cycle)}</b></div>
          <div><small class="mut">Sede / turno / grupo</small><br><b>${ui.esc(e.sede)} · ${ui.esc(e.turno)} · ${ui.esc(e.group)}</b></div>
        </div>
        <small class="mut">Contacto: ${ui.esc(e.tel || '—')} · ${ui.esc(e.email || '—')}</small>
      </div>
      <div class="card">
        <div class="row"><h3>Acreditación de pago</h3>${ui.payPill(p.st)}</div>
        <div class="row" style="margin:16px 0 6px"><b style="font-size:20px;font-weight:500">${ui.money(p.amount)}</b><span>Operación ${ui.esc(p.op)}</span></div>
        <small class="mut">${p.st === 'Verificado' ? `Verificado por ${ui.esc(p.by)} · ${ui.dt(p.at)}.` : p.st === 'Observado' ? `Observado: ${ui.esc(p.obs)}. No habilita hasta su subsanación.` : 'Pendiente de revisión de Tesorería. No habilita.'}</small>
      </div>
    </div>
    <div class="card" style="margin-bottom:14px">
      <div class="row">
        <div><h3>Historial de pagos y comprobantes</h3><p class="sub" style="margin-bottom:8px">Cuotas o subsanaciones vinculadas a ${ui.esc(e.code)}</p></div>
        ${(isSec || u.perfil === 'Tesorería') && active ? '<button class="btn ghost sm" id="addp" type="button">＋ Registrar pago / cuota</button>' : ''}
      </div>
      <div class="tw"><table><thead><tr><th>Concepto / operación</th><th>Monto</th><th>Estado</th><th>Comprobante</th></tr></thead><tbody id="ph">${histRows}</tbody></table></div>
    </div>
    <div class="cols2">
      <div class="card">
        <div class="row"><div><h3>Ficha y constancia</h3><p class="sub" style="margin:0 0 12px">Vista previa del documento</p></div>${ui.pill(currentTab === 'ficha' || hab ? 'Lista para emitir' : 'No disponible', currentTab === 'ficha' || hab ? 'ok' : 'warn')}</div>
        <div class="tabs" id="tb"><button data-t="ficha" type="button" class="${currentTab === 'ficha' ? 'on' : ''}">Ficha de matrícula</button><button data-t="constancia" type="button" class="${currentTab === 'constancia' ? 'on' : ''}">Constancia</button></div>
        ${doc}
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">
          <button class="btn ghost" id="pf" type="button">🖨 Imprimir ficha</button>
          <button class="btn ghost" id="df" type="button">⬇ Descargar ficha</button>
          <button class="btn ghost" id="pc" type="button" ${hab ? '' : 'disabled title="Requiere pago verificado"'}>📄 Constancia PDF</button>
        </div>
      </div>
      <div>
        <div class="card"><h3>Carné del estudiante</h3><p class="sub">Identificación institucional con QR</p><div class="carne">${buildCarne(e)}</div><div style="display:flex;gap:8px;margin-top:12px"><button class="btn ghost" id="pk" type="button">🖨 Imprimir carné</button><button class="btn ghost" id="dk" type="button">⬇ Descargar</button></div></div>
        <div class="note"><div><b>El QR solo identifica al estudiante</b>No registra asistencia ni habilita otras operaciones. La habilitación académica depende del pago verificado.</div></div>
      </div>
    </div>`;
}

export function mountEnrollmentDoc(root, code, rerender) {
  const e = store.byCode(code);
  const $ = (id) => root.querySelector('#' + id);

  if (!e) {
    const q = $('fq');
    q.oninput = () => {
      const t = q.value.toLowerCase();
      $('fr').innerHTML = store.allIncludingCancelled()
        .filter((x) => (x.dni + x.nombres + x.apellidos + x.code).toLowerCase().includes(t))
        .slice(0, 8)
        .map((x) => `<tr><td><b>${ui.esc(x.nombres + ' ' + x.apellidos)}</b><small>DNI ${ui.esc(x.dni)}</small></td><td>${ui.esc(x.code)}</td><td>${ui.esc(x.sede)} · ${ui.esc(x.group)}</td><td><a class="link" href="#/ficha/${encodeURIComponent(x.code)}">Abrir ficha →</a></td></tr>`)
        .join('') || '<tr><td>Sin resultados.</td></tr>';
    };
    return;
  }

  // Cargar historial completo de pagos del servidor si no está en caché
  if (!cachedPayments[e.code]) {
    store.getEnrollmentDetail(e.code).then((res) => {
      if (res.enrollment && res.enrollment.payments) {
        cachedPayments[e.code] = res.enrollment.payments;
        const tb = root.querySelector('#ph');
        if (tb) rerender(true);
      }
    });
  }

  $('tb').onclick = (ev) => {
    const b = ev.target.closest('[data-t]');
    if (b) { currentTab = b.dataset.t; rerender(); }
  };

  const editStudent = $('eds');
  if (editStudent) {
    editStudent.onclick = () => {
      const m = ui.modal(
        `<h2>Editar datos del estudiante</h2>
         <p class="sub">DNI ${ui.esc(e.dni)} · Los cambios se reflejan en sus matrículas.</p>
         <div class="form2">
           <div class="field"><label class="req">Nombres</label><input id="sn" maxlength="80" value="${ui.esc(e.nombres)}"></div>
           <div class="field"><label class="req">Apellidos</label><input id="sa" maxlength="100" value="${ui.esc(e.apellidos)}"></div>
           <div class="field"><label>Fecha de nacimiento</label><input id="sb" type="date" value="${ui.esc(e.nac || '')}"></div>
           <div class="field"><label class="req">Teléfono</label><input id="st" inputmode="tel" maxlength="9" value="${ui.esc(e.tel || '')}"></div>
           <div class="field"><label>Correo electrónico</label><input id="se" type="email" value="${ui.esc(e.email || '')}"></div>
           <div class="field"><label>Contacto de referencia</label><input id="sr" maxlength="120" value="${ui.esc(e.ref || '')}"></div>
           <div class="field"><label>Teléfono de referencia</label><input id="srt" maxlength="9" value="${ui.esc(e.reft || '')}"></div>
         </div>
         <div id="sde" class="err" style="margin-top:8px;color:var(--ba)"></div>
         <div class="actions"><button class="btn ghost" id="sdx" type="button">Cancelar</button><button class="btn" id="sds" type="button">Guardar cambios</button></div>`
      );
      m.querySelector('#sdx').onclick = ui.close;
      m.querySelector('#sds').onclick = async () => {
        const save = m.querySelector('#sds');
        const error = m.querySelector('#sde');
        save.disabled = true;
        const res = await store.updateStudent(e.dni, {
          nombres: m.querySelector('#sn').value.trim(),
          apellidos: m.querySelector('#sa').value.trim(),
          nac: m.querySelector('#sb').value,
          tel: m.querySelector('#st').value.trim(),
          email: m.querySelector('#se').value.trim(),
          ref: m.querySelector('#sr').value.trim(),
          reft: m.querySelector('#srt').value.trim(),
        });
        if (res.err) {
          error.textContent = res.err;
          save.disabled = false;
          return;
        }
        ui.close();
        ui.toast('Datos del estudiante actualizados');
        rerender();
      };
    };
  }

  const css = '<style>body{font-family:Arial,sans-serif;padding:30px}.sheet{border:1px solid #ccc;padding:26px;max-width:640px;margin:auto}.sh-h{display:flex;gap:10px;align-items:center}.sh-h img{border-radius:8px}hr{border:0;border-top:3px solid #dfae2c}h3,.c{text-align:center}small,.c{color:#666}</style>';
  $('pf').onclick = () => ui.print(buildSheet(e, 'ficha'));
  $('df').onclick = () => {
    ui.dl(`ficha_${e.code}.html`, `<!doctype html><meta charset="utf-8"><title>Ficha ${ui.esc(e.code)}</title>${css}${buildSheet(e, 'ficha')}`, 'text/html;charset=utf-8');
    ui.toast('Se descargó la ficha');
  };
  $('pc').onclick = () => { ui.print(buildSheet(e, 'constancia')); ui.toast('Elige “Guardar como PDF” en el cuadro de impresión'); };
  $('pk').onclick = () => ui.print(`<div style="max-width:420px">${buildCarne(e)}</div>`);
  $('dk').onclick = () => { ui.dl(`carne_${e.code}.svg`, buildCarne(e), 'image/svg+xml'); ui.toast('Se descargó el carné'); };

  const trf = $('trf');
  if (trf) {
    trf.onclick = () => {
      const avail = store.get().groups.filter((g) => g.ciclo === e.cycle && g.id !== e.group && g.cap - store.occ(g.id) > 0);
      if (!avail.length) return ui.toast('No hay otros grupos con vacantes disponibles.');
      const m = ui.modal(
        `<h2>Trasladar grupo · ${ui.esc(e.code)}</h2><p class="sub">Grupo actual: <b>${ui.esc(e.group)} (${ui.esc(e.sede)})</b></p>
         <div class="field"><label>Nuevo grupo con vacantes</label><select id="tg">${avail.map((g) => `<option value="${ui.esc(g.id)}">${ui.esc(g.id)} · ${ui.esc(g.sede)} ${ui.esc(g.turno)} (${g.cap - store.occ(g.id)} vac.)</option>`).join('')}</select></div>
         <div id="te" class="err" style="margin-top:8px;color:var(--ba)"></div>
         <div class="actions"><button class="btn ghost" id="tx" type="button">Cancelar</button><button class="btn" id="tok" type="button">Confirmar traslado</button></div>`
      );
      m.querySelector('#tx').onclick = ui.close;
      m.querySelector('#tok').onclick = async () => {
        const res = await store.transferGroup(e.code, m.querySelector('#tg').value);
        if (res.err) return (m.querySelector('#te').textContent = res.err);
        delete cachedPayments[e.code];
        ui.close();
        ui.toast('Traslado realizado correctamente');
        rerender();
      };
    };
  }

  const cnl = $('cnl');
  if (cnl) {
    cnl.onclick = () => {
      const m = ui.modal(
        `<h2>Anular matrícula · ${ui.esc(e.code)}</h2><p class="sub">Esta acción liberará la vacante ocupada en el grupo ${ui.esc(e.group)}.</p>
         <div class="field"><label>Motivo de anulación (mín. 5 caracteres)</label><input id="cr" placeholder="Ej. Retiro voluntario del estudiante"></div>
         <div id="ce" class="err" style="margin-top:8px;color:var(--ba)"></div>
         <div class="actions"><button class="btn ghost" id="cx" type="button">Cancelar</button><button class="btn bad" id="cok" type="button">Anular matrícula</button></div>`
      );
      m.querySelector('#cx').onclick = ui.close;
      m.querySelector('#cok').onclick = async () => {
        const res = await store.cancelEnrollment(e.code, m.querySelector('#cr').value);
        if (res.err) return (m.querySelector('#ce').textContent = res.err);
        ui.close();
        ui.toast('Matrícula anulada y vacante liberada');
        rerender();
      };
    };
  }

  const addp = $('addp');
  if (addp) {
    addp.onclick = () => {
      const m = ui.modal(
        `<h2>Registrar pago · ${ui.esc(e.code)}</h2><p class="sub">Añade una cuota adicional o subsanación para revisión de Tesorería.</p>
         <div class="form2">
           <div class="field"><label>Tipo</label><select id="pt">${ui.opts(['Mensualidad', 'Matricula', 'Otro'])}</select></div>
           <div class="field"><label>Método</label><select id="pm">${ui.opts(['Depósito', 'Yape/Plin', 'Transferencia', 'Efectivo'])}</select></div>
           <div class="field"><label>N.º Operación</label><input id="po" placeholder="Ej. 008499120"></div>
           <div class="field"><label>Monto (S/)</label><input id="pa" type="number" step="0.01" value="350"></div>
         </div>
         <div class="field"><label>Concepto</label><input id="pc2" value="2.ª mensualidad"></div>
         <div id="pe" class="err" style="margin-top:8px;color:var(--ba)"></div>
         <div class="actions"><button class="btn ghost" id="px" type="button">Cancelar</button><button class="btn" id="pok" type="button">Registrar pago</button></div>`
      );
      m.querySelector('#px').onclick = ui.close;
      m.querySelector('#pok').onclick = async () => {
        const res = await store.addPayment(e.code, {
          type: m.querySelector('#pt').value,
          method: m.querySelector('#pm').value,
          op: m.querySelector('#po').value,
          amount: parseFloat(m.querySelector('#pa').value || 0),
          concept: m.querySelector('#pc2').value,
        });
        if (res.err) return (m.querySelector('#pe').textContent = res.err);
        delete cachedPayments[e.code];
        ui.close();
        ui.toast('Pago registrado como pendiente de verificación');
        rerender();
      };
    };
  }

  root.querySelector('#ph').onclick = (ev) => {
    const b = ev.target.closest('[data-up]');
    if (!b) return;
    const pid = +b.dataset.up;
    const m = ui.modal(
      `<h2>Adjuntar comprobante</h2><p class="sub">Sube la imagen (JPG, PNG, WEBP) o PDF del voucher (máx. 5 MB).</p>
       <div class="field"><label>Nuevo N.º operación (opcional)</label><input id="uop" placeholder="Dejar vacío para mantener"></div>
       <div class="field"><label>Archivo del comprobante</label><input id="uf" type="file" accept="image/jpeg,image/png,image/webp,application/pdf"></div>
       <div id="ue" class="err" style="margin-top:8px;color:var(--ba)"></div>
       <div class="actions"><button class="btn ghost" id="ux" type="button">Cancelar</button><button class="btn" id="uok" type="button">Subir comprobante</button></div>`
    );
    m.querySelector('#ux').onclick = ui.close;
    m.querySelector('#uok').onclick = async () => {
      const f = m.querySelector('#uf').files[0];
      if (!f) return (m.querySelector('#ue').textContent = 'Selecciona un archivo.');
      const fd = new FormData();
      fd.append('receipt', f);
      fd.append('op', m.querySelector('#uop').value.trim());
      const res = await store.uploadReceipt(pid, fd);
      if (res.err) return (m.querySelector('#ue').textContent = res.err);
      delete cachedPayments[e.code];
      ui.close();
      ui.toast('Comprobante adjuntado correctamente');
      rerender();
    };
  };
}
