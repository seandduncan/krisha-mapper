# Baguio - Fog Season

- **Region:** baguio   **Palette:** palettes/baguio-fog.hex (16 colours, from `themes.js` bag/fog)
- **Games:** bag. Scene `bagfog` in `art.js`. Full description: `docs/themes.md`, Baguio 3.
- **Motif:** the rainy months (June to October): a dense stand of tall Benguet pines on dark, rain-soaked teal hills,
  low banks of fog lying across them and drifting slowly east (four ordered-dither steps on the map grid), a fine
  drizzle. The barangays stay clear and pale; the selected one blinks near-black and plum with a coral outline.
- **Why it is special to this place:** Baguio is one of the wettest places in the country, and in the rainy season it
  is wrapped in fog "so thick" that walking through it is "like walking on clouds".

## Sources
- Rappler, "Fog and fireplaces: 10 reasons to go to Baguio now"
  <https://www.rappler.com/life-and-style/travel/66694-fog-fireplaces-travel-baguio-rainy-days/>.
- Baguio, Wikipedia <https://en.wikipedia.org/wiki/Baguio> (rainy season June to October).
- Pinus kesiya, Wikipedia <https://en.wikipedia.org/wiki/Pinus_kesiya>.

## Distinctness vs siblings (check_distinct.py, 2026-12-05)
| Pair | dE00 normal | protan | deutan | tritan | d hue | d L* | Result |
|---|---|---|---|---|---|---|---|
| fog / bloom | 10.5 | 9.1 | 9.7 | 10.0 | 2 | 1.1 | warn |
| fog / classic | 14.3 | 13.2 | 12.6 | 9.1 | 21 | 1.1 | warn |
| fog / lights | 32.2 | 32.8 | 31.2 | 31.8 | 180 | 41.7 | ok |

See baguio-bloom and baguio-classic: the `ocean` role never shows; on the visible colours the closest sibling is
Panagbenga under CVD (context land 9.9). Theme warning: two near-duplicate near-blacks (selection blink and UI bg).
tools/vt `map.colours.bag.fog.*`: pass (was `selected~all[cvd]` 19.5 vs named red and 17.9 vs named ochre).

## Do-not list
- Fog is weather, not a hazard: no landslides, road closures, typhoon signals.
- Pines are Benguet pines (straight trunk, crown on the upper half), never palms.

## Review log
- 2026-12-05 art pass: selection outline (sel2) moved from (237,112,74) to (236,123,89) (`tools/tune_palette.py`
  then the tools/vt rule): it now stays 20.9 from every named colour under colour-blind simulation. That 20.9 is the
  tools/vt `map.colours` metric (its distance under CVD simulation, pass at 20); `check_distinct.py`'s dE00 under
  deuteranopia gives 12.2 between sel2 and the named EFB424, a different scale, so the two numbers are not comparable.
- Recommended before release: a reviewer from Baguio reviews this theme.
- art-director / cultural-reviewer: to be run by the lead.
