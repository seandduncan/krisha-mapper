# Round 2 review: cultural sensitivity and factual accuracy

Scope: the 15 new themes and the new names and notes of the original looks, in `web/js/themes.js`, the theme scenes
in `web/js/art.js` (lines 991-1388), `docs/themes.md`, and how `round1_response.md` answered `round1_culture.md`.
Checked against the screenshots in `km-themes-test/shots_r2/`: every Philippines, Metro Manila, NYC (all three
maps), New York State, US and World theme on desktop, plus phone and landscape shots, with crops enlarged where a
detail mattered. No app code was changed.

## Overall

Round 1 was answered properly. Each must-fix shows up **in the art itself**, not just in the doc: the habagat rain
now drifts east, the lake-effect bands run WNW→ESE and there is no ice on the Atlantic, the aurora is a pair of
ovals that turn with the globe, the Manhattanhenge rays run at the grid angle, the parol is recognisable as a parol,
and the renamed New York themes match what they show. The cultural guardrails (no flags, eagles, religious figures,
festival costumes, jeepneys or indigenous textiles; no 1946 angle) are written down and kept.

One new problem is serious enough to block shipping. The **Bay Lights** anchorage ships read as rows of small pale
crosses on the dark bay (details below). The fix is small. Three more themes have minor accuracy or hint issues
that are worth fixing but don't block: Manhattanhenge sun placement, the Lake-Effect mask catching Lake Huron, and
the Park Poster saguaros.

**Recommendation: don't ship yet. Fix Bay Lights, re-shoot, then ship.** The minor fixes can go in the same pass or
the next one.

| Region | Theme | Verdict |
|---|---|---|
| World | Aurora | approve |
| World | Desk Globe | approve |
| United States | Fourth of July | approve |
| United States | Park Poster | approve with minor fix |
| New York State | Autumn in New York (renamed original) | approve |
| New York State | Lake-Effect Snow | approve with minor fix |
| New York State | Great Lakes Summer | approve |
| New York City | Harbor Day | approve |
| New York City | Manhattanhenge | approve with minor fix |
| New York City | First Snow | approve |
| Philippines | Parol Season | approve (optional polish) |
| Philippines | Habagat | approve |
| Metro Manila | Laguna Dawn | approve |
| Metro Manila | Bay Lights | **must fix** |

---

## Round-1 items: was each one really fixed?

| Round-1 item | Fixed in the art? | Evidence |
|---|---|---|
| Habagat rain blew the amihan way | **Yes** | `art.js:1333`: `x = R + y*.35`, so a drop moves right as it falls, and its trail (`x-.35, y-1`, `x-.7, y-2`) sits up-left of the head. An enlarged crop of `desk_php_habagat_zoom.png` shows heads down-right of their trails. Rain driven from the west, as the doc says. |
| Lake-Effect: ice on the Atlantic, generic snow | **Yes**, with one leak (below) | `desk_ny_snow_home.png`: Long Island, Cape Cod and the Atlantic coast have no ice. Shore ice, bands and heavy snow are on Erie and Ontario. Bands at 22.5° (`BAND_A`), running upper-left to lower-right (WNW→ESE), checked in an enlarged crop of `desk_ny_snow_play.png`. The snow drifts along `w` toward ESE. |
| Aurora "seen from orbit" but drew ground curtains | **Yes** | `OVALS`: points 23° from the geomagnetic poles at 80.7° N 72.7° W and its antipode (the current IGRF pole, so about 67° magnetic latitude). Projected every frame. `desk_world_aurora_home.png` / `phone_world_aurora_home.png`: a green arc over the North Atlantic and Scandinavia at the top limb and a ring at the bottom limb, with the fixed screen bands gone. |
| Manhattanhenge sun hidden under the panel | **Partly** | Desktop: the sun is now at the left, clear of the panel (`desk_nyc_henge_play.png`). The rays go ESE at 29° below horizontal, which is right for light coming down WNW-ESE cross streets (verified in an enlarged crop; open water only). But on **phone portrait** it is still almost entirely under the answer panel (`phone_nyc_henge_play.png`: an orange sliver at the bottom-left edge). It also sits SW, not WNW (see the theme notes). |
| Saguaro next to Phoenix | **Partly** | `SAGUAROS` now at 29.1° / 28.4° N, in Sonora (correct: saguaros do grow around Hermosillo). At US zoom, though, 2-3° is only about 40 px. In `desk_usc_park_play.png` the cactus cluster is still right under the **Phoenix** marker, and in `desk_usa_park_play.png` right under Arizona. |
| Parol not recognisable; doc over-secularised | **Yes** | `desk_phi_parol_*`, `desk_php_parol_play.png`: each parol hangs from a string, with a dark ring (the *bilog* frame), a five-pointed star with a pale centre, and two tasselled tails with fringe. It reads as a parol, not a UFO. The doc now names it a Christian Christmas symbol that Filipinos of many backgrounds also enjoy, and keeps the other-faiths note. |
| Bay Lights generic | **Fixed in intent, but new problem** | Up to 16 ships at anchor, warm sodium shore lights. See the Bay Lights notes: the ships read as crosses. |
| Finger Lakes / Hudson Valley names | **Yes** | "Great Lakes Summer": six boats, all on Ontario/Erie (`SAILS`), and none on the Sound or the Atlantic (`desk_ny_summer_home.png`). "Autumn in New York" matches `desk_ny_classic_home.png` (leaves on the lakes, geese, Niagara Falls). |
| Habagat / Alitaptap wording | **Yes** | "a household word in the Philippines"; the doc explains why the theme is kept calm. Alitaptap is cut, so the *aninipot* note is moot. |
| Desk Globe 23.5° tilt claim; WPA dates | **Yes** | Pivots at the top and bottom of the ring (`art.js:1049`); the tilt claim is gone. The doc says "late-1930s (1938-41, WPA Federal Art Project)", which is correct. |

