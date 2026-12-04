# Region themes

Every map can be shown in a few colour themes. Each theme is built around one real, specific thing about the
place: a time of day, a season, a celebrated public tradition, a famous natural sight or a well-known kind of
map or poster. Themes belong to a **region**, not to a game, so maps of the same place share them.

| Region | Games | Themes |
|---|---|---|
| The World | world | Blue Marble (original) · Aurora · Desk Globe |
| United States | usa, usc | Road Atlas (original) · Fourth of July · Park Poster |
| New York State | ny | Hudson Valley Autumn (original) · Lake-Effect Snow · Finger Lakes Summer |
| New York City | nyc, nysub, nyhd | Classic (original) · Harbor Day · Manhattanhenge · First Snow |
| Philippines | phi, php | Classic (original) · Parol Season · Habagat · Alitaptap |
| Metro Manila | mnl | Manila Bay Sunset (original) · Laguna Dawn · Bay Lights |

Metro Manila stays its own region (as New York City is separate from New York State): its map is a city and a
bay, and its original look (the Manila Bay sunset) is already a scene of its own; the country-wide Philippine
themes (lanterns over open sea, monsoon over the islands, mangrove fireflies) are drawn for an archipelago at sea
scale, not for a bay shoreline.

## How it works

* `web/js/themes.js` holds the regions and their themes. Theme 1 of a region is the original look and changes
  nothing (the engine's own palette object is used, untouched). Any other theme is a partial palette laid over the
  game's own (`all`, then `per[game]` for a map that needs different values) plus the name of a pixel-art scene
  in `web/js/art.js` for each game (`art[game]`; the spinning home globe uses `art.home`).
* Saved as `save.theme = { region: themeId }` (only non-original choices are stored). `sanitize()` keeps known
  regions and theme ids only (`KM_THEMES.clean`), so a damaged or older save, or an imported backup, can never
  break the game; the field is in `SAVE_KEYS`, so Export/Import carries it.
* Switching is instant: the palette is re-resolved, the space background and the minimap are rebuilt, labels are
  redrawn, and the new scene keeps its own cached rasters (coast distance fields, star fields) per scene key.
  No per-frame cost is added to the original themes; the new scenes use the same cached helpers as the originals.
* Engine additions used by themes (all optional, original palettes do not set them): `flat` (plain land colours on
  a globe instead of the realistic landscape), `sp` (two space colours), `rim` (two atmosphere colours), `hw`
  (white text on buttons), `arts` (scene per game).

### Choosing a theme

* **Settings → Theme**: the current region's themes (on the home screen, the region of the game on the card; in
  play, the game being played), each with a four-square swatch (sea, land, two named colours), its name and one
  line about the idea.
* **The half-moon button**: on the map's button column (below zoom in/out/fit) while playing, and at the top right
  of the game card on the home screen. One tap moves to the next theme; a short message names it
  ("Theme: Aurora (2 of 3)"). The header is unchanged.
* **Keyboard (computers)**: **T** switches to the next theme whenever there is nothing to type into (home screen,
  no place selected, Learn, a finished map). While a place is selected, T types the letter T as before;
  **Alt+T** (Option+T on a Mac) switches at any time. Text boxes (game search, erase confirmation) never react.

## Readability rules (checked by `tools/check_themes.py`)

All new themes pass these; the original looks are reported but exempt (they must not change). The script reads
the real palettes from `themes.js` and `app.js`.

* Map labels are white text with a dark outline in the theme's `lab` colour: contrast at least 4.5:1 (all are 14:1 or more).
* Unnamed land vs every named colour: CIEDE2000 ΔE ≥ 20, and ≥ 12 under simulated protanopia, deuteranopia and
  tritanopia (Machado 2009, full severity).
* Named colours vs each other: ΔE ≥ 15. Under colour-vision deficiencies six colours can never all stay apart, but
  neighbours are never the same colour and dark borders always separate places; the script reports these values.
* Selection: the blink fill and its outline differ by ΔE ≥ 30, at least one of them is ΔE ≥ 30 from the land,
  and the outline is ΔE ≥ 15 from every named colour (so a selected place never looks named). Where the land is
  pale (snow, daylight, mist) the blink uses a dark fill instead of white.
* Sea vs land ΔE ≥ 20; borders at least 1.3:1 against every fill; UI text 4.5:1 on panels, headings 3:1,
  button text 4.5:1.
* Named-colour palettes were first chosen by hand for the idea, then nudged by `tools/tune_palette.py` (each
  colour moves at most ΔE 22) until every target above is met.
* Markers for tiny places, the minimap frame (white with a dark edge) and the Subway game's black-and-white
  stations are drawn the same way in every theme.
