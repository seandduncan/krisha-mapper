"""Small geometry helpers for the subway build (self-contained; formerly shared with pipeline/build.py)."""
import json, math, os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
RAW = os.path.join(ROOT, "data", "raw")


def load(rel):
    with open(os.path.join(RAW, rel), encoding="utf-8") as f:
        return json.load(f)


def parts(geom):
    if not geom:
        return []
    if geom["type"] == "Polygon":
        return [geom["coordinates"]]
    if geom["type"] == "MultiPolygon":
        return geom["coordinates"]
    if geom["type"] == "GeometryCollection":
        return [p for g in geom["geometries"] for p in parts(g)]
    return []


def dp(pts, tol):
    """Douglas-Peucker on an open polyline."""
    if len(pts) < 3:
        return pts
    keep = [False] * len(pts); keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        ax, ay = pts[a]; bx, by = pts[b]; dx, dy = bx - ax, by - ay
        L = math.hypot(dx, dy) or 1e-12
        best, bi = -1, -1
        for i in range(a + 1, b):
            px, py = pts[i]
            d = abs(dy * px - dx * py + bx * ay - by * ax) / L if (dx or dy) else math.hypot(px - ax, py - ay)
            if d > best:
                best, bi = d, i
        if best > tol:
            keep[bi] = True; stack += [(a, bi), (bi, b)]
    return [p for p, k in zip(pts, keep) if k]


def ring_area(r):
    return sum(r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1] for i in range(len(r) - 1)) / 2


def simplify_ring(r, tol, nd):
    r = [[round(x, nd), round(y, nd)] for x, y in r]
    if len(r) < 4:
        return None
    s = dp(r[:-1], tol) if tol > 0 else r[:-1]
    if len(s) < 3:
        return None
    s.append(s[0]); out = [s[0]]
    for p in s[1:]:
        if p != out[-1]:
            out.append(p)
    return out if len(out) >= 4 else None


def simplify_poly(poly_parts, tol, nd):
    res = []
    for p in poly_parts:
        outer = simplify_ring(p[0], tol, nd)
        if outer:
            res.append([outer] + [h for h in (simplify_ring(h, tol, nd) for h in p[1:]) if h])
    return res


def centroid(poly_parts):
    big = max((p[0] for p in poly_parts), key=lambda r: abs(ring_area(r)))
    A = ring_area(big)
    if abs(A) < 1e-12:
        return [sum(x for x, _ in big) / len(big), sum(y for _, y in big) / len(big)]
    cx = cy = 0.0
    for i in range(len(big) - 1):
        f = big[i][0] * big[i + 1][1] - big[i + 1][0] * big[i][1]
        cx += (big[i][0] + big[i + 1][0]) * f; cy += (big[i][1] + big[i + 1][1]) * f
    return [cx / (6 * A), cy / (6 * A)]


def feat(fid, name, polys, req=True, alts=(), wiki=None, kind=None, extra=None):
    d = {"id": fid, "name": name, "req": req, "p": polys}
    if alts:
        d["alts"] = list(alts)
    if wiki:
        d["wiki"] = wiki
    if kind:
        d["kind"] = kind
    if extra:
        d.update(extra)
    return d
