# The bench: an Easter egg on the New York City maps

On the three New York City maps (`nyc`, `nysub`, `nyhd`) tiny hearts rise now and then from one point on the Queens shore of the East River. Opening the point zooms the map in on it and dissolves it into a pixel-art picture: a park bench seen from behind, two people on it, cherry trees in blossom, the river, an island and a skyline, the sun going down. They look out, turn to each other and kiss, she rests her head on his shoulder, and the sunset runs on into dusk.

Nothing in the picture or around it is text: no names, no dates, no caption. It gives away no answer.

| What | Where |
|---|---|
| The picture and its overlay | `web/js/egg.js` |
| The generic "map spot" the engine offers (hearts, hit test, keyboard target, opening) | `web/js/app.js`, section `[framework] map spots` |
| Markup and styles | `web/index.html` (`#spot`, `#bench`), end of `web/css/app.css` |
| The heart cursor | `web/cursors/heart.png`, written by `tools/make_heart_cursor.py` |
| The view worked out from map data | `tools/egg_view.py` (prints the `VIEW` constant pasted into `egg.js`; `--check` compares) |
| Test | `/home/claude/test/eggtest.py` |

## 1. The view, from map data

`tools/egg_view.py` reads `data/raw/nyc/nta2020.geojson`, the neighbourhood shapes the NYC games are built from. They are land polygons, so their outer rings are the shorelines. The script casts a ray from the bench every half degree and records the first shore each ray meets and how far away it is.

**The point.** The brief gave a map screenshot with a dropped pin and a coordinate read off it by eye (40.7665 N, 73.9397 W). In the data that coordinate is 127 m inland. The screenshot itself was georeferenced instead: its scale bar gives 1.045 m per pixel, the streets of the Manhattan grid stand upright in it (so "up" is 299°), and the pin was measured from the north tip of Roosevelt Island as it is in this same data. That puts the pin at **40.7675 N, 73.9402 W** (±25 m), 20 m from the data's shoreline, which is what the screenshot shows: the water's edge. The bench is taken to stand at the nearest shoreline point, 4 m back: **40.76758 N, 73.94036 W**. This is the spot's place on the maps.

**What lies across the water** (metres to the first shore along each bearing):

| Bearing | Roosevelt Island | Manhattan behind it |
|---|---|---|
| 230° | 739 | 2584 |
| 250° | 359 | 1099 |
| 270° | 264 | 780 |
| 290° | 226 | 677 |
| 300° | 211 | 656 |
| 310° | 204 | 653 (nearest) |
| 330° | 203 | 694 |
| 350° | 253 | 930 |
| 0° | 324 | 1934 (Wards Island) |
| 2.5° | 577 (the tip) | 2033 |
| 5° and on | open water | 1400 to 2750 |

So the island lies right across the whole view, 200 to 260 m away, and ends at about 3°; Manhattan's shore stands 650 to 950 m off behind it.

**Landmarks** (coordinates from open map data, bearing and distance from the bench):

| | Bearing | Distance |
|---|---|---|
| The Octagon | 298.7° | 316 m |
| E 79 St at the river | 298.7° | 628 m |
| E 87 St at the river | 344.1° | 904 m |
| Gracie Mansion (Carl Schurz Park) | 346.3° | 975 m |
| Lighthouse, north tip of the island | 1.3° | 586 m |
| 432 Park Avenue | 256.0° | 2733 m |
| Queensboro Bridge: Manhattan tower, island towers, Queens tower | 239.1°, 230.3°, 218.5°, 205.0° | 1.6 to 1.8 km |
| Tramway station on the island | 225.8° | 1625 m |

**Which way the bench faces.** Three candidates: the normal of the shore over 150 m either side (326°), straight across the river to the nearest point of Manhattan (308°), and the screenshot's own "up" (299°), which is also where the Octagon and E 79 St stand. A bench on that esplanade faces somewhere in that fan. The picture is centred on **300°**: it puts the Octagon dead ahead, as the screenshot does, and keeps the April sun inside a phone's frame.

**The sun.** For a declination of +9.6° (mid April, cherry blossom) at this latitude, the sun is at azimuth 275.8° when 8° up, 279.2° at 4°, **282.7° on the horizon** and 286.3° at 4° below. It therefore sinks down and to the right, 17° to 24° left of the middle of the picture. The picture starts with the sun 8.6° up and moves it along that line.

**From bearings to pixels.** The background is a cylindrical panorama: `x = centre + (bearing - 300) * ppd`, with `ppd = max(2.4, width / 130)` pixels per degree. Heights use the same scale: something `h` metres high and `d` metres away rises `atan((h - 3.5) / d)` above the horizon (3.5 m is a seated eye above the water), and a shoreline lies `atan(3.5 / d)` below it. So a phone (195 px wide) shows 81° of the view, 259.5° to 340.5°, and a laptop (320 px) shows 130°, 235° to 365°.

**What is in the frame, and what is not.**

