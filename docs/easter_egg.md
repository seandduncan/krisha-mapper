# The bench: an Easter egg on the New York City maps

On the three New York City maps (`nyc`, `nysub`, `nyhd`) tiny hearts rise now and then from one point on the Queens shore of the East River. Opening the point zooms the map in on it and dissolves it into a pixel-art picture: a park bench seen from behind, two people on it, the river, an island and a skyline, evening coming on. The picture has two versions, chosen by a button inside it: a spring sunset under cherry blossom, and a snowy evening.

Nothing in the picture or around it is text: no names, no dates, no caption. It gives away no answer.

| What | Where |
|---|---|
| The picture and its overlay | `web/js/egg.js` |
| The "map spot" the engine offers (hearts, hit test, keyboard target, opening, one saved choice) | `web/js/app.js`, section `[framework] map spots` |
| Markup and styles | `web/index.html` (`#spot`, `#bench`), end of `web/css/app.css` |
| The heart cursor | `web/cursors/heart.png`, written by `tools/make_heart_cursor.py` |
| The view worked out from map data | `tools/egg_view.py` (prints the `VIEW` constant pasted into `egg.js`; `--check` compares) |
| The two of them, hand-animated | `art/egg/couple-spring.aseprite`, `art/egg/couple-snow.aseprite` (model sheets `art/egg/figures-her.aseprite`, `figures-him.aseprite`); exported by `tools/aseprite/globe_frames.lua`, turned into `web/js/gen/egg_figures.js` (generated, do not edit) by `tools/aseprite/png_to_sp.py` from `art/gen.json` |
| Test | `pipeline/egg_test.py` (needs Playwright; sections can be run singly); `tools/checks/egg_motion.py` (frames, timeline and motion; `--frames-only` without a browser, run in CI) |

## 1. The view, from map data

`tools/egg_view.py` reads `data/raw/nyc/nta2020.geojson`, the neighbourhood shapes the NYC games are built from. They are land polygons, so their outer rings are the shorelines. The script casts a ray from the bench every half degree and records the first shore each ray meets and how far away it is.

**The point.** It was given as a dropped pin on a map screenshot. The screenshot was georeferenced: its scale bar gives 1.045 m per pixel, the streets of the Manhattan grid stand upright in it (so "up" is 299°), and the pin was measured from the north tip of Roosevelt Island as it is in this same data. That puts the pin at 40.7675 N, 73.9402 W (±25 m), 20 m from the data's shoreline. (A coordinate first read off the screenshot by eye was 127 m inland.) The bench is taken to stand at the nearest shoreline point, 4 m back: **40.76758 N, 73.94036 W**. This is the spot's place on the maps.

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

| | Bearing | Distance | In the picture |
|---|---|---|---|
| The Octagon | 298.7° | 316 m | yes, dead ahead |
| Lighthouse, north tip of the island | 1.3° | 586 m | wide pictures that reach it |
| 432 Park Avenue | 256.0° | 2733 m | wide pictures |
| 601 Lexington Avenue | 248.0° | 2720 m | wide pictures |
| Empire State Building | 240.8° | 4374 m | wide pictures |
| Chrysler Building | 239.0° | 3452 m | wide pictures |
| E 79 St, E 87 St at the river; Gracie Mansion | 298.7°, 344.1°, 346.3° | 630 to 975 m | (bearings only) |
| Queensboro Bridge: Manhattan tower, island towers, Queens tower | 239.1°, 230.3°, 218.5°, 205.0° | 1.6 to 1.8 km | no, see below |
| Tramway station on the island | 225.8° | 1625 m | no |

**Which way the bench faces.** Three candidates: the normal of the shore over 150 m either side (326°), straight across the river to the nearest point of Manhattan (308°), and the screenshot's own "up" (299°), which is also where the Octagon and E 79 St stand. A bench on that esplanade faces somewhere in that fan. The picture is centred on **300°**: it puts the Octagon dead ahead, as the screenshot does, and keeps the spring sun inside a phone's frame.

**The sun.** For a declination of +9.6° (mid April, cherry blossom) at this latitude, the sun is at azimuth 275.8° when 8° up, 279.2° at 4°, **282.7° on the horizon** and 286.3° at 4° below. It sinks down and to the right, 17° to 24° left of the middle of the picture; the picture starts with it 8.6° up and moves it along that line. For the snowy version the declination is −12.5° (mid February): 245.8° at 8° up, **253.4° on the horizon**. That is left of a phone's frame (which starts at 259.5°), so on a phone the winter evening has no sun disc, only its glow from the left edge; on a wide picture the disc stands at the far left. That is how it is in winter.

