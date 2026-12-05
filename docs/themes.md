# Region themes

Every map can be shown in a few colour themes. Each theme is built around one real, specific thing about the
place: a time of day, a season, a celebrated public tradition, a famous natural sight or a well-known kind of
map or poster. Themes belong to a **region**, not to a game, so maps of the same place share them.

| Region | Games | Themes |
|---|---|---|
| The World | world | Blue Marble (original) · Aurora · Desk Globe |
| United States | usa, usc | Road Atlas (original) · Fourth of July · Park Poster |
| New York State | ny | Autumn in New York (original) · Lake-Effect Snow · Great Lakes Summer |
| New York City | nyc, nysub, nyhd | Classic (original) · Harbor Day · Manhattanhenge · First Snow |
| Philippines | phi, php | Classic (original) · Parol Season · Habagat |
| Metro Manila | mnl | Manila Bay Sunset (original) · Laguna Dawn · Bay Lights |
| Baguio | bag | City of Pines (original) · Panagbenga · Fog Season · Hillside Lights |

Metro Manila stays its own region (as New York City is separate from New York State): its map is a city and a
bay, and its original look (the Manila Bay sunset) is already a scene of its own; the country-wide Philippine
themes (lanterns over open sea, monsoon over the islands) are drawn for an archipelago at sea scale, not for a bay
shoreline.

Baguio (added on main after round 1) is not part of the Philippines region: it is a mountain city with no sea,
and the Philippine themes are scenes on open sea (lanterns over the water, monsoon rain on the sea), so they would
have nothing to draw on. Like Metro Manila it is its own region, with themes of its own (below, added on branch
`bthemes`).

Round 1 of the reviews cut one theme (Alitaptap, mangrove fireflies, Philippines): in play it looked almost the
same as Parol Season, and its fireflies blinked along every coastline right beside the selection blink. A saved
choice of it falls back to the region's original look.

## How it works

