/* Krisha Mapper - decoration framework (reference implementation for docs/background_framework.md).

   A scene is a declaration, not a draw routine. Everything a scene shows is one of seven kinds:
     field    per-pixel texture on a surface, a pure function of the map pixel (X, Y), the coast distance and time
     prop     a sprite standing at a map position (authored lon/lat, or searched once on the home mask)
     mover    a sprite travelling a map path (authored route, or a lane searched once on the home mask)
     scatter  many small sprites from a hash of map cells, with finer levels fading in as the map is zoomed
     flier    a sprite that flies over everything (never clipped, never tested)
     frame    a sprite fixed to the screen's safe box, shown at the home view only (it fades when the view leaves)
     sky      screen-space particles and tints (stars, snow, rain, glow)
   Placement never looks at the visible raster. It reads MASK TILES: the canonical raster of the map at the home
   scale (level 0) and at 2x, 4x (levels 1, 2), drawn on demand through KM_ENGINE.rasterWin and cached. So:
     - a view always shows the same picture, however it was reached (no pinning, no search per frame);
     - a pan moves every map-anchored pixel by exactly the pan (positions are round(m * k) - mox);
     - a sprite validated at scale k0 is drawn only for k >= 0.9 k0, where it still fits (it is anchored at its centre);
     - visibility changes with zoom through an alpha ramp, never a pop.
   The engine gives: ids (W x H), idp (padded by PAD), mox/moy (map pixel of screen 0,0), k, rv (raster version),
   home (the home view), safe insets (top/right/bottom), feats, t. */
(() => {
'use strict';
const A = window.KM_ART = window.KM_ART || {};
const S = window.KM_SCENE = { defs: {}, instant: false, items: [], guard: 0, stats: {} };
const BY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16 + 1 / 32);
const bay = (x, y) => BY[(y & 3) * 4 + (x & 3)];
const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const RMQ = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null, still = () => !!(RMQ && RMQ.matches);
let C = null, G = null;   /* frame context; state of the scene being drawn */

/* ---------- sprites ---------- */
function SP(rows, pal) {
  const p = [], lut = [];
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const ch = r[x]; if (ch !== '.') p.push(x, y, ch.charCodeAt(0)) } });
  for (const k in pal) lut[k.charCodeAt(0)] = pal[k];
  return { w: rows[0].length, h: rows.length, p: Int16Array.from(p), lut };
}
/* a sprite from a list of [x, y, colourIndex] with a palette array; coordinates may be negative: the box is found */
function SPL(list, pal) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let k = 0; k < list.length; k += 3) { x0 = Math.min(x0, list[k]); x1 = Math.max(x1, list[k]); y0 = Math.min(y0, list[k + 1]); y1 = Math.max(y1, list[k + 1]) }
  const p = new Int16Array(list.length), lut = []; for (let k = 0; k < list.length; k += 3) { p[k] = list[k] - x0; p[k + 1] = list[k + 1] - y0; p[k + 2] = list[k + 2] + 1 } pal.forEach((c, i) => { lut[i + 1] = c });
  return { w: x1 - x0 + 1, h: y1 - y0 + 1, p, lut, ox: -x0, oy: -y0 };
}

/* ---------- surfaces: the one place where "may this pixel be drawn on" is decided ---------- */
const isCtx = i => { const id = C.ids[i]; if (id < 0) return false; const f = C.feats[id]; return !!f && !f.req };
const SURF = { water: i => C.ids[i] === -1, ctx: isCtx, open: i => C.ids[i] === -1 || isCtx(i), any: () => true };
let surf = SURF.water;
function px(x, y, c, a) {
  if (x < 0 || y < 0 || x >= C.W || y >= C.H) return;
  const i = y * C.W + x; if (!surf(i)) { S.guard++; return }
  const d = C.d, o = i * 4;
  if (a === undefined || a >= 1) { d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2] }
  else if (a > 0) { d[o] += (c[0] - d[o]) * a; d[o + 1] += (c[1] - d[o + 1]) * a; d[o + 2] += (c[2] - d[o + 2]) * a }
}
function blit(sp, x0, y0, a, flip, lut) {
  const p = sp.p, L = lut || sp.lut, w1 = sp.w - 1;
  for (let k = 0; k < p.length; k += 3) { const c = L[p[k + 2]]; if (c) px(x0 + (flip ? w1 - p[k] : p[k]), y0 + p[k + 1], c, a) }
}

