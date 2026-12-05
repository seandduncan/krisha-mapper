# Palette pipeline and distinctness, every region (2026-12-05)

Palettes: `palettes/<region>-<theme>.hex` + `.roles.json` for all 23 themes in the registry (world 3, united-states 3,
new-york 3, nyc 4, philippines 3, metro-manila 3, baguio 4), written by `python3 tools/themes/export_palettes.py` from
`web/js/themes.js` and `app.js` TH (read through `tools/dump_themes.js`). `--check` exits 1 when a file is missing or
stale: run the script after any palette change in themes.js or app.js. One palette per theme, from the region's first
game (phi for the Philippines, nyc for NYC, usa for the US); the roles are listed in the script's docstring.

Check: `python3 /Users/seanduncan/code/krisha-mapper/tools/themes/check_distinct.py <region> --root <worktree> --markdown`.
Preview sheets: `previews/<region>-siblings.png` for every region and one sheet per Philippines, Metro Manila and Baguio
theme (`tools/themes/preview.py`). In the sibling sheets themes are numbered by slug, not by their order in the game.

| Region | Exit | Failures | Warnings |
|---|---|---|---|
| world | 0 | 0 | 5 |
| united-states | 0 | 0 | 6 |
| new-york | 0 | 0 | 9 |
| nyc | 0 | 0 | 7 |
| philippines | 0 | 0 | 2 |
| metro-manila | 0 | 0 | 3 |
| baguio | 0 | 0 | 21 |

