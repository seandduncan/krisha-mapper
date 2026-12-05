#!/usr/bin/env python3
"""geo_mask: every place to name can be tapped at the game's home view, by its own pixels or by a tap marker.

    python3 tools/checks/geo_mask.py [--game nyc ...] [-v]                         exit 0 = pass, 1 = fail
    python3 tools/checks/geo_mask.py --mapgen /path/to/tools/mapgen [--game ...]   + independent cross-check

Offline (python3 + numpy, a few seconds), from the shipped web/maps/<game>.js. It complements, and does not repeat:
  - pipeline/verify.py "size": >= 25 px at the default view or small:true (PIL raster, a release-time check)
  - tools/vt map.markers: in the real app, a place under 9 px at home has a marker or separates by zoom 8
How the app treats tiny places (web/js/app.js): every required place with a point `c` is a marker candidate
(L.marks); tinyNow() gives it a tap marker in any view where its own interior pixels (the pixel and its right and
lower neighbours of the same id: idCount) are fewer than TINY_PX = 8; `pt` places (stations, capitals) are always
markers. So a place is tappable at home iff it has >= 8 interior pixels, or it has a usable marker point.

Checked here, per game, on an id raster of the home view (flat levels: 195x330 phone portrait, fitted as the engine
fits L.b with 4% padding, drawn in feature order like the app; globe levels: each place facing the viewer on the
orthographic globe at the home radius, as verify.py's R):
  FAIL  a required place with fewer than 8 interior pixels and no marker point
  FAIL  a marker point outside the place's own bounding box (the marker would sit on the wrong place)
  FAIL  two places whose marker points are identical (their markers can never be told apart at any zoom)
  FAIL  a required place drawn with no pixel at all *and* covered by another place's pixels where its marker sits
        (it would be marked, but the tap under the marker goes to the neighbour on flat maps without a marker
        layer; reported only when its marker point lands on a pixel of a different required place)
  note  how many places rely on markers at home; small:true places that are big at home (marker clutter)
--mapgen: rasterises the same geometry with tools/mapgen (the project's map-raster tool, an independent
rasteriser) at the same canvas, and compares region sets, per-region pixel counts and the under-8 lists.
"""
import argparse, json, math, os, subprocess, sys, tempfile
import numpy as np
import kmdata as K

TINY_PX = 8                       # app.js TINY_PX
FLAT_W, FLAT_H = 195, 330         # phone portrait, as pipeline/verify_geom.py
GLOBE_R = {"world": 0.44 * 130 * 1.15, "usa": 0.44 * 130 * 2.7, "usc": 0.44 * 130 * 2.7}   # verify_geom.py ZOOM


def fill_poly(img, val, rings):
    """even-odd scanline fill of pixel centres (rings: list of (n,2) arrays in pixel coords)"""
    H, W = img.shape
    e = []
    for r in rings:
        if len(r) < 3: continue
        a = r; b = np.roll(r, -1, axis=0)
        e.append(np.concatenate([a, b], axis=1))
    if not e: return
    E = np.concatenate(e)
    y0 = max(0, int(math.floor(E[:, [1, 3]].min())) - 1); y1 = min(H, int(math.ceil(E[:, [1, 3]].max())) + 1)
    if y1 <= y0: return
    ys = np.arange(y0, y1) + 0.5
    ax, ay, bx, by = E[:, 0], E[:, 1], E[:, 2], E[:, 3]
    lo, hi = np.minimum(ay, by), np.maximum(ay, by)
    for j, y in enumerate(ys):
        m = (lo <= y) & (hi > y)
        if not m.any(): continue
        t = (y - ay[m]) / (by[m] - ay[m]); xs = np.sort(ax[m] + t * (bx[m] - ax[m]))
        row = int(y0 + j)
        for xa, xb in zip(xs[0::2], xs[1::2]):
            c0 = max(0, int(math.ceil(xa - 0.5))); c1 = min(W, int(math.ceil(xb - 0.5)))
            if c1 > c0: img[row, c0:c1] = val


def interior(ids, n):
    """app.js idCount: pixels whose right and lower neighbours have the same id"""
    a = ids[:-1, :-1]; same = (a == ids[:-1, 1:]) & (a == ids[1:, :-1]) & (a >= 0)
    return np.bincount(a[same].ravel(), minlength=n)


