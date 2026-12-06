/* Per-location pixel art: every game's scene and every theme scene, declared on the decoration framework
   (web/js/scene.js; docs/background_framework.md). This file holds sprites, palettes and declarations only:
   where things go is decided by the framework's placement on the map (never by searching the screen), and every
   item is one of the seven kinds (field, prop, mover, scatter, flier, frame, sky).
   Keys: home, world, flg, usa, usc, ny, nyc, nysub, nyhd, phi, php, mnl, bag, and the theme scenes (themes.js picks them).
   Rule: never touch a pixel with ids >= 0 that is a place to name; context land only where a scene says so.
   Each theme scene lists the colours it puts on the map (cols(th)) for tools/check_themes.py:
   coast = water touching the coast, water = other water it recolours, fx = shapes drawn on water or sky
   (suns, lanterns, rain, aurora), spark = tiny lights, sky / boat / fly / ctx as named. */
(() => {
'use strict';
const EMPTYF = new Float32Array(0);
const S = window.KM_SCENE, U = S.util, { SP, SPL, hash, rng, bay, clamp, BY, still, fsin, mix, blend, speckle, openMask, gproj, GP, RAD } = U;
const PXD = new Uint8Array(256); for (let i = 0; i < 256; i++) PXD[i] = Math.round(i / 3);
const set = (d, o, c) => { d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2] };
/* whole-pixel writes (RGBA as one 32-bit word, opaque) for the fields that colour every water pixel */
const LE = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1, PACK = c => LE ? ((255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0 : ((c[0] << 24) | (c[1] << 16) | (c[2] << 8) | 255) >>> 0;
let U32 = null; const u32 = d => (U32 && U32.buffer === d.buffer && U32.length === d.length >> 2) ? U32 : (U32 = new Uint32Array(d.buffer, d.byteOffset, d.length >> 2));
const boxSp = (w, h) => ({ w, h, p: new Int16Array(0), lut: [] });   /* an empty sprite: a box whose pixels the item's extra draws */
const WHITE = [255, 255, 255], SNOW = [248, 251, 255];
/* a route of lon/lat samples, in map units, and the test "a w x h box (anchored at ax, ay) fits on water at every
   pixel step of the route at scale k" (for fitLevel) */
const route = (L, pts) => pts.map(([lo, la]) => L.P('', lo, la));
function routeTest(rt, w, h, ax, ay, m) {
  return (Mk, k) => { for (let j = 0; j + 1 < rt.length; j++) { const [x0, y0] = rt[j], [x1, y1] = rt[j + 1], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * k)); for (let q = 0; q <= n; q++) { const X = Math.round((x0 + (x1 - x0) * q / n) * k), Y = Math.round((y0 + (y1 - y0) * q / n) * k); if (!Mk.boxWater(X - ax, Y - ay, w, h, m)) return false } } return true };
}
const along = (rt, u) => { const n = rt.length - 1, f = clamp(u, 0, 1) * n, j = Math.min(n - 1, f | 0), t = f - j; return [rt[j][0] + (rt[j + 1][0] - rt[j][0]) * t, rt[j][1] + (rt[j + 1][1] - rt[j][1]) * t] };

/* ================= SPACE: stars, moon, shooting star, satellite (the globes) ================= */
const STAR_COLS = [[230, 238, 255], [255, 244, 214], [180, 206, 255], [255, 255, 255]];
/* a tiny heart on New York while it faces the viewer (the app icon's heart) */
const NY_HEART = SP(['h.h', 'hhh', '.h.'], { h: [242, 60, 85] }), NY_LL = [-74.0, 40.7];
function nyHeart(c) {
  const v = c.view; if (!v || !v.R) return; const g = U.gproj(v, NY_LL[0], NY_LL[1], c.W, c.H); if (g[2] < .53) return;   /* only well inside the limb (r/R under 0.85): no pop at the edge */
  const X = Math.round(g[0]) - 1, Y = Math.round(g[1]) - 2; U.setSurf('any'); U.blit(NY_HEART, X, Y, 1);
}
/* the home globe: its sea (specular, shelves) is painted by app.js in the globe's fixed palette (paintHome) */
S.define('home', {
  sky(c, T) { const R = c.view && c.view.R || Math.min(c.W, c.H) * .44; U.starfield(T, { cols: STAR_COLS, seed: 3, density: 60 }); U.moon(c.W - 13, Math.max(11, (c.top || 0) + 8), 5); U.shootingStar(T, 6800, 7, [255, 250, 230]); nyHeart(c); U.satellite(T, R) }
});
const WORLD_SCENE = {
  fields(c, D, T) { U.globeOcean(T, [40, 100, 140], [140, 180, 214]) },
  sky(c, T) { const R = c.view && c.view.R || Math.min(c.W, c.H) * .5; U.starfield(T, { cols: STAR_COLS, seed: 5, density: 70, mwk: .12 }); U.moon(c.W - 12, 12, 4); U.shootingStar(T, 11000, 3, [255, 250, 230]); U.satellite(T, R) }
};
S.define('world', WORLD_SCENE); S.define('flg', WORLD_SCENE);   /* the flag game is the world's globe */

/* ================= USA: vintage road-atlas ocean ================= */
const INK = [92, 70, 50], PAPER = [246, 234, 204], ARED = [196, 58, 48];
const COMPASS = (() => { /* 4-point star with half-shaded arms, minor diagonals and a dotted ring, and the red north mark */
  const p = [], R = 8;
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const ax = Math.abs(dx), ay = Math.abs(dy); let c = 0;
    const onV = ax <= (R - ay) / 3.2, onH = ay <= (R - ax) / 3.2;
    if (onV || onH) {
      if (onV && ay >= ax) c = dy < 0 ? (dx < 0 ? 3 : 4) : (dx <= 0 ? 1 : 2);
      else c = dx < 0 ? (dy < 0 ? 2 : 1) : (dy < 0 ? 1 : 2);
    } else if (ax === ay && ax <= 4) c = 1;
    else { const rr = dx * dx + dy * dy; if (rr >= 30 && rr <= 38 && ((dx + dy) & 1)) c = 1 }
    if (c) p.push(dx, dy, c - 1);
  }
  p.push(0, -10, 2, -1, -11, 2, 1, -11, 2);
  return SPL(p, [INK, [176, 150, 116], ARED, [236, 120, 100]]);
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
/* graticule pixels of a globe view (every 10 degrees, dashed), cached per view */
function graticule(cache, c) {
  const v = c.view, W = c.W, H = c.H, sig = v.lam + ',' + v.phi + ',' + v.R + ',' + (v.oy || 0) + ',' + W + 'x' + H;
  if (cache.gsig === sig) return cache.gr;
  cache.gsig = sig; const seen = new Uint8Array(W * H), out = [], step = Math.min(2, 57.3 / v.R * .5);
  const lam = v.lam * RAD, ph = v.phi * RAD, sph = Math.sin(ph), cph = Math.cos(ph), R = v.R, cx = W / 2, cy = H / 2 + (v.oy || 0);
  const put = (j, X, Y) => { if ((j & 3) === 3) return; const x = Math.round(X), y = Math.round(Y); if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; if (!seen[i]) { seen[i] = 1; out.push(i) } };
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
  return (cache.gr = Int32Array.from(out));
}
/* an airmail biplane, nose to the right: upper and lower wing with struts, tail fin, the propeller flickering */
const BIPLANE = [SP(['....rrrr..', 'r...k..k.w', 'rrrrrrrrk.', 'r...kkkk.w', '.....k.k..'], { k: [110, 40, 34], r: [196, 58, 48], w: [246, 234, 204] }),
  SP(['....rrrr..', 'r...k..k..', 'rrrrrrrrkw', 'r...kkkk..', '.....k.k..'], { k: [110, 40, 34], r: [196, 58, 48], w: [246, 234, 204] })];
const atlas = capitals => ({
  reach: 11,
  fields(c, D, T, cache) {
    if (!c.view || !c.view.R) return;
    const { d, ids, W, H } = c, n = W * H;
    for (let i = 0; i < n; i++) {   /* water-lining: concentric coast lines, the classic engraved-atlas look */
      if (ids[i] !== -1) continue;
      const p = PXD[D[i]]; let k = 0;
      if (p === 1) k = -.1; else if (p === 3) k = .1; else if (p === 6) k = .07; else if (p === 10) k = .045;
      if (!k) continue;
      const o = i * 4;
      if (k < 0) { d[o] += (255 - d[o]) * .2; d[o + 1] += (255 - d[o + 1]) * .2; d[o + 2] += (250 - d[o + 2]) * .2 }
      else { d[o] -= d[o] * k * 1.2; d[o + 1] -= d[o + 1] * k; d[o + 2] -= d[o + 2] * k * .8 }
    }
    const g = graticule(cache, c);
    for (let k = 0; k < g.length; k++) { const i = g[k]; if (ids[i] !== -1 || D[i] < 6) continue; const o = i * 4; d[o] *= .9; d[o + 1] *= .92; d[o + 2] *= .95 }
  },
  place({ R0, globeRmin, spBox }) {
    const out = [], rc = globeRmin(-124, 19, spBox(COMPASS, COMPASS.ox, COMPASS.oy), 'water');   /* a compass rose in the open Pacific */
    if (rc) out.push({ id: 'compass', kind: 'prop', sprite: COMPASS, m: [-124, 19], ax: COMPASS.ox, ay: COMPASS.oy, Rmin: rc, alpha: .92 });
    if (!capitals) {   /* a schooner in the Gulf, drifting 3 px either way (at the home size) and back */
      const rs = globeRmin(-90.5, 25.2, [-8, -7, 8, 4], 'water'), cl = Math.cos(25.2 * RAD);   /* the sprite, its drift and its bob */
      if (rs) out.push({ id: 'schooner', kind: 'mover', sprite: SCHOONER, ax: 5, ay: 6, Rmin: rs, ext: 9, bob: T => Math.round(Math.sin(T / 700)),
        pos: T => [-90.5 + Math.sin(T / 9000) * 3 / (R0 * cl) / RAD, 25.2, Math.cos(T / 9000) < 0],
        extra(X, Y, a, T, dir, px) { U.setSurf('water'); for (let j = 1; j < 5; j++) px(X + (dir ? 11 + j * 2 : -j * 2), Y + 8, PAPER, (.5 - j * .1) * a) } });
    } else out.push({ id: 'biplane', kind: 'flier', draw(T) {   /* an airmail biplane looping over the Gulf, dashed flight path behind */
      const c = U.ctx(); gproj(c.view, -90, 25.4, c.W, c.H); const cz = GP[2], al = U.smooth(cz, .2, .4); if (al <= 0) return;
      const cx = GP[0], cy = GP[1], a = T / 2600, rx = 16, ry = 5, fl = (T / 90 | 0) & 1, back = Math.sin(a) > 0;
      U.setSurf('sea'); for (let j = 2; j < 26; j += 2) { const q = a - j * .07; if ((j >> 1) & 1) U.pxm(cx + Math.cos(q) * rx, cy + Math.sin(q) * ry, INK, (.55 - j * .018) * al) }
      U.setSurf('any'); const bx = Math.round(cx + Math.cos(a) * rx) - 5, by = Math.round(cy + Math.sin(a) * ry) - 2; U.blitm(BIPLANE[fl], bx, by, al, back); U.note('biplane', 'flier', bx, by, BIPLANE[0].w, BIPLANE[0].h, al, 0, back);   /* a plane flies over land too */
    } });
    return out;
  },
  sky(c, T) { U.starfield(T, { cols: [[255, 230, 190], [240, 220, 200], [255, 210, 160]], seed: 9, density: 80, mw: [150, 120, 100], mwk: .1 }) }
});
S.define('usa', atlas(false));
S.define('usc', atlas(true));

/* ================= NEW YORK STATE: autumn in the Hudson Valley ================= */
const STEM = [90, 50, 30];
const LEAVES = [
  SP(['...x...', '.x.x.x.', '.xxhxx.', 'xxxhxxx', '.xxxxx.', '...s...', '..s....'], {}), // 7-px maple, two frames
  SP(['...x...', '.x.x.x.', '.xxhxx.', 'xxxhxxx', '.xxxxx.', '...s...', '....s..'], {})];
const LEAFLUT = [[214, 62, 38], [236, 128, 36], [246, 196, 60]].map(col => { const l = []; l[120] = col; l[115] = STEM; l[104] = col.map(v => Math.round(v * .72)); return l });
const GOOSE = [SP(['x...x', '.x.x.', '..x..'], { x: [236, 228, 210] }), SP(['.....', 'xx.xx', '..x..'], { x: [236, 228, 210] })];
const RIP = [170, 200, 220];
const LEAF_AT = [[-79.75, 42.4], [-78.1, 43.55], [-76.75, 43.62], [-73.33, 44.55], [-73.3, 41.03], [-72.7, 41.17]];   /* on the Lakes, Lake Champlain and Long Island Sound */
const FALLS = [[230, 246, 252], [200, 230, 240], [150, 196, 220]], MIST = [236, 244, 248];
/* a Great Lakes freighter (laker), bow to the right: the pilothouse forward, a long low hold, the engine house and
   funnel aft */
const LAKER = SP(['.k...........ww.', '.k..........www.', 'wwwhhhhhhhhhhwww', 'rrrrrrrrrrrrrrrr', '.rrrrrrrrrrrrr..'], { h: [96, 86, 80], k: [60, 50, 48], r: [170, 50, 36], w: [240, 238, 230] });
const CANOPY = [[150, 96, 60], [176, 120, 50]];
/* a Hudson River sloop, bow to the right: one mast well forward, a big gaff mainsail and a jib */
const SLOOP = SP(['..kkkk...', '..wwwk...', '.wwwwkw..', '.wwwwkww.', 'wwwwwkwww', 'kkkkkk..k', 'rrrrrrrrr', '.kkkkkkk.'], { k: [70, 46, 34], r: [150, 40, 30], w: [246, 240, 226] });
/* little 3-px tree clumps on the surrounding land (never on counties) */
const CLUMP = { w: 2, h: 2, cx: 0, cy: 0, m: 2, one: false, draw(X, Y, a, T, h, px) { const c0 = CANOPY[(h * 997) % 1 < .5 ? 0 : 1]; px(X, Y, c0, .75 * a); px(X + 1, Y, c0, .75 * a); px(X, Y + 1, CANOPY[0], .5 * a) } };
S.define('ny', {
  reach: 5,
  fields(c, D, T) {
    const { d, ids, W, H } = c, n = W * H;
    for (let i = 0; i < n; i++) {   /* shoreline foam and one faint contour line */
      if (ids[i] !== -1) continue; const p = PXD[D[i]];
      if (p === 1 || p === 4) { const o = i * 4, a = p === 1 ? .28 : .1; d[o] += (150 - d[o]) * a; d[o + 1] += (186 - d[o + 1]) * a; d[o + 2] += (206 - d[o + 2]) * a }
    }
    speckle(8, 303, (i, x, y, h, a) => {   /* ripples on open water, fixed to the lake */
      if (U.dAt(x, y) < 6 || U.idAt(x, y) !== -1) return; const q = Math.sin(T / 1100 + h * 6.28); if (q < .55) return; const al = (q - .55) * .65 * a;
      const w = (xx, aa) => { if (xx < 0 || xx >= W || y < 0 || y >= H) return; const j = y * W + xx; if (ids[j] === -1) blend(j * 4, RIP, aa) };
      w(x, al); w(x + 1, al); if (q > .85) { w(x - 1, .25 * a); w(x + 2, .25 * a) }
    }, 4, 3);
  },
  scatter: [{ id: 'canopy', cell: 5, surface: 'ctx', kinds: [CLUMP], pick: h => h < .85 ? 0 : -1 }],
  place({ L, fitLevel }) {
    const out = [];
    LEAF_AT.forEach(([lo, la], k) => {   /* maples drifting in small loops on open water */
      const [mx, my] = L.P('', lo, la), kl = fitLevel((Mk, kk) => Mk.boxWater(Math.round(mx * kk) - 7, Math.round(my * kk) - 5, 15, 11, 1), 'leaf' + k);
      if (kl) out.push({ id: 'leaf' + k, kind: 'prop', sprite: T => LEAVES[((T / 1500 + k) | 0) & 1], lut: LEAFLUT[k % 3], m: [mx, my], ax: 3, ay: 3, kmin: kl,
        wob: T => { const a = T / (5200 + k * 700) + k * 2; return [Math.round(Math.cos(a) * 3), Math.round(Math.sin(a) * 1.5), ((T / 2300 + k) | 0) & 1] } });
    });
    { const [mx, my] = L.P('', -79.07, 43.08), kf = fitLevel((Mk, kk) => Mk.boxOpen(Math.round(mx * kk) - 3, Math.round(my * kk) - 4, 8, 11, L.feats), 'falls');   /* Niagara Falls: on the river or the Canadian side */
      if (kf) out.push({ id: 'falls', kind: 'prop', surface: 'open', sprite: boxSp(7, 8), m: [mx, my], ax: 3, ay: 3, kmin: kf, extra(X0, Y0, a, T, f, px) {
        const X = X0 + 1, Y = Y0, fr = (T / 160 | 0) & 3, m = (T / 450 | 0) & 1;
        for (let yy = 0; yy < 5; yy++) for (let xx = 0; xx < 5; xx++) px(X + xx, Y + yy, FALLS[yy === 0 ? 0 : ((xx + yy * 3 + 4 - fr) & 3) === 0 ? 2 : (xx + yy + fr) & 1], a);
        for (let xx = -1; xx < 6; xx++) px(X + xx, Y + 5, MIST, .7 * a);
        px(X - 1 + m, Y + 6, MIST, .55 * a); px(X + 2, Y + 6 + m, MIST, .5 * a); px(X + 5 - m, Y + 6, MIST, .55 * a); px(X + 1 - m, Y + 4 - m * 5, MIST, .35 * a); px(X + 4 + m, Y + 4 - m * 5, MIST, .35 * a);
      } }) }
    { const rt = route(L, [0, .25, .5, .75, 1].map(u => [-79.1 + u * 2.7, 43.47 + u * .12])), kl = fitLevel(routeTest(rt, LAKER.w + 4, LAKER.h + 2, 10, 4, 1), 'laker');   /* a lake freighter crossing Lake Ontario */
      if (kl) out.push({ id: 'laker', kind: 'mover', sprite: LAKER, ax: 8, ay: 3, kmin: kl, ext: 3, pos(T) { const lf = (T % 120000) / 120000, lu = lf < .5 ? lf * 2 : 2 - lf * 2, p = along(rt, lu); return [p[0], p[1], lf > .5] },
        extra(X, Y, a, T, fl, px) { px(fl ? X + LAKER.w : X - 1, Y + 4, RIP, .5 * a) } }) }
    { const rt = route(L, [0, .25, .5, .75, 1].map(u => [-73.75 + u * 1.5, 40.38 - u * .25])), kl = fitLevel(routeTest(rt, SLOOP.w + 2, SLOOP.h + 3, 5, 8, 1), 'sloop');   /* a Hudson River sloop tacking off the coast */
      if (kl) out.push({ id: 'sloop', kind: 'mover', sprite: SLOOP, ax: 4, ay: 7, kmin: kl, ext: 7, bob: T => Math.round(Math.sin(T / 800) * .6), pos(T) { const sf = (T % 90000) / 90000, su = sf < .5 ? sf * 2 : 2 - sf * 2, p = along(rt, su); return [p[0], p[1], sf > .5] },
        extra(X, Y, a, T, fl, px) { for (let j = 1; j < 4; j++) px(X + (fl ? SLOOP.w + j * 2 : -j * 2), Y + 7, RIP, (.5 - j * .12) * a) } }) }
    return out;
  },
  sky(c, T) {   /* a skein of geese migrating south-west every ~26 s (fliers on a screen path) */
    const per = 26000, ph = (T % per) / 9000, { W, H } = c;
    if (ph < 1 && !still()) {
      const r = rng(Math.floor(T / per) + 5), x0 = W + 10 - ph * (W + 50), y0 = H * (.35 + r() * .4) + ph * H * .12, fl = (T / 260 | 0) & 1;
      U.setSurf('any'); for (let j = 0; j < 7; j++) { const side = j & 1 ? 1 : -1, rank = (j + 1) >> 1, gx = Math.round(x0 + rank * 5), gy = Math.round(y0 + side * rank * 3.2); U.blitm(GOOSE[(fl + j) & 1], gx, gy, .95); U.note('goose' + j, 'flier', gx, gy, 5, 3, .95) }
    }
  }
});

/* ================= NEW YORK CITY: skylines (frame props along the bottom of the home view) =================
   The skyline as seen from the Upper Bay, looking north: from left (west) to right (east) the Statue of Liberty on
   Liberty Island, Lower Manhattan round One World Trade Center, the Brooklyn Bridge, then Midtown behind it with the
   Empire State and Chrysler Buildings, in that order because that is their order by longitude (One WTC 74.013 W,
   the bridge's towers 73.999 and 73.994 W, Empire State 73.986 W, Chrysler 73.975 W). Heights are to one scale,
   0.088 rows per metre: One WTC roof 417 m, spire tip 541 m; Empire State 86th-floor setback 320 m, roof 381 m, tip
   443 m; Chrysler 319 m (CTBUH). The statue and the bridge are nearer the viewer, so drawn about three times larger.
   Light from the top left, as in every scene: roof lines and left-hand edges lit (7), right-hand columns in shade (11). */
const NIGHT_BODY = [30, 32, 68], NIGHT_EDGE = [48, 50, 96], NIGHT_SHADE = [22, 23, 52];
/* the colour keys of the landmark exports (art/nyc/landmarks/*.png.keys.json) -> skyline pixel kinds */
const LM_KIND = { body: 0, win: 1, top: 2, beacon: 3, flame: 4, statue: 5, cable: 6, edge: 7, crown: 10, shade: 11, statue_shade: 13 };
function buildSkyline(W, H, fits) {
  // pixel lists: idx, kind (0 body, 1 window, 2 lit crown, 3 beacon, 4 flame, 5 statue, 6 cable light, 7 lit roof or left edge,
  // 10 white crown, 11 shaded right side, 13 statue in shade)
  const I = [], K = [], Hh = [], G = []; let grp = 0; const put = (x, h, k) => { if (x < 0 || x >= W || h < 0 || h >= H) return; I.push((H - 1 - h) * W + x); K.push(k); Hh.push((hash(x, h) * 255) | 0); G.push(grp) };
  const r = rng(19);
  const win = (x, x0, x1, y, top) => x > x0 && x < x1 && (x - x0) % 2 === 1 && y % 3 === 1 && y < top - 2;
  const box = (x0, w, h) => { grp++; for (let x = x0; x < x0 + w; x++) for (let y = 0; y < h; y++) { const wx = x - x0; put(x, y, y === h - 1 ? 7 : wx === w - 1 && w > 2 ? 11 : win(x, x0, x0 + w - 1, y, h) ? 1 : 0) } };
  const done = () => ({ I: Int32Array.from(I), K: Uint8Array.from(K), Hh: Uint8Array.from(Hh), G: Uint16Array.from(G), ng: grp + 1 });
  /* the landmarks are drawn in Aseprite (art/nyc/landmarks/<id>.aseprite) and come from the generated module
     web/js/gen/landmarks.js (tools/aseprite/png_to_sp.py; never edit it): stamp(name, cx) stands one on the ground
     centred on column cx, each pixel's colour key turned into its kind so the themes recolour it */
  const gen = name => window.KM_GEN && window.KM_GEN[name];
  const stamp = (name, cx) => { const g = gen(name); if (!g) return; grp++; const rows = g.frames[0], x0 = cx - (g.w >> 1);
    for (let r = 0; r < g.h; r++) for (let c = 0; c < g.w; c++) { const ch = rows[r][c]; if (ch !== '.') put(x0 + c, g.h - 1 - r, LM_KIND[g.legend[ch]]) } };
  /* fits(pts): may these screen pixels hold the skyline (open water at the home view, clear of the interface)? */
  const clear = (name, cx) => { const g = gen(name); if (!g || !fits) return true; const rows = g.frames[0], x0 = cx - (g.w >> 1), pts = [];
    for (let r = 0; r < g.h; r++) for (let c = 0; c < g.w; c++) if (rows[r][c] !== '.') pts.push([x0 + c, H - g.h + r]); return fits(pts) };
  // the Statue of Liberty on Fort Wood's star walls, far left; she faces the viewer, so the torch (her right hand) is on our left
  stamp('NYC_STATUE', Math.max(7, Math.round(W * .06)));
  // Lower Manhattan round One World Trade Center, the Brooklyn Bridge to its right, Midtown behind and right of the bridge;
  // everything iconic ends by W-24, clear of the zoom buttons
  const bc = Math.round(W * .415), bw = window.KM_GEN && window.KM_GEN.NYC_BRIDGE ? window.KM_GEN.NYC_BRIDGE.w >> 1 : 21, b0 = bc - bw, b3 = bc + bw;   /* the bridge's ends */
  const chr = Math.min(Math.round(W * .7), W - 29), wtc = Math.min(Math.round(W * .22), b0 - 7);
  /* the Empire State stands at W*.6 if it can; if the map's land is there (Rockaway on a wide screen), at the nearest
     column to the left, still east of the bridge, where all of it stands over water: the fillers give way to it */
  let esb = Math.min(Math.round(W * .6), chr - 12);
  for (let x = esb, lo = b3 + 8; x >= lo; x--) if (clear('NYC_ESB', x)) { esb = x; break }
  const dt = xx => 5 + 15 * Math.exp(-(((xx - wtc) / (W * .06)) ** 2)), mt = xx => 5 + 13 * Math.exp(-(((xx - (esb + chr) / 2) / (W * .12)) ** 2));
  const fill = (xa, xb, prof) => { let x = xa; while (x < xb) {
    if (Math.abs(x - wtc) < 6 || Math.abs(x - esb) < 7 || Math.abs(x - chr) < 6) { x++; continue }
    const w = Math.min(3 + (r() * 5 | 0), xb - x); if (w < 2) break; const h = Math.round(prof(x) * (.6 + r() * .6)); box(x, w, h); if (r() < .25 && w > 3) box(x + 1, w - 2, h + 3); x += w + (r() < .35 ? 1 : 0) } };
  fill(Math.max(0, wtc - 12), b0 - 1, dt);   /* downtown only: not over New Jersey */
  fill(b3 + 2, W, mt);
  // the Brooklyn Bridge: two granite towers with their pair of gothic arches, the necklace-lit cables, the deck; one
  // fixed size, centred between Lower Manhattan and Midtown
  stamp('NYC_BRIDGE', bc);
  // One World Trade Center: the chamfered taper and the spire; the Empire State Building: the setbacks of the 72nd,
  // 81st and 86th floors, its top 30 floors lit in the colours of the night; the Chrysler Building: the terraced crown
  // of arches with its triangular windows in white light, the needle
  stamp('NYC_ONE_WTC', wtc); stamp('NYC_ESB', esb); stamp('NYC_CHRYSLER', chr);
  return done();
}
/* the skyline as frame props: one item per building group (a house, a tower, the bridge, the statue), each shown only
   if all of it (and its glow) stands over water at the home view. colour(kind, h, i, T, k): the pixel's colour;
   glow: [kind, colour, alpha] for the light round a flame. A group that would stand under the interface (the answer
   panel, the zoom buttons, the overview, the header, the carousel arrows) is left out: it would be hidden, or show
   through the panel as a ghost (sprites.ui). The boxes are read from the page once per layout, as uiKeep does; the
   answer panel may still be sliding in then, so it is taken as its width standing on the bottom edge, dock px tall. The
   zoom buttons slide with the panel (CSS transition on bottom): while they move, a copy without the transition, put
   there for the measurement, gives where they will rest (read mid-slide, the skyline lost or kept buildings by the
   frame the layout changed on, and a resized page differed from a fresh one: tools/vt motion.resize) */
const UI_SEL = ['header.bar', '#sheet', '.zoom', '#mini', '#prev', '#next', '#prevcap', '#nextcap'];
function restRect(e) {
  if (!e.getAnimations || !e.getAnimations().length) return e.getBoundingClientRect();
  const k = e.cloneNode(true); k.removeAttribute('id'); for (const n of k.querySelectorAll('[id]')) n.removeAttribute('id');
  k.style.transition = 'none'; k.style.visibility = 'hidden'; k.setAttribute('aria-hidden', 'true'); e.parentNode.insertBefore(k, e);
  const r = k.getBoundingClientRect(); k.remove(); return r;
}
function uiBoxes(P) {
  const c = U.ctx(), css = c && c.css || 1, cv = typeof document !== 'undefined' && document.getElementById('pc'), cr = cv && cv.getBoundingClientRect(), out = [];
  if (!cr || !cr.width) return out;
  for (const q of UI_SEL) {
    const e = document.querySelector(q); if (!e || e.closest('.hide')) continue; const st = getComputedStyle(e); if (st.display === 'none' || st.visibility === 'hidden' || +st.opacity === 0) continue;
    const r = q === '.zoom' ? restRect(e) : e.getBoundingClientRect(); if (!r.width || !r.height) continue;
    out.push([(r.left - cr.left) * css, q === '#sheet' && P.dock ? P.H - P.dock : (r.top - cr.top) * css, (r.right - cr.left) * css, q === '#sheet' && P.dock ? P.H : (r.bottom - cr.top) * css]);
  }
  return out;
}
function skylineFrames(P, colour, glow, pre) {
  const { M, W, H, home } = P, ui = uiBoxes(P);
  const okPx = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= H) return false; const id = M.id(home.x + x, home.y + y); return id === -1 || (id >= 0 && P.feats[id] && !P.feats[id].req && (!P.skyOutside || outsideF(P.feats[id]))) };   /* skyOutside (subway): water or the land outside the city only, never a borough, a line or a station */
  /* the interface only: the map labels give way to the skyline (app.js drawLabels reads KM_SCENE.frames), not the other
     way round. Reading the labels here made the skyline depend on whether the labels of this layout had been drawn yet
     (on a fresh page they had not, so a tower and a label such as "Monmouth" took the same place) */
  const underUi = (x0, y0, x1, y1) => ui.some(b => x0 < b[2] && x1 + 1 > b[0] && y0 < b[3] && y1 + 1 > b[1]);
  const fits = pts => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { if (!okPx(x, y)) return false; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) } return !underUi(x0, y0, x1, y1) };
  const sk = buildSkyline(W, H, fits), { I, K, Hh, G } = sk, groups = new Map();
  for (let k = 0; k < I.length; k++) { let g = groups.get(G[k]); if (!g) groups.set(G[k], g = []); g.push(k) }
  const out = [];
  for (const [g, ks] of groups) {
    const pts = ks.map(k => [I[k] % W, (I[k] / W) | 0]), extra = [];
    if (glow) for (const k of ks) if (K[k] === glow[0]) { const x = I[k] % W, y = (I[k] / W) | 0; for (const [dx, dy] of glow[3] || [[-1, 0], [1, 0], [0, -1]]) extra.push([x + dx, y + dy]) }
    const all = pts.concat(extra);
    if (!all.every(([x, y]) => okPx(x, y))) continue;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of all) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) }
    if (underUi(x0, y0, x1, y1)) continue;
    const ve = pre ? pre(sk, ks) : null;
    out.push({ id: 'sky' + g, kind: 'frame', surface: 'open', sprite: boxSp(x1 - x0 + 1, y1 - y0 + 1), x: x0, y: y0, extra(X, Y, a, T, f, px) {
      for (let q = 0; q < ks.length; q++) { const k = ks[q], c0 = colour(K[k], Hh[k], I[k], T, k, ve); if (c0) px(X + pts[q][0] - x0, Y + pts[q][1] - y0, c0, a) }
      if (glow) for (const [x, y] of extra) px(X + x - x0, Y + y - y0, glow[1], glow[2] * a);
    } });
  }
  return out;
}
/* the Staten Island Ferry: orange from the waterline up, double-ended (a pilothouse at each end, so it never turns
   round), one mast amidships */
