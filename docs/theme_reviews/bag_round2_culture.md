# Baguio themes and the unified NYC themes: round 2, cultural sensitivity and factual accuracy

Independent reviewer, round 2. Branch `bthemes`. No app code was changed.

Inputs read: `docs/themes.md` (NYC and Baguio sections, review status), `docs/theme_reviews/bag_round1_culture.md`,
`bag_round1_response.md`, `web/js/themes.js` (`nyc`, `bag`), `web/js/art.js` (`BENGUET`, `bagbloom`, `bagfog`,
`baglights`, `cityDist`, `floatFrame`, `uiKeep`, `subSun`, `sunItem`, `harbourGulls`, `floes`, the NYC theme loop, the
leftover `buildSkyline(hist)`). Screenshots in `/home/claude/bthw/shots_r2/` that I looked at:
`bag_bloom_{phone_home,desk_home,phone_play}`, `bag_fog_{phone_home,phone_zoom}`,
`bag_lights_{phone_home,desk_home,land_home,phone_play,desk_zoom}`,
`nycside_{classic,henge,snow}_phone_home`, `nycside_{henge,day}_phone_play`, `nyc_nyhd_snow_phone_play`. I also
enlarged crops of `bag_bloom_phone_home` (around Tuba) and `bag_fog_phone_home` (lower left) at 2x nearest-neighbour.

## Summary

| Theme | Verdict | Main reason |
|---|---|---|
| Baguio: City of Pines (original) | **Approve** | Unchanged. It uses its own cone `PINE` sprite, not the new `BENGUET` sprite. |
| Baguio: Panagbenga | **Minor fix** | All round-1 items are fixed in the art and the note. One must-fix is shared with Fog Season: the new "Benguet pine" reads as a **palm tree**. |
| Baguio: Fog Season | **Must fix** | The redrawn pine reads as a coconut palm, and the scatter lays it out in plantation rows. In the theme sold as "the tree behind the City of Pines name", this turns Baguio's highland pine identity into lowland coconut country. |
| Baguio: Hillside Lights | **Minor fix** | The source inversion is fixed, La Trinidad is visibly denser, and the theme has its own UI shell. The "city aglow" is a flat terracotta that reads as clay, not lamplight, especially when zoomed in. Two small doc wording points. |
| NYC: Classic (unified) | **Approve** | Night harbour on all three maps. Districts get a brownstone fill, which is a fair stand-in for the retired row (see the historic-atlas section). |
| NYC: Harbor Day | **Approve** | Gulls are now over open water only. The note is true on every map. Brownstone-brown districts are a nice historic nod. |
| NYC: Manhattanhenge | **Approve** | The round-1 must-fix is fixed. On every map the sun now sits west-northwest of Midtown over the Hudson and New Jersey (bearings 280 to 318°, preferring 299°, as AMNH gives). |
| NYC: First Snow | **Approve** | The note says "a little ice", the floes are sparse plates, and NASA's January 2026 cold snap is cited. Districts stay readable in play, but are faint at the home view. |

Overall: **don't ship yet. Ship once the Benguet pine sprite is redrawn** (one sprite, shared by Panagbenga and Fog
Season). Everything else is minor and can ship as is or be fixed in passing.

Ibaloi and Cordillera imagery: **still clean**. No textiles, costumes, Bendian dancers, bahag, rice terraces, Igorot
figures, jeepneys or "Summer Capital" shorthand anywhere in the art or the Settings notes. The float has no riders.
The words "summer capital cordillera" appear only as search keywords in `app.js` `KEYW.bag`, which are not shown on
screen. That is fine.

Answer give-aways: **none found**.
* Baguio decoration is drawn only on context land (`cf[id]`, `surface: 'ctx'`).
* Hillside Lights' amber is the theme's `land`, the one colour of every unnamed barangay, so it follows no border.
  Its glow uses the city's *outer* distance (`cityGrid`: `f.req ? 0 : 255`), which is not an answer.
