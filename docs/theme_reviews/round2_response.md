# Round 2 review: response (item → change)

Reviews answered: `round2_culture.md`, `round2_visual.md`, `round2_ux_perf_code.md`. Main (a18ca48, Baguio card fixes)
was merged first (`git pull --no-rebase`, no conflicts).

Evidence: `km-themes-test/shots_r3/` (every theme of every game: desktop 1280 × 800 home / play / zoom, phone
390 × 844 home / play / zoom, landscape 844 × 390 play; `hdr_*` header and zoom-column shots at nine sizes in home,
play and Learn; `hdr_tooltip_desk.png` re-taken), `km-themes-test/drag_r3/` (slow-drag contact sheets of every
non-original theme), and the scripts listed at the end. `tools/check_themes.py`: **0 themes failing** with the new
rules below.

## Cultural review (`round2_culture.md`)

| # | Item | Change |
|---|---|---|
| 1 must | Bay Lights ships read as rows of crosses | Ships redrawn lying flat (`ship()` in `art.js`): a long, fairly light hull (`#606686` over a darker lower row) is the widest part; a short deckhouse sits aft and low; warm deck lights run along the hull; anchor lights at bow and stern (offset, never stacked over the middle); the vertical 3-px reflection is gone, replaced by a broken horizontal shimmer one row under the hull that flickers sideways. Lengths 7-12 px (about a quarter are longer tankers), both headings. Looked at 1:1 on desktop and phone (`desk_mnl_night_*`, `phone_mnl_night_*`): they read as small ships, no crosses. |
| 1 must | Ships on a lattice | Scattered: `ANCHORAGE` is a fixed set of Poisson-disc samples in lon/lat (120.6-120.97° E, 14.43-14.77° N, at least 0.02° apart; fixed seed), so every ship keeps its place on the map while dragging (`drag_r3/sheet_mnl_night.png`). At each view up to 18 are drawn, each only where it and a 2-px margin sit on open water (≥ 5 px from any shore), at least 12 px (plus a length term) apart on screen, above the panel and clear of the zoom buttons. No grid or columns in any shot. |
| 2 | Manhattanhenge sun south-west, under the phone panel, on Brooklyn (nyhd) | `hengeSun()` rewritten: the sun is drawn on open water / sky only (`ok()`), never on any land (so never on the historic map's city blocks); the spot search scores west first, then north (upper left), then size; the disc is as large as the water allows (0.45-1 × the old size, from the coast distance field, losing at most a pixel of rim); its whole disc is above the panel (now the panel *with* the keyboard, see S-items) and, on the home screen, above the game card (lower 40 % kept free) and clear of the arrows. Where no disc fits there is no sun, only the glow. Home screen: the sun now sits in the Upper Bay / Hudson side, west of Lower Manhattan, not beside Middlesex/Monmouth. Doc reworded ("to the west-northwest … on open water only"; no "over New Jersey"). |
| 3 | Lake-Effect mask catches Huron, Simcoe, Oneida | `greatLakes()` now fills the two named polygons of `maps/ny.js` (`water[].name` = Lake Erie / Lake Ontario) on screen (even-odd scanline fill at pixel centres) and keeps only water pixels inside them. Huron / Georgian Bay, Lake Simcoe, Oneida Lake and the Finger Lakes get no ice, bands or heavy snow (`desk_ny_snow_home.png`). |
| 4 | Park Poster saguaros under Phoenix / Arizona | Removed (sprite, positions and doc); the pines carry the poster idea. Doc notes why. |
| 5 opt | Parol strings bunch on phones | Strings are short (22 map px, fading upward) and lanterns keep ≥ 24 CSS px apart sideways as well as 34 px in 2-D (see visual review). |
| 6 opt | Aurora "red-violet" | Doc only; left as "violet" (the art is unchanged). |

## Visual review (`round2_visual.md`)

| # | Item | Change |
|---|---|---|
| 1 | Parol: outline ≈ phase-B fill on the provinces map | Outline (`sel2`) changed from cyan `#40b7c5` to a silver `#b3bfcd` (a warm gold was tried first: it sat too close to the cream land, the named orange and the lanterns); the cyan phase-B fill is kept. Outline vs phase B now ≥ 20 (new rule). |
| 1 | Parol: four full-height strings, one over "Palawan" | Strings no longer run from the header: each shows 22 map px above the ring and fades out. A lantern needs its string column on open water ≥ 4 px from land, and the lantern + tails + string box must not touch any label (`c.lbl()`, from the label boxes of the last label pass); strings stay ≥ 24 CSS px apart sideways. |
| 2 | First Snow nyc phase B ≈ surrounding land (ΔE 9.1) | Re-tuned with the new rules: phase B `#3e688a` → clear harbor blue `#0070b0`, outline peach `#ffa571` → `#ffab81`. Blink B vs surrounding land now ≥ 15. nyhd First Snow (failed the new rules too): `sel` `#fffee9`, outline `#be8a00` (was `#ff9500`, which sat on the lamp lights), named yellow `#ffeb6f`. |
| 3 | Manhattanhenge sun on land | See cultural item 2. |
| 4 | Bay Lights lattice / crosses | See cultural item 1. |
| 5 | Palette icon reads as Pac-Man | Redrawn on a 16 × 16 grid as a classic painter's palette: kidney outline, a round thumb hole (lower left), four 2 × 2 paint dots (red, yellow, blue, green) clear of the edge, no notch. It is drawn at a size that maps the grid to whole device pixels at any UI zoom and DPR (`--ico`, set in `uiScale()`), so it is pixel-exact at 1×, 2× and 3× (also in Settings). Checked enlarged at 1× / 2× / 3×. |
| 6 | Aurora selected marker frame vs cream (ΔE 14.7) | New checker rule (`sel2` vs the cream frame ≥ 20) and re-tune: outline `#fff` → cool white `#f4f5ff`, phase B `#645f6b` → `#776977` (also now ≥ 15 from the surrounding land / Antarctica). Bay Lights failed the same rule (19.2): outline `#f0ff57` → `#edff4a`. |
| 7 | July bursts behind the zoom column | `fireworks()` takes `left`/`right` margins: bursts start only inside `[left, W − right]` (the zoom column in play, the carousel arrows on the home screen) and a burst carried under the controls by a drag is not drawn. |
| 8 | Checker gaps | All added, see "check_themes.py" below. `hdr_tooltip_desk.png` re-taken (current wording). |
| 9 opt | Great Lakes boat hull ≈ named red, sail ≈ selection white | Hull navy `#1c2c5c`, sails canvas `#e8dec4` (ΔE ≥ 8 from both blink fills). |
| 9 opt | Carousel arrows at 568 × 320 | Not changed (engine; out of this pass). |
| §4 note | First Snow shore lights not in `cols()` | Listed (`spark`), with the skyline lights. |
| §4 note | Bay Lights shore lights not in `cols().spark` | Listed (`BAYSHORE`), plus the shimmer colour. |

## UX / performance / code review (`round2_ux_perf_code.md`)

| # | Sev | Item | Change |
|---|---|---|---|
| 1 | S2 | `toString` / `constructor` theme key crashes start-up | `themes.js`: `GAME_GROUP` is a null-prototype map; every lookup goes through an own-property test (`own()`: `clean`, `ids`, `groupOf`, `current`, `find`, `resolve`, `next`). `app.js`: start-up uses `loadSafe()` (if checking ever throws it retries without the optional parts, so the game always opens), and import wraps `sanitize()` in try/catch with "That file isn't a Krisha Mapper backup". Tested: saves with `{toString:'henge'}`, `{constructor:'x', nyc:'snow'}`, `{hasOwnProperty:…, __proto__:…}` load with no error; an imported backup with a `toString` key opens the dialog and applies `nyc: snow` (`r3ux.py`). |
| 2 | S3 | Map behind Settings not repainted | `update()` lets one forced repaint (`P.redraw`, set by `retheme()`) through while a dim dialog is open; the loop still sleeps otherwise. Tested: the map beside the sheet changes when a theme is picked. |
| 3 | S3 | Settings click shows a toast over the sheet | Settings clicks are quiet (`set(id, true)`), like the arrow keys; the check mark and the repainted map are the feedback. |
| 4 | S3 | Button hidden in Learn on ≤ 360 px phones | `#main.playing:not(.learning) #hthm{display:none}`. Checked at 320 × 568 and 360 × 640 in Learn (`hdr3.py`). |
| 5 | S3 | Fly-over: button shows the departing region; a tap is dropped | `renderCard(k)` passes the card's game to `KM_THEMES.sync(k)`, so the tooltip and label name the destination's theme while flying; the button is dimmed (`.wait`, `aria-busy`). A tap or T during the flight is kept (`.queued`: accent border, tooltip "Next theme on arrival") and applied by `KM_THEMES.flush()` when `goTo` ends, to the new region, with the usual toast. |
| 6 | S2 (main) | 568 × 320: zoom-in under the header | `fitZoom()` measures the room between the header and the resting answer panel: a column where it fits, a row of three (`.zoom.row`) where it doesn't (568 × 320, 640 × 360, 667 × 375; 480 × 300 too), hidden (`.zoom.off`, pinch / wheel / keys still zoom) only if not even one button fits. Runs on mode change, resize, keyboard toggle and after the panel slides in. `hdr3.py` checks 9 viewports × 4 games × home / play / Learn: the zoom-in button is always below the header and is what a tap at its centre hits (840 × 390 keeps the column). |

### Also changed while checking the shots

* Scenes now get the panel **as it shows** (`bottom` = sheet + keyboard when the keyboard is up, `visDockG`), not
  just the sheet: on phones, where the keyboard is usually up, suns, lanterns, ships and bursts were placed behind
  the keyboard half of the panel. This is the cause of the round-1/round-2 "Henge sun under the phone panel" and of
  a parol half under the panel in the first round-3 phone shot.
* New deco inputs: `left` (home-screen arrow), `home`, `css` (map px per CSS px), `lbl()` (label hit test).

## check_themes.py: added rules (hard for new themes)

| rule | threshold | found |
|---|---|---|
| scene colours declared | every theme scene returns a non-empty `cols()` | `nycday`, `nycsnow`, `hdday`, `hdsnow`, `subday`, `subsnow`, `nysummer` had `{}`: all now declare skyline silhouettes (`sky`), skyline lights, shore lights, glints and snow (`spark`), boats (`boat`) and birds (`fly`) |
| marker frame selected~unselected | `sel2` ΔE ≥ 20 from the cream marker frame | Aurora 14.7, Bay Lights 19.2 → re-tuned |
| outline~blink B | `sel2` ΔE ≥ 20 from `selb` | Parol 2.9, and nine more themes whose phase B was close to the outline (Desk, Park, Lake-Effect, Summer, Day, Henge nyc / nyhd, Habagat, Dawn) → `selb` re-tuned (see table below) |
| blink A / B~surrounding | each blink fill ΔE ≥ 15 from `ctx` | First Snow nyc 9.1 (B), First Snow nyhd 7.6 (A), Harbor Day nyhd 12.0 (A), Aurora 8.9 (B) → re-tuned |
| scene on surrounding~named / ~outline / ~land | `ctx` shapes ≥ 15 / 15 / 10 | Park Poster pines 13.1 from the named olive → pines spruce `#143838` |
| scene skyline~land / ~outline | `sky` ≥ 10 / 12 | Harbor Day nyhd stoops 5.5 → limestone `#d6bea0` |
| scene boats~named / ~outline / ~blink | `boat` ≥ 8 / 12 / 8 | Summer sail vs selection 1.7 → canvas sails; ferry orange vs Harbor Day peach 7.9 → peach `#ed955c` |
| scene fliers~outline | `fly` ≥ 12 | all pass |

`tools/tune_palette.py` takes several games at once (`phi,php`) so a shared `all` palette is tuned for both.
`docs/theme_checks.md` regenerated; `docs/themes.md` palette tables regenerated (`tools/theme_doc.py`) and text
updated.

### Palette changes (old → new)

| theme · game | field | old → new |
|---|---|---|
| Aurora · world | sel2 / selb | `#ffffff` / `#645f6b` → `#f4f5ff` / `#776977` |
| Desk Globe · world | sel2 / selb / named red | `#ac0061` / `#c70864` / `#e0594f` → `#7c055f` / `#d10b5f` / `#e25c4c` |
| Park Poster · usa, usc | selb | `#5c391c` → `#633c1b` |
| Lake-Effect Snow · ny | selb | `#f57c17` → `#b94e00` |
| Great Lakes Summer · ny | selb | `#ff239a` → `#ff2a8f` |
| Harbor Day · nyc | selb / named red / named peach | `#ff2ba9` / `#df1c2a` / `#ee945b` → `#fe6c74` / `#d8051f` / `#ed955c` |
| Harbor Day · nyhd | sel | `#f8fff7` → `#fefffc` |
| Manhattanhenge · nyc | selb | `#3c3b4f` → `#484856` |
| Manhattanhenge · nyhd | sel2 | `#001a28` → `#2e1c00` |
| First Snow · nyc | sel2 / selb | `#ffa571` / `#3e688a` → `#ffab81` / `#0070b0` |
| First Snow · nyhd | sel / sel2 / named yellow | `#ffffff` / `#ff9500` / `#ffe468` → `#fffee9` / `#be8a00` / `#ffeb6f` |
| Parol Season · phi, php | sel2 | `#40b7c5` → `#b3bfcd` |
| Habagat · phi, php | selb | `#463e44` → `#544b4f` |
| Laguna Dawn · mnl | selb | `#f346a3` → `#c844ff` |
| Bay Lights · mnl | sel2 | `#f0ff57` → `#edff4a` |

## Tests run (all against this clone)

* `python3 tools/check_themes.py`: themes failing 0.
* `km-themes-test/themetest.py`, `r3ux.py` (new: damaged-save load and import, Settings repaint and quiet
  toast, fly-over state and queued tap), `hdr3.py` (new: header fit, Learn button, zoom column at 9 viewports),
  `drag.py` → `drag_r3/`, `themeshots.py` → `shots_r3/` (page errors: none), `movers.py`, `keys.py`, `keys2.py`,
  `backup.py`, `imp2.py`, `clip.py`, `errchk.py`.
* `/home/claude/test/{e2e,bagtest,confirm,facts,find,clip}.py` with their root repointed to this clone.

Results: check_themes 0 failing; themetest 27/27 (its fly-over check now expects the round-3 behaviour: nothing
changes mid-flight, the tap is applied once on arrival); r3ux 12/12; hdr3 108/108 (BAD 0); bagtest 60/60; e2e all
pass; keys, keys2, backup, imp2 (11 damaged backups), errchk, confirm, facts, find: no errors; themeshots and drag:
page errors none; movers: only the blocked web-font requests. `clip.py` reports the same desktop `#ctitle` 2-px
vertical overflow on the home card as on main (pre-existing, not from themes). Deco cost (artcost.py, desktop):
every theme scene 0.1-1.9 ms per frame.

## Not changed

* Carousel `<` / `>` boxes under the menu / Settings buttons at 568 × 320 on the home screen (pre-existing, visual
  review item 9, optional).
* Aurora doc "red-violet" (optional).
* Reduced-motion drift of the home globe's clouds and classic subway trains (pre-existing on main, S3).
