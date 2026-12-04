/* Per-location pixel art. window.KM_ART[key].deco(ctx) runs after the map pixels are painted and may
   change pixels in ctx.d (RGBA) where ctx.ids[i] < 0 (water/space; -2 = space around a globe).
   Keys: home, world, usa, ny, nyc, nyhd, phi, php, mnl, bag. Must be fast (runs up to 30x a second).

   ctx = { d, ids, sh, W, H, t, globe, view, theme }. Everything heavy (sprites, star fields, gradients,
   coast distance fields) is precomputed once per buffer size / per map view and cached in closures.
   Rule: never touch a pixel with ids >= 0 (the playable map) or the globe's atmosphere rim. */
(() => {
'use strict';
const A = window.KM_ART = window.KM_ART || {};
const RMQ = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
const still = () => !!(RMQ && RMQ.matches);
const RAD = Math.PI / 180;
const BY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16 + 1 / 32);
const bay = (x, y) => BY[(y & 3) * 4 + (x & 3)];
const rng = seed => { let s = (seed * 2654435761 >>> 0) % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647 };
const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 };

/* ---------- pixel helpers (all clip to water/space) ---------- */
let C = null; // current ctx
const ok = i => { const id = C.ids[i]; return id === -1 || (id === -2 && !(C.sh[i] > 0)) };
const okSpace = i => C.ids[i] === -2 && !(C.sh[i] > 0);
function px(x, y, c, a) {
  x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= C.W || y >= C.H) return;
  const i = y * C.W + x; if (!ok(i)) return;
  const d = C.d, o = i * 4;
  if (a === undefined || a >= 1) { d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2] }
  else if (a > 0) { d[o] += (c[0] - d[o]) * a; d[o + 1] += (c[1] - d[o + 1]) * a; d[o + 2] += (c[2] - d[o + 2]) * a }
}
/* context land: a region drawn for orientation but not part of the game (feats[id].req false). Needs ctx.feats */
const isCtx = i => { const id = C.ids[i]; if (id < 0 || !C.feats) return false; const f = C.feats[id]; return !!f && !f.req };
function pxA(x, y, c, a) { // water, plain space or context land
  x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= C.W || y >= C.H) return;
  const i = y * C.W + x; if (!ok(i) && !isCtx(i)) return;
  const d = C.d, o = i * 4;
  if (a === undefined || a >= 1) { d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2] }
  else if (a > 0) { d[o] += (c[0] - d[o]) * a; d[o + 1] += (c[1] - d[o + 1]) * a; d[o + 2] += (c[2] - d[o + 2]) * a }
}
function pxS(x, y, c, a) { // plain space only (stars etc.)
  x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= C.W || y >= C.H || a <= 0) return;
  const i = y * C.W + x; if (!okSpace(i)) return;
  const d = C.d, o = i * 4; d[o] += (c[0] - d[o]) * a; d[o + 1] += (c[1] - d[o + 1]) * a; d[o + 2] += (c[2] - d[o + 2]) * a;
}
/* sprites: rows of chars, '.' = transparent; pal maps char -> [r,g,b]; compiled to (x,y,charCode) triples + LUT */
function SP(rows, pal) {
  const p = [], lut = [];
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const ch = r[x]; if (ch !== '.') p.push(x, y, ch.charCodeAt(0)) } });
  for (const k in pal) lut[k.charCodeAt(0)] = pal[k];
  return { w: rows[0].length, h: rows.length, p: Int16Array.from(p), lut };
}
function blit(sp, x0, y0, a, flip, lut) {
  x0 = Math.round(x0); y0 = Math.round(y0);
  const p = sp.p, L = lut || sp.lut, w1 = sp.w - 1;
  for (let k = 0; k < p.length; k += 3) { const c = L[p[k + 2]]; if (c) px(x0 + (flip ? w1 - p[k] : p[k]), y0 + p[k + 1], c, a) }
}

/* ---------- movers: boats stay on open water, fliers fly over everything ----------
   Boats are drawn only where the whole sprite (plus a 1 px margin) sits on water, and a route is shown
   only when every point of it fits at the current view, so a boat never slides under land or pops out mid-way.
   Things that fly (planes, birds, satellites in front of the globe) are drawn over land too, so they never vanish. */
function pxAny(x, y, c, a) {
  x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= C.W || y >= C.H) return;
  const o = (y * C.W + x) * 4, d = C.d;
  if (a === undefined || a >= 1) { d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2] }
  else if (a > 0) { d[o] += (c[0] - d[o]) * a; d[o + 1] += (c[1] - d[o + 1]) * a; d[o + 2] += (c[2] - d[o + 2]) * a }
}
function blitAny(sp, x0, y0, a, flip, lut) {
  x0 = Math.round(x0); y0 = Math.round(y0);
  const p = sp.p, L = lut || sp.lut, w1 = sp.w - 1;
  for (let k = 0; k < p.length; k += 3) { const c = L[p[k + 2]]; if (c) pxAny(x0 + (flip ? w1 - p[k] : p[k]), y0 + p[k + 1], c, a) }
}
const onWater = (x, y) => { if (x < 0 || y < 0 || x >= C.W || y >= C.H) return false; const i = y * C.W + x; return C.ids[i] === -1 && (!C.D || C.D[i] >= 3) };
/* does a sprite placed at (x0, y0) sit wholly on water? (bounding box, 1 px margin from any coast) */
function fits(sp, x0, y0, offOK) {   /* offOK: parts beyond the screen edge count as fine (a route that runs off-screen while dragging) */
  x0 = Math.round(x0); y0 = Math.round(y0);
  for (let y = y0; y < y0 + sp.h; y++) for (let x = x0; x < x0 + sp.w; x++) if (!onWater(x, y) && !(offOK && (x < 0 || y < 0 || x >= C.W || y >= C.H))) return false;
  return true;
}
/* a geographic route (array of [lon, lat] samples): true when the sprite fits at every sample at this view */
function routeFits(s, name, key, sp, pts, dx, dy) {
  const v = C.view || {}, sig = s.dv + '|' + C.W + 'x' + C.H + '|' + [v.cx, v.cy, v.z, v.s, v.lam, v.phi, v.zoom, v.R].join(',');
  const c = s['rt_' + name]; if (c && c.sig === sig) return c.ok;
  let ok = true; for (const [lo, la] of pts) { geo(key, lo, la); if (!fits(sp, GP[0] + dx, GP[1] + dy, true)) { ok = false; break } }
  s['rt_' + name] = { sig, ok }; return ok;
}
/* screen <-> map units for flat maps: movers are anchored to the map, so dragging carries them along
   instead of making them slide or jump across the screen */
const flatK = () => { const v = C.view; return v && v.s && !C.globe ? v.s * v.z : 0 };
const toMap = (x, y) => { const v = C.view, k = flatK(); return [(x - C.W / 2) / k + v.cx, (y - C.H / 2) / k + v.cy] };
const toScr = (mx, my) => { const v = C.view, k = flatK(); return [C.W / 2 + (mx - v.cx) * k, C.H / 2 + (my - v.cy) * k] };
/* a horizontal sailing lane: the longest stretch of open water near row yPref where the sprite fits all the way.
   Found once in map units and kept while the zoom stays the same; panning just moves it with the map. */
function lane(s, name, sp, yPref, lo, hi) {
  const c = s['ln_' + name], k = flatK();
  if (c && c.k === k && c.W === C.W && c.H === C.H) {
    if (!c.m) return c.miss && c.miss === s.dv ? null : (s['ln_' + name] = null, lane(s, name, sp, yPref, lo, hi));
    const [xa, y] = toScr(c.m[0], c.m[2]), [xb] = toScr(c.m[1], c.m[2]);
    return { x0: xa, x1: xb, y: Math.round(y), map: c.m };
  }
  const W = C.W, H = C.H; let best = null, score = -1e9;
  lo = Math.max(1, Math.round(lo)); hi = Math.min(H - sp.h - 1, Math.round(hi));
  if (C.bottom && H - C.bottom - sp.h - 3 > lo + 8) hi = Math.min(hi, H - C.bottom - sp.h - 3);   /* stay above the answer panel, so it never sails out of sight */
  for (let y = lo; y <= hi; y += 2) {
    let run = 0, start = 0;
    for (let x = 0; x <= W; x++) {
      let ok = x < W; if (ok) for (let yy = y - 1; yy <= y + sp.h; yy++) if (!onWater(x, yy)) { ok = false; break }
      if (ok) { if (!run) start = x; run++ } else if (run) { const sc = run - Math.abs(y - yPref) * .6; if (run >= sp.w * 4 && sc > score) { score = sc; best = { y, x0: start, x1: start + run } } run = 0 }
    }
  }
  if (best && k) { const a = toMap(best.x0, best.y), b = toMap(best.x1, best.y); s['ln_' + name] = { k, W, H, m: [a[0], b[0], a[1]] }; return lane(s, name, sp, yPref, lo, hi) }
  s['ln_' + name] = { k, W, H, m: null, miss: s.dv }; return null;   /* none here: look again only when the map changes */
}
/* a decoration spot (a sun in open sea) pinned to the map: kept while it is still valid on screen, so it moves
   with the map while dragging instead of hopping from one open patch to another every frame */
function keepSpot(s, name, valid) {
  const c = s['sp_' + name], k = flatK(); if (!c || !k || c.k !== k) return null;
  const [x, y] = toScr(c.m[0], c.m[1]), X = Math.round(x), Y = Math.round(y);
  return X >= 0 && Y >= 0 && X < C.W && Y < C.H && valid(X, Y) ? [X, Y] : null;
}
function pinSpot(s, name, x, y) { const k = flatK(); if (k) s['sp_' + name] = { k, m: toMap(x, y) } }
/* position on a lane: sails end to end and turns round; returns [x, y, facingLeft] */
function sail(l, sp, T, speed, phase) {
  const len = Math.max(1, l.x1 - l.x0 - sp.w), per = len * 2 / speed, f = ((T / 1000 + phase * per) % per) / per, back = f > .5;
  return [l.x0 + (back ? 2 - f * 2 : f * 2) * len, l.y, back];
}

/* per key + buffer-size state */
const ST = {};
function state(key) {
  let s = ST[key];
  if (!s || s.W !== C.W || s.H !== C.H) s = ST[key] = { W: C.W, H: C.H, dv: 0 };
  return s;
}

/* coast distance field (chamfer 3-4, px distance ~ D/3), recomputed only when the id raster changes */
function dist(s) {
  const { ids, W, H } = C, n = W * H;
  if (!s.df) { s.df = new Uint8Array(n); s.idc = new Int16Array(n); s.dok = false }
  if (s.dok) { const a = s.idc; let same = true; for (let i = 0; i < n; i++) if (a[i] !== ids[i]) { same = false; break } if (same) return (C.D = s.df) }
  s.idc.set(ids); s.dok = true; s.dv++;
  const D = s.df;
  for (let i = 0; i < n; i++) D[i] = ids[i] >= 0 ? 0 : 255;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; let v = D[i]; if (!v) continue;
    if (x > 0 && D[i - 1] + 3 < v) v = D[i - 1] + 3;
    if (y > 0) { if (D[i - W] + 3 < v) v = D[i - W] + 3; if (x > 0 && D[i - W - 1] + 4 < v) v = D[i - W - 1] + 4; if (x < W - 1 && D[i - W + 1] + 4 < v) v = D[i - W + 1] + 4 }
    D[i] = v;
  }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
    const i = y * W + x; let v = D[i]; if (!v) continue;
    if (x < W - 1 && D[i + 1] + 3 < v) v = D[i + 1] + 3;
    if (y < H - 1) { if (D[i + W] + 3 < v) v = D[i + W] + 3; if (x < W - 1 && D[i + W + 1] + 4 < v) v = D[i + W + 1] + 4; if (x > 0 && D[i + W - 1] + 4 < v) v = D[i + W - 1] + 4 }
    D[i] = v;
  }
  return (C.D = D);
}
/* "open water" mask: water within ~5 px of water that is itself >= 5 px from any land. Separates real
   harbours/rivers from the thin unplayable gaps between NYC neighbourhoods (parks, airports), which are -1 too. */
function openMask(s) {
  const D = dist(s);
  if (s.omv === s.dv) return s.om;
  s.omv = s.dv; const { W, H } = C, n = W * H, E = s.om || (s.om = new Uint8Array(n));
  for (let i = 0; i < n; i++) E[i] = D[i] >= 15 ? 0 : 255;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; let v = E[i]; if (!v) continue; if (x > 0 && E[i - 1] + 3 < v) v = E[i - 1] + 3; if (y > 0 && E[i - W] + 3 < v) v = E[i - W] + 3; E[i] = v }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; let v = E[i]; if (!v) continue; if (x < W - 1 && E[i + 1] + 3 < v) v = E[i + 1] + 3; if (y < H - 1 && E[i + W] + 3 < v) v = E[i + W] + 3; E[i] = v }
  for (let i = 0; i < n; i++) E[i] = E[i] <= 18 ? 1 : 0;
  return E;
}
const PXD = new Uint8Array(256); for (let i = 0; i < 256; i++) PXD[i] = Math.round(i / 3);

/* geography -> buffer pixel for the current view (globe or flat). Writes GP[0..1]; returns visible */
const GP = new Float64Array(3), MID = {};
function midOf(key) {
  if (MID[key] !== undefined) return MID[key];
  const D = window.KM_DATA && (KM_DATA[key] || (key === 'nyhd' && KM_DATA.nyc));
  if (!D) return Math.cos(40.7 * RAD);
  let m = 0, n = 0;
  for (const f of D.feats) if (f.req) for (const p of f.p) for (const c of p[0]) { m += c[1]; n++ }
  return (MID[key] = Math.cos((n ? m / n : 0) * RAD));
}
function geo(key, lo, la) {
  const v = C.view; if (!v) return false;
  if (C.globe) {
    if (!v.R) return false;
    const lam = v.lam * RAD, ph = v.phi * RAD, l = lo * RAD, a = la * RAD;
    const cz = Math.sin(ph) * Math.sin(a) + Math.cos(ph) * Math.cos(a) * Math.cos(l - lam);
    GP[0] = C.W / 2 + v.R * Math.cos(a) * Math.sin(l - lam);
    GP[1] = C.H / 2 + (v.oy || 0) - v.R * (Math.cos(ph) * Math.sin(a) - Math.sin(ph) * Math.cos(a) * Math.cos(l - lam));
    GP[2] = cz; return cz > .15;
  }
  if (!v.s) return false;
  const k = v.s * v.z;
  GP[0] = C.W / 2 + (lo * midOf(key) - v.cx) * k; GP[1] = C.H / 2 + (-la - v.cy) * k; GP[2] = k;
  return GP[0] > -40 && GP[1] > -40 && GP[0] < C.W + 40 && GP[1] < C.H + 40;
}

/* ================= SPACE: stars, milky way, moon, shooting star, satellite ================= */
function starfield(s, T, opt) {
  const { W, H } = C;
  if (!s.st) {
    const r = rng(opt.seed || 11), N = Math.round(W * H / (opt.density || 75)), st = new Float32Array(N * 4);
    // the Milky Way: a soft diagonal band of faint light, with extra dust stars in it
    const ax = -.1 * W, ay = .9 * H, bx = 1.1 * W, by = .05 * H, lx = bx - ax, ly = by - ay, ll = Math.hypot(lx, ly), hw = Math.min(W, H) * .16;
    const mi = [], ma = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dd = Math.abs((x - ax) * ly - (y - ay) * lx) / ll, n1 = Math.sin(x * .21 + y * .13) * .5 + Math.sin(x * .07 - y * .19 + 2) * .5;
      const a = Math.max(0, 1 - dd / (hw * (1 + .35 * n1))), v = a * a * (.75 + .25 * n1);
      if (v > bay(x, y) * .9 + .05) { mi.push(y * W + x); ma.push(Math.min(255, v * 255)) }
    }
    s.mwI = Int32Array.from(mi); s.mwA = Uint8Array.from(ma);
    for (let i = 0; i < N; i++) {
      let x = r() * W, y = r() * H;
      if (i % 3 === 0 && mi.length) { const j = mi[(r() * mi.length) | 0]; x = j % W; y = j / W | 0 }
      st[i * 4] = x | 0; st[i * 4 + 1] = y | 0; st[i * 4 + 2] = r(); st[i * 4 + 3] = r() * 6.283;
    }
    s.st = st;
  }
  const d = C.d, ids = C.ids, sh = C.sh, mwI = s.mwI, mwA = s.mwA, mwc = opt.mw || [110, 120, 190], mwk = opt.mwk === undefined ? .16 : opt.mwk;
  for (let k = 0; k < mwI.length; k++) {
    const i = mwI[k]; if (ids[i] !== -2 || sh[i] > 0) continue;
    const a = mwA[k] / 255 * mwk, o = i * 4; d[o] += (mwc[0] - d[o]) * a; d[o + 1] += (mwc[1] - d[o + 1]) * a; d[o + 2] += (mwc[2] - d[o + 2]) * a;
  }
  const st = s.st, cols = opt.cols, nc = cols.length;
  for (let k = 0; k < st.length; k += 4) {
    const x = st[k], y = st[k + 1], b = st[k + 2], ph = st[k + 3], i = y * W + x;
    if (ids[i] !== -2 || sh[i] > 0) continue;
    const tw = Math.sin(T / (500 + b * 900) + ph), c = cols[(ph * 7 | 0) % nc];
    if (b > .955) { pxS(x, y, c, 1); if (tw > .25) { const a = (tw - .25) * .7; pxS(x - 1, y, c, a); pxS(x + 1, y, c, a); pxS(x, y - 1, c, a); pxS(x, y + 1, c, a) } }
    else if (b > .7) pxS(x, y, c, .5 + .35 * tw);
    else pxS(x, y, c, .22 + .14 * tw);
  }
}
const MOON_P = [[34, 44, 70], [238, 234, 214], [190, 186, 170], [212, 206, 186]];
function moon(s, x0, y0, r) {
  if (!s.moon) {
    const p = [];
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r * r + r * .6) continue;
      const sx = dx + r * .95, sy = dy + r * .25, shadow = sx * sx + sy * sy < r * r * 1.02;
      const cr = !shadow && ((dx === 1 && dy === -1) || (dx === 2 && dy === 1) || (dx === 0 && dy === 2) || (dx === 3 && dy === -2));
      const rim = dx * dx + dy * dy > (r - 1) * (r - 1) + r * .6;
      p.push(dx, dy, shadow ? 0 : cr ? 2 : rim ? 3 : 1);
    }
    s.moon = Int8Array.from(p);
  }
  const M = s.moon;
  for (let k = 0; k < M.length; k += 3) pxS(x0 + M[k], y0 + M[k + 1], MOON_P[M[k + 2]], M[k + 2] ? 1 : .8);
  for (let a = 0; a < 28; a++) { const q = a / 28 * 6.283; pxS(x0 + Math.cos(q) * (r + 2), y0 + Math.sin(q) * (r + 2), [120, 140, 190], .12) }
}
function shootingStar(T, period, seed, c) {
  const k = Math.floor(T / period), ph = (T - k * period) / 650; if (ph > 1.25 || still()) return;
  const r = rng(k * 31 + seed), W = C.W, H = C.H, x0 = r() * W, y0 = r() * H * .45, dir = r() < .5 ? -1 : 1, L = 16 + r() * 12;
  const vx = dir * .85, vy = .52, hx = x0 + vx * L * Math.min(1, ph), hy = y0 + vy * L * Math.min(1, ph), fade = ph > 1 ? 1 - (ph - 1) * 4 : 1;
  for (let j = 0; j < 9; j++) pxS(hx - vx * j, hy - vy * j, c, (j === 0 ? 1 : (1 - j / 9) * .7) * fade);
}
const SAT = SP(['bbb...bbb', 'lbl.o.lbl', 'bbbsgsbbb', 'lbl.o.lbl', 'bbb...bbb'], { b: [60, 100, 200], l: [140, 175, 245], o: [210, 210, 220], s: [150, 150, 160], g: [240, 196, 60] });
function satellite(T, R) {
  const a = T / 5200, cx = C.W / 2, cy = C.H / 2, ex = R * 1.32, ey = R * .3, tl = -.42;
  const ox = Math.cos(a) * ex, oy = Math.sin(a) * ey, x = cx + ox * Math.cos(tl) - oy * Math.sin(tl), y = cy + ox * Math.sin(tl) + oy * Math.cos(tl);
  const p = SAT.p, X = Math.round(x) - 4, Y = Math.round(y) - 2, front = Math.sin(a) > 0, put = front ? pxAny : pxS;   /* in front of the globe it passes over it; behind, the globe hides it */
  for (let k = 0; k < p.length; k += 3) put(X + p[k], Y + p[k + 1], SAT.lut[p[k + 2]], 1);
  if ((T / 500 | 0) % 2) put(X + 4, Y - 1, [255, 70, 60], 1);
}
/* realistic ocean on a globe: shallow shelves at coasts and the sun's specular glint */
function globeOcean(T, shelf, glint) {
  const { d, ids, sh, W, H } = C, gk = still() ? 0 : (T / 260 | 0);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x; if (ids[i] !== -1) continue;
    const o = i * 4;
    if (shelf && (ids[i - 1] >= 0 || ids[i + 1] >= 0 || ids[i - W] >= 0 || ids[i + W] >= 0)) { d[o] += (shelf[0] - d[o]) * .45; d[o + 1] += (shelf[1] - d[o + 1]) * .45; d[o + 2] += (shelf[2] - d[o + 2]) * .45 }
    const g = sh[i];
    if (glint && g > .86) {
      const a = (g - .86) / .14; if (a > bay(x, y) * 1.15) { d[o] += (glint[0] - d[o]) * a * .4; d[o + 1] += (glint[1] - d[o + 1]) * a * .4; d[o + 2] += (glint[2] - d[o + 2]) * a * .4 }
      if (g > .95 && hash(i, gk) < .012) { d[o] = 255; d[o + 1] = 255; d[o + 2] = 250 }
    }
  }
}

