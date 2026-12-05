# Metro Manila - Bay Lights

- **Region:** metro-manila   **Palette:** palettes/metro-manila-night.hex (16 colours, from `themes.js` mnl/night)
- **Games:** mnl. Scene `mnlnight` in `art.js`.
- **Motif:** Manila Bay after dark and its anchorage: a dozen or more ships riding at anchor on the open bay,
  each lying flat (a long light hull, a short deckhouse aft, a row of warm deck lights, anchor lights at bow and
  stern, a broken horizontal shimmer below), scattered with a minimum distance, never by one city's shore; warm
  sodium lights along every shore and starlight on the water. Lavender land, navy sea.
- **Why it is special to this place:** Manila Bay is one of Asia's great natural harbours, and ships wait in its
  designated anchorage off the port; at night a ship at anchor shows its anchor lights, so the anchorage reads as
  scattered lights on the water.

## Sources
- Ortigas Foundation Library, "Manila Bay at sunset" <https://www.ortigasfoundationlibrary.com.ph/collections/image-bank-database/manila-bay-sunset>
  (ships at anchor in the harbour).
- "Manila Bay", Wikipedia <https://en.wikipedia.org/wiki/Manila_Bay> (one of the finest natural harbours in Southeast
  Asia; unverified in this pass: not fetched).
- The Manila Bay anchorage: PortCalls Asia, "PPA relocates anchorage grounds at Manila South Harbor" (2023,
  PPA Memorandum Circular 17-2023) <https://portcalls.com/ppa-relocates-anchorage-grounds-at-manila-south-harbor/>
  (fetched 2026-12-05: the Philippine Ports Authority's designated anchorage grounds in Manila Bay); Manila Times,
  "More cruise ships park at Manila Bay" (2020)
  <https://manilatimes.net/2020/05/06/business/maritime-business/more-cruise-ships-park-at-manila-bay/722951/amp>
  (13 cruise ships at the Manila Bay anchorage area, Philippine Coast Guard figure; seen in a web search result, not
  fetched); Manila Bulletin, PCG inspection of the Manila Anchorage Area (2025)
  <https://mb.com.ph/2025/3/24/foreign-manned-vessels-commit-multiple-violations-while-anchored-in-manila-pcg> (seen
  in a web search result; the page refused automated fetches). Anchor lights at night: COLREGs Rule 30. "Dozens on
  any night" is not sourced, so the doc now says "ships wait"; the art (a dozen or so ships) stays.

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
