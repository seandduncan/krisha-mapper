"""Small planar-geometry toolkit for the map pipeline (no shapely available).

Polygons are lists of rings ([outer, *holes]); a ring is a closed list of [x, y] (lon, lat).
A "region" is a list of polygons (a MultiPolygon).

Main tools
  * Edge algebra (`dissolve`, `subtract`): works on regions whose boundaries are made of the SAME
    vertices (true for shapes cut from one dataset: NE countries vs NE disputed areas, Census
    counties, NTAs, PSGC barangays/provinces). Shared edges cancel; the rest is chained into rings.
    `node` inserts T-junction vertices first so partly-shared edges cancel too.
  * Topology-preserving simplification (`Topology`): every ring of a level is cut into arcs at
    junctions; each distinct arc is simplified ONCE (Douglas-Peucker) and reused by every ring that
    has it, so neighbours keep identical borders (no slivers, no overlaps) - the TopoJSON approach.
  * `polylabel`: pole of inaccessibility (a point well inside a polygon) for markers and labels.
  * `clip_halfplane`: Sutherland-Hodgman clip of a region against a horizontal line.
"""
import heapq, math
from collections import defaultdict

SCALE = 10 ** 7  # integer grid used for exact vertex identity (1e-7 deg ~ 1 cm)


# ---------------------------------------------------------------- basics
def parts(geom):
    if not geom:
        return []
    t = geom["type"]
    if t == "Polygon":
        return [geom["coordinates"]]
    if t == "MultiPolygon":
        return geom["coordinates"]
    if t == "GeometryCollection":
        return [p for g in geom["geometries"] for p in parts(g)]
    return []


def ring_area(r):
    a = 0.0
    for i in range(len(r) - 1):
        a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]
    return a / 2


def region_area(region, geo=True):
    """Area in square degrees; with geo=True each ring is weighted by cos(lat) (equal-area-ish)."""
    tot = 0.0
    for p in region:
        for k, r in enumerate(p):
            a = abs(ring_area(r))
            if geo:
                a *= math.cos(math.radians(sum(y for _, y in r) / len(r)))
            tot += a if k == 0 else -a
    return tot


def bbox(region):
    xs = [x for p in region for r in p for x, _ in r]
    ys = [y for p in region for r in p for _, y in r]
    return [min(xs), min(ys), max(xs), max(ys)]


