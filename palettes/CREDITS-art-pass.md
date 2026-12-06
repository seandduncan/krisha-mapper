# Palette credits

One row per file in this folder. Keep in sync when adding, renaming or modifying a palette.

Every palette here is exported from the game's own theme registry by `tools/themes/export_palettes.py` (the art is
drawn in code, so the registry is the source of truth); `--check` fails when a file is stale. No Lospec palette is
used. The `.roles.json` sidecars are covered by their `.hex` row.

| File | Source | Lospec slug | Author | URL | Notes |
|---|---|---|---|---|---|
| baguio-bloom.hex | custom | - | Krisha Mapper (theme palette in `web/js/themes.js` / `app.js` TH) | - | exported by `tools/themes/export_palettes.py`: Panagbenga (bag/bloom, game bag) |
| baguio-classic.hex | custom | - | Krisha Mapper (theme palette in `web/js/themes.js` / `app.js` TH) | - | exported by `tools/themes/export_palettes.py`: City of Pines (bag/classic, game bag) |
| baguio-fog.hex | custom | - | Krisha Mapper (theme palette in `web/js/themes.js` / `app.js` TH) | - | exported by `tools/themes/export_palettes.py`: Fog Season (bag/fog, game bag) |
| baguio-lights.hex | custom | - | Krisha Mapper (theme palette in `web/js/themes.js` / `app.js` TH) | - | exported by `tools/themes/export_palettes.py`: Hillside Lights (bag/lights, game bag) |
| metro-manila-classic.hex | custom | - | Krisha Mapper (theme palette in `web/js/themes.js` / `app.js` TH) | - | exported by `tools/themes/export_palettes.py`: Manila Bay Sunset (mnl/classic, game mnl) |
| metro-manila-dawn.hex | custom | - | Krisha Mapper (theme palette in `web/js/themes.js` / `app.js` TH) | - | exported by `tools/themes/export_palettes.py`: Laguna Dawn (mnl/dawn, game mnl) |
| metro-manila-night.hex | custom | - | Krisha Mapper (theme palette in `web/js/themes.js` / `app.js` TH) | - | exported by `tools/themes/export_palettes.py`: Bay Lights (mnl/night, game mnl) |
| new-york-classic.hex | custom | - | Krisha Mapper (theme palette in `web/js/themes.js` / `app.js` TH) | - | exported by `tools/themes/export_palettes.py`: Autumn in New York (ny/classic, game ny) |
| new-york-snow.hex | custom | - | Krisha Mapper (theme palette in `web/js/themes.js` / `app.js` TH) | - | exported by `tools/themes/export_palettes.py`: Lake-Effect Snow (ny/snow, game ny) |
| new-york-summer.hex | custom | - | Krisha Mapper (theme palette in `web/js/themes.js` / `app.js` TH) | - | exported by `tools/themes/export_palettes.py`: Great Lakes Summer (ny/summer, game ny) |
| nyc-classic.hex | custom | - | Krisha Mapper (theme palette in `web/js/themes.js` / `app.js` TH) | - | exported by `tools/themes/export_palettes.py`: Classic (nyc/classic, game nyc) |
| nyc-day.hex | custom | - | Krisha Mapper (theme palette in `web/js/themes.js` / `app.js` TH) | - | exported by `tools/themes/export_palettes.py`: Harbor Day (nyc/day, game nyc) |
| nyc-henge.hex | custom | - | Krisha Mapper (theme palette in `web/js/themes.js` / `app.js` TH) | - | exported by `tools/themes/export_palettes.py`: Manhattanhenge (nyc/henge, game nyc) |
| nyc-snow.hex | custom | - | Krisha Mapper (theme palette in `web/js/themes.js` / `app.js` TH) | - | exported by `tools/themes/export_palettes.py`: First Snow (nyc/snow, game nyc) |
| philippines-classic.hex | custom | - | Krisha Mapper (theme palette in `web/js/themes.js` / `app.js` TH) | - | exported by `tools/themes/export_palettes.py`: Classic (phi/classic, game phi) |
| philippines-habagat.hex | custom | - | Krisha Mapper (theme palette in `web/js/themes.js` / `app.js` TH) | - | exported by `tools/themes/export_palettes.py`: Habagat (phi/habagat, game phi) |
| philippines-parol.hex | custom | - | Krisha Mapper (theme palette in `web/js/themes.js` / `app.js` TH) | - | exported by `tools/themes/export_palettes.py`: Parol Season (phi/parol, game phi) |
| united-states-classic.hex | custom | - | Krisha Mapper (theme palette in `web/js/themes.js` / `app.js` TH) | - | exported by `tools/themes/export_palettes.py`: Road Atlas (usa/classic, game usa) |
| united-states-july.hex | custom | - | Krisha Mapper (theme palette in `web/js/themes.js` / `app.js` TH) | - | exported by `tools/themes/export_palettes.py`: Fourth of July (usa/july, game usa) |
| united-states-park.hex | custom | - | Krisha Mapper (theme palette in `web/js/themes.js` / `app.js` TH) | - | exported by `tools/themes/export_palettes.py`: Park Poster (usa/park, game usa) |
| world-aurora.hex | custom | - | Krisha Mapper (theme palette in `web/js/themes.js` / `app.js` TH) | - | exported by `tools/themes/export_palettes.py`: Aurora (world/aurora, game world) |
| world-classic.hex | custom | - | Krisha Mapper (theme palette in `web/js/themes.js` / `app.js` TH) | - | exported by `tools/themes/export_palettes.py`: Blue Marble (world/classic, game world) |
| world-desk.hex | custom | - | Krisha Mapper (theme palette in `web/js/themes.js` / `app.js` TH) | - | exported by `tools/themes/export_palettes.py`: Desk Globe (world/desk, game world) |
| nyc_landmarks.hex | custom | - | NYC art-pass stream | - | asset palette, not a theme (the underscore keeps it out of `check_distinct.py nyc`): the skyline landmarks' Classic colours, one per role; other themes recolour the roles via `art/nyc/landmarks/*.png.keys.json`. 11 colours. Not written by export_palettes.py |
| app-icon.hex | custom | - | themes art-pass stream | - | the app icon redraw (2026-12-05): night sky, ocean and green ramps lit from the top left, sands, ice, cloud white, atmosphere rim, heart red and shade; biome colours follow the original icon. 15 colours. Not written by export_palettes.py |
| egg-her.hex | custom | - | Easter egg art-pass stream | - | her figure in the bench Easter egg (hair, skin, eyeliner, lips, hoops, clothes); `art/egg/figures-her*.png` and the left figure of `art/egg/couple-*.png`. 15 colours. Not written by export_palettes.py |
| egg-him.hex | custom | - | Easter egg art-pass stream | - | his figure (buzz cut, beard, skin, light eyes, hoop, clothes); `art/egg/figures-him*.png` and the right figure of `art/egg/couple-*.png`. 15 colours. Not written by export_palettes.py |

