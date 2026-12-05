---
name: pixel-style
description: Use any time you create, edit, review or export pixel art, palettes, themes, icons, the globe, or region map art for Krisha Mapper (iOS app or web). Covers the art workflow, native sizes, export rules, theme definition and the review gates.
---

# Pixel style (Krisha Mapper)

The human-readable art bible is `docs/art/style-guide.md`. This skill is the
working checklist. Read the reference that matches your task before touching pixels.

## Workflow

1. **Pick the theme palette.** Every asset belongs to a region theme
   (`docs/art/themes/<region>-<theme>.md`) with a palette `palettes/<region>-<theme>.hex`
   (max 16 colours). No theme doc yet? Write it first (see `references/themes.md`).
   Never introduce a colour that is not in the palette.
2. **Draw in Aseprite at native size** (`/Applications/Aseprite.app/Contents/MacOS/aseprite`).
   The `.aseprite` file is the source of truth; save it under `art/<region>/<theme>/`.
   Sizes: `references/sizes-and-export.md`. Region map art is NOT drawn by hand: it comes
   from the deterministic GeoJSON-to-pixel pipeline (`pipeline/`) together with its ID mask.
3. **Export only via `tools/aseprite/*.lua`** (batch mode, `aseprite -b --script ...`).
   Integer scale factors only. Never hand-edit or re-save an exported PNG.
4. **Run QA:** `python3 tools/qa/check_art.py` (palette conformance via `art/themes.json`,
   no partial alpha, sizes, integer scaling). Fix the source, re-export, re-run.
5. **Review:** run the `art-director` subagent on the asset; it must return PASS
   (HOLD = fix and re-run). Run the `cultural-reviewer` subagent only when the user explicitly
   asks for a cultural review, never automatically. Always follow the cultural do-not rules in
   `references/themes.md`, and recommend that a person from the place reviews each theme
   before release.

## Always

- Nearest-neighbour everywhere; no smoothing, no fractional scaling.
- No partial alpha: each pixel is fully opaque or fully transparent.
- Selected / hover / correct / wrong states are palette swaps, not new art or overlays with alpha.
- Check readability at 1x before zooming in.
- Sibling themes of a region must differ clearly in hue AND value.

## References

- `references/fundamentals.md` - shading ramps, outlines, clusters, dithering, AA.
- `references/sizes-and-export.md` - native sizes, app icon, globe frames, renderer settings.
- `references/themes.md` - theme docs, palettes, distinctness and cultural do-not rules.
- `docs/art/style-guide.md` - full art bible.
- `palettes/README.md`, `art/README.md` - file formats and the PNG-to-palette mapping.
