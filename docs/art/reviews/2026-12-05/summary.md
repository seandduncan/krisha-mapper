# Art pass 2026-12-05: summary

Branch `art-pass/2026-12-05`, merged into `main`, which deploys the web version. Seven streams ran as Opus subagents in
their own worktrees: Easter egg, geography, Philippines, UI and devices, NYC, moving sprites, and World/US/NY themes. I
merged them, ran the reviewers and fixed what they flagged.

## 1. The Easter egg (top priority)
**What changed**
- Sean and Krisha are now hand-animated, frame by frame, in Aseprite. The files are `art/egg/couple-spring.aseprite`
  and `couple-snow.aseprite`: 91 frames of 64x67 each.
- The frames reach the game only through `tools/aseprite/png_to_sp.py`, which generates `web/js/gen/egg_figures.js`.
  Their colours map to the egg's four-light colour keys. The egg picks frames from a timeline by `T`, so
  `KM_EGG.frame(W,H,T)` stays a pure function of time.
- The story runs: they look at the river, glance at each other, lean in, then kiss in three beats (touch, press,
  settle). Then they part with her head leading, settle with his arm round her, rest with offset breathing, nuzzle,
  and end on a slow breathing loop.
- Likeness:
  - Sean: sandy-blonde buzz cut, a warmer three-tone beard, a light eye, a hoop earring, a blue/cream/rust plaid
    button-up, taller.
  - Krisha: long straight black hair with a centre part and staggered strand highlights, winged liner, hoops, a black
    top with cream polka dots. In snow both wear winter coats.
- Scene (still procedural, in `web/js/egg.js`): Rainey Park across the East River to Roosevelt Island and Manhattan.
  - A lamp pool that reaches the bench, with a lamp rim and a bench shadow.
  - A backlight rim at sunset.
  - A boat that crosses on a 90 s path.
  - On tall screens, canopies framing the couple and a shadowed foreground with paving lines leading to the bench.
  - The Octagon pushed back to far grey.

**Review:** all four `pixel-art-*-reviewer` agents and `art-director` passed in round 3 (fix round 2 of the 4 allowed).

| Reviewer | Round 1 | Round 2 | Round 3 |
|---|---|---|---|
| art-director | HOLD | HOLD | PASS |
| composition | 76 | 79 | **PASS 84** |
| style | 69 | 79 | **PASS 84** |
| animation | 78 | PASS 89 | **PASS 92** |
| interaction | PASS 81 | PASS 86 | **PASS 92** |

**Checks:**
- `tools/checks/egg_motion.py`: 45/45. It checks that frames match the exports, the timeline order, that they stay on
  the seat, that nothing pops, that he is taller, and that heads match across moods and sizes.
- `pipeline/egg_test.py`: 182/182.

**Where to watch:**
- Before: `easter-egg/before/`.
- After:
  - `easter-egg/round3/`: stills and strips at 422x195 and 195x422, close-ups, onion skins, and
    `spring_kiss_settle_t05-15.gif` / `snow_kiss_settle_t05-15.gif`.
- Review notes: `easter-egg/round1/`, `round2/` and `round3-review/`.

**Honest note:** in round 1 some in-between frames were composed by a script from the hand-drawn key frames, then
imported, timed and cleaned up in Aseprite. Later rounds were fixed pixel by pixel.

