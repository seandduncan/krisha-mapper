# Philippines - Classic (the original look)

- **Region:** philippines   **Palette:** palettes/philippines-classic.hex (16 colours; exported from `app.js` TH.phi by
  `tools/themes/export_palettes.py`; the provinces map uses TH.php, see below)
- **Games:** phi (33 major islands), php (83 provinces). Scenes: `art.js` sections "PHILIPPINES islands" and
  "PHILIPPINE flag-colour sky".
- **Motif:** Islands: turquoise shallows graded by distance from the coast (dithered on the map grid), muted coral
  flecks on the reef band, sun glints, a bangka (outrigger boat) sailing a lane of open sea, a pawikan (sea turtle)
  surfacing now and then, a vinta riding in the Sulu Sea, fish schools, a coconut palm leaning in from the left edge
  of the home view, and the sun of the flag with its three stars in open sea. Provinces: the sea graded from the sun's
  cream and gold through the flag's red to its blue, the sun with its three stars blinking one at a time, glitter on
  the water below it, a few birds.
- **Why it is special to this place:** the archipelago's 7,641 islands sit in the Coral Triangle, the centre of marine
  biodiversity; outrigger boats (bangka) are the everyday boat across the islands, and the vinta with its striped sail
  is the emblem of Zamboanga and the Sulu Sea. Five of the world's seven sea-turtle species nest in Philippine waters.
  The coconut is the country's most widespread tree crop (the Philippines is among the world's two largest coconut
  producers).

## Sources
- Bangka: "Bangka (boat)", Wikipedia <https://en.wikipedia.org/wiki/Bangka_(boat)> (the general Philippine word for a
  boat, with or without outriggers).
- Vinta: "Vinta", Wikipedia <https://en.wikipedia.org/wiki/Vinta> (built by Sama-Bajau, Tausug and Yakan boatbuilders
  of the Sulu Archipelago, Zamboanga and southern Mindanao; rectangular lug sail in vertical strips of red, blue, green,
  yellow and white); Regatta de Zamboanga, Philstar 2016
  <https://philstar.com/nation/2016/10/09/1631866/colorful-vinta-regatta-draws-thousands-zamboanga-city>.
- Coral Triangle and sea turtles: WWF, "Coral Triangle" <https://www.worldwildlife.org/places/coral-triangle>
  (unverified in this pass: not fetched).
- Coconut: Philippine Coconut Authority <https://pca.gov.ph> (unverified in this pass: not fetched).
- The sun and three stars: Republic Act 8491, Flag and Heraldic Code of the Philippines
  <https://www.officialgazette.gov.ph/1998/02/12/republic-act-no-8491/> (unverified in this pass: not fetched).

## Distinctness vs siblings (check_distinct.py, 2026-12-05)
| Pair | dE00 normal | protan | deutan | tritan | d hue | d L* | Result |
|---|---|---|---|---|---|---|---|
| classic / habagat | 15.4 | 14.5 | 14.2 | 17.5 | 28 | 15.0 | ok |
| classic / parol | 23.0 | 20.9 | 19.7 | 18.0 | 70 | 27.2 | ok |

Warnings (original look, not changed): border vs ocean dL* 9.8 and context land vs ocean dL* 2.7 (the turquoise sea
and the sand-grey neighbours, Borneo and Taiwan, are close in value; they differ in hue by about 140 degrees and the
coast is ringed by the pale shallows, so they read apart).

Colour-blind (tools/vt `map.colours`): islands pass. Provinces (TH.php) fixed 2026-12-05:
the flag-yellow named colour 252,209,22 -> 237,192,0 (a deeper sun gold, about 6 L* darker, so it no longer melts into the
sand land under colour blindness: 5.5 -> over 10), named colour 5 (lime) 170,220,60 -> 171,222,53 (invisible; keeps it 6
from the gold under CVD) and the selection outline 24,18,36 -> 23,3,25 (a near-black plum, now 25 from the deep sea, 20
under CVD). `map.colours.php.*` is no longer a known issue. Sean's decision for the 2026-12-05 run: player-facing colour-blind readability fixes to the original looks are allowed, keeping each region's hues and look.

## Do-not list
- No flag as wallpaper or costume; the flag's sun and stars appear once, as the sun over open sea, never on land or a
  place to name, never with text, never torn or altered (RA 8491). See the decision item: whether to keep them at all.
- The vinta's striped sail is a Sama-Bajau / Tausug / Yakan design: keep it as a boat on the Sulu Sea, never as a
  pattern, border or textile fill.
- No "tropical" shorthand beyond what the islands are known for: no hula, tiki, cocktails, hammocks, beach resorts.
- No people as props, no fishermen caricatures.

## Review log
- 2026-12-05 art pass (Philippines stream): palette exported; no art change (original look). The bangka, pawikan, vinta
  and fish are owned by the moving-sprites stream this run.
- Recommended before release: a reviewer from the Philippines (ideally one from Mindanao or the Sulu archipelago for
  the vinta) reviews this theme.
- art-director / cultural-reviewer: to be run by the lead.
