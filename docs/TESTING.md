# Testing Krisha Mapper

Most regressions in this game are visual: a decoration that jumps when the map moves, a label under a button, a border that leaks, a theme where two colours look the same. `tools/vt` finds them with one command. It drives the real app in headless Chromium, offline, through real input (mouse, touch, pinch, wheel, the on-screen keyboard). It prints one line per check, writes a contact sheet and a JSON summary, and exits non-zero when something broke.

Design and reasons: [`visual_testing.md`](visual_testing.md). Decoration rules the motion checks enforce: [`background_framework.md`](background_framework.md).

Requirements: Python 3 with `playwright`, `numpy`, `scipy` and `pillow`, plus Playwright's Chromium. No network.

## What to run, and when

| When | Command | Must hold |
|---|---|---|
| While you work on a scene, the engine or one game | `python3 tools/vt/run.py --games <game> --suites motion,sprites,errors` | no new `fail` |
| **Before every commit** | `python3 tools/vt/run.py --changed` | exit 0. Every golden change is reviewed and accepted (see "Accepting baselines") |
| After rebuilding map data (`pipeline/build.py`) | `python3 pipeline/verify.py && python3 tools/vt/run.py --suites map,golden,errors,data` | exit 0 |
| Before merging a branch | `python3 tools/vt/run.py` (quick tier, every game) | exit 0 |
| **Before a deploy** (a push to `main` deploys the web version) and before an iOS build for the owner | `python3 tools/vt/run.py --full` (or its shards on several machines, see "Speed") | exit 0. Quote the totals line in your hand-off message |
| A check fails and you don't know why | `python3 tools/vt/run.py --only '<check id>' --against main` | shows whether `main` fails it too |

Rules:

1. Never commit with a failing check. If the check itself is wrong, fix the check in the same commit and say so in the commit message.
2. Never run `--update` to make a failure go away. Baselines change only through `--accept`, after the review below.
3. A new game, theme, viewport or decoration needs no new test code. The suites read games and themes from the app. If you add a new *kind* of behaviour, add a case to a suite, not a one-off script.
4. Report results by quoting the totals line (or `summary.json` totals) and the ids of anything that is not `pass`. Don't paste images into messages. Point to `out/vt/index.html`.
5. When the owner reports a bug the suite missed, add a check first and watch it fail. Then fix the bug and watch it pass.
6. A known issue you fix: remove its entry from `tools/vt/expectations.json` in the same commit. The run warns (`expect.stale.*`) when every check an entry covers passes.

## Tiers

| Tier | Command | Scope | Budget | Measured on the 2-vCPU VM (shared) |
|---|---|---|---|---|
| changed | `--changed` | the quick tier, restricted to the games the working tree touches since `--base` (default `origin/main`) | 1 to 4 min | about 45 s per game; 530 s for all 11 games (a change to app.js or tools/vt; 680 s before the speedups of 2026-12-05), default `-j` (2) |
| quick (default) | *(no flag)* | every game, phone and desktop: errors, golden (browse, play), motion (pan, release, fit, guard), sprites, layout (browse, play), map (seams, markers, colours, props), data, themes changed since base | 15 min | **495 s (8 min)** with the default `-j` (2) on 2026-12-05, 146 jobs, no themes changed, load average 2 to 3 (682 s on the same commit and machine before the speedups; `-j 3` took 723 s). Earlier: 969 s (16 min) with `-j 2` on 2026-12-04, 198 jobs, load average 1 to 4 (themes ran because scene.js and themes.js changed since the base: about a third of the time) |
| full | `--full` | 6 viewports; golden in 5 map states plus 6 dialog states (world, nyc, bag); all motion cases; every layout state including dialogs, safe-area insets and the header at 9 sizes; all map checks including the tap sweep (sampled); flows; data; perf (and scene cost per theme); every theme (goldens, pan, release, clock, sheet); the pipeline tests | 60 min with `-j 2`, or `--shard i/n` over n machines | Not re-measured after the speedups of 2026-12-05 (frame pulls about 3x and the D1 detector about 6x faster cut motion about 45 % and sprites about 30 % in the quick tier; the header check now runs as nine jobs instead of one of about 170 s). Before: **6009 s (100 min)** with `-j 2` on 2026-12-04, 409 jobs, load average 3 to 22 from other agents' runs. Suite times (worker-seconds, the two workers add up; perf runs alone): golden 2175, motion 1802, map 1448, themes 1363, layout 1252, perf 1238, errors 583, pipeline 398, flows 248, sprites 186, data 49. Not within budget on this shared VM; an earlier run at load average about 3 reached 270 of 378 jobs in 43 min, on course for about 80 min. To fit 60 min, the next cuts would be golden states at the four extra viewports and the serial perf retries |

