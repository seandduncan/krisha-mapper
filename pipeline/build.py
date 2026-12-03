#!/usr/bin/env python3
"""Build the game's map files (web/maps/<level>.js) from the raw sources in data/raw/.

Every required region comes from the canonical lists in canonical.py; a region that cannot be
matched to a shape fails the build. Context shapes (neighbours, water) are drawn faded and are
never required.
"""
import json, math, os, sys
from collections import defaultdict

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import canonical as C

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "data", "raw")
OUT = os.path.join(ROOT, "web", "maps")
REPORT = {}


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
        out = []
        for g in geom["geometries"]:
            out += parts(g)
        return out
    return []


# ---------- geometry helpers ----------
def dp(pts, tol):
    """Douglas-Peucker on an open polyline (list of [x,y])."""
    if len(pts) < 3:
        return pts
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        ax, ay = pts[a]; bx, by = pts[b]
        dx, dy = bx - ax, by - ay
        L = math.hypot(dx, dy) or 1e-12
        best, bi = -1, -1
        for i in range(a + 1, b):
            px, py = pts[i]
            d = abs(dy * px - dx * py + bx * ay - by * ax) / L if (dx or dy) else math.hypot(px - ax, py - ay)
            if d > best:
                best, bi = d, i
        if best > tol:
            keep[bi] = True
            stack += [(a, bi), (bi, b)]
    return [p for p, k in zip(pts, keep) if k]


def ring_area(r):
    a = 0.0
    for i in range(len(r) - 1):
        a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]
    return a / 2


def simplify_ring(r, tol, nd):
    r = [[round(x, nd), round(y, nd)] for x, y in r]
    if len(r) < 4:
        return None
    s = dp(r[:-1], tol) if tol > 0 else r[:-1]
    if len(s) < 3:
        return None
    s.append(s[0])
    out = [s[0]]
    for p in s[1:]:
        if p != out[-1]:
            out.append(p)
    return out if len(out) >= 4 else None


def simplify_poly(poly_parts, tol, nd, keep_one=True):
    """Simplify a list of polygons (each [outer, *holes]). Never lets a feature vanish."""
    res = []
    for p in poly_parts:
        outer = simplify_ring(p[0], tol, nd)
        if not outer:
            continue
        holes = [h for h in (simplify_ring(h, tol, nd) for h in p[1:]) if h]
        res.append([outer] + holes)
    if not res and keep_one and poly_parts:
        big = max(poly_parts, key=lambda p: abs(ring_area(p[0])))
        res = [[[[round(x, nd + 1), round(y, nd + 1)] for x, y in big[0]]]]
    return res


def bbox(poly_parts):
    xs = [x for p in poly_parts for r in p for x, _ in r]
    ys = [y for p in poly_parts for r in p for _, y in r]
    return [min(xs), min(ys), max(xs), max(ys)]


def centroid(poly_parts):
    """Area-weighted centroid of the largest outer ring (good enough for markers/labels)."""
    big = max((p[0] for p in poly_parts), key=lambda r: abs(ring_area(r)))
    A = ring_area(big)
    if abs(A) < 1e-12:
        xs = [x for x, _ in big]; ys = [y for _, y in big]
        return [sum(xs) / len(xs), sum(ys) / len(ys)]
    cx = cy = 0.0
    for i in range(len(big) - 1):
        f = big[i][0] * big[i + 1][1] - big[i + 1][0] * big[i][1]
        cx += (big[i][0] + big[i + 1][0]) * f
        cy += (big[i][1] + big[i + 1][1]) * f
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


def write_level(key, data):
    os.makedirs(OUT, exist_ok=True)
    s = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(OUT, key + ".js"), "w", encoding="utf-8") as f:
        f.write("window.KM_DATA=window.KM_DATA||{};KM_DATA[%s]=%s;\n" % (json.dumps(key), s))
    req = [x for x in data["feats"] if x["req"]]
    REPORT[key] = {"required": len(req), "context": len(data["feats"]) - len(req),
                   "water": len(data.get("water", [])), "bytes": len(s)}
    print(f"  {key}: {len(req)} required, {len(data['feats']) - len(req)} context, {len(s)/1024:.0f} KB")


