/* Krisha Mapper - colour themes, one set per geographic region (docs/themes.md explains every choice).
   A region's games share its themes: US states + capitals, the three NYC maps, Philippine islands + provinces.
   Theme 1 of every region is the original look and changes nothing: the engine's own palette is used as is.
   Any other theme is a partial palette laid over the game's own (`all`, then `per[game]`), plus the
   pixel-art scene to draw on water and space (`art[game]`, keys in web/js/art.js; the home globe uses 'home').

   note: one line about the idea for Settings; notes[game]: the same for one map where the shared line would not be true
   there (no theme needs it now: the NYC themes look the same on all three maps, so one note is true on each).
   Palette fields (see TH in app.js): oc = 3 water shades (light, mid, dark), land = unnamed place,
   ctx = surrounding land, rev = shown with "Show me", sel / sel2 = selected place (blink fill / outline; the fill blinks sel / selb, selb defaults to sel2),
   bord = border darkening, sol = 6 named-place colours, kc = colours by kind of surrounding feature (boro, park, cemetery,
   outside, airport; app.js fcol: a neighbourhood around the historic districts counts as boro, a feature with no kind as
   outside), lab = label outline, css = UI [bg, deep, line, accent, button],
   hw = white text on buttons, sp = 2 space colours (globes), rim = 2 atmosphere colours (globes),
   flat = plain land colours on the globes instead of the realistic landscape. */
