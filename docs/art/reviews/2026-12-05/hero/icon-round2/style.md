# Icon round 2: style, PASS 86/100 (was 81)

The shipped web and iOS icons match the exports. They use 14 colours, and every alpha value is 0 or 255.

Soft fixes:
1. **Ocean ramp.** It turns only 20° and has no lit step. Change 1D5492 to about 1E6496, or add a small lit patch of about 2A7AA8 at 10 o'clock.
2. **64 px stray pixels:**
   - (15,10): set to 1D5492.
   - (53,27): set to A0844E.
   - (28,37): set to 7FAE58 to close the isthmus, or clear (29,37).
3. **32 px ice:** merge it into 2 clusters. Clear (16,2), (19,3), (16,5) and (16,6); together they form a stalk above the heart.
4. **32 px Gulf singles:** clear (12,15), (15,16) and (13,17), and join or delete (18,16).
5. **32 px ring:** dim the lower-right arc to 3A6CBC, as on the 64 px icon.
6. **Optional:** cloud tops in C6D6E4, so pure white belongs only to the heart and the stars.
