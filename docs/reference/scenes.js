/* Scenes written for the decoration framework (scene.js): Philippine islands, Baguio, NYC historic districts.
   The other games still use the old art.js scenes in this prototype. */
(() => {
'use strict';
const S = window.KM_SCENE, U = S.util, { SP, SPL, hash, clamp, BY, speckle, openMask } = U;
const PXD = new Uint8Array(256); for (let i = 0; i < 256; i++) PXD[i] = Math.round(i / 3);
const set = (d, o, c) => { d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2] };

/* ================= PHILIPPINES islands ================= */
const BANGKA = SP(['......r.......', '......ry......', '......ryy.....', '......ryyb....', '......ryybb...', '......ryybbb..', '......m.......', 'pppppppppppppp', '.h.wwwwwwwww.h', '..hhhhhhhhhh..', 'ff..........ff'],
  { r: [230, 50, 60], y: [255, 206, 50], b: [40, 90, 200], m: [90, 60, 40], p: [214, 190, 130], h: [120, 70, 40], w: [250, 250, 240], f: [214, 190, 130] });
const VINTA = SP(['..ry.......', '..rygb.....', '..rygbry...', '..rygbrygb.', '..rygbrygb.', '..rygbryg..', '....m......', 'khhhhhhhhhk', '.hhhhhhhhh.'],
  { r: [230, 40, 50], y: [255, 210, 30], g: [30, 170, 90], b: [30, 110, 220], m: [90, 60, 40], h: [110, 64, 36], k: [60, 36, 24] });
const PF_Y = [252, 209, 22], PF_INK = [176, 120, 0];
const STAR = ['...x...', '...x...', 'xxxxxxx', '.xxxxx.', '..xxx..', '.xx.xx.', 'xx...xx'];
/* the flag's sun (and, with stars, its three stars round it) as one sprite: 0 = gold, 1 = dark-gold outline */
function sunSprite(r, stars) {
  const m = new Map(), put = (X, Y) => m.set(Math.round(X) + ',' + Math.round(Y), 1), L = r * 2.2, Lm = r * 1.75;
  for (let q = 0; q < 8; q++) {
    const a0 = q * Math.PI / 4;
    { const ca = Math.cos(a0), sa = Math.sin(a0); for (let j = r - 1; j <= L; j += .5) { const ww = Math.max(.6, (1 - (j - r) / (L - r)) * r * .16); for (let o = -ww; o <= ww; o += .5) put(ca * j - sa * o, sa * j + ca * o) } }
    for (const da of [-.19, .19]) { const ca = Math.cos(a0 + da), sa = Math.sin(a0 + da); for (let j = r + 2; j <= Lm; j += .5) put(ca * j, sa * j) }
  }
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r) put(dx, dy);
  if (stars) for (let k = 0; k < 3; k++) { const an = -Math.PI / 2 + k * 2 * Math.PI / 3 + .3, x = Math.round(Math.cos(an) * r * 3.4) - 3, y = Math.round(Math.sin(an) * r * 3.4) - 3; STAR.forEach((row, yy) => { for (let xx = 0; xx < 7; xx++) if (row[xx] === 'x') put(x + xx, y + yy) }) }
  const list = [];
  for (const key of m.keys()) { const [x, y] = key.split(',').map(Number); list.push(x, y, 0); for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (!m.has((x + dx) + ',' + (y + dy))) list.push(x + dx, y + dy, 1) }
  const seen = new Set(), out = []; for (let k = 0; k < list.length; k += 3) { const kk = list[k] + ',' + list[k + 1]; if (list[k + 2] === 0 || !m.has(kk)) { if (list[k + 2] === 1 && seen.has(kk)) continue; seen.add(kk); out.push(list[k], list[k + 1], list[k + 2]) } }
  return SPL(out, [PF_Y, PF_INK]);
}
const PALM = (() => {
  const p = [], put = (x, y, k) => p.push(x, y, k), cx = 17, cy = 9;
  for (let j = 0; j < 34; j++) { const f = j / 33, x = Math.round(-3 + (cx + 3) * f + 6 * Math.sin(f * 3)), y = Math.round(44 - (44 - cy) * f); put(x, y, (j % 4) ? 0 : 1); put(x + 1, y, 0); if (f < .5) put(x + 2, y, (j % 4) ? 0 : 1) }
  const frond = (ang, len, droop) => { for (let j = 1; j <= len; j++) { const f = j / len, x = Math.round(cx + Math.cos(ang) * j), y = Math.round(cy + Math.sin(ang) * j + droop * f * f * len * .6); put(x, y, 2); if (f < .7) put(x, y + 1, 2); if (j > 2 && (j % 2) && f < .95) put(x, y + 2, 2) } };
  frond(-2.75, 16, .7); frond(-2.05, 11, .35); frond(-.55, 15, .75); frond(.2, 17, .9); frond(2.85, 14, .8); frond(-1.3, 9, .2); frond(1.05, 9, 1.1); frond(2.2, 9, 1);
  put(cx, cy + 2, 3); put(cx + 1, cy + 3, 3); put(cx - 1, cy + 3, 3); put(cx, cy + 3, 3);
  const q = []; for (let k = 0; k < p.length; k += 3) if (p[k] >= 0) q.push(p[k], p[k + 1], p[k + 2]);   /* the part on screen (it leans in from the left edge) */
  return SPL(q, [[96, 66, 40], [150, 110, 60], [20, 90, 70], [120, 74, 30]]);
})();
const PHI_RAMP = [[0, [72, 200, 208]], [2, [72, 200, 208]], [3, [48, 178, 204]], [4.4, [48, 178, 204]], [5.2, [30, 150, 192]], [7, [30, 150, 192]], [10, [20, 124, 176]], [22, [16, 100, 158]]];
(() => { const r = PHI_RAMP, last = r.length - 1; r.lo = []; r.hi = []; r.f = new Float32Array(256); for (let v = 0; v < 256; v++) { const pd = v / 3; let k = 0; while (k < last && r[k + 1][0] <= pd) k++; r.lo[v] = r[k][1]; r.hi[v] = r[Math.min(last, k + 1)][1]; r.f[v] = k < last ? (pd - r[k][0]) / (r[k + 1][0] - r[k][0]) : 0 } })();
const FISH = [14, 84, 120], WAKE = [240, 252, 250], CORAL = [[120, 200, 190], [200, 232, 220], [100, 180, 170]];
S.define('phi', {
  reach: 22,
  fields(c, D, T) {
    const { d, ids, W, H, mox, moy } = c, r = PHI_RAMP, gk = T / 300 | 0;
    /* sea colour by coast distance, dithered on the map's own pixel grid */
    for (let y = 0, i = 0; y < H; y++) { const by = ((y + moy) & 3) * 4; for (let x = 0; x < W; x++, i++) { if (ids[i] !== -1) continue; const v = D[i]; set(d, i * 4, r.f[v] > BY[by + ((x + mox) & 3)] ? r.hi[v] : r.lo[v]) } }
    speckle(9, 101, (i, x, y, h, a) => { if (ids[i] === -1 && h < .7) { const p = PXD[D[i]]; if (p >= 3 && p <= 4) set(d, i * 4, CORAL[(h * 40 | 0) % 3]) } });                 /* coral */
    speckle(9, 202, (i, x, y, h, a) => { if (ids[i] === -1 && D[i] > 24 && hash((h * 1e6) | 0, gk) < .036) set(d, i * 4, [255, 255, 255]) });                              /* sun glints, twinkling in place */
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) if (ids[i] === -1 && PXD[D[i]] === 2 && hash((x + mox) * 7919 + y + moy, gk >> 1) < .06) set(d, i * 4, [150, 224, 226]);   /* soft surf */
  },
  place({ M, safe, kH, W, H, L, findOpen, findLane, fitLevel, home, keep }) {
    const out = [], sr = Math.round(Math.min(W, H) * .045);
    /* the flag's sun in open sea at the upper right of the home view, with its stars if there is room for them */
    for (const stars of [true, false]) {
      const sp = sunSprite(sr, stars), need = Math.ceil(Math.max(sp.ox, sp.oy, sp.w - sp.ox, sp.h - sp.oy) * 1.12) + 2, at = findOpen(M, safe, [home.x + W * .76, home.y + H * .26], need, keep);
      if (at) { out.push({ id: 'sun', kind: 'prop', sprite: sp, m: [at[0] / kH, at[1] / kH], ax: sp.ox, ay: sp.oy, kmin: kH }); break }
    }
    /* the bangka sails a lane of open sea found once on the home view */
    const ln = findLane(M, { x0: safe.x0, x1: safe.x1, y0: home.y + Math.round(H * .35), y1: Math.min(safe.y1, home.y + Math.round(H * .9)) }, home.y + H * .64, BANGKA.w, BANGKA.h, BANGKA.w * 4, keep);
    if (ln) { const len = (ln.x1 - ln.x0 - BANGKA.w) / kH, per = len * kH * 2 / 9;
      out.push({ id: 'bangka', kind: 'mover', sprite: BANGKA, m: [0, 0], kmin: kH, ext: 12, pos(T) { const f = ((T / 1000 + .2 * per) % per) / per, back = f > .5; return [ln.x0 / kH + (back ? 2 - f * 2 : f * 2) * len, ln.y / kH, back] },
        extra(X, Y, a, T, back, px) { for (let j = 1; j < 7; j++) px(Math.round(back ? X + BANGKA.w + j * 1.6 : X - j * 1.6), Y + BANGKA.h - 1 + (j & 1), WAKE, (.55 - j * .07) * a) } }) }
    /* a vinta in the Sulu Sea: shown from the zoom at which it fits there */
    { const [vx, vy] = L.P('', 121.5, 6.5), kv = fitLevel((Mk, k) => Mk.boxWater(Math.round(vx * k) - 8, Math.round(vy * k) - 7, VINTA.w + 5, VINTA.h + 5, 1));
      if (kv) out.push({ id: 'vinta', kind: 'prop', sprite: VINTA, m: [vx, vy], ax: 5, ay: 4, kmin: kv, bob: T => Math.round(Math.sin(T / 700) * .6) }) }
    /* fish schools circling spots of deep water */
    for (let f = 0; f < 3; f++) { const at = findOpen(M, safe, [home.x + W * (.15 + hash(f, 3) * .7), home.y + H * (.2 + hash(f, 4) * .6)], 22, keep); if (!at) continue; const R = 8 + hash(f, 5) * 8;
      out.push({ id: 'fish' + f, kind: 'mover', sprite: SP(['.'], {}), m: [0, 0], kmin: kH, ext: 20, pos: () => [at[0] / kH, at[1] / kH, false],
        extra(X, Y, a, T, fl, px) { const an = T / (2600 + f * 500) + f * 2, dx = Math.cos(an + 1.6) > 0 ? 1 : -1; for (let j = 0; j < 5; j++) { const x = Math.round(X + Math.cos(an - j * .13) * R + (j & 1)), y = Math.round(Y + Math.sin(an - j * .13) * R * .6 + (j % 3 - 1)); px(x, y, FISH, .8 * a); px(x + dx, y, FISH, .5 * a) } } }) }
    /* a palm leaning in from the left edge: only where all of it is over the sea at the home view */
    if (H >= 140) { const py = 30 + (safe.y0 - home.y); let ok = true; for (let k = 0; k < PALM.p.length && ok; k += 3) if (M.wd(home.x + PALM.p[k], home.y + py + PALM.p[k + 1]) < 4) ok = false;
      if (ok) out.push({ id: 'palm', kind: 'frame', sprite: PALM, x: 0, y: py }) }
    return out;
  }
});

