# World Flags

A game next to The World in the carousel. A flag appears in the answer panel, you type the country, and that country fills in on the globe.

| | |
|---|---|
| Key | `flg` (`LV.flg` in `web/js/app.js`) |
| Places | the world game's countries, except Northern Ireland (198). It has no official flag, so it is drawn on the map but never asked (`NO_OWN_FLAG`). England, Scotland and Wales have theirs |
| Data | none of its own: `LV.flg.src = 'world'`, so the map, the facts (and each place's flag file) and the answer words are the world's (`SRC(L)`) |
| Map | the world's globe, home view, sea, landscape and themes (`isWorld(L)`). `geo: 'world'` makes it a sibling of the world game (`docs/siblings.md`): switching between them keeps the view and dissolves, no flight |
| Progress and best time | its own (`save.prog.flg`, `save.best.flg`), like every game |

## How it plays

- Starting the game picks a random country still to name and shows its flag. A right answer fills the country in, turns the globe to it (the zoom stays) and shows the next flag at once. "Stuck? Show me (+30 s)" does the same for a country you give up on.
- The map never shows which country is asked: the selected place is not drawn (`P.vsel` is -1 in this game, `P.sel` still holds it), a tap on a country still to name does nothing, and nothing frames or labels it. A tap on a named country opens its card, as everywhere.
- The keyboard stays up (its hide key is gone), so the panel and the globe keep one size: the whole globe fits above the panel and the keyboard.
- Typing, spelling help, the wrong-answer hints and the "four countries of the UK" hint are the world game's.
- The progress counter's continents panel picks the next flag from that continent. "Find one I missed" does not exist here (a flag is always asked).
- Learn opens the same map as the world game's Learn (everything named, a tap opens the card).

## The flag picture

`web/flags/<code>.svg` (or `.png`), the same files as the cards. `drawFlag` draws the flag into a canvas at most 48 pixels wide and 32 high (3:2 fills it, a wider flag is less high, a narrower one less wide) inside a box of that size, and the canvas is shown at a whole number of device pixels per pixel (`flagScale`: about 3, 2 on a computer or a landscape phone), `image-rendering: pixelated`. So it is a pixel flag like everything else, and detail that is smaller than a pixel (a coat of arms) blurs to a spot of colour: the colours and layout are what is asked.

The web version keeps every flag it shows (`sw.js`), and the game fetches all of them one at a time in the background while it is played (`warmFlags`), so it works offline after one game.

## Tests

`tools/vt` reads the game from the app (`KM_TEST.games()`); its data checks read the world's file (`SAME_MAP` in `tools/vt/kmh.py`). A test that picks a place calls `Game.pick_one()`: it presses "Find one I missed" except in this game, where a flag is selected already.
