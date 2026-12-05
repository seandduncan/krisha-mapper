---
name: map-raster
description: Use when generating or regenerating map levels (World, United States, New York counties, NYC neighborhoods, Philippines islands/provinces, Baguio...), adding a new map level or theme to a level, changing a level's projection/canvas/filter/context layer, fixing region pixel art (tiny regions, wrong pixels, borders, insets), or working on tap/hit-testing against region ID masks. Covers tools/mapgen (GeoJSON -> pixel art + ID mask + regions.json), its config, small-region handling and Aseprite touch-ups that keep the mask authoritative.
---

# Map raster (Krisha Mapper)

Region maps are **generated, never hand-drawn**: `tools/mapgen` turns GeoJSON from
`data/raw/` (downloaded by `pipeline/fetch_raw.py`) into, per level:

| Output | What |
| --- | --- |
| `art/<region>/<theme>/map/<level>.png` | Indexed PNG per theme, theme palette only, alpha 0/255 only |
| `data/maps/<level>.mask.png` / `.mask.bin` | ID mask (RGB-encoded / uint16 LE); 0 = none. **Authoritative.** |
| `data/maps/<level>.regions.json` | id -> key, name, props, pixels, bbox, centroid, label, neighbours; transform; small-region report |

Also follow the `pixel-style` skill (palettes, themes, review gates). Art bible: `docs/art/style-guide.md`.

## Commands (repo root)

```sh
python3 tools/mapgen/build_maps.py list                          # levels in tools/mapgen/levels.json
python3 tools/mapgen/build_maps.py inspect data/raw/<file>       # property names + samples
python3 tools/mapgen/build_maps.py build [--level NAME]... [--preview] [-v]
python3 tools/mapgen/build_maps.py build --check                 # CI: exit 2 if outputs are stale
python3 tools/mapgen/build_maps.py patch-template NAME           # blank mask patch for Aseprite
python3 -m unittest discover -s tools/mapgen/tests -v            # tests
python3 tools/qa/check_art.py                                    # palette/alpha QA on art/
```

Config is `tools/mapgen/levels.json` (start from `levels.example.json`). Stdlib only; Pillow is
optional (reads hand-edited PNGs). No network needed; sources must already be in `data/raw/`.

## Workflow

1. **Data first.** Source missing? Add it to `pipeline/fetch_raw.py`, fetch, then
   `inspect` it to find the name/id properties. Never guess property names.
2. **Configure the level** (`references/configs.md`): source, name/id property, filter,
   projection, canvas, padding, `min_pixels`, context layers, insets.
3. **Build with `--preview`** and look at `build/mapgen-preview/*.png` at 1x and 3x.
   Read the `small:` lines and `regions.json` -> `small_regions` / `still_under_min`.
4. **Fix tiny regions** in this order (`references/small-regions.md`): config (canvas, padding,
   fit_bbox, projection) -> inset -> `min_pixels` growth -> hand mask patch.
5. **Touch-ups only as layers that cannot break the mask** (`references/aseprite-touchup.md`):
   ownership fixes go in the *mask patch*; decoration in `<level>.decor.png`. Then rebuild.
6. **QA:** tests, `check_art.py`, `build --check`; theme review per `pixel-style`.

## Always

- The mask decides who owns a pixel; art is derived from it. Never edit `<level>.png`,
  `.mask.png`, `.mask.bin` or `regions.json` by hand; rebuild.
- Outputs are deterministic: same inputs -> byte-identical files. If `--check` fails without a
  config/data change, find the non-determinism, don't commit around it.
- Region ids are 1..N in sorted key order and change when regions are added/removed. Game data
  must reference regions by `key` (from `id_property`), not by id.
- Every region must be tappable: ≥ `min_pixels` pixels, listed or fixed if not.
- Role colours: `border`/`coast` must differ from `land`, `selected`, `found` (enforced).
- Hit-testing reads the mask with integer-scale inversion: `docs/maps/hit-testing.md`.

## References

- `references/pipeline.md` - stages, projections, rasterisation rules, borders, outputs.
- `references/configs.md` - level config + theme role maps, field by field.
- `references/small-regions.md` - thresholds, growth, insets, snap radius, reporting.
- `references/aseprite-touchup.md` - mask patches and decor layers without breaking the mask.
- `references/new-level.md` - checklist for adding a level (and a theme to a level).
- `docs/maps/hit-testing.md` - Swift + JS tap -> region id.