* Fog Season thins near the city edge only.
* `floatFrame` keeps 10 px from every label, the barangays' own labels included (`uiKeep(P, 10, true)`).
* The NYC sun is never placed on a borough, neighbourhood, district, park, line or station (`outsideF` / `id === -1`).
  Its rays are drawn only where `ids[i] === -1` (open water).

## Round-1 culture items: checked in the art, not only the docs

| Round-1 item | Fixed in art? | Evidence |
|---|---|---|
| Panagbenga note said the hills are yellow with sunflowers in February | **Yes** | `themes.js` note: "Baguio's flower festival (February into early March): the wild sunflower, its symbol; La Trinidad's flower farms; a float of flowers". The drifts are thinner whole heads (`driftTile`, threshold 1.2, density falloff). |
| Festival runs into early March | **Yes** (note). Doc wording is slightly off. | 2026: opened 1 February, grand floral parade 1 March, closing 8 March (PhilstarLife). 8 March 2026 is the *second* weekend of March, so the doc's and code comment's "to the first weekend of March" is not exact for 2026. The note's "into early March" is right. |
| Landscape read as a lawn | **Yes** | `ctx [62,110,76]`, a deep pine green. `bag_bloom_phone_home.png` reads as forested hills. |
| Flower farms everywhere | **Yes** | `bag_bloom_phone_play.png`: about 9 bed pairs in La Trinidad, about 2 elsewhere (the 8 % rare plot). That matches La Trinidad supplying "most of the Philippines' strawberries and cut flowers" (Wikipedia). |
| Pine was a generic tiered "Christmas tree" | **Changed, but now a different misreading** | See Fog Season. The sprite now reads as a palm. |
| "in tiers" unsourced | **Yes** | Removed. The doc cites the trunk and branchlet wording from Wikipedia. |
| Fog Season overlaps City of Pines | **Yes** | Dark teal, dense stand, dithered banks and drizzle. Clearly distinct from the mid-green original. |
| Fog banks were regular stripes | **Yes** | `bag_fog_phone_home.png`: broken lenses and banks, no diagonal stripe pattern. |
| Hillside Lights inverted its source | **Yes** | The city itself is lit (amber `land`) and glows onto its edge. The source places the lights on "Baguio City's hills". |
| Hillside Lights read as a starfield | **Mostly** | Background speckle is down from 0.05 to 0.012 / 0.003. `bag_lights_phone_play.png`: La Trinidad is clearly denser than Tuba. At the home view the hamlets still read partly as scattered stars, but no longer as a uniform sky. |
| Hillside Lights reused Bay Lights' shell | **Yes** | `css ['#061210','#0c211e','#25504a','#ffc46a','#ff9a5a']`, a blue-green pine night. |
| Red and green Christmas lights | **Yes** | Removed. `HL` is warm whites and ambers plus one cool white. |
| Manhattanhenge sun in the south-west | **Yes** | `subSun` searches bearings 280 to 318° from Midtown (−73.985, 40.758) and scores the bearing nearest 299 highest. `nycside_henge_phone_home.png`: the sun is over New Jersey, north of the Passaic label, west-northwest of Midtown on all three maps. `nycside_henge_phone_play.png`: over the Hudson west of Midtown on the subway map, and west of Central Park's south end on the districts map. |
| Shared notes untrue on the subway map | **Yes** | The skyline now stands on water and outside land on the subway map too, so "sunlit towers" and "warm windows" are true there. |
| Gulls over land | **Yes** | `harbourGulls`: authored open-water spots, kept only with `M.wd ≥ 3*need`, circling there. |
| "First Snow" against river ice | **Yes** | Note: "a little ice on the rivers". The floes are sparse whole plates. The doc cites NASA. |
| Add AMNH and NASA sources | **Yes** | In the `docs/themes.md` Review status section. |

## Verified facts (WebSearch / WebFetch, this round)

