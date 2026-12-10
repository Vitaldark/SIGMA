import { store } from '../core/store.js';
import { ui } from '../core/ui.js';
import { live } from '../core/live.js';
import { ROLE_ROUTES, NAV_META } from '../core/router.js';

const $ = (id) => document.getElementById(id);

function buildAlerts(u) {
  const E = store.enr();
  const countPay = (st) => E.filter((e) => e.pay.st === st).length;
  const A = [];
  const st = store.get();
  const P = countPay('Pendiente');
  const O = countPay('Observado');
  const full = st.groups.filter((g) => store.occ(g.id) >= g.cap);

  if (u.perfil === 'Tesorería') {
    if (P) A.push([P + ' pagos por verificar', 'Abrir la bandeja de Tesorería', '#/pagos', 'warn']);
    if (O) A.push([O + ' pagos observados', 'Esperan subsanación', '#/pagos', 'bad']);
  }
  if (u.perfil === 'Secretaría') {
    full.forEach((g) => A.push(['Grupo ' + g.id + ' sin vacantes', 'Asigna otro grupo disponible', '#/grupos', 'warn']));
    if (O) A.push([O + ' comprobantes observados', 'Contacta a los estudiantes para subsanar', '#/matriculas', 'bad']);
  }
  if (u.perfil === 'Dirección') {
    const nh = E.length - E.filter(store.hab).length;
    A.push([nh + ' estudiantes no habilitados', 'Consulta el padrón consolidado', '#/padron', 'warn']);
  }
  if (u.perfil === 'Administrador') {
    if (st.backup && st.backup.at) {
      const days = Math.floor((new Date(store.now()) - new Date(st.backup.at)) / 864e5);
      if (days >= 7) A.push(['Último respaldo hace ' + days + ' días', 'Genera un respaldo actualizado', '#/seguridad', 'warn']);
    } else {
      A.push(['Sin respaldo registrado', 'Genera un respaldo inicial', '#/seguridad', 'warn']);
    }
    const su = st.users.filter((x) => !x.active).length;
    if (su) A.push([su + ' usuario(s) suspendido(s)', 'Revisa los accesos', '#/seguridad', 'ok']);
    full.forEach((g) => A.push(['Grupo ' + g.id + ' lleno', 'Considera ampliar la capacidad o crear otro grupo', '#/grupos', 'warn']));
  }
  return A;
}

export function renderShellMeta(route, user) {
  const st = store.get();
  const CR = { nueva: 'Matrículas', matriculas: 'Matrículas' };
  $('nav').innerHTML = (ROLE_ROUTES[user.perfil] || []).map((k) => {
    const on = k === route || (k === 'matriculas' && route === 'nueva');
    return `<a href="#/${k}" class="${on ? 'on' : ''}">${ui.ic(NAV_META[k][1])}${NAV_META[k][0]}</a>`;
  }).join('');

  $('crumb').innerHTML = 'Gestión académica &nbsp;/&nbsp; <b>' + (CR[route] || (NAV_META[route] || [])[0] || 'Resumen de gestión') + '</b>';
  $('side-cycle').textContent = st.activeCycle || '2026-II';
  $('side-sedes').textContent = 'Sedes ' + (st.catalog.sedes || []).join(' · ');
  $('tdate').textContent = new Date()
    .toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' })
    .replace(/^./, (c) => c.toUpperCase());
  $('role').textContent = '• ' + user.perfil;
  $('uname').textContent = user.name;
  $('uav').textContent = ui.init(user.name);
  $('upd').textContent = 'Actualizado: ' + ui.dt(store.now());

  const alerts = buildAlerts(user);
  const bn = $('bn');
  bn.hidden = !alerts.length;
  bn.textContent = alerts.length;
  $('bm').innerHTML = '<h4>Avisos</h4>' + (
    alerts.map((a) => `<a href="${a[2]}"><span class="dot ${a[3]}"></span><span><b>${ui.esc(a[0])}</b><small>${ui.esc(a[1])}</small></span></a>`).join('') ||
    '<p class="mut" style="margin:6px 10px 10px">Todo al día ✓</p>'
  );

  $('side').classList.remove('open');
  $('menu').hidden = true;
  $('bm').hidden = true;
  $('rst').hidden = !(user.perfil === 'Administrador' && st.cfg && st.cfg.reset);
}

