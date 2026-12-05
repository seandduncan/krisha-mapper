#!/usr/bin/env python3
"""Render a quick review sheet for a theme palette (swatches + sample map + simulations).

Single theme (default output docs/art/themes/previews/<region>-<theme>.png):

  row 1  every palette colour in file order (8x8 swatches)
  row 2  the roles from palettes/<region>-<theme>.roles.json, labelled
         (OCN ocean, LND land, BRD border, CTX context land, SEL selected, FND found,
          TXT UI text, BG UI bg, AC1.. accents)
  row 3  a 64x48 sample map drawn only with role colours (ocean, a landmass split into
         regions with 1px borders, one selected and one found region, context land in the
         corner, accent markers, a UI bar), then the same map in greyscale and under
         protanopia, deuteranopia and tritanopia simulation

Region comparison (--compare, output docs/art/themes/previews/<region>-siblings.png):
one row per theme with roles (sorted by slug, numbered 1..n), each row the sample map in
normal vision, greyscale and the three simulations.

The sheet is drawn at 1x and scaled by an integer factor with nearest-neighbour; every
pixel is opaque. Previews are review aids, not game art: they live outside art/, so
tools/qa/check_art.py does not check them, and they must never be shipped as assets.

Usage:
  python3 tools/themes/preview.py <region> <theme> [--scale 4] [--out PATH] [--root DIR]
  python3 tools/themes/preview.py <region> --compare [--scale 3]

Needs Pillow (`uv run --with pillow python tools/themes/preview.py ...` if it is not
installed). Exit codes: 0 = written, 1 = usage/environment problem.
"""
from __future__ import annotations

import argparse
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import check_distinct as cd  # noqa: E402

MAP_W, MAP_H, UI_H = 64, 48, 9
GAP = 3
MARGIN = 3
VIEWS = (("NRM", "normal"), ("GRY", "greyscale"), ("PRO", "protanopia"),
         ("DEU", "deuteranopia"), ("TRI", "tritanopia"))
ROLE_LABELS = (("ocean", "OCN"), ("land", "LND"), ("border", "BRD"), ("context_land", "CTX"),
               ("selected", "SEL"), ("found", "FND"), ("ui_text", "TXT"), ("ui_bg", "BG"))

# 3x5 bitmap font ('#' = ink)
FONT = {
    "A": ("###", "#.#", "###", "#.#", "#.#"), "B": ("##.", "#.#", "##.", "#.#", "##."),
    "C": ("###", "#..", "#..", "#..", "###"), "D": ("##.", "#.#", "#.#", "#.#", "##."),
    "E": ("###", "#..", "##.", "#..", "###"), "F": ("###", "#..", "##.", "#..", "#.."),
    "G": ("###", "#..", "#.#", "#.#", "###"), "I": ("###", ".#.", ".#.", ".#.", "###"),
    "L": ("#..", "#..", "#..", "#..", "###"), "M": ("#.#", "###", "###", "#.#", "#.#"),
    "N": ("##.", "#.#", "#.#", "#.#", "#.#"), "O": ("###", "#.#", "#.#", "#.#", "###"),
    "P": ("###", "#.#", "###", "#..", "#.."), "R": ("##.", "#.#", "##.", "#.#", "#.#"),
    "S": ("###", "#..", "###", "..#", "###"), "T": ("###", ".#.", ".#.", ".#.", ".#."),
    "U": ("#.#", "#.#", "#.#", "#.#", "###"), "X": ("#.#", "#.#", ".#.", "#.#", "#.#"),
    "Y": ("#.#", "#.#", "###", ".#.", ".#."), " ": ("...",) * 5,
    "0": ("###", "#.#", "#.#", "#.#", "###"), "1": (".#.", "##.", ".#.", ".#.", "###"),
    "2": ("###", "..#", "###", "#..", "###"), "3": ("###", "..#", ".##", "..#", "###"),
    "4": ("#.#", "#.#", "###", "..#", "..#"), "5": ("###", "#..", "###", "..#", "###"),
    "6": ("###", "#..", "###", "#.#", "###"), "7": ("###", "..#", "..#", ".#.", ".#."),
    "8": ("###", "#.#", "###", "#.#", "###"), "9": ("###", "#.#", "###", "..#", "###"),
}


