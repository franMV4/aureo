// Precedents: which past days looked like today and what gold did next. Daily closes only, so it reaches back to 2000.
import { mean, std, pct } from './analytics.js';
import { ema, quantile } from './quant.js';

// One row per day with what was known at its close: moves scaled by volatility, so 2008 and 2026 are comparable.
export function features(gc) {
  const c = gc.map((r) => r.v), e200 = ema(c, 200), e50 = ema(c, 50), r = c.map((v, i) => (i ? Math.log(v / c[i - 1]) * 100 : 0));
  const sd = (i, n) => std(r.slice(i - n + 1, i + 1));
  const out = [];
  for (let i = 260; i < c.length; i++) {
    const s20 = sd(i, 20), s250 = sd(i, 250), mv = (n) => (Math.log(c[i] / c[i - n]) * 100) / (s250 * Math.sqrt(n));
    let hi = 0;
    for (let k = i - 251; k <= i; k++) hi = Math.max(hi, c[k]);
    out.push({ i, d: gc[i].d, f: [mv(5), mv(20), mv(60), mv(250), Math.log(s20 / s250) * 2, (Math.log(c[i] / hi) * 100) / (s250 * 10)], dd: pct(hi, c[i]), up200: c[i] > e200[i], up50: c[i] > e50[i], vr: s20 / s250, r1: r[i] / s20 });
  }
  return out;
}

const dist = (a, b) => { let s = 0; for (let k = 0; k < a.length; k++) s += (a[k] - b[k]) ** 2; return s; };
// The k nearest days to row `x` among rows[0..upTo], at least `gap` sessions apart so one episode counts once.
export function nearest(rows, x, upTo, k = 20, gap = 20) {
  const c = [];
  for (let j = 0; j <= upTo; j++) c.push({ j, d2: dist(rows[j].f, x.f) });
  c.sort((a, b) => a.d2 - b.d2);
  const pick = [];
  for (const q of c) { if (pick.every((p) => Math.abs(p.j - q.j) >= gap)) { pick.push(q); if (pick.length === k) break; } }
  return pick;
}

const fwd = (c, i, h) => (i + h < c.length ? (c[i + h] / c[i] - 1) * 100 : null);

// Today's precedents with their next 60 sessions, rescaled to today's volatility, and the base rate of any day.
export function precedents(gc, k = 20) {
  const c = gc.map((r) => r.v), rows = features(gc), x = rows.at(-1), last = rows.length - 1;
  const vol = (i) => std(c.slice(i - 250, i + 1).map((v, j, a) => (j ? Math.log(v / a[j - 1]) * 100 : 0)).slice(1));
  // % from the day, one point every 3 sessions starting 60 before it, scaled to today's volatility
  const track = (i, m, n) => Array.from({ length: n }, (_, w) => Math.round((Math.exp(Math.log(c[i - 60 + w * 3] / c[i]) * m) - 1) * 1e4) / 100);
  const v0 = vol(x.i), near = nearest(rows, x, last - 61, k);
  const list = near.map((p) => {
    const i = rows[p.j].i, m = v0 / vol(i);
    const path = track(i, m, 41);
    return { d: rows[p.j].d, v: c[i], like: Math.max(0, 100 - Math.sqrt(p.d2) * 22), dd: rows[p.j].dd, r5: fwd(c, i, 5), r20: fwd(c, i, 20), r60: fwd(c, i, 60), path };
  });
  const sum = (key, h) => {
    const a = list.map((l) => l[key]), all = [];
    for (let j = 0; j <= last - h; j += h) all.push(fwd(c, rows[j].i, h));
    return { h, n: a.length, up: (a.filter((v) => v > 0).length / a.length) * 100, med: quantile(a, 0.5), p10: quantile(a, 0.1), p90: quantile(a, 0.9), baseUp: (all.filter((v) => v > 0).length / all.length) * 100, baseMed: quantile(all, 0.5) };
  };
  return { d: x.d, from: rows[0].d, own: track(x.i, 1, 21), list, sum: [sum('r5', 5), sum('r20', 20), sum('r60', 60)] };
}

