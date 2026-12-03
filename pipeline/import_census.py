#!/usr/bin/env python3
"""Convert the Census 2023 cartographic boundary counties (1:500,000) shapefile into the GeoJSON the
build uses: data/raw/census/cb_2023_counties_500k_nyregion.geojson (NY, NJ, PA, CT, MA, VT).

Source: U.S. Census Bureau, cb_2023_us_county_500k (public domain). census.gov returns 403 here,
so the file was taken from the censusdis/shapefile-cache GitHub repository (Git LFS object
sha256 b1e70f56324d8f6fdc2a3d6c8c114bb5424bae7a86e029a647ccbdddf581ecdb, which is checked below).

Usage: python3 pipeline/import_census.py /path/to/dir/with/cb_2023_us_county_500k.{shp,dbf}
"""
import hashlib, json, os, struct, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "raw", "census", "cb_2023_counties_500k_nyregion.geojson")
SHA = "b1e70f56324d8f6fdc2a3d6c8c114bb5424bae7a86e029a647ccbdddf581ecdb"
STATES = {"36", "34", "42", "09", "25", "50"}


def read_dbf(path):
    b = open(path, "rb").read()
    n, hlen, rlen = struct.unpack("<IHH", b[4:12])
    fields = []
    off = 32
    while b[off] != 0x0D:
        name = b[off:off + 11].split(b"\0")[0].decode()
        fields.append((name, b[off + 16]))
        off += 32
    recs = []
    for i in range(n):
        r = b[hlen + i * rlen: hlen + (i + 1) * rlen]
        pos = 1
        d = {}
        for name, ln in fields:
            d[name] = r[pos:pos + ln].decode("utf-8", "replace").strip()
            pos += ln
        recs.append(d)
    return recs


def ring_area(r):
    return sum(r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1] for i in range(len(r) - 1)) / 2


def in_ring(x, y, r):
    ins = False
    j = len(r) - 1
    for i in range(len(r)):
        xi, yi = r[i]; xj, yj = r[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            ins = not ins
        j = i
    return ins


def read_shp(path):
    b = open(path, "rb").read()
    off = 100
    shapes = []
    while off < len(b):
        _, clen = struct.unpack(">ii", b[off:off + 8])
        off += 8
        st = struct.unpack("<i", b[off:off + 4])[0]
        if st == 5:
            npart, npt = struct.unpack("<ii", b[off + 36:off + 44])
            idx = list(struct.unpack("<%di" % npart, b[off + 44:off + 44 + 4 * npart]))
            p0 = off + 44 + 4 * npart
            pts = struct.unpack("<%dd" % (2 * npt), b[p0:p0 + 16 * npt])
            pts = [[round(pts[2 * k], 7), round(pts[2 * k + 1], 7)] for k in range(npt)]
            rings = [pts[a:bb] for a, bb in zip(idx, idx[1:] + [npt])]
            outers, holes = [], []
            for r in rings:
                (outers if ring_area(r) < 0 else holes).append(r)  # shapefile outers are clockwise
            polys = [[o[::-1]] for o in outers]
            for h in holes:
                for p in polys:
                    if in_ring(h[0][0], h[0][1], p[0]):
                        p.append(h[::-1])
                        break
            shapes.append(polys)
        else:
            shapes.append([])
        off += clen * 2
    return shapes


def main(d):
    shp = os.path.join(d, "cb_2023_us_county_500k.shp")
    got = hashlib.sha256(open(shp, "rb").read()).hexdigest()
    if got != SHA:
        raise SystemExit(f"unexpected shapefile checksum {got}")
    recs = read_dbf(os.path.join(d, "cb_2023_us_county_500k.dbf"))
    shapes = read_shp(shp)
    feats = []
    for r, s in zip(recs, shapes):
        if r["STATEFP"] in STATES:
            feats.append({"type": "Feature", "id": r["GEOID"],
                          "properties": {"GEOID": r["GEOID"], "STATEFP": r["STATEFP"], "NAME": r["NAME"],
                                         "NAMELSAD": r["NAMELSAD"], "STUSPS": r.get("STUSPS", ""), "LSAD": r["LSAD"]},
                          "geometry": {"type": "MultiPolygon", "coordinates": s}})
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    json.dump({"type": "FeatureCollection", "source": "U.S. Census Bureau cb_2023_us_county_500k (via github.com/censusdis/shapefile-cache)",
               "sha256_shp": SHA, "converted": time.strftime("%Y-%m-%d"), "features": feats},
              open(OUT, "w"), separators=(",", ":"))
    print(len(feats), "counties ->", OUT, os.path.getsize(OUT) // 1024, "KB")


def areawater(d):
    """TIGER/Line 2020 AREAWATER (one shapefile per county) -> one GeoJSON of the larger water bodies
    (>= 0.05 km2). Used to cut rivers and bays out of Census counties, which legally include them."""
    import glob
    out = os.path.join(ROOT, "data", "raw", "census", "tl_2020_areawater_nycregion.geojson")
    feats, prov = [], {}
    for shp in sorted(glob.glob(os.path.join(d, "tl_2020_*_areawater.shp"))):
        code = os.path.basename(shp).split("_")[2]
        prov[os.path.basename(shp)] = hashlib.sha256(open(shp, "rb").read()).hexdigest()
        for polys in read_shp(shp):
            a = sum(abs(ring_area(p[0])) for p in polys) * 111.32 ** 2 * 0.76
            if a >= 0.05:
                feats.append({"type": "Feature", "properties": {"county": code, "km2": round(a, 3)},
                              "geometry": {"type": "MultiPolygon", "coordinates": [[[[round(x, 6), round(y, 6)] for x, y in r] for r in p] for p in polys]}})
    json.dump({"type": "FeatureCollection", "source": "U.S. Census Bureau TIGER/Line 2020 AREAWATER (via github.com/censusdis/shapefile-cache)",
               "sha256_shp": prov, "features": feats}, open(out, "w"), separators=(",", ":"))
    print(len(feats), "water polygons ->", out, os.path.getsize(out) // 1024, "KB")


if __name__ == "__main__":
    if len(sys.argv) > 2 and sys.argv[1] == "--areawater":
        areawater(sys.argv[2])
    else:
        main(sys.argv[1] if len(sys.argv) > 1 else ".")