---

## Per theme

### The World

**Aurora: approve.**
* Accurate: the ovals are centred on the geomagnetic (not geographic) poles at the right radius. The claim "as seen
  from orbit" is now true of the art. The land is never touched (`px` and `pxS` only draw on water and space).
* No national content, and the ring covers every longitude, so it hints at no country.
* Optional nit: in ISS photographs the upper fringe usually looks red to magenta (oxygen at 630 nm) more than
  violet. "Violet at the top" in `docs/themes.md:122` is acceptable; "red-violet" would be more exact. No art
  change needed.
* Note: in play, away from the poles (`desk_world_aurora_play.png`, South America), the theme is just a night
  globe. That is honest; the aurora appears when a pole is in view.

**Desk Globe: approve.** The pivots are at the poles of the ring. Purely stylistic nit: when the globe is tilted
(`desk_world_desk_home.png`, north pole tipped toward the viewer), the fixed top and bottom pivots no longer sit
exactly on the map's poles. That's acceptable for a decorative frame. Neutral, with no national content.

### United States

**Fourth of July: approve.** Fireworks only over open water and sky, with no flags, eagles or political symbols
(`desk_usa_july_home.png`). The rule against the 1946 / Philippine-American angle is written down. One sweeping
phrase is in the doc only ("the country's most widely shared public celebration", `themes.md:137`). It is
defensible for public fireworks. Not user-facing.

**Park Poster: approve with minor fix.**
* The style claim and dates are correct. There is no Native American imagery, and the guardrail is written down.
* **Fix:** the saguaros still sit about 40 px below the Phoenix marker and Arizona's southern border at the
  default zoom (`desk_usc_park_play.png`, `desk_usa_park_play.png`). The saguaro is the best-known Arizona icon, so
  any saguaro next to the border nudges toward Arizona and Phoenix while they are still unanswered. Remove
  `SAGUAROS` (the boreal pines carry the poster idea on their own), or move the plants so far south that they
  never land near the border at play zoom (for example, south of 26° N, at the southern end of the Sonoran Desert
  range). Removing them is simpler.

### New York State

**Autumn in New York (original look, renamed): approve.** The name now fits the art. FYI only (original look, out
of scope): its Niagara Falls sprite sits beside Niagara County, a mild hint the original art has always had.

**Lake-Effect Snow: approve with minor fix.**
* Round-1 fixes verified (see the table). The doc's snowbelt wording (Buffalo Southtowns, Tug Hill, Oswego,
  Syracuse) is correct.