- Roosevelt Island fills the width on a phone. Its apartment slabs stand at 244° to 267° (on a laptop only), the Octagon with its dome at 298.7° in the middle, the long low hospital at 314° to 347°, and on a laptop the island ends at the right with the lighthouse at 361.3° and open water beyond. On a phone the lighthouse is out of frame: it is 61° right of the middle, and an honest 81° frame cannot hold it.
- Manhattan's towers rise behind the island. Low buildings there are hidden by the island's trees (a 30 m building at 660 m subtends less than 12 m trees at 210 m), which is why the skyline reads as towers above a dark band.
- 432 Park Avenue is a thin sliver at 256° (laptop only).
- **No bridge and no tram.** The Queensboro Bridge spans 205° to 239°. A phone's left edge is 259.5°. A laptop's is 235°, and the 4° of bridge inside it are behind the island's apartment slabs. The lift bridge that shows on the left of the reference photo is at about 220°; that photo looks down the shore, not across the river.

**What is not from data.** The data has shorelines, not buildings. Which land is where, how wide it is and how far away are computed; the heights and widths of individual Manhattan buildings are drawn from a seeded hash with the mix typical of that riverfront, and the island's buildings are placed at their bearings with approximate heights. The foreground (bench, people, railing, trees) is drawn larger than life, as a camera a step behind the bench would have it; only the background is to angular scale.

## 2. Finding it, and why it cannot get in the way

The engine's "map spot" does four generic things (`app.js`):

1. **Hearts.** Three 3x3-pixel hearts rise ten pixels from the point every nine seconds and fade; for the other six seconds there is nothing. With reduced motion one still heart shows for three seconds in nine. They are drawn into the map canvas, so labels and the answer panel are always above them. They are a pure function of the clock, drawn on the frames the loop paints anyway (about nine a second on an idle map): the spot never wakes the loop.
2. **Whose tap is it** (`spotHit`). The rule: *a spot never takes a tap from a place.*
   - The pixel under the finger must not be a place to name. A tap on any pixel of a neighbourhood always selects that neighbourhood (or opens its card on a finished map), even right at the hearts.
   - Off a place, `pick()` gives a tap to the nearest place within a fingertip. A small target that needs that margin keeps it: a marker of a tiny place, a subway station.
   - What is left is water and surrounding land within 12 CSS px of the point, and never farther than 350 m on the map. Zoomed far out that leaves no pixel at all, so on a phone the spot cannot be opened from the whole-city view; a pinch or two in and the river beside the hearts is there to tap.
   - The mouse uses the same test, and the cursor turns into the pixel heart exactly where a click would open the spot.
   - Not on the home screen (a tap there means Play), not while paused or during a transition.
3. **Keyboard.** `#spot` is a button with no pointer events standing on the point; it shows only when focused. Tab reaches it, Enter opens. Its label is "A little surprise".
4. **Opening.** The clock is held exactly as for Settings (`holdTimer`), the view eases in on the point, and `egg.js` takes over. When it closes, the view eases back and is then set to the saved numbers, so the game is where it was: same view, same selection, same typed letters, same time.

On the neighbourhood map the point is inside a playable neighbourhood, so the river next to it is what opens the picture. On the subway and historic-district maps that part of Queens is surrounding land and the point itself answers.

## 3. The picture

`KM_EGG.frame(W, H, T)` draws the picture for a size and a scene time and keeps nothing between frames but caches, so any moment can be drawn on its own. It is drawn at the same CSS pixels per game pixel as the maps and scaled by whole numbers.

| Seconds | |
|---|---|
| 0 | they look out; petals drift |
| 3.4, 4.3 | he glances at her; she turns |
| 5.0 to 6.2 | they lean together |
| 6.2 to 8.8 | the kiss; a few small hearts float up |
| 10.3 to 11.8 | her head comes to rest on his shoulder, his arm round her |
| 15 to 40 | the sun goes down along its April line; the sky turns from gold to rose |
| 40 to 56 | dusk; windows come on one by one, the first stars |
| 56 on | it holds there, breathing; a small "again" button has appeared |

It runs 24 frames a second while they move, 12 through the sunset and 8 once dusk has settled, sleeping on a timer between frames, and stops while the page is hidden. A frame costs about 11 ms on the test VM.

**Two compositions, one geometry.** The picture is laid out for the shape of the screen, not cropped from a master image:

| | Tall (height over 1.15 x width) | Wide |
|---|---|---|
| Horizon | 64% down: a tall sky, the blossom arching over it from both sides | 47% down |
| Trees | close to the bench, limbs reaching to the top of the screen | farther apart (38% and 36% of the width from the middle), so the sun stands between them |
| Ground | more path in front of the bench | less |
| Across | 81 to 85 degrees | 114 to 130 degrees: more of the island and the skyline at both ends |

The scale of the figures, the bearings and the pixels per degree rule are the same in both, and in both the blossom keeps clear of the sun's way down and of the two heads. Sizes checked: 390x844 and 844x390 (phone), 1280x800 and 1440x900 (laptop), 1024x1366 and 1366x1024 (tablet). Turning the device while the picture is open lays it out again for the new shape at the same pixel size; the story's clock is not touched, so it goes on from the same moment.

**Leaving:** the ✕, or Escape. The picture leaves as it came: a dissolve on the pixel grid that spreads from the point, every pixel wholly map or wholly picture.

**Reduced motion:** no zoom, a plain fade, and the story as four still pictures that fade into one another (look, kiss with one still heart, settle, dusk). No petals, no flying hearts, no shimmer; once the last still is up nothing runs at all.

**Sound:** two soft notes at the kiss, through the game's own sound switch (the "right answer" sound); silent when sounds are off.

**Privacy:** the reference photographs are not in the repository and nothing is derived from them by machine. The figures are hand-made pixel art: hair and coat colours only.
