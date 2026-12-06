"""Geometry checks for verify.py: the failure classes found by the 2026-12-03 data audit.

  seams     every feature is one clean outline per part: no edge is shared by two rings of the same
            feature (a dissolved region has no internal rings), so the anti-aliased ID raster has no
            seam lines through a region (audit E1, E2)
  size      every required region is >= 25 game px at the level's default view, or small:true (W4)
            - flat levels are rasterised exactly as fitted by the engine (195x330, 4% padding)
            - globe levels use the area on the sphere x R^2
  overlap   rasterised at a fine resolution: no required region is covered by a context region by
            more than 1%, nor by another required region by more than 0.5% (E7, W3, W8)
  gaps      vector test: an edge that is not shared with a neighbour must not run alongside a
            neighbour's border closer than eps (that is a sliver or a seam between two separately
            simplified borders) (W7)
  order     context first, then required, small required last (W3, W8)
  c         the label / marker point is inside the region's largest part
  grp       every required region has a progress group from the allowed set
  size_kb   each level file < 800 KB
"""
import math, os
from collections import defaultdict

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

import geom as G

GLOBE_W, GLOBE_H, FLAT_W, FLAT_H = 130, 220, 195, 330
ZOOM = {"world": 1.15, "usa": 2.7, "usc": 2.7}
# eps for the near-miss (sliver) test, degrees; well below each level's simplification tolerance
EPS = {"world": 0.002, "usa": 0.002, "usc": 0.002, "ny": 0.0003, "nyc": 0.00004, "php": 0.0008, "phi": 0.0008, "mnl": 0.00008, "bag": 0.00002}
# Real water narrower than eps between two regions (checked on the source data and satellite maps):
# coastlines that face each other there are correct, not slivers.
KNOWN_NARROW_WATER = {
    ("world", ("Norway", "Sweden")): "Iddefjord, the narrow fjord on the Norway-Sweden border",
    ("world", ("Iraq", "Kuwait")): "Khor Abdullah / Khor as-Subiyah between Bubiyan and the Iraqi coast",
    ("usa", ("Massachusetts", "Rhode Island")): "Palmer / Runnins River estuary at the head of Narragansett Bay",
    ("usc", ("Massachusetts", "Rhode Island")): "Palmer / Runnins River estuary at the head of Narragansett Bay",
    ("ny", ("Orange", "Pennsylvania")): "Delaware River at Port Jervis (the state line runs mid-river; TIGER water is cut out)",
    ("nyc", ("Essex County, NJ", "Morris County, NJ")): "Passaic River between East Hanover and Roseland (the county line runs mid-river; TIGER water is cut out)",
    ("nyc", ("Morris County, NJ", "Passaic County, NJ")): "Pompton River between Lincoln Park and Wayne (the county line runs mid-river; TIGER water is cut out)",
}
# fine raster resolution for the overlap test, degrees
RES = {"world": 0.05, "usa": 0.02, "usc": 0.02, "ny": 0.002, "nyc": 0.0001, "php": 0.004, "phi": 0.004, "mnl": 0.0002, "bag": 0.0001}


def check_seams(R, key, feats):
    bad = [(f["name"], G.internal_edges(f["p"])) for f in feats if G.internal_edges(f["p"])]
    if bad:
        for n, k in bad[:20]:
            R.hard(key, f"{n}: {k} edges shared between two of its own rings (internal seam)")
    else:
        R.ok(key, f"No region has internal seams: every part of all {len(feats)} regions is one dissolved outline.")


def flat_fit(feats):
    req = [f for f in feats if f["req"]]
    bb = [min(G.bbox(f["p"])[0] for f in req), min(G.bbox(f["p"])[1] for f in req),
          max(G.bbox(f["p"])[2] for f in req), max(G.bbox(f["p"])[3] for f in req)]
    k = math.cos(math.radians((bb[1] + bb[3]) / 2))
    s = min(FLAT_W / ((bb[2] - bb[0]) * k * 1.08), FLAT_H / ((bb[3] - bb[1]) * 1.08))
    return bb, k, s


