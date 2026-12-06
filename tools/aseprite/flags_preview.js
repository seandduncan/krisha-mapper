#!/usr/bin/env node
/* flags_preview.js: runs web/js/gen/flags.js as the game does and writes raw frames for a review sheet
   (tools/aseprite/flags_preview.py makes the GIF). Usage: node flags_preview.js <w>x<h> <codes,...> <out.json> */
const fs = require('fs'), path = require('path');
const [size, list, out] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
global.window = {}; eval(fs.readFileSync(path.join(__dirname, '../../web/js/gen/flags.js'), 'utf8'));
const F = window.KM_FLAGART, n = Math.round(F.period(w, h) * 1000), frames = [];
const ts = []; for (let t = 0, f = 0; t < n; f++) { ts.push(t); const p = F.pix(list.split(',')[0], w, h, t / 1000); let t2 = t + 1; while (t2 < n && F.pix(list.split(',')[0], w, h, t2 / 1000) === p) t2++; t = t2 }
for (const t of ts) frames.push({ t, flags: list.split(',').map(c => { const p = F.pix(c, w, h, t / 1000); return p && { c, w: p.w, h: p.h, x: p.x, y: p.y, d: Buffer.from(p.data).toString('base64') } }) });
const pole = F.polePix(32, w >= 16), small = F.polePix(32, false);
fs.writeFileSync(out, JSON.stringify({ size, frames, dur: ts.map((t, i) => (ts[i + 1] ?? n) - t), pole: { w: pole.w, h: pole.h, x: pole.x, d: Buffer.from(pole.data).toString('base64') } }));
