# Egg round 3: art-director, PASS

## Checks
All pass:
- `png_to_sp --check`
- `egg_motion` 45/45
- `egg_motion --frames-only` 17/17
- 91 frames in each season
- alpha only 0 or 255
- every colour is in its keys file

## Round-2 findings
All fixed:
- the fur blip and lone cuff pixels;
- the part timing;
- the skin dash in frame 44;
- the hair-strand grid;
- the (23,10) nub.

The new work holds up:
- the third beard tone and hairB2 on his hair;
- the redrawn part tail;
- the offset breathing;
- the scene: the lamp pool, the Octagon, the snow rim, the boat and the bench ends.

## Minor (none blocking)
1. In the part, 3 px edges flicker. Her left edge at (1,48..50) drops out in frames 32-33 and comes back. His right edge at (58,48..50) first appears in frame 34.
2. Frames 33 and 34 are nearly the same, so the upper bodies hold for 120 ms and then jump.
3. Frames 75 and 76 differ by only 6 px, which is fine as a slow hold.

## Deferred
- The shoulder steps.
- The 2 px fur collar.
- The rest arm 2 px lower.
