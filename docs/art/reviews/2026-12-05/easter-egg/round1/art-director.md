# Egg round 1: art-director, HOLD

Coordinates are sprite px inside one 64x67 frame. The bench origin is sprite (28,42), FIG_O in egg.js.

## Major
1. **His hands show through the gaps in the bench back** as peach dashes.
   - Where: about (28..30,51..55) and (54..57,51..55) in frames 0-40, and (53..56,52..56) in frames 48-88.
   - Fix: erase the skin pixels below y=48 in every frame. Keep only the hand that climbs to her shoulder in frames 41-47, and only once it is above y=44.
2. **The snow night end loop (frames 71-88) is one dark lump.**
   - Fix: add a 1 px puff3 (5A6577) top edge on the arm crossing her (frames 72-88), and/or a 2-3 px hairA3 (4C3A46) sheen on her crown where his head meets hers, or an egg.js rim light.
   - Check again at 1x.

## Moderate
3. **The torsos are flat boxes with square shoulders.**
   - Cut the outer shoulder corners and step them down 1-2-2: hers at (1,24),(2,24),(1,25); his at (26..27,17),(59..60,17),(26,18),(60,18).
   - Make the fur collar 2 px tall with a sloped outer end.
   - Keep the same offsets in all 89 frames.
4. **Nuzzle (frames 74-85): his head sinks instead of tipping.**
   - Lean his crown 1-2 px toward her on key frame ~80, with a 1 px step on each side of the skull. The beard and ear follow.
   - Ease in over 2 frames.

## Minor
5. **Rest (72-88): his arm covers her hair and neck** (y≈18-28). Lower the forearm and hand 2 px onto her shoulder line (y≈24).
6. **Her centre part reads as a bright dot.** It is a 1x3 tick at (15,6-8) in frames 0-40 and at (27,8-10) from frame 72. Recolour it to hairA3 or one step lighter.
7. **Scene: 1 px snowflakes land on her hair and the bench like stray pixels.** Draw the snow over the figures every second pixel, or dimmer.

## What works
- Likeness to the spec.
- He is taller in every frame.
- The kiss reads at 1x.
- The story order is clear.
- Spring and snow match.
- The setting and lighting are much improved.
