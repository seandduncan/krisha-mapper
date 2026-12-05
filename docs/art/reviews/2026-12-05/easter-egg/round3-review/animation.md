# Egg round 3: animation, PASS 92/100 (round 2: 89)

All four soft issues from round 2 are fixed:
- The settle in-between: the peak change per frame drops from 584/763 to 440/650 px, and she follows a frame later.
- The part tail is redrawn, with her leading.
- In rest, all four frames differ and the two breaths are offset.
- Part frames are 60 ms each, longer than the ~50 ms real redraw on 60 Hz.

egg.js has no `Math.random`, and every effect is a function of T.

## Soft issues
- Snow settle 60→61 still changes 650 px in 80 ms; it reads as one arm sweep.
- Frames 33 and 34 are nearly the same: in effect a 120 ms hold.
- The end loop has 3 distinct frames.
