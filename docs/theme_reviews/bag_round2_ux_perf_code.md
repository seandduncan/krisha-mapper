# Baguio themes, subway themes and unified NYC look, round 2: UX, performance, code quality

Reviewer: independent (round 2). Branch `bthemes` @ df80631 (merged with main: UK split, aurora veil, decoration
framework). Current main for the trial merge: `krisha-mapper` @ e282e22.
Scripts and raw output: `/home/claude/km-bth-review2/` (nothing in the app was edited).

| script | what it checks | output |
|---|---|---|
| `vt/run.py` (round-1 copy) | motion suite pan, fastpan, release, zoomtrip, history, guard + errors; bag, nysub, nyc, nyhd every theme, world (errors only: globes have no motion suite); phone + desktop | `out_m2.log`, `out/m2/` |
| `switch_all.py`, `altt_mini.py` | the header button on all 11 games (order, toast, `--bg`), Alt+T and typing in play, reload, Learn; probe for `kc` reaching a non-NYC map across fly-overs; minimap colours vs map colours | `switch_all.out`, `altt_mini.out`, `mini2.out` |
| `bagui.py`, `sanit.py`, inline UK / swatch check | Baguio button at 4 viewports, Settings, T / Alt+T, persistence, export / import, sanitize, fly-over queue; UK save migration; subway swatches | `bagui.out`, `sanit.out`, `misc.out` |
| `errs.py` | JS errors, 11 games × every theme, home + play (drag, zoom, tap) + Learn, phone + desktop; on bthemes and on the trial merge | `errs_bth.out`, `errs_merge.out` |
| `aurora.py`, `aurora2.py` | world Aurora: the selected country is never touched by the veil; scene cost while spinning | `aurora*.out` |
| `spikes2.py` | scene (deco) cost per frame on real pans (3 buffer px per frame), 3 × 120 frames, z = 1 and 2, 1× and 4× CPU; the same on main | `sp_*.out` |
| `perf.py`, `perf3.py`, `perf3main.py` | whole frame while dragging (perf.py: the round-1 tiny steps; perf3: 3 buffer px per frame), heap growth; main for reference | `perf_phone.out`, `perf3_*.out` |
| `stall.py`, `stall4.py` | first choice of each theme in a session (no `?dbg`): `placeMs`, first deco call, long tasks | `stall.out`, `stall4.out` |
| `prof.py` | CPU profile of the subway scenes while panning | `prof_nyc.out` |
| `sleep_rm.py`, `rm_world.py` | render loop sleeps; reduced motion keeps every bag / nysub / nyc / nyhd / world theme still | `sleep_rm.out` |
| `mem2.py` | heap after GC over 48 drags, 40 zoom trips and 40 theme clicks on bag, nysub, nyhd | `mem.out` |
| `tests/` | `/home/claude/test` e2e, themetest, bagtest, confirm, repointed to this clone | `tests/*.out` |

Every run loads `file:///home/claude/km-bth/web/index.html?dbg` in headless Chromium (stall.py: without `?dbg`),
aborts every non-file request and seeds `km:save {"tip":true,"hello":true,"cur":<game>}`.
The VM has 2 vCPUs and software rendering, and another agent's full visual suite shared the CPU for the first hour;
all performance numbers below were taken after that, at load 2 to 4, and the medians repeated across runs.
Severity: **S1** must fix before shipping, **S2** should fix, **S3** nice to have.

## Verdict: **SHIP**, with one S2 performance item to fix next

No S1. Every functional check passes:
- 202 / 202 motion and error checks;
- 0 JS errors in 74 game × theme × viewport runs, on bthemes and on the trial merge with current main;
- all UI checks: 29 / 29 Baguio, 11 / 11 games cycle correctly, Alt+T on 11 / 11;
- e2e 23 / 23, themetest 27 / 27, bagtest 60 / 60, and confirm behaves as expected;
- memory is flat, the render loop sleeps, and reduced motion holds on every flat map.

