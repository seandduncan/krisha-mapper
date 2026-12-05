"""Map projections and fitting projected geometry into a pixel box.

All projections take degrees and return plane units with y pointing NORTH;
`Fit` flips y when converting to pixels (pixel y points down).

Projection specs (level config "projection"):

  {"type": "equirectangular", "lon0": 0, "lat_ts": 0}
      Plate carree; lat_ts is the standard parallel (x is scaled by cos(lat_ts)).
  {"type": "local"}
      Equirectangular centred on the data: lon0 = bbox centre, lat_ts = bbox
      centre latitude. Good for small areas (a county, NYC, Baguio).
  {"type": "natural_earth", "lon0": 0}
      Natural Earth I (Savric et al.), a compromise world projection.
  {"type": "albers", "lon0": -96, "lat0": 37.5, "lat1": 29.5, "lat2": 45.5}
      Spherical Albers equal-area conic; good for countries and states at
      mid-latitudes. Any parameter may be "auto" (derived from the data bbox:
      lat1/lat2 at 1/6 and 5/6 of the latitude span).
  {"type": "mercator", "lon0": 0}
      Spherical Mercator (latitudes clamped to +-85).

Longitudes are taken relative to lon0 and unwrapped along each ring, so a
ring crossing the seam stays continuous (it may then extend past the canvas).
Resolved parameters are written to regions.json so runtimes can project
points (cities, pins) with the same maths.
"""
from __future__ import annotations

import math
from dataclasses import dataclass

from .errors import MapgenError

RAD = math.pi / 180.0


def wrap180(d: float) -> float:
    """Wrap a longitude difference into [-180, 180)."""
    return (d + 180.0) % 360.0 - 180.0


class Projection:
    """Base class: subclasses implement xy(dlon_deg, lat_deg)."""

    def __init__(self, params: dict):
        self.params = params
        self.lon0 = float(params.get("lon0", 0.0))

    def xy(self, dlon: float, lat: float):  # pragma: no cover - abstract
        raise NotImplementedError

    def point(self, lon: float, lat: float):
        return self.xy(wrap180(lon - self.lon0), lat)

    def ring(self, ring):
        """Project a ring, unwrapping longitudes so consecutive points stay close."""
        out, prev, rel = [], None, 0.0
        for lon, lat in ring:
            rel = wrap180(lon - self.lon0) if prev is None else rel + wrap180(lon - prev)
            prev = lon
            out.append(self.xy(rel, lat))
        return out


class Equirectangular(Projection):
    def __init__(self, params):
        super().__init__(params)
        self.k = math.cos(float(params.get("lat_ts", 0.0)) * RAD)

    def xy(self, dlon, lat):
        return dlon * RAD * self.k, lat * RAD


class NaturalEarth(Projection):
    """Natural Earth I polynomial (same coefficients as d3-geo / PROJ natearth)."""

    def xy(self, dlon, lat):
        lam, phi = dlon * RAD, lat * RAD
        p2 = phi * phi
        p4 = p2 * p2
        x = lam * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4)))
        y = phi * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4)))
        return x, y


class Albers(Projection):
    def __init__(self, params):
        super().__init__(params)
        p1, p2 = float(params["lat1"]) * RAD, float(params["lat2"]) * RAD
        p0 = float(params["lat0"]) * RAD
        self.n = (math.sin(p1) + math.sin(p2)) / 2.0
        if abs(self.n) < 1e-9:
            raise MapgenError("albers: lat1 and lat2 must not be symmetric about the equator")
        self.c = math.cos(p1) ** 2 + 2.0 * self.n * math.sin(p1)
        self.rho0 = math.sqrt(max(0.0, self.c - 2.0 * self.n * math.sin(p0))) / self.n

    def xy(self, dlon, lat):
        rho = math.sqrt(max(0.0, self.c - 2.0 * self.n * math.sin(lat * RAD))) / self.n
        theta = self.n * dlon * RAD
        return rho * math.sin(theta), self.rho0 - rho * math.cos(theta)


