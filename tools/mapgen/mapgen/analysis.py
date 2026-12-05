"""Mask analysis: small-region repair, 1-px borders, adjacency, stats, labels, colouring.

All functions are deterministic: ties are always broken by (y, x) or by id.
"""
from __future__ import annotations

from array import array

# Border codes stored per pixel in the `border` bytearray.
NONE, BORDER, COAST = 0, 1, 2


def pixel_counts(mask, n: int) -> list:
    counts = [0] * (n + 1)
    for v in mask:
        counts[v] += 1
    return counts


def _neighbours4(i: int, w: int, h: int):
    x, y = i % w, i // w
    if x > 0:
        yield i - 1
    if x < w - 1:
        yield i + 1
    if y > 0:
        yield i - w
    if y < h - 1:
        yield i + w


# --------------------------------------------------------------------------
# small regions
# --------------------------------------------------------------------------
def ensure_min_pixels(mask, w: int, h: int, n: int, seeds: dict, min_px: int,
                      grow: bool = True, blocked=None, search_radius: int = 8) -> list:
    """Make every region own at least `min_px` pixels.

    Regions under the threshold (including ones that rasterised to 0 pixels,
    e.g. tiny islands or city-states) are grown from their existing pixels, or
    from `seeds[id]` (a float pixel position, usually the centroid of the
    region's largest polygon) when they have none. Growth claims 4-neighbour
    pixels in order: ocean first, then pixels of large neighbours that stay at
    or above `min_px`, nearest to the seed first, ties by (y, x). Other small
    regions and `blocked` pixels (inset frames) are never taken.

    Returns one report entry per region that was under the threshold:
    {"id", "pixels_before", "pixels_after", "status"} with status
    "grown" | "under-min" (could not reach min_px) | "reported" (grow=False).
    """
    counts = pixel_counts(mask, n)
    small = [r for r in range(1, n + 1) if counts[r] < min_px]
    protected = set(small)
    report = []

    def free(i, rid):
        if blocked is not None and blocked[i]:
            return False
        owner = mask[i]
        if owner == rid:
            return False
        if owner == 0:
            return True
        return owner not in protected and counts[owner] - 1 >= min_px

    def take(i, rid):
        counts[mask[i]] -= 1
        mask[i] = rid
        counts[rid] += 1

    for rid in small:
        entry = {"id": rid, "pixels_before": counts[rid]}
        if not grow:
            entry.update(pixels_after=counts[rid], status="reported")
            report.append(entry)
            continue
        sx, sy = seeds.get(rid, (w / 2.0, h / 2.0))
        cells = [i for i, v in enumerate(mask) if v == rid]
        if not cells:
            seed = _seed_pixel(sx, sy, w, h, lambda i, r=rid: free(i, r), search_radius)
            if seed is not None:
                take(seed, rid)
                cells = [seed]
        while cells and counts[rid] < min_px:
            best = None
            for c in cells:
                for j in _neighbours4(c, w, h):
                    if not free(j, rid):
                        continue
                    jx, jy = j % w, j // w
                    rank = (mask[j] != 0, (jx + 0.5 - sx) ** 2 + (jy + 0.5 - sy) ** 2, jy, jx)
                    if best is None or rank < best[0]:
                        best = (rank, j)
            if best is None:
                break
            take(best[1], rid)
            cells.append(best[1])
        entry["pixels_after"] = counts[rid]
        entry["status"] = "grown" if counts[rid] >= min_px else "under-min"
        report.append(entry)
    return report


def _seed_pixel(sx, sy, w, h, ok, radius):
    """Pixel containing (sx, sy) clamped to the canvas, or the nearest acceptable one."""
    px = min(w - 1, max(0, int(sx)))
    py = min(h - 1, max(0, int(sy)))
    best = None
    for y in range(max(0, py - radius), min(h, py + radius + 1)):
        for x in range(max(0, px - radius), min(w, px + radius + 1)):
            i = y * w + x
            if ok(i):
                rank = ((x - px) ** 2 + (y - py) ** 2, y, x)
                if best is None or rank < best[0]:
                    best = (rank, i)
    return None if best is None else best[1]


