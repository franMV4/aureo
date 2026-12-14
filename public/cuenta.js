'use strict';
// Cuenta: your MetaTrader account through Myfxbook (it connects with the investor password, read-only).
// The Myfxbook login lives only in this browser's localStorage; the Worker (/api/fx) just relays the calls.

// ---------- pure maths (node runs the self-check at the bottom) ----------
// Myfxbook dates: 'MM/dd/yyyy HH:mm' or 'MM/dd/yyyy' -> {iso: 'yyyy-mm-dd', t: ms as if UTC, h, wd}
function fxDate(s) {
  const m = String(s ?? '').match(/^(\d\d)\/(\d\d)\/(\d{4})(?: (\d\d):(\d\d))?/);
  if (!m) return null;
  const t = Date.UTC(+m[3], +m[1] - 1, +m[2], +(m[4] ?? 0), +(m[5] ?? 0));
  return { iso: `${m[3]}-${m[1]}-${m[2]}`, t, h: +(m[4] ?? 0), wd: new Date(t).getUTCDay() };
}
const isoDay = (t) => new Date(t).toISOString().slice(0, 10);

function fxStats(history, daily) {
  // ponytail: net = profit + swap + commission, assuming Myfxbook's profit is gross like MetaTrader's report
  const trades = (history ?? []).filter((h) => h.action === 'Buy' || h.action === 'Sell').map((h) => {
    const o = fxDate(h.openTime), c = fxDate(h.closeTime);
    return { ...h, o, c, net: (+h.profit || 0) + (+h.interest || 0) + (+h.commission || 0), lots: +(h.sizing?.value ?? 0), min: o && c ? (c.t - o.t) / 6e4 : null };
  }).sort((a, b) => (a.c?.t ?? 0) - (b.c?.t ?? 0));
  const sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
  const group = (keyOf, keys) => {
    const g = new Map(keys?.map((k) => [k, []]));
    for (const t of trades) { const k = keyOf(t); if (!g.has(k)) g.set(k, []); g.get(k).push(t); }
    return [...g].map(([k, a]) => ({ k, n: a.length, net: sum(a, (t) => t.net), win: a.length ? (100 * a.filter((t) => t.net > 0).length) / a.length : null }));
  };
  const W = trades.filter((t) => t.net > 0), L = trades.filter((t) => t.net < 0);
  const gw = sum(W, (t) => t.net), gl = -sum(L, (t) => t.net);
  let run = 0, maxW = 0, maxL = 0;
  for (const t of trades) { run = t.net > 0 ? Math.max(1, run + 1) : t.net < 0 ? Math.min(-1, run - 1) : 0; maxW = Math.max(maxW, run); maxL = Math.min(maxL, run); }
  const avgMin = (a) => { const v = a.filter((t) => t.min != null); return v.length ? sum(v, (t) => t.min) / v.length : null; };
  const tr = {
    n: trades.length, wins: W.length, losses: L.length,
    winRate: trades.length ? (100 * W.length) / trades.length : null,
    net: sum(trades, (t) => t.net), gw, gl, pf: gl ? gw / gl : null,
    avgWin: W.length ? gw / W.length : null, avgLoss: L.length ? -gl / L.length : null,
    exp: trades.length ? sum(trades, (t) => t.net) / trades.length : null,
    best: trades.length ? Math.max(...trades.map((t) => t.net)) : null, worst: trades.length ? Math.min(...trades.map((t) => t.net)) : null,
    maxW, maxL: -maxL, lots: sum(trades, (t) => t.lots),
    swap: sum(trades, (t) => +t.interest || 0), comm: sum(trades, (t) => +t.commission || 0),
    holdWin: avgMin(W), holdLoss: avgMin(L),
    side: group((t) => t.action, ['Buy', 'Sell']),
    symbol: group((t) => t.symbol).sort((a, b) => b.n - a.n),
    weekday: group((t) => t.o?.wd, [1, 2, 3, 4, 5]).filter((g) => g.k !== 0 && g.k !== 6 || g.n),
    hour: group((t) => t.o?.h, [...Array(24).keys()]).sort((a, b) => a.k - b.k),
    list: trades,
  };
  tr.payoff = tr.avgWin != null && tr.avgLoss ? tr.avgWin / -tr.avgLoss : null;

  // days: balance curve, drawdown on balance, months. Each day's return = profit / balance before it.
  const days = (daily ?? []).flat().map((d) => ({ d: fxDate(d.date)?.iso, bal: +d.balance, profit: +d.profit || 0, fl: +d.floatingPL || 0 }))
    .filter((d) => d.d && isFinite(d.bal)).sort((a, b) => (a.d < b.d ? -1 : 1));
  let peak = -Infinity, dd = 0, ddAt = null;
  const months = new Map();
  for (const x of days) {
    const before = x.bal - x.profit, r = before > 0 ? x.profit / before : 0;
    x.ret = r * 100;
    if (x.bal > peak) peak = x.bal;
    const cur = peak > 0 ? (100 * (peak - x.bal)) / peak : 0;
    if (cur > dd) { dd = cur; ddAt = x.d; }
    const k = x.d.slice(0, 7);
    months.set(k, (months.get(k) ?? 1) * (1 + r));
  }
  const traded = days.filter((x) => x.profit);
  return {
    tr, days, ddBal: dd, ddAt,
    months: [...months].map(([k, f]) => ({ k, v: (f - 1) * 100 })),
    greenDays: traded.length ? (100 * traded.filter((x) => x.profit > 0).length) / traded.length : null,
    bestDay: traded.length ? traded.reduce((a, b) => (b.profit > a.profit ? b : a)) : null,
    worstDay: traded.length ? traded.reduce((a, b) => (b.profit < a.profit ? b : a)) : null,
  };
}

