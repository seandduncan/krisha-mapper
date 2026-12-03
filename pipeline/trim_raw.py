#!/usr/bin/env python3
"""Shrink the large Natural Earth files to the parts the build and verification actually use."""
import json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NE = os.path.join(ROOT, "data", "raw", "naturalearth")

def rw(name, keep, props):
    p = os.path.join(NE, name); g = json.load(open(p, encoding="utf-8"))
    g["features"] = [{"type": "Feature", "properties": {k: f["properties"].get(k) for k in props}, "geometry": f["geometry"]}
                     for f in g["features"] if keep(f)]
    json.dump(g, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(name, len(g["features"]), os.path.getsize(p) // 1024, "KB")

def area(f):
    g = f["geometry"]; ps = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
    return sum(abs(sum(r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1] for i in range(len(r) - 1))) / 2 for p in ps for r in p[:1])

rw("ne_10m_admin_1_states_provinces.geojson", lambda f: f["properties"].get("adm0_a3") in ("USA", "CAN", "PHL"),
   ["name", "postal", "adm0_a3", "iso_3166_2", "wikidataid"])
rw("ne_50m_admin_1_states_provinces.geojson", lambda f: f["properties"].get("adm0_a3") in ("USA", "CAN", "PHL"),
   ["name", "postal", "adm0_a3", "iso_3166_2"])
rw("ne_10m_admin_0_countries.geojson", lambda f: area(f) < 3, ["ADMIN", "NAME", "NAME_EN", "ISO_A2", "ISO_A2_EH", "ADM0_A3", "SOV_A3", "WIKIDATAID"])
rw("ne_10m_populated_places_simple.geojson", lambda f: True, ["name", "adm0name", "adm1name", "adm0cap", "featurecla", "iso_a2", "adm0_a3", "wikidataid"])
rw("ne_10m_lakes.geojson", lambda f: True, ["name", "scalerank"])
