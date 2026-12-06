/* Krisha Mapper - the decoration framework (docs/background_framework.md, section 4).

   A scene is a declaration, not a draw routine: KM_SCENE.define(key, def) installs it as KM_ART[key].deco, which
   the engine (app.js paint) calls once per painted frame. Everything a scene shows is one of seven kinds:
     field    per-pixel texture on a surface, a pure function of the map pixel (x + mox, y + moy), coast distance and time
     prop     a sprite standing at a map position (authored lon/lat, or searched once on the home mask)
     mover    a sprite travelling a map path (authored route, or a lane searched once on the home mask)
     scatter  many small sprites from a hash of map cells, finer levels fading in as the map is zoomed
     flier    a sprite that flies over everything (never clipped, never tested), on a map path or a screen path
     frame    a sprite fixed to the screen's safe box, shown at the home view only (it fades when the view leaves)
     sky      screen-space particles (at most 3 px, masked per pixel by one surface) and tints
     veil     translucent light laid over the map, playable land included, under a readability contract: alpha capped
              per surface (def.veil.land, .ctx), screen-blended, never on the selected place and faded around it
   Placement never looks at the visible raster. It reads MASK TILES: the canonical raster of the map at a scale,
   drawn on demand through KM_ENGINE.rasterWin and cached (at most 64 tiles in all, least recently used out). So:
     - a view always shows the same picture, however it was reached (no pinning, no search per frame);
     - a pan moves every map-anchored pixel by exactly the pan (positions are round(m * k) - mox);
     - a sprite validated at scale k0 is drawn only for k >= 0.9 k0, where it still fits (anchored inside its box);
     - visibility changes with zoom without a pop and without a steady half-transparent sprite: a zoom across an
       item's threshold fades it in or out in time (zfade); at rest it is whole or gone.
   Globes (section 4.5): the same kinds, anchored at lon/lat; validation samples the map's id texture (globeFit),
   searched items are searched once in the cap that faces the viewer at the home view (globeFindOpen), and
   alpha fades towards the limb.

   def = { reach, fields(c, D, T, cache), place(P) -> items, scatter: [specs], veil: { land, ctx, clear, draw(c, T, V, U) }, sky(c, T, U), cols(th) }
   The engine's context c: d, ids, sh, W, H, t, globe, view, feats, L, key, k, mox, moy, idp, PW, PH, PAD, rv, home
   (the home view of the current mode), playing, preview, sel (the selected place, -1 for none), animate(), top, right, left, bottom (panel as shown now,
   with the keyboard), dock (panel without the keyboard), css.
   Rules for a new scene: see the end of docs/background_framework.md. */
(() => {
'use strict';
const A = window.KM_ART = window.KM_ART || {};
const S = window.KM_SCENE = { defs: {}, instant: false, record: false, items: [], frames: [], guard: 0, stats: { guard: 0, tiles: 0, place: 0 } };
const RAD = Math.PI / 180;
const BY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16 + 1 / 32);
const bay = (x, y) => BY[(y & 3) * 4 + (x & 3)];
const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 };
const rng = seed => { let s = (seed * 2654435761 >>> 0) % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647 };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const smooth = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) };
const SINT = new Float32Array(256); for (let i = 0; i < 256; i++) SINT[i] = Math.sin(i / 256 * 6.2832);
const fsin = a => SINT[((a * 40.743665) | 0) & 255];   /* table sine (a in radians), plenty for ambience */
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const RMQ = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null, still = () => !!(RMQ && RMQ.matches);
let C = null, G = null, CUR = '';   /* frame context; state of the scene being drawn; what is being drawn (for the guard's report) */

/* ---------- sprites ---------- */
function SP(rows, pal) {
  const p = [], lut = [];
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const ch = r[x]; if (ch !== '.') p.push(x, y, ch.charCodeAt(0)) } });
  for (const k in pal) lut[k.charCodeAt(0)] = pal[k];
  return { w: rows[0].length, h: rows.length, p: Int16Array.from(p), lut };
}
/* a sprite from a list of [x, y, colourIndex] with a palette array; coordinates may be negative: the box is found
   (ox, oy: where the list's origin landed in the sprite) */
function SPL(list, pal) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let k = 0; k < list.length; k += 3) { x0 = Math.min(x0, list[k]); x1 = Math.max(x1, list[k]); y0 = Math.min(y0, list[k + 1]); y1 = Math.max(y1, list[k + 1]) }
  const p = new Int16Array(list.length), lut = []; for (let k = 0; k < list.length; k += 3) { p[k] = list[k] - x0; p[k + 1] = list[k + 1] - y0; p[k + 2] = list[k + 2] + 1 } pal.forEach((c, i) => { lut[i + 1] = c });
  return { w: x1 - x0 + 1, h: y1 - y0 + 1, p, lut, ox: -x0, oy: -y0 };
}

/* ---------- surfaces: the one place where "may this pixel be drawn on" is decided ---------- */
const isCtx = i => { const id = C.ids[i]; if (id < 0) return false; const f = C.feats[id]; return !!f && !f.req };
const isSpace = i => C.ids[i] === -2 && !(C.sh[i] > 0);
const SURF = {
  water: i => C.ids[i] === -1,                       /* water (flat maps and globes) */
  ctx: isCtx,                                        /* surrounding land: drawn for orientation, not part of the game */
  open: i => C.ids[i] === -1 || isCtx(i),            /* water and surrounding land */
  space: isSpace,                                    /* the plain space round a globe (not its atmosphere rim) */
  sea: i => C.ids[i] === -1 || isSpace(i),           /* globes: water or plain space */
  wide: i => C.ids[i] === -1 || isSpace(i) || isCtx(i),
  any: () => true };
let surf = SURF.water;
/* the guarded pixel: a sprite pixel off its surface is not drawn and counted (KM_SCENE.stats.guard). Whole-sprite
   validation (contract rule 3) means it never fires; the tests check that it stays 0 */
function px(x, y, c, a) {
  x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= C.W || y >= C.H) return;
  const i = y * C.W + x; if (!surf(i)) { S.guard++; const g = S.stats.by || (S.stats.by = {}); g[CUR] = (g[CUR] || 0) + 1; S.stats.last = [x, y, C.ids[i], C.k, C.mox, C.moy]; return }
  put(i * 4, c, a);
}
/* the masked pixel: for particles of at most 3 px, extras of 1 px (wakes, smoke) and tints, which may be masked per
   pixel by their declared surface (contract rule 6) */
function pxm(x, y, c, a) {
  x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= C.W || y >= C.H) return;
  const i = y * C.W + x; if (surf(i)) put(i * 4, c, a);
}
function put(o, c, a) {
  const d = C.d;
  if (a === undefined || a >= 1) { d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2] }
  else if (a > 0) { d[o] += (c[0] - d[o]) * a; d[o + 1] += (c[1] - d[o + 1]) * a; d[o + 2] += (c[2] - d[o + 2]) * a }
}
function blend(o, c, a) { const d = C.d; d[o] += (c[0] - d[o]) * a; d[o + 1] += (c[1] - d[o + 1]) * a; d[o + 2] += (c[2] - d[o + 2]) * a }
function blitWith(f, sp, x0, y0, a, flip, lut) {
  x0 = Math.round(x0); y0 = Math.round(y0);
  const p = sp.p, L = lut || sp.lut, w1 = sp.w - 1;
  for (let k = 0; k < p.length; k += 3) { const c = L[p[k + 2]]; if (c) f(x0 + (flip ? w1 - p[k] : p[k]), y0 + p[k + 1], c, a) }
}
const blit = (sp, x0, y0, a, flip, lut) => blitWith(px, sp, x0, y0, a, flip, lut);
const blitm = (sp, x0, y0, a, flip, lut) => blitWith(pxm, sp, x0, y0, a, flip, lut);
const setSurf = n => { surf = SURF[n] || SURF.any };
const withSurf = (n, fn) => { const s0 = surf; surf = SURF[n] || SURF.any; try { fn() } finally { surf = s0 } };

/* ---------- coast distance of the screen window, exact for any window position (taken from the padded raster) ----------
   chamfer 3-4 (px distance ~ D / 3), 0 on land, clamped at 3 * (PAD - HEAL_MAX - 1): a field must saturate by `reach` px */
function chamfer(a, W, H) {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; let v = a[i]; if (!v) continue;
    if (x > 0 && a[i - 1] + 3 < v) v = a[i - 1] + 3;
    if (y > 0) { if (a[i - W] + 3 < v) v = a[i - W] + 3; if (x > 0 && a[i - W - 1] + 4 < v) v = a[i - W - 1] + 4; if (x < W - 1 && a[i - W + 1] + 4 < v) v = a[i - W + 1] + 4 }
    a[i] = v;
  }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
    const i = y * W + x; let v = a[i]; if (!v) continue;
    if (x < W - 1 && a[i + 1] + 3 < v) v = a[i + 1] + 3;
    if (y < H - 1) { if (a[i + W] + 3 < v) v = a[i + W] + 3; if (x < W - 1 && a[i + W + 1] + 4 < v) v = a[i + W + 1] + 4; if (x > 0 && a[i + W - 1] + 4 < v) v = a[i + W - 1] + 4 }
    a[i] = v;
  }
}
let HEAL = 6;
/* The coast distance Dp of the padded window, clamped at mx = 3 (PAD - HEAL - 1) (nothing reads more: D, dAt clamp
   there, openMask thresholds at 15), and openMask's E, clamped at 21 (it reads <= 18). A clamped chamfer value depends
   only on the land within mx / 3 px. So on a pan at the same scale (an integer shift of the map, the raster rigid) the
   fields are shifted, and only bands are worked out again: the strips that came in, the B px next to them (a value
   there may now come from land in the new strip) and the B px along the opposite edges (a value there may have come
   from land that left the window), each on a rectangle B px larger, so every value is what the whole window would
   give from the same raster. One caveat: the raster's pad ring is not itself rigid under a pan (healing at the window's
   edge sees less), so a value kept from the previous window can differ there from a fresh one (it is the better one: it
   was worked out from the interior). Measured over 90-frame pans on the NYC maps: 0 differences in the open-water mask
   on the screen, and a few distance values at the screen's outermost px on one map. A zoom, a resize or a globe works
   out the whole window. (KM_SCENE.distCheck: compare with the whole window after every incremental step; counts in
   stats.distBad, dScr (on the screen), omScr; for the tests.) */