const STAR_COLS = [[230, 238, 255], [255, 244, 214], [180, 206, 255], [255, 255, 255]];
A.home = { deco(c) {
  C = c; const s = state('home'), T = still() ? 4000 : c.t, R = c.view && c.view.R || Math.min(c.W, c.H) * .44;
  starfield(s, T, { cols: STAR_COLS, seed: 3, density: 60 });
  moon(s, c.W - 13, 11, 5);
  shootingStar(T, 6800, 7, [255, 250, 230]);
  satellite(T, R);
  globeOcean(T, [44, 110, 150], [150, 190, 220]);
} };
A.world = { deco(c) {
  C = c; const s = state('world'), T = still() ? 4000 : c.t, R = c.view && c.view.R || Math.min(c.W, c.H) * .5;
  starfield(s, T, { cols: STAR_COLS, seed: 5, density: 70, mwk: .12 });
  moon(s, c.W - 12, 12, 4);
  shootingStar(T, 11000, 3, [255, 250, 230]);
  satellite(T, R);
  globeOcean(T, [40, 100, 140], [140, 180, 214]);
} };

/* ================= USA: vintage road-atlas ocean ================= */
const INK = [92, 70, 50], PAPER = [246, 234, 204], ARED = [196, 58, 48];
const COMPASS = (() => { // 4-point star with half-shaded arms, minor diagonals and a dotted ring
  const p = [], R = 8;
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const ax = Math.abs(dx), ay = Math.abs(dy); let c = 0;
    const onV = ax <= (R - ay) / 3.2, onH = ay <= (R - ax) / 3.2;
    if (onV || onH) {
      if (onV && ay >= ax) c = dy < 0 ? (dx < 0 ? 3 : 4) : (dx <= 0 ? 1 : 2);
      else c = dx < 0 ? (dy < 0 ? 2 : 1) : (dy < 0 ? 1 : 2);
    } else if (ax === ay && ax <= 4) c = 1;
    else { const rr = dx * dx + dy * dy; if (rr >= 30 && rr <= 38 && ((dx + dy) & 1)) c = 1 }
    if (c) p.push(dx, dy, c);
  }
  return Int8Array.from(p);
})();
const SCHOONER = SP([
  '....k......',
  '...kwk.k...',
  '..kwwkkwk..',
  '.kwwwkkwwk.',
  'kwwwwkkwwwk',
  '.....k.....',
  'rkkkkkkkkkk',
  '.kbbbbbbbk.',
  '..kkkkkkk..'], { k: INK, w: PAPER, r: ARED, b: [150, 90, 60] });
function graticule(s, key) {
  const v = C.view, sig = v.lam + ',' + v.phi + ',' + v.R + ',' + (v.oy || 0) + ',' + C.W + 'x' + C.H;   /* oy: the globe lifts above the answer panel */
  if (s.gsig === sig) return s.gr;
  s.gsig = sig; const W = C.W, H = C.H, seen = new Uint8Array(W * H), out = [];
  const add = (lo, la, j) => { if (!geo(key, lo, la) || (j & 3) === 3) return; const x = Math.round(GP[0]), y = Math.round(GP[1]); if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; if (!seen[i]) { seen[i] = 1; out.push(i) } };
  const step = Math.min(2, 57.3 / v.R * .5);
  if (C.globe && v.R) {
    /* same arithmetic as geo(), with the per-line sines and cosines hoisted out of the inner loop
       (it runs on every frame while the globe moves: ~60k points) */
    const lam = v.lam * RAD, ph = v.phi * RAD, sph = Math.sin(ph), cph = Math.cos(ph), R = v.R, cx = W / 2, cy = H / 2 + (v.oy || 0);
    const put = (j, X, Y) => { if ((j & 3) === 3) return; const x = Math.round(X), y = Math.round(Y); if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; if (!seen[i]) { seen[i] = 1; out.push(i) } };
    /* every parallel walks the same longitudes and every meridian the same latitudes: their sines and cosines once */
    const CD = [], SD = []; for (let lo = -180; lo < 180; lo += step) { const dl = lo * RAD - lam; CD.push(Math.cos(dl)); SD.push(Math.sin(dl)) }
    const SA = [], CA = []; for (let la = -80; la <= 80; la += step) { const a = la * RAD; SA.push(Math.sin(a)); CA.push(Math.cos(a)) }
    for (let la = -60; la <= 80; la += 10) {
      const a = la * RAD, sa = Math.sin(a), ca = Math.cos(a), s1 = sph * sa, c1 = cph * ca, Rc = R * ca, c2 = cph * sa, s2 = sph * ca;
      for (let j = 0; j < CD.length; j++) { const cd = CD[j], cz = s1 + c1 * cd; if (cz > .15) put(j, cx + Rc * SD[j], cy - R * (c2 - s2 * cd)) }
    }
    for (let lo = -180; lo < 180; lo += 10) {
      const dl = lo * RAD - lam, cd = Math.cos(dl), sd = Math.sin(dl);
      for (let j = 0; j < SA.length; j++) { const sa = SA[j], ca = CA[j], cz = sph * sa + cph * ca * cd; if (cz > .15) put(j, cx + R * ca * sd, cy - R * (cph * sa - sph * ca * cd)) }
    }
    return (s.gr = Int32Array.from(out));
  }
  for (let la = -60; la <= 80; la += 10) { let j = 0; for (let lo = -180; lo < 180; lo += step) add(lo, la, j++) }
  for (let lo = -180; lo < 180; lo += 10) { let j = 0; for (let la = -80; la <= 80; la += step) add(lo, la, j++) }
  return (s.gr = Int32Array.from(out));
}
const CP = [null, INK, [176, 150, 116], ARED, [236, 120, 100]];
const BIPLANE = [SP(['..k......', 'kkkkkkkr.', '.rrrrrrrw', 'kkkkkkkr.', '..k..k...'], { k: [110, 40, 34], r: ARED, w: PAPER }),
  SP(['.........', 'kkkkkkkr.', '.rrrrrrrw', 'kkkkkkkr.', '..k..k...'], { k: [110, 40, 34], r: ARED, w: PAPER })];
function usaAtlas(c, key, capitals) {
  C = c; const s = state(key), T = still() ? 4000 : c.t, { d, ids, W, H } = c, n = W * H;
  starfield(s, T, { cols: [[255, 230, 190], [240, 220, 200], [255, 210, 160]], seed: 9, density: 80, mw: [150, 120, 100], mwk: .1 });
  if (!c.view || !c.view.R) return;
  const D = dist(s);
  // water-lining: concentric coast lines, the classic engraved-atlas look
  for (let i = 0; i < n; i++) {
    if (ids[i] !== -1) continue;
    const p = PXD[D[i]]; let k = 0;
    if (p === 1) k = -.1; else if (p === 3) k = .1; else if (p === 6) k = .07; else if (p === 10) k = .045;
    if (!k) continue;
    const o = i * 4;
    if (k < 0) { d[o] += (255 - d[o]) * .2; d[o + 1] += (255 - d[o + 1]) * .2; d[o + 2] += (250 - d[o + 2]) * .2 }
    else { d[o] -= d[o] * k * 1.2; d[o + 1] -= d[o + 1] * k; d[o + 2] -= d[o + 2] * k * .8 }
  }
  const g = graticule(s, key);
  for (let k = 0; k < g.length; k++) { const i = g[k]; if (ids[i] !== -1 || D[i] < 6) continue; const o = i * 4; d[o] *= .9; d[o + 1] *= .92; d[o + 2] *= .95 }
  // compass rose in the Pacific, a schooner in the Atlantic
  if (geo(key, -117, 21)) {
    const X = Math.round(GP[0]), Y = Math.round(GP[1]);
    for (let k = 0; k < COMPASS.length; k += 3) px(X + COMPASS[k], Y + COMPASS[k + 1], CP[COMPASS[k + 2]], .92);
    px(X, Y - 10, ARED); px(X - 1, Y - 11, ARED); px(X + 1, Y - 11, ARED);
  }
  if (!capitals && routeFits(s, 'sch', key, SCHOONER, [[-90, 25.6]], -12, -7) && routeFits(s, 'sch2', key, SCHOONER, [[-90, 25.6]], 2, -5) && geo(key, -90, 25.6)) { // a schooner in the Gulf
    const dir = Math.cos(T / 9000) < 0, X = GP[0] - 5 + Math.sin(T / 9000) * 6, Y = GP[1] - 6 + Math.round(Math.sin(T / 700));
    blit(SCHOONER, X, Y, 1, dir);
    for (let j = 1; j < 5; j++) px(X + (dir ? 11 + j * 2 : -j * 2), Y + 8, PAPER, .5 - j * .1);
  }
  if (capitals && geo(key, -90, 25.4)) { // an airmail biplane looping over the Gulf, dashed flight path behind
    const cx = GP[0], cy = GP[1], a = T / 2600, rx = 16, ry = 5, fl = (T / 90 | 0) & 1, back = Math.sin(a) > 0;
    for (let j = 2; j < 26; j += 2) { const q = a - j * .07; if ((j >> 1) & 1) px(cx + Math.cos(q) * rx, cy + Math.sin(q) * ry, INK, .55 - j * .018) }
    blitAny(BIPLANE[fl], cx + Math.cos(a) * rx - 4, cy + Math.sin(a) * ry - 2, 1, back);   /* a plane flies over land too */
  }
}
A.usa = { deco(c) { usaAtlas(c, 'usa', false) } };
A.usc = { deco(c) { usaAtlas(c, 'usc', true) } };

/* ================= NEW YORK STATE: autumn in the Hudson Valley ================= */
const STEM = [90, 50, 30];
const LEAVES = [
  SP(['...x...', '.x.x.x.', '.xxhxx.', 'xxxhxxx', '.xxxxx.', '...s...', '..s....'], {}), // 7-px maple, two frames
  SP(['...x...', '.x.x.x.', '.xxhxx.', 'xxxhxxx', '.xxxxx.', '...s...', '....s..'], {})];
const LEAFLUT = [[214, 62, 38], [236, 128, 36], [246, 196, 60]].map(col => { const l = []; l[120] = col; l[115] = STEM; l[104] = col.map(v => Math.round(v * .72)); return l });
const GOOSE = [SP(['x...x', '.x.x.', '..x..'], { x: [236, 228, 210] }), SP(['.....', 'xx.xx', '..x..'], { x: [236, 228, 210] })];
const RIP = [170, 200, 220];
// floating maples, anchored on the Lakes, Lake Champlain and Long Island Sound (max 6)
const LEAF_AT = [[-79.75, 42.4], [-78.1, 43.55], [-76.75, 43.62], [-73.33, 44.55], [-73.3, 41.03], [-72.7, 41.17]];
const FALLS = [[230, 246, 252], [200, 230, 240], [150, 196, 220]], MIST = [236, 244, 248];
const LAKER = SP(['ww.........', 'www......k.', 'wwwhhhhhhkk', 'rrrrrrrrrrr', '.rrrrrrrrr.'], { w: [240, 238, 230], k: [60, 50, 48], h: [96, 86, 80], r: [170, 50, 36] });
const CANOPY = [[150, 96, 60], [176, 120, 50]];
const SLOOP = SP(['...w...', '..ww...', '..www..', '.wwww..', '.wwwww.', '...k...', 'rkkkkkr', '.kkkkk.'], { w: [246, 240, 226], k: [70, 46, 34], r: [150, 40, 30] });
A.ny = { deco(c) {
  C = c; const s = state('ny'), T = still() ? 4000 : c.t, { d, ids, W, H } = c, n = W * H, D = dist(s);
  for (let i = 0; i < n; i++) { // shoreline foam and one faint contour line
    if (ids[i] !== -1) continue; const p = PXD[D[i]];
    if (p === 1 || p === 4) { const o = i * 4, a = p === 1 ? .28 : .1; d[o] += (150 - d[o]) * a; d[o + 1] += (186 - d[o + 1]) * a; d[o + 2] += (206 - d[o + 2]) * a }
  }
  if (!s.rp) { const r = rng(42); s.rp = []; for (let k = 0; k < W * H / 150; k++) s.rp.push(r() * W | 0, r() * H | 0, r() * 6.28) }
  // autumn canopy specks on context land (never on counties), anchored to the map so they pan with it
  if (c.feats && c.view && c.view.s) {
    const v = c.view, k = v.s * v.z, ox = Math.round(v.cx * k - W / 2), oy = Math.round(v.cy * k - H / 2), sig = ox + ',' + oy + ',' + k;
    if (s.cvs !== sig || s.cvv !== s.dv) {
      s.cvs = sig; s.cvv = s.dv; const out = [];
      // little 3-px tree clumps (about 1 px in 24 overall), only where the whole clump is on context land
      for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) { const i = y * W + x; if (ids[i] >= 0 && hash(x + ox, y + oy) < 1 / 80 && isCtx(i) && isCtx(i + 1) && isCtx(i + W)) out.push(i, i + 1, i + W) }
      s.cv = Int32Array.from(out);
    }
    for (let q = 0; q < s.cv.length; q++) { const i = s.cv[q], o = i * 4, cc = CANOPY[(q % 3 === 2) ? 0 : hash(s.cv[q - q % 3], 9) < .5 ? 0 : 1], a = q % 3 === 2 ? .5 : .75; d[o] += (cc[0] - d[o]) * a; d[o + 1] += (cc[1] - d[o + 1]) * a; d[o + 2] += (cc[2] - d[o + 2]) * a }
  }
  for (let k = 0; k < s.rp.length; k += 3) {
    const x = s.rp[k], y = s.rp[k + 1], q = Math.sin(T / 1100 + s.rp[k + 2]); if (q < .55) continue;
    if (D[y * W + x] < 6) continue; const a = (q - .55) * .65;
    px(x, y, RIP, a); px(x + 1, y, RIP, a); if (q > .85) { px(x - 1, y, RIP, .25); px(x + 2, y, RIP, .25) }
  }
  for (let k = 0; k < LEAF_AT.length; k++) { // maples drifting in small loops on the lakes and the Sound
    if (!geo('ny', LEAF_AT[k][0], LEAF_AT[k][1])) continue;
    const a = T / (5200 + k * 700) + k * 2, x = Math.round(GP[0] + Math.cos(a) * 3), y = Math.round(GP[1] + Math.sin(a) * 1.5);
    if (x < 3 || y < 3 || x >= W - 3 || y >= H - 3 || D[y * W + x] < 9) continue; // only where the leaf fits on open water
    blit(LEAVES[((T / 1500 + k) | 0) & 1], x - 3, y - 3, 1, ((T / 2300 + k) | 0) & 1, LEAFLUT[k % 3]);
  }
  if (geo('ny', -79.07, 43.08)) { // Niagara Falls: tumbling white water + mist (on the river or the Canadian side)
    const X = Math.round(GP[0]) - 2, Y = Math.round(GP[1]) - 3, fr = (T / 160 | 0) & 3;
    for (let yy = 0; yy < 5; yy++) for (let xx = 0; xx < 5; xx++) pxA(X + xx, Y + yy, FALLS[yy === 0 ? 0 : ((xx + yy * 3 + 4 - fr) & 3) === 0 ? 2 : (xx + yy + fr) & 1])
    const m = (T / 450 | 0) & 1;
    for (let xx = -1; xx < 6; xx++) pxA(X + xx, Y + 5, MIST, .7);
    pxA(X - 1 + m, Y + 6, MIST, .55); pxA(X + 2, Y + 6 + m, MIST, .5); pxA(X + 5 - m, Y + 6, MIST, .55); pxA(X + 1 - m, Y + 4 - m * 5, MIST, .35); pxA(X + 4 + m, Y + 4 - m * 5, MIST, .35);
  }
  const lf = (T % 120000) / 120000, lu = lf < .5 ? lf * 2 : 2 - lf * 2; // a lake freighter crossing Lake Ontario
  const lkR = [0, .25, .5, .75, 1].map(u => [-79.1 + u * 2.7, 43.47 + u * .12]);
  if (routeFits(s, 'lak', 'ny', LAKER, lkR, -5, -3) && geo('ny', -79.1 + lu * 2.7, 43.47 + lu * .12)) { const X = GP[0] - 4, Y = GP[1] - 1; blit(LAKER, X - 1, Y - 2, 1, lf > .5); px(lf > .5 ? X + 10 : X - 2, Y + 2, RIP, .5) }
  const sf = (T % 90000) / 90000, su = sf < .5 ? sf * 2 : 2 - sf * 2; // a Hudson River sloop tacking off the coast
  const slR = [0, .25, .5, .75, 1].map(u => [-73.75 + u * 1.5, 40.38 - u * .25]);
  if (routeFits(s, 'slp', 'ny', SLOOP, slR, -3, -8) && geo('ny', -73.75 + su * 1.5, 40.38 - su * .25)) { const X = GP[0] - 3, Y = GP[1] - 7 + Math.round(Math.sin(T / 800) * .6); blit(SLOOP, X, Y, 1, sf > .5); for (let j = 1; j < 4; j++) px(X + (sf > .5 ? 7 + j * 2 : -j * 2), Y + 7, RIP, .5 - j * .12) }
  const per = 26000, ph = (T % per) / 9000; // a skein of geese migrating south-west every ~26 s
  if (ph < 1 && !still()) {
    const r = rng(Math.floor(T / per) + 5), x0 = W + 10 - ph * (W + 50), y0 = H * (.35 + r() * .4) + ph * H * .12, fl = (T / 260 | 0) & 1;
    for (let j = 0; j < 7; j++) { const side = j & 1 ? 1 : -1, rank = (j + 1) >> 1; blitAny(GOOSE[(fl + j) & 1], x0 + rank * 5, y0 + side * rank * 3.2, .95) }
  }
} };

