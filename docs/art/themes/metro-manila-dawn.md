# Metro Manila - Laguna Dawn

- **Region:** metro-manila   **Palette:** palettes/metro-manila-dawn.hex (16 colours, from `themes.js` mnl/dawn)
- **Games:** mnl. Scene `mnldawn` in `art.js`.
- **Motif:** morning on Laguna de Bay, southeast of the city: pale mist drifting in bands over the water (fixed to the
  map's rows, so it moves with the lake), the low sunrise as a few short bright orange streaks of reflection on open
  water (no sun disc), egrets crossing, and the same bamboo fish pens as the original look. Pale land; the selected
  city blinks dark with a pink outline.
- **Why it is special to this place:** Laguna de Bay is the largest lake in the Philippines and lies east of Manila's
  bay, so the sun rises over it; its fish pens of bamboo or anahaw poles are part of the lake's everyday life, and
  egrets feed among them. Morning mist on the lake is the quiet counterpart to the bay's famous sunset.

## Sources
- FAO, Laguna de Bay fish pens <https://www.fao.org/4/ab755e/AB755E03.htm> and LLDA Board Resolution 561 (2019)
  <https://law.upd.edu.ph/wp-content/uploads/2020/08/LLDA-BR-No-561-Series-of-2019.pdf> (bamboo or anahaw pens).
- Manila Bulletin, "Laguna fishers look forward to resolution of impasse" (2018)
  <https://mb.com.ph/2018/10/20/laguna-fishers-look-forward-to-resolution-of-impasse> (10 % of the lake zoned for pens
  and cages, the rest kept open for fishers).
- "Laguna de Bay", Wikipedia <https://en.wikipedia.org/wiki/Laguna_de_Bay> (largest lake in the country; unverified in
  this pass: not fetched).
- Egrets at Laguna de Bay: unverified (the lake is a known waterbird site; no source fetched in this pass).

## Distinctness vs siblings (check_distinct.py, 2026-12-05)
| Pair | dE00 normal | protan | deutan | tritan | d hue | d L* | Result |
|---|---|---|---|---|---|---|---|
| dawn / classic | 22.3 | 22.4 | 21.7 | 21.6 | 50 | 29.5 | ok |
| dawn / night | 36.3 | 35.5 | 35.0 | 31.2 | 150 | 40.0 | ok |

Warning: context land vs water dL* 3.9 (mist-grey towns and mist-blue water are close in value; they differ in hue and
the coastline is drawn darker; `tools/check_themes.py` surrounding~sea passes). The lightest theme of the region.

## Do-not list
- No sun disc (it read as an island); no religious processions on the water (the lake's fluvial parades are
  devotional); no pollution or water-hyacinth imagery.

## Review log
- 2026-12-05 art pass: palette exported; reviewed at native size (home view and 2x play): no change. Egrets belong to
  the moving-sprites stream this run.
- Recommended before release: a reviewer from Metro Manila or Laguna reviews this theme.
- art-director / cultural-reviewer: to be run by the lead.
