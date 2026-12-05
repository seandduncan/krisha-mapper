# Globe round 2: interaction, PASS 83/100

## Priority fixes
1. **The moon is lit from the right, but the sun is top-left** (`scene.js` `moon()`). Move the shadow disc so that `sx = dx - r*.7, sy = dy - r*.65`. Check that the craters still land on the lit side.
2. **The satellite hides on its near pass as well as its far pass.** Fix in `satellite()`:
   - Hide it only where `sin(a)<0` (the far half).
   - On the near half, draw it over the disc with a 1 px `#0b1a34` keyline.
   - Dim it only when it is on the far half *and* on the shadow side.

## Lesser fixes
- Mid-band clouds should be `#b8c8dc`, not full white.
- Centre the rim's dimmed arc on the anti-sun point: about 3:00 to 6:30, instead of 4:00 to 7:00.
- Hide the heart once r/R > 0.85, or darken it in the dark band.
- Capture stills of the satellite.