Every round-1 item is fixed and verified (section 7).

The S2 item: the unified NYC look gives the subway and historic-districts maps the neighbourhoods map's
night-harbour scene and its cost. On a real-speed pan, the NYC scenes cost **1.3 to 2.9 ms** per frame at 1× (budget
1.5 ms) and **5.4 to 9.1 ms** at 4× throttle.

The builder's response reports 0.2 to 0.7 ms (1×) and 0.8 to 3.0 ms (4×). Those numbers come from a pan of 0.0004 map
units per frame. That is **0.28 buffer px per frame on nyc and 0.49 on nysub**, so most frames never shift the raster,
and the scene takes its cached path.

The neighbourhoods map costs what it already costs on main (classic 1.5–1.7 ms there too). The regression is on the
subway map: classic goes from 0.1 to 1.5–2.0 ms, and snow from 0.1–0.2 to 1.8–2.9 ms.

This is a cost the user's "one look on all three maps" requirement implies, and frames stay under 8.33 ms on average
at 1×. So it is not a ship blocker. The fix (section 3.4) is in the framework and would speed up main's nyc map too.

---

## 1. Theme switching, persistence, sanitize: all pass

| check | result |
|---|---|
| Header button, all 11 games (`switch_all.py`) | Each click moves to the next theme in group order and wraps around: world, usa / usc, ny, phi / php and mnl have 3 themes; nyc / nysub / nyhd and bag have 4. The toast says "Theme for New York City maps: Harbor Day (2 of 4)" where a group has several games, and "Theme: …" otherwise. `--bg` differs for every theme. Learn: a click and `t` both cycle. |
| Play | Typing `tt` / `trt` never changes the theme, and Alt+T cycles on all 11 games. (A first run that pressed Escape before Alt+T opened the pause screen instead; that is the test's fault, not the app's.) |
| Persistence | A reload keeps the theme (11 / 11). nyc, nysub and nyhd share one choice (`{"nyc": …}`). |
| Baguio (`bagui.py`, 29 / 29) | Button hit-testable at 320×568 (hidden in play only, as for other regions), 390×844, 844×390, 1280×800. Order `classic → bloom → fog → lights`. Settings: 4 options, roving tabindex, ArrowDown moves the choice. Export `{"bag":"lights","nyc":"snow"}`; importing `{"bag":"fog","nyc":"nope","phi":"classic","bogus":"x","mnl":5}` gives `{"bag":"fog"}`, and the CSS and tooltip follow at once. Import then reload keeps the theme. Fly-over mnl → bag shows the button; a click queued while flying away from bag is applied to mnl on arrival. |
| Sanitize (`sanit.py`) | `"bloom "`, `"BLOOM"`, `["fog"]`, `"toString"` and `"classic"` are dropped. `toString` / `constructor` / `__proto__` keys are dropped. A string or `null` theme gives no theme. No errors. |
| UK split (merged from main) | A save with `GB` named becomes England, Scotland, Wales and Northern Ireland named. With `GB` revealed and Scotland named, the other three are revealed and Scotland stays named. |
| Swatches | Baguio's first square is the surrounding towns (`rgb(104,146,112)` classic). The subway's squares are water, boroughs, parks and outside land, from the theme's `kc`. |

## 2. Motion (framework suite, run independently)

Run: `vt/run.py --games bag,nysub,nyc,nyhd,world --suites motion,errors --themes --motion pan,fastpan,release,zoomtrip,history --viewports phone,desktop`.
Result: **202 pass, 0 fail**, in 2094 s.

- **Pan, fastpan, release and guard:** 0 px on every map and theme. Nothing jumps, pops or crawls.
- **zoomtrip, phone / desktop:**

  | map | phone | desktop |
  |---|---|---|
  | bag, every theme | 44 | 4 |
  | nysub | 30–37 | 2–4 |
  | nyc | 2–5 | 6 |
  | nyhd | 32–37 | 42–56 |

  In every case, **0 of the differing pixels are where the map raster itself is equal**. All of the difference is engine
  rasterisation, and classic shows the same counts.
