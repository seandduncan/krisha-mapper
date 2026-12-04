# Theme review, round 1: visual design, distinctiveness, readability

Reviewer: independent visual review (no code edited).
Inputs: `docs/themes.md`, `docs/theme_checks.md`, `web/js/themes.js`, the theme scenes in `web/js/art.js` (lines 766-1082),
the selection/marker code in `web/js/app.js` (`colorOf`, `paint`, marker loop around line 597, `drawMini`),
`tools/check_themes.py`, and all 140 screenshots in `km-themes-test/shots/` (desktop and phone, home and play, every theme
of every game). `python3 tools/check_themes.py` was run: **0 failing**. Extra measurements below were made with the
script's own `de()` / `sim()` functions so the numbers are comparable.

Legend: ΔE = CIEDE2000. "sel" = blink fill colour A, "sel2" = blink fill colour B **and** the outline **and** the outline
of a selected tiny-place marker (`app.js` ~line 605). The selected place alternates sel / sel2 every 260 ms.

---

## 1. Summary verdicts

| Region | Theme | Verdict | One-line reason |
|---|---|---|---|
| World | Aurora | **Revise** (small) | Strong, distinct; selection green duplicates the aurora/rim green; "Show me" too close to named violet; brown Antarctica |
| World | Desk Globe | **Keep**, minor revise | Most charming new theme; graticule a bit loud; Antarctica reads as a named country |
| US | Fourth of July | **Revise** (must) | Selection colour B `#141428` is the sea colour (ΔE 2.7): selected coastal state / tiny-state marker vanishes |
| US | Park Poster | **Keep** | Best-crafted new theme; minor saguaro placement and sage-vs-surrounding note |
| NY State | Lake-Effect Snow | **Keep**, minor revise | Clear and distinct; shore-ice band merges with snow land; named blue ≈ lake |
| NY State | Finger Lakes Summer | **Keep** | Distinct, calm, readable |
| NYC | Harbor Day | **Revise** | Fine on neighborhoods, but near-duplicate of Classic on Subway (sea ΔE 7) and Historic Districts (ctx ΔE 4.6); named blue ≈ harbor |
| NYC | Manhattanhenge | **Keep**, revise palette | The most striking NYC theme; dark jewel named colours vs dark surrounding land are confusable (CVD ΔE 3.4); maroon ≈ rose water |
| NYC | First Snow | **Revise** (must) | Blink fill `#141e40` = sea (ΔE 2.9) on neighborhoods; outline `#09173a` = sea (ΔE 3.9) on historic districts; too similar to Harbor Day on the neighborhood map |
| Philippines | Parol Season | **Revise** (must) | Lovely idea; selection teal `#0d796a` looks like a named green province (visible in screenshots) |
| Philippines | Habagat | **Revise** (must) | Rain is too dense and the same pale tone as unnamed islets; reads as a storm, not "calm" |
| Philippines | Alitaptap | **Cut** (or full rework) | Near-duplicate of Parol in play (dark sea, cream land, same palette family); fireflies blink on every coastline next to the selected-place blink; moon lands among the islands on phone and looks like an islet |
| Metro Manila | Laguna Dawn | **Revise** (must) | The "sun" is a land-coloured disc placed *in the water* (Laguna de Bay on desktop, next to Pasay on phone): it reads as an unnamed island |
| Metro Manila | Bay Lights | **Keep**, minor revise | Distinct and atmospheric; selection teal vs Marikina green is close-ish |

Recommended final line-up: World 3, US 3, NY 3, NYC 4 (if First Snow and Harbor Day are differentiated; otherwise drop
Harbor Day to make NYC 3), Philippines 3 (drop Alitaptap), Metro Manila 3. That is the "small number of themes that each
clearly stand out" the user asked for.

---

## 2. Prioritized must-fix list