**From bearings to pixels.** The background is a cylindrical panorama: `x = centre + (bearing - 300) * ppd`, with `ppd = max(2.4, width / 130)` pixels per degree. A phone (195 px wide) shows 81° of the view, 259.5° to 340.5°; a laptop (320 px) shows 130°, 235° to 365°.

**What is in the frame.** The far shore is drawn as three flat planes that cannot be mistaken for one another:

| Plane | Looks like | After dark |
|---|---|---|
| The city (Manhattan), at the back | one row of tall pale violet towers on a low base (drawn half again taller than true in a tall picture, a third taller in a wide one, and never above about two thirds of the sky): setbacks, crowns, spires, water tanks, bands or piers on the fronts; taller at the left of a wide picture, where Midtown is, with four towers at their true bearings. It pales towards its foot | many small windows, cool and warm, coming on one by one and flickering now and then; red warning lights blinking on the tallest; their light lying long and broken on the river |
| The haze, between | a light band along the tops of the island's trees | |
| Roosevelt Island, in front | a low dark-green canopy on a pale sea wall; brick buildings (apartment slabs at the left, the long low hospital at the right); the Octagon in pale stone with its dome dead ahead; on a wide picture the canopy tapers to the water at about 362° with the lighthouse on the tip, and beyond it the city stands directly on the water | a row of warm lamps along the sea wall, each with a short reflection; few windows |

The sun's way down (274° to 284°) is kept free of towers, so the disc is whole until it is low.

**No bridge and no tram.** The Queensboro Bridge spans 205° to 239°. A phone's left edge is 259.5°; a laptop's is 235°, so 4° of the bridge's Manhattan end would be inside it. The picture leaves them out: at that distance they would be a few pixels at the very edge, behind the island's apartment blocks, and would read as noise. The lift bridge to the island is at about 220°, out of every frame.

**What is not from data.** The data has shorelines, not buildings. Which land is where, how wide it is and how far away are computed, and the named landmarks stand at their computed bearings. Heights are drawn for clarity, not to scale, and the individual buildings of the city's row come from a seeded hash. The foreground (bench, people, railing, trees) is drawn larger than life, as a camera a step behind the bench would have it.

## 2. Finding it, and why it cannot get in the way

The engine's "map spot" does four things (`app.js`). The mechanism is generic; the marker (hearts, heart cursor) is fixed.

1. **Hearts, only close up.** The spot shows only when the map is zoomed in to `SPOT_MPP` = 12 metres per CSS px or closer: a neighbourhood around the point, never the city or a borough, and never a map's home view. The scale is the same on every screen. It lies past the zoom where the whole column of hearts can be tapped on every NYC map and screen (18 to 53 m/px), so wherever hearts are drawn they open the egg, and where none are drawn nothing does. Three 3x3-pixel hearts rise eight pixels from the point every nine seconds and fade (they are in the air for 4.4 s; for 4.6 s there is nothing). With reduced motion one still heart shows for three seconds in nine. They are drawn into the map canvas, so labels and the answer panel are always above them. They are a pure function of the clock, drawn on the frames the loop paints anyway (about nine a second on an idle map): the spot never wakes the loop.
2. **Whose tap is it** (`spotHit`). The target is a disc on the column the hearts rise in: `SPOT_R` = 22 CSS px (a 44-pt target) round the point `SPOT_UP` = 5 game px above the emitter, and never wider than `SPOT_M` = 600 m on the map. Inside the disc:
   - water and surrounding land belong to the spot, unless `pick()` would give the tap to a small target through its fingertip margin (a marker, a tiny place, a subway station): that one keeps it;
   - a pixel of a place to name belongs to the spot only when the place can spare it: the place is not tiny, is not picked through a layer (stations), and the disc covers less than `SPOT_SHARE` = 10% of the pixels the place has on screen. Otherwise the place keeps the tap.
   - The target exists only where the hearts are drawn (zoomed in past `SPOT_MPP`, the point on screen and clear of the header and the answer panel); there a tap anywhere on the rising hearts opens it, on all three maps. Setting `SPOT_SHARE` to 0 restores "a spot never takes a pixel of a place".
   - The mouse uses the same test, and the cursor turns into the pixel heart exactly where a click would open the spot.
   - Not on the home screen (a tap there means Play), not while paused or during a transition.
