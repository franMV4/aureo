'use strict';
// HOY · the day in five chapters: the report, the session map, the plan, the balance, risk and agenda.

// ---------- the session map: what has happened and where price can be until the close, in one drawing ----------
// past = 15-minute candles; future = probability density from `cone` (deviation in $ from now at each time)
const SHORT = [[/^Máximo de ayer/, 'Máx. ayer'], [/^Mínimo de ayer/, 'Mín. ayer'], [/^Cierre de ayer/, 'Cierre ayer'], [/^Máximo semana.*/, 'Máx. semana'], [/^Mínimo semana.*/, 'Mín. semana'], [/^Máximo mes.*/, 'Máx. mes'], [/^Mínimo mes.*/, 'Mín. mes'], [/^Apertura semanal/, 'Abre semana'], [/^Apertura mensual/, 'Abre mes'], [/^VWAP de la sesión/, 'VWAP de hoy'], [/^Máximo de Asia/, 'Máx. Asia'], [/^Mínimo de Asia/, 'Mín. Asia'], [/^Zona de giro.*/, 'Zona de giro'], [/^Número redondo.*/, 'Redondo']];
const shortLabel = (l) => { for (const [re, s] of SHORT) if (re.test(l)) return l.replace(re, s).replace(/\s*\(en curso\)/, ''); return l; };
// a merged level is named by its most telling origin, never by the round number if there is another
const lvName = (l) => l.labels.find((x) => !x.startsWith('Número')) ?? l.labels[0];

