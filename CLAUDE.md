# Krisha Mapper

## Pixel art rules

Art bible: [docs/art/style-guide.md](docs/art/style-guide.md). For any pixel art, palette, theme,
icon or map-art work, use the `pixel-style` skill (`.claude/skills/pixel-style/SKILL.md`).

Always:
- Aseprite vs code: Sean and Krisha (hand-animated frame by frame), iconic landmarks, the UI panels, buttons and font,
  and the app icon are drawn in Aseprite; maps, the globe, weather, light, the egg's environment and every other scene
  stay procedural in code. Don't convert anything else. Details: style guide, "Source of truth and tools".
- Aseprite art reaches the game only via `tools/aseprite/png_to_sp.py` (generated JS). Never hand-edit generated SP code;
  `png_to_sp.py --check` runs in CI. Lit colours go through colour keys (`<png>.keys.json`), not baked RGB.
- `.aseprite` files are the source of truth for that art; never hand-edit exported PNGs.
- Export only via `tools/aseprite/*.lua`.
- Integer scaling only; nearest-neighbour everywhere (SpriteKit `.nearest`, SwiftUI `.interpolation(.none)`,
  web `image-rendering: pixelated` + `imageSmoothingEnabled = false`).
- No partial alpha (every pixel alpha 0 or 255).
- Selected / hover states are palette swaps.
- Every theme needs a theme doc in `docs/art/themes/` that follows the cultural do-not rules, and its
  art must pass the `art-director` subagent. Run the `cultural-reviewer` subagent only when the user
  explicitly asks for a cultural review. Recommend that a person from the place reviews each theme
  before release.
- Run `python3 tools/qa/check_art.py` before committing art.

## Testing
Details: [docs/TESTING.md](docs/TESTING.md) and [AGENTS.md](AGENTS.md).
- Before every commit: `python3 tools/vt/run.py --changed`. Before merging a branch: `python3 tools/vt/run.py` (quick).
  Before pushing to `main` (it deploys) or an iOS build: `python3 tools/vt/run.py --full`; quote its totals line.
- Never commit with a failing check, and never use `--update` to hide one; golden changes go through review and `--accept`.
- `-j` defaults to one page per CPU (at most one per 1.5 GB free memory). Beside another running test or build, pass `-j 1`;
  more pages than CPUs does not help.
- To split a tier over machines: `--shard i/n` on each (same commit), then `python3 tools/vt/run.py --merge <dirs>`.
  Don't run two shards side by side on one machine. `--list` shows the jobs and their estimated seconds.

## Art tooling
- Map levels: `tools/mapgen/` (GeoJSON → pixel map + tap mask), skill `map-raster`. Game data must use region `key`, not numeric id.
- New or revised region themes: `/new-theme <region> <idea>` (skill `theme-designer`; `tools/themes/check_distinct.py`, `tools/themes/preview.py`).
- Drawing: the `aseprite` MCP server (`.mcp.json`). Use absolute paths inside this repo. Lua-script and preview-server tools are denied.
- Cleaning up upscaled or AI-generated reference images: `tools/qa/fix_grid.sh`.
- Third-party skills and agents (`pixel-art-studio`, `pixel-art-sprites`, `pixel-art`, `pixel-art-*-reviewer`, `pixel-art-quality-board`) were audited; see `tools/vendor/AUDIT.md`. Project rules override them.