def flat_pixel_counts(feats):
    """Pixels per feature when the level is drawn at the engine's default fit (no anti-aliasing)."""
    bb, k, s = flat_fit(feats)
    cx, cy = (bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2
    img = Image.new("I", (FLAT_W, FLAT_H), 0)
    d = ImageDraw.Draw(img)
    T = lambda x, y: (FLAT_W / 2 + (x - cx) * k * s, FLAT_H / 2 - (y - cy) * s)
    for i, f in enumerate(feats):
        for p in f["p"]:
            d.polygon([T(x, y) for x, y in p[0]], fill=i + 1)
            for h in p[1:]:
                d.polygon([T(x, y) for x, y in h], fill=0)
    a = np.array(img)
    return np.bincount(a.ravel(), minlength=len(feats) + 1)[1:], s


def check_size(R, key, feats, proj):
    small_needed = []
    if proj == "globe":
        Rr = 0.44 * min(GLOBE_W, GLOBE_H) * ZOOM[key]
        for f in feats:
            if f["req"]:
                px = G.region_area(f["p"], geo=True) * (math.pi / 180) ** 2 * Rr * Rr
                if px < 25 and not f.get("small"):
                    small_needed.append((f["name"], round(px, 1)))
        how = f"sphere area x R^2 at R={Rr:.1f}"
    else:
        cnt, s = flat_pixel_counts(feats)
        for i, f in enumerate(feats):
            if f["req"] and cnt[i] < 25 and not f.get("small"):
                small_needed.append((f["name"], int(cnt[i])))
        how = f"rasterised at the default fit ({FLAT_W}x{FLAT_H}, scale {s:.1f} px/deg)"
    if small_needed:
        for n, px in small_needed:
            R.hard(key, f"{n} is only {px} px at the default view ({how}) but has no small:true marker")
    else:
        R.ok(key, f"Every required region is >= 25 px at the default view or has a tap marker (small:true); {how}.")


def _raster(feats, bb, res):
    x0, y0, x1, y1 = bb
    W, H = int((x1 - x0) / res) + 1, int((y1 - y0) / res) + 1
    return W, H


def check_overlap(R, key, feats):
    res = RES[key]
    bb = [min(G.bbox(f["p"])[0] for f in feats), min(G.bbox(f["p"])[1] for f in feats),
          max(G.bbox(f["p"])[2] for f in feats), max(G.bbox(f["p"])[3] for f in feats)]
    if key in ("world",):
        bb = [-180, -90, 180, 90]
    x0, y0, x1, y1 = bb
    W, H = int((x1 - x0) / res) + 2, int((y1 - y0) / res) + 2
    owner = np.full((H, W), -1, np.int32)
    over = defaultdict(int)
    area = defaultdict(int)
    for i, f in enumerate(feats):
        b = G.bbox(f["p"])
        a, bx = max(0, int((b[0] - x0) / res) - 1), min(W, int((b[2] - x0) / res) + 2)
        c, e = max(0, int((y1 - b[3]) / res) - 1), min(H, int((y1 - b[1]) / res) + 2)
        if a >= bx or c >= e:
            continue
        im = Image.new("1", (bx - a, e - c), 0)
        d = ImageDraw.Draw(im)
        T = lambda x, y: ((x - x0) / res - a - 0.5, (y1 - y) / res - c - 0.5)
        for p in f["p"]:
            d.polygon([T(x, y) for x, y in p[0]], fill=1)
            for h in p[1:]:
                d.polygon([T(x, y) for x, y in h], fill=0)
        m = np.array(im, bool)
        # count only pixels well inside the polygon: a shared border pixel is drawn by both neighbours
        m = ndimage.binary_erosion(m)
        sub = owner[c:e, a:bx]
        prev = sub[m]
        area[i] = int(m.sum())
        for j, n in zip(*np.unique(prev[prev >= 0], return_counts=True)):
            over[(int(j), i)] += int(n)
        sub[m] = i
    fails = []
    for (j, i), n in over.items():
        for r_, o_ in ((i, j), (j, i)):
            if feats[r_]["req"] and area[r_]:
                frac = n / area[r_]
                lim = 0.01 if not feats[o_]["req"] else 0.005
                if frac > lim and n > 2:
                    fails.append((frac, feats[r_]["name"], feats[o_]["name"], n))
    if fails:
        for frac, a_, b_, n in sorted(fails, reverse=True)[:15]:
            R.hard(key, f"{a_} is overlapped by {b_} on {100 * frac:.1f}% of its area ({n} px at {res} deg)")
    else:
        tot = sum(over.values())
        R.ok(key, f"No required region is overlapped by a context region by more than 1% or by another required region by more than 0.5% (raster {res} deg; {tot} border pixels in total).")


def check_gaps(R, key, feats):
    if key == "phi":
        R.ok(key, "Gap test not applicable: islands never share a border (each island is one dissolved landmass; overlap test above covers them).")
        return
    """Near-miss edges: an unshared edge of one region running within eps of another region's
    boundary means a sliver/gap or overlap between borders that should have been shared."""
    eps = EPS[key]
    cell = max(eps * 40, 0.001)
    edges = []  # (fid_index, (x1,y1,x2,y2))
    owners = defaultdict(set)
    for i, f in enumerate(feats):
        for p in f["p"]:
            for r in p:
                for k in range(len(r) - 1):
                    a, b = tuple(r[k]), tuple(r[k + 1])
                    if a == b:
                        continue
                    key_ = (min(a, b), max(a, b))
                    owners[key_].add(i)
                    edges.append((i, a, b))
    grid = defaultdict(list)
    for i, a, b in edges:
        for gx in range(int(math.floor(min(a[0], b[0]) / cell)), int(math.floor(max(a[0], b[0]) / cell)) + 1):
            for gy in range(int(math.floor(min(a[1], b[1]) / cell)), int(math.floor(max(a[1], b[1]) / cell)) + 1):
                grid[(gx, gy)].append((i, a, b))
    bad = defaultdict(float)
    where = {}
    for i, a, b in edges:
        k_ = (min(a, b), max(a, b))
        if len(owners[k_]) > 1:
            continue  # shared border
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        if L < eps * 8:
            continue  # too short to hold a sliver longer than the check can resolve
        n = min(8, max(1, int(L / (eps * 4))))
        # sample along the edge, away from its end points (borders legitimately meet there)
        for t in [(eps * 3 + (L - eps * 6) * (s + 0.5) / n) / L for s in range(n)]:
            mx, my = a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])
            gx, gy = int(math.floor(mx / cell)), int(math.floor(my / cell))
            hit = None
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    for j, c, d in grid.get((gx + dx, gy + dy), ()):
                        if j == i or c in (a, b) or d in (a, b):
                            continue  # same region, or a neighbour's edge meeting this one at a junction
                        dd = G.seg_dist(mx, my, c[0], c[1], d[0], d[1])
                        if 1e-9 < dd < eps:
                            hit = j
                            break
                    if hit is not None:
                        break
                if hit is not None:
                    break
            if hit is not None:
                pair = tuple(sorted((feats[i]["name"], feats[hit]["name"])))
                bad[pair] += L / n
                where[pair] = (round(mx, 4), round(my, 4))
                break
    allowed = [(p, KNOWN_NARROW_WATER[(key, p)]) for p in bad if (key, p) in KNOWN_NARROW_WATER]
    for p, why in allowed:
        R.soft(key, f"Coastlines of {p[0]} and {p[1]} run within {eps} deg: real narrow water ({why}).")
    big = [(l, p) for p, l in bad.items() if l > eps * 3 and (key, p) not in KNOWN_NARROW_WATER]
    if big:
        for l, p in sorted(big, reverse=True)[:15]:
            R.hard(key, f"Sliver/gap between {p[0]} and {p[1]}: {l:.4f} deg of border run within {eps} deg without being shared (near {where[p]})")
    else:
        R.ok(key, f"No slivers or gaps: every border that runs within {eps} deg of a neighbour is exactly shared with it ({len(edges)} edges checked).")


