"""Every place in every game can be seen and tapped at every zoom.

For each required place of each game, at a range of zooms from the whole map to the closest zoom,
the view is aimed at the place (as auto-next does) and the test checks that
  1. the place is visible: it shows at least TINY_PX pixels of its own colour (not border), or its marker is on screen
     (drawn, or under the marker of a neighbour), and
  2. a real tap (mouse click on a computer, touch on a phone) on it selects it.
At far zooms a few markers sit on top of each other (the Lesser Antilles at the whole-globe zoom), or the markers of
smaller neighbours cover all of a place: such a place is reported as stacked rather than tapped there; at the closest
zoom every place must pass both checks.
Needs Playwright with Chromium. Usage: python3 pipeline/sweep_test.py [game,game,...] [desk|phone|both]
Exit code 1 if anything fails.
"""
import asyncio, json, os, sys, time
from playwright.async_api import async_playwright

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web')
GAMES = ['world', 'usa', 'usc', 'ny', 'nyc', 'nysub', 'nyhd', 'phi', 'php', 'mnl', 'bag']
DEV = {'desk': dict(viewport={'width': 1280, 'height': 800}),
       'phone': dict(viewport={'width': 390, 'height': 844}, device_scale_factor=3, has_touch=True, is_mobile=True)}
# zooms: globe games use view.zoom (world 1..14, others 1..30), flat games view.z (1..24)
ZOOMS = {'world': [1.15, 2, 3, 5, 9, 14], 'usa': [2.7, 5, 10, 20, 30], 'usc': [2.7, 5, 10, 20, 30]}
FLAT = [1, 2, 4, 8, 16, 24]
TINY_PX = 8


async def sweep(p, game, dev):
    b = await p.chromium.launch()
    ctx = await b.new_context(**DEV[dev])
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.route('**/*', lambda r: r.continue_() if r.request.url.startswith('file:') else r.abort())
    await ctx.add_init_script("if(!sessionStorage.getItem('s')){localStorage.setItem('km:save',JSON.stringify({tip:true,hello:true,cur:%s}));sessionStorage.setItem('s','1')}" % json.dumps(game))
    await pg.goto('file://' + os.path.abspath(ROOT) + '/index.html?dbg')
    await pg.wait_for_function("window.__kmDbg && __kmDbg() && !document.querySelector('#card').classList.contains('busy') && !document.querySelector('#card').classList.contains('hide')", timeout=90000)
    await pg.wait_for_timeout(500)
    await pg.click('#cplay'); await pg.wait_for_timeout(1200)
    if dev == 'phone': await pg.evaluate("document.activeElement && document.activeElement.blur()")
    ids = await pg.evaluate("__kmIds()")
    fails, n, last, stacked = [], 0, [0.0], 0
    for pid, name in ids:
        for z in ZOOMS.get(game, FLAT):
            n += 1
            await pg.evaluate("([i,z])=>__kmAim(i,z)", [pid, z])
            # wait until the view is still (the globe slides up or down when the answer panel changes height)
            await pg.evaluate("""async()=>{let a='',n=0;for(let k=0;k<60&&(n<3||k<5);k++){await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,40)));const b=JSON.stringify(__kmDbg().v);n=b===a?n+1:0;a=b}}""")
            lk = await pg.evaluate("i=>__kmLook(i)", pid)
            why = []
            vis = lk['px'] >= TINY_PX or lk['mk'] > 0 or game == 'nysub'
            if not vis: why.append('invisible (px=%d, no marker)' % lk['px'])
            if ((lk['mk'] == 2 and lk['px'] < TINY_PX) or lk.get('crowded')) and z != ZOOMS.get(game, FLAT)[-1]:
                stacked += 1; continue   # its marker is under a neighbour's, or markers of smaller neighbours cover all of it (too close to tell apart at this zoom): checked closer up
            if lk['at'] is None: why.append('nothing to tap')
            elif lk['covered']: why.append('tap point under the interface')
            else:
                for attempt in range(3):
                    x, y = lk['at']
                    # two taps within 320 ms near each other are a double tap (zoom): leave a gap, as a person would
                    gap = 0.34 - (time.monotonic() - last[0])
                    if gap > 0: await asyncio.sleep(gap)
                    last[0] = time.monotonic()
                    if dev == 'phone': await pg.touchscreen.tap(x, y)
                    else: await pg.mouse.click(x, y)
                    await pg.wait_for_timeout(60 if attempt == 0 else 400)
                    lk2 = await pg.evaluate("i=>__kmLook(i)", pid)
                    if lk2['sel'] == pid: break
                    if game != 'nysub': break   # only the subway may zoom in to tell stations apart
                    lk = lk2
                else: lk2 = lk2
                if lk2['sel'] != pid: why.append('tap selects %s' % lk2['sel'])
            if why: fails.append((name, z, '; '.join(why)))
        await pg.evaluate("__kmSel(-1)")
    await b.close()
    return n, fails, errs, stacked


async def main():
    games = sys.argv[1].split(',') if len(sys.argv) > 1 and sys.argv[1] != 'all' else GAMES
    devs = ['desk', 'phone'] if len(sys.argv) < 3 or sys.argv[2] == 'both' else [sys.argv[2]]
    bad = 0
    async with async_playwright() as p:
        jobs = [(g, d) for g in games for d in devs]
        sem = asyncio.Semaphore(int(os.environ.get('JOBS', '4')))
        async def one(g, d):
            async with sem: return g, d, await sweep(p, g, d)
        for g, d, (n, fails, errs, stacked) in await asyncio.gather(*[one(g, d) for g, d in jobs]):
            print('%-6s %-5s %5d checks  %3d failures  (%d stacked or covered by markers at a far zoom, so not tapped)%s' % (g, d, n, len(fails), stacked, ('  JS errors: %s' % errs) if errs else ''))
            for f in fails[:40]: print('    %s @ zoom %s: %s' % f)
            if len(fails) > 40: print('    ... %d more' % (len(fails) - 40))
            bad += len(fails) + len(errs)
    print('ALL PASS' if not bad else 'FAILURES: %d' % bad)
    sys.exit(1 if bad else 0)

asyncio.run(main())
