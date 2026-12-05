#!/usr/bin/env python3
"""Theme palette checks: validity, role coverage and distinctness between sibling themes.

Loads every palette of one region (palettes/<region>-*.hex) and checks:

  * palette validity     -- one RRGGBB per line (same rules as tools/qa/check_art.py),
                            not empty, max 16 colours, no exact duplicates
  * roles (if present)   -- palettes/<region>-<theme>.roles.json maps role -> hex (or a list
                            of hex for "accents"); every required role is present and every
                            role colour is in the palette
  * value contrast       -- CIE L* differences between land / ocean / border / selected /
                            context land, and the WCAG contrast ratio of UI text on UI bg
  * colour-blind collapse -- the same key role pairs under protanopia, deuteranopia and
                            tritanopia simulation (Machado et al. 2009, severity 1.0, applied
                            in linear sRGB)
  * sibling distinctness -- pairwise CIEDE2000 between the key roles (ocean, land, border,
                            context land) of every pair of themes, plus dominant hue and value
                            differences, in normal vision and under each simulation
  * near duplicates      -- palette colours closer than a just-noticeable difference

Roles sidecar (palettes/<region>-<theme>.roles.json):

  {
    "ocean": "1F3B5C", "land": "8FB060", "border": "2E2A3D", "context_land": "C9C2A8",
    "selected": "F2C14E", "found": "4E8F6A", "ui_text": "F4EEDD", "ui_bg": "2E2A3D",
    "accents": ["D9603B", "F2C14E"]
  }

Extra keys (e.g. "ocean_shadow", "wrong") are allowed; their colours must be in the palette.
Without a sidecar the role checks are skipped (warning) and sibling comparison falls back
to whole-palette distances.

Usage:
  python3 tools/themes/check_distinct.py <region>                  # all themes of a region
  python3 tools/themes/check_distinct.py <region> --theme <slug>   # focus pairs on one theme
  python3 tools/themes/check_distinct.py <region> --markdown       # + table for the theme doc
  python3 tools/themes/check_distinct.py <region> --json           # machine-readable (stdout)
  python3 tools/themes/check_distinct.py <region> --root DIR       # palettes from DIR/palettes
  python3 tools/themes/check_distinct.py <region> --strict         # warnings also fail

Exit codes: 0 = OK (warnings allowed), 2 = hard failures (or warnings with --strict),
1 = usage/environment problem (e.g. no palettes for the region). The report goes to
stderr like tools/qa/check_art.py; --json and --markdown output go to stdout.
Standard library only.
"""
from __future__ import annotations

import argparse
import json
import math
import re
import sys
from dataclasses import dataclass, field
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
MAX_COLOURS = 16
HEX_RE = re.compile(r"^#?([0-9a-fA-F]{6})$")
REGION_FIELD_RE = re.compile(r"\*\*Region:\*\*\s*`?([a-z0-9-]+)`?")

REQUIRED_ROLES = ("ocean", "land", "border", "context_land", "selected", "found",
                  "ui_text", "ui_bg", "accents")
KEY_ROLES = ("ocean", "land", "border", "context_land")  # what a thumbnail shows

# ---- thresholds (CIEDE2000 units unless noted) ----------------------------------------
NEAR_DUPLICATE = 3.0        # two palette colours this close: wasted slot (warning)
SIBLING_FAIL = 8.0          # mean key-role dE00 below this: confusable at a glance (failure)
SIBLING_WARN = 15.0         # below this: too similar (warning)
SIBLING_CVD_WARN = 8.0      # mean key-role dE00 under a simulation below this (warning)
SIBLING_HUE_WARN = 25.0     # dominant hue difference in degrees (warning, chromatic only)
SIBLING_VALUE_WARN = 10.0   # dominant L* difference (warning): siblings differ in hue AND value
CHROMATIC = 8.0             # C*ab below this counts as neutral (hue meaningless)
CVD_PAIR_FAIL = 5.0         # critical role pair collapses under a simulation (failure)
CVD_PAIR_WARN = 10.0        # (warning)
WCAG_FAIL = 3.0             # UI text on UI bg contrast ratio
WCAG_WARN = 4.5

