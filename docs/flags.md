# World Flags

A game next to The World in the carousel. It is played on the world's globe: a flag appears in the answer panel and you name its country, by typing it or by tapping it on the globe. Each country named gets a small pixel flag on the globe, and its flag goes up on its pole at the United Nations in New York, where the flags you have collected fly.

| | |
|---|---|
| Key | `flg` (`LV.flg` in `web/js/app.js`) |
| Places | the world game's countries, except Northern Ireland (198). It has no official flag, so it is never asked (`NO_OWN_FLAG`). England, Scotland and Wales have theirs |
| Data | none of its own: `LV.flg.src = 'world'`, so the facts (and each place's flag file) and the answer words are the world's (`SRC(L)`) |
| Card | the world's globe, home view, themes (`isWorld(L)`). `geo: 'world'` makes it a sibling of the world game (`docs/siblings.md`): switching between them on the carousel keeps the view and dissolves, no flight |
| Scene | `web/js/plaza.js` (`KM_PLAZA`): the UN plaza, drawn in code. The collection, Learn and the finale; never where you play |
| Progress and best time | its own (`save.prog.flg`, `save.best.flg`), like every game: **one** list of countries named, whichever way they were named. Its "How to play" is its own too (`save.tipFlag`) |

## Two ways to name a country, one count

A bar at the top of the panel chooses the kind of question (`save.flagQ`, kept): Name the flag, Find the flag, Lookalikes, and the **UN** button.

| | |
|---|---|
| **Name the flag** | a flag is shown; type its country |
| **Find the flag** | a flag is shown; tap its country on the globe. A wrong tap names the country tapped. No answer box, no keyboard |
| **Lookalikes** | practice: "Which one is Chad?" among two to four flags that are easy to confuse; afterwards a line says how to tell them apart. It never changes the progress (it keeps a streak) |

- Name the flag and Find the flag ask from the same pool (a random country not yet named) and add to the same count (`P.solved`, and `P.rev` for "Show me"): the header's `n / 198 named`. A country named one way is never asked the other way. Switching between the two keeps the flag asked.
- Skip offers another flag. The counter's continents panel picks the next flag from one continent. "Stuck? Show me (+30 s)" works in both.
- Lookalikes stays as optional practice. Reason: its sets are the hardest part of learning flags, and as practice it can repeat a set or ask a country already named, which a counted mode could not. The owner may want it to count; it would then need its own rule for what "named" means for a two-flag set.
- The flags to choose from in Lookalikes always keep twins apart (flags identical in these files: Indonesia and Monaco, `KM_FLAG_TWINS`); either counts as right. Keys on a computer: 1-4 pick a flag tile.
- The keyboard's hide key (or dragging the panel down) hides the keyboard and keeps the flag; a tap on the answer box or the flag brings it back. Screens under 700 px tall start with it down. Escape pauses instead of clearing the flag.
- Typing, spelling help, the wrong-answer hints and the "four countries of the UK" hint are the world game's.

Saves from before 2026-12-05 carry over (`sanitize`): `prog.flg` is unchanged (it was already one list); `flagQ: 'pick'` (the old Find the flag: choose a country, then its flag from four) becomes `'find'`; `flagView` (the old UN or globe choice of view) is dropped.

## Flags after a right answer

- **On the globe:** a pixel flag on a dark pole at the country's centre, with a gold finial and a dark outline round the cloth so a white flag reads on light land (`globeFlags`). **The flags grow with the zoom** (owner's request, 2026-12-06), a whole cloth size at a time: 9 x 6 on the whole globe, then 12 x 8, 15 x 10, 18 x 12 and the 24 x 16 close-up (`GF`, by the globe's zoom), so they animate with the map as it zooms in and out. Below the close-up they are the flat cloth (`KM_FLAGART.flat`: true colours, outlined; the 9 x 6 and 6 x 4 waves broke small flags up into smudges and left them resting in a bent pose). The close-up is the Aseprite waving flag: it waves for six seconds after a flag goes up and for 2.6 s when the zoom reaches the close-up, then rests flat (`WAVE_MS`, `WAVE_FOR`). A flag just named climbs its pole (`RAISE_MS`, 0.7 s). Readable, never a crowd: a flag whose box would touch one already drawn is left out (the one just named first, then the ones drawn a moment ago, so zooming and turning don't make them flicker, then the largest countries), and none is drawn near the rim. Under reduced motion they never wave or climb. The globe also turns to the country (`flagShow`).
- **Where the pixels come from:** one adapter, `flagArt(code, w, h, t)` in `app.js` (also `window.KM_FLAGPX`): the Aseprite flag art (`web/js/gen/flags.js`, `KM_FLAGART.frame(code, w, h, t)`, waving) when it is there, else the plaza's reduction of the flag file (`KM_PLAZA.reduce`) with the plaza's block wave. A page opened from `file://` (the tests) may not read an SVG's pixels: a plain cloth stands in there.

