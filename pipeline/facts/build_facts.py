#!/usr/bin/env python3
"""Build the Learn-mode fact files (web/maps/facts_<game>.js) and bundle flags (web/flags/), offline,
from sources vendored in data/raw/facts/ (see SOURCES there):
  - mledoze/countries (ODbL): capital, area (km²), languages, currencies
  - UN M49 (UNSD, tools/checks/data/un_m49.json): the region row
  - World Bank SP.POP.TOTL via datasets/population (latest year, estimate)
  - flag-icons 4x3 SVGs (MIT) for countries; Wikimedia Commons state flags (public domain) via snpm/us-state-flags-svg
  - England, Scotland, Wales, Northern Ireland: ONS mid-2025 population estimates and Standard Area Measurements (see UK_FACTS)
  - PSA PSGC 3Q 2026 publication: 2024 census counts of Baguio's barangays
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
C = json.load(open(os.path.join(RAW, "census.json"), encoding="utf-8"))   # counts gathered from Wikidata/Wikipedia (see its _sources)

# ---------- world ----------
countries = {c["cca2"]: c for c in json.load(open(os.path.join(RAW, "mledoze_countries.json"), encoding="utf-8"))}
pop = {r["iso3"]: (int(r["year"]), int(r["population"])) for r in csv.DictReader(open(os.path.join(RAW, "wb_population_latest.csv")))}
OMIT_POP_AREA = {"PS"}   # the map draws Israel's area as Palestine (owner's rule): published figures describe a different area

# Corrections to mledoze/countries (QA bug bash 2026-12-04, S2-9). Each entry names its source.
LANG_FIX = {   # official / national languages as the country's constitution or law states them (main language first)
    "AT": ["German"],                      # Federal Constitutional Law, Art. 8
    "MD": ["Romanian"],                    # Constitutional Court ruling 2013; Law no. 52/2023 ("Moldovan" -> "Romanian")
    "CZ": ["Czech"],                       # Czech has no rival official language (Slovak is only accepted in official dealings)
    "TJ": ["Tajik", "Russian"],            # Constitution Art. 2: Tajik state language, Russian language of interethnic communication
    "TM": ["Turkmen"],                     # Constitution Art. 21
    "UZ": ["Uzbek"],                       # Constitution Art. 4
    "AR": ["Spanish"],                     # de facto national language (Guaraní is official only in Corrientes province)
    "IN": ["Hindi", "English"],            # Constitution Art. 343; Official Languages Act 1963 (Tamil is one of 22 scheduled languages)
    "NA": ["English"],                     # Constitution Art. 3
    "IQ": ["Arabic", "Kurdish"],           # Constitution 2005 Art. 4
    "AF": ["Pashto", "Dari"],              # Constitution 2004 Art. 16
}
CUR_FIX = {   # currency names in one style ("<adjective> <unit>", capitalised) and fixed symbols
    "GE": ["Georgian lari (₾)"], "GM": ["Gambian dalasi (D)"], "MK": ["Macedonian denar (den)"],
    "SD": ["Sudanese pound (LS)"],         # Central Bank of Sudan; "PT" (piastre) was the subunit
    "FM": ["United States dollar ($)"],    # Compact of Free Association: the US dollar is the currency of the FSM
    "ZW": ["Zimbabwe Gold (ZiG)", "United States dollar ($)"],   # Reserve Bank of Zimbabwe, April 2024: ZiG, with the US dollar also legal tender
}
CAPITAL_FIX = {
    "MN": ["Ulaanbaatar"],                 # the city's official romanisation (Ulan Bator is the old Russian-based form)
    # geography audit 2026-12-05 (docs/art/reviews/2026-12-05/geography.md): countries whose law names more than one
    # capital, or whose seat of government is the capital most people learn; checked against en.wikipedia.org
    # "List of national capitals" (read 2026-12-05)
    "BO": ["Sucre", "La Paz"],             # Constitution 2009 Art. 6: Sucre is the capital; La Paz is the seat of government
    "LK": ["Sri Jayawardenepura Kotte", "Colombo"],   # Kotte: legislative capital since 1982; Colombo: executive and judicial
    "SZ": ["Mbabane", "Lobamba"],          # Mbabane: administrative capital; Lobamba: royal and legislative
    "IS": ["Reykjavík"], "AG": ["St. John's"], "US": ["Washington, D.C."],   # the official spellings
}
# The "Region" row is the UN M49 geographic region: the intermediate region where M49 has one (Africa, the
# Americas), else the sub-region. mledoze/countries uses its own scheme ("Central Europe", "Southeast Europe",
# "North America" for Mexico), so the M49 table is read from tools/checks/data/un_m49.json (UNSD, sourced there),
# the same file tools/checks/geo_facts.py checks the cards against. Taiwan and Kosovo are not in M49: they take the
# region of their neighbours.
M49 = {r["iso2"]: r["inter"] or r["sub"] for r in json.load(open(os.path.join(ROOT, "tools", "checks", "data", "un_m49.json"), encoding="utf-8"))["rows"]}
REGION_FIX = {"TW": "Eastern Asia", "XK": "Southern Europe"}
POP_FIX = {   # countries the World Bank does not list
    "TW": {"k": "pop", "n": 23299132, "y": 2025, "b": "household register", "src": "Ministry of the Interior"},   # MOI year-end 2025 (Taipei Times, 2026-01-09)
    "XK": {"k": "pop", "n": 1602515, "y": 2024, "b": "census", "src": "Kosovo Agency of Statistics"},           # final census results presented 2024-12-19 (Office of the Prime Minister)
    "VA": {"k": "pop", "n": 882, "y": 2024, "b": "residents", "src": "Vatican City State"},                     # vaticanstate.va, residents at 31 Dec 2024
}
# The United Kingdom is played as its four countries (canonical.py UK_SPLIT). mledoze/countries and the World Bank only
# describe the UK as a whole, so each of the four gets its own rows from the official UK sources:
#   population: ONS, "Population estimates for the UK, England, Wales, Scotland and Northern Ireland: mid-2025"
#               (released 1 October 2026), Table 1 (rounded to the nearest hundred, as published; ONS with NRS and NISRA)
#   area:       ONS Standard Area Measurements for the Countries (December 2024) in the UK, AREACHECT: area to mean high
#               water including inland water (hectares / 100 = km², rounded); the card shows sq mi from it
#   languages:  England: English (de facto). Wales: Welsh Language (Wales) Measure 2011 (Welsh official), English.
#               Scotland: English, plus Gaelic and Scots (official status: Scottish Languages Act 2025, asp 10).
#               Northern Ireland: English, Irish (official status: Identity and Language (Northern Ireland) Act 2022).
#   flags:      flag-icons gb-eng, gb-sct, gb-wls (St George's Cross, Saltire, Red Dragon). Northern Ireland has had no
#               official flag of its own since 1972; the Union Flag is the only official flag flown there, so its card shows
#               the Union Flag (gb) with a "Flag" row saying so. The Ulster Banner is deliberately not used.
UK_FACTS = {
    "GB-ENG": {"capital": "London", "pop": 58834800, "km2": 130464, "lang": ["English"], "flag": "gb-eng"},
    "GB-SCT": {"capital": "Edinburgh", "pop": 5545500, "km2": 78801, "lang": ["English", "Scottish Gaelic", "Scots"], "flag": "gb-sct"},
    "GB-WLS": {"capital": "Cardiff", "pop": 3175200, "km2": 20783, "lang": ["Welsh", "English"], "flag": "gb-wls"},
    "GB-NIR": {"capital": "Belfast", "pop": 1928400, "km2": 14330, "lang": ["English", "Irish"], "flag": "gb",
               "flagAlt": "Union Flag (the flag of the United Kingdom)", "flagNote": "Union Flag (no official flag of its own)"},
}


def uk_entry(iso):
    u = UK_FACTS[iso]
    r = [{"k": "part", "v": "United Kingdom"}, {"k": "capital", "l": [u["capital"]]},
         {"k": "pop", "n": u["pop"], "y": 2025, "b": "mid-year estimate", "src": "ONS"},
         {"k": "area", "n": u["km2"], "u": "km2"}, {"k": "lang", "l": u["lang"]},
         {"k": "cur", "l": ["Pound sterling (£)"]}, {"k": "region", "v": "Northern Europe"}]
    if u.get("flagNote"):
        r.append({"k": "flag", "v": u["flagNote"]})
    src = os.path.join(FLAG_ICONS, u["flag"] + ".svg"); dst = os.path.join(FLAGS, u["flag"] + ".svg")
    if os.path.exists(src): shutil.copyfile(src, dst)
    if not (os.path.exists(dst) and svg_ok(dst)):
        problems.append("world: no flag for %s" % iso); return {"r": r}
    e = {"flag": u["flag"], "r": r}
    if u.get("flagAlt"): e["flagAlt"] = u["flagAlt"]
    return e


def tidy_currency(name):
    return name[:1].upper() + name[1:]
out = {}
for f in feats("world"):
    iso = f["id"]; c = countries.get(iso)
    if iso in UK_FACTS:
        out[iso] = uk_entry(iso); continue
    r = []
    if not c:
        problems.append("world: no country record for %s %s" % (iso, f["name"])); out[iso] = {"r": r}; continue
    if c.get("capital") or iso in CAPITAL_FIX: r.append({"k": "capital", "l": CAPITAL_FIX.get(iso) or c["capital"]})
    if iso not in OMIT_POP_AREA:
        p = pop.get(c.get("cca3"))
        if p and p[1] > 0: r.append({"k": "pop", "n": p[1], "y": p[0], "b": "estimate", "s": "wb"})
        elif iso in POP_FIX: r.append(POP_FIX[iso])
        if c.get("area", 0) > 0: r.append({"k": "area", "n": c["area"], "u": "km2"})
    if c.get("languages") or iso in LANG_FIX: r.append({"k": "lang", "l": LANG_FIX.get(iso) or list(c["languages"].values())})
    curs = CUR_FIX.get(iso) or [tidy_currency("%s%s" % (v.get("name", k), " (%s)" % v["symbol"] if v.get("symbol") else "")) for k, v in (c.get("currencies") or {}).items()]
    if curs: r.append({"k": "cur", "l": curs})
    reg = REGION_FIX.get(iso) or M49.get(iso)
    if reg: r.append({"k": "region", "v": reg})
    else: problems.append("world: no M49 region for %s" % iso)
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
    r.append({"k": "pop", "n": C["usa_pop"][f["name"]], "y": 2020, "b": "census"})
    r.append({"k": "area", "n": C["usa_area_km"][f["name"]], "u": "km2", "mi": C["usa_area_mi"][f["name"]]})
    for i, (a, d) in enumerate(ADMIT):
        if a == st: r.append({"k": "statehood", "d": d, "o": i + 1})
    name = f["name"].replace(" ", "_")
    cands = ["Flag_of_%s.svg" % name, "Flag_of_%s_(U.S._state).svg" % name] + (["Flag_of_Colorado_designed_by_Andrew_Carlisle_Carson.svg"] if st == "CO" else [])
    dst = os.path.join(FLAGS, "us-%s.svg" % st.lower()); cur = os.path.join(RAW, "flags_states_current", "us-%s.svg" % st.lower())
    png = os.path.join(RAW, "flags_states_current", "us-%s.png" % st.lower())
    if os.path.exists(cur): shutil.copyfile(cur, dst)
    elif os.path.exists(png):   # a raster of the current flag (rendered from the Commons SVG)
        if os.path.exists(dst): os.remove(dst)
        shutil.copyfile(png, os.path.join(FLAGS, "us-%s.png" % st.lower()))
        out[f["id"]] = {"flag": "us-%s.png" % st.lower(), "r": r}; continue
    elif st not in NEW_FLAGS:
        for c in cands:
            p = os.path.join(RAW, "flags_states", c)
            if os.path.exists(p): shutil.copyfile(p, dst); break
    flag = "us-" + st.lower() if os.path.exists(dst) and svg_ok(dst) else None
    if not flag: problems.append("usa: no current flag for %s" % f["name"])
    out[f["id"]] = {"flag": flag, "r": r} if flag else {"badge": st, "r": r}
write("usa", {"v": 1, "src": {}, "f": out})

# ---------- state capitals, NY counties, Philippines, Metro Manila ----------
out = {}
for f in feats("usc"):
    out[f["id"]] = {"r": [{"k": "pop", "n": C["cap_pop"][f["st"]], "y": 2020, "b": "census", "s": "city"}]}
write("usc", {"v": 1, "src": {}, "f": out})
out = {}
for f in feats("ny"):
    mi, km = C["ny_area"][f["name"]]
    out[f["id"]] = {"r": [{"k": "pop", "n": C["ny_pop"][f["id"]], "y": 2020, "b": "census"}, {"k": "area", "n": km, "u": "km2", "mi": mi}]}
write("ny", {"v": 1, "src": {}, "f": out})
out = {}
# The PSA's count for a province already includes its component cities and independent component cities (ICCs);
# only highly urbanized cities (HUCs) are counted apart ("Benguet (excluding CITY OF BAGUIO)"). So a province card
# adds only the HUCs inside it. Checked: every PSA region total (PSGC 3Q 2026 "Reg" rows) equals the sum of its
# province and HUC counts this way (tools/checks/geo_facts.py). The five ICCs in census.json were added twice before
# 2026-12-05 (Pangasinan, Camarines Sur, Isabela, Leyte, Maguindanao del Norte were too high by the city's count).
ICC = {"Dagupan", "Naga", "Santiago", "Ormoc", "Cotabato City"}
for f in feats("php"):
    n = f["name"]; r = []
    if n in C["php_prov"]:
        huc = sum(v for k, v in C["php_cities"].get(n, {}).items() if k not in ICC)
        r.append({"k": "pop", "n": C["php_prov"][n] + huc, "y": 2024, "b": "census"})
    else: problems.append("php: no population for %s" % n)
    if n == "Metro Manila":   # one figure for the region everywhere: the sum of its 17 cities' land areas, as the Metro Manila cards show them
        r.append({"k": "area", "n": round(sum(a for _, a in C["mnl"].values()), 2), "u": "km2"})
    elif n in C["php_area_km"]: r.append({"k": "area", "n": C["php_area_km"][n], "u": "km2"})
    out[f["id"]] = {"r": r}
write("php", {"v": 1, "src": {}, "f": out})
out = {}
for f in feats("mnl"):
    p, a = C["mnl"][f["name"]]
    out[f["id"]] = {"r": [{"k": "pop", "n": p, "y": 2024, "b": "census"}, {"k": "area", "n": a, "u": "km2"}]}
write("mnl", {"v": 1, "src": {}, "f": out})
# Baguio: 2024 Census of Population counts by barangay, as printed in the PSA's PSGC 3Q 2026 publication
# (data/raw/psa/psgc_2026q3_baguio.csv). No area row: the PSA publishes no land area for barangays.
out = {}
rows = list(csv.DictReader(open(os.path.join(ROOT, "data", "raw", "psa", "psgc_2026q3_baguio.csv"), encoding="utf-8")))
bpop = {"BG-" + r["psgc"]: int(r["pop_2024"]) for r in rows[1:]}
if sum(bpop.values()) != int(rows[0]["pop_2024"]): problems.append("bag: barangay counts do not add up to the city total")
for f in feats("bag"):
    if f["id"] in bpop: out[f["id"]] = {"r": [{"k": "pop", "n": bpop[f["id"]], "y": 2024, "b": "census"}]}
    else: problems.append("bag: no population for %s" % f["name"])
write("bag", {"v": 1, "src": {}, "f": out})
out = {}
for f in feats("phi"):
    out[f["id"]] = {"r": [{"k": "area", "n": C["phi_area"][f["name"]], "u": "km2"}]}
write("phi", {"v": 1, "src": {}, "f": out})

print("\n".join(problems) or "no problems")
print("flags:", len(os.listdir(FLAGS)))
