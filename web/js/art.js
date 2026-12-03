/* Per-location pixel art. window.KM_ART[key].deco(ctx) runs after the map pixels are painted and may
   change pixels in ctx.d (RGBA) where ctx.ids[i] < 0 (water/space; -2 = space around a globe).
   Keys: home, world, usa, ny, nyc, nyhd, phi, php, mnl. Must be fast (runs up to 30x a second). */
window.KM_ART = window.KM_ART || {};
