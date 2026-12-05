# United States - Park Poster

- **Region:** usa   **Palette:** palettes/united-states-park.hex (16 colours)
- **Motif:** The flat, bold colours of the late-1930s national-park travel posters: deep teal sea in two flat coast bands, sand land, rust/forest/mustard/slate/plum/sage named states, a striped poster sun in the Pacific, spruce pines across Canada, birds.
- **Why it is special to this place:** The national-park posters made under the WPA Federal Art Project (1938-41) are one of the best-known American graphic styles and are tied to the parks themselves.
- **Source(s):**
  - Library of Congress, "Work Projects Administration Poster Collection": <https://www.loc.gov/collections/works-progress-administration-posters/> (link not re-checked in this pass).
  - National Park Service, history of the WPA park posters (unverified page).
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
| usa-fourth-of-july / usa-park-poster | 26.2 | 24.2 | 24.4 | 22.0 | 74 | 15.3 | ok |
| usa-park-poster / usa-road-atlas | 16.3 | 16.1 | 16.3 | 16.0 | 19 | 19.0 | warn |

  Colour-blind check: `tools/check_themes.py` and the vt `map.colours` rules (normal, protanopia, deuteranopia, tritanopia). No change on 2026-12-05 (passes both colour checks). Palette warning: Park Poster and Road Atlas share warm sand land (hue 19 degrees apart); they differ by sea (teal bands vs pale blue, check_themes sea 35) and named colours.
  Preview sheet: `docs/art/reviews/2026-12-05/themes/palette-usa-siblings.png`.
- **Do-not list for this theme:**
  - Borrow the graphic style only, never a poster's imagery or text.
  - No stereotyped Native American imagery used by some period posters.
  - No cactus or landmark south of the border that hints at a state (saguaros were removed).
- **Review log:** 2026-12-05 art pass (themes stream): doc written, palette checked. art-director: pending (run by the lead). A person from the place has not reviewed it yet; recommended before release.
