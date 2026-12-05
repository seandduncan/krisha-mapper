/* sp_dump.js: every SP([...rows], {legend}) sprite that web/js/scene.js and web/js/art.js make when they load, as JSON
   [{ file, line, rows, pal }], pal resolved to [r, g, b] (so a legend that names a colour constant is read as code
   reads it). Used by tools/aseprite/png_to_sp.py; needs Node only.
   Usage: node tools/aseprite/sp_dump.js <repo root> */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = process.argv[2] || path.resolve(__dirname, '../..');
const out = [];
const g = globalThis;
g.window = g; g.matchMedia = () => ({ matches: false }); g.location = { search: '' };
g.document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] };
g.__spRec = (rows, pal) => {
  const st = new Error().stack.split('\n');
  let at = null; for (const l of st.slice(2)) { if (/\bat SP \(/.test(l)) continue; const m = l.match(/(scene\.js|art\.js):(\d+):\d+/); if (m) { at = [m[1], +m[2]]; break } }
  const p = {}; for (const k in pal) p[k] = Array.from(pal[k]);
  out.push({ file: at ? at[0] : '?', line: at ? at[1] : 0, rows: rows.slice(), pal: p });
};
for (const f of ['scene.js', 'art.js']) {
  let src = fs.readFileSync(path.join(root, 'web/js', f), 'utf8');
  if (f === 'scene.js') src = src.replace('function SP(rows, pal) {', 'function SP(rows, pal) { globalThis.__spRec(rows, pal);');
  if (f === 'scene.js') src = src + '\n;KM_SCENE.define = () => {};';
  try { new vm.Script(src, { filename: f }).runInThisContext() } catch (e) { process.stderr.write(f + ' stopped: ' + e.message + '\n') }
}
process.stdout.write(JSON.stringify(out));
