// What the gold session usually does, measured on ~2 years of hourly futures bars. Pure functions, no I/O.
// scripts/studies.mjs runs them and stores the tables in D1 (kv 'studies'); the pages only look rows up.
import { mean, median, atr } from './analytics.js';
import { quantile, touchProb } from './quant.js';

export const HOURS = 23; // the CME gold session: 18:00 to 17:00 New York

// Hourly bars -> complete sessions [{ date, bars: [23 slots or null], o, h, l, c, atr }], oldest first.
// sessionOf(ms) -> { date, start }. atr = 14 previous sessions, so it is known before the session opens.
export function buildSessions(hourly, sessionOf) {
  const by = new Map();
  for (const b of hourly) {
    const s = sessionOf(b.t * 1000), k = Math.floor((b.t * 1000 - s.start) / 36e5);
    if (k < 0 || k >= HOURS) continue;
    if (!by.has(s.date)) by.set(s.date, Array(HOURS).fill(null));
    by.get(s.date)[k] = b;
  }
  const out = [];
  for (const [date, bars] of [...by].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const ok = bars.filter(Boolean);
    if (ok.length < 20) continue; // holidays and half days
    out.push({ date, bars, o: ok[0].o, h: Math.max(...ok.map((b) => b.h)), l: Math.min(...ok.map((b) => b.l)), c: ok.at(-1).c });
  }
  for (let i = 0; i < out.length; i++) out[i].atr = i >= 15 ? atr(out.slice(i - 15, i).map((s) => ({ h: s.h, l: s.l, c: s.c })), 14) : null;
  return out.filter((s) => s.atr);
}

// Share of the day's variance still to come at the start of each hour (length 24, 1 -> 0) and typical hourly range in ATR.
export function hourProfile(S) {
  const range = [], v = [];
  for (let h = 0; h < HOURS; h++) {
    const a = S.filter((s) => s.bars[h]);
    range.push(median(a.map((s) => (s.bars[h].h - s.bars[h].l) / s.atr)));
    // trimmed second moment: a couple of crash hours must not own the profile
    const m2 = a.map((s) => ((s.bars[h].c - s.bars[h].o) / s.atr) ** 2).sort((x, y) => x - y);
    v.push(mean(m2.slice(0, Math.ceil(m2.length * 0.98))));
  }
  const tot = v.reduce((a, b) => a + b, 0);
  let cum = 0;
  const left = [1, ...v.map((x) => Math.max(0, 1 - (cum += x) / tot))];
  return { range, share: v.map((x) => (x / tot) * 100), left };
}

// Fraction of the session's variance left at `h` hours (decimal) into it.
export function varLeft(left, h) {
  const x = Math.max(0, Math.min(HOURS, h)), i = Math.min(HOURS - 1, Math.floor(x));
  return left[i] + (left[i + 1] - left[i]) * (x - i);
}

// By hour h (bars before h are done): share of days whose final high / low is already in.
export function extremesDone(S) {
  return Array.from({ length: HOURS + 1 }, (_, h) => {
    const r = S.map((s) => { const d = s.bars.slice(0, h).filter(Boolean); return d.length ? { hi: Math.max(...d.map((b) => b.h)) >= s.h, lo: Math.min(...d.map((b) => b.l)) <= s.l } : { hi: false, lo: false }; });
    return { hi: (r.filter((x) => x.hi).length / r.length) * 100, lo: (r.filter((x) => x.lo).length / r.length) * 100, any: (r.filter((x) => x.hi || x.lo).length / r.length) * 100 };
  });
}