/* ---------- coast distance of the screen window, exact for any window position (it is taken from the padded raster) ----------
   chamfer 3-4 (px distance ~ D / 3), 0 on land, clamped at DMAX: fields must saturate by PAD - 1 px from the coast */
function dist() {
  const g = G.sh, { PW, PH, PAD, W, H, idp } = C, n = PW * PH;
  if (g.dv === C.rv && g.D && g.D.length === W * H) return g.D;
  const Dp = g.Dp && g.Dp.length === n ? g.Dp : (g.Dp = new Uint8Array(n)), D = g.D && g.D.length === W * H ? g.D : (g.D = new Uint8Array(W * H)), mx = 3 * (PAD - 1);
  for (let i = 0; i < n; i++) Dp[i] = idp[i] >= 0 ? 0 : 255;
  for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
    const i = y * PW + x; let v = Dp[i]; if (!v) continue;
    if (x > 0 && Dp[i - 1] + 3 < v) v = Dp[i - 1] + 3;
    if (y > 0) { if (Dp[i - PW] + 3 < v) v = Dp[i - PW] + 3; if (x > 0 && Dp[i - PW - 1] + 4 < v) v = Dp[i - PW - 1] + 4; if (x < PW - 1 && Dp[i - PW + 1] + 4 < v) v = Dp[i - PW + 1] + 4 }
    Dp[i] = v;
  }
  for (let y = PH - 1; y >= 0; y--) for (let x = PW - 1; x >= 0; x--) {
    const i = y * PW + x; let v = Dp[i]; if (!v) continue;
    if (x < PW - 1 && Dp[i + 1] + 3 < v) v = Dp[i + 1] + 3;
    if (y < PH - 1) { if (Dp[i + PW] + 3 < v) v = Dp[i + PW] + 3; if (x < PW - 1 && Dp[i + PW + 1] + 4 < v) v = Dp[i + PW + 1] + 4; if (x > 0 && Dp[i + PW - 1] + 4 < v) v = Dp[i + PW - 1] + 4 }
    Dp[i] = v;
  }
  for (let y = 0; y < H; y++) { const o = (y + PAD) * PW + PAD; for (let x = 0; x < W; x++) { const v = Dp[o + x]; D[y * W + x] = v > mx ? mx : v } }
  g.dv = C.rv; return D;
}

/* ---------- mask tiles: the canonical raster of the whole map at a level's scale, made on demand ----------
   tile (tx, ty) of level l covers level pixels [tx*T, tx*T+T) x [ty*T, ty*T+T). wet = no land coverage at all
   (alpha 0 before healing: thin islets count as land), wd = chamfer distance to the nearest non-wet pixel. */
