# Visual testing and regression detection

Status: design, with a working core. Written 2026-12-04. Companion to [`background_framework.md`](background_framework.md).

## 1. What this is for

Agents change this game often, and most regressions are visual: a decoration that jumps when the map moves, a label under a button, a border that leaks, a theme that makes two colours indistinguishable. None of that shows up in a unit test, and until now it was found by the owner looking at the screen.

This framework lets an agent find those regressions itself, with one command, before every commit:

```
python3 tools/vt/run.py --changed      # about 1 to 3 minutes: the games this change touches
python3 tools/vt/run.py                # about 10 minutes: every game, phone and desktop
python3 tools/vt/run.py --full         # about 30 to 60 minutes: every game, theme, viewport and suite
```

It prints one line per check, writes an HTML contact sheet with before/after/diff images and a JSON summary, and exits non-zero if anything failed.

Principles:

1. **Deterministic.** The clock and the random seed are injected, animation is frozen or stepped. The same code gives the same pixels, bit for bit (verified: re-running the golden suite on unchanged code gives exact matches for both the pixel buffer and full-page screenshots).
2. **Behaviour before pictures.** Most checks assert a property (a decoration moved rigidly with the map, no text is cut off, a place can be tapped). They need no baseline and cannot go stale. Golden images cover what properties cannot.
3. **Self-discovering.** Games and themes are read from the app. A new game or theme is tested without touching the tests.
4. **Real input.** Drags, pinches, wheel, taps and typing go through the browser's input pipeline, so the app's own gesture code runs.
5. **Offline.** Every request outside the app folder is blocked and reported.

## 2. What exists today

A working core is in `/home/claude/km-bgfix-test/vt/` (1,600 lines with the reproduction scripts). It runs on the unmodified app.

| File | Role |
|---|---|
| `inject.js` | Page instrumentation: virtual clock, seeded random, per-frame capture (pixels before and after the scene, id raster, view, label draws, frame time), error collection |
| `kmh.py` | Harness: sessions, viewports, play/browse, view get/set, mouse drag, touch drag, pinch, wheel, double tap, tap, screenshots, frame capture into numpy |
| `detect.py` | Detectors D1 to D5 (rigid-or-fixed, same view, hero tracking, raster diff, scatter identity) |
| `imgdiff.py` | Exact and perceptual image comparison, triptych writer |
| `color.py` | WCAG contrast, CIE Lab distance, colour-vision-deficiency simulation |
| `run.py` | Runner: tiers, suites `errors`, `golden`, `motion`, `layout`, `map`, HTML report, JSON summary, baselines |
| `sig.py` | Signature colours of hero sprites, for the old scenes only (the framework reports its items itself) |

Measured with it on the current code (commit `bd04df9`):

| Run | Result | Time |
|---|---|---|
| `errors`, `layout`, `map`: 11 games x phone and desktop | 82 pass, 11 fail, 11 warnings | 268 s |
| `motion` (5 cases): phi, bag, nyhd x phone and desktop | 8 pass, 22 fail | 120 s |
| same on the framework's reference implementation | 36 pass, 0 fail | 126 s |
| `golden` re-run on unchanged code | 4 of 4 exact | 6 s |
| `golden`, reference implementation against current baselines | 4 of 4 flagged, with triptychs (`docs/img/vt_golden_triptych.png`) | under 10 s |

The motion failures are the subject of `background_framework.md`. The `layout` warnings are one finding: the title button on the home screen is 28 px high on phones. Nine of the `map` failures come from the prototype's simple seam counter, which cannot tell an unhealed border from a real one-pixel river between two places (section 6.2 gives the definition to implement); the other two are the prototype's map suite not handling the subway game, which has no scene to capture.

## 3. Folder layout