function sessionMap(el) {
  el.innerHTML = '<canvas></canvas><svg aria-hidden="true"></svg><div class="tip"></div>';
  el.tabIndex = 0;
  el.setAttribute('role', 'img');
  const cv = $('canvas', el), svg = $('svg', el), tip = $('.tip', el);
  let d, plan = {}, G = null, hot = -1, poured = false, cur = null;

  const sAt = (t) => { // deviation at time t, interpolated on the cone
    const c = d.cone;
    if (!c.length || t <= G.now) return 0;
    let a = { t: G.now, s: 0 };
    for (const b of c) { if (b.t >= t) return Math.sqrt(a.s ** 2 + (b.s ** 2 - a.s ** 2) * ((t - a.t) / (b.t - a.t || 1))); a = b; }
    return a.s;
  };
  function density() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = G.W * dpr; cv.height = G.H * dpr;
    const x0 = G.x(G.now), x1 = G.x(d.session.end), w = 180, h = 240;
    if (!d.cone.length || x1 - x0 < 4) return;
    const off = Object.assign(document.createElement('canvas'), { width: w, height: h }), c = off.getContext('2d'), im = c.createImageData(w, h);
    const rgb = [1, 3, 5].map((i) => parseInt(css('--oro', el).slice(i, i + 2), 16));
    for (let i = 0; i < w; i++) {
      const s = Math.max(0.6, sAt(G.now + ((i + 0.5) / w) * (d.session.end - G.now)));
      const peak = 0.3 + 0.55 * Math.min(1, (0.28 * G.sEnd) / s); // bright at the spout, thinner as it spreads
      for (let j = 0; j < h; j++) {
        const z = (G.p(G.T + ((j + 0.5) / h) * G.ih) - d.price) / s, k = (j * w + i) * 4;
        [im.data[k], im.data[k + 1], im.data[k + 2]] = rgb;
        im.data[k + 3] = 255 * peak * Math.exp(-0.5 * z * z);
      }
    }
    c.putImageData(im, 0, 0);
    const g = cv.getContext('2d');
    g.scale(dpr, dpr);
    g.imageSmoothingQuality = 'high';
    g.drawImage(off, x0, G.T, x1 - x0, G.ih);
    if (!poured && !still()) {
      const from = `inset(0 ${(100 * (1 - x0 / G.W)).toFixed(1)}% 0 0)`;
      cv.animate([{ clipPath: from }, { clipPath: 'inset(0 0% 0 0)' }], { duration: 1100, easing: 'cubic-bezier(.3,0,.1,1)' });
    }
    poured = true;
  }
  function draw() {
    const W = el.clientWidth, H = el.clientHeight;
    if (!W || !d) return;
    const narrow = W < 640, R = narrow ? 96 : 138, T = 34, B = 46, L = 4, ih = H - T - B, iw = W - L - R, S = d.session, now = Math.min(Date.now(), S.end);
    // on a phone the past is cut to the last hours, the future is what the map is for
    const t0 = narrow ? Math.max(S.start, now - 7 * 36e5) : S.start, bars = d.bars.filter((b) => b.t * 1000 >= t0);
    const sEnd = d.cone.at(-1)?.s ?? 0, mine = [plan.entry, plan.invalid, plan.target].filter((v) => v && Math.abs(v - d.price) < 1.6 * d.atr);
    let lo = Math.min(d.price - 2.1 * sEnd, ...bars.map((b) => b.l), ...mine), hi = Math.max(d.price + 2.1 * sEnd, ...bars.map((b) => b.h), ...mine);
    const pad = (hi - lo) * 0.03 || 1; lo -= pad; hi += pad;
    G = { W, H, T, ih, now, sEnd, x: (t) => L + ((t - t0) / (S.end - t0)) * iw, y: (p) => T + ((hi - p) / (hi - lo)) * ih, p: (y) => hi - ((y - T) / ih) * (hi - lo), t: (x) => t0 + ((x - L) / iw) * (S.end - t0), xr: L + iw, t0 };
    const { x, y } = G, f = (v) => v.toFixed(1), xn = x(now);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    let h = '';
    // time axis and the three sessions
    const bot = T + ih, step = (narrow ? 4 : 3) * 36e5;
    for (let t = Math.ceil(t0 / 36e5) * 36e5; t < S.end; t += 36e5) if (+fTime.format(t).slice(0, 2) % (step / 36e5) === 0) h += `<line x1="${f(x(t))}" x2="${f(x(t))}" y1="${bot}" y2="${bot + 5}" stroke="var(--tinta-2)"/><text x="${f(x(t))}" y="${bot + 18}" text-anchor="middle">${fTime.format(t)}</text>`;
    h += `<line x1="${L}" x2="${G.xr}" y1="${bot}" y2="${bot}" stroke="var(--tinta-2)"/>`;
    for (const [n, a, b] of [['Asia', S.start, S.asiaEnd], ['Londres', S.asiaEnd, S.londonEnd], ['Nueva York', S.londonEnd, S.end]]) {
      const xa = x(Math.max(a, t0)), xb = x(b);
      if (b <= t0 || xb - xa < 44) continue;
      h += `<text x="${f((xa + xb) / 2)}" y="${H - 6}" text-anchor="middle" style="fill:var(--tinta);font-weight:600">${n}</text>`;
      if (a > t0) h += `<line x1="${f(xa)}" x2="${f(xa)}" y1="${T}" y2="${H}" stroke="var(--linea)"/>`;
    }
    // level lines, then their labels pushed apart in the right column
    const lv = d.levels.map((l, i) => ({ ...l, i, y: y(l.p) })).filter((l) => l.p > lo && l.p < hi);
    const room = Math.floor(ih / 33) - 1;
    while (lv.length > room) lv.splice(lv.indexOf([...lv].sort((a, b) => a.weight - b.weight)[0]), 1);
    const tags = [...lv.map((l) => ({ l, y: l.y })), { y: y(d.price), px: 1 }].sort((a, b) => a.y - b.y);
    tags.forEach((t) => (t.ty = t.y));
    for (let k = 0; k < 60; k++) for (let i = 1; i < tags.length; i++) { const g = 33 - (tags[i].ty - tags[i - 1].ty); if (g > 0) { tags[i - 1].ty -= g / 2; tags[i].ty += g / 2; } }
    const over = tags.at(-1).ty - (bot - 8); if (over > 0) for (let i = tags.length - 1, lim = bot - 8; i >= 0; i--, lim -= 33) tags[i].ty = Math.min(tags[i].ty, lim);
    for (let i = 0, lim = T + 8; i < tags.length; i++, lim += 33) tags[i].ty = Math.max(tags[i].ty, lim);
    h += `<text x="${W}" y="${T - 18}" text-anchor="end">Se toca hoy</text>`;
    for (const t of tags) {
      const a = G.xr, b = G.xr + 12;
      if (t.px) { h += `<g><path d="M${a} ${f(t.y)}L${b} ${f(t.ty - 13)}H${W}V${f(t.ty + 13)}H${b}Z" class="px"/><text class="px-t" x="${b + 6}" y="${f(t.ty + 5)}">${nf(d.price, 1)}</text></g>`; continue; }
      const l = t.l, pr = pTouch(l.p - d.price, sEnd);
      h += `<g class="nv${l.i === hot ? ' on' : ''}"><line x1="${L}" x2="${a}" y1="${f(l.y)}" y2="${f(l.y)}" ${l.strong ? 'stroke-opacity=".95"' : 'stroke-opacity=".6" stroke-dasharray="5 5"'}/><path d="M${a} ${f(l.y)}L${b} ${f(t.ty)}"/>
        <text class="p" x="${b + 6}" y="${f(t.ty + 1)}">${nf(l.p, narrow ? 0 : 1)}</text><text x="${W}" y="${f(t.ty + 1)}" text-anchor="end" style="fill:var(--tinta);font-weight:650">${d.cone.length ? (pr < 1 ? '<1' : nf(pr, 0)) + ' %' : ''}</text><text x="${b + 6}" y="${f(t.ty + 14)}" style="fill:var(--tinta-2)">${esc(shortLabel(lvName(l)))}</text></g>`;
    }
    // contours of the density: half of the cases and nine in ten
    if (d.cone.length) {
      for (const [z, name] of [[0.6745, '1 de cada 2'], [1.6449, '9 de cada 10']]) {
        for (const sg of [1, -1]) h += `<path fill="none" stroke="var(--oro)" stroke-opacity=".75" stroke-width="1.25" d="M${f(xn)},${f(y(d.price))}${d.cone.map((c) => `L${f(x(c.t))},${f(y(d.price + sg * z * c.s))}`).join('')}"/>`;
        if (G.xr - xn > 120) h += `<text x="${G.xr - 6}" y="${f(y(d.price + z * sEnd) - 6)}" text-anchor="end" style="fill:var(--tinta);paint-order:stroke;stroke:var(--fondo);stroke-width:4px;stroke-linejoin:round">${name}</text>`;
      }
    }
    // candles
    const bw = Math.max(1.6, Math.min(9, (x(t0 + 9e5) - x(t0)) * 0.68));
    for (const up of [1, 0]) {
      const bs = bars.filter((b) => (b.c >= b.o) === !!up);
      h += `<path stroke="var(--${up ? 'up' : 'down'})" d="${bs.map((b) => `M${f(x(b.t * 1000 + 45e4))},${f(y(b.h))}V${f(y(b.l))}`).join('')}"/><path fill="var(--${up ? 'up' : 'down'})" d="${bs.map((b) => { const a = y(Math.max(b.o, b.c)), z = Math.max(1, y(Math.min(b.o, b.c)) - a); return `M${f(x(b.t * 1000 + 45e4) - bw / 2)},${f(a)}h${f(bw)}v${f(z)}h${f(-bw)}z`; }).join('')}"/>`;
    }
    // releases still to come, one per minute, the one that moves gold most
    const red = new Map();
    for (const e of d.events) if (e.impact === 'High' && e.t > now && e.t < S.end && (e.react?.n >= 5 ? e.react.absUsd : 0) >= (red.get(e.t)?.react?.absUsd ?? 0)) red.set(e.t, e);
    for (const e of red.values()) {
      const X = x(e.t), right = X > G.xr - 170, txt = `${fTime.format(e.t)} ${narrow ? evName(e.title).split(' ')[0] : evName(e.title)}${e.react?.n >= 5 ? ` ±${nf(e.react.absUsd, 0)} $` : ''}`;
      h += `<g class="ev"><line x1="${f(X)}" x2="${f(X)}" y1="${T - 12}" y2="${bot}"/><text x="${f(right ? Math.max(X + 4, txt.length * 6.6) : X - 4)}" y="${T - 18}" text-anchor="${right ? 'end' : 'start'}">${esc(txt)}</text></g>`;
    }
    // now, and the user's plan
    if (!d.closed) h += `<line class="ahora" x1="${f(xn)}" x2="${f(xn)}" y1="${T}" y2="${bot}"/><text x="${f(xn - 5)}" y="${bot - 8}" text-anchor="end" style="fill:var(--tinta);font-weight:600;paint-order:stroke;stroke:var(--fondo);stroke-width:4px">ahora</text>`;
    for (const [k, n] of [['entry', 'Tu entrada'], ['invalid', 'Tu invalidación'], ['target', 'Tu objetivo']]) if (plan[k] > lo && plan[k] < hi) h += `<g class="plan"><line x1="${L}" x2="${G.xr}" y1="${f(y(plan[k]))}" y2="${f(y(plan[k]))}" ${k === 'entry' ? '' : 'stroke-dasharray="6 4"'}/><text x="${L + 4}" y="${f(y(plan[k]) - 6)}">${n} ${nf(plan[k], 1)}</text></g>`;
    svg.innerHTML = h + '<g class="curs"></g>';
    density();
    if (cur) show(cur.t, cur.p);
    const near = lv.filter((l) => l.strong).map((l) => `${shortLabel(lvName(l))} en ${nf(l.p, 0)}, ${nf(pTouch(l.p - d.price, sEnd), 0)} % de tocarse`).join('; ');
    el.setAttribute('aria-label', `Mapa de la sesión del oro. Precio ${nf(d.price, 0)} $. ${d.cone.length ? `Hasta el cierre, 1 de cada 2 veces se queda entre ${nf(d.price - 0.6745 * sEnd, 0)} y ${nf(d.price + 0.6745 * sEnd, 0)}, y 9 de cada 10 entre ${nf(d.price - 1.6449 * sEnd, 0)} y ${nf(d.price + 1.6449 * sEnd, 0)}. ` : ''}${near}. Flechas para recorrer las horas.`);
  }
  function show(t, p) {
    if (!G) return;
    t = Math.max(G.t0, Math.min(d.session.end, t));
    cur = { t, p };
    const X = G.x(t), past = t <= G.now, b = past ? d.bars.filter((b) => b.t * 1000 <= t).at(-1) : null, s = sAt(t), Y = G.y(p ?? b?.c ?? d.price);
    const r = (z) => `${nf(d.price - z * s, 0)} a ${nf(d.price + z * s, 0)}`;
    $('.curs', svg).innerHTML = `<line class="cur" x1="${X}" x2="${X}" y1="${G.T}" y2="${G.T + G.ih}"/>${p == null ? '' : `<line class="cur" x1="4" x2="${G.xr}" y1="${Y}" y2="${Y}"/>`}`;
    tip.innerHTML = past && b ? `<div>${fTime.format(b.t * 1000)}</div><div>Máximo <b>${nf(b.h, 1)}</b></div><div>Mínimo <b>${nf(b.l, 1)}</b></div><div>Cierre <b>${nf(b.c, 1)}</b></div>`
      : `<div>A las ${fTime.format(t)}</div><div>1 de cada 2: <b>${r(0.6745)}</b></div><div>9 de cada 10: <b>${r(1.6449)}</b></div>${p == null ? '' : `<div>Tocar ${nf(p, 0)} antes de esa hora: <b>${nf(pTouch(p - d.price, s), 0)} %</b></div>`}`;
    tip.classList.add('on');
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    tip.style.transform = `translate(${X + 14 + tw > G.xr ? Math.max(0, X - tw - 14) : X + 14}px, ${Math.max(0, Math.min(G.H - th, Y - th - 10 < 0 ? Y + 14 : Y - th - 10))}px)`;
  }
  const hide = () => { cur = null; tip.classList.remove('on'); const c = $('.curs', svg); if (c) c.innerHTML = ''; };
  const at = (e) => { const r = el.getBoundingClientRect(); show(G.t(e.clientX - r.left), G.p(Math.max(G.T, Math.min(G.T + G.ih, e.clientY - r.top)))); };
  el.onpointermove = el.onpointerdown = (e) => G && at(e);
  el.onpointerleave = el.onblur = hide;
  el.onkeydown = (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key) || !G) return;
    e.preventDefault();
    show(e.key === 'Home' ? G.t0 : e.key === 'End' ? d.session.end : (cur?.t ?? G.now) + (e.key === 'ArrowLeft' ? -9e5 : 9e5), null);
  };
  const obs = new ResizeObserver(draw);
  obs.observe(el);
  onLeave(() => obs.disconnect());
  document.fonts?.ready.then(draw);
  return { update(x, p) { d = x; plan = p ?? {}; draw(); }, plan(p) { plan = p; draw(); }, hot(i) { if (hot !== i) { hot = i; draw(); } } };
}

