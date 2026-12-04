# Round 1 review: cultural sensitivity and factual accuracy

Reviewer scope: the 16 new themes (and the new names/notes given to the 6 original looks) in
`web/js/themes.js`, the theme scenes in `web/js/art.js` (lines 767-1082), `docs/themes.md`, and the screenshots in
`km-themes-test/shots/` (all Philippines, Metro Manila, NYC, NY State, US and World themes, desktop and a sample of phone).
No code was changed.

## Overall verdict

The set is careful and respectful. There are no flags, eagles, religious figures, festival costumes, jeepneys,
"exotic" textiles or other tourist shorthand, and nothing caricatures a people. The Tagalog words are spelled
correctly (*parol*, *habagat*, *alitaptap*, *banderitas*, *bangka*, *vinta*, *pawikan*). The rule against giving
away answers is followed almost everywhere: scenes are drawn on water, sky or surrounding land, never on a place
you have to name.

The problems are mostly about **accuracy and specificity**, not offence. Several themes claim something specific
that the art does not show, or shows backwards:

* **Habagat**: the rain drifts the way the *amihan* (northeast monsoon) blows, not the habagat.
* **Finger Lakes Summer**: nothing is drawn on the Finger Lakes.
* **Lake-Effect Snow**: the snow is the same everywhere, and there is ice on the Atlantic coast.
* **Aurora**: says "seen from orbit", but draws curtains as seen from the ground, pasted across space.
* **Manhattanhenge**: the sun that defines it sits behind the answer panel during play.

A Filipino or a New Yorker would notice exactly these details, so they matter more than their size suggests.
There is also a lot of sameness: 6 of the 16 new themes are "dark navy night + small lights" (Aurora,
Fourth of July, First Snow, Parol, Alitaptap, Bay Lights).

---

## Per-theme review

### The World

#### Aurora: **revise**
* **Accuracy (factual).** `docs/themes.md:78` says "seen from orbit". The art (`art.js:811-827`) draws two
  horizontal bands of upright curtain rays across the whole screen, at fixed screen heights (`top + H*.2` and
  `H - bottom - H*.1`), whatever the globe is showing. In `desk_world_aurora_home.png` the upper band runs level
  with North Africa, and in `phone_world_aurora_home.png` it sits beside the Sahara. From orbit an aurora is an
  **oval ring around each magnetic pole** (about 65-70° magnetic latitude). It hugs the Earth's limb at roughly
  100-300 km up; it is not a curtain floating far out in space. Upright rays are how it looks from the ground.
* **Fix (pick one).** (a) Keep the art and make the claim honest. Settings note: "Northern and southern lights in
  the night sky around a moonlit Earth". Drop "seen from orbit" in the doc. (b) Better and more distinctive: draw
  the glow on space pixels just outside the limb where the auroral ovals meet it. Project points at ±67° latitude
  with `geo('world', …)`, push them outward a few px, and draw with `pxS`, so the light follows the poles as the
  globe turns.
* Minor: a "night-side Earth" is shown with a bright specular glint on the ocean (`globeOcean(T, …, [110,190,190])`,
  visible off West Africa). Call it moonlight in the doc, or dim it.
* Culture: neutral, no national content. OK.

#### Desk Globe: **keep** (minor accuracy nit)
* `art.js:845` puts the pivot pins on a 23.5° tilt, but the globe's map is drawn north-up (`desk_world_desk_home.png`).
  On a real tilted desk globe the meridian ring passes through the poles and the map is tilted too, so these pins
  don't line up with the poles. Either put the pins at top and bottom (a full-meridian upright globe, also a real
  type) or drop the "23.5° tilt" line from `docs/themes.md:84`.
* Culture: neutral. The colours are generic political-map colours; there is no text on the globe. Good.

### United States

#### Fourth of July: **keep**
* Accurate and tasteful. It is limited to fireworks over water and sky (`art.js:854-875`), with no flags,
  eagles or political symbols (`docs/themes.md:92-94`). Public displays over harbours, rivers and lakes are
  typical, so the anchoring is apt.