// Honest check: on one day in twenty since 2012, use only the past, bet on the median of its precedents and score it.
export function precedentsCheck(gc, h = 20, k = 20) {
  const c = gc.map((r) => r.v), rows = features(gc);
  let n = 0, hit = 0, ups = 0, bets = 0, inBand = 0;
  for (let j = rows.findIndex((r) => r.d >= '2012-01-01'); j < rows.length - h; j += h) {
    const a = nearest(rows, rows[j], j - h - 1, k).map((p) => fwd(c, rows[p.j].i, h)), real = fwd(c, rows[j].i, h);
    const m = quantile(a, 0.5);
    n++; ups += real > 0; bets += m > 0; hit += Math.sign(m) === Math.sign(real);
    inBand += real >= quantile(a, 0.1) && real <= quantile(a, 0.9);
  }
  const u = ups / n, b = bets / n;
  return { h, n, hit: (hit / n) * 100, base: (b * u + (1 - b) * (1 - u)) * 100, band: (inBand / n) * 100 };
}

// Situations that hold today, each with what gold did in the next 20 sessions every other time it started.
export const SITUATIONS = [
  ['below200', 'Por debajo de la media de 200 sesiones', (r) => !r.up200],
  ['above200', 'Por encima de la media de 200 sesiones', (r) => r.up200],
  ['dd20', 'Más de un 20 % por debajo del máximo del año', (r) => r.dd <= -20],
  ['dd10', 'Entre un 10 y un 20 % por debajo del máximo del año', (r) => r.dd <= -10 && r.dd > -20],
  ['high', 'A menos de un 2 % del máximo del año', (r) => r.dd > -2],
  ['rsiLow', 'RSI diario por debajo de 35', (r) => r.rsi < 35],
  ['rsiHigh', 'RSI diario por encima de 65', (r) => r.rsi > 65],
  ['bigDown', 'Último cierre con una caída de más de 1,5σ', (r) => r.r1 <= -1.5],
  ['bigUp', 'Último cierre con una subida de más de 1,5σ', (r) => r.r1 >= 1.5],
  ['fall20', 'Último mes con una caída fuerte (más de 1σ)', (r) => r.f[1] <= -1],
  ['rise20', 'Último mes con una subida fuerte (más de 1σ)', (r) => r.f[1] >= 1],
  ['volHigh', 'Volatilidad un 25 % por encima de la del año', (r) => r.vr >= 1.25],
  ['volLow', 'Volatilidad un 25 % por debajo de la del año', (r) => r.vr <= 0.75],
];
export function situations(gc, h = 20) {
  const c = gc.map((r) => r.v), rows = features(gc);
  for (const r of rows) r.rsi = null;
  // Wilder RSI along the series
  { let g = 0, l = 0; for (let i = 1; i < c.length; i++) { const d = c[i] - c[i - 1], a = Math.max(d, 0), b = Math.max(-d, 0); if (i <= 14) { g += a / 14; l += b / 14; } else { g = (g * 13 + a) / 14; l = (l * 13 + b) / 14; } const r = rows[i - 260]; if (r) r.rsi = l ? 100 - 100 / (1 + g / l) : 100; } }
  const base = []; for (let j = 0; j < rows.length - h; j += h) base.push(fwd(c, rows[j].i, h));
  const baseUp = (base.filter((v) => v > 0).length / base.length) * 100, x = rows.at(-1);
  return {
    h, base: { n: base.length, up: baseUp, mean: mean(base) },
    list: SITUATIONS.filter(([, , test]) => test(x)).map(([k, label, test]) => {
      const a = [];
      for (let j = 0; j < rows.length - h; j++) if (test(rows[j])) { a.push(fwd(c, rows[j].i, h)); j += h - 1; } // no overlap
      const up = (a.filter((v) => v > 0).length / a.length) * 100, se = 100 * Math.sqrt((baseUp / 100) * (1 - baseUp / 100) / a.length);
      return { k, label, n: a.length, up, mean: mean(a), z: (up - baseUp) / se };
    }),
  };
}

// Every fall of `min` % or more from a high: depth, sessions to the bottom and to a new high.
export function bigFalls(gc, min = 10) {
  const out = [];
  let pk = 0, lo = 0;
  const close = (end) => { const depth = pct(gc[pk].v, gc[lo].v); if (depth <= -min) out.push({ from: gc[pk].d, low: gc[lo].d, end: end == null ? null : gc[end].d, depth, down: lo - pk, total: end == null ? null : end - pk, peak: gc[pk].v }); };
  for (let i = 1; i < gc.length; i++) { if (gc[i].v > gc[pk].v) { if (lo > pk) close(i); pk = lo = i; } else if (lo <= pk || gc[i].v < gc[lo].v) lo = i; }
  if (lo > pk) close(null);
  return out;
}