* `web/js/themes.js` holds the regions and their themes. Theme 1 of a region is the original look and changes
  nothing (the engine's own palette object is used, untouched). Any other theme is a partial palette laid over the
  game's own (`all`, then `per[game]` for a map that needs different values) plus the name of a pixel-art scene
  in `web/js/art.js` for each game (`art[game]`; the spinning home globe uses `art.home`).
* Saved as `save.theme = { region: themeId }` (only non-original choices are stored). `sanitize()` keeps known
  regions and theme ids only (`KM_THEMES.clean`), so a damaged or older save, or an imported backup, can never
  break the game; the field is in `SAVE_KEYS`, so Export/Import carries it, and importing a backup applies its
  themes at once. A backup made before themes existed has no theme field and leaves this device's themes as they
  are (a theme is a preference, like sound). `themes.js` must load before `app.js` (it does, see `index.html`);
  if it ever didn't, the saved choices would be kept as they are rather than dropped.
* Switching is instant: the palette is re-resolved, the space background and the minimap are rebuilt, labels are
  redrawn, and the new scene keeps its own cached rasters (coast distance fields, star fields) per scene key.
  No per-frame cost is added to the original themes; the new scenes use the same cached helpers as the originals.
* `kc` (NYC maps): colours per kind of surrounding feature (`boro`, `park`, `cemetery`, `outside`, `airport`), so a
  theme colours the parks, the land outside the city and the city round the historic districts the same on all three
  NYC maps; on the subway map they replace the data's own fixed colours (`col` in `maps/nysub.js`). `fcol()` in
  `app.js`: a neighbourhood round the historic districts counts as `boro`, a feature with no kind as `outside`.
* `notes[game]` (optional): the Settings line for one map, where the theme's shared `note` would not be true there.
* Engine additions used by themes (all optional, original palettes do not set them): `flat` (plain land colours on
  a globe instead of the realistic landscape), `sp` (two space colours), `rim` (two atmosphere colours), `hw`
  (white text on buttons), `selb` (the selected place's second blink colour; without it the fill blinks
  `sel`/`sel2` as before, and the outline is always `sel2`), `arts` (scene per game).
* Scenes follow the same rules as the original art: never a pixel of a playable place; boats only where the whole
  sprite fits on open water (`fits`, `routeFits`, `lane`/`sail`); birds fly over everything (`blitAny`); nothing
  is parked under the answer panel (`c.bottom`). Anything that belongs to the water or the land (the poster sun,
  lanterns, the Manhattanhenge sun, the dawn sun's reflection, fireworks, ships, sparkles, raindrop rings, the
  lake-effect snow bands) is found once and then anchored to the map (map units on flat maps, longitude and
  latitude on the globes: `spot`, `picks`, `keepSpot`), so dragging carries it along instead of making it jump;
  only sky and weather (falling rain and snow, birds) follow the screen; the aurora (its ring and its rays beside
  the globe) is computed from the globe's view, so it turns with the Earth. The one scene light allowed over
  playable land is a *veil* (`docs/background_framework.md`, section 10): translucent, capped, checked.
* Each scene lists every colour it puts on the map (`cols(th)` in `art.js`), so the checker can compare them with
  the land, the named colours and the selection (below): `coast` / `water` (recoloured water), `fx` (shapes on
  water or sky), `spark` (small lights, falling snow), `sky` (skyline silhouettes), `boat`, `fly` (birds) and `ctx`
  (shapes on the surrounding land). A theme scene without a non-empty `cols()` fails the checker.
* Scenes get the screen margins to keep clear of: `top` (header), `bottom` (answer panel), `right` (zoom buttons,
  or the home screen's arrow), `left` (the home screen's arrow), `home` (the home screen, whose lower part is the
  game card), `css` (map pixels per CSS pixel) and `lbl(x0, y0, x1, y1)`, which tells whether a box touches a
  label, so decorations such as the parols stay off the names.

### Choosing a theme

* **Settings → Theme** (with a small paint-palette icon): the current region's themes (on the home screen, the
  region of the game on the card; in play, the game being played), each with a four-square swatch of colours the map
  really shows (sea, land, two named colours; Baguio has no sea, so its first square is the surrounding towns; the
  subway map's places are its stations, so it shows water, boroughs, parks and the land outside the city), its name
  and one line about the idea (the theme's `note`, or `notes[game]` where a map needs its own). It is a radio group: one tab stop, the arrow keys move
  the choice, and focus stays on the chosen theme.
* **The palette button in the header**, next to Settings and Pause, the same size and style (44 × 44 px), on the
  home screen and in a game. One tap moves to the next theme of the current region; a short message names it,
  and the region when it covers several maps ("Theme for New York City maps: Harbor Day (2 of 4)"). With a mouse,
  hovering it shows a tooltip with the current theme ("Theme: Parol Season (2 of 3)") and the keys. While the
  view is flying to another game the button already follows the game on the card and is dimmed; a tap then is
  kept (the button gets an accent border, the tooltip says "Next theme on arrival") and applied when the flight
  ends. The icon is a painter's palette (thumb hole, four paint dots) on a 16-pixel grid, drawn at whole device
  pixels at any UI zoom (`--ico`). It is hidden on a map without themes (every region has them now). On phones 360 px wide
  or less it shows on the home screen and in Learn only: in a game the header has no room for a fourth button
  without squeezing the map name and the count (Settings and Alt+T still work there). It is not on the map's zoom column
  (it pushed the zoom buttons under the header on landscape phones) nor on the game card.
* **Keyboard (computers)**: **T** switches to the next theme where no answer can be typed: the home screen,
  Learn and a finished map. During a game T always types the letter T (or, with nothing selected, asks you to
  pick a place, as before). **Alt+T** (**Option+T** on a Mac) switches at any time. Bare T matches the letter
  typed, so it follows the keyboard layout; Alt+T matches the physical key (macOS turns Option+T into "†").
  Text boxes (game search, place search, erase confirmation) never react.

## Readability rules (checked by `tools/check_themes.py`)

All new themes pass every rule; the original looks are reported but exempt (they must not change). The script
reads the real palettes from `themes.js` and `app.js` and the scene colours from `art.js`. The full table of rules,
targets and reasons is at the top of `docs/theme_checks.md`; in short:

* Map labels: white text on a dark `lab` halo, at least 4.5:1.
* Unnamed land vs every named colour ΔE ≥ 20 (≥ 12 under simulated protanopia, deuteranopia and tritanopia);
  named colours ΔE ≥ 15 apart; named colours ΔE ≥ 15 from every sea shade and from the surrounding land
  (≥ 10 under each deficiency), so coastal places and islets never melt into the water or look unplayable.
* Selection: the two blink colours differ by ΔE 30 to 65 (clear, but no harsh white/black flashing over a
  large area); one of them is ΔE ≥ 30 from the land; the outline is ΔE ≥ 25 from the land, from every sea shade
  and from every named colour (≥ 12 under each deficiency); each blink colour is ΔE ≥ 20 from every named colour
  and from the sea, and ΔE ≥ 25 from every named colour (so a selected place never looks named in either phase).
  Where the land is pale (snow, daylight, mist) the blink is dark.
* "Show me" colour ΔE ≥ 10 from the land and ≥ 15 from every named colour.
* Every sea shade ΔE ≥ 20 from the land; surrounding land (Antarctica on the globes too) ΔE ≥ 10 from land and sea.
* Scene colours: water a scene recolours next to the coast (shore ice, poster bands, mist) ΔE ≥ 15 from the land,
  other recoloured water ≥ 10; suns, lanterns, rain and aurora (as blended) ΔE ≥ 20 from the land and ≥ 15 from the
  selection outline; small lights ≥ 12 from the outline.
* Scene glow over playable land (a scene `veil`, `cols().veil`; today only the aurora): alpha ≤ 0.25; every fill
  under the glow, at half and full cap, keeps the separations above against fills with and without the glow
  (land~named ≥ 20, ≥ 12 under each deficiency; named~named ≥ 15; named~sea ≥ 15; outline ≥ 25 from glowing fills;
  blink fills, "Show me", surrounding land, borders as above); a dotted 1-px line may be brighter if half its
  alpha is within the cap and each dot is ΔE ≥ 15 from the outline and the blink fills.
* Borders at least 1.3:1 against every fill; UI text 4.5:1, headings 3:1, button text 4.5:1.
* Distinct: every theme differs from every other theme of the same game in at least two of sea, land, surrounding
  land and named colours (ΔE ≥ 12), one of them being what fills the screen in play.
* Named and selection colours were first chosen by hand for the idea, then nudged by `tools/tune_palette.py`
  (each colour moves only a little) until every rule passes.
* Baguio has no water anywhere on its map, so the rules that compare with the sea are not applied there; its
  distinctness rule counts the land, the surrounding towns (which fill much of the screen) and the named colours.
* Markers for tiny places, the minimap frame (white with a dark edge) and the Subway game's black-and-white
  stations are drawn the same way in every theme; a selected marker's outline is the theme's selection outline,
  which is checked against the sea above.
* No scene names, outlines or points at a place to be named. Scenes are drawn only on water, sky and
  surrounding land, anchored to open water, the sky or the screen, never to an answer. Geographic anchors are
  only open water (lakes, harbour, bay) or neighbouring countries, as in the originals.

## The themes, and why

### The World

1. **Blue Marble** (original). Named after the 1972 Apollo 17 photograph of the whole Earth: realistic landscape
   colours, stars, the Moon, a satellite.
2. **Aurora**. The northern and southern lights as they would look from above the night side of the Earth: a ring
   of light around each magnetic pole (the auroral ovals, about 23° from the geomagnetic poles, i.e. about 67°
   magnetic latitude), drawn on the globe so it turns with the Earth. The northern ring runs mostly over land, so it
   is drawn over land too: across Alaska, northern Canada and Hudson Bay, the tip of Greenland, northern
   Scandinavia and the Siberian coast; the southern ring crosses the Southern Ocean and the edge of Antarctica.
   On open sea it is a bright green line with a soft dithered glow (as before); over the countries it is the same
   light, translucent: a soft glow (screen-blended, alpha ≤ 0.14) and the line as every other pixel (≤ 0.28), so
   every country keeps its colour and the quiz stays readable (checked: rule "scene glow over playable land" in
   `docs/theme_checks.md`). It never touches the selected country and fades out 5 px around it; labels and
   markers are drawn on top. Where a ring reaches the edge of the Earth its rays stand out against space, green
   at the base and violet at the top, as in photographs from the International Space Station. With reduced motion
   the light stands still. The Earth is shown on its night side, so the land is a quiet grey, the sea has only a
   faint moonlit sheen, and named countries glow in bright colours (easier to read than the realistic landscape).
   The atmosphere rim is the aurora's violet, so green never means "selected"; the selected country blinks white
   and a muted mauve-grey with a cool white outline (a selected tiny country's marker frame is that cool white,
   apart from the cream frames).
3. **Desk Globe**. The classroom globe on a full brass meridian ring through the poles, on its stand, in a
   wood-panelled study: a pale sea with faint printed latitude and longitude lines, cream land, political-map
   colours for named countries, a brass rim, tick marks on the ring and the pivots at the poles (an upright,
   full-meridian globe). Antarctica is a pale khaki, so it never looks like a named country.

Cultural note: nothing national or regional is shown; both new themes are about the Earth as a whole.

### United States (states and state capitals)

1. **Road Atlas** (original). A vintage road atlas: water-lined coasts, a compass rose, a schooner (states) or an
   airmail biplane (capitals).
2. **Fourth of July**. Independence Day night, the country's most widely shared public celebration: navy sea,
   moonlit pale land, and fireworks rising and bursting over the oceans, the Gulf, the Great Lakes and the sky.
   A burst is launched only where its whole sphere fits over open water clear of every coast, above the answer
   panel and clear of the zoom buttons (and the home screen's arrows), and it stays put on the globe while you drag. With reduced motion, three bursts stand still. The
   selected state blinks white and a teal mid-tone with an electric lime-yellow outline (like a firework) that
   stays visible against the navy sea. Kept to fireworks (no flags, eagles or political symbols) so it reads as a
   summer-night celebration.
3. **Park Poster**. The flat, bold colours of the late-1930s national-park travel posters (made in 1938-41 under
   the WPA Federal Art Project): a deep teal sea in two flat coast bands, sand-coloured land, rust, forest,
   mustard, slate, plum and sage for named states, a striped poster sun set in the Pacific and spruce-green
   pines across the Canadian boreal forest. Birds cross the sky. (Saguaros were tried and removed: at play zoom
   any cactus south of the border sat next to Arizona and Phoenix and hinted at them.)

Cultural note: the poster theme borrows a graphic style (flat colour, simple shapes), not any poster's imagery
or text; it never adds the stereotyped Native American imagery some period posters used.

### New York State

1. **Autumn in New York** (original; named for what it shows: fall leaves on the lakes, geese, Niagara Falls, a
   lake freighter and a sloop, not only the Hudson Valley).
2. **Lake-Effect Snow**. The snow Lakes Erie and Ontario are famous for: cold west-northwest wind crosses the open
   lakes and drops snow in narrow bands downwind, on western and central New York (the Buffalo Southtowns, Tug
   Hill, Oswego and Syracuse). Drawn on those two lakes only (the map's own Lake Erie and Lake Ontario outlines, so Lake Huron, Lake Simcoe,
   Oneida Lake and the Finger Lakes are left alone): shore ice, the parallel snow bands ("cloud streets")
   streaming west-northwest to east-southeast across the water, and heavier snowfall over the lakes than anywhere
   else; no ice on the ocean. The bands are fixed to the lakes; only the snow in them drifts. The land is snow
   white, so the selected county blinks dark with an orange outline.
3. **Great Lakes Summer**. A sunny day on Lakes Ontario and Erie: bright blue water with sparkles, boats with
   canvas sails and navy hulls on the two lakes (each only where the whole boat fits on open water), gulls, summer-green land. It does
   not draw on the Finger Lakes: at this scale they lie inside counties, and decorating them would point at
   those counties.

### New York City (neighborhoods, subway, historic districts)

The three NYC maps share their themes completely: the user asked for the same theme to look the same on all three.
Each theme has one water colour and water texture, one colour for the land outside the city, one for the parks and
cemeteries, the same sky, sun and props, on every NYC map. Only what a map's readability needs differs:

* the subway's boroughs are a lighter tone of the same colour (the MTA's line colours and black-and-white stations
  need light land: relative luminance at least 0.78), and its skyline stands only on water and on the land outside
  the city, never on a borough, a line or a station;
* on the historic-districts map the city round the districts is the boroughs' colour (the neighbourhoods map's
  land), and the districts take a fill of their own that reads on it (dark brownstone by day, lilac at sunset, a warm
  rose-brick in the snow, brownstone at night). The checker requires that fill to be ΔE 20 or more from every other
  land colour on the map (the city round the districts, parks, cemeteries, airports, the land outside), and 15 or more
  under protanopia and deuteranopia (rule `playable~other land`): a park or cemetery must never pass for a district.

1. **Classic** (original). The neighbourhoods map's night harbour, now on all three maps: navy water, slate city,
   dark-green land outside it, shore lights, the lit skyline with the Empire State Building's changing crown, the
   Staten Island Ferry. The Statue of Liberty, One WTC, the Brooklyn Bridge, the Empire State and the Chrysler stand in
   their real order from west to east (as seen from the Upper Bay). On the subway map the boroughs are a pale moonlit grey; on the historic-districts map the
   districts are brownstone. Decision: before, each map kept its own original look (night harbour, the MTA map's
   cream and pale blue, a sepia engraving with brownstones and a paddle steamer), and the three maps felt like three
   regions; the user asked for one look per theme across the NYC maps, so the region's first map's look is the
   classic of all three, and the engraving, steamer and brownstone row were retired (the skyline is the prop of
   every NYC theme). Round 2 considered bringing the brownstone row back as a shared prop in front of the skyline on
   all three maps; it would cover the skyline's base along the same strip and need its own palette in every theme, so
   the brownstone survives only as the district fill (Classic, Harbor Day) and its unused code was removed. The subway keeps the MTA's line and station colours, which are the game itself.
2. **Harbor Day**. A clear day on the harbor: blue water with sparkles, the orange Staten Island Ferry (shown once
   the view is close enough for its whole route to fit on open water), gulls circling over open water spots of the
   harbour (fliers on map paths, so they never cross land, a line or a station), the skyline in daylight, warm
   sunlit land, vivid green parks and a neutral warm-grey land outside the city (not green, so New Jersey never reads
   as one huge park).
3. **Manhattanhenge**. The few evenings a year (late May and mid-July; 2026: full sun May 29 and July 11, AMNH) when
   the setting sun lines up with Manhattan's cross streets (the grid is turned about 29 to 30° from true north; the
   sun sets at an azimuth of about 299°, seen "across the Hudson River to New Jersey", AMNH): rose water, a glow
   rising from the horizon, the skyline as a dark-plum silhouette with gold edges, peach boroughs, olive parks,
   grey-brown land outside the city, and the sun going down where it really does, west-northwest of Midtown: it is
   searched once along bearings 280 to 318° from Midtown, on open water or on the land outside the city (not an
   answer), never on a borough, neighbourhood, district, park, line or station, 8 px or more inside the safe area
   (clear of the header and the zoom buttons) and clear of labels and the home screen's arrows; where none fits there
   is no disc, only the glow. Faint rays cross open water at the street grid's angle.