/* ================= BAGUIO ================= */
const BGP = { a: [62, 128, 90], A: [26, 80, 54], t: [92, 66, 44] };
const PINE = SP(['..a..', '.aAa.', '..A..', '.aAa.', 'aAAAa', '..t..'], BGP), PINE_S = SP(['.a.', 'aAa', 'AAA', '.t.'], BGP);
const BLOOM = [[255, 214, 70], [250, 150, 190], [255, 250, 240], [236, 96, 110], [196, 160, 245]], BLOOM_C = [150, 96, 40], MISTC = [240, 246, 244];
const BERRY = SP(['.lLl.', 'rRRRr', 'RyRRR', 'RRRyR', '.RRR.', '..R..'], { l: [120, 196, 110], L: [36, 110, 58], r: [244, 96, 108], R: [212, 38, 58], y: [255, 224, 130] });
const FIELD = SP(['LlLlLlLlLlL............', '.r..r..r..r............', 'lLlLlLlLlLl............', 'r..r..r..r.............', 'LlLlLlLlLlL............'], { l: [128, 190, 112], L: [58, 128, 72], r: [226, 44, 62] });
const kind = (sp, m, one) => ({ sp, w: sp.w, h: sp.h, cx: sp.w >> 1, cy: sp.h >> 1, m, one });
const TREES = [kind(PINE, 1, true), kind(PINE_S, 1, true)].concat(BLOOM.map(col => kind(SP(['.x.', 'xcx', '.x.'], { x: col, c: BLOOM_C }), 1, true)));
const MISTS = [[9, 2], [13, 2], [17, 3], [21, 3]].map(([rx, ry]) => ({ w: 2 * rx + 1, h: 2 * ry + 1, cx: rx, cy: ry, m: 3, one: false,
  draw(X, Y, a, T, h, px) { const ph = h * 40, sx = Math.round(Math.sin(T / 4300 + ph * 2) * 2), a0 = (.3 + .16 * Math.sin(T / 2600 + ph)) * a;
    for (let yy = -ry; yy <= ry; yy++) for (let xx = -rx; xx <= rx; xx++) { const e = (xx * xx) / (rx * rx) + (yy * yy) / (ry * ry); if (e > 1 || (e > .4 && BY[((yy + 64) & 3) * 4 + ((xx + 64) & 3)] < e - .3)) continue; px(X + rx + xx + sx, Y + ry + yy, MISTC, a0 * (1 - e * .45)) } } }));
