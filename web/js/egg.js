/* Krisha Mapper - the bench by the river (docs/easter_egg.md).

   A map spot (window.KM_SPOTS, see "map spots" in app.js): tiny hearts rise from one point of the New York City maps;
   opening it zooms into the point and dissolves the map into a pixel-art evening seen from a park bench there. It has
   two versions, chosen by a button in the picture: a spring sunset under cherry blossom, and a snowy evening.

   The picture is a pure function of its size, its version and the scene time T (seconds): frame(W, H, T, { mood }).
   Nothing is kept between frames but caches, so any moment can be drawn on its own (tests and the reduced-motion
   stills use that). It is drawn on the same pixel lattice as the maps (the same CSS pixels per game pixel).

   Where things stand across the picture comes from map data: tools/egg_view.py casts rays from the bench over the
   shorelines the game is built from and prints VIEW below. The bearing grows by 1 degree every `ppd` pixels (a
   cylindrical panorama). The far shore is stylised into three flat planes (the island's trees and buildings, a band
   of haze, the city behind); their bearings are true, their heights are drawn for clarity. The foreground (bench,
   people, trees) is drawn larger than life, as a camera close behind the bench would have it. */
(() => {
'use strict';
const VIEW = {"at":[-73.94036,40.76758],"facing":300,"island":[230.0,362.5,202],"sun":[275.8,279.2,282.7,286.3],"sunWinter":[245.8,249.7,253.4,256.9],"marks":{"lighthouse":[361.3,586],"octagon":[298.7,316],"park432":[256.0,2733],"citi":[248.0,2720],"empire":[240.8,4374],"chrysler":[239.0,3452]},"prof":[[230.0,739,2584],[232.5,649,2218],[235.0,572,1972],[237.5,513,1740],[240.0,465,1531],[242.5,427,1363],[245.0,400,1254],[247.5,378,1171],[250.0,359,1099],[252.5,342,1038],[255.0,327,985],[257.5,314,939],[260.0,303,897],[262.5,292,860],[265.0,282,828],[267.5,272,802],[270.0,264,780],[272.5,257,760],[275.0,250,745],[277.5,245,731],[280.0,240,720],[282.5,236,708],[285.0,232,696],[287.5,229,686],[290.0,226,677],[292.5,222,670],[295.0,218,664],[297.5,214,659],[300.0,211,656],[302.5,209,653],[305.0,207,653],[307.5,205,653],[310.0,204,653],[312.5,203,653],[315.0,202,654],[317.5,202,656],[320.0,202,660],[322.5,203,665],[325.0,203,671],[327.5,203,681],[330.0,203,694],[332.5,203,709],[335.0,204,725],[337.5,206,744],[340.0,209,767],[342.5,213,793],[345.0,225,824],[347.5,238,869],[350.0,253,930],[352.5,269,1318],[355.0,284,1834],[357.5,302,1882],[360.0,324,1934],[362.5,577,2033],[365.0,0,1391],[367.5,0,1424],[370.0,0,2750],[372.5,0,1824],[375.0,0,1774]]};
const U = window.KM_SCENE.util, { hash, rng, bay, clamp, smooth, mix } = U;
const RAD = Math.PI / 180, EYE = 3.5;   /* the eye of someone sitting on the esplanade, metres above the water */

/* ---------- the story, in seconds ---------- */
const TL = { glance: 3.4, turn: 4.3, lean: 5.0, kiss: 6.2, part: 8.8, back: 9.7, settle: 10.3, rest: 11.8, sunset: 14, dusk: 30, hold: 41 };
/* after the settle the evening runs 35% faster: the light, the sun and the lamp follow warp(T) (the light was
   drawn for the old pace; T stays the clock of everything that moves) */
const warp = T => T < 12 ? T : 12 + (T - 12) / .65;
const phaseAt = T => T < TL.glance ? 'look' : T < TL.kiss ? 'turn' : T < TL.part ? 'kiss' : T < TL.sunset ? 'settle' : T < TL.dusk ? 'sunset' : 'dusk';
/* the light: 0 golden hour (winter afternoon), 1 sunset, 2 dusk (blue hour), 3 night */
const lightAt = T => T < 10 ? T * .012 : T < 26 ? .12 + (T - 10) / 16 * .88 : T < 40 ? 1 + (T - 26) / 14 : Math.min(3, 2 + (T - 40) / 14);
const sunAlt = T => 8.6 - T * .3;                                /* degrees above the horizon; on it at T = 28.7 */
const sunAz = (alt, snow) => { const s = snow ? VIEW.sunWinter : VIEW.sun; return s[2] + (s[2] - s[0]) / 8 * -alt };   /* it sets to the right as it sinks */
const MOODS = ['spring', 'snow'];

/* ---------- colours: every one is four keys, for the four lights ---------- */
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const keys = (...a) => a.map(hex), at4 = (k, L) => { const i = Math.min(2, L | 0); return mix(k[i], k[i + 1], L - i) };
const SKYPOS = [0, .34, .62, .84, 1];
const SKY = {   /* zenith to horizon */
  spring: [keys('#4f73b0', '#3a4b8c', '#161c44', '#0b0f2c'), keys('#7f9cc6', '#6e5a9c', '#262b60', '#141a44'), keys('#c9c3c4', '#cf7790', '#4d3c7c', '#2a2a62'), keys('#f3cf94', '#f59a62', '#8f5282', '#56396f'), keys('#ffe09a', '#ffc866', '#d67a70', '#8f4f6c')],
  snow: [keys('#7d93b8', '#56679a', '#232c58', '#0e1330'), keys('#a9b5cc', '#8b7fae', '#37407a', '#18204a'), keys('#d6cfd2', '#c995a6', '#5a5a94', '#2a3266'), keys('#f2dcc0', '#f0b08a', '#9a7fa6', '#4a4a80'), keys('#fbe6c4', '#f7c08e', '#c9909c', '#6a5a88')] };
/* the far shore, plane by plane: the city behind, the haze between, the island's canopy, its brick buildings, its pale
   stone (the Octagon, the lighthouse), its sea wall */
const B_MAN = 1, B_EDGE = 2, B_CAN = 3, B_CANL = 4, B_BRK = 5, B_BRKL = 6, B_STONE = 7, B_STONEL = 8, B_SEA = 9, B_ROOF = 10, B_SPECK = 11, B_HAZE = 12, B_MAN2 = 13, B_MANH = 14;
const FAR = {
  spring: { [B_MAN]: keys('#9a89a9', '#97688a', '#4e407a', '#2c2a58'), [B_EDGE]: keys('#d8c6c0', '#d6a69e', '#7c6c9c', '#4c467c'), [B_HAZE]: keys('#f6dfae', '#f7b98a', '#8a6a9a', '#4a4478'),
    [B_CAN]: keys('#2f4a3a', '#2a3a38', '#1a2434', '#111828'), [B_CANL]: keys('#567a4f', '#5a5a4a', '#283646', '#1a2436'), [B_BRK]: keys('#7a5046', '#6a3f42', '#2e2440', '#1c1830'), [B_BRKL]: keys('#a9745c', '#93594f', '#40304e', '#28203c'),
    [B_STONE]: keys('#d9cdbf', '#d8ad9c', '#7f7699', '#58547f'), [B_STONEL]: keys('#f1ece4', '#f0c9b4', '#9a92b4', '#6c6894'), [B_SEA]: keys('#e9dcc8', '#e0b0a0', '#7a76a0', '#55558a') },
  snow: { [B_MAN]: keys('#b4b6ca', '#ae90a6', '#5c5e94', '#353968'), [B_EDGE]: keys('#e6e2e2', '#e2bcb2', '#8684ae', '#565a8c'), [B_HAZE]: keys('#f6e6cc', '#f4c3a0', '#a48cae', '#575688'),
    [B_CAN]: keys('#63788f', '#665f84', '#2f3a66', '#1e2648'), [B_CANL]: keys('#e4ebf4', '#e6c8cc', '#8490bc', '#56629a'), [B_BRK]: keys('#84625a', '#75525a', '#3a3256', '#242040'), [B_BRKL]: keys('#a88474', '#96686a', '#4c4268', '#302a50'),
    [B_STONE]: keys('#d6d0cc', '#d3b3aa', '#807a9f', '#5a5884'), [B_STONEL]: keys('#f4f1ee', '#f0d2c4', '#a09cc0', '#74749e'), [B_SEA]: keys('#f4f7fb', '#f0d2cc', '#98a2c8', '#6a76a8') } };
for (const m of MOODS) { FAR[m][B_ROOF] = m === 'snow' ? FAR.snow[B_SEA] : FAR[m][B_BRKL]; FAR[m][B_SPECK] = m === 'snow' ? FAR.snow[B_SEA] : FAR[m][B_CAN] }
const C_SUN = keys('#fffbe4', '#ffb35c', '#f0623e', '#f0623e'), C_CLD = { spring: keys('#ffe7bc', '#ff9f80', '#75548b', '#33305e'), snow: keys('#f3ecec', '#e6b0a4', '#6a6a9c', '#2c3460') };
const C_RIVS = { top: keys('#f2c98a', '#f4a56c', '#94608a', '#4f3d72'), mid: keys('#dcae92', '#d27f80', '#644a84', '#353262'), bot: keys('#8c9cc0', '#74639f', '#30326a', '#1a1e4a') };
const C_RIV = { top: keys('#8f9db6', '#a898b0', '#454e80', '#252c56'), bot: keys('#5d6d90', '#55598a', '#283060', '#161c40'), ice: keys('#e6edf6', '#ecd2d2', '#8e9ac4', '#5c6a9c') };
const C_WIN = [hex('#ffd98a'), hex('#ffc46b'), hex('#fff0c4'), hex('#cfe4ff'), hex('#bcd4ff')], C_LAMP = hex('#ffe2a0');
/* how the foreground takes the light: f ground and bench in spring, b blossom, p people, w ground and bench in winter, s snow */
const TINT = {
  f: [[1, .96, .88], [.92, .76, .72], [.52, .5, .7], [.39, .4, .62]],
  b: [[1, .97, .95], [1, .82, .84], [.66, .55, .78], [.5, .45, .7]],
  p: [[1, .97, .92], [.95, .8, .77], [.63, .58, .78], [.5, .48, .7]],
  w: [[.96, .95, .96], [.93, .8, .8], [.54, .55, .76], [.42, .44, .68]],
  s: [[1, .97, .92], [1, .86, .88], [.62, .67, .9], [.46, .51, .76]] };
/* foreground materials: [colour, tint class] */
const MATS = [null], MAT = {};
{ const m = (k, c, t) => { MAT[k] = MATS.length; MATS.push([hex(c), t || 'f']) };
  m('rail', '#221d2b'); m('railLit', '#6d5e66'); m('curb', '#a59c9c'); m('path', '#7f7887'); m('path2', '#746d7d'); m('pad', '#8d8590'); m('pad2', '#7b7381');
  m('grass', '#55734c'); m('grass2', '#47633f'); m('grass3', '#6b8a57'); m('shade', '#3d4d44');
  m('trunk', '#3a2a2c'); m('trunk2', '#57403a'); m('trunk3', '#8a6a58'); m('twig', '#33242b');
  m('bl1', '#a85d86', 'b'); m('bl2', '#dc8fb0', 'b'); m('bl3', '#f2b8cc', 'b'); m('bl4', '#fde3ea', 'b');
  m('slat', '#2c4a3d'); m('slat2', '#3b6350'); m('slatLit', '#7fa77f'); m('iron', '#1f1d27'); m('iron2', '#4a4653');
  /* the figure on the left: hair, skin, a coat (and its winter coat with a fur collar) */
  m('hairA', '#241b26', 'p'); m('hairA2', '#0c090f', 'p'); m('hairA3', '#4c3a46', 'p'); m('hairA4', '#33263a', 'p');
  m('skinA', '#dca985', 'p'); m('skinA2', '#bb8562', 'p'); m('skinA3', '#eec7a3', 'p'); m('skinAo', '#7e4c38', 'p'); m('eyeA', '#5a3220', 'p'); m('lash', '#1a1016', 'p'); m('white', '#f6f1ea', 'p'); m('lips', '#c66474', 'p'); m('lips2', '#9a4a58', 'p');
  m('coat', '#7b5541', 'p'); m('coat2', '#5a3c2f', 'p'); m('coat3', '#a47657', 'p');
  m('wcoat', '#5b3a30', 'p'); m('wcoat2', '#432a24', 'p'); m('wcoat3', '#7a5142', 'p'); m('fur', '#8e6c50', 'p'); m('fur2', '#5a4032', 'p'); m('fur3', '#b89470', 'p');
  /* the figure on the right: hair and beard, skin, a jacket (and its winter puffer) */
  m('hairB', '#d8b56a', 'p'); m('hairB2', '#b08a48', 'p'); m('hairB3', '#f2dc9a', 'p'); m('hairBo', '#7a5a2a', 'p');
  m('skinB', '#f1c0a0', 'p'); m('skinB2', '#d59c7e', 'p'); m('skinB3', '#fbd9c2', 'p'); m('skinBo', '#a0624c', 'p'); m('beard', '#a8773e', 'p'); m('beard2', '#86592a', 'p'); m('eyeB', '#3f7fd6', 'p'); m('brow', '#8a6430', 'p'); m('mouth', '#b9685a', 'p');
  m('jack', '#3e4757', 'p'); m('jack2', '#2b313e', 'p'); m('jack3', '#66738a', 'p');
  m('puff', '#3c4350', 'p'); m('puff2', '#2c323d', 'p'); m('puff3', '#5a6577', 'p');
  m('heart', '#ff5d8f', 'b'); m('heart2', '#ffc9da', 'b');
  /* winter */
  m('snow', '#f4f7fb', 's'); m('snow2', '#d5deec', 's'); m('snow3', '#a9b8d4', 's'); m('snow4', '#7f8fb6', 's');
  m('wtrunk', '#2e2530', 'w'); m('wtrunk2', '#463a44', 'w'); m('wrail', '#221d2b', 'w'); m('wslat', '#2c4a3d', 'w'); m('wslat2', '#3b6350', 'w'); m('wiron', '#1f1d27', 'w'); m('wiron2', '#4a4653', 'w'); m('lampG', '#8f8a80', 'w');
}
const POOL = new Set(['snow', 'snow2', 'snow3', 'snow4', 'path', 'path2', 'pad', 'pad2', 'curb', 'grass', 'grass2', 'grass3', 'shade'].map(k => MAT[k]));   /* what the lamp's light falls on */
const TREE = ['trunk', 'trunk2', 'trunk3', 'twig', 'bl1', 'bl2', 'bl3', 'bl4', 'wtrunk', 'wtrunk2'].map(k => MAT[k]);

/* ---------- the layout of one picture size and version ---------- */
const LAYS = new Map();
function layout(W, H, mood) {
  mood = mood === 'snow' ? 'snow' : 'spring';
  const key = W + 'x' + H + mood; let L = LAYS.get(key); if (L) return L;
  if (LAYS.size > 5) LAYS.clear();
  const tall = H > W * 1.15, ppd = Math.max(2.4, W / 130), hy = Math.round(H * (tall ? .64 : .47)), cx = W >> 1;
  L = { W, H, mood, snow: mood === 'snow', tall, ppd, k: ppd / 2.4, hy, cx, yb: hy + 38, yr: hy + 14, yw: hy + 33, wl: hy + 2, key };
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

/* ---------- the far shore: an index picture (0 sky), windows and lamps ----------
   Three planes, back to front, told apart by shape and hue and, after dark, by their lights:
     the city     one row of pale stepped towers, cool small windows; it stands on the water only past the island's end
     the haze     a light band along the top of the island's trees, thinning upwards into the city's base
     the island   a low dark canopy on a pale sea wall, brick buildings (slabs at the left, the hospital at the right),
                  the Octagon in pale stone dead ahead, the lighthouse on its tip; warm lamps along the wall */
function background(L) {
  const { W, hy, ppd, k, wl } = L, hh = hy + 6, g = L.bg = new Uint8Array(W * hh), wins = L.wins = [], lamps = L.lamps = [], top = L.top = new Int16Array(W).fill(hh), R = Math.round;
  const set = (x, y, v) => { if (x >= 0 && x < W && y >= 0 && y < hh) { g[y * W + x] = v; if (y < top[x]) top[x] = y } };
  const box = (x0, x1, y0, y1, v) => { for (let y = R(y0); y <= R(y1); y++) for (let x = R(x0); x <= R(x1); x++) set(x, y, v) };
  const azL = L.AZ(0), azR = L.AZ(W), end = VIEW.island[1], endX = R(L.X(end));
  const onIsl = x => { const az = L.AZ(x + .5); return az <= end && !!shore(az, 1) };
  /* the city: a lively row of towers on a low continuous base: setbacks, crowns, spires, water tanks on the older
     blocks, bands or piers on the fronts. The sun's way down (274 to 284 degrees) is left low; at the left of a wide
     picture stand Midtown's taller towers, four of them at their true bearings */
  const beacons = L.beacons = [], kc = k * (L.tall ? 1.5 : 1.3), kw = k * 1.15, hMax = hy * .62 / kc;
  { const r = rng(9); let x = R(L.X(azL)) - 6;
    const base = az => az > 352 ? 4 : az < 262 ? 16 : 13;
    for (let xx = 0; xx < W; xx++) { const az = L.AZ(xx + .5); if (shore(az, 2)) box(xx, xx, hy - R((base(az) + (hash(xx >> 2, 5) < .4 ? 2 : hash(xx >> 3, 6) < .5 ? 1 : 0)) * kc * (az > 272.5 && az < 285.5 ? .3 : 1)), hy + 1, B_MAN) }
    const tower = (x, w, h, kind, face, lights) => { h = Math.min(h, hMax);
      const y0 = hy - R(h * kc), x1 = x + w - 1, mid = x + (w >> 1); box(x, x1, y0, hy + 1, B_MAN); let yt = y0;
      if (kind === 1 || kind === 3) { if (w >= 5) { box(x + 1, x1 - 1, y0 - R(3 * kc), y0 - 1, B_MAN); yt = y0 - R(3 * kc) } if (w >= 7) { box(x + 2, x1 - 2, yt - R(2 * kc), yt - 1, B_MAN); yt -= R(2 * kc) } }
      else if (kind === 2) { const sd = r() < .5; box(sd ? x : x + 2, sd ? x1 - 2 : x1, y0 - R(4 * kc), y0 - 1, B_MAN); yt = y0 - R(4 * kc) }
      else if (kind === 4) { const tx = x + 1 + (r() * Math.max(1, w - 4) | 0); box(tx, tx + 2, y0 - 3, y0 - 2, B_MAN); set(tx + 1, y0 - 4, B_MAN); set(tx, y0 - 1, B_MAN); set(tx + 2, y0 - 1, B_MAN) }
      else if (kind === 5) for (let j = 1; j * 1 < (w >> 1) + 1; j++) { box(x + j, x1 - j, y0 - j, y0 - j, B_MAN); yt = y0 - j }
      if (kind === 3) { const sp = R((4 + r() * 4) * kc); box(mid, mid, yt - sp, yt - 1, B_MAN); yt -= sp }
      if (face === 1) { for (let y = y0 + 2; y < hy - R(8 * kc); y += 3) box(x, x1, y, y, B_MAN2) } else if (face === 2) for (let xx = x + 1; xx < x1; xx += 2) box(xx, xx, y0 + 1, hy - R(8 * kc), B_MAN2);
      if (lights) for (let y = y0 + 2; y < hy - R(9 * kc); y += 2) for (let xx = x + 1; xx < x1; xx += 2) if (r() < lights) wins.push([y * W + xx, r(), r() < .38 ? (r() < .5 ? 0 : 1) : 3 + (r() < .4 ? 1 : 0), 0]);
      if (h > 33 || kind === 3) beacons.push([mid, yt, r()]);
    };
    while (x < W + 6) {
      const az = L.AZ(x), w = R((7 + r() * 7) * kw), gap = R((1 + r() * 4) * kw), far = az > 352, mid = az < 262, q = r(), q2 = r(), q3 = r();
      const h = far ? 6 + r() * 4 : mid ? 26 + r() * 18 : 20 + r() * 20, sunGap = az + w / ppd > 273.5 && az < 284.5;
      if (!shore(az, 2) || sunGap) { x += sunGap ? R(4 * kw) : w; continue }
      if (far) { box(x, x + w - 1, hy - R(h * kc), hy + 1, B_MAN) }
      else tower(x, w, h, h < 27 ? (q < .3 ? 4 : q < .6 ? 0 : 2) : q < .34 ? 1 : q < .56 ? 3 : q < .74 ? 5 : q < .9 ? 2 : 0, q2 < .4 ? 1 : q2 < .7 ? 2 : 0, .5 + q3 * .2);
      x += w + gap;
    }
    const M = VIEW.marks, at = m => R(L.X(m[0]));
    { const px = at(M.park432), w = k > 1.15 ? 3 : 2, y0 = hy - R(46 * kc); box(px, px + w - 1, y0, hy, B_MAN); for (let y = y0 + 2; y < hy - R(9 * kc); y += 3) box(px, px + w - 1, y, y, B_MAN2); beacons.push([px, y0, .3]) }   /* the thin tower */
    { const px = at(M.citi), w = R(6 * kw), y0 = hy - R(31 * kc); box(px, px + w - 1, y0, hy, B_MAN); for (let j = 0; j < w; j++) box(px + j, px + j, y0 - (w - j), y0 - 1, B_MAN); beacons.push([px, y0 - w, .7]) }                    /* the slanted roof */
    { const px = at(M.empire), y0 = hy - R(24 * kc); box(px - 3, px + 3, y0, hy, B_MAN); box(px - 2, px + 2, y0 - R(4 * kc), y0, B_MAN); box(px - 1, px + 1, y0 - R(7 * kc), y0, B_MAN); box(px, px, y0 - R(13 * kc), y0, B_MAN); beacons.push([px, y0 - R(13 * kc), .1]) }   /* the stepped tower and its mast */
    { const px = at(M.chrysler), y0 = hy - R(22 * kc); box(px - 2, px + 2, y0, hy, B_MAN); box(px - 1, px + 1, y0 - R(4 * kc), y0, B_MAN); box(px, px, y0 - R(10 * kc), y0, B_MAN) }                                                 /* the crown and spire */
    for (let xx = 0; xx < W; xx++) if (!onIsl(xx) && g[(hy + 1) * W + xx] === B_MAN) set(xx, hy + 1, B_EDGE);   /* past the island it stands on the water: a light edge */
  }
  /* the haze: along the island only, solid just above the canopy and dithered away upwards over the city */
  const cTop = hy - R(4 * k);
  for (let x = 0; x < W; x++) if (onIsl(x)) for (let j = 0; j < 5; j++) { const y = cTop - 1 - j, i = y * W + x; if (y >= 0 && (g[i] === B_MAN || g[i] === B_MAN2)) g[i] = j < 2 ? B_HAZE : B_MANH }
  L.glints = []; { const r = rng(77); for (let i = 0, m = Math.round(W / 8); i < m; i++) L.glints.push([r() * W | 0, r(), r() < .4 ? 0 : 3]) }   /* where the city's lights will lie on the water */
  /* the island */
  const can = new Int16Array(W).fill(-1);
  for (let x = 0; x < W; x++) {
    if (!onIsl(x)) continue;
    const az = L.AZ(x + .5), taper = clamp((end - az) / 9, 0, 1), n = (Math.sin(x * .55) + Math.sin(x * .21 + 2) + Math.sin(x * 1.3 + 1)) / 3;
    const h = Math.max(taper < .12 ? 0 : 1, R((4.6 + n * 1.5) * k * Math.min(1, taper * 1.6)));
    can[x] = wl - h; for (let y = wl - h; y < wl; y++) set(x, y, B_CAN); set(x, wl, B_SEA);
  }
  L.shoreY = new Int16Array(W); for (let x = 0; x < W; x++) L.shoreY[x] = can[x] >= 0 ? wl : hy + 1;
  /* its buildings: body, a lit left edge, a roof line (snow lies on it in winter), a few warm windows */
  const bld = (x0, x1, h, mat, lit, nw, seed) => {
    x0 = R(x0); x1 = Math.max(x0 + 2, R(x1)); const y0 = wl - R(h * k); box(x0, x1, y0, wl - 1, mat); box(x0, x0, y0, wl - 1, lit); box(x0, x1, y0, y0, B_ROOF);
    const r = rng(seed); for (let i = 0; i < nw; i++) wins.push([(y0 + 2 + (r() * Math.max(1, R(h * k) - 6) | 0)) * W + x0 + 2 + (r() * Math.max(1, x1 - x0 - 3) | 0), r() * .8, r() < .5 ? 0 : 1, 1]);
  };
  for (let a = 226.5; a < 266; a += 6) bld(L.X(a), L.X(a + 4.4) - 1, 14 + ((a * 7 | 0) % 3), B_BRK, B_BRKL, 3, a | 0);   /* the apartment slabs, on to the left edge */
  for (const a of [314, 322.6, 331.2, 339.8]) bld(L.X(a), L.X(a + 6.6) - 1, 8, B_BRK, B_BRKL, 2, a | 0);           /* the long low hospital */
  { const a = VIEW.marks.octagon[0], mx = R(L.X(a)), wg = R(11 * k), th = R(11 * k), tw = R(3 * k);                  /* the Octagon: wings, tower, dome, finial */
    box(mx - tw - wg, mx + tw + wg, wl - R(7 * k), wl - 1, B_STONE); box(mx - tw - wg, mx + tw + wg, wl - R(7 * k), wl - R(7 * k), B_ROOF); box(mx - tw - wg, mx - tw - wg, wl - R(7 * k) + 1, wl - 1, B_STONEL);
    box(mx - tw, mx + tw, wl - th, wl - 1, B_STONE); box(mx - tw, mx - tw, wl - th, wl - 1, B_STONEL); box(mx - tw, mx + tw, wl - th, wl - th, B_STONEL);
    box(mx - tw + 1, mx + tw - 1, wl - th - 2, wl - th - 1, B_STONE); box(mx - tw + 2, mx + tw - 2, wl - th - 3, wl - th - 3, B_STONEL); box(mx, mx, wl - th - 5, wl - th - 4, B_STONE);
    wins.push([(wl - th + 3) * W + mx, .05, 2, 1], [(wl - R(7 * k) + 2) * W + mx - tw - 4, .3, 0, 1], [(wl - R(7 * k) + 2) * W + mx + tw + 5, .5, 0, 1]) }
  { const x = R(L.X(VIEW.marks.lighthouse[0])), h = R(6 * k); box(x, x + 1, wl - h, wl - 1, B_STONEL); set(x, wl - h - 1, B_STONE); set(x + 1, wl - h - 1, B_STONE); L.light = x >= 0 && x < W - 1 ? (wl - h) * W + x : -1 }
  /* the canopy's lit edge (top left), frost specks for winter, and the lamps along the sea wall */
  for (let x = 0; x < W; x++) { const y = can[x]; if (y < 0 || y >= wl) continue; const i = y * W + x; if (g[i] === B_CAN && (x === 0 || can[x - 1] >= y || can[x - 1] < 0)) g[i] = B_CANL;
    for (let yy = y + 1; yy < wl; yy++) if (g[yy * W + x] === B_CAN && hash(x * 3, yy * 7) < .13) g[yy * W + x] = B_SPECK;
    if (x < endX - 4 && (x - (L.cx % 10) + 1000) % 10 === 4) lamps.push(x) }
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

/* ---------- foreground: railing, path, grass, two trees and the bench, as an index picture ---------- */
function foreground(L) {
  const { W, H, hy, cx, yb, yr, yw, snow } = L, g = L.fg = new Uint8Array(W * H), M = MAT;
  const set = (x, y, v) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && x < W && y >= 0 && y < H) g[y * W + x] = v };
  const box = (x0, x1, y0, y1, v) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, v) };
  /* the esplanade: path up to the water's edge, a paved pad under the bench, grass in front of the eye. In winter the
     path is trodden snow and the grass lies under drifts */
  const yg = L.yg = yb + (L.tall ? 52 : 43);   /* a tall picture has more path in front of the bench */
  for (let y = yw; y < H; y++) for (let x = 0; x < W; x++) {
    const edge = yg + Math.round(Math.sin(x * .09) * 2 + Math.sin(x * .31 + 1) * 1.2), pad = Math.abs(x - cx) < 62 - (y - yg) * 2 && y < yg + 4, h = hash(x, y);
    if (snow) {
      if (y === yw) set(x, y, M.snow);
      else if (y < edge || pad) set(x, y, hash(x >> 2, y * 3) < .07 ? M.snow3 : hash(x, y) < .04 ? M.snow : M.snow2);
      else { const d = y - edge, dd = d + Math.round(Math.sin(x * .037 + (d >> 5) * 2.1) * 4 + Math.sin(x * .09 + 1) * 1.5), band = Math.floor(dd / 21), m = ((dd % 21) + 21) % 21, on = hash((x + band * 37) >> 4, band) < .62;   /* drifts: a soft broken shadow under each low ridge */
        set(x, y, d < 1 ? M.snow : on && m === 19 ? M.snow3 : on && (m === 18 || (m === 20 && bay(x, y) > .5)) ? M.snow2 : M.snow) }
    } else if (y === yw) set(x, y, M.curb);
    else if (y < edge || pad) { const pv = y > yb + 30 && Math.abs(x - cx) < 64; set(x, y, pv ? ((x + (y & 2 ? 2 : 0)) % 4 === 0 || y % 3 === 0 ? M.pad2 : M.pad) : hash(x >> 1, y) < .12 || bay(x, y) > .9 ? M.path2 : M.path) }
    else { const d = y - edge; set(x, y, d < 1 ? M.shade : h < .16 ? M.grass3 : h > .8 || bay(x, y + (x >> 3)) > .86 ? M.grass2 : M.grass) }
  }
  if (snow) {   /* two pairs of footprints come in from the right along the path and turn to the bench */
    for (const off of [0, 6]) for (let x = W - 3 - off, i = 0; x > cx + 53; x -= 5, i++) { const y = yb + 29 + off + Math.round(Math.sin(x * .05) * 2) + (i & 1 ? 3 : 0); set(x, y, M.snow4); set(x + 1, y, M.snow4); set(x, y + 1, M.snow3); set(x + 1, y + 1, M.snow3) }
  } else {      /* fallen petals */
    const r = rng(88); for (let i = 0, n = W * (H - yw) / 80; i < n; i++) { const x = r() * W | 0, y = yw + 2 + (r() * (H - yw - 3) | 0), near = Math.min(x, W - x) < W * .3 || y > yg; if (near || r() < .35) { set(x, y, r() < .5 ? M.bl3 : M.bl2); if (r() < .3) set(x + 1, y, M.bl4) } } }
  /* the railing along the water: pickets, a top and a foot rail, a post every 24 px (snow on the rail and the posts) */
  const RL = snow ? M.wrail : M.rail;
  for (let x = 0; x < W; x++) {
    const post = (x - cx + 1200) % 24 === 12;
    set(x, yr, RL); set(x, yr + 1, snow ? RL : M.railLit); set(x, yw - 2, RL); if (snow) set(x, yr - 1, hash(x, 9) < .12 ? M.snow2 : M.snow);
    if (post) { box(x, x + 1, yr - 2, yw, RL); set(x, yr - 3, snow ? M.snow : RL); if (snow) { set(x + 1, yr - 3, M.snow); set(x, yr - 4, M.snow2) } else set(x, yr - 1, M.railLit) }
    else if ((x - cx + 1200) % 4 === 0) box(x, x, yr + 2, yw - 1, RL);
  }
  /* trees: one each side of the bench; in a wide picture farther apart, so the sun stands between them */
  const tx0 = Math.max(9, cx - (L.tall ? 84 : Math.max(112, Math.round(W * .38)))), tx1 = Math.min(W - 10, cx + (L.tall ? 82 : Math.max(116, Math.round(W * .36))));
  tree(L, set, tx0, yg + 9, 1, 3); tree(L, set, tx1, yg + 5, -1, 11);
  /* the bench, from behind: iron ends and a middle leg (the back slats are drawn over the people: L.slats) */
  const bw = 46, sl = L.slats = [], put = (x, y, v) => { if (x >= 0 && x < W && y >= 0 && y < H) sl.push(y * W + x, v) };
  const SL = snow ? [M.wslat, M.wslat2, M.wslat2] : [M.slat, M.slat2, M.slatLit], IR = snow ? [M.wiron, M.wiron2] : [M.iron, M.iron2];
  for (let x = cx - bw - 3; x <= cx + bw + 3; x++) for (let y = yb + 37; y <= yb + 39; y++) if (Math.abs(x - cx) < bw + 4 - (y - yb - 37) * 3 && bay(x, y) > (y === yb + 37 ? .2 : .5)) set(x, y, snow ? M.snow4 : M.shade);
  for (let y = yb; y <= yb + 20; y++) { const q = (y - yb) % 4; if (q === 3) continue; for (let x = cx - bw; x <= cx + bw; x++) put(x, y, y === yb ? SL[2] : q === 0 ? SL[1] : SL[0]) }
  for (let x = cx - bw - 1; x <= cx + bw + 1; x++) { put(x, yb + 23, SL[1]); put(x, yb + 24, SL[0]) }   /* the seat's back edge */
  for (const s of [-1, 0, 1]) {
    const x = cx + s * (bw - 2);
    for (let y = yb - 1; y <= yb + 37; y++) { put(x, y, IR[0]); put(x + 1, y, y < yb + 25 ? IR[1] : IR[0]) }
    put(x - 1, yb + 37, IR[0]); put(x + 2, yb + 37, IR[0]); put(x - 1, yb + 36, IR[0]); put(x + 2, yb + 36, IR[0]);
    if (s) for (let a = 0; a <= 16; a++) { const t = -1.5708 + a / 16 * 1.75, ax = x + .5 + s * 2, px = Math.round(ax + s * Math.cos(t) * 6), py = Math.round(yb + 23 + Math.sin(t) * 7); put(px, py, IR[0]); if (snow && a < 9) put(px, py - 1, M.snow) }   /* the arm: a quarter hoop */
  }
  if (snow) {   /* snow lies on the top slat and the seat's edge, except where they sit */
    for (let x = cx - bw; x <= cx + bw; x++) { const sat = x > cx - 27 && x < cx + 29; if (!sat) { put(x, yb - 2, hash(x, 4) < .2 ? M.snow2 : M.snow); put(x, yb - 1, M.snow2); put(x, yb + 22, M.snow) } }
  }
  lamp(L, set, box);   /* the park lamp, in both versions */
}
/* the park lamp right of the bench: a post, an arm and a lantern (snow on it in winter); L.lampAt is where its light comes from */
function lamp(L, set, box) {
  const { cx, yb, hy } = L, M = MAT, x = cx + (L.tall ? 63 : 70), y0 = hy - 26, y1 = yb + 41;
  box(x, x + 1, y0 + 6, y1, M.wiron); box(x - 1, x + 2, y1 - 1, y1 + 1, M.wiron); box(x - 1, x + 2, y1 - 9, y1 - 8, M.wiron2); for (let y = y0 + 8; y < y1 - 10; y += 2) set(x + 1, y, M.wiron2);
  box(x - 2, x + 3, y0 + 5, y0 + 5, M.wiron); box(x - 2, x + 3, y0 - 1, y0 - 1, M.wiron); if (L.snow) { box(x - 3, x + 4, y0 - 2, y0 - 2, M.snow); box(x - 1, x + 2, y0 - 3, y0 - 3, M.snow) } else { box(x - 1, x + 2, y0 - 2, y0 - 2, M.wiron); set(x, y0 - 3, M.wiron2); set(x + 1, y0 - 3, M.wiron2) } box(x - 1, x + 2, y0, y0 + 4, M.lampG); set(x - 2, y0 + 2, M.wiron); set(x + 3, y0 + 2, M.wiron);
  for (let xx = x - 5; xx <= x + 6; xx++) for (let yy = y1 + 1; yy <= y1 + 2; yy++) if (bay(xx, yy) > .4) set(xx, yy, L.snow ? M.snow3 : M.shade);
  L.lampAt = [x + .5, y0 + 2, y1];
}
function tree(L, set, x0, yBase, dir, seed) {
  const { W, H, hy, cx, yb, snow } = L, M = MAT, r = rng(seed), fork = yb - 14 - (r() * 6 | 0), g = L.fg, T1 = snow ? M.wtrunk : M.trunk, T2 = snow ? M.wtrunk2 : M.trunk2, TW = snow ? M.wtrunk : M.twig;
  const lean = y => x0 + Math.round((yBase - y) * .05 * dir + Math.sin((yBase - y) * .07 + seed) * 1.2);
  for (let y = yBase + 2; y >= fork; y--) {
    const c = lean(y), hw = y > yBase - 2 ? 5 : y > yBase - 9 ? 4 : 3;
    for (let x = c - hw; x <= c + hw; x++) { const e = x - (c - hw), h = hash(x * 3 + seed, y >> 1); set(x, y, e < 2 ? T2 : (y % 5 === (x >> 2) % 5 && h < .7) ? (snow ? T2 : M.trunk3) : h < .22 ? T2 : T1) }
  }
  if (snow) for (let x = lean(yBase) - 7; x <= lean(yBase) + 7; x++) { set(x, yBase + 3, M.snow); if (Math.abs(x - lean(yBase)) > 4) set(x, yBase + 2, M.snow) }
  /* limbs fan up and out. Blossom sits along the outer ones in a handful of clumps, kept clear of the middle of the
     view, of the two heads and of the sun's way down; in winter the limbs are bare, with snow along their upper sides */
  const sunL = L.X(VIEW.sun[0]) - 13, sunR = L.X(VIEW.sun[2]) + 13, sunT = hy - 8.6 * L.ppd - 12;
  const clear = (x, y) => !(x > sunL && x < sunR && y > sunT) && y < hy - 26 - Math.max(0, (L.tall ? 60 : 74) - Math.abs(x - cx)) * (L.tall ? 2.3 : 1.05);
  const zw = (L.tall ? 60 : 74) - 10, puffs = [], lines = [], limb = (x, y, a, len, w, dep) => {
    for (let i = 0; i < len; i++) {
      x += Math.sin(a); y -= Math.cos(a); a += (r() - .5) * .16 - a * .012;
      if ((dep >= 1 && Math.abs(x - cx) < zw && !clear(x, y)) || (Math.abs(x - cx) < 36 && y > yb - 52)) return;
      for (let q = 0; q < w; q++) set(x + q - (w >> 1), y, w > 1 && q === 0 ? T2 : TW);
      if (snow && dep <= 3 && Math.abs(Math.sin(a)) > .22 && i > 1) lines.push(Math.round(x), Math.round(y), Math.abs(Math.sin(a)) > .75 ? 0 : Math.sin(a) > 0 ? -((w >> 1) + 1) : (w - (w >> 1)));
      if (dep >= 1 && r() < .17 + dep * .08 && clear(x, y)) puffs.push([x + (r() - .5) * 6, y + (r() - .5) * 5, 2.8 + r() * (dep > 1 ? 4 : 2.8)]);
    }
    if (snow && dep <= 2) lines.push(Math.round(x), Math.round(y) - 1, 99);
    if (dep < 4 && len > 5) { const n = dep === 0 ? 3 : 2; for (let q = 0; q < n; q++) limb(x, y, a + (q - (n - 1) / 2) * (.62 + r() * .3) + (r() - .5) * .2, len * (.66 + r() * .16), Math.max(1, w - 1), dep + 1) }
    else if (clear(x, y)) puffs.push([x, y, 3 + r() * 3]);
  };
  const reach = L.tall ? fork * .3 : Math.min(40, fork * .3);
  for (const a of L.tall ? [-.7, -.34, -.04, .2] : [-1.05, -.42, .14, .66]) limb(lean(fork), fork, a * (dir > 0 ? 1 : -1) + dir * (L.tall ? .12 : .22), reach * (.8 + r() * .3), 3, 0);
  if (snow) {   /* snow on the limbs, small clumps where they fork */
    for (let i = 0; i < lines.length; i += 3) { const x = lines[i], y = lines[i + 1], d = lines[i + 2]; if (x < 0 || x >= W || y < 1 || y >= H) continue;
      if (d === 99 || d === 0) { let yy = y; while (yy > 0 && TREE.includes(g[yy * W + x])) yy--; set(x, yy, M.snow); if (d === 99) { set(x + 1, yy, M.snow); set(x, yy - 1, M.snow2) } }
      else if (x + d >= 0 && x + d < W && !TREE.includes(g[y * W + x + d])) set(x + d, y, hash(x, y) < .25 ? M.snow2 : M.snow) }
    return;
  }
  /* clumps: every puff belongs to the nearest of six centres and is shaded as part of it, lit from below left */
  const cl = []; for (let q = 0; q < 6 && puffs.length; q++) { let best = 0, bd = -1; for (let i = 0; i < puffs.length; i++) { let d = 1e9; for (const c of cl) d = Math.min(d, Math.hypot(puffs[i][0] - c[0], puffs[i][1] - c[1])); if (!cl.length) d = puffs[i][2]; if (d > bd) { bd = d; best = i } } cl.push([puffs[best][0], puffs[best][1], 0, 0, 0, 0]) }
  const own = puffs.map(p => { let b = 0, bd = 1e9; cl.forEach((c, i) => { const d = Math.hypot(p[0] - c[0], p[1] - c[1]); if (d < bd) { bd = d; b = i } }); const c = cl[b]; c[2] += p[0]; c[3] += p[1]; c[4]++; return b });
  for (const c of cl) { c[0] = c[2] / c[4]; c[1] = c[3] / c[4]; c[5] = 6 } puffs.forEach((p, i) => { const c = cl[own[i]]; c[5] = Math.max(c[5], Math.hypot(p[0] - c[0], p[1] - c[1]) + p[2]) });
  puffs.forEach(([px, py, pr], pi) => { const c = cl[own[pi]]; for (let dy = -Math.ceil(pr); dy <= pr; dy++) for (let dx = -Math.ceil(pr) - 1; dx <= pr + 1; dx++) {
    const x = Math.round(px + dx), y = Math.round(py + dy), q = Math.hypot(dx / 1.25, dy) / pr; if (q > 1 || x < 0 || x >= W || y < 0 || y >= H) continue;
    const h = hash(x * 7 + seed, y * 3), i = y * W + x, under = g[i]; if (q > .72 && h < (q - .72) * 2.2 && under !== M.twig && under !== M.trunk2) continue;   /* airy at the rim, but never a hole onto a twig */
    const lit = (-(x - c[0]) * .5 + (y - c[1]) * .85) / c[5] + (-dx * .3 + dy * .5) / pr * .35 + (h - .5) * .28;
    g[i] = lit > .52 ? M.bl4 : lit > .02 ? M.bl3 : lit > -.74 ? M.bl2 : M.bl1;
  } });
}