// ---------- the assay balance: each factor is a weight, the beam leans to the heavier pan ----------
// wide and phone geometry: C centre, A arm, P half pan, w weight, R scale radius, S y of the total
const balG = () => (innerWidth <= 640 ? { C: 200, A: 104, P: 92, w: 84, R: 84, S: 318, H: 346 } : { C: 320, A: 210, P: 104, w: 96, R: 114, S: 232, H: 300 });
function balanceSvg(f) {
  const { C, A, P, w, R, S, H } = balG();
  const pan = (list, cx) => {
    let y = [226, 226];
    return list.map((x) => {
      const c = y[0] >= y[1] ? 0 : 1, big = Math.abs(x.score) > 1, h = big ? 46 : 25, X = list.length === 1 ? cx - w / 2 : cx - w - 1 + c * (w + 2);
      y[c] -= h + 2;
      return `<g><title>${esc(x.label)}: ${sgn(x.score, 0)}. ${esc(x.why)}</title><path class="metal" d="M${X} ${y[c] + h}v${-(h - 5)}q0 -5 5 -5h${w - 10}q5 0 5 5v${h - 5}z"/><text x="${X + w / 2}" y="${y[c] + h / 2 + 5}">${esc(x.label)}</text></g>`;
    }).join('');
  };
  const dn = f.list.filter((x) => x.score < 0).sort((a, b) => a.score - b.score), up = f.list.filter((x) => x.score > 0).sort((a, b) => b.score - a.score);
  const side = (cx, list, label) => `<g class="cuelga" data-cx="${cx}"><path class="hilo" d="M${cx} 70L${cx - P} 230M${cx} 70L${cx + P} 230"/>${pan(list, cx)}<path class="metal" d="M${cx - P - 6} 228h${2 * P + 12}q-14 20 -${P + 6} 20t-${P + 6} -20z"/><text class="lado" x="${cx}" y="272">${label}</text></g>`;
  const tick = (v) => { const a = (v / f.max) * 34 * (Math.PI / 180), s = R - (v % 6 ? 6 : 12); return `<line class="escala" x1="${C + s * Math.sin(a)}" x2="${C + R * Math.sin(a)}" y1="${70 + s * Math.cos(a)}" y2="${70 + R * Math.cos(a)}"/>`; };
  return `<svg class="balanza" viewBox="0 0 ${2 * C} ${H}" role="img" aria-label="Balanza de factores: total ${sgn(f.total, 0)} de ±${f.max}. Empujan hacia arriba: ${up.map((x) => x.label).join(', ') || 'ninguno'}. Empujan hacia abajo: ${dn.map((x) => x.label).join(', ') || 'ninguno'}.">
    <path class="hilo" d="M${C} 16v54" stroke-width="3"/><circle class="metal" cx="${C}" cy="12" r="7"/>
    ${[-12, -9, -6, -3, 0, 3, 6, 9, 12].map(tick).join('')}
    ${side(C - A, dn, 'Empujan hacia abajo')}${side(C + A, up, 'Empujan hacia arriba')}
    <g class="brazo" style="transform-origin:${C}px 70px"><path class="metal" d="M${C - A - 4} 66Q${C} 50 ${C + A + 4} 66v8Q${C} 84 ${C - A - 4} 74z"/><g class="aguja"><path class="metal" d="M${C - 3} 74h6l-3 ${R - 14}z"/></g><circle class="metal" cx="${C}" cy="70" r="11"/></g>
    <text class="suma" x="${C}" y="${S}">${f.total === 0 ? '0' : sgn(f.total, 0)}</text><text class="pie" x="${C}" y="${S + 21}">de ±${f.max}</text></svg>`;
}
// beam ±10°; the needle shows the same total on the scale, amplified and mirrored (it hangs below the pivot)
function tilt(svg, total, max) {
  const C = svg.viewBox.baseVal.width / 2, A = C === 200 ? 104 : 210;
  const r = Math.max(-1, Math.min(1, total / max)), a = r * 13;
  $('.brazo', svg).style.transform = `rotate(${a}deg)`;
  const ag = $('.aguja', svg); ag.style.transformOrigin = `${C}px 70px`; ag.style.transition = 'transform 1.1s var(--muelle)'; ag.style.transform = `rotate(${-a - r * 34}deg)`;
  $$('.cuelga', svg).forEach((g) => { const s = g.dataset.cx > C ? 1 : -1, t = (a * Math.PI) / 180; g.style.transform = `translate(${(s * A * (Math.cos(t) - 1)).toFixed(1)}px, ${(s * A * Math.sin(t)).toFixed(1)}px)`; });
}

