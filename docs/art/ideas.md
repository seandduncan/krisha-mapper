# Ideas (not built)

Ideas noticed during art passes. One line each: value / effort.


## From the 2026-12-05 art pass

### Easter egg
- A walk-in arrival and sit-down before the bench scene. High value; medium effort (new hand-animated frames).
- Her hand rising to his in the rest idle. Medium value; low effort.
- An occasional hair gust in the end loop. Low value; low effort.

### Pipeline and checks
- Run-length or packed frame encoding in `png_to_sp.py`; `egg_figures.js` is 815 KB of text. Medium value; low effort.
- Run `tools/vt/glyphs.py` in CI once the fonts cover every character. High value; low effort.
- Run `geo_mask --mapgen` in CI once mapgen is committed. Medium value; small effort.
- Re-run `tools/checks/make_refs.py` each quarter against the live MTA, NTA, LPC and PSGC sources. Medium value; small effort.
- Wire `tools/checks/globe_colours.py` into the vt themes suite. Low value; low effort.
- Add `motion.align` at the tablet viewports in the full tier. Low value; low effort.
- Track rockets in `sprites.path`; they rarely appear today. Low value; low effort.
- Bring the vt `--changed` tier back under its 240 s budget; it takes 900–1200 s now. Medium value; medium effort.
- Give `check_distinct.py` an option, aware of `.roles.json`, that compares themes as they look in play. Medium value; medium effort.
- Generate the `docs/themes.md` palette tables from `palettes/`, so there is one source. Small value; small effort.

### Scenes and sprites
- One Vanderbilt beside the Chrysler in the NYC skyline. Accuracy; low effort.
- A second NY Harbor ferry route, e.g. to Governors Island. Low value; low effort.
- A smoke puff from the laker's funnel. Low value; low effort.
- An inclined orbit for the satellite. Low value; low effort.
- Lower the home globe's cloud threshold so clouds cover more than the Pacific. Low value; low effort.
- A lighter heart colour in the tinted iOS icon, so the heart stays solid. Low value; low effort.
- Home globe: a cleanup pass after projection near the pole for the last lone cloud and coast pixels (art-director low follow-up). Low value; low effort.
