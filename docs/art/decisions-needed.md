# Decisions needed

Items the 2026-12-05 art pass could not settle on its own. Each: what, why, options, recommendation.

## 1. The art tooling is not committed
**What:** `CLAUDE.md`, `.claude/`, `.mcp.json`, `art/`, `palettes/`, `docs/art/style-guide.md`, `tools/{aseprite,mapgen,qa,themes}` and the two new workflows were uncommitted in the checkout when this run started.
**Why:** the run leaves uncommitted work it did not make alone, so it committed only its own new files.
**Options:** commit them as they are; or keep them local.
**Recommendation:** review and commit them, so CI runs `check_art.py` and `check_distinct.py`.

## 2. Aseprite as source of truth vs art drawn in code
**What:** the project rules say `.aseprite` files are the source of truth, but every existing piece of art (scenes, sprites, egg, globe) is drawn in code and tested from the scene's own item list (`tools/vt`).
**Why:** moving it all into Aseprite would be a rewrite of the engine's art (a refactor, out of scope).
**Options:** (a) keep code as the source of truth for procedural art and use Aseprite for new bitmap art (icon, glyphs); (b) port the art to Aseprite over time.
**Recommendation:** (a), and say so in the style guide. This run exported every theme palette to `palettes/` so the palette tools apply.

## 3. Toolkit: "Aseprite for all drawing" vs art drawn in code
**What:** the Toolkit says all drawing goes through the `aseprite` MCP and every export through `tools/aseprite/*.lua`, but the game's art is drawn in code at runtime.
**Why:** porting the renderers to bitmaps is a rewrite (out of scope), and the egg and the scenes are computed per frame and per screen size.
**What this run does:** sprites and small motifs are drawn in `.aseprite` files, exported through the Lua scripts and ported into the code's sprite rows, with a check that the code still matches the export (`tools/aseprite/png_to_sp.py`). Runtime scenes (the egg, skies, globe) are captured into `.aseprite` review files for onion skins and frame comparisons. See `docs/art/reviews/2026-12-05/toolkit-brief.md`.
**Decided by Sean (mid-run):** characters (hand-animated), iconic landmarks, and the UI panels, buttons and font are Aseprite-sourced through `png_to_sp.py` into generated code; maps, globe, weather, light, the egg's environment and everything else stay procedural. Documented in the style guide and `CLAUDE.md`. Resolved.

## 4. `pixel-art-studio/scripts/quality_check.py` crashes on small images
**What:** `ValueError: high <= 0` in `detect_block_size` for images under about 64 px (an 8x8 and a 32x32 test).
**Why:** it samples blocks without guarding small sizes. It's third-party, audited code (`tools/vendor/AUDIT.md`), so this run doesn't patch it.
**Workaround:** run it on the 4x export.
**Recommendation:** add a size guard upstream or in a local patch recorded in `AUDIT.md`.

## 5. `art/themes.json` is empty
**What:** `check_art.py` and `export_all.sh` have nothing to check or export until PNGs are registered.
**What this run does:** streams register their exports; the lead merges them into one manifest.
**Recommendation:** commit the manifest together with the art tooling (item 1).

## 6. Palestine's capital on its card
**What:** the card shows "Ramallah" (de facto seat); the State of Palestine proclaims East Jerusalem.
**Why left:** it touches the owner's no-Israel decision, which this run must not change.
**Options:** keep Ramallah; "East Jerusalem (proclaimed)"; both.
**Recommendation:** "East Jerusalem (proclaimed), Ramallah (administrative)".

## 7. Two historic districts not in the live LPC list
**What:** the live LPC API lists 157 districts, our data 159: LP-02692 Beverley Square West and LP-02693 Ditmas Park West (both designated in our copy).
**Recommendation:** keep them; check them against the LPC map before release.

## 8. Moving sprites: stylised placements (moving-sprites stream)
- Sloop sails sit off Long Island's south shore, not on the Hudson (they read on open water). Recommendation: keep.
- The Staten Island Ferry crosses in ~13 s, not 25 min. Recommendation: keep (real time would look static).
- The bangka's sail lost its flag stripes (no flags as costume): now white with a red foot. Recommendation: confirm with someone from the Philippines.
- Sprites carry their own colours outside the theme palettes, as before. Recommendation: keep.

## 9. NYC classic theme fails the colour-blind rule
**What:** the classic NYC/historic selection outline (orange FF7828, `TH.nyc`/`TH.nyhd` in `app.js`) is 18.6 from the pink named colour under CVD simulation (needs 20). Classic is "the original look" and lives in `app.js`, outside the theme tables.
**Recommendation:** change `sel2` in `app.js` (a small readability fix).

## 10. Unhealed seams along hair-thin rivers round NYC
**What:** `map.seams.nyc/nysub/nyhd` (known issues): rivers narrower than a pixel in NJ, the Bronx River and Jamaica Bay marsh are cut out of the context land and leave water pixels that are mostly land (`app.js` `rasterWin`/`healSeams`).
**Options:** heal them into land, or draw them as deliberate 1-px rivers.
**Recommendation:** heal into land on context (non-playable) land only.

