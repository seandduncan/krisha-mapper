#!/usr/bin/env python3
"""Build web/maps/nysub.js: the NYC Subway levels (stations to name + the line map to draw).

Sources (all in data/raw/subway/, see PROVENANCE.md there):
  MTA_Subway_Stations_20260526.csv              MTA "MTA Subway Stations" (NY Open Data): one row per GTFS stop
  MTA_Subway_Stations_and_Complexes_20260503.csv MTA "Subway Stations and Complexes" (NY Open Data)
  MTA_Colors_20250929.csv                       MTA "MTA Colors" (data.ny.gov 3uhz-sej2): official trunk colours
  gtfs/                                         MTA NYCT GTFS static (subway), service 2025-12-08 .. 2026-05-16
  ../nyc/nta2020.geojson                        NYC Planning NTAs (land, parks) - same file as the NYC level
  ../plotly/geojson-counties-fips.json          NJ / Nassau / Westchester context

One playable target = one MTA station COMPLEX (424 subway + 21 Staten Island Railway). A complex is drawn as
its constituent stations joined by a transfer bar, like the MTA map, and is tapped/named once.

Line drawing = the station graph: every pair of consecutive stops of every daytime weekday stopping pattern,
with the geometry cut out of the GTFS shape. Express services are also attributed to the local
segments they run alongside (same MTA "Line"), so a corridor carries one stroke per colour, like the MTA map.
"""
import csv, gzip, json, math, os, re, sys
from collections import Counter, defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import geomini as B  # noqa: E402  (geometry helpers)
import wiki_titles as WT  # noqa: E402

RAW = os.path.join(B.RAW, "subway")
OUT = os.path.join(B.ROOT, "web", "maps", "nysub.js")
REPORT = os.path.join(B.ROOT, "reports", "subway_build.json")

BORO = {"M": "Manhattan", "Bx": "Bronx", "Bk": "Brooklyn", "Q": "Queens", "SI": "Staten Island"}
# GTFS route_id -> the bullet printed on the MTA map
DISP = {"GS": "S", "FS": "S", "H": "S", "FX": "F", "6X": "6", "7X": "7", "SI": "SIR"}
ORDER = ["1", "2", "3", "4", "5", "6", "7", "A", "C", "E", "B", "D", "F", "M", "G", "J", "Z", "L", "N", "Q", "R", "W", "S", "SIR"]
# colour groups in the order parallel strokes are laid out across a shared corridor
GROUPS = ["ACE", "BDFM", "G", "JZ", "L", "NQRW", "S", "123", "456", "7", "SIR"]
KX = math.cos(math.radians(40.72)) * 111320.0  # metres per degree of longitude here
KY = 111320.0


def rcsv(path, gz=False):
    f = gzip.open(path, "rt", encoding="utf-8-sig") if gz else open(path, encoding="utf-8-sig")
    return list(csv.DictReader(f))


def m(lon, lat):
    return (lon * KX, lat * KY)


def dist_pt_seg(p, a, b):
    ax, ay = a; bx, by = b; px, py = p
    dx, dy = bx - ax, by - ay
    L2 = dx * dx + dy * dy
    t = 0.0 if L2 == 0 else max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / L2))
    qx, qy = ax + t * dx, ay + t * dy
    return math.hypot(px - qx, py - qy), t


def project(line_m, p):
    """Nearest position on a polyline (metres). Returns (distance, param) with param = seg index + t."""
    best = (1e18, 0.0)
    for i in range(len(line_m) - 1):
        d, t = dist_pt_seg(p, line_m[i], line_m[i + 1])
        if d < best[0]:
            best = (d, i + t)
    return best


def at(line, u):
    i = min(int(u), len(line) - 2); t = u - i
    (ax, ay), (bx, by) = line[i], line[i + 1]
    return [ax + (bx - ax) * t, ay + (by - ay) * t]


def cut(line, u0, u1):
    """Sub-polyline of `line` (lon,lat) between params u0 < u1."""
    pts = [at(line, u0)]
    for k in range(int(math.floor(u0)) + 1, int(math.ceil(u1))):
        if u0 < k < u1:
            pts.append(list(line[k]))
    pts.append(at(line, u1))
    return pts