`--changed` maps files to games: `web/maps/<game>.js` and `facts_<game>.js` go to that game, `web/js/subway.js` to `nysub`, and docs, pipeline and data files to none. Anything else under `web/` or `tools/vt/` (app.js, art.js, css, index.html) touches every game. The table is `CHANGED_MAP` in `tools/vt/scenarios.py`.

Other flags: `--games a,b`, `--suites a,b`, `--viewports a,b`, `--themes all|changed|none|id,id`, `--only <glob>` (repeatable), `-j N` (pages in parallel; default one per CPU, see "Speed"; perf always runs alone), `--shard i/n` and `--merge DIR...` (see "Speed"), `--root <web dir>`, `--list` (print the planned jobs, longest first, with their estimated seconds), `--app-clock` (use the app's own `?test` clock instead of `inject.js`'s).

## Speed: -j, shards, and where the time goes

- **`-j`** is the number of pages that run side by side. The default (`-j 0`) is one per CPU this process may use, at most one per 1.5 GB of available memory; the run prints the value it chose. On a machine where another test run or a build is already busy, pass a smaller `-j` (`-j 1` beside a running `--full` on the 2-vCPU VM). More pages than CPUs does not help: the pages then wait for each other and real-time waits stretch. The perf suite always runs alone, after everything else, whatever `-j` is.
- **Longest job first.** Jobs start in order of their expected time: this machine's last time for the same job (`out/vt/job_history.json`, kept between runs), else the rough costs in `COST` in `scenarios.py`. The run then ends close to (total work) / `-j` instead of waiting on one long job at the end. `out/vt/jobs.json` lists the seconds of every job of the last run.
- **Shards.** `--shard i/n` runs part `i` of `n` of the planned jobs. The parts have about equal cost by `COST` (not by local history), so every machine computes the same split, and together they are exactly the plan. Each shard writes to `out/vt-shard<i>of<n>` unless you pass `--out`. Then combine them: `python3 tools/vt/run.py --merge out/vt-shard1of2 out/vt-shard2of2` writes one `out/vt` (summary, contact sheet, images; `--accept` works on it) and exits as the whole run would. Stale expectations are checked only on a merge of all `n` shards of a whole tier. Run the shards of one tier on separate machines (or one after the other): two shards side by side on one machine compete for its CPUs, and each one's perf jobs would no longer run alone. All shards must be on the same commit, tier and browser; `--merge` refuses otherwise.
- **Where the time goes** (one game, quick tier, `-j 1`, measured 2026-12-05): page starts (a fresh browser context, the app, its fonts; about 1.8 s each, about 30 per game) and the harness's real-time waits for interface transitions are about half; capturing frames for the motion checks and comparing them is most of the rest. Real-time waits in golden, layout and flows are kept on purpose: they let CSS transitions and once-a-second timers finish before an image or a measurement, and goldens must not change. A page is never reused between jobs: every check starts from a fresh page.

## Reading the results

- `out/vt/index.html` is the contact sheet. The header shows the commit, tier, browser, time and totals. Then come the rows that are not `pass`, each with its images:
  - golden rows: a triptych of the baseline, this run, and the changed pixels in red;
  - motion rows: the first frame, the last frame, and the unexplained pixels in red;
  - layout rows: the page with the offending boxes outlined.

  Filters by suite, game and viewport are plain links to sections further down.
- The **Sheets** section (full tier) shows every game and theme at phone and desktop: the home view, then three frames of a drag at 2x zoom. Look through it after a change to a scene or a theme: a decoration that is wrong but breaks no rule (an odd colour, a sprite that reads as clutter) shows there.
- `out/vt/summary.json` holds `meta` (commit, tier, browser, platform, games, viewports, suites, seconds per suite), `totals` and `checks` (`id`, `suite`, `status`, `message`, `metrics`, `images`, `game`, `viewport`, `theme`, plus `known_issue` or `layer` where they apply). Read it to decide what to do next. Open images only for rows that are not `pass`.