/* ---------- the two of them, from behind (x from the middle of the bench, y from the top of its back) ----------
   Simple pixel-art heads, 19 x 20: a dark outline round each hair mass with one or two highlight clusters, three skin
   tones, the eye at mid-head under a dark brow or lash line, a 1-px nose in profile, 1-2 px of rose for the lips.
   From behind (0), turning (1: a lost profile, cheek and lash showing), in profile (2: eye, nose, lips, chin). In the
   kiss the eyes close to lash lines and the lips meet; the noses touch at the tip. */
const SPR = (rows, pal, neck) => { const p = []; rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] !== '.') p.push(x, y, MAT[pal[r[x]]]) }); return { w: rows[0].length, h: rows.length, p, neck: neck || 99 } };
const PAL = { k: 'hairA2', h: 'hairA', j: 'hairA3', J: 'hairA4', s: 'skinA', t: 'skinA2', u: 'skinA3', o: 'skinAo', e: 'eyeA', a: 'lash', l: 'lips', L: 'lips2', w: 'white',
  K: 'hairBo', G: 'hairB', H: 'hairB2', I: 'hairB3', S: 'skinB', T: 'skinB2', U: 'skinB3', O: 'skinBo', B: 'beard', C: 'beard2', b: 'eyeB', m: 'mouth', n: 'brow' };