let berryAt = null;
S.define('bag', {
  place({ L, fitLevel }) {
    const [bx, by] = L.P('', 120.582278, 16.452056), out = [];   /* La Trinidad Strawberry Farm */
    const kb = fitLevel((Mk, k) => { const X = Math.round(bx * k), Y = Math.round(by * k), f = L.feats[Mk.id(X, Y)]; return !!f && f.name === 'La Trinidad' && Mk.boxCtx(X - 10, Y - 6, 21, 12, true, L.feats) });
    berryAt = kb ? [bx, by, 14 / kb] : null;
    if (kb) out.push({ id: 'berry', kind: 'prop', surface: 'ctx', sprite: FIELD, m: [bx, by], ax: 8, ay: 3, kmin: kb, extra(X, Y, a, T, f, px, blit) { blit(BERRY, X + 12, Y - 2, a) } });
    return out;
  },
  scatter: [
    { id: 'trees', cell: 10, surface: 'ctx', kinds: TREES, pick: h => h > .86 ? -1 : h < .1 ? 2 + ((h * 1000 | 0) % 5) : h < .48 ? 0 : 1, avoid: (mx, my, r) => !!berryAt && Math.abs(mx - berryAt[0]) < berryAt[2] + r && Math.abs(my - berryAt[1]) < berryAt[2] * .6 + r },
    { id: 'mist', cell: 52, surface: 'ctx', kinds: MISTS, pick: h => h > .55 ? -1 : (h * 7.2) | 0 }
  ]
});

