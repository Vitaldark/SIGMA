import { store } from './store.js';
import { ui } from './ui.js';

/**
 * Canal en tiempo real via Server-Sent Events (SSE) con respaldo por sondeo.
 */
let es = null;
let poll = null;
let tick = null;
let rt = null;
let pend = false;

function setStatus(kind) {
  const t = document.getElementById('live');
  const i = document.querySelector('.st i');
  if (!t || !i) return;
  const map = {
    on: ['En vivo · tiempo real', ''],
    conn: ['Conectando…', 'off'],
    retry: ['Reconectando…', 'bad'],
  }[kind];
  t.textContent = map[0];
  i.className = map[1];
}

function isBusy() {
  const m = document.getElementById('modal');
  const a = document.activeElement;
  const tg = a ? a.tagName : '';
  return (m && !m.hidden) || tg === 'TEXTAREA' || location.hash.startsWith('#/nueva');
}

async function pull() {
  const { res, news } = await store.refresh();
  if (!res.state) return;
  const me = store.user();
  const mine = me ? me.name : '';
  news
    .filter((l) => l.resp !== mine)
    .slice(0, 3)
    .forEach((l) => ui.toast('🔔 ' + l.mov + ' · ' + l.who + ' (' + l.sede + ')'));
  window.dispatchEvent(new Event('sigma:rerender'));
}

function onVersion(v) {
  const st = store.get();
  if (!st || v === st.version) return;
  if (isBusy()) pend = true;
  else pull();
}

function startPolling() {
  if (poll) return;
  setStatus('on');
  poll = setInterval(async () => {
    const v = await store.fetchVersion();
    if (v) {
      setStatus('on');
      onVersion(v);
    } else {
      setStatus('retry');
    }
  }, 4500);
}

export const live = {
  start() {
    live.stop();
    setStatus('conn');
    if (window.EventSource) {
      es = new EventSource('stream.php');
      es.onopen = () => {
        clearTimeout(rt);
        setStatus('on');
      };
      es.addEventListener('v', (e) => {
        clearTimeout(rt);
        setStatus('on');
        onVersion(+e.data);
      });
      es.onerror = () => {
        clearTimeout(rt);
        rt = setTimeout(() => setStatus('retry'), 4000);
        if (es && es.readyState === 2) {
          es.close();
          es = null;
          startPolling();
        }
      };
    } else {
      startPolling();
    }
    tick = setInterval(() => {
      if (pend && !isBusy()) {
        pend = false;
        pull();
      }
    }, 1000);
  },

  stop() {
    if (es) es.close();
    es = null;
    clearInterval(poll);
    poll = null;
    clearInterval(tick);
    tick = null;
    clearTimeout(rt);
    pend = false;
  },
};
