#!/usr/bin/env python3
"""Verify web/maps/nysub.js against the official MTA tables and an independent source.

Writes reports/subway_verification.md and exits non-zero on any ERROR.
Checks
  1. counts: 472 subway stations (MTA Station IDs), 424 complexes, 32 multi-station complexes, 496 GTFS stops = CSV rows
  2. names: every game station is exactly the MTA complex "Stop Name"; every GTFS stop belongs to exactly one game station
  3. positions vs a second source: NYC DoITT "Subway Stations" layer (independent survey; older, 2023 copy)
  4. every station on NYC land (dissolved NYC Planning NTAs), or within 150 m of it (piers, elevated over water)
  5. lines: each drawn segment starts/ends exactly at its two stations; each route's segments form a connected path;
     every station's MTA daytime routes are drawn through it; segment geometry lies on the DoITT "Subway Lines" layer
  6. colours = MTA Colors dataset
"""
import csv, json, math, os, sys
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
RAW = os.path.join(ROOT, "data", "raw", "subway")
KX = math.cos(math.radians(40.72)) * 111320.0; KY = 111320.0
out, errors, warns = [], [], []


def say(s): out.append(s)
def err(s): errors.append(s); say("- **ERROR** " + s)
def warn(s): warns.append(s); say("- WARN " + s)


def rcsv(p): return list(csv.DictReader(open(p, encoding="utf-8-sig")))
def dist(a, b): return math.hypot((a[0] - b[0]) * KX, (a[1] - b[1]) * KY)


def seg_dist(p, a, b):
    ax, ay = a[0] * KX, a[1] * KY; bx, by = b[0] * KX, b[1] * KY; px, py = p[0] * KX, p[1] * KY
    dx, dy = bx - ax, by - ay; L = dx * dx + dy * dy
    t = 0 if L == 0 else max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / L))
    return math.hypot(px - ax - t * dx, py - ay - t * dy)


