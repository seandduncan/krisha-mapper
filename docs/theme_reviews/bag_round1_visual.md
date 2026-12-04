# Baguio themes and recoloured subway themes: round 1, visual review

Independent reviewer, round 1, branch `bthemes`. No app code was changed.

**Read:** `docs/themes.md`, `docs/theme_checks.md`, `bag_selfcritique.md`, `web/js/themes.js`, the `bag*` and `sub*` scenes
in `web/js/art.js`, and `tools/check_themes.py`.

**Ran:** `python3 tools/check_themes.py` (exit 0, `themes failing: 0`).

**Looked at:** every image in `/home/claude/bthw/shots/`, the drag sheets `fwvt/out/dsheets/{bag,nysub}.{phone,desktop}.png`
and the `m5.log` summary (100 pass / 0 fail).

**Extra evidence of my own:** in `/tmp/r1v/`:
- `shots/*_blink*.png`: the selection captured at 130 ms steps, to see each blink phase.
- `calc.py`: per-pair CIEDE2000 values, computed with the checker's own functions.
- Crops: `lgap.png` (Hillside Lights edge), `drift.png` (sunflower drift), `lines.png` (subway lines over water).

**Note on stale evidence:** `bag_classic_{phone,desk}_{home,play,zoom}.png` were taken at 07:33, before the palette button
was added to Baguio, so the button is missing in them. `bag_classic_phone_sel.png` (taken later) shows it. This is not a
bug, but re-shoot the classic set before round 2 so the comparison is like for like.

## Verdicts

| Theme | Verdict | One line |
|---|---|---|
| Baguio · City of Pines (original) | keep | Unchanged and exempt. |
| Baguio · Panagbenga | **revise** | The idea is good, but the named city reads bruised purple, the selection is the weakest of the four, and the float is lost or misread. |
| Baguio · Fog Season | keep, revise | Strongest mood. The fog banks are smooth gradients (off-style), dominate the screen and soften the city's edge. |
| Baguio · Hillside Lights | keep, revise | Most distinctive. The "warm" glow is taupe and has dark gaps at the city's edge; the lights read as stars. |
| NYC subway · Classic | keep | Unchanged. |
| NYC subway · Harbor Day | keep, minor | The pale-green outside land reads as one huge park. |
| NYC subway · Manhattanhenge | keep, revise | Outside land is too close to the boroughs (ΔE 11.0); coral water is weak under the red, orange and brown lines. |
| NYC subway · First Snow | keep, minor | The ice floes read as more snowfall or noise, not ice. |

## Thumbnail test (distinctiveness)

**Baguio** (`bag_*_phone_play.png` reduced to 90 px wide; `/tmp/rv/bag_thumb.png`):
- Fog (grey-teal with white bands) and Lights (navy with a rim) are unmistakable.
- **Panagbenga vs City of Pines is the weakest pair.** Both have green surroundings (ctx ΔE 13, named-mean 23 in the checker's
  `vs` line). At thumbnail size the yellow drifts nearly disappear, so the only cue left is the pale-pink city vs the
  pale-green city.
- It passes, but only on the strength of the land colour.
- On desktop (`bag_*_desk_play.png`) the drifts show, and the pair separates well.

**Subway** (`/tmp/rv/sub_thumb.png`):
- All four themes separate instantly: pale blue / mid blue + green / coral / navy.

**Zoomed 3x inside the city** (`bag_*_phone_zoom.png`):
- Almost no decoration is visible, so the land colour carries the theme.
- Measured land colours: Classic (216,224,202), Fog (224,228,234), Panagbenga (252,236,230), Lights (178,178,206).
- Classic vs Fog is the closest pair here. That is acceptable, because the minimap and the strip of hills still differ.

## Baguio · Panagbenga: revise

Evidence: `bag_bloom_phone_play.png`, `bag_bloom_phone_sel.png`, `bag_bloom_desk_play.png`, `bag_bloom_phone_home.png`,
`/tmp/r1v/blinks.png` (top row), `/tmp/r1v/drift.png`.

**1. Named colours are dark (confirms self-critique point 1).**
- The named colours are (24,129,138) teal L\* 49, (3,35,152) navy L\* 22, (112,41,140) violet L\* 32, (120,24,56) wine L\* 27,
  (5,178,242) sky L\* 68, (185,65,24) rust L\* 44.
- Three of the six are below L\* 33. In `bag_bloom_phone_sel.png` the named west of the city is a block of violet and wine.
  It reads as bruised or night, not a flower festival, and it clashes with the airy pink land and bright grass.
