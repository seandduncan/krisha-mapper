# Baguio themes and stronger subway themes: round 1, cultural sensitivity and factual accuracy

Independent reviewer, round 1. Branch `bthemes`. No app code was changed.

Inputs read: `docs/themes.md` (NYC, Baguio sections and sources), `docs/theme_reviews/bag_selfcritique.md`,
`web/js/themes.js` (`bag`, `nyc` groups), `web/js/art.js` (`bagbloom`, `bagfog`, `baglights`, `subday`,
`subhenge`, `subsnow`, `hengeSun`, `floatFrame`, `cityGrid`). Screenshots in `/home/claude/bthw/shots/` that I
looked at: `bag_{bloom,fog,lights}_{desk_home,phone_play,phone_sel,desk_zoom,phone_zoom,phone_home,land_home,land_play}`
(not all of each), `bag_classic_{desk_home,phone_play}`, `nysub_{day,henge,snow}_{phone_play,desk_home,desk_zoom}`,
`nysub_henge_{phone_home,phone_zoom}`, `nysub_day_phone_zoom`, `nysub_classic_phone_play`.

## Summary

| Theme | Verdict | Main reason |
|---|---|---|
| Baguio: Panagbenga | **Revise** | No cultural problems. But the in-app note says the wild sunflowers are on the hills in February, and they bloom from October to late January. The hills look like a flat lawn, not pine country. |
| Baguio: Fog Season | **Keep, with fixes** | Accurate and respectful. The pine sprite is a generic "Christmas tree" fir, not a Benguet pine. The theme overlaps a lot with City of Pines (pines and mist). |
| Baguio: Hillside Lights | **Revise (close to replace)** | The only source describes the lights on **Baguio City's own hills**. The theme puts them only on the neighbouring towns, and the city is a dark blob with a halo. At the opening view it reads as a starfield. It is the least specific to Baguio of the three. |
| Subway: Harbor Day | **Keep** | Accurate. Small problems: the Settings note promises "sunlit towers", which the subway map does not have, and gulls fly over land. |
| Subway: Manhattanhenge | **Revise** | On the phone play view the sun is placed in the **south-west** (Lower Bay, off Staten Island). Manhattanhenge sets in the west-northwest, about 299°, over New Jersey. The placement contradicts the theme's own premise. |
| Subway: First Snow | **Keep** | Plausible. Ice floes on the Hudson and East River happened in January 2026. Small mismatch between the note and what the map shows. |

Ibaloi and Cordillera imagery: **clean**. Nothing in the code or the screenshots shows textiles, costumes, the
Bendian, bahag, dancers, rice terraces, Igorot figures, jeepneys or "Summer Capital" tourist shorthand. The float
has no riders. That is the right call, and the documentation explains it well.

Answer leaks: **none found**. All Baguio decoration is drawn only on context land (`cf[id]` / `surface: 'ctx'`).
The warm glow in Hillside Lights traces the city's outer boundary, which is not an answer, and gives no
barangay-level information. The subway recolouring (`kc`) changes only parks, cemeteries, airports and land outside
the city, none of which is labelled. Lines and stations are untouched.

## Verified facts (WebSearch / WebFetch)

