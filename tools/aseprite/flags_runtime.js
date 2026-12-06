/* The runtime half of web/js/gen/flags.js: tools/aseprite/flags_gen.py puts the generated data (D) in front of this
   code and wraps both in one module. Edit this file, then run flags_gen.py --emit; never edit the generated module.
   API and rules: docs/flags.md, "Pixel flags".

   A waving flag is composed from three things, without blending: the country's cloth (palette indices, from its flag
   file or a hand fix), the wave of that cloth size (per frame: a y offset per column and a light index per pixel,
   drawn in Aseprite) and the flag's ramps (per palette colour: mid = its true colour, lit, shade, deep; a palette
   swap). Then a 1 px outline round the cloth, except on the hoist side, where the pole is. Every pixel alpha 0 or 255. */
const SIZES = {}, CODE = new Map(), CACHE = new Map(), CLOTH = new Map();
D.codes.forEach((c, i) => CODE.set(c, i));
for (const k in D.sizes) { const s = D.sizes[k]; s.period = s.ms.reduce((a, b) => a + b, 0); SIZES[k] = s }
const rgb = h => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
const OUTLINE = rgb(D.colors.outline);
const RAMP = D.ramps.map(p => p.map(r => r.map(rgb)));   /* RAMP[flag][colour][light] */
const key = code => { if (!code) return null; const c = String(code).replace(/\.\w+$/, ''); return CODE.has(c) ? c : null };
function cloth(i, s, k) {   /* the decoded cloth: one palette index per pixel, 255 = see-through */
  const id = i + ':' + k; let a = CLOTH.get(id); if (a) return a;
  a = new Uint8Array(s.w * s.h); let p = 0; const re = /([a-z.])(\d*)/g, src = D.cloth[k][i]; let m;
  while ((m = re.exec(src))) { const v = m[1] === '.' ? 255 : m[1].charCodeAt(0) - 97, n = m[2] ? +m[2] : 1; a.fill(v, p, p + n); p += n }
  CLOTH.set(id, a); return a;
}
function frameAt(s, t) {   /* t in seconds; a pure function of time */
  if (s.n === 1 || !isFinite(t)) return 0; let ms = (t * 1000) % s.period; if (ms < 0) ms += s.period;
  for (let f = 0; f < s.n; f++) { ms -= s.ms[f]; if (ms < 0) return f } return 0;
}
function pix(code, w, h, t) {
  const c = key(code), k = w + 'x' + h, s = SIZES[k]; if (c === null || !s) return null;
  const i = CODE.get(c), f = frameAt(s, +t || 0), id = c + '|' + k + '|' + f; let e = CACHE.get(id); if (e) return e;
  const W = s.bw, H = s.bh, d = new Uint8ClampedArray(W * H * 4), cl = cloth(i, s, k), dy = s.dy[f], L = s.light[f], R = RAMP[i];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = cl[y * w + x]; if (v === 255) continue;
    const col = R[v][L.charCodeAt(y * w + x) - 48], o = ((s.y + y + dy[x]) * W + s.x + x) * 4; d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255 }
  if (s.outline) { const a = new Uint8Array(W * H); for (let j = 0; j < W * H; j++) a[j] = d[j * 4 + 3];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const j = y * W + x; if (a[j]) continue;
      if ((x > 0 && a[j - 1]) || (x < W - 1 && a[j + 1]) || (y > 0 && a[j - W]) || (y < H - 1 && a[j + W])) { const o = j * 4; d[o] = OUTLINE[0]; d[o + 1] = OUTLINE[1]; d[o + 2] = OUTLINE[2]; d[o + 3] = 255 } } }
  e = { data: d, w: W, h: H, x: s.x, y: s.y }; if (CACHE.size > 4000) CACHE.clear(); CACHE.set(id, e); return e;
}
function canvasOf(p) {
  if (!p) return null; if (p.canvas) return p.canvas;
  const cv = document.createElement('canvas'); cv.width = p.w; cv.height = p.h;
  const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; const im = g.createImageData(p.w, p.h); im.data.set(p.data); g.putImageData(im, 0, 0);
  return (p.canvas = cv);
}
/* a flat flag: the cloth in its true colours, still, with the dark outline on the top, bottom and fly edges (the hoist
   is at the pole). The clean way to show a flag at sizes whose wave would break it up (the globe, the plaza below the
   close-up). Box: cloth at (0, 1), w + 1 x h + 2. Every size with a cloth has it (sizes) */
function flat(code, w, h) {
  const c = key(code), k = w + 'x' + h, s = SIZES[k]; if (c === null || !s || !D.cloth[k]) return null;
  const i = CODE.get(c), id = 'f' + c + '|' + k; let e = CACHE.get(id); if (e) return e;
  const W = w + 1, H = h + 2, d = new Uint8ClampedArray(W * H * 4), cl = cloth(i, s, k), R = RAMP[i], a = new Uint8Array(W * H);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = cl[y * w + x]; if (v === 255) continue; const col = R[v][0], j = (y + 1) * W + x, o = j * 4; d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255; a[j] = 1 }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const j = y * W + x; if (a[j]) continue;
    if ((x > 0 && a[j - 1]) || (y > 0 && a[j - W]) || (y < H - 1 && a[j + W])) { const o = j * 4; d[o] = OUTLINE[0]; d[o + 1] = OUTLINE[1]; d[o + 2] = OUTLINE[2]; d[o + 3] = 255 } }
  e = { data: d, w: W, h: H, x: 0, y: 1 }; if (CACHE.size > 4000) CACHE.clear(); CACHE.set(id, e); return e;
}
const POLES = new Map();
function polePix(len, big) {   /* the finial on top, then the shaft row repeated down to len rows */
  const P = big ? D.pole.big : D.pole.small, n = Math.max(len | 0, P.rows.length), id = (big ? 'b' : 's') + n; let e = POLES.get(id); if (e) return e;
  const d = new Uint8ClampedArray(P.w * n * 4);
  for (let y = 0; y < n; y++) { const r = P.rows[Math.min(y, P.rows.length - 1)];
    for (let x = 0; x < P.w; x++) { const ch = r[x]; if (ch === '.') continue; const c = rgb(D.colors[P.legend[ch]]), o = (y * P.w + x) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255 } }
  e = { data: d, w: P.w, h: n, x: P.at, y: 0 }; POLES.set(id, e); return e;
}
window.KM_FLAGART = {
  sizes: Object.values(SIZES).map(s => [s.w, s.h]),
  has: code => key(code) !== null,
  box: (w, h) => { const s = SIZES[w + 'x' + h]; return s ? { w: s.bw, h: s.bh, x: s.x, y: s.y } : null },
  period: (w, h) => { const s = SIZES[w + 'x' + h]; return s ? s.period / 1000 : 0 },
  waves: (w, h) => { const s = SIZES[w + 'x' + h]; return !!s && s.n > 1 },
  pix, frame: (code, w, h, t) => canvasOf(pix(code, w, h, t)),
  flat, flatFrame: (code, w, h) => canvasOf(flat(code, w, h)),
  main: code => { const c = key(code); return c === null ? null : rgb(D.main[CODE.get(c)]) },
  pole: (len, big) => canvasOf(polePix(len, big)), polePix,
  colors: Object.fromEntries(Object.entries(D.colors).map(([k, v]) => [k, rgb(v)])),
  fixed: D.fixed.slice()
};