3. **Keyboard.** `#spot` is a button with no pointer events standing on the target; it shows only when focused. Tab reaches it, Enter opens. Its label is "A little surprise".
4. **Opening.** The clock is held exactly as for Settings (`holdTimer`), the view eases in on the point, and `egg.js` takes over. When it closes, the view eases back and is then set to the saved numbers, so the game is where it was: same view, same selection, same typed letters, same time. A spot may keep one short string in the save (`save.spot[id]`, whitelisted on load, exported with backups); the bench keeps the version last shown.

## 3. The picture

`KM_EGG.frame(W, H, T, { mood })` draws the picture for a size, a version and a scene time and keeps nothing between frames but caches, so any moment can be drawn on its own. It is drawn at the same CSS pixels per game pixel as the maps and scaled by whole numbers. A window too small for it (under 180 game pixels high or 150 wide) gets smaller pixels.

| Seconds | |
|---|---|
| 0 | they look out; petals drift (snow falls) |
| 3.4, 4.3 | one glances at the other, who turns |
| 5.0 to 6.2 | they lean together |
| 6.2 to 8.8 | the kiss; a few small hearts float up |
| 10.3 to 11.9 | an arm comes up and round; from 11.5 a head comes to rest on a shoulder |
| 17 to 19 | his head tips to rest against hers; then they sit like that (a slow breathing idle) |
| 14 to 30 | the sun goes down along its line; the sky turns from gold to rose (the evening after the settle runs 35% faster than the light was first drawn for: `warp(T)`) |
| 30 to 41 | dusk; the park lamp flickers on at 19 s; windows come on one by one, the first stars |
| 41 on | it holds there; a small "again" button has appeared |

It runs 24 frames a second while they move (to 19.3 s, the end of the story: `TL.moved`), 12 after that and 8 once dusk has settled, sleeping on a timer between frames. While the page is hidden nothing runs and the story's clock stands still. A frame costs a few milliseconds on the test VM (limit in the test: 25 ms).

**Two versions.** A button at the top left switches between them (all the picture's buttons sit along the top edge, away from the bottom edge, where a phone's browser bar and home gesture swallow taps; it dims while a switch runs but never goes, and every tap counts, also during the opening dissolve); it shows the version it switches to (a snowflake, a blossom) and says so in its label. The switch is a wipe on the pixel grid, down for snow and up for spring, every pixel wholly one version or the other; the story goes on from the same moment, and "again" restarts in the version showing. The first opening is the spring sunset; after that, the version last shown.

| | Spring sunset | Snowy evening |
|---|---|---|
| Sky | gold to rose to violet; the April sun | pale winter afternoon to blue hour to night; the February sun's glow from the left; a thin moon in the tall picture |
| Trees | small ornamental cherries in blossom (Okame and Kwanzan line the Rainey Park promenade), in clumps, lit from below left; in the tall picture they frame the two of them | bare limbs with snow along their upper sides |
| Ground | path, paved pad, grass, fallen petals | trodden snow with footprints, drifts |
| Bench, railing | green slats, iron | snow on the top slat and the seat's edge except where they sit, on the rail and the posts |
| River | the sky upside down in bands, the sun's path in short dashes | steel blue, drifting ice |
| Extra | petals on the air, one comes to rest on the bench | three layers of falling snow (the smallest fall behind the two of them, of the big ones half do and the rest show dimmer on their backs); the park lamp lights a warm pool on the snow and the flakes inside its cone; a breath in the cold as they part; from dusk, snow settles on their shoulders (2 px deep where a shoulder is flat) |
| Clothes | her black top with big cream polka dots; his blue, cream and rust plaid button-up | her brown coat with a fur collar; his quilted dark puffer, the plaid collar showing |

Both: the lights of the far shore as in section 1, a few birds crossing the evening sky, and after dark the lights of a plane. A small boat goes by behind the railing now and then (right to left on a 90 s cycle, waterline on one water row, rocking 1 px on its own beat; the hull a step darker than the water under it, a pale stone cabin, a lit window after dusk and lit gunwale lights at night, a short wake; its place is a pure function of T). While the sun is up the bench throws a long shadow towards us, away from the sun and striped by its slats, shortening as the sun sinks. Once the park lamp is on it rims the right-hand edges of the two of them, the tops of his hair and right shoulder, and the bench's right end; its pool on the ground reaches the bench end, which keeps a strip of it in shadow to the left. In the spring sunset the low sun ahead of them puts a warm line along their tops; on the snowy night the sky's cool light does. The Octagon stands right behind their heads at its true bearing, so the whole building is kept in the far grey (only its lit corners are pale stone), and does not ring the heads. In the tall picture the cherry lobes that lean into the gap over the skyline sit one value step down (the brightest pink stays outside and above), the lowest are lifted clear of the skyline with small blossom clusters along the twigs they leave, the bottom 50 px of ground lie in the trees' shadow, and two paving seams lead from the lower corners to the bench legs.

