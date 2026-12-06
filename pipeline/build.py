#!/usr/bin/env python3
"""Build the game's map files (web/maps/<level>.js) from the raw sources in data/raw/.

Every required region comes from the canonical lists in canonical.py; a region that cannot be
matched to a shape fails the build. Context shapes (neighbours) are drawn faded and are never
required.

Geometry rules (see data_fixes.md):
  * One planar partition per level: neighbours share exactly the same border vertices.
    - Sources that already share borders (Natural Earth countries / states, Census counties,
      the PSGC national file) are used as vectors.
    - Sources published as separately simplified files (PSGC provinces per region, cities per
      district, NYC NTAs vs Census counties, Census vs Natural Earth Canada) are conflated on a fine
      raster first (partition.py) and traced back to polygons.
  * Every multi-part region is dissolved to clean outlines (no internal seams).
  * Topology-preserving simplification: each shared arc is simplified once (geom.Topology).
  * Feature order: context first, then required, then small required regions.
  * `c` is the pole of inaccessibility of the largest part; `small` marks required regions under
    25 game pixels at the level's default view (engine contract).
"""
import glob, json, math, os, re, sys, time
from collections import defaultdict

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import canonical as C
import geom as G
from partition import Grid

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "data", "raw")
OUT = os.path.join(ROOT, "web", "maps")
REPORT = {}
PSGC = "faeldon/psgc2026q3_hires"

# ---------------------------------------------------------------- engine contract: default views
GLOBE_W, GLOBE_H = 130, 220
FLAT_W, FLAT_H = 195, 330
SMALL_PX = 25
VIEWS = {"world": {"proj": "globe", "zoom": 1.15}, "usa": {"proj": "globe", "zoom": 2.7, "center": [-98, 39]},
         "usc": {"proj": "globe", "zoom": 2.7, "center": [-98, 39]}}


def globe_R(zoom):
    return 0.44 * min(GLOBE_W, GLOBE_H) * zoom


def flat_view(regions):
    bb = [min(G.bbox(r)[0] for r in regions), min(G.bbox(r)[1] for r in regions),
          max(G.bbox(r)[2] for r in regions), max(G.bbox(r)[3] for r in regions)]
    k = math.cos(math.radians((bb[1] + bb[3]) / 2))
    w, h = (bb[2] - bb[0]) * k, bb[3] - bb[1]
    s = min(FLAT_W / (w * 1.08), FLAT_H / (h * 1.08))  # 4% padding on each side
    return {"bbox": bb, "k": k, "scale": s}


def px_area(region, view, R=None):
    if R is not None:  # globe: area on the sphere (steradians) x R^2 (orthographic, facing the region)
        return G.region_area(region, geo=True) * (math.pi / 180) ** 2 * R * R
    return G.region_area(region, geo=False) * view["k"] * view["scale"] ** 2


def load(rel):
    with open(os.path.join(RAW, rel), encoding="utf-8") as f:
        return json.load(f)


def load_topo(rel):
    return G.topo_features(load(rel))


def norm(s):
    s = s.lower().replace("st.", "saint")
    return re.sub(r"[^a-z]", "", s)


# ---------------------------------------------------------------- level writer
class Level:
    def __init__(self, key, nd):
        self.key, self.nd = key, nd
        self.items = []

    def add(self, fid, name, region, req, tol, alts=(), wiki=None, kind=None, extra=None, min_area=0.0, raw=False, nd=None):
        if not region:
            raise SystemExit(f"{self.key}: {name} ({fid}) has no geometry")
        self.items.append(dict(fid=fid, name=name, region=region, req=req, tol=tol, alts=list(alts or []), wiki=wiki,
                               kind=kind, extra=extra or {}, min_area=min_area, raw=raw, nd=nd))

    def write(self, water=None, globe_zoom=None, extra_data=None, snap=0.0):
        t0 = time.time()
        if snap:
            # features only a few snap distances across are left alone (snapping could fold them)
            vec = [it for it in self.items if not it["raw"] and
                   max(G.bbox(it["region"])[2] - G.bbox(it["region"])[0], G.bbox(it["region"])[3] - G.bbox(it["region"])[1]) > 20 * snap]
            res = G.snap_regions([(it["fid"], it["region"], G.region_area(it["region"])) for it in vec], snap)
            for it in vec:
                it["region"] = res[it["fid"]]
        topo = G.Topology(self.nd)
        for it in self.items:
            if not it["raw"]:
                topo.add(it["fid"], it["region"], it["tol"], it["nd"])
        topo.build()
        topo.simplify()
        for it in self.items:
            it["p"] = it["region"] if it["raw"] else topo.result(it["fid"], it["min_area"])
            if not it["raw"] and G.internal_edges(it["p"]):
                # zero-width spikes or a hole touching its outer ring along an edge after simplification:
                # cancel the doubled edges (the neighbour's copy of the arc is cancelled the same way)
                cleaned = G.clean_region(it["p"])
                a0, a1 = G.region_area(it["p"]), G.region_area(cleaned)
                if abs(a1 - a0) <= 0.01 * a0:
                    it["p"] = cleaned
                else:
                    print(f"    cleanup of {it['name']} would change its area {a0:.5f} -> {a1:.5f}; kept as is")
        R = globe_R(globe_zoom) if globe_zoom else None
        view = None if R else flat_view([it["p"] for it in self.items if it["req"]])
        feats = []
        nd = self.nd
        flat_px = None
        if not R:
            import verify_geom
            flat_px, _ = verify_geom.flat_pixel_counts([{"p": it["p"], "req": it["req"]} for it in self.items])
        for idx, it in enumerate(self.items):
            p = it["p"] if not it["raw"] else [[[[round(x, nd), round(y, nd)] for x, y in r] for r in poly] for poly in it["p"]]
            d = {"id": it["fid"], "name": it["name"], "req": it["req"], "p": p}
            if it["alts"]:
                d["alts"] = sorted(set(a for a in it["alts"] if a and a != it["name"]), key=it["alts"].index)
            if it["wiki"]:
                d["wiki"] = it["wiki"]
            if it["kind"]:
                d["kind"] = it["kind"]
            d.update(it["extra"])
            if "c" not in d:
                d["c"] = [round(v, nd + 1) for v in G.interior_point(p)]
            if it["req"]:
                px = px_area(p, view, R)
                if flat_px is not None:
                    px = min(px, float(flat_px[idx]))  # also the pixels it actually gets when drawn
                d["small"] = bool(d.get("small")) or px < SMALL_PX
                it["px"] = px
            feats.append(d)
        order = lambda d: (-1 if d.get("far") else 0 if not d["req"] else (2 if d.get("small") else 1))
        feats.sort(key=order)  # stable: context, required, small required
        if not R:
            # flat levels: also count the pixels each region really gets when the level is drawn in
            # this order at the default fit; marking a region small moves it to the end, so repeat
            import verify_geom
            for _ in range(5):
                cnt, _s = verify_geom.flat_pixel_counts(feats)
                changed = False
                for d, n in zip(feats, cnt):
                    if d["req"] and not d.get("small") and n < SMALL_PX:
                        d["small"] = changed = True
                if not changed:
                    break
                feats.sort(key=order)
        data = {"feats": feats, "proj": "globe" if R else "eq"}
        if water is not None:
            data["water"] = water
        if extra_data:
            data.update(extra_data)
        s = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
        os.makedirs(OUT, exist_ok=True)
        with open(os.path.join(OUT, self.key + ".js"), "w", encoding="utf-8") as f:
            f.write("window.KM_DATA=window.KM_DATA||{};KM_DATA[%s]=%s;\n" % (json.dumps(self.key), s))
        req = [x for x in feats if x["req"]]
        REPORT[self.key] = {"required": len(req), "context": len(feats) - len(req), "small": sum(1 for x in req if x.get("small")),
                            "water": len(data.get("water", [])), "bytes": len(s),
                            "view": {"globe_R": R} if R else {k: view[k] for k in ("bbox", "scale")},
                            "min_px": sorted(((round(it["px"], 1), it["name"]) for it in self.items if it["req"]))[:5]}
        print(f"  {self.key}: {len(req)} required ({REPORT[self.key]['small']} small), {len(feats) - len(req)} context, "
              f"{len(s) / 1024:.0f} KB, {time.time() - t0:.0f}s")


