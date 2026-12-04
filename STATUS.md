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

## Known minor items
- Very small countries (Monaco, Singapore, Maldives) are simplified at globe scale; they're played via tap squares.
- Sibutu (island #32) is smaller in the map source than Wikipedia's figure.
- 127 subway stations have no Wikipedia article, so no fact card.
- Owner decisions: no Israel — its whole area is drawn and counted as Palestine; internationally recognized borders elsewhere (Crimea, Northern Cyprus, Golan…), except the de facto lines in Kashmir/Aksai Chin and the Kurils.
- GitHub Actions is blocked by an account billing lock; the workflow is ready once that's cleared.

## Free public web version (Cloudflare Pages)
GitHub Pages would need GitHub Actions, which are blocked on this account by the billing lock. Cloudflare Pages is free
(unlimited bandwidth) and reads straight from the GitHub repo:
1. Sign up at dash.cloudflare.com (free) → Workers & Pages → Create → Pages → Connect to Git → pick `krisha-mapper`.
2. Framework preset: None. Build command: `exit 0`. Build output directory: `web`. Save and Deploy.
3. You get `https://krisha-mapper.pages.dev` (or similar). Every push to `main` redeploys automatically.
On its own site the web version can also reach Wikipedia, so fact cards work online (they can't inside the Claude page).