def log(msg: str = "") -> None:
    print(msg, file=sys.stderr)


def text_width(s: str) -> int:
    return len(s) * 4 - 1 if s else 0


def draw_text(px, x: int, y: int, s: str, colour) -> None:
    for i, ch in enumerate(s.upper()):
        glyph = FONT.get(ch, FONT[" "])
        for gy, row in enumerate(glyph):
            for gx, cell in enumerate(row):
                if cell == "#":
                    px[x + i * 4 + gx, y + gy] = colour


def fill(px, x0: int, y0: int, w: int, h: int, colour) -> None:
    for y in range(y0, y0 + h):
        for x in range(x0, x0 + w):
            px[x, y] = colour


def swatch(px, x0: int, y0: int, w: int, h: int, colour, bg, ink) -> None:
    """Swatch; outlined in the ink colour when it would vanish into the background."""
    fill(px, x0, y0, w, h, colour)
    if tuple(colour) == tuple(bg):
        for x in range(x0, x0 + w):
            px[x, y0] = px[x, y0 + h - 1] = ink
        for y in range(y0, y0 + h):
            px[x0, y] = px[x0 + w - 1, y] = ink


# --------------------------------------------------------------------------------------
# sample map (deterministic, role colours only)
# --------------------------------------------------------------------------------------
SEEDS = ((14, 12), (28, 8), (42, 14), (12, 26), (27, 22), (40, 28), (24, 33))
SELECTED_REGION, FOUND_REGIONS = 4, (1, 5)
MARKERS = ((19, 14), (35, 23), (16, 29), (45, 18))


def _blob(x, y, cx, cy, rx, ry, k1, k2) -> bool:
    dx, dy = (x - cx) / rx, (y - cy) / ry
    r = math.hypot(dx, dy)
    th = math.atan2(dy, dx)
    return r <= 1 + 0.13 * math.sin(3 * th + k1) + 0.07 * math.cos(5 * th + k2)


def region_grid() -> list[list[int]]:
    """-1 ocean, -2 context land, 0..n region ids."""
    h = MAP_H - UI_H
    grid = [[-1] * MAP_W for _ in range(h)]
    for y in range(h):
        for x in range(MAP_W):
            if _blob(x, y, 28, 20, 21, 15, 0.4, 1.1):
                grid[y][x] = min(range(len(SEEDS)),
                                 key=lambda i: (x - SEEDS[i][0]) ** 2 + (y - SEEDS[i][1]) ** 2)
            elif _blob(x, y, 62, 2, 11, 12, 2.0, 0.3) or _blob(x, y, 3, 39, 9, 8, 1.0, 2.0):
                grid[y][x] = -2
    return grid