# (role a, role b, min L* difference for a warning, min L* difference for a failure, critical)
VALUE_PAIRS = (
    ("land", "ocean", 15.0, 5.0, True),
    ("border", "land", 15.0, 5.0, True),
    ("border", "ocean", 10.0, 0.0, False),
    ("selected", "land", 15.0, 5.0, True),
    ("context_land", "land", 8.0, 0.0, False),
    ("context_land", "ocean", 10.0, 0.0, False),
    ("found", "land", 8.0, 0.0, False),
    ("found", "selected", 8.0, 0.0, False),
)
# role pairs that must stay apart under colour-blind simulation (critical -> can fail)
CVD_PAIRS = (
    ("land", "ocean", True), ("border", "land", True), ("selected", "land", True),
    ("found", "land", True), ("ui_text", "ui_bg", True), ("selected", "found", False),
    ("context_land", "land", False), ("context_land", "ocean", False),
)


def log(msg: str = "") -> None:
    print(msg, file=sys.stderr)


# --------------------------------------------------------------------------------------
# colour science
# --------------------------------------------------------------------------------------
RGB = tuple  # (r, g, b) ints 0..255


def hex_to_rgb(h: str) -> RGB:
    h = h.strip().lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def rgb_to_hex(c: RGB) -> str:
    return "%02X%02X%02X" % tuple(c[:3])


def srgb_to_linear(v: float) -> float:
    v /= 255.0
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4


def linear_to_srgb(v: float) -> int:
    v = min(1.0, max(0.0, v))
    v = 12.92 * v if v <= 0.0031308 else 1.055 * v ** (1 / 2.4) - 0.055
    return int(round(v * 255))


# D65 reference white (CIE 1931 2 deg), sRGB -> XYZ matrix (IEC 61966-2-1)
_WHITE = (0.95047, 1.00000, 1.08883)
_M = ((0.4124564, 0.3575761, 0.1804375),
      (0.2126729, 0.7151522, 0.0721750),
      (0.0193339, 0.1191920, 0.9503041))


def rgb_to_lab(c: RGB) -> tuple[float, float, float]:
    r, g, b = (srgb_to_linear(x) for x in c[:3])
    xyz = [m[0] * r + m[1] * g + m[2] * b for m in _M]

    def f(t: float) -> float:
        return t ** (1 / 3) if t > (6 / 29) ** 3 else t / (3 * (6 / 29) ** 2) + 4 / 29

    fx, fy, fz = (f(xyz[i] / _WHITE[i]) for i in range(3))
    return (116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz))


