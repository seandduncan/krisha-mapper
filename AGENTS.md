# Notes for agents working on this repository

## Testing (required)

Read [`docs/TESTING.md`](docs/TESTING.md). In short:

- **Before every commit:** `python3 tools/vt/run.py --changed`. It must exit 0. Review every golden change and accept it (`tools/vt/intent.json`, `out/vt/review.json`, `python3 tools/vt/run.py --accept`). Commit the baselines with the code.
- **Before merging a branch:** `python3 tools/vt/run.py -j 2` (quick tier, every game).
- **Before a deploy** (a push to `main` deploys the web version) **or an iOS build for the owner:** `python3 tools/vt/run.py --full -j 2`. Quote its totals line in your hand-off.
- Never commit with a failing check. Never use `--update` to hide a failure. A bug the owner reports gets a failing check before it gets a fix.
- If you fix a known issue, remove its entry from `tools/vt/expectations.json`.
- New games and themes are picked up automatically from the app (`KM_TEST.games()`, `KM_THEMES`). Review and accept their first goldens.
- The `?test` hook is one block at the top of `web/js/app.js`, plus `web/js/test.js`. Keep it in one block when you merge.
- Report results as the totals line plus the ids of everything that is not `pass`. Don't paste images.
