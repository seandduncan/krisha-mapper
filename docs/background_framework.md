# Background decorations: root causes and a framework that removes them

Status: design, with a working reference implementation and measurements. Written 2026-12-04 against commit `bd04df9` (branch `bgfix`).
Companion document: [`visual_testing.md`](visual_testing.md) (the automated test framework that enforces everything here).

## 1. Summary

The owner reported that the background "gets really weird" when a map is dragged or zoomed: the flag sun and its stars on top of islands, brownstones standing in odd places, trees and mist that change as the map moves, boats under land or racing across the screen.

All of these have one cause. **Every decoration is computed in screen space, from the pixels that happen to be visible in the current frame.** Each scene asks the visible raster "where is open water on this screen?" and draws there. Any pan, zoom or resize changes the answer, so decorations hop, pop, get cut by coasts, or stay glued to the screen while the map slides underneath. The fixes made so far (pinning a spot to the map until it becomes invalid, lanes cached per zoom) patched single symptoms and added a second problem: what is on screen now depends on how the user got there.

The framework in section 4 replaces "search the screen every frame" with "declare what the thing is and where on the *map* it lives". Placement reads the map itself (mask tiles drawn from the map data), never the screen. Three properties then hold by construction:

1. **A pan is a rigid shift.** Every map-anchored pixel moves by exactly the pan. Measured on the reference implementation: 0 unexplained pixels per frame, against 40 to 7,700 today.
2. **A view always looks the same**, however it was reached (pan, zoom, fresh start).
3. **Nothing is half-drawn or pops.** A sprite is validated whole against the map before it may exist; visibility changes with zoom without a pop, and without a sprite left half-transparent at rest: crossing an item's zoom threshold fades it in or out over 160 ms of time (`zfade`), so at rest an item is whole or gone.

The reference implementation (three games ported: Philippine islands, Baguio, NYC historic districts) passes all 36 motion checks; the current code passes 8 of 30. Frame cost is unchanged within noise.

Two local bugs found on the way are serious on their own and can be fixed before the framework lands (section 3.3): a memory leak of about 17 MB per 100 dragged frames in the Philippine provinces and Metro Manila games, and a full raster redraw on finger-up that changes up to 1,500 pixels.

Where everything is:

| What | Where |
|---|---|
| Reference implementation of the framework | `docs/reference/scene.js`, `docs/reference/scenes.js` (runnable copy: `/home/claude/km-bgfix-test/proto/web/`) |
| Engine changes as a patch against `web/js/app.js` | `docs/reference/engine.patch` |
| Test harness and detectors | `/home/claude/km-bgfix-test/vt/` (`inject.js`, `kmh.py`, `detect.py`, `run.py`, `imgdiff.py`, `color.py`) |
| Reproduction scripts and raw results | `/home/claude/km-bgfix-test/scen_*.py`, `/home/claude/km-bgfix-test/out/` |
| Evidence images used below | `docs/img/` |

## 2. How the bugs were reproduced

A Playwright harness (`vt/kmh.py`) drives the unmodified app in headless Chromium, offline, through real input: mouse drags, touch drags, two-finger pinches, wheel zoom, double-click zoom, the fit button, window resizes and the answer panel. An init script (`vt/inject.js`) adds, without touching app code:

- a **virtual clock** (`performance.now`, `Date.now` and the `requestAnimationFrame` timestamp), so time can be frozen and stepped. With time frozen, any change between two frames is caused by the view alone;
- a **seeded `Math.random`**;
- a **frame capture**: for every painted frame, the pixel buffer before the scene ran (`base`), after it (`after`), the id raster and the view.

Five detectors (`vt/detect.py`) turn "looks odd" into numbers:

| | Detector | What it asserts |
|---|---|---|
| D1 | `rigid_or_fixed` | During a pan with frozen time, every decoration pixel either moved by exactly the pan (map-anchored) or stayed at the same screen pixel (screen-anchored). Anything else is unexplained. Unexplained pixels are split into *texture* (the colour exists within 2 px: a dither or sparkle crawling) and *object* (something appeared, vanished or jumped). |
| D2 | `same_view` | Two frames of the same view and time reached by different paths are identical. |
| D3 | `track` | A hero sprite followed by its signature colours: jumps in map space, pops away from a screen edge, land inside its hull. |
| D4 | `raster_diff` | The id raster after a drag equals a full redraw of the same view. |
| D5 | `scatter_identity` | Many small items (trees): the same items are at the same map places before and after a pan or zoom step. |

All figures below are from a 1280x800 desktop window (320x175 pixel buffer) and a 390x844 phone (195x382), headless Chromium on a 2-vCPU VM.

## 3. Findings

### 3.1 Measurements on the current code

**D1, pan with frozen time.** Unexplained decoration pixels per frame (should be 0):

| Game | Slow drag, texture / object | Fast drag, texture / object | Largest object blob |
|---|---|---|---|
| phi (islands) | 638 / 80 | 1,948 / 179 | 437 px |
| php (provinces) | 807 / 73 | 7,673 / 63 | 48 px |
| mnl | 725 / 95 | 3,885 / 295 | 142 px |
| bag | 4 / 38 | 9 / 140 | 90 px |
| nyhd | 907 / 43 | 2,429 / 98 | 147 px |
| nyc | 19 / 171 | 67 / 360 | 201 px |
| ny | 23 / 281 | 23 / 216 | 6 px |
| nysub | 511 / 48 | 1,700 / 68 | 5 px |

(Desktop, zoomed 2.5x. Source: `out/pan/summary_*.json`.)

**D3, hero sprites.**

| Case | Result |
|---|---|
| phi, four long drags | The sun jumps 8 times (up to 205 px) and touches a coast in 121 of 136 frames. |
| phi, wheel zoom, 28 steps | The sun jumps 11 times; the bangka jumps up to 190 px. |
| phi, pinch, 35 frames | The bangka jumps in 33 of 35 frames (up to 124 px). |
| php, four long drags | The sun jumps 5 times (up to 232 px) and touches a coast in 127 of 136 frames. At the desktop home view its rays and two stars already overlap Mindoro (`docs/img/bg_before_php_home.png`). |
| mnl, four long drags | The sun jumps 4 times (up to 262 px); anchored ships jump 12 times. |
| nyhd, four long drags | Brownstones appear on whatever water is at the bottom edge, 0 to 3 groups, with land inside their outline in 16 of 71 frames. |
| bag, wheel zoom | 3 to 11 of about 100 trees survive each 8 % zoom step; the rest are replaced by others. |
| bag, slow drag | Trees vanish whole one pixel before the screen edge instead of sliding off: 166 pop events in 36 frames (`docs/img/bg_before_bag_pan_heat.png`). |
| usa, rotate and zoom | The schooner is missing in 155 of the 275 frames in which its anchor is on screen. |

**D2 and D4, path dependence.**

| Case | Result |
|---|---|
| Finger lifted after a drag (all flat games) | Pixels change although the view does not: nyhd 1,515, ny 433, mnl 212, php 164, nyc 104, phi 28, bag 25. |
| php, same view by pan and opened fresh | 20,982 pixels differ (the whole sky is graded around a different sun position). |
| mnl, panned away and back | 27,719 pixels differ. |
| Any resize, even 800 to 760 px high | Every placement is recomputed; Baguio's forest is reshuffled. |

**Memory.** php and mnl grow by 13.8 MB per 80-frame drag and never give it back: 66 MB to 150 MB after six short drags (`scen_misc.py memory`). phi and bag stay flat.

