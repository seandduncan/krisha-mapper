#!/usr/bin/env python3
"""Build the Learn-mode fact files (web/maps/facts_<game>.js) and bundle flags (web/flags/), offline,
from sources vendored in data/raw/facts/ (see SOURCES there):
  - mledoze/countries (ODbL): capital, area (km²), languages, currencies, region
  - World Bank SP.POP.TOTL via datasets/population (latest year, estimate)
  - flag-icons 4x3 SVGs (MIT) for countries; Wikimedia Commons state flags (public domain) via snpm/us-state-flags-svg
  - statehood dates: U.S. admission dates (public record), order of admission
Checks: every required place has an entry; populations/areas positive; flags exist and parse.
Rows that cannot be verified are left out (the app shows only what is here)."""
import json, os, re, csv, shutil, sys, xml.dom.minidom as md

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
RAW = os.path.join(ROOT, "data", "raw", "facts")
MAPS = os.path.join(ROOT, "web", "maps")
FLAGS = os.path.join(ROOT, "web", "flags")
FLAG_ICONS = os.environ.get("FLAG_ICONS", "/tmp/fi/flags/4x3")   # a clone of github.com/lipis/flag-icons


def feats(game):
    s = open(os.path.join(MAPS, game + ".js"), encoding="utf-8").read()
    d = json.loads(s[s.index("=", s.index('KM_DATA["%s"]' % game)) + 1:].rstrip().rstrip(";"))
    return [f for f in d["feats"] if f.get("req")]


def write(game, obj):
    with open(os.path.join(MAPS, "facts_%s.js" % game), "w", encoding="utf-8") as fh:
        fh.write("window.KM_FACTS=window.KM_FACTS||{};KM_FACTS[%s]=%s;\n" % (json.dumps(game), json.dumps(obj, ensure_ascii=False, separators=(",", ":"), sort_keys=True)))


def svg_ok(path):
    try:
        md.parse(path); return True
    except Exception:
        return False


problems = []
os.makedirs(FLAGS, exist_ok=True)

# ---------- world ----------
countries = {c["cca2"]: c for c in json.load(open(os.path.join(RAW, "mledoze_countries.json"), encoding="utf-8"))}
pop = {r["iso3"]: (int(r["year"]), int(r["population"])) for r in csv.DictReader(open(os.path.join(RAW, "wb_population_latest.csv")))}
OMIT_POP_AREA = {"PS"}   # the map draws Israel's area as Palestine (owner's rule): published figures describe a different area
out = {}
for f in feats("world"):
    iso = f["id"]; c = countries.get(iso)
    r = []
    if not c:
        problems.append("world: no country record for %s %s" % (iso, f["name"])); out[iso] = {"r": r}; continue
    if c.get("capital"): r.append({"k": "capital", "l": c["capital"]})
    if iso not in OMIT_POP_AREA:
        p = pop.get(c.get("cca3"))
        if p and p[1] > 0: r.append({"k": "pop", "n": p[1], "y": p[0], "b": "estimate", "s": "wb"})
        if c.get("area", 0) > 0: r.append({"k": "area", "n": c["area"], "u": "km2"})
    if c.get("languages"): r.append({"k": "lang", "l": list(c["languages"].values())})
    if c.get("currencies"): r.append({"k": "cur", "l": ["%s%s" % (v.get("name", k), " (%s)" % v["symbol"] if v.get("symbol") else "") for k, v in c["currencies"].items()]})
    if c.get("subregion") or c.get("region"): r.append({"k": "region", "v": c.get("subregion") or c.get("region")})
    src = os.path.join(FLAG_ICONS, iso.lower() + ".svg"); dst = os.path.join(FLAGS, iso.lower() + ".svg")
    if os.path.exists(src): shutil.copyfile(src, dst)
    flag = iso.lower() if os.path.exists(dst) and svg_ok(dst) else None
    if not flag: problems.append("world: no flag for %s" % iso)
    out[iso] = {"flag": flag, "r": r} if flag else {"r": r}
