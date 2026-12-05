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

## How it plays

- **Play** (or Learn) flies the card's globe down to the UN (`toUN`, `UN_AT`), then the globe dissolves into the plaza from the middle of the open screen (`plazaIn`). **Back** dissolves the plaza into the globe over New York, which flies home with the card up (`plazaOut`). The card is `busy` during both flights.
- A random country still to name is asked; its flag is shown in the panel. A right answer (or "Stuck? Show me (+30 s)") pans the row to that country's pole and raises its flag (`KM_PLAZA.raise`); the next flag is asked at once.
- The keyboard stays up (its hide key is gone, Escape pauses instead of clearing the flag).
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

## The flag in the panel

`drawFlag` draws the flag file into a canvas at most 48 pixels wide and 32 high (3:2 fills it, a wider flag is less high, a narrower one less wide) inside a box of that size, shown at a whole number of device pixels per pixel (`flagScale`: about 3, 2 on a computer or a landscape phone), nearest-neighbour. Detail smaller than a pixel (a coat of arms) becomes a spot of colour: the colours and layout are what is asked.

The web version keeps every flag it shows (`sw.js`), and the game fetches all of them one at a time in the background while it is played (`warmFlags`), so it works offline after one game.

## Tests

`tools/vt` reads the game from the app (`KM_TEST.games()`). `kmh.SCENES` marks it as played in a scene: the map, motion, sprites, perf and theme checks skip it (its map is the world's, tested there), its goldens are browse and play, and `Game.enter` runs the flight and the dissolve (stepping the frozen clock). Its data checks read the world's file (`SAME_MAP`). `flows.plaza` plays it: the plaza covers the map, opaque with no partial alpha; a right answer raises that flag on screen; the row is alphabetical; a tap on the flag opens its card; Back returns to the card. `flows.learn` taps a flag in the plaza. Hooks (`?dbg`): `KM_PLAZA.state()`, `visible()`, `order()`, `hold(T)`, `panTo(i)`.
