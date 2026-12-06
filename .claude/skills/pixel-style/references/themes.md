# Defining a theme

Each geographic region (World, United States, New York, NYC, Philippines, Baguio, ...) has
**3-5 themes**, shared by all games in that region. Quality over quantity: three excellent,
clearly distinct, respectful themes beat five weak ones.

## Files per theme
- Theme doc: `docs/art/themes/<region>-<theme>.md`
- Palette: `palettes/<region>-<theme>.hex` (max 16 colours; credit in `palettes/CREDITS.md`)
- Art: `art/<region>/<theme>/` (`.aseprite` sources + exports)
- Mapping: entry in `art/themes.json`: `"art/<region>/<theme>/**/*.png": "palettes/<region>-<theme>.hex"`

Naming: lowercase kebab-case, e.g. `philippines-banaue-terraces`, `nyc-subway-tile`.

## Theme doc template

```markdown
# <Region> - <Theme name>

- **Region:** <region slug>   **Palette:** palettes/<region>-<theme>.hex (<n> colours)
- **Motif:** what the player sees (map fill, borders, background, accents, globe/badge treatment).
- **Why it is special to this place:** 2-4 sentences, specific (a named place, craft, season,
  landscape, festival, food), not a generic mood.
- **Source(s):** at least one cited source per motif (URL, book, museum, tourism board,
  local org). Note who made the thing being referenced, if anyone.
- **Personal link (optional):** why it matters to Krisha, if relevant.
- **Distinctness vs siblings:** table of each sibling theme's dominant hue + value range and how
  this one differs; result of the colour-blind check.
- **Do-not list for this theme:** specific things to avoid.
- **Review log:** human reviewer from the place (name/role) + date; cultural-reviewer verdict + date
  only if the user asked for one.
```

## Distinctness check (vs sibling themes in the same region)
- Differ in **dominant hue AND value** (light vs dark overall), not hue alone.
- Compare palettes side by side, in greyscale, and under protanopia, deuteranopia and
  tritanopia simulation. Regions within one theme must stay distinguishable (borders + value),
  and the selected-state palette swap must be obvious under each simulation.
- If two themes could be confused at a thumbnail glance, cut or rework one.

## Cultural do-not rules
- No sacred or religious imagery used as decoration (deities, altars, ritual objects,
  religious garments, burial or ritual sites as pattern). Places of worship only as accurate,
  respectful landmarks, if at all.
- No flags as costume or wallpaper; national/state flags only where factually meaningful.
- No ethnic caricature, no people-as-props, no "native" costume stereotypes.
- Indigenous textiles and patterns (e.g. Cordillera weaving) are cultural property: do not copy
  specific designs as decoration; reference only with a source and community-appropriate context,
  and prefer landscape, architecture, food, flora, seasons and everyday life motifs.
- Philippines and Baguio themes must be **specific**: name the island, province, city, landmark,
  festival or craft. No generic "tropical" (palm + beach + sunset) treatments.
- Avoid poverty or disaster imagery, colonial nostalgia, and exoticising language in theme docs.
- The `cultural-reviewer` subagent runs only when the user explicitly asks for it; these rules
  apply regardless. Recommend that a person from that place reviews each theme before release.