* No scene names, outlines or points at a place to be named. Scenes are drawn only on water, sky and
  surrounding land, anchored to open water, the sky or the screen, never to an answer. Geographic anchors are
  only open water (lakes, harbour, bay) or neighbouring countries, as in the originals.

## The themes, and why

### The World

1. **Blue Marble** (original). Named after the 1972 Apollo 17 photograph of the whole Earth: realistic landscape
   colours, stars, the Moon, a satellite.
2. **Aurora**. The northern and southern lights (aurora borealis and australis) seen from orbit: green curtains
   with violet tops and a faint pink lower edge ripple above and below the globe. The Earth is shown on its night
   side, so the land is a quiet moonlit grey and named countries glow in bright colours (this also makes the
   game easier to read than the realistic landscape). Space is a deep green-black; the atmosphere rim is aurora green.
3. **Desk Globe**. The classroom globe on its brass meridian ring and stand, in a wood-panelled study: a pale
   sea with printed latitude and longitude lines, cream land, political-map colours for named countries, a brass
   rim, tick marks on the ring, the pivot pins on a 23.5° tilt.

Cultural note: nothing national or regional is shown; both new themes are about the Earth as a whole.

### United States (states and state capitals)

1. **Road Atlas** (original). A vintage road atlas: water-lined coasts, a compass rose, a schooner (states) or an
   airmail biplane (capitals).
2. **Fourth of July**. Independence Day night, the country's most widely shared public celebration: navy sea,
   moonlit pale land, and fireworks rising and bursting over the oceans, the Gulf, the Great Lakes and the sky.
   Kept to fireworks (no flags, eagles or political symbols) so it reads as a summer-night celebration.
3. **Park Poster**. The flat, bold colours of the 1930s national-park travel posters (made under the WPA): a deep
   teal sea in two flat coast bands, sand-coloured land, rust, forest, mustard, slate, plum and sage for named
   states, a striped poster sun set in the Pacific, pines across the Canadian boreal forest and saguaros in the
   Sonoran Desert (both accurate: the saguaro grows in Sonora as well as Arizona; both are drawn only on
   neighbouring countries, never on a state). Birds cross the sky.

Cultural note: the poster theme borrows a graphic style (flat colour, simple shapes), not any poster's
imagery or text.

### New York State

1. **Hudson Valley Autumn** (original). Fall leaves on the lakes, geese, Niagara Falls, a lake freighter, a
   Hudson River sloop.
2. **Lake-Effect Snow**. The snow that the Great Lakes are famous for dumping on western and northern New York:
   ice along every shore, snow lying on the surrounding land, flakes drifting over the water. The land is snow
   white, so the selected county blinks dark navy with an orange outline instead of white.
3. **Finger Lakes Summer**. A sunny lake day: bright blue water with sparkles, white-sailed boats on Lake
   Ontario, Lake Erie, Long Island Sound and the Atlantic shore, gulls, summer-green land.

### New York City (neighborhoods, subway, historic districts)

1. **Classic** (original). Each map keeps its own original look: the night harbor with the skyline and the
   Staten Island Ferry (neighborhoods), the MTA map palette (subway), the sepia engraving with brownstones
   (historic districts).