const FERRY = SP(['......f......', '..ow..k..wo..', '.ooooooooooo.', '.oyoyoyoyoyo.', 'ooooooooooooo', '.ddddddddddd.', '..kkkkkkkkk..'], { d: [176, 70, 20], f: [230, 40, 40], k: [60, 30, 20], o: [255, 122, 28], w: [244, 244, 236], y: [255, 214, 110] });
const ESB_CYCLE = [[255, 60, 170], [60, 230, 255], [255, 230, 60], [240, 240, 255]];
const SHORE_COLS = [[255, 206, 120], [255, 220, 150], [255, 236, 190], [255, 196, 110], [255, 150, 200], [140, 220, 255]];
const WIN_W = [255, 214, 120], WIN_C = [170, 220, 255], BEACON_ON = [255, 50, 40], BEACON_OFF = [90, 20, 30], FL1 = [255, 140, 40], FL2 = [255, 210, 90], STAT1 = [92, 168, 148], STAT2 = [70, 140, 126], CABLE = [255, 240, 200], CROWN = [236, 236, 222];
/* shore lights: a field on the 1-2 px band of open water by the coast, picked by a hash of the map pixel, with a
   rippling reflection below */
function shoreLights(c, D, T, frac, cols, amp, streak) {
  const { ids, W, H, mox, moy } = c, om = openMask(), nc = cols.length, n = W * H, y0 = streak ? -2 : 0;
  for (let y = y0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; let p;
    if (y >= 0) { const dv = D[i]; if (dv < 2 || dv > 7 || ids[i] !== -1 || !om[i]) continue; p = PXD[dv] } else {   /* the distance first: one read rejects almost every pixel (p 1 to 2 is D 2 to 7) */ if (U.idAt(x, y) !== -1 || !U.omAt(x, y)) continue; p = PXD[U.dAt(x, y)] }   /* above the screen: its reflection may reach down onto it */
    if (p < 1 || p > 2) continue;
    const X = x + mox, Y = y + moy, kk = X * 7919 + Y; if (hash(kk, 7) >= (p === 1 ? frac : frac * .45)) continue;
    const h = hash(kk, 3), q = Math.sin(T / (380 + h * 600) + h * 40), a = amp * (.6 + .4 * q), col = cols[(h * 97 | 0) % nc];
    for (let j = 0, yy = y; j < (streak ? 3 : 1) && yy < H; j++, yy++) {   /* light + its rippling reflection below */
      if ((yy >= 0 ? ids[yy * W + x] : U.idAt(x, yy)) !== -1) break; if (yy >= 0) blend((yy * W + x) * 4, col, a * (j === 0 ? 1 : j === 1 ? .55 : .25) * (j && ((T / 200 + h * 9 + j) & 1) ? .5 : 1));
    }
  }
}
/* the Staten Island Ferry (orange, as in life) shuttling Whitehall <-> St. George, docking just off each terminal */
/* the level (2 ** l px per map unit) from which the ferry's whole route fits on open water, per map: a data constant,
   so choosing the theme does not rasterise the harbour at nine levels (55-156 ms on the first choice). With ?dbg the
   full search runs once as well and a mismatch is reported as an error (the test suites load ?dbg and fail on it) */
const FERRY_L = { nyc: 14, nysub: 14, nyhd: 14 }, DBG = typeof location !== 'undefined' && /[?&]dbg\b/.test(location.search);
const ferryChecked = {};
function ferryItem(L, fitLevel, wake) {
  const rt = route(L, [.1, .3, .5, .7, .9].map(q => [-74.0128 + (-74.0726 + 74.0128) * q, 40.7010 + (40.6437 - 40.7010) * q])), test = routeTest(rt, FERRY.w, FERRY.h, 6, 4, 1), known = FERRY_L[L.key];
  const kl = known === undefined ? fitLevel(test, 'ferry') : 2 ** known;
  if (known !== undefined && DBG && !ferryChecked[L.key]) { ferryChecked[L.key] = true; const full = fitLevel(test); if (full !== kl) console.error('ferry level for ' + L.key + ': the data constant gives ' + kl + ', the search ' + full) }
  if (!kl) return null;
  return { id: 'ferry', kind: 'mover', sprite: FERRY, ax: 6, ay: 4, kmin: kl, ext: wake ? 10 : 0, pos(T) {
    const f = (T % 36000) / 36000; let u = f < .08 ? 0 : f < .45 ? (f - .08) / .37 : f < .58 ? 1 : f < .95 ? 1 - (f - .58) / .37 : 0; u = u * u * (3 - 2 * u);
    const p = along(rt, u); return [p[0], p[1], f > .5] },
    extra: wake ? (X, Y, a, T, back, px) => { const f = (T % 36000) / 36000; if ((f > .08 && f < .45) || (f > .58 && f < .95)) { const wx = X + 6 + (back ? -8 : 8); px(wx, Y + 5, [200, 210, 240], .5 * a); px(wx + (back ? -2 : 2), Y + 5, [200, 210, 240], .3 * a) } } : null };
}
/* ================= NYC classic: the harbour at night, the same on the three NYC maps =================
   The region's original look (the neighbourhoods map's night harbour: shore lights, the lit skyline, the ferry) is
   used on the subway and historic-districts maps too, so the three maps feel like one region; the subway's MTA
   colours stay in its lines and stations, and its boroughs are a pale moonlit grey (app.js TH.nysub) */
const nightHarbour = sub => ({
  reach: 12,
  fields(c, D, T) {
    const { d, ids, W, H, mox, moy } = c;
    shoreLights(c, D, T, .08, SHORE_COLS, .75, !(c.view && c.view.z > 2));
    const sw = T / 1400;   /* faint harbour swell, on the map's own rows */
    for (let y = 0; y < H; y++) { const Y = y + moy; if (((Y % 3) + 3) % 3) continue; const off = (Math.sin(Y * .7 + sw) * 3 + Y * 5) | 0;
      for (let x = 0; x < W; x++) { if ((((x + mox - off) % 11) + 11) % 11) continue; const i = y * W + x; if (ids[i] === -1 && D[i] > 6) { const o = i * 4; d[o] += 10; d[o + 1] += 12; d[o + 2] += 22 } } }
  },
  place(P) {
    const out = [], fe = ferryItem(P.L, P.fitLevel, true); if (fe) out.push(fe);
    return out.concat(skylineFrames(sub ? Object.assign({}, P, { skyOutside: true }) : P, (kind, h, i, T) => {
      switch (kind) {
        case 1: return ((h < 110) !== (hash(h + i, T / 1700 | 0) < .04)) ? (h < 30 ? WIN_C : WIN_W) : NIGHT_BODY;
        case 2: return (h & 3) ? ESB_CYCLE[(T / 4000 | 0) % 4] : NIGHT_EDGE;
        case 3: return (T / 600 | 0) & 1 ? BEACON_ON : BEACON_OFF;
        case 4: return ((T / 140 | 0) & 3) === 3 ? FL1 : FL2;
        case 5: return STAT1; case 13: return STAT2;
        case 6: return CABLE; case 7: return NIGHT_EDGE; case 10: return CROWN; case 11: return NIGHT_SHADE;
        default: return NIGHT_BODY;
      }
    }, [4, FL2, .3]));   /* the torch's glow */
  }
});
S.define('nyc', nightHarbour(false));
S.define('nysub', nightHarbour(true));
S.define('nyhd', nightHarbour(false));

/* ================= PHILIPPINES islands: Coral Triangle shallows ================= */
/* a paraw-style bangka: a slim painted hull with upswept bow and stern, a bamboo
   outrigger float (katig) along the waterline on its crossbeams, a tall sail with a red foot, a green hull band
   (a common bangka paint; with blue, the white, red and blue together read as the flag) */
const BANGKA = SP(['.......m......', '......wm......', '.....wwm......', '....wwwm......', '...wwwwm......', '..rrrrrm......', 'h......m.....h', '.hwwwwwwwwwwh.', '.hbbbbbbbbbbh.', 'ffffffffffffff'], { b: [36, 132, 72], f: [214, 190, 130], h: [120, 70, 40], m: [90, 60, 40], r: [230, 50, 60], w: [250, 250, 240] });
/* a vinta: a lug sail in vertical strips (a generic repeat of red, yellow, white, green and blue; sail patterns belong
   to families and clans, so none is copied), a slim hull with the forked prow and stern of the boat, and its bamboo
   outrigger float on two crossbeams */
const VINTA = SP(['...ry........', '...rywg......', '...rywgbr....', '...rywgbryw..', '...rywgbryw..', '...rywgbry...', '.....m.......',
  'k....m......k', '.kHHHHHHHHHk.', 'k.hhhhhhhhh.k', '...o.....o...', '.fffffffffff.'],
  { r: [230, 40, 50], y: [255, 210, 30], w: [250, 250, 240], g: [30, 170, 90], b: [30, 110, 220], m: [90, 60, 40], h: [110, 64, 36], H: [150, 96, 56], k: [60, 36, 24], o: [90, 60, 40], f: [214, 190, 130] });
const TPAL = { f: [60, 130, 90], s: [110, 90, 50], S: [150, 130, 70], h: [70, 150, 100] };
const TURTLE = [SP(['.f.f.', '.sss.', 'hsSs.', '.sss.', '.f.f.'], TPAL), SP(['f...f', '.sss.', 'hsSs.', '.sss.', 'f...f'], TPAL)];
/* the sun of the flag (the owner's choice, 2026-12-05: docs/art/decisions-needed.md item 16): the eight-ray sun, each
   ray a tapered main beam between two thin side rays, and on the islands and provinces the three stars round it, as
   one sprite: 0 = gold, 1 = dark-gold outline. stars: a bit mask of the stars shown (7 = all three) */
const PF_Y = [252, 209, 22], PF_INK = [176, 120, 0];
const STAR = ['...x...', '...x...', 'xxxxxxx', '.xxxxx.', '..xxx..', '.xx.xx.', 'xx...xx'];
const SUNS = {};
function sunSprite(r, stars) {
  const key = r + '|' + stars; if (SUNS[key]) return SUNS[key];
  const m = new Map(), put = (X, Y) => m.set(Math.round(X) + ',' + Math.round(Y), 1), L = r * 2.2, Lm = r * 1.75;
  for (let q = 0; q < 8; q++) {
    const a0 = q * Math.PI / 4;
    { const ca = Math.cos(a0), sa = Math.sin(a0); for (let j = r - 1; j <= L; j += .5) { const ww = Math.max(.6, (1 - (j - r) / (L - r)) * r * .16); for (let o = -ww; o <= ww; o += .5) put(ca * j - sa * o, sa * j + ca * o) } }
    for (const da of [-.19, .19]) { const ca = Math.cos(a0 + da), sa = Math.sin(a0 + da); for (let j = r + 2; j <= Lm; j += .5) put(ca * j, sa * j) }
  }
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r) put(dx, dy);
  for (let k = 0; k < 3; k++) if (stars & (1 << k)) { const an = -Math.PI / 2 + k * 2 * Math.PI / 3 + .3, x = Math.round(Math.cos(an) * r * 3.4) - 3, y = Math.round(Math.sin(an) * r * 3.4) - 3; STAR.forEach((row, yy) => { for (let xx = 0; xx < 7; xx++) if (row[xx] === 'x') put(x + xx, y + yy) }) }
  const list = [];
  for (const kk of m.keys()) { const [x, y] = kk.split(',').map(Number); list.push(x, y, 0); for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (!m.has((x + dx) + ',' + (y + dy))) list.push(x + dx, y + dy, 1) }
  const seen = new Set(), out = []; for (let k = 0; k < list.length; k += 3) { const kk = list[k] + ',' + list[k + 1]; if (list[k + 2] === 0 || !m.has(kk)) { if (list[k + 2] === 1 && seen.has(kk)) continue; seen.add(kk); out.push(list[k], list[k + 1], list[k + 2]) } }
  if (stars && stars !== 7) { const full = sunSprite(r, 7); out.push(-full.ox, -full.oy, -1, full.w - 1 - full.ox, full.h - 1 - full.oy, -1) }   /* the same box as with all stars (transparent corners), so the anchor stays put */
  return (SUNS[key] = SPL(out, [PF_Y, PF_INK]));
}
/* the sun searched once on the home mask (with its stars if they fit, else alone); returns the item or null.
   sprite: a sprite function of time to draw in place of the still one (php: the stars blink, one at a time) */
