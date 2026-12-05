# App icon and themes re-review brief (round 2)

Read everything in the fix worktree, read only: `/Users/seanduncan/code/krisha-mapper/.claude/worktrees/agent-a78dc4e892e7878b8`.

Round-1 findings: `docs/art/reviews/2026-12-05/hero/icon-globe-round1.md`, in the main checkout `/Users/seanduncan/code/krisha-mapper`.

## App icon
Files:
- `art/app/icon/icon.aseprite` (64 px) and `icon-32.aseprite`
- exports in `art/app/icon/export/` and `art/app/icon/layers/`
- `palettes/app-icon.hex` (14 colours)
- home-screen sheet `docs/art/reviews/2026-12-05/themes/icon-after-homescreen.png` (default on light and dark wallpaper, dark, tinted, clear)
- web icons in `web/` and the iOS AppIcon set in `ios/`

Changes:
- **Ring:** N/S/E/W nubs removed; the inner band is dimmed on the lower-right arc.
- **Clouds:** both are puffs with an underside; stray dashes and lone pixels deleted.
- **Ice and islands:** Arctic ice in 3 clusters; Caribbean cut to 2 islands; Scandinavia a 2 px band.
- **Ocean ramp:** hue-shifted.
- **Heart:** a lit pixel on the heart. The 32 px icon has a deliberate 5x4 heart.
- **Stars:** four stars, each at least 8 px from the corners.

## Fourth of July fireworks (themes; art-director only)
- **Code:** `web/js/art.js` (the July section).
- **Bursts:** centred on whole pixels, with spokes mirrored from one table into all octants.
- **Fading:** by stepping down hue-shifted colours, not by alpha.
- **Screenshot:** `docs/art/reviews/2026-12-05/themes/after/usa-july-laptop-play-burst.png`.

## Classic palettes (art-director only)
The colour values in `app.js` `TH` were adjusted so that the colour-blind checks pass. The table is in the worktree's theme docs: `world-blue-marble.md`, `usa-road-atlas.md`, `ny-autumn.md`, `nyc-classic.md`, `philippines-classic.md`, `metro-manila-classic.md`.
