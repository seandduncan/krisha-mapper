# Thin land

**The bug.** On the NYC home view the Rockaway peninsula showed as separate islands. The id raster is drawn with the
canvas's anti-aliasing: a pixel counts as a place only when its colour is the place's exact code, which needs it to be
fully covered (alpha 255). Pixels that a place covers only partly stay water unless they are a seam the heal passes
fill, and healing needs two land neighbours. Land thinner than a pixel (the peninsula's neck between Arverne and Far
Rockaway, barrier islands, long islands such as Palawan or Burias at the whole-country zoom) has no fully covered
pixel and at most one land neighbour per pixel, so it vanished in places and the land broke apart.

**The fix** (`thinLand` in `web/js/app.js`, after the heal passes, three times). The colour of a part-covered pixel is still
its place's code, off by about 255 / alpha per channel after un-premultiplying, so `edgeId` reads it back: the one place
whose code is that close and whose box holds the pixel (a pixel too faint to read takes the one place on the land round
it). Such a pixel becomes land only where it is a bridge: its eight neighbours hold two or more separate runs of the
same place, a place bordering it in the data, or stronger part-covered pixels of those. So a one-pixel spine runs along
any strip thinner than a pixel, while an ordinary coast (its band of part-covered pixels has land on the inside) never
grows and a channel between places that do not border each other (Jamaica Bay, the Hudson, the East River) is never
closed. Each pass looks one pixel round, and `HEAL_MAX` counts both, so a screen, a strip drawn while panning and a
decoration mask tile still give the same pixels.

Not attempted: a majority rule for coast pixels (half-covered pixels as land). It made coasts fuller but closed narrow
rivers, because places drawn to a state line in mid-river make river pixels half land.

Where one place's neck is thinner than a pixel between two other places, the pixel still goes to the place covering most
of it; that is a border, not a break in the land.

**Check:** `pipeline/thin_test.py` (every flat game, home zoom and 2x, 4x, 8x, phone and computer): A. water never cuts a
place into more pieces than its outline has parts; B. places sharing a land border of 2 px or more are not separated by
water. Before the fix it found 37 breaks (the Rockaways among them); after, none.