const T = 128, TM = 32, TW = T + 2 * TM;
class Mask {
  constructor(L, k) { this.L = L; this.k = k; this.tiles = new Map(); this.last = null; this.made = 0 }
  tile(tx, ty) {
    const l = this.last; if (l && l.tx === tx && l.ty === ty) return l;
    const key = tx + ',' + ty; let t = this.tiles.get(key);
    if (!t) {
      const al = new Uint8Array(TW * TW), ids = Int16Array.from(KM_ENGINE.rasterWin(this.L, this.k, tx * T - TM, ty * T - TM, TW, TW, null, al)), wd = new Uint8Array(TW * TW), n = TW * TW;
      for (let i = 0; i < n; i++) wd[i] = al[i] === 0 ? 255 : 0;
      for (let y = 0; y < TW; y++) for (let x = 0; x < TW; x++) { const i = y * TW + x; let v = wd[i]; if (!v) continue; if (x > 0 && wd[i - 1] + 3 < v) v = wd[i - 1] + 3; if (y > 0) { if (wd[i - TW] + 3 < v) v = wd[i - TW] + 3; if (x > 0 && wd[i - TW - 1] + 4 < v) v = wd[i - TW - 1] + 4; if (x < TW - 1 && wd[i - TW + 1] + 4 < v) v = wd[i - TW + 1] + 4 } wd[i] = v }
      for (let y = TW - 1; y >= 0; y--) for (let x = TW - 1; x >= 0; x--) { const i = y * TW + x; let v = wd[i]; if (!v) continue; if (x < TW - 1 && wd[i + 1] + 3 < v) v = wd[i + 1] + 3; if (y < TW - 1) { if (wd[i + TW] + 3 < v) v = wd[i + TW] + 3; if (x < TW - 1 && wd[i + TW + 1] + 4 < v) v = wd[i + TW + 1] + 4; if (x > 0 && wd[i + TW - 1] + 4 < v) v = wd[i + TW - 1] + 4 } wd[i] = v }
      t = { tx, ty, ids, wd, items: {} }; this.tiles.set(key, t); this.made++; S.stats.tiles = (S.stats.tiles || 0) + 1;
      if (this.tiles.size > 96) this.tiles.delete(this.tiles.keys().next().value);   /* oldest out */
    }
    return (this.last = t);
  }
  has(tx, ty) { return this.tiles.has(tx + ',' + ty) }
  id(X, Y) { const tx = Math.floor(X / T), ty = Math.floor(Y / T), t = this.tile(tx, ty); return t.ids[(Y - ty * T + TM) * TW + X - tx * T + TM] }
  wd(X, Y) { const tx = Math.floor(X / T), ty = Math.floor(Y / T), t = this.tile(tx, ty), v = t.wd[(Y - ty * T + TM) * TW + X - tx * T + TM]; return v > 90 ? 90 : v }   /* exact up to 30 px */
  /* every pixel of the box, grown by m px, is pure water */
  boxWater(X0, Y0, w, h, m) { const need = 3 * m + 1; for (let y = Y0; y < Y0 + h; y++) for (let x = X0; x < X0 + w; x++) if (this.wd(x, y) < need) return false; return true }
  /* every pixel of the box is surrounding land (one: of a single region, so no border runs through it) */
  boxCtx(X0, Y0, w, h, one, feats) { const id0 = this.id(X0, Y0); for (let y = Y0; y < Y0 + h; y++) for (let x = X0; x < X0 + w; x++) { const id = this.id(x, y); if (id < 0 || (one && id !== id0)) return false; const f = feats[id]; if (!f || f.req) return false } return true }
}
const MASKS = new Map();
/* the mask of the current game at scale k (pixels per map unit). Levels are absolute: maskAt(2 ** l) is the same
   raster on every screen, so what is scattered from it does not depend on the window */
function maskAt(k) {
  const key = C.L.key + '|' + k; let m = MASKS.get(key);
  if (!m) { m = new Mask(C.L, k); MASKS.set(key, m); if (MASKS.size > 14) MASKS.delete(MASKS.keys().next().value) }
  return m;
}
/* the coarsest absolute level (from the home scale's level down by one, up to +6) at which test(mask, k) holds: the
   scale from which an authored sprite fits; null if never */
function fitLevel(test) { const l0 = Math.floor(Math.log2(G.kH)) - 1; for (let l = l0; l <= l0 + 7; l++) { const k = 2 ** l; if (test(maskAt(k), k)) return k } return null }

