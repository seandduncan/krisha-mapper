# Baguio themes + subway recolour, round 1: UX, performance, code quality

Reviewer: independent (round 1). Branch `bthemes` @ 58dfe0e; main @ 5a3dfce.
Scripts and raw output are in `/home/claude/km-bth-review/`:

| script | what it checks |
|---|---|
| `vt/run.py` (copied from the framework suite) | motion suite: pan, fastpan, release, zoomtrip, history, guard, errors; bag + nysub, every theme, phone + desktop (`out_m1.log`, `out/m1/`) |
| `bagui.py` | header palette button at 4 viewports (home/play/Learn), click cycling, toast, tooltip, Settings list and arrows, T / Alt+T, reload, export/import round trip, fly-over into Baguio and a queued click while leaving it |
| `sanit.py` | damaged `theme` values in a fresh save |
| `perf.py` | every game × theme: JS errors (play + Learn), whole-frame cost idle and dragging, deco cost, heap growth over 3 drags (`perf_phone_bag.out`, `perf_desk_all.out`) |
| `spikes.py`, `spikes_main.py`, `gc.py` | scene (deco) cost per frame, 3 × 120-frame drags, phone and desktop, z = 1 and 2, 1× and 4× CPU throttle; the same on main for comparison |
| `prof.py` | CPU profile of the Baguio scenes while panning |
| `sleep_rm.py` | the render loop sleeps; reduced motion keeps every bag / nysub / nyc theme still |
| `mem.py` | heap after GC across 48 drags, 40 zoom trips and 40 theme clicks |

Every run loads `file:///home/claude/km-bth/web/index.html?dbg` in headless Chromium, aborts every non-file request, and seeds `km:save {"tip":true,"hello":true,"cur":…}`.
Severity: **S1** must fix before shipping. **S2** should fix. **S3** nice to have.

## Verdict: **SHIP**. No S1 issues; two S2 performance items are worth fixing

All functional checks pass: 29/29 UI checks, 100/100 motion checks, 0 JS errors in all 11 games × every theme, and memory stays flat.
`check_themes.py` reports 0 failing themes, `sw.js` is current, and the merge with main is trivial.

The scene costs are inside the 1.5 ms median budget on this VM, except Manhattanhenge on the subway map, which matches the cost of the existing nyc henge scene. The tails are long, though. The fixes below are cheap.

---

## 1. Theme switching, persistence, sanitize (`bagui.py`, `sanit.py`): all pass

| check | result |
|---|---|
| Header palette button on Baguio | Shown and hit-testable on home, play and Learn at 390×844, 844×390 and 1280×800. At 320×568 it is hidden in play only, the same rule as other regions. |
| Click cycling | `classic → bloom → fog → lights → classic`. Toast "Theme: Panagbenga (2 of 4)". The tooltip names the theme. `--bg` differs for all 4 themes (`#0b1611 #10150a #0b1012 #05081a`). |
| Settings | Region "Baguio", 4 options in order, one `tabIndex=0`. ArrowDown moves the choice and the focus. |
| Keys | Home: `t` and Alt+T cycle. Play: typing "trancoville" leaves the theme unchanged, and Alt+T cycles. |
| Persistence | Survives a reload, and `localStorage` holds `theme.bag`. |
| Export / import | Export holds `{"bag":"lights","nyc":"snow"}`. Importing `{"bag":"fog","nyc":"nope","phi":"classic","bogus":"x","mnl":5}` becomes `{"bag":"fog"}`, and the CSS and tooltip follow at once. An import followed by a reload keeps the theme. |
| Sanitize (fresh save) | `"bloom "`, `"BLOOM"`, `["fog"]`, `"toString"` and `"classic"` are dropped. `toString` / `constructor` / `__proto__` keys are dropped, and so are a string or `null` theme. No errors. |
| Fly-over | Going mnl → bag shows the button on arrival ("City of Pines (1 of 4)"). A click queued while flying away from bag is applied to mnl on arrival (`{"mnl":"dawn"}`). No errors. |

## 2. Motion (framework suite, run independently)

