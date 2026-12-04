"""Give every required region a colour index `ci` (0-5) so that neighbours never share a colour.

Adjacency comes from rasterising the shipped polygons (web/maps/<level>.js) and looking for
different regions within 2 px of each other; colouring is DSatur, which needs at most 6 colours
on these maps (planar graphs need 4). Run after build.py; build.py calls it for the levels it built.
"""
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAPS = os.path.join(ROOT, "web", "maps")
SKIP = {"usc", "nysub"}  # point games: places never touch
NCOL = 6


def load(key):
    path = os.path.join(MAPS, key + ".js")
    src = open(path, encoding="utf-8").read()
    i = src.index("KM_DATA[" + json.dumps(key) + "]=")
    j = src.index("=", i) + 1
    head, body = src[:j], src[j:].rstrip()
    assert body.endswith(";")
    return path, head, json.loads(body[:-1])


def adjacency(data, width=2600):
    feats = [f for f in data["feats"] if f.get("req")]
    pts = [p for f in feats for poly in f["p"] for ring in poly for p in ring]
    lon0, lon1 = min(p[0] for p in pts), max(p[0] for p in pts)
    lat0, lat1 = min(p[1] for p in pts), max(p[1] for p in pts)
    kx = math.cos(math.radians((lat0 + lat1) / 2)) if data.get("proj") != "globe" else 1.0
    sc = width / max(1e-9, (lon1 - lon0) * kx)
    H = max(8, int((lat1 - lat0) * sc) + 4)
    im = Image.new("I", (width + 4, H), 0)
    dr = ImageDraw.Draw(im)
    for n, f in enumerate(feats, 1):
        for poly in f["p"]:
            for r, ring in enumerate(poly):
                xy = [((x - lon0) * kx * sc + 2, (lat1 - y) * sc + 2) for x, y in ring]
                if len(xy) >= 3:
                    dr.polygon(xy, fill=n if r == 0 else 0)
    a = np.array(im, dtype=np.int32)
    adj = {i: set() for i in range(len(feats))}
    for dy, dx in [(0, 1), (1, 0), (1, 1), (1, -1), (0, 2), (2, 0)]:
        A = a[: a.shape[0] - dy, max(0, -dx): a.shape[1] - max(0, dx)]
        B = a[dy:, max(0, dx): a.shape[1] - max(0, -dx) if dx < 0 else a.shape[1]]
        B = B[:, : A.shape[1]]
        m = (A > 0) & (B > 0) & (A != B)
        for u, v in set(zip(A[m].tolist(), B[m].tolist())):
            adj[u - 1].add(v - 1); adj[v - 1].add(u - 1)
    return feats, adj


def dsatur(n, adj):
    col = [-1] * n
    for _ in range(n):
        best = max((i for i in range(n) if col[i] < 0),
                   key=lambda i: (len({col[j] for j in adj[i] if col[j] >= 0}), len(adj[i]), -i))
        used = {col[j] for j in adj[best] if col[j] >= 0}
        # least-used free colour keeps the palette balanced
        free = [c for c in range(NCOL) if c not in used] or list(range(NCOL))
        col[best] = min(free, key=lambda c: (col.count(c), c))
    return col


def run(keys):
    for key in keys:
        if key in SKIP or not os.path.exists(os.path.join(MAPS, key + ".js")):
            continue
        path, head, data = load(key)
        feats, adj = adjacency(data)
        col = dsatur(len(feats), adj)
        clash = sum(1 for i in adj for j in adj[i] if col[i] == col[j]) // 2
        for f, c in zip(feats, col):
            f["ci"] = c
        js = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
        with open(path, "w", encoding="utf-8") as fh:
            fh.write(head + js + ";\n")
        print(f"  {key}: {len(feats)} regions, {sum(len(v) for v in adj.values()) // 2} borders, {clash} same-colour neighbours")
        if clash:
            sys.exit(f"colorize: {key} has neighbours sharing a colour")


if __name__ == "__main__":
    run(sys.argv[1:] or ["world", "usa", "ny", "nyc", "phi", "php", "mnl", "bag", "nyhd"])