- **Note: nyhd Harbor Day on desktop is at 56 px.** The suite's same-view limit is 60, and nyhd classic is at 42. It
  passes, but with little headroom.
- **history:** 0–28 px, all of it engine pixels.
- **World:** errors pass on phone and desktop. Globes have no motion suite, so `aurora*.py` covers Aurora (section 3.3).

## 3. Performance

Phone: 390×844 at dpr 3 (buffer 195×382). Desktop: 1440×900 at dpr 2.

### 3.1 Scene (deco) cost on a real pan, ms: median / p95 (`spikes2.py`, phone, 3 × 120 frames, 3 buffer px per frame)

| scene | z=2, 1× | z=1, 1× | z=2, 4× | main, z=2 1× | builder's table (z=2, 1× / 4×) |
|---|---|---|---|---|---|
| bag classic | 0.1 / 0.3–0.5 | — | 0.5–0.6 / 1.1–2.3 | — | 0.1 / 0.8 |
| Panagbenga | 0.2 / 0.3–2.8 | — | 0.8–1.1 / 1.8–3.4 | — | 0.2 / 1.0 |
| Fog Season | 0.9–1.2 / 3.4–6.3 | 1.0 / 1.8–3.8 | **4.2–4.8** / 8.1–13.6 | — | 0.8 / 4.3 |
| Hillside Lights | 0.8 / 2.4–3.6 | 0.8 / 3.0–3.9 | 3.6–3.8 / 5.5–8.7 | — | 0.8 / 3.9 |
| nysub classic | **1.5–1.6** / 1.7–5.5 | **1.5–2.0** / 6.2–6.6 | **7.1–7.6** / 11.6–14.3 | 0.1 | 0.3 / 1.8 |
| nysub Harbor Day | 0.8–0.9 / 1.1–3.6 | — | 3.7–3.9 / 6.4–7.1 | — | 0.2 / 1.0 |
| nysub Manhattanhenge | **1.8–2.1** / 4.1–6.4 | **1.9–2.1** / 5.9–6.7 | **7.7–8.1** / 10.2–14.5 | 1.2–1.3 | 0.5 / 2.7 |
| nysub First Snow | **1.8–2.9** / 5.0–6.4 | **1.7–2.3** / 6.4–7.9 | **7.3–7.4** / 10.2–13.3 | 0.1–0.2 | 0.5 / 2.4 |
| nyc classic | **1.5–1.6** / 4.8–5.1 | **1.6–2.2** / 4.4–5.9 | **6.9–7.0** / 11.6–16.3 | 1.6–1.7 | 0.3 / 1.8 |
| nyc Harbor Day | 0.9 / 3.6–4.6 | — | — | — | 0.2 / 0.8 |
| nyc Manhattanhenge | 1.3–1.5 / 5.8–7.2 | — | 5.6–6.8 / 8.4–16.7 | 2.0–2.2 | 0.7 / 3.0 |
| nyc First Snow | **1.7–1.8** / 5.4–7.7 | **1.6–1.9** / 5.1–6.1 | **7.6–9.1** / 12.6–15.0 | 1.6–1.9 | 0.6 / 2.5 |
| nyhd classic | 1.2–1.3 / 4.4–7.2 | 1.4–1.5 / 3.5–3.7 | 5.4–5.6 / 8.7–9.9 | 1.1 | 1.3 / 5.9 |
| nyhd Harbor Day | 0.5 / 3.4–4.9 | — | — | — | 0.6 / 2.4 |
| nyhd Manhattanhenge | 1.3–1.5 / 4.5–5.1 | — | 5.3–5.5 / 8.3–12.6 | — | 1.4 / 6.1 |
| nyhd First Snow | 1.3–1.4 / 3.5–6.0 | **1.7–1.9** / 4.8–5.0 | **6.2–6.6** / 9.8–11.6 | 0.1 | 1.5 / 7.0 |
| world classic / Aurora / Desk Globe (spinning) | 0.2 / 0.3–0.5 / 0.5 | — | Aurora 1.2–1.4 / 3.3–4.1 | — | — |