# ---------- levels ----------
def ne_iso(p):
    for k in ("ISO_A2_EH", "ISO_A2", "iso_a2"):
        v = p.get(k)
        if v and v != "-99":
            return v
    if p.get("ADM0_A3") == "KOS" or p.get("ADMIN") == "Kosovo":
        return "XK"
    return None


def build_world():
    ne50 = load("naturalearth/ne_50m_admin_0_countries.geojson")["features"]
    ne10 = load("naturalearth/ne_10m_admin_0_countries.geojson")["features"]
    by50 = defaultdict(list)
    for f in ne50:
        by50[ne_iso(f["properties"])].append(f)
    by10 = defaultdict(list)
    for f in ne10:
        by10[ne_iso(f["properties"])].append(f)
    feats, used, notes = [], set(), []
    for iso, name, wiki, alts in C.COUNTRIES:
        src = by50.get(iso) or by10.get(iso)
        if not src:
            raise SystemExit(f"World: no shape for {iso} {name}")
        if not by50.get(iso):
            notes.append(f"{name}: taken from Natural Earth 10m (absent at 50m)")
        polys = [p for f in src for p in parts(f["geometry"])]
        sp = simplify_poly(polys, 0.04, 3)
        area = sum(abs(ring_area(p[0])) for p in sp)
        if area < 0.6 and by10.get(iso):
            # small and island countries: use the detailed 10m shapes so every atoll is present
            polys = [p for f in by10[iso] for p in parts(f["geometry"])]
            sp = simplify_poly(polys, 0.005, 4)
            notes.append(f"{name}: detailed Natural Earth 10m shapes (small country)")
        feats.append(feat(iso, name, sp, True, alts, wiki or name,
                          extra={"c": [round(v, 3) for v in centroid(polys)], "small": area < 0.6}))
        used.add(iso)
    for f in ne50:
        p = f["properties"]
        iso = ne_iso(p)
        if iso in used:
            continue
        nm = p.get("NAME_EN") or p.get("ADMIN") or p.get("NAME")
        sp = simplify_poly(parts(f["geometry"]), 0.04, 3)
        if sp:
            feats.append(feat("ctx-" + (iso or p.get("ADM0_A3", nm)), nm, sp, False, wiki=nm))
    REPORT["world_notes"] = notes
    write_level("world", {"feats": feats, "proj": "globe", "water": lakes([-180, -90, 180, 90], 1.5, "50m")})


def admin1(country):
    a = load("naturalearth/ne_10m_admin_1_states_provinces.geojson")["features"]
    return [f for f in a if f["properties"].get("adm0_a3") == country]


def admin0(isos, tol=0.02):
    ne = load("naturalearth/ne_50m_admin_0_countries.geojson")["features"]
    out = []
    for f in ne:
        iso = ne_iso(f["properties"])
        if iso in isos:
            out.append(feat("ctx-" + iso, f["properties"]["NAME_EN"], simplify_poly(parts(f["geometry"]), tol, 3), False))
    return out


def lakes(bb, min_area, res="10m"):
    lk = load(f"naturalearth/ne_{res}_lakes.geojson")["features"]
    out = []
    for f in lk:
        ps = parts(f["geometry"])
        b = bbox(ps)
        if b[2] < bb[0] or b[0] > bb[2] or b[3] < bb[1] or b[1] > bb[3]:
            continue
        if sum(abs(ring_area(p[0])) for p in ps) < min_area:
            continue
        out.append({"name": f["properties"].get("name"), "p": simplify_poly(ps, 0.005, 4)})
    return out


def build_usa():
    st = {f["properties"]["postal"]: f for f in admin1("USA")}
    feats = []
    for code, name in C.US_STATES:
        f = st.get(code)
        if not f:
            raise SystemExit(f"USA: no shape for {code}")
        polys = parts(f["geometry"])
        feats.append(feat("US-" + code, name, simplify_poly(polys, 0.012, 3), True,
                          wiki=C.US_WIKI.get(code, name), extra={"c": [round(v, 3) for v in centroid(polys)]}))
    if "DC" in st:
        feats.append(feat("US-DC", "District of Columbia", simplify_poly(parts(st["DC"]["geometry"]), 0.005, 3), False,
                          wiki="Washington, D.C."))
    # Neighbouring countries come from the World level at runtime (the US game is played on the globe).
    write_level("usa", {"feats": feats, "proj": "globe", "water": lakes([-125, 24, -66, 50], 0.3, "50m")})


