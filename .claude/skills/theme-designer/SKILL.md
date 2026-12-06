---
name: theme-designer
description: Use when the user wants to create, revise or compare a visual theme for a region of Krisha Mapper (World, United States, New York, NYC, Philippines, Baguio, ...). Covers researching what makes the place special, the theme doc, the 16-colour palette with roles, registration, the sibling distinctness check, the preview sheet and art-director review.
---

# Theme designer (Krisha Mapper)

A theme is a look for one region, shared by all of that region's games, tied to something
genuinely special about the place. Each region has **3-5 themes**; quality over quantity.
This skill is the workflow for making one. The rules it applies live in:

- `docs/art/style-guide.md` (art bible) and the `pixel-style` skill
  (`.claude/skills/pixel-style/SKILL.md`) - follow both for any pixel work.
- `.claude/skills/pixel-style/references/themes.md` - theme doc template, distinctness rules,
  cultural do-not rules. **Read it before step 3.**
- `.claude/skills/pixel-style/references/fundamentals.md` - ramps, hue shifting, value spread.
- `palettes/README.md`, `palettes/CREDITS.md`, `art/README.md` - file formats and registration.

Naming: lowercase kebab-case. `<region>` is the region slug (`world`, `united-states`,
`new-york`, `nyc`, `philippines`, `baguio`, ...); `<theme>` names the motif
(`banaue-terraces`, `subway-tile`). Files are always `<region>-<theme>.*`.

## Modes

- **Create** - run every step below.
- **Revise** - read the existing theme doc, palette and roles; change only what was asked;
  re-run steps 6-8 and add a line to the doc's review log saying what changed.
- **Compare** - steps 6 and 7 only (`check_distinct.py <region> --markdown` and
  `preview.py <region> --compare`), then summarise which siblings are too close and why.

## Workflow (create)

### 1. Gather the idea
Get from the user: region, the thing the theme is about, and (optional) why it matters to
Krisha. List the region's existing themes first (`ls palettes/<region>-*.hex
docs/art/themes/<region>-*.md`) and say how the idea differs from them. If the region already
has 5 themes, say so and ask which one this replaces. If the idea is generic ("tropical",
"sunset", "retro"), ask for something specific: a named place, landscape, craft, season,
festival, food, architecture or everyday-life detail.

### 2. Research what makes it special, with sources
- Ask the user what they know and whether they have sources. If web tools are available,
  look for primary or local sources (tourism boards, museums, local government, local
  organisations, reputable references). Never invent a source; mark anything unverified as
  "unverified" in the doc.
- Note who made the thing being referenced (a community, an architect, a craft tradition).
- Check the idea against the cultural do-not rules in `themes.md` (sacred imagery as
  decoration, flags as costume, caricature, copied indigenous textile designs, generic
  tropical, poverty/disaster imagery, colonial nostalgia). If it conflicts, stop and propose
  an alternative angle (landscape, architecture, flora, food, seasons) to the user.
- Collect colour references from the sources (describe them in words; do not copy artwork).

### 3. Draft the theme doc
Create `docs/art/themes/<region>-<theme>.md` from the **Theme doc template in
`themes.md`**, field for field. Keep `- **Region:** <region>` exactly in that form:
`tools/themes/check_distinct.py` reads it to tell `new-york` from `new-york-city`.
Leave "Distinctness vs siblings" and "Review log" as TODO until steps 6-8.

### 4. Build the palette and its roles
Write `palettes/<region>-<theme>.hex` (format in `palettes/README.md`: one `RRGGBB` per line,
no `#`, dark to light within each ramp, **max 16 colours**, fewer is better) and the roles
sidecar `palettes/<region>-<theme>.roles.json`:

```json
{
  "_comment": "EXAMPLE ONLY - values are placeholders, not a real theme",
  "ocean": "1F3050", "land": "6E8250", "border": "141B2E", "context_land": "3F6E8C",
  "selected": "F2B84B", "found": "9AAE6E", "ui_text": "E8E2C4", "ui_bg": "141B2E",
  "accents": ["E2683C", "7FD1C4"]
}
```

