# Theme system review, round 1: UX, performance, code quality, robustness

Reviewer: independent (round 1). Branch `themes` @ 8c858f1 (one commit on top of a760595). Compared with main @ 3c4a863 plus main's uncommitted `web/js/art.js` (the mover helpers).
Test scripts are in `/home/claude/km-themes-review/`: `perf.py`, `correct.py`, `ux.py`, `imp.py`, `land_main.py` and `still.py`. Each one loads `file://…/web/index.html?dbg` in headless Chromium, aborts every non-file request, seeds `km:save` and clicks `#cplay`.

Severity scale: **S1** must fix before merging. **S2** should fix. **S3** nice to have.

---

## Prioritized must-fix list

1. **S1: Landscape phones lose the Zoom-in button.** At 844x390 the new 4th button (`#zthm`) pushes `#zin` under the header. A tap at the centre of `+` hits **Pause** (`elementFromPoint` returns `#pause`). On main, `#zin` sits at top 88 px, below the header's bottom edge at 81 px. On `themes` it sits at top 36 px. (§1.2)
2. **S1: Typing a name with nothing selected changes the theme.** In play mode with no place selected, a lowercase `t` (as in "texas", "tokyo", "tioga", "utah", "washington") switches the whole theme and shows a toast. Before this branch, the same key showed the hint "Click a place on the map first". Measured: typing `Texas` and then `Tennessee` moved the theme Road Atlas → Fourth of July → Park Poster. (§1.3)
3. **S1: Importing a backup does not apply the imported theme.** `save.theme` changes, but the palette, CSS variables and the Settings radio list stay on the old theme until something else calls `theme()`. (§2.1)
4. **S2: Theme movers are clipped or hidden.** Boats are clipped at coasts, birds vanish over land, and the Manhattanhenge sun and the brownstone steamer are drawn under the answer dock on phones. Move these scenes to main's new `fits` / `routeFits` / `lane` / `sail` / `blitAny` helpers, and respect `c.bottom`. (§4)
5. **S2: The half-moon icon reads as a dark-mode toggle.** It is also a one-tap, no-undo control placed in the thumb zone of the game screen. Keep it on the game card and in Settings, take it off the play zoom column (this also fixes item 1), and draw a palette icon instead. (§1.1)
6. **S2: Keyboard and screen-reader problems in Settings.** Choosing a theme rebuilds `#thlist` with `innerHTML`, which drops focus to `<body>`. `role=radio` has no arrow-key handling. (§1.4)
7. **S2: Reduced motion still animates the water.** The engine's water sparkle (`ft = t / 350`, app.js:387) runs even under reduced motion. Every new theme that relies on base water therefore keeps changing. This is pre-existing, but the themes expose it in 20 of 25 non-classic combinations. One-line fix. (§3.3)
8. **S2: Two merge conflicts with main, plus one semantic dependency.** Details and resolutions in §5.

---

## 1. Switching UX

### 1.1 Discoverability and the half-moon button (S2)
- The button is a 16x16 half-filled circle (index.html:32 and :35). It renders as the universal "contrast / dark mode" glyph (screenshots `play_phone.png` and `card_phone.png`). A non-gamer will expect light/dark. What it actually does is cycle through 3 or 4 scenes, and nothing on screen says how many there are until the toast appears.
- The toast `Theme: Fourth of July (2 of 3)` is good. There is no undo, though: to get back you tap n−1 more times.
- On the play screen (390x844) the button is the 4th 44 px button at the bottom of the zoom column (`zthm: 336,646`). That is right where the thumb rests while panning, so mis-taps mid-game swap the whole look.
- **Fix:**
  - Remove `#zthm` from `.zoom`. Theme is a browse-time choice: keep the card button `#cthm` and the Settings list.
  - Replace the glyph with a pixel paint palette or brush.
  - Give the card button a visible tooltip or label ("Theme"). The aria-label is already "Next theme".
  - Make `#cthm` 44x44 (it is 40x40, app.css `.cthm`), to meet the iOS minimum.
- Settings (`settings_phone.png`) is clear: the region name ("New York City maps"), a swatch, a name and a one-line note. It is the best entry point. The theme block now fills about 75% of the first screen on a phone, so Spelling help and Timer drop below the fold. Consider 2-column cards, or putting Theme after the gameplay toggles.
- `KEYTIP` (themes.js:147) says "Alt+T" on Macs too. Say "Option+T" when `navigator.platform` or `userAgentData` reports macOS.