function flagSunItem(P, sr, prefer, stars, sprite) {
  for (const st of stars ? [7, 0] : [0]) {
    const sp = sunSprite(sr, st), at = P.findSprite(P.M, P.reg || P.safe, prefer, sp, sp.ox, sp.oy, 1, P.keep, Math.round(sr * 1.2));   /* every pixel of the sun and its stars on open water */
    if (at) return { id: 'sun', kind: 'prop', sprite: st && sprite ? sprite : sp, m: [at[0] / P.kH, at[1] / P.kH], ax: sp.ox, ay: sp.oy, kmin: P.kH, at, stars: st, sr };
  }
  return null;
}
const PALM = (() => {   /* a coconut palm leaning in from the left edge */
  const p = [], put = (x, y, k) => p.push(x, y, k), cx = 17, cy = 9;
  for (let j = 0; j < 34; j++) { const f = j / 33, x = Math.round(-3 + (cx + 3) * f + 6 * Math.sin(f * 3)), y = Math.round(44 - (44 - cy) * f); put(x, y, (j % 4) ? 0 : 1); put(x + 1, y, 0); if (f < .5) put(x + 2, y, (j % 4) ? 0 : 1) }
  const frond = (ang, len, droop) => { for (let j = 1; j <= len; j++) { const f = j / len, x = Math.round(cx + Math.cos(ang) * j), y = Math.round(cy + Math.sin(ang) * j + droop * f * f * len * .6); put(x, y, 2); if (f < .7) put(x, y + 1, 2); if (j > 2 && (j % 2) && f < .95) put(x, y + 2, 4) } };
  frond(-2.75, 16, .7); frond(-2.05, 11, .35); frond(-.55, 15, .75); frond(.2, 17, .9); frond(2.85, 14, .8); frond(-1.3, 9, .2); frond(1.05, 9, 1.1); frond(2.2, 9, 1);
  put(cx, cy + 2, 3); put(cx + 1, cy + 3, 3); put(cx - 1, cy + 3, 3); put(cx, cy + 3, 3);
  const top = new Map(); for (let k = 0; k < p.length; k += 3) if (p[k + 2] === 2) { const x = p[k], y = p[k + 1]; if (!top.has(x) || top.get(x) > y) top.set(x, y) }   /* highlight the top edge of every frond */
  for (let k = 0; k < p.length; k += 3) if (p[k + 2] === 2 && top.get(p[k]) === p[k + 1]) p[k + 2] = 5;
  const q = []; for (let k = 0; k < p.length; k += 3) if (p[k] >= 0) q.push(p[k], p[k + 1], p[k + 2]);   /* the part on screen */
  return SPL(q, [[96, 66, 40], [150, 110, 60], [20, 90, 70], [120, 74, 30], [44, 120, 84], [60, 170, 90]]);
})();
const PHI_RAMP = [[0, [72, 200, 208]], [2, [72, 200, 208]], [3, [48, 178, 204]], [4.4, [48, 178, 204]], [5.2, [30, 150, 192]], [7, [30, 150, 192]], [10, [20, 124, 176]], [22, [16, 100, 158]]];
(() => { const r = PHI_RAMP, last = r.length - 1; r.lo = []; r.hi = []; r.f = new Float32Array(256); r.lo32 = new Uint32Array(256); r.hi32 = new Uint32Array(256); for (let v = 0; v < 256; v++) { const pd = v / 3; let k = 0; while (k < last && r[k + 1][0] <= pd) k++; r.lo[v] = r[k][1]; r.hi[v] = r[Math.min(last, k + 1)][1]; r.f[v] = k < last ? (pd - r[k][0]) / (r[k + 1][0] - r[k][0]) : 0; r.lo32[v] = PACK(r.lo[v]); r.hi32[v] = PACK(r.hi[v]) } })();
const FISH = [14, 84, 120], WAKE = [240, 252, 250], FOAM = [150, 224, 226], CORAL = [[120, 200, 190], [200, 232, 220], [100, 180, 170]];
S.define('phi', {
  reach: 22,
  fields(c, D, T) {
    const { d, ids, W, H, mox, moy } = c, r = PHI_RAMP, gk = T / 300 | 0, u = u32(d), surf = PACK([150, 224, 226]), g2 = gk >> 1;
    for (let y = 0, i = 0; y < H; y++) { const by = ((y + moy) & 3) * 4, Y = y + moy; for (let x = 0; x < W; x++, i++) {   /* sea colour by coast distance, dithered on the map's own pixel grid; soft surf */
      if (ids[i] !== -1) continue; const v = D[i];
      u[i] = PXD[v] === 2 && hash((x + mox) * 7919 + Y, g2) < .06 ? surf : r.f[v] > BY[by + ((x + mox) & 3)] ? r.hi32[v] : r.lo32[v];
    } }
    speckle(9, 101, (i, x, y, h) => { if (ids[i] === -1 && h < .7) { const p = PXD[D[i]]; if (p >= 3 && p <= 4) set(d, i * 4, CORAL[(h * 40 | 0) % 3]) } });                   /* coral, muted so it never looks like an islet */
    speckle(9, 202, (i, x, y, h) => { if (ids[i] === -1 && D[i] > 24 && hash((h * 1e6) | 0, gk) < .036) set(d, i * 4, WHITE) });                                          /* sun glints, twinkling in place */
  },
  place(P) {
    const { M, safe, kH, W, H, L, findLane, laneMover, fitLevel, home, keep } = P, out = [], sr = Math.round(Math.min(W, H) * .045);
    const sun = flagSunItem(P, sr, [home.x + W * .76, home.y + H * .26], true); if (sun) out.push(sun);   /* the flag's sun and its three stars (still) in open sea at the upper right of the home view */
    const ln = findLane(M, { x0: safe.x0, x1: safe.x1, y0: home.y + Math.round(H * .35), y1: Math.min(safe.y1, home.y + Math.round(H * .9)) }, home.y + H * .64, BANGKA.w, BANGKA.h, BANGKA.w * 4, keep, 10);
    if (ln) out.push(laneMover('bangka', BANGKA, ln, kH, 9, .2, { ext: 12,   /* the bangka sails a lane of open sea */
      extra(X, Y, a, T, back, px) { for (let j = 1; j < 7; j++) px(Math.round(back ? X + BANGKA.w + j * 1.6 : X - j * 1.6), Y + BANGKA.h - 1 + (j & 1), j < 4 ? WAKE : FOAM, a) } }));   /* opaque wake: white, then sea foam */
    const tl = findLane(M, { x0: safe.x0, x1: safe.x1, y0: home.y + Math.round(H * .2), y1: Math.min(safe.y1, home.y + Math.round(H * .85)) }, home.y + H * .4, 5, 5, 40, keep);
    if (tl) { const len = (tl.x1 - tl.x0 - 5) / kH, per = 60000;   /* a pawikan (sea turtle) surfaces now and then and paddles across a lane of open sea */
      out.push({ id: 'turtle', kind: 'mover', sprite: T => TURTLE[(T / 500 | 0) & 1], kmin: kH, alpha: T => { const f = (T % per) / 30000; return f >= 1 ? 0 : .9 * Math.min(1, f * 30, (1 - f) * 30) },
        pos: T => { const f = Math.min(1, (T % per) / 30000); return [tl.x0 / kH + f * len, tl.y / kH, true] } }) }
    { const [vx, vy] = L.P('', 121.5, 6.5), kv = fitLevel((Mk, k) => Mk.boxWater(Math.round(vx * k) - 8, Math.round(vy * k) - 7, VINTA.w + 5, VINTA.h + 5, 1), 'vinta');   /* a vinta in the Sulu Sea */
      if (kv) out.push({ id: 'vinta', kind: 'prop', sprite: VINTA, m: [vx, vy], ax: 6, ay: 4, kmin: kv, bob: T => Math.round(Math.sin(T / 700) * .6) }) }
    for (let f = 0; f < 3; f++) { const at = P.findOpen(M, safe, [home.x + W * (.15 + hash(f, 3) * .7), home.y + H * (.2 + hash(f, 4) * .6)], 22, keep); if (!at) continue; const R = 8 + hash(f, 5) * 8;   /* fish schools circling spots of deep water */
      out.push({ id: 'fish' + f, kind: 'mover', sprite: boxSp(1, 1), m: [at[0] / kH, at[1] / kH], kmin: kH, ext: 20,
        extra(X, Y, a, T, fl, px) { const an = T / (2600 + f * 500) + f * 2, dx = Math.cos(an + 1.6) > 0 ? 1 : -1; for (let j = 0; j < 5; j++) { const x = Math.round(X + Math.cos(an - j * .13) * R + (j & 1)), y = Math.round(Y + Math.sin(an - j * .13) * R * .6 + (j % 3 - 1)); px(x, y, FISH, .8 * a); px(x + dx, y, FISH, .5 * a) } } }) }
    if (H >= 140) { const py = 30; let ok = true; for (let k = 0; k < PALM.p.length && ok; k += 3) if (M.wd(home.x + PALM.p[k], home.y + py + PALM.p[k + 1]) < 4) ok = false;   /* a palm leaning in from the left edge, where all of it is over the sea at the home view */
      if (ok) out.push({ id: 'palm', kind: 'frame', sprite: PALM, x: 0, y: py }) }
    return out;
  }
});

/* ================= PHILIPPINE sunset sea (provinces, Metro Manila) =================
   The sky is a field graded by the distance from the sun's map position (a hazy orange field round the sun, gold,
   red, then deep blue), dithered on the map's pixel grid and flat right next to land, so tiny islets never hide in the
   checker. No buffer per sun position: one buffer per scene, refilled only when the raster changes. */
const SUNSET_GRAD = [[0, [236, 120, 52]], [.06, [240, 150, 56]], [.12, [246, 184, 60]], [.2, [214, 84, 52]], [.3, [168, 28, 50]], [.44, [96, 30, 96]], [.6, [22, 52, 140]], [.8, [12, 38, 108]], [1.2, [8, 26, 76]]];
const GRADN = 1024, GRAD_LO = new Uint8Array(GRADN * 3), GRAD_HI = new Uint8Array(GRADN * 3), GRAD_F = new Float32Array(GRADN);
(() => { const G = SUNSET_GRAD, last = G.length - 1; for (let q = 0; q < GRADN; q++) { const t = q / GRADN * 1.3; let k = 0; while (k < last && G[k + 1][0] <= t) k++; const a = G[k][1], b = G[Math.min(last, k + 1)][1]; GRAD_LO.set(a, q * 3); GRAD_HI.set(b, q * 3); GRAD_F[q] = k < last ? (t - G[k][0]) / (G[k + 1][0] - G[k][0]) : 0 } })();
function sunsetSea(c, D, cache, sx, sy, lift) {
  const { d, ids, W, H, mox, moy } = c, n = W * H, R = Math.max(W, H);
  if (cache.fk !== c.rv + ',' + sx + ',' + sy || !cache.sky || cache.sky.length !== n * 3) {
    cache.fk = c.rv + ',' + sx + ',' + sy; const sk = cache.sky && cache.sky.length === n * 3 ? cache.sky : (cache.sky = new Uint8Array(n * 3)), s32 = cache.sky32 && cache.sky32.length === n ? cache.sky32 : (cache.sky32 = new Uint32Array(n));
    for (let y = 0, i = 0; y < H; y++) { const dy2 = ((y - sy) * 1.15) ** 2, by = ((y + moy) & 3) * 4; for (let x = 0; x < W; x++, i++) {
      if (ids[i] !== -1) continue;
      const t = Math.sqrt((x - sx) * (x - sx) + dy2) / R, q = Math.min(GRADN - 1, t / 1.3 * GRADN | 0), f = GRAD_F[q];
      const hi = D[i] < 6 ? f > .5 : f > BY[by + ((x + mox) & 3)], src = hi ? GRAD_HI : GRAD_LO, b = i * 3, s3 = q * 3;
      let r0 = src[s3], g0 = src[s3 + 1], b0 = src[s3 + 2]; if (D[i] < 4) { r0 = Math.min(255, r0 + lift[0]); g0 = Math.min(255, g0 + lift[1]); b0 = Math.min(255, b0 + lift[2]) }
      sk[b] = r0; sk[b + 1] = g0; sk[b + 2] = b0; s32[i] = LE ? ((255 << 24) | (b0 << 16) | (g0 << 8) | r0) >>> 0 : ((r0 << 24) | (g0 << 16) | (b0 << 8) | 255) >>> 0;
    } }
  }
  const sk = cache.sky32, u = u32(d); for (let i = 0; i < n; i++) if (ids[i] === -1) u[i] = sk[i]
}
const BIRD = [SP(['.x.x.', 'x...x'], { x: [60, 40, 70] }), SP(['.....', 'xx.xx'], { x: [60, 40, 70] })];
/* where the sky is centred: the sun's map position (the sun item, or the place it would have been) */
const sunAt = (c, G) => [U.toX(G.sunM[0]), U.toY(G.sunM[1])];
S.define('php', {
  reach: 4,
  fields(c, D, T, cache) { const g = U.st(); if (!g.sunM) return; const [sx, sy] = sunAt(c, g); sunsetSea(c, D, cache, sx, sy, [22, 20, 26]) },
  place(P) {
    const { W, H, kH, home, safe } = P, sr = Math.round(Math.min(W, H) * .055), g = U.st();
    const prefer = W / H > 1.2 ? [home.x + W * .78, home.y + H * .25] : [home.x + W * .26, home.y + Math.max(sr * 3.6 + P.top + 4, H * .1)];
    const sun = flagSunItem(P, sr, prefer, true, T => sunSprite(sr, [0, 1, 2].reduce((m, k) => ((T / 1100 + k * 1.7) | 0) % 6 ? m | (1 << k) : m, 0)));   /* the stars blink, one at a time */
    g.sunM = sun ? sun.m : [prefer[0] / kH, prefer[1] / kH];
    if (!sun) return [];
    const Lg = Math.max(12, Math.round(home.y + H * .62) - (sun.at[1] + Math.round(sr * 2.4)));   /* the glitter path below the sun, as long as at the home view */
    sun.extra = (X, Y, a, T) => {   /* glitter on open water below the sun, hashed on rows relative to the sun (it rides with it) */
      const c = U.ctx(), D = U.dist(), W = c.W, sx = X + sun.ax, sy = Y + sun.ay, tk = T / 220 | 0, Y0 = sy + Math.round(sr * 2.4);
      for (let ry = 0; ry < Lg; ry += 4) {
        const y = Y0 + ry, f = ry / Lg, hw = sr * .5 + f * sr * 1.3; if (y < 0 || y >= c.H) continue;
        for (let j = 0; j < 3; j++) { const h = hash(ry * 3 + j, tk); if (h > .7 - f * .25) continue; const x = Math.round(sx + (hash(ry + j * 999, tk) * 2 - 1) * hw), len = 1 + (h * 3 | 0); let ok = true; for (let q = 0; q < len; q++) { const xx = x + q; if (xx < 0 || xx >= W || D[y * W + xx] < 8) { ok = false; break } } if (ok) for (let q = 0; q < len; q++) blend((y * W + x + q) * 4, [255, 250, 225], (.5 - f * .3) * a) }
      }
    };
    sun.ext = Lg + Math.round(sr * 3);
    return [sun];
  },
  sky(c, T) { U.setSurf('any'); for (let b = 0; b < 3; b++) { const r = rng(b + 9), sp = .004 + r() * .003, x = c.W - ((T * sp + r() * c.W * 2) % (c.W + 20)), y = c.H * (.1 + r() * .14) + Math.sin(T / 900 + b) * 2; U.blitm(BIRD[((T / (300 + b * 40)) | 0) & 1], x, y, 1); U.note('bird' + b, 'flier', Math.round(x), Math.round(y), 5, 2, 1) } }   /* birds fly over the sun and everything */
});

/* ================= METRO MANILA: Manila Bay sunset + banderitas ================= */
const SHIP = SP(['.......s...', '......wws..', 'cbcgcbwww..', 'hhhhhhhhhhh', '.hhhhhhhhh.'], { h: [44, 48, 70], w: [226, 226, 234], s: [230, 40, 50], c: [220, 120, 40], b: [60, 140, 210], g: [70, 170, 100] });
const PEN = [70, 80, 120];
const PENNANTS = [[230, 40, 50], [255, 210, 30], [30, 110, 220], [30, 170, 90], [250, 250, 245], [240, 120, 200]];
const STRING = [236, 226, 206], SHIPL1 = [255, 230, 140], SHIPL2 = [255, 120, 80], SHIPL3 = [255, 220, 130], GLIT2 = [255, 216, 130];
const SHIPS = [[120.935, 14.62], [120.92, 14.555], [120.95, 14.505], [120.9, 14.66]];
/* the scale from which an item at map point m (w x h px, sun-sized keep-out box sb in home px) stays clear of the sun */
const clearOfSun = (P, sun, mx, my, half) => { if (!sun) return 0; const dx = Math.abs(mx - sun.m[0]), dy = Math.abs(my - sun.m[1]), hs = sun.sr * 2.4 + half; return Math.min(dx ? hs / dx : 1e9, dy ? hs / dy : 1e9) };   /* apart on either axis */
/* bamboo fish pens of Laguna de Bay on a jittered grid in the western part of the lake: broken lines of stakes, never a closed box */
function fishPens(P, col, alpha, sun) {
  const { L, fitLevel } = P, out = [];
  for (let a = 0; a < 9; a++) for (let b = 0; b < 8; b++) {
    const h1 = hash(a, b + 40); if (h1 < .5) continue;
    const lo = 121.06 + a * .022 + (hash(a + 7, b) - .5) * .012, la = 14.52 - b * .02 + (hash(a, b + 7) - .5) * .009, pw = 5 + (h1 * 10 | 0) % 3, [mx, my] = L.P('', lo, la);
    let kp = fitLevel((Mk, k) => Mk.boxWater(Math.round(mx * k), Math.round(my * k), pw + 1, 2, 1), 'pen' + a + ',' + b); if (!kp) continue;
    if (sun) kp = Math.max(kp, clearOfSun(P, sun, mx, my, pw));
    if (kp <= P.kH && Math.round(mx * P.kH) + pw + 1 > P.safe.x1) continue;   /* shown at the home view: not under the zoom buttons (tools/vt sprites.ui) */
    out.push({ id: 'pen' + a + ',' + b, kind: 'prop', sprite: boxSp(pw + 1, 2), m: [mx, my], kmin: kp, extra(X, Y, al, T, f, px) { for (let q = 0; q <= pw; q += 2) px(X + q, Y + (q & 2 ? 1 : 0), col, alpha * al) } });
  }
  return out;
}
S.define('mnl', {
  reach: 6,
  fields(c, D, T, cache) { const g = U.st(); if (!g.sunM) return; const [sx, sy] = sunAt(c, g); sunsetSea(c, D, cache, sx, sy, [18, 16, 22]) },
  place(P) {
    const { M, W, H, kH, home, safe, L, fitLevel, keep } = P, sr = Math.round(Math.min(W, H) * .06), g = U.st(), out = [];
    /* the sun in open water (Manila Bay), never on land, clear of the home screen's arrows */
    P.reg = { x0: safe.x0 + (P.left || 0), y0: safe.y0, x1: safe.x1, y1: safe.y1 };
    const prefer = [home.x + Math.max(sr * 2.3, W * .3), home.y + Math.max(sr * 2.3 + P.top + 2, H * .35)], sun = flagSunItem(P, Math.round(sr), prefer, false);
    g.sunM = sun ? sun.m : [prefer[0] / kH, prefer[1] / kH];
    if (sun) {
      const Lg = Math.max(12, Math.round(home.x + W * .55) - (sun.at[0] + Math.round(sr * 2.4)));   /* the glitter path running east from the sun */
      sun.ext = Lg + sr * 3; sun.extra = (X, Y, a, T, f, px) => {
        const sx = X + sun.ax, sy = Y + sun.ay, tk = T / 240 | 0, X0 = Math.round(sun.sr * 2.4);
        for (let rx = X0; rx < X0 + Lg; rx += 2) {
          const ff = (rx - X0) / Lg, hh = sr * .4 + ff * sr * .9;
          for (let j = 0; j < 2; j++) { const h = hash(rx * 3 + j, tk); if (h > .75 - ff * .35) continue; const y = sy + (hash(rx + j * 777, tk) * 2 - 1) * hh; U.setSurf('water'); px(sx + rx, y, GLIT2, (.9 - ff * .6) * a); px(sx + rx + 1, y, GLIT2, (.6 - ff * .5) * a) }
        }
      };
      out.push(sun);
    }
    SHIPS.forEach(([lo, la], k) => {   /* ships at anchor, lights on */
      const [mx, my] = L.P('', lo, la); let ks = fitLevel((Mk, kk) => Mk.boxWater(Math.round(mx * kk) - 5, Math.round(my * kk) - 4, SHIP.w + 2, SHIP.h + 4, 1), 'ship' + k); if (!ks) return;
      ks = Math.max(ks, clearOfSun(P, sun, mx, my, 8));
      out.push({ id: 'ship' + k, kind: 'prop', sprite: SHIP, m: [mx, my], ax: 4, ay: 2, kmin: ks, flip: !!(k & 1), bob: T => Math.round(Math.sin(T / 900 + k) * .6),
        extra(X, Y, a, T, fl, px) { px(fl ? X + 1 : X + 7, Y - 1, ((T / 700 + k) | 0) & 1 ? SHIPL1 : SHIPL2, a); px(fl ? X + 7 : X + 1, Y + 2, SHIPL3, .8 * a) } });
    });
    out.push(...fishPens(P, PEN, .85, sun));
    { /* banderitas: fiesta bunting strung over the bay near the top of the home view (a span of open water found once) */
      const need = Math.max(24, W * .22) | 0, xr = Math.min(home.x + W - P.right, sun ? sun.at[0] + W * .35 : home.x + W);
      for (let y = home.y + P.top + 6; y < home.y + H * .5; y += 2) {
        let run = 0, best = 0, end = 0;
        for (let x = home.x; x < xr; x++) { if (M.wd(x, y + 4) >= 18 && M.wd(x, y - 2) >= 4 && M.wd(x, y + 9) >= 4 && !(sun && Math.abs(x - sun.at[0]) < sun.sr * 2.6 && Math.abs(y + 4 - sun.at[1]) < sun.sr * 2.6 + 6)) { if (++run > best) { best = run; end = x } } else run = 0 }
        if (best >= need) {
          const xa = end - best + 1, xb = end, y0 = y + 2, segs = Math.max(1, Math.round((xb - xa) / 46)), span = (xb - xa) / segs, sag = 5;
          const yAt = x => { const u = ((x - xa) % span) / span; return y0 + sag * 4 * u * (1 - u) };
          out.push({ id: 'bunting', kind: 'prop', sprite: boxSp(xb - xa + 3, 12), m: [(xa - 1) / kH, (y0 - 3) / kH], kmin: kH, extra(X, Y, a, T, f, px) {
            const ox = X + 1 - xa, oy = Y + 3 - y0, wav = T / 500;
            for (let x = xa; x <= xb; x++) px(ox + x, oy + Math.round(yAt(x)), STRING, .9 * a);
            for (let k = 0; k <= segs; k++) { const x = Math.round(xa + k * span); px(ox + x, oy + y0 - 1, STRING, a); px(ox + x, oy + y0 - 2, [120, 90, 60], a) }
            for (let x = xa + 2, k = 0; x < xb - 2; x += 4, k++) { const y = Math.round(yAt(x)) + 1 + oy, c0 = PENNANTS[k % PENNANTS.length], fx = Math.round(Math.sin(wav + k * .9) * .7), X1 = ox + x;   /* 2x3 pennants, fluttering in place */
              px(X1, y, c0, a); px(X1 + 1, y, c0, a); px(X1 + fx, y + 1, c0, a); px(X1 + 1 + fx, y + 1, c0, a); px(X1 + (fx > 0 ? 1 : 0), y + 2, c0, a) }
          } });
          break;
        }
      }
    }
    return out;
  }
});