* Guardrail for later edits: don't add a "Philippine-American Friendship Day / 1946" angle (July 4 was the date of
  Philippine independence from the US until 1962). It is a nice fact, but politically loaded in a gift app.
* Sameness: another navy night (see the cross-cutting notes).

#### Park Poster: **keep, small fix**
* The style claim is accurate. The flat-colour national-park posters were made by the WPA Federal Art Project in
  the late 1930s (1938-41). Suggest writing "late 1930s" in `docs/themes.md:95`.
* **Mild answer hint.** The saguaro at `[-112.3, 30.7]` (`art.js:881`) sits just south of the Arizona border.
  In `desk_usc_park_play.png` the cactus cluster sits right under the **Phoenix** marker, and saguaros are a
  well-known Arizona icon, so it points at Arizona and Phoenix. Fix: drop that point and keep only the ones near
  Hermosillo and Guaymas (`[-111.0, 29.1]`, `[-110.9, 28.0]`), or remove the saguaros (the pines in Canada carry
  the idea well enough).
* Guardrail: vintage travel posters often used stereotyped Native American imagery, and many parks sit on lands
  taken from Native nations. Keep the theme style-only, as the doc says (`:101-102`), and never add totem poles,
  headdresses, tipis and similar.

### New York State

#### Hudson Valley Autumn (original look; new name): **keep the look, consider renaming**
* The name is new in `themes.js:45`, but the scene puts maple leaves on Lakes Erie and Ontario, Lake Champlain and
  Long Island Sound, plus Niagara Falls and a Lake Ontario freighter (`art.js:330-381`). None of that is in the
  Hudson Valley. The sloop is offshore, not on the Hudson. "Autumn in New York" or "Fall Foliage" would be
  accurate. Low priority, because the original code comment uses the same name.

#### Lake-Effect Snow: **revise**
* **Not lake-effect specific.** `art.js:898-907` lays shore ice on *every* shoreline and drops uniform snowfall
  over all water and surrounding land. `desk_ny_snow_home.png` shows thick white ice along the Atlantic, Cape Cod
  and the south shore of Long Island. Ocean coasts don't get that, and lake-effect snow by definition falls in
  narrow bands downwind (east and southeast) of the lakes. As drawn, this is "winter", not "lake-effect".
* **Wording.** `docs/themes.md:108`: "western and northern New York". The classic snowbelts are the Buffalo
  Southtowns (east of Lake Erie), and the Tug Hill Plateau, Oswego and Syracuse (east and southeast of Lake
  Ontario). Better: "western and central New York, downwind of Lakes Erie and Ontario".
* **Fixes.**
  1. Put the shore ice only on Great Lakes water. Gate on longitude, or on distance from the `geo('ny', …)`
     points of the two lakes; at most a faint frost on the ocean.
  2. Draw the signature image of lake-effect snow: **parallel cloud or snow bands streaming across the lakes from
     west-northwest to east-southeast**, like the familiar satellite "cloud streets". Draw them on lake water only,
     so no county is touched or hinted. Make the snowfall denser over the lakes than over the ocean.
  This makes the theme accurate and uniquely New York.

#### Finger Lakes Summer: **revise (rename at least). Must fix**
* **Name not supported by the art.** `docs/themes.md:111-112` and `art.js:911` put the sailboats on Lake Ontario,
  Lake Erie, Long Island Sound and the Atlantic. Nothing is drawn on the Finger Lakes. In `desk_ny_summer_play.png`
  the Finger Lakes are thin slivers inside counties, below the glints' `D >= 15` open-water threshold, so they get
  nothing at all. Putting boats there would also hint at Seneca, Cayuga, Yates, Schuyler and Ontario counties, so
  the art can't honestly be about the Finger Lakes.
