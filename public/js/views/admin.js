import { store } from '../core/store.js';
import { ui } from '../core/ui.js';
import { ROLE_ROUTES } from '../core/router.js';

const filter = { q: '', perfil: 'Todos los perfiles', sede: 'Todas las sedes' };

const PERMS = [
  ['Secretaría', 'Registrar estudiantes y matrículas, trasladar grupos, adjuntar comprobantes y emitir documentos.', 'No verifica pagos ni administra usuarios.'],
  ['Tesorería', 'Revisar comprobantes, verificar u observar pagos vinculados.', 'No registra matrículas ni modifica catálogos.'],
  ['Dirección', 'Consultar resumen, padrón y reportes; exportar PDF/CSV.', 'Solo lectura: no registra ni verifica operaciones.'],
  ['Administrador', 'Gestionar usuarios, claves, ciclos, grupos, catálogos y respaldos.', 'No sustituye a Tesorería en la verificación de pagos.'],
];

function userList() {
  const q = filter.q.toLowerCase();
  return store.get().users.filter((u) =>
    (filter.perfil === 'Todos los perfiles' || u.perfil === filter.perfil) &&
    (filter.sede === 'Todas las sedes' || u.scope === filter.sede) &&
    (!q || (u.name + u.email).toLowerCase().includes(q))
  );
}

function usersTable() {
  const me = store.user();
  return `<div class="tw"><table><thead><tr><th>Usuario</th><th>Perfil</th><th>Ámbito</th><th>Último acceso</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>${
    userList().map((u) => `
      <tr>
        <td><b>${ui.esc(u.name)}</b><small>${ui.esc(u.email)}</small></td>
        <td>${ui.esc(u.perfil)}</td>
        <td>${ui.esc(u.scope)}</td>
        <td>${ui.dt(u.last, 'dm')}</td>
        <td>${ui.pill(u.active ? 'Activo' : 'Suspendido', u.active ? 'ok' : '')}</td>
        <td>${u.id === me.id ? '<span class="mut">Sesión actual</span>' : `<button class="link" data-e="${u.id}" type="button">Editar</button> · <button class="link" data-r="${u.id}" type="button">Clave</button> · <button class="link" data-s="${u.id}" type="button">${u.active ? 'Suspender' : 'Reactivar'}</button>`}</td>
      </tr>`).join('') || '<tr><td colspan="6">Sin usuarios con estos filtros.</td></tr>'
  }</tbody></table></div>`;
}

export function renderAdmin() {
  const st = store.get();
  const b = st.backup || { at: '', name: 'Sin respaldos', size: '—' };
  const logRows = (st.log || []).slice(0, 20).map((l) => `
    <tr>
      <td>${ui.dt(l.t)}</td>
      <td><b>${ui.esc(l.mov)}</b><small>${ui.esc(l.who)}</small></td>
      <td>${ui.esc(l.sub)}</td>
      <td>${ui.esc(l.sede)}</td>
      <td>${ui.esc(l.resp)}</td>
      <td>${ui.pill(l.res, l.tone)}</td>
    </tr>`).join('') || '<tr><td colspan="6">Sin eventos registrados.</td></tr>';

  return `
    <div class="head">
      <div><h1>Seguridad y administración</h1><p class="sub">Gestiona accesos institucionales, permisos por perfil, bitácora y respaldos del sistema.</p></div>
      <button class="btn" id="nu" type="button">＋ Crear usuario</button>
    </div>
    <div class="card" style="margin-bottom:16px">
      <div class="row"><div><h3>Usuarios institucionales</h3><p class="sub" style="margin-bottom:0">${st.users.length} usuarios · Los perfiles se asignan solo desde la administración.</p></div>${ui.pill('Acceso restringido', 'pri')}</div>
      <div class="filters" style="margin:14px 0">
        <input id="q" type="search" placeholder="Buscar usuario o correo" style="max-width:280px" value="${ui.esc(filter.q)}">
        <select id="pf" style="width:auto">${ui.opts(['Todos los perfiles', ...Object.keys(ROLE_ROUTES)], filter.perfil)}</select>
        <select id="sd" style="width:auto">${ui.opts(['Todas las sedes', 'Ambas sedes', 'Institucional', ...st.catalog.sedes], filter.sede)}</select>
      </div>
      <div id="tbl">${usersTable()}</div>
    </div>
    <div class="card" style="margin-bottom:16px">
      <h3>Perfiles y permisos</h3><p class="sub">Separación de funciones · Control RBAC validado en servidor</p>
      <div class="tw"><table><thead><tr><th>Perfil</th><th>Operaciones autorizadas</th><th>Restricciones principales</th></tr></thead><tbody>${PERMS.map((p) => `<tr><td>${ui.pill(p[0], 'pri')}</td><td>${p[1]}</td><td>${p[2]}</td></tr>`).join('')}</tbody></table></div>
    </div>
    <div class="cols" style="grid-template-columns:1.3fr 1fr">
      <div class="card">
        <h3>Respaldo de información</h3><p class="sub">Exportación centralizada almacenada en servidor y descargable</p>
        <div class="row"><div><b>Último respaldo · ${ui.dt(b.at)}</b><small class="mut" style="display:block">${ui.esc(b.name)} · ${ui.esc(b.size)}</small></div>${ui.pill('Completado', 'ok')}</div>
        <div class="row" style="margin-top:16px"><span class="mut">Responsable: Administrador</span><button class="btn" id="bk" type="button">⛁ Generar respaldo</button></div>
        <p class="mut" style="font-size:12.5px;margin-bottom:0">Genera un archivo JSON en <code>storage/backups/</code> y descarga una copia local.</p>
      </div>
      <div class="note" style="margin-top:0"><div><b>Accesos nominales y diferenciados</b>Cada usuario tiene un perfil institucional. Suspender un acceso revoca inmediatamente sus sesiones sin alterar matrículas ni pagos históricos.</div></div>
    </div>
    <div class="card" style="margin-top:14px">
      <div class="row"><div><h3>Bitácora de auditoría</h3><p class="sub">Trazabilidad reciente de operaciones del sistema</p></div><span class="mut">Últimos 20 eventos</span></div>
      <div class="tw"><table><thead><tr><th>Fecha</th><th>Movimiento</th><th>Detalle</th><th>Sede</th><th>Responsable</th><th>Resultado</th></tr></thead><tbody>${logRows}</tbody></table></div>
    </div>`;
}