def relative_luminance(c: RGB) -> float:
    r, g, b = (srgb_to_linear(x) for x in c[:3])
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def wcag_contrast(a: RGB, b: RGB) -> float:
    la, lb = sorted((relative_luminance(a), relative_luminance(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def delta_e76(lab1, lab2) -> float:
    return math.dist(lab1, lab2)


def delta_e2000(lab1, lab2, kl: float = 1.0, kc: float = 1.0, kh: float = 1.0) -> float:
    """CIEDE2000 (Sharma, Wu, Dalal 2005)."""
    l1, a1, b1 = lab1
    l2, a2, b2 = lab2
    c1 = math.hypot(a1, b1)
    c2 = math.hypot(a2, b2)
    cbar7 = ((c1 + c2) / 2) ** 7
    g = 0.5 * (1 - math.sqrt(cbar7 / (cbar7 + 25 ** 7)))
    a1p, a2p = (1 + g) * a1, (1 + g) * a2
    c1p, c2p = math.hypot(a1p, b1), math.hypot(a2p, b2)
    h1p = math.degrees(math.atan2(b1, a1p)) % 360 if c1p else 0.0
    h2p = math.degrees(math.atan2(b2, a2p)) % 360 if c2p else 0.0

    dlp = l2 - l1
    dcp = c2p - c1p
    if c1p * c2p == 0:
        dhp = 0.0
    else:
        dhp = h2p - h1p
        if dhp > 180:
            dhp -= 360
        elif dhp < -180:
            dhp += 360
    dHp = 2 * math.sqrt(c1p * c2p) * math.sin(math.radians(dhp / 2))

    lbp = (l1 + l2) / 2
    cbp = (c1p + c2p) / 2
    if c1p * c2p == 0:
        hbp = h1p + h2p
    elif abs(h1p - h2p) <= 180:
        hbp = (h1p + h2p) / 2
    elif h1p + h2p < 360:
        hbp = (h1p + h2p + 360) / 2
    else:
        hbp = (h1p + h2p - 360) / 2

    t = (1 - 0.17 * math.cos(math.radians(hbp - 30)) + 0.24 * math.cos(math.radians(2 * hbp))
         + 0.32 * math.cos(math.radians(3 * hbp + 6)) - 0.20 * math.cos(math.radians(4 * hbp - 63)))
    dtheta = 30 * math.exp(-(((hbp - 275) / 25) ** 2))
    cbp7 = cbp ** 7
    rc = 2 * math.sqrt(cbp7 / (cbp7 + 25 ** 7))
    sl = 1 + (0.015 * (lbp - 50) ** 2) / math.sqrt(20 + (lbp - 50) ** 2)
    sc = 1 + 0.045 * cbp
    sh = 1 + 0.015 * cbp * t
    rt = -math.sin(math.radians(2 * dtheta)) * rc
    return math.sqrt((dlp / (kl * sl)) ** 2 + (dcp / (kc * sc)) ** 2 + (dHp / (kh * sh)) ** 2
                     + rt * (dcp / (kc * sc)) * (dHp / (kh * sh)))


# Machado, Oliveira, Fernandes (2009), severity 1.0, for linear RGB.
CVD_MATRICES = {
    "protanopia": ((0.152286, 1.052583, -0.204868),
                   (0.114503, 0.786281, 0.099216),
                   (-0.003882, -0.048116, 1.051998)),
    "deuteranopia": ((0.367322, 0.860646, -0.227968),
                     (0.280085, 0.672501, 0.047413),
                     (-0.011820, 0.042940, 0.968881)),
    "tritanopia": ((1.255528, -0.076749, -0.178779),
                   (-0.078411, 0.930809, 0.147602),
                   (0.004733, 0.691367, 0.303900)),
}
VISIONS = ("normal",) + tuple(CVD_MATRICES)


def simulate(c: RGB, vision: str) -> RGB:
    if vision == "normal":
        return tuple(c[:3])
    if vision == "greyscale":
        y = relative_luminance(c)
        v = linear_to_srgb(y)
        return (v, v, v)
    m = CVD_MATRICES[vision]
    lin = [srgb_to_linear(x) for x in c[:3]]
    return tuple(linear_to_srgb(row[0] * lin[0] + row[1] * lin[1] + row[2] * lin[2]) for row in m)


def de(a: RGB, b: RGB, vision: str = "normal", metric: str = "de2000") -> float:
    la, lb = rgb_to_lab(simulate(a, vision)), rgb_to_lab(simulate(b, vision))
    return delta_e2000(la, lb) if metric == "de2000" else delta_e76(la, lb)


def lightness(c: RGB) -> float:
    return rgb_to_lab(c)[0]


def mean_lab(colours) -> tuple[float, float, float]:
    labs = [rgb_to_lab(c) for c in colours]
    n = len(labs)
    return tuple(sum(l[i] for l in labs) / n for i in range(3))


def hue_chroma(lab) -> tuple[float, float]:
    return math.degrees(math.atan2(lab[2], lab[1])) % 360, math.hypot(lab[1], lab[2])


def hue_diff(h1: float, h2: float) -> float:
    d = abs(h1 - h2) % 360
    return 360 - d if d > 180 else d


# --------------------------------------------------------------------------------------
# loading
# --------------------------------------------------------------------------------------
@dataclass
class Theme:
    slug: str                       # <region>-<theme>
    path: Path
    colours: list = field(default_factory=list)   # RGB in file order
    roles: dict | None = None       # role -> RGB or [RGB]
    errors: list = field(default_factory=list)
    warnings: list = field(default_factory=list)

    def role(self, name: str):
        if not self.roles:
            return None
        v = self.roles.get(name)
        if isinstance(v, list):
            return v[0] if v else None
        return v

    def key_colours(self) -> dict:
        return {r: self.role(r) for r in KEY_ROLES if self.role(r) is not None}

    def dominant(self):
        """What dominates a thumbnail: (mean L*, {part: (hue, chroma)}, basis).

        With roles: value = mean L* of land and ocean; hues of land and ocean separately
        (averaging a blue ocean with a green land would cancel out to grey).
        Without roles: mean Lab of the whole palette.
        """
        land, ocean = self.role("land"), self.role("ocean")
        if land and ocean:
            return ((lightness(land) + lightness(ocean)) / 2,
                    {"land": hue_chroma(rgb_to_lab(land)), "ocean": hue_chroma(rgb_to_lab(ocean))},
                    "land+ocean")
        lab = mean_lab(self.colours)
        return lab[0], {"palette": hue_chroma(lab)}, "palette mean"

    def dominant_text(self) -> str:
        value, hues, basis = self.dominant()
        hs = ", ".join(f"{k} {h:.0f}" if c >= CHROMATIC else f"{k} neutral" for k, (h, c) in hues.items())
        return f"L* {value:.0f}, hue {hs} ({basis})"


def parse_palette(path: Path, theme: Theme, max_colours: int) -> None:
    seen: dict = {}
    for n, raw in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        line = raw.strip()
        if not line:
            continue
        m = HEX_RE.match(line)
        if m:
            if line.startswith("#"):
                theme.warnings.append(f"line {n}: '#' prefix; palettes/README.md says RRGGBB without '#'")
            c = hex_to_rgb(m.group(1))
            if c in seen:
                theme.warnings.append(f"line {n}: duplicate colour {rgb_to_hex(c)} (also line {seen[c]})")
                continue
            seen[c] = n
            theme.colours.append(c)
        elif line.startswith((";", "//", "#")):
            continue
        else:
            theme.errors.append(f"line {n}: expected RRGGBB, got {raw!r}")
    if not theme.colours:
        theme.errors.append("palette is empty")
    elif len(theme.colours) > max_colours:
        theme.errors.append(f"{len(theme.colours)} colours; max is {max_colours}")


def parse_roles(path: Path, theme: Theme) -> None:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        theme.errors.append(f"{path.name}: invalid JSON: {e}")
        return
    if not isinstance(data, dict):
        theme.errors.append(f"{path.name}: expected an object mapping role -> RRGGBB")
        return
    palette = set(theme.colours)
    roles: dict = {}
    for role, value in data.items():
        if role.startswith("_"):          # "_comment" etc.
            continue
        values = value if isinstance(value, list) else [value]
        parsed = []
        for v in values:
            m = HEX_RE.match(v.strip()) if isinstance(v, str) else None
            if not m:
                theme.errors.append(f"{path.name}: role {role!r}: {v!r} is not RRGGBB")
                continue
            c = hex_to_rgb(m.group(1))
            if c not in palette:
                theme.errors.append(f"{path.name}: role {role!r}: {rgb_to_hex(c)} is not in the palette")
            parsed.append(c)
        roles[role] = parsed if isinstance(value, list) else (parsed[0] if parsed else None)
    missing = [r for r in REQUIRED_ROLES if not roles.get(r)]
    if missing:
        theme.errors.append(f"{path.name}: missing required role(s): {', '.join(missing)}")
    theme.roles = roles


def declared_regions(root: Path) -> set[str]:
    """Region slugs declared in theme docs ("**Region:** <slug>")."""
    out = set()
    docs = root / "docs" / "art" / "themes"
    if docs.is_dir():
        for p in docs.glob("*.md"):
            m = REGION_FIELD_RE.search(p.read_text(encoding="utf-8", errors="replace"))
            if m:
                out.add(m.group(1))
    return out


def load_region(root: Path, region: str, max_colours: int) -> tuple[list[Theme], list[str]]:
    pal_dir = root / "palettes"
    notes = []
    # A longer region slug that shares the prefix (e.g. "new-york-city" vs "new-york") is
    # another region: exclude its palettes.
    longer = sorted(r for r in declared_regions(root) if r != region and r.startswith(region + "-"))
    themes = []
    for p in sorted(pal_dir.glob(f"{region}-*.hex")):
        slug = p.stem
        other = next((r for r in longer if slug.startswith(r + "-")), None)
        if other:
            notes.append(f"skipped {p.name}: belongs to region {other!r} per its theme doc")
            continue
        t = Theme(slug=slug, path=p)
        parse_palette(p, t, max_colours)
        sidecar = p.with_name(slug + ".roles.json")
        if sidecar.is_file():
            parse_roles(sidecar, t)
        else:
            t.warnings.append(f"no roles sidecar ({sidecar.name}); role, value and colour-blind "
                              "checks skipped")
        themes.append(t)
    return themes, notes


# --------------------------------------------------------------------------------------
# checks
# --------------------------------------------------------------------------------------
def check_theme(t: Theme, metric: str) -> dict:
    """Within-theme checks. Appends to t.errors / t.warnings and returns measurements."""
    out: dict = {"value_pairs": [], "cvd_pairs": [], "near_duplicates": []}
    cs = t.colours
    for i in range(len(cs)):
        for j in range(i + 1, len(cs)):
            d = round(de(cs[i], cs[j], metric=metric), 1)
            if d < NEAR_DUPLICATE:
                out["near_duplicates"].append((rgb_to_hex(cs[i]), rgb_to_hex(cs[j]), round(d, 1)))
                t.warnings.append(f"near-duplicate colours {rgb_to_hex(cs[i])} / {rgb_to_hex(cs[j])} "
                                  f"(dE {d:.1f} < {NEAR_DUPLICATE}): merge them or push them apart")
    if not t.roles:
        return out

    for a, b, warn, fail, critical in VALUE_PAIRS:
        ca, cb = t.role(a), t.role(b)
        if ca is None or cb is None:
            continue
        dl = round(abs(lightness(ca) - lightness(cb)), 1)
        out["value_pairs"].append((a, b, round(dl, 1)))
        msg = (f"value contrast {a} {rgb_to_hex(ca)} vs {b} {rgb_to_hex(cb)}: "
               f"dL* {dl:.1f}")
        if critical and dl < fail:
            t.errors.append(f"{msg} < {fail} (they merge in greyscale)")
        elif dl < warn:
            t.warnings.append(f"{msg} < {warn}")

    ui_t, ui_b = t.role("ui_text"), t.role("ui_bg")
    if ui_t and ui_b:
        ratio = round(wcag_contrast(ui_t, ui_b), 2)
        out["ui_contrast"] = round(ratio, 2)
        if ratio < WCAG_FAIL:
            t.errors.append(f"UI text {rgb_to_hex(ui_t)} on {rgb_to_hex(ui_b)}: contrast {ratio:.2f}:1 "
                            f"< {WCAG_FAIL}:1")
        elif ratio < WCAG_WARN:
            t.warnings.append(f"UI text {rgb_to_hex(ui_t)} on {rgb_to_hex(ui_b)}: contrast {ratio:.2f}:1 "
                              f"< {WCAG_WARN}:1 (WCAG AA body text)")

    for a, b, critical in CVD_PAIRS:
        ca, cb = t.role(a), t.role(b)
        if ca is None or cb is None:
            continue
        for vision in VISIONS:
            d = round(de(ca, cb, vision, metric), 1)
            out["cvd_pairs"].append((a, b, vision, round(d, 1)))
            if vision == "normal" and d >= CVD_PAIR_WARN:
                continue
            label = "normal vision" if vision == "normal" else vision
            msg = f"{a} {rgb_to_hex(ca)} vs {b} {rgb_to_hex(cb)} collapse under {label}: dE {d:.1f}"
            if critical and d < CVD_PAIR_FAIL:
                t.errors.append(f"{msg} < {CVD_PAIR_FAIL}")
            elif d < CVD_PAIR_WARN:
                t.warnings.append(f"{msg} < {CVD_PAIR_WARN}")
    return out


def palette_distance(a: Theme, b: Theme, vision: str, metric: str) -> float:
    """Symmetric mean nearest-colour distance between two whole palettes."""
    def one_way(x, y):
        return sum(min(de(c, d, vision, metric) for d in y) for c in x) / len(x)
    return (one_way(a.colours, b.colours) + one_way(b.colours, a.colours)) / 2


def compare(a: Theme, b: Theme, metric: str) -> dict:
    ka, kb = a.key_colours(), b.key_colours()
    shared = [r for r in KEY_ROLES if r in ka and r in kb]
    res: dict = {"a": a.slug, "b": b.slug, "basis": "key roles" if shared else "whole palette",
                 "by_vision": {}, "roles": {}, "errors": [], "warnings": []}
    for vision in VISIONS:
        if shared:
            ds = {r: de(ka[r], kb[r], vision, metric) for r in shared}
            if vision == "normal":
                res["roles"] = {r: round(v, 1) for r, v in ds.items()}
            res["by_vision"][vision] = round(sum(ds.values()) / len(ds), 1)
        else:
            res["by_vision"][vision] = round(palette_distance(a, b, vision, metric), 1)

    va, hues_a, how_a = a.dominant()
    vb, hues_b, how_b = b.dominant()
    res["dominant"] = {
        t.slug: {"L": round(v, 1), "from": how,
                 "hues": {k: {"hue": round(h), "chroma": round(c, 1)} for k, (h, c) in hues.items()}}
        for t, v, hues, how in ((a, va, hues_a, how_a), (b, vb, hues_b, how_b))}
    res["d_value"] = round(abs(va - vb), 1)
    # Largest hue shift among the parts both themes have (land, ocean) where both are chromatic:
    # a sibling differs in hue if its land OR its ocean clearly changes hue.
    diffs = [hue_diff(hues_a[k][0], hues_b[k][0]) for k in hues_a
             if k in hues_b and hues_a[k][1] >= CHROMATIC and hues_b[k][1] >= CHROMATIC]
    if not diffs and how_a == how_b == "land+ocean":
        # one side neutral: compare chroma instead (grey vs colourful is a clear difference)
        diffs = [180.0 if (hues_a[k][1] >= CHROMATIC) != (hues_b[k][1] >= CHROMATIC) else 0.0
                 for k in hues_a]
    res["d_hue"] = round(max(diffs)) if diffs else None

    pair = f"{a.slug} vs {b.slug}"
    normal = res["by_vision"]["normal"]
    if normal < SIBLING_FAIL:
        res["errors"].append(f"{pair}: mean {res['basis']} dE {normal} < {SIBLING_FAIL}: confusable at a "
                             "thumbnail glance; cut or rework one")
    elif normal < SIBLING_WARN:
        res["warnings"].append(f"{pair}: mean {res['basis']} dE {normal} < {SIBLING_WARN}: too similar")
    for vision in CVD_MATRICES:
        d = res["by_vision"][vision]
        if d < SIBLING_CVD_WARN and normal >= SIBLING_FAIL:
            res["warnings"].append(f"{pair}: collapse under {vision} (mean dE {d} < {SIBLING_CVD_WARN})")
    if res["d_hue"] is not None and res["d_hue"] < SIBLING_HUE_WARN:
        res["warnings"].append(f"{pair}: dominant hues only {res['d_hue']} deg apart (< {SIBLING_HUE_WARN})")
    if res["d_value"] < SIBLING_VALUE_WARN:
        res["warnings"].append(f"{pair}: dominant values only dL* {res['d_value']} apart "
                               f"(< {SIBLING_VALUE_WARN}); siblings must differ in hue AND value")
    return res


# --------------------------------------------------------------------------------------
# output
# --------------------------------------------------------------------------------------
def markdown_table(themes: list[Theme], pairs: list[dict], focus: str | None) -> str:
    lines = ["| Theme | Dominant hue (deg) | Dominant L* (land+ocean mean) | Colours | Roles |",
             "|---|---|---|---|---|"]
    for t in themes:
        if not t.colours:
            continue
        value, hues, how = t.dominant()
        hue = ", ".join(f"{k} {h:.0f}" if c >= CHROMATIC else f"{k} neutral" for k, (h, c) in hues.items())
        lines.append(f"| {t.slug}{' (this)' if t.slug == focus else ''} | {hue} | "
                     f"{value:.0f} | {len(t.colours)} | {'yes' if t.roles else 'no'} |")
    if pairs:
        lines += ["", "| Pair | dE00 normal | protan | deutan | tritan | d hue | d L* | Result |",
                  "|---|---|---|---|---|---|---|---|"]
        for p in pairs:
            v = p["by_vision"]
            result = "FAIL" if p["errors"] else ("warn" if p["warnings"] else "ok")
            lines.append(f"| {p['a']} / {p['b']} | {v['normal']} | {v['protanopia']} | {v['deuteranopia']} | "
                         f"{v['tritanopia']} | {p['d_hue'] if p['d_hue'] is not None else 'n/a'} | "
                         f"{p['d_value']} | {result} |")
    return "\n".join(lines)


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("region", help="region slug, e.g. philippines, nyc, world")
    ap.add_argument("--theme", help="only report sibling pairs involving this theme "
                                    "(slug with or without the region prefix)")
    ap.add_argument("--root", type=Path, default=REPO,
                    help="project root holding palettes/ and docs/ (default: this repo)")
    ap.add_argument("--metric", choices=("de2000", "de76"), default="de2000",
                    help="colour difference formula (default: CIEDE2000)")
    ap.add_argument("--max-colours", type=int, default=MAX_COLOURS)
    ap.add_argument("--json", action="store_true", help="print the full result as JSON to stdout")
    ap.add_argument("--markdown", action="store_true",
                    help="print a distinctness table for the theme doc to stdout")
    ap.add_argument("--strict", action="store_true", help="treat warnings as failures")
    args = ap.parse_args(argv)

    root = args.root.resolve()
    if not (root / "palettes").is_dir():
        log(f"theme check: no palettes/ folder under {root}")
        return 1
    themes, notes = load_region(root, args.region, args.max_colours)
    if not themes:
        log(f"theme check: no palettes match palettes/{args.region}-*.hex under {root}")
        return 1
    focus = None
    if args.theme:
        focus = args.theme if args.theme.startswith(args.region + "-") else f"{args.region}-{args.theme}"
        if focus not in {t.slug for t in themes}:
            log(f"theme check: palettes/{focus}.hex not found")
            return 1

    measurements = {t.slug: check_theme(t, args.metric) for t in themes if t.colours}
    pairs = []
    valid = [t for t in themes if t.colours]
    for i in range(len(valid)):
        for j in range(i + 1, len(valid)):
            a, b = valid[i], valid[j]
            if focus and focus not in (a.slug, b.slug):
                continue
            pairs.append(compare(a, b, args.metric))

    region_warnings = []
    if len(themes) > 5:
        region_warnings.append(f"{len(themes)} themes; a region has 3-5 (quality over quantity)")
    elif len(themes) < 3:
        region_warnings.append(f"{len(themes)} theme(s) so far; a region needs 3-5 before release")

    errors = [f"{t.slug}: {e}" for t in themes for e in t.errors] + [e for p in pairs for e in p["errors"]]
    warnings = ([f"{t.slug}: {w}" for t in themes for w in t.warnings]
                + [w for p in pairs for w in p["warnings"]] + region_warnings)

    # ---- human report (stderr) ----
    log(f"theme check: region {args.region!r}, {len(themes)} theme(s), metric {args.metric}")
    for n in notes:
        log(f"  note: {n}")
    for t in themes:
        dom = t.dominant_text() if t.colours else "-"
        log(f"  {t.slug}: {len(t.colours)} colours, roles {'yes' if t.roles else 'no'}, dominant {dom}")
        m = measurements.get(t.slug, {})
        if m.get("value_pairs"):
            log("    value dL*: " + ", ".join(f"{a}/{b} {d}" for a, b, d in m["value_pairs"]))
        if "ui_contrast" in m:
            log(f"    UI text contrast {m['ui_contrast']}:1")
    for p in pairs:
        v = p["by_vision"]
        log(f"  {p['a']} vs {p['b']} ({p['basis']}): dE normal {v['normal']}, protan {v['protanopia']}, "
            f"deutan {v['deuteranopia']}, tritan {v['tritanopia']}; d hue "
            f"{p['d_hue'] if p['d_hue'] is not None else 'n/a'}, d L* {p['d_value']}")
    for w in warnings:
        log(f"  warning: {w}")
    for e in errors:
        log(f"  FAIL: {e}")

    if args.json:
        print(json.dumps({
            "region": args.region, "metric": args.metric,
            "themes": [{"slug": t.slug, "path": str(t.path), "colours": [rgb_to_hex(c) for c in t.colours],
                        "has_roles": bool(t.roles), "errors": t.errors, "warnings": t.warnings,
                        "measurements": measurements.get(t.slug, {})} for t in themes],
            "pairs": pairs, "errors": errors, "warnings": warnings,
        }, indent=2))
    if args.markdown:
        print(markdown_table(themes, pairs, focus))

    if errors or (args.strict and warnings):
        log(f"theme check: FAILED ({len(errors)} failure(s), {len(warnings)} warning(s))")
        return 2
    log(f"theme check: OK ({len(warnings)} warning(s))")
    return 0


if __name__ == "__main__":
    sys.exit(main())
