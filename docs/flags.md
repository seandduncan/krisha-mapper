# World Flags

A game next to The World in the carousel. It is played at the United Nations in New York: a flag appears in the answer panel, you type the country, and that country's flag goes up on its pole in front of the UN.

| | |
|---|---|
| Key | `flg` (`LV.flg` in `web/js/app.js`) |
| Places | the world game's countries, except Northern Ireland (198). It has no official flag, so it is never asked (`NO_OWN_FLAG`). England, Scotland and Wales have theirs |
| Data | none of its own: `LV.flg.src = 'world'`, so the facts (and each place's flag file) and the answer words are the world's (`SRC(L)`) |
| Card | the world's globe, home view, themes (`isWorld(L)`). `geo: 'world'` makes it a sibling of the world game (`docs/siblings.md`): switching between them on the carousel keeps the view and dissolves, no flight |
| Scene | `web/js/plaza.js` (`KM_PLAZA`): the UN plaza, drawn in code |
| Progress and best time | its own (`save.prog.flg`, `save.best.flg`), like every game. Its "How to play" is its own too (`save.tipFlag`) |

## Two views, three kinds of question

A bar at the top of the panel chooses the kind of question and the view (`save.flagQ`, `save.flagView`, both kept):

| | UN plaza (by name: one A-Z row) | Globe (by place) |
|---|---|---|
| **Name the flag** (flag to country) | a flag is shown, you type the country. A tap on a bare pole asks that pole's flag; Skip offers another | the same, or tap the country on the globe (a wrong tap names the country tapped) |
| **Find the flag** (country to flag) | tap any pole or type a country's name, then pick its flag from four | tap a country on the globe or type its name, then pick its flag from four |
| **Lookalikes** | "Which one is Chad?" among two to four flags that are easy to confuse; afterwards a line says how to tell them apart | the same |

- The four flags in Find the flag always include every lookalike of the country (`web/maps/flag_lookalikes.js`, `KM_LOOKALIKES`), then flags from its continent, then any. Twins (flags identical in these files: Indonesia and Monaco, `KM_FLAG_TWINS`) are never offered against each other, and either counts as right.
- Find the flag: right the first time names the country; right after a wrong pick counts as shown (like "Show me"). A wrong pick shows whose flag it was.
- Lookalikes is practice: it never changes the progress. It keeps a streak.
- The view switch: the plaza dissolves into the globe over New York, which flies out to the world; UN flies back and the plaza dissolves in. Play opens in the view last used.
- Keys on a computer: 1-4 pick a flag tile.

## How it plays

- **Play** (or Learn) in the UN view flies the card's globe down to the UN (`toUN`, `UN_AT`), then the globe dissolves into the plaza from the middle of the open screen (`plazaIn`). **Back** dissolves the plaza into the globe over New York, which flies home with the card up (`plazaOut`). The card is `busy` during both flights.
- A random country still to name is asked; its flag is shown in the panel. A right answer (or "Stuck? Show me (+30 s)") pans the row to that country's pole and raises its flag (`KM_PLAZA.raise`); the next flag is asked at once.
- The keyboard's hide key (or dragging the panel down) hides the keyboard and keeps the flag; a tap on the answer box or the flag brings it back. Screens under 700 px tall start with it down, so the plaza keeps 40% of the screen. Escape pauses instead of clearing the flag.
- Typing, spelling help, the wrong-answer hints and the "four countries of the UK" hint are the world game's.
- The progress counter's continents panel picks the next flag from that continent. "Find one I missed" does not exist here.
- Learn is the plaza with every flag up. A tap on a raised flag opens its country's card, in play and in Learn.
- While the plaza is up the map sleeps under it (`update()` returns at once while `KM_PLAZA.covers()`), and the zoom buttons, minimap and map spot are hidden (`#main.plaza`).

## The plaza (`web/js/plaza.js`)

Seen from across First Avenue, looking east. Every country has a pole in one row, alphabetical as at the real UN (Afghanistan at the north end, on the left). 198 flags must never crowd the picture:

- every flag is one size, 9 x 6 pixels (the UN flies them all at one size too), on poles 11 pixels apart. An empty pole is a thin line with a gold finial;
- the row is longer than the screen and pans: drag (with a fling), the wheel, or the overview strip. The buildings behind move at 0.12 of the speed, the trees at 0.5, the far skyline at 0.05;
- brass letters on plaques on the low wall mark where each initial begins;
- the overview strip under the street shows the whole row, grouped by initial (a gap between letters): a raised flag's colour on its lower row, a dark slot for a bare pole, a bracket over the part on screen. A tap or drag on it pans there;
- the flags fly above the tree crowns, against the sky and the Secretariat's glass. The wave keeps stripes whole: one phase per flag, only the fly end (three columns) drops a pixel as a block.

Behind the plaza: the General Assembly (concave roof, small dome) to the north, the Conference Building, the Secretariat (green glass with three dark mechanical bands, white marble ends) and the Dag Hammarskjöld Library; Long Island City in haze; a few slow clouds; yellow cabs heading uptown. Light from the top left.

The picture is a pure function `frame(W, H, T, st)` of its size, the scroll, which flags are up and the scene time, on the same pixel lattice as the globe (`pxScale(3)` CSS pixels per pixel), nearest-neighbour, every pixel alpha 0 or 255. The flag files are reduced to 9 x 6 by drawing them 4x larger and giving each 4 x 4 block its most common colour (`reduce`), so stripes and fields stay flat; a mostly see-through block stays see-through (Nepal). Under reduced motion nothing moves: no wave, no cabs, no raise animation, no sparkle; the dissolve becomes a fade.

The UN buildings are drawn in code as part of the street scene, like the bench scene's skyline. They are iconic landmarks, so an Aseprite version (`art/nyc/landmarks/`, through `tools/aseprite/png_to_sp.py`) should replace `drawUN()` when the art is drawn on the Mac.

## The board (the roll-call board)

The street is 198 poles long (about 17 phone screens). A button in the road corner (`#plzall`; or pinch in on a phone, Ctrl/Cmd + wheel or a trackpad pinch on a computer) opens the board: all 198 countries on one screen, the overview strip grown big. Small poles with small flags, A to Z in wrapped lines on dark navy, a brass plaque where each initial begins; a bare pole is a slate line, a named country has a light pole, a gold finial and its flag (reduced from the flag file like the street's, `miniPix`). A label line over its top (DOM, UI font) names the country under the finger or pointer and counts the flags up. A slate underline marks the part the street shows.

- It never scrolls: its cell size is the largest of a ladder of whole-pixel sizes that fits the room (`LADDER`: flags 5x3, 4x3, 4x3 tighter, 3x2). Lines that pass the button stop short of it.
- A tap (or press, slide and lift) on a country: the street jumps to its pole under the board, the board dissolves away from that cell (300 ms, the plaza's distance-plus-Bayer order) and the pole is lit (a palette swap and sparks). A tap on a letter goes to that letter's first country. A tap above the board, the button, pinch out, Ctrl/Cmd + wheel up or Escape closes it (Escape closes the board before it pauses the game).
- Board = where, street = which: the board never chooses or answers; that is always the full-size pole (or a typed name).
- Opening and closing wipe in six whole-pixel steps (180 ms). Reduced motion: cuts, and the picked pole stays lit until the next touch. While the board is up it is still (it redraws only when touched).
- Designed by a design agent after research (semantic zoom, alphabet scrubbers, carousel and pinch studies); the spec is in the commit message of the change that added it.

## The flag in the panel

`drawFlag` draws the flag file into a canvas at most 48 pixels wide and 32 high (3:2 fills it, a wider flag is less high, a narrower one less wide) inside a box of that size, shown at a whole number of device pixels per pixel (`flagScale`: about 3, 2 on a computer or a landscape phone), nearest-neighbour. Detail smaller than a pixel (a coat of arms) becomes a spot of colour: the colours and layout are what is asked.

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
| 24 x 16 | a reward / close-up | 8 frames, 110 ms (0.88 s); two folds, crest and trough 1 px each way | 25 x 20, cloth at (0, 2) |
| 9 x 6 | the plaza street | 6 frames, 130 ms (0.78 s); a 1 px dip that enters at the hoist | 10 x 9, cloth at (0, 1) |
| 6 x 4 | a globe marker | 6 frames, 140 ms (0.84 s); as 9 x 6 | 7 x 7, cloth at (0, 1) |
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

`plaza.js` draws the street's 9x6 flags (`pix`, phase `0.37 s` per pole), the board's still ones and the overview strip's
colour (`main`) from it; a flag the art lacks falls back to its reduced flag file.

## Tests

`tools/vt` reads the game from the app (`KM_TEST.games()`). `kmh.SCENES` marks it as played in a scene: the map, motion, sprites, perf and theme checks skip it (its map is the world's, tested there), its goldens are browse and play, and `Game.enter` runs the flight and the dissolve (stepping the frozen clock). Its data checks read the world's file (`SAME_MAP`). `flows.flag_modes` covers the questions and views (a pole asks its flag; Find the flag offers Chad's lookalikes; Lookalikes explains; a tap on the globe answers; the view switch), `flows.plaza_board` the board (fits, opaque, a tap on Kenya lands on Kenya lit, Escape, Ctrl + wheel). `flows.plaza` plays it: the plaza covers the map, opaque with no partial alpha; a right answer raises that flag on screen; the row is alphabetical; a tap on the flag opens its card; Back returns to the card. `flows.learn` taps a flag in the plaza. Hooks (`?dbg`): `KM_PLAZA.state()`, `visible()`, `order()`, `hold(T)`, `panTo(i)`.
