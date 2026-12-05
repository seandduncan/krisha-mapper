"""Detectors for "odd behaviour" of decorations while the map moves. All work on Frame objects of kmh.py
(base = map pixels before the decoration, after = with it, ids = id raster, view).

D1 rigid_or_fixed   pan, frozen clock: every decoration pixel must move rigidly with the map or stay fixed on the screen.
D2 same_view        two frames of the same view and time reached by different paths must be identical.
D3 blobs/track      hero sprites by signature colour: jumps in map space, pops away from the screen edge, land inside.
D4 raster_diff      id raster of the strip-shift pan path against a full redraw.
"""
import numpy as np
from scipy import ndimage

TOL = 2


def deco_mask(f):
    return np.any(f.rgb('after') != f.rgb('base'), axis=2)


def shift_of(a, b):
    """screen shift of map content from frame a to frame b on a flat map (pixels), and whether it is a whole-pixel pan"""
    ka, kb = a.k(), b.k()
    oa, ob = a.off(), b.off()
    sx, sy = oa[0] - ob[0], oa[1] - ob[1]
    ok = abs(ka - kb) < 1e-9 * max(1, ka) and abs(sx - round(sx)) < 1e-4 and abs(sy - round(sy)) < 1e-4
    return int(round(sx)), int(round(sy)), ok


def _shift(arr, sx, sy, fill=0):
    """arr moved by (sx, sy): out[y, x] = arr[y - sy, x - sx]; also the mask of valid pixels"""
    H, W = arr.shape[:2]
    out = np.full_like(arr, fill); valid = np.zeros((H, W), bool)
    x0, x1 = max(0, sx), min(W, W + sx); y0, y1 = max(0, sy), min(H, H + sy)
    if x1 > x0 and y1 > y0:
        out[y0:y1, x0:x1] = arr[y0 - sy:y1 - sy, x0 - sx:x1 - sx]; valid[y0:y1, x0:x1] = True
    return out, valid


def flier_mask(a, b, sx, sy):
    """pixels (in b's screen space) that a screen-path flier covers in either frame, or uncovers: occlusion of the map
    by something that does not move with it is neither rigid nor fixed by definition, so D1 does not judge them
    (needs the frames' KM_SCENE.items, recorded by inject.js; empty without them)"""
    H, W = b.H, b.W; m = np.zeros((H, W), bool)
    for f, dx, dy in ((b, 0, 0), (a, 0, 0), (a, sx, sy)):
        for it in (f.m.get('items') or []):
            if it['kind'] != 'flier': continue
            x0, y0 = max(0, it['x'] + dx - 1), max(0, it['y'] + dy - 1); x1, y1 = min(W, it['x'] + dx + it['w'] + 1), min(H, it['y'] + dy + it['h'] + 1)
            if x1 > x0 and y1 > y0: m[y0:y1, x0:x1] = True
    return m


def near_at(X, Y, M):
    """M & (the colour of X at a pixel is found in Y within 2 px of it), worked out only where M is set (D1's
    unexplained pixels are few: the dense 5x5 scan over the whole frame was most of the cost of a pan check)"""
    out = np.zeros(M.shape, bool); ys, xs = np.nonzero(M)
    if not len(ys): return out
    P = np.pad(Y, ((2, 2), (2, 2), (0, 0)), constant_values=-999); xv = X[ys, xs]; hit = np.zeros(len(ys), bool)
    for oy in range(5):
        for ox in range(5): hit |= np.all(xv == P[ys + oy, xs + ox], axis=1)
    out[ys, xs] = hit
    return out