const E_CAP = 21;
function chamferRect(Dp, PW, x0, y0, x1, y1, init, tmp, mx, out0, out1) {
  /* the chamfer of the rectangle [x0, x1) x [y0, y1) of the padded window, written back only inside [out0, out1) (rows
     and columns of the same window): init(i) gives 0 (land) or 255 for padded index i */
  const w = x1 - x0, h = y1 - y0, a = tmp.length >= w * h ? tmp : new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[y * w + x] = init((y + y0) * PW + x + x0);
  chamfer(a, w, h);
  for (let y = Math.max(y0, out0[1]); y < Math.min(y1, out1[1]); y++) for (let x = Math.max(x0, out0[0]); x < Math.min(x1, out1[0]); x++) { const v = a[(y - y0) * w + x - x0]; Dp[y * PW + x] = v > mx ? mx : v }
  return a;
}
function chamfer4(a, W, H) {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; let v = a[i]; if (!v) continue; if (x > 0 && a[i - 1] + 3 < v) v = a[i - 1] + 3; if (y > 0 && a[i - W] + 3 < v) v = a[i - W] + 3; a[i] = v }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; let v = a[i]; if (!v) continue; if (x < W - 1 && a[i + 1] + 3 < v) v = a[i + 1] + 3; if (y < H - 1 && a[i + W] + 3 < v) v = a[i + W] + 3; a[i] = v }
}
function shiftBuf(a, PW, PH, dx, dy) {   /* new (x, y) = old (x + dx, y + dy) where both are inside; the rest is worked out by the caller */
  const len = PW - Math.abs(dx), xd = Math.max(0, -dx), xs = xd + dx;
  if (dy >= 0) for (let y = 0; y < PH - dy; y++) a.copyWithin(y * PW + xd, (y + dy) * PW + xs, (y + dy) * PW + xs + len);
  else for (let y = PH - 1; y >= -dy; y--) a.copyWithin(y * PW + xd, (y + dy) * PW + xs, (y + dy) * PW + xs + len);
}
/* the bands of an incremental step: rectangles [x0, y0, x1, y1] of the padded window to work out again */
function bands(PW, PH, dx, dy, B) {
  const out = [];
  if (dx > 0) out.push([PW - dx - B, 0, PW, PH], [0, 0, B, PH]); else if (dx < 0) out.push([0, 0, -dx + B, PH], [PW - B, 0, PW, PH]);
  if (dy > 0) out.push([0, PH - dy - B, PW, PH], [0, 0, PW, B]); else if (dy < 0) out.push([0, 0, PW, -dy + B], [0, PH - B, PW, PH]);
  return out.map(r => [Math.max(0, r[0]), Math.max(0, r[1]), Math.min(PW, r[2]), Math.min(PH, r[3])]);
}
function distFull(g, n, mx) {
  const { PW, PH, idp } = C, Dp = g.Dp;
  for (let i = 0; i < n; i++) Dp[i] = idp[i] >= 0 ? 0 : 255;
  chamfer(Dp, PW, PH); for (let i = 0; i < n; i++) if (Dp[i] > mx) Dp[i] = mx;
}
function dist() {
  const g = G.sh, { PW, PH, PAD, W, H, idp } = C, n = PW * PH;
  if (g.dv === C.rv && g.D && g.D.length === W * H) return g.D;
  const fresh = !(g.Dp && g.Dp.length === n);
  const Dp = fresh ? (g.Dp = new Uint8Array(n)) : g.Dp, D = g.D && g.D.length === W * H ? g.D : (g.D = new Uint8Array(W * H)), mx = 3 * Math.max(1, PAD - HEAL - 1);
  const dx = C.mox - g.dmx, dy = C.moy - g.dmy, B = Math.ceil(mx / 3) + 1;
  const inc = !fresh && !C.globe && C.k && g.dk === C.k && g.dPW === PW && g.dPH === PH && g.dmxv === mx && Math.abs(dx) + 2 * B < PW / 2 && Math.abs(dy) + 2 * B < PH / 2;
  g.eInc = null;
  if (inc && (dx || dy)) {
    shiftBuf(Dp, PW, PH, dx, dy);
    const init = i => idp[i] >= 0 ? 0 : 255, bs = bands(PW, PH, dx, dy, B); let tmp = g.dTmp || (g.dTmp = new Uint8Array(4096));
    for (const r of bs) { tmp = chamferRect(Dp, PW, Math.max(0, r[0] - B), Math.max(0, r[1] - B), Math.min(PW, r[2] + B), Math.min(PH, r[3] + B), init, tmp, mx, r, [r[2], r[3]]); g.dTmp = tmp }
    g.eInc = [dx, dy, bs, g.dv];   /* openMask works out the same bands, grown by its own reach, if its field is of the raster this one was shifted from */
    if (S.distCheck) { const keep = Dp.slice(); distFull(g, n, mx); let bad = 0; for (let i = 0; i < n; i++) if (keep[i] !== Dp[i]) { bad++; { const x = i % PW, y = i / PW | 0, e = Math.min(x, y, PW - 1 - x, PH - 1 - y); if (e >= PAD) S.stats.dScr = (S.stats.dScr || 0) + 1; else if (e >= PAD - 8) S.stats.dNear = (S.stats.dNear || 0) + 1 } } S.stats.distBad = (S.stats.distBad || 0) + bad; S.stats.dpBad = (S.stats.dpBad || 0) + bad; }
  } else distFull(g, n, mx);
  for (let y = 0; y < H; y++) D.set(Dp.subarray((y + PAD) * PW + PAD, (y + PAD) * PW + PAD + W), y * W);
  g.dv = C.rv; g.dk = C.k; g.dmx = C.mox; g.dmy = C.moy; g.dPW = PW; g.dPH = PH; g.dmxv = mx; return D;
}
/* "open water" of the screen window: water within ~6 px of water that is 5 px or more from land (harbours and rivers,
   not the thin gaps between neighbourhoods). From the padded distance field, so it does not depend on the window */
function openMask() {
  const g = G.sh; dist(); if (g.ov === C.rv && g.om) return g.om;
  const { PW, PH, PAD, W, H } = C, n = PW * PH, fresh = !(g.E && g.E.length === n), E = fresh ? (g.E = new Uint8Array(n)) : g.E, Dp = g.Dp, om = g.om && g.om.length === W * H ? g.om : (g.om = new Uint8Array(W * H));
  const ei = g.eInc, BE = 8, init = i => Dp[i] >= 15 ? 0 : 255;
  if (!fresh && ei && g.ov === ei[3] && g.eoW === PW && g.eoH === PH) {
    const [dx, dy, bs] = ei; shiftBuf(E, PW, PH, dx, dy);
    let tmp = g.eTmp || (g.eTmp = new Uint8Array(4096));
    for (const r0 of bs) {   /* where Dp changed, and BE px round it: E there may change */
      const r = [Math.max(0, r0[0] - BE), Math.max(0, r0[1] - BE), Math.min(PW, r0[2] + BE), Math.min(PH, r0[3] + BE)];
      const x0 = Math.max(0, r[0] - BE), y0 = Math.max(0, r[1] - BE), x1 = Math.min(PW, r[2] + BE), y1 = Math.min(PH, r[3] + BE), w = x1 - x0, h = y1 - y0;
      const a = tmp.length >= w * h ? tmp : (tmp = g.eTmp = new Uint8Array(w * h));
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[y * w + x] = init((y + y0) * PW + x + x0);
      chamfer4(a, w, h);
      for (let y = r[1]; y < r[3]; y++) for (let x = r[0]; x < r[2]; x++) { const v = a[(y - y0) * w + x - x0]; E[y * PW + x] = v > E_CAP ? E_CAP : v }
    }
    if (S.distCheck) { const keep = E.slice(); for (let i = 0; i < n; i++) E[i] = init(i); chamfer4(E, PW, PH); let bad = 0; for (let i = 0; i < n; i++) { if (E[i] > E_CAP) E[i] = E_CAP; if (keep[i] !== E[i]) { bad++; const x = i % PW, y = i / PW | 0, e = Math.min(x, y, PW - 1 - x, PH - 1 - y); if (e >= PAD && (keep[i] <= 18) !== (E[i] <= 18)) S.stats.omScr = (S.stats.omScr || 0) + 1; if (e < PAD && e >= PAD - 8 && (keep[i] <= 18) !== (E[i] <= 18)) S.stats.omNear = (S.stats.omNear || 0) + 1 } } S.stats.distBad = (S.stats.distBad || 0) + bad }
  } else { for (let i = 0; i < n; i++) E[i] = init(i); chamfer4(E, PW, PH); for (let i = 0; i < n; i++) if (E[i] > E_CAP) E[i] = E_CAP }
  for (let y = 0; y < H; y++) { const o = (y + PAD) * PW + PAD; for (let x = 0; x < W; x++) om[y * W + x] = E[o + x] <= 18 ? 1 : 0 }
  g.ov = C.rv; g.eoW = PW; g.eoH = PH; return om;
}

