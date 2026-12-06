# Adding a level (or a theme)

## New level checklist

1. **Source data.** Is the GeoJSON in `data/raw/`? If not, add it to `SOURCES` in
   `pipeline/fetch_raw.py` (with a fallback URL, `required` flag, provenance is automatic) and
   fetch. Note the licence. TopoJSON must be converted to GeoJSON first.
2. **Inspect:** `python3 tools/mapgen/build_maps.py inspect data/raw/<file>`. Pick
   `name_property` (what players type), `id_property` (stable code: ISO, FIPS, PSGC, NTA code),
   and filter values. Check names against the canonical answer list the game uses.
3. **Add the level** to `tools/mapgen/levels.json` (copy the closest example):
   `name`, `region`, `source`, properties, `filter`, `projection`
   (`natural_earth` world, `albers` country/state, `local` city/province), `canvas`
   (landscape 320x180, portrait 180x320 / 240x320), `padding`, `min_pixels`.
4. **Context:** add neighbours so the map is never an island in a void (World: none;
   US: Canada/Mexico; NY: neighbouring states + Ontario/Quebec; NYC: non-residential NTAs,
   Nassau/Westchester, New Jersey; Philippines: none or neighbouring islands).
5. **Themes:** the level's `region` must have 3-5 themes under `themes.<region>` with palettes
   and role maps, each with a theme doc (`docs/art/themes/<region>-<theme>.md`) and an
   `art/themes.json` entry (see the `pixel-style` skill). Until palettes exist use
   `build --allow-missing-palettes`.
6. **Build + look:** `build --level <name> --preview -v`. Check at 1x: framing, every region
   visible, borders readable, context distinguishable from playable land, no region buried
   under an inset box.
7. **Small regions:** work through `small_regions` / `still_under_min` (small-regions.md).
   Once clean, consider `"small_regions": "error"` so regressions fail CI.
8. **Verify:** `python3 -m unittest discover -s tools/mapgen/tests`,
   `python3 tools/qa/check_art.py`, `build --check`.
9. **Wire into the apps:** ship `<level>.png` per theme, `.mask.bin`, `.regions.json`; hit-test
   per `docs/maps/hit-testing.md`; key game data by region `key`.
10. **Review:** `art-director` on the art, `cultural-reviewer` on theme docs (pixel-style).

## Deeper levels (drill-down)

A child level (NYC NTAs under NY counties, provinces under Philippine islands, Baguio
barangays) is its own level with its own canvas and projection. Link parent -> child in game
data by the parent's region `key`. Filter the child source to the parent (`filter.where` on the
parent code), and show the parent's neighbours as context.

## New theme for an existing region

1. Palette `palettes/<region>-<theme>.hex` (≤ 16 colours, credited in `palettes/CREDITS.md`),
   theme doc, `art/themes.json` entry.
2. Add `themes.<region>.<theme>` with a role map (configs.md). Reuse the region's index layout
   so roles stay comparable across themes.
3. `build` (all levels of the region), preview, `check_art.py`, reviews.

## Updating source data

Re-fetch, rebuild, and diff `regions.json` (keys, names, pixel counts). Ids are reassigned by
sorted key, so added/removed regions shift ids: the apps must use `key`. Re-check any mask
patch against the new preview.