## 11. Goldens skip on this Mac
**What:** `tools/vt` golden baselines were made on Linux, so every golden check is `skip` on macOS; GitHub Actions is blocked by the billing lock, so they can't run in CI either.
**Recommendation:** clear the billing lock and run `tools/vt/run.py --full` in CI (or on the Linux VM) after this merge; re-baseline the goldens there.

## 12. Classic themes' colour-blind failures live in app.js
**What:** Blue Marble, Road Atlas and Autumn use the engine palette (`app.js` `TH.world/usa/ny`); remaining failures: world outline vs sea and a named colour under CVD (16.2, 19.6); usa/usc named0~named4 5.1, outline 11.8-19.7, context land 6.9 from land; ny outline 15.8. Same for NYC classic (item 9).
**Recommendation:** nudge `sel2` and one named colour per classic palette with `tools/tune_palette.py`, in one small app.js change (the "original look" otherwise unchanged).

## 13. Great Lakes Summer is weak for red-green colour-blind players
**What:** its pale green land is close to Autumn's tan under deuteranopia (10.4) and to Snow's white in value; a deeper green broke the named-vs-land rules.
**Options:** (a) rework around a cooler, deeper landscape with re-tuned named colours; (b) replace it with a more specific NY theme; (c) keep.
**Recommendation:** (a).

## 14. Aurora and Blue Marble share a dark blue sea at palette level
They read clearly apart in play (night land and glowing rings vs realistic land). Recommendation: keep.

## 15. Part of the art tooling is now committed
To merge the app icon's export path, the three Lua export scripts (`tools/aseprite/{export_theme,globe_frames,icon_layers}.lua`) are committed, byte-identical to the uncommitted copies; `art/themes.json` (it was `{}`) is replaced by the committed manifest. Backups of the originals were kept outside the repo during the run. The rest of item 1 stays uncommitted.