/* ---------- mask tiles: the canonical raster of the whole map at a scale, made on demand ----------
   tile (tx, ty) covers pixels [tx*T, tx*T+T) x [ty*T, ty*T+T) at the mask's scale, drawn with a TM px margin.
   wet = no land coverage at all (alpha 0 before healing: thin islets count as land), wd = chamfer distance to the
   nearest non-wet pixel. All tiles of all masks share one cache of at most TILE_CAP, least recently used out. */
const T = 128, TM = 32, TW = T + 2 * TM, TILE_CAP = 64, TILES = new Map();
class Mask {
  constructor(L, k) { this.L = L; this.k = k; this.key = L.key + '|' + k; this.last = null }
  tile(tx, ty) {
    const l = this.last; if (l && l.tx === tx && l.ty === ty && !l.gone) return l;
    const key = this.key + '|' + tx + ',' + ty; let t = TILES.get(key);
    if (t) { TILES.delete(key); TILES.set(key, t) }   /* most recently used last */
    else {
      const al = new Uint8Array(TW * TW), ids = Int16Array.from(KM_ENGINE.rasterWin(this.L, this.k, tx * T - TM, ty * T - TM, TW, TW, null, al)), wd = new Uint8Array(TW * TW);
      for (let i = 0; i < TW * TW; i++) wd[i] = al[i] === 0 ? 255 : 0;
      chamfer(wd, TW, TW);
      t = { tx, ty, ids, wd, al, items: {}, gone: false }; TILES.set(key, t); S.stats.tiles++; G.made = (G.made || 0) + 1;
      while (TILES.size > TILE_CAP) { const k0 = TILES.keys().next().value; TILES.get(k0).gone = true; TILES.delete(k0) }
    }
    return (this.last = t);
  }
  has(tx, ty) { return TILES.has(this.key + '|' + tx + ',' + ty) }
  id(X, Y) { const tx = Math.floor(X / T), ty = Math.floor(Y / T), t = this.tile(tx, ty); return t.ids[(Y - ty * T + TM) * TW + X - tx * T + TM] }
  wd(X, Y) { const tx = Math.floor(X / T), ty = Math.floor(Y / T), t = this.tile(tx, ty), v = t.wd[(Y - ty * T + TM) * TW + X - tx * T + TM]; return v > 90 ? 90 : v }   /* exact up to 30 px */
  /* every pixel of the box, grown by m px, is pure water */
  boxWater(X0, Y0, w, h, m) { const need = 3 * m + 1; for (let y = Y0; y < Y0 + h; y++) for (let x = X0; x < X0 + w; x++) if (this.wd(x, y) < need) return false; return true }
  /* fully covered (alpha 255 before healing): no coast, seam or lake too small to show at this scale runs through it */
  full(X, Y) { const tx = Math.floor(X / T), ty = Math.floor(Y / T), t = this.tile(tx, ty); return t.al[(Y - ty * T + TM) * TW + X - tx * T + TM] === 255 }
  /* every pixel of the box is surrounding land, fully covered (one: of a single region, so no border runs through it) */
  boxCtx(X0, Y0, w, h, one, feats) { const id0 = this.id(X0, Y0); for (let y = Y0; y < Y0 + h; y++) for (let x = X0; x < X0 + w; x++) { const id = this.id(x, y); if (id < 0 || (one && id !== id0) || !this.full(x, y)) return false; const f = feats[id]; if (!f || f.req) return false } return true }
  /* every pixel of the box is water or surrounding land */
  boxOpen(X0, Y0, w, h, feats) { for (let y = Y0; y < Y0 + h; y++) for (let x = X0; x < X0 + w; x++) { const id = this.id(x, y); if (id === -1) continue; const f = id >= 0 && feats[id]; if (!f || f.req) return false } return true }
}
const MASKS = new Map();
/* the mask of the current game at scale k (pixels per map unit). Absolute levels maskAt(2 ** l) are the same raster
   on every screen, so what is scattered from them does not depend on the window */
function maskAt(k) {
  const key = C.L.key + '|' + k; let m = MASKS.get(key);
  if (!m) { m = new Mask(C.L, k); MASKS.set(key, m); if (MASKS.size > 40) MASKS.delete(MASKS.keys().next().value) }
  return m;
}
/* the coarsest absolute level at which test(mask, k) holds: the scale from which an authored sprite fits; null if
   never (up to 2 ** 9 times the scale at which the whole map is 16 px). It depends on the map only, so with an id
   it is remembered for the session: a new layout (resize, browse to play) does not test again */
const FITS = new Map();
function fitLevel(test, id) {
  const key = id && C.L.key + '|' + id; if (key && FITS.has(key)) return FITS.get(key);
  let r = null; for (let l = G.lFloor; l <= G.lFloor + 12; l++) { const k = 2 ** l; if (test(maskAt(k), k)) { r = k; break } }
  if (key) FITS.set(key, r);
  /* between two levels the home scale itself is tried, so what fits at the home view shows there */
  if (r && G.kH < r && G.kH > r / 2) { const kk = key + '|' + G.kH; if (!FITS.has(kk)) FITS.set(kk, test(maskAt(G.kH), G.kH) ? G.kH : r); return FITS.get(kk) }
  return r;
}

/* ---------- searches on the home mask, in home-scale canonical pixels ---------- */
/* keep: boxes [x0, y0, x1, y1] already taken by earlier placements; nothing is placed over them */
const hits = (keep, x0, y0, x1, y1) => !!keep && keep.some(b => x0 <= b[2] && x1 >= b[0] && y0 <= b[3] && y1 >= b[1]);
/* the open-water point nearest to `prefer` with at least `need` px of pure water all round, inside the region;
   test(x, y): an extra condition of the caller's */
function findOpen(M, reg, prefer, need, keep, test) {
  const R = Math.max(reg.x1 - reg.x0, reg.y1 - reg.y0);
  for (let r = 0; r < R; r += 2) for (let a = 0, n = r ? Math.max(8, Math.round(r * 1.6)) : 1; a < n; a++) {
    const x = Math.round(prefer[0] + Math.cos(a / n * 6.2832) * r), y = Math.round(prefer[1] + Math.sin(a / n * 6.2832) * r);
    if (x < reg.x0 + need || x > reg.x1 - need || y < reg.y0 + need || y > reg.y1 - need) continue;
    if (M.wd(x, y) >= 3 * need && !hits(keep, x - need, y - need, x + need, y + need) && (!test || test(x, y))) { if (keep) keep.push([x - need, y - need, x + need, y + need]); return [x, y] }
  }
  return null;
}
/* the point nearest to `prefer` where every pixel of the sprite (anchored at ax, ay; its shape scaled by 1.12 about
   the anchor, so it still fits at 0.9 of the home scale) has m px of pure water round it: a sun with its stars fits
   between islands where a disc of its whole size would not */
function findSprite(M, reg, prefer, sp, ax, ay, m, keep, core) {
  const R = Math.max(reg.x1 - reg.x0, reg.y1 - reg.y0), need = 3 * (m || 1) + 1, pts = [];
  for (let k = 0; k < sp.p.length; k += 3) pts.push(Math.round((sp.p[k] - ax) * 1.12), Math.round((sp.p[k + 1] - ay) * 1.12));
  const x0 = Math.min(...pts.filter((v, i) => !(i & 1))), x1 = Math.max(...pts.filter((v, i) => !(i & 1))), y0 = Math.min(...pts.filter((v, i) => i & 1)), y1 = Math.max(...pts.filter((v, i) => i & 1));
  for (let r = 0; r < R; r += 2) for (let a = 0, n = r ? Math.max(8, Math.round(r * 1.6)) : 1; a < n; a++) {
    const x = Math.round(prefer[0] + Math.cos(a / n * 6.2832) * r), y = Math.round(prefer[1] + Math.sin(a / n * 6.2832) * r);
    if (x + x0 < reg.x0 || x + x1 > reg.x1 || y + y0 < reg.y0 || y + y1 > reg.y1 || (core && M.wd(x, y) < 3 * core) || hits(keep, x + x0, y + y0, x + x1, y + y1)) continue;
    let ok = true; for (let k = 0; k < pts.length && ok; k += 2) if (M.wd(x + pts[k], y + pts[k + 1]) < need) ok = false;
    if (ok) { if (keep) keep.push([x + x0, y + y0, x + x1, y + y1]); return [x, y] }
  }
  return null;
}
/* the longest horizontal run near row yPref where a w x h box fits on water with 2 px to spare (ext: what trails
   the sprite, a wake or smoke, is kept on water too: the run is shortened by it at both ends) */
function findLane(M, reg, yPref, w, h, minLen, keep, ext) {
  let best = null, score = -1e9; const e = ext || 0;
  for (let y = reg.y0 + 2; y <= reg.y1 - h - 2; y += 2) {
    let run = 0, start = 0;
    for (let x = reg.x0; x <= reg.x1; x++) {
      let ok = x < reg.x1 && !hits(keep, x, y - 2, x, y + h + 2); if (ok) for (let yy = y; yy < y + h; yy += 2) if (M.wd(x, yy) < 7) { ok = false; break } if (ok && M.wd(x, y + h - 1) < 7) ok = false;
      if (ok) { if (!run) start = x; run++ } else if (run) { const sc = run - Math.abs(y - yPref) * .6; if (run - 2 * e >= minLen && sc > score) { score = sc; best = { y, x0: start + e, x1: start + run - e } } run = 0 }
    }
  }
  if (best && keep) keep.push([best.x0 - e, best.y - 2, best.x1 + e, best.y + h + 2]);
  return best;
}
/* a mover that sails a lane end to end and back (speed in home-scale px per second); its pos is in map units */
function laneMover(id, sp, ln, kH, speed, phase, extra) {
  const len = Math.max(1, ln.x1 - ln.x0 - sp.w) / kH, per = len * kH * 2 / speed;
  return Object.assign({ id, kind: 'mover', sprite: sp, kmin: kH, pos(T) { const f = ((T / 1000 + (phase || 0) * per) % per) / per, back = f > .5; return [ln.x0 / kH + (back ? 2 - f * 2 : f * 2) * len, ln.y / kH, back] } }, extra || {});
}