def rigid_or_fixed(a, b, tol=TOL):
    """D1. Returns dict with counts and the mask (in b's screen space) of unexplained decoration pixels.
    A decoration pixel of b is explained if the same decoration is at its map position in a (rigid) or at the same
    screen position in a (fixed). A decoration pixel of a must likewise be found again in b. Pixels whose counterpart
    is outside the other frame are not judged."""
    sx, sy, ok = shift_of(a, b)
    if not ok: return None
    A, B = a.rgb('after').astype(np.int16), b.rgb('after').astype(np.int16)
    Ab, Bb = a.rgb('base').astype(np.int16), b.rgb('base').astype(np.int16)
    dA, dB = deco_mask(a), deco_mask(b)
    As, valid = _shift(A, sx, sy); Abs_, _ = _shift(Ab, sx, sy); dAs, _ = _shift(dA, sx, sy, False)
    # rigid: same decoration operator at the same map position (allowing for a different base colour under a blend)
    rig = np.all(np.abs(B - As) <= np.abs(Bb - Abs_) + tol, axis=2) & dAs & dB
    fix = np.all(np.abs(B - A) <= np.abs(Bb - Ab) + tol, axis=2) & dA & dB
    # pixels of b
    appear = dB & valid & ~rig & ~fix
    # pixels of a, judged where they would be in b: rigid target (p + s) and fixed target (p)
    rig_back, vb = _shift(rig, -sx, -sy, False)          # rig at b-pixel p+s, brought back to a's pixel p
    vanish_a = dA & vb & ~rig_back & ~fix                  # in a's screen space
    vanish, _ = _shift(vanish_a, sx, sy, False)            # shown at its map position in b
    ign = flier_mask(a, b, sx, sy); appear &= ~ign; vanish &= ~ign
    vanish_a &= ~_shift(ign, -sx, -sy, False)[0]
    U = appear | vanish
    # texture or object? a pixel whose colour is present within 2 px of its counterpart is a texture that crawls
    # (dither phase, a hashed sparkle one pixel off, a coast band); otherwise something appeared, vanished or jumped
    Bs_back, _ = _shift(B, -sx, -sy)                      # b's pixels in a's screen space
    tex_app = near_at(B, As, appear)
    tex_van_a = near_at(A, Bs_back, vanish_a); tex_van, _ = _shift(tex_van_a, sx, sy, False)
    O = (appear & ~tex_app) | (vanish & ~tex_van)
    lab, n = ndimage.label(O, structure=np.ones((3, 3)))
    sizes = ndimage.sum(O, lab, range(1, n + 1)) if n else np.array([])
    nd = int((dB & valid).sum())
    return {'shift': (sx, sy), 'deco': nd, 'rigid': int(rig.sum()), 'fixed': int((fix & ~rig).sum()), 'unexplained': int(U.sum()),
            'texture': int((U & ~O).sum()), 'object': int(O.sum()), 'appear': int(appear.sum()), 'vanish': int(vanish.sum()),
            'blobs': int(n), 'big_blobs': int((sizes >= 6).sum()) if n else 0, 'largest': int(sizes.max()) if n else 0,
            'mask': U, 'omask': O, 'frac': float(U.sum()) / max(1, nd)}


def same_view(a, b, what='after'):
    """D2. exact comparison of two frames of the same view; returns count, blobs and mask of differing pixels"""
    if a.W != b.W or a.H != b.H: return {'diff': -1, 'note': 'size differs'}
    X = np.any(a.rgb(what) != b.rgb(what), axis=2)
    lab, n = ndimage.label(X, structure=np.ones((3, 3)))
    sizes = ndimage.sum(X, lab, range(1, n + 1)) if n else np.array([])
    return {'diff': int(X.sum()), 'blobs': int(n), 'largest': int(sizes.max()) if n else 0, 'big_blobs': int((sizes >= 6).sum()) if n else 0, 'mask': X}


def raster_diff(a, b):
    """D4. id rasters of the same view: pixels that differ, split into land<->water and land<->land"""
    A, B = a.idmap(), b.idmap(); X = A != B
    return {'diff': int(X.sum()), 'coast': int((X & ((A < 0) != (B < 0))).sum()), 'border': int((X & (A >= 0) & (B >= 0)).sum())}


def blobs(f, colors, what='after', min_area=3, join=2):
    """D3. connected groups of pixels in any of the given exact RGB colours (a hero sprite's signature).
    Pixels within `join` px are one blob (a sprite's parts). Returns list of dicts in screen space."""
    img = f.rgb(what); m = np.zeros(img.shape[:2], bool)
    for c in colors: m |= np.all(img == np.array(c, np.uint8), axis=2)
    if not m.any(): return []
    grown = ndimage.binary_dilation(m, iterations=join) if join else m
    lab, n = ndimage.label(grown, structure=np.ones((3, 3)))
    out = []; ids = f.idmap()
    if n > 60: return out          # a colour that covers the map in many pieces is not a sprite here
    objs = ndimage.find_objects(lab)
    for i in range(1, n + 1):
        sl = objs[i - 1]
        if sl is None: continue
        y0s, x0s = max(0, sl[0].start - 4), max(0, sl[1].start - 4); y1s, x1s = min(m.shape[0], sl[0].stop + 4), min(m.shape[1], sl[1].stop + 4)
        sub_m = m[y0s:y1s, x0s:x1s]; sel = (lab[y0s:y1s, x0s:x1s] == i) & sub_m; area = int(sel.sum())
        if area < min_area: continue
        ys, xs = np.nonzero(sel); x0, x1, y0, y1 = xs.min() + x0s, xs.max() + x0s, ys.min() + y0s, ys.max() + y0s
        sid = ids[y0s:y1s, x0s:x1s]
        hull = ndimage.binary_fill_holes(ndimage.binary_closing(sel, iterations=3)) | sel
        land_in_box = int((ids[y0:y1 + 1, x0:x1 + 1] >= 0).sum()); land_in_hull = int((hull & (sid >= 0)).sum())
        ring = ndimage.binary_dilation(sel) & ~sel
        out.append({'cx': float(xs.mean() + x0s), 'cy': float(ys.mean() + y0s), 'x0': int(x0), 'y0': int(y0), 'x1': int(x1), 'y1': int(y1), 'area': area,
                    'land_box': land_in_box, 'land_hull': land_in_hull, 'touch_land': int((ring & (sid >= 0)).sum()),
                    'edge': bool(x0 <= 0 or y0 <= 0 or x1 >= f.W - 1 or y1 >= f.H - 1)})
    return out