- Colour-vision deficiency: navy~violet is **5.0** under protanopia and 10.5 under deuteranopia (advisory). These are the two
  biggest-area colours on screen.

**2. The selection is the weakest of the four themes.**
- The blink alternates (35,18,49) L\* 9 and (120,110,140) L\* 48. The ΔE between them is **30.2**, right at the 30 minimum.
- Phase B, the dull grey-violet, is only **21.8** from the named violet. In `/tmp/r1v/blinks.png` the selected Asin Road
  sits directly above violet Bakakeng Central and looks like a faded named place. Only the blue outline (42,108,255)
  separates them.
- That outline is **25.0** from the named navy, the minimum allowed.
- Phase A, near-black, is 20.2 from navy and 20.5 from violet.

**3. Float (confirms self-critique point 2, and is worse than stated).**
- On the phone (`bag_bloom_phone_play.png`, crop `/tmp/rv/k_float.png`) the 26 x 15 float sits about 8 game px directly
  below the "Tuba" label, so it reads as Tuba's icon or marker.
- It also touches the bottom panel's edge.
- On desktop it is jammed against the left edge, half inside a drift.
- `floatFrame` checks only `boxCtx`; it does not keep clear of label anchors, unlike the parol lanterns in the Philippines
  themes.

**4. Craft of the drifts.**
- The drifts are per-pixel hashed dots: yellow (255,206,40) at α .95, brown (120,70,30) at .8 and orange at .22
  (`drift.png`).
- Close up they read as static or sand, not flowers. The brown centre dots, scattered without petals, look like dirt.
- The SUNF and SUNF2 sprites next to them are crisp and clearly flowers. The two styles disagree.

**5. Flower-bed chips.**
- The 11 x 3 tricolour bed sprites look like colour-swatch chips or UI legend tiles more than fields, especially on
  desktop.
- There are many of them: at 11-px cells, 26 % of picks are beds.

**6. Checker values.**
- Border 1.4:1 (minimum 1.3) is the lowest border ratio among the new themes. The borders are still visible in the
  screenshots; noted only.

### Fixes, in priority order

1. **Re-pick the named set to mid-light, festive colours.** Target L\* 40–70; at most one below L\* 35.
   - For example: keep teal, sky and rust; lift navy to a cobalt (around 40,90,200); replace wine with a rose-red (around
     200,40,90); lighten violet to an orchid (around 160,80,190).
   - Re-run the named~flower ΔE ≥ 15 rule. The flowers are only on the ctx, so they compete only at the city edge.
   - Fix the protan navy~violet pair.
2. **Give the second blink phase a bright, saturated colour not used in the named set**, so the blink goes dark↔bright.
   - For example, a lime or lemon around (220,240,60): check it against the land (252,236,230) and the sunflower yellow on
     the ctx.
   - Then re-check `outline~blink B` and `blink B~named`.
3. **Float placement.**
   - Exclude label anchor boxes with a margin of ≥ 10 px, as the parol code does.
   - Prefer the upper or right parts of the safe area on the phone, and keep ≥ 6 px from the bottom panel.
   - Consider drawing it 2x on the phone home view only. At 26 x 15 game px it is too small to carry the theme.
4. **Drifts.**
   - Drop the brown dots from the field, or only allow them inside a yellow neighbour.
   - Build the dense middle of each drift from SUNF heads on a coarser lattice (about 3 px), so a drift reads as many tiny
     flowers rather than noise.
5. **Flower beds.** Cut their share to about 10 %, or give each a 1-px darker soil row so they read as fields, not chips.

## Baguio · Fog Season: keep, revise

Evidence: `bag_fog_phone_play.png`, `bag_fog_phone_home.png`, `bag_fog_desk_play.png`, `dsheets/bag.phone.png` (row 3),
`/tmp/r1v/blinks.png` (middle row).

**1. Off-style gradients (self-critique point 3).**
- The fog bands are smooth gradients evaluated per 2 x 2 block, with no dither or quantisation. At phone size they are the
  only non-pixel element in the game.
- The original look's own `MISTS` sprites already use the `BY` Bayer matrix; Fog Season does not.

**2. The fog dominates the screen and softens the city's edge.**
- At its peak (α .6) the fog turns the ctx (62,88,92) into about (160,174,178). That is only **14.7** from the unnamed land
  (224,228,234), and the checker's `scene on surrounding~land` minimum is 10.
- In `bag_fog_phone_play.png` the light bands meet the west and south edges of the city. There the city/hill contrast
  drops and the outline (not the colour) carries the edge.
- The bands also cover 40–50 % of the play screen: busy for a "calm" theme.