The Baguio scenes reproduce the builder's numbers. Fog Season is a little higher, but inside the budget at 1×.
Hillside Lights improved from round 1 (1.0–1.2 → 0.8 at 1×, 5.5–6.1 → 3.6–3.8 at 4×), and so did Panagbenga
(0.4–0.6 → 0.2). The NYC rows do not reproduce the builder's numbers, for the reason given in the verdict.

### 3.2 Whole frame while dragging, phone, avg / p95 ms, frames over 8.33 ms of 119 (`perf3.py`, 3 buffer px per frame)

| map / theme | bthemes 1× | main 1× | bthemes 4× |
|---|---|---|---|
| bag classic / Panagbenga / Fog / Lights | 2.8 / 5.9, 1 · 3.6 / 8.3, 5 · 3.6 / 6.6, 1 · 4.8 / 9.7, 10 | — | 14.0 · 11.0 · 14.2 · 14.1 (avg) |
| nysub classic / day / henge / snow | 5.1 / 8.1, 4 · 4.0 / 8.9, 8 · 4.8 / 11.0, 10 · 5.5 / 12.9, 12 | 3.2 / 8.5, 6 · 5.2 / 9.5, 13 · 5.6 / 11.5, 17 · 4.5 / 10.0, 11 | 18.4 · 10.8 · 16.5 · 16.4 |
| nyc classic / day / henge / snow | 7.9 / 16.4, 28 · 5.1 / 7.5, 3 · 5.9 / 9.9, 16 · 6.0 / 13.0, 14 | 8.4 / 14.7, 42 · 7.6 / 15.0, 39 · 6.9 / 14.7, 24 · 8.3 / 13.0, 52 | 21.0 · 14.0 · 15.9 · 21.1 |
| nyhd classic / day / henge / snow | 6.6 / 11.1, 16 · 5.8 / 14.4, 11 · 6.8 / 14.4, 18 · 5.6 / 9.9, 9 | 8.6 / 21.7, 37 · 6.8 / 12.9, 28 · 8.8 / 19.2, 45 · 6.8 / 17.9, 22 | 24.4 · 15.0 · 18.1 · 25.8 |

At 1×, every map's average frame fits 8.33 ms. Against main:
- the historic districts are no worse;
- the neighbourhoods map is the same or better;
- the subway map's classic costs about 2 ms more per frame.

At 4×, the engine alone (bag classic, 14 ms) is over budget, so the scenes only add to it there.

With the round-1 method (`perf.py`, sub-pixel steps), the same runs give 1.7–5.5 ms frame averages and scenes of
0.2–1.4 ms. That shows how much the cached path hides.

### 3.3 Other measurements

**First choice of a theme in a session, without `?dbg` (`stall.py`, phone, 1×; `stall4.py`, 4×):**

| theme | `placeMs` | first deco | long task | 4×: first deco / long task |
|---|---|---|---|---|
| Harbor Day (nyc / nysub / nyhd) | 5–25 | 8–35 | ≤ 56 | 49–55 / 104–127 |
| **Manhattanhenge** | **27–50** | **38–79** | **58–98** | **139–145 / 210–216** |
| First Snow | 1–5 | 12–23 | — | — |
| Panagbenga | 2.5–7 | 30–41 | ≤ 56 | 97 / 180 |
| Fog Season | 1–3.7 | 49–54 | 63–71 | 122 / 159 |
| Hillside Lights | 0.9–1 | 10–20 | — | — |
| Aurora / Desk Globe | — | 4–15 | — | — |

- **Harbor Day is fixed.** It was 55–156 ms in round 1; the response says 19–58 ms, and this run measures 5–25 ms of
  placement. `FERRY_L` holds: under `?dbg` no console error appeared on any NYC map in any run.
