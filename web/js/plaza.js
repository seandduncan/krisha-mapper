/* Krisha Mapper - the UN plaza: the World Flags game's scene (docs/flags.md).

   World Flags is played on the globe; the UN button (and Learn, and the finale) flies the globe down to New York and
   dissolves it into the plaza of the United Nations on First Avenue, seen from across the street, looking east: where
   the flags collected fly. Every country has a pole in one long row, in alphabetical
   order as at the real UN (Afghanistan at the north end on the left, Zimbabwe at the south end on the right). A pole
   stays bare until its country is named; then that flag is raised on it.

   198 flags must never crowd the picture, so:
   - every flag is one size (9 x 6 pixels; the UN flies them all at one size too) on evenly spaced poles: a calm rhythm
     however many are up, and an empty pole is only a thin line;
   - the row is longer than the screen and pans sideways (drag, wheel, or the overview strip). The buildings behind move
     slower than the poles, so the street has depth;
   - brass letters on the low wall under the poles mark where A, B, C... begin;
   - an overview strip under the street shows the whole row at once, one column per few poles: a flag's colour where
     it is up, a dark slot where it is not, and a bracket over the part on screen. A tap on it pans there.
   - the flags fly above the tree line, against the sky and the Secretariat's glass, never against each other.

   Drawn in code, on the same pixel lattice as the globe (whole CSS pixels per game pixel), nearest-neighbour, every
   pixel opaque (alpha 0 or 255). The picture is a pure function of its size, the scroll, which flags are up and the
   scene time T (seconds): frame(W, H, T, st). Nothing is kept between frames but caches.
   The UN Secretariat and General Assembly are drawn here as part of the street scene (like the skyline of the bench
   scene). They are iconic landmarks: an Aseprite version (art/nyc/landmarks) can replace drawUN() later. */