def check_order_c_grp(R, key, feats, allowed):
    rank = [0 if not f["req"] else (2 if f.get("small") else 1) for f in feats]
    if rank != sorted(rank):
        R.hard(key, "Feature order is not context -> required -> small required")
    else:
        R.ok(key, "Feature order: context first, then required, small required last.")
    badc = []
    for f in feats:
        if not f["req"]:
            continue
        c = f.get("c")
        if not c:
            badc.append(f["name"] + " (no c)")
            continue
        if f.get("pt"):
            continue
        big = max(f["p"], key=lambda p: abs(G.ring_area(p[0])))
        if not G.poly_contains(big, c[0], c[1]):
            badc.append(f["name"])
    if badc:
        R.hard(key, "Marker/label point c is not inside the largest part: " + ", ".join(badc[:20]))
    else:
        R.ok(key, "Every required region's c lies inside its largest part.")
    badg = [f["name"] for f in feats if f["req"] and f.get("grp") not in allowed]
    if badg:
        R.hard(key, f"Missing or unknown progress group (grp): " + ", ".join(badg[:20]))
    else:
        from collections import Counter
        cnt = Counter(f["grp"] for f in feats if f["req"])
        R.ok(key, "Every required region has a progress group: " + ", ".join(f"{k} {v}" for k, v in sorted(cnt.items())))


def check_size_kb(R, key, path):
    kb = os.path.getsize(path) / 1024
    if kb > 800:
        R.hard(key, f"{os.path.basename(path)} is {kb:.0f} KB (limit 800 KB)")
    else:
        R.ok(key, f"{os.path.basename(path)} is {kb:.0f} KB.")


def run_all(R, key, data, allowed, path):
    feats = data["feats"]
    areas = [f for f in feats if not f.get("pt")]  # point features (capitals) are markers drawn on top
    check_seams(R, key, areas)
    check_size(R, key, feats, data.get("proj"))
    check_overlap(R, key, areas)
    check_gaps(R, key, areas)
    check_order_c_grp(R, key, feats, allowed)
    check_size_kb(R, key, path)
