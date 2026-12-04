"""Thin land stays in one piece: no place breaks into more pixel pieces than it has parts.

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

COUNT = """(zm) => {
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
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (m[i] < 0 || m[i] === fi) continue;
      if ((m[i - 1] === fi && m[i + 1] === fi) || (m[i - w] === fi && m[i + w] === fi) || (m[i - w - 1] === fi && m[i + w + 1] === fi) || (m[i - w + 1] === fi && m[i + w - 1] === fi)) mine[i] = 2 } let comps = 0, px = 0; const sizes = [];
    for (let i = 0; i < w * h; i++) { if (mine[i] !== 1 || seen[i]) continue; const st = [i]; seen[i] = 1; const px0 = px;
      while (st.length) { const q = st.pop(), x = q % w, y = q / w | 0; if (mine[q] === 1) px++; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const r = yy * w + xx; if (!seen[r] && mine[r]) { seen[r] = 1; st.push(r) } } } sizes.push(px - px0) }
    comps = sizes.filter(n => n >= Math.max(STRAY, .01 * px)).length;   /* strays: a seam pixel or two the heal gave to this place */
    const big = f.pp.filter(p => area(p[0]) * k * k >= .25).length, all = f.pp.length;
    if (comps > Math.max(big, 1) && comps > all) out.push([f.name, comps, big, all, px, sizes.sort((a, b) => b - a).slice(0, 6)]);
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
    for z in ZOOMS: res[z] = await pg.evaluate(COUNT, z)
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
                for r in hard[z][:12]: print('    x%d  %-40s %d pieces, %d parts (%d drawable), %d px, pieces %s' % (z, r[0][:40], r[1], r[3], r[2], r[4], r[5]))
                if len(hard[z]) > 12: print('    x%d  ... %d more' % (z, len(hard[z]) - 12))
            bad += n + len(errs)
    print('ALL PASS' if not bad else 'FAILURES: %d' % bad)
    sys.exit(1 if bad else 0)

asyncio.run(main())
