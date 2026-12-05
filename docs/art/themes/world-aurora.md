# The World - Aurora

- **Region:** world   **Palette:** palettes/world-aurora.hex (15 colours)
- **Motif:** The night side of the Earth: quiet grey land, a dark sea with a faint moonlit sheen, the auroral ovals drawn on the globe around both geomagnetic poles (a bright line with a dithered glow on water, a translucent veil over land), rays at the limb against space, violet atmosphere rim, bright named colours.
- **Why it is special to this place:** Seen from orbit the aurora is a ring around each magnetic pole at about 67 degrees magnetic latitude; the northern ring crosses Alaska, northern Canada, southern Greenland, northern Scandinavia and Siberia. It is a whole-Earth phenomenon, so it fits a world map without favouring a country.
- **Source(s):**
  - NOAA Space Weather Prediction Center, "Aurora - 30 Minute Forecast" (the auroral oval as a ring round the pole): <https://www.swpc.noaa.gov/products/aurora-30-minute-forecast> (link not re-checked in this pass).
  - NASA Earth Observatory, astronaut photographs of the aurora from the International Space Station (green base, red/violet tops): <https://earthobservatory.nasa.gov/> (search "aurora ISS"; unverified which image).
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
| world-aurora / world-blue-marble | 16.2 | 15.1 | 14.7 | 8.5 | 8 | 3.8 | warn |
| world-aurora / world-desk-globe | 41.3 | 40.8 | 41.2 | 40.8 | 27 | 49.5 | ok |

  Colour-blind check: `tools/check_themes.py` and the vt `map.colours` rules (normal, protanopia, deuteranopia, tritanopia). Revised 2026-12-05: surrounding land `ctx` 74,79,88 -> 74,71,75 (Antarctica and context land now stand 20 Lab off every sea shade for every player; `map.colours` land~water was 16.8) and named violet 210,145,252 -> 209,144,252 (pink~violet under deuteranopia was 6.0). The palette-level check warns that Aurora and Blue Marble share a dark blue sea and similar mean value; in play they differ clearly (grey night land and glowing rings vs realistic landscape; the `distinct` rule of `tools/check_themes.py` passes: land 36, surrounding 19). A teal-black night sea was tried and broke the named~sea and selection rules.
  Preview sheet: `docs/art/reviews/2026-12-05/themes/palette-world-siblings.png`.
- **Do-not list for this theme:**
  - No national or Indigenous aurora legends, figures or symbols as decoration.
  - Green never means "selected": the rim is violet and the selection is white/mauve.
  - The veil never covers the selected country and stays within the glow rule caps (`docs/theme_checks.md`).
- **Review log:** 2026-12-05 art pass (themes stream): doc written, palette checked. art-director: pending (run by the lead). A person from the place has not reviewed it yet; recommended before release.
