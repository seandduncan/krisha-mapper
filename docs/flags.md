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

## Tests

`tools/vt` reads the game from the app (`KM_TEST.games()`). `kmh.SCENES` marks it as played in a scene: the map, motion, sprites, perf and theme checks skip it (its map is the world's, tested there), its goldens are browse and play, and `Game.enter` runs the flight and the dissolve (stepping the frozen clock). Its data checks read the world's file (`SAME_MAP`). `flows.flag_modes` covers the questions and views (a pole asks its flag; Find the flag offers Chad's lookalikes; Lookalikes explains; a tap on the globe answers; the view switch), `flows.plaza_board` the board (fits, opaque, a tap on Kenya lands on Kenya lit, Escape, Ctrl + wheel). `flows.plaza` plays it: the plaza covers the map, opaque with no partial alpha; a right answer raises that flag on screen; the row is alphabetical; a tap on the flag opens its card; Back returns to the card. `flows.learn` taps a flag in the plaza. Hooks (`?dbg`): `KM_PLAZA.state()`, `visible()`, `order()`, `hold(T)`, `panTo(i)`.
