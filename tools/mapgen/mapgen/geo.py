"""GeoJSON loading, filtering and grouping features into regions.

Only Polygon / MultiPolygon (also inside GeometryCollection) are used; points
and lines are ignored. TopoJSON is rejected with a clear message.
Coordinates are (lon, lat) in degrees, as GeoJSON specifies; any third value
(altitude) is dropped.
"""
from __future__ import annotations

import glob
import hashlib
import json
import os
from dataclasses import dataclass, field

from .errors import MapgenError

GEOMETRY_TYPES = {"Point", "MultiPoint", "LineString", "MultiLineString", "Polygon",
                  "MultiPolygon", "GeometryCollection"}


@dataclass
class Region:
    """One tappable (or context) region: possibly several features merged by key."""
    key: str
    name: str
    props: dict
    polygons: list  # [[outer_ring, hole_ring, ...], ...]; ring = [(lon, lat), ...]
    id: int = 0
    extra: dict = field(default_factory=dict)


# --------------------------------------------------------------------------
# loading
# --------------------------------------------------------------------------
def source_paths(root: str, source: str) -> list:
    """Resolve a source (relative to root; may be a glob) to sorted file paths."""
    pattern = source if os.path.isabs(source) else os.path.join(root, source)
    if any(ch in source for ch in "*?["):
        paths = sorted(glob.glob(pattern))
        if not paths:
            raise MapgenError(f"no files match {source!r} (run pipeline/fetch_raw.py?)")
        return paths
    if not os.path.isfile(pattern):
        raise MapgenError(f"source not found: {source!r} (run pipeline/fetch_raw.py?)")
    return [pattern]


def sources_digest(paths: list) -> str:
    """SHA-256 over the source files (provenance for regions.json)."""
    h = hashlib.sha256()
    for p in paths:
        with open(p, "rb") as f:
            h.update(hashlib.sha256(f.read()).digest())
    return h.hexdigest()


def load_features(paths: list) -> list:
    feats = []
    for p in paths:
        try:
            with open(p, encoding="utf-8") as f:
                data = json.load(f)
        except (OSError, json.JSONDecodeError) as e:
            raise MapgenError(f"{p}: cannot read GeoJSON: {e}") from e
        feats.extend(_features(data, p))
    return feats


def _features(data, path):
    t = data.get("type") if isinstance(data, dict) else None
    if t == "FeatureCollection":
        return list(data.get("features") or [])
    if t == "Feature":
        return [data]
    if t in GEOMETRY_TYPES:
        return [{"type": "Feature", "properties": {}, "geometry": data}]
    if t == "Topology":
        raise MapgenError(f"{path}: TopoJSON is not supported; convert it to GeoJSON first")
    raise MapgenError(f"{path}: not GeoJSON (type={t!r})")


def polygons_of(geom) -> list:
    """Geometry -> list of polygons, each a list of rings of (lon, lat)."""
    if not geom:
        return []
    t, coords = geom.get("type"), geom.get("coordinates")
    if t == "Polygon":
        return [_polygon(coords)]
    if t == "MultiPolygon":
        return [_polygon(p) for p in coords]
    if t == "GeometryCollection":
        return [p for g in geom.get("geometries") or [] for p in polygons_of(g)]
    return []


def _polygon(rings):
    return [[(float(pt[0]), float(pt[1])) for pt in ring] for ring in rings if len(ring) >= 3]


# --------------------------------------------------------------------------
# filtering
# --------------------------------------------------------------------------
def _eq(a, b) -> bool:
    return a == b or (a is not None and b is not None and str(a) == str(b))


def matches(props: dict, cond: dict) -> bool:
    """All keys of cond must match; a list value means "any of these"."""
    for k, want in cond.items():
        wants = want if isinstance(want, list) else [want]
        if not any(_eq(props.get(k), w) for w in wants):
            return False
    return True


def apply_filter(features: list, flt) -> list:
    """flt = {"where": {...} or [{...}, ...] (OR), "exclude": {...} (any key matching drops)}."""
    if not flt:
        return list(features)
    where = flt.get("where")
    wheres = where if isinstance(where, list) else ([where] if where else [])
    exclude = flt.get("exclude") or {}
    out = []
    for f in features:
        p = f.get("properties") or {}
        if wheres and not any(matches(p, w) for w in wheres):
            continue
        if any(matches(p, {k: v}) for k, v in exclude.items()):
            continue
        out.append(f)
    return out


# --------------------------------------------------------------------------
# grouping
# --------------------------------------------------------------------------
def _scalar_props(props: dict, keep) -> dict:
    keys = keep if keep is not None else sorted(props)
    return {k: props.get(k) for k in keys
            if isinstance(props.get(k), (str, int, float, bool)) or props.get(k) is None}


def build_regions(features: list, *, name_property: str, id_property: str | None = None,
                  merge_property: str | None = None, merge_map: dict | None = None,
                  rename: dict | None = None, keep_properties: list | None = None,
                  dropped: list | None = None) -> list:
    """Group features into regions with ids 1..N assigned in sorted-key order.

    key = feature[id_property] (default: name_property), or feature[merge_property]
    when merging (e.g. provinces -> island groups). With `merge_map`
    ({feature key: group name}) features are merged into the mapped group and
    unmapped features are dropped (their keys appended to `dropped`).
    Features sharing a key are merged (their polygons combined). Features
    without polygons are skipped.
    """
    groups: dict = {}
    key_prop = merge_property or id_property or name_property
    for f in features:
        props = f.get("properties") or {}
        polys = [p for p in polygons_of(f.get("geometry")) if p]
        if not polys:
            continue
        key = props.get(key_prop)
        if key in (None, ""):
            raise MapgenError(f"feature without {key_prop!r}; available properties: "
                              f"{sorted(props)[:12]} (see `build_maps.py inspect`)")
        key = str(key)
        if merge_map is not None:
            if key not in merge_map:
                if dropped is not None:
                    dropped.append(key)
                continue
            key = str(merge_map[key])
        merged = bool(merge_property) or merge_map is not None
        name = key if merged else props.get(name_property)
        g = groups.get(key)
        if g is None:
            if merge_property:
                kept = {merge_property: props.get(merge_property)}
            elif merge_map is not None:
                kept = {}
            else:
                kept = _scalar_props(props, keep_properties)
            groups[key] = Region(key=key, name=str(name if name not in (None, "") else key),
                                 props=kept, polygons=list(polys))
        else:
            g.polygons.extend(polys)
    regions = sorted(groups.values(), key=lambda r: r.key)
    for r in regions:
        if rename and r.key in rename:
            r.name = str(rename[r.key])
    for i, r in enumerate(regions, 1):
        r.id = i
    if len(regions) > 65535:
        raise MapgenError("more than 65535 regions in one level")
    return regions


def lonlat_bbox(regions: list):
    """(west, south, east, north) over every vertex (naive; no antimeridian handling)."""
    w = s = float("inf")
    e = n = float("-inf")
    for r in regions:
        for poly in r.polygons:
            for ring in poly:
                for lon, lat in ring:
                    w, e = min(w, lon), max(e, lon)
                    s, n = min(s, lat), max(n, lat)
    if w == float("inf"):
        raise MapgenError("no polygon coordinates to fit")
    return w, s, e, n
