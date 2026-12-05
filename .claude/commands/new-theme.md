---
description: Design a new visual theme for a region (research, theme doc, palette, checks, preview, art review)
argument-hint: <region> <idea>
---

Use the `theme-designer` skill (`.claude/skills/theme-designer/SKILL.md`) in **create** mode.

Arguments: `$ARGUMENTS`
- First word = region slug (e.g. `philippines`, `baguio`, `nyc`, `world`).
- The rest = the theme idea, in the user's words.

If the region or the idea is missing, ask for it before doing anything else. Then follow the
skill's workflow in order: gather the idea (list the region's existing themes), research and
cite what makes it special, draft `docs/art/themes/<region>-<theme>.md` from the template in
`.claude/skills/pixel-style/references/themes.md`, build `palettes/<region>-<theme>.hex` plus
`palettes/<region>-<theme>.roles.json`, register in `art/themes.json` and
`palettes/CREDITS.md`, run `python3 tools/themes/check_distinct.py <region> --theme <theme>
--markdown`, render `python3 tools/themes/preview.py <region> <theme>`, and run the
`art-director` subagent. Do not run the `cultural-reviewer` subagent unless the user asks
for it; mention that they can.

Confirm the theme slug with the user before writing files, and stop to ask whenever the idea
conflicts with the cultural do-not rules.
