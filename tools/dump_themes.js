// Prints every region/theme/game palette as JSON (used by check_themes.py and the docs).
const fs = require('fs'), path = require('path'), web = path.join(__dirname, '..', 'web');
const app = fs.readFileSync(path.join(web, 'js/app.js'), 'utf8');
const a = app.indexOf('const TH = {'), b = app.indexOf('TH.usc = TH.usa;') + 'TH.usc = TH.usa;'.length;
const TH = new Function(app.slice(a, b) + '; return TH;')();
global.window = {}; global.matchMedia = () => ({ matches: false }); global.addEventListener = () => {}; global.document = { addEventListener() {} }; eval(fs.readFileSync(path.join(web, 'js/themes.js'), 'utf8'));
const K = window.KM_THEMES, out = [];
for (const g in K.GROUPS) for (const t of K.GROUPS[g].themes) for (const k of K.GROUPS[g].games) {
  const th = K.resolve(k, TH[k], { [g]: t.id });
  out.push({ group: g, theme: t.id, name: t.name, game: k, th: Object.fromEntries(Object.entries(th).filter(([x]) => x[0] !== '_')) });
}
console.log(JSON.stringify(out));
