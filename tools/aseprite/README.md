# Aseprite automation

Batch scripts for exporting art from `.aseprite` sources (the source of truth
under `art/`). All of them run headless with `-b`. Set `ASEPRITE` if Aseprite
isn't in the default macOS location:

```sh
ASEPRITE="${ASEPRITE:-/Applications/Aseprite.app/Contents/MacOS/aseprite}"
```

**`--script-param` arguments must come BEFORE `--script`.** Aseprite runs the
script when it reaches `--script`, so params given after it are ignored.

Each script prints `wrote ...` lines on success. On a bad param it prints an
error to stderr; check the output files exist rather than relying only on
Aseprite's exit code.

## export_theme.lua: palette-locked PNG export

Loads the theme palette from a `.hex` file (one `RRGGBB` per line; index 0 is
kept transparent), converts to indexed colour with no dithering, and writes
`<name>.png` at 1x. With `scale` > 1 it also writes `<name>@<scale>x.png`
(nearest-neighbour). The `.aseprite` file isn't changed.

```sh
"$ASEPRITE" -b \
  --script-param input=art/europe/coast/tiles/water.aseprite \
  --script-param palette=palettes/europe-coast.hex \
  --script-param out=art/europe/coast/tiles \
  --script-param scale=3 \
  --script tools/aseprite/export_theme.lua
```

| param     | default                 | notes                          |
|-----------|-------------------------|--------------------------------|
| `input`   | required                | `.aseprite` / `.ase`           |
| `palette` | required                | `.hex`, max 255 colours        |
| `out`     | input's directory       | created if missing             |
| `scale`   | `1`                     | positive integer               |
| `name`    | input file title        | output base name               |

Off-palette colours are snapped to the nearest palette entry, so check the
result visually if `check_art.py` used to flag that file. Semi-transparent
pixels become either fully transparent or opaque.

## globe_frames.lua: animation to sprite sheet + JSON

Exports every frame (or only the frames of one tag) to `<out>.png` and
`<out>.json` (Aseprite's JSON: frame rects, durations, tags) at an integer
scale.

```sh
"$ASEPRITE" -b \
  --script-param input=art/globe/globe.aseprite \
  --script-param out=build/art/globe-spin \
  --script-param tag=spin \
  --script-param layout=rows \
  --script-param columns=8 \
  --script-param scale=2 \
  --script tools/aseprite/globe_frames.lua
```

| param     | default                      | notes                                  |
|-----------|------------------------------|----------------------------------------|
| `input`   | required                     |                                        |
| `out`     | `<input dir>/<title>-sheet`  | path without extension                 |
| `tag`     | all frames                   | errors with the list of tags if unknown|
| `layout`  | `horizontal`                 | or `rows`                              |
| `columns` | `ceil(sqrt(frames))`         | only for `layout=rows`                 |
| `scale`   | `1`                          | positive integer, nearest-neighbour    |
| `format`  | `array`                      | or `hash` (JSON frame list style)      |

## icon_layers.lua: layered app icon for Icon Composer

Exports each visible layer of a square icon as its own square PNG, scaled to
1024×1024 by an integer factor. Files are numbered bottom-to-top
(`01-background.png`, `02-land.png`, ...). The canvas must be square and the
size must divide evenly by its width (16, 32, 64, 128, 256 or 512 px for 1024).
Uses frame 1. Hidden layers, reference layers and layers in hidden groups are
skipped. Layer opacity and blend modes are not applied, because Icon Composer
sets those itself.

```sh
"$ASEPRITE" -b \
  --script-param input=art/icon/app-icon.aseprite \
  --script-param out=build/icon-layers \
  --script tools/aseprite/icon_layers.lua
```

Optional `size=` (default `1024`).

## export_all.sh: re-export every theme

Reads `art/themes.json`. For each `"art/<region>/<theme>/**/*.png":
"palettes/<region>-<theme>.hex"` entry it finds the matching
`.aseprite`/`.ase` sources (same glob with the extension swapped) and exports
each one next to itself with `export_theme.lua`. Then it runs
`tools/qa/check_art.py`. If a file matches more than one entry, the first entry
wins, the same rule `check_art.py` uses.

```sh
tools/aseprite/export_all.sh            # 1x only
SCALE=3 tools/aseprite/export_all.sh    # plus name@3x.png
```

The core of it, if you want to adapt it:

```sh
ASEPRITE="${ASEPRITE:-/Applications/Aseprite.app/Contents/MacOS/aseprite}"
python3 -c '
import json; m = json.load(open("art/themes.json"))
for g, p in m.items(): print(g + "\t" + p)' |
while IFS="$(printf "\t")" read -r glob pal; do
  # art/<region>/<theme>/**/*.png  ->  art/<region>/<theme>
  dir="${glob%%/\**}"; dir="${dir%%/\*.png}"
  find "$dir" -name '*.aseprite' | while read -r src; do
    "$ASEPRITE" -b \
      --script-param input="$src" \
      --script-param palette="$pal" \
      --script-param out="$(dirname "$src")" \
      --script tools/aseprite/export_theme.lua </dev/null
  done
done
```

## QA

`tools/qa/check_art.py` checks exported PNGs against the manifest:
- No partial alpha.
- Every opaque pixel's colour is in the theme palette.
- With `--native-sizes`, files match the sizes in `art/sizes.json`, for
  example `{"art/ui/icons/*.png": [16, 16]}`. A `foo@3x.png` must be exactly
  3× that size.

```sh
uv run --no-project --with pillow python tools/qa/check_art.py             # everything
uv run --no-project --with pillow python tools/qa/check_art.py --changed   # git-changed only
uv run --no-project --with pillow python tools/qa/check_art.py art/x/y/z.png
```

It runs automatically:
- In Claude Code, through `.claude/settings.json` hooks: `PostToolUse` on
  Bash and MCP tools, plus `Stop`, both calling `tools/qa/run_art_checks.sh`.
- In CI, through `.github/workflows/art-qa.yml`.

Exit code 2 means QA failures; the details are on stderr.

## Pixel flags: export_flags.sh, flag_cloth.py, flags_gen.py

The World Flags pixel flags (`art/flags/`, docs/flags.md "Pixel flags"). `export_flags.sh [file.aseprite ...]` exports
the waves, the pole and the hand fixes beside themselves with `globe_frames.lua`, then runs `flags_gen.py --emit`
(`web/js/gen/flags.js`; `--check` in CI). `flag_cloth.py` reduces `web/flags/*.svg` to the cloth atlases
(`art/flags/cloth/`) and writes `palettes/flags-cloth.hex`; it needs Playwright. `flags_preview.py OUT.gif` draws a
review GIF with the game's own module (needs node).