/* ================= BAGUIO: pine hills, morning mist, blossoms, La Trinidad's strawberry rows =================
   The city fills the view and is all playable, so everything here is on the towns around it (context land),
   scattered from map cells: it pans with the map, never covers a barangay, and keeps its trees when zoomed. */
const BGP = { a: [62, 128, 90], A: [26, 80, 54], t: [92, 66, 44] };
const PINE = SP(['..a..', '.aAa.', '..A..', '.aAa.', 'aAAAa', '..t..'], BGP), PINE_S = SP(['.a.', 'aAa', 'AAA', '.t.'], BGP);
const BLOOM = [[255, 214, 70], [250, 150, 190], [255, 250, 240], [236, 96, 110], [196, 160, 245]], BLOOM_C = [150, 96, 40], MISTC = [240, 246, 244];
const BERRY = SP(['.lLl.', 'rRRRr', 'RyRRR', 'RRRyR', '.RRR.', '..R..'], { l: [120, 196, 110], L: [36, 110, 58], r: [244, 96, 108], R: [212, 38, 58], y: [255, 224, 130] });
const FIELD = SP(['LlLlLlLlLlL............', '.r..r..r..r............', 'lLlLlLlLlLl............', 'r..r..r..r.............', 'LlLlLlLlLlL............'], { l: [128, 190, 112], L: [58, 128, 72], r: [226, 44, 62] });
const kind = (sp, m, one) => ({ sp, w: sp.w, h: sp.h, cx: sp.w >> 1, cy: sp.h >> 1, m, one });
const TREES = [kind(PINE, 1, true), kind(PINE_S, 1, true)].concat(BLOOM.map(col => kind(SP(['.x.', 'xcx', '.x.'], { x: col, c: BLOOM_C }), 1, true)));
const MISTS = [[9, 2], [13, 2], [17, 3], [21, 3]].map(([rx, ry]) => ({ w: 2 * rx + 1, h: 2 * ry + 1, cx: rx, cy: ry, m: 3, one: false,
  draw(X, Y, a, T, h, px) { const ph = h * 40, sx = Math.round(Math.sin(T / 4300 + ph * 2) * 2), a0 = (.3 + .16 * Math.sin(T / 2600 + ph)) * a;   /* breathes in place; dithered relative to the puff */
    for (let yy = -ry; yy <= ry; yy++) for (let xx = -rx; xx <= rx; xx++) { const e = (xx * xx) / (rx * rx) + (yy * yy) / (ry * ry); if (e > 1 || (e > .4 && BY[((yy + 64) & 3) * 4 + ((xx + 64) & 3)] < e - .3)) continue; px(X + rx + xx + sx, Y + ry + yy, MISTC, a0 * (1 - e * .45)) } } }));
let berryAt = null;
S.define('bag', {
  place({ L, fitLevel }) {
    const [bx, by] = L.P('', 120.582278, 16.452056), out = [];   /* La Trinidad Strawberry Farm (Barangay Betag, La Trinidad: the town north of Baguio) */
    const kb = fitLevel((Mk, k) => { const X = Math.round(bx * k), Y = Math.round(by * k), f = L.feats[Mk.id(X, Y)]; return !!f && f.name === 'La Trinidad' && Mk.boxCtx(X - 10, Y - 6, 21, 12, true, L.feats) }, 'berry');
    berryAt = kb ? [bx, by, 14 / kb] : null;
    if (kb) out.push({ id: 'berry', kind: 'prop', surface: 'ctx', sprite: FIELD, m: [bx, by], ax: 8, ay: 3, kmin: kb, extra(X, Y, a, T, f, px, blit) { U.setSurf('ctx'); blit(BERRY, X + 12, Y - 2, a) } });
    return out;
  },
  scatter: [
    { id: 'trees', cell: 10, surface: 'ctx', kinds: TREES, pick: h => h > .86 ? -1 : h < .1 ? 2 + ((h * 1000 | 0) % 5) : h < .48 ? 0 : 1, avoid: (mx, my, r) => !!berryAt && Math.abs(mx - berryAt[0]) < berryAt[2] + r && Math.abs(my - berryAt[1]) < berryAt[2] * .6 + r },
    { id: 'mist', cell: 52, surface: 'ctx', kinds: MISTS, pick: h => h > .55 ? -1 : (h * 7.2) | 0 }
  ]
});

/* =====================================================================================================
   REGION THEMES (web/js/themes.js picks one of these per game; docs/themes.md explains each choice).
   Same rules: nothing that marks or names a place; decorations are anchored to the map (props, movers, fields),
   the screen (sky, frame) or fly over everything (fliers).
   ===================================================================================================== */
/* glints: white sparkles on open water (5+ px from land), cells hashed on the map, changing every ~300 ms */
function glints(c, D, T, frac, col) {
  const k = still() ? 0 : T / 300 | 0, ids = c.ids;
  speckle(6, 23, (i, x, y, h, a) => { if (ids[i] === -1 && D[i] >= 15 && hash((h * 1e6) | 0, k) < frac * 3) blend(i * 4, col, .9 * a) });
}
const GULL = [SP(['x...x', '.x.x.'], { x: [246, 246, 246] }), SP(['.....', 'xx.xx'], { x: [246, 246, 246] })];

/* ---------- The World: Aurora (the auroral ovals around both magnetic poles, turning with the globe) ----------
   Seen from above, an aurora is a ring of light around each magnetic pole, about 23 degrees from it (67 degrees
   magnetic latitude) and 100-300 km up. The northern ring runs mostly over land (northern Canada and Alaska,
   southern Greenland, northern Scandinavia, Siberia), the southern one over the Southern Ocean and the edge of
   Antarctica. It is drawn whole, as a veil (scene.js): a bright line with a soft glow, as before on the water; over
   the land the same light, but translucent (alpha capped at AUR_LAND on playable countries, screen-blended), never
   on the selected country and faded around it. Where a ring reaches the edge of the Earth its rays stand out
   against space, as in photos from the space station. Every pixel is a function of its point on the globe and of
   time, so the ring turns with the Earth; with reduced motion it stands still. */
const AUR_LO = [70, 255, 150], AUR_MID = [40, 255, 226], AUR_HI = [190, 100, 255];
const AUR_LAND = .14, AUR_CTX = .1, AUR_LINE = .28, AUR_CA = Math.cos(23 * RAD), AUR_SA = Math.sin(23 * RAD);
const AUR_PEN = (() => {   /* the northern geomagnetic pole (80.7 N 72.7 W) and two tangent directions there; the southern one is its antipode */
  const pa = 80.7 * RAD, po = -72.7 * RAD, P = [Math.cos(pa) * Math.cos(po), Math.cos(pa) * Math.sin(po), Math.sin(pa)];
  const E = [-Math.sin(po), Math.cos(po), 0], N = [P[1] * E[2] - P[2] * E[1], P[2] * E[0] - P[0] * E[2], P[0] * E[1] - P[1] * E[0]];
  return [P, E, N];
})();
const OVALS = (() => {   /* 2 x 220 points on the two rings, for the rays at the limb */
  const out = [], [P0, E0, N0] = AUR_PEN;
  for (const sg of [1, -1]) {
    const P = P0.map(v => v * sg), E = E0, N = N0.map(v => v * sg);
    for (let q = 0; q < 220; q++) { const b = q / 220 * 6.2832, cb = Math.cos(b), sb = Math.sin(b); for (let j = 0; j < 3; j++) out.push(P[j] * AUR_CA + (E[j] * cb + N[j] * sb) * AUR_SA) }
  }
  return Float32Array.from(out);
})();
/* the view's orthographic frame: for a unit vector Q, Q . p = qe e + qn n + qz cz at the screen point (e, n) of the
   disc (cz = sqrt(1 - e^2 - n^2)). So the angle to the pole is linear per pixel, no inverse projection needed */
function onView(Q, sl, cl, sp, cp) { const qm = cl * Q[0] + sl * Q[1]; return [-sl * Q[0] + cl * Q[1], cp * Q[2] - sp * qm, sp * Q[2] + cp * qm] }
const auroraRows = {};
function auroraVeil(c, T, V) {
  const v = c.view; if (!v || !v.R) return;
  const tt = still() ? 0 : T, lam = v.lam * RAD, ph = v.phi * RAD, sl = Math.sin(lam), cl = Math.cos(lam), sp = Math.sin(ph), cp = Math.cos(ph);
  const { W, H } = c, R = v.R, cx = W / 2, cy = H / 2 + (v.oy || 0);
  const [P, E, N] = AUR_PEN.map(Q => onView(Q, sl, cl, sp, cp));
  const hc = Math.max(.75, R * .004), ge = Math.max(4, R * .05), gp = Math.max(2.5, R * .02);   /* core half-width; glow towards the equator and the pole (px) */
  const lo = AUR_CA - ge * 1.8 * AUR_SA / R, hi = AUR_CA + gp * 1.8 * AUR_SA / R;               /* |cos| window of the band (the glow is under half a dither step beyond) */
  const y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(H - 1, Math.ceil(cy + R)), RS = R * AUR_SA;
  /* rows: only the x span the band can reach, from the projected rings (a screen distance is never more than the
     distance on the globe, and the points are closer together than the reach) */
  const rb = Math.ceil(ge * 1.8 + 2), XA = auroraRows.a && auroraRows.a.length >= H ? auroraRows.a : (auroraRows.a = new Int32Array(H)), XB = auroraRows.b && auroraRows.b.length >= H ? auroraRows.b : (auroraRows.b = new Int32Array(H));
  XA.fill(W, 0, H); XB.fill(-1, 0, H);
  for (let q = 0, nq = OVALS.length / 3; q < nq; q++) {
    const X = OVALS[q * 3], Y = OVALS[q * 3 + 1], Z = OVALS[q * 3 + 2], e = -X * sl + Y * cl, m = X * cl + Y * sl;
    if (sp * Z + cp * m < -.05) continue;
    const sx = cx + R * e, sy = cy - R * (cp * Z - sp * m), ya = Math.max(0, Math.floor(sy - rb)), yb = Math.min(H - 1, Math.ceil(sy + rb)), xa = Math.floor(sx - rb), xb = Math.ceil(sx + rb);
    for (let y = ya; y <= yb; y++) { if (xa < XA[y]) XA[y] = xa; if (xb > XB[y]) XB[y] = xb }
  }
  for (let y = y0; y <= y1; y++) {
    const n = -(y - cy) / R, rr = 1 - n * n; if (rr <= 0 || XB[y] < 0) continue;
    const hw = Math.sqrt(rr) * R, xa = Math.max(0, Math.floor(cx - hw), XA[y]), xb = Math.min(W - 1, Math.ceil(cx + hw), XB[y]);
    const pn = P[1] * n, en = E[1] * n, nn = N[1] * n;
    for (let x = xa, i = y * W + xa; x <= xb; x++, i++) {
      const e = (x - cx) / R, r2 = e * e + n * n; if (r2 >= 1) continue;
      const cz = Math.sqrt(1 - r2), dp = P[0] * e + pn + P[2] * cz, ad = dp < 0 ? -dp : dp;
      if (ad < lo || ad > hi) continue;
      const d = (AUR_CA - ad) / AUR_SA * R, sg = dp < 0 ? -1 : 1;                                 /* px from the ring, + towards the equator */
      const b = Math.atan2(sg * (N[0] * e + nn + N[2] * cz), E[0] * e + en + E[2] * cz), s = b * RS;   /* along the ring: angle, px */
      const k = .55 + .45 * fsin(b * 7.35 + tt / 1700) * fsin(b * 2 - tt / 2900);                  /* the ring brightens and dims in slow waves */
      const ray = .7 + .3 * fsin(s * 1.1 + fsin(s * .17 + tt / 3100) * 2.5);                        /* faint rays across the band */
      const limb = Math.min(1, cz * 4), ad2 = d < 0 ? -d : d;
      const g = (d > 0 ? Math.exp(-(d / ge) * (d / ge)) : Math.exp(-(d / gp) * (d / gp))) * .17 * k * ray * limb;
      /* the glow, dithered between alpha steps of .04 on the ring's own grid (s, d): pixel art that turns with the Earth */
      const st = g / .04, fl = Math.floor(st), ga = (st - fl > bay(Math.floor(s), Math.floor(d + 64)) ? fl + 1 : fl) * .04;
      const dot = ((Math.floor(s) + Math.floor(d + 64)) & 1) === 0;   /* the bright line: over land only every other pixel is lit brighter (veil.line) */
      if (ad2 <= hc) V(i, AUR_LO, Math.max(ga, .5 * k * limb), dot);
      else if (ad2 <= hc + 1) V(i, d > 0 ? AUR_MID : AUR_LO, Math.max(ga, .3 * k * limb), dot);
      else if (ga > 0) V(i, d > 0 ? AUR_LO : AUR_MID, ga);
    }
  }
}
function auroraRays(c, T) {   /* at the edge of the Earth: rays standing out against space (1-px particles, space only) */
  const v = c.view; if (!v || !v.R) return;
  const tt = still() ? 0 : T, lam = v.lam * RAD, ph = v.phi * RAD, sl = Math.sin(lam), cl = Math.cos(lam), sp = Math.sin(ph), cp = Math.cos(ph);
  const R = v.R, cx = c.W / 2, cy = c.H / 2 + (v.oy || 0), len = Math.max(4, R * .08), px = U.pxm; U.setSurf('space');
  for (let q = 0, n = OVALS.length / 3; q < n; q++) {
    const X = OVALS[q * 3], Y = OVALS[q * 3 + 1], Z = OVALS[q * 3 + 2];
    const e = -X * sl + Y * cl, m = X * cl + Y * sl;           /* east and toward the viewer's meridian */
    const cz = sp * Z + cp * m; if (cz <= -.3 || cz >= .3) continue;
    const sx = cx + R * e, sy = cy - R * (cp * Z - sp * m), b = (q % 220) / 220 * 6.2832;
    const k = .55 + .45 * fsin(b * 7.35 + tt / 1700) * fsin(b * 2 - tt / 2900);
    const dx = sx - cx, dy = sy - cy, r0 = Math.hypot(dx, dy) || 1, ux = dx / r0, uy = dy / r0, w = k * (1 - Math.abs(cz) / .3), h = len * (.6 + .4 * w);
    for (let j = 0; j < h; j++) { const f = j / h, col = f < .45 ? AUR_LO : f < .75 ? AUR_MID : AUR_HI; px(cx + ux * (R + 2 + j), cy + uy * (R + 2 + j), col, w * (1 - f) * .85) }
  }
}
S.define('aurora', {
  fields(c, D, T) { U.globeOcean(T, [26, 74, 92], [60, 96, 120]) },   /* a faint moonlit sheen */
  veil: { land: AUR_LAND, ctx: AUR_CTX, line: AUR_LINE, clear: 5, draw: auroraVeil },
  sky(c, T) { auroraRays(c, T); U.starfield(T, { cols: [[210, 255, 236], [230, 240, 255], [180, 220, 255]], seed: 13, density: 95, mw: [60, 150, 130], mwk: .07 }); U.shootingStar(T, 9000, 5, [220, 255, 240]) },
  /* as blended: glow on water, rays over space; veil: the light over land, checked at its caps (rule "scene glow over playable land") */
  cols: th => ({ fx: [mix(th.oc[1], AUR_LO, .5), mix(th.sp[0], AUR_LO, .85), mix(th.sp[0], AUR_MID, .47), mix(th.sp[0], AUR_HI, .21)],
    veil: [{ col: AUR_LO, land: AUR_LAND, ctx: AUR_CTX, line: AUR_LINE }, { col: AUR_MID, land: AUR_LAND, ctx: AUR_CTX, line: AUR_LINE }] })
});

/* ---------- The World: Desk Globe (wood panelling, a full brass meridian ring through the poles, a stand, graticule) ---------- */
const BRASS = [[120, 84, 30], [214, 170, 80], [250, 218, 130]], WOOD = [[54, 37, 27], [62, 43, 31], [46, 31, 23], [70, 49, 34]];
const GRAT = [.93, .95, .97];
S.define('desk', {
  fields(c, D, T, cache) {   /* printed lines, faint */
    if (!c.view || !c.view.R) return; const { d, ids } = c, g = graticule(cache, c);
    for (let k = 0; k < g.length; k++) { const i = g[k]; if (ids[i] !== -1) continue; const o = i * 4; d[o] *= GRAT[0]; d[o + 1] *= GRAT[1]; d[o + 2] *= GRAT[2] }
  },
  sky(c, T) {
    const { d, ids, sh, W, H } = c, v = c.view, g = U.st().sh;
    if (g.woodK !== W + 'x' + H) { g.woodK = W + 'x' + H; g.wood = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const pl = (x / 16) | 0, e = x % 16 === 0, h = hash(pl, (y / (3 + (pl & 3))) | 0); g.wood[y * W + x] = e ? 2 : h < .12 ? 3 : h < .45 ? 1 : 0 } }
    for (let i = 0; i < W * H; i++) if (ids[i] === -2 && !(sh[i] > 0)) set(d, i * 4, WOOD[g.wood[i]]);   /* wood panelling: a screen texture on the space round the globe */
    if (!v || !v.R) return;
    /* the brass ring, pivots and stand: anchored to the disc (its centre and radius), on space only */
    const cx = W / 2, cy = H / 2 + (v.oy || 0), rr = v.R * 1.09 + 3, px = U.pxm; U.setSurf('space');
    if (rr < 2.2 * Math.max(W, H)) {
      const n = Math.ceil(rr * 7);
      for (let q = 0; q < n; q++) {
        const a = q / n * 6.2832; if (Math.abs(Math.cos(a)) < .03 && Math.sin(a) > 0) continue;   /* the gap at the bottom where the stand holds the ring */
        const ca = Math.cos(a), sa = Math.sin(a), tick = (q % Math.max(4, Math.round(n / 72))) === 0;
        for (let w = -1; w <= 1; w++) px(cx + ca * (rr + w), cy + sa * (rr + w), tick && w === 1 ? BRASS[0] : BRASS[w === 0 ? 2 : 1], 1);
      }
      for (const sgn of [-1, 1]) { const x = cx, y = cy + sgn * (rr + 2); for (let yy = -1; yy <= 1; yy++) for (let xx = -1; xx <= 1; xx++) px(x + xx, y + yy, xx || yy ? BRASS[1] : BRASS[2], 1) }   /* the pivots at the poles */
      const by = cy + rr + 4, foot = Math.min(H - 2, by + v.R * .22);   /* the stand */
      for (let y = by; y < foot; y++) for (let xx = -1; xx <= 1; xx++) px(cx + xx, y, BRASS[xx ? 1 : 2], 1);
      const bw = Math.round(v.R * .45); for (let x = -bw; x <= bw; x++) for (let y = 0; y < 3; y++) px(cx + x, foot + y, y ? BRASS[0] : BRASS[1], 1);
    }
  },
  cols: th => ({ water: [[th.oc[1][0] * GRAT[0], th.oc[1][1] * GRAT[1], th.oc[1][2] * GRAT[2]]] })
});

