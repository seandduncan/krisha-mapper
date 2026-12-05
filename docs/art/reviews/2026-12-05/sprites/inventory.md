# Moving sprites: inventory (2026-12-05)

Every sprite that moves, flies, bobs or flaps, per game and theme. All are hand-written `SP` rows in `web/js/art.js`
(the satellite in `web/js/scene.js`); they stay code, not Aseprite sources (Sean's scope decision of 2026-12-05).
Kinds are the framework's (`docs/background_framework.md` 4.3). Sizes are native pixels (w x h, frames).
"Changed" points at the before/after closeup in this folder. Motion is checked by `sprites.path` (below).

| id | game / theme | kind | size | what it is | where and how it moves | source (place-specific) | changed |
|---|---|---|---|---|---|---|---|
| `satellite` (`SAT`) | world, home: classic | flier (sky, screen path) | 9x5 | a satellite with two solar wings, a blinking light | an ellipse round the disc (1.32 R x 0.3 R, tilted 24 degrees), period 33 s; hidden by the disc behind it | generic | no |
| `schooner` | usa classic (Road Atlas) | mover (globe, lon/lat) | 11x9 | an engraved two-masted schooner | drifts 3 px either way in the Gulf of Mexico (period 57 s), bobs 1 px, wake behind | generic (atlas cartouche) | no |
| `biplane` | usc classic | flier (globe, over everything) | 10x5, 2 frames (propeller) | an airmail biplane: two wings, struts, tail, propeller | loops a 16 x 5 px ellipse over the Gulf (16 s), dashed trail; mirrored only at the ends of the loop | US Air Mail biplanes (Curtiss JN-4H, 1918): https://en.wikipedia.org/wiki/Airmail_in_the_United_States | yes: `biplane-before-after.png` |
| `goose0-6` | ny classic | flier (sky, screen path) | 5x3, 2 frames | Canada geese in a V | a skein crosses the screen south-west every 26 s (9 s crossing), wings flap 260 ms | Atlantic Flyway autumn migration: https://en.wikipedia.org/wiki/Canada_goose | no |
| `leaf0-5` | ny classic | prop + wob | 7x7, 2 frames | a maple leaf (3 autumn colours) | drifts in a small loop (3 x 1.5 px) on the Lakes, Champlain and the Sound; turns over every 2.3 s (no facing) | generic | no |
| `laker` | ny classic | mover (map route) | 16x5 | a Great Lakes freighter: pilothouse forward, long hold, engine house and funnel aft | across Lake Ontario (-79.1 to -76.4) and back, 120 s, from the zoom at which the whole route fits | lakers' forward pilothouse and aft engine house: https://en.wikipedia.org/wiki/Lake_freighter | yes: `laker-before-after.png` (was 11x5 with the funnel at the bow) |
| `sloop` | ny classic | mover (map route) | 9x8 | a Hudson River sloop: mast well forward, gaff mainsail, jib | off the south shore of Long Island, 90 s out and back, bobs 1 px | gaff-rigged, single mast forward: https://en.wikipedia.org/wiki/Hudson_River_sloop | yes: `sloop-before-after.png` (was a single triangle sail) |
| `sail0-5` | ny summer | prop + wob | 5x7 | small sailboats | small loops (4 x 1.5 px) on Lakes Ontario and Erie | generic | motion fixed (see below) |
| `bird0-1` | ny summer | flier (sky) | 5x2, 2 frames | gulls | screen path right to left | generic | no |
| `ferry` | nyc, nysub, nyhd: classic and Harbor Day | mover (map route) | 13x7 | the Staten Island Ferry: orange from the waterline up, a pilothouse at each end, mast amidships | Whitehall Terminal to St. George Terminal and back, 36 s (eased, 4.7 s at each slip), wake while under way; from zoom 2^14 | orange livery, Whitehall-St. George route, double-ended: https://en.wikipedia.org/wiki/Staten_Island_Ferry | yes: `ferry-before-after.png` (was a white superstructure; one row wider than its box) |
| `gull0-2` | nyc/nysub/nyhd Harbor Day | flier (map path) | 5x2, 2 frames | gulls circling | 3 px circles over open harbour water (Upper Bay, Lower Bay, Jamaica Bay...), 15-35 s | generic | no |
| `bangka` | phi classic | mover (lane) | 14x10 | a paraw-style bangka: painted hull with upswept bow and stern, bamboo outrigger float (katig) at the waterline, tall sail with a red foot | sails a lane of open sea end to end and back at 9 px/s, wake behind | Philippine double-outrigger bangka and the paraw sailing bangka: https://en.wikipedia.org/wiki/Banca_(boat), https://en.wikipedia.org/wiki/Paraw | yes: `bangka-before-after.png` (was a red-yellow-blue striped sail, flag colours, and floats like table legs) |
| `turtle` | phi classic | mover (lane) + time fade | 5x5, 2 frames | a pawikan (green sea turtle) from above | surfaces 30 s of every 60 s (1 s fade in and out), paddles across a lane | sea turtles of Philippine waters: https://en.wikipedia.org/wiki/Green_sea_turtle | no |
| `fish0-2` | phi classic | mover (extras) | 5 px school | fish schools | circle a spot of deep water (8-16 px, 13-17 s) | generic | no |
| `vinta` | phi classic | prop + bob | 11x9 | a vinta with its striped sail | rides at anchor in the Sulu Sea (121.5 E, 6.5 N), bobs 1 px | Sama-Bajau vinta of Zamboanga and Sulu, vertical colour bands: https://en.wikipedia.org/wiki/Vinta | no |
| `bird0-2` | php classic | flier (sky) | 5x2, 2 frames | birds over the flag sun | screen path right to left | generic | no |
| `ship0-3` | mnl classic | prop + bob | 11x5 | cargo ships at anchor, bridge aft, containers, mast light blinking | ride at anchor in Manila Bay off the port, bob 1 px | ships waiting at the Manila Bay anchorage: https://en.wikipedia.org/wiki/Manila_Bay | no |
| `anch0-39` | mnl Bay Lights | prop (procedural) | 7-12 x 7 | ships at anchor at night, deck and anchor lights | still; lights and reflection flicker | Manila Bay anchorage (as above) | no |
| egrets (`U.birds`) | mnl Laguna Dawn | flier (sky) | 5x3, 2 frames | egrets | screen path right to left | egrets of Laguna de Bay: https://en.wikipedia.org/wiki/Laguna_de_Bay | no |
| birds (`U.birds`) | usa Park Poster | flier (sky) | 5x2, 2 frames | birds | screen path right to left | generic | no |
| rockets | usa Fourth of July | sky particles (3 px trail) | 1x3 | firework rockets | rise 30 px in 0.37 s, then burst | not a sprite: not tracked by `sprites.path` | no |
| shooting star | world, home, aurora | sky particle | 9 px trail | a meteor | 650 ms streak every 7-11 s | not a sprite | no |

Scale between sprites of one scene: ny laker 16x5 against the sloop 9x8 (the laker is the longest thing on the
lake); phi bangka 14x10 against the vinta 11x9 and the turtle 5x5 (the turtle is stylised large to read).
Light is from the top-left in every redrawn sprite (lit tops, darker hull bottoms); no partial alpha.

## Motion: `sprites.path` (tools/vt/spath.py)

A new check in the `sprites` suite (classic look) and the `themes` suite (every theme): it draws the scene again and
again with its clock stepped, first every 100 ms over 120 s, then at 120 Hz (8.33 ms) around every moment where
something happens, and checks each item the scene reports (`KM_SCENE.items`, now with its mirror flag): whole
pixels, no step over max(2, 3 x median) px, no back-and-forth reversal (under 2 px between two reversals), mirrored
only where it turns (a sprite with a facing), no alpha jump over .35 and no appearing or vanishing away from an edge,
and the cut-sprite counter stays 0. Items that show only closer in (the ferry from zoom 2^14, the laker, the
schooner) are checked again at the scale from which they show, centred on them.

What it found and what was fixed:
- **ny summer sails sailed backwards half the time**: the mirror flag followed `cos a < 0` (which half of the loop
  the boat is in) instead of the direction of motion (`sin a > 0`), so each boat turned round mid-swing. Fixed in
  `art.js`; the check failed before the fix (21 of 45 moving steps mirrored the wrong way) and passes after.
- The satellite, the usc biplane and the ny geese did not report themselves to the framework (no item, so no test
  could see them); they do now (`note`).

Every game and theme passes on desktop and phone (27 runs, 0 problems).