### 1.2 Layout regression on landscape phones (S1)
`land_main.py` results at 844x390, DPR 3:

| build | header bottom | `#zin` top | hit-test at `#zin` centre |
|---|---|---|---|
| main | 81 | 88 | `zin` |
| themes | 81 | **36** | **`pause`** |

`.zoom` is bottom-anchored (app.css:202, `bottom: calc(var(--dockh) + 10px)`), so a 4th button grows the column upwards into the header. Taking `#zthm` out of the column (§1.1) fixes this. If it stays, hide it with `@media (max-height:500px)`, in the same way app.css:282 hides the zoom column when the keyboard is up.

### 1.3 Keyboard T (S1)
themes.js:170-177. T is suppressed only when `h.typing()` is true, which means `P.sel >= 0` or a non-empty `#guess`.

- In play mode with nothing selected, app.js:1481 used to answer any letter with "Click a place on the map first". Now `t` is eaten first: the capture-phase handler runs `stopImmediatePropagation` and switches the theme.
- This also happens when "Jump to the next place" is off. After every right answer `setSel(-1)` runs (app.js:1521), so a fast typist who starts the next name with t changes the theme.
- Measured with `ux.py`: theme `{}` → `{"usa":"july"}` → `{"usa":"park"}`.
- **Fix:** bare T should only work when no answer could be typed. That means browse mode, Learn, and `P.done`. Never use it in an unfinished play map; Alt/Option+T stays available there. In code: `if (!e.altKey && mode==='play' && !P.learn && !P.done) return` (expose `mode` through `KM_HOST`).

Other checks:
- `e.code !== 'KeyT'` matches a physical key. On Dvorak the key in that position types "y", and on AZERTY it is still T. For the bare shortcut use `e.key.toLowerCase() === 't'`, and keep `e.code` only for Alt (where macOS gives `e.key === '†'`).
- Interaction with other text fields:
  - `#gsearch` and `#etext`: protected by the `field` check. The erase dialog (`#erase`, `.over.dim`) also blocks the shortcut.
  - Main's `#psearch`: it lives inside `#places`, which is `.over.dim`, so it is blocked. Its own `keydown` `stopPropagation` (main app.js:1448) runs after this window-capture listener, so the field check is what protects it. Verified in the merged tree.
- Inconsistency: in Settings a focused checkbox blocks T (it matches `input:not([readonly])`), but a focused theme button does not. Harmless.
- T works in Learn mode (verified). The `Shift+T` exclusion is fine.

### 1.4 Settings list accessibility (S2)
- `render()` (themes.js:160) replaces `#thlist.innerHTML` on every choice. After Enter on a theme button, `document.activeElement` is `BODY` (measured), so keyboard and VoiceOver users lose their place.
- `role="radiogroup"` / `role="radio"` promise arrow-key movement with one tab stop. Measured: ArrowDown does nothing, and every option is a tab stop.
- **Fix:** toggle `aria-checked` in place instead of rebuilding, or restore focus to `[data-id=…]` after rendering. Then either add roving `tabindex` with arrow keys, or drop the radio roles and use `aria-pressed`.

### 1.5 Toast, card and region scoping
- Card-button toasts were correct for all 10 games, each wrapping back to 1 of n.
- Themes are per region. Changing NYC's theme from the subway card also changes Neighborhoods and Historic Districts. The Settings header says "New York City maps", but the toast does not. Consider `Theme for New York City maps: Harbor Day (2 of 4)` when the group has more than one game.

---

## 2. Persistence

### 2.1 Import does not retheme (S1)
`imp.py` loaded the US map on Classic, then imported a backup with `theme:{usa:'july'}`:

```
before        ['classic', '#1b1410', '150,196,214']
after import  ['july',    '#1b1410', …]   Settings list: classic=true july=false park=false
```

`#igo` (app.js:1631-1638) merges `clean` into `save` but never calls `theme()`. The live `th`, the `--bg/--deep` CSS variables and `meta theme-color` all keep the old theme, and Settings still shows Classic as checked. **Fix:** call `retheme()` (and `KM_THEMES.render()`) after the import succeeds.

### 2.2 Other persistence checks (pass, with notes)
- `sanitize()` (app.js:45) together with `KM_THEMES.clean`:
  - `'aurora'` → dropped
  - `['x']` → dropped
  - `null` → dropped
  - `{world:5, usa:'nope', phi:'parol'}` → `{phi:'parol'}`
  - No errors in any case. `'classic'` is never stored. This is good.
