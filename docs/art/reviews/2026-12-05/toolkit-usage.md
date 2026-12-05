# Toolkit usage: art pass 2026-12-05

One row per tool: used? what for (assets, files), result. Updated as the run goes; "not yet" = not used so far.

| Tool | Used | What for | Result |
|---|---|---|---|
| `aseprite` MCP | yes | Preflight; NYC landmarks drawn at native size (`art/nyc/landmarks/*.aseprite`, `draw_rows`, `lint_sprite`, `get_color_stats`); app icon (`art/app/icon/*.aseprite`, `read_rows`/`draw_rows`/`lint_sprite`); globe review capture (`art/globe/globe.aseprite`, `compare_frames`); scratchpad drafts for 5 moving sprites and the parol (`render_onion_skin`, `compare_frames`, `lint_sprite`; not committed, per the scope rule); egg figures (in progress) | Landmarks: 0 detached pieces, 11 colours; icon 15 colours; parol draft 1 piece, 0 orphans |
| `tools/aseprite/export_theme.lua` | yes | NYC landmarks (1x and @4x, `nyc_landmarks.hex`); icon 1x and @4x; parol draft | Exports OK; `check_skyline.py` matches code to exports pixel for pixel |
| `tools/aseprite/globe_frames.lua` | yes | Globe review strip (`docs/art/reviews/2026-12-05/themes/globe-spin-strip.png`) | 16 frames; animation reviewer: not a closed loop, recapture in fix round 1 |
| `tools/aseprite/icon_layers.lua` | yes | App icon 1024 px Icon Composer layers (`art/app/icon/layers/`), via `tools/aseprite/export_icon.sh` (+ new `icon_sizes.lua` for opaque, padded web/iOS sizes) | Re-export leaves git clean |
| `tools/aseprite/export_all.sh` | yes (preflight) | Whole repo | Runs; to re-run at the end now that `art/themes.json` has entries |
| `pixel-style` skill + style guide | yes | Read at orientation; rules copied into every stream brief | n/a |
| `pixel-art-studio` skill (`quality_check.py`) | yes | Egg before still; NYC landmarks @4x (5); icon @4x and icon-32@4x; parol draft @4x | 100 ship; landmarks 100 ship; icon 90 ship; parol 50 (false-positive pillow shading on the lantern glow). Crashes under ~64 px (logged) |
| `pixel-art-sprites` skill | yes | Moving-sprites stream (5 redraws); egg stream | loaded and followed |
| `pixel-art` skill | yes | Moving sprites, NYC, World/US/NY themes, egg | loaded and followed |
| `map-raster` skill + `tools/mapgen` | yes | Baseline tests; geography stream loaded the skill and used mapgen as an independent rasteriser in `tools/checks/geo_mask.py --mapgen` on every flat level (shipped and official GeoJSON for NY, NYC, Baguio) | 31 passed; region sets equal on every level, per-place pixels correlate 0.998-1.000, nothing to fix |
| `theme-designer` skill (`/new-theme`) | yes | Revise flow for NYC (4), World/US/NY (5 revised, 9 docs), Philippines/Manila/Baguio (10 docs) | 23 theme docs with sources and do-not lists |
| `tools/themes/check_distinct.py` | yes | All 7 regions on the exported palettes (`palettes/`, `tools/themes/export_palettes.py`) | Exit 0 everywhere; warnings: world 5, united-states 6, new-york 9, nyc 7, philippines 2, metro-manila 3, baguio 21 (mostly its unused ocean role) |
| `tools/themes/preview.py` | yes | Sibling sheets for all 7 regions and every revised theme | `docs/art/reviews/2026-12-05/{nyc,themes,philippines/previews}/` |
| `tools/qa/check_art.py` (+ hook) | yes | Landmarks and icon exports via `art/themes.json`; the hook ran on every tool call | `--strict`: OK, 18 PNGs |
| `tools/qa/fix_grid.sh` | yes (preflight) | The 4x throwaway export | Recovered the 8x8 grid, confidence high. No upscaled or AI references used in this run so far |
| `art-director` agent | yes | Every batch and hero asset: moving sprites (PASS r2), NYC (HOLD then PASS), UI frame (HOLD, fixed by the lead), World/US/NY themes and classic palettes (PASS r2), fireworks (PASS r3), icon (PASS r3), globe (PASS r3), Philippines (HOLD r1, r2, PASS r3), Easter egg (HOLD r1; later rounds in `easter-egg/`) | `hero/`, `philippines/final.md`, `easter-egg/round*/` |
| `pixel-art-style-reviewer` | yes | Icon, globe, Easter egg | icon 81 then 86; globe REJECT 48 then PASS 82; egg NEEDS_WORK 69 (r1) |
| `pixel-art-animation-reviewer` | yes | Globe, Easter egg (icon is static, N/A) | globe 73 then PASS 88; egg NEEDS_WORK 78 (r1) |
| `pixel-art-composition-reviewer` | yes | Icon, globe, Easter egg | icon 80 then 86; globe 74 then PASS 85; egg NEEDS_WORK 76 (r1) |
| `pixel-art-interaction-reviewer` | yes | Icon, globe, Easter egg | icon 89 then 93; globe 84 then 83; egg PASS 81 (r1) |
| `cultural-reviewer` agent | yes | All 10 Philippines, Metro Manila and Baguio themes, art and sprites | HOLD on 4 themes (flag emblem as scenery, unsourced claims), then PASS on all 10 (`philippines/cultural-round2.md`) |

