#!/usr/bin/env python3
"""Device screenshot set for review (not a check): home, play and a dialog for three representative games at the
device sizes the game must work on (phone upright and on its side, tablet both ways, laptop, large monitor).
Same frozen clock and seed as the goldens, so a before/after pair differs only where the code changed.

  python3 tools/vt/shots.py <out dir>                      every game, size and state below
  python3 tools/vt/shots.py <out dir> --games world --sizes phone,land

Files: <out dir>/<game>.<size>.<state>.png (CSS-pixel screenshots, device scale 1, so each stays small)."""
import argparse, asyncio, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from kmh import Session
from scenarios import VIEWPORTS, T_GOLD
from suites.golden import reach

SIZES = ['phone', 'land', 'tab', 'tabland', 'laptop', 'wide']
GAMES = {'world': 'settings', 'nyc': 'pause', 'bag': 'card'}     # each game shows a different dialog
STATES = ['home', 'play', 'dialog']


class _C:            # the bits of the suite context golden.reach reads
    ab = False


async def one(S, out, game, size, state):
    w, h, touch, _ = VIEWPORTS[size]
    mode = 'browse' if state == 'home' or (state == 'dialog' and GAMES[game] == 'settings') else 'learn' if GAMES[game] == 'card' and state == 'dialog' else 'play'
    g = await S.game(game, (w, h, touch, 1), mode=mode, clock0=True)
    try:
        await g.ev("document.fonts.ready"); await g.freeze(T_GOLD - 100); await g.ev("window.__seed && __seed(12345)")
        if state == 'play': await reach(g, _C, 'selected', game)       # a place picked: the keyboard is up on touch screens
        if state == 'dialog': await g.ev("w => KM_TEST.open(w)", 'card:0' if GAMES[game] == 'card' else GAMES[game])
        await g.pg.wait_for_timeout(700); await g.freeze(T_GOLD); await g.repaint(); await g.pg.wait_for_timeout(900)
        p = os.path.join(out, f'{game}.{size}.{state}.png'); await g.shot(p)
        return p, await g.errs()
    finally: await g.close()


async def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('out'); ap.add_argument('--games', default=','.join(GAMES)); ap.add_argument('--sizes', default=','.join(SIZES))
    ap.add_argument('--states', default=','.join(STATES)); ap.add_argument('--root', default=None)
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True); bad = 0
    async with Session(os.path.abspath(a.root) if a.root else None) as S:
        for game in a.games.split(','):
            for size in a.sizes.split(','):
                for state in a.states.split(','):
                    p, errs = await one(S, a.out, game, size, state)
                    print(p, ('ERRORS: ' + '; '.join(errs)) if errs else ''); bad += bool(errs)
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    asyncio.run(main())
