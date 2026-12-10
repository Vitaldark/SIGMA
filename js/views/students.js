/* Matrículas: listado, nueva matrícula y ficha/documentos */
SG.views.matriculas = (function () {
  var f = { q: '', sede: 'Ambas sedes', grupo: 'Todos', pago: 'Todos los estados', hab: 'Todas', page: 1 }, PER = 6;
  function list() {
    var S = SG.store, q = f.q.toLowerCase();
    return S.enr().filter(function (e) { return (f.sede === 'Ambas sedes' || e.sede === f.sede) && (f.grupo === 'Todos' || e.group === f.grupo) && (f.pago === 'Todos los estados' || e.pay.st === f.pago) && (f.hab === 'Todas' || (f.hab === 'Habilitados') === S.hab(e)) && (!q || (e.dni + ' ' + e.nombres + ' ' + e.apellidos + ' ' + e.code).toLowerCase().indexOf(q) > -1); });
  }
  function tbl() {
    var U = SG.ui, l = list(), pages = Math.max(1, Math.ceil(l.length / PER)); f.page = Math.min(f.page, pages);
    var rows = l.slice((f.page - 1) * PER, f.page * PER).map(function (e) {
      return '<tr><td><b>' + U.esc(e.nombres + ' ' + e.apellidos) + '</b><small>DNI ' + e.dni + '</small></td><td><b>' + e.code.replace('FP-', 'FP ') + '</b><small>' + e.cycle + '</small></td><td><b>' + e.sede + '</b><small>' + e.group + '</small></td><td>' + U.pill(e.status, 'pri') + '</td><td>' + U.payPill(e.pay.st) + '</td><td>' + U.habPill(e) + '</td><td><a class="link" href="#/ficha/' + e.code + '">Ver ficha →</a></td></tr>';
    }).join('') || '<tr><td colspan="7">No hay matrículas con estos filtros.</td></tr>';
    return '<div class="tw"><table><thead><tr><th>Estudiante / DNI</th><th>Matrícula / ciclo</th><th>Sede / grupo</th><th>Matrícula</th><th>Pago</th><th>Habilitación</th><th>Acción</th></tr></thead><tbody>' + rows + '</tbody></table></div>' + U.pager(l.length, PER, f.page, 'matrículas');
  }
  function v() {
    var S = SG.store, U = SG.ui, st = S.get(), E = S.enr(), nh = E.filter(S.hab).length, u = S.user();
    return '<div class="head"><div><h1>Estudiantes y matrículas</h1><p class="sub">Consulta el registro único de estudiantes y sus matrículas por ciclo.</p></div>' + (u.perfil === 'Secretaría' ? '<a class="btn" href="#/nueva">＋ Nueva matrícula</a>' : '') + '</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px"><span class="pill pri">• ' + E.length + ' matrículas activas</span><span class="pill ok">• ' + nh + ' habilitados</span><span class="pill warn">• ' + (E.length - nh) + ' no habilitados</span></div>' +
      '<div class="card" style="margin-bottom:16px"><div class="filters">' + U.fld('Buscar estudiante', '<input id="q" type="search" placeholder="DNI, nombres o código" value="' + U.esc(f.q) + '">') + U.fld('Ciclo', '<select>' + U.opts(st.catalog.ciclos) + '</select>') + U.fld('Sede', '<select id="sd">' + U.opts(['Ambas sedes'].concat(st.catalog.sedes), f.sede) + '</select>') +
      U.fld('Grupo', '<select id="gp">' + U.opts(['Todos'].concat(st.groups.map(function (g) { return g.id; })), f.grupo) + '</select>') + U.fld('Pago', '<select id="pg">' + U.opts(['Todos los estados', 'Verificado', 'Pendiente', 'Observado'], f.pago) + '</select>') + U.fld('Habilitación', '<select id="hb">' + U.opts(['Todas', 'Habilitados', 'No habilitados'], f.hab) + '</select>') + '<button class="link" id="clr" style="padding-bottom:10px">Limpiar filtros</button></div></div>' +
      '<div class="card"><div class="row"><div><h3>Registro de matrículas</h3><p class="sub" style="margin-bottom:0">Un DNI identifica al estudiante en Juliaca y Azángaro.</p></div><button class="btn ghost" id="dni">🪪 Consultar por DNI</button></div><div id="tbl" style="margin-top:12px">' + tbl() + '</div></div>' +
      '<div class="note"><div><b>Matrícula y habilitación son estados diferentes</b>Una matrícula activa conserva la vacante asignada. Solo un pago verificado habilita académicamente; un pago pendiente u observado no habilita.</div></div>';
  }
  v.mount = function (root, a, re) {
    var U = SG.ui, T = root.querySelector('#tbl'), r = function () { T.innerHTML = tbl(); }; U.bindPager(T, f, r);
    root.querySelector('#q').oninput = function (e) { f.q = e.target.value; f.page = 1; r(); };
    [['sd', 'sede'], ['gp', 'grupo'], ['pg', 'pago'], ['hb', 'hab']].forEach(function (p) { root.querySelector('#' + p[0]).onchange = function (e) { f[p[1]] = e.target.value; f.page = 1; re(); }; });
    root.querySelector('#clr').onclick = function () { f = { q: '', sede: 'Ambas sedes', grupo: 'Todos', pago: 'Todos los estados', hab: 'Todas', page: 1 }; re(); };
    root.querySelector('#dni').onclick = function () {
      var m = U.modal('<h2>Consultar por DNI</h2><p class="sub">Identidad única entre ambas sedes.</p><input id="d" maxlength="8" inputmode="numeric" pattern="[0-9]{8}" placeholder="8 dígitos"><div id="res" style="margin-top:12px"></div><div class="actions"><button class="btn ghost" id="x">Cerrar</button><button class="btn" id="go">Consultar</button></div>');
      var di = m.querySelector('#d');
      di.oninput = function () { di.value = di.value.replace(/\D/g, '').slice(0, 8); };
      m.querySelector('#x').onclick = U.close;
      m.querySelector('#go').onclick = function () {
        var d = m.querySelector('#d').value.trim(), e = SG.store.all().filter(function (x) { return x.dni === d; })[0], o = m.querySelector('#res');
        o.innerHTML = !/^\d{8}$/.test(d) ? '<div class="note bad">Ingresa un DNI de 8 dígitos.</div>' : e ? '<div class="note ok"><div><b>' + U.esc(e.nombres + ' ' + e.apellidos) + '</b>' + e.code + ' · ' + e.sede + ' · ' + e.group + '<br><a class="link" href="#/ficha/' + e.code + '">Ver ficha →</a></div></div>' : '<div class="note warn">No existe un registro con ese DNI. Puedes crear la matrícula desde “Nueva matrícula”.</div>';
      };
    };
  };
  return v;
})();

