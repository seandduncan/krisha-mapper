#!/usr/bin/env bash
# Re-export every .aseprite source covered by art/themes.json.
#
# For each "art/<region>/<theme>/**/*.png": "palettes/<region>-<theme>.hex"
# entry, the PNG glob is turned into a source glob (*.png -> *.aseprite/*.ase)
# and each matching source is exported next to itself with export_theme.lua.
# Then the QA check runs over the result.
#
# Usage:  tools/aseprite/export_all.sh            # 1x only
#         SCALE=3 tools/aseprite/export_all.sh    # also write name@3x.png
#
# Works with macOS's stock bash 3.2 (no globstar/mapfile); needs python3.
set -euo pipefail

ASEPRITE="${ASEPRITE:-/Applications/Aseprite.app/Contents/MacOS/aseprite}"
SCALE="${SCALE:-1}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
export PYTHONDONTWRITEBYTECODE=1

if [ ! -x "$ASEPRITE" ]; then
  echo "Aseprite not found at $ASEPRITE (set ASEPRITE=/path/to/aseprite)" >&2
  exit 1
fi

# Emit "<source>\t<palette>" lines, first manifest match wins (same rule as check_art.py).
pairs_file="$(mktemp)"
trap 'rm -f "$pairs_file"' EXIT
python3 - >"$pairs_file" <<'PY'
import json, re, sys
from pathlib import Path
sys.path.insert(0, "tools/qa")
from check_art import glob_to_regex  # same glob semantics as the QA check
manifest = json.loads(Path("art/themes.json").read_text() or "{}")
rules = []
for glob, pal in manifest.items():
    src = re.sub(r"\.png$", ".aseprite", glob, flags=re.I)
    rules.append((glob_to_regex(src), glob_to_regex(re.sub(r"\.aseprite$", ".ase", src)), pal))
for p in sorted(Path("art").rglob("*")):
    if p.suffix.lower() not in (".aseprite", ".ase"):
        continue
    rp = p.as_posix()
    for a, b, pal in rules:
        if a.match(rp) or b.match(rp):
            print(f"{rp}\t{pal}")
            break
PY

if [ ! -s "$pairs_file" ]; then
  echo "No .aseprite sources match art/themes.json; nothing to export."
  exit 0
fi

count=0
while IFS="$(printf '\t')" read -r src pal; do
  [ -n "$src" ] || continue
  echo "==> $src  ($pal)"
  "$ASEPRITE" -b \
    --script-param input="$src" \
    --script-param palette="$pal" \
    --script-param out="$(dirname "$src")" \
    --script-param scale="$SCALE" \
    --script tools/aseprite/export_theme.lua </dev/null
  png="$(dirname "$src")/$(basename "${src%.*}").png"
  if [ ! -f "$png" ]; then
    echo "export failed: $png was not written" >&2
    exit 1
  fi
  count=$((count + 1))
done <"$pairs_file"

echo "Exported $count file(s). Running art QA..."
if command -v uv >/dev/null 2>&1; then
  uv run --quiet --no-project --with pillow python tools/qa/check_art.py
else
  python3 tools/qa/check_art.py
fi
