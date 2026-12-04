# Baguio themes and stronger subway themes: self-critique (not an independent review)

Branch `bthemes`. The agent that built these themes had no tool to start independent reviewer agents, so this is
its own critique, written to give the reviewers a head start. It is **not** a substitute for the two review rounds
(`bag_round1_*.md`, `bag_round2_*.md`).

Evidence the reviewers can look at (outside the repository, made while building):
`/home/claude/bthw/shots/` (every new theme: desktop 1280 x 800, phone 390 x 844, landscape 844 x 390; home, play,
zoomed 3x; `*_sel.png`: 60 % named with a place selected), `/home/claude/bthw/fwvt/out/dsheets/` (drag contact
sheets), `/home/claude/bthw/fwvt/out/m5/` (motion suite), `/home/claude/bthw/fwvt/out/conf.jsonl` (extra
conformance cases).

## What was made

| Region | Theme | Idea | Drawn on |
|---|---|---|---|
| Baguio | Panagbenga | the February flower festival | wild-sunflower drifts, flower-farm beds, a few pines (scatter + field on the towns around), petals (map-fixed particles over the towns), one float of flowers (frame prop at the home view) |
| Baguio | Fog Season | the rainy months, June to October | dense Benguet pines (scatter), fog banks (a tint on the towns, per 2 x 2 map block), drizzle |
| Baguio | Hillside Lights | night; house lights on the hills | house lights (speckle on the towns, densest near the city and in hamlets), a warm glow along the city's edge; distance from the city from a coarse grid made once per layout from a mask level |
| NYC (subway map) | Harbor Day / Manhattanhenge / First Snow | as the other NYC maps | each now recolours the parks, cemeteries, airports and the land outside the city (`kc`); props: the ferry (day), the Manhattanhenge sun (henge), ice floes (snow) |

## Cultural accuracy and sensitivity: what I checked, what I am unsure of

* No Ibaloi or Cordilleran textiles, costumes, dances, rituals, houses or carvings. The Panagbenga street dance is
  based on the Ibaloi Bendian (Wikipedia); it is deliberately absent. The float has no riders or figures.
* "Panagbenga" is Kankanaey for "season of blooming" (Wikipedia). Its logo is a spray of wild sunflowers; the
  festival symbol is *Tithonia diversifolia* (Inquirer). Floats are covered in fresh flowers; Benguet grows the
  roses and chrysanthemums (Inquirer). Wild sunflowers bloom on the mountainsides from October to late January
  (Eurasia Review), i.e. mostly *before* the February festival: the drifts stand for the festival's symbol, not a
  claim that the hills are yellow in late February. **Ask the reviewer** whether that is acceptable or whether the
  drifts should be thinner.
* Which flower is Baguio's official one (everlasting or sunflower) has been debated in the city council (Inquirer);
  the theme does not claim either is official.
* Fog Season: Rappler calls the June to October rainy season "nepnep" (a Cordillera term). I did not use the word
  in the UI, because I could not confirm which language it belongs to; the theme note says "The rainy months".
* Hillside Lights: one travel-blog source ("twinkling like Christmas lights on December nights"). The lights are
  drawn on the neighbouring towns only, because the barangays are the answers; a reviewer may feel that the theme
  then shows La Trinidad's and Tuba's lights rather than Baguio's own. The few red and green lights nod to December;
  they could be removed if they read as a Christmas theme.
* Rejected: strawberry season (La Trinidad, not Baguio; the original look has it already), cloud sea (no source tying
  it to the view round Baguio itself), any jeepney, any "Summer Capital" tourism imagery.

## Visual design, distinctiveness, readability

* `tools/check_themes.py`: 0 themes failing, including new rules: Baguio is checked without the sea rules (no water
  on its map) and its distinctness counts land, surrounding towns and named colours; the subway map's recoloured
  kinds are checked (boroughs stay light enough for the MTA lines, parks and the outside land stay apart from the
  boroughs and the water) and two subway themes must now differ in water and in parks or outside land.
* Distinct in play (phone, `bag_*_phone_play.png`): bright green with yellow drifts / grey-teal with white fog banks /
  navy with lights and a warm rim / the original mid-green with mist. I am confident these are distinguishable at a
  glance.
* Weak points I see:
  1. Panagbenga's named colours are deep (teal, navy, violet, wine, sky blue, rust) because every flower colour on
     the hills is kept ΔE ≥ 15 away from them. The named city then looks less "flowery" than the hills.
  2. The float is small (26 x 15 game px) and shows only at the opening view; on phones it sits low on the left.
  3. Fog banks are smooth gradients; they read as fog on a phone but are less "pixel art" than the rest.
  4. Hillside lights at the whole-city view can read as stars at first sight; the warm rim helps.
  5. Subway Harbor Day: the ferry only appears when zoomed in (its whole route must fit on open water), so at the
     opening view the theme's own prop is just the gulls and sparkles; the palette carries it.
  6. The Manhattanhenge sun on the subway map is placed only where its whole disc is on screen and on water; on the
     desktop home view there is no such place, so only the glow shows.

## UX, performance, code

* Themes are a normal region (`bag`) in `themes.js`: Settings list, header palette button, T / Alt+T all work; the
  theme button now shows on Baguio (docs updated).
* Engine change: `fcol()` in `app.js` (three call sites) lets `th.kc` replace a subway feature's fixed colour. No
  other engine change; `scene.js` unchanged.
* Scene cost, phone 390 x 844 (buffer 195 x 382), panning at 2x zoom, median / p95 (ms), this 2-vCPU VM:
  Panagbenga 0.5 / 3.6, Fog 0.7 / 4.0, Lights 1.3 / 5.1; with 4x CPU throttle 2.0-5.0 / 4.6-7.8. The medians are
  inside the 1.5 ms budget; the throttled p95 of Lights and Fog is over 6 ms on this VM (tile creation and
  scatter tiles coming in add to it, as for the original look). Static work is cached per raster version (the
  sunflower drifts) or per layout (the city-distance grid); smooth fields are evaluated per 2 x 2 map block.
* Motion: see the report of the final run (`m5`); the extra cases (pinch/wheel scatter vanish, tween, fit, resize,
  keyboard dock, 150 s clock with guard) were 0 / same-as-fresh everywhere in the run before the last two changes.
