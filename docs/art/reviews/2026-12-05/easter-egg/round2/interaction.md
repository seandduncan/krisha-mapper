# Egg round 2: interaction, PASS 86/100 (round 1: 81)

Nothing blocks. Since round 1:
- The boat now goes behind the railing.
- The lamp lights what's near it.
- Snow settles on top surfaces.
- His head is in front during the nuzzle.

## Soft issues
1. The right armrest's foot floats 1 px clear of the seat edge (cx+48, yb+23..24). The iron ends are offset +1, at egg.js:242-245.
2. The boat barely reads:
   - In spring, the cabin matches the gold water.
   - At night, the hull matches the water.
   - Fix: darken the hull, add a lighter cabin, a lit gunwale at night and a stronger wake.
3. The lamp rims right edges only. The tops of his right shoulder and hair should catch the overhead lantern.
4. The lit lamp casts no bench shadow on the snow. It should fall to the left of the bench.
5. In the spring backlight, the iron legs are lit on the right.
