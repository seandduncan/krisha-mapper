/* Krisha Mapper - the bench by the river (docs/easter_egg.md).

   A map spot (window.KM_SPOTS, see "map spots" in app.js): tiny hearts rise from one point of the New York City maps;
   opening it zooms into the point and dissolves the map into a pixel-art sunset seen from a park bench there.

   The picture is a pure function of its size and of the scene time T (seconds): frame(W, H, T). Nothing is kept
   between frames but caches, so any moment can be drawn on its own (tests and the reduced-motion stills use that).
   It is drawn on the same pixel lattice as the maps (the same CSS pixels per game pixel).

   Background geometry comes from map data: tools/egg_view.py casts rays from the bench over the shorelines the game
   is built from and prints VIEW below. Across the picture the bearing grows by 1 degree every `ppd` pixels (a
   cylindrical panorama); heights are elevation angles at the same scale. The foreground (bench, people, trees) is
   drawn larger than life, as a camera close behind the bench would have it. */
(() => {
'use strict';
const VIEW = {"at":[-73.94036,40.76758],"facing":300,"across":308,"island":[230.0,362.5,202],"sun":[275.8,279.2,282.7,286.3],"marks":{"lighthouse":[361.3,586],"octagon":[298.7,316],"gracie":[346.3,975],"e79_fdr":[298.7,628],"e87_fdr":[344.1,904],"qboro_manh":[239.1,1791],"qboro_island_w":[230.3,1668],"qboro_island_e":[218.5,1589],"qboro_queens":[205.0,1581],"tram_island":[225.8,1625],"park432":[256.0,2733]},"prof":[[230.0,739,2584,0],[232.5,649,2218,0],[235.0,572,1972,0],[237.5,513,1740,0],[240.0,465,1531,0],[242.5,427,1363,0],[245.0,400,1254,0],[247.5,378,1171,0],[250.0,359,1099,0],[252.5,342,1038,0],[255.0,327,985,0],[257.5,314,939,0],[260.0,303,897,0],[262.5,292,860,0],[265.0,282,828,0],[267.5,272,802,0],[270.0,264,780,0],[272.5,257,760,0],[275.0,250,745,0],[277.5,245,731,0],[280.0,240,720,0],[282.5,236,708,0],[285.0,232,696,0],[287.5,229,686,0],[290.0,226,677,0],[292.5,222,670,0],[295.0,218,664,0],[297.5,214,659,0],[300.0,211,656,0],[302.5,209,653,0],[305.0,207,653,0],[307.5,205,653,0],[310.0,204,653,0],[312.5,203,653,0],[315.0,202,654,0],[317.5,202,656,0],[320.0,202,660,0],[322.5,203,665,0],[325.0,203,671,0],[327.5,203,681,0],[330.0,203,694,0],[332.5,203,709,0],[335.0,204,725,0],[337.5,206,744,0],[340.0,209,767,0],[342.5,213,793,0],[345.0,225,824,0],[347.5,238,869,0],[350.0,253,930,0],[352.5,269,1318,0],[355.0,284,1834,0],[357.5,302,1882,0],[360.0,324,1934,0],[362.5,577,2033,0],[365.0,0,1391,0],[367.5,0,1424,0],[370.0,0,2750,0],[372.5,0,1824,0],[375.0,0,1774,0]]};
const U = window.KM_SCENE.util, { hash, rng, bay, clamp, smooth, mix } = U;
const RAD = Math.PI / 180, EYE = 3.5;   /* the eye of someone sitting on the esplanade, metres above the water */

/* ---------- the story, in seconds ---------- */
const TL = { glance: 3.4, turn: 4.3, lean: 5.0, kiss: 6.2, part: 8.8, back: 9.7, settle: 10.3, rest: 11.8, sunset: 15, dusk: 40, hold: 56 };
const phaseAt = T => T < TL.glance ? 'look' : T < TL.kiss ? 'turn' : T < TL.part ? 'kiss' : T < TL.sunset ? 'settle' : T < TL.dusk ? 'sunset' : 'dusk';
/* the light: 0 golden hour, 1 sunset, 2 dusk, 3 deep dusk */
const lightAt = T => T < 10 ? T * .012 : T < 26 ? .12 + (T - 10) / 16 * .88 : T < 40 ? 1 + (T - 26) / 14 : Math.min(3, 2 + (T - 40) / 14);
const sunAlt = T => 8.6 - T * .3;                                /* degrees above the horizon; on it at T = 28.7 */
const sunAz = alt => VIEW.sun[2] + (VIEW.sun[2] - VIEW.sun[0]) / 8 * -alt;   /* the April sun sets to the right as it sinks */

/* ---------- colours ---------- */
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const keys = (...a) => a.map(hex), at4 = (k, L) => { const i = Math.min(2, L | 0); return mix(k[i], k[i + 1], L - i) };
const SKY = [   /* zenith to horizon, at the four lights */
  keys('#4f73b0', '#3a4b8c', '#161c44', '#0b0f2c'),
  keys('#7f9cc6', '#6e5a9c', '#262b60', '#141a44'),
  keys('#c9c3c4', '#cf7790', '#4d3c7c', '#2a2a62'),
  keys('#f3cf94', '#f59a62', '#8f5282', '#56396f'),
  keys('#ffe09a', '#ffc866', '#d67a70', '#8f4f6c')];
const SKYPOS = [0, .34, .62, .84, 1];
const C_MAN = keys('#5d5a78', '#4b3f66', '#27254a', '#191a38'), C_FAR = keys('#a59aa6', '#a06f86', '#4a3b70', '#2b2a58');
const C_ISB = keys('#3d394b', '#33293f', '#1c1a33', '#131328'), C_IST = keys('#343c33', '#2a2832', '#171a2b', '#101223');
const C_SEA = keys('#b3a497', '#9d7c83', '#4e4a6c', '#34335c'), C_LH = keys('#d8d2cc', '#c9a3a0', '#6c688c', '#4a4a78');
const C_SUN = keys('#fffbe4', '#ffb35c', '#f0623e', '#f0623e'), C_CLD = keys('#ffe7bc', '#ff9f80', '#75548b', '#33305e');
const C_WIN = [hex('#ffd98a'), hex('#ffc46b'), hex('#fff0c4'), hex('#cfe4ff')];
const TINT = {   /* how the foreground takes the light: ground and bench, blossom, people */
  f: [[1, .96, .88], [.92, .76, .72], [.52, .5, .7], [.39, .4, .62]],
  b: [[1, .97, .95], [1, .82, .84], [.66, .55, .78], [.5, .45, .7]],
  p: [[1, .97, .92], [.95, .8, .77], [.63, .58, .78], [.5, .48, .7]] };
/* foreground materials: [colour, tint class] */
const MAT = {};
{ const m = (k, c, t) => { MAT[k] = Object.keys(MAT).length + 1; MATS.push([hex(c), t || 'f']) }; var MATS = [null];
  m('rail', '#221d2b'); m('railLit', '#6d5e66'); m('curb', '#a59c9c'); m('path', '#7f7887'); m('path2', '#746d7d'); m('pad', '#8d8590'); m('pad2', '#7b7381');
  m('grass', '#55734c'); m('grass2', '#47633f'); m('grass3', '#6b8a57'); m('shade', '#3d4d44');
  m('trunk', '#3a2a2c'); m('trunk2', '#57403a'); m('trunk3', '#8a6a58'); m('twig', '#33242b');
  m('bl1', '#a85d86', 'b'); m('bl2', '#dc8fb0', 'b'); m('bl3', '#f2b8cc', 'b'); m('bl4', '#fde3ea', 'b');
  m('slat', '#2c4a3d'); m('slat2', '#3b6350'); m('slatLit', '#7fa77f'); m('iron', '#1f1d27'); m('iron2', '#4a4653');
  /* her: long dark hair with brown lights, a brown coat */
  m('hair', '#2a1c20', 'p'); m('hair2', '#4a3028', 'p'); m('hair3', '#7a5136', 'p'); m('skin', '#dca985', 'p'); m('skin2', '#bb8562', 'p'); m('lips', '#b4565c', 'p');
  m('coat', '#7b5541', 'p'); m('coat2', '#5a3c2f', 'p'); m('coat3', '#a47657', 'p');
  /* him: short ginger hair and beard, a dark jacket */
  m('gin', '#c8773a', 'p'); m('gin2', '#9a5629', 'p'); m('gin3', '#e8a45e', 'p'); m('fair', '#f1c0a0', 'p'); m('fair2', '#d59c7e', 'p'); m('beard', '#b0663a', 'p');
  m('jack', '#3e4757', 'p'); m('jack2', '#2b313e', 'p'); m('jack3', '#66738a', 'p'); m('ink', '#1c1420', 'p');
  m('heart', '#ff5d8f', 'b'); m('heart2', '#ffc9da', 'b');
}

/* ---------- the layout of one picture size ---------- */
const LAYS = new Map();
function layout(W, H) {
  const key = W + 'x' + H; let L = LAYS.get(key); if (L) return L;
  if (LAYS.size > 3) LAYS.clear();
  const tall = H > W * 1.15, ppd = Math.max(2.4, W / 130), hy = Math.round(H * (tall ? .64 : .47)), cx = W >> 1;
  L = { W, H, tall, ppd, hy, cx, yb: hy + 38, yr: hy + 14, yw: hy + 33, key };
  L.X = az => cx + (az - VIEW.facing) * ppd; L.AZ = x => VIEW.facing + (x - cx) / ppd;
  L.up = (h, d) => Math.atan2(h - EYE, d) / RAD * ppd;   /* pixels above the horizon of something h metres high, d metres away */
  background(L); foreground(L); sky0(L);
  LAYS.set(key, L); return L;
}
/* distance to the first shore along a bearing: 1 the island, 2 Manhattan (VIEW.prof, every 2.5 degrees) */
function shore(az, col) {
  const P = VIEW.prof, f = (az - P[0][0]) / 2.5, i = clamp(Math.floor(f), 0, P.length - 2), a = P[i][col], b = P[i + 1][col];
  return !a || !b ? (f - i < .5 ? a : b) : a + (b - a) * clamp(f - i, 0, 1);
}

/* ---------- background: the far shore, as an index picture (0 sky) and a list of windows ---------- */
const B_FAR = 1, B_MAN = 2, B_ISB = 3, B_IST = 4, B_SEA = 5, B_LH = 6;
function background(L) {
  const { W, hy, ppd } = L, g = L.bg = new Uint8Array(W * (hy + 6)), wins = L.wins = [], top = L.top = new Int16Array(W).fill(hy + 6);
  const set = (x, y, v) => { if (x >= 0 && x < W && y >= 0 && y < hy + 6) { g[y * W + x] = v; if (y < top[x]) top[x] = y } };
  const box = (x0, x1, y0, y1, v) => { for (let y = Math.round(y0); y <= y1; y++) for (let x = Math.round(x0); x <= x1; x++) set(x, y, v) };
  const azL = L.AZ(0) - 3, azR = L.AZ(W) + 3;
  /* a tower block: body, a roof that is flat, set back or carries a water tank, and windows that light up one by one */
  const block = (x0, x1, y0, y1, v, r, wk) => {
    x0 = Math.round(x0); x1 = Math.max(x0 + 1, Math.round(x1)); y0 = Math.round(y0); box(x0, x1, y0, y1, v);
    const q = r(), w = x1 - x0 + 1;
    if (q < .3 && w >= 4) box(x0 + 1, x1 - 1, y0 - 1 - (r() * 2 | 0), y0 - 1, v);
    else if (q < .5 && w >= 3) { const tx = x0 + 1 + (r() * (w - 2) | 0); box(tx, tx + (w > 5 ? 1 : 0), y0 - 2, y0 - 1, v) }
    else if (q < .58) set(x0 + (w >> 1), y0 - 1, v), set(x0 + (w >> 1), y0 - 2, v);
    if (wk) for (let y = y0 + 1; y < y1 - 1; y += 2) for (let x = x0 + 1; x < x1; x += 2) if (r() < wk) wins.push([y * W + x, r(), r() * 4 | 0, v]);
  };
  /* Manhattan, behind the island: what stands where is known only as "the Upper East Side shore, d metres away";
     heights and widths are typical of its riverfront and drawn from a seeded hash. A back row first, hazier */
  for (const [row, seed] of [[B_FAR, 23], [B_MAN, 9]]) {
    const r = rng(seed); let az = azL;
    while (az < azR) {
      const d0 = shore(az, 2); if (!d0) { az += .5; continue }
      const far = d0 > 1250, d = row === B_FAR ? d0 + (az < 280 ? 600 + r() * 900 : 320) : d0, wm = (row === B_FAR ? 34 : 24) + r() * 30, wdeg = wm / d / RAD, q = r();
      let hm = far ? 10 + r() * 8 : q < .4 ? 40 + r() * 22 : q < .8 ? 64 + r() * 34 : 102 + r() * 40;
      if (row === B_FAR && !far) hm = az < 280 ? 110 + r() * 150 : 70 + r() * 80;
      block(L.X(az), L.X(az + wdeg) - 1, hy - L.up(hm, d), hy + 2, row, r, far ? 0 : row === B_FAR ? .3 : .55);
      az += wdeg + (r() < .2 ? r() * .6 : 0);
    }
    if (row === B_FAR) { const m = VIEW.marks.park432; if (m) { const x = Math.round(L.X(m[0])); box(x, x + (ppd > 3 ? 1 : 0), hy - L.up(426, m[1]), hy, B_FAR) } }
  }
  /* Roosevelt Island, in front: its sea wall on the water line, trees, and the buildings that stand at these bearings */
  const r = rng(5), sy = az => hy + Math.max(1, Math.round(Math.atan2(EYE, shore(az, 1)) / RAD * ppd));
  L.shoreY = new Int16Array(W);
  for (let x = 0; x < W; x++) {
    const az = L.AZ(x + .5), d = shore(az, 1); if (!d || az > VIEW.island[1] + .7) { L.shoreY[x] = hy + 1; continue }
    const y1 = sy(az), n = (Math.sin(az * 1.9) + Math.sin(az * .73 + 2) + (hash(x, 77) - .5) * 1.1) / 2.6, hm = 10.5 + n * 4.5;
    L.shoreY[x] = y1; box(x, x, hy - L.up(hm, d + 25), y1 - 1, B_IST); set(x, y1, B_SEA);
  }
  const isl = (az0, az1, hm, back, wk) => { const d = shore((az0 + az1) / 2, 1) + back; block(L.X(az0), L.X(az1) - 1, hy - L.up(hm, d), sy((az0 + az1) / 2) - 1, B_ISB, r, wk) };
  for (const a of [244.5, 250.5, 256.5, 262.5]) isl(a, a + 4.6, 60, 190, .5);                   /* the apartment slabs south of the Octagon */
  isl(270, 277, 16, 60, .3); isl(281.5, 286, 19, 70, .3);                                      /* low buildings among the trees */
  { const m = VIEW.marks.octagon, a = m[0], d = m[1], yb = sy(a) - 1;                           /* the Octagon: two wings and the domed tower */
    block(L.X(a - 8), L.X(a - 1.6), hy - L.up(21, d), yb, B_ISB, r, .45); block(L.X(a + 1.6), L.X(a + 8), hy - L.up(21, d), yb, B_ISB, r, .45);
    const x0 = Math.round(L.X(a - 1.6)), x1 = Math.round(L.X(a + 1.6)), yt = Math.round(hy - L.up(27, d)), mid = (x0 + x1) >> 1;
    box(x0, x1, yt, yb, B_ISB); box(x0 + 1, x1 - 1, yt - 1, yt - 1, B_ISB); box(mid - 1, mid + 1, yt - 2, yt - 2, B_ISB); set(mid, yt - 3, B_ISB); set(mid, yt - 4, B_ISB);
    wins.push([(yt + 2) * W + mid, .2, 0, B_ISB]) }
  for (const a of [314, 322.5, 331, 340.5]) isl(a, a + 6.2, 23, 50, .4);                        /* the hospital north of it: long, five storeys */
  { const m = VIEW.marks.lighthouse, x = Math.round(L.X(m[0])), h = Math.max(4, Math.round(L.up(17, m[1]) + 1)), y1 = sy(VIEW.island[1]);   /* the lighthouse on the north tip */
    box(x, x + 1, y1 - h, y1 - 1, B_LH); set(x, y1 - h - 1, B_LH); L.lamp = x >= 0 && x < W ? (y1 - h) * W + x : -1 }
}

/* ---------- sky: the band of every pixel (the light picks the colours), clouds and stars ---------- */
const NB = 20;
function sky0(L) {
  const { W, hy } = L, n = W * (hy + 6), b = L.band = new Float32Array(n);
  for (let y = 0; y < hy + 6; y++) { const v = Math.pow(clamp(y / hy, 0, 1), 1.55); for (let x = 0; x < W; x++) b[y * W + x] = v }
  const r = rng(41); L.clouds = [];
  for (let i = 0; i < (L.tall ? 6 : 5); i++) L.clouds.push({ x: r() * W, y: hy - 16 - r() * (L.tall ? 95 : 48), w: 16 + r() * 34, h: 1.6 + r() * 1.8, v: .25 + r() * .3, s: r() * 9 });
  L.stars = []; for (let i = 0, m = Math.round(W * hy / 1000); i < m; i++) { const y = Math.pow(r(), 1.5) * (hy - 34); L.stars.push([r() * W | 0, y | 0, r(), r()]) }
}

/* ---------- foreground: railing, path, grass, two cherry trees and the bench, as an index picture ---------- */
function foreground(L) {
  const { W, H, hy, cx, yb, yr, yw } = L, g = L.fg = new Uint8Array(W * H), M = MAT;
  const set = (x, y, v) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && x < W && y >= 0 && y < H) g[y * W + x] = v };
  const box = (x0, x1, y0, y1, v) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, v) };
  /* the esplanade: path up to the water's edge, a paved pad under the bench, grass in front of the eye */
  const yg = yb + (L.tall ? 52 : 43);   /* a tall picture has more path in front of the bench */
  for (let y = yw; y < H; y++) for (let x = 0; x < W; x++) {
    const edge = yg + Math.round(Math.sin(x * .09) * 2 + Math.sin(x * .31 + 1) * 1.2), pad = Math.abs(x - cx) < 62 - (y - yg) * 2 && y < yg + 4;
    if (y === yw) set(x, y, M.curb);
    else if (y < edge || pad) { const pv = y > yb + 30 && Math.abs(x - cx) < 64; set(x, y, pv ? ((x + (y & 2 ? 2 : 0)) % 4 === 0 || y % 3 === 0 ? M.pad2 : M.pad) : hash(x >> 1, y) < .12 || bay(x, y) > .9 ? M.path2 : M.path) }
    else { const d = y - edge, h = hash(x, y); set(x, y, d < 1 ? M.shade : h < .16 ? M.grass3 : h > .8 || bay(x, y + (x >> 3)) > .86 ? M.grass2 : M.grass) }
  }
  /* fallen petals */
  { const r = rng(88); for (let i = 0, n = W * (H - yw) / 80; i < n; i++) { const x = r() * W | 0, y = yw + 2 + (r() * (H - yw - 3) | 0), near = Math.min(x, W - x) < W * .3 || y > yg; if (near || r() < .35) { set(x, y, r() < .5 ? M.bl3 : M.bl2); if (r() < .3) set(x + 1, y, M.bl4) } } }
  /* the railing along the water: pickets, a top and a foot rail, a post every 24 px */
  for (let x = 0; x < W; x++) {
    const post = (x - cx + 1200) % 24 === 12;
    set(x, yr, M.rail); set(x, yr + 1, M.railLit); set(x, yw - 2, M.rail);
    if (post) { box(x, x + 1, yr - 2, yw, M.rail); set(x, yr - 3, M.rail); set(x, yr - 1, M.railLit) }
    else if ((x - cx + 1200) % 4 === 0) box(x, x, yr + 2, yw - 1, M.rail);
  }
  /* trees: one each side of the bench, their blossom arching over the view */
  const tx0 = Math.max(9, cx - (L.tall ? 84 : Math.max(112, Math.round(W * .38)))), tx1 = Math.min(W - 10, cx + (L.tall ? 82 : Math.max(116, Math.round(W * .36))));   /* wide pictures: farther apart, so the sun stands between them */
  tree(L, set, tx0, yg + 9, 1, 3); tree(L, set, tx1, yg + 5, -1, 11);
  /* the bench, from behind: iron ends and a middle leg (the back slats are drawn over the people: L.slats) */
  const bw = 46, sl = L.slats = [], put = (x, y, v) => { if (x >= 0 && x < W && y >= 0 && y < H) sl.push(y * W + x, v) };
  for (let x = cx - bw - 3; x <= cx + bw + 3; x++) for (let y = yb + 37; y <= yb + 39; y++) if (Math.abs(x - cx) < bw + 4 - (y - yb - 37) * 3 && bay(x, y) > (y === yb + 37 ? .2 : .5)) set(x, y, M.shade);
  for (let y = yb; y <= yb + 20; y++) { const k = (y - yb) % 4; if (k === 3) continue; for (let x = cx - bw; x <= cx + bw; x++) put(x, y, y === yb ? M.slatLit : k === 0 ? M.slat2 : M.slat) }
  for (let x = cx - bw - 1; x <= cx + bw + 1; x++) { put(x, yb + 23, M.slat2); put(x, yb + 24, M.slat) }   /* the seat's back edge */
  for (const s of [-1, 0, 1]) {
    const x = cx + s * (bw - 2);
    for (let y = yb - 1; y <= yb + 37; y++) { put(x, y, M.iron); put(x + 1, y, y < yb + 25 ? M.iron2 : M.iron) }
    put(x - 1, yb + 37, M.iron); put(x + 2, yb + 37, M.iron); put(x - 1, yb + 36, M.iron); put(x + 2, yb + 36, M.iron);
    if (s) for (let a = 0; a < 40; a++) { const t = a / 40 * 6.2832, px = Math.round(x + .5 + s * 5 + Math.cos(t) * 3.4), py = Math.round(yb + 17 + Math.sin(t) * 3.4); put(px, py, M.iron) }   /* the hoop arm */
  }
}
function tree(L, set, x0, yBase, dir, seed) {
  const { W, hy, cx, yb } = L, M = MAT, r = rng(seed), fork = yb - 14 - (r() * 6 | 0);
  const lean = y => x0 + Math.round((yBase - y) * .05 * dir + Math.sin((yBase - y) * .07 + seed) * 1.2);
  for (let y = yBase + 2; y >= fork; y--) {
    const c = lean(y), hw = y > yBase - 2 ? 5 : y > yBase - 9 ? 4 : 3;
    for (let x = c - hw; x <= c + hw; x++) { const e = x - (c - hw), h = hash(x * 3 + seed, y >> 1); set(x, y, e < 2 ? M.trunk2 : (y % 5 === (x >> 2) % 5 && h < .7) ? M.trunk3 : h < .22 ? M.trunk2 : M.trunk) }
  }
  /* limbs fan up and out; blossom sits in puffs along the outer ones, kept clear of the middle of the view */
  const sunL = L.X(VIEW.sun[0]) - 13, sunR = L.X(VIEW.sun[2]) + 13, sunT = hy - 8.6 * L.ppd - 12;   /* the sun's way down stays open */
  const clear = (x, y) => !(x > sunL && x < sunR && y > sunT) && y < hy - 26 - Math.max(0, (L.tall ? 60 : 74) - Math.abs(x - cx)) * (L.tall ? 2.3 : 1.05);
  const zw = (L.tall ? 60 : 74) - 10, puffs = [], limb = (x, y, a, len, w, dep) => {
    for (let i = 0; i < len; i++) {
      x += Math.sin(a); y -= Math.cos(a); a += (r() - .5) * .16 - a * .012;
      if ((dep >= 1 && Math.abs(x - cx) < zw && !clear(x, y)) || (Math.abs(x - cx) < 27 && y > yb - 44)) return;   /* no bare limbs across the middle of the view */
      for (let k = 0; k < w; k++) set(x + k - (w >> 1), y, w > 1 && k === 0 ? M.trunk2 : M.twig);
      if (dep >= 1 && r() < .2 + dep * .1 && clear(x, y)) puffs.push([x + (r() - .5) * 6, y + (r() - .5) * 5, 2.4 + r() * (dep > 1 ? 3.8 : 2.6)]);
    }
    if (dep < 4 && len > 5) { const n = dep === 0 ? 3 : 2; for (let k = 0; k < n; k++) limb(x, y, a + (k - (n - 1) / 2) * (.62 + r() * .3) + (r() - .5) * .2, len * (.66 + r() * .16), Math.max(1, w - 1), dep + 1) }
    else if (clear(x, y)) puffs.push([x, y, 3 + r() * 3]);
  };
  const reach = L.tall ? fork * .3 : Math.min(40, fork * .3);
  for (const a of L.tall ? [-.7, -.34, -.04, .2] : [-1.05, -.42, .14, .66]) limb(lean(fork), fork, a * (dir > 0 ? 1 : -1) + dir * (L.tall ? .12 : .22), reach * (.8 + r() * .3), 3, 0);
  for (const [px, py, pr] of puffs) for (let dy = -Math.ceil(pr); dy <= pr; dy++) for (let dx = -Math.ceil(pr) - 1; dx <= pr + 1; dx++) {
    const x = Math.round(px + dx), y = Math.round(py + dy), q = Math.hypot(dx / 1.25, dy) / pr; if (q > 1 || x < 0 || x >= W || y < 0) continue;
    const h = hash(x * 7 + seed, y * 3); if ((q > .55 && h < (q - .55) * 1.5) || (q > .25 && hash((x >> 1) + seed, y >> 1) < .07)) continue;            /* airy at the rim: the sky shows through */
    const lit = (-dx * .45 + dy * .8) / pr + (h - .5) * .5;                                       /* lit from below left, where the sun sets */
    set(x, y, lit > .7 ? M.bl4 : lit > .1 ? M.bl3 : lit > -.62 ? M.bl2 : M.bl1);
  }
}