/* ---------- searches on the home mask (level 0, home scale), in level-0 pixels ---------- */
/* keep: boxes [x0, y0, x1, y1] (level-0 pixels) already taken by earlier placements; nothing is placed over them */
const hits = (keep, x0, y0, x1, y1) => !!keep && keep.some(b => x0 <= b[2] && x1 >= b[0] && y0 <= b[3] && y1 >= b[1]);
/* the open-water point nearest to `prefer` with at least `need` px of pure water all round, inside the region */
function findOpen(M, reg, prefer, need, keep) {
  const R = Math.max(reg.x1 - reg.x0, reg.y1 - reg.y0);
  for (let r = 0; r < R; r += 2) for (let a = 0, n = r ? Math.max(8, Math.round(r * 1.6)) : 1; a < n; a++) {
    const x = Math.round(prefer[0] + Math.cos(a / n * 6.2832) * r), y = Math.round(prefer[1] + Math.sin(a / n * 6.2832) * r);
    if (x < reg.x0 + need || x > reg.x1 - need || y < reg.y0 + need || y > reg.y1 - need) continue;
    if (M.wd(x, y) >= 3 * need && !hits(keep, x - need, y - need, x + need, y + need)) { if (keep) keep.push([x - need, y - need, x + need, y + need]); return [x, y] }
  }
  return null;
}
/* the longest horizontal run near row yPref where a w x h box fits on water with 2 px to spare */
function findLane(M, reg, yPref, w, h, minLen, keep) {
  let best = null, score = -1e9;
  for (let y = reg.y0 + 2; y <= reg.y1 - h - 2; y += 2) {
    let run = 0, start = 0;
    for (let x = reg.x0; x <= reg.x1; x++) {
      let ok = x < reg.x1 && !hits(keep, x, y - 2, x, y + h + 2); if (ok) for (let yy = y; yy < y + h; yy += 2) if (M.wd(x, yy) < 7) { ok = false; break } if (ok && M.wd(x, y + h - 1) < 7) ok = false;
      if (ok) { if (!run) start = x; run++ } else if (run) { const sc = run - Math.abs(y - yPref) * .6; if (run >= minLen && sc > score) { score = sc; best = { y, x0: start, x1: start + run } } run = 0 }
    }
  }
  if (best && keep) keep.push([best.x0, best.y - 2, best.x1, best.y + h + 2]);
  return best;
}

/* ---------- the frame ---------- */
const ST = {};
function state(key) {
  let s = ST[key]; if (!s) s = ST[key] = { sh: {}, fade: {} };
  return s;
}
const toX = mx => Math.round(mx * C.k) - C.mox, toY = my => Math.round(my * C.k) - C.moy;   /* map units -> screen pixel, rigid under a pan */
const zoomA = kmin => clamp((C.k / kmin - .9) / .1, 0, 1);                                  /* visibility ramp of something validated at kmin */
function note(id, kind, x, y, w, h, a) { if (S.record) S.items.push({ id, kind, x, y, w, h, a: Math.round(a * 100) / 100 }) }
/* time fade towards a target (only for things that are not a function of the view: frame props, tiles that just arrived) */
function fadeTo(id, target) {
  const f = G.fade, cur = f[id];
  if (cur === undefined || S.instant) return (f[id] = target);
  if (cur === target) return cur;
  const dt = Math.min(100, Math.max(0, C.t - (G.lastT || C.t))), step = dt / 160, v = cur < target ? Math.min(target, cur + step) : Math.max(target, cur - step);
  f[id] = v; if (v !== target) C.animate();
  return v;
}