## 2. Other areas
| Area | What was elevated | Before / after |
|---|---|---|
| Geography | Info-card facts fixed. Names, tap-mask size and card facts are checked by script against sourced references (MTA, NTA, LPC, PSGC). Sources are in `geography.md`. | `geography.md` |
| Philippines, Metro Manila, Baguio | Habagat and Parol redrawn. The flag's sun emblem is replaced by a natural low sun. Parol and boats redrawn. Every motif is sourced. Colour-blind fixes. 10 theme docs. `cultural-reviewer` and `art-director` PASS. | `philippines/before/`, `after/`, `previews/` |
| NYC games | Skyline landmarks (Statue of Liberty, One WTC, Brooklyn Bridge, Empire State, Chrysler) drawn in Aseprite in true order and proportion, through `png_to_sp`. Colour-blind fixes. Theme docs. art-director PASS. | `nyc/*-before.png` / `*-after.png` |
| Moving sprites | Bangka, sloop, ferry, laker and biplane redrawn. Whole-pixel paths, mirrored only where they turn (`sprites.path` check). | `sprites/*-before-after.png` |
| World / US / NY themes | Colour-blind fixes, including the classic palettes. Fireworks. Theme docs. Every theme's palette exported to `palettes/`. | `themes/before/`, `after/`, `themes/palette-*-siblings.png` |
| App icon | Drawn in Aseprite at 64x64, exported as Icon Composer layers. Default, dark, clear and tinted checked. All reviewers PASS. | `themes/icon-before-homescreen.png` / `icon-after-homescreen.png`, `hero/icon-round2/` |
| Home globe | 16 colours with three hard light bands, clouds that turn with the spin, sized clear of the UI, arrows under the disc on phones. All reviewers PASS. | `themes/globe-spin-strip.png` / `-after.png`, `hero/globe-round2/` |
| UI | One Aseprite 9-slice pixel frame for every panel, button, key and field. Pixel icons. 44 px touch targets. States are palette swaps. | `ui/before-*` / `after-*`, `ui/round2/` |
| Drag, pan, zoom | The map canvas sits on whole device pixels from a whole-pixel origin: no shimmer or drift on computers and tablets. The skyline measures the zoom buttons where they stop. A third thin-land pass keeps thin islands whole at the new scale. | `drag/before-*` / `after-*` |
| Devices | Phone, landscape phone, tablet both ways, laptop and wide, for home, play and dialogs. | `devices/before/`, `devices/after/`, `devices/final/` |

## 3. New checks
All are plain CLI tools with exit codes:
- `tools/checks/geo_names.py`, `geo_mask.py`, `geo_facts.py`: names and counts, tap-mask pixels, card facts against
  sourced data.
- `tools/checks/egg_motion.py` (`--frames-only` in CI) and `globe_colours.py`.
- `tools/aseprite/png_to_sp.py --check`: generated sprite code must match the exports.
- `tools/themes/export_palettes.py --check`: theme palettes must match the registry.
- `tools/vt`:
  - `motion.align`: whole device pixels, a whole-pixel origin and camera, art that matches the tap mask after drag,
    fling, zoom and rotation.
  - `sprites.path`.
  - `map.borders`, now reading a place's fill from its inner pixels.
  - Tablet and laptop layout viewports.
- `tools/vt/shots.py`: the device screenshot set.
- `tools/vt/glyphs.py`: font coverage.

## 4. Final validation
- The scripted checks all pass:
  - geo_names, geo_mask, geo_facts;
  - globe_colours;
  - egg_motion, egg_test;
  - png_to_sp --check, export_palettes --check;
  - check_art --strict;
  - check_themes (0 failing);
  - pipeline/verify.py;
  - thin_test (all games).
- Full vt tier on main (55e1a86): 3149 pass, 0 fail, 0 changed, 0 new (885 goldens skipped on this Mac). The four
  failures main already had are fixed (decisions-needed item 27).
- CI: GitHub Actions can't start jobs while the account is locked over billing, so the workflows were run locally.
  `checks`, `sprites` and `verify-and-build` (build, verify, Wikipedia bundle, verify again) all pass after the data fixes
  in decisions-needed item 28. The iOS build step couldn't run here: this Mac's Xcode 15.4 has no iOS simulator platform
  installed.

## 5. Toolkit usage
See `toolkit-usage.md`.

## 6. Open decisions
`docs/art/decisions-needed.md`, items 1-27. The main ones for Sean:
- 16: the flag sun, option B.
- 19: drawing the UI font in Aseprite.
- 21: landscape on iPhone.
- 28: the data build, fixed: check the new NYC surroundings and the offline Wikipedia cards.
- Human reviewers before release.

## 7. Ideas
`docs/art/ideas.md` (20 one-liners). Top three:
- a walk-in arrival for the egg;
- packed frame encoding for `egg_figures.js` (815 KB);
- running `glyphs.py` in CI.

## 8. Check on a real phone
- The egg at 120 Hz, both orientations: the draw cadence, the kiss and settle timing, and replay and dismiss.
- Drag, fling and pinch on every map: no shimmer.
- The tinted iOS icon's heart.
- The keyboard covering the answer field.
- Landscape is locked off in the iOS app.