// ---------- page ----------
const FX_TTL = 10 * 6e4;
async function fx(m, p) {
  const r = await fetch(BASE + '/api/fx', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ m, p }) });
  const j = await r.json().catch(() => null);
  if (!j) throw new Error(`Myfxbook no responde (HTTP ${r.status})`);
  if (j.error === true || j.ok === false) throw Object.assign(new Error(j.message || j.error || 'Error de Myfxbook'), { session: /session/i.test(j.message ?? '') });
  return j;
}
async function fxLogin() {
  const c = store.get('fx.cred');
  const j = await fx('login', { email: c.email, password: c.password });
  store.set('fx.sess', j.session);
  return j.session;
}
// one call with the saved session; if Myfxbook says it expired, log in again once
async function fxCall(m, p = {}) {
  let s = store.get('fx.sess') || await fxLogin();
  try { return await fx(m, { session: s, ...p }); } catch (e) {
    if (!e.session) throw e;
    s = await fxLogin();
    return fx(m, { session: s, ...p });
  }
}
async function fxLoad(accId) {
  const { accounts } = await fxCall('get-my-accounts');
  if (!accounts?.length) throw new Error('Tu cuenta de Myfxbook no tiene ninguna cuenta de trading añadida todavía');
  const acc = accounts.find((a) => a.id === accId) ?? accounts[0];
  const start = fxDate(acc.firstTradeDate)?.iso ?? fxDate(acc.creationDate)?.iso ?? '2015-01-01', end = isoDay(Date.now() + 864e5);
  const [h, o, d] = await Promise.all([fxCall('get-history', { id: acc.id }), fxCall('get-open-trades', { id: acc.id }), fxCall('get-data-daily', { id: acc.id, start, end })]);
  const data = { t: Date.now(), accounts, id: acc.id, history: h.history ?? [], open: o.openTrades ?? [], daily: d.dataDaily ?? [] };
  store.set('fx.cache', data);
  store.set('fx.acc', acc.id);
  return data;
}

