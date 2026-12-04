# Theme system review, round 2: UX, performance, code quality, robustness

Reviewer: independent (round 2). Branch `themes` @ c5f283c. Main @ a18ca48 (Baguio card fixes).
Test scripts and raw output are in `/home/claude/km-themes-review2/`:

| script | what it checks |
|---|---|
| `hdr.py` | header fit, tooltip and click cycling at 8 viewports × 4 games × home/play/Learn |
| `keys.py`, `keys2.py` | T and Alt/Option+T rules, Settings keyboard handling, dialogs, import/export, sanitize, fly-over |
| `proto.py` | damaged-save crash (§3.1) |
| `perf.py` | frame cost, deco cost, allocations (CDP sampling heap profiler) and JS errors, per game × theme |
| `spikes.py` | repeated drags, to tell real deco spikes from VM noise |
| `sleep_rm.py` | whether the loop sleeps, plus reduced-motion stillness for every game × theme |
| `rm_main.py`, `land.py`, `land_main.py` | comparisons with main |
| `smoke_merged.py` | the trial merge |

Every run loads `file://…/web/index.html?dbg` in headless Chromium, aborts every non-file request, seeds `km:save {"tip":true,"hello":true,"cur":…}` and clicks `#cplay`.
Severity: **S1** must fix before shipping. **S2** should fix. **S3** nice to have.

## Verdict: **SHIP**, after the one-line fix in §3.1 (S2)

All round-1 S1 and S2 items are fixed and verified. The merge with main is clean, and every check still passes on the merged tree.
I found no S1 issues.

One new robustness bug should be fixed before shipping (§3.1, one line). A save whose theme map contains keys like `toString` or `constructor` crashes the app at load. The trigger is very unlikely, but in the iOS app the only recovery would be a reinstall.

Everything else below is S3 polish.

---

## 1. Round-1 items: verification

| Round-1 item | Status | Evidence |
|---|---|---|
| S1 landscape phones lose zoom-in | **Fixed** | At 844×390, `#zin` top is 88 and the header bottom is 81. The hit test at the centre of `#zin` returns `zin` for nyc, usa and bag (`land.py`). See §4.1 for a separate problem at 568×320 that is pre-existing on main. |
| S1 typing "t…" switches theme | **Fixed** | Play, nothing selected: typing `texas tennessee` leaves the theme unchanged. Play, with a place selected: `tt` goes into the answer and the theme is unchanged. After a right answer, `tennessee` is typed into the next place's answer and the theme is unchanged. |
| S1 import does not retheme | **Fixed** | `--bg` / `meta theme-color` changed `#1b1410 → #0f1d1c` at once. The Settings check mark moves to `park` and the header tooltip says "Park Poster (3 of 3)". The choice survives a reload. |
| S2 movers clipped / hidden | Not re-audited here (visual/culture reviewers). | No JS errors in any scene. Deco cost is in §2. |
| S2 half-moon icon | **Fixed** | Now a pixel palette in the header (see §1.1). |
| S2 Settings focus and radios | **Fixed** | Arrow keys move both focus and the choice, and wrap: `park → classic → july → classic …`. There is exactly one `tabIndex=0` at each step. Enter keeps focus on the option. Tab leaves the group in one stop (to `#sspell`). |
| S2 reduced-motion water | **Fixed** for every theme | The canvas does not change over 1.3 s for every theme scene × home/play under `reduced_motion=reduce`. The only changes are on classic scenes and are pre-existing on main (§4.2). |
| S3 art lookup fallback, `busy` race, swatch biome, allocations, toast names the region | **Fixed** | See §1.3, §2.3 and §1.1. |

### 1.1 Header palette button (`index.html:20`, `app.css:410-419`, `themes.js:171-186`)

Fit (`hdr.py`, timer on, nyhd/usc/bag/world, home/play/Learn). Columns: whether the button is shown on home / play / Learn, and the title width in px on home / play.

