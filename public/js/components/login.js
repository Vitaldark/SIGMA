import { store } from '../core/store.js';
import { live } from '../core/live.js';
import { ui } from '../core/ui.js';

/**
 * Pantalla de acceso institucional.
 */
export function showLogin(onSuccess) {
  const el = document.getElementById('login');
  let remembered = '';
  try {
    remembered = localStorage.getItem('sigma-remember') || '';
  } catch {}

  const demoAccounts = {
    'Secretaría': 'elena.huanca',
    'Tesorería': 'rosa.apaza',
    'Dirección': 'jorge.condori',
    'Administrador': 'diego.flores',
  };
  const showDemo = store.isDemoLogin();

  el.hidden = false;
  el.innerHTML = `
    <div class="lf">
      <div class="brand">
        <img class="lg" src="assets/logo.png" alt="Full Praxis">
        <div><b style="font-size:22px">SIGMA–FP</b><small>FULL PRAXIS · ACADEMIA PREUNIVERSITARIA</small></div>
      </div>
      <small style="margin-top:auto">GESTIÓN INSTITUCIONAL · MULTISEDE</small>
      <h1>Dos sedes.<br>Una gestión integrada.</h1>
      <p style="color:#d4d0c5;margin:0">Sistema Integrado de Gestión de Matrícula y Acreditación de Pagos.</p>
      <div class="pn">
        <div class="row"><span>Juliaca</span><span>⇆</span><span>Azángaro</span></div>
        <hr style="border:0;border-top:1px solid rgba(255,255,255,.14);margin:14px 0 0">
        <div class="it"><i>◉</i><div><b>Un estudiante, un DNI</b><small>Identidad única entre ambas sedes.</small></div></div>
        <div class="it"><i>▦</i><div><b>Vacantes bajo control</b><small>Asignación transaccional dentro de la capacidad del grupo.</small></div></div>
        <div class="it"><i>✓</i><div><b>Pagos y habilitación</b><small>Verificación de tesorería antes de habilitar.</small></div></div>
      </div>
      <div><b>Sedes Juliaca y Azángaro</b><small>Acceso exclusivo para personal autorizado.</small></div>
    </div>
    <div class="lr">
      <div class="eyebrow">🔒 ACCESO INSTITUCIONAL</div>
      <h1 style="font-weight:400;margin:10px 0 4px">Bienvenido a SIGMA–FP</h1>
      <p class="sub">Ingresa con las credenciales asignadas por la administración.</p>
      <form id="lf" novalidate>
        <div class="field">
          <label for="lu"><b style="font-weight:500">Usuario institucional</b></label>
          <input id="lu" type="email" autocomplete="username" value="${ui.esc(remembered || (showDemo ? 'elena.huanca@fullpraxis.edu.pe' : ''))}" placeholder="usuario@fullpraxis.edu.pe">
        </div>
        <div class="field" style="margin-top:14px">
          <label for="lp"><b style="font-weight:500">Contraseña</b></label>
          <div class="pw">
            <input id="lp" type="password" autocomplete="current-password" value="${showDemo ? 'Sigma2026' : ''}">
            <button type="button" id="eye">Ver</button>
          </div>
        </div>
        <div class="note bad" id="lerr" hidden style="margin-top:12px"></div>
        <div class="row" style="margin:14px 0">
          <label style="display:flex;gap:8px;align-items:center;color:var(--mut)">
            <input id="lr" type="checkbox" style="width:auto" ${remembered ? 'checked' : ''}> Recordar usuario
          </label>
          <button type="button" class="link" id="forgot">¿Olvidaste tu contraseña?</button>
        </div>
        <button class="btn" style="width:100%;padding:12px" type="submit">Iniciar sesión →</button>
      </form>
      <div class="note" style="background:var(--bg);color:var(--mut)">🛡 Tu perfil y tus permisos se asignan de forma institucional y se validan en el servidor.</div>
      ${showDemo ? `
        <p class="mut" style="font-size:11px;letter-spacing:.05em;margin:18px 0 4px">PERFILES DEL SISTEMA (DEMO: toca uno para cargar su usuario)</p>
        <div class="chips">${Object.keys(demoAccounts).map((k) => `<button type="button" data-u="${demoAccounts[k]}">${k}</button>`).join(' · ')}</div>
        <p class="mut" style="font-size:12px;margin-top:16px">Entorno de demostración · Contraseña demo: Sigma2026</p>
      ` : '<p class="mut" style="font-size:12px;margin-top:16px">¿Necesitas acceso? Contacta al administrador de tu sede.</p>'}
    </div>`;

  const $ = (id) => el.querySelector('#' + id);
  $('eye').onclick = function () {
    const isPw = $('lp').type === 'password';
    $('lp').type = isPw ? 'text' : 'password';
    this.textContent = isPw ? 'Ocultar' : 'Ver';
  };
  $('forgot').onclick = () => {
    ui.modal(
      '<h2>Recuperar contraseña</h2><p class="sub">Las credenciales las gestiona el Administrador de tu sede. Solicita el restablecimiento a través del canal institucional.</p><div class="actions"><button class="btn" id="mx">Entendido</button></div>'
    ).querySelector('#mx').onclick = ui.close;
  };
  const chips = el.querySelector('.chips');
  if (chips) {
    chips.onclick = (e) => {
      const b = e.target.closest('[data-u]');
      if (b) {
        $('lu').value = b.dataset.u + '@fullpraxis.edu.pe';
        $('lp').value = 'Sigma2026';
      }
    };
  }
  $('lf').onsubmit = async (e) => {
    e.preventDefault();
    const er = $('lerr');
    const btn = el.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Ingresando…';
    const res = await store.login($('lu').value, $('lp').value);
    btn.disabled = false;
    btn.textContent = 'Iniciar sesión →';
    if (res.err) {
      er.textContent = res.err;
      er.hidden = false;
      return;
    }
    try {
      if ($('lr').checked) localStorage.setItem('sigma-remember', $('lu').value);
      else localStorage.removeItem('sigma-remember');
    } catch {}
    el.hidden = true;
    live.start();
    location.hash = '#/resumen';
    onSuccess();
  };
}