def lakes(bb, min_area, res="10m", tol=0.005):
    lk = load(f"naturalearth/ne_{res}_lakes.geojson")["features"]
    out = []
    for f in lk:
        ps = G.parts(f["geometry"])
        b = G.bbox(ps)
        if b[2] < bb[0] or b[0] > bb[2] or b[3] < bb[1] or b[1] > bb[3]:
            continue
        if sum(abs(G.ring_area(p[0])) for p in ps) < min_area:
            continue
        sp = []
        for p in ps:
            rs = []
            for k, r in enumerate(p):
                s = G.dp([[round(x, 4), round(y, 4)] for x, y in r], tol)
                if len(s) >= 4:
                    rs.append(s)
                elif k == 0:
                    break
            if rs:
                sp.append(rs)
        if sp:
            out.append({"name": f["properties"].get("name"), "p": sp})
    return out


# ---------------------------------------------------------------- World
def ne_iso(p):
    v = p.get("ISO_A2_EH")
    if v and v != "-99":
        return v
    if p.get("ADM0_A3") == "KOS":
        return "XK"
    return None


def continent(p):
    c = p.get("CONTINENT")
    if c in C.CONTINENTS:
        return c
    # 'Seven seas (open ocean)' island states: use the UN region
    r, sub = p.get("REGION_UN"), p.get("SUBREGION") or ""
    if r == "Americas":
        return "South America" if sub == "South America" else "North America"
    return r if r in C.CONTINENTS else None


def build_world():
    ne = load("naturalearth/ne_10m_admin_0_countries.geojson")["features"]
    dis = {f["properties"]["BRK_NAME"]: G.parts(f["geometry"]) for f in load("naturalearth/ne_10m_admin_0_disputed_areas.geojson")["features"]}
    req_iso = {c[0] for c in C.COUNTRIES}
    req_parts = defaultdict(list)
    cont = {}
    ctx = {}  # ctx id -> [name, region]
    notes = []
    for f in ne:
        p = f["properties"]
        a3, iso = p["ADM0_A3"], ne_iso(p)
        reg = G.parts(f["geometry"])
        if a3 == "GBR":   # drawn as its four countries (map units below)
            notes.append("United Kingdom drawn as England, Scotland, Wales and Northern Ireland (Natural Earth map units; policy)")
            continue
        if a3 in C.WORLD_MERGE:
            req_parts[C.WORLD_MERGE[a3]].append(reg)
            cont.setdefault(C.WORLD_MERGE[a3], continent(p))
            notes.append(f"{p['ADMIN']} drawn as part of {C.WORLD_MERGE[a3]} (policy)")
        elif iso in req_iso and p["TYPE"] not in ("Dependency", "Lease", "Indeterminate"):
            req_parts[iso].append(reg)
            cont[iso] = continent(p)
        else:
            cid = "ctx-" + (iso if iso and iso not in req_iso else a3)
            ctx[cid] = [p["ADMIN"], reg]
    # the United Kingdom's four countries: Natural Earth 10m admin-0 map units (same vertices as the GBR shape)
    for f in load("naturalearth/ne_10m_admin_0_map_units_gb.geojson")["features"]:
        uid = C.UK_SPLIT[f["properties"]["GU_A3"]]
        req_parts[uid].append(G.parts(f["geometry"]))
        cont[uid] = continent(f["properties"])
    if sorted(k for k in req_parts if k in C.UK_SPLIT.values()) != sorted(C.UK_SPLIT.values()):
        raise SystemExit("World: the UK map units file does not have the four countries")
    regions = {}
    for iso, regs in req_parts.items():
        regions[iso] = G.dissolve(regs) if len(regs) > 1 else regs[0]
    # transfers of disputed areas (policy)
    for brk, frm, to in C.WORLD_TRANSFER:
        poly = dis[brk]
        src = C.WORLD_MERGE.get(frm) or next((ne_iso(f["properties"]) for f in ne if f["properties"]["ADM0_A3"] == frm), None)
        if src in regions:
            before = G.region_area(regions[src])
            regions[src] = G.subtract(regions[src], poly)
        else:
            cid = "ctx-" + src
            before = G.region_area(ctx[cid][1])
            ctx[cid][1] = G.subtract(ctx[cid][1], poly)
            after = G.region_area(ctx[cid][1])
        after = G.region_area(regions[src] if src in regions else ctx["ctx-" + src][1])
        moved = G.region_area(poly)
        if abs((before - after) - moved) > 0.01 * moved + 1e-6:
            raise SystemExit(f"World: transfer of {brk} did not cut cleanly ({before - after:.4f} vs {moved:.4f})")
        regions[to] = G.dissolve([regions[to], poly])
        notes.append(f"{brk}: moved from {frm} to {to} (policy)")
    # Morocco / Western Sahara at 27 deg 40 min N
    ma = regions["MA"]
    north = G.clip_halfplane(ma, C.MOROCCO_SOUTH_LIMIT, keep_above=True)
    south = G.clip_halfplane(ma, C.MOROCCO_SOUTH_LIMIT, keep_above=False)
    regions["MA"] = north
    ctx["ctx-EH"][1] = G.dissolve([ctx["ctx-EH"][1], south])
    notes.append(f"Morocco clipped at {C.MOROCCO_SOUTH_LIMIT} N; the part south of it ({G.region_area(south):.2f} sq deg) joins Western Sahara")
    if len(G.dissolve([north, south])) != len(ma):
        notes.append("WARNING: Morocco clip changed the part count")

    L = Level("world", 3)
    for cid, (name, reg) in ctx.items():
        a = G.region_area(reg)
        L.add(cid, name, reg, False, 0.1 if a > 1 else 0.015, min_area=0.03 if a > 1 else 0, nd=2 if a > 1 else 3)
    for iso, name, wiki, alts in C.COUNTRIES:
        reg = regions.get(iso)
        if not reg:
            raise SystemExit(f"World: no shape for {iso} {name}")
        a = G.region_area(reg)
        tol = 0.08 if a > 20 else 0.04 if a > 1 else 0.008
        grp = C.CONTINENT_OVERRIDE.get(iso) or cont.get(iso)
        if grp not in C.CONTINENTS:
            raise SystemExit(f"World: no continent for {iso} ({grp})")
        L.add(iso, name, reg, True, tol, alts, wiki or name, min_area=0.01 if a > 20 else 0.004 if a > 1 else 2e-5,
              extra={"grp": grp}, nd=2 if a > 1 else 3)
    REPORT["world_notes"] = notes
    L.write(water=lakes([-180, -90, 180, 90], 1.5, "50m"), globe_zoom=VIEWS["world"]["zoom"], snap=0.002)


