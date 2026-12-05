#!/usr/bin/env python3
"""Pixel-art QA for exported PNGs.

Checks every PNG matched by a glob in art/themes.json:

  * no partial alpha       -- every pixel's alpha must be exactly 0 or 255
  * palette compliance     -- every opaque pixel's RGB must be in the theme's
                              palette file (.hex: one RRGGBB per line)
  * native sizes (opt-in)  -- with --native-sizes, PNGs matched by a glob in
                              art/sizes.json must have the listed [w, h].
                              Files named like foo@3x.png must be exactly
                              3 * [w, h] (the glob is matched against the
                              name with the @Nx suffix removed).

Manifest formats (paths are relative to the repo root):

  art/themes.json  {"art/<region>/<theme>/**/*.png": "palettes/<region>-<theme>.hex"}
  art/sizes.json   {"art/ui/icons/*.png": [16, 16], "art/tiles/**/*.png": [32, 32]}

If a PNG matches several globs, the first entry (manifest order) wins.
Palette files may contain blank lines and comments starting with ';' or
'//' (or '#' followed by something that isn't six hex digits).

Usage:
  python tools/qa/check_art.py                     # every PNG in the manifest
  python tools/qa/check_art.py art/a/b/x.png ...   # only these files
  python tools/qa/check_art.py --changed           # only PNGs changed vs git
  python tools/qa/check_art.py --native-sizes      # also check 1x sizes

Exit codes: 0 = OK (or nothing to check), 2 = QA failures (Claude Code hooks
feed stderr back to Claude on exit 2), 1 = environment problem (e.g. Pillow
missing). All messages go to stderr.
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
THEMES = "art/themes.json"
SIZES = "art/sizes.json"
MAX_EXAMPLES = 5
SCALE_RE = re.compile(r"^(?P<stem>.*)@(?P<n>\d+)x\.png$", re.IGNORECASE)
HEX_RE = re.compile(r"^#?([0-9a-fA-F]{6})$")


def log(msg: str = "") -> None:
    print(msg, file=sys.stderr)


# --------------------------------------------------------------------------
# glob matching (supports *, ?, [..] and ** across directories)
# --------------------------------------------------------------------------
def glob_to_regex(pattern: str) -> re.Pattern:
    i, out = 0, []
    while i < len(pattern):
        c = pattern[i]
        if pattern.startswith("**/", i):
            out.append("(?:.*/)?")
            i += 3
            continue
        if pattern.startswith("**", i):
            out.append(".*")
            i += 2
            continue
        if c == "*":
            out.append("[^/]*")
        elif c == "?":
            out.append("[^/]")
        elif c == "[":
            j = pattern.find("]", i + 1)
            if j == -1:
                out.append(re.escape(c))
            else:
                body = pattern[i + 1:j]
                if body.startswith("!"):
                    body = "^" + body[1:]
                out.append("[" + body.replace("\\", "\\\\") + "]")
                i = j
        else:
            out.append(re.escape(c))
        i += 1
    return re.compile("^" + "".join(out) + "$")


def rel(p: Path) -> str:
    try:
        return p.resolve().relative_to(REPO).as_posix()
    except ValueError:
        return p.as_posix()


# --------------------------------------------------------------------------
# manifests and palettes
# --------------------------------------------------------------------------
class ConfigError(Exception):
    pass


def load_json(relpath: str):
    path = REPO / relpath
    if not path.exists():
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        raise ConfigError(f"{relpath}: invalid JSON: {e}") from e


def load_themes() -> list[tuple[str, re.Pattern, str]]:
    data = load_json(THEMES)
    if data is None:
        return []
    if not isinstance(data, dict):
        raise ConfigError(f"{THEMES}: expected an object mapping PNG globs to palette files")
    out = []
    for glob, pal in data.items():
        if not isinstance(pal, str):
            raise ConfigError(f"{THEMES}: value for {glob!r} must be a palette path string")
        out.append((glob, glob_to_regex(glob), pal))
    return out


def load_sizes() -> list[tuple[str, re.Pattern, tuple[int, int]]]:
    data = load_json(SIZES)
    if data is None:
        return []
    if not isinstance(data, dict):
        raise ConfigError(f"{SIZES}: expected an object mapping PNG globs to [width, height]")
    out = []
    for glob, wh in data.items():
        if (not isinstance(wh, list) or len(wh) != 2
                or not all(isinstance(v, int) and v > 0 for v in wh)):
            raise ConfigError(f"{SIZES}: value for {glob!r} must be [width, height] (positive ints)")
        out.append((glob, glob_to_regex(glob), (wh[0], wh[1])))
    return out


_palette_cache: dict[str, frozenset] = {}


def load_palette(relpath: str) -> frozenset:
    if relpath in _palette_cache:
        return _palette_cache[relpath]
    path = REPO / relpath
    if not path.is_file():
        raise ConfigError(f"palette file not found: {relpath}")
    colours = set()
    for n, raw in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        line = raw.strip()
        if not line:
            continue
        m = HEX_RE.match(line)
        if m:
            h = m.group(1)
            colours.add((int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)))
        elif line.startswith((";", "//", "#")):
            continue
        else:
            raise ConfigError(f"{relpath}:{n}: expected RRGGBB, got {raw!r}")
    if not colours:
        raise ConfigError(f"palette file is empty: {relpath}")
    _palette_cache[relpath] = frozenset(colours)
    return _palette_cache[relpath]


# --------------------------------------------------------------------------
# selecting files
# --------------------------------------------------------------------------
def all_art_pngs() -> list[str]:
    art = REPO / "art"
    if not art.is_dir():
        return []
    return sorted(rel(p) for p in art.rglob("*") if p.is_file() and p.suffix.lower() == ".png")


def git_lines(*args: str) -> list[str] | None:
    try:
        r = subprocess.run(["git", "--no-optional-locks", "-c", "core.quotePath=false", *args],
                           cwd=REPO, capture_output=True, text=True, timeout=30)
    except (OSError, subprocess.TimeoutExpired):
        return None
    if r.returncode != 0:
        return None
    return [ln for ln in r.stdout.splitlines() if ln.strip()]


def changed_paths() -> set[str]:
    paths: set[str] = set()
    status = git_lines("status", "--porcelain", "--untracked-files=all", "--", "art/", "palettes/")
    if status is None:
        log("art QA: warning: `git status` failed; --changed found nothing")
        status = []
    for ln in status:
        p = ln[3:]
        if " -> " in p:
            p = p.split(" -> ", 1)[1]
        paths.add(p.strip().strip('"'))
    diff = git_lines("diff", "--name-only", "origin/main...HEAD", "--", "art/", "palettes/")
    if diff:
        paths.update(diff)
    return paths


def select_changed(themes) -> list[str]:
    changed = changed_paths()
    if not changed:
        return []
    every = all_art_pngs()
    # A change to a manifest re-checks everything; a palette change re-checks its themes.
    if THEMES in changed or SIZES in changed:
        return every
    selected = {p for p in changed if p.lower().endswith(".png") and (REPO / p).is_file()}
    touched_palettes = {p for p in changed if p.startswith("palettes/")}
    if touched_palettes:
        for p in every:
            hit = first_theme(themes, p)
            if hit and hit[2] in touched_palettes:
                selected.add(p)
    return sorted(selected)


def first_theme(themes, path: str):
    for entry in themes:
        if entry[1].match(path):
            return entry
    return None


# --------------------------------------------------------------------------
# checks
# --------------------------------------------------------------------------
def fmt_rgb(c) -> str:
    return "#%02X%02X%02X" % tuple(c[:3])


def find_examples(img, predicate, limit=MAX_EXAMPLES):
    """Return [(x, y, rgba)] for the first pixels matching predicate."""
    pix = img.load()
    out, seen = [], set()
    for y in range(img.height):
        for x in range(img.width):
            px = pix[x, y]
            if predicate(px) and px not in seen:
                seen.add(px)
                out.append((x, y, px))
                if len(out) >= limit:
                    return out
    return out


def check_png(path: str, palette_path: str | None, sizes, native_sizes: bool) -> list[str]:
    from PIL import Image

    problems: list[str] = []
    try:
        with Image.open(REPO / path) as im:
            mode = im.mode
            img = im.convert("RGBA")
    except Exception as e:  # noqa: BLE001
        return [f"cannot open PNG: {e}"]

    colours = img.getcolors(maxcolors=img.width * img.height + 1) or []

    partial = [(n, c) for n, c in colours if c[3] not in (0, 255)]
    if partial:
        total = sum(n for n, _ in partial)
        alphas = sorted({c[3] for _, c in partial})
        ex = find_examples(img, lambda px: px[3] not in (0, 255))
        where = ", ".join(f"({x},{y}) alpha={px[3]}" for x, y, px in ex)
        problems.append(
            f"partial alpha: {total} pixel(s) with alpha not 0/255 "
            f"(values {alphas[:8]}{'...' if len(alphas) > 8 else ''}); e.g. {where}. "
            f"Use hard-edged pixels only: alpha must be 0 or 255.")

    if palette_path is not None:
        pal = load_palette(palette_path)
        bad = [(n, c) for n, c in colours if c[3] == 255 and c[:3] not in pal]
        if bad:
            total = sum(n for n, _ in bad)
            bad.sort(reverse=True)
            listed = ", ".join(f"{fmt_rgb(c)} x{n}" for n, c in bad[:8])
            badset = {c for _, c in bad}
            ex = find_examples(img, lambda px: px in badset)
            where = ", ".join(f"{fmt_rgb(px)} at ({x},{y})" for x, y, px in ex)
            problems.append(
                f"{len(bad)} colour(s) not in palette {palette_path} ({total} pixel(s)): "
                f"{listed}{' ...' if len(bad) > 8 else ''}; first seen: {where}. "
                f"Re-export from Aseprite with tools/aseprite/export_theme.lua or fix the palette.")

    if native_sizes and sizes:
        m = SCALE_RE.match(path)
        scale, base = (int(m.group("n")), m.group("stem") + ".png") if m else (1, path)
        for glob, rx, (w, h) in sizes:
            if rx.match(base):
                ew, eh = w * scale, h * scale
                if (img.width, img.height) != (ew, eh):
                    note = f" ({scale}x of {w}x{h})" if scale != 1 else ""
                    problems.append(f"size {img.width}x{img.height}, expected {ew}x{eh}{note} per {SIZES} [{glob}]")
                break

    if mode not in ("P", "RGBA", "RGB", "LA", "L", "PA"):
        problems.append(f"unusual PNG mode {mode!r}")
    return problems


# --------------------------------------------------------------------------
def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("files", nargs="*", help="PNG paths to check (default: all PNGs in the manifest)")
    ap.add_argument("--changed", action="store_true",
                    help="only PNGs changed per git status / git diff origin/main...HEAD")
    ap.add_argument("--native-sizes", action="store_true", help=f"also check sizes from {SIZES}")
    ap.add_argument("--strict", action="store_true",
                    help="treat PNGs under art/ that match no manifest glob as failures")
    args = ap.parse_args(argv)

    try:
        themes = load_themes()
        sizes = load_sizes() if args.native_sizes else []
    except ConfigError as e:
        log(f"art QA: FAILED: {e}")
        return 2

    if not themes:
        log(f"art QA: note: {THEMES} is missing or empty; nothing to check.")
        return 0

    explicit = bool(args.files)
    if explicit:
        files = []
        for f in args.files:
            p = Path(f)
            p = p if p.is_absolute() else Path.cwd() / p
            if not p.is_file():
                log(f"art QA: FAILED: {f}: file not found")
                return 2
            files.append(rel(p))
    elif args.changed:
        files = select_changed(themes)
        if not files:
            return 0
    else:
        files = all_art_pngs()

    try:
        from PIL import Image  # noqa: F401
    except ImportError:
        log("art QA: Pillow is not installed. Run `pip install pillow` or "
            "`uv run --with pillow python tools/qa/check_art.py`.")
        return 1

    failures: dict[str, list[str]] = {}
    unmapped: list[str] = []
    checked = 0
    for path in files:
        if not path.lower().endswith(".png"):
            continue
        hit = first_theme(themes, path)
        if hit is None:
            if explicit or path.startswith("art/"):
                unmapped.append(path)
            # Still check alpha for explicitly named files.
            if not explicit:
                continue
        try:
            probs = check_png(path, hit[2] if hit else None, sizes, args.native_sizes)
        except ConfigError as e:
            probs = [str(e)]
        checked += 1
        if probs:
            failures[path] = probs

    if unmapped:
        label = "FAILED" if args.strict else "warning"
        log(f"art QA: {label}: {len(unmapped)} PNG(s) match no glob in {THEMES} "
            f"(palette not checked):")
        for p in unmapped[:20]:
            log(f"  - {p}")
        if len(unmapped) > 20:
            log(f"  ... and {len(unmapped) - 20} more")
        if args.strict:
            for p in unmapped:
                failures.setdefault(p, []).append(f"no palette mapping in {THEMES}")

    if failures:
        log(f"art QA: FAILED: {len(failures)} of {max(checked, len(failures))} PNG(s) have problems")
        for path, probs in failures.items():
            log(f"{path}:")
            for pr in probs:
                log(f"  - {pr}")
        return 2

    log(f"art QA: OK ({checked} PNG(s) checked)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
