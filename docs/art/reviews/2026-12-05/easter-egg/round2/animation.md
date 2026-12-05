# Egg round 2: animation, PASS 89/100 (round 1: 78)

No blockers remain. Checks: `egg_motion` 45/45, `png_to_sp --check` 0 problems, 90 frames in each season, no `Math.random` in the render path.

## Fixed since round 1
- The kiss now plays as 3 beats.
- The lean's timing.
- The shear in the shirt and top patterns.
- The end-loop breaths are offset between the two of them.
- The seam flicker.
- The nuzzle response.
- The draw cadence window.
- The boat.

## Soft issues
1. **Settle, 60→61.** 584/763 px change in one 80 ms frame, because her head is redrawn from upright to tilted. Fix: add an in-between.
2. **Part tail.** Frame 30 is identical to lean frame 14, and frame 31 is close to lean frame 13. Fix: redraw both, with her leading.
3. **Rest, 70-73.** It has only two poses (70=71, 72=73), and she is still. Fix: give her an offset breath, as in the end loop.
4. **Timer cadence.** `setTimeout(35)`+rAF draws at about 50 ms on 60 Hz screens, so the 40 ms frames 35-36 are dropped. Fix: make them 60 ms each and take 20 ms each from frames 33-34, or draw on every refresh while T < TL.moved.