# ---------------------------------------------------------------- USA and state capitals
def admin1(country):
    a = load("naturalearth/ne_10m_admin_1_states_provinces.geojson")["features"]
    return [f for f in a if f["properties"].get("adm0_a3") == country]


# ---------------------------------------------------------------- far context
def _clip_ring(ring, x0, y0, x1, y1):
    """Sutherland-Hodgman clip of one ring to an axis-aligned box."""
    def clip(pts, inside, cut):
        out = []
        for i in range(len(pts)):
            a, b = pts[i - 1], pts[i]
            if inside(b):
                if not inside(a):
                    out.append(cut(a, b))
                out.append(b)
            elif inside(a):
                out.append(cut(a, b))
        return out
    pts = [tuple(p) for p in ring[:-1]] if ring and tuple(ring[0]) == tuple(ring[-1]) else [tuple(p) for p in ring]
    lerp = lambda a, b, t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
    pts = clip(pts, lambda p: p[0] >= x0, lambda a, b: lerp(a, b, (x0 - a[0]) / (b[0] - a[0])))
    pts = clip(pts, lambda p: p[0] <= x1, lambda a, b: lerp(a, b, (x1 - a[0]) / (b[0] - a[0]))) if pts else pts
    pts = clip(pts, lambda p: p[1] >= y0, lambda a, b: lerp(a, b, (y0 - a[1]) / (b[1] - a[1]))) if pts else pts
    pts = clip(pts, lambda p: p[1] <= y1, lambda a, b: lerp(a, b, (y1 - a[1]) / (b[1] - a[1]))) if pts else pts
    return [list(p) for p in pts] + ([list(pts[0])] if pts else [])


def far_context(L, items, outer, inner=None, tol=0.01):
    """Real neighbouring land beyond the detailed window, so a phone screen never sees where the map stops.

    items: (id, name, region). Each is clipped to `outer`; if `inner` (the detailed window) is given, only
    the parts outside it are kept (the detailed partition covers the inside, water included). They are
    marked far: drawn first, underneath, with no border line where they meet the detailed land."""
    boxes = [outer] if inner is None else [
        [outer[0], inner[3], outer[2], outer[3]], [outer[0], outer[1], outer[2], inner[1]],
        [outer[0], inner[1], inner[0], inner[3]], [inner[2], inner[1], outer[2], inner[3]]]
    n = 0
    for fid, name, region in items:
        b = G.bbox(region)
        polys = []
        for bx in boxes:
            if b[2] < bx[0] or b[0] > bx[2] or b[3] < bx[1] or b[1] > bx[3]:
                continue
            for poly in region:
                pb = G.bbox([poly])
                if pb[2] < bx[0] or pb[0] > bx[2] or pb[3] < bx[1] or pb[1] > bx[3]:
                    continue
                outer_r = G.dp(_clip_ring(poly[0], *bx), tol)
                if len(outer_r) < 4 or abs(G.ring_area(outer_r)) < tol * tol:
                    continue
                holes = [G.dp(_clip_ring(h, *bx), tol) for h in poly[1:]]
                polys.append([outer_r] + [h for h in holes if len(h) >= 4])
        if polys:
            L.add("far-" + fid, name, polys, False, tol, raw=True, extra={"far": True})
            n += 1
    return n


def admin1_items(countries, keep=None):
    out = []
    for c in countries:
        for f in admin1(c):
            pr = f["properties"]
            code = pr.get("iso_3166_2") or pr.get("adm1_code") or pr.get("name")
            if keep and code not in keep and pr.get("postal") not in keep:
                continue
            name = pr.get("name") or code
            out.append((code, ADMIN1_NAMES.get(name, name), G.parts(f["geometry"])))
    return out


# Natural Earth spellings that differ from the official names used by the games (PSGC: "Occidental Mindoro")
ADMIN1_NAMES = {"Mindoro Occidental": "Occidental Mindoro", "Mindoro Oriental": "Oriental Mindoro"}



def neighbour_countries():
    """The Philippines' neighbours (Taiwan, Borneo, Sulawesi ...) from Natural Earth, for the PH maps."""
    out = []
    for f in load("naturalearth/ne_10m_admin_0_countries.geojson")["features"]:
        p = f["properties"]
        if p["ADM0_A3"] in ("MYS", "IDN", "BRN", "TWN", "CHN", "VNM", "PLW", "JPN"):
            out.append((p["ADM0_A3"], p["NAME"], G.parts(f["geometry"])))
    return out


def us_states():
    st = {f["properties"]["postal"]: f for f in admin1("USA")}
    for code, name in C.US_STATES:
        if code not in st:
            raise SystemExit(f"USA: no shape for {code}")
    return st


def build_usa():
    st = us_states()
    L = Level("usa", 3)
    for code, name in C.US_STATES:
        L.add("US-" + code, name, G.parts(st[code]["geometry"]), True, 0.012, C.US_ALTS.get(code, []), C.US_WIKI.get(code, name),
              extra={"grp": C.US_CENSUS_REGION[code]})
    L.add("US-DC", "District of Columbia", G.parts(st["DC"]["geometry"]), False, 0.005)
    # Neighbouring countries come from the World level at runtime (the US game is played on the globe).
    L.write(water=lakes([-125, 24, -66, 50], 0.3, "50m"), globe_zoom=VIEWS["usa"]["zoom"], snap=0.002)


