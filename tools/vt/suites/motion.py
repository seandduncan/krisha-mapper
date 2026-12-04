"""motion: decorations and the map while it moves (docs/visual_testing.md 6.1; detectors in
docs/background_framework.md section 2 and detect.py).

Until a game is ported to the decoration framework (KM_SCENE.items), item checks (scatter, tween, pinch, idle) follow
the hero sprites of sig.py by their colours; games with neither are skipped for those cases."""
import numpy as np
import detect, sig
from scenarios import TH
from suites import cid, tags, buf

FLAT_ONLY = {'pan', 'fastpan', 'release', 'zoomtrip', 'history', 'scatter', 'dock'}
SCATTER_SIG = {'bag': sig.SIG['bag']['pine']}


def same_view_ok(X):
    from scipy import ndimage
    lab, n = ndimage.label(X, structure=np.ones((3, 3))); big = int(ndimage.sum(X, lab, range(1, n + 1)).max()) if n else 0
    return int(X.sum()) <= TH['same_view_px'] and big <= TH['same_view_blob'], big


def sheet(frames, mask):
    a = frames[0].rgb('after'); b = frames[-1].rgb('after'); hi = (b * .3).astype(np.uint8)
    if mask is not None: hi[mask > 0] = [255, 60, 40]
    return np.hstack([a, b, hi])


def fill(fr):
    """frames of a game without a scene have only the final pixels: use them as 'after' over an empty 'base'"""
    for f in fr:
        if f.after is None and f.fin is not None: f.after = f.fin; f.base = np.zeros_like(f.fin)
    return [f for f in fr if f.after is not None]


def heroes(game):
    return {k: v for k, v in sig.SIG.get(game, {}).items()}


def track_all(frames, game):
    """D3 on every hero sprite of the game: list of events (jump, pop_in, pop_out, area)"""
    out = []
    for name, cols in heroes(game).items():
        _, ev = detect.track(frames, cols)
        for e in ev: e['sprite'] = name; out.append(e)
    return out


async def setup(C, job, zoom=2.5):
    g = await C.S.game(job['game'], job['vp'], theme=job.get('theme'))
    await g.ev("if (window.KM_SCENE) { KM_SCENE.instant = true; KM_SCENE.record = true }")
    if zoom != 1: await g.zoom_by(zoom)
    await g.freeze(200000); await g.repaint()
    return g


async def run(C, job):
    game, cases = job['game'], job.get('cases') or C.cfg['motion']
    globe = game in C.globes
    todo = [c for c in cases if not (globe and c in FLAT_ONLY) and not (not globe and c == 'rotate')]
    for c in cases:
        if c not in todo: C.rep.add(cid('motion', c, job), 'motion', 'skip', 'globe' if globe else 'flat map', **tags(job))
    if not todo: return
    g = await setup(C, job, 1 if globe else 2.5)
    try:
        geo = await g.geom(); px = geo['px']; cx, cy = await g.stage_point(.5, .4)
        for case in todo:
            fn = CASES.get(case)
            if fn is None: continue
            try: await fn(C, job, g, geo, px, cx, cy)
            except Exception as e:
                C.rep.add(cid('motion', case, job), 'motion', 'fail', 'the test itself failed: ' + repr(e)[:250], **tags(job))
    finally: await g.close()


async def pan(C, job, g, geo, px, cx, cy, fast=False):
    case = 'fastpan' if fast else 'pan'; id_ = cid('motion', case, job)
    steps = [(-8 * px, -6 * px)] + ([(-px, -px if i % 2 else 0) for i in range(24)] if not fast else [(-9 * px, 5 * px)] * 5 + [(14 * px, -7 * px)] * 5)
    await g.cap_start(); await g.drag(cx, cy, steps, settle=True); fr = fill(await g.cap_stop(('base', 'after', 'ids', 'fin')))
    tex = obj = pairs = 0; acc = None; big = 0
    for a, b in zip(fr, fr[1:]):
        r = detect.rigid_or_fixed(a, b)
        if r is None or r['shift'] == (0, 0): continue
        pairs += 1; tex += r['texture']; obj += r['object']; big = max(big, r['largest']); acc = r['mask'] if acc is None else (acc | r['mask'])
    n = max(1, pairs); m = {'pairs': pairs, 'texture_px_per_frame': round(tex / n, 1), 'object_px_per_frame': round(obj / n, 1), 'largest_object_blob': big}
    bad = (tex + obj) / n > TH['pan_unexplained_px']
    C.rep.add(id_, 'motion', 'warn' if not pairs else 'fail' if bad else 'pass',
              'the map did not move' if not pairs else f'{m["object_px_per_frame"]} px/frame of decoration jumped or popped, {m["texture_px_per_frame"]} px/frame of texture crawled' if bad else '',
              metrics=m, images=[C.rep.img(id_, sheet(fr, acc), 2)] if bad and fr else [], **tags(job))
    g.last_pan = fr


