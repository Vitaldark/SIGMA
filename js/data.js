/* Datos de demostración (reproducibles) */
var SG = { views: {} };
SG.ROLE = { 'Secretaría': ['resumen','matriculas','grupos','ficha','padron'], 'Tesorería': ['resumen','pagos'], 'Dirección': ['resumen','padron','reportes'], 'Administrador': ['resumen','grupos','seguridad'] };
SG.seed = function () {
  var a = 20261029, rnd = function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  var shuffle = function (x) { for (var i = x.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = x[i]; x[i] = x[j]; x[j] = t; } return x; };
  var groups = [['J-M01','Juliaca','Mañana',60],['J-M02','Juliaca','Mañana',60],['J-T01','Juliaca','Tarde',60],['A-M01','Azángaro','Mañana',40],['A-M02','Azángaro','Mañana',40],['A-T01','Azángaro','Tarde',40]]
    .map(function (g) { return { id: g[0], sede: g[1], turno: g[2], cap: g[3] }; });
  var gm = {}; groups.forEach(function (g) { gm[g.id] = g; });
  var occ0 = { 'J-M01': 60, 'J-M02': 48, 'J-T01': 42, 'A-M01': 36, 'A-M02': 30, 'A-T01': 24 };
  var plain = function (s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, '.'); };
  var mk = function (code, nom, ape, dni, gid, st, op, iso, x) {
    x = x || {}; var g = gm[gid];
    return { code: 'FP-2026-' + String(code).padStart(4, '0'), dni: dni, nombres: nom, apellidos: ape, nac: x.nac || '', tel: x.tel, email: x.email || plain(nom + '.' + ape.split(' ')[0]) + '@example.com', ref: x.ref || '', reft: x.reft || '',
      cycle: '2026-II', sede: g.sede, turno: g.turno, group: gid, status: 'Activa', reg: x.reg || iso,
      pay: { op: op, amount: 450, concept: 'Derecho de matrícula + 1.ª mensualidad', date: iso, st: st, obs: st === 'Observado' ? (x.obs || 'Imagen ilegible') : '', by: st === 'Verificado' ? 'Rosa Apaza' : '', at: st === 'Verificado' ? iso : '' } };
  };
  var named = [
    mk(142, 'Lucía', 'Quispe Flores', '74821536', 'J-M02', 'Verificado', '008471926', '2026-10-29T10:42', { tel: '951784236', email: 'lucia.quispe@example.com', reg: '2026-10-28T16:10' }),
    mk(143, 'Carlos', 'Mamani Choque', '72846915', 'A-M01', 'Pendiente', '008472015', '2026-10-29T10:28', { tel: '951482763', nac: '2008-05-14', ref: 'Juana Choque · Madre', reft: '951629418', reg: '2026-10-29T10:35' }),
    mk(141, 'Ana', 'Condori Apaza', '75931842', 'J-T01', 'Observado', '008471830', '2026-10-29T10:10', { tel: '951330012', reg: '2026-10-29T10:18' }),
    mk(140, 'Diego', 'Huanca Ramos', '73269481', 'J-M01', 'Verificado', '008471790', '2026-10-29T09:40', { tel: '951220871' }),
    mk(139, 'María', 'Apaza Ccama', '74182963', 'A-T01', 'Verificado', '008471744', '2026-10-29T09:30', { tel: '951112903' }),
    mk(138, 'José', 'Flores Chura', '71589326', 'A-M02', 'Pendiente', '008471802', '2026-10-29T09:50', { tel: '951667421' }),
    mk(137, 'Valeria', 'Sucari Lima', '76418295', 'J-M02', 'Pendiente', '008471695', '2026-10-29T09:22', { tel: '951440318' }),
    mk(136, 'Luis', 'Ccama Huanca', '72654189', 'J-T01', 'Pendiente', '008471520', '2026-10-29T09:10', { tel: '951998234' })];
  var used = {}; named.forEach(function (e) { used[e.group] = (used[e.group] || 0) + 1; });
  var pools = { Juliaca: shuffle([].concat(Array(124).fill('Verificado'), Array(16).fill('Pendiente'), Array(5).fill('Observado'))), 'Azángaro': shuffle([].concat(Array(71).fill('Verificado'), Array(12).fill('Pendiente'), Array(4).fill('Observado'))) };
  var codes = []; for (var c = 1; c <= 135; c++) codes.push(c); for (c = 144; c <= 240; c++) codes.push(c);
  var F = ['Lucía','Carlos','Ana','Diego','María','José','Valeria','Luis','Rosa','Juan','Sofía','Miguel','Elena','Pedro','Camila','Jorge','Karen','Roberto','Milagros','Fernando','Daniela','Walter','Yesenia','Edwin'];
  var L = ['Quispe','Mamani','Condori','Huanca','Apaza','Flores','Ccama','Chura','Sucari','Lima','Ramos','Choque','Calsin','Mayta','Pari','Cutipa','Torres','Vilca','Yucra','Layme','Ticona','Coila','Aguilar','Palomino'];
  var enr = [], i = 0;
  groups.forEach(function (g) {
    for (var n = occ0[g.id] - (used[g.id] || 0); n > 0; n--, i++) {
      var dni = String(70000000 + (i * 41773 + 1234) % 9999991), d = 1 + i % 28, iso = '2026-10-' + String(d).padStart(2, '0') + 'T' + String(8 + i % 9).padStart(2, '0') + ':' + String(i * 7 % 60).padStart(2, '0');
      enr.push(mk(codes[i], F[i % 24], L[(i * 7 + 3) % 24] + ' ' + L[(i * 11 + 5) % 24], dni, g.id, pools[g.sede].pop(), '00' + (8470000 + i * 13), iso, { tel: String(900000000 + (i * 73511) % 99999999), obs: i % 2 ? 'Monto no coincide' : 'Imagen ilegible' }));
    }
  });
  var users = [['Elena Huanca','elena.huanca@fullpraxis.edu.pe','Secretaría','Ambas sedes','2026-10-29T10:35',true],['Rosa Apaza','rosa.apaza@fullpraxis.edu.pe','Tesorería','Ambas sedes','2026-10-29T10:42',true],['Jorge Condori','jorge.condori@fullpraxis.edu.pe','Dirección','Ambas sedes','2026-10-29T09:15',true],['Diego Flores','diego.flores@fullpraxis.edu.pe','Administrador','Institucional','2026-10-29T08:40',true],['Milagros Ccama','milagros.ccama@fullpraxis.edu.pe','Secretaría','Azángaro','2026-10-24T16:20',false]]
    .map(function (u, k) { return { id: k + 1, name: u[0], email: u[1], perfil: u[2], scope: u[3], last: u[4], active: u[5], pass: 'Sigma2026' }; });
  return { users: users, groups: groups, enr: named.concat(enr), nextCode: 241, session: null,
    catalog: { ciclos: ['2026-II'], sedes: ['Juliaca', 'Azángaro'], turnos: ['Mañana', 'Tarde'] },
    backup: { at: '2026-10-29T02:00', name: 'SIGMA_FP_20261029_0200', size: '18,4 MB' },
    log: [{ t: '2026-10-29T10:18', mov: 'Comprobante observado', who: 'Ana Condori Apaza', sub: 'FP-2026-0141 · Imagen ilegible', sede: 'Juliaca', resp: 'Rosa Apaza', res: 'No habilitada', tone: 'bad' },
      { t: '2026-10-29T10:35', mov: 'Matrícula registrada', who: 'Carlos Mamani Choque', sub: 'FP-2026-0143 · Grupo A-M01', sede: 'Azángaro', resp: 'Elena Huanca', res: 'Pago pendiente', tone: 'warn' },
      { t: '2026-10-29T10:42', mov: 'Pago verificado', who: 'Lucía Quispe Flores', sub: 'FP-2026-0142 · Operación 008471926', sede: 'Juliaca', resp: 'Rosa Apaza', res: 'Habilitada', tone: 'ok' }].reverse() };
};
