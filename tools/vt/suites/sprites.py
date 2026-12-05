"""sprites: moving and standing decorations (docs/visual_testing.md 6.4).

on water  a sprite that belongs on water has no land inside its box, at the home view and in every frame of a pan
under ui  at the home view no sprite lies under the header, answer panel, zoom buttons, overview or arrows
edges     during a pan a sprite slides off a screen edge; it never pops in or out away from an edge
count     a game with a scene draws something at its home view (a scene that silently places nothing fails)
path      every moving sprite at 120 Hz: whole pixels, no jump, no jitter, mirrored only at turns, no pop, on its surface
          (spath.py)

Games on the decoration framework report their items (KM_SCENE.items: id, kind, x, y, w, h, a) and are checked
from that list; 'water' is then the framework's cut-sprite counter (KM_SCENE.stats.guard: every sprite pixel off its
surface, water or land, is counted and not drawn) over the pan and 150 s of clock at the home view. Commits from
before the framework (A/B mode) are followed by their hero sprites' colours (sig.py)."""
import numpy as np
import detect, sig, items as IT
from suites import cid, tags, buf, outline, inter
from suites.motion import fill, track_all
from spath import run_path

WATER = {'phi': ['sun', 'bangka'], 'php': ['sun'], 'mnl': ['sun', 'ship'], 'nyhd': ['steamer'], 'nyc': ['ferry'], 'ny': ['laker', 'sloop'], 'usa': ['schooner']}
UI_KEYS = ('header', 'sheet', 'zoom', 'mini', 'prev', 'next', 'prevcap', 'nextcap', 'kbd')


def to_buf(r, pc, W, H):
    return [(r[0] - pc[0]) / (pc[2] - pc[0]) * W, (r[1] - pc[1]) / (pc[3] - pc[1]) * H, (r[2] - pc[0]) / (pc[2] - pc[0]) * W, (r[3] - pc[1]) / (pc[3] - pc[1]) * H]


