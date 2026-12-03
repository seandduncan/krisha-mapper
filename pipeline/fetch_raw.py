#!/usr/bin/env python3
"""Download every raw source the game and its verification need into data/raw/.

Each file is recorded in data/raw/PROVENANCE.json with its URL, size, SHA-256 and
fetch time. Optional sources may fail without stopping the run; required ones may not.
"""
import hashlib, json, os, sys, time, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "data", "raw")
UA = {"User-Agent": "krisha-mapper-data-pipeline/1.0 (github.com/seandduncan/krisha-mapper)"}

AM_CDNJS = "https://cdnjs.cloudflare.com/ajax/libs/amcharts5/5.20.8/geodata/"
AM_NPM = "https://cdn.jsdelivr.net/npm/@amcharts/amcharts5-geodata@5.1.4/"
NE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/"

# (local name, [candidate urls], required)
SOURCES = [
    # Game geometry (amCharts geodata, derived from Natural Earth / public-domain sources)
    ("amcharts/worldLow.json", [AM_NPM + "json/worldLow.json", AM_CDNJS + "worldLow.js"], True),
    ("amcharts/worldHigh.json", [AM_NPM + "json/worldHigh.json"], False),
    ("amcharts/usaLow.json", [AM_NPM + "json/usaLow.json", AM_CDNJS + "usaLow.js"], True),
    ("amcharts/nyLow.json", [AM_NPM + "json/region/usa/nyLow.json", AM_CDNJS + "region/usa/nyLow.js"], True),
    ("amcharts/nyHigh.json", [AM_NPM + "json/region/usa/nyHigh.json"], False),
    ("amcharts/njLow.json", [AM_NPM + "json/region/usa/njLow.json", AM_CDNJS + "region/usa/njLow.js"], False),
    ("amcharts/philippinesLow.json", [AM_NPM + "json/philippinesLow.json", AM_CDNJS + "philippinesLow.js"], True),
    ("amcharts/philippinesHigh.json", [AM_NPM + "json/philippinesHigh.json"], False),
    # Independent second sources for verification (Natural Earth)
    ("naturalearth/ne_50m_admin_0_countries.geojson", [NE + "ne_50m_admin_0_countries.geojson"], True),
    ("naturalearth/ne_10m_admin_0_countries.geojson", [NE + "ne_10m_admin_0_countries.geojson"], False),
    ("naturalearth/ne_50m_admin_1_states_provinces.geojson", [NE + "ne_50m_admin_1_states_provinces.geojson"], True),
    ("naturalearth/ne_10m_populated_places_simple.geojson", [NE + "ne_10m_populated_places_simple.geojson"], True),
    # NYC: Department of City Planning 2020 Neighborhood Tabulation Areas (NYC Open Data)
    ("nyc/nta2020.geojson", ["https://data.cityofnewyork.us/resource/9nt8-h7nd.geojson?$limit=1000"], True),
    ("nyc/boroughs.geojson", ["https://data.cityofnewyork.us/resource/gthc-hcne.geojson?$limit=10"], False),
    # US Census county list (names + FIPS) for New York
    ("census/ny_counties.txt", ["https://www2.census.gov/geo/docs/reference/codes2020/cou/st36_ny_cou2020.txt"], False),
]

FAELDON_API = "https://api.github.com/repos/faeldon/philippines-json-maps/contents/"
FAELDON_RAW = "https://raw.githubusercontent.com/faeldon/philippines-json-maps/master/"


def get(url, tries=3):
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=120) as r:
                return r.read()
        except Exception as e:  # noqa
            last = e
            time.sleep(2 + i * 3)
    raise last


def amcharts_js_to_json(data):
    """cdnjs script builds look like `...am5geodata_x = {...}`; pull out the object."""
    s = data.decode("utf-8")
    i = s.find("{")
    j = s.rfind("}")
    return json.dumps(json.loads(s[i:j + 1])).encode()


def save(rel, data, url, prov):
    path = os.path.join(RAW, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(data)
    prov[rel] = {"url": url, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(),
                 "fetched": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())}
    print(f"  ok  {rel}  {len(data):,} bytes  <- {url}")


def faeldon(prov):
    """Metro Manila (NCR) city/municipality shapes and province shapes from faeldon/philippines-json-maps."""
    found = {}
    for d in ["2023/geojson/provdists/medres", "2023/geojson/provdists/lowres",
              "2023/geojson/municities/medres", "2023/geojson/municities/lowres"]:
        try:
            items = json.loads(get(FAELDON_API + d))
        except Exception as e:
            print(f"  --  list {d}: {e}")
            continue
        names = [it["name"] for it in items if isinstance(it, dict)]
        print(f"  ..  {d}: {len(names)} files, sample {names[:3]}")
        ncr = [n for n in names if "-13" in n and n.endswith(".json")]
        if ncr and "ncr" not in found:
            found["ncr"] = (d, ncr)
    if "ncr" in found:
        d, files = found["ncr"]
        for n in files:
            try:
                save(f"faeldon/ncr/{n}", get(FAELDON_RAW + d + "/" + n), FAELDON_RAW + d + "/" + n, prov)
            except Exception as e:
                print(f"  --  {n}: {e}")
    for d in ["2023/geojson/country/lowres", "2023/geojson/country/medres"]:
        try:
            items = json.loads(get(FAELDON_API + d))
            for it in items:
                if "provinces" in it["name"]:
                    save(f"faeldon/{it['name']}", get(FAELDON_RAW + d + "/" + it["name"]), FAELDON_RAW + d + "/" + it["name"], prov)
            break
        except Exception as e:
            print(f"  --  list {d}: {e}")


def main():
    os.makedirs(RAW, exist_ok=True)
    prov = {}
    failed = []
    for rel, urls, required in SOURCES:
        ok = False
        for u in urls:
            try:
                data = get(u)
                if rel.startswith("amcharts/") and u.endswith(".js"):
                    data = amcharts_js_to_json(data)
                json.loads(data) if rel.endswith((".json", ".geojson")) else None
                save(rel, data, u, prov)
                ok = True
                break
            except Exception as e:
                print(f"  --  {rel} <- {u}: {e}")
        if not ok and required:
            failed.append(rel)
    faeldon(prov)
    with open(os.path.join(RAW, "PROVENANCE.json"), "w") as f:
        json.dump(prov, f, indent=1, sort_keys=True)
    if failed:
        print("REQUIRED SOURCES FAILED:", failed)
        sys.exit(1)


if __name__ == "__main__":
    main()
