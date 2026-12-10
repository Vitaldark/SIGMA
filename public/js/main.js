import { store } from './core/store.js';
import { ui } from './core/ui.js';
import { live } from './core/live.js';
import { isRouteAllowed, parseHash } from './core/router.js';
import { showLogin } from './components/login.js';
import { renderShellMeta, initShellEvents, openChangePasswordModal } from './components/shell.js';
import { renderOverview, mountOverview } from './views/overview.js';
import { renderStudents, mountStudents, renderNewEnrollment, mountNewEnrollment } from './views/students.js';
import { renderEnrollmentDoc, mountEnrollmentDoc } from './views/enrollment-doc.js';
import { renderPayments, mountPayments } from './views/payments.js';
import { renderGroups, mountGroups } from './views/groups.js';
import { renderPadron, mountPadron, renderReports, mountReports } from './views/reports.js';
import { renderAdmin, mountAdmin } from './views/admin.js';

const VIEWS = {
  resumen: { render: renderOverview, mount: mountOverview },
  matriculas: { render: renderStudents, mount: mountStudents },
  nueva: { render: renderNewEnrollment, mount: mountNewEnrollment },
  ficha: { render: renderEnrollmentDoc, mount: mountEnrollmentDoc },
  pagos: { render: renderPayments, mount: mountPayments },
  grupos: { render: renderGroups, mount: mountGroups },
  padron: { render: renderPadron, mount: mountPadron },
  reportes: { render: renderReports, mount: mountReports },
  seguridad: { render: renderAdmin, mount: mountAdmin },
};

const $ = (id) => document.getElementById(id);
let promptedPassChange = false;

function render(preserveScroll = false) {
  const user = store.user();
  const scrollY = window.scrollY;
  const activeEl = document.activeElement;
  const focusId = activeEl && activeEl.id;
  const selStart = activeEl && activeEl.selectionStart;

  if (!user) {
    $('app').hidden = true;
    showLogin(() => render());
    return;
  }

  $('login').hidden = true;
  $('app').hidden = false;

  let { route, arg } = parseHash();
  if (!VIEWS[route] || !isRouteAllowed(route, user)) {
    route = 'resumen';
    if (location.hash !== '#/resumen') {
      history.replaceState(null, '', '#/resumen');
    }
  }

  const viewDef = VIEWS[route];
  const root = $('view');
  root.innerHTML = viewDef.render(arg);
  if (viewDef.mount) {
    viewDef.mount(root, arg, render);
  }

  renderShellMeta(route, user);

  if (preserveScroll === true) {
    window.scrollTo(0, scrollY);
    const f = focusId && document.getElementById(focusId);
    if (f && f.focus) {
      f.focus();
      try { f.setSelectionRange(selStart, selStart); } catch {}
    }
  } else {
    window.scrollTo(0, 0);
  }

  if (user.mustChangePass && !promptedPassChange) {
    promptedPassChange = true;
    ui.toast('Por seguridad, actualiza tu contraseña temporal.');
    openChangePasswordModal();
  }
}

initShellEvents(render);
window.addEventListener('hashchange', () => render());
window.addEventListener('sigma:rerender', () => {
  if (store.user()) render(true);
});
window.addEventListener('sigma:logout', () => {
  live.stop();
  store.clearSession();
  ui.toast('Tu sesión expiró. Inicia sesión de nuevo.');
  render();
});

store.boot().then((res) => {
  if (res && res.state) {
    live.start();
  }
  render();
});