* **Generic.** Sailboats, sparkles and gulls on blue water could be anywhere.
* **Fix.** Rename to something the art shows: "Great Lakes Summer" or "Summer on Lake Ontario", with the boats
  kept on the Great Lakes (drop the Long Island Sound and Atlantic boats, or rename "Summer Sails"). For more
  New York character without hinting at counties, add a lake freighter (laker) or a Lake Ontario sunset glow on
  the western lake water.

### New York City (neighborhoods, subway, historic districts)

#### Harbor Day: **keep**
* Accurate: the Staten Island Ferry is orange, its route Whitehall to St. George is right (`art.js:968`), and the
  Statue of Liberty is verdigris green. The ferry and the skyline were already in the original look, so nothing new
  is given away. It is a bit generic (gulls and glints), but the ferry makes it New York.

#### Manhattanhenge: **revise**
* **The facts are right.** The Manhattan grid is rotated about 29° east of true north. On roughly four evenings a
  year (around 28-30 May and 11-13 July) the sunset lines up with the cross streets. "The few evenings a year"
  (`docs/themes.md:122`) is right.
* **The defining element is hidden during play.** `hengeSun` (`art.js:960-963`) puts the sun at
  `x = W*.54`, at the bottom of the view. On the home screen it reads well (`desk_nyc_henge_home.png`: the sun
  between the towers). In play, the answer panel covers it (`desk_nyc_henge_play.png`), and on phones the keyboard
  does (`phone_nyc_henge_play.png`), so the theme becomes "pink water". There is also no hint of the
  *grid alignment*, which is what makes Manhattanhenge Manhattanhenge.
* **Fix.** Move the sun toward the **left** of the view (around `x = .12-.2W`). That is still on the skyline
  horizon, it is also geographically right (the sun sets in the west-northwest, over New Jersey), and it stays
  clear of the panel. Optionally add 2-4 faint parallel light rays on *open water only* (`openMask`) at the grid
  bearing (about 29° above the horizontal, rising to the left on a north-up map), as if sunlight were pouring
  down the cross streets. Rays must never cross land, or they would point at neighborhoods.
* On the subway map the theme is only a tint (`subhenge`). That is acceptable, because the MTA map has to stay
  readable.

#### First Snow: **keep**
* Plausible and NYC-flavoured (brownstone cornices, stoops, lamp posts). No accuracy claims to check. It is one of
  the six navy nights, but the snow-white land sets it apart.

### Philippines (islands, provinces)

#### Parol Season: **keep, with revisions**
* **Facts.** The popular Christmas season does start with the "ber months" (September). San Fernando, Pampanga is
  the "Christmas Capital", and its Giant Lantern Festival (*Ligligan Parul*) lanterns do cycle through lit
  patterns. The classic parol is a five-pointed star with two tails (*buntot*). All accurate.
* **Recognisability.** In `desk_phi_parol_home.png` and `desk_phi_parol_play.png` the parols read as **generic
  glowing stars floating over the sea** on a dotted, starry background. A Filipino would recognise a parol by the
  **hoop or ring framing the star** (the common *bilog* style), the longer tassel tails, and that it **hangs**.
  Lanterns floating over open ocean look a little like UFOs. Fixes (all on water or sky, anchored to the screen as
  now):
  1. Draw a thin string or wire from the top edge of the view down to each parol, so they read as hung lanterns.
  2. Add the ring (radius about 8 px, 1 px line, darker than the fill) and lengthen the tails to about 8-10 px
     with a little fringe.
  3. Optionally, small concentric star-in-star patterns on the colour cycle, like the San Fernando lanterns.
* **Religious framing (doc).** `docs/themes.md:138` says "Shown as a seasonal light tradition, with no religious
  figures." That's fine, but don't over-secularise. The parol recalls the Star of Bethlehem and is a Christmas
  (Christian) symbol that Filipinos of many backgrounds also enjoy as a seasonal decoration. Say that plainly.
  The note about Muslim communities and other faiths (`:139-140`) is good and should stay.