const ed = (rows, ch) => rows.map((r, y) => r.split('').map((c, x) => { const k = ch.find(q => q[0] === x && q[1] === y); return k ? k[2] : c }).join(''));
const A_BACK_R = [
  '......kkkkkkk......', '....kkhhhhhhhkk....', '..khhhhjjjhhhhhk...', '.khhhjjhhhhhhhhhk..', '.khhjhhhhhhhhhhhhk.', 'khhhhhhhhhhhhhhhhk.', 'khhhhhhhhhhhhhhhhhk', 'khhhhJhhhhhhhhhhhhk',
  'khhhhJhhhhhhhhJhhhk', 'khhhJhhhhhhhhhJhhhk', 'khhhJhhhhhhhhhhJhhk', 'khhhJhhhhhhhhhhJhhk', 'khhhhhhhhhhhhhhhhhk', 'khhhhhhhhhhhhhhhhhk', 'khhhhhhhhhhhhhhhhhk', 'khhhhhhhhhhhhhhhhhk',
  'khhhhhhhhhhhhhhhhhk', 'khhhhhhhhhhhhhhhhhk', '.khhhhhhhhhhhhhhhk.', '.khhhhhhhhhhhhhhhk.'];
const A_PRO_R = [   /* facing right, towards him */
  '......kkkkk........', '....kkhhhhhkk......', '...khhhhjjhhhk.....', '..khhhjjhhhhhhk....', '.khhjJhhhhhhhhhk...', '.khhhhhhhhhhhhhhk..', 'khhhhhhhhhhhhhhuuo.', 'khhhhhhhhhhhhJuuuo.',
  'khhhhhhhhhhhJtaaso.', 'khhhhhhhhhhJssweso.', 'khhhhhhhhhutsssesso', 'khhhhhhhhJtussssso.', 'khhhhhhhhhhtsssssl.', 'khhhhhhhhhhttsssLl.', 'khhhhhhhhhhttssso..', 'khhhhhhhhhhhttoo...',
  'khhhhhhhhhhJts.....', 'khhhhhhhhhhhts.....', '.khhhhhhhhhJts.....', '.khhhhhhhhhhts.....'];