/* ================= NEW YORK CITY: night harbor ================= */
const NIGHT_BODY = [30, 32, 68], NIGHT_EDGE = [48, 50, 96];
function buildSkyline(W, H, hist) {
  // pixel lists: idx, kind (0 body,1 window,2 lit crown,3 beacon,4 flame,5 statue,6 cable light,7 edge,8 stoop,9 lamp post,10 white crown)
  const I = [], K = [], Hh = [], G = []; let grp = 0; const put = (x, h, k) => { if (x < 0 || x >= W || h < 0 || h >= H) return; I.push((H - 1 - h) * W + x); K.push(k); Hh.push((hash(x, h) * 255) | 0); G.push(grp) };
  const r = rng(hist ? 77 : 19);
  const box = (x0, w, h) => { grp++; for (let x = x0; x < x0 + w; x++) for (let y = 0; y < h; y++) { const wx = x - x0; put(x, y, y === h - 1 ? 7 : (wx > 0 && wx < w - 1 && wx % 2 === 1 && y % 3 === 1 && y < h - 2) ? 1 : 0) } };
  const done = () => ({ I: Int32Array.from(I), K: Uint8Array.from(K), Hh: Uint8Array.from(Hh), G: Uint16Array.from(G), ng: grp + 1 });
  if (hist) { // brownstone row: stoops, cornices, gas lamps
    let x = 1;
    while (x < W - 1) {
      const w = 9 + (r() * 3 | 0), h = 15 + (r() * 5 | 0); grp++;
      for (let xx = x; xx < x + w; xx++) for (let y = 0; y < h; y++) {
        const wx = xx - x; let k = 0;
        if (y === h - 1 || (y === h - 2 && (wx === 0 || wx === w - 1))) k = 7;
        else if (y >= 5 && y < h - 3 && (wx === 2 || wx === 4 || wx === 6) && (y - 5) % 4 < 2) k = 1;
        else if (y === 4 && wx >= w - 3) k = 7; // door lintel
        else if (y < 4 && wx >= w - 4 && wx - (w - 4) >= y) k = 8;
        put(xx, y, k);
      }
      x += w;
      if (r() < .5) { for (let y = 0; y < 5; y++) put(x, y, 9); put(x, 5, 4) }
      x += 1;
    }
    return done();
  }
  // Statue of Liberty on her star-fort island, far left
  const sx = Math.max(6, Math.round(W * .06)); grp++;
  for (let x = sx - 6; x <= sx + 6; x++) put(x, 0, 0);
  for (let x = sx - 4; x <= sx + 4; x++) put(x, 1, 0);
  for (let y = 2; y < 8; y++) for (let x = sx - 2; x <= sx + 2; x++) put(x, y, y === 7 ? 7 : 0);
  for (let y = 8; y < 17; y++) for (let x = sx - 1 - (y < 11 ? 1 : 0); x <= sx + 1; x++) put(x, y, 5);
  put(sx, 17, 5); put(sx - 1, 17, 5); put(sx, 18, 5); put(sx - 1, 18, 5); put(sx - 2, 19, 5); put(sx, 19, 5); put(sx + 1, 19, 5); put(sx - 1, 20, 5);
  for (let y = 14; y < 21; y++) put(sx + 2, y, 5);
  put(sx + 2, 21, 4); put(sx + 2, 22, 4); put(sx + 3, 22, 4);
  put(sx - 2, 12, 5); put(sx - 2, 13, 5);
  // Brooklyn Bridge: two gothic towers with necklace-lit cables
  grp++; const b0 = Math.round(W * .15), b1 = Math.round(W * .2), b2 = Math.round(W * .32), b3 = Math.round(W * .37), deck = 5, tw = 15;
  for (let x = b0; x <= b3; x++) put(x, deck, 0);
  for (const tx of [b1, b2]) for (let y = 0; y < tw; y++) for (let x = tx - 1; x <= tx + 1; x++) if (!(x === tx && y > deck + 2 && y < tw - 3)) put(x, y, y === tw - 1 ? 7 : 0);
  const cable = (xa, ha, xb, hb, sag) => { for (let x = xa; x <= xb; x++) { const f = (x - xa) / (xb - xa), h = Math.round(ha + (hb - ha) * f - sag * 4 * f * (1 - f)); put(x, h, (x & 1) ? 6 : 0) } };
  cable(b1 + 1, tw - 1, b2 - 1, tw - 1, tw - deck - 2); cable(b0, deck + 1, b1 - 1, tw - 1, 2); cable(b2 + 1, tw - 1, b3, deck + 1, 2);
  // downtown + midtown clusters with the landmark trio
  // keep the landmarks clear of the zoom buttons: everything iconic ends by W-24
  const chr = Math.min(Math.round(W * .72), W - 29), esb = Math.min(Math.round(W * .62), chr - 15), wtc = Math.min(Math.round(W * .45), esb - 26);
  const prof = xx => { const dt = Math.exp(-(((xx - wtc) / (W * .08)) ** 2)), mt = Math.exp(-(((xx - (esb + chr) / 2) / (W * .12)) ** 2)); return 6 + 16 * Math.max(dt, mt) };
  let x = b3 + 3;
  while (x < W) {
    if (Math.abs(x - wtc) < 6 || Math.abs(x - esb) < 7 || Math.abs(x - chr) < 6) { x++; continue }
    const w = 3 + (r() * 5 | 0), h = Math.round(prof(x) * (.6 + r() * .6)); box(x, w, h); if (r() < .25 && w > 3) box(x + 1, w - 2, h + 3); x += w + (r() < .35 ? 1 : 0);
  }
  // One World Trade Center: tapering, chamfered, with antenna
  grp++;
  for (let y = 0; y < 36; y++) { const hw = Math.round(4.5 - y * 2.2 / 36); for (let xx = wtc - hw; xx <= wtc + hw; xx++) put(xx, y, xx === wtc - hw ? 7 : ((xx - wtc + hw) % 2 === 1 && y % 3 === 1 && Math.abs(xx - wtc) < hw ? 1 : 0)) }
  for (let y = 36; y < 46; y++) put(wtc, y, y === 45 ? 3 : 0);
  // Empire State Building: setbacks + lit top in the colours of the night
  grp++; let y0 = 0; for (const [hw, top] of [[5, 20], [4, 27], [3, 31], [2, 34], [1, 37]]) { for (let y = y0; y < top; y++) for (let xx = esb - hw; xx <= esb + hw; xx++) put(xx, y, top >= 31 ? 2 : ((xx - esb + hw) % 2 === 1 && y % 3 === 1 && Math.abs(xx - esb) < hw ? 1 : 0)); y0 = top }
  for (let y = 37; y < 45; y++) put(esb, y, y === 44 ? 3 : 2);
  // Chrysler: shaft, then the stepped sunburst crown in white light, then the needle
  grp++; for (let y = 0; y < 22; y++) for (let xx = chr - 4; xx <= chr + 4; xx++) put(xx, y, (xx - chr + 4) % 2 === 1 && y % 3 === 1 && Math.abs(xx - chr) < 4 ? 1 : 0);
  for (let y = 22; y < 34; y++) { const hw = Math.max(0, 3 - ((y - 22) / 3 | 0)); for (let xx = chr - hw; xx <= chr + hw; xx++) put(xx, y, (Math.abs(xx - chr) === hw && (y & 1)) || (y - 22) % 3 === 2 ? 10 : 0) }
  for (let y = 34; y < 40; y++) put(chr, y, 0);
  return done();
}
/* draw a structure only when (nearly) all of it stands on water, so zoomed-in views don't show fragments */
function skyVis(s) {
  const sk = s.sky; if (s.skv === s.dv && s.skvis) return s.skvis;
  s.skv = s.dv; const tot = new Uint16Array(sk.ng), wet = new Uint16Array(sk.ng), vis = s.skvis = new Uint8Array(sk.ng);
  for (let k = 0; k < sk.I.length; k++) { const g = sk.G[k]; tot[g]++; if (C.ids[sk.I[k]] === -1) wet[g]++ }
  for (let g = 0; g < sk.ng; g++) vis[g] = tot[g] && wet[g] >= tot[g] * .92 ? 1 : 0;
  return vis;
}
const FERRY = SP(['......f......', '.....www.....', '..wwwwwwwww..', '.wywywywywyw.', 'kooooooooooook', '.ooooooooooo.', '..ddddddddd..'],
  { f: [230, 40, 40], w: [244, 244, 236], y: [255, 214, 110], o: [255, 122, 28], d: [176, 70, 20], k: [60, 30, 20] });
const ESB_CYCLE = [[255, 60, 170], [60, 230, 255], [255, 230, 60], [240, 240, 255]];
const SHORE_COLS = [[255, 206, 120], [255, 220, 150], [255, 236, 190], [255, 196, 110], [255, 150, 200], [140, 220, 255]];
const WIN_W = [255, 214, 120], WIN_C = [170, 220, 255], BEACON_ON = [255, 50, 40], BEACON_OFF = [90, 20, 30], FL1 = [255, 140, 40], FL2 = [255, 210, 90], STAT1 = [92, 168, 148], STAT2 = [70, 140, 126], CABLE = [255, 240, 200], CROWN = [236, 236, 222];
function shoreLights(s, D, T, frac, cols, amp, streak) {
  if (s.slv !== s.dv) {
    s.slv = s.dv; const out = [], om = openMask(s);
    for (let i = 0; i < D.length; i++) { const p = PXD[D[i]]; if (p >= 1 && p <= 2 && om[i] && C.ids[i] === -1 && hash(i, 7) < (p === 1 ? frac : frac * .45)) out.push(i) }
    s.sl = Int32Array.from(out);
  }
  const d = C.d, sl = s.sl, nc = cols.length, W = C.W, n = C.W * C.H, ids = C.ids;
  for (let k = 0; k < sl.length; k++) {
    const i = sl[k], h = hash(i, 3), q = Math.sin(T / (380 + h * 600) + h * 40), a = amp * (.6 + .4 * q), c = cols[(h * 97 | 0) % nc];
    for (let j = 0, ii = i; j < (streak ? 3 : 1) && ii < n; j++, ii += W) { // light + its rippling reflection below
      if (ids[ii] !== -1) break; const aa = a * (j === 0 ? 1 : j === 1 ? .55 : .25) * (j && ((T / 200 + h * 9 + j) & 1) ? .5 : 1), o = ii * 4;
      d[o] += (c[0] - d[o]) * aa; d[o + 1] += (c[1] - d[o + 1]) * aa; d[o + 2] += (c[2] - d[o + 2]) * aa;
    }
  }
}
A.nyc = { deco(c) {
  C = c; const s = state('nyc'), T = still() ? 4000 : c.t, { d, ids, W, H } = c, D = dist(s);
  shoreLights(s, D, T, .08, SHORE_COLS, .75, !(c.view && c.view.z > 2));
  const sw = T / 1400; // faint harbour swell
  for (let y = 0; y < H; y += 3) { const off = (Math.sin(y * .7 + sw) * 3 + y * 5) | 0; for (let x = ((off % 11) + 11) % 11; x < W; x += 11) { const i = y * W + x; if (ids[i] === -1 && D[i] > 6) { const o = i * 4; d[o] += 10; d[o + 1] += 12; d[o + 2] += 22 } } }
  // Staten Island Ferry (orange, as in life) shuttling Whitehall <-> St. George
  const f = (T % 36000) / 36000; let u = f < .08 ? 0 : f < .45 ? (f - .08) / .37 : f < .58 ? 1 : f < .95 ? 1 - (f - .58) / .37 : 0;
  u = u * u * (3 - 2 * u);
  const frR = [.1, .3, .5, .7, .9].map(q => [-74.0128 + (-74.0726 + 74.0128) * q, 40.7010 + (40.6437 - 40.7010) * q]);   /* the ends are the terminals, where it docks against land */
  if (routeFits(s, 'fer', 'nyc', FERRY, frR, -6, -4) && geo('nyc', -74.0128 + (-74.0726 + 74.0128) * u, 40.7010 + (40.6437 - 40.7010) * u)) {
    blit(FERRY, GP[0] - 6, GP[1] - 4, 1, f > .5);
    if ((f > .08 && f < .45) || (f > .58 && f < .95)) { const wx = GP[0] + (f > .5 ? -8 : 8); px(wx, GP[1] + 1, [200, 210, 240], .5); px(wx + (f > .5 ? -2 : 2), GP[1] + 1, [200, 210, 240], .3) }
  }
  // the postcard skyline along the bottom edge
  if (!s.sky) s.sky = buildSkyline(W, H, false);
  const { I, K, Hh, G } = s.sky, vis = skyVis(s), esbc = ESB_CYCLE[(T / 4000 | 0) % 4], tick = T / 1700 | 0, fl = (T / 140 | 0) & 3, bOn = (T / 600 | 0) & 1;
  for (let k = 0; k < I.length; k++) {
    const i = I[k]; if (ids[i] !== -1 || !vis[G[k]]) continue;
    const o = i * 4, h = Hh[k]; let c0;
    switch (K[k]) {
      case 1: c0 = ((h < 110) !== (hash(h + i, tick) < .04)) ? (h < 30 ? WIN_C : WIN_W) : NIGHT_BODY; break;
      case 2: c0 = (h & 3) ? esbc : NIGHT_EDGE; break;
      case 3: c0 = bOn ? BEACON_ON : BEACON_OFF; break;
      case 4: c0 = fl === 3 ? FL1 : FL2; break;
      case 5: c0 = h < 60 ? STAT1 : STAT2; break;
      case 6: c0 = CABLE; break;
      case 7: c0 = NIGHT_EDGE; break;
      case 10: c0 = CROWN; break;
      default: c0 = NIGHT_BODY;
    }
    d[o] = c0[0]; d[o + 1] = c0[1]; d[o + 2] = c0[2];
  }
  const sx = Math.max(6, Math.round(W * .06)) + 2, ty = H - 1 - 22; // torch glow
  if (vis[1]) { px(sx - 1, ty, FL2, .3); px(sx + 1, ty, FL2, .3); px(sx, ty - 1, FL2, .3); px(sx + 2, ty, FL2, .3) }
} };

/* ================= NYC historic districts: sepia engraving + brownstones ================= */
const STEAMER = SP([
  '...kk..kk.....',
  '...kk..kk.....',
  '..wkkwwkkww...',
  '.wwwwwwwwwwww.',
  'kkkkkkkkkkkkkk',
  '.kkkkwwwwkkkk.',
  '....kwkkwk....'], { k: [44, 32, 24], w: [222, 196, 150] });
const SMOKE = [170, 150, 120], LAMP = [255, 200, 110];
A.nyhd = { deco(c) {
  C = c; const s = state('nyhd'), T = still() ? 4000 : c.t, { d, ids, W, H } = c, D = dist(s), om = openMask(s);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { // engraved water: hatch lines + water-lining in sepia ink
    const i = y * W + x; if (ids[i] !== -1) continue;
    const p = PXD[D[i]], o = i * 4; let r0 = 64, g0 = 86, b0 = 100;  /* old-atlas slate-blue water, clearly not land */
    if (!om[i]) { r0 = 56; g0 = 76; b0 = 90 }
    else if (p === 1) { r0 = 40; g0 = 48; b0 = 56 } else if (p === 3 || p === 6) { r0 = 96; g0 = 120; b0 = 132 }
    else if (y % 3 === 0 && ((x + (y >> 1)) % 9) > 1) { r0 = 78; g0 = 100; b0 = 114 }
    d[o] = r0; d[o + 1] = g0; d[o + 2] = b0;
  }
  // paddle steamer puffing smoke, crossing the lower harbour
  const stl = lane(s, 'stm', STEAMER, H - 32, H * .45, H - 12);   /* steams along open harbour water only */
  if (stl) { const [x, y, back] = sail(stl, STEAMER, T, 14, 0);
    blit(STEAMER, x, y, 1, back);
    for (let j = 0; j < 4; j++) { const age = ((T / 450) + j) % 4, sx = x + (back ? STEAMER.w - 4 + age * 2.2 : 3 - age * 2.2), sy = y - 1 - age * 1.6; pxAny(sx, sy, SMOKE, .5 - age * .1); pxAny(sx + 1, sy, SMOKE, .4 - age * .1) } }
  if (!s.sky) s.sky = buildSkyline(W, H, true);
  const { I, K, Hh, G } = s.sky, vis = skyVis(s), fl = (T / 160 | 0) & 3;
  for (let k = 0; k < I.length; k++) {
    const i = I[k]; if (ids[i] !== -1 || !vis[G[k]]) continue; const o = i * 4, kind = K[k], h = Hh[k]; let c0;
    if (kind === 1) c0 = h < 140 ? (h < 20 ? [255, 236, 170] : [255, 200, 110]) : [60, 38, 30];
    else if (kind === 7) c0 = [130, 82, 60]; else if (kind === 8) c0 = [118, 74, 54];
    else if (kind === 4) c0 = fl === 0 ? [255, 170, 80] : [255, 224, 140]; else if (kind === 9) c0 = [30, 24, 20];
    else c0 = h & 1 ? [96, 56, 42] : [88, 52, 40];
    d[o] = c0[0]; d[o + 1] = c0[1]; d[o + 2] = c0[2];
  }
  for (let k = 0; k < I.length; k++) if (K[k] === 4 && vis[G[k]]) { const i = I[k], x0 = i % W, y0 = i / W | 0; px(x0 - 1, y0, LAMP, .35); px(x0 + 1, y0, LAMP, .35); px(x0, y0 - 1, LAMP, .35) }
} };