## The UN: the flags collected

- **The UN button** (in the bar, during play): the globe flies down to the UN, the globe dissolves into the plaza (`toUN`, `plazaIn`), and every country named has its flag up. The panel shrinks to the bar and a line ("12 of 198 flags fly at the UN"); the timer waits; **Globe** (the same button) or Escape dissolves the plaza and flies out to the whole world (`leaveUN`), and the same flag is asked again.
- **The finale:** the last country named, the globe flies to the UN and the plaza opens with every flag up; then the win dialog shows over it.
- **Learn** is the plaza with every flag up. A tap on a raised flag opens its country's card, in Learn and at the UN. Play from Learn flies out to the globe.
- **No spoilers.** At the UN a bare pole does nothing: a tap neither asks its flag nor shows anything (before 2026-12-05 it asked that pole's flag, so the pole's place in the A-Z row gave the answer's initial away), and only a raised flag shows a hover. On the board the label line names only countries named; an unnamed cell says "Not named yet". Checked by `flows.plaza_spoilers`.
- **Back** at the UN dissolves the plaza into the globe over New York, which flies home with the card up (`plazaOut`). The card is `busy` during flights.
- While the plaza is up the map sleeps under it (`update()` returns at once while `KM_PLAZA.covers()`), and the zoom buttons, minimap and map spot are hidden (`#main.plaza`).

## The plaza (`web/js/plaza.js`)

Seen from across First Avenue, looking east. Every country has a pole in one row, alphabetical as at the real UN (Afghanistan at the north end, on the left). 198 flags must never crowd the picture:

- every flag is one size at a time (the UN flies them all at one size too), on evenly spaced poles. An empty pole is a thin line with a gold finial;
- **the street zooms** (owner's request, 2026-12-06): five steps (`ZL`), 9 x 6 flags 12 px apart, 12 x 8 (16), 15 x 10 (20), 18 x 12 (24) and the 24 x 16 close-up (30). It opens at the largest step that shows at least five poles (18 x 12 on a phone, the close-up on a computer, `zHome`). A pinch moves through the steps with the fingers (a step for every 1.3 times), the pole between them staying put; the map's + and - buttons (shown at the UN in a row on the road, beside the board button) and Ctrl/Cmd + wheel move a step at a time; out past the smallest step opens the board. The close-up is the Aseprite waving flag; the smaller steps are the flat cloth (`KM_FLAGART.flat`); from 15 x 10 up its last two columns drop a pixel now and then, in true colours, one phase per flag, so stripes and emblems stay whole;
- the row is longer than the screen and pans: drag (with a fling), the wheel, or the overview strip. The buildings behind move at 0.12 of the speed, the trees at 0.5, the far skyline at 0.05;
- brass letters on plaques on the low wall mark where each initial begins;
- the overview strip under the street shows the whole row, grouped by initial (a gap between letters): a raised flag's colour on its lower row, a dark slot for a bare pole, a bracket over the part on screen. A tap or drag on it pans there;
- the flags fly above the tree crowns, against the sky and the Secretariat's glass (the pole grows with the flag size).

Behind the plaza: the General Assembly (concave roof, small dome) to the north, the Conference Building, the Secretariat (green glass with three dark mechanical bands, white marble ends) and the Dag Hammarskjöld Library; Long Island City in haze; a few slow clouds; yellow cabs heading uptown. Light from the top left.

The picture is a pure function `frame(W, H, T, st)` of its size, the scroll, which flags are up and the scene time, on the same pixel lattice as the globe (`pxScale(3)` CSS pixels per pixel), nearest-neighbour, every pixel alpha 0 or 255. The flag files are reduced to 9 x 6 by drawing them 4x larger and giving each 4 x 4 block its most common colour (`reduce`), so stripes and fields stay flat; a mostly see-through block stays see-through (Nepal). Under reduced motion nothing moves: no wave, no cabs, no raise animation, no sparkle; the dissolve becomes a fade.

The UN buildings are drawn in code as part of the street scene, like the bench scene's skyline. They are iconic landmarks, so an Aseprite version (`art/nyc/landmarks/`, through `tools/aseprite/png_to_sp.py`) should replace `drawUN()` when the art is drawn on the Mac.

## The board (the roll-call board)

The street is 198 poles long (17 to 46 phone screens, by its zoom). A button in the road corner (`#plzall`; or pinching out past the street's smallest step on a phone, Ctrl/Cmd + wheel or a trackpad pinch on a computer) opens the board: all 198 countries on one screen, the overview strip grown big. Small poles with small flags, A to Z in wrapped lines on dark navy, a brass plaque where each initial begins; a bare pole is a slate line, a named country has a light pole, a gold finial and its flag (reduced from the flag file like the street's, `miniPix`). A label line over its top (DOM, UI font) names the country under the finger or pointer, if it is named (an unnamed cell says only "Not named yet": no spoilers), and counts the flags up. A slate underline marks the part the street shows.

- It never scrolls: its cell size is the largest of a ladder of whole-pixel sizes that fits the room (`LADDER`: flags 5x3, 4x3, 4x3 tighter, 3x2). Lines that pass the button stop short of it.
- A tap (or press, slide and lift) on a country: the street jumps to its pole under the board, the board dissolves away from that cell (300 ms, the plaza's distance-plus-Bayer order) and the pole is lit (a palette swap and sparks). A tap on a letter goes to that letter's first country. A tap above the board, the button, pinch out, Ctrl/Cmd + wheel up or Escape closes it (Escape closes the board before it leaves the UN).
- Board = where, street = which: the board never chooses or answers. Neither does the street: the questions are asked on the globe.
- Opening and closing wipe in six whole-pixel steps (180 ms). Reduced motion: cuts, and the picked pole stays lit until the next touch. While the board is up it is still (it redraws only when touched).
- Designed by a design agent after research (semantic zoom, alphabet scrubbers, carousel and pinch studies); the spec is in the commit message of the change that added it.

## The flag in the panel

**The flag asked is the real flag file, not pixel art.** The owner decided this on 2026-12-05 as a deliberate exception to the pixel-art rules (`docs/art/style-guide.md`): a question about a flag must show the flag exactly, for the clearest view of its colours, layout and emblem. `drawFlag` shows the SVG in an `<img>` (`#flagc`) at its own proportions, as large as fits a fixed 3:2 box (48 x 32 units of `flagScale`: about 144 x 96 CSS pixels on a phone, 120 x 80 on a computer or a landscape phone), smooth (`image-rendering: auto`), with a faint outline so a white flag keeps its edge. The box never changes size between flags. Lookalikes' tiles show the real flags the same way. Pixel flags appear only after a correct guess (on the globe and at the UN).

The web version keeps every flag it shows (`sw.js`), and the game fetches all of them one at a time in the background while it is played (`warmFlags`), so it works offline after one game.

## Pixel flags

Every flag outside the question panel (plaza, board, globe marker, a reward) is a waving pixel flag in the style of
classic pixel flag icons: a cloth in two or three soft vertical folds, each fold a lit band and a shaded band across every
stripe and emblem, a dark outline, the fly edge stepped to the wave, on a pole with a gold finial. The folds travel from
the hoist to the fly in a loop. (The question panel shows the real flag file at full fidelity: docs/art/style-guide.md.)

**How a flag is made** (hybrid; 199 hand-drawn flags at six sizes is not realistic):

| Part | Source of truth | Made by |
|---|---|---|
| The wave of each waving size: per frame a y offset per column (the cloth's silhouette) and a light index per pixel (lit, mid, shade, deep) | `art/flags/wave-<w>x<h>.aseprite` (keys in `.png.keys.json`) | drawn in Aseprite |
| The pole and finial: frame 1 big (gold knob, 2 px grey shaft, outline), frame 2 small (1 px shaft, gold pixel); the last row is the shaft, repeated | `art/flags/pole.aseprite` | drawn in Aseprite |
| Each country's cloth at each size | `web/flags/<code>.svg` -> `art/flags/cloth/cloth-<w>x<h>.png` (atlas, `index.json`) | `tools/aseprite/flag_cloth.py`: Chromium draws the SVG large, each pixel snaps to the flag's own palette, each cloth pixel takes the colour that covers most of it; an emblem colour that would vanish keeps its best pixel. Never edited |
| A flag that reads badly at a size | `art/flags/fix/<code>-<w>x<h>.aseprite` | redrawn in Aseprite in the flag's own colours (`palettes/flags-cloth.hex`, checked by `check_art.py`); wins over the atlas |
| The light ramps | each cloth colour | `flags_gen.py`: mid is the true colour; lit lighter and a little warmer, shade and deep darker and a little cooler |

`tools/aseprite/export_flags.sh` exports the `.aseprite` files (with `globe_frames.lua`) and runs
`tools/aseprite/flags_gen.py --emit`, which writes `web/js/gen/flags.js` (data plus `tools/aseprite/flags_runtime.js`).
`flags_gen.py --check` (CI, `sprites.yml`) fails when the module, an export or (with Aseprite installed) a `.aseprite`
disagree. `flag_cloth.py --check` re-renders the atlases (needs Playwright). `tools/aseprite/flags_preview.py OUT.gif`
draws a review GIF with the game's own module.

**Sizes** (cloth, in game pixels; all flags are stretched to the size, as the UN flies them all at one size):

| Size | Use | Motion | Box (`box(w, h)`) |
|---|---|---|---|
| 24 x 16 | the close-up: the plaza's and the globe's biggest zoom step | 8 frames, 110 ms (0.88 s); two folds, crest and trough 1 px each way | 25 x 20, cloth at (0, 2) |
| 12 x 8, 15 x 10, 18 x 12 | the zoom steps between (plaza street, globe) | still: drawn with `flat` (outlined) | `flat`: w + 1 x h + 2, cloth at (0, 1) |
| 9 x 6 | the plaza street's and the globe's smallest step | 6 frames, 130 ms (0.78 s); a 1 px dip that enters at the hoist. Not used by the game since 2026-12-06 (`flat` instead) | 10 x 9, cloth at (0, 1) |
| 6 x 4 | (was a globe marker) | 6 frames, 140 ms (0.84 s); as 9 x 6. Not used | 7 x 7, cloth at (0, 1) |
| 5 x 3, 4 x 3, 3 x 2 | the board | still: flat true colours, no outline | the cloth size, at (0, 0) |

**Hand-corrected** (`KM_FLAGART.fixed`): United States 9x6 and 6x4 (canton and whole stripes), Canada 24x16 and 9x6
(a maple leaf) and 6x4 (a centred red mark), Turkey 9x6 and 6x4 (crescent and star were lost), Nepal 9x6 and 6x4 (the two pennants, moon
and sun; the outline is its border), South Korea 9x6 (taegeuk and the four trigrams), Lebanon 9x6 (thin red stripes,
1:4:1, and the cedar), Cyprus 9x6 (the island and the olive branches), Japan 9x6 (a round disc), North
Macedonia 9x6 and 6x4 (the sun and its rays; reduced, it was a checkerboard), Saudi Arabia 9x6 (two white lines for
the inscription and the sword, no pseudo-letters), Tunisia 9x6 (the white disc with the red crescent). The lookalikes
(`web/maps/flag_lookalikes.js`) needed no fix: the cloths keep each file's exact colours, so Chad's darker blue and
deeper yellow stay apart from Romania's, Ireland and Côte d'Ivoire keep their hoist colours, and Indonesia and Monaco differ only
in their files' reds, as the files do.

**API** (`window.KM_FLAGART`, from `web/js/gen/flags.js`; stable, other code adapts to it):

- `sizes` — `[[3,2],[4,3],[5,3],[6,4],[9,6],[24,16]]`. Other sizes return null.
- `has(code)` — a pixel flag exists for this flag code (a country's `flag` field, e.g. `'fr'`, `'gb-sct'`; an extension is ignored).
- `box(w, h)` — `{ w, h, x, y }`: the size of every frame of that cloth size (outline and wave room included) and where
  the cloth's hoist top-left sits at rest. The pole stands in column `x - 1`.
- `flat(code, w, h)` / `flatFrame(code, w, h)` — the flag still, in its true colours, with the dark outline on the top,
  bottom and fly edges (`{ data, w: w + 1, h: h + 2, x: 0, y: 1 }`, or a canvas). Any size with a cloth. The game's
  flags below the close-up are drawn with it.
- `pix(code, w, h, t)` — `{ data, w, h, x, y }`: the flag at time `t` (seconds) as RGBA (`Uint8ClampedArray`, every
  alpha 0 or 255), cached; don't write into it. Add a per-flag phase to `t` so flags don't wave in step. `t = 0` is the
  rest frame (the middle of the cloth is lit or plain, never shaded): use it under reduced motion and while a flag is
  being raised. A pure function of `t`.
- `frame(code, w, h, t)` — the same as a canvas (cached; don't draw into it). Draw it at whole pixels, scaled by an
  integer, `imageSmoothingEnabled = false`.
- `period(w, h)` — the loop in seconds; `waves(w, h)` — whether that size moves.
- `main(code)` — `[r, g, b]`, the cloth's most common colour (the plaza's overview strip).
- `pole(len, big)` / `polePix(len, big)` — a pole `len` rows long with its finial on top (big: for 24x16; small: 1 px).
  `polePix(...).x` is its column that stands at the flag box's `x - 1`.
- `colors` — the pole's and outline's colours by key (`outline`, `gold`, `goldHi`, `goldShade`, `pole`, `poleShade`), for
  palette swaps (a lit pole).
- `fixed` — the hand-corrected cells, `'<code>-<w>x<h>'`.

`plaza.js` draws the street's flags (`flat`, or `pix` at the close-up, phase `0.37 s` per pole), the board's still ones and the overview strip's
colour (`main`) from it; a flag the art lacks falls back to its reduced flag file.

## Tests

`tools/vt` reads the game from the app (`KM_TEST.games()`). `kmh.SCENES` marks it as having a scene: the map, motion, sprites, perf and theme checks skip it (its map is the world's, tested there), its goldens are browse and play (play is the globe with the flag panel), and `Game.enter` waits for the plaza only in Learn. Its data checks read the world's file (`SAME_MAP`). Flows:
- `flows.flag_modes`: an old save (`flagQ: 'pick'`, `flagView`, three countries) opens in Find the flag with its three; Find the flag shows the flag file and no answer box, a wrong tap names the country tapped and does not count, a right tap counts; Name the flag adds to the same count, and the header shows it; Lookalikes explains and does not count.
- `flows.plaza`: no plaza during play; a right answer puts a flag on the globe; the UN button covers the map with the plaza (opaque, no partial alpha) with that flag on screen; a tap on it opens its card; Globe goes back to the same question; Back returns to the card.
- `flows.plaza_spoilers` (the owner's report): pointing at or pressing an unnamed cell on the board names nothing, a tap on a bare pole does not change the question; a named cell is named.
- `flows.plaza_board`: the board fits, opaque, a tap on Kenya lands on Kenya lit, Escape closes the board first, Ctrl + wheel opens it.
- `flows.flag_finale`: every country named, the plaza opens with flags up, then the win dialog.
- `flows.learn` taps a flag in the plaza.
- `flows.plaza_touch` (phone): after a finger the page never heard lift, one finger still pans the street; a pinch in makes the flags bigger, a small pinch out smaller.
- `flows.touch_ghost` (every phone `_ui` run, on the map): the same lost finger must not turn one-finger drags into zooming or stop pinches.

Hooks (`?dbg`): `KM_PLAZA.state()`, `visible()`, `order()`, `hold(T)`, `panTo(i)`; the globe's flags drawn are in `#pc._s.gflags`.
