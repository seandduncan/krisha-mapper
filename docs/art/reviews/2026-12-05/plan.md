# Art pass 2026-12-05: plan

Branch `art-pass/2026-12-05`. Baseline: vt quick tier `{"fail": 1, "known": 50, "warn": 12, "skip": 119, "pass": 402}`
(the one failure is `motion.release.mnl.classic.desktop`), mapgen tests 31/31, `tools/check_themes.py` 0 failing, `pipeline/verify.py` PASS on every level.

## What the art actually is (inventory)
| Area | Where | In the Aseprite pipeline? |
|---|---|---|
| Easter egg (the bench: Sean and Krisha, Roosevelt Island and Manhattan, spring and snow) | `web/js/egg.js`, `#bench` in `web/css/app.css`, map spot in `web/js/app.js` | no, drawn in code |
| Sean and Krisha sprites | only in the egg (two versions: spring and snow) | no, drawn in code |
| Region scenes, moving sprites (ferry, boats, planes, satellites, birds), buildings and skylines, weather (snow, rain, fog) | `web/js/art.js` on the decoration framework `web/js/scene.js` | no, drawn in code |
| Themes (24: world 3, usa 3, ny 3, nyc 4, phi 3, mnl 3, bag 4) | `web/js/themes.js`, `docs/themes.md` | palettes not in `palettes/`, `art/themes.json` empty |
| Map art and tap masks | `pipeline/` (GeoJSON to pixels) to `web/maps/*.js` | yes, deterministic pipeline (`tools/mapgen` is the newer, separate tool) |
| UI (menus, keyboard, cards, settings, theme picker) | `web/index.html`, `web/css/app.css`, `web/js/app.js`, `web/fonts`, `web/cursors` | n/a |
| App icon and globe | `web/icon*.png`, `ios/.../AppIcon.appiconset`, home globe in `app.js`/`art.js` | no |
| iOS | `ios/` WKWebView wrapper around `web/` | n/a |

Every piece of art is code, so the code stays its source of truth for this run (see `docs/art/decisions-needed.md`).
"Into the pipeline" means: every theme palette exported to `palettes/<region>-<theme>.hex` + roles, so `check_distinct.py` and the previews work.

## Streams (Opus subagents, own files, own worktrees)
1. **Easter egg** (dedicated, top priority): `web/js/egg.js`, egg section of `app.css`/`index.html`, `[framework] map spots` in `app.js`, `pipeline/egg_test.py`, `docs/easter_egg.md`.
2. **Geography and data checks**: `pipeline/`, `data/`, `reports/`, new `tools/checks/`, `geography.md`.
3. **Philippines, Baguio and Metro Manila art and themes**: their sections of `art.js` and `themes.js`, palettes, theme docs, cultural review.
4. **UI, drag and zoom, devices, iOS**: `app.js` (not the map spot), `app.css` (not `#bench`), `index.html`, `ios/`, `tools/vt` drag test.
5. **NYC games** (nyc, nysub, nyhd): NYC sections of `art.js`, the `nyc` themes, `subway.js` art, buildings, weather and map features.
6. **Moving sprites** in every game (boats, ferry, planes, satellites, birds): their sprite constants and movement code in `art.js`, mover helpers in `scene.js`.
7. **World, US and NY themes**: their sections of `art.js` and `themes.js`, plus the app icon and the globe.

Streams 5 to 7 were added at Sean's request on 2026-12-05, so seven streams run at once instead of 3 or 4.

## Done checklists
**1 Easter egg:** arrival, pause and look, kiss, closing beat read clearly; Sean (sandy-blonde buzz cut, warmer trimmed beard, fair skin, light eyes, hoop earring, button-up plaid, taller) and Krisha (long straight black hair with a centre part, winged liner, hoops, black top with cream polka dots) match the description in both versions; clothing right for April and February; no popping, sliding or twinning (scripted check); Rainey Park setting sourced; replay and dismiss work, map and tap areas intact; `egg_test.py` green; four pixel-art reviewers and art-director PASS (up to 4 rounds); before and after in `easter-egg/`.
**2 Geography:** every level's names and count against an authoritative list (script); every region in the tap mask with enough pixels (script); card facts against a sourced file (script); sources cited; deliberate choices untouched.
**3 Philippines:** each motif has a cited source; no sacred or Indigenous designs as decoration; `check_distinct.py` passes for phi, mnl and bag; colour-blind safe; cultural-reviewer PASS; art-director PASS.
**4 UI and devices:** one UI language; states clear; targets at least 44 px; keyboard; scripted drag/fling/zoom test with whole-pixel camera and art matching the mask; layouts at 390x844, 844x390, tablet, 1440x900, 1920x1080; iOS simulator in both orientations.
**5 Other scenes:** moving sprites on believable paths, whole-pixel, smooth; landmarks accurate; weather never hides regions; borders single pixel; states are palette swaps; `check_distinct.py` passes for world, usa, ny and nyc; art-director PASS per batch.
