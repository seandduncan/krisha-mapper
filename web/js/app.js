/* Krisha Mapper - game engine.
   Map data: web/maps/<level>.js (built and verified by pipeline/). Everything runs offline. */
'use strict';
(() => {
const $ = s => document.querySelector(s), RAD = Math.PI / 180, VERSION = '1.0 (1)';
const HAS_NATIVE = !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.kv);
const KV = window.__KM_KV || {};
const native = (name, msg) => { try { window.webkit.messageHandlers[name].postMessage(msg) } catch (e) {} };

/* ---------- storage (native UserDefaults in the app, localStorage in a browser) ---------- */
const store = {
  get(k, d) {
    if (HAS_NATIVE && KV[k] != null) { try { return typeof KV[k] === 'string' ? JSON.parse(KV[k]) : KV[k] } catch (e) { return d } }
    try { const v = localStorage.getItem('km:' + k); return v ? JSON.parse(v) : d } catch (e) { return d }
  },
  set(k, v) {
    const s = JSON.stringify(v);
    if (HAS_NATIVE) native('kv', { k, v: s });
    try { localStorage.setItem('km:' + k, s) } catch (e) {}
  }
};
const save = Object.assign({ unlocked: ['world'], best: {}, prog: {}, cur: null, dev: false, sound: true, haptic: true, tip: false }, store.get('save', {}));
let saveTimer = 0;
const persist = now => { clearTimeout(saveTimer); if (now) store.set('save', save); else saveTimer = setTimeout(() => store.set('save', save), 400) };
const wikiCache = store.get('wiki', {});
let wikiTimer = 0;
const persistWiki = () => { clearTimeout(wikiTimer); wikiTimer = setTimeout(() => store.set('wiki', wikiCache), 2500) };

/* ---------- levels ---------- */
const LV = {
  world: { name: 'The World', sub: 'Every country', lvl: 0, kind: 'globe', unit: 'country', units: 'countries', kids: ['usa', 'phi'], center: [10, 20], zoom: 1.15, idres: 2048 },
  usa: { name: 'United States', sub: 'All 50 states', lvl: 1, parent: 'world', kids: ['usc', 'ny'], unit: 'state', units: 'states', center: [-98, 39], gid: 'US', kind: 'globe', zoom: 2.7, ctxFrom: 'world', idres: 4096 },
  usc: { name: 'State capitals', sub: 'All 50 capitals', lvl: 2, parent: 'usa', unit: 'capital', units: 'capitals', center: [-98, 39], kind: 'globe', zoom: 2.7, ctxFrom: 'world', idres: 4096, optional: true },
  ny: { name: 'New York', sub: 'All 62 counties', lvl: 2, parent: 'usa', kids: ['nyc', 'nyhd'], unit: 'county', units: 'counties', center: [-75.5, 42.9] },
  nyc: { name: 'New York City', sub: 'Neighborhoods', lvl: 3, parent: 'ny', unit: 'neighborhood', units: 'neighborhoods', center: [-73.95, 40.7] },
  nyhd: { name: 'New York City', sub: 'Historic districts', lvl: 3, parent: 'ny', unit: 'historic district', units: 'historic districts', center: [-73.97, 40.72], optional: true },
  phi: { name: 'Philippines', sub: 'The major islands', lvl: 1, parent: 'world', kids: ['php'], unit: 'island', units: 'islands', center: [122, 12], gid: 'PH' },
  php: { name: 'Philippines', sub: 'Every province', lvl: 2, parent: 'phi', kids: ['mnl'], unit: 'province', units: 'provinces', center: [122, 12] },
  mnl: { name: 'Metro Manila', sub: 'Cities and towns', lvl: 3, parent: 'php', unit: 'city or town', units: 'cities and towns', center: [121.03, 14.6] }
};
const ORDER = ['world', 'usa', 'usc', 'ny', 'nyc', 'nyhd', 'phi', 'php', 'mnl'];
for (const k of ORDER) LV[k].key = k;
const unlocked = k => save.dev || save.unlocked.includes(k);
const available = k => !LV[k].optional || !!(window.KM_DATA && KM_DATA[k]);

/* ---------- art themes, one per level ---------- */
/* Colour rules: unnamed = plain land, named = the level's palette, selected = blinking white with a
   bright outline in a colour that no named region uses. Borders are always drawn darker. */
const TH = {
  world: { oc: [[24, 62, 110], [16, 44, 84], [9, 27, 56]], land: [226, 194, 130], ctx: [120, 112, 96], rev: [150, 140, 178], sel: [255, 255, 255], sel2: [255, 40, 90], bord: .55,
    sol: [[47, 211, 224], [255, 196, 87], [255, 140, 170], [170, 150, 255], [120, 226, 190], [255, 150, 90]], deco: 'stars', dc: [[200, 220, 255], [255, 240, 200]], css: ['#050a14', '#0b1a33', '#1f3b66', '#2fd3e0', '#ff6b5a'], lab: '#0b1a33' },
  usa: { oc: [[150, 196, 214], [134, 182, 203], [120, 168, 192]], land: [246, 234, 204], ctx: [214, 206, 186], rev: [176, 170, 160], sel: [255, 255, 255], sel2: [20, 200, 90], bord: .62,
    sol: [[196, 58, 48], [44, 72, 128], [226, 170, 58], [70, 142, 136], [150, 84, 60], [110, 150, 200]], deco: 'clouds', dc: [[255, 255, 255], [236, 246, 250]], css: ['#1b1410', '#2c2018', '#5a4330', '#e2aa3a', '#c43a30'], lab: '#2c2018' },
  ny: { oc: [[52, 92, 128], [40, 74, 108], [30, 58, 90]], land: [216, 206, 154], ctx: [132, 128, 104], rev: [150, 140, 130], sel: [255, 255, 255], sel2: [40, 170, 255], bord: .55,
    sol: [[204, 64, 40], [232, 140, 40], [242, 196, 70], [150, 40, 40], [120, 140, 60], [180, 100, 50]], deco: 'leaves', dc: [[230, 120, 40], [200, 60, 40], [240, 190, 60]], css: ['#120c08', '#24180f', '#4a3220', '#f0a43a', '#d8452b'], lab: '#24180f' },
  nyc: { oc: [[16, 18, 44], [11, 13, 33], [7, 9, 24]], land: [78, 82, 106], ctx: [44, 46, 62], rev: [110, 100, 140], sel: [255, 255, 255], sel2: [255, 120, 40], bord: .45,
    sol: [[255, 60, 170], [60, 230, 255], [255, 230, 60], [150, 255, 90], [180, 110, 255], [70, 140, 255]], deco: 'lights', dc: [[255, 230, 120], [120, 230, 255], [255, 90, 190]], css: ['#05050d', '#121226', '#2e2e55', '#3ce6ff', '#ff3caa'], lab: '#05050d' },
  nyhd: { oc: [[40, 52, 66], [32, 42, 56], [24, 32, 44]], land: [196, 120, 92], ctx: [92, 86, 84], rev: [150, 130, 120], sel: [255, 255, 255], sel2: [60, 200, 255], bord: .5,
    sol: [[140, 60, 46], [96, 120, 80], [200, 160, 90], [70, 90, 120], [170, 90, 70], [120, 80, 110]], deco: 'lights', dc: [[255, 220, 150], [255, 200, 120]], css: ['#140d0a', '#2a1c16', '#5a3a2c', '#e0b070', '#c8563a'], lab: '#140d0a' },
  phi: { oc: [[60, 206, 212], [34, 172, 198], [18, 130, 172]], land: [240, 222, 160], ctx: [200, 186, 140], rev: [160, 170, 170], sel: [255, 255, 255], sel2: [150, 40, 220], bord: .55,
    sol: [[255, 110, 90], [255, 200, 60], [60, 170, 100], [240, 110, 170], [90, 140, 230], [255, 150, 60]], deco: 'glints', dc: [[255, 255, 255], [210, 250, 250]], css: ['#04161c', '#0a2b33', '#1b5560', '#5fe0e6', '#ff6e5a'], lab: '#04161c' },
  php: { oc: [[96, 86, 162], [72, 62, 132], [50, 42, 102]], land: [240, 206, 146], ctx: [170, 150, 120], rev: [170, 150, 170], sel: [255, 255, 255], sel2: [30, 220, 200], bord: .55,
    sol: [[230, 50, 60], [255, 204, 40], [40, 90, 200], [200, 200, 210], [40, 160, 90], [255, 130, 40]], deco: 'glints', dc: [[255, 200, 150], [255, 170, 200]], css: ['#0e0a1c', '#1f1838', '#433873', '#ffb44a', '#ff5a6a'], lab: '#0e0a1c' },
  mnl: { oc: [[26, 44, 78], [19, 33, 62], [13, 24, 48]], land: [222, 208, 178], ctx: [110, 104, 92], rev: [160, 150, 170], sel: [255, 255, 255], sel2: [160, 60, 255], bord: .5,
    sol: [[230, 40, 50], [255, 210, 30], [30, 110, 220], [30, 170, 90], [240, 120, 200], [255, 140, 30]], deco: 'lights', dc: [[255, 220, 110], [255, 120, 90], [120, 200, 255]], css: ['#070a14', '#141c33', '#2c3a66', '#ffd21e', '#e62832'], lab: '#070a14' }
};
TH.usc = TH.usa;
let th = TH.world, artKey = 'world';
function theme(k) {
  th = TH[k] || TH.world; artKey = k;
  const r = document.documentElement.style, [bg, dp, ln, a, h] = th.css;
  r.setProperty('--bg', bg); r.setProperty('--deep', dp); r.setProperty('--line', ln); r.setProperty('--acc', a); r.setProperty('--hot', h);
  document.querySelector('meta[name=theme-color]').content = bg;
}

/* ---------- small utilities ---------- */
const norm = s => {
  let t = ' ' + String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ') + ' ', p;
  do { p = t; t = t.replace(/ (the|of|and|county|republic|st|saint|ste|islands?|city|historic|district) /g, ' ') } while (p !== t);
  return t.replace(/ /g, '');
};
const lev = (a, b) => {
  const m = a.length, n = b.length; if (Math.abs(m - n) > 2) return 9;
  let pp = null, r = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) { const q = [i]; for (let j = 1; j <= n; j++) { q[j] = Math.min(r[j] + 1, q[j - 1] + 1, r[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (pp && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) q[j] = Math.min(q[j], pp[j - 2] + 1) } pp = r; r = q }
  return r[n];
};
const fmt = ms => { const s = Math.floor(ms / 1000), h = s / 3600 | 0, m = (s / 60 | 0) % 60, x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}` };
let tt; const toast = (t, bad) => { const e = $('#toast'); e.textContent = t; e.className = 'show' + (bad ? ' bad' : ''); clearTimeout(tt); tt = setTimeout(() => e.className = '', 1700) };
let ac;
const blip = (f, d = .09, f2) => { if (!save.sound) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.setValueAtTime(f, ac.currentTime); if (f2) o.frequency.linearRampToValueAtTime(f2, ac.currentTime + d); g.gain.setValueAtTime(.045, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + d); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + d) } catch (e) {} };
const buzz = k => { if (save.haptic) native('haptic', k) };
const loadScript = u => new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = no; document.head.appendChild(s) });
const show = id => { for (const s of ['home', 'play']) $('#' + s).classList.toggle('hide', s !== id); cur = id };
const overlay = (id, on) => { $('#' + id).classList.toggle('hide', !on); if (on) $('#toast').className = '' };

/* ---------- data ---------- */
async function getData(L) {
  if (!(window.KM_DATA && KM_DATA[L.key])) await loadScript('maps/' + L.key + '.js');
  if (!(window.KM_DATA && KM_DATA[L.key])) throw new Error('missing');
  return KM_DATA[L.key];
}
const code = k => { const r = k & 255, g = k >> 8; return `rgb(${r},${g},${(r * 31 + g * 97 + 11) & 255})` };
const dec = (d, o, n) => { if (d[o + 3] !== 255) return -1; const r = d[o], g = d[o + 1]; if (d[o + 2] !== ((r * 31 + g * 97 + 11) & 255)) return -1; const k = r + (g << 8); return k >= 1 && k <= n ? k - 1 : -1 };
function albers(l0, f0, p1, p2) {
  const n = (Math.sin(p1 * RAD) + Math.sin(p2 * RAD)) / 2, C = Math.cos(p1 * RAD) ** 2 + 2 * n * Math.sin(p1 * RAD), r0 = Math.sqrt(C - 2 * n * Math.sin(f0 * RAD)) / n;
  return (lo, la) => { const t = n * (lo - l0) * RAD, r = Math.sqrt(C - 2 * n * Math.sin(la * RAD)) / n; return [r * Math.sin(t), -(r0 - r * Math.cos(t))] };
}
const A48 = albers(-96.6, 38.7, 29.5, 45.5), AAK = albers(-156, 58.5, 55, 65), AHI = albers(-160, 19.9, 8, 18);

function keysFor(f, L) {
  const ks = [f.name, ...(f.alts || [])];
  if (L.key === 'nyc' || L.key === 'nyhd') {
    const base = f.name.replace(/\s*\(.*?\)/g, '');
    ks.push(base, ...base.split(/\s*-\s*/).filter(x => x.length > 2), ...base.split(/\s*&\s*/).filter(x => x.length > 2));
  }
  return [...new Set(ks.map(norm).filter(Boolean))];
}

async function prepare(L) {
  if (L.ready) return;
  const d = await getData(L);
  let src = d.feats;
  if (L.ctxFrom) { const w = await getData(LV[L.ctxFrom]); const mine = new Set(src.map(f => f.id)); src = w.feats.filter(f => f.id !== L.gid && !mine.has(f.id)).map(f => ({ ...f, req: false, small: false })).concat(src.filter(f => !String(f.id).startsWith('ctx-') || !f.req)) }
  L.feats = src.map((f, i) => ({ ...f, i, keys: f.req ? keysFor(f, L) : [] }));
  L.req = L.feats.filter(f => f.req);
  L.water = d.water || [];
  if (L.kind === 'globe') buildGlobe(L); else buildFlat(L, d.proj);
  L.ready = true;
}
function buildGlobe(L) {
  const W = L.idres || 2048, H = W / 2, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d', { willReadFrequently: true });
  for (const f of L.feats) {
    x.fillStyle = code(f.i + 1);
    for (const poly of f.p) for (const off of [-W, 0, W]) {
      x.beginPath();
      for (const ring of poly) { let pl = null; ring.forEach(([lo, la], j) => { if (pl !== null) { while (lo - pl > 180) lo -= 360; while (lo - pl < -180) lo += 360 } pl = lo; const px = (lo + 180) / 360 * W + off, py = (90 - la) / 180 * H; j ? x.lineTo(px, py) : x.moveTo(px, py) }); x.closePath() }
      x.fill('evenodd');
    }
  }
  if (L.water.length) {
    x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000';
    for (const w of L.water) for (const poly of w.p) { x.beginPath(); for (const ring of poly) { ring.forEach(([lo, la], j) => { const px = (lo + 180) / 360 * W, py = (90 - la) / 180 * H; j ? x.lineTo(px, py) : x.moveTo(px, py) }); x.closePath() } x.fill('evenodd') }
    x.globalCompositeOperation = 'source-over';
  }
  const dd = x.getImageData(0, 0, W, H).data, m = new Int16Array(W * H);
  for (let i = 0; i < W * H; i++) m[i] = dec(dd, i * 4, L.feats.length);
  healSeams(m, dd, W, H);
  L.idm = m; L.mw = W; L.mh = H;
  L.bio = biomeMap(W, H);
  for (const f of L.feats) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const p of f.p) for (const [lo, la] of p[0]) { if (lo < a) a = lo; if (lo > b) b = lo; if (la < c) c = la; if (la > d) d = la } f.wdeg = Math.min(b - a, 60); f.hdeg = d - c; if (f.small === undefined) f.small = f.req && f.wdeg * f.hdeg < 1.2 }
  L.marks = L.req.filter(f => f.small && f.c);
}
function buildFlat(L, proj) {
  let mid = 0, nn = 0;
  for (const f of L.req) for (const p of f.p) for (const c of p[0]) { mid += c[1]; nn++ }
  mid = Math.cos(mid / nn * RAD);
  const P = (id, lo, la) => {
    if (proj !== 'usa') return [lo * mid, -la];
    if (id === 'US-AK') { if (lo > 0) lo -= 360; const [a, b] = AAK(lo, la); return [.35 * a - .307, .35 * b + .201] }
    if (id === 'US-HI') { const [a, b] = AHI(lo, la); return [a - .205, b + .212] }
    if (lo > 0) lo -= 360;
    return A48(lo, la);
  };
  L.P = P;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  const pr = (f, polys) => polys.map(p => p.map(r => { const a = new Float32Array(r.length * 2); r.forEach((c, j) => { const [x, y] = P(f.id, c[0], c[1]); a[j * 2] = x; a[j * 2 + 1] = y }); return a }));
  for (const f of L.feats) {
    f.pp = pr(f, f.p);
    let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9;
    for (const p of f.pp) for (let j = 0; j < p[0].length; j += 2) { const x = p[0][j], y = p[0][j + 1]; if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y }
    f.bb = [bx0, by0, bx1, by1];
    f.pc = f.c ? P(f.id, f.c[0], f.c[1]) : [(bx0 + bx1) / 2, (by0 + by1) / 2];
    if (f.req) { if (bx0 < x0) x0 = bx0; if (bx1 > x1) x1 = bx1; if (by0 < y0) y0 = by0; if (by1 > y1) y1 = by1 }
  }
  L.wp = L.water.map(w => pr({ id: '' }, w.p));
  L.marks = L.req.filter(f => f.small && f.c);
  const padx = (x1 - x0) * .04, pady = (y1 - y0) * .04;
  L.b = [x0 - padx, y0 - pady, x1 + padx, y1 + pady];
}

/* ---------- realistic Earth colours for the globes (pixel biomes) ---------- */
const BIOME = [[234, 240, 244], [168, 172, 146], [64, 104, 70], [98, 146, 82], [46, 122, 62], [214, 184, 122], [172, 164, 104], [130, 120, 96]];
const inBox = (la, lo, a, b, c, d) => la >= a && la <= b && lo >= c && lo <= d;
function biomeAt(la, lo) {
  if (la >= 72 || la <= -60 || (la > 59 && lo > -74 && lo < -11)) return 0;
  if (la >= 61) return 1;
  if (inBox(la, lo, 15, 33, -17, 35) || inBox(la, lo, 14, 33, 35, 60) || inBox(la, lo, -31, -19, 118, 142) || inBox(la, lo, 38, 47, 88, 118) || inBox(la, lo, 28, 38, -118, -106) || inBox(la, lo, -28, -18, 14, 25) || inBox(la, lo, 24, 36, 52, 72) || inBox(la, lo, -27, -15, -71, -68) || inBox(la, lo, 36, 44, 74, 92)) return 5;
  if (inBox(la, lo, 40, 52, 46, 88) || inBox(la, lo, 31, 49, -105, -97) || inBox(la, lo, 11, 16, -17, 38) || inBox(la, lo, -52, -38, -73, -63) || inBox(la, lo, -36, -15, 114, 152) || inBox(la, lo, 44, 52, 88, 120)) return 6;
  if (la >= 50 || (la >= 45 && lo > 40 && lo < 180)) return 2;
  if (inBox(la, lo, 26, 45, 70, 100)) return 7;
  if (Math.abs(la) < 13) return 4;
  return 3;
}
function biomeMap(W, H) {
  const b = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) { const la = 90 - (y + .5) / H * 180; for (let x = 0; x < W; x++) b[y * W + x] = biomeAt(la, (x + .5) / W * 360 - 180) }
  return b;
}
/* soft pixel clouds that drift over the home globe */
const CLOUD = (() => { const W = 96, H = 48, a = new Float32Array(W * H); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; const base = Array.from({ length: (W / 8 + 1) * (H / 8 + 1) }, rnd);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const gx = x / 8, gy = y / 8, ix = gx | 0, iy = gy | 0, fx = gx - ix, fy = gy - iy, w = W / 8 + 1, q = (i, j) => base[((j % (H / 8 + 1)) * w) + (i % w)];
    const v = q(ix, iy) * (1 - fx) * (1 - fy) + q(ix + 1, iy) * fx * (1 - fy) + q(ix, iy + 1) * (1 - fx) * fy + q(ix + 1, iy + 1) * fx * fy; a[y * W + x] = v * .7 + rnd() * .3 }
  return { W, H, a } })();

/* ---------- pixel renderer ---------- */
const BY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16 + 1 / 32), bay = (x, y) => BY[(y & 3) * 4 + (x & 3)];
function surf(cv, px) {
  const r = cv.getBoundingClientRect(), W = Math.max(8, Math.round(r.width / px)), H = Math.max(8, Math.round(r.height / px));
  let s = cv._s;
  if (!s || s.W !== W || s.H !== H) {
    cv.width = W; cv.height = H;
    const prevFull = s && s.fullH;
    const ctx = cv.getContext('2d');
    s = cv._s = { W, H, ctx, img: ctx.createImageData(W, H), ids: new Int16Array(W * H), sh: new Float32Array(W * H), mi: new Int32Array(W * H), cl: new Uint8Array(W * H), px, fresh: true };
    s.bg = new Uint8Array(W * H * 3);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const t = y / H, c = t * 1.15 > bay(x, y) ? [5, 10, 20] : [11, 26, 52]; s.bg.set(c, (y * W + x) * 3) }
    s.dots = Array.from({ length: Math.round(W * H / 140) }, () => ({ x: Math.random() * W, y: Math.random() * H, v: .02 + Math.random() * .06, b: Math.random() }));
    s.fullH = kbOpen && prevFull ? prevFull : H;
  }
  return s;
}
const CTXDIM = [0, 0, 0];
function colorOf(L, i, st, t, bio) {
  const f = L.feats[i];
  if (!f.req) { if (bio !== undefined) { const b = BIOME[bio]; CTXDIM[0] = b[0] * .62 + 30; CTXDIM[1] = b[1] * .62 + 30; CTXDIM[2] = b[2] * .62 + 34; return CTXDIM } return th.ctx }
  if (st.sel === i) return (t / 260 | 0) % 2 ? th.sel : th.sel2;
  if (st.solved.has(f.id)) return th.sol[i % 6];
  if (st.rev.has(f.id)) return th.rev;
  return bio !== undefined ? BIOME[bio] : th.land;
}
function paint(s, st, L, t, globe) {
  const { W, H, img, ids, sh, bg } = s, d = img.data, oc = th.oc, bd = th.bord, ft = t / 350 | 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, o = i * 4, id = ids[i]; let c, f = 1;
    if (id === -2) { const g = sh[i]; if (g > 0) { const k = g > .5 ? 1 : .5; d[o] = 47 * k; d[o + 1] = 211 * k; d[o + 2] = 224 * k } else { const b = i * 3; d[o] = bg[b]; d[o + 1] = bg[b + 1]; d[o + 2] = bg[b + 2] } d[o + 3] = 255; continue }
    let band; if (globe) { const q = sh[i] + (bay(x, y) - .5) * .3; band = q > .55 ? 0 : q > .2 ? 1 : 2 } else band = (x * 7 + y * 13 + ft) % 113 === 0 ? 0 : bay(x, y) > .82 ? 2 : 1;
    if (id < 0) c = oc[band];
    else {
      c = colorOf(L, id, st, t, globe ? L.bio[s.mi[i]] : undefined); if (globe) f = band === 0 ? 1.04 : band === 1 ? .86 : .68;
      const r = x < W - 1 ? ids[i + 1] : id, b = y < H - 1 ? ids[i + W] : id, l = x > 0 ? ids[i - 1] : id, u = y > 0 ? ids[i - W] : id;
      const edge = (r !== id && r !== -2) || (b !== id && b !== -2);
      if (id === st.sel && (edge || l !== id || u !== id)) { c = th.sel2; f = 1 } else if (edge) f *= bd;
    }
    let r0 = c[0] * f, g0 = c[1] * f, b0 = c[2] * f;
    if (globe && s.cl[i]) { const a = s.cl[i] === 2 ? .7 : .38; r0 += (250 - r0) * a; g0 += (252 - g0) * a; b0 += (255 - b0) * a }
    d[o] = r0; d[o + 1] = g0; d[o + 2] = b0; d[o + 3] = 255;
  }
  const art = window.KM_ART && KM_ART[artKey];
  if (art && art.deco) { try { art.deco({ d, ids, sh, W, H, t, globe, view: st === hst ? H_ : P && P.view, theme: th }) } catch (e) {} s.ctx.putImageData(img, 0, 0); return }
  const dc = th.dc, mode = globe ? 'stars' : th.deco;
  for (const p of s.dots) {
    if (mode === 'leaves') { p.y += p.v * 1.5; p.x += Math.sin(t / 500 + p.b * 30) * .25; if (p.y >= H) { p.y = 0; p.x = Math.random() * W } }
    else if (mode === 'clouds') { p.x += p.v * .6; if (p.x >= W) p.x = 0 }
    const x = p.x | 0, y = p.y | 0; if (x < 0 || y < 0 || x >= W || y >= H) continue;
    const i = y * W + x; if (ids[i] >= 0 || (ids[i] === -2 && sh[i] > 0)) continue;
    const tw = Math.sin(t / 600 + p.b * 40), o = i * 4, c = dc[(p.b * dc.length) | 0]; let a;
    if (mode === 'stars') { if (ids[i] !== -2) continue; a = p.b > .85 ? (tw > .3 ? 1 : .5) : tw > .6 ? .6 : .25 }
    else if (mode === 'lights') a = tw > .2 ? .9 : .2; else if (mode === 'glints') { if (p.b < .6 || tw < .7) continue; a = 1 } else if (mode === 'clouds') { if (p.b < .5) continue; a = .8 } else a = 1;
    d[o] += (c[0] - d[o]) * a; d[o + 1] += (c[1] - d[o + 1]) * a; d[o + 2] += (c[2] - d[o + 2]) * a;
    if (mode === 'clouds' && x + 2 < W) for (let k = 1; k < 3; k++) { const q = o + k * 4; d[q] += (c[0] - d[q]) * .6; d[q + 1] += (c[1] - d[q + 1]) * .6; d[q + 2] += (c[2] - d[q + 2]) * .6 }
  }
  s.ctx.putImageData(img, 0, 0);
}
function globeIds(s, L, g, t) {
  const { W, H, ids, sh, mi, cl } = s, clouds = g.clouds && t !== undefined, cw = CLOUD.W, chh = CLOUD.H, drift = (t || 0) / 90000, R = g.R, cx = W / 2, cy = H / 2, lam = g.lam * RAD, sp = Math.sin(g.phi * RAD), cp = Math.cos(g.phi * RAD), Lx = -.45, Ly = .5, Lz = .74, rim = (1 + 2.2 / R) ** 2, rim2 = (1 + 1 / R) ** 2, mw = L.mw, mh = L.mh, m = L.idm;
  for (let y = 0; y < H; y++) {
    const dy = -(y + .5 - cy) / R;
    for (let x = 0; x < W; x++) {
      const i = y * W + x, dx = (x + .5 - cx) / R, r2 = dx * dx + dy * dy;
      if (r2 > 1) { ids[i] = -2; sh[i] = r2 < rim ? (r2 < rim2 ? 1 : .3) : 0; continue }
      const z = Math.sqrt(1 - r2), la = Math.asin(z * sp + dy * cp), lo = lam + Math.atan2(dx, z * cp - dy * sp);
      let u = (((lo / RAD + 180) % 360 + 360) % 360) / 360 * mw | 0, v = (90 - la / RAD) / 180 * mh | 0; if (v >= mh) v = mh - 1; if (u >= mw) u = mw - 1;
      const mix = v * mw + u; ids[i] = m[mix]; mi[i] = mix; sh[i] = dx * Lx + dy * Ly + z * Lz;
      if (clouds) { const cu = ((u / mw + drift) % 1) * cw | 0, cv2 = v / mh * chh | 0, q = CLOUD.a[cv2 * cw + cu] - Math.abs(la) * .08; cl[i] = q > .74 ? 2 : q > .66 && ((x + y) & 1) ? 1 : 0 } else cl[i] = 0;
    }
  }
}
function flatIds(s, L, v) {
  const { W, H, ids, sh } = s;
  if (!s.rc || s.rc.width !== W || s.rc.height !== H) { s.rc = document.createElement('canvas'); s.rc.width = W; s.rc.height = H; s.rx = s.rc.getContext('2d', { willReadFrequently: true }) }
  const x = s.rx, k = v.s * v.z;
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H);
  x.setTransform(k, 0, 0, k, W / 2 - v.cx * k, H / 2 - v.cy * k);
  const vx0 = v.cx - W / 2 / k, vx1 = v.cx + W / 2 / k, vy0 = v.cy - H / 2 / k, vy1 = v.cy + H / 2 / k;
  for (const f of L.feats) {
    const b = f.bb; if (b[2] < vx0 || b[0] > vx1 || b[3] < vy0 || b[1] > vy1) continue;
    x.fillStyle = code(f.i + 1); x.beginPath();
    for (const p of f.pp) for (const r of p) { x.moveTo(r[0], r[1]); for (let j = 2; j < r.length; j += 2) x.lineTo(r[j], r[j + 1]); x.closePath() }
    x.fill('evenodd');
  }
  if (L.wp.length) {
    x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000'; x.beginPath();
    for (const w of L.wp) for (const p of w) for (const r of p) { x.moveTo(r[0], r[1]); for (let j = 2; j < r.length; j += 2) x.lineTo(r[j], r[j + 1]); x.closePath() }
    x.fill('evenodd'); x.globalCompositeOperation = 'source-over';
  }
  const d = x.getImageData(0, 0, W, H).data, n = L.feats.length;
  for (let i = 0; i < W * H; i++) { ids[i] = dec(d, i * 4, n); sh[i] = 0 }
  healSeams(ids, d, W, H);
}
/* Pixels on a shared border are blended by anti-aliasing and fail the colour check; give them a
   neighbouring region so borders render as dark lines instead of thin "water" seams. */
function healSeams(m, d, W, H) {
  for (let pass = 0; pass < 2; pass++) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (m[i] >= 0 || d[i * 4 + 3] < 128) continue;
    let v = -1, n = 0;
    if (x > 0 && m[i - 1] >= 0) { v = m[i - 1]; n++ } if (x < W - 1 && m[i + 1] >= 0) { v = v < 0 ? m[i + 1] : v; n++ }
    if (y > 0 && m[i - W] >= 0) { v = v < 0 ? m[i - W] : v; n++ } if (y < H - 1 && m[i + W] >= 0) { v = v < 0 ? m[i + W] : v; n++ }
    if (n >= 2) m[i] = v;
  }
}
function gproj(g, lo, la, W, H) {
  const lam = g.lam * RAD, ph = g.phi * RAD, l = lo * RAD, a = la * RAD, cz = Math.sin(ph) * Math.sin(a) + Math.cos(ph) * Math.cos(a) * Math.cos(l - lam);
  return [W / 2 + g.R * Math.cos(a) * Math.sin(l - lam), H / 2 - g.R * (Math.cos(ph) * Math.sin(a) - Math.sin(ph) * Math.cos(a) * Math.cos(l - lam)), cz];
}
function drawMarks(s, L, g, st, t) {
  const c = s.ctx, left = L.req.length - st.solved.size - st.rev.size, few = left > 0 && left <= 5;
  const list = few ? L.marks.concat(L.req.filter(f => !f.small && f.c && !st.solved.has(f.id) && !st.rev.has(f.id))) : L.marks;
  for (const f of list) {
    const [x, y, z] = markXY(f, s); if (z < .1) continue;
    const X = Math.round(x), Y = Math.round(y), done = st.solved.has(f.id) || st.rev.has(f.id), sel = st.sel === f.i;
    if (done) { const col = st.solved.has(f.id) ? th.sol[f.i % 6] : th.rev; c.fillStyle = `rgb(${col})`; c.fillRect(X - 1, Y - 1, 2, 2); continue }
    const r = sel ? 3 : 2 + ((t / 400 | 0) % 2);
    c.fillStyle = sel ? `rgb(${th.sel2})` : 'rgba(255,240,200,.95)';
    c.fillRect(X - r, Y - r, 2 * r + 1, 1); c.fillRect(X - r, Y + r, 2 * r + 1, 1); c.fillRect(X - r, Y - r, 1, 2 * r + 1); c.fillRect(X + r, Y - r, 1, 2 * r + 1);
  }
}
function beacon(s, g, ll, t) {
  const [x0, y0, z] = gproj(g, ll[0], ll[1], s.W, s.H); if (z < .15) return;
  const x = Math.round(x0), y = Math.round(y0), r = 2 + ((t / 160 | 0) % 4), c = s.ctx;
  c.fillStyle = '#ffc457'; c.fillRect(x - 1, y - 1, 2, 2); c.fillStyle = 'rgba(255,107,90,.9)';
  c.fillRect(x - r, y - r, 2 * r, 1); c.fillRect(x - r, y + r, 2 * r, 1); c.fillRect(x - r, y - r, 1, 2 * r); c.fillRect(x + r, y - r, 1, 2 * r + 1);
}

/* ---------- labels (solved places and neighbours, drawn crisp over the pixels) ---------- */
function drawLabels() {
  const cv = $('#lbl'), s = $('#pc')._s; if (!s || !P) return;
  const dpr = Math.min(3, window.devicePixelRatio || 1), r = cv.getBoundingClientRect();
  if (cv.width !== Math.round(r.width * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr) }
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, r.width, r.height);
  const L = P.L, sx = r.width / s.W, sy = r.height / s.H, boxes = [];
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  const flash = P.flash && P.flash.until > performance.now() ? P.flash.id : null;
  const put = (txt, x, y, room, ctx, force) => {
    c.font = (ctx ? '400 8px ' : '700 8px ') + 'Silkscreen, monospace';
    const w = c.measureText(txt).width; if ((!force && w > room * 1.3) || x < 0 || y < 0 || x > r.width || y > r.height) return;
    const bb = [x - w / 2 - 2, y - 7, x + w / 2 + 2, y + 7]; if (boxes.some(o => !(bb[2] < o[0] || bb[0] > o[2] || bb[3] < o[1] || bb[1] > o[3]))) return;
    boxes.push(bb); c.lineWidth = 3; c.strokeStyle = th.lab; c.strokeText(txt, x, y); c.fillStyle = ctx ? 'rgba(255,255,255,.55)' : '#fff'; c.fillText(txt, x, y);
  };
  if (L.kind === 'globe') {
    const g = P.view; if (g.zoom < 1.6 && !flash) return;
    for (const f of L.feats) {
      const done = f.req && (P.solved.has(f.id) || P.rev.has(f.id));
      if (!f.c || (f.req && !done) || (!f.req && L.key === 'world')) continue;
      const [x, y, z] = gproj(g, f.c[0], f.c[1], s.W, s.H); if (z < .3) continue;
      put(f.name, x * sx, y * sy, Math.max(f.small ? 30 : 0, f.wdeg * RAD * g.R * Math.cos(f.c[1] * RAD) * sx * z), !f.req, f.id === flash);
    }
    return;
  }
  const v = P.view, k = v.s * v.z;
  const order = flash ? [L.feats.find(f => f.id === flash), ...L.feats] : L.feats;
  for (const f of order) {
    const done = f.req && (P.solved.has(f.id) || P.rev.has(f.id)); if ((f.req && !done) || f.id === 'ctx-small') continue;
    const x = (W2(s) + (f.pc[0] - v.cx) * k) * sx, y = (H2(s) + (f.pc[1] - v.cy) * k) * sy, room = (f.bb[2] - f.bb[0]) * k * sx;
    put(f.req ? f.name : f.name.replace(/ County.*$/, ''), x, y, room, !f.req, f.id === flash);
  }
}
const W2 = s => s.W / 2, H2 = s => s.H / 2;

function drawMini() {
  const cv = $('#mini'), L = P && P.L; if (!L || L.kind === 'globe') { cv.classList.add('hide'); return }
  const v = P.view; if (v.z < 1.4) { cv.classList.add('hide'); return }
  cv.classList.remove('hide');
  const ar = (L.b[2] - L.b[0]) / (L.b[3] - L.b[1]), W = 96, H = Math.round(Math.max(48, Math.min(140, 96 / ar)));
  if (cv.width !== W * 2 || cv.height !== H * 2) { cv.width = W * 2; cv.height = H * 2; cv.style.height = H + 'px'; P.miniBase = null }
  const c = cv.getContext('2d');
  if (!P.miniBase || P.miniDirty) {
    const k = Math.min(cv.width / (L.b[2] - L.b[0]), cv.height / (L.b[3] - L.b[1])), ox = (cv.width - (L.b[2] - L.b[0]) * k) / 2, oy = (cv.height - (L.b[3] - L.b[1]) * k) / 2;
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = `rgb(${th.oc[1]})`; c.fillRect(0, 0, cv.width, cv.height);
    c.setTransform(k, 0, 0, k, ox - L.b[0] * k, oy - L.b[1] * k);
    for (const f of L.feats) { c.fillStyle = `rgb(${f.req ? (P.solved.has(f.id) ? th.sol[f.i % 6] : P.rev.has(f.id) ? th.rev : th.land) : th.ctx})`; c.beginPath(); for (const p of f.pp) for (const r of p) { c.moveTo(r[0], r[1]); for (let j = 2; j < r.length; j += 2) c.lineTo(r[j], r[j + 1]); c.closePath() } c.fill('evenodd') }
    P.miniBase = c.getImageData(0, 0, cv.width, cv.height); P.miniK = [k, ox, oy]; P.miniDirty = false;
  }
  c.setTransform(1, 0, 0, 1, 0, 0); c.putImageData(P.miniBase, 0, 0);
  const s = $('#pc')._s, [k, ox, oy] = P.miniK, kk = v.s * v.z, hw = s.W / 2 / kk, hh = s.H / 2 / kk;
  c.strokeStyle = '#fff'; c.lineWidth = 2; c.strokeRect(ox + (v.cx - hw - L.b[0]) * k, oy + (v.cy - hh - L.b[1]) * k, 2 * hw * k, 2 * hh * k);
}

/* ---------- gestures ---------- */
function gestures(cv, h) {
  const pts = new Map(); let moved = 0, pd = 0;
  const dist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y) }, mid = () => { const [a, b] = [...pts.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
  cv.addEventListener('pointerdown', e => { try { cv.setPointerCapture(e.pointerId) } catch (x) {} pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 1) moved = 0; if (pts.size === 2) pd = dist(); active = true; h.down && h.down() });
  cv.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (pts.size === 1) { moved += Math.abs(dx) + Math.abs(dy); if (moved > 6) h.drag(dx, dy) } else if (pts.size === 2) { const d = dist(); if (pd) h.zoom(d / pd, mid()); pd = d; moved = 99 }
  });
  const up = e => { if (!pts.has(e.pointerId)) return; const one = pts.size === 1; pts.delete(e.pointerId); if (one && moved < 10 && e.type === 'pointerup') h.tap(e.clientX, e.clientY); if (pts.size < 2) pd = 0; if (!pts.size) { active = false; h.up && h.up() } };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); h.zoom(Math.exp(-e.deltaY * .002), { x: e.clientX, y: e.clientY }) }, { passive: false });
}
const toGame = (cv, cx, cy) => { const r = cv.getBoundingClientRect(), s = cv._s; return [(cx - r.left) / r.width * s.W, (cy - r.top) / r.height * s.H] };

/* ---------- state ---------- */
let cur = 'home', P = null, busy = false, active = false, paused = false;
const tweens = [];
const H = { lam: -40, phi: 18, zoom: 1, R: 0, v: .12, hold: false }, H_ = H;
const progOf = k => save.prog[k] || (save.prog[k] = { s: [], r: [], t: 0 });
let hst = null;
const homeSt = () => { const p = progOf('world'); return { sel: -1, solved: new Set(p.s), rev: new Set(p.r) } };
const tween = (o, to, ms) => new Promise(r => { const fr = {}; for (const k in to) fr[k] = o[k]; tweens.push({ o, fr, to, ms, t0: performance.now(), r }) });
const ease = x => x < .5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2;

function statusOf(k) {
  const L = LV[k], pr = save.prog[k], b = save.best[k], n = pr ? pr.s.length + pr.r.length : 0;
  if (!available(k)) return '<span class="st">Coming soon</span>';
  if (!unlocked(k)) return `<span class="st">Finish ${L.parent === 'world' ? 'The World' : LV[L.parent].name}</span>`;
  const tot = L.req ? L.req.length : 0;
  return `<span class="st">${b ? '<b>Best ' + fmt(b.t) + '</b>' : ''}${n && !(b && n >= tot && tot) ? n + (tot ? ' of ' + tot : '') + ' named' : b ? 'Complete' : 'Ready'}</span>`;
}
function renderHome() {
  $('#tree').innerHTML = ORDER.map(k => {
    const L = LV[k], ok = unlocked(k) && available(k);
    return `<li data-l="${L.lvl}" style="--i:${L.lvl}"><button data-k="${k}" ${ok ? '' : 'disabled'}><span class="nm">${L.name}<small>${L.sub}</small></span>${statusOf(k)}</button></li>`;
  }).join('');
  const c = save.cur && LV[save.cur] && unlocked(save.cur) && available(save.cur) ? save.cur : null, pr = c && save.prog[c];
  const cb = $('#cont'); cb.classList.toggle('hide', !(c && pr && (pr.s.length + pr.r.length) > 0 && !pr.done));
  if (c) cb.textContent = `Continue · ${LV[c].name}`;
  const t = nextUp(); $('#go').textContent = t === 'world' && !(save.prog.world && save.prog.world.s.length) ? 'Start playing' : 'Play · ' + LV[t].name;
  $('#go').classList.toggle('hide', !cb.classList.contains('hide') && t === c);
}
const nextUp = () => { for (const k of ORDER) if (available(k) && unlocked(k) && !save.best[k]) return k; return 'world' };

async function enter(to, opts = {}) {
  if (busy) return; busy = true;
  const L = LV[to];
  const g = cur === 'home' ? H : P && P.L.kind === 'globe' ? P.view : null;
  if (g && !opts.instant && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    g.hold = true; let lt = L.center[0]; while (lt - g.lam > 180) lt -= 360; while (lt - g.lam < -180) lt += 360;
    await tween(g, { lam: lt, phi: L.center[1], zoom: to === 'world' ? 1.15 : L.lvl === 1 ? (L.zoom || 5) : 9 }, 850);
  }
  if (P) leave();
  const prep = prepare(L).catch(e => e);
  blip(330, .25, 660);
  const ov = $('#wipe'), cv = $('#dc'); ov.classList.remove('hide');
  const sw = surf(cv, 10), cells = [...Array(sw.W * sw.H).keys()].sort(() => Math.random() - .5), c = sw.ctx; c.clearRect(0, 0, sw.W, sw.H);
  const [b1, b2] = [TH[to].css[1], TH[to].css[0]];
  const wipe = (on, ms) => new Promise(done => { const t0 = performance.now(); let n = 0; const st = t => { const k = Math.min(1, (t - t0) / ms), m = Math.floor(k * cells.length); for (; n < m; n++) { const q = cells[n], x = q % sw.W, y = q / sw.W | 0; if (on) { c.fillStyle = (x + y) % 2 ? b1 : b2; c.fillRect(x, y, 1, 1) } else c.clearRect(x, y, 1, 1) } k < 1 ? requestAnimationFrame(st) : done() }; requestAnimationFrame(st) });
  await wipe(true, opts.instant ? 120 : 360);
  const err = await prep; H.hold = false; H.zoom = 1;
  if (err instanceof Error) { theme('world'); show('home'); hst = homeSt(); renderHome(); toast('That map could not be loaded.', true) }
  else start(to);
  await new Promise(r => requestAnimationFrame(r)); await wipe(false, 360); ov.classList.add('hide'); busy = false;
  if (!save.tip && P) overlay('tip', true);
}

function start(k) {
  const L = LV[k]; theme(k);
  let pr = progOf(k);
  if (pr.done || pr.s.length + pr.r.length >= L.req.length) pr = save.prog[k] = { s: [], r: [], t: 0 };
  show('play'); $('#lname').textContent = L.key === 'world' || L.key === 'usc' || L.key === 'mnl' ? L.name : L.name + ' · ' + L.units.replace(/^./, c => c.toUpperCase());
  P = { key: k, L, sel: -1, solved: new Set(pr.s), rev: new Set(pr.r), base: pr.t || 0, t0: performance.now(), done: false, tap: null, parts: [], dirty: true, lblDirty: true, miniDirty: true,
    view: L.kind === 'globe' ? Object.assign({ lam: L.key === 'world' ? H.lam : L.center[0], phi: L.key === 'world' ? H.phi : L.center[1], zoom: L.zoom || 1.15, R: 0 }, pr.v || {}) : Object.assign({ z: 1, cx: (L.b[0] + L.b[2]) / 2, cy: (L.b[1] + L.b[3]) / 2, s: 0 }, pr.v || {}) };
  save.cur = k; persist();
  setSel(-1); hud(); paused = false;
}
const elapsed = () => P ? P.base + (P.done || paused ? 0 : performance.now() - P.t0) : 0;
function snapshot(now) {
  if (!P) return;
  const pr = progOf(P.key); pr.s = [...P.solved]; pr.r = [...P.rev]; if (!P.done) pr.t = elapsed();
  const v = P.view; pr.v = P.L.kind === 'globe' ? { lam: v.lam, phi: v.phi, zoom: v.zoom } : { z: v.z, cx: v.cx, cy: v.cy };
  persist(now);
}
function leave() { if (!P) return; snapshot(true); P = null; $('#lbl').getContext('2d').clearRect(0, 0, 9999, 9999); $('#mini').classList.add('hide') }
function hud() { if (!P) return; const n = P.solved.size + P.rev.size, N = P.L.req.length, left = N - n; $('#lprog').textContent = `${n} of ${N} named` + (left && n ? ` · ${left} to go · find one ›` : '') }
function setSel(i, keep) {
  P.sel = i; const on = i >= 0;
  $('#gb').disabled = $('#peek').disabled = !on; $('#guess').disabled = !on && !keep;
  if (on && keep) { $('#guess').value = ''; if (document.activeElement !== $('#guess')) $('#guess').focus({ preventScroll: true }) }
  const a = $('#ask'); a.classList.toggle('on', on);
  const an = /^[aeiou]/i.test(P.L.unit) ? 'an' : 'a';
  a.textContent = on ? `Which ${P.L.unit} is this?` : `Tap ${an} ${P.L.unit} to name it`;
  if (!on) { $('#guess').value = ''; $('#guess').blur() }
  if (P) P.lblDirty = true;
}
function pause(on) {
  if (!P || P.done) return;
  if (on && !paused) { P.base = elapsed(); paused = true; $('#prestart').classList.remove('armed'); $('#prestart').textContent = 'Start this map over'; snapshot(true); const n = P.solved.size + P.rev.size; $('#pstat').textContent = `${P.L.name} · ${n} of ${P.L.req.length} ${P.L.units} named`; overlay('paused', true); $('#guess').blur() }
  else if (!on && paused) { paused = false; P.t0 = performance.now(); overlay('paused', false) }
}
window.KM = { pause: () => { if (P && !P.done) pause(true); else persist(true) }, resume: () => {} };

/* picking: markers first (tiny countries), then pixels near the tap */
function markXY(f, s) {
  if (P.L.kind === 'globe') return gproj(P.view, f.c[0], f.c[1], s.W, s.H);
  const v = P.view, k = v.s * v.z; return [s.W / 2 + (f.pc[0] - v.cx) * k, s.H / 2 + (f.pc[1] - v.cy) * k, 1];
}
function pick(gx, gy) {
  const s = $('#pc')._s; if (!s) return -1;
  const W = s.W, H2 = s.H, x0 = gx | 0, y0 = gy | 0, under = (x0 >= 0 && y0 >= 0 && x0 < W && y0 < H2) ? s.ids[y0 * W + x0] : -1;
  const uf = under >= 0 ? P.L.feats[under] : null;
  if (uf && uf.req && !uf.small) return under;
  if (P.L.marks && P.L.marks.length) {
    let best = -1, bd = uf && uf.req ? 3 : 6;
    for (const f of P.L.marks) {
      if (P.solved.has(f.id) || P.rev.has(f.id)) continue;
      const [x, y, z] = markXY(f, s); if (z < .1) continue; const d = Math.hypot(x - gx, y - gy); if (d < bd) { bd = d; best = f.i }
    }
    if (best >= 0) return best;
  }
  if (under >= 0) return under;
  let best = -1, bd = 1e9;
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const x = x0 + dx, y = y0 + dy; if (x < 0 || y < 0 || x >= W || y >= H2) continue; const v = s.ids[y * W + x], d = dx * dx + dy * dy; if (v >= 0 && d < bd) { bd = d; best = v } }
  if (best < 0 && P.L.marks) for (const f of P.L.marks) { const [x, y, z] = markXY(f, s); if (z < .1) continue; const d = Math.hypot(x - gx, y - gy); if (d < 6 && d < bd) { bd = d; best = f.i } }
  return best;
}
function check(g, f) {
  const q = norm(g); if (!q) return false; if (f.keys.includes(q)) return true;
  const tol = q.length >= 10 ? 2 : q.length >= 6 ? 1 : 0; if (!tol) return false;
  const mine = Math.min(...f.keys.map(k => lev(k, q))); if (mine > tol) return false;
  for (const o of P.L.req) { if (o === f) continue; for (const k of o.keys) if (k === q || lev(k, q) <= mine) return false }
  return true;
}
/* a helpful message for a wrong answer */
function hint(v, f) {
  const q = norm(v); if (!q) return 'Type a name first';
  const other = P.L.req.find(o => o !== f && o.keys.includes(q));
  if (other) return (P.solved.has(other.id) ? `You already named ${other.name} — this is another one` : `${other.name} is somewhere else on this map`);
  if (P.L.req.filter(o => o.keys.some(k => k.startsWith(q) || k.includes(q))).length > 1 && q.length >= 4) return 'Close — can you be more specific?';
  if (Math.min(...f.keys.map(k => lev(k, q))) <= 3) return 'So close — check the spelling';
  return 'Not quite — try again';
}
/* after a correct answer, keep typing: select the nearest place still unnamed */
function nextNear(f) {
  const rest = P.L.req.filter(o => !P.solved.has(o.id) && !P.rev.has(o.id) && o.c);
  if (!rest.length) { setSel(-1); return }
  const c = f.c || [0, 0], cl = Math.cos(c[1] * RAD);
  let best = rest[0], bd = 1e9; for (const o of rest) { const d = ((o.c[0] - c[0]) * cl) ** 2 + (o.c[1] - c[1]) ** 2; if (d < bd) { bd = d; best = o } }
  setSel(best.i, true); focusOn(best);
}
function findLeft() {
  if (!P || P.done) return;
  const rest = P.L.req.filter(o => !P.solved.has(o.id) && !P.rev.has(o.id) && o.c); if (!rest.length) return;
  P.findIx = ((P.findIx || 0) + 1) % rest.length; const f = rest[P.findIx];
  if (P.L.kind !== 'globe') { const v = P.view; tween(v, { z: Math.max(v.z, 3), cx: f.pc[0], cy: f.pc[1] }, 380).then(() => { if (P) P.dirty = P.lblDirty = true }) } else focusOn(f);
  setSel(f.i, true); blip(440, .05);
}
function burst(c) { if (!P.tap) return; for (let i = 0; i < 30; i++) { const a = Math.random() * 6.28, v = .4 + Math.random() * 1.8; P.parts.push({ x: P.tap[0], y: P.tap[1], vx: Math.cos(a) * v, vy: Math.sin(a) * v - .6, l: 40 + Math.random() * 25, c, z: Math.random() < .4 ? 2 : 1 }) } }
function after() {
  P.lblDirty = P.miniDirty = true; snapshot(); hud();
  if (P.solved.size + P.rev.size >= P.L.req.length && !P.done) win();
}
function win() {
  P.base = elapsed(); P.done = true; const t = P.base, pr = progOf(P.key); pr.t = t; pr.done = true; const peeks = P.rev.size;
  const b = save.best[P.key]; const isBest = !b || t < b.t; if (isBest) save.best[P.key] = { t, peeks };
  const kids = P.L.kids || []; for (const nx of kids) if (!save.unlocked.includes(nx)) save.unlocked.push(nx);
  save.cur = null; persist(true);
  $('#wname').textContent = `${P.L.name} — all ${P.L.req.length} ${P.L.units} named`; $('#wtime').textContent = fmt(t);
  $('#wnote').textContent = (peeks ? `${peeks} reveal${peeks > 1 ? 's' : ''} (+30 s each)` : 'No reveals') + ' · ' + (!b ? 'First clear!' : isBest ? 'New best time!' : 'Best ' + fmt(b.t));
  const note = window.KM_NOTES && KM_NOTES[P.key]; $('#wmsg').textContent = note || ''; $('#wmsg').classList.toggle('hide', !note);
  $('#wkids').innerHTML = kids.map(k => { const K = LV[k], ok = available(k); return `<button class="btn" data-k="${k}" ${ok ? '' : 'disabled'}>${ok ? 'Next: ' + K.name + ' · ' + K.sub.toLowerCase() : K.sub + ' — coming soon'}</button>` }).join('');
  [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, .14), i * 120)); buzz('success');
  for (let i = 0; i < 8; i++) setTimeout(() => { if (!P) return; const s = $('#pc')._s; P.tap = [Math.random() * s.W, Math.random() * s.H * .5]; burst(th.sol[i % 6]) }, i * 160);
  setTimeout(() => overlay('win', true), 650);
}
/* keep the selected place visible above the keyboard */
function focusOn(f) {
  if (!P) return; const v = P.view;
  if (P.L.kind === 'globe') { if (!f.c) return; let lt = f.c[0]; while (lt - v.lam > 180) lt -= 360; while (lt - v.lam < -180) lt += 360; tween(v, { lam: lt, phi: Math.max(-60, Math.min(60, f.c[1])) }, 380).then(() => P && (P.lblDirty = true)); return }
  const s = $('#pc')._s, k = v.s * v.z, x = s.W / 2 + (f.pc[0] - v.cx) * k, y = s.H / 2 + (f.pc[1] - v.cy) * k;
  if (x < s.W * .12 || x > s.W * .88 || y < s.H * .1 || y > s.H * .75) tween(v, { cx: f.pc[0], cy: f.pc[1] - s.H * .12 / k }, 300).then(() => { if (P) P.dirty = P.lblDirty = true });
}

/* ---------- Wikipedia (verified, cached on the phone for offline use) ----------
   Order of trust: 1) maps/wiki.js, bundled and verified at build time (pipeline/wiki_bundle.py);
   2) a summary fetched live, accepted only if it is not a disambiguation page and its coordinates
   fall inside (or right next to) the place that was tapped. Searched titles must prove location. */
const WIKI = 'https://en.wikipedia.org/api/rest_v1/page/summary/';
const WTOL = { world: 1, usa: .5, ny: .05, nyc: .03, nyhd: .01, phi: .08, php: .08, mnl: .02 };
const inRing = (x, y, r) => { let ins = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-15) + xi) ins = !ins } return ins };
function geoDist(polys, x, y) {
  let best = 1e9;
  for (const p of polys) {
    if (inRing(x, y, p[0]) && !p.slice(1).some(h => inRing(x, y, h))) return 0;
    for (const r of p) for (let i = 0; i < r.length - 1; i++) { const [ax, ay] = r[i], [bx, by] = r[i + 1], dx = bx - ax, dy = by - ay, t = dx || dy ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))) : 0; best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy)) }
  }
  return best;
}
const wkey = (L, f) => L.key + ':' + f.id;
async function fetchSummary(title) {
  const r = await fetch(WIKI + encodeURIComponent(title.replace(/ /g, '_')), { headers: { 'Api-User-Agent': 'KrishaMapper/1.0' } });
  if (!r.ok) return null; return r.json();
}
async function wikiGet(f, L) {
  const b = window.KM_WIKI && KM_WIKI[L.key] && KM_WIKI[L.key][f.id]; if (b) return b;
  // Only curated titles are ever used (no searching): a cached entry must match the current title.
  if (!f.wiki) throw new Error('unverified');
  const c = wikiCache[wkey(L, f)]; if (c && c.q === f.wiki) return c;
  const j = await fetchSummary(f.wiki);
  if (!j || j.type === 'disambiguation' || !j.extract) throw new Error('unverified');
  if (j.coordinates && geoDist(f.p, j.coordinates.lon, j.coordinates.lat) > (WTOL[L.key] || .1)) throw new Error('unverified');
  const e = { q: f.wiki, t: j.title, x: j.extract, u: (j.content_urls && j.content_urls.mobile && j.content_urls.mobile.page) || ('https://en.m.wikipedia.org/wiki/' + encodeURIComponent(j.title.replace(/ /g, '_'))), i: j.thumbnail && j.thumbnail.source };
  wikiCache[wkey(L, f)] = e; persistWiki(); return e;
}
async function openWiki(f) {
  const L = P.L;
  $('#wkick').textContent = (P.solved.has(f.id) ? 'Named' : 'Revealed') + ' · ' + L.name;
  $('#wtitle').textContent = f.name; $('#wtext').textContent = 'Loading…'; $('#wimg').classList.add('hide'); $('#wlink').classList.add('hide');
  overlay('wiki', true);
  try {
    const e = await wikiGet(f, L);
    $('#wtext').textContent = e.x || 'No summary available.';
    if (e.u) { $('#wlink').href = e.u; $('#wlink').classList.remove('hide') }
    if (e.i && navigator.onLine) { const im = $('#wimg'); im.onload = () => im.classList.remove('hide'); im.onerror = () => im.classList.add('hide'); im.src = e.i }
  } catch (x) {
    $('#wtext').textContent = navigator.onLine === false
      ? 'You are offline and this summary has not been saved yet. Connect once (Settings → Wikipedia for offline) and it will be here next time.'
      : (String(x.message) === 'unverified' ? 'No Wikipedia article could be confirmed for this exact place, so none is shown.' : 'Could not load the Wikipedia summary right now.');
  }
}
$('#wlink').addEventListener('click', e => { if (HAS_NATIVE) { e.preventDefault(); native('open', $('#wlink').href) } });
$('#wclose').addEventListener('click', () => overlay('wiki', false));
for (const id of ['wiki', 'settings']) $('#' + id).addEventListener('click', e => { if (e.target.id === id) { overlay(id, false); if (id === 'settings') renderHome() } });
let dlRunning = false;
async function downloadWiki(quiet) {
  if (dlRunning) return; dlRunning = true;
  const keys = ORDER.filter(k => unlocked(k) && available(k));
  const jobs = [];
  for (const k of keys) { try { await prepare(LV[k]) } catch (e) { continue } for (const f of LV[k].req) jobs.push([f, LV[k]]) }
  let done = 0, fail = 0;
  const todo = jobs.filter(([f, L]) => f.wiki && !(window.KM_WIKI && KM_WIKI[L.key] && KM_WIKI[L.key][f.id]) && !(wikiCache[wkey(L, f)] && wikiCache[wkey(L, f)].q === f.wiki));
  done = jobs.length - todo.length; wikiStat(done, jobs.length);
  const worker = async () => { while (todo.length) { const [f, L] = todo.shift(); try { await wikiGet(f, L) } catch (e) { fail++ } done++; wikiStat(done, jobs.length) } };
  if (todo.length && navigator.onLine !== false) await Promise.all([worker(), worker(), worker(), worker()]);
  dlRunning = false; persistWiki();
  if (!quiet) toast(fail ? `Saved ${done - fail} summaries (${fail} could not be fetched)` : 'Wikipedia summaries saved for offline');
}
function wikiStat(d, n) { const e = $('#wstat'); if (e) e.textContent = n ? `${Math.min(d, n)} of ${n} places saved` : 'Saved as you play' }

/* ---------- UI wiring ---------- */
$('#sheet').addEventListener('submit', e => {
  e.preventDefault(); if (!P || P.sel < 0) return; const f = P.L.feats[P.sel], g = $('#guess');
  if (check(g.value, f)) { P.solved.add(f.id); burst(th.sol[f.i % 6]); blip(660, .08); setTimeout(() => blip(990, .1), 70); buzz('success'); toast('Yes — ' + f.name); P.flash = { id: f.id, until: performance.now() + 2600 }; after(); if (!P.done) nextNear(f); else setSel(-1) }
  else { g.classList.remove('shake'); void g.offsetWidth; g.classList.add('shake'); blip(180, .18, 120); buzz('error'); toast(hint(g.value, f), true); g.select() }
});
$('#peek').addEventListener('click', () => { if (!P || P.sel < 0) return; const f = P.L.feats[P.sel]; P.rev.add(f.id); P.base += 30000; toast(`It's ${f.name} (+30 s)`); P.flash = { id: f.id, until: performance.now() + 2600 }; after(); if (!P.done) nextNear(f); else setSel(-1) });
$('#back').addEventListener('click', () => { leave(); theme('world'); show('home'); hst = homeSt(); renderHome() });
$('#pause').addEventListener('click', () => pause(true));
$('#lprog').addEventListener('click', findLeft);
$('#presume').addEventListener('click', () => pause(false));
$('#prestart').addEventListener('click', e => { const b = e.currentTarget; if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Tap again to erase this map'; return } b.classList.remove('armed'); b.textContent = 'Start this map over'; const k = P.key; overlay('paused', false); paused = false; save.prog[k] = { s: [], r: [], t: 0 }; P = null; start(k) });
$('#phome').addEventListener('click', () => { overlay('paused', false); paused = false; leave(); theme('world'); show('home'); hst = homeSt(); renderHome() });
$('#whome').addEventListener('click', () => { overlay('win', false); leave(); theme('world'); show('home'); hst = homeSt(); renderHome() });
$('#wkids').addEventListener('click', e => { const b = e.target.closest('button[data-k]'); if (!b || b.disabled) return; overlay('win', false); enter(b.dataset.k) });
const zoomBy = f => { if (!P) return; const v = P.view; if (P.L.kind === 'globe') { v.zoom = Math.min(P.L.key === 'world' ? 14 : 30, Math.max(1, v.zoom * f)); P.lblDirty = true } else { v.z = Math.min(24, Math.max(1, v.z * f)); P.dirty = P.lblDirty = true } };
$('#zin').addEventListener('click', () => zoomBy(1.7)); $('#zout').addEventListener('click', () => zoomBy(1 / 1.7));
$('#zfit').addEventListener('click', () => { if (!P) return; const v = P.view, L = P.L; if (L.kind === 'globe') tween(v, { zoom: L.zoom || 1.15, ...(L.key === 'world' ? {} : { lam: L.center[0], phi: L.center[1] }) }, 300).then(() => P && (P.lblDirty = true)); else tween(v, { z: 1, cx: (L.b[0] + L.b[2]) / 2, cy: (L.b[1] + L.b[3]) / 2 }, 300).then(() => { if (P) P.dirty = P.lblDirty = true }) });
$('#tree').addEventListener('click', e => { const b = e.target.closest('button[data-k]'); if (b && !b.disabled) enter(b.dataset.k) });
$('#go').addEventListener('click', () => enter(nextUp()));
$('#cont').addEventListener('click', () => save.cur && enter(save.cur));
$('#tipok').addEventListener('click', () => { save.tip = true; persist(); overlay('tip', false) });

/* settings + hidden developer mode (tap the version 7 times) */
$('#gear').addEventListener('click', () => {
  $('#ssound').checked = save.sound; $('#shaptic').checked = save.haptic; $('#sdev').checked = save.dev;
  $('#hapticrow').classList.toggle('hide', !HAS_NATIVE); $('#devbox').classList.toggle('hide', !save.dev && !devShown);
  $('#ver').textContent = 'Krisha Mapper ' + VERSION;
  const n = ORDER.filter(k => unlocked(k) && available(k)).reduce((a, k) => a + (LV[k].req ? LV[k].req.length : 0), 0);
  const bundled = window.KM_WIKI ? Object.values(KM_WIKI).reduce((a, o) => a + Object.keys(o).length, 0) : 0;
  const have = bundled + Object.keys(wikiCache).length; wikiStat(have, Math.max(have, n));
  $('#sreset').classList.remove('armed'); $('#sreset').textContent = 'Erase';
  overlay('settings', true);
});
$('#sclose').addEventListener('click', () => { overlay('settings', false); renderHome() });
$('#ssound').addEventListener('change', e => { save.sound = e.target.checked; persist() });
$('#shaptic').addEventListener('change', e => { save.haptic = e.target.checked; persist(); buzz('tap') });
$('#sdev').addEventListener('change', e => { save.dev = e.target.checked; persist(true); renderHome(); toast(save.dev ? 'Every game unlocked' : 'Developer unlock off') });
$('#wdl').addEventListener('click', () => { if (navigator.onLine === false) { toast('Connect to the internet to download', true); return } toast('Downloading summaries…'); downloadWiki(false) });
let devTaps = 0, devShown = false, devT = 0;
$('#ver').addEventListener('click', () => { clearTimeout(devT); devT = setTimeout(() => devTaps = 0, 1500); if (++devTaps >= 7) { devShown = true; $('#devbox').classList.remove('hide'); toast('Developer options shown'); devTaps = 0 } });
$('#sreset').addEventListener('click', e => {
  const b = e.currentTarget; if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Tap again'; return }
  Object.assign(save, { unlocked: ['world'], best: {}, prog: {}, cur: null }); persist(true); b.classList.remove('armed'); b.textContent = 'Erase'; hst = homeSt(); renderHome(); toast('Progress erased');
});

gestures($('#hc'), {
  down() { H.hold = true; H.v = 0 }, up() { H.hold = false },
  drag(dx, dy) { const s = $('#hc')._s; if (!s || !H.R) return; H.lam -= dx / s.px / H.R / RAD; H.phi = Math.max(-80, Math.min(80, H.phi + dy / s.px / H.R / RAD)); H.v = dx / s.px / H.R / RAD * .5 },
  zoom() {},
  tap(x, y) {
    const L = LV.world; if (!L.ready || busy) return; const [gx, gy] = toGame($('#hc'), x, y), s = $('#hc')._s; let id = -1;
    for (let r = 0; r <= 2 && id < 0; r++) for (let a = -r; a <= r && id < 0; a++) for (let b = -r; b <= r; b++) { const yy = (gy | 0) + b, xx = (gx | 0) + a; if (yy < 0 || xx < 0 || yy >= s.H || xx >= s.W) continue; const v = s.ids[yy * s.W + xx]; if (v >= 0) { id = v; break } }
    if (id < 0) return; const k = LV.world.kids.find(k => LV[k].gid === L.feats[id].id);
    if (k && unlocked(k)) enter(k); else if (k) toast('Finish The World to unlock ' + LV[k].name);
  }
});
gestures($('#pc'), {
  down() {},
  drag(dx, dy) {
    if (!P) return; const s = $('#pc')._s, v = P.view;
    if (P.L.kind === 'globe') { v.lam -= dx / s.px / v.R / RAD; v.phi = Math.max(-85, Math.min(85, v.phi + dy / s.px / v.R / RAD)) }
    else { const k = v.s * v.z; v.cx -= dx / s.px / k; v.cy -= dy / s.px / k; P.dirty = true }
    P.lblDirty = true;
  },
  zoom(f, m) {
    if (!P) return; const v = P.view; P.lblDirty = true;
    if (P.L.kind === 'globe') { v.zoom = Math.min(P.L.key === 'world' ? 14 : 30, Math.max(1, v.zoom * f)); return }
    const s = $('#pc')._s, [gx, gy] = toGame($('#pc'), m.x, m.y), k = v.s * v.z, ux = v.cx + (gx - s.W / 2) / k, uy = v.cy + (gy - s.H / 2) / k;
    v.z = Math.min(24, Math.max(1, v.z * f)); const k2 = v.s * v.z; v.cx = ux - (gx - s.W / 2) / k2; v.cy = uy - (gy - s.H / 2) / k2; P.dirty = true;
  },
  tap(x, y) {
    if (!P || !P.L.ready || paused) return; const [gx, gy] = toGame($('#pc'), x, y), id = pick(gx, gy); P.tap = [gx, gy];
    if (id < 0) { if (!$('#guess').value) setSel(-1); return }
    const f = P.L.feats[id];
    if (!f.req) { toast(f.name + ' — not part of this map'); return }
    if (P.solved.has(f.id) || P.rev.has(f.id)) {
      const now = performance.now();
      if (P.lastTap && P.lastTap.id === f.id && now - P.lastTap.t < 2500) { P.lastTap = null; openWiki(f) }
      else { P.lastTap = { id: f.id, t: now }; toast(f.name + (f.wiki ? ' · tap again to read more' : '')); P.flash = { id: f.id, until: now + 2000 }; P.lblDirty = true }
      return;
    }
    if (P.done) return;
    setSel(id); blip(440, .05); buzz('tap'); $('#guess').value = ''; $('#guess').focus({ preventScroll: true }); focusOn(f);
  }
});

/* keyboard: shrink the layout to the visible area so the map stays above the keyboard */
const vv = window.visualViewport;
let kbOpen = false;
const fitVV = () => { const h = vv ? vv.height : innerHeight; kbOpen = h < innerHeight * .8 && document.activeElement && document.activeElement.id === 'guess'; document.documentElement.classList.toggle('kb', kbOpen); document.documentElement.style.setProperty('--vh', h + 'px'); window.scrollTo(0, 0); if (P) { P.dirty = P.lblDirty = true } };
if (vv) { vv.addEventListener('resize', fitVV); vv.addEventListener('scroll', () => window.scrollTo(0, 0)) }
window.addEventListener('resize', fitVV); fitVV();

/* pause and save when the app is backgrounded or closed */
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (P && !P.done) pause(true); else persist(true); persistWiki() } });
window.addEventListener('pagehide', () => { snapshot(true); store.set('wiki', wikiCache) });
setInterval(() => { if (P && !paused && !P.done) snapshot() }, 5000);

/* ---------- main loop ---------- */
let lastT = 0, lastPaint = 0, lastLbl = 0;
function frame(t) {
  requestAnimationFrame(frame);
  for (let i = tweens.length - 1; i >= 0; i--) { const w = tweens[i], k = Math.min(1, (t - w.t0) / w.ms), e = ease(k); for (const q in w.to) w.o[q] = w.fr[q] + (w.to[q] - w.fr[q]) * e; if (k >= 1) { tweens.splice(i, 1); w.r() } }
  const moving = active || tweens.length;
  if (!moving && t - lastT < 33) return; lastT = t;
  if (document.hidden) return;
  if (cur === 'home') {
    th = TH.world; artKey = 'home'; const cv = $('#hc'), s = surf(cv, 3), L = LV.world; if (!L.ready) return;
    if (!H.hold) { H.v += (.12 - H.v) * .02; H.lam -= H.v * (moving ? .5 : 1) }
    H.R = Math.min(s.W, s.H) * .44 * H.zoom; H.clouds = true; globeIds(s, L, H, t); paint(s, hst, L, t, true);
    for (const k of LV.world.kids) if (unlocked(k)) beacon(s, H, LV[k].center, t);
  } else if (cur === 'play' && P && P.L.ready) {
    const cv = $('#pc'), L = P.L, s = surf(cv, L.kind === 'globe' ? 3 : 2), v = P.view;
    if (L.kind === 'globe') { v.R = Math.min(s.W, s.fullH) * .44 * v.zoom; globeIds(s, L, v, t) }
    else {
      const fit = Math.min(s.W / (L.b[2] - L.b[0]), s.fullH / (L.b[3] - L.b[1]));
      if (v.s !== fit || s.fresh) { v.s = fit; P.dirty = P.lblDirty = true; s.fresh = false }
      const k = v.s * v.z, hw = s.W / 2 / k, hh = s.H / 2 / k;
      v.cx = Math.max(L.b[0] + Math.min(hw, (L.b[2] - L.b[0]) / 2) - hw * .5, Math.min(L.b[2] - Math.min(hw, (L.b[2] - L.b[0]) / 2) + hw * .5, v.cx));
      v.cy = Math.max(L.b[1] + Math.min(hh, (L.b[3] - L.b[1]) / 2) - hh * .5, Math.min(L.b[3] - Math.min(hh, (L.b[3] - L.b[1]) / 2) + hh * .5, v.cy));
      const need = P.dirty || P.sel >= 0 || P.parts.length || t - lastPaint > 110 || moving; if (!need) return;
      if (P.dirty) { flatIds(s, L, v); P.dirty = false }
    }
    lastPaint = t; paint(s, P, L, t, L.kind === 'globe');
    if (L.marks && L.marks.length || (P.L.req.length - P.solved.size - P.rev.size) <= 5) drawMarks(s, L, v, P, t);
    const c = s.ctx;
    for (let i = P.parts.length - 1; i >= 0; i--) { const p = P.parts[i]; p.x += p.vx; p.y += p.vy; p.vy += .05; if (--p.l < 0) { P.parts.splice(i, 1); continue } c.fillStyle = `rgb(${p.c})`; c.fillRect(p.x | 0, p.y | 0, p.z || 1, p.z || 1) }
    if (P.lblDirty && (t - lastLbl > (moving ? 120 : 0))) { drawLabels(); drawMini(); P.lblDirty = false; lastLbl = t }
    else if (L.kind === 'globe' && moving) P.lblDirty = true;
  }
}

/* ---------- boot ---------- */
theme('world'); renderHome(); requestAnimationFrame(frame);
if (!save.hello && window.KM_NOTES && KM_NOTES.hello) { $('#hellomsg').textContent = KM_NOTES.hello; overlay('hello', true) }
$('#hellook').addEventListener('click', () => { save.hello = true; persist(); overlay('hello', false) });
loadScript('maps/wiki.js').catch(() => {});
prepare(LV.world).then(() => { $('#hmsg').textContent = ''; hst = homeSt(); renderHome() }).catch(() => { $('#hmsg').textContent = 'Could not load the map data.' });
for (const k of ORDER) if (LV[k].optional) loadScript('maps/' + k + '.js').then(() => renderHome()).catch(() => {});
Promise.all(['usa', 'ny', 'nyc', 'phi', 'php', 'mnl'].map(k => prepare(LV[k]).catch(() => {}))).then(renderHome);
setTimeout(() => { if (navigator.onLine !== false) downloadWiki(true) }, 6000);
window.addEventListener('online', () => downloadWiki(true));
})();