SG.views.nueva = (function () {
  function v() {
    var S = SG.store, U = SG.ui, c = S.get().catalog;
    return '<div class="crumb2"><a href="#/matriculas">Estudiantes y matrículas</a> / Nuevo registro</div><div class="head"><div><h1>Nueva matrícula</h1><p class="sub">Busca primero al estudiante para evitar registros duplicados entre sedes.</p></div><a class="btn ghost" href="#/matriculas">← Volver al listado</a></div>' +
      '<div class="stepper" id="stp"><span>1 Identificar estudiante</span><span>2 Asignar vacante</span><span>3 Confirmar matrícula</span></div><div class="note bad" id="blk" hidden></div>' +
      '<div class="cols" style="margin-top:14px"><div><div class="card"><h3>Datos del estudiante</h3><p class="sub">Identidad única por DNI en ambas sedes</p><div class="form2">' +
      '<div class="field full"><label class="req" for="dni">DNI del estudiante</label><div style="display:flex;gap:8px"><input id="dni" maxlength="8" inputmode="numeric" pattern="[0-9]{8}" placeholder="8 dígitos"><button class="btn" id="bd" type="button">Buscar DNI</button></div><div id="dm" class="mut" style="font-size:12.5px;margin-top:4px"></div></div>' +
      '<div class="field"><label class="req" for="nom">Nombres</label><input id="nom"></div><div class="field"><label class="req" for="ape">Apellidos</label><input id="ape"></div>' +
      '<div class="field"><label for="nac">Fecha de nacimiento</label><input id="nac" type="date"></div><div class="field"><label class="req" for="tel">Teléfono del estudiante</label><input id="tel" inputmode="tel" maxlength="9" pattern="9[0-9]{8}" placeholder="9 dígitos"></div>' +
      '<div class="field full"><label for="mail">Correo electrónico</label><input id="mail" type="email"></div><div class="field"><label for="ref">Contacto de referencia</label><input id="ref" placeholder="Nombre · Parentesco"></div><div class="field"><label for="reft">Teléfono de contacto</label><input id="reft" maxlength="11"></div></div></div>' +
      '<div class="card" style="margin-top:14px"><h3>Asignación académica solicitada</h3><p class="sub">La consulta de vacantes no reserva ni registra una matrícula.</p><div class="form2">' +
      '<div class="field"><label class="req">Ciclo académico</label><select id="cy">' + U.opts(c.ciclos) + '</select></div><div class="field"><label class="req">Sede solicitada</label><select id="sd">' + U.opts(c.sedes) + '</select></div>' +
      '<div class="field"><label class="req">Turno</label><select id="tn">' + U.opts(c.turnos) + '</select></div><div class="field"><label class="req">Grupo</label><select id="gp"></select></div></div>' +
      '<div class="field" style="margin-top:14px"><label for="dsc">Descuento (S/)</label><input id="dsc" type="number" min="0" max="350" step="0.01" value="0" style="max-width:200px"></div><div class="row" id="gi" style="background:var(--bg);border-radius:9px;padding:12px;margin-top:14px"></div><p class="mut" id="gn" style="font-size:12.5px;margin-bottom:0"></p></div></div>' +
      '<div><div class="card" id="cf"></div><p class="mut" style="font-size:12.5px">Secretaría registra y asigna. La verificación del pago corresponde únicamente a Tesorería.</p></div></div>';
  }
  v.mount = function (root) {
    var S = SG.store, U = SG.ui, $ = function (i) { return root.querySelector('#' + i); }, dup = null, checked = false;
    ['dni', 'tel', 'reft'].forEach(function (id) {
      var input = $(id);
      if (input) input.oninput = function () {
        input.value = input.value.replace(/\D/g, '').slice(0, id === 'dni' ? 8 : 9);
      };
    });
    var setM = function (t, k) { $('dm').innerHTML = t ? '<span class="t-' + (k || 'ok') + '">' + t + '</span>' : ''; };
    var lock = function (b) { ['nom', 'ape', 'nac'].forEach(function (i) { $(i).readOnly = b; }); };
    function search() {
      var d = $('dni').value.trim(); dup = null; checked = false;
      if (!/^\d{8}$/.test(d)) { setM('Ingresa un DNI de 8 dígitos.', 'bad'); lock(false); return sync(); }
      var any = S.all().filter(function (e) { return e.dni === d; })[0];
      if (any) { $('nom').value = any.nombres; $('ape').value = any.apellidos; $('nac').value = any.nac || ''; $('tel').value = any.tel || ''; $('mail').value = any.email || ''; $('ref').value = any.ref || ''; $('reft').value = any.reft || ''; lock(true); setM('✓ Estudiante encontrado · No se creará otro registro de persona'); dup = S.all().filter(function (e) { return e.dni === d && e.cycle === $('cy').value; })[0] || null; }
      else { lock(false); setM('DNI nuevo · se creará el registro del estudiante.', 'mut'); }
      checked = true; sync();
    }
    function groups() { return S.get().groups.filter(function (g) { return g.sede === $('sd').value && g.turno === $('tn').value; }); }
    function sync() {
      var G = groups(), cur = $('gp').value, sel;
      $('gp').innerHTML = G.length ? G.map(function (g) { var vac = g.cap - S.occ(g.id); return '<option value="' + g.id + '" ' + (vac <= 0 ? 'disabled' : '') + '>' + g.id + ' · ' + (vac > 0 ? vac + ' vacantes' : 'Lleno') + '</option>'; }).join('') : '<option value="">Sin grupos</option>';
      var ok = G.filter(function (g) { return g.cap - S.occ(g.id) > 0; }); sel = G.filter(function (g) { return g.id === cur && g.cap - S.occ(g.id) > 0; })[0] || ok[0]; if (sel) $('gp').value = sel.id;
      var full = G.filter(function (g) { return S.occ(g.id) >= g.cap; });
      $('gi').innerHTML = sel ? '<span>' + sel.id + ' · ' + S.occ(sel.id) + ' inscritos de ' + sel.cap + '</span>' + U.pill((sel.cap - S.occ(sel.id)) + ' disponibles', 'ok') : '<span>No hay grupos con vacantes para esta sede y turno.</span>';
      $('gn').textContent = full.length ? full.map(function (g) { return g.id + ': ' + g.cap + '/' + g.cap + ' · Lleno, no seleccionable.'; }).join(' ') + ' Nunca se excede la capacidad del grupo.' : 'Nunca se excede la capacidad del grupo.';
      var s = $('stp').children; s[0].className = checked ? 'done' : 'on'; s[1].className = checked ? (sel ? 'done' : 'on') : ''; s[2].className = checked && sel && !dup ? 'on' : '';
      var b = $('blk'); b.hidden = !dup; if (dup) b.innerHTML = '<div><b>Registro bloqueado: el estudiante ya tiene una matrícula en ' + dup.cycle + '</b>' + U.esc(dup.nombres + ' ' + dup.apellidos) + ' · DNI ' + dup.dni + ' · ' + dup.code + ' · Sede ' + dup.sede + ' · Grupo ' + dup.group + '. No se permite otra matrícula en el mismo ciclo, aunque sea en otra sede. Este intento no se ha guardado.</div>';
      var dsc = Math.min(350, Math.max(0, parseFloat($('dsc').value) || 0)), tot = 450 - dsc, hr = sel ? (sel.turno === 'Mañana' ? '8:00 a. m. – 1:00 p. m.' : '2:00 p. m. – 7:00 p. m.') : '—';
      $('cf').innerHTML = '<div class="row"><h3>Resumen de matrícula</h3>' + (dup ? U.pill('Bloqueada', 'bad') : checked ? U.pill('Lista', 'ok') : U.pill('Sin identificar')) + '</div><p class="mut" style="margin:2px 0 10px">' + $('cy').value + ' · ' + U.esc(($('nom').value + ' ' + $('ape').value).trim() || 'Estudiante sin identificar') + (dsc ? '' : '') + '</p>' +
        '<div class="kv"><small>Derecho de matrícula</small><b>S/ 100.00</b></div><div class="kv"><small>Primera mensualidad</small><b>S/ 350.00</b></div><div class="kv"><small>Descuento</small><b>- ' + U.money(dsc) + '</b></div><div class="kv" style="border-top:1px solid var(--line);margin-top:6px;padding-top:10px"><small>Total a pagar</small><b style="font-size:20px">' + U.money(tot) + '</b></div><small class="t-warn">Estado inicial: pendiente de pago</small>' +
        (dup ? '<div class="note bad"><div><b>Matrícula existente en ' + dup.sede + '</b>Consulta la ficha ' + dup.code + '. No es posible confirmar este nuevo registro.</div></div>' : '') +
        '<div class="grp"><small>TU GRUPO</small><h3>' + (sel ? sel.id + ' · ' + $('sd').value : 'Sin grupo') + '</h3><p>Lunes a viernes · ' + hr + '</p><p>Modalidad presencial · Turno ' + $('tn').value.toLowerCase() + '</p></div>' +
        '<div class="note warn"><div><b>El pago se registra por separado</b>Confirmar la matrícula no marca la mensualidad como pagada.</div></div>' +
        '<div style="display:flex;gap:8px;flex-direction:column;margin-top:14px"><button class="btn" id="ok" ' + (dup || !sel ? 'disabled' : '') + '>Confirmar matrícula →</button>' + (dup ? '<a class="btn ghost" href="#/ficha/' + dup.code + '">Ver matrícula existente</a>' : '<a class="btn ghost" href="#/matriculas">Cancelar</a>') + '</div>' + (dup ? '<p class="t-bad" style="font-size:12.5px">Sin guardar · No se ha asignado una nueva vacante.</p>' : '<p class="mut" style="font-size:12.5px;margin-bottom:0">Revisa los datos antes de confirmar.</p>');
      $('ok').onclick = confirmar;
    }
    function confirmar() {
      root.querySelectorAll('.err').forEach(function (x) { x.remove(); });
      var d = { dni: $('dni').value.trim(), nombres: $('nom').value.trim(), apellidos: $('ape').value.trim(), nac: $('nac').value, tel: $('tel').value.replace(/\s/g, ''), email: $('mail').value.trim(), ref: $('ref').value.trim(), reft: $('reft').value.trim(), cycle: $('cy').value, group: $('gp').value }, bad = [], dsc = parseFloat($('dsc').value || 0);
      d.amount = 450 - dsc;
      if (!/^\d{8}$/.test(d.dni)) bad.push(['dni', 'El DNI debe tener 8 dígitos.']);
      if (!d.nombres) bad.push(['nom', 'Obligatorio.']); if (!d.apellidos) bad.push(['ape', 'Obligatorio.']);
      if (!/^9\d{8}$/.test(d.tel)) bad.push(['tel', 'Ingresa un celular de 9 dígitos (inicia en 9).']);
      if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email)) bad.push(['mail', 'Correo no válido (debe incluir @ y un dominio).']);
      if (!(dsc >= 0 && dsc <= 350)) bad.push(['dsc', 'El descuento debe estar entre S/ 0 y S/ 350.']);
      if (d.nac && new Date(d.nac) > new Date()) bad.push(['nac', 'Fecha no válida.']);
      bad.forEach(function (b) { $(b[0]).closest('.field').insertAdjacentHTML('beforeend', '<div class="err">' + b[1] + '</div>'); });
      if (bad.length) return $(bad[0][0]).focus();
      S.addEnr(d, function (r) { if (r.err) { U.toast(r.err); return search(); }
      var m = U.modal('<div style="text-align:center"><div class="okc">✓</div><h2>¡Matrícula registrada!</h2><p class="sub">' + U.esc(d.nombres + ' ' + d.apellidos) + ' ya tiene su lugar en el ciclo ' + d.cycle + ' · ' + r.e.sede + ' ' + r.e.group + '.</p><div class="box"><div><span class="mut">N.º de matrícula</span><b>' + r.e.code + '</b></div><div><span class="mut">Estado de pago</span><b class="t-warn">Pendiente · ' + U.money(d.amount) + '</b></div></div><button class="btn" style="width:100%" id="m1">Ver ficha y documentos</button><button class="link" style="margin-top:12px;color:var(--mut)" id="m2">Cerrar</button></div>');
      m.querySelector('#m1').onclick = function () { U.close(); location.hash = '#/ficha/' + r.e.code; };
      m.querySelector('#m2').onclick = function () { U.close(); location.hash = '#/matriculas'; };
      });
    }
    $('bd').onclick = search; $('dni').oninput = function () { this.value = this.value.replace(/\D/g, ''); if (this.value.length === 8) search(); else if (checked) { checked = false; dup = null; lock(false); setM(''); sync(); } };
    ['sd', 'tn', 'gp', 'cy'].forEach(function (i) { $(i).onchange = function () { if (i === 'cy' && checked) return search(); sync(); }; });
    ['nom', 'ape', 'dsc'].forEach(function (i) { $(i).oninput = sync; }); sync();
  };
  return v;
})();

