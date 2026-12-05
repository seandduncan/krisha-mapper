# New York State - Great Lakes Summer

- **Region:** ny   **Palette:** palettes/ny-great-lakes-summer.hex (16 colours)
- **Motif:** A sunny day on Lakes Ontario and Erie: bright blue water with sparkles, small boats with canvas sails on the two lakes (only where the whole boat fits on open water), gulls, summer-green land.
- **Why it is special to this place:** New York is the one state on both Lake Erie and Lake Ontario, and summer sailing out of Rochester, Oswego and Sodus Bay and along the Great Lakes Seaway Trail is part of upstate life.
- **Source(s):**
  - Great Lakes Seaway Trail (National Scenic Byway along Lakes Erie and Ontario and the St. Lawrence): <https://seawaytrail.com/> (link not re-checked in this pass).
- **Personal link (optional):** none recorded.
- **Distinctness vs siblings:** `check_distinct.py ny --root <palettes>` (exit 0, warnings only) and `tools/check_themes.py` (pass).
  Palette file: generated for the check from `web/js/themes.js` (the colours in use; roles: ocean = `oc[1]`, ocean_shadow = `oc[2]`, land, border = land x `bord`, context_land = `ctx`, selected = `sel2`, selected_blink = `sel`, found = `sol[0]`, named = `sol`, ui_bg = `css[0]`, accents = `css[3]`). The palettes stream writes the committed `.hex`.

| Theme | Dominant hue (deg) | Dominant L* (land+ocean mean) | Colours | Roles |
|---|---|---|---|---|
| ny-autumn | land 99, ocean 268 | 56 | 15 | yes |
| ny-great-lakes-summer | land 119, ocean 265 | 71 | 16 | yes |
| ny-lake-effect-snow | land neutral, ocean 261 | 70 | 16 | yes |
| Pair | dE00 normal | protan | deutan | tritan | d hue | d L* | Result |
|---|---|---|---|---|---|---|---|
| ny-autumn / ny-great-lakes-summer | 14.1 | 12.1 | 10.4 | 17.7 | 20 | 15.0 | warn |
| ny-great-lakes-summer / ny-lake-effect-snow | 19.2 | 18.5 | 17.9 | 7.4 | 4 | 1.0 | warn |

  Colour-blind check: `tools/check_themes.py` and the vt `map.colours` rules (normal, protanopia, deuteranopia, tritanopia). Revised 2026-12-05: named red 206,40,38 -> 218,11,24 and dark green 30,90,40 -> 28,90,43 (they were 1.9 Lab apart under protanopia). Open issue: the palette check warns that Summer is close to Autumn (mean 14.1, collapsing to 10.4 under deuteranopia: pale green and tan land look alike to red-green colour-blind players) and close in value to Snow (white vs pale green land, dL* 1). A deeper green land was tried and broke the named~land rules under simulation; see the decision item in the stream report.
  Preview sheet: `docs/art/reviews/2026-12-05/themes/palette-ny-siblings.png`.
- **Do-not list for this theme:**
  - Nothing on the Finger Lakes: at this scale they lie inside counties and decorating them would point at them.
  - No resort or brand imagery.
  - White sails would match the selection: sails are canvas, hulls navy.
- **Review log:** 2026-12-05 art pass (themes stream): doc written, palette checked. art-director: pending (run by the lead). A person from the place has not reviewed it yet; recommended before release.