```
tools/vt/
  run.py            the runner (one command)
  kmh.py            harness
  inject.js         instrumentation for commits without the app's own test hook
  detect.py  imgdiff.py  color.py
  suites/           one module per suite: errors.py golden.py motion.py sprites.py map.py layout.py
                    flows.py perf.py themes.py
  scenarios.py      tiers, viewports, states (data, section 5)
  baselines/        golden images for the pinned browser (section 7)
    meta.json       browser version, platform, commit they were made from
    <game>/<theme>/<viewport>/<state>.buf.png | .page.png
  intent.json       what the change in progress is expected to alter (section 7.3); not committed
  README.md         the commands of section 1 and the review rules of section 7
out/vt/             results of the last run (ignored by git)
  index.html  summary.json  img/
```

Requirements: Python 3 with `playwright`, `numpy`, `scipy`, `pillow`, and Playwright's Chromium. No network.

## 4. Test hooks in the app

The core works without app changes by patching `performance.now`, `requestAnimationFrame` and `Math.random` from outside. That is kept (it lets the suite run on old commits for A/B comparison). The app should also offer its own hook, because some states cannot be reached cheaply from outside (40 % of a map named, a win dialog, a place card).

With `?test` in the URL (and only then) `app.js` defines `window.KM_TEST`:

```js
KM_TEST = {
  ready(),                     // Promise: data built, fonts loaded, first frame painted
  games(),                     // ['world', 'usa', …] in carousel order, only those available
  themes(),                    // { game: { group, ids: ['classic', …] } }
  state(),                     // { key, mode, view, sel, solved, total, theme, playing, busy, done }
  setView(v),                  // as __kmSet
  clock: { freeze(t), step(ms), unfreeze() },
  seed(n),
  browse(game), play(game, { learn }),          // jump without the transition
  select(nameOrNull), solve(namesOrCount), reveal(count), finish(),
  open(what), close(),         // 'settings' | 'games' | 'places' | 'pause' | 'tip' | 'hello' | 'win' | 'card:<place>'
  theme(group, id),
  palette(),                   // the active palette (oc, land, ctx, rev, sel, sel2, sol, lab, css)
  items(),                     // KM_SCENE.items: what the scene drew this frame
  raster(),                    // { W, H, ids, alpha } of the screen window (KM_ENGINE.rasterWin)
  marks(),                     // tiny-place markers drawn this frame: [{ id, x, y, r }]
  labels(),                    // labels drawn at the last layout: [{ text, x0, y0, x1, y1, size }]
  ui(),                        // rects (CSS px) of header, sheet, keyboard, zoom column, minimap, card, arrows, toast; safe insets in buffer px
  errors()                     // page errors, unhandled rejections, scene errors
}
```

URL parameters for a deterministic start: `?test&t=4000&seed=7&still=1`.

- `t=` : the app clock is frozen at this value from the first frame.
- `seed=` : seeds the app's random generator.
- `still=1` : forces the reduced-motion path.

Two small refactors make this possible:

1. One clock. `const NOW = () => CLK.frozen ? CLK.t : performance.now() + CLK.off`, used wherever `performance.now()` is used today for game time or animation, and passed to `update()` instead of the `requestAnimationFrame` timestamp.
2. One random source. `rnd()` replaces `Math.random()` (5 call sites: `s.dots`, wipes, bursts, the win bursts).

`KM_TEST` must not change behaviour: it only reads state and calls functions the UI already calls.

## 5. Scenario format

A scenario is the product of four lists. Three are discovered or fixed; one is data in `scenarios.py`.