const B_BACK_R = [
  '......KK.KKKK......', '....KKIIKGGGGKK....', '...KIIIIGGGGGGHK...', '..KIIIGGGGGGGGGHK..', '..KIIGGGGGGGGGGHHK.', '.KIIGGGGGGGGGGGGHK.', '.KIGGGGGGGGGGGGHHK.', '.KGGGGGGGGGGGGGHHK.',
  '.KGGGGGGGGGGGGHHHK.', 'TKGGGGGGGGGGGGHHHKT', 'TKGGGGGGGGGGGHHHHKT', '.TKGGGGGGGGGHHHHKT.', '.BTKHGHGGGHHHHKTB..', '..BTKKHKHHKHKKTB...', '..BTSSSSSSSSSSTB...', '....TSSSSSSSSST....',
  '....TSSSSSSSSST....', '....TSSSSSSSSST....', '....TSSSSSSSSST....', '....TSSSSSSSSST....'];
const B_PRO_R = [   /* facing left, towards her */
  '.......KK.KK.......', '....KKKIIKGGKK.....', '...KIIIIGGGGGGK....', '..KIIGGIGGGGGGGHK..', '.KIIGGGGGGGGGGGHHK.', '.KIGGGGGGGGGGGGGHHK', '.KGIGGIGGGGGGGGGHHK', '.OUGUUGIGGGGGGGHHHK',
  '.OUnnnUSSGGGGGGHHK.', '.OSbwSSSSCTTTGHHHK.', 'OSSbSSSSSCTnTHHHHK.', '.OSSSSSSSCTnTHHHK..', '..BBSSSSSBBTTTHK...', '.mmBBBSSBBBBTTT....', '.BBBBBBBBBBBTS.....', '..BBBBBBBBBCSS.....',
  '...CCCCCCCCSS......', '........TSSS.......', '........TSSS.......', '........TSSS.......'];
const A_BACK = SPR(A_BACK_R, PAL), B_BACK = SPR(B_BACK_R, PAL, 14), A_PRO = SPR(A_PRO_R, PAL, 16), B_PRO = SPR(B_PRO_R, PAL, 17);
const A_TURN = SPR(ed(A_BACK_R, [[17, 8, 'a'], [18, 8, 'a'], [16, 9, 'u'], [17, 9, 's'], [16, 10, 't'], [17, 10, 's'], [18, 10, 'o'], [16, 11, 't'], [17, 11, 's'], [16, 12, 't'], [17, 12, 'o'], [16, 13, 't'], [17, 13, 'o']]), PAL);
const B_TURN = SPR(ed(B_BACK_R, [[0, 8, 'n'], [1, 8, 'n'], [1, 9, 'S'], [2, 9, 'U'], [0, 10, 'O'], [1, 10, 'S'], [2, 10, 'S'], [1, 11, 'S'], [2, 11, 'T'], [1, 12, 'B'], [2, 12, 'B'], [3, 12, 'B'], [2, 13, 'B'], [3, 13, 'C']]), PAL, 14);
const A_KISS = SPR(ed(A_PRO_R, [[14, 9, 's'], [15, 9, 's'], [14, 10, 'a'], [15, 10, 'a'], [17, 12, 'l'], [18, 12, 'l'], [17, 13, 'L'], [18, 13, 'l']]), PAL, 16);
const B_KISS = SPR(ed(B_PRO_R, [[3, 9, 'S'], [4, 9, 'S'], [3, 10, 'n'], [4, 10, 'n'], [0, 13, 'm']]), PAL, 17);
const lerp = (a, b, t) => a + (b - a) * t, ez = t => smooth(t, 0, 1), PI_ = Math.PI;
const ARM = [15, 12];   /* his bones, game px: shoulder to elbow, elbow to wrist (0.55 : 0.45) */
/* where everything is at time T: which way each head faces (0 away, 1 turning, 2 in profile), how far they lean
   together, how far her head has come to rest on his shoulder, how far his arm has come round her */