/* ---------- United States: Fourth of July (fireworks over open water and sky) ----------
   The launch spots are found once: spots of open sea on the side of the globe facing the viewer at the home view
   (anchored at lon/lat, each with the globe size from which its burst fits there) and spots of sky beside the globe
   (fixed to the screen, used only while the globe is clear of them). Burst k takes spot hash(k). */
const FW = [[255, 86, 86], [255, 196, 80], [120, 184, 255], [255, 146, 226], [150, 220, 255], [255, 255, 255]];
/* each firework colour's two burn-out steps, darker and hue-shifted: stars fade by stepping down this ramp, never by alpha */
const FW_DIM = [[[184, 52, 74], [104, 36, 70]], [[204, 128, 56], [120, 68, 52]], [[72, 112, 200], [44, 60, 130]],
  [[184, 88, 170], [104, 50, 110]], [[88, 150, 210], [48, 82, 140]], [[200, 210, 230], [120, 130, 170]]];
const FW_T1 = [255, 232, 180], FW_T2 = [255, 180, 90], FW_T3 = [255, 140, 60], FW_SP = [255, 255, 230];
/* one spoke table for every burst, mirrored into all octants: 0 deg (1:0), 22.5 deg as 2:1 steps, 45 deg as 1:1 steps.
   Pixel i of a spoke [a, b] (a >= b) is (i, floor(i * b / a)), so every spoke is a clean staircase; the 8-spoke burst
   uses the 0 and 45 deg spokes only */
const FW_OCT = [[1, 0], [2, 1], [1, 1]], FW_SPOKES = { 8: [], 16: [] };
for (const [a, b] of FW_OCT) for (const sx of [1, -1]) for (const sy of [1, -1]) for (const s of [[a * sx, b * sy], [b * sx, a * sy]]) {
  s[0] += 0; s[1] += 0;   /* no -0 */
  for (const n of a === 2 ? [16] : [8, 16]) if (!FW_SPOKES[n].some(q => q[0] === s[0] && q[1] === s[1])) FW_SPOKES[n].push(s);
}
function spokePx(s, i) { const ax = Math.abs(s[0]), ay = Math.abs(s[1]), m = Math.max(ax, ay), k = Math.floor(i * Math.min(ax, ay) / m);
  return ax >= ay ? [Math.sign(s[0]) * i, Math.sign(s[1]) * k] : [Math.sign(s[0]) * k, Math.sign(s[1]) * i] }
/* a peony centred on a whole pixel: a white flash at the break, then the stars fly out along the spokes, each a
   bright head (colour ci) with a short trail in the second colour (cj) back towards the centre, drooping as it
   slows, then burning out down the colours' dim steps; the heads twinkle at the end. The burst stays inside its
   radius R (plus 5 px of droop), the box its launch spot was tested for */
function burst(x, y, ci, cj, n, R, f, T) {
  x = Math.round(x); y = Math.round(y);
  const e = 1 - (1 - f) ** 3, rad = R * e, px = U.pxm, sp = FW_SPOKES[n >= 18 && R >= 10 ? 16 : 8];
  if (f < .06) { px(x, y, FW_SP, 1); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) px(x + dx, y + dy, FW_T1, 1) }
  else if (f < .12) px(x, y, FW_T1, 1);
  const step = f < .6 ? 0 : f < .8 ? 1 : 2;   /* burn-out: full colour, then the two dim steps */
  const head = step ? FW_DIM[ci][step - 1] : FW[ci], trail = step ? FW_DIM[cj][1] : FW[cj], trail2 = FW_DIM[cj][step ? 1 : 0];
  const tail = step === 2 ? 1 : Math.min(4, Math.max(1, Math.round(rad * .4)));
  const drop = Math.round(f * f * 5);   /* one droop for the whole burst, so every spoke stays a clean staircase */
  for (const s of sp) {
    const len = Math.hypot(s[0], s[1]) / Math.max(Math.abs(s[0]), Math.abs(s[1])), i0 = Math.round(rad / len);
    for (let q = 0; q < tail; q++) {
      const i = i0 - q; if (i < 2) break;
      const [dx, dy] = spokePx(s, i);
      px(x + dx, y + dy + drop, q === 0 ? head : q === 1 ? trail : trail2, 1);
    }
    if (step === 2 && ((T / 180 + s[0] * 3 + s[1]) | 0) & 1) { const [dx, dy] = spokePx(s, i0); px(x + dx, y + dy + drop + 1, FW_SP, 1) }
  }
}
S.define('july', {
  fields(c, D, T) { U.globeOcean(T, [34, 46, 92], null) },
  place({ W, H, R0, home, top, right, left, dock, globeRmin }) {
    const g = U.st(), r = rng(4242), sea = [], sky = [], cx = W / 2, cy = H / 2 + (home.oy || 0), lo = top + 6, hi = H - dock - 20, xl = (left || 0) + 4, xr = W - (right || 0) - 4;
    for (let t = 0; t < 400 && (sea.length < 40 || sky.length < 16); t++) {
      const x = xl + (xr - xl) * (.04 + r() * .92), y = lo + (hi - lo) * (.1 + r() * .75), R = 7 + r() * 9, dc = Math.hypot(x - cx, y - cy);
      if (x - R < xl || x + R > xr || y - R < lo || y + R + 5 > hi) continue;
      if (dc > R0 + R + 8) { if (sky.length < 16) sky.push([x, y, R]); continue }   /* beside the globe, in space */
      const ll = U.gunproj(home, x, y, W, H); if (!ll || sea.length >= 40) continue;
      gproj(home, ll[0], ll[1], W, H); if (GP[2] < .5) continue;
      const Rm = globeRmin(ll[0], ll[1], [-R - 1, -R - 1, R + 1, R + 6], 'water'); if (Rm && Rm <= R0 * 1.5) sea.push([ll[0], ll[1], R, Rm]);
    }
    g.fw = { sea, sky }; return [];
  },
  sky(c, T) {
    U.starfield(T, { cols: [[255, 255, 255], [255, 232, 210], [210, 220, 255]], seed: 21, density: 120, mw: [90, 100, 160], mwk: .05 });
    const g = U.st(), v = c.view; if (!g.fw || !v || !v.R) return;
    const { sea, sky } = g.fw, all = sea.length + sky.length, frozen = still(), every = 700, life = 2300, k0 = Math.floor(T / every), cx = c.W / 2, cy = c.H / 2 + (v.oy || 0); if (!all) return;
    for (let k = frozen ? 0 : k0 - Math.ceil(life / every); k <= (frozen ? 2 : k0); k++) {
      const age = frozen ? .5 : (T - k * every) / life; if (age < 0 || age > 1) continue;
      const sp = (hash(k, 77) * all) | 0; let x, y, R;
      if (sp < sea.length) { const s = sea[sp]; gproj(v, s[0], s[1], c.W, c.H); if (GP[2] < .77 || v.R < .9 * s[3]) continue; x = GP[0]; y = GP[1]; R = s[2]; U.setSurf('sea') }
      else { const s = sky[sp - sea.length]; x = s[0]; y = s[1]; R = s[2]; if (Math.hypot(x - cx, y - cy) < v.R + R + 8) continue; U.setSurf('space') }   /* a sky burst only while the globe is clear of it */
      const r2 = rng(k * 31 + 7), c1 = (r2() * FW.length) | 0, c2 = (r2() * FW.length) | 0, n = 14 + ((r2() * 8) | 0);
      x = Math.round(x); y = Math.round(y);
      if (age < .16) { const f = age / .16, yy = y + Math.round((1 - f) * 30); U.pxm(x, yy, FW_T1, 1); U.pxm(x, yy + 1, FW_T2, 1); U.pxm(x, yy + 2, FW_T3, 1); continue }   /* the rising shell: a solid three-step trail */
      burst(x, y, c1, c2, n, R, (age - .16) / .84, T);
    }
  },
  cols: () => ({ spark: FW.concat(FW_DIM.flat(), [FW_T1, FW_T2, FW_T3, FW_SP]) })
});

/* ---------- United States: Park Poster (flat-tone coasts, a poster sun, pines in Canada) ----------
   No saguaros: at play zoom any cactus south of the border sat next to Arizona and Phoenix and hinted at them. */
const PPINE = SP(['..g..', '..g..', '.ggg.', '..g..', '.ggg.', 'ggggg', '..t..'], { g: [20, 56, 56], t: [90, 60, 40] });   /* a blue-black spruce green, apart from the named olive */
const PINES = [[-123, 50.5], [-118, 52], [-110, 54], [-100, 53], [-92, 50.5], [-84, 49.3], [-76, 47.5], [-70, 48.5], [-66, 47], [-128, 54], [-115, 57.5], [-105, 57], [-95, 55.5], [-80, 51.5], [-72, 51]];
const POSTER = [[80, 150, 150], [58, 124, 130]], PSUN = [244, 150, 56], PSUN2 = [236, 140, 70];
S.define('park', {
  reach: 5,
  fields(c, D) {
    const { d, ids } = c, n = c.W * c.H;
    for (let i = 0; i < n; i++) { if (ids[i] !== -1) continue; const p = PXD[D[i]]; if (p <= 1) set(d, i * 4, POSTER[0]); else if (p <= 4) set(d, i * 4, POSTER[1]) }
  },
  place({ W, H, R0, home, top, right, dock, globeFit, globeRmin, spBox }) {
    const out = [], sr = Math.round(Math.min(W, H) * .06), need = sr + 4, cx = W / 2, cy = H / 2 + (home.oy || 0);
    /* the poster sun, set in open water (the Pacific) or the sky beside the globe, striped below its middle: searched
       once round the upper left of the home view. In the sky it is fixed to the screen and shows while the globe is
       clear of it; on the water it is anchored at its lon/lat */
    const drawSun = (px, sx, sy, a) => { for (let y = -sr - 3; y <= sr + 3; y++) for (let x = -sr - 3; x <= sr + 3; x++) { const r2 = x * x + y * y; if (r2 <= sr * sr) { if (!(y > sr * .2 && (y & 3) === 0)) px(sx + x, sy + y, PSUN, a) } else if (r2 <= (sr + 3) * (sr + 3)) px(sx + x, sy + y, PSUN2, .35 * a) } };
    search: for (let r = 0; r < Math.max(W, H); r += 3) for (let q = 0, n = r ? Math.max(8, Math.round(r * 1.2)) : 1; q < n; q++) {
      const x = Math.round(W * .14 + Math.cos(q / n * 6.2832) * r), y = Math.round(H * .3 + Math.sin(q / n * 6.2832) * r);
      if (x - need < 4 || x + need > W - right - 4 || y - need < top + 4 || y + need > H - dock - 4) continue;
      if (Math.hypot(x - cx, y - cy) > R0 + 4 + need) {   /* in the sky */
        out.push({ id: 'sun', kind: 'flier', draw(T) { const c = U.ctx(), v = c.view, a = U.clamp((Math.hypot(x - c.W / 2, y - c.H / 2 - (v.oy || 0)) - v.R - 4 - need) / 6, 0, 1); if (a <= 0) return; U.setSurf('space'); drawSun(U.pxm, x, y, a); U.note('sun', 'frame', x - sr - 3, y - sr - 3, 2 * sr + 7, 2 * sr + 7, a) } });
        break search;
      }
      const ll = U.gunproj(home, x, y, W, H); if (!ll) continue; gproj(home, ll[0], ll[1], W, H); if (GP[2] < .8 || !globeFit(ll[0], ll[1], need, R0, 'water')) continue;
      out.push({ id: 'sun', kind: 'prop', sprite: boxSp(2 * sr + 7, 2 * sr + 7), m: ll, ax: sr + 3, ay: sr + 3, Rmin: R0, extra(X, Y, a, T, f, px) { U.setSurf('water'); drawSun(px, X + sr + 3, Y + sr + 3, a) } });
      break search;
    }
    PINES.forEach(([lo, la], k) => { const Rm = globeRmin(lo, la, spBox(PPINE, 2, 6), 'open'); if (Rm) out.push({ id: 'pine' + k, kind: 'prop', surface: 'open', sprite: PPINE, m: [lo, la], ax: 2, ay: 6, Rmin: Rm }) });   /* pines stand on Canada (surrounding land; the coast's water at most) */
    return out;
  },
  sky(c, T) { U.birds(T, BIRD, 3, 31, .08, .2) },
  cols: () => ({ coast: [POSTER[0]], water: [POSTER[1]], fx: [PSUN, PSUN2], ctx: [PPINE.lut[103], PPINE.lut[116]], fly: [BIRD[0].lut[120]] })
});

/* ---------- New York State: Lake-Effect Snow ----------
   Cold wind from the west-northwest picks up moisture over Lakes Erie and Ontario and drops it in narrow bands
   east and southeast of them. Drawn on the two lakes only: shore ice, the parallel snow bands ("cloud streets")
   streaming west-northwest to east-southeast, and heavier snowfall; light snow elsewhere. */
const ICE = [234, 244, 252], ICE2 = [196, 220, 240], BAND = [250, 252, 255];
const BAND_A = 22.5 * RAD, BAND_C = Math.cos(BAND_A), BAND_S = Math.sin(BAND_A);
const LAKES = ['Lake Erie', 'Lake Ontario'];
const LYING = .2;   /* snow lying on the surrounding land: light enough that it never reaches the snow-white counties */
/* water of Lakes Erie and Ontario in the screen window: the two named lake polygons (maps/ny.js `water`) in map
   units, filled at the map pixel centres of the canonical raster, so the mask moves with the map */
function greatLakes(c, cache) {
  if (cache.lkv === c.rv && cache.lk && cache.lk.length === c.W * c.H) return cache.lk;
  const { ids, W, H, k, mox, moy, L } = c, n = W * H, m = cache.lk && cache.lk.length === n ? cache.lk : (cache.lk = new Uint8Array(n)); m.fill(0); cache.lkv = c.rv;
  const data = window.KM_DATA && KM_DATA.ny;
  if (!cache.rings && data && data.water) { cache.rings = []; for (const w of data.water) if (LAKES.includes(w.name)) for (const poly of w.p) cache.rings.push(poly.map(r => r.map(([lo, la]) => L.P('', lo, la)))) }
  const xs = [];
  for (const rings of cache.rings || []) {
    const sr = rings.map(r => r.map(([x, y]) => [x * k - mox, y * k - moy]));
    let y0 = H, y1 = 0; for (const r of sr) for (const p of r) { if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1] }
    for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(H - 1, Math.ceil(y1)); y++) {   /* even-odd scanline fill at pixel centres */
      const yc = y + .5; xs.length = 0;
      for (const r of sr) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > yc) !== (b[1] > yc)) xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0])) }
      xs.sort((p, q) => p - q);
      for (let q = 0; q + 1 < xs.length; q += 2) for (let x = Math.max(0, Math.ceil(xs[q] - .5)); x <= Math.min(W - 1, Math.floor(xs[q + 1] - .5)); x++) { const i = y * W + x; if (ids[i] === -1) m[i] = 1 }
    }
  }
  return m;
}
S.define('nysnow', {
  reach: 4,
  fields(c, D, T, cache) {
    const { ids, W, H, mox, moy } = c, lk = greatLakes(c, cache), tt = still() ? 0 : T, n = W * H;
    for (let i = 0; i < n; i++) {
      if (!lk[i]) continue; const p = PXD[D[i]], o = i * 4;
      if (p === 1) blend(o, ICE, .4); else if (p === 2) blend(o, ICE2, .7); else if (p === 3) blend(o, ICE2, .25);
      const x = i % W + mox, y = ((i / W) | 0) + moy, u = -BAND_S * x + BAND_C * y, w = x * BAND_C + y * BAND_S, f = u / 7 - Math.floor(u / 7);   /* parallel bands fixed to the lakes, the snow in them drifting downwind */
      if (f < .38) { const a = (.38 - f) / .38 * (.5 + .5 * fsin(w * .12 - tt / 1400 + Math.floor(u / 7) * 1.7)); if (a > .08) blend(o, BAND, a * .32) }
    }
    const feats = c.feats; speckle(4, 505, (i, x, y, h, a) => { const id = ids[i]; if (id >= 0 && feats[id] && !feats[id].req && h < .95) blend(i * 4, SNOW, LYING * a) });   /* a little snow lying on the surrounding land */
  },
  sky(c, T) { U.snowfall(T, 1 / 220, .75, 17, SNOW, 'open'); U.snowfall(T, 1 / 45, .9, 29, SNOW, 'water', greatLakes(c, U.st().sh)) },   /* heavy snow over the lakes */
  cols: th => ({ coast: [mix(th.oc[1], ICE, .4)], water: [mix(th.oc[1], ICE2, .7), mix(th.oc[1], BAND, .32)], ctx: [mix(th.ctx, SNOW, LYING)], spark: [SNOW] })   /* spark: the falling flakes */
});

/* ---------- New York State: Great Lakes Summer (sailboats on Lakes Ontario and Erie, sparkling water) ---------- */
const SAIL = SP(['..w..', '..ww.', '.www.', '.wwww', '..k..', 'hhhhh', '.hhh.'], { w: [232, 222, 196], k: [80, 60, 50], h: [28, 44, 92] });   /* canvas sails and a navy hull: white matched the selection, red the named red */
const SAILS = [[-77.4, 43.62], [-78.9, 43.48], [-76.3, 43.75], [-77.95, 43.42], [-79.55, 42.55], [-79.2, 42.7]];
const WAKE2 = [230, 246, 255];
S.define('nysummer', {
  reach: 6,
  fields(c, D, T) { glints(c, D, T, .09, WHITE) },
  place({ L, fitLevel }) {
    const out = [];
    SAILS.forEach(([lo, la], k) => {   /* sailing small loops round their spots, wholly on open water */
      const [mx, my] = L.P('', lo, la), kl = fitLevel((Mk, kk) => Mk.boxWater(Math.round(mx * kk) - 8, Math.round(my * kk) - 8, 16, 12, 1), 'sail' + k);
      if (kl) out.push({ id: 'sail' + k, kind: 'prop', sprite: SAIL, m: [mx, my], ax: 2, ay: 5, kmin: kl, ext: 5,
        wob: T => { const a = T / (7000 + k * 900) + k; return [Math.round(Math.cos(a) * 4), Math.round(Math.sin(a * .7) * 1.5), Math.sin(a) > 0] },   /* x = 4 cos a moves left while sin a > 0: it turns round at either end of the swing */
        extra(X, Y, a, T, fl, px) { px(X + 2 + (fl ? 4 : -2), Y + 6, WAKE2, .5 * a) } });
    });
    return out;
  },
  sky(c, T) { U.birds(T, GULL, 2, 41, .15, .45) },
  cols: () => ({ boat: [SAIL.lut[119], SAIL.lut[107], SAIL.lut[104]], spark: [WHITE, WAKE2], fly: [GULL[0].lut[120]] })
});

/* ---------- New York City: skylines in other light (the same silhouettes as the night harbor) ---------- */
const skylinePal = pal => (kind, h, i, T, k, ve) => {
  switch (kind) {
    case 1: return h < pal.lit ? pal.win : pal.dark;
    case 2: return pal.top;
    case 3: return (T / 600 | 0) & 1 ? BEACON_ON : pal.body;
    case 4: return ((T / 140 | 0) & 3) === 3 ? pal.flame[0] : pal.flame[1];
    case 5: return pal.statue[0]; case 13: return pal.statue[1];
    case 6: return pal.cable;
    case 7: return pal.vedge && ve && ve.has(k) ? pal.vedge : pal.edge;
    case 10: return pal.crown; case 11: return pal.shade;
    default: return pal.body;
  }
};
/* edges that run up a tower's side (One WTC's chamfer) take the body colour, so snow sits only on tops */
function cityFrames(P, pal) { return skylineFrames(P, skylinePal(pal), null, pal.vedge ? (sk, ks) => { const W = P.W, at = new Set(); for (const k of ks) if (sk.K[k] === 7) at.add(sk.I[k]); const out = new Set(); for (const k of ks) if (sk.K[k] === 7 && at.has(sk.I[k] - W) && at.has(sk.I[k] + W)) out.add(k); return out } : null) }
/* one shading ramp in every light, as the night harbour (the reference): roof line and left edge lit (edge), body, right
   side in shade (shade), every value a step apart, and the body at least 1.6:1 in luminance against the water and the
   land the towers stand on (Harbor Day's grey body was 1.0:1 against its blue water: the towers read only by hue) */
