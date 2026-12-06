#!/usr/bin/env python3
"""flag_cloth.py: the country flag files (web/flags/*.svg) -> flat pixel cloths at every size the game uses, one atlas
PNG per size under art/flags/cloth/ (docs/flags.md, "Pixel flags"; docs/art/style-guide.md).

These atlases are a build product of the SVGs, like an export: never edit them. A flag that reads badly at a size is
fixed by hand in Aseprite instead (art/flags/fix/<code>-<w>x<h>.aseprite, exported to .png beside it by
tools/aseprite/export_flag_fix.lua), and the fix wins over the atlas cell (tools/aseprite/flags_gen.py).

  flag_cloth.py              (re)write art/flags/cloth/cloth-<w>x<h>.png, art/flags/cloth/index.json and
                             palettes/flags-cloth.hex (every flag's own colours: hand fixes may use only these)
  flag_cloth.py --check      render again in memory; exit 1 if an atlas differs (needs Playwright's Chromium)
  flag_cloth.py --only fr,de print the cells of some flags as rows (a quick look)

The reduction is palette-aware, so stripes, fields and emblems keep their true colours as hard pixels:
1. Chromium draws the SVG stretched to K times the cloth size (as the game draws flag files), plus once large.
2. The flag's own palette: the colours that cover at least 0.25% of the large drawing, near-duplicates merged (the
   anti-aliased edge colours fall away); at most MAXPAL colours, the rest snap to the nearest.
3. Every drawn pixel snaps to that palette; each cloth pixel takes the colour that covers most of its K x K block. A
   block that is mostly see-through stays see-through (Nepal), so every pixel is alpha 0 or 255.
4. An emblem colour (at least 0.6% of the flag) that lost every pixel gets back the one pixel where it covers most, if
   it covers at least a fifth of that block: a red disc, a star or a crescent does not vanish at small sizes.
Python 3 + Pillow + numpy; Playwright (Chromium) to render."""
import argparse, base64, io, json, math, os, sys
import numpy as np
from PIL import Image

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
FLAGS = os.path.join(REPO, 'web', 'flags')
OUT = os.path.join(REPO, 'art', 'flags', 'cloth')
SIZES = [(3, 2), (4, 3), (5, 3), (6, 4), (9, 6), (12, 8), (15, 10), (18, 12), (24, 16)]   # 12x8 to 18x12: the zoom steps between the street (9x6) and the close-up (24x16), still
COLS = 16            # atlas cells per row
MAXPAL = 12
BIG = (360, 240)


def codes():
    """every country flag (the US states' flags belong to other games)"""
    return sorted(f[:-4] for f in os.listdir(FLAGS) if f.endswith('.svg') and not f.startswith('us-'))


def render(todo):
    """{code: {(w, h): RGBA array}} drawn by Chromium, stretched like the game's drawImage"""
    from playwright.sync_api import sync_playwright
    out = {}
    with sync_playwright() as pw:
        b = pw.chromium.launch(); pg = b.new_page()
        pg.set_content('<canvas id=c></canvas>')
        for code in todo:
            src = 'data:image/svg+xml;base64,' + base64.b64encode(open(os.path.join(FLAGS, code + '.svg'), 'rb').read()).decode()
            dims = [BIG] + [(w * k(w), h * k(w)) for w, h in SIZES]
            res = pg.evaluate('''async ([src, dims]) => {
              const im = new Image(); im.src = src; await im.decode();
              const c = document.getElementById('c'), g = c.getContext('2d', { willReadFrequently: true }), r = [];
              for (const [w, h] of dims) { c.width = w; c.height = h; g.clearRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h);
                r.push(c.toDataURL('image/png')) }
              return r }''', [src, dims])
            out[code] = {d: np.array(Image.open(io.BytesIO(base64.b64decode(r.split(',', 1)[1]))).convert('RGBA')) for d, r in zip(dims, res)}
        b.close()
    return out


def k(w): return max(8, math.ceil(192 / w))


def palette(big):
    a = big.reshape(-1, 4); a = a[a[:, 3] >= 128][:, :3]
    if not len(a): return np.zeros((0, 3), int)
    cols, cnt = np.unique(a, axis=0, return_counts=True)
    order = np.argsort(-cnt); cols, cnt = cols[order].astype(int), cnt[order]
    keep, share = [], []
    for c, n in zip(cols, cnt):
        if n < len(a) * .0025: break
        if any(np.abs(c - p).sum() < 40 for p in keep): continue
        keep.append(c); share.append(n)
        if len(keep) == MAXPAL: break
    return np.array(keep)


