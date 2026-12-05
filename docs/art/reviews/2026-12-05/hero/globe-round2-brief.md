# Globe re-review brief (round 2)

**Asset:** the home globe of Krisha Mapper (World, Blue Marble theme). It is procedural, in `web/js/app.js` `paintHome()`/`homeDisc()` with the glint in `web/js/scene.js`.

**Where to look.** Work in the fix worktree, read only: `/Users/seanduncan/code/krisha-mapper/.claude/worktrees/agent-aea98a4f91fe81f91`.
- Loop strip: `docs/art/reviews/2026-12-05/themes/globe-spin-strip-after.png` (+ `.json`). 32 frames evenly over 360°, rows of 8, scale 1. The scene clock is frozen.
- Screens: `docs/art/reviews/2026-12-05/themes/after/world-classic-{390x844,844x390,1440x900}-browse.png`.
- Before: `docs/art/reviews/2026-12-05/themes/globe-spin-strip.png` and `docs/art/reviews/2026-12-05/hero/icon-globe-round1.md` (your round-1 findings).

**What changed since round 1:**
- **Lighting:** 3 hard light bands with hue-shifted ramps, 15 colours on the disc (was 262–281). There is no dither and no RGB multiply. A hard specular sits at 10 o'clock. Coastal shelves are one step lighter, coasts one step darker, and borders are off on home.
- **Clouds:** they are fixed to the surface and drift east at 8% of the spin, on the same clock. They are hidden near the limb and drawn in 2 hard tones.
- **Spin:** a spin clock turns the globe 2.4°/s, a full turn in 150 s. The spin starts on the Americas.
- **Size:** a whole number of pixels, sized so it is never clipped. On a 390x844 phone the side arrows still sit on the rim.
- **Rim:** dimmed from 4 to 7 o'clock.
- **Satellite:** slides behind the planet and is dimmed on the night side.
- **Glint sparkles:** these move every 750 ms and use the glint's own colour.
- **Extras:** a 3x3 heart on New York, and the moon moved below the header.

**Check script:** `~/.venvs/km/bin/python tools/checks/globe_colours.py` in that worktree.
