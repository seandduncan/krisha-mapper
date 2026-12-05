# Egg round 1: pixel-art-animation-reviewer, NEEDS_WORK 78/100

The engine is solid: a pure function of T, seeded, and the end loop has no drift. The hand animation holds the score down. The frame numbers below apply to both spring and snow. Contact sheets are in the scratchpad at `egg-anim/`.

## Blocking
1. **Settle 61→62 pops.** 1287 px change in one 80 ms frame: his torso is redrawn wider, the shirt pattern jumps and his head drops.
   - Fix: add 2–3 in-betweens so the torso widens 1 px at a time, and keep the pattern fixed to his body.
   - Add an egg_motion check that interior colour changes stay under about 12% per frame.
2. **Part 22–31 is the lean (20..13) played in reverse, frame for frame.**
   - Fix: redraw it. Hold contact 1–2 frames longer, then she pulls away first while he lingers.
   - Ease out with frame times of about 170, 120, 100, 80…80, 120, 170.
   - Her hair trails 1 frame behind her head.
3. **Kiss 21 is one static frame held for 2580 ms.**
   - Fix: split it into about 3 frames: contact (~400 ms), a 1 px press with a breath (~1400 ms), then a small hair stir or a hand or shoulder shift (~780 ms). Keep the total at 2580 ms.

## Soft
4. **Lean 10–19 runs at a flat 80 ms and repeats positions** (13=14, 16=17).
   - Fix: slow in at 10–11 (~120 ms each), take clean 1 px steps through the middle, and slow out at 18–19 (~120 ms).
5. **The shirt pattern shears or tears between frames** (20–22, 62–65, 86–88).
   - Fix: redraw her dot rows as whole dots, and line up his torso's edge and mid-torso seam with the frames around them.
6. **Twinned breathing in rest 71–73 and end 86–88.**
   - Fix: offset the two breaths (he rises 1 frame after her) and add a half-step frame so each breath reads down → mid → up → mid.
   - Make the period about 3.2–3.6 s.
7. **The end-loop seam flickers.** 86 and 88 differ by 42 px of dot flicker in rows 38–40.
   - Fix: make those rows the same in both frames.
8. **No hair secondary motion after the look.**
   - Fix: trail 3–5 px of hair ends one frame behind the head in 7–8, 15–20, 33–37 and 56–65.
   - Add a slow 1–2 px stir of the hair tips in the end idle.
9. **Nuzzle 74–85: she doesn't respond.**
   - Fix: tilt her head 1 px toward him at about 83–84 and hold it.
10. **egg.js draw cadence drops to 12 fps from T 14** (`S.next = 83`), so nuzzle frames are skipped.
    - Fix: keep 24 fps (`S.next = 41`) until T ≥ 19.3.
11. **There is no boat.**
    - Fix: add a slow deterministic one with a 1 px bob on its own period, different from the water ripples.
