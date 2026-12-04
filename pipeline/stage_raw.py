#!/usr/bin/env python3
"""Stage the second-generation raw sources into data/raw/ (run once; the build only reads data/raw).

Inputs (paths are arguments so nothing is fetched from inside this script):
  --ne DIR       a checkout of github.com/nvkelso/natural-earth-vector (v5.2.0-pre, geojson/)
  --psgc ZIP     faeldon/philippines-json-maps release v1.1.1 asset topojson-hires.zip
                 (https://github.com/faeldon/philippines-json-maps/releases/download/v1.1.1/topojson-hires.zip,
                 PSGC 3Q 2026, built from faeldon/philippines-psgc-shapefiles v1.0.1)
  --census DIR   directory with cb_2023_us_county_500k.{shp,dbf} (see import_census.py)
  --ne-units DIR a checkout of natural-earth-vector (v5.2.0-pre, commit ca96624) with
                 geojson/ne_10m_admin_0_map_units.geojson: only the United Kingdom's four map units
                 (England, Scotland, Wales, Northern Ireland) are staged; the world game draws them
                 instead of the single United Kingdom shape

Writes data/raw/SOURCES.json with the sha256 of every staged file.
"""
import argparse, hashlib, json, os, subprocess, sys, time, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "data", "raw")
NE_PROPS = ["ADMIN", "NAME", "NAME_EN", "ISO_A2", "ISO_A2_EH", "ADM0_A3", "SOV_A3", "TYPE", "WIKIDATAID", "CONTINENT", "REGION_UN", "SUBREGION"]
UK_UNITS = {"ENG", "SCT", "WLS", "NIR"}   # Natural Earth GU_A3 of the UK's constituent countries
DISPUTED_KEEP = {"Crimea", "Golan Heights", "Shebaa Farms", "W. Sahara"}


def sha(p):
    return hashlib.sha256(open(p, "rb").read()).hexdigest()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ne"); ap.add_argument("--psgc"); ap.add_argument("--census"); ap.add_argument("--ne-units")
    a = ap.parse_args()
    src = {}
    if a.ne:
        g = json.load(open(os.path.join(a.ne, "geojson", "ne_10m_admin_0_countries.geojson"), encoding="utf-8"))
        g["features"] = [{"type": "Feature", "properties": {k: f["properties"].get(k) for k in NE_PROPS}, "geometry": f["geometry"]}
                         for f in g["features"]]
        out = os.path.join(RAW, "naturalearth", "ne_10m_admin_0_countries.geojson")
        json.dump(g, open(out, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        src[out] = "Natural Earth 10m admin 0 countries v" + open(os.path.join(a.ne, "VERSION")).read().strip()
        d = json.load(open(os.path.join(a.ne, "geojson", "ne_10m_admin_0_disputed_areas.geojson"), encoding="utf-8"))
        d["features"] = [{"type": "Feature", "properties": {k: f["properties"].get(k) for k in ["BRK_NAME", "ADM0_A3", "NOTE_BRK", "SOVEREIGNT"]},
                          "geometry": f["geometry"]} for f in d["features"] if f["properties"].get("BRK_NAME") in DISPUTED_KEEP]
        out = os.path.join(RAW, "naturalearth", "ne_10m_admin_0_disputed_areas.geojson")
        json.dump(d, open(out, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        src[out] = "Natural Earth 10m admin 0 disputed areas (Crimea, Golan Heights, Shebaa Farms, W. Sahara only)"
    if a.ne_units:
        g = json.load(open(os.path.join(a.ne_units, "geojson", "ne_10m_admin_0_map_units.geojson"), encoding="utf-8"))
        keep = NE_PROPS + ["GU_A3", "GEOUNIT"]
        g["features"] = [{"type": "Feature", "properties": {k: f["properties"].get(k) for k in keep}, "geometry": f["geometry"]}
                         for f in g["features"] if f["properties"].get("GU_A3") in UK_UNITS]
        if len(g["features"]) != len(UK_UNITS):
            raise SystemExit("map units: expected the UK's 4 units, found %d" % len(g["features"]))
        out = os.path.join(RAW, "naturalearth", "ne_10m_admin_0_map_units_gb.geojson")
        json.dump(g, open(out, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        src[out] = ("Natural Earth 10m admin 0 map units v" + open(os.path.join(a.ne_units, "VERSION")).read().strip() +
                    " (commit ca96624): England, Scotland, Wales, Northern Ireland only")
    if a.psgc:
        z = zipfile.ZipFile(a.psgc)
        dst = os.path.join(RAW, "faeldon", "psgc2026q3_hires")
        os.makedirs(dst, exist_ok=True)
        for n in z.namelist():
            base = n.split("/")[-1]
            want = (n.startswith("topojson/country/") or n.startswith("topojson/regions/")
                    or (n.startswith("topojson/provdists/") and base.startswith("municities-provdist-13"))
                    or base in ("bgysubmuns-municity-1380300000.topo.0.1.json", "bgysubmuns-municity-1381500000.topo.0.1.json"))
            if want and base.endswith(".json"):
                sub = n.split("/")[1]
                os.makedirs(os.path.join(dst, sub), exist_ok=True)
                out = os.path.join(dst, sub, base)
                open(out, "wb").write(z.read(n))
                src[out] = "faeldon/philippines-json-maps v1.1.1 topojson-hires.zip (PSGC 3Q 2026): " + n
    if a.census:
        subprocess.check_call([sys.executable, os.path.join(ROOT, "pipeline", "import_census.py"), a.census])
        out = os.path.join(RAW, "census", "cb_2023_counties_500k_nyregion.geojson")
        src[out] = "U.S. Census Bureau cb_2023_us_county_500k (NY, NJ, PA, CT, MA, VT), via github.com/censusdis/shapefile-cache"
    man = os.path.join(RAW, "SOURCES.json")
    cur = json.load(open(man)) if os.path.exists(man) else {}
    for p, desc in src.items():
        cur[os.path.relpath(p, RAW)] = {"source": desc, "sha256": sha(p), "bytes": os.path.getsize(p),
                                        "staged": time.strftime("%Y-%m-%d")}
    json.dump(cur, open(man, "w"), indent=1, sort_keys=True)
    print(len(src), "files staged")


if __name__ == "__main__":
    main()
