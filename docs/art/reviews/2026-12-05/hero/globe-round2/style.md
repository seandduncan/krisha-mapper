# Globe round 2: style, PASS 82/100 (was REJECT 48)

17 fixed colours on the disc over all 32 frames (15 plus the rim's 2; the heart included). No dither, no gradient, no pillow shading.

Soft issues and fixes:
1. **Clouds ignore the light bands.** Light them per band:
   - band 1: F2F5FA / B8C8DC
   - band 2: B8C8DC / 7E90AC
   - band 3: 7E90AC / 4A5A80, or reuse 3C6EBE
   - Never draw F2F5FA in the dark band.
2. **Cloud crumbs and the vertical shard.**
   - Drop cloud clusters under 3 px.
   - Cap a cloud's height at about 2x its width.
3. **The ocean ramp only turns 24°.** Spread it toward ≥35°: 3A80B0→3E8EB4, 0E1840→141640.
4. **Straight-edged biome blocks** (Central Asia, Great Plains). Jog runs longer than 6 px in texture space.
5. **Colour count.** Make `globe_colours.py` count the rim and the heart, or document that they sit outside the cap.
6. **Optional:**
   - The space backdrop uses about 220 near-blacks; put it on 4–6 fixed colours.
   - The side arrow buttons use a backdrop blur; make them solid fills.