Run: `vt/run.py --games bag,nysub --suites motion,errors --themes --motion pan,fastpan,release,zoomtrip,history`, phone + desktop. Result: **100 pass, 0 fail**.

- bag, every theme: pan and fastpan have 0 unexplained px, release passes, and the guard is 0.
- bag zoomtrip: 44 px on the phone and 4 px on the desktop differ after zooming in and back. That is identical for classic and the 3 new themes, so it comes from the engine and not the scenes. None of those pixels are where the map itself is equal.
- bag history: 0 px.
- nysub day / henge / snow: every check passes (zoomtrip 2–4 px, history 2–6 px).

**No jumps while panning or zooming.**

## 3. Performance

Phone: 390×844 at dpr 3 (buffer 195×382). Desktop: 1440×900 at dpr 2 (buffer 360×200). The VM has 2 vCPUs and software rendering, so tails are noisy. The medians repeat across runs.

### 3.1 Scene (deco) cost while panning, ms: median / p95 across three runs

| scene | phone z=1 | phone z=2 | desktop z=1 | phone z=2, 4× throttle | main / reference |
|---|---|---|---|---|---|
| bag classic | 0.1 / 0.2–2.7 | 0.1 / 0.3–0.5 | 0.1 / 0.3 | 0.2–0.8 / 1.4–2.8 | — |
| **bagbloom** | 0.6 / 2.8–3.9 | 0.4–0.6 / 1.0–3.3 | 0.5 / 5.6–8.5 | 2.6 / 6.3–9.5 | — |
| **bagfog** | 0.8 / 1.5–5.3 | 0.7–0.8 / 3.7–6.1 | 0.7–0.8 / 4.8–11.3 | 3.3–3.7 / 6.5–11.1 | — |
| **baglights** | 1.0 / 5.4–6.5 | 1.0–1.2 / 4.2–5.3 | 0.8–0.9 / 7.6–8.6 | **5.5–6.1** / 10.7–12.7 | — |
| subday | 0.8–0.9 / 3.1–5.1 | 0.8 / 3.3–3.5 | 0.7 / 4.5–10.9 | — | main 0.8 |
| **subhenge** | **2.0–2.3** / 6.1–13.1 | 1.5–1.9 / 5.3–6.5 | 1.7–1.8 / 6.9–11.1 | **7.7–8.9** / 15.6–24.1 | main 1.2–1.4; nyc henge 1.6–2.3 |
| subsnow | 0.9–1.0 / 4.5–5.3 | 0.7–0.9 / 3.2–4.7 | 0.8–0.9 / 4.0–6.3 | 4.3–4.4 / 6.2–13.8 | main 0.1–0.2 |

### 3.2 Whole frame and other measurements

**Whole frame while dragging, phone (`perf.py`), avg / p95 ms, frames over 8.33 ms:**

| scene | avg | p95 | frames over 8.33 ms |
|---|---|---|---|
| bag classic | 2.62 | 4.7 | 1/119 |
| bloom | 1.74 | 2.1 | 0/119 |
| fog | 3.02 | 5.7 | 3/119 |
| lights | 4.29 | 10.7 | 8/119 |
| nysub classic | 4.3 | 9.1 | 7/119 |
| nysub day | 3.29 | 7.5 | 5/119 |
| nysub henge | 5.11 | 12.6 | 14/119 |
| nysub snow | 4.34 | 8.7 | 6/119 |

Every new scene fits the 8.33 ms 120 Hz frame at the median. Lights and subway henge have the longest tails.

**One-off placement cost (`KM_SCENE.stats.placeMs`):**
- Subway Harbor Day: **55–156 ms** the first time it is chosen in a session. The cause is `ferryItem` → `fitLevel`, which rasterises finer mask levels because the ferry route only fits when zoomed in. The same call costs 0.8–2 ms on nyc.
- subhenge: 18–34 ms (132 ms throttled).
- Lights: 0.8–6.7 ms.
- Bloom: 1.4–10 ms.

