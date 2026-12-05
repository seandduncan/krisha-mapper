# Toolkit usage: art pass 2026-12-05

One row per tool: used? what for (assets, files), result. Updated as the run goes; "not yet" = not used so far.

| Tool | Used | What for | Result |
|---|---|---|---|
| `aseprite` MCP | yes (preflight) | Preflight: 8x8 throwaway sprite drawn with `create_canvas` + `draw_rows`, `lint_sprite`, `export_sprite` (kept out of the repo). Asset work: not yet. | Connected. Lint 0 detached, 0 lone, 0 orphan pixels; export OK |
| `tools/aseprite/export_theme.lua` | yes (preflight) | Throwaway sprite with a 3-colour `.hex`, scale 4 | Wrote 1x and @4x PNGs |
| `tools/aseprite/globe_frames.lua` | yes (preflight) | Throwaway sprite, scale 2 | Wrote sheet PNG + JSON (1 frame) |
| `tools/aseprite/icon_layers.lua` | yes (preflight) | Throwaway sprite | Wrote one 1024x1024 layer (x128) |
| `tools/aseprite/export_all.sh` | yes (preflight) | Whole repo | Runs; nothing to export (`art/themes.json` empty, no `.aseprite` sources yet) |
| `pixel-style` skill + style guide | yes | Read at orientation; rules copied into every stream brief | n/a |
| `pixel-art-studio` skill (`quality_check.py`) | yes (preflight) | Egg before still `spring_195x422_t007.3.png` | Score 100, "ship". Crashes on images under ~64 px (logged) |
| `pixel-art-sprites` skill | not yet | Required for the egg and moving-sprites streams (in their toolkit brief) | |
| `pixel-art` skill | not yet | Required for the egg, moving-sprites and NYC streams | |
| `map-raster` skill + `tools/mapgen` | yes | Baseline tests; geography stream loaded the skill and used mapgen as an independent rasteriser in `tools/checks/geo_mask.py --mapgen` on every flat level (shipped and official GeoJSON for NY, NYC, Baguio) | 31 passed; region sets equal on every level, per-place pixels correlate 0.998-1.000, nothing to fix |
| `theme-designer` skill (`/new-theme`) | not yet | Required for the Philippines, NYC and other-themes streams | |
| `tools/themes/check_distinct.py` | yes | Baseline per region (7 regions) and preflight | Baseline: no palettes in `palettes/` (nothing to compare); preflight test palette OK |
| `tools/themes/preview.py` | yes (preflight) | Test palette | Wrote a swatch sheet |
| `tools/qa/check_art.py` (+ hook) | yes | Baseline and preflight; the PostToolUse/Stop hook runs `run_art_checks.sh` | Exit 0, but `art/themes.json` is empty so it checks nothing yet (logged) |
| `tools/qa/fix_grid.sh` | yes (preflight) | The 4x throwaway export | Recovered the 8x8 grid, confidence high. No upscaled or AI references used in this run so far |
| `art-director` agent | not yet | Each stream's finished batch; the egg, icon and globe | |
| `pixel-art-style-reviewer` | not yet | Hero assets: egg, Sean and Krisha, icon, globe | |
| `pixel-art-animation-reviewer` | not yet | Hero assets | |
| `pixel-art-composition-reviewer` | not yet | Hero assets | |
| `pixel-art-interaction-reviewer` | not yet | Hero assets | |
| `cultural-reviewer` agent | not yet | All Philippines and Baguio art and themes | |

## Other tools used
| Tool | What for | Result |
|---|---|---|
| `tools/vt/run.py` (quick tier, `-j 4`) | Baseline | `{"fail": 1, "known": 50, "warn": 12, "skip": 119, "pass": 402}`; fail `motion.release.mnl.classic.desktop` |
| `tools/check_themes.py`, `pipeline/verify.py` | Baseline | themes failing 0; every level PASS |
| `tools/egg_strip.py` (new) | Egg before frames | `easter-egg/before/` |
| `tools/checks/geo_{names,mask,facts}.py` + `test_checks.py` (new, geography stream) | Every level against sourced lists; CI `.github/workflows/checks.yml` | All PASS after fixing 5 double-counted PH provinces, 29 M49 region rows, 3 capitals; 8/8 self-tests |
