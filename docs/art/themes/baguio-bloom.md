# Baguio - Panagbenga

- **Region:** baguio   **Palette:** palettes/baguio-bloom.hex (16 colours, from `themes.js` bag/bloom)
- **Games:** bag. Scene `bagbloom` in `art.js`. Full description: `docs/themes.md`, Baguio 2.
- **Motif:** Baguio's flower festival (from 1 February into early March). The wild sunflower, its symbol, in a few
  thin drifts of small heads on deep pine-green hills with tall Benguet pines; flower farms (one flower per field:
  roses, everlastings, chrysanthemums, in rows with dark soil) in La Trinidad, which grows most of the country's cut
  flowers; petals drifting over the towns; at the home view one float covered in flowers with a big sunflower on top
  (no riders). Blush city, festive named colours.
- **Why it is special to this place:** Panagbenga (Kankanaey for "season of blooming") is Baguio's best-known
  festival; its logo is a spray of wild sunflowers (*Tithonia diversifolia*), taken from a
  painting by Trisha Tabangin, a Baguio City National High School student, in a Camp John Hay art contest (1995), and its Grand Float Parade is floats
  covered in fresh flowers from Benguet's farms.

## Sources
- Panagbenga Festival, Wikipedia <https://en.wikipedia.org/wiki/Panagbenga_Festival> (the logo from Trisha
  Tabangin's contest entry, chosen by judges led by BenCab; seen in a web search result, not fetched in this round).
- Inquirer, "The great Baguio debate: Everlasting or sunflower?"
  <https://newsinfo.inquirer.net/1943772/the-great-baguio-debate-everlasting-or-sunflower>.
- Eurasia Review, "Where Have All The Sunflowers Gone?" <https://www.eurasiareview.com/?p=235388>.
- Inquirer, "Valentine's Day, Panagbenga driving demand for Benguet cut flowers"
  <https://newsinfo.inquirer.net/2034503/valentines-day-panagbenga-driving-demand-for-benguet-cut-flowers/amp>.
- La Trinidad, Benguet <https://en.wikipedia.org/wiki/La_Trinidad,_Benguet>.

## Distinctness vs siblings (check_distinct.py, 2026-12-05)
| Pair | dE00 normal | protan | deutan | tritan | d hue | d L* | Result |
|---|---|---|---|---|---|---|---|
| bloom / classic | 12.9 | 9.4 | 9.3 | 11.5 | 19 | 0.1 | warn |
| bloom / fog | 10.5 | 9.1 | 9.7 | 10.0 | 2 | 1.1 | warn |
| bloom / lights | 33.4 | 34.4 | 31.6 | 32.0 | 180 | 42.8 | ok |

The `ocean` role never shows on Baguio (see baguio-classic). On what does show: vs Fog Season land 10.3, context
land 26.0 but 9.9 under CVD (deep pine green vs rain teal collapse for some colour-blind players). The two stay apart
through the scene (bright yellow sunflower drifts and the float vs grey fog banks), not through the palette alone;
decision item in the art-pass report (darken Fog Season's hills). Theme warnings: border vs (unseen) ocean;
selected slate vs found rose 8.7 under protanopia (a named rose and the dark blink differ strongly in value).
`tools/check_themes.py`: pass; tools/vt `map.colours.bag.bloom.*`: pass.

## Do-not list
- No Panagbenga street-dance costumes (they draw on the Ibaloi Bendian); no dancers, riders or figures on the float.
- The parade runs through the city's streets: the float is a home-view emblem on the towns, never on a barangay.
- Do not say the hills are yellow with sunflowers (they bloom before the festival and have grown scarce).

## Review log
- 2026-12-05 art pass: palette exported; reviewed at native size: no change.
- Recommended before release: a reviewer from Baguio reviews this theme.
- art-director / cultural-reviewer: to be run by the lead.
