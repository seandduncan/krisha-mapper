# QA tools

## fix_grid.sh: recover native-resolution pixel art

Wraps the vendored [Retro-Diffusion pixel-art-fixer](../vendor/pixel-art-fixer)
(Python implementation, commit `ef376e5`, audited in
[`../vendor/AUDIT.md`](../vendor/AUDIT.md)). Use it on upscaled or AI-generated
"fake" pixel art to detect the pseudo-pixel grid and write a true 1x PNG.

```sh
# one image
tools/qa/fix_grid.sh art/incoming/hero_ai.png /tmp/hero_native.png
# several images -> OUTDIR/<stem>_native.png
tools/qa/fix_grid.sh -o /tmp/native art/incoming/*.png
# options: -m fast (bounded latency), -k N (structure colours), -s STEP (force cell size px)
```

It prints one JSON line per image, for example
`{"cols": 64, "rows": 48, "step_x": 5.0, "consensus": "fast:ac+rl(S)", "confidence": "high", ...}`.
A non-zero exit means an image failed (see its `"error"` field). Check the
`cols`/`rows` against the intended native size, and treat `"confidence": "low"`
results as suspect. Limits: min side 16 px, max 4 MP.

- Runs `uv run --no-project --with numpy --with scipy --with opencv-python-headless --with Pillow`.
  The first run needs network access to PyPI. Without uv it falls back to
  `python3`, which needs those packages installed.
- Python runs with `-I -B`. Only the vendored package is put on `sys.path`, and
  the process runs from an empty temp dir, so files next to the images can't be imported.
- It writes only the output PNG(s), and refuses to overwrite its input.
- The upstream `pixelfixer/cli.py` is broken (it imports a non-existent
  `detector` package). The wrapper calls `pixelfixer.api.process` instead.