4. **First Snow**. A snowy winter night: slate-navy water with a few small ice floes (irregular plates fixed to the
   water away from the shores, sparse: river ice needs a cold snap, as in January 2026, NASA), snow-white city, pale
   snowy parks, slate land outside the city, warm lights along the shore, the skyline's windows, falling snow.

**Art pass 2026-12-05** (theme docs `docs/art/themes/nyc-{classic,day,henge,snow}.md`, review sheets
`docs/art/reviews/2026-12-05/nyc/`). The skyline shared by all four themes is now a true view from the Upper Bay looking
north: the Statue of Liberty, One World Trade Center, the Brooklyn Bridge, the Empire State and Chrysler Buildings in
their real west-to-east order and with the towers' heights to one scale (One WTC tallest, the Chrysler shortest); the
statue faces the viewer (torch on the left); light from the top left in every palette (roofs and left edges lit, right
columns in shade). The landmarks are drawn in `art/nyc/landmarks/*.aseprite` and reach the game only through the
generated module `web/js/gen/landmarks.js` (`tools/aseprite/png_to_sp.py`; their colour keys become the theme roles). A skyline group that would stand under the answer panel, the zoom buttons or the
header is left out (it showed through the panel as a ghost). Colour-blind fixes inside the theme tables: Harbor Day's
selection outline is now near-black and its purple darker; Manhattanhenge's and First Snow's land outside the city
moved away from the water under simulation, and the historic districts' lilac and snow outline followed.

Checker rules for the subway map: the boroughs stay light, parks and cemeteries are apart from the boroughs, the land
outside the city is apart from the boroughs (ΔE 15) and from the parks and cemeteries (12), every kind is apart from
the water, every water shade is ΔE 12 or more from every MTA line colour, and two subway themes differ in the water
(ΔE 15) and in the land outside or the parks. The kind and line colours are read from `maps/nysub.js`. On the other
two NYC maps the rules that compare with the surrounding land check every kind colour the map shows.

### Philippines (major islands and provinces)

