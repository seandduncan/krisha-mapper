# Baguio: design, sources and checks

Added 2026-12-03 on branch `baguio`. Game key `bag`.

## What it is

**Baguio: all 129 barangays.** It sits in the Philippines branch after Metro Manila
(World → Philippines islands → provinces → Metro Manila, Baguio). From the provinces map the camera
zooms into Benguet at Baguio's position and wipes to the city map, the same transition every other
game uses. It is reached like every other game: the arrows, the games list (Philippines → Baguio,
search "baguio", "benguet", "pines", "summer capital"), and the "Next" button after Metro Manila.

Everything uses the standard mechanics: tap a barangay, type its name, spelling help, tap squares for
tiny places, Learn mode with cards, Find a place, progress by group. No engine special case was
added for this game (see "Engine changes" for two general fixes it needed).

### Why all 129 barangays, and not something smaller

Options considered:

| Option | Verdict |
|---|---|
| All 129 barangays | **Chosen.** It is the only division of Baguio with official names, codes and boundaries, so it is the only one that can be 100% correct. It is the same size of task as NYC Neighborhoods (197) and Historic Districts (131), which the app already has. |
| "Districts" of Baguio | Rejected. Baguio has no official level between city and barangay (one congressional district). Any district map would be invented. |
| The merged barangays under discussion (34, later about 75) | Rejected. It is a proposal, not law (see "Things that can change"). |
| Landmarks game (Burnham Park, Mines View, Session Road …) | Not done. It needs a point-game data set with a defensible list; the landmarks are folded in instead as accepted answers and card links (below). Could be a later game. |
| Baguio theme only, no game | Rejected: the request was for a game if possible, and the data exists. |

Is 129 fun for a non-gamer? It is long, so the design leans on what the app already has to make it
gentle: Learn mode first (whole map named, tap for a card), "Find one I missed", progress saved at
any point, "Stuck? Show me", and generous answers (next section). 78 barangays can be tapped at the
whole-city view; the 51 smallest, mostly around the market and Session Road, get the usual tap
squares and are easy once zoomed in.

## Names and accepted answers

The name shown is the PSA's name, with one change: the PSGC's index form "Dagsian, Lower" is shown
in everyday word order, "Lower Dagsian" (25 barangays). Both orders are accepted.

Accepted alternates are data (`alts` in `web/maps/bag.js`, from `BAGUIO` in `pipeline/canonical.py`),
not engine code:

- the PSA's own other names (the "Old names" column of the PSGC): AZKCO, ABCR, Lower Bokawkan,
  La Salle, Marcoville, Malvar-Sgt. Floresca, Upper QM, Quirino-Magsaysay Lower, Happy Homes-Campo
  Sioco, Happy Homes-Lucban, Honeymoon-Holy Ghost, Jose Abad Santos, Quezon Hill Middle,
  Cariño-Palma, Santo Niño Slaughter. Two are left out on purpose: "Bayan Park" (two other
  barangays start that way) and "Market Area" (a description, for Bagong Lipunan);
- parts of hyphenated names where the part belongs to no other barangay: Burnham, Legarda, Kisad,
  Mirador, Dominican Hill, Teacher's Camp, Cabinet Hill, Malcolm Square, Harrison, Hilltop …;
- everyday short forms: Session Road, Mines View, Rizal Monument, BGH, DPS, Sto./Sta., Camp Seven.