'use strict';
(() => {
const GROUPS = {
  world: { name: 'The World', games: ['world', 'flg'], themes: [
    { id: 'classic', name: 'Blue Marble', note: 'Earth from space, as in the 1972 Apollo photo' },
    { id: 'aurora', name: 'Aurora', note: 'The northern and southern lights ringing the poles of a night-side Earth',
      all: { flat: true, land: [108, 120, 128], ctx: [74, 71, 75], rev: [201, 185, 143], oc: [[22, 58, 92], [14, 42, 72], [8, 26, 50]], sp: [[2, 9, 12], [5, 20, 24]], rim: [[168, 140, 255], [90, 70, 180]], sel: [255, 255, 255], sel2: [244, 245, 255], selb: [119, 105, 119],
        sol: [[255, 214, 64], [255, 110, 184], [101, 202, 254], [209, 144, 252], [255, 146, 59], [240, 70, 83]], lab: '#06141a',   /* tuned so they stay apart under the aurora's glow too */
        css: ['#030b0c', '#0a1d20', '#21504c', '#5cffb0', '#ff7aa8'], hw: false },
      art: { home: 'aurora', world: 'aurora', flg: 'aurora' } },
    { id: 'desk', name: 'Desk Globe', note: 'A classroom globe in a wood-panelled study',
      all: { flat: true, oc: [[152, 198, 226], [140, 188, 218], [128, 178, 210]], land: [240, 230, 200], ctx: [184, 174, 148], rev: [150, 150, 170], sel: [38, 28, 59], sel2: [124, 5, 95], selb: [148, 0, 39], bord: .55,
        sp: [[40, 27, 20], [54, 37, 27]], rim: [[214, 172, 84], [150, 108, 44]],
        sol: [[226, 92, 76], [61, 147, 78], [226, 170, 40], [118, 104, 196], [225, 111, 172], [46, 141, 162]], lab: '#2a1d12',
        css: ['#140d08', '#2a1c12', '#5c4128', '#e8c070', '#c0503a'], hw: true },
      art: { home: 'desk', world: 'desk', flg: 'desk' } }
  ] },
  usa: { name: 'United States', games: ['usa', 'usc'], themes: [
    { id: 'classic', name: 'Road Atlas', note: 'A vintage road atlas: engraved coasts, compass rose' },
    { id: 'july', name: 'Fourth of July', note: 'Independence Day night: fireworks over the coasts',
      all: { flat: true, oc: [[24, 32, 70], [17, 24, 54], [11, 16, 40]], land: [204, 208, 222], ctx: [72, 80, 108], rev: [140, 132, 168], sel: [252, 253, 252], sel2: [237, 240, 7], selb: [17, 103, 125], bord: .55,
        sp: [[4, 6, 16], [9, 13, 32]], rim: [[110, 130, 220], [50, 64, 150]],
        sol: [[223, 48, 61], [67, 149, 255], [224, 153, 36], [208, 91, 170], [26, 150, 120], [124, 43, 190]], lab: '#0c1024',
        css: ['#070a18', '#11183a', '#2e3c78', '#ffd54a', '#ff5a5a'], hw: false },
      art: { usa: 'july', usc: 'july' } },
    { id: 'park', name: 'Park Poster', note: 'Bold flat colours of the late-1930s national-park travel posters',
      all: { flat: true, oc: [[42, 104, 114], [36, 92, 102], [30, 80, 90]], land: [238, 218, 170], ctx: [150, 140, 112], rev: [150, 150, 170], sel: [231, 227, 224], sel2: [29, 18, 7], selb: [91, 58, 9], bord: .55,
        sp: [[30, 38, 44], [40, 52, 56]], rim: [[240, 170, 90], [190, 100, 60]],
        sol: [[194, 68, 32], [82, 107, 73], [253, 145, 21], [93, 98, 165], [180, 76, 151], [118, 149, 55]], lab: '#1e1a12',
        css: ['#0f1d1c', '#1b3130', '#3e6360', '#eab040', '#b8482a'], hw: true },
      art: { usa: 'park', usc: 'park' } }
  ] },
  ny: { name: 'New York State', games: ['ny'], themes: [
    { id: 'classic', name: 'Autumn in New York', note: 'Fall leaves on the lakes, geese heading south, Niagara Falls' },
    { id: 'snow', name: 'Lake-Effect Snow', note: 'Snow bands streaming off Lakes Erie and Ontario, ice on their shores',
      all: { selb: [185, 78, 0], oc: [[96, 130, 160], [84, 118, 150], [72, 106, 140]], land: [228, 234, 240], ctx: [168, 176, 190], rev: [150, 150, 190], sel: [33, 30, 50], sel2: [255, 140, 40], bord: .6,
        sol: [[190, 16, 66], [25, 53, 190], [13, 161, 127], [132, 78, 101], [138, 118, 35], [78, 53, 23]], lab: '#101826',
        css: ['#0b1320', '#16243a', '#355180', '#a8d8ff', '#ff8a3d'], hw: false },
      art: { ny: 'nysnow' } },
    { id: 'summer', name: 'Great Lakes Summer', note: 'A sunny day on Lakes Ontario and Erie: sailboats, sparkling water',
      all: { selb: [255, 42, 143], oc: [[72, 152, 212], [58, 136, 198], [46, 120, 184]], land: [212, 228, 170], ctx: [148, 172, 118], rev: [160, 160, 190], sel: [253, 255, 252], sel2: [224, 3, 255], bord: .55,
        sol: [[218, 11, 24], [255, 180, 2], [114, 56, 82], [248, 186, 210], [233, 123, 42], [28, 90, 43]], lab: '#14301e',
        css: ['#0a1d13', '#153222', '#2f5e3e', '#ffd23f', '#3cc4ff'], hw: false },
      art: { ny: 'nysummer' } }
  ] },
  nyc: { name: 'New York City', games: ['nyc', 'nysub', 'nyhd'], themes: [
    { id: 'classic', name: 'Classic', note: 'The harbor at night: shore lights, the lit skyline, the Staten Island Ferry' },
    /* Each theme looks the same on the three maps: the same water (oc) and water texture, the same land outside the
       city and the same parks, cemeteries and airports (kc, by kind of feature), the same sky, sun and props. Only what
       a map's own readability needs differs: the subway's boroughs are a lighter tone of the same colour (the MTA lines
       and black-and-white stations need light land), and the historic districts take their own fill on the city
       around them (the city there is the boroughs' colour) */
    { id: 'day', name: 'Harbor Day', note: 'A clear day on the harbor: gulls, sunlit towers, the Staten Island Ferry when you zoom in',
      all: { selb: [255, 136, 139], oc: [[96, 160, 210], [82, 146, 198], [70, 132, 186]], land: [238, 226, 196], ctx: [176, 178, 168], rev: [150, 150, 180], sel: [28, 27, 46], sel2: [6, 10, 14], bord: .55,
        kc: { boro: [238, 226, 196], park: [128, 198, 104], cemetery: [176, 212, 150], outside: [176, 178, 168], airport: [200, 204, 196] },
        sol: [[213, 16, 33], [10, 63, 183], [204, 152, 0], [28, 126, 54], [112, 0, 163], [190, 125, 65]], lab: '#1a2430',
        css: ['#0d1824', '#1a2c40', '#3a5a7a', '#ffb030', '#ff6040'], hw: false },
      per: { nysub: { land: [250, 244, 226], sel2: [255, 40, 140], bord: .8, lab: '#151517',
          kc: { boro: [250, 244, 226], park: [128, 198, 104], cemetery: [176, 212, 150], outside: [176, 178, 168], airport: [216, 220, 210] } },
        nyhd: { land: [96, 60, 52] } },
      art: { nyc: 'nycday', nysub: 'subday', nyhd: 'hdday' } },
    { id: 'henge', name: 'Manhattanhenge', note: 'The sunset that lines up with the street grid: the sun going down over New Jersey, its light down the cross streets',
      all: { oc: [[186, 104, 100], [160, 84, 94], [128, 64, 84]], land: [246, 190, 150], ctx: [196, 172, 166], rev: [150, 140, 170], sel: [255, 255, 255], sel2: [7, 8, 39], selb: [71, 71, 83], bord: .55,
        kc: { boro: [246, 190, 150], park: [166, 160, 118], cemetery: [186, 166, 118], outside: [196, 172, 166], airport: [204, 172, 156] },
        sol: [[39, 94, 211], [212, 8, 156], [17, 130, 125], [118, 0, 180], [194, 0, 19], [51, 108, 45]], lab: '#2a1020',
        css: ['#190b13', '#2e1622', '#6a3442', '#ffb347', '#ff6a4a'], hw: false },
      per: { nysub: { land: [255, 228, 200], sel2: [255, 40, 140], bord: .8, lab: '#151517',
          kc: { boro: [255, 228, 200], park: [166, 160, 118], cemetery: [186, 166, 118], outside: [196, 172, 166], airport: [232, 198, 172] } },
        nyhd: { land: [196, 180, 238] } },
      art: { nyc: 'nychenge', nysub: 'subhenge', nyhd: 'hdhenge' } },
    { id: 'snow', name: 'First Snow', note: 'A snowy winter night: warm windows, lights along the shore, a little ice on the rivers',
      all: { oc: [[54, 72, 110], [46, 62, 98], [38, 52, 86]], land: [230, 236, 245], ctx: [114, 118, 138], rev: [150, 150, 180], sel: [236, 230, 135], sel2: [255, 171, 129], selb: [5, 120, 187], bord: .6,
        kc: { boro: [230, 236, 245], park: [164, 186, 216], cemetery: [182, 198, 224], outside: [114, 118, 138], airport: [166, 178, 202] },
        sol: [[163, 18, 58], [26, 101, 80], [54, 13, 183], [161, 137, 21], [125, 64, 164], [94, 160, 159]], lab: '#0a1022',
        css: ['#060b18', '#101a30', '#2c3e66', '#bfe3ff', '#ff8f5a'], hw: false },
      per: { nysub: { land: [246, 248, 252], sel: [255, 255, 255], sel2: [255, 40, 140], bord: .8, lab: '#151517',
          kc: { boro: [246, 248, 252], park: [164, 186, 216], cemetery: [182, 198, 224], outside: [114, 118, 138], airport: [190, 200, 220] } },
        nyhd: { land: [216, 122, 118], sel2: [18, 24, 0] } },   /* a warm rose-brick (warm windows against the snow) and a dark outline: the districts stand off the white city, the icy parks and cemeteries for every player */
      art: { nyc: 'nycsnow', nysub: 'subsnow', nyhd: 'hdsnow' } }
  ] },
  phi: { name: 'Philippines', games: ['phi', 'php'], themes: [
    { id: 'classic', name: 'Classic', note: 'Coral Triangle shallows and bangka (islands); a low sun over the sunset sea (provinces)' },
    { id: 'parol', name: 'Parol Season', note: 'Hanging parol star lanterns of the Christmas season over a night sea',
      all: { selb: [42, 176, 196], oc: [[34, 24, 78], [25, 17, 62], [17, 11, 48]], land: [234, 216, 172], ctx: [98, 90, 112], rev: [144, 120, 152], sel: [255, 255, 255], sel2: [179, 191, 205], bord: .55,
        sol: [[214, 40, 62], [30, 119, 219], [252, 158, 0], [31, 153, 91], [178, 73, 184], [234, 110, 30]], lab: '#0c0e26',
        css: ['#070818', '#121436', '#30346e', '#ffd23f', '#ff5a6e'], hw: false },
      art: { phi: 'parol', php: 'parol' } },
    { id: 'habagat', name: 'Habagat', note: 'The southwest monsoon: steady rain blowing in from the west over a grey-green sea',
      all: { selb: [86, 74, 73], oc: [[58, 96, 104], [50, 86, 94], [42, 76, 86]], land: [210, 216, 198], ctx: [140, 146, 130], rev: [150, 150, 180], sel: [255, 255, 255], sel2: [3, 0, 18], bord: .55,
        sol: [[196, 58, 48], [15, 78, 210], [231, 133, 0], [38, 143, 87], [111, 24, 120], [209, 83, 147]], lab: '#162426',
        css: ['#0b1416', '#16262a', '#38545a', '#8fe3d0', '#ffb03a'], hw: false },
      art: { phi: 'habagat', php: 'habagat' } }
  ] },
  mnl: { name: 'Metro Manila', games: ['mnl'], themes: [
    { id: 'classic', name: 'Manila Bay Sunset', note: 'The bay’s famous sunset, ships at anchor, banderitas' },
    { id: 'dawn', name: 'Laguna Dawn', note: 'Morning mist on Laguna de Bay: egrets and bamboo fish pens',
      all: { selb: [215, 98, 255], oc: [[158, 186, 202], [143, 176, 196], [130, 164, 188]], land: [238, 228, 208], ctx: [184, 182, 172], rev: [150, 150, 180], sel: [26, 31, 59], sel2: [255, 84, 155], bord: .55,
        sol: [[178, 40, 55], [20, 89, 219], [225, 154, 3], [47, 130, 92], [130, 62, 147], [173, 96, 47]], lab: '#202838',
        css: ['#10141c', '#1c2432', '#3e4c66', '#ffc8a0', '#ff7a8a'], hw: false },
      art: { mnl: 'mnldawn' } },
    { id: 'night', name: 'Bay Lights', note: 'Manila Bay after dark: the crowded anchorage, every ship’s lights on',
      all: { oc: [[16, 24, 52], [11, 17, 40], [7, 11, 30]], land: [188, 182, 208], ctx: [70, 66, 92], rev: [130, 124, 150], sel: [251, 252, 253], sel2: [237, 255, 74], selb: [23, 89, 160], bord: .55,
        sol: [[202, 32, 83], [15, 153, 250], [237, 158, 6], [58, 165, 79], [148, 62, 203], [230, 102, 30]], lab: '#0a0e22',
        css: ['#05081a', '#0e1430', '#283466', '#ffcf5a', '#ff5a8a'], hw: false },
      art: { mnl: 'mnlnight' } }
  ] },
  bag: { name: 'Baguio', games: ['bag'], themes: [
    { id: 'classic', name: 'City of Pines', note: 'Pine hills, morning mist and La Trinidad’s strawberry rows' },
    { id: 'bloom', name: 'Panagbenga', note: 'Baguio’s flower festival (February into early March): the wild sunflower, its symbol; La Trinidad’s flower farms; a float of flowers',
      all: { oc: [[120, 170, 210], [104, 158, 200], [90, 146, 190]], land: [252, 236, 230], ctx: [62, 110, 76], rev: [160, 150, 180], sel: [41, 74, 79], sel2: [22, 20, 40], selb: [226, 240, 96], bord: .55,
        sol: [[214, 52, 96], [150, 50, 130], [52, 98, 214], [22, 150, 150], [40, 170, 240], [236, 112, 32]], lab: '#1c2410',
        css: ['#10150a', '#1d2812', '#45602a', '#ffd23f', '#e0466c'], hw: false },
      art: { bag: 'bagbloom' } },
    { id: 'fog', name: 'Fog Season', note: 'The rainy months (June to October): fog lying on the pine hills, a fine drizzle',
      all: { oc: [[150, 170, 190], [138, 160, 182], [126, 150, 174]], land: [224, 228, 234], ctx: [62, 88, 92], rev: [160, 160, 186], sel: [16, 17, 15], sel2: [236, 123, 89], selb: [93, 22, 106], bord: .55,
        sol: [[178, 49, 70], [239, 180, 36], [32, 139, 128], [72, 94, 195], [177, 96, 165], [150, 99, 14]], lab: '#141c20',
        css: ['#0b1012', '#162024', '#34484e', '#cfe3e8', '#ff9a52'], hw: false },
      art: { bag: 'bagfog' } },
    { id: 'lights', name: 'Hillside Lights', note: 'Nightfall: the city aglow, house lights across the hills, thickest in La Trinidad',
      all: { oc: [[20, 40, 44], [16, 34, 38], [12, 28, 32]], land: [212, 122, 52], ctx: [16, 32, 34], rev: [120, 120, 104], sel: [254, 253, 253], sel2: [222, 2, 156], selb: [51, 58, 86], bord: .55,
        sol: [[250, 238, 119], [255, 170, 196], [111, 206, 254], [120, 232, 160], [255, 195, 0], [40, 110, 220]], lab: '#08181a',
        css: ['#061210', '#0c211e', '#25504a', '#ffc46a', '#ff9a5a'], hw: false },
      art: { bag: 'baglights' } }
  ] }
};
/* null-prototype maps: a saved key such as "toString" or "constructor" must never look like a region */
const GAME_GROUP = Object.create(null);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
for (const g in GROUPS) for (const k of GROUPS[g].games) GAME_GROUP[k] = g;
const ids = g => own(GROUPS, g) ? GROUPS[g].themes.map(t => t.id) : [];
const cache = new Map();
const T = window.KM_THEMES = {
  GROUPS,
  groupOf: k => (typeof k === 'string' && own(GAME_GROUP, k) && GAME_GROUP[k]) || null,
  /* saved choices: { group: themeId }, unknown groups/ids dropped (a damaged save never breaks the game) */
  clean(o) {
    const out = {}; if (!o || typeof o !== 'object' || Array.isArray(o)) return out;
    for (const g of Object.keys(o)) if (own(GROUPS, g) && typeof o[g] === 'string' && o[g] !== 'classic' && ids(g).includes(o[g])) out[g] = o[g];
    return out;
  },
  current(k, chosen) { const g = T.groupOf(k); const id = g && chosen && own(chosen, g) && chosen[g]; return g && id && ids(g).includes(id) ? id : 'classic' },
  find(g, id) { return own(GROUPS, g) ? GROUPS[g].themes.find(t => t.id === id) || GROUPS[g].themes[0] : null },
  /* the palette for game k: its own, or a copy with the theme laid over it (one merge per game + theme, cached) */
  resolve(k, base, chosen) {
    const g = T.groupOf(k), id = T.current(k, chosen); if (!g || id === 'classic') return base;
    const key = k + ':' + id; let th = cache.get(key);
    if (!th || th._base !== base) {
      const t = T.find(g, id);
      th = Object.assign({}, base, t.all || {}, (t.per && t.per[k]) || {});
      th.arts = Object.assign({}, t.art || {}); th._base = base; th.tid = id; cache.set(key, th);
    }
    return th;
  },
  next(k, chosen, step) { const g = T.groupOf(k); if (!g) return null; const l = ids(g), i = l.indexOf(T.current(k, chosen)); return l[(i + (step || 1) + l.length) % l.length] }
};
/* ---------- choosing a theme: Settings, the palette button in the header, and the keyboard ----------
   Keyboard: T changes the theme only where no answer can be typed (the home screen, Learn, a finished map);
   Alt+T (Option+T on a Mac) works at any time, even while typing an answer. Text boxes never react. */
const $ = q => document.querySelector(q), H = () => window.KM_HOST;
const rgb = c => `rgb(${c[0]},${c[1]},${c[2]})`;
/* the Settings swatch: four colours the map really shows. Usually sea, land and two named colours; Baguio has no water,
   so its first square is the surrounding towns; the subway map's places are its stations (black and white), so it shows
   water, boroughs, parks and the land outside the city (the theme's kc over the map's own colours) */
const kindCol = (k, th, kind) => { if (th.kc && own(th.kc, kind)) return th.kc[kind]; const D = window.KM_DATA && window.KM_DATA[k], f = D && D.feats.find(x => x.kind === kind && x.col); return f ? f.col : th.ctx };
const swatch = (k, th) => k === 'nysub' ? [th.oc[1], kindCol(k, th, 'boro'), kindCol(k, th, 'park'), kindCol(k, th, 'outside')]
  : [k === 'bag' ? th.ctx : th.oc[1], k === 'world' && !th.flat ? (H().land || [98, 146, 82]) : th.land, th.sol[0], th.sol[2]];
const MAC = /Mac|iPhone|iPad/.test((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '');
const ALT = MAC ? 'Option+T' : 'Alt+T';
const KEYTIP = matchMedia('(hover:hover) and (pointer:fine)').matches
  ? `Shortcut: T when not typing (home screen, Learn, a finished map); ${ALT} at any time.`
  : 'Tip: the palette button at the top switches themes too.';
function set(id, quiet) {
  const h = H(), k = h && h.key(), g = k && T.groupOf(k); if (!g) return;
  const sv = h.save; sv.theme = Object.assign({}, sv.theme); if (id === 'classic') delete sv.theme[g]; else sv.theme[g] = id;
  h.persist(); h.retheme(); render(); T.sync();
  if (!quiet) { const G = GROUPS[g], l = G.themes, i = l.findIndex(t => t.id === id); h.toast(`Theme${G.games.length > 1 ? ' for ' + G.name + ' maps' : ''}: ${l[i].name} (${i + 1} of ${l.length})`) }
}
/* while the view flies to another game the map is still the old one: a tap is kept and applied on arrival
   (to the game on the card), and the button shows it is waiting */
let queued = 0;
T.cycle = step => {
  const h = H(), k = h && h.key(); if (!k) return;
  if (h.busy && h.busy()) { queued += step || 1; T.sync(); return }
  if (!T.groupOf(k)) return; set(T.next(k, h.save.theme, step));
};
T.flush = () => { const n = queued; queued = 0; if (n) T.cycle(n); else T.sync() };
let shown = '';   /* which region the Settings list was built for: choosing only moves the check mark, so focus stays put */
function render() {
  const h = H(), k = h && h.key(), g = k && T.groupOf(k), list = $('#thlist'); if (!list) return;
  $('#thbox').classList.toggle('hide', !g); if (!g) return;
  const cur = T.current(k, h.save.theme);
  if (shown !== k) {
    shown = k;
    $('#thregion').textContent = GROUPS[g].name + (GROUPS[g].games.length > 1 ? ' maps' : '');
    list.innerHTML = GROUPS[g].themes.map(t => { const th = h.thFor(k, t.id);
      return `<button type="button" class="thopt" role="radio" data-id="${t.id}"><span class="thsw" aria-hidden="true">${swatch(k, th).map(c => `<i style="background:${rgb(c)}"></i>`).join('')}</span><span>${t.name}<small>${(t.notes && own(t.notes, k) && t.notes[k]) || t.note}</small></span></button>` }).join('');
    $('#thkey').textContent = KEYTIP;
  }
  for (const b of list.querySelectorAll('.thopt')) { const on = b.dataset.id === cur; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1 }   /* one tab stop; arrows move */
}
T.render = render;
/* the palette button in the header: shown when the current map's region has themes; its tooltip names the theme */
let cardK = null;   /* the game on the home card, which during a fly-over is already the destination */
T.sync = card => {
  const h = H(), b = $('#hthm'); if (!b || !h) return; if (card) cardK = card;
  const flying = !!(h.busy && h.busy()), k = (flying && cardK) || card || h.key(), g = k && T.groupOf(k); b.classList.toggle('hide', !g); b.classList.toggle('wait', flying); b.classList.toggle('queued', flying && queued > 0); b.setAttribute('aria-busy', flying);
  if (!g) { queued = 0; return }
  if (flying && queued) { $('#hthmtip').innerHTML = '<b>Next theme on arrival</b>The map is still moving.'; b.setAttribute('aria-label', 'Colour theme: the next theme is applied on arrival'); return }
  const l = GROUPS[g].themes, t = T.find(g, T.current(k, h.save.theme)), i = l.indexOf(t);
  $('#hthmtip').innerHTML = `<b>Theme: ${t.name} (${i + 1} of ${l.length})</b>Click for the next one. Keys: T when not typing (home screen, Learn, a finished map), ${ALT} at any time.`;
  b.setAttribute('aria-label', `Colour theme: ${t.name}. Change to the next theme`);
};
document.addEventListener('DOMContentLoaded', () => {
  const list = $('#thlist');
  list.addEventListener('click', e => { const b = e.target.closest('.thopt'); if (b) set(b.dataset.id, true) });   /* quiet: the check mark and the map behind are the feedback */
  list.addEventListener('keydown', e => {   /* radio group: arrows choose the previous / next theme and keep focus on it */
    const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key], all = [...list.querySelectorAll('.thopt')], i = all.indexOf(e.target.closest('.thopt'));
    if (!d || i < 0) return; e.preventDefault(); e.stopPropagation(); const b = all[(i + d + all.length) % all.length]; set(b.dataset.id, true); b.focus();
  });
  $('#gear').addEventListener('click', () => { shown = ''; render() });
  $('#hthm').addEventListener('click', e => { e.stopPropagation(); T.cycle(1) });
});
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.repeat || e.shiftKey) return;
  /* bare T: the letter typed (any keyboard layout); Alt+T: the physical key (macOS turns Option+T into "†") */
  if (e.altKey ? e.code !== 'KeyT' : (e.key || '').toLowerCase() !== 't') return;
  const h = H(); if (!h || !h.key()) return;
  const tgt = e.target, field = tgt && tgt.matches && tgt.matches('input:not([readonly]):not([type=checkbox]), textarea, select');
  const dialog = document.querySelector('.over.dim:not(.hide):not(#settings)');
  if (dialog || (!e.altKey && (field || h.answering()))) return;
  e.preventDefault(); e.stopImmediatePropagation(); T.cycle(1);
}, true);
})();