/* ================= PHILIPPINES islands: tropical turquoise sea ================= */
const BANGKA = SP([
  '......r.......',
  '......ry......',
  '......ryy.....',
  '......ryyb....',
  '......ryybb...',
  '......ryybbb..',
  '......m.......',
  'pppppppppppppp',
  '.h.wwwwwwwww.h',
  '..hhhhhhhhhh..',
  'ff..........ff'], { r: [230, 50, 60], y: [255, 206, 50], b: [40, 90, 200], m: [90, 60, 40], p: [214, 190, 130], h: [120, 70, 40], w: [250, 250, 240], f: [214, 190, 130] });
const TPAL = { f: [60, 130, 90], s: [110, 90, 50], S: [150, 130, 70], h: [70, 150, 100] };
const TURTLE = [SP(['.f.f.', '.sss.', 'hsSs.', '.sss.', '.f.f.'], TPAL), SP(['f...f', '.sss.', 'hsSs.', '.sss.', 'f...f'], TPAL)];
const PALM = (() => { // leaning coconut palm, growing in from the top-left corner
  const p = [], put = (x, y, k) => p.push(x, y, k);
  const cx = 17, cy = 9;
  for (let j = 0; j < 34; j++) { const f = j / 33, x = Math.round(-3 + (cx + 3) * f + 6 * Math.sin(f * 3)), y = Math.round(44 - (44 - cy) * f); put(x, y, (j % 4) ? 1 : 2); put(x + 1, y, 1); if (f < .5) put(x + 2, y, (j % 4) ? 1 : 2) }
  // fronds: thick near the crown, tapering, drooping, with leaflet notches underneath
  const frond = (ang, len, droop) => { for (let j = 1; j <= len; j++) { const f = j / len, x = Math.round(cx + Math.cos(ang) * j), y = Math.round(cy + Math.sin(ang) * j + droop * f * f * len * .6); put(x, y, 3); if (f < .7) put(x, y + 1, 3); if (j > 2 && (j % 2) && f < .95) put(x, y + 2, 5) } };
  frond(-2.75, 16, .7); frond(-2.05, 11, .35); frond(-.55, 15, .75); frond(.2, 17, .9); frond(2.85, 14, .8); frond(-1.3, 9, .2); frond(1.05, 9, 1.1); frond(2.2, 9, 1);
  put(cx, cy + 2, 4); put(cx + 1, cy + 3, 4); put(cx - 1, cy + 3, 4); put(cx, cy + 3, 4);
  return Int16Array.from(p);
})();
const PALM_C = [null, [96, 66, 40], [150, 110, 60], [20, 90, 70], [120, 74, 30], [20, 90, 70], [60, 170, 90]], PALM_Y = 30; // below the header
// highlight the top edge of every frond
(() => { const top = new Map(); for (let k = 0; k < PALM.length; k += 3) if (PALM[k + 2] === 3) { const x = PALM[k], y = PALM[k + 1]; if (!top.has(x) || top.get(x) > y) top.set(x, y) }
  for (let k = 0; k < PALM.length; k += 3) if (PALM[k + 2] === 3 && top.get(PALM[k]) === PALM[k + 1]) PALM[k + 2] = 6 })();
const VINTA = SP([
  '..ry.......',
  '..rygb.....',
  '..rygbry...',
  '..rygbrygb.',
  '..rygbrygb.',
  '..rygbryg..',
  '....m......',
  'khhhhhhhhhk',
  '.hhhhhhhhh.'], { r: [230, 40, 50], y: [255, 210, 30], g: [30, 170, 90], b: [30, 110, 220], m: [90, 60, 40], h: [110, 64, 36], k: [60, 36, 24] });
function shadeWater(s, D, ramp) { // per-pixel colour by coast distance, dithered between ramp stops
  if (s.wbv === s.dv) return s.wb;
  s.wbv = s.dv; const { W, H, ids } = C, n = W * H, wb = s.wb || (s.wb = new Uint8Array(n * 3)), last = ramp.length - 1;
  if (!ramp.lut) { // per chamfer value: lower stop, upper stop, blend fraction
    ramp.lo = []; ramp.hi = []; ramp.f = new Float32Array(256);
    for (let v = 0; v < 256; v++) { const pd = v / 3; let k = 0; while (k < last && ramp[k + 1][0] <= pd) k++; ramp.lo[v] = ramp[k][1]; ramp.hi[v] = ramp[Math.min(last, k + 1)][1]; ramp.f[v] = k < last ? (pd - ramp[k][0]) / (ramp[k + 1][0] - ramp[k][0]) : 0 }
    ramp.lut = true;
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (ids[i] >= 0) continue;
    const v = D[i], c = ramp.f[v] > BY[(y & 3) * 4 + (x & 3)] ? ramp.hi[v] : ramp.lo[v];
    wb[i * 3] = c[0]; wb[i * 3 + 1] = c[1]; wb[i * 3 + 2] = c[2];
  }
  return wb;
}
const PHI_RAMP = [[0, [72, 200, 208]], [2, [72, 200, 208]], [3, [48, 178, 204]], [4.4, [48, 178, 204]], [5.2, [30, 150, 192]], [7, [30, 150, 192]], [10, [20, 124, 176]], [26, [16, 100, 158]]];
const FISH = [14, 84, 120], WAKE = [240, 252, 250];
A.phi = { deco(c) {
  C = c; const s = state('phi'), T = still() ? 4000 : c.t, { d, ids, W, H } = c, n = W * H, D = dist(s), wb = shadeWater(s, D, PHI_RAMP), gk = T / 300 | 0;
  if (s.phv !== s.dv) { // static coral baked into the water colours; lists of surf and open-sea pixels
    s.phv = s.dv; const surf = [], deep = [];
    for (let i = 0; i < n; i++) {
      if (ids[i] !== -1) continue; const p = PXD[D[i]], b = i * 3;
      if (p === 2) surf.push(i);
      else if (p >= 3 && p <= 4 && hash(i, 1) < .012) { const h = hash(i, 2), cc = h < .4 ? [120, 200, 190] : h < .7 ? [200, 232, 220] : [100, 180, 170];   /* muted, so coral never looks like a named islet */ wb[b] = cc[0]; wb[b + 1] = cc[1]; wb[b + 2] = cc[2] }
      else if (p > 8 && hash(i, 5) < .0125) deep.push(i);
    }
    s.surf = Int32Array.from(surf); s.deep = Int32Array.from(deep);
  }
  for (let i = 0, o = 0, b = 0; i < n; i++, o += 4, b += 3) if (ids[i] === -1) { d[o] = wb[b]; d[o + 1] = wb[b + 1]; d[o + 2] = wb[b + 2] }
  const sf = s.surf, dp = s.deep;
  for (let k = 0; k < sf.length; k++) if (hash(sf[k], gk >> 1) < .06) { const o = sf[k] * 4; d[o] = 150; d[o + 1] = 224; d[o + 2] = 226 } // soft surf
  for (let k = 0; k < dp.length; k++) if (hash(dp[k], gk) < .036) { const o = dp[k] * 4; d[o] = 255; d[o + 1] = 255; d[o + 2] = 255 } // sun glints
  for (let f = 0; f < 4; f++) { // fish schools in deeper water
    const r = rng(f + 1), fk = 'fs' + f; if (!s[fk] || s[fk].k !== flatK()) { s[fk] = { k: flatK(), m: flatK() ? toMap(r() * W, r() * H) : null } } else { r(); r() }
    const [cx, cy] = s[fk].m ? toScr(s[fk].m[0], s[fk].m[1]) : [W / 2, H / 2], R = 10 + r() * 14, a = T / (2600 + f * 500) + f * 2, dx = Math.cos(a + 1.6) > 0 ? 1 : -1;
    for (let j = 0; j < 5; j++) { const x = Math.round(cx + Math.cos(a - j * .13) * R + (j & 1)), y = Math.round(cy + Math.sin(a - j * .13) * R * .6 + (j % 3 - 1)); if (x < 0 || y < 0 || x >= W || y >= H || D[y * W + x] < 15) continue; px(x, y, FISH, .8); px(x + dx, y, FISH, .5) }
  }
  const tp = 30000, tf = (T % tp) / tp; // a pawikan (sea turtle) paddling by now and then
  if (tf < .5 && flatK()) { const cyc = T / tp | 0; if (!s.tt || s.tt.c !== cyc || s.tt.k !== flatK()) { const r = rng(cyc); s.tt = { c: cyc, k: flatK(), m: toMap(W * (.1 + r() * .3), H * (.2 + r() * .6)) } }   /* the turtle's start is pinned to the sea, not the screen */
    const [x0, y0] = toScr(s.tt.m[0], s.tt.m[1]), x = x0 + tf * W * .9, y = y0 - tf * 30, sp = TURTLE[(T / 500 | 0) & 1]; if (fits(sp, x - 1, y - 1) && fits(sp, x + 1, y + 1)) blit(sp, x, y, .9, true) }   /* surfaces only in open sea */
  const bl = lane(s, 'bk', BANGKA, H * .64, H * .35, H * .9); // the bangka, on a lane of open sea
  if (bl) { const [bx, by, back] = sail(bl, BANGKA, T, 9, .2);
    blit(BANGKA, bx, by, 1, back);
    for (let j = 1; j < 7; j++) px(back ? bx + BANGKA.w + j * 1.6 : bx - j * 1.6, by + BANGKA.h - 1 + (j & 1), WAKE, .55 - j * .07) }
  if (routeFits(s, 'vin', 'phi', VINTA, [[121.5, 6.5]], -9, -9) && routeFits(s, 'vin2', 'phi', VINTA, [[121.5, 6.5]], -1, -7) && geo('phi', 121.5, 6.5)) { // a vinta with its striped sail in the Sulu Sea (Zamboanga / Sulu)
    const X = GP[0] - 5 + Math.sin(T / 6000) * 3, Y = GP[1] - 8 + Math.round(Math.sin(T / 700) * .6);
    blit(VINTA, X, Y, 1, Math.cos(T / 6000) < 0);
  }
  { /* the flag's sun and three stars, in open sea at the upper right (away from the palm and the game arrows) */
    const sr = Math.round(Math.min(W, H) * .045), need = sr * 2.2 * 2.6, top = (c.top || 0) + sr * 2.4; let sx = -1, sy = -1;
    const kp = keepSpot(s, 'sun', (x, y) => y >= (c.top || 0) && D[y * W + x] >= need * .6);   /* once placed it rides with the map; it is placed again only when it leaves the screen */
    if (kp) [sx, sy] = kp; else {
      for (let y = Math.round(top); y < H * .45 && sx < 0; y += 2) for (let x = Math.round(W - (c.right || 0) - sr * 3.6); x > W * .55; x -= 2) if (D[y * W + x] >= need) { sx = x; sy = y; break }
      if (sx >= 0) pinSpot(s, 'sun', sx, sy);
    }
    if (sx >= 0) {
      flagSun(sx, sy, sr);
      for (let k = 0; k < 3; k++) { const an = -Math.PI / 2 + k * 2 * Math.PI / 3 + .3, x = Math.round(sx + Math.cos(an) * sr * 3.4) - 3, y = Math.round(sy + Math.sin(an) * sr * 3.4) - 3; if (y > (c.top || 0) && x > 0 && x < W - 7) { for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) blit(STAR5I, x + dx, y + dy, 1); blit(STAR5, x, y, 1) } }
    }
  }
  const sway = Math.round(Math.sin(T / 1500) * .8); // palm leaning in from the left edge, below the header
  if (H >= 140) for (let k = 0; k < PALM.length; k += 3) { const kd = PALM[k + 2], fr = kd === 3 || kd === 5 || kd === 6; px(PALM[k] + (fr ? sway : 0), PALM[k + 1] + PALM_Y, PALM_C[kd], kd === 5 ? .7 : 1) }
} };

/* ================= PHILIPPINE flag sun + flag-colour sky ================= */
const PF_Y = [252, 209, 22], PF_INK = [176, 120, 0];
/* sky graded like the flag: a pale cream field round the sun (the flag's white triangle), gold, flag red, then flag blue */
const PF_GRAD = [[0, [255, 246, 214]], [.06, [255, 236, 170]], [.12, [246, 184, 60]], [.2, [214, 84, 52]], [.3, [168, 28, 50]], [.44, [96, 30, 96]], [.6, [22, 52, 140]], [.8, [12, 38, 108]], [1.2, [8, 26, 76]]];
function radialSky(s, key, cx, cy) {   /* one cached sky per scene: the sun moves with the map, so older positions are dropped (they used to pile up while panning) */
  const c = s.rsky; if (c && c.key === key && c.W === C.W && c.H === C.H) return c;
  const { W, H } = C, n = W * H, reuse = c && c.W === W && c.H === H, g = reuse ? c.g : new Uint8Array(n * 3), fl = reuse ? c.fl : new Uint8Array(n * 3), last = PF_GRAD.length - 1, R = Math.max(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = Math.hypot(x - cx, (y - cy) * 1.15) / R; let k = 0; while (k < last && PF_GRAD[k + 1][0] <= t) k++;
    let c = PF_GRAD[k][1], c2 = c; if (k < last) { const f = (t - PF_GRAD[k][0]) / (PF_GRAD[k + 1][0] - PF_GRAD[k][0]); if (f > bay(x, y)) c = PF_GRAD[k + 1][1]; if (f > .5) c2 = PF_GRAD[k + 1][1] }
    const i = (y * W + x) * 3; g[i] = c[0]; g[i + 1] = c[1]; g[i + 2] = c[2]; fl[i] = c2[0]; fl[i + 1] = c2[1]; fl[i + 2] = c2[2];
  }
  return (s.rsky = { key, W, H, g, fl });
}
/* paint the sky on the water; right next to land it is flat (no dither) so tiny islets never hide in the checker */
function skyFill(sky, D) {
  const { d, ids, W, H } = C, n = W * H, { g, fl } = sky;
  for (let i = 0; i < n; i++) { if (ids[i] !== -1) continue; const o = i * 4, b = i * 3, a = D[i] < 6 ? fl : g; d[o] = a[b]; d[o + 1] = a[b + 1]; d[o + 2] = a[b + 2] }
}
/* the sun of the Philippine flag: a flat disc with eight ray groups on the axes and diagonals,
   each a thick ray between two thin ones, with a dark-gold outline so it stands out on its pale field */
function flagSun(cx, cy, r) {
  const { W, H } = C, mask = new Uint8Array(W * H), put = (X, Y) => { X = Math.round(X); Y = Math.round(Y); if (X >= 0 && Y >= 0 && X < W && Y < H) mask[Y * W + X] = 1 };
  const L = r * 2.2, Lm = r * 1.75;
  for (let q = 0; q < 8; q++) {
    const a0 = q * Math.PI / 4;
    { const ca = Math.cos(a0), sa = Math.sin(a0); for (let j = r - 1; j <= L; j += .5) { const ww = Math.max(.6, (1 - (j - r) / (L - r)) * r * .16); for (let o = -ww; o <= ww; o += .5) put(cx + ca * j - sa * o, cy + sa * j + ca * o) } }
    for (const da of [-.19, .19]) { const ca = Math.cos(a0 + da), sa = Math.sin(a0 + da); for (let j = r + 2; j <= Lm; j += .5) put(cx + ca * j, cy + sa * j) }
  }
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r) put(cx + dx, cy + dy);
  const x0 = Math.max(1, Math.floor(cx - L - 2)), x1 = Math.min(W - 2, Math.ceil(cx + L + 2)), y0 = Math.max(1, Math.floor(cy - L - 2)), y1 = Math.min(H - 2, Math.ceil(cy + L + 2));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * W + x;
    if (mask[i]) px(x, y, PF_Y);
    else if (mask[i - 1] || mask[i + 1] || mask[i - W] || mask[i + W]) px(x, y, PF_INK);
  }
}
/* the flag's three five-pointed stars */
const STAR5 = SP(['...x...', '...x...', 'xxxxxxx', '.xxxxx.', '..xxx..', '.xx.xx.', 'xx...xx'], { x: [252, 209, 22] }), STAR5I = SP(['...x...', '...x...', 'xxxxxxx', '.xxxxx.', '..xxx..', '.xx.xx.', 'xx...xx'], { x: [176, 120, 0] });
const nearSun = (x, y, sun, k) => Math.hypot(x - sun[0], y - sun[1]) < sun[2] * k;

/* ================= PHILIPPINE provinces: sunset sea ================= */
const BIRD = [SP(['.x.x.', 'x...x'], { x: [60, 40, 70] }), SP(['.....', 'xx.xx'], { x: [60, 40, 70] })];
A.php = { deco(c) {
  C = c; const s = state('php'), T = still() ? 4000 : c.t, { d, ids, W, H } = c, n = W * H, sr = Math.round(Math.min(W, H) * .055), D = dist(s);
  let sx = Math.round(W * .26), sy = Math.round(Math.max(sr * 3.6 + (c.top || 0) + 4, H * .1));
  { /* open water for the sun and its rays (never on land), clear of the header, the side controls and the answer panel */
    const need = sr * 2.2 * 2.4, y0 = Math.round(sr * 3.6 + (c.top || 0) + 4), y1 = H - (c.bottom || 0) - sr * 3.6, xr = W - (c.right || 0) - sr * 3.6, xl = Math.round(sr * 3.6);
    const kp = keepSpot(s, 'sun', (x, y) => y >= (c.top || 0) && D[y * W + x] >= need * .6);
    if (kp) [sx, sy] = kp; else {
    const xs = W / H > 1.2 ? [[Math.round(xr), xl, -2], [xl, Math.round(xr), 2]] : [[xl, Math.round(xr), 2], [Math.round(xr), xl, -2]];
    let found = false;
    for (const [a0, a1, st] of xs) { for (let y = y0; y < y1 && !found; y += 2) for (let x = a0; st > 0 ? x <= a1 : x >= a1; x += st) if (D[y * W + x] >= need) { sx = x; sy = y; found = true; break } if (found) break }
    if (found) pinSpot(s, 'sun', sx, sy); }
  }
  const sun = [sx, sy, sr]; skyFill(radialSky(s, 'pf' + sx + ',' + sy, sx, sy), D);
  for (let i = 0; i < n; i++) { if (ids[i] !== -1 || D[i] >= 4) continue; const o = i * 4; d[o] = Math.min(255, d[o] + 22); d[o + 1] = Math.min(255, d[o + 1] + 20); d[o + 2] = Math.min(255, d[o + 2] + 26) }
  flagSun(sx, sy, sr);
  for (let k = 0; k < 3; k++) { // the three stars, in a triangle round the sun like the flag's corners
    const a = -Math.PI / 2 + k * 2 * Math.PI / 3 + .3, x = Math.round(sx + Math.cos(a) * sr * 3.4) - 3, y = Math.round(sy + Math.sin(a) * sr * 3.4) - 3;
    if (y > (c.top || 0) && ((T / 1100 + k * 1.7) | 0) % 6) { for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) blit(STAR5I, x + dx, y + dy, 1); blit(STAR5, x, y, 1) }  /* outlined, so the stars read on gold */
  }
  const tk = T / 220 | 0, Y0 = sy + Math.round(sr * 2.4), Y1 = Math.round(H * .62); // glitter only in open water, never like an islet
  for (let y = Y0; y < Y1; y += 4) {  /* sparse: a sun path, not a line of islets */
    const f = (y - Y0) / Math.max(1, Y1 - Y0), hw = sr * .5 + f * sr * 1.3;
    for (let j = 0; j < 3; j++) { const h = hash(y * 3 + j, tk); if (h > .7 - f * .25) continue; const x = Math.round(sx + (hash(y + j * 999, tk) * 2 - 1) * hw), len = 1 + (h * 3 | 0); let ok = true; for (let q = 0; q < len; q++) { const X = x + q; if (X < 0 || X >= W || D[y * W + X] < 8) { ok = false; break } } if (ok) for (let q = 0; q < len; q++) px(x + q, y, [255, 250, 225], .5 - f * .3) }
  }
  for (let b = 0; b < 3; b++) { const r = rng(b + 9), sp = .004 + r() * .003, x = W - ((T * sp + r() * W * 2) % (W + 20)), y = H * (.1 + r() * .14) + Math.sin(T / 900 + b) * 2; if (!nearSun(x, y, sun, 2.6)) blitAny(BIRD[((T / (300 + b * 40)) | 0) & 1], x, y, 1) }
} };