/* ---------- the frame ---------- */
const ST = {};
function state(key) { return ST[key] || (ST[key] = { sh: {}, fade: {}, late: {}, lists: {}, zf: new Map(), dt: 0 }) }
const toX = mx => Math.round(mx * C.k) - C.mox, toY = my => Math.round(my * C.k) - C.moy;   /* map units -> screen pixel, rigid under a pan */
/* Zoom thresholds never leave a sprite half-transparent at rest (in pixel art a see-through tree reads as a rendering
   error). Whether a thing shows is a function of the scale alone (on: the scale is past its threshold); when a zoom
   carries the scale across the threshold, the thing fades in or out over ZF_MS of time. So at rest it is whole or
   gone, and a view shows the same picture however it was reached. was: whether it showed at the previous frame's
   scale (G.pk). G.zf holds only the things mid-fade. */
const ZF_MS = 160;
function zfade(key, on, was) {
  const f = G.zf; let v = f.size ? f.get(key) : undefined; const tgt = on ? 1 : 0;
  if (v === undefined) { if (on === was || S.instant || still()) return tgt; v = 1 - tgt }
  const step = G.dt / ZF_MS; v = v < tgt ? Math.min(tgt, v + step) : Math.max(tgt, v - step);
  if (v === tgt || S.instant || still()) { f.delete(key); return tgt }
  if (f.size > 4000) f.clear(); f.set(key, v); C.animate(); return v;
}
/* something validated at kmin (shown from 0.95 kmin: it fits from 0.9) and gone by kmax (from 0.875 kmax) */
const zoomOn = (k, kmin, kmax) => k >= .95 * kmin && (!kmax || k < .875 * kmax);
const zoomA = (kmin, kmax, id) => { const on = zoomOn(C.k, kmin, kmax), was = G.pk === undefined ? on : zoomOn(G.pk, kmin, kmax); return on === was && !G.zf.size ? (on ? 1 : 0) : zfade('z|' + (id || kmin + ',' + kmax), on, was) };
function note(id, kind, x, y, w, h, a, e, f) { if (S.record) S.items.push({ id, kind, x, y, w, h, a: Math.round(a * 100) / 100, e: e || 0, f: f ? 1 : 0 }) }   /* e: the reach of its extras (glow, wake) included in the box; f: drawn mirrored (tools/vt sprites.path: a sprite turns only where it turns round) */
/* time fade towards a target (only for things that are not a function of the view: frame props, tiles that arrived
   late, items after a re-placement). from: where a fade that has no state yet starts */
function fadeTo(id, target, from) {
  const f = G.fade; let cur = f[id];
  if (S.instant || still()) return (f[id] = target);
  if (cur === undefined) cur = from === undefined ? target : from;
  if (cur === target) return (f[id] = cur);
  const dt = Math.min(100, Math.max(0, C.t - (G.lastT === undefined ? C.t : G.lastT))), step = dt / 160, v = cur < target ? Math.min(target, cur + step) : Math.max(target, cur - step);
  f[id] = v; if (v !== target) C.animate();
  return v;
}

/* ---------- veil: light over the map, playable land included (docs/background_framework.md, section 10) ----------
   The only kind that may touch a place to be named. The contract, enforced here and checked by tools/check_themes.py
   (rule "scene glow over playable land", from cols(th).veil):
     - on water the light is blended as the scene asks (alpha up to 1): water is not a place to name; but water
       touching land is capped at def.veil.coast (default half the land cap) and screen-blended, so a bright line
       never runs into a coastline;
     - on playable land alpha is capped at def.veil.land (at most .25), on surrounding land at def.veil.ctx; there
       the light is SCREEN-blended (it only brightens), so every fill keeps its hue order and its borders;
     - a thin line may be brighter on land: V(i, col, a, true) is capped at def.veil.line (at most .4) instead, for
       pixels of a 1-px line lit on every other pixel at most (a checkerboard on the scene's own grid), so the
       line's mean over an area stays within the land cap and a fill still reads as its colour between the dots;
     - never on the selected place (its fill and outline are left exactly as the engine drew them), and faded to 0
       within def.veil.clear px of it, so the selection keeps a dark margin;
     - never on space or the atmosphere rim (light in space is a sky or field matter);
     - labels and markers are drawn by the engine afterwards, on top: they stay crisp.
   draw(c, T, V, U) calls V(i, col, a, line) for buffer pixel i. Like a field, it must be a function of the map position
   (and time), never of the screen position alone. */
