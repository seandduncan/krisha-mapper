#!/usr/bin/env python3
"""Verify the built game data (web/maps/*.js) against the canonical lists and independent sources.

Hard checks (any failure exits non-zero):
  * every required region of every level exactly matches the canonical list (count, IDs, names)
  * every required region has real geometry
  * cross-source containment: points from an independent dataset must land in the right region
Soft checks are reported for human review. Output: reports/verification.md and .json.
"""
import json, math, os, re, sys
from collections import defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import canonical as C
import geom as GG
import verify_geom as VG

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "data", "raw")
MAPS = os.path.join(ROOT, "web", "maps")

FIPS_POSTAL = {"01": "AL", "02": "AK", "04": "AZ", "05": "AR", "06": "CA", "08": "CO", "09": "CT", "10": "DE", "11": "DC",
               "12": "FL", "13": "GA", "15": "HI", "16": "ID", "17": "IL", "18": "IN", "19": "IA", "20": "KS", "21": "KY",
               "22": "LA", "23": "ME", "24": "MD", "25": "MA", "26": "MI", "27": "MN", "28": "MS", "29": "MO", "30": "MT",
               "31": "NE", "32": "NV", "33": "NH", "34": "NJ", "35": "NM", "36": "NY", "37": "NC", "38": "ND", "39": "OH",
               "40": "OK", "41": "OR", "42": "PA", "44": "RI", "45": "SC", "46": "SD", "47": "TN", "48": "TX", "49": "UT",
               "50": "VT", "51": "VA", "53": "WA", "54": "WV", "55": "WI", "56": "WY", "72": "PR"}


FAR = {}


def level(key):
    s = open(os.path.join(MAPS, key + ".js"), encoding="utf-8").read()
    d = json.loads(s[s.index("]=") + 2:].rstrip().rstrip(";"))
    # "far" context is coarse background land beyond the detailed window, drawn underneath everything;
    # it is checked on its own (FAR_CHECKS) and kept out of the strict topology checks below
    FAR[key] = [f for f in d["feats"] if f.get("far")]
    d["feats"] = [f for f in d["feats"] if not f.get("far")]
    return d


def raw(rel):
    return json.load(open(os.path.join(RAW, rel), encoding="utf-8"))


