# New York City - First Snow

- **Region:** nyc   **Palette:** palettes/nyc-snow.hex (16 colours, exported from `web/js/themes.js`)
- **Motif:** a snowy winter night: slate-navy water with a few small ice floes (irregular cyan plates fixed to the water
  away from the shores), snow-white boroughs, pale snowy-blue parks and cemeteries, a slate land outside the city, warm
  lights along the shore, the skyline's warm windows with snow on every roof line, and falling snow.
- **Why it is special to this place:** the first snowfall turns the city quiet and white; after a long cold snap the
  Hudson and East River carry ice, as in late January 2026.
- **Source(s):** "Chilled New York City", NASA Earth Observatory, 28 January 2026,
  <https://science.nasa.gov/earth/earth-observatory/chilled-new-york-city/> (ice on the Hudson and East River after more
  than a week below freezing).
- **Weather:** the snow falls only on open water and the sky (`U.snowfall(..., 'open')`, 1 flake per 80 px, 1 px,
  whole pixels, the theme's own SNOW white), so it never covers a place to tap or read; checked at the home view and at
  2x zoom on phone and laptop (`docs/art/reviews/2026-12-05/nyc/`). Floes are whole plates or none (never a stray
  flake), ΔE 14+ from the white city and the pale parks.
- **Changes in this pass (2026-12-05):**
  - Land outside the city (`ctx`, `kc.outside`, all three maps) 606A7E -> 72768A: the slate was within CIE76 15.9 of
    the navy water under simulated colour blindness (vt `map.colours` `land~water`, needs 20).
  - Historic districts' selection outline (nyhd `sel2`) 1E1E0F -> 121800: 17.4 < 20 from named colour 0 (crimson)
    under simulation.
- **Distinctness vs siblings:** cold navy water, neutral white land, dominant L* 60. `check_distinct.py nyc`: vs
  Classic dE00 28 (33 L* apart: white city vs slate), vs Harbor Day 22, vs Manhattanhenge 26.
- **Do-not list for this theme:**
  - No snow on the places to name (no drifts painted on boroughs beyond their own white fill, no flakes over land).
  - No Christmas or other religious decoration (trees, stars, wreaths) as theme props.
  - No dense blizzard: the map must stay readable; floes stay few and away from shores.
- **Review log:** 2026-12-05 palette fixes above (NYC stream). art-director: pending. A New Yorker should review before release.