# --------------------------------------------------------------------------
# borders and adjacency
# --------------------------------------------------------------------------
def derive_borders(mask, ctx, w: int, h: int, n: int, counts: list):
    """Derive 1-px borders from the ID mask.

    * Between two regions: exactly one side becomes BORDER, the region with
      more pixels (ties: higher id), so small regions keep their fill.
    * Region next to ocean (mask 0 and no context): COAST on the region side.
    * Context land next to anything different: context border on the context side,
      so playable regions never lose pixels to context outlines.
    * A region left with no fill pixels gets its border/coast marks cleared
      (it renders as solid fill; the neighbour's border still separates them).

    Returns (border bytearray, context_border bytearray, neighbours dict id->sorted ids,
    cleared ids list).
    """
    border = bytearray(w * h)
    cborder = bytearray(w * h)
    adj = {}
    for i in range(w * h):
        a = mask[i]
        if a:
            for j in _neighbours4(i, w, h):
                b = mask[j]
                if b == a:
                    continue
                if b:
                    adj.setdefault(a, set()).add(b)
                    if (counts[a], a) > (counts[b], b):
                        border[i] = BORDER
                elif not ctx[j] and border[i] == NONE:
                    border[i] = COAST
        elif ctx[i]:
            c = ctx[i]
            for j in _neighbours4(i, w, h):
                if mask[j] or ctx[j] != c:
                    cborder[i] = 1
                    break
    edge = [0] * (n + 1)
    for i in range(w * h):
        if border[i]:
            edge[mask[i]] += 1
    cleared = [r for r in range(1, n + 1) if counts[r] and edge[r] >= counts[r]]
    if cleared:
        cs = set(cleared)
        for i in range(w * h):
            if border[i] and mask[i] in cs:
                border[i] = NONE
    neighbours = {r: sorted(s) for r, s in sorted(adj.items())}
    return border, cborder, neighbours, cleared


# --------------------------------------------------------------------------
# stats and label points
# --------------------------------------------------------------------------
def region_stats(mask, border, w: int, h: int, n: int) -> dict:
    """id -> {"pixels", "fill_pixels", "bbox" [x, y, w, h], "centroid" [x, y]} (pixel centres)."""
    acc = {}
    for i, r in enumerate(mask):
        if not r:
            continue
        x, y = i % w, i // w
        a = acc.get(r)
        if a is None:
            acc[r] = a = [0, 0, x, y, x, y, 0.0, 0.0]
        a[0] += 1
        if not border[i]:
            a[1] += 1
        a[2], a[3] = min(a[2], x), min(a[3], y)
        a[4], a[5] = max(a[4], x), max(a[5], y)
        a[6] += x + 0.5
        a[7] += y + 0.5
    out = {}
    for r in range(1, n + 1):
        a = acc.get(r)
        if a is None:
            out[r] = {"pixels": 0, "fill_pixels": 0, "bbox": None, "centroid": None}
            continue
        out[r] = {"pixels": a[0], "fill_pixels": a[1],
                  "bbox": [a[2], a[3], a[4] - a[2] + 1, a[5] - a[3] + 1],
                  "centroid": [round(a[6] / a[0], 2), round(a[7] / a[0], 2)]}
    return out


def label_points(mask, w: int, h: int, stats: dict) -> dict:
    """id -> [x, y] pixel (centre) deepest inside the region (chamfer distance to its edge).

    Ties go to the pixel nearest the centroid, then (y, x). A far better place
    for a label or a "found" marker than the centroid, which can fall outside
    concave regions (e.g. a crescent-shaped coast).
    """
    big = 1 << 30
    d = array("l", [0] * (w * h))
    for i, r in enumerate(mask):
        if not r:
            continue
        edge = any(mask[j] != r for j in _neighbours4(i, w, h))
        x, y = i % w, i // w
        if x in (0, w - 1) or y in (0, h - 1):
            edge = True
        d[i] = 1 if edge else big
    for i in range(w * h):  # forward pass
        if d[i] > 1:
            x = i % w
            d[i] = min(d[i], d[i - 1] + 1 if x > 0 else big, d[i - w] + 1 if i >= w else big)
    for i in range(w * h - 1, -1, -1):  # backward pass
        if d[i] > 1:
            x = i % w
            d[i] = min(d[i], d[i + 1] + 1 if x < w - 1 else big,
                       d[i + w] + 1 if i + w < w * h else big)
    best = {}
    for i, r in enumerate(mask):
        if not r:
            continue
        x, y = i % w, i // w
        cx, cy = stats[r]["centroid"]
        rank = (-d[i], (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2, y, x)
        if r not in best or rank < best[r][0]:
            best[r] = (rank, x, y)
    return {r: [x + 0.5, y + 0.5] for r, (_, x, y) in best.items()}


# --------------------------------------------------------------------------
# colouring
# --------------------------------------------------------------------------
def colour_slots(n: int, neighbours: dict, k: int) -> dict:
    """Greedy graph colouring with k slots (largest degree first, ties by id).

    Neighbouring regions get different land colours whenever k allows; with
    k >= 4 on planar-ish maps conflicts are rare. Returns id -> slot.
    """
    order = sorted(range(1, n + 1), key=lambda r: (-len(neighbours.get(r, ())), r))
    slot = {}
    for r in order:
        nb = neighbours.get(r, ())
        used = {slot[b] for b in nb if b in slot}
        free = [s for s in range(k) if s not in used]
        if free:
            slot[r] = free[0]
        else:
            slot[r] = min(range(k), key=lambda s: (sum(1 for b in nb if slot.get(b) == s), s))
    return slot