function openGlobalSearch() {
  const u = store.user();
  if (!u) return;
  const m = ui.modal(
    '<input id="ps" placeholder="Buscar estudiante, DNI, código, operación o sección…" autocomplete="off">' +
    '<div class="pr" id="pr"></div>' +
    '<p class="mut" style="font-size:12px;margin:10px 0 0">↑↓ moverte · Enter abrir · Esc cerrar</p>'
  );
  m.firstChild.style.maxWidth = '580px';
  const I = m.querySelector('#ps');
  const R = m.querySelector('#pr');
  let items = [];
  let ix = 0;

  const go = (h) => { ui.close(); location.hash = h; };
  const paint = () => {
    R.innerHTML = items.map((x, i) =>
      x.g
        ? '<div class="gl">' + x.g + '</div>'
        : '<div class="pi ' + (i === ix ? 'on' : '') + '" data-i="' + i + '"><span class="av">' + x.i + '</span><div><b>' + ui.esc(x.t) + '</b><small>' + ui.esc(x.s) + '</small></div></div>'
    ).join('') || '<p class="mut" style="padding:8px">Sin resultados.</p>';
    const o = R.querySelector('.on');
    if (o) o.scrollIntoView({ block: 'nearest' });
  };

  const run = () => {
    const q = I.value.trim().toLowerCase();
    items = [];
    let pg = (ROLE_ROUTES[u.perfil] || []).map((k) => ({ t: NAV_META[k][0], s: 'Ir a la sección', h: '#/' + k, i: '↗' }));
    if (u.perfil === 'Secretaría') pg.push({ t: 'Nueva matrícula', s: 'Registrar un estudiante', h: '#/nueva', i: '＋' });
    pg = pg.filter((x) => !q || x.t.toLowerCase().includes(q));
    if (pg.length) items.push({ g: 'SECCIONES' }, ...pg);

    if (q.length >= 2) {
      const st = u.perfil === 'Administrador'
        ? store.get().users
            .filter((x) => (x.name + x.email).toLowerCase().includes(q))
            .slice(0, 5)
            .map((x) => ({ t: x.name, s: x.perfil + ' · ' + x.email, h: '#/seguridad', i: ui.init(x.name) }))
        : store.allIncludingCancelled()
            .filter((e) => (e.dni + ' ' + e.nombres + ' ' + e.apellidos + ' ' + e.code + ' ' + e.pay.op).toLowerCase().includes(q))
            .slice(0, 6)
            .map((e) => ({
              t: e.nombres + ' ' + e.apellidos,
              s: 'DNI ' + e.dni + ' · ' + e.code + ' · ' + e.sede + ' ' + e.group + ' · ' + e.pay.st,
              h: '#/ficha/' + e.code,
              i: ui.init(e.nombres + ' ' + e.apellidos.split(' ')[0]),
            }));
      if (st.length) items.push({ g: u.perfil === 'Administrador' ? 'USUARIOS' : 'ESTUDIANTES' }, ...st);
    }
    const f = items.findIndex((x) => !x.g);
    ix = f < 0 ? 0 : f;
    paint();
  };

  const mv = (d) => {
    let j = ix;
    do { j += d; } while (items[j] && items[j].g);
    if (items[j]) { ix = j; paint(); }
  };

  I.oninput = run;
  I.onkeydown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); mv(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); mv(-1); }
    else if (e.key === 'Enter' && items[ix] && items[ix].h) go(items[ix].h);
  };
  R.onclick = (e) => {
    const r = e.target.closest('[data-i]');
    if (r) go(items[+r.dataset.i].h);
  };
  run();
  I.focus();
}