| viewport | home | play | Learn | title px (home / play) | overlaps | cut-off text | off screen |
|---|---|---|---|---|---|---|---|
| 320×568 | ✓ | hidden | hidden | 134 / 134 | none | none | none |
| 360×640 | ✓ | hidden | hidden | 174 / 174 | none | none | none |
| 375×667 | ✓ | ✓ | ✓ | 189 / 135 | none | none | none |
| 390×844 | ✓ | ✓ | ✓ | 204 / 150 | none | none | none |
| 568×320 | ✓ | ✓ | ✓ | 382 / 328 | none | none | none |
| 844×390 | ✓ | ✓ | ✓ | 658 / 604 | none | none | none |
| 1280×800 | ✓ (55 px, `--ui` 1.25) | ✓ | ✓ | 1047 / 980 | none | none | none |
| 2560×1440 | ✓ (66 px) | ✓ | ✓ | 2281 / 2200 | none | none | none |

- Baguio hides the button everywhere, as intended.
- Click cycling: 5 clicks on nyhd went `day → henge → snow → classic → day`. The toast reads "Theme for New York City maps: Harbor Day (2 of 4)".
- Tooltip, desktop:
  - Hidden before hover. Visible on hover and on `:focus-visible`.
  - Fully inside the viewport at 1280 and 2560 wide.
  - Text: "Theme: Harbor Day (2 of 4) / Click for the next one. Keys: T when not typing (…), Alt+T at any time."
- Tooltip, touch: it stays hidden after a tap. It is gated by `(hover:hover) and (pointer:fine)`, so there is no sticky-hover problem on iOS.

**Is hiding it in a game at ≤ 360 px acceptable? Yes.**
- Every iPhone that runs a current iOS is at least 375 CSS px wide (SE 2/3, 12/13 mini). So in the iOS app the rule never fires. It only affects small Android phones and the 1st-gen SE in a browser.
- At those sizes, Settings (the gear) stays in the header, and the theme list is the first block in Settings.
- **S3, two small fixes:**
  - The rule also hides the button in **Learn**, where the header has room. Learn hides Pause, and the title is 188 px, wider than the home screen's 134 px that already fits the button. Change `app.css:419` to `#main.playing:not(.learning) #hthm{display:none}`. Learn is also one of the places where bare T works, so the button belongs there.
  - On touch, the Settings tip says "the palette button at the top switches themes too" (`themes.js:146`), but on those narrow phones it is not there during a game. Harmless.

### 1.2 Keyboard (`themes.js:188-197`, `app.js:1705`)

`keys.py` (38/38 pass):
- **Bare T switches** on home, in Learn, and on a finished map (`answering()=false`).
- **Bare T is ignored:**
  - Shift+T and held-key repeat.
  - In play, both with and without a selection.
  - In Settings opened over a game, with focus on a theme option.
- **Alt+T works everywhere:**
  - Home.
  - Play while an answer is being typed. The answer `"Tt"` is unchanged.
  - Settings (the check mark follows).
- **Alt+T is blocked:**
  - In the Pause dialog.
  - In Learn's Find-a-place search (`tioga` typed, theme unchanged).
- **macOS Option+T:** a synthetic `key:'†', code:'KeyT', altKey` switches the theme, is `preventDefault`ed, and no "†" reaches the answer.
- **Other layouts:** Dvorak `t` (on `code:KeyK`) switches; `y` on `code:KeyT` does not.
- **Baguio:** T and Alt+T do nothing and raise no errors.
- **Docs:** the `docs/themes.md` §Choosing a theme now matches the behaviour.

### 1.3 Fly-over between games (`themes.js:154`, `app.js:965`, `app.js:1009-1041`)

