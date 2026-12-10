/**
 * Utilidades de interfaz, formateadores, modales, exportación CSV/Print y QR SVG.
 */
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const pad2 = (n) => String(n).padStart(2, '0');

const ICONS = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.5a3.5 3.5 0 010 7M18 14c2.2.6 3.5 2.5 3.5 6"/>',
  table: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 12h18M12 3v18"/>',
  file: '<path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  list: '<path d="M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17M11 6h9M11 12h9M11 18h9"/>',
  wallet: '<path d="M3 7a2 2 0 012-2h13v4M3 7v11a2 2 0 002 2h15V9H5a2 2 0 01-2-2z"/><circle cx="16" cy="14.5" r="1"/>',
  shield: '<path d="M12 3l8 3v6c0 4.5-3.3 8-8 9-4.7-1-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
};

export const ui = {
  esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  },

  ic(name) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
  },

  money(n) {
    return 'S/ ' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  },

  pct(n) {
    return (Math.round(n * 10) / 10).toString().replace('.', ',') + ' %';
  },

  init(n) {
    return String(n || '').split(' ').filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  },

  dt(iso, f) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    if (f === 'hm') return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    if (f === 'dm') return d.getDate() + ' ' + MONTHS[d.getMonth()] + ', ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    if (f === 'dmy') return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear();
    return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear() + ', ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  },

  pill(t, tone = '') {
    return '<span class="pill ' + tone + '">• ' + ui.esc(t) + '</span>';
  },

  payPill(st) {
    return ui.pill(st, st === 'Verificado' ? 'ok' : st === 'Pendiente' ? 'warn' : 'bad');
  },

  habPill(e) {
    return e.enabled ? ui.pill('Habilitada', 'ok') : ui.pill('No habilitado');
  },

  opts(arr, sel) {
    return arr.map((x) => '<option value="' + ui.esc(x) + '" ' + (x === sel ? 'selected' : '') + '>' + ui.esc(x) + '</option>').join('');
  },

  fld(label, html) {
    return '<div class="fld"><label>' + label + '</label>' + html + '</div>';
  },

  pager(total, per, page, noun) {
    const pages = Math.max(1, Math.ceil(total / per));
    const from = total ? (page - 1) * per + 1 : 0;
    const to = Math.min(total, page * per);
    const b = [];
    for (let i = 1; i <= pages; i++) {
      if (i === 1 || i === pages || Math.abs(i - page) <= 1) b.push(i);
      else if (b[b.length - 1] !== '…') b.push('…');
    }
    return '<div class="pager"><span>Mostrando ' + from + '–' + to + ' de ' + total + ' ' + noun + '</span><div>' +
      '<button data-pg="' + (page - 1) + '" ' + (page <= 1 ? 'disabled' : '') + '>Anterior</button>' +
      b.map((x) => (x === '…' ? '<span>…</span>' : '<button data-pg="' + x + '" class="' + (x === page ? 'on' : '') + '">' + x + '</button>')).join('') +
      '<button data-pg="' + (page + 1) + '" ' + (page >= pages ? 'disabled' : '') + '>Siguiente</button></div></div>';
  },

  bindPager(root, st, cb) {
    root.onclick = (e) => {
      const b = e.target.closest('[data-pg]');
      if (b && !b.disabled) {
        st.page = +b.dataset.pg;
        cb();
      }
    };
  },

  toast(m) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = m;
    document.getElementById('toasts').appendChild(t);
    setTimeout(() => t.remove(), 3400);
  },

  modal(html) {
    const m = document.getElementById('modal');
    m.innerHTML = '<div class="modal" role="dialog" aria-modal="true">' + html + '</div>';
    m.hidden = false;
    m.onclick = (e) => { if (e.target === m) ui.close(); };
    return m;
  },

  close() {
    document.getElementById('modal').hidden = true;
  },

  dl(name, text, mime) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: mime || 'text/plain;charset=utf-8' }));
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 800);
  },

  csv(name, head, rows) {
    const q = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    ui.dl(name, '\ufeff' + [head].concat(rows).map((r) => r.map(q).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
    ui.toast('Se descargó ' + name);
  },

  print(html) {
    const a = document.getElementById('printarea');
    a.innerHTML = html;
    document.body.classList.add('printing');
    const done = () => {
      document.body.classList.remove('printing');
      a.innerHTML = '';
      window.removeEventListener('afterprint', done);
    };
    window.addEventListener('afterprint', done);
    setTimeout(() => window.print(), 50);
  },

  qr(text, size) {
    const n = 25;
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    let r = '';
    const f = (x, y) => (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        let on;
        if (f(x, y)) {
          const lx = x < 8 ? x : x - (n - 8);
          const ly = y < 8 ? y : y - (n - 8);
          on = lx < 7 && ly < 7 && (lx === 0 || lx === 6 || ly === 0 || ly === 6 || (lx > 1 && lx < 5 && ly > 1 && ly < 5));
        } else {
          h ^= h << 13;
          h ^= h >>> 17;
          h ^= h << 5;
          on = ((h & 3) !== 0 && (h & 8) !== 0) || (h & 7) === 1;
        }
        if (on) r += '<rect x="' + x + '" y="' + y + '" width="1.02" height="1.02"/>';
      }
    }
    return '<svg x="' + size.x + '" y="' + size.y + '" width="' + size.s + '" height="' + size.s + '" viewBox="0 0 ' + n + ' ' + n + '" fill="#1c1b18">' + r + '</svg>';
  },
};
