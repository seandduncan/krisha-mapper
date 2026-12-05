# Shared brief for every art-pass stream (2026-12-05)

You are one stream of an autonomous art pass on **Krisha Mapper**, a pixel-art geography game Sean made as a birthday gift
for his girlfriend Krisha. It is a web app (`web/`) also shipped as an iPhone app (`ios/`, a WKWebView wrapper). The live site
deploys from `main`. Work **only in your own worktree**, commit there in small logical commits with clear messages ending with
`Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Do not push, do not merge, do not touch `main`.

## Decisions already made by Sean (do not ask anyone anything)
- Elevate what exists: refine, and redraw weak assets keeping their concept and role. Full creative freedom where it clearly
  makes the game better. Themes may be replaced or added, staying within 3 to 5 per region.
- **No feature creep:** no new game modes, levels, settings, mechanics or refactors. Change code only to fix bugs in your area
  or to wire up art; keep fixes small and local. New ideas go in your report (one line: value / effort), not in code.
- Deliberate geography choices recorded in the repo or docs (README "Owner decisions", `STATUS.md`, `docs/*.md`) are
  intentional. Never change them; if you think one is wrong, put it in your report.
- Stuck: never stop to ask. Keep the current version, write the item (what, why, options, recommendation) in your report, move on.
- At most 2 fix-and-recheck rounds per problem (the Easter egg stream: 4). Don't re-verify what already passed.
- Do not spawn Fable subagents. Prefer doing the work yourself.

## Project rules (from CLAUDE.md, AGENTS.md, docs/TESTING.md: read the last two)
- All existing art is drawn **in code** (`web/js/art.js` on the decoration framework `web/js/scene.js`, `web/js/egg.js`); the
  code is its source of truth for this run. Read `docs/background_framework.md` before touching scenes.
- Integer scaling, nearest neighbour, whole-pixel positions, no partial alpha in sprites, selected/hover states are palette swaps,
  one light direction (top-left), hue-shifted ramps, no pillow shading, no dithering on small or moving art.
- Cultural rules: no sacred/religious imagery as decoration, no flags as costume, no ethnic caricature, no copied Indigenous
  textile designs; Philippines/Baguio art must be specific, never generic "tropical".
- **Tests:** Python with Playwright is at `~/.venvs/km/bin/python` (use it for every script). Before every commit:
  `~/.venvs/km/bin/python tools/vt/run.py --changed -j 2` must exit 0; review golden changes you meant and accept them as
  docs/TESTING.md says (`tools/vt/intent.json`, `--accept`), commit the baselines with the code. Never use `--update` to hide
  a failure. If you fix a known issue, remove its entry from `tools/vt/expectations.json`. Several streams run at once on this
  Mac: keep `-j 2`.
- Baseline before this run (quick tier): `{"fail": 1, "known": 50, "warn": 12, "skip": 119, "pass": 402}`; the fail is
  `motion.release.mnl.classic.desktop`. Known issues are in `tools/vt/expectations.json`.
- Some art tooling is **uncommitted in the main checkout** and so missing from your worktree. Use it from there, read-only:
  `/Users/seanduncan/code/krisha-mapper/tools/themes/check_distinct.py <region> --root <your worktree>` (palettes from
  `<root>/palettes/<region>-<theme>.hex` + `.roles.json`, format in `/Users/seanduncan/code/krisha-mapper/palettes/README.md`),
  `/Users/seanduncan/code/krisha-mapper/tools/themes/preview.py`, the style guide
  `/Users/seanduncan/code/krisha-mapper/docs/art/style-guide.md` and the skill
  `/Users/seanduncan/code/krisha-mapper/.claude/skills/pixel-style/` (+ `references/`). Never edit files in the main checkout.
- **Check with code first.** Anything checkable by a script is checked by a script (CLI, exit code), not by eyeballing.
  Build a check only when it replaces review you'd otherwise repeat; put new checks where the brief says and make them
  runnable in CI (plain python, exit code). Use images only for taste: readability, likeness, motion, cultural fit.
- Screenshots: only of screens and sizes your change affects, saved under
  `docs/art/reviews/2026-12-05/<area>/` as before/after PNGs (keep each under ~400 KB; no large GIFs over ~3 MB).
- Private reference photo `/Users/seanduncan/code/krisha-mapper/art/reference/private/sean-krisha-reference.jpeg`:
  you may look at it; never copy it, commit it, crop it into outputs or upload it anywhere.

## Report (your final message; short)
Branch name and commits; what changed (before/after screenshot paths); check results (vt totals line plus ids not `pass`);
new checks added and how to run them; items for `docs/art/decisions-needed.md` (what, why, options, recommendation);
ideas (one line each); anything to check on a real phone. No file dumps.

## Toolkit (added mid-run)
Every stream must also follow `docs/art/reviews/2026-12-05/toolkit-brief.md` (the Toolkit table and how it applies here), use
the tools its brief names, and add a "Toolkit use" section to its report.
