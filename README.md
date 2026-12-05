# Krisha Mapper

A pixel-art geography game for iPhone, made for Krisha. Swipe through the games, tap a place, type its name, and fill in the whole map.

**Games** (one carousel; arrows or swipe; ☰ shows them all with search):

| Game | What you name |
|---|---|
| The World | 199 countries (UN members except Israel, plus Vatican City, Palestine, Taiwan, Kosovo; the United Kingdom as England, Scotland, Wales and Northern Ireland) |
| World Flags | 198 flags (the world game's countries except Northern Ireland, which has no flag of its own): played at the UN in New York: a flag is shown, you type the country, and its flag goes up on its pole in the plaza ([`docs/flags.md`](docs/flags.md)) |
| United States | 50 states |
| State Capitals | 50 capitals |
| New York State | 62 counties |
| New York City | 197 neighborhoods (NYC Planning 2020 NTAs) |
| NYC Subway | 424 stations (all 472 MTA stations; transfer complexes count once) |
| Historic NYC | LPC historic districts (appears once its data is downloaded, see below) |
| Philippines | the biggest islands, then 82 provinces + Metro Manila |
| Metro Manila | 16 cities + Pateros |
| Baguio | all 129 barangays (design notes: [`docs/baguio.md`](docs/baguio.md)) |

Everything (maps, fonts, art) is inside the app, so it works on the subway. Wikipedia fact cards are saved on the phone whenever it's online.

**Make it personal:** edit `web/js/notes.js`. The `hello` line shows the first time she opens the app, and each game can have a note that appears when she completes it.

## Put it on your iPhone (Mac + Xcode, free Apple ID)

1. `git clone https://github.com/seandduncan/krisha-mapper` (or `git pull` in your copy).
2. Open `ios/KrishaMapper.xcodeproj` in Xcode.
3. Click **KrishaMapper** (blue icon, top left) → target **KrishaMapper** → **Signing & Capabilities**:
   - **Team**: pick your Apple ID (add it in Xcode → Settings → Accounts if it's not listed).
   - If Xcode says the bundle identifier is taken, change `com.seandduncan.krishamapper` to anything unique.
4. Plug in the iPhone, unlock it, tap **Trust**. Pick it in the device menu at the top of Xcode and press **▶︎ Run**.
5. First time only, on the phone:
   - Settings → Privacy & Security → **Developer Mode** → on (the phone restarts).
   - Settings → General → VPN & Device Management → your Apple ID → **Trust**.
6. With a free Apple ID the app stops opening after 7 days; plug in and press ▶︎ again to renew.

If the project won't open: `brew install xcodegen && cd ios && xcodegen`, then open the regenerated project.

## Developer mode

In the app: ⚙ Settings → tap **Krisha Mapper 1.0 (1)** at the bottom 7 times. The Developer section has **Almost finish this map**, which names everything but one place in the game on screen so you can test the ending. Every game is always playable; nothing is locked.

## Settings she'll see

- **Spelling help** (on by default): small typos in longer names still count, and it tells you when you're close. It never accepts a name that's as close to a different place. Turn it off for exact spelling only.
- **Sound effects**, **Vibration**, **Start over**.

## Optional before installing (needs internet, on your Mac)

**Historic districts game:** `python3 pipeline/fetch_extra.py`, then `pip3 install numpy scipy pillow && python3 pipeline/build.py && python3 pipeline/verify.py`. The game appears automatically once `web/maps/nyhd.js` exists.

**Bundle verified Wikipedia summaries**

```
python3 pipeline/wiki_bundle.py
```
This checks every place's Wikipedia article (no disambiguation pages; the article's coordinates must fall inside the place) and saves the summaries into the app so the cards work offline from day one. Results: `reports/wikipedia.md`.

## Map data and how it's checked

| Level | Source |
|---|---|
| Countries | Natural Earth 1:50m (1:10m for small and island countries), public domain |
| US states | Natural Earth 1:10m admin-1 |
| NY counties | U.S. Census Bureau county boundaries; NYC's five counties from NYC Planning NTAs |
| NYC neighborhoods | NYC Department of City Planning 2020 NTAs (197 residential; parks, airports and cemeteries shown but not required) |
| Philippines | PSA PSGC 3Q 2026 boundaries via faeldon/philippines-json-maps (MIT) |
| Baguio | unsimplified NAMRIA/PSA barangay boundaries (OCHA, CC BY-IGO) matched to the PSGC 3Q 2026 by faeldon/philippines-psgc-shapefiles (MIT); names and 2024 census counts from the PSA's PSGC publication |

`pipeline/build.py` builds `web/maps/*.js` from `data/raw/`. `pipeline/verify.py` checks every level against the official lists in `pipeline/canonical.py` and against independent sources (Census counties inside their states, NYC Planning neighborhoods inside their Census borough, national and state capitals inside their country/state, Natural Earth provinces inside the PSGC province, island size order). Latest report: [`reports/verification.md`](reports/verification.md).

To rebuild: `pip install numpy scipy pillow && python3 pipeline/build.py && python3 pipeline/verify.py`.

## GitHub Actions

`.github/workflows/data.yml` re-runs the checks, bundles Wikipedia and compiles the iOS app on every push. It needs Actions enabled on your account (it was blocked on 2026-12-03 with "account is locked due to a billing issue"; fix under GitHub → Settings → Billing and plans).

## Testing

`tools/vt` is the automated visual and gameplay test suite. It runs the real app in headless Chromium, offline, and checks errors, golden images, decoration motion (from the decoration framework's own list of what it drew), sprites, layout at six screen sizes (and the header at nine), the map itself (including the tap sweep of every place at every zoom), gameplay flows (including the theme keys and Settings), data, performance and every theme. Full guide: [`docs/TESTING.md`](docs/TESTING.md).

| When | Command |
|---|---|
| Before every commit | `python3 tools/vt/run.py --changed` |
| Before merging a branch | `python3 tools/vt/run.py -j 2` |
| Before a deploy (a push to `main` deploys) or an iOS build | `python3 tools/vt/run.py --full -j 2` |

Exit 0 means nothing failed and every golden change was reviewed (`out/vt/index.html`, `out/vt/summary.json`). Known bugs that still fail are listed in `tools/vt/expectations.json`.