- During `goTo`, `KM_HOST.busy()` is true. Header clicks and T are ignored (theme stays `{}`). Measured going usc → ny and mnl → bag → mnl.
- Theme colours switch correctly in each leg. For example, mnl→bag passes through `world` (`#050a14`) and arrives at Baguio's `#0b1611`. No JS errors.
- **S3:**
  - While flying, the header button still shows the departing region. The card already says "New York State", but the tooltip says "Road Atlas (1 of 3)". This is because `renderCard(k)` calls `KM_THEMES.sync()`, which reads `P.key`.
  - A tap during the flight is dropped silently.
  - Fix: let `T.sync`/`cycle` take the card's key: pass `k` from `renderCard(k)` into `sync(k)`, and queue the cycle until `busy` clears, the way `pendGo` already works. Alternatively, add `aria-disabled` and dim the button while busy.

### 1.4 Settings list (`themes.js:156-185`)

- The list is built once per region and focus stays put (verified).
- **S3 – clicking a theme in Settings fires the toast** (`themes.js:180`, `set(b.dataset.id)` without `quiet`). On a phone the toast covers the lower part of the Settings sheet (rows "Sounds" / "Back up your progress") for about 2 s. See `shots/settings_preview.png`. The arrow-key path is already quiet. Fix: `set(b.dataset.id, true)` for list clicks.
- **S3 – the map behind Settings is not repainted when you choose a theme.** `update()` returns before painting while any `.over.dim` is open (`app.js:1795`), and `#settings` is `.over.dim`. Choosing First Snow over a Henge map leaves the Henge colours visible around the sheet: the canvas hash is unchanged and there are 0 paints in 1.5 s. On desktop most of the map shows beside the centred sheet, so the "preview" looks broken until Settings is closed.
  - Fix: let a forced redraw through once. For example: `if (dim && !P.redraw) return moving ? 0 : -1`. `retheme()` already sets `P.redraw`.

---

## 2. Performance and battery

Environment: headless Chromium on a shared 2-vCPU VM, no throttling.
- Phone: 390×844 at DPR 3.
- Desktop: 1440×900 at DPR 2. The desktop run overlapped with another test, so it is noisier.
- 120 Hz budget = **8.33 ms**.
- Raw data: `perf_phone.out`, `perf_desk.out`, `spikes.py` output, `perf_phone_prof.out` (allocations).

### 2.1 Per scene (phone, clean run)

The `deco()` cost is the theme's own work; the rest of each frame is the engine (`paint`, `healRows`/`healSeams`, labels, minimap). Columns: idle paints/s, then the mean and maximum time of one `deco()` call during a drag, then the average app frame during a drag.

| scene | idle paints/s | `deco` mean ms | `deco` max ms | drag frame avg ms |
|---|---|---|---|---|
| world classic / aurora / desk | 10.7 / 11.7 / 9.6 | 0.25 / 0.67 / 1.24 | 7.7 / 12 / 16 | 5.4 / 4.9 / 4.2 |
| usa classic / july / park | ~10 | 3.51 / 1.49 / 2.64 | 41 / 26 / 192* | 13.8 / 7.9 / 8.1 |
| usc classic / july / park | ~10 | 1.80 / 0.98 / 0.66 | 14 / 7 / 7 | 5.4 / 4.1 / 4.1 |
| ny classic / snow / summer | ~11 | 1.33 / 2.81 / 1.18 | 17 / 110* / 10 | 9.3 / 10.7 / 10.0 |
| nyc classic / day / henge / snow | ~10.5 | 3.73 / 1.39 / 1.62 / 0.45 | 95 / 12 / 14 / 20 | 15.3 / 9.2 / 10.0 / 7.8 |
| nysub classic / day / henge / snow | ~11.5 | – / 0.85 / 0.83 / 0.15 | – / 5 / 9 / 2.5 | 13.1 / 7.7 / 9.5 / 8.4 |
| nyhd classic / day / henge / snow | ~10.5 | 1.35 / 1.20 / 0.28 / 0.20 | 9 / 15 / 2 / 15 | 8.9 / 9.1 / 6.4 / 7.2 |
| phi classic / parol / habagat | ~10.7 | 2.24 / 1.93 / 2.28 | 10 / 11 / 11 | 9.1 / 9.6 / 10.7 |
| php classic / parol / habagat | ~11.5 | 1.56 / 1.25 / 2.06 | 7 / 5 / 10 | 9.9 / 8.0 / 7.9 |
| mnl classic / dawn / night | ~11.5 | 1.57 / 0.53 / 0.27 | 19 / 1 / 6 | 5.8 / 4.2 / 4.6 |
| bag classic | 12 | 0.15 | 2 | 5.9 |