(() => {
'use strict';
const U = window.KM_SCENE.util, { hash, bay, clamp, smooth } = U;
const $ = q => document.querySelector(q), now = () => performance.now();
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const H_ = a => a.map(hex);

/* ---------- colours (late afternoon on First Avenue, the light from the top left) ---------- */
const C = {
  sky: H_(['#2f4f8e', '#3e62a2', '#5576b3', '#7190c2', '#93a9cc', '#bcc1cf', '#dcc9b8', '#ecd0a4']),   /* zenith to horizon, flat bands */
  far: H_(['#8f9cc0', '#a2adc9']), cloud: H_(['#e9e4e6', '#c4c6d6']),                       /* Long Island City across the river, in haze */
  glass: H_(['#1d464f', '#255861', '#2f6a71', '#3f7f82', '#579594', '#78ada7', '#9cc5bc']),   /* the Secretariat's west wall, dark at the foot, the sky in it at the top */
  band: hex('#16292e'), crown: hex('#22353b'), marble: hex('#e7e1d6'), marble2: hex('#bdb6aa'), mullion: hex('#1f4f57'),
  ga: H_(['#efe8da', '#d9d1c1', '#bfb6a5']), gaSlit: hex('#8e8576'), dome: H_(['#93ad9f', '#6f8c7f']),
  conf: H_(['#d6cebf', '#a59c8c']),
  tree: H_(['#6c9a5a', '#4a7a46', '#33603a', '#24472d']), trunk: hex('#4b3b2f'),
  pave: H_(['#cfc5b4', '#b3a998']), wall: H_(['#c9c3ba', '#9c968e', '#7a756f']), brass: hex('#e0b85c'),
  walk: hex('#b2a99c'), curb: hex('#ddd5c8'), road: hex('#3a3c45'), road2: hex('#33353d'), dash: hex('#d8d0b6'),
  pole: hex('#cdd3da'), poleHi: hex('#f3d27a'), finial: hex('#e8c25a'), base: hex('#8c877f'),
  deep: hex('#0b1222'), slot: hex('#27324d'), slotHi: hex('#3a4870'), bracket: hex('#efe2bf'),
  taxi: H_(['#f4c534', '#c99a1e']), glassCab: hex('#5b708e'), tyre: hex('#17171d'), spark: H_(['#fff4c2', '#ffd45a'])
};

/* the sky: the anchor colours above, with an in-between band after each, so no step stands out */
const SKY = C.sky.flatMap((c, i) => i < C.sky.length - 1 ? [c, c.map((v, k) => Math.round((v + C.sky[i + 1][k]) / 2))] : [c]);
/* ---------- the row ---------- */
/* the street's zoom (owner's request 2026-12-06: the flags animate as you zoom in and out). Five steps, each a flag
   size with its pole spacing; a pinch, Ctrl/Cmd + wheel or the + and - buttons (in a row on the road) move through them one whole step at a
   time, the pole under the fingers staying under them. Below the smallest step is the board (all flags at once).
   The close-up (24 x 16) is the Aseprite waving flag; the steps below it are the flat cloth (true colours, outlined:
   a wave breaks a small flag up) whose fly end flutters a pixel */
const ZL = [{ fw: 9, fh: 6, sp: 12 }, { fw: 12, fh: 8, sp: 16 }, { fw: 15, fh: 10, sp: 20 }, { fw: 18, fh: 12, sp: 24 }, { fw: 24, fh: 16, sp: 30 }];
const PADL = 7;   /* margin before the first pole */
const zOf = z => ZL[clamp(Math.round(z == null ? 2 : z), 0, ZL.length - 1)];
const rowLen = (n, Z) => PADL * 2 + (n - 1) * Z.sp + Z.fw + 1;
const poleX = (i, Z) => PADL + i * Z.sp;   /* in row coordinates; the flag flies to the right of its pole */
/* the step a street W game pixels wide opens at: the largest that shows at least five poles */
const zHome = W => { for (let k = ZL.length - 1; k > 0; k--) if (W / ZL[k].sp >= 5) return k; return 0 };
const PB = .12, PT = .5, PF = .05;        /* parallax: buildings, trees, the far skyline */
/* the layout of a picture W x H whose open part runs from row `top` to row `vb` (the panel's top edge) */
function layout(W, H, top, vb, n, z) {
  const Z = zOf(z), gy = vb - 24, room = gy - top;     /* gy: the plaza's paving line, where the poles stand */
  const ph = clamp(Math.round(room * .34), Z.fh + 15, Math.max(34, Z.fh * 3 + 12));   /* pole height: the flags fly above the tree crowns (gy - 10) */
  const sh = clamp(Math.round(room * .86), 28, 120), sw = clamp(Math.round(sh * .5), 18, 64);   /* the Secretariat */
  const RL = rowLen(n, Z), max = Math.max(0, RL - W);
  return { W, H, top, vb, n, gy, ph, sh, sw, RL, max, BW: W + max * PB, Z, FW: Z.fw, FH: Z.fh, SP: Z.sp };
}

/* ---------- a 3 x 5 font for the brass letters ---------- */
const FONT = { A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101',
  I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111', M: '101111101101101', N: '101111111111101', O: '010101101101010', P: '110101110100100',
  Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010', Z: '111001010100111' };

/* ---------- the flags: the pixel flags of web/js/gen/flags.js (KM_FLAGART, docs/flags.md "Pixel flags") ----------
   A country's waving 9 x 6 flag (cloth, wave and light from Aseprite art) comes from KM_FLAGART.pix; the board's small
   still ones too. A flag the art does not have falls back to its flag file, reduced to 9 x 6 pixels: drawn 4x larger,
   then every 4 x 4 block takes its most common colour, so stripes and fields stay flat; a block that is mostly
   see-through stays see-through */
const FLAGS = new Map(), ART = () => window.KM_FLAGART;
const artHas = code => !!code && !!ART() && ART().has(code);
function flagPix(code, done) {
  if (!code) return null; if (artHas(code)) return { art: true, dom: ART().main(code) };
  let e = FLAGS.get(code); if (e) return e.d ? e : null;
  e = { d: null }; FLAGS.set(code, e);
  const im = new Image(); im.onload = () => { try { e.im = im; e.d = reduce(im); e.dom = dominant(e.d) } catch (x) { e.d = null } done && done() }; im.onerror = () => { FLAGS.delete(code) };
  im.src = 'flags/' + code + (/\.\w+$/.test(code) ? '' : '.svg'); return null;
}
let RC = null;
function reduce(im, FW_ = 9, FH_ = 6) {
  const FW = FW_, FH = FH_, K = FW < 9 ? 6 : 4, w = FW * K, h = FH * K; if (!RC) RC = document.createElement('canvas'); if (RC.width !== w || RC.height !== h) { RC.width = w; RC.height = h }
  const g = RC.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false; g.clearRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h);
  const s = g.getImageData(0, 0, w, h).data, out = new Uint8ClampedArray(FW * FH * 4);
  for (let by = 0; by < FH; by++) for (let bx = 0; bx < FW; bx++) {
    const tally = new Map(); let clear = 0;
    for (let y = 0; y < K; y++) for (let x = 0; x < K; x++) { const o = ((by * K + y) * w + bx * K + x) * 4; if (s[o + 3] < 128) { clear++; continue }
      const k = (s[o] >> 4) << 8 | (s[o + 1] >> 4) << 4 | s[o + 2] >> 4, t = tally.get(k) || [0, 0, 0, 0]; t[0]++; t[1] += s[o]; t[2] += s[o + 1]; t[3] += s[o + 2]; tally.set(k, t) }
    const o = (by * FW + bx) * 4; if (clear > K * K / 2 || !tally.size) continue;
    let best = null; for (const t of tally.values()) if (!best || t[0] > best[0]) best = t;
    out[o] = best[1] / best[0]; out[o + 1] = best[2] / best[0]; out[o + 2] = best[3] / best[0]; out[o + 3] = 255;
  }
  return out;
}
/* a flag at the board's size (5x3, 4x3 or 3x2), reduced the same way, cached per size */
function miniPix(code, fw, fh) { if (artHas(code)) { const p = ART().pix(code, fw, fh, 0); if (p) return p.data } const e = FLAGS.get(code); if (!e || !e.im) return null; const k = fw + 'x' + fh; e.mini = e.mini || {}; if (!e.mini[k]) { try { e.mini[k] = reduce(e.im, fw, fh) } catch (x) { return null } } return e.mini[k] }
function dominant(d) { const t = new Map(); let best = null; for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; const k = d[i] << 16 | d[i + 1] << 8 | d[i + 2], c = (t.get(k) || 0) + 1; t.set(k, c); if (!best || c > best[1]) best = [k, c] } return best ? [best[0] >> 16, best[0] >> 8 & 255, best[0] & 255] : [200, 200, 200] }

/* ---------- the picture ---------- */
/* st: { scroll, top, vb, list: [{ id, code, name }] in row order, up(id), raising: Map id -> start T, hover, reduced } */
function frame(W, H, T, st, out) {
  const d = out || new Uint8ClampedArray(W * H * 4), n = st.list.length, Lo = layout(W, H, st.top, st.vb, n, st.z), { gy, FW, FH, SP, Z } = Lo;
  const sc = Math.round(clamp(st.scroll, 0, Lo.max)), still = !!st.reduced;
  const put = (x, y, c) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const o = (y * W + x) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255 };
  const box = (x0, x1, y0, y1, c) => { for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) put(x, y, c) };

  /* the sky, in flat bands down to the paving */
  { const y0 = Math.min(st.top, gy - 40), span = gy - y0, n = SKY.length;
    for (let y = 0; y <= gy; y++) { const f = clamp((y - y0) / span, 0, .999), b = Math.floor(Math.pow(f, .8) * n); box(0, W - 1, y, y, SKY[b]) }   /* flat bands, close in value, narrower near the horizon */
    clouds(put, W, Lo, sc, T, still, st.boardTop) }
  /* Long Island City, across the river, in haze */
  { const off = Math.round(sc * PF), base = gy - 8;
    for (let x = 0; x < W; x++) { const wx = x + off, cell = Math.floor(wx / 6), hh = 9 + Math.floor(hash(cell, 7) * 12) + (hash(cell, 9) > .85 ? 8 : 0);
      box(x, x, base - hh, base, wx % 6 === 0 ? C.far[1] : C.far[0]) }
    box(0, W - 1, gy - 7, gy - 7, C.pave[0]); box(0, W - 1, gy - 6, gy - 1, C.pave[1]) }   /* the plaza's far side, behind the trees (not the horizon's sand colour) */
  drawUN(put, box, Lo, sc, T);
  /* the plaza's trees, behind the poles and below the flags */
  { const off = Math.round(sc * PT), TW = Math.ceil(Lo.RL * PT + W) + 20;
    for (let k = -1; k * 15 < TW; k++) { const cx = k * 15 + Math.floor(hash(k, 3) * 6) - off, rx = 5 + Math.floor(hash(k, 4) * 3), ry = 3 + Math.floor(hash(k, 5) * 2), cy = gy - 5 - Math.floor(hash(k, 6) * 2);   /* crowns no higher than gy - 10 */
      if (cx + rx < 0 || cx - rx >= W) continue;
      box(cx, cx, cy + ry - 1, gy - 1, C.trunk);
      for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) { const q = (x * x) / (rx * rx) + (y * y) / (ry * ry); if (q > 1) continue;
        const l = x + y * 1.4; put(cx + x, cy + y, q > .82 && l > 0 ? C.tree[3] : l < -rx * .9 ? C.tree[0] : l > rx * .5 ? C.tree[2] : C.tree[1]) } } }
  /* the plaza, the low wall, the sidewalk and First Avenue */
  box(0, W - 1, gy, gy, C.pave[0]); box(0, W - 1, gy + 1, gy + 1, C.pave[1]);
  box(0, W - 1, gy + 2, gy + 2, C.wall[0]); box(0, W - 1, gy + 3, gy + 7, C.wall[1]); box(0, W - 1, gy + 8, gy + 8, C.wall[2]);
  box(0, W - 1, gy + 9, gy + 10, C.walk); box(0, W - 1, gy + 11, gy + 11, C.curb);
  box(0, W - 1, gy + 12, gy + 18, C.road); box(0, W - 1, gy + 18, gy + 18, C.road2);
  for (let x = 0; x < W; x++) if ((x + sc) % 12 < 4) put(x, gy + 15, C.dash);
  /* taxis heading uptown (to the left), on the scene clock; none under reduced motion */
  if (!still) for (const [sp, ph] of [[26, 0], [19, .55]]) { const L2 = Lo.RL + 60, wx = L2 - ((T * sp + ph * L2) % L2) - 30, x = Math.round(wx) - sc; if (x > -12 && x < W + 2) cab(put, x, gy + 12) }
  /* the brass letters: where each initial begins */
  { let last = ''; for (let i = 0; i < n; i++) { const L = sortInitial(st.list[i].name); if (L === last) continue; last = L;
    const g = FONT[L], x0 = poleX(i, Z) - sc - 1; if (!g || x0 < -4 || x0 >= W + 1) continue; box(x0 - 1, x0 + 3, gy + 2, gy + 8, C.wall[2]); for (let j = 0; j < 15; j++) if (g[j] === '1') put(x0 + j % 3, gy + 3 + (j / 3 | 0), C.brass) } }
  /* the poles and their flags */
  const ftop = gy - Lo.ph + 1;
  for (let i = 0; i < n; i++) {
    const x = poleX(i, Z) - sc; if (x < -FW - 2 || x > W) continue;
    const it = st.list[i], lit = st.lit && st.lit.i === i && (still || T - st.lit.T0 < 1.9), hot = st.hover === i || st.sel === it.id || lit;   /* hover, the chosen country and a pole just picked on the board: a palette swap */
    if (lit && !still) { const q = T - st.lit.T0 - .3; if (q > 0 && q < .7) for (let k = 0; k < 6; k++) { const a = hash(i, k + 9) * 6.283, dist = 2 + q * 8; put(Math.round(x + Math.cos(a) * dist), Math.round(ftop + 2 + Math.sin(a) * dist * .7), C.spark[(k + (q * 8 | 0)) & 1]) } }
    box(x - 1, x + 1, gy, gy, C.base); box(x, x, ftop, gy - 1, hot ? C.poleHi : C.pole); put(x, ftop - 1, hot ? C.spark[0] : C.finial);
    if (!st.up(it.id)) continue;
    const fp = flagPix(it.code, st.loaded); if (!fp) continue;
    let y0 = ftop, waving = !still; const r = st.raising && st.raising.get(it.id);
    if (r !== undefined && !still) { const p = clamp((T - r) / .9, 0, 1); if (p < 1) { y0 = Math.round(gy - FH - 2 + (ftop - (gy - FH - 2)) * smooth(p, 0, 1)); waving = false } }
    if (fp.art) {
      /* the close-up: the Aseprite waving flag, its folds travelling from the hoist to the fly, one phase per flag; the
         rest frame while it is raised and under reduced motion. Smaller steps: the flat cloth, its fly end (the last
         third) dropping a pixel now and then, one phase per flag, so stripes and emblems stay whole */
      const big = FW === 24, p = big ? ART().pix(it.code, FW, FH, waving ? T + i * .37 : 0) : ART().flat(it.code, FW, FH);
      const fly = big || !waving || FW < 15 || Math.sin(T * 2.3 + i * 1.7) < .55 ? 1e9 : FW - 2;   /* the flutter: the last two columns, true colours (art review 2026-12-06) */
      if (p) for (let py = 0; py < p.h; py++) for (let px = 0; px < p.w; px++) { const o = (py * p.w + px) * 4; if (!p.data[o + 3]) continue;
        put(x + 1 - p.x + px, y0 - p.y + py + (px >= fly ? 1 : 0), [p.data[o], p.data[o + 1], p.data[o + 2]]) }
    } else if (FW === 9) for (let fx = 0; fx < FW; fx++) {
      /* a flag file (no pixel flag): the fly end (the last three columns) drops a pixel as a block and darkens a
         little, the hoist never moves, so stripes stay whole */
      const dy = waving && fx >= Math.ceil(FW * 2 / 3) && Math.sin(T * 2.3 + i * 1.7) > .55 ? 1 : 0;
      for (let fy = 0; fy < FH; fy++) { const o = (fy * FW + fx) * 4; if (!fp.d[o + 3]) continue; let c = [fp.d[o], fp.d[o + 1], fp.d[o + 2]];
        if (dy) c = c.map(v => v * .85);
        put(x + 1 + fx, y0 + fy + dy, c) }
    }
    if (r !== undefined && !still) { const q = T - r - .9; if (q > 0 && q < .7) for (let k = 0; k < 6; k++) { const a = hash(i, k) * 6.283, dist = 2 + q * 9, sx = Math.round(x + FW / 2 + 1 + Math.cos(a) * dist), sy = Math.round(y0 + FH / 2 + Math.sin(a) * dist * .7); put(sx, sy, C.spark[(k + (q * 8 | 0)) & 1]) } }
  }
  /* the overview strip: the whole row, a bracket over the part on screen */
  /* the overview strip: the whole row, in the brass letters' groups (a gap at each new initial); a raised flag's colour
     on its lower row only, over a quiet base; a bracket over the part on screen */
  { const y = gy + 19; box(0, W - 1, y, H - 1, C.deep); const ini = st.list.map(o => sortInitial(o.name)), G = new Set(ini).size, sw = W - 4 - (st.cut || 0), cols = sw - Math.max(0, G - 1);   /* (st.cut: clear of the board button) */
    const xs = [], seen = new Map(); let g = -1;
    for (let i = 0; i < n; i++) { if (i === 0 || ini[i] !== ini[i - 1]) g++; xs.push(2 + Math.floor(i * cols / n) + g) }
    for (let i = 0; i < n; i++) { const x = xs[i], it = st.list[i], up = st.up(it.id), fp = up && flagPix(it.code, st.loaded);
      if (seen.get(x) === 'up') continue; seen.set(x, up ? 'up' : 'bare');   /* a raised flag wins its column */
      box(x, x, y + 2, y + 2, up ? C.slotHi : C.slot); box(x, x, y + 3, y + 3, up ? (fp ? fp.dom : C.slotHi) : C.slot) }
    const at = v => { let i = clamp(Math.round((v - PADL) / SP), 0, n - 1); return xs[i] }, a = at(sc), b = Math.min(W - 3 - (st.cut || 0), at(sc + W - FW)); box(a, Math.max(a, b), y + 1, y + 1, C.bracket); }
  return { data: d, L: Lo };
}
/* ---------- the roll-call board: all 198 poles on one screen (docs/flags.md, "The board") ----------
   The overview strip grown big: every country a small pole, A to Z in wrapped lines on the strip's dark navy, a brass
   letter plaque where each initial begins. A bare pole is a slate line; a named country has a light pole, a gold finial
   and its flag. The cell size comes from a ladder of whole-pixel sizes, the largest that fits the room, so it never
   scrolls. Board = where, street = which: a tap here takes the street to that pole; choosing is done on the pole. */
