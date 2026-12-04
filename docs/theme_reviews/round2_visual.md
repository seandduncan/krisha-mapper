# Theme review, round 2: visual design, distinctiveness, readability

Reviewer: independent visual review (no app code edited).
Inputs: `docs/themes.md`, `docs/theme_checks.md`, `round1_visual.md`, `round1_response.md`, `web/js/themes.js`, the theme
scenes in `web/js/art.js` (lines 913-1389), the selection/marker code in `web/js/app.js` (`colorOf` l.373, outline l.407,
`drawMarks` l.599-620), `tools/check_themes.py`, `tools/dump_themes.js`; all 256 shots in `km-themes-test/shots_r2/`
(desktop/phone home, play, zoom; landscape play; `hdr_*`; tooltip) and the 23 drag sheets in `km-themes-test/drag_r2/`.

`python3 tools/check_themes.py` run by me: **0 themes failing**, exit 0. Extra numbers below use the script's own `de()`
(CIEDE2000) so they are comparable. I also took my own shots (in `/tmp/rv/own/`, not part of the repo) of things the set
did not cover: reduced motion (July, Aurora, Parol, Bay Lights), four animation frames each of July / Habagat /
First Snow / Bay Lights on phone, the game-start view of Henge / Parol / Aurora, and the header tooltip at 1280 / 700 /
480 px with the current `themes.js` text.

---

## 1. Verdicts

| Region | Theme | Verdict | One-line reason |
|---|---|---|---|
| World | Aurora | **Minor fix** | Round-1 items fixed; but a selected tiny country's marker frame is white vs the cream unselected frame (ΔE 14.7) |
| World | Desk Globe | **Approve** | Graticule now quiet, Antarctica fixed; best-crafted globe |
| US | Fourth of July | **Approve** | Lime outline fixes the sea problem; frozen bursts under reduced motion; tiny note on bursts behind the zoom column |
| US | Park Poster | **Approve** | Saguaros now clearly in Sonora; sun reads as a poster sun |
| NY State | Lake-Effect Snow | **Approve** | Ice ring no longer grows into the lakes; bands read as lake-effect |
| NY State | Great Lakes Summer | **Approve** | Clean; note on boat colours |
| NYC | Harbor Day | **Approve** | Now clearly apart from Classic on all three maps |
| NYC | Manhattanhenge | **Minor fix** | Palette fixes work; the sun is now a large disc drawn on *land* (surrounding streets) at the bottom-left |
| NYC | First Snow | **Minor fix** | Must-fixes resolved; blink phase B (blue-grey) is ΔE 9.1 from the surrounding land and reads weakly on phone |
| Philippines | Parol Season | **Minor fix** | Teal-vs-green fixed; phase B is a flat cyan with no visible edge next to named blue; four full-height strings add clutter |
| Philippines | Habagat | **Approve** | Rain now calm; if anything too faint to read in a still |
| Metro Manila | Laguna Dawn | **Approve** | Sun-island gone; water now reads as water |
| Metro Manila | Bay Lights | **Minor fix** | Ships at anchor sit in a regular two-column lattice and read as rows of little crosses |
| (all) | Header palette button | **Minor fix** | Fits everywhere; but at 1× the icon reads as a Pac-Man / bitten cookie, not a palette |

**Overall: SHIP.** Nothing I found blocks release: every round-1 must-fix is resolved in the pixels, the themes are
distinct in play, and the checker passes. The minor fixes below are worth one more short pass, ideally before the
user sees it, but none makes a game hard to play.

---

## 2. Round-1 must/should-fix: verified in the pixels