#### Habagat: **revise. Must fix the wind direction**
* **Factual error in the art.** `art.js:1035`: `x = ((R[k] - y * .35) % W + W) % W`, with `y` increasing over
  time. Each drop drifts **left** as it falls, i.e. toward the southwest on a north-up map, as if blown from the
  **northeast**. That is the **amihan** (northeast monsoon, roughly November to March), the habagat's opposite.
  The habagat blows from the southwest and west, off the West Philippine Sea onto western Luzon. The streak
  tails are also drawn up-left (`x - .35, y - 1`, `x - .7, y - 2`), which doesn't match the motion. Filipinos
  learn amihan and habagat as a pair, so this is exactly the detail to get right.
* **Fix.** Use `x = R[k] + y * .35` (drops drift right, toward the east and northeast) and keep the trail at
  `x - .35, y - 1` and `x - .7, y - 2`. Then trail and motion agree, and the rain is driven from the west and
  southwest.
* **Season.** "Roughly June to October" (`docs/themes.md:141`) is fine. PAGASA typically declares the onset in
  late May or June, and it ends around September or October.
* **Wording.** "Every Filipino knows by name" is a sweeping generalisation. Suggest "a household word in the
  Philippines". The habagat also brings serious floods (for example the 2012 Manila floods, and the 2024 habagat
  boosted by Typhoon Carina). "Calm, never stormy" is the right choice; the doc could say why: so that it evokes
  the everyday rainy season, not its disasters.
* Distinctiveness: good. It is the only daytime-rain theme in the app and very specific to the Philippines.

#### Alitaptap: **keep, soften one claim**
* **Facts.** Donsol (Sorsogon) and the Iwahig River (Puerto Princesa, Palawan) are both well-known firefly-watching
  rivers, as are the Abatan River in Bohol and others. The doc's phrase "whole trees of them blink in unison"
  (`:145-146`) is stronger than sources reliably say for the Philippines. Synchronous flashing in mangrove
  *Pteroptyx* is well documented elsewhere in Southeast Asia, but Philippine travel accounts describe trees
  "twinkling" and lit up "like Christmas trees", with mixed reports on how synchronised they are. Suggest:
  "whole mangrove trees light up with fireflies that flash in rhythm". The settings note "blinking together" is
  fine as poetry.
* **Art.** `art.js:1046` groups fireflies into 10-px cells that share a phase. That's a reasonable nod to
  clustered, in-step flashing. It is anchored to all coasts alike, including Borneo and Taiwan (fireflies live
  there too), so it gives nothing away. Good.
* Optional nicety: firefly tours are best on dark, moonless nights. The crescent moon (`moonOnWater`) is fine, but
  keep it a thin crescent, not a bright full moon.
* Optional inclusivity: *alitaptap* is Tagalog; in Bisaya/Cebuano and Hiligaynon it is *aninipot*. The Settings
  line could read "Fireflies (alitaptap / aninipot) in the coastal mangroves". This fits the doc's own aim of not
  centring one region.

### Metro Manila

#### Manila Bay Sunset (original): unchanged, **keep**. (FYI only: it, and the Philippines Classic, use the flag's
sun and stars as decoration. This is common, affectionate Filipino and Filipino-American design and isn't a
concern here, but it is the reason none of the new themes should add flag elements, and they correctly don't.)

#### Laguna Dawn: **keep**
* **Facts.** Laguna de Bay lies southeast of the city and borders Taguig and Muntinlupa. Bamboo fish pens and
  cages are concentrated in the West Bay, which is where `art.js:1062-1069` places them. Egrets are common around
  the lake and the bay (the Las Piñas-Parañaque wetland is known for them). Sunrise over the eastern lobe is
  directionally right. Accurate.
* Place-specific (the fish pens) and visually distinct from everything else (the only pale and misty theme).
  Good.