const LADDER = [{ fw: 5, fh: 3, pitch: 7, lp: 9, lw: 6 }, { fw: 4, fh: 3, pitch: 6, lp: 9, lw: 6 }, { fw: 4, fh: 3, pitch: 6, lp: 7, lw: 6 }, { fw: 3, fh: 2, pitch: 5, lp: 6, lw: 5 }];
const LABEL = 9;   /* rows for the label line (a DOM line in the UI font sits over it) */
function boardFlow(list, W, z, avoid) {
  const items = []; let x = 2, line = 0, last = '';
  const right = l => avoid && avoid(l) ? W - 2 - avoid(l) : W - 2;
  for (let i = 0; i < list.length; i++) { const L = sortInitial(list[i].name);
    if (L !== last) { if (x + z.lw + z.pitch > right(line)) { x = 2; line++ } items.push({ letter: L, i, x: x + 1, line }); x += z.lw; last = L }
    if (x + z.pitch > right(line) + 1) { x = 2; line++ }
    items.push({ i, x, line }); x += z.pitch }
  return { items, lines: line + 1 };
}
/* the board's place: its top y0, the first line's top, the size step; btn: the board button's size in game px */
function boardLayout(list, W, top, vb, btn) {
  const room = vb - top;
  for (let k = 0; k < LADDER.length; k++) { const z = LADDER[k];
    for (let pass = 0; pass < 2; pass++) {   /* the lines that pass the button stop short of it: lay out, then again with that known */
      const F0 = boardFlow(list, W, z), bh0 = F0.lines * z.lp + LABEL + 2, y00 = Math.max(top, vb - bh0);
      const avoid = btn ? l => { const ly = y00 + LABEL + 1 + l * z.lp; return ly + z.lp > vb - btn ? btn + 1 : 0 } : null;
      const F = boardFlow(list, W, z, avoid), bh = F.lines * z.lp + LABEL + 2;
      if (bh <= room || k === LADDER.length - 1) { let y0 = Math.max(top, vb - bh); if (y0 - top < 16) y0 = top;   /* a thin strip of street above it would read as stray marks: the board takes it */ return { z, level: k, items: F.items, lines: F.lines, y0, top0: y0 + LABEL + 1, bh } }
      break;
    } }
}
/* draws the board into out (alpha 0 outside it); st: { list, up(id), focus (index), onScreen [a, b], lit } */
function board(W, H, B, st, out) {
  const d = out || new Uint8ClampedArray(W * H * 4); d.fill(0);
  const put = (x, y, c) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const o = (y * W + x) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255 };
  const box = (x0, x1, y0, y1, c) => { for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) put(x, y, c) };
  const { z, y0, top0 } = B; box(0, W - 1, y0, st.vb - 1, C.deep); box(0, W - 1, y0, y0, C.slotHi);
  for (const e of B.items) { const ly = top0 + e.line * z.lp;
    if (e.letter) { const g = FONT[e.letter], ph = Math.min(7, z.lp - 1), gy0 = ly + (ph > 5 ? 1 : 0); box(e.x - 1, e.x + 3, ly, ly + ph - 1, C.slot); if (g) for (let j = 0; j < 15; j++) if (g[j] === '1') put(e.x + j % 3, gy0 + (j / 3 | 0), C.brass);
      if (st.onScreen && e.i > st.onScreen[0] && e.i <= st.onScreen[1]) box(e.x - 1, e.x + z.lw - 2, ly + z.lp - 1, ly + z.lp - 1, C.bracket);   /* the bracket runs on under a plaque */
      continue }   /* a plaque one row shorter than the line (a gap between lines), dark so the brass letter reads and the block sinks back */
    const it = st.list[e.i], up = st.up(it.id), foc = st.focus === e.i, x = e.x, pb = ly + z.lp - 2;
    if (!up) { box(x, x, ly + 1, pb, foc ? C.poleHi : C.slotHi) }
    else { box(x, x, ly + 1, pb, foc ? C.poleHi : C.pole); put(x, ly, foc ? C.spark[0] : C.finial);
      const fp = miniPix(it.code, z.fw, z.fh); if (fp) for (let fy = 0; fy < z.fh; fy++) for (let fx = 0; fx < z.fw; fx++) { const o = (fy * z.fw + fx) * 4; if (fp[o + 3]) put(x + 1 + fx, ly + 1 + fy, [fp[o], fp[o + 1], fp[o + 2]]) } }
    if (foc) box(x, x + z.fw + 1, ly + z.lp - 1, ly + z.lp - 1, C.poleHi);   /* focus: gold, like its pole */
    else if (st.onScreen && e.i >= st.onScreen[0] && e.i <= st.onScreen[1]) box(x, x + (e.i === st.onScreen[1] ? z.fw + 1 : z.pitch - 1), ly + z.lp - 1, ly + z.lp - 1, C.bracket);   /* what the street shows: the strip's bracket colour */
  }
  return d;
}
/* a few flat clouds, drifting very slowly (still under reduced motion); far away, so they hardly move with the scroll */
function clouds(put, W, Lo, sc, T, still, boardTop) {
  const span = W + 80, drift = still ? 0 : T * 1.2, room = Lo.gy - 30 - Lo.top;
  if (room < 12) return;
  for (let k = 0; k < 5; k++) {
    const w = 14 + Math.floor(hash(k, 21) * 16), h = 3 + Math.floor(hash(k, 22) * 3), x0 = Math.round(((hash(k, 23) * span + drift * (.6 + hash(k, 24) * .6) - sc * .03) % span + span) % span) - 40;
    const y0 = Lo.top + 4 + Math.floor(hash(k, 25) * Math.max(1, room * .7)); if (boardTop != null && y0 + h >= boardTop - 1) continue;   /* the board up: no cloud cut off on its top edge */
    for (let y = 0; y < h; y++) { const inset = y === 0 ? Math.round(w * .28) : y === 1 ? Math.round(w * .1) : 0, r = y === h - 1 ? Math.round(w * .06) : 0;
      for (let x = inset; x < w - r - Math.round(inset * .6); x++) put(x0 + x, y0 + y, y === h - 1 ? C.cloud[1] : C.cloud[0]) }
  }
}
/* a yellow cab, 9 x 4, facing left */
function cab(put, x, y) {
  const R = ['..aaaa...', '.abbbba..', 'aaaaaaaab', '.c....c..'];
  for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) { const k = R[j][i]; if (k !== '.') put(x + i, y + 1 + j, k === 'a' ? C.taxi[0] : k === 'b' ? (j === 2 ? C.taxi[1] : C.glassCab) : C.tyre) }
}
/* the UN headquarters behind the plaza: the General Assembly (low, a concave roof and a small dome) to the north,
   the Conference Building, the Secretariat (a tall slab of green glass, white marble at its ends), the library */