const DAY = { body: [96, 106, 126], edge: [150, 160, 178], shade: [74, 82, 100], win: [200, 228, 246], dark: [80, 88, 106], lit: 120, top: [214, 216, 224], flame: [[255, 196, 80], [255, 220, 120]], statue: [[100, 178, 158], [82, 152, 134]], cable: [56, 62, 76], crown: [238, 238, 240] };
const HENGE = { body: [72, 30, 54], edge: [146, 64, 84], shade: [56, 22, 44], win: [255, 196, 120], dark: [72, 30, 54], lit: 64, top: [255, 176, 96], flame: [[255, 150, 60], [255, 214, 120]], statue: [[92, 44, 66], [82, 38, 60]], cable: [255, 196, 140], crown: [255, 214, 160] };
const NSNOW = { body: [24, 27, 54], edge: [232, 238, 248], vedge: [36, 42, 74], shade: [17, 19, 42], win: [255, 212, 136], dark: [24, 27, 54], lit: 140, top: [160, 176, 210], flame: [[255, 140, 40], [255, 210, 90]], statue: [[92, 168, 148], [70, 140, 126]], cable: [255, 240, 200], crown: [236, 236, 222] };
/* the colours of a skyline palette, for cols() (the towers stand on the water along the bottom edge) */
const skyCols = p => [p.body, p.dark, p.vedge, p.shade].filter(Boolean);   /* the silhouettes */
const skyLights = p => [p.edge, p.win, p.top, p.flame[0], p.flame[1], p.statue[0], p.statue[1], p.cable, p.crown, BEACON_ON];   /* 1-px roof lines, windows, lamps, the torch */
const FERRYC = ['w', 'y', 'o', 'd', 'k'].map(ch => FERRY.lut[ch.charCodeAt(0)]);
/* a warm sunset glow that rises from the bottom of the view (the skyline sits on that "horizon"): a sky tint on water */
const HGLOW = [255, 160, 96];
function hengeGlow(c, k) {   /* graded from the top to the bottom of the home view, on the map (it moves and zooms with the water it lies on) */
  const g = U.st(), r = g.kH ? c.k / g.kH : 1, y0 = (g.homeY || 0) * r - c.moy, h = c.H * r;
  const { ids, W, H, d } = c, R = HGLOW[0], G2 = HGLOW[1], B2 = HGLOW[2];   /* one alpha per row (it depends on y alone): a row loop, not a call per pixel */
  for (let y = 0; y < H; y++) { const f = Math.min(1, Math.max(0, (y - y0) / h)), a = f * f * k; if (a <= .01) continue;
    for (let x = 0, i = y * W; x < W; x++, i++) { if (ids[i] !== -1) continue; const o = i * 4; d[o] += (R - d[o]) * a; d[o + 1] += (G2 - d[o + 1]) * a; d[o + 2] += (B2 - d[o + 2]) * a } }
}
/* Manhattanhenge: the sun goes down in the west-northwest, straight down the cross streets (subSun, below); faint rays
   cross open water at the street grid's angle (29 degrees from east-west). On the home screen the lower 40 % is kept
   free for the game card. */
const HSUN1 = [255, 100, 40], HSUN2 = [236, 84, 44], HSUN3 = [190, 52, 58], HRAY = [255, 200, 130];
const HRAY_DX = Math.cos(29 * RAD), HRAY_DY = Math.sin(29 * RAD);
/* every NYC map (the same in all three, so the theme looks the same): the sun goes down where it really does, over New Jersey, west-northwest of Midtown (azimuth 299
   degrees, AMNH). The disc may lie on the land outside the city (not an answer) or on water, never on a borough, a
   park, a line or a station (nor, on the other maps, a neighbourhood or district), its halo 5 px or more from all of
   these and from the labels: searched once per layout on the home mask along bearings 280 to 318 degrees from Midtown,
   8 px or more inside the safe box (clear of the header and the zoom buttons) and above the game card on the home
   screen, largest disc and the bearing nearest 299 first. Where none fits there is no disc, only the glow. */
const outsideF = f => !!f && !f.req && (!f.kind || f.kind === 'outside' || f.kind === 'rural');   /* land outside the city (New Jersey, Nassau, Westchester): no answer, no borough, park or line */
const SUNS_AT = new Map();   /* placements made (layout -> [x, y, r]): choosing the theme again, or a new layout seen before, costs nothing */
function subSun(P) {
  const { M, W, H, kH, home, top, right, dock, playing, L, feats } = P, bot = playing ? dock : Math.round(H * .4);
  const key = [L.key, W, H, kH, home.x, home.y, top, right, dock, playing ? 1 : 0, window.KM_LBLFONT ? window.KM_LBLFONT() : 16].join(',');
  if (SUNS_AT.has(key)) { const q = SUNS_AT.get(key); return q ? [sunItem([q[0], q[1]], q[2], kH, W + H, 'open')] : [] }
  const rMax = Math.max(6, Math.round(Math.min(W, H - top - bot) * .07)), rMin = Math.max(4, Math.round(rMax * .5)), e = 4, CL = 5;   /* e: the halo round the disc; CL: px more between the halo and anything the sun must not touch (the disc is 9 px or more from the shore of a place to name) */
  const x0 = 8, x1 = W - (playing ? right || 0 : 0) - 8, y0 = top + 8, y1 = H - bot - 8, keep = uiKeep(P, 6, false);   /* on the home screen the arrows are kept clear as boxes, not as a whole column */
  let q = null;
  if (x1 - x0 >= 2 * (rMin + e) && y1 - y0 >= 2 * (rMin + e)) {
    /* only the part of the window the search can reach is read from the mask (reading it rasterises mask tiles, the
       cost of the first choice): the wedge of bearings 280 to 318 degrees from Midtown, grown by the largest disc */
    const [mx, my] = L.P('', -73.985, 40.758), cxw = mx * kH - home.x, cyw = my * kH - home.y, gr = rMax + e + CL + 2;
    let wx0 = 1e9, wy0 = 1e9, wx1 = -1e9, wy1 = -1e9;
    for (let b = 280; b <= 318; b += 2) { const az = b * RAD, dx = Math.sin(az), dy = -Math.cos(az); for (const d of [20, W + H]) { const X = cxw + dx * d, Y = cyw + dy * d; wx0 = Math.min(wx0, X); wy0 = Math.min(wy0, Y); wx1 = Math.max(wx1, X); wy1 = Math.max(wy1, Y) } }
    const ax0 = Math.max(x0, Math.floor(wx0 - gr)), ay0 = Math.max(y0, Math.floor(wy0 - gr)), ax1 = Math.min(x1, Math.ceil(wx1 + gr)), ay1 = Math.min(y1, Math.ceil(wy1 + gr));
    if (ax1 - ax0 >= 2 * (rMin + e) && ay1 - ay0 >= 2 * (rMin + e)) {
      /* distance (chamfer, 3 per px) from every pixel of that box to the nearest pixel the sun must not cover: a place,
         a borough, park, line or station, or a label box (so the search below needs no test of the boxes) */
      const w = ax1 - ax0, h = ay1 - ay0, B = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const id = M.id(home.x + ax0 + x, home.y + ay0 + y), f = id >= 0 && feats[id]; B[y * w + x] = id === -1 || outsideF(f) ? 255 : 0 }
      for (const bx of keep) { const bx0 = Math.max(0, Math.floor(bx[0] - home.x - ax0)), by0 = Math.max(0, Math.floor(bx[1] - home.y - ay0)), bx1 = Math.min(w - 1, Math.ceil(bx[2] - home.x - ax0)), by1 = Math.min(h - 1, Math.ceil(bx[3] - home.y - ay0)); for (let y = by0; y <= by1; y++) if (bx1 >= bx0) B.fill(0, y * w + bx0, y * w + bx1 + 1) }
      chamfer34(B, w, h);
      const cx = cxw - ax0, cy = cyw - ay0;   /* Midtown, in box pixels */
      let best = -1e9;
      for (let b = 280; b <= 318; b += 2) {
        const az = b * RAD, dx = Math.sin(az), dy = -Math.cos(az);   /* screen: east is +x, north is -y */
        for (let d = 20; d < W + H; d += 2) {
          const x = Math.round(cx + dx * d), y = Math.round(cy + dy * d); if (x < 0 || y < 0 || x >= w || y >= h) continue;
          const r = Math.min(rMax, Math.floor(B[y * w + x] / 3 / 1.12) - e - CL); if (r < rMin || x - r - e < 0 || y - r - e < 0 || x + r + e >= w || y + r + e >= h) continue;
          const sc = r / rMax * 6 - Math.abs(b - 299) / 19 * 3 - d / (W + H);
          if (sc > best) { best = sc; q = [home.x + ax0 + x, home.y + ay0 + y, r] }
        }
      }
    }
  }
  if (SUNS_AT.size > 32) SUNS_AT.clear(); SUNS_AT.set(key, q);
  return q ? [sunItem([q[0], q[1]], q[2], kH, W + H, 'open')] : [];
}
/* the sun prop: a banded disc with a soft halo, and faint rays crossing open water at the street grid's angle */
function sunItem(p, r, kH, LR, surf) {
  return { id: 'hsun', kind: 'prop', surface: surf, sprite: boxSp(2 * r + 9, 2 * r + 9), m: [p[0] / kH, p[1] / kH], ax: r + 4, ay: r + 4, kmin: kH, ext: LR + 30, extra(X, Y, a, T, f, px) {
    const c = U.ctx(), cx = X + r + 4, cy = Y + r + 4, tt = still() ? 0 : T, om = openMask(), { ids, W: SW, H: SH } = c;
    for (let j = -2; j <= 2; j++) {   /* rays down the cross streets, on open water only */
      const ox = cx - HRAY_DY * j * 9, oy = cy + HRAY_DX * j * 9, a0 = (.14 + .05 * fsin(tt / 2200 + j)) * a;
      for (let t = r + 2; t < LR; t++) { const x = Math.round(ox + HRAY_DX * t), y = Math.round(oy + HRAY_DY * t); if (x >= SW || y >= SH) break; if (x < 0 || y < -1) continue;
        if (y < 0) { if (U.omAt(x, y) && U.idAt(x, y) === -1 && om[x] && ids[x] === -1) blend(x * 4, HRAY, a0 * .6); continue }   /* the row above the screen: its lower half shows */
        const i = y * SW + x; if (om[i] && ids[i] === -1) { blend(i * 4, HRAY, a0); if (y + 1 < SH && om[i + SW] && ids[i + SW] === -1) blend((i + SW) * 4, HRAY, a0 * .6) } }
    }
    U.setSurf(surf);
    for (let y = -r - 4; y <= r + 4; y++) for (let x = -r - 4; x <= r + 4; x++) {
      const q = x * x + y * y; if (q > (r + 4) * (r + 4)) continue;
      if (q <= r * r) { const band = y > r * .35 && ((y + (tt / 900 | 0)) & 3) === 0; px(cx + x, cy + y, band ? HSUN3 : y < 0 ? HSUN1 : HSUN2, a) } else px(cx + x, cy + y, HSUN2, .35 * a);
    }
  } };
}
const henge = th => ({ water: [mix(th.oc[1], HGLOW, .5), mix(th.oc[1], HRAY, .19)], fx: [HSUN2, HSUN1, HSUN3] });
/* The NYC region's themes are one scene each, drawn the same on the three maps (neighbourhoods, subway, historic
   districts), so a theme looks the same wherever it is chosen: the same water texture, props and sky. On the subway
   map (sub) the skyline stands only on water and on the land outside the city, never on a borough, a line or a station */
const skyline = (P, pal, sub) => cityFrames(sub ? Object.assign({}, P, { skyOutside: true }) : P, pal);
/* gulls circling over open water of the harbour (fliers on map paths, so they never cross a borough, a line or a
   station): authored spots (Upper Bay, Lower Bay, Jamaica Bay, the Hudson, the Narrows), each kept if, at the home
   view, it is in the safe box with room for the circle and the bird on open water all round */
const GULL_AT = [[-74.045, 40.672], [-74.03, 40.555], [-73.84, 40.605], [-74.02, 40.76], [-74.05, 40.61], [-73.95, 40.55], [-74.1, 40.52], [-73.99, 40.6]];
function harbourGulls(P, n, spr) {
  const { M, safe, kH, home, H, L, playing } = P, out = [], y1 = safe.y1, R = 3, need = R + 3;
  for (let g = 0; g < GULL_AT.length && out.length < n; g++) {
    const [mx, my] = L.P('', GULL_AT[g][0], GULL_AT[g][1]), X = Math.round(mx * kH), Y = Math.round(my * kH);
    if (X - need < safe.x0 || X + need > safe.x1 || Y - need < safe.y0 || Y + need > y1 || M.wd(X, Y) < 3 * need) continue;
    const rr = R / kH, ph = g * 2.1, sp = 1 / (2400 + g * 450), q = out.length;
    out.push({ id: 'gull' + q, kind: 'flier', sprite: T => spr[((T / (260 + q * 30)) | 0) & 1], ax: 2, ay: 1, kmin: kH,
      pos: T => { const a = T * sp + ph; return [mx + Math.cos(a) * rr, my + Math.sin(a) * rr * .6, Math.sin(a) > 0] } });
  }
  return out;
}
/* ice floes: small irregular plates (3 to 5 px wide, 2 or 3 high), a lit top edge and a dark underside where the plate
   lies on the water, fixed to the water away from the shores; whole or not at all, so a plate never reads as a stray
   snowflake. Glacial cyan, apart from the white city and the pale-blue snowy parks, cemeteries and airports (each
   ΔE 14 or more, so a plate never reads as a park or an islet) */
const FLOE = [[160, 226, 228], [196, 246, 246], [70, 104, 136]];   /* the plate, its lit top edge, its shadow on the water */
function floes(c) {
  const { W, H } = c, ok = (x, y) => U.idAt(x, y) === -1 && U.dAt(x, y) >= 12;   /* from the padded raster, so a plate half off the screen slides in whole */
  speckle(11, 88, (i, x, y, h, a) => {
    if (h > .45) return; const pw = 3 + ((h * 40) | 0) % 3, ph = 2 + (((h * 400) | 0) & 1), cut = ((h * 4000) | 0) & 3;
    for (let yy = 0; yy <= ph; yy++) for (let xx = 0; xx < pw; xx++) if (!ok(x + xx, y + yy)) return;
    for (let yy = 0; yy <= ph; yy++) for (let xx = 0; xx < pw; xx++) {
      if ((yy === 0 && ((cut & 1 && xx === 0) || (cut & 2 && xx === pw - 1))) || (yy >= ph - 1 && !(cut & 1) && xx === 0)) continue;   /* clipped corners: no two plates alike */
      if (yy === ph && xx === pw - 1) continue;   /* the shadow is a pixel shorter, offset under the plate */
      const X = x + xx, Y = y + yy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; blend((Y * W + X) * 4, FLOE[yy === ph ? 2 : yy === 0 ? 1 : 0], (yy === ph ? .7 : .9) * a);
    }
  }, 3, 6);
}
const NSHORE = [[255, 206, 120], [255, 226, 160], [255, 240, 200]];
const hengeAll = (pal, th) => Object.assign(henge(th), { sky: skyCols(pal), spark: skyLights(pal).concat([[255, 230, 170]]) });
for (const [key, sub] of [['nyc', false], ['nysub', true], ['nyhd', false]]) {
  const k = key === 'nyc' ? 'nyc' : key === 'nysub' ? 'sub' : 'hd';
  /* Harbor Day: sparkles, the Staten Island Ferry, the skyline by day, gulls circling over the harbour */
  S.define(k + 'day', { reach: 6, fields(c, D, T) { glints(c, D, T, .08, WHITE) },
    place(P) { const fe = ferryItem(P.L, P.fitLevel, true); return (fe ? [fe] : []).concat(skyline(P, DAY, sub), harbourGulls(P, 3, GULL)) },
    cols: () => ({ sky: skyCols(DAY), boat: FERRYC, spark: skyLights(DAY).concat([WHITE, FERRY.lut[102], [200, 210, 240]]), fly: [GULL[0].lut[120]] }) });
  /* Manhattanhenge: the glow, the skyline against it, the sun going down over New Jersey and its rays */
  S.define(k + 'henge', { reach: 12, fields(c, D, T) { glints(c, D, T, .05, [255, 230, 170]) },
    place(P) { return skyline(P, HENGE, sub).concat(subSun(P)) }, sky(c) { hengeGlow(c, .5) }, cols: th => hengeAll(HENGE, th) });
  /* First Snow: lights along the shore, a few ice floes, the skyline's windows, falling snow */
  S.define(k + 'snow', { reach: 12, fields(c, D, T) { shoreLights(c, D, T, .06, NSHORE, .6, !(c.view && c.view.z > 2)); floes(c) },
    place(P) { return skyline(P, NSNOW, sub) }, sky(c, T) { U.snowfall(T, 1 / 80, .85, 17, SNOW, 'open') },
    cols: th => ({ water: FLOE.map((c, j) => mix(th.oc[1], c, j === 2 ? .7 : .9)), sky: skyCols(NSNOW), spark: skyLights(NSNOW).concat(NSHORE, [SNOW]) }) });
}

/* ---------- Philippines: Parol Season (hanging star lanterns of the Christmas season over a night sea) ----------
   A parol: a five-pointed star in a ring (the common round "bilog" frame), two long tasselled tails, hung from a
   short string with a hook; the lit ones change colour slowly, like the lanterns of San Fernando, Pampanga. Each
   lantern is a prop on open water, searched once on the home view, clear of the others and of the place labels'
   anchors. */
const PAROL_C = [[255, 166, 24], [255, 96, 96], [110, 196, 255], [255, 140, 220], [140, 255, 170]];
/* the lantern body, drawn pixel by pixel (these rows are its source). A = the dark of the lantern's colour (the round
   frame and the star's outline; the star's five tips touch the frame, as on a parol's bamboo hoop), B = its colour,
   C = the lit centre. 21 x 21, centre (10, 10) */
const PAROL_ROWS = ['.....................', '.......AAAAAAA.......', '.....AA...A...AA.....', '....A....ABA....A....', '...A.....ABA.....A...', '..A......ABA......A..', '..A.....ABBBA.....A..',
  '.A...AAAABBBAAAA...A.', '.AAAABBBBBBBBBBBAAAA.', '.A...ABBBCCCBBBA...A.', '.A....ABBCCCBBA....A.', '.A.....ABCCCBA.....A.', '.A....ABBBBBBBA....A.', '.A....ABBBABBBA....A.',
  '..A..ABBBA.ABBBA..A..', '..A..ABBA...ABBA..A..', '...A.AAA.....AAA.A...', '....A...........A....', '.....AA.......AA.....', '.......AAAAAAA.......', '.....................'];
const PAROL = (() => {   /* the rows as offsets from the centre: fill (x, y, lit centre?) and the dark edge and ring */
  const fill = [], edge = []; PAROL_ROWS.forEach((row, y) => { for (let x = 0; x < row.length; x++) { const ch = row[x]; if (ch === 'A') edge.push(x - 10, y - 10); else if (ch !== '.') fill.push(x - 10, y - 10, ch === 'C' ? 1 : 0) } });
  return { fill: Int8Array.from(fill), edge: Int8Array.from(edge), tails: [[-4, 7], [4, 7]] };   /* tails hang from the two lower tips */
})();
const STRING2 = [128, 120, 106], STARLIT = [255, 244, 214], PAROL_MID = [255, 252, 230];
const PCOL = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];   /* this frame's lantern colour, its dark edge and its pale tassel tips (reused, no allocation) */
const PSTR = 8;   /* the string: a short stub with a hook above the ring */
const PTAIL = 18;   /* tail length below the lower tips (the ring's box ends 3 px below them) */
function parol(px, x, y, col, T, k, al) {
  const dk = PCOL[1], tip = PCOL[2]; for (let j = 0; j < 3; j++) { dk[j] = col[j] * .45; tip[j] = col[j] + (255 - col[j]) * .5 }
  for (let j = 0; j < PSTR - 1; j++) px(x, y - 10 - j, STRING2, al); px(x + 1, y - 9 - PSTR, STRING2, al); px(x + 1, y - 10 - PSTR, STRING2, al);   /* the string and its hook (a dim opaque cord) */
  const E = PAROL.edge; for (let j = 0; j < E.length; j += 2) px(x + E[j], y + E[j + 1], dk, al);
  const F = PAROL.fill; for (let j = 0; j < F.length; j += 3) px(x + F[j], y + F[j + 1], F[j + 2] ? PAROL_MID : col, al);
  PAROL.tails.forEach(([tx, ty], t) => { const sd = tx < 0 ? -1 : 1;   /* the buntot: two long 1 px streamers that splay a little and flutter out of step, a pale fringe at the end; every pixel opaque */
    for (let j = 0; j < PTAIL; j++) { const sw = Math.round(fsin(T / 650 + j * .32 + k + t * 2.3) * (.2 + j * .07) + sd * j * j / 130); px(x + tx + sw, y + ty + j, j < PTAIL - 4 ? col : tip, al) }
  });
}
const PAROL_AT = [[.8, .2], [.16, .32], [.72, .62], [.3, .74], [.5, .45]];
S.define('parol', {
  reach: 5,
  fields(c, D, T) { const ids = c.ids; speckle(9, 31, (i, x, y, h, a) => { if (ids[i] === -1 && D[i] >= 12) blend(i * 4, STARLIT, (.25 + .3 * (.5 + .5 * fsin(T / 700 + h * 1000))) * a) }) },   /* starlight on the water */
  place(P) {
    const { M, W, H, kH, home, safe, L, keep, findOpen } = P, out = [];
    /* keep-outs: every place's label anchor at the home view (a lantern never hangs over a name) */
    for (const f of L.feats) if (f.req && f.c) { const [mx, my] = L.P(f.id, f.c[0], f.c[1]), X = Math.round(mx * kH), Y = Math.round(my * kH); keep.push([X - 16, Y - 6, X + 16, Y + 6]) }
    const reg = { x0: safe.x0, y0: safe.y0 + 12 + PSTR, x1: safe.x1 - 8, y1: safe.y1 - 26 };
    for (let k = 0; k < PAROL_AT.length && out.length < 4; k++) {
      const at = findOpen(M, reg, [home.x + PAROL_AT[k][0] * W, home.y + PAROL_AT[k][1] * H], 13, keep, (x, y) => M.boxWater(x - 11, y - 11 - PSTR, 23, 39 + PSTR, 1));
      if (!at) continue; keep.push([at[0] - 12, at[1] - 24 - PSTR, at[0] + 12, at[1] + 42]);   /* strings at least 24 px apart sideways */
      out.push({ id: 'parol' + k, kind: 'prop', sprite: boxSp(23, 39 + PSTR), m: [at[0] / kH, at[1] / kH], ax: 11, ay: 11 + PSTR, kmin: kH, bob: T => Math.round(fsin(T / 1400 + k * 2)),
        extra(X, Y, a, T, f, px) {
          const ph = T / 1800 + k * 1.3, ci = (ph | 0) % PAROL_C.length, fr = (ph - (ph | 0)) * 1800, w = fr > 1500 ? (fr - 1500) / 300 : 0, A = PAROL_C[ci], B = PAROL_C[(ci + 1) % PAROL_C.length], col = PCOL[0];
          for (let j = 0; j < 3; j++) col[j] = A[j] + (B[j] - A[j]) * w;   /* a 300 ms cross-fade to the next colour */
          U.setSurf('water'); parol(px, X + 11, Y + 11 + PSTR, col, T, k, a);
        } });
    }
    return out;
  },
  cols: () => ({ fx: PAROL_C, spark: [STRING2, STARLIT, PAROL_MID] })
});