export const USED = [0, 0.25, 0.4, 0.55, 0.7, 0.85, 1, 1.25, 1.6, Infinity]; // range done so far, in ATR
// Given the hour and the range already done, where the day's range ends: quartiles in ATR and chance of a new extreme.
export function rangeAhead(S) {
  return Array.from({ length: HOURS }, (_, h) => USED.slice(1).map((hi, k) => {
    const fin = [];
    let ext = 0;
    // neighbouring hours are pooled so every cell has enough days
    for (const hh of [h - 1, h, h + 1]) {
      if (hh < 1 || hh > HOURS - 1) continue;
      for (const s of S) {
        const d = s.bars.slice(0, hh).filter(Boolean);
        if (!d.length) continue;
        const H = Math.max(...d.map((b) => b.h)), L = Math.min(...d.map((b) => b.l)), u = (H - L) / s.atr;
        if (u < USED[k] || u >= hi) continue;
        fin.push((s.h - s.l) / s.atr);
        if (s.h > H || s.l < L) ext++;
      }
    }
    return fin.length < 45 ? null : { n: Math.round(fin.length / 3), p25: quantile(fin, 0.25), p50: quantile(fin, 0.5), p75: quantile(fin, 0.75), ext: (ext / fin.length) * 100 };
  }));
}
export const usedBucket = (u) => USED.findIndex((_, k) => u >= USED[k] && u < USED[k + 1]);

// Does the move so far keep going? z = move since the open / sigma of the time elapsed, against the rest of the session.
export function followThrough(S, left) {
  const cuts = [[1, Infinity, 'Sube más de 1σ'], [0.4, 1, 'Sube algo'], [-0.4, 0.4, 'Plano'], [-1, -0.4, 'Baja algo'], [-Infinity, -1, 'Baja más de 1σ']];
  const at = (h) => cuts.map(([a, b, label]) => {
    const r = [];
    for (const s of S) {
      const p = s.bars.slice(0, h).filter(Boolean).at(-1)?.c;
      if (p == null) continue;
      const z = (p - s.o) / (0.62 * s.atr * Math.sqrt(1 - left[h] || 1e-9));
      if (z >= a && z < b) r.push((s.c - p) / s.atr);
    }
    return { label, n: r.length, up: r.length ? (r.filter((x) => x > 0).length / r.length) * 100 : null, mean: r.length ? mean(r) : null };
  });
  return { h9: at(9), h14: at(14), h17: at(17) };
}

// Asia range (first 9 hours): how often London/New York take it, which side first, and whether that side wins the day.
export function asiaBreak(S) {
  let none = 0, both = 0, first = 0, held = 0, up = 0, upHeld = 0, down = 0, downHeld = 0;
  const w = [];
  for (const s of S) {
    const a = s.bars.slice(0, 9).filter(Boolean), rest = s.bars.slice(9).filter(Boolean);
    if (a.length < 8 || rest.length < 12) continue;
    const H = Math.max(...a.map((b) => b.h)), L = Math.min(...a.map((b) => b.l));
    w.push((H - L) / s.atr);
    const i = rest.findIndex((b) => b.h > H || b.l < L);
    if (i < 0) { none++; continue; }
    const bU = rest.some((b) => b.h > H), bD = rest.some((b) => b.l < L);
    if (bU && bD) both++;
    const b = rest[i];
    if (b.h > H && b.l < L) continue; // both in the same hour: no first side
    first++;
    if (b.h > H) { up++; if (s.c > H) { held++; upHeld++; } } else { down++; if (s.c < L) { held++; downHeld++; } }
  }
  const n = w.length, p = (a, b) => (b ? (a / b) * 100 : null);
  return { n, width: median(w), none: p(none, n), both: p(both, n), first, held: p(held, first), up, upHeld: p(upHeld, up), down, downHeld: p(downHeld, down) };
}