/* ================= METRO MANILA: Manila Bay sunset + banderitas ================= */
const SHIP = SP(['.......s...', '......wws..', 'cbcgcbwww..', 'hhhhhhhhhhh', '.hhhhhhhhh.'], { h: [44, 48, 70], w: [226, 226, 234], s: [230, 40, 50], c: [220, 120, 40], b: [60, 140, 210], g: [70, 170, 100] });
const PEN = [70, 80, 120];
const FLAGS = [[230, 40, 50], [255, 210, 30], [30, 110, 220], [30, 170, 90], [250, 250, 245], [240, 120, 200]];
const STRING = [236, 226, 206], SHIPL1 = [255, 230, 140], SHIPL2 = [255, 120, 80], SHIPL3 = [255, 220, 130], GLIT2 = [255, 216, 130];
A.mnl = { deco(c) {
  C = c; const s = state('mnl'), T = still() ? 4000 : c.t, { d, ids, W, H } = c, n = W * H, D = dist(s);
  const sr = Math.round(Math.min(W, H) * .06); let sx = Math.round(sr * 2.3) + 2, sy = Math.round(Math.max(sr * 2.3 + (c.top || 0) + 2, H * .27));
  { /* set the sun in open water (Manila Bay), never on land: first spot with room for its rays */
    const need = sr * 2.1 * 3; let found = false;
    const arrowBand = y => Math.abs(y - H * .5) < H * .15;   /* the left game arrow and its caption */
    const kp = keepSpot(s, 'sun', (x, y) => y >= (c.top || 0) && D[y * W + x] >= need * .6);
    if (kp) { [sx, sy] = kp; found = true }
    for (let y = sy; y < H * .6 && !found; y += 2) for (let x = Math.round(Math.max(sr * 2.3, W * .24)); x < W * .5; x += 2) if (D[y * W + x] >= need) { sx = x; sy = y; found = true; break }
    for (let y = sy; y < H * .8 && !found; y += 2) if (!arrowBand(y)) for (let x = Math.round(sr * 2.3); x < W * .5; x += 2) if (D[y * W + x] >= need) { sx = x; sy = y; found = true; break }
    for (let y = Math.round(sr * 2.3 + (c.top || 0)); y < H * .8 && !found; y += 2) for (let x = Math.round(W * .5); x < W - sr * 2.3; x += 2) if (D[y * W + x] >= need) { sx = x; sy = y; found = true; break }
    if (found && !kp) pinSpot(s, 'sun', sx, sy);
  }
  const sun = [sx, sy, sr];
  skyFill(radialSky(s, 'pf' + sx + ',' + sy, sx, sy), D);
  for (let i = 0; i < n; i++) { if (ids[i] !== -1 || D[i] >= 4) continue; const o = i * 4; d[o] = Math.min(255, d[o] + 18); d[o + 1] = Math.min(255, d[o + 1] + 16); d[o + 2] = Math.min(255, d[o + 2] + 22) }
  flagSun(sx, sy, sr);
  const tk = T / 240 | 0, X1 = Math.round(W * .55); // glitter path running east from the sun
  for (let x = Math.round(sx + sr * 2.4); x < X1; x += 2) {
    const f = (x - sx) / (X1 - sx), hh = sr * .4 + f * sr * .9;
    for (let j = 0; j < 2; j++) { const h = hash(x * 3 + j, tk); if (h > .75 - f * .35) continue; const y = sy + (hash(x + j * 777, tk) * 2 - 1) * hh; px(x, y, GLIT2, .9 - f * .6); px(x + 1, y, GLIT2, .6 - f * .5) }
  }
  const ships = [[120.935, 14.62], [120.92, 14.555], [120.95, 14.505], [120.9, 14.66]]; // ships at anchor, lights on
  for (let k = 0; k < ships.length; k++) { if (!geo('mnl', ships[k][0], ships[k][1]) || nearSun(GP[0], GP[1], sun, 2.3) || !fits(SHIP, GP[0] - 5, GP[1] - 4)) continue; const fl = k & 1, X = GP[0] - 4, Y = GP[1] - 2 + Math.round(Math.sin(T / 900 + k) * .6); blit(SHIP, X, Y, 1, fl); px(fl ? X + 1 : X + 7, Y - 1, ((T / 700 + k) | 0) & 1 ? SHIPL1 : SHIPL2); px(fl ? X + 7 : X + 1, Y + 2, SHIPL3, .8) }
  // Laguna de Bay: the bamboo fish pens (static), on a grid in the western part of the lake
  for (let a = 0; a < 9; a++) for (let b = 0; b < 8; b++) { // staked outlines, jittered and of varied size so they read as pens, not a grid
    const h1 = hash(a, b + 40); if (h1 < .5) continue;
    const lo = 121.06 + a * .022 + (hash(a + 7, b) - .5) * .012, la = 14.52 - b * .02 + (hash(a, b + 7) - .5) * .009;
    if (!geo('mnl', lo, la)) continue; const pw = 5 + (h1 * 10 | 0) % 3, ph = 3 + ((h1 * 100 | 0) & 1), X = Math.round(GP[0]), Y = Math.round(GP[1]);
    if (X < 1 || Y < 1 || X + pw >= W || Y + ph >= H) continue;
    let wet = true; for (const [qx, qy] of [[0, 0], [pw, 0], [0, ph], [pw, ph]]) if (D[(Y + qy) * W + X + qx] < 4) { wet = false; break } if (!wet) continue;
    if (nearSun(X + pw / 2, Y, sun, 3.2)) continue;
    for (let q = 0; q <= pw; q += 2) px(X + q, Y + (q & 2 ? 1 : 0), PEN, .85);   /* a broken line of bamboo stakes, never a closed box (boxes mean places to name) */
  }
  // banderitas: fiesta bunting strung over the bay between two points on the shore, near the top of the view
  if (s.bv !== s.dv) {
    s.bv = s.dv; s.bun = null; const need = Math.max(24, W * .22) | 0; // lowered 2 px below the first fitting row
    for (let y = (c.top || 0) + 6; y < H * .5 && !s.bun; y += 2) {   /* below the header */
      let run = 0, best = 0, end = 0;
      const row = Math.min(H - 1, y + 4) * W; // open water >= 6 px from land covers the flags' height
      for (let x = 0; x < Math.min(W - (c.right || 0), sx + W * .35); x++) { if (D[row + x] >= 18) { if (++run > best) { best = run; end = x } } else run = 0 }   /* over Manila Bay, clear of the side controls */
      if (best >= need) s.bun = [end - best + 1, end, y + 2];
    }
  }
  if (s.bun) {
    const [xa, xb, y0] = s.bun, segs = Math.max(1, Math.round((xb - xa) / 46)), span = (xb - xa) / segs, sag = 5, wav = T / 500;
    const yAt = x => { const u = ((x - xa) % span) / span; return y0 + sag * 4 * u * (1 - u) };
    for (let x = xa; x <= xb; x++) if (!nearSun(x, yAt(x), sun, 2.4)) px(x, yAt(x), STRING, .9);
    for (let k = 0; k <= segs; k++) { const x = Math.round(xa + k * span); px(x, y0 - 1, STRING); px(x, y0 - 2, [120, 90, 60]) }
    for (let x = xa + 2, k = 0; x < xb - 2; x += 4, k++) { // 2x3 pennants, fluttering
      const y = Math.round(yAt(x)) + 1, c0 = FLAGS[k % FLAGS.length], fx = Math.round(Math.sin(wav + k * .9) * .7); if (nearSun(x, y, sun, 2.4)) continue;
      px(x, y, c0); px(x + 1, y, c0); px(x + fx, y + 1, c0); px(x + 1 + fx, y + 1, c0); px(x + (fx > 0 ? 1 : 0), y + 2, c0);
    }
  }
} };
/* ================= BAGUIO: pine hills, morning mist, blossoms, La Trinidad's strawberry rows =================
   The city fills the view and is all playable, so everything here is drawn on the towns around it
   (context land) and anchored to the map: it pans with the map and never covers a barangay. Nothing
   travels: the mist breathes in place, so no sprite can cross the city or get cut off at its edge. */
const BGP = { a: [62, 128, 90], A: [26, 80, 54], t: [92, 66, 44] };
const PINE = SP(['..a..', '.aAa.', '..A..', '.aAa.', 'aAAAa', '..t..'], BGP), PINE_S = SP(['.a.', 'aAa', 'AAA', '.t.'], BGP);
const BERRY = SP(['.lLl.', 'rRRRr', 'RyRRR', 'RRRyR', '.RRR.', '..R..'], { l: [120, 196, 110], L: [36, 110, 58], r: [244, 96, 108], R: [212, 38, 58], y: [255, 224, 130] });
const FIELD = SP(['LlLlLlLlLlL', '.r..r..r..r', 'lLlLlLlLlLl', 'r..r..r..r.', 'LlLlLlLlLlL'], { l: [128, 190, 112], L: [58, 128, 72], r: [226, 44, 62] });
const BLOOM = [[255, 214, 70], [250, 150, 190], [255, 250, 240], [236, 96, 110], [196, 160, 245]], BLOOM_C = [150, 96, 40], MISTC = [240, 246, 244];
const STRAWBERRY_FIELDS = [120.582278, 16.452056];   /* La Trinidad Strawberry Farm (Barangay Betag, La Trinidad: the town north of Baguio) */
/* the whole box on context land (one: on a single region, so no border line is covered) */
function fitsCtx(x0, y0, w, h, one) {
  const { W, H, ids } = C; if (x0 < 0 || y0 < 0 || x0 + w > W || y0 + h > H) return false;
  const id0 = ids[y0 * W + x0];
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const i = y * W + x; if (!isCtx(i) || (one && ids[i] !== id0)) return false }
  return true;
}
/* a sprite whose box was checked with fitsCtx */
function blitCtx(sp, x0, y0) { const p = sp.p, L = sp.lut, d = C.d, W = C.W; for (let k = 0; k < p.length; k += 3) { const c = L[p[k + 2]]; if (!c) continue; const o = ((y0 + p[k + 1]) * W + x0 + p[k]) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2] } }
A.bag = { deco(c) {
  C = c; const s = state('bag'), T = still() ? 4000 : c.t, { d, ids, W, H } = c, v = c.view;
  if (!c.feats || !v || !v.s || c.globe) return;
  const k = v.s * v.z, ox = Math.round(v.cx * k - W / 2), oy = Math.round(v.cy * k - H / 2);
  let sig = ox + ',' + oy + ',' + k; for (let q = 0; q < 24; q++) sig += ',' + ids[(hash(q, 5) * W * H) | 0];   /* the map under the art moved or changed */
  if (s.sig !== sig) {
    s.sig = sig; const trees = [], blooms = [], mist = []; let berry = null;
    if (geo('bag', STRAWBERRY_FIELDS[0], STRAWBERRY_FIELDS[1])) {   /* only inside La Trinidad, and only where the whole patch fits */
      const X = Math.round(GP[0]) - 8, Y = Math.round(GP[1]) - 3, i = Y * W + X, f = X >= 0 && Y >= 2 && X < W && Y < H ? c.feats[ids[i]] : null;
      if (f && f.name === 'La Trinidad' && fitsCtx(X - 1, Y - 3, 19, 10, true)) berry = [X, Y];
    }
    const CELL = 12, hit = (x, y, w, h) => berry && x < berry[0] + 19 && x + w > berry[0] - 2 && y < berry[1] + 8 && y + h > berry[1] - 4;
    for (let gy = Math.floor(oy / CELL); gy <= Math.floor((oy + H) / CELL); gy++) for (let gx = Math.floor(ox / CELL); gx <= Math.floor((ox + W) / CELL); gx++) {
      const h = hash(gx, gy); if (h > .6) continue;
      const x = gx * CELL - ox + (hash(gx + 91, gy) * (CELL - 5) | 0), y = gy * CELL - oy + (hash(gx, gy + 57) * (CELL - 6) | 0);
      if (h < .08) { if (fitsCtx(x - 1, y - 1, 5, 5, true) && !hit(x - 1, y - 1, 5, 5)) blooms.push(x, y, (h * 1000 | 0) % BLOOM.length) }
      else { const big = h < .36, sp = big ? PINE : PINE_S; if (fitsCtx(x - 1, y - 1, sp.w + 2, sp.h + 2, true) && !hit(x - 1, y - 1, sp.w + 2, sp.h + 2)) trees.push(x, y, big ? 1 : 0) }
    }
    const CM = 44;   /* mist: one puff in about every other 44 px cell, where its whole footprint (with its sway) is on the hills */
    for (let gy = Math.floor(oy / CM); gy <= Math.floor((oy + H) / CM); gy++) for (let gx = Math.floor(ox / CM); gx <= Math.floor((ox + W) / CM); gx++) {
      const h = hash(gx * 7 + 3, gy * 5 + 1); if (h > .5) continue;
      const rx = 8 + (h * 14 | 0), ry = 2 + ((h * 100 | 0) & 1), x = gx * CM - ox + (hash(gx, gy + 11) * CM | 0), y = gy * CM - oy + (hash(gx + 13, gy) * CM | 0);
      if (fitsCtx(x - rx - 3, y - ry - 1, 2 * rx + 7, 2 * ry + 3, false)) mist.push(x, y, rx, ry, h * 40);
    }
    s.trees = trees; s.blooms = blooms; s.mist = mist; s.berry = berry;
  }
  for (let q = 0; q < s.trees.length; q += 3) blitCtx(s.trees[q + 2] ? PINE : PINE_S, s.trees[q], s.trees[q + 1]);
  for (let q = 0; q < s.blooms.length; q += 3) {   /* a four-petal blossom */
    const x = s.blooms[q], y = s.blooms[q + 1], col = BLOOM[s.blooms[q + 2]], o = (y * W + x) * 4, set = (o2, cc) => { d[o2] = cc[0]; d[o2 + 1] = cc[1]; d[o2 + 2] = cc[2] };
    set(o + 4, col); set(o + W * 4, col); set(o + W * 4 + 8, col); set(o + W * 8 + 4, col); set(o + W * 4 + 4, BLOOM_C);
  }
  if (s.berry) { blitCtx(FIELD, s.berry[0], s.berry[1]); blitCtx(BERRY, s.berry[0] + 12, s.berry[1] - 2) }
  for (let q = 0; q < s.mist.length; q += 5) {   /* mist that thickens and thins in place, swaying a pixel or two */
    const ph = s.mist[q + 4], rx = s.mist[q + 2], ry = s.mist[q + 3], x0 = s.mist[q] + Math.round(Math.sin(T / 4300 + ph * 2) * 2), y0 = s.mist[q + 1], a0 = .3 + .16 * Math.sin(T / 2600 + ph);
    for (let yy = -ry; yy <= ry; yy++) for (let xx = -rx; xx <= rx; xx++) {
      const e = (xx * xx) / (rx * rx) + (yy * yy) / (ry * ry); if (e > 1 || (e > .4 && bay(x0 + xx, y0 + yy) < e - .3)) continue;
      const o = ((y0 + yy) * W + x0 + xx) * 4, a = a0 * (1 - e * .45); d[o] += (MISTC[0] - d[o]) * a; d[o + 1] += (MISTC[1] - d[o + 1]) * a; d[o + 2] += (MISTC[2] - d[o + 2]) * a;
    }
  }
} };
/* =====================================================================================================
   REGION THEMES (web/js/themes.js picks one of these per game; docs/themes.md explains each choice).
   Same rules as above: water/space (and context land via pxA) only, never a playable place, and nothing
   that marks or names a place: decorations are anchored to open water, the sky or the screen.
   Movers follow the rules above too: boats only where the whole sprite sits on open water (fits / routeFits /
   lane + sail), fliers over everything (blitAny), nothing parked under the answer panel (c.bottom).
   Each scene also lists the colours it puts on the map (cols(th)) for tools/check_themes.py:
   coast = water touching the coast, water = other water it recolours, fx = shapes drawn on water or sky
   (suns, lanterns, rain, aurora), spark = tiny lights.
   ===================================================================================================== */
const SINT = new Float32Array(256); for (let i = 0; i < 256; i++) SINT[i] = Math.sin(i / 256 * 6.2832);
const fsin = a => SINT[((a * 40.743665) | 0) & 255];   /* table sine (a in radians), plenty for ambience */
function blend(o, c, a) { const d = C.d; d[o] += (c[0] - d[o]) * a; d[o + 1] += (c[1] - d[o + 1]) * a; d[o + 2] += (c[2] - d[o + 2]) * a }
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/* first open-water spot at least `need` (chamfer units) from land, searched in rings around (fx, fy) (fractions of the view);
   `also(x, y)` may add a test of its own */
function openSpot(D, fx, fy, need, top, bottom, right, also) {
  const W = C.W, H = C.H, x0 = Math.round(fx * W), y0 = Math.round(fy * H), R = Math.max(W, H);
  for (let r = 0; r < R; r += 3) for (let a = 0; a < 16; a++) {
    const x = Math.round(x0 + Math.cos(a * .3927) * r), y = Math.round(y0 + Math.sin(a * .3927) * r);
    if (x < 6 || x >= W - 6 - (right || 0) || y < (top || 0) + 6 || y >= H - 6 - (bottom || 0)) continue;
    if (D[y * W + x] >= need && (!also || also(x, y))) return [x, y];
    if (!r) break;
  }
  return null;
}
/* ---- keeping decorations on the map while it is dragged ----
   Anything that belongs to the water or the land is anchored to the map (flat maps: map units; globes: lon/lat),
   never searched again in screen space each frame; only sky and weather (rain, snow, high birds) follow the screen. */