function drawUN(put, box, Lo, sc, T) {
  const off = Math.round(sc * PB), { gy, sh, sw, BW } = Lo, X = bx => Math.round(bx) - off, base = gy - 1;
  /* the Conference Building: a low wall joining them */
  { const x0 = X(BW * .2), x1 = X(BW * .64), y0 = base - Math.max(5, Math.round(sh * .08)); box(x0, x1, y0, base, C.conf[0]); box(x0, x1, y0 + 2, y0 + 2, C.conf[1]) }
  /* the General Assembly */
  { const gw = Math.round(sw * 1.8), gh = Math.max(13, Math.round(sh * .28)), cx = X(BW * .16), dip = Math.max(2, Math.round(gh * .3));
    for (let x = -(gw >> 1); x <= gw >> 1; x++) { const u = x / (gw / 2), top = base - gh + Math.round(dip * (1 - u * u)), edge = Math.abs(u) > .93 ? 2 : 0;
      for (let y = top + edge; y <= base; y++) put(cx + x, y, y < top + 2 + edge ? C.ga[0] : y > base - Math.round(gh * .35) ? C.ga[2] : C.ga[1]);
      put(cx + x, base - Math.round(gh * .45), C.gaSlit) }
    const dt = base - gh + dip; for (let x = -4; x <= 4; x++) { const h = x * x <= 4 ? 3 : x * x <= 9 ? 2 : 1; box(cx + x, cx + x, dt - h, dt - 1, x < 0 ? C.dome[0] : C.dome[1]) } }
  /* the Secretariat */
  { const cx = X(BW * .55), x0 = cx - (sw >> 1), x1 = x0 + sw - 1, y0 = base - sh, bands = [.22, .47, .72], bh = sh > 80 ? 2 : 1, n = C.glass.length;
    if (x1 >= 0 && x0 < Lo.W) {
      for (let y = y0; y <= base; y++) { const f = (base - y) / sh; const g = C.glass[Math.min(n - 1, Math.floor(f * n * .999))];
        for (let x = x0 + 2; x <= x1 - 1; x++) put(x, y, (x - x0) % 4 === 0 && f < .94 ? C.mullion : g) }
      for (const b of bands) { const y = base - Math.round(sh * b); box(x0 + 2, x1 - 1, y, y + bh - 1, C.band) }
      box(x0 + 2, x1 - 1, y0, y0 + 1, C.crown);
      box(x0, x0 + 1, y0, base, C.marble); box(x1, x1, y0, base, C.marble2) } }
  /* the Dag Hammarskjöld Library */
  { const w = Math.max(10, Math.round(sw * .45)), h = Math.max(6, Math.round(sh * .1)), x0 = X(BW * .8); box(x0, x0 + w, base - h, base, C.marble); box(x0, x0 + w, base - h + 2, base - h + 2, C.marble2); box(x0 + w, x0 + w, base - h, base, C.marble2) }
}

