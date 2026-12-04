'use strict';
// ORO · ten chapters in three groups. Each opens with its reading in the gold band and proves it below.
const CHAPTERS = [
  ['tecnico', 'Técnico', 'El precio y sus medias', chTech, 'Precio'],
  ['sesion', 'La sesión', 'Cómo es un día del oro', chSes, 'Precio'],
  ['quien', 'Quién lo mueve', 'Quién mueve el oro', chVq, 'Precio'],
  ['proyeccion', 'Proyección', 'Hasta dónde puede llegar este mes', chProj, 'Lo que puede venir'],
  ['precedentes', 'Precedentes', 'Otras veces que estuvo así', chPrec, 'Lo que puede venir'],
  ['volatilidad', 'Volatilidad', 'Cuánto se está moviendo', chVol, 'Lo que puede venir'],
  ['riesgo', 'Riesgo', 'Lo peor que ha hecho', chRisk, 'Lo que puede venir'],
  ['posicionamiento', 'Posición', 'Quién tiene el oro', chPos, 'El fondo'],
  ['macro', 'Macro', 'Tipos, Fed y miedo', chMacro, 'El fondo'],
  ['relaciones', 'Relaciones', 'Con quién se mueve', chRel, 'El fondo'],
];
let chTimer = 0; // the one chapter that refreshes itself (Quién lo mueve)
function pageGold(view) {
  const cur = () => CHAPTERS.find((c) => c[0] === location.hash.slice(1)) ?? CHAPTERS[0];
  const groups = [...new Set(CHAPTERS.map((c) => c[4]))];
  view.innerHTML = cabeza('<span id="g-h"></span>', '<p id="g-read" aria-live="polite"></p>', '', `<div class="indice">${groups.map((g) => `<div><span>${g}</span><nav aria-label="${g}">${CHAPTERS.filter((c) => c[4] === g).map(([id, t]) => `<a href="/oro#${id}" data-ch="${id}">${t}</a>`).join('')}</nav></div>`).join('')}</div>`) + '<div id="g-body"></div>';
  onLeave(() => clearInterval(chTimer));
  const [id, name, h1, fn] = cur(), body = $('#g-body');
  document.title = `${name} · Aureo`;
  $('#g-h').textContent = h1;
  $(`[data-ch="${id}"]`, view).setAttribute('aria-current', 'page');
  body.innerHTML = tramo('<div class="skeleton" style="height:46vh"></div>');
  fn(body, (t) => { const r = $('#g-read'); if (r && body.isConnected) r.textContent = t; }).catch((e) => { body.innerHTML = tramo(`<p class="err">No se pudo cargar: ${esc(e.message)}. Vuelve a pulsar el capítulo para reintentar.</p>`); });
}

// share against a coin toss (or a base) with its margin of error; axis from `lo` to 100 - lo
const forest = (rows, { lo = 25, mid = 'una moneda, 50 %', l = '', r = '' } = {}) => {
  const X = (v) => Math.max(0, Math.min(100, ((v - lo) / (100 - 2 * lo)) * 100)).toFixed(1);
  return `<div class="forest-ejes" aria-hidden="true"><span>${l || `${lo} %`}</span><span>${mid}</span><span>${r || `${100 - lo} %`}</span></div><div class="forest">${rows.map((x) => `<div class="forest-f"><span>${esc(x.k)}<small>${x.sub}</small></span><div class="forest-e" aria-hidden="true"><i style="left:${X(x.v - 2 * x.se)}%;width:${(X(x.v + 2 * x.se) - X(x.v - 2 * x.se)).toFixed(1)}%"></i><em style="left:${X(x.v)}%"></em></div><b>${nf(x.v, 0)} %</b></div>`).join('')}</div>`;
};
const seOf = (p, n) => Math.sqrt((p * (100 - p)) / n);

// ---------- Técnico ----------
async function chTech(body, setRead) {
  body.innerHTML = tramo(panel('g-tech', 'XAU/USD', 'contado, desde el futuro de COMEX', 'c12', `<div class="tf"><div class="keyrow" role="group" aria-label="Tamaño de vela">${[['15m', '15 min'], ['1h', '1 hora'], ['4h', '4 horas'], ['1d', 'Diario']].map(([t, l]) => `<button class="key sm" type="button" data-tf="${t}">${l}</button>`).join('')}</div><div class="legend" style="margin:0"><span><i style="background:var(--s1)"></i>Media 20</span><span><i style="background:var(--s2)"></i>Media 50</span><span><i style="background:var(--s3)"></i>Media 200</span><span><i class="dash"></i>Bollinger</span></div></div><div class="lwc-box" id="g-lwc"></div>`, 'Velas del futuro GC con la diferencia de hoy entre futuro y contado restada, para que los precios coincidan con los de tu plataforma. Las velas de 4 horas empiezan a las 18:00 de Nueva York, como en MT5 y TradingView, así que las medias y el RSI salen igual que allí. En velas antiguas puede haber unos dólares de desfase.'))
    + tramo('<div class="panel ros" id="g-tstats"></div>', 'En cifras');
  const loadTf = async (tf) => {
    store.set('tf', tf);
    $$('[data-tf]', body).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tf === tf)));
    const { data: c } = await api(`/api/candles?sym=GC%3DF&tf=${tf}`);
    if (!$('#g-lwc')) return;
    await candles($('#g-lwc'), { bars: c.bars, overlays: [{ data: c.ema20, color: '--s1' }, { data: c.ema50, color: '--s2' }, { data: c.ema200, color: '--s3' }, { data: c.bbUp, color: '--tinta-2', dash: true }, { data: c.bbLow, color: '--tinta-2', dash: true }] });
    const last = c.bars.at(-1).c, vs = (e) => { const x = e.at(-1)?.value; return x ? ((last - x) / x) * 100 : null; }, e50 = vs(c.ema50), e200 = vs(c.ema200), up = c.bbUp.at(-1)?.value, lo = c.bbLow.at(-1)?.value, bb = up ? ((last - lo) / (up - lo)) * 100 : null;
    $('#g-tstats').innerHTML = `${ro('Último', nf(last, 1))}${ro('Frente a la media de 50', pc(e50), '', dir(e50))}${ro('Frente a la media de 200', pc(e200), '', dir(e200))}${ro('RSI', nf(c.rsi, 0), c.rsi > 70 ? 'muy comprado' : c.rsi < 30 ? 'muy vendido' : 'zona media')}${ro('ADX', nf(c.adx, 0), c.adx > 25 ? 'tendencia definida' : 'sin tendencia clara')}${bb == null ? '' : ro('Entre las bandas', `${nf(bb, 0)} %`, bb > 100 ? 'por encima de la de arriba' : bb < 0 ? 'por debajo de la de abajo' : '0 abajo, 100 arriba')}`;
    setRead(`En ${{ '15m': 'velas de 15 minutos', '1h': 'velas de una hora', '4h': 'velas de 4 horas', '1d': 'diario' }[tf]} el precio está ${e200 > 0 ? 'por encima' : 'por debajo'} de la media de 200 y ${c.adx > 25 ? 'hay tendencia' : 'no hay una tendencia clara'}.`);
  };
  $$('[data-tf]', body).forEach((b) => b.addEventListener('click', () => loadTf(b.dataset.tf).catch((e) => ($('#g-lwc').innerHTML = `<p class="err">${esc(e.message)}</p>`))));
  await loadTf(store.get('tf', '1h'));
}