let VL = null;
function veilPrep(vd) {
  const { ids, W, H } = C, sel = C.sel === undefined ? -1 : C.sel, clr = Math.max(0, vd.clear || 0);
  VL = { land: Math.min(.25, vd.land || 0), coast: Math.min(.25, vd.coast === undefined ? (vd.land || 0) / 2 : vd.coast), ctx: Math.min(.4, vd.ctx === undefined ? vd.land || 0 : vd.ctx), line: Math.min(.4, vd.line || 0), sel, clr, D: null, n: 0 };
  if (sel < 0 || !clr) return;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) if (ids[i] === sel) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  if (x1 < 0) return;
  const m = Math.ceil(clr) + 1; x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(W - 1, x1 + m); y1 = Math.min(H - 1, y1 + m);
  const w = x1 - x0 + 1, h = y1 - y0 + 1, g = G.sh, D = g.vD && g.vD.length >= w * h ? g.vD : (g.vD = new Uint8Array(w * h));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) D[y * w + x] = ids[(y + y0) * W + x + x0] === sel ? 0 : 255;
  chamfer(D, w, h); VL.D = D; VL.x0 = x0; VL.y0 = y0; VL.w = w; VL.h = h;
}
function veilPx(i, col, a, line) {
  if (!(a > 0)) return;
  let id = C.ids[i]; if (id === -2) return;
  const v = VL; if (id === v.sel && id >= 0) return;
  if (v.D) { const x = i % C.W - v.x0, y = (i / C.W | 0) - v.y0; if (x >= 0 && y >= 0 && x < v.w && y < v.h) { a *= smooth(v.D[y * v.w + x] / 3, 1, v.clr); if (!(a > 0)) return } }
  const d = C.d, o = i * 4;
  if (id === -1) {
    const W = C.W, ids = C.ids; if (a > v.coast && ((i % W > 0 && ids[i - 1] >= 0) || (i % W < W - 1 && ids[i + 1] >= 0) || (i >= W && ids[i - W] >= 0) || (i + W < ids.length && ids[i + W] >= 0))) { a = v.coast; id = -3 }   /* water touching land: a dim gap (capped at def.veil.coast, screen-blended), so the coastline stays */
    if (id === -3) { /* falls through to the screen blend below */ } else if (a >= 1) { d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2] } else { d[o] += (col[0] - d[o]) * a; d[o + 1] += (col[1] - d[o + 1]) * a; d[o + 2] += (col[2] - d[o + 2]) * a } return }
  const f = id >= 0 ? C.feats[id] : null, cap = id < 0 ? v.coast : line ? Math.max(v.line, f && f.req ? v.land : v.ctx) : f && f.req ? v.land : v.ctx; if (a > cap) a = cap;
  if (f && f.req) v.n++;
  d[o] += (255 - d[o]) * col[0] / 255 * a; d[o + 1] += (255 - d[o + 1]) * col[1] / 255 * a; d[o + 2] += (255 - d[o + 2]) * col[2] / 255 * a;   /* screen blend */
}
/* the screen blend a veil applies to a fill (the same formula as veilPx; tools/check_themes.py mirrors it) */
const veilMix = (c, col, a) => [c[0] + (255 - c[0]) * col[0] / 255 * a, c[1] + (255 - c[1]) * col[1] / 255 * a, c[2] + (255 - c[2]) * col[2] / 255 * a];
function runVeil(def, T0) {
  if (!def.veil || !def.veil.draw) return;
  CUR = 'veil'; veilPrep(def.veil); surf = SURF.any; def.veil.draw(C, T0, veilPx, U); S.stats.veil = VL.n;
}
function run(key, c) {
  S.frames = []; S.fpx = [];   /* frame props shown at this view (buffer px boxes): the engine keeps labels off them */
  const def = S.defs[key]; if (!def) return;
  C = c; G = state(key); S.guard = 0; if (S.record) S.items = [];
  HEAL = window.KM_ENGINE ? KM_ENGINE.HEAL() : 6;
  const T0 = still() ? 4000 : c.t;
  G.dt = Math.min(100, Math.max(0, c.t - (G.lastT === undefined ? c.t : G.lastT)));   /* for zoom fades (zfade) */
  try {
    if (c.globe) runGlobe(def, c, T0);
    else if (c.k && c.home) runFlat(def, c, T0);
    else if (def.sky) { surf = SURF.any; def.sky(c, T0, U) }
  } finally { G.lastT = c.t; G.pk = c.globe ? undefined : c.k; G.pR = c.globe && c.view ? c.view.R : undefined; S.stats.guard += S.guard }
}
function runFlat(def, c, T0) {
  const hv = c.home, kH = c.view.s * hv.z;
  G.lFloor = Math.ceil(Math.log2(16 / Math.max(c.L.b[2] - c.L.b[0], c.L.b[3] - c.L.b[1])));
  G.kH = kH; G.homeX = Math.round(hv.cx * kH - c.W / 2); G.homeY = Math.round(hv.cy * kH - c.H / 2);
  const atHome = Math.abs(c.k / kH - 1) < 1e-9 && c.mox === G.homeX && c.moy === G.homeY;
  /* the layout: everything searched is searched again only when this changes (window size, panels, game). The
     keyboard is not part of it (c.dock, not c.bottom): typing an answer never moves a decoration */
  /* games that are one map with other borders (L.geo: Philippine islands and provinces) share one placement: switching
     between them keeps every item where it is (docs/siblings.md) */
  const sig = [c.L.geo || c.L.key, c.W, c.H, kH, G.homeX, G.homeY, c.top, c.right, c.dock, c.playing].join(',');
  if (G.sig !== sig) {
    const again = G.game === (c.L.geo || c.L.key) && G.placed && G.placed.length;   /* a re-placement in the same game fades its items in */
    G.sig = sig; G.game = c.L.geo || c.L.key; G.fade = {}; G.late = {}; G.made = 0; S.stats.place++;
    const M = maskAt(kH), safe = { x0: G.homeX + 2, y0: G.homeY + (c.top || 0) + 2, x1: G.homeX + c.W - (c.right || 0) - 2, y1: G.homeY + c.H - (c.dock || 0) - 2 };
    const t0 = performance.now();
    G.placed = def.place ? def.place({ M, safe, kH, W: c.W, H: c.H, top: c.top || 0, right: c.right || 0, dock: c.dock || 0, left: c.left || 0, playing: c.playing, feats: c.feats, L: c.L, findOpen, findSprite, findLane, laneMover, maskAt, fitLevel, keep: [], home: { x: G.homeX, y: G.homeY } }) || [] : [];
    G.again = !!again; S.stats.placeMs = Math.round((performance.now() - t0) * 10) / 10;
  }
  /* 1. fields */
  surf = SURF.water;
  if (def.fields) def.fields(c, def.reach ? dist() : null, T0, G.sh, U);
  /* 2. scatter (ground), 3. props and movers, 4. fliers, 5. veil, 6. sky, 7. frame props (in front of everything) */
  if (def.scatter) for (const sc of def.scatter) scatter(sc, T0);
  for (const it of G.placed) {
    if (it.kind === 'frame') continue;
    CUR = it.id; if (it.kind === 'flier') { flier(it, T0); continue }
    const za = zoomA(it.kmin || kH, it.kmax || (it.kind === 'mover' ? 8 * (it.kmin || kH) : 0), it.id), fa = it.alpha === undefined ? 1 : typeof it.alpha === 'function' ? it.alpha(T0) : it.alpha;   /* alpha(T): a fade in time only (a turtle surfacing) */
    let a = za * fa;
    /* a time fade in progress or due within 1.5 s (in or out) gets every frame: idle repaints come about a second apart,
       so a nearer look-ahead could step over the whole 1 s fade and pop the turtle in or out */
    if (typeof it.alpha === 'function' && za > 0 && (it.alpha(T0 + 750) !== fa || it.alpha(T0 + 1500) !== fa)) c.animate();
    if (G.again) a *= fadeTo(it.id, 1, 0);
    if (a <= 0) continue;
    let mx = it.m ? it.m[0] : 0, my = it.m ? it.m[1] : 0, flip = !!it.flip;
    if (it.pos) { const p = it.pos(T0); mx = p[0]; my = p[1]; flip = !!p[2] }
    const sp = typeof it.sprite === 'function' ? it.sprite(T0) : it.sprite, wb = it.wob ? it.wob(T0) : null;   /* wob: a few px of motion in place (inside the validated margin) */
    const X = toX(mx) - (it.ax || 0) + (wb ? wb[0] : 0), Y = toY(my) - (it.ay || 0) + (it.bob ? it.bob(T0) : 0) + (wb ? wb[1] : 0);
    if (wb && wb[2] !== undefined) flip = !!wb[2];
    const e = it.ext || 0;   /* how far its extras (wake, smoke, a circling school) reach beyond the sprite: it leaves the screen only when all of that has */
    if (X + sp.w + e < 0 || Y + sp.h + e < 0 || X - e >= C.W || Y - e >= C.H) continue;
    surf = SURF[it.surface || 'water'];
    if (sp.p.length) blit(sp, X, Y, a, flip, it.lut);
    note(it.id, it.kind, X - e, Y - e, sp.w + 2 * e, sp.h + 2 * e, a, e, flip);
    if (it.extra) it.extra(X, Y, a, T0, flip, pxm, blit, U);
  }
  runVeil(def, T0);
  surf = SURF.any; if (def.sky) def.sky(c, T0, U);
  /* 7. frame props, last: they stand in front of the map, so no tint, veil, glow or weather of the scene is drawn over
     them (a sky tint on water turned the skyline's towers over water into ghosts while those over land stayed solid).
     At the home view their boxes are kept in S.frames (buffer px), so the engine keeps the map labels off them */
  for (const it of G.placed) {
    if (it.kind !== 'frame') continue;
    CUR = it.id; const sp0 = typeof it.sprite === 'function' ? it.sprite(T0) : it.sprite;
    if (atHome) S.frames.push([it.x, it.y, it.x + sp0.w, it.y + sp0.h]);   /* where it stands, faded in or not yet */
    const a = fadeTo(it.id, atHome ? 1 : 0, G.again ? 0 : undefined) * (it.alpha === undefined ? 1 : it.alpha); if (a <= 0) continue;
    /* validated whole at the home view: guarded there; while it fades out after the view left, masked */
    surf = SURF[it.surface || 'water']; const sp = sp0, P0 = atHome ? px : pxm;
    const P = S.record && atHome ? (x, y, col, aa) => { S.fpx.push(Math.round(x), Math.round(y), col[0], col[1], col[2], aa === undefined ? 1 : aa); P0(x, y, col, aa) } : P0;   /* tools/vt map.props: what each frame pixel was meant to be */
    if (sp.p.length) blitWith(P, sp, it.x, it.y, a, false, it.lut); note(it.id, 'frame', it.x, it.y, sp.w, sp.h, a);
    if (it.extra) it.extra(it.x, it.y, a, T0, false, P, blit, U);
  }
}
/* a flier: drawn over everything. pos(T) -> [x, y, flip] in map units, or in screen pixels with screen: true */
function flier(it, T0) {
  const p = it.pos(T0); if (!p) return;
  const sp = typeof it.sprite === 'function' ? it.sprite(T0) : it.sprite, X = (it.screen ? Math.round(p[0]) : toX(p[0])) - (it.ax || 0), Y = (it.screen ? Math.round(p[1]) : toY(p[1])) - (it.ay || 0);
  const a = it.screen ? 1 : zoomA(it.kmin || G.kH, it.kmax || 0, it.id); if (a <= 0) return;
  surf = SURF.any; blit(sp, X, Y, a, !!p[2], it.lut); note(it.id, 'flier', X, Y, sp.w, sp.h, a, 0, p[2]);
  if (it.extra) it.extra(X, Y, a, T0, !!p[2], pxm, blit, U);
}

/* ---------- scatter: many small sprites from a hash of map cells ----------
   Levels are absolute scales (2 ** l pixels per map unit). A level's cells are `cell` pixels at that scale; a cell
   holds at most one item, kept only if its whole box (+ margin) is on the surface in that level's mask tile. Each
   item has its own scale from which it shows, k_i = 2 ** (l + u), u in [0, 1) from its hash: as the map is zoomed in,
   items of the next level come in one by one between the ones already there, which never move. Anchored at the box
   centre, an item that fits at 2 ** l fits at every closer zoom. Density on screen stays within 0.33..0.42 of
   p / cell^2 at every zoom. spec: { id, cell, jit (optional: px of extra jitter either way), surface, kinds: [{ sp | draw, w, h, cx, cy, m, one }], pick(h) -> kind or -1,
   avoid(mx, my, r, f) -> true to leave the cell empty (f: the feature under the item's centre, e.g. to keep flower farms in one town) } */
const LEVELS = 5, RAMP = .08 /* speckle only: single-pixel sparkles */, EMPTY = new Float64Array(0);
function scatter(sc, T0) {
  CUR = sc.id;
  const lg = Math.log2(C.k), lTop = Math.floor(lg + 1e-9);
  let budget = S.instant ? 999 : 2; const pk = G.pk, zf = G.zf.size > 0;
  for (let l = lTop; l > lTop - LEVELS && l >= G.lFloor; l--) {
    const kl = 2 ** l, M = maskAt(kl), r = kl / C.k;   /* level pixels per screen pixel, <= 1 */
    const X0 = Math.floor(C.mox * r) - 16, Y0 = Math.floor(C.moy * r) - 16, X1 = Math.ceil((C.mox + C.W) * r) + 16, Y1 = Math.ceil((C.moy + C.H) * r) + 16;
    for (let ty = Math.floor(Y0 / T); ty <= Math.floor(Y1 / T); ty++) for (let tx = Math.floor(X0 / T); tx <= Math.floor(X1 / T); tx++) {
      const tid = C.L.key + '|' + sc.id + '|' + l + '|' + tx + ',' + ty;
      if (!(tid in G.lists) && !M.has(tx, ty) && budget-- <= 0) { G.late[tid] = 1; C.animate(); continue }   /* at most two new tiles a frame; the rest come on the next frames and fade in */
      let fa = 1; if (G.late[tid]) { fa = fadeTo(tid, 1, 0); if (fa >= 1) { delete G.late[tid]; delete G.fade[tid] } }   /* a tile that came late fades in */
      const list = scatterTile(sc, l, tx, ty);
      surf = SURF[sc.surface || 'ctx'];
      for (let q = 0; q < list.length; q += 5) {
        const ki = list[q + 4], on = C.k >= ki, was = pk === undefined ? on : pk >= ki; if (!on && !was && !zf) continue;
        const it = sc.kinds[list[q + 2]], X = Math.round(list[q] / kl * C.k) - C.mox - it.cx, Y = Math.round(list[q + 1] / kl * C.k) - C.moy - it.cy;
        if (X + it.w < 0 || Y + it.h < 0 || X >= C.W || Y >= C.H) continue;
        const a = (on === was && !zf ? 1 : zfade(sc.id + '|' + l + '|' + list[q] + ',' + list[q + 1], on, was)) * fa; if (a <= 0) continue;   /* whole from its own scale on; a zoom across it fades it in time */
        if (it.draw) it.draw(X, Y, a, T0, list[q + 3], px, blit); else blit(it.sp, X, Y, a);
        if (S.record) note(sc.id + '#' + l + ':' + list[q] + ',' + list[q + 1], 'scatter', X, Y, it.w, it.h, a);
      }
    }
  }
}
/* the items of one tile of one level: [X, Y (level pixels, the centre), kind, hash, k_i] x n. Kept per scene (G.lists,
   bounded) so an evicted mask tile does not lose them */
