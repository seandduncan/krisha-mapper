# Baguio themes and the unified NYC themes: response to round 2

Branch `bthemes`. Reviews: `bag_round2_culture.md`, `bag_round2_visual.md`, `bag_round2_ux_perf_code.md`. Main
(home reset, framing, the iPhone-layout keyboard, sibling transitions, the thin-land spine) was merged first; the only
conflict was `web/sw.js`, regenerated with `pipeline/make_sw.py`.

Every must-fix and should-fix is listed below with what was done. Screenshots: `/home/claude/bthw/shots_r3/`
(outside the repository): every Baguio theme on phone and desktop, home / play / zoom; pine close-ups
`pine_close_*_{1x,2x}.png`; NYC side-by-side sheets `nycside_{classic,day,henge,snow}_{phone_home,phone_play,desk_play}.png`
(neighbourhoods | subway | historic districts).

## Must-fix

### 1. The Benguet pine read as a coconut palm (Panagbenga, Fog Season)

* **New sprite** (`art.js` `BENGUET`). The crown is a full oval over the top 55 to 65 % of the tree, built from
  clumps of needles in tiers: a light top, a dark underside, one highlight pixel per clump. It is widest at or below
  its middle and tapers into the trunk, which shows between the tiers. Nothing hangs below the crown. Three mature
  trees (round, lopsided with a flat top, tall and narrow) and the young conical one. A third needle shade (`h`)
  was added to both palettes and declared in `cols()`.
* **A stand, not rows.** Scatter specs take a new optional `jit` (px of jitter either way, from the cell hash, so
  it is map-fixed). Both pine scatters use `jit: 2`. Before this, a 7 px cell holding a 7 x 12 sprite got no jitter
  at all, which is why the trees stood in rows. Fog Season now has about 30 % young trees, as the visual reviewer
  asked.
* **Checked at 1x** on the phone home and the desktop play views (`pine_close_bag_fog_desk_play_100_1x.png`,
  `pine_close_bag_bloom_phone_home_100_1x.png`, and the 2x versions). Honest answer to "would a Filipino viewer see
  a pine?": yes. The mature trees read as layered conifers with bare trunks and rounded crowns. Nothing about them is
  palm-like any more: no top-heavy crown and no drooping tips. The young trees read as young pines. The stand reads
  as an irregular forest. One limit: at 7 px wide no sprite can show the Benguet pine's particular open,
  irregular crown. These read as "pine", not specifically as *Pinus kesiya*.

### 2. nyhd First Snow: district fill faint, and equal to cemeteries for protan/deutan players

* **Fill:** a warm rose-brick `(216, 122, 118)`, L* 62, "warm windows against the snow". Against every other land
  colour on the map (the white city, parks, cemeteries, airports, the land outside), ΔE is **30.4 normal, 23.0
  protan, 28.3 deutan** (target 20 / 15). It is ΔE 27 from Manhattanhenge's district fill, so the two themes no
  longer share a lilac.
* **Outline:** the salmon outline was too close to the new fill (17.7 < 25), so nyhd First Snow has its own dark
  outline `(30, 30, 15)`, in `per.nyhd`. The search found no warm mid-tone that kept the salmon outline.
* **Manhattanhenge on nyhd:** the fill moved by 0.6 to `(212, 194, 230)`. The new rule showed it at exactly 20.0
  against airports; it is now 21.1.
* **New checker rule `playable~other land[normal|protan|deutan]`** (`tools/check_themes.py`). It compares the fill
  of a place to name with every other land colour on its map, including every kind colour on the NYC maps.
  * Where the places are small islands in other land (the historic districts) the threshold is 20 normal and 15
    protan / deutan.
  * Everywhere else it is 10 and 7: the places tile the map, and the other land is holes and edges.
* **What the rule caught.** It found one more real defect: on the neighbourhoods map, Manhattanhenge's cemeteries
  were ΔE 2.5 / 4.3 from the neighbourhoods for protan / deutan players. The shared cemetery colour moved from
  `(206, 186, 140)` to `(186, 166, 118)`; the values are now 8.2 / 9.6. That colour is the same on all three maps,
  and every subway rule still passes.
