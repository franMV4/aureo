// The morning report: one headline and a few sentences that put the day's numbers together. Rule-based, no I/O.
const nf = (v, d = 0) => { const [i, f] = Math.abs(v).toFixed(d).split('.'); return `${v < 0 ? '−' : ''}${i.replace(/\B(?=(\d{3})+$)/g, '.')}${f ? ',' + f : ''}`; };

// how each release is named inside a sentence: [with article, plural?]
const EVENT = { nfp: ['las nóminas de EE. UU.', 1], unrate: ['la tasa de paro de EE. UU.'], cpi: ['el IPC de EE. UU.'], corecpi: ['el IPC de EE. UU.'], ppi: ['los precios de producción', 1], retail: ['las ventas minoristas', 1], gdp: ['el PIB de EE. UU.'], pce: ['el PCE'], claims: ['las peticiones de desempleo', 1], fomc: ['la decisión de la Fed'] };
export const eventPhrase = (e) => EVENT[e.kind] ?? null;

// x: { price, d1, sigmaPct, closed, range, atr, used (0-1 of ATR), hour, ahead, ext, next: {kind,t,time,abs,n}, up, down, total, prevTotal, max }
export function dayReport(x) {
  const z = x.d1 / x.sigmaPct, a = Math.abs(z), up = z > 0;
  const move = a < 0.35 ? 'apenas se mueve' : a < 1 ? (up ? 'sube' : 'baja') : a < 2 ? (up ? 'sube con fuerza' : 'cae con fuerza') : up ? 'se dispara' : 'se desploma';
  const ev = x.next && eventPhrase(x.next);
  let title;
  if (x.closed) title = `Mercado cerrado. El oro terminó en ${nf(x.price)} $`;
  else if (ev && x.next.mins <= 30) title = `Faltan ${x.next.mins} minutos para ${ev[0]}`;
  else if (ev) title = `El oro ${move} y ${ev[1] ? 'faltan' : 'falta'} ${ev[0]}`;
  else if (x.used >= 0.85) title = `El oro ${move} y ya ha hecho el recorrido de un día entero`;
  else if (x.hour >= 12 && x.used < 0.5) title = `El oro ${move} en un día más corto de lo normal`;
  else title = `El oro ${move} y le queda recorrido`;

  const s = [];
  if (!x.closed && x.range != null) {
    let t = `Ha recorrido ${nf(x.range)} $, el ${nf(x.used * 100)} % de un día normal.`;
    if (x.ahead) {
      const left = x.ahead.p50 * x.atr - x.range;
      t += left > 0.08 * x.atr ? ` Los días que a esta hora iban así acabaron en ${nf(x.ahead.p50 * x.atr)} $ de rango, unos ${nf(left)} $ más.` : ' Los días que a esta hora iban así apenas ampliaron el rango.';
    }
    s.push(t);
  }
  if (!x.closed && x.ext && a >= 0.35) s.push(`El ${up ? 'máximo' : 'mínimo'} del día ya estaba hecho a esta hora en ${nf(up ? x.ext.hi : x.ext.lo)} de cada 100 sesiones.`);
  if (ev && x.next.abs) s.push(`A las ${x.next.time} ${ev[1] ? 'salen' : 'sale'} ${ev[0]}: el oro se suele mover ${nf(x.next.abs)} $ en la hora siguiente (${x.next.n} veces medidas).`);
  if (x.up || x.down) {
    const leg = (l, w) => l && `${w} ${nf(l.trigger)} $ (${nf(l.pTrigger)} % de llegar ${x.closed ? 'en una sesión' : 'hoy'})`;
    s.push(`Niveles con peso: ${[leg(x.up, 'por arriba'), leg(x.down, 'por abajo')].filter(Boolean).join(' y ')}.`);
  }
  if (x.total != null) {
    const w = x.total >= 3 ? 'a favor del oro' : x.total <= -3 ? 'en contra del oro' : 'repartido';
    s.push(`El fondo de estas semanas está ${w}${x.prevTotal != null && x.prevTotal !== x.total ? `, y ${x.total > x.prevTotal ? 'mejora' : 'empeora'} desde la sesión anterior` : ''}.`);
  }
  return { title: title.endsWith('.') ? title : title + '.', body: s };
}