| Claim in docs / UI | Finding | Status |
|---|---|---|
| "Panagbenga" is Kankanaey for "season of blooming" | Wikipedia: "The term is of Kankanaey origin, meaning 'season of blooming.'" | OK |
| Festival in February | Wikipedia: "starts on the first day of February" and "concludes in the first weekend in March". Street dancing and float parades are in the last week of February. | Mostly OK. It runs into early March. |
| Logo is a spray of wild sunflowers; symbol is *Tithonia diversifolia* | Wikipedia: logo is "a spray of indigenous sunflowers". Inquirer: "its symbol has been the bright yellow sunflower (Tithonia diversifolia)". | OK |
| Floats covered in flowers | Wikipedia: "floats that are covered mostly with flowers". | OK |
| Street dance based on the Ibaloi Bendian, with costumes | Wikipedia: "inspired by the Bendian, an Ibaloi dance of celebration", "costumes such as bahag". | OK, and correctly left out |
| Wild sunflowers bloom about October to January | Eurasia Review: "bloom starting October and end late January". The same article says they "no longer dot the hills" because of urban sprawl and cutting for compost. | OK in `docs/themes.md`. **Contradicted by the in-app note** (see below). |
| Official flower is not claimed | Inquirer (council still debating, ordinance deferred) disagrees with Wikipedia ("Everlasting and sunflower are the city's official flowers"). | The theme is right to claim neither. |
| Rainy season June to October | Wikipedia (Baguio): "extraordinary amount of precipitation during the rainy season from June to October". Rappler: "June to October is usually the 'dead season'". Fog "so thick you wouldn't see the person you are talking to", "like walking on clouds", "wettest city in the country". | OK |
| "nepnep" | Rappler: "a Cordillera term for seemingly eternal drizzling". The language is not named. | Leaving it out of the UI is right |
| Benguet pine: "tall, straight, in tiers" | Wikipedia (*P. kesiya*): up to 30 to 35 m, "straight, cylindrical trunk"; "branchlets horizontal to upcurved"; Baguio is "noted for large stands of this tree". Nothing supports **"in tiers"**. | Partly supported |
| Hillside lights, "twinkling like Christmas lights" | Lakad Pilipinas: "the houses that sits on across **Baguio City's** hills", a photo captioned "Glowing Hills Along Baguio City Hall". No mention of La Trinidad or other towns. | **The theme draws the opposite**: neighbouring towns only |
| Manhattanhenge late May and mid-July; grid about 29° | AMNH 2026: full sun May 29 and July 11, half sun May 28 and July 12. Grid "rotated east of north by about 30 degrees", azimuth "299.1 degrees". The view is "across the Hudson River to New Jersey". | Dates OK. 29° is fine (AMNH rounds to 30). **The sun's position on screen is wrong** (see below). |
| Ice floes on the rivers and bay | NASA Earth Observatory, 28 January 2026: "Ice is abundant in the Hudson River and visible in smaller amounts in the East River", after more than a week below freezing; NYC Ferry was suspended. | Plausible for a cold snap |

## Theme by theme

### 1. Panagbenga: **Revise**

