"""Raster conflation: turn polygons from sources that do not share borders exactly into one clean
planar partition with exactly shared borders.

Some sources are simplified file-by-file (PSGC shapes are published one file per region or
district), so neighbours from different files overlap or leave thin gaps. Here every source is
painted into one label grid (a later layer wins where they overlap), thin unlabelled seams between
sources are given to the nearest label, and the grid is traced back into polygons. Two regions
that touch in the grid get the very same border vertices, so the shared-arc simplification in
geom.Topology keeps them gap- and overlap-free.
"""
import math
from collections import defaultdict

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

import geom as G


class Grid:
    def __init__(self, bb, res, dtype=np.int32):
        self.x0, self.y0 = bb[0], bb[1]
        self.res = res
        self.W = int(math.ceil((bb[2] - bb[0]) / res))
        self.H = int(math.ceil((bb[3] - bb[1]) / res))
        self.L = np.zeros((self.H, self.W), dtype=dtype)

    def _px(self, r):
        H, res = self.H, self.res
        # PIL samples pixel (c, r) at its centre (c, r) in polygon coordinates, so shift by half a pixel
        return [((x - self.x0) / res - 0.5, H - (y - self.y0) / res - 0.5) for x, y in r]

    def mask(self, region):
        """Boolean mask of the pixels whose centres are inside region (holes respected)."""
        img = Image.new("1", (self.W, self.H), 0)
        d = ImageDraw.Draw(img)
        for p in region:
            if len(p[0]) >= 3:
                d.polygon(self._px(p[0]), fill=1, outline=1)
        for p in region:
            for h in p[1:]:
                if len(h) >= 3:
                    d.polygon(self._px(h), fill=0, outline=None)
        return np.array(img, dtype=bool)

    def paint(self, label, region, where=None, only_empty=False):
        m = self.mask(region)
        if where is not None:
            m &= where
        if only_empty:
            m &= self.L == 0
        self.L[m] = label
        return m

    def fill_nearest(self, inside, candidates=None):
        """Every pixel of `inside` that has no label gets the label of the nearest labelled pixel
        (restricted to labels in `candidates` if given)."""
        lab = self.L
        src = lab > 0
        if candidates is not None:
            src &= np.isin(lab, list(candidates))
        todo = inside & (lab == 0)
        if not todo.any() or not src.any():
            return 0
        ys, xs = np.nonzero(inside)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        pad = 50
        y0, x0 = max(0, y0 - pad), max(0, x0 - pad)
        y1, x1 = min(self.H, y1 + pad), min(self.W, x1 + pad)
        sub_src = src[y0:y1, x0:x1]
        if not sub_src.any():
            return 0
        _, (iy, ix) = ndimage.distance_transform_edt(~sub_src, return_indices=True)
        sub = lab[y0:y1, x0:x1]
        t = todo[y0:y1, x0:x1]
        sub[t] = sub[iy[t], ix[t]]
        return int(t.sum())

    def fill_seams(self, groups, width):
        """Give unlabelled pixels that lie within `width` px of two different source groups (a seam
        between files) the label of the nearest labelled pixel. groups: dict label -> group id."""
        lab = self.L
        gid = np.zeros(int(lab.max()) + 1, dtype=np.int32)
        for k, v in groups.items():
            gid[k] = v
        G_ = gid[lab]
        empty = lab == 0
        near = {}
        for g in set(groups.values()):
            m = G_ == g
            if m.any():
                near[g] = ndimage.binary_dilation(m, iterations=width)
        cnt = np.zeros(lab.shape, dtype=np.int8)
        for m in near.values():
            cnt += m
        seam = empty & (cnt >= 2)
        if seam.any():
            _, (iy, ix) = ndimage.distance_transform_edt(lab == 0, return_indices=True)
            lab[seam] = lab[iy[seam], ix[seam]]
        return int(seam.sum())

    def drop_specks(self, min_px):
        """Reassign connected pieces of a label smaller than min_px (e.g. a few stray pixels of a
        neighbour left by generalisation differences) to the surrounding label."""
        lab = self.L
        changed = 0
        for v in np.unique(lab):
            if v == 0:
                continue
            m = lab == v
            cc, n = ndimage.label(m)
            if n <= 1:
                continue
            sizes = ndimage.sum(m, cc, range(1, n + 1))
            keep = int(np.argmax(sizes)) + 1
            for k in range(1, n + 1):
                if k != keep and sizes[k - 1] < min_px:
                    piece = cc == k
                    ring = ndimage.binary_dilation(piece) & ~piece
                    nb = lab[ring]
                    nb = nb[(nb != v) & (nb != 0)]
                    if nb.size:
                        lab[piece] = np.bincount(nb).argmax()
                        changed += int(piece.sum())
        return changed

    def trace(self):
        """Label grid -> {label: region}. Borders between labels are exactly shared."""
        H, W, res = self.H, self.W, self.res
        P = np.zeros((H + 2, W + 2), dtype=np.int32)
        P[1:-1, 1:-1] = self.L
        edges = defaultdict(list)
        # vertical edges between P[i, j] (left) and P[i, j+1] (right); grid x = j, y = H+1-i (top of row i)
        a, b = P[:, :-1], P[:, 1:]
        ii, jj = np.nonzero(a != b)
        for i, j in zip(ii.tolist(), jj.tolist()):
            la, lb = int(a[i, j]), int(b[i, j])
            top, bot = H + 1 - i, H - i
            if la:
                edges[la].append(((j, bot), (j, top)))      # left region: going up
            if lb:
                edges[lb].append(((j, top), (j, bot)))      # right region: going down
        a, b = P[:-1, :], P[1:, :]
        ii, jj = np.nonzero(a != b)
        for i, j in zip(ii.tolist(), jj.tolist()):
            la, lb = int(a[i, j]), int(b[i, j])
            y = H - i
            if la:
                edges[la].append(((j - 1, y), (j, y)))      # upper region: going east
            if lb:
                edges[lb].append(((j, y), (j - 1, y)))      # lower region: going west
        # corners where 3 or more labels meet are junctions and must be kept in every ring
        q = np.stack([P[:-1, :-1], P[:-1, 1:], P[1:, :-1], P[1:, 1:]])
        q.sort(axis=0)
        distinct = 1 + (q[1] != q[0]).astype(np.int8) + (q[2] != q[1]) + (q[3] != q[2])
        ji, jj = np.nonzero(distinct >= 3)
        junction = set(zip(jj.tolist(), (H - ji).tolist()))
        out = {}
        for lab_, E in edges.items():
            rings = G.chain(E)
            regs = []
            for r in rings:
                # drop collinear vertices of straight pixel runs, except at junctions
                n = len(r)
                keep = [r[k] for k in range(n)
                        if r[k] in junction or not ((r[k - 1][0] == r[k][0] == r[(k + 1) % n][0]) or (r[k - 1][1] == r[k][1] == r[(k + 1) % n][1]))]
                regs.append(keep)
            polys = assemble_grid(regs)
            out[lab_] = [[[[self.x0 + x * res, self.y0 + y * res] for x, y in ring] for ring in p] for p in polys]
        return out


def assemble_grid(rings):
    """Integer grid rings (open) -> polygons of closed rings; outer = positive area."""
    outers, holes = [], []
    for r in rings:
        a = G.iarea(r)
        if a == 0:
            continue
        (outers if a > 0 else holes).append((abs(a), r))
    outers.sort(key=lambda t: t[0])
    polys = [[o + [o[0]]] for _, o in outers]
    for ah, h in holes:
        # a hole edge midpoint nudged to the hole's outside (the polygon interior) is inside its outer
        (x1, y1), (x2, y2) = h[0], h[1]
        mx, my = (x1 + x2) / 2, (y1 + y2) / 2
        # interior of the hole's polygon is on the left of the hole edge direction
        nx, ny = -(y2 - y1), (x2 - x1)
        L = math.hypot(nx, ny) or 1
        px, py = mx + nx / L * 0.25, my + ny / L * 0.25
        for k, (ao, o) in enumerate(outers):
            if ao > ah and G.in_ring(px, py, polys[k][0]):
                polys[k].append(h + [h[0]])
                break
    return polys[::-1]