1. **Classic** (original). Islands: turquoise sea, coral, a bangka, a vinta, a pawikan, a coconut palm and the
   flag's sun. Provinces: a sky graded in the flag's colours with its sun and three stars.
2. **Parol Season**. The Philippines' long Christmas season (it starts in September, the "ber months") is known
   for the parol, the star lantern hung in windows and streets across the country. The parol recalls the Star of
   Bethlehem and is a Christmas, Christian symbol, which Filipinos of many backgrounds also enjoy as a seasonal
   decoration. A few parols hang over a deep indigo night sea, each on a short string that fades upward (no lines across
   the map; strings at least 24 px apart sideways, and lanterns kept off every label): a five-pointed star in a ring (the
   common round frame) with two long tasselled tails, slowly changing colour like the lit lanterns of San Fernando,
   Pampanga; starlight shimmers on the water. The selected place blinks white and lantern cyan with a silver
   outline, so it keeps an edge in both phases. No religious figures. It is one optional theme among several: the
   Philippines is home to many faiths, including the Muslim communities of Mindanao, and nothing here suggests the
   country is defined by one.
3. **Habagat**. The southwest monsoon, the rainy season (roughly June to October) whose name is a household word in
   the Philippines: a dark grey-green sea and thin, steady rain blowing in from the west and southwest (it drifts
   east as it falls, the opposite of the amihan, the northeast monsoon), with the rings of raindrops on the water, and
   rain squalls (the darker patches of heavier rain seen on the sea from above) stretched southwest to northeast and
   drifting slowly northeast with the wind (one flat darker tone in two ordered-dither steps on the map's own grid).
   PAGASA announces the monsoon's start every year (2026: 30 May; source:
   <https://pagasa.dost.gov.ph/press-release/179>). Theme doc: `docs/art/themes/philippines-habagat.md`.
   Kept calm on purpose, so it evokes the everyday rainy season rather than the floods it can also bring: no storm
   or typhoon imagery, which would make light of real disasters.

Cultural notes: Tagalog words are used as they are used in daily Filipino English (parol, habagat), with an
English line in Settings. Avoided on purpose: festival costumes and body paint (some, such as Ati-Atihan's, are
sensitive), jeepneys and other tourist shorthand, indigenous textile patterns (they belong to specific
communities and were not verified), flag elements in new themes, and religious figures. Do not add a
"Philippine-American Friendship Day / 1946" angle to the US Fourth of July theme.

### Metro Manila

1. **Manila Bay Sunset** (original). The bay's famous sunset in the flag's colours, ships at anchor, the bamboo
   fish pens of Laguna de Bay, banderitas.
2. **Laguna Dawn**. Morning on Laguna de Bay, southeast of the city: pale mist drifting over the water, the low
   sunrise as a few bright orange streaks of reflection on open water (no sun disc, which looked like an island),
   egrets and the same bamboo fish pens. Pale land, so the selected city blinks dark with a pink outline.
3. **Bay Lights**. Manila Bay after dark, and its crowded anchorage: a dozen or more ships riding at anchor on the
   open bay, each drawn lying flat (a long, fairly light hull is its widest part, a short deckhouse aft, a row of
   warm deck lights and anchor lights at bow and stern, and a broken horizontal shimmer on the water below: no
   vertical reflection, which made the ships read as crosses); a few longer tankers, both headings. They are
   scattered (random positions in longitude and latitude with a minimum distance, so they keep their places on
   the map), never by any one city's shore. Warm lights along the shore and starlight on the water.

### Baguio

The map is landlocked and every barangay is a place to name, so every theme draws only on the towns around the city
(context land: La Trinidad, Tuba, Itogon, Sablan, Tublay and further out) and in the sky, never on a barangay. All of
it uses the decoration framework (scatter on map cells, fields on the map's pixel grid, a frame prop at the home
view), so nothing jumps while panning or zooming.

1. **City of Pines** (original). Pine hills, morning mist, blossoms and La Trinidad's strawberry rows.
2. **Panagbenga**. Baguio's flower festival, from the first day of February into early March (2026: 1 February to
   8 March). Its
   name is Kankanaey for "season of blooming"; its symbol is the wild sunflower (*Tithonia diversifolia*), in its
   logo as a spray of wild sunflowers, and its best-known event is the Grand Float Parade, floats covered in fresh
   flowers. The wild sunflowers bloom mostly before the festival (October to late January) and have grown scarce on
   the hills, so the theme does not say the hills are yellow: the sunflower is drawn as the festival's symbol, in a
   few thin drifts of small heads (each head whole, three by three pixels, on a 4 px lattice of the map), set in
   Benguet's pine country (deep pine-green hills, many tall Benguet pines). Flower farms (a field of one flower,
   roses, everlastings or chrysanthemums, dotted among their leaves in rows with dark soil between, a green field
   edge; kept 6 px clear of every label and of the header at the home view) are in La Trinidad, which grows most of
   the country's cut flowers; a rare plot elsewhere. Petals drift over the towns, and at the home view one float of
   flowers with a big sunflower on top (no riders, no figures; a home-view emblem placed where it fits, which says
   nothing about where the parade runs: through the city's streets), kept clear of every label, the header, the answer panel and the home
   screen's arrows, searched from the top right, twice the size on a phone's home screen. Blush land, mid-light
   festive named colours (rose red, plum, cobalt, teal, sky, tangerine), and a blink between dark slate-teal and
   bright lemon with a near-black outline.
3. **Fog Season**. The rainy months (June to October), when Baguio, one of the wettest places in the country, is
   wrapped in fog so thick that it is "like walking on clouds". City of Pines (the original look) already has pines
   and puffs of morning mist; Fog Season is the wet season itself: a dark, rain-soaked teal, a dense stand of tall
   Benguet pines (*Pinus kesiya*, the tree behind the "City of Pines" name: a straight trunk bare of branches for
   about its lower half, and a full crown over the upper half, pyramidal when young and rounded with age; drawn as
   clumps of needles in tiers, widest at or below the crown's middle and tapering into the trunk, nothing hanging
   below the crown, so the tree never reads as a palm; three mature trees and about 30 % young conical ones, jittered
   by up to 2 px in their cells so a stand reads as forest, not rows; sources: Wikipedia, Useful Tropical Plants), low banks of fog lying across the hills and
   drifting slowly east (pixel art: four steps, ordered-dithered on the map's grid, covering about a quarter to a
   third of the hills, thinning out within 8 px of the city so its edge always sits on dark pines), and a fine
   drizzle. The barangays stay clear and pale; the selected barangay blinks near-black and plum with a coral outline.
4. **Hillside Lights**. Nightfall: "tiny lights flicker on one after another from the houses … across Baguio City's
   hills" (Lakad Pilipinas; the original reads "from the houses that sits on across"). The barangays are what you
   name, so the city's own lights are drawn as the city itself: its land is a warm lamplit amber (212, 122, 52), one
   even colour that follows no barangay border, and that glow spills onto the hills along its edge in dithered steps
   that start at the border pixel. Around it the neighbouring towns as settlements rather than a starfield: each town
   a compact cluster of steady warm lit houses, densest at its heart, over a faint warm glow on the ground (a pair of
   windows once zoomed in); thickest in La Trinidad, the valley town against the city's northern edge (part of Metro
   Baguio, about 2,000 people per km²), small hamlets in Tuba, Itogon and further out (about 130 to 170 per km²), and
   a lone house now and then. Only the slopes facing the city twinkle a little (about one light in six), and the one
   cool-white street light is used there only. The named gold was moved from orange to gold to leave room for the
   amber. Its own pine-night UI (blue-green,
   not Bay Lights' navy), bright named colours that differ from the land in lightness, a white and slate blink with a
   magenta outline. No red and green "Christmas" lights (the source's simile is about December; the theme is any
   night). Considered: a view over the neighbouring valley only (no source ties the lights to La Trinidad as seen
   from the city), and replacing the theme with the cool season (no source for frost at Baguio itself); the lit city
   follows the source most closely.

Considered and not made: **Strawberry season** (La Trinidad's strawberry farms are in the town north of Baguio, not
in the city, and the original look already shows a strawberry field there); a **cloud sea** seen from the hills (no
source found that ties it to the view around Baguio itself, as opposed to Mt. Pulag or Mt. Ulap further away); a
**night lights over the city itself, house by house** (they would have to be drawn on the barangays; the city is
lamplit as a whole instead).

Cultural notes. Nothing Ibaloi or Cordilleran is drawn: no textiles, costumes, dances or ritual imagery. The
Panagbenga street dance draws on the Ibaloi Bendian and its dancers wear costumes based on it; it is left out, and
the theme is about the flowers, the sunflower symbol and the floats. Kankanaey is named only to explain the
festival's name. No jeepneys, no tourist shorthand. The fog is weather, not a hazard (no landslides or road closures).

Sources:

* Panagbenga Festival, Wikipedia: <https://en.wikipedia.org/wiki/Panagbenga_Festival> (Kankanaey name, February,
  floats "covered mostly with flowers", sunflower logo, everlasting and sunflower, the Bendian-based street dance).
