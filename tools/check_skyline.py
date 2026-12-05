#!/usr/bin/env python3
"""The NYC skyline's landmarks (web/js/art.js buildSkyline) against their Aseprite source.

The skyline is drawn in code at runtime (frame props of every NYC theme). Its landmarks (the Statue of Liberty, One
World Trade Center, the Brooklyn Bridge, the Empire State and Chrysler Buildings) are drawn at native size in
art/nyc/landmarks/<id>.aseprite (the source of truth for their pixels, one colour per role, in the Classic night colours
of palettes/nyc_landmarks.hex; <id>.png.keys.json maps each colour to its role) and exported with
tools/aseprite/export_theme.lua to art/nyc/landmarks/<id>.png. Until tools/aseprite/png_to_sp.py lands and generates
the landmark sprites from those exports, art.js draws them itself; this check renders each landmark from art.js (in a
200 x 48 frame, the phone layout) and fails if one pixel differs from its export.

Usage:
  python3 tools/check_skyline.py            # exit 0 when the code matches the export, 1 otherwise
  python3 tools/check_skyline.py --rows     # print the landmarks as draw_rows text (for the aseprite MCP)
Needs node and Pillow.
"""
import json, os, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, H = 200, 48
# kind of pixel (art.js buildSkyline) -> its colour in palettes/nyc_landmarks.hex, and a letter for draw_rows
KINDS = {0: ('1E2044', 'b'), 1: ('FFD678', 'w'), 2: ('3CE6FF', 'e'), 3: ('FF3228', 'r'), 4: ('FFD25A', 'f'), 5: ('5CA894', 's'),
         6: ('FFF0C8', 'c'), 7: ('303260', 'l'), 10: ('ECECDE', 'x'), 11: ('161734', 'd'), 13: ('468C7E', 't')}
# the columns of the 200 px frame each landmark lies in
LANDMARKS = {'statue-of-liberty': (0, 20), 'one-wtc': (38, 52), 'brooklyn-bridge': (60, 106), 'empire-state': (112, 130), 'chrysler': (131, 150)}
JS = r"""
const fs = require('fs'), path = require('path'), web = path.join(process.argv[1], 'web');
global.window = {}; global.matchMedia = () => ({ matches: false }); global.addEventListener = () => {}; global.document = { addEventListener() {} }; global.navigator = { platform: '' };
eval(fs.readFileSync(path.join(web, 'js/scene.js'), 'utf8')); eval(fs.readFileSync(path.join(web, 'js/art.js'), 'utf8'));
const sk = window.KM_NYC_SKYLINE(%d, %d), ng = sk.ng, out = [];
/* the landmarks are the first group (the statue) and the last four (bridge, One WTC, Empire State, Chrysler) */
for (let k = 0; k < sk.I.length; k++) { const g = sk.G[k]; if (g === 1 || g >= ng - 4) out.push([sk.I[k], sk.K[k]]) }
console.log(JSON.stringify(out));
""" % (W, H)


def render():
    px = json.loads(subprocess.check_output(['node', '-e', JS, ROOT]))
    grid = [[None] * W for _ in range(H)]
    for i, k in px: grid[i // W][i % W] = k
    return grid


def main():
    grid = render()
    if '--rows' in sys.argv:
        print('\n'.join(''.join(KINDS[k][1] if k is not None else '.' for k in row) for row in grid))
        print(json.dumps({v[1]: v[0] for v in KINDS.values()}))
        return 0
    from PIL import Image
    fails = 0
    for name, (x0, x1) in LANDMARKS.items():
        ys = [y for y in range(H) if any(grid[y][x] is not None for x in range(x0, x1))]
        xs = [x for x in range(x0, x1) if any(grid[y][x] is not None for y in ys)]
        bx, by, bw, bh = xs[0], ys[0], xs[-1] - xs[0] + 1, ys[-1] - ys[0] + 1
        p = os.path.join(ROOT, f'art/nyc/landmarks/{name}.png')
        im = Image.open(p).convert('RGBA')
        if im.size != (bw, bh): print(f'check_skyline: {p} is {im.size}, art.js draws {(bw, bh)}', file=sys.stderr); fails += 1; continue
        bad = []
        for y in range(bh):
            for x in range(bw):
                r, g, b, a = im.getpixel((x, y)); k = grid[by + y][bx + x]
                want = None if k is None else KINDS[k][0]
                got = None if a == 0 else '%02X%02X%02X' % (r, g, b)
                if want != got: bad.append((x, y, want, got))
        if bad: print(f'check_skyline: {name}: {len(bad)} pixels differ between art.js and {p}; first: {bad[:4]}', file=sys.stderr); fails += 1
        else: print(f'check_skyline: {name} matches {p}')
    return 1 if fails else 0


sys.exit(main())