#### Bay Lights: **keep, make more Manila-specific**
* Accurate: there are lit shorelines, and ships at anchor in Manila Bay.
* **Generic.** It reuses `shoreLights` (also the engine of the NYC night harbor) on a navy sea. As drawn it could
  be any night harbour. Two things are truly distinctive about Manila Bay at night, and one can be drawn without
  pointing at a city: the **crowded anchorage**, where dozens of ships wait at anchor with deck lights on.
  `art.js:1079` has only 4 ships. Raising this to about 10-16 small anchored ships scattered over open bay water
  (with `openSpot` and a minimum spacing), each with a white anchor light and a soft reflection, would make it
  unmistakably Manila Bay. Don't single out the Roxas Boulevard baywalk or the Pasay Ferris wheel: that would
  point at Manila and Pasay.

---

## Cross-cutting notes

1. **Too many navy nights.** Aurora, Fourth of July, First Snow, Parol, Alitaptap and Bay Lights all use a
   near-black blue sea with small lights. The Philippines region has two night themes in a row (Parol, then
   Habagat, then Alitaptap in cycle order). Suggest keeping the hues clearly apart: Parol deep indigo-violet,
   Alitaptap deep green-teal (it already is, keep it greener), Bay Lights warm sodium-orange reflections rather
   than blue.
2. **Names must match the art.** "Finger Lakes", "Hudson Valley" and "Lake-Effect" all name a sub-region or
   phenomenon the art doesn't show. A quiz app teaches geography, so its labels shouldn't mislead.
3. **No answer give-aways found** apart from the Park Poster saguaro next to Arizona and Phoenix. Everything else
   is anchored to open water, the sky, the screen or neighbouring countries, as `docs/themes.md:68-70` promises.
   All proposed fixes keep to that rule (rays and bands on water only; no lights or anchors on a specific city's
   shore).
4. **Language.** All the Filipino terms are correct and used as they are in Filipino English. Consider the
   bilingual firefly note above. Avoid generalisations ("every Filipino…") in user-facing text and the doc.
5. **Nothing reductive found** for Filipinos, New Yorkers, Americans or any country on the World map. The choices
   to avoid typhoons, festival body paint (Ati-Atihan), jeepneys, indigenous textiles, flags and religious figures
   are sound, and should be written down as standing rules for future themes.

## Prioritised must-fix list

1. **Habagat rain direction** (`art.js:1035`): make the drops drift right (from the west and southwest) and make
   the streak trail match the motion. As drawn, the habagat theme shows the amihan.
2. **Finger Lakes Summer**: rename to match the art (for example "Great Lakes Summer"), and remove or re-justify
   the Long Island Sound and Atlantic boats. Update `themes.js:51` and `docs/themes.md:111-112`.
3. **Lake-Effect Snow**: shore ice on the Great Lakes only (not the Atlantic, Cape Cod or Long Island); add
   west-northwest to east-southeast snow bands over the lakes; fix "western and northern" in the doc.
4. **Aurora**: correct the "seen from orbit" claim, or redraw as polar ovals that follow the globe.
5. **Manhattanhenge**: move the sun left (west, out from under the answer panel and phone keyboard); optionally
   add grid-angle rays on open water only.
6. **Park Poster**: remove the saguaro at `[-112.3, 30.7]` (it hints at Arizona and Phoenix).

Should fix:
7. Parol: hanging string, ring, longer tails, so it reads as a parol and not a generic floating star; honest
   Christmas framing in the doc.
8. Alitaptap: soften "blink in unison" in the doc; optionally add *aninipot*.
9. Bay Lights: more anchored ships (Manila Bay's crowded anchorage) to make it Manila-specific.
10. Habagat doc wording ("household word" rather than "every Filipino"; explain why it is calm).

Nice to have:
11. Rename "Hudson Valley Autumn" to "Autumn in New York" (the art is on the Great Lakes and Niagara).
12. Desk Globe: put the pivot pins at the poles, or drop the "23.5° tilt" claim.
13. Park Poster: "late 1930s (1938-41) WPA Federal Art Project" in the doc.
14. Spread the six night themes apart in hue.
