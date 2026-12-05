# Sibling games: one map, other borders

Two games are siblings when they are the same map with other borders, so switching between them should change only
the borders and fills, never the framing. They carry the same `geo` in `LV` (`web/js/app.js`).

| geo | Games | Why |
|---|---|---|
| `ph` | phi (major islands), php (provinces) | the same PSGC land; islands are provinces dissolved, plus the minor islands as one context feature |
| `us` | usa (states), usc (capitals) | the same globe: usc draws the 50 states as context under its capitals |
| `world` | world (countries), flg (flags) | the same globe and countries; the flag game has no data of its own (`LV.flg.src`), see `docs/flags.md` |

**Not siblings: nyc, nysub, nyhd.** They share the NYC land, but not a framing: nyhd opens zoomed in on Manhattan
(`HOMEBOX`), nysub's bounds take in the lines into Westchester and its map is drawn by the subway layer (stations and
lines, not filled places), and nyhd's districts cover a small part of the land, with the neighbourhoods as context.
Keeping one view across them would mean giving up the framing each was designed with, so they keep the usual flight.

What siblings share:
- **Projection and bounds.** A flat sibling is projected (the cosine of the mean latitude) and bounded with all its
  siblings' places (`build` / `buildFlat(L, proj, sib)`), rounded so both games get the same numbers to the last bit.
  Views (`z`, `cx`, `cy`) and the home view are then interchangeable. The US globes fit their portrait home view to the
  50 states, which both draw; on landscape screens both use `HOMEFIT.us` (`app.js` `globeFit`): the contiguous 48 in the
  middle of the open map (between the header, the side arrows and the card), Alaska and Hawaii as far as a comfortable
  zoom allows.
- **Decorations.** Scenes key their placement on `L.geo || L.key` (`scene.js` `runFlat` / `runGlobe`), so in a theme
  both games use (Parol, Habagat, Fourth of July, Park Poster) every prop stays where it is. In the classic theme each
  game has its own scene, and those differ by design.

Switching (`siblingSwap` in `goTo`; carousel arrows, the games list, the win screen's next game, the done bar): no flight
and no pixel wipe. The view is kept exactly; the new game's first frame is drawn at once under a copy of the old one,
and the copy dissolves over 360 ms in a 4 x 4 ordered dither (`xfade`), so every pixel is wholly old or wholly new:
crisp pixel art, and pixels that are the same in both (sea, decorations) never change. The old labels fade out while
the new ones fade in. A touch on the map ends the dissolve at once; with reduced motion it is instant.
Test: `pipeline/sibling_test.py` (view kept, no wipe or blank frame, decorations unchanged).