// ---------- La sesión ----------
async function chSes(body, setRead) {
  const [{ data: s, reading }, t] = await Promise.all([mod('ses'), mod('today').then((j) => j.data).catch(() => null)]);
  setRead(`${reading} Medido en ${nf(s.days, 0)} sesiones desde agosto de 2024.`);
  const hh = (h) => `${String(h % 24).padStart(2, '0')}:00`, atr = t?.atr, nowH = t && !t.closed ? Math.floor(t.session.hour) : -1, usd = (x) => (atr ? `${nf(x * atr, 0)} $` : `${nf(x, 2)} ATR`);
  const A = s.asia, half = s.extremes.findIndex((e) => e.any >= 50);
  const lv = [...s.levels].filter((x) => x.n >= 60).sort((a, b) => b.brk - a.brk), clear = lv.filter((x) => Math.abs(x.brk - 50) > 2 * x.se);
  const F = { h9: 'A las 9:00', h14: 'A las 14:00', h17: 'A las 17:00' };
  const follow = (k) => forest(s.follow[k].filter((x) => x.n >= 20).map((x) => ({ k: x.label, sub: `${x.n} sesiones`, v: x.up, se: seOf(x.up, x.n) })), { l: 'siguió bajando', r: 'siguió subiendo', mid: '' });
  const tb = s.touch.buckets.filter((x) => x.n > 100);
  body.innerHTML = tramo(`<div class="grid">${panel('g-hrs', 'A qué hora se mueve', `parte del movimiento de un día, hora de Madrid`, 'c7', `<div class="chart" id="g-hrsc"></div><p class="nota">Las barras marcadas son las tres horas con más movimiento: los datos de EE. UU. de las 14:30 y la apertura de Nueva York.</p>`, 'Parte de la varianza de un día normal que cae en cada hora. Es el horario con el que el mapa de Hoy calcula cuánto queda: a las 18:00 ya ha pasado casi todo aunque falten cinco horas. En las semanas en que Europa y Estados Unidos no cambian la hora a la vez, el horario se corre una hora.')}
    ${panel('g-ext', 'Cuándo quedan hechos el máximo y el mínimo', '', 'c5', `${legend([{ label: 'Uno de los dos', color: 'var(--s1)' }, { label: 'Los dos', color: 'var(--s2)' }])}<div class="chart" id="g-extc"></div><p class="nota">A las ${hh(half)} la mitad de las sesiones ya tiene hecho su máximo o su mínimo del día.</p>`)}</div>`)
    + tramo(`<div class="grid">${panel('g-lvt', '¿Rompe o aguanta?', 'primera vez que se toca cada nivel en la sesión', 'c7', forest(lv.map((x) => ({ k: x.k, sub: `${x.n} casos`, v: x.brk, se: x.se })), { l: 'aguanta', r: 'rompe' }), 'Al tocar el nivel se mira qué pasa antes: que avance 0,25 ATR más allá (rompe) o que vuelva 0,25 ATR (aguanta). El punto es lo que ha pasado y la barra, el margen de error. Si la barra cruza el centro, no se puede distinguir de una moneda.')}
      <div class="c5 panel"><h2 style="font-size:1.25rem;margin-bottom:12px">Lo que se saca de esto</h2><p class="reading">${clear.length ? `Solo ${clear.map((x) => x.k.toLowerCase()).join(' y ')} se ${clear.length > 1 ? 'separan' : 'separa'} algo de una moneda, y con pocos casos.` : 'Ningún nivel clásico se separa de una moneda.'} <b>Operar una ruptura o un rebote solo porque el precio toca un máximo no da ventaja.</b> Los niveles sirven para poner el stop y el objetivo, no para decidir la dirección.</p>
      <h3 class="h3">El rango de Asia <span class="sub">de medianoche a las 9:00</span></h3><div class="ros" style="grid-template-columns:1fr 1fr">${ro('Se rompe', `${nf(100 - A.none, 0)} %`, 'de los días, por algún lado')}${ro('Por los dos lados', `${nf(A.both, 0)} %`, 'uno de cada cuatro: la primera ruptura engaña')}${ro('La primera se mantiene', `${nf(A.held, 0)} %`, `hasta el cierre, en ${A.first} días`)}${ro('Anchura típica', usd(A.width), atr ? 'con la volatilidad de ahora' : '')}</div></div></div>`, 'Qué hace en los niveles')
    + tramo(`<div class="grid">${panel('g-fol', 'Si lleva medio día subiendo, ¿sigue?', '', 'c7', `<div class="keyrow" role="group" aria-label="Hora" style="margin-bottom:18px">${Object.entries(F).map(([k, l], i) => `<button class="key sm" type="button" data-f="${k}" aria-pressed="${i === 1}">${l}</button>`).join('')}</div><div id="g-folc">${follow('h14')}</div><p class="nota">Cuántas veces el oro cerró por encima del precio que tenía a esa hora, según lo que llevaba hecho. 1σ es el movimiento normal hasta esa hora.</p>`, 'Se agrupan las sesiones por lo que llevaba hecho el oro a esa hora y se mira dónde cerró respecto a ese momento. Si el movimiento siguiera siempre, las subidas estarían muy a la derecha y las caídas muy a la izquierda.')}
      ${panel('g-tch', '¿Se cumple «se toca hoy»?', `${nf(s.touch.n, 0)} pruebas`, 'c5', `<table class="tbl"><thead><tr><th>Cuando decía</th><th class="num">Pasó</th><th class="num">Casos</th></tr></thead><tbody>${tb.map((b) => `<tr><td><span class="px-l">${nf(b.p, 0)} %</span></td><td class="num"><span class="px-l">${nf(b.real, 0)} %</span></td><td class="num">${nf(b.n, 0)}</td></tr>`).join('')}</tbody></table><p class="nota">Se probó a cuatro horas distintas y con niveles a 0,25, 0,5 y 1 ATR del precio. Cuanto más se parezcan las dos columnas, más se puede uno fiar del porcentaje que sale en Hoy.</p>`)}</div>`, 'Si el día sigue como empezó');
  const top = [...s.hours.share].sort((a, b) => b - a)[2];
  chart($('#g-hrsc'), { kind: 'bar', label: 'Parte del movimiento diario por hora', data: s.hours.share.map((v, h) => ({ x: hh(h), v, h, color: v >= top ? 'var(--s1)' : 'color-mix(in srgb, var(--s1) 42%, var(--fondo))' })), series: [{ key: 'v', label: 'Parte del día', color: 'var(--s1)' }], fmtY: (v) => nf(v, 0) + ' %', tip: (d) => `<div>De ${d.x} a ${hh(d.h + 1)}${d.h === nowH ? ' (ahora)' : ''}</div><div><b>${nf(d.v, 1)} %</b> del movimiento del día</div><div>Rango típico <b>${usd(s.hours.range[d.h])}</b></div>` });
  chart($('#g-extc'), { label: 'Sesiones con el máximo o el mínimo ya hechos a cada hora', data: s.extremes.map((e, h) => ({ x: hh(h), a: e.any, b: Math.max(0, e.hi + e.lo - e.any) })), series: [{ key: 'a', label: 'Uno de los dos', color: 'var(--s1)' }, { key: 'b', label: 'Los dos', color: 'var(--s2)' }], min: 0, max: 100, fmtY: (v) => nf(v, 0) + ' %' });
  $('#g-fol').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (!b) return; $$('[data-f]', body).forEach((x) => x.setAttribute('aria-pressed', String(x === b))); $('#g-folc').innerHTML = follow(b.dataset.f); });
}

