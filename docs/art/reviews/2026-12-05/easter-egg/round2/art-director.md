# Egg round 2: art-director, HOLD (close to a pass)

## Round-1 items
Fixed:
- Hands through the bench gaps.
- The snow end lump.
- The centre-part dot.

Improved:
- The snowflakes.

Accepted:
- The nuzzle tip.

Deferred (open):
- The shoulder steps.
- The 2 px fur collar.
- The rest arm, which should sit 2 px lower.

## Findings
1. **Moderate.** A fur3 blip sits above his arm in the snow end loop.
   - Frames: 67-87 at (7..9,22) and (7,23), plus frames 72, 73, 88 and 89 at (7,22).
   - Fix: make it puff3, or erase it.
2. **Moderate.** Part frames 35 and 36 are 40 ms each, under one 24 fps tick, so one can be skipped.
   - Fix: make them 42 ms each, or merge them into one 80 ms frame.
3. **Minor.** Snow has lone cuff pixels:
   - (24,21) in frames 44-45;
   - (24,24..26) in frames 41-42;
   - (24,26) in frames 52-54.
4. **Minor.** A 2 px skin dash shows at (18..19,44) in frame 44, in both seasons.
5. **Minor.** Her hair strands make a regular 4x4 grid (x=12/16/20; breaks at y=22,26,...). Stagger them.
6. **Minor.** A lone hairA2 nub at (23,10) shows in frames 0-56.

## Good
- Both likenesses are right in every frame, and he is taller.
- The kiss reads at real scale.
- The new part has her head leading, and the arm eases up.
- The plaid and dots follow the bodies without shearing.
- Spring and snow match one to one.
- The ramps are a clear step up.
- The staging works: the lamp rim, the boat and the backlight.