The couple frames (`art/egg/couple-*.png`, 52 colours: both figures' clothes in both versions) are not registered in
`art/themes.json` because they exceed a 16-colour palette. Every colour is mapped to an `egg.js` material by
`art/egg/couple-*.png.keys.json`, and `tools/checks/egg_motion.py` fails on any colour without one.
| egg-couple.hex | custom | - | Easter egg art-pass stream | - | every colour of the hand-animated couple frames (`art/egg/couple-*.png`: both figures, both versions' clothes); a whitelist so `check_art.py` flags any new colour. Over 16 because it holds both people in two outfits; each version's frames use far fewer. Not written by export_palettes.py |
| ui-frame.hex | custom | - | UI art-pass stream | - | the single colour of the 8x8 9-slice pixel frame mask (`art/ui/frame.aseprite` → `web/ui/frame.png`); fills and lines come from each theme's CSS colours. Not written by export_palettes.py |
| flags-wave.hex | custom | - | flags art stream | - | the four light keys of the pixel flags' waves (`art/flags/wave-*.aseprite`: lit, mid, shade, deep; `wave-*.png.keys.json`). Index colours, never shown: each flag's own ramp replaces them (`tools/aseprite/flags_gen.py`). Not written by export_palettes.py |
| flags-pole.hex | custom | - | flags art stream | - | the flag pole and finial (`art/flags/pole.aseprite`): outline, gold knob (three steps), pole and its shade. The outline is also every pixel flag's outline. Not written by export_palettes.py |
| flags-cloth.hex | custom | - | flags art stream | - | every country flag's own colours as drawn in `web/flags/*.svg`, written by `tools/aseprite/flag_cloth.py` (not by hand): the cloth atlases and the hand-corrected flags (`art/flags/fix/`) may use only these, so a fix never changes a flag's colours. Over 16 by design |