// ---------- Quién lo mueve: a 270° dial from -100 to +100; lit segments run from 0 to the reading ----------
function vqDial(score, from) {
  const C = 200, rad = (a) => (a * Math.PI) / 180, pt = (r, a) => [C + r * Math.sin(rad(a)), C - r * Math.cos(rad(a))].map((v) => v.toFixed(1));
  const seg = (a0, a1) => { const [x0, y0] = pt(172, a0), [x1, y1] = pt(172, a1), [x2, y2] = pt(150, a1), [x3, y3] = pt(150, a0); return `M${x0} ${y0}A172 172 0 0 1 ${x1} ${y1}L${x2} ${y2}A150 150 0 0 0 ${x3} ${y3}Z`; };
  let h = '';
  for (let a = -135; a < 135; a += 5) {
    const v = ((a + 2.5) / 135) * 100, on = score > 0 ? v > 0 && v <= score + 2 : score < 0 ? v < 0 && v >= score - 2 : Math.abs(v) < 3;
    h += `<path d="${seg(a + 0.6, a + 4.4)}" class="vq-seg ${on ? (v > 0 ? 'on up' : v < 0 ? 'on down' : 'on') : ''}"/>`;
  }
  for (let v = -100; v <= 100; v += 10) {
    const a = (v / 100) * 135, [x1, y1] = pt(146, a), [x2, y2] = pt(v % 50 ? 140 : 134, a);
    h += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="vq-tick${v % 50 ? '' : ' major'}"/>`;
    if (!(v % 50)) { const [x, y] = pt(114, a); h += `<text x="${x}" y="${(+y + 5).toFixed(1)}" class="vq-lab">${v ? sgn(v, 0) : 0}</text>`; }
  }
  return `<svg viewBox="0 0 400 352" class="vq-dial" role="img" aria-label="Fuerza propia del oro: ${sgn(score, 0)} sobre 100">${h}
    <g class="vq-needle" style="transform:rotate(${from}deg)" data-to="${(score / 100) * 135}"><path d="M200 92 L206 200 L200 214 L194 200 Z"/></g>
    <circle cx="200" cy="200" r="11" class="vq-hub"/><circle cx="200" cy="200" r="3.5" class="vq-hub-in"/>
    <text x="200" y="338" class="vq-num ${dir(score)}">${score ? sgn(score, 0) : 0}</text></svg>`;
}
async function chVq(body, setRead) {
  let needleAt = -135, drawn = false;
  const draw = async () => {
    const [{ data: v }, m4] = await Promise.all([api('/api/m/vq'), mod('m4').then((j) => j.data).catch(() => null)]);
    if (!body.isConnected) return;
    const usd = (p) => (p / 100) * v.open, n = v.now, f = v.fit, own = Math.abs(n.own) >= Math.abs(n.dollar + n.rates), stable = Math.abs(v.early.bD - v.late.bD) < 0.5 * Math.abs(f.bD);
    setRead(`Hoy el oro ${n.total > 0 ? 'sube' : 'baja'} ${nf(Math.abs(n.total), 2)} %. ${own ? 'Lo mueve sobre todo el propio oro, no el dólar ni los tipos.' : 'Lo mueven sobre todo el dólar y los tipos: si se giran ellos, se gira el oro.'}`);
    const W = { 5: 'Una semana', 20: 'Un mes', 60: 'Un trimestre' }, mx = m4?.who ? Math.max(...m4.who.flatMap((w) => [w.total, w.rates, w.dollar, w.own].map(Math.abs))) : 1;
    const bar = (x, l) => `<div class="reparto-f"><span>${l}</span>${meter(x, mx)}<b class="${dir(x)}">${pc(x, 1)}</b></div>`;
    const html = [
      tramo(`<div class="grid">${panel('g-vq', 'Fuerza propia del oro', v.closed ? `sesión del ${dLabel(v.sessionDate)}` : `a las ${fTime.format(v.t * 1000)}`, 'c5', `<div class="vq-wrap">${vqDial(v.score, needleAt)}<div class="vq-band">${esc(v.band)}</div><p class="vq-sub">${v.score >= 5 ? 'Sube por su cuenta, más allá del dólar y los tipos' : v.score <= -5 ? 'Cae por su cuenta, más allá del dólar y los tipos' : 'Se mueve lo que le marcan el dólar y los tipos'}</p></div>`, 'De −100 a +100: lo que el oro ha subido o bajado hoy por su cuenta, después de quitar lo que explican el dólar y los tipos, medido contra un día normal (±100 es un día normal entero). No predice hacia dónde irá: dice quién ha empujado.')}
      ${panel('g-vqd', 'La sesión, parte a parte', 'dólares por onza desde la apertura', 'c7', `${legend([{ label: 'Total', color: 'var(--tinta)' }, { label: 'Dólar', color: 'var(--s2)' }, { label: 'Tipos', color: 'var(--s3)' }, { label: 'Propio del oro', color: 'var(--s1)' }])}<div class="chart tall" id="g-vqdc"></div>`)}</div>`),
      tramo(`<div class="grid">${m4?.who ? panel('g-who', 'En la semana, el mes y el trimestre', '', 'c8', `<div class="grid" style="gap:28px">${m4.who.map((w) => `<div class="c4"><h3 class="h3" style="margin-top:0">${W[w.n]}</h3><div class="reparto" style="gap:10px">${bar(w.dollar, 'Dólar')}${bar(w.rates, 'Tipo real')}${bar(w.own, 'Propio')}${bar(w.total, 'Total')}</div></div>`).join('')}</div><p class="nota" style="margin-top:18px">El dólar y el tipo real explican el ${nf(m4.whoR2 * 100, 0)} % del movimiento diario del oro en el último año. Lo propio puede ser bancos centrales, ETF, miedo o ventas forzadas.</p>`) : ''}
      ${panel('g-vqc', 'Cuánto explican hoy', `${nf(f.n, 0)} velas de 15 min`, 'c4', `<div class="ros" style="grid-template-columns:1fr 1fr">${ro('Dólar y tipos', `${nf(f.r2 * 100, 0)} %`, 'de cada movimiento')}${ro('Por +1 % del dólar', pc(f.bD, 1), `antes ${pc(v.early.bD, 1)}, ahora ${pc(v.late.bD, 1)}`, dir(f.bD))}</div><p class="nota">${f.r2 < 0.15 ? 'El oro va casi por libre.' : 'Merece la pena vigilarlos.'} ${stable ? 'La relación con el dólar se mantiene.' : 'La relación con el dólar ha cambiado en estos 60 días: fíate menos del reparto.'}</p>`, `Regresión de los movimientos de 15 minutos del oro sobre los del índice dólar y el futuro del bono a 10 años desde el ${dLabel(new Date(v.from * 1000).toISOString().slice(0, 10))}. Se compara la primera mitad del periodo con la segunda para ver si la relación aguanta.`)}</div>`)].join('');
    if (drawn) { const open = $$('.info[aria-expanded="true"]', body).length; if (open) return; } // someone is reading a note
    body.innerHTML = html;
    drawn = true;
    const nd = $('.vq-needle', body);
    nd.getBoundingClientRect(); // commit the start angle so the transition runs
    nd.style.transform = `rotate(${nd.dataset.to}deg)`;
    needleAt = +nd.dataset.to;
    chart($('#g-vqdc'), { label: 'Movimiento del oro en la sesión repartido entre dólar, tipos y propio', data: v.path.map((p) => ({ x: fTime.format(p.t * 1000), a: usd(p.total), b: usd(p.dollar), c: usd(p.rates), o: usd(p.own) })), series: [{ key: 'a', label: 'Total', color: 'var(--tinta)' }, { key: 'b', label: 'Dólar', color: 'var(--s2)' }, { key: 'c', label: 'Tipos', color: 'var(--s3)' }, { key: 'o', label: 'Propio', color: 'var(--s1)' }], fmtY: (y) => sgn(y, 0, ' $') });
  };
  await draw();
  clearInterval(chTimer);
  if (body.isConnected) chTimer = setInterval(() => !document.hidden && draw().catch(() => {}), 60e3);
}

// ---------- Proyección ----------
async function chProj(body, setRead) {
  const [{ data: q }, live] = await Promise.all([mod('quant'), mod('today').then((j) => j.data).catch(() => null)]);
  const P = live?.price ?? q.price, k = P / q.price, usd = (v) => nf(v, 0), fan = q.fan.map((f) => ({ h: f.h, p5: f.p5 * k, p25: f.p25 * k, p50: P, p75: f.p75 * k, p95: f.p95 * k })), at = (h) => fan[h - 1];
  const rng = (lo, hi) => `${usd(lo)} y ${usd(hi)} $`, m = at(20), chk = q.fanCheck, ok = (c) => Math.abs(c.in90 - 90) <= 4;
  setRead(`Dentro de un mes, 1 de cada 2 veces estará entre ${rng(m.p25, m.p75)} y 9 de cada 10 entre ${rng(m.p5, m.p95)}. Son distancias, no una dirección.`);
  const touch = (L, h) => pTouch(Math.log(L / P) * 100, q.sig[h - 1]), above = (L, h) => 100 * (1 - phi((Math.log(L / P) * 100) / q.sig[h - 1]));
  const step = (m.p95 - m.p5) / 12 > 60 ? 100 : 50, L = [];
  for (let v = Math.ceil(m.p95 / step) * step; v >= m.p5 - step / 2; v -= step) L.push(v);
  const bar = (v) => `padding-left:8px;background:linear-gradient(90deg, color-mix(in srgb, var(--s1) 26%, transparent) ${v.toFixed(0)}%, transparent ${v.toFixed(0)}%)`;
  const cut = L.findIndex((x) => x < P), nowRow = `<tr class="lv-now"><td>${nf(P, 1)}</td><td class="num" colspan="4" style="text-align:left">Precio ahora</td></tr>`;
  body.innerHTML = tramo(`<div class="grid">${panel('g-fan', 'Los dos últimos meses y el que viene', `volatilidad ${q.fanSource === 'GVZ' ? 'de las opciones (GVZ)' : 'del modelo GARCH'}`, 'c8', `${legend([{ label: 'Precio', color: 'var(--tinta)' }, { label: '1 de cada 2', color: 'color-mix(in srgb, var(--oro) 70%, var(--fondo))' }, { label: '9 de cada 10', color: 'color-mix(in srgb, var(--oro) 30%, var(--fondo))' }])}<div class="chart tall" id="g-fanc"></div>`, 'A la izquierda, los cierres de los últimos 2 meses. A la derecha, por dónde puede ir en las próximas 20 sesiones desde el precio de ahora. La línea discontinua es el centro, no una previsión: el abanico no apuesta por ninguna dirección.')}
      ${panel('g-hz', 'Cuánto se puede mover', '', 'c4', `<div class="ros" style="grid-template-columns:1fr;gap:18px">${[[1, 'En una sesión'], [5, 'En una semana'], [20, 'En un mes']].map(([h, t]) => ro(t, `±${usd((at(h).p75 - at(h).p25) / 2)} $`, `9 de cada 10 veces, entre ${rng(at(h).p5, at(h).p95)}`)).join('')}</div><div style="margin-top:22px">${contraste(`${nf(chk[1]?.in90 ?? chk[0].in90, 0)} %`, '', 'dentro de la banda que promete 90 %', chk.every(ok))}</div>`)}</div>`)
    + tramo(`<div class="grid">${panel('g-pmap', 'Llegar a un precio', 'desde el precio de ahora', 'c7', `<table class="tbl"><thead><tr><th>Precio</th><th class="num">Distancia</th><th>Lo toca en una semana</th><th>Lo toca en un mes</th><th>Acaba el mes por encima</th></tr></thead><tbody>${L.map((x, i) => (i === cut ? nowRow : '') + `<tr><td><span class="px-l">${usd(x)}</span></td><td class="num">${pc(((x - P) / P) * 100, 1)}</td>${[touch(x, 5), touch(x, 20), above(x, 20)].map((v) => `<td style="${bar(v)}"><b>${v < 1 ? '<1' : nf(v, 0)} %</b></td>`).join('')}</tr>`).join('')}${cut < 0 ? nowRow : ''}</tbody></table>`, 'Tocar un precio en algún momento, aunque luego vuelva, es casi el doble de probable que acabar más allá de él. Igual que el abanico, no supone ninguna dirección.')}
      <div class="c5 pila"><div class="panel"><h2 style="font-size:1.25rem;margin-bottom:14px">¿Y si va a…?</h2><label class="field">Precio<input id="g-what" inputmode="decimal" autocomplete="off" value="${usd(Math.round((P * 1.03) / 10) * 10)}"></label><div id="g-whato" aria-live="polite" style="margin-top:18px"></div></div>
      ${panel('g-chk', '¿Se cumplen las bandas?', `${nf(chk[0].n, 0)} días de prueba`, 'c12', `<table class="tbl"><thead><tr><th>Plazo</th><th class="num">Promete 90 %</th><th class="num">Promete 50 %</th></tr></thead><tbody>${chk.map((c) => `<tr><td>${c.h === 1 ? '1 sesión' : `${c.h} sesiones`}</td><td class="num"><b class="${ok(c) ? 'up' : 'caut'}">${nf(c.in90, 0)} %</b></td><td class="num">${nf(c.in50, 0)} %</td></tr>`).join('')}</tbody></table><p class="nota">${chk.every(ok) ? 'Aciertan lo que prometen en todos los plazos.' : `A ${chk.filter((c) => !ok(c)).map((c) => `${c.h} sesiones`).join(' y ')} la banda ${chk.find((c) => !ok(c)).in90 < 90 ? 'se ha quedado corta: deja margen' : 'ha sido más ancha de lo necesario'}.`} ${q.ar1.beats ? 'En dirección, un modelo AR(1) mejora algo al azar, pero poco.' : 'En dirección, ningún modelo probado mejora al azar; por eso el abanico es simétrico.'}</p>`, `Cada día desde ${dLabelY(q.fanFrom)} se dibujaron dos abanicos, uno con la volatilidad GARCH y otro con la de las opciones (GVZ), y se miró dónde acabó el precio. El que más se acerca a lo que promete dibuja esta página: ahora, ${q.fanSource}.`)}</div></div>`);
  const what = () => { const v = num($('#g-what').value); $('#g-whato').innerHTML = !(v > P * 0.3 && v < P * 3) ? '<p class="nota">Escribe un precio por onza en dólares.</p>' : `<div class="ros" style="grid-template-columns:1fr 1fr">${ro('Distancia', pc(((v - P) / P) * 100, 1), sgn(v - P, 0, ' $'))}${[[1, 'En una sesión'], [5, 'En una semana'], [20, 'En un mes']].map(([h, t]) => { const p = touch(v, h); return ro(t, `${p < 1 ? '<1' : nf(p, 0)} %`, 'de tocarlo'); }).join('')}</div>`; };
  $('#g-what').addEventListener('input', what); what();
  const recent = q.recent.slice(-40), pts = [...recent.map((r) => ({ x: dLabel(r.d), v: r.v * k })), { x: 'Ahora', v: P, p5: P, p25: P, p50: P, p75: P, p95: P }, ...fan.map((r) => ({ x: `+${r.h} ses.`, ...r }))];
  // past closes are futures; shift them by today's basis so the line meets the live spot
  if (live?.basis) recent.forEach((r, i) => (pts[i].v = r.v - live.basis));
  chart($('#g-fanc'), { label: 'Precio de los últimos 2 meses y abanico de las próximas 20 sesiones', data: pts, series: [{ key: 'v', label: 'Precio', color: 'var(--tinta)' }, { key: 'p50', label: 'Centro', color: 'var(--oro)', dash: true }], bands: [{ lo: 'p5', hi: 'p95', color: 'var(--oro)', alpha: 0.24 }, { lo: 'p25', hi: 'p75', color: 'var(--oro)', alpha: 0.42 }], fmtY: usd,
    tip: (d) => (d.h ? `<div>Dentro de ${d.h} ${d.h === 1 ? 'sesión' : 'sesiones'}</div><div>9 de cada 10, entre <b>${rng(d.p5, d.p95)}</b></div><div>1 de cada 2, entre <b>${rng(d.p25, d.p75)}</b></div>` : `<div>${esc(d.x)}</div><div><b>${usd(d.v)} $</b></div>`) });
}

// ---------- Precedentes: the 20 past days most like today, each a thread; hover one to follow it ----------
function threads(el, p, onPick) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), tip = Object.assign(document.createElement('div'), { className: 'tip' });
  el.replaceChildren(svg, tip);
  let hot = -1;
  const draw = () => {
    const W = el.clientWidth, H = el.clientHeight, PR = 62, PT = 14, PB = 24;
    if (!W) return;
    const all = p.list.flatMap((l) => l.path).concat(p.own).sort((a, b) => a - b), lo = all[Math.floor(all.length * 0.005)] - 1, hi = all[Math.ceil(all.length * 0.995) - 1] + 1;
    const x = (i) => (i / 40) * (W - PR), y = (v) => PT + ((hi - Math.max(lo, Math.min(hi, v))) / (hi - lo)) * (H - PT - PB), line = (a) => a.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
    const q = (i, z) => { const a = p.list.map((l) => l.path[i]).sort((m, n) => m - n), t = z * (a.length - 1), f = Math.floor(t); return a[f] + ((a[f + 1] ?? a[f]) - a[f]) * (t - f); }, fut = Array.from({ length: 21 }, (_, i) => i + 20);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('height', H);
    svg.innerHTML = ticks(lo, hi, 5).map((t) => `<line class="${Math.abs(t) < 1e-9 ? 'base-l' : 'grid-l'}" x1="0" x2="${W - PR}" y1="${y(t)}" y2="${y(t)}"/><text x="${W - PR + 8}" y="${y(t) + 4}">${sgn(t, 0, ' %') || '0 %'}</text>`).join('')
      + [[0, 'hace 3 meses', 'start'], [20, 'hoy', 'middle'], [27, 'un mes', 'middle'], [40, 'tres meses', 'end']].map(([i, t, a]) => `<text x="${x(i)}" y="${H - 5}" text-anchor="${a}" ${i === 20 ? 'style="fill:var(--tinta);font-weight:700"' : ''}>${t}</text>`).join('')
      + `<line class="base-l" x1="${x(20)}" x2="${x(20)}" y1="${PT}" y2="${H - PB}"/>`
      + `<path fill="var(--s1)" fill-opacity=".2" d="M${fut.map((i) => `${x(i).toFixed(1)},${y(q(i, 0.9)).toFixed(1)}`).join('L')}L${[...fut].reverse().map((i) => `${x(i).toFixed(1)},${y(q(i, 0.1)).toFixed(1)}`).join('L')}Z"/>`
      + p.list.map((l, i) => `<path class="hilo${i === hot ? ' on' : ''}" data-i="${i}" d="${line(l.path)}"/>`).join('')
      + `<path class="ln" stroke="var(--s1)" stroke-width="3" stroke-dasharray="7 5" d="${fut.map((i, k) => `${k ? 'L' : 'M'}${x(i).toFixed(1)},${y(q(i, 0.5)).toFixed(1)}`).join('')}"/><path class="ln" stroke="var(--tinta)" style="stroke-width:3.5" d="${line(p.own)}"/><circle cx="${x(20)}" cy="${y(0)}" r="6" fill="var(--tinta)" class="dot"/>`
      + p.list.map((l, i) => `<path class="hilo-hit" data-i="${i}" d="${line(l.path)}"/>`).join('');
  };
  const pick = (i) => { if (i === hot) return; hot = i; $$('.hilo', svg).forEach((h) => h.classList.toggle('on', +h.dataset.i === i)); onPick(i); };
  svg.addEventListener('pointerover', (e) => { const h = e.target.closest('.hilo-hit'); if (h) pick(+h.dataset.i); });
  svg.addEventListener('pointermove', (e) => {
    const l = p.list[hot], r = el.getBoundingClientRect();
    if (!l || !e.target.closest('.hilo-hit')) return tip.classList.remove('on');
    tip.innerHTML = `<div>${dLabelY(l.d)}, oro a ${nf(l.v, 0)} $</div><div>Un mes después <b>${pc(l.r20, 1)}</b></div><div>Tres meses después <b>${pc(l.r60, 1)}</b></div>`;
    tip.classList.add('on');
    tip.style.transform = `translate(${Math.min(Math.max(0, e.clientX - r.left - tip.offsetWidth / 2), r.width - tip.offsetWidth)}px, ${Math.max(0, e.clientY - r.top - tip.offsetHeight - 14)}px)`;
  });
  el.addEventListener('pointerleave', () => { tip.classList.remove('on'); pick(-1); });
  const o = new ResizeObserver(draw);
  o.observe(el);
  onLeave(() => o.disconnect());
  return pick;
}
async function chPrec(body, setRead) {
  const { data: p, reading } = await mod('prec');
  setRead(reading);
  const c20 = p.check?.find((c) => c.h === 20), c60 = p.check?.find((c) => c.h === 60), S = p.situations, plazo = { 5: 'una semana', 20: 'un mes', 60: 'tres meses' };
  const beats = c20 && c20.hit - c20.base > 2 * seOf(50, c20.n);
  body.innerHTML = tramo(`<div class="grid">${panel('g-th', 'Los 20 momentos más parecidos a hoy', `desde ${p.from.slice(0, 4)}, en la escala de volatilidad de ahora`, 'c8', `${legend([{ label: 'El oro ahora', color: 'var(--tinta)' }, { label: 'Cada precedente', color: 'var(--tinta-2)' }, { label: 'El del medio', color: 'var(--s1)', dash: true }, { label: '8 de cada 10', color: 'color-mix(in srgb, var(--s1) 35%, var(--fondo))' }])}<div class="chart tall" id="g-thc" role="img" aria-label="Recorrido del oro en los tres meses antes y después de los 20 días más parecidos a hoy"></div>`, 'Cada día desde 2001 se describe con seis medidas conocidas a su cierre: lo que se había movido en 5, 20, 60 y 250 sesiones, su volatilidad y la distancia al máximo del año. Se buscan los 20 más parecidos a hoy, separados al menos un mes, y se dibuja qué hizo el oro antes y después. Pasa el ratón por un hilo para seguirlo.')}
      <div class="c4 pila">${panel('g-ps', 'Qué pasó después', 'en esos 20 casos', 'c12', `<table class="tbl"><thead><tr><th></th><th class="num">Subió</th><th class="num">Un día cualquiera</th><th class="num">El del medio</th></tr></thead><tbody>${p.sum.map((s) => `<tr><td>${cap(plazo[s.h])}</td><td class="num"><span class="px-l">${nf(s.up, 0)} %</span></td><td class="num">${nf(s.baseUp, 0)} %</td><td class="num ${dir(s.med)}">${pc(s.med, 1)}</td></tr>`).join('')}</tbody></table>`)}
      ${c20 ? `<div class="panel"><h3 class="h3" style="margin-top:0">¿Sirve para acertar?</h3>${contraste(`${nf(c20.hit, 0)} %`, `${nf(c20.base, 0)} %`, 'de acierto a un mes', beats)}<p class="nota">${beats ? 'Mejora al azar' : 'No lo bastante'}: se repitió la búsqueda en ${c20.n} fechas desde 2012 usando solo lo que se sabía entonces, y con esos casos hacen falta unos ${nf(2 * seOf(50, c20.n), 0)} puntos de ventaja para descartar la suerte. A tres meses acertó el ${nf(c60?.hit, 0)} %${c60 && c60.hit < c60.base ? `, peor que el azar (${nf(c60.base, 0)} %)` : ''}. Úsalo para ver hasta dónde llegaron otros momentos así, no para elegir dirección.</p></div>` : ''}</div></div>`)
    + tramo(`<div class="grid">${panel('g-sit', 'Lo que cumple hoy el oro', 'y cuántas veces subió el mes siguiente', 'c6', `${forest([...S.list.map((s) => ({ k: s.label, sub: `${s.n} veces, media ${pc(s.mean, 1)}`, v: s.up, se: seOf(s.up, s.n) })), { k: 'Un mes cualquiera', sub: `${S.base.n} meses, media ${pc(S.base.mean, 1)}`, v: S.base.up, se: seOf(S.base.up, S.base.n) }], { l: 'bajó', r: 'subió', mid: '' })}<p class="nota">${S.list.some((s) => Math.abs(s.z) > 2) ? 'Alguna de estas situaciones se separa del mes cualquiera más de lo que explica la suerte.' : 'Ninguna se separa del mes cualquiera más de lo que explica la suerte.'}</p>`, 'Cada situación se cuenta una vez por episodio: todas las veces que empezó a cumplirse desde 2001 y qué hizo el oro en las 20 sesiones siguientes. La barra es el margen de error.')}
      ${panel('g-pl', 'Los veinte, uno a uno', '', 'c6', `<div style="max-height:460px;overflow:auto" tabindex="0" role="region" aria-label="Lista de precedentes"><table class="tbl"><thead><tr><th>Fecha</th><th class="num">Parecido</th><th class="num">Bajo su máximo</th><th class="num">Un mes</th><th class="num">Tres meses</th></tr></thead><tbody>${p.list.map((l, i) => `<tr data-i="${i}"><td>${dLabelY(l.d)}</td><td class="num">${nf(l.like, 0)} %</td><td class="num">${pc(l.dd, 0)}</td><td class="num ${dir(l.r20)}">${pc(l.r20, 1)}</td><td class="num ${dir(l.r60)}">${pc(l.r60, 1)}</td></tr>`).join('')}</tbody></table></div>`)}</div>`);
  const pick = threads($('#g-thc'), p, (i) => $$('#g-pl tr[data-i]').forEach((tr) => tr.classList.toggle('on', +tr.dataset.i === i)));
  $$('#g-pl tr[data-i]').forEach((tr) => { tr.onpointerenter = () => pick(+tr.dataset.i); tr.onpointerleave = () => pick(-1); });
}

// ---------- Volatilidad ----------
async function chVol(body, setRead) {
  const { data: q, reading } = await mod('quant');
  setRead(reading);
  const rk = ['Calma', 'Normal', 'Agitado'], ink = ['color-mix(in srgb, var(--s1) 22%, var(--fondo))', 'color-mix(in srgb, var(--s1) 58%, var(--fondo))', 'var(--s1)'], y4 = q.risk.y4;
  body.innerHTML = tramo(`<div class="grid">${panel('g-vol', 'Volatilidad anual', 'dos años', 'c8', `${legend([{ label: 'De 20 días', color: 'var(--s1)' }, { label: 'De 100 días', color: 'var(--s2)' }, { label: 'Prevista (GARCH)', color: 'var(--s3)', dash: true }])}<div class="chart tall" id="g-volc"></div>`)}
      ${panel('g-garch', 'Lo que espera cada uno', '', 'c4', `<div class="ros" style="grid-template-columns:1fr 1fr">${ro('El modelo, mañana', `${nf(q.garch.nextAnn, 1)} %`, `±${nf(q.garch.move1, 0)} $ en un día`)}${ro('Las opciones (GVZ)', `${nf(q.gvz, 1)} %`, q.gvz > q.garch.nextAnn ? 'esperan más' : 'esperan menos')}${ro('A largo plazo', `${nf(q.garch.longRunAnn, 1)} %`, 'su nivel habitual')}${ro('Un susto se olvida en', `${nf(q.garch.halfLife, 0)} días`, 'la mitad del efecto')}${ro('Asimetría', q.gjr.lr > 3.84 ? (q.gjr.g < 0 ? 'Subidas' : 'Caídas') : 'Ninguna', q.gjr.lr > 3.84 ? 'son las que más lo agitan' : 'subidas y caídas agitan igual')}${ro('Frente al año', `${nf(q.volPct, 0)} %`, 'de los días fueron más tranquilos')}</div>`, `GARCH(1,1) estima la volatilidad de mañana con la de hoy y el último susto: α ${nf(q.garch.a, 3)}, β ${nf(q.garch.b, 3)}, persistencia ${nf(q.garch.pers, 3)}. GJR añade asimetría: γ ${nf(q.gjr.g, 3)}, razón de verosimilitud ${nf(q.gjr.lr, 1)} (por encima de 3,84 es significativa). Ajuste por máxima verosimilitud con 10 años de datos.`)}</div>`)
    + tramo(`<div class="grid">${panel('g-hmm', 'En qué régimen está', 'un año, día a día', 'c6', `<div class="regime-strip" role="img" aria-label="Régimen de cada día del último año; hoy, ${rk[q.hmm.current].toLowerCase()}">${q.hmm.path.map((p) => `<i style="background:${ink[p.s]}" title="${dLabel(p.d)}: ${rk[p.s]}"></i>`).join('')}</div><div class="legend" style="margin:10px 0 18px">${rk.map((n, i) => `<span><i style="background:${ink[i]};height:10px"></i>${n}</span>`).join('')}</div>
      <table class="tbl"><thead><tr><th>Régimen</th><th class="num">Hoy</th><th class="num">Volatilidad anual</th><th class="num">Suele durar</th></tr></thead><tbody>${q.hmm.states.map((s, i) => `<tr ${i === q.hmm.current ? 'class="lv-now"' : ''}><td>${s.name}</td><td class="num">${nf(s.p * 100, 0)} %</td><td class="num">${nf(s.sd * Math.sqrt(252), 0)} %</td><td class="num">${nf(s.days, 0)} días</td></tr>`).join('')}</tbody></table>`, 'Un modelo oculto de Markov agrupa los días de 6 años en tres estados por su volatilidad y estima cuánto suele durar cada uno. La franja es el estado más probable de cada día.')}
      ${panel('g-hist', 'Cómo son sus días', '4 años de movimientos diarios', 'c6', `${legend([{ label: 'Días', color: 'var(--s1)' }, { label: 'Si fuera una campana', color: 'var(--tinta-2)', dash: true }])}<div class="chart" id="g-histc"></div><p class="nota">${y4.kurt > 1 ? 'Más días muy tranquilos y más días extremos de lo que dice la campana.' : 'Se parece bastante a una campana.'} Asimetría ${nf(y4.skew, 2)}, curtosis ${nf(y4.kurt, 1)}.</p>`)}</div>`);
  chart($('#g-volc'), { label: 'Volatilidad anualizada del oro', data: q.vol.map((v) => ({ x: v.d, a: v.rv20, b: v.rv100, c: v.garch })), series: [{ key: 'a', label: 'De 20 días', color: 'var(--s1)' }, { key: 'b', label: 'De 100 días', color: 'var(--s2)' }, { key: 'c', label: 'GARCH', color: 'var(--s3)', dash: true }], fmtY: (v) => nf(v, 0) + ' %', fmtX: dLabelY });
  chart($('#g-histc'), { kind: 'bar', label: 'Días por tamaño del movimiento', data: q.hist.map((h) => ({ x: h.x, n: h.n, normal: h.normal })), series: [{ key: 'n', label: 'Días', color: 'var(--s1)' }, { key: 'normal', label: 'Campana', color: 'var(--tinta-2)', dash: true }], fmtY: (v) => nf(v, 0), fmtX: (x) => pc(x, 1), pr: 40 });
}

// ---------- Riesgo ----------
async function chRisk(body, setRead) {
  const [{ data: q }, pr] = await Promise.all([mod('quant'), mod('prec').then((j) => j.data).catch(() => null)]);
  const y1 = q.risk.y1, y4 = q.risk.y4, $oz = (v) => `${nf((v / 100) * q.price, 0)} $`, F = pr?.falls ?? [], live = F.find((f) => !f.end), past = F.filter((f) => f.end).sort((a, b) => a.depth - b.depth), worse = live ? past.filter((f) => f.depth < live.depth).length : 0;
  const rank = ['la mayor', 'la segunda mayor', 'la tercera mayor', 'la cuarta mayor', 'la quinta mayor'][worse] ?? 'una más de las grandes';
  setRead(live ? `La caída de ahora llegó al ${nf(Math.abs(live.depth), 0)} % desde el máximo del ${dLabelY(live.from)}: es ${rank} desde 2000. El oro está a un ${nf(Math.abs(q.dd.current), 0)} % de ese máximo.` : `El oro está a un ${nf(Math.abs(q.dd.current), 0)} % de su máximo de tres años.`);
  const mx = Math.max(...F.map((f) => Math.abs(f.depth)), 1), yr = (d) => d.slice(0, 4), ses = (n) => (n > 60 ? `${nf(n / 21, 0)} meses` : `${n} sesiones`);
  const back = past.map((f) => f.total - f.down).sort((a, b) => a - b), med = back[Math.floor(back.length / 2)];
  body.innerHTML = tramo(`<div class="grid">${F.length ? panel('g-falls', 'Las grandes caídas desde 2000', 'más de un 10 % desde un máximo', 'c7', `<div class="caidas">${[...F].sort((a, b) => a.depth - b.depth).map((f) => `<div class="caida${f.end ? '' : ' hoy'}"><span>${yr(f.from) === yr(f.low) ? yr(f.from) : `${yr(f.from)}–${yr(f.low).slice(2)}`}${f.end ? '' : ' <b>ahora</b>'}</span><div><div class="v" style="width:${((Math.abs(f.depth) / mx) * 100).toFixed(1)}%">${pc(f.depth, 0)}</div><span class="sub">${ses(f.down)} bajando, desde ${nf(f.peak, 0)} $${f.end ? `, y ${ses(f.total - f.down)} en recuperarlo` : '; aún sin recuperar'}</span></div></div>`).join('')}</div>${med ? `<p class="nota">La mitad de las veces tardó más de ${ses(med)} en volver al máximo desde el suelo. Son ${past.length} casos: da una idea, no una cuenta atrás.</p>` : ''}`, 'Con cierres diarios del futuro. Una caída empieza en un máximo y acaba cuando se supera; la profundidad se mide hasta el cierre más bajo.') : ''}
      ${panel('g-dd', 'A qué distancia está del máximo', 'tres años', 'c5', '<div class="chart tall" id="g-ddc"></div>')}</div>`)
    + tramo(`<div class="grid">${panel('g-var', 'Cuánto se pierde en un mal día', '', 'c7', `<table class="tbl"><thead><tr><th></th><th class="num">Último año</th><th class="num">4 años</th><th class="num">Por onza hoy</th></tr></thead><tbody>${[['Uno de cada 20 días pierde más de', 'var95'], ['Media de esos días', 'es95'], ['Uno de cada 100 días pierde más de', 'var99'], ['Media de esos días', 'es99']].map(([l, k]) => `<tr><td>${l}</td><td class="num">${pc(-y1[k], 1)}</td><td class="num">${pc(-y4[k], 1)}</td><td class="num"><span class="px-l">${$oz(y1[k])}</span></td></tr>`).join('')}</tbody></table><p class="nota">Los dólares por onza usan el último año, que es el que se parece a lo que hay ahora.</p>`, 'Es lo que en los manuales se llama VaR (la pérdida que solo se supera ese porcentaje de días) y ES (la media de las pérdidas en esos días), con los movimientos reales, sin suponer una campana.')}
      ${panel('g-sh', 'Lo que pagó por ese riesgo', '', 'c5', `<div class="ros" style="grid-template-columns:1fr 1fr">${ro('Sharpe, último año', nf(y1.sharpe, 2), '', dir(y1.sharpe))}${ro('Sharpe, 4 años', nf(y4.sharpe, 2), '', dir(y4.sharpe))}${ro('Sortino, último año', nf(y1.sortino, 2), 'solo cuenta las caídas', dir(y1.sortino))}${ro('Sortino, 4 años', nf(y4.sortino, 2), '', dir(y4.sortino))}</div><p class="nota">Rentabilidad por unidad de riesgo. Por encima de 1 es bueno; por debajo de 0 perdió dinero.</p>`)}</div>`);
  chart($('#g-ddc'), { label: 'Distancia del oro a su máximo', data: q.dd.series.map((p) => ({ x: p.d, v: p.v, z: 0 })), series: [{ key: 'v', label: 'Desde el máximo', color: 'var(--down)' }], bands: [{ lo: 'v', hi: 'z', color: 'var(--down)', alpha: 0.18 }], fmtY: (v) => nf(v, 0) + ' %', fmtX: dLabelY, max: 0 });
}

// ---------- Posición ----------
async function chPos(body, setRead) {
  const [{ data: m5, reading: r5 }, cot] = await Promise.all([mod('m5'), api('/api/cot').then((j) => j.data).catch(() => null)]);
  setRead(`${cot ? `Los fondos ${cot.change.mm >= 0 ? 'añadieron' : 'quitaron'} ${nf(Math.abs(cot.change.mm), 0)} contratos en la última semana y tienen el ${nf(cot.pctOi.mm, 0)} % del interés abierto. ` : ''}${r5}`);
  body.innerHTML = tramo(`<div class="grid">${panel('g-cot', 'Futuros: quién está comprado', cot ? `informe del ${dLabel(cot.date)}` : '', 'c7', `<div class="ros" style="margin-bottom:22px">${ro('Fondos', nf(cot?.last.mm, 0), `${sgn(cot?.change.mm, 0)} en la semana`)}${ro('Bancos', nf(cot?.last.swap, 0), `${sgn(cot?.change.swap, 0)} en la semana`)}${ro('Productores', nf(cot?.last.prod, 0), `${sgn(cot?.change.prod, 0)} en la semana`)}${ro('Fondos en 3 años', `${nf(cot?.index.mm156, 0)} de 100`, '0 es su mínimo y 100 su máximo')}</div>${legend([{ label: 'Fondos', color: 'var(--s1)' }, { label: 'Bancos', color: 'var(--s2)' }, { label: 'Productores', color: 'var(--s3)' }])}<div class="chart tall" id="g-cotc"></div>`, 'Posición neta (comprados menos vendidos) en contratos, del informe semanal COT. Fondos: Managed Money, siguen tendencias. Bancos: swap dealers, cubren lo que venden a sus clientes y casi siempre están vendidos. Productores: mineras y refinerías. Es contexto: leer los extremos de los fondos a la contra perdía dinero en los dos periodos de prueba, así que no puntúa en la balanza.')}
    ${panel('g-gld', 'Oro guardado en el ETF GLD', '', 'c5', `<div class="ros" style="margin-bottom:22px;grid-template-columns:repeat(3,1fr)">${ro('Toneladas', nf(m5.tonnes, 0))}${ro('En una semana', sgn(m5.d5, 1, ' t'), '', dir(m5.d5))}${ro('En un mes', sgn(m5.d20, 1, ' t'), '', dir(m5.d20))}</div><div class="chart tall" id="g-gldc"></div>`, 'Toneladas del SPDR Gold Shares, el mayor ETF de oro. Es solo una parte de la demanda: no incluye IAU ni los ETF asiáticos y europeos. En la prueba es el único factor que ha ganado al azar a un mes en los dos periodos, con pocas ventanas.')}</div>`);
  if (cot) chart($('#g-cotc'), { label: 'Posición neta en el oro por tipo de operador', data: cot.history.slice(-156).map((h) => ({ x: h.date, a: h.mm, b: h.swap, c: h.prod })), series: [{ key: 'a', label: 'Fondos', color: 'var(--s1)' }, { key: 'b', label: 'Bancos', color: 'var(--s2)' }, { key: 'c', label: 'Productores', color: 'var(--s3)' }], fmtY: (v) => nf(v / 1000, 0) + ' mil', fmtX: dLabelY, pr: 68 });
  if (m5.series) chart($('#g-gldc'), { label: 'Toneladas de oro en GLD', data: m5.series.map((p) => ({ x: p.d, v: p.v })), series: [{ key: 'v', label: 'Toneladas', color: 'var(--s1)' }], fmtY: (v) => nf(v, 0) + ' t', fmtX: dLabelY, pr: 66 });
}

// ---------- Macro ----------
async function chMacro(body, setRead) {
  const [{ data: m6, reading: r6 }, { data: m2, reading: r2 }, { data: m7, reading: r7 }] = await Promise.all(['m6', 'm2', 'm7'].map(mod));
  setRead(`${r2} ${r7}`);
  body.innerHTML = tramo(`<div class="grid">${panel('g-m6', 'Tipos de interés', '', 'c6', `<p class="reading">${esc(r6)}</p><table class="tbl"><thead><tr><th>Plazo</th><th class="num">Hoy</th><th class="num">Hace un mes</th><th class="num">Hace un año</th></tr></thead><tbody>${m6.curve.map((c) => `<tr><td>${c.k}</td><td class="num"><b>${nf(c.now, 2)} %</b></td><td class="num">${nf(c.m1, 2)} %</td><td class="num">${nf(c.y1, 2)} %</td></tr>`).join('')}</tbody></table>`)}
      <div class="c6 pila">${panel('g-real', 'Lo que compite con el oro', '', '', `<div class="ros">${ro('Tipo real a 10 años', `${nf(m6.real, 2)} %`, 'el rival del oro')}${ro('Inflación que se espera', `${nf(m6.be, 2)} %`, 'media a 10 años')}${ro('Liquidez de la Fed', `${nf(m6.liq?.at(-1)?.v, 2)} bill. $`, `${sgn((m6.liq4 ?? 0) * 1000, 0, ' mm $')} en 4 semanas`)}</div>`)}${m6.path?.length ? panel('g-fed', 'Lo que se espera de la Fed', 'según los futuros', '', `<table class="tbl"><thead><tr><th>Reunión</th><th class="num">Tipo esperado</th><th class="num">Cambio</th><th class="num">Probabilidad</th></tr></thead><tbody>${m6.path.map((p) => `<tr><td>${dLabelY(p.meeting)}</td><td class="num"><b>${nf(p.rate, 2)} %</b></td><td class="num">${sgn(p.change * 100, 0, ' pb')}</td><td class="num">${p.change < 0 ? `${nf(p.cutProb, 0)} % de bajada` : `${nf(p.hikeProb, 0)} % de subida`}</td></tr>`).join('')}</tbody></table><p class="nota">Calculado con los futuros ZQ del mes siguiente a cada reunión. Compáralo con CME FedWatch antes de fiarte.</p>`) : ''}</div></div>`)
    + tramo(`<div class="grid">${panel('g-m2', 'Apetito por el riesgo', esc(m2.label), 'c6', `<table class="tbl"><tbody>${m2.parts.map((p) => `<tr><td>${esc(p.k)}<span class="sub">${esc(p.why)}</span></td><td class="num">${p.v == null ? '—' : nf(p.v, 2)}</td><td class="num ${dir(p.vote)}">${p.vote > 0 ? 'busca riesgo' : p.vote < 0 ? 'se refugia' : 'neutro'}</td></tr>`).join('')}</tbody></table>`)}${panel('g-m7', 'Fuerza de las divisas', 'última semana', 'c6', '<div class="chart" id="g-fx"></div>')}</div>`);
  chart($('#g-fx'), { kind: 'bar', diverging: true, label: 'Fuerza relativa de las divisas en la semana', data: m7.strength.w1.map((s) => ({ x: s.cur, v: s.v })), series: [{ key: 'v', label: 'Fuerza', color: 'var(--s1)' }], fmtY: (v) => pc(v, 1) });
}

// ---------- Relaciones ----------
async function chRel(body, setRead) {
  const [{ data: m4, reading: r4 }, { data: m13, reading: r13 }, m3] = await Promise.all([mod('m4'), mod('m13'), mod('m3').catch(() => null)]);
  setRead(r4);
  const B = m4.betas, c3 = m3?.data, was = (k) => `hace 3 meses ${pc(B.prev[k], 1)}, hace un año ${pc(B.year[k], 1)}`;
  body.innerHTML = tramo(`<div class="grid">${panel('g-fv', 'Cuánto le afectan los tipos y el dólar', '60 sesiones', 'c7', `<div class="ros" style="margin-bottom:20px;grid-template-columns:repeat(auto-fit,minmax(180px,1fr))">${ro('Por +10 pb de tipo real', pc(B.now.ry10, 2), was('ry10'), dir(B.now.ry10))}${ro('Por +1 % del dólar', pc(B.now.dxy, 2), was('dxy'), dir(B.now.dxy))}${ro('Lo que explican', `${nf(B.now.r2 * 100, 0)} %`, B.now.r2 < 0.1 ? 'casi nada: ahora el oro va por libre' : 'del movimiento diario')}</div>${legend([{ label: 'Por +10 pb de tipo real', color: 'var(--s2)' }, { label: 'Por +1 % del dólar', color: 'var(--s3)' }])}<div class="chart" id="g-fvc"></div>`, 'Regresión de los movimientos diarios del oro sobre los del tipo real a 10 años y los del dólar, en ventanas de 60 sesiones. Sirve para hacer cuentas: si un dato sube los tipos reales 15 pb, el oro debería moverse 1,5 veces la primera cifra. Si cambia de signo, la relación se ha roto.')}
      ${panel('g-cur', '¿Es el dólar o es el oro?', 'hoy, en cuatro divisas', 'c5', c3 ? `<p class="reading">${esc(c3.own)}</p><div class="ros" style="grid-template-columns:1fr 1fr">${[['USD', 'En dólares'], ['EUR', 'En euros'], ['JPY', 'En yenes'], ['CNY', 'En yuanes']].map(([k, l]) => ro(l, pc(c3.inCur[k], 2), '', dir(c3.inCur[k]))).join('')}${c3.goldSilver ? ro('Onzas de plata por una de oro', nf(c3.goldSilver, 1), c3.gsr ? `este año, entre ${nf(c3.gsr.min, 0)} y ${nf(c3.gsr.max, 0)}` : '') : ''}</div>` : '<p class="empty">Ahora no llegan las divisas.</p>')}</div>`)
    + tramo(`<div class="grid">${panel('g-cm', 'Quién se mueve con quién', 'correlación de 60 sesiones', 'c7', corrTable(m13.corr.labels, m13.corr.m60), 'De −1 a +1: cerca de +1 se mueven juntos, cerca de −1 al revés y cerca de 0 cada uno por su lado.')}${panel('g-sea', 'El oro por meses', 'media de unos 20 años', 'c5', `<div class="chart" id="g-seac"></div><p class="nota">${esc(r13)} Con unos 20 años por mes es orientativo: en la prueba no ayudó a acertar y no puntúa en la balanza.</p>`)}</div>`);
  chart($('#g-fvc'), { label: 'Sensibilidad del oro al tipo real y al dólar, ventanas de 60 sesiones', data: m4.betaSeries.map((p) => ({ x: p.d, a: p.ry10, b: p.dxy })), series: [{ key: 'a', label: 'Por +10 pb de tipo real', color: 'var(--s2)' }, { key: 'b', label: 'Por +1 % del dólar', color: 'var(--s3)' }], fmtY: (v) => pc(v, 1), fmtX: dLabelY, pr: 62 });
  seasonChart($('#g-seac'), m13.monthly);
}