export function openChangePasswordModal() {
  const m = ui.modal(`
    <h2>Cambiar contraseña</h2>
    <p class="sub">Actualiza tu clave personal de acceso institucional.</p>
    <div class="field"><label>Contraseña actual</label><input id="cp-cur" type="password" autocomplete="current-password"></div>
    <div class="field"><label>Nueva contraseña (mín. 8 caracteres)</label><input id="cp-new" type="password" autocomplete="new-password"></div>
    <div class="field"><label>Confirmar nueva contraseña</label><input id="cp-rep" type="password" autocomplete="new-password"></div>
    <div class="err" id="cp-err" style="margin-top:8px;color:var(--ba);font-size:12.5px"></div>
    <div class="actions"><button class="btn ghost" id="cp-x" type="button">Cancelar</button><button class="btn" id="cp-ok" type="button">Actualizar clave</button></div>
  `);
  m.querySelector('#cp-x').onclick = ui.close;
  m.querySelector('#cp-ok').onclick = async () => {
    const cur = m.querySelector('#cp-cur').value;
    const nw = m.querySelector('#cp-new').value;
    const rep = m.querySelector('#cp-rep').value;
    const er = m.querySelector('#cp-err');
    if (nw.length < 8) return (er.textContent = 'La nueva contraseña debe tener al menos 8 caracteres.');
    if (nw !== rep) return (er.textContent = 'Las contraseñas nuevas no coinciden.');
    const res = await store.changePassword(cur, nw);
    if (res.err) return (er.textContent = res.err);
    ui.close();
    ui.toast('Contraseña actualizada correctamente');
  };
}

export function initShellEvents(renderFn) {
  $('sb').onclick = openGlobalSearch;
  $('bell').onclick = (e) => { e.stopPropagation(); $('menu').hidden = true; $('bm').hidden = !$('bm').hidden; };
  $('bm').onclick = () => { $('bm').hidden = true; };

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') ui.close();
    if (!store.user()) return;
    const typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName || '');
    if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !typing)) {
      e.preventDefault();
      openGlobalSearch();
    }
  });

  const applyTheme = (t) => {
    document.documentElement.dataset.theme = t;
    $('theme').textContent = t === 'dark' ? '☀️' : '🌙';
    try { localStorage.setItem('sigma-theme', t); } catch {}
  };
  let savedTheme = null;
  try { savedTheme = localStorage.getItem('sigma-theme'); } catch {}
  applyTheme(savedTheme || (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  $('theme').onclick = () => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');

  $('burger').onclick = () => $('side').classList.toggle('open');
  $('usr').onclick = (e) => { e.stopPropagation(); $('bm').hidden = true; $('menu').hidden = !$('menu').hidden; };
  document.addEventListener('click', () => { $('menu').hidden = true; $('bm').hidden = true; });

  $('chpass').onclick = openChangePasswordModal;
  $('out').onclick = async () => {
    live.stop();
    await store.logout();
    location.hash = '';
    renderFn();
  };
  $('rst').onclick = async () => {
    if (!confirm('¿Restablecer los datos de demostración? Se perderán los cambios.')) return;
    const r = await store.resetDemo();
    if (r.err) return ui.toast(r.err);
    location.hash = '';
    location.reload();
  };
  $('guide').onclick = () => {
    const u = store.user();
    const tips = {
      'Secretaría': 'Registra matrículas (consulta antes por DNI), traslada grupos con vacantes y emite fichas, constancias y carnés.',
      'Tesorería': 'Revisa comprobantes adjuntos y números de operación: verifica y habilita, u observa con un motivo.',
      'Dirección': 'Consulta resumen, padrón consolidado y reportes. Exporta PDF o CSV respetando los filtros.',
      'Administrador': 'Gestiona usuarios, restablece claves, configura ciclos, grupos, catálogos y genera respaldos.',
    };
    ui.modal(
      `<h2>Guía de uso · ${ui.esc(u.perfil)}</h2><p class="sub">${ui.esc(tips[u.perfil] || '')}</p><div class="note"><span>Matrícula y habilitación son estados distintos: solo un pago verificado habilita al estudiante.</span></div><div class="actions"><button class="btn" id="mx">Cerrar</button></div>`
    ).querySelector('#mx').onclick = ui.close;
  };
}
