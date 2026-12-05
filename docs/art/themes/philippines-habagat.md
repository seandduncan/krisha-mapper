# Philippines - Habagat

- **Region:** philippines   **Palette:** palettes/philippines-habagat.hex (16 colours, from `themes.js` phi/habagat)
- **Games:** phi, php. Scene `habagat` in `art.js` ("Philippines: Habagat").
- **Motif:** the southwest monsoon over a dark grey-green sea. Thin rain streaks drift east as they fall (the wind
  blows from the west and southwest); rain squalls, the darker grey patches of heavier rain seen on the sea from above,
  lie stretched southwest to northeast and drift slowly northeast with the wind; raindrop rings open on the water.
  Pale sage land. Calm on purpose: everyday rainy season, no storm.
- **Why it is special to this place:** "habagat" is a household word in the Philippines: PAGASA, the national weather
  service, announces the start of the southwest monsoon every year, and with it the onset of the rainy season over
  the western parts of Luzon and the Visayas (2026: 30 May; it usually runs from about late May or June to September
  or early October). Its opposite, the amihan, is the cool northeast monsoon.

## Sources
- PAGASA, "Start of the Southwest Monsoon" (press release, 2026) <https://pagasa.dost.gov.ph/press-release/179> and
  "Onset of the rainy season" <https://pagasa.dost.gov.ph/press-release/214> (southwesterly winds over the western
  section of the country; monsoon breaks).
- GMA News, "Explainer: what you need to know about habagat season"
  <https://www.gmanetwork.com/news/weather/content/989593/explainer-what-you-need-to-know-about-habagat-season/story/>
  (usually May to September; 2025: 2 June to 6 October).

## Distinctness vs siblings (check_distinct.py, 2026-12-05)
| Pair | dE00 normal | protan | deutan | tritan | d hue | d L* | Result |
|---|---|---|---|---|---|---|---|
| habagat / classic | 15.4 | 14.5 | 14.2 | 17.5 | 28 | 15.0 | ok (was 14.0, "too similar", before this pass) |
| habagat / parol | 19.6 | 16.0 | 15.5 | 17.1 | 84 | 12.2 | ok |

No warnings. `tools/check_themes.py`: pass on phi and php. tools/vt `map.colours.phi.habagat.*`: pass (land vs water
was 18.2 < 20 before this pass, the reason for the known issue `map.colours.phi.*`, now removed).

## Do-not list
- No typhoon, flood, landslide or storm-signal imagery; no lightning; no people in the rain. Real monsoon floods kill
  people every year: the theme is the ordinary rainy season only.
- Rain drifts east (habagat), never west (that would be the amihan).
- No umbrellas, jeepneys or other tourist shorthand.

## Review log
- 2026-12-05 art pass: the sea darkened (oc [[58,96,104],[50,86,94],[42,76,86]], was [[74,114,118],[64,102,108],
  [54,90,98]]) so the land stands off it; rain brightened (196,224,224) and a little denser (1/110), it was almost
  invisible; rain squalls added (one flat darker tone, `SQUALL` (30,46,54) at 0.42, in two ordered-dither steps on the
  map's own grid, so only the edge moves, 15 map px a minute to the NE). Named purple and selection colours retuned
  with `tools/tune_palette.py` (sel2 (3,0,18), selb (86,74,73), named4 (111,24,120)) after the darker sea.
- 2026-12-05 fix round 1: the squall dither is a written exception to "no dithering on moving art": allowed on
  large, slow, grid-locked fields (pattern fixed to map coordinates, only the boundary moves, frozen under reduced
  motion). The squalls meet all three (`still()` freezes the drift). The rule text for `fundamentals.md` and the style
  guide (both uncommitted in the main checkout, so not in this branch) is in
  `docs/art/reviews/2026-12-05/philippines/round2/dither-exception.patch`.
- Recommended before release: a reviewer from the Philippines reviews this theme.
- art-director / cultural-reviewer: to be run by the lead.