async def run(C, job):
    game = job['game']; heroes = sig.SIG.get(game, {})
    g = await C.S.game(game, job['vp'], theme=job.get('theme'))
    try:
        await g.ev("if (window.KM_SCENE) { KM_SCENE.instant = true; KM_SCENE.record = true }")
        await g.freeze(200000); await g.repaint()
        f = await g.one(('base', 'after', 'ids', 'fin')); ui = await g.ui()
        has_items = await g.ev("!!(window.KM_SCENE && KM_SCENE.items)")
        art = await g.ev("(() => { const k = (window.__kmDbg && __kmDbg().key); return !!(window.KM_ART && KM_ART[k] && KM_ART[k].deco) })()")
        drew = f.base is not None and f.after is not None and bool(np.any(f.rgb('after') != f.rgb('base')))
        fw = await g.ev("!!(window.KM_SCENE && KM_SCENE.stats)")
        if fw: await g.ev("KM_SCENE.stats.guard = 0; KM_SCENE.stats.by = null")
        # count
        n_items = len(await g.ev("KM_TEST.items() || []")) if fw else None
        C.rep.add(cid('sprites', 'count', job), 'sprites', 'pass' if drew or not art else 'fail', '' if drew or not art else 'the scene drew nothing at the home view', metrics={'scene': art, 'drew': drew, 'items': n_items}, **tags(job))
        # path: every moving sprite at 120 Hz over its whole period (tools/vt/spath.py)
        if fw: await run_path(C, cid('sprites', 'path', job), job, g)
        else: C.rep.add(cid('sprites', 'path', job), 'sprites', 'skip', 'scene not on the decoration framework', **tags(job))
        if not heroes and not has_items:
            for c in ('water', 'ui', 'edges'): C.rep.add(cid('sprites', c, job), 'sprites', 'skip', 'no hero sprites in this scene (until it reports KM_SCENE.items)', **tags(job))
            return
        pc = ui['pc']; W, H = f.W, f.H
        boxes = {k: to_buf(ui[k], pc, W, H) for k in UI_KEYS if k in ui}
        if has_items:
            items = await g.ev("KM_TEST.items() || []")
            # the sprite itself, without the reach of its extras (a sun's glow, a wake): those may pass under a panel
            spr = [{'name': it.get('id'), 'box': [it['x'] + it.get('e', 0), it['y'] + it.get('e', 0), it['x'] + it['w'] - it.get('e', 0), it['y'] + it['h'] - it.get('e', 0)], 'kind': it.get('kind')} for it in items if it.get('a', 1) > 0 and it.get('kind') in ('prop', 'mover', 'frame')]
        else:
            spr = []
            for name, cols in heroes.items():
                for b in detect.blobs(f, cols, min_area=8, join=2):
                    spr.append({'name': name, 'box': [b['x0'], b['y0'], b['x1'], b['y1']], 'blob': b})
        under = sorted({f'{s["name"]} under the {k}' for s in spr for k, r in boxes.items() if inter(s['box'], r, 0)})
        ims = [C.rep.img(cid('sprites', 'ui', job), outline(buf(f), [s['box'] for s in spr] + list(boxes.values()), (255, 60, 40)), 3)] if under else []
        C.rep.add(cid('sprites', 'ui', job), 'sprites', 'fail' if under else 'pass', '; '.join(under), metrics={'sprites': len(spr)}, images=ims, **tags(job))
        # on water and edges, during a pan with frozen time
        water = WATER.get(game, [])
        if job['game'] not in C.globes:
            await g.zoom_by(2.5); await g.repaint()
        geo = await g.geom(); px = geo['px']; cx, cy = await g.stage_point(.5, .4)
        await g.cap_start(); await g.drag(cx, cy, [(-8 * px, -6 * px)] + [(-2 * px, -px)] * 20, settle=True); fr = fill(await g.cap_stop(('base', 'after', 'ids', 'fin')))
        if fw:
            await g.pg.click('#zfit'); await g.settle(); await g.freeze(200000)
            for k in range(6): await g.step(25000); await g.repaint()
            gd = await g.ev("KM_SCENE.stats.guard || 0"); by = await g.ev("KM_SCENE.stats.by || {}")
            C.rep.add(cid('sprites', 'water', job), 'sprites', 'fail' if gd else 'pass', f'{gd} sprite pixels fell off their surface (land under a water sprite or the reverse) and were cut: ' + ', '.join(f'{k} {v}' for k, v in sorted(by.items())[:6]) if gd else '',
                      metrics={'guard': gd, 'by': by, 'frames': len(fr)}, **tags(job))
            ev = IT.pops(fr, amin=.35)
            C.rep.add(cid('sprites', 'edges', job), 'sprites', 'fail' if ev else 'pass', f'{len(ev)} items appeared or vanished away from a screen edge during a pan: ' + ', '.join(f'{i} {d}' for _, i, d in ev[:6]) if ev else '',
                      metrics={'events': len(ev)}, **tags(job))
            return
        fr = [f] + fr
        land = []
        for i, fx in enumerate(fr):
            for name in water:
                for b in detect.blobs(fx, heroes[name], min_area=8, join=2):
                    if b['land_box'] > 0: land.append((i, name, b['land_box']))
        names = sorted({n for _, n, _ in land})
        C.rep.add(cid('sprites', 'water', job), 'sprites', 'fail' if land else 'pass' if water else 'skip',
                  f'{", ".join(names)} over land in {len({i for i, _, _ in land})} of {len(fr)} frames (up to {max(x[2] for x in land)} land px in the box)' if land else '' if water else 'no water sprites in this scene',
                  metrics={'frames': len(fr), 'frames_on_land': len({i for i, _, _ in land})}, **tags(job))
        ev = [e for e in track_all(fr, game) if e['type'] in ('pop_in', 'pop_out')]
        C.rep.add(cid('sprites', 'edges', job), 'sprites', 'fail' if ev else 'pass', f'{len(ev)} sprites appeared or vanished away from a screen edge during a pan (' + ', '.join(sorted({e["sprite"] for e in ev})) + ')' if ev else '',
                  metrics={'events': len(ev)}, **tags(job))
    finally: await g.close()