def capital_points():
    """{state postal: (name in Natural Earth, lon, lat)} for featurecla 'Admin-1 capital'."""
    names = {n: c for c, n in C.US_STATES}
    out = {}
    for f in load("naturalearth/ne_10m_populated_places_simple.geojson")["features"]:
        p = f["properties"]
        if p.get("adm0name") == "United States of America" and "Admin-1 capital" in (p.get("featurecla") or ""):
            code = names.get(p.get("adm1name"))
            if code:
                out[code] = (p["name"], *f["geometry"]["coordinates"])
    return out


def build_usc():
    st = us_states()
    caps = capital_points()
    L = Level("usc", 3)
    for code, name in C.US_STATES:
        L.add("ctx-US-" + code, name, G.parts(st[code]["geometry"]), False, 0.012)
    L.add("ctx-US-DC", "District of Columbia", G.parts(st["DC"]["geometry"]), False, 0.005)
    sname = dict(C.US_STATES)
    notes = []
    for code, cap, wiki, alts in C.US_CAPITALS:
        if code not in caps:
            raise SystemExit(f"USC: Natural Earth has no Admin-1 capital for {code}")
        nen, x, y = caps[code]
        if norm(nen) != norm(cap) and norm(nen) not in [norm(a) for a in alts]:
            raise SystemExit(f"USC: capital name mismatch for {code}: Natural Earth {nen!r} vs canonical {cap!r}")
        if not G.contains(G.parts(st[code]["geometry"]), x, y):
            raise SystemExit(f"USC: {cap} ({x},{y}) is not inside {sname[code]}")
        h = 0.025
        sq = [[[x - h, y - h], [x + h, y - h], [x + h, y + h], [x - h, y + h], [x - h, y - h]]]
        L.add("CAP-" + code, cap, [sq], True, 0, alts, wiki, raw=True,
              extra={"c": [round(x, 4), round(y, 4)], "small": True, "pt": True, "st": sname[code],
                     "grp": C.US_CENSUS_REGION[code]})
        notes.append(f"{cap}: Natural Earth '{nen}' at {x:.4f},{y:.4f}")
    REPORT["usc_notes"] = notes
    L.write(water=lakes([-125, 24, -66, 50], 0.3, "50m"), globe_zoom=VIEWS["usc"]["zoom"], snap=0.002)


# ---------------------------------------------------------------- New York counties (Census 500k)
def census():
    return {f["id"]: f for f in load("census/cb_2023_counties_500k_nyregion.geojson")["features"]}


def census_water(g, min_km2=0.05):
    """Mask of TIGER/Line AREAWATER (rivers, bays) on grid g; Census counties legally include it."""
    polys = [p for f in load("census/tl_2020_areawater_nycregion.geojson")["features"] if f["properties"]["km2"] >= min_km2
             for p in G.parts(f["geometry"])]
    return g.mask(polys)


def nta_land(g):
    return g.mask([p for f in load("nyc/nta2020.geojson")["features"] for p in G.parts(f["geometry"])])


def build_ny():
    cty = census()
    ny = [(n, fips) for n, fips, _ in C.NY_COUNTIES]
    for n, fips in ny:
        f = cty.get(fips)
        if not f:
            raise SystemExit(f"NY: no Census shape for {fips} {n}")
        if f["properties"]["NAME"] != n:
            raise SystemExit(f"NY: name mismatch {fips}: {f['properties']['NAME']} != {n}")
    bb0 = G.bbox([p for _, fips in ny for p in G.parts(cty[fips]["geometry"])])
    # context reaches well past the state so a tall phone screen never shows where the surrounding land stops
    bb = [bb0[0] - 0.7, bb0[1] - 2.6, bb0[2] + 0.7, bb0[3] + 2.6]
    g = Grid(bb, 0.001, np.int16)
    labels, groups, meta = {}, {}, {}
    nxt = 1
    # Canada (Natural Earth) first, then neighbouring US states (Census counties), then NY counties
    for f in admin1("CAN"):
        if f["properties"].get("postal") in ("ON", "QC"):
            labels[nxt] = ("ctx-CA-" + f["properties"]["postal"], f["properties"]["name"]); groups[nxt] = 1
            g.paint(nxt, G.parts(f["geometry"])); nxt += 1
    for f in admin1("USA"):  # farther neighbours from Natural Earth (Census below overrides where they overlap)
        pc = f["properties"].get("postal")
        if pc in ("OH", "MD", "DE", "WV", "VA", "NH", "RI", "ME"):
            labels[nxt] = ("ctx-US-" + pc, f["properties"]["name"]); groups[nxt] = 1
            g.paint(nxt, G.parts(f["geometry"])); nxt += 1
    states = {"42": "Pennsylvania", "34": "New Jersey", "09": "Connecticut", "25": "Massachusetts", "50": "Vermont"}
    abbr = {"42": "PA", "34": "NJ", "09": "CT", "25": "MA", "50": "VT"}
    for sf, sn in states.items():
        labels[nxt] = ("ctx-US-" + abbr[sf], sn); groups[nxt] = 2
        for f in cty.values():
            if f["properties"]["STATEFP"] == sf:
                g.paint(nxt, G.parts(f["geometry"]))
        nxt += 1
    for n, fips in ny:
        labels[nxt] = (fips, n); groups[nxt] = 2; meta[nxt] = n
        g.paint(nxt, G.parts(cty[fips]["geometry"])); nxt += 1
    seam = g.fill_seams(groups, 4)
    # water: Census counties include rivers and bays (East River, Hudson, Upper Bay ...). The five NYC
    # counties keep only NYC Planning's shoreline-clipped land; other US counties lose TIGER area water.
    nyc_labels = [k for k, (fid, _) in labels.items() if fid in ("36005", "36047", "36061", "36081", "36085")]
    land = nta_land(g)
    g.L[np.isin(g.L, nyc_labels) & ~land] = 0
    us = np.isin(g.L, [k for k, v in groups.items() if v == 2])
    g.L[us & census_water(g, 0.5) & ~land] = 0
    specks = g.drop_specks(4)
    regs = g.trace()
    L = Level("ny", 4)
    far_bb = [bb0[0] - 4.5, bb0[1] - 6.5, bb0[2] + 4.5, bb0[3] + 6.5]
    far_context(L, admin1_items(["USA", "CAN"]), far_bb, bb, 0.01)
    for lab, (fid, name) in labels.items():
        if lab not in regs and str(fid).startswith("ctx-US-") and groups[lab] == 1:
            continue  # a far neighbour that lies outside the window
        if lab not in regs:
            raise SystemExit(f"NY: {name} vanished in the partition")
        if lab in meta:
            L.add(fid, name, regs[lab], True, 0.0015, C.NY_COUNTY_ALIASES.get(name, []),
                  C.NY_COUNTY_WIKI.get(name, f"{name} County, New York"), extra={"grp": C.NY_REDC[name]})
        else:
            L.add(fid, name, regs[lab], False, 0.003, min_area=1e-5)
    REPORT["ny_notes"] = [f"raster partition 0.001 deg; {seam} seam pixels between Census and Natural Earth filled; {specks} speck pixels merged"]
    L.write(water=lakes(far_bb, 0.01))