- **Manhattanhenge is now the largest one-off.** The time goes to `subSun`, which is placement plus the skyline.
- **Panagbenga and Fog Season** pay in their first deco call, which makes the scatter / drift tiles, not in placement.

**CPU profile, subway map panning (`prof.py`).** The framework's distance fields take the largest scene share:
`openMask` 1.8–2.1 %, `chamfer` 1.4–1.5 % and `dist` 0.6 % of all samples. Next are `shoreLights` (1.4–1.5 %) and the
henge glow `tint` (2.3 %). `paint` itself is about 6 %.

**World Aurora veil (`aurora2.py`):**
- 0 changed pixels in the selected country over 13,000–125,000 sampled selected pixels, while the veil lit 63–262
  playable pixels per frame (`stats.veil`).
- The UK's four new countries pass the errors suite under Aurora.
- Cost while spinning: 0.3 ms median at 1× and 1.2–1.4 ms at 4×. Desktop p95 is 4.3 ms.
- One early run showed a 421 ms max during the other agent's load; a quiet rerun gave a 13–15 ms max.

**Render loop (`sleep_rm.py`):**
- Lights active idle: 10 paints/s. After 30 s idle: 5/s.
- Paused: 0. Hidden page: 0.
- Settings open: 0 paints, and choosing a theme repaints the map behind the sheet.

**Reduced motion:** the canvas stays the same over 1.3 s for every theme of bag, nysub, nyc and nyhd, home and play,
and for world in play.

The **world home globe changes about 550 px per 1.5 s under reduced motion**, in every world theme. That happens on
main as well (`rm_world.py`: classic 555 px on main). The view does not move (`lam` stays put), so something in the
globe's home drawing ignores reduced motion. It is not from this branch; it is listed as S3 for whoever owns the
globe.

**Memory (`mem2.py`, heap after GC, MB):**

| map | start | after 48 drags + 40 zoom trips | 20 / 40 theme clicks |
|---|---|---|---|
| bag | 14.37 | 15.30 | 15.42 / 15.43 |
| nysub | 14.65 | 15.39 | 15.50 / 15.52 |
| nyhd | 14.81 | 15.67 | 15.82 / 15.80 |

Flat. Heap growth over 3 drags is ≤ 0.74 MB in every case, and ≤ 0.4 MB outside nyc / nyhd.

### 3.4 Performance findings

- **S2: the unified NYC scenes cost over the 1.5 ms budget on real pans, and the response's table understates them**
  (`scene.js:119-140` `dist` / `openMask`; `art.js:310-336` `nightHarbour`; `art.js:961-973` the theme factory;
  `docs/theme_reviews/bag_round1_response.md` section 7).
  - **Where the cost goes.** Every frame that shifts the raster, `dist()` and `openMask()` redo a full chamfer of the
    padded window. With `reach: 12`, PAD is 20, so the padded window is about 235×422 on a phone. `shoreLights`, the
    henge glow and the swell loop come on top of that.
  - **The fix is in the framework, as was done for `cityDist`.** A pan at the same scale is an integer shift
    (`mox` / `moy`). So:
    1. shift `Dp` / `E` with `copyWithin`;
    2. recompute the strips that came in, plus a band of `ceil(mx / 3)` px next to them (a 3-4 chamfer saturating at
       `mx` cannot change a value farther than that);
    3. rebuild `om` / `D` from those strips only.

    Expect the NYC medians to fall to about the Harbor Day level (0.5–0.9 ms). Main's nyc classic would speed up too.
  - **A cheaper stopgap for the subway map.** Use `reach: 6` for the `sub*` scenes and the nysub classic: the subway
    map's water is mostly the harbour, and the shore-light band does not need 12 px. That alone halves the padded area
    the chamfers work on.
  - **Correct the response's table.** Measure with a pan of at least 1 buffer px per frame, for example
    `3 / (v.s * v.z)` map units, as `spikes2.py` does.