* "The great Baguio debate: Everlasting or sunflower?", Inquirer:
  <https://newsinfo.inquirer.net/1943772/the-great-baguio-debate-everlasting-or-sunflower> (the sunflower is
  *Tithonia diversifolia*, the symbol of Panagbenga).
* "Where Have All The Sunflowers Gone?", Eurasia Review: <https://www.eurasiareview.com/?p=235388> (wild sunflowers
  on the Cordillera mountainsides, blooming from October to late January; the festival's logo).
* "Valentine's Day, Panagbenga driving demand for Benguet cut flowers", Inquirer:
  <https://newsinfo.inquirer.net/2034503/valentines-day-panagbenga-driving-demand-for-benguet-cut-flowers/amp>
  (Benguet's roses and chrysanthemums; floats "adorned with fresh blooms").
* "Fog and fireplaces: 10 reasons to go to Baguio now", Rappler:
  <https://www.rappler.com/life-and-style/travel/66694-fog-fireplaces-travel-baguio-rainy-days/> (June to October,
  fog "so thick", "like walking on clouds", the wettest city).
* Baguio, Wikipedia: <https://en.wikipedia.org/wiki/Baguio> (rainy season June to October, coolest November to
  February, the city built on hilly terrain, "City of Pines", the Ibaloi as its original inhabitants).
* Pinus kesiya, Wikipedia: <https://en.wikipedia.org/wiki/Pinus_kesiya> (Benguet pine: up to 30 to 35 m, a straight,
  cylindrical trunk, branchlets horizontal to upcurved; Baguio's large stands of it).
* La Trinidad, Benguet, Wikipedia: <https://en.wikipedia.org/wiki/La_Trinidad,_Benguet> (borders Baguio, part of Metro
  Baguio, about 2,041 people per km², supplies most of the country's strawberries and cut flowers). Tuba, Benguet:
  <https://en.wikipedia.org/wiki/Tuba,_Benguet> and Itogon: <https://en.wikipedia.org/wiki/Itogon> (about 166 and 133
  per km²).
* "The Lights Across Baguio's Hills", Lakad Pilipinas:
  <https://www.lakadpilipinas.com/2011/06/baguio-lights-across-baguios-hills.html> (houses on the hills lighting up
  at nightfall, "twinkling like Christmas lights on December nights").

## Review status

The Baguio themes and the stronger subway themes (branch `bthemes`): the builder's self-critique is
`docs/theme_reviews/bag_selfcritique.md`; round 1 of the independent review (culture and accuracy, visual design, UX,
performance and code) is `docs/theme_reviews/bag_round1_*.md`, and what was changed for each item is
`bag_round1_response.md`. Round 2 is to be saved as `bag_round2_*.md`. The NYC region was unified across its three
maps at the user's request during that revision (see the NYC section).

NYC sources added: Manhattanhenge, AMNH Hayden Planetarium: <https://www.amnh.org/research/hayden-planetarium/manhattanhenge>
(2026 dates, the grid "rotated east of north by about 30 degrees", azimuth 299.1°, the view across the Hudson to New
Jersey); "Chilled New York City", NASA Earth Observatory, 28 January 2026:
<https://science.nasa.gov/earth/earth-observatory/chilled-new-york-city/> (ice on the Hudson and East River after more
than a week below freezing).

