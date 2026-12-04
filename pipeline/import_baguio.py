#!/usr/bin/env python3
"""Cut the full-resolution boundaries the Baguio game needs out of the national PSGC shapefiles:

  data/raw/faeldon/psgc2026q3_full/baguio_barangays.geojson   the 129 barangays of the City of Baguio
  data/raw/faeldon/psgc2026q3_full/baguio_area_municities.geojson   every city/municipality within 0.12 deg of it

Source: faeldon/philippines-psgc-shapefiles release v1.0.1 (PSGC 3Q 2026; built from the NAMRIA/PSA
boundaries published by OCHA, 2023-11-06, matched to the PSA's PSGC): PH_Adm4_BgySubMuns.shp.zip and
PH_Adm3_MuniCities.shp.zip, unzipped into one directory. The zips' SHA-256 (from the release's
SHA256SUMS) are checked when the zips are still beside the unzipped files.

The philippines-json-maps "hires" files used for provinces and Metro Manila keep 10% of the vertices,
which leaves a small barangay with 5-10 corners; the game draws Baguio from the unsimplified shapes.

Coordinates are converted from WGS 84 / UTM zone 51N (EPSG:32651) to longitude/latitude here.

With a second argument, the PSA's own list is cut out too (names, codes and 2024 census counts):

  data/raw/psa/psgc_2026q3_baguio.csv   the City of Baguio and its barangays from the PSGC 3Q 2026 publication
                                         (the PSA spreadsheet as CSV: data/psgc/2026-3q/psgc.csv in the same repository)

Usage: python3 pipeline/import_baguio.py /path/to/dir/with/PH_Adm4_BgySubMuns.{shp,shx,dbf} [/path/to/psgc.csv]
"""
import hashlib, json, math, os, struct, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "raw", "faeldon", "psgc2026q3_full")
SHA = {"PH_Adm4_BgySubMuns.shp.zip": "0c1627035e1bef618a7f57ca96bc93822710aef03aa0c273a922f3b7cd3b198a",
       "PH_Adm3_MuniCities.shp.zip": "911d025e6da37e55d9cf04c872b1acaf9a6302487a3f0c0fb68d683d9bc982b3"}
BAGUIO = "1430300000"
MARGIN = 0.12    # degrees around the city for the surrounding towns
SRC = "faeldon/philippines-psgc-shapefiles v1.0.1 (PSGC 3Q 2026): "


def utm51n(e, n):
    """WGS 84 / UTM zone 51N -> lon, lat (Karney/Krueger series, sub-millimetre)."""
    a, f = 6378137.0, 1 / 298.257223563
    k0, lon0 = 0.9996, math.radians(123.0)
    n3 = f / (2 - f)
    A = a / (1 + n3) * (1 + n3 ** 2 / 4 + n3 ** 4 / 64)
    b1 = n3 / 2 - 2 * n3 ** 2 / 3 + 37 * n3 ** 3 / 96
    b2 = n3 ** 2 / 48 + n3 ** 3 / 15
    b3 = 17 * n3 ** 3 / 480
    d1 = 2 * n3 - 2 * n3 ** 2 / 3 - 2 * n3 ** 3
    d2 = 7 * n3 ** 2 / 3 - 8 * n3 ** 3 / 5
    d3 = 56 * n3 ** 3 / 15
    xi, eta = n / (k0 * A), (e - 500000.0) / (k0 * A)
    xi1 = xi - sum(b * math.sin(2 * j * xi) * math.cosh(2 * j * eta) for j, b in ((1, b1), (2, b2), (3, b3)))
    eta1 = eta - sum(b * math.cos(2 * j * xi) * math.sinh(2 * j * eta) for j, b in ((1, b1), (2, b2), (3, b3)))
    chi = math.asin(math.sin(xi1) / math.cosh(eta1))
    lat = chi + sum(d * math.sin(2 * j * chi) for j, d in ((1, d1), (2, d2), (3, d3)))
    lon = lon0 + math.atan2(math.sinh(eta1), math.cos(xi1))
    return math.degrees(lon), math.degrees(lat)


