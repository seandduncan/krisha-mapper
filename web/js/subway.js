/* NYC Subway layer for Krisha Mapper (game key 'nysub').
   Draws the MTA line map in pixel art over the flat NYC map and handles station picking/answers.

   Engine contract (window.KM_LAYERS[levelKey]); every function is optional:
     init(L, data)                     once, after buildFlat(L); data = KM_DATA[key]
     draw(s, L, P, t)                  every painted frame, after paint(); may write s.img.data and must
                                       call s.ctx.putImageData itself. When present the engine skips drawMarks.
     pick(gx, gy, s, L, P) -> i | -1 | -2   feature index under a tap; -1 nothing; -2 handled (e.g. zoomed in)
     labels(c, s, L, P, r, flash, reg, tc, props)  draws all labels on the #lbl canvas (c is already scaled to CSS px); props: boxes (CSS px) of the scene's frame props, kept clear
     norm(text) -> key                 answer normaliser used for both the data names and the guess
     ask(f) -> text                    prompt shown when f is selected
*/
'use strict';
(() => {
const LAYERS = window.KM_LAYERS = window.KM_LAYERS || {};
const INK = [26, 26, 28], WHITE = [255, 255, 255], REV = [150, 150, 150], HOT = [255, 40, 140];
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

/* ---------- answers: "86th Street" = "86 St" = "86", "W 4 St-Wash Sq" = "West Fourth Street" ---------- */
const AB = { st: 'street', sts: 'streets', av: 'avenue', ave: 'avenue', avs: 'avenues', aves: 'avenues', sq: 'square', pkwy: 'parkway', pky: 'parkway', pk: 'park',
  blvd: 'boulevard', hts: 'heights', pl: 'place', rd: 'road', ctr: 'center', centre: 'center', jct: 'junction', tpke: 'turnpike', hwy: 'highway',
  ft: 'fort', lex: 'lexington', mt: 'mount', wash: 'washington', n: 'north', s: 'south', e: 'east', w: 'west', gdns: 'gardens', univ: 'university', coll: 'college', hosp: 'hospital' };
const NUMW = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12 };
const DROP = new Set(['the', 'and', 'of', 'station', 'stop', 'train', 'subway']);
function norm(x) {
  const raw = String(x).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/['’.]/g, '').split(/[^a-z0-9]+/).filter(Boolean);
  const t = [];
  raw.forEach((w, i) => {
    let m;
    if ((m = w.match(/^(\d+)(st|nd|rd|th)$/))) w = m[1];
    else if (NUMW[w]) w = String(NUMW[w]);
    else if (w === 'st' && i === 0) w = 'saint';
    else if (AB[w]) w = AB[w];
    if (!DROP.has(w)) t.push(w);
  });
  if (t.length > 1 && /^streets?$/.test(t[t.length - 1])) t.pop();  /* "86 St" = "86", "Canal St" = "Canal" */
  return t.join('');
}

/* ---------- pixel helpers on the ImageData ---------- */
function plot(d, W, H, x, y, c, w) {
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
    const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
    const o = (Y * W + X) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2];
  }
}
function line(d, W, H, x0, y0, x1, y1, c, w) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy, n = 0;
  // 4-connected staircase: diagonal steps get a corner pixel so 1-px lines read as solid, not dotted
  for (;;) {
    plot(d, W, H, x0, y0, c, w); if ((x0 === x1 && y0 === y1) || ++n > 4000) break;
    const e2 = 2 * e, mx = e2 >= dy, my = e2 <= dx;
    if (mx && my && w === 1) plot(d, W, H, x0 + sx, y0, c, 1);
    if (mx) { e += dy; x0 += sx } if (my) { e += dx; y0 += sy }
  }
}
function box(d, W, H, x, y, r, ring, fill) { // square marker of side 2r+1
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
    const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
    const edge = r > 0 && (i === -r || i === r || j === -r || j === r), c = edge ? ring : fill;
    if (r >= 2 && edge && Math.abs(i) === r && Math.abs(j) === r) continue; // round the corners
    const o = (Y * W + X) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2];
  }
}