| Round-1 item | Status | Evidence |
|---|---|---|
| July `sel2` = sea | **Fixed** | `desk_usa_july_play.png`: Colorado with lime `#e4ff00` outline, teal `#11677d` phase; outline sampled at (622,358) = `(228,255,0)`. `desk_usc_july_play.png`: selected capital marker lime frame, clearly unlike the cream frames. |
| First Snow nyc blink = sea | **Fixed** (new weak spot, §4) | `phone_nyc_snow_play.png`: Bushwick (West) blue-grey `#3e688a` + peach outline; no longer the water colour. |
| First Snow nyhd outline = sea | **Fixed** | Outline `#ff9500` vs every sea ≥ 66 (checker); `desk_nyhd_snow_zoom.png` selected marker orange. |
| Parol selection teal ≈ named green | **Fixed** (new weak spot, §4) | `desk_phi_parol_play.png`: Panay white with cyan outline, Mindoro green clearly different. |
| Laguna Dawn sun-island | **Fixed** | `desk_mnl_dawn_play.png` (~820,510): four rows of broken orange `#ff8c40` streaks in Laguna de Bay; no disc, cannot be mistaken for land. |
| Harbor Day ≈ Classic (subway, historic) | **Fixed** | Subway water `#5292c6` vs Classic `#b0d4e8` (ΔE 21); historic ctx pale sage `#c8dec4`; `desk_play_nyhd` thumbnails: beige / sage / peach / blue-white all distinct. |
| Harbor Day ≈ First Snow (neighborhoods) | **Fixed** | Day warm cream land + sunny palette; Snow `#e6ecf5` + wintry palette; phone play thumbnails clearly different. |
| Alitaptap | **Cut** | Not in `themes.js`; Philippines has 3 themes. |
| Habagat rain | **Fixed** | Density /130, `#96bec4`, slower: in `anim_phi_habagat_*` (4 frames) rain is barely visible; unnamed islets read cleanly. |
| Blink contrast | **Fixed** | All new themes 30-65 (checker); July 49, Park 58, Henge 64/63. |
| Aurora rim/selection green, "Show me", Antarctica | **Fixed** | Violet rim, white selection, Antarctica `#4a4f58` (`phone_world_aurora_play.png`, dark slab ringed by the green oval). |
| Desk Antarctica, graticule | **Fixed** | `desk_world_desk_play.png`: graticule faint (×.93/.95/.97), Antarctica `#b8ae94`. |
| Bay Lights selection vs Marikina | **Fixed** | `desk_mnl_night_play.png`: Manila white + lime `#f0ff57` outline. |
| Laguna water vs grey land | **Fixed** | Sea mid `#8fb0c4`; bay reads as water in desktop and phone. |
| Lake-Effect named blue, shore ice | **Fixed** | `desk_ny_snow_play.png`: coastline crisp, white ice starts one ring out. |
| Henge palette (ctx, maroon, nyhd white vs lavender) | **Fixed** | `desk_nyc_henge_play.png` taupe ctx, magenta `#d4089c`; nyhd lavender `#ba8bf8`. |
| Henge clipped sun on historic map | **Changed, new issue** | No longer ragged, but now a full disc on surrounding land (§4). |
| First Snow skyline glitches | **Fixed** | `desk_nyc_snow_home.png`: no white vertical line; ESB top muted. |
| Saguaros | **Fixed** | `desk_usa_park_play.png`: cactus ~(575,505), well into Sonora. |
| Fireworks under reduced motion | **Fixed** | My `rm_usa_july_play.png` / `rm_usc_july_play.png`: three frozen bursts over the Pacific/Atlantic, none over land, none under the panel. |
| Fireworks clipped by panel | **Fixed** (one new edge case) | Bursts stay above the panel; but they ignore the zoom column (§4, July). |
| Minimap shots | **Added** | `*_zoom.png`: minimap frame visible on every theme, including pale ones (`desk_nyhd_snow_zoom`, `desk_world_desk_zoom`) because its interior is dark. |

---

## 3. Thumbnail / distinctiveness test (per region, play view)

* **World**: grey night land + violet rim / biome / cream + brass + wood. Pass.
* **US** (states and capitals): pale-on-navy / road atlas / poster teal + khaki. Pass. On capitals July is slate-on-navy
  (all land is surrounding land), still distinct.
* **NY State**: autumn / snow-white + grey / lime + bright blue. Pass.
* **NYC neighborhoods**: neon night / warm cream day / peach + rose / white + navy. Pass, clearly.
* **NYC subway**: Pass *by design only*. On phone play (`phone_play_nysub` sheet) only a 20-px water strip and the panel
  tint differ; the four look near-identical at a glance. Acceptable because the MTA land is kept on purpose; noted,
  not a fix.
* **NYC historic districts**: beige / sage / peach / blue-white. Pass. Day vs Snow differ only in ctx (ΔE 18) and water;
  their districts (land ΔE 9, named ΔE 6) are effectively the same colours, but the screen is 90 % ctx so it reads apart.
* **Philippines** (islands and provinces): turquoise + sun / grey-green / indigo + lanterns. Pass.
* **Metro Manila**: sunset / pale dawn / dark bay. Pass.

---

## 4. Per-theme findings (new issues)