def to_map(f, x, y):
    v = f.view; k = f.k()
    return ((x - f.W / 2) / k + v['cx'], (y - f.H / 2) / k + v['cy'])


def track(frames, colors, min_area=8, join=2, match=6):
    """D3. follow the largest hero blob through a frame sequence. Returns per-frame records and the events:
    jump (moved by more than `match` px against both the rigid and the fixed prediction), pop_in / pop_out (appears
    or disappears while not at a screen edge), area change of more than 25 % away from an edge (cut by land)."""
    recs = []; ev = []
    prev = None; pf = None
    for i, f in enumerate(frames):
        if f.after is None: continue
        bl = sorted(blobs(f, colors, min_area=min_area, join=join), key=lambda b: -b['area'])
        cur = bl[0] if bl else None
        rec = {'i': i, 'n': len(bl), 'blob': cur}
        if cur and f.k(): rec['map'] = to_map(f, cur['cx'], cur['cy'])
        if pf is not None:
            if prev and not cur and not prev['edge']: ev.append({'i': i, 'type': 'pop_out', 'at': (prev['cx'], prev['cy'])})
            if cur and not prev and not cur['edge']: ev.append({'i': i, 'type': 'pop_in', 'at': (cur['cx'], cur['cy'])})
            if cur and prev:
                dxs, dys = cur['cx'] - prev['cx'], cur['cy'] - prev['cy']
                if f.k() and pf.k() and abs(f.k() - pf.k()) < 1e-9 * f.k():
                    sx, sy, _ = shift_of(pf, f); er = np.hypot(dxs - sx, dys - sy)
                else:   # zoom changed: compare in map units, scaled to pixels
                    if f.k() and pf.k():
                        ma, mb = to_map(pf, prev['cx'], prev['cy']), to_map(f, cur['cx'], cur['cy']); er = np.hypot(mb[0] - ma[0], mb[1] - ma[1]) * f.k()
                    else: er = 0
                ef = np.hypot(dxs, dys)
                if min(er, ef) > match and not (cur['edge'] or prev['edge']): ev.append({'i': i, 'type': 'jump', 'px': float(min(er, ef)), 'from': (prev['cx'], prev['cy']), 'to': (cur['cx'], cur['cy'])})
                elif abs(cur['area'] - prev['area']) > .25 * max(cur['area'], prev['area']) and not (cur['edge'] or prev['edge']):
                    ev.append({'i': i, 'type': 'area', 'from': prev['area'], 'to': cur['area']})
        recs.append(rec); prev = cur; pf = f
    return recs, ev


def heat(masks, shape):
    acc = np.zeros(shape, np.float32)
    for m in masks:
        if m is not None and m.shape == shape: acc += m
    return acc


def scatter_identity(a, b, colors, join=1, min_area=3, edge=10):
    """D5. many small items (trees): are the same items at the same map places in two frames?
    pan (same scale): matched by the rigid shift, exact to 1 px; zoom: matched in map units within 1.5 px.
    Returns counts: kept, vanished / appeared in the interior, vanished / appeared within `edge` px of a screen edge
    although wholly on screen (an item must slide off the edge, not pop before it)."""
    A = blobs(a, colors, min_area=min_area, join=join); B = blobs(b, colors, min_area=min_area, join=join)
    ka, kb = a.k(), b.k(); same = abs(ka - kb) < 1e-9 * max(1, ka)
    def pred(p, f, g):   # where blob p of frame f should be in frame g
        mx, my = to_map(f, p['cx'], p['cy']); v = g.view; k = g.k()
        return (g.W / 2 + (mx - v['cx']) * k, g.H / 2 + (my - v['cy']) * k)
    tol = 1.01 if same else 2.5
    def count(P, Q, f, g):
        kept = gone_in = gone_edge = 0
        for p in P:
            x, y = pred(p, f, g); hw, hh = (p['x1'] - p['x0']) / 2 + 1, (p['y1'] - p['y0']) / 2 + 1
            if x - hw < 0 or y - hh < 0 or x + hw > g.W - 1 or y + hh > g.H - 1: continue          # (partly) outside the other frame: not judged
            if any(abs(q['cx'] - x) <= tol and abs(q['cy'] - y) <= tol for q in Q): kept += 1
            elif x - hw < edge or y - hh < edge or x + hw > g.W - 1 - edge or y + hh > g.H - 1 - edge: gone_edge += 1
            else: gone_in += 1
        return kept, gone_in, gone_edge
    k1, v_in, v_edge = count(A, B, a, b); k2, a_in, a_edge = count(B, A, b, a)
    return {'a': len(A), 'b': len(B), 'kept': k1, 'vanish_interior': v_in, 'vanish_edge': v_edge, 'appear_interior': a_in, 'appear_edge': a_edge}
