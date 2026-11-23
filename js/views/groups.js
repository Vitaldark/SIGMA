/* Grupos y vacantes */
SG.views.grupos = (function () {
  var f = { sede: 'Ambas sedes', turno: 'Todos los turnos' };
  function v() {
    var S = SG.store, U = SG.ui, st = S.get(), adm = S.user().perfil === 'Administrador';
    var G = st.groups.filter(function (g) { return (f.sede === 'Ambas sedes' || g.sede === f.sede) && (f.turno === 'Todos los turnos' || g.turno === f.turno); });
    var cap = G.reduce(function (a, g) { return a + g.cap; }, 0), oc = G.reduce(function (a, g) { return a + S.occ(g.id); }, 0);
    var rows = G.map(function (g) {
      var o = S.occ(g.id), vac = g.cap - o, full = vac <= 0;
      return '<tr><td><b>' + g.id + '</b></td><td>' + g.sede + '</td><td>' + g.turno + '</td><td>' + g.cap + '</td><td><div style="display:flex;gap:8px;align-items:center;min-width:150px"><div class="bar" style="flex:1"><i class="' + (full ? 'g' : '') + '" style="width:' + (g.cap ? o / g.cap * 100 : 0) + '%"></i></div><small class="mut">' + o + '/' + g.cap + '</small></div></td><td><b class="' + (full ? '' : 't-ok') + '">' + vac + '</b></td><td>' + (full ? U.pill('Lleno · No seleccionable') : U.pill('Disponible', 'ok')) + '</td>' + (adm ? '<td><button class="link" data-cap="' + g.id + '">Editar capacidad</button></td>' : '') + '</tr>';
    }).join('') || '<tr><td colspan="8">No hay grupos con estos filtros.</td></tr>';
    var cat = adm ? '<div class="cols" style="grid-template-columns:1.2fr 1fr"><div class="card"><h3>Configuración de catálogos</h3><p class="sub">Acceso exclusivo del Administrador</p>' +
      [['ciclos', 'Ciclos académicos', st.catalog.ciclos.join(' · ') + ' · Abierto'], ['sedes', 'Sedes oficiales', st.catalog.sedes.join(' y ')], ['turnos', 'Turnos', st.catalog.turnos.join(' · ')]].map(function (c) { return '<div class="row" style="padding:8px 0"><div><b>' + c[1] + '</b><small class="mut" style="display:block">' + c[2] + '</small></div><button class="btn ghost sm" data-cat="' + c[0] + '">⚙ Configurar</button></div>'; }).join('') + '</div>' +
      '<div><div class="note warn"><div><b>La capacidad nunca se excede</b>Los grupos llenos no pueden seleccionarse en una nueva matrícula. No se reduce la capacidad por debajo de los estudiantes ya inscritos.</div></div><div class="note"><div><b>Visibilidad entre sedes</b>Secretaría consulta las vacantes de Juliaca y Azángaro; solo el Administrador configura los catálogos y la capacidad.</div></div></div></div>' : '<div class="note"><div><b>Visibilidad entre sedes</b>Consultas las vacantes de ambas sedes. Solo el Administrador configura catálogos y capacidad.</div></div>';
    return '<div class="head"><div><h1>Grupos y vacantes</h1><p class="sub">' + (adm ? 'Administra la oferta académica y consulta la capacidad de ambas sedes.' : 'Consulta la capacidad y las vacantes disponibles de ambas sedes.') + '</p></div>' + (adm ? '<button class="btn" id="nw">＋ Crear grupo</button>' : '') + '</div>' +
      '<div class="g3"><div class="card kpi"><small>Grupos del ciclo</small><b>' + G.length + '</b><span>' + st.catalog.sedes.map(function (s) { return G.filter(function (g) { return g.sede === s; }).length + ' en ' + s; }).join(' · ') + '</span></div><div class="card kpi"><small>Capacidad total</small><b>' + cap + '</b><span>' + st.catalog.sedes.map(function (s) { return G.filter(function (g) { return g.sede === s; }).reduce(function (a, g) { return a + g.cap; }, 0) + ' ' + s; }).join(' · ') + '</span></div><div class="card kpi"><small>Vacantes disponibles</small><b>' + (cap - oc) + '</b><span>' + U.pct(cap ? oc / cap * 100 : 0) + ' de ocupación</span></div></div>' +
      '<div class="filters">' + U.fld('Ciclo académico', '<select>' + U.opts(st.catalog.ciclos) + '</select>') + U.fld('Sede', '<select id="sd">' + U.opts(['Ambas sedes'].concat(st.catalog.sedes), f.sede) + '</select>') + U.fld('Turno', '<select id="tn">' + U.opts(['Todos los turnos'].concat(st.catalog.turnos), f.turno) + '</select>') + '</div>' +
      '<div class="card" style="margin-bottom:16px"><div class="row"><div><h3>Oferta académica · 2026-II</h3><p class="sub" style="margin-bottom:0">La asignación de estudiantes corresponde a Secretaría.</p></div>' + U.pill('Ciclo abierto', 'ok') + '</div><div class="tw" style="margin-top:12px"><table><thead><tr><th>Grupo</th><th>Sede</th><th>Turno</th><th>Capacidad</th><th>Ocupación</th><th>Vacantes</th><th>Disponibilidad</th>' + (adm ? '<th></th>' : '') + '</tr></thead><tbody>' + rows + '</tbody></table></div></div>' + cat;
  }
  v.mount = function (root, a, re) {
    var S = SG.store, U = SG.ui, st = S.get();
    root.querySelector('#sd').onchange = function (e) { f.sede = e.target.value; re(); }; root.querySelector('#tn').onchange = function (e) { f.turno = e.target.value; re(); };
    var nw = root.querySelector('#nw');
    if (nw) nw.onclick = function () {
      var m = U.modal('<h2>Crear grupo</h2><p class="sub">El código se genera por sede y turno.</p><div class="field"><label>Sede</label><select id="s">' + U.opts(st.catalog.sedes) + '</select></div><div class="field"><label>Turno</label><select id="t">' + U.opts(st.catalog.turnos) + '</select></div><div class="field"><label>Capacidad</label><input id="c" type="number" min="1" max="200" value="40"><div class="err" id="e" style="color:var(--ba);font-size:12px"></div></div><div class="actions"><button class="btn ghost" id="x">Cancelar</button><button class="btn" id="ok">Crear grupo</button></div>');
      m.querySelector('#x').onclick = U.close;
      m.querySelector('#ok').onclick = function () {
        var s = m.querySelector('#s').value, t = m.querySelector('#t').value, c = +m.querySelector('#c').value;
        if (!(c >= 1 && c <= 200)) return m.querySelector('#e').textContent = 'La capacidad debe estar entre 1 y 200.';
        var pre = s[0] + '-' + t[0], n = st.groups.filter(function (g) { return g.id.indexOf(pre) === 0; }).length + 1, id = pre + String(n).padStart(2, '0');
        st.groups.push({ id: id, sede: s, turno: t, cap: c }); S.save(); U.close(); U.toast('Grupo ' + id + ' creado'); re();
      };
    };
    root.onclick = function (e) {
      var b = e.target.closest('[data-cap]'), c = e.target.closest('[data-cat]');
      if (b) {
        var g = st.groups.filter(function (x) { return x.id === b.dataset.cap; })[0], o = S.occ(g.id);
        var m = U.modal('<h2>Capacidad de ' + g.id + '</h2><p class="sub">' + o + ' estudiantes inscritos. No puedes reducirla por debajo de ese número.</p><input id="c" type="number" min="' + o + '" max="200" value="' + g.cap + '"><div id="e" style="color:var(--ba);font-size:12px;margin-top:4px"></div><div class="actions"><button class="btn ghost" id="x">Cancelar</button><button class="btn" id="ok">Guardar</button></div>');
        m.querySelector('#x').onclick = U.close;
        m.querySelector('#ok').onclick = function () { var n = +m.querySelector('#c').value; if (!(n >= o && n <= 200)) return m.querySelector('#e').textContent = 'Ingresa un valor entre ' + o + ' y 200.'; g.cap = n; S.save(); U.close(); U.toast('Capacidad actualizada'); re(); };
      } else if (c) {
        var k = c.dataset.cat, items = st.catalog[k];
        var m2 = U.modal('<h2>Configurar ' + k + '</h2><p class="sub">Agrega un valor al catálogo. Los valores en uso no se pueden eliminar.</p><div id="li">' + items.map(function (x) { return '<div class="row" style="padding:6px 0"><span>' + x + '</span><button class="link" data-rm="' + x + '">Quitar</button></div>'; }).join('') + '</div><div style="display:flex;gap:8px;margin-top:10px"><input id="nv" placeholder="Nuevo valor"><button class="btn" id="ad">Agregar</button></div><div id="e" style="color:var(--ba);font-size:12px;margin-top:4px"></div><div class="actions"><button class="btn ghost" id="x">Cerrar</button></div>');
        m2.querySelector('#x').onclick = function () { U.close(); re(); };
        m2.querySelector('#ad').onclick = function () { var v = m2.querySelector('#nv').value.trim(); if (!v) return; if (items.indexOf(v) > -1) return m2.querySelector('#e').textContent = 'Ya existe.'; items.push(v); S.save(); U.toast('Catálogo actualizado'); c.click(); };
        m2.querySelector('#li').onclick = function (ev) {
          var r = ev.target.closest('[data-rm]'); if (!r) return; var val = r.dataset.rm, used = k === 'sedes' ? st.groups.some(function (g) { return g.sede === val; }) : k === 'turnos' ? st.groups.some(function (g) { return g.turno === val; }) : S.all().some(function (e) { return e.cycle === val; });
          if (used) return m2.querySelector('#e').textContent = '“' + val + '” está en uso y no se puede quitar.'; if (items.length <= 1) return m2.querySelector('#e').textContent = 'Debe quedar al menos un valor.'; items.splice(items.indexOf(val), 1); S.save(); c.click();
        };
      }
    };
  };
  return v;
})();
