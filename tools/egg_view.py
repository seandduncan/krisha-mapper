#!/usr/bin/env python3
"""The view from a bench on the Queens shore of the East River: what the scene in web/js/egg.js has to show, worked out from map data.

Reads the NYC neighbourhood shapes the game is built from (data/raw/nyc/nta2020.geojson: land polygons, so their
outer rings are the shorelines) and casts a ray from the bench every half degree. For each bearing it prints which
land the eye meets across the water and how far away it is. The numbers at the end (VIEW = {...}) are pasted into
egg.js; docs/easter_egg.md explains them.

    python3 tools/egg_view.py            the table and the VIEW constant
    python3 tools/egg_view.py --check    exit 1 if the VIEW constant in web/js/egg.js differs
"""
import json, math, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PIN = (-73.9402, 40.7675)           # the dropped pin: lon, lat. Georeferenced from the map screenshot the scene was briefed
                                    # with (scale bar 1.045 m/px, streets of the Manhattan grid upright = 299 deg up, pin measured
                                    # from the north tip of Roosevelt Island in this same data): 40.76748 N 73.94018 W, +-25 m
PIN_ROUGH = (-73.9397, 40.7665)     # the coordinate first read off the screenshot by eye: 127 m inland of the water's edge
EYE_H = 3.5                         # eye of a seated person above the water, metres (bench on the esplanade)
R_EARTH = 6371008.8
# landmarks that are not in the neighbourhood shapes; coordinates from OpenStreetMap / NYC Open Data
MARKS = {
    "lighthouse":      (-73.94020, 40.77285),   # the lighthouse on the north tip of Roosevelt Island
    "octagon":         (-73.94365, 40.76895),   # the Octagon tower
    "park432":         (-73.97185, 40.76165),   # 432 Park Avenue, the thin tower of the Midtown skyline
    "citi":            (-73.97030, 40.75840),   # 601 Lexington Avenue (the slanted roof)
    "empire":          (-73.98570, 40.74840),   # Empire State Building
    "chrysler":        (-73.97550, 40.75160),   # Chrysler Building
}
# for the record only (printed, not used by the picture): what is out of the frame
OUTSIDE = {
    "gracie":          (-73.94310, 40.77610),   # Gracie Mansion, Carl Schurz Park
    "e79_fdr":         (-73.94690, 40.77030),   # E 79 St at the river
    "e87_fdr":         (-73.94330, 40.77540),   # E 87 St at the river
    "qboro_manh":      (-73.95860, 40.75930),   # Queensboro Bridge, Manhattan tower
    "qboro_island_w":  (-73.95560, 40.75800),   # its west tower on Roosevelt Island
    "qboro_island_e":  (-73.95210, 40.75640),   # its east tower on Roosevelt Island
    "qboro_queens":    (-73.94830, 40.75470),   # Queens tower
    "tram_island":     (-73.95420, 40.75740),   # tramway station, Roosevelt Island
}
AXIS = 300                          # the middle of the picture, degrees: the screenshot's own "up" (299), which is also where the
                                    # Octagon and E 79 St stand (298.7). Straight across the river is 308, the shore's normal 326:
                                    # a bench on that esplanade faces somewhere in between; 300 keeps the April sun in the picture
# declination of the sun, degrees: mid April (cherry blossom) for the spring picture, mid February for the snowy one
SUN_DECL = 9.6
SUN_DECL_WINTER = -12.5


def to_xy(lon, lat):
    """metres east and north of the pin (equirectangular; the whole view is within 3 km)"""
    return ((lon - PIN[0]) * math.cos(math.radians(PIN[1])) * math.pi / 180 * R_EARTH, (lat - PIN[1]) * math.pi / 180 * R_EARTH)


def bearing(x, y):
    return math.degrees(math.atan2(x, y)) % 360


def rings():
    d = json.load(open(os.path.join(ROOT, "data/raw/nyc/nta2020.geojson")))
    out = []
    for f in d["features"]:
        g, p = f["geometry"], f["properties"]
        for poly in (g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]):
            r = [to_xy(*c[:2]) for c in poly[0]]
            if min(math.hypot(*q) for q in r) < 6000:
                out.append((p["nta2020"], p["ntaname"], p["boroname"], r))
    return out


