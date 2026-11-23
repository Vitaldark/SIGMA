/* Utilidades de interfaz */
SG.ui = (function () {
  var M = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'], p2 = function (n) { return String(n).padStart(2, '0'); };
  var IC = { grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>', users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.5a3.5 3.5 0 010 7M18 14c2.2.6 3.5 2.5 3.5 6"/>', table: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 12h18M12 3v18"/>', file: '<path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>', list: '<path d="M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17M11 6h9M11 12h9M11 18h9"/>', wallet: '<path d="M3 7a2 2 0 012-2h13v4M3 7v11a2 2 0 002 2h15V9H5a2 2 0 01-2-2z"/><circle cx="16" cy="14.5" r="1"/>', shield: '<path d="M12 3l8 3v6c0 4.5-3.3 8-8 9-4.7-1-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>', chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>' };
  var U = {
    esc: function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); },
    ic: function (n) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + IC[n] + '</svg>'; },
    money: function (n) { return 'S/ ' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); },
    pct: function (n) { return (Math.round(n * 10) / 10).toString().replace('.', ',') + ' %'; },
    init: function (n) { return n.split(' ').filter(Boolean).map(function (w) { return w[0]; }).slice(0, 2).join('').toUpperCase(); },
    dt: function (iso, f) { if (!iso) return '—'; var d = new Date(iso); return f === 'hm' ? p2(d.getHours()) + ':' + p2(d.getMinutes()) : f === 'dm' ? d.getDate() + ' ' + M[d.getMonth()] + ', ' + p2(d.getHours()) + ':' + p2(d.getMinutes()) : f === 'dmy' ? p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear() : p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear() + ', ' + p2(d.getHours()) + ':' + p2(d.getMinutes()); },
    pill: function (t, tone) { return '<span class="pill ' + (tone || '') + '">• ' + t + '</span>'; },
    payPill: function (st) { return U.pill(st, st === 'Verificado' ? 'ok' : st === 'Pendiente' ? 'warn' : 'bad'); },
    habPill: function (e) { return SG.store.hab(e) ? U.pill('Habilitada', 'ok') : U.pill('No habilitado'); },
    opts: function (arr, sel) { return arr.map(function (x) { return '<option ' + (x === sel ? 'selected' : '') + '>' + U.esc(x) + '</option>'; }).join(''); },
    fld: function (label, html) { return '<div class="fld"><label>' + label + '</label>' + html + '</div>'; },
    pager: function (total, per, page, noun) {
      var pages = Math.max(1, Math.ceil(total / per)), from = total ? (page - 1) * per + 1 : 0, to = Math.min(total, page * per), b = [];
      for (var i = 1; i <= pages; i++) if (i === 1 || i === pages || Math.abs(i - page) <= 1) b.push(i); else if (b[b.length - 1] !== '…') b.push('…');
      return '<div class="pager"><span>Mostrando ' + from + '–' + to + ' de ' + total + ' ' + noun + '</span><div><button data-pg="' + (page - 1) + '" ' + (page <= 1 ? 'disabled' : '') + '>Anterior</button>' +
        b.map(function (x) { return x === '…' ? '<span>…</span>' : '<button data-pg="' + x + '" class="' + (x === page ? 'on' : '') + '">' + x + '</button>'; }).join('') + '<button data-pg="' + (page + 1) + '" ' + (page >= pages ? 'disabled' : '') + '>Siguiente</button></div></div>';
    },
    bindPager: function (root, st, cb) { root.onclick = function (e) { var b = e.target.closest('[data-pg]'); if (b && !b.disabled) { st.page = +b.dataset.pg; cb(); } }; },
    toast: function (m) { var t = document.createElement('div'); t.className = 'toast'; t.textContent = m; document.getElementById('toasts').appendChild(t); setTimeout(function () { t.remove(); }, 3400); },
    modal: function (html) { var m = document.getElementById('modal'); m.innerHTML = '<div class="modal" role="dialog" aria-modal="true">' + html + '</div>'; m.hidden = false; m.onclick = function (e) { if (e.target === m) U.close(); }; return m; },
    close: function () { document.getElementById('modal').hidden = true; },
    dl: function (name, text, mime) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime || 'text/plain;charset=utf-8' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 800); },
    csv: function (name, head, rows) {
      var q = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
      U.dl(name, '\ufeff' + [head].concat(rows).map(function (r) { return r.map(q).join(','); }).join('\r\n'), 'text/csv;charset=utf-8'); U.toast('Se descargó ' + name);
    },
    print: function (html) {
      var a = document.getElementById('printarea'); a.innerHTML = html; document.body.classList.add('printing');
      var done = function () { document.body.classList.remove('printing'); a.innerHTML = ''; window.removeEventListener('afterprint', done); };
      window.addEventListener('afterprint', done); setTimeout(function () { window.print(); }, 50);
    },
    qr: function (text, size) { /* QR ilustrativo determinista */
      var n = 25, h = 2166136261; for (var i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
      var r = '', f = function (x, y) { return (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9); }, ring = function (x, y) { var ox = x % (n - 7) , oy = y % (n - 7); return 0; };
      for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
        var on; if (f(x, y)) { var lx = x < 8 ? x : x - (n - 8), ly = y < 8 ? y : y - (n - 8); on = lx < 7 && ly < 7 && (lx === 0 || lx === 6 || ly === 0 || ly === 6 || (lx > 1 && lx < 5 && ly > 1 && ly < 5)); }
        else { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; on = (h & 3) !== 0 && (h & 8) !== 0 || (h & 7) === 1; }
        if (on) r += '<rect x="' + x + '" y="' + y + '" width="1.02" height="1.02"/>';
      }
      return '<svg x="' + size.x + '" y="' + size.y + '" width="' + size.s + '" height="' + size.s + '" viewBox="0 0 ' + n + ' ' + n + '" fill="#12294a">' + r + '</svg>';
    }
  };
  return U;
})();
