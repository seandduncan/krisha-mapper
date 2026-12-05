# New York State - Autumn in New York (original)

- **Region:** ny   **Palette:** palettes/new-york-classic.hex (15 colours)
- **Motif:** Fall: tan land, dark lake blue water with shoreline foam and ripples, maple leaves drifting on the lakes, geese flying south-west, Niagara Falls, a lake freighter and a Hudson sloop, tree clumps on the land around the state.
- **Why it is special to this place:** Fall foliage in the Adirondacks, Catskills and Hudson Valley is one of the state's best-known sights, and the state publishes a weekly foliage report.
- **Source(s):**
  - I LOVE NY, fall foliage report: <https://www.iloveny.com/things-to-do/fall/> (link not re-checked in this pass).
  - Niagara Falls State Park: <https://www.niagarafallsstatepark.com/> (unverified).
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
| ny-autumn / ny-lake-effect-snow | 20.1 | 20.3 | 20.1 | 17.3 | 6 | 13.9 | warn |

  Colour-blind check: `tools/check_themes.py` and the vt `map.colours` rules (normal, protanopia, deuteranopia, tritanopia). Original look, exempt. Fixed 2026-12-05 (app.js `TH.ny`): the selection outline 40,170,255 -> 109,197,255 (a lighter sky blue, +9 L*), now at least 20 Lab from the teal named colour under simulated colour blindness (was 15.8). `map.colours.ny.classic.*` is no longer a known issue. Sean's decision for the 2026-12-05 run: player-facing colour-blind readability fixes to the original looks are allowed, keeping each region's hues and look.
  Preview sheet: `docs/art/reviews/2026-12-05/themes/palette-ny-siblings.png`.
- **Do-not list for this theme:**
  - No state seal or flag.
  - Leaves stay on open water, never on a county.
  - Do not change the original palette (`app.js` `TH.ny`).
- **Review log:** 2026-12-05 art pass (themes stream): doc written, palette checked. art-director: pending (run by the lead). A person from the place has not reviewed it yet; recommended before release.