def colours():
    col = {}
    for r in rcsv(os.path.join(RAW, "MTA_Colors_20250929.csv")):
        if r["Operator"] == "New York City Subway":
            for s in r["Service"].split(","):
                col[s.strip()] = r["Hex color"].strip()
        if r["Operator"] == "Staten Island Railway":
            col["SIR"] = r["Hex color"].strip()
    gcol = {}
    for g in GROUPS:
        key = "S" if g == "S" else ("SIR" if g == "SIR" else g[0])
        gcol[g] = col[key]
        for ch in ([g] if g in ("S", "SIR") else list(g)):
            assert col[ch] == gcol[g], (g, ch)
    return gcol


def group_of(route):
    if route in ("S", "SIR"):
        return route
    for g in GROUPS:
        if g not in ("S", "SIR") and route in g:
            return g
    raise KeyError(route)


# ---------------------------------------------------------------- station names
ABBR = [("Avs", "Avenues"), ("Av", "Avenue"), ("Sts", "Streets"), ("St", "Street"), ("Sq", "Square"), ("Pkwy", "Parkway"),
        ("Pky", "Parkway"), ("Blvd", "Boulevard"), ("Hts", "Heights"), ("Pl", "Place"), ("Rd", "Road"), ("Ctr", "Center"),
        ("Jct", "Junction"), ("Tpke", "Turnpike"), ("Hwy", "Highway"), ("Ft", "Fort"), ("Mt", "Mount"), ("Wash", "Washington")]


def strip_routes(name):
    # "Times Sq-42 St/Port Authority Bus Terminal (1,2,3,7,A,C,E,N,Q,R,W,S)" -> without the bullet list
    return re.sub(r"\s*\((?:[0-9A-Z]{1,3},)*[0-9A-Z]{1,3}\)\s*$", "", name).strip()


RIDER_NAMES = {  # names riders actually say (subway critic round 2, P1-3)
    "Times Sq-42 St/Port Authority Bus Terminal": ["Port Authority"], "Grand Central-42 St": ["Grand Central Terminal"],
    "WTC Cortlandt": ["World Trade Center", "Cortlandt St"], "110 St-Malcolm X Plaza": ["Central Park North"],
    "Christopher St-Stonewall": ["Sheridan Sq"], "Jay St-MetroTech": ["MetroTech"],
    "Atlantic Av-Barclays Ctr": ["Barclays", "Atlantic Terminal"], "47-50 Sts-Rockefeller Ctr": ["Rock Center"],
    "Smith-9 Sts": ["Smith St"], "Lexington Av/59 St": ["Lex 59"],
    "34 St-Penn Station": ["Penn Station", "Penn"],  # both Penn Station complexes (1 2 3 and A C E)
    "Chambers St/WTC/Park Place/Cortlandt St": ["World Trade Center", "Cortlandt"], "WTC Cortlandt": ["World Trade Center", "Cortlandt"],
    "Fulton St": ["Fulton Center"],
    # names riders use (correctness audit, round 5)
    "Inwood-207 St": ["Inwood", "207 St"], "Wakefield-241 St": ["Wakefield"], "Canarsie-Rockaway Pkwy": ["Canarsie"],
    "Flushing-Main St": ["Flushing"], "Mets-Willets Point": ["Mets", "Citi Field"], "Astoria-Ditmars Blvd": ["Ditmars"],
    "Howard Beach-JFK Airport": ["JFK", "JFK Airport"], "Sutphin Blvd-Archer Av-JFK Airport": ["JFK Airport", "Sutphin Blvd"],
    "Jackson Hts-Roosevelt Av/74 St-Broadway": ["Jackson Heights", "Roosevelt Av"], "Atlantic Av-Barclays Ctr": ["Barclays", "Atlantic Terminal", "Atlantic Av"],
    "Franklin Av-Medgar Evers College/Botanic Garden": ["Franklin Av"], "Crown Hts-Utica Av": ["Utica Av"], "116 St-Columbia University": ["116 St", "Columbia"],
    "Cathedral Pkwy (110 St)": ["110 St"], "Forest Hills-71 Av": ["Continental Av"], "8 St-NYU": ["NYU"],
    "President St-Medgar Evers College": ["Medgar Evers College"], "81 St-Museum of Natural History": ["Natural History Museum", "Museum of Natural History"],
    "W 8 St-NY Aquarium": ["New York Aquarium", "Aquarium"], "Coney Island-Stillwell Av": ["Coney Island", "Stillwell Av"],
}