def read_dbf(path):
    b = open(path, "rb").read()
    n, hlen, rlen = struct.unpack("<IHH", b[4:12])
    fields, off = [], 32
    while b[off] != 0x0D:
        fields.append((b[off:off + 11].split(b"\0")[0].decode(), b[off + 16])); off += 32
    recs = []
    for i in range(n):
        r, pos, d = b[hlen + i * rlen: hlen + (i + 1) * rlen], 1, {}
        for name, ln in fields:
            d[name] = r[pos:pos + ln].decode("utf-8", "replace").strip(); pos += ln
        recs.append(d)
    return recs


def ring_area(r):
    return sum(r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1] for i in range(len(r) - 1)) / 2


def in_ring(x, y, r):
    ins, j = False, len(r) - 1
    for i in range(len(r)):
        (xi, yi), (xj, yj) = r[i], r[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            ins = not ins
        j = i
    return ins


class Shp:
    def __init__(self, base):
        self.f = open(base + ".shp", "rb")
        x = open(base + ".shx", "rb").read()
        self.idx = [struct.unpack(">ii", x[100 + 8 * i:108 + 8 * i]) for i in range((len(x) - 100) // 8)]

    def bbox(self, i):
        self.f.seek(self.idx[i][0] * 2 + 8)
        c = self.f.read(36)
        return None if struct.unpack("<i", c[:4])[0] == 0 else struct.unpack("<4d", c[4:36])

    def polygons(self, i):
        """[[outer, hole, ...], ...] in lon/lat, outer rings counter-clockwise."""
        off, ln = self.idx[i]
        self.f.seek(off * 2 + 8)
        c = self.f.read(ln * 2)
        st = struct.unpack("<i", c[:4])[0]
        if st != 5:
            raise SystemExit(f"record {i}: shape type {st}, expected polygon")
        npart, npt = struct.unpack("<ii", c[36:44])
        parts = list(struct.unpack(f"<{npart}i", c[44:44 + 4 * npart])) + [npt]
        pts = struct.unpack(f"<{2 * npt}d", c[44 + 4 * npart:44 + 4 * npart + 16 * npt])
        rings = [[pts[2 * k:2 * k + 2] for k in range(parts[q], parts[q + 1])] for q in range(npart)]
        outers = [[r] for r in rings if ring_area(r) < 0]      # shapefile: outer rings clockwise
        for r in rings:
            if ring_area(r) >= 0:
                host = next((po for po in outers if in_ring(r[0][0], r[0][1], po[0])), None)
                (host.append(r) if host else outers.append([r[::-1]]))
        ll = lambda r: [[round(v, 7) for v in utm51n(x, y)] for x, y in r]
        return [[ll(po[0][::-1])] + [ll(h) for h in po[1:]] for po in outers]


def feature(props, polys):
    return {"type": "Feature", "properties": props,
            "geometry": {"type": "MultiPolygon", "coordinates": polys}}


def main():
    d = sys.argv[1]
    for z, want in SHA.items():
        p = os.path.join(d, z) if os.path.exists(os.path.join(d, z)) else os.path.join(os.path.dirname(d.rstrip("/")), z)
        if os.path.exists(p):
            got = hashlib.sha256(open(p, "rb").read()).hexdigest()
            if got != want:
                raise SystemExit(f"{z}: sha256 {got}, expected {want}")
            print("checked", z)
        else:
            print("not checked (zip not found):", z)
    os.makedirs(OUT, exist_ok=True)
    keep4 = ["adm1_psgc", "adm2_psgc", "adm3_psgc", "adm4_psgc", "adm4_en", "geo_level", "geom_src"]
    keep3 = ["adm1_psgc", "adm2_psgc", "adm3_psgc", "adm3_en", "geo_level"]
    # barangays
    recs = read_dbf(os.path.join(d, "PH_Adm4_BgySubMuns.dbf"))
    shp = Shp(os.path.join(d, "PH_Adm4_BgySubMuns"))
    if len(recs) != len(shp.idx):
        raise SystemExit("barangays: geometry and attribute counts differ")
    feats = [feature({k: r.get(k, "") for k in keep4}, shp.polygons(i)) for i, r in enumerate(recs) if r["adm3_psgc"] == BAGUIO]
    feats.sort(key=lambda f: f["properties"]["adm4_psgc"])
    if len(feats) != 129:
        raise SystemExit(f"barangays: {len(feats)} of the City of Baguio, expected 129")
    xs = [p[0] for f in feats for poly in f["geometry"]["coordinates"] for p in poly[0]]
    ys = [p[1] for f in feats for poly in f["geometry"]["coordinates"] for p in poly[0]]
    bb = [min(xs) - MARGIN, min(ys) - MARGIN, max(xs) + MARGIN, max(ys) + MARGIN]
    out = {}
    p = os.path.join(OUT, "baguio_barangays.geojson")
    json.dump({"type": "FeatureCollection", "features": feats}, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    out[p] = SRC + "PH_Adm4_BgySubMuns.shp.zip, the 129 barangays with adm3_psgc 1430300000, unsimplified, EPSG:32651 converted to longitude/latitude"
    print(len(feats), "barangays,", sum(len(r) for f in feats for poly in f["geometry"]["coordinates"] for r in poly), "vertices")
    # cities and municipalities around
    recs = read_dbf(os.path.join(d, "PH_Adm3_MuniCities.dbf"))
    shp = Shp(os.path.join(d, "PH_Adm3_MuniCities"))
    if len(recs) != len(shp.idx):
        raise SystemExit("municipalities: geometry and attribute counts differ")
    feats = []
    for i, r in enumerate(recs):
        b = shp.bbox(i)
        if not b:
            continue
        x0, y0 = utm51n(b[0], b[1]); x1, y1 = utm51n(b[2], b[3])
        if x1 < bb[0] - 0.02 or x0 > bb[2] + 0.02 or y1 < bb[1] - 0.02 or y0 > bb[3] + 0.02:
            continue
        feats.append(feature({k: r.get(k, "") for k in keep3}, shp.polygons(i)))
    feats.sort(key=lambda f: f["properties"]["adm3_psgc"])
    if not any(f["properties"]["adm3_psgc"] == BAGUIO for f in feats):
        raise SystemExit("municipalities: the City of Baguio is missing")
    p = os.path.join(OUT, "baguio_area_municities.geojson")
    json.dump({"type": "FeatureCollection", "features": feats}, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    out[p] = SRC + f"PH_Adm3_MuniCities.shp.zip, the cities and municipalities within {MARGIN} deg of the City of Baguio, unsimplified, EPSG:32651 converted to longitude/latitude"
    print(len(feats), "cities and municipalities,", sum(len(r) for f in feats for poly in f["geometry"]["coordinates"] for r in poly), "vertices")
    if len(sys.argv) > 2:
        import csv
        rows = list(csv.reader(open(sys.argv[2], encoding="utf-8-sig")))
        col = {h.replace("\n", " ").strip(): i for i, h in enumerate(rows[0])}
        want = [("10-digit PSGC", "psgc"), ("Name", "name"), ("Geographic Level", "level"), ("Old names", "old_names"), ("2024 Population", "pop_2024")]
        mine = [r for r in rows[1:] if r[col["10-digit PSGC"]].startswith(BAGUIO[:5])]
        if len(mine) != 130 or mine[0][col["Name"]] != "City of Baguio":
            raise SystemExit(f"PSGC list: {len(mine)} rows for the City of Baguio, expected the city and 129 barangays")
        os.makedirs(os.path.join(ROOT, "data", "raw", "psa"), exist_ok=True)
        p = os.path.join(ROOT, "data", "raw", "psa", "psgc_2026q3_baguio.csv")
        with open(p, "w", encoding="utf-8", newline="") as fh:
            w = csv.writer(fh, lineterminator="\n")
            w.writerow([b for _, b in want])
            for r in mine:
                w.writerow([r[col[a]].replace(",", "") if b == "pop_2024" else r[col[a]].strip() for a, b in want])
        out[p] = "Philippine Statistics Authority, Philippine Standard Geographic Code, 3Q 2026 publication (with 2024 Census of Population counts), rows of the City of Baguio; via faeldon/philippines-psgc-shapefiles data/psgc/2026-3q/psgc.csv"
        print(len(mine) - 1, "PSGC rows, city total", mine[0][col["2024 Population"]])
    man = os.path.join(ROOT, "data", "raw", "SOURCES.json")
    cur = json.load(open(man)) if os.path.exists(man) else {}
    for p, desc in out.items():
        cur[os.path.relpath(p, os.path.join(ROOT, "data", "raw"))] = {
            "source": desc, "sha256": hashlib.sha256(open(p, "rb").read()).hexdigest(), "bytes": os.path.getsize(p), "staged": time.strftime("%Y-%m-%d")}
    json.dump(cur, open(man, "w"), indent=1, sort_keys=True)


if __name__ == "__main__":
    main()