/* ---------- the two of them, from behind (x from the middle of the bench, y from the top of its back) ---------- */
const SPR = (rows, pal) => { const p = []; rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] !== '.') p.push(x, y, MAT[pal[r[x]]]) }); return { w: rows[0].length, h: rows.length, p } };
const PAL = { h: 'hair', i: 'hair2', j: 'hair3', s: 'skin', t: 'skin2', l: 'lips', c: 'coat', d: 'coat2', e: 'coat3', G: 'gin', H: 'gin2', I: 'gin3', S: 'fair', T: 'fair2', B: 'beard', J: 'jack', K: 'jack2', N: 'jack3', o: 'ink' };
const HER_BACK = SPR([
  '....hhhhh....',
  '..hhhijihhh..',
  '.hhhijjihhhh.',
  '.hhijjihhhhh.',
  'hhhijihhhhhhh',
  'hhijjhhhhhihh',
  'hhijhhhhhhihh',
  'hhihhhhhhiihh',
  'hhihhhhhhijhh',
  'hhihhhhhhijhh',
  '.hhhhhhhhihh.',
  '.hhhihhhhihh.',
  '..hhihhhhhh..'], PAL);
const HER_SIDE = SPR([   /* facing right */
  '....hhhhh.....',
  '..hhhijihhh...',
  '.hhhijjihhhh..',
  '.hhijjihhhhss.',
  'hhhijihhhhsss.',
  'hhijjhhhhssss.',
  'hhijhhhhhsosss',
  'hhihhhhhhssss.',
  'hhihhhhhtsss..',
  'hhihhhhhtsls..',
  '.hhhhhhhttss..',
  '.hhhihhh.tt...',
  '..hhihhh.ss...'], PAL);