| Claim | Finding | Status |
|---|---|---|
| Panagbenga: February into early March | PhilstarLife 2026 guide: opening parade 1 February; street dance "by the end of February"; grand floral parade 1 March; closing 8 March with the "Flower in the Sky" fireworks. | Note OK. The doc's "first weekend of March" is off by a week for 2026. Say "into early March". |
| Sunflower (*Tithonia diversifolia*) is the festival's symbol; blooms October to late January; scarce now | Round-1 sources (Inquirer, Eurasia Review, Wikipedia) are unchanged and cited. The note now presents it as "its symbol". | OK |
| Benguet pine form | Wikipedia: "30–35 m … straight, cylindrical trunk", branchlets "horizontal to upcurved". Useful Tropical Plants (tropical.theferns.info): "The crown is pyramidal when young, becoming **rounded** with age", bole "free of branches for 15–20 metres". conifers.org: "straight, cylindrical bole". | The bare trunk is right. A **rounded, full** crown is right. The sprite's sparse, flat, drooping crown is not (see below). |
| Fog season June to October | Rappler and Wikipedia, as in round 1. | OK |
| Hillside lights source | Lakad Pilipinas: "tiny lights flicker on one after another from the houses that sits on across Baguio City's hills"; "twinkling like Christmas lights on December nights". La Trinidad is not mentioned. | The theme now matches. The doc's quotation drops "that sits on" without an ellipsis. Quote it exactly, or use "…". |
| La Trinidad density and position | Wikipedia: 142,925 people (2024), 70.04 km², 2,041/km², "bounded by Baguio on the south", within Metro Baguio. Tuba: 166.46/km² (2024). | OK. "Thickest in La Trinidad" is well grounded. |
| Manhattanhenge | AMNH: full sun 29 May and 11 July 2026; half sun 28 May and 12 July; "299.1 degrees is our chosen azimuth"; grid "rotated 30 degrees east from geographic north"; views "across the Hudson River to New Jersey". | OK, and the art now agrees. |

## Theme by theme

### Panagbenga: **minor fix** (plus the shared pine must-fix)

* Respectful and festival-specific: the symbol, flower farms in La Trinidad, a riderless float of flowers, and
  petals. No Ibaloi dance or dress. This is good.
* The pine scatter uses `PPINES = BENGUET(PGP)`, so it carries the palm problem. In the enlarged crop of
  `bag_bloom_phone_home.png` around Tuba, the trees read as palms among sunflowers, which looks like a tropical
  lowland scene. Fixed by the shared sprite fix below.
* Low: the float is placed on La Trinidad's hills (top right of the home view). The real parade runs through the
  city's streets (Session Road). The note does not say where the float is, and the barangays cannot be drawn on, so
  this is acceptable as a home-view emblem. Do not add any copy that says the parade is in La Trinidad.
* Doc and code comment: change "to the first weekend of March" to "into early March" (2026 closed 8 March).

### Fog Season: **must fix**

* **The Benguet pine reads as a palm.** `BENGUET` mature variants put a small crown, 4 to 6 rows tall, on a long
  bare 1 px trunk, with stray crown pixels hanging *below* the crown on both sides of the trunk (`'.a.t.a'`,
  `'a..t..'`, `'..t.a.'`). At 2x, `bag_fog_phone_home.png` (lower left) shows a grove of coconut palms with drooping
  fronds. The `fpines` scatter (cell 7) also comes out in near-even rows, which makes it look like a **coconut
  plantation**. For a Filipino viewer this is the exact opposite of Baguio: the City of Pines' identity is the cool
  pine highland, set against the lowland coconut belt. Round 1 asked for a tall bare trunk (now right). The crown
  is what fails.
* Fix (sprite only, no engine change):
  * Make the crown **full and rounded or ovoid**, widest at or below its middle, and tapering *into* the trunk at
    its base. Use no pixels below the crown's bottom edge except the trunk. Palms are widest at the top with tips
    hanging down. Pines are not.
  * Make the crown about 55 to 65 % of the tree's height. The bole is "free of branches for 15–20 m" of 30–35 m,
    so the crown is roughly the top half.
  * Give the crown a crown-dark shade (`A`) in two or three horizontal clumps at different heights on alternate
    sides. That gives the irregular, horizontal-branchlet look without fronds.
  * Example mature variant (7 x 11):
    `'..aaa..', '.aAAAa.', 'aAAaAAa', 'aAAAAAa', '.aAAAAa', 'aAAAAa.', '.aAAAa.', '..aAa..', '...t...', '...t...', '...T...'`
    Plus one lopsided and one taller variant in the same spirit. Keep the young conical tree.
  * Jitter scatter positions within each cell by ±2 px (or use the hash to offset), so the stand reads as forest,
    not rows.
