# New York State - Lake-Effect Snow

- **Region:** ny   **Palette:** palettes/ny-lake-effect-snow.hex (16 colours)
- **Motif:** Snow-white land, a cold grey-blue lake, shore ice on Lakes Erie and Ontario, parallel snow bands streaming west-northwest to east-southeast across those two lakes, heavy snowfall over them and light snow elsewhere, a little snow lying on the land around the state.
- **Why it is special to this place:** Lake-effect snow off Lakes Erie and Ontario gives the Buffalo Southtowns, Tug Hill, Oswego and Syracuse some of the heaviest snowfall in the eastern United States; the National Weather Service in Buffalo tracks every event.
- **Source(s):**
  - NWS Buffalo, lake effect snow event archive: <https://www.weather.gov/buf/lesEventArchive> (link not re-checked in this pass).
  - NOAA Great Lakes Environmental Research Laboratory (lake ice): <https://www.glerl.noaa.gov/> (unverified).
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
| ny-autumn / ny-lake-effect-snow | 20.1 | 20.3 | 20.1 | 17.3 | 6 | 13.9 | warn |
| ny-great-lakes-summer / ny-lake-effect-snow | 19.2 | 18.5 | 17.9 | 7.4 | 4 | 1.0 | warn |

  Colour-blind check: `tools/check_themes.py` and the vt `map.colours` rules (normal, protanopia, deuteranopia, tritanopia). Revised 2026-12-05: surrounding land 140,148,160 -> 168,176,190 (it was 12.8 Lab from the lake under simulation), lying snow on it .4 -> .2 alpha (so it stays 10 Lab off the counties), selection outline 255,134,36 -> 255,140,40. Palette warnings: dominant hue close to Autumn (both blue lakes) but value differs (white vs tan land); vs Great Lakes Summer see that doc.
  Preview sheet: `docs/art/reviews/2026-12-05/themes/palette-ny-siblings.png`.
- **Do-not list for this theme:**
  - No storm-damage or disaster imagery: weather only.
  - Snow and bands never cover a county (scene surfaces open / water).
  - No ice on the ocean; Lake Huron, Simcoe, Oneida and the Finger Lakes are left alone.
- **Review log:** 2026-12-05 art pass (themes stream): doc written, palette checked. art-director: pending (run by the lead). A person from the place has not reviewed it yet; recommended before release.