function scatterTile(sc, l, tx, ty) {
  if (l < G.lFloor) return EMPTY;   /* below this level the whole map is a few pixels: nothing fits */
  const key = C.L.key + '|' + sc.id + '|' + l + '|' + tx + ',' + ty, got = G.lists[key]; if (got) return got;
  const M = maskAt(2 ** l), out = [], cell = sc.cell, feats = C.feats, x0 = tx * T, y0 = ty * T, kl = 2 ** l;
  /* items of the two coarser levels around this tile: a finer item never lands on one of them */
  const coarse = []; for (let up = 1; up <= 2; up++) { const f = 1 << up, pl = scatterTile(sc, l - up, Math.floor(tx / f), Math.floor(ty / f)); for (let q = 0; q < pl.length; q += 5) coarse.push(pl[q] * f, pl[q + 1] * f, pl[q + 2]) }
  for (let gy = Math.floor(y0 / cell); gy * cell < y0 + T; gy++) for (let gx = Math.floor(x0 / cell); gx * cell < x0 + T; gx++) {
    const h = hash(gx * 3 + l * 7919, gy * 5 + l * 104729), ki = sc.pick(h); if (ki < 0) continue;
    const it = sc.kinds[ki], jit = Math.max(1, cell - Math.max(it.w, it.h) - 1);
    const ej = sc.jit || 0, ex = ej ? Math.round((hash(gx * 7 + l * 3 + 1, gy * 11 + 5) * 2 - 1) * ej) : 0, ey = ej ? Math.round((hash(gx * 13 + 3, gy * 5 + l * 7 + 2) * 2 - 1) * ej) : 0;   /* jit: up to that many px more either way, so a dense stand of sprites larger than their cell does not stand in rows */
    const X = gx * cell + ((hash(gx + 91 + l * 31, gy) * jit) | 0) + it.cx + ex, Y = gy * cell + ((hash(gx, gy + 57 + l * 17) * jit) | 0) + it.cy + ey;   /* the item's centre */
    if (X < x0 || Y < y0 || X >= x0 + T || Y >= y0 + T) continue;   /* an item belongs to the tile its centre is in */
    const bx = X - it.cx - it.m, by = Y - it.cy - it.m, bw = it.w + 2 * it.m, bh = it.h + 2 * it.m;
    if (sc.surface === 'water' ? !M.boxWater(bx, by, bw, bh, 0) : !M.boxCtx(bx, by, bw, bh, it.one, feats)) continue;
    if (sc.avoid && sc.avoid(X / kl, Y / kl, (Math.max(it.w, it.h) / 2 + it.m) / kl, feats[M.id(X, Y)])) continue;   /* avoid(mx, my, r, feature at the centre) */
    let hit = false; for (let q = 0; q < coarse.length && !hit; q += 3) { const p = sc.kinds[coarse[q + 2]]; if (Math.abs(coarse[q] - X) < (p.w + it.w) / 2 + 1 && Math.abs(coarse[q + 1] - Y) < (p.h + it.h) / 2 + 1) hit = true } if (hit) continue;
    out.push(X, Y, ki, h, kl * 2 ** hash(gx + l * 13, gy * 7 + 5));
  }
  const lst = G.lists; lst[key] = Float64Array.from(out); G.nl = (G.nl || 0) + 1;
  if (G.nl > 600) { G.lists = {}; G.nl = 0 }   /* bounded: lists are cheap to make again and always the same */
  return lst[key];
}
/* single-pixel sparkles from the same kind of cell hash (no tiles: the caller tests the pixel it gets).
   fn(i, x, y, h, a): screen index and position, the cell's hash, the zoom alpha. pad: a sparkle bigger than a pixel
   (a ripple, a ring) is also given when its centre is up to pad px off the screen (i = -1; test it with idAt/dAt),
   so its visible part slides in with the map instead of appearing at the edge */
function speckle(cell, salt, fn, levels, pad) {
  const lTop = Math.floor(Math.log2(C.k) + 1e-9), W = C.W, H = C.H, p = pad || 0;
  for (let l = lTop; l > lTop - (levels || 4); l--) {
    const kl = 2 ** l, r = kl / C.k, gx0 = Math.floor((C.mox - p) * r / cell) - 1, gx1 = Math.floor((C.mox + W + p) * r / cell), gy0 = Math.floor((C.moy - p) * r / cell) - 1, gy1 = Math.floor((C.moy + H + p) * r / cell);
    for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) {
      const h = hash(gx * 3 + salt + l * 7919, gy * 5 + l * 104729), a = clamp((C.k / (kl * 2 ** hash(gx + salt, gy * 7 + l)) - 1) / RAMP, 0, 1); if (a <= 0) continue;
      const x = Math.round((gx * cell + ((hash(gx + 11 + salt, gy + l) * cell) | 0)) / kl * C.k) - C.mox, y = Math.round((gy * cell + ((hash(gx + salt, gy + 23 + l) * cell) | 0)) / kl * C.k) - C.moy;
      if (x < -p || y < -p || x >= W + p || y >= H + p) continue;
      fn(x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x, x, y, h, a);
    }
  }
}
/* the id and the coast distance of any pixel of the padded window (x, y may be up to PAD - 1 px off the screen) */
const idAt = (x, y) => C.idp[(y + C.PAD) * C.PW + x + C.PAD];
const omAt = (x, y) => { openMask(); return G.sh.E[(y + C.PAD) * C.PW + x + C.PAD] <= 18 };
function dAt(x, y) { const g = G.sh; dist(); const v = g.Dp[(y + C.PAD) * C.PW + x + C.PAD], mx = 3 * Math.max(1, C.PAD - HEAL - 1); return v > mx ? mx : v }

/* ================= globes (section 4.5) ================= */
const GP = new Float64Array(3);
/* lon/lat -> buffer pixel for a globe view; writes GP = [x, y, cz] (cz > 0: the side facing the viewer) */
function gproj(v, lo, la, W, H) {
  const lam = v.lam * RAD, ph = v.phi * RAD, l = lo * RAD, a = la * RAD, ca = Math.cos(a), sa = Math.sin(a), cd = Math.cos(l - lam);
  GP[0] = W / 2 + v.R * ca * Math.sin(l - lam);
  GP[1] = H / 2 + (v.oy || 0) - v.R * (Math.cos(ph) * sa - Math.sin(ph) * ca * cd);
  GP[2] = Math.sin(ph) * sa + Math.cos(ph) * ca * cd;
  return GP;
}
/* buffer pixel -> [lon, lat] for a globe view, or null off the disc */
function gunproj(v, x, y, W, H) {
  const X = (x - W / 2) / v.R, Y = -(y - H / 2 - (v.oy || 0)) / v.R, r2 = X * X + Y * Y; if (r2 >= 1) return null;
  const Z = Math.sqrt(1 - r2), ph = v.phi * RAD;
  return [(v.lam * RAD + Math.atan2(X, Z * Math.cos(ph) - Y * Math.sin(ph))) / RAD, Math.asin(Y * Math.cos(ph) + Z * Math.sin(ph)) / RAD];
}
/* the map's own id at lon/lat (the globe's id texture) */
function gid(L, lo, la) {
  let v = (90 - la) / 180 * L.mh | 0; if (v > L.mh - 1) v = L.mh - 1; if (v < 0) v = 0;
  let u = (((lo + 180) % 360) + 360) % 360 / 360 * L.mw | 0; if (u >= L.mw) u = L.mw - 1;
  return L.idm[v * L.mw + u];
}
const surfId = (sf, id, feats) => sf === 'ctx' ? id >= 0 && !!feats[id] && !feats[id].req : sf === 'open' ? id === -1 || (id >= 0 && !!feats[id] && !feats[id].req) : id === -1;
/* does a sprite lie wholly on its surface at globe radius R (pixels)? box = [x0, y0, x1, y1]: its pixels relative to
   the anchor on lon/lat (or a number: a disc of that radius). The box is grown by `grow` about the anchor for the
   foreshortening away from the centre of the disc (an item is drawn only where cz >= 1 / grow), and by 1 px */