/* ---------- Philippines: Habagat (the southwest monsoon: steady rain on the sea) ----------
   The habagat blows from the west and southwest, so the rain drifts east (to the right) as it falls, and the rain
   squalls (the dark grey patches of heavier rain seen on the sea from above) drift slowly northeast with the wind.
   A squall is one flat darker tone of the sea in two ordered-dither steps on the map's own pixel grid (the pattern
   stays on the map; only the squall's edge moves), so the sea never shimmers. */
const RAIN = [196, 224, 224], SQUALL = [30, 46, 54], SQ_A = .42;
const SQ_B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];   /* 4x4 Bayer thresholds */
function squall(X, Y, d) {   /* 0..1 how deep in a squall the map pixel (X, Y) is at drift d (map px moved to the NE) */
  const x = X - d, y = Y + d * .6;
  const n = fsin(x * .052 + y * .028) + fsin(x * .019 - y * .061 + 2.1) + .55 * fsin((x + y) * .09 + 4.2);
  return n < .8 ? 0 : n > 1.4 ? 1 : (n - .8) / .6;
}
S.define('habagat', {
  reach: 4,
  fields(c, D, T) {   /* raindrop rings on spots fixed to the sea, a few new ones every 160 ms */
    const { ids, W } = c, slot = (still() ? 0 : T) / 160 | 0;
    speckle(8, 77, (i, x, y, h, a) => { if (U.idAt(x, y) !== -1 || U.dAt(x, y) < 9) return; const hk = (h * 1e6) | 0;
      for (let back = 0; back < 3; back++) { if (hash(hk, slot - back) >= .05) continue; const r = back + 1, al = (.4 - back * .12) * a; U.setSurf('water'); U.pxm(x - r, y, RAIN, al); U.pxm(x + r, y, RAIN, al); U.pxm(x, y - r, RAIN, al * .7); U.pxm(x, y + r, RAIN, al * .7) } }, 4, 4);
  },
  sky(c, T) {
    const d = Math.round((still() ? 0 : T) / 4000), mx = c.mox, my = c.moy;   /* 15 map px a minute */
    U.tint(SQUALL, 'water', (x, y) => { const X = x + mx, Y = y + my, v = squall(X, Y, d), q = v < .33 ? 0 : v < .8 ? 8 : 16; return q > SQ_B4[(Y & 3) * 4 + (X & 3)] ? SQ_A : 0 });   /* edge: half the pixels, core: all */
    U.rain(T, 1 / 110, RAIN, 5, 'open');
  },
  cols: th => ({ fx: [mix(th.oc[1], RAIN, .5), mix(th.oc[1], SQUALL, SQ_A)], coast: [mix(th.oc[0], SQUALL, SQ_A)] })   /* streaks are drawn at most half opaque */
});

/* ---------- Metro Manila: Laguna Dawn (mist on the lake, the low sun's reflection, egrets, bamboo fish pens) ---------- */
const MIST2 = [240, 242, 244], EGRET = [SP(['x...x', '.x.x.', '..x..'], { x: [255, 255, 255] }), SP(['.....', 'xx.xx', '..x..'], { x: [255, 255, 255] })];
const DSUN = [255, 140, 64], PENC = [96, 104, 120];
S.define('mnldawn', {
  place(P) {
    const { M, W, H, kH, home, safe, keep, findOpen } = P, out = [];
    /* the sunrise is out of view to the east; on open water its reflection lies as a few short bright streaks */
    const at = findOpen(M, safe, [home.x + W * .8, home.y + H * .3], 12, keep);
    if (at) out.push({ id: 'dsun', kind: 'prop', sprite: boxSp(19, 9), m: [at[0] / kH, at[1] / kH], ax: 9, ay: 4, kmin: kH, extra(X, Y, a, T, f, px) {
      const tt = still() ? 0 : T, sx = X + 9, sy = Y + 4; U.setSurf('water');
      for (let j = 0; j < 4; j++) { const w = 7 - j * 2 + Math.round(fsin(tt / 900 + j * 1.7)), y = sy + j * 2 - 3; for (let x = -w; x <= w; x++) if (((x + j) & 3) !== 3) px(sx + x, y, DSUN, (.65 - j * .08) * a) }
    } });
    return out.concat(fishPens(P, PENC, .75, null));
  },
  sky(c, T) {   /* mist bands drifting on the water: a tint fixed to the screen */
    const tt = still() ? 0 : T;
    const mx = c.mox, my = c.moy;   /* bands on the map's own rows, so they drift with the lake when it is dragged */
    U.tint(MIST2, 'water', (x, y) => { const X = x + mx, Y = y + my, base = .5 + .5 * fsin(Y * .2 + tt / 3500); if (base < .35) return 0; const a = (base - .35) * .45 * (.6 + .4 * fsin(X * .03 + Y * .07 + tt / 5000)); return a > .03 ? a : 0 });
    U.birds(T, EGRET, 3, 81, .1, .4);
  },
  cols: th => ({ coast: [mix(th.oc[1], MIST2, .29)], fx: [mix(th.oc[1], DSUN, .65)] })
});

/* ---------- Metro Manila: Bay Lights (the crowded anchorage at night: ships riding at anchor, lit) ----------
   Dozens of ships wait at anchor in Manila Bay with their deck lights on. Each one is drawn lying flat: a long,
   fairly light hull is the widest part, a short deckhouse sits aft, a row of warm deck lights runs along the hull
   and the anchor lights shine at bow and stern; the reflection is a broken horizontal shimmer under the hull
   (no vertical stem, so nothing reads as a cross). The anchorage is scattered (Poisson-disc samples in lon/lat,
   so the ships keep their places on the map), with a few longer tankers and both headings. Each ship shows from
   the zoom at which it sits wholly on open water and stands 12 px or more from the ships shown before it. */
const SHIP_H1 = [96, 102, 134], SHIP_H2 = [60, 64, 88], SHIP_SUP = [112, 112, 136];
const STARL = [220, 226, 255], DECK = [255, 214, 140], ALITE = [255, 248, 230], REFL = [255, 190, 110];
const BAYSHORE = [[255, 190, 100], [255, 214, 140], [255, 236, 190], [255, 176, 90]];
const ANCHORAGE = (() => {   /* [lon, lat, length, heading] ships, at least .02 degrees apart, inside the open bay (west of the city) */
  const r = rng(1571), out = [];
  for (let t = 0; t < 900 && out.length < 40; t++) {
    const lo = 120.6 + r() * .37, la = 14.43 + r() * .34;
    if (out.some(p => Math.hypot((p[0] - lo) * .97, p[1] - la) < .02)) continue;
    const big = r() < .25; out.push([lo, la, big ? 10 + (r() * 3 | 0) : 7 + (r() * 2 | 0), r() < .5 ? 1 : 0]);
  }
  return out;
})();
function ship(px, X, Y, len, fl, T, k, al) {   /* X, Y: the left end of the hull's top row */
  const at = q => X + (fl ? len - 1 - q : q);   /* q counted from the bow */
  for (let q = 0; q < len; q++) { px(X + q, Y, SHIP_H1, .95 * al); if (q > 0 && q < len - 1) px(X + q, Y + 1, SHIP_H2, .95 * al) }
  const sw = len > 9 ? 3 : 2; for (let q = len - 1 - sw; q < len - 1; q++) px(at(q), Y - 1, SHIP_SUP, .95 * al);   /* the deckhouse, aft and low */
  for (let q = 2; q < len - sw - 1; q += 2) px(at(q), Y, DECK, .75 * al);   /* deck lights along the hull */
  const on = hash(k, (T / 1300 | 0) + k) > .15; px(at(0), Y - 1, on ? ALITE : DECK, .9 * al); px(at(len - 2), Y - 2, ALITE, .7 * al);   /* anchor lights, bow and stern */
  const ph = still() ? 0 : (T / 420 | 0) + k;   /* the shimmer: short broken dashes on the water below, flickering */
  for (let q = 1; q < len - 1; q++) if (((q + ph) % 3) !== 0) px(X + q + ((ph >> 1) & 1), Y + 3, REFL, .22 * al);
}
S.define('mnlnight', {
  reach: 12,
  fields(c, D, T) {
    const ids = c.ids; speckle(10, 41, (i, x, y, h, a) => { if (ids[i] === -1 && D[i] >= 15) blend(i * 4, STARL, (.2 + .25 * (.5 + .5 * fsin(T / 800 + h * 1000))) * a) });
    shoreLights(c, D, T, .14, BAYSHORE, .85, true);
  },
  place({ L, fitLevel }) {
    const out = [], shown = [];
    ANCHORAGE.forEach(([lo, la, len, fl], k) => {
      const [mx, my] = L.P('', lo, la); let ks = fitLevel((Mk, kk) => { const X = Math.round(mx * kk) - (len >> 1), Y = Math.round(my * kk); return Mk.boxWater(X - 2, Y - 3, len + 4, 8, 0) && Mk.wd(X + (len >> 1), Y + 1) >= 15 }, 'anch' + k);
      if (!ks) return;
      for (const [ox, oy, ol, oks] of shown) { const d = Math.hypot(ox - mx, oy - my), need = (12 + (len + ol) / 4) / Math.max(d, 1e-9); if (need > ks && oks <= Math.max(ks, need)) ks = Math.max(ks, need) }   /* 12 px or more from every ship already shown at that zoom */
      shown.push([mx, my, len, ks]);
      out.push({ id: 'anch' + k, kind: 'prop', sprite: boxSp(len + 1, 7), m: [mx, my], ax: len >> 1, ay: 3, kmin: ks, extra(X, Y, a, T, f, px) { U.setSurf('water'); ship(px, X, Y + 3, len, fl, T, k, a) } });
    });
    return out;
  },
  cols: () => ({ fx: [SHIP_H1, SHIP_H2, SHIP_SUP], spark: [ALITE, DECK, REFL].concat(BAYSHORE), boat: [SHIP_H1, SHIP_SUP] })
});

/* ---------- Baguio: helpers shared by the themes ----------
   The map is landlocked and every barangay is playable, so the themes draw only on the surrounding towns (context
   land) and in the sky. cityGrid: once per layout (in place), a chamfer distance from the nearest barangay on a
   coarse grid of the map, read from a mask tile level (never from the screen), so an effect that depends on it is a
   function of the map position alone: rigid under a pan, the same however the view was reached, and untouched by a
   border pixel that the rasteriser places differently. */
function chamfer34(a, W, H) {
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
/* The grid is a Uint8Array: the chamfer saturates at 255 (85 grid cells, about 170-340 home px), harmless because every
   effect that reads it ends within 20 home px of the city. It is kept on the scene's state (U.st().cg), set by place,
   which runFlat always calls before fields and sky; Baguio is a flat map, so the globe path (where place would not run
   first) never sees these scenes, and a scene without a grid draws nothing that depends on it. */
function cityGrid(P) {
  const { L, kH, maskAt, feats } = P, kc = 2 ** (Math.floor(Math.log2(kH)) - 1), M = maskAt(kc), mu = 24 / kH;   /* a level at half the home scale or finer than a quarter; 24 home px round the city */
  const X0 = Math.floor((L.b[0] - mu) * kc), Y0 = Math.floor((L.b[1] - mu) * kc), w = Math.ceil((L.b[2] + mu) * kc) - X0 + 1, h = Math.ceil((L.b[3] + mu) * kc) - Y0 + 1, B = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const id = M.id(X0 + x, Y0 + y), f = id >= 0 && feats[id]; B[y * w + x] = f && f.req ? 0 : 255 }
  chamfer34(B, w, h);
  return { kc, X0, Y0, w, h, B, hp: kH / kc / 3 };   /* hp: home px per chamfer unit */
}
/* the distance (home px) from the city at each screen pixel, bilinear between grid points (smooth when zoomed in);
   0 on the city, 99 where the grid ends. A pixel's value depends on its map pixel (x + mox, y + moy) and the scale
   only, so after a pan (same scale, an integer shift) the cached buffer is shifted and only the strips that came in
   are worked out; a zoom works out the whole window. Nothing is allocated per frame. */
function cityDist(c, cache, cg) {
  const { W, H, k, mox, moy } = c, n = W * H;
  if (cache.cdv === c.rv && cache.cdg === cg && cache.cd && cache.cd.length === n) return cache.cd;
  let out = cache.cd; const fresh = !out || out.length !== n; if (fresh) out = cache.cd = new Float32Array(n);
  if (!cache.cgx || cache.cgx.length < W) cache.cgx = new Float32Array(W); if (!cache.cgy || cache.cgy.length < H) cache.cgy = new Float32Array(H);
  const f = cg.kc / k, gx = cache.cgx, gy = cache.cgy, { B, w, h, X0, Y0, hp } = cg;
  for (let x = 0; x < W; x++) gx[x] = (x + mox + .5) * f - X0 - .5; for (let y = 0; y < H; y++) gy[y] = (y + moy + .5) * f - Y0 - .5;
  const fill = (ya, yb, xa, xb) => {
    for (let y = ya; y < yb; y++) { const Y = gy[y], y0 = Math.floor(Y), ty = Y - y0, ok = y0 >= 0 && y0 + 1 < h;
      for (let x = xa, i = y * W + xa; x < xb; x++, i++) { const X = gx[x], x0 = Math.floor(X); if (!ok || x0 < 0 || x0 + 1 >= w) { out[i] = 99; continue }
        const tx = X - x0, o = y0 * w + x0, a = B[o] + (B[o + 1] - B[o]) * tx, b = B[o + w] + (B[o + w + 1] - B[o + w]) * tx; out[i] = (a + (b - a) * ty) * hp } }
  };
  const dx = mox - cache.cdx, dy = moy - cache.cdy;
  if (!fresh && cache.cdg === cg && cache.cdk === k && cache.cdW === W && Math.abs(dx) < W && Math.abs(dy) < H) {
    const xd0 = Math.max(0, -dx), len = W - Math.abs(dx);   /* new (x, y) = old (x + dx, y + dy) */
    if (dy >= 0) { for (let y = 0; y < H - dy; y++) out.copyWithin(y * W + xd0, (y + dy) * W + xd0 + dx, (y + dy) * W + xd0 + dx + len) }
    else { for (let y = H - 1; y >= -dy; y--) out.copyWithin(y * W + xd0, (y + dy) * W + xd0 + dx, (y + dy) * W + xd0 + dx + len) }
    const ya = dy > 0 ? H - dy : 0, yb = dy > 0 ? H : -dy;   /* rows that came in, then columns that came in on the other rows */
    if (dy) fill(ya, yb, 0, W);
    if (dx) { const r0 = dy > 0 ? 0 : -dy, r1 = dy > 0 ? H - dy : H; fill(r0, r1, dx > 0 ? W - dx : 0, dx > 0 ? W : -dx) }
  } else fill(0, H, 0, W);
  cache.cdv = c.rv; cache.cdg = cg; cache.cdk = k; cache.cdW = W; cache.cdx = mox; cache.cdy = moy; return out;
}
/* the same distance at one map pixel (X, Y) at scale k, for a pixel just off the screen */
function cdAt(cg, X, Y, k) {
  const f = cg.kc / k, gx = (X + .5) * f - cg.X0 - .5, gy = (Y + .5) * f - cg.Y0 - .5, x0 = Math.floor(gx), y0 = Math.floor(gy), { B, w, h } = cg;
  if (x0 < 0 || y0 < 0 || x0 + 1 >= w || y0 + 1 >= h) return 99;
  const tx = gx - x0, ty = gy - y0, o = y0 * w + x0, a = B[o] + (B[o + 1] - B[o]) * tx, b = B[o + w] + (B[o + w + 1] - B[o + w]) * tx; return (a + (b - a) * ty) * cg.hp;
}
/* 1 for each surrounding (context) feature id, made once per map */
function ctxFlags(c, cache) { if (cache.cf && cache.cfL === c.L) return cache.cf; const f = c.feats, m = new Uint8Array(f.length + 1); for (let i = 0; i < f.length; i++) m[i] = f[i] && !f[i].req ? 1 : 0; cache.cfL = c.L; return (cache.cf = m) }
/* the feature id of the town named nm (-9 if there is none), once per map */
function townId(c, cache, nm) { const key = 'tw' + nm; if (cache[key + 'L'] === c.L) return cache[key]; cache[key + 'L'] = c.L; const i = c.feats.findIndex(f => f && !f.req && f.name === nm); return (cache[key] = i < 0 ? -9 : i) }
/* the Benguet pine (Pinus kesiya): a tall, straight trunk bare of branches for about its lower half, and a full crown
   over the upper half, pyramidal when young and rounded with age, its branchlets horizontal to upcurved. Pixel art:
   the crown is clumps of needles in tiers (a light top, a dark underside, a highlight on each clump), widest at or
   below its middle and tapering into the trunk, which shows between the tiers; nothing hangs below the crown (a palm's
   fronds droop from the top: this is the shape to avoid, Baguio being pine highland in a country of lowland palms).
   Three mature trees (round, lopsided, tall and narrow) and one young, conical tree */
const BENGUET = pal => [
  SP(['..aah..', '.ahaaa.', '.AAAAa.', 'aahaaa.', 'aaaaaha', '.AAtAAA', '.aahaa.', '..AAA..', '...t...', '...t...', '...t...', '...T...'], pal),
  SP(['..aah..', '.aahaa.', '..AAAA.', '.aahaaa', 'aaaaaaa', '.AAAtAA', '..aah..', '...AA..', '...t...', '...t...', '...t...', '...T...'], pal),
  SP(['...a...', '..aha..', '..AAa..', '.aahaa.', '.aAAAa.', 'aahaaa.', '.AAtAa.', '..aha..', '..AAA..', '...t...', '...t...', '...t...', '...T...'], pal),
  SP(['..a..', '.aha.', '..A..', '.aha.', 'aahaa', '.AAA.', '..t..', '..T..'], pal)];

/* ---------- Baguio: Panagbenga (the flower festival, February into early March) ----------
   Panagbenga (Kankanaey, "season of blooming") runs from the first day of February into early March (2026: 1 February
   to 8 March);
   its symbol is the wild sunflower (Tithonia diversifolia), and its best-known event is the parade of floats covered
   in flowers. The hills are Benguet's pine country, not a meadow, and the wild sunflowers bloom mostly before the
   festival (October to late January) and have grown scarce on the hills: they are drawn as the festival's symbol,
   in a few thin drifts of small heads, not as hills turned yellow. Flower farms are in La Trinidad, which grows most
   of the country's cut flowers; a rare plot elsewhere. Petals drift over the towns, and at the home view one float of
   flowers, a big sunflower on top. No dancers or costumes (the street dance draws on Ibaloi dance, which is not ours
   to borrow as decoration). */
const SUNY = [255, 206, 40], SUNY2 = [240, 168, 20], SUNB = [120, 70, 30], STEMG = [56, 110, 40];
const SUNF2 = SP(['.y...', 'ybyy.', '.yyby', '.g.y.', '.g.g.'], { y: SUNY, b: SUNB, g: STEMG });
const PGP = { a: [36, 86, 56], A: [20, 58, 40], h: [66, 124, 96], t: [104, 76, 52], T: [80, 58, 42] };   /* pines a shade darker than the hills */
const PPINES = BENGUET(PGP);
/* a flower farm from above: one field of one kind of flower (roses, everlastings, chrysanthemums), planted in rows,
   the flowers dotted among their leaves, dark soil between the rows and a green field edge (not solid stripes, which
   read as a "≡" glyph or a flag) */
const SOIL = [92, 66, 46], LEAFE = [104, 156, 88], BEDC = [[246, 118, 170], [246, 226, 150], [255, 190, 52]];
const BEDS = BEDC.map(a => SP(['.LLLLLLL.', 'LaLaLaLaL', 'LsssssssL', 'LaLaLaLaL', 'LsssssssL', 'LaLaLaLaL', '.LLLLLLL.'], { a, L: LEAFE, s: SOIL }));
const PETALS = [[255, 170, 205], [255, 236, 120], [255, 250, 244]];
/* the drifts of wild sunflowers: a smooth noise in map units (the same hills on every screen and at every zoom) */
const driftAt = (mx, my) => { const s = 2 ** (U.st().lFloor + 3), u = mx * s, v = my * s; return fsin(u * .061 + v * .023) + fsin(v * .067 - u * .031 + 1.7) * .8 + fsin((u - v) * .13 + .4) * .35 };
/* the float (side view): a big sunflower and a pink bloom on a deck heaped with rows of flowers, a leafy skirt. It is a
   home-view emblem of the festival, placed wherever it fits on the surrounding towns; it does not say where the parade
   runs (through the city's streets, Session Road, not La Trinidad) */
