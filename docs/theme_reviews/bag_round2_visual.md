# Baguio themes and NYC themes: round 2, visual review

Independent reviewer, round 2, branch `bthemes` (head `df80631`, main merged in). No app code was changed.

**Read:** `docs/themes.md`, `docs/theme_checks.md`, `bag_round1_visual.md`, `bag_round1_response.md`, `web/js/themes.js`,
the Baguio scenes and the BENGUET sprites in `web/js/art.js` (lines 1181–1367), the scatter/speckle code in `scene.js`,
and `tools/check_themes.py`.

**Ran:** `python3 tools/check_themes.py` (exit 0, `themes failing: 0`); `-v` for the per-rule values quoted below.

**Looked at:** every image in `/home/claude/bthw/shots_r2/`, including the `nycside_*` sheets (nyc | nysub | nyhd).

**Own evidence** (`/tmp/r2v/`, scripts `s.py`, `g.py`, `calc.py`; ΔE is CIEDE2000 from the checker's own `de`/`sim`):
- `shots/<game>_<theme>_named.png`: phone 390x844 @2x, 60 % of places named (seeded), for bag, nyc, nyhd, nysub.
- `shots/<game>_<theme>_blink{0..3}.png` and `<game>_<theme>_blinks.png`: the selection at 140 ms steps.
- `shots/<game>_<theme>_zsel.png`: zoomed in two steps after selecting.
- `shots/OLD_nyhd_<theme>_named.png`, `OLD_nyhd_named.png`: the historic-districts map at `b51f0c5` (before the NYC
  unification), same seed and view, for a before/after comparison.
- Crops: `lights_lt.png`, `lights_edge.png` (Hillside Lights), `fog_edge.png`, `fogz.png` (fog near the city),
  `pines_fog.png`, `pines_bloom.png`, `ghost.png`, `g_bloom.png` (sprites), `bloom_top.png` (La Trinidad, Panagbenga).
- Sheets: `bag_named.png`, `bag_zsel.png`, `bag_phone_{play,home}.png`, `bag_thumb_phone_play.png`, `nyc_named.png`,
  `nyhd_named.png`, `nyhd_zsel.png`, `nysub_zoom.png`.

## Verdicts

| Theme | Verdict | One line |
|---|---|---|
| Baguio · City of Pines (original) | keep | Unchanged, exempt. |
| Baguio · Panagbenga | **ship** (minor) | Every round-1 must-fix done. Festive named colours, a strong lemon blink, the float is placed well, and the drifts now read as flowers. The pines read as palm trees (all Baguio themes), and the beds still read as "≡" chips. |
| Baguio · Fog Season | **ship** (minor) | The dithered fog is now pixel art; it fades out at the city and covers less. Palm-like pines here too. |
| Baguio · Hillside Lights | **ship with one should-fix** | The glow is fixed: warm, dithered, no gaps. The lit city is the most striking Baguio look. But the La Trinidad clusters still read as a starry sky, not towns. |
| NYC · Classic | keep | One night look on all three maps. On nyhd, brown districts on slate read well. |
| NYC · Harbor Day | ship | Clear, sunny, and reads as one region. On nyhd the dark-brown districts are heavy but very legible. |
| NYC · Manhattanhenge | ship | Outside land, lines over rose water and the sun are all fixed. On nyhd, lilac districts on peach work. |
| NYC · First Snow | **don't ship nyhd as is (must-fix)** | The nyc and subway maps are fine. On the historic-districts map the pale-lilac districts nearly vanish into the white city, and are identical to cemeteries for protan/deutan players. |

## Round-1 visual items, verified in pixels

| # | Round-1 item | Status | Evidence |
|---|---|---|---|
| 1 | Panagbenga named colours dark/bruised; protan navy~violet 5.0 | **Fixed** | `bag_named.png` col 2: rose, plum, cobalt, teal, sky, tangerine; none dark. Checker: named~named protan 14.9, deutan 13.7. |
| 1b | Panagbenga blink weak | **Fixed** | `bag_bloom_blinks.png`: lemon (226,240,96) ↔ slate-teal, blink 63.7, B~named 43.0. Phase A on the pine hills is the weakest moment (blink A~surrounding 20.2); the near-black outline carries it. Acceptable. |
| 2 | Lights dark gaps at the city edge | **Fixed** | `lights_edge.png` (4x NEAREST): the first glow step starts on the border pixel; no navy slivers on any edge. |
| 2b | Lights glow taupe and flat | **Fixed** | Orange (255,150,60) at .42→.09, Bayer-dithered between steps; it reads as lamplight spill, not a drop shadow. |
| 3 | Fog smooth gradients, too much, softens the city edge | **Fixed** | `fog_edge.png`, `fogz.png`: 4 dithered steps, the edge always on dark pine; banks cover about 30 % (`bag_phone_play.png` col 3). |
| 4 | Float under "Tuba", touching the panel / edge | **Fixed** | Phone play: top of La Trinidad, clear of labels. Desktop: top-right, clear. Phone home: 2x, clear of the header and arrows. |
| 5 | Subway henge outside~boroughs 11.0; sun under the header | **Fixed** | outside~boroughs 19.2; `nycside_henge_desk_play.png`: sun over NJ, clear of the header on all three maps. |
| 6 | Lights land L*; lilac~sky deutan 1.0 | **Fixed** | Land L* 58.1; land~named deutan 17.5; cobalt replaces lilac. |
| 6b | Lights read as stars | **Partly fixed** | See Hillside Lights below. |
| 7 | Drift texture and bed chips | Drifts **fixed**; beds **partly** | `bloom_top.png`: drifts are clusters of sunflower heads that read as flowers. Beds are fewer and mostly in La Trinidad, but pairs of 4x5 striped blocks still read as "≡" glyphs or flags. |
| 8 | Harbor Day outside land reads as park | **Fixed** | Neutral grey (176,178,168); outside~parks 21.8, ~cemeteries 18.1. |
| 9 | Snow floes read as snowfall | **Fixed, new issue** | They are now plates (`nysub_zoom.png` col 4), but in the park colour; see First Snow. |
| 10 | Re-shoot `bag_classic_*` | **Done** | Palette button present. |

## Thumbnail tests

**Baguio** (`bag_thumb_phone_play.png`, 90 px wide):
- All four themes separate at a glance: sage + cream, deep pine + blush + yellow flecks + float, teal-grey + white
  banks, navy + glowing copper block.
- Round 1's weak pair (Classic vs Panagbenga) is now clear: surrounding colours ΔE 15, and the float and drifts show
  even at thumbnail size.
- Zoomed inside the city (`bag_zsel.png`), the surround still identifies each theme: lemon flecks, fog, and the glow
  band.

**NYC, 4 themes × 3 maps** (`nycside_*_phone_{home,play}.png`, `nyc_named.png`, `nyhd_named.png`):
- **Yes, the three maps now read as one region.** Each theme has the same water texture, outside land, parks and
  skyline strip on every map. The subway is a lighter tone of the same land, and the same sun or snow appears on all
  three. Swiping nyc → nysub → nyhd on the home carousel feels like one place in one weather. This is a clear gain
  over round 1.
- Across themes, all four are instantly distinct by water colour (navy / blue / rose / slate-navy).
- One weak spot: **Manhattanhenge and First Snow use the same district fill on nyhd**: (216,200,230) vs (210,200,230),
  ΔE **2.1** (checker `vs First Snow: land 2`). The backgrounds keep the themes apart, but the districts themselves are
  the same lilac in both.

## Baguio · Hillside Lights: do the clusters read as towns?

**Mostly no, at the views people actually use.** Evidence: `lights_lt.png`, `bag_lights_desk_play.png`,
`bag_phone_home.png` col 4.

What works:
- The **near-city carpet** inside the glow band (pairs of windows on the slopes, `lights_edge.png`, `bag_zsel.png`
  col 4) reads as houses on the hillsides. This is convincing.

What does not:
- **La Trinidad** at the phone play and home views shows about 60–80 single warm or cold pixels in loose groups of 4–8
  over about 10 px, on a flat near-black. Without a ground cue, the eye reads a sky: on the home screen the upper half
  looks like a starfield over a glowing city.
- On the desktop play view the far towns are isolated dots: a sparse starfield.
- The reasons, from the code (`baglights`):
  - lights come from `speckle(3, …)`, so at most one candidate per 3x3 cell; a cluster of radius 3.5–7 holds only
    about 5–10 lit pixels, spread out;
  - one of four colours, HL[3] (236,240,255), is a cool blue-white, a star colour;
  - every light twinkles (α .6–1 on a 4–9 s cycle), which is what stars do;
  - outside the glow, lights are single pixels with no pairing.

Fixes (should-fix, in this order):
1. Inside a settlement disc, draw each lit point as a 2x1 or 1x2 pair (as near the city), and use a 2-px lattice in the
   core so a town is a compact lit blob, not a scatter.
2. Under each settlement, lay a faint warm pool: the same glow colour at α ≈ .08–.12, dithered, radius ≈ the disc. This
   is the town's sky-glow; it tells the eye "ground", not "sky".
3. Drop the cool-white HL[3] outside the glow band (keep it as a rare street light inside the carpet). Twinkle only
   about 1 in 6 lights; the rest stay steady.
4. Optional: string 3–6 lights along a line (a road on a contour) between La Trinidad's clusters and the city's
   northern edge.

Other Lights notes:
- Selection (`bag_lights_blinks.png`): white ↔ (51,58,86) with a magenta outline. The dark phase at the city edge sits
  next to the near-black hills (blink B~surrounding 18.3), but the outline carries it. Fine.
- The city's unnamed colour (176,130,100) reads as copper or terracotta rather than "lamplit". With the glow it works.
  No change needed.

## Historic districts (nyhd): does the shared NYC look hurt readability?

Before/after at the same view and progress: `OLD_nyhd_named.png` (b51f0c5) vs `nyhd_named.png` (now), plus
`nycside_*_phone_home.png`.

**Before:** every theme used one terracotta district fill on a single context colour, so the districts were the only
filled shapes on the map.

**Now:** the districts compete with parks, cemeteries and airports drawn in each theme's `kc` colours. Readability then
depends entirely on the district fill each theme chose:

| Theme | District fill | vs city (normal / protan / deutan) | vs nearest other kind | Reads? |
|---|---|---|---|---|
| Classic | brown on slate | surrounding~land 23.2 | parks dark green | **yes**: as good as the old map. |
| Harbor Day | (96,60,52) on cream | 56.5 / 56.0 / 52.4 | parks green 40+ | **yes**: very legible. Heavy "burn marks" look at the home view, but small districts are easiest to find in this theme. |
| Manhattanhenge | (216,200,230) on peach | 27.1 / 29.2 / 29.7 | cemetery tritan 11.1 | **yes**: lilac on peach is clear. |
| First Snow | (210,200,230) on (230,236,245) | **13.6 / 9.9 / 8.9** | **cemetery 11.3 / 1.3 / 2.6**; park 14.0 / 4.6 / 6.5 | **no** |

**First Snow on nyhd is a regression.**
- In `nycside_snow_phone_home.png` (right) the map's own subject almost disappears: the pale-blue parks are the most
  visible shapes, and the districts are faint lilac smudges. `nyhd_named.png` col 4 shows the same at play zoom.
- Under protanopia and deuteranopia an unnamed district is the same colour as a cemetery (ΔE 1.3 / 2.6). Those players
  will tap cemeteries thinking they are districts.
- The old Snow nyhd (terracotta on white) was among the most readable.

**Must-fix:**
- Give First Snow's nyhd district fill a mid-tone that stands off the white city and the icy kinds. For example, a
  warm brick or rose such as (196,120,110) or (184,110,130), in keeping with "warm windows" against snow.
- Target: ≥ 20 normal and ≥ 15 protan/deutan vs boro, park, cemetery and airport. Re-check it against the six named
  colours (≥ 15) and the blink fills (≥ 25).
- This also ends the henge/snow fill collision (ΔE 2.1).

**Should-add (checker):** an nyhd rule that the unnamed district fill is ΔE ≥ 18 (normal) and ≥ 12 (protan, deutan)
from every `kc` colour drawn on that map. Today `surrounding~land` 11.3 passes because the minimum is 10.

The named colours on nyhd are fine in every theme: small named districts become solid coloured squares, and unnamed
ones keep cream frames. For a deuteranope, Classic's inherited weak pairs (named~named protan 3.2, deutan 3.5) are
still there. They are reported by the checker and exempt as the original, but note that nyhd's classic previously had
its own set.

## NYC · First Snow (nyc, nysub)

- The nyc and nysub maps are good: navy harbour, white city, falling snow, lit skyline. Lines over the navy water are
  legible (water~lines 15.0).
- **The floes are now in the park colour.** Floe (164,190,220) vs snowy park (164,186,216) is ΔE ≈ 1. In Jamaica Bay
  (`nysub_zoom.png` col 4) the floes look like more marsh islands or parks, not ice. **Fix (minor):** make the plates
  whiter and greyer with a 1-px darker underside, e.g. top (236,242,250), body (200,212,228), shadow (120,140,170), so
  they read as ice lying on water and differ from parks (target ≥ 12).

## NYC · Manhattanhenge, Harbor Day, Classic

- **Henge:** the shared rose water is fine under the MTA lines at play and zoom (`nysub_zoom.png` col 3; water~lines
  13.2, the minimum).
  - The sun is on the 280–318° bearing, over NJ on every map, clear of the header and zoom buttons, on phone and desktop.
  - One small point: on the phone nyhd play view (`nycside_henge_phone_play.png`) the sun sits right at Manhattan's west
    shore, about 4 px from the playable land. Allow ≥ 8 px clearance from playable land, not only from labels.
- **Harbor Day:**
  - The gulls rarely appear (0 seen in my shots), so the theme rests on palette, sparkles and skyline. It still reads as
    "sunny harbour".
  - The nyhd dark brown is the heaviest element on the screen. Acceptable for legibility; optionally lift it to about
    L* 35 (e.g. (120,74,62)).
- **Classic:** night harbour on all three. The subway's pale-moonlit boroughs with the MTA lines are good.
  `subway airports~boroughs` is 8.2 (minimum 5).

## Baguio · Panagbenga and Fog Season: remaining items

1. **The Benguet pines read as palm trees.** (Panagbenga, Fog Season; should-fix, also cultural.)
   - Evidence: `pines_fog.png`, and `bag_bloom_desk_play.png`, where they are unmistakably palms.
   - At 6x8–6x10 px, a bare 1-px trunk under a small round crown with drooping side pixels is the universal pixel-art
     palm. For "the City of Pines" in a lowland-palm country, this is the wrong silhouette.
   - The sources are right that the tree is high-crowned, but the sprite needs pine cues:
     - make the crown taller than wide (3–4 rows) with **horizontal branch tiers**: alternate wide/narrow rows, with
       1-px gaps showing between tiers;
     - put one or two short side branches on the upper trunk;
     - keep the crown edge flat or slightly up-curved, never drooping (remove the `a.` tips below the crown rows);
     - use a cooler, bluer needle green.
   - Also raise the share of the young conical variant to about 30 %.
2. **Flower beds:**
   - They still read as "≡" chips or little flags (`bloom_top.png`).
   - One bed touches the "La Trinidad" label, and two sit under the header on the phone home view (`bag_phone_home.png`
     col 2). Keep beds ≥ 6 px from label boxes and the safe box (reuse `uiKeep`).
   - To read as fields: draw the beds as one 9x5 block with **3 stripes in one flower colour and soil rows**, without the
     gap column and the second colour; or add a 1-px green border (field edge).
3. **Faded "ghost" sprites:**
   - Some pines and flowers draw at partial alpha as a steady state (`ghost.png`, `g_bloom.png`: unchanged after 1, 3 and
     6 s).
   - This is the framework's level-of-detail fade (`scatterTile` `k_i` with `RAMP`), not a theme bug, and the original
     has it too. In pixel art, half-transparent trees look like rendering errors.
   - Low priority, framework-wide: snap to 0 / .5 / 1 dithered, or finish the ramp faster.
4. **Fog Season.** No further visual issues. Drift speed (1 home px / 260 ms) is calm. Selection: purple ↔ near-black
   with an orange outline, clear on the pale city (`bag_fog_blinks.png`).

## Cross-cutting

- **Motion:**
  - I did not re-run the motion suite. The builder reports 200 pass / 0 fail, and the code still honours `still()` in
    fog, lights and petals.
  - The only calmness note is Lights' twinkle on every light: it is the star cue (see above).
- **Decorations over UI and labels:**
  - The float is clean.
  - Beds touch a label and the phone home header (minor).
  - The sun is close to playable land on nyhd phone (minor).
  - No decoration covers a tiny-place marker in any shot.
- **Markers:** the cream frames (unnamed) and solid colour squares (named) stay clear in every theme and map.
- **Page errors:** none in any of my runs.

## Prioritised fixes

1. **Must, before shipping:** First Snow on nyhd: replace the pale-lilac district fill with a mid-tone warm fill. It
   must be ≥ 20 / 15 / 15 (normal / protan / deutan) from the city, parks, cemeteries and airports. This also ends the
   henge/snow fill collision. Add the matching checker rule.
2. **Should:** Hillside Lights: settlements as compact paired-window blobs over a faint warm pool; no cool-white or
   twinkle in the far field.
3. **Should:** Benguet pine sprites: tiered, up-curved crowns and side branches, so they are not palms (Panagbenga,
   Fog Season).
4. **Minor:** First Snow floes: whiter, with a shadow, ≥ 12 from park colour.
5. **Minor:** Panagbenga beds: single-colour striped fields with an edge; keep clear of labels and the safe box.
6. **Minor:** Henge sun: ≥ 8 px from playable land as well as from labels.
7. **Optional:** Harbor Day nyhd district fill a touch lighter. Framework: no steady-state partial-alpha sprites.

## Recommendation

- **Ship** the Baguio themes (Panagbenga, Fog Season, Hillside Lights) and the NYC themes on the neighbourhoods and
  subway maps. Every round-1 visual must-fix is fixed in pixels. Items 2–3 are worth doing, but neither blocks play.
- **Don't ship First Snow on the historic-districts map** until fix 1 is in. It is a one-colour change plus a checker
  rule, after which the whole set can ship.
- The unification itself is a success: the three NYC maps now read as one region in every theme, and nyhd stays as
  readable as the old engraved atlas in Classic, Harbor Day and Manhattanhenge.