* **Leak:** `greatLakes()` takes all large water north of 43.15° N and west of 75.9° W. That also catches **Lake
  Huron / Georgian Bay**: `desk_ny_snow_home.png`, top-left, has shore ice and snow bands. Depending on zoom it can
  catch Lake Simcoe (44.2-44.75° N, 79.2-79.7° W) and the western half of Oneida Lake too (both are in
  `maps/ny.js` `water`). Huron does produce lake-effect snow, so this is not wrong about nature. But it contradicts
  the Settings note and the doc ("Lakes Erie and Ontario only"). On Oneida Lake, which lies between four counties,
  ice and heavy snow would also be a decoration inside the playing area.
* **Fix (pick one):** build the mask from the two named polygons in `maps/ny.js` (`water[].name === 'Lake Erie' /
  'Lake Ontario'`) instead of a lon/lat gate, which is the cleanest option. Or tighten the northern branch to
  Lake Ontario's real extent (lon > −79.8 and lat < 44.55, and exclude 79.1-79.7° W north of 44.2° N). Or keep the
  art and change the note to "the lower Great Lakes".

**Great Lakes Summer: approve.** The name matches the art (`desk_ny_summer_home.png`, `_play.png`: boats on
Ontario and Erie only). The boats sit off six different shoreline counties, so none is singled out. A boat close to
the selected Chautauqua in `_play.png` is a coincidence of that screenshot, not a pointer. It is still generic
(sailboats could be anywhere). The optional lake freighter from round 1 would add New York character.

### New York City

**Harbor Day: approve.** The orange Staten Island Ferry is on its real Whitehall–St. George route, the copper-green
Statue of Liberty and the daylight skyline are right, and the steamer stays on open water.

**Manhattanhenge: approve with minor fix.**
* Correct: the 29° grid angle, the dates (late May and mid-July), and the ray direction (light travelling ESE down
  the cross streets). The rays are on open water only and never touch a neighbourhood.
* **Sun direction:** the Manhattanhenge sun sets at about 299° azimuth (west-northwest), which is up-left of
  Manhattan on a north-up map. The spot finder (`hengeSun`, `art.js:1223`) adds `+(y-top)/(H-top-bot)*4`, which
  favours the *lowest* spot, so on the home screens the sun lands bottom-left, beside Middlesex/Monmouth
  (`desk_nyc_henge_home.png`, `phone_nyc_henge_home.png`). That is south-west of Manhattan, where the sun sets in
  winter, not on a Manhattanhenge evening. **Fix:** flip the sign of that term, or seed the search from the
  upper-left, so the sun goes to the WNW where there is room (NJ is drawable surrounding land).
* **Phones:** in portrait play the sun is still almost entirely under the answer panel (`phone_nyc_henge_play.png`).
  This is the round-1 complaint again, on the device the app is built for. It is probably because the spot is kept
  while `y < H - bot - r*.5`. Requiring most of the disc to be visible (`y < H - bot - r`) and preferring the
  upper-left (above) would solve both.
* **Historic districts:** in `desk_nyhd_henge_play.png` the sun sits on surrounding land in the middle of Brooklyn
  (near Prospect Park South). On that map the surrounding land is the city itself, not New Jersey, so the doc's
  "over New Jersey" isn't true there. A sun drawn on city blocks also looks like a map feature. Fix: on `nyhd`, draw
  it on water and sky only (`ok()` rather than `drawable`), or reword the doc ("at the west edge of the view").

**First Snow: approve.** A brownstone-and-lamp winter night with no claims to check. The skyline snow glitch from
round 1 is gone.

### Philippines

**Parol Season: approve.**
* Recognisable now (ring, star, tails, string), and the framing is honest and respectful. The colour cycling
  evokes San Fernando without copying any specific lantern. There is no flag and no religious figure.
* Optional polish (visual, not cultural): on phone the lanterns can bunch into one narrow channel. In
  `phone_phi_parol_play.png`, three strings stack in the Tablas Strait column right beside the selected island, and
  two of them nearly overlap, so it reads as a tangle. A minimum horizontal gap between strings (for example
  ≥ 24 px in x, not just 34 px in 2-D) would keep them looking like separate hung lanterns.

**Habagat: approve.**
* Direction fixed (see the table). The season (about June to October) and the "calm, not a disaster" framing are
  right.
* Note for the visual reviewer: in still frames the rain is nearly invisible (alpha .28 and below, after the round-1
  density cut), so the theme reads as "grey-green sea" until it moves. The eastward drift is gentle (1 px across
  per 3 px down). That's fine in motion.
* Convention: screen-down is used as "falling" and screen-right as "east". That is the usual reading for pixel
  rain on a map, and it is consistent with the doc.