### World · Aurora: minor fix
* Selected *tiny* country (Caribbean/Pacific markers): frame is `sel2` white vs the unselected cream `rgba(255,240,200)`:
  ΔE **14.7**, the lowest of any theme (others 19-97). Only the 1-px size pulse tells it apart. Lime/cyan/pink candidates
  all fail `outline~named` (pink/yellow/cyan/violet are all named). Suggested: add a `sel2~marker cream ≥ 20` rule and
  let `tune_palette.py` search (e.g. a pale mint like `#96fff0` scores 0.75: fails outline~named 23.9 / tritan 9.0, so it
  needs one named colour moved), or engine-side give the selected marker a second dark ring.
* Phase B `#645f6b` is ΔE 12.9 from the land and 8.9 from Antarctica, so the blink is effectively "white outline +
  white flash" (`desk_world_aurora_play.png`, Bolivia). That reads fine; no change needed.

### US · Fourth of July: approve (tiny note)
* `phone_usa_july_play.png`: a burst sits in the Gulf right against the `+`/`−` buttons (x≈600-690, y≈745-830).
  `fireworks()` respects `top`/`bottom` but not `c.right`; pass `c.right` into the x range.

### NY · Great Lakes Summer: approve (note)
* Sailboat hull `[200,60,50]` is ΔE 2.1 from named red `#d02d2d` and the sail is ΔE 1.7 from the selection white.
  Boats are 5×7 px on the lakes only, so low risk; recolour the hull navy if you touch the file.

### NYC · Manhattanhenge: minor fix
* The sun is now drawn on surrounding land as a full disc with halo. `desk_nyhd_henge_play.png` (bottom-left, ~50,600):
  a large orange circle on Brooklyn's street blocks with a border line passing under it; on a map that is 90 %
  playable-looking ctx it reads as a map feature, not the horizon. Same on the home card
  (`desk_nyc_henge_home.png`, cut by the left edge under "NY COUNTIES") and the start views. Fix: draw it on water/sky only
  (`ok(i)`), or on nyhd skip it when there isn't ≥ 60 % water under the disc; keep the rays.

### NYC · First Snow: minor fix
* `phone_nyc_snow_play.png`: in phase B the selected Bushwick (West) is blue-grey `#3e688a`, ΔE **9.1** from the
  surrounding land `#606a7e` and close in feel to frost teal `#3f9ba6` (22.2); with only a 1-px peach outline it looks
  like one more named/unplayable patch. Darker or warmer candidates all break blink-comfort / blink B~sea / ~named
  (tested `#28305f`, `#6e281e`, `#1e3c46`, `#46286e`). Suggested: add `selb~surrounding ≥ 15` to the checker and re-tune
  with the outline allowed to move too (e.g. a stronger lamp-orange outline, which the theme can carry).
* Not measured by the checker: the shore lights (`nycsnow` returns `cols: {}`) `[255,226,160]` are ΔE 8.7 from the
  lamp-yellow fill and hug every coast at PXD 1-2. In the shots they are tiny and on dark water, so no visible problem;
  list them in `cols()` so the rule covers them.

### Philippines · Parol Season: minor fix
* `desk_php_parol_play.png` / `phone_php_parol_play.png`: Isabela in phase B is fill `#2ab0c4` with outline `#40b7c5`
  (outline~B ΔE 2.9) next to named blue Cagayan `#1e77db` (27.3): a flat cyan province with no edge, i.e. it looks
  named. Phase A is white vs cream land (17.5). Neither phase "pops" on the provinces map (on islands, the dark sea
  carries it). Suggest an outline clearly different from phase B (≥ 20), e.g. a warm lantern gold outline, with the
  cyan fill kept; re-tune.
* Clutter: four strings run from the header to each lantern across the whole map (`desk_phi_parol_play.png`, x=205,
  462, 945, 1025); the one at x=462 crosses the "Palawan" label. Shorter strings (fade out after ~60 px) would keep the
  parol read without four lines over the map. The blue lantern `[110,196,255]` is ΔE 15.3 from the selection cyan and
  the orange one ΔE 2.1 from named orange: acceptable because of the star shape.

### Philippines · Habagat: approve
* In stills the rain is nearly invisible (`anim_phi_habagat_0-3`); the theme reads as "grey-green sea". Calm, as asked.

### Metro Manila · Bay Lights: minor fix
* `desk_mnl_night_play.png` and `anim_mnl_night_*`: the anchorage is two neat columns of 7 ships (x≈350 and 405),
  evenly spaced. At this size the 7×4 `ANCHOR` sprite with its mast reads as a "+" / tiny aeroplane, and the lattice
  looks like a pattern, not a crowd. Cause: the lon/lat grid starts at 120.76° E with spacing `.011°` and the 12-px
  exclusion keeps every other cell. Fix: jitter by a full cell (not ±.004), start further west (~120.6°), and cap per
  column.