/* ================= NYC historic districts ================= */
const STEAMER = SP(['...kk..kk.....', '...kk..kk.....', '..wkkwwkkww...', '.wwwwwwwwwwww.', 'kkkkkkkkkkkkkk', '.kkkkwwwwkkkk.', '....kwkkwk....'], { k: [44, 32, 24], w: [222, 196, 150] });
const SMOKE = [170, 150, 120], LAMP = [255, 200, 110];
const rng = seed => { let s = (seed * 2654435761 >>> 0) % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647 };
/* the brownstone row: one sprite per house (0 body a, 1 body b, 2 lit window, 3 dark window, 4 cornice, 5 stoop, 6 lamp post, 7 flame) */
function brownstones(W) {
  const r = rng(77), out = []; let x = 1;
  while (x < W - 12) {
    const w = 9 + (r() * 3 | 0), h = 15 + (r() * 5 | 0), list = [];
    for (let xx = 0; xx < w; xx++) for (let y = 0; y < h; y++) {
      let k = hash(x + xx, y) < .5 ? 0 : 1;
      if (y === h - 1 || (y === h - 2 && (xx === 0 || xx === w - 1))) k = 4;
      else if (y >= 5 && y < h - 3 && (xx === 2 || xx === 4 || xx === 6) && (y - 5) % 4 < 2) k = hash(x + xx, y + 99) < .55 ? 2 : 3;
      else if (y === 4 && xx >= w - 3) k = 4; else if (y < 4 && xx >= w - 4 && xx - (w - 4) >= y) k = 5;
      list.push(xx, -y, k);
    }
    const lamp = r() < .5; if (lamp) { for (let y = 0; y < 5; y++) list.push(w, -y, 6); list.push(w, -5, 7) }
    out.push({ x, sp: SPL(list, [[96, 56, 42], [88, 52, 40], [255, 200, 110], [60, 38, 30], [130, 82, 60], [118, 74, 54], [30, 24, 20], [255, 224, 140]]) });
    x += w + 1;
  }
  return out;
}
S.define('nyhd', {
  reach: 8,
  fields(c, D) {
    const { d, ids, W, H, mox, moy } = c, om = openMask();
    for (let y = 0, i = 0; y < H; y++) { const Y = y + moy, hy = ((Y % 3) + 3) % 3 === 0, hs = Y >> 1; for (let x = 0; x < W; x++, i++) {   /* engraved water: hatch lines + water-lining, on the map's pixel grid */
      if (ids[i] !== -1) continue; const p = PXD[D[i]], o = i * 4; let r0 = 64, g0 = 86, b0 = 100;
      if (!om[i]) { r0 = 56; g0 = 76; b0 = 90 } else if (p === 1) { r0 = 40; g0 = 48; b0 = 56 } else if (p === 3 || p === 6) { r0 = 96; g0 = 120; b0 = 132 }
      else if (hy && ((((x + mox + hs) % 9) + 9) % 9) > 1) { r0 = 78; g0 = 100; b0 = 114 }
      d[o] = r0; d[o + 1] = g0; d[o + 2] = b0;
    } }
  },
  place({ M, safe, kH, W, H, findLane, home }) {
    const out = [], ln = findLane(M, { x0: safe.x0, x1: safe.x1, y0: home.y + Math.round(H * .45), y1: safe.y1 }, home.y + H - 32, STEAMER.w, STEAMER.h, STEAMER.w * 4);
    if (ln) { const len = (ln.x1 - ln.x0 - STEAMER.w) / kH, per = len * kH * 2 / 14;
      out.push({ id: 'steamer', kind: 'mover', sprite: STEAMER, m: [0, 0], kmin: kH, ext: 12, pos(T) { const f = ((T / 1000) % per) / per, back = f > .5; return [ln.x0 / kH + (back ? 2 - f * 2 : f * 2) * len, ln.y / kH, back] },
        extra(X, Y, a, T, back, px) { U.setSurf('any'); for (let j = 0; j < 4; j++) { const age = ((T / 450) + j) % 4, sx = Math.round(X + (back ? STEAMER.w - 4 + age * 2.2 : 3 - age * 2.2)), sy = Math.round(Y - 1 - age * 1.6); px(sx, sy, SMOKE, (.5 - age * .1) * a); px(sx + 1, sy, SMOKE, (.4 - age * .1) * a) } } }) }
    /* the brownstone row stands along the bottom of the home view: each house only where all of it is over water there */
    for (const b of brownstones(W)) { const sp = b.sp, x = b.x, y = H - sp.h; if (M.boxWater(home.x + x, home.y + y, sp.w, sp.h, 0)) out.push({ id: 'house' + x, kind: 'frame', sprite: sp, x, y }) }
    return out;
  }
});
})();
