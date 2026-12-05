# New York City - Manhattanhenge

- **Region:** nyc   **Palette:** palettes/nyc-henge.hex (16 colours, exported from `web/js/themes.js`)
- **Motif:** the evening when the setting sun lines up with Manhattan's cross streets: rose water, a warm glow rising
  from the horizon (the bottom of the home view), peach boroughs, olive parks, a pale greige land outside the city,
  lilac historic districts, the skyline as a dark-plum silhouette with rose-gold lit left edges (the sun is in the
  west, on the left), and the sun going down over New Jersey west-northwest of Midtown with faint rays crossing open
  water at the street grid's angle.
- **Why it is special to this place:** the grid of 1811 is turned about 29 degrees east of north, so twice a year (late
  May and mid-July) the sun sets straight down every cross street; New Yorkers line 14th, 23rd, 34th, 42nd and 57th
  Streets to watch it. It is specific to Manhattan's plan.
- **Source(s):** AMNH Hayden Planetarium, "Manhattanhenge",
  <https://www.amnh.org/research/hayden-planetarium/manhattanhenge> (2026 dates May 29 and July 11 full sun; the grid
  "rotated east of north by about 30 degrees"; azimuth about 299 degrees; the view across the Hudson to New Jersey).
- **Changes in this pass (2026-12-05):**
  - Land outside the city (`ctx`, `kc.outside`, on all three maps) B49A8A -> C4ACA6: the grey-brown fell into the rose
    water under protanopia (CIE76 12.7 < 20, vt `map.colours` `land~water`). A lighter, pinker greige keeps New Jersey
    quiet and apart from the water, the subway's cream boroughs (dE00 15+) and the olive parks.
  - Historic districts (nyhd `land`) D4C2E6 -> C4B4EE: the new outside colour came within dE00 20 of the old lilac
    (rule `playable~other land`); a bluer lilac restores it, and the later step down to C4B4EE (art-director, round 1)
    moves it nearer the greige land outside the city in lightness (L* 76 against 72; it was 82). The districts and that
    land are close in greyscale and told apart mainly by hue (lilac against greige); the vt colour-blind rules still pass.
- **Distinctness vs siblings:** warm rose/peach hue (land 62, water 15 degrees), dominant L* 63. `check_distinct.py
  nyc`: vs Classic dE00 40, vs Harbor Day 20, vs First Snow 26 (warning: values only 3 L* apart; the hues are 93
  degrees apart, warm rose vs cold navy, and under every simulation they stay 22+ apart, so it is kept and noted).
- **Do-not list for this theme:**
  - The sun only where it really sets (bearing 280 to 318 degrees from Midtown, over New Jersey or the water), never on a
    borough, neighbourhood, district, park, line or station, never under the header, zoom buttons or game card.
  - No crowds or people drawn as props in the streets.
  - Not a generic "sunset" theme: the rays follow the grid's angle, the sun stays WNW of Midtown.
- **Review log:** 2026-12-05 palette fixes above (NYC stream). art-director: pending. A New Yorker should review before release.
