# The bench Easter egg: art pass notes (2026-12-05)

Stream brief: `docs/art/reviews/2026-12-05/stream-brief.md`. Before: `before/`. After: `after/`.

## Setting: what Rainey Park is like, and sources

| Fact | Used for | Source |
|---|---|---|
| Rainey Park, Astoria, on the East River facing Roosevelt Island; about 8 acres; condemned for a park in 1904, sea wall finished 1912; named for Dr. Thomas Rainey, who pushed for the Blackwell's Island (Queensboro) Bridge | the view across the river (Roosevelt Island in front, Manhattan behind), the sea wall and railing | NYC Parks, Rainey Park history: https://www.nycgovparks.org/parks/Q048/history |
| Trees in the park include oaks, London planes and Callery pears | trees kept as small park trees, not a forest | NYC Parks history page (above) |
| A Queens East River greenway segment runs along the water (2013); a 2025 reconstruction (about $8.5M) widened the greenway and rebuilt playgrounds, a spray plaza and picnic areas | the paved esplanade path and pads in front of the bench | QNS, July 2025 reopening report: https://qns.com/ (Rainey Park reopening, 2025-07) |
| Okame cherries bloom all along the Rainey Park promenade; Kwanzan cherries on the lawns bloom later | spring version: cherry blossom is accurate; trees drawn as small ornamental cherries (made smaller this pass) | Mommy Poppins, best places to see cherry blossoms in NYC; Flushing Post (Okame and Kwanzan mix); QNS 2026 report on cherry blossoms in western Queens (Vernon Blvd) |
| NYC Parks benches along the waterfront are the World's Fair style (slats on cast-iron frames) | the bench: green slats, dark iron ends | Untapped Cities, on the World's Fair bench as the NYC Parks standard |
| Lighthouse at the north tip of Roosevelt Island, the Octagon dead ahead | marks in the view (already computed from map data in `tools/egg_view.py`) | docs/easter_egg.md section 1 |

## Likeness (from the private reference, looked at only; never copied)

- Krisha: long straight black hair, centre part (a light parting line on the crown from behind), winged eyeliner in profile, hoop earrings, black top with big cream polka dots (spring).
- Sean: very short sandy-blonde buzz cut (the skull's shape shows, ears visible), trimmed beard a little warmer than the hair, fair skin, light blue eyes, a small hoop earring, a blue/cream/rust plaid button-up (spring; muted so it does not shout); taller than her in every frame.
- Winter: the same bodies and heads; she wears a brown coat with a fur collar, he a quilted dark puffer with the plaid collar showing.

## Decisions

- The figures are hand-animated frames (`art/egg/couple-*.aseprite`, 90 frames since round 1, tags per motion) instead of code-posed sprites and an arm rig. The blocking pass was captured from the old code pose at 12 fps (the poses everyone had approved), then the idles and follow-through were drawn by hand: hair hem sway, breathing (one figure at a time), the turn's follow-through, the rest and end loops.
- No walk-in arrival: they are already seated when the picture opens (risky to add; an idea for later).
- Spring: her polka-dot top shows with no jacket over it, because the top is part of who she is in the reference. A cool April evening might call for a jacket; flagged for decision.
- Closing beat: his head tips to rest against hers at 17 s, then a slow idle.
- Tall layout: the cherries were made smaller and frame the couple rather than covering the sky.
- The couple frames have 52 colours (both figures and both versions' clothes), more than a 16-colour theme palette, so they are not registered in `art/themes.json`; the model sheets (15 colours each) are, with `palettes/egg-her.hex` and `palettes/egg-him.hex`.
- The generated module `web/js/gen/egg_figures.js` is about 815 KB (89 frames x 2 versions as text rows). It is precached by the service worker. A packed encoding in `png_to_sp.py` would shrink it; flagged.

## Round 1 fixes (after the art-director, animation, style, composition and interaction reviews)

- Frames: now 90 (lean eased with two in-betweens, the kiss split into touch / press / settle, the part redrawn as its own path, half-step breaths in the rest and end idles, her response in the nuzzle). Total story time unchanged (19.28 s); the end loop is 3.4 s.
- How they were made: a rule script in the session scratchpad composed the new frames from the existing hand-drawn ones (in-betweens from two neighbours, pattern re-laid along the form, hands kept above the seat, colours re-keyed), and they were brought into the `.aseprite` files through the Aseprite MCP (import as layers, copy, flatten), timed and tagged there and exported with `globe_frames.lua`. The `.aseprite` files stay the source of truth.
- New check: `egg_motion.py` fails when the seated bodies (frame rows 42 down) change more than 12% of their colours between consecutive frames outside a view change. The old settle frame 61 -> 62 scored 28% (spring) and 24% (snow); now the maximum is 5%.
- Scale: the bench and the two of them are drawn a little larger than life against the far shore (the bench 92 px wide where a true-scale bench at this distance would be narrower). Kept on purpose: they are the subject, and at 1x on a phone a true-scale couple would be a few pixels of hair. Not widened.
- Portrait: lowering the horizon (hy 0.64 -> 0.67) to shrink the bottom band left an empty sky over the cherries, and thinning the inner clumps exposed bare twigs in spring; both reverted. Flagged for a decision.
- The Octagon stays at its true bearing, right behind their heads; its tower and dome are now in the far grey so they no longer ring the heads.

## Round 2 fixes

- Frames: 91 (an in-between before settle 61). Story time unchanged (19.28 s): the 80 ms comes out of the hold at frame 70; part frames 33-36 are 60 ms each, so none is shorter than a 24 fps tick.
- Hair: her strands are staggered and 3-7 px long (no 4 px grid); hairA3 clusters on the crown and upper-left curve (about 5.5% of her hair); a hairA4 outline on her lower-left hair. His lit top-left arc is hairB2 in the back views only (in profile it would put his light hair on her side of the bench, which egg_test checks at the kiss). A third beard tone (beard3) under his jaw.
- The part tail (30-31) is redrawn from the original drawings with her leading. In the rest idle she breathes a beat after him.
- How: the same scratchpad rule script, now run over the round-1 export. The 91 frames were assembled into a scratch sprite with the Aseprite CLI (PNG sequence, no script) and copied into the sources with the Aseprite MCP (copy_layers_between_sprites), where durations and tags were set; exported with `globe_frames.lua`.
- Scene: see docs/easter_egg.md (boat, lamp pool and rims, tall-layout canopy values, ground shadow and leading lines, Octagon in the far grey, symmetric bench ends).
- Not done: the plaid dip over the shoulder, the 2 px fur collar, the shoulder steps, the rest arm 2 px lower, the chin gap in the kiss, the iron legs lit on the right in the spring backlight.
