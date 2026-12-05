#!/usr/bin/env bash
# Recover native-resolution pixel art from an upscaled / AI "fake pixel art"
# image, using the vendored Retro-Diffusion pixel-art-fixer (Python impl,
# audited: see tools/vendor/AUDIT.md). Vendored code is never modified.
#
# Usage:
#   tools/qa/fix_grid.sh [opts] INPUT OUTPUT.png
#   tools/qa/fix_grid.sh [opts] -o OUTDIR INPUT...      (writes OUTDIR/<stem>_native.png)
# Options:
#   -m full|fast   detection mode (default full; fast = bounded latency)
#   -k N           structure colour count for reconstruction (default: adaptive)
#   -s STEP        skip detection, force this cell size in px
#   -o OUTDIR      batch mode output directory (created if missing)
# Prints one JSON line per image (cols, rows, step, consensus, confidence).
# Limits (from the fixer): min side 16px, max 4 megapixels.
#
# Runs with `uv run --no-project --with ...` when uv exists, else python3
# (which then needs numpy, scipy, opencv-python(-headless), Pillow).
# Python runs isolated (-I -B): only the vendored package dir is added to
# sys.path and the process chdirs to an empty temp dir, so nothing next to
# the images (or in the caller's cwd) can be imported. Bash 3.2 compatible.
set -u

usage() { sed -n '2,21p' "$0" | sed 's/^# \{0,1\}//'; exit "${1:-2}"; }

MODE=full; KCOL=0; STEP=""; OUTDIR=""
while getopts "m:k:s:o:h" opt; do
  case "$opt" in
    m) MODE="$OPTARG" ;;
    k) KCOL="$OPTARG" ;;
    s) STEP="$OPTARG" ;;
    o) OUTDIR="$OPTARG" ;;
    h) usage 0 ;;
    *) usage 2 ;;
  esac
done
shift $((OPTIND - 1))

case "$MODE" in full|fast) ;; *) echo "fix_grid: -m must be full or fast" >&2; exit 2 ;; esac
case "$KCOL" in ''|*[!0-9]*) echo "fix_grid: -k must be a non-negative integer" >&2; exit 2 ;; esac
if [ -n "$STEP" ]; then
  case "$STEP" in *[!0-9.]*|.|'') echo "fix_grid: -s must be a positive number" >&2; exit 2 ;; esac
fi

if [ -n "$OUTDIR" ]; then
  [ "$#" -ge 1 ] || usage 2
  mkdir -p "$OUTDIR" || exit 1
else
  [ "$#" -eq 2 ] || usage 2
fi

HERE="$(cd "$(dirname "$0")" && pwd)"
PKG_DIR="${PIXELFIXER_PY:-$HERE/../vendor/pixel-art-fixer/python}"
if [ ! -f "$PKG_DIR/pixelfixer/api.py" ]; then
  echo "fix_grid: vendored pixelfixer not found at $PKG_DIR" >&2; exit 1
fi
PKG_DIR="$(cd "$PKG_DIR" && pwd)"

read -r -d '' PY_CODE <<'PY_EOF'
import json, os, sys, tempfile
args = sys.argv[1:]
pkg, mode, kcol, step, outdir = args[:5]
items = args[5:]
# resolve every path before leaving the caller's cwd
pkg = os.path.abspath(pkg)
if outdir:
    outdir = os.path.abspath(outdir)
    pairs = []
    for i in items:
        stem = os.path.splitext(os.path.basename(i))[0]
        pairs.append((os.path.abspath(i), os.path.join(outdir, stem + "_native.png")))
else:
    pairs = [(os.path.abspath(items[0]), os.path.abspath(items[1]))]
# import hygiene: drop '' / cwd entries, add only the vendored package root,
# then run from an empty temp dir
cwd = os.getcwd()
sys.path[:] = [p for p in sys.path if p not in ("", ".", cwd)]
sys.path.insert(0, pkg)
_tmp = tempfile.TemporaryDirectory(prefix="fix_grid_")  # removed at exit
os.chdir(_tmp.name)
from pixelfixer.api import process
rc = 0
for src, dst in pairs:
    rec = {"input": src, "output": dst}
    try:
        if os.path.realpath(src) == os.path.realpath(dst):
            raise ValueError("output path equals input path")
        with open(src, "rb") as f:
            data = f.read()
        r = process(data, mode=mode, k_colors=int(kcol),
                    force_step=float(step) if step else None)
        with open(dst, "wb") as f:
            f.write(r.pop("png"))
        rec.update(r)
    except Exception as e:
        rec["error"] = "%s: %s" % (type(e).__name__, e)
        rc = 1
    print(json.dumps(rec), flush=True)
sys.exit(rc)
PY_EOF

export PYTHONDONTWRITEBYTECODE=1
set -- "$PKG_DIR" "$MODE" "$KCOL" "$STEP" "$OUTDIR" "$@"
if command -v uv >/dev/null 2>&1; then
  exec uv run --quiet --no-project \
    --with 'numpy>=1.21' --with 'scipy>=1.7' \
    --with 'opencv-python-headless>=4.5' --with 'Pillow>=9.0' \
    python -I -B -c "$PY_CODE" "$@" </dev/null
else
  exec python3 -I -B -c "$PY_CODE" "$@" </dev/null
fi
