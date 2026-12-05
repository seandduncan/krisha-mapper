#!/usr/bin/env python3
"""globe_colours: the home globe keeps a small palette (style guide: 16 colours per asset, hard bands, no dither).

    ~/.venvs/km/bin/python tools/checks/globe_colours.py [--vp phone,desktop] [--themes classic,aurora,desk] [-v]
    exit 0 = every theme within its cap, 1 = over a cap or a page error

Renders the home screen of The World in headless Chromium through tools/vt (offline, virtual clock), at several
moments of the spin, and counts the distinct RGB colours of the final frame on the globe: the disc and its atmosphere rim (the pixels with
(x + .5 - cx)^2 + (y + .5 - cy)^2 < (R + 2.2)^2), the NY heart included, space excluded. The satellite's box is left out
when it passes in front of the disc (a sprite of its own palette, flying over the planet).
Caps: Blue Marble (classic), the procedural globe this check was written for: 16 per frame and over all frames.
Aurora and Desk Globe use flat land colours and their own scenes: capped at what they measured when the check was
written, so they cannot regress.
"""
import argparse, asyncio, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'vt'))
from kmh import Session  # noqa: E402

# theme id -> (cap per frame, cap over all frames)
CAPS = {'classic': (16, 16), 'aurora': (290, 770), 'desk': (38, 42)}   # aurora, desk: measured 2026-12-05 on the disc alone, before the round-1 fixes (aurora's veil blends light over land)
TIMES = [0, 2000, 7000, 15000, 26000, 41000]   # ms on the virtual clock: different longitudes, clouds, glint, satellite


def disc_colours(f, items):
    v = f.view or {}
    R = v.get('R') or 0
    img = f.rgb('fin' if f.fin is not None else 'after')
    if not R or img is None: return None
    H, W = img.shape[:2]
    cx, cy = W / 2, H / 2 + (v.get('oy') or 0)
    yy, xx = np.mgrid[0:H, 0:W]
    m = (xx + .5 - cx) ** 2 + (yy + .5 - cy) ** 2 < (R + 2.2) ** 2
    for it in items or []:
        if it.get('id') == 'satellite':
            x0, y0 = int(it['x']) - 1, int(it['y']) - 1
            m[max(0, y0):max(0, y0 + it['h'] + 2), max(0, x0):max(0, x0 + it['w'] + 2)] = False
    px = img[m].reshape(-1, 3)
    return {tuple(int(c) for c in p) for p in np.unique(px, axis=0)}


async def measure(S, theme, vp, verbose):
    g = await S.game('world', vp, mode='browse', theme=None if theme == 'classic' else ('world', theme))
    out = []
    try:
        await g.ev("if (window.KM_SCENE) { KM_SCENE.record = true }")
        await g.freeze(0); await g.frames(2)
        last = 0
        for T in TIMES:
            if T - last > 400: await g.step(T - last - 100); await g.run(100, step=50)
            else: await g.run(T - last, step=50)
            last = T
            f = await g.one(('fin', 'after'))
            items = f.m.get('items') if f else None
            cols = disc_colours(f, items) if f else None
            if cols is None: continue
            out.append(cols)
            if verbose: print(f'  {theme:8} {vp:8} t={T:6}  {len(cols):3} colours', ' '.join('%02x%02x%02x' % c for c in sorted(cols)) if verbose > 1 else '', flush=True)
        errs = await g.errs()
    finally: await g.close()
    return out, errs


async def main(a):
    vps = a.vp.split(','); themes = a.themes.split(',')
    bad = []
    async with Session() as S:
        for th in themes:
            for vp in vps:
                frames, errs = await measure(S, th, vp, a.verbose)
                if errs: bad.append(f'{th} {vp}: page errors {errs[:2]}')
                if not frames: bad.append(f'{th} {vp}: no globe frame captured'); continue
                per = max(len(c) for c in frames); allc = len(set().union(*frames))
                cap1, capn = CAPS.get(th, (16, 16))
                ok = per <= cap1 and allc <= capn
                print(f'{"ok  " if ok else "FAIL"} {th:8} {vp:8} max {per:3} per frame (cap {cap1}), {allc:3} over {len(frames)} frames (cap {capn})')
                if not ok: bad.append(f'{th} {vp}: {per}/{allc} colours, caps {cap1}/{capn}')
    for b in bad: print('FAIL', b)
    return 1 if bad else 0


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--vp', default='phone,desktop'); ap.add_argument('--themes', default=','.join(CAPS)); ap.add_argument('-v', '--verbose', action='count', default=0)
    sys.exit(asyncio.run(main(ap.parse_args())))