- The order dependency is real but satisfied: `sanitize` runs at app.js:49 and needs `window.KM_THEMES`, which works only because `themes.js` loads before `app.js` (index.html:166). If the order changes, every saved theme is silently dropped on the next load. Add a comment in index.html, or have `sanitize` keep the raw object when `KM_THEMES` is missing.
- Export includes `theme` (`SAVE_KEYS`, app.js:1601), so the round trip works.
- A backup made before themes existed (no `theme` key) leaves the device's current theme in place, because `Object.assign` does not reset it. That is arguably right, since a theme is a preference like sound, but the import dialog says the backup "replaces this device's progress". Document it.
- "Erase all data" keeps the themes. That is consistent with how sound and timer are handled.
- `KM_HOST.save` captures the `save` object once. This is safe because `save` is a `const` that is only mutated in place. Add a comment, because a future `save = …` would silently break theme switching.

---

## 3. Performance and battery

### 3.1 Frame cost (`perf.py`)
- Chromium headless on a 2-core cloud VM, no throttling. Each scene gets 3 s idle, then 90 forced view changes (drag).
- "avg" is the mean cost per rAF callback and "max" is the worst. During a drag, the harness's own rAF callback is counted too, so fps reads about 120 = 60 app frames plus 60 harness callbacks.
- Phone: 390x844 at DPR 3, buffer 195x383. Desktop: 1440x900 at DPR 2, buffer 360x200.

Phone, selected rows (all 35 rows are in `perf_phone_1.json`):

| scene | idle paints/s | idle avg | idle CPU | drag avg / max | `deco()` ms |
|---|---|---|---|---|---|
| world classic / aurora / desk | 11 | 0.8-1.0 | ~1% | 0.7-1.0 / ≤3.8 | 0.13 / 0.22 / 0.58 |
| usa classic / july / park | 12 | 1.5 / 0.8 / 0.7 | 1-2% | 2.3 / 1.2 / 1.2 | 1.15 / 0.14 / 0.45 |
| nyc classic / day / henge / snow | 12-13 | 1.0-1.2 | 1.3-1.6% | 2.6-3.3 / ≤16 | 1.33 / 0.69 / 1.07 / 1.47 |
| nyhd classic / day / henge / snow | 10 | 1.7-1.9 | 1.8% | 2.4-3.9 / ≤21 | 1.16 / 0.77 / 0.67 / 0.09 |
| phi classic / parol / habagat / alitaptap | 10-11 | 0.9-1.6 | 1-1.6% | 2.0-2.8 / ≤20 | **2.22** / 0.92 / 1.07 / 0.97 |
| mnl classic / dawn / night | 12-13 | 1.1-1.3 | 1.4% | 1.8-2.0 | 0.98 / 0.57 / 1.03 |

Desktop has the same shape. The most expensive theme scene is `mnlnight` at 1.81 ms; classic `phi` is 2.34 ms.

- **No theme costs more than its region's classic scene.** Most cost less.
- The worst single drag frame was 31 ms (`nyhd` henge, desktop). That is in line with classic `nyhd` (30.7 ms) and comes from id-raster rebuilds, not from the themes.
- The 120 Hz concern does not apply here. Ambient frames are timer-paced (`AMBIENT_MS = 110`, or 400 ms after 30 s idle or under reduced motion), so 120 Hz panels do not repaint the scene at 120 fps. Only drags and tweens run at vsync, and there the deco cost is ≤ 1.8 ms of a 8.3 ms budget on this VM. On an A15 or newer iPhone that should be comparable or better. Not verified on a real device; measure with Safari Web Inspector before shipping.

### 3.2 Render loop and battery (pass)
- The loop is unchanged (app.js:1737-1795). It still sleeps between ambient frames (about 11 paints/s, ~1-2% of one core), drops to 2.5 paints/s after 30 s idle, and stops entirely behind dim overlays or when the page is hidden.
- The themes do not add an always-on rAF. `retheme()` calls `wake()` once. Battery cost is the same as with classic scenes.