/* ---------- the controller: one canvas over the map, while World Flags is played ---------- */
let S = null;
function size() {
  const cv = $('#plz'), st = $('#stage').getBoundingClientRect(), px = Math.max(1, Math.round(S.api.px())), W = Math.max(40, Math.ceil(st.width / px)), H = Math.max(40, Math.ceil(st.height / px));
  const dk = $('#dock').getBoundingClientRect(), vbCss = Math.min(st.height, dk.top - st.top), top = Math.max(0, Math.round(S.api.top() / px)), vb = clamp(Math.floor(vbCss / px), top + 64, H);
  S.top = top; S.vb = vb;
  if (S.W === W && S.H === H && S.px === px) return;
  S.px = px; S.W = W; S.H = H; cv.width = W; cv.height = H; cv.style.width = W * px + 'px'; cv.style.height = H * px + 'px';
  S.ctx = cv.getContext('2d'); S.img = S.ctx.createImageData(W, H);
  const fx = clamp(S.from[0] / px, 0, W), fy = clamp(S.from[1] / px, 0, H), far = Math.max(Math.hypot(fx, fy), Math.hypot(W - fx, fy), Math.hypot(fx, H - fy), Math.hypot(W - fx, H - fy));
  S.ord = new Float32Array(W * H); for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) S.ord[i] = Math.hypot(x - fx, y - fy) / far * .74 + bay(x, y) * .26;
}
const sceneT = t => S.hold !== null ? S.hold : (t - S.t0) / 1000;
const maxScroll = () => S && S.W ? Math.max(0, rowLen(S.api.list().length, zOf(S.z)) - S.W) : 0;
function draw(t) {
  size(); const T = sceneT(t), list = S.api.list();
  S.btn = Math.ceil(54 / S.px);
  const st = { scroll: S.scroll, top: S.top, vb: S.vb, list, up: S.api.up, raising: S.raising, hover: S.view === 'street' ? S.hover : -1, sel: S.api.sel ? S.api.sel() : null, lit: S.lit, cut: S.btn, boardTop: (S.view === 'board' || S.zk) && S.B ? S.B.y0 : null, reduced: S.calm, loaded: kick, z: S.z };
  const a = frame(S.W, S.H, T, st, S.img.data); S.L = a.L;
  const d = S.img.data, n = S.W * S.H;
  let zbusy = false;
  if (S.view === 'board' || S.zk) {   /* the board over the street: whole, or wiping up/down in six whole-pixel steps, or dissolving away from a picked cell */
    if (!S.bd || S.bd.length !== n * 4) S.bd = new Uint8ClampedArray(n * 4);
    const SP = zOf(S.z).sp, B = S.B = boardLayout(list, S.W, S.top, S.vb, S.btn), sc = Math.round(S.scroll), a0 = clamp(Math.round((sc - PADL) / SP), 0, list.length - 1);
    for (const o of list) if (S.api.up(o.id)) flagPix(o.code, kick);
    board(S.W, S.H, B, { list, up: S.api.up, focus: S.focus, onScreen: [a0, a0 + Math.floor(S.W / SP) - 1], vb: S.vb }, S.bd);
    const p = S.zk && !S.calm ? clamp((t - S.zt) / (S.zk === 'pick' ? 300 : 180), 0, 1) : 1, bd = S.bd;
    if (S.zk === 'pick') { const e = p * p * (3 - 2 * p), o = S.zord; for (let i = 0; i < n; i++) if (bd[i * 4 + 3] && !(o && o[i] > e * 1.02)) { const k = i * 4; d[k] = bd[k]; d[k + 1] = bd[k + 1]; d[k + 2] = bd[k + 2] } }
    else { const q = Math.ceil((S.zk === 'close' ? 1 - p : p) * 6) / 6, yc = S.vb - Math.round(q * (S.vb - B.y0));
      for (let y = Math.max(0, yc); y < S.vb; y++) for (let x = 0; x < S.W; x++) { const k = (y * S.W + x) * 4; if (bd[k + 3]) { d[k] = bd[k]; d[k + 1] = bd[k + 1]; d[k + 2] = bd[k + 2] } } }
    if (p >= 1 && S.zk) { S.zk = null } else if (S.zk) zbusy = true;
  }
  label();
  const r = S.calm ? 1 : S.closing ? 1 - clamp((t - S.closeT) / 520, 0, 1) : clamp((t - S.openT) / 850, 0, 1);
  if (r < 1) { const e = r * r * (3 - 2 * r), o = S.ord; for (let i = 0; i < n; i++) if (o[i] > e * 1.02) d[i * 4 + 3] = 0 }
  S.ctx.putImageData(S.img, 0, 0); S.full = r >= 1 && !S.closing;
  if (S.calm) $('#plz').style.opacity = S.closing ? 0 : 1;
  let busy = r < 1 || zbusy || S.drag || S.tw || Math.abs(S.vel) > .05;
  for (const [, r0] of S.raising) if (T - r0 < 1.7) busy = true;
  S.next = busy && !S.calm ? 0 : S.calm ? (S.closing ? 0 : -1) : S.hold !== null || S.view === 'board' ? -1 : 90;   /* the board is still: it redraws only when touched */   /* the flags flutter and the cabs drive at about 11 frames a second */
  if (S.closing && (S.calm ? t - S.closeT > 240 : r <= 0)) return finish();
}
function step(t) {   /* the pan: a tween, or a fling slowing down */
  if (S.tw) { const k = clamp((t - S.tw.t0) / S.tw.ms, 0, 1), e = k * k * (3 - 2 * k); S.scroll = S.tw.a + (S.tw.b - S.tw.a) * e; if (k >= 1) { const w = S.tw; S.tw = null; w.done && w.done() } }
  else if (!S.drag && Math.abs(S.vel) > .05) { const dt = Math.min(50, t - (S.lt || t)); S.scroll = clamp(S.scroll + S.vel * dt, 0, maxScroll()); S.vel *= Math.pow(.92, dt / 16); if (S.scroll <= 0 || S.scroll >= maxScroll()) S.vel = 0 }
  S.lt = t;
}
function tick(t) {
  if (!S) return; S.raf = 0; if (S.api.asleep()) { S.sleeping = true; return } S.sleeping = false; step(t); draw(t);
  if (!S || document.hidden) return;
  if (S.next === 0) S.raf = requestAnimationFrame(tick);
  else if (S.next > 0) S.timer = setTimeout(() => { if (S && !S.raf) S.raf = requestAnimationFrame(tick) }, S.next - 6);
}
function kick() { if (!S) return; clearTimeout(S.timer); if (!S.raf) S.raf = requestAnimationFrame(tick) }
const centreOn = i => { const Z = zOf(S.z); return clamp(poleX(i, Z) + Z.fw / 2 - S.W / 2, 0, Math.max(0, rowLen(S.api.list().length, Z) - S.W)) };
/* the street's zoom: to step z (a float while pinching: drawn at its nearest whole step), keeping the row point under
   page x (CSS px) where it is */
