#!/usr/bin/env python3
"""Writes web/cursors/heart.png: the pixel heart the mouse turns into over a map spot (docs/easter_egg.md).
Drawn here by hand, two screen pixels per art pixel like the other cursors; hot spot in the middle (13, 11)."""
import os
from PIL import Image

ART = [
    "..ooo...ooo..",
    ".oPPPo.oPPPo.",
    "oPWWPPoPPPPPo",
    "oPWPPPPPPPPPo",
    "oPPPPPPPPPPDo",
    ".oPPPPPPPPDo.",
    "..oPPPPPPDo..",
    "...oPPPPDo...",
    "....oPPDo....",
    ".....oDo.....",
    "......o......",
]
COL = {"o": (36, 16, 42, 255), "P": (255, 93, 143, 255), "W": (255, 226, 235, 255), "D": (214, 62, 112, 255), ".": (0, 0, 0, 0)}
im = Image.new("RGBA", (len(ART[0]) * 2, len(ART) * 2))
for y, row in enumerate(ART):
    for x, ch in enumerate(row):
        for dy in (0, 1):
            for dx in (0, 1):
                im.putpixel((x * 2 + dx, y * 2 + dy), COL[ch])
out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "cursors", "heart.png")
im.save(out, optimize=True)
print(out, im.size)
