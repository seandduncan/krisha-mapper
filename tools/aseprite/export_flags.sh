#!/usr/bin/env bash
# Export the pixel flags' Aseprite sources (docs/flags.md, "Pixel flags"), then regenerate web/js/gen/flags.js.
#
#   art/flags/wave-<w>x<h>.aseprite   the wave of a cloth size: per frame, the cloth's silhouette painted lit / mid /
#                                     shade / deep (colour keys in wave-<w>x<h>.png.keys.json)
#   art/flags/pole.aseprite           frame 1 the big pole (knob, 2 px shaft), frame 2 the small one; the last row of
#                                     each is the shaft, repeated to any length
#   art/flags/fix/<code>-<w>x<h>.aseprite   a flag corrected by hand at one size (wins over art/flags/cloth/)
#
# Each is exported beside itself as <name>.png + <name>.json with globe_frames.lua (a horizontal strip at 1x).
# Usage: tools/aseprite/export_flags.sh [file.aseprite ...]   (default: all of them)
set -euo pipefail
ASEPRITE="${ASEPRITE:-/Applications/Aseprite.app/Contents/MacOS/aseprite}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
if [ ! -x "$ASEPRITE" ]; then echo "Aseprite not found at $ASEPRITE (set ASEPRITE=/path/to/aseprite)" >&2; exit 1; fi
if [ "$#" -gt 0 ]; then files=("$@"); else files=(art/flags/*.aseprite art/flags/fix/*.aseprite); fi
for src in "${files[@]}"; do
  [ -f "$src" ] || continue
  "$ASEPRITE" -b \
    --script-param input="$src" \
    --script-param out="${src%.aseprite}" \
    --script tools/aseprite/globe_frames.lua </dev/null
done
PY="${PYTHON:-python3}"
"$PY" tools/aseprite/flags_gen.py --emit
