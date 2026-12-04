// Prints every region/theme/game palette as JSON (used by check_themes.py and the docs).
const fs = require('fs'), path = require('path'), web = path.join(__dirname, '..', 'web');
const app = fs.readFileSync(path.join(web, 'js/app.js'), 'utf8');
const a = app.indexOf('const TH = {'), b = app.indexOf('TH.usc = TH.usa;') + 'TH.usc = TH.usa;'.length;
const TH = new Function(app.slice(a, b) + '; return TH;')();
global.window = {}; global.matchMedia = () => ({ matches: false }); global.addEventListener = () => {}; global.document = { addEventListener() {} }; global.navigator = { platform: '' };
eval(fs.readFileSync(path.join(web, 'js/themes.js'), 'utf8')); eval(fs.readFileSync(path.join(web, 'js/scene.js'), 'utf8')); eval(fs.readFileSync(path.join(web, 'js/art.js'), 'utf8'));
const K = window.KM_THEMES, ART = window.KM_ART, out = [];
/* the subway map's own colours, from its data: the fixed colour of each kind of surrounding feature (a theme's kc
   replaces them) and the MTA line colours (drawn over the water on the bridges) */
global.KM_DATA = window.KM_DATA = {}; eval(fs.readFileSync(path.join(web, 'maps/nysub.js'), 'utf8'));
const SUB = window.KM_DATA.nysub, subKinds = {};
for (const f of SUB.feats) if (!f.req && f.kind && f.col && !subKinds[f.kind]) subKinds[f.kind] = f.col;
/* which kinds of surrounding feature each NYC map has (a theme's kc colours them; app.js fcol: nta counts as boro, a
   feature with no kind or rural as outside) */
const KIND_AS = (() => { const m = app.match(/const KIND_AS = (\{[^}]*\});/); if (!m) throw new Error('KIND_AS not found in app.js'); return new Function('return ' + m[1])() })(), mapKinds = {};   /* app.js's own mapping, read from it (one place) */
for (const g of ['nyc', 'nyhd', 'nysub']) { if (g !== 'nysub') eval(fs.readFileSync(path.join(web, 'maps/' + g + '.js'), 'utf8')); mapKinds[g] = [...new Set(window.KM_DATA[g].feats.filter(f => !f.req && f.kind !== 'station').map(f => f.kind ? (KIND_AS[f.kind] || f.kind) : 'outside'))] }
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), subLines = Object.values(SUB.subway.gcol).map(hex);
for (const g in K.GROUPS) for (const t of K.GROUPS[g].themes) for (const k of K.GROUPS[g].games) {
  const th = K.resolve(k, TH[k], { [g]: t.id });
  /* the colours the theme's scene puts on the map (art.js cols()): coast / water / fx / spark */
  /* a theme scene must declare what it draws: a scene without cols(), or with an empty one, is listed in `undeclared` */
  const sc = {}, undeclared = [];
  for (const a of new Set([th.arts && th.arts[k], th.arts && k === 'world' && th.arts.home].filter(Boolean))) {
    const c = ART[a] && ART[a].cols ? ART[a].cols(th) : null;
    if (!c || !Object.values(c).some(v => v && v.length)) { undeclared.push(a); continue }
    for (const x in c) sc[x] = (sc[x] || []).concat(c[x]);
  }
  out.push({ group: g, theme: t.id, name: t.name, game: k, scene: sc, undeclared, ...(k === 'nysub' ? { subKinds, subLines } : {}), ...(mapKinds[k] ? { kinds: mapKinds[k] } : {}), th: Object.fromEntries(Object.entries(th).filter(([x]) => x[0] !== '_')) });
}
console.log(JSON.stringify(out));
