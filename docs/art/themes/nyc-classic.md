# New York City - Classic (the harbor at night)

- **Region:** nyc   **Palette:** palettes/nyc-classic.hex (16 colours, exported from the game's own palette, `web/js/app.js` TH.nyc / TH.nysub / TH.nyhd); skyline landmarks: palettes/nyc_landmarks.hex (11 colours)
- **Motif:** the original look of the region, on all three NYC maps (neighbourhoods, subway, historic districts): navy
  harbour water with a faint swell, slate boroughs (pale moonlit grey on the subway map, brownstone districts on the
  historic map), dark-green land outside the city, warm and cool shore lights with rippling reflections, the lit
  skyline along the bottom of the home view (the Statue of Liberty with a flickering torch, One World Trade Center with
  its beacon, the Brooklyn Bridge with its necklace lights, the Empire State Building's top in changing colours, the
  Chrysler Building's crown in white light), and the orange Staten Island Ferry once the view is close enough.
- **Why it is special to this place:** New York is the city seen from its harbour at night: the skyline over the water
  is how most people first picture it, and the free Staten Island Ferry, orange since the city's 1926 fleet colours, is
  the everyday way New Yorkers and visitors see the Statue of Liberty and the skyline from the water. The Empire State
  Building's tower lights change colour for seasons and causes; the Chrysler crown is lit white.
- **Source(s):**
  - Skyline order and heights: CTBUH Skyscraper Center (One World Trade Center 541.3 m to tip, roof 417 m; Empire State
    Building 443.2 m to tip, 381 m roof; Chrysler Building 318.9 m), <https://www.skyscrapercenter.com/> (figures as
    recalled from the database; link not re-opened in this pass).
  - Statue of Liberty: National Park Service, <https://www.nps.gov/stli/> (torch in the raised right hand, tablet in the
    left arm, crown of seven rays; statue and pedestal of similar height, on the star-shaped walls of Fort Wood).
  - Brooklyn Bridge: NYC DOT, <https://www.nyc.gov/html/dot/html/infrastructure/brooklyn-bridge.shtml> (granite towers
    with paired pointed arches, steel cables; unverified link).
  - Empire State Building tower lights: <https://www.esbnyc.com/about/tower-lights> (unverified link).
  - Staten Island Ferry: NYC DOT, <https://www.siferry.com/> (unverified link).
  - Subway line colours: "MTA Colors", NY Open Data <https://data.ny.gov/d/3uhz-sej2>, checked equal to the GTFS
    `route_color` in `data/raw/subway/PROVENANCE.md` and `reports/subway_verification.md`.
- **Landmark art:** `art/nyc/landmarks/{statue-of-liberty,one-wtc,brooklyn-bridge,empire-state,chrysler}.aseprite`
  (native size, light from the top left: roofs and left edges lit, right columns in shade). The skyline is a view from
  the Upper Bay looking north, so the landmarks stand in their real west-to-east order: the statue, One WTC, the
  bridge, the Empire State, the Chrysler, with the towers' heights to one scale (0.088 rows per metre); the statue and
  the bridge are nearer and drawn about three times larger.
- **Distinctness vs siblings:** the only dark theme of the four (dominant L* 27; Harbor Day 74, Manhattanhenge 63,
  First Snow 60), violet-navy hue. `check_distinct.py nyc`: vs Harbor Day dE00 41, vs Manhattanhenge 40, vs First Snow
  28 (26 to 27 under each simulation). Warning: its dominant hue is only 7 degrees from First Snow's navy water; they
  differ by 33 L* (dark slate city vs white snow city), so they never look alike at a glance (see
  `docs/art/reviews/2026-12-05/nyc/nyc-siblings-after.png`). Fixed 2026-12-05 (app.js `TH.nyc` and `TH.nyhd`): the
  neon pink found / named colour 255,60,170 -> 255,109,209 (#FF6DD1, lifted from L* 59 to 67, same hot-pink hue), so
  it no longer sinks into the slate land 112,118,150 under protanopia and sits at least 20 Lab from the orange
  selection outline under simulated colour blindness (was 18.6). The orange outline itself is unchanged. The UI button colour (`css[4]`), which was the old pink exactly, follows it on nyc and nyhd: #ff3caa -> #ff6dd1 (the subway map keeps its own copy, #ff3caa).
  `map.colours.nyc/nyhd.classic.*` are no longer known issues. Sean's decision for the 2026-12-05 run: player-facing
  colour-blind readability fixes to the original looks are allowed, keeping each region's hues and look.
- **Do-not list for this theme:**
  - No skyline or ferry on a place to be named (frame props only on water and the land outside the city; the subway's
    skyline never on a borough, line or station).
  - No sprite under the answer panel, zoom buttons or header (groups that would be are left out).
  - No 9/11 memorial imagery (the Tribute in Light, the twin towers): One WTC is shown as today's building, nothing
    commemorative used as decoration.
  - No flags on the buildings or the statue; the statue is a landmark, not a mascot (no face, no costume use).
  - Landmarks only in their real order and proportions; no invented towers in their place.
- **Review log:**
  - 2026-12-05 art pass (NYC stream): skyline redrawn in Aseprite (order, proportions, light direction, statue facing
    the viewer); groups under the interface left out. art-director: pending (the lead runs it).
  - A New Yorker should review the skyline and the landmark choice before release.
