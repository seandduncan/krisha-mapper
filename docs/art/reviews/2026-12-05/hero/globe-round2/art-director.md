# Globe round 2: art-director, HOLD (close to passing)

## Fixed since round 1
- Colour count, dither and multiply.
- Specular, light bands and borders.
- The loop and the spin clock.
- Clouds moving with the surface.
- Clipping, the title plaque and the moon.
- Rim dimming.
- The view opening on the Americas, and the heart.

## Open
1. **[high] Cloud slivers and single pixels** (about 11 clusters of 1–2 px per frame; bars of 1 px width). Examples:
   - a 1x8 bar in frame 22 at (109,82)–(109,89);
   - a 1x7 bar in frame 12 at (16,81);
   - a 1x5 bar in frame 4 at (40,90)–(40,94).

   Fix: after the threshold, drop any cloud pixel with fewer than 2 cloud 4-neighbours, then drop pieces under 4 px or 1 px wide (an opening pass).
2. **[high] Clouds in the shadow band glow** (B8C8DC on 0E1840). When band===2, draw no cloud, or use the ocean's 183E6E (no new colour).
3. **[med] 17 colours including the rim.** 3A80B0 and 3C6EBE are near-duplicates; merge them to get to 16.
4. **[med] Arctic and archipelago ice specks of 1 px** (y 21–41). Merge them into 2–3 px clusters, or draw islets under 3 px in the coast step, not ice white.
5. **[med] On the 390x844 phone, the arrows and labels sit on the rim.** Move the arrow and label row under the disc (globe bottom + 8 px), or shrink the globe to 3/4 on portrait phones.
6. **[low] Biome blocks have straight edges.** Break them with the coast or noise mask.
7. **[low] The satellite and glint weren't seen in review.** Add a strip or a short GIF with the scene clock running.
8. **[low, docs] The style guide still says 64x64 globe frames.** The lead will record the procedural size rule when merging.
