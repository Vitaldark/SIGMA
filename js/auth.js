/* Pantalla de acceso institucional */
SG.auth = {
  show: function (onOk) {
    var S = SG.store, U = SG.ui, el = document.getElementById('login'), rem = ''; try { rem = localStorage.getItem('sigma-remember') || ''; } catch (e) {}
    var demo = { 'Secretaría': 'elena.huanca', 'Tesorería': 'rosa.apaza', 'Dirección': 'jorge.condori', 'Administrador': 'diego.flores' };
    el.hidden = false;
    el.innerHTML = '<div class="lf"><div class="brand"><img class="lg" src="assets/logo.png" alt="Full Praxis"><div><b style="font-size:22px">SIGMA–FP</b><small>FULL PRAXIS · ACADEMIA PREUNIVERSITARIA</small></div></div>' +
      '<small style="margin-top:auto">GESTIÓN INSTITUCIONAL · 2026-II</small><h1>Dos sedes.<br>Una gestión integrada.</h1><p style="color:#d4d0c5;margin:0">Sistema Integrado de Gestión de Matrícula y Acreditación de Pagos.</p>' +
      '<div class="pn"><div class="row"><span>Juliaca</span><span>⇆</span><span>Azángaro</span></div><hr style="border:0;border-top:1px solid rgba(255,255,255,.14);margin:14px 0 0">' +
      '<div class="it"><i>◉</i><div><b>Un estudiante, un DNI</b><small>Identidad única entre ambas sedes.</small></div></div><div class="it"><i>▦</i><div><b>Vacantes bajo control</b><small>Asignación dentro de la capacidad del grupo.</small></div></div><div class="it"><i>✓</i><div><b>Pagos y habilitación</b><small>Verificación de tesorería antes de habilitar.</small></div></div></div>' +
      '<div><b>Sedes Juliaca y Azángaro</b><small>Acceso exclusivo para personal autorizado.</small></div></div>' +
      '<div class="lr"><div class="eyebrow">🔒 ACCESO INSTITUCIONAL</div><h1 style="font-weight:400;margin:10px 0 4px">Bienvenido a SIGMA–FP</h1><p class="sub">Ingresa con las credenciales asignadas por la administración.</p>' +
      '<form id="lf" novalidate><div class="field"><label for="lu"><b style="font-weight:500">Usuario institucional</b></label><input id="lu" type="email" autocomplete="username" value="' + U.esc(rem || 'elena.huanca@fullpraxis.edu.pe') + '"></div>' +
      '<div class="field" style="margin-top:14px"><label for="lp"><b style="font-weight:500">Contraseña</b></label><div class="pw"><input id="lp" type="password" autocomplete="current-password" value="Sigma2026"><button type="button" id="eye">Ver</button></div></div>' +
      '<div class="note bad" id="lerr" hidden style="margin-top:12px"></div>' +
      '<div class="row" style="margin:14px 0"><label style="display:flex;gap:8px;align-items:center;color:var(--mut)"><input id="lr" type="checkbox" style="width:auto" ' + (rem ? 'checked' : '') + '> Recordar usuario</label><button type="button" class="link" id="forgot">¿Olvidaste tu contraseña?</button></div>' +
      '<button class="btn" style="width:100%;padding:12px" type="submit">Iniciar sesión →</button></form>' +
      '<div class="note" style="background:var(--bg);color:var(--mut)">🛡 Tu perfil y tus permisos se asignan de forma institucional. No se seleccionan al iniciar sesión.</div>' +
      '<p class="mut" style="font-size:11px;letter-spacing:.05em;margin:18px 0 4px">PERFILES DEL SISTEMA (DEMO: toca uno para cargar su usuario)</p><div class="chips">' +
      Object.keys(demo).map(function (k) { return '<button type="button" data-u="' + demo[k] + '">' + k + '</button>'; }).join(' · ') + '</div>' +
      '<p class="mut" style="font-size:12px;margin-top:16px">¿Necesitas acceso? Contacta al administrador de tu sede.<br>Entorno de demostración · Sin operaciones reales · Contraseña demo: Sigma2026</p></div>';
    var $ = function (i) { return el.querySelector('#' + i); };
    $('eye').onclick = function () { var t = $('lp').type === 'password'; $('lp').type = t ? 'text' : 'password'; this.textContent = t ? 'Ocultar' : 'Ver'; };
    $('forgot').onclick = function () { U.modal('<h2>Recuperar contraseña</h2><p class="sub">Las credenciales las gestiona el Administrador de tu sede. Solicita el restablecimiento a través del canal institucional.</p><div class="actions"><button class="btn" id="mx">Entendido</button></div>').querySelector('#mx').onclick = U.close; };
    el.querySelector('.chips').onclick = function (e) { var b = e.target.closest('[data-u]'); if (b) { $('lu').value = b.dataset.u + '@fullpraxis.edu.pe'; $('lp').value = 'Sigma2026'; } };
    $('lf').onsubmit = function (e) {
      e.preventDefault(); var er = $('lerr'), btn = el.querySelector('button[type=submit]'); btn.disabled = true; btn.textContent = 'Ingresando…';
      S.login($('lu').value, $('lp').value, function (r) {
        btn.disabled = false; btn.textContent = 'Iniciar sesión →';
        if (r.err) { er.textContent = r.err; er.hidden = false; return; }
        try { $('lr').checked ? localStorage.setItem('sigma-remember', $('lu').value) : localStorage.removeItem('sigma-remember'); } catch (x) {}
        el.hidden = true; location.hash = '#/resumen'; onOk();
      });
    };
  }
};
