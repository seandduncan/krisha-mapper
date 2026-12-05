# New York City - Harbor Day

- **Region:** nyc   **Palette:** palettes/nyc-day.hex (16 colours, exported from `web/js/themes.js`)
- **Motif:** a clear day on the Upper Bay: blue water with sparkles, warm sunlit boroughs, vivid green parks, a
  neutral warm-grey land outside the city (so New Jersey never reads as one huge park), the skyline in daylight (sunlit
  roofs and left faces, shaded right faces), the orange Staten Island Ferry once its route fits, three gulls circling
  over open harbour water.
- **Why it is special to this place:** the harbour by day is New York's working front yard: the Staten Island Ferry
  crosses it every 15 to 30 minutes, free, past the Statue of Liberty and Governors Island, and herring gulls follow it.
- **Source(s):** Staten Island Ferry, NYC DOT <https://www.siferry.com/> (unverified link); skyline sources as in
  `nyc-classic.md`; gulls of New York Harbor: NYC Audubon, <https://www.nycaudubon.org/> (unverified link).
- **Changes in this pass (2026-12-05):**
  - Selection outline `sel2` FF3CB3 pink -> 060A0E near-black. Under protanopia and deuteranopia the pink fell into the
    blue water (CIE76 6.2 to 15.9 < 20, vt `map.colours` `selected~all[cvd]`) and the "Show me" grey (4.9). The style
    rule "where the land is pale (daylight) the blink is dark" now holds for the outline too; the blink colours are
    unchanged (dark navy / coral).
  - Named colour 4 8211AF purple -> 7000A3: purple and named 1 (royal blue) collapsed under deuteranopia (3.0 < 6).
  - Both nudged by search over the vt rules (CIE76) and `tools/check_themes.py` (CIEDE2000) together; both pass.
  - The skyline's body, lit edge, shade and unlit windows (`DAY` in `web/js/art.js`) about 10 L* darker (body 9CA8BA
    -> 838D9D), so One World Trade Center's spire shows against the greige land of New Jersey (art-director, round 1).
- **Distinctness vs siblings:** the lightest theme (dominant L* 74). `check_distinct.py nyc`: vs Classic dE00 41, vs
  Manhattanhenge 20 (12 under protanopia: both are light, but blue water vs rose water), vs First Snow 22 (21 hue
  degrees apart; sunlit cream vs snow white, daylight blue vs night navy water, 14 L*). See
  `docs/art/reviews/2026-12-05/nyc/nyc-day-preview-after.png`.
- **Do-not list for this theme:**
  - Gulls and the ferry only over open water, never crossing a borough, line or station.
  - No beach-resort clichés (umbrellas, palms); this is a working harbour.
  - No flags flown as decoration.
- **Review log:** 2026-12-05 palette fixes above (NYC stream). art-director: pending. A New Yorker should review before release.