function userFormHtml(u) {
  const st = store.get();
  const sc = ['Ambas sedes', 'Institucional', ...st.catalog.sedes];
  return `
    <h2>${u ? 'Editar usuario' : 'Crear usuario'}</h2>
    <p class="sub">El perfil define las operaciones autorizadas en la API.</p>
    <div class="field"><label>Nombres y apellidos</label><input id="n" value="${ui.esc(u ? u.name : '')}"></div>
    <div class="field"><label>Correo institucional</label><input id="m" type="email" placeholder="nombre.apellido@fullpraxis.edu.pe" value="${ui.esc(u ? u.email : '')}" ${u ? 'readonly' : ''}></div>
    <div class="form2">
      <div class="field"><label>Perfil</label><select id="p">${ui.opts(Object.keys(ROLE_ROUTES), u ? u.perfil : 'Secretaría')}</select></div>
      <div class="field"><label>Ámbito</label><select id="a">${ui.opts(sc, u ? u.scope : 'Ambas sedes')}</select></div>
    </div>
    ${u ? '' : '<div class="field"><label>Contraseña inicial (mín. 8 caracteres)</label><input id="pw" type="password" placeholder="Dejar vacío para usar clave temporal por defecto"></div>'}
    <div id="e" style="color:var(--ba);font-size:12.5px;margin-top:8px"></div>
    <div class="actions"><button class="btn ghost" id="x" type="button">Cancelar</button><button class="btn" id="ok" type="button">${u ? 'Guardar cambios' : 'Crear usuario'}</button></div>`;
}

export function mountAdmin(root, _arg, rerender) {
  const st = store.get();
  const T = root.querySelector('#tbl');
  const redraw = () => { T.innerHTML = usersTable(); };

  root.querySelector('#q').oninput = (e) => { filter.q = e.target.value; redraw(); };
  root.querySelector('#pf').onchange = (e) => { filter.perfil = e.target.value; redraw(); };
  root.querySelector('#sd').onchange = (e) => { filter.sede = e.target.value; redraw(); };

  function openEdit(u) {
    const m = ui.modal(userFormHtml(u));
    const $ = (id) => m.querySelector('#' + id);
    $('x').onclick = ui.close;
    $('ok').onclick = async () => {
      const payload = {
        name: $('n').value.trim(),
        email: $('m').value.trim().toLowerCase(),
        perfil: $('p').value,
        scope: $('a').value,
        active: u ? u.active : true,
      };
      if (!u && $('pw')) payload.password = $('pw').value;
      const res = await store.saveUser(u ? u.id : null, payload);
      if (res.err) return ($('e').textContent = res.err);
      ui.close();
      ui.toast(u ? 'Usuario actualizado' : 'Usuario creado');
      rerender();
    };
  }

  root.querySelector('#nu').onclick = () => openEdit(null);

  T.onclick = async (e) => {
    const b = e.target.closest('[data-e]');
    const r = e.target.closest('[data-r]');
    const s = e.target.closest('[data-s]');
    if (b) {
      openEdit(st.users.find((x) => x.id === +b.dataset.e));
    } else if (r) {
      const u = st.users.find((x) => x.id === +r.dataset.r);
      const m = ui.modal(
        `<h2>Restablecer clave · ${ui.esc(u.name)}</h2><p class="sub">${ui.esc(u.email)}</p>
         <div class="field"><label>Nueva contraseña temporal (mín. 8 caracteres)</label><input id="np" type="password"></div>
         <div id="ne" style="color:var(--ba);font-size:12.5px;margin-top:8px"></div>
         <div class="actions"><button class="btn ghost" id="nx" type="button">Cancelar</button><button class="btn" id="nok" type="button">Restablecer</button></div>`
      );
      m.querySelector('#nx').onclick = ui.close;
      m.querySelector('#nok').onclick = async () => {
        const res = await store.resetUserPassword(u.id, m.querySelector('#np').value);
        if (res.err) return (m.querySelector('#ne').textContent = res.err);
        ui.close();
        ui.toast('Contraseña temporal restablecida');
        rerender();
      };
    } else if (s) {
      const u = st.users.find((x) => x.id === +s.dataset.s);
      const res = await store.saveUser(u.id, {
        name: u.name,
        perfil: u.perfil,
        scope: u.scope,
        active: !u.active,
      });
      if (res.err) return ui.toast(res.err);
      ui.toast(u.name + (!u.active ? ' reactivado' : ' suspendido'));
      rerender();
    }
  };

  root.querySelector('#bk').onclick = async () => {
    const btn = root.querySelector('#bk');
    btn.disabled = true;
    const res = await store.createBackup();
    btn.disabled = false;
    if (res.err) return ui.toast(res.err);
    ui.dl(res.filename, JSON.stringify(res.content, null, 2), 'application/json');
    ui.toast('Respaldo generado y descargado');
    rerender();
  };
}