async def fastpan(C, job, g, geo, px, cx, cy): await pan(C, job, g, geo, px, cx, cy, fast=True)


async def release(C, job, g, geo, px, cx, cy):
    id_ = cid('motion', 'release', job)
    await g.cap_start(); await g.drag(cx, cy, [(-8 * px, -6 * px)] + [(-3 * px, -2 * px)] * 14, settle=None)
    a = [f for f in await g.cap_stop(('after', 'ids', 'fin')) if f.fin is not None]
    await g.cap_start()
    if g.is_touch: await g.touch('touchEnd', [])
    else: await g.pg.mouse.up()
    await g.frames(4); await g.repaint(); b = [f for f in await g.cap_stop(('after', 'ids', 'fin')) if f.fin is not None]
    fa, fb = a[-1], b[-1]; X = np.any(buf(fa) != buf(fb), axis=2); rd = detect.raster_diff(fa, fb)
    bad = int(X.sum()) > TH['release_px'] or rd['diff'] > TH['release_ids']
    C.rep.add(id_, 'motion', 'fail' if bad else 'pass', f'{int(X.sum())} px changed when the finger lifted ({rd["diff"]} raster ids, {rd["border"]} on borders)' if bad else '',
              metrics={'px_changed': int(X.sum()), 'ids_changed': rd['diff'], 'border_ids': rd['border']},
              images=[C.rep.img(id_, np.hstack([buf(fa), buf(fb), (X[:, :, None] * np.array([255, 60, 40])).astype(np.uint8)]), 2)] if bad else [], **tags(job))


async def zoomtrip(C, job, g, geo, px, cx, cy):
    id_ = cid('motion', 'zoomtrip', job)
    f0 = await g.one(('fin', 'ids')); v = await g.view()
    await g.set_view(z=v['z'] * 1.37); await g.set_view(z=v['z'], cx=v['cx'], cy=v['cy']); f1 = await g.one(('fin', 'ids'))
    X = np.any(buf(f0) != buf(f1), axis=2); ok, big = same_view_ok(X)
    C.rep.add(id_, 'motion', 'pass' if ok else 'fail', '' if ok else f'{int(X.sum())} px differ after zooming in and back (largest blob {big})', metrics={'px': int(X.sum()), 'largest_blob': big},
              images=[C.rep.img(id_, np.hstack([buf(f0), buf(f1), (X[:, :, None] * np.array([255, 60, 40])).astype(np.uint8)]), 2)] if not ok else [], **tags(job))


async def history(C, job, g, geo, px, cx, cy):
    id_ = cid('motion', 'history', job); game = job['game']
    v = await g.view(); f0 = await g.one(('fin', 'ids')); k = f0.k()
    await g.set_view(cx=v['cx'] + f0.W * .25 / k, cy=v['cy'] + f0.H * .15 / k); fp = await g.one(('fin', 'ids')); V2 = await g.view()
    g2 = await C.S.game(game, job['vp'], theme=job.get('theme'), save={'prog': {game: {'s': [], 'r': [], 't': 0, 'v': {'z': V2['z'], 'cx': V2['cx'], 'cy': V2['cy']}}}})
    try:
        await g2.ev("if (window.KM_SCENE) KM_SCENE.instant = true"); await g2.freeze(200000); await g2.set_view(z=V2['z'], cx=V2['cx'], cy=V2['cy']); ff = await g2.one(('fin', 'ids'))
    finally: await g2.close()
    X = np.any(buf(fp) != buf(ff), axis=2) if fp.W == ff.W and fp.H == ff.H else np.ones((9, 9), bool); ok, big = same_view_ok(X)
    C.rep.add(id_, 'motion', 'pass' if ok else 'fail', '' if ok else f'{int(X.sum())} px differ between arriving by a pan and opening at the same view', metrics={'px': int(X.sum()), 'largest_blob': big},
              images=[C.rep.img(id_, np.hstack([buf(fp), buf(ff)]), 2)] if not ok and fp.W == ff.W else [], **tags(job))


