#!/usr/bin/env bash
# Claude Code hook entrypoint (PostToolUse + Stop) for pixel-art QA.
#
# Runs tools/qa/check_art.py --changed and propagates exit 2 so Claude Code
# feeds the failure messages (stderr) back to Claude.
#
# Uses `uv run --with pillow python` when uv is installed, else python3
# (which then needs Pillow installed).
set -u

ROOT="${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/../.." && pwd)}"
cd "$ROOT" || exit 0

# Nothing to do until the art manifest exists.
[ -f art/themes.json ] || exit 0

# Hook input arrives as JSON on stdin. If this is a Stop hook that already
# blocked once (stop_hook_active=true), report but don't block again, to
# avoid an endless stop -> fix -> stop loop.
STOP_ACTIVE=0
if [ ! -t 0 ]; then
  INPUT="$(cat 2>/dev/null || true)"
  if printf '%s' "$INPUT" | grep -Eq '"stop_hook_active"[[:space:]]*:[[:space:]]*true'; then
    STOP_ACTIVE=1
  fi
fi

export PYTHONDONTWRITEBYTECODE=1
if command -v uv >/dev/null 2>&1; then
  uv run --quiet --no-project --with pillow python tools/qa/check_art.py --changed </dev/null
else
  python3 tools/qa/check_art.py --changed </dev/null
fi
status=$?

if [ "$status" -eq 2 ]; then
  if [ "$STOP_ACTIVE" -eq 1 ]; then
    echo "art QA: still failing after a previous Stop-hook block; not blocking again." >&2
    exit 1
  fi
  exit 2
fi
# Any other non-zero (e.g. Pillow/uv unavailable) is a non-blocking error.
[ "$status" -eq 0 ] || exit 1
exit 0
