'use strict';
// Aureo front: helpers, SVG charts, router and the pages around gold (Mercados, Agenda, Diario, Método).
// Hoy lives in hoy.js and the Oro chapters in oro.js; the three share this global scope. Colours are the
// tokens of styles.css, so the colour-blind palette repaints everything.

// ---------- helpers ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem('lg.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('lg.' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};
const TZ = 'Europe/Madrid';
const nfc = {}, MINUS = '−';
const nf = (v, d = 2) => (v == null || !isFinite(v) ? '—' : (nfc[d] ??= new Intl.NumberFormat('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' })).format(v).replace('-', MINUS));
const sgn = (v, d = 2, suf = '') => { if (v == null || !isFinite(v)) return '—'; const r = +v.toFixed(d); return `${r > 0 ? '+' : r < 0 ? MINUS : ''}${nf(Math.abs(v), d)}${suf}`; };
const pc = (v, d = 2) => sgn(v, d, ' %');
const dir = (v) => (v > 0 ? 'up' : v < 0 ? 'down' : 'dim');
const pxd = (v) => (Math.abs(v) >= 1000 ? 1 : Math.abs(v) >= 10 ? 2 : 4);
const px = (v) => nf(v, pxd(v));
const fTime = new Intl.DateTimeFormat('es-ES', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false });
const fDay = new Intl.DateTimeFormat('es-ES', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' });
const fShort = new Intl.DateTimeFormat('es-ES', { timeZone: TZ, day: 'numeric', month: 'short' });
const fLong = new Intl.DateTimeFormat('es-ES', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric' });
const dayKey = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(t);
const dLabel = (d) => fShort.format(new Date(d + 'T12:00:00Z'));
const dLabelY = (d) => fLong.format(new Date(d + 'T12:00:00Z'));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const ago = (t) => { const m = Math.round((Date.now() - t) / 6e4); return m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} d`; };
const until = (t) => { const s = Math.max(0, Math.round((t - Date.now()) / 1000)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min ${String(x).padStart(2, '0')} s`; };
const css = (v, el = document.documentElement) => getComputedStyle(el).getPropertyValue(v).trim();
const ic = (n) => `<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// what people type: 3650,5 · 3.650,5 · 3650.5 · 3.650
const num = (s) => { s = String(s ?? '').trim(); if (!s) return null; s = s.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s; const v = Number(s); return isFinite(v) ? v : null; };
// driftless walk: share of cases that end below z deviations, and that touch a price d away at some point with deviation s
const phi = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), p = 0.3989423 * Math.exp((-z * z) / 2) * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
const pTouch = (d, s) => (s > 0 ? Math.min(100, 200 * (1 - phi(Math.abs(d) / s))) : 0);
const MONTHS = 'Ene Feb Mar Abr May Jun Jul Ago Sep Oct Nov Dic'.split(' ');
const ES_EVENTS = {
  'Core CPI m/m': 'IPC subyacente m/m', 'CPI m/m': 'IPC m/m', 'CPI y/y': 'IPC a/a', 'Core CPI y/y': 'IPC subyacente a/a', 'Non-Farm Employment Change': 'Nóminas no agrícolas', 'Unemployment Rate': 'Tasa de paro',
  'Unemployment Claims': 'Peticiones de desempleo', 'Retail Sales m/m': 'Ventas minoristas m/m', 'Core Retail Sales m/m': 'Ventas minoristas subyacentes m/m', 'PPI m/m': 'IPP m/m', 'Core PPI m/m': 'IPP subyacente m/m',
  'Federal Funds Rate': 'Tipo de la Fed', 'FOMC Statement': 'Comunicado del FOMC', 'FOMC Press Conference': 'Rueda de prensa del FOMC', 'FOMC Meeting Minutes': 'Actas del FOMC', 'Core PCE Price Index m/m': 'PCE subyacente m/m',
  'Advance GDP q/q': 'PIB avance t/t', 'Prelim GDP q/q': 'PIB preliminar t/t', 'Final GDP q/q': 'PIB final t/t', 'GDP q/q': 'PIB t/t', 'ISM Manufacturing PMI': 'ISM manufacturero', 'ISM Services PMI': 'ISM servicios',
  'JOLTS Job Openings': 'Ofertas de empleo JOLTS', 'ADP Non-Farm Employment Change': 'Empleo ADP', 'Prelim UoM Inflation Expectations': 'Inflación esperada Univ. Michigan (prel.)', 'Prelim UoM Consumer Sentiment': 'Confianza Univ. Michigan (prel.)', 'Main Refinancing Rate': 'Tipo del BCE',
  'Monetary Policy Statement': 'Comunicado de política monetaria', 'Philly Fed Manufacturing Index': 'Índice manufacturero de Filadelfia', 'Empire State Manufacturing Index': 'Índice manufacturero de Nueva York',
  'Building Permits': 'Permisos de construcción', 'Housing Starts': 'Viviendas iniciadas', 'Existing Home Sales': 'Venta de viviendas usadas', 'New Home Sales': 'Venta de viviendas nuevas', 'Durable Goods Orders m/m': 'Pedidos de bienes duraderos m/m',
  'Trade Balance': 'Balanza comercial', 'Flash Manufacturing PMI': 'PMI manufacturero (avance)', 'Flash Services PMI': 'PMI de servicios (avance)', 'Crude Oil Inventories': 'Inventarios de crudo',
  'Industrial Production m/m': 'Producción industrial m/m', 'Average Hourly Earnings m/m': 'Salario por hora m/m', 'German ZEW Economic Sentiment': 'ZEW alemán', 'CPI Flash Estimate y/y': 'IPC zona euro (avance) a/a',
};
const evName = (t) => ES_EVENTS[t] ?? t.replace(/^(.*) Speaks$/, 'Habla $1').replace('Fed Chairman', 'el presidente de la Fed').replace('Fed Chair', 'el presidente de la Fed').replace('ECB President', 'la presidenta del BCE');

// ---------- data ----------
function setLive(ok, t) {
  const l = $('#live'), old = ok && Date.now() - t > 20 * 6e4;
  l.className = `age ${ok && !old ? 'ok' : 'old'}`;
  l.textContent = ok ? `Datos de las ${fTime.format(t)}` : 'Sin conexión';
}
// '' on Cloudflare, '/aureo' when served from a subfolder (GitHub Pages): app paths stay '/oro', URLs get the prefix
const BASE = new URL('.', document.currentScript?.src ?? location.href).pathname.replace(/\/$/, '');
async function api(path, opts) {
  let r;
  try { r = await fetch(BASE + path, opts); } catch { setLive(false); throw new Error('sin conexión'); }
  const j = await r.json().catch(() => ({ ok: false, error: `HTTP ${r.status}` }));
  if (!j.ok) throw Object.assign(new Error(j.error || `HTTP ${r.status}`), { status: r.status });
  if (j.at) setLive(true, j.at);
  return j;
}
const post = (path, body) => api(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const modCache = new Map();
const mod = (id) => { if (!modCache.has(id) || Date.now() - modCache.get(id).t > 60e3) modCache.set(id, { t: Date.now(), p: api(`/api/m/${id}`).catch((e) => { modCache.delete(id); throw e; }) }); return modCache.get(id).p; };

// ---------- page lifecycle ----------
let cleanups = [];
const onLeave = (fn) => cleanups.push(fn);
const every = (ms, fn) => { const id = setInterval(() => !document.hidden && fn(), ms); onLeave(() => clearInterval(id)); };

const help = (text) => `<button class="info" type="button" data-how aria-expanded="false" aria-label="Cómo leer esto" title="Cómo leer esto">${ic('info')}</button><div class="help" hidden>${text}</div>`;
document.getElementById('b-saltar')?.addEventListener('click', () => $('#view').focus());
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-how]');
  if (!b) return;
  const p = b.nextElementSibling;
  p.hidden = !p.hidden;
  b.setAttribute('aria-expanded', String(!p.hidden));
});
// building blocks: page head, chapter, titled panel, figure, hallmark
const cabeza = (h1, p = '', right = '', extra = '') => `<section class="cabeza"><div class="ancho"><div class="fila"><div>${h1 ? `<h1>${h1}</h1>` : ''}${p}</div>${right}</div>${extra}</div></section>`;
const tramo = (body, h2 = '', p = '', aside = '', how = '') => `<section class="cap"><div class="ancho">${h2 ? `<div class="cap-h${how ? ' con-info' : ''}"><div><h2>${h2}</h2>${p ? `<p>${p}</p>` : ''}</div>${aside}${how ? help(how) : ''}</div>` : ''}${body}</div></section>`;
const panel = (id, title, aside = '', cls = 'c12', body = '<div class="skeleton"></div>', how = '', h = 'h2') =>
  `<section class="panel ${cls}" id="${id}" aria-labelledby="${id}-h"><div class="panel-h"><${h} id="${id}-h">${title}</${h}><span class="aside">${aside}</span></div>${how ? help(how) : ''}<div class="pb">${body}</div></section>`;
const fill = (id, html) => { const el = document.getElementById(id); if (el) $('.pb', el).innerHTML = html; return el; };
const fail = (id, e) => fill(id, `<p class="err">No se pudo cargar: ${esc(e.message)}. Se vuelve a intentar en un minuto.</p>`);
const ro = (label, value, small = '', cls = '') => `<div class="ro"><span>${label}</span><b class="${cls}">${value}</b>${small ? `<small>${small}</small>` : ''}</div>`;
// the hallmark: what was measured, against chance; green rim only when it beats chance
const contraste = (hit, base, what, ok = false) => `<span class="contraste${ok ? ' vale' : ''}"><b>${hit}</b><span>${what}${base ? `, al azar ${base}` : ''}</span></span>`;

// ---------- SVG charts ----------
function niceStep(raw) { const p = 10 ** Math.floor(Math.log10(raw)); const m = raw / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; }
function ticks(min, max, n = 4) { const st = niceStep((max - min) / n || 1); const out = []; for (let v = Math.ceil(min / st) * st; v <= max + 1e-9; v += st) out.push(v); return out; }
const legend = (series) => (series.length > 1 ? `<div class="legend">${series.map((s) => `<span><i class="${s.dash ? 'dash' : ''}" style="background:${s.color};color:${s.color}"></i>${esc(s.label)}</span>`).join('')}</div>` : '');
const roundedBar = (x, y0, y, w, r) => {
  const h = Math.abs(y - y0), rr = Math.min(r, h, w / 2), up = y < y0;
  if (h < 0.5) return `M${x},${y0}h${w}`;
  return up
    ? `M${x},${y0}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y0}Z`
    : `M${x},${y0}V${y - rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y - rr}V${y0}Z`;
};

// data: [{x, ...}]; series: [{key,label,color,dash}]; bands: [{lo,hi,color,alpha}]; kind 'line' | 'bar'
function chart(el, o) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const tip = Object.assign(document.createElement('div'), { className: 'tip' });
  const sr = document.createElement('table'), srBox = Object.assign(document.createElement('div'), { className: 'sr' });
  srBox.append(sr); svg.setAttribute('aria-hidden', 'true');
  el.replaceChildren(svg, tip, srBox);
  el.tabIndex = 0;
  el.setAttribute('role', 'group'); // not img: the values table inside must reach screen readers
  if (o.label) el.setAttribute('aria-label', o.label + '. Flechas para recorrer los valores.');
  const data = o.data, series = o.series, kind = o.kind ?? 'line', bands = o.bands ?? [], marks = o.marks ?? [];
  const fmtY = o.fmtY ?? ((v) => nf(v, 2)), fmtX = o.fmtX ?? ((x) => x);
  const PL = 4, PR = o.pr ?? 58, PT = 10, PB = 22;
  let sx, sy, W, H, idx = -1;
  sr.innerHTML = `<tr><th>Fecha</th>${series.map((s) => `<th>${esc(s.label)}</th>`).join('')}</tr>` + data.slice(-24).map((d) => `<tr><td>${esc(fmtX(d.x))}</td>${series.map((s) => `<td>${esc(fmtY(d[s.key]))}</td>`).join('')}</tr>`).join('');
  function draw() {
    W = el.clientWidth; H = el.clientHeight;
    if (!W || !data.length) return;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('height', H);
    const ys = data.flatMap((d) => [...series.map((s) => d[s.key]), ...bands.flatMap((b) => [d[b.lo], d[b.hi]])]).concat(marks.map((m) => m.y)).filter((v) => v != null && isFinite(v));
    let min = Math.min(...ys), max = Math.max(...ys);
    if (o.zero || kind === 'bar') { min = Math.min(0, min); max = Math.max(0, max); }
    if (o.min != null) min = o.min;
    if (o.max != null) max = o.max;
    const pad = (max - min) * 0.06 || 1;
    if (o.min == null && !(kind === 'bar' && min === 0)) min -= pad;
    if (o.max == null) max += pad;
    const iw = W - PL - PR, ih = H - PT - PB, n = data.length;
    sx = (i) => PL + (kind === 'bar' ? ((i + 0.5) / n) * iw : n === 1 ? iw / 2 : (i / (n - 1)) * iw);
    sy = (v) => PT + ih - ((v - min) / (max - min || 1)) * ih;
    let h = '';
    for (const t of ticks(min, max)) h += `<line class="grid-l" x1="${PL}" x2="${W - PR + 4}" y1="${sy(t)}" y2="${sy(t)}"/><text x="${W - PR + 8}" y="${sy(t) + 4}">${esc(fmtY(t))}</text>`;
    if (min < 0 && max > 0) h += `<line class="base-l" x1="${PL}" x2="${W - PR + 4}" y1="${sy(0)}" y2="${sy(0)}"/>`;
    for (const m of marks) h += `<line class="mark-l" x1="${PL}" x2="${W - PR + 4}" y1="${sy(m.y)}" y2="${sy(m.y)}"/><text x="${PL + 4}" y="${sy(m.y) - 5}">${esc(m.label)}</text>`;
    const xn = Math.min(kind === 'bar' && n <= 13 ? n : W < 480 ? 3 : 5, n);
    for (let k = 0; k < xn; k++) {
      const i = Math.round((k / Math.max(1, xn - 1)) * (n - 1));
      const anchor = kind === 'bar' ? 'middle' : k === 0 ? 'start' : k === xn - 1 ? 'end' : 'middle';
      h += `<text x="${sx(i)}" y="${H - 6}" text-anchor="${anchor}">${esc(fmtX(data[i].x))}</text>`;
    }
    for (const b of bands) {
      const pts = data.map((d, i) => (d[b.lo] != null && d[b.hi] != null ? [sx(i), sy(d[b.hi]), sy(d[b.lo])] : null)).filter(Boolean);
      if (pts.length) h += `<path fill="${b.color}" fill-opacity="${b.alpha ?? 0.15}" d="M${pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('L')}L${pts.reverse().map((p) => `${p[0].toFixed(1)},${p[2].toFixed(1)}`).join('L')}Z"/>`;
    }
    if (kind === 'bar') {
      const s = series[0], bw = Math.max(1, Math.min(28, iw / n - 2)), y0 = sy(0);
      data.forEach((d, i) => {
        const v = d[s.key];
        if (v == null || !isFinite(v)) return;
        const color = d.color ?? (o.diverging ? (v >= 0 ? 'var(--up)' : 'var(--down)') : s.color);
        h += `<path fill="${color}" d="${roundedBar(sx(i) - bw / 2, y0, sy(v), bw, 3)}"/>`;
      });
      for (const s2 of series.slice(1)) h += `<path class="ln" stroke="${s2.color}" ${s2.dash ? 'stroke-dasharray="4 3" stroke-width="1.5"' : ''} d="${data.map((d, i) => `${i ? 'L' : 'M'}${sx(i).toFixed(1)},${sy(d[s2.key]).toFixed(1)}`).join('')}"/>`;
    } else {
      for (const s of series) {
        let d = '', pen = false;
        data.forEach((p, i) => { const v = p[s.key]; if (v == null || !isFinite(v)) { pen = false; return; } d += `${pen ? 'L' : 'M'}${sx(i).toFixed(1)},${sy(v).toFixed(1)}`; pen = true; });
        h += `<path class="ln" stroke="${s.color}" ${s.dash ? 'stroke-dasharray="4 3" stroke-width="1.5"' : ''} d="${d}"/>`;
      }
    }
    h += `<g class="xh-g" visibility="hidden"><line class="xh" y1="${PT}" y2="${PT + ih}"/>${series.map((s) => `<circle class="dot" r="4" fill="${s.color}"/>`).join('')}</g><rect class="hit" x="0" y="0" width="${W}" height="${H}"/>`;
    svg.innerHTML = h;
    if (idx >= 0) show(idx);
  }
  function show(i) {
    if (!data.length || !sx) return;
    idx = Math.max(0, Math.min(data.length - 1, i));
    const d = data[idx], g = svg.querySelector('.xh-g'), x = sx(idx);
    g.setAttribute('visibility', 'visible');
    const ln = g.querySelector('line'); ln.setAttribute('x1', x); ln.setAttribute('x2', x);
    $$('circle', g).forEach((c, k) => { const v = d[series[k].key]; c.setAttribute('cx', x); c.setAttribute('cy', v == null ? -99 : sy(v)); c.setAttribute('visibility', v == null || kind === 'bar' ? 'hidden' : 'visible'); });
    tip.innerHTML = o.tip ? o.tip(d) : `<div>${esc(fmtX(d.x))}</div>${series.filter((s) => d[s.key] != null).map((s) => `<div><span class="k" style="background:${s.color}"></span>${esc(s.label)} <b>${esc(fmtY(d[s.key]))}</b></div>`).join('')}`;
    tip.classList.add('on');
    const tw = tip.offsetWidth;
    const ty = Math.min(...series.map((s) => (d[s.key] == null ? H : sy(d[s.key]))));
    tip.style.transform = `translate(${Math.min(Math.max(0, x - tw / 2), W - tw)}px, ${Math.max(-8, ty - tip.offsetHeight - 12)}px)`;
  }
  function hide() { idx = -1; tip.classList.remove('on'); svg.querySelector('.xh-g')?.setAttribute('visibility', 'hidden'); }
  const at = (e) => { const r = svg.getBoundingClientRect(); const f = (e.clientX - r.left - PL) / (W - PL - PR); return kind === 'bar' ? Math.floor(f * data.length) : Math.round(f * (data.length - 1)); };
  el.onpointermove = (e) => show(at(e));
  el.onpointerdown = (e) => show(at(e));
  el.onpointerleave = hide;
  el.onblur = hide;
  el.onkeydown = (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const i = idx < 0 ? data.length - 1 : idx;
    show(e.key === 'Home' ? 0 : e.key === 'End' ? data.length - 1 : i + (e.key === 'ArrowLeft' ? -1 : 1));
  };
  const ro_ = new ResizeObserver(draw);
  ro_.observe(el);
  onLeave(() => ro_.disconnect());
}

// kind 'dir' = returns (up/down), 'corr' = correlation (series inks, so it never reads as good or bad)
const heatBg = (v, max, kind = 'dir') => {
  if (v == null || !isFinite(v) || !max) return '';
  const a = Math.min(1, Math.abs(v) / max) * 42;
  const c = kind === 'corr' ? (v >= 0 ? 's2' : 's3') : v >= 0 ? 'up' : 'down';
  return `background:color-mix(in srgb, var(--${c}) ${a.toFixed(0)}%, transparent)`;
};


// ---------- candles (lightweight-charts, loaded the first time a page needs them) ----------
let lwcReady;
const loadLwc = () => (lwcReady ??= new Promise((ok, no) => document.head.append(Object.assign(document.createElement('script'), { src: BASE + '/lightweight-charts.js', onload: ok, onerror: () => { lwcReady = null; no(new Error('no cargó el gráfico de velas')); } }))));
const madridTick = (t, type) => (type < 3 ? fShort.format(new Date(t * 1000)) : fTime.format(new Date(t * 1000)));
async function candles(el, { bars, overlays = [] }) {
  await loadLwc();
  if (!el.isConnected) return;
  el._c?.remove();
  el.innerHTML = '';
  const v = (n) => css(n, el), mix = (n, a) => v(n) + a;
  const c = (el._c = LightweightCharts.createChart(el, {
    autoSize: true,
    layout: { background: { type: 'solid', color: 'transparent' }, textColor: v('--tinta-2'), fontFamily: v('--letra'), fontSize: 12 },
    grid: { vertLines: { visible: false }, horzLines: { color: v('--linea') } },
    rightPriceScale: { borderVisible: false },
    timeScale: { borderVisible: false, timeVisible: true, secondsVisible: false, tickMarkFormatter: madridTick },
    localization: { locale: 'es-ES', timeFormatter: (t) => `${fShort.format(new Date(t * 1000))} ${fTime.format(new Date(t * 1000))}`, priceFormatter: (p) => nf(p, pxd(p)) },
    crosshair: { mode: 0, vertLine: { color: mix('--tinta', '88'), labelBackgroundColor: '#3a3a3c' }, horzLine: { color: mix('--tinta', '88'), labelBackgroundColor: '#3a3a3c' } },
    // the wheel scrolls the page, not the chart; drag and pinch still pan and zoom
    handleScroll: { mouseWheel: false, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false },
    handleScale: { mouseWheel: false, pinch: true },
  }));
  c.addCandlestickSeries({ upColor: v('--up'), downColor: v('--down'), borderVisible: false, wickUpColor: v('--up'), wickDownColor: v('--down'), priceLineColor: v('--tinta-2') }).setData(bars.map((b) => ({ time: b.t, open: b.o, high: b.h, low: b.l, close: b.c })));
  for (const o of overlays) c.addLineSeries({ color: v(o.color), lineWidth: o.dash ? 1 : 2, lineStyle: o.dash ? 2 : 0, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }).setData(o.data);
  c.timeScale().fitContent();
  onLeave(() => { el._c?.remove(); el._c = null; });
}

// ---------- router ----------
const ROUTES = [
  ['/', 'Hoy', (v) => pageToday(v), 'sun-horizon'],
  ['/oro', 'Oro', (v) => pageGold(v), 'chart-line-up'],
  ['/mercados', 'Mercados', (v) => pageMarkets(v), 'squares-four'],
  ['/agenda', 'Agenda', (v) => pageAgenda(v), 'calendar-blank'],
  ['/diario', 'Diario', (v) => pageJournal(v), 'notebook'],
  ['/cuenta', 'Cuenta', (v) => pageAccount(v), 'wallet'],
  ['/metodo', 'Método', (v) => pageMethod(v), 'book-open-text'],
];
$('#nav').innerHTML = ROUTES.map(([p, l]) => `<a href="${p}">${l}</a>`).join('');
$('#tabbar').innerHTML = ROUTES.slice(0, 6).map(([p, l, , i]) => `<a href="${p}">${ic(i)}${l}</a>`).join('');
const setTopPrice = (price, d1) => ($('#tp').innerHTML = `${nf(price, 1)} $<small class="${dir(d1)}">${pc(d1)}</small>`);
const here = () => location.pathname.slice(BASE.length).replace(/\/+$/, '') || '/';

function render() {
  cleanups.forEach((f) => { try { f(); } catch { /* already gone */ } });
  cleanups = [];
  const path = here(), view = $('#view');
  view.innerHTML = '';
  const a = path.match(/^\/a\/([^/]+)$/), route = ROUTES.find(([p]) => p === path), navKey = route ? route[0] : a ? '/mercados' : '';
  $$('#nav a, #tabbar a, #a-metodo').forEach((x) => (x.getAttribute('href') === navKey ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current')));
  document.title = `${a ? decodeURIComponent(a[1]).toUpperCase() : route?.[1] ?? 'No existe'} · Aureo`;
  if (a) pageAsset(view, decodeURIComponent(a[1]).toUpperCase());
  else if (route) route[2](view);
  else view.innerHTML = cabeza('Esta página no existe', '<p><a href="/">Ir a Hoy</a></p>');
}
function go(path) { if (BASE + path !== location.pathname + location.hash) history.pushState(null, '', BASE + path); render(); window.scrollTo(0, 0); $('#view').focus({ preventScroll: true }); }
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="/"]');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || a.target) return;
  e.preventDefault();
  go(a.getAttribute('href'));
});
addEventListener('popstate', render);

// night light and colour-blind palette: a data attribute on <html>, every tone reacts; charts that read colours are redrawn
const root = document.documentElement;
const sw = (btn, key, on, off, stored) => {
  const b = $(btn), paint = () => b.setAttribute('aria-pressed', String(root.dataset[key] === on));
  paint();
  b.addEventListener('click', () => {
    const to = root.dataset[key] !== on;
    if (to) root.dataset[key] = on; else delete root.dataset[key];
    try { localStorage.setItem(stored, to ? on : off); } catch { /* private mode */ }
    paint();
    const y = scrollY;
    render();
    requestAnimationFrame(() => scrollTo(0, y));
  });
};

sw('#b-cvd', 'palette', 'cvd', '', 'lg.palette');

// price in the bar on every page (Hoy brings its own)
const refreshTop = () => here() !== '/' && api('/api/m/today').then((j) => setTopPrice(j.data.price, j.data.d1)).catch(() => {});
setInterval(() => !document.hidden && refreshTop(), 60e3);
setInterval(() => $$('[data-until]').forEach((el) => (el.textContent = until(+el.dataset.until))), 1000);
// hoy.js and oro.js load after this file
addEventListener('DOMContentLoaded', () => { render(); refreshTop(); });

// =====================================================================
// MERCADOS
// =====================================================================
const GROUPS = [['all', 'Todos'], ['metal', 'Metales'], ['energy', 'Energía'], ['fx', 'Divisas'], ['rates', 'Tipos'], ['vol', 'Volatilidad'], ['idx', 'Índices'], ['crypto', 'Cripto'], ['stock', 'Acciones'], ['sector', 'Sectores']];
const corrTable = (labels, m) => `<div class="scroll-x"><table class="corr"><thead><tr><td></td>${labels.map((l) => `<th scope="col">${esc(l)}</th>`).join('')}</tr></thead><tbody>${m.map((row, i) => `<tr><th scope="row" style="text-align:right">${esc(labels[i])}</th>${row.map((v, j) => `<td style="${i === j ? '' : heatBg(v, 1, 'corr')}">${i === j ? '' : nf(v, 2)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
async function pageMarkets(view) {
  let grp = store.get('grp', 'all'), win = store.get('corrwin', 'm60');
  view.innerHTML = cabeza('Mercados', '<p id="mk-read">El resto del mercado, como contexto del oro.</p>', '<form class="search" id="mk-s" role="search"><label class="sr" for="mk-q">Símbolo de Yahoo Finance</label><input class="brk" id="mk-q" placeholder="NVDA, SOL-USD" autocomplete="off" spellcheck="false"><button class="key go" type="submit">Abrir ficha</button></form>')
    + tramo(`<div class="keyrow" style="margin-bottom:22px" id="mk-chips" role="group" aria-label="Grupo de activos">${GROUPS.map(([k, l]) => `<button class="key sm" type="button" data-g="${k}" aria-pressed="${k === grp}">${l}</button>`).join('')}</div>${panel('mk-heat', 'Rendimiento por periodo', 'pulsa una fila para abrir su ficha')}`)
    + tramo(`<div class="grid">${panel('mk-sc', 'Quién sube y a qué precio', 'subida en 3 meses frente a volatilidad', 'c6', '<div class="chart tall" id="mk-scc"></div>')}
      ${panel('mk-corr', 'Quién se mueve con quién', 'correlación de rendimientos diarios', 'c6', `<div class="keyrow" role="group" aria-label="Ventana" style="margin-bottom:12px">${[['m20', '20 sesiones'], ['m60', '60 sesiones']].map(([k, l]) => `<button class="key sm" type="button" data-w="${k}" aria-pressed="${k === win}">${l}</button>`).join('')}</div><div id="mk-corrt"></div>`, 'De −1 a +1: cerca de +1 se mueven juntos, cerca de −1 se mueven al revés y cerca de 0 van cada uno por su lado.')}</div>`);
  $('#mk-s').addEventListener('submit', (e) => { e.preventDefault(); const q = $('#mk-q').value.trim().toUpperCase(); if (q) go('/a/' + encodeURIComponent(q)); });
  let data;
  try { const m = await mod('markets'); data = m.data; if (!$('#mk-read')) return; $('#mk-read').textContent = m.reading; } catch (e) { return fail('mk-heat', e); }
  const draw = () => {
    const rows = data.list.filter((x) => !x.error && (grp === 'all' ? x.g !== 'sector' : x.g === grp));
    const cols = [['d1', '1 día'], ['w1', '1 semana'], ['m1', '1 mes'], ['m3', '3 meses'], ['ytd', 'Este año'], ['y1', '12 meses']];
    const mx = Object.fromEntries(cols.map(([k]) => [k, Math.max(...rows.map((r) => Math.abs(r[k] ?? 0)))]));
    fill('mk-heat', `<div class="scroll-x"><table class="tbl"><thead><tr><th>Activo</th><th class="num">Precio</th>${cols.map(([, l]) => `<th class="num">${l}</th>`).join('')}<th class="num">Volatilidad</th><th class="num">RSI</th><th class="num">Con el oro</th><th class="num">En su rango del año</th></tr></thead><tbody>
      ${rows.map((r) => `<tr class="link" data-s="${esc(r.s)}"><td><a href="/a/${encodeURIComponent(r.s)}">${r.s === 'GC=F' ? '<b>Oro</b>' : esc(r.label)}</a> <span class="tk">${esc(r.s)}</span></td><td class="num">${px(r.price)}</td>${cols.map(([k]) => `<td class="num" style="padding-left:10px;${heatBg(r[k], mx[k])}">${pc(r[k], 1)}</td>`).join('')}<td class="num">${nf(r.vol20, 0)} %</td><td class="num">${nf(r.rsi, 0)}</td><td class="num">${r.corrGold60 == null ? '—' : sgn(r.corrGold60, 2)}</td><td class="num">${nf(r.pos52, 0)} %</td></tr>`).join('')}
      </tbody></table></div><p class="nota">Volatilidad anual de 20 sesiones. «Con el oro» es la correlación de 60 sesiones. El rango del año va de 0 % (mínimo de 52 semanas) a 100 % (máximo).</p>`);
    $$('#mk-heat tr.link').forEach((tr) => (tr.onclick = (e) => !e.target.closest('a') && go('/a/' + encodeURIComponent(tr.dataset.s))));
    scatter($('#mk-scc'), rows.filter((r) => r.vol20 != null && r.m3 != null && r.g !== 'vol'));
  };
  const corr = () => ($('#mk-corrt').innerHTML = corrTable(data.corr.labels.map((l) => l.slice(0, 7)), data.corr[win]));
  $('#mk-chips').addEventListener('click', (e) => { const b = e.target.closest('[data-g]'); if (!b) return; grp = b.dataset.g; store.set('grp', grp); $$('[data-g]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.g === grp))); draw(); });
  $('#mk-corr').addEventListener('click', (e) => { const b = e.target.closest('[data-w]'); if (!b) return; win = b.dataset.w; store.set('corrwin', win); $$('[data-w]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.w === win))); corr(); });
  draw();
  corr();
}
function scatter(el, rows) {
  const W = el.clientWidth || 600, H = el.clientHeight || 360, PL = 48, PR = 16, PT = 12, PB = 44;
  if (!rows.length) { el.innerHTML = '<p class="empty">Sin datos.</p>'; return; }
  const xs = rows.map((r) => r.vol20), ys = rows.map((r) => r.m3);
  const x1 = Math.max(...xs) * 1.08, y0 = Math.min(0, ...ys) * 1.1 - 1, y1 = Math.max(0, ...ys) * 1.1 + 1;
  const sx = (v) => PL + (v / x1) * (W - PL - PR), sy = (v) => PT + (1 - (v - y0) / (y1 - y0)) * (H - PT - PB);
  let h = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="group" aria-label="Subida en 3 meses frente a volatilidad de cada activo">`;
  for (const t of ticks(y0, y1)) h += `<line class="grid-l" x1="${PL}" x2="${W - PR}" y1="${sy(t)}" y2="${sy(t)}"/><text x="${PL - 8}" y="${sy(t) + 4}" text-anchor="end">${nf(t, 0)} %</text>`;
  for (const t of ticks(0, x1)) h += `<text x="${sx(t)}" y="${H - 24}" text-anchor="middle">${nf(t, 0)} %</text>`;
  h += `<line class="base-l" x1="${PL}" x2="${W - PR}" y1="${sy(0)}" y2="${sy(0)}"/><text x="${W - PR}" y="${H - 6}" text-anchor="end">más volatilidad a la derecha</text>`;
  const by = (f) => [...rows].sort((a, b) => f(b) - f(a)), tag = new Set([...by((r) => r.m3).slice(0, 2), ...by((r) => -r.m3).slice(0, 1), ...by((r) => r.vol20).slice(0, 2)]);
  rows.forEach((r, i) => {
    const gold = r.s === 'GC=F', x = sx(r.vol20), y = sy(r.m3), flip = x > W - 90;
    h += `<a class="pt" href="/a/${encodeURIComponent(r.s)}" data-i="${i}" aria-label="${esc(r.label)}: ${pc(r.m3, 1)} en 3 meses, volatilidad ${nf(r.vol20, 0)} %"><circle class="dot" cx="${x}" cy="${y}" r="${gold ? 8 : 5}" fill="var(--${gold ? 's1' : 's2'})"/>${gold || rows.length <= 14 || tag.has(r) ? `<text x="${x + (flip ? -11 : 11)}" y="${y + 4}" ${flip ? 'text-anchor="end"' : ''} style="fill:var(--tinta);font-weight:${gold ? 700 : 400}">${esc(gold ? 'Oro' : r.label.slice(0, 14))}</text>` : ''}<circle cx="${x}" cy="${y}" r="13" fill="transparent"/></a>`;
  });
  el.innerHTML = h + '</svg><div class="tip"></div>';
  const tip = $('.tip', el);
  $$('.pt', el).forEach((g) => {
    const r = rows[+g.dataset.i];
    const show = () => { tip.innerHTML = `<b>${esc(r.label)}</b><div>En 3 meses <b>${pc(r.m3, 1)}</b></div><div>Volatilidad <b>${nf(r.vol20, 0)} %</b></div>`; tip.classList.add('on'); tip.style.transform = `translate(${Math.max(0, Math.min(sx(r.vol20) + 12, W - tip.offsetWidth))}px, ${Math.max(0, sy(r.m3) - 76)}px)`; };
    g.addEventListener('pointerenter', show); g.addEventListener('focus', show);
    g.addEventListener('pointerleave', () => tip.classList.remove('on')); g.addEventListener('blur', () => tip.classList.remove('on'));
  });
}

// =====================================================================
// FICHA DE ACTIVO
// =====================================================================
const seasonChart = (el, m) => chart(el, { kind: 'bar', diverging: true, label: 'Rendimiento medio por mes', data: m.map((x) => ({ x: MONTHS[x.month - 1], v: x.mean, up: x.upPct, n: x.n })), series: [{ key: 'v', label: 'Media', color: 'var(--s1)' }], fmtY: (v) => pc(v, 1), tip: (d) => `${d.x}: media <b>${pc(d.v, 2)}</b><br>subió el ${nf(d.up, 0)} % de ${d.n} años` });
async function pageAsset(view, sym) {
  view.innerHTML = cabeza(`<span id="a-h">${esc(sym)}</span>`, '<p id="a-sub"><a href="/mercados">Volver a Mercados</a></p>') + tramo(panel('a-px', 'Precio diario', 'un año', 'c12', '<div class="lwc-box" id="a-lwc"></div>')) + tramo(`<div class="grid" id="a-g">${panel('a-st', 'En cifras')}</div>`);
  let a;
  try { ({ data: a } = await api('/api/asset/' + encodeURIComponent(sym))); } catch (e) { $('#a-lwc').innerHTML = ''; return fail('a-st', e); }
  if (!$('#a-h')) return;
  $('#a-h').textContent = a.name;
  $('#a-sub').innerHTML = `<b>${px(a.price)}</b> <b class="${dir(a.d1)}">${pc(a.d1)}</b> ${a.d === dayKey(Date.now()) ? 'hoy, con la sesión abierta' : `en el cierre del ${dLabel(a.d)}`}. <a href="/mercados">Volver a Mercados</a>`;
  document.title = `${a.name} · Aureo`;
  const c = a.candles.filter((r) => r.h != null), cl = c.map((r) => r.v), t = (r) => Date.parse(r.d + 'T00:00:00Z') / 1000;
  const emaS = (n) => { const k = 2 / (n + 1); let e = null; return cl.map((v, i) => { e = i < n - 1 ? null : e == null ? cl.slice(0, n).reduce((s, x) => s + x, 0) / n : v * k + e * (1 - k); return { time: t(c[i]), value: e }; }).filter((p) => p.value != null); };
  $('#a-px .aside').textContent = 'un año, con las medias de 50 (azul) y 200 sesiones (rosa)';
  candles($('#a-lwc'), { bars: c.map((r) => ({ t: t(r), o: r.o, h: r.h, l: r.l, c: r.v })), overlays: [{ data: emaS(50), color: '--s2' }, { data: emaS(200), color: '--s3' }] }).catch((e) => ($('#a-lwc').innerHTML = `<p class="err">${esc(e.message)}</p>`));
  fill('a-st', `<div class="ros">${[['1 semana', a.w1], ['1 mes', a.m1], ['3 meses', a.m3], ['Este año', a.ytd], ['12 meses', a.y1]].map(([l, v]) => ro(l, pc(v, 1), '', dir(v))).join('')}
    ${ro('En su rango del año', `${nf(a.pos52, 0)} %`, `${px(a.lo52)} a ${px(a.hi52)}`)}${ro('Rango medio diario', nf(a.atr, pxd(a.price)), 'ATR de 14 días')}${ro('Volatilidad anual', `${nf(a.vol20, 0)} %`, 'últimas 20 sesiones')}${ro('RSI', nf(a.rsi, 0), a.rsi > 70 ? 'muy comprado' : a.rsi < 30 ? 'muy vendido' : 'zona media')}${ro('ADX', nf(a.adx, 0), a.adx > 25 ? 'con tendencia' : 'sin tendencia clara')}${ro('Frente a su media de 50', pc(a.vsE50, 1), `y ${pc(a.vsE200, 1)} frente a la de 200`)}${a.corrGold60 == null ? '' : ro('Correlación con el oro', sgn(a.corrGold60, 2), `60 sesiones; ${sgn(a.corrGold250, 2)} en 250`)}</div>`);
  const g = $('#a-g');
  if (a.season) { g.insertAdjacentHTML('beforeend', panel('a-sea', 'Estacionalidad', `media por mes de ${a.season[0].n} años`, 'c6', '<div class="chart short" id="a-seac"></div>')); seasonChart($('#a-seac'), a.season); }
  if (a.cot) {
    g.insertAdjacentHTML('beforeend', panel('a-cot', 'Posición de los especuladores', `${esc(a.cot.kind)}, informe del ${dLabel(a.cot.d)}`, 'c6', `<div class="ros" style="margin-bottom:14px">${ro('Neto', nf(a.cot.net, 0), `${sgn(a.cot.change, 0)} en la semana`)}${ro('Entre mínimo y máximo', `${nf(a.cot.idx26, 0)} de 100`, `26 semanas; ${nf(a.cot.idx156, 0)} en 3 años`)}</div><div class="chart short" id="a-cotc"></div>`));
    chart($('#a-cotc'), { label: 'Posición neta de los especuladores', data: a.cot.hist.map((p) => ({ x: p.d, v: p.v })), series: [{ key: 'v', label: 'Neto', color: 'var(--s1)' }], fmtY: (v) => nf(v / 1000, 0) + ' mil', fmtX: dLabel });
  }
}

// =====================================================================
// AGENDA
// =====================================================================
const fig = (s) => esc(s).replace('.', ',').replace('%', ' %').replace(/K$/, ' mil').replace(/M$/, ' millones').replace(/B$/, ' mil millones');
const evFig = (e) => [e.actual && `dato <b>${fig(e.actual)}</b>`, e.forecast && `previsión ${fig(e.forecast)}`, e.previous && `anterior ${fig(e.previous)}`].filter(Boolean).join(', ');
const evRow = (e, react) => `<li class="tl-i${e.t < Date.now() ? ' past' : ''}"><span class="tl-t">${fTime.format(e.t)}</span><div><span class="ttl">${esc(evName(e.title))}</span> <span class="sub">${esc(e.country)}</span>${e.impact === 'High' ? '<span class="lvl hi">Alto</span>' : '<span class="lvl md">Medio</span>'}<div class="sub">${evFig(e)}</div>${react ? `<div class="react">${react}</div>` : ''}</div></li>`;
async function pageAgenda(view) {
  let onlyHigh = store.get('agHigh', false), onlyUsd = store.get('agUsd', true);
  view.innerHTML = cabeza('Agenda', '<p id="ag-next">Los datos de la semana en hora de Madrid y cuánto mueve el oro cada uno.</p>')
    + tramo(`<div class="grid"><div class="c6 pila"><div class="keyrow" role="group" aria-label="Filtros"><button class="key sm" type="button" id="ag-usd" aria-pressed="${onlyUsd}">Solo Estados Unidos</button><button class="key sm" type="button" id="ag-high" aria-pressed="${onlyHigh}">Solo impacto alto</button></div>${panel('ag', 'Esta semana')}</div>
    ${panel('ag-r', 'Lo que más mueve al oro', 'en la hora siguiente, desde 2024', 'c6', undefined, 'Movimiento típico (mediana, sin signo) del oro en la hora siguiente a cada publicación desde 2024 y cuántas veces subió. Con unos 20 casos por dato el margen de error es amplio. Por encima de 0,5 % conviene no tener la orden puesta en el minuto del dato.')}</div>`);
  let ev, m10;
  try { [ev, m10] = await Promise.all([api('/api/calendar').then((j) => j.data), mod('m10').then((j) => j.data)]); } catch (e) { fail('ag-r', e); return fail('ag', e); }
  if (!$('#ag-next')) return;
  const stat = (title) => { const s = m10.stats[m10.matchers.find((m) => new RegExp(m.re, m.flags).test(title))?.kind]?.r60; return s?.n >= 5 ? s : null; };
  const draw = () => {
    const rows = ev.filter((e) => e.impact !== 'Holiday' && e.impact !== 'Low' && (!onlyHigh || e.impact === 'High') && (!onlyUsd || e.country === 'USD')).map((e) => ({ ...e, t: Date.parse(e.date) }));
    const days = [...new Set(rows.map((e) => dayKey(e.t)))], next = rows.filter((e) => e.impact === 'High' && e.t > Date.now()).sort((a, b) => a.t - b.t || (stat(b.title)?.absMedian ?? 0) - (stat(a.title)?.absMedian ?? 0))[0];
    if (next) $('#ag-next').innerHTML = `Lo próximo con impacto alto es <b>${esc(evName(next.title))}</b>, en <span data-until="${next.t}">${until(next.t)}</span>.`;
    fill('ag', days.length ? days.map((d) => `<h3 class="dia">${cap(fDay.format(new Date(d + 'T12:00:00Z')))}</h3><ol class="tl">${rows.filter((e) => dayKey(e.t) === d).map((e) => { const st = stat(e.title); return evRow(e, st?.n ? `El oro se mueve <b>${nf(st.absMedian, 2)} %</b> en una hora (${st.n} veces)` : ''); }).join('')}</ol>`).join('') : '<p class="empty">Nada con estos filtros. Quita uno para ver el resto de la semana.</p>');
  };
  const top = Object.values(m10.stats).filter((s) => s.r60.n >= 5).sort((a, b) => b.r60.absMedian - a.r60.absMedian), mx = top[0]?.r60.absMedian ?? 1;
  const side = (x) => (x?.n >= 5 ? `<b class="${dir(x.mean)}">${pc(x.mean, 2)}</b> (${x.n})` : null);
  fill('ag-r', `<table class="tbl"><thead><tr><th>Dato</th><th style="width:44%">Movimiento en 1 h</th><th class="num">Subió</th><th class="num">Casos</th></tr></thead><tbody>${top.map((s) => `<tr><td>${esc(s.name)}${side(s.better) || side(s.worse) ? `<span class="sub">mejor de lo previsto ${side(s.better) ?? 'sin casos'}, peor ${side(s.worse) ?? 'sin casos'}</span>` : ''}</td><td><div style="display:flex;align-items:center;gap:10px"><span style="height:12px;border-radius:2px;background:var(--s1);width:${((s.r60.absMedian / mx) * 66).toFixed(0)}%"></span><b style="white-space:nowrap">${nf(s.r60.absMedian, 2)} %</b></div></td><td class="num">${nf(s.r60.upPct, 0)} %</td><td class="num">${s.r60.n}</td></tr>`).join('')}</tbody></table><p class="nota">La reacción según el dato salga mejor o peor de lo previsto aparece con 5 casos de cada: el histórico no trae previsiones y se va llenando con cada publicación.</p>`);
  $('#ag-usd').onclick = (e) => { onlyUsd = !onlyUsd; store.set('agUsd', onlyUsd); e.currentTarget.setAttribute('aria-pressed', String(onlyUsd)); draw(); };
  $('#ag-high').onclick = (e) => { onlyHigh = !onlyHigh; store.set('agHigh', onlyHigh); e.currentTarget.setAttribute('aria-pressed', String(onlyHigh)); draw(); };
  draw();
}

// =====================================================================
// DIARIO
// =====================================================================
const SESGO = (b) => ['Vendedor', 'Neutral', 'Comprador'][b + 1];
async function pageJournal(view) {
  view.innerHTML = cabeza('Diario', '<p id="j-read">Tus planes y cuándo aciertas.</p>')
    + tramo(panel('j-st', 'Tu acierto', '', 'c12', undefined, 'Arriba, tus planes como operaciones: entrada cuando el precio la toca, stop en la invalidación (−1 R) y salida a +2 R, lo que llegue antes, en velas de 15 minutos. Si sigue abierta al cierre de la sesión, cuenta el precio final. Es la cifra que dice si ganas dinero. Abajo, el acierto de dirección: el día cierra a favor de tu sesgo más de 0,25 ATR, o dentro de ese margen si fuiste neutral. Se evalúa solo cada noche.'))
    + tramo(panel('j-list', 'Planes', 'el plan se escribe en Hoy'));
  const load = async () => {
    let j;
    try { j = await api('/api/m/journal'); } catch (e) { fail('j-list', e); return fail('j-st', e); }
    if (!$('#j-read')) return;
    const d = j.data, T = d.trades, rate = (l, r) => (r?.n ? ro(l, `${nf(r.pct, 0)} %`, r.n === 1 ? '1 plan' : `${r.n} planes`) : '');
    $('#j-read').textContent = j.reading;
    if (!d.rows.length) {
      fill('j-st', '<p class="empty">Aún no hay planes que medir. Escribe el primero en Hoy antes de operar: por la noche se evalúa solo y aquí verás en qué aciertas.</p><div class="accion-fila"><a class="key go" href="/">Escribir el plan de hoy</a></div>');
      return fill('j-list', '<p class="empty">Ninguno todavía.</p>');
    }
    fill('j-st', !d.all?.n && !T.judged ? '<p class="empty">Tienes planes sin evaluar todavía. Se miden solos esta noche, con las velas de la sesión.</p>' : `<div class="ros">${ro('R medio por operación', T.avgR == null ? '—' : sgn(T.avgR, 2, ' R'), T.entered ? `${T.entered} operaciones activadas` : 'ninguna activada todavía', dir(T.avgR))}${ro('R acumulado', sgn(T.totalR, 1, ' R'), '', dir(T.totalR))}${ro('Llegan a +1 R', T.hit1 == null ? '—' : `${nf(T.hit1, 0)} %`, 'de las activadas')}${ro('Sin activar', nf(T.judged - T.entered, 0), `de ${T.judged} planes con entrada`)}</div>
      <h3 class="h3">Acierto de dirección</h3><div class="ros">${rate('Todos', d.all)}${rate('Últimos 20', d.last20)}${d.byBias.map((b) => rate(b.label, b)).join('')}${d.byWeekday.map((b) => rate(b.label, b)).join('')}</div>`);
    fill('j-list', `<div class="scroll-x"><table class="tbl"><thead><tr><th>Fecha</th><th>Sesgo</th><th class="num">Entrada</th><th class="num">Invalidación</th><th>Nota</th><th class="num">R</th><th>Dirección</th></tr></thead><tbody>${d.rows.map((r) => `<tr><td>${dLabel(r.d)}</td><td class="${dir(r.bias)}">${SESGO(r.bias)}</td><td class="num">${r.entry == null ? '—' : nf(r.entry, 1)}</td><td class="num">${r.invalid == null ? '—' : nf(r.invalid, 1)}</td><td>${esc(r.note || r.levelsText || '')}</td><td class="num ${dir(r.trade?.r)}">${!r.trade ? '—' : r.trade.entered ? sgn(r.trade.r, 2) : '<span class="dim">no entró</span>'}</td><td style="white-space:nowrap">${r.hit == null ? '<span class="dim">Pendiente</span> ' : r.hit ? '<span class="up">Acertó</span> ' : '<span class="down">Falló</span> '}<button class="key sm" data-id="${r.id}" data-hit="1" type="button">Acertó</button> <button class="key sm" data-id="${r.id}" data-hit="0" type="button">Falló</button></td></tr>`).join('')}</tbody></table></div><p class="status" id="j-msg" role="status"></p>`);
  };
  $('#j-list').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-hit]');
    if (!b) return;
    try { await post(`/api/journal/${b.dataset.id}`, { hit: +b.dataset.hit }); load(); } catch (err) { $('#j-msg').className = 'status caut'; $('#j-msg').textContent = `No se guardó: ${err.message}`; }
  });
  load();
}

// =====================================================================
// MÉTODO
// =====================================================================
async function pageMethod(view) {
  view.innerHTML = cabeza('Método', '<p>Cómo se calcula cada cosa y cuánto acierta. Lo que no gana al azar se dice.</p>')
    + tramo(panel('me-bt', 'Acierto de cada factor'))
    + tramo('<div class="panel prose dos" id="me-prose"></div>')
    + tramo(`<dl class="panel glosario">${[...(window.GLOSARIO ?? [])].sort((x, y) => x[0].localeCompare(y[0], 'es')).map(([t, x]) => `<div><dt>${esc(t)}</dt><dd>${esc(x)}</dd></div>`).join('')}</dl><p class="disclaimer" style="margin-top:24px">Aureo es una herramienta personal de análisis. Nada de lo que muestra es asesoramiento financiero ni una recomendación de compra o venta.</p>`, 'Glosario');
  let d;
  try { ({ data: d } = await api('/api/m/today')); } catch (e) { return fail('me-bt', e); }
  if (!$('#me-prose')) return;
  const bt = d.backtest;
  if (!bt) fill('me-bt', '<p class="empty">Falta el backtest: ejecuta <code>npm run factors</code>.</p>');
  else {
    const cell = (v) => `<td class="num ${dir(v)}">${sgn(v, 1)}</td>`;
    const row = (label, v) => `<tr><td>${label}</td>${cell(v.is?.edge1)}${cell(v.is?.edge20)}${cell(v.oos?.edge1)}${cell(v.oos?.edge5)}${cell(v.oos?.edge20)}<td class="num">${v.oos?.n20 ?? 0}</td><td>${v.signal ? '<b class="up">Señal</b>' : 'Contexto'}</td></tr>`;
    fill('me-bt', `<p class="reading">Puntos de acierto por encima del azar, en ${nf(bt.days, 0)} sesiones de ${bt.period} y con el mismo código que la página Hoy. El azar es lo que acertaría quien apuesta en la misma proporción sin mirar el factor. Los umbrales se fijaron con datos hasta 2020 y se prueban de 2021 a hoy.</p>
      <div class="scroll-x"><table class="tbl"><thead><tr><th>Factor</th><th class="num">2008–2020<br>1 día</th><th class="num">2008–2020<br>20 sesiones</th><th class="num">2021–hoy<br>1 día</th><th class="num">2021–hoy<br>5 días</th><th class="num">2021–hoy<br>20 sesiones</th><th class="num">Ventanas</th><th>Veredicto</th></tr></thead><tbody>
      ${d.factors.list.map((f) => row(esc(f.label), bt.factors[f.k])).join('')}${row(`<b>Total, desde ±${bt.totalMin}</b>`, bt.total)}</tbody></table></div><p class="nota">Es señal lo que gana en los dos periodos: al menos +1 y +2 puntos a 1 día y +1 a 5 días, o +5 puntos a 20 sesiones en ambos con 30 ventanas o más de 2021 a hoy. A 20 sesiones se toma un día de cada veinte para que las ventanas no se pisen.</p>`);
  }
  $('#me-prose').innerHTML = `
    <h2>El parte del día</h2>
    <p>El titular y las frases de Hoy salen de reglas fijas, no de una inteligencia artificial: comparan el movimiento de hoy con la volatilidad prevista, el recorrido con el de los días que a esta hora iban igual y los datos que faltan por salir con lo que movieron otras veces.</p>
    <h2>El mapa de la sesión</h2>
    <p>La mancha dorada es dónde puede estar el precio a cada hora hasta el cierre. Parte de la volatilidad del día (GARCH o la implícita de las opciones, GVZ, la que mejor ha cumplido en los tres últimos años) y la reparte según el horario real del oro: cada hora pesa lo que ha pesado en las últimas ${nf(d.studies?.days, 0)} sesiones, y los datos de impacto alto añaden su salto. No supone dirección.</p>
    <p>«Tocar hoy» usa el principio de reflexión de un paseo aleatorio: P = 2·(1 − Φ(distancia / desviación que queda)). Se comprueba con las sesiones pasadas, cada hora y a varias distancias; el resultado está en Oro, La sesión.</p>
    <h2>Niveles y escenarios</h2>
    <p>Niveles: máximo, mínimo y cierre de ayer; máximo y mínimo de la semana y del mes anteriores; aperturas semanal y mensual; VWAP de hoy y de ayer; rango de Asia; zonas de giro de los últimos 180 días con al menos dos toques; números redondos (los de 100 $ pesan el doble que los de 50). Los que están a menos de 0,15 ATR se funden en uno. Se calculan sobre el futuro y se pasan a contado restando la diferencia del momento.</p>
    <p>Escenarios: la activación es el nivel de más peso entre los cercanos, a 0,2 ATR o más del precio y con al menos un 15 % de probabilidad de tocarse hoy (un 5 % si no hay otro); la invalidación queda a 0,25 ATR (1 R) y el objetivo, en el siguiente nivel que pague 1,5 R o más. La probabilidad de llegar al objetivo antes que a la invalidación es la del azar, (activación − invalidación) / (objetivo − invalidación): con ella no se gana ni se pierde, así que la ventaja la tiene que poner tu lectura.</p>
    <h2>Los seis factores</h2>
    ${(d.factors?.list ?? []).map((f) => `<h3>${esc(f.label)}</h3><p>${esc(f.what)}</p>`).join('')}
    <p>Cada factor puntúa de −2 a +2 con umbrales fijos, con el último cierre terminado. No se ajustan para que la prueba salga mejor: si se tocaran mirando el resultado, dejaría de valer.</p>
    <h2>La sesión por horas</h2>
    <p>Velas de 15 minutos del futuro desde agosto de 2024, en sesiones de las 18:00 a las 17:00 de Nueva York. De ahí salen el horario del movimiento, a qué hora se hacen el máximo y el mínimo, qué pasa al tocar cada nivel (rompe si avanza 0,15 ATR más allá antes de volver lo mismo) y si un movimiento de la mañana sigue por la tarde.</p>
    <h2>Precedentes</h2>
    <p>Cada día desde 2001 se describe con seis medidas ya conocidas a su cierre: movimiento de 5, 20, 60 y 250 sesiones, volatilidad de ahora frente a la del año y distancia al máximo del año, todo en unidades de su propia volatilidad. Se buscan los 20 más parecidos a hoy, separados al menos un mes. La prueba repite la búsqueda en el pasado, usando en cada fecha solo lo anterior, y compara el acierto con el azar.</p>
    <h2>Volatilidad y régimen</h2>
    <p>GARCH(1,1) y GJR-GARCH(1,1) con varianza objetivo, ajustados por máxima verosimilitud sobre 10 años de rendimientos diarios. El régimen es un modelo oculto de Markov de tres estados sobre 6 años.</p>
    <h2>Riesgo y proyección</h2>
    <p>VaR y ES históricos sobre 1 y 4 años. El abanico de precios no lleva tendencia y se dibuja con la volatilidad que mejor ha cumplido lo que promete. La dirección se prueba con un AR(1) fuera de muestra; si no mejora al paseo aleatorio, no se muestra ninguna previsión.</p>
    <h2>Quién lo mueve</h2>
    <p>Regresión de los movimientos del oro sobre los del índice dólar y el bono a 10 años: de 15 minutos en los últimos 60 días para la sesión, y diaria con el tipo real para la semana, el mes y el trimestre. Lo que no explican es el movimiento propio del oro. Es reparto: dice quién ha empujado, no hacia dónde irá.</p>
    <h2>Datos</h2>
    <p>Velas: Yahoo Finance (no oficial, hasta 15 minutos de retraso en algunos mercados), con Stooq de respaldo. Contado del oro: gold-api y, si falla, XAUT/USDT de Bybit como aproximación. COT: CFTC. Macro: FRED. Toneladas: SPDR Gold Shares. Calendario: Forex Factory. Noticias: RSS.</p>`;
}
