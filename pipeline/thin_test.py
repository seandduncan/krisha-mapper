"""Thin land stays in one piece: water never cuts a place, and places that border each other touch.

A. water never cuts a place: no place breaks into more pixel pieces than its outline has parts, where only water
   separates pieces. (Land of another place between two pieces is a border question, not a break in the land: where a
   neck of one place is thinner than a pixel between two others, each pixel goes to the place covering most of it, the
   majority rule, and where outlines overlap in the data the one drawn later shows.)
B. two places whose outlines share a border (edges, not just a point) 2 px or longer at this zoom touch in the raster,
   or at least have no water between them (the Rockaway
   peninsula is five places end to end: before the fix, water showed between them).

For every flat game, at its home zoom and at 2x, 4x and 8x of it, on a phone and a computer (their pixel sizes differ),
the test draws each required place's own window of the id raster (KM_ENGINE.rasterWin: the same pixels the screen and
the decoration masks get, for any window) and counts the 8-connected pieces of the place's pixels. A place may show at
most as many pieces as its outline has parts big enough to draw (TINY: a part under a quarter of a pixel may vanish or
show, so it is not counted against a place, but it is allowed for). A place of several parts that lie within a pixel of
each other may show fewer pieces; that is never a failure.
Needs Playwright with Chromium. Usage: python3 pipeline/thin_test.py [game,game,...|all] [phone|desk|both] [--root web_dir]
Prints the places that break and exits 1 if any does.
"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web')
if '--root' in sys.argv: i = sys.argv.index('--root'); ROOT = sys.argv[i + 1]; del sys.argv[i:i + 2]
GAMES = ['ny', 'nyc', 'nysub', 'nyhd', 'phi', 'php', 'mnl', 'bag']
DEV = {'phone': dict(viewport={'width': 390, 'height': 844}, device_scale_factor=3, has_touch=True, is_mobile=True),
       'desk': dict(viewport={'width': 1280, 'height': 800})}
ZOOMS = [1, 2, 4, 8]
# places a part of which is thinner than a pixel at the zoom of the whole map and has no pixel of its own there, so it
# cannot touch its neighbour (B) until zoomed in; the rest of the place is drawn and tappable
KNOWN_B = {'The Battery-Governors Island-Ellis Island-Liberty Island': 'The Battery (the park) is the part of this place on Manhattan, a strip thinner than a pixel at the two widest zooms'}

COUNT = """([zm, KNOWN]) => {
  /* B. places that share a border in the data must touch in the raster wherever that border is 2 px or longer */
  const L0 = __kmP().L, adj = L0.adjList || (L0.adjList = (() => { const cell = new Map(), pairs = new Map(); let x0 = 1e9, x1 = -1e9; for (const f of L0.feats) if (f.bb) { x0 = Math.min(x0, f.bb[0]); x1 = Math.max(x1, f.bb[2]) } const eps = (x1 - x0) / 20000;
    const pa = r => { let a = 0; for (let j = 0, n = r.length; j < n; j += 2) { const q = (j + 2) % n; a += r[j] * r[q + 1] - r[q] * r[j + 1] } return Math.abs(a) / 2 };
    for (const f of L0.feats) for (const p of f.pp || []) { const ap = pa(p[0]); for (const r of p) for (let j = 0; j < r.length; j += 2) { const q = Math.round(r[j] / eps) + ',' + Math.round(r[j + 1] / eps); let c = cell.get(q); if (!c) cell.set(q, c = { s: new Set(), a: new Map(), x: r[j], y: r[j + 1] }); c.s.add(f.i); c.a.set(f.i, Math.max(c.a.get(f.i) || 0, ap)) } }
    /* the border two places share: the edges of one place's outline whose both ends are vertices of the other too
       (places that only meet at a point, or across a river at a bridge end, share no edge) */
    const key = (x, y) => Math.round(x / eps) + ',' + Math.round(y / eps);
    for (const f of L0.feats) for (const p of f.pp || []) { const ap = pa(p[0]); for (const r of p) for (let j = 0; j + 3 < r.length; j += 2) {
      const A = cell.get(key(r[j], r[j + 1])), B = cell.get(key(r[j + 2], r[j + 3])); if (!A || !B || A.s.size < 2 || B.s.size < 2) continue;
      for (const g of A.s) { if (g === f.i || !B.s.has(g)) continue; const k2 = Math.min(f.i, g) * 65536 + Math.max(f.i, g); let b = pairs.get(k2); if (!b) pairs.set(k2, b = [1e9, 1e9, -1e9, -1e9, 0, [], []]); if (b[5].length < 400) b[5].push((r[j] + r[j + 2]) / 2, (r[j + 1] + r[j + 3]) / 2);
        b[0] = Math.min(b[0], r[j], r[j + 2]); b[1] = Math.min(b[1], r[j + 1], r[j + 3]); b[2] = Math.max(b[2], r[j], r[j + 2]); b[3] = Math.max(b[3], r[j + 1], r[j + 3]); const hl = Math.hypot(r[j + 2] - r[j], r[j + 3] - r[j + 1]) / 2; b[4] += hl; b[6].push(hl, Math.min(ap, Math.max(A.a.get(g), B.a.get(g)))) } } }   /* each shared edge is walked from both sides; b[6]: its half length and the area of the smaller of the two parts it divides */
    return pairs })());
  const STRAY = 4;
  const P = __kmP(), L = P.L, v = P.view, k = v.s * (P.home ? P.home.z : v.z) * zm, out = [];
  const area = r => { let a = 0; for (let j = 0, n = r.length; j < n; j += 2) { const q = (j + 2) % n; a += r[j] * r[q + 1] - r[q] * r[j + 1] } return Math.abs(a) / 2 };
  for (const f of L.req) {
    if (!f.bb || !f.pp) continue;
    const X0 = Math.floor(f.bb[0] * k) - 12, Y0 = Math.floor(f.bb[1] * k) - 12, w = Math.ceil(f.bb[2] * k) - X0 + 12, h = Math.ceil(f.bb[3] * k) - Y0 + 12;
    if (w * h > 4e6) continue;   /* far bigger than any screen: not drawn whole at this zoom */
    const m = KM_ENGINE.rasterWin(L, k, X0, Y0, w, h), seen = new Uint8Array(w * h);
    /* a pixel of another place with this place on two opposite sides is a seam pixel the heal gave to the neighbour
       (where two places meet, a border pixel goes to one of them): it joins this place's pieces; water never does */
    const fi = f.i, mine = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) if (m[i] === fi) mine[i] = 1;
    for (let i = 0; i < w * h; i++) if (m[i] >= 0 && m[i] !== fi) mine[i] = 2;   /* other places' land joins pieces: only water separates them */ let comps = 0, px = 0; const sizes = [];
    for (let i = 0; i < w * h; i++) { if (mine[i] !== 1 || seen[i]) continue; const st = [i]; seen[i] = 1; const px0 = px;
      while (st.length) { const q = st.pop(), x = q % w, y = q / w | 0; if (mine[q] === 1) px++; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const r = yy * w + xx; if (!seen[r] && mine[r]) { seen[r] = 1; st.push(r) } } } sizes.push(px - px0) }
    comps = sizes.filter(n => n >= Math.max(STRAY, .01 * px)).length;   /* strays: a seam pixel or two the heal gave to this place */
    const big = f.pp.filter(p => area(p[0]) * k * k >= .25).length, all = f.pp.length;
    if (comps > Math.max(big, 1) && comps > all) out.push([f.name, comps, big, all, px, sizes.sort((a, b) => b - a).slice(0, 6)]);
  }
  const P2 = __kmP(), kk = P2.view.s * (P2.home ? P2.home.z : P2.view.z) * zm;
  for (const [key, b] of adj) { const fa = L0.feats[Math.floor(key / 65536)], fb = L0.feats[key % 65536]; if (!fa.req && !fb.req) continue; if (KNOWN.includes(fa.name) || KNOWN.includes(fb.name)) continue;
    /* only the border between parts of 2 px or more: a smaller part (an islet, a pier) may have no pixel it covers half of
       and bridges nothing, so the raster may draw it as no pixel at all, by the sub-pixel phase of the zoom (the piers of
       Financial District-Battery Park City on the Brooklyn shore at 2x: about one zoom in three) */
    let far = 0; for (let j = 0; j < b[6].length; j += 2) if (b[6][j + 1] * kk * kk >= 2) far += b[6][j];
    if (far * kk < 2) continue;   /* a border shorter than 2 px may be a single blended pixel */
    const X0 = Math.floor(b[0] * kk) - 8, Y0 = Math.floor(b[1] * kk) - 8, w = Math.ceil(b[2] * kk) - X0 + 8, h = Math.ceil(b[3] * kk) - Y0 + 8; if (w * h > 4e6) continue;
    const al = new Uint8Array(w * h), m = KM_ENGINE.rasterWin(L0, kk, X0, Y0, w, h, null, al); let touch = false, na = 0, nb = 0;
    { let dry = 0, all = 0; const mids = b[5]; for (let j = 0; j < mids.length; j += 2) { const x = Math.floor(mids[j] * kk) - X0, y = Math.floor(mids[j + 1] * kk) - Y0; if (x >= 0 && y >= 0 && x < w && y < h) { all++; if (al[y * w + x] > 0) dry++ } }
      if (dry < .6 * all) continue }   /* most of the border runs through a river or a bay that the map's water cuts out: not a land border */
    for (let i = 0; i < w * h && !touch; i++) { if (m[i] === fa.i) na++; else if (m[i] === fb.i) nb++; if (m[i] !== fa.i) continue; const x = i % w, y = i / w | 0; for (let dy = -1; dy <= 1 && !touch; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h && m[yy * w + xx] === fb.i) { touch = true; break } } }
    if (!touch && na >= 2 && nb >= 2) {   /* apart: only a failure when water lies on the shortest line between them (a third place between them is a border matter) */
      /* water between them: no way from one to the other over land (8-connected, any place's land) in this window */
      const seen = new Uint8Array(w * h), st = []; for (let i = 0; i < w * h; i++) if (m[i] === fa.i) { seen[i] = 1; st.push(i) }
      let reach = false; while (st.length && !reach) { const q = st.pop(), x = q % w, y = q / w | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const r = yy * w + xx; if (seen[r] || m[r] < 0) continue; if (m[r] === fb.i) reach = true; seen[r] = 1; st.push(r) } }
      if (reach) continue;
      /* a border drawn along a creek or a channel that the map's water cuts out (Fresh Kills, the Harlem River): not land */
      const inR = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const xi = r[i], yi = r[i + 1], xj = r[j], yj = r[j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-15) + xi) c = !c } return c };
      const mids = b[5]; let inW = 0; for (let j = 0; j < mids.length; j += 2) if (L0.wp.some(wq => wq.some(p => inR(mids[j], mids[j + 1], p[0]) && !p.slice(1).some(hh => inR(mids[j], mids[j + 1], hh))))) inW++;
      if (inW >= .3 * mids.length / 2) continue; }
    if (!touch && na >= 2 && nb >= 2) out.push(['apart: ' + fa.name + ' | ' + fb.name, 0, 0, 0, Math.round(far * kk), []]);   /* both drawn here, but water or a third place between them */
  }
  return out;
}"""


async def run(p, game, dev):
    ctx = await (await p.chromium.launch()).new_context(**DEV[dev])
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.route('**/*', lambda r: r.continue_() if r.request.url.startswith('file:') else r.abort())
    await ctx.add_init_script("localStorage.setItem('km:save',JSON.stringify({tip:true,hello:true,cur:%s}))" % json.dumps(game))
    await pg.goto('file://' + os.path.abspath(ROOT) + '/index.html?dbg', timeout=120000)
    await pg.wait_for_function("window.__kmDbg && __kmDbg() && __kmDbg().key === %s && !document.querySelector('#card').classList.contains('busy')" % json.dumps(game), timeout=90000)
    await pg.wait_for_timeout(600)
    if not await pg.evaluate("!!window.__kmP"):   # an older app (for a before/after comparison): reach the state another way
        await pg.evaluate("window.__kmP = () => ({ L: null })")
    res = {}
    for z in ZOOMS: res[z] = await pg.evaluate(COUNT, [z, list(KNOWN_B)])
    await ctx.browser.close()
    return game, dev, res, errs


async def main():
    games = sys.argv[1].split(',') if len(sys.argv) > 1 and sys.argv[1] != 'all' else GAMES
    devs = ['phone', 'desk'] if len(sys.argv) < 3 or sys.argv[2] == 'both' else [sys.argv[2]]
    bad = 0
    async with async_playwright() as p:
        sem = asyncio.Semaphore(int(os.environ.get('JOBS', '3')))
        async def one(g, d):
            async with sem: return await run(p, g, d)
        for g, d, res, errs in await asyncio.gather(*[one(g, d) for g in games for d in devs]):
            hard = res; n = sum(len(v) for v in hard.values())
            print('%-6s %-5s %s%s' % (g, d, '  '.join('x%d: %d broken' % (z, len(hard[z])) for z in ZOOMS), ('  JS errors: %s' % errs) if errs else ''))
            for z in ZOOMS:
                for r in hard[z][:12]: print(('    x%d  %-60s border %d px long, not touching' % (z, r[0][:60], r[4])) if r[0].startswith('apart: ') else ('    x%d  %-40s %d pieces, %d parts (%d drawable), %d px, pieces %s' % (z, r[0][:40], r[1], r[3], r[2], r[4], r[5])))
                if len(hard[z]) > 12: print('    x%d  ... %d more' % (z, len(hard[z]) - 12))
            bad += n + len(errs)
    print('ALL PASS' if not bad else 'FAILURES: %d' % bad)
    sys.exit(1 if bad else 0)

asyncio.run(main())