# ---------------------------------------------------------------- NYC neighbourhoods
def hts(name):
    out = []
    if "Heights" in name:
        for piece in re.split(r"-", name):
            if "Heights" in piece:
                out.append(re.sub(r"\s*\(.*?\)", "", piece).replace("Heights", "Hts").strip())
    return out


def build_nyc():
    nta = load("nyc/nta2020.geojson")["features"]
    wiki = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "nyc_wiki_titles.json"), encoding="utf-8"))["titles"]
    cty = census()
    bb0 = G.bbox([p for f in nta for p in G.parts(f["geometry"])])
    bb = [bb0[0] - 0.14, bb0[1] - 0.16, bb0[2] + 0.14, bb0[3] + 0.16]  # room for a tall phone screen
    g = Grid(bb, 0.0001, np.int16)
    labels, groups = {}, {}
    nxt = 1
    # Connecticut: only Western Connecticut reaches the window (Greater Bridgeport, 09120, lies wholly east and north of it)
    ctx_fips = ["34017", "34003", "34013", "34039", "34023", "34031", "34025", "34027", "36059", "36119", "36087", "09190"]
    for fips in ctx_fips:
        f = cty[fips]
        nm = "Connecticut" if fips.startswith("09") else f["properties"]["NAMELSAD"] + (", NJ" if fips.startswith("34") else "")
        labels[nxt] = ("ctx-" + fips, nm, None); groups[nxt] = 1
        g.paint(nxt, G.parts(f["geometry"])); nxt += 1
    g.L[(g.L > 0) & census_water(g)] = 0  # rivers and bays inside the Census context counties
    for f in nta:
        labels[nxt] = (f["properties"]["nta2020"], f["properties"]["ntaname"], f); groups[nxt] = 2
        g.paint(nxt, G.parts(f["geometry"])); nxt += 1
    seam = g.fill_seams(groups, 6)
    specks = g.drop_specks(10)
    regs = g.trace()
    kinds = {"5": "rural", "6": "park", "7": "cemetery", "8": "airport", "9": "park"}
    L = Level("nyc", 5)
    far_context(L, admin1_items(["USA"], {"US-NY", "US-NJ", "US-CT", "US-PA", "NY", "NJ", "CT", "PA"}), [bb0[0] - 0.7, bb0[1] - 0.9, bb0[2] + 0.7, bb0[3] + 0.9], bb, 0.002)
    missing_wiki = []
    for lab, (fid, name, f) in labels.items():
        if lab not in regs:
            raise SystemExit(f"NYC: {name} vanished in the partition")
        if f is None:
            L.add(fid, name, regs[lab], False, 0.0005, min_area=1e-7)
            continue
        p = f["properties"]
        req = str(p["ntatype"]) == "0"
        w = wiki.get(fid, {}).get("t") if req else None
        if req and not w:
            missing_wiki.append(fid)
        alts = (C.NTA_ALIASES.get(fid, []) + hts(name)) if req else []
        L.add(fid, name, regs[lab], req, 0.00025, alts, w, None if req else kinds.get(str(p["ntatype"]), "other"),
              extra={"boro": p["boroname"], "grp": p["boroname"]} if req else {"boro": p["boroname"]}, min_area=1e-7)
    if missing_wiki:
        raise SystemExit(f"NYC: no curated Wikipedia title for {missing_wiki}")
    REPORT["nyc_notes"] = [f"raster partition 0.0001 deg; {seam} seam pixels between NTAs and Census counties filled; {specks} speck pixels merged"]
    L.write()


# ---------------------------------------------------------------- Philippines
def psgc_regions():
    """Country file (one consistent file): {adm1_psgc: (name, region)}."""
    out = {}
    for f in load_topo(f"{PSGC}/country/country.topo.0.1.json"):
        out[f["properties"]["adm1_psgc"]] = (f["properties"]["adm1_en"], G.parts(f["geometry"]))
    return out


def psgc_provinces():
    """{adm1_psgc: [(adm2_en, adm2_psgc, region)]} from the per-region files."""
    out = defaultdict(list)
    for fn in sorted(glob.glob(os.path.join(RAW, PSGC, "regions", "*.json"))):
        for f in G.topo_features(json.load(open(fn, encoding="utf-8"))):
            p = f["properties"]
            out[p["adm1_psgc"]].append((p["adm2_en"], p["adm2_psgc"], G.parts(f["geometry"])))
    return out


NCR = 1300000000


def build_php():
    regs = psgc_regions()
    provs = psgc_provinces()
    g = Grid([116.85, 4.5, 126.7, 21.25], 0.0015, np.int16)
    M = np.zeros_like(g.L)
    rid = {}
    for k, (code, (name, reg)) in enumerate(sorted(regs.items()), start=1):
        rid[code] = k
        M[g.mask(reg)] = k
    labels = {}
    nxt = 1
    known = set(C.PH_PROVINCES)
    found = set()
    for code, plist in sorted(provs.items()):
        if code == NCR:
            continue
        inside = M == rid[code]
        cand = []
        for name, psgc, reg in plist:
            labels[nxt] = (name, psgc, code)
            g.paint(nxt, reg, where=inside)
            cand.append(nxt); nxt += 1
            found.add(name)
        g.fill_nearest(inside, cand)
    ncr_lab = nxt
    labels[ncr_lab] = ("Metro Manila", NCR, NCR)
    g.L[M == rid[NCR]] = ncr_lab
    missing = known - found
    if missing:
        raise SystemExit(f"PH: no shape for provinces {sorted(missing)}")
    specks = g.drop_specks(3)
    out = g.trace()
    L = Level("php", 4)
    far_context(L, neighbour_countries(), [110.5, 1.0, 131.5, 26.5], None, 0.02)
    for lab, (name, psgc, rcode) in labels.items():
        if lab not in out:
            raise SystemExit(f"PH: {name} vanished in the partition")
        grp = {"grp": C.PH_REGION_GROUP[rcode], "reg": regs[rcode][0]}
        if name == "Metro Manila":
            L.add("PH-NCR", name, out[lab], True, 0.003, C.PH_PROVINCE_ALIASES["Metro Manila"], "Metro Manila", extra=grp)
        elif name in known:
            L.add("PH-" + str(psgc), name, out[lab], True, 0.004, C.PH_PROVINCE_ALIASES.get(name, []),
                  C.PH_PROVINCE_WIKI.get(name, name), min_area=2e-6, extra=grp)
        else:
            nm = re.sub(r"\s*\(Not a Province\)", "", name)
            L.add("ctx-" + nm, nm, out[lab], False, 0.004, min_area=2e-6)
    REPORT["php_notes"] = [f"region outlines from the PSGC national file; provinces from the per-region files conflated on a 0.0015 deg raster; {specks} speck pixels merged"]
    L.write()