function pageAccount(view) {
  if (!store.get('fx.cred')) return accountConnect(view);
  view.innerHTML = cabeza('Cuenta', '<p id="c-read">Cargando tu cuenta…</p>', '<div class="keyrow" id="c-acts"></div>')
    + tramo(panel('c-res', 'Resumen'))
    + tramo(panel('c-cal', 'Calendario', '<span class="keyrow"><button class="key sm" type="button" data-cal="-1" aria-label="Mes anterior">‹</button><button class="key sm" type="button" data-cal="1" aria-label="Mes siguiente">›</button></span>'))
    + tramo(`<div class="grid">${panel('c-cur', 'Balance día a día', '', 'c12', '<div class="chart" id="c-curc"></div>')}${panel('c-ddc', 'Resultado de cada día', '', 'c12', '<div class="chart short" id="c-dayc"></div>')}</div>`, 'Curva')
    + tramo(panel('c-mes', 'Rentabilidad por mes', '', 'c12', undefined, 'Cada mes encadena el resultado de cada día sobre el balance con el que empezó ese día, así los ingresos y retiradas no cuentan como ganancia.'), 'Meses')
    + tramo(panel('c-ops', 'Tus operaciones', '', 'c12', undefined, 'Resultado neto: beneficio más swap más comisión. Esperanza = lo que deja de media cada operación. Factor de beneficio = lo ganado entre lo perdido; por encima de 1 ganas dinero.'), 'Operaciones')
    + tramo(`<div class="grid">${panel('c-sym', 'Por símbolo', '', 'c6')}${panel('c-side', 'Compras y ventas', '', 'c6')}${panel('c-wd', 'Por día de la semana', '', 'c6')}${panel('c-hr', 'Por hora de entrada', 'hora del servidor', 'c6', '<div class="chart short" id="c-hrc"></div>')}</div>`, 'Dónde ganas y dónde pierdes')
    + tramo(panel('c-open', 'Abiertas ahora'))
    + tramo(panel('c-last', 'Últimas operaciones'));
  const acts = () => {
    const c = store.get('fx.cache');
    $('#c-acts').innerHTML = `${c?.accounts?.length > 1 ? `<select class="brk" id="c-acc" aria-label="Cuenta" style="width:auto">${c.accounts.map((a) => `<option value="${a.id}"${a.id === c.id ? ' selected' : ''}>${esc(a.name)}</option>`).join('')}</select>` : ''}<button class="key" type="button" id="c-upd">Actualizar</button><button class="key" type="button" id="c-out">Olvidar en este dispositivo</button>`;
  };
  const load = async (force) => {
    const c = store.get('fx.cache'), id = store.get('fx.acc');
    if (c) accountDraw(c);
    if (!force && c && c.id === id && Date.now() - c.t < FX_TTL) return;
    $('#c-read').textContent = c ? `Actualizando… (datos de ${ago(c.t)})` : 'Cargando tu cuenta…';
    try { const d = await fxLoad(id); if ($('#c-read')) accountDraw(d); } catch (e) {
      if (!$('#c-read')) return;
      $('#c-read').innerHTML = `<span class="caut">No se pudo leer Myfxbook: ${esc(e.message)}.</span>${c ? ` Se muestran los datos de ${ago(c.t)}.` : ''}`;
      if (!c) ['c-res', 'c-ops'].forEach((p) => fill(p, `<p class="err">${esc(e.message)}</p>`));
    }
    acts();
  };
  acts();
  view.addEventListener('click', (e) => {
    if (e.target.id === 'c-upd') load(true);
    const b = e.target.closest('[data-cal]');
    if (b && fxCal.months.length) { fxCal.i = Math.max(0, Math.min(fxCal.months.length - 1, fxCal.i + +b.dataset.cal)); accountCal(); }
    if (e.target.id === 'c-out' && confirm('¿Borrar tu acceso a Myfxbook y los datos guardados en este dispositivo?')) { ['cred', 'sess', 'cache', 'acc'].forEach((k) => localStorage.removeItem('lg.fx.' + k)); render(); }
  });
  view.addEventListener('change', (e) => { if (e.target.id === 'c-acc') { store.set('fx.acc', +e.target.value); load(true); } });
  load(false);
}

