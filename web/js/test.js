/* Krisha Mapper - test API (window.KM_TEST). Loaded only by the ?test hook at the top of app.js; never in normal use.
   Used by tools/vt (docs/visual_testing.md section 4, docs/TESTING.md). It reads state and calls the functions the
   UI itself calls; it never changes how the game behaves. Everything new about a game or theme is discovered here
   from the app's own tables (carousel, KM_THEMES), so the tests cover new games and themes without changes. */
'use strict';
(() => {
const I = window.__KM_IN; if (!I) return;
const $ = s => document.querySelector(s), clk = window.__clk;
const raf = n => new Promise(r => { const f = () => (--n <= 0 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f) });
const errs = window.__errs || (window.__errs = []);
if (!window.__errsOn) { window.__errsOn = 1; addEventListener('error', e => errs.push(String(e.message))); addEventListener('unhandledrejection', e => errs.push('rejection: ' + String(e.reason))) }
const S = () => $('#pc')._s;
const vis = e => { if (!e) return false; const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0 || (e.checkVisibility ? !e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : e.closest('.hide'))) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 };
const rect = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom] };
const b64 = a => { if (!a) return null; const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s) };
/* the places to name, A-Z (index 0 is "the first place of the list") */
const reqAZ = () => I().P.L.req.slice().sort((a, b) => a.name.localeCompare(b.name));
const feat = x => { const P = I().P; if (x == null) return null; if (typeof x === 'string' && /^\d+$/.test(x)) x = +x; if (typeof x === 'number') return reqAZ()[x] || null; return P.L.req.find(f => f.name === x || f.id === x) || P.L.feats.find(f => f.name === x || f.id === x) || null };
/* a spread-out, seeded subset of the places: the same places on every run */
const subset = (list, frac) => list.filter((f, i) => ((i + 1) * 0.6180339887) % 1 < frac);
const dirty = () => { const P = I().P; if (P) { P.dirty = P.lblDirty = P.redraw = P.miniDirty = true } I().wake() };

