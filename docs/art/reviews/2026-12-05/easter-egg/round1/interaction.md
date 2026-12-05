# Egg round 1: pixel-art-interaction-reviewer, PASS 81/100

These are soft issues; the reviewer reported no blocking issues. Some were already in the scene before this pass.

1. **No passing boat.** The prompt asks for "a passing boat". Add one between the sea wall and the railing:
   - waterline on a water row;
   - 1 px darker hull-bottom row;
   - broken 1–2 px wake or reflection below;
   - drawn behind the railing pickets.
2. **Lamp lights only the ground.** POOL (egg.js:90) lists only ground keys. When `L.lit`, add a warm rim to:
   - the bench's right iron end;
   - the figures' top and right pixels within about 50 px of the lamp, falling off with distance.
3. **No backlight in spring.** While the sun is low (Lt < 1.2), give the figures' left and top silhouette a warm rim, using the sunC mix from egg.js:404.
4. **Bench shadow is too short.** While the sun is up, stretch it to 6–8 rows and skew it right about 1 px per row (egg.js:236).
5. **Shoulder snow barely shows.** Change egg.js:356-358 so that it:
   - starts at warp>38;
   - is 2 px on flat tops (shoulders, his arm);
   - uses MAT.snow at full key, so it stays a step lighter than the coat at night.
6. **Nuzzle layering is ambiguous.** His head should be in front: redraw the 2–4 px where his cheek meets her crown.
7. **Armrests flare past the end legs.** At egg.js:240, shrink the hoop's reach from cos*6 to about cos*3, inward.
8. **Scale.** The figures are about 1.4x the bench (shoulders about 22 px above the backrest). Either:
   - widen the bench (bw 46 to about 60) and raise its back; or
   - accept it as deliberate caricature and say so in notes.md.
