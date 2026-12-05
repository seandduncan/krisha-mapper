# Geography review, 2026-12-05

Scope: every game's places (names, spelling, count, duplicates), borders and position, tap-ability of tiny places,
and the info-card facts (capitals, flags, numbers). Deliberate owner choices (README "Owner decisions", STATUS.md:
no Israel, the UK as four countries, the Kashmir/Aksai Chin and Kurils de facto lines, Bagong Lipunan on the map)
were checked as rules, never changed.

Everything that can be scripted now is, in `tools/checks/` (python3 + numpy, about 2 s for all three):

| Script | What it checks | Run |
|---|---|---|
| `geo_names.py` | each game's places vs an official list in `tools/checks/data/` (ids, count, exact spelling, duplicates, owner decisions) | `python3 tools/checks/geo_names.py [-v] [--game nyc]` |
| `geo_mask.py` | every place tappable at the home view: >= 8 interior pixels (app.js `TINY_PX`) or a usable marker point inside the place; no two identical marker points | `python3 tools/checks/geo_mask.py [-v]` |
| `geo_mask.py --mapgen <tools/mapgen>` | the same, plus an independent raster with the project's `tools/mapgen` (map-raster skill), and for NY, NYC and Baguio mapgen on the untouched official GeoJSON | `~/.venvs/km/bin/python tools/checks/geo_mask.py --mapgen /Users/seanduncan/code/krisha-mapper/tools/mapgen` |
| `geo_facts.py` | card values vs sourced data: capitals, flags, M49 region, US census/statehood, NY/PH/NCR/Baguio population totals | `python3 tools/checks/geo_facts.py [-v]` |
| `test_checks.py` | each check fails on a planted error (misspelling, missing/duplicate place, Israel added, marker removed or moved, a city counted twice, a wrong capital) | `python3 tools/checks/test_checks.py` |

