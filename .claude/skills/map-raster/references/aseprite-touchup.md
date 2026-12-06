# Touching up map art in Aseprite without breaking the mask

The mask (`data/maps/<level>.mask.*`) is authoritative: it decides which region owns every
pixel, and the art for every theme is derived from it. So there are exactly two kinds of
touch-up, and neither edits a generated file:

| You want to... | Use | Affects |
| --- | --- | --- |
| change which region owns pixels (widen a sliver, place an island, fix a data glitch, remove a speck) | **mask patch** | mask, borders, every theme's art, regions.json |
| add decoration (texture, waves, a landmark glyph, smoothing a staircase coast) | **decor layer** per theme | that theme's art only; never the mask |

Never paint region colours in decor to "move" a border: the tap targets would no longer match
what the player sees. Never edit `<level>.png`, `.mask.png`, `.mask.bin` or `regions.json`.

Aseprite binary on macOS: `/Applications/Aseprite.app/Contents/MacOS/aseprite`.
Use the pencil with no anti-aliasing; no blur, no soft brushes, layer opacity 255,
blend mode Normal.

## Mask patch (ownership fixes)

1. `python3 tools/mapgen/build_maps.py patch-template <level>` writes
   `data/maps/<level>.patch.png` (fully transparent, canvas size).
2. In Aseprite open `data/maps/<level>.mask.png` (RGB colour mode, **not** indexed). Add a new
   layer `patch` above it. Save as `data/maps/<level>.patch.aseprite` (the source of truth for
   the patch).
3. Paint on `patch` with colours **picked with the eyedropper from the mask layer**: each
   region's mask colour encodes its id (`R*256 + G`, `B` = check byte). Opaque black
   (`000000`) forces "no region" (ocean). Transparent = leave as generated.
   `regions.json` gives each region's `bbox`/`label` to find it.
4. Export only the patch layer:
   ```sh
   "$ASEPRITE" -b data/maps/<level>.patch.aseprite --layer patch --save-as data/maps/<level>.patch.png
   ```
5. Add `"mask_patch": "data/maps/{level}.patch.png"` to the level and rebuild
   (`build --level <level> --preview`). The build rejects colours that are not valid region
   ids, partial alpha and size mismatches, and reports the number of patched pixels in
   `regions.json -> mask_patch`.

The patch is applied after growth and before borders, so borders, stats, labels and every
theme follow automatically. If the source data or framing changes, the patch may no longer
line up: re-check it in the preview (the build only validates colours, not intent). Keep
patches small; if a patch grows big, fix the config (inset, canvas, fit) instead.

## Decor layer (per theme, visual only)

1. Build the level so `art/<region>/<theme>/map/<level>.png` exists.
2. Create `art/<region>/<theme>/map/<level>.decor.aseprite` at the canvas size with the theme
   palette (`palettes/<region>-<theme>.hex`). Import the generated PNG as a **hidden** layer
   (or a reference layer) named `base` for alignment; add a visible layer `decor`.
3. Paint only on `decor` with palette colours; leave everything else transparent.
   Keep regions readable: do not cover a small region's fill, do not cover borders unless the
   theme doc says so.
4. Export with the existing theme exporter (it runs on every `.aseprite` under
   `art/<region>/<theme>/` via `tools/aseprite/export_all.sh`):
   ```sh
   "$ASEPRITE" -b \
     --script-param input=art/<region>/<theme>/map/<level>.decor.aseprite \
     --script-param palette=palettes/<region>-<theme>.hex \
     --script-param out=art/<region>/<theme>/map \
     --script tools/aseprite/export_theme.lua
   ```
   Hidden layers are not exported, so `base` stays out of the decor PNG.
5. Rebuild the level: the pipeline composites opaque decor pixels over the generated art
   (validated: same size, palette colours only, alpha 0/255).
6. `python3 tools/qa/check_art.py`, then the `art-director` review.

Selected/found swaps are driven by the mask and only recolour region fill pixels in the base
art; decor pixels on top of a region keep their colour when it is selected. Keep decor off
small regions so the swap stays visible.
