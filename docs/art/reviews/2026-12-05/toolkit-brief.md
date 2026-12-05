# Toolkit brief for every art-pass stream (added mid-run, 2026-12-05)

Use each tool for its job; don't hand-roll a replacement for something that exists. **Report your tool use** in your hand-back
(a row per tool: used? for what, asset/file paths; result: check output or verdict; if not used, why).

| Tool | Use it for |
|---|---|
| `aseprite` MCP | All drawing, editing, palettes, shading, layers and animation (onion skins, frame previews). Use absolute paths inside this repo. `run_lua_script` and `start_preview_server` are blocked on purpose; don't try to get around that. |
| `tools/aseprite/*.lua` (`export_theme`, `globe_frames`, `icon_layers`, `export_all.sh`) | Every export. Never export by hand. |
| `pixel-style` skill + `docs/art/style-guide.md` | The project's art rules. Load it before any art work; it overrides the other skills. |
| `pixel-art-studio`, `pixel-art-sprites`, `pixel-art` skills | Technique: shading ramps, dithering, outlines, readability, animation principles, and `pixel-art-studio`'s quality-check script. |
| `map-raster` skill + `tools/mapgen` | Map geometry, map art and tap masks for every level. |
| `theme-designer` skill (`/new-theme`) + `tools/themes/check_distinct.py` + `tools/themes/preview.py` | Creating, revising and comparing themes, with preview sheets for each region. |
| `tools/qa/check_art.py` (also runs automatically through the hook) | Palette, alpha and size checks on every export. |
| `tools/qa/fix_grid.sh` | Cleaning any upscaled or AI-generated reference images before they're used. |
| `art-director` agent | Review of each finished batch. (The lead runs it.) |
| `pixel-art-{style,animation,composition,interaction}-reviewer` agents | Full review of hero assets. (The lead runs all four.) |
| `cultural-reviewer` agent | All Philippines and Baguio art and themes. (The lead runs it.) |

## Scope rule (Sean, mid-run; overrides the section below where they conflict)
Aseprite-sourced, imported only via `tools/aseprite/png_to_sp.py` into generated code (never hand-edited, `--check` in CI):
**Sean and Krisha** (hand-animated frame by frame; egg.js picks frames by T; legend colours mapped to the egg's 4-light
colour keys), **iconic landmarks** (colours mapped to theme role keys), **the UI panels, buttons and font**, and the app
icon (already a bitmap). **Procedural, unchanged:** maps, globe, weather, light, the egg's environment, every other scene
and sprite (moving sprites stay as SP rows in code). Don't convert anything else; the MCP may be used as a scratchpad.

## How the toolkit applies here (art drawn in code)
All game art is drawn in code at runtime (`art.js`, `egg.js`), so Aseprite is used like this:
1. **Sprites and small motifs** (boats, planes, landmarks, faces, icons): draw or redraw them at native size in an
   `.aseprite` file under `art/<area>/...` with the `aseprite` MCP (`draw_rows`, `lint_sprite`, `get_color_stats`; for
   animation `add_frame`/`copy_frame`, `render_onion_skin`, `compare_frames`, `audit_animation`). The `.aseprite` file is the
   source of truth for those pixels. Export with `tools/aseprite/export_theme.lua` (or `globe_frames.lua` for frame strips)
   with the theme palette, then port the exported PNG into the code's sprite rows. The moving-sprites stream writes
   `tools/aseprite/png_to_sp.py` (PNG -> the `SP([...], {legend})` rows, and `--check` that the code still matches the
   export); everyone else reuses it once it lands.
2. **Runtime-drawn scenes** (the egg, skies, the globe): capture rendered frames (e.g. `tools/egg_strip.py`), import them into
   an `.aseprite` review file with `import_image_as_layer`/frames, and use the MCP for onion skins, `compare_frames`, `lint_sprite`
   and frame-by-frame review. Export review strips through `globe_frames.lua`.
3. **Palettes:** `palettes/<region>-<theme>.hex` (+ `.roles.json`); register exports in `art/themes.json` so `check_art.py`
   checks them. `art/themes.json`, `palettes/README.md` and `palettes/CREDITS.md` exist uncommitted in the main checkout:
   create `art/themes.json` in your worktree with only your entries (the lead merges them), and write palette credits in
   `palettes/CREDITS-art-pass.md`.
4. **Known tool quirks:** `pixel-art-studio/scripts/quality_check.py` crashes on images under ~64 px: run it on the 4x export.
   Run tools from the main checkout with absolute paths (`/Users/seanduncan/code/krisha-mapper/tools/qa/...`,
   `.../tools/themes/...`, `.../.claude/skills/...`) if they're missing in your worktree.