| Role | Meaning |
|---|---|
| `ocean` | water fill (the largest area on most maps) |
| `land` | fill of playable regions |
| `border` | region borders and coastline (pipeline-drawn data lines) |
| `context_land` | land outside the played region (neighbours), quieter than `land` |
| `selected` | palette swap for the selected/hover region; must pop under every simulation |
| `found` | palette swap for regions already answered |
| `ui_text`, `ui_bg` | HUD text and its background (aim for >= 4.5:1 contrast) |
| `accents` | 1-3 motif colours (markers, badges, the theme's signature detail) |

Extra roles (`ocean_shadow`, `land_highlight`, `wrong`, ...) are allowed; every role colour
must be in the `.hex`. Roles may share a colour (e.g. `border` = `ui_bg`).

Building it:
- Start from the researched colours. Build each material as a 3-5 step ramp with hue shift
  (shadows cooler, highlights warmer, ~10-20 degrees per step) per `fundamentals.md`; share
  darks and highlights between ramps to save slots.
- Budget roughly: ocean 2-3, land 3, context land 1-2, border/UI dark 1, UI light 1,
  selected 1, found 1, accents 2-3.
- Make land vs ocean and border vs land differ clearly in **value**, not just hue.
- Prefer a Lospec palette when one fits (record slug, author, URL; "modified from <slug>"
  if changed) or a custom one (record who made it and from what reference).

### 5. Register it
- `art/themes.json`: add `"art/<region>/<theme>/**/*.png": "palettes/<region>-<theme>.hex"`
  (keep the file valid JSON; see `art/README.md`).
- `palettes/CREDITS.md`: add a row for the `.hex` (the `.roles.json` sidecar is covered by it).

### 6. Check distinctness and readability
```sh
python3 tools/themes/check_distinct.py <region> --theme <theme> --markdown
```
It validates every palette of the region (hex syntax, <= 16 colours, roles), measures value
contrast (L*) between land / ocean / border / selected / context land, UI text contrast,
role pairs that collapse under protanopia / deuteranopia / tritanopia, and CIEDE2000
distance, hue and value differences against each sibling. Exit 2 = hard failure: fix the
palette and re-run. Warnings: fix them or justify each one in the theme doc. Paste the
`--markdown` table into "Distinctness vs siblings". A region with fewer than 3 themes
produces a reminder warning; that is expected while building.

### 7. Preview
```sh
python3 tools/themes/preview.py <region> <theme>           # docs/art/themes/previews/<region>-<theme>.png
python3 tools/themes/preview.py <region> --compare         # docs/art/themes/previews/<region>-siblings.png
```
(Use `uv run --with pillow python ...` if Pillow is missing.) Look at the PNG yourself (Read
it) and show it to the user. Check at the 1x feel: are regions, borders and the selected
region obvious in normal, greyscale and the three simulations? Are siblings clearly
different at a glance? Previews are review aids, not game art: never ship or export them.

### 8. Review
- Run the `art-director` subagent on the palette, roles and preview (and on any exported art
  under `art/<region>/<theme>/` once it exists). It returns PASS / HOLD / REJECT; fix HOLD
  items and re-run until PASS. For palette-only work, tell it the preview is a review sheet,
  not pipeline art.
- The `cultural-reviewer` subagent is opt-in: run it only when the user explicitly asks
  for it. Tell the user they can ask for one.
- Fill the theme doc's review log (art-director verdict + date). Before release a person from
  the place still reviews the theme (style guide review gates).

### 9. Report to the user
Files created or changed, the check result (failures/warnings and how each was handled),
the preview path, the art-director verdict, and open questions (unverified sources, who the
human reviewer from the place could be).

## Never
- Add a colour outside the palette, or more than 16 colours.
- Ship a theme that fails `check_distinct.py`, or whose siblings could be confused at a
  thumbnail glance (cut or rework one).
- Use sacred imagery, flags, caricature, or copied indigenous designs as decoration;
  "generic tropical" for the Philippines or Baguio.
- Hand-edit exported PNGs; art goes through Aseprite and `tools/aseprite/*.lua` (pixel-style).