**The two figures** are hand-animated, frame by frame, in Aseprite: `art/egg/couple-spring.aseprite` and `art/egg/couple-snow.aseprite`, 91 frames of 64 x 67 game pixels each, one frame holding both of them so that who lies over whom is drawn, not computed. The two files are the same bodies, poses and timing; only the clothes differ. Their likeness: she has long straight black hair with a centre part, winged eyeliner and hoop earrings; he is taller (his crown 4 px over hers sitting up, 1 px in the kiss), with a very short sandy-blonde buzz cut, a trimmed beard a little warmer than his hair, fair skin, light eyes and a small hoop earring. The heads were first drawn as model sheets (`art/egg/figures-her.aseprite`, `figures-him.aseprite`: from behind, turning, in profile, in the kiss; 19 x 20 each, 15 colours, `palettes/egg-her.hex`, `palettes/egg-him.hex`) and the animation uses exactly those heads (egg_motion checks it). The Aseprite tags are the motions: `look` (idle: breathing, a stir of her hair), `glance`, `turn`, `lean`, `kiss`, `part`, `settle` (his arm comes up behind her and over her far shoulder, her head comes to his shoulder), `rest` (idle), `nuzzle` (his head tips to hers) and `end` (the closing idle, looped). Frame durations come from the art: `egg.js` builds a timeline table from them (when each frame starts), so `frame(W, H, T)` stays a pure function of time; after the story the `end` idle loops, and a still picture (reduced motion, tests) shows the first, named frame of an idle. Every colour of the art names a foreground material (the `<png>.keys.json` sidecar next to each export), so the scene's light tints them like the bench (tint class `p`). Late in the snowy evening `egg.js` adds snow above the top of their coats. To change them: edit the `.aseprite`, export with `globe_frames.lua` (rows layout, scale 1) and regenerate with `png_to_sp.py --emit`; `tools/checks/egg_motion.py` and egg_test section 10 check that every frame the timeline picks exists, the tags run in story order, both versions match, both of them stay seated in every frame, he stays the taller, nothing pops at 24 frames a second, and the seated bodies below the bench back change at most 12% of their colours from one frame to the next (a redrawn coat or pattern that pops while its outline holds).

**Two compositions, one geometry.** The picture is laid out for the shape of the screen, not cropped from a master image:

| | Tall (height over 1.15 x width) | Wide |
|---|---|---|
| Horizon | 64% down: a tall sky, the trees arching over it from both sides | 47% down |
| Trees | close to the bench, limbs reaching to the top of the screen | farther apart (38% and 36% of the width from the middle), so the sun stands between them |
| Ground | more path in front of the bench | less |
| Across | 81 to 85 degrees | 114 to 130 degrees: more of the island and the skyline at both ends |

The scale of the figures, the bearings and the pixels per degree rule are the same in both, and in both the trees keep clear of the sun's way down and of the two heads. Sizes checked: 390x844 and 844x390 (phone), 1280x800 and 1440x900 (laptop), 1024x1366 and 1366x1024 (tablet). Turning the device while the picture is open lays it out again for the new shape; the story's clock is not touched.

**Leaving:** the ✕, or Escape. The picture leaves as it came: a dissolve on the pixel grid that spreads from the point, every pixel wholly map or wholly picture.

**Reduced motion:** no zoom, a plain fade, and the story as four still pictures that fade into one another (look, kiss with one still heart, settle, dusk). No petals, no falling snow (a still scatter of flakes), no flying hearts, no shimmer; the version switch is a short fade; once the last still is up nothing runs at all.

**Sound:** two soft notes at the kiss, through the game's own sound switch (the "right answer" sound); silent when sounds are off. Switching version does not play them again.

**Art sources:** no photograph, and nothing derived from one by machine, is in the repository. The scene is drawn in code; the two figures are drawn by hand in `art/egg/`. A private reference photo was looked at for likeness only and is not copied, cropped or committed. Research notes and sources for the setting: `docs/art/reviews/2026-12-05/easter-egg/notes.md`.
