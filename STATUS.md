# Krisha Mapper — status

## Install on the iPhone (Mac with Xcode)
1. `git clone https://github.com/seandduncan/krisha-mapper && cd krisha-mapper`
2. Open `ios/KrishaMapper.xcodeproj` (if it won't open: `brew install xcodegen && cd ios && xcodegen`).
3. Target → Signing & Capabilities → Team: your Apple ID (Personal Team); change the bundle id if Xcode asks.
4. Plug in the iPhone, pick it as the run destination, press Run.
5. On the phone: Settings → General → VPN & Device Management → trust your developer certificate.
   A free Apple ID build lasts 7 days; press Run again to renew.

## Before giving it to Krisha (on the Mac, needs internet)
- `python3 pipeline/wiki_bundle.py` — bundles verified Wikipedia summaries so fact cards work offline.
- `python3 pipeline/fetch_extra.py && python3 pipeline/build.py nyhd` — adds the NYC Historic Districts game.
- Optionally write personal notes in `web/js/notes.js` (welcome message + per-game notes).

## Developer mode
Settings (gear) → tap the version number 7 times → "Almost finish this map" and other test tools.

## Verification done
- UX: three independent review rounds (ux.md, ux2a/b.md, ux3.md); all P0/P1 fixed.
- Art: two rounds per location. Subway design: one round (a second critic is pending).
- Data: built from official sources, own verify.py PASS on every level, plus an independent
  round-3 verifier (≈730 point tests, 162 area checks, full name lists): 0 blocking issues.

## Baguio (added 2026-12-03)
- New game: Baguio, all 129 barangays, after Metro Manila in the Philippines branch. Design, sources and checks: `docs/baguio.md`.
- Boundaries are the unsimplified PSGC 3Q 2026 shapes; `pipeline/import_baguio.py` cuts them from the national shapefiles
  (the two downloads and their checksums are named at the top of that script). Names and 2024 census counts are the PSA's own list.
- To do on the Mac with internet: `python3 pipeline/wiki_bundle.py` also bundles the five Baguio cards that have a Wikipedia article.

## United Kingdom as four countries (added 2026-12-04)
- The world game names England, Scotland, Wales and Northern Ireland separately (199 places). Shapes: Natural Earth 10m admin-0
  map units (`data/raw/naturalearth/ne_10m_admin_0_map_units_gb.geojson`, staged by `pipeline/stage_raw.py --ne-units`); they share
  the UK shape's vertices, so the coast and the Irish border are unchanged. Isle of Man and the Channel Islands stay unnamed context.
- Typing "United Kingdom", "UK", "Britain" or "Great Britain" gets a hint to name the four countries separately.
- Cards: ONS mid-2025 population estimates; ONS Standard Area Measurements (Dec 2024, area to mean high water incl. inland water).
  Northern Ireland has no official flag of its own: its card shows the Union Flag with a "Flag" row saying so (never the Ulster Banner).
- Old saves: a named (or revealed) United Kingdom becomes all four named (or revealed) when the save is loaded.

## Known minor items
- Very small countries (Monaco, Singapore, Maldives) are simplified at globe scale; they're played via tap squares.
- Sibutu (island #32) is smaller in the map source than Wikipedia's figure.
- 127 subway stations have no Wikipedia article, so no fact card.
- Owner decisions: no Israel — its whole area is drawn and counted as Palestine; internationally recognized borders elsewhere (Crimea, Northern Cyprus, Golan…), except the de facto lines in Kashmir/Aksai Chin and the Kurils.
- Baguio: Bagong Lipunan (the market area) has no residents but is still a barangay in the PSA list, so it is on the map (card shows 0).
  The city has discussed merging barangays since 2025; nothing is enacted. Check the PSGC again before a later release.
- Baguio: 51 of the 129 barangays are too small to tap at the whole-city view; they get the usual tap squares and are easy to tap after zooming in.
- GitHub Actions is blocked by an account billing lock; the workflow is ready once that's cleared.

## Free public web version (Cloudflare Pages)
GitHub Pages would need GitHub Actions, which are blocked on this account by the billing lock. Cloudflare Pages is free
(unlimited bandwidth) and reads straight from the GitHub repo:
1. Sign up at dash.cloudflare.com (free) → Workers & Pages → Create → Pages → Connect to Git → pick `krisha-mapper`.
2. Framework preset: None. Build command: `exit 0`. Build output directory: `web`. Save and Deploy.
3. You get `https://krisha-mapper.pages.dev` (or similar). Every push to `main` redeploys automatically.
On its own site the web version can also reach Wikipedia, so fact cards work online (they can't inside the Claude page).