* Check: after the change, enlarge a crop of `bag_fog_phone_home` and `bag_bloom_phone_home`. The trees should be
  recognisably conifers at the phone home scale.
* Everything else in Fog Season is accurate and respectful: weather, not hazard; dithered banks; barangays clear.

### Hillside Lights: **minor fix**

* The source is now followed. The city itself glows and spills onto the hills, with the neighbours' lights
  densest in La Trinidad. Both are backed by Lakad Pilipinas and the Wikipedia densities. Calling it any night,
  not December, and removing the red and green lights is the right call.
* **The "city aglow" reads as clay or cardboard, not lamplight.** `land [176,130,100]` is a muted terracotta. At the
  home view the halo carries the "glow" (`bag_lights_phone_home.png`). Zoomed in (`bag_lights_desk_zoom.png`) the
  screen is almost all flat brown, and nothing says night or lights. This does not misrepresent anything, so it is
  not a must-fix. But the theme's main claim, "the city aglow", is weakly delivered. Options, in order:
  1. Move the land towards a warmer, more luminous amber (more saturation, a little lighter), inside the visual
     reviewer's contrast limits against the named colours.
  2. Or add a very sparse, **even** window speckle on unnamed city land: one probability everywhere, hashed on map
     pixels, never related to barangay borders, size or density, and not drawn on named barangays. This was round
     1's option (b). It is answer-neutral if it is uniform. Only do it if it passes the label and border contrast
     checks.
* Doc: quote Lakad Pilipinas exactly ("…from the houses that sits on across Baguio City's hills") or mark the elision.
* At the home view the outlying hamlets still read partly as stars. That is acceptable now that La Trinidad's
  density and the near-city carpet give structure. The visual reviewer can judge it further.

### NYC: Classic: **approve**

* The night harbour on all three maps: navy water, slate city, lit skyline, the Empire State crown, the ferry.
  Accurate and recognisable. The subway keeps the MTA line and station colours, which are the game.
* Districts at night are brownstone (`app.js` `nyhd.land [140,96,88]` around them, districts distinct). That fits
  the historic-district game.

### NYC: Harbor Day: **approve**

* Blue harbour, the orange Staten Island Ferry when zoomed in, gulls only over open water
  (`nycside_day_phone_play.png` shows no birds on land), a neutral grey outside the city, so New Jersey is no
  longer one giant park.
* On the districts map the districts are dark brownstone `[96,60,52]` on a cream city. It is the most "historic"
  look of the four and reads well (`nycside_day_phone_play.png`, right).

### NYC: Manhattanhenge: **approve**

* Dates, azimuth and direction agree with AMNH. The disc sits over the Hudson or New Jersey on all three maps, never
  on a borough, line, station or district. The rays run at the grid's angle over open water only. The 29° in code
  against AMNH's "about 30" is fine.
* Small: the bearing window reaches 318°, which can look closer to north-west than west-northwest at some views.
  The scoring prefers 299°, and every screenshot I checked is within the window, so no action is needed.

### NYC: First Snow: **approve**

* Snow-white city, pale snowy parks, slate New Jersey, sparse floes, warm shore lights and snowfall. Plausible, and
  the note is honest ("a little ice").
* On the districts map the pale-lavender districts `[210,200,230]` are faint against the snow-white city at the
  home view (`nycside_snow_phone_home.png`, right). They are readable in play (`nyc_nyhd_snow_phone_play.png`). This is
  a visual or UX point, not a cultural one. Flag it for the visual reviewer.

## Retiring the historic-districts atlas look: is something place-specific lost?