**3. Selection.**
- The blink alternates (16,17,15) and (95,40,109): two darks, ΔE 30.1.
- On the pale land it is clear (`blinks.png`, a black blob with an orange outline). But phase B is exactly **20.0** from
  named (168,90,160) and 20.6 from (79,89,190), so a selected place next to those two looks named in that phase.

**4. Colour-vision deficiency (advisory).** Teal~orchid is 9.7 under deuteranopia; blue~orchid is 7.7 under protanopia.
Borders separate them.

### Fixes

1. **Quantise the fog.**
   - Use 3–4 alpha steps with an ordered dither (reuse `BY`), and cap α at about .45.
   - Fade the fog to 0 within about 6 home px of a playable (req) feature, so the city's edge always sits on dark pines.
2. **Thin the banks.** For example, raise the threshold `a > .2` to `.3`, so the fog covers about 25–30 % of the hills.
3. **Selection phase B:** use a mid grey-blue or a warm brown that is ≥ 25 away from every named colour, or move the
   orchid named colour.

## Baguio · Hillside Lights: keep, revise

Evidence: `bag_lights_phone_play.png`, `bag_lights_phone_zoom.png`, `dsheets/bag.phone.png` (row 4), `/tmp/r1v/lz.png`,
`/tmp/r1v/lp.png`, `/tmp/r1v/lgap.png`.

**1. The glow is not warm.**
- `mix(ctx (30,36,62), HGLOW2 (255,170,90), .2)` is about (75,63,68), a taupe-grey.
- Its four flat steps look like a drop shadow or terrain contours, especially zoomed (`lz.png`), not light.

**2. Dark gaps (a defect).**
- Pixels with `r ≤ .5` get no glow, and the city-distance field is bilinear on a coarse grid. Together these leave
  dark-navy slivers and notches *between* the city's edge and the first glow step.
- See `lgap.png` (both frames) and the right edge in `lz.png`. They read as black bites out of the border.

**3. Lights read as stars (self-critique point 4, confirmed).**
- On the phone at the whole-city view, the far-field dots (p .05) are evenly spread single pixels on navy: a starfield.
- The hamlet clusters are too faint to read as settlements.

**4. Named vs unnamed rests on hue alone.**
- Land (178,178,206) has L\* 73; the named colours have L\* 65–82.
- Under protanopia the land~named difference is **12.1** (minimum 12) and under deuteranopia 14.7.
- Advisory pairs: sky (60,176,254) ~ lilac (207,127,255) is **1.0** under deuteranopia and 7.2 under protanopia;
  amber~orange is 5.2 under deuteranopia.
- In `bag_lights_phone_sel.png` sky Bakakeng Central and lilac places would be identical for a deuteranope.

**5. Selection.** White ↔ (40,90,170) with a yellow outline: clear and good. Phase B is 31.4 from the sky named colour.
Fine.

### Fixes

1. **Glow.**
   - Use a more saturated, slightly brighter step colour (mix at .25–.35 with (255,150,60), or mix toward (110,70,50) first).
   - Dither between the steps.
   - Start the glow at r > 0 (the first step touching the border pixel), or derive the innermost band from the actual
     raster edge, so no navy sliver remains.
2. **Lights.**
   - Raise hamlet density and the near-city density.
   - Drop the far-field p from .05 to about .015.
   - Draw lights near the glow as 1x2 or 2x1 warm pairs, so the hills read as inhabited, not as sky.
3. **Lightness separation.**
   - Darken the land to about L\* 60 (e.g. (140,140,172)) so the bright named colours stand clear of it in every vision type.
   - Swap lilac for a colour that differs from sky in lightness (e.g. a pale rose (255,170,200), verified against pink
     (255,110,150)).

## NYC subway · Harbor Day: keep, minor

Evidence: `nysub_day_phone_{home,play,zoom}.png`, `nysub_day_desk_zoom.png`.

- The palette works: mid-blue water, near-white boroughs, real-green parks. The gulls (grey) and glints are calm.
- **Outside land** (190,214,176) is only 14.2 from parks (128,198,104) and **6.1** from cemeteries (176,212,150).
  - New Jersey and Nassau read as one huge park.
  - City cemeteries read as holes of "outside" land in the boroughs (Queens, `nysub_day_desk_zoom.png`).
- Ferry only when zoomed (self-critique point 5): acceptable. The palette carries the theme at the opening view.
  `nysub_day_desk_zoom.png` (3x over Queens) shows no ferry either, because the route is off screen.
  - One suggestion: let the opening view show the ferry's *wake* alone when the boat cannot fit. Optional.