### 3.3 Reduced motion (S2, pre-existing but now amplified)
- Under `reduced_motion='reduce'`, I compared canvas hashes 900 ms apart.
- Still: all World and US themes, plus classic `nyhd`, `phi`, `php` and `mnl`.
- **Changing:** every NY, NYC and Philippines/Manila non-classic theme, and classic `ny`/`nyc`/`nysub`.
- `still.py` shows the changed pixels are **only water** (ids −1), toggling between `oc[0]` and `oc[1]`. The source is `paint()`'s sparkle term `ft = t / 350 | 0` (app.js:387), which ignores `REDUCED`. The classic Philippine and Manila scenes repaint all of their water, which hides the sparkle; the new themes use base water, which shows it.
- The theme scenes themselves do honour `still()`: frozen `T = 4000`, `tt = 0`, no fireworks.
- **Fix (one line):** `ft = REDUCED ? 0 : t / 350 | 0`.

### 3.4 Allocations and caches (S3)
- Per-frame allocations in hot loops:
  - `parol()`: `col.map(v => v * .45)` once per outline pixel. That is 36 edge pixels × up to 4 lanterns, about 144 arrays per frame (art.js:1015). Precompute the dark colour per `PAROL_C` entry.
  - Array literals inside pixel loops: `[255,50,40]` per beacon pixel in `skyline()`; `[255,244,214]` per star pixel in `parol`; `[220,226,255]` in `mnlnight`; the fireworks colours. Hoist them to constants.
  - `s.sp.forEach` creates a new closure and a `used` array every frame.
  - None of this is measurable at these buffer sizes, but it adds GC churn on older devices.
- Cache invalidation on switch is correct:
  - `resolve` caches one palette per game and theme, and rebuilds it if the base `TH` object changes (`_base`).
  - `retheme()` drops `LC` and `miniBase` and marks labels and the minimap dirty. The minimap was redrawn in all 4 NYC themes (`#mini` stayed visible at 192 px).
  - Art state is keyed per scene, so switching back reuses that scene's distance field, skyline and so on.
- Memory: each scene keeps its own `df` / `idc` / `om` / `wood` buffers. That is about 0.3-0.5 MB per visited scene, so roughly 10-15 MB if a user cycles through all 25. Acceptable. Optionally evict the buffers of scenes whose region is not on screen.
- `retheme()` cost: one palette merge plus a repaint. The new paint arrived within one frame of each button tap (25-80 ms measured end to end, mostly harness tap latency). It feels instant.

---

## 4. Correctness and "never reveal answers"

- **JS errors:** none, at 390x844 (all 10 games × every theme, card button, play button) and at 1280x800 (import, Learn, Settings). Offline: every non-file request was aborted, and nothing in the themes needs the network.
- **The answer rule holds:** a wrapper diffed `d` before and after every `deco()` call across 35 game×theme combinations (~600 frames). It found **0 changed pixels on playable places** (`ids ≥ 0 && req`) and **0 on the globe rim**. Decorations only touch water, space and context land (`pxA`). The palettes are checked separately by `tools/check_themes.py`.
- **Transit art glitch (S3):** `KM_ART[th.arts ? th.arts[artKey] : artKey]` (app.js:407). When a themed palette is active and `artKey` names a game the theme has no entry for, the lookup is `KM_ART[undefined]`, so the frame falls back to the plain dots/stars. This happens during the quiet `preview('world', …, true)` fly-through at app.js:1018, while `th` is still the departing region's theme. **Fix:** `KM_ART[(th.arts && th.arts[artKey]) || artKey]`.
- **Race (S3):** `T.cycle` uses `P.key`. During `goTo()` the card already shows the next game (`renderCard(k)`) while `P.key` is still the old one, so a tap on `#cthm` mid-transition themes the wrong region. Ignore taps while `busy` (expose it through `KM_HOST`).

### 4.1 Movers that should use main's new helpers (S2)
Main's uncommitted `art.js` adds:
- `pxAny` / `blitAny`: fliers draw over land too.
- `fits`: the whole sprite on water, with a 1 px coast margin.
- `routeFits`: a geographic route shown only if every sample fits at the current view.
- `lane` and `sail`: the longest open-water run near a given row, with back-and-forth motion.

Note that `onWater` relies on `C.D`, which **only `dist()` sets**. A scene that uses `fits` / `lane` must call `dist(s)` first. That applies to `july`, `desk`, `subsnow` and `hdsnow` if they gain movers.