function pose(T) {
  const lean = T < TL.lean ? 0 : T < TL.kiss ? ez((T - TL.lean) / (TL.kiss - TL.lean)) : T < TL.part ? 1 : T < TL.back ? 1 - ez((T - TL.part) / (TL.back - TL.part)) * .6 : T < TL.settle ? .4 * (1 - ez((T - TL.back) / (TL.settle - TL.back))) : 0;
  const rest = ez(clamp((T - TL.settle - 1.2) / 1.3, 0, 1));   /* her head comes to his shoulder just after his arm is round her */
  const turn = (t0, t1) => T < t0 ? 0 : T < t0 + .22 ? 1 : T < t1 ? 2 : T < t1 + .22 ? 1 : 0;
  return { lean, rest, him: turn(TL.glance, TL.back), her: turn(TL.turn, TL.back + .3), arm: clamp((T - TL.settle) / 1.6, 0, 1), kiss: T >= TL.kiss && T < TL.part, glance: T >= TL.glance && T < TL.lean };
}
function people(L, T, out) {
  const { cx, yb, W, H, snow } = L, M = MAT, P = pose(T), R = Math.round;
  const set = (x, y, v) => { x += cx; y += yb; if (x >= 0 && x < W && y >= 0 && y < H) out[y * W + x] = v };
  const has = (x, y) => { x += cx; y += yb; return x >= 0 && x < W && y >= 0 && y < H && out[y * W + x] };
  /* a sprite; its neck rows (from s.neck down) only fill pixels nothing else holds, so a collar or the hair lies over them */
  const sp = (s, x0, y0, shear) => { for (let k = 0; k < s.p.length; k += 3) { const yy = s.p[k + 1], x = x0 + s.p[k] + (shear ? R((s.h - 1 - yy) * shear) : 0), y = y0 + yy; if (yy >= s.neck && has(x, y)) continue; set(x, y, s.p[k + 2]) } };
  const k = P.lean, q = P.rest, lift = y => clamp(1 - (y + 6) / 28, 0, 1), fat = snow ? 1 : 0;   /* a lean bends the shoulders, not the hips; winter coats are a pixel wider */
  const late = snow && warp(T) > 45 ? clamp((warp(T) - 45) / 6, 0, 1) : 0;                                 /* snow settling on shoulders */
  /* her coat: round shoulders, lit along the left edge by the low sun */
  const CA = snow ? [M.wcoat, M.wcoat2, M.wcoat3] : [M.coat, M.coat2, M.coat3];
  const aX = k * 3 + q * (snow ? 5 : 4), aTop = -19 + R(q), aC = y => -14 + R(aX * lift(y)), aHW = d => (d === 0 ? 7 : d === 1 ? 10 : d === 2 ? 12 : 13) + fat;
  for (let y = aTop; y <= 24; y++) { const d = y - aTop, hw = aHW(d), c = aC(y); for (let x = c - hw; x <= c + hw; x++) set(x, y, x === c - hw || (d === 0 && x < c) ? CA[2] : x >= c + hw - 1 ? CA[1] : CA[0]) }
  /* his jacket: broader, a collar, a seam down the back (in winter a quilted puffer with a hood) */
  const CB = snow ? [M.puff, M.puff2, M.puff3] : [M.jack, M.jack2, M.jack3];
  /* the puffer's quilting, one rule for back, shoulders and arms at rest: a channel every 6 rows, curving down
     towards the sides as round a body, a 1-px seam (shade) and below it the lit top of the next puff, dithered
     away from the light (lit side left) so it never reads as a bar */
  const quilt = (x, y) => { const c = bC(y), hw = bHW(clamp(y - bTop, 0, 30)), e = clamp((x - c) / hw, -1.3, 1.3), k = (((y - bTop + Math.round(e * e * 1.6)) % 6) + 6) % 6;
    return y - bTop < 3 ? 0 : k === 5 ? 1 : k === 0 && bay(x, y) > .55 + e * .35 ? 2 : 0 };
  /* an athletic build: a broad back, round deltoids (the widest rows), a slight taper to the waist; the puffer fuller */
  const bX = -k * 3 - q, bTop = -22 + R(k * .5 + q), bC = y => 15 + R(bX * lift(y)), bfat = snow ? 2 : 0;
  const bHW = d => ([9, 13, 15, 16, 17, 17, 17, 17, 17][d] || Math.max(15, 17 - ((d - 8) >> 2))) + bfat;
  for (let y = bTop; y <= 24; y++) { const d = y - bTop, hw = bHW(d), c = bC(y), up = d > 0 ? bHW(d - 1) : -1, cu = bC(y - 1);
    for (let x = c - hw; x <= c + hw; x++) { const top = x < c && (d === 0 || x < cu - up);   /* the lit curve over the shoulder */
      set(x, y, x === c - hw || top ? CB[2] : x >= c + hw - 1 || (x > c && d > 0 && x > cu + up) ? CB[1] : snow ? CB[quilt(x, y)] : (x === c && d > 3 ? CB[1] : CB[0])) } }
  { const cS = bC(bTop + 5);   /* both shoulder caps, round, unioned with his back (the arms hang from their middles) */
    for (const sd of [-1, 1]) { const ox = cS + sd * 12; for (let y = bTop; y <= bTop + 10; y++) for (let x = ox - 6; x <= ox + 6; x++) if (((x + .5 - ox) / 5.5) ** 2 + ((y + .5 - bTop - 5) / 5) ** 2 <= 1) { const lit = y === bTop || !(((x + .5 - ox) / 5.5) ** 2 + ((y - .5 - bTop - 5) / 5) ** 2 <= 1) && y < bTop + 5; set(x, y, lit && (sd < 0 || x < ox) ? CB[2] : snow ? CB[quilt(x, y)] : CB[0]) } } }
  let torsoW, capOn;   /* (tests) his back's width and the near shoulder cap, before anything lies over them */
  { const cS = bC(bTop + 5), row = bTop + 8; let l = cS, r = cS; while (CB.includes(has(l - 1, row))) l--; while (CB.includes(has(r + 1, row))) r++; torsoW = r - l + 1; capOn = CB.includes(has(cS - 12, bTop + 5)) }
  if (snow) { const c = aC(aTop + 1), hw = aHW(1) + 1; for (let x = c - hw; x <= c + hw; x++) { const b = (x * 7 + 3) % 5 < 2 ? 1 : 0; set(x, aTop - 1 - b, M.fur3); set(x, aTop - b, M.fur3); set(x, aTop + 1, M.fur); set(x, aTop + 2, (x + 1) % 4 === 0 ? M.fur2 : M.fur); if ((x + 2) % 3 !== 0) set(x, aTop + 3, M.fur2) } }   /* a fur collar across her shoulders */
  /* heads: they lean in for the kiss (nose tip to nose tip, lips meeting); afterwards hers comes to rest on his
     shoulder, tipped towards him, and his tips towards hers */
  const hx = R(-23 + k * 4 + q * 8), hy0 = R(-36 - k + q * 2), mx = R(6 - k * 6 - q * 2) - (P.glance && !k ? 1 : 0), my = R(-39 + k * 2 + q), shA = q * .24, shB = -q * .1;
  /* her hair down her back: one mass with an outline, a sheen down it and a notched hem. Across, from 0 (her
     left) to 1; in profile it hangs behind her head only */
  const pro = P.her === 2, hTop = hy0 + 13, hEnd = -2;
  const fall = (f0, f1) => { for (let y = hTop; y <= hEnd; y++) { const f = (y - hTop) / (hEnd - hTop), o = R((A_BACK.h - 1 - 13) * shA);
      const l = R(lerp(hx + o, aC(y) - 10, f)), r = R(lerp(hx + o + (pro ? 11 : 18), aC(y) + (pro ? 2 : 8), f)), u0 = l + R((r - l) * f0), u1 = l + R((r - l) * f1);
      for (let x = u0; x <= u1; x++) { const u = x - l; if (y >= hEnd - 1 && (u % 4 === 1 || (y === hEnd && u % 4 === 2))) continue;
        set(x, y, x === l ? M.hairA2 : x === r ? (pro && (y & 3) ? M.hairA4 : M.hairA2) : (u === 4 || u === r - l - 4) && y % 4 !== 0 ? M.hairA4 : M.hairA) } } };
  const headA = () => sp(P.her === 2 ? (P.kiss ? A_KISS : A_PRO) : P.her === 1 ? A_TURN : A_BACK, hx, hy0, shA);
  const headB = () => sp(P.him === 2 ? (P.kiss ? B_KISS : B_PRO) : P.him === 1 ? B_TURN : B_BACK, mx, my, shB);
  /* his collar (or his hood in winter): a soft roll behind his neck */
  const collar = () => { const c = bC(bTop) + (P.him === 2 ? -1 : 0);
    if (snow) for (let x = c - 6; x <= c + 6; x++) { if (Math.abs(x - c) < 5) set(x, bTop - 3, CB[2]); set(x, bTop - 2, x < c - 3 ? CB[2] : x > c + 3 ? CB[1] : CB[0]); set(x, bTop - 1, x > c + 4 ? CB[1] : CB[0]) }
    else for (let x = c - 6; x <= c + 6; x++) { set(x, bTop - 1, x < c ? CB[2] : CB[0]); set(x, bTop - 2, x < c - 1 ? CB[2] : CB[0]) } };
  fall(0, 1); collar(); headB(); headA();   /* the collar first: his face and beard always lie over it */
  /* his arms: a simple rig drawn on the lattice every frame. Each arm is two bones of fixed length, shoulder to
     elbow (ARM[0]) and elbow to wrist (ARM[1]), drawn as tapered capsules (upper arm 9.5 px across at the shoulder
     to 7 at the elbow, forearm 6) with a round elbow, a cuff and a 4 x 5 hand, and hung from a round shoulder cap
     unioned with the back. The right arm rests at his side. The left one is animated by its joint angles over 1.6 s
     at the settle: rest (arm down, elbow a little bent, hand by the hip), the shoulder abducts and extends back as
     the elbow flexes, the arm passes behind her at shoulder height elbow first, the elbow opens as the forearm comes
     over her far shoulder, and the hand settles there (the last pose by two-bone IK, elbow up). Angles are clamped
     to human ranges; lengths and widths never change. Drawn over her hair */
  const rig = P.rig = { L: ARM, arms: [] };
  { const cS = bC(bTop + 5), lift = P.arm > .05 ? 1 : 0, edge = y => aC(y) - aHW(y - aTop);
    const ShL = [cS - 12, bTop + 5 - lift], ShR = [cS + 12, bTop + 5];
    rig.torso = torsoW; rig.cap = capOn;
    const ik = (S, T, up) => { const dx = T[0] - S[0], dy = T[1] - S[1], d = clamp(Math.hypot(dx, dy), Math.abs(ARM[0] - ARM[1]) + .5, ARM[0] + ARM[1] - .5), a = Math.atan2(dy, dx);
      const al = Math.acos(clamp((ARM[0] * ARM[0] + d * d - ARM[1] * ARM[1]) / (2 * ARM[0] * d), -1, 1)), t1 = a + (up ? al : -al);
      const E = [S[0] + Math.cos(t1) * ARM[0], S[1] + Math.sin(t1) * ARM[0]], w = v => Math.atan2(Math.sin(v), Math.cos(v)); return [(w(t1) + 2 * Math.PI) % (2 * Math.PI), w(Math.atan2(T[1] - E[1], T[0] - E[0]) - t1)] };
    const PI = Math.PI, F = [edge(aTop + 2) + 1, aTop + 1];
    /* key poses: [time, shoulder angle (0 right, PI/2 down, PI left), elbow bend (forearm angle minus upper arm angle)] */
    const fin = ik(ShL, [F[0] - 2, F[1] + 4], true), pre = ik(ShL, [F[0] - 2, F[1] + 5], true), over = ik(ShL, [F[0] - 1, F[1] - 3], true);
    const KEYS = [[0, PI / 2 + .12, -.2], [.25, PI / 2 + .95, -.95], [.5, PI + .1, -.6], [.72, over[0], over[1]], [.9, pre[0], pre[1]], [1, fin[0], fin[1]]];
    const t = P.arm; let j = 0; while (j < KEYS.length - 2 && t > KEYS[j + 1][0]) j++;
    const [t0, a0, b0] = KEYS[j], [t1, a1, b1] = KEYS[j + 1], u = ez(clamp((t - t0) / (t1 - t0), 0, 1));
    const th1 = clamp(lerp(a0, a1, u), PI / 2 - .3, PI + .45), th2 = clamp(lerp(b0, b1, u), -2.4, .15);
    rig.arms.push(limb(ShL, th1, th2, -1, P.arm === 0), limb(ShR, PI / 2 - .12, .2, 1, true));   /* an arm at rest is part of the back's silhouette */
  }
  function limb(Sh, th1, th2, side, merge) {
    const E = [Sh[0] + Math.cos(th1) * ARM[0], Sh[1] + Math.sin(th1) * ARM[0]], f2 = th1 + th2, Wr = [E[0] + Math.cos(f2) * ARM[1], E[1] + Math.sin(f2) * ARM[1]];
    const m = new Map(), key = (x, y) => (y + 200) * 1000 + x + 500;
    const capsule = (A, B, r0, r1, part, s0, bulge) => { const L = Math.hypot(B[0] - A[0], B[1] - A[1]), rm = Math.max(r0, r1) + 1;
      for (let y = Math.floor(Math.min(A[1], B[1]) - rm); y <= Math.ceil(Math.max(A[1], B[1]) + rm); y++) for (let x = Math.floor(Math.min(A[0], B[0]) - rm); x <= Math.ceil(Math.max(A[0], B[0]) + rm); x++) {
        const px = x + .5 - A[0], py = y + .5 - A[1], uu = clamp((px * (B[0] - A[0]) + py * (B[1] - A[1])) / (L * L), 0, 1), dd = Math.hypot(px - uu * (B[0] - A[0]), py - uu * (B[1] - A[1]));
        if (dd <= lerp(r0, r1, uu) + (bulge ? .45 * Math.sin(PI_ * Math.min(1, uu * 1.4)) : 0)) { const k0 = key(x, y); if (!m.has(k0) || part >= m.get(k0)[2]) m.set(k0, [x, y, part, s0 + uu * L]) } } };
    capsule(Sh, E, 4.75, 3.5, 0, 0, true); capsule(E, Wr, 3, 3, 1, ARM[0], false);
    const cuff = ARM[0] + ARM[1] - 1.6, pts = [];
    /* a raised arm is outlined on its own: lit on top and outside, shaded underneath and on the inner side. An arm at
       rest merges into the back: the back's pixels count as its own, so only its outer contour shows (lit on the
       left, in shade on the right, as the back's edges are), with a faint 1-px line where it meets the back low down;
       the snowy puffer's bands run across back and sleeve by row, as one garment */
    const backPx = new Set(); if (merge) for (const [x, y] of m.values()) if (CB.includes(has(x, y))) backPx.add(key(x, y));
    const body = new Set(); if (merge) for (const [x, y] of m.values()) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0, 2]]) if (!m.has(key(x + dx, y + dy)) && CB.includes(has(x + dx, y + dy))) body.add(key(x + dx, y + dy));
    const on = (x, y) => m.has(key(x, y)) || body.has(key(x, y));
    for (const [x, y, part, sl] of m.values()) { const up = !on(x, y - 1), dn = !on(x, y + 1), dn2 = !on(x, y + 2), out = !on(x + side, y), inn = !on(x - side, y), d = y - bTop;
      if (merge) { const onBack = backPx.has(key(x, y));
        if (sl > 11 && sl < 15.5 && !m.has(key(x - side, y)) && onBack) set(x, y, CB[1]);   /* the crease at the elbow */
        else if (!onBack) set(x, y, sl > cuff ? (up ? CB[2] : CB[1]) : out ? (side < 0 ? CB[2] : CB[1]) : snow ? CB[quilt(x, y)] : CB[0]) }
      else set(x, y, sl > cuff ? (up ? CB[2] : CB[1]) : up || (out && !dn) ? CB[2] : dn || (part === 0 && dn2) || inn ? CB[1] : snow && Math.floor(sl) % 6 === 5 ? CB[1] : snow && Math.floor(sl) % 6 === 0 && up === false && !m.has(key(x, y - 2)) ? CB[2] : CB[0]);
      pts.push(x, y) }
    const hd = [Math.cos(f2), Math.sin(f2)], hx = Math.round(Wr[0] + hd[0] * 2 - 2), hy = Math.round(Wr[1] + hd[1] * 2 - 2), HP = { S: M.skinB, T: M.skinB2, U: M.skinB3 };
    const HAND = side < 0 ? ['.US.', 'USSS', 'SSST', 'SSST', '.ST.'] : ['.UU.', 'USSS', 'SSST', 'SSST', '.TT.'];
    HAND.forEach((r, yy) => { for (let xx = 0; xx < 4; xx++) if (r[xx] !== '.') { set(hx + xx, hy + yy, HP[r[xx]]); pts.push(hx + xx, hy + yy) } });
    return { Sh, E, Wr, th1, th2, pts, hand: [hx, hy] };
  }
  if (late > 0) {   /* late in the snowy evening a line of snow has settled on their shoulders */
    for (let x = aC(aTop) - aHW(1) + 1; x <= aC(aTop) - 5; x++) if (hash(x, 31) < late) set(x, aTop - 2, M.snow);
    for (let x = bC(bTop) + 6; x <= bC(bTop) + bHW(1) - 1; x++) if (hash(x, 32) < late) set(x, bTop - (x < bC(bTop) + 9 ? 1 : 0), M.snow);
  }
  return P;
}

