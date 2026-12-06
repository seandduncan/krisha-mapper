# Philippines - Classic (the original look)

- **Region:** philippines   **Palette:** palettes/philippines-classic.hex (16 colours; exported from `app.js` TH.phi by
  `tools/themes/export_palettes.py`; the provinces map uses TH.php, see below)
- **Games:** phi (33 major islands), php (83 provinces). Scenes: `art.js` sections "PHILIPPINES islands" and
  "PHILIPPINE sunset sea".
- **Motif:** Islands: Coral Triangle shallows graded by distance from the coast (dithered on the map grid), muted coral
  flecks on the reef band, sun glints, a bangka (outrigger boat) sailing a lane of open sea, a pawikan (sea turtle)
  surfacing now and then, a vinta riding in the Sulu Sea, fish schools, a coconut palm leaning in from the left edge
  of the home view, and the flag-style sun (the gold eight-ray sun with its three stars, still) in open sea.
  Provinces: the sea graded from a hazy orange round the sun through gold and red to deep blue, the flag-style sun
  with its three stars blinking one at a time, glitter on the water below it, a few birds.
- **Boats:** the bangka has a white sail with a red foot over a white and green hull (a common bangka paint; the old
  blue band made white, red and blue read as the flag). The vinta has a lug sail in vertical strips, a generic stripe
  repeat of red, yellow, white, green and blue (sail patterns belong to families and clans, so none is copied), the
  forked prow and stern of the boat, and its outrigger float on two crossbeams.
- **Decision (2026-12-05, the owner):** the owner chose the flag-style sun. The eight-ray sun is back on both maps, as
  before fix round 1: with its three stars, still, on the islands; with the stars blinking one at a time on the
  provinces. This replaces fix round 1's natural disc (the cultural-reviewer's option A, "no national emblem as
  scenery"); see `docs/art/decisions-needed.md`, item 16.
- **Why it is special to this place:** the archipelago's 7,641 islands (NAMRIA's low-tide
  count) sit in the Coral Triangle, the centre of marine
  biodiversity; outrigger boats (bangka) are the everyday boat across the islands, and the vinta with its striped sail
  is the emblem of Zamboanga and the Sulu Sea. Five of the world's seven sea-turtle species occur in Philippine waters (DENR-BMB).
  The coconut is the country's most widespread tree crop (the Philippines is among the world's two largest coconut
  producers).

## Sources
- Bangka: "Bangka (boat)", Wikipedia <https://en.wikipedia.org/wiki/Bangka_(boat)> (the general Philippine word for a
  boat, with or without outriggers).
- Vinta: "Vinta", Wikipedia <https://en.wikipedia.org/wiki/Vinta> (built by Sama-Bajau, Tausug and Yakan boatbuilders
  of the Sulu Archipelago, Zamboanga and southern Mindanao; rectangular lug sail in vertical strips of red, blue, green,
  yellow and white); Regatta de Zamboanga, Philstar 2016
  <https://philstar.com/nation/2016/10/09/1631866/colorful-vinta-regatta-draws-thousands-zamboanga-city>.
- Coral Triangle: WWF, "Coral Triangle" <https://www.worldwildlife.org/places/coral-triangle> (unverified: not
  fetched).
- Sea turtles (pawikan): DENR Biodiversity Management Bureau, which runs the Pawikan Conservation Project: five of the
  world's seven marine turtle species (green, hawksbill, olive ridley, loggerhead, leatherback) occur in the
  Philippines, BMB technical bulletin <https://bmb.gov.ph/wp-content/uploads/2024/01/tb2020-05.pdf> (wording seen in
  a web search result; the PDF refused automated fetches); the Pawikan Project in Botolan, Zambales, with DENR-BMB,
  BusinessMirror 2022 <https://businessmirror.com.ph/2022/05/01/saving-marine-turtles-one-nest-at-a-time/> (fetched:
  "all five sea turtle species" of the Philippines nest there).
- 7,641 islands: NAMRIA's count after its 2013 radar (IfSAR) mapping, announced by DENR in 2017; a low-tide count
  (NAMRIA FOI record <https://www.foi.gov.ph/agencies/denrnamria/question-on-the-high-tide-island-count-of-the-philippines/>).
  NAMRIA's own page on it could not be fetched (404), so the doc says "NAMRIA's low-tide count".
- Coconut on Philippine coasts: DOST-PCAARRD, coconut commodity profile <https://ispweb.pcaarrd.dost.gov.ph/isp-commodities/coconut/>
  (fetched: coconut is planted in 69 of the country's 82 provinces, 3.67 million hectares); Cocos nucifera is one of
  the dominant species of the beach forests of Surigao del Sur (Biodiversitas 2024, "Unveiling coastal diversity: An
  inventory and conservation report of beach forest flora of Surigao del Sur, Philippines"
  <https://smujo.id/biodiv/article/view/16382>; abstract seen in a web search result, the page refused automated
  fetches). The palm stays.
- The flag's sun and three stars: Republic Act 8491, Flag and Heraldic Code of the Philippines
  <https://lawphil.net/statutes/repacts/ra1998/ra_8491_1998.html> (verified 2026-12-05: Sec. 4 describes the flag's golden-yellow
  sun with eight rays and its three five-pointed stars; Sec. 34 lists the prohibited uses).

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
- No flag as wallpaper or costume. The flag-style sun (the eight-ray sun and its three stars) is the owner's choice
  for the sun here (decision item 16, 2026-12-05); it stays a sun in open sea, never a flag, a pattern or text.
- No white, red and blue together on a boat, where they would read as the flag.
- The vinta's striped sail is a Sama-Bajau / Tausug / Yakan design: keep it as a boat on the Sulu Sea, never as a
  pattern, border or textile fill.
- No "tropical" shorthand beyond what the islands are known for: no hula, tiki, cocktails, hammocks, beach resorts.
- No people as props, no fishermen caricatures.

## Review log
- 2026-12-05 art pass (Philippines stream): palette exported; no art change (original look). The bangka, pawikan, vinta
  and fish are owned by the moving-sprites stream this run.
- 2026-12-05 fix round 1 (art-director and cultural-reviewer HOLD): natural sun in place of the flag's sun and stars
  (phi, php), the sunset section and its identifiers renamed (`sunsetSea`, `SUNSET_GRAD`), bangka hull band green,
  vinta redrawn (white strips, forked prow and stern, outrigger), turtle and island-count sources replaced, coconut
  sourced. Shots: `docs/art/reviews/2026-12-05/philippines/round2/`.
- 2026-12-05 fix round 2 (art-director HOLD on the low sun): values now fall off outward: an orange disc
  (255,170,84), rings (246,138,58) and (226,104,50), and the field round the sun darkened to (236,120,52) then
  (240,150,56) (the pale-hot disc was the other option; the orange disc keeps the hazy low sun).
  Bangka wake opaque (white, then sea foam); vinta gunwale a lighter step.
- 2026-12-05 owner's decision: the flag-style eight-ray sun restored on phi (three stars, still) and php (stars
  blinking one at a time), with the glitter path offsets that went with it (sr * 2.4). The parol, boats and
  sunset-sea gradient of the later rounds stay. tools/vt `sig.py` follows the sun's gold (252,209,22).
- Recommended before release: a reviewer from the Philippines (ideally one from Mindanao or the Sulu archipelago for
  the vinta) reviews this theme.
- art-director / cultural-reviewer: to be run by the lead.