function accountConnect(view) {
  view.innerHTML = cabeza('Cuenta', '<p>Las estadísticas de tu cuenta de MetaTrader, sin darle tu contraseña a Aureo.</p>')
    + tramo(`<div class="grid">${panel('c-how', 'Cómo conectarla', '', 'c6', `<ol class="pasos">
        <li>Crea una cuenta gratis en <a href="https://www.myfxbook.com" target="_blank" rel="noopener">myfxbook.com</a>.</li>
        <li>En <b>Portfolio → Add account → MetaTrader 5</b> pon tu número de cuenta, el servidor del bróker y la <b>contraseña de inversor</b> (la de solo lectura). Myfxbook se conecta y se actualiza solo.</li>
        <li>Escribe aquí el correo y la contraseña <b>de Myfxbook</b>.</li></ol>
        <p class="nota">Se guardan solo en este navegador (no hay cuentas en Aureo): en otro dispositivo hay que ponerlas otra vez. Aureo las usa únicamente para pedir tus datos a Myfxbook y no las guarda en ningún servidor.</p>`)}
      ${panel('c-form', 'Tu acceso a Myfxbook', '', 'c6', `<form id="c-f" class="campos dos" style="margin-top:0">
        <label class="field">Correo<input name="email" type="email" autocomplete="username" required></label>
        <label class="field">Contraseña<input name="password" type="password" autocomplete="current-password" required></label>
        <div class="accion-fila" style="grid-column:1/-1"><button class="key go" type="submit">Conectar</button></div></form><p class="status" id="c-msg" role="status"></p>`)}</div>`);
  $('#c-f').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target), msg = $('#c-msg'), btn = $('button', e.target);
    store.set('fx.cred', { email: String(f.get('email')).trim(), password: String(f.get('password')) });
    btn.disabled = true; msg.className = 'status'; msg.textContent = 'Conectando con Myfxbook…';
    try { await fxLogin(); render(); } catch (err) {
      localStorage.removeItem('lg.fx.cred');
      msg.className = 'status caut'; msg.textContent = `No se pudo entrar: ${err.message}`; btn.disabled = false;
    }
  });
}

// ---------- calendar: one month at a time, each day green or red with its closed result ----------
const fxCal = { days: new Map(), months: [], i: -1, cur: 'USD' };
function accountCal() {
  const el = document.getElementById('c-cal');
  if (!el) return;
  const { months, i, cur } = fxCal, ym = months[i] ?? new Date().toISOString().slice(0, 7), [y, m] = ym.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1)), n = new Date(Date.UTC(y, m, 0)).getUTCDate(), lead = (first.getUTCDay() + 6) % 7, today = dayKey(Date.now());
  const cells = [...Array(n).keys()].map((k) => { const d = `${ym}-${String(k + 1).padStart(2, '0')}`; return { d, k: k + 1, x: fxCal.days.get(d) }; });
  const traded = cells.filter((c) => c.x?.profit), tot = traded.reduce((a, c) => a + c.x.profit, 0), mx = Math.max(1, ...traded.map((c) => Math.abs(c.x.profit)));
  const won = traded.filter((c) => c.x.profit > 0).length;
  $('.panel-h h2', el).textContent = `${cap(new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(first))}`;
  $$('[data-cal]', el).forEach((b) => (b.disabled = b.dataset.cal < 0 ? i <= 0 : i >= months.length - 1));
  fill('c-cal', `<p class="reading">${traded.length ? `Total del mes <b class="${dir(tot)}">${sgn(tot, 2)} ${cur}</b> · ${won} días en verde y ${traded.length - won} en rojo.` : 'Sin operaciones cerradas este mes.'}</p>
    <div class="cal" role="grid" aria-label="Resultado por día">${['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((w) => `<span class="cal-w" role="columnheader">${w}</span>`).join('')}${'<span></span>'.repeat(lead)}${cells.map((c) => {
      const p = c.x?.profit;
      return `<div class="cal-d${p ? (p > 0 ? ' gana' : ' pierde') : ''}${c.d === today ? ' hoy' : ''}" role="gridcell" style="${p ? heatBg(p, mx) : ''}"${p ? ` title="${c.d}: ${sgn(p, 2)} ${cur} (${pc(c.x.ret)})"` : ''}><span>${c.k}</span>${p ? `<b class="${dir(p)}"><i class="l">${sgn(p, Math.abs(p) >= 1000 ? 0 : 2)}</i><i class="s">${Math.abs(p) >= 1000 ? sgn(p / 1000, 1) + 'k' : sgn(p, 0)}</i></b>` : ''}</div>`;
    }).join('')}</div>`);
}