def name_parts(name):
    """Official name plus the sub-names a rider would use for it."""
    out = [name]
    base = re.sub(r"\s*\(([^)]*)\)", "", name).strip()
    paren = re.findall(r"\(([^)]*)\)", name)
    out += [base] + paren
    for piece in re.split(r"/", base):
        piece = piece.strip()
        out.append(piece)
        hy = [h.strip() for h in re.split(r"(?<!\d)-|-(?!\d)", piece)]  # never split "174-175"
        if len(hy) > 1:
            pl = re.match(r"^(.*\S)\s+(Avs|Sts)$", hy[-1])
            if pl:  # "Clinton-Washington Avs" -> "Clinton Av", "Washington Av"; numeric halves are skipped
                for h in hy[:-1] + [pl.group(1)]:
                    if not re.search(r"\d", h):
                        out.append(h + " " + pl.group(2)[:-1])
            else:
                for h in hy:
                    if len(h.split()) >= 2 or re.search(r"\d", h):
                        out.append(h)
    # "Myrtle-Wyckoff Avs" -> "Myrtle-Wyckoff", "Ozone Park-Lefferts Blvd" -> "Ozone Park-Lefferts"
    m = re.match(r"^(.*\S)\s+(Av|Avs|St|Sts|Blvd|Pkwy|Rd|Pl)$", base)
    if m and "-" in m.group(1) and not re.search(r"\d", m.group(1)):
        out.append(m.group(1))
    seen, res = set(), []
    for o in out:
        o = o.strip()
        if o and o.lower() not in seen:
            seen.add(o.lower()); res.append(o)
    return res


# ---------------------------------------------------------------- context land
def dissolve(polys):
    """Union of polygons that share exact vertices: drop every edge used twice, chain the rest into rings."""
    q = lambda p: (round(p[0], 7), round(p[1], 7))
    cnt = Counter()
    for p in polys:
        for r in p:
            for i in range(len(r) - 1):
                a, b = q(r[i]), q(r[i + 1])
                if a != b:
                    cnt[(a, b) if a < b else (b, a)] += 1
    edges = [e for e, c in cnt.items() if c % 2 == 1]
    adj = defaultdict(list)
    for a, b in edges:
        adj[a].append(b); adj[b].append(a)
    used = set(); rings = []
    for a, b in edges:
        if (a, b) in used:
            continue
        ring = [a, b]; used.add((a, b)); prev, cur = a, b
        while cur != a:
            nxt = None
            for c in adj[cur]:
                e = (cur, c) if cur < c else (c, cur)
                if e not in used:
                    nxt = c; used.add(e); break
            if nxt is None:
                break
            prev, cur = cur, nxt; ring.append(cur)
        if ring[0] == ring[-1] and len(ring) >= 4:
            rings.append([list(p) for p in ring])
    return rings, len(edges)


def context():
    nta = B.load("nyc/nta2020.geojson")["features"]
    by = defaultdict(list); extra = []
    kinds = {"5": "rural", "6": "park", "7": "cemetery", "8": "airport", "9": "park"}
    for f in nta:
        p = f["properties"]; polys = B.parts(f["geometry"])
        by[p["boroname"]].append(polys)
        k = kinds.get(str(p["ntatype"]))
        if k in ("park", "cemetery", "airport"):
            extra.append((p["nta2020"], p["ntaname"], k, polys, p["boroname"]))
    feats, rep = [], {}
    LAND = [243, 238, 224]
    for boro in ["Manhattan", "Bronx", "Brooklyn", "Queens", "Staten Island"]:
        polys = [q for ps in by[boro] for q in ps]
        rings, ne = dissolve(polys)
        simp = []
        for r in rings:
            s = B.simplify_ring(r, 0.00009, 5)
            if s and abs(B.ring_area(s)) > 2e-8:
                simp.append([s])
        rep[boro] = {"ntas": len(by[boro]), "boundary_edges": ne, "rings": len(rings), "rings_kept": len(simp)}
        feats.append(B.feat("ctx-" + boro, boro, simp, False, kind="boro",
                            extra={"col": LAND, "c": [round(v, 5) for v in B.centroid(simp)]}))
    COL = {"park": [196, 222, 170], "cemetery": [214, 222, 196], "airport": [222, 216, 204]}
    for fid, name, k, polys, boro in extra:
        s = B.simplify_poly(polys, 0.00009, 5)
        if s:
            feats.append(B.feat("ctx-" + fid, name, s, False, kind=k, extra={"col": COL[k], "boro": boro}))
    cty = {f["id"]: f for f in B.load("plotly/geojson-counties-fips.json")["features"]}
    first = len(feats)   # the neighbouring counties go FIRST (drawn under the city): their coarse outlines overlap
                         # the boroughs by up to ~500 m (Westchester covered Wakefield-241 St)
    for fips in ["34017", "34003", "34013", "34039", "34023", "34031", "36059", "36119"]:
        f = cty[fips]
        feats.append(B.feat("ctx-" + fips, f["properties"]["NAME"] + (" County, NJ" if fips.startswith("34") else " County"),
                            B.simplify_poly(B.parts(f["geometry"]), 0.0004, 4), False, kind="outside",
                            extra={"col": [222, 220, 212]}))
    feats = feats[first:] + feats[:first]
    return feats, rep


