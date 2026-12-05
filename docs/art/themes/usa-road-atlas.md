# United States - Road Atlas (original)

- **Region:** usa   **Palette:** palettes/united-states-classic.hex (14 colours)
- **Motif:** A vintage road atlas: pale blue water with engraved water-lining along the coasts, graticule, a compass rose in the Pacific, a schooner in the Gulf (states) or an airmail biplane (capitals), cream land.
- **Why it is special to this place:** The fold-out and spiral road atlas is how Americans planned road trips for a century; water-lining is the engraver's way of drawing coasts on those maps.
- **Source(s):**
  - David Rumsey Map Collection (US road maps and atlases, 1920s-1950s): <https://www.davidrumsey.com/> (link not re-checked in this pass).
- **Personal link (optional):** none recorded.
- **Distinctness vs siblings:** `check_distinct.py usa --root <palettes>` (exit 0, warnings only) and `tools/check_themes.py` (pass).
  Palette file: generated for the check from `web/js/themes.js` (the colours in use; roles: ocean = `oc[1]`, ocean_shadow = `oc[2]`, land, border = land x `bord`, context_land = `ctx`, selected = `sel2`, selected_blink = `sel`, found = `sol[0]`, named = `sol`, ui_bg = `css[0]`, accents = `css[3]`). The palettes stream writes the committed `.hex`.

| Theme | Dominant hue (deg) | Dominant L* (land+ocean mean) | Colours | Roles |
|---|---|---|---|---|
| usa-fourth-of-july | land neutral, ocean 291 | 46 | 16 | yes |
| usa-park-poster | land 91, ocean 217 | 62 | 16 | yes |
| usa-road-atlas | land 93, ocean 236 | 81 | 14 | yes |
| Pair | dE00 normal | protan | deutan | tritan | d hue | d L* | Result |
|---|---|---|---|---|---|---|---|
| usa-fourth-of-july / usa-road-atlas | 36.6 | 35.9 | 36.1 | 34.2 | 56 | 34.4 | ok |
| usa-park-poster / usa-road-atlas | 16.3 | 16.1 | 16.3 | 16.0 | 19 | 19.0 | warn |

  Colour-blind check: `tools/check_themes.py` and the vt `map.colours` rules (normal, protanopia, deuteranopia, tritanopia). Original look, exempt. Fixed 2026-12-05 (app.js `TH.usa`, shared by US capitals): the selection outline 20,200,90 -> 55,205,110 (a lighter, softer highway green, +2 L*) and named colour 4 (the brown) 150,84,60 -> 149,86,66, so named 0 vs 4 is at least 6 and the outline at least 20 Lab from every named colour, the sea and the land under simulated colour blindness (it was 11.8 from the gold under deuteranopia). `map.colours.usa/usc.classic.*` are no longer known issues. Still open (check_themes only, original look): the context land is 6.9 from the land. Sean's decision for the 2026-12-05 run: player-facing colour-blind readability fixes to the original looks are allowed, keeping each region's hues and look.
  Preview sheet: `docs/art/reviews/2026-12-05/themes/palette-usa-siblings.png`.
- **Do-not list for this theme:**
  - No brand names or logos of real atlas publishers.
  - No state flags or seals.
  - Do not change the original palette here (`app.js` `TH.usa`).
- **Review log:** 2026-12-05 art pass (themes stream): doc written, palette checked. art-director: pending (run by the lead). A person from the place has not reviewed it yet; recommended before release.
