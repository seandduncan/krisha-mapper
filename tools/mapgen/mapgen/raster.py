"""Aliasing-free scanline polygon fill into a uint16 ID mask.

Sampling rule: pixel (x, y) belongs to a polygon iff its centre
(x + 0.5, y + 0.5) is inside, using the even-odd rule over all rings of the
polygon (so holes work), with half-open edge tests. Two polygons sharing an
edge therefore never both claim a pixel along that edge, and no pixel is
partially covered: there is no anti-aliasing anywhere.

The mask is an array('H') of width*height values, row-major; 0 = no region.
"""
from __future__ import annotations

import math
from array import array


def new_mask(width: int, height: int) -> array:
    return array("H", bytes(2 * width * height))


def ring_area(ring) -> float:
    """Signed shoelace area (pixel units)."""
    a = 0.0
    n = len(ring)
    for i in range(n):
        x0, y0 = ring[i]
        x1, y1 = ring[(i + 1) % n]
        a += x0 * y1 - x1 * y0
    return a / 2.0


def polygon_area(rings) -> float:
    """Outer area minus holes (absolute)."""
    if not rings:
        return 0.0
    return max(0.0, abs(ring_area(rings[0])) - sum(abs(ring_area(r)) for r in rings[1:]))


def ring_centroid(ring):
    """Area centroid of a ring; vertex mean for degenerate rings."""
    a = cx = cy = 0.0
    n = len(ring)
    for i in range(n):
        x0, y0 = ring[i]
        x1, y1 = ring[(i + 1) % n]
        cross = x0 * y1 - x1 * y0
        a += cross
        cx += (x0 + x1) * cross
        cy += (y0 + y1) * cross
    if abs(a) < 1e-12:
        return sum(p[0] for p in ring) / n, sum(p[1] for p in ring) / n
    return cx / (3.0 * a), cy / (3.0 * a)


def fill_polygon(mask: array, width: int, rings, value: int, clip) -> int:
    """Fill one polygon (outer + hole rings, pixel coords) with `value`.

    clip = (x0, y0, x1, y1), half-open. Returns the number of pixels written.
    """
    cx0, cy0, cx1, cy1 = clip
    rows: dict = {}
    for ring in rings:
        n = len(ring)
        for i in range(n):
            xa, ya = ring[i]
            xb, yb = ring[(i + 1) % n]
            if ya == yb:
                continue  # horizontal edges never cross a scanline centre
            if ya > yb:
                xa, ya, xb, yb = xb, yb, xa, ya
            r0 = max(cy0, math.ceil(ya - 0.5))
            r1 = min(cy1, math.ceil(yb - 0.5))
            if r0 >= r1:
                continue
            k = (xb - xa) / (yb - ya)
            for r in range(r0, r1):
                rows.setdefault(r, []).append(xa + (r + 0.5 - ya) * k)
    written = 0
    one = array("H", [value])
    for r in sorted(rows):
        xs = sorted(rows[r])
        base = r * width
        for j in range(0, len(xs) - 1, 2):
            a = max(cx0, math.ceil(xs[j] - 0.5))
            b = min(cx1, math.ceil(xs[j + 1] - 0.5))
            if a < b:
                mask[base + a:base + b] = one * (b - a)
                written += b - a
    return written