def sample_map(roles: dict) -> list[list[tuple]]:
    """64x48 RGB rows drawn only from role colours."""
    def r(name, fallback=None):
        v = roles.get(name)
        if isinstance(v, list):
            v = v[0] if v else None
        return v if v is not None else (roles.get(fallback) if fallback else None)

    ocean, land, border = r("ocean"), r("land"), r("border")
    ctx, sel, found = r("context_land", "land"), r("selected", "land"), r("found", "land")
    ui_bg, ui_text = r("ui_bg", "border"), r("ui_text", "land")
    accents = [a for a in (roles.get("accents") or []) if a] or [sel]

    grid = region_grid()
    h = len(grid)
    img = [[ocean] * MAP_W for _ in range(MAP_H)]

    def at(x, y):
        return grid[y][x] if 0 <= x < MAP_W and 0 <= y < h else -1

    for y in range(h):
        for x in range(MAP_W):
            g = grid[y][x]
            if g == -1:
                continue
            coast = any(at(x + dx, y + dy) == -1 for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
            inner = g >= 0 and any(at(x + dx, y + dy) not in (g, -1) for dx, dy in ((1, 0), (0, 1)))
            if coast or inner:
                img[y][x] = border
            elif g == -2:
                img[y][x] = ctx
            elif g == SELECTED_REGION:
                img[y][x] = sel
            elif g in FOUND_REGIONS:
                img[y][x] = found
            else:
                img[y][x] = land
    for i, (mx, my) in enumerate(MARKERS):
        c = accents[i % len(accents)]
        for dy in range(2):
            for dx in range(2):
                img[my + dy][mx + dx] = c
    # UI bar: "FIND" label + progress (found count) using found/border
    for y in range(h, MAP_H):
        for x in range(MAP_W):
            img[y][x] = ui_bg
    tmp = {}

    class _P:  # tiny adapter so draw_text can write into the list image
        def __setitem__(self, key, value):
            tmp[key] = value
    draw_text(_P(), 2, h + 2, "FIND", ui_text)
    for (x, y), c in tmp.items():
        img[y][x] = c
    bx, bw = 34, 27
    for x in range(bx, bx + bw):
        for y in (h + 3, h + 5):
            img[y][x] = ui_text
    for y in (h + 3, h + 4, h + 5):
        img[y][bx] = img[y][bx + bw - 1] = ui_text
    for x in range(bx + 1, bx + 1 + (bw - 2) * 2 // 7):
        img[h + 4][x] = found
    img[h + 4][bx + bw - 4] = accents[0]
    return img


def paste_map(px, x0: int, y0: int, rows, vision: str) -> None:
    cache: dict = {}
    for y, row in enumerate(rows):
        for x, c in enumerate(row):
            if c not in cache:
                cache[c] = cd.simulate(c, vision)
            px[x0 + x, y0 + y] = cache[c]


# --------------------------------------------------------------------------------------
def theme_sheet(t: cd.Theme):
    from PIL import Image

    roles = t.roles or {}
    bg = (roles.get("ui_bg") if not isinstance(roles.get("ui_bg"), list) else None) \
        or min(t.colours, key=cd.lightness)
    ink = (roles.get("ui_text") if not isinstance(roles.get("ui_text"), list) else None) \
        or max(t.colours, key=cd.lightness)

    role_cells = [(lab, roles[k]) for k, lab in ROLE_LABELS if roles.get(k)]
    role_cells += [(f"AC{i + 1}", c) for i, c in enumerate(roles.get("accents") or []) if c]
    maps_w = len(VIEWS) * MAP_W + (len(VIEWS) - 1) * GAP
    width = MARGIN * 2 + max(len(t.colours) * 9 - 1, len(role_cells) * 13 - 1, maps_w if t.roles else 0)
    height = MARGIN + 8 + GAP
    if role_cells:
        height += 8 + 1 + 5 + GAP
    if t.roles:
        height += 5 + 1 + MAP_H
    height += MARGIN

    img = Image.new("RGB", (width, height), bg)
    px = img.load()
    y = MARGIN
    for i, c in enumerate(t.colours):
        swatch(px, MARGIN + i * 9, y, 8, 8, c, bg, ink)
    y += 8 + GAP
    if role_cells:
        for i, (lab, c) in enumerate(role_cells):
            x = MARGIN + i * 13
            swatch(px, x, y, 12, 8, c, bg, ink)
            draw_text(px, x + (12 - text_width(lab) + 1) // 2, y + 9, lab, ink)
        y += 8 + 1 + 5 + GAP
    if t.roles:
        rows = sample_map(roles)
        for i, (lab, vision) in enumerate(VIEWS):
            x = MARGIN + i * (MAP_W + GAP)
            draw_text(px, x, y, lab, ink)
            paste_map(px, x, y + 6, rows, vision)
    return img


def compare_sheet(themes: list[cd.Theme]):
    from PIL import Image

    with_roles = [t for t in themes if t.roles]
    label_w = 8
    width = MARGIN * 2 + label_w + len(VIEWS) * MAP_W + (len(VIEWS) - 1) * GAP
    height = MARGIN * 2 + 6 + len(with_roles) * (MAP_H + GAP) - GAP
    bg, ink = (24, 24, 28), (236, 236, 236)  # neutral frame so no theme is favoured
    img = Image.new("RGB", (width, height), bg)
    px = img.load()
    for i, (lab, _) in enumerate(VIEWS):
        draw_text(px, MARGIN + label_w + i * (MAP_W + GAP), MARGIN, lab, ink)
    for n, t in enumerate(with_roles):
        y = MARGIN + 6 + n * (MAP_H + GAP)
        draw_text(px, MARGIN, y + MAP_H // 2 - 2, str(n + 1), ink)
        rows = sample_map(t.roles)
        for i, (_, vision) in enumerate(VIEWS):
            paste_map(px, MARGIN + label_w + i * (MAP_W + GAP), y, rows, vision)
    return img, with_roles


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("region", help="region slug, e.g. philippines")
    ap.add_argument("theme", nargs="?", help="theme slug (with or without the region prefix)")
    ap.add_argument("--compare", action="store_true", help="one sheet comparing all sibling themes")
    ap.add_argument("--scale", type=int, default=4, help="integer scale factor (default 4)")
    ap.add_argument("--out", type=Path, help="output PNG (default docs/art/themes/previews/...)")
    ap.add_argument("--root", type=Path, default=cd.REPO, help="project root (default: this repo)")
    args = ap.parse_args(argv)

    if args.scale < 1:
        log("preview: --scale must be a positive integer")
        return 1
    if not args.compare and not args.theme:
        log("preview: give a theme slug, or --compare for the whole region")
        return 1
    try:
        from PIL import Image
    except ImportError:
        log("preview: Pillow is not installed. Run `pip install pillow` or "
            "`uv run --with pillow python tools/themes/preview.py ...`.")
        return 1

    root = args.root.resolve()
    themes, _ = cd.load_region(root, args.region, cd.MAX_COLOURS)
    themes = [t for t in themes if t.colours]
    out_dir = root / "docs" / "art" / "themes" / "previews"

    if args.compare:
        if not themes:
            log(f"preview: no palettes match palettes/{args.region}-*.hex")
            return 1
        img, used = compare_sheet(themes)
        if not used:
            log("preview: no theme of this region has a roles sidecar; nothing to compare")
            return 1
        out = args.out or out_dir / f"{args.region}-siblings.png"
        for n, t in enumerate(used, 1):
            log(f"  row {n}: {t.slug}")
        skipped = [t.slug for t in themes if not t.roles]
        if skipped:
            log(f"  skipped (no roles sidecar): {', '.join(skipped)}")
    else:
        slug = args.theme if args.theme.startswith(args.region + "-") else f"{args.region}-{args.theme}"
        t = next((t for t in themes if t.slug == slug), None)
        if t is None:
            log(f"preview: palettes/{slug}.hex not found or empty")
            return 1
        if t.errors:
            log(f"preview: note: {slug} has problems; run tools/themes/check_distinct.py {args.region}:")
            for e in t.errors:
                log(f"  - {e}")
        if not t.roles:
            log(f"preview: no {slug}.roles.json; drawing swatches only (no sample map)")
        img = theme_sheet(t)
        out = args.out or out_dir / f"{slug}.png"

    if args.scale > 1:
        img = img.resize((img.width * args.scale, img.height * args.scale), Image.NEAREST)
    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out)
    log(f"preview: wrote {out} ({img.width}x{img.height}, {args.scale}x)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