\* One-off spikes. `spikes.py` re-dragged each suspect scene 3×120 frames:

| scene | median ms | p95 ms | max ms |
|---|---|---|---|
| park | 0.4-0.5 | ≤ 3.2 | ≤ 17 |
| classic usa (for comparison) | 1.0 | 6.6-12.6 | 21-51 |
| nysnow | 1.3-1.4 | 4.5-6.1 | 15-24 |
| parol | 1.2 | 4.2-5.9 | 16-23 |
| classic phi (for comparison) | 1.9-2.0 | 5.3-18.5 | 19-126 |

The isolated spikes behave like VM scheduling noise or GC, not like a theme code path.

**Conclusions:**
- No theme scene costs more than its region's classic scene; most cost less.
- Theme `deco()` takes a median 0.15-2.8 ms of the 8.33 ms budget.
- Drag frames above 8.3 ms come from the engine's raster rebuild, and the classic scenes show them equally. That is main's existing cost and is not introduced by themes. It is worth profiling on a real device with Safari Web Inspector; on an A15+ the engine should fit.
- Idle and ambient frames are timer-paced, so a 120 Hz panel does not drive the scenes at 120 fps.

### 2.2 Loop sleeps (pass)

Measured with `sleep_rm.py`, on the nyc Henge scene:

| state | paints/s |
|---|---|
| ambient (just used) | 10 |
| after 30 s with no input | 4 |
| Pause overlay open | 0 |
| Settings open | 0 |
| page hidden | 0 |

Theme switching only calls `wake()`; there is no always-on rAF.

### 2.3 Allocations (pass)

- I ran the CDP sampling heap profiler at a 512 B sampling interval during 120 drag frames for every game × theme.
- **`art.js` allocates ≤ 0.07 KB per frame in every scene.** Most scenes show 0.00-0.02 KB, which is sampling noise from `dist()`, `unGeo` and `spot`.
- The only notable allocation is in `app.js:762 lblSig`: about 48 KB once per drag, on classic scenes too. That comes from the engine, not the themes.
- So the round-1 per-pixel array literals and closures are gone.

---

## 3. Persistence and robustness

### 3.1 S2 (fix before ship): a theme map with an Object.prototype key crashes the app at load

`themes.js:118`:

```js
for (const g of Object.keys(o)) if (GROUPS[g] && typeof o[g] === 'string' && o[g] !== 'classic' && ids(g).includes(o[g])) …
```

- For `g = "toString"`, `"constructor"` or `"hasOwnProperty"`, `GROUPS[g]` is the inherited function, so it is truthy. Then `ids(g)` runs `GROUPS[g].themes.map` on `undefined` and throws a TypeError.
- **On load** (`sanitize`, `app.js:47`): `km:save` with `theme:{"toString":"henge"}` throws `Cannot read properties of undefined (reading 'map')`. `KM_HOST` is never defined, and the app hangs on "loading the world…" (`proto.py`).
  - In the WKWebView app the user cannot clear storage, so the only recovery is reinstalling, which loses progress.
- **On import:** the same throw happens inside the `#sfile` change handler (`app.js:1651`). Storage stays intact, but the user gets no dialog and no toast, so the import silently does nothing.
- How it can be reached: hand-edited or damaged backups, or a future code path that writes such a key. That is unlikely, but the code's own comment promises "a damaged save never breaks the game".
- **Fix (one line):** `if (Object.hasOwn(GROUPS, g) && …)`. Do the same in `current()`/`groupOf()` (`GAME_GROUP[k]`), or build `GROUPS`/`GAME_GROUP` with `Object.create(null)`.
- Optionally, wrap `sanitize` in `try/catch` in the import handler so any failure shows "That file isn't a Krisha Mapper backup".

