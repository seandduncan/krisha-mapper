# Notes for agents working on this repository

## Testing (required)

Read [`docs/TESTING.md`](docs/TESTING.md). In short:

- **Before every commit:** `python3 tools/vt/run.py --changed`. It must exit 0. Review every golden change and accept it (`tools/vt/intent.json`, `out/vt/review.json`, `python3 tools/vt/run.py --accept`). Commit the baselines with the code.
- **Before merging a branch:** `python3 tools/vt/run.py` (quick tier, every game).
- **Before a deploy** (a push to `main` deploys the web version) **or an iOS build for the owner:** `python3 tools/vt/run.py --full` (or `--shard i/n` on several machines, then `--merge`). Quote its totals line in your hand-off.
- `-j` defaults to one page per CPU. Beside another running test or build, pass a smaller `-j` (`-j 1` on the 2-vCPU VM).
- Never commit with a failing check. Never use `--update` to hide a failure. A bug the owner reports gets a failing check before it gets a fix.
- If you fix a known issue, remove its entry from `tools/vt/expectations.json`.
- New games and themes are picked up automatically from the app (`KM_TEST.games()`, `KM_THEMES`). Review and accept their first goldens.
- The `?test` hook is one block at the top of `web/js/app.js`, plus `web/js/test.js`. Keep it in one block when you merge. `web/js/test.js` is not precached by the service worker (`pipeline/make_sw.py` skips it); run `python3 pipeline/make_sw.py` after any change in `web/`.
- Decorations are checked from the scene's own item list (`KM_SCENE.items`, `KM_SCENE.stats.guard`; `tools/vt/items.py`). A new scene item needs no test code, but it must keep the cut-sprite counter at 0 and must not pop: run `python3 tools/vt/run.py --games <game> --suites motion,sprites --tier full` while you work on a scene.
- `pipeline/sweep_test.py` (every place visible and tappable at every zoom) is also the `map.sweep` check of the full tier.
- Report results as the totals line plus the ids of everything that is not `pass`. Don't paste images.