* The rule is in `docs/theme_checks.md`, which was regenerated. `KIND_AS` is now read from `app.js` (below).

## Should-fix

| Item | Done |
|---|---|
| **Hillside Lights: towns read as stars** | Settlements are found once per layout on the home mask (`hillTowns`). Each town is a compact cluster of lit houses on the map's home-pixel grid, densest at its heart, over a faint warm glow on the ground (two dithered steps, α .08 / .15, radius + 3 home px). Zoomed in, a house shows as a pair of windows. Every pixel is a function of its map position, so a town spreads out on zoom and never pops. Away from the city: warm colours only, no twinkle. The slopes facing the city keep their carpet, where about one light in six twinkles and the cool street light appears rarely. A lone house now and then is a steady warm pair. On the play view, La Trinidad reads as a band of lit towns (shots `bag_lights_phone_{home,play}.png`). |
| **Hillside Lights: the city reads as clay** | Option 1, as asked: the land is a warmer, brighter, more luminous amber, `(212, 122, 52)` (L* 60, chroma 59; it was `(176, 130, 100)`, L* 58, chroma 27). The named tangerine `(255, 167, 26)` sat on top of any amber, so it became a gold `(255, 195, 0)` and the yellow moved slightly. land~named is 25.5 normal (≥ 20) with ≥ 12 under every deficiency, and named~named is 15.0. The window speckle (option 2) was not added: it would need a veil over playable land for an effect the colour already gives. Zoomed right into the city the screen is still one flat (now orange) colour. That is inherent in "no barangay borders". |
| **First Snow floes in the park colour** | Floes are glacial cyan with a lit top edge and a dark underside on the water (`(160,226,228)` / `(196,246,246)` / `(70,104,136)`). As drawn on the navy water, they are ΔE 14 to 18 from the white city, parks, cemeteries and airports (target ≥ 12). The shadow row needs water too, so a plate still slides in whole. |
| **Panagbenga beds: "≡" look; over a label and under the header** | A bed is now one field of one flower: flowers dotted among their leaves in rows, dark soil between, a green field edge with rounded corners. No solid stripes, no gap column, no second colour. Farms keep 6 px from every label box (named places too), from the header band and from the float at the home view (`farmPlace` / `farmAvoid`). Their scatter lists are made again whenever the layout changes. |
| **nyhd Manhattanhenge sun 4 px from the shore on phone** | `subSun` now keeps the halo 5 px from anything the sun must not cover, so the disc is 9 px or more from it. Label boxes are now part of the same chamfer field. Measured on the shots: the disc edge is 15 buffer px from playable land (nyhd phone play), 12 px (nysub phone play) and 19 px (nyhd phone home). |
| **NYC scene cost on real pans** | `scene.js` `dist()` / `openMask()` keep their fields across a pan at the same scale. The padded fields are shifted with `copyWithin`, and only bands are worked out again: the strips that came in, `ceil(mx / 3) + 1` px next to them, and the same width along the opposite edges. Each band is worked out on a rectangle that much larger, so a value equals what the whole window would give from the same raster. `Dp` is stored clamped at `mx`, which changes nothing that is read. `openMask`'s E (4-neighbour chamfer, clamped at 21) is updated the same way over those bands plus 8 px. Two more hot spots: the Manhattanhenge glow is now a row loop (its alpha depends on y alone) instead of a callback per pixel, and `shoreLights` rejects a pixel on its distance first. Numbers below. |
| **Manhattanhenge first-choice stall** | The search no longer tests label boxes per step (they are in the chamfer field). It reads the mask only in the wedge of bearings 280 to 318° from Midtown, grown by the largest disc: 4 mask tiles instead of 6 on the neighbourhoods map. Each placement is cached per layout (`SUNS_AT`), so choosing the theme again or returning to a layout costs nothing. The search itself is now 0.1 ms. What is left of the first choice is rasterising the mask tiles, which the skyline needs as well. |
| **NYC colours leak into the globe during the fly** | `preview(k, v, quiet)` now sets `th = thOf(k)` as well as the art key, and leaves the page's CSS alone. The reviewer's probe (`switch_all.py`: every NYC map × every theme, flying to ny, world, phi and usa) now finds **0** scene calls with an NYC `kc` palette on a non-NYC map, against 1 to 6 frames in 12 of 12 runs before. |