const HIM_BACK = SPR([
  '....GGIGG....',
  '..GGGIIGGGG..',
  '.GGGGIGGGGGG.',
  '.GGGGGGGGGHG.',
  'GGGGGGGGGHHGG',
  'GGGGGGGGHHHGG',
  'SGGHGGGHHHHGS',
  'TGHHGGHHHHHGT',
  '.HHHHHHHHHHH.',
  '..THHHHHHHT..',
  '...SSSSSST...',
  '....SSSST....',
  '....TSSST....'], PAL);
const HIM_SIDE = SPR([   /* facing left */
  '.....GGIGG....',
  '...GGGIIGGGG..',
  '..SGGGIGGGGGG.',
  '.SSSGGGGGGGHG.',
  '.SSSSGGGGGHHGG',
  '.SSoSSGGGHHHGG',
  'SSSSSSTTGHHHGG',
  '.SSSSSSTGHHHG.',
  '.SSSBBBTSHHH..',
  '.SBBBBBBSS....',
  '.BBBBBBBSS....',
  '..BBBBB.ST....',
  '........SS....'], PAL);
const lerp = (a, b, t) => a + (b - a) * t, ez = t => smooth(t, 0, 1);
/* where everything is at time T: head positions, which way each head faces (0 away, 1 half turned, 2 in profile),
   how far the bodies lean together, the arm round her shoulders */