def inside(pt, r):
    c, j = False, len(r) - 1
    for i in range(len(r)):
        a, b = r[i], r[j]
        if (a[1] > pt[1]) != (b[1] > pt[1]) and pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]:
            c = not c
        j = i
    return c


def ray_hits(o, az, r):
    """distances at which the ray from o at bearing az crosses ring r"""
    dx, dy = math.sin(math.radians(az)), math.cos(math.radians(az))
    out = []
    for i in range(len(r) - 1):
        ax, ay = r[i][0] - o[0], r[i][1] - o[1]; bx, by = r[i + 1][0] - o[0], r[i + 1][1] - o[1]
        ex, ey = bx - ax, by - ay; den = dx * ey - dy * ex
        if abs(den) < 1e-12:
            continue
        t = (ax * ey - ay * ex) / den; u = (ax * dy - ay * dx) / den
        if t > 0 and 0 <= u <= 1:
            out.append(t)
    return sorted(out)


def nearest_on(r, p=(0, 0)):
    best = (1e18, None, None)
    for i in range(len(r) - 1):
        a, b = r[i], r[i + 1]; ex, ey = b[0] - a[0], b[1] - a[1]; L = ex * ex + ey * ey
        t = 0 if L == 0 else max(0, min(1, ((p[0] - a[0]) * ex + (p[1] - a[1]) * ey) / L))
        q = (a[0] + ex * t, a[1] + ey * t); d = math.hypot(q[0] - p[0], q[1] - p[1])
        if d < best[0]:
            best = (d, q, (ex, ey))
    return best


def sun_az(alt, decl=SUN_DECL, lat=PIN[1]):
    """azimuth of the setting sun at altitude alt (degrees), from the spherical triangle"""
    la, de, al = map(math.radians, (lat, decl, alt))
    c = (math.sin(de) - math.sin(al) * math.sin(la)) / (math.cos(al) * math.cos(la))
    return 360 - math.degrees(math.acos(max(-1, min(1, c))))


def compute():
    R = rings()
    home = next(x for x in R if inside((0, 0), x[3]))
    d0, q0, tan = nearest_on(home[3])
    # the bench stands on the esplanade at the shoreline point nearest the pin and looks straight out across the water
    n = (q0[0], q0[1]) if d0 > 1 else (-tan[1], tan[0])
    eye = (q0[0] * (1 - 4 / max(d0, 4)), q0[1] * (1 - 4 / max(d0, 4)))   # 4 m back from the water's edge
    # the shore's direction over 150 m either side of the bench (one segment would be noise)
    ring = home[3]; near = [p for p in ring if math.hypot(p[0] - q0[0], p[1] - q0[1]) < 150]
    a, b = near[0], near[-1]; shore = bearing(b[0] - a[0], b[1] - a[1]) % 180
    normal = (shore + 90) % 360
    if not (180 < normal < 360):
        normal = (normal + 180) % 360
    isl = next(x for x in R if inside(to_xy(*MARKS["octagon"]), x[3]))
    rows = []
    for k in range(int(230 * 2), int(375 * 2) + 1):   # bearings past north are kept unwrapped (361 = 1 deg), left to right in the view
        az = k / 2
        hits = []
        for code, name, boro, r in R:
            if r is home[3]:
                continue
            h = ray_hits(eye, az, r)
            if h:
                hits.append((h[0], h[-1], "island" if r is isl[3] else boro, code))
        hits.sort()
        rows.append((az, hits))
    # the bench looks straight across the river: at the nearest point of the far (Manhattan) shore
    far = [(next((h[0] for h in hits if h[2] == "Manhattan"), 1e9), az) for az, hits in rows]
    dmin = min(far)[0]; near_az = [az for d, az in far if d < dmin * 1.005]
    facing = sum(near_az) / len(near_az)
    return dict(home=home, d0=d0, q0=q0, eye=eye, shore=shore, normal=normal, facing=facing, rows=rows, isl=isl)


