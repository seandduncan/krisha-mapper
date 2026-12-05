# Pipeline internals

Code: `tools/mapgen/build_maps.py` (CLI) + `tools/mapgen/mapgen/` (`geo`, `projection`,
`raster`, `analysis`, `palette`, `png`, `pipeline`). Stdlib only.

## Stages (per level)

1. **Load + filter** the GeoJSON source (a file or glob, FeatureCollection/Feature/geometry;
   TopoJSON rejected). Polygon and MultiPolygon (also inside GeometryCollection) are used;
   points/lines ignored. `filter.where` keeps, `filter.exclude` drops.
2. **Group into regions** by key (`id_property`, else `name_property`; or `merge_property` /
   `merge_map` to merge, e.g. provinces -> island groups). Same key = merged polygons.
   Ids 1..N by sorted key.
3. **Project + fit.** Resolve the projection (auto parameters from the data bbox), project,
   and fit uniformly into `canvas` minus `padding` (centred), or fit `fit_bbox` instead of the
   data bbox (use it to fix framing, e.g. world without Antarctica, or the contiguous US).
4. **Context layers** (neighbouring, non-playable land) are rasterised into a separate context
   mask with the same transform. They are never tappable and never steal region pixels.
5. **Regions** are rasterised into the ID mask, largest area first, so small regions drawn later
   win any overlap (enclaves, sloppy data).
6. **Insets**: box cleared, 1-px frame drawn, inset regions rasterised with their own projection
   and fit. `duplicate: true` keeps them in the main map too (same id in both places).
7. **Small regions** grown to `min_pixels` (see small-regions.md).
8. **Mask patch** (hand ownership fixes) applied last, so it always wins.
9. **Borders** derived from the final mask, then stats, label points, neighbour lists.
10. **Colourise** per theme from the role map into an indexed PNG; composite the optional
    decor layer.

## Rasterisation rule (no anti-aliasing)

A pixel belongs to a polygon iff its **centre** is inside (even-odd over all rings, so holes
work; half-open edge test). Neighbouring polygons sharing an edge never both claim a pixel, there
is no coverage/alpha, and the result is exactly reproducible. Coordinates are rounded to 1e-6 px
after projection to shrug off last-ulp libm differences between machines.

## Projections

| type | for | params |
| --- | --- | --- |
| `natural_earth` | world | `lon0` |
| `albers` | countries/states at mid latitudes (US) | `lon0 lat0 lat1 lat2` (any may be `"auto"`) |
| `local` | small areas (county, NYC, Baguio) | auto: equirectangular at the data centre |
| `equirectangular` | explicit plate carrée | `lon0 lat_ts` |
| `mercator` | if you need it to match a web basemap | `lon0` |

Longitudes are unwrapped along each ring relative to `lon0`, so rings crossing the seam stay
continuous. The resolved projection and the plane->pixel transform
(`px = tx + scale*x`, `py = ty - scale*y`) are stored in `regions.json -> transform` (and per
inset), so the apps can place cities/pins with the same maths.

## Borders (1 px, from the mask)

- Region | region: one pixel line on the side of the **larger** region (ties: higher id), so
  small regions keep their fill. Role `border`.
- Region | ocean: line on the region side. Role `coast` (defaults to `border`).
- Context | anything else: line on the context side. Role `context_border`.
- Canvas edges are not borders. A region that would be all border keeps its fill (`fill_cleared`).
- Borders use 4-neighbourhoods, so diagonal coasts become 1-px staircases. That is the honest
  rendering of the data; smooth them only with decor if a theme really needs it.

## Outputs

- **Art PNG** (`out.art`): colour type 3, PLTE = the theme `.hex` in file order (opens in
  Aseprite with the theme palette). A transparent ocean (`"ocean": null`) adds one extra palette
  entry with tRNS alpha 0. Never partial alpha. Covered by `art/themes.json` -> `check_art.py`.
- **Mask PNG** (`out.mask`): RGB, `id = R*256 + G`, `B = (id*151) & 255` check byte, ocean black.
- **Mask bin** (`out.mask_bin`): uint16 little-endian row-major; the format the apps should read.
- **regions.json** (`out.regions`): `format`, `level`, `canvas`, `source` (+ SHA-256 of the
  source files), `mask`, `transform`, `insets`, `min_pixels`, `small_regions`, `still_under_min`,
  `fill_cleared`, `mask_patch`, `themes` (png, palette, roles, land slot per region), `context`
  (id, key, name, layer) and `regions` (id, key, name, props, pixels, fill_pixels, bbox
  `[x, y, w, h]`, centroid, label, neighbours, inset).

PNG writing is our own (no timestamps or colour chunks, filter 0, zlib 9), so output bytes
depend only on pixels and the zlib version. `build --check` compares bytes on disk.

## Runtime states

Selected / found are palette swaps driven by the mask (fill pixels of that id -> `selected` /
`found` index, borders unchanged). `pipeline.colorize(..., states={id: "selected"})` is the
reference; `build --preview` renders one selected and every third region found.