function zoomTo(z, cx) {
  if (!S || S.view !== 'street') return; z = clamp(z, -.49, ZL.length - .51);
  const A = zOf(S.z), B = zOf(z); S.z = z; if (A === B) return;
  const r = $('#plz').getBoundingClientRect(), x = cx == null ? S.W / 2 : (cx - r.left) / S.px, n = S.api.list().length;
  const f = (x + S.scroll - PADL - A.fw / 2) / A.sp;   /* the pole index (fractional) under x */
  S.scroll = clamp(PADL + f * B.sp + B.fw / 2 - x, 0, Math.max(0, rowLen(n, B) - S.W)); S.tw = null; S.vel = 0;
  S.L = layout(S.W, S.H, S.top, S.vb, n, S.z); kick();
}
/* one whole step in or out (the buttons, the wheel): steps through the sizes between, about 70 ms each; out past the
   smallest opens the board */
function zoomStep(dir, cx) {
  if (!S || S.closing || S.zk) return;
  if (S.view === 'board') { if (dir > 0) overview(false); return }
  const k = Math.round(S.z) + dir; if (k < 0) { overview(true); return } if (k >= ZL.length) return;
  zoomTo(k, cx);
}
function panTo(b, ms, done) { if (S.calm || !ms) { S.scroll = b; S.tw = null; done && done(); kick(); return } S.vel = 0; S.tw = { a: S.scroll, b, t0: now(), ms, done }; kick() }

/* api: { list() -> [{ id, code, name }] (any order: the row is alphabetical), up(id), tap(id), px(), top() (CSS px of the
   stage under the header), reduced, asleep() (a dialog is open), show(on) }. Resolves once the dissolve is done. */
function open(api, opt) {
  if (S) return Promise.resolve(); opt = opt || {};
  return new Promise(done => {
    const t = now(), raw = api.list;
    const sorted = () => { const l = raw().slice(); l.sort((a, b) => sortKey(a.name).localeCompare(sortKey(b.name))); return l };
    let cache = null, cacheN = -1; const list = () => { const l = raw(); if (!cache || l.length !== cacheN) { cache = sorted(); cacheN = l.length } return cache };
    S = { api: Object.assign({}, api, { list }), calm: !!api.reduced, from: opt.from || [innerWidth / 2, innerHeight / 3], t0: t, openT: t, hold: null, closing: false, done: null, W: 0, H: 0, px: 0,
      scroll: 0, vel: 0, tw: null, drag: null, raising: new Map(), hover: -1, raf: 0, timer: 0, next: 0, L: null,
      view: 'street', zk: null, zt: 0, focus: -1, lit: null, B: null, pts: new Map(), pinch: null };
    size(); S.z = opt.z != null ? opt.z : zHome(S.W); S.L = layout(S.W, S.H, S.top, S.vb, list().length, S.z);
    if (opt.at) { const i = list().findIndex(o => o.id === opt.at); if (i >= 0) S.scroll = centreOn(i) }
    const cv = $('#plz'); cv.classList.remove('hide'); if (S.calm) cv.style.opacity = 0; api.show(true);
    for (const o of list()) if (api.up(o.id)) flagPix(o.code, kick);   /* the flags already up, now */
    S.opened = done; draw(t); kick();
    setTimeout(() => { const f = S && S.opened; if (f) { S.opened = null; f() } }, S.calm ? 250 : 900);
  });
}
const sortInitial = s => { const c = sortKey(s).replace(/[^A-Za-z]/g, '')[0]; return c ? c.toUpperCase() : '' };
const sortKey = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/^the\s+/i, '');
function close() {
  if (!S) return Promise.resolve(); if (S.closing) return S.closingP;
  S.closing = true; S.closeT = now(); S.tw = null; S.vel = 0; S.drag = null;
  S.closingP = new Promise(r => { S.done = r }); kick(); return S.closingP;
}
function finish() { const s = S; S = null; label(); btnUI(); clearTimeout(s.timer); if (s.raf) cancelAnimationFrame(s.raf); const cv = $('#plz'); cv.classList.add('hide'); cv.style.opacity = ''; s.api.show(false); if (s.opened) s.opened(); s.done && s.done() }
/* a country just named: pan to its pole, then raise its flag */
function raise(id) {
  if (!S || S.closing) return; const l = S.api.list(), i = l.findIndex(o => o.id === id); if (i < 0) return;
  flagPix(l[i].code, kick); if (S.view === 'board') { kick(); return }   /* the board up: the cell takes its flag at once */ const go = () => { if (!S) return; S.raising.set(id, sceneT(now())); kick() };
  const b = centreOn(i), far = Math.abs(b - S.scroll); if (far < 1) go(); else panTo(b, Math.min(900, 300 + far * .6), go);
}
const refresh = () => { if (S) { S.raising.clear(); kick() } };
/* ---------- the board's controls ---------- */
const TAPW = () => matchMedia('(hover:hover) and (pointer:fine)').matches ? 'Click' : 'Tap';
function label() {
  const el = $('#plzlbl'); if (!el) return; const on = !!S && S.view === 'board' && !S.zk && !!S.B;
  el.classList.toggle('hide', !on); if (!on) return;
  const l = S.api.list(), n = l.filter(o => S.api.up(o.id)).length, f = S.focus >= 0 ? l[S.focus] : null;
  el.style.top = S.B.y0 * S.px + 'px'; el.style.height = LABEL * S.px + 'px'; el.style.width = S.W * S.px + 'px'; el.style.fontSize = Math.round(Math.min(22, Math.max(13, LABEL * S.px * .42))) + 'px';
  /* no spoilers: an unnamed cell names nothing (docs/flags.md, "The board"); only a flag that is up says whose it is */
  el.firstChild.textContent = f ? (S.api.up(f.id) ? f.name : 'Not named yet') : n ? `${TAPW()} a flag` : 'No flags up yet'; el.lastChild.textContent = `${n} / ${l.length}`;
}
const ICON_ALL = 'M2 2h5v2H4v3H2zM9 2h5v5h-2V4H9zM2 9h2v3h3v2H2zM12 9h2v5H9v-2h3z', ICON_IN = 'M7 3h2v4h4v2H9v4H7V9H3V7h4z';
function btnUI() { const b = $('#plzall'); if (!b) return; const on = !!S && S.view === 'board'; b.querySelector('path').setAttribute('d', on ? ICON_IN : ICON_ALL); b.setAttribute('aria-label', on ? 'Back to the street' : 'Show all flags'); b.setAttribute('aria-pressed', String(on)) }
function overview(on) {
  if (!S || S.closing || (S.view === 'board') === !!on || S.zk) return;
  S.tw = null; S.vel = 0; S.drag = null; S.hover = -1; S.focus = -1; S.lit = null;
  S.view = on ? 'board' : 'street'; S.zk = on ? 'open' : 'close'; S.zt = now(); if (S.calm) S.zk = null;
  btnUI(); kick();
}
/* a country picked on the board: the street (hidden under it) jumps to its pole, the board dissolves away from the cell,
   and the pole is lit (a palette swap and the sparks; under reduced motion it stays lit until the next touch) */