## Nice to have

* **Docs.**
  * Panagbenga now runs "into early March (2026: 1 February to 8 March)" in `docs/themes.md` and in the `art.js`
    comment.
  * The Lakad Pilipinas quotation now has an ellipsis in the doc, with the original wording given beside it. The
    code comment quotes it exactly.
  * The stale `themes.js` header ("the subway map has no towers or windows") and the NYC skyline header comment are
    fixed.
  * The float's comment and the doc say it is a home-view emblem that does not say where the parade runs. No copy
    places the parade in La Trinidad.
* **Brownstones: deleted.** A brownstone row in front of the skyline would sit on the same strip and cover the
  skyline's base: the Statue, the bridge's deck and the tower bases. It would also need four new palettes and its own
  checks on three maps. Weighed against "one look", the gain was small. The brownstone stays as the district fill in
  Classic and Harbor Day. The dead code is removed: the `hist` branch of `buildSkyline`, the `hist` parameters, the
  `skylinePal` cases 8 and 9 and `body2`, and `stoop` / `post` in `skyCols`.
* **`KIND_AS`** is defined once, in `app.js`. `tools/dump_themes.js` reads that line and fails loudly if it is
  missing.
* **`farmTown`** now lives on the scene's state (`U.st().farmTown`, with `farmKeep`).
* **No steady half-transparent sprites.** Scatter items, props, movers, fliers and globe items now show from their
  zoom threshold on, whole or not at all at rest. When a zoom crosses the threshold the item fades in or out over
  160 ms of time (`zfade`, which keeps state only for items mid-fade). Before, items whose threshold lay within 8 %
  below the current scale stayed partly transparent for as long as the view stayed. Speckle (single-pixel sparkles,
  lights, floes) keeps its ramp. `docs/background_framework.md` is updated.

## Checks

* **`tools/check_themes.py`: 0 themes failing**, with the new rule.
* **Motion suite** (`vt/run.py --games bag,nysub,nyc,nyhd,world --suites motion,errors --themes --motion pan,fastpan,release,zoomtrip,history --viewports phone,desktop`, final code, `/home/claude/bthw/r3/vtfinal.log`): **195 pass, 7 fail**.
  * Pan, fastpan, release, zoomtrip, guard and errors pass on every map, theme and viewport.
  * The 7 failures are `history` on the phone: nysub (every theme, 18 to 24 px) and nyhd (classic, henge, snow,
    20 px). They fail the blob limit (one blob over 8 px), not the 60 px count.
  * **Every differing pixel is where the map raster itself differs** ("0 of them where the map itself is equal").
    The crop shows a one-pixel step in the coast of the outside land, which is the engine's rasterisation of a view
    reached two ways.
  * The result depends on the order of the cases. Run alone with themes, these cases pass, with counts identical to
    the pre-change merge commit `3303f25` (nysub 8 px, nyhd 11 / 14 px). Run as `bag,nysub` with `pan,history`, the
    branch and `3303f25` both give exactly 16 px on all four nysub themes.
  * These failures are not caused by this round's changes. The engine owner may want to look at them.
* **Incremental distance fields**, compared after every step with the whole window (`KM_SCENE.distCheck`, 90-frame
  pans with mixed steps of 1 to 11 px on nyc, nysub and nyhd): 0 differences in the open-water mask on the screen.
  * A few `Dp` differences were found in the pad ring, and on one map at the screen's outermost px. The cause is that
    the engine's padded raster is not rigid under a pan in its pad ring: healing at the window edge sees less (the
    ids there differ between windows, up to 19 px in).
  * The kept value comes from the earlier window's interior, so it is the more faithful one.
  * The motion suite's pan and fastpan checks are 0 px on every NYC map and theme.
* **Tests**, repointed to this clone:
  * e2e: 23 / 23.
  * themetest: 27 / 27.
  * bagtest: 60 / 60.
  * confirm: behaves as expected, no errors.
  * `pipeline/home_test.py`: ALL PASS.
  * `pipeline/sibling_test.py`: ALL PASS.
  * `pipeline/frame_test.py bag,nyhd both`: ALL PASS, 18 steps each with 0 failures.