const T = window.KM_TEST = {
  version: 1,
  /* data built, fonts loaded, no transition running, first frame painted */
  async ready(timeout = 30000) {
    const t0 = clk ? clk.real() : performance.now();
    for (;;) {
      const i = I(); if (i.P && i.P.L && i.P.L.ready && !i.busy && !$('#pmsg').textContent && !(i.tweens && i.tweens.length && clk && clk.mode === 'virtual')) break;
      if ((clk ? clk.real() : performance.now()) - t0 > timeout) throw new Error('KM_TEST.ready timed out');
      await new Promise(r => setTimeout(r, 30));
    }
    if (document.fonts) await document.fonts.ready;
    await raf(2); return true;
  },
  frames: raf,
  /* games in carousel order (only those whose data is present), and themes per game from KM_THEMES */
  games: () => I().games(),
  themes() {
    const out = {}, K = window.KM_THEMES; if (!K || !K.GROUPS) return out;
    for (const g in K.GROUPS) for (const k of K.GROUPS[g].games) out[k] = { group: g, ids: K.GROUPS[g].themes.map(t => t.id), names: K.GROUPS[g].themes.map(t => t.name) };
    return out;
  },
  state() {
    const i = I(), P = i.P; if (!P) return null; const v = P.view, s = S();
    const theme = window.KM_THEMES && window.KM_THEMES.current ? window.KM_THEMES.current(P.key, i.save.theme) : 'classic';
    return { key: P.key, mode: i.mode, learn: !!P.learn, preview: !!P.preview, view: Object.assign({}, v), sel: P.sel >= 0 ? P.L.feats[P.sel].name : null, selId: P.sel >= 0 ? P.L.feats[P.sel].id : null,
      solved: P.solved.size, rev: P.rev.size, total: P.L.req.length, theme, playing: i.mode === 'play' && !P.preview, busy: i.busy, done: !!P.done, paused: i.paused,
      globe: P.L.kind === 'globe', W: s && s.W, H: s && s.H, px: s && s.px, tweens: i.tweens.length, kbd: $('#dock').classList.contains('kb-on'),
      overlays: [...document.querySelectorAll('.over')].filter(e => !e.classList.contains('hide')).map(e => e.id) };
  },
  setView(v) { Object.assign(I().P.view, v); dirty() },
  clock: { freeze: t => clk.freeze(t), step: ms => clk.step(ms), unfreeze: () => clk.unfreeze(), now: () => clk.now(), mode: () => clk.mode },
  seed: n => window.__seed && window.__seed(n),
  /* step the frozen clock until every tween (fly-to, auto-next, zoom buttons) has finished */
  async settle(maxMs = 4000, stepMs = 1000 / 60) {
    for (let t = 0; t < maxMs && I().tweens.length; t += stepMs) { if (clk.mode === 'virtual') clk.step(stepMs); await raf(1) }
    await raf(2);
  },
  /* jump to a game without the camera flight */
  async browse(game) {
    const i = I(); if (i.mode !== 'browse' && i.P) i.toBrowse();
    if (!i.P || i.P.key !== game) { await i.preview(game); i.save.cur = game; i.renderCard(game) }
    dirty(); await raf(2);
  },
  async play(game, o = {}) {
    if (game && (!I().P || I().P.key !== game || I().mode !== 'browse')) await T.browse(game);
    if (o.learn) I().learn(false); else I().play();
    dirty(); await raf(2);
  },
  /* select a place (A-Z index, name or id), as a tap does, without moving the map */
  select(x) { const i = I(); if (x == null) { i.setSel(-1); return null } const f = feat(x); if (!f) throw new Error('no place ' + x); i.setSel(f.i); dirty(); return f.name },
  /* what a tap on a place does after selecting it: bring it into view above the keyboard (may start a tween) */
  focus(x) { const f = feat(x); if (f) I().focusOn(f); return !!f },
  frameOn(x) { const f = feat(x); if (f) I().frameOn(f); return !!f },
  /* name places (a fraction 0..1 of them, a count, or a list of names), as right answers do */
  solve(x) {
    const i = I(), P = i.P, todo = reqAZ().filter(f => !P.solved.has(f.id) && !P.rev.has(f.id));
    const list = Array.isArray(x) ? x.map(feat).filter(Boolean) : x < 1 ? subset(reqAZ(), x).filter(f => todo.includes(f)) : todo.slice(0, x);
    for (const f of list) P.solved.add(f.id); i.after(); dirty(); return list.map(f => f.name);
  },
  /* back to the start of a game in progress: nothing named, nothing selected, the home view */
  reset() { const i = I(), P = i.P; P.solved = new Set(); P.rev = new Set(); i.setSel(-1); Object.assign(P.view, i.homeView(P.L)); i.hud(); dirty() },
  reveal(n) { const i = I(), P = i.P, todo = reqAZ().filter(f => !P.solved.has(f.id) && !P.rev.has(f.id)); for (const f of todo.slice(0, n)) P.rev.add(f.id); i.after(); dirty() },
  finish() { const i = I(), P = i.P; for (const f of P.L.req) if (!P.rev.has(f.id)) P.solved.add(f.id); i.after(); dirty() },
  /* open a dialog: settings | games | places | pause | tip | hello | win | card:<place> */
  async open(what) {
    const i = I();
    if (what === 'settings') $('#gear').click();
    else if (what === 'games') $('#listbtn').click();
    else if (what === 'places') i.openPlaces();
    else if (what === 'pause') i.pause(true);
    else if (what === 'hello') { $('#hellomsg').textContent = (window.KM_NOTES && KM_NOTES.hello) || 'Hello'; i.overlay('hello', true) }
    else if (what === 'win') { if (!i.P.done) T.finish(); i.overlay('win', true) }
    else if (what.startsWith('card:')) { const f = feat(what.slice(5)); if (!f) throw new Error('no place ' + what); await i.openWiki(f) }
    else i.overlay(what, true);
    await raf(2);
  },
  close() { for (const e of document.querySelectorAll('.over:not(.hide)')) I().overlay(e.id, false); dirty() },
  /* switch theme (themes branch: KM_THEMES + KM_HOST); returns false when the app has no themes */
  theme(group, id) {
    const H = window.KM_HOST, i = I(); if (!H || !window.KM_THEMES) return false;
    i.save.theme = Object.assign({}, i.save.theme); if (!id || id === 'classic') delete i.save.theme[group]; else i.save.theme[group] = id;
    if (H.retheme) H.retheme(); if (window.KM_THEMES.render) window.KM_THEMES.render(); dirty(); return true;
  },
  palette() { const t = I().th, o = {}; for (const k of ['oc', 'land', 'ctx', 'rev', 'sel', 'sel2', 'selb', 'sol', 'lab', 'css', 'bord', 'sp', 'rim', 'flat']) if (t[k] !== undefined) o[k] = t[k]; return JSON.parse(JSON.stringify(o)) },
  /* the decoration framework (scene.js): what the scene drew in the last frame, as boxes in buffer px
     ({ id, kind, x, y, w, h, a }; recorded only while KM_SCENE.record is on: see scene()) */
  items: () => (window.KM_SCENE && KM_SCENE.items) ? KM_SCENE.items.map(x => Object.assign({}, x)) : null,
  /* scene({ record, instant, reset }): record = keep KM_SCENE.items every frame; instant = no time fades (a frozen
     clock shows the final picture); reset = zero the counters. Returns the switches and KM_SCENE.stats: guard (sprite
     pixels cut by the surface guard, must stay 0), tiles (mask tiles made), place (placements), placeMs, by (guard per item) */
  scene(o) {
    const S = window.KM_SCENE; if (!S) return null; o = o || {};
    if (o.record !== undefined) S.record = !!o.record; if (o.instant !== undefined) S.instant = !!o.instant;
    if (o.reset) { S.stats.guard = 0; S.stats.by = null; S.stats.last = null }
    return { record: S.record, instant: S.instant, stats: JSON.parse(JSON.stringify(S.stats)) };
  },
  /* the id raster of the screen and the land coverage (alpha) of its last full draw, base64 (Int16 / Uint8) */
  raster() {
    const s = S(); if (!s) return null; let alpha = null;
    if (s.rx && !(s.fr && s.fr.inc)) { const d = s.rx.getImageData(0, 0, s.W, s.H).data; alpha = new Uint8Array(s.W * s.H); for (let k = 0; k < alpha.length; k++) alpha[k] = d[k * 4 + 3] }
    return { W: s.W, H: s.H, px: s.px, ids: b64(s.ids), alpha: b64(alpha) };
  },
  pixels() { const s = S(); return s ? { W: s.W, H: s.H, rgba: b64(s.ctx.getImageData(0, 0, s.W, s.H).data) } : null },
  /* markers for tiny places, as drawMarks() decides them (buffer px) */
  marks() {
    const i = I(), P = i.P, L = P.L, s = S(); if (!L.marks) return [];
    return L.marks.filter(f => !P.solved.has(f.id) && !P.rev.has(f.id) && i.tinyNow(f, L, s)).map(f => { const [x, y, z] = i.markXY(f, s); return { id: f.id, name: f.name, x, y, z } }).filter(m => m.z >= .1);
  },
  /* labels drawn at the last full layout: CSS px in the page, plus font and outline size */
  labels() {
    const i = I(), lc = i.LC; if (!lc) return []; const r = $('#lbl').getBoundingClientRect(), F = i.lblFont();
    return lc.items.map(b => ({ x0: b.x0 + r.left, y0: b.y0 + r.top, x1: b.x1 + r.left, y1: b.y1 + r.top, size: F, outline: Math.max(3, Math.round(F / 5)), lab: i.th.lab }));
  },
  /* rects (CSS px) of the interface, and the safe insets the scene is given (buffer px) */
  ui() {
    const out = {}, kb = $('#dock').classList.contains('kb-on');
    const names = { header: 'header.bar', sheet: '#sheet', zoom: '.zoom', mini: '#mini', card: '#card', prev: '#prev', next: '#next', prevcap: '#prevcap', nextcap: '#nextcap', toast: '#toast.show', stage: '#stage', pc: '#pc', dock: '#dock', donebar: '#donebar' };
    for (const k in names) { const e = $(names[k]); if (vis(e)) out[k] = rect(e) }
    if (kb && vis($('#kbd'))) out.kbd = rect($('#kbd'));
    const s = S(), i = I();
    out.insets = s ? { top: s.top || 0, right: Math.ceil(((i.P && !i.P.preview ? i.lay().zoomW + 14 : 64) * (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui')) || 1)) / s.px), bottom: Math.ceil(i.P && !i.P.preview && i.mode === 'play' ? i.lay().sheetH / s.px : 0) } : null;
    out.vw = innerWidth; out.vh = innerHeight;
    return out;
  },
  errors: () => errs.concat(window.__artErr ? ['a scene threw (window.__artErr)'] : []),
  /* ---- data checks run in the page (suite data) ---- */
  req: () => reqAZ().map(f => ({ i: f.i, id: f.id, name: f.name, pc: f.pc || null, c: f.c || null, marked: !!(I().P.L.marks && I().P.L.marks.includes(f)) })),
  feats: () => I().P.L.feats.map(f => ({ i: f.i, id: f.id, name: f.name, req: !!f.req, spoils: !!I().spoils(f, I().P.L) })),
  /* what the answer box says to each typed answer for a place: true (accepted) or the reason it is not */
  answers(probes) { const i = I(), P = i.P; return probes.map(([typed, name]) => { const f = P.L.req.find(x => x.name === name); if (!f) return [typed, name, 'NO SUCH PLACE']; const r = i.check(typed, f); return [typed, name, r === true ? 'yes' : r === 'typo' ? 'typo' : 'no: ' + i.hint(typed, f)] }) },
  async facts() {
    const i = I(), L = i.P.L, F = await i.loadFacts(L.key), out = [];
    for (const f of L.req) { const d = F && F.f && F.f[f.id]; out.push({ id: f.id, name: f.name, rows: i.factRows(f, L, d).map(r => r.k), flag: d && d.flag || null, badge: d && d.badge || null, raw: d ? JSON.stringify(d.r || []) : '' }) }
    return out;
  },
  /* turn a place's map point into page coordinates (CSS px), for real taps */
  toPage(x, y) { const r = $('#pc').getBoundingClientRect(), s = S(); return [r.left + x / s.W * r.width, r.top + y / s.H * r.height] },
  b64
};
})();