def build_phi():
    regs = psgc_regions()
    parts = [p for _, (_, reg) in sorted(regs.items()) for p in reg]
    groups = G.connected_groups(parts)
    named = {}
    for name, (x, y), _ in C.PH_ISLANDS:
        hit = [k for k, gr in enumerate(groups) if any(G.poly_contains(parts[i], x, y) for i in gr)]
        if len(hit) != 1:
            raise SystemExit(f"Islands: reference point of {name} ({x},{y}) is not on exactly one landmass ({len(hit)})")
        if hit[0] in named.values():
            other = [k for k, v in named.items() if v == hit[0]][0]
            raise SystemExit(f"Islands: {name} and {other} are one landmass in the source")
        named[name] = hit[0]
    L = Level("phi", 4)
    far_context(L, neighbour_countries(), [110.5, 1.0, 131.5, 26.5], None, 0.02)
    rest = []
    taken = set(named.values())
    for k, gr in enumerate(groups):
        if k not in taken:
            rest += [parts[i] for i in gr]
    L.add("ctx-small", "Smaller island", rest, False, 0.004, min_area=4e-5)
    wiki = {n: w for n, _, w in C.PH_ISLANDS}
    alts = {n: a for _, n, _, _, a in C.PH_ISLANDS_RANKED}
    for name, _, _ in C.PH_ISLANDS:
        gr = groups[named[name]]
        reg = G.dissolve([[parts[i]] for i in gr]) if len(gr) > 1 else [parts[gr[0]]]
        L.add("ISL-" + name, name, reg, True, 0.004, alts[name], wiki[name], min_area=4e-5,
              extra={"grp": C.PH_ISLAND_GROUP[name]})
    REPORT["phi_notes"] = [f"{len(parts)} land parts in the PSGC national file form {len(groups)} islands (parts joined only where they share a border edge)"]
    L.write()


def build_mnl():
    regs = psgc_regions()
    provs = psgc_provinces()
    ncr_bb = G.bbox(regs[NCR][1])
    bb = [ncr_bb[0] - 0.4, ncr_bb[1] - 0.3, ncr_bb[2] + 0.4, ncr_bb[3] + 0.3]  # wide enough that a phone never sees the cut
    g = Grid(bb, 0.0001, np.int16)
    M = np.zeros_like(g.L)
    rid = {}
    for k, (code, (name, reg)) in enumerate(sorted(regs.items()), start=1):
        b = G.bbox(reg)
        if b[2] < bb[0] or b[0] > bb[2] or b[3] < bb[1] or b[1] > bb[3]:
            continue
        rid[code] = k
        M[g.mask(reg)] = k
    labels = {}
    nxt = 1
    # NCR cities (per-district files)
    cities = {}
    for fn in sorted(glob.glob(os.path.join(RAW, PSGC, "provdists", "municities-provdist-13*.json"))):
        for f in G.topo_features(json.load(open(fn, encoding="utf-8"))):
            cities[f["properties"]["adm3_en"]] = (f["properties"]["adm3_psgc"], G.parts(f["geometry"]), f["properties"]["adm2_psgc"])
    ncr = M == rid[NCR]
    lab_of = {}
    for game, src, wiki in C.METRO_MANILA:
        if src not in cities:
            raise SystemExit(f"Metro Manila: no shape for {src}")
        dist, members = C.MNL_DISTRICT[cities[src][2]]
        if game not in members:
            raise SystemExit(f"Metro Manila: {game} is in PSGC district {cities[src][2]}, expected one of {members}")
        labels[nxt] = ("MM-" + str(cities[src][0]), game, wiki, src, dist)
        lab_of[game] = nxt
        g.paint(nxt, cities[src][1], where=ncr)
        nxt += 1
    g.fill_nearest(ncr, list(lab_of.values()))
    # Makati / Taguig: PSA 3Q 2023 moved the ten EMBO barangays to Taguig. The city files still draw the
    # old Makati (it includes BGC and EMBO); the 3Q 2026 barangay files have the current split, so the
    # pixels of old Makati + Taguig are re-assigned from the barangays.
    mk, tg = lab_of["Makati"], lab_of["Taguig"]
    U = (g.L == mk) | (g.L == tg)
    g.L[U] = 0
    bgy = {}
    for code, lab in ((1380300000, mk), (1381500000, tg)):
        fs = G.topo_features(load(f"{PSGC}/municities/bgysubmuns-municity-{code}.topo.0.1.json"))
        bgy[code] = [f["properties"]["adm4_en"] for f in fs]
        for f in fs:
            g.paint(lab, G.parts(f["geometry"]), where=U, only_empty=True)
    g.fill_nearest(U, [mk, tg])
    embo = {"Cembo", "Comembo", "East Rembo", "Pembo", "Pitogo", "Post Proper Northside", "Post Proper Southside",
            "Rizal", "South Cembo", "West Rembo"}
    if embo & set(bgy[1380300000]) or not embo <= set(bgy[1381500000]):
        raise SystemExit("Metro Manila: barangay files do not reflect the 3Q 2023 EMBO transfer")
    # context provinces around NCR (Regions III and IV-A)
    for code, plist in sorted(provs.items()):
        if code == NCR or code not in rid:
            continue
        inside = M == rid[code]
        if not inside.any():
            continue
        cand = []
        for name, psgc, reg in plist:
            b = G.bbox(reg)
            if b[2] < bb[0] or b[0] > bb[2] or b[3] < bb[1] or b[1] > bb[3]:
                continue
            labels[nxt] = ("ctx-" + name, name, None, None, None)
            g.paint(nxt, reg, where=inside)
            cand.append(nxt); nxt += 1
        g.fill_nearest(inside, cand)
    specks = g.drop_specks(20)
    out = g.trace()
    L = Level("mnl", 5)
    far_context(L, admin1_items(["PHL"]), [ncr_bb[0] - 1.3, ncr_bb[1] - 1.3, ncr_bb[2] + 1.3, ncr_bb[3] + 1.3], bb, 0.003)
    for lab, (fid, name, wiki, src, dist) in labels.items():
        if lab not in out:
            if wiki:
                raise SystemExit(f"Metro Manila: {name} vanished")
            continue
        if wiki:
            alts = ([src] if src != name else []) + C.METRO_MANILA_ALTS.get(name, [])
            L.add(fid, name, out[lab], True, 0.0003, alts, wiki, min_area=1e-7, extra={"grp": dist})
        else:
            L.add(fid, name, out[lab], False, 0.001, min_area=1e-6)
    REPORT["mnl_notes"] = [f"NCR outline from the PSGC national file, cities from the district files and Makati/Taguig from the 3Q 2026 barangay files, conflated on a 0.0001 deg raster; {specks} speck pixels merged",
                           "context provinces are cut at the edge of a window 0.3-0.4 deg around NCR"]
    L.write()


