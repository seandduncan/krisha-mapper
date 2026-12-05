# Hero review round 1: app icon and home globe

| Reviewer | Icon | Globe |
|---|---|---|
| pixel-art-composition-reviewer | PASS 80 (edge) | NEEDS_WORK 74, blocking |
| pixel-art-animation-reviewer | N/A (static) | NEEDS_WORK 73, blocking |
| pixel-art-style-reviewer | PASS 81 | REJECT 48, blocking |
| pixel-art-interaction-reviewer | PASS 89 | PASS 84 |
| art-director | HOLD | HOLD |

## Icon (composition, soft)
- Heart loses its pull in tinted appearances: give it a lighter highlight or a darker outline so it stays solid; grow it 1 px; draw a deliberate 5x4 heart at 32 px.
- Dim the white Greenland/ice block one step, so pure white belongs to the heart outline.
- Remove or shorten the floating cloud dashes (row 18, rows 45/48).
- Move corner stars at least 8 px in from the corners (squircle mask).

## Globe (composition)
- BLOCKER: on a 390 px phone the globe's rim (about 800 device px) is wider than the screen and clipped at both edges; the arrows and labels sit on it. On laptop the title plaque sits on the top rim. Size the globe so its diameter is at most the viewport width minus 2x16 px (phone) and the hero height minus the title minus 2x24 px (laptop); centre it in the free space.
- Single white pixels on the lit ocean read as stars through the planet; an unidentifiable white vertical plume beside a coast; satellite rides on the rim (keep it 4 px outside); laptop moon half-hidden behind the settings button; fewer sparkle stars near the rim.
- Optional: start the spin on the Americas and mark New York with a small heart while it faces the viewer (ties the home to the icon).

## Globe (animation)
- BLOCKER: the review capture is not a closed loop (16 frames cover ~167 degrees). Recapture N frames evenly over 360 degrees with clouds, satellite and shooting star frozen or periodic.
- BLOCKER: clouds drift ~4 deg/s against a 2.4 deg/s spin, so they slide backwards on screen. Keep them on the surface with a slow eastward drift of at most ~10% of the spin, on the same spin clock.
- Cloud fringe uses a screen-fixed Bayer dither on moving art (boils; the style guide forbids dither on moving art): hard threshold or texture-space dither.
- Glint sparkle re-rolls every 260 ms (shimmer): 600-900 ms.
- Spin accumulates instead of being a function of a spin clock; make it `lam = lam0 - spinClock*2.4/1000`.
- Code: `web/js/app.js` spin ~2493, clouds 446-450 and 589-597; `web/js/scene.js` satellite 685-696, glint 699-711.

## Icon (style, soft)
- Ocean ramp is value-only (~9 deg): shift it (darkest ~#141C52, 133C74 -> ~#15306E, highlight ~#86C8EA).
- Dim the inner bright atmosphere band on the lower-right shadow arc (3A6CBC instead of 7DB6EE, rows 50-59).
- Clouds: a C6D6E4 underside and rounded ends, or drop the South America cloud.
- D2B678 used on 3 px: grow a 5-7 px Sonoran cluster or drop it.
- Stray singles: (17,9), (37,5), (37,6), (36,33); NE Canada edge checkerboard x45-50 y9-14 into 2-px clusters.

## Globe (style)
- BLOCKER: 262 colours per frame (451 over 16 frames) against the 16-colour rule: lighting multiplies RGB continuously. Quantize: bucket light into 3-4 hard bands and look up fixed hue-shifted colours per material per band (suggested ramps: ocean #3A80B0 / #183E6E / #12285A / #0E1840; green #8AB050 / #4E8A4A / #2A6040 / #183A38; sand #E8CC86 / #C9A66A / #8E6A58; ice and cloud #F2F5FA / #B8C8DC; atmosphere #3C6EBE / #78B4F0).
- BLOCKER: a smooth radial specular gradient plus checker dither on moving art; replace with one hard-edged lighter-ocean ellipse at 10 o'clock, fixed to the screen.
- Random white glint pixels change every frame: remove, or 1-2 fixed glints inside the specular.
- Clouds and ice: two colours, hard edges, no blending.
- Internal country borders over-segment the continents at home scale: coastlines only, or borders in the land's own shadow step.
- Same ring fix as the icon (dim the lower-right inner band).

## Interaction (soft, both)
- Icon: clouds flat with no shaded side: #c6d6e4 underside at (31-33,49), (35,48), (11,15), (13,18); delete the lone cloud pixel (17,9); rim dims from 4 to 7 o'clock (inner #7db6ee -> #3a6cbc, rows 46-58 right, 55-58 bottom); optional: heart 1 px left so its tip touches the coast; a lit pixel on the heart's top-left lobe.
- Globe: shade clouds by the same light term (luma ~230 NW, ~185 middle, ~140 SE) with a darker underside; rim brightness by angle from the light; satellite at most ~30 px per frame at review capture and dimmed on the dark side; check the strip's frame spacing (7 to 8).

## art-director (round 1): icon HOLD, globe HOLD, World/US/NY themes HOLD
Icon:
- Ring nubs at N/S/E/W: set (30-33,2), (30-33,61), (2,30-33) and (61,30-33) to #0D1830; set (30-33,3), (30-33,60), (3,30-33) and (60,30-33) to #3A6CBC.
- Rim light: inner-ring #7DB6EE with x>=32 and y>=32 to #3A6CBC.
- Clouds into puffs: drop corners, #C6D6E4 underside; delete the dash (11-13,18).
- Arctic noise: merge singles into 2-3 ice clusters.
- Caribbean speckle: keep 2 islands.
- Add the "clear" appearance to the home-screen sheet.

Globe:
- Colours: about 260 per frame (high): hard ramp bands, no dither, 2-tone clouds and ice.
- White pixels inside the disc read as stars (high).
- Vertical cloud bar at the right limb: foreshorten or clip it.
- Satellite on the rim.
- Size spec: document the procedural size in the style guide.

Themes:
- Fourth of July bursts are off-centre: centre each on a whole pixel and mirror one spoke table. Also fade through palette steps, not alpha (#608BB0 stray), and capture a burst over water.
- Palette files cited by the docs are missing: they come from the Philippines stream's export at merge.
- Blue Marble selected #00FF78 vs found #2FD3E0: dE 16 under tritanopia; darken it about 15 L*.
- Road Atlas selected vs found: dE 20 under deuteranopia; lighten it about 10 L*.
Both of the last two are in app.js `TH`.