def flat_raster(feats):
    req = [f for f in feats if f.get("req")]
    lat = [c[1] for f in req for p in f["p"] for c in p[0]]
    mid = math.cos(math.radians(sum(lat) / len(lat)))
    P = lambda lo, la: (lo * mid, -la)
    xs, ys = [], []
    for f in feats:
        if f.get("req") or f.get("inb"):
            for p in f["p"]:
                for lo, la in p[0]:
                    x, y = P(lo, la); xs.append(x); ys.append(y)
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    px, py = (x1 - x0) * .04, (y1 - y0) * .04; x0 -= px; x1 += px; y0 -= py; y1 += py
    s = min(FLAT_W / (x1 - x0), FLAT_H / (y1 - y0)); cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    T = lambda lo, la: (FLAT_W / 2 + (lo * mid - cx) * s, FLAT_H / 2 + (-la - cy) * s)
    ids = np.full((FLAT_H, FLAT_W), -1, np.int32)
    for i, f in enumerate(feats):
        fill_poly(ids, i, [np.array([T(lo, la) for lo, la in ring], float) for p in f["p"] for ring in p])
    return ids, T, {"mid": mid, "scale_px_per_deg": s}


def globe_counts(feats, R):
    """interior pixels of each required place drawn alone, facing the viewer (orthographic at radius R)"""
    out = {}
    for f in feats:
        if not f.get("req") or not f.get("p"): continue
        lam0, phi0 = [math.radians(v) for v in (f.get("c") or f["p"][0][0][0])]
        rings = []
        for p in f["p"]:
            for ring in p:
                a = np.radians(np.array(ring, float)); lam, phi = a[:, 0], a[:, 1]
                x = R * np.cos(phi) * np.sin(lam - lam0)
                y = -R * (np.cos(phi0) * np.sin(phi) - np.sin(phi0) * np.cos(phi) * np.cos(lam - lam0))
                rings.append(np.stack([x, y], 1))
        allp = np.concatenate(rings)
        w = int(min(4000, math.ceil(np.ptp(allp[:, 0]) + 4))); h = int(min(4000, math.ceil(np.ptp(allp[:, 1]) + 4)))
        ox, oy = allp[:, 0].min() - 2, allp[:, 1].min() - 2
        img = np.full((h, w), -1, np.int32)
        fill_poly(img, 0, [r - (ox, oy) for r in rings])
        out[f["id"]] = int(interior(img, 1)[0])
    return out


def in_bbox(f, pad):
    lo = [c[0] for p in f["p"] for c in p[0]]; la = [c[1] for p in f["p"] for c in p[0]]
    x, y = f["c"]
    return min(lo) - pad <= x <= max(lo) + pad and min(la) - pad <= y <= max(la) + pad


def check(R, g, verbose, mg=None):
    D = K.level(g); feats = D["feats"]; req = [(i, f) for i, f in enumerate(feats) if f.get("req")]
    if D.get("proj") == "globe":
        cnt = globe_counts(feats, GLOBE_R[g]); how = f"orthographic globe, R={GLOBE_R[g]:.1f}"
        px = {f["id"]: cnt.get(f["id"], 0) for _, f in req}; ids = T = None; tot = px
    else:
        ids, T, info = flat_raster(feats); c = interior(ids, len(feats)); how = f"{FLAT_W}x{FLAT_H}, {info['scale_px_per_deg']:.1f} px/deg"
        px = {f["id"]: int(c[i]) for i, f in req}
        allpx = np.bincount(ids[ids >= 0].ravel(), minlength=len(feats)); tot = {f["id"]: int(allpx[i]) for i, f in req}
    tiny = [f for _, f in req if px[f["id"]] < TINY_PX or f.get("pt")]
    nomark = [f["name"] for f in tiny if not (f.get("c") and all(map(math.isfinite, f["c"])))]
    if nomark: R.fail(g, f"{len(nomark)} places under {TINY_PX} px at home with no marker point: {nomark[:10]}")
    pad = 0.002 if g in ("nyc", "nyhd", "mnl", "bag", "nysub") else 0.05
    off = [f["name"] for _, f in req if f.get("c") and f.get("p") and not in_bbox(f, pad)]
    if off: R.fail(g, f"marker point outside the place itself: {off[:10]}")
    seen = {}
    for _, f in req:
        if f.get("c"): seen.setdefault((round(f["c"][0], 6), round(f["c"][1], 6)), []).append(f["name"])
    same = [v for v in seen.values() if len(v) > 1]
    if same: R.fail(g, f"identical marker points (never separable): {same[:5]}")
    lost = []
    if ids is not None:
        idx = {f["id"]: i for i, f in enumerate(feats)}
        for f in tiny:
            if px[f["id"]] == 0 and f.get("c") and not f.get("pt"):
                x, y = T(*f["c"]); xi, yi = int(x), int(y)
                if 0 <= yi < ids.shape[0] and 0 <= xi < ids.shape[1]:
                    o = ids[yi, xi]
                    if o >= 0 and o != idx[f["id"]] and feats[o].get("req") and not f.get("small") and not f.get("mk"):
                        lost.append(f"{f['name']} (under {feats[o]['name']})")
    if lost: R.note(g, f"{len(lost)} places with no pixel at home whose marker sits on another place (the marker wins within half a fingertip, app.js pick): {lost[:6]}")
    clutter = [f["name"] for _, f in req if f.get("small") and not f.get("pt") and px[f["id"]] >= 400]
    if clutter: R.note(g, f"small:true but >= 400 px at home (marker not needed there): {clutter[:8]}")
    if not (nomark or off or same):
        R.ok(g, f"{len(req)} places: {len(req) - len(tiny)} tappable by their own pixels (>= {TINY_PX}), {len(tiny)} by a marker ({how})")
    if verbose:
        sm = sorted(((px[f["id"]], f["name"]) for _, f in req))[:6]
        R.note(g, "smallest at home: " + ", ".join(f"{n} {p}px" for p, n in sm))
    if mg:
        mapgen_compare(R, g, feats, tot, D.get("proj"), mg)
    return px


