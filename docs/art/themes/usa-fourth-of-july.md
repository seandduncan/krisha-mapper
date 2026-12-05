# United States - Fourth of July

- **Region:** usa   **Palette:** palettes/united-states-july.hex (16 colours)
- **Motif:** Independence Day night: navy sea, moonlit pale land, fireworks (peony bursts with a white flash, bright star heads and short trails) over open water and the sky beside the globe.
- **Why it is special to this place:** The Fourth of July is the most widely shared public celebration in the country, and fireworks have marked it since 1777; John Adams wrote on 3 July 1776 that the day should be solemnised with "illuminations".
- **Source(s):**
  - John Adams to Abigail Adams, 3 July 1776, Founders Online (National Archives): <https://founders.archives.gov/documents/Adams/04-02-02-0016> (link not re-checked in this pass).
  - Library of Congress, "Today in History - July 4": <https://www.loc.gov/item/today-in-history/july-04/> (unverified).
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
| usa-fourth-of-july / usa-road-atlas | 36.6 | 35.9 | 36.1 | 34.2 | 56 | 34.4 | ok |

  Colour-blind check: `tools/check_themes.py` and the vt `map.colours` rules (normal, protanopia, deuteranopia, tritanopia). Revised 2026-12-05: selection outline 228,255,0 -> 237,240,7 (it was 17.5 Lab from a named colour under simulation); bursts redrawn from a dotted ring to peonies with trails. Fix round 1 (art-director): each burst is centred on a whole pixel and drawn from one spoke table mirrored into all eight octants (0 deg, 22.5 deg as 2:1 steps, 45 deg as 1:1 steps; 8 or 16 spokes), and stars burn out by stepping down two darker, hue-shifted steps per firework colour (`FW_DIM`) instead of alpha, so no in-between colours (such as the stray #608BB0) appear; the rising shell is a solid three-step trail. Fix round 2: one droop for the whole burst (`round(f*f*5)` px), so the spokes stay clean staircases as it falls. Shots: mid-flight `usa-july-laptop-play-burst.png`, burn-out `usa-july-laptop-play-burnout.png`, zoom strip `usa-july-burst-zoom-strip.png` (all in `docs/art/reviews/2026-12-05/themes/after/`). Shot: `docs/art/reviews/2026-12-05/themes/after/usa-july-laptop-play-burst.png`. Palette warning: the selection outline is close in value to the pale land; it differs strongly in hue and check_themes outline~land is 41.
  Preview sheet: `docs/art/reviews/2026-12-05/themes/palette-usa-siblings.png`.
- **Do-not list for this theme:**
  - No flags, eagles, political or military symbols: fireworks only.
  - Bursts only over open water clear of every coast and over sky; never on a state.
  - No flashing faster than the selection blink; reduced motion freezes three bursts.
- **Review log:** 2026-12-05 art pass (themes stream): doc written, palette checked. art-director: pending (run by the lead). A person from the place has not reviewed it yet; recommended before release.