def build_ny():
    cty = {f["id"]: f for f in load("plotly/geojson-counties-fips.json")["features"]}
    feats = []
    # The five NYC counties come from NYC Planning's detailed NTA shapes (the Census file is too coarse
    # around the Harlem River); they are drawn last so they sit cleanly over the coarse neighbours.
    nta_by = defaultdict(list)
    for f in load("nyc/nta2020.geojson")["features"]:
        nta_by["36" + f["properties"]["countyfips"]] += parts(f["geometry"])
    nyc_feats = []
    for name, fips, seat in C.NY_COUNTIES:
        f = cty.get(fips)
        if not f:
            raise SystemExit(f"NY: no shape for {fips} {name}")
        if f["properties"]["NAME"] != name and not (name == "St. Lawrence" and "Lawrence" in f["properties"]["NAME"]):
            raise SystemExit(f"NY: name mismatch {fips}: {f['properties']['NAME']} != {name}")
        polys = nta_by.get(fips) or parts(f["geometry"])
        (nyc_feats if fips in nta_by else feats).append(feat(fips, name, simplify_poly(polys, 0.0006 if fips in nta_by else 0.002, 4), True, C.NY_COUNTY_ALIASES.get(name, []),
                          C.NY_COUNTY_WIKI.get(name, f"{name} County, New York"), extra={"c": [round(v, 4) for v in centroid(polys)]}))
    feats += nyc_feats
    st = {f["properties"]["postal"]: f for f in admin1("USA")}
    for code in ["PA", "NJ", "CT", "MA", "VT"]:
        feats.append(feat("ctx-US-" + code, st[code]["properties"]["name"], simplify_poly(parts(st[code]["geometry"]), 0.004, 3), False))
    for f in admin1("CAN"):
        if f["properties"].get("postal") in ("ON", "QC"):
            feats.append(feat("ctx-CA-" + f["properties"]["postal"], f["properties"]["name"], simplify_poly(parts(f["geometry"]), 0.006, 3), False))
    write_level("ny", {"feats": feats, "proj": "eq", "water": lakes([-80.5, 40.3, -71.5, 45.3], 0.01)})


def build_nyc():
    nta = load("nyc/nta2020.geojson")["features"]
    feats = []
    kinds = {"5": "rural", "6": "park", "7": "cemetery", "8": "airport", "9": "park"}
    for f in nta:
        p = f["properties"]
        polys = parts(f["geometry"])
        req = str(p["ntatype"]) == "0"
        name = p["ntaname"]
        feats.append(feat(p["nta2020"], name, simplify_poly(polys, 0.00025, 5), req,
                          wiki=None, kind=None if req else kinds.get(str(p["ntatype"]), "other"),
                          extra={"boro": p["boroname"], "c": [round(v, 5) for v in centroid(polys)]}))
    cty = {f["id"]: f for f in load("plotly/geojson-counties-fips.json")["features"]}
    for fips in ["34017", "34003", "34013", "34039", "34023", "34031", "36059", "36119"]:
        f = cty[fips]
        feats.append(feat("ctx-" + fips, f["properties"]["NAME"] + (" County, NJ" if fips.startswith("34") else " County"),
                          simplify_poly(parts(f["geometry"]), 0.0008, 4), False))
    write_level("nyc", {"feats": feats, "proj": "eq"})


def ph_provinces():
    import glob
    fs = []
    for fn in sorted(glob.glob(os.path.join(RAW, "faeldon", "regions", "*.json"))):
        fs += json.load(open(fn, encoding="utf-8"))["features"]
    return fs