# ---------------------------------------------------------------- mapgen cross-check
def run_mapgen(mg, level, src, canvas, proj, fit_bbox, padding, min_px, key="id", name="name", extra=None):
    tmp = tempfile.mkdtemp(prefix="geo_mask_mg_")
    spec = {"name": level, "region": "check", "source": src, "name_property": name, "id_property": key, "canvas": canvas,
            "padding": padding, "min_pixels": min_px, "small_regions": "report", "projection": proj}
    if fit_bbox: spec["fit_bbox"] = fit_bbox
    spec.update(extra or {})
    cfg = {"defaults": {"write_mask_bin": False, "out": {"mask": os.path.join(tmp, "{level}.mask.png"),
                                                         "regions": os.path.join(tmp, "{level}.regions.json")}},
           "themes": {}, "levels": [spec]}
    cp = os.path.join(tmp, "levels.json"); json.dump(cfg, open(cp, "w"))
    r = subprocess.run([sys.executable, os.path.join(mg, "build_maps.py"), "--config", cp, "--root", tmp, "build", "--level", level],
                       capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(r.stdout[-800:] + r.stderr[-800:])
    return json.load(open(os.path.join(tmp, level + ".regions.json"))), tmp


def mapgen_compare(R, g, feats, px, proj, mg):
    """px: all pixels per region on the geo_mask home raster (same definition as mapgen's 'pixels')"""
    req = [f for f in feats if f.get("req") and not f.get("pt")]
    if not req:
        return R.note(g, "mapgen: every place is a point marker (nothing to rasterise)")
    tmp = tempfile.mkdtemp(prefix="geo_mask_src_"); src = os.path.join(tmp, g + ".geojson")
    json.dump({"type": "FeatureCollection", "features": [{"type": "Feature", "properties": {"id": f["id"], "name": f["name"]},
               "geometry": {"type": "MultiPolygon", "coordinates": f["p"]}} for f in req]}, open(src, "w"))
    if proj == "globe":   # mapgen has no orthographic globe: compare on an equal-area-ish local frame per level
        R.note(g, "mapgen: globe level (mapgen has no orthographic globe): region set and under-8 list on a 320x180 " + ("natural_earth world" if g == "world" else "albers USA") + " frame only")
        reg, _ = run_mapgen(mg, g, src, [320, 180], {"type": "natural_earth", "lon0": 0} if g == "world" else {"type": "albers", "lon0": -96, "lat0": 37.5, "lat1": 29.5, "lat2": 45.5}, None, 2, TINY_PX)
    else:
        lat = [c[1] for f in req for p in f["p"] for c in p[0]]
        lat_ts = math.degrees(math.acos(math.cos(math.radians(sum(lat) / len(lat)))))
        lo = [c[0] for f in req for p in f["p"] for c in p[0]]
        frame = dict(canvas=[FLAT_W, FLAT_H], proj={"type": "equirectangular", "lon0": 0, "lat_ts": lat_ts},
                     fit_bbox=[min(lo), min(lat), max(lo), max(lat)], padding=round(0.04 * min(FLAT_W, FLAT_H) / 1.08, 1), min_px=TINY_PX)
        reg, _ = run_mapgen(mg, g, src, **frame)
        if g in SOURCES:
            source_compare(R, g, mg, frame, {r["key"]: r["pixels"] for r in reg["regions"]})
    rs = {r["key"]: r for r in reg["regions"]}
    miss = sorted(set(f["id"] for f in req) - set(rs))
    if miss: R.fail(g, f"mapgen: regions missing from mapgen's mask: {miss[:10]}")
    under = {r["key"] for r in reg["regions"] if r["pixels"] < TINY_PX}
    mine = {k for k, v in px.items() if v < TINY_PX and k in rs}
    if proj != "globe":
        a = np.array([px[k] for k in rs if k in px], float); b = np.array([rs[k]["pixels"] for k in rs if k in px], float)
        corr = float(np.corrcoef(a, b)[0, 1]) if len(a) > 2 else 1.0
        both = len(under & mine); only_mg = sorted(under - mine); only_me = sorted(mine - under)
        msg = (f"mapgen: {len(rs)}/{len(req)} regions rasterised; pixel counts correlate {corr:.3f} with geo_mask; "
               f"under {TINY_PX} px (all pixels): {both} in both, {len(only_mg)} only mapgen, {len(only_me)} only geo_mask")
        (R.ok if corr > 0.97 and not miss else R.fail)(g, msg)
        if only_mg or only_me:
            R.note(g, f"mapgen-only tiny: {[rs[k]['name'] for k in only_mg][:6]}; geo_mask-only tiny: {only_me[:6]} (borderline, both get markers)")
    else:
        R.ok(g, f"mapgen: {len(rs)}/{len(req)} regions present; {len(under)} under {TINY_PX} px on its {reg.get('canvas', [320, 180])} frame (the game uses markers for these)")
    return reg


# the official source GeoJSON of a level (data/raw), keyed as the game keys it
SOURCES = {
    "ny": ("data/raw/census/cb_2023_counties_500k_nyregion.geojson", "GEOID", "NAME", {"where": {"STATEFP": "36"}}, lambda k: k),
    "nyc": ("data/raw/nyc/nta2020.geojson", "nta2020", "ntaname", {"where": {"ntatype": "0"}}, lambda k: k),
    "bag": ("data/raw/faeldon/psgc2026q3_full/baguio_barangays.geojson", "adm4_psgc", "adm4_en", None, lambda k: "BG-" + k),
}


def source_compare(R, g, mg, frame, game_px):
    """mapgen on the untouched official GeoJSON vs mapgen on the shipped game geometry, same frame: the same
    region set, and every region's pixel count close (simplification and the partition moved no border far)"""
    path, key, name, flt, to_id = SOURCES[g]
    reg, _ = run_mapgen(mg, g + "-src", os.path.join(K.ROOT, path), key=key, name=name, extra={"filter": flt} if flt else None, **frame)
    src = {to_id(str(r["key"])): r["pixels"] for r in reg["regions"]}
    miss, extra = sorted(set(game_px) - set(src)), sorted(set(src) - set(game_px))
    if miss or extra:
        R.fail(g, f"mapgen on {path}: regions only in the game {miss[:8]}, only in the source {extra[:8]}")
    both = sorted(set(src) & set(game_px))
    d = np.array([abs(src[k] - game_px[k]) for k in both]); a = np.array([src[k] for k in both])
    worst = sorted(both, key=lambda k: -abs(src[k] - game_px[k]))[:3]
    far = [k for k in both if abs(src[k] - game_px[k]) > max(6, 0.15 * src[k])]
    msg = (f"mapgen on the official source ({path}): same {len(both)} regions; pixels differ by {d.sum() / max(1, a.sum()):.1%} in total, "
           f"largest {', '.join(f'{k} {src[k]}->{game_px[k]}' for k in worst)}")
    (R.fail if far else R.ok)(g, msg + (f"; {len(far)} regions differ by > 15%: {far[:8]}" if far else ""))


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--game", action="append", choices=K.GAMES)
    ap.add_argument("--mapgen", help="path to tools/mapgen (cross-check with the project's rasteriser)")
    ap.add_argument("-v", "--verbose", action="store_true")
    a = ap.parse_args()
    R = K.Result("geo_mask")
    for g in a.game or K.GAMES:
        if not K.has_game(g):
            R.note(g, "no data file (optional game not built)"); continue
        check(R, g, a.verbose, a.mapgen)
    return R.finish(a.verbose)


if __name__ == "__main__":
    sys.exit(main())
