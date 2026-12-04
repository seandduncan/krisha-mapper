# Round 1: response to the three reviews

What changed for every must-fix and should-fix item (and the nice-to-haves) in `round1_culture.md`,
`round1_visual.md` and `round1_ux_perf_code.md`. Where reviewers disagreed, the choice went to readability first,
then cultural accuracy, then distinctiveness, then simplicity for a non-gamer.

Final line-up (16 → 15 new themes; each region keeps its original look as theme 1):

| Region | Themes |
|---|---|
| The World | Blue Marble · Aurora · Desk Globe |
| United States | Road Atlas · Fourth of July · Park Poster |
| New York State | Autumn in New York (renamed) · Lake-Effect Snow · Great Lakes Summer (renamed) |
| New York City | Classic · Harbor Day · Manhattanhenge · First Snow |
| Philippines | Classic · Parol Season · Habagat (Alitaptap cut) |
| Metro Manila | Manila Bay Sunset · Laguna Dawn · Bay Lights |

`tools/check_themes.py` (extended, below): **0 themes failing**. Full numbers: `docs/theme_checks.md`.

Also done after the reviews, at the user's request: everything a scene places on the water or land is anchored to
the map (see "Dragging" at the end); the theme control moved to the header; main's Baguio game was merged in. Baguio
is not part of the Philippines region (a mountain city with no sea, where the sea-based Philippine themes would have
nothing to draw on); it keeps its own look only for now, and the theme button is hidden there (`docs/themes.md`).

---

## Cultural sensitivity and accuracy (`round1_culture.md`)