**CPU profile while panning:**
- Lights: `cityDist` is 2.1 % of samples and the inlined fields are 3.3 %, the largest scene items.
- Fog: `sky` is 2.1 % and `blend` 1.5 %.
- Bloom: `fields` is 0.8 %.

**Memory (`mem.py`, heap after GC):** 14.39 → 15.17 MB over 12 drags × 4 themes and 40 zoom trips, then 15.33 / 15.32 MB after 20 / 40 theme clicks. Flat. Heap growth over 3 drags was ≤ 0.41 MB in every game × theme.

**Render loop (`sleep_rm.py`):**
- Lights active idle: 10 paint calls/s (the 110 ms ambient nap).
- After 30 s idle: 4.5/s.
- Behind the pause overlay: 0. With the page hidden: 0.
- With Settings open: 0 paints, but one forced repaint shows Fog Season behind the sheet when it is chosen.

**Reduced motion:** the canvas stays the same over 1.3 s for every bag, nysub and nyc theme, on home and in play.

### 3.3 Performance findings

- **S2 Lights cost (`art.js:1109-1117`, `1220-1236`).** `cityDist` redoes a full-screen bilinear pass on every raster version, which means every pan frame. It also allocates two Float32Arrays per frame (`art.js:1112`).
  - A pan is an exact integer shift (`mox`/`moy`), so shift the cached `cd` buffer and fill only the new strip. Or sample the grid per 2×2 map block, as fog does.
  - Keep `gx`/`gy` in `cache`.
  - In the glow loop, test `cf[ids[i]]` before reading `RD`, so dark city pixels are skipped first.
  - Expect the median to drop to about 0.5 ms and the 4× throttle cost from about 6 ms to about 3 ms.
- **S2 One-off stall when choosing subway Harbor Day (`art.js:931`, `ferryItem` → `scene.js:182 fitLevel`).** It takes 55–156 ms, or several frames at 120 Hz, right after the tap. Two fixes:
  - Give `ferryItem` a known `kmin` for nysub. The route fits only at a fixed level, so this can be a data constant, checked once by a test.
  - Or start `fitLevel` from `G.kH`'s level instead of `lFloor`, because coarser levels can never fit when nyc's level already fails.
- **S3 Bloom rebuilds its "static" lists every pan frame (`art.js:1165-1177`).** `cache.bv !== c.rv` is true on every pan frame. The rebuild grows JS arrays with `push`, then copies them with `Int32Array.from`. The median is still only 0.5 ms. Reusing a preallocated Int32Array, or skipping the per-pixel list and blending in the same pass, would remove the allocation and the copy.
- **S3 subsnow adds about 0.7 ms per frame over main, and subhenge about 0.6 ms.** subhenge's extra cost comes from `reach: 12`, which doubles the pad, and from the sun. Reach 12 is consistent with nychenge, which costs the same, so this is acceptable. Note it in the framework doc's cost table.

## 4. Code quality

### 4.1 The `kc` hook (`app.js:445-446`, call sites `449`, `463`, `1017`)

- **Does it affect other games? No.** `kc` is defined only in `per.nysub` (`themes.js:63,72,79`). `resolve()` merges `per[k]` only for that game (`themes.js:147-155`), so nyc and nyhd themes have no `kc`.
- **The data.** Among nyc/nyhd features, only nysub features have both `kind` and `col` (boro 5, park 48, cemetery 14, airport 2, outside 8). nyc/nyhd parks have `kind` but no `col`, so the `if (f.col)` guard in `colorOf`/`featColors` keeps them on `th.ctx`.
- **Classic nysub** has no `kc` and falls back to the data colours. That is unchanged.
- **S3 minimap inconsistency (`app.js:1017`).** The minimap calls `fcol(f) || th.ctx` without the `f.col` guard. If a future theme put `kc` in `all` (for example a park colour for every NYC map), nyc/nyhd parks would be recoloured in the minimap but not on the map. Use `f.col ? fcol(f) : th.ctx` there, or make `fcol` return `undefined` when `!f.col`.
- **S3 `th.kc[f.kind]` uses a normal object.** Kinds come from fixed data, so this is safe today. A kind named `constructor` would return a function. `Object.hasOwn(th.kc, f.kind)` or null-prototype objects (as `GROUPS` already uses) would make it robust.
- **S3 `check_themes.py:115` hard-codes the data's default colours.** `O0`, `P0` and the boro colour `[243,238,224]` are copied from `maps/nysub.js`. They match today, but they go stale silently if the data changes. Read them from the dump instead. `kc.cemetery` and `kc.airport` are not checked against anything (boroughs or sea); add the same `~boroughs` rule as for parks.