function unGeo(x, y) {   /* inverse of geo() on a globe: buffer pixel -> [lon, lat], or null off the globe */
  const v = C.view; if (!v || !v.R) return null;
  const X = (x - C.W / 2) / v.R, Y = -(y - C.H / 2 - (v.oy || 0)) / v.R, r2 = X * X + Y * Y; if (r2 >= 1) return null;
  const Z = Math.sqrt(1 - r2), ph = v.phi * RAD;
  return [(v.lam * RAD + Math.atan2(X, Z * Math.cos(ph) - Y * Math.sin(ph))) / RAD, Math.asin(Y * Math.cos(ph) + Z * Math.sin(ph)) / RAD];
}
/* a spot found once (find() searches the screen) and then kept on the map while valid(x, y) still holds on screen */
function spot(s, name, valid, find) {
  const ok2 = p => p && p[0] >= 0 && p[1] >= 0 && p[0] < C.W && p[1] < C.H && valid(p[0], p[1]);
  if (flatK()) { const kp = keepSpot(s, name, valid); if (kp) return kp }
  else { const c = s['sg_' + name], v = C.view; if (c && v && c.R === v.R) { let p = c.xy; if (c.ll) p = geo('', c.ll[0], c.ll[1]) ? [Math.round(GP[0]), Math.round(GP[1])] : null; if (ok2(p)) return p } }
  if (s['ms_' + name] === s.dv) return null;   /* nothing fits at this view: look again only when the map changes */
  const p = find(); s['ms_' + name] = p ? -1 : s.dv;
  if (p) { if (flatK()) pinSpot(s, name, p[0], p[1]); else s['sg_' + name] = { R: C.view && C.view.R, ll: unGeo(p[0], p[1]), xy: p } }
  return p;
}
/* the map-pixel offset of the screen on flat maps (whole pixels, as the map pans), so hashed sparkles stay put */
function mapOff() { const k = flatK(); if (!k) return null; const v = C.view; return [Math.round(v.cx * k - C.W / 2), Math.round(v.cy * k - C.H / 2)] }
const mkey = (i, o) => o ? ((i % C.W) + o[0]) * 7919 + ((i / C.W) | 0) + o[1] : i;
/* water pixels picked by a hash of their map position (sparkles, starlight, raindrop rings): [screen index, map key] lists */
function picks(s, name, test, frac, salt) {
  const c = s['pk_' + name]; if (c && c.dv === s.dv) return c;
  const o = mapOff(), I = [], Kk = [], n = C.W * C.H; for (let i = 0; i < n; i++) if (test(i)) { const kk = mkey(i, o); if (hash(kk, salt) < frac) { I.push(i); Kk.push(kk) } }
  return (s['pk_' + name] = { dv: s.dv, I: Int32Array.from(I), K: Int32Array.from(Kk) });
}
/* falling snow: flakes drift down over water and surrounding land (never over the places to name) */
function snowfall(s, T, n, alpha, key, mask) {
  const { W, H } = C, nk = key || 'sn';
  if (!s[nk] || s[nk + 'N'] !== n) { const r = rng(key ? 29 : 17); s[nk + 'N'] = n; const f = s[nk] = new Float32Array(n * 4); for (let k = 0; k < n * 4; k += 4) { f[k] = r() * W; f[k + 1] = r() * H; f[k + 2] = .6 + r() * .9; f[k + 3] = r() * 6.28 } }
  const f = s[nk], tt = still() ? 0 : T;
  for (let k = 0; k < f.length; k += 4) {
    const y = (f[k + 1] + tt * f[k + 2] / 60) % (H + 4) - 2, x = (f[k] + fsin(tt / 1300 + f[k + 3]) * 2.2 + tt / 900 + W * 4) % W, big = f[k + 2] > 1.3;
    if (mask) { const xi = x | 0, yi = y | 0; if (yi < 0 || yi >= H || !mask[yi * W + xi]) continue }
    pxA(x, y, SNOW, alpha * (big ? 1 : .7)); if (big) { pxA(x + 1, y, SNOW, alpha * .55); pxA(x, y + 1, SNOW, alpha * .55) }
  }
}
const SNOW = [248, 251, 255], WHITE = [255, 255, 255];
/* glints: a few white sparkles on open water, changing every ~300 ms */
function glints(s, D, T, frac, col) {
  const g = picks(s, 'gl', i => C.ids[i] === -1 && D[i] >= 15, .03, 23), k = still() ? 0 : T / 300 | 0;
  for (let j = 0; j < g.I.length; j++) if (hash(g.K[j], k) < frac) blend(g.I[j] * 4, col, .9);
}
const GULL = [SP(['x...x', '.x.x.'], { x: [246, 246, 246] }), SP(['.....', 'xx.xx'], { x: [246, 246, 246] })];
const GULL_GREY = [SP(['x...x', '.x.x.'], { x: [96, 104, 116] }), SP(['.....', 'xx.xx'], { x: [96, 104, 116] })];   /* on the pale subway-map water */
/* birds fly over everything (land included), so they never vanish mid-flight; they are tiny and keep moving */
function birds(T, sprites, n, seed, yLo, yHi) {
  for (let b = 0; b < n; b++) { const r = rng(b + seed), sp = .006 + r() * .004, x = C.W + 10 - ((T * sp + r() * C.W * 3) % (C.W + 30)), y = C.H * (yLo + r() * (yHi - yLo)) + fsin(T / 900 + b) * 2; blitAny(sprites[((T / (260 + b * 30)) | 0) & 1], x, y, 1) }
}

/* ---------- The World: Aurora (the auroral ovals around both magnetic poles, turning with the globe) ----------
   Seen from orbit an aurora is a ring of light around each magnetic pole, at about 67° magnetic latitude and
   100-300 km up. Where a ring crosses open sea it glows on the water; where it reaches the edge of the Earth its
   rays stand out against space, as in photos from the space station. Land is never touched. */
const AUR_LO = [70, 255, 150], AUR_MID = [40, 255, 226], AUR_HI = [190, 100, 255];
const OVALS = (() => {   /* unit vectors of points 23° from each geomagnetic pole (80.7° N 72.7° W, and its antipode) */
  const out = [];
  for (const [plat, plon] of [[80.7, -72.7], [-80.7, 107.3]]) {
    const pa = plat * RAD, po = plon * RAD, P = [Math.cos(pa) * Math.cos(po), Math.cos(pa) * Math.sin(po), Math.sin(pa)];
    const E = [-Math.sin(po), Math.cos(po), 0], N = [P[1] * E[2] - P[2] * E[1], P[2] * E[0] - P[0] * E[2], P[0] * E[1] - P[1] * E[0]], ang = 23 * RAD;
    for (let q = 0; q < 220; q++) { const b = q / 220 * 6.2832, ca = Math.cos(ang), sa = Math.sin(ang), cb = Math.cos(b), sb = Math.sin(b); out.push(P[0] * ca + (E[0] * cb + N[0] * sb) * sa, P[1] * ca + (E[1] * cb + N[1] * sb) * sa, P[2] * ca + (E[2] * cb + N[2] * sb) * sa) }
  }
  return Float32Array.from(out);
})();
function auroraOvals(T) {
  const v = C.view; if (!v || !v.R) return;
  const tt = still() ? 0 : T, lam = v.lam * RAD, ph = v.phi * RAD, sl = Math.sin(lam), cl = Math.cos(lam), sp = Math.sin(ph), cp = Math.cos(ph);
  const R = v.R, cx = C.W / 2, cy = C.H / 2 + (v.oy || 0), len = Math.max(4, R * .08);
  for (let q = 0, n = OVALS.length / 3; q < n; q++) {
    const X = OVALS[q * 3], Y = OVALS[q * 3 + 1], Z = OVALS[q * 3 + 2];
    const e = -X * sl + Y * cl, m = X * cl + Y * sl;           /* east and toward the viewer's meridian */
    const cz = sp * Z + cp * m, sx = cx + R * e, sy = cy - R * (cp * Z - sp * m);
    const k = .55 + .45 * fsin(q * .21 + tt / 1700) * fsin(q * .057 - tt / 2900);   /* the ring brightens and dims in slow waves */
    if (cz > .02) {   /* on the near side: a glow on open water along the ring */
      const a = k * .5 * Math.min(1, cz * 4);
      px(sx, sy, AUR_LO, a); px(sx + 1, sy, AUR_LO, a * .6); px(sx, sy + 1, AUR_MID, a * .5); px(sx - 1, sy, AUR_LO, a * .4);
    }
    if (cz > -.3 && cz < .3) {   /* at the edge of the Earth: rays standing out against space */
      const dx = sx - cx, dy = sy - cy, r0 = Math.hypot(dx, dy) || 1, ux = dx / r0, uy = dy / r0, w = k * (1 - Math.abs(cz) / .3), h = len * (.6 + .4 * w);
      for (let j = 0; j < h; j++) { const f = j / h, c = f < .45 ? AUR_LO : f < .75 ? AUR_MID : AUR_HI; pxS(cx + ux * (R + 2 + j), cy + uy * (R + 2 + j), c, w * (1 - f) * .85) }
    }
  }
}
A.aurora = { deco(c) {
  C = c; const s = state('aurora'), T = still() ? 4000 : c.t;
  starfield(s, T, { cols: [[210, 255, 236], [230, 240, 255], [180, 220, 255]], seed: 13, density: 95, mw: [60, 150, 130], mwk: .07 });
  shootingStar(T, 9000, 5, [220, 255, 240]);
  globeOcean(T, [26, 74, 92], [60, 96, 120]);   /* a faint moonlit sheen */
  auroraOvals(T);
}, cols: th => ({ fx: [mix(th.oc[1], AUR_LO, .5), mix(th.sp[0], AUR_LO, .85), mix(th.sp[0], AUR_MID, .47), mix(th.sp[0], AUR_HI, .21)] }) };   /* as blended: glow on water, rays over space */

/* ---------- The World: Desk Globe (wood panelling, a full brass meridian ring through the poles, a stand, graticule) ---------- */
const BRASS = [[120, 84, 30], [214, 170, 80], [250, 218, 130]], WOOD = [[54, 37, 27], [62, 43, 31], [46, 31, 23], [70, 49, 34]];
const GRAT = [.93, .95, .97];
A.desk = { deco(c) {
  C = c; const s = state('desk'), { d, ids, sh, W, H } = c, v = c.view; if (!v || !v.R) return;
  if (!s.wood) { s.wood = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const pl = (x / 16) | 0, e = x % 16 === 0, g = hash(pl, (y / (3 + (pl & 3))) | 0); s.wood[y * W + x] = e ? 2 : g < .12 ? 3 : g < .45 ? 1 : 0 } }
  for (let i = 0; i < W * H; i++) if (ids[i] === -2 && !(sh[i] > 0)) { const o = i * 4, w = WOOD[s.wood[i]]; d[o] = w[0]; d[o + 1] = w[1]; d[o + 2] = w[2] }
  const g = graticule(s, 'world');   /* printed lines, faint */
  for (let k = 0; k < g.length; k++) { const i = g[k]; if (ids[i] !== -1) continue; const o = i * 4; d[o] *= GRAT[0]; d[o + 1] *= GRAT[1]; d[o + 2] *= GRAT[2] }
  const cx = W / 2, cy = H / 2 + (v.oy || 0), rr = v.R * 1.09 + 3;
  if (rr < 2.2 * Math.max(W, H)) {
    const n = Math.ceil(rr * 7);
    for (let q = 0; q < n; q++) {
      const a = q / n * 6.2832; if (Math.abs(Math.cos(a)) < .03 && Math.sin(a) > 0) continue;   /* the gap at the bottom where the stand holds the ring */
      const ca = Math.cos(a), sa = Math.sin(a), tick = (q % Math.max(4, Math.round(n / 72))) === 0;
      for (let w = -1; w <= 1; w++) pxS(cx + ca * (rr + w), cy + sa * (rr + w), tick && w === 1 ? BRASS[0] : BRASS[w === 0 ? 2 : 1], 1);
    }
    for (const sgn of [-1, 1]) { const x = cx, y = cy + sgn * (rr + 2); for (let yy = -1; yy <= 1; yy++) for (let xx = -1; xx <= 1; xx++) pxS(x + xx, y + yy, xx || yy ? BRASS[1] : BRASS[2], 1) }   /* the pivots at the poles */
    const by = cy + rr + 4, foot = Math.min(H - 2, by + v.R * .22);   /* the stand */
    for (let y = by; y < foot; y++) for (let xx = -1; xx <= 1; xx++) pxS(cx + xx, y, BRASS[xx ? 1 : 2], 1);
    const bw = Math.round(v.R * .45); for (let x = -bw; x <= bw; x++) for (let y = 0; y < 3; y++) pxS(cx + x, foot + y, y ? BRASS[0] : BRASS[1], 1);
  }
}, cols: th => ({ water: [[th.oc[1][0] * GRAT[0], th.oc[1][1] * GRAT[1], th.oc[1][2] * GRAT[2]]] }) };

/* ---------- United States: Fourth of July (fireworks over open water and sky) ----------
   A burst is launched only where its whole sphere fits over open water or sky, clear of every coast and above
   the answer panel; with reduced motion three bursts stand still instead. */
const FW = [[255, 86, 86], [255, 196, 80], [120, 184, 255], [255, 146, 226], [150, 220, 255], [255, 255, 255]];
const FW_T1 = [255, 232, 180], FW_T2 = [255, 180, 90], FW_T3 = [255, 140, 60], FW_SP = [255, 255, 230];
function burst(x, y, c1, c2, n, R, f, T) {
  const e = 1 - (1 - f) ** 3, rad = R * e, fall = f * f * 5, fade = Math.min(1, (1 - f) * 1.5);
  for (let j = 0; j < n; j++) {
    const a = j / n * 6.2832, ca = Math.cos(a), sa = Math.sin(a), X = x + ca * rad, Y = y + sa * rad + fall;
    px(X, Y, j & 1 ? c1 : c2, fade); px(x + ca * rad * .75, y + sa * rad * .75 + fall * .8, c1, fade * .45);
    if (f > .55 && ((T / 180 + j) | 0) & 1) px(X, Y + 1, FW_SP, fade * .7);
  }
}
function fireworks(s, D, T, top, bottom, every, life, left, right) {
  const { W, H } = C, frozen = still(), k0 = Math.floor(T / every), lo = top + 6, hi = H - bottom - 20, xl = (left || 0) + 4, xr = W - (right || 0) - 4;   /* clear of the header, the panel, the zoom buttons and the home screen's arrows */
  if (hi - lo < 30 || xr - xl < 40) return;
  const fw = s.fw || (s.fw = new Map()); for (const kk of fw.keys()) if (!frozen && kk < k0 - Math.ceil(life / every)) fw.delete(kk);
  for (let k = frozen ? 0 : k0 - Math.ceil(life / every); k <= (frozen ? 2 : k0); k++) {
    const age = frozen ? .5 : (T - k * every) / life; if (age < 0 || age > 1) continue;
    const r = rng(k * 13 + 5), at = fw.get(k); let R = 7 + r() * 9, x = 0, y = 0, okp = false;
    /* launched once, then carried with the globe (lon/lat; a burst in the sky beside the globe stays where it is) */
    if (at && at.R === (C.view && C.view.R)) { if (at.ll ? geo('', at.ll[0], at.ll[1]) : at.xy) { [x, y] = at.ll ? [GP[0], GP[1]] : at.xy; R = at.r; okp = x - R > xl && x + R < xr && y + R + 5 < hi } }   /* a burst carried under the controls by a drag is not drawn */
    if (!okp && (frozen || !at)) {
      for (let tries = 0; tries < 24 && !okp; tries++) {
        x = xl + (xr - xl) * (.04 + r() * .92); y = lo + (hi - lo) * (.1 + r() * .75);
        const xi = x | 0, yi = y | 0, room = Math.min(R, D[yi * W + xi] / 3 - 3); okp = room >= 6 && xi - room > xl && xi + room < xr && yi - room > lo && yi + room + 5 < hi && C.ids[yi * W + xi] < 0; if (okp) R = room;   /* smaller bursts where the open water is narrower */
      }
      if (age > .3 && !frozen) okp = false;   /* a burst first seen mid-air (just after a zoom) is skipped rather than popping up */
      fw.set(k, okp ? { R: C.view && C.view.R, r: R, ll: C.ids[(y | 0) * W + (x | 0)] === -1 ? unGeo(x, y) : null, xy: [x, y] } : { R: -1 });
    }
    if (!okp) continue;
    const r2 = rng(k * 31 + 7), c1 = FW[(r2() * FW.length) | 0], c2 = FW[(r2() * FW.length) | 0], n = 14 + ((r2() * 8) | 0);
    if (age < .16) { const f = age / .16, yy = y + (1 - f) * 30; px(x, yy, FW_T1, 1); px(x, yy + 1, FW_T2, .6); px(x, yy + 2, FW_T3, .3); continue }
    burst(x, y, c1, c2, n, R, (age - .16) / .84, T);
  }
}
A.july = { deco(c) {
  C = c; const s = state('july'), T = still() ? 4000 : c.t, D = dist(s);
  starfield(s, T, { cols: [[255, 255, 255], [255, 232, 210], [210, 220, 255]], seed: 21, density: 120, mw: [90, 100, 160], mwk: .05 });
  if (c.view && c.view.R) { fireworks(s, D, T, c.top || 0, c.bottom || 0, 700, 2300, c.left || 0, c.right || 0); globeOcean(T, [34, 46, 92], null) }
}, cols: () => ({ spark: FW.concat([FW_T1, FW_T2, FW_T3, FW_SP]) }) };

/* ---------- United States: Park Poster (flat-tone coasts, a poster sun, pines in Canada) ----------
   No saguaros: at play zoom any cactus south of the border sat next to Arizona and Phoenix and hinted at them. */
const PPINE = SP(['..g..', '..g..', '.ggg.', '..g..', '.ggg.', 'ggggg', '..t..'], { g: [20, 56, 56], t: [90, 60, 40] });   /* a blue-black spruce green, apart from the named olive */
const PINES = [[-123, 50.5], [-118, 52], [-110, 54], [-100, 53], [-92, 50.5], [-84, 49.3], [-76, 47.5], [-70, 48.5], [-66, 47], [-128, 54], [-115, 57.5], [-105, 57], [-95, 55.5], [-80, 51.5], [-72, 51]];
const POSTER = [[80, 150, 150], [58, 124, 130]], PSUN = [244, 150, 56], PSUN2 = [236, 140, 70];
function sprA(sp, X, Y) { const p = sp.p; for (let k = 0; k < p.length; k += 3) pxA(X + p[k], Y + p[k + 1], sp.lut[p[k + 2]], 1) }
A.park = { deco(c) {
  C = c; const s = state('park'), T = still() ? 4000 : c.t, { d, ids, W, H } = c, n = W * H, D = dist(s), top = c.top || 0;
  for (let i = 0; i < n; i++) { if (ids[i] !== -1) continue; const p = PXD[D[i]]; if (p <= 1) { const o = i * 4; d[o] = POSTER[0][0]; d[o + 1] = POSTER[0][1]; d[o + 2] = POSTER[0][2] } else if (p <= 4) { const o = i * 4; d[o] = POSTER[1][0]; d[o + 1] = POSTER[1][1]; d[o + 2] = POSTER[1][2] } }
  const sr = Math.round(Math.min(W, H) * .06);   /* the poster sun, set in open water (the Pacific) or the sky, striped below its middle */
  s.sun = spot(s, 'sun', (x, y) => y >= top && y < H - (c.bottom || 0) && D[y * W + x] >= 3 * (sr + 2), () => openSpot(D, .14, .3, 3 * (sr + 6), top, c.bottom || 0, c.right || 0));   /* found once, then rides with the globe */
  if (s.sun) { const [sx, sy] = s.sun; for (let y = -sr - 3; y <= sr + 3; y++) for (let x = -sr - 3; x <= sr + 3; x++) { const r2 = x * x + y * y; if (r2 <= sr * sr) { if (!(y > sr * .2 && (y & 3) === 0)) px(sx + x, sy + y, PSUN, 1) } else if (r2 <= (sr + 3) * (sr + 3)) px(sx + x, sy + y, PSUN2, .35) } }
  if (c.view && c.view.R) {
    for (const [lo, la] of PINES) if (geo('usa', lo, la)) sprA(PPINE, GP[0] - 2, GP[1] - 6);
  }
  birds(T, BIRD, 3, 31, .08, .2);
}, cols: () => ({ coast: [POSTER[0]], water: [POSTER[1]], fx: [PSUN, PSUN2], ctx: [PPINE.lut[103], PPINE.lut[116]], fly: [BIRD[0].lut[120]] }) };   /* pines stand on Canada (surrounding land) */