No region fails. Baguio has no water on its map, so its `ocean` role never shows and most of its warnings (sibling
similarity, context land vs ocean) involve that unseen colour; `docs/art/themes/baguio-*.md` compare the visible
colours. For the world, US, NY and NYC regions (another stream's) the warnings worth a look: new-york snow vs summer
(same dominant hue and value; 7.7 under tritanopia), new-york classic vs summer (mean key dE 14.1), united-states
classic land vs context land (6.9, under 10 in every simulation), nyc-classic found vs land under protanopia (6.1),
nyc henge vs snow (dominant values 3.3 apart).

## world

| Theme | Dominant hue (deg) | Dominant L* (land+ocean mean) | Colours | Roles |
|---|---|---|---|---|
| world-aurora | land neutral, ocean 274 | 33 | 16 | yes |
| world-classic | land 86, ocean 282 | 49 | 16 | yes |
| world-desk | land 95, ocean 247 | 83 | 16 | yes |

| Pair | dE00 normal | protan | deutan | tritan | d hue | d L* | Result |
|---|---|---|---|---|---|---|---|
| world-aurora / world-classic | 19.1 | 18.4 | 20.0 | 19.5 | 8 | 15.8 | warn |
| world-aurora / world-desk | 40.8 | 40.3 | 40.9 | 40.4 | 27 | 49.5 | ok |
| world-classic / world-desk | 26.9 | 27.0 | 26.1 | 26.6 | 35 | 33.7 | ok |

```
world-aurora: near-duplicate colours F4F5FF / EEF5FF (dE 2.9 < 3.0): merge them or push them apart
world-aurora: value contrast border 2B3033 vs ocean 0E2A48: dL* 2.9 < 10.0
world-classic: value contrast found 2FD3E0 vs land E2C282: dL* 2.2 < 8.0
world-desk: value contrast context_land B8AE94 vs ocean 8CBCDA: dL* 2.7 < 10.0
world-aurora vs world-classic: dominant hues only 8 deg apart (< 25.0)
```

## united-states

| Theme | Dominant hue (deg) | Dominant L* (land+ocean mean) | Colours | Roles |
|---|---|---|---|---|
| united-states-classic | land 93, ocean 236 | 81 | 16 | yes |
| united-states-july | land neutral, ocean 291 | 46 | 16 | yes |
| united-states-park | land 91, ocean 217 | 62 | 16 | yes |

| Pair | dE00 normal | protan | deutan | tritan | d hue | d L* | Result |
|---|---|---|---|---|---|---|---|
| united-states-classic / united-states-july | 36.6 | 35.9 | 36.1 | 34.2 | 56 | 34.4 | ok |
| united-states-classic / united-states-park | 16.3 | 16.1 | 16.3 | 16.0 | 19 | 19.0 | warn |
| united-states-july / united-states-park | 26.2 | 24.2 | 24.4 | 22.0 | 74 | 15.3 | ok |

```
united-states-classic: value contrast context_land D6CEBA vs land F0E2BE: dL* 7.2 < 8.0
united-states-classic: context_land D6CEBA vs land F0E2BE collapse under normal vision: dE 6.9 < 10.0
united-states-classic: context_land D6CEBA vs land F0E2BE collapse under protanopia: dE 6.7 < 10.0
united-states-classic: context_land D6CEBA vs land F0E2BE collapse under deuteranopia: dE 7.4 < 10.0
united-states-classic: context_land D6CEBA vs land F0E2BE collapse under tritanopia: dE 6.4 < 10.0
united-states-classic vs united-states-park: dominant hues only 19 deg apart (< 25.0)
```

## new-york

| Theme | Dominant hue (deg) | Dominant L* (land+ocean mean) | Colours | Roles |
|---|---|---|---|---|
| new-york-classic | land 99, ocean 268 | 56 | 16 | yes |
| new-york-snow | land neutral, ocean 261 | 70 | 16 | yes |
| new-york-summer | land 119, ocean 265 | 71 | 16 | yes |

| Pair | dE00 normal | protan | deutan | tritan | d hue | d L* | Result |
|---|---|---|---|---|---|---|---|
| new-york-classic / new-york-snow | 18.9 | 19.0 | 18.9 | 15.8 | 6 | 13.9 | warn |
| new-york-classic / new-york-summer | 14.1 | 12.1 | 10.4 | 17.7 | 20 | 15.0 | warn |
| new-york-snow / new-york-summer | 19.1 | 18.5 | 17.9 | 7.7 | 4 | 1.0 | warn |

```
new-york-snow: near-duplicate colours E4EAF0 / EEF5FF (dE 2.9 < 3.0): merge them or push them apart
new-york-snow: value contrast border 898C90 vs ocean 547696: dL* 9.8 < 10.0
new-york-summer: value contrast border 757D5E vs ocean 3A88C6: dL* 3.7 < 10.0
new-york-classic vs new-york-snow: dominant hues only 6 deg apart (< 25.0)
new-york-classic vs new-york-summer: mean key roles dE 14.1 < 15.0: too similar
new-york-classic vs new-york-summer: dominant hues only 20 deg apart (< 25.0)
new-york-snow vs new-york-summer: collapse under tritanopia (mean dE 7.7 < 8.0)
new-york-snow vs new-york-summer: dominant hues only 4 deg apart (< 25.0)
new-york-snow vs new-york-summer: dominant values only dL* 1.0 apart (< 10.0); siblings must differ in hue AND value
```

## nyc

| Theme | Dominant hue (deg) | Dominant L* (land+ocean mean) | Colours | Roles |
|---|---|---|---|---|
| nyc-classic | land 286, ocean 289 | 27 | 16 | yes |
| nyc-day | land 93, ocean 261 | 74 | 16 | yes |
| nyc-henge | land 62, ocean 15 | 63 | 16 | yes |
| nyc-snow | land neutral, ocean 282 | 60 | 16 | yes |

| Pair | dE00 normal | protan | deutan | tritan | d hue | d L* | Result |
|---|---|---|---|---|---|---|---|
| nyc-classic / nyc-day | 41.1 | 40.0 | 40.1 | 40.1 | 167 | 47.1 | ok |
| nyc-classic / nyc-henge | 37.7 | 32.9 | 37.9 | 40.7 | 136 | 35.9 | ok |
| nyc-classic / nyc-snow | 27.1 | 26.1 | 25.6 | 24.9 | 7 | 32.6 | warn |
| nyc-day / nyc-henge | 20.5 | 13.2 | 14.0 | 26.6 | 113 | 11.2 | ok |
| nyc-day / nyc-snow | 22.7 | 22.6 | 22.2 | 21.4 | 21 | 14.4 | warn |
| nyc-henge / nyc-snow | 26.4 | 23.0 | 27.1 | 32.3 | 93 | 3.3 | warn |

```
nyc-classic: found FF3CAA vs land 707696 collapse under protanopia: dE 6.1 < 10.0
nyc-day: value contrast border 837C6C vs ocean 5292C6: dL* 6.2 < 10.0
nyc-henge: value contrast border 876952 vs ocean A0545E: dL* 1.7 < 10.0
nyc-snow: near-duplicate colours E6ECF5 / EEF5FF (dE 1.9 < 3.0): merge them or push them apart
nyc-classic vs nyc-snow: dominant hues only 7 deg apart (< 25.0)
nyc-day vs nyc-snow: dominant hues only 21 deg apart (< 25.0)
nyc-henge vs nyc-snow: dominant values only dL* 3.3 apart (< 10.0); siblings must differ in hue AND value
```

## philippines

| Theme | Dominant hue (deg) | Dominant L* (land+ocean mean) | Colours | Roles |
|---|---|---|---|---|
| philippines-classic | land 95, ocean 234 | 75 | 16 | yes |
| philippines-habagat | land 123, ocean 220 | 60 | 16 | yes |
| philippines-parol | land 91, ocean 304 | 48 | 16 | yes |

| Pair | dE00 normal | protan | deutan | tritan | d hue | d L* | Result |
|---|---|---|---|---|---|---|---|
| philippines-classic / philippines-habagat | 15.4 | 14.5 | 14.2 | 17.5 | 28 | 15.0 | ok |
| philippines-classic / philippines-parol | 23.0 | 20.9 | 19.7 | 18.0 | 70 | 27.2 | ok |
| philippines-habagat / philippines-parol | 19.6 | 16.0 | 15.5 | 17.1 | 84 | 12.2 | ok |

```
philippines-classic: value contrast border 847A58 vs ocean 1EA0C4: dL* 9.8 < 10.0
philippines-classic: value contrast context_land 968C6E vs ocean 1EA0C4: dL* 2.7 < 10.0
```

## metro-manila

| Theme | Dominant hue (deg) | Dominant L* (land+ocean mean) | Colours | Roles |
|---|---|---|---|---|
| metro-manila-classic | land 90, ocean 295 | 51 | 16 | yes |
| metro-manila-dawn | land 90, ocean 245 | 80 | 16 | yes |
| metro-manila-night | land 300, ocean 288 | 40 | 16 | yes |

| Pair | dE00 normal | protan | deutan | tritan | d hue | d L* | Result |
|---|---|---|---|---|---|---|---|
| metro-manila-classic / metro-manila-dawn | 22.3 | 22.4 | 21.7 | 21.6 | 50 | 29.5 | ok |
| metro-manila-classic / metro-manila-night | 20.2 | 19.5 | 19.5 | 12.8 | 150 | 10.6 | ok |
| metro-manila-dawn / metro-manila-night | 36.3 | 35.5 | 35.0 | 31.2 | 150 | 40.0 | ok |

```
metro-manila-classic: near-duplicate colours FFD21E / FCD116 (dE 0.6 < 3.0): merge them or push them apart
metro-manila-classic: value contrast found E62832 vs selected A03CFF: dL* 0.8 < 8.0
metro-manila-dawn: value contrast context_land B8B6AC vs ocean 8FB0C4: dL* 3.9 < 10.0
```

## baguio

| Theme | Dominant hue (deg) | Dominant L* (land+ocean mean) | Colours | Roles |
|---|---|---|---|---|
| baguio-bloom | land neutral, ocean 257 | 79 | 16 | yes |
| baguio-classic | land 124, ocean 238 | 79 | 16 | yes |
| baguio-fog | land neutral, ocean 259 | 78 | 16 | yes |
| baguio-lights | land 60, ocean neutral | 36 | 16 | yes |

| Pair | dE00 normal | protan | deutan | tritan | d hue | d L* | Result |
|---|---|---|---|---|---|---|---|
| baguio-bloom / baguio-classic | 12.9 | 9.4 | 9.3 | 11.5 | 19 | 0.1 | warn |
| baguio-bloom / baguio-fog | 10.5 | 9.1 | 9.7 | 10.0 | 2 | 1.1 | warn |
| baguio-bloom / baguio-lights | 33.4 | 34.4 | 31.6 | 32.0 | 180 | 42.8 | ok |
| baguio-classic / baguio-fog | 14.3 | 13.2 | 12.6 | 9.1 | 21 | 1.1 | warn |
| baguio-classic / baguio-lights | 38.1 | 35.6 | 33.3 | 38.2 | 64 | 42.8 | ok |
| baguio-fog / baguio-lights | 32.2 | 32.8 | 31.2 | 31.8 | 180 | 41.7 | ok |

```
baguio-bloom: value contrast border 8B827F vs ocean 689EC8: dL* 7.9 < 10.0
baguio-bloom: selected 294A4F vs found D63460 collapse under protanopia: dE 8.7 < 10.0
baguio-classic: near-duplicate colours FACC3C / F6C945 (dE 1.3 < 3.0): merge them or push them apart
baguio-classic: value contrast found E03C48 vs selected 9632FF: dL* 4.4 < 8.0
baguio-fog: near-duplicate colours 10110F / 0B1012 (dE 2.6 < 3.0): merge them or push them apart
baguio-lights: near-duplicate colours 102226 / 102022 (dE 1.4 < 3.0): merge them or push them apart
baguio-lights: value contrast context_land 102022 vs ocean 102226: dL* 0.9 < 10.0
baguio-lights: value contrast found FAEE77 vs selected FEFDFD: dL* 6.5 < 8.0
baguio-lights: context_land 102022 vs ocean 102226 collapse under normal vision: dE 1.4 < 10.0
baguio-lights: context_land 102022 vs ocean 102226 collapse under protanopia: dE 1.4 < 10.0
baguio-lights: context_land 102022 vs ocean 102226 collapse under deuteranopia: dE 1.5 < 10.0
baguio-lights: context_land 102022 vs ocean 102226 collapse under tritanopia: dE 1.7 < 10.0
baguio-bloom vs baguio-classic: mean key roles dE 12.9 < 15.0: too similar
baguio-bloom vs baguio-classic: dominant hues only 19 deg apart (< 25.0)
baguio-bloom vs baguio-classic: dominant values only dL* 0.1 apart (< 10.0); siblings must differ in hue AND value
baguio-bloom vs baguio-fog: mean key roles dE 10.5 < 15.0: too similar
baguio-bloom vs baguio-fog: dominant hues only 2 deg apart (< 25.0)
baguio-bloom vs baguio-fog: dominant values only dL* 1.1 apart (< 10.0); siblings must differ in hue AND value
baguio-classic vs baguio-fog: mean key roles dE 14.3 < 15.0: too similar
baguio-classic vs baguio-fog: dominant hues only 21 deg apart (< 25.0)
baguio-classic vs baguio-fog: dominant values only dL* 1.1 apart (< 10.0); siblings must differ in hue AND value
```
