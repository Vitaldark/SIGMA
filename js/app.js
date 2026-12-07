/* Shell, enrutador por hash y control de permisos */
(function () {
  var S = SG.store, U = SG.ui, $ = function (i) { return document.getElementById(i); };
  var NAV = { resumen: ['Resumen de gestión', 'grid'], matriculas: ['Estudiantes y matrículas', 'users'], grupos: ['Grupos y vacantes', 'table'], ficha: ['Ficha y documentos', 'file'], padron: ['Padrón consolidado', 'list'], pagos: ['Pagos y habilitación', 'wallet'], reportes: ['Reportes', 'chart'], seguridad: ['Seguridad y administración', 'shield'] };
  var CR = { nueva: 'Matrículas', matriculas: 'Matrículas' };
  function allowed(r, u) { return SG.ROLE[u.perfil].indexOf(r) > -1 || (r === 'nueva' && u.perfil === 'Secretaría') || (r === 'ficha' && u.perfil !== 'Administrador'); }
  function render(live) {
    var u = S.user(), y = window.scrollY, fid = document.activeElement && document.activeElement.id, fpos = document.activeElement && document.activeElement.selectionStart;
    if (!u) { $('app').hidden = true; SG.auth.show(render); return; }
    $('login').hidden = true; $('app').hidden = false;
    var h = (location.hash.slice(2) || 'resumen').split('/'), r = h[0], arg = decodeURIComponent(h[1] || '');
    if (!SG.views[r] || !allowed(r, u)) { r = 'resumen'; if (location.hash !== '#/resumen') history.replaceState(null, '', '#/resumen'); }
    var root = $('view'); root.innerHTML = SG.views[r](arg); if (SG.views[r].mount) SG.views[r].mount(root, arg, render);
    $('nav').innerHTML = SG.ROLE[u.perfil].map(function (k) { var on = k === r || (k === 'matriculas' && r === 'nueva'); return '<a href="#/' + k + '" class="' + (on ? 'on' : '') + '">' + U.ic(NAV[k][1]) + NAV[k][0] + '</a>'; }).join('');
    $('crumb').innerHTML = 'Gestión académica &nbsp;/&nbsp; <b>' + (CR[r] || (NAV[r] || [])[0] || 'Resumen de gestión') + '</b>';
    $('tdate').textContent = new Date().toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, function (c) { return c.toUpperCase(); }); $('role').textContent = '• ' + u.perfil; $('uname').textContent = u.name; $('uav').textContent = U.init(u.name);
    $('upd').textContent = 'Actualizado: ' + U.dt(S.now());
    bell(u); $('side').classList.remove('open'); $('menu').hidden = true; $('bm').hidden = true; $('rst').hidden = !(u.perfil === 'Administrador' && S.get().cfg.reset);
    if (live === true) { window.scrollTo(0, y); var f = fid && document.getElementById(fid); if (f && f.focus) { f.focus(); try { f.setSelectionRange(fpos, fpos); } catch (e) {} } } else window.scrollTo(0, 0);
  }
  function alerts(u) {
    var E = S.enr(), n = function (x) { return E.filter(function (e) { return e.pay.st === x; }).length; }, A = [], st = S.get(), P = n('Pendiente'), O = n('Observado');
    var full = st.groups.filter(function (g) { return S.occ(g.id) >= g.cap; });
    if (u.perfil === 'Tesorería') { if (P) A.push([P + ' pagos por verificar', 'Abrir la bandeja de Tesorería', '#/pagos', 'warn']); if (O) A.push([O + ' pagos observados', 'Esperan subsanación', '#/pagos', 'bad']); }
    if (u.perfil === 'Secretaría') { full.forEach(function (g) { A.push(['Grupo ' + g.id + ' sin vacantes', 'Asigna otro grupo disponible', '#/grupos', 'warn']); }); if (O) A.push([O + ' comprobantes observados', 'Contacta a los estudiantes para subsanar', '#/matriculas', 'bad']); }
    if (u.perfil === 'Dirección') A.push([(E.length - E.filter(S.hab).length) + ' estudiantes no habilitados', 'Consulta el padrón consolidado', '#/padron', 'warn']);
    if (u.perfil === 'Administrador') { var days = Math.floor((new Date(S.now()) - new Date(st.backup.at)) / 864e5); if (days >= 7) A.push(['Último respaldo hace ' + days + ' días', 'Genera un respaldo actualizado', '#/seguridad', 'warn']); var su = st.users.filter(function (x) { return !x.active; }).length; if (su) A.push([su + ' usuario(s) suspendido(s)', 'Revisa los accesos', '#/seguridad', 'ok']); full.forEach(function (g) { A.push(['Grupo ' + g.id + ' lleno', 'Considera ampliar la capacidad o crear otro grupo', '#/grupos', 'warn']); }); }
    return A;
  }
  function bell(u) {
    var A = alerts(u), b = $('bn'); b.hidden = !A.length; b.textContent = A.length;
    $('bm').innerHTML = '<h4>Avisos</h4>' + (A.map(function (a) { return '<a href="' + a[2] + '"><span class="dot ' + a[3] + '"></span><span><b>' + a[0] + '</b><small>' + a[1] + '</small></span></a>'; }).join('') || '<p class="mut" style="margin:6px 10px 10px">Todo al día ✓</p>');
  }
  function search() {
    var u = S.user(), m = U.modal('<input id="ps" placeholder="Buscar estudiante, DNI, código, operación o sección…" autocomplete="off"><div class="pr" id="pr"></div><p class="mut" style="font-size:12px;margin:10px 0 0">↑↓ moverte · Enter abrir · Esc cerrar</p>'), I = m.querySelector('#ps'), R = m.querySelector('#pr'), items = [], ix = 0;
    m.firstChild.style.maxWidth = '580px';
    function go(h) { U.close(); location.hash = h; }
    function paint() { R.innerHTML = items.map(function (x, i) { return x.g ? '<div class="gl">' + x.g + '</div>' : '<div class="pi ' + (i === ix ? 'on' : '') + '" data-i="' + i + '"><span class="av">' + x.i + '</span><div><b>' + U.esc(x.t) + '</b><small>' + U.esc(x.s) + '</small></div></div>'; }).join('') || '<p class="mut" style="padding:8px">Sin resultados.</p>'; var o = R.querySelector('.on'); if (o) o.scrollIntoView({ block: 'nearest' }); }
    function run() {
      var q = I.value.trim().toLowerCase(); items = []; ix = 0;
      var pg = SG.ROLE[u.perfil].map(function (k) { return { t: NAV[k][0], s: 'Ir a la sección', h: '#/' + k, i: '↗' }; }); if (u.perfil === 'Secretaría') pg.push({ t: 'Nueva matrícula', s: 'Registrar un estudiante', h: '#/nueva', i: '＋' });
      pg = pg.filter(function (x) { return !q || x.t.toLowerCase().indexOf(q) > -1; }); if (pg.length) items.push({ g: 'SECCIONES' }), items = items.concat(pg);
      if (q.length >= 2) {
        var st = u.perfil === 'Administrador' ? S.get().users.filter(function (x) { return (x.name + x.email).toLowerCase().indexOf(q) > -1; }).slice(0, 5).map(function (x) { return { t: x.name, s: x.perfil + ' · ' + x.email, h: '#/seguridad', i: U.init(x.name) }; })
          : E().filter(function (e) { return (e.dni + ' ' + e.nombres + ' ' + e.apellidos + ' ' + e.code + ' ' + e.pay.op).toLowerCase().indexOf(q) > -1; }).slice(0, 6).map(function (e) { return { t: e.nombres + ' ' + e.apellidos, s: 'DNI ' + e.dni + ' · ' + e.code + ' · ' + e.sede + ' ' + e.group + ' · ' + e.pay.st, h: '#/ficha/' + e.code, i: U.init(e.nombres + ' ' + e.apellidos.split(' ')[0]) }; });
        if (st.length) items.push({ g: u.perfil === 'Administrador' ? 'USUARIOS' : 'ESTUDIANTES' }), items = items.concat(st);
      }
      var f = items.findIndex(function (x) { return !x.g; }); ix = f < 0 ? 0 : f; paint();
    }
    function E() { return S.enr(); }
    function mv(d) { var j = ix; do { j += d; } while (items[j] && items[j].g); if (items[j]) { ix = j; paint(); } }
    I.oninput = run; I.onkeydown = function (e) { if (e.key === 'ArrowDown') { e.preventDefault(); mv(1); } else if (e.key === 'ArrowUp') { e.preventDefault(); mv(-1); } else if (e.key === 'Enter' && items[ix] && items[ix].h) go(items[ix].h); };
    R.onclick = function (e) { var r = e.target.closest('[data-i]'); if (r) go(items[+r.dataset.i].h); };
    run(); I.focus();
  }
  $('sb').onclick = search;
  $('bell').onclick = function (e) { e.stopPropagation(); $('menu').hidden = true; $('bm').hidden = !$('bm').hidden; };
  $('bm').onclick = function () { $('bm').hidden = true; };
  document.addEventListener('keydown', function (e) { if (!S.user()) return; var typing = /INPUT|TEXTAREA|SELECT/.test((e.target.tagName || '')); if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !typing)) { e.preventDefault(); search(); } });
  function theme(t) { document.documentElement.dataset.theme = t; $('theme').textContent = t === 'dark' ? '☀️' : '🌙'; try { localStorage.setItem('sigma-theme', t); } catch (e) {} }
  var saved = null; try { saved = localStorage.getItem('sigma-theme'); } catch (e) {}
  theme(saved || (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  $('theme').onclick = function () { theme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); };
  $('burger').onclick = function () { $('side').classList.toggle('open'); };
  $('usr').onclick = function (e) { e.stopPropagation(); $('menu').hidden = !$('menu').hidden; };
  document.addEventListener('click', function () { $('menu').hidden = true; $('bm').hidden = true; });
  $('out').onclick = function () { S.logout(function () { location.hash = ''; render(); }); };
  $('rst').onclick = function () { if (confirm('¿Restablecer los datos de demostración? Se perderán los cambios.')) S.reset(); };
  $('guide').onclick = function () {
    var u = S.user(), tips = { 'Secretaría': 'Registra matrículas (busca antes por DNI), asigna grupos con vacantes y emite fichas, constancias y carnés.', 'Tesorería': 'Revisa cada comprobante: verifica y habilita, u observa con un motivo. Un pago observado no habilita.', 'Dirección': 'Consulta resumen, padrón y reportes. Exporta PDF o CSV respetando los filtros. Acceso de solo lectura.', 'Administrador': 'Gestiona usuarios, perfiles, grupos, catálogos y respaldos. No verifica pagos.' };
    U.modal('<h2>Guía de uso · ' + u.perfil + '</h2><p class="sub">' + tips[u.perfil] + '</p><div class="note"><span>Matrícula y habilitación son estados distintos: solo un pago verificado habilita al estudiante.</span></div><div class="actions"><button class="btn" id="mx">Cerrar</button></div>').querySelector('#mx').onclick = U.close;
  };
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') U.close(); });
  window.addEventListener('hashchange', function () { render(); });
  window.addEventListener('sigma:rerender', function () { if (S.user()) render(true); });
  window.addEventListener('sigma:logout', function () { U.toast('Tu sesión expiró. Inicia sesión de nuevo.'); render(); });
  S.boot(function () { render(); });
})();