function pose(T) {
  const lean = T < TL.lean ? 0 : T < TL.kiss ? ez((T - TL.lean) / (TL.kiss - TL.lean)) : T < TL.part ? 1 : T < TL.back ? 1 - ez((T - TL.part) / (TL.back - TL.part)) * .6 : T < TL.settle ? .4 * (1 - ez((T - TL.back) / (TL.settle - TL.back))) : 0;
  const rest = T < TL.settle ? 0 : ez(clamp((T - TL.settle) / (TL.rest - TL.settle), 0, 1));
  const him = T < TL.glance ? 0 : T < TL.lean - .25 ? 1 : T < TL.back ? 2 : T < TL.settle ? 1 : 0, her = T < TL.turn ? 0 : T < TL.lean ? 1 : T < TL.back + .25 ? 2 : T < TL.settle + .3 ? 1 : 0;
  const breath = rest > .99 ? Math.round(Math.sin(T * .9) * .5 + .5) : 0;   /* at rest: one pixel of breathing */
  return { lean, rest, him, her, arm: clamp((T - TL.settle - .5) / .9, 0, 1), kiss: T >= TL.kiss && T < TL.part, breath };
}
function people(L, T, out) {
  const { cx, yb, W, H } = L, M = MAT, P = pose(T), R = Math.round;
  const set = (x, y, v) => { x += cx; y += yb; if (x >= 0 && x < W && y >= 0 && y < H) out[y * W + x] = v };
  const sp = (s, x0, y0, shear) => { for (let k = 0; k < s.p.length; k += 3) set(x0 + s.p[k] + (shear ? R((s.h - 1 - s.p[k + 1]) * shear) : 0), y0 + s.p[k + 1], s.p[k + 2]) };
  const k = P.lean, q = P.rest, lift = y => clamp(1 - (y + 6) / 26, 0, 1);   /* a lean bends the shoulders, not the hips */
  /* her coat: round shoulders, lit along the left edge by the low sun */
  const herX = k * 3 + q * 4, herTop = -16 + R(q);
  for (let y = herTop; y <= 24; y++) { const d = y - herTop, hw = d === 0 ? 6 : d === 1 ? 9 : d === 2 ? 10 : 11, c = -13 + R(herX * lift(y));
    for (let x = c - hw; x <= c + hw; x++) set(x, y, x === c - hw || (d === 0 && x < c) ? M.coat3 : x >= c + hw - 2 ? M.coat2 : (x - c + y) % 11 === 0 && d > 5 ? M.coat2 : M.coat) }
  /* his jacket: broader, with a collar */
  const himX = -k * 3, himTop = -19 + R(k + q);
  for (let y = himTop; y <= 24; y++) { const d = y - himTop, hw = d === 0 ? 7 : d === 1 ? 10 : d === 2 ? 12 : 13, c = 13 + R(himX * lift(y));
    for (let x = c - hw; x <= c + hw; x++) set(x, y, x === c - hw || (d === 0 && x < c) ? M.jack3 : x >= c + hw - 2 ? M.jack2 : (x + y) % 9 === 0 && d > 4 ? M.jack2 : M.jack) }
  { const c = 13 + R(himX); for (let x = c - 4; x <= c + 4; x++) { set(x, himTop - 1, x < c ? M.jack3 : M.jack); set(x, himTop - 2, x < c - 1 ? M.jack3 : M.jack) } }
  /* heads: they lean in for the kiss; afterwards hers comes to rest on his shoulder and his tips towards it */
  const hx = R(-19 + k * 6 + q * 8), hy0 = R(-31 - k + q * 4), mx = R(7 - k * 6 - q * 2), my = R(-35 + k * 2 + q * 2) + P.breath;
  /* her hair falls down her back, from her head to between her shoulders */
  { const top = hy0 + 13, end = -1, a0 = hx + 1 + R(q * 2), a1 = -18 + R(herX * .6);
    for (let y = top; y <= end; y++) { const d = y - top, f = d / Math.max(1, end - top), a = R(lerp(a0, a1, f)) + (y > end - 1 ? 1 : 0), b = a + 10 - (y > end - 1 ? 2 : y > end - 3 ? 1 : 0);
      for (let x = a; x <= b; x++) { const u = x - a; if (y === end && hash(x, 3) < .35) continue; set(x, y, u === 2 || (u === 3 && d % 5 < 3) ? M.hair2 : u === 8 && d % 7 < 5 ? M.hair3 : u === 7 && d % 4 === 1 ? M.hair2 : M.hair) } } }
  if (P.her === 2) sp(HER_SIDE, hx, hy0);
  else { sp(HER_BACK, hx, hy0, q * .2); if (P.her === 1) for (let y = 4; y <= 9; y++) { set(hx + 12, hy0 + y, y === 9 ? M.skin2 : M.skin); if (y > 4 && y < 9) set(hx + 13, hy0 + y, M.skin) } }
  if (P.kiss) set(hx + 10, hy0 + 6, M.hair);   /* eyes closed */
  if (P.him === 2) { sp(HIM_SIDE, mx, my); if (P.kiss) set(mx + 3, my + 5, M.fair2) }
  else { sp(HIM_BACK, mx, my, -q * .1); if (P.him === 1) for (let y = 4; y <= 10; y++) { set(mx, my + y, y > 7 ? M.beard : M.fair); if (y > 4 && y < 10) set(mx - 1, my + y, y > 7 ? M.beard : M.fair) } }
  /* his arm comes round her shoulders, his hand on her far shoulder */
  if (P.arm > 0) { const N = 25, n = R(P.arm * N); for (let i = 0; i <= n; i++) { const x = 3 - i, y = -15 + R(Math.sin(i / N * 2.7) * 2.4 + i * .06) + R(q);
      set(x, y - 1, M.jack3); set(x, y, M.jack); set(x, y + 1, M.jack); set(x, y + 2, M.jack2);
      if (i === n && P.arm >= 1) for (let b = -1; b <= 2; b++) { set(x - 1, y + b, b < 1 ? M.fair : M.fair2); set(x - 2, y + b, b < 0 || b > 1 ? 0 : M.fair) } } }
  return P;
}