function run(key, c) {
  const def = S.defs[key]; if (!def) return false;
  if (c.globe || !c.k || !c.home) return false;
  C = c; G = state(key); S.guard = 0; if (S.record) S.items = [];
  const T0 = still() ? 4000 : c.t, hv = c.home, kH = c.view.s * hv.z;
  G.lFloor = Math.ceil(Math.log2(16 / Math.max(c.L.b[2] - c.L.b[0], c.L.b[3] - c.L.b[1])));
  G.kH = kH; G.homeX = Math.round(hv.cx * kH - c.W / 2); G.homeY = Math.round(hv.cy * kH - c.H / 2);
  const atHome = Math.abs(c.k / kH - 1) < 1e-9 && c.mox === G.homeX && c.moy === G.homeY;
  /* the layout: everything searched is searched again only when this changes (window size, panels, game) */
  const sig = [c.L.key, c.W, c.H, kH, G.homeX, G.homeY, c.top, c.right, c.bottom].join(',');
  if (G.sig !== sig) {
    G.sig = sig; G.fade = {}; G.cells = {};
    const M = maskAt(kH), safe = { x0: G.homeX + 2, y0: G.homeY + (c.top || 0) + 2, x1: G.homeX + c.W - (c.right || 0) - 2, y1: G.homeY + c.H - (c.bottom || 0) - 2 };
    G.placed = def.place ? def.place({ M, safe, kH, W: c.W, H: c.H, feats: c.feats, L: c.L, findOpen, findLane, maskAt, fitLevel, keep: [], home: { x: G.homeX, y: G.homeY } }) : [];
  }
  /* 1. fields */
  surf = SURF.water;
  if (def.fields) def.fields(c, def.reach ? dist() : null, T0, G.sh);
  /* 2. scatter (ground), 3. props, 4. movers, 5. fliers, 6. frame props, 7. sky */
  if (def.scatter) for (const sc of def.scatter) scatter(sc, T0);
  for (const it of G.placed) {
    if (it.kind === 'frame') continue;
    const a = zoomA(it.kmin || kH) * (it.alpha === undefined ? 1 : it.alpha); if (a <= 0) continue;
    surf = SURF[it.surface || 'water'];
    let mx = it.m[0], my = it.m[1], flip = false;
    if (it.kind === 'mover') { const p = it.pos(T0); mx = p[0]; my = p[1]; flip = p[2] }
    const X = toX(mx) - (it.ax || 0), Y = toY(my) - (it.ay || 0) + (it.bob ? it.bob(T0) : 0), sp = typeof it.sprite === 'function' ? it.sprite(T0) : it.sprite;
    const e = it.ext || 0;   /* how far its extras (wake, smoke, a circling school) reach beyond the sprite: it leaves the screen only when all of that has */
    if (X + sp.w + e < 0 || Y + sp.h + e < 0 || X - e >= C.W || Y - e >= C.H) continue;
    blit(sp, X, Y, a, flip, it.lut); note(it.id, it.kind, X - e, Y - e, sp.w + 2 * e, sp.h + 2 * e, a);
    if (it.extra) it.extra(X, Y, a, T0, flip, px, blit);
  }
  for (const it of G.placed) {
    if (it.kind !== 'frame') continue;
    const a = fadeTo(it.id, atHome ? 1 : 0); if (a <= 0) continue;
    surf = SURF[it.surface || 'water']; const sp = typeof it.sprite === 'function' ? it.sprite(T0) : it.sprite;
    blit(sp, it.x, it.y, a, false, it.lut); note(it.id, 'frame', it.x, it.y, sp.w, sp.h, a);
    if (it.extra) it.extra(it.x, it.y, a, T0, false, px, blit);
  }
  surf = SURF.any; if (def.sky) def.sky(c, T0, px, blit);
  G.lastT = c.t; S.stats.guard = (S.stats.guard || 0) + S.guard;
  return true;
}

/* ---------- scatter: many small sprites from a hash of map cells ----------
   Levels are absolute scales (2 ** l pixels per map unit). A level's cells are `cell` pixels at that scale; a cell
   holds at most one item, kept only if its whole box (+ margin) is on the surface in that level's mask tile. Each
   item has its own scale from which it shows, k_i = 2 ** (l + u), u in [0, 1) from its hash: as the map is zoomed in,
   items of the next level come in one by one between the ones already there, which never move. Anchored at the box
   centre, an item that fits at 2 ** l fits at every closer zoom. Density on screen stays within 0.33..0.42 of
   p / cell^2 at every zoom. spec: { id, cell, surface, kinds: [{ sp | draw, w, h, cx, cy, m, one }], pick(h) -> kind or -1 } */