def build_php():
    fs = ph_provinces()
    by = defaultdict(list)
    for f in fs:
        by[f["properties"]["adm2_en"]].append(f)
    feats = []
    for name in C.PH_PROVINCES:
        if name not in by:
            raise SystemExit(f"PH: no shape for province {name}")
        polys = [p for f in by[name] for p in parts(f["geometry"])]
        feats.append(feat("PH-" + str(by[name][0]["properties"]["adm2_psgc"]), name, simplify_poly(polys, 0.004, 4), True,
                          C.PH_PROVINCE_ALIASES.get(name, []), C.PH_PROVINCE_WIKI.get(name, name),
                          extra={"c": [round(v, 4) for v in centroid(polys)]}))
    ncr = [p for k, v in by.items() if k.startswith("NCR") for f in v for p in parts(f["geometry"])]
    feats.append(feat("PH-NCR", "Metro Manila", simplify_poly(ncr, 0.002, 4), True, C.PH_PROVINCE_ALIASES["Metro Manila"],
                      "Metro Manila", extra={"c": [round(v, 4) for v in centroid(ncr)]}))
    known = set(C.PH_PROVINCES)
    for k, v in by.items():
        if k in known or k.startswith("NCR"):
            continue
        nm = k.replace(" (Not a Province)", "")
        polys = [p for f in v for p in parts(f["geometry"])]
        feats.append(feat("ctx-" + nm, nm, simplify_poly(polys, 0.004, 4), False))
    write_level("php", {"feats": feats, "proj": "eq"})
    return by


def build_phi():
    fs = ph_provinces()
    allparts = [(f["properties"]["adm2_en"], p) for f in fs for p in parts(f["geometry"])]
    x0, y0, x1, y1 = 116.8, 4.4, 126.8, 21.3
    r = 0.004
    W, H = int((x1 - x0) / r), int((y1 - y0) / r)
    tx = lambda x, y: ((x - x0) / r, (y1 - y) / r)
    img = Image.new("1", (W, H), 0)
    d = ImageDraw.Draw(img)
    for _, p in allparts:
        d.polygon([tx(x, y) for x, y in p[0]], fill=1)
    for _, p in allparts:
        for h in p[1:]:
            d.polygon([tx(x, y) for x, y in h], fill=0)
    land = np.array(img, dtype=bool)
    lab, n = ndimage.label(land, structure=[[0, 1, 0], [1, 1, 1], [0, 1, 0]])
    comp_of = {}
    notes = []
    for name, (lx, ly), wiki in C.PH_ISLANDS:
        px, py = tx(lx, ly)
        px, py = int(px), int(py)
        found = 0
        for rad in range(0, 16):
            win = lab[max(0, py - rad):py + rad + 1, max(0, px - rad):px + rad + 1]
            vals = win[win > 0]
            if vals.size:
                found = int(np.bincount(vals).argmax())
                break
        if not found:
            notes.append(f"{name}: reference point not on land at this resolution (island skipped)")
            continue
        if found in comp_of.values():
            other = [k for k, v in comp_of.items() if v == found][0]
            notes.append(f"{name}: shares a landmass with {other} in the source data")
        comp_of[name] = found
    owners = defaultdict(list)
    for k, v in comp_of.items():
        owners[v].append(k)
    groups = defaultdict(list)
    rest = []
    for prov, p in allparts:
        b = bbox([p])
        w = max(1, int((b[2] - b[0]) / r) + 3); h = max(1, int((b[3] - b[1]) / r) + 3)
        im = Image.new("1", (w, h), 0)
        ImageDraw.Draw(im).polygon([((x - b[0]) / r + 1, (b[3] - y) / r + 1) for x, y in p[0]], fill=1)
        a = np.array(im, dtype=bool)
        ys, xs = np.nonzero(a)
        lbl = 0
        if xs.size:
            gx = ((b[0] - x0) / r + xs - 1).astype(int).clip(0, W - 1)
            gy = ((y1 - b[3]) / r + ys - 1).astype(int).clip(0, H - 1)
            v = lab[gy, gx]
            v = v[v > 0]
            if v.size:
                lbl = int(np.bincount(v).argmax())
        names = owners.get(lbl, [])
        if len(names) == 1:
            groups[names[0]].append(p)
        elif len(names) > 1 and C.PH_PROVINCE_ISLAND.get(prov) in names:
            groups[C.PH_PROVINCE_ISLAND[prov]].append(p)
        elif len(names) > 1:
            cx, cy = centroid([p])
            best = min(names, key=lambda nm: math.hypot(cx - dict((a, b) for a, b, _ in C.PH_ISLANDS)[nm][0], cy - dict((a, b) for a, b, _ in C.PH_ISLANDS)[nm][1]))
            groups[best].append(p)
        else:
            rest.append(p)
    feats = []
    wiki = {a: c for a, _, c in C.PH_ISLANDS}
    for name, _, _ in C.PH_ISLANDS:
        if name in groups:
            polys = groups[name]
            feats.append(feat("ISL-" + name, name, simplify_poly(polys, 0.004, 4), True, wiki=wiki[name],
                              extra={"c": [round(v, 4) for v in centroid(polys)]}))
    small = simplify_poly(rest, 0.004, 4, keep_one=False)
    if small:
        feats.append(feat("ctx-small", "Smaller island", small, False))
    REPORT["phi_notes"] = notes
    REPORT["phi_landmasses"] = int(n)
    write_level("phi", {"feats": feats, "proj": "eq"})