class Mercator(Projection):
    def xy(self, dlon, lat):
        lat = max(-85.0, min(85.0, lat))
        return dlon * RAD, math.log(math.tan(math.pi / 4.0 + lat * RAD / 2.0))


KINDS = {"equirectangular": Equirectangular, "local": Equirectangular,
         "natural_earth": NaturalEarth, "albers": Albers, "mercator": Mercator}


def resolve(spec: dict, bbox) -> dict:
    """Fill "auto"/missing parameters from the lon/lat bbox (w, s, e, n)."""
    spec = dict(spec or {"type": "local"})
    kind = spec.get("type", "local")
    if kind not in KINDS:
        raise MapgenError(f"unknown projection type {kind!r}; use one of {sorted(KINDS)}")
    w, s, e, n = bbox
    cx, cy = (w + e) / 2.0, (s + n) / 2.0

    def auto(name, value):
        if spec.get(name, "auto") == "auto":
            spec[name] = round(value, 6)

    if kind == "local":
        auto("lon0", cx)
        auto("lat_ts", cy)
    elif kind == "albers":
        auto("lon0", cx)
        auto("lat0", cy)
        auto("lat1", s + (n - s) / 6.0)
        auto("lat2", n - (n - s) / 6.0)
    else:
        spec.setdefault("lon0", 0.0)
        if kind == "equirectangular":
            spec.setdefault("lat_ts", 0.0)
    return spec


def make(spec: dict, bbox) -> Projection:
    spec = resolve(spec, bbox)
    return KINDS[spec["type"]](spec)


# --------------------------------------------------------------------------
# fitting
# --------------------------------------------------------------------------
@dataclass(frozen=True)
class Fit:
    """Plane -> pixel: px = tx + scale*x, py = ty - scale*y (pixel y points down)."""
    scale: float
    tx: float
    ty: float

    def ring(self, pts):
        s, tx, ty = self.scale, self.tx, self.ty
        # Rounding to 1e-6 px keeps results stable against last-ulp libm differences.
        return [(round(tx + s * x, 6), round(ty - s * y, 6)) for x, y in pts]

    def as_dict(self):
        return {"scale": round(self.scale, 9), "tx": round(self.tx, 6), "ty": round(self.ty, 6)}


def plane_bbox(rings):
    xs = [x for r in rings for x, _ in r]
    ys = [y for r in rings for _, y in r]
    if not xs:
        raise MapgenError("nothing to fit")
    return min(xs), min(ys), max(xs), max(ys)


def lonlat_box_outline(proj: Projection, bbox, steps: int = 64):
    """Projected outline of a lon/lat box (sampled, so curved edges count)."""
    w, s, e, n = bbox
    pts = []
    for i in range(steps + 1):
        t = i / steps
        pts += [(w + (e - w) * t, s), (w + (e - w) * t, n), (w, s + (n - s) * t), (e, s + (n - s) * t)]
    return [proj.xy(lon - proj.lon0, lat) for lon, lat in pts]


def fit_to_box(pbbox, box, padding: float) -> Fit:
    """Uniformly scale + centre plane bbox (x0, y0, x1, y1) into pixel box (x, y, w, h)."""
    x0, y0, x1, y1 = pbbox
    bx, by, bw, bh = box
    dx, dy = max(x1 - x0, 1e-12), max(y1 - y0, 1e-12)
    aw, ah = bw - 2 * padding, bh - 2 * padding
    if aw <= 0 or ah <= 0:
        raise MapgenError(f"padding {padding} leaves no room in box {box}")
    s = min(aw / dx, ah / dy)
    tx = bx + (bw - dx * s) / 2.0 - x0 * s
    ty = by + (bh - dy * s) / 2.0 + y1 * s
    return Fit(s, tx, ty)