def build_bag():
    """Baguio: the 129 barangays of the City of Baguio (PSGC 1430300000) and the towns around it,
    from the unsimplified PSGC 3Q 2026 shapes (pipeline/import_baguio.py)."""
    FULL = "faeldon/psgc2026q3_full"
    bgy = load(f"{FULL}/baguio_barangays.geojson")["features"]
    towns = load(f"{FULL}/baguio_area_municities.geojson")["features"]
    if len(bgy) != C.BAGUIO_EXPECTED:
        raise SystemExit(f"Baguio: {len(bgy)} barangays in the boundary file, expected {C.BAGUIO_EXPECTED}")
    src_names = [f["properties"]["adm4_en"] for f in bgy]
    if len(set(src_names)) != len(src_names) or set(C.BAGUIO) - set(src_names):
        raise SystemExit(f"Baguio: name table does not match the boundary file: {sorted(set(C.BAGUIO) - set(src_names))}")
    if any(int(f["properties"]["adm3_psgc"]) != C.BAGUIO_CODE or f["properties"]["geom_src"] != "source" for f in bgy):
        raise SystemExit("Baguio: a barangay of another city, or one without a surveyed shape, is in the boundary file")
    shapes = {f["properties"]["adm4_en"]: (int(f["properties"]["adm4_psgc"]), G.parts(f["geometry"])) for f in bgy}
    cb = G.bbox([p for _, reg in shapes.values() for p in reg])
    bb = [cb[0] - 0.08, cb[1] - 0.07, cb[2] + 0.08, cb[3] + 0.07]   # the towns around the city, wider than any screen at the default view
    # Both files are cut from one national partition, so borders are already shared vertex for vertex:
    # the shapes are used as vectors (no raster in between). A coarse raster only checks that claim.
    g = Grid(bb, 0.00004, np.int16)   # 4.4 m
    city_file, ctx = None, []
    for f in towns:
        pr = f["properties"]
        reg = G.parts(f["geometry"])
        if int(pr["adm3_psgc"]) == C.BAGUIO_CODE:
            city_file = reg; continue
        b = G.bbox(reg)
        if b[2] < bb[0] or b[0] > bb[2] or b[3] < bb[1] or b[1] > bb[3]:
            continue
        cut = []
        for poly in reg:
            o = _clip_ring(poly[0], *bb)
            if len(o) >= 4 and abs(G.ring_area(o)) > 1e-9:
                cut.append([o] + [h for h in (_clip_ring(h, *bb) for h in poly[1:]) if len(h) >= 4])
        if cut:
            ctx.append(("ctx-" + pr["adm3_psgc"], re.sub(r"^City of ", "", pr["adm3_en"]), cut))
    if city_file is None:
        raise SystemExit("Baguio: the city is missing from the municipalities file")
    city_m = g.mask(city_file)
    union = np.zeros_like(city_m)
    for name in sorted(shapes):
        union |= g.mask(shapes[name][1])
    around = np.zeros_like(city_m)
    for _, _, cut in ctx:
        around |= g.mask(cut)
    px = 111320 * g.res * 110570 * g.res * math.cos(math.radians((cb[1] + cb[3]) / 2))
    seam = int((city_m ^ union).sum())
    gaps = int((~(union | around)).sum())
    if seam * px > 5000:   # the two files describe the same city limit: allow half a hectare of raster rounding
        raise SystemExit(f"Baguio: barangays and city outline differ by {seam * px / 1e4:.2f} ha")
    if gaps:
        raise SystemExit(f"Baguio: {gaps} pixels of the window are in no town and no barangay")
    L = Level("bag", 6)   # 0.1 m: the smallest barangays are about 100 m across
    far_context(L, admin1_items(["PHL"]), [cb[0] - 0.45, cb[1] - 0.4, cb[2] + 0.45, cb[3] + 0.4], bb, 0.002)
    # which side of town (reading aid, see canonical.py)
    c0 = G.interior_point(shapes["Session Road Area"][1])
    kx = math.cos(math.radians(c0[1])) * 111.32

    def side(reg):
        c = G.interior_point(reg)
        dx, dy = (c[0] - c0[0]) * kx, (c[1] - c0[1]) * 110.57
        if math.hypot(dx, dy) <= C.BAGUIO_CENTRE_KM:
            return "Centre"
        a = math.degrees(math.atan2(dx, dy)) % 360
        return "North" if a >= 315 or a < 45 else "East" if a < 135 else "South" if a < 225 else "West"
    names = {}
    for fid, name, cut in ctx:
        L.add(fid, name, cut, False, 0.0002, min_area=1e-7)
    for src in sorted(shapes):
        code, reg = shapes[src]
        game, alts, wiki = C.BAGUIO.get(src, (src, [], None))
        alts = ([src] if src != game else []) + list(alts)
        names[game] = alts
        L.add("BG-" + str(code), game, reg, True, 0.000003, alts, wiki, min_area=4e-9, extra={"grp": side(reg), **({"lm": 1} if wiki else {})})   # lm: the link is to a landmark in the barangay, not the barangay itself
    # every accepted name belongs to exactly one barangay (compared the way the game compares them)
    key = lambda x: re.sub(r"[^a-z0-9]", "", x.lower().replace("ñ", "n"))
    seen = {}
    for game, alts in names.items():
        for n in [game] + alts:
            if seen.setdefault(key(n), game) != game:
                raise SystemExit(f"Baguio: '{n}' is accepted for both {seen[key(n)]} and {game}")
    REPORT["bag_notes"] = [f"{len(shapes)} barangays and the {len(ctx)} towns around them straight from the unsimplified PSGC 3Q 2026 shapes (shared borders, no conflation)",
                           f"raster check at {g.res} deg: city outline vs union of barangays differ by {seam * px:.0f} m2; no pixel of the window is outside every shape (overlaps and slivers are tested by verify.py)",
                           "towns are cut at the edge of a window 0.07-0.08 deg around the city; beyond it, Natural Earth provinces"]
    L.write()


