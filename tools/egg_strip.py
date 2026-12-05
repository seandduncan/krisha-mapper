#!/usr/bin/env python3
"""Render the bench Easter egg (web/js/egg.js) to PNG frames, a frame strip and a GIF, for review.

    python3 tools/egg_strip.py OUTDIR [--size 195x422] [--mood spring|snow|all] [--fps 12] [--t0 0 --t1 45] [--scale 3]
                                       [--times 2,7.3,13]   (only these scene times, as stills)
                                       [--crop figures]     (only the two of them and the bench: <mood>_closeup.png)
                                       [--onion]            (with --times: each still overlaid on the one before, for pops)
                                       [--frames]           (also every frame as <mood>_NNN.png, e.g. for an Aseprite review file)

Draws KM_EGG.frame(W, H, T, {mood}) straight from the page in headless Chromium (offline, file://), so any
moment can be drawn on its own. W x H are game pixels (a 390x844 phone at the maps' 2 CSS px per game px is
195x422). Output is scaled by a whole number with nearest neighbour. Exit 1 on a page error.
"""
import argparse, asyncio, os, sys
from PIL import Image
from playwright.async_api import async_playwright

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'web')


async def main(a):
    W, H = map(int, a.size.lower().split('x'))
    moods = ['spring', 'snow'] if a.mood == 'all' else [a.mood]
    os.makedirs(a.out, exist_ok=True)
    errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width': 800, 'height': 600})
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('**/*', lambda r: r.continue_() if r.request.url.startswith('file:') else r.abort())
        await pg.goto('file://' + os.path.join(ROOT, 'index.html'))
        await pg.wait_for_function('window.KM_EGG && KM_EGG.frame')
        for mood in moods:
            times = [float(t) for t in a.times.split(',')] if a.times else \
                [a.t0 + i / a.fps for i in range(int((a.t1 - a.t0) * a.fps) + 1)]
            frames = []
            box = None
            if a.crop:
                cx, yb = await pg.evaluate('([W,H,mood])=>{const L=KM_EGG.layout(W,H,mood);return [L.cx,L.yb]}', [W, H, mood])
                box = (cx - 36, yb - 50, cx + 36, yb + 26)
            prev = None
            for T in times:
                data = await pg.evaluate('([W,H,T,mood])=>Array.from(KM_EGG.frame(W,H,T,{mood}).data)', [W, H, T, mood])
                im = Image.frombytes('RGBA', (W, H), bytes(data)).convert('RGB')
                if box: im = im.crop(box)
                if a.onion and prev is not None:
                    cur = im; im = Image.blend(prev, cur, .5); prev = cur
                else: prev = im
                frames.append(im.resize((im.width * a.scale, im.height * a.scale), Image.NEAREST))
            if a.frames:
                for i, im in enumerate(frames): im.save(os.path.join(a.out, f'{mood}_{i:03d}.png'))
            if a.crop and a.times:
                strip = Image.new('RGB', (sum(f.width for f in frames) + 4 * (len(frames) - 1), frames[0].height), (0, 0, 0))
                x = 0
                for f in frames:
                    strip.paste(f, (x, 0)); x += f.width + 4
                strip.save(os.path.join(a.out, f'figures_{mood}_closeup.png' if not a.onion else f'figures_{mood}_onion.png'))
            elif a.times:
                for T, im in zip(times, frames):
                    im.save(os.path.join(a.out, f'{mood}_{W}x{H}_t{T:05.1f}.png'))
                strip = Image.new('RGB', (sum(f.width for f in frames) + 4 * (len(frames) - 1), frames[0].height), (0, 0, 0))
                x = 0
                for f in frames:
                    strip.paste(f, (x, 0)); x += f.width + 4
                strip.save(os.path.join(a.out, f'{mood}_{W}x{H}_strip.png'))
            else:
                frames[0].save(os.path.join(a.out, f'{mood}_{W}x{H}.gif'), save_all=True, append_images=frames[1:],
                               duration=int(1000 / a.fps), loop=0, optimize=False)
        await b.close()
    if errs:
        print('page errors:', *errs, sep='\n  '); sys.exit(1)
    print('wrote', a.out)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('out'); ap.add_argument('--size', default='195x422'); ap.add_argument('--mood', default='all')
    ap.add_argument('--fps', type=float, default=12); ap.add_argument('--t0', type=float, default=0)
    ap.add_argument('--t1', type=float, default=45); ap.add_argument('--scale', type=int, default=3)
    ap.add_argument('--times', default=''); ap.add_argument('--crop', default=''); ap.add_argument('--onion', action='store_true'); ap.add_argument('--frames', action='store_true')
    asyncio.run(main(ap.parse_args()))
