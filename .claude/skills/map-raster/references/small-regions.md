# Small regions

At 320x180 many real regions are smaller than a pixel: Vatican, Monaco, Singapore, Caribbean
islands, DC, NYC counties on the NY map, Metro Manila cities on the provinces map, small NTAs.
Every region must stay tappable and visible.

## What the pipeline does

1. Rasterises everything (small regions are drawn last so they win overlaps).
2. Any region with fewer than `min_pixels` pixels is listed in `regions.json -> small_regions`
   (`pixels_before`, `pixels_after`, `status`) and printed as `small:` lines.
3. With `small_regions: "grow"` (default) it grows them deterministically:
   seed = existing pixels, or the pixel under the centroid of the region's largest polygon
   (nearest free pixel within 8 px); then add 4-neighbours, ocean first, then pixels of big
   neighbours that stay ≥ `min_pixels`, nearest to the seed first, ties by (y, x). Other small
   regions and inset frames are never taken.
4. Anything still short is in `still_under_min` (`status: "under-min"`): fix by hand.
   `report` mode only lists; `error` mode fails the build (use it in CI once a level is clean).

Grown regions are approximations (a 2x2 block for a city-state). That is fine for a game, but
check them in the preview; a misplaced 4-pixel island is worse than an inset.

## Choosing a fix (in this order)

1. **Framing:** larger canvas for the level, smaller `padding`, a tighter `fit_bbox`
   (e.g. drop Antarctica, contiguous US only), or a better projection.
2. **Inset:** zoom a cluster into a framed box (`insets`), e.g. Alaska/Hawaii, the five NYC
   counties on the NY map, Metro Manila on the provinces map, the Lesser Antilles on the world map.
   `duplicate: true` keeps the original (tiny) location as well, same id, so both are tappable.
   Put inset boxes over ocean/context, never over playable land (the box is cleared).
3. **Growth** (`min_pixels`): fine for isolated islands and city-states.
4. **Mask patch** (aseprite-touchup.md): reshape by hand when growth picks the wrong pixels or a
   region must be widened to be readable.
5. **Separate level:** if a level has dozens of tiny regions (Metro Manila on a Philippines
   map), the right fix is a deeper level, not pixels.

## Thresholds

- `min_pixels` 4 is the floor (a 2x2 block). Use 6-8 for levels where players tap many
  neighbouring small regions (NTAs, barangays).
- Tap targets: a 44 pt finger covers several map pixels. The apps use a snap radius
  (`docs/maps/hit-testing.md`) so tapping ocean next to a 4-px island still hits it.
- Labels/markers use `label` (deepest pixel), not `centroid`.

## Reviewing

`regions.json` per region: `pixels`, `fill_pixels` (pixels not covered by borders),
`bbox`, `neighbours`. Quick list of the smallest:

```sh
python3 -c "import json,sys; d=json.load(open(sys.argv[1])); [print(r['pixels'], r['key'], r['name']) for r in sorted(d['regions'], key=lambda r: r['pixels'])[:25]]" data/maps/<level>.regions.json
```