1. **Fourth of July: sel2 `#141428` → `#e6ff00`** (electric lime-yellow, firework-like). Today sel2~sea = 2.7, so the
   outline of a selected coastal state disappears against the navy sea, the dark blink phase looks like a lake in the
   middle of the map (`desk_usa_july_play.png`, Colorado; `phone_usa_july_play.png`), and a selected tiny-state marker
   (Rhode Island, Delaware, DC on capitals) becomes a dark square on a dark sea. With `#e6ff00`: sel2~sea 96.9,
   sel~sel2 30.7, outline~named 26.2, CVD min 12.7. (Same problem class as #2 and #3.)
2. **First Snow (nyc): sel `#141e40` → `#ffff66`** (street-lamp yellow). Today sel~sea = 2.9: every other 260 ms the
   selected neighborhood is filled with the water colour (`desk_nyc_snow_play.png`, Bushwick reads as a pond). With
   `#ffff66`: sel~sea 89.4, sel~sel2 36.3, sel~land 38.6, sel~named 32.8. It also fits the theme (warm windows/lamps).
3. **First Snow (nyhd): sel2 `#09173a` → `#ec6a13`** (lantern orange; matches the nyc peach outline family). Today
   sel2~sea = 3.9: the outline and selected markers vanish wherever a district touches the navy water. With `#ec6a13`:
   sel2~sea 54.7, sel~sel2 39.8, outline~named 33.7, CVD min 16.9.
4. **Parol Season: sel2 `#0d796a` → `#2ab0c4`** (lantern cyan). In `desk_phi_parol_play.png` Panay (selected, teal phase)
   sits next to Mindoro (named green `#22995b`) and they look like the same family; `desk_php_parol_play.png` shows the
   same for Isabela next to green provinces. outline~named today is 16.7 (normal) / 10.3 (tritan). With `#2ab0c4`:
   sel~sel2 31.7, outline~named 27.3, CVD 11.2, sel2~sea 54.6. (`#33bdcc` gives better CVD 14.1 but blink 29.8.)
5. **Laguna Dawn: move or redraw the sun.** `openSpot(D,.82,.3,…)` puts a `#ffecd2` disc (ΔE 4.2 from unnamed land
   `#eee4d0`) in the middle of Laguna de Bay (`desk_mnl_dawn_play.png`, next to Taguig/Muntinlupa) and in Manila Bay right
   off Pasay on phone (`phone_mnl_dawn_play.png`, `phone_mnl_dawn_home.png`). It reads as an island to be named, and a
   sun sitting in the water is also odd. Fix: draw it only in the top band of the view (sky/header gradient) or as a low
   sun *reflection* (3-4 short horizontal streaks of `#ffc890` at .5 alpha) with no solid disc; if kept as a disc use a
   saturated `#ffb46a` with a 2 px halo and require ≥ 25 px clearance from any land (`need` ≈ 3*25), else skip it.
6. **Habagat: halve the rain and make it read as water, not land.** `n = W*H/55` → `W*H/130`, alpha .42/.28/.14 →
   .28/.18/.08, colour `[206,226,230]` → `[150,190,196]` (`#96bec4`). Today streaks (ΔE 13 from unnamed islet colour
   `#dadcc4`) fill the whole sea and small unnamed islets (e.g. the pale specks left of Mindoro in
   `phone_phi_habagat_play.png`, Burias/Tablas area in `desk_phi_habagat_play.png`) are hard to tell from rain. It also
   contradicts the doc's "calm, never stormy". The rain also moves fast (`tt*R/9` px per ms ⇒ whole-screen motion);
   slow it to `/14`.
7. **Alitaptap: cut** (preferred), or if kept: fireflies at `PXD 3-4` instead of `1-2` (off the coastline), density
   `.07 → .03`, moon `need 3*10 → 3*28` and fall back to no moon. Rationale in section 4.
8. **Harbor Day on Subway and Historic Districts is a near-duplicate of Classic.** Subway: Day sea `#8ac6ec` vs Classic
   `#b0d4e8` ΔE 7.0 (`desk_nysub_classic_play.png` vs `desk_nysub_day_play.png` are hard to tell apart). Historic
   Districts: Day ctx `#e2d6ba` vs Classic `#d6c6a2` ΔE 4.6, and the play screenshots (mostly ctx) look the same. Fix:
   subway Day sea → the neighborhood map's own `#60a0d2/#5292c6/#4684ba` (sea~land then ≫ 20); nyhd Day ctx → a cool
   sunlit stone `#e8e4da` or pale sage `#d8e0c8` so the beige engraving look is clearly gone.
9. **Selection outline vs sea, named vs sea, named vs surrounding land, and scene colours vs land must be added to
   `check_themes.py`** (section 6). Items 1-5 all pass the current script.

### Should-fix (not blocking)

10. Manhattanhenge (nyc): surrounding land `#543e4a` → `#b49a8a` (dusty taupe). The named palette is all dark jewel tones
    and so is the surrounding land: ctx~named 17.8 normal but **3.4** under CVD (`phone_nyc_henge_play.png`: the dark
    park/cemetery patches at right look like one more named colour). With `#b49a8a`: ctx~land 18.2, ctx~sea 18.9,
    ctx~named 33.8, CVD 16.0. Also maroon `#992051` vs rose water ΔE 7.8: Greenpoint melts into the East River; lift it to
    `#c0336e` (sea 10.6, keeps named~named 21.2) or rely on the change above plus a darker coast border.
11. Harbor Day (nyc): named blue `#1d6eee` vs harbor ΔE 8.9 (Greenpoint, Tribeca in `desk_nyc_day_play.png` blend into
    the river at the coast) → `#2a3fbf` (sea 23.1; named~named drops to 16.2, still ≥ 15).
12. Lake-Effect Snow: named blue `#0f56b6` vs lake ΔE 8.3 → `#203a9a` (sea 15.3, named~named 21.8). A darker
    `#1d2f8c` gives sea 18.4 but comes within ΔE 10.2 of the navy blink fill `#142450`, so prefer `#203a9a` (12.5)
    or move the blink fill to a non-blue dark such as `#2a1a10`. Also the shore-ice band
    (`ICE` blended .78 on the first ring) is ΔE ≈ 5.5 from the snow land: the coast visually grows into the lake
    (`desk_ny_snow_play.png`, Lake Ontario/Erie shores). Keep ring 1 at .4 (ΔE ≈ 17-20) and start the white at ring 2,
    or tint ICE bluer `#c4dcf0`.
13. Manhattanhenge (nyhd): white blink vs named lavender-white `#eddaf9` ΔE 16 — the white phase of a selected district
    looks like a named one. Named 0 → `#b98ae0` (sel~named 26.1).
14. Aurora: rim `#78ecbe/#2c9682` and the curtains' `AUR_LO [70,255,150]` are ΔE 11/5 from the selection green
    `#00e77f`; a selected country on the limb merges with the rim. Change the rim to the aurora's violet top
    (`#a88cff` / `#5a46b4`) so green means only "selected". "Show me" `#b0a6ce` is ΔE 12.7 from named violet `#be92fa`
    → `#c9b98f` (land 30.7, named 17.7, sel2 28.7). Antarctica uses the world ctx `#787060` (warm brown on a cool
    moonlit globe, `phone_world_aurora_play.png`) → `#4a4f58`.
15. Desk Globe: Antarctica (ctx `#787060`) is the darkest thing on a cream globe and looks like a named/odd country
    (`phone_world_desk_play.png`) → `#b8ae94` (land 13.7, named 19.5). The 10° graticule is drawn at ×.86/.9/.94 and
    reads as crackle/tiles at play zoom (`desk_world_desk_play.png`); use ×.93/.95/.97 or 15° spacing. The brass ring
    on the desktop home runs behind the "KRISHA MAPPER" badge and off the top/bottom (`desk_world_desk_home.png`) — fine
    as a crop, but the badge overlap looks accidental.
16. Bay Lights: selection teal `#157258` vs Marikina green `#3aa54f` (outline~named 21.8; deutan 13.2) — both read as
    "green" in `desk_mnl_night_play.png`. Optional: `#f4ff5a` (sea 99, named 24.6, CVD 14.2, blink 28.4 — just under 30;
    darken the white phase to `#f0f0ff` or accept).
17. Laguna Dawn: water `#9ebac8` is only ΔE 14.3 from the grey surrounding land and mist lowers it further; the bay and
    the provinces around it read as one grey-blue field. Shift the three sea shades ~ΔE 8 darker (mid `#8fb0c4`: land
    25.4, ctx 16.8).
18. Park Poster: saguaro sprites sit on the Sonora side immediately under the Arizona border (`phone_usa_park_play.png`
    at the AZ/Mexico line) and at phone zoom look like a feature *in* Arizona; move the three anchors ~1.5° south
    (≈ 28.0-29.0° N). Sage `#7c9646` vs surrounding khaki `#968c70` ΔE 15.3 (CVD 9.2) is the weakest named-vs-ctx pair
    in the US themes; acceptable because of the dark border.
19. First Snow skyline: the single 2-px white vertical line (the spire, `desk_nyc_snow_home.png` x≈565) and the
    pale-blue rectangle at the Empire State top read as glitches; give the spire the body colour with 1 px of snow cap,
    and use `top: [160,176,210]` instead of `[206,224,255]`.
20. Manhattanhenge (nyhd home): the sun is clipped by land into a ragged smudge at Coney Island
    (`desk_nyhd_henge_home.png`, bottom centre). `hengeSun` uses `px` (water-only) so the disc is cut by every shoreline;
    draw it with the space/sky helper or move it to a spot of open water.
21. Fourth of July has no identity when reduced motion is on (`fireworks` returns early on `still()`), and on phone the
    bursts mostly fall off-screen or under the answer panel (`phone_usa_july_play.png`, dots at the panel edge). Draw
    2-3 frozen bursts in still mode and clamp bursts to `bottom + 20 px`.

---

## 3. Distinctiveness (thumbnail test)

Built per-region contact sheets at 160×100 and 640×400 (desktop) and 195×422 (phone home).

* **World**: Blue Marble / Aurora (grey night land, green curtains) / Desk Globe (cream + brass + wood): clearly distinct. Pass.
* **US**: Road Atlas / July (navy + pale land) / Park (teal flat bands, sun, pines): clearly distinct. Pass. Caveat:
  on State Capitals the US land is ctx, so July is "dark slate on navy" (ctx~sea 18) — readable thanks to markers, but
  the theme loses its pale-land look there (`desk_usc_july_play.png`).
* **NY State**: Autumn (khaki/navy) / Snow (white/grey) / Summer (lime/bright blue): distinct. Pass.
* **NYC neighborhoods**: Classic (night neon) and Henge (rose) are unmistakable. **Harbor Day and First Snow are too
  close in play**: both have off-white land and an almost identical named palette (Day `#d5293f #1d6eee #e5a200
  #209259 #8840a6 #d07128`; Snow `#b21719 #116ae7 #9c8000 #1a7c56 #742390 #d9558e`). When zoomed in, the map body
  dominates and only the thin rivers differ (`thumb_nyc_play` sheet; compare `phone_nyc_snow_play.png` with the Day
  equivalent). Fix: give First Snow a deliberately wintry named palette (e.g. cranberry `#a3123a`, spruce `#1f5e4a`,
  ink blue `#24408e`, lamp gold `#d9a21b`, plum `#5c2a6e`, frost teal `#2a8c9c`; then re-run `tune_palette.py`) and a
  cooler land `#e6ecf5`, or keep its palette and make Harbor Day's named colours brighter/"sunny".
* **NYC subway**: Classic ≈ Harbor Day (sea ΔE 7). Henge is peach water, which a non-gamer may not read as water at all
  (pink rivers look like roads/parks in `desk_nysub_henge_play.png`): use the neighborhood map's `#a0545e`-family water
  (mid ≈ `#c27668`). Snow (navy water) is distinct.
* **NYC historic districts**: the play view is ~90 % surrounding land, so ctx decides the look. Classic `#d6c6a2` ≈ Day
  `#e2d6ba` (ΔE 4.6): fail. Henge peach and Snow grey-white pass.
* **Philippines**: Classic (turquoise, sun) and Habagat (grey-green + rain) are distinct. **Parol and Alitaptap are
  near-duplicates in play** (dark sea, cream land `#ead8ac` vs `#ced6b6`, same six-hue family; `sheet_phi_play` /
  `sheet_php_play`), and Alitaptap vs Habagat are close on the home thumbnails (dark teal vs grey-teal sea). Cut Alitaptap.
* **Metro Manila**: Sunset / Dawn (pale) / Bay Lights (dark): distinct. Pass.

---

## 4. Per-theme notes

### World · Aurora — revise (small)
* Good: grey moonlit land makes named countries pop far better than the biome globe; curtains are confined to space
  (`pxS`) and ripple slowly (5 s / 3.1 s periods) — calm. Distinct at a glance (`sheet_world_home`).
* Issues: selection green ≈ aurora green ≈ rim (see should-fix 14); "Show me" lavender vs named violet ΔE 12.7;
  brown Antarctica. On phone (`phone_world_aurora_play.png`) the curtains are invisible (globe fills the width): the
  theme is just "grey land" there — acceptable.

### World · Desk Globe — keep
* Good: the brass meridian ring, pivots on a 23.5° tilt, cream/pastel political colours and the dark-plum + magenta
  selection (`phone_world_desk_play.png`) are the most "designed" and readable of all the new themes.
* Issues: graticule loudness, Antarctica tone, home badge overlap (should-fix 15). Named teal `#3799b4` vs sea ΔE 11.7
  (a teal country on the blue sea) — borders carry it; acceptable.

### US · Fourth of July — revise (must-fix 1, should-fix 21)
* Good: pale land on navy is very legible; fireworks are clipped to water/space (`px`), anchored to random open spots.
* Issues: sel2 = sea; the white blink phase is only ΔE 12 from the pale land so the outline does all the work — and the
  outline is the invisible colour. Fireworks: the trailing sparkle toggles every 90 ms (~11 Hz) — tiny, but it is the
  one true flicker among the scenes; slow to 180 ms.

### US · Park Poster — keep
* Good: flat two-band coast, striped sun in the Pacific, pines across Canada: consistent with the existing pixel style
  and the clearest "poster" read. White blink with near-black outline is excellent (`phone_usa_park_play.png`).
* Issues: saguaro placement (should-fix 18). Birds `BIRD` at y .08-.2 fly under the header on phone; harmless.

### NY · Lake-Effect Snow — keep (should-fix 12)
* Good: dark navy blink with orange outline is the clearest selection of any snow theme (`desk_ny_snow_play.png`).
* Issues: shore-ice merges with the snow land; lying snow (5 % of ctx pixels) plus falling flakes make the
  surrounding land look like TV static at home zoom (`sheet_ny_home`, top right) — halve the lying-snow rate to 2-3 %.

### NY · Finger Lakes Summer — keep
* Good: bright, cheerful, distinct; sailboats bob on open water (`D ≥ 12`), white blink + pink outline clear.
* Minor: surrounding green `#94ac76` vs unnamed lime `#d4e4aa` ΔE 14.9 is fine; nothing to fix.

### NYC · Harbor Day — revise (must-fix 8, should-fix 11)
* Neighborhoods: good daylight skyline and ferry; dark selection with pink outline reads well.
* Subway and historic districts: not distinct from Classic.

### NYC · Manhattanhenge — keep, revise palette (should-fix 10, 13, 20)
* Good: the strongest NYC idea; skyline silhouette + half-set sun + rose water is unmistakable.
* Issues: dark named colours vs dark surrounding land; maroon ≈ rose water; white blink vs lavender-white named on nyhd;
  ragged clipped sun on the historic map; subway peach water (section 3).

### NYC · First Snow — revise (must-fix 2, 3; distinctiveness in section 3; should-fix 19)
* Snowfall is drawn only on water and surrounding land (`pxA`), correct. Density `W*H/80` is high: on the historic
  districts map (mostly surrounding land) flakes fall all around the small districts (`desk_nyhd_snow_play.png`) —
  halve to `W*H/160` there.

### Philippines · Parol Season — revise (must-fix 4)
* Good: four lanterns placed in open water ≥ 13 px from land, gentle bob, colour steps every 1.8 s — calm. Respectful.
* Issues: selection colour; lantern colours (pink/blue/yellow/red/green) reuse the named hues, but the star shape keeps
  them from being mistaken for places. The colour *step* every 1.8 s is abrupt on a 13 px glowing object; a 300 ms
  cross-fade would be calmer.

### Philippines · Habagat — revise (must-fix 6)
* Good: grey-green sea and white-blink/near-black outline selection are clear (`desk_phi_habagat_play.png`, Panay).
* Issues: rain density/colour/speed; raindrop rings refresh every 160 ms in 14 places — fine once rain is thinner.

### Philippines · Alitaptap — cut
* Duplicates Parol's look; fireflies sit on PXD 1-2 (1-2 px off every coast) and pulse right where outlines and
  selection blink are, so every island edge is "busy" (`desk_phi_alitaptap_play.png`, Panay/Negros coasts); on phone the
  moon (`#f0ecd6`, ΔE 8.4 from unnamed land) lands between Panay and Cebu (`phone_phi_alitaptap_play.png`) and looks
  like an islet next to the selected island. Cutting brings the Philippines to 3 clearly different themes.

### Metro Manila · Laguna Dawn — revise (must-fix 5, should-fix 17)
* Good: mist bands and egrets are calm; the dark navy blink with pink outline is clear (`phone_mnl_dawn_play.png`).

### Metro Manila · Bay Lights — keep (should-fix 16)
* Good: shore lights + ship lights on a black bay are atmospheric and distinct; lights stay on water.
* Minor: shore lights hug every coastline (PXD 1-2) including the Manila/Navotas/Pasay shores of places to be named;
  they are small and warm and do not resemble markers, so acceptable.

---

## 5. Animation / comfort

* All scenes honour `prefers-reduced-motion` via `still()`. Good.
* Slow, calm: aurora, snow, sailboats, parol bob, mist, egrets, ships. Fine.
* Watch: Habagat rain (fast full-screen motion — must-fix 6); firework sparkle at ~11 Hz (slow to ≥ 180 ms); glints
  re-randomise every 300 ms (sparse, OK).
* **Selection blink contrast is now much harsher in several themes.** The blink is ~1.9 Hz (below the WCAG 3/s flash
  limit), but white ↔ near-black at ΔE 88-97 over a large area (Texas, Panay, a zoomed-in neighborhood filling half a
  phone) is uncomfortable: July 90.5, Park 90.0, Habagat 90.8, Henge 97.0, Harbor Day nyhd 88.7, First Snow nyhd 88.8
  (originals: 30-50, except Philippines Classic 91). Suggest capping sel~sel2 at ≈ 60 by using a mid-tone for one
  phase (e.g. Park sel2 `#5a3418` instead of `#1e140a`; Henge `#3a1450` instead of `#070827`) while keeping the outline
  dark — or, engine-side, make the dark colour the outline only and blink between `land` and `sel`.

---

## 6. Does `check_themes.py` measure the right things?

What it does well: label text vs halo (correct metric: white text on its own dark halo is legible on any fill or sea),
unnamed vs named including three CVD simulations, named vs named, blink pair, outline vs named, sea vs land, borders vs
fills, UI text. Implementation matches the stated maths (Machado 2009 on linear RGB, CIEDE2000).

What it misses (each item found a real problem above):

| Gap | Why it matters | Found in |
|---|---|---|
| **sel and sel2 vs sea (all 3 shades)** | outline at the coast and the selected-marker outline are drawn over water | July 2.7, First Snow nyc sel 2.9, First Snow nyhd 3.9 |
| sel (fill A) vs named | white phase can look like a pale named colour | Henge nyhd 16.0 |
| `selected~land` uses `max(sel, sel2)` | lets one phase be invisible against land (July white vs land 12.0, Habagat 13.1) — OK only if the outline is visible, which the script never checks against the sea | July |
| outline vs named: CVD is advisory (≥ 8), normal ≥ 15 | 15 is too low for "looks named vs looks selected"; Parol 16.7 passes yet looks the same | Parol |
| **named vs sea** | coastal/islet places melt into water | Henge nyc 7.8, Lake-Effect 8.3, Henge nyhd 8.5, Harbor Day 8.9 |
| **named vs surrounding land (ctx)**, with CVD | a named place must not look unplayable | Henge nyc CVD 3.4, First Snow nyc CVD 4.6, Park 15.3 |
| `surrounding~land` is soft and skipped for `world` | Aurora ctx~land 14.3, brown Antarctica on both globes | Aurora, Desk |
| sea~land uses `oc[1]` only and ignores scene-modified water | shore ice (ΔE ≈ 5.5 from snow land), mist, poster bands, henge glow change the real coast colour | Lake-Effect Snow |
| **scene colours vs land / named / selection** | sun/moon/rain drawn in land-like tones; aurora green = selection green | Laguna Dawn sun 4.2, Alitaptap moon 8.4, Habagat rain 13.0, Aurora 5.4 |
| "Show me" (`rev`) vs named only ≥ 10 vs land | rev vs named never checked | Aurora 12.7 |
| no upper bound on blink contrast | comfort (section 5) | 6 themes ≥ 88 |
| markers, minimap frame | claimed "same in every theme", but the selected marker outline **is** `sel2` (theme colour) | July, First Snow nyhd |
| nysub skips everything but sea/land/UI | fine for fills; but sea vs Classic sea (distinctiveness) isn't measured anywhere | Harbor Day subway |

Suggested additions (all cheap, same helpers): `sel~sea`, `sel2~sea` ≥ 25 over all three `oc`; `sel~named` ≥ 20;
`outline~named` ≥ 25 normal and ≥ 12 under each CVD (hard); `named~sea` ≥ 15 (hard) / ≥ 10 CVD; `named~ctx` ≥ 15 and
≥ 10 CVD; `ctx~land` hard for globes too; `rev~named` ≥ 15; `sel~sel2` ≤ 65 (advisory); a per-theme list of scene
colours in `art.js` checked ≥ 20 from `land`, ≥ 15 from `sel2`; and a distinctiveness check: for each pair of themes in a
region and game, ΔE of `oc[1]`, `land` and `ctx` — flag when all three are < 12.

Also: the doc says the minimap frame and markers are drawn the same in every theme; no screenshot shows the minimap
(none of the 140 shots is zoomed enough to bring it up). Please add one zoomed play shot per theme so the frame can be
checked on the snow/pale-land themes.

---

## 7. Craft consistency

Pixel scale, sprite style (`SP` sprites, 1-px rules, dithered halos) and palette discipline match the originals in
Park Poster, Desk Globe, Summer, Henge and Bay Lights. Weaker: the Laguna Dawn sun and Alitaptap moon (plain discs with
no pixel shading), the First Snow spire/top glitches, and the clipped Henge sun on the historic map. Labels, header,
answer panel and buttons are consistent across all themes; every button/heading passes contrast.