const GROW = 1.3;
function globeFit(lo, la, box, R, sf, grow) {
  const L = C.L, g = (grow || GROW) * 1.06, cl = Math.max(.05, Math.cos(la * RAD)), b = typeof box === 'number' ? [-box, -box, box, box] : box, st = Math.max(.25, Math.min(1, 180 / L.mh / (57.3 / R)));   /* a texel, between 1/4 and 1 px */
  for (let dy = b[1] * g - 1; dy <= b[3] * g + 1; dy += st) for (let dx = b[0] * g - 1; dx <= b[2] * g + 1; dx += st) if (!surfId(sf || 'water', gid(L, lo + dx / (R * cl) / RAD, la - dy / R / RAD), C.feats)) return false;
  return true;
}
/* the smallest globe radius, in steps of 2 ** (1/4) round the home radius, from which globeFit holds (null: never) */
function globeRmin(lo, la, box, sf, grow) { const R0 = G.R0; for (let j = -6; j <= 24; j++) { const R = R0 * 2 ** (j / 4); if (globeFit(lo, la, box, R, sf, grow)) return R } return null }
/* the box of a sprite relative to its anchor */
const spBox = (sp, ax, ay) => [-ax, -ay, sp.w - 1 - ax, sp.h - 1 - ay];
/* a lon/lat in the cap facing the viewer at the home view, nearest to `prefer` (fractions of the home screen), where a
   disc of `need` px fits on the surface at the home radius, inside the region (screen px at the home view) */
function globeFindOpen(prefer, need, reg, keep, sf, test) {
  const hv = G.hv, W = C.W, H = C.H, x0 = prefer[0] * W, y0 = prefer[1] * H, R = Math.max(W, H);
  for (let r = 0; r < R; r += 3) for (let a = 0, n = r ? Math.max(8, Math.round(r * 1.2)) : 1; a < n; a++) {
    const x = Math.round(x0 + Math.cos(a / n * 6.2832) * r), y = Math.round(y0 + Math.sin(a / n * 6.2832) * r);
    if (x - need < reg.x0 || x + need > reg.x1 || y - need < reg.y0 || y + need > reg.y1 || hits(keep, x - need, y - need, x + need, y + need)) continue;
    const ll = gunproj(hv, x, y, W, H); if (!ll) continue;
    gproj(hv, ll[0], ll[1], W, H); if (GP[2] < .5) continue;
    if (!globeFit(ll[0], ll[1], need, hv.R, sf) || (test && !test(ll, x, y))) continue;
    if (keep) keep.push([x - need, y - need, x + need, y + need]);
    return ll;
  }
  return null;
}
const zoomR = (Rmin, id) => { const on = C.view.R >= .97 * Rmin, was = G.pR === undefined ? on : G.pR >= .97 * Rmin; return on === was && !G.zf.size ? (on ? 1 : 0) : zfade('r|' + id, on, was) };   /* globes: validated with 6 % to spare; whole or gone at rest, as zoomA */
function runGlobe(def, c, T0) {
  const v = c.view; if (!v || !v.R || !c.home) { if (def.sky) { surf = SURF.any; def.sky(c, T0, U) } return }
  const hz = c.home.zoom || v.zoom, R0 = v.R / v.zoom * hz, oy0 = c.playing ? -Math.round((c.dock || 0) / 2) : 0;
  G.R0 = R0; G.hv = { lam: c.home.lam, phi: c.home.phi, R: R0, oy: oy0 };
  const sig = [c.L.geo || c.L.key, c.W, c.H, c.home.lam, c.home.phi, R0, oy0, c.top, c.right, c.dock, c.playing].join(',');   /* siblings share one placement */
  if (G.sig !== sig) {
    G.sig = sig; G.game = c.L.key; G.fade = {}; S.stats.place++;
    G.placed = def.place ? def.place({ globe: true, L: c.L, R0, home: G.hv, W: c.W, H: c.H, top: c.top || 0, right: c.right || 0, left: c.left || 0, dock: c.dock || 0, feats: c.feats, playing: c.playing, globeFit, globeRmin, globeFindOpen, spBox, keep: [] }) || [] : [];
  }
  surf = SURF.water;
  if (def.fields) def.fields(c, def.reach ? dist() : null, T0, G.sh, U);
  for (const it of G.placed) {
    CUR = it.id; if (it.kind === 'flier') { surf = SURF.any; it.draw(T0, U); continue }
    let lo = it.m ? it.m[0] : 0, la = it.m ? it.m[1] : 0, flip = !!it.flip;
    if (it.pos) { const p = it.pos(T0); lo = p[0]; la = p[1]; flip = !!p[2] }
    gproj(v, lo, la, c.W, c.H); const cz = GP[2], c0 = 1 / (it.grow || GROW); if (cz < c0) continue;   /* towards the limb it fades out while it still fits */
    const a = (it.Rmin ? zoomR(it.Rmin, it.id) : 1) * smooth(cz, c0, c0 + .1) * (it.alpha === undefined ? 1 : it.alpha); if (a <= 0) continue;
    const sp = typeof it.sprite === 'function' ? it.sprite(T0) : it.sprite, wb = it.wob ? it.wob(T0) : null, e = it.ext || 0;
    const X = Math.round(GP[0]) - (it.ax || 0) + (wb ? wb[0] : 0), Y = Math.round(GP[1]) - (it.ay || 0) + (it.bob ? it.bob(T0) : 0) + (wb ? wb[1] : 0);
    if (wb && wb[2] !== undefined) flip = !!wb[2];
    if (X + sp.w + e < 0 || Y + sp.h + e < 0 || X - e >= C.W || Y - e >= C.H) continue;
    surf = SURF[it.surface || 'water'];
    if (sp.p.length) blit(sp, X, Y, a, flip, it.lut);
    note(it.id, it.kind, X - e, Y - e, sp.w + 2 * e, sp.h + 2 * e, a, e, flip);
    if (it.extra) it.extra(X, Y, a, T0, flip, pxm, blit, U);
  }
  runVeil(def, T0);
  surf = SURF.any; if (def.sky) def.sky(c, T0, U);
}

/* ================= sky: screen-space particles and tints ================= */
/* stars and the Milky Way on plain space (globes) */
function starfield(T, opt) {
  const { W, H } = C, s = G.sh, key = W + 'x' + H + '|' + (opt.seed || 11);
  if (s.stk !== key) {
    const r = rng(opt.seed || 11), N = Math.round(W * H / (opt.density || 75)), st = new Float32Array(N * 4);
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
    s.st = st; s.stk = key;
  }
  const d = C.d, mwI = s.mwI, mwA = s.mwA, mwc = opt.mw || [110, 120, 190], mwk = opt.mwk === undefined ? .16 : opt.mwk;
  for (let k = 0; k < mwI.length; k++) { const i = mwI[k]; if (!isSpace(i)) continue; blend(i * 4, mwc, mwA[k] / 255 * mwk) }
  const st = s.st, cols = opt.cols, nc = cols.length; surf = SURF.space;
  for (let k = 0; k < st.length; k += 4) {
    const x = st[k], y = st[k + 1], b = st[k + 2], ph = st[k + 3];
    if (!isSpace(y * W + x)) continue;
    const tw = Math.sin(T / (500 + b * 900) + ph), c = cols[(ph * 7 | 0) % nc];
    if (b > .955) { pxm(x, y, c, 1); if (tw > .25) { const a = (tw - .25) * .7; pxm(x - 1, y, c, a); pxm(x + 1, y, c, a); pxm(x, y - 1, c, a); pxm(x, y + 1, c, a) } }
    else if (b > .7) pxm(x, y, c, .5 + .35 * tw);
    else pxm(x, y, c, .22 + .14 * tw);
  }
}
/* the moon: a frame prop in space. Its alpha is a function of the globe's size alone (how far its box is from the
   disc and its rim), so it fades as the globe grows towards it instead of being cut by the limb */
const MOON_P = [[34, 44, 70], [238, 234, 214], [190, 186, 170], [212, 206, 186]], MOONS = {};
function moon(x0, y0, r) {
  const v = C.view; let a = 1;
  if (v && v.R) { const cx = C.W / 2, cy = C.H / 2 + (v.oy || 0), d = Math.hypot(x0 - cx, y0 - cy) - (v.R + 3 + r + 3); a = clamp(d / 5, 0, 1) }
  if (a <= 0) return;
  let M = MOONS[r];
  if (!M) {
    const p = [];
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r * r + r * .6) continue;
      const sx = dx - r * .7, sy = dy - r * .65, shadow = sx * sx + sy * sy < r * r * 1.02;
      const cr = !shadow && ((dx === 1 && dy === -1) || (dx === 2 && dy === 1) || (dx === 0 && dy === 2) || (dx === 3 && dy === -2));
      const rim = dx * dx + dy * dy > (r - 1) * (r - 1) + r * .6;
      p.push(dx, dy, shadow ? 0 : cr ? 2 : rim ? 3 : 1);
    }
    M = MOONS[r] = Int8Array.from(p);
  }
  surf = SURF.space;
  for (let k = 0; k < M.length; k += 3) pxm(x0 + M[k], y0 + M[k + 1], MOON_P[M[k + 2]], (M[k + 2] ? 1 : .8) * a);
  for (let q = 0; q < 28; q++) { const t = q / 28 * 6.283; pxm(x0 + Math.cos(t) * (r + 2), y0 + Math.sin(t) * (r + 2), [120, 140, 190], .12 * a) }
  note('moon', 'frame', x0 - r, y0 - r, 2 * r + 1, 2 * r + 1, a);
}
function shootingStar(T, period, seed, c) {
  const k = Math.floor(T / period), ph = (T - k * period) / 650; if (ph > 1.25 || still()) return;
  const r = rng(k * 31 + seed), W = C.W, H = C.H, x0 = r() * W, y0 = r() * H * .45, dir = r() < .5 ? -1 : 1, L = 16 + r() * 12;
  const vx = dir * .85, vy = .52, hx = x0 + vx * L * Math.min(1, ph), hy = y0 + vy * L * Math.min(1, ph), fade = ph > 1 ? 1 - (ph - 1) * 4 : 1;
  surf = SURF.space; for (let j = 0; j < 9; j++) pxm(hx - vx * j, hy - vy * j, c, (j === 0 ? 1 : (1 - j / 9) * .7) * fade);
}
/* the satellite: a flier on an orbit round the disc. On the near half it passes in front of the planet, with a dark
   keyline so it reads over the sea; on the far half its pixels within 4 px of the rim are hidden (by the disc equation,
   not by the ids), so it slides behind a clear gap of space and never rides on the rim, and in the planet's shadow
   (the far half, away from the top-left sun) it is dimmed by a palette swap */
