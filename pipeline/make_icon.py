#!/usr/bin/env python3
"""Render the app icon: a 64x64 pixel-art Earth (real coastlines, biome colours, clouds) scaled to 1024."""
import json, math, os, random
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
    if la >= 72 or la <= -60 or (la > 59 and -74 < lo < -11): return (234, 240, 244)
    if la >= 61: return (168, 172, 146)
    if box(la, lo, 15, 33, -17, 35) or box(la, lo, 14, 33, 35, 60) or box(la, lo, -31, -19, 118, 142) or box(la, lo, 28, 38, -118, -106): return (214, 184, 122)
    if box(la, lo, 31, 49, -105, -97) or box(la, lo, 11, 16, -17, 38) or box(la, lo, -52, -38, -73, -63): return (172, 164, 104)
    if la >= 50: return (64, 104, 70)
    if abs(la) < 13: return (46, 122, 62)
    return (98, 146, 82)

BY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
img = Image.new("RGB", (N, N))
px = img.load()
R, cx, cy = 25.5, N / 2, N / 2 + 1
lam, phi = math.radians(-60), math.radians(18)
random.seed(3)
stars = {(random.randrange(N), random.randrange(N)) for _ in range(40)}
for y in range(N):
    for x in range(N):
        b = BY[(y & 3) * 4 + (x & 3)] / 16
        t = y / N
        bg = (16, 30, 62) if t * 1.1 < b else (8, 14, 30)
        if (x, y) in stars: bg = (230, 236, 255) if random.random() < .5 else (120, 140, 190)
        dx, dy = (x + .5 - cx) / R, -(y + .5 - cy) / R
        r2 = dx * dx + dy * dy
        if r2 > 1:
            px[x, y] = (47, 211, 224) if r2 < (1 + 1.3 / R) ** 2 else bg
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
        if cloud: c = tuple(int(k + (250 - k) * (.75 if (x + y) % 2 else .45)) for k in c)
        px[x, y] = c
out = os.path.join(ROOT, "ios/KrishaMapper/Assets.xcassets/AppIcon.appiconset/AppIcon.png")
img.resize((1024, 1024), Image.NEAREST).save(out)
img.resize((256, 256), Image.NEAREST).save(os.path.join(ROOT, "web/icon.png"))
print("wrote", out)