/* ---------- one frame ---------- */
let BUF = null;
function frame(W, H, T, opt) {
  const L = layout(W, H), { hy, cx, yw, ppd } = L, n = W * H, still = !!(opt && opt.still), M = MAT;
  if (!BUF || BUF.length !== n * 4) BUF = new Uint8ClampedArray(n * 4);
  const d = BUF, Lt = lightAt(T), tt = still ? 0 : T;
  const put = (i, c) => { const o = i * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255 };
  const add = (i, c, a) => { const o = i * 4; d[o] += (c[0] - d[o]) * a; d[o + 1] += (c[1] - d[o + 1]) * a; d[o + 2] += (c[2] - d[o + 2]) * a };
  /* the sky's colours for this light, in bands */
  const stops = SKY.map(k => at4(k, Lt)), lut = [];
  for (let b = 0; b <= NB + 6; b++) { const v = Math.min(1, b / NB); let j = 0; while (j < 3 && v > SKYPOS[j + 1]) j++; lut.push(mix(stops[j], stops[j + 1], (v - SKYPOS[j]) / (SKYPOS[j + 1] - SKYPOS[j])).concat(255)) }
  const alt = sunAlt(T), sx = L.X(sunAz(alt)), sy = hy - alt * ppd, sunC = at4(C_SUN, clamp(1.9 - alt * .32, 0, 3)), glow = clamp(1.1 - Lt * .34, 0, 1), GR = 46 + ppd * 8;
  for (let y = 0, i = 0; y < yw; y++) for (let x = 0; x < W; x++, i++) {
    const dx = x - sx, dy = (y - sy) * 1.5, q = dx * dx + dy * dy, gl = q < GR * GR ? (1 - Math.sqrt(q) / GR) : 0;
    const v = L.band[Math.min(i, L.band.length - 1)] + gl * gl * .34 * glow, b = clamp(Math.floor(v * NB + bay(x, y)), 0, NB + 5), c = lut[b], o = i * 4;
    d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
  }
  /* stars, the first ones out at dusk */
  if (Lt > 1.75) for (const [x, y, th, ph] of L.stars) { const a = clamp((Lt - 1.75 - th * .95) * 3, 0, 1) * (still ? .8 : .62 + .38 * Math.sin(T * (.5 + ph) + ph * 40)); if (a > .05) add(y * W + x, [255, 244, 226], a * .9) }
  /* thin clouds, lit from below */
  { const cc = at4(C_CLD, Lt); for (const c of L.clouds) { const x0 = c.x + tt * c.v * .5; for (let yy = -3; yy <= 3; yy++) { const y = Math.round(c.y + yy); if (y < 0 || y >= hy) continue; const hw = c.w * Math.sqrt(Math.max(0, 1 - (yy / c.h) ** 2)) * (yy > 0 ? .8 : 1);
      for (let xx = -hw; xx <= hw; xx++) { const x = ((Math.round(x0 + xx + Math.sin(yy * 2 + c.s) * 3) % W) + W) % W, e = 1 - Math.abs(xx) / (hw + 1); if (e * 1.2 + hash(x >> 1, y + (c.s | 0)) * .5 > .62) add(y * W + x, cc, yy >= 0 ? .78 : .5) } } } }
  /* the sun */
  { const r = 5; for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) { const x = Math.round(sx) + xx, y = Math.round(sy) + yy, q = xx * xx + yy * yy; if (q > r * r + 2 || x < 0 || x >= W || y < 0 || y > hy) continue; put(y * W + x, q > (r - 1.4) ** 2 ? mix(sunC, stops[4], .35) : sunC) } }
  /* the far shore, and its windows coming on */
  { const cols = [null, at4(C_FAR, Lt), at4(C_MAN, Lt), at4(C_ISB, Lt), at4(C_IST, Lt), at4(C_SEA, Lt), at4(C_LH, Lt)], g = L.bg;
    const far0 = cols[B_FAR]; for (let i = 0; i < g.length; i++) { const v = g[i]; if (!v) continue; if (v === B_FAR) { const y = i / W | 0; put(i, mix(far0, stops[4], clamp((y - hy + 30) / 60, 0, .5))) } else put(i, cols[v]) }
    /* the low sun rims the roofs it stands behind */
    if (alt > -3) for (let x = Math.max(0, Math.round(sx) - 16); x <= Math.min(W - 1, Math.round(sx) + 16); x++) { const y = L.top[x]; if (y <= hy && L.bg[y * W + x] && Math.abs(y - sy) < 14) add(y * W + x, sunC, .55 * (1 - Math.abs(x - sx) / 17)) }
    for (const [i, th, kind, row] of L.wins) { const on = Lt - (.6 + th * 3.2); if (on <= 0) continue; if (!still && hash(i, Math.floor(T / 7 + th * 9)) < .035) continue; add(i, C_WIN[kind], clamp(on * 4, 0, 1) * (row === B_FAR ? .5 : row === B_MAN ? .85 : .95)) }
    if (L.lamp >= 0 && Lt > 1.4) add(L.lamp, C_WIN[2], clamp((Lt - 1.4) * 2, 0, .9));
  }
  /* the river: the sky upside down, the far shore's shadow under it, the sun's path */
  { const wTop = mix(stops[4], stops[3], .45).map(v => v * .95), wMid = mix(stops[2], stops[3], .3).map(v => v * .9), wBot = mix(stops[1], stops[2], .25).map(v => v * .84), shade = at4(C_IST, Lt), ph = Math.floor(tt * 2.4), sunOn = clamp((alt + 2.5) / 3, 0, 1);
    for (let x = 0; x < W; x++) for (let y = L.shoreY[x] + 1; y < yw; y++) {
      const i = y * W + x, y0 = L.shoreY[x], v = clamp((y - hy) / (yw - hy), 0, 1), rip = hash(x >> 2, y * 31 + ((ph + (y & 3)) >> 2)) ;
      const wv = clamp(v * 1.05 + (bay(x, y) - .5) * .2, 0, 1); let c = wv < .45 ? mix(wTop, wMid, wv / .45) : mix(wMid, wBot, (wv - .45) / .55);
      const my = y0 - Math.round((y - y0) * 1.15) - 1, wob = Math.round(Math.sin(y * 1.7 + tt * 1.3) * (y - y0) * .14), mxx = clamp(x + wob, 0, W - 1);
      if (my >= 0 && L.bg[my * W + mxx] && my >= L.top[mxx]) c = mix(c, shade, clamp(.62 - (y - y0) * .035, .12, .62) * (rip < .2 ? .5 : 1));
      else if (rip < .07) c = mix(c, stops[4], .35);
      if (sunOn > 0) { const dx = Math.abs(x - sx), wd = 2 + v * 9; if (dx < wd && hash(x >> 1, y * 13 + ((ph + y) >> 1)) < (1 - dx / wd) * (.5 + v * .4)) c = mix(c, sunC, .85 * sunOn) }
      put(i, c);
    }
  }
  /* the foreground in today's light */
  const pal = MATS.map(m => m && at4(TINT[m[1]], Lt).map((t, k) => m[0][k] * t)), fg = L.fg;
  for (let i = hy * W; i < n; i++) if (fg[i]) put(i, pal[fg[i]]);
  for (let i = 0; i < hy * W; i++) if (fg[i]) put(i, pal[fg[i]]);
  /* the people, then the bench's back in front of them */
  const ppl = L.ppl || (L.ppl = new Uint8Array(n)), y0 = Math.max(0, L.yb - 44), y1 = Math.min(H, L.yb + 26); ppl.fill(0, y0 * W, y1 * W);
  const P = people(L, T, ppl); for (let i = y0 * W; i < y1 * W; i++) if (ppl[i]) put(i, pal[ppl[i]]);
  for (let k = 0, s = L.slats; k < s.length; k += 2) put(s[k], pal[s[k + 1]]);
  /* hearts from the kiss: a small burst that floats up and thins out; held still in a calm scene */
  const hT = T - TL.kiss - .08;
  if (hT > 0 && hT < 6 && !(opt && opt.calm)) for (let j = 0; j < 9; j++) {
    const t = hT - j * .16; if (t <= 0) continue; const life = 2.6 + hash(j, 5) * 2.2; if (t > life) continue;
    const a = (hash(j, 1) - .5) * 2.2, up = 1 - Math.exp(-t * 1.1), x = cx + Math.sin(a) * (4 + up * 12) + Math.sin(t * 2.2 + j) * 2.2, y = L.yb - 36 - up * (20 + hash(j, 2) * 26) - t * 2.2, big = hash(j, 3) < .45 && t < life * .6;
    heart(d, W, H, Math.round(x), Math.round(y), big && t > .12, pal[M.heart], pal[M.heart2], t > life - .5);
  }
  if (opt && opt.calm && T >= TL.kiss && T < TL.part) heart(d, W, H, cx, L.yb - 46, true, pal[M.heart], pal[M.heart2], false);
  /* petals on the air */
  if (!still) for (let j = 0, m = Math.round(n / 5200); j < m; j++) {
    const sp = 5 + hash(j, 11) * 6, span = H + 30, y = ((hash(j, 12) * span + T * sp) % span) - 15, x = ((hash(j, 13) * (W + 40) + T * (2.5 + hash(j, 14) * 4) + Math.sin(T * (.8 + hash(j, 15)) + j) * 5) % (W + 40)) - 20;
    const xi = Math.round(x), yi = Math.round(y); if (xi < 0 || xi >= W - 1 || yi < 0 || yi >= H) continue;
    const c = pal[hash(j, 16) < .5 ? M.bl3 : M.bl4]; put(yi * W + xi, c); if (Math.sin(T * 3 + j * 2) > .2) put(yi * W + xi + 1, pal[M.bl2]);
  }
  return { W, H, data: d, phase: phaseAt(T), light: Lt, pose: P };
}
function heart(d, W, H, x, y, big, c, c2, faint) {
  const rows = big ? ['.x.x.', 'xoxxx', 'xxxxx', '.xxx.', '..x..'] : faint ? ['x'] : ['x.x', 'oxx', '.x.'];
  rows.forEach((r, yy) => { for (let xx = 0; xx < r.length; xx++) { const ch = r[xx], X = x + xx - (r.length >> 1), Y = y + yy; if (ch === '.' || X < 0 || X >= W || Y < 0 || Y >= H) continue; const o = (Y * W + X) * 4, k = ch === 'o' ? c2 : c; d[o] = k[0]; d[o + 1] = k[1]; d[o + 2] = k[2] } });
}

