# Easter egg re-review brief (round 2, after fix round 1)

Read only, in the worktree `/Users/seanduncan/code/krisha-mapper/.claude/worktrees/agent-aaac32e0c15112d12`. Never open `art/reference/private/*`.

## The scene
- Sean and Krisha's first kiss on a bench at Rainey Park, Queens, looking across the East River to Manhattan at evening.
- The environment is procedural, in `web/js/egg.js`.
- The figures are hand-animated in Aseprite: `art/egg/couple-{spring,snow}.aseprite`, now 90 frames of 64x67. They reach the game through `png_to_sp` as `web/js/gen/egg_figures.js` and are lit by colour keys.

## Character spec
- **Sean:** very short, sandy-blonde buzz cut; short, neat beard, a little warmer than his hair; fair skin; light eyes; small hoop earring; plaid button-up (blue, cream and rust); taller than Krisha.
- **Krisha:** long, straight black hair with a centre part, past her shoulders; winged eyeliner; hoop earrings; black top with big cream polka dots.

## Round-1 reviews
In the main checkout: `/Users/seanduncan/code/krisha-mapper/docs/art/reviews/2026-12-05/easter-egg/round1/{art-director,animation,style,composition,interaction}.md`

## Fixed in round 1
**Animation**
- Settle pop: frame 61 composed from frames 61 and 62.
- Lean eased (170/120/100/80x6/100/120/130 ms) with 2 in-betweens and no repeated positions.
- Kiss split into touch, press and settle frames (400 + 1400 + 780 ms).
- New part (frames 24-31): her head leads, he follows. No longer the lean reversed.
- Breaths de-twinned, with half-step frames.
- Nuzzle: she responds, and her hair tips follow.
- His head sits over her crown from frame 74.
- Shirt and top patterns follow the body: no shears, no seam flicker.

**Art-director**
- Hands erased below the seat line.
- Centre part is now a hair line.
- Snow end loop separated by a lamp rim and shoulder snow.

**Style**
- Hue-shifted ramps: his hair, plaid, puffer, coat and top.
- Lit and shadow clusters on her top and coat.

**Scene (egg.js)**
- A boat passes behind the railing on a 90 s cycle.
- Lamp rim on the figures' right edges and the bench end.
- Warm spring backlight rim.
- Longer, skewed bench shadow.
- Shoulder snow starts earlier and is 2 px deep.
- Half the big flakes pass behind the figures.
- Armrests no longer flare.
- Octagon toned into the far grey.
- 24 fps until T=19.3.
- The larger-than-life foreground is kept on purpose (`notes.md`).

**Checks**
- `egg_motion.py` now fails on large colour changes inside the bodies between frames.

## Not done in round 1
- Portrait bottom band and inner canopies (tried, reverted).
- 1 px gap under the chins in the kiss.
- Shoulder steps.
- 2 px fur collar.
- Rest arm 2 px lower.
- Hair highlight clusters.
- Selective outline on his crown.
- Hand shadow pixel.
- Two known stray pixels: one under the arm in the lifted rest frames, one at the cuff in snow frames 44-45.

## Renders (`docs/art/reviews/2026-12-05/easter-egg/after/`)
- Tall stills at T = 1, 3.8, 5.6, 7.3, 11, 13, 22 and 45.
- Wide stills at T = 2, 7.3, 13 and 45.
- Strips.
- `figures_*_closeup.png`.
- `*_kiss_settle_t05-15.gif`.
- `onion/`.

To render more: `~/.venvs/km/bin/python tools/egg_strip.py OUTDIR --times ... [--crop figures --scale 6] [--onion]`.

## Checks
- `~/.venvs/km/bin/python tools/checks/egg_motion.py -v`: 45/45.