function accountDraw(c) {
  const acc = c.accounts.find((a) => a.id === c.id) ?? c.accounts[0], s = fxStats(c.history, c.daily), T = s.tr, cur = acc.currency || 'USD';
  const money = (v, d = 2) => (v == null || !isFinite(v) ? '—' : `${sgn(v, d)} ${cur}`), plain = (v) => (v == null ? '—' : `${nf(v, 2)} ${cur}`);
  const dur = (m) => (m == null ? '—' : m < 60 ? `${nf(m, 0)} min` : m < 2880 ? `${nf(m / 60, 1)} h` : `${nf(m / 1440, 1)} días`);
  const side = (a) => (a === 'Buy' ? 'Compra' : a === 'Sell' ? 'Venta' : esc(a));
  $('#c-read').innerHTML = `<b>${esc(acc.name)}</b>${acc.server?.name ? ` · ${esc(acc.server.name)}` : ''}${acc.demo ? ' · demo' : ''}. ${T.n ? `En las ${T.n} operaciones que da Myfxbook ganas el ${nf(T.winRate, 0)} % de las veces y cada una deja de media <b class="${dir(T.exp)}">${money(T.exp)}</b>.` : 'Todavía no hay operaciones cerradas.'} Myfxbook actualizó ${esc(acc.lastUpdateDate ?? '—')}; datos de ${ago(c.t)}.`;
  // every month from the first day Myfxbook has to this one, so empty months can be paged through too
  const months = [], end = dayKey(Date.now()).slice(0, 7);
  for (let ym = s.days[0]?.d.slice(0, 7) ?? end; ym <= end; ym = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5), 1)).toISOString().slice(0, 7)) months.push(ym);
  if (fxCal.months.join() !== months.join()) fxCal.i = months.length - 1;
  Object.assign(fxCal, { days: new Map(s.days.map((x) => [x.d, x])), months, cur });
  accountCal();
  fill('c-res', `<div class="ros">${ro('Balance', plain(+acc.balance))}${ro('Equidad', plain(+acc.equity), acc.equityPercent != null ? `${nf(+acc.equityPercent, 1)} % del balance` : '')}${ro('Ganancia', pc(+acc.gain), 'rentabilidad sin contar ingresos', dir(+acc.gain))}${ro('Beneficio', money(+acc.profit), '', dir(+acc.profit))}${ro('Mayor caída', `${nf(+acc.drawdown, 1)} %`, s.ddAt ? `sobre balance ${nf(s.ddBal, 1)} %, ${dLabelY(s.ddAt)}` : 'según Myfxbook')}${ro('Mes', acc.monthly == null ? '—' : pc(+acc.monthly), 'media mensual', dir(+acc.monthly))}${ro('Ingresado', plain(+acc.deposits), `retirado ${plain(+acc.withdrawals)}`)}${ro('Días en verde', s.greenDays == null ? '—' : `${nf(s.greenDays, 0)} %`, 'de los días con operaciones')}</div>`);

  if (s.days.length > 1) {
    chart($('#c-curc'), { label: 'Balance de la cuenta', data: s.days.map((x) => ({ x: x.d, v: x.bal })), series: [{ key: 'v', label: 'Balance', color: 'var(--mio)' }], fmtY: (v) => nf(v, 0), fmtX: dLabelY });
    chart($('#c-dayc'), { kind: 'bar', diverging: true, label: 'Resultado de cada día', data: s.days.slice(-120).map((x) => ({ x: x.d, v: x.profit, r: x.ret })), series: [{ key: 'v', label: 'Resultado', color: 'var(--s1)' }], fmtY: (v) => nf(v, 0), fmtX: dLabel, tip: (d) => `${dLabelY(d.x)}<br><b class="${dir(d.v)}">${money(d.v)}</b> (${pc(d.r)})` });
  } else ['c-cur', 'c-ddc'].forEach((p) => fill(p, '<p class="empty">Myfxbook aún no tiene días de esta cuenta.</p>'));

  const years = [...new Set(s.months.map((m) => m.k.slice(0, 4)))].sort().reverse(), mv = new Map(s.months.map((m) => [m.k, m.v])), mx = Math.max(1, ...s.months.map((m) => Math.abs(m.v)));
  fill('c-mes', !years.length ? '<p class="empty">Sin datos todavía.</p>' : `<div class="scroll-x"><table class="tbl"><thead><tr><th>Año</th>${MONTHS.map((m) => `<th class="num">${m}</th>`).join('')}<th class="num">Año</th></tr></thead><tbody>${years.map((y) => {
    const vs = MONTHS.map((_, i) => mv.get(`${y}-${String(i + 1).padStart(2, '0')}`)), yr = (vs.reduce((f, v) => f * (1 + (v ?? 0) / 100), 1) - 1) * 100;
    return `<tr><td>${y}</td>${vs.map((v) => `<td class="num" style="${heatBg(v, mx)}">${v == null ? '' : pc(v, 1)}</td>`).join('')}<td class="num ${dir(yr)}">${pc(yr, 1)}</td></tr>`;
  }).join('')}</tbody></table></div>`);

  fill('c-ops', !T.n ? '<p class="empty">Sin operaciones cerradas todavía.</p>' : `<div class="ros">${ro('Acierto', `${nf(T.winRate, 0)} %`, `${T.wins} ganadoras, ${T.losses} perdedoras`)}${ro('Esperanza', money(T.exp), 'por operación', dir(T.exp))}${ro('Factor de beneficio', T.pf == null ? '—' : nf(T.pf, 2), `ganado ${plain(T.gw)} · perdido ${plain(T.gl)}`, T.pf == null ? '' : T.pf >= 1 ? 'up' : 'down')}${ro('Ganancia media', money(T.avgWin), `pérdida media ${money(T.avgLoss)}`)}${ro('Ganas / pierdes', T.payoff == null ? '—' : `${nf(T.payoff, 2)} ×`, 'lo que gana una buena contra lo que pierde una mala')}${ro('Mejor', money(T.best), `peor ${money(T.worst)}`)}${ro('Rachas', `${T.maxW} / ${T.maxL}`, 'máximo seguidas ganando / perdiendo')}${ro('Tiempo dentro', dur(T.holdWin), `en las ganadoras; ${dur(T.holdLoss)} en las perdedoras`)}${ro('Lotes', nf(T.lots, 2), `swap ${money(T.swap)} · comisión ${money(T.comm)}`)}</div>
    <p class="nota">${T.holdLoss != null && T.holdWin != null && T.holdLoss > T.holdWin * 1.5 ? 'Aguantas las perdedoras bastante más que las ganadoras: es lo típico de mover el stop o cortar pronto lo que va bien. ' : ''}${T.payoff != null && T.winRate != null ? `Con lo que ganas y pierdes de media, necesitas acertar el ${nf(100 / (1 + T.payoff), 0)} % para no perder; aciertas el ${nf(T.winRate, 0)} %. ` : ''}${T.n < 30 ? 'Con menos de 30 operaciones todo esto se mueve mucho todavía.' : ''}</p>`);

  const gtable = (rows, label) => `<div class="scroll-x"><table class="tbl"><thead><tr><th>${label}</th><th class="num">Ops.</th><th class="num">Acierto</th><th class="num">Resultado</th></tr></thead><tbody>${rows.filter((g) => g.n).map((g) => `<tr><td>${g.name}</td><td class="num">${g.n}</td><td class="num">${nf(g.win, 0)} %</td><td class="num ${dir(g.net)}">${money(g.net)}</td></tr>`).join('') || '<tr><td colspan="4" class="dim">Sin datos</td></tr>'}</tbody></table></div>`;
  const WD = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  fill('c-sym', gtable(T.symbol.map((g) => ({ ...g, name: esc(g.k) })), 'Símbolo'));
  fill('c-side', gtable(T.side.map((g) => ({ ...g, name: side(g.k) })), 'Lado'));
  fill('c-wd', gtable(T.weekday.map((g) => ({ ...g, name: WD[g.k] ?? '—' })), 'Día'));
  if (T.n) chart($('#c-hrc'), { kind: 'bar', diverging: true, label: 'Resultado por hora de entrada', data: T.hour.map((g) => ({ x: `${String(g.k).padStart(2, '0')}h`, v: g.net, n: g.n, w: g.win })), series: [{ key: 'v', label: 'Resultado', color: 'var(--s1)' }], fmtY: (v) => nf(v, 0), tip: (d) => `${d.x}: <b class="${dir(d.v)}">${money(d.v)}</b><br>${d.n} operaciones${d.n ? `, acierto ${nf(d.w, 0)} %` : ''}` });
  else fill('c-hr', '<p class="empty">Sin datos.</p>');

  const row = (t, closed) => `<tr><td>${esc((closed ? t.closeTime : t.openTime) ?? '')}</td><td>${esc(t.symbol)}</td><td>${side(t.action)}</td><td class="num">${esc(t.sizing?.value ?? '')}</td><td class="num">${esc(t.openPrice)}</td><td class="num">${closed ? esc(t.closePrice) : `${esc(t.sl || '—')} / ${esc(t.tp || '—')}`}</td><td class="num ${dir(closed ? t.net : +t.profit)}">${money(closed ? t.net : +t.profit)}</td></tr>`;
  fill('c-open', !c.open.length ? '<p class="empty">Nada abierto.</p>' : `<div class="scroll-x"><table class="tbl"><thead><tr><th>Abierta</th><th>Símbolo</th><th>Lado</th><th class="num">Lotes</th><th class="num">Entrada</th><th class="num">Stop / objetivo</th><th class="num">Flotante</th></tr></thead><tbody>${c.open.map((t) => row(t, false)).join('')}</tbody></table></div>`);
  fill('c-last', !T.n ? '<p class="empty">Ninguna todavía.</p>' : `<div class="scroll-x"><table class="tbl"><thead><tr><th>Cerrada</th><th>Símbolo</th><th>Lado</th><th class="num">Lotes</th><th class="num">Entrada</th><th class="num">Salida</th><th class="num">Neto</th></tr></thead><tbody>${T.list.slice(-40).reverse().map((t) => row(t, true)).join('')}</tbody></table></div><p class="nota">Myfxbook solo entrega por su API las últimas operaciones de la cuenta (unas 50): las cifras de operaciones salen de esas; balance, meses y caída salen del histórico diario completo.</p>`);
}

