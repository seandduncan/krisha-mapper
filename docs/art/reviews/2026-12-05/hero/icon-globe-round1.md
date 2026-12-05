# Hero review round 1: app icon and home globe

| Reviewer | Icon | Globe |
|---|---|---|
| pixel-art-composition-reviewer | PASS 80 (edge) | NEEDS_WORK 74, blocking |
| pixel-art-animation-reviewer | N/A (static) | NEEDS_WORK 73, blocking |
| pixel-art-style-reviewer | pending | pending |
| pixel-art-interaction-reviewer | pending | pending |
| art-director | pending | pending |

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
