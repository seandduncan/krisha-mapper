# Baguio - Hillside Lights

- **Region:** baguio   **Palette:** palettes/baguio-lights.hex (16 colours, from `themes.js` bag/lights)
- **Games:** bag. Scene `baglights` in `art.js`. Full description: `docs/themes.md`, Baguio 4.
- **Motif:** nightfall. The city itself is the lit city: one even warm lamplit amber over every barangay, its glow
  spilling onto the hills along its edge in dithered steps. Around it, the neighbouring towns as settlements: compact
  clusters of steady warm lit houses, thickest in La Trinidad, small hamlets in Tuba, Itogon and further out, a lone
  house now and then; only the slopes facing the city twinkle a little.
- **Why it is special to this place:** Baguio is built on hills, and at nightfall the house lights come on one after
  another across them; La Trinidad, the valley town against the city's northern edge, is the densest of its
  neighbours.

## Sources
- Lakad Pilipinas, "The Lights Across Baguio's Hills"
  <https://www.lakadpilipinas.com/2011/06/baguio-lights-across-baguios-hills.html>.
- La Trinidad, Benguet <https://en.wikipedia.org/wiki/La_Trinidad,_Benguet> (about 2,041 people per km²); Tuba
  <https://en.wikipedia.org/wiki/Tuba,_Benguet>, Itogon <https://en.wikipedia.org/wiki/Itogon>.

## Distinctness vs siblings (check_distinct.py, 2026-12-05)
| Pair | dE00 normal | protan | deutan | tritan | d hue | d L* | Result |
|---|---|---|---|---|---|---|---|
| lights / bloom | 33.4 | 34.4 | 31.6 | 32.0 | 180 | 42.8 | ok |
| lights / classic | 38.1 | 35.6 | 33.3 | 38.2 | 64 | 42.8 | ok |
| lights / fog | 32.2 | 32.8 | 31.2 | 31.8 | 180 | 41.7 | ok |

The only night theme of the region (dominant L* 36 vs 78-79). Theme warnings: context land and the (unseen) ocean are
the same near-black (fine: no water on the map); found yellow vs white blink dL* 6.5 (they differ in hue and the blink
alternates with dark slate). tools/vt `map.colours.bag.lights.*`: pass (was `selected~all[cvd]` 5.4: the magenta
outline vs the grey "Show me" colour under tritanopia).

## Do-not list
- No red-and-green "Christmas" lights (the theme is any night); no lights drawn house by house on the barangays.

## Review log
- 2026-12-05 art pass: "Show me" colour (rev) moved from grey (120,128,140) to a warm grey (120,120,104), so the
  magenta selection outline stays 22+ from it under every colour-blind simulation.
- Recommended before release: a reviewer from Baguio reviews this theme.
- art-director / cultural-reviewer: to be run by the lead.