Yes, a little, and it is acceptable.

* **What was lost.** The sepia engraving with water-lining, the paddle steamer and the brownstone row were the only
  props that spoke to *history*: 19th-century New York, the Landmarks Preservation era, the rowhouse fabric that
  most districts protect. The brownstone row in particular was specific to what the districts game is *about*.
  The Manhattan skyline that replaced it mostly shows 20th- and 21st-century towers (Empire State, One WTC). Few of
  the 131 districts are about those.
* **Why it is acceptable.** The user asked for one look per theme across the three NYC maps, twice, and that is the
  user's call. The unification also fixes real problems: one region instead of three, and notes that are true
  everywhere. The brownstone idea survives as the **district fill** in Classic (brownstone at night) and Harbor Day
  (dark brownstone by day), so the historic map still has a material cue tied to its subject. Nothing culturally
  wrong was introduced.
* **Optional, and within the user's rule.** Bring the brownstone row back as a *shared* prop: a short row of
  stoops and cornices in front of the skyline's base, on all three maps and in every theme's palette. That keeps "one
  look everywhere" and restores the one place-specific historic element. The code still exists
  (`buildSkyline(W, H, hist)` / `if (hist)` in `art.js`, and `skylinePal`'s `hist` branch). It is currently dead
  code: no caller passes `hist = true`. Either use it this way or delete it, and update the stale comment at the
  NYC skyline section header ("…the night harbor and the brownstones").

## Other small points

* `themes.js` header comment (lines 7–8): "(the subway map has no towers or windows)" is now false. The subway
  map has the skyline. Update it so it does not mislead future edits of the notes.
* `docs/themes.md` Baguio Panagbenga paragraph and the `art.js` comment: "to the first weekend of March" should be
  "into early March" (2026 closing: 8 March).

## Prioritized list

1. **Must fix: redraw the `BENGUET` pine** so it reads as a conifer (rounded, full crown on the top half, tapering
   into the trunk, nothing hanging below the crown), and jitter the scatter so stands are not in rows. This affects
   Fog Season and Panagbenga.
2. Minor: Hillside Lights. Make the city's amber read as lamplight (warmer and more luminous), or add an even,
   border-blind window speckle if it passes the contrast checks.
3. Minor (docs): Panagbenga end date wording. Exact Lakad Pilipinas quotation. Stale `themes.js` header comment.
   Stale NYC skyline comment.
4. Optional: a shared brownstone row in front of the skyline on all NYC maps, or delete the dead `hist` code.
5. For the visual reviewer: First Snow district fill faint at the home view of the districts map.

**Recommendation: don't ship as is. Ship after item 1.** That fix is one sprite plus a scatter jitter. Items 2 to 5
do not block.

## Sources consulted

* PhilstarLife, "A quick guide to the Panagbenga Festival 2026": https://philstarlife.com/index.php/living/236902-panagbenga-festival-2026
* Pinus kesiya, Wikipedia: https://en.wikipedia.org/wiki/Pinus_kesiya
* Pinus kesiya, Useful Tropical Plants: https://tropical.theferns.info/viewtropical.php?id=Pinus+kesiya
* Pinus kesiya, Gymnosperm Database: https://conifers.org/pi/Pinus_kesiya.php
* "The Lights Across Baguio's Hills", Lakad Pilipinas: https://www.lakadpilipinas.com/2011/06/baguio-lights-across-baguios-hills.html
* La Trinidad, Benguet, Wikipedia: https://en.wikipedia.org/wiki/La_Trinidad,_Benguet
* Tuba, Benguet, Wikipedia: https://en.wikipedia.org/wiki/Tuba,_Benguet
* Manhattanhenge, AMNH Hayden Planetarium: https://www.amnh.org/research/hayden-planetarium/manhattanhenge
* Round-1 sources (Panagbenga Wikipedia, Inquirer, Eurasia Review, Rappler, Baguio Wikipedia, NASA Earth Observatory) were
  not re-fetched. The claims that rest on them are unchanged since round 1.
