/* Krisha Mapper - colour themes, one set per geographic region (docs/themes.md explains every choice).
   A region's games share its themes: US states + capitals, the three NYC maps, Philippine islands + provinces.
   Theme 1 of every region is the original look and changes nothing: the engine's own palette is used as is.
   Any other theme is a partial palette laid over the game's own (`all`, then `per[game]`), plus the
   pixel-art scene to draw on water and space (`art[game]`, keys in web/js/art.js; the home globe uses 'home').

   Palette fields (see TH in app.js): oc = 3 water shades (light, mid, dark), land = unnamed place,
   ctx = surrounding land, rev = shown with "Show me", sel / sel2 = selected place (blink fill / outline),
   bord = border darkening, sol = 6 named-place colours, lab = label outline, css = UI [bg, deep, line, accent, button],
   hw = white text on buttons, sp = 2 space colours (globes), rim = 2 atmosphere colours (globes),
   flat = plain land colours on the globes instead of the realistic landscape. */
'use strict';
(() => {
const GROUPS = {
  world: { name: 'The World', games: ['world'], themes: [
    { id: 'classic', name: 'Blue Marble', note: 'Earth from space, as in the 1972 Apollo photo' },
    { id: 'aurora', name: 'Aurora', note: 'Northern and southern lights over a moonlit night-side Earth',
      all: { flat: true, land: [108, 120, 128], rev: [176, 166, 206], oc: [[22, 58, 92], [14, 42, 72], [8, 26, 50]], sp: [[2, 9, 12], [5, 20, 24]], rim: [[120, 236, 190], [44, 150, 130]], sel2: [0, 231, 127],
        sol: [[255, 214, 64], [255, 107, 174], [120, 206, 255], [190, 146, 250], [255, 146, 59], [238, 72, 84]], lab: '#06141a',
        css: ['#030b0c', '#0a1d20', '#21504c', '#5cffb0', '#ff7aa8'], hw: false },
      art: { home: 'aurora', world: 'aurora' } },
    { id: 'desk', name: 'Desk Globe', note: 'A classroom globe in a wood-panelled study',
      all: { flat: true, oc: [[152, 198, 226], [140, 188, 218], [128, 178, 210]], land: [240, 230, 200], rev: [150, 150, 170], sel: [40, 30, 60], sel2: [202, 7, 101], bord: .55,
        sp: [[40, 27, 20], [54, 37, 27]], rim: [[214, 172, 84], [150, 108, 44]],
        sol: [[224, 89, 79], [61, 147, 78], [226, 170, 40], [118, 104, 196], [207, 100, 167], [55, 153, 180]], lab: '#2a1d12',
        css: ['#140d08', '#2a1c12', '#5c4128', '#e8c070', '#c0503a'], hw: true },
      art: { home: 'desk', world: 'desk' } }
  ] },
  usa: { name: 'United States', games: ['usa', 'usc'], themes: [
    { id: 'classic', name: 'Road Atlas', note: 'A vintage road atlas: engraved coasts, compass rose' },
    { id: 'july', name: 'Fourth of July', note: 'Independence Day night: fireworks over the coasts',
      all: { flat: true, oc: [[24, 32, 70], [17, 24, 54], [11, 16, 40]], land: [204, 208, 222], ctx: [72, 80, 108], rev: [140, 132, 168], sel: [255, 255, 255], sel2: [20, 20, 40], bord: .55,
        sp: [[4, 6, 16], [9, 13, 32]], rim: [[110, 130, 220], [50, 64, 150]],
        sol: [[223, 48, 61], [22, 119, 246], [232, 172, 24], [208, 91, 170], [26, 150, 120], [112, 54, 190]], lab: '#0c1024',
        css: ['#070a18', '#11183a', '#2e3c78', '#ffd54a', '#ff5a5a'], hw: false },
      art: { usa: 'july', usc: 'july' } },
    { id: 'park', name: 'Park Poster', note: 'Bold flat colours of 1930s national-park travel posters',
      all: { flat: true, oc: [[42, 104, 114], [36, 92, 102], [30, 80, 90]], land: [238, 218, 170], ctx: [150, 140, 112], rev: [150, 150, 170], sel: [255, 255, 255], sel2: [30, 20, 10], bord: .55,
        sp: [[30, 38, 44], [40, 52, 56]], rim: [[240, 170, 90], [190, 100, 60]],
        sol: [[194, 68, 32], [58, 109, 72], [253, 145, 21], [80, 96, 160], [150, 70, 120], [124, 150, 70]], lab: '#1e1a12',
        css: ['#0f1d1c', '#1b3130', '#3e6360', '#eab040', '#b8482a'], hw: true },
      art: { usa: 'park', usc: 'park' } }
  ] },
  ny: { name: 'New York State', games: ['ny'], themes: [
    { id: 'classic', name: 'Hudson Valley Autumn', note: 'Fall leaves, geese heading south, Niagara Falls' },
    { id: 'snow', name: 'Lake-Effect Snow', note: 'Snow off the Great Lakes, ice along the shores',
      all: { oc: [[96, 130, 160], [84, 118, 150], [72, 106, 140]], land: [228, 234, 240], ctx: [140, 148, 160], rev: [150, 150, 190], sel: [20, 36, 80], sel2: [255, 134, 34], bord: .6,
        sol: [[189, 21, 66], [15, 86, 182], [19, 123, 105], [127, 87, 132], [155, 116, 25], [95, 62, 33]], lab: '#101826',
        css: ['#0b1320', '#16243a', '#355180', '#a8d8ff', '#ff8a3d'], hw: false },
      art: { ny: 'nysnow' } },
    { id: 'summer', name: 'Finger Lakes Summer', note: 'A sunny lake day: sailboats and sparkling water',
      all: { oc: [[72, 152, 212], [58, 136, 198], [46, 120, 184]], land: [212, 228, 170], ctx: [148, 172, 118], rev: [160, 160, 190], sel: [255, 255, 255], sel2: [252, 50, 149], bord: .55,
        sol: [[208, 43, 45], [255, 180, 2], [66, 78, 180], [177, 81, 220], [230, 127, 56], [24, 132, 128]], lab: '#14301e',
        css: ['#0a1d13', '#153222', '#2f5e3e', '#ffd23f', '#3cc4ff'], hw: false },
      art: { ny: 'nysummer' } }
  ] },
  nyc: { name: 'New York City', games: ['nyc', 'nysub', 'nyhd'], themes: [
    { id: 'classic', name: 'Classic', note: 'Each map’s own look: harbor lights, subway map, old engraving' },
    { id: 'day', name: 'Harbor Day', note: 'A clear day on the harbor: ferry, gulls, sunlit towers',
      all: { oc: [[96, 160, 210], [82, 146, 198], [70, 132, 186]], land: [222, 218, 206], ctx: [160, 176, 148], rev: [150, 150, 180], sel: [30, 30, 50], sel2: [255, 43, 169], bord: .55,
        sol: [[213, 41, 63], [29, 110, 238], [229, 162, 0], [32, 146, 89], [136, 64, 166], [208, 113, 40]], lab: '#1a2430',
        css: ['#0d1824', '#1a2c40', '#3a5a7a', '#ffb030', '#ff6040'], hw: false },
      per: { nysub: { oc: [[150, 206, 240], [138, 198, 236], [126, 190, 232]], land: [252, 251, 246], ctx: [236, 240, 230], sel2: [255, 40, 140], bord: .8, lab: '#151517' },
        nyhd: { land: [200, 128, 92], ctx: [226, 214, 186], sel: [255, 255, 255], sel2: [14, 23, 53], sol: [[255, 186, 215], [62, 99, 41], [236, 219, 97], [104, 70, 150], [84, 193, 169], [186, 50, 110]], lab: '#1c120c' } },
      art: { nyc: 'nycday', nysub: 'subday', nyhd: 'hdday' } },
    { id: 'henge', name: 'Manhattanhenge', note: 'The sunset that lines up with the street grid',
      all: { oc: [[186, 104, 100], [160, 84, 94], [128, 64, 84]], land: [240, 212, 166], ctx: [84, 62, 74], rev: [150, 140, 170], sel: [255, 255, 255], sel2: [7, 8, 39], bord: .55,
        sol: [[50, 91, 183], [153, 32, 81], [15, 128, 123], [91, 32, 130], [194, 0, 19], [51, 108, 45]], lab: '#2a1020',
        css: ['#190b13', '#2e1622', '#6a3442', '#ffb347', '#ff6a4a'], hw: false },
      per: { nysub: { oc: [[236, 182, 160], [228, 170, 152], [220, 160, 146]], land: [252, 238, 212], ctx: [246, 230, 204], sel2: [255, 40, 140], bord: .8, lab: '#151517' },
        nyhd: { land: [214, 120, 76], ctx: [236, 206, 170], sol: [[237, 218, 249], [38, 87, 13], [254, 226, 110], [102, 71, 157], [119, 209, 189], [135, 22, 65]], lab: '#1e0e10' } },
      art: { nyc: 'nychenge', nysub: 'subhenge', nyhd: 'hdhenge' } },
    { id: 'snow', name: 'First Snow', note: 'A snowy winter night, warm windows, quiet water',
      all: { oc: [[28, 40, 70], [20, 30, 56], [13, 20, 42]], land: [210, 218, 232], ctx: [96, 106, 126], rev: [150, 150, 180], sel: [20, 30, 64], sel2: [255, 163, 108], bord: .6,
        sol: [[178, 23, 25], [17, 106, 231], [156, 128, 0], [26, 124, 86], [116, 35, 144], [217, 85, 142]], lab: '#0a1022',
        css: ['#060b18', '#101a30', '#2c3e66', '#bfe3ff', '#ff8f5a'], hw: false },
      per: { nysub: { oc: [[44, 62, 100], [36, 52, 88], [28, 42, 76]], land: [246, 248, 252], ctx: [226, 230, 238], sel: [255, 255, 255], sel2: [255, 40, 140], bord: .8, lab: '#151517' },
        nyhd: { land: [184, 104, 80], ctx: [214, 218, 226], sel: [255, 255, 255], sel2: [9, 23, 58], sol: [[255, 177, 199], [35, 82, 4], [250, 212, 80], [112, 81, 163], [62, 203, 182], [153, 24, 94]], lab: '#160e10' } },
      art: { nyc: 'nycsnow', nysub: 'subsnow', nyhd: 'hdsnow' } }
  ] },
  phi: { name: 'Philippines', games: ['phi', 'php'], themes: [
    { id: 'classic', name: 'Classic', note: 'Turquoise sea and bangka (islands); the flag’s sun at sunset (provinces)' },
    { id: 'parol', name: 'Parol Season', note: 'Christmas-season star lanterns glowing over a night sea',
      all: { oc: [[24, 28, 72], [17, 20, 56], [11, 13, 42]], land: [234, 216, 172], ctx: [98, 90, 112], rev: [150, 140, 170], sel: [255, 255, 255], sel2: [13, 121, 106], bord: .55,
        sol: [[214, 40, 62], [30, 119, 219], [252, 158, 0], [34, 153, 91], [178, 73, 184], [234, 110, 30]], lab: '#0c0e26',
        css: ['#070818', '#121436', '#30346e', '#ffd23f', '#ff5a6e'], hw: false },
      art: { phi: 'parol', php: 'parol' } },
    { id: 'habagat', name: 'Habagat', note: 'The southwest monsoon: warm rain on a grey-green sea',
      all: { oc: [[74, 114, 118], [64, 102, 108], [54, 90, 98]], land: [218, 220, 196], ctx: [140, 146, 130], rev: [150, 150, 180], sel: [255, 255, 255], sel2: [20, 20, 30], bord: .55,
        sol: [[196, 58, 48], [42, 88, 169], [231, 133, 0], [36, 132, 84], [105, 48, 91], [207, 86, 143]], lab: '#162426',
        css: ['#0b1416', '#16262a', '#38545a', '#8fe3d0', '#ffb03a'], hw: false },
      art: { phi: 'habagat', php: 'habagat' } },
    { id: 'alitaptap', name: 'Alitaptap', note: 'Fireflies blinking together in the coastal mangroves',
      all: { oc: [[14, 46, 52], [10, 34, 40], [6, 24, 28]], land: [206, 214, 182], ctx: [70, 84, 72], rev: [150, 150, 180], sel: [255, 255, 255], sel2: [255, 92, 183], bord: .55,
        sol: [[226, 84, 60], [47, 122, 240], [212, 156, 20], [131, 75, 180], [180, 65, 117], [0, 146, 140]], lab: '#06181a',
        css: ['#041012', '#0b2226', '#235050', '#d8ff6a', '#ff8a5a'], hw: false },
      art: { phi: 'alitaptap', php: 'alitaptap' } }
  ] },
  mnl: { name: 'Metro Manila', games: ['mnl'], themes: [
    { id: 'classic', name: 'Manila Bay Sunset', note: 'The bay’s famous sunset, ships at anchor, banderitas' },
    { id: 'dawn', name: 'Laguna Dawn', note: 'Morning mist on Laguna de Bay: egrets and bamboo fish pens',
      all: { oc: [[172, 198, 208], [158, 186, 200], [144, 174, 192]], land: [238, 228, 208], ctx: [184, 182, 172], rev: [150, 150, 180], sel: [36, 36, 66], sel2: [243, 70, 163], bord: .55,
        sol: [[185, 43, 62], [20, 89, 219], [217, 144, 5], [47, 130, 92], [139, 65, 150], [184, 97, 45]], lab: '#202838',
        css: ['#10141c', '#1c2432', '#3e4c66', '#ffc8a0', '#ff7a8a'], hw: false },
      art: { mnl: 'mnldawn' } },
    { id: 'night', name: 'Bay Lights', note: 'Manila Bay after dark: the lit bayside and ships’ lights',
      all: { oc: [[16, 24, 52], [11, 17, 40], [7, 11, 30]], land: [188, 182, 208], ctx: [70, 66, 92], rev: [130, 124, 150], sel: [255, 255, 255], sel2: [21, 114, 88], bord: .55,
        sol: [[203, 26, 85], [18, 144, 232], [228, 170, 29], [58, 165, 79], [140, 67, 205], [230, 102, 30]], lab: '#0a0e22',
        css: ['#05081a', '#0e1430', '#283466', '#ffcf5a', '#ff5a8a'], hw: false },
      art: { mnl: 'mnlnight' } }
  ] }
};
const GAME_GROUP = {};
for (const g in GROUPS) for (const k of GROUPS[g].games) GAME_GROUP[k] = g;
const ids = g => GROUPS[g].themes.map(t => t.id);
const cache = new Map();
const T = window.KM_THEMES = {
  GROUPS,
  groupOf: k => GAME_GROUP[k] || null,
  /* saved choices: { group: themeId }, unknown groups/ids dropped (a damaged save never breaks the game) */
  clean(o) {
    const out = {}; if (!o || typeof o !== 'object' || Array.isArray(o)) return out;
    for (const g of Object.keys(o)) if (GROUPS[g] && typeof o[g] === 'string' && o[g] !== 'classic' && ids(g).includes(o[g])) out[g] = o[g];
    return out;
  },
  current(k, chosen) { const g = GAME_GROUP[k]; const id = g && chosen && chosen[g]; return g && id && ids(g).includes(id) ? id : 'classic' },
  find(g, id) { return (GROUPS[g] && GROUPS[g].themes.find(t => t.id === id)) || GROUPS[g].themes[0] },
  /* the palette for game k: its own, or a copy with the theme laid over it (one merge per game + theme, cached) */
  resolve(k, base, chosen) {
    const g = GAME_GROUP[k], id = T.current(k, chosen); if (!g || id === 'classic') return base;
    const key = k + ':' + id; let th = cache.get(key);
    if (!th || th._base !== base) {
      const t = T.find(g, id);
      th = Object.assign({}, base, t.all || {}, (t.per && t.per[k]) || {});
      th.arts = Object.assign({}, t.art || {}); th._base = base; th.tid = id; cache.set(key, th);
    }
    return th;
  },
  next(k, chosen, step) { const g = GAME_GROUP[k]; if (!g) return null; const l = ids(g), i = l.indexOf(T.current(k, chosen)); return l[(i + (step || 1) + l.length) % l.length] }
};
/* ---------- choosing a theme: Settings, the map / game-card button, and the keyboard ----------
   Keyboard: T changes the theme whenever there is nothing to type into (home screen, no place selected,
   Learn, a finished map); Alt+T (Option+T on a Mac) works at any time, even while typing an answer. */
const $ = q => document.querySelector(q), H = () => window.KM_HOST;
const rgb = c => `rgb(${c[0]},${c[1]},${c[2]})`;
const swatch = (k, th) => [th.oc[1], k === 'world' && !th.flat ? [98, 146, 82] : th.land, th.sol[0], th.sol[2]];   /* sea, land, two named colours */
const KEYTIP = matchMedia('(hover:hover) and (pointer:fine)').matches ? 'Shortcut: T (or Alt+T while typing) switches themes.' : 'Tip: the half-moon button on the map switches themes.';
function set(id, quiet) {
  const h = H(), k = h && h.key(), g = k && T.groupOf(k); if (!g) return;
  const sv = h.save; sv.theme = Object.assign({}, sv.theme); if (id === 'classic') delete sv.theme[g]; else sv.theme[g] = id;
  h.persist(); h.retheme(); render();
  if (!quiet) { const l = GROUPS[g].themes, i = l.findIndex(t => t.id === id); h.toast(`Theme: ${l[i].name} (${i + 1} of ${l.length})`) }
}
T.cycle = step => { const h = H(), k = h && h.key(); if (!k || !T.groupOf(k)) return; set(T.next(k, h.save.theme, step)) };
function render() {
  const h = H(), k = h && h.key(), g = k && T.groupOf(k), list = $('#thlist'); if (!list) return;
  $('#thbox').classList.toggle('hide', !g); if (!g) return;
  const cur = T.current(k, h.save.theme);
  $('#thregion').textContent = GROUPS[g].name + (GROUPS[g].games.length > 1 ? ' maps' : '');
  list.innerHTML = GROUPS[g].themes.map(t => { const th = h.thFor(k, t.id), on = t.id === cur;
    return `<button type="button" class="thopt" role="radio" aria-checked="${on}" data-id="${t.id}"><span class="thsw" aria-hidden="true">${swatch(k, th).map(c => `<i style="background:${rgb(c)}"></i>`).join('')}</span><span>${t.name}<small>${t.note}</small></span></button>` }).join('');
  $('#thkey').textContent = KEYTIP;
}
T.render = render;
document.addEventListener('DOMContentLoaded', () => {
  $('#thlist').addEventListener('click', e => { const b = e.target.closest('.thopt'); if (b) set(b.dataset.id) });
  $('#gear').addEventListener('click', render);
  for (const id of ['zthm', 'cthm']) $('#' + id).addEventListener('click', e => { e.stopPropagation(); T.cycle(1) });
});
addEventListener('keydown', e => {
  if (e.code !== 'KeyT' || e.ctrlKey || e.metaKey || e.repeat) return;
  const h = H(); if (!h || !h.key()) return;
  const tgt = e.target, field = tgt && tgt.matches && tgt.matches('input:not([readonly]), textarea, select');
  const dialog = document.querySelector('.over.dim:not(.hide):not(#settings)');
  if (e.altKey ? dialog : (e.shiftKey || field || dialog || h.typing())) return;
  e.preventDefault(); e.stopImmediatePropagation(); T.cycle(1);
}, true);
})();