const L$ = { };
const view = (s, P) => { const v = P.view, k = v.s * v.z; return [k, s.W / 2 - v.cx * k, s.H / 2 - v.cy * k] };
const mpp = k => 111320 / k; // metres per game pixel

LAYERS.nysub = {
  norm,
  init(L, data) {
    const B = data.subway, first = data.first;
    L$.B = B; L$.first = first; L$.L = L;
    L$.gcol = {}; for (const g in B.gcol) L$.gcol[g] = hex(B.gcol[g]);
    L$.rcol = {}; for (const g of B.groups) for (const r of (g === 'S' || g === 'SIR' ? [g] : g.split(''))) L$.rcol[r] = L$.gcol[g];
    L$.stops = B.stops.map(([lo, la, si]) => { const [x, y] = L.P('', lo, la); return { x, y, f: L.feats[first + si] } });
    L$.st = L.feats.slice(first); for (const f of L$.st) f.sp = f.s.map(i => L$.stops[i]);
    L$.segs = B.segs.map(sg => {
      const a = new Float32Array(sg.x.length); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (let j = 0; j < sg.x.length; j += 2) { const [x, y] = L.P('', sg.x[j], sg.x[j + 1]); a[j] = x; a[j + 1] = y; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
      let len = 0; for (let j = 2; j < a.length; j += 2) len += Math.hypot(a[j] - a[j - 2], a[j + 1] - a[j - 1]);
      return { a, g: sg.g.map(g => L$.gcol[g]), bb: [x0, y0, x1, y1], len, r: sg.r };
    });
    // one little train per route, running back and forth along its daytime pattern
    L$.trains = Object.entries(B.trains).map(([r, path], n) => {
      const parts = path.map(si => { const s = L$.segs[si < 0 ? -si - 1 : si]; return { s, rev: si < 0 } });
      return { r, c: L$.rcol[r] || INK, parts, len: parts.reduce((a, p) => a + p.s.len, 0), ph: (n * 0.137) % 1 };
    });
  },
  ask(f) { return `Which station is this?  ${(f.lines || []).join(' ')}` },

  draw(s, L, P, t) {
    if (!L$.segs) return;
    const { W, H } = s, d = s.img.data, [k, ox, oy] = view(s, P), m = mpp(k);
    const lw = m > 55 ? 1 : 2, pad = 4 / k;
    const vx0 = (-ox) / k - pad, vx1 = (W - ox) / k + pad, vy0 = (-oy) / k - pad, vy1 = (H - oy) / k + pad;
    // 1. lines: one stroke per colour group, laid side by side across shared corridors
    for (const sg of L$.segs) {
      const b = sg.bb; if (b[2] < vx0 || b[0] > vx1 || b[3] < vy0 || b[1] > vy1) continue;
      const a = sg.a, n = a.length / 2, px = new Float32Array(a.length);
      for (let j = 0; j < a.length; j += 2) { px[j] = ox + a[j] * k; px[j + 1] = oy + a[j + 1] * k }
      const G = sg.g.length;
      for (let gi = 0; gi < G; gi++) {
        const off = (gi - (G - 1) / 2) * lw; let lx = 0, ly = 0;
        for (let j = 0; j < n; j++) {
          let nx = 0, ny = 0;
          if (off) { const i0 = Math.max(0, j - 1) * 2, i1 = Math.min(n - 1, j + 1) * 2, tx = px[i1] - px[i0], ty = px[i1 + 1] - px[i0 + 1], tl = Math.hypot(tx, ty) || 1; nx = -ty / tl * off; ny = tx / tl * off }
          const x = px[j * 2] + nx - (lw - 1) / 2, y = px[j * 2 + 1] + ny - (lw - 1) / 2;
          if (j) line(d, W, H, lx, ly, x, y, sg.g[gi], lw);
          lx = x; ly = y;
        }
      }
    }
    // 2. trains (silver cars with a headlight), only once the map is big enough to read
    if (m < 140) for (const tr of L$.trains) {
      const u = ((t / 1000) * 260 / 111320 / tr.len + tr.ph) % 2, back = u > 1; let pos = (back ? 2 - u : u) * tr.len;
      for (const p of tr.parts) {
        if (pos > p.s.len) { pos -= p.s.len; continue }
        const a = p.s.a, n = a.length / 2; let q = p.rev ? p.s.len - pos : pos;
        for (let j = 1; j < n; j++) {
          const sl = Math.hypot(a[j * 2] - a[j * 2 - 2], a[j * 2 + 1] - a[j * 2 - 1]);
          if (q <= sl || j === n - 1) {
            const f = sl ? Math.min(1, q / sl) : 0, x = a[j * 2 - 2] + (a[j * 2] - a[j * 2 - 2]) * f, y = a[j * 2 - 1] + (a[j * 2 + 1] - a[j * 2 - 1]) * f;
            let dx = (a[j * 2] - a[j * 2 - 2]), dy = (a[j * 2 + 1] - a[j * 2 - 1]); const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
            const dir = (p.rev ? -1 : 1) * (back ? -1 : 1), X = ox + x * k, Y = oy + y * k, cars = lw === 1 ? 2 : 3;
            /* a short silver train with a dark outline (so it reads on its coloured line) and a yellow headlight in front */
            const cx = c => Math.round(X - dx * dir * c * (lw + 1)), cy = c => Math.round(Y - dy * dir * c * (lw + 1));
            for (let c = 0; c < cars; c++) plot(d, W, H, cx(c) - 1, cy(c) - 1, [34, 36, 44], lw + 2);
            for (let c = 0; c < cars; c++) plot(d, W, H, cx(c), cy(c), [214, 220, 228], lw);
            plot(d, W, H, Math.round(X + dx * dir * lw * .5), Math.round(Y + dy * dir * lw * .5), [255, 236, 120], 1);
            break;
          }
          q -= sl;
        }
        break;
      }
    }
    // 3. stations: blank (white) until named, then filled black like a finished MTA map
    const r = m > 90 ? 0 : m > 14 ? 1 : 2, few = L.req.length - P.solved.size - P.rev.size <= 5;
    for (const f of L$.st) {
      const done = P.solved.has(f.id), rev = P.rev.has(f.id), sel = P.sel === f.i && !P.preview;
      // Staten Island Railway (context, not part of the game): white with an SIR-blue ring
      const fill = !f.req ? WHITE : done ? INK : rev ? REV : WHITE, ring = !f.req ? L$.gcol.SIR : INK;
      if (f.sp.length > 1 && r) { // transfer bar between the parts of a complex
        for (let j = 1; j < f.sp.length; j++) { const A = f.sp[0], Bq = f.sp[j]; line(d, W, H, ox + A.x * k - r, oy + A.y * k - r, ox + Bq.x * k - r, oy + Bq.y * k - r, INK, r + 1) }
      }
      for (const sp of f.sp) {
        const X = Math.round(ox + sp.x * k), Y = Math.round(oy + sp.y * k); if (X < -3 || Y < -3 || X > W + 3 || Y > H + 3) continue;
        if (r === 0) { if (f.req) plot(d, W, H, X, Y, done ? INK : rev ? REV : WHITE, 1) }   /* zoomed out: every station still shows as a dot, white until named */
        else box(d, W, H, X, Y, r, ring, fill);
      }
      if (f.sp.length > 1 && r) for (const sp of f.sp) { const X = Math.round(ox + sp.x * k), Y = Math.round(oy + sp.y * k); box(d, W, H, X, Y, r - 1, fill, fill) }
    }
    // 4. the selected station blinks; when 5 or fewer are left they pulse so she can find them
    const blink = (t / 260 | 0) % 2;
    for (const f of L$.st) {
      const sel = P.sel === f.i && !P.preview, last = few && f.req && !P.preview && !P.solved.has(f.id) && !P.rev.has(f.id);
      if (!sel && !last) continue;
      const X = Math.round(ox + f.sp[0].x * k), Y = Math.round(oy + f.sp[0].y * k), R = sel ? r + 3 + blink : r + 3 + ((t / 400 | 0) % 2);
      const c = sel ? (blink ? HOT : WHITE) : [255, 200, 40];
      for (let i = -R; i <= R; i++) { plot(d, W, H, X + i, Y - R, c, 1); plot(d, W, H, X + i, Y + R, c, 1); plot(d, W, H, X - R, Y + i, c, 1); plot(d, W, H, X + R, Y + i, c, 1) }
      if (sel) box(d, W, H, X, Y, Math.max(1, r), INK, blink ? WHITE : HOT);
    }
    s.ctx.putImageData(s.img, 0, 0);
  },

  pick(gx, gy, s, L, P, probe) {   /* probe (hover): report the nearest station, never zoom */
    const [k, ox, oy] = view(s, P), R = 8, near = [];
    let ctxBest = -1, cd = R;
    for (const f of L$.st) {
      let dmin = 1e9; for (const sp of f.sp) dmin = Math.min(dmin, Math.hypot(ox + sp.x * k - gx, oy + sp.y * k - gy));
      if (dmin >= R) continue;
      if (f.req) near.push([dmin, f]); else if (dmin < cd) { cd = dmin; ctxBest = f.i }
    }
    if (!near.length) return ctxBest;
    near.sort((a, b) => a[0] - b[0]);
    const [d0, f0] = near[0];
    /* one station clearly under the finger: more than 4 px nearer than the next, or nearer by 2 px with the next at least twice as far */
    if (probe || near.length === 1 || near[1][0] - d0 > 4 || near[1][0] > 2 * d0 + 2) return f0.i;
    // several stations under one finger: zoom in on the tap instead of guessing
    const sep = Math.max(1, Math.hypot(near[1][1].sp[0].x - f0.sp[0].x, near[1][1].sp[0].y - f0.sp[0].y) * k);
    const v = P.view, z1 = Math.min(24, v.z * Math.max(1.8, Math.min(5, 14 / sep)));
    if (z1 <= v.z + 1e-6) return f0.i;
    const ux = v.cx + (gx - s.W / 2) / k, uy = v.cy + (gy - s.H / 2) / k, z0 = v.z, t0 = performance.now(), tok = L$.zt = {};   /* a newer tap's zoom takes over */
    const step = now => {
      if (L$.zt !== tok) return;
      const e = Math.min(1, (now - t0) / 280), q = e < .5 ? 2 * e * e : 1 - (-2 * e + 2) ** 2 / 2, z = z0 + (z1 - z0) * q, k2 = v.s * z;
      v.z = z; v.cx = ux - (gx - s.W / 2) / k2; v.cy = uy - (gy - s.H / 2) / k2; P.dirty = P.lblDirty = true;
      if (e < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    return -2;
  },

  labels(c, s, L, P, r, flash, reg, tc, props) {
    /* reg(x0, y0, x1, y1): tells the engine where each label is, so it can move them while the map moves.
       tc: optional font/measure cache from the engine */
    const font = f => tc ? tc.setFont(f) : (c.font = f), width = t => tc ? tc.width(t) : c.measureText(t).width;
    const [k, ox, oy] = view(s, P), m = mpp(k), sx = r.width / s.W, sy = r.height / s.H, boxes = [];
    const hit = b => boxes.some(o => !(b[2] < o[0] || b[0] > o[2] || b[3] < o[1] || b[1] > o[3]));
    c.textBaseline = 'middle'; c.lineJoin = 'round';
    const F = (window.KM_LBLFONT ? KM_LBLFONT() : 12), O = Math.max(3, Math.round(F / 5)), HB = Math.ceil(F * .55) + O;
    const text = (txt, x, y, align, faded, big) => {
      font((big ? F * 1.25 : F) + 'px "Jersey 10", monospace');
      const w = width(txt), x0 = align === 'left' ? x : align === 'right' ? x - w : x - w / 2, bb = [x0 - O, y - HB, x0 + w + O, y + HB];
      if (bb[0] < 0 || bb[2] > r.width || bb[1] < 0 || bb[3] > r.height || hit(bb)) return false;
      boxes.push(bb); if (reg) reg(bb[0], bb[1] - (big ? 2 : 0), bb[2], bb[3] + (big ? 2 : 0)); c.textAlign = align; c.lineWidth = O; c.strokeStyle = 'rgba(255,255,255,.92)'; c.strokeText(txt, x, y);
      c.fillStyle = faded ? '#55555c' : '#151517'; c.fillText(txt, x, y); return true;
    };
    // reserve the markers themselves so labels don't cover stations
    // don't write under the minimap or the zoom buttons
    const cr = c.canvas.getBoundingClientRect();
    for (const id of ['mini', 'zin', 'zout', 'zfit', 'prev', 'next', 'prevcap', 'nextcap']) { const e = document.getElementById(id); if (!e || e.classList.contains('hide') || !e.offsetParent) continue; const q = e.getBoundingClientRect(); boxes.push([q.left - cr.left - 2, q.top - cr.top - 2, q.right - cr.left + 2, q.bottom - cr.top + 2]) }
    // and never on the scene's frame props (the skyline along the bottom of the home view)
    if (props) boxes.push(...props);
    // keep the blank (still to name) stations uncovered: they are the tap targets
    if (m < 60) for (const sp of L$.stops) { if (!sp.f.req || P.solved.has(sp.f.id) || P.rev.has(sp.f.id)) continue; const X = (ox + sp.x * k) * sx, Y = (oy + sp.y * k) * sy; boxes.push([X - 3, Y - 3, X + 3, Y + 3]) }
    const station = (f, faded) => {
      const X = (ox + f.pc[0] * k) * sx, Y = (oy + f.pc[1] * k) * sy, g = 5 + (m < 14 ? 4 : 0), dy = F + 2;
      /* right, then above/below; left only for short names, so a long name never ends up lying over another neighbourhood */
      font(F + 'px "Jersey 10", monospace'); const short = width(f.name) < 90;
      text(f.name, X + g, Y, 'left', faded) || text(f.name, X, Y - dy, 'center', faded) || text(f.name, X, Y + dy, 'center', faded) || (short && text(f.name, X - g, Y, 'right', faded));
    };
    // the selected station gets its route bullets (like the MTA map), never its name
    const sel = !P.preview && P.sel >= 0 && L.feats[P.sel];
    if (sel && sel.lines) {
      const X = (ox + sel.pc[0] * k) * sx, Y = (oy + sel.pc[1] * k) * sy, n = sel.lines.length, R = 6.5;
      let x = X - (n * (2 * R + 1)) / 2 + R, y = Y - 24; if (y < 12) y = Y + 24;
      boxes.push([x - R - 2, y - R - 2, x + n * (2 * R + 1), y + R + 2]); if (reg) reg(x - R - 2, y - R - 2, x + n * (2 * R + 1), y + R + 2);
      font('700 8px Silkscreen, monospace'); c.textAlign = 'center';
      for (const ln of sel.lines) {
        const col = L$.rcol[ln] || INK; c.fillStyle = `rgb(${col})`; c.beginPath(); c.arc(x, y, R, 0, 7); c.fill();
        c.fillStyle = 'NQRW'.includes(ln) ? '#111' : '#fff'; c.fillText(ln === 'SIR' ? 'SI' : ln, x, y + .5); x += 2 * R + 1;
      }
    }
    const fl = flash && L.feats.find(f => f.id === flash);
    if (fl) station(fl, false);
    if (m > 45 || P.preview) for (const f of L.feats) if (f.kind === 'boro' && !(window.KM_SPOILS && KM_SPOILS(f, L))) { const X = (ox + f.pc[0] * k) * sx, Y = (oy + f.pc[1] * k) * sy; text(f.name.toUpperCase(), X, Y, 'center', true, true) }
    if (P.preview) return;  /* the carousel card stays clean: borough names only, station names appear in play */
    const named = L$.st.filter(f => f.req && (P.solved.has(f.id) || P.rev.has(f.id)) && f !== fl).sort((a, b) => b.lines.length - a.lines.length);
    for (const f of named) station(f, P.rev.has(f.id));
    /* Staten Island Railway stops are drawn but not named: many share names with NYC neighbourhood answers */
  }
};
})();
