#!/usr/bin/env python3
"""Wikipedia titles for subway station complexes.

Source: data/raw/subway/wikipedia_list_scrape_subway-party.json - the station-name link targets of the
en.wikipedia article "List of New York City Subway stations", fetched through the Wikipedia REST API by the
subway-party project (MIT; commit 3bc1a9cb, 2026-09-19). The list keeps one row per station NAME, so
stations that share a name with another station are often missing.

A complex gets a title only when it is unambiguous:
  * the Wikipedia row's name normalises to the station's MTA name (same normaliser as the game), AND
  * the row's line is one of the Wikipedia lines that the station's MTA "Line" corresponds to, AND
  * every station of the complex that matched points to the SAME title.
Everything else is left without a title and listed in reports/subway_build.json ("wiki_missing").

These titles are link targets in Wikipedia's own list, not API-resolved titles; the app still checks each
summary at runtime (not a disambiguation page, coordinates within ~1 km of the station) before showing it.
"""
import json, os, re, unicodedata

AB = {"st": "street", "sts": "streets", "av": "avenue", "ave": "avenue", "avs": "avenues", "aves": "avenues", "sq": "square",
      "pkwy": "parkway", "pky": "parkway", "blvd": "boulevard", "hts": "heights", "pl": "place", "rd": "road", "ctr": "center",
      "centre": "center", "jct": "junction", "tpke": "turnpike", "hwy": "highway", "ft": "fort", "mt": "mount", "wash": "washington",
      "n": "north", "s": "south", "e": "east", "w": "west", "gdns": "gardens", "univ": "university", "coll": "college", "hosp": "hospital"}
NUMW = {"first": 1, "second": 2, "third": 3, "fourth": 4, "fifth": 5, "sixth": 6, "seventh": 7, "eighth": 8, "ninth": 9, "tenth": 10,
        "eleventh": 11, "twelfth": 12}
DROP = {"the", "and", "of", "station", "stop", "train", "subway"}


def norm(x):
    """Python twin of norm() in web/js/subway.js (keep in sync)."""
    s = unicodedata.normalize("NFD", str(x))
    s = "".join(c for c in s if not unicodedata.combining(c)).lower().replace("&", " and ")
    s = re.sub(r"['’.]", "", s)
    raw = [w for w in re.split(r"[^a-z0-9]+", s) if w]
    t = []
    for i, w in enumerate(raw):
        m = re.match(r"^(\d+)(st|nd|rd|th)$", w)
        if m:
            w = m.group(1)
        elif w in NUMW:
            w = str(NUMW[w])
        elif w == "st" and i == 0:
            w = "saint"
        elif w in AB:
            w = AB[w]
        if w not in DROP:
            t.append(w)
    if len(t) > 1 and re.match(r"^streets?$", t[-1]) and re.match(r"^\d+$", t[-2]):
        t.pop()
    return "".join(t)


# MTA "Line" (stations dataset) -> Wikipedia line article names it covers
LINES = {
    "4th Av": ["Fourth Avenue Line"], "63rd St": ["63rd Street Line"], "6th Av - Culver": ["Sixth Avenue Line", "Culver Line"],
    "8th Av - Fulton St": ["Eighth Avenue Line", "Fulton Street Line"], "Astoria": ["Astoria Line"],
    "Broadway - 7Av": ["Broadway–Seventh Avenue Line"], "Broadway - Brighton": ["Broadway Line", "Brighton Line"],
    "Broadway": ["Broadway Line"], "Canarsie": ["Canarsie Line"], "Clark St": ["Broadway–Seventh Avenue Line"],
    "Concourse": ["Concourse Line"], "Crosstown": ["Crosstown Line"], "Dyre Av": ["Dyre Avenue Line"],
    "Eastern Pky": ["Eastern Parkway Line"], "Flushing": ["Flushing Line"], "Franklin Shuttle": ["Franklin Avenue Line"],
    "Jamaica": ["Jamaica Line", "Nassau Street Line"], "Jerome Av": ["Jerome Avenue Line"],
    "Lenox - White Plains Rd": ["Lenox Avenue Line", "White Plains Road Line"], "Lexington - Shuttle": ["42nd Street Line", "Lexington Avenue Line"],
    "Lexington Av": ["Lexington Avenue Line"], "Liberty Av": ["Fulton Street Line"], "Manhattan Bridge": ["Fourth Avenue Line", "Brighton Line"],
    "Myrtle Av": ["Myrtle Avenue Line"], "Nostrand": ["Nostrand Avenue Line"], "Pelham": ["Pelham Line"],
    "Queens - Archer": ["Archer Avenue Line"], "Queens Blvd": ["Queens Boulevard Line"], "Rockaway": ["Rockaway Line"],
    "Sea Beach / West End / Culver / Brighton": ["Sea Beach Line", "West End Line", "Culver Line", "Brighton Line"],
    "Sea Beach": ["Sea Beach Line"], "Second Av": ["Second Avenue Line"], "West End": ["West End Line"], "Staten Island": [],
}


def titles(raw_dir, stations, complexes):
    """stations: GTFS stop id -> MTA row; complexes: complex id -> list of stop ids. Returns ({cid: title}, report)."""
    rows = [r for r in json.load(open(os.path.join(raw_dir, "wikipedia_list_scrape_subway-party.json"), encoding="utf-8")) if r["system"] == "nyc" and r.get("wiki")]
    by = {}
    for r in rows:
        by.setdefault(norm(r["name"]), []).append(r)
    out, miss, amb = {}, [], []
    for cid, ids in complexes.items():
        got = set()
        for i in ids:
            s = stations[i]
            wl = LINES.get(s["Line"], [])
            cands = [r for r in by.get(norm(s["Stop Name"]), []) if any(w in r["line"] for w in wl)]
            if len(cands) == 1:
                got.add(cands[0]["wiki"].replace("_", " "))
            elif len(cands) > 1:
                amb.append((cid, s["Stop Name"], [c["wiki"] for c in cands]))
        if len(got) == 1:
            out[cid] = got.pop()
        else:
            miss.append((cid, [stations[i]["Stop Name"] + " (" + stations[i]["Line"] + ")" for i in ids], sorted(got)))
    return out, {"wiki_titled": len(out), "wiki_missing": miss, "wiki_ambiguous_rows": amb}
