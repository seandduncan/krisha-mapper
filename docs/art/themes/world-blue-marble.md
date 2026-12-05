# The World - Blue Marble (original)

- **Region:** world   **Palette:** palettes/world-classic.hex (14 colours)
- **Motif:** Realistic landscape colours on a spinning pixel globe over a starfield, with the Moon, a shooting star and a satellite; named countries in six bright colours. This is also the home-screen globe and the app icon.
- **Why it is special to this place:** It is the Earth as one place: the Blue Marble photograph taken by the Apollo 17 crew on 7 December 1972 is the best-known image of the whole Earth, and the game opens on that view.
- **Source(s):**
  - NASA, "The Blue Marble" (AS17-148-22727), Apollo 17, 7 December 1972: <https://images.nasa.gov/details/as17-148-22727> (link not re-checked in this pass).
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
| world-blue-marble / world-desk-globe | 34.1 | 32.2 | 32.2 | 36.4 | 40 | 45.7 | ok |

  Colour-blind check: `tools/check_themes.py` and the vt `map.colours` rules (normal, protanopia, deuteranopia, tritanopia). Original look, exempt from the hard rules. Fixed 2026-12-05 (app.js `TH.world`): the found cyan, named colour 0, 47,211,224 -> 33,197,210 (#21C5D2, about 5 L* darker, same hue) and the selection outline 0,255,120 -> 9,255,124 (no visible change), so the outline is at least 20 Lab from every named colour, the ocean and the "Show me" colour under normal vision and simulated protanopia, deuteranopia and tritanopia (it was 16.2 from the cyan under tritanopia). Darkening the outline itself, as the round-1 review suggested, made it closer to the cyan; darkening the cyan a little fixed it. `map.colours.world.classic.*` is no longer a known issue. The UI accent (`css[3]`), which was the old cyan exactly, follows it: #2fd3e0 -> #21c5d2. Sean's decision for the 2026-12-05 run: player-facing colour-blind readability fixes to the original looks are allowed, keeping each region's hues and look.
  Preview sheet: `docs/art/reviews/2026-12-05/themes/palette-world-siblings.png`.
- **Do-not list for this theme:**
  - No national symbols, flags or landmarks on the globe: it stays the whole Earth.
  - Stars and space effects stay off the countries (scene surfaces).
  - Do not change the original palette here: it is the engine palette in `app.js` (`TH.world`); its colour-blind gaps are a decision item.
- **Review log:** 2026-12-05 art pass (themes stream): doc written, palette checked. art-director: pending (run by the lead). A person from the place has not reviewed it yet; recommended before release.