### Metro Manila

**Laguna Dawn: approve.** The sunrise streaks land on Laguna de Bay, east of the city (`desk_mnl_dawn_home.png`,
`_play.png`), which is directionally right. The fish pens are in the West Bay, where they really are. Mist and
egrets are plausible. It is distinct from the other two Manila themes.

**Bay Lights: must fix.**
* **What the art shows:** in `desk_mnl_night_home.png`, `desk_mnl_night_play.png`, `desk_mnl_night_zoom.png` and
  `phone_mnl_night_play.png`, the "ships" read as **rows of small pale crosses (†)**. The cause is the `ANCHOR`
  sprite. Its hull `[36,38,52]` almost disappears on the `[11,17,40]` sea. What shows is the pale superstructure
  (a short crossbar), the anchor light on top, and the 3-px **vertical** reflection stem below (`art.js:1386`).
  Together they make a cross. The ships are also placed on a near-regular lattice (`a*.011`, `b*.018` with small
  jitter) thinned by the 12-px rule, so on desktop they stand in **two straight columns** (`desk_mnl_night_play.png`,
  x ≈ 345-410). Columns of pale crosses on dark water look like a cemetery or memorial field, not a busy anchorage.
* **Why it matters:** the Philippines is overwhelmingly Catholic, and the doc's own rule is "no religious figures
  or symbols". An unintended field of crosses over Manila Bay is exactly the careless symbolism to avoid. It would
  likely be the first thing a Filipino viewer notices on this map, and it undercuts what round 1 wanted, which was
  for the theme to read as Manila's crowded anchorage.
* **Fix (small):**
  1. Make the **hull the widest visible element**: a lighter hull (about `[80,86,112]`, or a dark hull with a row
     of 2-3 warm deck lights along it). Keep the superstructure short and to one side (aft), so the silhouette is
     clearly a ship lying flat, wider than it is tall.
  2. Replace the vertical 3-px reflection with a **horizontal or broken shimmer** (1-2 px below the hull,
     offset or flickering), or a single reflected pixel. No vertical stem.
  3. **Scatter** the ships: random lon/lat samples inside the open-bay area with a minimum distance (rejection or
     Poisson-disc sampling) instead of the lattice. Vary length a little (a few longer tankers) and the facing.
  4. Re-shoot desktop and phone, and look at the result at 1:1, not enlarged. The test is that nobody sees crosses
     or a grid.

---

## Cross-cutting

1. **No stereotypes found.** Nothing reductive about Filipinos, New Yorkers, Americans or any country. The Tagalog
   words (*parol*, *habagat*, *bangka*, *vinta*, *pawikan*, *banderitas*) are spelled and used as in Filipino
   English.
2. **Religious and political symbolism:** handled carefully everywhere except the accidental crosses in Bay Lights.
   The parol is framed honestly as a Christmas symbol, and no theme adds flag elements.
3. **Answer give-aways:** none, except the mild saguaro hint (Arizona/Phoenix), and the Oneida Lake edge case in
   Lake-Effect if the mask is kept as is.
4. **Names match the art:** yes for every theme now, with three exceptions where the doc claims more than the art
   does: "Erie and Ontario only" (Huron is also iced), "over New Jersey" (Brooklyn on the historic map), and "in
   the west" (it is south-west on the home screens).
5. **Distinct and place-specific:** every theme is now tied to something real about its place. The weakest is
   Great Lakes Summer (generic sailboats), which is acceptable. Habagat depends on motion to be recognised.

## Fix list

Must fix before ship:
1. **Bay Lights ships read as crosses in columns**: visible hull, no vertical reflection stem, scattered placement
   (`art.js:1365-1387`).

Should fix (not blocking):
2. **Manhattanhenge**: put the sun at the WNW (upper-left), keep most of it above the panel on phone portrait,
   and on `nyhd` keep it off city land or reword the doc (`art.js:1218-1236`).
3. **Lake-Effect Snow**: build the mask from the named Erie and Ontario polygons (Huron, Simcoe and Oneida are
   caught now), or reword the note (`art.js:1124-1138`).
4. **Park Poster**: remove the saguaros, which are still under Phoenix and Arizona at play zoom
   (`art.js:1102, 1113`).

Optional:
5. Parol: a minimum horizontal gap between strings on narrow screens.
6. Aurora doc: "red-violet" for the upper fringe.
