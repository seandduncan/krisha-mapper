"""One module per suite. Each exposes `async def run(C, job)`; a job is a dict with game, vp, theme (None = the
game's original look) and suite-specific keys. C is the run context (run.py: Ctx): session S, report rep,
golden store, tier cfg, args, discovered info, and helpers. Check ids: <suite>.<case>.<game>.<theme>.<vp>[.<state>]."""
import numpy as np

SUITES = ['errors', 'golden', 'motion', 'sprites', 'layout', 'map', 'flows', 'data', 'perf', 'themes', 'pipeline']


def tname(theme): return theme[1] if theme else 'classic'


def cid(suite, case, job, state=None):
    parts = [suite, case, job['game'], tname(job.get('theme')), job['vp']] + ([state] if state else [])
    return '.'.join(p for p in parts if p)


def tags(job, **kw):
    return dict(game=job['game'], viewport=job['vp'], theme=tname(job.get('theme')), **kw)


def buf(f, what='fin'):
    a = getattr(f, what); return None if a is None else a.reshape(f.H, f.W, 4)[:, :, :3]


def outline(img, boxes, color=(255, 60, 40)):
    """draw rectangle outlines (x0, y0, x1, y1) on an RGB image (in its pixel units)"""
    im = img.copy(); H, W = im.shape[:2]
    for b in boxes:
        x0, y0, x1, y1 = [int(round(v)) for v in b]; x0 = max(0, min(W - 1, x0)); x1 = max(0, min(W - 1, x1)); y0 = max(0, min(H - 1, y0)); y1 = max(0, min(H - 1, y1))
        for t in range(2):
            im[max(0, y0 - t), x0:x1 + 1] = color; im[min(H - 1, y1 + t), x0:x1 + 1] = color; im[y0:y1 + 1, max(0, x0 - t)] = color; im[y0:y1 + 1, min(W - 1, x1 + t)] = color
    return im


def inter(a, b, m=1):
    """do two rects (x0, y0, x1, y1) overlap by more than m px in both directions"""
    return min(a[2], b[2]) - max(a[0], b[0]) > m and min(a[3], b[3]) - max(a[1], b[1]) > m
