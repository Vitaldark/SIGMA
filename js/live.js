/* Actualización en tiempo real: Server-Sent Events con respaldo por sondeo.
   Cuando otro usuario (u otra sede) cambia algo, el servidor avisa y la pantalla se refresca sola. */
SG.live = (function () {
  var es = null, poll = null, tick = null, rt = null, pend = false, L = {};
  function set(k) {
    var t = document.getElementById('live'), i = document.querySelector('.st i'); if (!t) return;
    var m = { on: ['En vivo · tiempo real', ''], conn: ['Conectando…', 'off'], retry: ['Reconectando…', 'bad'] }[k];
    t.textContent = m[0]; i.className = m[1];
  }
  function busy() {
    var m = document.getElementById('modal'), a = document.activeElement, tg = a ? a.tagName : '';
    return (m && !m.hidden) || tg === 'TEXTAREA' || location.hash.indexOf('#/nueva') === 0;
  }
  function pull() {
    SG.store.refresh(function (j, news) {
      if (!j.state) return;
      var me = SG.store.user(), mine = me ? me.name : '';
      news.filter(function (l) { return l.resp !== mine; }).slice(0, 3).forEach(function (l) { SG.ui.toast('🔔 ' + l.mov + ' · ' + l.who + ' (' + l.sede + ')'); });
      window.dispatchEvent(new Event('sigma:rerender'));
    });
  }
  function onVer(n) { var st = SG.store.get(); if (!st || n === st.version) return; if (busy()) pend = true; else pull(); }
  L.start = function () {
    L.stop(); set('conn');
    if (window.EventSource) {
      es = new EventSource('api/stream.php');
      es.onopen = function () { clearTimeout(rt); set('on'); };
      es.addEventListener('v', function (e) { clearTimeout(rt); set('on'); onVer(+e.data); });
      es.onerror = function () { clearTimeout(rt); rt = setTimeout(function () { set('retry'); }, 4000); if (es && es.readyState === 2) { es.close(); es = null; startPoll(); } };
    } else startPoll();
    tick = setInterval(function () { if (pend && !busy()) { pend = false; pull(); } }, 1000);
  };
  function startPoll() { if (poll) return; set('on'); poll = setInterval(function () { SG.store.ver(function (v) { if (v) { set('on'); onVer(v); } else set('retry'); }); }, 4000); }
  L.stop = function () { if (es) es.close(); es = null; clearInterval(poll); poll = null; clearInterval(tick); tick = null; clearTimeout(rt); pend = false; };
  return L;
})();