```python
VIEWPORTS = {            # name: (width, height, touch, device scale factor)
  'small':   (320, 568, True, 2),      # the narrowest phone
  'phone':   (390, 844, True, 3),
  'land':    (844, 390, True, 3),      # phone on its side
  'ipad':    (820, 1180, True, 2),
  'desktop': (1280, 800, False, 1),
  'wide':    (1920, 1080, False, 1),
}

STATES = {               # name: how to get there (KM_TEST calls), which suites use it
  'browse':   dict(do=['browse'],                         golden=('buf', 'page')),
  'play':     dict(do=['play'],                           golden=('buf', 'page')),
  'zoom3':    dict(do=['play', ('zoom', 3)],              golden=('buf',)),
  'selected': dict(do=['play', ('select', 0)],            golden=('buf', 'page')),      # first place of the list, keyboard up on touch
  'named':    dict(do=['play', ('solve', .4)],            golden=('buf', 'page')),      # 40 % named: labels, colours, markers
  'finished': dict(do=['play', 'finish'],                 golden=('page',)),
  'card':     dict(do=['play', ('learn', 0)],             golden=('page',)),            # Learn, first place's card
  'finder':   dict(do=['play', ('open', 'places')],       golden=('page',)),
  'settings': dict(do=['browse', ('open', 'settings')],   golden=('page',)),
  'pause':    dict(do=['play', ('open', 'pause')],        golden=('page',)),
  'games':    dict(do=['browse', ('open', 'games')],      golden=('page',)),
}

TIERS = {
  'quick': dict(viewports=['phone', 'desktop'], states=['browse', 'play'],
                suites=['errors', 'golden', 'motion', 'sprites', 'layout', 'map'], motion=['pan', 'release'], themes='changed'),
  'full':  dict(viewports=list(VIEWPORTS), states=list(STATES),
                suites=['errors', 'golden', 'motion', 'sprites', 'layout', 'map', 'themes', 'flows', 'perf'],
                motion=['pan', 'fastpan', 'release', 'zoomtrip', 'history', 'scatter', 'tween', 'pinch', 'resize', 'idle'], themes='all'),
}
```

Games come from `KM_TEST.games()`, themes from `KM_TEST.themes()`. Adding a game to the carousel or a theme to `themes.js` adds its checks; the first run reports their goldens as `new`.

Check ids are stable and readable: `<suite>.<case>.<game>.<theme>.<viewport>[.<state>]`, for example `motion.pan.phi.classic.phone` or `golden.nyc.snow.desktop.named.buf`. Command-line filters take prefixes or globs: `--only 'motion.*.phi.*'`.

## 6. Suites

Thresholds are for the pixel buffer unless stated. "Frozen" means the clock does not advance during the check.

### 6.1 `motion`: decorations and the map while it moves

Detectors are defined in `background_framework.md`, section 2. Flat games unless noted.

| Case | Procedure | Pass when |
|---|---|---|
| `pan` | frozen; 24 steps of one game pixel at 2.5x zoom, mouse on desktop, touch on phones | 0 unexplained pixels per frame (D1) |
| `fastpan` | frozen; steps of 9 to 14 game pixels, with direction changes | same |
| `release` | frame before and after the finger lifts | 0 pixels change |
| `zoomtrip` | frozen; zoom by 1.37, return to the exact view | at most 60 pixels differ, no blob over 8 px |
| `history` | arrive by a pan; open a fresh page at the same view | same |
| `scatter` | wheel zoom in 8 % steps | no item that is on screen in both frames vanishes; partly off-screen items are drawn clipped (from `KM_TEST.items()`) |
| `tween` | double tap, fit button, auto-next after a correct answer; clock stepped 16.7 ms | every item stays within 1 px of its anchor's position; no item's alpha changes by more than 0.35 per step |
| `pinch` | two-finger pinch out and in, 16 steps each | as `tween` |
| `resize` | 1280x800, 1276x800, 1280x760, 900x800, 390x844, 844x390, back to 1280x800 | no error; the last frame equals the first (D2 thresholds); scatter items keep their map positions across all sizes |
| `idle` | still view, clock stepped 250 ms for 150 s | nothing appears or disappears away from a screen edge except through alpha at most 0.35 per 250 ms; movers stay on their path |
| `rotate` (globes) | drag-rotate and wheel zoom | every item is within 1 px of the projection of its anchor; alpha is continuous; frame at the start equals the frame after rotating back |
| `guard` | after all of the above | `KM_SCENE.stats.guard` is 0 (no sprite was cut by the surface guard) |