The engine already accepts the first word(s) of a long name when no other place starts that way
("Country Club", "Greenwater", "San Luis"), forgives typos by length, and refuses a guess that is
as close to a sibling ("Lower Rock Quarry" is never taken for "Upper Rock Quarry"; bare "Rock
Quarry" answers "can you be more specific?"). The build fails if two barangays would accept the
same answer.

Other games: Baguio's answers were compared with every other game's names. No answer of another
game is within one letter of a Baguio answer. One side effect of the cross-game rule: the world map
no longer labels the territory of Gibraltar, because Gibraltar is a barangay here.

## Groups

Baguio has no official grouping, so the progress panel uses a reading aid computed from the map and
labelled as such ("By side of town"): **Centre** (label point within 1 km of Session Road Area's),
then compass quarters **North, East, South, West**. Counts: Centre 20, North 38, East 14, South 23,
West 34. It is never presented as an administrative fact (cards show "North · barangay").

## Learn-mode facts

- **Population: PSA 2024 Census of Population**, by barangay, from the PSA's PSGC 3Q 2026
  publication. The 129 counts add up to the city total, 368,426, which is also the figure the
  provinces game already used for Baguio from an independent route.
- No area row: the PSA publishes no land area for barangays, and a figure measured off the map
  would look more official than it is.
- Wikipedia: almost no barangay has an article. Five cards link to an article about the landmark
  inside the barangay, and the card says which article it quotes: Legarda-Burnham-Kisad →
  Burnham Park (Baguio); Session Road Area → Session Road; Mines View Park → Mines View Park;
  Fort del Pilar → Philippine Military Academy; Country Club Village → Camp John Hay. The other 124
  cards show the name, side of town and population. (Brookspoint's "article" is only a redirect to
  Baguio, so it has none.) `pipeline/wiki_bundle.py` bundles the five when run online.

## Map data

| | |
|---|---|
| Boundaries | NAMRIA and PSA barangay boundaries (OCHA COD-AB release of 2023-11-06, CC BY-IGO), matched to the PSGC 3Q 2026 by `faeldon/philippines-psgc-shapefiles` v1.0.1 (MIT). Unsimplified. |
| Names, codes, 2024 counts | PSA, Philippine Standard Geographic Code, 3Q 2026 publication (as of 2026-09-30) |
| Vendored in | `data/raw/faeldon/psgc2026q3_full/` (two GeoJSON files cut by `pipeline/import_baguio.py`), `data/raw/psa/psgc_2026q3_baguio.csv`; hashes in `data/raw/SOURCES.json` |
| Built by | `python3 pipeline/build.py bag` → `web/maps/bag.js` (214 KB); `python3 pipeline/facts/build_facts.py` → `web/maps/facts_bag.js` |

Why not the files the provinces and Metro Manila use: those ("hires") keep 10% of the vertices. That
is fine for a province, but it leaves a small barangay with five to ten corners, and the barangay
file then disagrees with the city outline by about 70 ha. The unsimplified shapes have 8,262
vertices for the 129 barangays, and the union of the barangays equals the city outline exactly
(0 m² difference on a 4.4 m raster), so they are used as vectors with no conflation step, kept to 0.1 m.

Around the city the map shows the neighbouring towns from the same national file (La Trinidad,
Tuba, Itogon, Sablan, Tublay and others), labelled; beyond that window, Natural Earth provinces as
far background, as in Metro Manila.

### Checks (`python3 pipeline/verify.py`, section "Baguio barangays": PASS)

- all 129 PSGC barangays on the map, code for code and name for name;
- the 2024 counts add up to the city total;
- the interior point of every source shape lands in the same barangay; every drawn area is within
  1% of its source shape (largest difference 0.06%);
- independent points: the coordinates Wikipedia gives for Burnham Park, Mines View Park, the
  Philippine Military Academy and Camp John Hay land in Legarda-Burnham-Kisad, Mines View Park,
  Fort del Pilar and Country Club Village; Natural Earth's point for Baguio falls inside the city;
- no overlaps, no slivers or gaps (8,285 edges), no internal seams, every label point inside its
  barangay, small places flagged for tap squares.

There is no second, independent set of barangay boundaries to compare with offline (OpenStreetMap
would be one). The four landmark points are the independent check.

### Things that can change

- **Bagong Lipunan** is still a barangay in the PSGC but has had no voters since about 2007 and 0
  residents in the 2024 census; the city council asked for a legal study of its future in August
  2025. Local news often says "128 barangays" for that reason. The game follows the PSA: 129.
- **Merging barangays** (129 → 34 in the original plan, about 74-75 in a newer one) has been
  discussed since 2025. As of April 2026 it was still a proposal that needs a plebiscite, with a
  target of "before 2030". If it happens, rebuild from the PSGC of that quarter.

## Art

Theme: pine-green hills around a pale, misty city; barangays bloom in flower colours as they are
named (strawberry red, sunflower yellow, teal, sky blue, pink, orange). Selection is white with a
violet outline that no named barangay uses.

The city fills the view and every pixel of it is playable, so all decoration is on the towns around
it (context land), anchored to the map:

- **Benguet pines**, two sizes, scattered on the hills (the "City of Pines").
- **Morning mist**: soft puffs that thicken, thin and sway a pixel or two in place.
- **Blossoms** among the pines, for Panagbenga, the February flower festival (the word is
  Kankanaey for a season of blooming).
- **Strawberry rows with one strawberry**, at the coordinates of the La Trinidad Strawberry Farm
  (Barangay Betag, La Trinidad). Strawberries are La Trinidad's, not Baguio's, so they are drawn
  in La Trinidad and only when that spot is in view.

Rules kept: nothing is drawn on a barangay or across a border line (each sprite must fit whole on
one context region, checked with `fitsCtx`, or it is not drawn). Nothing travels, so nothing can
cross the city or be cut off at its edge. Reduced-motion setting freezes the mist.

Left out on purpose:

- **Ibaloi and wider Cordillera (Igorot) heritage.** The Ibaloi are the original people of the
  place (the settlement was Kafagway). No clothing, weaving patterns, dances or figures are drawn:
  none could be verified as appropriate at this size, and a tiny sprite invites caricature.
- **Burnham Lake and its boats**: the lake is inside a barangay to be named, where art may not go.
- A festival float or parade along Session Road: same reason.

Cost: 0.2-0.3 ms per frame while panning and zooming (Metro Manila's art: 0.7-0.8 ms); 60 fps in
the test browser at 1280×800 and 390×844.

## Engine changes (general, not Baguio-only)

1. **Seam healing continues while it finds pixels (up to 6 passes, was 2).** Where several places
   smaller than a pixel meet, the blended patch was wider than two passes could close and showed as
   blue "water" in the middle of the city. Only pixels that are mostly land are ever filled, so
   coasts do not grow. All regression tests pass.
2. **Learn card previous/next buttons wrap long names** onto a second or third line instead of
   cutting them off ("‹ A. Bonifacio-Caguioa-Rimando").
3. `pipeline/answers.py` skipped nothing but `answers.js`/`wiki.js` and crashed on the `facts_*.js`
   files; it now skips them.

## Verification in a browser

`/home/claude/km-baguio-test/bagtest.py` (Playwright, Chromium, offline), at 1280×800 and 390×844
with touch: 60/60 checks. It zooms in from the provinces card, opens Learn and walks all 129 cards
(no clipped title or button), plays with typed names, alternates, typos and wrong siblings, names
all 129 to the win screen, and expects zero page errors. Screenshots: `/home/claude/km-baguio-test/shots/`.

## Sources

- PSA, PSGC 3Q 2026 publication: https://psa.gov.ph/classification/psgc (data file
  `PSGC-3Q-2026-Publication-Datafile.xlsx`), read through
  https://github.com/faeldon/philippines-psgc-shapefiles (`data/psgc/2026-3q/psgc.csv`)
- Boundaries: https://github.com/faeldon/philippines-psgc-shapefiles release v1.0.1; origin OCHA
  COD-AB Philippines, https://data.humdata.org/dataset/cod-ab-phl
- 2024 counts cross-read: https://www.citypopulation.de/en/philippines/baguio (same figures)
- Bagong Lipunan: https://goodmorningbaguio.com/?p=10707
- Merger proposal: https://tribune.net.ph/2026/04/11/baguio-considers-barangay-merger-plan
- Baguio (elevation, nicknames, Kafagway, 129 barangays): https://wikiwand.com/en/Baguio
- Burnham Park: https://en.wikipedia.org/wiki/Burnham_Park_(Baguio)
- Session Road: https://en.wikipedia.org/wiki/Session_Road
- Panagbenga: https://en.wikipedia.org/wiki/Panagbenga_Festival
- La Trinidad and its strawberry farm: https://en.wikipedia.org/wiki/La_Trinidad,_Benguet,
  https://en.wikipedia.org/wiki/La_Trinidad_Strawberry_Farm
- Mines View Park, Philippine Military Academy, Camp John Hay (coordinates): their English
  Wikipedia articles
- UNESCO Creative City of Crafts and Folk Art: https://en.unesco.org/creative-cities/baguio-city

Not reachable from the build machine: `https://en.wikipedia.org/wiki/Baguio` (read through a mirror
instead).
