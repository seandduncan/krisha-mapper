"""Item detectors on the decoration framework's own list of what it drew (KM_SCENE.items, recorded per frame by
inject.js with KM_SCENE.record = true): { id, kind, x, y, w, h, a } in buffer pixels, plus the frame's scale k and
map offset (mox, moy). No colour matching (that is sig.py, for commits before the framework).

Kinds: field and sky draw no items; prop, mover and scatter are anchored to the map; frame is fixed to the screen at
the home view; flier flies over everything (map or screen path).

  anchored(frames)   map-anchored items stay on their anchor while the scale changes (tween, pinch, wheel)
  vanished(a, b)     items wholly on screen at full alpha in a that are missing in b although their box is still on
                     screen there (zooming in must never take an item away)
  pops(frames)       items that appear or disappear away from a screen edge without a fade (alpha >= .5 before
                     they vanish, or right after they appear)
  moved(a, b)        props whose box did not follow the map between two frames of the same scale
"""
import numpy as np

ANCHORED = ('prop', 'scatter')   # movers travel with time, fliers may fly a screen path, frames are fixed to the screen


def its(f):
    return f.m.get('items') if f is not None else None


def has_items(frames):
    return any(its(f) is not None for f in frames)


def geom(f):
    """scale and map offset of a captured frame (from the scene's own context, else from the view)"""
    if f.m.get('globe'): return 0, 0, 0      # a globe is not a linear map: items are judged on the screen
    if f.m.get('k'): return f.m['k'], f.m['mox'], f.m['moy']
    v = f.view
    if not v or 'cx' not in v: return 0, 0, 0
    k = f.k(); o = f.off(); return k, round(o[0]), round(o[1])


def anchored(frames, kinds=ANCHORED, tol=1.5, min_frames=3):
    """per item: x + mox = mx * k - c (c: the sprite's anchor offset, fixed in screen pixels) must hold in every frame
    where the item is drawn; fitted by least squares over the frames, the largest residual must be <= tol px.
    Returns (worst residual, list of offending items)."""
    tracks = {}
    for f in frames:
        L = its(f)
        if not L: continue
        k, mox, moy = geom(f)
        if not k: continue
        for it in L:
            if it['kind'] not in kinds or it['a'] <= 0: continue
            tracks.setdefault(it['id'], []).append((k, it['x'] + mox, it['y'] + moy))
    worst = 0.0; bad = []
    for iid, t in tracks.items():
        if len(t) < min_frames or len({round(k, 9) for k, _, _ in t}) < 2: continue
        A = np.array(t, float); K = np.stack([A[:, 0], np.ones(len(A))], 1)
        r = 0.0
        for col in (1, 2):
            sol, *_ = np.linalg.lstsq(K, A[:, col], rcond=None); r = max(r, float(np.abs(K @ sol - A[:, col]).max()))
        worst = max(worst, r)
        if r > tol: bad.append((iid, round(r, 1)))
    return round(worst, 2), sorted(bad, key=lambda x: -x[1])


def to_b(it, a, b):
    """where item `it` of frame a should be in frame b (top-left of its box, buffer px), anchored at the box centre"""
    ka, ma, na = geom(a); kb, mb, nb = geom(b)
    cx, cy = it['x'] + it['w'] / 2, it['y'] + it['h'] / 2
    return (cx + ma) / ka * kb - mb - it['w'] / 2, (cy + na) / ka * kb - nb - it['h'] / 2


def inside(x, y, w, h, W, H, m=3):
    return x >= m and y >= m and x + w <= W - m and y + h <= H - m


def vanished(a, b, kinds=ANCHORED, amin=.99):
    """items wholly on screen at alpha 1 in frame a, missing in frame b although their box would still be on screen"""
    A, B = its(a), its(b)
    if A is None or B is None: return []
    keep = {i['id'] for i in B}; out = []
    for it in A:
        if it['kind'] not in kinds or it['a'] < amin or it['id'] in keep: continue
        x, y = to_b(it, a, b)
        if inside(x, y, it['w'], it['h'], b.W, b.H): out.append(it['id'])
    return out


def ramp(a, b):
    """the largest alpha step a zoom may make between two frames: the framework shows a thing by scale thresholds and
    fades it over 160 ms of time (none with KM_SCENE.instant), so any change of scale may switch an item on or off at
    once; only frames of the same scale are judged. A globe's scale is its radius (runGlobe's zoomR)"""
    if a.m.get('globe') and b.m.get('globe'):
        ra, rb = (a.m.get('view') or {}).get('R'), (b.m.get('view') or {}).get('R')
        return 1 if ra and rb and abs(np.log(rb / ra)) > 1e-9 else 0
    ka, kb = geom(a)[0], geom(b)[0]
    if not ka or not kb: return 0
    return 1 if abs(np.log(kb / ka)) > 1e-9 else 0


def pops(frames, kinds=('prop', 'mover', 'scatter'), amin=.5, follow=True):
    """an item drawn at alpha >= amin in one frame and gone in the next (or the reverse) while its box is wholly on
    screen with a 3 px margin: it popped instead of fading or sliding off an edge. Between frames of different scale
    the zoom ramp's own step is allowed (ramp). follow: predict the box by the map (pan, zoom); else the same screen
    place (idle, frames). Returns a list of (frame index, id, 'in' | 'out')."""
    out = []
    for i, (a, b) in enumerate(zip(frames, frames[1:])):
        A, B = its(a), its(b)
        if A is None or B is None: continue
        lim = max(amin, ramp(a, b) + .02)
        da = {x['id']: x for x in A}; db = {x['id']: x for x in B}
        for iid, it in da.items():
            if it['kind'] not in kinds or iid in db or it['a'] < lim: continue
            x, y = to_b(it, a, b) if follow and it['kind'] != 'frame' and geom(a)[0] and geom(b)[0] else (it['x'], it['y'])
            if inside(x, y, it['w'], it['h'], b.W, b.H): out.append((i + 1, iid, 'out'))
        for iid, it in db.items():
            if it['kind'] not in kinds or iid in da or it['a'] < lim: continue
            x, y = to_b(it, b, a) if follow and it['kind'] != 'frame' and geom(a)[0] and geom(b)[0] else (it['x'], it['y'])
            if inside(x, y, it['w'], it['h'], a.W, a.H): out.append((i + 1, iid, 'in'))
    return out


def moved(a, b, kinds=('prop',)):
    """props present in both frames (same scale) whose box did not move by exactly the map's shift"""
    A, B = its(a), its(b)
    if A is None or B is None: return []
    ka, ma, na = geom(a); kb, mb, nb = geom(b)
    if not ka or abs(ka - kb) > 1e-9 * ka: return []
    db = {x['id']: x for x in B}; out = []
    for it in A:
        o = db.get(it['id'])
        if it['kind'] in kinds and o and (o['x'] - it['x'], o['y'] - it['y']) != (ma - mb, na - nb): out.append(it['id'])
    return out


def ids_summary(bad, n=6):
    return ', '.join(f'{x[0]} ({x[1]})' if isinstance(x, tuple) and len(x) == 2 else str(x) for x in bad[:n])
