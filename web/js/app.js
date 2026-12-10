/* Krisha Mapper - game engine.
   Map data: web/maps/<level>.js (built and verified by pipeline/). Everything runs offline. */
'use strict';
(() => {
/* ===== KM_TEST hook: only with ?test in the URL (tools/vt, docs/TESTING.md); changes nothing otherwise. =====
   From the first frame: a virtual clock (?t=ms freezes it) and a seeded Math.random (?seed=n). Then it loads
   web/js/test.js, which builds window.KM_TEST from the internals listed in __KM_IN (read at call time, so the
   names below may be declared further down). Self-contained on purpose: keep it as one block when merging. */
if (/[?&]test\b/.test(location.search)) {
  const q = new URLSearchParams(location.search);
  if (!window.__clk) {   /* tools/vt/inject.js installs the same clock when the harness drives an older commit */
    const rn = performance.now.bind(performance), d0 = Date.now() - rn(), raf = window.requestAnimationFrame.bind(window);
    const c = window.__clk = { mode: 'real', off: 0, vt: 0, real: rn, now() { return this.mode === 'real' ? rn() + this.off : this.vt },
      freeze(at) { this.vt = at !== undefined ? at : this.now(); this.mode = 'virtual' }, step(ms) { if (this.mode !== 'virtual') this.freeze(); this.vt += ms },
      unfreeze() { if (this.mode === 'virtual') { this.off = this.vt - rn(); this.mode = 'real' } } };
    performance.now = () => c.now(); Date.now = () => Math.round(d0 + c.now()); window.requestAnimationFrame = cb => raf(() => cb(c.now()));
  }
  if (q.has('t')) window.__clk.freeze(+q.get('t') || 0);
  if (q.has('seed') || !window.__seed) { let sd = +q.get('seed') || 12345; Math.random = () => (sd = sd * 16807 % 2147483647) / 2147483647; window.__seed = v => { sd = v || 12345 } }
  /* &lazy: build a game's map only when it is shown, not every game in the background after start (faster test pages) */
  if (q.has('lazy')) { const p0 = prepare; prepare = (L, bg) => bg && L.key !== 'world' && !(save.cur && L.key === save.cur) ? Promise.resolve() : p0(L, bg) }
  window.__KM_IN = () => ({ P, mode, busy, paused, th, LC, tweens, LV, TH, save, CAROUSEL, games, play, learn, toBrowse, preview, setSel, frameOn, focusOn, openWiki, openPlaces,
    overlay, pause, after, check, hint, pick, markXY, tinyNow, lay, homeView, persist, wake, spoils, factRows, loadFacts, lblFont, renderCard, progOf, hud, toGame, snapshot });
  const ts = document.createElement('script'); ts.src = 'js/test.js'; document.head.appendChild(ts);
}
/* ===== end of KM_TEST hook ===== */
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
    try { localStorage.setItem('km:' + k, s); return true }
    catch (e) {
      if (k === 'wiki' && v && typeof v === 'object') {   /* the saved game always wins: drop half of the fact cards and retry */
        const ks = Object.keys(v); for (const x of ks.slice(0, Math.ceil(ks.length / 2))) delete v[x];
        try { localStorage.setItem('km:wiki', JSON.stringify(v)); return true } catch (e2) {}
      }
      if (HAS_NATIVE) return true;
      if (k === 'save' && !store.warned) { store.warned = true; setTimeout(() => { try { toast("Progress can't be saved in this browser (private mode or storage full)", true) } catch (x) {} }, 1500) }
      return false;
    }
  }
};
/* saved data is checked before use: a damaged save or backup must never stop the game from starting */
const GAME_KEYS = ['world', 'flg', 'usa', 'usc', 'ny', 'nyc', 'nysub', 'nyhd', 'phi', 'php', 'mnl', 'bag'];
const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o), isGame = k => GAME_KEYS.includes(k);
function sanitize(sv) {
  sv = isObj(sv) ? sv : {}; const out = { prog: {}, best: {} };
  if (isObj(sv.prog)) for (const k of Object.keys(sv.prog)) if (isGame(k) && isObj(sv.prog[k])) {
    const p = sv.prog[k], ids = a => Array.isArray(a) ? [...new Set(a.filter(x => typeof x === 'string'))] : [];
    out.prog[k] = { s: ids(p.s), r: ids(p.r), t: Number.isFinite(p.t) && p.t >= 0 ? p.t : 0, done: !!p.done };
    if (isObj(p.v) && Object.values(p.v).every(Number.isFinite)) out.prog[k].v = p.v;
    /* >>> UK split (2026-12-04): the world game's single United Kingdom ('GB') became England, Scotland, Wales and
       Northern Ireland. A save that named the UK has all four named; one revealed by "Show me" has all four revealed. */
    if (k === 'world') for (const a of ['s', 'r']) { const L = out.prog[k][a], i = L.indexOf('GB');
      if (i >= 0) { L.splice(i, 1); for (const id of ['GB-ENG', 'GB-SCT', 'GB-WLS', 'GB-NIR']) if (!out.prog[k].s.includes(id) && !out.prog[k].r.includes(id)) L.push(id) } }
    /* <<< UK split */
  }
  if (isObj(sv.best)) for (const k of Object.keys(sv.best)) if (isGame(k) && isObj(sv.best[k]) && Number.isFinite(sv.best[k].t) && sv.best[k].t >= 0) out.best[k] = { t: sv.best[k].t, peeks: Math.max(0, +sv.best[k].peeks || 0) };
  out.cur = typeof sv.cur === 'string' && isGame(sv.cur) ? sv.cur : null;
  /* World Flags: the kind of question last chosen. 'pick' (until 2026-12-05: choose a country, then its flag from four) is
     now Find the flag (a flag is shown, tap its country on the globe). The old view choice (flagView: the UN or the globe)
     is dropped: play is always on the globe, and the UN shows the flags collected. Progress (prog.flg) is one list of
     countries named, whichever way, so it carries over as it is */
  if (sv.flagQ === 'find' || sv.flagQ === 'pick') out.flagQ = 'find'; else if (sv.flagQ === 'look') out.flagQ = 'look';
  if (Array.isArray(sv.unlocked)) out.unlocked = sv.unlocked.filter(isGame);
  for (const k of ['sound', 'haptic', 'spell', 'timer', 'auto', 'tip', 'tipFlag', 'hello', 'dev', 'wlock']) if (k in sv) out[k] = !!sv[k];
  /* { region: theme id } (js/themes.js). themes.js loads before this file (index.html); if it ever doesn't, the raw choice is kept
     rather than dropped, and KM_THEMES.current() still ignores anything unknown when it is used */
  if (isObj(sv.theme)) out.theme = window.KM_THEMES ? KM_THEMES.clean(sv.theme) : Object.fromEntries(Object.entries(sv.theme).filter(([, v]) => typeof v === 'string'));
  if (isObj(sv.spot)) out.spot = Object.fromEntries(Object.entries(sv.spot).filter(([k, v]) => (window.KM_SPOTS || []).some(q => q.id === k) && typeof v === 'string' && v.length <= 16));   /* [framework] a map spot's own choice */
  if (isObj(sv.sfx)) out.sfx = Object.fromEntries(['keys', 'tap', 'right', 'wrong', 'win', 'move'].filter(k => k in sv.sfx).map(k => [k, !!sv.sfx[k]]));
  return out;
}
/* belt and braces at start-up: if checking ever throws, retry without the optional parts, so the game still opens */
function loadSafe(sv) { try { return sanitize(sv) } catch (e) { try { return sanitize(isObj(sv) ? Object.assign({}, sv, { theme: null, sfx: null }) : {}) } catch (e2) { return {} } } }
const save = Object.assign({ unlocked: ['world'], best: {}, prog: {}, cur: null, dev: false, sound: true, haptic: true, spell: true, tip: false, timer: true, wlock: false }, loadSafe(store.get('save', {})));
let saveTimer = 0;
const persist = now => { clearTimeout(saveTimer); if (now) store.set('save', save); else saveTimer = setTimeout(() => store.set('save', save), 400) };
const wikiCache = store.get('wiki', {});
let wikiTimer = 0;
const persistWiki = () => { clearTimeout(wikiTimer); wikiTimer = setTimeout(() => { wikiTimer = 0; store.set('wiki', wikiCache) }, 2500) };

/* ---------- levels ---------- */
const LV = {
  world: { name: 'The World', sub: 'Every country', lvl: 0, kind: 'globe', unit: 'country', units: 'countries', kids: ['usa', 'phi'], center: [10, 20], zoom: 1.15, idres: 2048, geo: 'world', like: 'world' },
  /* the world's flags: the same globe and countries as the world game (src: its data), asked by flag instead of by tap (docs/flags.md) */
  flg: { name: 'World Flags', sub: 'Every flag', lvl: 0, parent: 'world', kind: 'globe', unit: 'country', units: 'flags', center: [10, 20], zoom: 1.15, idres: 2048, geo: 'world', like: 'world', src: 'world', flag: true },
  usa: { name: 'United States', sub: 'All 50 states', lvl: 1, parent: 'world', kids: ['usc', 'ny'], unit: 'state', units: 'states', center: [-98, 39], gid: 'US', kind: 'globe', zoom: 2.7, ctxFrom: 'world', idres: 4096, geo: 'us' },
  usc: { name: 'State capitals', sub: 'All 50 capitals', lvl: 2, parent: 'usa', unit: 'capital', units: 'capitals', center: [-98, 39], kind: 'globe', zoom: 2.7, ctxFrom: 'world', idres: 4096, optional: true, geo: 'us' },
  ny: { name: 'New York', sub: 'All 62 counties', lvl: 2, parent: 'usa', kids: ['nyc', 'nyhd'], unit: 'county', units: 'counties', center: [-75.5, 42.9] },
  nyc: { name: 'New York City', sub: 'Neighborhoods', lvl: 3, parent: 'ny', unit: 'neighborhood', units: 'neighborhoods', center: [-73.95, 40.7] },
  nysub: { name: 'New York City', sub: 'Subway stations', lvl: 3, parent: 'ny', unit: 'station', units: 'stations', center: [-73.95, 40.72], optional: true, findZ: 8 },
  nyhd: { name: 'New York City', sub: 'Historic districts', lvl: 3, parent: 'ny', unit: 'historic district', units: 'historic districts', center: [-73.97, 40.72], optional: true },
  phi: { name: 'Philippines', sub: 'The major islands', lvl: 1, parent: 'world', kids: ['php'], unit: 'island', units: 'islands', center: [122, 12], gid: 'PH', geo: 'ph' },
  php: { name: 'Philippines', sub: 'Every province', lvl: 2, parent: 'phi', kids: ['mnl', 'bag'], unit: 'province', units: 'provinces', center: [122, 12], geo: 'ph' },
  mnl: { name: 'Metro Manila', sub: 'Cities and towns', lvl: 3, parent: 'php', unit: 'city or town', units: 'cities and towns', center: [121.03, 14.6] },
  bag: { name: 'Baguio', sub: 'Every barangay', lvl: 3, parent: 'php', unit: 'barangay', units: 'barangays', center: [120.59, 16.4] }
};
const ORDER = ['world', 'flg', 'usa', 'usc', 'ny', 'nyc', 'nysub', 'nyhd', 'phi', 'php', 'mnl', 'bag'];
for (const k of ORDER) LV[k].key = k;
const available = k => !LV[k].optional || !!(window.KM_DATA && KM_DATA[k]);

/* ---------- art themes, one per level ---------- */
/* Colour rules: unnamed = plain land, named = the level's palette, selected = blinking white with a
   bright outline in a colour that no named region uses. Borders are always drawn darker. */
const TH = {
  world: { oc: [[24, 62, 110], [16, 44, 84], [9, 27, 56]], land: [226, 194, 130], ctx: [120, 112, 96], rev: [150, 140, 178], sel: [255, 255, 255], sel2: [9, 255, 124], bord: .4,
    sol: [[33, 197, 210], [255, 226, 70], [255, 105, 180], [165, 135, 255], [255, 140, 50], [235, 55, 70]], deco: 'stars', dc: [[200, 220, 255], [255, 240, 200]], css: ['#050a14', '#0b1a33', '#1f3b66', '#21c5d2', '#ff6b5a'], lab: '#0b1a33' },
  usa: { oc: [[150, 196, 214], [134, 182, 203], [120, 168, 192]], land: [240, 226, 190], ctx: [214, 206, 186], rev: [150, 160, 200], sel: [255, 255, 255], sel2: [55, 205, 110], bord: .62,
    sol: [[196, 58, 48], [44, 72, 128], [226, 170, 58], [200, 96, 150], [149, 86, 66], [128, 78, 140]], deco: 'clouds', dc: [[255, 255, 255], [236, 246, 250]], css: ['#1b1410', '#2c2018', '#5a4330', '#e2aa3a', '#c43a30'], lab: '#2c2018' },
  ny: { oc: [[52, 92, 128], [40, 74, 108], [30, 58, 90]], land: [216, 206, 154], ctx: [132, 128, 104], rev: [110, 130, 170], sel: [255, 255, 255], sel2: [109, 197, 255], bord: .55,
    sol: [[204, 64, 40], [232, 140, 40], [242, 196, 70], [126, 90, 150], [60, 110, 60], [60, 150, 150]], deco: 'leaves', dc: [[230, 120, 40], [200, 60, 40], [240, 190, 60]], css: ['#120c08', '#24180f', '#4a3220', '#f0a43a', '#d8452b'], lab: '#24180f' },
  nyc: { oc: [[16, 18, 44], [11, 13, 33], [7, 9, 24]], land: [112, 118, 150], ctx: [38, 70, 56], rev: [200, 190, 170], sel: [255, 255, 255], sel2: [255, 120, 40], bord: .45,
    sol: [[255, 109, 209], [60, 230, 255], [255, 230, 60], [150, 255, 90], [180, 110, 255], [70, 140, 255]], deco: 'lights', dc: [[255, 230, 120], [120, 230, 255], [255, 90, 190]], css: ['#05050d', '#121226', '#2e2e55', '#3ce6ff', '#ff6dd1'], lab: '#05050d' },
  /* the historic districts share the NYC region's original look (the night harbour of the neighbourhoods map): the
     city round the districts is the neighbourhoods' slate, the land outside the city and its parks the same dark
     green; the districts themselves are brownstone (kc: app.js fcol) */
  nyhd: { oc: [[16, 18, 44], [11, 13, 33], [7, 9, 24]], land: [140, 96, 88], ctx: [38, 70, 56], rev: [200, 190, 170], sel: [255, 255, 255], sel2: [255, 120, 40], bord: .45,
    kc: { boro: [112, 118, 150], park: [38, 70, 56], cemetery: [38, 70, 56], outside: [38, 70, 56], airport: [38, 70, 56] },
    sol: [[255, 109, 209], [60, 230, 255], [255, 230, 60], [150, 255, 90], [180, 110, 255], [70, 140, 255]], deco: 'lights', dc: [[255, 230, 120], [120, 230, 255], [255, 90, 190]], css: ['#05050d', '#121226', '#2e2e55', '#3ce6ff', '#ff6dd1'], lab: '#05050d' },
  phi: { oc: [[52, 196, 210], [30, 160, 196], [20, 124, 176]], land: [240, 222, 160], ctx: [150, 140, 110], rev: [160, 170, 170], sel: [255, 255, 255], sel2: [24, 18, 36], bord: .55,
    sol: [[206, 17, 38], [252, 209, 22], [0, 56, 168], [60, 170, 100], [240, 110, 170], [255, 150, 60]], deco: 'glints', dc: [[255, 255, 255], [210, 250, 250]], css: ['#04161c', '#0a2b33', '#1b5560', '#5fe0e6', '#ff6e5a'], lab: '#04161c' },
  php: { oc: [[22, 52, 140], [12, 38, 108], [8, 26, 76]], land: [240, 206, 146], ctx: [170, 150, 120], rev: [110, 110, 150], sel: [255, 255, 255], sel2: [23, 3, 25], bord: .55,
    sol: [[237, 192, 0], [90, 170, 255], [176, 96, 220], [40, 160, 90], [0, 150, 160], [171, 222, 53]], deco: 'glints', dc: [[255, 200, 150], [255, 170, 200]], css: ['#06102a', '#0c2056', '#1f3a8a', '#fcd116', '#ce1126'], lab: '#06102a' },
  mnl: { oc: [[22, 52, 140], [12, 38, 108], [8, 26, 76]], land: [222, 208, 178], ctx: [120, 108, 92], rev: [160, 150, 170], sel: [255, 255, 255], sel2: [133, 46, 255], bord: .5,
    sol: [[230, 40, 50], [255, 210, 30], [30, 110, 220], [30, 170, 90], [240, 120, 200], [255, 140, 30]], deco: 'lights', dc: [[255, 220, 110], [255, 120, 90], [120, 200, 255]], css: ['#06102a', '#0c2056', '#1f3a8a', '#fcd116', '#ce1126'], lab: '#06102a' },
  /* Baguio: pine-green hills around a pale, misty city; barangays bloom in flower colours as they are named */
  bag: { oc: [[150, 188, 204], [134, 176, 196], [120, 164, 188]], land: [216, 224, 202], ctx: [104, 146, 112], rev: [168, 160, 178], sel: [255, 255, 255], sel2: [150, 50, 255], bord: .5,
    sol: [[224, 60, 72], [250, 204, 60], [40, 170, 160], [70, 140, 225], [245, 130, 175], [240, 140, 50]], deco: 'glints', dc: [[255, 255, 255], [230, 245, 240]], css: ['#0b1611', '#14281e', '#2f5140', '#f6c945', '#e0465c'], lab: '#0b1611' }
};
/* NYC subway: the region's original look (the neighbourhoods map's night harbour), with the boroughs a pale moonlit
   grey so the MTA's line colours and black-and-white stations read as on the MTA map; parks a lighter green than the
   land outside the city (kc: app.js fcol) */
TH.nysub = { oc: [[16, 18, 44], [11, 13, 33], [7, 9, 24]], land: [230, 232, 242], ctx: [230, 232, 242], rev: [150, 150, 150], sel: [255, 255, 255], sel2: [255, 40, 140], bord: .8,
  kc: { boro: [230, 232, 242], park: [70, 112, 88], cemetery: [92, 128, 106], outside: [38, 70, 56], airport: [196, 198, 214] },
  sol: [[238, 53, 46], [0, 147, 60], [0, 98, 207], [235, 104, 0], [246, 188, 38], [154, 56, 161]], deco: 'glints', dc: [[255, 255, 255], [230, 245, 255]], css: ['#05050d', '#121226', '#2e2e55', '#3ce6ff', '#ff3caa'], lab: '#151517' };
TH.flg = TH.world;   /* the flag game: the world's globe (tools/dump_themes.js reads up to the next line, so keep this one above it) */
TH.usc = TH.usa;
/* optional per-level drawing/picking hook (web/js/subway.js documents the contract) */
const LY = L => (L && window.KM_LAYERS && KM_LAYERS[L.key]) || null;
const normCity = s => norm(s, true);
/* guesses keep the word "city" ("Quezon City" is not Quezon province; "Kansas City" is not Kansas);
   place keys carry both forms, so "Co-op" still names Co-op City */
const nz = L => (LY(L) && LY(L).norm) || normCity;
let th = TH.world, artKey = 'world';
/* the palette in use for game k: its own (TH), or the region theme chosen in Settings laid over it (js/themes.js) */
const thOf = k => { const b = TH[k] || TH.world; return window.KM_THEMES ? KM_THEMES.resolve(k, b, save.theme) : b };
function theme(k) {
  th = thOf(k); artKey = k; document.documentElement.classList.toggle('hotwhite', th.hw !== undefined ? !!th.hw : /^(usa|usc|ny|php|mnl|bag)$/.test(k));
  const r = document.documentElement.style, [bg, dp, ln, a, h] = th.css;
  r.setProperty('--bg', bg); r.setProperty('--deep', dp); r.setProperty('--line', ln); r.setProperty('--acc', a); r.setProperty('--hot', h);
  document.querySelector('meta[name=theme-color]').content = bg;
}

/* ---------- small utilities ---------- */
const norm = (s, keepCity) => {
  let t = ' ' + String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ') + ' ', p;
  t = t.replace(/ hts /g, ' heights ').replace(/ ft /g, ' fort ').replace(/ mt /g, ' mount ').replace(/ pk /g, ' park ');
  do { p = t; t = t.replace(keepCity ? / (the|of|and|county|st|saint|ste|islands?|historic|district) /g : / (the|of|and|county|st|saint|ste|islands?|city|historic|district) /g, ' ') } while (p !== t);
  return t.replace(/ /g, '');
};
const lev = (a, b) => {
  const m = a.length, n = b.length; if (Math.abs(m - n) > 3) return 9;
  let pp = null, r = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) { const q = [i]; for (let j = 1; j <= n; j++) { q[j] = Math.min(r[j] + 1, q[j - 1] + 1, r[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (pp && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) q[j] = Math.min(q[j], pp[j - 2] + 1) } pp = r; r = q }
  return r[n];
};
const fmt = ms => { const s = Math.floor(ms / 1000), h = s / 3600 | 0, m = (s / 60 | 0) % 60, x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}` };
let tt; const toast = (t, bad) => { const e = $('#toast'); e.textContent = t; e.className = 'show' + (bad ? ' bad' : ''); clearTimeout(tt); tt = setTimeout(() => e.className = '', 1700) };
let ac;
/* sounds by kind, each with its own switch in Settings */
const SFX = ['keys', 'tap', 'right', 'wrong', 'win', 'move'], sfxOn = k => save.sound !== false && !(save.sfx && save.sfx[k] === false);
const blip = (f, d = .09, f2, kind) => { if (!sfxOn(kind || 'tap')) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.setValueAtTime(f, ac.currentTime); if (f2) o.frequency.linearRampToValueAtTime(f2, ac.currentTime + d); g.gain.setValueAtTime(.045, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + d); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + d) } catch (e) {} };
const buzz = k => { if (save.haptic && HAS_NATIVE) native('haptic', k) };   /* in a browser there is no bridge: skip the throw/catch on every key */
const loadScript = u => new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = no; document.head.appendChild(s) });
/* an overlay that opens under a finger ignores the phone's delayed 'click' from that same tap (first 450 ms) */
const overlay = (id, on) => { const el = $('#' + id), was = !el.classList.contains('hide'); if ((id === 'settings' || id === 'wiki') && !on && was && typeof holdTimer === 'function') holdTimer(false); el.classList.toggle('hide', !on); if (on) { el._t = performance.now(); $('#toast').className = '' } dlgFocus(el, on, was); wake() };
/* dialogs take the keyboard focus when they open (the first control in the card), keep Tab inside the card, and give it back on
   close. Focus goes back only to a control that had a keyboard focus ring: a tapped or clicked game button never keeps focus
   (Enter would press it again instead of guessing) */
/* the page itself never zooms or selects (owner's report 2026-12-06, the web version on a phone): iOS Safari ignores
   user-scalable=no, so a pinch that starts on the header or the panel would zoom the whole page and leave it stuck; a
   long press would start a text selection in the background that takes the next touches. Text fields and the fact
   card's text stay selectable */
{ const keep = n => { const el = n && (n.nodeType === 1 ? n : n.parentElement); return !!(el && el.closest && el.closest('input, textarea, [contenteditable], .wtext')) };
  for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, e => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', e => { if (e.touches.length > 1 && e.cancelable) e.preventDefault() }, { passive: false });
  document.addEventListener('selectstart', e => { if (!keep(e.target)) e.preventDefault() });
  document.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' && !keep(e.target)) { const sel = getSelection && getSelection(); if (sel && sel.rangeCount && !keep(sel.anchorNode)) sel.removeAllRanges() } }, true) }
let kbUser = false; addEventListener('keydown', e => { if (e.key === 'Tab' || e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') kbUser = true }, true); addEventListener('pointerdown', () => { kbUser = false }, true);
const FOCUSABLE = 'button:not(:disabled), a[href], input:not([type=hidden]):not(:disabled), summary, [tabindex]:not([tabindex="-1"])';
const canFocus = e => !!(e && e.isConnected && e.getClientRects().length && !e.closest('.hide') && getComputedStyle(e).visibility !== 'hidden');
const topDialog = () => { const v = [...document.querySelectorAll('.over')].filter(o => !o.classList.contains('hide')); return v[v.length - 1] || null };
function dlgFocus(el, on, was) {
  if (on && !was) {
    const a = document.activeElement; el._ret = a && a !== document.body && !el.contains(a) && a.matches && a.matches(':focus-visible') ? a : null;
    const c = el.querySelector('.card') || el; if (!c.hasAttribute('tabindex')) c.setAttribute('tabindex', '-1');
    requestAnimationFrame(() => { if (el.classList.contains('hide') || el.contains(document.activeElement)) return; const f = kbUser && [...c.querySelectorAll(FOCUSABLE)].find(canFocus); try { (f || c).focus({ preventScroll: true }) } catch (x) {} });   /* by touch or mouse: the card itself (no ring), Tab goes on from there */
  } else if (!on && was) {
    const r = el._ret; el._ret = null;
    if (el.contains(document.activeElement)) { if (canFocus(r)) r.focus({ preventScroll: true }); else document.activeElement.blur() }
  }
}
document.addEventListener('keydown', e => {
  if (e.key !== 'Tab') return; const o = topDialog(); if (!o) return;
  const c = o.querySelector('.card') || o, fs = [...c.querySelectorAll(FOCUSABLE)].filter(canFocus); if (!fs.length) { e.preventDefault(); return }
  const i = fs.indexOf(document.activeElement);
  if (i < 0) { e.preventDefault(); fs[e.shiftKey ? fs.length - 1 : 0].focus() }
  else if (!e.shiftKey && i === fs.length - 1) { e.preventDefault(); fs[0].focus() }
  else if (e.shiftKey && i === 0) { e.preventDefault(); fs[fs.length - 1].focus() }
});
const fresh = id => performance.now() - ($('#' + id)._t || 0) < 450;

/* ---------- data ---------- */
/* the key of a level's data, facts, summaries and answer words: its own, or the level it is the same map as (the world's flags use the world's) */
const SRC = L => L.src || L.key;
const NO_OWN_FLAG = new Set(['GB-NIR']);   /* Northern Ireland has no official flag (its card shows the Union Flag): drawn on the flag game's map, never asked */
const isWorld = L => !!L && L.like === 'world';   /* the world game and the flag game: one globe, one look */
async function getData(L) {
  const k = SRC(L);
  if (!(window.KM_DATA && KM_DATA[k])) await loadScript('maps/' + k + '.js');
  if (!(window.KM_DATA && KM_DATA[k])) throw new Error('missing');
  return KM_DATA[k];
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
  if (L.key === 'nyhd') ks.push(f.name.replace(/\s*\/\s*/g, ' '));
  if (L.key === 'nyc') {
    const base = f.name.replace(/\s*\(.*?\)/g, '');
    for (const [a, b] of [['Throgs', 'Throggs']]) if (base.includes(a)) ks.push(base.replace(a, b), b + ' Neck');
    ks.push(base, ...base.split(/\s*-\s*/).filter(x => x.length > 2), ...base.split(/\s*&\s*/).filter(x => x.length > 2));
  }
  for (const a of (EXTRA_ALTS[SRC(L)] || {})[f.id] || (EXTRA_ALTS[SRC(L)] || {})[f.name] || []) ks.push(a);
  if (L.key === 'usa' && /^US-[A-Z]{2}$/.test(f.id)) ks.push(f.id.slice(3));
  const ly = LY(L) && LY(L).norm;
  f.short = ly || L.key === 'usc' ? [] : ks.map(x => norm(x)).filter(k => k && k !== normCity(k));  /* city-less forms: added below only where no other place owns them */
  return [...new Set([...ks.map(ly || normCity), ...ks.map(raw)].filter(Boolean))];
}
/* everyday names people type (independent audit, round 5) */
const EXTRA_ALTS = {
  world: { BY: ['Belorussia', 'Byelorussia'], PS: ['Gaza', 'Gaza Strip', 'West Bank'], CO: ['Columbia'], SA: ['Saudi'], LA: ['Lao PDR'], SK: ['Slovak Republic'], KG: ['Kyrgyz Republic'], NZ: ['NZ'], CZ: ['Czech'], AE: ['Emirates'], BA: ['Bosnia'], TT: ['Trinidad'], AG: ['Antigua'], KN: ['St Kitts'], VC: ['St Vincent'], ST: ['Sao Tome'] },
  usc: { 'CAP-MO': ['Jeff City'] },
  php: { 'PH-NCR': ['Quezon City', 'Manila'], 'PH-405600000': ['Quezon Province'], 'PH-501700000': ['CamSur'], 'PH-1804500000': ['Negros Occ'], 'PH-1804600000': ['Negros Or'],
    'PH-501600000': ['CamNorte'], 'PH-802600000': ['East Samar'], 'PH-804800000': ['North Samar'], 'PH-806400000': ['South Leyte'], 'PH-1705100000': ['Mindoro Occidental'], 'PH-1705200000': ['Mindoro Oriental'] },
  nysub: { cx461: ['Queensboro'], cx612: ['Lex 53'], cx323: ['Stonewall'], cx464: ['Vernon-Jackson'] },
  /* the everyday "X City" names used on signs in Metro Manila (Pateros is a municipality) */
  mnl: { 'MM-1381500000': ['BGC', 'Bonifacio Global City', 'Fort Bonifacio', 'Taguig City'], 'MM-1380100000': ['Caloocan City'], 'MM-1380200000': ['Las Piñas City'], 'MM-1380300000': ['Makati City'],
    'MM-1380400000': ['Malabon City'], 'MM-1380500000': ['Mandaluyong City'], 'MM-1380600000': ['Manila City', 'City of Manila'], 'MM-1380700000': ['Marikina City'], 'MM-1380800000': ['Muntinlupa City'],
    'MM-1380900000': ['Navotas City'], 'MM-1381000000': ['Parañaque City'], 'MM-1381200000': ['Pasig City'], 'MM-1381400000': ['San Juan City'], 'MM-1381600000': ['Valenzuela City'] },
  nyc: { MN0302: ['LES'], MN0602: ['Gramercy Park'], MN0201: ['Nolita'], MN0203: ['Meatpacking District', 'Meatpacking'], MN0202: ['NoHo', 'The Village'],
    MN0501: ['NoMad', 'Koreatown', 'K-Town', 'Ktown'], MN0502: ['Theater District', 'Garment District', 'Midtown West'], MN0402: ['Midtown West'], MN1201: ['Wash Heights'], MN1202: ['Hudson Heights', 'Wash Heights'],
    QN0402: ['Corona Heights'], QN1003: ['Rockwood Park'], SI0301: ['Oakwood Heights'], SI0104: ['Ward Hill', 'West Brighton'], QN0202: ['Blissville'], QN1204: ['Rochdale'], MN0604: ['Sutton Place'], BK0202: ['Vinegar Hill'],
    BK0902: ['Lefferts Gardens'], BX0803: ['Fieldston'], BK1202: ['Boro Park'], QN0102: ['Astoria'], QN0105: ['Long Island City', 'LIC'], BX0503: ['Fordham'] },
  nyhd: { 'Brooklyn Academy of Music': ['BAM'], 'New York City Farm Colony-Seaview Hospital': ['Farm Colony', 'Seaview Hospital', 'Farm Colony-Seaview Hospital'],
    'Bedford Stuyvesant/Expanded Stuyvesant Heights': ['Bed-Stuy', 'Bedford-Stuyvesant'] }
};
/* names that are not answers anywhere but sit right next to one: typo help must never turn them into a place */
const DECOYS = ['United Kingdom', 'Great Britain', 'Britain', 'Washington DC', 'Washington D.C.', 'District of Columbia', 'Greenland', 'Long Island', 'Puerto Rico', 'Columbus', 'Hunts Point', 'Mexico City', 'Panama City', 'Kuwait City', 'Guatemala City', 'Kansas City', 'Cebu City', 'Cotabato City', 'Isabela City', 'Rikers Island', 'Rhode Island', 'Starrett City', 'Grant City', 'Saint Helena', 'St Helena', 'New York City', 'Papua', 'Bantayan', 'Batan', 'Calayan',
  'Brazilian Island', 'Eastchester', 'Little Neck', 'Rossville', 'Rochdale', 'Ditmas', 'Ditmas Park', 'Blissville', 'Portland', 'Clifton', 'Hallets Point'];
let DK = null; const DECOY_KEYS = () => DK || (DK = new Set(DECOYS.flatMap(n => [raw(n), normCity(n)])));
let DKA = null; const DECOY_ALL = () => DKA || (DKA = new Set(DECOYS.flatMap(n => [raw(n), normCity(n), norm(n)])));
/* single generic words never count as an answer on their own */
const STOPK = new Set(['north', 'south', 'east', 'west', 'upper', 'lower', 'new', 'old', 'city', 'village', 'downtown', 'mount', 'mountain', 'metro', 'national', 'king', 'central', 'park', 'centralpark', 'newyorkcity', 'heights', 'hill', 'island', 'beach', 'point', 'gardens']);
/* the name exactly as typed, letters and digits only: "City Island" must not shrink to nothing */
const raw = x => String(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');

/* prepare(L, bg): one build per level even if asked twice; bg = time-slice the build so the UI keeps animating */
function prepare(L, bg) {
  if (L.ready) return Promise.resolve();
  return L.prep || (L.prep = build(L, bg).catch(e => { L.prep = null; throw e }));
}
async function build(L, bg) {
  const d = await getData(L);
  let src = d.feats;
  if (L.flag) src = src.map(f => NO_OWN_FLAG.has(f.id) ? { ...f, req: false } : f);   /* the flag game asks only about places that have a flag of their own */
  if (L.ctxFrom) { const w = await getData(LV[L.ctxFrom]); const mine = new Set(src.map(f => f.id)); src = w.feats.filter(f => f.id !== L.gid && !mine.has(f.id)).map(f => ({ ...f, req: false, small: false })).concat(src.filter(f => !String(f.id).startsWith('ctx-') || !f.req)) }
  L.feats = src.map((f, i) => { const g = { ...f, i }; g.keys = f.req ? keysFor(g, L) : []; return g });
  { const own = new Map(); for (const f of L.feats) if (f.req) for (const k of f.keys) own.set(k, (own.get(k) || new Set()).add(f));
    for (const f of L.feats) if (f.req && f.short) { for (const k of f.short) { const o = own.get(k); if (!o || (o.size === 1 && o.has(f))) f.keys.includes(k) || f.keys.push(k) } delete f.short } }
  { /* the first word(s) of a long name count when no other place here starts that way and it names nothing else anywhere */
    const starts = f => [f.name, ...(f.alts || [])].flatMap(n => { const w = String(n).replace(/\s*\(.*?\)/g, '').split(/[\s\-\/]+/).filter(Boolean); return w.slice(0, -1).map((_, i) => (LY(L) && LY(L).norm || normCity)(w.slice(0, i + 1).join(' '))).filter(k => k.length >= 5 && !STOPK.has(k) && !DECOY_KEYS().has(k)) });
    const cnt = new Map(); for (const f of L.feats) if (f.req) for (const k of new Set([...starts(f), ...f.keys])) cnt.set(k, (cnt.get(k) || 0) + 1);
    const other = new Set((window.KM_ANSWERS || []).map(n => normCity(n)));
    for (const f of L.feats) if (f.req) for (const k of starts(f)) if (cnt.get(k) === 1 && !f.keys.includes(k) && !other.has(k) && !/^\d+$/.test(k)) f.keys.push(k);
  }
  for (const f of L.feats) if (f.req) { const own = raw(f.name); f.keys = f.keys.filter(k => !STOPK.has(k) || k === own) }
  if (L.key === 'nyhd') { /* a part counts only when no other district uses it ("Hamilton Heights" stays its own) */
    const parts = f => f.name.split(/\s*[\/–&]\s*|\s+-\s+|-/).map(x => x.trim()).filter(x => x.replace(/[^a-z]/gi, '').length >= 4 && !/\d/.test(x) && x !== f.name);
    const cnt = new Map(); for (const f of L.feats) if (f.req) for (const k of new Set([...parts(f).map(normCity), ...f.keys])) cnt.set(k, (cnt.get(k) || 0) + 1);
    for (const f of L.feats) if (f.req) for (const p of parts(f)) { const k = normCity(p); if (cnt.get(k) === 1 && !f.keys.includes(k) && !STOPK.has(k)) f.keys.push(k, raw(p)) }
  }
  L.req = L.feats.filter(f => f.req);
  if (L.flag) { const F = await loadFacts(SRC(L)); L.fcode = {}; for (const f of L.req) { const e = F && F.f && F.f[f.id]; if (e && e.flag) L.fcode[f.id] = e.flag } }   /* the flag game: which flag file is each place's */
  L.water = d.water || [];
  /* far: coarse background land beyond the detailed window. L.nb[i] = 1 for far features, 2 for other
     context; no dark border is drawn between a far feature and other context land (no window-edge line).
     A far feature whose name is also on a detailed feature gets no label (Québec once, not twice). */
  L.nb = new Uint8Array(L.feats.length); L.hasFar = false;
  for (const f of L.feats) if (!f.req) { L.nb[f.i] = f.far ? 1 : 2; if (f.far) L.hasFar = true }
  if (L.hasFar) { const near = new Set(); for (const f of L.feats) if (!f.far) { near.add(f.name); near.add(f.name.replace(/ County.*$/, '')) } for (const f of L.feats) if (f.far) f.farDup = near.has(f.name) || near.has(f.name.replace(/ County.*$/, '')) }
  /* geo: games that are the same map with other borders (docs/siblings.md). A flat one is projected and bounded with its
     siblings' places too, so every sibling has the same projection, the same bounds and so the same views */
  let sib = []; if (L.geo && L.kind !== 'globe') for (const o of Object.values(LV)) if (o !== L && o.geo === L.geo) sib = sib.concat((await getData(o)).feats.filter(f => f.req));
  if (L.kind === 'globe') await buildGlobe(L, bg); else buildFlat(L, d.proj, sib);
  if (LY(L) && LY(L).init) LY(L).init(L, d);
  L.ready = true;
}
const nextFrame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
async function buildGlobe(L, bg) {
  const W = L.idres || 2048, H = W / 2, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d', { willReadFrequently: true });
  let t0 = performance.now();
  const tick = async () => { if (bg && performance.now() - t0 > 12) { await nextFrame(); t0 = performance.now() } };
  for (const f of L.feats) {
    x.fillStyle = code(f.i + 1);
    for (const poly of f.p) {
      /* unwrap each ring once, then fill only the copies (-W, 0, +W) that land on the map */
      let a = 1e9, b = -1e9;
      const rings = poly.map(ring => { let pl = null; const o = new Float64Array(ring.length * 2); ring.forEach(([lo, la], j) => { if (pl !== null) { while (lo - pl > 180) lo -= 360; while (lo - pl < -180) lo += 360 } pl = lo; const px = (lo + 180) / 360 * W; o[j * 2] = px; o[j * 2 + 1] = (90 - la) / 180 * H; if (px < a) a = px; if (px > b) b = px }); return o });
      for (const off of [-W, 0, W]) {
        if (b + off < 0 || a + off > W) continue;
        x.beginPath();
        for (const o of rings) { x.moveTo(o[0] + off, o[1]); for (let j = 2; j < o.length; j += 2) x.lineTo(o[j] + off, o[j + 1]); x.closePath() }
        x.fill('evenodd');
      }
    }
    await tick();
  }
  if (L.water.length) {
    x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000';
    for (const w of L.water) for (const poly of w.p) { x.beginPath(); for (const ring of poly) { ring.forEach(([lo, la], j) => { const px = (lo + 180) / 360 * W, py = (90 - la) / 180 * H; j ? x.lineTo(px, py) : x.moveTo(px, py) }); x.closePath() } x.fill('evenodd') }
    x.globalCompositeOperation = 'source-over';
  }
  /* read back in strips (no 32 MB ImageData for the USA, and room to yield between strips) */
  const m = new Int16Array(W * H), al = new Uint8Array(W * H), n = L.feats.length, SH = 128;
  for (let y0 = 0; y0 < H; y0 += SH) {
    const h = Math.min(SH, H - y0), dd = x.getImageData(0, y0, W, h).data;
    for (let j = 0, i = y0 * W; j < W * h; j++, i++) { m[i] = dec(dd, j * 4, n); al[i] = dd[j * 4 + 3] }
    await tick();
  }
  for (let pass = 0; pass < 2; pass++) for (let y0 = 0; y0 < H; y0 += SH) { healRows(m, al, 1, W, H, y0, Math.min(H, y0 + SH)); await tick() }
  L.tex = await stampSmall(L, x, m, W, H, tick);
  cv.width = cv.height = 0;   /* release the W x H x 4 byte backing store now instead of at some later GC */
  L.idm = m; L.mw = W; L.mh = H;
  L.bio = await biomeMap(W, H, tick);   /* cached per size: globes of the same resolution share one map */
  for (const f of L.feats) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const p of f.p) for (const [lo, la] of p[0]) { if (lo < a) a = lo; if (lo > b) b = lo; if (la < c) c = la; if (la > d) d = la } f.wdeg = Math.min(b - a, 60); f.hdeg = d - c; if (f.small === undefined) f.small = f.req && f.wdeg * f.hdeg < 1.2; f.mk = !!f.small }
  /* every place can get a marker: tinyNow() gives one, per view, to a place drawn too small to see or tap (counted pixels) */
  L.marks = L.req.filter(f => f.c);
}
/* After the shared fill a small place can lose every texel: its edge pixels are blends that fail the colour
   check and heal to a neighbour, and a sliver (The Gambia) or an islet (Andorra, Bahrain, the Antilles) may
   have no pixel it fully covers. Each place with few texels is drawn alone: texels it mostly covers become its,
   and every part of it keeps at least its best-covered texel unless that is the only texel of another place.
   Returns the texel count of every feature. */
async function stampSmall(L, x, m, W, H, tick) {
  const n = L.feats.length, cnt = new Int32Array(n);
  for (let i = 0; i < W * H; i++) if (m[i] >= 0) cnt[m[i]]++;
  x.globalCompositeOperation = 'source-over';
  for (const f of L.req) {
    if (cnt[f.i] >= 400) continue;
    for (const poly of f.p) {
      let pl = null, a = 1e9, b = -1e9, c = 1e9, d = -1e9;
      const o = poly.map(ring => ring.map(([lo, la]) => { if (pl !== null) { while (lo - pl > 180) lo -= 360; while (lo - pl < -180) lo += 360 } pl = lo; const px = (lo + 180) / 360 * W, py = (90 - la) / 180 * H; if (px < a) a = px; if (px > b) b = px; if (py < c) c = py; if (py > d) d = py; return [px, py] }));
      const x0 = Math.floor(a) - 1, y0 = Math.max(0, Math.floor(c) - 1), w = Math.ceil(b) - x0 + 2, h = Math.min(H, Math.ceil(d) + 2) - y0;
      if (w <= 0 || h <= 0 || w > 600 || h > 600) continue;
      x.clearRect(0, 0, w, h); x.fillStyle = '#fff'; x.beginPath();
      for (const r of o) { r.forEach(([px, py], j) => j ? x.lineTo(px - x0, py - y0) : x.moveTo(px - x0, py - y0)); x.closePath() }
      x.fill('evenodd');
      const dd = x.getImageData(0, 0, w, h).data;
      let best = -1, ba = 0, got = 0;
      for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
        const al = dd[(yy * w + xx) * 4 + 3]; if (!al) continue;
        const u = ((x0 + xx) % W + W) % W, i = (y0 + yy) * W + u;
        if (al > ba) { ba = al; best = i }
        if (al >= 128 && m[i] !== f.i) { const o2 = m[i]; if (o2 < 0 || !L.feats[o2].req || cnt[o2] > 40) { if (o2 >= 0) cnt[o2]--; m[i] = f.i; cnt[f.i]++; got++ } }
        else if (al >= 128) got++;
      }
      if (!got && best < 0) { let sx = 0, sy = 0, k = 0; for (const [px, py] of o[0]) { sx += px; sy += py; k++ } const u = (Math.floor(sx / k) % W + W) % W, v = Math.min(H - 1, Math.max(0, Math.floor(sy / k))); best = v * W + u }   /* smaller than any coverage the canvas reports (Vatican City) */
      if (!got && best >= 0 && m[best] !== f.i) { const o2 = m[best]; if (o2 < 0 || !L.feats[o2].req || cnt[o2] > 1) { if (o2 >= 0) cnt[o2]--; m[best] = f.i; cnt[f.i]++ } }
    }
    await tick();
  }
  return cnt;
}
function buildFlat(L, proj, sib) {
  let mid = 0, nn = 0;
  for (const f of L.req.concat(sib || [])) for (const p of f.p) for (const c of p[0]) { mid += c[1]; nn++ }
  mid = Math.cos(mid / nn * RAD); if (sib && sib.length) mid = Math.round(mid * 1e9) / 1e9;   /* siblings sum in another order: the same projection to the last bit */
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
    if (f.req || f.inb) { if (bx0 < x0) x0 = bx0; if (bx1 > x1) x1 = bx1; if (by0 < y0) y0 = by0; if (by1 > y1) y1 = by1 }
  }
  L.wp = L.water.map(w => pr({ id: '' }, w.p));
  for (const f of L.req) f.mk = !!(f.small || landPx(f) < .2 * (f.bb[2] - f.bb[0]) * (f.bb[3] - f.bb[1]));
  L.marks = L.req.filter(f => f.c);   /* every place can get a marker: tinyNow() counts its pixels per view */
  for (const f of sib || []) for (const p of f.p) for (const c of p[0]) { const [x, y] = P(f.id, c[0], c[1]).map(Math.fround); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }   /* the siblings' bounds too */
  const padx = (x1 - x0) * .04, pady = (y1 - y0) * .04;
  L.b = [x0 - padx, y0 - pady, x1 + padx, y1 + pady];
  { /* where the surrounding-land data ends (it is clipped to a box): views are kept inside it, so no straight cut shows */
    let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const f of L.feats) if (!f.far && f.bb) { a = Math.min(a, f.bb[0]); b = Math.min(b, f.bb[1]); c = Math.max(c, f.bb[2]); d = Math.max(d, f.bb[3]) }
    L.db = [Math.min(a, L.b[0]), Math.min(b, L.b[1]), Math.max(c, L.b[2]), Math.max(d, L.b[3])];
  }
}
/* keep a flat view inside the data: zoom in just enough that the window is no wider or taller than the data, then slide it in.
   Never past the fit (z = 1): on wide and landscape screens the whole place must show, so the window may then be wider or
   taller than the data, and on that axis the view stays where it was asked to be (the margin shows sea) */
function inData(L, v, s) {
  if (!L.db || !s) return v; const fit = flatFit(L, s), k = fit * v.z, w = s.W / k, h = s.fullH / k, dw = L.db[2] - L.db[0], dh = L.db[3] - L.db[1];
  const z = Math.max(v.z, Math.min(Math.max(1, v.z), Math.max(v.z * w / dw, v.z * h / dh))); if (z > v.z * 1.0001) return inData(L, Object.assign({}, v, { z }), s);
  const cx = w >= dw ? v.cx : Math.min(L.db[2] - w / 2, Math.max(L.db[0] + w / 2, v.cx)), cy = h >= dh ? v.cy : Math.min(L.db[3] - h / 2, Math.max(L.db[1] + h / 2, v.cy));
  return Object.assign({}, v, { cx, cy });
}

/* ---------- realistic Earth colours for the globes (pixel biomes) ---------- */
const BIOME = [[196, 212, 226], [168, 172, 146], [64, 104, 70], [98, 146, 82], [46, 122, 62], [214, 184, 122], [172, 164, 104], [130, 120, 96]];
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
const BIOMAPS = {};
function biomeMap(W, H, tick) {
  return BIOMAPS[W] || (BIOMAPS[W] = (async () => {
    /* the noise is constant over 4x4 blocks anyway: compute one value per block (16x less work), then expand */
    const b = new Uint8Array(W * H), w = W >> 2, h4 = H >> 2, lo = new Uint8Array(w * h4);
    const hsh = (a, c) => { let h = (a * 374761393 + c * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296 };
    for (let y = 0; y < h4; y++) { const la = 90 - (y * 4 + 2) / H * 180; for (let x = 0; x < w; x++) lo[y * w + x] = biomeAt(la + (hsh(x >> 2, y >> 2) - .5) * 4, (x * 4 + 2) / W * 360 - 180 + (hsh(y >> 2, x >> 2) - .5) * 4); if (tick && (y & 31) === 31) await tick() }
    for (let y = 0; y < H; y++) { const r = lo.subarray((y >> 2) * w, (y >> 2) * w + w), o = y * W; for (let x = 0; x < W; x++) b[o + x] = r[x >> 2] }
    return b;
  })());
}
/* soft pixel clouds that drift over the home globe */
const CLOUD = (() => { const W = 96, H = 48, a = new Float32Array(W * H); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; const base = Array.from({ length: (W / 8 + 1) * (H / 8 + 1) }, rnd);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const gx = x / 8, gy = y / 8, ix = gx | 0, iy = gy | 0, fx = gx - ix, fy = gy - iy, w = W / 8 + 1, q = (i, j) => base[((j % (H / 8 + 1)) * w) + (i % w)];
    const v = q(ix, iy) * (1 - fx) * (1 - fy) + q(ix + 1, iy) * fx * (1 - fy) + q(ix, iy + 1) * (1 - fx) * fy + q(ix + 1, iy + 1) * fx * fy; a[y * W + x] = v * .7 + rnd() * .3 }
  return { W, H, a } })();

/* ---------- pixel renderer ---------- */
const BY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16 + 1 / 32), bay = (x, y) => BY[(y & 3) * 4 + (x & 3)];
/* bigger screens get bigger pixels, so the map keeps the same chunky look (and the same work per frame) as on a phone */
const pxScale = base => Math.min(Math.round(base * 2.5), Math.max(base, Math.round(base * Math.min(innerWidth, innerHeight) / 430)));   /* from the window, so home and play match */
/* The map canvas (#pc) is scaled by a whole number of DEVICE pixels per game pixel (D = px x devicePixelRatio, rounded)
   and starts on a whole device pixel: every game pixel is exactly D x D device pixels, so nothing shimmers or blurs as
   the map moves. The canvas covers the stage (rect: the stage, with ox/oy the shift to the device-pixel grid), may run
   up to one game pixel past its right and bottom edges (the stage clips it), and the label and transition canvases
   take the same box (--cw, --ch, --cx, --cy on #stage). It used to stretch round(stage / px) pixels over the whole
   stage, 4.003 or 9.99 device pixels each on computers and tablets and on the globes (tools/vt motion.align). */
function surf(cv, px, rect) {
  const r = rect || cv.getBoundingClientRect(), pc = cv.id === 'pc' && rect, dpr = window.devicePixelRatio || 1;
  if (pc) px = Math.max(1, Math.round(px * dpr)) / dpr;
  const ox = pc ? r.ox || 0 : 0, oy = pc ? r.oy || 0 : 0;
  const W = Math.max(8, pc ? Math.ceil((r.width - ox) / px - 1e-6) : Math.round(r.width / px)), H = Math.max(8, pc ? Math.ceil((r.height - oy) / px - 1e-6) : Math.round(r.height / px));
  if (pc) { const key = [W, H, px, ox, oy].join(); if (cv._css !== key) { cv._css = key; const st = $('#stage').style; st.setProperty('--cw', W * px + 'px'); st.setProperty('--ch', H * px + 'px'); st.setProperty('--cx', ox + 'px'); st.setProperty('--cy', oy + 'px'); LAY = null } }
  let s = cv._s;
  if (!s || s.W !== W || s.H !== H || s.px !== px) {
    cv.width = W; cv.height = H;
    const prevFull = s && s.fullH;
    const ctx = cv.getContext('2d');
    s = cv._s = { W, H, ctx, img: ctx.createImageData(W, H), ids: new Int16Array(W * H), sh: new Float32Array(W * H), mi: new Int32Array(W * H), cl: new Uint8Array(W * H), px, fresh: true, rv: 0 };
    padIds(s, s0Pad);   /* [framework] the padded id buffer (s.idp, PW x PH round the screen); see "the id raster" below */
    s.bg = new Uint8Array(W * H * 3); spaceBg(s, null);
    s.fullH = kbOpen && prevFull ? prevFull : H;
  }
  return s;
}
/* [framework] the id raster is kept PAD pixels wider than the screen on every side (s.idp, PW x PH; s.ids is its
   W x H centre). PAD = the scene's reach + HEAL_MAX + 2 (scene.js KM_SCENE.padFor), so the coast distance of
   every screen pixel is the same wherever the window is. A new pad means a new buffer and a full draw. */
let s0Pad = 8;
function padIds(s, pad) {
  s.PAD = pad; s.PW = s.W + 2 * pad; s.PH = s.H + 2 * pad; s.idp = new Int16Array(s.PW * s.PH).fill(-2); s.fr = null; s.gc = null;
}
/* the dithered space behind a globe, in the theme's two colours (rebuilt only when the theme changes) */
const SPACE = [[5, 10, 20], [11, 26, 52]], RIM = [[120, 180, 240], [60, 110, 190]];
function spaceBg(s, sp) {
  const W = s.W, H = s.H, [a, b] = sp || SPACE; s.bgSp = sp;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) s.bg.set(y / H * 1.15 > bay(x, y) ? a : b, (y * W + x) * 3);
}
const CTXDIM = [0, 0, 0];
/* a surrounding feature's own colour (subway map: boroughs, parks, cemeteries ...), which a theme may replace per kind (th.kc) */
/* A theme's kc colours the surrounding features of the NYC maps by kind, so a theme looks the same on all three maps:
   boro (the subway's boroughs; the neighbourhoods around the historic districts, kind nta), park, cemetery, airport,
   outside (the land outside the city: a feature with no kind, or rural). Without kc, a feature keeps its own colour. */
const KIND_AS = { nta: 'boro', rural: 'outside' };   /* tools/dump_themes.js reads this line, so the checker uses the same mapping */
const fcol = f => { const kc = th.kc; if (kc) { const k = f.kind ? (KIND_AS[f.kind] || f.kind) : 'outside'; if (Object.prototype.hasOwnProperty.call(kc, k)) return kc[k] } return f.col };   /* own keys only: a kind named "constructor" never finds a function */
function colorOf(L, i, st, t, bio) {
  const f = L.feats[i];
  if (!f.req) { const kcl = fcol(f); if (kcl) return kcl; if (bio !== undefined && !th.flat) { const b = BIOME[bio]; CTXDIM[0] = b[0] * .62 + 30; CTXDIM[1] = b[1] * .62 + 30; CTXDIM[2] = b[2] * .62 + 34; return CTXDIM } return th.ctx }
  if (st.vsel === i) return (t / 260 | 0) % 2 ? th.sel : (th.selb || th.sel2);   /* blink: sel / selb (a theme may give the fill its own second colour; the outline stays sel2) */
  if (st.solved.has(f.id)) return th.sol[f.ci ?? i % 6];
  if (st.rev.has(f.id)) return th.rev;
  return bio !== undefined && isWorld(L) && !th.flat ? BIOME[bio] : th.land;
}
/* per-feature colours for one painted frame: colorOf() once per region instead of once per pixel
   (it does Set lookups). kind 0 = fixed colour, 1 = context land dimmed from the biome, 2 = world land biome */
const BIODIM = BIOME.map(b => [b[0] * .62 + 30, b[1] * .62 + 30, b[2] * .62 + 34]);
let FCOL = [], FKIND = new Uint8Array(0);
function featColors(L, st, t, globe, bigR) {
  const n = L.feats.length; if (FKIND.length < n) FKIND = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const f = L.feats[i];
    if (!f.req) { const kcl = fcol(f); if (kcl) { FKIND[i] = 0; FCOL[i] = kcl } else if (globe && !th.flat) FKIND[i] = 1; else { FKIND[i] = 0; FCOL[i] = th.ctx } continue }
    if (st.vsel === i || st.solved.has(f.id) || st.rev.has(f.id) || !(globe && isWorld(L)) || th.flat) { FKIND[i] = 0; FCOL[i] = colorOf(L, i, st, t) }
    else if (bigR && f.c) { /* zoomed in: one landscape colour per country (its centre's), so no seams cut a country */ FKIND[i] = 0; FCOL[i] = BIOME[f.bc ?? (f.bc = biomeAt(f.c[1], f.c[0]))] }
    else FKIND[i] = 2;
  }
}
/* [framework] the scene drawn now (a theme brings its own) and what it is told (scene.js, docs/background_framework.md 4.2 E7) */
const artNow = () => (th.arts && th.arts[artKey]) || artKey;
function sceneCtx(s, L, t, globe, key, mox, moy, st) {
  const v = P && P.view, play = !!(P && !P.preview);
  return { d: s.img.data, ids: s.ids, sh: s.sh, W: s.W, H: s.H, t, globe, view: v, theme: th, feats: L.feats, L, key, mox, moy,
    k: !globe && v && v.s ? v.s * v.z : 0, idp: s.idp, PW: s.PW, PH: s.PH, PAD: s.PAD, rv: s.rv, home: P ? (globe ? homeView(L) : P.home || homeView(L)) : null,   /* flat maps: the view the game was opened at (P.home), so the frame props show there */
    playing: play, preview: !!(P && P.preview), sel: st && st.vsel >= 0 ? st.vsel : -1,   /* the selected place (index into feats): a veil keeps clear of it */
    animate: () => { if (P) P.redraw = P.anim = true }, css: 1 / s.px,
    top: s.top || 0, right: Math.ceil(((play ? lay().zoomW + 14 : 64) * UI) / s.px), left: play ? 0 : Math.ceil(64 * UI / s.px),
    bottom: Math.ceil(play ? visDockG(s) : 0), dock: Math.ceil(play ? dockG(s) : 0) };   /* bottom: the panel as it shows now, with the keyboard when it is up; dock: without the keyboard */
}
function paint(s, st, L, t, globe) {
  const { W, H, img, ids, sh, bg } = s, d = img.data, oc = th.oc, bd = th.bord, ft = REDUCED ? 0 : t / 350 | 0, bigR = globe && P && P.view && P.view.R > .6 * Math.min(W, H);
  if ((s.bgSp || null) !== (th.sp || null)) spaceBg(s, th.sp || null);
  const rim = th.rim || RIM, rA = rim[0], rB = rim[1];
  featColors(L, st, t, globe, bigR); const FC = FCOL, FK = FKIND, bio = L.bio, mi = s.mi, nb = L.hasFar ? L.nb : null;
  const mox = !globe && s.fr ? s.fr.mox : 0, moy = !globe && s.fr ? s.fr.moy : 0;   /* [framework] map pixel of screen (0, 0) */
  if (globe && st.preview && isWorld(L) && !th.flat) paintHome(s, FK, FC, bio, rA, rB);
  else for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, o = i * 4, id = ids[i]; let c, f = 1;
    if (id === -2) { const g = sh[i]; if (g > 0) { if (g > .5) { d[o] = rA[0]; d[o + 1] = rA[1]; d[o + 2] = rA[2] } else { d[o] = rB[0]; d[o + 1] = rB[1]; d[o + 2] = rB[2] } } else { const b = i * 3; d[o] = bg[b]; d[o + 1] = bg[b + 1]; d[o + 2] = bg[b + 2] } d[o + 3] = 255; continue }
    let band; if (globe) { const q = sh[i] + (bigR ? 0 : (bay(x, y) - .5) * .08); band = q > .55 ? 0 : q > .2 ? 1 : 2; if (bigR && band === 2) band = 1 } else { const X = x + mox, Y = y + moy; band = (((X * 7 + Y * 13 + ft) % 113) + 113) % 113 === 0 ? 0 : bay(X, Y) > .82 ? 2 : 1 }   /* flat maps: the water texture is fixed to the map */
    if (id < 0) c = oc[band];
    else {
      const kd = FK[id]; c = kd === 0 ? FC[id] : kd === 1 ? BIODIM[bio[mi[i]]] : BIOME[bio[mi[i]]]; if (globe) f = kd === 0 ? (band === 0 ? 1.04 : band === 1 ? .96 : .88) : band === 0 ? 1.04 : band === 1 ? .86 : .68;
      const r = x < W - 1 ? ids[i + 1] : id, b = y < H - 1 ? ids[i + W] : id, l = x > 0 ? ids[i - 1] : id, u = y > 0 ? ids[i - W] : id;
      let edge = (r !== id && r !== -2) || (b !== id && b !== -2) || l === -1 || u === -1 || (bigR && ((l !== id && l >= 0) || (u !== id && u >= 0)));
      if (edge && nb && nb[id]) { const a = nb[id]; edge = (r !== id && r !== -2 && !(r >= 0 && nb[r] && (a | nb[r]) === 3)) || (b !== id && b !== -2 && !(b >= 0 && nb[b] && (a | nb[b]) === 3)) || l === -1 || u === -1 }
      if (id === st.vsel && (edge || l !== id || u !== id)) { c = th.sel2; f = 1 } else if (edge) f *= bd;
    }
    let r0 = c[0] * f, g0 = c[1] * f, b0 = c[2] * f;
    if (globe && s.cl[i]) { const a = s.cl[i] === 2 ? .7 : .38; r0 += (250 - r0) * a; g0 += (252 - g0) * a; b0 += (255 - b0) * a }
    d[o] = r0; d[o + 1] = g0; d[o + 2] = b0; d[o + 3] = 255;
  }
  const key = artNow(), art = window.KM_ART && KM_ART[key];   /* a theme brings its own scene */
  if (window.KM_SCENE) KM_SCENE.frames = [];   /* no scene, no frame props for the labels to keep off */
  if (art && art.deco) { try { art.deco(sceneCtx(s, L, t, globe, key, mox, moy, st)) } catch (e) { if (!window.__artErr) { window.__artErr = 1; console.error('art', e && e.stack) } } s.ctx.putImageData(img, 0, 0); return }
  s.ctx.putImageData(img, 0, 0);
}
/* The home globe (Blue Marble) in a fixed palette: 16 colours with the rim and the heart. The light in hard bands and one
   hue-shifted colour per material and band (style guide: at most 16 colours, no dither on moving art; ramps from the
   hero reviews 2026-12-05). Ocean: a hard-edged specular at 10 o'clock (the rim's own blue), then lit, mid and shadow;
   shallow shelves one step lighter (never up to the specular's colour, so an islet never reads as a star). Land: its
   material's ramp from the biome's first step, coasts one step darker (no country borders at home); islets under 3 px
   and lone ice pixels are left out (specks read as stars). Clouds: white with a grey lower edge in the lit band, grey
   in the mid band, none in the shadow band (globeIds). */
const hx = h => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
const HG = { oc: ['3c6ebe', '183e6e', '12285a', '0e1840'].map(hx), green: ['8ab050', '4e8a4a', '2a6040', '183a38'].map(hx), sand: ['e8cc86', 'c9a66a', '8e6a58', '5a4048'].map(hx), ice: ['f2f5fa', 'b8c8dc'].map(hx) };
/* per biome (BIOME order: ice, tundra, taiga, temperate, tropical, desert, steppe, highland): [ramp, first step] */
const HMAT = [[HG.ice, 0], [HG.green, 2], [HG.green, 2], [HG.green, 0], [HG.green, 1], [HG.sand, 0], [HG.sand, 1], [HG.sand, 2]];
const HSPEC = .965;   /* the specular: the ocean within ~15 degrees of the sun's reflection */
/* land pixels of the screen that belong to an islet (a 4-connected piece of land under 3 px), per id raster */
function islets(s) {
  if (s.isv === s.idv && s.isl) return s.isl;
  const { W, H, ids } = s, n = W * H, out = s.isl && s.isl.length === n ? s.isl.fill(0) : new Uint8Array(n), seen = new Uint8Array(n), st = new Int32Array(n);
  for (let i0 = 0; i0 < n; i0++) {
    if (seen[i0] || ids[i0] < 0) continue;
    let sp = 0, cnt = 0; st[sp++] = i0; seen[i0] = 1; const list = [];
    while (sp) { const i = st[--sp]; cnt++; if (cnt <= 3) list.push(i); const x = i % W;
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < n && !seen[j] && ids[j] >= 0) { seen[j] = 1; st[sp++] = j } }
    if (cnt < 3) for (const i of list) out[i] = 1;
  }
  s.isv = s.idv; return (s.isl = out);
}
function paintHome(s, FK, FC, bio, rA, rB) {
  const { W, H, ids, sh, bg, cl, mi } = s, d = s.img.data, OC = HG.oc, ICE = HG.ice, isl = islets(s), ice = i => ids[i] >= 0 && FK[ids[i]] !== 0 && bio[mi[i]] === 0;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    const o = i * 4, id = ids[i]; let c; d[o + 3] = 255;
    if (id === -2) { const g = sh[i]; if (g > 0) c = g > .5 ? rA : rB; else { const b = i * 3; d[o] = bg[b]; d[o + 1] = bg[b + 1]; d[o + 2] = bg[b + 2]; continue } }
    else {
      const g = sh[i], band = g > .55 ? 0 : g > .2 ? 1 : 2;
      if (cl[i]) c = ICE[band > 0 || (y < H - 1 && !cl[i + W]) ? 1 : 0];
      else if (id === -1 || isl[i]) { let k = g > HSPEC ? 0 : band + 1; if (k > 1 && ((x > 0 && ids[i - 1] >= 0) || (x < W - 1 && ids[i + 1] >= 0) || (y > 0 && ids[i - W] >= 0) || (y < H - 1 && ids[i + W] >= 0))) k--; c = OC[k] }
      else {
        const kd = FK[id];
        if (kd === 0) c = FC[id];
        else {
          let b = bio[mi[i]]; if (b === 0 && (x > 0 && ice(i - 1)) + (x < W - 1 && ice(i + 1)) + (y > 0 && ice(i - W)) + (y < H - 1 && ice(i + W)) < 2) b = 1;   /* a lone ice pixel: the tundra round it */
          const [rp, off] = HMAT[b], n = rp.length, coast = (x > 0 && ids[i - 1] === -1) || (x < W - 1 && ids[i + 1] === -1) || (y > 0 && ids[i - W] === -1) || (y < H - 1 && ids[i + W] === -1);
          c = rp[Math.min(n - 1, off + (n === 2 ? +(band === 2) : band) + (coast ? 1 : 0) + (kd === 1 ? 1 : 0))];
        }
      }
    }
    d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2];
  }
}
/* fast asin (table + linear steps, exact near the poles) and atan2 (polynomial, error ~1e-5 rad) for the globe */
const ASN = 8192, ASIN_T = (() => { const t = new Float32Array(ASN + 1); for (let i = 0; i <= ASN; i++) t[i] = Math.asin(i / ASN * 2 - 1); return t })();
const fasin = a => { if (a > .97 || a < -.97) return Math.asin(a > 1 ? 1 : a < -1 ? -1 : a); const f = (a + 1) * ASN / 2, i = f | 0; return ASIN_T[i] + (ASIN_T[i + 1] - ASIN_T[i]) * (f - i) };
const fatan2 = (y, x) => { const ax = x < 0 ? -x : x, ay = y < 0 ? -y : y, mx = ax > ay ? ax : ay; if (mx === 0) return 0; const a = (ax < ay ? ax : ay) / mx, q = a * a;
  let r = a * (.9998660 + q * (-.3302995 + q * (.1801410 + q * (-.0851330 + q * .0208351)))); if (ay > ax) r = 1.5707963267948966 - r; if (x < 0) r = 3.141592653589793 - r; return y < 0 ? -r : r };
function globeIds(s, L, g, t) {
  const { W, H, ids, sh, mi, cl } = s, clouds = g.clouds && t !== undefined, R = g.R, mw = L.mw, mh = L.mh, m = L.idm;
  let c = s.gc;
  const oy = g.oy || 0;
  if (!c || c.R !== R || c.phi !== g.phi || c.mh !== mh || c.oy !== oy) {
    /* the inverse projection depends only on R and phi, so cache it: spinning (lam) then costs one lookup per pixel.
       The per-pixel geometry (dx, dy, z and the shading) depends only on R, so a tilt or zoom-free drag reuses it;
       asin comes from a table and atan2 from a fast polynomial (both far finer than one map texel) */
    const geo = c && c.R === R && c.oy === oy && c.W === W && c.H === H ? c.geo : null;
    c = s.gc = { R, phi: g.phi, mh, oy, W, H, lam: NaN, L: null, cl: true, v: c ? c.v : new Int32Array(W * H), dl: c ? c.dl : new Float32Array(W * H), la: c ? c.la : new Float32Array(W * H), geo };
    const n = W * H;
    if (!c.geo) {
      const G = c.geo = { dx: new Float32Array(n), dy: new Float32Array(n), z: new Float32Array(n), sh: new Float32Array(n) };
      const cx = W / 2, cy = H / 2 + oy, Lx = -.45, Ly = .5, Lz = .74, rim = (1 + 2.2 / R) ** 2, rim2 = (1 + 1 / R) ** 2;
      for (let y = 0; y < H; y++) {
        const dy = -(y + .5 - cy) / R;
        for (let x = 0; x < W; x++) {
          const i = y * W + x, dx = (x + .5 - cx) / R, r2 = dx * dx + dy * dy;
          G.dx[i] = dx; G.dy[i] = dy;
          if (r2 > 1) { G.z[i] = -1; const an = Math.atan2(dy, dx) / RAD; G.sh[i] = r2 < rim ? (r2 < rim2 && !(an > -105 && an < 0) ? 1 : .3) : 0; continue }   /* the inner bright band only on the lit side: dimmed from about 3:00 to 6:30, round the anti-sun point */
          const z = Math.sqrt(1 - r2); G.z[i] = z; G.sh[i] = dx * Lx + dy * Ly + z * Lz;
        }
      }
    }
    const G = c.geo, GX = G.dx, GY = G.dy, GZ = G.z, sp = Math.sin(g.phi * RAD), cp = Math.cos(g.phi * RAD), V = c.v, DL = c.dl, LA = c.la, mhm = mh - 1;
    sh.set(G.sh);
    for (let i = 0; i < n; i++) {
      const z = GZ[i]; if (z < 0) { V[i] = -1; continue }
      const dx = GX[i], dy = GY[i], a = z * sp + dy * cp, la = fasin(a);
      let v = (90 - la / RAD) / 180 * mh | 0; if (v > mhm) v = mhm; if (v < 0) v = 0;
      V[i] = v; DL[i] = fatan2(dx, z * cp - dy * sp) / RAD + 180; LA[i] = la < 0 ? -la : la;
    }
  } else if (!clouds && !c.cl && c.lam === g.lam && c.L === L) return;   /* nothing moved: ids are still valid */
  const moved = c.lam !== g.lam || c.L !== L || !c.pad;
  c.lam = g.lam; c.L = L; c.cl = clouds; s.idv = (s.idv || 0) + 1;
  const V = c.v, DL = c.dl, LA = c.la, GZ = c.geo.z, lam = g.lam, cw = CLOUD.W, chh = CLOUD.H, drift = (((g.cdrift || 0) / 360) % 1 + 1) % 1;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    const v = V[i]; if (v < 0) { ids[i] = -2; continue }
    let lo = (DL[i] + lam) % 360; if (lo < 0) lo += 360;
    let u = lo / 360 * mw | 0; if (u >= mw) u = mw - 1;
    const mix = v * mw + u; ids[i] = m[mix]; mi[i] = mix;
    if (clouds && GZ[i] > .12 && sh[i] > .2) { /* bilinear sample, hard edge: fixed to the surface, drifting east; thinning toward the limb (no bars standing up there); none in the shadow band */
      const fx = ((u / mw - drift + 1) % 1) * cw, fy = Math.min(chh - 1.001, v / mh * chh), x0 = fx | 0, y0 = fy | 0, x1 = (x0 + 1) % cw, y1 = y0 + 1, ax = fx - x0, ay = fy - y0, A = CLOUD.a;
      const q = (A[y0 * cw + x0] * (1 - ax) + A[y0 * cw + x1] * ax) * (1 - ay) + (A[y1 * cw + x0] * (1 - ax) + A[y1 * cw + x1] * ax) * ay - LA[i] * .08;
      cl[i] = q > .77 + Math.max(0, .45 - GZ[i]) * .7 ? 1 : 0 } else cl[i] = 0;
  }
  if (clouds) cloudClean(s);
  if (moved) { globePad(s, L, g); c.pad = true }   /* clouds alone do not change the ids */
}
/* clouds as puffs, not crumbs or shards: twice drop pixels without a cloud neighbour both across and up or down, then
   pieces under 6 px or 1 px wide or tall, and cut a piece's lower rows so it is at most twice as tall as wide (and 8 px) */
function cloudClean(s) {
  const { W, cl } = s, n = cl.length, k = s.ck && s.ck.length === n ? s.ck : (s.ck = new Uint8Array(n)), st = s.cst || (s.cst = new Int32Array(n));
  for (let round = 0; round < 2; round++) {   /* the second round tidies what the height cap cut */
    for (let pass = 0; pass < 2; pass++) { k.set(cl); for (let i = 0; i < n; i++) if (k[i]) { const x = i % W; if (!((x > 0 && k[i - 1]) || (x < W - 1 && k[i + 1])) || !((i >= W && k[i - W]) || (i < n - W && k[i + W]))) cl[i] = 0 } }   /* a pixel needs a cloud neighbour across and one up or down: no 1 px bars, tails or specks */
    k.fill(0);
    for (let i0 = 0; i0 < n; i0++) {
      if (!cl[i0] || k[i0]) continue;
      let sp = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; const list = []; st[sp++] = i0; k[i0] = 1;
      while (sp) { const i = st[--sp], x = i % W, y = i / W | 0; list.push(i); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < n && cl[j] && !k[j]) { k[j] = 1; st[sp++] = j } }
      const w = x1 - x0 + 1, h = y1 - y0 + 1;
      if (list.length < 6 || w < 2 || h < 2) { for (const i of list) cl[i] = 0; continue }
      const ymax = y0 + Math.min(2 * w, 8); if (!round && y1 >= ymax) for (const i of list) if ((i / W | 0) >= ymax) cl[i] = 0;
    }
  }
}
/* [framework] the padded id buffer of a globe: the screen's ids in the middle, the ring of PAD pixels round it
   projected directly (all space, at once, while the disc is inside the screen) */
function globePad(s, L, g) {
  const { W, H, PW, PH, PAD: P, idp, ids } = s, R = g.R, cx = W / 2, cy = H / 2 + (g.oy || 0), mw = L.mw, mh = L.mh, m = L.idm;
  const inside = cx - R > 1 && cx + R < W - 1 && cy - R > 1 && cy + R < H - 1, sp = Math.sin(g.phi * RAD), cp = Math.cos(g.phi * RAD);
  for (let y = 0; y < PH; y++) {
    const sy = y - P, row = y * PW;
    if (sy >= 0 && sy < H) { idp.set(ids.subarray(sy * W, sy * W + W), row + P); if (inside) { idp.fill(-2, row, row + P); idp.fill(-2, row + P + W, row + PW) } else for (const [a, b] of [[0, P], [P + W, PW]]) for (let x = a; x < b; x++) idp[row + x] = gid(x - P, sy); continue }
    if (inside) { idp.fill(-2, row, row + PW); continue }
    for (let x = 0; x < PW; x++) idp[row + x] = gid(x - P, sy);
  }
  s.rv = ++RVN;
  function gid(x, y) {
    const dx = (x + .5 - cx) / R, dy = -(y + .5 - cy) / R, r2 = dx * dx + dy * dy; if (r2 > 1) return -2;
    const z = Math.sqrt(1 - r2), la = fasin(z * sp + dy * cp); let v = (90 - la / RAD) / 180 * mh | 0; if (v > mh - 1) v = mh - 1; if (v < 0) v = 0;
    let lo = (fatan2(dx, z * cp - dy * sp) / RAD + 180 + g.lam) % 360; if (lo < 0) lo += 360; let u = lo / 360 * mw | 0; if (u >= mw) u = mw - 1;
    return m[v * mw + u];
  }
}
/* ---------- the id raster (flat maps) ----------   [framework: docs/background_framework.md, section 4.2]
   CANONICAL RASTER. At scale k (pixels per map unit) the map has one raster: pixel (X, Y) covers the map square
   [X, X+1) x [Y, Y+1) / k. The screen is always a whole-pixel window onto it: screen (x, y) = canonical
   (x + mox, y + moy), with mox = round(v.cx * k - W / 2). update() snaps the view to that lattice, so a pan is an
   exact shift of the raster, and rasterWin() gives the same pixels for any window (screen, strip, mask tile).
   The buffer is padded by s.PAD on every side (s.idp, PW x PH); s.ids is its W x H centre. The pad is what makes
   the coast-distance field (and anything else that looks at neighbours) independent of where the window is.
   Path geometry is kept relative to L.o so that device coordinates stay small (float32 inside the canvas). */
const ringsPath = (polys, o, path = new Path2D()) => { const ox = o ? o[0] : 0, oy = o ? o[1] : 0; for (const p of polys) for (const r of p) { path.moveTo(r[0] - ox, r[1] - oy); for (let j = 2; j < r.length; j += 2) path.lineTo(r[j] - ox, r[j + 1] - oy); path.closePath() } return path };
const RSC = { cv: null, x: null };
/* ids (and optionally alpha) of the canonical raster window [X0, X0+w) x [Y0, Y0+h) at scale k. Pixels within
   HEAL_MAX of the window edge can differ from a larger window's (healing looks at neighbours); callers that need
   exact values ask for HEAL_MAX more on every side. cx: an optional context to draw with (the screen's own). */
function rasterWin(L, k, X0, Y0, w, h, out, alphaOut, cx) {
  let x = cx;
  if (!x) { if (!RSC.cv) { RSC.cv = document.createElement('canvas'); RSC.x = RSC.cv.getContext('2d', { willReadFrequently: true }) } if (RSC.cv.width < w || RSC.cv.height < h) { RSC.cv.width = Math.max(RSC.cv.width, w); RSC.cv.height = Math.max(RSC.cv.height, h) } x = RSC.x }
  const o = L.o || (L.o = [L.b[0], L.b[1]]), tx = o[0] * k - X0, ty = o[1] * k - Y0;
  x.setTransform(1, 0, 0, 1, 0, 0); x.save(); x.beginPath(); x.rect(0, 0, w, h); x.clip(); x.clearRect(0, 0, w, h);
  x.setTransform(k, 0, 0, k, tx, ty);
  const vx0 = X0 / k, vx1 = (X0 + w) / k, vy0 = Y0 / k, vy1 = (Y0 + h) / k, e = 1 / k;
  for (const f of L.feats) {
    const b = f.bb; if (b[2] < vx0 - e || b[0] > vx1 + e || b[3] < vy0 - e || b[1] > vy1 + e) continue;
    x.fillStyle = code(f.i + 1);
    x.fill(f.path || (f.path = ringsPath(f.pp, o)), 'evenodd');   /* Path2D built once per feature, reused on every pan/zoom */
  }
  if (L.wp.length) {
    if (!L.wpath) { L.wpath = new Path2D(); for (const wq of L.wp) ringsPath(wq, o, L.wpath) }
    x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000';
    x.fill(L.wpath, 'evenodd'); x.globalCompositeOperation = 'source-over';
  }
  x.restore();
  const d = x.getImageData(0, 0, w, h).data, n = L.feats.length, m = out || new Int16Array(w * h);
  for (let i = 0; i < w * h; i++) m[i] = dec(d, i * 4, n);
  healSeams(m, d, w, h);
  for (let q = 0; q < THIN_PASSES; q++) thinLand(L, k, X0, Y0, m, d, w, h, 8);   /* thin land keeps a one-pixel spine (each pass sees what the one before added) */
  if (alphaOut) for (let i = 0; i < w * h; i++) alphaOut[i] = d[i * 4 + 3];
  return m;
}
/* the engine as the decoration framework (scene.js) sees it */
window.KM_ENGINE = { rasterWin, HEAL: () => HEAL_MAX };
let RVN = 0;   /* raster versions are unique across surfaces: a cache keyed by rv can never match a buffer of another size */
const cropIds = s => { const { W, H, PW, PAD: P, ids, idp } = s; for (let y = 0; y < H; y++) { const o = (y + P) * PW + P; ids.set(idp.subarray(o, o + W), y * W) } s.rv = ++RVN; s.idv = (s.idv || 0) + 1 };
function flatIds(s, L, v) {
  const { W, H, PW, PH, PAD: P, idp, sh } = s; s.gc = null;
  if (!s.rc || s.rc.width !== PW || s.rc.height !== PH) { s.rc = document.createElement('canvas'); s.rc.width = PW; s.rc.height = PH; s.rx = s.rc.getContext('2d', { willReadFrequently: true }); s.fr = null }
  const k = v.s * v.z, mox = Math.round(v.cx * k - W / 2), moy = Math.round(v.cy * k - H / 2), fr = s.fr;
  /* same scale: slide the old ids and draw only the strips that came into view. The result is exactly a full draw,
     so nothing is redrawn when the finger lifts. */
  if (fr && fr.L === L && fr.k === k) {
    const dx = fr.mox - mox, dy = fr.moy - moy;
    if (!dx && !dy) return;
    if (Math.abs(dx) < W / 3 && Math.abs(dy) < H / 3) { shiftIds(s, L, k, dx, dy, mox, moy); fr.mox = mox; fr.moy = moy; cropIds(s); return }
  }
  rasterWin(L, k, mox - P, moy - P, PW, PH, idp, null, s.rx);
  sh.fill(0); s.fr = { L, k, mox, moy }; cropIds(s);
}
function shiftIds(s, L, k, dx, dy, mox, moy) {
  const W = s.PW, H = s.PH, ids = s.idp, P = s.PAD, HM = HEAL_MAX + 1, M = 2 * HM;
  /* 1. slide what is still in the buffer (copyWithin is overlap-safe; rows in the order that never overwrites a source) */
  const cw = W - Math.abs(dx), sx0 = Math.max(0, -dx), dx0 = Math.max(0, dx);
  if (dy > 0) { for (let y = H - 1; y >= 0; y--) { const sy = y - dy; if (sy < 0 || cw <= 0) continue; ids.copyWithin(y * W + dx0, sy * W + sx0, sy * W + sx0 + cw) } }
  else for (let y = 0; y < H; y++) { const sy = y - dy; if (sy >= H || cw <= 0) continue; ids.copyWithin(y * W + dx0, sy * W + sx0, sy * W + sx0 + cw) }
  /* 2. each strip that came into view is drawn with M extra pixels into the old area and healed exactly like a full
        draw; the new pixels and the HM old pixels next to them (whose healing saw the old buffer edge) are replaced */
  const R = [];   /* [x0, y0, x1, y1] to draw, [x0, y0, x1, y1] to keep */
  if (dy > 0) R.push([0, 0, W, Math.min(H, dy + M), 0, 0, W, Math.min(H, dy + HM)]); else if (dy < 0) R.push([0, Math.max(0, H + dy - M), W, H, 0, Math.max(0, H + dy - HM), W, H]);
  if (dx > 0) R.push([0, 0, Math.min(W, dx + M), H, 0, 0, Math.min(W, dx + HM), H]); else if (dx < 0) R.push([Math.max(0, W + dx - M), 0, W, H, Math.max(0, W + dx - HM), 0, W, H]);
  for (const [a, b, c, e, ka, kb, kc, ke] of R) {
    const w = c - a, h = e - b; if (w <= 0 || h <= 0) continue;
    const t = rasterWin(L, k, mox - P + a, moy - P + b, w, h);
    for (let y = kb; y < ke; y++) { const o = (y - b) * w + (ka - a); ids.set(t.subarray(o, o + (kc - ka)), y * W + ka) }
  }
}
/* Pixels on a shared border are blended by anti-aliasing and fail the colour check; give them a
   neighbouring region so borders render as dark lines instead of thin "water" seams. */
/* Thin land (docs/thin_land.md). Anti-aliasing gives a pixel that a place only partly covers a colour that fails the
   exact check, so it used to stay water unless it was a seam the heal passes fill. Coast pixels at a point or a bend were
   lost, and land thinner than a pixel (the Rockaway peninsula, barrier islands, narrow necks) broke into pieces.
   The colour of such a pixel is still the place's own code, un-premultiplied (off by up to about 255 / alpha per
   channel): edgeId finds the one place whose code is that close and whose box holds the pixel.
   lo = 128 (before healing): a pixel at least half covered by one place against water becomes that place, like a pixel
     covered by two places becomes one of them (the majority rule; coasts neither grow nor erode).
   lo = 8 (after healing): a pixel 3 to 50 % covered (or less, when the land round it is all one place, which then owns
     it) becomes land only where it is a bridge: its eight neighbours hold
     two or more separate runs of pixels that are the same place, a place bordering it in the data, or such part-covered
     pixels themselves (a stronger one, or as strong and earlier). A one-pixel-wide spine so goes along any strip thinner
     than a pixel; an ordinary coast (its band of part-covered pixels has land on the inside) never grows; a real channel
     between two places that do not border each other is never closed.
   Each step looks one pixel round (HEAL_MAX counts it), so a window, a strip and a mask tile still agree. */
function edgeId(L, d, o, a, n, mx, my, e) {
  const r = d[o], g = d[o + 1], b = d[o + 2], t = Math.min(40, Math.ceil(255 / a) + 1), gm = n >> 8; let got = -1;
  for (let G = Math.max(0, g - t), G1 = Math.min(gm, g + t); G <= G1; G++) for (let R = Math.max(0, r - t), R1 = Math.min(255, r + t); R <= R1; R++) {
    const c = R + (G << 8); if (c < 1 || c > n) continue;
    let db = Math.abs(((R * 31 + G * 97 + 11) & 255) - b); if (db > 128) db = 256 - db; if (db > t) continue;
    const bb = L.feats[c - 1].bb; if (mx < bb[0] - e || mx > bb[2] + e || my < bb[1] - e || my > bb[3] + e) continue;
    if (got >= 0) return -1; got = c - 1;
  }
  return got;
}
/* which places share a border (vertices that meet), over every feature of a flat map, built once: a Set of i * 65536 + j */
function featAdj(L) {
  if (L.adj) return L.adj; const adj = new Set(), cell = new Map(); let x0 = 1e9, x1 = -1e9;
  for (const f of L.feats) if (f.bb) { x0 = Math.min(x0, f.bb[0]); x1 = Math.max(x1, f.bb[2]) }
  const eps = Math.max(1e-6, (x1 - x0 || 1) / 20000);
  for (const f of L.feats) for (const p of f.pp || []) for (const r of p) for (let j = 0; j < r.length; j += 2) { const q = Math.round(r[j] / eps) + ',' + Math.round(r[j + 1] / eps); let a = cell.get(q); if (!a) cell.set(q, a = new Set()); a.add(f.i) }
  for (const [q, a] of cell) { const [i, j] = q.split(',').map(Number), here = [...a]; for (const [di, dj] of [[0, 0], [1, 0], [0, 1], [1, 1], [1, -1]]) { const b = di || dj ? cell.get((i + di) + ',' + (j + dj)) : a; if (!b) continue; for (const u of here) for (const v of b) if (u !== v) { adj.add(u * 65536 + v); adj.add(v * 65536 + u) } } }
  return (L.adj = adj);
}
function thinLand(L, k, X0, Y0, m, d, W, H, lo) {
  if (L.kind === 'globe' || !L.feats.length) return;
  const n = L.feats.length, e = 1.5 / k, own = new Int16Array(W * H).fill(-1); let any = false;
  for (let i = 0, N = W * H; i < N; i++) { if (m[i] >= 0) continue; const a = d[i * 4 + 3]; if (!a || a === 255) continue;
    let f = -1;
    if (a >= lo) f = edgeId(L, d, i * 4, a, n, (X0 + i % W + .5) / k, (Y0 + (i / W | 0) + .5) / k, e);
    else {   /* too faint to read its colour: the one place on the land round it, if there is just one */
      const x = i % W, y = i / W | 0; for (let dy = -1; dy <= 1 && f !== -2; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const v = m[yy * W + xx]; if (v < 0 || v === f) continue; if (f >= 0) { f = -2; break } f = v } }
    if (f >= 0) { own[i] = f; any = true } }
  if (!any) return;
  const fix = [];
  if (lo === 128) {   /* the place must be one of the pixel's eight neighbours, or the pixel has no land round it */
    for (let i = 0, N = W * H; i < N; i++) { const f = own[i]; if (f < 0) continue; const x = i % W, y = i / W | 0; let land = false, ok = false;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const v = m[yy * W + xx]; if (v >= 0) { land = true; if (v === f) ok = true } }
      if (ok || !land) fix.push(i, f) }
  } else {
    const adj = featAdj(L), al = i => d[i * 4 + 3];
    for (let i = 0, N = W * H; i < N; i++) { const f = own[i]; if (f < 0) continue; const x = i % W, y = i / W | 0, ai = al(i);
      const on = (xx, yy) => { if (xx < 0 || yy < 0 || xx >= W || yy >= H) return false; const q = yy * W + xx, v = m[q];
        if (v >= 0) return v === f || adj.has(f * 65536 + v);
        const g = own[q]; if (g < 0 || (g !== f && !adj.has(f * 65536 + g))) return false; const aq = al(q); return aq > ai || (aq === ai && q < i) };
      /* runs of present pixels round the eight neighbours: two or more, and this pixel joins them */
      const ring = [on(x, y - 1), on(x + 1, y - 1), on(x + 1, y), on(x + 1, y + 1), on(x, y + 1), on(x - 1, y + 1), on(x - 1, y), on(x - 1, y - 1)];
      let runs = 0; for (let s = 0; s < 8; s++) if (ring[s] && !ring[(s + 7) % 8]) runs++;
      if (runs >= 2) fix.push(i, f) }
  }
  for (let q = 0; q < fix.length; q += 2) m[fix[q]] = fix[q + 1];
}
function healSeams(m, d, W, H) {   /* the same passes as healRows, over the seam candidates only (they never change: water with alpha >= 128) */
  let cand = [], fix = []; for (let i = 0, n = W * H; i < n; i++) if (m[i] < 0 && d[i * 4 + 3] >= 128) cand.push(i);
  for (let pass = 0; pass < HEAL_PASSES && cand.length; pass++) {
    fix.length = 0;
    for (const i of cand) { const v = healPick(m, i, i % W, (i / W) | 0, W, H); if (v >= 0) fix.push(i, v) }
    for (let k = 0; k < fix.length; k += 2) m[fix[k]] = fix[k + 1];
    if (!fix.length && pass) break;
    if (fix.length) cand = cand.filter(i => m[i] < 0);
  }
}
/* the neighbour a seam pixel takes: the most common of its four (the first of them on a tie), if two or more are land */
function healPick(m, i, x, y, W, H) {
  const c0 = x > 0 ? m[i - 1] : -1, c1 = x < W - 1 ? m[i + 1] : -1, c2 = y > 0 ? m[i - W] : -1, c3 = y < H - 1 ? m[i + W] : -1;
  if ((c0 >= 0) + (c1 >= 0) + (c2 >= 0) + (c3 >= 0) < 2) return -1;
  let v = -1, best = 1, n;
  if (c0 >= 0) { n = 1 + (c0 === c1) + (c0 === c2) + (c0 === c3); if (n > best || v < 0) { best = n; v = c0 } }
  if (c1 >= 0) { n = (c1 === c0) + 1 + (c1 === c2) + (c1 === c3); if (n > best || v < 0) { best = n; v = c1 } }
  if (c2 >= 0) { n = (c2 === c0) + (c2 === c1) + 1 + (c2 === c3); if (n > best || v < 0) { best = n; v = c2 } }
  if (c3 >= 0) { n = (c3 === c0) + (c3 === c1) + (c3 === c2) + 1; if (n > best || v < 0) { best = n; v = c3 } }
  return v;
}
/* Two passes close a border line. Where several places smaller than a pixel meet (the middle of Baguio at the
   whole-city view) the blended patch is wider, so healing goes on while it still finds pixels, up to this many passes;
   only pixels that are mostly land (alpha >= 128) are ever filled, so coasts do not grow. */
const HEAL_PASSES = 6;
/* A spine pixel counts a part-covered neighbour only when that neighbour is stronger, so the spine grows from its weaker
   pixels towards the strongest one: a strip about a pixel wide whose best pixel is all but covered (alpha 254, its colour
   one off, so not exact land) needs three passes. With two, Burias broke at about one zoom in seven (1 px off the
   window was enough to land on one: tools/vt pipeline.thin.phi). */
const THIN_PASSES = 3;
/* how far a pixel of the id raster can depend on its neighbours: the heal passes, plus one for each thinLand pass */
const HEAL_MAX = HEAL_PASSES + THIN_PASSES;
function healRows(m, a, st, W, H, y0, y1) {   /* a: alpha, one value every st bytes (st - 1 = its offset) */
  /* a seam pixel takes the most common of its four neighbours as they were before this pass: filling in place let one
     place's colour run along a whole border between two others (Montana's edge leaking down the Dakotas' border) */
  const fix = [];
  for (let y = y0; y < y1; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (m[i] >= 0 || a[i * st + st - 1] < 128) continue;
    const v = healPick(m, i, x, y, W, H); if (v >= 0) fix.push(i, v);
  }
  for (let k = 0; k < fix.length; k += 2) m[fix[k]] = fix[k + 1];
  return fix.length;
}
function gproj(g, lo, la, W, H) {
  const lam = g.lam * RAD, ph = g.phi * RAD, l = lo * RAD, a = la * RAD, cz = Math.sin(ph) * Math.sin(a) + Math.cos(ph) * Math.cos(a) * Math.cos(l - lam);
  return [W / 2 + g.R * Math.cos(a) * Math.sin(l - lam), H / 2 + (g.oy || 0) - g.R * (Math.cos(ph) * Math.sin(a) - Math.sin(ph) * Math.cos(a) * Math.cos(l - lam)), cz];
}
/* land area in square degrees (east-west scaled by latitude), cached */
function landDeg(f) {
  if (f.ld !== undefined) return f.ld; let a = 0;
  for (const p of f.p || []) { const r = p[0]; if (!r || r.length < 3) continue; let t = 0; const cl = Math.cos(r[0][1] * RAD); for (let j = 0, n = r.length; j < n; j++) { const q = r[j], w = r[(j + 1) % n]; t += q[0] * w[1] - w[0] * q[1] } a += Math.abs(t) / 2 * cl }
  return f.ld = a;
}
/* how many pixels of its own colour each place really shows now: pixels of the id raster that are not border
   (paint() darkens a pixel whose right or lower neighbour differs). Counted, not estimated, so a place that
   drawing lost or reduced to border (a sliver like The Gambia, an island smaller than a texel) keeps its marker */
const TINY_PX = 8;
function idCount(s, L) {
  if (s.cnt && s.cntv === s.idv && s.cntL === L && s.cnt.length === L.feats.length) return s.cnt;
  const n = L.feats.length, c = s.cnt && s.cnt.length === n ? s.cnt.fill(0) : new Int32Array(n), ids = s.ids, W = s.W, N = W * (s.H - 1);
  for (let i = 0; i < N; i++) { const v = ids[i]; if (v >= 0 && v < n && ids[i + 1] === v && ids[i + W] === v) c[v]++ }
  s.cnt = c; s.cntv = s.idv; s.cntL = L; return c;
}
function tinyNow(f, L, s) {
  if (f.pt) return true;
  if (s && s.ids && idCount(s, L)[f.i] < TINY_PX) {
    /* on the globe a big place near the rim is only foreshortened (turn the globe to it): no marker there, only for small ones */
    if (L.kind === 'globe' && !f.mk && f.c && P && P.view.R) { const z = gproj(P.view, f.c[0], f.c[1], s.W, s.H)[2]; if (z < .6) return false }
    return true;
  }
  if (!f.mk) return false;   /* a place that is only a candidate (L.marks) needs a marker only while it is drawn too small */
  if (L.kind === 'globe') {
    const R = P.view.R || 1, w = (f.wdeg || 0) * RAD * R * Math.cos((f.c ? f.c[1] : 0) * RAD), h = (f.hdeg || 0) * RAD * R; if (w * h < 9 && Math.max(w, h) < 5) return true;
    /* island nations spread over a lot of ocean (Fiji, Vanuatu, the Solomons) have a big outline box but little land:
       judge them by their land, so they keep a marker until the land itself is easy to see */
    const a = landDeg(f), px = a * (RAD * R) ** 2; return a < .12 * Math.max(1e-6, (f.wdeg || 0) * Math.cos((f.c ? f.c[1] : 0) * RAD) * (f.hdeg || 0)) && px < 60;
  }
  const k = P.view.s * P.view.z, bba = (f.bb[2] - f.bb[0]) * (f.bb[3] - f.bb[1]); if (bba * k * k < 9) return true;
  const a = landPx(f); return a < .2 * bba && a * k * k < 60;   /* island provinces spread over sea (Sulu, Tawi-Tawi): judge by land */
}
/* land area of a flat-map place in map units (projected), cached */
function landPx(f) {
  if (f.lp !== undefined) return f.lp; let a = 0;
  for (const p of f.pp || []) { const r = p[0]; if (!r || r.length < 6) continue; let t = 0; for (let j = 0, n = r.length; j < n; j += 2) { const k2 = (j + 2) % n; t += r[j] * r[k2 + 1] - r[k2] * r[j + 1] } a += Math.abs(t) / 2 }
  return f.lp = a;
}
function drawMarks(s, L, g, st, t) {
  const c = s.ctx, left = L.req.length - st.solved.size - st.rev.size, few = left > 0 && left <= 5;
  const tiny = L.marks.filter(f => tinyNow(f, L, s));
  const list = few ? tiny.concat(L.req.filter(f => !tiny.includes(f) && f.c && !st.solved.has(f.id) && !st.rev.has(f.id))) : tiny;
  const isDone = f => st.solved.has(f.id) || st.rev.has(f.id), rank = f => st.vsel === f.i ? 0 : isDone(f) ? 2 : 1;
  /* markers never pile up into ladders: a marker that would overlap one already drawn is skipped
     (its place stays tappable, and "Find one I missed" still finds it); zooming in separates them */
  const boxes = [], hit = (x0, y0, x1, y1) => boxes.some(b => x0 <= b[2] && x1 >= b[0] && y0 <= b[3] && y1 >= b[1]);
  const R0 = L.kind === 'globe' && L.key !== 'usc' ? 1 : 2;   /* capitals are all markers: a bit bigger */
  s.mkOn = new Map(); s.mkXY = []; s.mkR = R0;   /* what is on screen: place index -> 1 drawn, 2 under another marker (read by the ?dbg probe) */
  for (const f of list.slice().sort((a, b) => rank(a) - rank(b))) {
    const [x, y, z] = markXY(f, s); if (z < .1) continue;
    const X = Math.round(x), Y = Math.round(y), done = isDone(f), sel = st.vsel === f.i, r = sel ? R0 + 1 + ((t / 260 | 0) % 2) : R0;
    if (!sel && hit(X - r - 1, Y - r - 1, X + r + 1, Y + r + 1)) { s.mkOn.set(f.i, 2); s.mkXY.push([X, Y, f.i]); continue }
    s.mkOn.set(f.i, 1); s.mkXY.push([X, Y, f.i]);
    boxes.push([X - r - 1, Y - r - 1, X + r + 1, Y + r + 1]);
    if (done) { /* a named tiny place stays a coloured square as big as its marker was (the payoff), with a dark outline */ const col = st.solved.has(f.id) ? th.sol[f.ci ?? f.i % 6] : th.rev; c.fillStyle = 'rgb(30,20,15)'; c.fillRect(X - r - 1, Y - r - 1, 2 * r + 3, 2 * r + 3); c.fillStyle = `rgb(${col})`; c.fillRect(X - r, Y - r, 2 * r + 1, 2 * r + 1); continue }
    c.fillStyle = 'rgba(20,14,24,.85)'; /* dark ring so the marker reads on any background */
    c.fillRect(X - r - 1, Y - r - 1, 2 * r + 3, 1); c.fillRect(X - r - 1, Y + r + 1, 2 * r + 3, 1); c.fillRect(X - r - 1, Y - r - 1, 1, 2 * r + 3); c.fillRect(X + r + 1, Y - r - 1, 1, 2 * r + 3);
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

/* ---------- labels (solved places and neighbours, drawn crisp over the pixels) ----------
   A full redraw places every label (measure, collide, stroke, fill). While the map moves that only
   happens every 120 ms, so in between labelsFast() moves the labels already placed with the map:
   each one is copied out of a snapshot of the last full redraw to where its anchor is now. Text never
   scales and the pixels are the same; the full redraw runs again as soon as the map settles. */
let LC = null;                                    /* last full redraw: items + the view it was drawn at */
const TW = new Map();                             /* measured text widths by font + text */
let twOk = false;
const fontsOk = () => { try { return document.fonts.check('16px "Jersey 10"') } catch (e) { return false } };
/* map label size, per kind of screen and viewing distance, snapped so the pixel font stays sharp:
   about 12.5 px on 3x phones, 14 on 2x phones and iPads, 18.7 on laptops and monitors, 23 on 5K */
function lblFont() {
  const dpr = window.devicePixelRatio || 1, m = Math.min(innerWidth, innerHeight), fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
  const T = fine ? (m >= 1000 ? 22 : 19) : (m >= 600 ? 15 : 13), step = dpr < 2 ? 1 : 2, n = Math.max(1, Math.round(T * dpr * step / 18.667));
  return 18.667 * n / (dpr * step);
}
window.KM_LBLFONT = lblFont;
if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { TW.clear(); twOk = false; if (P) { P.lblDirty = true; wake() } });
/* a 2D context wrapper that remembers the last font and caches measureText widths (once the pixel font is in) */
function textCtx(c) {
  let font = '';
  return {
    setFont(f) { if (f !== font) { c.font = font = f } },
    width(txt) {
      if (!twOk) twOk = fontsOk();
      if (!twOk) return c.measureText(txt).width;
      const key = font + '|' + txt; let w = TW.get(key); if (w === undefined) { w = c.measureText(txt).width; TW.set(key, w) } return w;
    }
  };
}
/* names that are answers in any game, and the games they answer: a neighbouring place with such a name is drawn but
   not labelled until every game it answers is finished, so one game never gives away another (state names on the
   capitals map, Canada on the US map ...) */
const ANS = new Set(), ANS_IN = new Map();
for (const n of window.KM_ANSWERS || []) { ANS.add(norm(n)); ANS.add(raw(n)) }
{ const A = window.KM_ANSWERS || []; for (const [k, idx] of Object.entries(window.KM_ANSWERS_IN || {})) for (const i of idx) for (const key of [norm(A[i]), raw(A[i])]) { let g = ANS_IN.get(key); if (!g) ANS_IN.set(key, g = new Set()); g.add(k) } }
const gameDone = k => !!(save.prog[k] && save.prog[k].done);
/* x answers a game that is still to finish (a name of no game, or of finished games only, is free to show) */
const openAnswer = x => { if (!ANS.has(norm(x)) && !ANS.has(raw(x))) return false; const g = new Set([...(ANS_IN.get(norm(x)) || []), ...(ANS_IN.get(raw(x)) || [])]); return !g.size || [...g].some(k => !gameDone(k)) };
/* ---------- spoiler guard: map labels of surrounding places, fact rows and card kickers never give an answer away ----------
   A text gives away an answer of game L when
     1. one of its word runs is an accepted answer (L's keys: names, alternatives, the name parts and first words a guess may use),
     2. the text (or a part of it) is a word run of an answer's name ("Burgos" next to "Padre Burgos"), or
     3. it holds an acronym made of answers (CALABARZON = Cavite, Laguna, Batangas, Rizal, Quezon).
   Parts are split at hyphens, slashes, "&" and commas; a hit counts only while that answer is still to name. */
const GENERIC = new Set([...STOPK, 'the', 'and', 'of', 'saint', 'san', 'santa', 'santo', 'del', 'de', 'la', 'las', 'los', 'sur', 'norte', 'region', 'district', 'county', 'town', 'cemetery', 'cemeteries', 'parks', 'hills', 'street', 'avenue', 'square', 'center', 'centre', 'river', 'creek', 'lake', 'bay', 'islands', 'field', 'fields', 'yard', 'yards', 'pier', 'tip', 'community', 'meadows', 'playground', 'state', 'historic', 'memorial', 'little', 'great', 'middle', 'proper', 'northern', 'southern', 'eastern', 'western', 'occidental', 'oriental', 'islands', 'road', 'station', 'fort', 'port', 'valley', 'garden', 'estates', 'manor', 'terrace']);
const ACRONYM = { calabarzon: ['Cavite', 'Laguna', 'Batangas', 'Rizal', 'Quezon'], mimaropa: ['Occidental Mindoro', 'Oriental Mindoro', 'Marinduque', 'Romblon', 'Palawan'],
  soccsksargen: ['South Cotabato', 'Cotabato', 'Sultan Kudarat', 'Sarangani'], camanava: ['Caloocan', 'Malabon', 'Navotas', 'Valenzuela'] };
const FAMILY = { usa: ['usa', 'usc', 'ny', 'nyc', 'nysub', 'nyhd'], phi: ['phi', 'php', 'mnl', 'bag'] };
for (const k of FAMILY.usa) FAMILY[k] = FAMILY.usa; for (const k of FAMILY.phi) FAMILY[k] = FAMILY.phi; FAMILY.world = ['world'];
const wordsOf = (t, keep) => norm2(keep ? t : String(t).replace(/\s*\(.*?\)/g, ' ')).split(' ').filter(Boolean);   /* keep: the words in brackets too */
const partsOf = (t, keep) => String(keep ? String(t).replace(/[()]/g, ' ') : String(t).replace(/\s*\(.*?\)/g, ' ')).split(/\s*[\/&,–]\s*|\s+-\s+|-/).map(x => x.trim()).filter(Boolean);
const runs = (w, max = 5) => { const o = []; for (let i = 0; i < w.length; i++) for (let j = i + 1; j <= Math.min(w.length, i + max); j++) o.push(w.slice(i, j)); return o };
const sigRun = r => r.length > 1 ? r.some(x => !GENERIC.has(x)) : r.length === 1 && r[0].length >= 4 && !GENERIC.has(r[0]);
/* per game: key -> answers it names. Built from the live level (its keys) or, for a game not loaded, from KM_ANSWERS_IN */
const GUARD = {};
function guardIndex(k) {
  const L = LV[k]; if (GUARD[k] && GUARD[k].ready === !!(L && L.ready)) return GUARD[k];
  const keys = new Map(), nkeys = new Map(), sub = new Map(), lead = new Map(), add = (m, key, who) => { if (!key) return; let s = m.get(key); if (!s) m.set(key, s = new Set()); s.add(who) };
  if (L && L.ready) for (const f of L.req) {
    for (const key of f.keys) add(keys, key, f);
    for (const n of [f.name, ...(f.alts || [])]) { for (const p of [n, ...partsOf(n)]) { const w = wordsOf(p); if (w.length && sigRun(w)) { add(keys, w.join(''), f); if (n === f.name) add(nkeys, w.join(''), f) } for (let i = 1; i < w.length; i++) if (sigRun(w.slice(0, i))) add(lead, w.slice(0, i).join(''), f) } for (const r of runs(wordsOf(n))) if (sigRun(r)) add(sub, r.join(''), f) }
  } else { const A = window.KM_ANSWERS || [], idx = (window.KM_ANSWERS_IN || {})[k] || [];
    for (const i of idx) { const n = A[i], who = { name: n, sib: k }; for (const p of [n, ...partsOf(n)]) { const w = wordsOf(p); if (w.length && sigRun(w)) { add(keys, w.join(''), who); add(nkeys, w.join(''), who) } for (let j = 1; j < w.length; j++) if (sigRun(w.slice(0, j))) add(lead, w.slice(0, j).join(''), who) } for (const r of runs(wordsOf(n))) if (sigRun(r)) add(sub, r.join(''), who) } }
  return GUARD[k] = { keys, nkeys, sub, lead, ready: !!(L && L.ready) };
}
/* the answers of game L that text t names. fam (fact rows): also the games next to it, and only by the places' own names
   (an alternative like "America" for the United States must not hide "South America"); labels also check rule 2 */
function hitsIn(t, L, fam) {
  const out = new Set(), w = wordsOf(t, true), parts = partsOf(t, true).map(p => wordsOf(p)).filter(x => x.length);
  for (const k of fam ? FAMILY[L.key] || [L.key] : [L.key]) {
    const G = guardIndex(k), own = k === L.key, put = m => { if (m) for (const x of m) out.add(own || x.sib ? x : { name: x.name, sib: k }) };   /* a place of another game: named once that game is done */
    const K = fam ? G.nkeys : G.keys;
    for (const r of runs(w, 6)) { if (r.length < 2 && !sigRun(r)) continue; put(K.get(r.join(''))); if (sigRun(r)) put(G.lead.get(r.join(''))); if (!fam && own && LY(L) && LY(L).norm) put(G.keys.get(LY(L).norm(r.join(' ')))) }
    if (!fam) for (const p of parts) if (sigRun(p)) put(G.sub.get(p.join('')));
    for (const x of w) if (ACRONYM[x]) for (const n of ACRONYM[x]) put(G.keys.get(raw(n)));
  }
  return out;
}
/* is answer x (a place of this game, or a name from a game next to it) still to name?
   Learn shows this game's own names (that is what it is for), never another game's before that game is finished */
const unnamed = x => !P ? false : x.sib && x.sib !== P.key ? !gameDone(x.sib) : !(P.learn || P.done || (x.id !== undefined && (P.solved.has(x.id) || P.rev.has(x.id))));
/* text t with the parts that give an answer away removed ('' when nothing safe is left); self: the place the text describes */
function guardText(t, L, self, fam) {
  if (!t) return t; const bad = s => [...hitsIn(s, L, fam)].some(x => x !== self && !(self && x.name === self.name) && unnamed(x));
  if (!bad(t)) return t;
  const noPar = String(t).replace(/\s*\(.*?\)/g, '').trim(), par = (String(t).match(/\(([^)]*)\)/) || [])[1];
  for (const c of [noPar, REGION_ALIAS[t], par]) if (c && !bad(c) && sigRun(wordsOf(c))) return c;
  const keep = String(t).split(/(\s*[\/&,–]\s*|\s+-\s+|-)/); let o = '';   /* drop the parts that give something away */
  for (let i = 0; i < keep.length; i += 2) if (keep[i].trim() && !bad(keep[i])) o += (o ? (keep[i - 1] || '-') : '') + keep[i];
  return o && !bad(o) && sigRun(wordsOf(o)) ? o : '';   /* never a lone common word ("Pier") */
}
/* does text t name an answer of another game (of this family) that is not finished yet? (this game's own names aside) */
const sibSpoils = (t, L) => [...hitsIn(t, L, true)].some(x => x.sib && x.sib !== L.key && unnamed(x));
/* the name a group of places shows: its own, or, when that is another unfinished game's answer (the boroughs are New
   York counties), a neutral one by where the group lies on the map (North, South-west ...) */
function groupName(L, k, rows) {
  const fixed = (GROUP_NAME[L.key] || {})[k]; if (fixed) return fixed; if (L.key === 'nysub' || !sibSpoils(k, L)) return k;
  const at = f => L.kind === 'globe' ? (f.c ? [f.c[0], -f.c[1]] : null) : f.pc, mid = list => { let x = 0, y = 0, n = 0; for (const f of list) { const p = at(f); if (p) { x += p[0]; y += p[1]; n++ } } return n ? [x / n, y / n] : [0, 0] };
  const all = mid(L.req), span = Math.max(1e-9, ...L.req.map(f => { const p = at(f); return p ? Math.hypot(p[0] - all[0], p[1] - all[1]) : 0 }));
  const dir = list => { const [x, y] = mid(list), dx = x - all[0], dy = y - all[1]; if (Math.hypot(dx, dy) < .12 * span) return 'Centre'; return ['East', 'South-east', 'South', 'South-west', 'West', 'North-west', 'North', 'North-east'][((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8] };
  const names = rows.map(([g, list]) => [g, dir(list)]), nm = names.find(r => r[0] === k)[1], same = names.filter(r => r[1] === nm);
  return same.length > 1 ? nm + ' ' + (same.findIndex(r => r[0] === k) + 1) : nm;
}
const REGION_ALIAS = { 'MIMAROPA Region': 'Region IV-B', 'Negros Island Region (NIR)': 'Region XVIII (NIR)' };   /* official region numbers */
/* the label of a surrounding (not to name) place: its name, a shortened name, or '' (no label) */
function ctxLabel(f, L) {
  const n = f.name.replace(/,\s*[A-Z]{2}$/, '');
  const any = openAnswer;   /* an answer in a game still to finish (the states on the capitals map until US states is done) */
  if (any(n)) return '';
  const ps = partsOf(n), safe = ps.length > 1 ? ps.filter(p => !any(p)) : ps;
  const t = safe.length === ps.length ? n : safe.join('-');
  return t ? guardText(t, L) : '';
}
function spoils(f, L) { return !f.req && ctxLabel(f, L) !== f.name.replace(/,\s*[A-Z]{2}$/, '') }
window.KM_SPOILS = spoils;
window.KM_CTXLABEL = (f, L) => ctxLabel(f, L).replace(/ County.*$/, '');   /* the text a surrounding place is labelled with on a flat map ('' = none): scenes keep their props off it */
/* places still to name that are out of view on the US globes (Alaska, Hawaii): a small unlabeled arrow at the
   screen edge points at them (no names: that would give answers away); tapping it turns the globe there */
const OFF_GAMES = {};   /* turned off by the owner (distracting): the overview map and "Find one I missed" lead to Alaska and Hawaii */
function offArrows(s, L, globe, sx, sy) {
  const pool = window.__offPool || (window.__offPool = []);
  const groups = new Map();
  if (globe && OFF_GAMES[L.key] && !P.preview && mode === 'play' && P.sel < 0) {
    const g = P.view, W = s.W, H = s.H - visDockG(s), cx = W / 2, cy = s.H / 2 + (g.oy || 0);
    for (const f of L.req) {
      if (!f.c || P.solved.has(f.id) || P.rev.has(f.id)) continue;
      const [x, y, z] = gproj(g, f.c[0], f.c[1], s.W, s.H);
      if (z > .15 && x > 4 && x < W - 4 && y > 4 && y < H - 4) continue;
      const a = Math.atan2(y - cy, x - cx), key = Math.round(a / (Math.PI / 4));
      if (!groups.has(key)) groups.set(key, { a, f });
    }
  }
  const items = [...groups.values()].slice(0, 4);
  while (pool.length < items.length) {
    const b = document.createElement('button'); b.className = 'offarrow'; b.setAttribute('aria-label', 'A place to name is this way');
    b.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 2h4v2h2v2h2v2H2V6h2V4h2zM6 8h4v6H6z"/></svg>';
    b.addEventListener('click', () => { if (P && b._f) { setSel(b._f.i); focusOn(b._f); blip(440, .05, 0, 'tap') } }); $('#stage').appendChild(b); pool.push(b);
  }
  const st = $('#stage').getBoundingClientRect(), lb = $('#lbl').getBoundingClientRect(), dock = visDockG(s) * sy;
  const placed = [];
  pool.forEach((b, i) => {
    const it = items[i]; b.classList.toggle('hide', !it); if (!it) return; b._f = it.f;
    const w = lb.width, h = lb.height - dock, ca = Math.cos(it.a), sa = Math.sin(it.a), k = Math.min((w / 2 - 34) / Math.max(1e-6, Math.abs(ca)), (h / 2 - 34) / Math.max(1e-6, Math.abs(sa)));
    const x = w / 2 + ca * k, y = h / 2 + sa * k;
    let bx = lb.left - st.left + x - 20, by = lb.top - st.top + y - 20;
    for (const ob of [$('#mini'), $('.zoom')]) {   /* slide along the edge so it never sits on the overview map or the zoom buttons */
      if (!ob || ob.classList.contains('hide')) continue;
      const r = ob.getBoundingClientRect(), mx0 = r.left - st.left - 44, mx1 = r.right - st.left + 4, my0 = r.top - st.top - 44, my1 = r.bottom - st.top + 4;
      if (r.width && bx > mx0 && bx < mx1 && by > my0 && by < my1) { if (Math.abs(ca) > Math.abs(sa)) by = by - my0 < my1 - by ? my0 : my1; else bx = mx0 }
    }
    for (let tries = 0; tries < 6 && placed.some(q => Math.abs(q[0] - bx) < 46 && Math.abs(q[1] - by) < 46); tries++) { if (Math.abs(ca) > Math.abs(sa)) by += by > h / 2 ? -48 : 48; else bx += bx > w / 2 ? -48 : 48 }
    placed.push([bx, by]);
    b.style.left = bx + 'px'; b.style.top = by + 'px';
    b.style.transform = `rotate(${it.a * 180 / Math.PI + 90}deg)`; b.setAttribute('aria-label', 'A place to name lies ' + ['to the right', 'below', 'to the left', 'above'][((Math.round(it.a / (Math.PI / 2)) % 4) + 4) % 4]);
  });
}
const CTX_MIN_PX = 16;   /* a surrounding place is named only when its land covers this many map pixels at the view */
function drawLabels() {
  const cv = $('#lbl'), s = $('#pc')._s; if (!s || !P) return;
  const dpr = Math.min(3, window.devicePixelRatio || 1), r = lay().lbl, F = lblFont(), O = Math.max(3, Math.round(F / 5)), HB = Math.ceil(F * .55) + O;
  if (cv.width !== Math.round(r.width * dpr) || cv.height !== Math.round(r.height * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr) }
  if (cv.style.transform) cv.style.transform = '';
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, r.width, r.height);
  const L = P.L, sx = r.width / s.W, sy = r.height / s.H, boxes = [], v0 = P.view, globe = L.kind === 'globe';
  const lc = LC = { items: [], dpr, sx, sy, W: s.W, H: s.H, cw: cv.width, ch: cv.height, globe, L, cx: v0.cx, cy: v0.cy, k: v0.s * v0.z, sig: lblSig(v0, globe), fsig: '', snap: false, shown: 'full' };
  lc.fsig = lc.sig;
  /* reg(x0, y0, x1, y1[, lon, lat]): one label's box in CSS px (and its place on a globe) */
  const reg = (x0, y0, x1, y1, lo, la) => { lc.items.push({ x0, y0, x1, y1, ax: (x0 + x1) / 2, ay: (y0 + y1) / 2, lo, la }) };
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  const flash = P.flash && P.flash.until > performance.now() ? P.flash.id : null;
  offArrows(s, L, globe, sx, sy);
  /* the scene's frame props at this view (the NYC skyline): a label never lies on them. paint() ran the scene just
     before, so these are the props of this very view (KM_SCENE.frames, buffer px; empty away from the home view) */
  const props = (window.KM_SCENE && KM_SCENE.frames || []).map(b => [b[0] * sx - 1, b[1] * sy - 1, b[2] * sx + 1, b[3] * sy + 1]);
  if (LY(L) && LY(L).labels) { LY(L).labels(c, s, L, P, r, flash, reg, textCtx(c), props); return }
  const tc = textCtx(c); let lo = 0, la = 0;
  boxes.push(...props);
  { /* no label under the header, the zoom buttons, the minimap, the arrows or the answer panel */
    const lr = cv.getBoundingClientRect();
    for (const sel of ['header.bar', '.zoom', '#mini', '#prev', '#next', '#prevcap', '#nextcap', '#dock', '#card']) {
      const e = document.querySelector(sel); if (!e || e.classList.contains('hide') || !e.offsetParent && getComputedStyle(e).position !== 'fixed') continue;
      const q = e.getBoundingClientRect(); if (!q.width || !q.height) continue;
      boxes.push([q.left - lr.left - 2, q.top - lr.top - 2, q.right - lr.left + 2, q.bottom - lr.top + 2]);
    }
  }
  /* a named place tries the full size, then one smaller sharp step, before it loses its label */
  const sizes = [F, Math.max(F * .75, 12)];
  const put = (txt, x, y, room, ctx, force) => {
    if (x < 0 || y < 0 || x > r.width || y > r.height) return;
    for (const fz of ctx ? [F] : sizes) {
      tc.setFont(fz + 'px "Jersey 10", monospace');
      const w = tc.width(txt); if (!force && w > room * (ctx ? 1.3 : 2)) continue;
      const o = Math.max(3, Math.round(fz / 5)), hb = Math.ceil(fz * .55) + o, X = Math.round((x - w / 2) * dpr) / dpr, Y = Math.round(y * dpr) / dpr;
      const bb = [X - o, Y - hb, X + w + o, Y + hb]; if (bb[0] < 2 || bb[2] > r.width - 2) continue; if (boxes.some(q => !(bb[2] < q[0] || bb[0] > q[2] || bb[3] < q[1] || bb[1] > q[3]))) continue;
      boxes.push(bb); reg(bb[0], bb[1], bb[2], bb[3], lo, la); c.font = fz + 'px "Jersey 10", monospace'; c.textAlign = 'left';
      c.lineWidth = o; c.strokeStyle = th.lab; c.strokeText(txt, X, Y); c.fillStyle = ctx ? 'rgba(255,255,255,.8)' : '#fff'; c.fillText(txt, X, Y); return;
    }
  };
  if (globe) {
    const g = P.view; if (g.zoom < 1.6 && !flash) return;
    for (const f of L.feats) {
      const done = f.req && (P.solved.has(f.id) || P.rev.has(f.id));
      if (!f.c || (f.req && !done) || (!f.req && isWorld(L)) || f.farDup) continue;
      if (!f.req && landDeg(f) * (RAD * g.R) ** 2 < CTX_MIN_PX) continue;   /* a speck of surrounding land (atolls spread over an ocean): no name */
      const nm = f.req ? f.name : ctxLabel(f, L); if (!nm) continue;
      const [x, y, z] = gproj(g, f.c[0], f.c[1], s.W, s.H); if (z < .3) continue;
      lo = f.c[0]; la = f.c[1];
      put(nm, x * sx, y * sy, Math.max(f.small ? 30 : 0, f.wdeg * RAD * g.R * Math.cos(f.c[1] * RAD) * sx * z), !f.req, f.id === flash);
    }
    return;
  }
  const v = P.view, k = v.s * v.z;
  const order = flash ? [L.feats.find(f => f.id === flash), ...L.feats] : L.feats;
  for (const f of order) {
    const done = f.req && (P.solved.has(f.id) || P.rev.has(f.id)); if ((f.req && !done) || f.id === 'ctx-small' || f.farDup) continue;
    if (!f.req && landPx(f) * k * k < CTX_MIN_PX) continue;
    const nm = f.req ? f.name : ctxLabel(f, L).replace(/ County.*$/, ''); if (!nm) continue;
    const x = (W2(s) + (f.pc[0] - v.cx) * k) * sx, y = (H2(s) + (f.pc[1] - v.cy) * k) * sy, room = (f.bb[2] - f.bb[0]) * k * sx;
    put(nm, x, y, room, !f.req, f.id === flash);
  }
}
const lblSig = (v, globe) => globe ? v.lam + ',' + v.phi + ',' + v.R + ',' + (v.oy || 0) : v.cx + ',' + v.cy + ',' + v.s * v.z;
let lblSnap = null;   /* copy of the last full redraw, taken lazily when a zoom or a globe turn needs it */
/* move the labels of the last full redraw to the current view (no text drawing, no layout) */
function labelsFast() {
  const cv = $('#lbl'), s = $('#pc')._s, lc = LC;
  if (!s || !P || !lc || lc.L !== P.L || lc.W !== s.W || lc.H !== s.H || cv.width !== lc.cw || cv.height !== lc.ch) { drawLabels(); return }
  const v = P.view, globe = lc.globe, sig = lblSig(v, globe); if (sig === lc.fsig) return; lc.fsig = sig;
  const sx = lc.sx, sy = lc.sy, W = s.W, H = s.H, k = globe ? 0 : v.s * v.z;
  /* a pan of what the canvas still shows: move the canvas layer itself (compositor only, no canvas work) */
  if (!globe && k === lc.k && lc.shown !== 'items') {
    const q = window.devicePixelRatio || 1, dx = Math.round((lc.cx - v.cx) * k * sx * q) / q, dy = Math.round((lc.cy - v.cy) * k * sy * q) / q;
    cv.style.transform = dx || dy ? `translate(${dx}px,${dy}px)` : ''; lc.shown = 'xf'; return;
  }
  const c = cv.getContext('2d'), dpr = lc.dpr;
  if (!lc.items.length) { if (lc.shown !== 'items') { cv.style.transform = ''; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); lc.shown = 'items' } return }   /* nothing to move */
  if (!lc.snap) {   /* the canvas still holds the full redraw: keep a copy to cut the labels out of */
    if (!lblSnap) lblSnap = document.createElement('canvas');
    if (lblSnap.width !== cv.width || lblSnap.height !== cv.height) { lblSnap.width = cv.width; lblSnap.height = cv.height }
    const x = lblSnap.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, lblSnap.width, lblSnap.height); x.drawImage(cv, 0, 0); lc.snap = true;
  }
  if (cv.style.transform) cv.style.transform = '';
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); lc.shown = 'items';
  if (!globe && k === lc.k) { c.drawImage(lblSnap, Math.round((lc.cx - v.cx) * k * sx * dpr), Math.round((lc.cy - v.cy) * k * sy * dpr)); return }
  for (const it of lc.items) {
    let nx, ny;
    if (globe) { const [x, y, z] = gproj(v, it.lo, it.la, W, H); if (z < .3) continue; nx = x * sx; ny = y * sy }
    else { const ux = lc.cx + (it.ax / sx - W / 2) / lc.k, uy = lc.cy + (it.ay / sy - H / 2) / lc.k; nx = (W / 2 + (ux - v.cx) * k) * sx; ny = (H / 2 + (uy - v.cy) * k) * sy }
    const X0 = Math.max(0, Math.floor(it.x0 * dpr)), Y0 = Math.max(0, Math.floor(it.y0 * dpr)), X1 = Math.min(cv.width, Math.ceil(it.x1 * dpr)), Y1 = Math.min(cv.height, Math.ceil(it.y1 * dpr));
    if (X1 <= X0 || Y1 <= Y0) continue;
    const dx = Math.round((nx - it.ax) * dpr), dy = Math.round((ny - it.ay) * dpr);
    c.drawImage(lblSnap, X0, Y0, X1 - X0, Y1 - Y0, X0 + dx, Y0 + dy, X1 - X0, Y1 - Y0);
  }
}
const W2 = s => s.W / 2, H2 = s => s.H / 2;

/* the small overview map shown when zoomed in: the rest of the map is dimmed and the part on screen
   is framed in a bright box with a dark edge, so it reads over any colour (globe games use a flat world view) */
function miniBounds(L) {
  if (L.mb) return L.mb; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const f of L.req) if (f.c) { const e = globeExt(f); x0 = Math.min(x0, f.c[0] - e[0] / 2); x1 = Math.max(x1, f.c[0] + e[0] / 2); y0 = Math.min(y0, f.c[1] - e[1] / 2); y1 = Math.max(y1, f.c[1] + e[1] / 2) }
  const mx = (x1 - x0) * .05 + 2, my = (y1 - y0) * .05 + 2;
  x0 = Math.max(-180, x0 - mx); x1 = Math.min(180, x1 + mx); y0 = Math.max(-62, y0 - my); y1 = Math.min(84, y1 + my);
  const cm = Math.cos((y0 + y1) / 2 * RAD);
  return L.mb = { x0, x1, y0, y1, cm, b: [0, 0, (x1 - x0) * cm, y1 - y0] };
}
function drawMini() {
  const cv = $('#mini'), L = P && P.L, globe = L && L.kind === 'globe', off = () => { if (!cv.classList.contains('hide')) { cv.classList.add('hide'); if (P) P.lblDirty = true } };
  if (!L || P.preview || busy) { off(); return }
  const v = P.view; if (globe ? v.zoom < homeView(L).zoom * 1.5 : v.z < 1.4) { off(); return }
  if (cv.classList.contains('hide')) { cv.classList.remove('hide'); P.lblDirty = true }   /* edge arrows move off it */
  const mb = globe ? miniBounds(L) : null, B = globe ? mb.b : L.b;
  const ar = (B[2] - B[0]) / (B[3] - B[1]), W = ar > 1.6 ? 132 : 96, H = Math.round(Math.max(48, Math.min(140, W / ar)));
  if (cv.width !== W * 2 || cv.height !== H * 2) { cv.width = W * 2; cv.height = H * 2; cv.style.width = W + 'px'; cv.style.height = H + 'px'; P.miniBase = null }
  const c = cv.getContext('2d', { willReadFrequently: true });
  if (!P.miniBase || (P.miniDirty && !tweens.length)) {
    const k = Math.min(cv.width / (B[2] - B[0]), cv.height / (B[3] - B[1])), ox = (cv.width - (B[2] - B[0]) * k) / 2, oy = (cv.height - (B[3] - B[1]) * k) / 2;
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = `rgb(${th.oc[1]})`; c.fillRect(0, 0, cv.width, cv.height);
    const fill = f => `rgb(${f.req ? (P.solved.has(f.id) ? th.sol[f.ci ?? f.i % 6] : P.rev.has(f.id) ? th.rev : th.land) : fcol(f) || th.ctx})`;   /* as colorOf: a kind colour, the feature's own, or the surrounding land */
    if (globe) {
      const X = lo => ox + (lo - mb.x0) * mb.cm * k, Y = la => oy + (mb.y1 - la) * k;
      for (const f of L.feats) { c.fillStyle = fill(f); c.beginPath(); for (const p of f.p || []) for (const r of p) { if (!r.length) continue; c.moveTo(X(r[0][0]), Y(r[0][1])); for (let j = 1; j < r.length; j++) { if (Math.abs(r[j][0] - r[j - 1][0]) > 180) c.moveTo(X(r[j][0]), Y(r[j][1])); else c.lineTo(X(r[j][0]), Y(r[j][1])) } c.closePath() } c.fill('evenodd') }
    } else {
      c.setTransform(k, 0, 0, k, ox - L.b[0] * k, oy - L.b[1] * k);
      for (const f of L.feats) { c.fillStyle = fill(f); c.beginPath(); for (const p of f.pp) for (const r of p) { c.moveTo(r[0], r[1]); for (let j = 2; j < r.length; j += 2) c.lineTo(r[j], r[j + 1]); c.closePath() } c.fill('evenodd') }
    }
    P.miniBase = c.getImageData(0, 0, cv.width, cv.height); P.miniK = [k, ox, oy]; P.miniDirty = false;
  }
  c.setTransform(1, 0, 0, 1, 0, 0); c.putImageData(P.miniBase, 0, 0);
  const s = $('#pc')._s, [k, ox, oy] = P.miniK; let x, y, w, h;
  if (globe) {
    let lam = v.lam; const mid = (mb.x0 + mb.x1) / 2; while (lam - mid > 180) lam -= 360; while (lam - mid < -180) lam += 360;
    const hy = Math.asin(Math.min(1, s.H / 2 / v.R)) / RAD, hx = Math.min(180, Math.asin(Math.min(1, s.W / 2 / v.R)) / RAD / Math.max(.2, Math.cos(v.phi * RAD))), cyl = v.phi - (v.oy || 0) / v.R / RAD;
    x = ox + (lam - hx - mb.x0) * mb.cm * k; w = 2 * hx * mb.cm * k; y = oy + (mb.y1 - cyl - hy) * k; h = 2 * hy * k;
  } else { const kk = v.s * v.z, hw = s.W / 2 / kk, hh = s.H / 2 / kk; x = ox + (v.cx - hw - L.b[0]) * k; y = oy + (v.cy - hh - L.b[1]) * k; w = 2 * hw * k; h = 2 * hh * k }
  { const e = 2, X0 = Math.max(e, x), Y0 = Math.max(e, y), X1 = Math.min(cv.width - e, x + w), Y1 = Math.min(cv.height - e, y + h); if (X1 > X0 && Y1 > Y0) { x = X0; y = Y0; w = X1 - X0; h = Y1 - Y0 } }   /* keep all four edges in view */
  const m = 10; if (w < m) { x -= (m - w) / 2; w = m } if (h < m) { y -= (m - h) / 2; h = m }   /* never smaller than a fingertip dot */
  c.fillStyle = 'rgba(8,10,20,.45)'; c.beginPath(); c.rect(0, 0, cv.width, cv.height); c.rect(x, y, w, h); c.fill('evenodd');
  c.lineJoin = 'miter'; c.strokeStyle = 'rgba(10,10,18,.95)'; c.lineWidth = 6; c.strokeRect(x, y, w, h);
  c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.strokeRect(x, y, w, h);
}

/* ---------- gestures ---------- */
/* touch bookkeeping that cannot go stale (owner's report 2026-12-06: after a half-done swipe back or a long press,
   one finger zoomed, or pinching stopped working). Calls reset() when every finger has left the screen (touchend /
   touchcancel with no touches left), when the page loses focus or is hidden, and on a selection or callout the browser
   starts over the canvas. count() says whether anything is tracked */
function touchReset(cv, count, reset) {
  const all = e => { if (e.touches && e.touches.length === 0 && count()) setTimeout(() => { if (count()) reset() }, 0) };
  addEventListener('touchend', all, true); addEventListener('touchcancel', all, true);
  addEventListener('blur', () => { if (count()) reset() }); document.addEventListener('visibilitychange', () => { if (document.hidden && count()) reset() });
  addEventListener('pagehide', () => { if (count()) reset() });
  cv.addEventListener('contextmenu', e => e.preventDefault());
}
function gestures(cv, h) {
  /* touch-friendly: a tap is judged by how far the finger ends up from where it landed (not the total wiggle),
     and the place tapped is where the finger came down; dragging starts only after a clear move */
  const pts = new Map(); let pd = 0, start = null, dragging = false, lastUp = null;
  const TAP = 16, DRAG = 13;
  const dist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y) }, mid = () => { const [a, b] = [...pts.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
  /* a finger whose lift never reaches the page (a half-done swipe back, a long press the browser takes for a text
     selection, a system gesture) must not stay in pts: it would turn the next one-finger drag into a pinch, or block
     pinching. A first finger (isPrimary) starts afresh, and so does the moment no finger is left on the screen */
  const reset = () => { const was = pts.size; pts.clear(); pd = 0; start = null; dragging = false; if (was) { active = false; h.up && h.up() } };
  touchReset(cv, () => pts.size, reset);
  cv.addEventListener('pointerdown', e => {
    if (e.isPrimary && pts.size) reset();
    try { cv.setPointerCapture(e.pointerId) } catch (x) {}
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) { start = { x: e.clientX, y: e.clientY, t: performance.now(), far: 0 }; dragging = false }
    if (pts.size === 2) { pd = dist(); if (start) start.far = 99; lastUp = null }
    active = true; wake(); h.down && h.down();
  });
  cv.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (pts.size === 1 && start) {
      start.far = Math.max(start.far, Math.hypot(e.clientX - start.x, e.clientY - start.y));
      if (!dragging && start.far > DRAG) { dragging = true; h.drag(e.clientX - start.x, e.clientY - start.y) } else if (dragging) h.drag(dx, dy);
    } else if (pts.size === 2) {   /* a pinch zooms about the fingers, and moving both fingers pans: what is under them stays under them */
      const d = dist(), m = mid(), q = { x: m.x - dx / 2, y: m.y - dy / 2 };
      if (pd) h.zoom(d / pd, m); pd = d;
      if (h.pan && (q.x !== m.x || q.y !== m.y)) h.pan(m.x - q.x, m.y - q.y);
    }
  });
  cv.addEventListener('lostpointercapture', e => { if (pts.has(e.pointerId) && !e.target.hasPointerCapture?.(e.pointerId)) setTimeout(() => { if (pts.has(e.pointerId)) up({ pointerId: e.pointerId, type: 'pointercancel' }) }, 0) });
  const up = e => {
    if (!pts.has(e.pointerId)) return; const one = pts.size === 1; pts.delete(e.pointerId);
    if (one && start && e.type === 'pointerup' && !dragging && start.far < TAP && performance.now() - start.t < 900) {
      const now = performance.now();   /* a quick second tap near the first zooms in instead of tapping again */
      if (lastUp && now - lastUp.t < 320 && Math.hypot(start.x - lastUp.x, start.y - lastUp.y) < 40 && h.dbl) { lastUp = null; h.dbl(start.x, start.y) }
      else { lastUp = { x: start.x, y: start.y, t: now }; h.tap(start.x, start.y) }
    } else if (one && dragging) lastUp = null;
    if (pts.size < 2) pd = 0;
    if (!pts.size) { active = false; start = null; dragging = false; h.up && h.up() }
    else if (pts.size === 1) { const [q] = pts.values(); start = { x: q.x, y: q.y, t: 0, far: 99 }; dragging = true }  /* after a pinch, the finger left keeps panning smoothly */
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  /* the pointer events above handle every touch: cancel the browser's follow-up click, which would land on whatever a tap
     just opened under the finger (a place's card puts its Previous button there) */
  cv.addEventListener('touchend', e => { if (e.cancelable) e.preventDefault() }, { passive: false });
  let wheelT = 0;
  cv.addEventListener('wheel', e => { e.preventDefault(); active = true; clearTimeout(wheelT); wheelT = setTimeout(() => { if (!pts.size) { active = false; h.up && h.up() } }, 150); wake(); h.zoom(Math.exp(-e.deltaY * .002), { x: e.clientX, y: e.clientY }) }, { passive: false });
}
const toGame = (cv, cx, cy) => { const r = cv.getBoundingClientRect(), s = cv._s; return [(cx - r.left) / r.width * s.W, (cy - r.top) / r.height * s.H] };

/* ---------- state ---------- */
let UI = 1, mode = 'browse', P = null, busy = false, active = false, paused = false, rafId = 0, napT = 0;
const tweens = [];
const H_ = null;
const progOf = k => save.prog[k] || (save.prog[k] = { s: [], r: [], t: 0 });
const tween = (o, to, ms) => new Promise(r => { for (let i = tweens.length - 1; i >= 0; i--) { const w = tweens[i]; if (w.o === o && Object.keys(to).some(k => k in w.to)) { tweens.splice(i, 1); w.r() } } const fr = {}; for (const k in to) fr[k] = o[k]; tweens.push({ o, fr, to, ms, t0: performance.now(), r }); wake() });
const ease = x => x < .5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------- the game carousel ----------
   Every game is one stop along a camera path. Moving between neighbours zooms the camera in or out
   (World -> United States -> New York -> NYC), or pulls back to the globe and flies (NYC -> Philippines). */
const CAROUSEL = ['world', 'flg', 'usa', 'usc', 'ny', 'nyc', 'nysub', 'nyhd', 'phi', 'php', 'mnl', 'bag'];
/* [place (title), what you name (kicker), short name for arrows/headers] */
const CARD = {
  world: ['The World', n => `${n} countries`, 'The World'],
  flg: ['The World', n => `${n} flags`, 'World Flags'],
  usa: ['United States', n => `${n} states`, 'US States'],
  usc: ['United States', n => `${n} state capitals`, 'State Capitals'],
  ny: ['New York State', n => `${n} counties`, 'NY Counties'],
  nyc: ['New York City', n => `${n} neighborhoods`, 'NYC Neighborhoods'],
  nysub: ['New York City', n => `${n} subway stations`, 'NYC Subway'],
  nyhd: ['New York City', n => `${n} historic districts`, 'NYC Historic Districts'],
  phi: ['Philippines', n => `${n} major islands`, 'Philippine Islands'],
  php: ['Philippines', n => `${n} provinces`, 'Philippine Provinces'],
  mnl: ['Metro Manila', n => `${n} cities and towns`, 'Metro Manila'],
  bag: ['Baguio', n => `${n} barangays`, 'Baguio']
};
const SEARCH = { world: 'earth globe countries nations world', flg: 'flags flag banner countries nations world quiz', usa: 'usa america united states states', usc: 'capitals capital cities usa america states',
  ny: 'new york state counties upstate', nyc: 'nyc new york city neighborhoods neighbourhoods manhattan brooklyn queens bronx staten', nysub: 'subway train metro mta stations stops nyc',
  nyhd: 'historic districts landmarks old nyc', phi: 'philippines islands pilipinas', php: 'philippines provinces', mnl: 'manila metro manila ncr cities', bag: 'baguio benguet barangays city of pines summer capital cordillera' };
/* camera anchor on the globe [lon, lat, zoom]; never beyond the globe's map detail */
const ANCH = { world: [-75, 20, 1.15], flg: [-75, 20, 1.15], usa: [-98, 39, 2.7], usc: [-98, 39, 2.7], ny: [-75.5, 42.9, 5], nyc: [-73.95, 40.7, 5.5], nysub: [-73.95, 40.72, 5.5], nyhd: [-73.97, 40.72, 5.5], phi: [122, 12, 4.5], php: [122, 12, 4.5], mnl: [121.03, 14.6, 5.5], bag: [120.59, 16.4, 5.5] };
const games = () => CAROUSEL.filter(k => LV[k] && available(k));
const cardTitle = k => (CARD[k] || [LV[k].name])[0];

function makeState(k, v, playing) {
  const L = LV[k], pr = progOf(k);
  return { key: k, L, preview: !playing, sel: -1, solved: new Set(playing ? pr.s : []), rev: new Set(playing ? pr.r : []),   /* the home screen shows the map blank: no hints from earlier games */
    base: pr.t || 0, t0: performance.now(), done: !!pr.done, tap: null, parts: [], dirty: true, lblDirty: true, miniDirty: true, view: v,
    get vsel() { return this.L.flag ? -1 : this.sel } };   /* the selected place as drawn: the flag game asks about a place without ever showing which */
}
/* in play the answer panel covers the bottom of the stage: fit and centre maps in the part above it */
/* height of the answer panel as it is now (with the keyboard when it is up), in game pixels */
/* Layout measurements used by the render loop, read once and kept until something can have changed them
   (a resize of the stage, header, answer panel, keyboard or zoom buttons, a mode switch, the keyboard
   sliding). Reading them every frame forced a synchronous layout inside requestAnimationFrame. */
let LAY = null;
function relayout() { LAY = null; fitZoom(); if (P) P.lblDirty = true; homeFit(); reframe(); wake() }
/* the answer panel grew or shrank (a longer message wraps to two lines on a narrow phone) while auto-next's framing is
   still on screen, or on its way: frame the place again in the open map as it is now */
function reframe() { const fr = P && P.framed; if (!fr || mode !== 'play' || P.sel !== fr.i) return; const v = P.view, w = tweens.find(t => t.o === v);
  if (!w && !atView(v, fr.to)) { P.framed = null; return } frameOn(P.L.feats[fr.i]) }
function homeFit() { if (mode === 'browse' && P && P.home && !busy && !P.transit && atView(P.view, P.home)) { LAY = null; resetHome() } }   /* the home screen still at its home view: refit it (the game card grew, the window turned) */
/* a view is (still) at another: the same zoom and centre (a globe's longitude is free: the world spins on the home screen) */
const atView = (v, h) => P && P.L.kind === 'globe' ? Math.abs(v.zoom - h.zoom) < 1e-3 && Math.abs(v.phi - h.phi) < 1e-3 && (isWorld(P.L) || Math.abs(v.lam - h.lam) < 1e-3)
  : Math.abs(v.z / h.z - 1) < 1e-6 && Math.abs(v.cx - h.cx) * (v.s || 1) * v.z < .51 && Math.abs(v.cy - h.cy) * (v.s || 1) * v.z < .51;   /* within the half pixel the lattice snap moves a view */
/* the zoom buttons stand between the header and the answer panel: a column where there is room, a row on short
   landscape phones (568×320, 640×360, 667×375), and hidden only if not even one button fits (pinch and the wheel still
   zoom). Measured from the panel as it rests, so it never sits under the header at any size. */
function fitZoom() {
  const z = $('.zoom'); if (!z || mode !== 'play') return;
  /* where the panel's top will rest (not where it is mid-slide): the dock is anchored to the stage bottom, and its CSS zoom scales it by UI */
  const d = $('#dock'), kb = d.classList.contains('kb-on') ? 0 : $('#kbd').offsetHeight, pt = $('#stage').getBoundingClientRect().bottom - (d.offsetHeight - kb) * UI, zr = z.getBoundingClientRect(), mi = $('#mini');
  let hb = $('header.bar').getBoundingClientRect().bottom;
  if (!mi.classList.contains('hide')) { const r = mi.getBoundingClientRect(); if (r.width && r.left < zr.right + 8 && r.right > zr.left - 8 - (zr.width ? 0 : 60)) hb = Math.max(hb, r.bottom) }   /* never under the minimap */
  const room = pt - hb;
  if (!(room > 0)) return;   /* not laid out yet */
  document.documentElement.style.setProperty('--dockh', (d.offsetHeight - kb) + 'px');   /* the zoom buttons sit on the panel as it is now (Learn's bar, a taller answer panel) */
  const need = n => (n * 44 + (n - 1) * 8 + 10) * UI + 6, m = room >= need(3) ? '' : room >= need(1) ? 'row' : 'off';
  if (z.classList.contains('row') !== (m === 'row') || z.classList.contains('off') !== (m === 'off')) { z.classList.toggle('row', m === 'row'); z.classList.toggle('off', m === 'off'); LAY = null }
}
/* the side arrows (home screen) cover the map's edges: how far in from the left and the right, CSS px */
function sides(pc) { const e = q => { const el = $(q); if (!el || el.offsetParent === null) return null; const r = el.getBoundingClientRect(); return r.width ? r : null }, a = e('#prev'), c = e('#next');
  return [a ? Math.max(0, a.right - pc.left) : 0, c ? Math.max(0, pc.right - c.left) : 0] }
function lay() {
  if (LAY) return LAY;
  const pc = $('#pc').getBoundingClientRect(), lb = $('#lbl').getBoundingClientRect(), hb = $('header.bar').getBoundingClientRect(), st = $('#stage').getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  const snap = a => (Math.floor(a * dpr + 1e-6) - a * dpr) / dpr;   /* back to the device-pixel grid (0 or a fraction of a pixel up/left) */
  (LAY = { pc: { width: st.width, height: st.height, ox: snap(st.left), oy: snap(st.top) },   /* the map canvas covers the stage (surf) */ lbl: { width: lb.width, height: lb.height }, hdr: hb.bottom - st.top, sheetH: $('#sheet').offsetHeight || $('#donebar').offsetHeight || 0, side: sides(pc), kbdH: $('#kbd').offsetHeight || 0, zoomW: $('.zoom').offsetWidth || 0 });
  LAY.av = placeArrows(LAY) ? [] : arrowBoxes(st); return LAY;
}
/* the home screen's side arrows and their captions, [x0, y0, x1, y1] in CSS px from the map's top left (the home globe keeps clear of them) */
const arrowBoxes = pc => ['#prev', '#next', '#prevcap', '#nextcap'].map(q => { const e = $(q); if (!e || e.offsetParent === null) return null; const r = e.getBoundingClientRect(); return r.width && r.height ? [r.left - pc.left, r.top - pc.top, r.right - pc.left, r.bottom - pc.top] : null }).filter(Boolean);
/* The home globe (The World on the home screen): a whole number of pixels across, centred on the screen's middle
   column, clear of the screen's sides (16 CSS px), the title plaque (16) and the game card (24); and clear of the
   side arrows and their captions (4) when that keeps it at least 3/4 of that size and near the middle of the free
   space (a portrait phone has no such room: there the arrows stand on its rim). { R, oy } in game pixels, with the
   disc's top on a whole pixel. Cached per layout. */
function homeDisc(s) {
  const l = lay(), key = s.W + 'x' + s.fullH + '/' + s.px + '/' + l.hdr + '/' + l.av.map(b => b.map(Math.round).join()).join(';');
  if (s.hd && s.hd.key === key) return s.hd;
  const out = discFit(s.W, s.fullH, s.px, l);
  return (s.hd = { key, R: out.R, oy: out.top + out.R - s.H / 2 });
}
const RIMW = 3;   /* the atmosphere rim stands RIMW px outside the disc */
function discFit(W, H, px, l) {
  const k = 1 / px, y0 = Math.ceil((l.hdr + 16) * k) + RIMW, y1 = Math.floor((l.pc.height - 24) * k) - RIMW, m = 4 * k + RIMW, cx = W / 2;
  let D = Math.min(Math.floor(W - 32 * k) - 2 * RIMW, y1 - y0); if ((D - W) & 1) D--;
  const clear = (R, cy) => l.av.every(b => { const x0 = b[0] * k - m, x1 = b[2] * k + m, ya = b[1] * k - m, yb = b[3] * k + m, dx = Math.max(x0 - cx, 0, cx - x1), dy = Math.max(ya - cy, 0, cy - yb); return dx * dx + dy * dy > R * R });
  let out = null;
  for (let d = D; d >= Math.ceil(D * .75) && !out; d -= 2) {
    const lo = y0, hi = y1 - d, mid = Math.round((lo + hi) / 2), tol = Math.round((y1 - y0) * .1);
    for (let j = 0; j <= Math.min(tol, hi - lo) && !out; j++) for (const top of j ? [mid - j, mid + j] : [mid]) if (top >= lo && top <= hi && clear(d / 2, top + d / 2)) { out = { R: d / 2, top }; break }
  }
  return out || { R: D / 2, top: Math.round((y0 + y1 - D) / 2) };
}
/* Portrait phones have no room beside the home globe: there the side arrows and their captions stand in the starfield
   under it (8 CSS px below its rim), on every card, so they never jump while the carousel turns. Returns whether. */
function placeArrows(l) {
  const els = [$('#prev'), $('#next')].filter(Boolean), W = l.pc.width, H = l.pc.height, px = pxScale(3);
  let y = null;
  if (W > 0 && H > W * 1.25 && W < 600) {
    const Wg = Math.max(8, Math.round(W / px)), Hg = Math.max(8, Math.round(H / px)), f = discFit(Wg, Hg, px, { hdr: l.hdr, pc: l.pc, av: [] }), ah = els[0] ? els[0].offsetHeight : 56;
    const yy = (f.top + 2 * f.R + RIMW) * px + 8; if (yy + ah + 22 <= H - 4) y = Math.round(yy);   /* the caption under it still clears the game card */
  }
  for (const e of els) { e.style.top = y === null ? '' : y + 'px'; e.style.transform = y === null ? '' : 'none' }
  return y !== null;
}
if (window.ResizeObserver) { new ResizeObserver(() => { if (mode === 'play') fitTitle() }).observe($('.hrow'));   /* the count or the clock grew: the name beside it may need to shrink */
  const ro = new ResizeObserver(() => { if (LAY) relayout(); else { fitZoom(); homeFit() } }); for (const q of ['#stage', 'header.bar', '#sheet', '#donebar', '#kbd', '.zoom', '#lbl', '#mini']) ro.observe($(q)) }
const visDockG = s => mode === 'play' && s ? (lay().sheetH + ($('#dock').classList.contains('kb-on') ? lay().kbdH : 0)) / s.px : 0;
const dockG = s => mode === 'play' && s ? lay().sheetH / s.px : 0;
const zoomG = s => mode === 'play' && s ? (lay().zoomW + 10) / s.px : 0;
const flatFit = (L, s) => Math.min((s.W - 4 - zoomG(s)) / (L.b[2] - L.b[0]), (s.fullH - dockG(s)) / (L.b[3] - L.b[1])) * .97;
/* where a globe game opens, by its geo (shared by siblings, so usa <-> usc never moves): the main land (`main`, lon/lat
   points round the contiguous 48) is the visual centre of the open map (between the header, the side arrows or the
   zoom buttons, and the game card or the answer panel). The outlying land (`out`: Alaska, Hawaii) is all kept in view
   when that still leaves the main land at a comfortable size (`ease` of the closest zoom that fits it); else the view
   stops at that comfortable zoom, with as much of the outlying land as comes into view there (no arrows to it).
   Portrait screens use `tall` instead of `ease`: the main land stays centred and large, with Alaska and Hawaii as far as
   they come into view (a portrait fit of all 50 left the lower 48 small and off to the right). */
const HOMEFIT = { us: { c: [-96, 38], ease: .6, tall: .92,
  main: [[-124.7, 48.4], [-124.4, 40.4], [-117.1, 32.5], [-106.5, 31.8], [-97.4, 25.8], [-81.8, 24.5], [-80.1, 26.5], [-75.5, 35.2], [-67, 44.8], [-69.2, 47.4], [-95.2, 49.4], [-110, 49], [-87.5, 30.2]],
  out: [[-168.1, 65.6], [-156.8, 71.4], [-141, 69.6], [-130, 55.9], [-163, 54.8], [-152.4, 57.2], [-160.2, 22.2], [-154.8, 19.5], [-155.7, 18.9]] } };
/* the open part of the map, in surface pixels: [x0, y0, x1, y1] */
function openBox(s) {
  const l = lay(), k = 1 / s.px, play = mode === 'play';
  return [play ? 0 : l.side[0] * k, l.hdr * k, s.W - (play ? zoomG(s) : l.side[1] * k), s.H - visDockG(s)];
}
function globeFit(F, s) {
  const b = openBox(s), mx = (b[2] - b[0]) * .05, my = (b[3] - b[1]) * .05, T = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
  const oy = mode === 'play' ? -Math.round(visDockG(s) / 2) : 0, R0 = Math.min(s.W, s.fullH - dockG(s)) * .44;
  /* turn the globe so that at(v) (a screen point) lands on T */
  const aim = (z, at) => { const v = { lam: F.c[0], phi: F.c[1], R: R0 * z, oy };
    for (let i = 0; i < 40; i++) { const [x, y] = at(v), dx = x - T[0], dy = y - T[1]; if (Math.abs(dx) + Math.abs(dy) < .01) break; v.lam += dx / (v.R * Math.cos(v.phi * RAD)) / RAD * .9; v.phi = Math.max(-80, Math.min(80, v.phi - dy / v.R / RAD * .9)) }
    return v };
  const pr = (v, p) => gproj(v, p[0], p[1], s.W, s.H);
  const onC = v => pr(v, F.c), all = F.main.concat(F.out);
  const fits = (v, pts) => pts.every(p => { const [x, y, c] = pr(v, p); return c > .1 && x > b[0] + mx && x < b[2] - mx && y > b[1] + my && y < b[3] - my });
  const best = (pts, at) => { for (let i = 0; i <= 120; i++) { const z = Math.round((6 - i * .05) * 100) / 100; if (z < .8) break; const v = aim(z, at); if (fits(v, pts)) return [z, v] } return [.8, aim(.8, at)] };
  const main = best(F.main, onC), cen = best(all, onC);
  if (cen[0] >= main[0] * F.ease) return outV(cen[1], cen[0]);
  const z = Math.round(main[0] * F.ease * 20) / 20; return outV(aim(z, onC), z);   /* the outlying land as far as it comes into view */
}
const outV = (v, z) => ({ lam: +v.lam.toFixed(4), phi: +v.phi.toFixed(4), zoom: z, R: 0 });
/* where a flat game opens (lon0, lat0, lon1, lat1); "Show the whole map" still shows everything */
const HOMEBOX = { nyhd: [-74.025, 40.665, -73.935, 40.81] };
function homeView(L, whole) {
  const hb = !whole && HOMEBOX[L.key], s0 = surfFor(L);
  if (hb && s0 && L.kind !== 'globe') {
    const [ax, ay] = L.P('', hb[0], hb[3]), [bx, by] = L.P('', hb[2], hb[1]), fit = flatFit(L, s0);
    const z = Math.max(1, Math.min((s0.W - zoomG(s0)) / ((bx - ax) * fit), (s0.fullH - dockG(s0)) / ((by - ay) * fit)));
    return inData(L, { z, cx: (ax + bx) / 2 + zoomG(s0) / 2 / (fit * z), cy: (ay + by) / 2 + dockG(s0) / 2 / (fit * z), s: 0 }, s0);
  }
  if (L.kind === 'globe') {
    const a = ANCH[L.key] || [L.center[0], L.center[1], L.zoom || 1.15], wide = s0 && s0.W / Math.max(1, s0.fullH) > 1.25;
    if (s0 && HOMEFIT[L.geo]) return globeFit(wide ? HOMEFIT[L.geo] : { ...HOMEFIT[L.geo], ease: HOMEFIT[L.geo].tall || HOMEFIT[L.geo].ease }, s0);   /* landscape: the main land in the middle of the open map, one view for every game on this globe (siblings) */
    return { lam: a[0], phi: a[1], zoom: wide && isWorld(L) ? 1.0 : L.zoom || a[2], R: 0 };
  }
  /* the subway's bounding box has empty Westchester/NJ at the top: sit the map lower so Coney Island clears the dock */
  const s = s0, sh = s && L.kind !== 'globe' ? dockG(s) / 2 / flatFit(L, s) : 0;
  return inData(L, { z: 1, cx: (L.b[0] + L.b[2]) / 2 + (s && L.kind !== 'globe' ? zoomG(s) / 2 / flatFit(L, s) : 0), cy: (L.b[1] + L.b[3]) / 2 + sh + (L.key === 'nysub' && !sh ? .12 * (L.b[3] - L.b[1]) : 0), s: 0 }, s);
}
/* the pixel surface a game is drawn on (made now if the first frame has not made it yet), so a home view is measured on it */
function surfFor(L) { const r = lay().pc; return r.width > 0 && r.height > 0 ? surf($('#pc'), pxScale(L.kind === 'globe' ? 3 : 2), r) : $('#pc')._s }
function setMode(m) {
  for (const b of window.__offPool || []) b.classList.add('hide');
  if (m !== 'play') showKbd(false); togglePanel(false);
  mode = m; const el = $('#main'); el.classList.toggle('browse', m === 'browse'); el.classList.toggle('playing', m === 'play'); if (m !== 'play') { $('#flagbox').classList.add('hide'); el.classList.remove('flagging'); flagTok++ }
  LAY = null; $('#lbl').style.transform = ''; LC = null; $('#lbl').getContext('2d').clearRect(0, 0, 9999, 9999); $('#mini').classList.add('hide'); if (P) P.lblDirty = true; fitZoom(); setTimeout(fitZoom, 320); wake();   /* again once the panel has slid in */
}
function renderCard(k) {
  k = k || (P && P.key); if (!k) return; const L = LV[k], [title, what] = CARD[k] || [L.name, () => L.sub];
  if (window.KM_THEMES && KM_THEMES.sync) KM_THEMES.sync(k);   /* the header's theme button follows the game on the card */
  const pr = progOf(k), n = L.req ? L.req.length : 0, got = pr.s.length + pr.r.length, b = save.best[k], done = pr.done || (n && got >= n);
  $('#cgroup').textContent = what(n); $('#ctitle').textContent = title;
  $('#cbar').style.width = (done ? 100 : Math.round(100 * got / Math.max(1, n))) + '%';
  $('#cnum').textContent = done ? 'Complete!' : `${got} / ${n}`;
  $('#cbest').textContent = b ? 'Best ' + fmt(b.t) : '';
  $('#cplay').textContent = done ? 'Play again' : got ? 'Keep going' : 'Play';
  $('#crestart').classList.toggle('hide', !got || !!done);
  const list = games(), i = list.indexOf(k), nm = j => (CARD[list[(j + list.length) % list.length]] || [])[2] || '';
  $('#dots').innerHTML = list.map((g, j) => `<i class="${j === i ? 'on' : ''}"></i>`).join('');
  $('#prevcap').textContent = nm(i - 1); $('#nextcap').textContent = nm(i + 1);
  const r = document.documentElement.style, [, , ln, a, h] = thOf(k).css; r.setProperty('--acc', a); r.setProperty('--hot', h); r.setProperty('--line', ln);
}
async function preview(k, v, quiet) {
  const L = LV[k]; await prepare(L); if (!quiet) theme(k); else { th = thOf(k); artKey = k }   /* quiet (the globe during a fly-over): its own palette at once, the page's colours untouched, so no colour of the map left behind (an NYC kind colour) reaches it */
  const h0 = homeView(L); P = makeState(k, Object.assign({}, h0, v || {}), false); P.home = h0; if (quiet) P.transit = true; else renderCard(k); setMode('browse');
}
const nearAngle = (from, to) => { while (to - from > 180) to -= 360; while (to - from < -180) to += 360; return to };
/* zoom out, then pan, then zoom in: never pan while zoomed in */
async function flyGlobe(to) {
  const v = P.view, lt = nearAngle(v.lam, to[0]), dist = Math.hypot((lt - v.lam) * Math.cos(((v.phi + to[1]) / 2) * RAD), to[1] - v.phi);
  if (REDUCED) { Object.assign(v, { lam: lt, phi: to[1], zoom: to[2] }); return }
  if (dist < 12) { await tween(v, { lam: lt, phi: to[1], zoom: to[2] }, 600); return }
  if (v.zoom > 1.5) await tween(v, { zoom: 1.3 }, 220);
  await tween(v, { lam: lt, phi: to[1] }, Math.min(520, 200 + dist * 2.5));
  await tween(v, { zoom: to[2] }, 300);
}
/* pixel dissolve over the map: covers from a point outward (zoom in) or from the edges inward (zoom out) */
let wipeCells = null, wipeKey = '';
function wipe(on, ms, col, from) {
  $('#wipe').classList.remove('hide');
  const cv = $('#dc'), sw = surf(cv, 10), c = sw.ctx, W = sw.W, H = sw.H, key = W + 'x' + H + ':' + (from ? from.join(',') : 'edge');
  if (wipeKey !== key) {
    const fx = from ? from[0] * W : W / 2, fy = from ? from[1] * H : H / 2, maxd = Math.hypot(W, H);
    wipeCells = [...Array(W * H).keys()].map(q => { const x = q % W, y = q / W | 0, d = Math.hypot(x - fx, y - fy) / maxd; return [q, (from ? d : 1 - d) + Math.random() * .15] }).sort((a, b) => a[1] - b[1]).map(a => a[0]); wipeKey = key;
  }
  if (on) c.clearRect(0, 0, W, H);
  if (REDUCED) ms = Math.min(ms, 150);
  return new Promise(done => { const t0 = performance.now(); let n = 0; const st = t => { const k = Math.min(1, (t - t0) / ms), m = Math.floor(k * wipeCells.length); for (; n < m; n++) { const q = on ? wipeCells[n] : wipeCells[wipeCells.length - 1 - n], x = q % W, y = q / W | 0; if (on) { c.fillStyle = (x + y) % 2 ? col[0] : col[1]; c.fillRect(x, y, 1, 1) } else c.clearRect(x, y, 1, 1) } if (k < 1) requestAnimationFrame(st); else { if (!on) $('#wipe').classList.add('hide'); done() } }; requestAnimationFrame(st) });
}
const inFlat = (A, lon, lat) => { if (A.kind === 'globe') return false; const [x, y] = A.P('', lon, lat); return x >= A.b[0] && x <= A.b[2] && y >= A.b[1] && y <= A.b[3] };
const screenOf = (A, lon, lat) => { const s = $('#pc')._s, v = P.view; if (!s) return [.5, .5]; if (A.kind === 'globe') { const [x, y] = gproj(v, lon, lat, s.W, s.H); return [x / s.W, y / s.H] } const [ux, uy] = A.P('', lon, lat), k = v.s * v.z; return [(s.W / 2 + (ux - v.cx) * k) / s.W, (s.H / 2 + (uy - v.cy) * k) / s.H] };
let pendGo = null;
/* Sibling games (LV geo: Philippine islands and provinces, US states and capitals) are one map with other borders, drawn
   with the same projection, bounds and home view, and their scenes share one placement (docs/siblings.md). Switching
   between them keeps the view exactly and dissolves the old frame into the new one on the pixel grid (an ordered 4x4
   dither, so every pixel is wholly old or wholly new: crisp pixel art, and pixels that are the same in both, such as the
   sea and the decorations, never change). The old labels fade out while the new ones fade in. */
let XF_MS = 360;
let xfEnd = null;
async function siblingSwap(k) {
  const s = $('#pc')._s, old = s && s.W && s.ctx.getImageData(0, 0, s.W, s.H), lb = $('#lbl'), v = {}, o = P.view;
  for (const q of P.L.kind === 'globe' ? ['lam', 'phi', 'zoom', 'oy'] : ['z', 'cx', 'cy', 's']) if (q in o) v[q] = o[q];
  stopTweens(o);
  const lc = document.createElement('canvas'); lc.width = lb.width; lc.height = lb.height; if (lb.width && lb.height) lc.getContext('2d').drawImage(lb, 0, 0);
  await preview(k, v); P.dirty = P.lblDirty = P.redraw = true; update(performance.now());   /* the new game's first frame, at once, under the old one */
  if (!old || REDUCED) return;
  await xfade(old, lc);
}
function xfade(old, lc) {
  if (xfEnd) xfEnd();
  const cv = $('#xf'), c = cv.getContext('2d'), W = old.width, H = old.height, d = old.data, ll = $('#xfl'), lb = $('#lbl');
  cv.width = W; cv.height = H; c.putImageData(old, 0, 0); cv.classList.remove('hide');
  ll.width = lc.width; ll.height = lc.height; ll.getContext('2d').drawImage(lc, 0, 0); ll.classList.remove('hide');
  for (const [e, a, b] of [[ll, 1, 0], [lb, 0, 1]]) { e.style.transition = 'none'; e.style.opacity = a; void e.offsetWidth; e.style.transition = `opacity ${XF_MS}ms steps(6)`; e.style.opacity = b }
  return new Promise(done => {
    let lv = -1, live = true; const t0 = performance.now();
    const end = xfEnd = () => { if (!live) return; live = false; xfEnd = null; cv.classList.add('hide'); ll.classList.add('hide'); for (const e of [ll, lb]) { e.style.transition = ''; e.style.opacity = '' } done() };
    const st = t => { if (!live) return; const q = Math.min(1, (t - t0) / XF_MS), L = Math.floor(q * 16);
      if (L !== lv) { lv = L; for (let y = 0, i = 3; y < H; y++) for (let x = 0; x < W; x++, i += 4) if (bay(x, y) * 16 < L) d[i] = 0; c.putImageData(old, 0, 0) }
      if (q < 1) requestAnimationFrame(st); else end() };
    requestAnimationFrame(st);
  });
}
async function goTo(k, thenPlay) {
  if (busy) { pendGo = [k, thenPlay]; return }   /* chosen during a transition: go there once it ends */
  if (!P || k === P.key) { if (thenPlay && P && k === P.key) play(); return } busy = true;
  const card = $('#card'), list = games(), dir = list.indexOf(k) >= list.indexOf(P.key) ? 1 : -1;
  card.classList.remove('slide-l', 'slide-r'); void card.offsetWidth; card.classList.add(dir > 0 ? 'slide-l' : 'slide-r', 'busy');
  renderCard(k);
  try {
    const A = P.L, B = LV[k]; await prepare(B);
    const b = ANCH[k], col = [thOf(k).css[1], thOf(k).css[0]], deeper = (B.lvl || 0) > (A.lvl || 0), pt = screenOf(A, B.center[0], B.center[1]);
    const sib = A.geo && A.geo === B.geo && A.kind === B.kind;
    if (sib) { blip(440, .06, 0, 'move'); await siblingSwap(k) }   /* the same map with other borders: no flight, no wipe */
    else { blip(deeper ? 520 : 380, .12, deeper ? 700 : 300, 'move');
    if (A.kind !== 'globe' && B.kind !== 'globe' && inFlat(A, B.center[0], B.center[1])) {
      if (deeper) { const [x, y] = A.P('', B.center[0], B.center[1]); await Promise.all([tween(P.view, { cx: x, cy: y, z: Math.min(24, P.view.z * 5) }, REDUCED ? 1 : 450), sleep(REDUCED ? 0 : 250).then(() => wipe(true, 220, col, pt))]) }
      else await wipe(true, 220, col, pt);
      await preview(k, deeper ? { z: .7 * (homeView(B).z || 1) } : {});
      await Promise.all([wipe(false, 240, col, [.5, .5]), deeper && !REDUCED ? tween(P.view, { z: P.home.z }, 320) : 0]); if (deeper && REDUCED) P.view.z = P.home.z;   /* lands on the game's home view (not z 1: a HOMEBOX game opens closer) */
    } else if (B.kind !== 'globe' && A.kind !== 'globe' && inFlat(B, A.center[0], A.center[1])) {
      await Promise.all([tween(P.view, { z: Math.max(.5, P.view.z * .6) }, REDUCED ? 1 : 250), sleep(80).then(() => wipe(true, 200, col))]);
      const [x, y] = B.P('', A.center[0], A.center[1]);
      await preview(k, { cx: x, cy: y, z: 4 }); await Promise.all([wipe(false, 220, col), REDUCED ? 0 : tween(P.view, homeView(B), 520)]);
    } else {
      if (A.kind !== 'globe') {
        const a = ANCH[A.key], sp = ['#050a14', '#0b1a33'];
        await Promise.all([tween(P.view, { z: Math.max(.5, P.view.z * .6) }, REDUCED ? 1 : 170), wipe(true, 160, sp)]);
        await preview('world', { lam: a[0], phi: a[1], zoom: a[2] }, true); await wipe(false, 170, sp);
      }
      P.transit = true; theme(P.key); if (isWorld(P.L)) artKey = 'home'; /* fly in the globe's own colours, not the game we left */
      if (B.kind === 'globe') { const h = homeView(B); await flyGlobe([h.lam, h.phi, h.zoom]) } else await flyGlobe(b);   /* a globe game: straight to its own home view (portrait phones fit all 50 states) */
      if (B.kind === 'globe' && B.key === P.key) { /* already there */ }
      else if (B.kind === 'globe') { await wipe(true, 160, col, [.5, .5]); await preview(k, { lam: P.view.lam, phi: P.view.phi, zoom: P.view.zoom }); await wipe(false, 200, col, [.5, .5]) }
      else { await wipe(true, 160, col, [.5, .5]); await preview(k, { z: .65 * (homeView(B).z || 1) }); await Promise.all([wipe(false, 200, col, [.5, .5]), REDUCED ? 0 : tween(P.view, { z: P.home.z }, 320)]); if (REDUCED) P.view.z = P.home.z }
    } }
    if (P.key !== k) await preview(k);
    else if (!sib && P.home) { stopTweens(P.view); Object.assign(P.view, P.home); if (P.L.kind === 'globe') P.view.oy = 0 }   /* land exactly on the home view: a zoom tween leaves the centre where the per-frame pixel-lattice snap moved it */
    P.transit = false; P.dirty = P.lblDirty = true; save.cur = k; persist();
  } catch (e) { toast('That map could not be loaded.', true) }
  card.classList.remove('busy'); busy = false; renderCard(); LAY = null; homeFit();   /* the card may have changed height during the flight */ if (window.KM_THEMES && KM_THEMES.flush) KM_THEMES.flush();   /* a theme tap made during the flight */
  if (thenPlay && P && P.key === k) play();
  if (pendGo) { const [k2, p2] = pendGo; pendGo = null; if (k2 !== k || p2) setTimeout(() => goTo(k2, p2), 0) }
}
let pendStep = 0;
const step = d => { const list = games(); if (!P) return; if (busy) { pendStep += d; return } const i = list.indexOf(P.key); goTo(list[(i + d + list.length) % list.length]).then(() => { const n = pendStep; pendStep = 0; if (n) step(n) }) };

function play() {
  if (!P || busy) return; const k = P.key, L = P.L;
  if (L.flag && plazaOn()) { if (!busy) leaveUN(play); return }   /* World Flags is played on the globe: from Learn at the UN, back out first */
  let pr = progOf(k);
  if (pr.done || pr.s.length + pr.r.length >= L.req.length) { pr = save.prog[k] = { s: [], r: [], t: 0 }; P.solved = new Set(); P.rev = new Set(); P.done = false }
  else { P.solved = new Set(pr.s); P.rev = new Set(pr.r); P.done = false }
  P.lblDirty = P.miniDirty = P.dirty = P.redraw = true;
  P.preview = false; P.base = pr.t || 0; P.t0 = performance.now(); paused = false;
  if (pr.v && !L.flag) Object.assign(P.view, pr.v);
  const tt = CARD[k] ? CARD[k][0] : L.name, shared = CAROUSEL.some(o => o !== k && CARD[o] && CARD[o][0] === tt);
  $('#lname').textContent = shared ? ({ world: 'The World', usa: 'US States', usc: 'State Capitals', nyc: 'NYC Neighborhoods', nysub: 'NYC Subway', nyhd: 'NYC Historic Districts', phi: 'Philippine Islands', php: 'Philippine Provinces' }[k] || CARD[k][2]) : tt;
  fitTitle();
  setMode('play'); setSel(-1); hud(); save.cur = k; persist(); blip(660, .08, 0, 'move');
  if (L.flag) { P.kbOff = SHORT_SCREEN(); P.fq = save.flagQ || 'flag'; P.unView = false; P.look = null; P.upAt = new Map(); warmFlags(L); flagStart() }   /* the flag game: a flag from the start (the panel is up, and the keyboard with it in Name the flag), on the globe */
  if (L.kind !== 'globe' || L.key === 'usa' || L.key === 'usc') { const h = homeView(L); if (L.kind !== 'globe') P.home = Object.assign({}, h); if (!pr.v) Object.assign(P.view, h) }   /* refit with room for the answer panel (US globes on a phone: all 50 states); [framework] P.home: the view this game opens at */
  if (L.flag ? !save.tipFlag : !save.tip) { $('#tip').dataset.kind = L.flag ? 'flag' : ''; $('.how:not(.flaghow)').classList.toggle('hide', !!L.flag); $('.flaghow').classList.toggle('hide', !L.flag); overlay('tip', true) }   /* World Flags has its own: it is played with a flag, not a map */
  if (L.kind !== 'globe' || P.view.zoom < 3) P.dirty = true;
  setTimeout(() => { if (P && P.key === k && navigator.onLine !== false) downloadWiki(true, k) }, 4000);   /* this game's summaries, for offline */
}
/* long game names ("Philippine Provinces") shrink to fit the header instead of being cut off */
/* the pixel font stays sharp only at whole-pixel sizes: shrink in whole pixels, never below 11 px; a name that would need
   less than that uses its short form ("NYC Historic Dist."), and only then goes down to 10 px with an ellipsis */
const SHORT = { 'NYC Historic Districts': 'NYC Historic Dist.', 'NYC Neighborhoods': 'NYC Neighborhds.', 'Philippine Provinces': 'PH Provinces', 'Philippine Islands': 'PH Islands', 'New York State': 'New York', 'State Capitals': 'Capitals' };
function fitTitle() {
  const e = $('#lname'); if (e.dataset.full && e.textContent !== e.dataset.full && e.textContent !== SHORT[e.dataset.full]) e.dataset.full = '';
  const full = e.dataset.full || (e.dataset.full = e.textContent); e.textContent = full; e.style.fontSize = e.style.fontWeight = '';
  requestAnimationFrame(() => {
    if (!e.clientWidth) return; const base = parseFloat(getComputedStyle(e).fontSize), size = () => Math.floor(base * e.clientWidth / e.scrollWidth);
    if (e.scrollWidth <= e.clientWidth) return; let z = size();
    if (z < 12) { e.style.fontWeight = '400'; z = e.scrollWidth <= e.clientWidth ? base : size() }   /* the regular weight is narrower: tried before shrinking further */
    if (z < 11 && SHORT[full]) { e.textContent = SHORT[full]; z = e.scrollWidth <= e.clientWidth ? base : size() }
    e.style.fontSize = Math.min(base, Math.max(10, z)) + 'px';
  });
}
let winT = 0;
function toBrowse(then) { if (!P) return; if (window.KM_PLAZA && KM_PLAZA.isOpen()) { if (!busy) plazaOut(then); return } clearTimeout(winT); $('#main').classList.remove('finished', 'learning'); if (P.learn) { P.learn = false; P.done = !!progOf(P.key).done } else snapshot(true);   /* Learn never saves */ P.preview = true; P.solved = new Set(); P.rev = new Set(); P.lblDirty = P.miniDirty = P.redraw = true; P.sel = -1; overlay('paused', false); paused = false; $('#guess').blur(); setMode('browse'); resetHome(); renderCard(); if (typeof then === 'function') then() }
/* the home screen always shows the game's own browse framing: no pan, zoom or slide left over from play or Learn, and no
   camera tween (auto-next, Show me, a double tap) still running. Measured after setMode('browse'): the play framing
   leaves room for the answer panel and the zoom buttons, the browse one does not */
function resetHome() { if (!P) return; stopTweens(P.view); const h = homeView(P.L); P.home = Object.assign({}, h); Object.assign(P.view, h); if (P.L.kind === 'globe') P.view.oy = 0; P.dirty = P.lblDirty = P.miniDirty = P.redraw = true; wake() }
function stopTweens(o) { for (let i = tweens.length - 1; i >= 0; i--) if (tweens[i].o === o) { const w = tweens.splice(i, 1)[0]; w.r() } }

/* the game list is grouped by place, with cities nested inside their state or country */
const TREE = [['The World', ['world', 'flg']], ['United States', ['usa', 'usc']], ['New York', ['ny', ['New York City', ['nyc', 'nysub', 'nyhd']]]],
  ['Philippines', ['phi', 'php', ['Metro Manila', ['mnl']], ['Baguio', ['bag']]]]];
const LIST_NAME = { world: 'Countries', flg: 'Flags', usa: 'States', usc: 'State capitals', ny: 'Counties', nyc: 'Neighborhoods', nysub: 'Subway stations', nyhd: 'Historic districts', phi: 'Major islands', php: 'Provinces', mnl: 'Cities and towns', bag: 'Barangays' };
/* which top-level place (World, United States, New York, Philippines) a game belongs to */
const placeOf = k => { const has = n => n.some(c => typeof c === 'string' ? c === k : has(c[1])); const t = TREE.find(([, kids]) => has(kids)); return t ? t[0] : '' };
function renderList(q) {
  q = norm2(q);
  const match = (k, path) => {
    if (!q) return true; const n = LV[k].req ? LV[k].req.length : 0, [title, what] = CARD[k] || [LV[k].name, () => LV[k].sub];
    const words = norm2(path + ' ' + title + ' ' + what(n) + ' ' + LIST_NAME[k] + ' ' + (SEARCH[k] || '')).split(' ');
    return q.split(' ').every(w => words.some(x => x.startsWith(w) || (w.length >= 5 && lev(x.slice(0, w.length + 1), w) <= 1) || (w.length >= 5 && lev(x, w) <= 2)));
  };
  const item = k => {
    const ok = available(k), n = LV[k].req ? LV[k].req.length : 0, pr = save.prog[k], got = pr ? pr.s.length + pr.r.length : 0, b = save.best[k];
    const pct = n ? Math.round(100 * (pr && pr.done ? 1 : got / n)) : 0, cnt = ok && n ? n + ' ' : '';
    return `<button class="grow${P && P.key === k ? ' cur' : ''}" data-k="${k}" ${ok ? '' : 'disabled'}><span><b>${cnt}${cnt ? LIST_NAME[k].toLowerCase() : LIST_NAME[k]}</b><small>${ok ? (pr && pr.done ? 'Complete' : got ? got + ' / ' + n + ' named' : 'Not started') : 'Coming soon'}</small></span><span class="gst">${b ? 'Best ' + fmt(b.t) : ''}</span><i style="width:${pct}%"></i></button>`;
  };
  const group = (name, kids, path, depth) => {
    let inner = '';
    for (const c of kids) inner += typeof c === 'string' ? (LV[c] && match(c, path + ' ' + name) ? item(c) : '') : group(c[0], c[1], path + ' ' + name, depth + 1);
    if (!inner) return '';
    return depth ? `<div class="gsub"><h4>${name}</h4>${inner}</div>` : `<section class="gsec"><h3>${name}</h3>${inner}</section>`;
  };
  let html = ''; for (const [name, kids] of TREE) html += group(name, kids, '', 0);
  $('#glist').innerHTML = html || `<p class="empty">Nothing called “${q.replace(/[<>&"]/g, '')}” yet.</p><button class="link" id="gall">Show all games</button>`;
  const ga = $('#gall'); if (ga) ga.onclick = () => { $('#gsearch').value = ''; renderList('') };
  if (!q) { const c = $('#glist .cur'); if (c) requestAnimationFrame(() => c.scrollIntoView({ block: 'center' })) }
}
const norm2 = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const elapsed = () => P && !P.preview ? P.base + (P.done || paused ? 0 : performance.now() - P.t0) : (P ? P.base : 0);
function snapshot(now) {
  if (!P || P.preview || P.transit || P.learn) return;
  const pr = progOf(P.key); pr.s = [...P.solved]; pr.r = [...P.rev]; if (!P.done) pr.t = elapsed();
  const v = P.view; pr.v = P.L.kind === 'globe' ? { lam: v.lam, phi: v.phi, zoom: v.zoom } : { z: v.z, cx: v.cx, cy: v.cy };
  persist(now);
}
function leave() { snapshot(true) }
function hud() { if (!P) return; const n = P.solved.size + P.rev.size, N = P.L.req.length; $('#lprog').innerHTML = `${n} / ${N}<span class="pn"> named</span>&nbsp;▾`; if (P.L.flag) syncFlagUI(); if (!$('#gpanel').classList.contains('hide')) renderGroups() }
let askNote = '', askT = 0;
function say(msg, kind, ms) { if (P) P.confirm = null; askNote = msg; const a = $('#ask'); a.textContent = msg; a.className = kind || ''; clearTimeout(askT); askT = setTimeout(() => { askNote = ''; if (P) setAsk() }, ms || 2400) }
/* spelling help: the typed answer struck through, the name it matched beside it. Only while this shows does a second Guess accept it */
const CONFIRM_MS = 6000;
function askConfirm(f, typed) {
  say('', 'good confirm', CONFIRM_MS); askNote = 'confirm'; P.confirm = { id: f.id, v: typed };
  const a = $('#ask'), s = document.createElement('s'), b = document.createElement('b'), how = document.createElement('span');
  s.textContent = typed.trim(); b.textContent = f.name; how.className = 'cfm'; how.textContent = `${TAP === 'Click' ? 'Enter' : 'Guess'} again to confirm`;
  a.replaceChildren(s, document.createTextNode(' '), b, document.createTextNode('?'), how);
  clearTimeout(askT); askT = setTimeout(endConfirm, CONFIRM_MS);
}
function endConfirm() { clearTimeout(askT); askNote = ''; if (P) { P.confirm = null; setAsk() } }
const TAP = matchMedia('(hover:hover) and (pointer:fine)').matches ? 'Click' : 'Tap', tap_ = TAP.toLowerCase();   /* the right verb for a mouse or a finger */
function setAsk() { if (!P || askNote) return; const a = $('#ask'), on = P.sel >= 0, an = /^[aeiou]/i.test(P.L.unit) ? 'an' : 'a'; a.className = on ? 'on' : ''; a.textContent = flagMode() ? flagAsk() : on ? (LY(P.L) && LY(P.L).ask ? LY(P.L).ask(P.L.feats[P.sel]) : `Which ${P.L.unit} is this?`) : `${TAP} ${an} ${P.L.unit} on the map`; }
/* ---------- the flag game (docs/flags.md) ----------
   The same globe and countries as the world game, played on the globe. A flag is shown in the answer panel: in Name the
   flag you type its country, in Find the flag you tap its country on the globe. Either way the country counts once, in one
   list (P.solved, P.rev: save.prog.flg). The map never shows which place is asked (P.vsel). A right answer turns the globe
   to the country and a small pixel flag goes up on it. The next flag comes at once, at random from the countries still to
   name. The UN plaza (js/plaza.js) is where the flags collected fly: the UN button, Learn, and the finale. */
const FLAG_W = 48, FLAG_H = 32;   /* the panel's flag box, in units of flagScale(): 3:2 */
const flagImgs = new Map(); let flagTok = 0;
const flagUrl = c => 'flags/' + c + (/\.\w+$/.test(c) ? '' : '.svg');
function flagImg(c) {
  let p = flagImgs.get(c); if (p) return p;
  p = new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => { flagImgs.delete(c); no(new Error('flag')) }; im.src = flagUrl(c) }); flagImgs.set(c, p); return p;
}
const flagMode = () => !!(P && P.L.flag && !P.learn && !P.done && !P.preview);
function flagScale() {   /* css pixels per box unit: 3 on a phone, 2.5 on a computer, 2 on a tablet or a landscape phone */
  const small = matchMedia('(orientation:landscape) and (max-height:500px)').matches || matchMedia('(hover:hover) and (pointer:fine)').matches || Math.min(innerWidth, innerHeight) >= 700 || innerHeight < 600;   /* (a tablet's UI zoom would make it huge; a small phone has no room) */
  return (small ? (matchMedia('(hover:hover) and (pointer:fine)').matches ? 2.5 : 2) : 3) * (UI || 1);   /* a computer has room for a larger flag; a tablet or a phone on its side keeps the map's share of the screen */
}
/* The flag asked is the real flag file, not pixel art: the owner's decision (2026-12-05, docs/flags.md "The flag in the
   panel"), a deliberate exception to the style guide. The SVG is shown as it is, at its own shape, as large as fits the box,
   drawn smooth by the browser at any zoom. Pixel flags appear only once a country is named (on the globe and at the UN). */
function fitFlag(el, im, bw, bh) {
  const ar = (im.naturalWidth || 3) / (im.naturalHeight || 2), w = Math.min(bw, bh * ar), h = w / ar;
  el.style.width = Math.round(w) + 'px'; el.style.height = Math.round(h) + 'px';
}
async function drawFlag(f) {
  const el = $('#flagc'), tok = ++flagTok, c = P && P.L.fcode && P.L.fcode[f.id]; if (!c) return;
  el.classList.add('wait');   /* never the last flag while the next one loads */
  let im; try { im = await flagImg(c) } catch (e) { return }   /* a flag that cannot load: an empty box */
  if (tok !== flagTok || !P) return;
  const k = flagScale(); fitFlag(el, im, FLAG_W * k, FLAG_H * k); el.src = im.src; el.classList.remove('wait'); LAY = null; wake();
}
/* the web version keeps a flag once seen (sw.js): the flag game asks for all of them, one at a time while it is played, so it works offline after one game */
let flagWarm = 0;
function warmFlags(L) {
  if (flagWarm || !L.fcode) return; const codes = [...new Set(Object.values(L.fcode))]; let i = 0; flagWarm = 1;
  const next = () => { if (i >= codes.length) return; flagImg(codes[i++]).catch(() => {}).then(() => setTimeout(next, 60)) }; setTimeout(next, 1500);
}
function syncFlag() {
  syncFlagUI(); const on = flagMode() && P.fq !== 'look' && !P.unView && P.sel >= 0, box = $('#flagbox'); box.classList.toggle('hide', !on); $('#main').classList.toggle('flagging', flagMode());
  if (!on) { flagTok++; return }
  const k = flagScale(); box.style.width = Math.round(FLAG_W * k) + 4 + 'px'; box.style.height = Math.round(FLAG_H * k) + 4 + 'px';   /* a fixed box, whatever the flag's shape: the panel never changes size between flags or while one loads */
  drawFlag(P.L.feats[P.sel]);
}
/* the next flag: a random place still to name (not the one just asked), from the group when one is given */
function flagNext(prev, group) {
  if (!P || !P.L.flag) return;
  const rest = P.L.req.filter(o => !P.solved.has(o.id) && !P.rev.has(o.id) && (!group || groupsOf(o, P.L).includes(group)));
  if (!rest.length) { if (!group) setSel(-1); return }
  const pool = rest.length > 1 ? rest.filter(o => !prev || o.id !== prev.id) : rest;
  setSel(pool[Math.floor(Math.random() * pool.length)].i, true);
}
/* ---------- pixel flags once a country is named ----------
   One door for every pixel flag drawn after a right answer: the Aseprite flag art (web/js/gen/flags.js, KM_FLAGART, waving)
   when it is there, else the plaza's reduction of the flag file (KM_PLAZA.reduce) with the plaza's simple wave (the fly end,
   the last third, drops a pixel as a block). Returns a canvas of w x h + 1 rows (the wave's drop), or null while loading. */
const FPX = new Map();
function flagArt(code, w, h, t) {
  if (!code) return null;
  if (window.KM_FLAGART && KM_FLAGART.has(code)) { const r = KM_FLAGART.frame(code, w, h, t || 0); if (!r) return null; if (r.getContext) return r; const k = 'a' + code + w + 'x' + h, cv = FPX.get(k) || document.createElement('canvas'); FPX.set(k, cv); cv.width = r.width; cv.height = r.height; cv.getContext('2d').putImageData(r, 0, 0); return cv }
  const key = code + ':' + w + 'x' + h; let e = FPX.get(key);
  if (!e) { e = { d: null }; FPX.set(key, e); flagImg(code).then(im => { e.f = []; try { e.d = KM_PLAZA.reduce(im, w, h) } catch (x) { e.d = plainCloth(w, h) } if (P) { P.redraw = true; wake() } }).catch(() => FPX.delete(key)) }   /* (a page opened from file://, as the tests do, may not read the flag's pixels: a plain cloth stands in) */
  if (!e.d) return null; const ph = REDUCED || t == null ? 0 : (Math.sin(t * 3.1) > .35 ? 1 : 0);
  if (!e.f[ph]) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h + 1; const g = cv.getContext('2d'), im = g.createImageData(w, h + 1), fly = Math.ceil(w * 2 / 3);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4; if (!e.d[o + 3]) continue; const dy = ph && x >= fly ? 1 : 0, q = ((y + dy) * w + x) * 4, f = dy ? .85 : 1; im.data[q] = e.d[o] * f; im.data[q + 1] = e.d[o + 1] * f; im.data[q + 2] = e.d[o + 2] * f; im.data[q + 3] = 255 }
    g.putImageData(im, 0, 0); e.f[ph] = cv }
  return e.f[ph];
}
function plainCloth(w, h) { const d = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) { const x = i % w, c = x === w - 1 ? [196, 198, 214] : [233, 228, 230]; d.set(c, i * 4); d[i * 4 + 3] = 255 } return d }
window.KM_FLAGPX = flagArt;   /* for the plaza, once its flags go through the same door */
/* the globe: a flag on a pole at every country named, the pole's foot on the country's centre (docs/flags.md, "Flags
   after a right answer"). The flags grow with the zoom, a whole cloth size at a time (9 x 6 on the whole globe up to the
   24 x 16 close-up), so they animate with the map as it zooms in and out. Below the close-up they are the flat cloth
   (true colours, outlined: a wave breaks a small flag up); the close-up is the Aseprite waving flag, which waves for a
   while after it goes up or comes into the close-up, then rests. A flag just named climbs its pole. Readable, never a
   crowd: a flag whose box would touch one already drawn is left out (the one just named first, then the ones on screen
   a moment ago, so zooming and turning don't make them flicker, then the biggest countries), none near the rim. */
const GF = [[9, 6, 0], [12, 8, 1.9], [15, 10, 3], [18, 12, 4.5], [24, 16, 6.5]], WAVE_MS = 110, WAVE_FOR = 6000, RAISE_MS = 700;
const gfSize = z => { let k = 0; for (let i = 0; i < GF.length; i++) if (z >= GF[i][2]) k = i; return GF[k] };
function globeFlags(s, L, v, st, t) {
  const c = s.ctx, up = st.upAt || new Map(), named = L.req.filter(f => f.c && (st.solved.has(f.id) || st.rev.has(f.id)));
  if (!named.length) { s.gflags = []; return } c.imageSmoothingEnabled = false;
  const [GW, GH] = gfSize(v.zoom), big = GW === 24, art = window.KM_FLAGART;
  if (s.gfw !== GW) { if (big && s.gfw && !REDUCED) st.waveTo = Math.max(st.waveTo || 0, t + 2600); s.gfw = GW }   /* into the close-up: the flags unfurl */
  const was = new Set((s.gflags || []).map(o => o.id)), now = performance.now();
  const rank = f => up.has(f.id) && now - up.get(f.id) < WAVE_FOR ? -3e9 - up.get(f.id) : (was.has(f.id) ? -2e9 : 0) - landDeg(f) * 1e-6;
  named.sort((a, b) => rank(a) - rank(b));
  const boxes = [], waving = big && st.waveTo > t && !REDUCED; s.gflags = [];
  for (const f of named) {
    const [x0, y0, z] = gproj(v, f.c[0], f.c[1], s.W, s.H); if (z < .35) continue;
    const X = Math.round(x0), Y = Math.round(y0), top = Y - GH - 5, bx = [X - 1, top - 2, X + GW + 3, Y];
    if (bx[0] < 0 || bx[2] >= s.W || bx[1] < (s.top || 0)) continue;
    if (boxes.some(b => bx[0] <= b[2] && bx[2] >= b[0] && bx[1] <= b[3] && bx[3] >= b[1])) continue;
    const code = L.fcode && L.fcode[f.id], fl = art && art.has(code) ? (waving ? art.frame(code, GW, GH, t / 1000 + f.i * .37) : art.flatFrame(code, GW, GH)) : flagArt(code, 9, 6, null); if (!fl) continue;
    boxes.push(bx); s.gflags.push({ id: f.id, x: X, y: top });
    const r = up.has(f.id) && !REDUCED ? Math.min(1, (now - up.get(f.id)) / RAISE_MS) : 1, e = r * r * (3 - 2 * r);   /* just named: it climbs the pole */
    const fy = Math.round(Y - fl.height + (top - 1 - (Y - fl.height)) * e);
    c.fillStyle = 'rgb(28,22,30)'; c.fillRect(X - 1, Y, 3, 1); c.fillRect(X, top - 1, 1, Y - top + 1);   /* the foot and the pole, dark */
    c.fillStyle = 'rgb(232,194,90)'; c.fillRect(X, top - 2, 1, 1);   /* a gold finial */
    c.drawImage(fl, X + 1, fy);
  }
}
function flagUp(f) {   /* a country just named: its flag goes up (the plaza when it is open, else the globe) and the globe turns to it */
  if (P.upAt) P.upAt.set(f.id, performance.now()); P.waveTo = performance.now() + WAVE_FOR;
  if (plazaOn()) KM_PLAZA.raise(f.id); else flagShow(f);
}
/* ---------- the UN plaza (js/plaza.js): where the flags collected fly ----------
   During play the UN button flies the globe down to the UN headquarters in New York, then the globe dissolves into the
   plaza: every country named has its flag up. Back to the globe dissolves it again and flies out (the timer waits meanwhile).
   Learn is the plaza with every flag up, and the finale: the last country named, the globe flies there. */
const UN_AT = [-73.968, 40.749, 12];
const plazaOn = () => !!(window.KM_PLAZA && KM_PLAZA.isOpen());
const plazaReady = () => !window.KM_PLAZA || plazaOn() || !!(P && P.atUN);
const plazaApi = () => ({
  list: () => P && P.L.flag ? P.L.req.map(f => ({ id: f.id, name: f.name, code: P.L.fcode && P.L.fcode[f.id] })) : [],
  up: id => !!P && (P.solved.has(id) || P.rev.has(id)),
  tap: id => { const f = P && P.L.req.find(o => o.id === id); if (f) flagTap(f) },
  sel: () => null,
  px: () => pxScale(3), top: () => lay().hdr, reduced: REDUCED,
  asleep: () => !!document.querySelector('.over.dim:not(.hide):not(#win):not(#hello):not(#tip)'),
  show: on => { $('#main').classList.toggle('plaza', on); if (!on) { P && (P.dirty = P.lblDirty = P.redraw = true); wake() } }
});
async function toUN() {   /* on the globe: fly to New York; resolves true once there */
  if (!P || busy || !P.L.flag) return false; busy = true; P.transit = true; $('#card').classList.add('busy');
  try { stopTweens(P.view); await flyGlobe(UN_AT) } catch (e) {}
  busy = false; $('#card').classList.remove('busy'); if (!P || !P.L.flag) return false; P.transit = false; P.atUN = true; return true;
}
function plazaIn() {
  if (!window.KM_PLAZA || plazaOn() || !P) { P && (P.atUN = false); if (plazaOn()) KM_PLAZA.refresh(); return }
  P.atUN = false; const st = $('#stage').getBoundingClientRect(), l = lay(), y = st.top + (l.hdr + Math.max(l.hdr + 40, st.height - l.sheetH - l.kbdH)) / 2;
  const last = P.upAt && P.upAt.size ? [...P.upAt.keys()].pop() : [...P.solved].pop();
  KM_PLAZA.open(plazaApi(), { from: [st.left + st.width / 2, y], at: last });
}
async function plazaOut(then) {   /* Back: the plaza dissolves into the globe over New York, which flies home with the card up */
  busy = true; holdTimer(true); try { await KM_PLAZA.close() } catch (e) {} busy = false; if (P) P.unView = false;
  const v = P && { lam: P.view.lam, phi: P.view.phi, zoom: P.view.zoom }; toBrowse();
  if (P && P.L.flag && v && !REDUCED) { busy = true; P.transit = true; $('#card').classList.add('busy'); Object.assign(P.view, v); try { const h = homeView(P.L); await flyGlobe([h.lam, h.phi, h.zoom]) } catch (e) {} if (P) { resetHome(); P.transit = false } busy = false; $('#card').classList.remove('busy'); renderCard() }
  if (typeof then === 'function') then();
}
async function leaveUN(then) {   /* the plaza dissolves into the globe over New York, which flies out to the whole world */
  busy = true; try { await KM_PLAZA.close(); const h = homeView(P.L); if (!REDUCED) await flyGlobe([h.lam, h.phi, h.zoom]); else Object.assign(P.view, h) } catch (e) {}
  busy = false; if (P) { P.atUN = false; P.dirty = P.lblDirty = P.redraw = true } LAY = null; wake(); if (typeof then === 'function') then();
}
/* the UN button: see the flags collected so far, then back to the globe (the question asked waits, and so does the timer) */
async function unView(on) {
  if (!flagMode() || busy || !!P.unView === !!on) return;
  P.unView = !!on; blip(440, .06, 0, 'move'); holdTimer(true); showKbd(false); syncFlag(); setAsk();
  if (on) { if (await toUN() && P && P.unView) plazaIn() }
  else await leaveUN();
  if (!P) return; holdTimer(false); syncFlagUI(); if (!P.unView && P.fq !== 'look' && P.sel >= 0) setSel(P.sel, true); else setAsk();
  if (window.KM_PLAZA) KM_PLAZA.relayout();
}
/* a short screen (a small phone, a phone on its side): the keyboard and the flag panel would leave the globe too little
   room, so World Flags starts with the keyboard down there; a tap on the answer box or the flag brings it up */
const SHORT_SCREEN = () => innerHeight < 700;
function flagKbd() { if (!flagMode() || P.fq !== 'flag' || P.unView || $('#dock').classList.contains('kb-on') || !matchMedia('(pointer:coarse)').matches) return; P.kbOff = false; showKbd(true) }
$('#guess').addEventListener('click', flagKbd); $('#flagbox').addEventListener('click', flagKbd);
/* a right answer or "Show me": turn the globe so the country comes to the middle (the zoom stays), so you see where it is */
function flagShow(f) {
  if (!P || !f.c || P.L.kind !== 'globe' || REDUCED) return; const v = P.view;
  tween(v, { lam: nearAngle(v.lam, f.c[0]), phi: Math.max(-70, Math.min(70, f.c[1])) }, 600).then(() => { if (P) P.lblDirty = P.dirty = true });
}
/* ---------- World Flags: three kinds of question (docs/flags.md) ----------
   Chosen in the panel's bar (save.flagQ):
   - Name the flag: a flag is shown; type its country.
   - Find the flag: a flag is shown; tap its country on the globe (a wrong tap names the country tapped).
   Both name the country, once, toward the one count. Skip offers another flag; the counter's continents panel picks from one
   continent.
   - Lookalikes: "Which one is Chad?" among two to four flags that are easy to confuse; afterwards a line says how to tell
     them apart. Practice: it never changes the progress. */
const LOOK = () => (window.KM_LOOKALIKES || []).map(g => ({ ids: g.ids.filter(id => P.L.req.some(o => o.id === id)), note: g.note })).filter(g => g.ids.length > 1);
const twins = (a, b) => a !== b && (window.KM_FLAG_TWINS || []).some(t => t.includes(a) && t.includes(b));
const reqById = id => P.L.req.find(o => o.id === id);
function flagAsk() {
  if (P.unView) return '';
  if (P.fq === 'look') return P.look ? `Which one is ${reqById(P.look.target).name}?` : '';
  if (P.sel < 0) return '';
  return P.fq === 'find' ? `Where is this flag from? ${TAP} its country on the globe` : 'Which country has this flag?';
}
function syncFlagUI() {
  const on = flagMode(), m = $('#main'); $('#fbar').classList.toggle('hide', !on);
  if (!on) { $('#fchoices').classList.add('hide'); $('#fnote').classList.add('hide'); $('#fskip').classList.add('hide'); $('#fnext').classList.add('hide'); $('#funmsg').classList.add('hide'); m.classList.remove('fchoose', 'ffind', 'flook', 'unview'); return }
  for (const b of $('#fbar').querySelectorAll('[data-q]')) b.setAttribute('aria-pressed', String(b.dataset.q === P.fq));
  const un = !!P.unView, n = P.solved.size + P.rev.size, N = P.L.req.length, fu = $('#fun');
  fu.textContent = un ? 'Globe' : 'UN'; fu.setAttribute('aria-pressed', String(un)); fu.setAttribute('aria-label', un ? 'Back to the globe' : `See your ${n} flag${n === 1 ? '' : 's'} at the UN`);
  $('#funmsg').classList.toggle('hide', !un); if (un) $('#funmsg').textContent = n ? `${n} of ${N} flags fly at the UN.` : 'No flags at the UN yet: name a country and its flag goes up.';
  const choosing = P.fq === 'look' && !un;
  m.classList.toggle('unview', un); m.classList.toggle('fchoose', choosing); m.classList.toggle('ffind', P.fq === 'find' && !un); m.classList.toggle('flook', P.fq === 'look' && !un);
  $('#fchoices').classList.toggle('hide', !choosing); $('#fskip').classList.toggle('hide', P.fq === 'look' || un); $('#fnext').classList.toggle('hide', !(choosing && P.look && P.look.done));
  $('#fnote').classList.toggle('hide', !(choosing && P.look && P.look.done)); if (P.fq === 'look' && P.look) $('#fnote').textContent = P.look.note;
  $('#guess').placeholder = matchMedia('(hover: hover) and (pointer: fine)').matches ? 'Type its name, then press Enter' : 'Type its name';
  $('#gb').textContent = 'Guess';
}
/* the question in the current mode: a flag to name or find, or a lookalike set */
function flagStart() {
  if (!flagMode()) return; P.look = null;
  if (P.fq === 'look') { lookNext(); return }
  if (P.sel < 0) flagNext(); else setSel(P.sel, true);
}
function setFQ(q) {
  if (!flagMode() || P.fq === q || P.unView) return; const was = P.fq; P.fq = q; save.flagQ = q === 'flag' ? undefined : q; persist(); blip(520, .04, 0, 'tap');
  if (was === 'look') P.sel = -1;   /* from Lookalikes: a new flag; between Name and Find the flag asked stays */
  say('', ''); flagStart(); P.redraw = P.lblDirty = true; LAY = null; wake();
}
for (const b of document.querySelectorAll('#fbar [data-q]')) b.addEventListener('click', () => setFQ(b.dataset.q));
$('#fun').addEventListener('click', () => { if (P) unView(!P.unView) });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && P && P.unView && flagMode() && !busy && !(window.KM_PLAZA && KM_PLAZA.view() === 'board') && !document.querySelector('.over:not(.hide)')) { e.preventDefault(); e.stopImmediatePropagation(); unView(false) } }, true);   /* Escape at the UN: back to the globe (the board, when open, closes first: js/plaza.js) */
$('#fskip').addEventListener('click', () => { if (flagMode() && P.fq !== 'look' && !P.unView) { const f = P.sel >= 0 ? P.L.feats[P.sel] : null; flagNext(f); blip(520, .04, 0, 'tap') } });
$('#fnext').addEventListener('click', () => { if (flagMode() && P.fq === 'look') lookNext() });
/* a tap on a pole (the UN) or on the globe. A named country opens its card. At the UN a bare pole does nothing: it
   neither asks nor shows anything (its place in the A-Z row would give a country's initial away) */
function flagTap(f) {
  const named = !!(f && P && (P.solved.has(f.id) || P.rev.has(f.id)));
  if (!P || !flagMode() || busy) { if (named) openWiki(f); return }
  if (!f || !f.req) return;
  if (named) { blip(440, .05); buzz('tap'); P.flash = { id: f.id, until: performance.now() + 2000 }; P.lblDirty = true; openWiki(f); return }
  if (P.unView || P.sel < 0 || P.fq === 'look') return;
  if (P.fq === 'flag') { say('Type its name. To tap it on the globe, choose Find the flag', '', 3200); return }
  if (f.i === P.sel) { rightAnswer(f); return }   /* Find the flag: the country of the flag shown */
  blip(180, .18, 120, 'wrong'); buzz('error'); P.flash = { id: f.id, until: performance.now() + 1400 }; P.redraw = true; wake(); say(`That’s ${f.name}.`, 'bad');
}
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a };
/* Lookalikes' flags: the real flag files (like the flag asked), as wide as four fit in the panel */
function tiles(ids, right) {
  const box = $('#fchoices'), w = Math.max(160, $('#sheet').clientWidth - 24), n = 4;   /* sized for four, whatever the count: the same size in every question */
  const bw = Math.max(48, Math.min(FLAG_W * flagScale(), (w - (n - 1) * 8) / n - 10)), bh = bw * FLAG_H / FLAG_W;
  box.innerHTML = ''; box.dataset.right = right;
  for (const id of ids) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ftile'; b.dataset.id = id; b.setAttribute('aria-label', 'A flag');
    const fr = document.createElement('span'); fr.className = 'fimg'; fr.style.width = Math.round(bw) + 'px'; fr.style.height = Math.round(bh) + 'px';
    const im = document.createElement('img'); im.alt = ''; im.className = 'wait'; fr.append(im);
    const cap = document.createElement('span'); cap.className = 'fcap'; b.append(fr, cap); box.append(b);
    flagImg(P.L.fcode[id]).then(x => { fitFlag(im, x, bw, bh); im.src = x.src; im.classList.remove('wait') }).catch(() => {});
  }
  LAY = null;
}
$('#fchoices').addEventListener('click', e => {
  const b = e.target.closest('.ftile'); if (!b || !flagMode() || b.disabled) return; const id = b.dataset.id, right = $('#fchoices').dataset.right, ok = id === right || twins(id, right);
  if (P.fq === 'look' && P.look && !P.look.done) {
    P.look.done = true; P.lookStreak = ok ? (P.lookStreak || 0) + 1 : 0;
    for (const t of $('#fchoices').children) { const tid = t.dataset.id; t.querySelector('.fcap').textContent = reqById(tid).name; if (tid === right) t.classList.add('yes'); else if (tid === id) t.classList.add('no'); t.disabled = true }
    if (ok) { blip(660, .08, 0, 'right'); buzz('success'); say(P.lookStreak > 1 ? `Yes! ${P.lookStreak} in a row.` : 'Yes!', 'good') } else { blip(180, .18, 120, 'wrong'); buzz('error'); say(`No, that’s ${reqById(id).name}.`, 'bad') }
    syncFlagUI(); LAY = null;
  }
});
/* Lookalikes: a set of flags easy to confuse (twins never together), and one of them to find */
function lookNext() {
  const G = LOOK(); if (!G.length) return; let g = G[Math.floor(Math.random() * G.length)];
  if (P.look && G.length > 1) while (g.note === P.look.note) g = G[Math.floor(Math.random() * G.length)];
  let ids = []; for (const id of shuffle(g.ids.slice())) if (!ids.some(x => twins(x, id))) ids.push(id); ids = ids.slice(0, 4);
  const target = ids[Math.floor(Math.random() * ids.length)];
  P.look = { target, note: g.note, done: false }; P.sel = -1; showKbd(false); tiles(ids, target); say('', ''); setAsk(); syncFlag();
}
function rightAnswer(f) { P.solved.add(f.id); burst(th.sol[f.ci ?? f.i % 6]); blip(660, .08, 0, 'right'); setTimeout(() => blip(990, .1, 0, 'right'), 70); buzz('success'); P.flash = { id: f.id, until: performance.now() + 2600 }; after(); if (!P.done) { if (P.L.flag) { flagUp(f); flagNext(f); say(`Yes! ${f.name}!`, 'good') } else if (save.auto !== false) { say(`Yes! ${f.name}. Now the flashing one:`, 'good'); nextNear(f) } else { setSel(-1); say(`Yes! ${f.name}!`, 'good') } } else setSel(-1) }
function setSel(i, keep) {
  if (!keep) { askNote = ''; clearTimeout(askT); P.confirm = null }
  P.sel = i; P.redraw = true; wake(); const on = i >= 0;
  $('#gb').disabled = $('#peek').disabled = !on; $('#guess').value = ''; $('#guess').classList.remove('stale'); $('#guess').classList.remove('typing'); kbCaps(); showKbd(on && !(P.L.flag && (P.kbOff || P.fq === 'find' || P.unView)));   /* World Flags: the keyboard stays down once put down (short screens start with it down); Find the flag is a tap, not typed */
  setAsk(); syncFlag(); $('#findbtn').classList.toggle('hide', !!(on || (P.L.flag && !P.done))); $('#peek').classList.toggle('hide', !on); $('#peek').textContent = save.timer ? 'Stuck? Show me (+30 s)' : 'Stuck? Show me';
  if (P) P.lblDirty = true;
}
function pause(on) {
  if (on) for (const b of window.__offPool || []) b.classList.add('hide');
  if (!P || P.preview || P.done) return;
  if (on && !paused) { P.base = elapsed(); paused = true; $('#prestart').classList.remove('armed'); $('#prestart').textContent = 'Start this map over'; snapshot(true); const n = P.solved.size + P.rev.size; $('#pstat').textContent = `${n} / ${P.L.req.length} ${P.L.units}`; overlay('paused', true); $('#guess').blur() }
  else if (!on && paused) { paused = false; P.t0 = performance.now(); overlay('paused', false) }
}
/* settings opened mid-game stop the clock (without the pause screen) until they are closed */
function holdTimer(on) {
  if (!P || P.preview || P.done) return;
  if (on && !paused) { P.base = elapsed(); paused = true; P.held = true; $('#guess').blur(); snapshot(true); tickTimer() }
  else if (!on && P.held) { P.held = false; if ($('#paused').classList.contains('hide')) { paused = false; P.t0 = performance.now() } tickTimer() }
}
/* the iOS app calls these: pause on lock/background (and write any fact cards still waiting for their 2.5 s debounce, since iOS
   may end the page while it is in the background), and a note when a backup waits for another sheet to close */
const flushWiki = () => { if (wikiTimer) { clearTimeout(wikiTimer); wikiTimer = 0; store.set('wiki', wikiCache) } };
window.KM = { pause: () => { if (P && !P.preview && !P.done) pause(true); else persist(true); flushWiki() }, resume: () => {},
  exportQueued: () => toast('Your backup opens when this window closes') };

/* picking: markers first (tiny countries), then pixels near the tap */
function markXY(f, s) {
  if (P.L.kind === 'globe') return gproj(P.view, f.c[0], f.c[1], s.W, s.H);
  const v = P.view, k = v.s * v.z; return [s.W / 2 + (f.pc[0] - v.cx) * k, s.H / 2 + (f.pc[1] - v.cy) * k, 1];
}
function pick(gx, gy, probe) {   /* probe: only look (mouse hover, name tag); a probe never changes the view */
  const s = $('#pc')._s; if (!s) return -1;
  if (LY(P.L) && LY(P.L).pick) return LY(P.L).pick(gx, gy, s, P.L, P, probe);
  const W = s.W, H2 = s.H, x0 = gx | 0, y0 = gy | 0, under = (x0 >= 0 && y0 >= 0 && x0 < W && y0 < H2) ? s.ids[y0 * W + x0] : -1;
  const uf = under >= 0 ? P.L.feats[under] : null;
  if (P.L.marks && P.L.marks.length) {
    const fr = 16 / (s.px || 2); /* a fingertip, in game pixels */
    let best = -1, bd = uf && uf.req ? fr * .55 : fr;
    for (const f of P.L.marks) {
      if (P.solved.has(f.id) || P.rev.has(f.id) || !tinyNow(f, P.L, s)) continue;
      /* measured from the middle of the marker as drawn (whole pixels); a marker hidden under another one counts as a bit farther,
         so a tap on a marker you can see picks that marker */
      const [x, y, z] = markXY(f, s); if (z < .1) continue; const d = Math.hypot(Math.round(x) + .5 - gx, Math.round(y) + .5 - gy) + (s.mkOn && s.mkOn.get(f.i) === 2 ? 1.5 : 0); if (d < bd) { bd = d; best = f.i }
    }
    if (best >= 0) return best;
  }
  if (under >= 0 && uf.req) return under;
  /* on water or a neighbouring country: the nearest place to name within a fingertip wins (tapping just off a coast still counts) */
  let best = -1, bd = 1e9;
  const R = Math.ceil((under >= 0 ? 9 : 16) / (s.px || 2));
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const x = x0 + dx, y = y0 + dy; if (x < 0 || y < 0 || x >= W || y >= H2) continue; const v = s.ids[y * W + x], d = dx * dx + dy * dy; if (v >= 0 && d < bd && d <= R * R && P.L.feats[v] && P.L.feats[v].req) { bd = d; best = v } }
  if (best < 0 && P.L.marks) for (const f of P.L.marks) { const [x, y, z] = markXY(f, s); if (z < .1) continue; const d = Math.hypot(x - gx, y - gy); if (d < R && d * d < bd) { bd = d * d; best = f.i } }
  return best >= 0 ? best : under;
}
/* spelling help. Typos allowed grow with length, like search engines (1 from 4 letters, 2 from 8, 3 from 12)
   and at least one per long word, as quiz judges allow; spelling-by-sound is forgiven too (ph/f, c/k/s, z/s,
   y/i, doubled letters). Numbers must match exactly, and a guess is never accepted when it is as close to
   another place on the map. */
const ph = x => x.replace(/ph/g, 'f').replace(/ck/g, 'k').replace(/c(?=[eiy])/g, 's').replace(/[cq]/g, 'k').replace(/z/g, 's').replace(/y/g, 'i').replace(/x/g, 'ks').replace(/([^aeiou])h/g, '$1').replace(/(.)\1+/g, '$1');
const typoTol = (g, q) => { const lenT = q.length >= 12 ? 3 : q.length >= 8 ? 2 : q.length >= 4 ? 1 : 0, words = String(g).trim().split(/[\s\-\/]+/).filter(w => normCity(w).length >= 4).length; return Math.min(Math.floor(q.length / 4), Math.max(lenT, words)) };
const near = (k, q) => Math.min(lev(k, q), lev(ph(k), ph(q)));
const ALLK = {}, guardNames = () => { const a = [...(window.KM_ANSWERS || []), ...DECOYS, ...Object.values(EXTRA_ALTS).flatMap(o => Object.values(o).flat())];
  return a.concat(a.flatMap(n => String(n).replace(/\s*\(.*?\)/g, '').split(/\s*-\s*/).filter(x => x.length > 2 && x !== n))) };
const ALLKEYS = L => ALLK[L.key] || (ALLK[L.key] = [...new Set(guardNames().flatMap(n => [nz(L)(n), normCity(n), norm(n)]).filter(k => k && k.length >= 3))]);
/* a typo only counts when each word is close to the same word of the name ("Hudson Heights" is not "Jackson Heights") */
const wordsOK = (g, f) => { const gw = norm2(g).split(' ').filter(Boolean); if (gw.length < 2) return true;
  return [f.name, ...(f.alts || []), ...((EXTRA_ALTS[SRC(P.L)] || {})[f.id] || [])].some(n => { const nw = norm2(String(n).replace(/\s*\(.*?\)/g, '')).split(' ').filter(Boolean);
    return nw.length !== gw.length || nw.every((w, i) => near(w, gw[i]) <= Math.max(1, Math.floor(w.length / 3))) }) };
const DRAW = new Set(DECOYS.map(raw));
/* everyday abbreviations, for every game whose names are not street names (the subway has its own rules: St = Street):
   "N Carolina", "N. Dakota", "S Korea", "W Virginia", "St Lucia", "Ste Genevieve", "Mt Vernon", "Ft Greene" */
const ABBR = { n: 'North', s: 'South', e: 'East', w: 'West', ne: 'Northeast', nw: 'Northwest', se: 'Southeast', sw: 'Southwest', st: 'Saint', ste: 'Sainte', mt: 'Mount', ft: 'Fort', pt: 'Point' };
const expandAbbr = g => { if (LY(P.L) && LY(P.L).norm) return g; const t = String(g).split(/(\s+|-)/); if (t.filter(x => x.trim() && x !== '-').length < 2) return g;
  return t.map((w, i) => { const k = w.toLowerCase().replace(/\.$/, ''); return i % 2 === 0 && ABBR[k] && (k.length > 1 || /^[nsewNSEW]\.?$/.test(w)) ? ABBR[k] : w }).join('') };
function check(g, f) {
  const a = check1(g, f); if (a === true) return a;
  const x = expandAbbr(g); if (x === g) return a;
  const b = check1(x, f); return b === true ? true : a || b;
}
function check1(g, f) {
  const r = raw(g); if (r && f.keys.includes(r)) return true;
  if (DRAW.has(r)) return false;   /* "District of Columbia", "Saint Helena": real names that are not this place */
  const q = nz(P.L)(g) || r; if (!q) return false; if (f.keys.includes(q)) return true;
  if (!save.spell) return false;
  /* numbers are never 'typos': 145 St is not 148 St */
  const dg = x => (x.match(/\d+/g) || []).join(' '), qd = dg(q), same = f.keys.filter(k => dg(k) === qd); if (!same.length) return false;
  { const A = ALLKEYS(P.L); if ((A.includes(q) || A.includes(r)) && !f.keys.includes(q)) return false }   /* exactly another real place (another game's answer, a decoy): never a typo for this one */
  const tol = typoTol(g, q); if (!tol) return same.some(k => k.length > 2 && ph(k) === ph(q));
  const mine = Math.min(...same.map(k => Math.min(near(k, q), r && dg(r) === qd ? near(k, r) : 9))); if (mine > tol) return false;   /* the letters as typed count too: "Sanit Kitts" is one swap from Saint Kitts */
  if (!wordsOK(g, f)) return false;
  { const gw = norm2(g); if (gw && P.L.req.filter(o => [o.name, ...(o.alts || [])].some(n => norm2(n).startsWith(gw + ' '))).length > 1) return false }   /* "Camarines": Norte or Sur? */
  for (const o of P.L.req) { if (o === f) continue; for (const k of o.keys) if (!f.keys.includes(k) && (k === q || (dg(k) === qd && near(k, q) <= mine))) return false }
  /* another game's place, or a decoy, as close: not a typo. A one-letter slip still counts when only another game has a place that
     close ("Canaa" is Canada, whatever the subway map has); decoys (real names that are not places here) always win */
  for (const k of ALLKEYS(P.L)) if (!f.keys.includes(k) && Math.abs(k.length - q.length) <= mine + 1 && dg(k) === qd && near(k, q) <= mine && (mine > 1 || DECOY_ALL().has(k))) return false;
  return 'typo';   /* close enough: the player is asked to confirm */
}
/* a helpful message for a wrong answer */
function hint(v, f) {
  if (!raw(v)) return 'Type a name first';
  { const x = expandAbbr(v); if (x !== v && P.L.req.some(o => o.keys.includes(raw(x)) || o.keys.includes(nz(P.L)(x)))) v = x }   /* "N Dakota": hint about North Dakota */
  const r = raw(v), q = nz(P.L)(v) || r; if (!q) return 'Type a name first';
  const other = P.L.req.find(o => o !== f && (o.keys.includes(q) || o.keys.includes(r)));
  if (other) return (P.solved.has(other.id) ? `You already named ${v.trim()} — this is another one` : `${v.trim()} is somewhere else on this map`);
  const many = q.length >= 4 ? P.L.req.filter(o => o.keys.some(k => k.startsWith(q) || k.endsWith(q))) : [];
  if (many.length > 1 && many.includes(f)) return 'Close — can you be more specific?';
  if (q.length >= 4 && f.keys.some(k => k.length > q.length && k.includes(q))) return 'Close — the full name has a bit more';
  if (isWorld(P.L) && /^(unitedkingdom|uk|gb|britain|greatbritain|unitedkingdomofgreatbritainandnorthernireland)$/.test(r)) return /^GB-/.test(f.id) ? 'Which part of the UK? Name its four countries separately' : 'The UK’s four countries are named separately here';
  /* a real place that is not one of this map's ("Washington DC" for a state, a city of another game): say so instead of "so close" */
  if (DRAW.has(r) || ((ALLKEYS(P.L).includes(r) || ALLKEYS(P.L).includes(q)) && !f.keys.includes(q) && !f.keys.includes(r))) return `${v.trim()} isn’t one of the ${P.L.units} on this map`;
  const ks = f.keys.filter(k => k.length >= 4);   /* not the 2-letter postal codes: nearly anything is "close" to those */
  if (save.spell && q.length >= 3 && ks.length && Math.min(...ks.map(k => near(k, q))) <= Math.min(typoTol(v, q) + 1, Math.floor(q.length / 2))) return 'So close — check the spelling';   /* one letter more than a typo allows ("Pittsburgh" is not close to Harrisburg) */
  return 'Not quite — try again';
}
/* after a correct answer, keep typing: select the nearest place still unnamed */
/* which places share a border (vertices that meet, on a fine grid), built once per map when first needed */
function neighbours(L) {
  if (L.nbr) return L.nbr;
  let x0 = 1e9, x1 = -1e9; for (const f of L.req) if (f.c) { x0 = Math.min(x0, f.c[0]); x1 = Math.max(x1, f.c[0]) }
  const eps = Math.max(1e-4, (x1 - x0 || 1) / 1500), cell = new Map(), nb = new Map(L.req.map(f => [f, new Set()]));
  for (const f of L.req) for (const p of f.p || []) for (const r of p) for (const [lo, la] of r) {
    const k = Math.round(lo / eps) + ',' + Math.round(la / eps); let a = cell.get(k); if (!a) cell.set(k, a = new Set()); a.add(f);
  }
  for (const [k, a] of cell) {
    const [i, j] = k.split(',').map(Number), here = [...a];
    for (const [di, dj] of [[0, 0], [1, 0], [0, 1], [1, 1], [1, -1]]) { const b = di || dj ? cell.get((i + di) + ',' + (j + dj)) : a; if (!b) continue; for (const f of here) for (const g of b) if (f !== g) { nb.get(f).add(g); nb.get(g).add(f) } }
  }
  return (L.nbr = nb);
}
/* "Earn the facts" (Settings, off by default): while a map is being played, a place's Wikipedia summary stays locked until
   the places around it are named, since summaries name their neighbours. Shapes use the shared borders; a place with no
   border counts the 3 nearest places when it is a point (capitals, stations); an island with no border is never locked. Learn and a finished map never lock. */
function factLock(f, L) {
  if (!save.wlock || !P || P.L !== L || P.learn || P.done) return [];
  let around = [...(neighbours(L).get(f) || [])];
  if (!around.length && f.c && !(f.p && f.p.length)) around = L.req.filter(o => o !== f && o.c).sort((a, b) => Math.hypot(a.c[0] - f.c[0], a.c[1] - f.c[1]) - Math.hypot(b.c[0] - f.c[0], b.c[1] - f.c[1])).slice(0, 3);
  return around.filter(o => !P.solved.has(o.id) && !P.rev.has(o.id));
}
/* after a correct answer, keep going: the next place borders the last one where possible, and among those the one
   most surrounded by places already named (so no gaps are left behind); otherwise the nearest, again preferring holes */
function nextNear(f) {
  const left = o => !P.solved.has(o.id) && !P.rev.has(o.id) && o.c;
  const rest = P.L.req.filter(left);
  if (!rest.length) { setSel(-1); return }
  const nb = neighbours(P.L), c = f.c || [0, 0], cl = Math.cos(c[1] * RAD), d2 = o => ((o.c[0] - c[0]) * cl) ** 2 + (o.c[1] - c[1]) ** 2;
  const done = o => { let n = 0, t = 0; for (const g of nb.get(o) || []) { t++; if (!left(g)) n++ } return t ? n / t : 0 };
  let pool = [...(nb.get(f) || [])].filter(left);
  if (!pool.length) { const dm = Math.min(...rest.map(d2)); pool = rest.filter(o => d2(o) <= dm * 2.25 + 1e-12) }
  let best = pool[0], bs = -1e9;
  for (const o of pool) { const sc = done(o) * 10 - Math.sqrt(d2(o)) / Math.sqrt(Math.max(...pool.map(d2)) || 1); if (sc > bs) { bs = sc; best = o } }
  setSel(best.i, true); frameOn(best);
}
/* ---------- expandable progress: totals by borough / continent / subway line / region ---------- */
const GROUP_LABEL = { world: 'By continent', flg: 'By continent', usa: 'By region', usc: 'By region', ny: 'By region', nyc: 'By borough', nyhd: 'By borough', nysub: 'By line', phi: 'By island group', php: 'By island group', mnl: 'By district', bag: 'By side of town' };
/* group labels that would name an answer get a neutral name (Luzon and Mindanao are islands to name) */
const GROUP_NAME = { phi: { Luzon: 'North', Visayas: 'Middle', Mindanao: 'South' }, php: { Luzon: 'North', Visayas: 'Middle', Mindanao: 'South' },
  mnl: { 'Capital District': 'Centre', 'Northern Manila District (CAMANAVA)': 'North', 'Eastern Manila District': 'East', 'Southern Manila District': 'South' } };
const groupsOf = (f, L) => L.key === 'nysub' ? (f.lines || []) : f.grp ? [f.grp] : f.boro ? [f.boro] : [];
function groupTable(L) {
  const m = new Map(); for (const f of L.req) for (const g of groupsOf(f, L)) { if (!m.has(g)) m.set(g, []); m.get(g).push(f) }
  const sub = L.key === 'nysub' && window.KM_DATA && KM_DATA.nysub && KM_DATA.nysub.subway;
  const keys = sub ? sub.order.filter(k => m.has(k)).concat([...m.keys()].filter(k => !sub.order.includes(k))) : [...m.keys()].sort();
  return keys.map(k => [k, m.get(k)]);
}
function lineBullet(r) {
  const sub = KM_DATA.nysub.subway, g = sub.groups.find(x => x === r) || sub.groups.find(x => x !== 'SIR' && x.length > 1 && x.includes(r)) || '';
  const col = sub.gcol[g] || '#777', dark = g === 'NQRW';
  return `<b class="bul" style="background:${col};color:${dark ? '#000' : '#fff'}">${r === 'SIR' ? 'SIR' : r}</b>`;
}
function renderGroups() {
  if (!P) return; const L = P.L, done = f => P.solved.has(f.id) || P.rev.has(f.id), n = L.req.filter(done).length, N = L.req.length, rows = groupTable(L);
  const row = (key, label, list) => { const d = list.filter(done).length, pct = Math.round(100 * d / list.length); return `<button class="grow2${d === list.length ? ' full' : ''}" data-g="${key}"><span class="gname">${label}</span><span class="gbar"><i style="width:${pct}%"></i></span><span class="gnum">${d}/${list.length}</span></button>` };
  $('#gpanel').innerHTML = `<div class="gtop"><b>${n} of ${N} named</b><span>${Math.round(100 * n / Math.max(1, N))}%</span></div>` +
    (rows.length > 1 ? `<p class="ghead">${GROUP_LABEL[L.key] || 'Groups'} · tap one to find a missing place</p>` + rows.map(([k, list]) => row(k, L.key === 'nysub' ? lineBullet(k) : esc(groupName(L, k, rows)), list)).join('') : '') +
    `<button class="link gfind" data-g="">Find one I missed</button>`;
}
function togglePanel(on) {
  const g = $('#gpanel'); on = on === undefined ? g.classList.contains('hide') : on;
  if (on) { renderGroups(); g.classList.remove('hide') } else g.classList.add('hide');
  $('#lprog').classList.toggle('open', on);
}
function findLeft(group) {
  if (!P || P.done) return;
  if (flagMode()) { if (group) flagNext(P.sel >= 0 ? P.L.feats[P.sel] : null, group); return }   /* the flag game: a continent picks the next flag from there */
  const rest = P.L.req.filter(o => !P.solved.has(o.id) && !P.rev.has(o.id) && o.c && (!group || groupsOf(o, P.L).includes(group))); if (!rest.length) { toast('All named here!'); return }
  P.findIx = ((P.findIx || 0) + 1) % rest.length; const f = rest[P.findIx];
  askNote = ''; setSel(f.i, true); blip(440, .05);
  frameOn(f);   /* the same framing as auto-next: centred in the open map (the keyboard is up now), comfortably sized */
}
function burst(c) { if (!P.tap) return; wake(); for (let i = 0; i < 30; i++) { const a = Math.random() * 6.28, v = .4 + Math.random() * 1.8; P.parts.push({ x: P.tap[0], y: P.tap[1], vx: Math.cos(a) * v, vy: Math.sin(a) * v - .6, l: 40 + Math.random() * 25, c, z: Math.random() < .4 ? 2 : 1 }) } }
function after() {
  P.lblDirty = P.miniDirty = P.redraw = true; wake(); snapshot(); hud();
  if (P.solved.size + P.rev.size >= P.L.req.length && !P.done) win();
  { const left = P.L.req.length - P.solved.size - P.rev.size; if (left > 0 && left <= 5 && P.fewSaid !== left) { const first = P.fewSaid === undefined; P.fewSaid = left; if (first || left === 1) toast(left === 1 ? 'Last one! It has a square on it' : `Only ${left} left: each now has a square on it`) } }   /* explains the squares that appear near the end */
}
function win() {
  setSel(-1); const h = homeView(P.L); P.home = Object.assign({}, h); tween(P.view, h, 600).then(() => { if (P) P.dirty = P.lblDirty = true });
  P.base = elapsed(); P.done = true; const t = P.base, pr = progOf(P.key); pr.t = t; pr.done = true; const peeks = P.rev.size;
  const b = save.best[P.key]; const isBest = !b || t < b.t; if (isBest) save.best[P.key] = { t, peeks };
  const list = games(), i0 = list.indexOf(P.key), order = list.slice(i0 + 1).concat(list.slice(0, i0)), fam = placeOf(P.key), undone = g => !(save.prog[g] && save.prog[g].done), nk = order.find(g => placeOf(g) === fam && undone(g)) || order.find(undone) || order[0], kids = nk && nk !== P.key ? [nk] : [];
  persist(true);
  $('#wname').textContent = `All ${P.L.req.length} ${P.L.units} named`; $('#wtime').textContent = fmt(t);
  $('#wnote').textContent = (peeks ? `You used “Show me” ${peeks} time${peeks > 1 ? 's' : ''}` : 'No help needed!') + (b && isBest ? ' · New best time!' : b ? ' · Best ' + fmt(b.t) : '');
  const note = window.KM_NOTES && KM_NOTES[P.key]; $('#wmsg').textContent = note || ''; $('#wmsg').classList.toggle('hide', !note);
  $('#wkids').innerHTML = kids.map(k => `<button class="btn" data-k="${k}">Next: ${LIST_NAME[k] || LV[k].name} · ${CARD[k] ? CARD[k][0] : ''} ›</button>`).join('');
  [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, .14, 0, 'win'), i * 120)); buzz('success');
  for (let i = 0; i < 8; i++) setTimeout(() => { if (!P) return; const s = $('#pc')._s; P.tap = [Math.random() * s.W, Math.random() * s.H * .5]; burst(th.sol[i % 6]) }, i * 160);
  const wk = P.key, shown = () => P && P.key === wk && mode === 'play' && P.done; clearTimeout(winT);
  if (P.L.flag && !plazaOn()) { winT = setTimeout(() => { if (shown()) toUN().then(ok => { if (ok && shown()) { plazaIn(); winT = setTimeout(() => { if (shown()) overlay('win', true) }, 1400) } else if (shown()) overlay('win', true) }) }, 900); return }   /* World Flags' finale: every flag flies at the UN */
  winT = setTimeout(() => { if (shown()) overlay('win', true) }, 900);
}
/* lon/lat under a game pixel on the globe (null off the globe) */
function globeLL(gx, gy, s, v) {
  const R = v.R, dx = (gx - s.W / 2) / R, dy = -(gy - (s.H / 2 + (v.oy || 0))) / R, r2 = dx * dx + dy * dy; if (r2 > 1) return null;
  const z = Math.sqrt(1 - r2), sp = Math.sin(v.phi * RAD), cp = Math.cos(v.phi * RAD);
  return [v.lam + Math.atan2(dx, z * cp - dy * sp) / RAD, Math.asin(z * sp + dy * cp) / RAD];
}
/* size of a place on the globe in degrees (east-west scaled by latitude), cached */
function globeExt(f) {
  if (f.gx) return f.gx;
  /* the main body: the biggest part and the parts near it (Michigan's two peninsulas, Hawaii's islands, but not French Guiana or the Azores) */
  const parts = (f.p || []).map(p => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, pl = null; for (let [lo, la] of p[0] || []) { if (pl !== null) { while (lo - pl > 180) lo -= 360; while (lo - pl < -180) lo += 360 } pl = lo; if (lo < x0) x0 = lo; if (lo > x1) x1 = lo; if (la < y0) y0 = la; if (la > y1) y1 = la } return [x0, y0, x1, y1] }).filter(b => b[0] <= b[2]);
  if (!parts.length) { f.gc = f.c; return f.gx = [1, 1] }
  const ar = b => (b[2] - b[0]) * Math.cos((b[1] + b[3]) / 2 * RAD) * (b[3] - b[1]), big = parts.reduce((a, b) => ar(b) > ar(a) ? b : a), bc = [(big[0] + big[2]) / 2, (big[1] + big[3]) / 2], reach = Math.hypot(big[2] - big[0], big[3] - big[1]) + .5;
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let [a, b, c, d] of parts) { let m = (a + c) / 2; while (m - bc[0] > 180) { m -= 360; a -= 360; c -= 360 } while (m - bc[0] < -180) { m += 360; a += 360; c += 360 } if (Math.hypot((m - bc[0]) * Math.cos(bc[1] * RAD), (b + d) / 2 - bc[1]) > reach) continue; x0 = Math.min(x0, a); x1 = Math.max(x1, c); y0 = Math.min(y0, b); y1 = Math.max(y1, d) }
  f.gc = [(x0 + x1) / 2, (y0 + y1) / 2];   /* where frameView centres it */
  return f.gx = [Math.max(.2, (x1 - x0) * Math.cos(f.gc[1] * RAD)), Math.max(.2, y1 - y0)];
}
/* the part of the map a person can see, in game pixels: below the header (and the minimap, when it shows), above the
   answer panel as it will rest (with the keyboard when it is up, not where it is mid-slide), left of the zoom column */
function visBox(s) {
  const cv = $('#pc'), r = cv.getBoundingClientRect(), sx = s.W / Math.max(1, r.width), sy = s.H / Math.max(1, r.height), seen = e => e && !e.classList.contains('hide') && e.offsetWidth > 0 && getComputedStyle(e).display !== 'none';
  let top = $('header.bar').getBoundingClientRect().bottom, bot = r.bottom, right = r.right;
  if (mode === 'play') {
    const d = $('#dock'), kb = $('#kbd'), on = d.classList.contains('kb-on');
    bot = Math.min(bot, $('#stage').getBoundingClientRect().bottom - (d.offsetHeight - (on ? 0 : kb.offsetHeight)) * UI);
    const z = $('.zoom'); if (seen(z) && !z.classList.contains('row')) right = Math.min(right, z.getBoundingClientRect().left - 4);
    const mi = $('#mini'); if (seen(mi)) { const m = mi.getBoundingClientRect(); if (m.bottom < (top + bot) / 2) top = Math.max(top, m.bottom) }
  }
  const x0 = 0, x1 = Math.max(x0 + 8, (right - r.left) * sx), y0 = Math.max(0, (top - r.top) * sy), y1 = Math.max(y0 + 8, Math.min(s.H, (bot - r.top) * sy));
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
}
/* zoom factor that brings a place filling `fr` of the open map to a comfortable size (6 to 55 %) */
const wantZ = fr => fr < .08 ? .15 / Math.max(fr, 1e-6) : fr > .5 ? .4 / fr : 1;   /* aims a little inside the range, so a place measured in whole pixels lands in it */
/* the view that frames place f: centred in the open map (visBox), zoomed so it is comfortably sized (or at zoom z when given).
   Used by auto-next, Find one I missed, Show me and the place list, and by the sweep test (__kmAim) */
function frameView(f, z) {
  const v = P.view, s = $('#pc')._s, b = visBox(s);
  if (P.L.kind === 'globe') {
    if (!f.c) return null; const R1 = v.R / Math.max(1e-6, v.zoom), e = globeExt(f);
    if (z === undefined) { const fr = Math.max(e[0] * RAD * v.R / b.w, e[1] * RAD * v.R / b.h); z = Math.max(1, Math.min(isWorld(P.L) ? 14 : 30, v.zoom * wantZ(fr))) }
    /* turn the globe until the place's centre lands on the middle of the open map (the globe sits lifted above the panel) */
    const big = Math.max(e[0] * RAD * R1 * z / b.w, e[1] * RAD * R1 * z / b.h) > .9;   /* bigger than the open map at this zoom (the sweep test's close zooms): its own label point, which is on it */
    const c = big ? f.c : f.gc || f.c, g = { lam: c[0], phi: c[1], R: R1 * z, oy: -Math.round(visDockG(s) / 2) };
    while (g.lam - v.lam > 180) g.lam -= 360; while (g.lam - v.lam < -180) g.lam += 360;
    for (let it = 0; it < 6; it++) {
      const [x, y] = gproj(g, c[0], c[1], s.W, s.H), cl = Math.max(.2, Math.cos(c[1] * RAD));
      g.lam -= Math.max(-.9, Math.min(.9, (b.cx - x) / g.R / cl)) / RAD; g.phi = Math.max(-70, Math.min(70, g.phi + Math.max(-.9, Math.min(.9, (b.cy - y) / g.R)) / RAD));
    }
    return { lam: g.lam, phi: g.phi, zoom: z };
  }
  const bb = flatBody(f);
  if (z === undefined) { const fr = Math.max((bb[2] - bb[0]) * v.s * v.z / b.w, (bb[3] - bb[1]) * v.s * v.z / b.h), cap = P.L.findZ ? P.L.findZ * 1.6 : 24; z = Math.max(1, Math.min(Math.max(cap, v.z), v.z * wantZ(fr))) }
  const k = v.s * z, big = Math.max((bb[2] - bb[0]) * k / b.w, (bb[3] - bb[1]) * k / b.h) > .9, sp = f.sp && f.sp[0], mx = sp ? sp.x : big ? f.pc[0] : (bb[0] + bb[2]) / 2, my = sp ? sp.y : big ? f.pc[1] : (bb[1] + bb[3]) / 2;   /* a subway station: its dot */
  return { z, cx: mx - (b.cx - s.W / 2) / k, cy: my - (b.cy - s.H / 2) / k };
}
/* a flat place's main body (map units): its biggest part and the parts near it, not a far-off islet group (Tawi-Tawi's Turtle Islands) */
function flatBody(f) {
  if (f.bd) return f.bd; const parts = (f.pp || []).map(p => { const r = p[0]; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let j = 0; j < r.length; j += 2) { x0 = Math.min(x0, r[j]); x1 = Math.max(x1, r[j]); y0 = Math.min(y0, r[j + 1]); y1 = Math.max(y1, r[j + 1]) } return [x0, y0, x1, y1] }).filter(q => q[0] <= q[2]);
  if (!parts.length) return (f.bd = f.bb);
  const ar = q => (q[2] - q[0]) * (q[3] - q[1]), big = parts.reduce((a, q) => ar(q) > ar(a) ? q : a), cx = (big[0] + big[2]) / 2, cy = (big[1] + big[3]) / 2, reach = Math.hypot(big[2] - big[0], big[3] - big[1]);
  const bd = [1e9, 1e9, -1e9, -1e9]; for (const q of parts) if (Math.hypot((q[0] + q[2]) / 2 - cx, (q[1] + q[3]) / 2 - cy) <= reach) { bd[0] = Math.min(bd[0], q[0]); bd[1] = Math.min(bd[1], q[1]); bd[2] = Math.max(bd[2], q[2]); bd[3] = Math.max(bd[3], q[3]) }
  return (f.bd = bd);
}
/* auto-next (and Find one I missed, Show me): frame the next place in the middle of the open map */
function frameOn(f) {
  if (!P) return; const v = P.view, s = $('#pc')._s; if (!s || !v.s && P.L.kind !== 'globe') { focusOn(f); return }
  const to = frameView(f); if (!to) return; const done = () => { if (P) P.dirty = P.lblDirty = true }, ms = REDUCED ? 1 : 460;
  P.framed = { i: f.i, to };   /* relayout() frames it again if the answer panel changes height while the view is still here */
  if (P.L.kind === 'globe') { if (Math.abs(to.zoom / v.zoom - 1) < .02 && Math.abs(nearAngle(v.lam, to.lam) - v.lam) < .05 && Math.abs(to.phi - v.phi) < .05) return; tween(v, to, ms).then(done); return }
  const k = v.s * v.z; if (Math.abs(to.z / v.z - 1) < .02 && Math.abs(to.cx - v.cx) * k < 1 && Math.abs(to.cy - v.cy) * k < 1) return;   /* already framed: leave the map still */
  tween(v, to, ms).then(done);
}
/* keep the selected place visible above the keyboard */
function focusOn(f) {
  if (!P) return; const v = P.view;
  if (P.L.kind === 'globe') {
    if (!f.c) return; let lt = f.c[0]; while (lt - v.lam > 180) lt -= 360; while (lt - v.lam < -180) lt += 360;
    const dlat = 0;  /* the globe is lifted above the answer panel while playing, so the place goes in the middle */
    tween(v, { lam: lt, phi: Math.max(-70, Math.min(70, f.c[1] - dlat)) }, 380).then(() => P && (P.lblDirty = true)); return;
  }
  const s = $('#pc')._s, k = v.s * v.z, x = s.W / 2 + (f.pc[0] - v.cx) * k, y = s.H / 2 + (f.pc[1] - v.cy) * k, dockFrac = ($('#dock').offsetHeight || 300) * UI / Math.max(1, $('#stage').offsetHeight), vis = 1 - dockFrac;
  /* the place's lower edge (at most a third of the open map below its centre) must clear the panel too, not only its centre */
  const yb = Math.min(y + (f.bb[3] - f.pc[1]) * k, y + s.H * vis / 3), top = (s.top || 0) + s.H * .04;
  if (x < s.W * .12 || x > s.W * .88 || y < Math.max(s.H * .08, top) || yb > s.H * (vis - .04)) tween(v, { cx: f.pc[0], cy: f.pc[1] + (.5 - vis * .45) * s.H / k }, 300).then(() => { if (P) P.dirty = P.lblDirty = true });
}

/* ---------- Wikipedia (verified, cached on the phone for offline use) ----------
   Order of trust: 1) maps/wiki.js, bundled and verified at build time (pipeline/wiki_bundle.py);
   2) a summary fetched live, accepted only if it is not a disambiguation page and its coordinates
   fall inside (or right next to) the place that was tapped. Searched titles must prove location. */
const WIKI = 'https://en.wikipedia.org/api/rest_v1/page/summary/';
const WTOL = { world: 1, usa: .5, ny: .05, nyc: .03, nysub: .01, nyhd: .01, phi: .08, php: .08, mnl: .02, bag: .003 };
const inRing = (x, y, r) => { let ins = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-15) + xi) ins = !ins } return ins };
function geoDist(polys, x, y) {
  let best = 1e9;
  for (const p of polys) {
    if (inRing(x, y, p[0]) && !p.slice(1).some(h => inRing(x, y, h))) return 0;
    for (const r of p) for (let i = 0; i < r.length - 1; i++) { const [ax, ay] = r[i], [bx, by] = r[i + 1], dx = bx - ax, dy = by - ay, t = dx || dy ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))) : 0; best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy)) }
  }
  return best;
}
const wkey = (L, f) => SRC(L) + ':' + f.id;
async function fetchSummary(title) {
  const r = await fetch(WIKI + encodeURIComponent(title.replace(/ /g, '_')), { headers: { 'Api-User-Agent': 'KrishaMapper/1.0' } });
  if (!r.ok) return null; return r.json();
}
/* a fact card can be shown: bundled, already saved on the phone, or fetchable now */
const wikiReady = f => !!((window.KM_WIKI && KM_WIKI[SRC(P.L)] && KM_WIKI[SRC(P.L)][f.id]) || (f.wiki && (wikiCache[wkey(P.L, f)] || navigator.onLine)));
async function wikiGet(f, L) {
  const b = window.KM_WIKI && KM_WIKI[SRC(L)] && KM_WIKI[SRC(L)][f.id]; if (b) return b;
  // Only curated titles are ever used (no searching): a cached entry must match the current title.
  if (!f.wiki) throw new Error('unverified');
  const c = wikiCache[wkey(L, f)]; if (c && c.q === f.wiki) return c;
  const j = await fetchSummary(f.wiki);
  if (!j || j.type === 'disambiguation' || !j.extract) throw new Error('unverified');
  if (j.coordinates && geoDist(f.p, j.coordinates.lon, j.coordinates.lat) > (WTOL[SRC(L)] || .1)) throw new Error('unverified');
  const e = { q: f.wiki, t: j.title, x: j.extract, u: (j.content_urls && j.content_urls.mobile && j.content_urls.mobile.page) || ('https://en.m.wikipedia.org/wiki/' + encodeURIComponent(j.title.replace(/ /g, '_'))), i: j.thumbnail && j.thumbnail.source };
  wikiCache[wkey(L, f)] = e; persistWiki(); return e;
}
function fitWords(h) {
  h.style.fontSize = ''; if (!h.clientWidth) return; let z = parseFloat(getComputedStyle(h).fontSize);
  while (h.scrollWidth > h.clientWidth + 1 && z > 14) { z -= 1; h.style.fontSize = z + 'px' }
}
/* ---------- Learn: the whole map named, every place one tap from its card ---------- */
function learn(finished) {
  if (!P || busy) return; const k = P.key, L = P.L;
  if (L.flag && !plazaReady()) { toUN().then(ok => { if (ok) learn(finished) }); return }   /* World Flags: Learn is the UN with every flag up */
  if (mode === 'play' && !P.learn) snapshot(true);
  P.learn = true; P.preview = false; P.done = true; P.sel = -1; P.solved = new Set(L.req.map(f => f.id)); P.rev = new Set(); paused = false; syncFlag();
  $('#lname').textContent = CARD[k] ? (({ flg: 'World Flags', usa: 'US States', usc: 'State Capitals', nyc: 'NYC Neighborhoods', nysub: 'NYC Subway', nyhd: 'NYC Historic Districts', phi: 'Philippine Islands', php: 'Philippine Provinces' })[k] || CARD[k][0]) : L.name; fitTitle();
  setMode('play'); $('#main').classList.add('learning'); showKbd(false);
  if (finished) doneMode(true);
  else {
    $('#main').classList.add('finished'); $('#dtitle').textContent = 'Learn'; $('#dtime').textContent = `${L.req.length} ${L.units}`;
    $('#dhint').textContent = `${TAP} any ${L.unit} to see its name and facts.`; $('#dnext').textContent = 'Play this map'; $('#dnext').dataset.k = '';
    $('#dnext').dataset.play = '1';
  }
  if (L.flag) { P.unView = false; plazaIn() } else { const h = homeView(L); P.home = Object.assign({}, h); Object.assign(P.view, h) } P.dirty = P.lblDirty = P.miniDirty = P.redraw = true; LAY = null; wake(); hud();
}
$('#clearn').addEventListener('click', () => { if (busy || !P) return; learn(false) });
const BORO = { MN: 'Manhattan', BK: 'Brooklyn', QN: 'Queens', BX: 'Bronx', SI: 'Staten Island' };
const loadFacts = k => window.KM_FACTS && KM_FACTS[k] ? Promise.resolve(KM_FACTS[k]) : (['world', 'usa', 'usc', 'ny', 'php', 'phi', 'mnl', 'bag'].includes(k) ? loadScript('maps/facts_' + k + '.js').then(() => window.KM_FACTS && KM_FACTS[k]).catch(() => null) : Promise.resolve(null));
const nf = n => new Intl.NumberFormat('en-US').format(Math.round(n));
const an = n => n >= 100 ? nf(n) : new Intl.NumberFormat('en-US', { maximumFractionDigits: n >= 10 ? 0 : 1 }).format(n);   /* small areas keep a decimal */
const ord = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const longDate = d => { const [y, m, dd] = d.split('-').map(Number); return new Date(Date.UTC(y, m - 1, dd)).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }) };
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const FACT_LABEL = { capital: 'Capital', pop: 'Population', area: 'Area', lang: 'Languages', cur: 'Currency', region: 'Region', statehood: 'Statehood', state: 'State', boro: 'Borough', lines: 'Lines', ada: 'Accessible', grp: 'Area', island: 'Island group', district: 'District', part: 'Part of', flag: 'Flag' };
/* the fact rows of a card. The group a place belongs to (borough, island group, district, region of the state) is in the
   kicker above the title, so it is not repeated as a row; every text row passes the spoiler guard (answers of this game
   and of the games next to it that are still to name are left out, or the row is shortened: "Region II (Cagayan Valley)"
   shows as "Region II" until Cagayan is named) */
function factRows(f, L, d) {
  const rows = (d && d.r ? d.r.slice() : []);
  if (L.key === 'usc' && f.st) rows.unshift({ k: 'state', v: f.st });
  if (L.key === 'nysub') { if (f.lines) rows.push({ k: 'lines', lines: f.lines }); if (f.boro) rows.push({ k: 'boro', v: BORO[f.boro] || f.boro }); if (f.ada !== undefined) rows.push({ k: 'ada', v: +f.ada === 2 ? 'Partly' : +f.ada ? 'Yes' : 'No' })   /* MTA ADA codes (strings in the data): 0 no, 1 yes, 2 partly (one direction or some platforms only) */ }
  if (L.key === 'php' && f.reg) rows.unshift({ k: 'region', v: f.reg });
  const out = [];
  for (const r of rows) {
    if (typeof r.v === 'string' && r.k !== 'part') { const v = guardText(r.v, L, f, true); if (v) out.push(v === r.v ? r : { ...r, v }) }   /* 'part' ("United Kingdom") names no answer: shown as is */
    else if (Array.isArray(r.l) && r.l.every(x => typeof x === 'string')) { const l = r.l.map(x => guardText(x, L, f, true)).filter(Boolean); if (l.length) out.push(l.length === r.l.length && l.every((x, i) => x === r.l[i]) ? r : { ...r, l }) }
    else out.push(r);
  }
  return out;
}
/* the line above a card's title: "<group> · <unit>", the group as the "named" panel shows it. Groups that would name an
   answer (Luzon, an island to name) have neutral names there, so while playing the kicker leaves them out; Learn shows them */
function kicker(f, L) {
  let g = f.grp && L.key !== 'nysub' && !(GROUP_NAME[L.key] && !P.learn) ? f.grp : '';
  if (g && sibSpoils(g, L)) g = '';   /* a group that is another unfinished game's answer (Luzon in Learn of the provinces, Queens before NY counties is done) */
  return (g ? g + ' · ' : '') + L.unit;
}
function factHTML(r) {
  const lab = FACT_LABEL[r.k] || r.k; let v = '', sub = '';
  if (r.k === 'pop') { v = esc(nf(r.n)); sub = `${r.y} ${r.b || 'estimate'}${r.s === 'wb' ? ' · World Bank' : r.s === 'city' ? ' · city' : r.src ? ' · ' + r.src : ''}` }
  else if (r.k === 'area') { const km = r.u === 'km2' ? r.n : r.n * 2.589988, mi = r.mi || km / 2.589988; v = esc(`${an(mi)} sq mi`); sub = `${an(km)} km²` }
  else if (r.k === 'statehood') { v = esc(longDate(r.d)); sub = `${ord(r.o)} state` }
  else if (r.lines) v = r.lines.map(ln => typeof lineBullet === 'function' ? lineBullet(ln) : esc(ln)).join(' ');
  else if (r.l) { v = esc(r.l.slice(0, 3).join(', ')) + (r.l.length > 3 ? ` <small>+${r.l.length - 3} more</small>` : ''); return `<tr><th>${esc(r.l.length > 1 ? lab : lab.replace(/s$/, ''))}</th><td>${v}</td></tr>` }
  else v = esc(r.v);
  return `<tr><th>${esc(lab)}</th><td>${v}${sub ? `<small>${esc(sub)}</small>` : ''}</td></tr>`;
}
async function openWiki(f) {
  const L = P.L; P.wcard = f;
  $('#wkick').textContent = kicker(f, L);
  { /* flag (countries, states) or a small badge; a fact table; A-Z neighbours */
    const fl = $('#wflag'), bd = $('#wbadge'), tb = $('#wfacts'); fl.classList.add('hide'); bd.classList.add('hide'); tb.classList.add('hide'); tb.innerHTML = '';
    const az = L.req.slice().sort((a, b) => a.name.localeCompare(b.name)), i = az.indexOf(f), pv = az[(i - 1 + az.length) % az.length], nx = az[(i + 1) % az.length];
    const showNav = P.learn || P.done; $('.wnav').classList.toggle('hide', !showNav);
    $('#wprev').textContent = '‹ ' + pv.name; $('#wnext').textContent = nx.name + ' ›'; $('#wprev')._f = pv; $('#wnext')._f = nx;
    loadFacts(SRC(L)).then(F => {
      if (P.wcard !== f) return; const d = F && F.f && F.f[f.id];
      if (d && d.flag) { fl.onerror = () => fl.classList.add('hide'); fl.onload = () => fitWords($('#wtitle')); fl.src = 'flags/' + d.flag + (/\.\w+$/.test(d.flag) ? '' : '.svg'); fl.alt = d.flagAlt || 'Flag of ' + f.name; fl.classList.remove('hide') }
      else if (d && d.badge) { bd.textContent = d.badge; bd.classList.remove('hide') }
      fitWords($('#wtitle')); const rows = factRows(f, L, d); if (rows.length) { tb.innerHTML = rows.map(factHTML).join(''); tb.classList.remove('hide') }
    });
  }
  $('#wtitle').textContent = f.name; $('#wabout').classList.add('hide'); $('#wtext').textContent = 'Loading…'; $('#wfine').classList.remove('hide'); $('#wimg').classList.add('hide'); $('#wlink').classList.add('hide');
  holdTimer(true); P.wikiHold = true; overlay('wiki', true); fitWords($('#wtitle'));
  try {
    const lock = factLock(f, L);
    if (lock.length) { const n = lock.length; $('#wtext').textContent = `🔒 Name the ${n === 1 ? 'last place' : n + ' places'} around ${f.name} to unlock its summary.`; $('#wtext').classList.add('locked'); $('#wfine').classList.add('hide'); return }
    $('#wtext').classList.remove('locked');
    const e = await wikiGet(f, L); if (P.wcard !== f) return;
    $('#wtext').textContent = e.x || 'No summary available.';
    /* an article about something other than the place itself (a landmark inside it, or a broader area): say so above the picture */
    const other = f.lm || (e.t && !norm2(f.name).includes(norm2(e.t.replace(/\s*\(.*?\)/g, '').split(',')[0])) && !norm2(e.t).includes(norm2(f.name.replace(/\s*\(.*?\)/g, ''))));
    if (other) { const ab = $('#wabout'), t = (e.t || f.wiki).replace(/\s*\((Baguio|.*?)\)$/, ''); ab.textContent = ''; ab.append(f.lm ? `A landmark in this ${L.unit}: ` : 'From the Wikipedia article: '); const b = document.createElement('b'); b.textContent = t; ab.append(b); ab.classList.remove('hide') }
    if (e.u) { $('#wlink').href = e.u; $('#wlink').textContent = f.lm ? 'Read about it on Wikipedia' : 'Read on Wikipedia'; $('#wlink').classList.remove('hide') }
    if (e.i && navigator.onLine) { const im = $('#wimg'); im.onload = () => im.classList.remove('hide'); im.onerror = () => im.classList.add('hide'); im.src = e.i }
  } catch (x) {
    $('#wtext').textContent = String(x.message) === 'unverified' ? '' : 'The Wikipedia summary will appear here the next time you’re online.';
    $('#wfine').classList.add('hide');
  }
}
$('#wlink').addEventListener('click', e => { if (HAS_NATIVE) { e.preventDefault(); native('open', $('#wlink').href) } });
$('#wclose').addEventListener('click', () => overlay('wiki', false));
/* Learn: every place A-Z with a search box; picking one moves the map there and opens its card */
function placeList(q) {
  if (!P) return; const L = P.L; q = norm2(q);
  const st = f => f.st && guardText(f.st, L, f, true) || '';   /* a capital's state: only once US states is finished (another game's answer) */
  const all = L.req.slice().sort((a, b) => a.name.localeCompare(b.name)), hit = f => !q || norm2(f.name).includes(q) || norm2(st(f)).startsWith(q);   /* names (and a capital's state) */
  let html = '', last = ''; const list = all.filter(hit); if (q) list.sort((a, b) => !norm2(a.name).startsWith(q) - !norm2(b.name).startsWith(q));
  for (const f of list) { const c = norm2(f.name)[0].toUpperCase(); if (!q && c !== last) { html += `<h3>${esc(c)}</h3>`; last = c } html += `<button type="button" class="prow" data-id="${esc(f.id)}"><span>${esc(f.name)}</span><small>${esc(st(f) || (f.grp && !sibSpoils(f.grp, L) ? f.grp : ''))}</small></button>` }
  $('#plist').innerHTML = html || `<p class="empty">No ${esc(L.unit)} called “${esc(q)}”.</p>`;
}
function openPlaces() { if (!P) return; $('#pltitle').textContent = `Find a ${P.L.unit}`; $('#psearch').value = ''; placeList(''); overlay('places', true); if (matchMedia('(hover:hover) and (pointer:fine)').matches) setTimeout(() => $('#psearch').focus(), 50) }
$('#dfind').addEventListener('click', openPlaces);
$('#plclose').addEventListener('click', () => overlay('places', false));
$('#psearch').addEventListener('input', e => placeList(e.target.value));
$('#psearch').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') overlay('places', false); if (e.key === 'Enter') { const b = $('#plist .prow'); if (b) b.click() } });
$('#plist').addEventListener('click', e => { const b = e.target.closest('.prow'); if (!b || !P) return; const f = P.L.req.find(x => x.id === b.dataset.id); if (!f) return; overlay('places', false); frameOn(f); P.flash = { id: f.id, until: performance.now() + 2600 }; wake(); setTimeout(() => P && openWiki(f), REDUCED ? 0 : 480) });
for (const id of ['wprev', 'wnext']) $('#' + id).addEventListener('click', e => { const f = e.currentTarget._f; if (!f || !P) return; P.flash = { id: f.id, until: performance.now() + 2600 }; frameOn(f); openWiki(f) });
for (const id of ['restart', 'import', 'erase', 'wiki', 'places', 'settings', 'games']) $('#' + id).addEventListener('click', e => { if (e.target.id === id && !fresh(id)) { overlay(id, false); if (id === 'settings') renderCard() } });
let dlRunning = false;
/* quiet + only: the background prefetch, for the game being played only and only when online (no maps are built for it);
   the Settings button saves every game */
async function downloadWiki(quiet, only) {
  if (dlRunning || (quiet && navigator.onLine === false)) return; dlRunning = true;
  const keys = only ? [only].filter(k => LV[k] && available(k)) : games().filter(k => !LV[k].src), stat = only ? () => {} : wikiStat;
  const jobs = [];
  for (const k of keys) { try { await prepare(LV[k]) } catch (e) { continue } for (const f of LV[k].req) jobs.push([f, LV[k]]) }
  let done = 0, fail = 0, streak = 0;
  const todo = jobs.filter(([f, L]) => f.wiki && !(window.KM_WIKI && KM_WIKI[SRC(L)] && KM_WIKI[SRC(L)][f.id]) && !(wikiCache[wkey(L, f)] && wikiCache[wkey(L, f)].q === f.wiki));
  done = jobs.length - todo.length; stat(done, jobs.length);
  const worker = async () => { while (todo.length && streak < 6 && navigator.onLine !== false) { const [f, L] = todo.shift(); try { await wikiGet(f, L); streak = 0 } catch (e) { fail++; streak++ } done++; stat(done, jobs.length); await sleep(40) } };
  if (todo.length && navigator.onLine !== false) await Promise.all([worker(), worker(), worker(), worker()]);
  dlRunning = false; persistWiki();
  if (!quiet) toast(fail ? `Saved ${done - fail} summaries (${fail} could not be fetched)` : 'Wikipedia summaries saved for offline');
}
function wikiStat(d, n) { const e = $('#wstat'); if (e) e.textContent = n ? `${Math.min(d, n)} of ${n} places saved` : 'Saved as you play' }

/* ---------- in-game keyboard (pixel style, replaces the phone keyboard so the map never jumps) ---------- */
/* The iPhone keyboard's shape and feel (docs/keyboard.md). Letters: q-p in ten equal cells; a-l in nine, set in by half
   a key; shift, z-m and delete; then 123, hide (where iOS has its emoji key), a five-key space bar and a wide Guess where
   iOS has return. 123 swaps the letters for digits and punctuation (the iOS numbers layout, #+= replaced by ABC) and
   comes back after a space or an apostrophe, as on iOS. Answers ignore punctuation (norm), so only letters and space
   are ever needed. The rows are written in index.html (data-keys) and built here.
   Touch, as on iOS: a key lights and shows its preview the moment a finger lands; it types when the finger lifts, so
   a finger that lands on the wrong key can slide to the right one; a second finger landing types the keys the others
   still hold, so fast two-thumb typing keeps its order. Every finger is tracked by its own pointer id: one finger
   lifting never clears another's key. Delete and shift act on touch-down; delete repeats while held, then by words.
   Each button fills its cell, gaps included (the visible key is the .cap inside it), the first and last keys of the
   a-l row reach the edges, and a touch on the keyboard's own edges goes to the nearest key: no tap lands nowhere.
   Typing changes the answer box and a few classes, never a size: the map is never laid out again per key. */
const DEL_SVG = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3h10v1H5zM5 12h10v1H5zM14 4h1v8h-1zM4 4h1v1H4zM3 5h1v1H3zM2 6h1v1H2zM1 7h1v2H1zM2 9h1v1H2zM3 10h1v1H3zM4 11h1v1H4zM7 5h1v1H7zM8 6h1v1H8zM9 7h2v2H9zM8 9h1v1H8zM7 10h1v1H7zM11 5h1v1h-1zM10 6h1v1h-1zM10 9h1v1h-1zM11 10h1v1h-1z"/></svg>';
/* pixel icons from rows of text: '#' always, other letters as classes (the shift arrow fills when on, a bar under it on caps lock) */
const pxSvg = rows => { const by = {}; rows.forEach((r, y) => [...r].forEach((c, x) => { if (c !== '.') by[c] = (by[c] || '') + `M${x} ${y}h1v1h-1z` })); return '<svg viewBox="0 0 16 16" aria-hidden="true">' + Object.keys(by).map(c => `<path${c === '#' ? '' : ` class="px-${c}"`} d="${by[c]}"/>`).join('') + '</svg>' };
const SHIFT_SVG = pxSvg(['', '', '.......##', '......#oo#', '.....#oooo#', '....#oooooo#', '...#oooooooo#', '..#oooooooooo#', '..####oooo####', '.....#oooo#', '.....#oooo#', '.....#oooo#', '.....######', '', '.....llllll']);
const KNAME = { '⇧': 'Shift', '⌫': 'Delete', ABC: 'Letters', '-': 'Hyphen', "'": 'Apostrophe', '.': 'Full stop', ',': 'Comma', '/': 'Slash', '&': 'Ampersand', '"': 'Quote' };
const kEsc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
for (const r of document.querySelectorAll('#kbd [data-keys]')) r.innerHTML = r.dataset.keys.split(' ').map(ch => {
  const cls = ch === '⌫' ? ' fn kdel' : ch === '⇧' ? ' fn kshift' : ch === 'ABC' ? ' fn kabc' : /^[A-Z]$/.test(ch) ? ' klet' : /^\d$/.test(ch) ? ' kdig' : ' kpun';
  return `<button type="button" class="key${cls}" data-k="${kEsc(ch)}" aria-label="${kEsc(KNAME[ch] || ch)}"><span class="cap">${ch === '⌫' ? DEL_SVG : ch === '⇧' ? SHIFT_SVG : kEsc(/^[A-Z]$/.test(ch) ? ch.toLowerCase() : ch)}</span></button>`;
}).join('');
const kbd = $('#kbd');
/* shift: null follows the answer (a capital at its start and after a space, hyphen or full stop, as iOS does); the shift key
   sets it for the next letter; a double tap locks capitals until shift is tapped again */
let kShift = null, kLock = false, kShiftT = 0;
const autoCap = () => { const v = $('#guess').value; return $('#guess').classList.contains('stale') || !v || /[\s\-.]$/.test(v) };
const capNext = () => kLock || (kShift === null ? autoCap() : kShift);
function kPaint() { kbd.classList.toggle('caps', capNext()); kbd.classList.toggle('lock', kLock) }
/* the name is kept: the flag game calls it after it clears the answer */
function kbCaps() { kShift = null; kPaint() }
function kLayer(sym) { kbd.classList.toggle('sym', sym); const b = kbd.querySelector('.klay'); b.querySelector('.cap').textContent = sym ? 'ABC' : '123'; b.setAttribute('aria-label', sym ? 'Letters' : 'Numbers and punctuation') }
/* something to type into: a place asked, or World Flags' Find the flag waiting for a country's name */
const canType = () => !!P && (P.sel >= 0 || (flagMode() && P.fq === 'pick' && !P.pickF));
/* one key: from the pixel keyboard (onScreen: its shift, its layers; it has clicked already) or a computer's keyboard */
function typeKey(k, onScreen) {
  if (!P || P.preview || paused) return; const g = $('#guess');
  if (k === 'hide') { if (flagMode()) { P.kbOff = true; showKbd(false) } else setSel(-1); return }
  if (k === '⏎') { kLayer(false); $('#sheet').requestSubmit ? $('#sheet').requestSubmit() : $('#sheet').dispatchEvent(new Event('submit', { cancelable: true })); return }
  if (k === '123' || k === 'ABC') { kLayer(k === '123'); return }
  if (k === '⇧') { const t = performance.now(); if (kLock) { kLock = false; kShift = false } else if (t - kShiftT < 350) kLock = true; else kShift = !capNext(); kShiftT = kLock ? 0 : t; kPaint(); return }
  kShiftT = 0;
  if (!canType()) return;
  if (P.confirm) endConfirm();   /* changing the answer cancels the spelling suggestion */
  if (g.classList.contains('stale')) { g.classList.remove('stale'); if (k !== '⌫' && k !== '⌫w') g.value = '' }
  if (k === '⌫') g.value = g.value.slice(0, -1);
  else if (k === '⌫w') g.value = g.value.replace(/[^\s\-]*[\s\-]*$/, '');   /* held delete, after a while: a word at a time */
  else if (g.value.length < 40) { const up = onScreen ? capNext() : autoCap(); g.value += /^[a-z]$/i.test(k) ? (up ? k.toUpperCase() : k.toLowerCase()) : k }
  if (k !== '⌫' && k !== '⌫w' && !kLock) kShift = null;
  if (onScreen && (k === ' ' || k === "'") && kbd.classList.contains('sym')) kLayer(false);
  g.classList.toggle('typing', !!g.value); kPaint();
  if (!onScreen) { blip(k === '⌫' ? 300 : 820, .02, 0, 'keys'); buzz('tap') }
}
/* fingers on the keyboard, by pointer id: { k0: the key it landed on, b: the key under it now, rep: delete's repeat timer, done } */
const KT = new Map(), kChar = b => b.matches('.klet, .kdig, .kpun, .space');
/* the key under a point; a point on the keyboard's edge or a little off its rows (the strip above the home indicator)
   goes to the nearest key, as on iOS. Only hit tests: no layout is read on a key press but the key's own box */
function kAt(x, y) {
  const e = document.elementFromPoint(x, y), b = e && e.closest ? e.closest('.key') : null;
  if (b && kbd.contains(b)) return b;
  const rows = [...kbd.children].filter(r => r.classList.contains('krow') && r.offsetParent); if (!rows.length) return null;
  const a = rows[0].getBoundingClientRect(), z = rows[rows.length - 1].getBoundingClientRect();
  if (y < a.top - 30 || y > z.bottom + 16 || x < a.left - 30 || x > a.right + 30) return null;   /* well off the keys */
  const e2 = document.elementFromPoint(Math.min(Math.max(x, a.left + 1), a.right - 1), Math.min(Math.max(y, a.top + 1), z.bottom - 1));
  return e2 && e2.closest && kbd.contains(e2) ? e2.closest('.key') : null;
}
let kPopBy = null;
/* light the key under a finger (a palette swap) and, for letters, digits and punctuation, show the iOS key preview above
   it: geometry is read before anything is written, so a press costs one style change and no forced layout */
function kShow(t, b) {
  if (t.b === b) return;
  if (t.b) t.b.classList.remove('down'); t.b = b;
  const p = $('#kpop');
  if (b && t.pop && b.matches('.klet, .kdig, .kpun')) {
    const c = b.querySelector('.cap').getBoundingClientRect(), k = kbd.getBoundingClientRect(), z = UI || 1, w = c.width / z * 1.45, cx = (c.left + c.width / 2 - k.left) / z;
    b.classList.add('down'); kPopBy = t;
    p.textContent = b.querySelector('.cap').textContent; p.style.setProperty('--kw', (c.width / z) + 'px');
    p.style.left = Math.min(Math.max(cx, w / 2 + 1), k.width / z - w / 2 - 1) + 'px'; p.style.top = ((c.top - k.top) / z) + 'px'; p.classList.remove('hide');   /* edge keys: the preview stays on the screen */
  } else {
    if (b) b.classList.add('down');
    if (kPopBy === t || !kPopBy) { p.classList.add('hide'); kPopBy = null }
  }
}
/* a finger is done: its key types (unless it acted on touch-down, or the finger left the keys) and goes dark */
function kSettle(t, type) {
  clearTimeout(t.rep);
  if (!t.done && type && t.b) typeKey(t.b.dataset.k, true);
  t.done = true; kShow(t, null);
}
kbd.addEventListener('pointerdown', e => {
  if (e.button > 0) return;
  const b = e.isTrusted ? kAt(e.clientX, e.clientY) : e.target.closest('.key'); if (!b) return;
  e.preventDefault();
  if (e.isPrimary) { for (const t of KT.values()) kSettle(t, false); KT.clear() }   /* a first finger: any finger still held here lost its lift (a system gesture took it): drop it untyped */
  for (const t of KT.values()) kSettle(t, true);   /* another finger: the keys the others hold type now, in order */
  const t = { k0: b, b: null, id: e.pointerId, pop: e.pointerType !== 'mouse', done: false }; KT.set(e.pointerId, t);
  const k = b.dataset.k; if (k !== '⏎' && k !== 'hide') { blip(k === '⌫' ? 300 : k.length > 1 || k === '⇧' ? 600 : 820, .02, 0, 'keys'); buzz('tap') }
  kShow(t, b);
  if (k === '⇧') { typeKey('⇧', true); t.done = true }
  else if (k === '⌫') {   /* delete: now, then again after 450 ms every 85 ms, and after 14 letters a word at a time */
    typeKey('⌫', true); t.done = true; let n = 0;
    t.rep = setTimeout(function rep() { n++; typeKey(n > 14 ? '⌫w' : '⌫', true); t.rep = setTimeout(rep, n > 14 ? 260 : 85) }, 450);
  }
});
kbd.addEventListener('pointermove', e => {
  const t = KT.get(e.pointerId); if (!t || t.done || !e.isTrusted) return;
  let b = kAt(e.clientX, e.clientY);
  if (kChar(t.k0)) { if (b && !kChar(b)) b = null }   /* a letter slides to any letter, digit, mark or space */
  else if (b !== t.k0) b = null;                      /* 123, hide and Guess act only if the finger lifts on them */
  kShow(t, b);
});
addEventListener('pointerup', e => { const t = KT.get(e.pointerId); if (!t) return; KT.delete(e.pointerId); kSettle(t, true) }, true);
addEventListener('pointercancel', e => { const t = KT.get(e.pointerId); if (!t) return; KT.delete(e.pointerId); kSettle(t, false) }, true);
kbd.addEventListener('contextmenu', e => e.preventDefault());
touchReset(kbd, () => KT.size, () => { for (const t of KT.values()) kSettle(t, false); KT.clear() });
document.addEventListener('keydown', e => {
  if (mode !== 'play' || !P || P.learn || document.querySelector('.over.dim:not(.hide)') || document.activeElement === $('#gsearch')) return;
  if ((e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('button:not(.key), a, summary')) return;
  if (flagMode() && /^[1-4]$/.test(e.key) && !$('#fchoices').classList.contains('hide')) { const t = $('#fchoices').children[+e.key - 1]; if (t) t.click(); e.preventDefault(); return }   /* World Flags: 1-4 pick a flag */
  if (!canType() && !$('#guess').value) {   /* nothing to type into: + / − zoom, arrows move the map, 0 fits it */
    const pan = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (e.key === '+' || e.key === '=') { zoomBy(1.4); e.preventDefault(); return } if (e.key === '-' || e.key === '_') { zoomBy(1 / 1.4); e.preventDefault(); return } if (e.key === '0') { $('#zfit').click(); e.preventDefault(); return }
    if (pan) { const s = $('#pc')._s, v = P.view; if (P.L.kind === 'globe') tween(v, { lam: v.lam - pan[0] * 25 / v.zoom, phi: Math.max(-80, Math.min(80, v.phi + pan[1] * 18 / v.zoom)) }, 200).then(() => P && (P.lblDirty = true)); else { const k = v.s * v.z; tween(v, { cx: v.cx - pan[0] * s.W * .25 / k, cy: v.cy - pan[1] * s.H * .25 / k }, 200).then(() => { if (P) P.dirty = P.lblDirty = true }) } e.preventDefault(); return }
  }
  if (e.key === 'Enter') { typeKey('⏎'); e.preventDefault() } else if (e.key === 'Backspace') { typeKey('⌫'); e.preventDefault() }
  else if (/^[a-zA-Z0-9 '.\-]$/.test(e.key)) { if (!canType() && !P.done) { if (!flagMode()) say(`${TAP} a place on the map first`); e.preventDefault(); return } typeKey(e.key); e.preventDefault() }
});
function numRow(L) { const need = !!(L && L.req && L.req.some(f => /\d/.test(f.name))); $('#knum').classList.toggle('hide', !need) }
function showKbd(on) {
  if (window.KM_PLAZA) KM_PLAZA.relayout();   /* the plaza's open part follows the panel */
  if (on && P) numRow(P.L);
  for (const t of KT.values()) kSettle(t, false); KT.clear(); kLayer(false); kbCaps();   /* a fresh keyboard: letters, no finger on it */
  const d = $('#dock'), kb = $('#kbd'); d.style.setProperty('--kbh', kb.offsetHeight + 'px'); d.classList.toggle('kb-on', on);
  document.documentElement.style.setProperty('--dockh', (on ? d.offsetHeight : d.offsetHeight - kb.offsetHeight) + 'px'); LAY = null;
  /* labels avoid the zoom buttons, which slide with the dock: relabel once they settle */
  setTimeout(() => { fitZoom(); if (P) { P.lblDirty = true; wake() } }, 260);
}

/* ---------- [framework] map spots ----------
   A spot is one point of a flat map that opens something of its own (window.KM_SPOTS, filled by egg.js):
     { id, maps: [game keys], at: [lon, lat], label, open(api) -> a promise that resolves once it has closed again }
   The engine does four things for it. The mechanism is generic; the marker (rising hearts, a heart cursor) is fixed.
   1. Marks it. Three tiny hearts rise from the point every nine seconds (one still heart with reduced motion). They are
      drawn into the map canvas, so labels and the answer panel stay on top, on the frames the loop paints anyway: a
      pure function of the clock, the spot never wakes the loop or keeps it awake.
   2. Decides whose a tap is (spotHit). The target is a disc on the column the hearts rise in: SPOT_R CSS px round the
      point SPOT_UP game px above the emitter, and never wider than SPOT_M metres on the map (zoomed far out a finger
      covers whole neighbourhoods, and the spot is then not there to tap: zooming in brings it). Inside the disc:
        - water and surrounding land belong to the spot, unless pick() would give the tap to a small target through
          its fingertip margin (a marker, a tiny place, a station): that one keeps it;
        - a pixel of a place to name belongs to the spot only when the place can spare it: the place is not tiny, is
          not picked through a layer (stations), and the disc covers less than SPOT_SHARE of the pixels the place has
          on screen. Otherwise the place keeps the tap. To go back to "a spot never takes a pixel of a place", set
          SPOT_SHARE to 0.
      The mouse uses the same test, and shows the heart cursor exactly where a click would open the spot.
   3. Gives it a keyboard path: #spot, a button with no pointer events at the point (Tab to it, Enter opens).
   4. Opens it: the clock is held as for Settings (holdTimer), the view eases in on the point, the spot takes over, and
      when it resolves the view eases back and is then set to exactly what it was. A spot may keep one short string of
      its own in the save (api.state, api.setState): save.spot[id]. */
const SPOT_R = 22;        /* radius of the target, CSS px (a 44-pt target) */
const SPOT_UP = 5;        /* the target's middle, game px above the emitter: the middle of the hearts' rise */
const SPOT_RISE = 8;      /* how far a heart rises, game px */
const SPOT_M = 600;       /* the target is never wider than this on the map, metres */
const SPOT_SHARE = .1;    /* the largest part of a place's on-screen pixels the target may cover and still take its taps (0: never a place's pixel) */
const M_PER_UNIT = 111195;   /* metres per map unit of an 'eq' map (degrees of latitude) */
const SPOT_MPP = 12;      /* the spot shows (and answers) only zoomed in to this many metres per CSS px or closer: a neighbourhood, never a borough or the city. The same scale on every screen; it is past the zoom where the whole column of hearts is tappable on every NYC map and screen (18 to 53 m/px) */
let spotOpen = false, spotC = null;
function spotNow() {
  if (!P || P.preview || mode !== 'play' || !P.L.ready || P.L.kind === 'globe') return null;
  const sp = (window.KM_SPOTS || []).find(q => q.maps.includes(P.key)); if (!sp) return null;
  if (sp._L !== P.L) { sp._L = P.L; sp.m = P.L.P('', sp.at[0], sp.at[1]) }
  return sp;
}
/* the game pixel the point falls in, on the raster's own lattice (as scene.js places its props) */
function spotXY(sp, s) { const v = P.view, k = v.s * v.z, fr = s.fr; return fr && fr.L === P.L ? [Math.round(sp.m[0] * k) - fr.mox, Math.round(sp.m[1] * k) - fr.moy] : [Math.round(s.W / 2 + (sp.m[0] - v.cx) * k), Math.round(s.H / 2 + (sp.m[1] - v.cy) * k)] }
const spotRad = s => Math.max(1.5, Math.min(Math.max(SPOT_R / s.px, SPOT_RISE / 2 + 1.5), SPOT_M / M_PER_UNIT * P.view.s * P.view.z));   /* (on big game pixels: at least the hearts' whole rise) */
/* which places can spare the disc: for each place with pixels in it, the part of its on-screen pixels the disc covers
   (worked out once per raster and disc, not per mouse move) */
function spotSpare(s, cx, cy, r) {
  const key = s.rv + ':' + cx + ':' + cy + ':' + r + ':' + s.W + ':' + s.H; if (spotC && spotC.key === key) return spotC.ok;
  const inD = new Map(), ok = new Set(), W = s.W, H = s.H, ids = s.ids, R = Math.ceil(r);
  for (let y = Math.max(0, Math.floor(cy - R)); y <= Math.min(H - 1, Math.ceil(cy + R)); y++) for (let x = Math.max(0, Math.floor(cx - R)); x <= Math.min(W - 1, Math.ceil(cx + R)); x++) { const id = ids[y * W + x]; if (id >= 0 && Math.hypot(x + .5 - cx, y + .5 - cy) <= r) inD.set(id, (inD.get(id) || 0) + 1) }
  if (inD.size && SPOT_SHARE > 0) { const tot = new Map(); for (let i = 0, n = W * H; i < n; i++) { const id = ids[i]; if (inD.has(id)) tot.set(id, (tot.get(id) || 0) + 1) }
    for (const [id, n] of inD) { const f = P.L.feats[id]; if (f && f.req && n < tot.get(id) * SPOT_SHARE && !tinyNow(f, P.L, s)) ok.add(id) } }
  spotC = { key, ok }; return ok;
}
/* the hearts are drawn only zoomed in far enough (SPOT_MPP) and where they can be seen whole: not at the edges, not under the
   header or the answer panel. Where they are not drawn there is no target either */
const spotShown = (s, x, y) => M_PER_UNIT / (P.view.s * P.view.z * s.px) <= SPOT_MPP && x >= 3 && y >= 12 && x < s.W - 3 && y < s.H - visDockG(s) - 2;
function spotHit(gx, gy) {
  const sp = spotNow(), s = $('#pc')._s; if (!sp || !s || busy || paused || spotOpen) return false;
  const [x, y] = spotXY(sp, s), cx = x + .5, cy = y + .5 - SPOT_UP, r = spotRad(s); if (!spotShown(s, x, y) || Math.hypot(gx - cx, gy - cy) > r) return false;   /* no hearts, no target */
  const x0 = gx | 0, y0 = gy | 0; if (x0 < 0 || y0 < 0 || x0 >= s.W || y0 >= s.H) return false;
  const layer = !!(LY(P.L) && LY(P.L).pick), id = pick(gx, gy, true), f = id >= 0 ? P.L.feats[id] : null;
  const u = s.ids[y0 * s.W + x0], uf = u >= 0 ? P.L.feats[u] : null;
  if (uf && uf.req) return !layer && id === u && spotSpare(s, cx, cy, r).has(u);   /* on a place: only when it can spare the disc, and no marker claims the tap */
  return !(f && f.req && (layer || tinyNow(f, P.L, s)));                           /* off a place: a small target keeps its fingertip margin */
}
const SPOT_HEART = [[-1, 0, 1], [1, 0, 0], [-1, 1, 0], [0, 1, 0], [1, 1, 0], [0, 2, 0]], SPOT_SHADE = [[-1, 2], [1, 2], [0, 3], [-2, 1], [2, 1]];
function drawSpot(s, t) {
  const sp = spotNow(), b = $('#spot'); if (!sp) { if (!b.classList.contains('hide')) b.classList.add('hide'); return }
  const [x, y] = spotXY(sp, s), on = spotShown(s, x, y);
  { const css = on ? `translate(${(x + .5) * s.px}px,${(y + .5 - SPOT_UP) * s.px}px)` : ''; if (b._css !== css) { b._css = css; b.classList.toggle('hide', !on); b.style.transform = css; b.setAttribute('aria-label', sp.label) } }
  if (!on || busy) return;
  const c = s.ctx, cyc = (t / 1000) % 9;
  const heart = (hx, hy, a) => { if (a <= 0) return; c.globalAlpha = a * .45; c.fillStyle = '#24102a'; for (const [dx, dy] of SPOT_SHADE) c.fillRect(hx + dx, hy + dy, 1, 1);
    c.globalAlpha = a; for (const [dx, dy, hi] of SPOT_HEART) { c.fillStyle = hi ? '#ffd3e0' : '#ff5d8f'; c.fillRect(hx + dx, hy + dy, 1, 1) } };
  if (REDUCED) { if (cyc < 3) heart(x, y - SPOT_UP, 1) }
  else for (let j = 0; j < 3; j++) { const tj = cyc - j * .85, p = tj / 2.7; if (p <= 0 || p >= 1) continue;
    heart(x + (j - 1) + Math.round(Math.sin(tj * 2.3 + j * 2) * 1.2), y - 2 - Math.round(p * SPOT_RISE), Math.ceil(Math.min(1, p / .12, (1 - p) / .35) * 4) / 4) }
  c.globalAlpha = 1;
}
async function openSpot() {
  const sp = spotNow(), s = $('#pc')._s; if (!sp || !s || busy || paused || spotOpen || !$('#paused').classList.contains('hide')) return;
  const v = P.view, keep = { z: v.z, cx: v.cx, cy: v.cy }, game = P, cv = $('#pc');
  spotOpen = busy = true; cv.classList.remove('can-spot', 'can-pick'); $('#htag').classList.add('hide'); holdTimer(true); stopTweens(v);
  if (!REDUCED) {   /* ease in on the point, held in the middle of the open map */
    const z = Math.min(24, Math.max(v.z * 2.5, 9)), k = v.s * z;
    await tween(v, { z, cx: sp.m[0] + zoomG(s) / 2 / k, cy: sp.m[1] + (visDockG(s) - (s.top || 0)) / 2 / k }, 650);
    if (P !== game) { spotOpen = busy = false; return }
    P.dirty = P.lblDirty = true; update(performance.now());
  }
  const r = cv.getBoundingClientRect(), [x, y] = spotXY(sp, s);
  try { await sp.open({ from: [r.left + (x + .5) * s.px, r.top + (y + .5 - SPOT_UP) * s.px], px: () => pxScale(2), reduced: REDUCED, show: on => overlay(sp.id, on), sfx: (f, d, f2) => blip(f, d, f2, 'right'),
    state: (save.spot || {})[sp.id] || '', setState: v => { save.spot = Object.assign({}, save.spot, { [sp.id]: String(v).slice(0, 16) }); persist() } }) }
  catch (e) { console.error('spot', e && e.stack); overlay(sp.id, false) }
  if (P === game) {
    if (!REDUCED) { wake(); await tween(v, keep, 420) }
    if (P === game) { Object.assign(v, keep); P.dirty = P.lblDirty = true }   /* exactly the view it was opened from */
  }
  spotOpen = busy = false; holdTimer(false); wake();
}
$('#spot').addEventListener('click', () => openSpot());

/* ---------- UI wiring ---------- */
/* computers: the map shows the pointing-hand cursor over a place you can click (checked a few times a second) */
if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
  let hvT = 0; const cv = $('#pc');
  cv.addEventListener('mousemove', e => {
    { const tg = $('#htag'); if (!tg.classList.contains('hide')) { tg.style.left = e.clientX + 'px'; tg.style.top = e.clientY + 'px' } }   /* the name tag follows every move */
    if (hvT) return; hvT = setTimeout(() => { hvT = 0 }, 60);
    let ok = false;
    if (P && P.L.ready && mode === 'play' && !paused && !busy && !active) { const [gx, gy] = toGame(cv, e.clientX, e.clientY), id = pick(gx, gy, true); ok = id >= 0 && !!P.L.feats[id] && (P.L.feats[id].req || P.L.key === 'usc') }
    else if (mode === 'browse') ok = true;   /* the home map plays the game */
    cv.classList.toggle('can-pick', ok);
    { let sp = false; if (P && P.L.ready && mode === 'play' && !paused && !busy && !active) { const [gx, gy] = toGame(cv, e.clientX, e.clientY); sp = spotHit(gx, gy) } cv.classList.toggle('can-spot', sp) }   /* [framework] a map spot shows its own cursor */
    /* Learn and finished maps: the place under the mouse shows its name */
    let name = '';
    if (P && P.L.ready && mode === 'play' && P.done && !paused && !busy && !document.querySelector('.over:not(.hide)')) { const [gx, gy] = toGame(cv, e.clientX, e.clientY), id = pick(gx, gy, true), f = id >= 0 && P.L.feats[id]; if (f && f.req) name = f.name }
    const tg = $('#htag'); if (name) { tg.textContent = name; tg.style.left = e.clientX + 'px'; tg.style.top = e.clientY + 'px' } tg.classList.toggle('hide', !name); if (name) cv.classList.add('can-pick');
  });
  cv.addEventListener('mouseleave', () => { cv.classList.remove('can-pick', 'can-spot'); $('#htag').classList.add('hide') });
  cv.addEventListener('pointerdown', () => $('#htag').classList.add('hide'));
}
/* on a computer, Enter or Space gets past the information pop-ups (welcome, how to play, pause, fact card, map complete) */
document.addEventListener('keydown', e => {
  if ((e.key !== 'Enter' && e.key !== ' ') || e.repeat || (e.target && e.target.matches && e.target.matches('input, textarea'))) return;
  const vis = id => !$('#' + id).classList.contains('hide');
  const b = vis('hello') ? $('#hellook') : vis('tip') ? $('#tipok') : vis('paused') ? $('#presume') : vis('wiki') ? $('#wclose') : vis('win') ? ($('#wkids button') || $('#wlook')) : null;
  if (b) { e.preventDefault(); e.stopImmediatePropagation(); b.click() }
}, true);
/* a mouse click must not leave focus on a game button: Space/Enter would press it again instead of typing */
for (const b of document.querySelectorAll('#main button:not(.key), .offarrow')) b.addEventListener('mousedown', e => e.preventDefault());
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('#main button'); if (b && mode === 'play' && e.detail > 0) b.blur() });
for (const e of document.querySelectorAll('.zoom, #mini')) e.addEventListener('transitionend', () => { if (P) { P.lblDirty = true; wake() } });
$('#sheet').addEventListener('submit', e => {
  if (!$('#guess').value.trim()) { e.preventDefault(); return }
  e.preventDefault(); if (flagMode() && (P.fq !== 'flag' || P.unView)) { $('#guess').value = ''; return }   /* World Flags: only Name the flag is typed (Find the flag is a tap on the globe) */
  if (!P || P.preview || P.sel < 0) return; const f = P.L.feats[P.sel], g = $('#guess');
  const ok = check(g.value, f);
  if (ok === 'typo' && !(P.confirm && P.confirm.id === f.id && P.confirm.v === g.value)) {   /* spelling help: show the name it matched, a second Guess confirms */
    askConfirm(f, g.value); blip(560, .06, 0, 'tap'); return;
  }
  if (P.confirm) endConfirm();
  if (ok) rightAnswer(f);
  else { g.classList.remove('shake'); void g.offsetWidth; g.classList.add('shake'); blip(180, .18, 120, 'wrong'); buzz('error'); say(hint(g.value, f), 'bad'); g.classList.add('stale'); kbCaps() }
});
$('#peek').addEventListener('click', () => { if (!P || P.sel < 0 || performance.now() - (P.peekT || 0) < 700) return; P.peekT = performance.now(); const f = P.L.feats[P.sel]; P.rev.add(f.id); P.base += 30000; P.flash = { id: f.id, until: performance.now() + 2600 }; after(); if (!P.done) { if (P.L.flag) { flagUp(f); flagNext(f); say(`That one was ${f.name}.`, 'good') } else if (save.auto !== false) { say(`That one was ${f.name}. Now the flashing one:`, 'good'); nextNear(f) } else { setSel(-1); say(`That one was ${f.name}.`, 'good') } } else setSel(-1) });
$('#back').addEventListener('click', toBrowse);
$('#pause').addEventListener('click', () => pause(true));
$('#lprog').addEventListener('click', () => togglePanel()); $('#findbtn').addEventListener('click', () => findLeft());
$('#gpanel').addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (!b) return; togglePanel(false); findLeft(b.dataset.g || undefined) });
$('#pc').addEventListener('pointerdown', () => togglePanel(false));
for (const ev of ['pointerdown', 'wheel']) $('#pc').addEventListener(ev, () => { if (xfEnd) xfEnd() }, { passive: true });   /* a touch during a sibling switch: show the new map at once */
$('#presume').addEventListener('click', () => pause(false));
$('#prestart').addEventListener('click', e => { const b = e.currentTarget; if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = `${TAP} again to erase this map`; return } b.classList.remove('armed'); b.textContent = 'Start this map over'; const k = P.key; overlay('paused', false); paused = false; save.prog[k] = { s: [], r: [], t: 0 }; P.solved = new Set(); P.rev = new Set(); P.done = false; P.base = 0; P.t0 = performance.now(); setSel(-1); Object.assign(P.view, homeView(P.L)); P.dirty = P.lblDirty = P.miniDirty = true; hud(); persist(true) });
$('#phome').addEventListener('click', toBrowse);
$('#whome').addEventListener('click', () => { overlay('win', false); toBrowse() });
/* stay on the finished map to look at it (back or the ← button goes home) */
/* a finished map: no answer box, just the time and the ways on (all games, the next game) */
function doneMode(on) {
  $('#main').classList.toggle('finished', !!on); $('#dnext').dataset.play = ''; if (!on) return;
  const pr = progOf(P.key); $('#dtitle').textContent = `All ${P.L.req.length} ${P.L.units} named`; $('#dtime').textContent = 'in ' + fmt(pr.t || P.base || 0);
  $('#dhint').textContent = `${TAP} any place to see its name${window.KM_WIKI || navigator.onLine ? ' and facts' : ''}.`;
  const nb = $('#wkids button'); $('#dnext').textContent = nb ? nb.textContent.replace(/\s*›$/, '').replace(/\s*·.*$/, '') : 'Next game'; $('#dnext').dataset.k = nb ? nb.dataset.k : '';
  setSel(-1); showKbd(false); P.lblDirty = true; LAY = null;
}
$('#wlook').addEventListener('click', () => { overlay('win', false); learn(true) });
$('#dhome').addEventListener('click', () => { doneMode(false); toBrowse() });
$('#dnext').addEventListener('click', () => { const k = $('#dnext').dataset.k, pl = $('#dnext').dataset.play; $('#dnext').dataset.play = ''; doneMode(false);
  if (pl && P && P.L.flag && plazaOn()) { P.learn = false; $('#main').classList.remove('finished', 'learning'); play(); return }   /* Learn (at the UN), then Play: play() flies out to the globe */
  toBrowse(() => { if (pl) $('#cplay').click(); else if (k) goTo(k, true) }) });
$('#wkids').addEventListener('click', e => { const b = e.target.closest('button[data-k]'); if (!b || b.disabled) return; overlay('win', false); toBrowse(() => goTo(b.dataset.k, true)) });
const zoomBy = f => { if (!P) return; wake(); const v = P.view; if (P.L.kind === 'globe') { v.zoom = Math.min(isWorld(P.L) ? 14 : 30, Math.max(1, v.zoom * f)); P.lblDirty = true } else { v.z = Math.min(24, Math.max(1, v.z * f)); P.dirty = P.lblDirty = true } };
$('#zin').addEventListener('click', () => plazaOn() ? KM_PLAZA.zoom(1) : zoomBy(1.7)); $('#zout').addEventListener('click', () => plazaOn() ? KM_PLAZA.zoom(-1) : zoomBy(1 / 1.7));
$('#zfit').addEventListener('click', () => { if (!P) return; tween(P.view, homeView(P.L, true), 300).then(() => { if (P) P.dirty = P.lblDirty = true }) });
$('#prev').addEventListener('click', () => step(-1)); $('#next').addEventListener('click', () => step(1));
$('#brand').addEventListener('click', () => $('#listbtn').click());
$('#cplay').addEventListener('click', e => {
  const b = e.currentTarget, pr = P && save.prog[P.key];
  if (pr && pr.done && !b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = `${TAP} again to start fresh`; setTimeout(() => { b.classList.remove('armed'); renderCard() }, 3000); return }
  b.classList.remove('armed'); play();
});
$('#tipok').addEventListener('click', () => { if (fresh('tip')) return; if ($('#tip').dataset.kind === 'flag') save.tipFlag = true; else save.tip = true; persist(); overlay('tip', false); $('#ask').classList.add('pulse') });
$('#listbtn').addEventListener('click', () => { $('#gsearch').value = ''; renderList(''); overlay('games', true) });
$('#gclose').addEventListener('click', () => overlay('games', false));
$('#gsearch').addEventListener('input', e => renderList(e.target.value));
$('#glist').addEventListener('click', e => { const b = e.target.closest('button[data-k]'); if (!b || b.disabled) return; overlay('games', false); goTo(b.dataset.k) });
document.addEventListener('keydown', e => { if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !$('#wiki').classList.contains('hide') && !$('.wnav').classList.contains('hide')) { $(e.key === 'ArrowLeft' ? '#wprev' : '#wnext').click(); e.preventDefault(); return } if (e.key === 'Escape') { if (!$('#hello').classList.contains('hide')) { $('#hellook').click(); return } if (!$('#tip').classList.contains('hide')) { $('#tipok').click(); return } if (!$('#win').classList.contains('hide')) { $('#wlook').click(); return } for (const id of ['restart', 'import', 'erase', 'wiki', 'places', 'settings', 'games']) if (!$('#' + id).classList.contains('hide')) { overlay(id, false); if (id === 'settings') renderCard(); return } if (paused && !$('#paused').classList.contains('hide')) { $('#presume').click(); return } } if (e.key === 'Escape' && mode === 'play' && !paused && !document.querySelector('.over:not(.hide)')) { if (P && P.sel >= 0 && !flagMode()) setSel(-1); else pause(true); return } if (mode === 'browse' && !document.querySelector('.over:not(.hide)')) { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); if (e.key === 'Enter' && !e.target.closest('button, a, input, select, summary')) $('#cplay').click() } });

/* settings + hidden developer mode (tap the version 7 times) */
$('#gear').addEventListener('click', () => {
  sfxLoad(); $('#stimer').checked = !!save.timer; $('#shaptic').checked = save.haptic; $('#sspell').checked = save.spell; $('#sauto').checked = save.auto !== false; $('#swlock').checked = !!save.wlock;
  $('#hapticrow').classList.toggle('hide', !HAS_NATIVE); $('#devbox').classList.toggle('hide', !save.dev && !devShown);
  $('#ver').textContent = 'Krisha Mapper ' + VERSION;
  const n = games().reduce((a, k) => a + (LV[k].req ? LV[k].req.filter(f => f.wiki).length : 0), 0);
  const bundled = window.KM_WIKI ? Object.values(KM_WIKI).reduce((a, o) => a + Object.keys(o).length, 0) : 0;
  const have = bundled + Object.keys(wikiCache).length; wikiStat(Math.min(have, n), n);
  if (mode === 'play') holdTimer(true);
  overlay('settings', true);
});
$('#sclose').addEventListener('click', () => { overlay('settings', false); renderCard() });
function sfxUI() {
  const boxes = [...document.querySelectorAll('[data-sfx]')], on = boxes.filter(b => b.checked).length;
  $('#ssound').checked = on === boxes.length; $('#ssound').indeterminate = on > 0 && on < boxes.length;
  $('#ssum').textContent = on === boxes.length ? 'All on' : on ? `${on} of ${boxes.length} on` : 'All off';
}
function sfxLoad() { for (const b of document.querySelectorAll('[data-sfx]')) b.checked = save.sound !== false && !(save.sfx && save.sfx[b.dataset.sfx] === false); sfxUI() }
$('#ssound').addEventListener('change', e => { const on = e.target.checked; save.sound = on; save.sfx = Object.fromEntries(SFX.map(k => [k, on])); sfxLoad(); persist() });
for (const b of document.querySelectorAll('[data-sfx]')) b.addEventListener('change', () => { save.sfx = Object.assign({}, save.sfx, { [b.dataset.sfx]: b.checked }); if (b.checked) save.sound = true; else if (SFX.every(k => save.sfx[k] === false)) save.sound = false; sfxLoad(); persist() });
$('#stimer').addEventListener('change', e => { save.timer = e.target.checked; persist(); tickTimer() });

/* the optional live timer next to the progress counter (hidden unless "Show the timer" is on) */
function tickTimer() {
  const e = $('#ltime'), on = !!save.timer && mode === 'play' && P && !P.preview;
  e.classList.toggle('hide', !on); if (on) e.textContent = fmt(elapsed());
}
setInterval(tickTimer, 500);
$('#sspell').addEventListener('change', e => { save.spell = e.target.checked; persist() });
$('#swlock').addEventListener('change', e => { save.wlock = e.target.checked; persist() });
$('#sauto').addEventListener('change', e => { save.auto = e.target.checked; persist() });
$('#shaptic').addEventListener('change', e => { save.haptic = e.target.checked; persist(); buzz('tap') });
$('#sdev').addEventListener('change', e => { save.dev = e.target.checked; persist(true) });
$('#dsolve').addEventListener('click', () => { if (!P) return; const k = P.key, pr = progOf(k); pr.s = P.L.req.slice(0, -1).map(f => f.id); pr.r = []; pr.done = false; persist(true); if (!P.preview) { P.solved = new Set(pr.s); P.rev = new Set() } P.lblDirty = P.miniDirty = true; overlay('settings', false); renderCard(); toast('All but one named — tap Keep going') });
$('#wdl').addEventListener('click', () => { if (navigator.onLine === false) { toast('Connect to the internet to download', true); return } toast('Downloading summaries…'); downloadWiki(false) });
let devTaps = 0, devShown = false, devT = 0;
$('#ver').addEventListener('click', () => { clearTimeout(devT); devT = setTimeout(() => devTaps = 0, 1500); if (++devTaps >= 7) { devShown = true; save.dev = true; persist(); $('#devbox').classList.remove('hide'); toast('Developer options shown'); devTaps = 0 } });
/* backups: export the saved data as a JSON file, import it again later (replaces this device's progress) */
const SAVE_KEYS = ['unlocked', 'best', 'prog', 'cur', 'sound', 'sfx', 'haptic', 'spell', 'timer', 'auto', 'tip', 'tipFlag', 'hello', 'theme', 'wlock', 'spot', 'flagQ'];
$('#sexport').addEventListener('click', async () => {
  if (P && !P.preview) snapshot(true); persist(true);
  const data = { app: 'krisha-mapper', version: 1, exported: new Date().toISOString(), save: Object.fromEntries(SAVE_KEYS.filter(k => k in save).map(k => [k, save[k]])) };
  const d = new Date(), name = `krisha-mapper-backup-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
  const text = JSON.stringify(data, null, 2), file = new File([text], name, { type: 'application/json' });
  if (HAS_NATIVE) { native('export', { name, text }); return }   /* the app shows the iOS share sheet itself */
  const touch = matchMedia('(pointer: coarse)').matches;
  if ((touch || HAS_NATIVE) && navigator.canShare && navigator.canShare({ files: [file] })) {   /* phones: the share sheet offers "Save to Files" */
    try { await navigator.share({ files: [file], title: 'Krisha Mapper backup' }); toast('Backup saved'); return } catch (e) { if (e && e.name === 'AbortError') return }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Backup downloaded');
});
let pendingImport = null;
$('#simport').addEventListener('click', () => { $('#sfile').value = ''; $('#sfile').click() });
$('#sfile').addEventListener('change', async e => {
  const f = e.target.files && e.target.files[0]; if (!f) return;
  if (f.size > 2e6) { toast("That file is too big to be a Krisha Mapper backup"); return }
  let data; try { data = JSON.parse(await f.text()) } catch (x) { toast("That file isn't a Krisha Mapper backup"); return }
  const sv = data && data.app === 'krisha-mapper' && data.save; if (!isObj(sv) || !isObj(sv.prog)) { toast("That file isn't a Krisha Mapper backup"); return }
  let clean; try { clean = sanitize(sv) } catch (x) { toast("That file isn't a Krisha Mapper backup"); return }   /* never a silent failure */
  for (const k of Object.keys(clean.prog)) { const L = LV[k], ok = L && L.req ? new Set(L.req.map(o => o.id)) : null; if (ok) { const p = clean.prog[k]; p.s = p.s.filter(x => ok.has(x)); p.r = p.r.filter(x => ok.has(x) && !p.s.includes(x)); if (p.done && p.s.length + p.r.length < L.req.length) p.done = false } }
  const done = Object.keys(clean.prog || {}).filter(k => clean.prog[k] && clean.prog[k].done && LV[k]).length, named = Object.values(clean.prog || {}).reduce((a, p) => a + ((p && p.s) || []).length, 0);
  const when = data.exported ? new Date(data.exported) : null;
  $('#iinfo').textContent = `Backup${when && !isNaN(when) ? ' from ' + when.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : ''}: ${named} place${named === 1 ? '' : 's'} named, ${done} map${done === 1 ? '' : 's'} finished.`;
  pendingImport = clean; overlay('import', true);
});
$('#icancel').addEventListener('click', () => { pendingImport = null; overlay('import', false) });
$('#igo').addEventListener('click', () => {
  if (!pendingImport) return; const clean = pendingImport; pendingImport = null;
  overlay('import', false); overlay('settings', false);
  if (P && !P.preview) toBrowse();   /* first, so the game in progress is not saved over the backup */
  Object.assign(save, { best: {}, prog: {}, cur: null, unlocked: ['world'] }, clean); clearTimeout(saveTimer);
  if (!store.set('save', save)) { renderCard(); toast("The backup couldn't be saved in this browser (private mode or storage full)"); return }
  if (P) { const pr = progOf(P.key); P.base = pr.t || 0; P.done = !!pr.done; P.lblDirty = P.miniDirty = P.dirty = true }
  retheme(); if (window.KM_THEMES) KM_THEMES.render();   /* the backup's theme choices apply at once (a backup without any keeps this device's) */
  renderCard(); toast('Backup loaded');
});

/* home card: start a map over (asks first) */
$('#crestart').addEventListener('click', () => {
  if (!P || busy) return; const k = P.key, pr = progOf(k), n = pr.s.length + pr.r.length, t = CARD[k] ? CARD[k][0] : P.L.name, u = c => c === 1 ? P.L.unit || 'place' : P.L.units;
  $('#rhead').textContent = `Start ${t} over?`; $('#rinfo').textContent = `${pr.s.length ? `The ${pr.s.length} ${u(pr.s.length)} you've named` : 'Your progress'}${pr.r.length ? ` (and ${pr.r.length} shown with “Show me”)` : ''} on this map and its timer will be cleared. Your best time stays.`;
  overlay('restart', true);
});
$('#rcancel').addEventListener('click', () => overlay('restart', false));
$('#rgo').addEventListener('click', () => { overlay('restart', false); if (!P) return; save.prog[P.key] = { s: [], r: [], t: 0 }; persist(true); P.done = false; play() });

/* erasing everything needs the phrase typed out in a confirmation box */
const ERASE_PHRASE = 'yes, delete all my data', eraseOk = () => $('#etext').value.trim().toLowerCase().replace(/[“”"'‘’]/g, '').replace(/\s+/g, ' ').trim().replace(/[.!]+$/, '') === ERASE_PHRASE;
$('#sreset').addEventListener('click', () => { $('#etext').value = ''; $('#etext').classList.remove('ok'); $('#ego').disabled = true; overlay('erase', true); $('#etext').focus() });
$('#etext').addEventListener('input', () => { const ok = eraseOk(); $('#ego').disabled = !ok; $('#etext').classList.toggle('ok', ok) });
$('#etext').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && eraseOk()) $('#ego').click(); if (e.key === 'Escape') $('#ecancel').click() });
$('#ecancel').addEventListener('click', () => { $('#etext').blur(); overlay('erase', false) });
$('#ego').addEventListener('click', () => {
  if (!eraseOk()) return;
  Object.assign(save, { best: {}, prog: {}, cur: null }); persist(true); $('#etext').blur(); overlay('erase', false);
  /* Learn shows every name and saves nothing: it stays as it is (leaving it starts the map fresh). A game in progress or
     finished starts over: nothing named, timer at zero, the answer panel back (no longer "finished") */
  if (P && !P.learn) { P.solved = new Set(); P.rev = new Set(); P.done = false; P.base = 0; P.t0 = performance.now(); setSel(-1); P.lblDirty = P.miniDirty = true; if ($('#main').classList.contains('finished')) doneMode(false); hud() } renderCard(); toast('All data erased');
});

/* region themes (js/themes.js): switch at once, no reload; cached rasters that hold theme colours are dropped */
function retheme() {
  if (!P) return; theme(P.key); if (P.preview && isWorld(P.L)) artKey = 'home';
  P.miniBase = null; P.miniDirty = P.lblDirty = P.redraw = P.dirty = true; LC = null; renderCard(); wake();
}
/* `save` is a const that is only ever changed in place, so handing the object over once is safe */
window.KM_HOST = { key: () => P && P.key, save, persist, toast, retheme, thFor: (k, id) => KM_THEMES.resolve(k, TH[k] || TH.world, { [KM_THEMES.groupOf(k)]: id }),
  land: BIOME[3], busy: () => busy,
  /* bare T may switch themes only where no answer can be typed: the home screen, Learn and a finished map */
  answering: () => mode === 'play' && !!P && !P.learn && !P.done };
if (/[?&]dbg\b/.test(location.search)) window.__kmDbg = () => P && { v: { ...P.view }, sel: P.sel >= 0 ? P.L.feats[P.sel].name : null, key: P.key }, window.__kmOpen = n => openWiki(P.L.req.find(f => f.name === n)), window.__kmSolve = n => { const f = P.L.req.find(f => f.name === n); if (f) P.solved.add(f.id) }, window.__kmCheck = g => { for (const f of P.L.req) { const v = check(g, f); if (v) return [f.name, v] } const n = raw(g), f = P.L.req.slice().sort((a, b) => Math.min(...a.keys.map(k => near(k, n))) - Math.min(...b.keys.map(k => near(k, n))))[0]; return [null, f.name, hint(g, f)] }, window.__kmSet = o => { Object.assign(P.view, o); P.dirty = P.lblDirty = P.redraw = true; wake() },
  /* sweep test: aim the view at a place (as auto-next does: above the answer panel) at zoom z, then look at what is drawn there */
  window.__kmAim = (id, z) => { const f = P.L.req.find(q => q.id === id), v = P.view, s = $('#pc')._s; if (!f || !s) return false; tweens.length = 0;
    if (P.L.kind === 'globe') { if (!f.c) return false; Object.assign(v, frameView(f, z)) }
    else Object.assign(v, frameView(f, z));
    P.dirty = P.lblDirty = P.redraw = true; wake(); return true },
  window.__kmIds = () => P.L.req.map(f => [f.id, f.name]), window.__kmSel = i => setSel(i), window.__kmLearn = done => learn(done),
  window.__kmP = () => P, window.__kmSpot = () => { const sp = spotNow(), s = $('#pc')._s; if (!sp || !s) return null; const [x, y] = spotXY(sp, s), r = $('#pc').getBoundingClientRect(); return { x, y: y - SPOT_UP, ey: y, r: spotRad(s), px: s.px, W: s.W, H: s.H, left: r.left, top: r.top, open: spotOpen, busy, hit: (gx, gy) => spotHit(gx, gy), id: (gx, gy) => { const i = pick(gx, gy, true); return i >= 0 ? [P.L.feats[i].id, !!P.L.feats[i].req, tinyNow(P.L.feats[i], P.L, s)] : null }, counts: () => { const m = {}; for (let i = 0; i < s.W * s.H; i++) { const u = s.ids[i]; if (u >= 0) m[P.L.feats[u].id] = (m[P.L.feats[u].id] || 0) + 1 } return m }, layer: !!(LY(P.L) && LY(P.L).pick), under: (gx, gy) => { const u = s.ids[(gy | 0) * s.W + (gx | 0)]; return u >= 0 ? [P.L.feats[u].id, !!P.L.feats[u].req, tinyNow(P.L.feats[u], P.L, s)] : null }, share: SPOT_SHARE, rise: SPOT_RISE, mpp: M_PER_UNIT / (P.view.s * P.view.z * s.px), MPP: SPOT_MPP, shown: spotShown(s, x, y) } }, window.__kmHome = () => homeView(P.L), window.__kmXF = ms => { XF_MS = ms }, window.__kmEdge = edgeId, window.__kmFV = i => frameView(P.L.feats[i]), window.__kmVis = () => { const s = $("#pc")._s, b = visBox(s), r = $("#pc").getBoundingClientRect(); return { t: r.top + b.y0 * r.height / s.H, b: r.top + b.y1 * r.height / s.H, r: r.left + b.x1 * r.width / s.W } },   /* tests: the game state (selection, view), the home view now */
  window.__kmLook = id => { const s = $('#pc')._s, L = P.L, f = L.req.find(q => q.id === id); if (!f || !s) return null;
    const n = idCount(s, L)[f.i], mk = s.mkOn ? s.mkOn.get(f.i) || 0 : 0, r = $('#pc').getBoundingClientRect(), cx = gx => r.left + (gx + .5) / s.W * r.width, cy = gy => r.top + (gy + .5) / s.H * r.height;
    let at = null, crowded = false;
    if (f.sp) { const v = P.view, k = v.s * v.z; at = [cx(Math.round(s.W / 2 + (f.sp[0].x - v.cx) * k - .5)), cy(Math.round(s.H / 2 + (f.sp[0].y - v.cy) * k - .5))] }   /* a station of the subway layer */
    else if (mk) { const [x, y] = markXY(f, s); at = [cx(Math.round(x)), cy(Math.round(y))] }
    else if (n) { /* where a person would tap: a pixel of the place deep inside it (most neighbours of its own within 2 px), near the
         middle of its pixels, not under another place's marker and not under the interface */
      let mx = 0, my = 0, c = 0; for (let i = 0; i < s.W * s.H; i++) if (s.ids[i] === f.i) { mx += i % s.W; my += i / s.W | 0; c++ } mx /= c; my /= c;
      const mr = Math.max((s.mkR || 1) + 1, Math.ceil(16 / (s.px || 2) * .55)), cand = [];   /* the marker's ring, or the fingertip margin pick() gives a marker */
      for (let i = 0; i < s.W * s.H; i++) if (s.ids[i] === f.i) { const x = i % s.W, y = i / s.W | 0; if ((s.mkXY || []).some(([X, Y, j]) => j !== f.i && Math.abs(X - x) <= mr && Math.abs(Y - y) <= mr)) continue; let own = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < s.W && Y < s.H && s.ids[Y * s.W + X] === f.i) own++ } cand.push([own * 4 - Math.hypot(x - mx, y - my), x, y]) }
      cand.sort((a, b) => b[0] - a[0]); crowded = !cand.length;   /* crowded: every pixel of it is within reach of a marker */
      const step = Math.max(1, Math.floor(cand.length / 1500));
      for (let j = 0; j < cand.length; j += j < 300 ? 1 : step) { const [, x, y] = cand[j], p = [cx(x), cy(y)]; if (!at) at = p; if (document.elementFromPoint(p[0], p[1]) === $('#pc')) { at = p; break } } }
    const top = at && document.elementFromPoint(at[0], at[1]);
    return { px: n, mk, crowded, tiny: tinyNow(f, L, s), at, covered: !!(at && top !== $('#pc')), sel: P.sel >= 0 ? L.feats[P.sel].id : null } };   /* test hooks, only with ?dbg */
let swipe = 0;
gestures($('#pc'), {
  down() { swipe = 0; if (P) P.remX = P.remY = 0 },
  up() { if (P) P.dirty = true; const cv = $('#pc'); cv.classList.remove('dragging'); cv.style.transition = 'transform .18s'; cv.style.transform = ''; setTimeout(() => cv.style.transition = '', 200); if (mode === 'browse' && Math.abs(swipe) > 50 && !busy) step(swipe < 0 ? 1 : -1); swipe = 0 },
  drag(dx, dy) {
    if (!P || busy) return;
    if (!$('#pc').classList.contains('dragging')) $('#pc').classList.add('dragging');   /* the closed-hand cursor */
    if (mode === 'browse') { swipe += dx; $('#pc').style.transform = `translateX(${Math.max(-60, Math.min(60, swipe * .35))}px)`; return }
    const s = $('#pc')._s, v = P.view;
    if (P.L.kind === 'globe') { v.lam -= dx / s.px / v.R / RAD; v.phi = Math.max(-85, Math.min(85, v.phi + dy / s.px / v.R / RAD)) }
    else {   /* pan by whole game pixels (the remainder carries over), so flatIds can slide the raster instead of redrawing it */
      const k = v.s * v.z, gx = dx / s.px + (P.remX || 0), gy = dy / s.px + (P.remY || 0), qx = Math.round(gx), qy = Math.round(gy);
      P.remX = gx - qx; P.remY = gy - qy; v.cx -= qx / k; v.cy -= qy / k; P.dirty = true;
    }
    P.lblDirty = true;
  },
  zoom(f, m) {
    if (!P || mode !== 'play') return; const v = P.view; P.lblDirty = true;
    if (P.L.kind === 'globe') {   /* about the fingers: the place under them stays under them */
      const s = $('#pc')._s, [gx, gy] = toGame($('#pc'), m.x, m.y), a = globeLL(gx, gy, s, v);
      v.zoom = Math.min(isWorld(P.L) ? 14 : 30, Math.max(1, v.zoom * f));
      const b = a && globeLL(gx, gy, s, v); if (a && b) { let d = a[0] - b[0]; while (d > 180) d -= 360; while (d < -180) d += 360; v.lam += d; v.phi = Math.max(-85, Math.min(85, v.phi + a[1] - b[1])) }
      return }
    const s = $('#pc')._s, [gx, gy] = toGame($('#pc'), m.x, m.y), k = v.s * v.z, ux = v.cx + (gx - s.W / 2) / k, uy = v.cy + (gy - s.H / 2) / k;
    v.z = Math.min(24, Math.max(1, v.z * f)); const k2 = v.s * v.z; v.cx = ux - (gx - s.W / 2) / k2; v.cy = uy - (gy - s.H / 2) / k2; P.dirty = true;
  },
  pan(dx, dy) { if (P && mode === 'play') this.drag(dx, dy) },   /* two fingers moving together */
  dbl(x, y) {   /* double tap: zoom in twice as close, keeping the tapped spot under the finger */
    if (!P || !P.L.ready || paused || busy || mode !== 'play') return;
    /* the first tap of the pair already acted (selection is instant, never delayed): undo it, so a double tap only zooms */
    { const u = P.tapUndo; P.tapUndo = null; if (u && performance.now() - u.t < 600 && P.sel !== u.sel) { setSel(u.sel, true); if (u.sel >= 0 && u.val) { const g = $('#guess'); g.value = u.val; g.classList.toggle('typing', true) } } }
    const v = P.view, s = $('#pc')._s, [gx, gy] = toGame($('#pc'), x, y), done = () => { if (P) P.dirty = P.lblDirty = true };
    if (P.L.kind === 'globe') {
      const max = isWorld(P.L) ? 14 : 30, z2 = Math.min(max, v.zoom * 2); if (z2 <= v.zoom * 1.01) { buzz('tap'); return }
      const ll = globeLL(gx, gy, s, v), f = v.zoom / z2;
      const to = { zoom: z2 }; if (ll) { let lo = ll[0]; while (lo - v.lam > 180) lo -= 360; while (lo - v.lam < -180) lo += 360; to.lam = lo + (v.lam - lo) * f; to.phi = Math.max(-85, Math.min(85, ll[1] + (v.phi - ll[1]) * f)) }
      tween(v, to, REDUCED ? 1 : 280).then(done); return;
    }
    const k = v.s * v.z, ux = v.cx + (gx - s.W / 2) / k, uy = v.cy + (gy - s.H / 2) / k, z2 = Math.min(24, v.z * 2); if (z2 <= v.z * 1.01) { buzz('tap'); return }
    const k2 = v.s * z2; tween(v, { z: z2, cx: ux - (gx - s.W / 2) / k2, cy: uy - (gy - s.H / 2) / k2 }, REDUCED ? 1 : 280).then(done);
  },
  tap(x, y) {
    if (!P || !P.L.ready || paused || busy) return;
    if (mode === 'browse') { $('#cplay').click(); return }
    { const [gx, gy] = toGame($('#pc'), x, y); if (spotHit(gx, gy)) { openSpot(); return } }   /* [framework] a map spot: only where the tap is no place's (spotHit) */
    const [gx, gy] = toGame($('#pc'), x, y), id = pick(gx, gy); P.tap = [gx, gy];
    P.tapUndo = { t: performance.now(), sel: P.sel, val: $('#guess').value };   /* what a double tap puts back */
    if (id === -2) return;
    if (flagMode()) { flagTap(id >= 0 ? P.L.feats[id] : null); return }   /* the flag game's world view: a tap answers, chooses a country, or opens a named one's card */
    if (id < 0) { setSel(-1); return }
    const f = P.L.feats[id];
    if (!f.req && P.L.key === 'usc') { const cap = P.L.req.find(c => c.st === f.name); if (cap) { if (P.solved.has(cap.id) || P.rev.has(cap.id)) { toast(guardText(f.name, P.L, cap, true) ? `${cap.name}, ${f.name}` : cap.name) } else { setSel(cap.i); blip(440, .05); buzz('tap'); focusOn(cap) } return } }
    if (!f.req) { if (P.sel >= 0) { setSel(-1); return } { const nm = ctxLabel(f, P.L); toast(f.sir ? 'Staten Island Railway — not in the subway count' : !nm ? 'Not part of this map' : nm + ' — not part of this map') } return }
    if (P.solved.has(f.id) || P.rev.has(f.id)) {
      const now = performance.now();
      P.flash = { id: f.id, until: now + 2000 }; P.lblDirty = true; openWiki(f);   /* one tap: the place's card */
      return;
    }
    if (P.done) return;
    $('#ask').classList.remove('pulse');
    setSel(id); blip(440, .05); buzz('tap'); focusOn(f);
  }
});

/* keyboard: shrink the layout to the visible area so the map stays above the keyboard */
const vv = window.visualViewport;
let kbOpen = false;
const uiScale = () => { const m = Math.min(innerWidth, innerHeight), u = m >= 1000 ? 1.5 : m >= 740 ? 1.25 : 1; UI = u; const d = u * (devicePixelRatio || 1); document.documentElement.style.setProperty('--ui', u); document.documentElement.style.setProperty('--ico', Math.max(1, Math.round(d)) * 16 / d + 'px') };   /* --ico: 16-px icons on whole device pixels */
/* a text box in a dialog (game search, place search, the erase phrase) stays in view above the system keyboard: the dialogs are
   sized to the visible area (--vh), and the box is scrolled into its card if the card had to shrink. The iOS app has page
   scrolling turned off, so iOS cannot do this by itself */
const keepFieldInView = () => { const a = document.activeElement; if (a && a.matches && a.matches('input:not(#guess)') && a.closest('.over')) requestAnimationFrame(() => a.scrollIntoView({ block: 'nearest' })) };
document.addEventListener('focusin', e => { if (e.target.matches && e.target.matches('input:not(#guess)') && e.target.closest('.over')) setTimeout(keepFieldInView, 350) });
const fitVV = () => { uiScale(); LAY = null; const h = vv ? vv.height : innerHeight; kbOpen = h < innerHeight * .8 && document.activeElement && document.activeElement.id === 'guess'; document.documentElement.classList.toggle('kb', kbOpen); document.documentElement.style.setProperty('--vh', h + 'px'); window.scrollTo(0, 0); if (P) { P.dirty = P.lblDirty = true } fitZoom(); if (mode === 'play') fitTitle(); keepFieldInView(); wake() };
if (vv) { vv.addEventListener('resize', fitVV); vv.addEventListener('scroll', () => window.scrollTo(0, 0)) }
window.addEventListener('resize', fitVV); fitVV();

/* pause and save when the app is backgrounded or closed */
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (P && !P.preview && !P.done) pause(true); else persist(true); flushWiki() } else wake() });
window.addEventListener('pagehide', () => { snapshot(true); store.set('wiki', wikiCache) });
setInterval(() => { if (P && !P.preview && !paused && !P.done) snapshot() }, 20000);

/* ---------- main loop ----------
   Runs every vsync only while something moves (drag, pinch, tween, particles). Otherwise it naps on a
   timer: the spinning preview globe at ~20 fps, maps ~9x a second for their ambient art (and exactly on
   each blink), and not at all behind a dim overlay or while the app is hidden. Anything that changes
   what is on screen calls wake(). */
let lastT = 0, lastPaint = 0, lastLbl = 0;
const SPIN_MS = 50, AMBIENT_MS = 110, SPIN_RATE = .0024, CLOUD_DRIFT = .08;   /* the home globe turns 2.4 degrees a second (150 s a turn); its clouds drift east at 8 % of that */
let lastInput = performance.now();
const ambient = () => REDUCED || performance.now() - lastInput > 30000 ? 400 : AMBIENT_MS;   /* idle: the water and stars move slower, to save battery */
for (const ev of ['pointerdown', 'keydown', 'wheel']) addEventListener(ev, () => { lastInput = performance.now() }, { passive: true, capture: true });
function wake() { clearTimeout(napT); napT = 0; if (!rafId) rafId = requestAnimationFrame(frame); if (window.KM_PLAZA) KM_PLAZA.wake() }
function frame(t) {
  rafId = 0;
  const ms = update(t);
  if (ms === 0) rafId = requestAnimationFrame(frame);
  else if (ms > 0) napT = setTimeout(wake, Math.max(0, ms - 4));
}
function update(t) {
  const tw0 = tweens.length;   /* [framework] a tween that ends in this frame still moved the view: the raster must follow (it used to lag one frame) */
  for (let i = tweens.length - 1; i >= 0; i--) { const w = tweens[i], k = Math.min(1, (t - w.t0) / w.ms), e = ease(k); for (const q in w.to) w.o[q] = (q === 'z' || q === 'zoom') && w.fr[q] > 0 && w.to[q] > 0 ? w.fr[q] * (w.to[q] / w.fr[q]) ** e : w.fr[q] + (w.to[q] - w.fr[q]) * e;   /* zoom eases evenly in scale, so big zooms don't lurch */ if (k >= 1) { tweens.splice(i, 1); w.r() } }
  const moving = active || tw0, dtf = Math.min(3, (t - lastT) / 33.3); lastT = t;
  if (document.hidden) return -1;
  if (!P || !P.L.ready) return 100;
  if (window.KM_PLAZA && KM_PLAZA.covers()) return -1;   /* the flag game's plaza covers the map: the map sleeps (js/plaza.js) */
  /* behind a dialog the map sleeps, except one forced repaint (a theme chosen in Settings shows at once behind the sheet) */
  if (document.querySelector('.over.dim:not(.hide):not(#win):not(#hello):not(#tip)') && !P.redraw) return moving ? 0 : -1;
  const cv = $('#pc'), L = P.L, globe = L.kind === 'globe', ly0 = lay(), s = surf(cv, pxScale(globe ? 3 : 2), ly0.pc), v = P.view;
  s.top = Math.max(0, Math.round(ly0.hdr / s.px));
  const spin = !REDUCED && globe && P.preview && isWorld(L) && !busy, home = globe && P.preview && isWorld(L);
  if (globe) {
    if (isWorld(L)) {   /* the spin clock: the home globe's longitude is a function of it; a drag or a tween moves where it starts from */
      const sp = v.spin || (v.spin = { t: 0, lam0: v.lam, lam: v.lam });
      if (v.lam !== sp.lam) sp.lam0 = v.lam + sp.t * SPIN_RATE;
      if (spin) sp.t += dtf * 33.3;   /* time-based, so the spin speed does not depend on the frame rate */
      v.lam = sp.lam = sp.lam0 - sp.t * SPIN_RATE;
      v.cdrift = v.cloudHold !== undefined ? v.cloudHold : sp.t * SPIN_RATE * CLOUD_DRIFT;   /* the clouds' eastward drift in degrees, on the same clock (cloudHold: a review capture holds them) */
    }
    const hd = home ? homeDisc(s) : null;
    { const want = hd ? hd.oy : mode === 'play' && !P.preview ? -Math.round(visDockG(s) / 2) : 0, cur = v.oy || 0; if (cur !== want) { const nx = cur + (want - cur) * Math.min(1, .3 * dtf); v.oy = hd || Math.abs(want - nx) < 1 ? want : Math.round(nx); P.redraw = true } }
    v.R = hd ? hd.R * v.zoom / homeView(L).zoom : Math.min(s.W, s.fullH - (P.preview ? 0 : flagMode() ? (ly0.sheetH + ($('#dock').classList.contains('kb-on') ? ly0.kbdH : 0)) / s.px : dockG(s))) * .44 * v.zoom;   /* the flag game keeps its keyboard up: the whole globe fits above panel and keyboard */ v.clouds = P.preview && !P.transit && !busy && v.zoom < 1.4; artKey = home ? 'home' : P.key;
  } else {
    const fit = flatFit(L, s);
    if (v.s !== fit || s.fresh) {
      /* the home view follows the surface (and the view with it while the player has not moved it): play() computes
         P.home on the browse screen's surface (a shorter stage), so a game opened a few pixels off its home view, the fit
         button went somewhere else, the frame props (shown only at P.home) never came back, and a resized page placed its
         decorations for another layout than a page opened at that size (tools/vt motion.fit, motion.resize) */
      const k0 = (v.s || fit) * v.z, play = P.home && mode === 'play' && !P.preview, atH = play && !tweens.length && v.z === P.home.z && Math.abs(v.cx - P.home.cx) * k0 < 1.01 && Math.abs(v.cy - P.home.cy) * k0 < 1.01;   /* within the clamp and the pixel snap below */
      v.s = fit; P.dirty = P.lblDirty = true; s.fresh = false;
      if (play) { const h = homeView(L); P.home = Object.assign({}, h); if (atH) { Object.assign(v, h); v.s = fit } }
    }
    if (!busy && !P.preview) {
      const k = v.s * v.z, hw = s.W / 2 / k, hh = s.H / 2 / k;
      const ox = -zoomG(s) / 2 / k, oy = ((s.top || 0) - visDockG(s)) / 2 / k;   /* the middle of the open map, from the middle of the screen: every place, even one on the edge of the data, can be framed there (frameView) */
      v.cx = Math.max(Math.min(L.b[0] + Math.min(hw, (L.b[2] - L.b[0]) / 2) - hw * .5, L.b[0] - ox), Math.min(Math.max(L.b[2] - Math.min(hw, (L.b[2] - L.b[0]) / 2) + hw * .5, L.b[2] - ox), v.cx));
      v.cy = Math.max(Math.min(L.b[1] + Math.min(hh, (L.b[3] - L.b[1]) / 2) - hh * .5 - visDockG(s) / 2 / k, L.b[1] - oy), Math.min(Math.max(L.b[3] - Math.min(hh, (L.b[3] - L.b[1]) / 2) + hh * .5 + visDockG(s) / k, L.b[3] - oy), v.cy));  /* + the panel: the bottom can be scrolled up above the keyboard; - half of it: a place along the top edge can come down to the middle of the open map */
    }
    if (moving) P.dirty = true;
    { const k = v.s * v.z; v.cx = (Math.round(v.cx * k - s.W / 2) + s.W / 2) / k; v.cy = (Math.round(v.cy * k - s.H / 2) + s.H / 2) / k }   /* [framework] the view sits on the pixel lattice of the canonical raster: a pan is an exact shift */
  }
  { const pad = window.KM_SCENE ? KM_SCENE.padFor(artNow(), HEAL_MAX) : HEAL_MAX + 2; s0Pad = pad; if (s.PAD !== pad) { padIds(s, pad); P.dirty = true } }   /* [framework] the scene's reach sets the pad */
  const ly = LY(L), marks = ly && ly.draw ? true : !P.preview && (L.marks && L.marks.length || (P.L.req.length - P.solved.size - P.rev.size) <= 5);
  const blink = (P.vsel >= 0 ? t / 260 | 0 : 0) + (marks ? (t / 400 | 0) * 1e6 : 0);
  const rais = P.upAt && P.upAt.size && performance.now() - Math.max(...P.upAt.values()) < RAISE_MS, wv = rais ? t / 33 | 0 : P.waveTo > t && $('#pc')._s.gfw === 24 ? t / WAVE_MS | 0 : -1;   /* World Flags: a step of the globe's flags (a flag climbing, or the close-up waving) */
  if (moving || spin || P.dirty || P.redraw || P.lblDirty || P.parts.length || blink !== P.blink || wv !== P.wv || t - lastPaint >= ambient() - 17) {
    P.wv = wv;
    P.blink = blink; P.redraw = false;
    if (globe) globeIds(s, L, v, t);   /* returns at once when the view has not changed */
    else if (P.dirty || !s.fr || s.fr.L !== L) { flatIds(s, L, v); P.dirty = false }   /* [framework] a slid raster equals a full draw: no redraw when the map settles */
    lastPaint = t; paint(s, P, L, t, globe);
    if (ly && ly.draw) ly.draw(s, L, P, t); else if (marks) drawMarks(s, L, v, P, t);
    if (L.flag && globe && !P.preview) globeFlags(s, L, v, P, t);   /* World Flags: a small flag on every country named */
    drawSpot(s, t);   /* [framework] a map spot's hearts ride on the frames painted anyway */
    const c = s.ctx;
    for (let i = P.parts.length - 1; i >= 0; i--) { const p = P.parts[i]; p.x += p.vx; p.y += p.vy; p.vy += .05; if (--p.l < 0) { P.parts.splice(i, 1); continue } c.fillStyle = `rgb(${p.c})`; c.fillRect(p.x | 0, p.y | 0, p.z || 1, p.z || 1) }
    if (P.lblDirty && (t - lastLbl > (moving ? 200 : 0))) { drawLabels(); drawMini(); P.lblDirty = false; lastLbl = t }
    else if (moving) { P.lblDirty = true; labelsFast(); drawMini() }   /* labels and the minimap frame follow the map on every frame */
  }
  if (moving) return 0;
  if (P.anim) { P.anim = false; return 0 }   /* [framework] a scene is fading something in or out */
  if (spin) return SPIN_MS;
  if (P.parts.length || P.lblDirty) return 33;
  let ms = ambient() - (t - lastPaint);
  if (P.vsel >= 0) ms = Math.min(ms, 260 - t % 260);
  if (marks) ms = Math.min(ms, 400 - t % 400);
  if (rais) ms = Math.min(ms, 33); else if (wv >= 0) ms = Math.min(ms, WAVE_MS - t % WAVE_MS);   /* the globe's flags: climbing, or waving for a while in the close-up */
  return Math.max(1, ms);
}

/* ---------- boot ---------- */
theme('world'); wake();
/* a 24x24 pixel birthday cake; the three candle flames flicker while the card is open */
function drawCake(f) {
  const cv = $('#cake'); if (!cv) return; const c = cv.getContext('2d'); c.clearRect(0, 0, 24, 24);
  const R = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h) };
  R(3, 21, 18, 2, '#3a2a40');                                   // plate
  R(4, 13, 16, 8, '#f4d2a0'); R(4, 13, 16, 2, '#fff4f8');       // cake + icing
  for (const x of [5, 9, 13, 17]) R(x, 15, 2, 2 + (x % 3), '#fff4f8'); // drips
  R(4, 18, 16, 1, '#e86a8a'); R(6, 19, 2, 1, '#ffd23f'); R(12, 19, 2, 1, '#2fd3e0'); R(16, 19, 2, 1, '#ffd23f'); // sprinkles
  for (const [x, col] of [[7, '#ff6b9a'], [11, '#2fd3e0'], [15, '#ffd23f']]) {
    R(x, 8, 2, 5, col);                                         // candle
    const up = (f + x) % 3 === 0; R(x, up ? 5 : 6, 2, up ? 3 : 2, '#ffb02e'); R(x + (f % 2), up ? 4 : 5, 1, 1, '#fff3b0'); // flame
  }
}
if (!save.hello && window.KM_NOTES && KM_NOTES.hello) {
  $('#hellomsg').textContent = KM_NOTES.hello; overlay('hello', true);
  let f = 0; drawCake(0); const ck = setInterval(() => { if ($('#hello').classList.contains('hide')) { clearInterval(ck); return } drawCake(++f) }, 220);
}
$('#hellook').addEventListener('click', () => { save.hello = true; persist(); overlay('hello', false) });
loadScript('maps/wiki.js').catch(() => {});
(async () => {
  await Promise.all(CAROUSEL.filter(k => LV[k] && LV[k].optional).map(k => loadScript('maps/' + k + '.js').catch(() => {})));
  const start = save.cur && LV[save.cur] && available(save.cur) ? save.cur : 'world';
  try { await prepare(LV.world); await prepare(LV[start], true); await preview(start); $('#pmsg').textContent = '' } catch (e) { $('#pmsg').innerHTML = 'Could not load the map data. <button id="bootreset" class="btn small">Reset saved data</button>'; const b = $('#bootreset'); if (b) b.onclick = () => { try { localStorage.removeItem('km:save') } catch (x) {} if (HAS_NATIVE) native('kv', { k: 'save', v: '{}' }); location.reload() } }
  for (const k of games()) await prepare(LV[k], true).catch(() => {});   /* one at a time, time-sliced, so the globe keeps spinning */
})();
/* the web app works offline after one visit (web/sw.js, made by pipeline/make_sw.py). Not in the iOS app (its files are built in)
   and not from file:// (local testing); ?nosw turns it off */
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !HAS_NATIVE && !/[?&]nosw\b/.test(location.search)) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
setTimeout(() => { if (navigator.onLine !== false && P) downloadWiki(true, P.key) }, 6000);
window.addEventListener('online', () => { if (P) downloadWiki(true, P.key) });
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {   /* a computer: click, type on the keyboard, Enter */
  const li = document.querySelectorAll('.how li');
  if (li[0]) li[0].innerHTML = '<b>Click</b> a place on the map.'; if (li[1]) li[1].innerHTML = '<b>Type</b> its name and press Enter.';
  if (li[2]) li[2].innerHTML = 'Name them all to win! Scroll to zoom; little squares are tiny places.';
  $('#guess').placeholder = 'Type its name, then press Enter';
} else if (!matchMedia('(pointer: coarse)').matches) { const h = document.querySelector('.how li:last-child'); if (h) h.innerHTML = 'Name them all to win! Scroll to zoom; little squares are tiny places.' }

{ /* drag the answer panel (not the keys) down to hide the keyboard */
  let y0 = null; const d = $('#dock');
  d.addEventListener('pointerdown', e => { if (!e.target.closest('#kbd')) y0 = e.clientY }, { passive: true });   /* the answer panel only: a slide that starts on the keys is typing */
  d.addEventListener('pointermove', e => { if (y0 !== null && e.clientY - y0 > 40 && P && P.sel >= 0) { y0 = null; if (flagMode()) { P.kbOff = true; showKbd(false) } else setSel(-1) } }, { passive: true });
  for (const ev of ['pointerup', 'pointercancel']) d.addEventListener(ev, () => { y0 = null }, { passive: true });
}
/* inside seanduncan.dev's corridor: say when the first screen is up, so the frame can come forward */
if (window.parent !== window) requestAnimationFrame(() => requestAnimationFrame(() => parent.postMessage({ sd: 'ready' }, 'https://seanduncan.dev')));

})();
