"""motion: decorations and the map while it moves (docs/visual_testing.md 6.1; detectors in
docs/background_framework.md section 2 and detect.py).

Item checks read the framework's own list of what it drew (KM_SCENE.items, items.py). On a commit from before the
framework (A/B mode) they fall back to the hero sprites of sig.py, followed by their colours.
Every case also reads the framework's cut-sprite counter (KM_SCENE.stats.guard: sprite pixels that fell off their
surface and were not drawn) and fails if the case raised it; 'guard' reports the total over all cases."""
import numpy as np
import detect, sig, items as IT
from scenarios import TH
from suites import cid, tags, buf

FLAT_ONLY = {'pan', 'fastpan', 'release', 'zoomtrip', 'history', 'scatter', 'dock', 'fit', 'clock'}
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
    g.fw = await g.ev("!!(window.KM_SCENE && KM_SCENE.stats)")
    await g.ev("if (window.KM_SCENE) { KM_SCENE.instant = true; KM_SCENE.record = true; KM_SCENE.stats.guard = 0 }")
    await g.freeze(200000); await g.repaint()
    g.home = await g.one(('fin', 'ids')); g.home_view = await g.view(); g.place0 = await stat(g, 'place')
    if zoom != 1: await g.zoom_by(zoom)
    await g.repaint()
    g.guard_total = 0
    return g


async def stat(g, k):
    return await g.ev("window.KM_SCENE ? (KM_SCENE.stats[%s] || 0) : 0" % repr(k))


async def guard_take(g):
    """the cut-sprite counter since the last call (and reset it)"""
    if not getattr(g, 'fw', False): return 0
    n = await g.ev("(() => { const n = KM_SCENE.stats.guard || 0; KM_SCENE.stats.guard = 0; return n })()")
    by = await g.ev("KM_SCENE.stats.by || null") if n else None
    if n: await g.ev("KM_SCENE.stats.by = null")
    g.guard_total += n; g.guard_by = by
    return n