2. **Harbor Day**. A clear day on the harbor: blue water with sparkles, the orange Staten Island Ferry, gulls,
   and the same skyline in daylight (grey towers, sky-reflecting windows, the Statue of Liberty's green copper).
   Historic districts get brownstones in daylight with a harbor steamer; the subway map gets brighter water.
3. **Manhattanhenge**. The few evenings a year when the setting sun lines up with Manhattan's street grid: a
   rose-and-gold glow rising from the horizon, the sun half set between the towers, warm glints on the water,
   the skyline as a dark-plum silhouette with gold edges. The subway map gets peach water and warm cream land.
4. **First Snow**. A snowy winter night: navy water, snow-white land, falling snow, snow on the rooftops and
   cornices, warm windows and lit street lamps along the brownstones.

The subway map always keeps light land and the MTA's black-and-white stations and line colours, which are the
game itself; only water, land and the scene change.

### Philippines (major islands and provinces)

1. **Classic** (original). Islands: turquoise sea, coral, a bangka, a vinta, a pawikan, a coconut palm and the
   flag's sun. Provinces: a sky graded in the flag's colours with its sun and three stars.
2. **Parol Season**. The Philippines' long Christmas season (it starts in September, the "ber months") is known
   for the parol, the star lantern hung in windows and streets across the country. A few five-pointed parols
   with their two tails glow over a night sea, slowly changing colour like the lit lanterns of San Fernando,
   Pampanga; starlight shimmers on the water. Shown as a seasonal light tradition, with no religious figures.
   It is one optional theme among several: the Philippines is home to many faiths, including the Muslim
   communities of Mindanao, and nothing here suggests the country is defined by one.
3. **Habagat**. The southwest monsoon, the rainy season (roughly June to October) that every Filipino knows by name: a warm
   grey-green sea, slanting rain and the rings of raindrops on the water. Calm, never stormy: no typhoon imagery,
   which would make light of real disasters.
4. **Alitaptap**. Fireflies (alitaptap) in the coastal mangroves, famous in places such as the Donsol and
   Iwahig rivers, where whole trees of them blink in unison: a dark teal night sea, clusters of yellow-green
   lights flashing together along every coast, a moon with its path on the water. Anchored to all coasts alike,
   so it gives no place away.

Cultural notes: Tagalog words are used as they are used in daily Filipino English (parol, habagat, alitaptap),
with an English line in Settings. Avoided on purpose: festival costumes and body paint (some, such as
Ati-Atihan's, are sensitive), jeepneys and other tourist shorthand, indigenous textile patterns (they belong to
specific communities and were not verified), and any religious imagery.

### Metro Manila

1. **Manila Bay Sunset** (original). The bay's famous sunset in the flag's colours, ships at anchor, the bamboo
   fish pens of Laguna de Bay, banderitas.
2. **Laguna Dawn**. Morning on Laguna de Bay, southeast of the city: pale mist drifting over the water, a soft sunrise,
   egrets and the same bamboo fish pens. Pale land, so the selected city blinks dark.
3. **Bay Lights**. Manila Bay after dark: the warm lights along the bayside reflected in the water, ships at
   anchor with their lights on, starlight on the open bay.

## Review status

Independent review rounds (cultural sensitivity and accuracy; visual design, distinctiveness and colour access; UX, performance and code) have not been run yet: this branch was built without the ability to start reviewer agents. Their reports belong in `docs/theme_reviews/round1_*.md` and `round2_*.md`. The full readability numbers are in `docs/theme_checks.md`.

## Palettes

Generated from `web/js/themes.js` by `tools/theme_doc.py` (so these are exactly the colours in use).

<!-- palettes -->
**Blue Marble** · `world` (original palette)

| part | colours |
|---|---|
| sea (light/mid/dark) | #183e6e #102c54 #091b38 |
| unnamed land | realistic landscape (biomes) |
| surrounding land | #787060 |
| shown with “Show me” | #968cb2 |
| selected (blink / outline) | #ffffff / #00ff78 |
| borders | land × 0.4 |
| named (6) | #2fd3e0 #ffe246 #ff69b4 #a587ff #ff8c32 #eb3746 |
| label outline (text #ffffff) | #0b1a33 |
| UI bg / panel / line / accent / button | #050a14 / #0b1a33 / #1f3b66 / #2fd3e0 / #ff6b5a (button text #1a0705) |
| scene (web/js/art.js) | the game’s own |

**Aurora** · `world`

| part | colours |
|---|---|
| sea (light/mid/dark) | #163a5c #0e2a48 #081a32 |
| unnamed land | #6c7880 |
| surrounding land | #787060 |
| shown with “Show me” | #b0a6ce |
| selected (blink / outline) | #ffffff / #00e77f |
| borders | land × 0.4 |
| named (6) | #ffd640 #ff6bae #78ceff #be92fa #ff923b #ee4854 |
| label outline (text #ffffff) | #06141a |
| UI bg / panel / line / accent / button | #030b0c / #0a1d20 / #21504c / #5cffb0 / #ff7aa8 (button text #1a0705) |
| space / atmosphere | #02090c #051418 / #78ecbe #2c9682 |
| scene (web/js/art.js) | `aurora` |

**Desk Globe** · `world`

| part | colours |
|---|---|
| sea (light/mid/dark) | #98c6e2 #8cbcda #80b2d2 |
| unnamed land | #f0e6c8 |
| surrounding land | #787060 |
| shown with “Show me” | #9696aa |
| selected (blink / outline) | #281e3c / #ca0765 |
| borders | land × 0.55 |
| named (6) | #e0594f #3d934e #e2aa28 #7668c4 #cf64a7 #3799b4 |
| label outline (text #ffffff) | #2a1d12 |
| UI bg / panel / line / accent / button | #140d08 / #2a1c12 / #5c4128 / #e8c070 / #c0503a (button text #ffffff) |
| space / atmosphere | #281b14 #36251b / #d6ac54 #966c2c |
| scene (web/js/art.js) | `desk` |

**Road Atlas** · `usa` (original palette)

| part | colours |
|---|---|
| sea (light/mid/dark) | #96c4d6 #86b6cb #78a8c0 |
| unnamed land | #f0e2be |
| surrounding land | #d6ceba |
| shown with “Show me” | #96a0c8 |
| selected (blink / outline) | #ffffff / #14c85a |
| borders | land × 0.62 |
| named (6) | #c43a30 #2c4880 #e2aa3a #c86096 #96543c #804e8c |
| label outline (text #ffffff) | #2c2018 |
| UI bg / panel / line / accent / button | #1b1410 / #2c2018 / #5a4330 / #e2aa3a / #c43a30 (button text #ffffff) |
| scene (web/js/art.js) | the game’s own |

**Road Atlas** · `usc` (original palette)

| part | colours |
|---|---|
| sea (light/mid/dark) | #96c4d6 #86b6cb #78a8c0 |
| unnamed land | #f0e2be |
| surrounding land | #d6ceba |
| shown with “Show me” | #96a0c8 |
| selected (blink / outline) | #ffffff / #14c85a |
| borders | land × 0.62 |
| named (6) | #c43a30 #2c4880 #e2aa3a #c86096 #96543c #804e8c |
| label outline (text #ffffff) | #2c2018 |
| UI bg / panel / line / accent / button | #1b1410 / #2c2018 / #5a4330 / #e2aa3a / #c43a30 (button text #ffffff) |
| scene (web/js/art.js) | the game’s own |

**Fourth of July** · `usa`

| part | colours |
|---|---|
| sea (light/mid/dark) | #182046 #111836 #0b1028 |
| unnamed land | #ccd0de |
| surrounding land | #48506c |
| shown with “Show me” | #8c84a8 |
| selected (blink / outline) | #ffffff / #141428 |
| borders | land × 0.55 |
| named (6) | #df303d #1677f6 #e8ac18 #d05baa #1a9678 #7036be |
| label outline (text #ffffff) | #0c1024 |
| UI bg / panel / line / accent / button | #070a18 / #11183a / #2e3c78 / #ffd54a / #ff5a5a (button text #1a0705) |
| space / atmosphere | #040610 #090d20 / #6e82dc #324096 |
| scene (web/js/art.js) | `july` |

**Fourth of July** · `usc`

| part | colours |
|---|---|
| sea (light/mid/dark) | #182046 #111836 #0b1028 |
| unnamed land | #ccd0de |
| surrounding land | #48506c |
| shown with “Show me” | #8c84a8 |
| selected (blink / outline) | #ffffff / #141428 |
| borders | land × 0.55 |
| named (6) | #df303d #1677f6 #e8ac18 #d05baa #1a9678 #7036be |
| label outline (text #ffffff) | #0c1024 |
| UI bg / panel / line / accent / button | #070a18 / #11183a / #2e3c78 / #ffd54a / #ff5a5a (button text #1a0705) |
| space / atmosphere | #040610 #090d20 / #6e82dc #324096 |
| scene (web/js/art.js) | `july` |

**Park Poster** · `usa`

| part | colours |
|---|---|
| sea (light/mid/dark) | #2a6872 #245c66 #1e505a |
| unnamed land | #eedaaa |
| surrounding land | #968c70 |
| shown with “Show me” | #9696aa |
| selected (blink / outline) | #ffffff / #1e140a |
| borders | land × 0.55 |
| named (6) | #c24420 #3a6d48 #fd9115 #5060a0 #964678 #7c9646 |
| label outline (text #ffffff) | #1e1a12 |
| UI bg / panel / line / accent / button | #0f1d1c / #1b3130 / #3e6360 / #eab040 / #b8482a (button text #ffffff) |
| space / atmosphere | #1e262c #283438 / #f0aa5a #be643c |
| scene (web/js/art.js) | `park` |

**Park Poster** · `usc`

| part | colours |
|---|---|
| sea (light/mid/dark) | #2a6872 #245c66 #1e505a |
| unnamed land | #eedaaa |
| surrounding land | #968c70 |
| shown with “Show me” | #9696aa |
| selected (blink / outline) | #ffffff / #1e140a |
| borders | land × 0.55 |
| named (6) | #c24420 #3a6d48 #fd9115 #5060a0 #964678 #7c9646 |
| label outline (text #ffffff) | #1e1a12 |
| UI bg / panel / line / accent / button | #0f1d1c / #1b3130 / #3e6360 / #eab040 / #b8482a (button text #ffffff) |
| space / atmosphere | #1e262c #283438 / #f0aa5a #be643c |
| scene (web/js/art.js) | `park` |

**Hudson Valley Autumn** · `ny` (original palette)

| part | colours |
|---|---|
| sea (light/mid/dark) | #345c80 #284a6c #1e3a5a |
| unnamed land | #d8ce9a |
| surrounding land | #848068 |
| shown with “Show me” | #6e82aa |
| selected (blink / outline) | #ffffff / #28aaff |
| borders | land × 0.55 |
| named (6) | #cc4028 #e88c28 #f2c446 #7e5a96 #3c6e3c #3c9696 |
| label outline (text #ffffff) | #24180f |
| UI bg / panel / line / accent / button | #120c08 / #24180f / #4a3220 / #f0a43a / #d8452b (button text #ffffff) |
| scene (web/js/art.js) | the game’s own |

**Lake-Effect Snow** · `ny`

| part | colours |
|---|---|
| sea (light/mid/dark) | #6082a0 #547696 #486a8c |
| unnamed land | #e4eaf0 |
| surrounding land | #8c94a0 |
| shown with “Show me” | #9696be |
| selected (blink / outline) | #142450 / #ff8622 |
| borders | land × 0.6 |
| named (6) | #bd1542 #0f56b6 #137b69 #7f5784 #9b7419 #5f3e21 |
| label outline (text #ffffff) | #101826 |
| UI bg / panel / line / accent / button | #0b1320 / #16243a / #355180 / #a8d8ff / #ff8a3d (button text #1a0705) |
| scene (web/js/art.js) | `nysnow` |

**Finger Lakes Summer** · `ny`

| part | colours |
|---|---|
| sea (light/mid/dark) | #4898d4 #3a88c6 #2e78b8 |
| unnamed land | #d4e4aa |
| surrounding land | #94ac76 |
| shown with “Show me” | #a0a0be |
| selected (blink / outline) | #ffffff / #fc3295 |
| borders | land × 0.55 |
| named (6) | #d02b2d #ffb402 #424eb4 #b151dc #e67f38 #188480 |
| label outline (text #ffffff) | #14301e |
| UI bg / panel / line / accent / button | #0a1d13 / #153222 / #2f5e3e / #ffd23f / #3cc4ff (button text #1a0705) |
| scene (web/js/art.js) | `nysummer` |

**Classic** · `nyc` (original palette)

| part | colours |
|---|---|
| sea (light/mid/dark) | #10122c #0b0d21 #070918 |
| unnamed land | #707696 |
| surrounding land | #264638 |
| shown with “Show me” | #c8beaa |
| selected (blink / outline) | #ffffff / #ff7828 |
| borders | land × 0.45 |
| named (6) | #ff3caa #3ce6ff #ffe63c #96ff5a #b46eff #468cff |
| label outline (text #ffffff) | #05050d |
| UI bg / panel / line / accent / button | #05050d / #121226 / #2e2e55 / #3ce6ff / #ff3caa (button text #1a0705) |
| scene (web/js/art.js) | the game’s own |

**Classic** · `nysub` (original palette)

| part | colours |
|---|---|
| sea (light/mid/dark) | #bcddee #b0d4e8 #a2c9e1 |
| unnamed land | #f3eee0 |
| surrounding land | #f3eee0 |
| shown with “Show me” | #969696 |
| selected (blink / outline) | #ffffff / #ff288c |
| borders | land × 0.8 |
| named (6) | #ee352e #00933c #0062cf #eb6800 #f6bc26 #9a38a1 |
| label outline (text #ffffff) | #151517 |
| UI bg / panel / line / accent / button | #0d0d0d / #1b1b1b / #3a3a3a / #f6bc26 / #ee352e (button text #1a0705) |
| scene (web/js/art.js) | the game’s own |

**Classic** · `nyhd` (original palette)

| part | colours |
|---|---|
| sea (light/mid/dark) | #4e6472 #405664 #384c5a |
| unnamed land | #b25c3a |
| surrounding land | #d6c6a2 |
| shown with “Show me” | #8c96be |
| selected (blink / outline) | #ffffff / #3cc8ff |
| borders | land × 0.5 |
| named (6) | #f096aa #608438 #d49e24 #744692 #5ac8aa #c44078 |
| label outline (text #ffffff) | #140d0a |
| UI bg / panel / line / accent / button | #140d0a / #2a1c16 / #5a3a2c / #e0b070 / #c8563a (button text #1a0705) |
| scene (web/js/art.js) | the game’s own |

**Harbor Day** · `nyc`

| part | colours |
|---|---|
| sea (light/mid/dark) | #60a0d2 #5292c6 #4684ba |
| unnamed land | #dedace |
| surrounding land | #a0b094 |
| shown with “Show me” | #9696b4 |
| selected (blink / outline) | #1e1e32 / #ff2ba9 |
| borders | land × 0.55 |
| named (6) | #d5293f #1d6eee #e5a200 #209259 #8840a6 #d07128 |
| label outline (text #ffffff) | #1a2430 |
| UI bg / panel / line / accent / button | #0d1824 / #1a2c40 / #3a5a7a / #ffb030 / #ff6040 (button text #1a0705) |
| scene (web/js/art.js) | `hdday`, `nycday`, `subday` |

**Harbor Day** · `nysub`

| part | colours |
|---|---|
| sea (light/mid/dark) | #96cef0 #8ac6ec #7ebee8 |
| unnamed land | #fcfbf6 |
| surrounding land | #ecf0e6 |
| shown with “Show me” | #9696b4 |
| selected (blink / outline) | #1e1e32 / #ff288c |
| borders | land × 0.8 |
| named (6) | #d5293f #1d6eee #e5a200 #209259 #8840a6 #d07128 |
| label outline (text #ffffff) | #151517 |
| UI bg / panel / line / accent / button | #0d1824 / #1a2c40 / #3a5a7a / #ffb030 / #ff6040 (button text #1a0705) |
| scene (web/js/art.js) | `hdday`, `nycday`, `subday` |

**Harbor Day** · `nyhd`

| part | colours |
|---|---|
| sea (light/mid/dark) | #60a0d2 #5292c6 #4684ba |
| unnamed land | #c8805c |
| surrounding land | #e2d6ba |
| shown with “Show me” | #9696b4 |
| selected (blink / outline) | #ffffff / #0e1735 |
| borders | land × 0.55 |
| named (6) | #ffbad7 #3e6329 #ecdb61 #684696 #54c1a9 #ba326e |
| label outline (text #ffffff) | #1c120c |
| UI bg / panel / line / accent / button | #0d1824 / #1a2c40 / #3a5a7a / #ffb030 / #ff6040 (button text #1a0705) |
| scene (web/js/art.js) | `hdday`, `nycday`, `subday` |

**Manhattanhenge** · `nyc`

| part | colours |
|---|---|
| sea (light/mid/dark) | #ba6864 #a0545e #804054 |
| unnamed land | #f0d4a6 |
| surrounding land | #543e4a |
| shown with “Show me” | #968caa |
| selected (blink / outline) | #ffffff / #070827 |
| borders | land × 0.55 |
| named (6) | #325bb7 #992051 #0f807b #5b2082 #c20013 #336c2d |
| label outline (text #ffffff) | #2a1020 |
| UI bg / panel / line / accent / button | #190b13 / #2e1622 / #6a3442 / #ffb347 / #ff6a4a (button text #1a0705) |
| scene (web/js/art.js) | `hdhenge`, `nychenge`, `subhenge` |

**Manhattanhenge** · `nysub`

| part | colours |
|---|---|
| sea (light/mid/dark) | #ecb6a0 #e4aa98 #dca092 |
| unnamed land | #fceed4 |
| surrounding land | #f6e6cc |
| shown with “Show me” | #968caa |
| selected (blink / outline) | #ffffff / #ff288c |
| borders | land × 0.8 |
| named (6) | #325bb7 #992051 #0f807b #5b2082 #c20013 #336c2d |
| label outline (text #ffffff) | #151517 |
| UI bg / panel / line / accent / button | #190b13 / #2e1622 / #6a3442 / #ffb347 / #ff6a4a (button text #1a0705) |
| scene (web/js/art.js) | `hdhenge`, `nychenge`, `subhenge` |

**Manhattanhenge** · `nyhd`

| part | colours |
|---|---|
| sea (light/mid/dark) | #ba6864 #a0545e #804054 |
| unnamed land | #d6784c |
| surrounding land | #ecceaa |
| shown with “Show me” | #968caa |
| selected (blink / outline) | #ffffff / #070827 |
| borders | land × 0.55 |
| named (6) | #eddaf9 #26570d #fee26e #66479d #77d1bd #871641 |
| label outline (text #ffffff) | #1e0e10 |
| UI bg / panel / line / accent / button | #190b13 / #2e1622 / #6a3442 / #ffb347 / #ff6a4a (button text #1a0705) |
| scene (web/js/art.js) | `hdhenge`, `nychenge`, `subhenge` |

**First Snow** · `nyc`

| part | colours |
|---|---|
| sea (light/mid/dark) | #1c2846 #141e38 #0d142a |
| unnamed land | #d2dae8 |
| surrounding land | #606a7e |
| shown with “Show me” | #9696b4 |
| selected (blink / outline) | #141e40 / #ffa36c |
| borders | land × 0.6 |
| named (6) | #b21719 #116ae7 #9c8000 #1a7c56 #742390 #d9558e |
| label outline (text #ffffff) | #0a1022 |
| UI bg / panel / line / accent / button | #060b18 / #101a30 / #2c3e66 / #bfe3ff / #ff8f5a (button text #1a0705) |
| scene (web/js/art.js) | `hdsnow`, `nycsnow`, `subsnow` |

**First Snow** · `nysub`

| part | colours |
|---|---|
| sea (light/mid/dark) | #2c3e64 #243458 #1c2a4c |
| unnamed land | #f6f8fc |
| surrounding land | #e2e6ee |
| shown with “Show me” | #9696b4 |
| selected (blink / outline) | #ffffff / #ff288c |
| borders | land × 0.8 |
| named (6) | #b21719 #116ae7 #9c8000 #1a7c56 #742390 #d9558e |
| label outline (text #ffffff) | #151517 |
| UI bg / panel / line / accent / button | #060b18 / #101a30 / #2c3e66 / #bfe3ff / #ff8f5a (button text #1a0705) |
| scene (web/js/art.js) | `hdsnow`, `nycsnow`, `subsnow` |

**First Snow** · `nyhd`

| part | colours |
|---|---|
| sea (light/mid/dark) | #1c2846 #141e38 #0d142a |
| unnamed land | #b86850 |
| surrounding land | #d6dae2 |
| shown with “Show me” | #9696b4 |
| selected (blink / outline) | #ffffff / #09173a |
| borders | land × 0.6 |
| named (6) | #ffb1c7 #235204 #fad450 #7051a3 #3ecbb6 #99185e |
| label outline (text #ffffff) | #160e10 |
| UI bg / panel / line / accent / button | #060b18 / #101a30 / #2c3e66 / #bfe3ff / #ff8f5a (button text #1a0705) |
| scene (web/js/art.js) | `hdsnow`, `nycsnow`, `subsnow` |

**Classic** · `phi` (original palette)

| part | colours |
|---|---|
| sea (light/mid/dark) | #34c4d2 #1ea0c4 #147cb0 |
| unnamed land | #f0dea0 |
| surrounding land | #968c6e |
| shown with “Show me” | #a0aaaa |
| selected (blink / outline) | #ffffff / #181224 |
| borders | land × 0.55 |
| named (6) | #ce1126 #fcd116 #0038a8 #3caa64 #f06eaa #ff963c |
| label outline (text #ffffff) | #04161c |
| UI bg / panel / line / accent / button | #04161c / #0a2b33 / #1b5560 / #5fe0e6 / #ff6e5a (button text #1a0705) |
| scene (web/js/art.js) | the game’s own |

**Classic** · `php` (original palette)

| part | colours |
|---|---|
| sea (light/mid/dark) | #16348c #0c266c #081a4c |
| unnamed land | #f0ce92 |
| surrounding land | #aa9678 |
| shown with “Show me” | #6e6e96 |
| selected (blink / outline) | #ffffff / #181224 |
| borders | land × 0.55 |
| named (6) | #fcd116 #5aaaff #b060dc #28a05a #0096a0 #aadc3c |
| label outline (text #ffffff) | #06102a |
| UI bg / panel / line / accent / button | #06102a / #0c2056 / #1f3a8a / #fcd116 / #ce1126 (button text #ffffff) |
| scene (web/js/art.js) | the game’s own |

**Parol Season** · `phi`

| part | colours |
|---|---|
| sea (light/mid/dark) | #181c48 #111438 #0b0d2a |
| unnamed land | #ead8ac |
| surrounding land | #625a70 |
| shown with “Show me” | #968caa |
| selected (blink / outline) | #ffffff / #0d796a |
| borders | land × 0.55 |
| named (6) | #d6283e #1e77db #fc9e00 #22995b #b249b8 #ea6e1e |
| label outline (text #ffffff) | #0c0e26 |
| UI bg / panel / line / accent / button | #070818 / #121436 / #30346e / #ffd23f / #ff5a6e (button text #1a0705) |
| scene (web/js/art.js) | `parol` |

**Parol Season** · `php`

| part | colours |
|---|---|
| sea (light/mid/dark) | #181c48 #111438 #0b0d2a |
| unnamed land | #ead8ac |
| surrounding land | #625a70 |
| shown with “Show me” | #968caa |
| selected (blink / outline) | #ffffff / #0d796a |
| borders | land × 0.55 |
| named (6) | #d6283e #1e77db #fc9e00 #22995b #b249b8 #ea6e1e |
| label outline (text #ffffff) | #0c0e26 |
| UI bg / panel / line / accent / button | #070818 / #121436 / #30346e / #ffd23f / #ff5a6e (button text #1a0705) |
| scene (web/js/art.js) | `parol` |

**Habagat** · `phi`

| part | colours |
|---|---|
| sea (light/mid/dark) | #4a7276 #40666c #365a62 |
| unnamed land | #dadcc4 |
| surrounding land | #8c9282 |
| shown with “Show me” | #9696b4 |
| selected (blink / outline) | #ffffff / #14141e |
| borders | land × 0.55 |
| named (6) | #c43a30 #2a58a9 #e78500 #248454 #69305b #cf568f |
| label outline (text #ffffff) | #162426 |
| UI bg / panel / line / accent / button | #0b1416 / #16262a / #38545a / #8fe3d0 / #ffb03a (button text #1a0705) |
| scene (web/js/art.js) | `habagat` |

**Habagat** · `php`

| part | colours |
|---|---|
| sea (light/mid/dark) | #4a7276 #40666c #365a62 |
| unnamed land | #dadcc4 |
| surrounding land | #8c9282 |
| shown with “Show me” | #9696b4 |
| selected (blink / outline) | #ffffff / #14141e |
| borders | land × 0.55 |
| named (6) | #c43a30 #2a58a9 #e78500 #248454 #69305b #cf568f |
| label outline (text #ffffff) | #162426 |
| UI bg / panel / line / accent / button | #0b1416 / #16262a / #38545a / #8fe3d0 / #ffb03a (button text #1a0705) |
| scene (web/js/art.js) | `habagat` |

**Alitaptap** · `phi`

| part | colours |
|---|---|
| sea (light/mid/dark) | #0e2e34 #0a2228 #06181c |
| unnamed land | #ced6b6 |
| surrounding land | #465448 |
| shown with “Show me” | #9696b4 |
| selected (blink / outline) | #ffffff / #ff5cb7 |
| borders | land × 0.55 |
| named (6) | #e2543c #2f7af0 #d49c14 #834bb4 #b44175 #00928c |
| label outline (text #ffffff) | #06181a |
| UI bg / panel / line / accent / button | #041012 / #0b2226 / #235050 / #d8ff6a / #ff8a5a (button text #1a0705) |
| scene (web/js/art.js) | `alitaptap` |

**Alitaptap** · `php`

| part | colours |
|---|---|
| sea (light/mid/dark) | #0e2e34 #0a2228 #06181c |
| unnamed land | #ced6b6 |
| surrounding land | #465448 |
| shown with “Show me” | #9696b4 |
| selected (blink / outline) | #ffffff / #ff5cb7 |
| borders | land × 0.55 |
| named (6) | #e2543c #2f7af0 #d49c14 #834bb4 #b44175 #00928c |
| label outline (text #ffffff) | #06181a |
| UI bg / panel / line / accent / button | #041012 / #0b2226 / #235050 / #d8ff6a / #ff8a5a (button text #1a0705) |
| scene (web/js/art.js) | `alitaptap` |

**Manila Bay Sunset** · `mnl` (original palette)

| part | colours |
|---|---|
| sea (light/mid/dark) | #16348c #0c266c #081a4c |
| unnamed land | #ded0b2 |
| surrounding land | #786c5c |
| shown with “Show me” | #a096aa |
| selected (blink / outline) | #ffffff / #a03cff |
| borders | land × 0.5 |
| named (6) | #e62832 #ffd21e #1e6edc #1eaa5a #f078c8 #ff8c1e |
| label outline (text #ffffff) | #06102a |
| UI bg / panel / line / accent / button | #06102a / #0c2056 / #1f3a8a / #fcd116 / #ce1126 (button text #ffffff) |
| scene (web/js/art.js) | the game’s own |

**Laguna Dawn** · `mnl`

| part | colours |
|---|---|
| sea (light/mid/dark) | #acc6d0 #9ebac8 #90aec0 |
| unnamed land | #eee4d0 |
| surrounding land | #b8b6ac |
| shown with “Show me” | #9696b4 |
| selected (blink / outline) | #242442 / #f346a3 |
| borders | land × 0.55 |
| named (6) | #b92b3e #1459db #d99005 #2f825c #8b4196 #b8612d |
| label outline (text #ffffff) | #202838 |
| UI bg / panel / line / accent / button | #10141c / #1c2432 / #3e4c66 / #ffc8a0 / #ff7a8a (button text #1a0705) |
| scene (web/js/art.js) | `mnldawn` |

**Bay Lights** · `mnl`

| part | colours |
|---|---|
| sea (light/mid/dark) | #101834 #0b1128 #070b1e |
| unnamed land | #bcb6d0 |
| surrounding land | #46425c |
| shown with “Show me” | #827c96 |
| selected (blink / outline) | #ffffff / #157258 |
| borders | land × 0.55 |
| named (6) | #cb1a55 #1290e8 #e4aa1d #3aa54f #8c43cd #e6661e |
| label outline (text #ffffff) | #0a0e22 |
| UI bg / panel / line / accent / button | #05081a / #0e1430 / #283466 / #ffcf5a / #ff5a8a (button text #1a0705) |
| scene (web/js/art.js) | `mnlnight` |

<!-- /palettes -->