| scene (art.js line) | mover | current behaviour | change to |
|---|---|---|---|
| `nysummer` (912) | 7 sailboats at fixed lon/lat, wobbling ±4 px | `blit` clips them pixel by pixel; the only check is `D ≥ 12` at the anchor, so at some zooms a sail is cut by the shore | `fits(SAIL, x-2, y-5)` per frame, or `routeFits` over the wobble extremes |
| `nycday` (964) | Staten Island ferry interpolated on a route | `blit` clipped, so it slides "under" land at some zooms | `routeFits(s,'ferry','nyc',FERRY,[…samples…],-6,-4)`, the same pattern as main's classic ferry |
| `hdday` (980) | steamer crossing at `y = H-32` | ignores the coastline and `c.bottom`; on phones the row is under the answer dock (dock ≈ 66 buffer px) and elsewhere it is clipped by land | `lane(s,'steamer',STEAMER, H*.8, top, H-bottom)` + `sail()` |
| `mnlnight` (1074) | 4 ships at fixed points | `blit` at 0.55 alpha, clipped | skip unless `fits(SHIP,X,Y)` |
| `birds()` (805), used by `park`, `nysummer`, `nycday`, `hdday`, `subday`, `mnldawn` | gulls, egrets, park birds | `blit`, so they disappear in mid-flight over land | `blitAny`, matching main's "fliers fly over everything" policy (they are 5x2-3 px and move, so they reveal nothing) |
| `fireworks()` (854) | bursts up to 16 px | only the centre is tested for water or space; `px` clips the rest, giving half-bursts along coasts | test `D[i] ≥ 3*(R+2)` (openSpot-style) before launching; keep `px` so a burst never covers a state |
| `nychenge` / `hdhenge` / `subhenge` (`hengeSun` 960, `hengeGlow`) | the setting sun and horizon glow, at the bottom row | ignore `c.bottom`; on a phone in play mode the sun (`cy = H - 0.6r`) is entirely under the dock, so the theme's signature element is invisible | anchor at `H - c.bottom` (as `aurora` already does with `bot`) |
| `parol`, `park` sun, `alitaptap` moon, `mnldawn` sun | static | `openSpot` with clearance and top/bottom/right margins | already fine |

---

## 5. Merge risk (themes → main)

I simulated the merge with `git merge --no-commit` on a clone of main @ 3c4a863, with main's uncommitted `art.js` committed first.

| file | result | resolution |
|---|---|---|
| `web/css/app.css` | **conflict** at the end of the file: main's `#psearch` / `.prow` / `.htag` block against the `.th*` block | keep both blocks |
| `web/js/app.js` | **conflict** at the `?dbg` hook: main added `window.__kmOpen` to the same line, and themes inserted `retheme()` / `KM_HOST` before it | keep `retheme` + `KM_HOST`, then main's version of the dbg line (with `__kmOpen`) |
| `web/js/art.js` | auto-merged cleanly: main's helpers are near the top, the themes append at the end, and every shared name (`FERRY`, `STEAMER`, `SHIP*`, `BIRD`, `LAMP`, `buildSkyline`, `skyVis`, `shoreLights`, `starfield`, `globeOcean`, `graticule`, `openMask`) still exists | none, but see §4.1. Main's `dist()` now sets `C.D`, which is harmless to the themes |
| `web/index.html` | auto-merged | none |

Semantic checks on the merged tree:
- No new direct `TH[k]` reads in main's new code; it uses CSS variables that the theme already sets.
- `#psearch` and `#places` are protected from T.
- Main's `.htag` name tag uses fixed colours (`#0b0f18`/`#fff`). That is fine on every theme, but it will not follow the theme accent; that is a choice, not a bug.

---

## 6. Code quality notes (S3)
- `themes.js` is compact and well commented. `clean` / `current` / `resolve` / `next` are pure and easy to test. Consider a tiny unit test for `clean()` against damaged inputs in `tools/`.
- `swatch()` hard-codes the world's biome green `[98,146,82]` (themes.js:146). Read it from the engine instead (`BIOME`), or pass it in through `KM_HOST`.
- `theme()` keeps a fallback regex for `hotwhite` (app.js:108). Moving `hw` into each base `TH` entry would remove the duplication.
- `KM_HOST.thFor` builds `{ [group]: id }` on every Settings render. That is fine, but resolving through the cache key would avoid a merge per swatch on the first open.
- The docs (`docs/themes.md` §Choosing a theme) promise that "T works whenever there is nothing to type into". That includes a play map with nothing selected, which is exactly the S1 case in §1.3. Update the docs when the behaviour changes.
