# Palettes

- Format: `.hex`, one colour per line as `RRGGBB` (no `#`, no alpha), the same format Lospec exports.
- Name: `<region>-<theme>.hex`, lowercase kebab-case, matching `docs/art/themes/<region>-<theme>.md`.
- Max 16 colours per theme palette. Order dark to light within each ramp.
- Source: a palette from Lospec (https://lospec.com/palette-list) or a custom one. Record every
  palette in `CREDITS.md` (Lospec: slug, author, URL; custom: who made it and from what reference).
  Check the Lospec entry's terms before use; modified palettes say "modified from <slug>".
- Roles sidecar: `<region>-<theme>.roles.json` maps each role (`ocean`, `land`, `border`,
  `context_land`, `selected`, `found`, `ui_text`, `ui_bg`, `accents` list, plus optional extras)
  to a colour of the `.hex`. It is covered by the palette's row in `CREDITS.md`. Used by
  `tools/themes/check_distinct.py` (distinctness, value and colour-blind checks) and
  `tools/themes/preview.py`; see the `theme-designer` skill.
- Which PNGs must use which palette is defined in `art/themes.json` and enforced by
  `tools/qa/check_art.py`.