### 6.2 `map`: correctness and readability of the map itself

| Check | Definition | Pass when |
|---|---|---|
| `seams` | From `KM_TEST.raster()`: a pixel with id -1 (water) and land coverage of at least 50 % (alpha at least 128) whose left and right neighbours, or upper and lower neighbours, are two different places. The coverage test separates an unhealed border from a real one-pixel river. | 0 at the home view, at zoom 3 and at zoom 9 |
| `borders` | Every pair of horizontally or vertically adjacent pixels with different place ids has at least one of the two painted darker than its place colour (the border line). | at most 0.5 % of such pairs fail |
| `markers` | Every place to name either covers at least 9 pixels at the home view or has a marker (`KM_TEST.marks()`), or is in a group of overlapping markers that separates by zoom 8. | all places |
| `pick` | Tapping the labelling point of each place (or its marker) at the home view, or after zooming until it covers 9 pixels, selects that place. All places for games under 150 places, a seeded sample of 60 otherwise. | all tapped places |
| `labels.legible` | State `named`. Every label from `KM_TEST.labels()`: box inside the stage; not under header, sheet, zoom column, minimap or arrows; no two boxes overlap; size at least 12 CSS px; contrast of text against its outline colour at least 4.5; outline at least 3 px. | all labels |
| `labels.stable` | State `named`, slow drag of 140 px. A label whose anchor stays in the inner 60 % of the stage is present at every re-layout. | no label flickers |
| `minimap` | Zoomed 3x: the bright frame on the overview corresponds to the view within 2 overview pixels; the overview is hidden at the home view and shown when zoomed. Sampled from the minimap canvas. | all |
| `colours` | From `KM_TEST.palette()`: Lab distance between unnamed land, each of the six named colours, the "shown" colour, surrounding land and the three water shades; the selected fill and outline against all of them. Repeated under simulated protanopia, deuteranopia and tritanopia. | unnamed vs each named: at least 15 (10 under simulation); named colours pairwise: at least 12 (6 under simulation); selected outline vs everything: at least 25 (20); land vs water: at least 20 in every case |
| `states` | State `named` plus one selected place, sampled from the painted buffer by id: every unnamed place has the land colour, every named place one of the six, the selected place blinks between the two selection colours over two blink periods. | all places |

### 6.3 `layout`: the interface at every viewport

Run in `browse`, `play`, `selected` (keyboard up on touch), `named`, zoomed (minimap shown), and each dialog, at all six viewports. Data from `KM_TEST.ui()` and the DOM.

| Check | Pass when |
|---|---|
| `inside` | Every visible control lies inside the window (the hidden keyboard below the sheet is exempt) |
| `overlap` | None of these pairs overlap: zoom column / sheet, zoom column / minimap, zoom column / header, minimap / header, minimap / sheet, card / header, arrows / card, title / header buttons, timer / header buttons, answer box / Guess button, the two link buttons, the two arrow captions, toast / header |
| `clipped` | No element with visible text has `scrollWidth > clientWidth + 1`, or more than 1.5 times its height of content, while its overflow is hidden |
| `targets` | Touch viewports: every button is at least 40x40 CSS px (warning under 44) |
| `safe` | With simulated safe-area insets (top 47, bottom 34, sides 44 in landscape, set through the CSS variables the app derives from `env()`): no control inside an inset |
| `stage` | The map area above the answer panel is at least 40 % of the window height in every play state (45 % in landscape with the keyboard hidden) |
| `selected visible` | After selecting any of 10 seeded places, the place (or its marker) is inside the visible map area, above the keyboard |
| `dialogs` | Each dialog fits the window, its close control is inside it, and its content scrolls if taller |

### 6.4 `sprites`: moving and standing decorations

From `KM_TEST.items()`; no colour matching.