/* ---------- New York State: Lake-Effect Snow ----------
   Cold wind from the west-northwest picks up moisture over Lakes Erie and Ontario and drops it in narrow bands
   east and southeast of them. Drawn on the two lakes only: shore ice, the parallel snow bands ("cloud streets")
   streaming west-northwest to east-southeast, and heavier snowfall; light snow elsewhere. */
const ICE = [234, 244, 252], ICE2 = [196, 220, 240], BAND = [250, 252, 255];
const BAND_A = 22.5 * RAD, BAND_C = Math.cos(BAND_A), BAND_S = Math.sin(BAND_A);
/* water of Lakes Erie and Ontario at this view: the two named lake polygons of the map (maps/ny.js `water`), filled
   on screen, so Lake Huron, Lake Simcoe, Oneida Lake and the Finger Lakes are never iced or snowed on */
const LAKES = ['Lake Erie', 'Lake Ontario'];
function greatLakes(s) {
  if (s.glk === s.dv) return s.lk;
  s.glk = s.dv; const { ids, W, H } = C, n = W * H, m = s.lk || (s.lk = new Uint8Array(n)); m.fill(0);
  const data = window.KM_DATA && KM_DATA.ny, v = C.view;
  if (data && data.water && v && v.s) {
    const xs = [];
    for (const w of data.water) if (LAKES.includes(w.name)) for (const poly of w.p) {
      const rings = poly.map(r => r.map(([lo, la]) => (geo('ny', lo, la), [GP[0], GP[1]])));   /* screen pixels (geo() writes them even off screen) */
      let y0 = H, y1 = 0; for (const r of rings) for (const p of r) { if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1] }
      for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(H - 1, Math.ceil(y1)); y++) {   /* even-odd scanline fill at pixel centres */
        const yc = y + .5; xs.length = 0;
        for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > yc) !== (b[1] > yc)) xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0])) }
        xs.sort((p, q) => p - q);
        for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.max(0, Math.ceil(xs[k] - .5)); x <= Math.min(W - 1, Math.floor(xs[k + 1] - .5)); x++) { const i = y * W + x; if (ids[i] === -1) m[i] = 1 }
      }
    }
  }
  const out = []; for (let i = 0; i < n; i++) if (m[i]) out.push(i); s.lkl = Int32Array.from(out);
  return m;
}
A.nysnow = { deco(c) {
  C = c; const s = state('nysnow'), T = still() ? 4000 : c.t, { ids, W, H } = c, n = W * H, D = dist(s), lk = greatLakes(s), L = s.lkl || [], tt = still() ? 0 : T, mo = mapOff() || [0, 0];
  for (let q = 0; q < L.length; q++) {
    const i = L[q], p = PXD[D[i]], o = i * 4;
    if (p === 1) blend(o, ICE, .4); else if (p === 2) blend(o, ICE2, .7); else if (p === 3) blend(o, ICE2, .25);
    const x = i % W + mo[0], y = ((i / W) | 0) + mo[1], u = -BAND_S * x + BAND_C * y, w = x * BAND_C + y * BAND_S, f = u / 7 - Math.floor(u / 7);   /* parallel bands fixed to the lakes, the snow in them drifting downwind */
    if (f < .38) { const a = (.38 - f) / .38 * (.5 + .5 * fsin(w * .12 - tt / 1400 + Math.floor(u / 7) * 1.7)); if (a > .08) blend(o, BAND, a * .32) }
  }
  if (c.feats && c.view && c.view.s) {   /* a little snow lying on the surrounding land, anchored to the map */
    const v = c.view, k = v.s * v.z, ox = Math.round(v.cx * k - W / 2), oy = Math.round(v.cy * k - H / 2), sig = ox + ',' + oy + ',' + k;
    if (s.cvs !== sig || s.cvv !== s.dv) { s.cvs = sig; s.cvv = s.dv; const out = []; for (let i = 0; i < n; i++) if (ids[i] >= 0 && hash((i % W) + ox, ((i / W) | 0) + oy) < .025 && isCtx(i)) out.push(i); s.cv = Int32Array.from(out) }
    for (let q = 0; q < s.cv.length; q++) blend(s.cv[q] * 4, SNOW, .4);
  }
  snowfall(s, T, Math.round(W * H / 220), .75);
  snowfall(s, T, Math.round(W * H / 45), .9, 'lsn', lk);   /* heavy snow over the lakes */
}, cols: th => ({ coast: [mix(th.oc[1], ICE, .4)], water: [mix(th.oc[1], ICE2, .7), mix(th.oc[1], BAND, .32)], ctx: [mix(th.ctx, SNOW, .4)], spark: [SNOW] }) };   /* spark: the falling flakes */

/* ---------- New York State: Great Lakes Summer (sailboats on Lakes Ontario and Erie, sparkling water) ---------- */
const SAIL = SP(['..w..', '..ww.', '.www.', '.wwww', '..k..', 'hhhhh', '.hhh.'], { w: [232, 222, 196], k: [80, 60, 50], h: [28, 44, 92] });   /* canvas sails and a navy hull: white matched the selection, red the named red */
const SAILS = [[-77.4, 43.62], [-78.9, 43.48], [-76.3, 43.75], [-77.95, 43.42], [-79.55, 42.55], [-79.2, 42.7]];
const WAKE2 = [230, 246, 255];
A.nysummer = { deco(c) {
  C = c; const s = state('nysummer'), T = still() ? 4000 : c.t, D = dist(s);
  glints(s, D, T, .09, WHITE);
  for (let k = 0; k < SAILS.length; k++) {
    if (!geo('ny', SAILS[k][0], SAILS[k][1])) continue;
    const a = T / (7000 + k * 900) + k, x = Math.round(GP[0] + Math.cos(a) * 4), y = Math.round(GP[1] + Math.sin(a * .7) * 1.5), fl = Math.cos(a) < 0;
    if (y + 3 > C.H - (c.bottom || 0) || !fits(SAIL, x - 3, y - 6) || !fits(SAIL, x - 1, y - 4)) continue;   /* whole boat on open water, with a margin */
    blit(SAIL, x - 2, y - 5, 1, fl); px(x + (fl ? 4 : -2), y + 1, WAKE2, .5);
  }
  birds(T, GULL, 2, 41, .15, .45);
}, cols: () => ({ boat: [SAIL.lut[119], SAIL.lut[107], SAIL.lut[104]], spark: [WHITE, WAKE2], fly: [GULL[0].lut[120]] }) };

/* ---------- New York City: skylines in other light (same silhouettes as the night harbor and the brownstones) ---------- */
function skyline(s, hist, pal, T) {
  if (!s.sky) s.sky = buildSkyline(C.W, C.H, hist);
  const sk = s.sky, { I, K, Hh, G } = sk, vis = skyVis(s), d = C.d, ids = C.ids, bOn = (T / 600 | 0) & 1, fl = (T / 140 | 0) & 3, W = C.W;
  if (pal.vedge && !sk.ve) {   /* edges that run up a tower's side (One WTC's chamfer): body colour, so snow sits only on tops */
    const at = new Map(); for (let k = 0; k < I.length; k++) if (K[k] === 7) at.set(I[k], k);
    sk.ve = new Uint8Array(I.length); for (const [i, k] of at) if (at.has(i - W) && at.has(i + W)) sk.ve[k] = 1;
  }
  for (let k = 0; k < I.length; k++) {
    const i = I[k]; if (ids[i] !== -1 || !vis[G[k]]) continue;
    const h = Hh[k], o = i * 4; let c0;
    switch (K[k]) {
      case 1: c0 = h < pal.lit ? pal.win : pal.dark; break;
      case 2: c0 = pal.top; break;
      case 3: c0 = bOn ? BEACON_ON : pal.body; break;
      case 4: c0 = fl === 3 ? pal.flame[0] : pal.flame[1]; break;
      case 5: c0 = h < 60 ? pal.statue[0] : pal.statue[1]; break;
      case 6: c0 = pal.cable; break;
      case 7: c0 = pal.vedge && sk.ve[k] ? pal.vedge : pal.edge; break;
      case 8: c0 = pal.stoop || pal.body; break;
      case 9: c0 = pal.post || pal.body; break;
      case 10: c0 = pal.crown; break;
      default: c0 = hist ? (h & 1 ? pal.body : pal.body2 || pal.body) : pal.body;
    }
    d[o] = c0[0]; d[o + 1] = c0[1]; d[o + 2] = c0[2];
  }
}
const DAY = { body: [156, 168, 186], edge: [120, 132, 152], win: [200, 228, 246], dark: [124, 136, 156], lit: 120, top: [214, 216, 224], flame: [[255, 196, 80], [255, 220, 120]], statue: [[100, 178, 158], [82, 152, 134]], cable: [70, 76, 90], crown: [238, 238, 240] };
const HDDAY = { body: [158, 90, 66], body2: [148, 84, 62], edge: [206, 178, 146], win: [182, 210, 228], dark: [92, 60, 48], lit: 170, top: [206, 178, 146], flame: [[96, 96, 100], [96, 96, 100]], statue: DAY.statue, cable: DAY.cable, crown: DAY.crown, stoop: [214, 190, 160], post: [40, 40, 46] };   /* limestone stoops: brown ones matched the districts */
const HENGE = { body: [72, 30, 54], edge: [146, 64, 84], win: [255, 196, 120], dark: [72, 30, 54], lit: 34, top: [255, 176, 96], flame: [[255, 150, 60], [255, 214, 120]], statue: [[92, 44, 66], [82, 38, 60]], cable: [255, 196, 140], crown: [255, 214, 160] };
const HDHENGE = { body: [96, 40, 46], body2: [88, 36, 42], edge: [232, 140, 90], win: [255, 196, 110], dark: [70, 28, 36], lit: 150, top: [232, 140, 90], flame: [[90, 40, 40], [90, 40, 40]], statue: HENGE.statue, cable: HENGE.cable, crown: HENGE.crown, stoop: [120, 52, 54], post: [40, 20, 26] };
const NSNOW = { body: [32, 36, 66], edge: [232, 238, 248], vedge: [44, 50, 86], win: [255, 212, 136], dark: [32, 36, 66], lit: 140, top: [160, 176, 210], flame: [[255, 140, 40], [255, 210, 90]], statue: [[92, 168, 148], [70, 140, 126]], cable: [255, 240, 200], crown: [236, 236, 222] };
const HDSNOW = { body: [82, 48, 42], body2: [76, 44, 38], edge: [236, 240, 248], win: [255, 206, 120], dark: [50, 32, 30], lit: 150, top: [236, 240, 248], flame: [[255, 176, 80], [255, 226, 140]], statue: NSNOW.statue, cable: NSNOW.cable, crown: NSNOW.crown, stoop: [220, 226, 238], post: [30, 26, 28] };
/* the colours of a skyline palette, for cols() (the towers stand on the water along the bottom edge) */
const skyCols = p => [p.body, p.body2, p.dark, p.vedge, p.stoop, p.post].filter(Boolean);   /* the silhouettes */
const skyLights = p => [p.edge, p.win, p.top, p.flame[0], p.flame[1], p.statue[0], p.statue[1], p.cable, p.crown, BEACON_ON];   /* 1-px roof lines, windows, lamps, the torch */
const FERRYC = ['w', 'y', 'o', 'd', 'k'].map(ch => FERRY.lut[ch.charCodeAt(0)]), STEAMC = [STEAMER.lut[107], STEAMER.lut[119]];
/* a warm sunset glow that rises from the bottom of the view (the skyline sits on that "horizon") */
const HGLOW = [255, 160, 96];
function hengeGlow(s, T, k) {
  const { ids, W, H } = C;
  if (!s.hg || s.hg.length !== H) { s.hg = new Float32Array(H); for (let y = 0; y < H; y++) { const f = y / H; s.hg[y] = f * f * k } }
  for (let y = 0; y < H; y++) { const a = s.hg[y]; if (a < .02) continue; for (let x = 0, i = y * W; x < W; x++, i++) if (ids[i] === -1) blend(i * 4, HGLOW, a) }
}
/* Manhattanhenge: the sun goes down in the west-northwest, straight down the cross streets. It is drawn on open
   water (and sky) only, never on land of any kind, at the most west-northwest spot of the view (upper left) where
   a disc fits, as large as the water there allows; always above the answer panel. Faint rays cross open water at
   the street grid's angle (29° from east-west). On the home screen the lower 40 % is kept free for the game card. */
const HSUN1 = [255, 100, 40], HSUN2 = [236, 84, 44], HSUN3 = [190, 52, 58], HRAY = [255, 200, 130];
const HRAY_DX = Math.cos(29 * RAD), HRAY_DY = Math.sin(29 * RAD);
function hengeSun(s, c, T) {
  const { W, H } = C, D = dist(s), top = c.top || 0, bot = c.home ? Math.round(H * .4) : c.bottom || 0, rMax = Math.max(6, Math.round(Math.min(W, H - top - bot) * .07)), rMin = Math.max(4, Math.round(rMax * .45));
  const fit = (x, y) => Math.min(rMax, Math.floor(D[y * W + x] / 3 / .95));   /* a whole disc on water (at most a pixel of rim lost to a shore) */
  const inside = (x, y, r) => y - r >= top + 2 && y + r <= H - bot - 3 && x + r < W - (c.right || 0) - 2 && (!c.left || x - r - 4 > c.left);   /* clear of the home screen's arrows */
  s.hs = spot(s, 'hsun', (x, y) => { const r = s.hr || 0; return r >= rMin && fit(x, y) >= r && inside(x, y, r) }, () => {   /* found once, then pinned to the map */
    let best = -1e9, p = null;
    for (let y = top + rMin + 2; y <= H - bot - rMin - 3; y += 2) for (let x = rMin + 2; x <= W * .5; x += 2) {
      const r = fit(x, y); if (r < rMin || !inside(x, y, r) || !ok(y * W + x)) continue;
      const sc = r / rMax * 6 - x / W * 10 - (y - top) / (H - top - bot) * 6;   /* west first, then north, then size */
      if (sc > best) { best = sc; p = [x, y]; s.hr = r }
    }
    return p;
  });
  if (!s.hs) return;
  const [cx, cy] = s.hs, r = s.hr, tt = still() ? 0 : T, om = openMask(s);
  for (let j = -2; j <= 2; j++) {   /* rays down the cross streets, on open water only */
    const ox = cx - HRAY_DY * j * 9, oy = cy + HRAY_DX * j * 9, a0 = .14 + .05 * fsin(tt / 2200 + j);
    for (let t = r + 2; t < W; t++) { const x = Math.round(ox + HRAY_DX * t), y = Math.round(oy + HRAY_DY * t); if (x >= W || y >= H - bot) break; if (x < 0 || y < 0) continue; const i = y * W + x; if (om[i] && C.ids[i] === -1) { blend(i * 4, HRAY, a0); if (y + 1 < H && om[i + W]) blend((i + W) * 4, HRAY, a0 * .6) } }
  }
  for (let y = -r - 4; y <= r + 4; y++) for (let x = -r - 4; x <= r + 4; x++) {
    const q = x * x + y * y; if (q > (r + 4) * (r + 4)) continue;
    const X = cx + x, Y = cy + y; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const i = Y * W + X; if (!ok(i)) continue;   /* water and sky only */
    if (q <= r * r) { const band = y > r * .35 && ((y + (tt / 900 | 0)) & 3) === 0; blend(i * 4, band ? HSUN3 : y < 0 ? HSUN1 : HSUN2, 1) } else blend(i * 4, HSUN2, .35);
  }
}
const henge = th => ({ water: [mix(th.oc[1], HGLOW, .5), mix(th.oc[1], HRAY, .19)], fx: [HSUN2, HSUN1, HSUN3] });
A.nycday = { deco(c) {
  C = c; const s = state('nycday'), T = still() ? 4000 : c.t, D = dist(s);
  glints(s, D, T, .08, WHITE);
  const f = (T % 36000) / 36000; let u = f < .08 ? 0 : f < .45 ? (f - .08) / .37 : f < .58 ? 1 : f < .95 ? 1 - (f - .58) / .37 : 0; u = u * u * (3 - 2 * u);
  if (!s.fr) { s.fr = []; for (let q = 0; q <= 10; q++) { const w = q / 10; s.fr.push([-74.0128 + (-74.0726 + 74.0128) * w, 40.7010 + (40.6437 - 40.7010) * w]) } }
  if (routeFits(s, 'ferry', 'nyc', FERRY, s.fr, -6, -4) && geo('nyc', -74.0128 + (-74.0726 + 74.0128) * u, 40.7010 + (40.6437 - 40.7010) * u)) blit(FERRY, GP[0] - 6, GP[1] - 4, 1, f > .5);
  skyline(s, false, DAY, T); birds(T, GULL, 3, 51, .12, .5);
}, cols: () => ({ sky: skyCols(DAY), boat: FERRYC, spark: skyLights(DAY).concat([WHITE, FERRY.lut[102]]), fly: [GULL[0].lut[120]] }) };
const hengeAll = (pal, th) => Object.assign(henge(th), { sky: skyCols(pal), spark: skyLights(pal).concat([[255, 230, 170]]) });
A.nychenge = { deco(c) {
  C = c; const s = state('nychenge'), T = still() ? 4000 : c.t, D = dist(s);
  hengeGlow(s, T, .5); glints(s, D, T, .05, [255, 230, 170]); skyline(s, false, HENGE, T); hengeSun(s, c, T);
}, cols: th => hengeAll(HENGE, th) };
const NSHORE = [[255, 206, 120], [255, 226, 160], [255, 240, 200]];
A.nycsnow = { deco(c) {
  C = c; const s = state('nycsnow'), T = still() ? 4000 : c.t, D = dist(s);
  shoreLights(s, D, T, .06, NSHORE, .6, !(c.view && c.view.z > 2));
  skyline(s, false, NSNOW, T); snowfall(s, T, Math.round(c.W * c.H / 80), .85);
}, cols: () => ({ sky: skyCols(NSNOW), spark: skyLights(NSNOW).concat(NSHORE, [SNOW]) }) };
const STEAM = [236, 236, 240];
A.hdday = { deco(c) {
  C = c; const s = state('hdday'), T = still() ? 4000 : c.t, D = dist(s), { H } = c;
  glints(s, D, T, .08, WHITE);
  const l = lane(s, 'steamer', STEAMER, H * .8, (c.top || 0) + 4, H);   /* the harbor steamer sails the longest open stretch it finds, above the answer panel */
  if (l) { const [x, y, back] = sail(l, STEAMER, T, 5, .2), bob = Math.round(fsin(T / 800) * .5); blit(STEAMER, x, y + bob, 1, back); for (let j = 0; j < 4; j++) { const age = ((T / 450) + j) % 4; px(back ? x + STEAMER.w - 4 + age * 2.2 : x + 3 - age * 2.2, y + bob - 1 - age * 1.6, STEAM, .55 - age * .12) } }
  skyline(s, true, HDDAY, T); birds(T, GULL, 2, 61, .12, .4);
}, cols: () => ({ sky: skyCols(HDDAY), boat: STEAMC, spark: skyLights(HDDAY).concat([WHITE, STEAM]), fly: [GULL[0].lut[120]] }) };
A.hdhenge = { deco(c) {
  C = c; const s = state('hdhenge'), T = still() ? 4000 : c.t, D = dist(s);
  hengeGlow(s, T, .5); glints(s, D, T, .05, [255, 230, 170]); skyline(s, true, HDHENGE, T); hengeSun(s, c, T);
}, cols: th => hengeAll(HDHENGE, th) };
A.hdsnow = { deco(c) {
  C = c; const s = state('hdsnow'), T = still() ? 4000 : c.t;
  skyline(s, true, HDSNOW, T);
  const { I, K, G } = s.sky, vis = skyVis(s), W = c.W;
  for (let k = 0; k < I.length; k++) if (K[k] === 4 && vis[G[k]]) { const i = I[k], x0 = i % W, y0 = i / W | 0; px(x0 - 1, y0, LAMP, .4); px(x0 + 1, y0, LAMP, .4); px(x0, y0 - 1, LAMP, .4) }
  snowfall(s, T, Math.round(c.W * c.H / 160), .85);
}, cols: () => ({ sky: skyCols(HDSNOW), spark: skyLights(HDSNOW).concat([LAMP, SNOW]) }) };
A.subday = { deco(c) { C = c; const s = state('subday'), T = still() ? 4000 : c.t, D = dist(s); glints(s, D, T, .08, WHITE); birds(T, GULL_GREY, 3, 71, .12, .5) }, cols: () => ({ spark: [WHITE], fly: [GULL_GREY[0].lut[120]] }) };
A.subhenge = { deco(c) { C = c; const s = state('subhenge'), T = still() ? 4000 : c.t, D = dist(s); hengeGlow(s, T, .45); glints(s, D, T, .05, [255, 244, 210]) }, cols: th => ({ water: [mix(th.oc[1], HGLOW, .45)], spark: [[255, 244, 210]] }) };
A.subsnow = { deco(c) { C = c; const s = state('subsnow'), T = still() ? 4000 : c.t; snowfall(s, T, Math.round(c.W * c.H / 80), .9) }, cols: () => ({ spark: [SNOW] }) };

