# Globe round 2: animation, PASS 88/100 (was NEEDS_WORK 73)

All five round-1 blockers are resolved: the capture is a closed loop, the clouds move with the surface, nothing boils, the glint changes every 750 ms, and the spin follows a clock.

Soft fixes:
1. Clouds are cut off by a ring fixed to the screen (`globeIds` `GZ>.3`). Let them shrink toward the limb instead: gate on `GZ>.12` with threshold `.77+max(0,.45-GZ)*.7`.
2. A white 1 px vertical sliver with a dot sits in the Indian Ocean near the Maldives (strip frames 15–19). It is an island or ice colour; draw it in the sand ramp, or drop islands under 3 px on the home globe.
3. The NY heart pops in at the limb (`g[2]<.3`). Show it only once `g[2]>.45`.
4. Optional:
   - shooting star every 14 s instead of 6.8 s;
   - replace the world/play glint dither with a hard ellipse;
   - spin clock from wall time minus paused time.