const LEVELS = 5, RAMP = .08, EMPTY = new Float64Array(0);
function scatter(sc, T0) {
  const lg = Math.log2(C.k), lTop = Math.floor(lg + 1e-9);
  let budget = S.instant ? 999 : 2;
  for (let l = lTop; l > lTop - LEVELS && l >= G.lFloor; l--) {
    const kl = 2 ** l, M = maskAt(kl), r = kl / C.k;   /* level pixels per screen pixel, <= 1 */
    const X0 = Math.floor(C.mox * r) - 16, Y0 = Math.floor(C.moy * r) - 16, X1 = Math.ceil((C.mox + C.W) * r) + 16, Y1 = Math.ceil((C.moy + C.H) * r) + 16;
    for (let ty = Math.floor(Y0 / T); ty <= Math.floor(Y1 / T); ty++) for (let tx = Math.floor(X0 / T); tx <= Math.floor(X1 / T); tx++) {
      if (!M.has(tx, ty) && budget-- <= 0) { C.animate(); continue }   /* at most two new tiles a frame; the rest come on the next frames and fade in */
      const list = scatterTile(sc, l, tx, ty), fa = fadeTo(sc.id + '|' + l + '|' + tx + ',' + ty, 1);
      surf = SURF[sc.surface || 'ctx'];
      for (let q = 0; q < list.length; q += 5) {
        const a = clamp((C.k / list[q + 4] - 1) / RAMP, 0, 1) * fa; if (a <= 0) continue;
        const it = sc.kinds[list[q + 2]], X = Math.round(list[q] / kl * C.k) - C.mox - it.cx, Y = Math.round(list[q + 1] / kl * C.k) - C.moy - it.cy;
        if (X + it.w < 0 || Y + it.h < 0 || X >= C.W || Y >= C.H) continue;
        if (it.draw) it.draw(X, Y, a, T0, list[q + 3], px, blit); else blit(it.sp, X, Y, a);
        note(sc.id, 'scatter', X, Y, it.w, it.h, a);
      }
    }
  }
}
/* the items of one tile of one level: [X, Y (level pixels, the centre), kind, hash, k_i] x n; cached on the tile */
function scatterTile(sc, l, tx, ty) {
  if (l < G.lFloor) return EMPTY;   /* below this level the whole map is a few pixels: nothing fits */
  const M = maskAt(2 ** l), t = M.tile(tx, ty); if (t.items[sc.id]) return t.items[sc.id];
  const out = [], cell = sc.cell, feats = C.feats, x0 = tx * T, y0 = ty * T, kl = 2 ** l;
  /* items of the two coarser levels around this tile: a finer item never lands on one of them */
  const coarse = []; for (let up = 1; up <= 2; up++) { const f = 1 << up, pl = scatterTile(sc, l - up, Math.floor(tx / f), Math.floor(ty / f)); for (let q = 0; q < pl.length; q += 5) coarse.push(pl[q] * f, pl[q + 1] * f, pl[q + 2]) }
  for (let gy = Math.floor(y0 / cell); gy * cell < y0 + T; gy++) for (let gx = Math.floor(x0 / cell); gx * cell < x0 + T; gx++) {
    const h = hash(gx * 3 + l * 7919, gy * 5 + l * 104729), ki = sc.pick(h); if (ki < 0) continue;
    const it = sc.kinds[ki], jit = Math.max(1, cell - Math.max(it.w, it.h) - 1);
    const X = gx * cell + ((hash(gx + 91 + l * 31, gy) * jit) | 0) + it.cx, Y = gy * cell + ((hash(gx, gy + 57 + l * 17) * jit) | 0) + it.cy;   /* the item's centre */
    if (X < x0 || Y < y0 || X >= x0 + T || Y >= y0 + T) continue;   /* an item belongs to the tile its centre is in */
    const bx = X - it.cx - it.m, by = Y - it.cy - it.m, bw = it.w + 2 * it.m, bh = it.h + 2 * it.m;
    if (sc.surface === 'water' ? !M.boxWater(bx, by, bw, bh, 0) : !M.boxCtx(bx, by, bw, bh, it.one, feats)) continue;
    if (sc.avoid && sc.avoid(X / kl, Y / kl, (Math.max(it.w, it.h) / 2 + it.m) / kl)) continue;
    let hit = false; for (let q = 0; q < coarse.length && !hit; q += 3) { const p = sc.kinds[coarse[q + 2]]; if (Math.abs(coarse[q] - X) < (p.w + it.w) / 2 + 1 && Math.abs(coarse[q + 1] - Y) < (p.h + it.h) / 2 + 1) hit = true } if (hit) continue;
    out.push(X, Y, ki, h, kl * 2 ** hash(gx + l * 13, gy * 7 + 5));
  }
  return (t.items[sc.id] = Float64Array.from(out));
}
/* single-pixel sparkles from the same kind of cell hash (no tiles: the caller tests the pixel it gets).
   fn(i, x, y, h, a): screen index and position, the cell's hash, the zoom alpha */
