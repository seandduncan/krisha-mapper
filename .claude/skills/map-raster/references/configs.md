# Level config

File: `tools/mapgen/levels.json` (template: `tools/mapgen/levels.example.json`). JSON; keys
starting with `_` are ignored (use them for notes). Paths are relative to the repo root.

```json
{
  "defaults": { "canvas": [320, 180], "padding": 4, "min_pixels": 4, "small_regions": "grow",
                "write_mask_bin": true, "out": { "art": "art/{region}/{theme}/map/{level}.png" } },
  "themes":   { "<region>": { "<theme>": { "palette": "palettes/{region}-{theme}.hex", "roles": { } } } },
  "levels":   [ { "name": "...", "region": "...", "source": "...", "name_property": "..." } ]
}
```

## Level fields

| field | default | meaning |
| --- | --- | --- |
| `name` | required | level slug; `{level}` in output paths |
| `region` | required | theme group slug (`world`, `usa`, `new-york`, `nyc`, `philippines`, `baguio`); `{region}` in paths; selects `themes.<region>` |
| `enabled` | `true` | `false` = skipped by a plain `build` (build it with `--level`) |
| `source` | required | GeoJSON path or glob under `data/raw/` |
| `name_property` | required | display name property |
| `id_property` | name_property | stable key property (ISO code, FIPS, NTA code). Game data uses this key |
| `merge_property` | - | merge features sharing this property's value into one region |
| `merge_map` | - | `{feature key: group}`; unmapped features are dropped (warned) |
| `rename` | - | `{key: display name}` overrides |
| `keep_properties` | all scalars | property names copied into regions.json `props` |
| `filter` | - | `{"where": {prop: value or [values]} or [ {...}, ... ] (OR), "exclude": {prop: value or [values]}}`; values compare as strings too |
| `projection` | `{"type": "local"}` | see pipeline.md |
| `fit_bbox` | data bbox | `[west, south, east, north]` degrees to frame instead of the data |
| `canvas` | `[320, 180]` | native pixels `[w, h]`; portrait levels e.g. `[180, 320]`, `[240, 320]` |
| `padding` | `4` | pixels kept free around the fitted map |
| `min_pixels` | `4` | minimum pixels per region |
| `small_regions` | `grow` | `grow` / `report` (no change) / `error` (fail the build) |
| `context` | `[]` | layers: `{name, source, name_property, id_property?, filter?, merge_property?, optional?}` |
| `insets` | `[]` | `{name, keys:[...] and/or where:{...}, box:[x,y,w,h], projection, fit_bbox?, padding=1, frame=true, duplicate=false}` |
| `mask_patch` | - | path of the hand mask patch PNG (`{level}` allowed) |
| `write_mask_bin` | `true` | also write `.mask.bin` |
| `out` | see below | output path templates |

`out` templates (placeholders `{level}`, `{region}`, `{theme}`):
`art` `art/{region}/{theme}/map/{level}.png`, `decor` `art/{region}/{theme}/map/{level}.decor.png`,
`mask` `data/maps/{level}.mask.png`, `mask_bin` `data/maps/{level}.mask.bin`,
`regions` `data/maps/{level}.regions.json`.

## Theme role maps

`themes.<region>.<theme>` = `{"palette": "palettes/{region}-{theme}.hex", "roles": {...}, "decor": optional path template}`.
Every level of that region is rendered in every theme of the region (3-5 per region).

| role | required | notes |
| --- | --- | --- |
| `ocean` | yes | index/colour, or `null` = transparent (extra tRNS entry, alpha 0) |
| `land` | yes | one colour or a list (2-8) - neighbours get different colours (greedy graph colouring) |
| `border` | yes | region/region line |
| `coast` | no (= border) | region/ocean line |
| `context` | yes | neighbouring land fill |
| `context_border` | no (= border) | context outline |
| `inset_frame` | no (= border) | inset box frame |
| `selected` | yes | runtime swap colour for the selected region |
| `found` | yes | runtime swap colour for named regions |

Values: palette index (0-based, `.hex` order) or `"RRGGBB"` present in the palette.
Validation: `border`/`coast` differ from `land`/`selected`/`found`; `selected`/`found` differ
from `land`. Pick roles so the selected swap is obvious under the colour-blindness checks in
`pixel-style/references/themes.md`.

Every theme's art path must also be mapped in `art/themes.json`
(`"art/<region>/<theme>/**/*.png": "palettes/<region>-<theme>.hex"`) so `check_art.py` checks it.

Suggested palette layout (keeps role indices the same across a region's themes):
0 deep water, 1 water, 2 border/coast dark, 3 context dark, 4 context, 5-8 land ramp,
9 selected, 10 found, 11-15 accents/decor.
