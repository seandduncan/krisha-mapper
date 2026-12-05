"""golden: image regression (docs/visual_testing.md section 7). Every golden is taken with the clock frozen from page
start, moved to 4000 ms, seed 12345, after the fonts loaded: the same code gives the same pixels, bit for bit.
States are reached through KM_TEST when the app has it, else (older commits, A/B mode) through the saved game and
real clicks, which reach the same pixels."""
import json, os
import numpy as np
import imgdiff
from kmh import req_ids, subset
from scenarios import STATES, T_GOLD
from suites import cid, tags, buf, tname


def save_for(game, state, root):
    st = STATES[state]
    if st.get('solve'):
        ids = [i for i, _ in subset(req_ids(game, root), st['solve'])]
        return {'prog': {game: {'s': ids, 'r': [], 't': 0}}}
    return None


async def reach(g, C, state, game):
    """bring an opened page (mode already entered) to a state; returns False if this app cannot reach it"""
    st = STATES[state]; kt = g.kt and not C.ab
    if st.get('zoom'): await g.zoom_by(st['zoom'])
    if 'select' in st:
        if kt: await g.ev("KM_TEST.select(%d)" % st['select'])
        else:
            x, y = await g.stage_point(.5, .35); await g.tap(x, y)
        await g.pg.wait_for_timeout(350)
    if st.get('finish'):
        if not kt: return False
        await g.ev("KM_TEST.finish()"); await g.settle(); await g.pg.wait_for_timeout(3000)   # win dialog after 900 ms; bursts gone after ~2 s
    if st.get('open'):
        what = st['open']
        if kt: await g.ev("w => KM_TEST.open(w)", what)
        elif what == 'settings': await g.pg.click('#gear')
        elif what == 'games': await g.pg.click('#listbtn')
        elif what == 'pause': await g.pg.click('#pause')
        elif what == 'places': await g.pg.click('#dfind')
        elif what.startswith('card:'): await g.ev("n => __kmOpen(n)", req_ids(game, g.root)[int(what[5:])][1])
        await g.pg.wait_for_timeout(450)
    return True


async def capture(C, job, state, root=None):
    """open a fresh page in the state and return (buffer RGB, deco mask, page screenshot path) or None"""
    game, vp, theme = job['game'], job['vp'], job.get('theme')
    st = STATES[state]
    g = await C.S.game(game, vp, mode=st['mode'], theme=theme, clock0=True, save=save_for(game, state, root or C.root), root=root)
    try:
        await g.ev("document.fonts.ready"); await g.freeze(T_GOLD - 100); await g.ev("window.__seed && __seed(12345)")
        if not await reach(g, C, state, game): return None
        # let the interface settle in real time (keyboard and zoom column transitions, the once-a-second timer text),
        # then move the clock to the golden time so the labels are laid out once more on the final layout
        await g.pg.wait_for_timeout(700); await g.freeze(T_GOLD); await g.repaint(); await g.pg.wait_for_timeout(1100)
        f = await g.one(('base', 'after', 'fin'))
        arr = buf(f) if f is not None else None; deco = None     # under a dimmed dialog the map is not repainted: page only
        if f is not None and f.base is not None and f.after is not None: deco = np.any(f.rgb('after') != f.rgb('base'), axis=2)
        p = C.rep.path(f'cap.{job["game"]}.{tname(theme)}.{vp}.{state}.page.png')
        await g.shot(p)
        errs = await g.errs()
        return arr, deco, p, errs
    finally: await g.close()


def rel(job, state, kind):
    return f'{job["game"]}/{tname(job.get("theme"))}/{job["vp"]}/{state}.{kind}.png'


async def run(C, job):
    states = job.get('states') or C.cfg['states']
    for state in states:
        r = await capture(C, job, state)
        base_id = f'golden.{job["game"]}.{tname(job.get("theme"))}.{job["vp"]}.{state}'
        if r is None:
            C.rep.add(base_id, 'golden', 'skip', 'this app has no ?test hook to reach this state', **tags(job, state=state)); continue
        arr, deco, page, errs = r
        pv = C.cfg.get('page_viewports')
        for kind in STATES[state]['golden']:
            if kind == 'page' and pv and job['vp'] not in pv: continue     # screenshots at phone and desktop only (repository size)
            if kind == 'buf' and arr is None: continue
            if kind == 'buf': C.store.golden(base_id + '.buf', rel(job, state, 'buf'), arr, 'buf', deco=deco, **tags(job, state=state))
            else:
                C.store.golden(base_id + '.page', rel(job, state, 'page'), imgdiff.load(page), 'page', **tags(job, state=state))
        try: os.remove(page)
        except OSError: pass
        if errs: C.rep.add(f'errors.golden.{job["game"]}.{tname(job.get("theme"))}.{job["vp"]}.{state}', 'errors', 'fail', '; '.join(errs)[:300], **tags(job, state=state))
