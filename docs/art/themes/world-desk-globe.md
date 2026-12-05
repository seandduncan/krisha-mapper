# The World - Desk Globe

- **Region:** world   **Palette:** palettes/world-desk-globe.hex (16 colours)
- **Motif:** A classroom globe on a full brass meridian ring and stand, in a wood-panelled study: pale printed sea with faint graticule, cream land, political-map colours for named countries, brass ticks and pole pivots.
- **Why it is special to this place:** The desk globe is how most people first met the whole world: printed political colours and a meridian ring are a shared, non-national picture of the Earth.
- **Source(s):**
  - Library of Congress, Geography and Map Division, globe collection (terrestrial globes on meridian rings): <https://www.loc.gov/collections/> (unverified exact collection URL).
- **Personal link (optional):** none recorded.
- **Distinctness vs siblings:** `check_distinct.py world --root <palettes>` (exit 0, warnings only) and `tools/check_themes.py` (pass).
  Palette file: generated for the check from `web/js/themes.js` (the colours in use; roles: ocean = `oc[1]`, ocean_shadow = `oc[2]`, land, border = land x `bord`, context_land = `ctx`, selected = `sel2`, selected_blink = `sel`, found = `sol[0]`, named = `sol`, ui_bg = `css[0]`, accents = `css[3]`). The palettes stream writes the committed `.hex`.

| Theme | Dominant hue (deg) | Dominant L* (land+ocean mean) | Colours | Roles |
|---|---|---|---|---|
| world-aurora | land neutral, ocean 274 | 33 | 15 | yes |
| world-blue-marble | land 135, ocean 282 | 37 | 14 | yes |
| world-desk-globe | land 95, ocean 247 | 83 | 16 | yes |
| Pair | dE00 normal | protan | deutan | tritan | d hue | d L* | Result |
|---|---|---|---|---|---|---|---|
| world-aurora / world-desk-globe | 41.3 | 40.8 | 41.2 | 40.8 | 27 | 49.5 | ok |
| world-blue-marble / world-desk-globe | 34.1 | 32.2 | 32.2 | 36.4 | 40 | 45.7 | ok |

  Colour-blind check: `tools/check_themes.py` and the vt `map.colours` rules (normal, protanopia, deuteranopia, tritanopia). Revised 2026-12-05: named pink 223,117,171 -> 225,111,172 and teal 38,142,164 -> 46,141,162 (they were 2.8 Lab apart under colour-blindness simulation). Palette warnings: two near-equal sea shades (the printed sea is meant to be flat) and context land close in value to the sea (they differ in hue; check_themes surrounding~sea 26.6).
  Preview sheet: `docs/art/reviews/2026-12-05/themes/palette-world-siblings.png`.
- **Do-not list for this theme:**
  - No colonial-era globe imagery (empire colours, period place names).
  - No real maker's cartouche or brand.
  - The brass ring and stand stay on space, never on the map.
- **Review log:** 2026-12-05 art pass (themes stream): doc written, palette checked. art-director: pending (run by the lead). A person from the place has not reviewed it yet; recommended before release.
