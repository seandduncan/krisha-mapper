# Baguio themes and subway themes: response to round 1

Branch `bthemes`. Reviews: `bag_round1_culture.md`, `bag_round1_visual.md`, `bag_round1_ux_perf_code.md`
(and the builder's `bag_selfcritique.md`). Every must-fix and should-fix item is listed with what was done. Where two
reviewers asked for the same thing, both requests are met.

During this revision the user added two requirements: **the Manhattanhenge theme must be the same on the
neighbourhoods and subway maps**, and then **the historic-districts themes must match the rest of the NYC games**.
So every NYC theme, the classic look included, is now one look on all three NYC maps (section 6). This changed
several subway items below for the better (the sun, gulls, notes) and is noted where it does.

Screenshots: `/home/claude/bthw/shots_r2/` (outside the repository). Side-by-side NYC sheets:
`nycside_{classic,day,henge,snow}_phone_{home,play}.png` and `nycside_*_desk_*.png`.

## 1. Panagbenga

| Item | Reviewer | Done |
|---|---|---|
| Note says wild sunflowers cover the hills in February (they bloom Oct to Jan, and are scarce now) | culture (must) | Note: "Baguio's flower festival (February into early March): the wild sunflower, its symbol; La Trinidad's flower farms; a float of flowers". The doc and code comment say the drifts stand for the symbol, not yellow hills. |
| Festival runs into early March | culture | In the note, the doc and the code comment. |
| Drifts read as yellow noise / pollen; brown dots look like dirt; thin them | culture, visual | The per-pixel drift is gone. A drift is now small whole sunflower heads (3 x 3, a brown centre, yellow petals) on a 4 px lattice of the map, close together in a drift's middle and thinning to its edge, drawn only where all five pixels are on the towns. No lone brown pixels. The threshold was raised so the drifts cover about half the area they did. |
| Hills read as a lawn; pine-country green, more pines | culture | Surrounding land (62,110,76), a deep pine green (was (118,170,84)); the scatter is now mostly tall Benguet pines (the new sprite, section 2) with a few big sunflowers. |
| Flower farms everywhere; weight to La Trinidad | culture | Farms are their own scatter; `avoid` (which now receives the feature under the item) keeps them in La Trinidad, with a rare plot (8 %) elsewhere. Source: La Trinidad supplies most of the country's cut flowers (Wikipedia). |
| Bed chips read as UI swatches | visual | Beds are two plots of one flower each, in rows with a dark soil row between (9 x 5), and only in La Trinidad, so there are far fewer. |
| Named colours dark (three below L* 33), bruised; protan navy~violet 5.0 | visual (must) | Rose red, plum, cobalt, teal, sky, tangerine: L* 39 to 66, none below 35. Orchid / violet was dropped because every lilac collided with blue or sky for protanopes or deuteranopes; plum (150,50,130) gives protan 14.9, deutan 13.7 against its nearest. |
| Blink weak; bright second phase; each blink fill ΔE ≥ 25 from every named colour | visual (must) | Blink dark slate-teal (41,74,79) ↔ lemon (226,240,96), outline near-black (22,20,40). Blink A~named 25.0, blink B~named 43.0; outline~named ≥ 25. The lemon is a colour no named place and no flower on the towns uses. |
| Float under the "Tuba" label, touching the panel, jammed at the edge; larger at the phone home view | visual (must), culture (optional) | `floatFrame` keeps 10 px clear of every place's label box (text from `KM_CTXLABEL`, so the box matches what is drawn) and of the home screen's arrows and their captions, 6 px inside the safe box (header, panel, zoom buttons), 3 px of towns all round, searched from the top right. On a phone's home screen it is drawn at twice the size (52 x 30). |
| Static lists rebuilt every pan frame (`push` + `Int32Array.from`) | UX S3 | Gone. Drift heads are kept per 64 px map tile and per scale, made once (a pan makes only the tiles that come in); farms and pines are scatter, whose tile lists are made once. |
| Settings swatch shows a sea Baguio does not have | UX S3 | For Baguio the first square is the surrounding towns. |

## 2. Fog Season

| Item | Reviewer | Done |
|---|---|---|
| The pine is a generic tiered "Christmas tree" | culture (must) | New `BENGUET` sprites: a tall bare trunk (3 to 4 px) under an irregular crown held high, two of the three mature variants flat-topped or lopsided, plus one young conical tree. Shared with Panagbenga (in a greener palette). |
| "in tiers" has no source | culture | Removed. The doc now cites what Wikipedia says: up to 30 to 35 m, a straight cylindrical trunk, branchlets horizontal to upcurved. |
| Fog is smooth gradients (off-style), stripe-like, too much, softens the city's edge | visual (must), culture | Four alpha steps (0.12 to 0.45), ordered-dithered with the Bayer matrix on the map's grid; banks are a noise of broken, overlapping lengths (two band systems at different angles, cut by a third), not diagonal stripes; about 27 to 32 % of the hills covered (was 40 to 50 %); capped at 0.45; within 8 home px of the city the fog thins to nothing (it reads the shared city-distance buffer), so the city's edge always sits on dark pines. |
| Selection phase B 20.0 from a named colour | visual | Phase B (93,22,106); named colours nudged (each ≤ 8); blink B~named 25.0. |
| Overlap with City of Pines | culture | Stated in the doc and the code: City of Pines has blossoms, puffs of morning mist and cone pines on mid-green; Fog Season is the wet season (dark rain-soaked teal, dense tall Benguet pines, dithered fog banks in the valleys, drizzle). Distinct in the checker (surrounding 26, land 13, named 14). |

## 3. Hillside Lights

**Source mismatch.** The culture reviewer's options were (a) a faint, even glow on the city that follows no barangay
border, or (b) reframing the theme as the view over the neighbouring valley. Chosen: **(a)**, because the only
source describes lights on Baguio City's own hills, and (b) would have needed a source tying the theme to the view of
La Trinidad from the city (none found). The barangays may not be drawn on, so the city's own lights are the city
itself: its unnamed land is a lamplit amber (176,130,100), one even colour, and its glow spills onto the hills along
its edge. The neighbouring towns get their own house lights, thickest in La Trinidad. The note is now "Nightfall: the
city aglow, house lights across the hills, thickest in La Trinidad".

Is it now Baguio-specific? Yes, as far as the sources go: the lit city on its hills (Lakad Pilipinas), the dense
valley town against its northern edge and the sparse mountain towns around (Wikipedia densities: La Trinidad about
2,041 per km², Tuba 166, Itogon 133). A replacement (the cool season, frost) was considered and rejected: no source
puts frost at Baguio itself.

| Item | Reviewer | Done |
|---|---|---|
| A starfield, not settlements; densest in La Trinidad | culture (must), visual | Background probability 0.012 in La Trinidad and 0.003 elsewhere (was 0.05); settlements on 13 (La Trinidad) or 19 home px cells, 58 % of La Trinidad's cells and 30 % elsewhere; near the city a carpet on the slopes, much denser in La Trinidad; near the city a house shows as a pair of windows. |
| Glow taupe, flat steps, dark gaps at the city edge | visual (must) | Glow (255,150,60) at 0.42 / 0.30 / 0.19 / 0.09 over 10 home px, ordered-dithered between steps. No lower cut-off: the first step starts on the border pixel, so no navy sliver is left. |
| Own UI colours (not Bay Lights) | culture | Pine-night blue-green: `#061210 #0c211e #25504a #ffc46a #ff9a5a`; label halo `#08181a`. |
| Land around L* 60; named stand clear in every vision type | visual | Land L* 58; named L* 48 to 91. land~named 22.1 normal, 21.0 protan, 17.5 deutan, 13.2 tritan (was 20.2 / 12.1 / 14.7 / 20.3). |
| Replace lilac (deutan 1.0 vs sky) | visual | Lilac replaced by cobalt (40,110,220), apart from sky by lightness. |
| Red and green "Christmas" lights | culture | Removed (the theme is any night, not December). |
| `cityDist` full pass every pan frame; two Float32Arrays per frame | UX S2 | Shift cache: after a pan (same scale) the buffer is shifted with `copyWithin` and only the new strips are computed; coordinate arrays kept in the cache; the glow loop tests the town first. A light just off the screen uses `cdAt()` so a pair of windows slides in whole. |
| Remove `isCtxId`; comment Uint8 saturation and the state on G | UX S3 | Done. |

## 4. Subway themes

| Item | Reviewer | Done |
|---|---|---|
| Manhattanhenge sun in the south-west (Lower Bay) | culture (must) | `subSun`: searched along bearings 280 to 318° from Midtown (AMNH: azimuth 299.1°), on water or on the land outside the city (New Jersey; not an answer), never on a borough, park, line or station; 8 px inside the safe box (clear of the header and zoom buttons), clear of labels and the home screen's arrows; glow only if nothing fits. Because of the user's requirement, the same search places the sun on all three NYC maps. |
| Sun jammed under the header on desktop | visual | 8 px clearance from the header and every edge of the safe box. |
| Outside land vs boroughs ΔE 11.0 (henge) | visual (must) | The NYC themes now share one outside colour (henge (180,154,138), the neighbourhoods map's); outside~boroughs 20+ on the subway map. The checker rule is now ≥ 15 for every subway theme. |
| Coral water weak under red / orange / brown lines | visual | The shared Manhattanhenge water is the neighbourhoods map's rose (186,104,100 / 160,84,94 / 128,64,84); the checker now requires every water shade ΔE ≥ 12 from every MTA line colour (read from `maps/nysub.js`), and it passes on all four subway themes. |
| Harbor Day outside land reads as one huge park; cemeteries as holes | visual | Neutral warm grey (176,178,168) for the land outside the city on all NYC maps; outside~parks 21.9, outside~cemeteries 17.4 (new rules ≥ 12). |
| First Snow floes read as snowfall | visual | Floes are 3 to 5 x 2 to 3 plates with clipped corners and a lit top edge, bluer and darker than snow (164,190,220 / 198,216,238), drawn whole or not at all, sparse (45 % of 11 px cells, away from shores). |
| "First Snow" vs river ice | culture | Kept sparse; the note says "a little ice on the rivers"; the doc cites NASA's January 2026 cold snap. |
| Settings notes untrue for the subway map ("sunlit towers", "warm windows") | culture, UX | Themes may now have `notes[game]`. After the NYC unification the subway map has the skyline (towers, windows) too, so one note is true on every NYC map; the notes were rewritten to say exactly what all three show ("the Staten Island Ferry when you zoom in"). |
| Gulls over land | culture | Gulls are now fliers circling over authored open-water spots of the harbour (Upper and Lower Bay, Jamaica Bay, the Hudson, the Narrows), each kept only if the circle and bird have 6 px of open water all round at the home view (`harbourGulls`), on every NYC map's Harbor Day. So 0 to 3 gulls show, depending on the map and screen (at the desktop home view the harbour is narrow, so there may be none). A search with `findOpen` found more spots but cost 15 to 45 ms of placement. |
| Harbor Day ferry: 55-156 ms stall on first use | UX S2 | `FERRY_L.nysub = 14`, a data constant; with `?dbg` the full search runs once and a mismatch is a console error (the `errors` suite fails on it). |
| Swatches from colours the subway map really draws | UX S3 | The subway swatch is water, boroughs, parks and outside land (the theme's `kc` over the data's colours). |

## 5. Code and checker

| Item | Done |
|---|---|
| Minimap `fcol` without the `f.col` guard; `kc` own-property lookup | `fcol()` reads `kc` with `hasOwnProperty`; colorOf, featColors and the minimap all use `fcol(f) \|\| th.ctx` (one rule). With the NYC unification `fcol` also maps kinds on the other two NYC maps (nta → boro, no kind / rural → outside). |
| `check_themes.py` hard-codes the subway colours | `dump_themes.js` reads the kind colours and line colours from `maps/nysub.js` (and which kinds each NYC map has); `distinct()` uses them. |
| No check of `kc.cemetery` / `kc.airport` | New subway rules: cemeteries~boroughs ≥ 8, airports~boroughs ≥ 5, outside~boroughs ≥ 15, outside~parks and outside~cemeteries ≥ 12, every kind~water ≥ 10, water~lines ≥ 12. On the neighbourhoods and districts maps the surrounding-land rules check every kind colour shown. |
| New rule: each blink fill ≥ 25 from every named colour | Hard rule for every non-original theme. 14 other themes failed it at 20; their selection colours (and, for two NY State themes and three NYC themes, the named colours) were nudged with `tools/tune_palette.py` (each colour moved ΔE ≤ 9 to 16), so every theme passes. |
| Remove `isCtxId`; docs: AMNH and NASA sources | Done (`docs/themes.md`, review status and NYC section). |

## 6. The NYC region: one look per theme on all three maps (user requirement)

* **Palette.** Each theme's water (`oc`) and the land outside the city, the parks, cemeteries and airports (`kc`) are
  defined once in `all`. The subway's boroughs are a lighter tone of the neighbourhoods' land (the MTA lines need
  relative luminance ≥ 0.78); on the historic-districts map the city round the districts is the neighbourhoods'
  land and the districts get a readable fill of their own; the named and selection colours are the neighbourhoods'
  on both maps that have named places.
* **Scenes.** One factory per theme defines `nyc*`, `sub*` and `hd*` from the same code: Harbor Day (sparkles,
  ferry, daylight skyline, harbour gulls), Manhattanhenge (glow 0.5, skyline, sun over New Jersey with its rays),
  First Snow (shore lights, floes, snowy skyline, snowfall). On the subway map the skyline stands only on water and
  outside land.
* **Classic.** Decision: the neighbourhoods map's night harbour is the classic of all three maps. The historic
  districts lose their sepia engraving, paddle steamer and brownstone row (and every theme now uses the Manhattan
  skyline there, not brownstones); the subway loses its cream-and-pale-blue MTA palette but keeps the MTA's line and
  station colours on pale moonlit boroughs. Reason: the user asked for the three maps to feel like one region with
  the same theme everywhere; a per-map classic was the largest remaining difference. The new subway classic passes
  every rule; the new districts classic inherits the neighbourhoods' original named colours, and with them the
  original's known weak pairs (blue vs slate under protanopia), which the checker reports but does not fail for an
  original look.

## 7. Checks (2-vCPU VM, headless Chromium; another agent's test run shared the CPU for part of the time)

* `tools/check_themes.py`: **0 themes failing** (all regions; the NYC originals are reported, not failed: the new
  subway classic passes every rule, the new districts classic inherits the neighbourhoods' original weak pairs).
* Motion suite (the reviewers' `km-bth-review/vt/run.py`, `--suites motion,errors --themes --motion
  pan,fastpan,release,zoomtrip,history`), phone and desktop, games bag, nysub, nyc, nyhd, every theme: **200 pass,
  0 fail** (`/home/claude/bthw/r2/vt/final/`). An earlier run found Hillside Lights popping at the screen edge on a
  pan (a pair of windows whose first window was just off the screen); fixed with a 1 px speckle pad and `cdAt()`.
* Scene cost while panning, phone 390 x 844 at dpr 3, z = 2, 120 frames, median / p95 ms (no throttle; 4x CPU
  throttle):

  | scene | 1x | 4x |
  |---|---|---|
  | bag classic | 0.1 / 0.2 | 0.8 / 2.1 |
  | Panagbenga | 0.2 / 1.1 | 1.0 / 2.1 |
  | Fog Season | 0.8 / 5.0 | 4.3 / 9.2 |
  | Hillside Lights | 0.8 / 6.8 | 3.9 / 20.9 |
  | nysub classic / day / henge / snow | 0.3 / 0.2 / 0.5 / 0.5 | 1.8 / 1.0 / 2.7 / 2.4 |
  | nyc classic / day / henge / snow | 0.3 / 0.2 / 0.7 / 0.6 | 1.8 / 0.8 / 3.0 / 2.5 |
  | nyhd classic / day / henge / snow | 1.3 / 0.6 / 1.4 / 1.5 | 5.9 / 2.4 / 6.1 / 7.0 |

  Every median is within the 1.5 ms budget. Against round 1: Panagbenga 0.4-0.6 → 0.2, Lights 1.0-1.2 → 0.8 (4x:
  5.5-6.1 → 3.9), subway henge 1.5-1.9 → 0.5 (4x 7.7-8.9 → 2.7), subway snow 0.7-0.9 → 0.5. Fog is about the same
  (0.7-0.8 → 0.8; 4x 3.3-3.7 → 4.3: the dithering and the near-city fade). The historic-districts scenes are now
  the night-harbour / NYC theme scenes, whose shore lights cost more on that map's wider water than its old engraving.
* Placement on first choice, without `?dbg`: Panagbenga 37 ms (floatFrame's label boxes and the float search),
  Lights 21 ms; Harbor Day 19-58 ms depending on the map (was 55-156 ms on the subway map; the ferry level is now a
  constant, `FERRY_L`, verified by the full search under `?dbg` with no error on all three maps; what remains is the
  skyline and the mask tiles for the gull spots, about what the classic look's own placement costs, 34-48 ms).
* Regression tests (`/home/claude/test` copies repointed to this clone, in `/home/claude/bthw/tests/`): e2e 23/23,
  themetest all pass (Baguio-button assertion updated: the button now shows on Baguio), bagtest 60/60, confirm
  behaves as expected, no page errors.
* `pipeline/make_sw.py --check`: sw.js regenerated and current.
* Screenshots `/home/claude/bthw/shots_r2/`: every Baguio theme (classic re-shot with the palette button) on desktop,
  phone and landscape, home / play / zoom, selection shots; the subway themes; and side-by-side NYC sheets
  (`nycside_<theme>_<phone|desk>_<home|play>.png`, neighbourhoods | subway | historic districts).

## 8. Open points for round 2

* Hillside Lights' settlements read as clusters in La Trinidad and as sparse hamlets elsewhere; whether they read as
  towns rather than stars at a glance is for the visual reviewer to judge.
* The Harbor Day gulls are few or absent at the desktop home view (the harbour is narrow there).
* The historic-districts classic adopts the neighbourhoods' original named colours with their known colour-vision
  weak pairs (reported by the checker, exempt as an original look); a reviewer may want them tuned for that map.
* Fog Season's throttled p95 is above 6 ms on this VM, as in round 1.