def read_shapefile(base):
    """Minimal ESRI shapefile reader (polygons, type 5) + its .dbf attribute table. No external libraries."""
    import struct
    b = open(base + ".dbf", "rb").read()
    n, hl, rl = struct.unpack("<xxxxIHH", b[:12])
    fields, i = [], 32
    while b[i] != 0x0D:
        fields.append((b[i:i + 11].split(b"\0")[0].decode(), b[i + 16])); i += 32
    recs, o = [], hl
    for _ in range(n):
        r, p, d = b[o:o + rl], 1, {}
        o += rl
        for name, ln in fields:
            d[name] = r[p:p + ln].decode("utf-8", "replace").strip(); p += ln
        recs.append(d)
    s = open(base + ".shp", "rb").read()
    o, geoms = 100, []
    while o < len(s):
        _, clen = struct.unpack(">ii", s[o:o + 8]); c = s[o + 8:o + 8 + clen * 2]; o += 8 + clen * 2
        st = struct.unpack("<i", c[:4])[0]
        if st == 0:
            geoms.append([]); continue
        if st != 5:
            raise SystemExit(f"shapefile: unsupported shape type {st}")
        npart, npt = struct.unpack("<ii", c[36:44])
        parts = list(struct.unpack(f"<{npart}i", c[44:44 + 4 * npart])) + [npt]
        pts = struct.unpack(f"<{2 * npt}d", c[44 + 4 * npart:44 + 4 * npart + 16 * npt])
        rings = [[[pts[2 * k], pts[2 * k + 1]] for k in range(parts[q], parts[q + 1])] for q in range(npart)]
        # shapefile: outer rings clockwise, holes counter-clockwise
        outers = [[r] for r in rings if G.ring_area(r) < 0]
        for r in rings:
            if G.ring_area(r) >= 0:
                host = next((po for po in outers if G.in_ring(r[0][0], r[0][1], po[0])), None)
                (host.append(r) if host else outers.append([r[::-1]]))
        geoms.append([[po[0][::-1]] + po[1:] for po in outers])  # outer counter-clockwise like the rest of the pipeline
    if len(geoms) != len(recs):
        raise SystemExit("shapefile: geometry and attribute counts differ")
    return list(zip(recs, geoms))


HD_BORO = {"MN": "Manhattan", "BK": "Brooklyn", "QN": "Queens", "BX": "Bronx", "SI": "Staten Island"}


def hd_base(name):
    """'Greenwich Village Historic District Extension II' -> 'Greenwich Village' (a district and its extensions are one place)."""
    n = re.sub(r"\s+Historic District.*$", "", name.strip())
    n = re.sub(r"\s+Extension(\s+[IVX\d]+)?$", "", n)
    n = re.sub(r"\s*-\s*", "-", n)                      # "West End - Collegiate" = "West End-Collegiate"
    n = re.sub(r"^Expanded\s+", "", n)                    # "Expanded Carnegie Hill" extends Carnegie Hill
    n = re.sub(r"\s+(II|III|IV)$", "", n)                 # "Crown Heights North II" extends Crown Heights North
    # LPC: the Upper West Side/Central Park West district (LP-01647) incorporates LP-0713 and LP-0964
    if n in ("Central Park West-76th Street", "Central Park West-West 73rd-74th Street"):
        n = "Upper West Side/Central Park West"
    return n.strip()


def build_nyhd():
    """NYC historic districts designated by the Landmarks Preservation Commission (NYC Open Data skyk-mpzq,
    as mirrored in data/raw/lpc). Each district and its extensions is one place to name; they sit on the
    five boroughs (dissolved from the verified NYC neighbourhood map) with the same surrounding land."""
    src = os.path.join(RAW, "lpc", "Historic_Districts")
    if not os.path.exists(src + ".shp"):
        print("  nyhd: skipped (no data/raw/lpc/Historic_Districts.shp)")
        return
    rows = read_shapefile(src)
    groups = {}
    for rec, geom in rows:
        if rec.get("current_") != "Yes" or rec.get("status_of_") != "DESIGNATED" or not geom:
            continue
        b = hd_base(rec["area_name"])
        g = groups.setdefault(b, {"polys": [], "boro": set(), "names": [], "lp": []})
        g["polys"] += geom; g["boro"].add(HD_BORO[rec["borough"]]); g["names"].append(rec["area_name"]); g["lp"].append(rec["lp_number"])
    nyc_src = open(os.path.join(OUT, "nyc.js"), encoding="utf-8").read()
    nyc = json.loads(nyc_src[nyc_src.index("]=") + 2:].rstrip().rstrip(";"))
    L = Level("nyhd", 5)
    for f in nyc["feats"]:  # surrounding land (NJ, Westchester, Long Island ...) exactly as on the NYC map
        if not f["req"] and not f.get("boro") and not f.get("kind"):
            L.add(f["id"], f["name"], f["p"], False, 0.0005, raw=True, extra={k: v for k, v in f.items() if k in ("far",)})
    # the city underneath, neighbourhood by neighbourhood (outlines and parks only: their names are answers
    # in NYC Neighborhoods, so they are never labelled here), so a player can tell where a district is
    for f in nyc["feats"]:
        if f.get("boro") and (f["req"] or f.get("kind")):
            ex = {k: v for k, v in f.items() if k in ("col",)}
            L.add("ctx-nta-" + f["id"], f["name"], f["p"], False, 0.0003, kind=f.get("kind") or "nta", extra=ex, raw=True)
    for name, g in sorted(groups.items()):
        # a part lying inside another part of the same place (an incorporated older district) adds nothing:
        # drop it rather than dissolve overlapping shapes
        polys = [p for i, p in enumerate(g["polys"]) if not any(j != i and G.contains([q], *G.interior_point([p])) and G.ring_area(q[0]) > G.ring_area(p[0]) for j, q in enumerate(g["polys"]))]
        region = G.dissolve([[p] for p in polys]) if len(polys) > 1 else [polys[0]]
        alts = [name + " Historic District"]
        L.add("hd-" + re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-"), name, region, True, 0.00003, alts,
              extra={"grp": sorted(g["boro"])[0], "lp": g["lp"]}, nd=6)
    REPORT["nyhd"] = {"districts_in_source": len(rows), "places_to_name": len(groups),
                      "merged_extensions": {k: v["names"] for k, v in groups.items() if len(v["names"]) > 1}}
    L.write()
    print(f"  nyhd: {len(groups)} places to name from {len(rows)} LPC districts")


LEVELS = {"world": build_world, "usa": build_usa, "usc": build_usc, "ny": build_ny, "nyc": build_nyc,
          "php": build_php, "phi": build_phi, "mnl": build_mnl, "bag": build_bag}


def main():
    want = sys.argv[1:] or list(LEVELS)
    print("Building levels:", ", ".join(want))
    rp = os.path.join(ROOT, "reports", "build.json")
    if os.path.exists(rp) and len(want) < len(LEVELS):
        REPORT.update(json.load(open(rp)))
    for k in want:
        LEVELS[k]()
    build_nyhd()
    import colorize  # neighbours never share a colour (colour index `ci` per region)
    colorize.run(want + ['nyhd'])
    import answers  # names no game may label as a neighbour (they are answers somewhere)
    answers.run()
    os.makedirs(os.path.join(ROOT, "reports"), exist_ok=True)
    with open(rp, "w") as f:
        json.dump(REPORT, f, indent=1, ensure_ascii=False)


if __name__ == "__main__":
    main()
