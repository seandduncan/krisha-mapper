# NYC Subway level: verification

Sources: MTA Subway Stations 2026-05-26, MTA Subway Stations and Complexes 2026-05-03, MTA GTFS (service 2025-12-08..2026-05-16), MTA Colors 2025-09-29; independent: NYC DoITT Subway Stations + Subway Lines (2023 copy).

## 1. Counts
- MTA subway stations (Station IDs, excl. SIR): **472** (MTA official figure: 472)
- MTA station complexes (excl. SIR): **424**, of which multi-station complexes: **32** (Wikipedia: 32)
- Game targets (required): **424**; Staten Island Railway stations drawn as context: **21**
- GTFS stops in the CSV: 496
- GTFS stops.txt parent stations: 496, identical id set to the stations CSV
- WARN Wikipedia's 'New York City Subway stations' says 423 complexes (472 stations); the MTA's own complex table gives 424 (472 - 48 merged). The game follows the MTA table.

## 2. Names and membership
- 445 stations checked against the MTA complex names and stop lists: all match
- Names shared by more than one station (any of them is accepted for each dot): 53 names, 132 stations, e.g. 86 St ×6, 125 St ×4, 23 St ×4, 96 St ×4, 18 Av ×3, 50 St ×3, 7 Av ×3, Avenue U ×3

## 3. Positions vs NYC DoITT Subway Stations (independent)
- DoITT points: 473. MTA subway stops with no DoITT station within 150 m: 1
- WARN York St: nearest DoITT point 185 m (check by hand)
- DoITT stations with no MTA stop within 300 m: none

## 4. On land
- Stops outside the (simplified) NYC land outline: 0

## 5. Lines
- 506 station-to-station segments; segments not ending exactly on their stations: 0
- Each route's drawn segments form one connected line (S: the three separate shuttles) - checked
- Every station has all of its MTA daytime routes drawn through it: yes
- Drawn line geometry vs DoITT Subway Lines: 1942 of 1942 sampled points within 60 m (100.0%)

## 6. Colours
- ACE #0062CF, BDFM #EB6800, G #799534, JZ #8E5C33, L #7C858C, NQRW #F6BC26, S #7C858C, 123 #D82233, 456 #009952, 7 #9A38A1, SIR #08179C - all equal to the MTA Colors dataset

## 7. Wikipedia titles
- Required stations with a title: 317 of 424 (from the link targets of Wikipedia's 'List of New York City Subway stations', matched by name AND line). The rest have no card link until titles are curated; see reports/subway_build.json 'wiki_missing'.

**Result: PASS** - 0 errors, 2 warnings.