async def scatter(C, job, g, geo, px, cx, cy):
    id_ = cid('motion', 'scatter', job); game = job['game']
    cols = SCATTER_SIG.get(game)
    if not cols and not await g.ev("!!(window.KM_SCENE && KM_SCENE.items)"):
        return C.rep.add(id_, 'motion', 'skip', 'no scattered items in this scene', **tags(job))
    await g.cap_start(); await g.wheel(cx, cy, [-38.5] * 8); fr = fill(await g.cap_stop(('base', 'after', 'ids', 'fin')))
    vin = ain = pairs = 0
    for a, b in zip(fr, fr[1:]):
        if not a.k() or not b.k() or a.k() == b.k(): continue
        r = detect.scatter_identity(a, b, cols or [], join=1); pairs += 1; vin += r['vanish_interior']; ain += r['appear_interior']
    bad = vin > 0
    C.rep.add(id_, 'motion', 'fail' if bad else 'pass', f'{vin} items vanished and {ain} appeared away from the screen edges over {pairs} zoom steps of 8 %' if bad else '',
              metrics={'steps': pairs, 'vanish_interior': vin, 'appear_interior': ain}, images=[C.rep.img(id_, sheet(fr, None), 2)] if bad and fr else [], **tags(job))


def report_track(C, id_, job, frames, game, what):
    if not heroes(game):
        return C.rep.add(id_, 'motion', 'skip', 'no hero sprites to follow in this scene (until it reports KM_SCENE.items)', **tags(job))
    ev = track_all(frames, game); bad = [e for e in ev if e['type'] in ('jump', 'pop_in', 'pop_out')]
    m = {'frames': len(frames), 'jumps': sum(1 for e in bad if e['type'] == 'jump'), 'pops': sum(1 for e in bad if e['type'] != 'jump'), 'events': [{k: (round(v, 1) if isinstance(v, float) else v) for k, v in e.items() if k in ('i', 'type', 'sprite', 'px')} for e in bad[:12]]}
    C.rep.add(id_, 'motion', 'fail' if bad else 'pass', f'{what}: {m["jumps"]} sprite jumps, {m["pops"]} pops away from the edges (' + ', '.join(sorted({e["sprite"] for e in bad})) + ')' if bad else '',
              metrics=m, images=[C.rep.img(id_, sheet(frames, None), 2)] if bad and frames else [], **tags(job))


async def tween(C, job, g, geo, px, cx, cy):
    id_ = cid('motion', 'tween', job)
    await g.cap_start()
    await g.dbl(cx, cy)
    for _ in range(22): await g.step(16.7); await g.frames(1)
    await g.pg.click('#zfit')
    for _ in range(40): await g.step(16.7); await g.frames(1)
    fr = fill(await g.cap_stop(('base', 'after', 'ids', 'fin'), every=1))
    report_track(C, id_, job, fr, job['game'], 'double tap and fit, clock stepped 16.7 ms')


async def pinch(C, job, g, geo, px, cx, cy):
    id_ = cid('motion', 'pinch', job)
    if not g.is_touch: return C.rep.add(id_, 'motion', 'skip', 'no touch on this viewport', **tags(job))
    await g.cap_start(); await g.pinch(cx, cy, 80, 240, 16, settle=False); await g.pinch(cx, cy, 240, 90, 16); fr = fill(await g.cap_stop(('base', 'after', 'ids', 'fin')))
    report_track(C, id_, job, fr, job['game'], 'pinch out and in, 16 steps each')


async def idle(C, job, g, geo, px, cx, cy):
    id_ = cid('motion', 'idle', job)
    if not heroes(job['game']): return C.rep.add(id_, 'motion', 'skip', 'no hero sprites to follow in this scene', **tags(job))
    await g.ev("__kmSet({})"); await g.pg.click('#zfit'); await g.settle()
    await g.cap_start()
    for _ in range(int(C.args.idle_s * 4)): await g.step(250); await g.frames(1)
    fr = fill(await g.cap_stop(('base', 'after', 'ids', 'fin')))
    report_track(C, id_, job, fr, job['game'], f'{C.args.idle_s} s idle, clock stepped 250 ms')


async def resize(C, job, g, geo, px, cx, cy):
    id_ = cid('motion', 'resize', job)
    w0, h0 = g.pg.viewport_size['width'], g.pg.viewport_size['height']
    f0 = await g.one(('fin', 'ids'))
    sizes = [(w0 - 4, h0), (w0, h0 - 40), (max(320, int(w0 * .7)), h0), (390, 844), (844, 390), (w0, h0)]
    for w, h in sizes:
        await g.pg.set_viewport_size({'width': w, 'height': h}); await g.pg.wait_for_timeout(120); await g.frames(3)
    await g.repaint(); f1 = await g.one(('fin', 'ids')); errs = await g.errs()
    if f0.W != f1.W or f0.H != f1.H:
        return C.rep.add(id_, 'motion', 'fail', f'buffer size changed from {f0.W}x{f0.H} to {f1.W}x{f1.H} after returning to the first size', **tags(job))
    X = np.any(buf(f0) != buf(f1), axis=2); ok, big = same_view_ok(X)
    bad = (not ok) or errs
    C.rep.add(id_, 'motion', 'fail' if bad else 'pass', ('; '.join(errs) + ' ' if errs else '') + (f'{int(X.sum())} px differ after resizing through {len(sizes)} sizes and back' if not ok else ''),
              metrics={'px': int(X.sum()), 'largest_blob': big}, images=[C.rep.img(id_, np.hstack([buf(f0), buf(f1), (X[:, :, None] * np.array([255, 60, 40])).astype(np.uint8)]), 2)] if not ok else [], **tags(job))