## 16. The flag's sun and stars as scenery (Philippines Classic, Metro Manila Classic)
**What:** `cultural-reviewer` put both themes on HOLD. The php scene shows the flag and coat-of-arms heraldry as a full-screen background (eight-ray sun, three stars), and the stars blink out one at a time, which alters the symbol. The phi scene floats the emblem on the sea, and in mnl the flag sun is the setting sun. This is probably legal under RA 8491 Sec. 34 for a free, non-commercial game, but it goes against Sec. 2 ("reverence ... at all times") and the project's "no flag as wallpaper" rule.
**Done in this run (the reviewer's option A):** replaced it with a natural low, hazy sun disc over the sunset sea in phi, php and mnl. The sunset gradient stays. The do-not lists are updated.
**Other option (B):** keep the emblem as a deliberate patriotic nod in one scene only, with a reason: php or mnl, since Manila and Laguna are two of the eight rays. Draw all three stars always, never blinking, write the meaning into the doc, and get sign-off from a Filipino reviewer.
**Decided (2026-12-05, the owner): the owner chose the flag-style sun.** This reverses option A and the cultural-reviewer's HOLD above. The eight-ray sun is restored on every theme that had it, as before fix round 1: phi with its three stars (still), php with the stars blinking one at a time, mnl the sun alone. The later rounds' parol, boats and sunset-sea gradient stay. The "no national emblem as scenery" lines in the theme docs are replaced by this decision.
**Recommendation:** keep A unless Sean and Krisha want B.

## 17. Easter egg: open choices
- In spring her polka-dot top shows with no jacket on an April evening, chosen so her outfit is recognisable. Recommendation: keep; a light open jacket is the alternative.
- There is no walk-in arrival: they are seated from the first frame. Recommendation: keep for now (idea logged).
- `web/js/gen/egg_figures.js` is about 815 KB of text rows, and it is precached. Recommendation: add a packed or run-length encoding to `png_to_sp.py` after the birthday.
- The couple frames hold 52 colours (both people, two outfits), so they are registered against a whitelist palette, `palettes/egg-couple.hex`, rather than a 16-colour theme palette.

## 18. Metro Manila Dawn and Night need sources for two claims
`cultural-reviewer` asked for sources for the egrets at Laguna de Bay (Dawn) and the ships at anchor (Night). The anchorage is now sourced (PPA anchorage grounds, Coast Guard counts, COLREGs anchor lights), and "dozens" is dropped. No egret record for the lake was found, so the doc now leans on the flyway and the Manila Bay Ramsar site. Both themes pass round 2. Recommendation: have a birder or someone from Laguna confirm the egrets.

## 19. The UI font is not yet drawn in Aseprite
**What:** Sean's scope rule puts the UI font in Aseprite. It was not drawn in this run: building a font from a glyph sheet (`font_from_sheet.py`) needs `fontTools`, which is not installed, and a full glyph sheet did not fit in the fix rounds. Silkscreen (titles) and Jersey 10 (body) are kept. The new `tools/vt/glyphs.py` lists the characters they lack: Jersey 10 lacks ʻ ồ ²; Silkscreen lacks ā ă č đ ł ș ʻ ồ. Separately, the font sizes are not multiples of the fonts' pixel grids (Silkscreen at 13 and 15 px, with a UI zoom of 1.25), so glyph pixels come out uneven on computers.
**Options:** (a) draw `art/ui/font/*.aseprite` and build the font once fontTools is allowed, with `glyphs.py` as the acceptance test; (b) keep the current fonts and patch in the missing glyphs.
**Recommendation:** (a).

## 20. UI states are CSS colour swaps around one drawn frame
The frame (`art/ui/frame.aseprite`) is drawn in Aseprite and used as a mask. Its state colours (pressed, disabled, correct, wrong, focus) come from each theme's CSS, not from palette-swapped exports for each state, because there are 24 themes. Recommendation: keep this.

## 21. The iPhone app is locked to portrait
`Info.plist` allows portrait only, though the web layout handles landscape. The iOS Simulator could not run here: Xcode 15.4 has no iOS runtime, a multi-GB download. Recommendation: install a runtime or test on a phone, then enable landscape.

## 22. Desk Globe's brass ring touches the title plaque on laptop
The home globe is now sized to clear the UI (round 2), but the Desk Globe theme's brass ring reaches about 12 px past the
disc. Recommendation: add a per-theme margin to `homeDisc()` in `app.js`.

## 23. The World game's globe looks different from the home globe
The home globe uses hard light bands and no borders. The playing globe keeps continuous shading and dark borders, because
borders matter for tapping countries, so the look changes when Play is pressed. Recommendation: use the same ramps in
play, with borders in the darkest step.

## 24. The heart in the tinted iOS icon
In the tinted appearance the red heart reads darker than the land, so it shows as a white outline with a dark fill.
Options: accept it; add a 2–3 px light-pink highlight (15 colours); or give the tinted export its own heart layer.
Recommendation: check on a phone first, then decide.

## 25. Classic NYC subway accent
The nyc and nyhd classic accents now match their new fill pink (#ff6dd1). `TH.nysub` keeps the old #ff3caa. Recommendation: match it too.

## 26. The Philippines classic palm
The palm is kept and sourced to DOST-PCAARRD (coconut is grown in 69 of 82 provinces) and to a 2024 study of beach
forests. The Philippine Coconut Authority site could not be fetched. Recommendation: keep it.

## 27. Full-tier test failures that were already on main (resolved)
Fixed on `fix/vt-known-failures`; the full tier now has no failures:
- Palawan card (`flows.learn.php.classic.phone`): a real phone bug. The browser's follow-up click after a tap landed on
  the card's Previous button, which the tap had just opened under the finger. The canvas now cancels that click.
- Prince St (`map.sweep.nysub.classic.desktop`): a tap right on a station selected nothing until a fourth zoom. A tap
  now selects a station that is 2 px nearer than the next and half as far. A second tap during a zoom cancels the first
  zoom instead of fighting it.
- Schooner (`motion.tween.usa.classic.*`): a test gap. The test turns fades off, and on globes the check did not allow
  for a change of zoom. In the app the schooner fades in over 160 ms.
- `motion.history.nysub.classic.phone`: passes on its own and in the last two full runs.

## 28. The `verify-and-build` workflow fails on main (since 2026-12-03, before this pass)
`pipeline/build.py` stops with "NYC: Connecticut vanished in the partition". Commit aa26f0c added Morris County,
Rockland County and two Connecticut planning regions as NYC context. One of them, Greater Bridgeport (09120), lies
wholly outside the NYC window (east of -73.56, north of 41.076), so it can never be drawn. Because the build stops,
the shipped map data was never rebuilt. When the build stops, `colorize.py` doesn't run either, so a rebuilt
usa/world/ny would lose its neighbour colours (`ci`).

With 09120 removed, the build finishes, but the rebuild changes 7 shipped maps:
- nyc and nyhd gain Morris, Rockland and Connecticut as context;
- ny, phi, php and mnl get new centroids, and some outlines change (from build-script changes not yet shipped);
- bag is unchanged.

CI's bot commits whatever the build produces, so fixing the build would ship these geography changes live without review.
A local run of the whole workflow with the one-line fix shows two more problems further on:
- `pipeline/verify.py` fails on two NYC sliver gaps between the new Morris County context and Essex and Passaic
  counties, near (-74.2806, 40.8975) and (-74.3015, 40.9996).
- `pipeline/wiki_bundle.py` crashes with `ValueError: substring not found` in `level()`, while reading a map file
  after nyc.
**Recommendation:** remove "09120" from `ctx_fips` in `build_nyc`. Run `python3 pipeline/build.py` locally, review
the new NYC context and the changed centroids with `tools/vt` (map.sweep, map.pick, flows.learn for those games), then
commit the data together with the fix. Separately: GitHub Actions is locked on the account over billing, so no workflow
runs until that is fixed.

## Human review before release (from cultural-reviewer)
- Vinta: someone from Mindanao or Sulu.
- Parol: someone from Pampanga.
- Metro Manila themes: someone from Manila.
- Baguio themes: a resident, ideally someone with knowledge of the Ibaloi community.
- Item 16 is decided (the owner chose the flag-style sun); a Filipino reviewer may still look at the restored sun and stars.
