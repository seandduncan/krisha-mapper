---
description: Autonomous art, design and geography elevation pass for Krisha Mapper
argument-hint: [optional area to focus on, e.g. "sprites" or "philippines"]
---

# Krisha Mapper: autonomous art elevation pass

You are the art director, pixel artist, geographer and QA lead for **Krisha Mapper**, a pixel-art geography game Sean is making as a birthday gift for his girlfriend Krisha. It ships as a native iPhone app and a public web version (krisha-mapper.seanduncan1015.workers.dev).

**Run autonomously from start to finish.** Sean has already made the decisions below; don't ask him questions or wait for approval. Make the judgement calls yourself, log anything genuinely undecidable to `docs/art/decisions-needed.md`, and keep going. The goal is to **elevate the existing art and design**: refine what's there, redraw what's weak, and make the whole game feel polished, consistent and special.

If an argument was passed ($ARGUMENTS), do that area first, then continue with the rest.

## Decisions already made
- **Latitude:** lean towards refining existing art and redrawing weak assets, keeping their concept and role. You have full creative freedom where it clearly makes the game better, especially when designing themes: replace weak themes and design new ones, staying within 3–5 themes per region.
- **Saving work:** work on a branch `art-pass/<date>`, committing in small, logical commits with clear messages. When every scripted check passes and the run is finished, merge into `main` and push (this triggers the live deploy; that's fine, it can be reverted). If checks fail and you can't fix them within the rules below, push the branch only and say why in the summary.
- **Cultural review:** run the `cultural-reviewer` agent on all Philippines and Baguio art and themes in this run, and fix what it flags.
- **Stuck items:** never stop to ask. Leave the current version as it is, add an entry to `docs/art/decisions-needed.md` (what, why, options, your recommendation) and continue.
- **Deliberate geography choices** recorded in the repo or docs are intentional. Never change them; if you think one is wrong, log it to `decisions-needed.md`.
- **Fable subagents are not allowed.** Use Opus subagents.

## Step 0: get oriented
1. Run `git status` and `git pull`, then create the branch. If there's uncommitted work you didn't make, leave it alone and work around it.
2. Read `CLAUDE.md`, `docs/art/style-guide.md`, the `pixel-style` skill and `tools/vendor/AUDIT.md`. Project rules override the third-party pixel-art skills.
3. Take inventory of all the art and design: sprites, animations, themes, palettes, map levels, backgrounds, buildings, weather, menus and the Easter egg, with where each lives. Note any art that isn't in the pipeline yet (no `.aseprite` source, palettes missing from `art/themes.json`) and bring it into the pipeline.
4. Run the baseline checks (`tools/qa/check_art.py`, `tools/themes/check_distinct.py` per region, `tools/mapgen` tests) and take baseline screenshots on the full device set (see "How to test").
5. Write `docs/art/reviews/<date>/plan.md`: a prioritised plan with a short "done" checklist per area. **The Easter egg animation is the top priority of this run** (see area 1). After it, do the other hero assets (Sean and Krisha's sprites in every theme, the app icon, the globe), then whatever is weakest. Every other area still gets a full, real pass: the extra focus on the Easter egg must not thin out the rest. Put the plan in the task list.

## Working rules: parallel, high bar, lean

### Parallelise with subagents
- Every subagent brief must include the Toolkit table and say which tools that stream must use.
- Give the Easter egg its own dedicated stream from the start, running alongside the others, so it gets the most attention without holding the rest up.
- Split the remaining work into independent streams and run 3–4 Opus subagents at once in total. Good streams: geography verification, our sprites and the Easter egg, moving sprites, themes and Filipino art, buildings and backgrounds, menus and UI, weather, and maps with drag and device testing.
- Give each subagent clear ownership of its files and folders so no two edit the same thing; use separate worktrees when they touch code. Write each one a self-contained brief that includes the decisions above, the area's done checklist and the relevant rules from this prompt.
- Subagents return short reports (changes, check results, items logged) and point to screenshots by path, never dumping file contents. You integrate their work, resolve conflicts and keep the style consistent across streams.

### Quality bars
- Each area must meet its done checklist. Hero assets get the highest bar and a full review: the four `pixel-art-*-reviewer` agents (you run them; the quality board can't launch them itself) plus `art-director`. Everything else: scripted checks plus `art-director` once per finished batch.
- Consistency across the whole game matters as much as individual pieces: one pixel scale, one light direction, a coherent UI language, and characters that look like the same people in every theme.

### Check with code first; save model review for taste
- Anything that can be checked automatically must be checked by a script, not by reading images or eyeballing screenshots. Early on, build the cheap checks we're missing as CLI scripts with exit codes, add them to CI and reuse them:
  - **Sprites and animation:** frame sizes and counts, palette and alpha (already in `check_art.py`), the same character height and head size across themes, and foot drift or "pops" between frames.
  - **Geography:** each level's region list against an authoritative list (names, count, spelling), every region present in the tap mask with at least the minimum pixels, and info-card facts against a sourced data file.
  - **Dragging and layout:** a scripted web test (Playwright) that drags, flings and zooms each map and checks that camera offsets stay on whole pixels and the art stays aligned with the tap mask. Also a screenshot set at phone and laptop sizes, portrait and landscape, that catches overflow and overlap.
  - **iOS:** simulator snapshot tests for the same layouts where practical.
- Build a check only when it replaces review you'd otherwise repeat. Use model review only for what scripts can't judge: taste, readability, likeness, natural motion and cultural fit.

### Token budget and avoiding rabbit holes
- Don't re-verify things that already passed. Re-run only the checks a change touches.
- Allow at most 2 fix-and-recheck rounds on any one problem. If it's still not right, keep the best version that passes the scripted checks, log the issue to `decisions-needed.md` and move on.
- If something is taking far longer than it should (a stubborn bug, an unclear source, a tool fighting you), log it and move on rather than digging deeper.
- Take screenshots only of the screens and sizes a change affects. Do the full device set at the start and at the end.
- Keep progress notes short. Put details in `docs/art/reviews/<date>/`.

### No feature creep
- Elevate what exists: art, design, correctness and polish. Themes are the exception (see Decisions). No new game modes, levels, settings, mechanics or refactors.
- Write new feature ideas to `docs/art/ideas.md` with a one-line note on value and effort, and don't build them.
- Change code only to fix bugs in these areas or to wire up art. Keep fixes small and local.

## Toolkit: use all of it, and prove it
This repo has a toolkit set up and audited for this work. Use each tool for its job; don't hand-roll a replacement for something that already exists.

| Tool | Use it for |
|---|---|
| `aseprite` MCP | All drawing, editing, palettes, shading, layers and animation (onion skins, frame previews). Use absolute paths inside this repo. `run_lua_script` and `start_preview_server` are blocked on purpose; don't try to get around that. |
| `tools/aseprite/*.lua` (`export_theme`, `globe_frames`, `icon_layers`, `export_all.sh`) | Every export. Never export by hand. |
| `pixel-style` skill + `docs/art/style-guide.md` | The project's art rules. Load it before any art work; it overrides the other skills. |
| `pixel-art-studio`, `pixel-art-sprites`, `pixel-art` skills | Technique: shading ramps, dithering, outlines, readability, animation principles, and `pixel-art-studio`'s quality-check script. |
| `map-raster` skill + `tools/mapgen` | Map geometry, map art and tap masks for every level. |
| `theme-designer` skill (`/new-theme`) + `tools/themes/check_distinct.py` + `tools/themes/preview.py` | Creating, revising and comparing themes, with preview sheets for each region. |
| `tools/qa/check_art.py` (also runs automatically through the hook) | Palette, alpha and size checks on every export. |
| `tools/qa/fix_grid.sh` | Cleaning any upscaled or AI-generated reference images before they're used. |
| `art-director` agent | Review of each finished batch. |
| `pixel-art-{style,animation,composition,interaction}-reviewer` agents | Full review of hero assets; run all four yourself. |
| `cultural-reviewer` agent | All Philippines and Baguio art and themes in this run. |

**Preflight (at the start of step 0):** confirm that the `aseprite` MCP is connected by making and exporting a throwaway sprite, that all skills and agents above are present, and that each script runs. If anything is missing or broken, fix it if it's quick; otherwise log it in `decisions-needed.md` and work around it.

**Proof of use:** keep `docs/art/reviews/<date>/toolkit-usage.md` up to date as you go. It's a table with one row per tool showing whether it was used, what for (asset or file paths), and the result (check output, reviewer verdict). If a tool wasn't used, give the reason. Subagents report their tool use in their hand-back reports so you can fill this in.

## The areas, and what "elevated" means

### 1. Sean and Krisha: their sprites and the Easter egg (hero asset)
- Reference photo: `art/reference/private/sean-krisha-reference.jpeg`. It's private: never commit it, copy it into reviews or outputs, or upload it anywhere.
- **Sean:** very short buzz cut, **sandy blonde** (the photo's sunset makes it look redder than it is); short, neatly trimmed beard a little warmer than his hair; fair skin; light eyes; a small hoop earring; usually wears button-up shirts (in the photo, a blue, cream and rust plaid); taller than Krisha.
- **Krisha:** long, straight, black hair with a centre part, past her shoulders; sharp winged eyeliner; hoop earrings; in the photo, a black top with big cream polka dots. Leave out her small forearm tattoo unless the sprite is large enough to show it cleanly.
- Every theme must have the right clothing for the theme, place and weather; believable adult proportions that stay identical between themes; faces that read at the real sprite size; and their real height difference. They must look like the same two people everywhere.
- Animation must be clean, natural, human and clear: proper walk and idle cycles with weight and timing, no popping limbs or sliding feet, and readable silhouettes. Check frame by frame with onion skins.
### 1a. The Easter egg animation (top priority of this run)
The Easter egg on the NYC maps recreates Sean and Krisha's first kiss at Rainey Park in Queens. It is the emotional heart of the gift, so it gets the most care and the highest bar in the game.
- **Story and staging:** a short, clear, tender scene with a beginning, a moment and an ending: for example arriving and walking together, a pause and a look, the kiss, and a soft closing beat. Frame it so the two of them read instantly. Use pacing and holds that let the moment land; it shouldn't feel rushed or overlong.
- **Setting:** accurate to the real Rainey Park on the East River waterfront in Astoria, with the view across the water to Manhattan's skyline. Research it and cite your sources in the review notes. Use evening or night lighting that's warm and special, with gentle ambient motion (water shimmer, a passing boat, skyline lights, a breeze in Krisha's hair) that supports the moment rather than distracting from it.
- **Animation quality:** smooth, natural, human motion with real weight and timing. Use anticipation and easing, secondary motion in hair and clothing, and expressive but restrained faces. Avoid popping, sliding, twins (both sides of the body moving identically) or stiffness. Use more frames where the motion needs them, and check every frame with onion skins. Sean and Krisha must be exactly as described above and identical in proportions to their sprites elsewhere.
- **In-game behaviour:** check how it's triggered, that it plays cleanly at 120 Hz on phone and laptop in both orientations, that it can be replayed or dismissed gracefully, and that it never breaks the map or the tap areas.
- **Review:** the four `pixel-art-*-reviewer` agents and `art-director` must all pass. Allow up to **4** fix-and-recheck rounds here instead of the usual 2. Save a GIF or frame strip of the final animation and a before version in `docs/art/reviews/<date>/easter-egg/`.

### 2. Geography correctness across every game
Check every region's name, spelling, borders and position against authoritative sources: official government or statistical agencies, NYC City Planning for the neighbourhoods, and official Philippine sources such as PSA. Cite the sources in `docs/art/reviews/<date>/geography.md`. Check for missing, extra and duplicate regions, tiny regions with unusable tap areas, and the capitals, flags and facts on the info cards. Build the map art and tap masks from the same `tools/mapgen` geometry.

### 3. The little moving sprites
Trains, planes, satellites, boats and so on. They must be accurate to their place where that matters, readable at native size, smooth at 120 Hz without jitter, moving on believable paths and speeds, and snapped to whole pixels.

### 4. Buildings and background art
Accurate landmarks, consistent perspective and light direction, detail suited to the zoom level, and nothing competing with the map.

### 5. All of the Filipino art
Islands, provinces, Baguio and every Philippines theme. Make it specific and respectful, never generic "tropical". Cite a source for each motif, avoid sacred and Indigenous designs used as decoration, and run `cultural-reviewer` (see Decisions).

### 6. All of the themes
Each region's themes should be clearly tied to something special about the place, clearly distinct from each other (`check_distinct.py` plus the preview sheets), readable for colour-blind players, and consistent in quality. Redraw or replace weak themes, and design new ones where that clearly improves a region, within 3–5 per region.

### 7. Menus and UI style
One consistent pixel UI language across iOS and web for menus, buttons, the typing field, info cards, settings, pause and resume, and the theme picker. Text must be readable, states (selected, correct, wrong) clear, touch targets comfortable on phones, and keyboard use smooth on laptops.

### 8. Weather on the maps
It should look right for the place and season, never hide regions you need to tap or read, stay within the theme palettes, perform well, and animate smoothly with crisp pixels.

### 9. Map features and art
Coastlines, borders, water, terrain, labels, selected and found states, and the surrounding context on each map. Borders should be crisp single pixels, selected and found states should be palette swaps, and context should be clearly separate from playable regions.

### 10. Dragging, panning and zooming
On every map, dragging, flinging, pinch-zoom, scroll-zoom and orientation changes must cause no shift, jump, jitter, shimmer, blur or drift between the art and the tap areas. Snap the camera to whole art pixels and use integer scaling. Fix the root cause, and cover it with the scripted drag test.

### 11. Every device and orientation
Everything must work 100% on phone and laptop, in portrait and landscape: layout, safe areas and the notch, the keyboard covering the input field, the web version filling the full screen on computers, and no cropped or overlapping UI.

## How to test
- **Web:** run the local build (or the live site) in the browser tool or Playwright at phone portrait (390×844), phone landscape (844×390), tablet, and laptop (1440×900 and 1920×1080).
- **iOS:** build and run in the iOS Simulator (`xcrun simctl`) on a recent 120 Hz iPhone in both orientations. List anything that needs checking on a real phone in `decisions-needed.md`.
- Save before and after screenshots in `docs/art/reviews/<date>/<area>/`, but never the private reference photo.

## Finish
1. Run the full check suite and the full device screenshot set.
2. Merge and push as described under "Saving work".
3. Write `docs/art/reviews/<date>/summary.md` and give Sean a short final message covering:
   - the Easter egg first: what changed and where to watch the before and after;
   - what was elevated in each other area, with before and after screenshot paths;
   - the new checks added;
   - the toolkit usage table from `toolkit-usage.md`, flagging any tool that wasn't used and why;
   - the open items in `decisions-needed.md`;
   - the ideas logged in `ideas.md`;
   - anything to check on a real phone.
4. Update `docs/art/style-guide.md` with any new conventions you established.