function speckle(cell, salt, fn) {
  const lTop = Math.floor(Math.log2(C.k) + 1e-9), W = C.W, H = C.H;
  for (let l = lTop; l > lTop - 4; l--) {
    const kl = 2 ** l, r = kl / C.k, gx0 = Math.floor(C.mox * r / cell), gx1 = Math.floor((C.mox + W) * r / cell), gy0 = Math.floor(C.moy * r / cell), gy1 = Math.floor((C.moy + H) * r / cell);
    for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) {
      const h = hash(gx * 3 + salt + l * 7919, gy * 5 + l * 104729), a = clamp((C.k / (kl * 2 ** hash(gx + salt, gy * 7 + l)) - 1) / RAMP, 0, 1); if (a <= 0) continue;
      const x = Math.round((gx * cell + ((hash(gx + 11 + salt, gy + l) * cell) | 0)) / kl * C.k) - C.mox, y = Math.round((gy * cell + ((hash(gx + salt, gy + 23 + l) * cell) | 0)) / kl * C.k) - C.moy;
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      fn(y * W + x, x, y, h, a);
    }
  }
}
/* "open water" of the screen window: water within ~6 px of water that is 5 px or more from land (harbours and rivers,
   not the thin gaps between neighbourhoods). Taken from the padded distance field, so it does not depend on the window */
function openMask() {
  const g = G.sh; dist(); if (g.ov === C.rv && g.om) return g.om;
  const { PW, PH, PAD, W, H } = C, n = PW * PH, E = g.E && g.E.length === n ? g.E : (g.E = new Uint8Array(n)), Dp = g.Dp, om = g.om && g.om.length === W * H ? g.om : (g.om = new Uint8Array(W * H));
  for (let i = 0; i < n; i++) E[i] = Dp[i] >= 15 ? 0 : 255;
  for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) { const i = y * PW + x; let v = E[i]; if (!v) continue; if (x > 0 && E[i - 1] + 3 < v) v = E[i - 1] + 3; if (y > 0 && E[i - PW] + 3 < v) v = E[i - PW] + 3; E[i] = v }
  for (let y = PH - 1; y >= 0; y--) for (let x = PW - 1; x >= 0; x--) { const i = y * PW + x; let v = E[i]; if (!v) continue; if (x < PW - 1 && E[i + 1] + 3 < v) v = E[i + 1] + 3; if (y < PH - 1 && E[i + PW] + 3 < v) v = E[i + PW] + 3; E[i] = v }
  for (let y = 0; y < H; y++) { const o = (y + PAD) * PW + PAD; for (let x = 0; x < W; x++) om[y * W + x] = E[o + x] <= 18 ? 1 : 0 }
  g.ov = C.rv; return om;
}

/* a scene is installed as KM_ART[key].deco, falling back to the old scene where the framework does not apply (globes) */
S.define = (key, def) => { S.defs[key] = def; const old = A[key]; A[key] = Object.assign({}, old, { deco(c) { if (!run(key, c) && old && old.deco) old.deco(c) } }) };
S._st = ST; S.util = { SP, SPL, hash, bay, clamp, BY, still, toX, toY, zoomA, dist, openMask, speckle, px, blit, ctx: () => C, setSurf: n => { surf = SURF[n] } };
})();