function pickCell(i) {
  if (!S || S.view !== 'board') return; const B = S.B, e = B && B.items.find(o => o.i === i && !o.letter);
  S.scroll = centreOn(i); S.tw = null; S.vel = 0; S.lit = { i, T0: sceneT(now()) }; S.focus = -1;
  const W = S.W, H = S.H, cx = e ? e.x + 2 : W / 2, cy = e ? B.top0 + e.line * B.z.lp + 3 : H / 2, far = Math.max(Math.hypot(cx, cy), Math.hypot(W - cx, cy), Math.hypot(cx, H - cy), Math.hypot(W - cx, H - cy));
  S.zord = new Float32Array(W * H); for (let y = 0, k = 0; y < H; y++) for (let x = 0; x < W; x++, k++) S.zord[k] = Math.hypot(x - cx, y - cy) / far * .74 + bay(x, y) * .26;
  S.view = 'street'; S.zk = S.calm ? null : 'pick'; S.zt = now(); btnUI(); kick();
}
/* the board cell nearest a page point (every touch on the board hits something: the label names it) */
function boardAt(cx, cy) {
  const B = S && S.B; if (!B) return null; const r = $('#plz').getBoundingClientRect(), x = (cx - r.left) / S.px, y = (cy - r.top) / S.px;
  if (y < B.y0) return { out: true };
  const line = clamp(Math.floor((y - B.top0) / B.z.lp), 0, B.lines - 1); let best = null, bd = 1e9;
  for (const e of B.items) if (e.line === line) { const d = Math.abs(x - (e.x + (e.letter ? 1 : 2))); if (d < bd) { bd = d; best = e } }
  return best && { i: best.i, letter: !!best.letter };
}
function goTo(id) { if (!S) return; const i = S.api.list().findIndex(o => o.id === id); if (i < 0) return; if (S.view === 'board') pickCell(i); else panTo(centreOn(i), 500) }
/* pointer: drag pans (with a fling), a tap on a raised flag opens its card, the strip pans to where it is tapped */
function hit(cx, cy) {
  const r = $('#plz').getBoundingClientRect(), x = (cx - r.left) / S.px, y = (cy - r.top) / S.px, Lo = S.L; if (!Lo) return null;
  if (y >= Lo.gy + 18) return { strip: clamp((x - 2) / (S.W - 4), 0, 1) };
  const { FW, SP, Z } = Lo, sc = Math.round(S.scroll), i = Math.round((x + sc - PADL - FW / 2) / SP); if (i < 0 || i >= Lo.n) return null;
  const px0 = poleX(i, Z) - sc; if (x < px0 - 2 || x > px0 + FW + 2 || y < Lo.gy - Lo.ph - 3 || y > Lo.gy + 1) return null; return { i };
}
function stripTo(f) { const b = clamp(f * S.L.RL - S.W / 2, 0, maxScroll()); S.scroll = b; S.vel = 0; S.tw = null; kick() }
function bind() {
  const cv = $('#plz'); if (!cv) return;
  /* fingers the page never hears lift (a half-done swipe back, a long press the browser takes; owner's report
     2026-12-06) must not stay in S.pts, or one finger pinches: a first finger starts afresh, and so does every moment
     with no finger on the screen, a hidden page or a lost focus */
  const settle = () => { if (S && S.view === 'street') { const k = clamp(Math.round(S.z), 0, ZL.length - 1); if (k !== S.z) zoomTo(k) } };
  const reset = () => { if (!S) return; S.pts.clear(); S.pinch = null; S.drag = null; S.bdrag = false; settle(); kick() };
  const gone = e => { if (S && S.pts.size && e.touches && e.touches.length === 0) setTimeout(() => { if (S && S.pts.size) reset() }, 0) };
  addEventListener('touchend', gone, true); addEventListener('touchcancel', gone, true);
  addEventListener('blur', () => { if (S && S.pts.size) reset() }); addEventListener('pagehide', () => { if (S && S.pts.size) reset() });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('pointerdown', e => { if (!S || S.closing) return; if (e.isPrimary && S.pts.size) reset(); try { cv.setPointerCapture(e.pointerId) } catch (x) {} if (S.calm && S.lit) S.lit = null;
    S.pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (S.pts.size === 2) { const [a, b] = [...S.pts.values()]; S.pinch = { d0: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, z0: S.z }; S.drag = null; S.bdrag = false; S.vel = 0; S.tw = null; return }   /* two fingers: a pinch, never a pan */
    if (S.pts.size > 2) return;
    if (S.view === 'board') { if (S.zk) return; const h = boardAt(e.clientX, e.clientY); if (!h || h.out) { overview(false); return } S.bdrag = true; S.focus = h.i; kick(); return }
    const h = hit(e.clientX, e.clientY);
    S.drag = { x: e.clientX, y: e.clientY, s: S.scroll, moved: false, strip: h && h.strip !== undefined, lx: e.clientX, lt: now() }; S.tw = null; S.vel = 0; if (S.drag.strip) stripTo(h.strip); kick() });
  cv.addEventListener('pointermove', e => { if (!S) return; if (S.pts.has(e.pointerId)) S.pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (S.pinch && S.pts.size === 2) { const [a, b] = [...S.pts.values()], q = Math.hypot(a[0] - b[0], a[1] - b[1]) / S.pinch.d0;
      /* the street: the flags grow and shrink with the fingers, a whole step for every 1.3 times, the pole between them
         staying put; past the smallest step the board opens. The board: a pinch in goes to the street there */
      if (S.view === 'street' && !S.zk) { const z = S.pinch.z0 + Math.log(q) / Math.log(1.3); if (z < -.6) { S.pinch = null; overview(true) } else zoomTo(z, (a[0] + b[0]) / 2) }
      else if (q > 1.25 && S.view === 'board' && !S.zk) { S.pinch = null; const h = boardAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); if (h && !h.out) pickCell(h.i); else overview(false) } return }
    if (S.view === 'board') { if (S.zk) return; if (S.bdrag || matchMedia('(hover:hover)').matches) { const h = boardAt(e.clientX, e.clientY), i = h && !h.out ? h.i : -1; if (i !== S.focus) { S.focus = i; cv.classList.toggle('can-pick', i >= 0); kick() } } return }
    const g = S.drag;
    if (!g) { const h = matchMedia('(hover:hover)').matches ? hit(e.clientX, e.clientY) : null, i = h && h.i !== undefined && S.api.up(S.api.list()[h.i].id) ? h.i : -1;   /* only a raised flag can be picked (a card) */ if (i !== S.hover) { S.hover = i; cv.classList.toggle('can-pick', i >= 0); kick() } return }
    if (Math.abs(e.clientX - g.x) > 4) g.moved = true;
    if (g.strip) { const h = hit(e.clientX, e.clientY); if (h && h.strip !== undefined) stripTo(h.strip); else if (h === null) { const r = cv.getBoundingClientRect(); stripTo(clamp(((e.clientX - r.left) / S.px - 2) / (S.W - 4), 0, 1)) } return }
    S.scroll = clamp(g.s - (e.clientX - g.x) / S.px, 0, maxScroll()); const t = now(), dt = t - g.lt; if (dt > 0) { S.vel = -((e.clientX - g.lx) / S.px) / dt * .9 + S.vel * .1; g.lx = e.clientX; g.lt = t } kick() });
  const up = e => { if (!S) return; S.pts.delete(e.pointerId); if (S.pinch) { if (S.pts.size < 2) { S.pinch = null; settle() } return }
    if (S.view === 'board') { if (S.bdrag) { S.bdrag = false; if (e.type === 'pointerup' && S.focus >= 0) pickCell(S.focus) } return }
    if (!S.drag) return; const g = S.drag; S.drag = null; if (now() - g.lt > 90) S.vel = 0;
    if (!g.moved && !g.strip) { S.vel = 0; const h = hit(e.clientX, e.clientY); if (h && h.i !== undefined) { const o = S.api.list()[h.i]; if (S.api.up(o.id)) S.api.tap(o.id) } } kick() };   /* a raised flag: its card. A bare pole does nothing: it never asks its flag (its place in the A-Z row would give the initial away) */
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointerleave', () => { if (S && S.hover >= 0 && !S.drag) { S.hover = -1; cv.classList.remove('can-pick'); kick() } });
  cv.addEventListener('wheel', e => { if (!S) return; e.preventDefault();
    if (e.ctrlKey || e.metaKey) {   /* Ctrl/Cmd + wheel, or a trackpad pinch: a step per notch (small trackpad deltas add up) */
      S.wz = (S.wz || 0) + e.deltaY; clearTimeout(S.wzT); S.wzT = setTimeout(() => { if (S) S.wz = 0 }, 300); if (Math.abs(S.wz) < 30) return; const dir = S.wz > 0 ? -1 : 1; S.wz = 0;
      if (dir > 0 && S.view === 'board' && !S.zk) { const h = boardAt(e.clientX, e.clientY); if (h && !h.out) pickCell(h.i); else overview(false) } else zoomStep(dir, e.clientX); return }
    if (S.view === 'board') return; S.tw = null; S.vel = 0; S.scroll = clamp(S.scroll + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / S.px, 0, maxScroll()); kick() }, { passive: false });
  addEventListener('resize', () => { if (S) kick() });
  const b = $('#plzall'); if (b) b.addEventListener('click', () => { if (S) overview(S.view !== 'board') });
  document.addEventListener('keydown', e => { if (S && S.view === 'board' && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); overview(false) } }, true);   /* Escape closes the board before it pauses the game */
  document.addEventListener('visibilitychange', () => { if (!S) return; if (document.hidden) S.hid = now(); else { if (S.hid) { const dt = now() - S.hid; S.t0 += dt; S.openT += dt; for (const [k, v] of S.raising) S.raising.set(k, v); S.hid = 0 } kick() } });
}
if (typeof document !== 'undefined' && document.addEventListener) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind); else bind() }
window.KM_PLAZA = { frame, layout, reduce, zoom: dir => zoomStep(dir), ZL, board, boardLayout, open, close, raise, refresh, overview: on => overview(on), goTo, view: () => S ? S.view : null, wake: () => { if (S && S.sleeping) kick() },
  relayout: () => { if (!S) return; kick(); for (const ms of [120, 260]) setTimeout(() => { if (S) { S.next = 0; kick() } }, ms) },   /* the panel slides (0.22 s): follow it */
  isOpen: () => !!S && !S.closing, covers: () => !!S && !!S.full,
  /* tests (?dbg): the state, and a way to hold the scene clock */
  state: () => S && { W: S.W, H: S.H, px: S.px, scroll: S.scroll, max: maxScroll(), z: S.z, fw: zOf(S.z).fw, fh: zOf(S.z).fh, sp: zOf(S.z).sp, full: !!S.full, n: S.L && S.L.n, gy: S.L && S.L.gy, top: S.top, vb: S.vb, raising: [...S.raising.keys()], view: S.view, moving: !!S.zk, lit: S.lit && S.lit.i,
    level: S.B && S.view === 'board' ? S.B.level : null, board: S.B && S.view === 'board' ? { y0: S.B.y0, bh: S.B.bh, lines: S.B.lines } : null,
    cells: S.B && S.view === 'board' ? (() => { const r = $('#plz').getBoundingClientRect(); return S.B.items.filter(e => !e.letter).map(e => ({ i: e.i, name: S.api.list()[e.i].name, x: r.left + (e.x + 2) * S.px, y: r.top + (S.B.top0 + e.line * S.B.z.lp + 3) * S.px })) })() : null },
  hold: T => { if (S) { S.hold = T; kick() } }, panTo: (i, ms) => { if (S) panTo(centreOn(i), ms || 0) },
  /* the raised flags on screen: their names and the page point of each flag's middle */
  visible: () => { if (!S || !S.L) return []; const r = $('#plz').getBoundingClientRect(), sc = Math.round(S.scroll), ft = S.L.gy - S.L.ph + 1, out = [];
    const { FW, FH, Z } = S.L; S.api.list().forEach((o, i) => { const x = poleX(i, Z) - sc + 1; if (x < 0 || x + FW > S.W || !S.api.up(o.id)) return; out.push({ id: o.id, name: o.name, i, x: r.left + (x + FW / 2) * S.px, y: r.top + (ft + FH / 2) * S.px }) }); return out },
  order: () => S ? S.api.list().map(o => o.name) : [] };
})();
