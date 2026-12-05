# Baguio - City of Pines (the original look)

- **Region:** baguio   **Palette:** palettes/baguio-classic.hex (16 colours; exported from `app.js` TH.bag)
- **Games:** bag (129 barangays). Scene `bag` in `art.js` ("BAGUIO"). Details: `docs/baguio.md` "Art".
- **Motif:** a pale, misty city in pine-green hills. On the towns around the city only (never on a barangay): Benguet
  pines in two sizes, small blossoms among them, soft puffs of morning mist breathing in place, and strawberry rows
  with one strawberry at the La Trinidad Strawberry Farm (Barangay Betag, La Trinidad). Barangays bloom in flower
  colours as they are named.
- **Why it is special to this place:** Baguio is the "City of Pines", built about 1,500 m up in the Cordillera among
  stands of Benguet pine (*Pinus kesiya*); it is cool and often misty, and La Trinidad, the valley town on its northern
  edge, grows most of the country's strawberries. The
  city was built on Kafagway, Ibaloi pasture and farmland, by the American colonial government after 1900; an Ibaloi
  landowner's claim there, Cariño v. Insular Government (1909), is the leading case on native title.

## Sources
- Baguio, Wikipedia <https://en.wikipedia.org/wiki/Baguio> (City of Pines, elevation, climate).
- Pinus kesiya, Wikipedia <https://en.wikipedia.org/wiki/Pinus_kesiya> (Benguet pine).
- La Trinidad, Benguet <https://en.wikipedia.org/wiki/La_Trinidad,_Benguet> and La Trinidad Strawberry Farm
  <https://en.wikipedia.org/wiki/La_Trinidad_Strawberry_Farm>.
- Panagbenga (the blossoms): <https://en.wikipedia.org/wiki/Panagbenga_Festival>.
- Kafagway and the Ibaloi: Cariño v. Insular Government of the Philippine Islands, 212 U.S. 449 (1909)
  <https://www.law.cornell.edu/supremecourt/text/212/449> (fetched 2026-12-05: an Igorot of Benguet whose family had
  held the land for generations; registration granted); Inquirer, "How the Ibaloi lost their land"
  <https://newsinfo.inquirer.net/563875/how-the-ibaloi-lost-their-land> and "Retracing Ibaloy heritage in
  American-built Baguio" <https://newsinfo.inquirer.net/1677258/retracing-ibaloy-heritage-in-american-built-baguio>
  (Kafagway as Ibaloi cattle and farm land before Baguio; seen in web search results, not fetched).

## Distinctness vs siblings (check_distinct.py, 2026-12-05)
| Pair | dE00 normal | protan | deutan | tritan | d hue | d L* | Result |
|---|---|---|---|---|---|---|---|
| classic / bloom | 12.9 | 9.4 | 9.3 | 11.5 | 19 | 0.1 | warn |
| classic / fog | 14.3 | 13.2 | 12.6 | 9.1 | 21 | 1.1 | warn |
| classic / lights | 38.1 | 35.6 | 33.3 | 38.2 | 64 | 42.8 | ok |

Baguio has no water on its map, so the `ocean` role (a key role in the check) never shows; the warnings above are
partly about colours nobody sees. What fills the screen is the pale city and the context land around it. Measured on
those (CIE dE76, tools/vt `color.py`): vs Panagbenga land 13.7, context land 14.7 (14.3 under CVD); vs Fog Season land
14.9, context land 31.3 (21.3 under CVD). The three daytime themes share a pale city on purpose (the barangays must
read on any theme); they are told apart by the hills (mid green / deep green with sunflowers / dark rain-teal with fog
banks) and the scene. Other warnings: two near-duplicate yellows (named yellow and the UI accent); found red vs
selection violet dL* 4.4. tools/vt `map.colours.bag.classic.*`: pass (the old land~water failure compared with a sea
that is not on the map; the check now skips the sea for landlocked maps, as `tools/check_themes.py` does).

## Do-not list
- Nothing Ibaloi or Cordilleran as decoration: no textiles, costumes, dances, rice-terrace icons or bulul.
- Nothing on a barangay; strawberries only in La Trinidad (they are La Trinidad's, not Baguio's).

## Review log
- 2026-12-05 art pass: palette exported; no art change (original look).
- Recommended before release: a reviewer from Baguio reviews this theme.
- art-director / cultural-reviewer: to be run by the lead.