SG.views.ficha = (function () {
  var tab = 'ficha';
  function sheet(e, kind) {
    var U = SG.ui, S = SG.store, who = U.esc(e.nombres + ' ' + e.apellidos), h = '<div class="sh-h"><img src="' + SG.LOGO + '" alt="" width="40" height="40" style="border-radius:8px"><div><b>ACADEMIA FULL PRAXIS E.I.R.L.</b><br><small>Academia preuniversitaria · Sedes Juliaca y Azángaro</small></div></div><hr>';
    if (kind === 'ficha') return '<div class="sheet">' + h + '<h3>FICHA DE MATRÍCULA</h3><div class="c">' + e.code + ' · Ciclo ' + e.cycle + '</div><p>Estudiante: ' + who + '</p><p>DNI: ' + e.dni + '</p><p>Sede: ' + e.sede + ' · Turno: ' + e.turno + '</p><p>Grupo: ' + e.group + '</p><p>Estado: Matrícula ' + e.status.toLowerCase() + ' · ' + (S.hab(e) ? 'Habilitada' : 'No habilitada') + '</p><p style="margin-top:28px"><small>Emitido por Secretaría · ' + U.dt(S.now(), 'dmy') + '<br>Documento de demostración</small></p></div>';
    return '<div class="sheet">' + h + '<h3>CONSTANCIA DE MATRÍCULA</h3><div class="c">N.º ' + e.code + '-C · Ciclo ' + e.cycle + '</div><p style="line-height:1.8">La Academia Full Praxis E.I.R.L. deja constancia de que <b>' + who + '</b>, identificado(a) con DNI ' + e.dni + ', se encuentra matriculado(a) en el ciclo ' + e.cycle + ', sede ' + e.sede + ', turno ' + e.turno.toLowerCase() + ', grupo ' + e.group + ', y <b>habilitado(a) académicamente</b> por pago verificado (operación ' + e.pay.op + ').</p><p style="margin-top:28px"><small>Emitida el ' + U.dt(S.now(), 'dmy') + ' · Documento de demostración</small></p></div>';
  }
  function carne(e) {
    var U = SG.ui;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 215"><rect width="360" height="215" rx="12" fill="#fff" stroke="#e5e2d9"/><path d="M12 0h336a12 12 0 0112 12v46H0V12A12 12 0 0112 0z" fill="#1c1b18"/><rect y="58" width="360" height="3" fill="#dfae2c"/><image href="' + SG.LOGO + '" x="14" y="9" width="40" height="40"/>' +
      '<text x="62" y="28" fill="#faf9f5" font-family="Arial" font-weight="700" font-size="15">FULL PRAXIS</text><text x="62" y="42" fill="#d4d0c5" font-family="Arial" font-size="9">Academia preuniversitaria</text><text x="346" y="34" fill="#dfae2c" font-family="Arial" font-weight="700" font-size="12" text-anchor="end">' + e.cycle + '</text>' +
      '<text x="18" y="92" fill="#1c1b18" font-family="Arial" font-weight="700" font-size="16">' + U.esc(e.nombres + ' ' + e.apellidos) + '</text><text x="18" y="115" fill="#555" font-family="Arial" font-size="12">DNI ' + e.dni + '</text><text x="18" y="134" fill="#555" font-family="Arial" font-size="12">' + e.sede + ' · ' + e.group + ' · ' + e.turno + '</text><text x="18" y="154" fill="#8c6405" font-family="Arial" font-weight="700" font-size="12">' + e.code + '</text>' + U.qr(e.code + '|' + e.dni, { x: 255, y: 74, s: 90 }) +
      '<rect y="183" width="360" height="32" rx="0" fill="#f6f1e1"/><text x="180" y="203" fill="#6e5008" font-family="Arial" font-size="9.5" text-anchor="middle">USO EXCLUSIVO DE IDENTIFICACIÓN · QR ILUSTRATIVO</text></svg>';
  }
  function v(code) {
    var S = SG.store, U = SG.ui, e = S.byCode(code), u = S.user();
    if (!e) {
      var res = S.enr().slice(0, 8).map(function (x) { return '<tr class="cl"><td><b>' + U.esc(x.nombres + ' ' + x.apellidos) + '</b><small>DNI ' + x.dni + '</small></td><td>' + x.code + '</td><td>' + x.sede + ' · ' + x.group + '</td><td><a class="link" href="#/ficha/' + x.code + '">Abrir ficha →</a></td></tr>'; }).join('');
      return '<h1>Ficha y documentos</h1><p class="sub">Busca al estudiante para consultar su matrícula y emitir documentos.</p><div class="card"><input id="fq" type="search" placeholder="DNI, nombres o código" style="max-width:380px;margin-bottom:12px"><div class="tw"><table><tbody id="fr">' + res + '</tbody></table></div></div>';
    }
    var hab = S.hab(e), p = e.pay;
    var doc = (tab === 'constancia' && !hab) ? '<div class="note warn"><div><b>Constancia no disponible</b>Solo se emite con pago verificado. Estado actual: ' + p.st.toLowerCase() + '.</div></div>' : sheet(e, tab);
    return '<div class="crumb2"><a href="#/matriculas">Estudiantes</a> / ' + e.code + '</div><div class="head"><div><h1>Ficha de matrícula y documentos</h1><p class="sub">Consulta la matrícula y emite los documentos del estudiante.</p></div><a class="btn ghost" href="#/matriculas">← Volver al listado</a></div>' +
      '<div class="card row" style="margin-bottom:14px;flex-wrap:wrap"><div style="display:flex;gap:14px;align-items:center"><span class="av" style="width:50px;height:50px;border-radius:12px;font-size:17px">' + U.init(e.nombres + ' ' + e.apellidos.split(' ')[0]) + '</span><div><h3 style="font-size:20px;font-weight:500">' + U.esc(e.nombres + ' ' + e.apellidos) + '</h3><span class="mut">DNI ' + e.dni + ' · Matrícula ' + e.code + ' · Registrada el ' + U.dt(e.reg, 'dmy') + '</span></div></div><div style="display:flex;gap:6px;flex-wrap:wrap">' + U.pill('Matrícula ' + e.status.toLowerCase(), 'pri') + U.pill('Pago ' + p.st.toLowerCase(), p.st === 'Verificado' ? 'ok' : p.st === 'Pendiente' ? 'warn' : 'bad') + U.pill(hab ? 'Habilitada académicamente' : 'No habilitada', hab ? 'ok' : '') + '</div></div>' +
      '<div class="cols2"><div class="card"><h3>Datos académicos</h3><div class="form2" style="margin:14px 0 8px"><div><small class="mut">Ciclo académico</small><br><b>' + e.cycle + '</b></div><div><small class="mut">Sede / turno / grupo</small><br><b>' + e.sede + ' · ' + e.turno + ' · ' + e.group + '</b></div></div><small class="mut">Contacto: ' + U.esc(e.tel || '—') + ' · ' + U.esc(e.email || '—') + '</small></div>' +
      '<div class="card"><div class="row"><h3>Acreditación de pago</h3>' + U.payPill(p.st) + '</div><div class="row" style="margin:16px 0 6px"><b style="font-size:20px;font-weight:500">' + U.money(p.amount) + '</b><span>Operación ' + p.op + '</span></div><small class="mut">' + (p.st === 'Verificado' ? 'Verificado por ' + U.esc(p.by) + ' · ' + U.dt(p.at) + '. La verificación habilitó esta matrícula.' : p.st === 'Observado' ? 'Observado: ' + U.esc(p.obs) + '. No habilita hasta su subsanación.' : 'Pendiente de revisión de Tesorería. No habilita.') + '</small></div></div>' +
      '<div class="cols2"><div class="card"><div class="row"><div><h3>Ficha y constancia</h3><p class="sub" style="margin:0 0 12px">Vista previa del documento</p></div>' + U.pill(tab === 'ficha' || hab ? 'Lista para emitir' : 'No disponible', tab === 'ficha' || hab ? 'ok' : 'warn') + '</div><div class="tabs" id="tb"><button data-t="ficha" class="' + (tab === 'ficha' ? 'on' : '') + '">Ficha de matrícula</button><button data-t="constancia" class="' + (tab === 'constancia' ? 'on' : '') + '">Constancia</button></div>' + doc +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px"><button class="btn ghost" id="pf">🖨 Imprimir ficha</button><button class="btn ghost" id="df">⬇ Descargar ficha</button><button class="btn ghost" id="pc" ' + (hab ? '' : 'disabled title="Requiere pago verificado"') + '>📄 Constancia PDF</button></div></div>' +
      '<div><div class="card"><h3>Carné del estudiante</h3><p class="sub">Identificación institucional con QR</p><div class="carne">' + carne(e) + '</div><div style="display:flex;gap:8px;margin-top:12px"><button class="btn ghost" id="pk">🖨 Imprimir carné</button><button class="btn ghost" id="dk">⬇ Descargar</button></div></div><div class="note"><div><b>El QR solo identifica al estudiante</b>No registra asistencia ni habilita otras operaciones. La habilitación académica depende del pago verificado.</div></div></div></div>';
  }
  v.mount = function (root, code, re) {
    var S = SG.store, U = SG.ui, e = S.byCode(code), $ = function (i) { return root.querySelector('#' + i); };
    if (!e) { var q = $('fq'); q.oninput = function () { var t = q.value.toLowerCase(); $('fr').innerHTML = S.enr().filter(function (x) { return (x.dni + x.nombres + x.apellidos + x.code).toLowerCase().indexOf(t) > -1; }).slice(0, 8).map(function (x) { return '<tr><td><b>' + U.esc(x.nombres + ' ' + x.apellidos) + '</b><small>DNI ' + x.dni + '</small></td><td>' + x.code + '</td><td>' + x.sede + ' · ' + x.group + '</td><td><a class="link" href="#/ficha/' + x.code + '">Abrir ficha →</a></td></tr>'; }).join('') || '<tr><td>Sin resultados.</td></tr>'; }; return; }
    $('tb').onclick = function (ev) { var b = ev.target.closest('[data-t]'); if (b) { tab = b.dataset.t; re(); } };
    var css = '<style>body{font-family:Arial,sans-serif;padding:30px}.sheet{border:1px solid #ccc;padding:26px;max-width:640px;margin:auto}.sh-h{display:flex;gap:10px;align-items:center}.sh-h img{border-radius:8px}hr{border:0;border-top:3px solid #dfae2c}h3,.c{text-align:center}small,.c{color:#666}</style>';
    $('pf').onclick = function () { U.print(sheet(e, 'ficha')); };
    $('df').onclick = function () { U.dl('ficha_' + e.code + '.html', '<!doctype html><meta charset="utf-8"><title>Ficha ' + e.code + '</title>' + css + sheet(e, 'ficha'), 'text/html;charset=utf-8'); U.toast('Se descargó la ficha'); };
    $('pc').onclick = function () { U.print(sheet(e, 'constancia')); U.toast('Elige “Guardar como PDF” en el cuadro de impresión'); };
    $('pk').onclick = function () { U.print('<div style="max-width:420px">' + carne(e) + '</div>'); };
    $('dk').onclick = function () { U.dl('carne_' + e.code + '.svg', carne(e), 'image/svg+xml'); U.toast('Se descargó el carné'); };
  };
  return v;
})();