async def dock(C, job, g, geo, px, cx, cy):
    """the keyboard dock sliding up and down: every frame in between is the map shifted rigidly (or unchanged)"""
    id_ = cid('motion', 'dock', job)
    if not g.is_touch: return C.rep.add(id_, 'motion', 'skip', 'no on-screen keyboard on this viewport', **tags(job))
    await g.cap_start()
    if g.kt: await g.ev("KM_TEST.select(0)")
    else: await g.tap(cx, cy)
    for _ in range(24): await g.step(16.7); await g.frames(1)
    await g.pg.wait_for_timeout(350); await g.repaint()
    await g.ev("(()=>{const b=document.querySelector('.khide');b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))})()")
    for _ in range(24): await g.step(16.7); await g.frames(1)
    await g.pg.wait_for_timeout(350); await g.repaint()
    fr = fill(await g.cap_stop(('base', 'after', 'ids', 'fin')))
    tex = obj = pairs = 0; acc = None
    for a, b in zip(fr, fr[1:]):
        r = detect.rigid_or_fixed(a, b)
        if r is None: continue
        pairs += 1; tex += r['texture']; obj += r['object']; acc = r['mask'] if acc is None else (acc | r['mask']) if acc.shape == r['mask'].shape else acc
    n = max(1, pairs); bad = (tex + obj) / n > TH['pan_unexplained_px']
    C.rep.add(id_, 'motion', 'fail' if bad else 'pass', f'{round(obj / n, 1)} px/frame of decoration jumped, {round(tex / n, 1)} px/frame crawled while the keyboard moved' if bad else '',
              metrics={'pairs': pairs, 'object_px_per_frame': round(obj / n, 1), 'texture_px_per_frame': round(tex / n, 1)}, images=[C.rep.img(id_, sheet(fr, acc), 2)] if bad and fr else [], **tags(job))


async def rotate(C, job, g, geo, px, cx, cy):
    """globes: turn the globe by a drag and back by the same drag, then wheel in and out: the first and last frames agree"""
    id_ = cid('motion', 'rotate', job)
    f0 = await g.one(('fin', 'ids'))
    steps = [(-6 * px, 0)] * 10
    await g.cap_start(); await g.drag(cx, cy, [(-16, 0)] + steps, settle=True); await g.drag(cx, cy, [(16, 0)] + [(-a, -b) for a, b in steps], settle=True)
    fr = fill(await g.cap_stop(('base', 'after', 'ids', 'fin')))
    f1 = await g.one(('fin', 'ids'))
    X = np.any(buf(f0) != buf(f1), axis=2); ok, big = same_view_ok(X)
    ev = [e for e in track_all(fr, job['game']) if e['type'] in ('pop_in', 'pop_out')]
    bad = not ok or ev
    C.rep.add(id_, 'motion', 'fail' if bad else 'pass', (f'{int(X.sum())} px differ after turning the globe and back' if not ok else '') + (f'; {len(ev)} sprite pops while turning' if ev else ''),
              metrics={'px': int(X.sum()), 'largest_blob': big, 'pops': len(ev)}, images=[C.rep.img(id_, np.hstack([buf(f0), buf(f1)]), 2)] if not ok else [], **tags(job))


async def guard(C, job, g, geo, px, cx, cy):
    id_ = cid('motion', 'guard', job)
    if not await g.ev("!!(window.KM_SCENE && KM_SCENE.stats)"):
        return C.rep.add(id_, 'motion', 'skip', 'scene not on the decoration framework (no KM_SCENE.stats)', **tags(job))
    gd = await g.ev("KM_SCENE.stats.guard || 0")
    C.rep.add(id_, 'motion', 'fail' if gd else 'pass', f'{gd} sprite pixels were cut by the surface guard' if gd else '', metrics={'guard': gd}, **tags(job))


CASES = {'pan': pan, 'fastpan': fastpan, 'release': release, 'zoomtrip': zoomtrip, 'history': history, 'scatter': scatter, 'tween': tween,
         'pinch': pinch, 'idle': idle, 'resize': resize, 'dock': dock, 'rotate': rotate, 'guard': guard}
