#!/usr/bin/env python3
"""LEGACY (before 2026-12-05): rendered the old app icon from code. The icon is now drawn in Aseprite:
source art/app/icon/icon.aseprite (+ icon-32.aseprite for the 32 px favicon), exported by tools/aseprite/export_icon.sh.
Running this would overwrite those exports, so it refuses unless given --legacy."""
import json, math, os, random, sys
if "--legacy" not in sys.argv: sys.exit("pipeline/make_icon.py is superseded: edit art/app/icon/icon.aseprite and run tools/aseprite/export_icon.sh")
import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
N = 64
W, H = 1440, 720
land = Image.new("L", (W, H), 0); d = ImageDraw.Draw(land)
for f in json.load(open(os.path.join(ROOT, "data/raw/naturalearth/ne_50m_admin_0_countries.geojson")))["features"]:
    g = f["geometry"]; polys = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
    for p in polys:
        d.polygon([((x + 180) / 360 * W, (90 - y) / 180 * H) for x, y in p[0]], fill=1)
mask = np.array(land)

def box(la, lo, a, b, c, e): return a <= la <= b and c <= lo <= e
def biome(la, lo):
    if la >= 72 or la <= -60 or (la > 59 and -74 < lo < -11): return (196, 212, 226)
    if la >= 61: return (168, 172, 146)
    if box(la, lo, 15, 33, -17, 35) or box(la, lo, 14, 33, 35, 60) or box(la, lo, -31, -19, 118, 142) or box(la, lo, 28, 38, -118, -106): return (214, 184, 122)
    if box(la, lo, 31, 49, -105, -97) or box(la, lo, 11, 16, -17, 38) or box(la, lo, -52, -38, -73, -63): return (172, 164, 104)
    if la >= 50: return (64, 104, 70)
    if abs(la) < 13: return (46, 122, 62)
    return (98, 146, 82)

BY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
img = Image.new("RGB", (N, N))
px = img.load()
R, cx, cy = 27.5, N / 2, N / 2
lam, phi = math.radians(-60), math.radians(18)
random.seed(3)
stars = {(3, 5), (58, 8), (9, 52), (55, 57), (50, 3), (4, 30), (61, 34)}
for y in range(N):
    for x in range(N):
        b = BY[(y & 3) * 4 + (x & 3)] / 16
        t = y / N
        bg = (14, 26, 54) if y < N / 2 else (8, 14, 30)
        if (x, y) in stars: bg = (230, 236, 255)
        dx, dy = (x + .5 - cx) / R, -(y + .5 - cy) / R
        r2 = dx * dx + dy * dy
        if r2 > 1:
            px[x, y] = (120, 180, 240) if r2 < (1 + 1.2 / R) ** 2 else (60, 110, 190) if r2 < (1 + 2.2 / R) ** 2 else bg
            continue
        z = math.sqrt(1 - r2)
        la = math.asin(z * math.sin(phi) + dy * math.cos(phi)); lo = lam + math.atan2(dx, z * math.cos(phi) - dy * math.sin(phi))
        lad, lod = math.degrees(la), (math.degrees(lo) + 540) % 360 - 180
        u, v = int((lod + 180) / 360 * W) % W, min(H - 1, int((90 - lad) / 180 * H))
        light = dx * -.45 + dy * .5 + z * .74 + (b - .5) * .3
        f = 1.05 if light > .55 else .86 if light > .2 else .66
        if mask[v, u]:
            c = biome(lad, lod)
        else:
            c = (30, 78, 140) if light > .55 else (20, 56, 108) if light > .2 else (12, 36, 76)
            f = 1
        c = tuple(min(255, int(k * f)) for k in c)
        cloud = (math.sin(lod * .09 + lad * .2) + math.sin(lod * .05 - lad * .13 + 1.7)) > 1.25 and abs(lad) < 65
        if cloud and (y % 3 != 0): c = (240, 244, 250)
        px[x, y] = c
# a small red heart on New York City: the personal touch
hx, hy = None, None
for y in range(N):
    for x in range(N):
        dx, dy = (x + .5 - cx) / R, -(y + .5 - cy) / R
        if dx * dx + dy * dy > 1: continue
        z = math.sqrt(1 - dx * dx - dy * dy)
        la = math.degrees(math.asin(z * math.sin(phi) + dy * math.cos(phi))); lo = math.degrees(lam + math.atan2(dx, z * math.cos(phi) - dy * math.sin(phi)))
        if abs(la - 40.7) < 1.2 and abs(((lo + 540) % 360 - 180) + 74) < 1.6: hx, hy = x, y
HEART = [".##.##.", "#######", "#######", ".#####.", "..###..", "...#..."]
if hx is not None:
    for j, row in enumerate(HEART):
        for i, ch in enumerate(row):
            X, Y = hx - 3 + i, hy - 4 + j
            if ch == "#": px[X, Y] = (255, 70, 90)
    for j, row in enumerate(HEART):
        for i, ch in enumerate(row):
            if ch != "#": continue
            for ax, ay in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                ii, jj = i + ax, j + ay
                if not (0 <= jj < len(HEART) and 0 <= ii < len(row)) or HEART[jj][ii] != "#":
                    X, Y = hx - 3 + ii, hy - 4 + jj
                    if px[X, Y] != (255, 70, 90): px[X, Y] = (255, 255, 255)
out = os.path.join(ROOT, "ios/KrishaMapper/Assets.xcassets/AppIcon.appiconset/AppIcon.png")
img.resize((1024, 1024), Image.NEAREST).save(out)
img.resize((256, 256), Image.NEAREST).save(os.path.join(ROOT, "web/icon.png"))
print("wrote", out)
