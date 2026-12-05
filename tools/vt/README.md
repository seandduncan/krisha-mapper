# tools/vt: visual and gameplay tests

One command: `python3 tools/vt/run.py [--changed | --full] [-j N] [--shard i/n | --merge DIR...] [--games a,b] [--suites a,b] [--only <id glob>] [--against <ref>] [--accept]`.

How agents use it (what to run before a commit and before a deploy, how to review and accept baselines, and how to add a game, theme or scenario): [`docs/TESTING.md`](../../docs/TESTING.md). Design: [`docs/visual_testing.md`](../../docs/visual_testing.md).