### 4.2 Scenes (`art.js:931-941`, `1079-1237`)

- Map-fixed design is right:
  - `cityGrid` comes from a mask level once per layout.
  - Hamlets use 18-home-px cells.
  - Fog and bloom drifts are computed per 2×2 map block.
  - `still()` freezes fog drift and twinkle.
  
  The motion suite confirms this. Indices are bounds-safe: `GLOWB` index is 0–3 for r < 9, `LITB` index is 0–3 for r < 12, and `HLX` index is 0/1.
- **S3 dead code.** `isCtxId` (`art.js:1119`) is unused, because `ctxFlags` replaced it. Remove it.
- **S3 Uint8 saturation.** The chamfer saturates at 255, which is about 170–340 home px. That is harmless because everything beyond 12 px is the "hamlet" regime, but a one-line comment would help the next reader.
- **S3 state on `G`.** `cityGrid` stores its result on `U.st()` (the scene's `G`), and `fields` returns early if `cg` is missing. That is fine because `place` always runs before `fields` in `runFlat`. If scenes ever run on the globe path, `cg` would never be set and the lights would silently vanish. Acceptable; say so in a comment.
- `hengeSun(P, inside)` only adds a parameter. nychenge calls it unchanged, so nyc is not affected.
- `subsnow` floes read `dAt` ≥ 12. With `reach: 6` the clamp is 21, so this is valid.

### 4.3 UX details

- **S3 Settings swatch on Baguio (`themes.js:164`).** The first chip is `th.oc[1]` ("sea"), but Baguio has no water. For Hillside Lights the chip is navy, which happens to read as night, but for Panagbenga and Fog it is a blue that never appears on the map. For `bag`, use `th.ctx` (the surrounding towns, which fill much of the screen). The subway map has the same problem: its swatches show `sol` colours the subway layer never uses. Swatches from `kc.outside` and `kc.park` would be more truthful there.

## 5. Service worker (`web/sw.js`)

- `python3 pipeline/make_sw.py --check` reports "sw.js is current" (`km-83569244f427`, 46 files).
- Regenerating it in the merge copy gives no diff.
- No new files were added, so the file list is unchanged and only the version hash moves. That is correct: the new cache is filled on install, and the old one is deleted on activate.

## 6. Trial merge of main

`cp -r /home/claude/km-bth /tmp/bth-merge && git pull --no-rebase /home/claude/krisha-mapper main` reports **"Already up to date"**.

Main (5a3dfce) is an ancestor of `bthemes`, so there are no conflicts, and merging `bthemes` into main is a fast-forward.

## 7. Summary of fixes

| sev | where | fix |
|---|---|---|
| S2 | `art.js:1109-1117`, `1220-1236` | Lights: shift or cache `cityDist` across pans, or compute it per 2×2 block; reuse `gx`/`gy`; test `cf[ids[i]]` first in the glow loop |
| S2 | `art.js:931`, `scene.js:182` | Subway Harbor Day: avoid the 55–156 ms `fitLevel` search on first choice (data `kmin`, or start the search at the home level) |
| S3 | `art.js:1165-1177` | Bloom: no per-frame `push` + `from` |
| S3 | `app.js:1017` | Minimap: guard `fcol` with `f.col`, as the other two call sites do |
| S3 | `app.js:446` | `kc` lookup: own-property only |
| S3 | `tools/check_themes.py:115` | Read the default kind colours from data; check `cemetery` and `airport` |
| S3 | `themes.js:164` | Swatch for bag (no sea) and nysub (kc colours) |
| S3 | `art.js:1119` | Remove the unused `isCtxId` |