- **S3: Manhattanhenge first choice, 38–79 ms at 1× and 210 ms of long task at 4×** (`art.js:886-907` `subSun`).
  - The window chamfer and up to 20 bearings × (W + H) / 2 steps run in one task, with a `keep.some` over every label
    box at every step.
  - Fixes: step `d` by 4 and refine around the best hit; prune by `r < rMin` before the keep test (already done); test
    `keep` against a coarse grid of the boxes. Or search on a half-resolution window: the sun is 8–28 px across.
- **S3: Panagbenga / Fog Season first frame, 30–54 ms (97–122 ms at 4×).** The first deco builds every visible
  scatter tile in one call. Spreading tile creation over two or three frames (a budget per frame, then
  `c.animate()`) would hide it. Low priority.

## 4. Code quality

### 4.1 `fcol()` kind colouring on nyc / nysub / nyhd (`app.js:457-462`, call sites `465`, `479`, `1034`)

- **Own-key lookup:** `Object.prototype.hasOwnProperty.call(kc, k)`. A kind named `constructor` can no longer find a
  function.
- **One rule everywhere.** colorOf, featColors and the minimap all use `fcol(f) || th.ctx`.
- **Minimap verified on screen** (`mini2.out`). For nyc and nyhd (and nysub for the kinds inside the minimap's box),
  every `kc` colour appears in both the minimap and the map.
- **Which games carry `kc`:** only the NYC group's themes (`all.kc`, `per.nysub.kc`) and the base palettes
  `TH.nysub` / `TH.nyhd`. nyc classic has none, so the neighbourhoods map's classic is unchanged.
- **The data.** Non-required features on other maps have no `kind` (world 53, ny 30, mnl 30, bag 19, phi 8, php 9,
  usa 1). On the NYC maps:
  - nyc: 13 without a kind (→ outside), park 48, cemetery 14, rural 1 (→ outside), airport 2;
  - nyhd: the same plus nta 197 (→ boro);
  - nysub: boro, park, cemetery, airport, outside (all with `col`), and station 21 (no `kc` key, no `col`, so they stay
    on `th.ctx`, as before).
- **S3, leak during fly-overs** (`app.js:1215` `preview(k, v, quiet)` sets `artKey` only; `app.js:1266-1269`).
  - **What happens.** When the view leaves an NYC map for the globe, `preview('world', …, true)` draws the world while
    `th` is still the NYC palette, until `theme(P.key)` runs after the 170 ms wipe.
  - **What the probe measured.** In 12 of 12 runs (each NYC map × each theme, flying to ny, world, phi and usa), the
    world scene ran 1 to 6 frames with a `kc` theme. Because `fcol` now maps a feature with no kind to
    `kc.outside`, the world's 53 surrounding features get the NYC "outside" colour in those frames.
  - **How much it matters.** The globe was already drawn in the NYC water and land colours there (that is older
    behaviour), so the new effect is small and covered by the wipe.
  - **Fix.** Make the rule independent of global state:
    - in `preview` with `quiet`, set `th = thOf(k)` without touching the CSS; or
    - apply `kc` only when the map is one of nyc / nysub / nyhd, for example `const kc = NYC.has(L.key) && th.kc`,
      passing `L` into `fcol`.
- **S3 doc.** `themes.js:7-8` says "the subway map has no towers or windows", which is no longer true now that the
  skyline stands on all three maps. No theme uses `notes[game]` any more, so keep the mechanism but fix the example.

### 4.2 The retired historic-districts engraving: leftover dead code

The engraving, paddle steamer, `STEAMER` / `HDDAY` and the brownstone theme scenes are gone, and no top-level
identifier in `art.js` or `scene.js` is left unused. One code path is dead:

- **`art.js:194-211`** is the `hist` branch of `buildSkyline` (the brownstone row with stoops and lamp posts). Every
  caller passes `hist = false`: `art.js:321` and `art.js:861`.
- With it, these go too:
  - the `hist` parameter of `buildSkyline` / `skylineFrames` (`art.js:188`, `252-253`, the `'house'` id at `263`);
  - `skylinePal`'s `hist` parameter and its cases 8 / 9 / `body2` (`art.js:845`, `854-857`);
  - `skyCols`' `stoop` / `post` / `body2` (`art.js:866`);
  - kinds 8 and 9 in the comment at `art.js:189`.

**S3: remove them.** That is about 25 lines, and the next reader will not hunt for a brownstone caller.

### 4.3 Baguio scene rewrites (`art.js:1113-1367`)

Sound, and consistent with the framework's map-fixed rules:
- **Hillside Lights.** `cityDist` keeps a shift cache: `copyWithin`, the incoming strips only, the coordinate arrays
  in the cache. `cdAt` handles a window pair just off the screen.
- **Panagbenga.** Drift heads are kept per 64 px tile and scale, in a Map cleared above 600 tiles. A head is drawn
  whole or not at all.
- **Fog Season.** Fog is computed per 2×2 block into a reused `sh.fogA`, ordered-dithered on the map grid, and thins
  near the city.
- **Shared.** The Benguet pines are scatter, and `floatFrame` keeps clear of label boxes and the home arrows.
- **Edge cases.** Negative coordinates are handled by `>>` / `& 3`, which floor and wrap correctly for negative
  integers.

The motion suite confirms all of this: 0 px on pan and fastpan, and the guard is 0.

- **S3.** `farmTown` (`art.js:1258`) is a module-level variable that `place` sets for the scatter's `avoid`. It is
  harmless with one Baguio map. A field on `U.st()` would keep it per scene.
- **S3.** `cityDist` creates a `fill` closure on every call, despite the "nothing is allocated per frame" comment.
  It is trivial, but the comment is not exact.

### 4.4 `tools/check_themes.py` / `dump_themes.js`

- **The kind and line colours are now read from data.** `dump_themes.js` gets `subKinds` and `subLines` from
  `maps/nysub.js`, and `kinds` per NYC map with the same `KIND_AS` mapping as `app.js`. The round-1 hard-coded
  `O0` / `P0` are gone.
- **New subway rules:** cemetery and airport against the boroughs, outside against parks and cemeteries, every kind
  against the water, and the water against every MTA line. Blink fills now need ΔE ≥ 25 from every named colour.
  There are glow (veil) rules from main as well.
- **On nyc / nyhd, `ctx` is now every kind shown.** So "surrounding" rules see parks, cemeteries and the city around
  the districts.
- **Result: 0 themes failing**, on bthemes and on the trial merge.
- **S3: `KIND_AS` is duplicated** in `app.js:461` and `tools/dump_themes.js`. If one changes, the checker silently
  checks a different mapping. A one-line assertion in the checker would catch that, for example: dump every NYC
  feature's `fcol` kind from `app.js`'s own function, as `TH` is already extracted.
- **S3: the "original" exemption now covers looks that are not original.** The new nysub and nyhd classics are
  reported as `original` and never fail. They are better than before:
  - the old nyhd classic failed 13 rules; the new one fails 7, all inherited from the nyc palette;
  - the new nysub classic passes every rule.

  But nyhd classic has `named~surrounding[protan] 6.0 (<10)`, against the neighbourhoods' slate that now surrounds
  the districts. Consider exempting only `game == group's first game` for classic, or listing the accepted weak pairs
  explicitly.

## 5. Service worker (`web/sw.js`)

- `python3 pipeline/make_sw.py --check` reports "sw.js is current" (`km-f474487f7ea1`).
- Flags are skipped in the precache but hashed into the version (`make_sw.py:14`, `34-35`), so the three new UK flags
  (`gb-eng`, `gb-sct`, `gb-wls`) bump the version and are cached the first time they show.
- In the trial merge, `sw.js` is the only conflict. It is resolved by regenerating, which gives `km-ef21fcd2341b`,
  and `--check` then reports it current.

## 6. Trial merge of current main (e282e22) into a throwaway copy

`cp -r /home/claude/km-bth /tmp/bth-merge2 && git pull --no-rebase /home/claude/krisha-mapper main`.

- **Main brings:** home view reset, centred auto-next, the iPhone keyboard, sibling cross-fade and the thin-land
  spine.
- **Auto-merged:** `web/js/app.js`, `web/js/scene.js`, `web/css/app.css` and `web/index.html`.
- **One conflict: `web/sw.js`** (the version line only). It is resolved by regenerating.
- **After the merge:**
  - `check_themes.py`: 0 failing.
  - `errs.py`: 0 JS errors in 74 game × theme × viewport runs.
  - main's `pipeline/sibling_test.py`: ALL PASS.
  - main's `pipeline/home_test.py`: ALL PASS.
- **Siblings.** `docs/siblings.md` on main makes nyc / nysub / nyhd explicitly **not** siblings, so the new cross-fade
  never draws two NYC maps under one `th`. The only `kc` exposure is the globe wipe in 4.1.

## 7. Round-1 items: status

| round-1 item | status | evidence |
|---|---|---|
| S2 Lights `cityDist` full pass and allocation per frame | **Fixed** | Shift cache, arrays in the cache, the town tested first. Median 1.0–1.2 → 0.8 ms; 4× 5.5–6.1 → 3.6–3.8 ms. Motion 0 px. |
| S2 Harbor Day first-choice stall of 55–156 ms | **Fixed** | `FERRY_L` constant, checked under `?dbg` (no error). `placeMs` 5–25 ms, first frame 8–35 ms at 1×. |
| S3 Bloom per-frame `push` + `Int32Array.from` | **Fixed** | Tiles per scale. Median 0.4–0.6 → 0.2 ms. |
| S3 Minimap `fcol` without guard | **Fixed** | One rule at all three sites; checked on screen. |
| S3 `kc` own-property | **Fixed** | `hasOwnProperty.call`. |
| S3 checker hard-codes the subway colours; cemetery / airport unchecked | **Fixed** | Read from data; new rules (4.4). |
| S3 Swatches (bag has no sea; subway) | **Fixed** | Verified in Settings. |
| S3 `isCtxId` dead code | **Fixed** | 0 occurrences. Uint8 saturation and the state on `G` are commented (`art.js:1132-1137`). |
| S3 subsnow / subhenge cost over main | **Superseded** | By the unified look. Now part of the S2 in 3.4. |

## 8. Summary of fixes

| sev | where | fix |
|---|---|---|
| S2 | `scene.js:119-140` (`dist`, `openMask`) | Shift-cache the padded chamfers on integer pans (as `cityDist` does), or `reach: 6` for the subway scenes as a stopgap. Re-measure with ≥ 1 px per frame and correct the round-1 response's table. |
| S3 | `art.js:886-907` | `subSun`: a coarser search, then refine (first choice 38–79 ms, 210 ms at 4×). |
| S3 | `app.js:1215`, `1266-1269`, `462` | `kc` reaches the world globe for 1–6 frames during the wipe: resolve `th` for the previewed game, or apply `kc` only on NYC maps. |
| S3 | `art.js:188-211`, `252-263`, `845-857`, `866` | Remove the dead brownstone (`hist`) branch and its palette cases. |
| S3 | `themes.js:7-8` | Stale example in the `notes[game]` comment. |
| S3 | `tools/check_themes.py:177`, `dump_themes.js` | Do not exempt the new nysub / nyhd classics as "original", or list their accepted weak pairs. Keep `KIND_AS` in one place, or assert the two agree. |
| S3 | `art.js:1274-1299`, `1311-1332` | Spread the first frame's scatter / drift tile creation (Panagbenga, Fog Season: 30–54 ms once). |
| S3 | `art.js:1258`, `1148-1175` | `farmTown` onto the scene state; fix the "nothing is allocated" comment. |
| S3 (not this branch) | world home globe | About 550 px change per 1.5 s under reduced motion, on main as well. |