/* ---------- one frame ---------- */
let BUF = null;
function frame(W, H, T, opt) {
  opt = opt || {};
  const L = layout(W, H, opt.mood), { hy, cx, yw, yr, ppd, snow, wl } = L, n = W * H, still = !!opt.still, calm = !!opt.calm, M = MAT;
  if (!BUF || BUF.length !== n * 4) BUF = new Uint8ClampedArray(n * 4);
  const d = BUF, Tw = warp(T), Lt = lightAt(Tw), tt = still ? 0 : T;
  const put = (i, c) => { const o = i * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255 };
  const add = (i, c, a) => { const o = i * 4; d[o] += (c[0] - d[o]) * a; d[o + 1] += (c[1] - d[o + 1]) * a; d[o + 2] += (c[2] - d[o + 2]) * a };
  /* the sky's colours for this light, in bands */
  const stops = SKY[L.mood].map(k => at4(k, Lt)), lut = [];
  for (let b = 0; b <= NB + 6; b++) { const v = Math.min(1, b / NB); let j = 0; while (j < 3 && v > SKYPOS[j + 1]) j++; lut.push(mix(stops[j], stops[j + 1], (v - SKYPOS[j]) / (SKYPOS[j + 1] - SKYPOS[j]))) }
  const alt = sunAlt(Tw), sx = L.X(sunAz(alt, snow)), sy = hy - alt * ppd, sunC = at4(C_SUN, clamp(1.9 - alt * .32, 0, 3)), glow = clamp(1.1 - Lt * .34, 0, 1) * (snow ? .8 : 1), GR = (snow ? 80 : 46) + ppd * 8;
  for (let y = 0, i = 0; y < yw; y++) for (let x = 0; x < W; x++, i++) {
    const dx = x - sx, dy = (y - sy) * 1.5, q = dx * dx + dy * dy, gl = q < GR * GR ? (1 - Math.sqrt(q) / GR) : 0;
    const v = L.band[Math.min(i, L.band.length - 1)] + gl * gl * .34 * glow, c = lut[clamp(Math.floor(v * NB + bay(x, y)), 0, NB + 5)], o = i * 4;
    d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
  }
  /* stars, the first ones out at dusk; in the tall winter picture a thin moon */
  if (Lt > 1.75) for (const [x, y, th, ph] of L.stars) { const a = clamp((Lt - 1.75 - th * .95) * 3, 0, 1) * (still ? .8 : .62 + .38 * Math.sin(T * (.5 + ph) + ph * 40)); if (a > .05) add(y * W + x, [255, 244, 226], a * .9) }
  if (snow && L.tall && Lt > 1.6) { const mx0 = Math.round(W * .7), my0 = Math.round(hy * .2), a = clamp((Lt - 1.6) * 1.4, 0, 1); for (let yy = -5; yy <= 5; yy++) for (let xx = -5; xx <= 5; xx++) if (xx * xx + yy * yy <= 26 && (xx - 2.6) * (xx - 2.6) + (yy + 1.2) * (yy + 1.2) > 23) add((my0 + yy) * W + mx0 + xx, [244, 240, 226], a) }
  /* thin clouds, lit from below */
  { const cc = at4(C_CLD[L.mood], Lt); for (const c of L.clouds) { const x0 = c.x + tt * c.v * .5; for (let yy = -3; yy <= 3; yy++) { const y = Math.round(c.y + yy); if (y < 0 || y >= hy) continue; const hw = c.w * Math.sqrt(Math.max(0, 1 - (yy / c.h) ** 2)) * (yy > 0 ? .8 : 1);
      for (let xx = -hw; xx <= hw; xx++) { const x = ((Math.round(x0 + xx + Math.sin(yy * 2 + c.s) * 3) % W) + W) % W, e = 1 - Math.abs(xx) / (hw + 1); if (e * 1.2 + hash(x >> 1, y + (c.s | 0)) * .5 > .62) add(y * W + x, cc, yy >= 0 ? .78 : .5) } } } }
  /* a few birds cross the evening sky; after dark, the lights of a plane */
  if (Lt < 1.7) { const a = clamp((1.7 - Lt) * 2, 0, 1) * .8, bc = at4(FAR[L.mood][B_CAN], Lt); for (let j = 0; j < 4; j++) { const x = Math.round(W * .82 - tt * (2.6 + j * .15) - j * 11 + (j & 1) * 3), y = Math.round(hy - (L.tall ? 78 : 50) * L.k - j * 5 + (j & 1) * 9 + Math.sin(tt * .7 + j) * 2), up = Math.sin(tt * 5 + j * 1.7) > 0; if (x < 2 || x >= W - 2 || y < 2) continue;
      add(y * W + x, bc, a); add((y - (up ? 1 : 0)) * W + x - 1, bc, a); add((y - (up ? 1 : 0)) * W + x + 1, bc, a); if (!up) { add(y * W + x - 2, bc, a * .6); add(y * W + x + 2, bc, a * .6) } } }
  if (Lt > 1.9 && !still) { const pt = Tw - 36, x = Math.round(W * .1 + pt * 2.4), y = Math.round(hy * (L.tall ? .42 : .3) - pt * .35); if (x >= 0 && x < W - 1 && y > 1) { add(y * W + x, [255, 250, 235], .85); if (Math.sin(T * 5) > .2) add(y * W + x + 1, [255, 80, 70], .9) } }
  /* the sun; how much of its disc shows decides how strong its path on the water is */
  let seen = 0;
  { const r = 5, rim = mix(sunC, stops[4], .35); let all = 0; for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) { const x = Math.round(sx) + xx, y = Math.round(sy) + yy, q = xx * xx + yy * yy; if (q > r * r + 2) continue; all++; if (x < 0 || x >= W || y < 0 || y > hy) continue; if (!L.bg[y * W + x]) seen++; put(y * W + x, q > (r - 1.4) ** 2 ? rim : sunC) } seen /= all }
  /* far flakes fall behind the far shore's lights but in front of the sky */
  const flake = (layer, cnt, sp, size, col) => { for (let j = 0; j < cnt; j++) { const span = H + 12, y = Math.round(((hash(j, 40 + layer) * span + tt * sp * (.8 + hash(j, 43) * .4)) % span) - 6), x = Math.round(((hash(j, 41 + layer * 3) * (W + 20) + tt * sp * .22 + Math.sin(tt * (.5 + hash(j, 42)) + j) * (1 + layer)) % (W + 20)) - 10);
      for (let b = 0; b < size; b++) for (let a = 0; a < size; a++) { const X = x + a, Y = y + b; if (X < 0 || X >= W || Y < 0 || Y >= H) continue; if (layer === 0 && (Y >= yw || L.fg[Y * W + X])) continue; if (layer === 1 && L.ppl && L.ppl[Y * W + X]) continue;   /* small flakes fall behind the two of them: no specks on their backs */ let c = col;
        if (L.lit && layer > 0) { const [lx, ly, lb] = L.lampAt, dy = Y - ly; if (dy > 0 && Y < lb && Math.abs(X - lx) < dy * .62 + 2) c = C_LAMP } put(Y * W + X, c) } } };
  const pal = MATS.map(m => m && at4(TINT[m[1]], Lt).map((t, q) => m[0][q] * t));
  L.lit = Tw >= 22 && !(Tw < 22.7 && !still && hash(Math.floor(T * 14), 3) < .45);   /* the lamp flickers on, in both versions */
  /* the far shore */
  { const F = FAR[L.mood], cols = []; for (const q in F) cols[q] = at4(F[q], Lt); const g = L.bg;
    cols[B_MAN2] = cols[B_MAN].map(v => v * .93); cols[B_MANH] = mix(cols[B_MAN], cols[B_HAZE], .5);
    /* the city pales towards its foot, where the haze lies */
    const hz = [], h0 = hy - Math.round(9 * L.k), hN = Math.round(16 * L.k); for (let y = 0; y <= hy + 5; y++) { const a = clamp(1 - (h0 - y) / hN, 0, 1) * .4; hz[y] = [mix(cols[B_MAN], cols[B_HAZE], a), mix(cols[B_MAN2], cols[B_HAZE], a)] }
    for (let i = 0; i < g.length; i++) { const v = g[i]; if (v) put(i, v === B_MAN ? hz[i / W | 0][0] : v === B_MAN2 ? hz[i / W | 0][1] : cols[v]) }
    if (alt > -3 && seen > 0) for (let x = Math.max(0, Math.round(sx) - 16); x <= Math.min(W - 1, Math.round(sx) + 16); x++) { const y = L.top[x]; if (y <= hy && g[y * W + x] && Math.abs(y - sy) < 14) add(y * W + x, sunC, .5 * (1 - Math.abs(x - sx) / 17)) }   /* the low sun rims the roofs under it */
    const w0 = snow ? .32 : .6;   /* windows come on one by one (earlier on a winter afternoon); the city's are small and cool, the island's few and warm */
    L.nLit = 0; for (const [i, th, kind, isl] of L.wins) { const on = Lt - (w0 + th * (isl ? 1.6 : 3.3)); if (on <= 0) continue; L.nLit++; if (!still && hash(i, Math.floor(T / 7 + th * 9)) < .03) continue; add(i, C_WIN[kind], clamp(on * 4, 0, 1) * (isl ? .95 : .7)) }
    const la = clamp((Lt - (snow ? .9 : 1.25)) * 2.5, 0, 1); if (la > 0) { for (const x of L.lamps) add((wl - 1) * W + x, C_WIN[2], la); if (L.light >= 0) add(L.light, C_WIN[2], la) }
    if (Lt > 1.1) for (const [x, y, ph] of L.beacons) if (x >= 0 && x < W && y >= 0 && (still || Math.sin(T * 2.1 + ph * 6.3) > .1)) add(y * W + x, [255, 84, 70], clamp((Lt - 1.1) * 2, 0, 1));   /* warning lights on the tallest, blinking */
  }
  if (snow && !still) flake(0, Math.round(n / 1800), 6, 1, pal[M.snow2]);
  /* the river: the sky upside down in gold bands (steel blue in winter, with ice), the island's shadow under its wall,
     the lamps' reflections, the sun's path in short dashes */
  { const top = snow ? at4(C_RIV.top, Lt) : at4(C_RIVS.top, Lt), mid = snow ? mix(at4(C_RIV.top, Lt), at4(C_RIV.bot, Lt), .5) : at4(C_RIVS.mid, Lt), bot = snow ? at4(C_RIV.bot, Lt) : at4(C_RIVS.bot, Lt);
    const shade = at4(FAR[L.mood][B_CAN], Lt), hi = stops[4], rimC = mix(sunC, stops[4], .35), ph = Math.floor(tt * 2.4), sunOn = clamp((alt + 1) / 2, 0, 1) * seen, la = clamp((Lt - (snow ? .9 : 1.25)) * 2.5, 0, 1), ice = at4(C_RIV.ice, Lt);
    for (let y = hy + 2; y < yw; y++) { const v = clamp((y - hy) / (yw - hy), 0, 1), far = y - wl, dashW = 2 + Math.round(v * 3), behind = y >= yr ? .5 : 1;
      for (let x = 0; x < W; x++) { const y0 = L.shoreY[x]; if (y <= y0) continue;
        const i = y * W + x, o = i * 4, wv = clamp(v * 1.05 + (bay(x, y) - .5) * .2, 0, 1), a = wv < .45 ? wv / .45 : (wv - .45) / .55, c0 = wv < .45 ? top : mid, c1 = wv < .45 ? mid : bot;
        let r = c0[0] + (c1[0] - c0[0]) * a, g = c0[1] + (c1[1] - c0[1]) * a, b = c0[2] + (c1[2] - c0[2]) * a;
        const sd = y0 === wl ? (far <= 2 ? .42 : far === 3 ? (bay(x, y) < .6 ? .36 : 0) : far === 4 ? (bay(x, y) < .25 ? .3 : 0) : 0) : 0;   /* the island's shadow */
        if (sd) { r += (shade[0] - r) * sd; g += (shade[1] - g) * sd; b += (shade[2] - b) * sd }
        else { const rp = hash((x + ((y * 5) & 7)) >> 3, y * 31 + ((ph + y) >> 3)); if (rp < .2) { r += (hi[0] - r) * .3; g += (hi[1] - g) * .3; b += (hi[2] - b) * .3 } else if (rp > .86) { r *= .93; g *= .93; b *= .95 } }   /* ripples: some catch the sky, some turn from it */
        if (sunOn > 0 && far > 3 && !(y & 1 && v < .5)) { const dx = Math.abs(x - sx), wd = 3 + v * 8; if (dx < wd) { const cell = Math.floor((x + (y * 3 & 7)) / (dashW + 2)), inDash = ((x + (y * 3 & 7)) % (dashW + 2)) < dashW; if (inDash && hash(cell, y * 13 + ((ph + y) >> 2)) < (1 - dx / wd) * (1.25 - v * .5)) { const s = .8 * sunOn * behind; r += (rimC[0] - r) * s; g += (rimC[1] - g) * s; b += (rimC[2] - b) * s } } }
        d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255;
      } }
    if (la > 0) for (const [x, ph2, kind] of L.glints) { const a0 = la * clamp((Lt - 1.4) * 1.5, 0, 1) * .34; if (a0 > 0 && L.shoreY[x] === wl) for (let y = wl + 6; y < Math.min(yw, wl + 15); y++) if (hash(x, y * 7 + ((ph + y) >> 2)) < .55 - (y - wl) * .02 && !(still && y & 1)) add(y * W + x + (hash(x, y) < .3 ? 1 : 0), C_WIN[kind], a0) }   /* the city's lights, long and broken on the water */
    if (la > 0) for (const x of L.lamps) { add((wl + 1) * W + x, C_WIN[1], la * .7); add((wl + 2) * W + x, C_WIN[1], la * .4); if (hash(x, 5) < .5) add((wl + 4) * W + x, C_WIN[1], la * .22) }
    if (snow) for (let j = 0, m = Math.round(W / 16); j < m; j++) { const y = hy + 7 + Math.round(hash(j, 71) * (yw - hy - 10)), w = 3 + Math.round(hash(j, 72) * 3 + (y - hy) / 12), x = Math.round(((hash(j, 73) * (W + 30) + tt * (.5 + hash(j, 74) * .6)) % (W + 30)) - 15); for (let a = 0; a < w; a++) if (x + a >= 0 && x + a < W) { put(y * W + x + a, ice); if (a > 0 && a < w - 1 && hash(j, 75) < .5) add((y + 1) * W + x + a, shade, .35) } }
  }
  /* the foreground in today's light */
  const fg = L.fg; for (let i = 0; i < n; i++) if (fg[i]) put(i, pal[fg[i]]);
  /* the lamp's light on the snow, and its glow */
  if (L.lit) { const [lx, ly, lb] = L.lampAt, amt = clamp(.25 + (Lt - 1) * .35, .25, .7);
    for (let y = lb - 9; y <= lb + 12 && y < H; y++) for (let x = Math.round(lx) - 40; x <= lx + 40; x++) { if (x < 0 || x >= W) continue; const q = ((x - lx) / 38) ** 2 + ((y - lb - 1) / 10) ** 2; if (q < 1 && POOL.has(fg[y * W + x]) && bay(x, y) > q * q - .1) add(y * W + x, C_LAMP, amt * (1 - q * .6)) }
    for (let yy = -8; yy <= 8; yy++) for (let xx = -8; xx <= 8; xx++) { const q = Math.hypot(xx, yy) / 8.5, X = Math.round(lx) + xx, Y = ly + yy; if (q < 1 && X >= 0 && X < W && Y >= 0 && bay(X, Y) > q * .9) add(Y * W + X, C_LAMP, (1 - q) * .55) }
    for (let yy = -2; yy <= 2; yy++) for (let xx = -1; xx <= 2; xx++) put((ly + yy) * W + Math.round(lx - .5) + xx - 0, C_LAMP) }
  /* the people, then the bench's back in front of them */
  const ppl = L.ppl || (L.ppl = new Uint8Array(n)), y0 = Math.max(0, L.yb - 52), y1 = Math.min(H, L.yb + 26); ppl.fill(0, y0 * W, y1 * W);
  const P = people(L, T, ppl); for (let i = y0 * W; i < y1 * W; i++) if (ppl[i]) put(i, pal[ppl[i]]);
  for (let q = 0, s = L.slats; q < s.length; q += 2) put(s[q], pal[s[q + 1]]);
  if (snow && Tw > 45) { const a = clamp((Tw - 45) / 6, 0, 1); for (let x = cx - 26; x <= cx + 28; x++) if (!ppl[(L.yb - 1) * W + x] && hash(x, 33) < a) put((L.yb - 1) * W + x, pal[M.snow]) }
  /* hearts from the kiss: a small burst that floats up and thins out (in winter two fewer, and a breath in the cold
     air as they part); one still heart in a calm picture */
  const hT = T - TL.kiss - .08;
  if (hT > 0 && hT < 6 && !calm) for (let j = 0; j < (snow ? 5 : 7); j++) {
    const t = hT - j * .2; if (t <= 0) continue; const life = 2.6 + hash(j, 5) * 2.2; if (t > life) continue;
    const a = (hash(j, 1) - .5) * 2.2, up = 1 - Math.exp(-t * 1.1), x = cx + Math.sin(a) * (4 + up * 12) + Math.sin(t * 2.2 + j) * 2.2, y = L.yb - 42 - up * (20 + hash(j, 2) * 26) - t * 2.2, big = hash(j, 3) < .45 && t < life * .6;
    heart(d, W, H, Math.round(x), Math.round(y), big && t > .12, pal[M.heart], pal[M.heart2], t > life - .5);
  }
  if (calm && T >= TL.kiss && T < TL.part) heart(d, W, H, cx, L.yb - 50, true, pal[M.heart], pal[M.heart2], false);
  if (snow && !calm) { const bt = T - TL.part - .1; if (bt > 0 && bt < .9) { const a = (1 - bt / .9) * .6; for (const [bx, by] of [[0, 0], [1, 0], [0, -1], [1, -1], [-1, -1], [2, -1], [0, -2], [1, -2]]) { const X = cx + bx, Y = L.yb - 31 - Math.round(bt * 5) + by; if (bay(X, Y) > bt * .7) add(Y * W + X, [240, 244, 250], a) } } }
  if (!still) {
    if (snow) { flake(1, Math.round(n / 2100), 10, 1, pal[M.snow]); flake(2, Math.round(n / 7800), 16, 2, pal[M.snow]) }
    else {   /* petals on the air; one comes to rest on the bench */
      for (let j = 0, m = Math.round(n / 5200); j < m; j++) {
        const sp = 5 + hash(j, 11) * 6, span = H + 30, y = ((hash(j, 12) * span + T * sp) % span) - 15, x = ((hash(j, 13) * (W + 40) + T * (2.5 + hash(j, 14) * 4) + Math.sin(T * (.8 + hash(j, 15)) + j) * 5) % (W + 40)) - 20;
        const xi = Math.round(x), yi = Math.round(y); if (xi < 0 || xi >= W - 1 || yi < 0 || yi >= H) continue;
        let inLight = false; if (L.lit) { const [lx, ly, lb] = L.lampAt, dy = yi - ly; inLight = dy > 0 && yi < lb && Math.abs(xi - lx) < dy * .62 + 2 }   /* petals in the lamp's cone catch its light */
        put(yi * W + xi, inLight ? C_LAMP : pal[hash(j, 16) < .5 ? M.bl3 : M.bl4]); if (Math.sin(T * 3 + j * 2) > .2) put(yi * W + xi + 1, inLight ? mix(C_LAMP, pal[M.bl2], .4) : pal[M.bl2]);
      }
      const f = clamp((T - .4) / 1.7, 0, 1), px = Math.round(cx + 36 - (1 - f) * 16 + Math.sin(f * 7) * 3 * (1 - f)), py = Math.round(L.yb - 1 - (1 - f) * (1 - f) * 34); put(py * W + px, pal[M.bl3]); put(py * W + px + 1, pal[f < 1 ? M.bl2 : M.bl4]);
    }
  } else if (snow) for (let j = 0, m = Math.round(n / 1500); j < m; j++) { const x = hash(j, 61) * W | 0, y = hash(j, 62) * H | 0; if (!ppl[y * W + x]) put(y * W + x, pal[M.snow]) }   /* a still scatter of flakes */
  return { W, H, data: d, phase: phaseAt(T), light: Lt, pose: P, mood: L.mood, sun: [sx, sy, seen], lit: !!L.lit, lights: L.nLit };
}
function heart(d, W, H, x, y, big, c, c2, faint) {
  const rows = big ? ['.x.x.', 'xoxxx', 'xxxxx', '.xxx.', '..x..'] : faint ? ['x'] : ['x.x', 'oxx', '.x.'];
  rows.forEach((r, yy) => { for (let xx = 0; xx < r.length; xx++) { const ch = r[xx], X = x + xx - (r.length >> 1), Y = y + yy; if (ch === '.' || X < 0 || X >= W || Y < 0 || Y >= H) continue; const o = (Y * W + X) * 4, k = ch === 'o' ? c2 : c; d[o] = k[0]; d[o + 1] = k[1]; d[o + 2] = k[2] } });
}

