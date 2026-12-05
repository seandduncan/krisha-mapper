# Metro Manila - Manila Bay Sunset (the original look)

- **Region:** metro-manila   **Palette:** palettes/metro-manila-classic.hex (16 colours; exported from `app.js` TH.mnl)
- **Games:** mnl (17 cities and towns). Scene `mnl` in `art.js` ("METRO MANILA").
- **Motif:** the sun setting over Manila Bay as a low, hazy orange disc with two hard-edged glow rings, the bay graded from a hazy orange round the sun through gold
  and red to deep blue, a glitter path running east from the sun toward the city, a few ships at
  anchor with their lights on, the bamboo fish pens of Laguna de Bay (broken lines of stakes, never closed boxes), and
  a string of banderitas (fiesta bunting, `PENNANTS` in the code) over the bay near the top of the home view.
- **Decision (2026-12-05, the reviewer's option A):** the setting sun was drawn as the flag's eight-ray sun; it is now a
  natural sun (a Manila Bay sunset is a low hazy orange disc). The sunset gradient stays; its code section is renamed
  "PHILIPPINE sunset sea" (`sunsetSea`, `SUNSET_GRAD`). Option B (one deliberate patriotic scene with all three stars,
  never blinking) is logged for Sean in `docs/art/decisions-needed.md`, item 16.
- **Why it is special to this place:** the Manila Bay sunset seen from Roxas Boulevard and the Baywalk is the city's
  best-known view (writers call Roxas Boulevard the only road in Metro Manila with a direct view of it); ships have
  ridden at anchor off the harbour for centuries. Laguna de Bay, the country's largest lake, on the city's southeast
  edge, is known for its fish pens of bamboo or anahaw poles, introduced by the Laguna Lake Development Authority in
  1970. Banderitas are strung over streets for the town fiesta across the country.

## Sources
- Manila Bulletin, "There is no road more beautiful than Roxas Boulevard" (2020)
  <https://mb.com.ph/2020/9/30/there-is-no-road-more-beautiful-than-roxas-boulevard> (the sunset view, the Baywalk).
- Ortigas Foundation Library, "Manila Bay at sunset" (photograph, 1920s-30s)
  <https://www.ortigasfoundationlibrary.com.ph/collections/image-bank-database/manila-bay-sunset> (the sun setting behind
  the bay, ships at anchor).
- FAO, Laguna de Bay fish pens <https://www.fao.org/4/ab755e/AB755E03.htm> (pen culture introduced by the LLDA in 1970
  at Looc, Cardona); LLDA Board Resolution 561 (2019)
  <https://law.upd.edu.ph/wp-content/uploads/2020/08/LLDA-BR-No-561-Series-of-2019.pdf> (pens of bamboo or anahaw
  poles with netting).
- Banderitas: "Fiestas in the Philippines", Wikipedia <https://en.wikipedia.org/wiki/Fiestas_in_the_Philippines>
  (unverified in this pass: not fetched).

## Distinctness vs siblings (check_distinct.py, 2026-12-05)
| Pair | dE00 normal | protan | deutan | tritan | d hue | d L* | Result |
|---|---|---|---|---|---|---|---|
| classic / dawn | 22.3 | 22.4 | 21.7 | 21.6 | 50 | 29.5 | ok |
| classic / night | 20.2 | 19.5 | 19.5 | 12.8 | 150 | 10.6 | ok |

Warnings (original look, not changed): FFD21E / FCD116 near-duplicate (a named yellow and the UI accent); found red
vs selection violet dL* 0.8. Colour-blind (tools/vt): fixed 2026-12-05 (app.js `TH.mnl`): the violet selection outline 160,60,255 -> 133,46,255
(a deeper violet, 5 L* darker), now at least 20 Lab from the named blue under CVD (was 12.6). Manila Bay Sunset passes
`map.colours`; the known issue is narrowed to Manila Dawn (`map.colours.mnl.dawn.*`). Sean's decision for the 2026-12-05 run: player-facing colour-blind readability fixes to the original looks are allowed, keeping each region's hues and look.

## Do-not list
- No national emblem as scenery: the sun is a natural disc, never the flag's eight-ray sun or its stars (RA 8491,
  <https://lawphil.net/statutes/repacts/ra1998/ra_8491_1998.html>; decision item 16). Never on land, never with text.
- Fish pens are broken stake lines on open water, never on land; no squatter shacks, garbage or pollution imagery,
  even though the bay's water quality is a real issue.
- Banderitas only as bunting; no saints, images or church fronts from the fiesta.

## Review log
- 2026-12-05 art pass: palette exported; no art change. Ships at anchor belong to the moving-sprites stream this run.
- 2026-12-05 fix round 1 (art-director and cultural-reviewer HOLD): the flag's sun replaced by a natural low sun;
  shots in `docs/art/reviews/2026-12-05/philippines/round2/`.
- 2026-12-05 fix round 2 (art-director HOLD on the low sun): values now fall off outward: an orange disc
  (255,170,84), rings (246,138,58) and (226,104,50), and the field round the sun darkened to (236,120,52) then
  (240,150,56) (the pale-hot disc was the other option; the orange disc keeps the hazy low sun).
- Recommended before release: a reviewer from Metro Manila reviews this theme.
- art-director / cultural-reviewer: to be run by the lead.