| # | Item | What changed |
|---|---|---|
| 1 must | Habagat rain blew the amihan way | `art.js` `habagat`: `x = R + y*.35`, so drops drift east as they fall (wind from the west/southwest); the trail stays up-left (`x-.35, y-1`, `x-.7, y-2`) and now matches the motion. |
| 2 must | "Finger Lakes Summer" draws nothing on the Finger Lakes | Renamed **Great Lakes Summer** ("A sunny day on Lakes Ontario and Erie"). The Long Island Sound and Atlantic boats are gone; six boats on Lakes Ontario and Erie only. The doc says why the Finger Lakes are not drawn on (they would point at counties). |
| 3 must | Lake-Effect Snow was generic winter; ice on the Atlantic | Shore ice only on Lakes Erie and Ontario (`greatLakes()`: large connected water west of 75.9° W; the Finger Lakes and Chautauqua are excluded by size). Added the parallel snow bands ("cloud streets") streaming WNW → ESE across the two lakes, fixed to the lakes, with snow drifting along them, and heavier snowfall over the lakes than elsewhere. Doc: "western and central New York (Buffalo Southtowns, Tug Hill, Oswego, Syracuse), downwind of Lakes Erie and Ontario". |
| 4 must | Aurora claimed "seen from orbit" but drew ground-view curtains | Took option (b): the auroral ovals. 2 × 220 points 23° from each geomagnetic pole (≈ 67° magnetic latitude) are projected on the globe every frame, so the rings turn with the Earth: a green glow where a ring crosses open sea, and rays standing out against space where it reaches the limb (green base, violet top). The fixed screen bands are gone. Settings note: "The northern and southern lights ringing the poles of a night-side Earth". The ocean glint is now a faint moonlit sheen. |
| 5 must | Manhattanhenge sun hidden under the answer panel | The sun is now at the left of the view (west, over New Jersey), drawn on water, sky and surrounding land only, at the spot where most of it shows above the answer panel and away from the zoom column (`c.bottom`, `c.right`). Faint rays at the street grid's 29° angle cross open water only (`openMask`), never land. Verified in desktop, phone and landscape shots. |
| 6 must | Saguaro next to Phoenix | Removed the `[-112.3, 30.7]` saguaro; the other two moved south to around Hermosillo (`[-110.95, 29.1]`, `[-110.3, 28.4]`, ≈ 2-3° south of the border), drawn only on Mexico's land. |
| 7 should | Parol not recognisable | Each parol now hangs on a string from the top of the view, has a ring around the star (the round frame), and two 10-px tails with fringed ends; the colour cross-fades over 300 ms. Spots are chosen so the string column is open water/sky. Doc: the parol recalls the Star of Bethlehem and is a Christmas (Christian) symbol that Filipinos of many backgrounds also enjoy as a seasonal decoration; the note on other faiths stays. |
| 8 should | Alitaptap wording | Moot: the theme is cut (visual review, below). |
| 9 should | Bay Lights generic | Now the crowded anchorage: up to 16 small ships riding at anchor, spread over open bay water (each only where the whole ship fits, ≥ 12 px apart, never by one city's shore), with deck and anchor lights and warm reflections. Note: "Manila Bay after dark: the crowded anchorage, every ship's lights on". |
| 10 should | Habagat wording | "a household word in the Philippines"; the doc says it is kept calm so it evokes the everyday rainy season rather than its floods. |
| 11 nice | "Hudson Valley Autumn" name | Renamed **Autumn in New York**; note "Fall leaves on the lakes, geese heading south, Niagara Falls". |
| 12 nice | Desk Globe pins on a 23.5° tilt | The ring now runs through the poles with the pivots at top and bottom (an upright full-meridian globe), the stand at the bottom gap; the doc's tilt claim is gone. |
| 13 nice | WPA dates | "late-1930s (made in 1938-41 under the WPA Federal Art Project)" in the doc; the Settings note says "late-1930s". |
| 14 nice | Too many navy nights | Alitaptap cut; Parol's sea moved to deep indigo-violet. Bay Lights keeps its navy sea, but its lights and reflections are warm sodium tones; the region's three themes (sunset, pale dawn, night) are clearly apart. |
| guardrails | July 4 / 1946; Native imagery on posters; no flags in new themes | Written down in `docs/themes.md` as standing rules. |

## Visual design, distinctiveness, readability (`round1_visual.md`)

Selection colours: the engine now accepts an optional `selb` (the second blink colour of the fill; the outline is
always `sel2`; `app.js colorOf`). Without it nothing changes, so the original looks are untouched. This lets a theme
keep a strong outline while capping the blink's contrast.

| # | Item | What changed |
|---|---|---|
| 1 must | Fourth of July `sel2` = sea | Outline `#e4ff00` (electric lime-yellow, as suggested `#e6ff00`, nudged by the tuner); fill blinks white ↔ teal `#11677d` (ΔE 49, was 90). Outline vs every sea shade ΔE 97. |
| 2 must | First Snow (nyc) blink fill = sea | Blink lamp-yellow `#ece687` ↔ blue-grey `#3e688a`, peach outline; blink A vs sea 80+. |
| 3 must | First Snow (nyhd) outline = sea | Outline orange `#ff9500` (suggested `#ec6a13`, tuned); fill white ↔ `#605057` mid-tone. |
| 4 must | Parol selection teal looked like a named green | Outline `#40b7c5` / fill white ↔ `#2ab0c4` (lantern cyan, as suggested). |
| 5 must | Laguna Dawn sun looked like an island | No disc any more: the low sunrise is a few short, broken orange streaks of reflection on open water (`#ff8c40` at ≤ 65 %), ΔE ≥ 20 from the land as blended. |
| 6 must | Habagat rain too dense, land-coloured, fast | Density `W*H/55 → /130`, alpha `.42/.28/.14 → .28/.18/.08`, colour `#96bec4`, speed `/9 → /14`, rings 14 → 10. |
| 7 must | Alitaptap duplicates Parol | **Cut** (the culture reviewer kept it with edits; cut because it was the theme least distinct in play and its fireflies blinked beside the selection on every coast). Philippines keeps three clearly different themes. A saved choice of it falls back to Classic. |
| 8 must | Harbor Day ≈ Classic on subway and historic districts; ≈ First Snow on neighborhoods | Subway water → the neighborhood map's deep harbor blue `#5292c6` family (vs Classic sea ΔE 21). Historic districts surrounding land → pale sage `#c8dec4` (vs Classic ΔE 15). Neighborhoods: Harbor Day land warmer `#eee2c4` and brighter sunny named colours; First Snow got a wintry palette (cranberry, spruce, ink, lamp gold, plum, frost teal) and cool land `#e6ecf5`. The new distinctness check passes for every pair. |
| 9 must | Add checks | Done, see "check_themes.py" below. |
| 10 should | Henge (nyc) dark land / maroon ≈ water | Surrounding land `#b49a8a` (dusty taupe); the maroon became magenta `#d4089c`; land warmer `#f6be96` (also keeps it apart from Harbor Day). |
| 11 should | Harbor Day blue ≈ harbor | Named blue → `#0a3fb7` (named vs sea ≥ 15 is now a hard rule). |
| 12 should | Lake-Effect blue ≈ lake; ice ring merges with land | Named blue `#1b34ab`. Ice: ring 1 (touching the coast) 40 %, the white starts at ring 2 with a bluer ice `#c4dcf0`; checked (coast water vs land ΔE ≥ 15). Lying snow 5 % → 2.5 %. |
| 13 should | Henge (nyhd) white blink vs lavender named | Named 0 → `#ba8bf8` (blink A vs named ≥ 20 is now a hard rule). The nyhd Henge map also got its own dark plum water and a mauve land, because the orange sunset sun sat too close to the old terracotta land. |
| 14 should | Aurora: rim/curtains green = selection green; "Show me" ≈ violet; brown Antarctica | Rim → violet `#a88cff/#5a46b4`; the selection is white (outline) and blinks white ↔ grey, so green means only aurora. "Show me" `#c9b98f`; Antarctica `#4a4f58`. |
| 15 should | Desk: Antarctica, graticule, badge | Antarctica `#b8ae94`; graticule ×.93/.95/.97. The brass ring behind the home badge is kept as a crop (it is behind the badge, not over it); noted, not changed. |
| 16 should | Bay Lights teal vs Marikina green | Outline `#f0ff57` (as suggested `#f4ff5a`); fill white ↔ blue `#1c5aa1` (blink 50). |
| 17 should | Laguna water too close to grey surroundings | Sea shades ~ΔE 8 darker (mid `#8fb0c4`). |
| 18 should | Saguaros right under the border; sage vs khaki | Moved south (culture item 6). Sage vs surrounding is now covered by the named~surrounding rule (passes). |
| 19 should | First Snow skyline glitches | The vertical white line was One WTC's chamfer edge drawn in the snow colour; vertical edges now use the body colour (`vedge`), so snow sits on tops only. ESB top `[160,176,210]`. |
| 20 should | Henge sun clipped on the historic map | The sun is drawn on water, sky and surrounding land, at the spot where most of it shows (item 5 above). |
| 21 should | July: nothing with reduced motion; bursts under the panel | Three bursts stand still under reduced motion; bursts launch only where `D ≥ 3·(R+3)` (whole sphere over open water/sky, clear of coasts), between the header and 20 px above the answer panel. Sparkle 90 → 180 ms. |
| §3 | Henge subway peach water | Rose water `#c27668` family. |
| §5 | Blink contrast | New hard rule: blink ΔE ≤ 65. July 90 → 49, Park 90 → 58, Habagat 91 → 61, Henge 97 → 64 (nyc) / 63 (nyhd), Harbor Day nyhd 89 → 51, First Snow nyhd 89 → 52; every new theme is now between 30 and 65. |
| §5 | Parol colour step abrupt | 300 ms cross-fade. |
| First Snow (nyhd) density | `W*H/80 → /160`. |
| §6 minimap shots | `themeshots.py` now takes a zoomed-in play shot (nothing selected, so the overview map shows) per theme, plus landscape phone 844 × 390. |

### check_themes.py: added rules (all hard for new themes)

* outline (`sel2`) vs all three sea shades ≥ 25; blink A vs sea ≥ 25; blink B vs sea ≥ 20
* each blink fill vs every named colour ≥ 20 (covers "white blink vs named")
* outline vs named ≥ 25, and ≥ 12 under each colour-vision deficiency (was 15 / advisory 8)
* outline vs land ≥ 25 (one blink colour vs land ≥ 30 stays)
* named vs every sea shade ≥ 15, ≥ 10 under each deficiency
* named vs surrounding land ≥ 15, ≥ 10 under each deficiency (globes too, where the surrounding land is Antarctica)
* surrounding vs land ≥ 10 and vs sea ≥ 10, now hard and for the globes too
* sea vs land uses all three shades
* scene colours, read from each scene's `cols(th)` in `art.js` (as blended where a scene blends): water touching
  the coast vs land ≥ 15, other recoloured water ≥ 10, shapes (suns, lanterns, rain, aurora) vs land ≥ 20 and vs
  the outline ≥ 15, small lights vs the outline ≥ 12
* "Show me" vs named ≥ 15
* blink contrast upper bound ≤ 65
* distinctness between the themes of one game: at least two of sea / land / surrounding / named (mean closest pair)
  differ by ΔE ≥ 12, one of them being what fills the screen in play (neighborhoods: land or named; historic
  districts: surrounding land); on the subway map (light land in every theme by design) the water must differ by ≥ 15
* `tools/tune_palette.py` now optimises against exactly these rules (`score()` in `check_themes.py`), for any of
  `sol`, `sel`, `sel2`, `selb`, so palettes stay close to the hand-picked colours.

## UX, performance, code (`round1_ux_perf_code.md`)

| # | Item | What changed |
|---|---|---|
| 1 S1 | Landscape phones lose zoom-in | The theme button is gone from the play zoom column (3 buttons again, as on main). |
| 2 S1 | Typing "t…" with nothing selected switched the theme | Bare **T** works only where no answer can be typed: the home screen, Learn, a finished map (`KM_HOST.answering()`). In a game, T is a letter (or, with nothing selected, the old "pick a place first" hint). **Alt+T** works everywhere (not in dialogs). Bare T matches `e.key` (layout-aware); Alt+T matches `e.code` (macOS gives "†"). Shift/Ctrl/Meta never switch. |
| 3 S1 | Import didn't apply the theme | `#igo` calls `retheme()` and `KM_THEMES.render()`. Tested: CSS variables and the Settings check mark follow at once. |
| 4 S2 | Movers clipped/hidden | Birds use `blitAny`; Great Lakes boats need `fits` (with a margin); the Harbor Day ferry needs `routeFits`; the historic-district steamer sails a `lane` (above the answer panel); Bay Lights ships need `fits`; fireworks need open water clear of coasts; the Henge sun respects `c.bottom`/`c.right`. Every theme scene calls `dist(s)` before these helpers. |
| 5 S2 | Half-moon looks like dark mode | Replaced by a pixel paint palette (with four paint dots). Following the user's later direction it sits in the header next to Settings and Pause (same size and style, home screen and game), with a hover tooltip naming the current theme and the keys, and beside "Theme" in Settings. It is no longer on the zoom column or the game card. On phones ≤ 360 px wide it shows on the home screen only (in a game the header would squeeze the map name and count); checked at 320 × 568, 375 × 667, 568 × 320 and 844 × 390 (`hdrfit.py`): no overlap, title never cut. |
| 6 S2 | Settings focus / radio keys | The list is built once per region; choosing only moves `aria-checked`, so focus stays. Roving `tabindex` (one tab stop) and arrow keys (with wrap) choose and move focus. Focus ring on `:focus-visible`. |
| 7 S2 | Reduced motion still animates water | `ft = REDUCED ? 0 : t / 350 | 0`. |
| 8 S2 | Merge with main | Main was merged twice (movers; then "Moving art is pinned to the map"), no conflicts left. |
| §1.1 | Tip text | Settings: "Shortcut: T when not typing (home screen, Learn, a finished map); Option+T (Mac) / Alt+T at any time"; on touch: "the palette button at the top switches themes too". The header tooltip says the same. |
| §1.1 | Theme block pushes other settings below the fold | Not changed: with Alitaptap gone the Philippine list is 3 rows; NYC (4) is the longest. Kept first because it is the setting people look for; revisit if the user finds it in the way. |
| §1.5 | Toast doesn't say the region | "Theme for New York City maps: Harbor Day (2 of 4)" when the region has several maps. |
| §2.2 | `themes.js` load order | `sanitize()` keeps the raw choices if `KM_THEMES` is missing; comment in `index.html`. |
| §2.2 | Old backups without themes; `save` handed over once | Documented in `docs/themes.md`; comment above `KM_HOST`. |
| §3.4 | Per-frame allocations | Parol: no `map()` per pixel (one reused colour/edge/tip array), lantern spots kept in one array, no `forEach` closure; beacon, starlight, fireworks, wake and steam colours hoisted to constants. |
| §4 | Art lookup fallback | `KM_ART[(th.arts && th.arts[artKey]) || artKey]`. |
| §4 | Card button mid-transition | `T.cycle` ignores taps while `KM_HOST.busy()`. Tested. |
| §6 | `swatch()` hard-coded biome | Read from `KM_HOST.land` (the engine's `BIOME[3]`). |
| §6 | `hw` regex duplication, unit test of `clean()` | Not changed (S3): `hw` stays optional per theme so the original palettes stay untouched; `clean()` is exercised by `themetest.py` (damaged and removed ids). |
| §3.4 | Evict buffers of scenes not on screen | Not changed (optional; ~0.3-0.5 MB per visited scene). |

## Dragging: decorations stay on the map (added after the reviews)

Main's "Moving art is pinned to the map" was merged; every theme scene now follows it:

* found once and then anchored to the map (`spot()`: `keepSpot`/`pinSpot` on flat maps, longitude/latitude via
  `unGeo`/`geo` on the globes): the Park Poster sun, the Manhattanhenge sun and its rays, the parols, the Laguna
  Dawn reflection; fireworks are launched once and carried with the globe (bursts beside the globe stay in the sky);
* hashed by map position instead of screen position (`picks()`): sparkles, starlight on the water, raindrop rings,
  snow lying on the surrounding land; the lake-effect snow bands are computed in map units;
* geographic already: Great Lakes boats, the ferry, ships at anchor, fish pens, pines, saguaros, aurora ovals,
  the desk-globe graticule; the steamer's lane is cached in map units by main's `lane()`;
* screen-anchored on purpose (sky and weather): falling rain and snow, birds, the aurora's rays beside the globe,
  the sunset glow on the horizon, the skylines along the bottom (as in the original looks).

Checked with `km-themes-test/drag.py` (a slow drag, six frames per game and theme).
