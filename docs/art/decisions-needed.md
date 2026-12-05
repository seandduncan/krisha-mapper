# Decisions needed

Items the 2026-12-05 art pass could not settle on its own. Each: what, why, options, recommendation.

## 1. The art tooling is not committed
**What:** `CLAUDE.md`, `.claude/`, `.mcp.json`, `art/`, `palettes/`, `docs/art/style-guide.md`, `tools/{aseprite,mapgen,qa,themes}` and the two new workflows were uncommitted in the checkout when this run started.
**Why:** the run leaves uncommitted work it did not make alone, so it committed only its own new files.
**Options:** commit them as they are; or keep them local.
**Recommendation:** review and commit them, so CI runs `check_art.py` and `check_distinct.py`.

## 2. Aseprite as source of truth vs art drawn in code
**What:** the project rules say `.aseprite` files are the source of truth, but every existing piece of art (scenes, sprites, egg, globe) is drawn in code and tested from the scene's own item list (`tools/vt`).
**Why:** moving it all into Aseprite would be a rewrite of the engine's art (a refactor, out of scope).
**Options:** (a) keep code as the source of truth for procedural art and use Aseprite for new bitmap art (icon, glyphs); (b) port the art to Aseprite over time.
**Recommendation:** (a), and say so in the style guide. This run exported every theme palette to `palettes/` so the palette tools apply.

## 3. Toolkit: "Aseprite for all drawing" vs art drawn in code
**What:** the Toolkit says all drawing goes through the `aseprite` MCP and every export through `tools/aseprite/*.lua`, but the game's art is drawn in code at runtime.
**Why:** porting the renderers to bitmaps is a rewrite (out of scope), and the egg and the scenes are computed per frame and per screen size.
**What this run does:** sprites and small motifs are drawn in `.aseprite` files, exported through the Lua scripts and ported into the code's sprite rows, with a check that the code still matches the export (`tools/aseprite/png_to_sp.py`). Runtime scenes (the egg, skies, globe) are captured into `.aseprite` review files for onion skins and frame comparisons. See `docs/art/reviews/2026-12-05/toolkit-brief.md`.
**Decided by Sean (mid-run):** characters (hand-animated), iconic landmarks, and the UI panels, buttons and font are Aseprite-sourced through `png_to_sp.py` into generated code; maps, globe, weather, light, the egg's environment and everything else stay procedural. Documented in the style guide and `CLAUDE.md`. Resolved.

## 4. `pixel-art-studio/scripts/quality_check.py` crashes on small images
**What:** `ValueError: high <= 0` in `detect_block_size` for images under about 64 px (an 8x8 and a 32x32 test).
**Why:** it samples blocks without guarding small sizes. It's third-party, audited code (`tools/vendor/AUDIT.md`), so this run doesn't patch it.
**Workaround:** run it on the 4x export.
**Recommendation:** add a size guard upstream or in a local patch recorded in `AUDIT.md`.

## 5. `art/themes.json` is empty
**What:** `check_art.py` and `export_all.sh` have nothing to check or export until PNGs are registered.
**What this run does:** streams register their exports; the lead merges them into one manifest.
**Recommendation:** commit the manifest together with the art tooling (item 1).

## 6. Palestine's capital on its card
**What:** the card shows "Ramallah" (de facto seat); the State of Palestine proclaims East Jerusalem.
**Why left:** it touches the owner's no-Israel decision, which this run must not change.
**Options:** keep Ramallah; "East Jerusalem (proclaimed)"; both.
**Recommendation:** "East Jerusalem (proclaimed), Ramallah (administrative)".

## 7. Two historic districts not in the live LPC list
**What:** the live LPC API lists 157 districts, our data 159: LP-02692 Beverley Square West and LP-02693 Ditmas Park West (both designated in our copy).
**Recommendation:** keep them; check them against the LPC map before release.
