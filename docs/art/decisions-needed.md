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