// Every level of the Hoy page, put to the test: at its first touch in a session, does price go R beyond it before it
// goes R back? R = 0.25 ATR. A random walk breaks 50 % of the time; hours that hit both sides count half.
export function levelTest(S) {
  const R = 0.25, kinds = new Map(), add = (k, r) => { if (!kinds.has(k)) kinds.set(k, []); kinds.get(k).push(r); };
  const wk = (d) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x.toISOString().slice(0, 10); };
  for (let i = 6; i < S.length; i++) {
    const s = S[i], p = S[i - 1], r = R * s.atr, wp = S.slice(Math.max(0, i - 11), i).filter((x) => wk(x.date) === wk(new Date(Date.parse(wk(s.date)) - 3 * 864e5).toISOString().slice(0, 10)));
    const a = s.bars.slice(0, 9).filter(Boolean);
    const L = [['Máximo de ayer', p.h, 0], ['Mínimo de ayer', p.l, 0], ['Cierre de ayer', p.c, 1], ['Máximo de Asia', Math.max(...a.map((b) => b.h)), 9], ['Mínimo de Asia', Math.min(...a.map((b) => b.l)), 9]];
    if (wp.length >= 3) L.push(['Máximo semana anterior', Math.max(...wp.map((x) => x.h)), 0], ['Mínimo semana anterior', Math.min(...wp.map((x) => x.l)), 0]);
    const c100 = Math.round(s.o / 100) * 100;
    L.push(['Número redondo (100)', c100, 0]);
    for (const [k, lv, from] of L) {
      const bars = s.bars.slice(from).filter(Boolean);
      const start = from ? s.bars.slice(0, from).filter(Boolean).at(-1)?.c : s.o;
      if (start == null || Math.abs(start - lv) < 0.1 * s.atr) continue; // opened on top of it: no approach
      const dir = lv > start ? 1 : -1;
      const t = bars.findIndex((b) => (dir > 0 ? b.h >= lv : b.l <= lv));
      if (t < 0) { add(k, null); continue; }
      let res = 0.5, done = false;
      for (let j = t; j < bars.length; j++) {
        const b = bars[j], beyond = dir > 0 ? b.h >= lv + r : b.l <= lv - r;
        // in the touch hour the bar also holds the way there, so only its close can prove the return
        const back = j === t ? (dir > 0 ? b.c <= lv - r : b.c >= lv + r) : dir > 0 ? b.l <= lv - r : b.h >= lv + r;
        if (beyond && back) { done = true; break; }
        if (beyond) { res = 1; done = true; break; }
        if (back) { res = 0; done = true; break; }
      }
      if (done) add(k, res);
    }
  }
  return [...kinds].map(([k, v]) => {
    const t = v.filter((x) => x != null), q = mean(t);
    return { k, days: v.length, n: t.length, touch: (t.length / v.length) * 100, brk: q * 100, se: Math.sqrt((q * (1 - q)) / t.length) * 100 };
  });
}

// Do our touch probabilities keep their promise? Levels ±0.25/0.5/1 ATR away at 8:00 and 14:00 Madrid-ish hours,
// with the old clock-time sigma and with the variance profile. Returns predicted vs real share and Brier scores.
export function touchCheck(S, left, sigmaAtr = 0.62) {
  const buckets = Array.from({ length: 5 }, () => ({ n: 0, p: 0, hit: 0 }));
  let bC = 0, bV = 0, n = 0;
  for (const s of S) for (const h of [4, 9, 14, 17]) {
    const p = s.bars.slice(0, h).filter(Boolean).at(-1)?.c, rest = s.bars.slice(h).filter(Boolean);
    if (p == null || !rest.length) continue;
    const H = Math.max(...rest.map((b) => b.h)), L = Math.min(...rest.map((b) => b.l));
    for (const k of [-1, -0.5, -0.25, 0.25, 0.5, 1]) {
      const d = k * s.atr, hit = k > 0 ? H >= p + d : L <= p + d, sg = sigmaAtr * s.atr;
      const pc = touchProb(d, sg * Math.sqrt(1 - h / HOURS)), pv = touchProb(d, sg * Math.sqrt(left[h]));
      bC += (pc - hit) ** 2; bV += (pv - hit) ** 2; n++;
      const b = buckets[Math.min(4, Math.floor(pv * 5))];
      b.n++; b.p += pv; b.hit += hit;
    }
  }
  return { n, brierClock: bC / n, brierVar: bV / n, buckets: buckets.map((b) => ({ n: b.n, p: b.n ? (b.p / b.n) * 100 : null, real: b.n ? (b.hit / b.n) * 100 : null })) };
}