def in_ring(x, y, r):
    ins = False
    j = len(r) - 1
    for i in range(len(r)):
        xi, yi = r[i]; xj, yj = r[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            ins = not ins
        j = i
    return ins


def poly_contains(p, x, y):
    return in_ring(x, y, p[0]) and not any(in_ring(x, y, h) for h in p[1:])


def contains(region, x, y):
    return any(poly_contains(p, x, y) for p in region)


def seg_dist(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    if dx == 0 and dy == 0:
        return math.hypot(px - ax, py - ay)
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - ax - t * dx, py - ay - t * dy)


def dist_to_boundary(region, x, y):
    best = 1e18
    for p in region:
        for r in p:
            for i in range(len(r) - 1):
                d = seg_dist(x, y, r[i][0], r[i][1], r[i + 1][0], r[i + 1][1])
                if d < best:
                    best = d
    return best


# ---------------------------------------------------------------- integer rings
def q(pt):
    return (int(round(pt[0] * SCALE)), int(round(pt[1] * SCALE)))


def qring(r):
    out = []
    for pt in r:
        v = q(pt)
        if not out or out[-1] != v:
            out.append(v)
    if len(out) > 1 and out[0] == out[-1]:
        out.pop()
    return out  # open ring (first vertex not repeated)


def iarea(r):
    a = 0
    n = len(r)
    for i in range(n):
        x1, y1 = r[i]; x2, y2 = r[(i + 1) % n]
        a += x1 * y2 - x2 * y1
    return a / 2


def to_float(r):
    out = [[x / SCALE, y / SCALE] for x, y in r]
    out.append(out[0][:])
    return out


def oriented_edges(region):
    """Directed edges with the interior on the left (outer rings CCW, holes CW)."""
    E = []
    for p in region:
        for k, r in enumerate(p):
            ir = qring(r)
            if len(ir) < 3:
                continue
            a = iarea(ir)
            if (k == 0 and a < 0) or (k > 0 and a > 0):
                ir = ir[::-1]
            n = len(ir)
            for i in range(n):
                E.append((ir[i], ir[(i + 1) % n]))
    return E


# ---------------------------------------------------------------- noding
def node(edges, tol=2):
    """Split edges at vertices of other edges that lie on them (T-junctions). tol in grid units."""
    verts = set()
    for a, b in edges:
        verts.add(a); verts.add(b)
    if not edges:
        return edges
    # grid hash of vertices
    span = max(1, int(sum(abs(a[0] - b[0]) + abs(a[1] - b[1]) for a, b in edges) / len(edges)))
    cell = max(span, 1000)
    grid = defaultdict(list)
    for v in verts:
        grid[(v[0] // cell, v[1] // cell)].append(v)
    out = []
    for a, b in edges:
        x0, x1 = min(a[0], b[0]) - tol, max(a[0], b[0]) + tol
        y0, y1 = min(a[1], b[1]) - tol, max(a[1], b[1]) + tol
        dx, dy = b[0] - a[0], b[1] - a[1]
        L2 = dx * dx + dy * dy
        if L2 == 0:
            continue
        L = math.sqrt(L2)
        hits = []
        for cx in range(x0 // cell, x1 // cell + 1):
            for cy in range(y0 // cell, y1 // cell + 1):
                for v in grid.get((cx, cy), ()):
                    if v == a or v == b or not (x0 <= v[0] <= x1 and y0 <= v[1] <= y1):
                        continue
                    cr = abs(dx * (v[1] - a[1]) - dy * (v[0] - a[0])) / L
                    if cr > tol:
                        continue
                    t = ((v[0] - a[0]) * dx + (v[1] - a[1]) * dy) / L2
                    if 0 < t < 1:
                        hits.append((t, v))
        if hits:
            hits.sort()
            prev = a
            for _, v in hits:
                if v != prev:
                    out.append((prev, v))
                    prev = v
            if prev != b:
                out.append((prev, b))
        else:
            out.append((a, b))
    return out


# ---------------------------------------------------------------- edge algebra
def cancel(edges):
    """Remove pairs of opposite edges (shared borders); keep the rest (as a multiset)."""
    cnt = defaultdict(int)
    for a, b in edges:
        if a == b:
            continue
        if cnt[(b, a)] > 0:
            cnt[(b, a)] -= 1
        else:
            cnt[(a, b)] += 1
    out = []
    for e, c in cnt.items():
        out += [e] * c
    return out


def _angle(a, b):
    return math.atan2(b[1] - a[1], b[0] - a[0])


def chain(edges):
    """Chain directed edges into closed rings. At a vertex with several exits, take the one that
    turns most to the right relative to the incoming edge (keeps touching rings separate)."""
    out_of = defaultdict(list)
    for a, b in edges:
        out_of[a].append(b)
    rings = []
    for start in list(out_of.keys()):
        while out_of[start]:
            ring = [start]
            prev = None
            cur = start
            nxt = out_of[cur].pop()
            guard = 0
            while True:
                prev, cur = cur, nxt
                if cur == start:
                    break
                ring.append(cur)
                outs = out_of[cur]
                if not outs:
                    ring = None
                    break
                if len(outs) == 1:
                    nxt = outs.pop()
                else:
                    ain = _angle(cur, prev)
                    best, bi = None, 0
                    for i, c in enumerate(outs):
                        d = (_angle(cur, c) - ain) % (2 * math.pi)
                        if best is None or d < best:
                            best, bi = d, i
                    nxt = outs.pop(bi)
                guard += 1
                if guard > 10 ** 7:
                    raise RuntimeError("chain: runaway")
            if ring and len(ring) >= 3:
                rings.append(ring)
    return rings


def assemble(rings, min_area=0):
    """Integer open rings -> region (float, closed). Positive area = outer, negative = hole."""
    outers, holes = [], []
    for r in rings:
        a = iarea(r)
        if abs(a) <= min_area:
            continue
        (outers if a > 0 else holes).append((abs(a), r))
    outers.sort(key=lambda t: t[0])
    polys = [[o] for _, o in outers]
    fo = [to_float(o) for _, o in outers]
    for _, h in holes:
        hf = to_float(h)
        # test with the midpoint of the hole's first edge nudged inward (robust to touching rings)
        placed = False
        for i in range(len(h)):
            (x1, y1), (x2, y2) = h[i], h[(i + 1) % len(h)]
            mx, my = (x1 + x2) / 2 / SCALE, (y1 + y2) / 2 / SCALE
            for k, of in enumerate(fo):
                if outers[k][0] > abs(iarea(h)) and in_ring(mx, my, of):
                    polys[k].append(h)
                    placed = True
                    break
            if placed or i > 3:
                break
        # a hole that is not inside any outer is dropped (cannot happen for valid input)
    return [[to_float(r) for r in p] for p in polys][::-1]


def dissolve(regions, do_node=True, min_area=0):
    E = []
    for reg in regions:
        E += oriented_edges(reg)
    if do_node:
        E = node(E)
    return assemble(chain(cancel(E)), min_area)


def subtract(a, b, do_node=True):
    """a minus b, for b lying inside a with a shared vertex set along common boundaries."""
    E = oriented_edges(a) + [(y, x) for x, y in oriented_edges(b)]
    if do_node:
        E = node(E)
    return assemble(chain(cancel(E)))


def internal_edges(region):
    """Number of edges shared by two rings of the same region (should be 0 after dissolve)."""
    cnt = defaultdict(int)
    for a, b in oriented_edges(region):
        cnt[(min(a, b), max(a, b))] += 1
    return sum(1 for c in cnt.values() if c > 1)


def connected_groups(polys):
    """Union-find of polygons that share at least one edge (identical consecutive vertices)."""
    par = list(range(len(polys)))

    def f(i):
        while par[i] != i:
            par[i] = par[par[i]]
            i = par[i]
        return i
    owner = {}
    for i, p in enumerate(polys):
        for a, b in oriented_edges([p]):
            k = (min(a, b), max(a, b))
            if k in owner:
                ra, rb = f(owner[k]), f(i)
                if ra != rb:
                    par[ra] = rb
            else:
                owner[k] = i
    g = defaultdict(list)
    for i in range(len(polys)):
        g[f(i)].append(i)
    return list(g.values())


# ---------------------------------------------------------------- clipping
def clip_halfplane(region, y0, keep_above=True):
    """Clip each ring against the line y = y0 (Sutherland-Hodgman). Intersections are computed from
    the edge's endpoints in a fixed order, so the two halves get bit-identical cut vertices."""
    def inside(p):
        return p[1] >= y0 if keep_above else p[1] <= y0

    def cut(p, q_):
        a, b = (p, q_) if (p[0], p[1]) <= (q_[0], q_[1]) else (q_, p)
        t = (y0 - a[1]) / (b[1] - a[1])
        return [round(a[0] + t * (b[0] - a[0]), 7), y0]
    out = []
    for poly in region:
        rings = []
        for r in poly:
            pts = r[:-1]
            res = []
            n = len(pts)
            for i in range(n):
                cur, nxt = pts[i], pts[(i + 1) % n]
                ci, ni = inside(cur), inside(nxt)
                if ci:
                    res.append(cur)
                if ci != ni and cur[1] != nxt[1]:
                    res.append(cut(cur, nxt))
            if len(res) >= 3:
                res.append(res[0])
                rings.append(res)
            elif not rings:
                break
        if rings and len(rings[0]) >= 4:
            out.append(rings)
    # a concave ring clipped this way can contain zero-width spikes along y0; dissolving removes them
    return dissolve([out]) if out else []


# ---------------------------------------------------------------- simplification
def dp(pts, tol):
    if len(pts) < 3:
        return pts
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        if b <= a + 1:
            continue
        ax, ay = pts[a]; bx, by = pts[b]
        best, bi = -1.0, -1
        for i in range(a + 1, b):
            d = seg_dist(pts[i][0], pts[i][1], ax, ay, bx, by)
            if d > best:
                best, bi = d, i
        if best > tol:
            keep[bi] = True
            stack += [(a, bi), (bi, b)]
    return [p for p, k in zip(pts, keep) if k]


class Topology:
    """Shared-arc simplification for one level.

    add(fid, region, tol): register a feature. build(): find arcs. simplify(): each distinct arc is
    simplified once with the smallest tolerance of the features using it. result(fid) -> region.
    Coordinates are rounded to `nd` decimals at the end (consistently, so shared borders stay shared).
    """

    def __init__(self, nd):
        self.nd = nd
        self.feats = {}   # fid -> list of polygons of integer open rings (outer CCW, holes CW)
        self.tol = {}
        self.fnd = {}

    def add(self, fid, region, tol, nd=None):
        """nd: decimals for this feature's arcs (an arc shared with a finer feature keeps the finer
        rounding; junction vertices always use the level's finest rounding so rings stay closed)."""
        polys = []
        for p in region:
            rs = []
            for k, r in enumerate(p):
                ir = qring(r)
                if len(ir) < 3:
                    continue
                a = iarea(ir)
                if a == 0:
                    continue
                if (k == 0 and a < 0) or (k > 0 and a > 0):
                    ir = ir[::-1]
                rs.append(ir)
            if rs:
                polys.append(rs)
        self.feats[fid] = polys
        self.tol[fid] = tol
        self.fnd[fid] = self.nd if nd is None else nd

    def build(self):
        nb = defaultdict(set)
        for polys in self.feats.values():
            for rs in polys:
                for r in rs:
                    n = len(r)
                    for i in range(n):
                        nb[r[i]].add(r[i - 1]); nb[r[i]].add(r[(i + 1) % n])
        self.junction = {v for v, s in nb.items() if len(s) != 2}
        self.arc_tol = {}
        self.arc_nd = {}
        self.ring_arcs = {}  # (fid, pi, ri) -> list of (arc_key, reversed)
        for fid, polys in self.feats.items():
            t = self.tol[fid]
            for pi, rs in enumerate(polys):
                for ri, r in enumerate(rs):
                    arcs = self._split(r)
                    lst = []
                    for a in arcs:
                        key, rev = self._key(a)
                        self.arc_tol[key] = min(self.arc_tol.get(key, 1e9), t)
                        self.arc_nd[key] = max(self.arc_nd.get(key, 0), self.fnd[fid])
                        lst.append((key, rev))
                    self.ring_arcs[(fid, pi, ri)] = lst

    def _split(self, r):
        n = len(r)
        js = [i for i in range(n) if r[i] in self.junction]
        if not js:
            # closed arc: start at the smallest vertex so every ring using it agrees
            i0 = min(range(n), key=lambda i: r[i])
            rr = r[i0:] + r[:i0]
            return [rr + [rr[0]]]
        arcs = []
        for k in range(len(js)):
            a, b = js[k], js[(k + 1) % len(js)]
            seg = [r[i % n] for i in range(a, (b if b > a else b + n) + 1)]
            arcs.append(seg)
        return arcs

    @staticmethod
    def _key(arc):
        t = tuple(arc)
        rt = t[::-1]
        return (min(t, rt), t != min(t, rt))

    def simplify(self, scale_tol=1.0, only=None):
        if not hasattr(self, "simp"):
            self.simp = {}
        for key, tol in self.arc_tol.items():
            if only is not None and key not in only:
                continue
            pts = list(key)
            tl = tol * scale_tol * SCALE
            if pts[0] == pts[-1]:
                far = max(range(len(pts)), key=lambda i: (pts[i][0] - pts[0][0]) ** 2 + (pts[i][1] - pts[0][1]) ** 2)
                s = dp(pts[:far + 1], tl)[:-1] + dp(pts[far:], tl) if far > 0 else pts
            else:
                s = dp(pts, tl)
            ndj, nda = self.nd, self.arc_nd[key]
            out = []
            last = len(s) - 1
            for i, (x, y) in enumerate(s):
                d = ndj if (i == 0 or i == last) else nda
                v = (round(x / SCALE, d), round(y / SCALE, d))
                if not out or out[-1] != v:
                    out.append(v)
            self.simp[key] = out

    def ring(self, fid, pi, ri):
        pts = []
        for key, rev in self.ring_arcs[(fid, pi, ri)]:
            s = self.simp[key]
            if rev:
                s = s[::-1]
            if pts and pts[-1] == s[0]:
                pts += s[1:]
            else:
                pts += s
        while len(pts) > 1 and pts[0] == pts[-1]:
            pts.pop()
        return pts

    def result(self, fid, min_area=0.0):
        """Region for a feature. Outer rings whose simplified area is <= min_area (sq deg) are dropped
        (holes are kept unless degenerate); if a feature would vanish, its arcs are re-simplified at
        ever smaller tolerance."""
        for attempt in range(8):
            polys = []
            for pi, rs in enumerate(self.feats[fid]):
                out = []
                for ri, _ in enumerate(rs):
                    r = self.ring(fid, pi, ri)
                    ar = abs(ring_area(r + r[:1])) if len(r) >= 3 else 0
                    if len(r) < 3 or ar == 0 or (ri == 0 and ar <= min_area):
                        if ri == 0:
                            out = None
                            break
                        continue
                    out.append([list(v) for v in r] + [list(r[0])])
                if out:
                    polys.append(out)
            if polys:
                return polys
            keys = {k for (fd, _, _), lst in self.ring_arcs.items() if fd == fid for k, _ in lst}
            for k in keys:
                self.arc_tol[k] /= 4
                self.arc_nd[k] = max(self.arc_nd[k], self.nd)
            self.simplify(only=keys)
            min_area = 0
        raise RuntimeError(f"feature {fid} vanished in simplification")


# ---------------------------------------------------------------- interior point
def polylabel(poly, precision=None, xscale=1.0):
    """Pole of inaccessibility of one polygon ([outer, *holes]) - Mapbox polylabel algorithm.
    xscale stretches x (use cos(lat) for lon/lat data) so distances are roughly isotropic."""
    P = [[[x * xscale, y] for x, y in r] for r in poly]
    xs = [x for x, _ in P[0]]; ys = [y for _, y in P[0]]
    minx, miny, maxx, maxy = min(xs), min(ys), max(xs), max(ys)
    w, h = maxx - minx, maxy - miny
    size = min(w, h)
    if precision is None:
        precision = max(size / 200, 1e-7)
    if size == 0:
        return [minx / xscale, miny]

    def sd(x, y):
        inside = poly_contains(P, x, y)
        d = min(seg_dist(x, y, r[i][0], r[i][1], r[i + 1][0], r[i + 1][1]) for r in P for i in range(len(r) - 1))
        return d if inside else -d
    heap = []
    cnt = 0

    def push(x, y, hsz):
        nonlocal cnt
        d = sd(x, y)
        heapq.heappush(heap, (-(d + hsz * math.sqrt(2)), cnt, x, y, hsz, d))
        cnt += 1
    hsz = size / 2
    x = minx
    while x < maxx:
        y = miny
        while y < maxy:
            push(x + hsz, y + hsz, hsz)
            y += size
        x += size
    # centroid guess
    A = ring_area(P[0])
    if A:
        cx = sum((P[0][i][0] + P[0][i + 1][0]) * (P[0][i][0] * P[0][i + 1][1] - P[0][i + 1][0] * P[0][i][1]) for i in range(len(P[0]) - 1)) / (6 * A)
        cy = sum((P[0][i][1] + P[0][i + 1][1]) * (P[0][i][0] * P[0][i + 1][1] - P[0][i + 1][0] * P[0][i][1]) for i in range(len(P[0]) - 1)) / (6 * A)
        best = (cx, cy, sd(cx, cy))
    else:
        best = (xs[0], ys[0], sd(xs[0], ys[0]))
    bb = (minx + w / 2, miny + h / 2)
    d = sd(*bb)
    if d > best[2]:
        best = (bb[0], bb[1], d)
    it = 0
    while heap and it < 20000:
        it += 1
        negmax, _, x, y, hh, d = heapq.heappop(heap)
        if d > best[2]:
            best = (x, y, d)
        if -negmax - best[2] <= precision:
            continue
        hh /= 2
        push(x - hh, y - hh, hh); push(x + hh, y - hh, hh)
        push(x - hh, y + hh, hh); push(x + hh, y + hh, hh)
    return [best[0] / xscale, best[1]]


def interior_point(region, geo=True):
    """Pole of inaccessibility of the largest part (by area)."""
    big = max(region, key=lambda p: abs(ring_area(p[0])) - sum(abs(ring_area(h)) for h in p[1:]))
    lat = sum(y for _, y in big[0]) / len(big[0])
    xs = math.cos(math.radians(lat)) if geo else 1.0
    pt = polylabel(big, xscale=xs)
    if not poly_contains(big, *pt):  # should not happen; fall back to a scanline midpoint
        ys = sorted(y for _, y in big[0])
        for frac in (0.5, 0.4, 0.6, 0.3, 0.7):
            y = ys[0] + (ys[-1] - ys[0]) * frac
            r = big[0]
            xs_ = sorted(r[i][0] + (y - r[i][1]) * (r[i + 1][0] - r[i][0]) / (r[i + 1][1] - r[i][1])
                         for i in range(len(r) - 1) if (r[i][1] > y) != (r[i + 1][1] > y))
            for k in range(0, len(xs_) - 1, 2):
                if poly_contains(big, (xs_[k] + xs_[k + 1]) / 2, y):
                    return [(xs_[k] + xs_[k + 1]) / 2, y]
    return pt


# ---------------------------------------------------------------- TopoJSON input
def topo_features(topo):
    """Decode a TopoJSON Topology into GeoJSON-like features (all objects)."""
    tr = topo.get("transform")
    arcs = []
    for a in topo["arcs"]:
        if tr:
            sx, sy = tr["scale"]; tx, ty = tr["translate"]
            x = y = 0
            pts = []
            for dx, dy in a:
                x += dx; y += dy
                pts.append([x * sx + tx, y * sy + ty])
        else:
            pts = [list(p) for p in a]
        arcs.append(pts)

    def ring(idx):
        out = []
        for i in idx:
            pts = arcs[i] if i >= 0 else arcs[~i][::-1]
            out += pts[1:] if out else pts
        return out
    feats = []
    for obj in topo["objects"].values():
        geoms = obj["geometries"] if obj["type"] == "GeometryCollection" else [obj]
        for g in geoms:
            if g["type"] == "Polygon":
                coords = [[ring(r) for r in g["arcs"]]]
            elif g["type"] == "MultiPolygon":
                coords = [[ring(r) for r in p] for p in g["arcs"]]
            else:
                continue
            feats.append({"properties": g.get("properties", {}),
                          "geometry": {"type": "MultiPolygon", "coordinates": coords}})
    return feats


# ---------------------------------------------------------------- snapping (vector levels)
def snap_regions(items, tol, move_vertices=False):
    """Make nearly-coincident borders of different features coincide exactly.

    items: list of (fid, region, priority) - lower priority value = its vertices win (put small
    features first so they are never deformed). Two steps, both limited to `tol` degrees:
      1. a vertex closer than tol to a vertex of an earlier (winning) feature moves onto it;
      2. a vertex of another feature lying within tol of an edge is inserted into that edge
         (T-junction), so both rings run through the same vertices.
    Returns {fid: region}."""
    order = sorted(range(len(items)), key=lambda i: items[i][2])
    cell = tol * 2
    vgrid = defaultdict(list)   # cell -> [(x, y, owner_rank)]
    rank = {items[i][0]: r for r, i in enumerate(order)}
    out = {}
    # step 1 (vertex moving) is off by default: moving vertices can fold a feature onto itself.
    # Reciprocal T-junction insertion (step 2) alone makes nearly-coincident borders identical.
    for i in order:
        if not move_vertices:
            out[items[i][0]] = items[i][1]
            continue
        fid, region, _ = items[i]
        me = rank[fid]
        newreg = []
        for p in region:
            np_ = []
            for r in p:
                nr = []
                for x, y in r:
                    gx, gy = int(math.floor(x / cell)), int(math.floor(y / cell))
                    best, bd = None, tol
                    for dx in (-1, 0, 1):
                        for dy in (-1, 0, 1):
                            for vx, vy, o in vgrid.get((gx + dx, gy + dy), ()):
                                if o == me:
                                    continue
                                d = math.hypot(vx - x, vy - y)
                                if d < bd:
                                    best, bd = (vx, vy), d
                    nr.append([best[0], best[1]] if best else [x, y])
                np_.append(nr)
            newreg.append(np_)
        for p in newreg:
            for r in p:
                for x, y in r:
                    vgrid[(int(math.floor(x / cell)), int(math.floor(y / cell)))].append((x, y, me))
        out[fid] = newreg
    # step 2: T-junction insertion
    allv = defaultdict(set)
    for fid, reg in out.items():
        for p in reg:
            for r in p:
                for x, y in r:
                    allv[(int(math.floor(x / cell)), int(math.floor(y / cell)))].add((x, y, rank[fid]))
    for fid, reg in out.items():
        me = rank[fid]
        newreg = []
        for p in reg:
            np_ = []
            for r in p:
                nr = [r[0]]
                for k in range(len(r) - 1):
                    a, b = r[k], r[k + 1]
                    dx, dy = b[0] - a[0], b[1] - a[1]
                    L2 = dx * dx + dy * dy
                    hits = []
                    if L2 > 0:
                        for gx in range(int(math.floor((min(a[0], b[0]) - tol) / cell)), int(math.floor((max(a[0], b[0]) + tol) / cell)) + 1):
                            for gy in range(int(math.floor((min(a[1], b[1]) - tol) / cell)), int(math.floor((max(a[1], b[1]) + tol) / cell)) + 1):
                                for vx, vy, o in allv.get((gx, gy), ()):
                                    if o == me or (vx, vy) == tuple(a) or (vx, vy) == tuple(b):
                                        continue
                                    t = ((vx - a[0]) * dx + (vy - a[1]) * dy) / L2
                                    if 0 < t < 1 and seg_dist(vx, vy, a[0], a[1], b[0], b[1]) < tol:
                                        hits.append((t, vx, vy))
                    for _, vx, vy in sorted(hits):
                        if [vx, vy] != nr[-1]:
                            nr.append([vx, vy])
                    if b != nr[-1]:
                        nr.append(b)
                np_.append(nr)
            newreg.append(np_)
        out[fid] = newreg
    return out


def clean_region(region):
    """Remove artefacts of simplification inside one feature: opposite doubled edges (zero-width
    spikes, a hole touching its outer ring) cancel; a tiny part that duplicates an edge of a bigger
    part in the same direction (a sliver folded onto the main outline) is dropped."""
    reg = dissolve([region], do_node=False)
    for _ in range(50):
        owners = defaultdict(list)
        for pi, p in enumerate(reg):
            for ri, r in enumerate(p):
                for k in range(len(r) - 1):
                    a, b = tuple(r[k]), tuple(r[k + 1])
                    owners[(min(a, b), max(a, b))].append((pi, ri))
        dup = {o for v in owners.values() if len(v) > 1 for o in v}
        if not dup:
            break
        pi, ri = min(dup, key=lambda o: abs(ring_area(reg[o[0]][o[1]])))
        if ri == 0:
            reg = [p for k, p in enumerate(reg) if k != pi]
        else:
            reg[pi] = [r for k, r in enumerate(reg[pi]) if k != ri]
    return reg if reg else region