## Other tools used
| Tool | What for | Result |
|---|---|---|
| `tools/vt/run.py` (quick tier, `-j 4`) | Baseline | `{"fail": 1, "known": 50, "warn": 12, "skip": 119, "pass": 402}`; fail `motion.release.mnl.classic.desktop` |
| `tools/check_themes.py`, `pipeline/verify.py` | Baseline | themes failing 0; every level PASS |
| `tools/egg_strip.py` (new) | Egg before frames | `easter-egg/before/` |
| `tools/checks/geo_{names,mask,facts}.py` + `test_checks.py` (new, geography stream) | Every level against sourced lists; CI `.github/workflows/checks.yml` | All PASS after fixing 5 double-counted PH provinces, 29 M49 region rows, 3 capitals; 8/8 self-tests |
| `tools/aseprite/png_to_sp.py` (new, moving-sprites stream) | Generated sprite modules from Aseprite exports, `--check` in CI (`.github/workflows/sprites.yml`) | selftest ok; `--check` exit 0 (landmarks being moved onto it) |
| `tools/vt` `sprites.path` (new) | Whole-pixel, smooth, correctly facing movers at 120 Hz steps | PASS on every game and theme; caught the sail-facing bug |
| `tools/check_skyline.py` (new) | NYC landmarks in code vs their Aseprite exports | PASS |
| `tools/themes/export_palettes.py` (new) | Every theme palette to `palettes/` + roles, `--check` | 23 themes, 0 stale, 0 orphan |
| `tools/aseprite/png_to_sp.py` (Easter egg, NYC) | The couple (89 frames x 2 moods) and 5 NYC landmarks now come only from generated modules; 7 sprites | `--check`: 0 problems |
| `tools/checks/egg_motion.py` (new) | Easter egg frames vs exports, timeline, planted, pops, height, heads across moods | 43/43 |
| `tools/checks/globe_colours.py` (new) | Home globe colours per frame, rim and heart included | classic 16/16 |
| `tools/vt` `motion.align` (new) | Art and tap mask stay aligned after drag, fling, zoom and rotate | PASS |
| `tools/vt/glyphs.py` (new) | Font coverage of every string | exit 1 (missing glyphs; decision 19) |
| `tools/vt/shots.py` (new) | The device screenshot set | `devices/`, `ui/round2/` |
| Aseprite UI frame (`art/ui/frame.aseprite`) | The 9-slice mask for all UI | 1 colour, lint clean |