/* ---------- the overlay: map -> picture -> map ----------
   open(api) is what the engine calls (app.js openSpot): api = { from: [x, y] the point on screen, px(): CSS px per game
   pixel, reduced, show(on), sfx(...), state, setState(v) }. It resolves once the picture has gone again.
   The picture appears as a dissolve on the pixel grid that spreads from the point (every pixel is wholly map or wholly
   picture), and leaves the same way. A button in it switches between the two versions with a wipe on the same grid
   (down for snow, up for spring); the story goes on from the same moment, and the choice is kept (api.setState).
   With reduced motion everything fades instead, and the story is told in four still pictures that fade into one
   another: no petals, no falling snow, no flying hearts, no shimmer.
   The loop draws 24 frames a second while the two of them move, 12 through the sunset and 8 once dusk has settled;
   between frames it sleeps on a timer. While the page is hidden nothing runs and the story's clock stands still. */
const $ = q => document.querySelector(q), now = () => performance.now();
const CALM = [[2, 3.4], [7.4, 3.8], [13, 4.4], [70, 1e9]], FADE = 1.2;   /* reduced motion: [scene time, seconds shown] */
const MIN_H = 180, MIN_W = 150;   /* the picture needs this many game pixels; a small window gets smaller pixels */
const DBG = /[?&]dbg\b/.test(location.search);
let S = null;
function size() {
  const cv = $('#eggc'); let px = Math.max(1, Math.round(S.api.px())); while (px > 1 && (innerHeight / px < MIN_H || innerWidth / px < MIN_W)) px--;
  const W = Math.max(40, Math.ceil(innerWidth / px)), H = Math.max(40, Math.ceil(innerHeight / px));
  if (S.W === W && S.H === H && S.px === px) return;
  S.px = px; S.W = W; S.H = H; cv.width = W; cv.height = H; cv.style.width = W * px + 'px'; cv.style.height = H * px + 'px';
  S.ctx = cv.getContext('2d'); S.img = S.ctx.createImageData(W, H); S.old = null;
  /* the order in which pixels change hands: by distance from the point, broken up by the 4x4 dither */
  const fx = clamp(S.from[0] / px, 0, W), fy = clamp(S.from[1] / px, 0, H), far = Math.max(Math.hypot(fx, fy), Math.hypot(W - fx, fy), Math.hypot(fx, H - fy), Math.hypot(W - fx, H - fy));
  S.ord = new Float32Array(W * H); for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) S.ord[i] = Math.hypot(x - fx, y - fy) / far * .74 + bay(x, y) * .26;
}
const sceneT = t => S.hold !== null ? S.hold : (t - S.t0) / 1000;
function draw(t) {
  const { W, H, img, mood } = S, d = img.data, n = W * H; let ph;
  if (S.calm) {   /* stills, cross-faded */
    let e = sceneT(t), i = 0; while (i < CALM.length - 1 && e >= CALM[i][1]) { e -= CALM[i][1]; i++ }
    const f = i > 0 ? clamp(e / FADE, 0, 1) : 1, a = frame(W, H, CALM[i][0], { calm: 1, still: 1, mood }); ph = a.phase;
    if (f < 1) { const keep = a.data.slice(), b = frame(W, H, CALM[i - 1][0], { calm: 1, still: 1, mood }).data; for (let k = 0; k < n * 4; k++) d[k] = b[k] + (keep[k] - b[k]) * f } else d.set(a.data);
    S.next = f < 1 ? 66 : i < CALM.length - 1 ? Math.max(30, (CALM[i][1] - e) * 1000) : -1; S.T = CALM[i][0];
  } else {
    const T = S.T = sceneT(t), a = frame(W, H, T, { mood }); ph = a.phase; d.set(a.data);
    S.next = T < TL.sunset ? 41 : T < TL.hold ? 83 : 125;
    if (!S.sung && T >= TL.kiss && T < TL.kiss + .5 && S.hold === null) { S.sung = true; S.api.sfx(659, .16, 784); setTimeout(() => S && S.api.sfx(988, .24, 1175), 190) }
  }
  if (S.old) {   /* the picture before a switch or a replay gives way to the new one: a wipe or a dissolve on the grid, a fade when calm */
    const o = S.old, q = (t - o.t) / o.ms;
    if (q >= 1) S.old = null;
    else { const b = o.data, e = q * q * (3 - 2 * q);
      for (let y = 0, i = 0; y < H; y++) { const row = o.dir ? (o.dir > 0 ? y / H : 1 - y / H) * .7 : 0; for (let x = 0; x < W; x++, i++) { const k = i * 4;
        if (S.calm) { d[k] += (b[k] - d[k]) * (1 - q); d[k + 1] += (b[k + 1] - d[k + 1]) * (1 - q); d[k + 2] += (b[k + 2] - d[k + 2]) * (1 - q) }
        else if ((o.dir ? row + bay(x, y) * .3 : bay(x, y)) > e * 1.01) { d[k] = b[k]; d[k + 1] = b[k + 1]; d[k + 2] = b[k + 2] } } }
      S.next = S.calm ? 33 : 0 }
  }
  /* the dissolve in and out */
  const r = S.calm ? 1 : S.closing ? 1 - clamp((t - S.closeT) / 560, 0, 1) : clamp((t - S.openT) / 900, 0, 1);
  if (r < 1) { const e = r * r * (3 - 2 * r), o = S.ord; for (let i = 0; i < n; i++) if (o[i] > e * 1.02) d[i * 4 + 3] = 0; S.next = 0 }
  S.ctx.putImageData(img, 0, 0);
  const el = $('#bench'); if (el.dataset.phase !== ph) el.dataset.phase = ph;
  { const w = !!(S.old && S.old.dir); const mb = $('#eggmood'); if (mb.classList.contains('wait') !== w) mb.classList.toggle('wait', w) }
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
/* the button shows the version it switches to, and says so; the picture's text alternative follows the version */
function moodUI() { const b = $('#eggmood'), snow = S.mood === 'snow'; b.classList.toggle('to-spring', snow); b.setAttribute('aria-label', snow ? 'Switch to the spring sunset' : 'Switch to the snowy evening'); $('#bench').dataset.mood = S.mood;
  b.title = snow ? 'Spring sunset' : 'Snowy evening';
  $('#eggc').setAttribute('aria-label', ALT.replace('%', snow ? 'in falling snow, under bare trees and a park lamp,' : 'under cherry blossom')) }
const ALT = 'Pixel art: two people sit on a park bench % and watch evening fall over a river and a city skyline. They turn to each other and kiss, then one rests their head on the other\u2019s shoulder as the sky darkens and the city lights come on.';
function open(api) {
  if (S) return Promise.resolve();
  return new Promise(done => {
    const t = now();
    S = { api, px: 0, from: api.from, calm: !!api.reduced, mood: api.state === 'snow' ? 'snow' : 'spring', t0: t, openT: t, hold: null, closing: false, done, W: 0, H: 0, raf: 0, timer: 0, re: false, sung: false, next: 0, hid: 0 };
    const el = $('#bench'), cv = $('#eggc'); el.classList.toggle('calm', S.calm); el.dataset.phase = 'look'; moodUI();
    for (const b of document.querySelectorAll('.eggb')) b.classList.remove('on'); $('#eggre').classList.add('hide');
    size(); if (S.calm) cv.style.opacity = 0;
    api.show(true); draw(t);
    requestAnimationFrame(() => { if (!S) return; if (S.calm) cv.style.opacity = 1; $('#eggx').classList.add('on'); $('#eggmood').classList.add('on'); kick() });
  });
}
function close() {
  if (!S || S.closing) return; S.closing = true; S.closeT = now(); S.old = null;
  for (const b of document.querySelectorAll('.eggb')) b.classList.remove('on');
  if (S.calm) $('#eggc').style.opacity = 0;
  kick();
}
function finish() { const s = S; S = null; clearTimeout(s.timer); if (s.raf) cancelAnimationFrame(s.raf); s.api.show(false); $('#eggc').style.opacity = ''; s.done() }
function again() {
  if (!S || S.closing) return; const t = now();
  S.old = { data: S.img.data.slice(), t, ms: 700, dir: 0 }; S.t0 = t; S.hold = null; S.sung = false; kick();
}
function swap() {   /* the other version, from the same moment of the story */
  if (!S || S.closing) return; const t = now();
  S.old = { data: S.img.data.slice(), t, ms: S.calm ? 250 : 900, dir: S.mood === 'spring' ? 1 : -1 };
  S.mood = S.mood === 'spring' ? 'snow' : 'spring'; S.api.setState(S.mood); moodUI(); kick();
}
if (typeof document !== 'undefined' && document && document.addEventListener) {
  document.addEventListener('DOMContentLoaded', () => { $('#eggx').addEventListener('click', close); $('#eggre').addEventListener('click', again); $('#eggmood').addEventListener('click', swap) });
  document.addEventListener('keydown', e => { if (!S) return; if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close() } }, true);
  addEventListener('resize', () => { if (S) { size(); kick() } });
  document.addEventListener('visibilitychange', () => { if (!S) return; if (document.hidden) S.hid = now(); else { if (S.hid) { const dt = now() - S.hid; S.t0 += dt; S.openT += dt; if (S.old) S.old.t += dt; S.hid = 0 } kick() } });
  window.KM_SPOTS = (window.KM_SPOTS || []).concat([{ id: 'bench', maps: ['nyc', 'nysub', 'nyhd'], at: VIEW.at, label: 'A little surprise', open }]);
  /* tests (?dbg): where the story is, and a way to hold it at any moment */
  if (DBG) window.__kmEgg = { state: () => S && { T: S.T, phase: $('#bench').dataset.phase, mood: S.mood, W: S.W, H: S.H, px: S.px, calm: S.calm, closing: S.closing, held: S.hold, next: S.next, swapping: !!S.old }, hold: T => { if (S) { S.hold = T; kick() } }, run: T => { if (S) { S.hold = null; S.t0 = now() - (T || 0) * 1000; kick() } }, close, again, swap };
}

window.KM_EGG = { frame, layout, TL, phaseAt, VIEW, MAT, MOODS };
})();