| Check | Pass when |
|---|---|
| `on water` | Items with surface `water`: no pixel of the item's box (including `ext`) is land in the id raster, in every frame of `motion.pan`, `tween` and `idle` |
| `on land` | Items with surface `ctx`: every pixel of the box is surrounding land of one region |
| `fliers` | Fliers are never clipped (their drawn pixel count equals the sprite's, except at screen edges) |
| `under ui` | At the home view of every viewport: no mover's path box and no prop intersects the sheet, zoom column, minimap, header or arrows |
| `edges` | During `motion.pan`: an item whose box crosses a screen edge is still in the list (it slides off; it does not vanish early) |
| `count` | The number of distinct items at the home view is at least the scene's declared minimum (a scene that silently places nothing fails) |
| `path` | `tools/vt/spath.py`, also per theme: the scene is drawn synchronously with its clock stepped (100 ms over 120 s, then 8.33 ms around each turn, flip, fade, entry or big step; items that show only closer in again at their scale). Every moving item: whole-pixel positions; no step over max(2, 3 x median) px; at least 2 px of travel between two reversals of direction; mirrored only where it turns round (for items with a facing); no alpha jump over .35 and no appearing or vanishing away from a screen edge; cut-sprite counter 0 |

### 6.5 `themes`: every theme of every game

For each theme from `KM_TEST.themes()`: goldens (`buf`) for `browse`, `play`, `named` at phone and desktop; `motion.pan` and `motion.release`; `map.colours` and `map.states` on the themed palette; `labels.legible`; `tools/check_themes.py` (the existing colour rules). In the quick tier only themes whose scene or palette changed since the base commit are run.

### 6.6 `perf`: frame time and memory

Measured with `inject.js` (JavaScript time of each animation frame and of the scene inside it), phone viewport, mouse-free input.

| Check | Procedure | Budget |
|---|---|---|
| `frame.pan`, `frame.pinch`, `frame.tween` | 60 frames each, per game, CPU throttled 2x through the DevTools protocol (a safety margin, not an emulation of a phone; the measurement that counts is on a 120 Hz iPhone, step 18 of the framework checklist) | median at most 4 ms, 95th percentile at most 8.3 ms (one 120 Hz frame), nothing over 33 ms after the first 5 frames |
| `scene` | same runs, unthrottled | scene median at most 1.5 ms |
| `open` | from tap on Play to the first painted frame | no single task over 50 ms after the first; total under 400 ms |
| `idle` | 10 s without input | at most 10 painted frames per second (battery) |
| `memory` | six 80-frame drags, heap plus array buffers after forced collection | growth under 2 MB |

Frame times on shared machines are noisy. The runner repeats a failing perf check twice and fails only if all three runs fail; it stores the last 20 results per check in `out/vt/perf_history.json` and warns on a 25 % rise of the median.

### 6.7 `errors`: errors and offline behaviour

For every game and viewport, after a drag, a zoom, a selection and one typed answer:

- no page error, no `console.error`, no unhandled rejection, no scene error (`window.__artErr`);
- no request leaves the app folder, except to `wikipedia.org` (blocked and counted, never required);
- the app starts with a corrupt `km:save` (invalid JSON, wrong types, unknown game, unknown theme);
- the app starts with no `localStorage` at all.

### 6.8 `flows`: Learn, finder, settings, dialogs

Scripted, each ending with assertions and a `page` golden.

| Flow | Asserts |
|---|---|
| Learn card | Learn opens with every place named; tapping a place opens its card with name, facts rows and (countries, states) a flag whose image loaded; previous/next walk the A-Z order; closing returns to the map; no progress was saved |
| Place finder | typing filters the list; choosing a place moves the view so it is visible and opens its card |
| Settings | each toggle changes its saved value and survives a reload; sound sub-toggles agree with the master toggle; the theme list switches theme at once |
| Play loop | select, type a wrong answer (shake, hint), type the right one (colour, label, counter), auto-next frames the next place |
| Spelling help | a near miss asks to confirm and expires |
| Pause | the timer stops; resume continues; "start over" needs two taps |
| Finish | developer "almost finish", name the last place: win dialog, time, "see my map", next game |
| Backup | export gives valid JSON; import of that file restores progress; erase needs the phrase |
| Keyboard | desktop: Enter, Escape, arrows and typing behave as documented; touch: the on-screen keyboard types, hides and never covers the selected place |
| First run | welcome card and how-to appear once |

### 6.9 `golden`: image regression

Section 7.

## 7. Golden images

### 7.1 What is stored

Two kinds of image per state:

- **`buf`**: the game's own pixel buffer (for example 320x175), saved as PNG at 1:1. 8 to 18 KB each. Compared **exactly**.
- **`page`**: a full-page browser screenshot at device scale factor 1. 36 to 97 KB each. Compared **perceptually**.

Every golden is taken at clock 4000 ms, seed 12345, after `document.fonts.ready`, with the clock frozen from page start (so the timer in the header reads the same). Scenes with animation phases worth protecting list extra times in their definition (`goldenTimes: [4000, 9500]`).

Budget for the stored set: `buf` for every game x theme x phone and desktop x 4 map states (about 270 files, 4 MB); `page` for every game x phone and desktop x `browse`, `play`, plus all 11 states x 6 viewports for three representative games (world, nyc, bag) (about 240 files, 14 MB).

### 7.2 Comparison

`buf`, exact: any differing pixel fails. The report gives the count, the largest connected blob, and which layer changed (the frame capture has the map before the scene and after it, so a diff is labelled `map`, `scene` or both).

`page`, perceptual (`imgdiff.compare`): both images are blurred with a 3x3 box, a pixel counts as changed if any channel differs by more than 10, and the check fails if more than one 16x16 block has over 12 % changed pixels or any changed blob exceeds 60 px. This ignores one-level anti-aliasing differences in text and catches a moved button, a clipped word or a changed colour.

Baselines are valid for one browser build on one platform; `baselines/meta.json` records both. If they differ from the running browser, the runner does not compare against stored images. It switches to **A/B mode**: `--against <git ref>` checks out that commit into a temporary worktree, runs the same scenarios on it in the same browser, and compares the two runs. A/B mode needs no stored images at all and is the fallback on any machine; it doubles the run time of the golden suite.

### 7.3 Review and update

A golden diff is a question, not a verdict: was this change meant? The protocol makes the agent answer it explicitly.

1. **State the intent before running.** The agent writes `tools/vt/intent.json` for the change in progress:

   ```json
   { "reason": "flag sun becomes map-anchored (background framework, phase 3)",
     "expect": ["golden.phi.*", "golden.php.*", "golden.mnl.*"] }
   ```

2. **The runner classifies every diff.**
   - matches `expect`: status `changed` (yellow), needs review;
   - does not match: status `fail` (red), unexpected.

3. **Unexpected diffs are regressions until shown otherwise.** Signals the report gives to judge them:
   - the game or theme is not touched by the change;
   - the `map` layer changed although only a scene was edited (or the reverse);
   - only `page` changed and `buf` did not: it is the interface (CSS, labels, fonts), not the map;
   - the same diff appears in every game: it is the engine or shared CSS.

   The agent either fixes the code, or, if the change is in fact wanted, adds the pattern to `expect` with a reason and treats it as `changed`.

4. **Review of `changed` items.** The agent opens the triptych image (baseline, this run, changed pixels in red) of every changed golden if there are 20 or fewer; otherwise the five largest diffs, one per game and one per viewport at least, and no fewer than 20. For each it records one line in `out/vt/review.json`: `{ "id": …, "ok": true, "note": "sun now sits in open sea east of Palawan" }`. A golden that shows a defect (something cut off, on top of a place, unreadable) is `ok: false` and blocks the update.

5. **Update.** `python3 tools/vt/run.py --accept` rewrites the baselines of exactly the items that are `changed`, reviewed and `ok`. It refuses if any `fail` remains or a `changed` item is unreviewed. `--update` without review exists only for the first creation of baselines.

6. **Commit.** Baseline changes go in the same commit as the code, and the commit message carries the intent's reason. `intent.json` and `review.json` are not committed.

New goldens (a new game, theme, viewport or state) have status `new`: the agent reviews the image itself and accepts it the same way.

## 8. Report

`out/vt/index.html`: one page, self-contained, no scripts needed to read it.

- Header: commit, tier, browser, duration, totals (failed, changed, new, warnings, passed).
- One row per check, failures first: status, id, one-sentence message, metrics, images. Golden rows show the triptych; motion rows show first frame, last frame and the unexplained pixels in red; layout rows show the page with the offending boxes outlined.
- Filters by suite, game, viewport and status (plain anchor links to pre-rendered sections).

`out/vt/summary.json`:

```json
{ "meta":   { "commit": "…", "tier": "quick", "browser": "chromium 131…", "platform": "linux-x64",
              "games": ["phi"], "viewports": ["phone", "desktop"], "suites": ["…"], "seconds": 77.4 },
  "totals": { "pass": 27, "fail": 2, "changed": 4, "new": 0, "warn": 1 },
  "checks": [ { "id": "motion.pan.phi.classic.phone", "suite": "motion", "game": "phi", "theme": "classic",
                "viewport": "phone", "status": "fail",
                "message": "341.1 px/frame of decoration jumped or popped, 2460.7 px/frame of texture crawled",
                "metrics": { "pairs": 24, "texture_px_per_frame": 2460.7, "object_px_per_frame": 341.1 },
                "images": ["img/motion.pan.phi.classic.phone.png"],
                "expected": false, "layer": "scene" } ] }
```

The process exits 0 only if `fail` is 0 and there is no unreviewed `changed` or `new` item. An agent reads `summary.json` to decide what to do next and opens images only for rows that are not `pass`.

## 9. Tiers and run time

Measured on a 2-vCPU VM, one browser page at a time: `errors` + `golden` (2 states) + `layout` + `map` take about 19 s per game and viewport; `motion` takes 8 s (2 cases) to 20 s (5 cases).

| Tier | Scope | Time |
|---|---|---|
| `--changed` | quick tier, restricted to the games touched by the working tree's diff against the base commit | 1 to 3 min for one to three games |
| quick (default) | 11 games x phone and desktop; states `browse`, `play`; motion `pan`, `release`; themes changed since base | about 10 min |
| `--full` | 11 games x 6 viewports x 11 states; all motion cases; every theme; flows; perf | about 60 min, 30 min with `-j 2` |

`--changed` maps files to games: `web/maps/<game>.js` and `facts_<game>.js` to that game; a scene definition to the games that use it; `themes.js` to the games of the edited group; `app.js`, `scene.js`, `subway.js`, `index.html`, `app.css` to every game. `-j N` runs N pages in parallel (not for `perf`).

## 10. How agents use it

| When | Command | Must hold |
|---|---|---|
| While working on a scene or the engine | `python3 tools/vt/run.py --games <game> --suites motion,sprites,errors` | green |
| Before every commit | `python3 tools/vt/run.py --changed` | exit 0; any golden change reviewed and accepted (section 7.3) |
| After rebuilding map data (`pipeline/build.py`) | `python3 pipeline/verify.py && python3 tools/vt/run.py --suites map,golden,errors` | exit 0 |
| Before merging a feature branch | `python3 tools/vt/run.py` (quick, all games) | exit 0 |
| Before a deploy (a push to `main` deploys the web version) and before handing an iOS build to the owner | `python3 tools/vt/run.py --full` | exit 0; the contact sheet's summary quoted in the hand-off message |
| When a check fails and the cause is unclear | `python3 tools/vt/run.py --only '<check id>' --against main` | shows whether the base commit had it too |

Rules for agents:

1. Never commit with a failing check. If a check is wrong, fix the check in the same commit and say so in the message.
2. Never run `--update` to make a failure disappear. Baselines change only through `--accept` after the review of section 7.3.
3. A new game, theme, viewport or decoration needs no new test code. If it needs one (a new kind of behaviour), add a case to the suite, not a one-off script.
4. Report results by quoting `summary.json` totals and the ids of anything not `pass`. Do not paste images into messages; point to `out/vt/index.html`.
5. A bug the owner reports that the suite did not catch gets a check before it gets a fix: first make the suite fail, then make it pass.

These rules and the table belong in the repository where agents look first: a "Testing" section in `README.md`, the same text in `tools/vt/README.md`, and the project's agent instructions file if the owner keeps one. When GitHub Actions is available again, `.github/workflows/data.yml` runs the quick tier on every push and the full tier nightly, uploading `out/vt` as an artifact.

## 11. Implementation checklist

Steps 1 to 4 need no app change and can be done at once.

1. Copy `/home/claude/km-bgfix-test/vt/` to `tools/vt/`. Set `ROOT` in `kmh.py` to the repository's `web/`. Add `out/` to `.gitignore`. Run `python3 tools/vt/run.py --games phi --suites errors,golden --update`, then again without `--update`: every golden must be an exact match.
2. Split `run.py` into `suites/` (one module each, same function signature `async suite(S, game, vp, cfg, rep, args)`), move the data of section 5 into `scenarios.py`. Add `--changed`, `--only`, `--against`, `--accept`, `-j`.
3. Report: add the header, the filters, the `layer` label for golden diffs (compare `base` buffers as well as `fin`), outlined boxes on layout screenshots. `summary.json` as in section 8.
4. Golden protocol: `intent.json`, statuses `changed` and `new`, `review.json`, `--accept`, `baselines/meta.json`, A/B mode with `git worktree`.
5. App hook: `?test`, `KM_TEST` (section 4), the single clock `NOW()` and random source `rnd()`. Keep `?dbg` working. Check: `golden` passes with the app's own clock and without `inject.js`'s clock patch.
6. `motion`: move the cases from `run.py`; add `scatter` (from `scen_scatter.py`), `tween`, `pinch`, `resize` (`scen_misc.py`), `idle`, `rotate`, using `KM_TEST.items()` once the framework is in. Until a game is ported to the framework, its item checks are skipped and `sig.py` tracking is used.
7. `sprites` (section 6.4), on `KM_TEST.items()` and `KM_TEST.raster()`.
8. `map`: `seams` with the coverage test, `borders`, `markers`, `pick`, `labels.legible`, `labels.stable` (`scen_labels.py`), `minimap`, `colours` and `states` (`color.py`).
9. `layout`: extend the prototype with the remaining states, dialogs, safe insets, `stage`, `selected visible`.
10. `errors`: add the typed answer, corrupt and missing storage.
11. `flows` (section 6.8).
12. `perf` (section 6.6) with CPU throttling (`Emulation.setCPUThrottlingRate`), repeats and history.
13. `themes` (section 6.5) after the themes branch is merged.
14. Create the stored baselines with the full tier, review the contact sheet once by eye, commit them with `meta.json`.
15. Write `tools/vt/README.md` and the README "Testing" section from section 10.

Acceptance for the framework itself:

- running any tier twice on the same commit gives identical `summary.json` apart from times and perf metrics;
- introducing each of these defects on purpose makes the named check fail: a sprite searched on the visible raster (`motion.pan`), a field using screen `x` (`motion.pan`, texture), a cache keyed by a per-surface counter (`motion.history`), a 3-pixel strip margin (`motion.release`), a button moved under the minimap (`layout.overlap`), a named colour set equal to the land colour (`map.colours`), a request to a CDN (`errors`), a label font of 9 px (`labels.legible`).