What works:
* It focuses on flowers, the sunflower symbol and a float with no figures. This is the respectful way to evoke the
  festival without borrowing Ibaloi dance or dress. The code comment says why ("not ours to borrow as
  decoration"). Good.
* Flower-farm beds (roses, everlastings, chrysanthemums) match the Inquirer cut-flower source.
* The float is the most place-specific element. It does read as a flower float (sunflower on top, banded flower
  deck, leafy skirt).

Problems:
1. **The note contradicts the bloom season (factual).** `themes.js`: "February's flower festival: wild sunflowers
   on the hills". By the doc's own source, *Tithonia* blooms October to late January. The same source says the
   sunflowers have mostly gone from the hills. The screenshots show dense yellow drifts (`bag_bloom_phone_home.png`,
   `bag_bloom_land_home.png`). Using the symbol is fine. Stating that the hills are yellow in February is not.
2. **The landscape is not Benguet.** The context land is a flat, saturated spring-green (`ctx [118,170,84]`) with
   only a few pines. It reads as a lawn or meadow (`bag_bloom_desk_home.png`). The towns around Baguio are steep,
   pine-forested mountains with vegetable terraces, and February is the cool dry season, not a spring flush. This
   theme could be any flower meadow. It is less specific to Baguio than City of Pines.
3. **Flower farms are spread evenly over every town, including Tuba and Itogon.** The cut-flower farms are
   concentrated in La Trinidad (Bahong and elsewhere). The original look already places strawberries
   specifically in La Trinidad, so the engine can do this.
4. **The drifts read as yellow noise or pollen clouds,** not shrubs. *Tithonia* is a head-high shrub with large
   flower heads. This is more visual than cultural, but on a phone the drifts are the theme's main signal.
5. Small point: the festival ends on the first weekend of March, and some recent Grand Float Parades fell in early
   March.

Fixes:
* Change the note to something like: *"Baguio's flower festival (February into March): the wild sunflower, its
  symbol; flower farms in bloom; a float of flowers"*. Do not say the hills are covered in sunflowers.
* Thin the drifts by about half. Optionally make a share of the heads late-season (brown centres, fewer petals).
  Keep the isolated `SUNF2` sprites as the main sunflower signal, since they read as flowers, not as dust.
* Darken and cool the hill colour toward pine green, and raise the pine share in `BLOOMKINDS`. The flowers then
  sit in Benguet's pine country rather than on a lawn.
* Weight the `BEDS` kinds toward La Trinidad's feature id, or limit them to it.
* Optional: make the float bigger (it is 26 x 15) or give it a second placement in play. It is the most
  festival-specific thing in the theme.

### 2. Fog Season: **Keep, with fixes**

What works:
* The rainy season (June to October), heavy fog and drizzle are all well sourced. Calling it "the rainy months"
  rather than using "nepnep" is a careful, defensible choice.
* The fog is weather, not hazard. No landslides, typhoons or road closures. That matches the Habagat precedent.
* Barangays stay clear (fog only on `cf[id]` land), so no place to name is hidden.

Problems:
1. **The pine sprite is a generic fir, a "Christmas tree".** `BPINE`, `BPINE2` and `BPINE3` are symmetric tiered
   cones with a 1 px trunk (`bag_fog_phone_play.png`). The Benguet pine's defining look, and the image behind
   "City of Pines", is a tall, straight, bare cylindrical trunk with an irregular crown held high, and
   horizontal-to-upcurved branchlets. The doc's "in tiers" has no source. Since the theme sells itself on "the
   tree that gives the City of Pines its name", the tree should look like that tree.
2. **It overlaps with the original look.** City of Pines already has pines and mist. Fog Season is mainly a
   darker, foggier version of it. It is visually distinct (grey-teal against mid-green), but conceptually it adds
   little.
3. The fog banks are regular diagonal sinusoidal stripes (`bag_fog_desk_home.png`). They look like a pattern
   more than fog settling in valleys. This is a visual point, so I give it low priority here.

Fixes:
* Redraw the pine: a trunk 3 to 4 px tall, and a crown in the top half that is irregular or flat-topped on some
  variants (one young conical variant can stay). Keep `FGP` dark.
* To separate it from City of Pines, lean on what only this theme has: the drizzle and fog lying in the valleys.
  If the noise allows, make the banks follow lower ground rather than diagonal stripes. If not, break up the
  stripe regularity.
* Optional, for the doc: say plainly that the original look already has pines and mist, and what Fog Season adds.

### 3. Hillside Lights: **Revise (close to replace)**

What works:
* Night palette, readable named colours, and the lights stay off the barangays.
* The self-critique was honest about the weak points.

Problems:
1. **It inverts its source.** The only source (Lakad Pilipinas) describes houses "across Baguio City's hills",
   with a photo by City Hall. The theme puts every light on La Trinidad, Tuba, Itogon and the other towns. The
   city itself is a plain dark-lilac shape ringed by a brown-orange halo (`bag_lights_desk_home.png`,
   `bag_lights_land_play.png`). So the theme shows the neighbours' lights, not Baguio's.
2. **It reads as a starfield.** The lights are a near-uniform speckle (the 0.05 background probability) with no
   visible settlement structure. On desktop and phone home views it looks like a night sky with a glowing
   island, which is generic and possibly misleading.
3. **Place-specificity is the weakest of all six themes.** "House lights on hills at night" fits almost any hill
   town. Nothing in it says Baguio or Benguet.
4. **Too close to Bay Lights (Metro Manila).** The UI `css` is identical apart from the button colour
   (`#05081a`, `#0e1430`, `#283466`, `#ffcf5a`), and `rev`, `lab` and `oc` are near-identical. Within one
   Philippines trip a player sees two near-identical night shells back to back (Metro Manila sits next to Baguio
   in the carousel).
5. The red and green "Christmas" lights are harmless and tie to the source's simile. They make sense only if the
   theme means December, though, and the note does not say so.

Fixes, in order of preference:
* **(a) Make the lights settlements.** Drop the uniform 0.05 background. Put lights only in clustered hamlets,
  plus a denser carpet on the side of La Trinidad facing the city (the valley town that sits right against
  Baguio's northern border, where the Halsema Highway starts). Leave Tuba and Itogon mostly dark with sparse
  clusters. It then reads as towns at night, not stars.
* **(b) Bring Baguio's own lights in, without leaking answers.** For example, a faint, uniform warm cast on all
  barangays, or a very sparse, even sprinkling of window lights over the whole city that does not depend on any
  barangay. It must not follow barangay borders or density, and it must pass the label and border contrast checks.
  If that cannot be done safely, rename the theme to make clear it is the view **from** the city: "Lights of La
  Trinidad Valley" or "Night over Benguet", and adjust the note.
* Give it its own UI shell. A pine-night blue-green, or Baguio's cool mountain night, rather than Bay Lights'
  navy.
* Either say "December nights" in the note and keep the red and green, or remove them.
* If (a) and (b) cannot make it place-specific, **replace** the theme. A Baguio-specific idea that does not draw
  on barangays: the cool-season "Sweater Weather" / frost-on-the-hills look of December to February (the
  coolest months per Wikipedia), drawn on the pines and towns. That needs its own sourcing.

### 4. Subway: Harbor Day: **Keep**

* Palette and props are accurate. The Staten Island Ferry is orange, gulls fit the harbor, and the MTA line
  colours and black-and-white stations are kept.
* Small: the shared NYC note "A clear day on the harbor: ferry, gulls, sunlit towers" describes the
  neighbourhoods map. The subway map has no towers, and the ferry appears only when zoomed in.
* Small: gulls (`U.birds`, drawn "over everything") cross land and the line area
  (`nysub_day_desk_home.png`, over Long Island; a pair near the J/Z stations in `nysub_day_desk_zoom.png`). They
  move, so confusing them with a station is unlikely, but keeping them to the water band would be cleaner.

### 5. Subway: Manhattanhenge: **Revise**

* Dates and premise are accurate (AMNH 2026: May 28 and 29, July 11 and 12, azimuth 299.1°). The ray direction in
  code (`cos 29°`, `sin 29°` toward the lower right, meaning light travelling east-southeast) is correct.
* **Must fix:** in `nysub_henge_phone_play.png` the sun sits at the lower left, over the Lower Bay south of
  Brooklyn and Staten Island. That is **south-west**. `hengeSun` scores `- x/W*10 - y/H*6`, which weights west
  above north. When the only water on the left is the Lower Bay, it puts the sun in the south-west. The doc
  promises "west-northwest ... upper-left (west first, then north)". The real sun sets over **New Jersey**
  (AMNH: views "across the Hudson River to New Jersey"). A south-west sun turns "the sunset lined up with the
  street grid" into a sunset in the wrong quadrant.
* Fix options:
  * On the subway map, let the disc sit on the land outside the city (`kc.outside`, NJ). It is not an answer, and
    it is where the sun really sets. Keep the rule that it never covers the boroughs, lines or stations.
  * Otherwise, constrain candidates to bearings of about 270° to 330° from Midtown (or at least to the upper half
    of the view), and fall back to glow only.
* Small: the doc says the grid is "about 29°". AMNH says "about 30" and gives the 299.1° azimuth. Either is fine.
  Citing AMNH in Sources would help.

### 6. Subway: First Snow: **Keep**

* Snow-white boroughs, pale-blue snow-covered parks, slate outside land, navy water and falling snow are coherent
  and recognisably NYC winter. The MTA colours are kept.
* The ice floes are factually defensible. NASA recorded ice on the Hudson and East River on 28 January 2026 after
  a week-plus freeze. But "First Snow" suggests early winter, and river ice needs a sustained cold snap. Keep the
  floes sparse (they are, and barely visible in `nysub_snow_desk_zoom.png`), or describe the theme as "deep
  winter".
* Small: the shared note "warm windows, quiet water" fits the neighbourhoods and historic-districts maps, not the
  subway map, which has no windows.

## Distinctness and place-specificity

* All three Baguio themes look different from each other and from City of Pines in play (bright green with
  yellow, grey-teal with white bands, navy with specks, mid-green).
* Specific to Baguio and Benguet: **Panagbenga** (the float and sunflower are specific; the meadow-green land is
  not), **Fog Season** (specific once the pine looks like a Benguet pine), **Hillside Lights** (generic as it
  stands).
* Concept overlap: Fog Season against City of Pines (pines and mist). Hillside Lights against Metro Manila Bay
  Lights (night shell).
* The subway themes now differ clearly in water, parks and outside land (`nysub_*_phone_play.png`). Before this
  change they were hard to tell apart.

## Other observations (outside my remit, for the UX reviewer)

* `bag_classic_*` screenshots have no palette button in the header. The self-critique says the theme button now
  shows on Baguio. These shots may predate that change. Please confirm with a fresh shot.
* In play the Baguio decoration covers a small share of the screen once zoomed (`bag_*_phone_zoom.png`), so the
  themes are carried mostly by the palette. That is expected and acceptable.

## Prioritized must-fix list

1. **Manhattanhenge (subway): the sun must not set in the south-west.** Allow the disc on NJ outside land on the
   subway map, or constrain candidates to the west-northwest or upper half, with a glow-only fallback. (Factual;
   it contradicts the theme's own premise.)
2. **Hillside Lights: fix the inversion of the source.** Either bring a safe, answer-neutral glow onto the city's
   own hills, or rename or re-note it as the view over the neighbouring valley. Replace the uniform speckle with
   clustered settlements so it stops reading as stars. If it still is not specific to Baguio, replace the theme.
3. **Panagbenga note:** stop saying wild sunflowers cover the hills in February. Present the sunflower as the
   festival's symbol, mention "into early March", and thin the drifts.
4. **Fog Season pine:** redraw as a Benguet pine (tall bare trunk, crown high, irregular top). Remove "in tiers"
   from the doc, or source it.
5. **Panagbenga landscape:** pine-country green with more pines, and flower farms weighted to La Trinidad.
6. **Hillside Lights UI shell:** do not reuse Bay Lights' CSS colours.
7. Shared NYC notes: make them true for the subway map too ("sunlit towers", "warm windows"), or give per-map
   notes.
8. Low: gulls kept over water on the subway map. "First Snow" against river ice wording. Fog banks less
   stripe-like. Add AMNH and NASA to the Sources list.

## Sources consulted

* Panagbenga Festival, Wikipedia: https://en.wikipedia.org/wiki/Panagbenga_Festival
* "The great Baguio debate: Everlasting or sunflower?", Inquirer: https://newsinfo.inquirer.net/1943772/the-great-baguio-debate-everlasting-or-sunflower
* "Where Have All The Sunflowers Gone?", Eurasia Review: https://www.eurasiareview.com/?p=235388
* "Fog and fireplaces: 10 reasons to go to Baguio now", Rappler: https://www.rappler.com/life-and-style/travel/66694-fog-fireplaces-travel-baguio-rainy-days/
* Baguio, Wikipedia: https://en.wikipedia.org/wiki/Baguio
* Pinus kesiya, Wikipedia: https://en.wikipedia.org/wiki/Pinus_kesiya
* "The Lights Across Baguio's Hills", Lakad Pilipinas: https://www.lakadpilipinas.com/2011/06/baguio-lights-across-baguios-hills.html
* Manhattanhenge, AMNH Hayden Planetarium: https://www.amnh.org/research/hayden-planetarium/manhattanhenge
* "Chilled New York City", NASA Earth Observatory: https://science.nasa.gov/earth/earth-observatory/chilled-new-york-city/