const FLOAT_ROWS = [
  '.....yyy..................',
  '....yyyyy.................',
  '...yyybyyy..........ppp...',
  '...yybbbyy.........pppPp..',
  '...yyybyyy.........ppPPp..',
  '....yyyyy...........ppp...',
  '.....yyy.............g....',
  '......g.....g.......gg....',
  '...PwPwPwPwPwPwPwPwPwPw...',
  '..PPPPPPPPPPPPPPPPPPPPPP..',
  '.yoyoyoyoyoyoyoyoyoyoyoyo.',
  '.wpwpwpwpwpwpwpwpwpwpwpwp.',
  'gGgGgGgGgGgGgGgGgGgGgGgGgG',
  '...kkk..............kkk...',
  '...kkk..............kkk...'];
const FLOAT_PAL = { y: SUNY, b: SUNB, p: [246, 118, 170], P: [250, 160, 200], g: STEMG, G: [34, 84, 34], w: [246, 226, 150], o: [255, 190, 52], k: [50, 44, 40] };
const FLOAT = SP(FLOAT_ROWS, FLOAT_PAL), FLOAT2 = SP(FLOAT_ROWS.flatMap(r => { const d = r.replace(/./g, ch => ch + ch); return [d, d] }), FLOAT_PAL);   /* twice the size on a phone's home screen */
/* boxes (home-scale canonical px, as the home mask) that a decoration found at the home view keeps clear of: the
   label of every surrounding place (names that are always shown) with a margin, and on the home screen the arrows to
   the next and previous game and their captions (read from the page once per layout: placement runs only when the
   layout changes). reqToo: the places' own labels as well (they show once named) */
function uiKeep(P, margin, reqToo) {
  const { kH, home, L } = P, c = U.ctx(), css = c && c.css || 1, F = (window.KM_LBLFONT ? window.KM_LBLFONT() : 16) * css, keep = [];
  for (const f of L.feats) {
    if (!f || !f.pc || !f.name || (f.req && !reqToo) || (!f.req && L.key === 'nysub')) continue;   /* the subway map draws its own labels, none for the land round it */
    const t = f.req ? f.name : window.KM_CTXLABEL ? window.KM_CTXLABEL(f, L) : f.name; if (!t) continue;   /* a surrounding place without a label keeps nothing clear */
    const X = f.pc[0] * kH, Y = f.pc[1] * kH, hw = t.length * F * .3 + F * .4 + margin, hh = F * .7 + margin; keep.push([X - hw, Y - hh, X + hw, Y + hh]);
  }
  const cv = typeof document !== 'undefined' && document.getElementById('pc'), cr = cv && cv.getBoundingClientRect();
  if (cr && cr.width) for (const id of ['prev', 'prevcap', 'next', 'nextcap']) {
    const e = document.getElementById(id), r = e && e.getBoundingClientRect(); if (!r || !r.width || !r.height) continue;
    keep.push([home.x + (r.left - cr.left) * css - margin, home.y + (r.top - cr.top) * css - margin, home.x + (r.right - cr.left) * css + margin, home.y + (r.bottom - cr.top) * css + margin]);
  }
  return keep;
}
/* a frame at the home view: on the surrounding towns, 6 px or more inside the safe box (header, panel, zoom buttons,
   the home screen's arrows), 10 px or more from every place's label, searched from the top right (the bottom left is
   where the answer panel and the arrows' captions are) */
function floatFrame(P) {
  const { M, W, H, home, safe, feats, left, playing } = P, sp = !playing && W < 260 ? FLOAT2 : FLOAT, w = sp.w, h = sp.h, keep = uiKeep(P, 10, true);
  const x0 = Math.max(safe.x0, home.x + (left || 0)) + 6, x1 = safe.x1 - 6 - w, y0 = safe.y0 + 6, y1 = safe.y1 - 6 - h;
  for (let y = y0; y <= y1; y += 2) for (let x = x1; x >= x0; x -= 2) {
    if (keep.some(b => x <= b[2] && x + w >= b[0] && y <= b[3] && y + h >= b[1])) continue;
    if (M.boxCtx(x - 3, y - 3, w + 6, h + 6, false, feats)) return [{ id: 'float', kind: 'frame', surface: 'ctx', sprite: sp, x: x - home.x, y: y - home.y }];
  }
  return [];
}
/* the flower farms keep 6 px clear of every label, of the header and of the float at the home view (home-scale px, as uiKeep): the
   boxes are made by place, on the scene's state with the town whose farms are drawn, and the farms' scatter lists are
   made again (they are made once and kept, and depend on these boxes) */
function farmPlace(P, town, more) {
  const g = U.st(); g.farmTown = town; g.farmKeep = uiKeep(P, 6, true).concat([[P.home.x - 8, P.home.y - 8, P.home.x + P.W + 8, P.safe.y0 + 6]], more || []);
  for (const key in g.lists) if (key.includes('|farms|')) delete g.lists[key];
}
const farmAvoid = (mx, my, r, f) => {
  const g = U.st(); if (!f || (f.name !== g.farmTown && hash(Math.round(mx * 4096), Math.round(my * 4096)) > .08)) return true;   /* La Trinidad; a rare plot elsewhere */
  const kH = g.kH, x = mx * kH, y = my * kH, rr = r * kH; return !!g.farmKeep && g.farmKeep.some(b => x + rr >= b[0] && x - rr <= b[2] && y + rr >= b[1] && y - rr <= b[3]);
};
/* the drifts: small heads (3 x 3) on a 4 px lattice of the map's pixel grid at the current scale, close together in a
   drift's middle and thinning out to its edge. Each 64 px tile's list of heads is made once per scale and kept (a
   pan only makes the tiles that come in); a head is drawn whole, and only where all five of its pixels are on the
   surrounding towns */
const DT = 64, DHEAD = [[0, -1], [-1, 0], [0, 0], [1, 0], [0, 1]], DCOL = [[SUNY, SUNB], [SUNY2, SUNB]];
function driftTile(k, tx, ty) {
  const out = [];
  for (let gy = 0; gy < DT; gy += 4) for (let gx = 0; gx < DT; gx += 4) {
    const X = tx * DT + gx, Y = ty * DT + gy, h = hash(X * 3 + 7, Y * 5 + 11), x = X + ((h * 3) | 0) - 1, y = Y + ((h * 31 % 1 * 3) | 0) - 1;   /* a jitter of a pixel either way */
    const n = driftAt(x / k, y / k); if (n < 1.2) continue;
    if (hash(x * 7 + 1, y * 13 + 3) > .2 + Math.min(1, (n - 1.2) * 1.4) * .75) continue;
    out.push(x, y, h * 17 % 1 < .8 ? 0 : 1);
  }
  return Int32Array.from(out);
}
function drifts(c, cache) {
  const { ids, W, H, k, mox, moy, d } = c, cf = ctxFlags(c, cache);
  if (cache.dk !== k || !cache.dm) { cache.dm = new Map(); cache.dk = k }   /* lists for this scale only */
  const m = cache.dm; if (m.size > 600) m.clear();
  const ok = (x, y) => { const id = x >= 0 && y >= 0 && x < W && y < H ? ids[y * W + x] : U.idAt(x, y); return id >= 0 && cf[id] === 1 };
  for (let ty = Math.floor((moy - 2) / DT); ty <= Math.floor((moy + H + 1) / DT); ty++) for (let tx = Math.floor((mox - 2) / DT); tx <= Math.floor((mox + W + 1) / DT); tx++) {
    const key = tx + ',' + ty; let L = m.get(key); if (!L) m.set(key, L = driftTile(k, tx, ty));
    for (let q = 0; q < L.length; q += 3) {
      const x = L[q] - mox, y = L[q + 1] - moy; if (x < -1 || y < -1 || x > W || y > H) continue;
      let all = true; for (const [ox, oy] of DHEAD) if (!ok(x + ox, y + oy)) { all = false; break } if (!all) continue;
      const cc = DCOL[L[q + 2]]; for (const [ox, oy] of DHEAD) { const X = x + ox, Y = y + oy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const o = (Y * W + X) * 4, col = ox || oy ? cc[0] : cc[1]; d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2] }
    }
  }
}
S.define('bagbloom', {
  fields(c, D, T, cache) { drifts(c, cache) },
  place(P) { const fl = floatFrame(P); farmPlace(P, 'La Trinidad', fl.map(f => [P.home.x + f.x - 4, P.home.y + f.y - 4, P.home.x + f.x + f.sprite.w + 4, P.home.y + f.y + f.sprite.h + 4])); return fl },
  /* scatter: each tile's list is made once and kept, items stand on whole map cells */
  scatter: [
    { id: 'farms', cell: 16, surface: 'ctx', kinds: BEDS.map(b => kind(b, 1, true)), pick: h => h < .5 ? ((h * 1000) | 0) % 3 : -1, avoid: farmAvoid },
    { id: 'bloom', cell: 9, jit: 2, surface: 'ctx', kinds: [kind(SUNF2, 1, true)].concat(PPINES.map(p => kind(p, 1, true))), pick: h => h > .86 ? -1 : h < .16 ? 0 : 1 + ((h * 1000) | 0) % 4 }
  ],
  sky(c, T) { U.snowfall(T, 1 / 700, .8, 37, PETALS[0], 'ctx'); U.snowfall(T, 1 / 900, .8, 41, PETALS[1], 'ctx'); U.snowfall(T, 1 / 1100, .75, 43, PETALS[2], 'ctx') },   /* petals on the breeze, over the towns only */
  cols: () => ({ ctx: [SUNY, SUNY2, SUNB, STEMG, SOIL, LEAFE].concat(Object.values(PGP), BEDC, Object.values(FLOAT_PAL)), spark: PETALS })
});

/* ---------- Baguio: Fog Season (the rainy months, June to October) ----------
   Baguio is one of the wettest places in the country, and in the rainy season fog settles so thick on its hills that
   it is "like walking on clouds". City of Pines (the original look) already has pines and morning mist puffs; this
   theme is the wet season itself: a dark, rain-soaked palette, a dense stand of tall Benguet pines, low banks of fog
   lying across the hills and drifting slowly east (pixel art: four steps of fog, ordered-dithered on the map's pixel
   grid, thinning out near the city so its edge always sits on dark pines), and a fine drizzle. The barangays stay
   clear. */
const FGP = { a: [34, 66, 58], A: [18, 42, 40], h: [50, 92, 86], t: [96, 72, 56], T: [72, 54, 44] };   /* darker than the hills, so a pine shows its whole crown */
const FPINES = BENGUET(FGP);
const FOG = [226, 232, 236], DRIZ = [200, 214, 224], FOGA = [0, .12, .23, .34, .45];
S.define('bagfog', {
  place(P) { U.st().cg = cityGrid(P); return [] },
  scatter: [{ id: 'fpines', cell: 7, jit: 2, surface: 'ctx', kinds: FPINES.map(p => kind(p, 0, true)), pick: h => h > .8 ? -1 : h < .22 ? 0 : h < .4 ? 1 : h < .56 ? 2 : 3 }],   /* about 30 % young trees; jit: a stand, not rows */
  sky(c, T) {
    const g = U.st(), cg = g.cg, tt = still() ? 0 : T, mx = c.mox, my = c.moy, k = c.k, q = (g.kH || k) / k, sh = g.sh;   /* home-scale pixels per screen pixel */
    /* the amount of fog, smooth, worked out once per 2 x 2 block of the map's pixel grid (X >> 1, Y >> 1): banks lying
       across the hills, broken into lengths, drifting east */
    const bx0 = mx >> 1, by0 = my >> 1, bw = ((mx + c.W - 1) >> 1) - bx0 + 1, bh = ((my + c.H - 1) >> 1) - by0 + 1, n = bw * bh;
    const A = sh.fogA && sh.fogA.length >= n ? sh.fogA : (sh.fogA = new Float32Array(n)), dr = tt / 260;
    for (let j = 0; j < bh; j++) { const v = ((by0 + j) * 2 + .5) * q; for (let i = 0; i < bw; i++) {
      const u = ((bx0 + i) * 2 + .5) * q - dr, a1 = .5 + .5 * fsin(v * .085 + fsin(u * .026 + 2) * 1.9 + fsin(u * .0105 + .7) * 2.4), a2 = .5 + .5 * fsin(v * .061 - u * .022 + fsin(u * .019 + v * .013) * 2.1 + .9);
      const b = .5 + .5 * fsin(u * .047 + v * .021 + 1.3 + fsin(v * .03) * 1.5), cc = .5 + .5 * fsin(u * .013 - v * .043 + 3.1);
      const a = Math.max(a1 * (.35 + .65 * b), a2 * (.35 + .65 * (1 - b))) * (.5 + .5 * cc); A[j * bw + i] = a > .4 ? Math.min(1, (a - .4) * 2.67) : 0 } }
    const { ids, W, H } = c, cf = ctxFlags(c, sh), RD = cg ? cityDist(c, sh, cg) : null;
    for (let y = 0, i = 0; y < H; y++) { const Y = y + my, row = ((Y >> 1) - by0) * bw - bx0, by = (Y & 3) * 4;
      for (let x = 0; x < W; x++, i++) { let a = A[row + ((x + mx) >> 1)]; if (a <= 0) continue; const id = ids[i]; if (id < 0 || !cf[id]) continue;
        if (RD) { const r = RD[i]; if (r < 8) { if (r <= 2) continue; a *= (r - 2) / 6 } }   /* thinning out within 8 home px of the city */
        const lv = (a * 4 + BY[by + ((x + mx) & 3)] - .5) | 0; if (lv > 0) blend(i * 4, FOG, FOGA[lv > 4 ? 4 : lv]) } }   /* four steps, ordered-dithered on the map's grid */
    U.rain(T, 1 / 240, DRIZ, 53, 'ctx');
  },
  cols: th => ({ ctx: [FGP.a, FGP.A, FGP.h, FGP.t, FGP.T, mix(th.ctx, FOG, .45), mix(FGP.a, FOG, .45)], spark: [DRIZ] })   /* the fog at its thickest */
});

/* ---------- Baguio: Hillside Lights (nightfall) ----------
   "tiny lights flicker on one after another from the houses that sits on across Baguio City's hills" (Lakad
   Pilipinas, quoted as written). The barangays are what you name, so the city's own lights are drawn as the city itself: its
   unnamed land is a warm lamplit amber, one even colour that follows no barangay border, and that glow spills onto the
   hills along its edge (dithered steps from the border pixel out). Around it the neighbouring towns, drawn as
   settlements, not a starfield: each town a compact cluster of lit windows in pairs (houses) over a faint warm glow on
   the ground, steady (only the slopes facing the city twinkle a little); thickest in La Trinidad, the valley town
   against the city's northern edge (part of Metro Baguio, about 2,000 people per km²), small hamlets in Tuba, Itogon and
   further out (about 130 to 170 per km²), and a lone house now and then. Warm lights only (no blue-white star colour)
   away from the city. */
const GLOWR = 10, GLOWA = [.42, .3, .19, .09], NEAR_LT = [.95, .8, .6, .42], NEAR_O = [.55, .38, .22, .12];   /* the city's glow on the hills: 10 home px wide, four steps */
const HL = [[255, 214, 140], [255, 196, 110], [255, 236, 196], [236, 240, 255]], HGLOW2 = [255, 150, 60], POOLA = [0, .08, .15];
/* the towns, found once per layout on the home mask: [u, v (home px), radius (home px), seed] for each cell (13 home px
   in La Trinidad, 19 elsewhere) whose town centre lies on a surrounding town's land, more than 12 home px from the city */
function hillTowns(P, cg) {
  const { M, L, kH, feats } = P, lt = feats.findIndex(f => f && !f.req && f.name === 'La Trinidad'), out = [];
  const X0 = L.b[0] * kH - 40, Y0 = L.b[1] * kH - 40, X1 = L.b[2] * kH + 40, Y1 = L.b[3] * kH + 40;
  for (const cs of [13, 19]) for (let cy = Math.floor(Y0 / cs); cy * cs < Y1; cy++) for (let cx = Math.floor(X0 / cs); cx * cs < X1; cx++) {
    const cl = hash(cx * 7 + 3, cy * 13 + 1), inLT = cs === 13; if (cl <= (inLT ? .42 : .7)) continue;
    const u = (cx + .5) * cs + (hash(cx, cy * 3 + 9) - .5) * cs * .4, v = (cy + .5) * cs + (hash(cx * 5 + 2, cy) - .5) * cs * .4, id = M.id(Math.round(u), Math.round(v));
    if (id < 0 || !feats[id] || feats[id].req || (id === lt) !== inLT || cdAt(cg, u, v, kH) < 12) continue;
    out.push(u, v, (inLT ? 3.5 : 2.5) + (cl - .5) * (inLT ? 7 : 5), hash(cx * 11 + cs, cy * 17 + 5));
  }
  return Float32Array.from(out);
}
S.define('baglights', {
  place(P) { const g = U.st(); g.cg = cityGrid(P); g.towns = hillTowns(P, g.cg); return [] },
  fields(c, D, T, cache) {
    const g = U.st(), cg = g.cg; if (!cg) return;
    const { ids, W, H, k, mox, moy } = c, cf = ctxFlags(c, cache), RD = cityDist(c, cache, cg), tt = still() ? 0 : T, lt = townId(c, cache, 'La Trinidad'), kH = g.kH || k, f = k / kH;
    const onCtx = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= H) return -1; const i = y * W + x, id = ids[i]; return id >= 0 && cf[id] ? i : -1 };
    for (let y = 0, i = 0; y < H; y++) { const by = ((y + moy) & 3) * 4;   /* the glow: the town test first, then the distance; no gap at the border (the first step starts on it) */
      for (let x = 0; x < W; x++, i++) { const id = ids[i]; if (id < 0 || !cf[id]) continue; const r = RD[i]; if (r >= GLOWR) continue;
        const s = (r / GLOWR * 4 + BY[by + ((x + mox) & 3)] - .5) | 0; if (s < 4) blend(i * 4, HGLOW2, GLOWA[s < 0 ? 0 : s]) } }
    /* the towns: a faint warm glow on the ground (two dithered steps), then lit houses on the map's home-px grid,
       densest at the town's heart (a pair of windows once zoomed in). Every pixel is a function of its map position: rigid under a pan,
       and a town spreads out (never pops) as the map is zoomed */
    const tw = g.towns || EMPTYF;
    for (let q = 0; q < tw.length; q += 4) {
      const u = tw[q], v = tw[q + 1], rad = tw[q + 2], sd = tw[q + 3], R = rad + 3, sx = u * f - mox, sy = v * f - moy, Rs = R * f + 1;
      if (sx + Rs < -1 || sy + Rs < -1 || sx - Rs > W || sy - Rs > H) continue;
      for (let y = Math.max(0, Math.floor(sy - Rs)); y <= Math.min(H - 1, Math.ceil(sy + Rs)); y++) { const by = ((y + moy) & 3) * 4;
        for (let x = Math.max(0, Math.floor(sx - Rs)); x <= Math.min(W - 1, Math.ceil(sx + Rs)); x++) {
          const dh = Math.hypot(x + .5 - sx, y + .5 - sy) / f; if (dh >= R) continue; const i = y * W + x, id = ids[i]; if (id < 0 || !cf[id]) continue;
          const lv = ((1 - dh / R) * 2.4 + BY[by + ((x + mox) & 3)] - .5) | 0; if (lv > 0) blend(i * 4, HGLOW2, POOLA[lv > 2 ? 2 : lv]) } }
      for (let hv = Math.floor(v - rad); hv <= v + rad; hv++) for (let hu = Math.floor(u - rad); hu <= u + rad; hu++) {   /* houses on the map's home-px grid */
        const dh = Math.hypot(hu + .5 - u, hv + .5 - v); if (dh >= rad) continue;
        const h = hash(hu * 31 + 7, hv * 17 + ((sd * 1000) | 0)); if (h > .58 - dh / rad * .46) continue;   /* a dense heart, thinning to the town's edge */
        const x = Math.round(hu * f) - mox, y = Math.round(hv * f) - moy, col = HL[((h * 977) | 0) % 3], al = h * 7 % 1 < .3 ? .7 : .95;
        let j = onCtx(x, y); if (j >= 0) blend(j * 4, col, al); if (f >= 2) { j = onCtx(x + 1, y); if (j >= 0) blend(j * 4, col, al * .8) }   /* zoomed in, a house shows as a pair of windows */
      }
    }
    /* the slopes facing the city: a carpet of houses, much denser in La Trinidad; further out, a lone house now and then */
    speckle(3, 61, (i, x, y, h, a) => {   /* pad 1: a house whose first window is just off the screen still shows its second */
      const id = i >= 0 ? ids[i] : U.idAt(x, y); if (id < 0 || !cf[id]) return;
      const r = i >= 0 ? RD[i] : cdAt(cg, x + mox, y + moy, k), inLT = id === lt, p = r < 12 ? (inLT ? NEAR_LT : NEAR_O)[(r / 3) | 0] : inLT ? .008 : .002;
      if (h * 3.3 % 1 > p) return;
      const hc = hash((h * 1e6) | 0, 17), near = r < 12, col = near && hc > .93 ? HL[3] : HL[(hc * 37 | 0) % 3];   /* a rare cool street light, near the city only */
      const al = (near && hc > .83 ? .6 + .4 * (.55 + .45 * fsin(tt / (600 + hc * 900) + hc * 40)) : .92) * a;   /* about one in six near the city twinkles; the rest are steady */
      if (i >= 0) blend(i * 4, col, al);
      const x2 = hc > .6 ? x + 1 : x, y2 = hc > .6 ? y : y + 1, j = onCtx(x2, y2); if (j >= 0) blend(j * 4, col, al * .8);   /* a house: a pair of windows */
    }, 3, 1);
  },
  cols: th => ({ ctx: GLOWA.concat(POOLA.slice(1)).map(a => mix(th.ctx, HGLOW2, a)), spark: HL })
});
})();