const meter = (v, mx) => `<div class="gauge" aria-hidden="true">${Math.abs(v) > mx * 0.02 ? `<i class="${v > 0 ? 'pos' : 'neg'}" style="${v > 0 ? 'left' : 'right'}:50%;width:${(Math.min(1, Math.abs(v) / mx) * 50).toFixed(1)}%"></i>` : ''}</div>`;

function pageToday(view) {
  view.innerHTML = `
    <section class="parte"><div class="ancho"><div><p class="fecha" id="t-date">Sesión de hoy</p><h1 id="t-h1">Leyendo el mercado…</h1></div><div class="panel precio" id="t-px"></div><ul class="frases" id="t-body"></ul></div></section>
    ${tramo(`<div class="panel"><div class="mapa" id="t-map"></div><div class="leyenda-mapa"><span><i style="background:linear-gradient(90deg,var(--down) 46%,transparent 46% 54%,var(--up) 54%)"></i>Velas de 15 min</span><span><i style="background:linear-gradient(90deg,var(--oro),transparent)"></i>Dónde puede estar</span><span><i style="height:0;border-top:2px solid var(--oro)"></i>Nivel con peso</span><span class="solo-ancho"><i style="height:0;border-top:2px dashed var(--ojo)"></i>Dato que falta por salir</span></div><div class="mapa-pie" id="t-foot"></div></div>`, 'Hasta dónde puede llegar hoy', '', '<span id="t-touch"></span>', 'A la izquierda de «ahora», las velas de 15 minutos de la sesión. A la derecha, dónde puede estar el precio a cada hora hasta el cierre: cuanto más brilla el oro, más probable. Sale de la volatilidad prevista para hoy, del horario en que el oro suele moverse y de los datos que quedan por salir. No apuesta por ninguna dirección.<br><br>La columna de la derecha dice cuánto cuesta llegar a cada nivel: la probabilidad de que el precio lo toque antes del cierre. Las líneas continuas son los niveles con más peso; las azules, tu plan. Pasa el dedo o el ratón para leer cualquier punto.')}
    ${tramo(`<div class="grid">
      <div class="c7 pila">${panel('t-scn', 'Los dos caminos', 'si rompe un nivel con peso', 'c12', undefined, 'Reglas fijas: la activación es el nivel de más peso entre los cercanos, a 0,2 ATR o más del precio y con al menos un 15 % de tocarse hoy (un 5 % si no hay otro). La invalidación queda a 0,25 ATR (1 R) y el objetivo, en el siguiente nivel que pague 1,5 R o más.<br><br>«Objetivo antes que invalidación» es lo que saldría al azar una vez activado. Con esa probabilidad no se gana ni se pierde: la ventaja la pone tu lectura, no el dibujo.', 'h3')}
        ${panel('t-lv', 'Niveles de hoy', '', 'c12', undefined, '«Rompe» es lo que ha pasado desde agosto de 2024 al tocar cada nivel por primera vez en la sesión: cuántas veces avanzó 0,25 ATR más allá antes de volver lo mismo. Una moneda daría el 50 %. Pasa el ratón por una fila para verla en el mapa.', 'h3')}</div>
      <div class="c5"><div class="panel" id="t-plan" style="position:sticky;top:calc(var(--barra) + 16px)"><div class="skeleton"></div></div></div></div>`, 'Tu plan, antes de operar')}
    ${tramo(`<div class="grid">${panel('t-fac', 'La balanza de estas semanas', '', 'c7', undefined, 'Seis factores de −2 a +2. Cada pesa es un factor; las grandes valen 2. El brazo arranca donde estaba ayer y se inclina hasta donde está hoy. Son motores de semanas: su acierto se mide a 20 sesiones, sin pisar ventanas, de 2021 a hoy, contra lo que acertaría quien apuesta en la misma proporción sin mirar.', 'h3')}
      ${panel('t-who', 'Quién lo mueve hoy', '', 'c5', undefined, 'Reparte el movimiento de la sesión entre el dólar, los tipos y lo que no explican ninguno de los dos, que es el movimiento propio del oro. Sale de cómo han ido juntos cada 15 minutos en los últimos 60 días.', 'h3')}
      ${panel('t-ftab', 'Cada pesa, con su razón', '', 'c12', undefined, '', 'h3')}</div>`, 'Qué empuja al oro')}
    ${tramo(`<div class="grid">${panel('t-ev', 'Datos de hoy', 'hora de Madrid', 'c4', undefined, '', 'h3')}${panel('t-risk', 'Cuánto se puede perder', 'por onza', 'c4', undefined, 'Movimiento esperado: una desviación de la volatilidad prevista; dos de cada tres días el oro se mueve menos. VaR 95 %: pérdida que solo se supera uno de cada veinte días, con cuatro años de historia. La media de esos días malos es el ES.', 'h3')}${panel('t-news', 'Titulares', 'por relevancia', 'c4', undefined, '', 'h3')}</div>
      <p class="disclaimer" style="margin-top:28px">Información para preparar tu sesión. No es asesoramiento ni una recomendación de compra o venta. Algunos mercados llegan con hasta 15 minutos de retraso.</p>`, 'Riesgo y agenda')}`;

  const map = sessionMap($('#t-map'));
  let first = true, plan = {}, D = null, title = '';
  const load = async () => {
    try {
      const j = await api('/api/m/today'), d = (D = j.data);
      if (!$('#t-h1')) return;
      setTopPrice(d.price, d.d1);
      if (first) plan = readPlan(d);
      report(d); foot(d); scen(d); levels(d); factors(d); risk(d); events(d); news(d);
      map.update(d, plan);
      if (first) planForm(d); else check();
      first = false;
    } catch (e) { if (first && $('#t-h1')) { $('#t-h1').textContent = 'No hay conexión con los datos.'; $('#t-body').innerHTML = `<li>${esc(e.message)}. Se vuelve a intentar en un minuto.</li>`; } ['t-scn', 't-lv', 't-fac', 't-ftab', 't-ev', 't-risk', 't-news'].forEach((id) => first && fail(id, e)); if (!first) console.error(e); }
    mod('vq').then(({ data }) => who(data)).catch((e) => fail('t-who', e));
  };
  mod('ses').then(({ data: s }) => {
    const b = s.touch?.buckets.filter((x) => x.n > 200), off = b?.reduce((t, x) => t + x.n * Math.abs(x.p - x.real), 0) / b?.reduce((t, x) => t + x.n, 0), el = $('#t-touch');
    if (el && b?.length) el.innerHTML = contraste(`±${nf(off, 0)} puntos`, '', `de error medio en ${nf(s.touch.n, 0)} pruebas de «se toca hoy»`, off < 5);
  }).catch(() => {});

  function report(d) {
    $('#t-date').textContent = `${cap(fDay.format(new Date(d.session.date + 'T12:00:00Z')))}${d.closed ? ', mercado cerrado' : d.session.current ? `, sesión de ${d.session.current}` : ''}`;
    if (d.report.title !== title) { title = d.report.title; const h = $('#t-h1'); h.setAttribute('aria-label', title); h.innerHTML = title.split(' ').map((w, i) => `<span class="palabra" aria-hidden="true" style="--i:${i}">${esc(w)}</span>`).join(' '); }
    $('#t-body').innerHTML = d.report.body.map((s) => `<li>${esc(s).replace(/ (?=[%$])/g, ' ')}</li>`).join('');
    const late = d.spot && Date.now() - d.spot.at > 20 * 6e4;
    $('#t-px').innerHTML = `<b>${nf(d.price, 1)} $</b><span class="chg ${dir(d.d1)}">${pc(d.d1)}, ${sgn(d.price - d.prevClose, 0, ' $')} desde ayer</span><small>${d.spot ? `Oro al contado (XAU/USD) a las ${fTime.format(d.spot.at)}${late ? ', con retraso' : ''}` : 'Futuro GC: ahora no llega el precio al contado'}</small>`;
  }
  function foot(d) {
    const s = d.scenarios.sigmaLeft, a = d.ahead;
    $('#t-foot').innerHTML = `${ro('Recorrido de hoy', `${nf(d.range, 0)} $`, `${nf(d.rangeAtr, 0)} % de un día normal (${nf(d.atr, 0)} $)`)}
      ${d.closed ? '' : ro('Le queda', `±${nf(0.6745 * s, 0)} $`, '1 de cada 2 veces cerrará dentro de esa distancia')}
      ${a ? ro('Recorrido al cierre', `${nf(Math.max(d.range, a.p25 * d.atr), 0)} a ${nf(a.p75 * d.atr, 0)} $`, `la mitad central de ${a.n} sesiones que a esta hora iban así`) : ''}
      ${d.ext && !d.closed ? ro('Máximo y mínimo hechos', `${nf(d.ext.hi, 0)} y ${nf(d.ext.lo, 0)} %`, 'de las sesiones ya tenían a esta hora su máximo y su mínimo') : ''}`;
  }
  function scen(d) {
    const s = d.scenarios, leg = (x, up) => {
      const h = `<h3>${ic(up ? 'arrow-up-right' : 'arrow-down-right')}Si rompe ${up ? 'por arriba' : 'por abajo'}</h3>`;
      return !x ? `<div class="leg">${h}<p class="empty">No hay un nivel con peso al que se pueda llegar hoy por ${up ? 'arriba' : 'abajo'}.</p></div>` : `<div class="leg ${up ? 'sube' : 'baja'}">${h}
        <div class="paso act"><span>Se activa con un cierre de 15 min ${up ? 'por encima de' : 'por debajo de'}</span><b>${nf(x.trigger, 1)}</b><small>${esc(x.triggerWhy.slice(0, 3).join(', '))}</small></div>
        <div class="paso obj"><span>Objetivo</span><b>${nf(x.target, 1)}</b><small>${esc(x.targetWhy.slice(0, 2).join(', '))}, a ${nf(Math.abs(x.target - x.trigger), 0)} $</small></div>
        <div class="paso"><span>Deja de valer</span><b>${nf(x.invalid, 1)}</b><small>arriesgas 1 para ganar ${nf(x.rr, 1)}</small></div>
        <p class="prob"><b>${nf(x.pTrigger, 0)} %</b> de activarse hoy. Después, <b>${nf(x.pWin, 0)} %</b> de ver el objetivo antes que la invalidación, si solo hubiera azar.</p>
        <div class="accion-fila"><button class="key sm" type="button" data-usar="${up ? 'up' : 'down'}">Llevar a mi plan</button></div></div>`;
    };
    fill('t-scn', `<div class="legs">${leg(s.up, true)}${leg(s.down, false)}</div>${s.range ? `<p class="reading" style="margin:20px 0 0">Entre <b>${nf(s.range.lo, 1)}</b> y <b>${nf(s.range.hi, 1)}</b> es rango: ${nf(s.range.width, 0)} $ sin ventaja para ningún lado.</p>` : ''}`);
  }
  function levels(d) {
    const st = (l) => { for (const x of l.labels) { const k = d.studies?.levels.find((y) => x.startsWith(y.k)); if (k && k.n >= 60) return k; } };
    const sEnd = d.cone.at(-1)?.s ?? 0, now = `<tr class="lv-now"><td><span class="px-l">${nf(d.price, 1)}</span></td><td colspan="3">Precio ahora</td></tr>`, rows = [];
    let placed = false;
    d.levels.forEach((l, i) => {
      if (sEnd && pTouch(l.p - d.price, sEnd) < 1) return; // out of reach today
      if (!placed && l.p < d.price) { rows.push(now); placed = true; }
      const k = st(l);
      rows.push(`<tr class="${l.strong ? 'lv-strong' : ''}" data-i="${i}"><td><span class="px-l">${nf(l.p, 1)}</span><span class="sub">${sgn(l.p - d.price, 0, ' $')}</span></td><td>${esc(l.labels.join(', '))}</td><td class="num">${sEnd ? `${nf(pTouch(l.p - d.price, sEnd), 0)} %` : '—'}</td><td class="num">${k ? `${nf(k.brk, 0)} %<span class="sub">${k.n} casos, ±${nf(k.se, 0)}</span>` : '<span class="dim">—</span>'}</td></tr>`);
    });
    if (!placed) rows.push(now);
    fill('t-lv', `<table class="tbl"><thead><tr><th>Precio</th><th>Qué es</th><th class="num">Se toca hoy</th><th class="num">Al tocarlo, rompe</th></tr></thead><tbody>${rows.join('')}</tbody></table><p class="nota">Ninguno de estos niveles rompe o aguanta de forma clara más que una moneda al aire. Sirven para ordenar el día, no para adivinarlo. <a href="/oro#sesion">La prueba completa</a>.</p>`);
    $$('#t-lv tr[data-i]').forEach((tr) => { tr.onpointerenter = () => { map.hot(+tr.dataset.i); tr.classList.add('on'); }; tr.onpointerleave = () => { map.hot(-1); tr.classList.remove('on'); }; });
  }

  // ---------- my plan: a checker that answers as you type ----------
  const local = () => { const p = store.get('plan', null); return p?.d === dayKey(Date.now()) ? p : null; };
  function readPlan(d) {
    let p = null;
    if (d.plan) try { p = { ...JSON.parse(d.plan.levels || '{}'), bias: d.plan.bias, note: d.plan.note }; } catch { /* old row */ }
    const l = local();
    return p ? { ...p, target: l?.target ?? null } : l ?? {};
  }
  const F = (k) => $(`#t-form [name=${k}]`), g = (k) => num(F(k)?.value);
  let bias = 0;
  function planForm(d) {
    const c = store.get('calc', { cap: 10000, risk: 1, lot: 100 }), v = (x, dd = 1) => (x ? nf(x, dd) : '');
    bias = plan.bias ?? 0;
    const inp = (k, l, val, ph = '') => `<label class="field">${l}<input name="${k}" inputmode="decimal" autocomplete="off" value="${val}" placeholder="${ph}"></label>`;
    $('#t-plan').innerHTML = `<div class="panel-h"><h3>Mi plan</h3></div>${help('Escribe entrada e invalidación y la página hace las cuentas al momento: cuánto pagas si sale bien, cuánto cuesta llegar hoy a la entrada, qué saldría solo por azar y qué tamaño corresponde a tu riesgo. Al guardarlo aparece en azul en el mapa y por la noche se evalúa solo en el Diario.')}
      <form id="t-form"><div class="campos">${inp('entry', 'Entrada', v(plan.entry), nf(d.price, 0))}${inp('invalid', 'Invalidación', v(plan.invalid))}${inp('target', 'Objetivo', v(plan.target))}${inp('cap', 'Capital (€)', v(c.cap, 0))}${inp('risk', 'Riesgo (%)', String(c.risk ?? 1).replace('.', ','))}${inp('lot', 'Onzas por lote', v(c.lot || 100, 0))}</div>
      <div id="t-check" aria-live="polite"></div>
      <div class="keyrow" role="group" aria-label="Sesgo del día" style="margin-top:20px">${[[1, 'Comprador'], [0, 'Neutral'], [-1, 'Vendedor']].map(([b, l]) => `<button class="key sm" type="button" data-b="${b}">${l}</button>`).join('')}</div>
      <label class="field" style="margin-top:14px">Qué tiene que pasar para entrar<textarea name="note" rows="2">${esc(plan.note ?? '')}</textarea></label>
      <div class="accion-fila"><button class="key go" type="submit">Guardar plan</button><span class="status" id="t-msg" role="status">${plan.entry || plan.note ? 'Este es tu plan de hoy.' : ''}</span></div></form>`;
    const f = $('#t-form');
    f.addEventListener('input', check);
    f.addEventListener('click', (e) => { const b = e.target.closest('[data-b]'); if (b) { bias = +b.dataset.b; paintBias(); } });
    f.addEventListener('submit', save);
    check();
  }
  const paintBias = () => $$('#t-form [data-b]').forEach((x) => x.setAttribute('aria-pressed', String(+x.dataset.b === bias)));
  function check() {
    const d = D, E = g('entry'), I = g('invalid'), T = g('target'), out = $('#t-check');
    if (!out) return;
    const C = { cap: g('cap'), risk: g('risk'), lot: g('lot') || 100 };
    store.set('calc', C);
    map.plan({ entry: E, invalid: I, target: T });
    if (!E || !I || E === I) { out.innerHTML = `<p class="nota" style="margin-top:16px">${E && E === I ? 'La invalidación no puede ser igual que la entrada.' : 'Con la entrada y la invalidación salen las cuentas. También puedes llevar aquí uno de los dos caminos.'}</p>`; return paintBias(); }
    const s = Math.sign(E - I), stop = Math.abs(E - I), sEnd = d.cone.at(-1)?.s ?? 0, pE = pTouch(E - d.price, sEnd), okT = T && (T - E) * s > 0, rr = okT ? Math.abs(T - E) / stop : null, pW = rr ? 100 / (1 + rr) : null;
    bias = s; paintBias();
    const eur = (C.cap * C.risk) / 100, oz = eur > 0 && d.eurusd ? (eur * d.eurusd) / stop : null;
    const W = [], ev = d.nextRed, at = stop / d.atr;
    if (T && !okT) W.push(`El objetivo tiene que estar ${s > 0 ? 'por encima' : 'por debajo'} de la entrada.`);
    if (at < 0.15) W.push(`Un stop de ${nf(stop, 0)} $ es el ${nf(at * 100, 0)} % de un día normal: el vaivén de una hora cualquiera lo puede saltar.`);
    if (ev && ev.t < d.session.end && ev.react?.n >= 5 && ev.react.absUsd > 0.5 * stop) W.push(`A las ${fTime.format(ev.t)} sale el dato «${evName(ev.title)}» y el oro suele moverse ${nf(ev.react.absUsd, 0)} $ en una hora${ev.react.absUsd > stop ? ', más que tu stop' : ''}.`);
    if (okT && sEnd) { const p = pTouch(T - d.price, sEnd); if (p < 10) W.push(`Hoy el objetivo se toca el ${nf(p, 0)} % de las veces: cuenta con dejarlo abierto o acércalo.`); }
    if (okT) { const mid = d.levels.filter((l) => l.strong && (l.p - E) * s > 0.1 * d.atr && (T - l.p) * s > 0.1 * d.atr)[0]; if (mid) W.push(`Entre la entrada y el objetivo hay un nivel con peso: ${lvName(mid)}, en ${nf(mid.p, 0)}.`); }
    if (C.risk > 2) W.push(`Con un ${nf(C.risk, 1)} % por operación, cinco fallos seguidos se llevan el ${nf((1 - (1 - C.risk / 100) ** 5) * 100, 0)} % del capital.`);
    if (!W.length) W.push(null);
    out.innerHTML = `<div class="fallo" style="grid-template-columns:1fr 1fr">${ro('Llega hoy a la entrada', sEnd ? `${nf(pE, 0)} %` : '—', `está a ${nf(Math.abs(E - d.price), 0)} $`)}${rr ? ro('Ganas por cada 1', nf(rr, 1), `${nf(Math.abs(T - E), 0)} $ frente a ${nf(stop, 0)} $`) : ro('Arriesgas', `${nf(stop, 0)} $`, `por onza, ${nf(at, 2)} ATR`)}${rr ? ro('Tienes que acertar', `${nf(pW, 0)} %`, 'es lo que da el azar; tu idea debe mejorarlo') : ro('Objetivo', '—', 'añádelo para ver cuánto tienes que acertar')}${oz ? ro('Tamaño', `${nf(oz / C.lot, 2)} lotes`, `${nf(oz, 1)} oz, arriesgas ${nf(eur, 0)} €`) : ro('Tamaño', '—', d.eurusd ? 'pon capital y riesgo' : 'ahora no llega el cambio euro-dólar')}</div>
      <ul class="avisos">${W.map((w) => (w ? `<li>${esc(w)}</li>` : '<li class="bien">Nada que avisar: el stop respira y no hay datos ni niveles en medio.</li>')).join('')}</ul>`;
  }
  async function save(e) {
    e.preventDefault();
    const btn = $('#t-form [type=submit]'), msg = $('#t-msg'), p = { entry: g('entry'), invalid: g('invalid'), target: g('target'), bias, note: F('note').value };
    const say = (t, bad) => { msg.className = bad ? 'status caut' : 'status'; msg.textContent = t; };
    btn.disabled = true;
    store.set('plan', { d: dayKey(Date.now()), ...p });
    plan = p;
    // ponytail: the target lives only in this browser; the server scores entry and stop at +2 R
    try { await post('/api/journal', { ...p, basis: D.basis ?? 0 }); say(`Guardado a las ${fTime.format(Date.now())}. Esta noche se evalúa en el Diario.`); }
    catch (err) { say(err.status === 403 ? 'Guardado solo en este navegador: el Diario necesita tu acceso de Cloudflare.' : `Guardado en este navegador, pero no en el Diario: ${err.message}.`, true); }
    btn.disabled = false;
  }
  $('#t-scn').addEventListener('click', (e) => {
    const b = e.target.closest('[data-usar]');
    if (!b) return;
    const x = D.scenarios[b.dataset.usar];
    F('entry').value = nf(x.trigger, 1); F('invalid').value = nf(x.invalid, 1); F('target').value = nf(x.target, 1);
    check();
    if (innerWidth < 1100) $('#t-plan').scrollIntoView({ behavior: still() ? 'auto' : 'smooth', block: 'start' });
  });

  function factors(d) {
    const f = d.factors, bt = d.backtest, pv = d.factorsPrev;
    if (!f) { fill('t-ftab', ''); return fill('t-fac', '<p class="empty">Sin datos suficientes.</p>'); }
    const o = bt?.total?.oos, sig = bt?.total?.signal, zero = f.list.filter((x) => !x.score).map((x) => x.label);
    const chg = pv && pv.total !== f.total ? `Ayer estaba en ${sgn(pv.total, 0)}.` : pv ? 'Igual que ayer.' : '';
    const word = f.total >= 3 ? 'El fondo empuja al oro hacia arriba.' : f.total <= -3 ? 'El fondo empuja al oro hacia abajo.' : 'El fondo está repartido.';
    const old = $('#t-fac .balanza');
    fill('t-fac', `${balanceSvg(f)}<p class="reading" style="margin:14px 0"><b>${word}</b> ${chg}${zero.length ? ` Sin peso ahora: ${zero.join(', ')}.` : ''}</p>${o ? contraste(`${nf(o.hit20, 0)} %`, `${nf(o.base20, 0)} %`, 'de acierto a un mes', sig) : ''}${o ? `<p class="nota">${sig ? `Supera al azar en los dos periodos medidos, con ${o.n20} ventanas desde 2021.` : `Son solo ${o.n20} ventanas desde 2021 y de 2008 a 2020 acertó casi lo mismo que el azar: explica el fondo, no es una señal para entrar.`}</p>` : ''}`);
    $('#t-fac .aside').textContent = `con el cierre del ${dLabel(d.factorDate)}`;
    const svg = $('#t-fac .balanza');
    if (old || still()) tilt(svg, f.total, f.max);
    else {
      tilt(svg, pv?.total ?? 0, f.max);
      const io = new IntersectionObserver(([x]) => { if (x.isIntersecting) { io.disconnect(); requestAnimationFrame(() => tilt($('#t-fac .balanza') ?? svg, f.total, f.max)); } }, { threshold: 0.4 });
      io.observe(svg);
      onLeave(() => io.disconnect());
    }
    const hit = (k) => { const v = bt?.factors?.[k], x = v?.oos; return x?.hit20 != null ? `${nf(x.hit20, 0)} %<span class="sub">azar ${nf(x.base20, 0)} %, ${x.n20} casos</span>` : '—'; };
    fill('t-ftab', `<table class="tbl"><thead><tr><th>Factor</th><th class="num">Ahora</th><th class="num solo-ancho">Ayer</th><th>Por qué</th><th class="num">Acierto a un mes</th></tr></thead><tbody>${f.list.map((x) => { const was = pv?.list.find((y) => y.k === x.k)?.score; return `<tr><td><b>${esc(x.label)}</b>${bt?.factors?.[x.k]?.signal ? '<span class="sub up">gana al azar</span>' : ''}</td><td class="num"><span class="px-l ${dir(x.score)}">${x.score ? sgn(x.score, 0) : '0'}</span></td><td class="num solo-ancho dim">${was == null ? '' : was ? sgn(was, 0) : '0'}</td><td>${esc(cap(x.why))}<span class="sub solo-ancho">${esc(x.what)}</span></td><td class="num">${hit(x.k)}</td></tr>`; }).join('')}</tbody></table>`);
  }
  function who(v) {
    if (!$('#t-who')) return;
    const n = v.now, usd = (p) => (p / 100) * v.open, mx = Math.max(0.1, ...['dollar', 'rates', 'own', 'total'].map((k) => Math.abs(n[k])));
    const own = Math.abs(n.own) >= Math.abs(n.dollar + n.rates), small = Math.abs(n.total) < 0.25;
    const row = (k, l, s) => `<div class="reparto-f"><span>${l}</span>${meter(n[k], mx)}<b class="${dir(n[k])}">${sgn(usd(n[k]), 0, ' $')}</b>${s ? `<small>${s}</small>` : ''}</div>`;
    $('#t-who .aside').textContent = v.closed ? `sesión del ${dLabel(v.sessionDate)}` : `a las ${fTime.format(v.t * 1000)}`;
    fill('t-who', `<p class="reading">${small ? 'Hoy apenas hay movimiento que repartir.' : own ? `<b>Lo mueve el propio oro.</b> El dólar y los tipos explican ${nf(Math.abs(usd(n.dollar + n.rates)), 0)} $ de ${nf(Math.abs(usd(n.total)), 0)}.` : '<b>Lo mueven el dólar y los tipos.</b> Si se giran ellos, se gira el oro.'}</p>
      <div class="reparto">${row('dollar', 'Dólar', v.fit.bD ? `el oro suele moverse ${sgn(v.fit.bD, 1)} % por cada +1 % del dólar` : '')}${row('rates', 'Tipos', 'bono de EE. UU. a 10 años')}${row('own', 'Propio', 'compras y ventas de oro que no explican los otros dos')}${row('total', 'Total', 'desde la apertura de la sesión')}</div>
      <p class="nota">El dólar y los tipos explican el ${nf(v.fit.r2 * 100, 0)} % de sus movimientos de estos 60 días. <a href="/oro#quien">Por semana, mes y trimestre</a>.</p>`);
  }
  function risk(d) {
    const r = d.risk, w = r.volPct > 80 ? 'más agitado de lo normal' : r.volPct < 20 ? 'más tranquilo de lo normal' : 'en su volatilidad habitual';
    fill('t-risk', `<p class="reading">El oro está <b>${w}</b>: este nivel de volatilidad supera al ${nf(r.volPct, 0)} % de los días del último año.</p><div class="ros" style="grid-template-columns:1fr 1fr">${ro('Movimiento esperado', `±${nf(r.sigma, 0)} $`, `en un día, según ${r.volSrc === 'GVZ' ? 'las opciones (GVZ)' : 'el modelo GARCH'}`)}${ro('Día normal', `${nf(r.atr, 0)} $`, 'de máximo a mínimo (ATR)')}${ro('Uno de cada 20 días', `${MINUS}${nf(r.var95, 0)} $`, 'o peor (VaR 95 %)')}${ro('Media de esos días', `${MINUS}${nf(r.es95, 0)} $`, 'pérdida esperada (ES)')}</div><p class="nota"><a href="/oro#riesgo">Las grandes caídas desde 2000</a></p>`);
  }
  function events(d) {
    const nextI = d.events.findIndex((e) => e.t > Date.now());
    fill('t-ev', d.events.length ? `<ol class="tl">${d.events.map((e, i) => evRow(e, [i === nextI ? `En <span data-until="${e.t}">${until(e.t)}</span>.` : '', e.react?.n >= 5 ? `El oro se mueve <b>±${nf(e.react.absUsd, 0)} $</b> en una hora (${e.react.n} veces).` : ''].filter(Boolean).join(' '))).join('')}</ol>` : '<p class="empty">Hoy no hay datos de impacto alto ni medio.</p>');
  }
  const news = (d) => fill('t-news', d.news.length ? d.news.slice(0, 5).map((n) => `<a class="nw" href="${esc(n.link)}" target="_blank" rel="noopener"><div class="nt">${esc(n.title)}</div><div class="nm">${esc(n.source)}${n.also?.length ? ` y ${n.also.length} más` : ''}, ${ago(n.time)}</div></a>`).join('') : '<p class="empty">Sin titulares de oro en las últimas horas.</p>');

  load();
  every(60e3, load);
}