* **Service worker:** regenerated, and `make_sw.py --check` reports it current.

### Performance: scene (deco) cost on a real pan

Measurement: phone 390 x 844 at dpr 3, z = 2, 3 x 120 frames, 3 buffer px + 1 px per frame (the reviewer's
`spikes2.py`). Median per run, ms. The machine had a load average of 4 to 9 on 2 vCPUs throughout (other agents),
so p95 values are inflated and the medians are the useful numbers. "Before" was measured on the pre-change merge
commit (`3303f25`), in the same session and under the same load.

| scene | before (1x) | now (1x) | now (4x) | reviewer, round 2 (1x / 4x) |
|---|---|---|---|---|
| nysub classic | 1.5-1.7 | 0.7-1.1 | 2.9-4.3 | 1.5-1.6 / 7.1-7.6 |
| nysub Harbor Day | — | 0.3-0.4 | — | 0.8-0.9 / 3.7-3.9 |
| nysub Manhattanhenge | — | 1.2-1.3 | — | 1.8-2.1 / 7.7-8.1 |
| nysub First Snow | 1.7-1.9 | 1.1-1.2 | 3.9-5.2 | 1.8-2.9 / 7.3-7.4 |
| nyc classic | 1.6-1.7 | 0.9-1.0 | 3.1-4.3 | 1.5-1.6 / 6.9-7.0 |
| nyc Harbor Day | — | 0.3-0.4 | — | 0.9 / — |
| nyc Manhattanhenge | 1.4-1.5 | 1.1-1.3 | 4.3-5.2 | 1.3-1.5 / 5.6-6.8 |
| nyc First Snow | — | 1.0-1.2 | — | 1.7-1.8 / 7.6-9.1 |
| nyhd classic | — | 0.9 | — | 1.2-1.3 / 5.4-5.6 |
| nyhd Harbor Day | — | 0.3 | — | 0.5 / — |
| nyhd Manhattanhenge | — | 0.9-1.0 | — | 1.3-1.5 / 5.3-5.5 |
| nyhd First Snow | 1.4 | 1.0-1.1 | 4.6-5.0 | 1.3-1.4 / 6.2-6.6 |
| bag classic / Panagbenga | — | 0.1 / 0.2 | — | 0.1 / 0.2 |
| bag Fog Season | — | 0.9 | 3.9-4.2 | 0.9-1.2 / 4.2-4.8 |
| bag Hillside Lights | — | 0.9-1.0 | 4.1-4.2 | 0.8 / 3.6-3.8 |

* Every median is now under the 1.5 ms budget at 1x, under load.
* Hillside Lights costs about 0.1 ms more than before (the towns' ground glow).
* At 4x the NYC scenes are 40 to 55 % cheaper. They are still over 1.5 ms there, as the engine itself is at 4x.

**Correction to the round-1 response table (section 7 of `bag_round1_response.md`).** Those numbers (0.2 to 0.7 ms
on NYC) came from a pan of 0.0004 map units per frame. On the subway map that is 0.28 to 0.49 buffer px, so most
frames took the cached path and the table understated the cost. The reviewer's figures, and the "before" column
above, are the real cost of the code as it was then. The figures in this response are taken at 3 buffer px per frame.

**First choice of Manhattanhenge** (no `?dbg`, phone, 1x), placement: 21 to 50 ms on this loaded machine (the reviewer
measured 27 to 50). The sun search itself is now 0.1 ms, against 8.6 ms of chamfer plus the box tests before. What is
left is the mask tiles (4 on each map), which the skyline shares. A second choice, or a layout seen before, costs
nothing for the sun.

## Open points

* The engine's coast rasterisation depends a little on how the view was reached (the history blobs above). This is
  outside the scope of the themes.
* Floes, glints and lights are speckle and keep their zoom ramp: a floe can be partly transparent while it is within
  8 % of its own zoom threshold.
* The world home globe changes under reduced motion (the reviewer's S3, also on main). Not touched.
