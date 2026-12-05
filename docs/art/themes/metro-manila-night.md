# Metro Manila - Bay Lights

- **Region:** metro-manila   **Palette:** palettes/metro-manila-night.hex (16 colours, from `themes.js` mnl/night)
- **Games:** mnl. Scene `mnlnight` in `art.js`.
- **Motif:** Manila Bay after dark and its crowded anchorage: a dozen or more ships riding at anchor on the open bay,
  each lying flat (a long light hull, a short deckhouse aft, a row of warm deck lights, anchor lights at bow and
  stern, a broken horizontal shimmer below), scattered with a minimum distance, never by one city's shore; warm
  sodium lights along every shore and starlight on the water. Lavender land, navy sea.
- **Why it is special to this place:** Manila Bay is one of Asia's great natural harbours, and on any night dozens of
  cargo ships and tankers wait at anchor off the port with their lights on, seen from the Baywalk as a field of lights
  on the water.

## Sources
- Ortigas Foundation Library, "Manila Bay at sunset" <https://www.ortigasfoundationlibrary.com.ph/collections/image-bank-database/manila-bay-sunset>
  (ships at anchor in the harbour).
- "Manila Bay", Wikipedia <https://en.wikipedia.org/wiki/Manila_Bay> (one of the finest natural harbours in Southeast
  Asia; unverified in this pass: not fetched).
- The anchorage at night: from round 2 of the earlier theme review (`docs/theme_reviews/round2_culture.md`); no
  separate source fetched in this pass (unverified).

## Distinctness vs siblings (check_distinct.py, 2026-12-05)
| Pair | dE00 normal | protan | deutan | tritan | d hue | d L* | Result |
|---|---|---|---|---|---|---|---|
| night / classic | 20.2 | 19.5 | 19.5 | 12.8 | 150 | 10.6 | ok |
| night / dawn | 36.3 | 35.5 | 35.0 | 31.2 | 150 | 40.0 | ok |

No warnings. The darkest theme of the region (dominant L* 40). Under tritanopia it comes closest to the original look
(12.8): both have a navy bay; they differ by the original's sunset gradient and this theme's lavender land.

## Do-not list
- Ships never read as crosses (no vertical reflections); no naval or coast-guard vessels, no territorial-dispute
  imagery; no lights on land places to name.

## Review log
- 2026-12-05 art pass: palette exported; reviewed at native size: no change. The ships at anchor belong to the
  moving-sprites stream this run.
- Recommended before release: a reviewer from Metro Manila reviews this theme.
- art-director / cultural-reviewer: to be run by the lead.