# ---------------------------------------------------------------- the build
def main():
    gcol = colours()
    S = rcsv(os.path.join(RAW, "MTA_Subway_Stations_20260526.csv"))
    CX = {r["Complex ID"]: r for r in rcsv(os.path.join(RAW, "MTA_Subway_Stations_and_Complexes_20260503.csv"))}
    st = {r["GTFS Stop ID"]: r for r in S}
    assert len(st) == len(S) == 496, len(S)
    pos = {k: (float(r["GTFS Longitude"]), float(r["GTFS Latitude"])) for k, r in st.items()}
    pm = {k: m(*v) for k, v in pos.items()}
    day = {k: set(r["Daytime Routes"].split()) for k, r in st.items()}
    rep = {"sources": {}, "warnings": []}

    # complexes: cross-check the two MTA tables against each other
    members = defaultdict(list)
    for k, r in st.items():
        members[r["Complex ID"]].append(k)
    for cid, c in CX.items():
        ids = sorted(x.strip() for x in c["GTFS Stop IDs"].split(";"))
        if ids != sorted(members[cid]):
            raise SystemExit(f"complex {cid}: tables disagree {ids} vs {sorted(members[cid])}")
    assert set(CX) == set(members), "complex id sets differ"

    wiki, wrep = WT.titles(RAW, st, members)
    cnt_t = Counter(wiki.values())
    dropped = sorted((c, t) for c, t in wiki.items() if cnt_t[t] > 1)
    for c, _ in dropped:
        del wiki[c]
    wrep["wiki_dropped_shared_title"] = dropped
    wrep["wiki_titled"] = len(wiki)
    rep.update(wrep)

    # ---- stopping patterns from the GTFS (weekday trips starting 07:00-19:00)
    G = os.path.join(RAW, "gtfs")
    trips = {r["trip_id"]: r for r in rcsv(os.path.join(G, "trips.txt"))}
    seqs = defaultdict(list)
    for r in rcsv(os.path.join(G, "stop_times.txt.gz"), gz=True):
        seqs[r["trip_id"]].append((int(r["stop_sequence"]), r["stop_id"][:3] if r["stop_id"][-1] in "NS" else r["stop_id"], r["departure_time"]))
    pats = Counter(); pshape = defaultdict(Counter)
    for tid, s in seqs.items():
        t = trips[tid]
        if t["service_id"] != "Weekday":
            continue
        s.sort(); h = int(s[0][2][:2])
        if not (7 <= h < 19):
            continue
        dm = re.search(r"\.+([NS])", t["shape_id"] or tid.split("_")[-1])
        dirn = dm.group(1) if dm else "N"
        stops = [x[1] for x in s]
        if dirn == "S":
            stops = stops[::-1]
        key = (t["route_id"], tuple(stops))
        pats[key] += 1
        if t["shape_id"]:
            pshape[key][(t["shape_id"], dirn)] += 1
    route_shapes = defaultdict(Counter)
    for (rid, _), c in pshape.items():
        route_shapes[rid].update(c)
    shp = defaultdict(list)
    for r in rcsv(os.path.join(G, "shapes.txt.gz"), gz=True):
        shp[r["shape_id"]].append((int(r["shape_pt_sequence"]), float(r["shape_pt_lon"]), float(r["shape_pt_lat"])))
    shapes = {}
    for k, v in shp.items():
        v.sort(); ll = [[x, y] for _, x, y in v]
        shapes[k] = (ll, [m(*p) for p in ll])
    kept = {k: n for k, n in pats.items() if n >= 2}
    rep["patterns"] = {"weekday_daytime_patterns": len(pats), "kept(>=2 trips)": len(kept),
                       "routes": sorted({k[0] for k in kept})}

    # ---- edges
    edges = {}  # (a,b) oriented railroad-north -> {"r": set, "direct": bool, "pts": [...]}
    fallback, skipped_night = [], []

    def geom(rid, key, a, b):
        cands = [s for s, _ in pshape[key].most_common()] + [s for (s, _), _ in route_shapes[rid].most_common()]
        tried = set()
        for sid in cands:
            if sid in tried or sid not in shapes:
                continue
            tried.add(sid)
            ll, mm = shapes[sid]
            da, ua = project(mm, pm[a]); db, ub = project(mm, pm[b])
            if da > 120 or db > 120 or abs(ua - ub) < 1e-9:
                continue
            pts = cut(ll, ua, ub) if ua < ub else cut(ll, ub, ua)[::-1]
            pts[0] = list(pos[a]); pts[-1] = list(pos[b])
            return pts
        return None

    def add(a, b, r, pts, direct):
        if (b, a) in edges and (a, b) not in edges:
            a, b, pts = b, a, pts[::-1]
        e = edges.setdefault((a, b), {"r": set(), "direct": False, "pts": None})
        e["r"].add(r)
        if pts and (e["pts"] is None or (direct and not e["direct"])):
            e["pts"] = pts
        e["direct"] = e["direct"] or direct

    line_of = {k: r["Line"] for k, r in st.items()}
    for key, n in sorted(kept.items()):
        rid, stops = key; r = DISP.get(rid, rid)
        for a, b in zip(stops, stops[1:]):
            if r not in day[a] or r not in day[b]:
                skipped_night.append((rid, a, b)); continue
            pts = geom(rid, key, a, b)
            if pts is None:
                fallback.append((rid, a, b)); pts = [list(pos[a]), list(pos[b])]
            # express running past local stations of the same MTA line: split at them
            lines = {line_of[a], line_of[b]}
            mm = [m(*p) for p in pts]
            mids = []
            for x in st:
                if x in (a, b) or line_of[x] not in lines or x in stops:
                    continue
                d, u = project(mm, pm[x])
                if d < 150 and 0.02 < u < len(pts) - 1.02:  # same MTA line; GTFS express shapes cut corners
                    mids.append((u, x))
            mids.sort()
            chain = [(0.0, a)] + mids + [(len(pts) - 1.0, b)]
            for (u0, x0), (u1, x1) in zip(chain, chain[1:]):
                sub = cut(pts, u0, u1); sub[0] = list(pos[x0]); sub[-1] = list(pos[x1])
                add(x0, x1, r, sub, direct=not mids)
    # fold leftover express edges onto the parallel local chain of the same MTA line (the MTA map draws one
    # stroke per colour per corridor); guarded by length so bridge-vs-tunnel or different-street routings stay apart
    def plen(pts):
        return sum(math.hypot((pts[i + 1][0] - pts[i][0]) * KX, (pts[i + 1][1] - pts[i][1]) * KY) for i in range(len(pts) - 1))
    folded = []
    for (a, b) in list(edges):
        e = edges.get((a, b))
        if e is None:
            continue
        ok_lines = {line_of[a], line_of[b]}
        adj = defaultdict(list)
        for (x, y), f in edges.items():
            if (x, y) != (a, b):
                L_ = plen(f["pts"]); adj[x].append((y, (x, y), L_)); adj[y].append((x, (x, y), L_))
        best = None; stack = [(a, [a], [], 0.0)]
        while stack:
            node, path, used, L_ = stack.pop()
            if len(path) > 9:
                continue
            for y, key, l in adj[node]:
                if y in path or (y != b and line_of[y] not in ok_lines):
                    continue
                if y == b:
                    if best is None or L_ + l < best[0]:
                        best = (L_ + l, used + [key])
                else:
                    stack.append((y, path + [y], used + [key], L_ + l))
        direct = plen(e["pts"])
        if best and len(best[1]) > 1 and best[0] <= direct * 1.35 + 150:
            for key in best[1]:
                edges[key]["r"] |= e["r"]
            folded.append((a, b, sorted(e["r"]), len(best[1])))
            del edges[(a, b)]
    rep["express_edges_folded_onto_local"] = folded
    rep["edges"] = len(edges)
    rep["edge_geometry_fallback_straight"] = fallback
    rep["pattern_pairs_skipped_not_daytime_route"] = skipped_night

    # every station must carry every one of its daytime routes on some edge
    inc = defaultdict(set)
    for (a, b), e in edges.items():
        inc[a] |= e["r"]; inc[b] |= e["r"]
    missing = {k: sorted(day[k] - inc[k]) for k in st if day[k] - inc[k]}
    rep["stations_missing_a_daytime_route_on_map"] = missing

    # ---- output tables
    feats_ctx, rep["context"] = context()
    sidx = {}; stops_out = []
    stations = []
    rorder = {r: i for i, r in enumerate(ORDER)}
    by_cx = sorted(members.items(), key=lambda kv: (BORO[CX[kv[0]]["Borough"]], CX[kv[0]]["Stop Name"], kv[0]))
    for cid, ids in by_cx:
        c = CX[cid]
        routes = sorted(set().union(*(day[i] for i in ids)), key=lambda r: rorder[r])
        name = c["Stop Name"].strip()
        disp = strip_routes(c["Display Name"])
        alts = []
        for nm in [name, disp] + [x.strip() for x in c["Constituent Station Names"].split(";")]:
            for a in name_parts(nm):
                if a != name and a not in alts:
                    alts.append(a)
        lon, lat = float(c["Longitude"]), float(c["Latitude"])
        h = 0.00004
        ring = [[round(lon - h, 6), round(lat - h, 6)], [round(lon + h, 6), round(lat - h, 6)], [round(lon + h, 6), round(lat + h, 6)],
                [round(lon - h, 6), round(lat + h, 6)], [round(lon - h, 6), round(lat - h, 6)]]
        fid = "cx" + cid
        si = []
        for i in sorted(ids):
            sidx[i] = len(stops_out); si.append(len(stops_out))
            stops_out.append([round(pos[i][0], 6), round(pos[i][1], 6), len(stations), i])
        alts += [a for a in RIDER_NAMES.get(name, []) if a not in alts and (a != "Fulton Center" or "A" in routes)]  # not the G's Fulton St
        f = B.feat(fid, name, [[ring]], True, alts=alts, kind="station", wiki=wiki.get(cid),
                   extra={"c": [round(lon, 6), round(lat, 6)], "pt": True, "small": True, "lines": routes,
                          "boro": BORO[c["Borough"]], "s": si, "sir": c["Borough"] == "SI" and routes == ["SIR"],
                          "ada": c["ADA"], "struct": c["Structure Type"]})
        f["_cons"] = {x.strip() for x in c["Constituent Station Names"].split(";")} | {disp}
        stations.append(f)
    segs = []
    for (a, b), e in edges.items():
        gs = sorted({group_of(r) for r in e["r"]}, key=GROUPS.index)
        pts = B.dp([list(p) for p in e["pts"]], 0.00002) if len(e["pts"]) > 2 else e["pts"]
        flat = [v for p in pts for v in (round(p[0], 5), round(p[1], 5))]
        segs.append({"a": sidx[a], "b": sidx[b], "g": gs, "r": sorted(e["r"], key=lambda r: rorder[r]), "x": flat})
    # train paths: the most frequent daytime pattern per bullet, as a list of signed segment indices
    sk = {(segs[i]["a"], segs[i]["b"]): i for i in range(len(segs))}
    trains = {}
    best = {}
    for (rid, stops), n in kept.items():
        r = DISP.get(rid, rid)
        if r not in best or (n, len(stops)) > best[r][0]:
            best[r] = ((n, len(stops)), stops)
    for r, (_, stops) in best.items():
        path = []
        # walk the edge graph along the pattern (express pairs were split into local segments)
        for a, b in zip(stops, stops[1:]):
            seg_chain = route_between(sk, segs, sidx[a], sidx[b], r)
            if seg_chain is None:
                path = None; break
            path += seg_chain
        if path:
            trains[r] = path
    rep["train_paths"] = {r: len(p) for r, p in trains.items()}

    # an alternate name that also names another station is ambiguous: drop it (official names stay)
    ak = lambda a: re.sub(r"[^a-z0-9]", "", re.sub(r"\bstreets?\b", "st", a.lower()))
    owners = defaultdict(set)
    names = {f["id"]: f["name"] for f in stations}
    for f in stations:
        for a in [f["name"]] + f.get("alts", []):
            owners[ak(a)].add(f["id"])
    dropped = []
    for f in stations:
        # kept: unique names, the station's own name, names riders use for several stops at one hub (World Trade
        # Center), and names shared only by same-named stations (both "34 St-Penn Station" complexes)
        same = lambda a: len({names[i] for i in owners[ak(a)]}) == 1
        # ... and a platform's own MTA name inside a transfer complex ("14 St" at 14 St/8 Av), shared or not
        keep = [a for a in f.get("alts", []) if len(owners[ak(a)]) == 1 or ak(a) == ak(f["name"]) or a in RIDER_NAMES.get(f["name"], []) or same(a)
                or any(ak(a) == ak(p) for c_ in f["_cons"] for p in name_parts(c_))]
        dropped += [(f["name"], a) for a in f.get("alts", []) if a not in keep]
        f["alts"] = keep
    rep["ambiguous_alts_dropped"] = dropped
    for f in stations:
        f.pop("_cons", None)
    for f in stations:
        f["req"] = not f["sir"]
        if f["sir"] and f["name"] == "St George":
            f["inb"] = True  # St George (ferry terminal) widens the view just enough that the SIR can be panned to
    base = {"stops": stops_out, "segs": segs, "gcol": gcol, "groups": GROUPS, "order": ORDER, "trains": trains,
            "src": "MTA Subway Stations (2026-05-26), MTA Subway Stations and Complexes (2026-05-03), "
                   "MTA GTFS static subway (service from 2025-12-08), MTA Colors (2025-09-29)"}
    data = {"proj": "eq", "feats": feats_ctx + stations, "subway": base, "first": len(feats_ctx)}
    js = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    with open(OUT, "w", encoding="utf-8") as f:
        f.write("/* generated by pipeline/subway/build_subway.py - do not edit */\n")
        f.write("window.KM_DATA=window.KM_DATA||{};KM_DATA.nysub=%s;\n" % js)
    cnt = Counter(f["boro"] for f in stations if not f["sir"])
    rep["targets"] = {"subway_complexes": sum(cnt.values()), "by_borough": cnt, "sir": sum(1 for f in stations if f["sir"]),
                      "subway_stations(Station ID)": len({st[k]["Station ID"] for k in st if st[k]["Division"] != "SIR"}),
                      "gtfs_stops": len(st), "complexes_with_2plus": sum(1 for f in stations if len(f["s"]) > 1)}
    rep["bytes"] = os.path.getsize(OUT)
    os.makedirs(os.path.dirname(REPORT), exist_ok=True)
    json.dump(rep, open(REPORT, "w"), indent=1, default=list)
    print(json.dumps({k: rep[k] for k in ("targets", "edges", "bytes", "patterns", "train_paths")}, default=list))
    print("straight-line fallbacks:", len(fallback), fallback[:10])
    print("stations missing a daytime route on the map:", missing)


def route_between(sk, segs, a, b, r):
    """Chain of signed segment indices from stop a to stop b using segments that carry route r (BFS, short)."""
    adj = defaultdict(list)
    for (x, y), i in sk.items():
        if r in segs[i]["r"]:
            adj[x].append((y, i)); adj[y].append((x, -i - 1))
    prev = {a: None}; q = [a]
    while q:
        nq = []
        for x in q:
            if x == b:
                out = []
                while prev[x] is not None:
                    px, si = prev[x]; out.append(si); x = px
                return out[::-1]
            for y, si in adj[x]:
                if y not in prev:
                    prev[y] = (x, si); nq.append(y)
        q = nq
        if len(prev) > 4000:
            break
    return None


if __name__ == "__main__":
    main()