def snap(rgba, pal):
    """palette index per pixel, -1 where see-through"""
    h, w, _ = rgba.shape; px = rgba.reshape(-1, 4).astype(int)
    d = ((px[:, None, :3] - pal[None, :, :]) ** 2 * np.array([3, 4, 2])).sum(-1)
    idx = d.argmin(1); idx[px[:, 3] < 128] = -1
    return idx.reshape(h, w)


def reduce(rgba, pal, w, h):
    K = rgba.shape[1] // w; idx = snap(rgba, pal); P = len(pal)
    blocks = idx.reshape(h, K, w, K).transpose(0, 2, 1, 3).reshape(h, w, K * K)
    cnt = np.stack([(blocks == i).sum(-1) for i in range(P)], -1)           # h, w, P
    clear = (blocks == -1).sum(-1)
    out = cnt.argmax(-1); out[clear > K * K / 2] = -1
    total = cnt.sum((0, 1)); n = (out >= 0).sum()
    for i in range(P):   # an emblem colour that vanished gets its best pixel back
        if total[i] < .006 * K * K * w * h or (out == i).any(): continue
        frac = cnt[:, :, i] / (K * K); y, x = np.unravel_index(frac.argmax(), frac.shape)
        if frac[y, x] >= .2 and out[y, x] >= 0: out[y, x] = i
    return out


def build(todo):
    R = render(todo); cells = {}; allpal = set()
    for code in todo:
        pal = palette(R[code][BIG]); allpal.update('%02x%02x%02x' % tuple(c) for c in pal)
        for w, h in SIZES:
            o = reduce(R[code][(w * k(w), h * k(w))], pal, w, h)
            im = np.zeros((h, w, 4), np.uint8)
            im[o >= 0, :3] = pal[o[o >= 0]]; im[o >= 0, 3] = 255
            cells[(code, w, h)] = im
    return cells, allpal


def atlases(todo, cells):
    rows = math.ceil(len(todo) / COLS); res = {}
    for w, h in SIZES:
        A = np.zeros((rows * h, COLS * w, 4), np.uint8)
        for i, code in enumerate(todo):
            y, x = divmod(i, COLS); A[y * h:(y + 1) * h, x * w:(x + 1) * w] = cells[(code, w, h)]
        res[(w, h)] = A
    return res


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--check', action='store_true'); ap.add_argument('--only')
    a = ap.parse_args()
    todo = a.only.split(',') if a.only else codes()
    cells, allpal = build(todo)
    if a.only:
        for code in todo:
            for w, h in SIZES:
                im = cells[(code, w, h)]; legend = {}
                rows = [''.join('.' if not p[3] else legend.setdefault('%02X%02X%02X' % tuple(p[:3]), 'abcdefghijklmnop'[len(legend)]) for p in r) for r in im]
                print(code, f'{w}x{h}', legend); print('\n'.join(rows))
        return 0
    A = atlases(todo, cells); bad = 0
    os.makedirs(OUT, exist_ok=True)
    idx = {'_doc': 'GENERATED by tools/aseprite/flag_cloth.py from web/flags/*.svg; do not edit. Cell i of every atlas is codes[i], '
                   'row-major, %d cells per row.' % COLS, 'cols': COLS, 'sizes': [list(s) for s in SIZES], 'codes': todo}
    for (w, h), arr in A.items():
        p = os.path.join(OUT, f'cloth-{w}x{h}.png')
        if a.check:
            if not os.path.exists(p) or not np.array_equal(np.array(Image.open(p).convert('RGBA')), arr):
                print(f'flag_cloth: {os.path.relpath(p, REPO)} differs from the SVGs (run tools/aseprite/flag_cloth.py)'); bad = 1
        else:
            Image.fromarray(arr, 'RGBA').save(p, optimize=True); print('wrote', os.path.relpath(p, REPO))
    # every flag's own colours: the whitelist check_art.py holds the cloths and the hand fixes to (art/themes.json)
    pp = os.path.join(REPO, 'palettes', 'flags-cloth.hex'); ptxt = ''.join(c + '\n' for c in sorted(allpal))
    if a.check:
        if not os.path.exists(pp) or open(pp).read() != ptxt: print('flag_cloth: palettes/flags-cloth.hex differs'); bad = 1
    else:
        open(pp, 'w').write(ptxt); print('wrote palettes/flags-cloth.hex (%d colours)' % len(allpal))
    ip = os.path.join(OUT, 'index.json')
    if a.check:
        if json.load(open(ip)) != idx: print('flag_cloth: index.json differs'); bad = 1
    else:
        json.dump(idx, open(ip, 'w'), indent=1); print('wrote', os.path.relpath(ip, REPO))
    return bad


if __name__ == '__main__':
    sys.exit(main())
