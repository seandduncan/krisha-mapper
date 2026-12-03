#!/usr/bin/env python3
"""Download data the cloud workspace could not reach (standard library only). Run on a Mac:
    python3 pipeline/fetch_extra.py
Then rebuild (pip3 install numpy scipy pillow; python3 pipeline/build.py; python3 pipeline/verify.py).
"""
import hashlib, json, os, time, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCES = {
    # NYC Landmarks Preservation Commission historic districts (NYC Open Data skyk-mpzq)
    "nyc/historic_districts.geojson": "https://data.cityofnewyork.us/api/v3/views/skyk-mpzq/query.geojson?accessType=DOWNLOAD",
}
prov_path = os.path.join(ROOT, "data", "raw", "PROVENANCE.json")
prov = json.load(open(prov_path)) if os.path.exists(prov_path) else {}
for rel, url in SOURCES.items():
    req = urllib.request.Request(url, headers={"User-Agent": "krisha-mapper/1.0"})
    data = urllib.request.urlopen(req, timeout=120).read()
    json.loads(data)
    path = os.path.join(ROOT, "data", "raw", rel); os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, "wb").write(data)
    prov[rel] = {"url": url, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(), "fetched": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())}
    print("saved", rel, len(data), "bytes")
json.dump(prov, open(prov_path, "w"), indent=1, sort_keys=True)
