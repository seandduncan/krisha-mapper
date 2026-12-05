"""errors: no page error, console error, unhandled rejection or scene error after a drag, a zoom, a selection and
a typed answer; no request leaves the app folder (Wikipedia is blocked and counted, never required); the app
starts with a damaged save or with no storage at all (docs/visual_testing.md 6.7)."""
import json
from suites import cid, tags

STORAGE = {
    'badjson': '{"prog": {"world": ',
    'types': json.dumps({'prog': 5, 'best': [1, 2], 'cur': 42, 'sound': 'loud', 'sfx': 'x', 'unlocked': 'all', 'tip': True, 'hello': True}),
    'game': json.dumps({'cur': 'atlantis', 'prog': {'atlantis': {'s': ['x'], 'r': [], 't': 5}, 'world': {'s': 'nope', 't': -4, 'v': {'z': 'x'}}}, 'best': {'mars': {'t': 1}}, 'tip': True, 'hello': True}),
    'theme': json.dumps({'cur': 'nyc', 'theme': {'nyc': 'bogus', 'zz': 'x', 'toString': 'y', 'world': 5}, 'tip': True, 'hello': True}),
    'none': None,
}


async def run(C, job):
    if job['game'] == '_storage': return await storage(C, job)
    g = await C.S.game(job['game'], job['vp'], theme=job.get('theme'))
    try:
        geo = await g.geom(); px = geo['px']; cx, cy = await g.stage_point()
        steps = [(-4 * px, -3 * px)] + [(-3 * px, 2 * px)] * 8
        if g.is_touch: await g.touch_drag(cx, cy, steps); await g.pinch(cx, cy, 80, 220, 8); await g.pinch(cx, cy, 220, 90, 8)
        else: await g.mouse_drag(cx, cy, steps); await g.wheel(cx, cy, [-80] * 6 + [80] * 6)
        if await g.ev("!!document.querySelector('#zfit').offsetParent"): await g.pg.click('#zfit'); await g.pg.wait_for_timeout(500)   # (World Flags: the plaza has no zoom; the drag pans it)
        await g.pick_one(700)          # "Find one I missed": selects a place (the flag game has one selected already)
        await g.type('Zzyzx Qqq'); await g.pg.wait_for_timeout(300)             # one wrong typed answer
        errs = await g.errs(); net = g.net()
        C.rep.add(cid('errors', 'run', job), 'errors', 'fail' if errs or net else 'pass', '; '.join(errs + ['network: ' + u for u in net])[:500],
                  metrics={'js_errors': len(errs), 'requests_outside_app': len(net), 'wikipedia_blocked': len(g.blocked) - len(net)}, **tags(job))
    finally: await g.close()


async def storage(C, job):
    vp = job['vp']
    for name, raw in STORAGE.items():
        id_ = f'errors.storage.{name}.{vp}'
        try:
            g = await C.S.game('world', vp, mode='browse', storage='none' if raw is None else raw)
        except Exception as e:
            C.rep.add(id_, 'errors', 'fail', f'the app did not start: {str(e)[:200]}', game='_storage', viewport=vp); continue
        try:
            if await g.ev("!document.querySelector('#hello').classList.contains('hide')"):   # no usable save: the welcome note comes first
                await g.pg.wait_for_timeout(500); await g.pg.click('#hellook'); await g.pg.wait_for_timeout(300)
            await g.pg.click('#cplay', timeout=10000); await g.pg.wait_for_function("document.querySelector('#main').classList.contains('playing')", timeout=15000)
            await g.pg.wait_for_timeout(400)
            errs = [e for e in await g.errs()]
            C.rep.add(id_, 'errors', 'fail' if errs else 'pass', '; '.join(errs)[:400], metrics={'js_errors': len(errs)}, game='_storage', viewport=vp)
        except Exception as e:
            C.rep.add(id_, 'errors', 'fail', f'started but could not play: {str(e)[:200]}', game='_storage', viewport=vp)
        finally: await g.close()