def parts(g):
    if not g:
        return []
    return [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"] if g["type"] == "MultiPolygon" else []


def in_ring(x, y, r):
    ins = False
    j = len(r) - 1
    for i in range(len(r)):
        xi, yi = r[i]; xj, yj = r[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / ((yj - yi) or 1e-15) + xi:
            ins = not ins
        j = i
    return ins


def contains(polys, x, y):
    for p in polys:
        if in_ring(x, y, p[0]) and not any(in_ring(x, y, h) for h in p[1:]):
            return True
    return False


def seg_dist(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    t = 0 if dx == dy == 0 else max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - ax - t * dx, py - ay - t * dy)


def dist_to(polys, x, y):
    best = 1e9
    for p in polys:
        for r in p:
            for i in range(len(r) - 1):
                best = min(best, seg_dist(x, y, *r[i], *r[i + 1]))
    return best


def locate(feats, x, y):
    return [f for f in feats if contains(f["p"], x, y)]


def centroid(polys):
    big = max((p[0] for p in polys), key=lambda r: abs(sum(r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1] for i in range(len(r) - 1))))
    xs = [x for x, _ in big]; ys = [y for _, y in big]
    return sum(xs) / len(xs), sum(ys) / len(ys)


def interior_point(polys):
    """A point guaranteed inside the largest part (scan the middle row)."""
    big = max(polys, key=lambda p: abs(sum(p[0][i][0] * p[0][i + 1][1] - p[0][i + 1][0] * p[0][i][1] for i in range(len(p[0]) - 1))))
    cx, cy = centroid([big])
    if contains([big], cx, cy):
        return cx, cy
    ys = sorted(y for _, y in big[0])
    for frac in (0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8):
        y = ys[0] + (ys[-1] - ys[0]) * frac
        xs = []
        r = big[0]
        for i in range(len(r) - 1):
            (x1, y1), (x2, y2) = r[i], r[i + 1]
            if (y1 > y) != (y2 > y):
                xs.append(x1 + (y - y1) * (x2 - x1) / (y2 - y1))
        xs.sort()
        for k in range(0, len(xs) - 1, 2):
            mx = (xs[k] + xs[k + 1]) / 2
            if contains([big], mx, y):
                return mx, y
    return cx, cy


class Report:
    def __init__(self):
        self.lv = defaultdict(lambda: {"hard": [], "soft": [], "pass": []})

    def ok(self, k, m): self.lv[k]["pass"].append(m)
    def hard(self, k, m): self.lv[k]["hard"].append(m)
    def soft(self, k, m): self.lv[k]["soft"].append(m)


def check_list(R, key, feats, expected):
    """expected: list of (id, name)"""
    req = [f for f in feats if f["req"]]
    got = {(f["id"], f["name"]) for f in req}
    exp = set(expected)
    if got == exp and len(req) == len(expected):
        R.ok(key, f"Region list matches the canonical list exactly ({len(expected)} regions).")
    else:
        for x in sorted(exp - got):
            R.hard(key, f"Missing from map data: {x[1]} ({x[0]})")
        for x in sorted(got - exp):
            R.hard(key, f"Not in canonical list: {x[1]} ({x[0]})")
        if len(req) != len(set(f["id"] for f in req)):
            R.hard(key, "Duplicate region IDs")
    empty = [f["name"] for f in req if not f["p"]]
    if empty:
        R.hard(key, "No geometry: " + ", ".join(empty))
    else:
        R.ok(key, "Every required region has geometry.")


def containment(R, key, feats, points, label, tol=0.0, hard=True):
    """points: list of (expected_feature_id, x, y, description)"""
    by = {f["id"]: f for f in feats}
    good, near, bad = 0, [], []
    for fid, x, y, desc in points:
        f = by.get(fid)
        if not f:
            continue
        if contains(f["p"], x, y):
            good += 1
            continue
        d = dist_to(f["p"], x, y)
        if d <= tol:
            near.append(f"{desc} lies {d:.3f}° outside {f['name']} (coastline simplification)")
            good += 1
            continue
        where = [g["name"] for g in locate(feats, x, y)]
        bad.append(f"{desc} expected in {f['name']}, found in {where or 'water/outside'} ({d:.3f}° away)")
    R.ok(key, f"{label}: {good}/{len(points)} points land in the expected region.")
    for m in near:
        R.soft(key, m)
    for m in bad:
        (R.hard if hard else R.soft)(key, m)


def norm(s):
    s = s.lower().replace("st.", "saint").replace("city of ", "")
    return re.sub(r"[^a-z]", "", s)


def main():
    R = Report()
    places = raw("naturalearth/ne_10m_populated_places_simple.geojson")["features"]

    # ---------------- World ----------------
    w = level("world")["feats"]
    check_list(R, "world", w, [(iso, name) for iso, name, _, _ in C.COUNTRIES])
    if len(C.COUNTRIES) != C.COUNTRIES_EXPECTED:
        R.hard("world", f"Canonical list has {len(C.COUNTRIES)} entries, expected {C.COUNTRIES_EXPECTED}")
    caps = []
    iso_set = {c[0] for c in C.COUNTRIES}
    a3 = {}
    for f in raw("naturalearth/ne_50m_admin_0_countries.geojson")["features"]:
        p = f["properties"]
        iso = p.get("ISO_A2_EH") if p.get("ISO_A2_EH") not in (None, "-99") else p.get("ISO_A2")
        a3[p.get("ADM0_A3")] = iso
        a3[p.get("SOV_A3")] = a3.get(p.get("SOV_A3")) or iso
    for f in places:
        p = f["properties"]
        if p.get("adm0cap") in (1, 1.0) and p.get("featurecla", "").startswith("Admin-0 capital"):
            iso = p.get("iso_a2") if p.get("iso_a2") not in (None, "-99") else a3.get(p.get("adm0_a3"))
            if iso == C.UK_OLD_ID:   # the UK's capital is England's (the four capitals are also policy test points below)
                iso = C.UK_SPLIT["ENG"]
            if iso in iso_set:
                x, y = f["geometry"]["coordinates"]
                caps.append((iso, x, y, f"Capital {p['name']}"))
    containment(R, "world", w, caps, "National capitals (Natural Earth populated places)", tol=0.15)
    small = [f["name"] for f in w if f["req"] and f.get("small")]
    R.soft("world", f"{len(small)} small countries get a tap marker on the globe: " + ", ".join(small))
    R.soft("world", "No Israel: its area is drawn as Palestine (owner decision D1).")
    pol_ok, by = 0, {f["id"]: f for f in w}
    for x, y, fid, desc in C.WORLD_POLICY_POINTS:
        hit = [f["id"] for f in w if contains(f["p"], x, y)]
        if not hit:  # a coastal test point can fall just outside a simplified coastline
            near = min(w, key=lambda f: dist_to(f["p"], x, y))
            if dist_to(near["p"], x, y) < 0.1:
                hit = [near["id"]]
        if hit == [fid]:
            pol_ok += 1
        else:
            R.hard("world", f"Disputed-area policy: {desc} ({x}, {y}) should be in {fid}, found in {hit or 'water'}")
    R.ok("world", f"Disputed-area policy (canonical.py): {pol_ok}/{len(C.WORLD_POLICY_POINTS)} test points land in the policy's region "
                  "(Crimea, Western Sahara, Cyprus, Somaliland, Aland, Hong Kong, Macau, Golan, Guantanamo, Bir Tawil, Siachen, ...).")
    for gone in ("ctx-SOL", "ctx-CYN", "ctx-CNM", "ctx-AX", "ctx-HK", "ctx-MO", "ctx-USG", C.UK_OLD_ID, "ctx-" + C.UK_OLD_ID, "ctx-GBR"):
        if gone in by:
            R.hard("world", f"{gone} should be merged into its country (policy) but is still a separate region")

    # the United Kingdom as four countries: together they cover the Natural Earth UK shape; neighbours share their border
    uk = [by[i] for i in C.UK_SPLIT.values() if i in by]
    gbr = next(parts(f["geometry"]) for f in raw("naturalearth/ne_10m_admin_0_countries.geojson")["features"] if f["properties"]["ADM0_A3"] == "GBR")
    a_uk, a_gbr = sum(GG.region_area(f["p"], geo=False) for f in uk), GG.region_area(gbr, geo=False)   # plain degrees: parts add up exactly
    (R.ok if len(uk) == 4 and abs(a_uk - a_gbr) <= 0.01 * a_gbr else R.hard)("world",
        f"United Kingdom as four countries ({', '.join(f['name'] for f in uk)}): drawn area {a_uk:.3f} vs Natural Earth UK {a_gbr:.3f} sq deg")
    vset = {f["id"]: {(x, y) for poly in f["p"] for r in poly for x, y in r} for f in uk}
    for a, b in (("GB-ENG", "GB-SCT"), ("GB-ENG", "GB-WLS")):
        n = len(vset.get(a, set()) & vset.get(b, set()))
        (R.ok if n >= 5 else R.hard)("world", f"{by[a]['name']} and {by[b]['name']} share {n} border vertices (one border, no gap or sliver)")

    # ---------------- USA ----------------
    u = level("usa")["feats"]
    check_list(R, "usa", u, [("US-" + c, n) for c, n in C.US_STATES])
    pts = []
    for f in raw("plotly/geojson-counties-fips.json")["features"]:
        st = FIPS_POSTAL.get(f["id"][:2])
        if st and st not in ("DC", "PR"):
            x, y = interior_point(parts(f["geometry"]))
            pts.append(("US-" + st, x, y, f"County {f['properties']['NAME']} ({f['id']})"))
    containment(R, "usa", u, pts, "Census counties (independent source) inside their state", tol=0.06)
    capitals = [(f["properties"]["adm1name"], *f["geometry"]["coordinates"], f["properties"]["name"]) for f in places
                if f["properties"].get("adm0name") == "United States of America" and "Admin-1 capital" in f["properties"].get("featurecla", "")]
    sid = {n: "US-" + c for c, n in C.US_STATES}
    containment(R, "usa", u, [(sid[a], x, y, f"State capital {n}") for a, x, y, n in capitals if a in sid], "State capitals", tol=0.1)

    # ---------------- US state capitals ----------------
    uc = level("usc")["feats"]
    check_list(R, "usc", uc, [("CAP-" + c, n) for c, n, _, _ in C.US_CAPITALS])
    states = {f["name"]: f for f in uc if not f["req"]}
    nep = {}
    for f in places:
        p = f["properties"]
        if p.get("adm0name") == "United States of America" and "Admin-1 capital" in (p.get("featurecla") or ""):
            nep[p.get("adm1name")] = (p["name"], *f["geometry"]["coordinates"])
    good = 0
    for f in uc:
        if not f["req"]:
            continue
        st = f.get("st")
        x, y = f["c"]
        inn = [g["name"] for g in uc if not g["req"] and contains(g["p"], x, y)]
        ne_ = nep.get(st)
        okname = ne_ and (norm(ne_[0]) == norm(f["name"]) or norm(ne_[0]) in [norm(a) for a in f.get("alts", [])])
        oknear = ne_ and abs(ne_[1] - x) < 1e-3 and abs(ne_[2] - y) < 1e-3
        if inn == [st] and okname and oknear and f.get("pt") and f.get("small") and f.get("wiki"):
            good += 1
        else:
            R.hard("usc", f"{f['name']}: point in {inn}, state {st}, Natural Earth {ne_}")
    R.ok("usc", f"{good}/50 capitals: name matches Natural Earth's Admin-1 capital, the point lies inside its own state, marker + wiki set.")
    if len(states) != 51:
        R.hard("usc", f"Expected 50 states + DC as context, found {len(states)}")
    else:
        R.ok("usc", "All 50 states and DC are drawn as named context regions.")

    # ---------------- New York counties ----------------
    ny = level("ny")["feats"]
    check_list(R, "ny", ny, [(fips, n) for n, fips, _ in C.NY_COUNTIES])
    nta = raw("nyc/nta2020.geojson")["features"]
    exc = set(raw("nyc/nta2020-validation.json").get("geographic_exceptions", {}))
    pts = []
    for f in nta:
        p = f["properties"]
        if p["nta2020"] in exc or str(p["ntatype"]) != "0":
            continue
        x, y = interior_point(parts(f["geometry"]))
        pts.append(("36" + p["countyfips"], x, y, f"NYC Planning NTA {p['ntaname']}"))
    containment(R, "ny", ny, pts, "NYC Planning neighborhoods (independent source) inside their county", tol=0.01)
    seat_pts = []
    nyplaces = defaultdict(list)
    for f in places:
        p = f["properties"]
        if p.get("adm1name") == "New York" and p.get("adm0name") == "United States of America":
            nyplaces[norm(p["name"])].append(f["geometry"]["coordinates"])
    for n, fips, seat in C.NY_COUNTIES:
        for x, y in nyplaces.get(norm(seat), [])[:1]:
            seat_pts.append((fips, x, y, f"County seat {seat}"))
    containment(R, "ny", ny, seat_pts, f"County seats found in Natural Earth ({len(seat_pts)} of 62)", tol=0.02, hard=False)
    mh = [f["id"] for f in ny if contains(f["p"], -73.9105, 40.8762)]
    if mh == ["36061"]:
        R.ok("ny", "Marble Hill (-73.9105, 40.8762) is in New York County (Manhattan), as the Census has it.")
    else:
        R.hard("ny", f"Marble Hill should be in New York County, found in {mh}")

    # ---------------- NYC neighborhoods ----------------
    nyc = level("nyc")["feats"]
    res = [(f["properties"]["nta2020"], f["properties"]["ntaname"]) for f in nta if str(f["properties"]["ntatype"]) == "0"]
    check_list(R, "nyc", nyc, res)
    counts = defaultdict(int)
    for f in nta:
        counts[f["properties"]["boroname"]] += 1
    val = raw("nyc/nta2020-validation.json")
    if dict(counts) == val["by_borough"] and len(nta) == val["features"]:
        R.ok("nyc", f"NTA file matches the published validation counts ({val['features']} areas: {dict(counts)}).")
    else:
        R.hard("nyc", f"NTA borough counts {dict(counts)} differ from validation {val['by_borough']}")
    cty = {f["id"]: f for f in raw("plotly/geojson-counties-fips.json")["features"]}
    boro_fips = {"Manhattan": "36061", "Bronx": "36005", "Brooklyn": "36047", "Queens": "36081", "Staten Island": "36085"}
    bad = 0
    for f in nyc:
        if not f["req"] or f["id"] in exc:
            continue
        x, y = interior_point(f["p"])
        poly = parts(cty[boro_fips[f["boro"]]]["geometry"])
        if not contains(poly, x, y) and dist_to(poly, x, y) > 0.02:
            bad += 1
            R.hard("nyc", f"{f['name']} not inside Census county for {f['boro']}")
    R.ok("nyc", f"Every neighborhood lies inside (or within 2 km of, the Census file is coarse) its borough's Census county boundary ({len(res) - bad}/{len(res)}).")

    # ---------------- Philippine provinces ----------------
    php = level("php")["feats"]
    exp = [(f["id"], f["name"]) for f in php if f["req"]]
    names = sorted(n for _, n in exp)
    want = sorted(C.PH_PROVINCES + ["Metro Manila"])
    if names == want and len(C.PH_PROVINCES) == C.PH_PROVINCES_EXPECTED:
        R.ok("php", f"Province list matches PSGC exactly ({C.PH_PROVINCES_EXPECTED} provinces + Metro Manila).")
    else:
        R.hard("php", f"Province mismatch: missing {sorted(set(want) - set(names))}, extra {sorted(set(names) - set(want))}")
    pts = []
    for f in raw("naturalearth/ne_10m_admin_1_states_provinces.geojson")["features"]:
        p = f["properties"]
        if p.get("adm0_a3") != "PHL":
            continue
        nm = p.get("name")
        tgt = next((g for g in php if g["req"] and norm(g["name"]) == norm(nm or "")), None)
        if tgt:
            x, y = interior_point(parts(f["geometry"]))
            pts.append((tgt["id"], x, y, f"Natural Earth province {nm}"))
    containment(R, "php", php, pts, f"Natural Earth province shapes (independent source) inside the same PSGC province ({len(pts)} matched by name)", tol=0.03, hard=False)

    # ---------------- Metro Manila ----------------
    mnl = level("mnl")["feats"]
    got = sorted(f["name"] for f in mnl if f["req"])
    want = sorted(g for g, _, _ in C.METRO_MANILA)
    if got == want and len(want) == C.METRO_MANILA_EXPECTED:
        R.ok("mnl", "All 16 cities and 1 municipality of Metro Manila present, matching PSGC.")
    else:
        R.hard("mnl", f"Metro Manila mismatch: {got}")
    pts = []
    for f in places:
        p = f["properties"]
        if p.get("adm0name") == "Philippines":
            tgt = next((g for g in mnl if g["req"] and norm(g["name"]) == norm(p["name"])), None)
            if tgt:
                pts.append((tgt["id"], *f["geometry"]["coordinates"], f"Town point {p['name']}"))
    containment(R, "mnl", mnl, pts, f"Natural Earth town points ({len(pts)} matched)", tol=0.01, hard=False)
    tg = next(f for f in mnl if f["name"] == "Taguig")
    mk = next(f for f in mnl if f["name"] == "Makati")
    embo_pts = [(121.0505, 14.5505, "BGC High Street")]
    for f in GG.topo_features(raw("faeldon/psgc2026q3_hires/municities/bgysubmuns-municity-1381500000.topo.0.1.json")):
        nm = f["properties"]["adm4_en"]
        if nm in ("Cembo", "Comembo", "East Rembo", "Pembo", "Pitogo", "Post Proper Northside", "Post Proper Southside",
                  "Rizal", "South Cembo", "West Rembo", "Fort Bonifacio"):
            x, y = GG.interior_point(parts(f["geometry"]))
            embo_pts.append((x, y, f"barangay {nm}"))
    badp = [d for x, y, d in embo_pts if not contains(tg["p"], x, y) or contains(mk["p"], x, y)]
    if badp:
        R.hard("mnl", "Not in Taguig (PSA 3Q 2023 EMBO transfer): " + ", ".join(badp))
    else:
        R.ok("mnl", f"EMBO: all {len(embo_pts)} test points (BGC and the interior point of each of the 10 transferred barangays plus Fort Bonifacio, from the PSGC 3Q 2026 barangay file) are in Taguig, none in Makati.")
    mka = GG.region_area(mk["p"]) * 111.32 ** 2
    R.soft("mnl", f"Makati is {mka:.1f} km2 after the transfer (PSA land area 21.57 km2 before 2023; about 18 km2 after).")

    # ---------------- Baguio ----------------
    import csv
    bag = level("bag")["feats"]
    breq = [f for f in bag if f["req"]]
    psa = list(csv.DictReader(open(os.path.join(RAW, "psa", "psgc_2026q3_baguio.csv"), encoding="utf-8")))
    city, rows = psa[0], psa[1:]
    want = {"BG-" + r["psgc"]: C.BAGUIO.get(r["name"], (r["name"],))[0] for r in rows}
    got = {f["id"]: f["name"] for f in breq}
    if got == want and len(rows) == C.BAGUIO_EXPECTED and all(r["level"] == "Bgy" for r in rows):
        R.ok("bag", f"All {len(rows)} barangays of the City of Baguio in the PSA's PSGC list (3Q 2026) are on the map, code for code and name for name ({sum(1 for r in rows if want['BG-' + r['psgc']] != r['name'])} shown in everyday word order, e.g. 'Lower Dagsian' for 'Dagsian, Lower').")
    else:
        for k in sorted(set(want) ^ set(got)):
            R.hard("bag", f"PSGC list and map differ: {k} {want.get(k)} / {got.get(k)}")
        for k in sorted(k for k in set(want) & set(got) if want[k] != got[k]):
            R.hard("bag", f"Name differs from the PSGC list: {k} {want[k]} / {got[k]}")
    missing = sorted(set(C.BAGUIO) - {r["name"] for r in rows})
    (R.hard if missing else R.ok)("bag", "Every entry of the name table is a PSGC barangay name" + (": not in the list: " + ", ".join(missing) if missing else "."))
    psa_alt = [(r["name"], r["old_names"]) for r in rows if r["old_names"]]
    by_src = {("BG-" + r["psgc"]): r for r in rows}
    lost = []
    for f in breq:
        o = by_src[f["id"]]["old_names"]
        keyz = {re.sub(r"[^a-z0-9]", "", n.lower()) for n in [f["name"]] + f.get("alts", [])}
        if o and o != "Bayan Park" and re.sub(r"[^a-z0-9]", "", o.lower()) not in keyz and o not in ("Market Area",):
            lost.append(f"{f['name']} ({o})")
    (R.soft if lost else R.ok)("bag", f"The PSA's other names ({len(psa_alt)} barangays have one) are accepted as answers, except 'Bayan Park' (also the start of two other barangays) and 'Market Area' (a description, for Bagong Lipunan)" + (": missing " + ", ".join(lost) if lost else "."))
    tot = sum(int(r["pop_2024"]) for r in rows)
    (R.ok if tot == int(city["pop_2024"]) else R.hard)("bag", f"2024 census: the barangay counts add up to the city total ({tot:,} / {int(city['pop_2024']):,}).")
    src = raw("faeldon/psgc2026q3_full/baguio_barangays.geojson")["features"]
    pts = [("BG-" + f["properties"]["adm4_psgc"], *GG.interior_point(parts(f["geometry"])), "source barangay " + f["properties"]["adm4_en"]) for f in src]
    containment(R, "bag", bag, pts, f"Interior point of every source barangay shape ({len(pts)})", hard=True)
    worst = max(((abs(GG.region_area(next(g for g in breq if g["id"] == "BG-" + f["properties"]["adm4_psgc"])["p"]) / GG.region_area(parts(f["geometry"])) - 1)), f["properties"]["adm4_en"]) for f in src)
    (R.ok if worst[0] < 0.01 else R.hard)("bag", f"Every barangay's drawn area is within 1% of its source shape (largest difference {worst[0] * 100:.2f}%, {worst[1]}).")
    # independent points: coordinates of landmarks as given in their English Wikipedia articles (read 2026-12-03)
    marks = [("Legarda-Burnham-Kisad", 120.59472, 16.41056, "Burnham Park (16°24′38″N 120°35′41″E)"),
             ("Mines View Park", 120.62722, 16.41972, "Mines View Park (16°25′11″N 120°37′38″E)"),
             ("Fort del Pilar", 120.616839, 16.3608931, "Philippine Military Academy (16.3608931°N 120.616839°E)")]
    containment(R, "bag", bag, [(next(f["id"] for f in breq if f["name"] == n), x, y, d) for n, x, y, d in marks],
                "Landmark coordinates from Wikipedia (independent of the boundary source)", hard=True)
    for f in places:
        p = f["properties"]
        if p.get("adm0name") == "Philippines" and p.get("name") == "Baguio City" or p.get("name") == "Baguio":
            x, y = f["geometry"]["coordinates"]
            inb = [g["name"] for g in breq if contains(g["p"], x, y)]
            (R.ok if inb else R.hard)("bag", f"Natural Earth's point for Baguio falls inside the city ({inb[0] if inb else 'outside'}).")
    bad = sorted({f["grp"] for f in breq} ^ set(C.BAGUIO_GROUPS))
    (R.hard if bad else R.ok)("bag", "Every barangay has a side of town (a reading aid computed from the map: Centre within %.0f km of Session Road, then compass quarters)." % C.BAGUIO_CENTRE_KM)
    R.soft("bag", "Bagong Lipunan is in the PSGC with 0 residents in the 2024 census (the market area; dormant since about 2007). It is on the map because the PSA still lists it.")
    R.soft("bag", "A merger of barangays has been discussed by the city since 2025 (129 to 34, later about 75); nothing is enacted. Re-check the PSGC before a later release.")

    # ---------------- Philippine islands ----------------
    phi = level("phi")["feats"]
    check_list(R, "phi", phi, [("ISL-" + n, n) for n, _, _ in C.PH_ISLANDS])
    if [r for r, *_ in C.PH_ISLANDS_RANKED] == list(range(1, 34)) and len(C.PH_ISLANDS) == C.PH_ISLANDS_EXPECTED:
        R.ok("phi", "The island set is exactly ranks 1-33 of Wikipedia's area table (canonical.PH_ISLANDS_RANKED).")
    else:
        R.hard("phi", "The island set is not ranks 1-33")
    containment(R, "phi", phi, [("ISL-" + n, x, y, f"Reference point for {n}") for n, (x, y), _ in C.PH_ISLANDS],
                "Island reference points", tol=0.0)
    sep_ok = 0
    byn = {f["name"]: f for f in phi}
    for n, (x, y), big in C.PH_ISLAND_SEPARATION:
        hit = [f["name"] for f in phi if contains(f["p"], x, y)]
        if big in hit or hit != ["Smaller island"]:
            R.hard("phi", f"{n} ({x}, {y}) must be a separate smaller island, found in {hit or 'water'}")
        else:
            sep_ok += 1
    R.ok("phi", f"Island separation: {sep_ok}/{len(C.PH_ISLAND_SEPARATION)} small islands (Mactan, Panaon, Bucas Grande, Panglao, Daram, Talim) are separate from the big island next to them.")

    def area(polys):
        return GG.region_area(polys)
    order = sorted(((area(f["p"]), f["name"]) for f in phi if f["req"]), reverse=True)
    top = [n for _, n in order[:10]]
    known = [n for _, n, *_ in C.PH_ISLANDS_RANKED[:10]]
    if top == known:
        R.ok("phi", "The ten largest islands come out in the published size order: " + ", ".join(top))
    else:
        R.soft("phi", "Size order of the ten largest differs from the published order: got " + ", ".join(top))

    # ---------------- geometry checks (all levels) ----------------
    for k in ["world", "usa", "usc", "ny", "nyc", "phi", "php", "mnl", "bag"]:
        VG.run_all(R, k, level(k), C.GROUPS_ALLOWED[k], os.path.join(MAPS, k + ".js"))
    phpd = level("php")["feats"]
    badreg = [f["name"] for f in phpd if f["req"] and not f.get("reg")]
    if badreg:
        R.hard("php", "No PSGC region (reg): " + ", ".join(badreg))

    # ---------------- far context: background land never covers a place you play ----------------
    for k in ["ny", "nyc", "phi", "php", "mnl", "bag"]:
        d = level(k); far = FAR.get(k, [])
        if not far:
            continue
        hits = []
        for f in d["feats"]:
            if not f["req"]:
                continue
            pts = [f["c"]] + [r[j] for poly in f["p"] for r in poly[:1] for j in range(0, len(r), max(1, len(r) // 12))]
            for g in far:
                if any(GG.contains(g["p"], x, y) for x, y in pts):
                    hits.append(f"{f['name']} / {g['name']}")
                    break
        if hits:
            R.hard(k, "Background (far) land covers a playable region: " + ", ".join(hits[:10]))
        else:
            R.ok(k, f"{len(far)} background (far) land areas beyond the detailed window, none touching a playable region")

    # ---------------- NYC historic districts: independent copy (NYC Open Data via another project, NY State Plane feet) ----------------
    nyhd_path = os.path.join(MAPS, "nyhd.js")
    if os.path.exists(nyhd_path):
        R.lv.setdefault("nyhd", {"pass": [], "hard": [], "soft": []})
        d = level("nyhd"); req = [f for f in d["feats"] if f["req"]]
        import importlib.util
        spec = importlib.util.spec_from_file_location("bld", os.path.join(os.path.dirname(os.path.abspath(__file__)), "build.py"))
        def sp2263(x, y):  # NAD83 / New York Long Island (ftUS), Lambert conformal conic 2SP -> lon, lat (GRS80)
            a_, f_ = 6378137.0, 1 / 298.257222101; e = math.sqrt(2 * f_ - f_ * f_)
            ft = 1200 / 3937; x, y = x * ft - 300000.0, y * ft - 0.0
            p1, p2, p0, l0 = [math.radians(v) for v in (41.03333333333333, 40.66666666666666, 40.16666666666666, -74.0)]
            m = lambda p: math.cos(p) / math.sqrt(1 - e * e * math.sin(p) ** 2)
            t = lambda p: math.tan(math.pi / 4 - p / 2) / ((1 - e * math.sin(p)) / (1 + e * math.sin(p))) ** (e / 2)
            n = (math.log(m(p1)) - math.log(m(p2))) / (math.log(t(p1)) - math.log(t(p2))); F = m(p1) / (n * t(p1) ** n); r0 = a_ * F * t(p0) ** n
            r = math.copysign(math.hypot(x, r0 - y), n); tt = (r / (a_ * F)) ** (1 / n); th = math.atan2(x, r0 - y)
            ph = math.pi / 2 - 2 * math.atan(tt)
            for _ in range(8):
                ph = math.pi / 2 - 2 * math.atan(tt * ((1 - e * math.sin(ph)) / (1 + e * math.sin(ph))) ** (e / 2))
            return math.degrees(th / n + l0), math.degrees(ph)
        base = lambda nm: re.sub(r"^Expanded\s+", "", re.sub(r"\s*-\s*", "-", re.sub(r"\s+Extension(\s+[IVX\d]+)?$", "", re.sub(r"\s+Historic District.*$", "", nm.strip())))).strip()
        base3 = lambda nm: re.sub(r"\s+(II|III|IV)$", "", base(nm))
        base2 = lambda nm: "Upper West Side/Central Park West" if base3(nm) in ("Central Park West-76th Street", "Central Park West-West 73rd-74th Street") else base3(nm)
        other = json.load(open(os.path.join(ROOT, "data", "raw", "lpc_check", "historic.json"), encoding="utf-8"))["features"]
        names_ours = {f["name"] for f in req}; names_other = {base2(f["properties"]["nm"]) for f in other}
        miss = sorted(names_other - names_ours); extra = sorted(names_ours - names_other)
        (R.hard if miss else R.ok)("nyhd", f"District names match an independent copy of the LPC data: {len(names_other & names_ours)} shared" + (f"; missing here: {miss}" if miss else "") + (f"; also here, not in that copy (it has 140 of the 159 official records): {extra}" if extra else ""))
        bad, tested = [], 0
        for g in other:
            nm = base2(g["properties"]["nm"]); geo = g["geometry"]
            polys = geo["coordinates"] if geo["type"] == "MultiPolygon" else [geo["coordinates"]]
            for poly in polys:
                ring = [sp2263(x, y) for x, y in poly[0]]
                cx, cy = GG.interior_point([[ring]])
                tested += 1
                hit = [f["name"] for f in req if GG.contains(f["p"], cx, cy)]
                near_it = any(f["name"] == nm and GG.dist_to_boundary(f["p"], cx, cy) < 0.0005 for f in req)  # simplified copy, ~40 m
                if nm not in hit and not near_it:
                    bad.append(f"{nm} -> {hit or 'outside every district'}")
        (R.hard if bad else R.ok)("nyhd", f"Independent district shapes land in the same-named district here: {tested - len(bad)}/{tested} points" + (": " + "; ".join(bad[:8]) if bad else ""))
        ks = [re.sub(r"[^a-z0-9]", "", f["name"].lower()) for f in req]
        dup = sorted({k for k in ks if ks.count(k) > 1})
        (R.hard if dup else R.ok)("nyhd", f"Every district has a distinct answer ({len(req)} districts)" + (f"; duplicates: {dup}" if dup else ""))

    # ---------------- write ----------------
    os.makedirs(os.path.join(ROOT, "reports"), exist_ok=True)
    titles = {"world": "The World", "usa": "United States", "usc": "US state capitals", "ny": "New York counties", "nyc": "NYC neighborhoods",
              "phi": "Philippine islands", "php": "Philippine provinces", "mnl": "Metro Manila", "bag": "Baguio barangays", "nyhd": "NYC historic districts"}
    lines = ["# Map data verification report", "",
             "Generated by `pipeline/verify.py`. Hard failures block a release; review items need a human look.", ""]
    total_hard = 0
    for k in ["world", "usa", "usc", "ny", "nyc", "phi", "php", "mnl", "bag"] + (["nyhd"] if "nyhd" in R.lv else []):
        d = R.lv[k]
        total_hard += len(d["hard"])
        status = "PASS" if not d["hard"] else f"FAIL ({len(d['hard'])})"
        lines += [f"## {titles[k]}: {status}", ""] + [f"- ✅ {m}" for m in d["pass"]] + [f"- ❌ {m}" for m in d["hard"]]
        if d["soft"]:
            lines += ["", "<details><summary>Review items (%d)</summary>" % len(d["soft"]), ""] + [f"- {m}" for m in d["soft"]] + ["", "</details>"]
        lines.append("")
    open(os.path.join(ROOT, "reports", "verification.md"), "w", encoding="utf-8").write("\n".join(lines))
    json.dump(R.lv, open(os.path.join(ROOT, "reports", "verification.json"), "w"), indent=1, ensure_ascii=False)
    print("\n".join(l for l in lines if l.startswith("##") or l.startswith("- ❌")))
    # the offline service worker must list the current files, or phones keep an old version (pipeline/make_sw.py)
    import subprocess
    sw = subprocess.run([sys.executable, os.path.join(ROOT, "pipeline", "make_sw.py"), "--check"], capture_output=True, text=True)
    print("## Offline service worker: " + ("PASS" if sw.returncode == 0 else "FAIL - " + sw.stdout.strip()))
    sys.exit(1 if total_hard or sw.returncode else 0)


if __name__ == "__main__":
    main()
