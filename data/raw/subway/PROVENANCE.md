# NYC Subway raw data: provenance

The build machine can't reach data.ny.gov or the MTA S3 feeds directly. Each file below is a byte-for-byte
copy of an MTA/NYC public export, taken from a public GitHub repository that committed it. Fetched 2026-12-03 with
`git clone --depth 1 --filter=blob:none --sparse` + `git sparse-checkout`. SHA-256 sums are at the end.

| File | What it is | Original publisher / URL | Copied from (repo @ commit, commit date) | License |
|---|---|---|---|---|
| `MTA_Subway_Stations_20260526.csv` | "MTA Subway Stations": one row per GTFS stop (496): GTFS Stop ID, Station ID, Complex ID, Division, Line, Stop Name, Borough, CBD, Daytime Routes, Structure, lat/lon, direction labels, ADA | MTA via NY Open Data, catalog: https://catalog.data.gov/dataset/mta-subway-stations (export dated 2026-05-26) | `ChingYunHsu/Group6_Summer-Project` @ bb7ec1a056be904b69e2ff672ffb7d36284d44dd (2026-08-06), `Data+ML/data_source/`. A byte-identical export dated 2026-05-15 is in `dlee08/SARDines-szhang60stuy-araf215-rohansen08-dlee08` @ 6e2fb6c1 (md5 568d3bdb…) | NY Open Data terms of use (public data) |
| `MTA_Subway_Stations_and_Complexes_20260503.csv` | "MTA Subway Stations and Complexes": 445 complexes (424 subway + 21 SIR), Is Complex, constituent names, GTFS Stop IDs, display names, complex lat/lon | MTA via NY Open Data, catalog: https://catalog.data.gov/dataset/mta-subway-stations-and-complexes (related "MTA Subway Station Complexes", https://data.ny.gov/d/4ta5-wz5s, last modified 2026-11-04) | `tanvi-chettiyar/mta-tableau` @ b0f0a63152d69e3d39e4b0c81c3350a0cfe91650 (2026-06-16), `datasets/` | NY Open Data terms |
| `MTA_Colors_20250929.csv` | "MTA Colors": official hex/CMYK per service (A,C,E #0062CF … SIR #08179C) | MTA via NY Open Data, https://data.ny.gov/d/3uhz-sej2 | `mhegeman/tidytuesday` @ d09a09b3f8b0be61e876ca1a086492763ef347bc (2026-09-22). The same subway colours are in the GTFS `routes.txt` | NY Open Data terms |
| `gtfs/` (agency, calendar, calendar_dates, routes, stops, trips, transfers; `shapes.txt.gz` and `stop_times.txt.gz` are gzip of the originals) | MTA NYCT GTFS static, subway. Service 2025-12-08 .. 2026-05-16, so it reflects the Dec 2025 F/M swap | MTA, https://rrgtfsfeeds.s3.amazonaws.com/gtfs_subway.zip (see https://www.mta.info/developers) | `Aarekaz/transit-mcp` @ a6bb62f2247f861fb88de84ef543e3be7e284ca1 (2026-10-25), `data/nyc/` | MTA developer terms (free, attribution) |
| `doitt/subway_stations.geojson`, `doitt/subway_lines.geojson` | NYC DoITT "Subway Stations" (473 points) and "Subway Lines". Used ONLY as an independent cross-check in verify_subway.py | NYC Open Data (DoITT) "Subway Stations" / "Subway Lines" layers (dataset ids not recorded in the copy) | `BlakeRMills/30DayMapChallenge` @ 3a5cdb03f6af3f5b99aba520446622499d25a8cc (2023-12-03), `2023/Day 11 - Retro/Data/` | NYC Open Data terms |
| `wikipedia_list_scrape_subway-party.json` | Station-name link targets from en.wikipedia "List of New York City Subway stations" (REST HTML), one row per distinct name (347 NYC rows) | Wikipedia (CC BY-SA 4.0). Titles are facts | `ecormany/subway-party` @ 3bc1a9cb0a10d4dc7fe561553bbbc1f23a715d8e (2026-09-19), `scripts/scraped-stations.json`. The repo has no license file; only article titles are used | titles = facts from Wikipedia |

NYC land, parks and neighbour counties are reused from `../nyc/nta2020.geojson` and `../plotly/geojson-counties-fips.json` (see the main README).

## Cross-checks done at fetch time
- The stations CSV and GTFS `stops.txt` have the same 496 stop ids. Every complex in the complexes table has exactly the stop list the stations CSV gives.
- Counts: 472 subway Station IDs (MTA official "472 stations", https://www.mta.info/node/7711) and 32 multi-station complexes (Wikipedia). Subway complexes: 424 by the MTA table; Wikipedia says 423 (open question in the design doc).
- The colours in `MTA_Colors` match the GTFS `route_color`.
- The F/M swap (F via 53 St, M via 63 St) is consistent between the CSV (Daytime Routes) and the GTFS weekday trips.

## SHA-256
```
b0d1ba0fea8fd96d3c07b99fad34080e7a81cf682a2dfe2ef8ac9c5dc5be7fb4  MTA_Colors_20250929.csv
a1eccdb80ec441e6b069f6c6ab0a1d8bb1702ba183fb8dd3f961958f0137a799  MTA_Subway_Stations_20260526.csv
8dbaff824b53c9fbfc7bdfc8285aa26020d154aabd370e053d4fb4078ba7f55a  MTA_Subway_Stations_and_Complexes_20260503.csv
335bdc2bd64ccca518456137a68e96bed45c487a4ca15b365e22926f65c1e875  gtfs/agency.txt
2a7db32fee3bac98adb9412900910f6d3c6ed4e2979c8847cfa6f1f96486a9d0  gtfs/calendar.txt
3277a8045824a6eb4a52396085d9d7dc6ba4c5758f39044ee0e445b8bac171c3  gtfs/calendar_dates.txt
8f1917e6fb1feee9ad0158a5414b9de4bff8ca73ddb4818f9520c9acfae644b6  gtfs/routes.txt
1cdbe8a02bb9d78020f1e803b1189d0ad7043a624866e1a0effff3223ce6fa2b  gtfs/shapes.txt.gz
a256e615bad9ca3402e0d71d7da589dcbabcc2fd752812812b43c0bf6c568eb2  gtfs/stop_times.txt.gz
bda316cf980f62a052234d04c583a7e449d0933cd7a44d14b8389f8c9491196b  gtfs/stops.txt
88aa9a147785a24eb8d164de1f08c04f2efd10d16ada8a92c9599b5a36a5b42e  gtfs/transfers.txt
195361830d4cbd4d8a30ac50b79fcfcda81e3c514898803cb20fc5c95d284c2b  gtfs/trips.txt
cde921ea6b17dc0d5f3ba60f88c7918f425207bdc990142146b40a34626bc539  doitt/subway_lines.geojson
5fbfd95325e3a2a2660ce9df33eb92e46b61db8ac70e4d71860401f7e293dfef  doitt/subway_stations.geojson
2e05d655fdf0c3108bc20910aaf5bf20c75cbaf7216f5e533b96e173aa1057e0  wikipedia_list_scrape_subway-party.json
```

## Refreshing
When newer MTA exports appear (the GTFS changes several times a year), drop them in with the same names (or update the
names in `pipeline/subway/build_subway.py`), then run `python3 pipeline/subway/build_subway.py && python3 pipeline/subway/verify_subway.py`.
