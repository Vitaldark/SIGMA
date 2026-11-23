/* Seguridad y administración */
SG.views.seguridad = (function () {
  var f = { q: '', perfil: 'Todos los perfiles', sede: 'Todas las sedes' };
  var PERMS = [['Secretaría', 'Registrar estudiantes y matrículas, asignar grupos y emitir documentos.', 'No verifica pagos ni administra usuarios.'], ['Tesorería', 'Revisar comprobantes, verificar u observar pagos vinculados.', 'No registra matrículas ni modifica catálogos.'], ['Dirección', 'Consultar resumen, padrón y reportes; exportar PDF/CSV.', 'Solo lectura: no registra ni verifica operaciones.'], ['Administrador', 'Gestionar usuarios, perfiles, catálogos y respaldos.', 'No sustituye a Tesorería en la verificación de pagos.']];
  function list() { var q = f.q.toLowerCase(); return SG.store.get().users.filter(function (u) { return (f.perfil === 'Todos los perfiles' || u.perfil === f.perfil) && (f.sede === 'Todas las sedes' || u.scope === f.sede) && (!q || (u.name + u.email).toLowerCase().indexOf(q) > -1); }); }
  function tbl() {
    var U = SG.ui, me = SG.store.user();
    return '<div class="tw"><table><thead><tr><th>Usuario</th><th>Perfil</th><th>Ámbito</th><th>Último acceso</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>' + (list().map(function (u) {
      return '<tr><td><b>' + U.esc(u.name) + '</b><small>' + U.esc(u.email) + '</small></td><td>' + u.perfil + '</td><td>' + u.scope + '</td><td>' + U.dt(u.last, 'dm') + '</td><td>' + U.pill(u.active ? 'Activo' : 'Suspendido', u.active ? 'ok' : '') + '</td><td>' + (u.id === me.id ? '<span class="mut">Sesión actual</span>' : '<button class="link" data-e="' + u.id + '">Editar</button> · <button class="link" data-s="' + u.id + '">' + (u.active ? 'Suspender' : 'Reactivar') + '</button>') + '</td></tr>';
    }).join('') || '<tr><td colspan="6">Sin usuarios con estos filtros.</td></tr>') + '</tbody></table></div>';
  }
  function v() {
    var S = SG.store, U = SG.ui, st = S.get(), b = st.backup;
    return '<div class="head"><div><h1>Seguridad y administración</h1><p class="sub">Gestiona accesos institucionales, permisos por perfil y respaldos del sistema.</p></div><button class="btn" id="nu">＋ Crear usuario</button></div>' +
      '<div class="card" style="margin-bottom:16px"><div class="row"><div><h3>Usuarios institucionales</h3><p class="sub" style="margin-bottom:0">' + st.users.length + ' usuarios · Los perfiles se asignan solo desde la administración.</p></div>' + U.pill('Acceso restringido', 'pri') + '</div><div class="filters" style="margin:14px 0"><input id="q" type="search" placeholder="Buscar usuario o correo" style="max-width:280px" value="' + U.esc(f.q) + '"><select id="pf" style="width:auto">' + U.opts(['Todos los perfiles'].concat(Object.keys(SG.ROLE)), f.perfil) + '</select><select id="sd" style="width:auto">' + U.opts(['Todas las sedes', 'Ambas sedes', 'Institucional'].concat(st.catalog.sedes), f.sede) + '</select></div><div id="tbl">' + tbl() + '</div></div>' +
      '<div class="card" style="margin-bottom:16px"><h3>Perfiles y permisos</h3><p class="sub">Separación de funciones · No se asignan privilegios desde la pantalla de acceso.</p><div class="tw"><table><thead><tr><th>Perfil</th><th>Operaciones autorizadas</th><th>Restricciones principales</th></tr></thead><tbody>' + PERMS.map(function (p) { return '<tr><td>' + U.pill(p[0], 'pri') + '</td><td>' + p[1] + '</td><td>' + p[2] + '</td></tr>'; }).join('') + '</tbody></table></div></div>' +
      '<div class="cols" style="grid-template-columns:1.3fr 1fr"><div class="card"><h3>Respaldo de información</h3><p class="sub">Datos académicos y administrativos de ambas sedes</p><div class="row"><div><b>Último respaldo · ' + U.dt(b.at) + '</b><small class="mut" style="display:block" id="bn">' + b.name + ' · ' + b.size + '</small></div>' + U.pill('Completado', 'ok') + '</div><div class="row" style="margin-top:16px"><span class="mut">Responsable: Administrador</span><button class="btn" id="bk">⛁ Generar respaldo</button></div><p class="mut" style="font-size:12.5px;margin-bottom:0">Descarga un archivo JSON con usuarios, grupos, matrículas y pagos del navegador.</p></div>' +
      '<div class="note" style="margin-top:0"><div><b>Accesos nominales y diferenciados</b>Cada usuario tiene un perfil institucional. Suspender un acceso no elimina las matrículas ni los pagos registrados. Los cambios de perfil y catálogo corresponden únicamente al Administrador.</div></div></div>';
  }
  function form(u) {
    var U = SG.ui, st = SG.store.get(), sc = ['Ambas sedes', 'Institucional'].concat(st.catalog.sedes);
    return '<h2>' + (u ? 'Editar usuario' : 'Crear usuario') + '</h2><p class="sub">El perfil define las operaciones autorizadas.</p><div class="field"><label>Nombres y apellidos</label><input id="n" value="' + U.esc(u ? u.name : '') + '"></div><div class="field"><label>Correo institucional</label><input id="m" type="email" placeholder="nombre.apellido@fullpraxis.edu.pe" value="' + U.esc(u ? u.email : '') + '" ' + (u ? 'readonly' : '') + '></div><div class="form2"><div class="field"><label>Perfil</label><select id="p">' + U.opts(Object.keys(SG.ROLE), u ? u.perfil : 'Secretaría') + '</select></div><div class="field"><label>Ámbito</label><select id="a">' + U.opts(sc, u ? u.scope : 'Ambas sedes') + '</select></div></div><div id="e" style="color:var(--ba);font-size:12.5px;margin-top:8px"></div>' + (u ? '' : '<p class="mut" style="font-size:12.5px">Contraseña temporal de demostración: Sigma2026</p>') + '<div class="actions"><button class="btn ghost" id="x">Cancelar</button><button class="btn" id="ok">' + (u ? 'Guardar cambios' : 'Crear usuario') + '</button></div>';
  }
  v.mount = function (root, a, re) {
    var S = SG.store, U = SG.ui, st = S.get(), T = root.querySelector('#tbl'), r = function () { T.innerHTML = tbl(); };
    root.querySelector('#q').oninput = function (e) { f.q = e.target.value; r(); };
    root.querySelector('#pf').onchange = function (e) { f.perfil = e.target.value; r(); }; root.querySelector('#sd').onchange = function (e) { f.sede = e.target.value; r(); };
    function edit(u) {
      var m = U.modal(form(u)), $ = function (i) { return m.querySelector('#' + i); }; $('x').onclick = U.close;
      $('ok').onclick = function () {
        var n = $('n').value.trim(), mail = $('m').value.trim().toLowerCase(), er = $('e');
        if (n.split(/\s+/).length < 2) return er.textContent = 'Ingresa nombres y apellidos.';
        if (!u && !/^[a-z0-9._-]+@fullpraxis\.edu\.pe$/.test(mail)) return er.textContent = 'El correo debe terminar en @fullpraxis.edu.pe.';
        if (!u && st.users.some(function (x) { return x.email === mail; })) return er.textContent = 'Ya existe un usuario con ese correo.';
        if (u) { u.name = n; u.perfil = $('p').value; u.scope = $('a').value; } else st.users.push({ id: Math.max.apply(null, st.users.map(function (x) { return x.id; })) + 1, name: n, email: mail, perfil: $('p').value, scope: $('a').value, last: '', active: true, pass: 'Sigma2026' });
        S.save(); U.close(); U.toast(u ? 'Usuario actualizado' : 'Usuario creado'); re();
      };
    }
    root.querySelector('#nu').onclick = function () { edit(null); };
    T.onclick = function (e) {
      var b = e.target.closest('[data-e]'), s = e.target.closest('[data-s]');
      if (b) edit(st.users.filter(function (x) { return x.id === +b.dataset.e; })[0]);
      if (s) { var u = st.users.filter(function (x) { return x.id === +s.dataset.s; })[0]; u.active = !u.active; S.save(); U.toast(u.name + (u.active ? ' reactivado' : ' suspendido')); r(); }
    };
    root.querySelector('#bk').onclick = function () {
      var now = new Date(), p = function (n) { return String(n).padStart(2, '0'); }, name = 'SIGMA_FP_' + now.getFullYear() + p(now.getMonth() + 1) + p(now.getDate()) + '_' + p(now.getHours()) + p(now.getMinutes());
      var txt = JSON.stringify({ sistema: 'SIGMA-FP', generado: S.now(), users: st.users.map(function (u) { return { id: u.id, name: u.name, email: u.email, perfil: u.perfil, scope: u.scope, active: u.active }; }), groups: st.groups, catalog: st.catalog, enr: st.enr }, null, 1);
      U.dl(name + '.json', txt, 'application/json'); st.backup = { at: S.now(), name: name, size: (txt.length / 1024).toFixed(1).replace('.', ',') + ' KB' }; S.save(); U.toast('Respaldo generado'); re();
    };
  };
  return v;
})();