**Before and after, same four drags.** Current code: `docs/img/bg_before_phi_longpan.png` (the user's screenshot 1, reproduced). Reference implementation: `docs/img/bg_after_phi_longpan.png`.

### 3.2 Architectural root causes

**A1. Placement is searched on the visible raster.** `dist()` (art.js:136) builds the coast-distance field from the ids on screen, and treats everything beyond the screen edge as open water. Every "where can this go" question is asked of that field:

- the flag suns scan the screen for "the first spot far enough from land" (phi art.js:708-714, php :770-778, mnl :801-811);
- sailing lanes scan screen rows (`lane()`, art.js:93-112);
- Manila's bunting scans screen rows whenever the raster changes, so on every pan frame (art.js:834-842);
- the skyline keeps a building group when 92 % of its screen pixels are water (`skyVis()`, art.js:519-525);
- boats test `fits()` at the current view (`routeFits()`, art.js:80-85, keyed by the whole view).

The answer changes with every pan and zoom, so the decoration moves, appears or disappears. The distance field itself is wrong within reach of every screen edge, and changes as land scrolls in.

**A2. Pinning hides A1 and adds path dependence.** `keepSpot()`/`pinSpot()` (art.js:115-120) keep a found spot in map units "while it is still valid":

- the pin is dropped whenever the scale changes (`c.k !== k`), so during a pinch the search runs every frame: the bangka teleports in 33 of 35 frames;
- validity is checked on the centre pixel only, at 60 % of the clearance used for placement (`need * .6`), so a pinned sun rides into straits and over coasts;
- the phi sun asks for `sr * 2.2 * 2.6` chamfer units, which is 1.9 `sr` pixels, but its rays are 2.2 `sr` long and its stars sit at 3.4 `sr` (art.js:709, :717, :747). It can touch land the moment it is placed, and the stars are never tested;
- when the pin finally fails, the search runs again and the sun hops (8 times in the long-drag test);
- the same view shows different pictures depending on history.

**A3. Randomness and textures are indexed by screen pixel.** Coral, surf and glints use `hash(i, …)` with `i` the screen index (art.js:683, :690-691); shore lights likewise (:534); ripples sit at fixed screen positions (:411, :423-427); the harbour swell and the engraving hatch are functions of screen `x, y` (:550, :599); every dither uses `bay(x, y)` of the screen pixel (:669, :733, and the engine's own water texture, app.js:388). These patterns are then masked by coast distance, which moves with the map. The result is neither fixed nor moving: it crawls. This is the "texture" column of the D1 table.

**A4. Per-pixel clipping instead of whole-sprite rules.** `px()` (art.js:23) silently drops any pixel that is not water. A sprite that overlaps land is therefore drawn cut along the coast: the sun "under" an island, half a star, a palm sliced by Palawan. Where a whole-sprite test exists (`fits()`, `fitsCtx()`), it is evaluated per frame on the screen, so the sprite pops instead. `fitsCtx()` also returns false for any box that touches the screen edge (art.js:866), which is why Baguio's trees vanish whole at the edges.

**A5. Screen-anchored props are masked by the map.** The skylines (art.js:456-517, :561-577, :607-616), the palm (:720) and the moon are fixed to a screen edge but drawn only on water or space. At the home view this looks like a postcard; at any other view the map slides under them and they are cut, thinned out or left standing in a river (the user's screenshots 2 and 3; `docs/img/bg_before_nyhd_longpan.png`).

**A6. Sizes are in screen pixels, positions are found per zoom.** A sprite covers a different piece of the map at every zoom, and every search is redone per scale. Baguio hashes its tree grid in pixels of the *current* scale (art.js:876, :885-890), so every zoom step reshuffles the forest. Nothing states at which zooms a thing exists; it exists wherever this frame's search happened to succeed.

**A7. State is keyed by the buffer size.** `state()` (art.js:129-133) throws everything away when `W` or `H` changes, and every placement depends on the fit scale. Any resize, rotation or panel change re-rolls the scene.

### 3.3 Local bugs

| | Bug | Evidence | Fix |
|---|---|---|---|
| L1 | **Memory leak.** `radialSky()` caches one W x H x 6-byte sky per sun position and never evicts (art.js:728-737, called at :779 and :813 with key `'pf' + sx + ',' + sy`). A pinned sun moves one pixel per dragged frame. | php, mnl: +17 MB per 100 dragged frames. | Section 5: the sky becomes a field of the map pixel, with no per-position cache. As an immediate hotfix, keep only the last entry. |
| L2 | **Strip-shift raster differs from a full redraw.** `shiftIds()` (app.js:500-537) redraws entering strips with a 3-pixel margin and heals seams with a different rule from `healRows()` (first neighbour found, in place), while healing reaches 6 pixels. The full redraw at finger-up (app.js:1794) then changes border pixels. | 25 to 1,515 pixels change on release; in nyhd 772 of them are border pixels. | Section 4.2: strips are healed exactly like a full draw; the settle redraw goes away. |
| L3 | **Stale lists drawn unclipped in Baguio.** The invalidation signature samples 24 raster pixels (art.js:877); `blitCtx()` and the mist loop write without any test (:872, :905-911). | Trees and mist can land on barangays for a frame when the raster changes under an unchanged signature. | Gone with the framework (validated lists, guarded writes). |
| L4 | **Mist dither is screen-aligned** (`bay(x0 + xx, y0 + yy)`, art.js:908) while the puff rides the map. | Smear in `bg_before_bag_pan_heat.png`. | Dither relative to the sprite. |
| L5 | **php glitter, birds and nearSun tests** use the per-frame sun position; the glitter path hashes screen rows (art.js:786-790). | Texture crawl in php. | Anchored to the sun's map position. |
| L6 | **Canvas rasterisation is not exactly translation-invariant.** Drawing the same map at another whole-pixel offset changes 0 to 3 border pixels per 60,000 (`probe_jitter.py`). | Measured on nyhd, bag, mnl at four zooms. | Not fixable from JavaScript. Section 4.2 makes it harmless (a pixel is rasterised once and then only shifted) and the tests allow for it. |

One observation outside this brief: on a wide window the Philippine games open at 4.6x zoom (`inData()` zooms in until the window is no wider than the surrounding-land data), so the home view shows a band of the country, not all of it. Worth a look by whoever owns the views.

## 4. The framework

### 4.1 The contract

1. **Two anchors only.** Everything drawn is *map-anchored* (its position is a map coordinate) or *screen-anchored* (its position is a screen coordinate inside the safe box). Nothing is found on the screen and then treated as part of the map.
2. **Placement never reads the visible raster.** It reads mask tiles drawn from the map data (section 4.3), in map coordinates. Placement is a pure function of (game, scene, layout); pan, zoom and history are not inputs.
3. **Whole or not at all.** A sprite is validated whole (its box plus a margin lies on its declared surface) before it may exist. The validation holds for every closer zoom, because sprites are anchored at their centre: zooming in shrinks the piece of map a sprite covers around the same point.
4. **Every item says from which scale it exists** (`kmin`). Its alpha is a function of the scale: 0 below 0.9 `kmin`, 1 from `kmin`. No pops, no hysteresis, no state.
5. **Textures are functions of the map pixel.** A field may depend on the map pixel `(X, Y) = (x + mox, y + moy)`, the coast distance at that pixel, and time. Never on screen `x, y`.
6. **Screen-space effects are independent of the map**, apart from a declared per-pixel surface mask for particles of at most 3 pixels and for full-screen tints.
7. **One guard, in one place.** All scene drawing goes through the framework's `px`/`blit`, which test the item's surface. With rule 3 the guard never fires; a counter proves it (`KM_SCENE.stats.guard`, 0 in every test).

### 4.2 Engine changes (`web/js/app.js`)

The complete change is `docs/reference/engine.patch` (about 130 changed lines). With the patched engine, the three ported scenes and the eight old ones, all eleven games run without errors at phone and desktop size (77 error and layout checks). In prose:

**E1. Canonical raster and view snapping.** At scale `k` (pixels per map unit) the map has one raster: canonical pixel `(X, Y)` covers the map square `[X, X+1) x [Y, Y+1) / k`. The screen is always a whole-pixel window onto it:

```
mox = round(v.cx * k - W / 2)      moy = round(v.cy * k - H / 2)
screen (x, y)  =  canonical (x + mox, y + moy)
```

`update()` snaps `v.cx`, `v.cy` to that lattice every frame (`v.cx = (mox + W / 2) / k`). The shift is under half a game pixel. Consequences: a pan at constant scale is always an exact integer shift (drags and pan tweens alike), and labels, markers, the subway layer and scenes all see the same view.

**E2. One raster function.** `rasterWin(L, k, X0, Y0, w, h)` returns the ids of any canonical window: the screen, a strip, a mask tile. It is the old `flatIds` body with a window origin. Path geometry is built relative to `L.o = [L.b[0], L.b[1]]` so device coordinates stay small. Exposed as `KM_ENGINE.rasterWin`.

**E3. Padded buffer.** The engine keeps `s.idp`, the ids of the screen window grown by `s.PAD` pixels on every side (`PW x PH`). `s.ids` stays the W x H centre, so `paint()`, `pick()`, markers and layers are untouched. The pad is what makes the coast-distance field independent of the window. The outermost `HEAL_MAX` pixels of the buffer can still hold an unhealed seam (healing looks at neighbours the buffer does not have), so `PAD = min(32, scene.reach + HEAL_MAX + 2)`, and `HEAL_MAX + 2` for a scene without fields. The reference uses a fixed 24 with a reach of 22 and measured no effect; use the formula.

**E4. Exact strips, no settle redraw.** On a same-scale move the buffer is shifted and each entering strip is redrawn through `rasterWin` with `2 * (HEAL_MAX + 1)` extra pixels into the old area. The new pixels and the `HEAL_MAX + 1` old pixels next to them (whose healing saw the old buffer edge) are replaced. The result equals a full draw up to L6 (measured: 0 to 7 ids of 82,000 differ, against 5 to 781 today). Strips are used whenever the scale is unchanged, and the full redraw at finger-up is removed, so **nothing changes when the finger lifts**.

**E5. Raster version.** Every change of `s.idp` sets `s.rv` from a counter that is global to the page. Caches are keyed by `rv`. (A per-surface counter is a trap: after a resize a new buffer starts at 1 again and matches a stale cache of another size. The reference implementation hit exactly this, and D2 caught it.)

**E6. Map-anchored water texture.** `paint()` uses `bay(x + mox, y + moy)` and `((x + mox) * 7 + (y + moy) * 13 + ft) % 113` for flat maps.

**E7. Scene context.** `deco(ctx)` additionally receives `L`, `key`, `k`, `mox`, `moy`, `idp`, `PW`, `PH`, `PAD`, `rv`, `home` (the home view for the current mode), `playing`, and `animate()` (ask for another frame, used while a fade runs). `top`, `right`, `bottom` stay: they are the safe insets in buffer pixels.

### 4.3 The scene API (`web/js/scene.js`)

A scene is a declaration: `KM_SCENE.define(key, def)`. The framework installs it as `KM_ART[key].deco`, so the engine and `themes.js` keep working unchanged.

```js
KM_SCENE.define('phi', {
  reach: 22,                          // farthest coast distance (px) any field uses; sets the pad
  fields(c, D, T, cache) { … },       // per-pixel textures
  place(P) { return [ …items ] },     // searched and authored items; runs once per layout
  scatter: [ …specs ],                // hashed map cells
  sky(c, T, px, blit) { … },          // screen-space particles and tints
  cols(th) { … }                      // unchanged: colours for tools/check_themes.py
});
```

**The seven kinds.** Everything a scene shows is one of these. There is no eighth. (An eighth, `veil`, was added later for light that has to cross playable land; it is the only kind allowed there, under the contract of section 10.)

| Kind | Anchor | Placement | Validated | Under pan | Under zoom |
|---|---|---|---|---|---|
| `field` | map pixel | none: `colour = f(X, Y, D, t)` | per pixel by surface | rigid | recomputed at the new scale |
| `prop` | map point | authored lon/lat, or searched once on the home mask | whole box on its surface | rigid | same map point; shown from 0.95 `kmin`, a time fade when a zoom crosses it |
| `mover` | map path | authored route, or a lane searched once | whole box along the whole path | rigid | same path; speed is in map units |
| `scatter` | map cells | hash of the cell, per absolute level | whole box, on the level's mask tile | rigid | items stay; finer levels come in one by one |
| `flier` | map path or screen path | declared | none: drawn over everything | rigid or fixed, as declared | as declared |
| `frame` | screen (safe box) | relative to an edge of the safe box | whole box at the home view | shown at the home view only; fades out in 160 ms when the view leaves | same |
| `sky` | screen | particles, tints | per-pixel mask allowed (at most 3 px, or a tint) | fixed | fixed |

**Mask tiles.** `maskAt(k)` is the canonical raster of the whole map at scale `k`, in tiles of 128 px drawn on demand through `rasterWin` with a 32 px margin and cached. Each tile holds:

- `ids`: healed ids, as on screen at that scale;
- `wd`: chamfer distance to the nearest pixel with any land coverage (alpha above 0 before healing). This is deliberately conservative: an islet thinner than a pixel still counts as land.

Queries: `M.id(X, Y)`, `M.wd(X, Y)`, `M.boxWater(X0, Y0, w, h, margin)`, `M.boxCtx(X0, Y0, w, h, oneRegion, feats)`. Coordinates are canonical pixels at the mask's scale.

Two families of masks are used:

- **the home mask**, `maskAt(kH)` with `kH` the scale of the home view of the current layout. Searched placements use it, because "visible at the home view, clear of the panels" is a property of the layout;
- **absolute levels**, `maskAt(2 ** l)`. Scatter uses them, so the same trees stand at the same map places on every screen and at every window size.

**Searches** (run inside `place`, on the home mask, in home-scale canonical pixels):

- `findOpen(M, region, prefer, need, keep)`: the pure-water point nearest to `prefer` with `need` px of clearance;
- `findLane(M, region, yPref, w, h, minLen, keep)`: the longest horizontal run near a row where a `w x h` box fits with 2 px to spare;
- `fitLevel(test)`: the coarsest absolute level at which `test(mask, k)` holds. Used for authored anchors: "the vinta exists from the scale at which it fits in the Sulu Sea". Returns that scale as the item's `kmin`;
- `keep`: boxes already taken. Each search adds its result, so the bangka's lane does not run through the sun.

`region` is normally `P.safe`: the home window minus the insets (header, zoom column, answer panel).

**Items** returned by `place`:

```js
{ id, kind: 'prop' | 'mover' | 'flier' | 'frame',
  sprite,                 // { w, h, p, lut } or T => sprite
  m: [mx, my],            // map units (prop); mover: pos(T) => [mx, my, flip]
  ax, ay,                 // the anchor inside the sprite (its centre)
  kmin,                   // scale from which it is valid
  surface: 'water' | 'ctx' | 'open' | 'any',
  ext,                    // how far extras reach beyond the sprite (wake, smoke); used for culling
  bob(T),                 // at most 1 px of vertical motion
  extra(X, Y, a, T, flip, px, blit),   // wake, glow, smoke, relative to the sprite
  x, y }                  // frame props: screen position
```

The framework turns `m` into a screen position with `toX(mx) = round(mx * k) - mox`. Because `round(mx * k)` does not depend on the pan, the sprite moves rigidly.

**Scatter spec:**

```js
{ id, cell,               // cell size in pixels at the level's own scale
  surface: 'ctx' | 'water',
  kinds: [{ sp | draw, w, h, cx, cy, m /* margin */, one /* single region */ }],
  pick: h => kindIndex | -1,   // from the cell's hash
  avoid: (mx, my, r) => bool } // optional keep-out in map units
```

Level `l` has scale `2 ** l` px per map unit. A cell holds at most one item, kept if its box plus margin lies on the surface in that level's tile, and if it does not overlap an item of the two coarser levels. Each item has its own scale of appearance, `k_i = 2 ** (l + u)` with `u` in [0, 1) from its hash, and it shows from that scale on, fading in or out over 160 ms of time when a zoom crosses `k_i` (no steady half-transparent sprite: in pixel art one reads as a rendering error). An optional `jit` (px) adds that much jitter either way to each item, for sprites larger than their cell (a dense stand of pines that would otherwise stand in rows). So as the map is zoomed in, new items come in one at a time between the existing ones, which never move. Screen density stays between 0.33 and 0.42 of `p / cell²` at every zoom. The five levels below the current scale are drawn (coarser ones contribute under 0.3 %).

`speckle(cell, salt, fn)` is the same cell hash for single pixels (coral, glints, starlight), without tiles: the callback tests the pixel it is given against the distance field.

**Fields.** `fields(c, D, T, cache)` loops over the screen and must use `(x + c.mox, y + c.moy)` wherever a position matters. `D` is the chamfer coast distance of the screen window taken from the padded buffer (`dist()`), exact for any window position up to `PAD - HEAL_MAX - 1` pixels and clamped there (the reference clamps at `PAD - 1`); a ramp must saturate by then. `openMask()` gives the "harbours and rivers, not gaps between neighbourhoods" mask the same way. On a pan at the same scale both are shifted and only bands at the edges are worked out again (see `dist()` in scene.js). Static layers may be cached in `cache`, keyed by `c.rv`.

**Alpha and fades.**

- Zoom: `zoomA(kmin) = clamp((k / kmin - 0.9) / 0.1, 0, 1)`. Placement clearances are multiplied by 1.12 so the item is still valid at 0.9 `kmin`.
- Time (160 ms, linear), only for things that are not a function of the view: frame props leaving or returning home, tiles that arrive late, a re-placement after a layout change. While a fade runs the scene calls `c.animate()`.
- Movers never pop: a lane is sailed end to end and back.

**Layout signature.** `place` runs again only when this changes: game, scene key, `W`, `H`, `kH`, home offset, `top`, `right`, `bottom`. Mask tiles survive (they depend on game and scale only).

**Debug list.** With `KM_SCENE.record = true` the framework fills `KM_SCENE.items` each frame with `{ id, kind, x, y, w, h, a }` for every item drawn. The tests use it instead of colour signatures (`visual_testing.md`, suite `sprites`).

### 4.4 A frame, step by step

```
update():   snap the view  ->  flatIds(): shift + strips, or full rasterWin  ->  s.rv
paint():    base map, water texture by (x + mox, y + moy)
scene:      1. layout signature changed?  place(P) on the home mask
            2. D = dist()             (only if def.reach, only if rv changed)
            3. fields
            4. scatter                (tiles of the visible window; at most 2 new tiles per frame)
            5. props, movers          (alpha = zoomA(kmin))
            6. fliers
            7. veil
            8. sky
            9. frame props            (alpha fades towards atHome ? 1 : 0); last, so nothing of the scene is drawn
                                      over them; their boxes at the home view go to KM_SCENE.frames
engine:     markers, particles, labels (labels keep off KM_SCENE.frames)
```

| Cache | Key | Dropped when |
|---|---|---|
| Padded id raster | scale, `mox`, `moy` | zoom: full draw; pan: strips |
| `D`, `openMask`, static field buffers | `rv` | the raster changes |
| Mask tiles, scatter lists | game, scale, tile | never (data is immutable); least recently used first when over the cap |
| Placement | layout signature | resize, panel size change, browse/play switch |
| Fade state | item id | layout signature changes |

### 4.5 Globes (world, usa, usc)

A globe turn is not a rigid shift, so rule 1 becomes "every map-anchored item is at the projection of its anchor". The same kinds apply:

- **Fields.** `globeIds` computes the padded window as well (cost only when the disc is larger than the screen; space pixels exit early). Water-lining and the graticule then no longer change near the screen edge.
- **Props and movers** are anchored at lon/lat. Validation samples the id texture `L.idm` on a grid of sprite pixels around the anchor at the sub-observer scale (`globeFit(lon, lat, w, h, R)`: offsets `dlat = -dy / R`, `dlon = dx / (R cos lat)`), with the box grown by 1.5 to allow for foreshortening. `Rmin` is the smallest radius, in steps of sqrt 2 from the home radius, at which it fits. Alpha is `zoomA(Rmin)` times `smoothstep(cz, 0.25, 0.45)`, so things fade towards the limb instead of blinking out at `cz > .15`.
- **Searched items** (themes: poster sun, fireworks) are searched once in lon/lat inside the cap that faces the viewer at the home view (`globeFindOpen`), and cached as lon/lat.
- **Frame props in space** (moon; the desk globe's ring and stand, which are anchored to the disc) are valid when their whole box is space. That depends on `R` and `oy` only, so the alpha is a function of the zoom.
- **Sky**: stars, shooting stars, the satellite (a flier, hidden by the disc when behind it by the disc equation, not by ids).

### 4.6 Screen-space effects

Stars, snow, rain, high birds, the sunset glow rising from the bottom, mist bands: kind `sky`. Their positions depend on screen pixel, time and a seed only. They may be masked per pixel by one declared surface (`space`, `water`, `open` = water and surrounding land, `any`). A particle is at most 3 pixels; anything larger is a flier (unmasked) or a prop. Particle counts are per buffer area, and seeds are fixed, so a resize changes the field once and deterministically.

### 4.7 Themes

A theme scene is a scene: `KM_SCENE.define('nycsnow', { … })`. `themes.js` keeps choosing an art key per game. Shared pieces become factories used by several scenes: `skyline(palette)` (returns frame items), `snowfall(n, alpha, mask)`, `glints(frac, colour)`, `birds(sprites, n, seed, yLo, yHi)`, `shoreLights(…)`. Mask tiles are shared between the themes of a game. Switching theme changes the scene key, so `place` runs once; props cross-fade with the 160 ms fade.

### 4.8 Performance

Budget on the target phones: **the scene may use 1.5 ms per frame and the whole frame's JavaScript 4 ms** at phone buffer sizes, which leaves half of a 120 Hz frame free. Measured on the 2-vCPU VM (no GPU; an iPhone is faster per core):

| | Current | Reference implementation |
|---|---|---|
| Scene cost per pan frame (mean), phi / nyhd / bag | 0.8-1.6 / 0.9-1.6 / 0.1-0.25 ms | 1.0-1.9 / 0.5 / 0.15-0.4 ms |
| Whole frame, median, pan (phone) | 2.4-3.9 ms | 2.2-4.5 ms |
| Whole frame, median, zoom (phone) | 2.8-4.5 ms | 3.8-4.0 ms |
| Full raster of the window (zoom frames) | 2.3-4.9 ms | 2.9-6.9 ms with a 24 px pad |
| Strip of 15 rows (pan frames) | (3-pixel strips) | 0.06-0.21 ms |
| One mask tile | n/a | 0.56-1.12 ms |
| Raster work at finger-up | one full redraw | none |

Costs to watch and what to do about them:

- **The pad on zoom frames** (+25 to 40 % raster pixels). Keep `PAD` as small as the scene allows (Baguio needs 8, not 24).
- **Mask tiles.** At most 2 new tiles per frame; the tiles of the home view are made when the game opens. Cap the cache globally at 64 tiles (about 7 MB: 192² x 3 bytes each).
- **Fields on pan frames.** They are recomputed for the whole window when `rv` changes. If a scene needs more than its budget, shift its cached buffer and recompute the entering strips plus `reach` pixels (optional step, not needed by the three ported scenes).
- **Memory.** No per-view caches at all. The leak L1 disappears.

## 5. Migration plan

For each existing decoration: its kind, and what changes. "Authored" means the lon/lat already in the code.

### 5.1 Games

| Game | Decoration | Kind | Notes |
|---|---|---|---|
| home, world | stars, Milky Way, shooting star | sky (space) | unchanged |
| | moon | frame (space) | whole box in space, alpha by distance from the limb |
| | satellite | flier | disc equation for "behind the globe" |
| | shelf and glint | field (globe) | glint follows the light direction: screen-anchored lighting, allowed |
| usa, usc | water-lining, graticule | field | padded globe raster |
| | compass rose | prop, authored | `globeFit`; fades at the limb |
| | schooner | mover, authored (its 6 px drift is the path) | exists from `Rmin`; no per-view test |
| | biplane | flier, map loop | unchanged |
| | stars | sky | unchanged |
| ny | foam and contour lines | field | |
| | ripples | field, `speckle` with a time hash | map-anchored |
| | canopy specks | scatter (ctx) | absolute levels instead of the pixel grid of the current scale |
| | maple leaves | props, authored (6) | each from its `fitLevel`; the 3 px loop stays inside the margin |
| | Niagara Falls | prop, authored, surface `open` | |
| | laker, sloop | movers, authored routes | `fitLevel` along the whole route |
| | geese | flier, screen path | unchanged |
| nyc | shore lights, reflections | field, `speckle` on the 1-2 px band with `openMask` | |
| | harbour swell | field of the map pixel | |
| | ferry | mover, authored route | |
| | skyline | frame, one item per building group | each group valid if all of it is over water at the home view; replaces the 92 % rule |
| nysub | (falls back to random screen dots) | field, `speckle` | give it a scene of its own; the subway layer already draws in map coordinates and benefits from view snapping |
| nyhd | engraving hatch, water-lining | field | **ported** |
| | steamer | mover, lane | **ported** |
| | brownstones | frame, one item per house | **ported** |
| phi | sea ramp, coral, surf, glints | field | **ported** |
| | sun and stars | prop, searched; one composite sprite | **ported** (falls back to the sun alone if the stars do not fit) |
| | bangka | mover, lane | **ported** |
| | vinta | prop, authored | **ported** |
| | fish schools | movers with a zero-length path | **ported** |
| | turtle | mover on a short searched path | to do, same as the bangka with a 30 s period |
| | palm | frame | **ported** |
| php | flag sky | field: `colour = gradient(distance from the sun's map position)` | no cache per position (fixes L1) |
| | sun and stars | prop, searched | as phi |
| | glitter path | `extra` of the sun, hashed on map pixels | |
| | birds | fliers, screen path | drop the `nearSun` test (they fly over it) |
| mnl | flag sky, sun, glitter | as php; search region = Manila Bay | |
| | ships at anchor | props, authored (4) | `fitLevel` each; keep-out against the sun |
| | fish pens | props from the authored grid | `fitLevel` each, 4 px clearance |
| | bunting | prop: a span searched on the home mask (longest open run near the top of the home view) | map-anchored; pennants flutter in place |
| bag | pines, blossoms | scatter (ctx, single region) | **ported** |
| | mist | scatter (ctx), custom draw | **ported**; dither relative to the puff |
| | strawberry field | prop, authored, surface ctx | **ported** |

### 5.2 Theme scenes (`km-themes`, the end of its `art.js`)

| Scene | Decoration | Kind | Notes |
|---|---|---|---|
| aurora | ovals, limb rays | field on the globe (geo geometry) | already map-anchored; keep |
| desk | wood panelling | sky (space) | screen texture, fine |
| | brass ring, pivots, stand | frame, anchored to the disc | |
| july | fireworks | props with a lifetime | a list of open-sea spots (`globeFindOpen`, about 40) and sky spots is made once; burst `k` takes `hash(k)` of it. Replaces `spot()`/`unGeo()` and the 24 random tries per burst |
| park | poster coast bands | field | |
| | poster sun | prop, searched on the globe | replaces `spot()` + `openSpot()` |
| | pines, saguaros | props, authored, surface ctx, whole sprite | today `pxA` clips them per pixel |
| nysnow | lake ice and snow bands | field with a lake mask | the mask comes from a mask tile flood-filled once in map space; today `greatLakes()` flood-fills the visible raster and keeps components of 150 px *on screen*, which changes with the view |
| | snow on the land | scatter of single pixels (ctx) | |
| | snowfall | sky, mask `open`; heavy snow masked by the lake field | |
| nysummer | glints | field, `speckle` | replaces `picks()`/`mapOff()` |
| | sailboats | movers, authored | `fitLevel` |
| nycday, nychenge, nycsnow | skyline in three palettes | frame (factory) | |
| | ferry, glints, shore lights, snow | as nyc | |
| | henge glow | sky tint, mask water | |
| | henge sun and rays | prop, searched in the western part of the home view, surface `open`; rays are its `extra` on open water | replaces `spot()` |
| hdday, hdhenge, hdsnow | brownstones, steamer, lamps, snow | as nyhd with palettes | |
| subday, subhenge, subsnow | glints, gulls, glow, snow | field, fliers, sky | |
| parol | lanterns | props, searched (up to 4, keep-outs between them) | the string becomes a fixed 8 px stub with a hook: a string to the top of the screen is half map-anchored, half screen-anchored |
| | starlight | field, `speckle` | |
| habagat | rain | sky, mask `open` | |
| | raindrop rings | field, `speckle` with a time slot | |
| mnldawn | mist bands | sky tint, mask water | |
| | sun reflection | prop, searched | |
| | fish pens, egrets | as mnl; fliers | |
| mnlnight | anchorage | props from the authored grid, `fitLevel`, keep-outs | replaces the per-raster rebuild |
| | starlight, shore lights | fields | |

Helpers that disappear: `dist` on the visible raster, `openMask`, `onWater`, `fits`, `routeFits`, `lane`, `keepSpot`, `pinSpot`, `fitsCtx`, `blitCtx`, `skyVis`, `radialSky`, and in the themes `openSpot`, `spot`, `unGeo`, `mapOff`, `mkey`, `picks`.

## 6. Conformance

Every game and theme must pass these in `tools/vt` (details and the runner in `visual_testing.md`). Thresholds are for the pixel buffer.

| Check | Procedure | Threshold | Current code | Reference |
|---|---|---|---|---|
| `motion.pan`, `motion.fastpan` (D1) | frozen clock, drag at 2.5x zoom, mouse and touch | 0 unexplained px per frame | 40 to 7,700 | 0 |
| `motion.release` (D4) | frame before and after the finger lifts | 0 px | 25 to 1,515 | 0 |
| `motion.zoomtrip` (D2) | zoom in, come back to the exact view | at most 60 px, no blob over 8 px (allows L6) | up to 1,568 | 4 to 36 |
| `motion.history` (D2) | arrive by pan; open fresh at the same view | same | up to 27,719 | 0 to 27 |
| `motion.guard` | `KM_SCENE.stats.guard` after all of the above | 0 | n/a | 0 |
| `motion.scatter` (D5) | wheel zoom, 8 % steps | no item vanishes away from an edge; items partly off-screen are drawn clipped | 31 to 89 vanish per step | 0 to 1 |
| `sprites.land`, `sprites.ui` | from `KM_SCENE.items` at the home view and during drags, clock stepped through 150 s | no item box contains land (surface water); no mover path under a panel at the home view | the suns touch a coast in 121 to 127 of 136 frames | 0 frames (D3 on phi) |
| `raster` (D4) | drag, then force a full redraw | at most 12 ids of 60,000 differ | up to 781 | 0 to 7 |
| `memory` | six 80-frame drags | growth under 2 MB | +84 MB (php, mnl) | under 1 MB (phi, nyhd, bag) |
| `perf.scene` | pan and pinch, 4x CPU throttle | scene median under 1.5 ms unthrottled; p95 under 6 ms throttled | median 0.1 to 0.6 ms | median 0.1 to 1.0 ms |

## 7. Implementation checklist

Each step ends with the checks that must be green. Work on a branch; run `python3 tools/vt/run.py --suites motion,errors` after every step.

**Phase 0: tests first**

1. Copy `/home/claude/km-bgfix-test/vt/` to `tools/vt/` (see `visual_testing.md`, checklist step 1). Run the motion suite on the unchanged code and keep the summary as the "before".

**Phase 1: engine** (apply `docs/reference/engine.patch` by hand, in this order)

2. `ringsPath(polys, o)` relative to `L.o`; `rasterWin`; `KM_ENGINE`. Check: goldens of every game unchanged except for single border pixels.
3. `surf()`: `PAD`, `PW`, `PH`, `idp`, `rv`. `cropIds` with the page-global counter.
4. `flatIds`/`shiftIds` as in the patch (strips for every same-scale move, exact healing). Remove the `shift` parameter and the settle redraw at app.js:1794. Check: `motion.release` 0 for all flat games; `raster` within 12.
5. View snapping in `update()`. Check: labels, markers and subway stations still line up (`layout`, `golden`); `pr.v` saved views restore to within half a pixel.
6. `paint()`: map-anchored water texture; the extended scene context. Check: `motion.pan` texture count drops for nysub (which has no scene).
7. Hotfix L1 in the old `radialSky` (keep one entry) so php and mnl stop leaking before they are ported. Check: `memory`.

**Phase 2: framework**

8. Add `web/js/scene.js` from `docs/reference/scene.js`. Load it after `art.js`. Then complete what the reference leaves open:
   - a global cap of 64 mask tiles (least recently used out), instead of the per-mask caps;
   - `PAD` from `def.reach`; skip `dist()` when a scene has no `reach`;
   - the 160 ms fade for late tiles and for items after a re-placement (the reference shows them at once);
   - `kmax` for movers: gone from 7 times `kmin` (a time fade when a zoom crosses it) (a boat at 24x zoom would cross the screen in a second);
   - kind `flier` and the `sky` helpers `starfield`, `snowfall`, `rain`, `birds`, ported from `art.js` with their surface masks;
   - the home tiles and the scatter tiles of the home view are made when the game is prepared, in the background slices the engine already uses.
9. Globe support (section 4.5): padded `globeIds`, `globeFit`, `globeFindOpen`, alpha by `cz`.

**Phase 3: scenes** (one commit per game; delete the old scene in the same commit)

10. phi, bag, nyhd from `docs/reference/scenes.js`. Add the turtle.
11. php and mnl (sky field, searched sun, ships, pens, bunting). Check: `memory`, `motion.history`.
12. nyc (skyline groups as frame items, ferry, shore lights), nysub (its own small scene).
13. ny (canopy scatter, leaves, falls, laker, sloop).
14. usa, usc, world, home on the globe support.
15. Remove the helpers listed at the end of section 5 from `art.js`. `art.js` then holds sprites and palettes only, or is merged into `scenes.js`.

**Phase 4: themes**

16. Merge the themes branch, then port each theme scene by the table in 5.2. Shared factories first (`skyline`, `snowfall`, `glints`, `birds`, `shoreLights`), then one commit per region. `tools/check_themes.py` keeps reading `cols(th)`.

**Phase 5: finish**

17. Full run of `tools/vt` (`--full`), every game and theme, all viewports. Update goldens after reviewing the contact sheet (expected: every scene changes once).
18. Measure on a 120 Hz iPhone with Safari's Web Inspector timeline: scene under 1.5 ms, frame under 4 ms while dragging and pinching phi, php and nyhd.

**Rules for anyone adding a scene later**

- Pick the kind first. If a thing does not fit one of the seven kinds (or a `veil`, section 10), change the thing.
- Never call `ids`, `D` or any screen search to decide *where* something goes. Use `place` with the masks.
- Declare the full reach of a sprite's extras in `ext`.
- A field may use `x`, `y` only as `x + c.mox`, `y + c.moy`.
- Run `python3 tools/vt/run.py --games <game>` before committing.

## 8. Alternatives considered

| Alternative | Why not |
|---|---|
| Keep searching the screen and pin everything (the direction of the last two commits) | Path dependence is inherent: the result depends on where the search first ran. Zoom still re-runs every search. |
| Precompute placements in the Python pipeline | Hero placements depend on the layout (home view, panels), which is only known in the browser. Masks from the live map data are cheap enough (under 1 ms per tile). |
| Render the screen raster from fixed tiles only, to make rasterisation exactly reproducible (L6) | About 1.5 times the raster pixels on every zoom frame. The remaining jitter is a handful of border pixels that are rasterised once and then only shifted. |
| A coast-distance texture in map space for the globes | At high zoom one texel is several pixels, so the 1-pixel coast lines would vanish in bands. The padded screen raster keeps the look. |
| Scale sprites with the zoom | Non-integer scaling breaks the pixel art; integer steps pop. Fixed-size sprites with a declared `kmin` and an alpha ramp behave like icons on any map. |

## 9. Implementation (branch `framework`)

Everything in sections 4 and 5 is implemented: `web/js/scene.js` (the framework), `web/js/art.js` (sprites, palettes and
the declarations of every game scene and every theme scene), and the engine changes in `web/js/app.js`.

### 9.1 Engine changes, for merging

All engine changes are marked `[framework]` in `app.js`. Other branches that touch `app.js` should only meet them here:

| Where | Change |
|---|---|
| `surf()` + new `padIds()` | `s.PAD`, `s.PW`, `s.PH`, `s.idp` (padded ids), `s.rv`; the pad follows the scene (`KM_SCENE.padFor`) |
| `ringsPath`, new `rasterWin`, `KM_ENGINE` | canonical raster of any window, geometry relative to `L.o` |
| `flatIds`, `shiftIds`, `cropIds` | strips for every same-scale move, healed exactly like a full draw; no `shift` argument |
| `healSeams` + new `healPick` | same result as before (checked on random rasters), over the seam candidates only: about 10x faster, which pays for the mask tiles |
| `globeIds` + new `globePad` | the padded ring of a globe's id buffer |
| `paint()` | water texture on the map's pixel grid; the scene is called with `sceneCtx()`; the old fallback "dots" (random screen dots for a game without a scene) are gone: every game has a scene |
| `sceneCtx()`, `artNow()` | the context of section 4.2 E7, plus `dock` (the panel without the keyboard) and `preview` |
| `update()` | view snapping to the pixel lattice; the pad follows the scene; no full redraw when the finger lifts; `P.anim` keeps frames coming while a scene fades something |
| `preview()`, play start, the two refits to `homeView()` | record `P.home`, the view the game was opened at (see 9.3) |

`?dbg` hooks are unchanged. A future `?test` hook can read `KM_SCENE.items` (with `KM_SCENE.record = true`),
`KM_SCENE.stats` (`guard`, `tiles`, `place`, `placeMs`, `by`) and set `KM_SCENE.instant`.
A service worker that precaches the app must list the new `js/scene.js` (loaded before `js/art.js`).

### 9.2 Completed from the reference

Global cap of 64 mask tiles (least recently used out); `PAD` from `def.reach` and no `dist()` without it; the 160 ms
fade for late scatter tiles and for items after a re-placement in the same game; `kmax` for movers (alpha 0 at 8x
`kmin`); kind `flier`; sky helpers `starfield`, `moon`, `shootingStar`, `satellite`, `globeOcean`, `snowfall`, `rain`,
`birds`, `tint`; globe support (`globeFit`, `globeRmin`, `globeFindOpen`, padded globe raster, alpha by `cz`);
`speckle(cell, salt, fn, levels, pad)` with `idAt`/`dAt`/`omAt` for sparkles bigger than a pixel at the screen edge;
`findSprite` (every pixel of a sprite on water, for the flag sun with its stars); `laneMover`; per-item `wob(T)` (a few
px of motion in place inside the validated margin) and `alpha(T)` (a fade in time only).

### 9.3 Deviations from the design, and why

| Design | Implemented | Why |
|---|---|---|
| `home` = `homeView()` | `P.home`: the view the engine actually opened the game at | `homeView()` depends on the surface and the panel at the time it is called; the opening view was computed earlier (often with the globe's pixel size or before the panel slid in), so `atHome` was never true and no frame prop showed |
| Layout signature with `bottom` | with `dock` (the panel without the keyboard) | typing an answer must not re-place anything; frame props under the keyboard are simply covered by it |
| `fitLevel` from two levels below home | from the level at which the whole map is 16 px, remembered per game and item for the session; the home scale itself is also tried between two levels | layout independent (a resize or browse/play switch tests nothing again: Metro Manila's 70 pens and ships went from 350 ms to 0 on a re-placement), and an authored item that fits at the home view shows there |
| Globe: box grown by 1.5, fade at `cz` .25-.45, `Rmin` in steps of sqrt 2 | the exact sprite box grown by 1.3 (x 1.06 for the zoom ramp), fade from `cz` = 1/1.3 to +0.1, steps of 2^(1/4), zoom ramp .94-1 | a grown box is only valid where `cz >= 1/grow`, so the fade must start there; with 1.5 nothing fitted in the Gulf or by Baja at the home size |
| Snow and rain are screen particles masked per pixel | particles fixed to the map's pixel grid (a repeating 256 px tile from a fixed seed), masked by their surface | a screen particle masked by a surface that moves cannot pass D1 (flakes blink at every coast while dragging); fixed to the map they pass, and at rest look the same |
| Henge glow and dawn mist are screen tints | tints computed on the map's pixel grid (the glow graded over the home view's height) | same reason |
| Skyline group valid if all of it is over water | over water or surrounding land | with water only, the Brooklyn Bridge, the Statue of Liberty and most towers of the night skyline disappeared at the home view; surrounding land is never a place to name |
| Mask: `wd` only | tiles also keep alpha; a context-land item needs full coverage | lakes smaller than a pixel at the mask's scale appeared under New York's canopy specks when zoomed in |
| Theme switch cross-fades props | the new theme's props appear at once | the whole palette changes at once anyway |
| Parol keep-outs from the label boxes | from every place's label anchor at the home view | label boxes are not known when placement runs |
| Fireworks avoid the panel | no panel test | a burst under the panel is covered by it; testing it per frame made bursts pop |
| Turtle like the bangka | surfaces for 30 s of every 60 s (time fade) and paddles once along its own lane | keeps "now and then" |
| Compass (-117, 21), schooner (-90, 25.6) drifting 6 px | compass (-124, 19); schooner (-90.5, 25.2) drifting 3 px | to fit whole at the home size; on a wide desktop the schooner still only fits from about 1.7x zoom |
| Mist, trees | as the reference; New York canopy specks with 2 px margin | L6 border jitter at intermediate zooms otherwise cut a few specks |
| Background tile prewarm | not done | first placement costs 20-70 ms (phone, this VM) when a game is first shown; later layouts reuse the tiles and fit levels |

### 9.4 Test harness changes (kept outside the repository, in the copy used for acceptance)

`inject.js` also records `KM_SCENE.items` per captured frame, and D1 (`rigid_or_fixed`) does not judge pixels covered
or uncovered by a screen-path flier (the birds over the Philippine sunset sky): such occlusion is neither rigid nor fixed
by definition. `run.py` runs the motion suite for every theme (`--themes`) and takes `--motion` cases.

### 9.5 Results (after merging main, 2-vCPU VM, headless Chromium)

- Motion suite (`pan`, `fastpan`, `release`, `zoomtrip`, `history`, `guard`) plus `errors`, every flat game x every theme x phone and desktop: 317 pass, 5 fail. The 5 are map-raster jitter (L6): 5 ids of one thin coast column differ between a raster built by strips and a fresh one (within the 12-id raster limit), and the border drawn on them makes a 9-24 px patch, over the 8 px blob limit of `history`/`zoomtrip` (phi parol and habagat desktop, php desktop history; mnl and mnl night desktop zoomtrip). No decoration pixel is involved. Before: 5 pass, 27 fail (classic only).
- Pinch / wheel zoom (no scatter item vanishes), double-tap tween and the fit button, resize and back (same picture as a fresh open), keyboard dock (no re-placement, props keep their map places), clock stepped through 150 s: guard 0 everywhere.
- Memory: under 1 MB growth over six 80-frame drags in every flat game (php and mnl were +84 MB).
- Scene cost, phone, panning, median: 0.1-1.2 ms in every game and theme; whole frame 1.3-4.7 ms on this VM.

### 9.6 Later additions (branch `bthemes`)

- Baguio's theme scenes need "how far is this pixel of the surrounding towns from the city". They do not compute it
  from the screen: `cityGrid()` (in `art.js`, called from `place`) reads a mask level at half to a quarter of the
  home scale once per layout and runs a chamfer on it; `cityDist()` reads that grid bilinearly per screen pixel. So
  the hillside glow and the light density are functions of the map position alone (rigid under a pan, the same
  however the view was reached) and a border pixel that the rasteriser places differently (L6) changes nothing. A
  first version took the distance from the padded screen raster; it failed `zoomtrip` (25 px of glow changed with
  the L6 jitter of the city's edge).
- Smooth fields (the fog banks) are evaluated once per 2 x 2 block of the map's pixel grid (`(X >> 1, Y >> 1)`),
  which keeps them functions of the map pixel at a quarter of the cost.
- Round 1 of the Baguio review (`theme_reviews/bag_round1_*.md`, response in `bag_round1_response.md`):
  - `cityDist()` no longer works out the whole window on every pan frame. A pixel's value depends only on its map
    pixel and the scale, so after a pan (same scale, an integer shift of `mox`/`moy`) the cached buffer is shifted
    with `copyWithin` and only the rows and columns that came in are computed; a zoom computes the whole window. The
    row and column coordinate arrays are kept in the cache (nothing is allocated per frame), and the glow loop tests
    the town before reading the distance. Fog Season uses the same buffer to thin its fog near the city.
  - Panagbenga's sunflower drifts are small heads on a 4 px lattice of the map's pixel grid; each 64 px tile's list
    of heads is made once per scale and kept (a pan makes only the tiles that come in), instead of a per-pixel list
    rebuilt on every raster version. Its flower farms and pines are scatter, whose tile lists are made once.
  - Scatter `avoid(mx, my, r, f)` now also gets the feature under the item's centre, so a scene can keep a kind of
    item in one town (Panagbenga's flower farms: La Trinidad, a rare plot elsewhere) without a test of its own.
  - The Staten Island Ferry's level on the subway map is a data constant (`FERRY_L` in `art.js`): choosing Harbor
    Day no longer rasterises the harbour at nine levels (55-156 ms on first use). With `?dbg` the full `fitLevel`
    search runs once too and a mismatch is a console error, which the `errors` suite reports.
  - Frame props found at the home view keep clear of the place labels (`KM_CTXLABEL`, exported by `app.js`, gives a
    surrounding place's label text) and of the home screen's arrows and their captions, read from the page once per
    layout (`uiKeep()` in `art.js`).
  - 2026-12-05 (fix-1205): frame props are drawn last, after the veil and the sky (Manhattanhenge's glow tinted the
    skyline's towers that stood on water, so half the row turned into see-through ghosts), and the map labels keep off
    them: the scene leaves each frame prop's box at the home view in `KM_SCENE.frames` and `drawLabels` (and the subway
    layer's `labels`) treats those boxes like the interface. The skyline no longer reads the drawn labels (`lblHit`,
    removed): that made it depend on whether the labels of a new layout had been drawn yet, and on a fresh page a
    tower and a context label ("Monmouth", "Middlesex") took the same place. `tools/vt` `map.props` checks both.
- The NYC maps share their themes completely (the user asked for the same look on all three): one scene per theme
  is defined three times from a factory (`nyc*`, `sub*`, `hd*`), and the classic look is the neighbourhoods map's
  night harbour on all three (`nightHarbour()`). A theme's `kc` colours the surrounding features of every NYC map by
  kind (`fcol()` in `app.js`: boro, park, cemetery, airport, outside; a neighbourhood round the historic districts
  counts as boro, a feature with no kind as outside), so the land outside the city, the parks and the city round the
  historic districts are the same colour on every map. On the subway map the skyline frames stand only on water and
  on the land outside the city (`skyOutside`).
- Scene cost per pan frame after round 1, see `theme_reviews/bag_round1_response.md` (Manhattanhenge's sun and
  rays and `reach: 12` cost about as much on every NYC map).

## 10. The `veil` kind: light over playable land

Added 2026-12-04 for the Aurora theme of the world globe. The owner's feedback: "the aurora should be over the land
right?". It should: the northern auroral oval (about 23° from the geomagnetic pole at 80.7° N 72.7° W) runs mostly
over Alaska, northern Canada, Greenland, northern Scandinavia and Siberia. Every other kind keeps off the places to be
named, so the ring stopped at every coast. A `veil` is the one kind that may draw over playable land, under a
readability contract that the framework enforces and `tools/check_themes.py` checks.

### 10.1 Declaration

```js
KM_SCENE.define('aurora', {
  veil: { land: .14,           // alpha cap on playable land (the framework clamps it to .25)
          ctx: .1,             // alpha cap on surrounding land (Antarctica; clamped to .4)
          coast: .07,          // optional: cap on water touching land (default land / 2)
          line: .28,           // optional: cap for pixels of a dotted 1-px line (clamped to .4)
          clear: 5,            // px round the selected place that fade the light to 0
          draw(c, T, V, U) { … V(i, col, a, line) … } },
  cols: th => ({ …, veil: [{ col, land, ctx, line }] })   // what the checker evaluates
});
```

| | |
|---|---|
| Anchor | map (a function of the map pixel on flat maps, of the point on the globe on globes) and time, like a field |
| Order in a frame | after fields, scatter, props and movers; before `sky` and the frame props (which stand in front of it). The engine draws markers, labels and the subway layer afterwards, so they stay crisp |
| Under pan / zoom / rotate | recomputed per frame from the view, so rigid under a pan and exactly projected on a globe |
| Reduced motion | `T` is fixed by the framework; the scene must not use any other clock |

### 10.2 The contract (enforced in `veilPx`, `web/js/scene.js`)

1. **Water** (id -1): blended (`lerp`) as the scene asks, alpha up to 1. Water is not a place to name.
   **Water touching land** (4-neighbour) is capped at `coast` and screen-blended, so a bright line never runs into a
   coastline: the coast keeps a dim gap.
2. **Playable land**: alpha capped at `land` (at most 0.25) and **screen-blended**, `c + (255 - c) * col / 255 * a`.
   Screen only brightens: hue order, borders (fill x `bord`, under the same light) and lightness steps survive.
3. **Surrounding land**: capped at `ctx`.
4. **Dotted line**: a call with `line = true` may use the `line` cap instead, for pixels of a line at most 2 px wide
   lit on every other pixel (a checkerboard on the scene's own grid). The mean over an area stays within `land`
   (`line / 2 <= land`, checked), and the fill shows between the dots.
5. **Selection**: never on the selected place (`c.sel`, a new field of the scene context: the engine's `P.sel`), so its
   blink fill and outline are exactly the engine's; within `clear` px of it the alpha fades to 0 (a chamfer distance
   over the selection's bounding box plus the margin, built once per frame only while something is selected).
6. **Space and the atmosphere rim**: never (light in space is a `sky` or a field matter).
7. `KM_SCENE.stats.veil` counts the playable-land pixels touched in the last frame (for tests).

### 10.3 Readability rule (`tools/check_themes.py`, "scene glow over playable land")

For every `cols().veil` entry, every fill is blended at half and at the full cap and compared, under normal vision and
simulated protanopia, deuteranopia and tritanopia, with the fills both with and without the glow (a country half
under the ring): land~named ≥ 20 (≥ 12), named~named ≥ 15, named~sea and coast water under the glow ≥ 15 (≥ 10),
outline~named ≥ 25 (≥ 12), outline~land ≥ 25, one blink fill ≥ 30 from glowing land, blink fills ≥ 20 from glowing
named colours, sea~land ≥ 20, "Show me" ≥ 10 from land and ≥ 15 from named, surrounding~named ≥ 15 (≥ 10),
surrounding~land ≥ 10, borders ≥ 1.3:1; alpha cap ≤ 0.25; for a dotted line `line / 2` ≤ the cap and each dot
ΔE ≥ 15 from the outline and both blink fills. The selected place is not veiled, so its own colours are compared as
drawn.

### 10.4 The aurora (`web/js/art.js`)

The ring is a per-pixel field on the globe. For a unit vector `Q`, `Q · p = qe e + qn n + qz cz` at the screen point
`(e, n)` of the disc, so the angle to the geomagnetic pole is three multiplications per pixel (no inverse
projection), and the southern oval is the same test with `|Q · p|` (its pole is the antipode). Per pixel: `d`, the
distance from the ring in px (`(cos 23° - |P·p|) / sin 23° * R`) and `s`, the position along it (`atan2` on two
tangent vectors, times `R sin 23°`). The bright core is `|d| <= max(.75, R * .004)` px plus one px; the glow falls
off over `max(4, .05 R)` px towards the equator and `max(2.5, .02 R)` px towards the pole, brightens and dims in slow
waves along the ring, and is dithered between alpha steps of 0.04 with the Bayer matrix on the ring's own `(s, d)`
grid, so the pixel pattern turns with the Earth instead of crawling. The rays against space at the limb are kept
(`auroraRays`, kind `sky` masked to space).

### 10.5 Measurements (2026-12-04, 2-vCPU VM, headless Chromium, shared with other jobs)

Conformance (`globe_conf.py`, kept with the acceptance harness outside the repository; frozen clock, real input),
world game and home globe, phone 390x844 and desktop 1280x800:

| Check | Result |
|---|---|
| rotate (drag, 117-195 frames): land pixels changed outside the band's reach of the projected oval | 0 in every frame |
| rotate: core-line pixels on visible land that were lit | 100 % in every frame |
| zoom (wheel 28 steps / pinch, R 65-238 px): stray pixels; frame-to-frame jumps of the lit count (outside 0.5x-2x) | 0; 0 |
| history: the same view reached by dragging and set directly | 0 px differ |
| selected Canada, Norway, Russia: pixels of the selected country changed / 1-px margin changed | 0 / 0 |
| guard, page errors | 0, none |
| reduced motion: two frames 1.5 s apart | identical |

Cost of the veil (`auroraVeil`, median / p90): home 0.1 / 0.2 ms, north-pole view 0.2-0.3 / 0.3-0.4 ms, zoomed
over Canada (2.6x) 0.3-0.6 / 0.4-2 ms, 6x 0.6-0.7 / 0.8-1.1 ms. Whole aurora scene, median while rotating: 0.4-1.0 ms
(budget 1.5 ms); before the change 0.2-0.3 ms. Whole frame median 1.9-3.2 ms (budget 4 ms). The band is only
evaluated on the rows and x spans the projected rings can reach.