Round 1 (cultural sensitivity and accuracy; visual design, distinctiveness and colour access; UX, performance
and code) is in `docs/theme_reviews/round1_*.md`; what was changed for each item is in
`docs/theme_reviews/round1_response.md`. The full readability numbers are in `docs/theme_checks.md`.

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
| selected (blink / outline) | #ffffff ↔ #00ff78 / #00ff78 |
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
| surrounding land | #4a474b |
| shown with “Show me” | #c9b98f |
| selected (blink / outline) | #ffffff ↔ #776977 / #f4f5ff |
| borders | land × 0.4 |
| named (6) | #ffd640 #ff6eb8 #65cafe #d190fc #ff923b #f04653 |
| label outline (text #ffffff) | #06141a |
| UI bg / panel / line / accent / button | #030b0c / #0a1d20 / #21504c / #5cffb0 / #ff7aa8 (button text #1a0705) |
| space / atmosphere | #02090c #051418 / #a88cff #5a46b4 |
| scene (web/js/art.js) | `aurora` |

**Desk Globe** · `world`

| part | colours |
|---|---|
| sea (light/mid/dark) | #98c6e2 #8cbcda #80b2d2 |
| unnamed land | #f0e6c8 |
| surrounding land | #b8ae94 |
| shown with “Show me” | #9696aa |
| selected (blink / outline) | #261c3b ↔ #940027 / #7c055f |
| borders | land × 0.55 |
| named (6) | #e25c4c #3d934e #e2aa28 #7668c4 #e16fac #2e8da2 |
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
| selected (blink / outline) | #ffffff ↔ #14c85a / #14c85a |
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
| selected (blink / outline) | #ffffff ↔ #14c85a / #14c85a |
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
| selected (blink / outline) | #fcfdfc ↔ #11677d / #edf007 |
| borders | land × 0.55 |
| named (6) | #df303d #4395ff #e09924 #d05baa #1a9678 #7c2bbe |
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
| selected (blink / outline) | #fcfdfc ↔ #11677d / #edf007 |
| borders | land × 0.55 |
| named (6) | #df303d #4395ff #e09924 #d05baa #1a9678 #7c2bbe |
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
| selected (blink / outline) | #e7e3e0 ↔ #5b3a09 / #1d1207 |
| borders | land × 0.55 |
| named (6) | #c24420 #526b49 #fd9115 #5d62a5 #b44c97 #769537 |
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
| selected (blink / outline) | #e7e3e0 ↔ #5b3a09 / #1d1207 |
| borders | land × 0.55 |
| named (6) | #c24420 #526b49 #fd9115 #5d62a5 #b44c97 #769537 |
| label outline (text #ffffff) | #1e1a12 |
| UI bg / panel / line / accent / button | #0f1d1c / #1b3130 / #3e6360 / #eab040 / #b8482a (button text #ffffff) |
| space / atmosphere | #1e262c #283438 / #f0aa5a #be643c |
| scene (web/js/art.js) | `park` |

**Autumn in New York** · `ny` (original palette)

| part | colours |
|---|---|
| sea (light/mid/dark) | #345c80 #284a6c #1e3a5a |
| unnamed land | #d8ce9a |
| surrounding land | #848068 |
| shown with “Show me” | #6e82aa |
| selected (blink / outline) | #ffffff ↔ #28aaff / #28aaff |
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
| surrounding land | #a8b0be |
| shown with “Show me” | #9696be |
| selected (blink / outline) | #211e32 ↔ #b94e00 / #ff8c28 |
| borders | land × 0.6 |
| named (6) | #be1042 #1935be #0da17f #844e65 #8a7623 #4e3517 |
| label outline (text #ffffff) | #101826 |
| UI bg / panel / line / accent / button | #0b1320 / #16243a / #355180 / #a8d8ff / #ff8a3d (button text #1a0705) |
| scene (web/js/art.js) | `nysnow` |

**Great Lakes Summer** · `ny`

| part | colours |
|---|---|
| sea (light/mid/dark) | #4898d4 #3a88c6 #2e78b8 |
| unnamed land | #d4e4aa |
| surrounding land | #94ac76 |
| shown with “Show me” | #a0a0be |
| selected (blink / outline) | #fdfffc ↔ #ff2a8f / #e003ff |
| borders | land × 0.55 |
| named (6) | #da0b18 #ffb402 #723852 #f8bad2 #e97b2a #1c5a2b |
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
| selected (blink / outline) | #ffffff ↔ #ff7828 / #ff7828 |
| borders | land × 0.45 |
| named (6) | #ff3caa #3ce6ff #ffe63c #96ff5a #b46eff #468cff |
| label outline (text #ffffff) | #05050d |
| UI bg / panel / line / accent / button | #05050d / #121226 / #2e2e55 / #3ce6ff / #ff3caa (button text #1a0705) |
| scene (web/js/art.js) | the game’s own |

**Classic** · `nysub` (original palette)

| part | colours |
|---|---|
| sea (light/mid/dark) | #10122c #0b0d21 #070918 |
| unnamed land | #e6e8f2 |
| surrounding land | #e6e8f2 |
| subway map: boro / park / cemetery / outside / airport | #e6e8f2 / #467058 / #5c806a / #264638 / #c4c6d6 |
| shown with “Show me” | #969696 |
| selected (blink / outline) | #ffffff ↔ #ff288c / #ff288c |
| borders | land × 0.8 |
| named (6) | #ee352e #00933c #0062cf #eb6800 #f6bc26 #9a38a1 |
| label outline (text #ffffff) | #151517 |
| UI bg / panel / line / accent / button | #05050d / #121226 / #2e2e55 / #3ce6ff / #ff3caa (button text #1a0705) |
| scene (web/js/art.js) | the game’s own |

**Classic** · `nyhd` (original palette)

| part | colours |
|---|---|
| sea (light/mid/dark) | #10122c #0b0d21 #070918 |
| unnamed land | #8c6058 |
| surrounding land | #264638 |
| subway map: boro / park / cemetery / outside / airport | #707696 / #264638 / #264638 / #264638 / #264638 |
| shown with “Show me” | #c8beaa |
| selected (blink / outline) | #ffffff ↔ #ff7828 / #ff7828 |
| borders | land × 0.45 |
| named (6) | #ff3caa #3ce6ff #ffe63c #96ff5a #b46eff #468cff |
| label outline (text #ffffff) | #05050d |
| UI bg / panel / line / accent / button | #05050d / #121226 / #2e2e55 / #3ce6ff / #ff3caa (button text #1a0705) |
| scene (web/js/art.js) | the game’s own |

**Harbor Day** · `nyc`

| part | colours |
|---|---|
| sea (light/mid/dark) | #60a0d2 #5292c6 #4684ba |
| unnamed land | #eee2c4 |
| surrounding land | #b0b2a8 |
| subway map: boro / park / cemetery / outside / airport | #eee2c4 / #80c668 / #b0d496 / #b0b2a8 / #c8ccc4 |
| shown with “Show me” | #9696b4 |
| selected (blink / outline) | #1c1b2e ↔ #ff888b / #060a0e |
| borders | land × 0.55 |
| named (6) | #d51021 #0a3fb7 #cc9800 #1c7e36 #7000a3 #be7d41 |
| label outline (text #ffffff) | #1a2430 |
| UI bg / panel / line / accent / button | #0d1824 / #1a2c40 / #3a5a7a / #ffb030 / #ff6040 (button text #1a0705) |
| scene (web/js/art.js) | `hdday`, `nycday`, `subday` |

**Harbor Day** · `nysub`

| part | colours |
|---|---|
| sea (light/mid/dark) | #60a0d2 #5292c6 #4684ba |
| unnamed land | #faf4e2 |
| surrounding land | #b0b2a8 |
| subway map: boro / park / cemetery / outside / airport | #faf4e2 / #80c668 / #b0d496 / #b0b2a8 / #d8dcd2 |
| shown with “Show me” | #9696b4 |
| selected (blink / outline) | #1c1b2e ↔ #ff888b / #ff288c |
| borders | land × 0.8 |
| named (6) | #d51021 #0a3fb7 #cc9800 #1c7e36 #7000a3 #be7d41 |
| label outline (text #ffffff) | #151517 |
| UI bg / panel / line / accent / button | #0d1824 / #1a2c40 / #3a5a7a / #ffb030 / #ff6040 (button text #1a0705) |
| scene (web/js/art.js) | `hdday`, `nycday`, `subday` |

**Harbor Day** · `nyhd`

| part | colours |
|---|---|
| sea (light/mid/dark) | #60a0d2 #5292c6 #4684ba |
| unnamed land | #603c34 |
| surrounding land | #b0b2a8 |
| subway map: boro / park / cemetery / outside / airport | #eee2c4 / #80c668 / #b0d496 / #b0b2a8 / #c8ccc4 |
| shown with “Show me” | #9696b4 |
| selected (blink / outline) | #1c1b2e ↔ #ff888b / #060a0e |
| borders | land × 0.55 |
| named (6) | #d51021 #0a3fb7 #cc9800 #1c7e36 #7000a3 #be7d41 |
| label outline (text #ffffff) | #1a2430 |
| UI bg / panel / line / accent / button | #0d1824 / #1a2c40 / #3a5a7a / #ffb030 / #ff6040 (button text #1a0705) |
| scene (web/js/art.js) | `hdday`, `nycday`, `subday` |

**Manhattanhenge** · `nyc`

| part | colours |
|---|---|
| sea (light/mid/dark) | #ba6864 #a0545e #804054 |
| unnamed land | #f6be96 |
| surrounding land | #c4aca6 |
| subway map: boro / park / cemetery / outside / airport | #f6be96 / #a6a076 / #baa676 / #c4aca6 / #ccac9c |
| shown with “Show me” | #968caa |
| selected (blink / outline) | #ffffff ↔ #474753 / #070827 |
| borders | land × 0.55 |
| named (6) | #275ed3 #d4089c #11827d #7600b4 #c20013 #336c2d |
| label outline (text #ffffff) | #2a1020 |
| UI bg / panel / line / accent / button | #190b13 / #2e1622 / #6a3442 / #ffb347 / #ff6a4a (button text #1a0705) |
| scene (web/js/art.js) | `hdhenge`, `nychenge`, `subhenge` |

**Manhattanhenge** · `nysub`

| part | colours |
|---|---|
| sea (light/mid/dark) | #ba6864 #a0545e #804054 |
| unnamed land | #ffe4c8 |
| surrounding land | #c4aca6 |
| subway map: boro / park / cemetery / outside / airport | #ffe4c8 / #a6a076 / #baa676 / #c4aca6 / #e8c6ac |
| shown with “Show me” | #968caa |
| selected (blink / outline) | #ffffff ↔ #474753 / #ff288c |
| borders | land × 0.8 |
| named (6) | #275ed3 #d4089c #11827d #7600b4 #c20013 #336c2d |
| label outline (text #ffffff) | #151517 |
| UI bg / panel / line / accent / button | #190b13 / #2e1622 / #6a3442 / #ffb347 / #ff6a4a (button text #1a0705) |
| scene (web/js/art.js) | `hdhenge`, `nychenge`, `subhenge` |

**Manhattanhenge** · `nyhd`

| part | colours |
|---|---|
| sea (light/mid/dark) | #ba6864 #a0545e #804054 |
| unnamed land | #c4b4ee |
| surrounding land | #c4aca6 |
| subway map: boro / park / cemetery / outside / airport | #f6be96 / #a6a076 / #baa676 / #c4aca6 / #ccac9c |
| shown with “Show me” | #968caa |
| selected (blink / outline) | #ffffff ↔ #474753 / #070827 |
| borders | land × 0.55 |
| named (6) | #275ed3 #d4089c #11827d #7600b4 #c20013 #336c2d |
| label outline (text #ffffff) | #2a1020 |
| UI bg / panel / line / accent / button | #190b13 / #2e1622 / #6a3442 / #ffb347 / #ff6a4a (button text #1a0705) |
| scene (web/js/art.js) | `hdhenge`, `nychenge`, `subhenge` |

**First Snow** · `nyc`

| part | colours |
|---|---|
| sea (light/mid/dark) | #36486e #2e3e62 #263456 |
| unnamed land | #e6ecf5 |
| surrounding land | #72768a |
| subway map: boro / park / cemetery / outside / airport | #e6ecf5 / #a4bad8 / #b6c6e0 / #72768a / #a6b2ca |
| shown with “Show me” | #9696b4 |
| selected (blink / outline) | #ece687 ↔ #0578bb / #ffab81 |
| borders | land × 0.6 |
| named (6) | #a3123a #1a6550 #360db7 #a18915 #7d40a4 #5ea09f |
| label outline (text #ffffff) | #0a1022 |
| UI bg / panel / line / accent / button | #060b18 / #101a30 / #2c3e66 / #bfe3ff / #ff8f5a (button text #1a0705) |
| scene (web/js/art.js) | `hdsnow`, `nycsnow`, `subsnow` |

**First Snow** · `nysub`

| part | colours |
|---|---|
| sea (light/mid/dark) | #36486e #2e3e62 #263456 |
| unnamed land | #f6f8fc |
| surrounding land | #72768a |
| subway map: boro / park / cemetery / outside / airport | #f6f8fc / #a4bad8 / #b6c6e0 / #72768a / #bec8dc |
| shown with “Show me” | #9696b4 |
| selected (blink / outline) | #ffffff ↔ #0578bb / #ff288c |
| borders | land × 0.8 |
| named (6) | #a3123a #1a6550 #360db7 #a18915 #7d40a4 #5ea09f |
| label outline (text #ffffff) | #151517 |
| UI bg / panel / line / accent / button | #060b18 / #101a30 / #2c3e66 / #bfe3ff / #ff8f5a (button text #1a0705) |
| scene (web/js/art.js) | `hdsnow`, `nycsnow`, `subsnow` |

**First Snow** · `nyhd`

| part | colours |
|---|---|
| sea (light/mid/dark) | #36486e #2e3e62 #263456 |
| unnamed land | #d87a76 |
| surrounding land | #72768a |
| subway map: boro / park / cemetery / outside / airport | #e6ecf5 / #a4bad8 / #b6c6e0 / #72768a / #a6b2ca |
| shown with “Show me” | #9696b4 |
| selected (blink / outline) | #ece687 ↔ #0578bb / #121800 |
| borders | land × 0.6 |
| named (6) | #a3123a #1a6550 #360db7 #a18915 #7d40a4 #5ea09f |
| label outline (text #ffffff) | #0a1022 |
| UI bg / panel / line / accent / button | #060b18 / #101a30 / #2c3e66 / #bfe3ff / #ff8f5a (button text #1a0705) |
| scene (web/js/art.js) | `hdsnow`, `nycsnow`, `subsnow` |

**Classic** · `phi` (original palette)

| part | colours |
|---|---|
| sea (light/mid/dark) | #34c4d2 #1ea0c4 #147cb0 |
| unnamed land | #f0dea0 |
| surrounding land | #968c6e |
| shown with “Show me” | #a0aaaa |
| selected (blink / outline) | #ffffff ↔ #181224 / #181224 |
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
| selected (blink / outline) | #ffffff ↔ #181224 / #181224 |
| borders | land × 0.55 |
| named (6) | #fcd116 #5aaaff #b060dc #28a05a #0096a0 #aadc3c |
| label outline (text #ffffff) | #06102a |
| UI bg / panel / line / accent / button | #06102a / #0c2056 / #1f3a8a / #fcd116 / #ce1126 (button text #ffffff) |
| scene (web/js/art.js) | the game’s own |

**Parol Season** · `phi`

| part | colours |
|---|---|
| sea (light/mid/dark) | #22184e #19113e #110b30 |
| unnamed land | #ead8ac |
| surrounding land | #625a70 |
| shown with “Show me” | #907898 |
| selected (blink / outline) | #ffffff ↔ #2ab0c4 / #b3bfcd |
| borders | land × 0.55 |
| named (6) | #d6283e #1e77db #fc9e00 #1f995b #b249b8 #ea6e1e |
| label outline (text #ffffff) | #0c0e26 |
| UI bg / panel / line / accent / button | #070818 / #121436 / #30346e / #ffd23f / #ff5a6e (button text #1a0705) |
| scene (web/js/art.js) | `parol` |

**Parol Season** · `php`

| part | colours |
|---|---|
| sea (light/mid/dark) | #22184e #19113e #110b30 |
| unnamed land | #ead8ac |
| surrounding land | #625a70 |
| shown with “Show me” | #907898 |
| selected (blink / outline) | #ffffff ↔ #2ab0c4 / #b3bfcd |
| borders | land × 0.55 |
| named (6) | #d6283e #1e77db #fc9e00 #1f995b #b249b8 #ea6e1e |
| label outline (text #ffffff) | #0c0e26 |
| UI bg / panel / line / accent / button | #070818 / #121436 / #30346e / #ffd23f / #ff5a6e (button text #1a0705) |
| scene (web/js/art.js) | `parol` |

**Habagat** · `phi`

| part | colours |
|---|---|
| sea (light/mid/dark) | #3a6068 #32565e #2a4c56 |
| unnamed land | #d2d8c6 |
| surrounding land | #8c9282 |
| shown with “Show me” | #9696b4 |
| selected (blink / outline) | #ffffff ↔ #564a49 / #030012 |
| borders | land × 0.55 |
| named (6) | #c43a30 #0f4ed2 #e78500 #268f57 #6f1878 #d15393 |
| label outline (text #ffffff) | #162426 |
| UI bg / panel / line / accent / button | #0b1416 / #16262a / #38545a / #8fe3d0 / #ffb03a (button text #1a0705) |
| scene (web/js/art.js) | `habagat` |

**Habagat** · `php`

| part | colours |
|---|---|
| sea (light/mid/dark) | #3a6068 #32565e #2a4c56 |
| unnamed land | #d2d8c6 |
| surrounding land | #8c9282 |
| shown with “Show me” | #9696b4 |
| selected (blink / outline) | #ffffff ↔ #564a49 / #030012 |
| borders | land × 0.55 |
| named (6) | #c43a30 #0f4ed2 #e78500 #268f57 #6f1878 #d15393 |
| label outline (text #ffffff) | #162426 |
| UI bg / panel / line / accent / button | #0b1416 / #16262a / #38545a / #8fe3d0 / #ffb03a (button text #1a0705) |
| scene (web/js/art.js) | `habagat` |

**Manila Bay Sunset** · `mnl` (original palette)

| part | colours |
|---|---|
| sea (light/mid/dark) | #16348c #0c266c #081a4c |
| unnamed land | #ded0b2 |
| surrounding land | #786c5c |
| shown with “Show me” | #a096aa |
| selected (blink / outline) | #ffffff ↔ #a03cff / #a03cff |
| borders | land × 0.5 |
| named (6) | #e62832 #ffd21e #1e6edc #1eaa5a #f078c8 #ff8c1e |
| label outline (text #ffffff) | #06102a |
| UI bg / panel / line / accent / button | #06102a / #0c2056 / #1f3a8a / #fcd116 / #ce1126 (button text #ffffff) |
| scene (web/js/art.js) | the game’s own |

**Laguna Dawn** · `mnl`

| part | colours |
|---|---|
| sea (light/mid/dark) | #9ebaca #8fb0c4 #82a4bc |
| unnamed land | #eee4d0 |
| surrounding land | #b8b6ac |
| shown with “Show me” | #9696b4 |
| selected (blink / outline) | #1a1f3b ↔ #d762ff / #ff549b |
| borders | land × 0.55 |
| named (6) | #b22837 #1459db #e19a03 #2f825c #823e93 #ad602f |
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
| selected (blink / outline) | #fbfcfd ↔ #1759a0 / #edff4a |
| borders | land × 0.55 |
| named (6) | #ca2053 #0f99fa #ed9e06 #3aa54f #943ecb #e6661e |
| label outline (text #ffffff) | #0a0e22 |
| UI bg / panel / line / accent / button | #05081a / #0e1430 / #283466 / #ffcf5a / #ff5a8a (button text #1a0705) |
| scene (web/js/art.js) | `mnlnight` |

**City of Pines** · `bag` (original palette)

| part | colours |
|---|---|
| sea (light/mid/dark) | #96bccc #86b0c4 #78a4bc (not on this map: Baguio has no water) |
| unnamed land | #d8e0ca |
| surrounding land | #689270 |
| shown with “Show me” | #a8a0b2 |
| selected (blink / outline) | #ffffff ↔ #9632ff / #9632ff |
| borders | land × 0.5 |
| named (6) | #e03c48 #facc3c #28aaa0 #468ce1 #f582af #f08c32 |
| label outline (text #ffffff) | #0b1611 |
| UI bg / panel / line / accent / button | #0b1611 / #14281e / #2f5140 / #f6c945 / #e0465c (button text #ffffff) |
| scene (web/js/art.js) | the game’s own |

**Panagbenga** · `bag`

| part | colours |
|---|---|
| sea (light/mid/dark) | #78aad2 #689ec8 #5a92be (not on this map: Baguio has no water) |
| unnamed land | #fcece6 |
| surrounding land | #3e6e4c |
| shown with “Show me” | #a096b4 |
| selected (blink / outline) | #294a4f ↔ #e2f060 / #161428 |
| borders | land × 0.55 |
| named (6) | #d63460 #963282 #3462d6 #169696 #28aaf0 #ec7020 |
| label outline (text #ffffff) | #1c2410 |
| UI bg / panel / line / accent / button | #10150a / #1d2812 / #45602a / #ffd23f / #e0466c (button text #1a0705) |
| scene (web/js/art.js) | `bagbloom` |

**Fog Season** · `bag`

| part | colours |
|---|---|
| sea (light/mid/dark) | #96aabe #8aa0b6 #7e96ae (not on this map: Baguio has no water) |
| unnamed land | #e0e4ea |
| surrounding land | #3e585c |
| shown with “Show me” | #a0a0ba |
| selected (blink / outline) | #10110f ↔ #5d166a / #ec7b59 |
| borders | land × 0.55 |
| named (6) | #b23146 #efb424 #208b80 #485ec3 #b160a5 #96630e |
| label outline (text #ffffff) | #141c20 |
| UI bg / panel / line / accent / button | #0b1012 / #162024 / #34484e / #cfe3e8 / #ff9a52 (button text #1a0705) |
| scene (web/js/art.js) | `bagfog` |

**Hillside Lights** · `bag`

| part | colours |
|---|---|
| sea (light/mid/dark) | #14282c #102226 #0c1c20 (not on this map: Baguio has no water) |
| unnamed land | #d47a34 |
| surrounding land | #102022 |
| shown with “Show me” | #787868 |
| selected (blink / outline) | #fefdfd ↔ #333a56 / #de029c |
| borders | land × 0.55 |
| named (6) | #faee77 #ffaac4 #6fcefe #78e8a0 #ffc300 #286edc |
| label outline (text #ffffff) | #08181a |
| UI bg / panel / line / accent / button | #061210 / #0c211e / #25504a / #ffc46a / #ff9a5a (button text #1a0705) |
| scene (web/js/art.js) | `baglights` |

<!-- /palettes -->