const SAT = SP(['bbb...bbb', 'lbl.o.lbl', 'bbbsgsbbb', 'lbl.o.lbl', 'bbb...bbb'], { b: [60, 100, 200], l: [140, 175, 245], o: [210, 210, 220], s: [150, 150, 160], g: [240, 196, 60] });
const SAT_DIM = SP(['b'], { b: [30, 50, 110], l: [70, 96, 150], o: [110, 112, 130], s: [80, 80, 96], g: [150, 120, 50] }).lut;   /* the same sprite in the planet's shadow (a palette swap) */
const SAT_KC = [11, 26, 52], SAT_KEY = (() => { const on = new Set(), out = []; for (let k = 0; k < SAT.p.length; k += 3) on.add(SAT.p[k] + ',' + SAT.p[k + 1]);
  for (let y = -1; y <= SAT.h; y++) for (let x = -1; x <= SAT.w; x++) if (!on.has(x + ',' + y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => on.has((x + a) + ',' + (y + b)))) out.push(x, y);
  return out })();   /* the 1 px keyline round the sprite (and its blinking light's spot) */
function satellite(T, R) {
  const v = C.view, a = T / 5200, cx = C.W / 2, cy = C.H / 2 + (v && v.oy || 0), ex = R * 1.32, ey = R * .3, tl = -.42;
  const ox = Math.cos(a) * ex, oy = Math.sin(a) * ey, x = cx + ox * Math.cos(tl) - oy * Math.sin(tl), y = cy + ox * Math.sin(tl) + oy * Math.cos(tl);
  const X = Math.round(x) - 4, Y = Math.round(y) - 2, R2 = (R + 4) * (R + 4), p = SAT.p, near = Math.sin(a) > 0;
  {
    const dx = x - cx, dy = y - cy, lit = (-.45 * dx - .5 * dy) / (Math.hypot(dx, dy) || 1) / .673, lut = !near && lit < -.25 ? SAT_DIM : SAT.lut;
    const put1 = (xx, yy, c) => { if (near || (xx + .5 - cx) ** 2 + (yy + .5 - cy) ** 2 > R2) pxm(xx, yy, c, 1) };
    surf = SURF.any;
    if (near) for (let k = 0; k < SAT_KEY.length; k += 2) put1(X + SAT_KEY[k], Y + SAT_KEY[k + 1], SAT_KC);
    for (let k = 0; k < p.length; k += 3) put1(X + p[k], Y + p[k + 1], lut[p[k + 2]]);
    if ((T / 500 | 0) % 2) put1(X + 4, Y - 1, lut === SAT_DIM ? [150, 50, 50] : [255, 70, 60]);
  }
  note('satellite', 'flier', X - 1, Y - 2, SAT.w + 2, SAT.h + 3, 1);   /* with the keyline and the light */
}
/* realistic ocean on a globe: shallow shelves at coasts (a field on the globe raster) and the sun's specular glint
   (lighting is fixed to the screen, like the shading) */
function globeOcean(T, shelf, glint) {
  const { d, ids, sh, W, H } = C, gk = still() ? 0 : (T / 750 | 0);   /* the sparkles move on every 750 ms, not on every frame (shimmer) */
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x; if (ids[i] !== -1) continue;
    const o = i * 4;
    if (shelf && (ids[i - 1] >= 0 || ids[i + 1] >= 0 || ids[i - W] >= 0 || ids[i + W] >= 0)) blend(o, shelf, .45);
    const g = sh[i];
    if (glint && g > .86) {
      const a = (g - .86) / .14; if (a > bay(x, y) * 1.15) blend(o, glint, a * .4);
      if (g > .95 && hash(i, gk) < .012) { d[o] = glint[0]; d[o + 1] = glint[1]; d[o + 2] = glint[2] }   /* the glint's own colour, never white: a white pixel on the sea reads as a star */
    }
  }
}
/* falling snow / rain: particles of at most 3 px. They fall through a field fixed to the map's pixel grid (a tile of
   TP x TP canonical pixels from a fixed seed, repeated), so a pan carries them with the map and the surface they
   are masked by moves with them: nothing flickers at a coast while dragging. density: particles per pixel */
const TP = 256;
function particles(key, seed, n, per) {
  const s = G.sh, k = key + seed + '|' + n;
  if (!s[k]) { const r = rng(seed), f = new Float32Array(n * per); for (let q = 0; q < f.length; q++) f[q] = r(); s[k] = f }
  return s[k];
}
function snowfall(T, density, alpha, seed, col, sf, mask) {
  const { W, H, mox, moy } = C, n = Math.round(TP * TP * density), f = particles('sn', seed, n, 4), tt = still() ? 0 : T; surf = SURF[sf || 'open'];
  const tx0 = Math.floor((mox - 3) / TP), tx1 = Math.floor((mox + W) / TP), ty0 = Math.floor((moy - 3) / TP), ty1 = Math.floor((moy + H + 2) / TP);
  const P = mask ? (xx, yy, cc, aa) => { if (xx >= 0 && yy >= 0 && xx < W && yy < H && mask[yy * W + xx]) pxm(xx, yy, cc, aa) } : pxm;   /* each pixel by itself, so a flake at the edge slides in whole */
  for (let k = 0; k < f.length; k += 4) {
    const v = .6 + f[k + 2] * .9, ph = f[k + 3] * 6.28, y = ((f[k + 1] * TP + tt * v / 60) % TP), x = (((f[k] * TP + fsin(tt / 1300 + ph) * 2.2 + tt / 900) % TP) + TP) % TP, big = v > 1.3;
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      const sx = Math.round(tx * TP + x) - mox, sy = Math.round(ty * TP + y) - moy; if (sx < -1 || sy < -1 || sx >= W || sy >= H) continue;
      P(sx, sy, col, alpha * (big ? 1 : .7)); if (big) { P(sx + 1, sy, col, alpha * .55); P(sx, sy + 1, col, alpha * .55) }
    }
  }
}
function rain(T, density, col, seed, sf) {
  const { W, H, mox, moy } = C, n = Math.round(TP * TP * density), f = particles('rn', seed, n, 3), tt = still() ? 0 : T; surf = SURF[sf || 'open'];
  const tx0 = Math.floor((mox - 3) / TP), tx1 = Math.floor((mox + W + 2) / TP), ty0 = Math.floor((moy - 3) / TP), ty1 = Math.floor((moy + H + 3) / TP);
  for (let k = 0; k < f.length; k += 3) {
    const y = (f[k + 1] * TP + tt * (.8 + f[k + 2] * .6) / 14) % TP, x = (f[k] * TP + y * .35) % TP;   /* drifting east as it falls */
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      const X = tx * TP + x, Y = ty * TP + y, sx = Math.round(X) - mox, sy = Math.round(Y) - moy; if (sx < -2 || sy < -1 || sx >= W + 1 || sy >= H + 3) continue;
      pxm(sx, sy, col, .28); pxm(Math.round(X - .35) - mox, sy - 1, col, .18); pxm(Math.round(X - .7) - mox, sy - 2, col, .08);
    }
  }
}
/* high birds: tiny fliers on screen paths, over everything (they never vanish mid-flight) */
function birds(T, sprites, n, seed, yLo, yHi) {
  surf = SURF.any;
  for (let b = 0; b < n; b++) { const r = rng(b + seed), sp = .006 + r() * .004, x = C.W + 10 - ((T * sp + r() * C.W * 3) % (C.W + 30)), y = C.H * (yLo + r() * (yHi - yLo)) + fsin(T / 900 + b) * 2; blitm(sprites[((T / (260 + b * 30)) | 0) & 1], x, y, 1); note('bird' + b, 'flier', Math.round(x), Math.round(y), sprites[0].w, sprites[0].h, 1) }
}
/* a tint on one surface: a(x, y) -> alpha. Write it as a function of the map pixel (x + mox, y + moy) and time, so
   that the tint moves with the surface it is masked by */
function tint(col, sf, a) {
  const { W, H } = C; surf = SURF[sf || 'water'];
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { if (!surf(i)) continue; const v = a(x, y); if (v > .01) blend(i * 4, col, v) }
}

/* the helpers a scene gets (also as KM_SCENE.util) */
const U = { veilMix, SP, SPL, hash, rng, bay, clamp, smooth, BY, still, fsin, mix, blend, toX, toY, zoomA, dist, openMask, speckle, idAt, dAt, omAt, note, px, pxm, blit, blitm, setSurf, withSurf, ctx: () => C, st: () => G,
  gproj, gunproj, globeFit, spBox, starfield, moon, shootingStar, satellite, globeOcean, snowfall, rain, birds, tint, GP, RAD };
S.util = U;
/* a scene is installed as KM_ART[key] (deco + cols), so app.js and themes.js keep working unchanged */
S.define = (key, def) => { S.defs[key] = def; A[key] = { deco(c) { run(key, c) }, cols: def.cols, scene: true } };
/* the pad of the id raster a scene needs: its reach + what healing can still change at the buffer edge */
S.padFor = (key, heal) => { const d = S.defs[key]; return d && d.reach ? Math.min(32, d.reach + heal + 2) : heal + 2 };
S._st = ST; S._tiles = TILES;
})();