- **Fix:** move the outside land to a neutral sage-grey or sand (e.g. (214,216,200)). Keep outside~boroughs ≥ 15 and
  outside~cemetery ≥ 12.

## NYC subway · Manhattanhenge: keep, revise

Evidence: `nysub_henge_phone_{home,play,zoom}.png`, `nysub_henge_desk_play.png`, `/tmp/r1v/lines.png`.

**1. Outside land vs boroughs is too close.**
- Outside (226,196,152) vs boroughs (254,238,212) is **11.0** (10.6 under deuteranopia), the weakest playable/outside
  separation of all subway themes.
- On the phone home view the tan New Jersey and Long Island run into the cream boroughs; you rely on the coral water to see
  where the city ends.

**2. Coral water under the MTA lines.**
- Water (194,118,104) vs the red line is about 14, vs orange about 16.5, vs brown about 18 (my estimate from the MTA
  colours).
- Where lines cross rivers (the Manhattan and Williamsburg bridges), the red, orange and brown segments lose contrast.
  At play zoom this is barely noticeable, because the lines are mostly on land.

**3. The sun.**
- On desktop play it sits jammed into the top-left corner under the header (`nysub_henge_desk_play.png`), half glow.
- It is absent at the desktop home view (self-critique point 6) and the phone home view. It is fine on phone play
  (bottom-left over open water).

### Fixes

1. Darken or cool the outside land to a dusty mauve-tan (e.g. (206,170,150)) so outside~boroughs ≥ 18, while keeping it
   ≥ 15 from the water.
2. Optionally deepen the water slightly toward (176,98,96) to raise the line contrast. Re-check the `subway parks~sea` and
   `outside~sea` rules.
3. Sun: require ≥ 8 px from the header and safe-area edges, and fall back to a half-disc on the horizon edge rather than
   glow only.

## NYC subway · First Snow: keep, minor

Evidence: `nysub_snow_phone_{home,play,zoom}.png`, `nysub_snow_desk_*.png`, `/tmp/r1v/lines.png`.

- The strongest of the subway set: navy harbour, white city, slate outside land, gentle snowfall.
- **The ice floes are 1–2 px dots** (`speckle(7, 88, …)`), visually identical to the snowfall in `nysub_snow_phone_zoom.png`.
  They read as noise, not ice.
  - **Fix:** make them 3x2 to 5x3 irregular plates with a lighter top edge, fewer of them.
- Parks~boroughs is 9.1: snowy parks are nearly white. That is a deliberate concept and they are still visible, so accept.
- The A train over Jamaica Bay (blue on navy) is lower in contrast but legible (`lines.png`, left). Accept.

## Cross-cutting

- **Motion:**
  - Fog drift is slow (phase 1 rad per about 9 s and 5 s). The light twinkle is a 4–9 s cycle, with α .6–1. Petals fall
    over the ctx only.
  - All honour `still()`. `m5.log`: 100 pass, 0 fail.
  - The only calmness concern is Fog's large, moving bright areas; fixes 1–2 for Fog address it.
- **Decorations covering UI or labels:**
  - Only the Panagbenga float, under "Tuba".
  - The drifts pass behind the nav arrows and zoom buttons on the phone home view; harmless.
- **Tiny-place markers:** the cream frames stay clear in all four Baguio themes (`*_phone_play.png`). The flower-bed chips
  do not look like markers.

## Prioritised fix list

1. Panagbenga: re-pick the named colours (lighter, festive; fix protan navy~violet) and use a bright second blink phase.
2. Hillside Lights: remove the dark gaps at the city's edge; make the glow warm and dithered.
3. Fog Season: quantise and dither the fog, fade it near the city, and reduce the coverage.
4. Panagbenga: keep the float clear of labels and the panel; make it bigger on the phone home view.
5. Manhattanhenge (subway): separate the outside land from the boroughs (ΔE ≥ 18); keep the sun clear of the header.
6. Hillside Lights: darken the land to about L\* 60; replace lilac (deuteranopia 1.0 vs sky); make the lights read as
   settlements, not stars.
7. Panagbenga: rework the drift texture (no lone brown dots) and use fewer bed chips.
8. Harbor Day (subway): change the outside land so it does not read as park or cemetery.
9. First Snow (subway): turn the floes into plates.
10. Re-shoot `bag_classic_*` so it shows the palette button, for a like-for-like round 2.

**Suggested checker addition:** a hard rule "each blink fill ΔE ≥ 25 from every named colour". It would catch the Panagbenga
and Fog phase-B cases.