CI: `.github/workflows/checks.yml` runs the four on every push and pull request. The reference files are written by
`tools/checks/make_refs.py` from the cited sources (vendored copies in `data/raw/` where they exist, compared with
the publisher's live service today); each file has a `source` header (publisher, title, URL, date read).
They complement `pipeline/verify.py` (borders, overlaps, slivers, point-in-region tests, >= 25 px or small:true)
and the vt `map.markers` / `data.facts` checks; nothing there is repeated.

**mapgen cross-check (map-raster skill, `tools/mapgen`).** mapgen is uncommitted in the main checkout; it was run
read-only from a copy (its own tests: 31 OK, 1 skipped). For every flat level `geo_mask.py --mapgen` exports the
shipped geometry, has mapgen rasterise it at the same 195x330 frame (equirectangular at the level's mean latitude,
`small_regions: report`, `min_pixels: 8`) and compares: region sets equal everywhere (NY 62, NYC 197, Historic 131,
islands 33, provinces 83, Metro Manila 17, Baguio 129); per-region pixel counts correlate 0.998-1.000 with geo_mask's
own raster; the under-8-px lists agree except 1-2 borderline places per level (both get markers). For NY, NYC and
Baguio mapgen also rasterised the untouched official GeoJSON (Census counties, DCP NTAs, PSGC barangays) in the same
frame: same region sets, 0.6 %, 1.5 % and 0.0 % of pixels differ from the shipped geometry, no region off by more than
15 %. The globes (World, US) have no orthographic mode in mapgen: there only the region sets were compared (199/199,
50/50). Result: the game's tap mask (the id raster app.js builds) and an independent rasteriser of the same geometry
agree; nothing to fix.

## Results per game

All 11 games: `geo_names` PASS (12/12), `geo_mask` PASS (11/11; with `--mapgen` 23/23), `geo_facts` PASS (9/9) after
the fixes below. `pipeline/verify.py`: PASS on every level, offline service worker PASS.

### The World (199)
- **Names/count**: the 193 UN members (UN "Member States", https://www.un.org/en/about-us/member-states, read
  2026-12-05; un.org refuses automated reads, so the count was confirmed on en.wikipedia.org "Member states of the
  United Nations": 193, last admission South Sudan 2011) with UN M49 short names (UNSD M49 overview,
  https://unstats.un.org/unsd/methodology/m49/overview/, read 2026-12-05), minus Israel and the UK, plus Vatican
  City, Palestine, Taiwan, Kosovo and England/Scotland/Wales/Northern Ireland (owner decisions) = 199. Every game
  name equals the M49 name or a listed common short form (Bolivia, Russia, Türkiye is M49's own, ...). PASS.
- **Borders/position**: verify.py (197 capitals inside their country, 67 disputed-area policy points, UK split area
  and shared borders, no slivers). PASS; the 16 capitals 0.000-0.022° outside a simplified coastline are known review items.
- **Tap**: 88 places have >= 8 own pixels on the home globe (R = 65.8), 111 rely on markers; all have a marker point
  inside their own box. mapgen (natural_earth 320x180) has all 199 regions.
- **Cards**: capitals checked one by one against en.wikipedia.org "List of national capitals" (read 2026-12-05) and
  current news for the two recent changes: Equatorial Guinea's capital is Ciudad de la Paz (presidential decree
  2026-01-02, https://www.africanews.com/2026/01/05/equatorial-guinea-relocates-capital/), Indonesia's is still
  Jakarta (Constitutional Court, May 2026, https://www.thejakartapost.com/indonesia/2026/05/15/court-ruling-raises-further-questions-over-nusantaras-future.html).
  **Fixed** (pipeline/facts/build_facts.py `CAPITAL_FIX`):
  - Bolivia: Sucre -> Sucre, La Paz (constitutional capital; seat of government).
  - Sri Lanka: Colombo -> Sri Jayawardenepura Kotte, Colombo (Kotte is the legislative capital).
  - Eswatini: Lobamba -> Mbabane, Lobamba (Mbabane is the administrative capital most people learn).
  - Spellings: Reykjavik -> Reykjavík, Saint John's -> St. John's, Washington D.C. -> Washington, D.C.
  **Fixed** the Region row: the builder's own comment says UN M49, but it showed mledoze's scheme for 29 countries
  ("Central Europe", "Southeast Europe", "North America" for Mexico, "South-Eastern Asia"). Now the M49 intermediate
  region where there is one (Africa, the Americas), else the M49 sub-region (Poland -> Eastern Europe, Croatia ->
  Southern Europe, Mexico -> Central America, US/Canada -> Northern America). Taiwan: Eastern Asia, Kosovo: Southern Europe.
  Flags: every card's flag is its own (lower-case id) and the file exists; Northern Ireland shows the Union Flag by decision.
  Populations: World Bank 2025 (196) / national sources (3), as documented in build_facts.py; not re-sourced here.

### United States (50) and State Capitals (50)
- Names: U.S. Census Bureau 2020 FIPS state codes (https://www2.census.gov/geo/docs/reference/codes2020/national_state2020.txt). PASS.
- Capitals: en.wikipedia.org "List of capitals in the United States" (read 2026-12-05; no .gov list exists). All 50
  match, each tied to its own state. PASS.
- Cards: 2020 resident population = Census 2020 Apportionment Table 2
  (https://www2.census.gov/programs-surveys/decennial/2020/data/apportionment/apportionment-2020-table02.pdf;
  the 50 values add up to the table's total minus DC, 330,759,736); statehood date and order = en.wikipedia.org
  "List of U.S. states by date of admission to the Union"; current flags (Mississippi 2021, Minnesota and Utah 2024). All PASS.
- Tap: 42 states >= 8 px on the home globe; Delaware, Rhode Island, Hawaii, Maryland, Connecticut, Massachusetts,
  New Jersey, Vermont use markers. All capitals are point markers.

### New York State (62 counties)
- Names: Census 2020 county FIPS for New York (https://www2.census.gov/geo/docs/reference/codes2020/cou/st36_ny_cou2020.txt). PASS.
- Cards: the 62 county populations add up to the Census 2020 state total (20,201,249). PASS.
- mapgen on the official Census county GeoJSON (data/raw/census, STATEFP 36) vs the game geometry, same frame: same
  62 regions, 0.6 % of pixels differ (largest Westchester 94 -> 85 px, the NYC counties come from NTAs). New York
  County, Bronx, Richmond use markers at home.

### New York City (197 NTAs)
- Names: NYC Department of City Planning 2020 NTAs, NYC Open Data 9nt8-h7nd (live API read 2026-12-05: 197 of type 0,
  262 in all; codes and names identical to data/raw/nyc/nta2020.geojson). Game names are the official names exactly,
  boroughs match. PASS.
- mapgen on the official GeoJSON vs the game: same 197 regions, 1.5 % of pixels differ (largest Sheepshead Bay 87 -> 93).
  10 NTAs use markers at home (Stuyvesant Town 2 px, Gramercy 3, Brooklyn Heights 4 ...). PASS.

### NYC Subway (424 stations)
- MTA Subway Stations, NY Open Data 39hk-dx4f (live API 2026-12-05: 496 GTFS stops, 493 station ids, 445 complexes
  incl. 21 SIR = 472 stations / 424 complexes; stop names unchanged since the vendored 2026-05-26 export). Every game
  station is one MTA complex, all 424 present, names are MTA stop or complex names. PASS.
  Wikipedia still says 423 complexes; the game follows the MTA (as reports/subway_verification.md already notes).
- All stations are point markers; no two share a marker point.

### Historic NYC (131 places from 159 LPC districts)
- LPC Historic Districts, NYC Open Data skyk-mpzq. Every designated record of the vendored copy (159) is in exactly
  one place and the place is named after it. PASS.
- **Flag**: the live API lists 157 records on 2026-12-05: the same, without LP-02692 Beverley Square West and
  LP-02693 Ditmas Park West, which the vendored copy has as current and designated. Not changed (the vendored file is
  the newer LPC export); check both on the LPC map before a release.
- 124 of 131 districts are under 8 px at the city-wide home view and use markers (mapgen agrees on 107 under 8 total px).

### Philippines islands (33)
- The 33 largest islands of Wikipedia's area table (canonical.py, as cited there). PASS. 15 use markers at home.

### Philippine provinces (82 + Metro Manila)
- Names: PSA PSGC 3Q 2026 (https://psa.gov.ph/classification/psgc; psa.gov.ph refuses automated reads, read via the
  faeldon mirrors of the PSA files). 82 provinces + Metro Manila. PASS.
- **Fixed, real data error**: five province cards counted a city twice. The PSA's province count already includes its
  component and independent component cities; only highly urbanized cities are counted apart ("Benguet (excluding
  CITY OF BAGUIO)"). The builder added every listed city, so five independent component cities were counted twice:

  | Province | was | now (PSA 2024) | double-counted |
  |---|---|---|---|
  | Pangasinan | 3,363,317 | 3,188,540 | Dagupan 174,777 |
  | Isabela | 1,883,361 | 1,733,048 | Santiago 150,313 |
  | Camarines Sur | 2,273,859 | 2,063,314 | Naga 210,545 |
  | Leyte | 2,321,356 | 2,082,811 | Ormoc 238,545 |
  | Maguindanao del Norte | 1,508,194 | 1,124,811 | Cotabato City 383,383 |

  Proof: with the fix, the cards (plus the two units drawn apart, City of Isabela and the BARMM Special Geographic
  Area) add up exactly to all 18 PSA 2024 region totals (PSGC 3Q 2026 "Reg" rows, e.g. Region I 5,342,453; BARMM
  4,545,486; national 112,727,776), also equal to en.wikipedia.org "Regions of the Philippines". `geo_facts` now checks this.
- mapgen vs game geometry: 83/83, pixel counts correlate 0.998. Batanes, Camiguin, Siquijor, Biliran use markers.

### Metro Manila (16 cities + Pateros)
- PSA PSGC NCR. PASS. Cards add up to the PSA 2024 NCR total, 14,001,751, as the Metro Manila card says. All 17 are >= 45 px at home.

### Baguio (129 barangays)
- PSA PSGC 3Q 2026 Baguio rows (data/raw/psa). All 129, code for code, names in the everyday word order of
  canonical.BAGUIO; Bagong Lipunan present (owner decision). Cards equal the PSA counts and add up to 368,426. PASS.
- mapgen on the official unsimplified barangay GeoJSON vs the game geometry: same 129 regions, 0.0 % of pixels
  differ. 15 barangays under 8 interior pixels at home use markers (Upper Magsaysay 1 px, Bagong Lipunan 2 ...).

## Flagged, not changed (for docs/art/decisions-needed.md)
- **Palestine's capital** shows "Ramallah" (de facto administrative seat, from mledoze). The State of Palestine
  proclaims East Jerusalem. Given the no-Israel decision, the owner should choose: Ramallah (de facto), "East
  Jerusalem (proclaimed)", or both. Recommendation: "East Jerusalem (proclaimed), Ramallah (administrative)".
- **LPC districts** LP-02692 / LP-02693 (above): re-check before a release.
- Baguio barangay merger (STATUS.md) and the PSGC: re-check each quarter.

## Data changes in this pass
- `pipeline/facts/build_facts.py`: CAPITAL_FIX (6), M49 region row, HUC-only city addition for provinces.
- Rebuilt `web/maps/facts_world.js`, `web/maps/facts_php.js` (`python3 pipeline/facts/build_facts.py`, offline,
  byte-identical otherwise); `web/sw.js` cache name refreshed by `pipeline/make_sw.py` (required by verify.py).
- No map geometry changed.