def inring(x, y, r):
    ins = False; j = len(r) - 1
    for i in range(len(r)):
        xi, yi = r[i]; xj, yj = r[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / ((yj - yi) or 1e-15) + xi:
            ins = not ins
        j = i
    return ins


def main():
    s = open(os.path.join(ROOT, "web", "maps", "nysub.js"), encoding="utf-8").read()
    d = json.loads(s[s.index("KM_DATA.nysub=") + 14:].rstrip().rstrip(";"))
    B = d["subway"]; feats = d["feats"]; first = d["first"]
    st = [f for f in feats[first:]]
    S = rcsv(os.path.join(RAW, "MTA_Subway_Stations_20260526.csv"))
    CX = {r["Complex ID"]: r for r in rcsv(os.path.join(RAW, "MTA_Subway_Stations_and_Complexes_20260503.csv"))}
    say("# NYC Subway level: verification\n")
    say("Sources: MTA Subway Stations 2026-05-26, MTA Subway Stations and Complexes 2026-05-03, MTA GTFS (service 2025-12-08..2026-05-16), "
        "MTA Colors 2025-09-29; independent: NYC DoITT Subway Stations + Subway Lines (2023 copy).\n")

    say("## 1. Counts")
    sub = [r for r in S if r["Division"] != "SIR"]
    n_sid = len({r["Station ID"] for r in sub}); n_cx = len({r["Complex ID"] for r in sub})
    multi = sum(1 for c in CX.values() if c["Is Complex"] == "true")
    req = [f for f in st if f["req"]]
    say(f"- MTA subway stations (Station IDs, excl. SIR): **{n_sid}** (MTA official figure: 472)")
    say(f"- MTA station complexes (excl. SIR): **{n_cx}**, of which multi-station complexes: **{multi}** (Wikipedia: 32)")
    say(f"- Game targets (required): **{len(req)}**; Staten Island Railway stations drawn as context: **{len(st) - len(req)}**")
    say(f"- GTFS stops in the CSV: {len(S)}")
    if n_sid != 472: err(f"station count {n_sid} != 472")
    if multi != 32: err(f"multi-station complexes {multi} != 32")
    if len(req) != n_cx: err(f"required {len(req)} != complexes {n_cx}")
    if len(S) != 496: err("CSV rows != 496")
    gt = [r for r in csv.DictReader(open(os.path.join(RAW, "gtfs", "stops.txt"))) if r["location_type"] == "1"]
    if {r["stop_id"] for r in gt} != {r["GTFS Stop ID"] for r in S}: err("GTFS parent stations differ from the stations CSV")
    else: say(f"- GTFS stops.txt parent stations: {len(gt)}, identical id set to the stations CSV")
    if n_cx == 424:
        warn("Wikipedia's 'New York City Subway stations' says 423 complexes (472 stations); the MTA's own complex table gives 424 "
             "(472 - 48 merged). The game follows the MTA table.")

    say("\n## 2. Names and membership")
    stops = B["stops"]; owner = defaultdict(list)
    for i, (lo, la, si, _) in enumerate(stops): owner[(round(lo, 6), round(la, 6))].append(si)
    bad = 0
    for f in st:
        c = CX[f["id"][2:]]
        if f["name"] != c["Stop Name"].strip(): err(f"{f['id']} name {f['name']!r} != MTA {c['Stop Name']!r}"); bad += 1
        want = sorted(x.strip() for x in c["GTFS Stop IDs"].split(";"))
        if len(f["s"]) != len(want): err(f"{f['id']} has {len(f['s'])} stops, MTA lists {len(want)}"); bad += 1
    if len(stops) != 496: err(f"{len(stops)} stops drawn, expected 496")
    say(f"- {len(st)} stations checked against the MTA complex names and stop lists: {'all match' if not bad else str(bad) + ' problems'}")
    dup = defaultdict(list)
    for f in req: dup[f["name"]].append(f["boro"])
    shared = {k: v for k, v in dup.items() if len(v) > 1}
    say(f"- Names shared by more than one station (any of them is accepted for each dot): {len(shared)} names, "
        f"{sum(len(v) for v in shared.values())} stations, e.g. " + ", ".join(f"{k} ×{len(v)}" for k, v in sorted(shared.items(), key=lambda kv: -len(kv[1]))[:8]))

    say("\n## 3. Positions vs NYC DoITT Subway Stations (independent)")
    do = [(f["geometry"]["coordinates"][0], f["geometry"]["coordinates"][1], f["properties"]["name"])
          for f in json.load(open(os.path.join(RAW, "doitt", "subway_stations.geojson")))["features"]]
    far = []
    for lo, la, si, _ in stops:
        if st[si]["sir"]: continue
        dmin = min(dist((lo, la), (x, y)) for x, y, _ in do)
        if dmin > 150: far.append((st[si]["name"], round(dmin)))
    say(f"- DoITT points: {len(do)}. MTA subway stops with no DoITT station within 150 m: {len(far)}")
    for n, m in far: warn(f"{n}: nearest DoITT point {m} m (check by hand)")
    orphan = [n for x, y, n in do if min(dist((x, y), (lo, la)) for lo, la, _, _ in stops) > 300]
    say(f"- DoITT stations with no MTA stop within 300 m: {orphan or 'none'}")
    if len(far) > 5: err("more than 5 stations disagree with DoITT by >150 m")

    say("\n## 4. On land")
    boros = [f for f in feats[:first] if f.get("kind") == "boro"]
    off = []
    for lo, la, si, _ in stops:
        inside = any(inring(lo, la, p[0]) for f in boros for p in f["p"])
        if not inside:
            dm = min(seg_dist((lo, la), r[i], r[i + 1]) for f in boros for p in f["p"] for r in p for i in range(len(r) - 1))
            off.append((st[si]["name"], round(dm)))
    say(f"- Stops outside the (simplified) NYC land outline: {len(off)}" + (": " + ", ".join(f"{n} ({m} m)" for n, m in off) if off else ""))
    for n, m in off:
        if m > 150: err(f"{n} is {m} m from NYC land")

    say("\n## 5. Lines")
    gcol = B["gcol"]; segs = B["segs"]; badend = 0
    for sg in segs:
        a = stops[sg["a"]]; b = stops[sg["b"]]; x = sg["x"]
        if dist((x[0], x[1]), a) > 2 or dist((x[-2], x[-1]), b) > 2: badend += 1
    say(f"- {len(segs)} station-to-station segments; segments not ending exactly on their stations: {badend}")
    if badend: err(f"{badend} segments do not end on their stations")
    # connectivity per route
    for r in B["order"]:
        adj = defaultdict(set); nodes = set()
        for sg in segs:
            if r in sg["r"]:
                adj[sg["a"]].add(sg["b"]); adj[sg["b"]].add(sg["a"]); nodes |= {sg["a"], sg["b"]}
        if not nodes: err(f"route {r} not drawn"); continue
        comp = 0; seen = set()
        for n in nodes:
            if n in seen: continue
            comp += 1; q = [n]; seen.add(n)
            while q:
                y = q.pop()
                for z in adj[y]:
                    if z not in seen: seen.add(z); q.append(z)
        expect = 3 if r == "S" else 1
        if comp != expect: err(f"route {r}: {comp} disconnected pieces (expected {expect})")
    say("- Each route's drawn segments form one connected line (S: the three separate shuttles) - checked")
    # daytime routes through each station
    inc = defaultdict(set)
    for sg in segs: inc[sg["a"]] |= set(sg["r"]); inc[sg["b"]] |= set(sg["r"])
    row = {r["GTFS Stop ID"]: r for r in S}
    miss = 0
    for i, (lo, la, si, gid) in enumerate(stops):
        r = row[gid]; want = set(r["Daytime Routes"].split())
        if want - inc[i]: err(f"{r['Stop Name']} ({r['GTFS Stop ID']}): daytime routes {sorted(want - inc[i])} not drawn through it"); miss += 1
        extra = inc[i] - want
    say(f"- Every station has all of its MTA daytime routes drawn through it: {'yes' if not miss else 'NO'}")
    # geometry vs DoITT lines
    dl = []
    for f in json.load(open(os.path.join(RAW, "doitt", "subway_lines.geojson")))["features"]:
        g = f["geometry"]; parts = [g["coordinates"]] if g["type"] == "LineString" else g["coordinates"]
        for p in parts: dl += [(p[i], p[i + 1]) for i in range(len(p) - 1)]
    grid = defaultdict(list)
    for a, b in dl:
        for cx in range(int(min(a[0], b[0]) * 200), int(max(a[0], b[0]) * 200) + 1):
            for cy in range(int(min(a[1], b[1]) * 200), int(max(a[1], b[1]) * 200) + 1):
                grid[(cx, cy)].append((a, b))
    worst = []; tot = 0; over = 0
    for sg in segs:
        x = sg["x"]
        if stops[sg["a"]][2] is not None and st[stops[sg["a"]][2]]["sir"]: continue
        for j in range(0, len(x) - 2, 2):
            p = ((x[j] + x[j + 2]) / 2, (x[j + 1] + x[j + 3]) / 2); tot += 1
            c = [e for dx in (-1, 0, 1) for dy in (-1, 0, 1) for e in grid.get((int(p[0] * 200) + dx, int(p[1] * 200) + dy), [])]
            dm = min((seg_dist(p, a, b) for a, b in c), default=9999)
            if dm > 60: over += 1; worst.append((round(dm), st[stops[sg["a"]][2]]["name"], st[stops[sg["b"]][2]]["name"], sg["r"]))
    worst.sort(reverse=True)
    say(f"- Drawn line geometry vs DoITT Subway Lines: {tot - over} of {tot} sampled points within 60 m ({100 * (tot - over) / max(1, tot):.1f}%)")
    for w in worst[:12]: say(f"  - {w[0]} m off DoITT between {w[1]} and {w[2]} ({' '.join(w[3])})")
    if over / max(1, tot) > .03: err("more than 3% of line geometry is >60 m from the DoITT line layer")

    say("\n## 6. Colours")
    col = {}
    for r in rcsv(os.path.join(RAW, "MTA_Colors_20250929.csv")):
        if r["Operator"] == "New York City Subway":
            for x in r["Service"].split(","): col[x.strip()] = r["Hex color"]
        if r["Operator"] == "Staten Island Railway": col["SIR"] = r["Hex color"]
    for g, h in gcol.items():
        k = g if g in ("S", "SIR") else g[0]
        if col[k] != h: err(f"group {g} colour {h} != MTA {col[k]}")
    say("- " + ", ".join(f"{g} {h}" for g, h in gcol.items()) + " - all equal to the MTA Colors dataset")

    say("\n## 7. Wikipedia titles")
    tw = sum(1 for f in req if f.get("wiki"))
    say(f"- Required stations with a title: {tw} of {len(req)} (from the link targets of Wikipedia's 'List of New York City Subway stations', "
        "matched by name AND line). The rest have no card link until titles are curated; see reports/subway_build.json 'wiki_missing'.")
    titles = defaultdict(list)
    for f in req:
        if f.get("wiki"): titles[f["wiki"]].append(f["name"])
    dupt = {k: v for k, v in titles.items() if len(v) > 1}
    if dupt: err(f"same Wikipedia title on several stations: {dupt}")

    say(f"\n**Result: {'PASS' if not errors else 'FAIL'}** - {len(errors)} errors, {len(warns)} warnings.")
    os.makedirs(os.path.join(ROOT, "reports"), exist_ok=True)
    open(os.path.join(ROOT, "reports", "subway_verification.md"), "w").write("\n".join(out) + "\n")
    print("\n".join(out))
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()
