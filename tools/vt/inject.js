/* Krisha Mapper visual-test instrumentation (tools/vt). Loaded with add_init_script, before any page script.
   Works on the unmodified app (no app change needed), so the same harness can test old commits:
     - a virtual clock: performance.now(), Date.now(), requestAnimationFrame timestamps (window.__clk)
     - a seeded Math.random
     - a capture of every painted frame of the pixel canvas: the map before the decoration (base),
       after it (after), the id raster (ids), the view, and the final pixels given to putImageData (fin)
     - a log of label draws (text + position) on the #lbl canvas
     - on the decoration framework: the scene's items (KM_SCENE.items, with KM_SCENE.record), its scale and map offset
       (k, mox, moy) and the surface guard's count, per frame
   Nothing here touches the network. */
(() => {
  'use strict';
  const realNow = performance.now.bind(performance), realDate = Date.now.bind(Date);
  /* ---- virtual clock ---- */
  const clk = window.__clk = {
    mode: 'real', off: 0, vt: 0,
    now() { return this.mode === 'real' ? realNow() + this.off : this.vt },
    freeze(at) { if (this.mode === 'real') this.vt = at !== undefined ? at : realNow() + this.off; else if (at !== undefined) this.vt = at; this.mode = 'virtual' },
    step(ms) { if (this.mode !== 'virtual') this.freeze(); this.vt += ms },
    unfreeze() { if (this.mode === 'virtual') { this.off = this.vt - realNow(); this.mode = 'real' } },
    real: realNow
  };
  /* with window.__vtNoClock the app's own ?test clock is used instead (the harness checks that both agree) */
  if (window.__vtNoClock) delete window.__clk;
  else {
    performance.now = () => clk.now();
    const d0 = realDate() - realNow();
    Date.now = () => Math.round(d0 + clk.now());
    /* ---- seeded random ---- */
    let seed = 12345;
    Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 };
    window.__seed = v => { seed = v || 12345 };
  }
  /* ---- capture ---- */
  const cap = window.__cap = { on: false, frames: [], cur: null, fin: null, n: 0, max: 600, lbl: [], lblRedraw: 0, frameMs: [], keepPixels: true };
  const wrapped = new WeakSet();
  const wrap = (key, v) => {
    if (!v || typeof v.deco !== 'function' || wrapped.has(v)) return v;
    const orig = v.deco;
    const w = Object.assign({}, v, { deco(c) {
      if (!cap.on) return orig.call(this, c);
      const base = cap.keepPixels ? new Uint8ClampedArray(c.d) : null, t0 = realNow();
      orig.call(this, c);
      const ms = realNow() - t0;
      cap.cur = { key, t: c.t, W: c.W, H: c.H, globe: !!c.globe, view: c.view ? Object.assign({}, c.view) : null, top: c.top, right: c.right, bottom: c.bottom, base, after: cap.keepPixels ? new Uint8ClampedArray(c.d) : null, ids: cap.keepPixels ? new Int16Array(c.ids) : null, decoMs: ms,
        k: c.k, mox: c.mox, moy: c.moy, items: window.KM_SCENE && KM_SCENE.record ? KM_SCENE.items.slice() : null, guard: window.KM_SCENE && KM_SCENE.stats ? KM_SCENE.stats.guard : null };
    } });
    wrapped.add(w); return w;
  };
  const store = {};
  window.KM_ART = new Proxy(store, { set(t, k, v) { t[k] = wrap(k, v); return true } });
  const pid = CanvasRenderingContext2D.prototype.putImageData;
  CanvasRenderingContext2D.prototype.putImageData = function (img, x, y) {
    if (cap.on && this.canvas && this.canvas.id === 'pc' && cap.keepPixels) cap.fin = new Uint8ClampedArray(img.data);
    return pid.apply(this, arguments);
  };
  /* label draws: every fillText on the label canvas since its last clear */
  const ft = CanvasRenderingContext2D.prototype.fillText, cr = CanvasRenderingContext2D.prototype.clearRect;
  CanvasRenderingContext2D.prototype.fillText = function (txt, x, y) { if (cap.on && this.canvas && this.canvas.id === 'lbl') cap.lbl.push([String(txt), x, y, this.font, this.textAlign]); return ft.apply(this, arguments) };
  CanvasRenderingContext2D.prototype.clearRect = function (x, y, w, h) { if (cap.on && this.canvas && this.canvas.id === 'lbl' && w >= this.canvas.width / 4) { cap.lbl = []; cap.lblRedraw++ } return cr.apply(this, arguments) };
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = cb => raf(ts => {
    const t0 = realNow(); cap.cur = null; cap.fin = null;
    cb(window.__clk ? window.__clk.now() : ts);
    const ms = realNow() - t0;
    if (cap.on && (cap.cur || cap.fin) && cap.frames.length < cap.max) {
      const pc = document.querySelector('#pc'), s = pc && pc._s, f = cap.cur || { key: null, W: s.W, H: s.H, globe: false, view: null, base: null, after: null, ids: s && cap.keepPixels ? new Int16Array(s.ids) : null, decoMs: 0, t: clk.now() };
      const dbg = window.__kmDbg ? window.__kmDbg() : null, lb = document.querySelector('#lbl'), mini = document.querySelector('#mini');
      f.fin = cap.fin; f.n = cap.n++; f.frameMs = ms; f.dbg = dbg; f.px = s ? s.px : 0; f.fullH = s ? s.fullH : 0; f.strip = !!(s && s.fr && s.fr.inc);
      f.lblXf = lb ? lb.style.transform : ''; f.lblN = cap.lbl.length; f.lblRedraw = cap.lblRedraw; f.lbl = cap.lbl.slice(0, 400);
      f.mini = mini ? !mini.classList.contains('hide') : false; f.rt = realNow();
      cap.frames.push(f);
    }
    if (cap.on) cap.frameMs.push(ms);
  });
  const b64 = u8 => { if (!u8) return null; const b = new Uint8Array(u8.buffer, u8.byteOffset, u8.byteLength); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s) };
  cap.start = (keepPixels) => { cap.frames = []; cap.n = 0; cap.frameMs = []; cap.keepPixels = keepPixels !== false; cap.on = true };
  cap.stop = () => { cap.on = false; return cap.frames.length };
  cap.meta = () => cap.frames.map(f => ({ items: f.items || null, k: f.k, mox: f.mox, moy: f.moy, guard: f.guard, key: f.key, t: f.t, W: f.W, H: f.H, globe: f.globe, view: f.view, top: f.top, right: f.right, bottom: f.bottom, decoMs: f.decoMs, n: f.n, frameMs: f.frameMs, dbg: f.dbg, px: f.px, fullH: f.fullH, strip: f.strip, lblXf: f.lblXf, lblN: f.lblN, lblRedraw: f.lblRedraw, lbl: f.lbl, mini: f.mini, rt: f.rt, has: { base: !!f.base, after: !!f.after, ids: !!f.ids, fin: !!f.fin } }));
  cap.pull = (i, what) => { const f = cap.frames[i]; return b64(f[what]) };
  /* many planes at once, deflated (lossless; pixel art packs 10x and more): [[frame, plane], ...] -> {lens, z}.
     The CDP string channel is the bottleneck of a capture, so this is about 3x faster than pull() per plane. */
  cap.pullz = async spec => {
    const parts = spec.map(([i, w]) => { const u8 = cap.frames[i] && cap.frames[i][w]; return u8 ? new Uint8Array(u8.buffer, u8.byteOffset, u8.byteLength) : new Uint8Array(0) });
    const z = new Uint8Array(await new Response(new Blob(parts).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
    return { lens: parts.map(p => p.byteLength), z: b64(z) };
  };
  /* one frame's pixels and ids right now, without the capture loop (for goldens) */
  cap.snap = () => { const pc = document.querySelector('#pc'), s = pc && pc._s; if (!s) return null; return { W: s.W, H: s.H, px: s.px, fin: b64(s.ctx.getImageData(0, 0, s.W, s.H).data), ids: b64(s.ids) } };
  /* wait for n animation frames (of the page's own loop or not) */
  window.__frames = n => new Promise(r => { const f = () => { if (--n <= 0) r(); else raf(f) }; raf(f) });
  window.__errs = []; window.__errsOn = 1;
  window.addEventListener('error', e => window.__errs.push(String(e.message)));
  window.addEventListener('unhandledrejection', e => window.__errs.push('rejection: ' + String(e.reason)));
  /* paints of the pixel canvas per second, for the idle (battery) check */
  window.__paints = 0;
  const pid2 = CanvasRenderingContext2D.prototype.putImageData;
  CanvasRenderingContext2D.prototype.putImageData = function () { if (this.canvas && this.canvas.id === 'pc') window.__paints++; return pid2.apply(this, arguments) };
})();