/* ---------- the overlay: map -> picture -> map ----------
   open(api) is what the engine calls (app.js openSpot): api = { from: [x, y] the point on screen, px: CSS px per game
   pixel, reduced, show(on), sfx(...) }. It resolves once the picture has gone again.
   The picture appears as a dissolve on the pixel grid that spreads from the point (every pixel is wholly map or wholly
   picture), and leaves the same way. With reduced motion it fades in instead, and tells the story in four still
   pictures that fade into one another: no petals, no flying hearts, no shimmer.
   The loop draws 24 frames a second while the two of them move, 12 through the sunset and 8 once dusk has settled;
   between frames it sleeps on a timer, and not at all while the page is hidden. */
const $ = q => document.querySelector(q), now = () => performance.now();
const CALM = [[2, 3.4], [7.4, 3.8], [13, 4.4], [70, 1e9]], FADE = 1.2;   /* reduced motion: [scene time, seconds shown] */
const DBG = /[?&]dbg\b/.test(location.search);
let S = null;
function size() {
  const cv = $('#eggc'), px = S.px, W = Math.max(40, Math.ceil(innerWidth / px)), H = Math.max(40, Math.ceil(innerHeight / px));
  if (S.W === W && S.H === H) return;
  S.W = W; S.H = H; cv.width = W; cv.height = H; cv.style.width = W * px + 'px'; cv.style.height = H * px + 'px';
  S.ctx = cv.getContext('2d'); S.img = S.ctx.createImageData(W, H); S.old = null;
  /* the order in which pixels change hands: by distance from the point, broken up by the 4x4 dither */
  const fx = clamp(S.from[0] / px, 0, W), fy = clamp(S.from[1] / px, 0, H), far = Math.max(Math.hypot(fx, fy), Math.hypot(W - fx, fy), Math.hypot(fx, H - fy), Math.hypot(W - fx, H - fy));
  S.ord = new Float32Array(W * H); for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) S.ord[i] = Math.hypot(x - fx, y - fy) / far * .74 + bay(x, y) * .26;
}
const sceneT = t => S.hold !== null ? S.hold : (t - S.t0) / 1000;
function draw(t) {
  const { W, H, img } = S, d = img.data, n = W * H; let ph;
  if (S.calm) {   /* stills, cross-faded */
    let e = sceneT(t), i = 0; while (i < CALM.length - 1 && e >= CALM[i][1]) { e -= CALM[i][1]; i++ }
    const f = i > 0 ? clamp(e / FADE, 0, 1) : 1, a = frame(W, H, CALM[i][0], { calm: 1, still: 1 }); ph = a.phase;
    if (f < 1) { const keep = a.data.slice(), b = frame(W, H, CALM[i - 1][0], { calm: 1, still: 1 }).data; for (let k = 0; k < n * 4; k++) d[k] = b[k] + (keep[k] - b[k]) * f } else d.set(a.data);
    S.next = f < 1 ? 66 : i < CALM.length - 1 ? Math.max(30, (CALM[i][1] - e) * 1000) : -1; S.T = CALM[i][0];
  } else {
    const T = S.T = sceneT(t), a = frame(W, H, T); ph = a.phase; d.set(a.data);
    S.next = T < TL.sunset ? 41 : T < TL.hold ? 83 : 125;
    if (!S.sung && T >= TL.kiss && T < TL.kiss + .5 && S.hold === null) { S.sung = true; S.api.sfx(659, .16, 784); setTimeout(() => S && S.api.sfx(988, .24, 1175), 190) }
  }
  if (S.old) {   /* play it again: the old picture dissolves into the new one */
    const q = (t - S.oldT) / 700; if (q >= 1) S.old = null; else { const o = S.old; for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) if (S.calm ? true : bay(x, y) > q) { const k = i * 4; if (S.calm) { d[k] += (o[k] - d[k]) * (1 - q); d[k + 1] += (o[k + 1] - d[k + 1]) * (1 - q); d[k + 2] += (o[k + 2] - d[k + 2]) * (1 - q) } else { d[k] = o[k]; d[k + 1] = o[k + 1]; d[k + 2] = o[k + 2] } } S.next = Math.min(S.next < 0 ? 66 : S.next, 41) }
  }
  /* the dissolve in and out */
  const r = S.calm ? 1 : S.closing ? 1 - clamp((t - S.closeT) / 560, 0, 1) : clamp((t - S.openT) / 900, 0, 1);
  if (r < 1) { const e = r * r * (3 - 2 * r), o = S.ord; for (let i = 0; i < n; i++) if (o[i] > e * 1.02) d[i * 4 + 3] = 0; S.next = 0 }
  S.ctx.putImageData(img, 0, 0);
  const el = $('#bench'); if (el.dataset.phase !== ph) el.dataset.phase = ph;
  if (!S.re && S.T >= TL.rest + 4) { S.re = true; $('#eggre').classList.remove('hide'); requestAnimationFrame(() => $('#eggre').classList.add('on')) }
  if (S.closing && (S.calm ? t - S.closeT > 260 : r <= 0)) return finish();
  if (S.closing) S.next = 0;   /* (a frame's timestamp can be older than the moment Close was pressed) */
  else if (S.hold !== null && r >= 1 && !S.old) S.next = -1;
}
function tick(t) {
  if (!S) return; S.raf = 0; draw(t);
  if (!S || document.hidden) return;
  if (S.next === 0) S.raf = requestAnimationFrame(tick);
  else if (S.next > 0) S.timer = setTimeout(() => { if (S && !S.raf) S.raf = requestAnimationFrame(tick) }, S.next - 6);
}
const kick = () => { if (!S) return; clearTimeout(S.timer); if (!S.raf) S.raf = requestAnimationFrame(tick) };
function open(api) {
  if (S) return Promise.resolve();
  return new Promise(done => {
    const t = now();
    S = { api, px: api.px, from: api.from, calm: !!api.reduced, t0: t, openT: t, hold: null, closing: false, done, W: 0, H: 0, raf: 0, timer: 0, re: false, sung: false, next: 0 };
    const el = $('#bench'), cv = $('#eggc'); el.classList.toggle('calm', S.calm); el.dataset.phase = 'look';
    for (const b of [$('#eggre'), $('#eggx')]) b.classList.remove('on'); $('#eggre').classList.add('hide');
    size(); if (S.calm) cv.style.opacity = 0;
    api.show(true); draw(t);
    requestAnimationFrame(() => { if (!S) return; if (S.calm) cv.style.opacity = 1; $('#eggx').classList.add('on'); kick() });
  });
}
function close() {
  if (!S || S.closing) return; S.closing = true; S.closeT = now(); S.old = null;
  for (const b of [$('#eggre'), $('#eggx')]) b.classList.remove('on');
  if (S.calm) $('#eggc').style.opacity = 0;
  kick();
}
function finish() { const s = S; S = null; clearTimeout(s.timer); if (s.raf) cancelAnimationFrame(s.raf); s.api.show(false); $('#eggc').style.opacity = ''; s.done() }
function again() {
  if (!S || S.closing) return; const t = now();
  S.old = S.img.data.slice(); S.oldT = t; S.t0 = t; S.hold = null; S.sung = false; kick();
}
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('DOMContentLoaded', () => {
    $('#eggx').addEventListener('click', close); $('#eggre').addEventListener('click', again);
  });
  document.addEventListener('keydown', e => { if (!S) return; if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close() } }, true);
  addEventListener('resize', () => { if (S) { size(); kick() } });
  document.addEventListener('visibilitychange', () => { if (S && !document.hidden) kick() });
  window.KM_SPOTS = (window.KM_SPOTS || []).concat([{ id: 'bench', maps: ['nyc', 'nysub', 'nyhd'], at: VIEW.at, label: 'A little surprise', open }]);
  /* tests (?dbg): where the story is, and a way to hold it at any moment */
  if (DBG) window.__kmEgg = { state: () => S && { T: S.T, phase: $('#bench').dataset.phase, W: S.W, H: S.H, px: S.px, calm: S.calm, closing: S.closing, held: S.hold, next: S.next }, hold: T => { if (S) { S.hold = T; kick() } }, run: T => { if (S) { S.hold = null; S.t0 = now() - (T || 0) * 1000; kick() } }, close, again };
}

window.KM_EGG = { frame, layout, TL, phaseAt, VIEW, MAT };
})();