def build_mnl(prov_by):
    import glob
    fs = []
    for fn in sorted(glob.glob(os.path.join(RAW, "faeldon", "ncr", "*.json"))):
        fs += json.load(open(fn, encoding="utf-8"))["features"]
    by = {f["properties"]["adm3_en"]: f for f in fs}
    feats = []
    for game, src, wiki in C.METRO_MANILA:
        f = by.get(src)
        if not f:
            raise SystemExit(f"Metro Manila: no shape for {src}")
        polys = parts(f["geometry"])
        feats.append(feat("MM-" + str(f["properties"]["adm3_psgc"]), game, simplify_poly(polys, 0.0003, 5), True,
                          [src] if src != game else [], wiki, extra={"c": [round(v, 5) for v in centroid(polys)]}))
    for nm in ["Bulacan", "Rizal", "Cavite", "Laguna"]:
        polys = [p for f in prov_by[nm] for p in parts(f["geometry"])]
        feats.append(feat("ctx-" + nm, nm, simplify_poly(polys, 0.002, 4), False))
    write_level("mnl", {"feats": feats, "proj": "eq"})


def build_nyhd():
    """NYC historic districts (LPC). Built only when data/raw/nyc/historic_districts.geojson exists."""
    path = os.path.join(RAW, "nyc", "historic_districts.geojson")
    if not os.path.exists(path):
        print("  nyhd: skipped (run pipeline/fetch_extra.py to download LPC historic districts)")
        return
    fs = load("nyc/historic_districts.geojson")["features"]
    def prop(p, *names):
        for n in names:
            for k, v in p.items():
                if k.lower() == n and v not in (None, ""):
                    return v
        return None
    by = defaultdict(list)
    for f in fs:
        p = f["properties"]
        status = str(prop(p, "current_status", "status", "status_of") or "designated").lower()
        if "designat" not in status and "calendar" not in status:
            continue
        if "calendar" in status and "designat" not in status:
            continue
        name = prop(p, "area_name", "hist_dist", "name", "lpc_name")
        if name:
            by[name.strip()] += parts(f["geometry"])
    feats = []
    for name in sorted(by):
        polys = by[name]
        nm = name.title() if name.isupper() else name
        feats.append(feat("HD-" + nm, nm, simplify_poly(polys, 0.00008, 5), True,
                          [nm.replace(" Historic District", "")], None, extra={"c": [round(v, 5) for v in centroid(polys)]}))
    for f in load("nyc/nta2020.geojson")["features"]:
        feats.append(feat("ctx-" + f["properties"]["nta2020"], f["properties"]["ntaname"],
                          simplify_poly(parts(f["geometry"]), 0.00025, 5), False))
    REPORT["nyhd_count"] = len(by)
    write_level("nyhd", {"feats": feats, "proj": "eq"})


def main():
    print("Building levels")
    build_world()
    build_usa()
    build_ny()
    build_nyc()
    by = build_php()
    build_phi()
    build_mnl(by)
    build_nyhd()
    os.makedirs(os.path.join(ROOT, "reports"), exist_ok=True)
    with open(os.path.join(ROOT, "reports", "build.json"), "w") as f:
        json.dump(REPORT, f, indent=1)
    print(json.dumps({k: v for k, v in REPORT.items() if k.endswith("notes")}, indent=1))


if __name__ == "__main__":
    main()