Check ids are stable: `<suite>.<case>.<game>.<theme>.<viewport>[.<state>]`, for example `motion.pan.phi.classic.phone` or `golden.nyc.classic.desktop.named.buf`.

| Status | Meaning | Fails the run |
|---|---|---|
| `pass` | the check holds | no |
| `fail` | it does not hold, and nothing says that was expected | **yes** |
| `known` | it fails, and `tools/vt/expectations.json` lists it as a known issue (the row shows the reason) | no |
| `changed` | a golden or data snapshot differs, and `tools/vt/intent.json` says this change was meant | until reviewed |
| `new` | no baseline yet (a new game, theme, viewport, state or answer probe) | until reviewed |
| `warn` | worth a look: touch targets between 40 and 44 px, a stale expectation, a perf median 25 % above its history | no |
| `skip` | not applicable here (a flat-map check on a globe, no themes in this app, baselines made with another browser) | no |

## The suites

| Suite | What it checks |
|---|---|
| `errors` | No page error, console error, unhandled rejection or scene error after a drag, a zoom, "Find one I missed" and a typed answer. No request leaves the app folder (Wikipedia is blocked and counted). The app starts with a damaged save (bad JSON, wrong types, an unknown game, an unknown theme) and with no `localStorage` at all |
| `golden` | Image regression: `buf` (the game's own pixel buffer, compared exactly) and `page` (a screenshot, compared perceptually), clock frozen at 4000 ms, seed 12345 |
| `motion` | `align` (quick tier: drag, fling, pinch or wheel zoom, and turning the device on its side and back; after each the map canvas is a whole number of device pixels per game pixel and starts on a whole device pixel, a flat map's camera sits on whole game pixels, nothing drifts after the finger lifts, and 4000 sampled screen pixels each show the game pixel the tap maths (`toGame`, the id raster) reads: the art never shifts against the tap mask). Decorations while the map moves (detectors D1 to D5 of `background_framework.md`, and the scene's own item list, see below): `pan`, `fastpan` (D1: every decoration pixel moves with the map or stays on the screen), `release` (nothing changes when the finger lifts), `zoomtrip`, `history` (D2: a view is the same picture however it was reached), `scatter` (no scattered item vanishes while zooming in), `tween` (double tap: items stay on their map anchors, nothing pops, the settled view equals a fresh page at that view), `fit` (the fit button: back at the opening view, the same picture as at the start, nothing placed again), `pinch` (touch) and `wheel` (mouse): anchors, nothing vanishes while zooming in, no pops; `resize` (six window sizes and back: the same picture as a fresh page at that size and view), `idle` (nothing pops while time runs), `clock` (150 s of time at the home view and at 2.5x: no sprite pixel off its surface), `dock` (the keyboard slides: rigid map, no re-placement, props keep their map places), `rotate` (globes), `sheet` (a contact sheet for review, see "Reading the results"), `guard` (the cut-sprite counter over all cases). Every case also fails if it raised the cut-sprite counter |
| `sprites` | From the scene's item list: no sprite pixel falls off its surface (water sprites over land, land props over water) during a pan and 150 s of clock (the cut-sprite counter), no prop, mover or frame prop sits under the interface at the home view (the sprite's own box, not its glow or wake), no item pops in or out away from a screen edge during a pan, and a game with a scene draws something. `path` (`tools/vt/spath.py`, also run per theme by `themes`): every moving sprite over its whole period, at 120 Hz around each turn, fade and entry: whole pixels, no jump, no back-and-forth jitter, mirrored only where it turns round, no pop, on its surface |
| `layout` | `header` (full tier: nine window sizes from 320x568 to 1280x800, upright and on the side, four games, home, play and Learn: the theme button never overlaps or cuts the title and shows where the region has themes, the zoom-in button is never under the header). Every state at every viewport: `inside`, `overlap`, `clipped`, `targets` (touch, 40/44 px), `stage` (map area at least 40 % of the window), `visible` (a selected place stays above the keyboard), `dialog` (each dialog fits, its close control is reachable, it scrolls if taller), `safe` (simulated notch and home-indicator insets) |
| `map` | `seams` (unhealed borders, with the land-coverage test that tells them from one-pixel rivers), `borders`, `markers` (every place covers 9 px or has a marker, or separates by zoom 8), `pick` (tapping each place selects it, at the first zoom where its marker is not stacked under a neighbour's; and a tap at the deepest point of each big place selects that place, not a small neighbour's marker), `sweep` (folded in from `pipeline/sweep_test.py`: every place, or a seeded 40, aimed at as auto-next does at every zoom from the whole map to the closest, is visible and a real tap selects it), `labels` (inside the stage, off the interface, no overlap, at least 12 px, contrast 4.5), `props` (quick tier and every theme: at the home view, in browse and with 40 % named, no label box touches a frame prop's box such as the NYC skyline, and every pixel a frame prop draws opaque is still its colour when the frame is done: no sky tint, veil or weather drawn over it), `stable` (labels don't flicker while dragging), `minimap`, `colours` (Lab distances, also under simulated colour blindness), `states` (every place is painted in the colour its state calls for; the selected place blinks) |
| `flows` | First run, play loop (wrong answer and its hint, which must be the app's own answer check for that guess, never a hard-coded wording; right answer, counter, colour, auto-next), spelling help (confirm, expiry), pause and start-over, finish (developer "almost finish" to the win dialog and "See my map"), backup (export, the erase phrase, import), settings (each toggle saved and kept after a reload, sound switches, theme list), keyboard (desktop keys; the on-screen keyboard types, hides and never covers the selected place), group panel, carousel (every game once, wraps, back), games list and search, hover, wobbly tap, themes (desktop: damaged theme choices dropped, the header button and its tooltip, T only where nothing is typed and Alt+T everywhere, the Settings list with keys and focus, a tap mid-flight applied on arrival, export and import keep the theme, no button on a map without themes). Per game: Learn (everything named, a tap opens the card, facts and flag, A-Z previous and next, long names not cut off, nothing saved) |
| `data` | `answers` (outcomes of the probes in `tools/vt/data_probes.py`, kept as a snapshot), `names` (every place accepts its own name, no answer names two places), `spoilers` (no neighbouring place is labelled with a name that is an answer in another game), `facts` (every place has fact rows, no empty values, every flag file exists) |
| `perf` | Frame time while panning, pinching and tweening (CPU throttled 2x): median 4 ms, 95th percentile 8.3 ms. Scene time, also for every theme in the full tier (`perf.scene.pan`, unthrottled, median 1.5 ms). Play to first frame. Paints per second while idle. Memory growth over six drags. Failing runs are repeated twice, and the history is kept in `out/vt/perf_history.json` |
| `pipeline` | Full tier: the gameplay tests in `pipeline/*_test.py`, run as they are (one job per game where they take one): `home` (back to all games lands on the game's home view), `frame` (auto-next frames the next place in the middle of the open map), `thin` (thin land stays in one piece, neighbours touch), `sibling` (phi/php and usa/usc switch without a wipe and keep the view and decorations). `sweep_test.py` runs as `map.sweep` on a sample |
| `themes` | For every theme of every game: goldens, motion (`pan`, `release`, `guard`; in the full tier also `clock` and a `sheet`), and map `colours`, `states` and `labels` on the themed palette, plus `tools/check_themes.py` when it exists |

## Review tools beside the suites

- `python3 tools/vt/shots.py <dir>`: the device screenshot set (home, play with a place picked, a dialog) for world, nyc and bag at 390x844, 844x390, 1024x1366, 1366x1024, 1440x900 and 1920x1080, golden clock and seed. Used for before/after review folders.
- `python3 tools/vt/glyphs.py`: every character the game shows (map names, fact cards, notes, interface strings) against the pixel fonts that draw it; exit 1 when a font misses a Latin letter, punctuation or interface symbol it should draw (other scripts and currency signs fall back to a system font by design).

The layout suite runs at every viewport in `VIEWPORTS` in the full tier (also `tab` 1024x1366, `tabland` 1366x1024 and `laptop` 1440x900); the other suites keep to `CORE_VIEWPORTS`.

## Decorations: what the item checks read

The decoration framework (`web/js/scene.js`) reports what it drew. With `KM_SCENE.record = true` (the harness sets it, through `KM_TEST.scene({ record: true, instant: true })`), every frame leaves `KM_SCENE.items`: `{ id, kind, x, y, w, h, a, e }` in buffer pixels (`e`: how far the box was grown for the sprite's extras, a glow or a wake). `inject.js` keeps that list with each captured frame, plus the frame's scale and map offset (`k`, `mox`, `moy`). `KM_SCENE.instant = true` turns time fades off, so a frozen clock shows the final picture. `KM_SCENE.stats.guard` counts sprite pixels that fell off their declared surface and were not drawn; it must stay 0 (`stats.by` names the item).

`tools/vt/items.py` holds the checks on that list: `anchored` (a map-anchored item fits `x + mox = m * k - c` over every frame of a zoom, within 1.5 px), `vanished` (an item wholly on screen at full alpha disappears while zooming in), `pops` (an item appears or disappears away from an edge at an alpha above what the zoom ramp allows in that step) and `moved` (a prop that did not follow the map at the same scale). D1 ignores the pixels a screen-path flier covers (the birds over the sunset sky). Commits from before the framework fall back to colour tracking (`sig.py`), so `--against` still works on them.

## Known issues

`tools/vt/expectations.json` lists the checks that fail today because of known bugs: palette distances under simulated colour blindness, a few unhealed seams and undarkened borders, small touch targets of the compact landscape header, places that focusOn does not bring above the keyboard, the skyline frame props under the answer panel, map-raster jitter (L6) in three motion checks, and frame budgets on the shared VM. Each entry says what was seen. The decoration motion bugs of the old scenes are fixed by the decoration framework and no longer listed. Each entry is a check-id glob and a reason:

```json
{ "id": "motion.pan.phi.*", "reason": "decorations are searched on the visible raster (background_framework.md A1-A3)" }
```

A failing check that matches an entry is reported as `known`, not `fail`, so the run can be green while the bugs are open. Keep entries narrow: a glob that is too wide hides new regressions. When you fix a bug, delete its entry, and the run tells you if you forget (`expect.stale.*`).

## Accepting baselines (golden review)

Baselines live in `tools/vt/baselines/<game>/<theme>/<viewport>/<state>.buf.png|.page.png`, and data snapshots in `tools/vt/baselines/data/`. `baselines/meta.json` records the browser build and platform they were made with. On another browser or platform, the stored images are not compared (`skip`). Use `--against <ref>` instead: it checks out that commit in a temporary `git worktree`, runs the same scenarios on it in this browser, and compares the two runs. A/B mode needs no stored images and works on any machine.

A golden diff is a question, not a verdict: was this change meant?

1. **State the intent before you run.** Write `tools/vt/intent.json` (it is not committed):
   ```json
   { "reason": "flag sun becomes map-anchored (background framework, phase 3)",
     "expect": ["golden.phi.*", "golden.php.*", "golden.mnl.*"] }
   ```
2. **Run.** A diff that matches `expect` is `changed`. Any other diff is `fail`. Signals to judge a `fail`:
   - the game or theme is not touched by your change;
   - the golden's `layer` is `map` although you only edited a scene, or the reverse;
   - only `page` changed and `buf` did not, so it is the interface (CSS, labels, fonts), not the map;
   - the same diff shows in every game, so it is the engine or shared CSS.

   Fix the code, or, if the change is in fact wanted, add the pattern to `expect` with a reason.
3. **Review every `changed` and `new` image.** If there are more than 20, review the five largest diffs, at least one per game and one per viewport, and no fewer than 20 in all. Write one line per item to `out/vt/review.json`:
   ```json
   [ { "id": "golden.phi.classic.phone.play.buf", "ok": true, "note": "sun now sits in open sea east of Palawan" } ]
   ```
   An image that shows a defect (something cut off, drawn on top of a place, unreadable) is `"ok": false`, and that blocks the update. A trailing `*` in an id covers a group you checked as a whole.
4. **Accept.** `python3 tools/vt/run.py --accept` copies exactly the reviewed `changed` and `new` items of the last run into the baselines. It refuses if any `fail` remains or any item is unreviewed.
5. **Commit** the baselines in the same commit as the code, and put the intent's reason in the commit message.

`--update` writes every golden of the run without review. It exists only to create the baselines the first time (or for a new browser build, together with `meta.json`).

## Adding things

**A game.** Add it to the carousel and the app as usual. The suites pick it up from `KM_TEST.games()`. The first run reports its goldens and answer snapshot as `new`: review them and `--accept`. Optional extras:
- answer probes (common alternates and misspellings) in `tools/vt/data_probes.py`;
- if its scene has hero sprites and is not yet on the decoration framework, their signature colours in `tools/vt/sig.py`, and the ones that belong on water in `WATER` in `suites/sprites.py`;
- if it has its own files outside `web/maps/<game>.js`, a line in `CHANGED_MAP`.

**A theme.** Add it to `web/js/themes.js`. The `themes` suite reads `KM_THEMES.GROUPS` and runs goldens, motion and map checks on it. Run `python3 tools/vt/run.py --suites themes --themes all --games <game>`, review, then `--accept`.

**A golden state.** Add it to `STATES` in `tools/vt/scenarios.py` (how to reach it and which images to keep), and to a tier's `states`.

**A motion case, map check, layout check or flow.** Write one `async def` in the suite module, register it in that module's table (`CASES`, `CHECKS`, the flow list in `run()`), and add its name to the tiers in `scenarios.py`. Use the check id convention. Use `KM_TEST` to reach states and real input to act. Assert a property where you can, and use goldens only for what a property can't express.

**A viewport.** Add it to `VIEWPORTS` in `scenarios.py`.

## The app's test hook

With `?test` in the URL (and only then), the block at the top of `web/js/app.js` installs a virtual clock (`&t=ms` freezes it from the first frame) and a seeded `Math.random` (`&seed=n`). It then loads `web/js/test.js`, which defines `window.KM_TEST`:

`ready()`, `games()`, `themes()`, `state()`, `scene({ record, instant, reset })` (the decoration framework's switches and `KM_SCENE.stats`), `setView(v)`, `clock.{freeze,step,unfreeze,now}`, `seed(n)`, `settle()`, `browse(game)`, `play(game, {learn})`, `select(x)`, `focus(x)`, `frameOn(x)`, `solve(fraction|count|names)`, `reveal(n)`, `reset()`, `finish()`, `open('settings'|'games'|'places'|'pause'|'tip'|'hello'|'win'|'card:<place>')`, `close()`, `theme(group, id)`, `palette()`, `items()`, `raster()`, `pixels()`, `marks()`, `labels()`, `ui()`, `errors()`, `req()`, `feats()`, `answers(probes)`, `facts()`, `toPage(x, y)`.

`web/js/test.js` is not precached by the service worker (`pipeline/make_sw.py` skips it): it is never loaded without `?test`.

`KM_TEST` only reads state and calls the functions the UI itself calls. Keep the hook in `app.js` as one block, because other branches edit that file. If you rename an internal it lists (`__KM_IN`), update the list. `?dbg` (`__kmDbg`, `__kmSet`, `__kmOpen`) still works as before.

The harness also works on commits without the hook. `tools/vt/inject.js` patches the clock, `Math.random`, `requestAnimationFrame` and the canvas from outside, and the suites fall back to the saved game and real clicks. That is how A/B mode tests old commits.

## Files

```
tools/vt/
  run.py            the one command (tiers, filters, -j, --shard/--merge, --against, --accept, report)
  kmh.py            harness: sessions, viewports, pages, input (mouse, touch, pinch, wheel, keys), frame capture
  inject.js         instrumentation: virtual clock, seeded random, per-frame capture, label log, paint counter
  scenarios.py      viewports, states, tiers and budgets, thresholds, CHANGED_MAP (all data)
  report.py         statuses, expectations, intent, contact sheet, summary.json
  store.py          baselines, comparison, data snapshots, --accept
  detect.py         motion detectors D1-D5      imgdiff.py  exact and perceptual image diff
  items.py          checks on the scene's own item list (anchors, vanish, pops, props that left their place)
  color.py          contrast, Lab, colour-vision simulation      sig.py  hero sprite colours (A/B on commits before the framework)
  data_probes.py    answer probes per game
  expectations.json known issues on main
  suites/           errors golden motion sprites layout map flows data perf themes
  baselines/        goldens and data snapshots, meta.json
  intent.json       (not committed) what the change in progress is meant to alter
out/vt/             (not committed) index.html, summary.json, img/, cur/ (this run's images), review.json, perf_history.json,
                    jobs.json (seconds per job of this run), job_history.json (last seconds per job: scheduling)
```