* Shore lights `[255,214,140]`/`[255,236,190]` are ΔE 19.4/18.6 from the lime outline but are not in `cols().spark`
  (only `ALITE`, `DECK`): add them.

### Approved without notes
Desk Globe, Park Poster, Lake-Effect Snow (lake is busy but readable), Harbor Day (a gull over a selected neighborhood
looks like "--" in `phone_nyc_day_play.png`; harmless), Laguna Dawn.

---

## 5. Header palette button and tooltip

* Fit (`hdr_*`, `hdrfit.log`): no overlap and no cut title at 320×568, 375×667, 568×320, 844×390; same size and frame
  as Settings/Pause. At 320 px the home badge is pushed left (centre 132 vs 160 css px) with ~5 px to the button:
  tight but clean. At ≤ 360 px the button is hidden in play by design (`hdr_320x568_*_play.png`); OK, Settings still has it.
* **Icon legibility (minor fix)**: at 1× (`desk_*` header, zoomed in my `ico_desk`) the white disc with a right-side notch
  and 1-px dots reads as a Pac-Man / bitten cookie, which for a non-gamer says "game", not "colours". At 2× it is fine.
  Add the thumb hole, move the notch to the lower right, and make the paint dots 2×2 css px.
* Tooltip: `hdr_tooltip_desk.png` is **stale** (taken 6 s before the last `themes.js` edit; it shows the old wording).
  My shots with the current text (1280/700/480 px): 3 lines, fully on screen, aligned under the button, readable;
  at 480 px it briefly covers the minimap's left edge. OK.
* Pre-existing, not caused by this work: at 568×320 home (`hdr_568x320_usc_home.png`, also Baguio with no palette
  button) the carousel `<` / `>` boxes start under the menu and Settings buttons. `hdrfit.py` does not test them.

---

## 6. Does the extended checker measure what it claims?

Yes for everything in its table: I re-derived several values (outline~sea July 97.0, blink comfort, named~sea) and they
match; the rules are applied as hard for new themes; `dump_themes.js` really evaluates each scene's `cols(th)` as
blended. Gaps that let the issues above through:

| Gap | Found |
|---|---|
| Scenes that return `cols: {}` are unmeasured: `nycday`, `nycsnow`, `hdday`, `hdsnow`, `subday`, `subsnow`, `nysummer` (skylines, shore lights, gulls, sails, hull) | First Snow shore lights 8.7 from fill; sail hull 2.1 from named red |
| `spark` lists are partial (Bay Lights shore lights, Parol strings/starlight, July bursts vs land) | Bay Lights |
| No `sel2` vs the cream marker frame (engine colour, theme-dependent contrast) | Aurora 14.7, Bay Lights 19.2, July 22.2 |
| No blink fill vs surrounding land | First Snow nyc 9.1 |
| No outline vs phase-B fill on a light land (phase with no edge) | Parol 2.9 |
| Scene shapes may be drawn on ctx (`drawable`), but `fx` is only compared with `land` | Henge sun on Brooklyn |
| `distinct` passes nyhd Day vs Snow on ctx alone (land 9, named 6) | visually fine, so OK |
| Spatial issues (lattice of ships, strings over labels, bursts behind the zoom column) are out of reach of a colour checker | needs the screenshot pass |

---

## 7. Prioritized fixes (none blocking)

1. **Parol**: outline ≠ phase-B fill (≥ 20) on the provinces map; shorten the strings.
2. **First Snow (nyc)**: phase B ≥ 15 from the surrounding land (re-tune with the new rule).
3. **Manhattanhenge**: don't draw the sun disc on land; water/sky only, or skip.
4. **Bay Lights**: break the ship lattice.
5. **Header icon**: make it read as a palette at 1×.
6. **Aurora**: selected-marker frame vs cream ≥ 20 (or an extra ring engine-side).
7. **July**: respect `c.right` for bursts.
8. **Checker**: add the rules in §6 (marker frame, selb~ctx, outline~selb, fx vs ctx, `cols()` for every scene);
   re-take `hdr_tooltip_desk.png`.
9. Optional: Great Lakes boat hull colour; carousel arrows at 568×320 (engine).

**Recommendation: ship.** Items 1-5 are a short polish pass; do them before the user sees it if time allows.