def spans(rows, pred):
    """bearing spans where the first land that satisfies pred is seen, with its nearest and farthest shore distance"""
    out, cur = [], None
    for az, hits in rows:
        h = next((x for x in hits if pred(x)), None)
        if h:
            if cur is None:
                cur = [az, az, h[0], h[0]]
            cur[1] = az; cur[2] = min(cur[2], h[0]); cur[3] = max(cur[3], h[0])
        elif cur:
            out.append(cur); cur = None
    if cur:
        out.append(cur)
    return out


def view():
    c = compute(); rows = c["rows"]
    isl = spans(rows, lambda h: h[2] == "island")[0]
    # every 2.5 degrees: [bearing, metres to the island's shore (0: none), metres to Manhattan's shore (0: none)]
    prof = []
    for az, hits in rows:
        if az % 2.5:
            continue
        i = next((h for h in hits if h[2] == "island"), None); m = next((h for h in hits if h[2] == "Manhattan"), None)
        prof.append([az, round(i[0]) if i else 0, round(m[0]) if m else 0])
    marks = {}
    for k, ll in list(MARKS.items()) + list(OUTSIDE.items()):
        x, y = to_xy(*ll); x -= c["eye"][0]; y -= c["eye"][1]
        b = bearing(x, y); marks[k] = [round(b + (360 if b < 180 else 0), 1), round(math.hypot(x, y))]
    c["allmarks"] = marks; marks = {k: marks[k] for k in MARKS}
    return c, {
        "at": [round(PIN[0] + c["eye"][0] / (math.cos(math.radians(PIN[1])) * math.pi / 180 * R_EARTH), 5), round(PIN[1] + c["eye"][1] / (math.pi / 180 * R_EARTH), 5)],
        "facing": AXIS, "island": [isl[0], isl[1], round(isl[2])],
        "sun": [round(sun_az(a), 1) for a in (8, 4, 0, -4)], "sunWinter": [round(sun_az(a, SUN_DECL_WINTER), 1) for a in (8, 4, 0, -4)],
        "marks": marks, "prof": prof,
    }


def main():
    c, V = view()
    js = "const VIEW = " + json.dumps(V, separators=(",", ":")) + ";"
    if "--check" in sys.argv:
        src = open(os.path.join(ROOT, "web/js/egg.js")).read()
        ok = js in src
        print("VIEW in web/js/egg.js is", "current" if ok else "OUT OF DATE")
        sys.exit(0 if ok else 1)
    lon = PIN[0] + c["eye"][0] / (math.cos(math.radians(PIN[1])) * math.pi / 180 * R_EARTH); lat = PIN[1] + c["eye"][1] / (math.pi / 180 * R_EARTH)
    print(f"pin {PIN[1]} N {-PIN[0]} W lies in {c['home'][0]} {c['home'][1]} ({c['home'][2]}), {c['d0']:.0f} m from its shoreline")
    rx, ry = to_xy(*PIN_ROUGH)
    print(f"(the rough coordinate {PIN_ROUGH[1]} N {-PIN_ROUGH[0]} W is {math.hypot(rx, ry):.0f} m away, {nearest_on(c['home'][3], (rx, ry))[0]:.0f} m inland)")
    print(f"bench (4 m back from the water's edge): {lat:.5f} N {-lon:.5f} W; the shore runs {c['shore']:.0f} deg (normal {c['normal']:.0f}); straight across the river is {c['facing']:.0f} deg")
    print("\nwhat lies across the water, by bearing (first shore met, metres):")
    print("  bearing  island  Manhattan")
    for az, i, m in V["prof"]:
        print(f"  {az % 360:6.1f}  {i or '-':>6}  {m or '-':>9}")
    print("\nlandmarks (bearing, metres):")
    for k, (b, d) in c["allmarks"].items():
        print(f"  {k:15s} {b % 360:6.1f}  {d:5d}   apparent height of 10 m there: {math.degrees(math.atan2(10, d)):.2f} deg")
    print(f"\nwinter sun (declination {SUN_DECL_WINTER} deg): azimuth {V['sunWinter'][0]} at 8 deg up, {V['sunWinter'][2]} on the horizon")
    print(f"sun (declination {SUN_DECL} deg): azimuth {V['sun'][0]} at 8 deg up, {V['sun'][1]} at 4 deg, {V['sun'][2]} on the horizon, {V['sun'][3]} at 4 deg below")
    print("\n" + js)


if __name__ == "__main__":
    main()