### 3.2 Other checks (pass)

**Sanitize results** (each seeded fresh):

| saved `theme` value | result |
|---|---|
| `"aurora"`, `["x"]`, `null` | dropped |
| `{world:5, usa:"nope", phi:"parol"}` | `{phi:"parol"}` |
| `{phi:"alitaptap"}` (the cut theme) | `{}`, falls back to Classic |
| `{nyc:"classic"}` | `{}` |
| `{"__proto__":{…}, nyc:"snow"}` | `{nyc:"snow"}`, no prototype pollution |

**Export/import round trip:**
- Export contains exactly `{nyc:henge, phi:parol, world:aurora}`.
- A re-import of an edited file containing `{usa:park, nyc:nope, world:classic, bogus:x, phi:5, mnl:night}` gave `{usa:park, mnl:night}`.
- It applied at once and survived a reload.

**Errors:** none in any game × theme. That covers all 11 games including Baguio, 31 game×theme combinations in total, at:
- phone and desktop (`perf.py`), in play and Learn;
- 390×844 and 1280×800 (`smoke_merged.py`), with header cycling on home and in play, Alt+T, T in Learn, and the carousel step.

---

## 4. Pre-existing issues on main (not caused by themes, FYI)

### 4.1 S2 (main): 568×320 landscape, Zoom-in under the header
On the 1st-gen SE in landscape, `#zin` top is 18 px and the header bottom is 81 px. The hit test at the centre of `+` returns **`pause`**. Main is identical (`land_main.py`). Apply the same `@media (max-height:340px)` treatment: hide `#zin` or cap the column with `top: calc(header + 6px)`.

### 4.2 S3 (main): small motion remains under reduced motion
These scenes still change pixels under `reduced_motion=reduce` within 1.3 s:

| scene | themes branch | main |
|---|---|---|
| home globe (clouds drift, `drift = t/90000`, `app.js:468`) | 514 px | 547 px |
| classic subway trains | 8-30 px | 479-638 px |

---

## 5. Trial merge of main into themes

```
cp -r km-themes /tmp/km-merge && git pull --no-rebase /home/claude/krisha-mapper main
Auto-merging web/css/app.css, web/index.html, web/js/app.js — Merge made by 'ort'. 7 files, +12 −8.
```

- **No conflicts.**
- Main's changes:
  - `#wabout` landmark line in the Wikipedia card. It uses `var(--gold)`, which themes never override, so it stays readable on every theme's dark card.
  - `openWiki` text.
  - `bag.js` landmark flags.
  - 3 pipeline files.
- After the merge:
  - `node --check` passes on all JS.
  - `tools/check_themes.py` reports **themes failing: 0**.
  - `pipeline/verify.py` passes for every level, including Baguio.
  - `smoke_merged.py` found **0 JS errors** across 11 games × all themes at 390×844 and 1280×800.
  - The Baguio landmark card (`__kmOpen('Fort del Pilar')`) opens without errors. It shows the offline text because the network was blocked, so `#wabout` stays hidden, which is correct offline.

---

## 6. Fix list

| # | Sev | Where | Fix |
|---|---|---|---|
| 1 | S2 | `themes.js:118` (+ `:109`, `:121`) | `Object.hasOwn(GROUPS, g)` / null-prototype maps; optional try/catch around `sanitize` on import (`app.js:1651`) |
| 2 | S3 | `app.js:1795` | let one forced redraw through under Settings, so the map behind previews the chosen theme |
| 3 | S3 | `themes.js:180` | Settings clicks: `set(id, true)` (no toast over the sheet) |
| 4 | S3 | `app.css:419` | `#main.playing:not(.learning) #hthm{display:none}` |
| 5 | S3 | `themes.js:154,171`, `app.js:965` | during the fly-over, sync the button to the card's game and queue the tap, or show it disabled |
| 6 | S2 (main) | `app.css` landscape block | 568×320 zoom column under the header |