/* ---------- Philippines: Parol Season (hanging star lanterns of the Christmas season over a night sea) ----------
   A parol: a five-pointed star in a ring (the common round "bilog" frame), two long tasselled tails, hung on a
   string from above; the lit ones change colour slowly, like the lanterns of San Fernando, Pampanga. */
const PAROL_C = [[255, 166, 24], [255, 96, 96], [110, 196, 255], [255, 140, 220], [140, 255, 170]];
const PAROL = (() => {   /* a five-pointed star 13 px across, its outline, a ring around it, two tails from the lower points */
  const R = 6.4, r = 2.6, pts = []; for (let q = 0; q < 10; q++) { const a = -Math.PI / 2 + q * Math.PI / 5, m = q & 1 ? r : R; pts.push([Math.cos(a) * m, Math.sin(a) * m]) }
  const inside = (x, y) => { let c = false; for (let i = 0, j = 9; i < 10; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c } return c };
  const fill = [], edge = [], ring = [];
  for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) {
    if (inside(x, y)) fill.push(x, y, Math.hypot(x, y) < 2 ? 1 : 0); else if (inside(x + 1, y) || inside(x - 1, y) || inside(x, y + 1) || inside(x, y - 1)) edge.push(x, y);
    else { const q = Math.hypot(x, y); if (q > 7.5 && q <= 8.5) ring.push(x, y) }
  }
  return { fill: Int8Array.from(fill), edge: Int8Array.from(edge), ring: Int8Array.from(ring), tails: [[-4, 7], [4, 7]] };
})();
const STRING2 = [214, 200, 170], STARLIT = [255, 244, 214], PAROL_MID = [255, 252, 230];
const PCOL = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];   /* this frame's lantern colour, its dark edge and its pale tassel tips (reused, no allocation) */
const PSTR = 22;   /* the string shows for this many pixels above the ring, fading out upward (it hangs from out of view) */
function parol(x, y, col, T, k) {
  x = Math.round(x); y = Math.round(y);
  const dk = PCOL[1], tip = PCOL[2]; for (let j = 0; j < 3; j++) { dk[j] = col[j] * .45; tip[j] = col[j] + (255 - col[j]) * .5 }
  for (let j = 0; j < PSTR; j++) px(x, y - 9 - j, STRING2, .5 * (1 - j / PSTR));   /* the string it hangs from */
  for (let a = 0; a < 26; a++) { const q = a / 26 * 6.2832; px(x + Math.cos(q) * 10, y + Math.sin(q) * 10, col, .14) }   /* soft glow */
  const Rg = PAROL.ring; for (let j = 0; j < Rg.length; j += 2) px(x + Rg[j], y + Rg[j + 1], dk, 1);
  const E = PAROL.edge; for (let j = 0; j < E.length; j += 2) px(x + E[j], y + E[j + 1], dk, 1);
  const F = PAROL.fill; for (let j = 0; j < F.length; j += 3) px(x + F[j], y + F[j + 1], F[j + 2] ? PAROL_MID : col, 1);
  for (const [tx, ty] of PAROL.tails) for (let j = 0; j < 10; j++) { const sw = Math.round(fsin(T / 500 + j * .7 + k) * (.4 + j * .09)); px(x + tx + sw, y + ty + j, j > 6 ? tip : col, .95 - j * .07); if (j > 6) { px(x + tx + sw - 1, y + ty + j, tip, .5); px(x + tx + sw + 1, y + ty + j, tip, .5) } }   /* tails with a fringed end */
}
const PAROL_AT = [[.8, .2], [.16, .32], [.72, .62], [.3, .74], [.5, .45]];
A.parol = { deco(c) {
  C = c; const s = state('parol'), T = still() ? 4000 : c.t, D = dist(s), { W, H } = c, top = c.top || 0;
  /* each lantern: found once in open water, clear of land up to the top (its string) and of the others; then it rides with the map */
  const sp = s.sp || (s.sp = []), gx = Math.max(10, Math.round(24 * (c.css || .5))); sp.length = 0;   /* strings at least 24 css px apart sideways */
  const apart = (x, y) => !sp.some(p => Math.hypot(p[0] - x, p[1] - y) < 34 || (Math.abs(p[0] - x) < gx && Math.abs(p[1] - y) < 34 + PSTR));
  const free = (x, y) => !(c.lbl && c.lbl(x - 11, y - 10 - PSTR, x + 11, y + 18));   /* lantern, tails and string clear of every label */
  const clear = (x, y) => { for (let yy = Math.max(top, y - 9 - PSTR); yy < y - 8; yy++) if (!ok(yy * W + x) || D[yy * W + x] < 3 * 4) return false; return apart(x, y) && free(x, y) };
  for (let k = 0; k < PAROL_AT.length && sp.length < 4; k++) {
    const p = spot(s, 'p' + k, (x, y) => y > top + 12 + PSTR && y < H - (c.bottom || 0) - 18 && x < W - (c.right || 0) - 8 && D[y * W + x] >= 3 * 9 && apart(x, y) && free(x, y), () => openSpot(D, PAROL_AT[k][0], PAROL_AT[k][1], 3 * 13, top + 10 + PSTR, (c.bottom || 0) + 12, c.right || 0, clear));
    if (p) sp.push([p[0], p[1], k]);   /* k: each lantern keeps its own colour cycle */
  }
  const st = picks(s, 'st', i => D[i] >= 12, .012, 31);   /* starlight on the water */
  for (let k = 0; k < st.I.length; k++) { const i = st.I[k]; if (C.ids[i] === -1) blend(i * 4, STARLIT, .25 + .3 * (.5 + .5 * fsin(T / 700 + st.K[k]))) }
  const col = PCOL[0];
  for (let k = 0; k < s.sp.length; k++) {
    const [x, y, id] = s.sp[k], ph = T / 1800 + id * 1.3, ci = (ph | 0) % PAROL_C.length, fr = (ph - (ph | 0)) * 1800, w = fr > 1500 ? (fr - 1500) / 300 : 0, a = PAROL_C[ci], b = PAROL_C[(ci + 1) % PAROL_C.length];
    for (let j = 0; j < 3; j++) col[j] = a[j] + (b[j] - a[j]) * w;   /* a 300 ms cross-fade to the next colour */
    parol(x, y + Math.round(fsin(T / 1400 + id * 2)), col, T, id);
  }
}, cols: () => ({ fx: PAROL_C, spark: [STRING2, STARLIT, PAROL_MID] }) };

/* ---------- Philippines: Habagat (the southwest monsoon: steady rain on the sea) ----------
   The habagat blows from the west and southwest, so the rain drifts east (to the right) as it falls. */
const RAIN = [150, 190, 196];
A.habagat = { deco(c) {
  C = c; const s = state('habagat'), T = still() ? 4000 : c.t, D = dist(s), { W, H } = c, n = Math.round(W * H / 130);
  if (!s.rn || s.rnN !== n) { const r = rng(5); s.rnN = n; s.rn = new Float32Array(n * 3); for (let k = 0; k < n * 3; k += 3) { s.rn[k] = r() * W; s.rn[k + 1] = r() * H; s.rn[k + 2] = .8 + r() * .6 } }
  const R = s.rn, tt = still() ? 0 : T;
  for (let k = 0; k < R.length; k += 3) { const y = (R[k + 1] + tt * R[k + 2] / 14) % (H + 6) - 3, x = ((R[k] + y * .35) % W + W) % W; pxA(x, y, RAIN, .28); pxA(x - .35, y - 1, RAIN, .18); pxA(x - .7, y - 2, RAIN, .08) }
  const op = picks(s, 'op', i => C.ids[i] === -1 && D[i] >= 9, .02, 77).I;   /* raindrop rings, on spots fixed to the sea */
  const slot = tt / 160 | 0;
  for (let j = 0; j < 10 && op.length; j++) for (let back = 0; back < 3; back++) { const sl = slot - back, i = op[(hash(j, sl) * op.length) | 0], x = i % W, y = i / W | 0, r = back + 1, a = .4 - back * .12; px(x - r, y, RAIN, a); px(x + r, y, RAIN, a); px(x, y - r, RAIN, a * .7); px(x, y + r, RAIN, a * .7) }
}, cols: th => ({ fx: [mix(th.oc[1], RAIN, .5)] }) };   /* streaks are drawn at most half opaque */

/* ---------- Metro Manila: Laguna Dawn (mist on the lake, the low sun's reflection, egrets, bamboo fish pens) ---------- */
const MIST2 = [240, 242, 244], EGRET = [SP(['x...x', '.x.x.', '..x..'], { x: [255, 255, 255] }), SP(['.....', 'xx.xx', '..x..'], { x: [255, 255, 255] })];
const DSUN = [255, 140, 64], PENC = [96, 104, 120];
A.mnldawn = { deco(c) {
  C = c; const s = state('mnldawn'), T = still() ? 4000 : c.t, D = dist(s), { ids, W, H } = c, tt = still() ? 0 : T;
  for (let y = 0; y < H; y++) {
    const base = .5 + .5 * fsin(y * .2 + tt / 3500); if (base < .35) continue;
    for (let x = 0, i = y * W; x < W; x++, i++) if (ids[i] === -1) { const a = (base - .35) * .45 * (.6 + .4 * fsin(x * .03 + y * .07 + tt / 5000)); if (a > .03) blend(i * 4, MIST2, a) }
  }
  /* the sunrise is out of view to the east; on open water its reflection lies as a few short bright streaks */
  s.sun = spot(s, 'sun', (x, y) => y > (c.top || 0) + 4 && y < H - (c.bottom || 0) - 6 && D[y * W + x] >= 3 * 8, () => openSpot(D, .8, .3, 3 * 10, c.top || 0, c.bottom || 0, c.right || 0));
  if (s.sun) { const [sx, sy] = s.sun; for (let j = 0; j < 4; j++) { const w = 7 - j * 2 + Math.round(fsin(tt / 900 + j * 1.7)), y = sy + j * 2 - 3; for (let x = -w; x <= w; x++) if (((x + j) & 3) !== 3) px(sx + x, y, DSUN, .65 - j * .08) } }
  for (let a = 0; a < 9; a++) for (let b = 0; b < 8; b++) {   /* the bamboo fish pens of Laguna de Bay, as on the sunset map */
    const h1 = hash(a, b + 40); if (h1 < .5) continue;
    const lo = 121.06 + a * .022 + (hash(a + 7, b) - .5) * .012, la = 14.52 - b * .02 + (hash(a, b + 7) - .5) * .009;
    if (!geo('mnl', lo, la)) continue; const pw = 5 + (h1 * 10 | 0) % 3, ph = 3 + ((h1 * 100 | 0) & 1), X = Math.round(GP[0]), Y = Math.round(GP[1]);
    if (X < 1 || Y < 1 || X + pw >= W || Y + ph >= H) continue;
    let wet = true; for (const [qx, qy] of [[0, 0], [pw, 0], [0, ph], [pw, ph]]) if (D[(Y + qy) * W + X + qx] < 4) { wet = false; break } if (!wet) continue;
    for (let q = 0; q <= pw; q += 2) px(X + q, Y + (q & 2 ? 1 : 0), PENC, .75);
  }
  birds(T, EGRET, 3, 81, .1, .4);
}, cols: th => ({ coast: [mix(th.oc[1], MIST2, .29)], fx: [mix(th.oc[1], DSUN, .65)] }) };

/* ---------- Metro Manila: Bay Lights (the crowded anchorage at night: ships riding at anchor, lit) ----------
   Dozens of ships wait at anchor in Manila Bay with their deck lights on. Each one is drawn lying flat: a long,
   fairly light hull is the widest part, a short deckhouse sits aft, a row of warm deck lights runs along the hull
   and the anchor lights shine at bow and stern; the reflection is a broken horizontal shimmer under the hull
   (no vertical stem, so nothing reads as a cross). The anchorage is scattered (Poisson-disc samples in lon/lat,
   so the ships keep their places on the map), with a few longer tankers and both headings; each ship is drawn only
   where it sits wholly on open water, none near any one city's shore. */
const SHIP_H1 = [96, 102, 134], SHIP_H2 = [60, 64, 88], SHIP_SUP = [112, 112, 136];
const STARL = [220, 226, 255], DECK = [255, 214, 140], ALITE = [255, 248, 230], REFL = [255, 190, 110];
const BAYSHORE = [[255, 190, 100], [255, 214, 140], [255, 236, 190], [255, 176, 90]];
const ANCHORAGE = (() => {   /* [lon, lat, length, heading] ships, at least .02° apart, inside the open bay (west of the city) */
  const r = rng(1571), out = [];
  for (let t = 0; t < 900 && out.length < 40; t++) {
    const lo = 120.6 + r() * .37, la = 14.43 + r() * .34;
    if (out.some(p => Math.hypot((p[0] - lo) * .97, p[1] - la) < .02)) continue;
    const big = r() < .25; out.push([lo, la, big ? 10 + (r() * 3 | 0) : 7 + (r() * 2 | 0), r() < .5 ? 1 : 0]);
  }
  return out;
})();
function ship(X, Y, len, fl, T, k) {   /* X, Y: the left end of the hull's top row */
  const at = q => X + (fl ? len - 1 - q : q);   /* q counted from the bow */
  for (let q = 0; q < len; q++) { px(X + q, Y, SHIP_H1, .95); if (q > 0 && q < len - 1) px(X + q, Y + 1, SHIP_H2, .95) }
  const sw = len > 9 ? 3 : 2; for (let q = len - 1 - sw; q < len - 1; q++) px(at(q), Y - 1, SHIP_SUP, .95);   /* the deckhouse, aft and low */
  for (let q = 2; q < len - sw - 1; q += 2) px(at(q), Y, DECK, .75);   /* deck lights along the hull */
  const on = hash(k, (T / 1300 | 0) + k) > .15; px(at(0), Y - 1, on ? ALITE : DECK, .9); px(at(len - 2), Y - 2, ALITE, .7);   /* anchor lights, bow and stern */
  const ph = still() ? 0 : (T / 420 | 0) + k;   /* the shimmer: short broken dashes on the water below, flickering */
  for (let q = 1; q < len - 1; q++) if (((q + ph) % 3) !== 0) px(X + q + ((ph >> 1) & 1), Y + 3, REFL, .22);
}
A.mnlnight = { deco(c) {
  C = c; const s = state('mnlnight'), T = still() ? 4000 : c.t, D = dist(s), { W, H } = c;
  const st = picks(s, 'st', i => C.ids[i] === -1 && D[i] >= 15, .01, 41);
  for (let k = 0; k < st.I.length; k++) blend(st.I[k] * 4, STARL, .2 + .25 * (.5 + .5 * fsin(T / 800 + st.K[k])));
  shoreLights(s, D, T, .14, BAYSHORE, .85, true);
  const v = c.view || {}, sig = [s.dv, c.bottom, c.right, v.z].join();
  if (s.shv !== sig) {   /* which ships show at this view: up to 18, wholly on open water, at least 12 px apart on screen */
    s.shv = sig; const out = [];
    for (let k = 0; k < ANCHORAGE.length && out.length < 18; k++) {
      const [lo, la, len, fl] = ANCHORAGE[k]; if (!geo('mnl', lo, la)) continue;
      const X = Math.round(GP[0]) - (len >> 1), Y = Math.round(GP[1]);
      if (Y + 5 > H - (c.bottom || 0) || X + len > W - (c.right || 0) || D[(Y + 1) * W + X + (len >> 1)] < 15) continue;
      let wet = true; for (let yy = Y - 3; yy <= Y + 4 && wet; yy++) for (let xx = X - 2; xx <= X + len + 1; xx++) if (!onWater(xx, yy)) { wet = false; break }
      if (!wet || out.some(p => Math.hypot(p[3] - X, p[4] - Y) < 12 + (len + p[1]) / 4)) continue;
      out.push([k, len, fl, X, Y]);
    }
    s.ships = out;
  }
  for (const [k, len, fl] of s.ships) { const [lo, la] = ANCHORAGE[k]; if (geo('mnl', lo, la)) ship(Math.round(GP[0]) - (len >> 1), Math.round(GP[1]), len, fl, T, k) }
}, cols: () => ({ fx: [SHIP_H1, SHIP_H2, SHIP_SUP], spark: [ALITE, DECK, REFL].concat(BAYSHORE), boat: [SHIP_H1, SHIP_SUP] }) };
})();