write("world", {"v": 1, "src": {"wb": "World Bank", "mc": "mledoze/countries"}, "f": out})

# ---------- US states ----------
ADMIT = [("DE", "1787-12-07"), ("PA", "1787-12-12"), ("NJ", "1787-12-18"), ("GA", "1788-01-02"), ("CT", "1788-01-09"), ("MA", "1788-02-06"),
         ("MD", "1788-04-28"), ("SC", "1788-05-23"), ("NH", "1788-06-21"), ("VA", "1788-06-25"), ("NY", "1788-07-26"), ("NC", "1789-11-21"),
         ("RI", "1790-05-29"), ("VT", "1791-03-04"), ("KY", "1792-06-01"), ("TN", "1796-06-01"), ("OH", "1803-03-01"), ("LA", "1812-04-30"),
         ("IN", "1816-12-11"), ("MS", "1817-12-10"), ("IL", "1818-12-03"), ("AL", "1819-12-14"), ("ME", "1820-03-15"), ("MO", "1821-08-10"),
         ("AR", "1836-06-15"), ("MI", "1837-01-26"), ("FL", "1845-03-03"), ("TX", "1845-12-29"), ("IA", "1846-12-28"), ("WI", "1848-05-29"),
         ("CA", "1850-09-09"), ("MN", "1858-05-11"), ("OR", "1859-02-14"), ("KS", "1861-01-29"), ("WV", "1863-06-20"), ("NV", "1864-10-31"),
         ("NE", "1867-03-01"), ("CO", "1876-08-01"), ("ND", "1889-11-02"), ("SD", "1889-11-02"), ("MT", "1889-11-08"), ("WA", "1889-11-11"),
         ("ID", "1890-07-03"), ("WY", "1890-07-10"), ("UT", "1896-01-04"), ("OK", "1907-11-16"), ("NM", "1912-01-06"), ("AZ", "1912-02-14"),
         ("AK", "1959-01-03"), ("HI", "1959-08-21")]
assert len(ADMIT) == 50 and len({a for a, _ in ADMIT}) == 50
caps = {f["st"]: f["name"] for f in feats("usc")}
NEW_FLAGS = {"MS": 2021, "MN": 2024, "UT": 2024}   # changed since the vendored set: shown once a current file is added (pipeline/facts/fetch_state_flags.py)
out = {}
for f in feats("usa"):
    st = f["id"][3:]; r = []
    if f["name"] in caps: r.append({"k": "capital", "v": caps[f["name"]]})
    for i, (a, d) in enumerate(ADMIT):
        if a == st: r.append({"k": "statehood", "d": d, "o": i + 1})
    name = f["name"].replace(" ", "_")
    cands = ["Flag_of_%s.svg" % name, "Flag_of_%s_(U.S._state).svg" % name] + (["Flag_of_Colorado_designed_by_Andrew_Carlisle_Carson.svg"] if st == "CO" else [])
    dst = os.path.join(FLAGS, "us-%s.svg" % st.lower()); cur = os.path.join(RAW, "flags_states_current", "us-%s.svg" % st.lower())
    if os.path.exists(cur): shutil.copyfile(cur, dst)
    elif st not in NEW_FLAGS:
        for c in cands:
            p = os.path.join(RAW, "flags_states", c)
            if os.path.exists(p): shutil.copyfile(p, dst); break
    flag = "us-" + st.lower() if os.path.exists(dst) and svg_ok(dst) else None
    if not flag: problems.append("usa: no current flag for %s" % f["name"])
    out[f["id"]] = {"flag": flag, "r": r} if flag else {"badge": st, "r": r}
write("usa", {"v": 1, "src": {}, "f": out})

print("\n".join(problems) or "no problems")
print("flags:", len(os.listdir(FLAGS)))
