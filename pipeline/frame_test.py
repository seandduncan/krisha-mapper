"""Auto-next frames the next place in the middle of the open map, at a comfortable size.

For every game, on a phone (keyboard up) and on a computer, the test selects a place and presses "Stuck? Show me"
about 15 times (each press reveals the place and auto-next picks the next one, exactly as after a right answer), then
a few times "Find one I missed". After each step, once the camera is still, it measures the selected place on the
game's own pixel buffer (the pixels whose id is the place) and checks that
  1. the centre of its pixel bounding box is within CENTRE_TOL of the centre of the open map (the part of the map
     between the header and the answer panel with its keyboard, left of the zoom buttons, below the minimap), as a
     fraction of the open map's width and height, and
  2. its size (the larger of width / open width and height / open height) is between 6 % and 55 %, unless the
     zoom is at its limit (the closest zoom of the game, or the whole map), where it cannot be. On flat maps the box of
     the outline itself may stand in for the pixel box (islets smaller than a pixel at this zoom are not drawn).
On a globe only the pixels of the place's main body count (app.js globeExt: the biggest part and the parts near
it), which is what auto-next centres: Portugal's Azores and Madeira, France's French Guiana are left out.
A place with no pixels of its own (a marker, or a subway station, drawn by the subway layer) is checked by the
position of its marker or station instead, and has no size check.
Needs Playwright with Chromium. Usage: python3 pipeline/frame_test.py [game,game,...|all] [phone|desk|both|<W>x<H>,...] [steps]
Exit code 1 if anything fails.
"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web')
GAMES = ['world', 'usa', 'usc', 'ny', 'nyc', 'nysub', 'nyhd', 'phi', 'php', 'mnl', 'bag']
DEV = {'phone': dict(viewport={'width': 390, 'height': 844}, device_scale_factor=3, has_touch=True, is_mobile=True),
       'desk': dict(viewport={'width': 1280, 'height': 800})}
CENTRE_TOL, LO, HI = .10, .06, .55

MEASURE = """() => {
  const P = __kmP(), s = document.querySelector('#pc')._s, cv = document.querySelector('#pc'), r = cv.getBoundingClientRect();
  if (!P || P.sel < 0 || !s) return null; const f = P.L.feats[P.sel], v = P.view, sx = r.width / s.W, sy = r.height / s.H;
  const seen = e => e && !e.classList.contains('hide') && e.offsetWidth > 0 && getComputedStyle(e).display !== 'none';
  /* the open map, measured from the page (not from the app's own visBox) */
  let top = document.querySelector('header.bar').getBoundingClientRect().bottom, right = r.right;
  const bot = document.querySelector('#sheet').getBoundingClientRect().top, z = document.querySelector('.zoom'), mi = document.querySelector('#mini');
  if (seen(z) && !z.classList.contains('row')) right = Math.min(right, z.getBoundingClientRect().left - 4);
  if (seen(mi)) { const m = mi.getBoundingClientRect(); if (m.bottom < (top + bot) / 2) top = Math.max(top, m.bottom) }
  const vis = { l: r.left, t: top, r: right, b: bot };
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, c = 0;
  /* on a globe, the place's main body (app.js globeExt: its biggest part and the parts near it, not the Azores or French
     Guiana, which auto-next does not centre): only its pixels count */
  let near = () => true;
  if (P.L.kind === 'globe' && f.gc && f.gx) { const R = Math.PI / 180, la = f.gc[1] * R, lo = f.gc[0] * R, lam = v.lam * R, ph = v.phi * R;
    const gx = s.W / 2 + v.R * Math.cos(la) * Math.sin(lo - lam), gy = s.H / 2 + (v.oy || 0) - v.R * (Math.cos(ph) * Math.sin(la) - Math.sin(ph) * Math.cos(la) * Math.cos(lo - lam));
    const ex = .75 * f.gx[0] * R * v.R + 2, ey = .75 * f.gx[1] * R * v.R + 2; near = (x, y) => Math.abs(x - gx) <= ex && Math.abs(y - gy) <= ey }
  for (let i = 0; i < s.W * s.H; i++) if (s.ids[i] === f.i && near(i % s.W, i / s.W | 0)) { const x = i % s.W, y = i / s.W | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; c++ }
  let box = c >= 6 ? { l: r.left + x0 * sx, t: r.top + y0 * sy, r: r.left + (x1 + 1) * sx, b: r.top + (y1 + 1) * sy } : null, pt = null;
  if (!box) {   /* a marker or a station: where it is drawn */
    if (f.sp) { const k = v.s * v.z; pt = [r.left + (s.W / 2 + (f.sp[0].x - v.cx) * k) * sx, r.top + (s.H / 2 + (f.sp[0].y - v.cy) * k) * sy] }
    else if (P.L.kind === 'globe' && f.c) { const R = Math.PI / 180, la = f.c[1] * R, lo = f.c[0] * R, lam = v.lam * R, ph = v.phi * R;
      pt = [r.left + (s.W / 2 + v.R * Math.cos(la) * Math.sin(lo - lam)) * sx, r.top + (s.H / 2 + (v.oy || 0) - v.R * (Math.cos(ph) * Math.sin(la) - Math.sin(ph) * Math.cos(la) * Math.cos(lo - lam))) * sy] }
    else if (f.bb) { const k = v.s * v.z, mx = (f.bb[0] + f.bb[2]) / 2, my = (f.bb[1] + f.bb[3]) / 2; pt = [r.left + (s.W / 2 + (mx - v.cx) * k) * sx, r.top + (s.H / 2 + (my - v.cy) * k) * sy] }
  }
  const zoom = P.L.kind === 'globe' ? v.zoom : v.z, zmax = P.L.kind === 'globe' ? (P.L.key === 'world' ? 14 : 30) : (P.L.findZ ? P.L.findZ * 1.6 : 24);
  const geo = P.L.kind !== 'globe' && f.bb ? [(f.bb[2] - f.bb[0]) * v.s * v.z * sx, (f.bb[3] - f.bb[1]) * v.s * v.z * sy] : null;   /* the outline's own box: islets that are under a pixel at this zoom still count */
  return { geo, name: f.name, lat: f.c ? f.c[1] : 0, c, box, pt, vis, zoom, atMax: zoom >= zmax * .98, atMin: zoom <= 1.02, kb: document.querySelector('#dock').classList.contains('kb-on') };
}"""
STILL = """async () => { let a = '', n = 0; for (let k = 0; k < 90 && (n < 4 || k < 8); k++) { await new Promise(r => requestAnimationFrame(() => setTimeout(r, 40))); const b = JSON.stringify(__kmDbg().v); n = b === a ? n + 1 : 0; a = b } }"""


def judge(m, dev):
    """(ok, text) for one measurement"""
    v = m['vis']; vw, vh = v['r'] - v['l'], v['b'] - v['t']
    if m['box']:
        b = m['box']; cx, cy = (b['l'] + b['r']) / 2, (b['t'] + b['b']) / 2; size = max((b['r'] - b['l']) / vw, (b['b'] - b['t']) / vh)
    else:
        cx, cy = m['pt']; size = None
    dx, dy = (cx - (v['l'] + v['r']) / 2) / vw, (cy - (v['t'] + v['b']) / 2) / vh
    why = []
    polar = abs(m['lat']) > 66   # the globe never tilts past 70 degrees: a polar place cannot come to the middle
    if (abs(dx) > CENTRE_TOL or abs(dy) > CENTRE_TOL) and not polar and not (size and size > 1): why.append('off centre (%+.2f, %+.2f)' % (dx, dy))
    if size is not None:
        g = max(m['geo'][0] / vw, m['geo'][1] / vh) if m.get('geo') else size
        if max(size, g) < LO and not m['atMax']: why.append('too small (%.2f)' % size)
        if min(size, g) > HI and not m['atMin']: why.append('too big (%.2f)' % size)
    if dev != 'desk' and not m['kb']: why.append('keyboard not up')
    txt = '%-24s dx=%+.2f dy=%+.2f size=%s zoom=%.2f' % (m['name'][:24], dx, dy, '%.2f' % size if size is not None else ' -- ', m['zoom'])
    return not why, txt + ('  <- ' + '; '.join(why) if why else '')


async def run(p, game, dev, steps):
    opts = DEV.get(dev) or dict(viewport=dict(zip(('width', 'height'), map(int, dev.split('x')))), device_scale_factor=3, has_touch=True, is_mobile=True)
    b = await p.chromium.launch(); ctx = await b.new_context(**opts)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.route('**/*', lambda r: r.continue_() if r.request.url.startswith('file:') else r.abort())
    await ctx.add_init_script("if(!sessionStorage.getItem('s')){localStorage.setItem('km:save',JSON.stringify({tip:true,hello:true,cur:%s}));sessionStorage.setItem('s','1')}" % json.dumps(game))
    await pg.goto('file://' + os.path.abspath(ROOT) + '/index.html?dbg', timeout=120000)
    await pg.wait_for_function("window.__kmDbg && __kmDbg() && !document.querySelector('#card').classList.contains('busy')", timeout=90000)
    await pg.wait_for_timeout(400); await pg.click('#cplay'); await pg.wait_for_timeout(900)
    # start from a place in the middle of the list, so the run covers more than one corner of the map
    await pg.evaluate("(()=>{const P=__kmP(), r=P.L.req.filter(f=>f.c); __kmSel(r[Math.floor(r.length/2)].i)})()"); await pg.wait_for_timeout(500)
    rows, bad = [], 0
    for k in range(steps):
        how = 'find' if k >= steps - 3 else 'show'
        if how == 'show': await pg.evaluate("document.querySelector('#peek').click()")
        else: await pg.evaluate("document.querySelector('#findbtn').classList.contains('hide') ? (__kmSel(-1), document.querySelector('#findbtn').click()) : document.querySelector('#findbtn').click()")
        await pg.wait_for_timeout(160); await pg.evaluate(STILL); await pg.wait_for_timeout(120)
        m = await pg.evaluate(MEASURE)
        if not m: rows.append((False, '%s: nothing selected' % how)); bad += 1; continue
        ok, txt = judge(m, dev); rows.append((ok, how + ' ' + txt)); bad += not ok
        await pg.wait_for_timeout(560)   # "Show me" ignores presses closer than 700 ms
    await b.close()
    return game, dev, rows, bad + len(errs), errs


async def main():
    games = sys.argv[1].split(',') if len(sys.argv) > 1 and sys.argv[1] != 'all' else GAMES
    devs = ['phone', 'desk'] if len(sys.argv) < 3 or sys.argv[2] == 'both' else sys.argv[2].split(',')
    steps = int(sys.argv[3]) if len(sys.argv) > 3 else 18
    total = 0
    async with async_playwright() as p:
        sem = asyncio.Semaphore(int(os.environ.get('JOBS', '3')))
        async def one(g, d):
            async with sem: return await run(p, g, d, steps)
        for g, d, rows, bad, errs in await asyncio.gather(*[one(g, d) for g in games for d in devs]):
            print('%-6s %-9s %2d steps  %d failures%s' % (g, d, len(rows), bad, ('  JS errors: %s' % errs) if errs else ''))
            for ok, txt in rows:
                if not ok or os.environ.get('VERBOSE'): print('    %s %s' % ('ok  ' if ok else 'FAIL', txt))
            total += bad
    print('ALL PASS' if not total else 'FAILURES: %d' % total)
    sys.exit(1 if total else 0)

asyncio.run(main())