// ---------- self-check (package is ESM): copy to a .cjs file and run it with node ----------
if (typeof module !== 'undefined' && require.main === module) {
  const assert = require('assert');
  const h = [
    { openTime: '12/01/2026 09:00', closeTime: '12/01/2026 10:00', symbol: 'XAUUSD', action: 'Buy', sizing: { value: '0.10' }, profit: 100, interest: 0, commission: -5 },
    { openTime: '12/02/2026 15:00', closeTime: '12/02/2026 18:00', symbol: 'XAUUSD', action: 'Sell', sizing: { value: '0.10' }, profit: -50, interest: -1, commission: -5 },
    { openTime: '12/03/2026 09:30', closeTime: '12/03/2026 09:45', symbol: 'EURUSD', action: 'Buy', sizing: { value: '1' }, profit: 30, interest: 0, commission: 0 },
    { openTime: '11/30/2026 00:00', closeTime: '11/30/2026 00:00', symbol: '', action: 'Deposit', profit: 1000 },
  ];
  const d = [[{ date: '11/30/2026', balance: 1000, profit: 0 }], [{ date: '12/01/2026', balance: 1095, profit: 95 }], [{ date: '12/02/2026', balance: 1039, profit: -56 }], [{ date: '12/03/2026', balance: 1069, profit: 30 }]];
  const s = fxStats(h, d), T = s.tr;
  assert.equal(T.n, 3); assert.equal(T.wins, 2); assert.equal(T.net, 69);
  assert.equal(T.gl, 56); assert.ok(Math.abs(T.pf - 125 / 56) < 1e-9);
  assert.equal(T.maxW, 1); assert.equal(T.maxL, 1);
  assert.equal(T.side.find((g) => g.k === 'Sell').net, -56);
  assert.equal(T.hour.find((g) => g.k === 9).n, 2);
  assert.equal(T.weekday.find((g) => g.k === 2).n, 1); // 1 Dec 2026 is a Tuesday
  assert.ok(Math.abs(s.ddBal - (100 * 56) / 1095) < 1e-9); assert.equal(s.ddAt, '2026-12-02');
  assert.ok(Math.abs(s.months.find((m) => m.k === '2026-12').v - 6.9) < 1e-9);
  assert.equal(fxDate('03/01/2010 13:52').iso, '2010-03-01');
  console.log('cuenta.js ok');
}