def gmsg(n, g):
    return f'; {n} sprite pixels cut by the surface guard ({", ".join(sorted((g.guard_by or {}).keys())[:4])})' if n else ''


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
            if case != 'guard': await guard_take(g)
            try: await fn(C, job, g, geo, px, cx, cy)
            except Exception as e:
                C.rep.add(cid('motion', case, job), 'motion', 'fail', 'the test itself failed: ' + repr(e)[:250], **tags(job))
            if case != 'guard':
                n = await guard_take(g)
                if n: C.rep.amend(cid('motion', case, job), f'{n} sprite pixels cut by the surface guard ({", ".join(sorted((g.guard_by or {}).keys())[:4])})', guard=n)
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
    await g.frames(2)   # finger still down: the last moves painted (under load the capture could end a step behind, read as a jump on release)
    a = [f for f in await g.cap_stop(('after', 'ids', 'fin')) if f.fin is not None]
    await g.cap_start()
    if g.is_touch: await g.touch('touchEnd', [])
    else: await g.pg.mouse.up()
    await g.frames(4); await g.repaint(); b = [f for f in await g.cap_stop(('after', 'ids', 'fin')) if f.fin is not None]
    fa, fb = a[-1], b[-1]; X = np.any(buf(fa) != buf(fb), axis=2); rd = detect.raster_diff(fa, fb)
    bad = int(X.sum()) > TH['release_px'] or rd['diff'] > TH['release_ids']
    oa, ob = (fa.off() if fa.k() else None), (fb.off() if fb.k() else None)
    shift = (round(ob[0] - oa[0], 3), round(ob[1] - oa[1], 3)) if oa and ob else None
    C.rep.add(id_, 'motion', 'fail' if bad else 'pass', f'{int(X.sum())} px changed when the finger lifted ({rd["diff"]} raster ids, {rd["border"]} on borders; view moved by {shift} px, scale {fa.k():.4g} -> {fb.k():.4g})' if bad else '',
              metrics={'px_changed': int(X.sum()), 'ids_changed': rd['diff'], 'border_ids': rd['border'], 'view_shift': shift},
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


def items_or_sig(C, id_, job, g, fr, what, checks):
    """item checks when the scene reports its items (framework), else hero-sprite tracking by colour (older commits).
    checks: list of (name, problems) computed from the items"""
    if IT.has_items(fr):
        probs = [f'{n}: {p}' for n, p in checks if p]
        m = {'frames': len(fr)}
        C.rep.add(id_, 'motion', 'fail' if probs else 'pass', (what + ': ' + '; '.join(probs)) if probs else '', metrics=m,
                  images=[C.rep.img(id_, sheet(fr, None), 2)] if probs and fr else [], **tags(job))
    else:
        report_track(C, id_, job, fr, job['game'], what)


def anchor_probs(fr):
    w, bad = IT.anchored(fr, tol=TH['anchor_px'])
    return f'{len(bad)} items left their map anchor by more than {TH["anchor_px"]} px: {IT.ids_summary(bad)}' if bad else ''


def pop_probs(fr, follow=True):
    p = IT.pops(fr, follow=follow)
    return f'{len(p)} items popped in or out away from the screen edges without a fade: ' + ', '.join(f'{i} {d} at frame {n}' for n, i, d in p[:6]) if p else ''


def vanish_probs(fr):
    out = []
    for a, b in zip(fr, fr[1:]):
        ka, kb = IT.geom(a)[0], IT.geom(b)[0]
        if ka and kb and kb > ka * 1.0001: out += IT.vanished(a, b)
    return f'{len(out)} items vanished while zooming in although still on screen: {IT.ids_summary(sorted(set(out)))}' if out else ''


async def scatter(C, job, g, geo, px, cx, cy):
    """D5: wheel zoom in, 8 % steps: no scattered item that is wholly on screen vanishes"""
    id_ = cid('motion', 'scatter', job); game = job['game']
    await g.cap_start(); await g.wheel(cx, cy, [-38.5] * 8); fr = fill(await g.cap_stop(('base', 'after', 'ids', 'fin')))
    if IT.has_items(fr):
        out = []; pairs = 0
        for a, b in zip(fr, fr[1:]):
            ka, kb = IT.geom(a)[0], IT.geom(b)[0]
            if ka and kb and kb > ka * 1.0001: pairs += 1; out += IT.vanished(a, b, kinds=('scatter',))
        n = sum(1 for it in (IT.its(fr[0]) or []) if it['kind'] == 'scatter')
        if not n and not out: return C.rep.add(id_, 'motion', 'skip', 'no scattered items in this scene at this view', **tags(job))
        return C.rep.add(id_, 'motion', 'fail' if out else 'pass', f'{len(out)} scattered items vanished while zooming in ({pairs} steps): {IT.ids_summary(sorted(set(out)))}' if out else '',
                         metrics={'steps': pairs, 'scatter_items': n, 'vanished': len(out)}, images=[C.rep.img(id_, sheet(fr, None), 2)] if out else [], **tags(job))
    cols = SCATTER_SIG.get(game)
    if not cols: return C.rep.add(id_, 'motion', 'skip', 'no scattered items in this scene', **tags(job))
    vin = ain = pairs = 0
    for a, b in zip(fr, fr[1:]):
        if not a.k() or not b.k() or a.k() == b.k(): continue
        r = detect.scatter_identity(a, b, cols, join=1); pairs += 1; vin += r['vanish_interior']; ain += r['appear_interior']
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


async def fresh_same(C, job, g, f):
    """D2 against a fresh page opened at the same view and clock ('fresh-open equality')"""
    V = await g.view(); game = job['game']
    sv = {'prog': {game: {'s': [], 'r': [], 't': 0, 'v': {k: V[k] for k in ('z', 'cx', 'cy') if k in V}}}}
    g2 = await C.S.game(game, job['vp'], theme=job.get('theme'), save=sv, size=tuple(g.pg.viewport_size.values()) if g.pg.viewport_size else None)
    try:
        await g2.ev("if (window.KM_SCENE) KM_SCENE.instant = true"); await g2.freeze(200000); await g2.set_view(**{k: V[k] for k in V if k in ('z', 'cx', 'cy', 'lam', 'phi', 'zoom')}); f2 = await g2.one(('fin', 'base', 'after', 'ids'))
    finally: await g2.close()
    if (f.W, f.H) != (f2.W, f2.H): return False, -1, -1, None
    X = np.any(buf(f) != buf(f2), axis=2)
    # not judged where the map itself differs (a place the test's own taps selected): the scene is what is compared
    if f.base is not None and f2.base is not None and f.base.any() and f2.base.any(): X &= np.all(f.rgb('base') == f2.rgb('base'), axis=2)
    ok, big = same_view_ok(X)
    return ok, int(X.sum()), big, np.hstack([buf(f), buf(f2), (X[:, :, None] * np.array([255, 60, 40])).astype(np.uint8)])


async def tween(C, job, g, geo, px, cx, cy):
    """double tap, clock stepped 16.7 ms: map-anchored items stay on their anchors, nothing pops; the settled view is
    the same picture as a fresh page opened at that view"""
    id_ = cid('motion', 'tween', job)
    await g.cap_start()
    await g.dbl(cx, cy)
    for _ in range(30): await g.step(16.7); await g.frames(1)
    fr = fill(await g.cap_stop(('base', 'after', 'ids', 'fin'), every=1))
    await g.freeze(200000); f = await g.one(('fin', 'base', 'after', 'ids'))
    ok, n, big, im = await fresh_same(C, job, g, f) if job['game'] not in C.globes else (True, 0, 0, None)
    items_or_sig(C, id_, job, g, fr, 'double tap, clock stepped 16.7 ms', [('anchors', anchor_probs(fr)), ('pops', pop_probs(fr))])
    if not ok: C.rep.amend(id_, f'the settled view differs from a fresh page at the same view by {n} px (largest blob {big})', fresh_px=n, fresh_blob=big)
    if not ok and im is not None: next(c for c in reversed(C.rep.checks) if c['id'] == id_)['images'].append(C.rep.img(id_ + '.fresh', im, 2))


async def fit(C, job, g, geo, px, cx, cy):
    """the fit button: back at the view the game opened at, the picture equals the opening one (same clock) and nothing
    was placed again; where the fit view is another view by design (a game that opens on part of its map: nyhd), the
    picture equals a fresh page opened at that view"""
    id_ = cid('motion', 'fit', job)
    await g.cap_start(); await g.pg.click('#zfit')
    for _ in range(50): await g.step(16.7); await g.frames(1)
    fr = fill(await g.cap_stop(('base', 'after', 'ids', 'fin')))
    await g.freeze(200000); f = await g.one(('fin', 'base', 'after', 'ids')); f0 = g.home; v = await g.view(); h = g.home_view
    probs = []; ims = []
    home = all(abs(v[q] - h[q]) < 1e-6 * max(1, abs(h[q])) for q in ('z', 'cx', 'cy') if q in h)
    if home:
        X = np.any(buf(f) != buf(f0), axis=2) if (f.W, f.H) == (f0.W, f0.H) else np.ones((2, 2), bool); ok, big = same_view_ok(X)
        if not ok: probs.append(f'{int(X.sum())} px differ from the opening picture (largest blob {big})'); ims = [C.rep.img(id_, np.hstack([buf(f0), buf(f)]), 2)] if f.W == f0.W else []
        if g.fw:
            pl = await stat(g, 'place') - g.place0
            if pl: probs.append(f'{pl} re-placements (the layout signature changed)')
    else:
        ok, n, big, im = await fresh_same(C, job, g, f)
        if not ok: probs.append(f'the fit view ({v}) differs from a fresh page at that view by {n} px'); ims = [C.rep.img(id_, im, 2)] if im is not None else []
    if h.get('z') and v.get('z') and abs(v['z'] - h['z']) < 1e-9 and not home: probs.append(f'the fit button does not return to the view the game opened at ({v} vs {h})')
    p = pop_probs(fr) if IT.has_items(fr) else ''
    if p: probs.append(p)
    C.rep.add(id_, 'motion', 'fail' if probs else 'pass', '; '.join(probs), metrics={'frames': len(fr), 'at_opening_view': home}, images=ims, **tags(job))


async def pinch(C, job, g, geo, px, cx, cy):
    """touch: two-finger pinch out and in, 16 steps each: items stay on their anchors, none vanishes while zooming in"""
    id_ = cid('motion', 'pinch', job)
    if not g.is_touch: return C.rep.add(id_, 'motion', 'skip', 'no touch on this viewport (see motion.wheel)', **tags(job))
    await g.cap_start(); await g.pinch(cx, cy, 80, 240, 16, settle=False); await g.pinch(cx, cy, 240, 90, 16); fr = fill(await g.cap_stop(('base', 'after', 'ids', 'fin')))
    items_or_sig(C, id_, job, g, fr, 'pinch out and in, 16 steps each', [('anchors', anchor_probs(fr)), ('zoom in', vanish_probs(fr)), ('pops', '' if job['game'] in C.globes else pop_probs(fr))])   # globes: items fade by their angle to the viewer, which a zoom changes; not judged here (rotate does)


async def wheel(C, job, g, geo, px, cx, cy):
    """mouse: 14 wheel steps in and 14 out: items stay on their anchors, none vanishes while zooming in"""
    id_ = cid('motion', 'wheel', job)
    if g.is_touch: return C.rep.add(id_, 'motion', 'skip', 'touch viewport (see motion.pinch)', **tags(job))
    await g.cap_start(); await g.wheel(cx, cy, [-40] * 14 + [40] * 14); fr = fill(await g.cap_stop(('base', 'after', 'ids', 'fin')))
    items_or_sig(C, id_, job, g, fr, 'wheel 14 steps in and out', [('anchors', anchor_probs(fr)), ('zoom in', vanish_probs(fr)), ('pops', '' if job['game'] in C.globes else pop_probs(fr))])


async def idle(C, job, g, geo, px, cx, cy):
    """still home view, clock stepped 250 ms: nothing appears or disappears away from an edge without a fade"""
    id_ = cid('motion', 'idle', job)
    await g.pg.click('#zfit'); await g.settle(); await g.freeze(200000); await g.repaint()
    await g.cap_start()
    for _ in range(int(C.args.idle_s * 4)): await g.step(250); await g.frames(1)
    fr = fill(await g.cap_stop(('base', 'after', 'ids', 'fin')))
    if not IT.has_items(fr) and not heroes(job['game']): return C.rep.add(id_, 'motion', 'skip', 'no hero sprites to follow in this scene', **tags(job))
    items_or_sig(C, id_, job, g, fr, f'{C.args.idle_s} s idle, clock stepped 250 ms', [('pops', pop_probs(fr, follow=False))])


async def clock(C, job, g, geo, px, cx, cy):
    """the home view with the clock stepped through 150 s in 25 s jumps (every mover somewhere else on its path,
    every time fade at another phase): no sprite pixel off its surface (the cut-sprite counter stays 0)"""
    id_ = cid('motion', 'clock', job)
    if not g.fw: return C.rep.add(id_, 'motion', 'skip', 'scene not on the decoration framework (no KM_SCENE.stats)', **tags(job))
    await g.pg.click('#zfit'); await g.settle(); await g.freeze(200000); await g.repaint(); await guard_take(g)
    n = 0; seen = set()
    for k in range(6):
        await g.step(25000); await g.repaint(); its = await g.ev("KM_TEST.items() || []"); seen |= {i['id'] for i in its}
    v = await g.view(); await g.set_view(z=v['z'] * 2.5); await g.repaint(); f = await g.one(('fin',)); k = f.k() or 1
    for j in range(4):   # and the same at 2.5x, panned a little each time
        await g.step(9000); v = await g.view(); await g.set_view(cx=v['cx'] + (1 if j % 2 else -1) * f.W * .1 / k); await g.repaint()
    n = await guard_take(g)
    C.rep.add(id_, 'motion', 'fail' if n else 'pass', gmsg(n, g)[2:] if n else '', metrics={'guard': n, 'items_seen': len(seen)}, **tags(job))


async def resize(C, job, g, geo, px, cx, cy):
    """through six window sizes and back: no error, the same picture as before and as a fresh page at that view"""
    id_ = cid('motion', 'resize', job)
    w0, h0 = g.pg.viewport_size['width'], g.pg.viewport_size['height']
    f0 = await g.one(('fin', 'ids')); v0 = await g.view()
    sizes = [(w0 - 4, h0), (w0, h0 - 40), (max(320, int(w0 * .7)), h0), (390, 844), (844, 390), (w0, h0)]
    for w, h in sizes:
        await g.pg.set_viewport_size({'width': w, 'height': h}); await g.pg.wait_for_timeout(120); await g.frames(3)
    await g.repaint(); f1 = await g.one(('fin', 'base', 'after', 'ids')); errs = await g.errs()
    if f0.W != f1.W or f0.H != f1.H:
        return C.rep.add(id_, 'motion', 'fail', f'buffer size changed from {f0.W}x{f0.H} to {f1.W}x{f1.H} after returning to the first size', **tags(job))
    v1 = await g.view(); same = all(abs(v1[q] - v0[q]) < 1e-9 * max(1, abs(v0[q])) for q in v0 if q in ('z', 'cx', 'cy', 'lam', 'phi', 'zoom'))
    X = np.any(buf(f0) != buf(f1), axis=2) if same else np.zeros((2, 2), bool); ok, big = same_view_ok(X)   # a narrow window may clamp the view: then only the fresh page is compared
    fok, fn, fbig, fim = await fresh_same(C, job, g, f1) if job['game'] not in C.globes else (True, 0, 0, None)
    bad = (not ok) or errs or not fok
    msg = ('; '.join(errs) + ' ' if errs else '') + (f'{int(X.sum())} px differ after resizing through {len(sizes)} sizes and back' if not ok else '') + (f'; {fn} px differ from a fresh page at the same view' if not fok else '')
    C.rep.add(id_, 'motion', 'fail' if bad else 'pass', msg.strip('; '),
              metrics={'px': int(X.sum()), 'largest_blob': big, 'fresh_px': fn, 'view_kept': same}, images=([C.rep.img(id_, np.hstack([buf(f0), buf(f1), (X[:, :, None] * np.array([255, 60, 40])).astype(np.uint8)]), 2)] if not ok else []) + ([C.rep.img(id_ + '.fresh', fim, 2)] if not fok and fim is not None else []), **tags(job))


async def dock(C, job, g, geo, px, cx, cy):
    """the keyboard dock sliding up and down (clock frozen): every frame in between is the map shifted rigidly (or
    unchanged), the scene is not placed again, and every prop keeps its map place"""
    id_ = cid('motion', 'dock', job)
    if not g.is_touch: return C.rep.add(id_, 'motion', 'skip', 'no on-screen keyboard on this viewport', **tags(job))
    p0 = await stat(g, 'place')
    await g.cap_start()
    if g.kt: await g.ev("KM_TEST.select(0)")
    else: await g.tap(cx, cy)
    for _ in range(24): await g.frames(1); await g.pg.wait_for_timeout(17)   # the slide is a CSS transition: real time, the scene's clock stays frozen
    await g.pg.wait_for_timeout(350); await g.repaint()
    await g.ev("(()=>{const b=document.querySelector('.khide');for(const t of ['pointerdown','pointerup'])b.dispatchEvent(new PointerEvent(t,{bubbles:true}))})()")
    for _ in range(24): await g.frames(1); await g.pg.wait_for_timeout(17)   # the slide is a CSS transition: real time, the scene's clock stays frozen
    await g.pg.wait_for_timeout(350); await g.repaint()
    fr = fill(await g.cap_stop(('base', 'after', 'ids', 'fin')))
    tex = obj = pairs = 0; acc = None
    for a, b in zip(fr, fr[1:]):
        r = detect.rigid_or_fixed(a, b)
        if r is None: continue
        pairs += 1; tex += r['texture']; obj += r['object']; acc = r['mask'] if acc is None else (acc | r['mask']) if acc.shape == r['mask'].shape else acc
    n = max(1, pairs); probs = []
    if (tex + obj) / n > TH['pan_unexplained_px']: probs.append(f'{round(obj / n, 1)} px/frame of decoration jumped, {round(tex / n, 1)} px/frame crawled while the keyboard moved')
    moved = sorted({i for a, b in zip(fr, fr[1:]) for i in IT.moved(a, b)})
    if moved: probs.append(f'{len(moved)} props left their map place: {IT.ids_summary(moved)}')
    rp = await stat(g, 'place') - p0
    if rp: probs.append(f'the scene was placed again {rp} times (the keyboard must not change the layout signature)')
    C.rep.add(id_, 'motion', 'fail' if probs else 'pass', '; '.join(probs),
              metrics={'pairs': pairs, 'object_px_per_frame': round(obj / n, 1), 'texture_px_per_frame': round(tex / n, 1), 'replaced': rp}, images=[C.rep.img(id_, sheet(fr, acc), 2)] if probs and fr else [], **tags(job))


async def rotate(C, job, g, geo, px, cx, cy):
    """globes: turn the globe by a drag and back by the same drag: the first and last frames agree; items fade at the
    limb instead of popping"""
    id_ = cid('motion', 'rotate', job)
    f0 = await g.one(('fin', 'ids'))
    steps = [(-6 * px, 0)] * 10
    await g.cap_start(); await g.drag(cx, cy, [(-16, 0)] + steps, settle=True); await g.drag(cx, cy, [(16, 0)] + [(-a, -b) for a, b in steps], settle=True)
    fr = fill(await g.cap_stop(('base', 'after', 'ids', 'fin')))
    f1 = await g.one(('fin', 'ids'))
    X = np.any(buf(f0) != buf(f1), axis=2); ok, big = same_view_ok(X)
    if IT.has_items(fr): ev = IT.pops(fr, follow=False, amin=.75); evs = ', '.join(f'{i} {d}' for _, i, d in ev[:5])
    else: ev = [e for e in track_all(fr, job['game']) if e['type'] in ('pop_in', 'pop_out')]; evs = ''
    bad = not ok or ev
    C.rep.add(id_, 'motion', 'fail' if bad else 'pass', (f'{int(X.sum())} px differ after turning the globe and back' if not ok else '') + (f'; {len(ev)} sprite pops while turning {evs}' if ev else ''),
              metrics={'px': int(X.sum()), 'largest_blob': big, 'pops': len(ev)}, images=[C.rep.img(id_, np.hstack([buf(f0), buf(f1)]), 2)] if not ok else [], **tags(job))


async def sheet_case(C, job, g, geo, px, cx, cy):
    """contact sheet for review (not a check of its own): the home view, then three frames of a drag at 2x zoom
    (globes: at the home zoom) at the same clock. Shown under 'Sheets' in index.html"""
    id_ = cid('motion', 'sheet', job)
    await g.pg.click('#zfit'); await g.settle(); await g.freeze(6000); await g.repaint(); f0 = await g.one(('fin',))
    if job['game'] not in C.globes: v = await g.view(); await g.set_view(z=v['z'] * 2); await g.repaint()
    await g.cap_start(); await g.drag(cx, cy, [(-6 * px, -4 * px)] + [(-5 * px, -3 * px)] * 14, settle=True)
    fr = [f for f in await g.cap_stop(('fin',)) if f.fin is not None]
    ims = [buf(f0)] + ([buf(fr[i]) for i in (2, len(fr) // 2, len(fr) - 1)] if len(fr) > 3 else [])
    h = max(i.shape[0] for i in ims); ims = [np.pad(i, ((0, h - i.shape[0]), (0, 3), (0, 0)), constant_values=255) for i in ims]
    C.rep.add(id_, 'motion', 'pass', 'home view, then a drag at 2x zoom (clock frozen at 6 s)', metrics={'sheet': True, 'frames': len(fr)}, images=[C.rep.img(id_, np.hstack(ims), 1)], **tags(job))


async def guard(C, job, g, geo, px, cx, cy):
    id_ = cid('motion', 'guard', job)
    if not g.fw:
        return C.rep.add(id_, 'motion', 'skip', 'scene not on the decoration framework (no KM_SCENE.stats)', **tags(job))
    gd = g.guard_total + await guard_take(g)
    C.rep.add(id_, 'motion', 'fail' if gd else 'pass', f'{gd} sprite pixels were cut by the surface guard over all cases' if gd else '', metrics={'guard': gd}, **tags(job))


ALIGN_HIDE = ("#lbl,#xf,#xfl,header.bar,#dock,.zoom,#mini,#card,.arrow,.offarrow,#spot,#gpanel,#toast,#wipe,#pmsg,.over"
              "{visibility:hidden!important}")
GEOM_JS = """(() => { const c = document.querySelector('#pc'), s = c._s, r = c.getBoundingClientRect(), st = document.querySelector('#stage').getBoundingClientRect(), v = __kmDbg().v, d = devicePixelRatio || 1;
  const k = v.s ? v.s * v.z : 0; return { W: s.W, H: s.H, dpr: d, l: r.left, t: r.top, w: r.width, h: r.height, st: [st.left, st.top, st.right, st.bottom], k,
    ox: k ? v.cx * k - s.W / 2 : null, oy: k ? v.cy * k - s.H / 2 : null, fr: s.fr ? [s.fr.mox, s.fr.moy] : null, transform: getComputedStyle(c).transform } })()"""


async def align_once(C, job, g, what):
    """one look at the screen: whole device pixels per game pixel, from a whole device pixel; a flat map's camera on whole
    game pixels; and every sampled device pixel of the screen shows the colour of the game pixel the tap maths (the
    canvas rect, as toGame()) maps it to: the pixel whose id the hit test reads"""
    import random, io, base64
    from PIL import Image
    probs = []; G = await g.ev(GEOM_JS); d = G['dpr']
    sx, sy = G['w'] * d / G['W'], G['h'] * d / G['H']
    if abs(sx - round(sx)) > 1e-3 or abs(sy - round(sy)) > 1e-3 or abs(sx - sy) > 1e-3: probs.append(f'{what}: {sx:.4f} x {sy:.4f} device px per game pixel (not a whole number)')
    if abs(G['l'] * d - round(G['l'] * d)) > 1e-3 or abs(G['t'] * d - round(G['t'] * d)) > 1e-3: probs.append(f'{what}: the map starts between device pixels ({G["l"] * d:.3f}, {G["t"] * d:.3f})')
    if G['transform'] not in ('none', ''): probs.append(f'{what}: the map canvas is transformed ({G["transform"]})')
    if G['k'] and job['game'] not in C.globes:
        if abs(G['ox'] - round(G['ox'])) > 1e-6 or abs(G['oy'] - round(G['oy'])) > 1e-6: probs.append(f'{what}: the camera is off the game-pixel lattice ({G["ox"]:.4f}, {G["oy"]:.4f})')
        elif G['fr'] and [round(G['ox']), round(G['oy'])] != list(G['fr']): probs.append(f'{what}: the raster was drawn for another camera ({G["fr"]} vs {round(G["ox"])}, {round(G["oy"])})')
    # art versus tap mask: the screen against the canvas's own pixels (the id raster is painted pixel for pixel into them)
    await g.ev("css => { let e = document.getElementById('vt-align'); if (!e) { e = document.createElement('style'); e.id = 'vt-align'; document.head.appendChild(e) } e.textContent = css }", ALIGN_HIDE)
    await g.frames(2)
    try:
        raw = await g.pg.screenshot(animations='disabled', caret='hide')
        px = await g.ev("KM_TEST.pixels()")
    finally: await g.ev("document.getElementById('vt-align').remove()")
    shot = np.asarray(Image.open(io.BytesIO(raw)).convert('RGB')); W, H = px['W'], px['H']
    rgb = np.frombuffer(base64.b64decode(px['rgba']), np.uint8).reshape(H, W, 4)[:, :, :3]
    x0, y0 = max(G['l'], G['st'][0]), max(G['t'], G['st'][1]); x1, y1 = min(G['l'] + G['w'], G['st'][2], shot.shape[1] / d), min(G['t'] + G['h'], G['st'][3], shot.shape[0] / d)
    rnd = random.Random(7); bad = n = 0; ex = None
    for _ in range(4000):
        X = rnd.randrange(int(np.ceil(x0 * d)), int(np.floor(x1 * d))); Y = rnd.randrange(int(np.ceil(y0 * d)), int(np.floor(y1 * d)))
        cx, cy = (X + .5) / d, (Y + .5) / d   # the CSS point a finger (or the mouse) on this device pixel reports
        gx, gy = int((cx - G['l']) / G['w'] * W), int((cy - G['t']) / G['h'] * H)   # toGame(), floored as pick() reads it
        if not (0 <= gx < W and 0 <= gy < H): continue
        n += 1
        if tuple(shot[Y, X]) != tuple(rgb[gy, gx]):
            bad += 1
            if ex is None: ex = (X, Y, gx, gy, tuple(int(v) for v in shot[Y, X]), tuple(int(v) for v in rgb[gy, gx]))
    if bad: probs.append(f'{what}: {bad} of {n} sampled screen pixels do not show the game pixel the tap maps to (first: device {ex[:2]} -> game {ex[2:4]}, screen {ex[4]}, art {ex[5]})')
    return probs, {'dev_per_px': round(sx, 4), 'samples': n, 'mismatch': bad}


async def align(C, job, g, geo, px, cx, cy):
    """drag, fling (a fast drag let go mid-move), zoom (pinch on touch screens, the wheel with a mouse) and turning the
    device: after each, the art sits on whole device pixels with integer scaling, the camera on whole game pixels, nothing
    drifts after the finger lifts, and the screen shows exactly the pixels the tap maths reads (docs/maps/hit-testing.md)"""
    id_ = cid('motion', 'align', job); probs = []; m = {}
    if not g.kt: return C.rep.add(id_, 'motion', 'skip', 'needs the ?test hook', **tags(job))
    p, m['start'] = await align_once(C, job, g, 'at the start'); probs += p
    await g.drag(cx, cy, [(-8 * px, -6 * px)] + [(-px, -px if i % 2 else 0) for i in range(12)], settle=True); await g.repaint()
    p, m['drag'] = await align_once(C, job, g, 'after a drag'); probs += p
    await g.drag(cx, cy, [(9 * px, 5 * px)] * 3 + [(-31 * px, -17 * px)] * 2, settle=None)
    v0 = await g.view()
    if g.is_touch: await g.touch('touchEnd', [])
    else: await g.pg.mouse.up()
    for _ in range(20): await g.step(16.7); await g.frames(1)
    v1 = await g.view()
    drift = {q: round(v1[q] - v0[q], 6) for q in v0 if q in ('z', 'cx', 'cy', 'phi', 'zoom') and isinstance(v0[q], (int, float)) and abs(v1[q] - v0[q]) > 1e-9}
    if drift: probs.append(f'after a fling the view drifted once the finger lifted: {drift}')
    await g.freeze(200000); await g.repaint(); p, m['fling'] = await align_once(C, job, g, 'after a fling'); probs += p
    if g.is_touch: await g.pinch(cx, cy, 90, 230, 9)
    else: await g.wheel(cx, cy, [-60] * 5 + [25] * 2)
    await g.repaint(); p, m['zoom'] = await align_once(C, job, g, 'after a zoom'); probs += p
    w0, h0 = g.pg.viewport_size['width'], g.pg.viewport_size['height']
    for (w, h), what in (((h0, w0), 'turned on its side'), ((w0, h0), 'turned back')):
        await g.pg.set_viewport_size({'width': w, 'height': h}); await g.pg.wait_for_timeout(250); await g.frames(3); await g.repaint()
        p, m[what] = await align_once(C, job, g, what); probs += p
    C.rep.add(id_, 'motion', 'fail' if probs else 'pass', '; '.join(probs)[:700], metrics=m, **tags(job))


CASES = {'align': align, 'pan': pan, 'fastpan': fastpan, 'release': release, 'zoomtrip': zoomtrip, 'history': history, 'scatter': scatter, 'tween': tween, 'fit': fit,
         'pinch': pinch, 'wheel': wheel, 'idle': idle, 'clock': clock, 'resize': resize, 'dock': dock, 'rotate': rotate, 'sheet': sheet_case, 'guard': guard}
