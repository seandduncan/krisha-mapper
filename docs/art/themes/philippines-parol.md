# Philippines - Parol Season

- **Region:** philippines   **Palette:** palettes/philippines-parol.hex (16 colours, from `themes.js` phi/parol)
- **Games:** phi, php. Scene `parol` in `art.js` ("Philippines: Parol Season").
- **Motif:** a deep indigo night sea with starlight shimmering on the water, and up to four parols hanging over open
  water: a five-pointed star inside a round frame (its tips touch the hoop), a lit pale centre, two long 1 px tails (the
  buntot, 18 px) that splay a little and flutter out of step and end in a pale fringe, a short dim cord with a hook.
  Every pixel is opaque: no glow ring, no half-alpha fringe. Each lantern slowly changes colour (orange, red, blue, pink, green) with a
  300 ms cross-fade, like the electric lanterns of San Fernando. Lanterns keep clear of every place label.
- **Art source:** drawn in code: `PAROL_ROWS` in `art.js` (21 x 21: frame, star outline, fill, lit centre; the
  colours are roles there: the lantern's dark, its colour, the lit centre). Drafted and checked at native size in the
  aseprite MCP as a scratchpad only; not an Aseprite-sourced asset (per Sean, only characters, iconic landmarks and the UI
  are).
- **Why it is special to this place:** the Philippine Christmas season is one of the longest in the world (it starts
  with the "ber months" in September), and the parol, the star lantern hung in windows and over streets, is its
  symbol across the country. The five-pointed bamboo parol is credited by oral accounts to Francisco Estanislao of Santa Lucia, San
  Fernando, Pampanga (1908), and San Fernando's Giant Lantern Festival (Ligligan Parul, mid-December) made the lit,
  colour-changing lantern famous.

## Sources
- "Parol", Wikipedia <https://en.wikipedia.org/wiki/Parol> (the star lantern, its bamboo frame and tails; a symbol of
  the Christmas season, recalling the Star of Bethlehem).
- "Giant Lantern Festival", Wikipedia <https://en.wikipedia.org/wiki/Giant_Lantern_Festival> (Ligligan Parul, City of
  San Fernando, mid-December).
- "Parol lantern making tradition", Inquirer Lifestyle <https://lifestyle.inquirer.net/1897/parol-lantern-making-tradition/>
  (Francisco Estanislao, 1908, bamboo and coco cloth).
- "Barangay Bulaon wins 117th Giant Lantern Festival", GMA Regional TV
  <https://www.gmanetwork.com/regionaltv/community/111947/barangay-bulaon-wins-117th-giant-lantern-festival-in-pampanga/story>.

## Distinctness vs siblings (check_distinct.py, 2026-12-05)
| Pair | dE00 normal | protan | deutan | tritan | d hue | d L* | Result |
|---|---|---|---|---|---|---|---|
| parol / classic | 23.0 | 20.9 | 19.7 | 18.0 | 70 | 27.2 | ok |
| parol / habagat | 19.6 | 16.0 | 15.5 | 17.1 | 84 | 12.2 | ok |

No warnings. The only dark-sea theme of the region (dominant L* 48 vs 60 and 75). `tools/check_themes.py`: pass on
phi and php; tools/vt `map.colours.phi.parol.*`: pass after this pass's "Show me" change.

## Do-not list
- The parol is a Christian Christmas symbol: no Nativity figures, angels, crosses, churches or Santo Niño; lanterns only.
  It is one theme among several; the Philippines is home to many faiths (the Muslim communities of Mindanao among
  them), and nothing here suggests otherwise.
- No flags, no text on the lanterns, no lantern on land or on a place label.
- Do not copy a specific festival lantern's design (each is a barangay's work).

## Review log
- 2026-12-05 art pass: lantern body redrawn by hand at native size (drafted in the aseprite MCP) (a cleaner circle with even steps; the star a
  pixel larger, its five tips touching the frame as on a real parol; legs drawn as clean 2 px strokes instead of the
  procedural polygon). `lint_sprite`: 1 piece, no lone or orphan pixels; `get_color_stats`: 3 colours;
  `check_art.py` on the draft export: OK. `pixel-art-studio` quality_check flags "pillow shading": the pale centre is the lantern's own
  light, so it stays.
- 2026-12-05 art pass: "Show me" colour (rev) moved from (150,140,170) to (144,120,152): the silver selection
  outline was 21.0 from it (17.2 under colour-blind simulation), the last reason for the known issue
  `map.colours.phi.*`, now removed.
- 2026-12-05 fix round 1 (art-director and cultural-reviewer HOLD): the leg outlines closed (row 16), spokes from the
  side tips to the hoop (row 8) so all five tips touch the frame, the scattered 14 % "soft glow" ring removed, the
  tails redrawn at full alpha and lengthened from 10 to 18 px with a thin pale end (they read as streamers, not legs),
  the string an opaque dim cord. Shots: `docs/art/reviews/2026-12-05/philippines/round2/phi-parol-*`.
- Recommended before release: a reviewer from the Philippines (Pampanga ideally) reviews this theme.
- art-director / cultural-reviewer: to be run by the lead.
