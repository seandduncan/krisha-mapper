"""Theme palettes (.hex) and role maps.

Palette files follow palettes/README.md: one RRGGBB per line (an optional
leading '#'), blank lines and ';', '//' or '#...' comments allowed, max 16
colours. The generated PNG's palette is the .hex file in file order, so the
PNG opens in Aseprite with the theme palette already loaded.

Role map (per theme, in the level config "themes" section):

  ocean           water / outside everything. null = fully transparent.
  land            fill of playable regions: one colour, or a list of 2-5
                  colours assigned by graph colouring so neighbours differ.
  border          1-px line between two playable regions.
  coast           1-px line where a playable region meets ocean (default: border).
  context         neighbouring, non-playable land (shown on every map).
  context_border  outline of context land (default: border).
  inset_frame     1-px inset frame (default: border).
  selected        fill of the region currently selected (runtime palette swap).
  found           fill of regions already named correctly (runtime palette swap).

A role value is a palette index (0-based int) or a colour "RRGGBB" that must
be in the palette.
"""
from __future__ import annotations

import os
import re

from .errors import MapgenError

HEX_RE = re.compile(r"^#?([0-9a-fA-F]{6})$")
ROLES = ("ocean", "land", "border", "coast", "context", "context_border",
         "inset_frame", "selected", "found")
REQUIRED = ("ocean", "land", "border", "context", "selected", "found")
DEFAULTS = {"coast": "border", "context_border": "border", "inset_frame": "border"}
MAX_COLOURS = 16


def load_hex(path: str) -> list:
    """Read a .hex palette -> [(r, g, b), ...] in file order."""
    if not os.path.isfile(path):
        raise MapgenError(f"palette file not found: {path}")
    colours = []
    with open(path, encoding="utf-8") as f:
        for n, raw in enumerate(f.read().splitlines(), 1):
            line = raw.strip()
            if not line:
                continue
            m = HEX_RE.match(line)
            if m:
                h = m.group(1)
                colours.append((int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)))
            elif line.startswith((";", "//", "#")):
                continue
            else:
                raise MapgenError(f"{path}:{n}: expected RRGGBB, got {raw!r}")
    if not colours:
        raise MapgenError(f"palette file is empty: {path}")
    if len(colours) > MAX_COLOURS:
        raise MapgenError(f"{path}: {len(colours)} colours; the style guide allows at most {MAX_COLOURS}")
    return colours


def _index(value, palette, where):
    if isinstance(value, bool) or value is None:
        raise MapgenError(f"{where}: expected a palette index or RRGGBB, got {value!r}")
    if isinstance(value, int):
        if not 0 <= value < len(palette):
            raise MapgenError(f"{where}: index {value} outside palette of {len(palette)} colours")
        return value
    m = HEX_RE.match(str(value).strip())
    if not m:
        raise MapgenError(f"{where}: expected a palette index or RRGGBB, got {value!r}")
    h = m.group(1)
    rgb = (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))
    if rgb not in palette:
        raise MapgenError(f"{where}: colour {h.upper()} is not in the palette")
    return palette.index(rgb)


def resolve_roles(spec: dict, palette: list, where: str) -> dict:
    """Validate a role map -> {role: index | [indices] (land) | None (transparent ocean)}."""
    spec = dict(spec or {})
    unknown = sorted(set(spec) - set(ROLES))
    if unknown:
        raise MapgenError(f"{where}: unknown role(s) {unknown}; roles are {list(ROLES)}")
    missing = [r for r in REQUIRED if r not in spec]
    if missing:
        raise MapgenError(f"{where}: missing role(s) {missing}")
    out = {}
    for role in ROLES:
        value = spec.get(role, spec.get(DEFAULTS.get(role, ""), None))
        w = f"{where}.{role}"
        if role == "ocean" and value is None:
            out[role] = None
        elif role == "land" and isinstance(value, list):
            if not 1 <= len(value) <= 8:
                raise MapgenError(f"{w}: give 1-8 land colours")
            out[role] = [_index(v, palette, w) for v in value]
        else:
            out[role] = _index(value, palette, w)
    if not isinstance(out["land"], list):
        out["land"] = [out["land"]]
    clash = {out["border"], out["coast"]} & set(out["land"] + [out["selected"], out["found"]])
    if clash:
        raise MapgenError(f"{where}: border/coast colour must differ from land, selected and "
                          f"found, otherwise borders vanish (clashing index {sorted(clash)})")
    if out["selected"] in out["land"] or out["found"] in out["land"]:
        raise MapgenError(f"{where}: selected and found must differ from every land colour")
    return out
