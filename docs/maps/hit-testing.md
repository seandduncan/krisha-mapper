# Map hit-testing (tap -> region id)

Every map level ships three files from `tools/mapgen` (see `.claude/skills/map-raster/`):

| File | Use |
| --- | --- |
| `art/<region>/<theme>/map/<level>.png` | What the player sees (indexed, theme palette). |
| `data/maps/<level>.mask.bin` | **Hit-testing.** `uint16` little-endian, row-major, `width*height` values. 0 = no region. |
| `data/maps/<level>.mask.png` | Same ids as RGB (`id = R*256 + G`, `B = (id*151) & 255` check byte). For tools/Aseprite and as a fallback. |
| `data/maps/<level>.regions.json` | id -> key, name, pixels, bbox, centroid, label point, neighbours; canvas size; projection transform. |

The art and the mask have the same native size (`canvas` in regions.json, e.g. 320x180) and are drawn
pixel-perfect: one integer scale factor `s` in **device pixels**, nearest-neighbour, centred with
an integer offset. A tap is mapped back by inverting exactly that:

```
s      = max(1, min(floor(viewW_px / W), floor(viewH_px / H)))
ox, oy = floor((viewW_px - W*s) / 2), floor((viewH_px - H*s) / 2)
x, y   = floor((tapX_px - ox) / s), floor((tapY_px - oy) / s)      # floor, not truncation
id     = (0 <= x < W and 0 <= y < H) ? mask[y*W + x] : 0
```

Rules:

- Use **one** layout function for both drawing and hit-testing so they can never disagree.
- Work in device pixels (points x `UIScreen.scale`, CSS px x `devicePixelRatio`), because the
  integer scale is chosen in device pixels.
- Prefer `.mask.bin`. Decoding `.mask.png` through UIKit/Core Graphics or a browser canvas can
  colour-manage or premultiply the pixels; if you must use it, verify the check byte and treat a
  mismatch as a bug.
- The mask is authoritative. Never hit-test against the art PNG (borders, decor and theme
  colours are not ids).
- Small regions: regions.json lists them under `small_regions`. With ~1 native pixel per 1-3
  device pixels a finger (44 pt) covers many map pixels, so use a **snap radius**: if the tapped
  pixel is 0 (or a border you want to be forgiving on), pick the nearest non-zero id within `r`
  native pixels (ties: smaller y, then smaller x). `r = 2` is a good start.
- Insets are just more pixels in the same mask; a region drawn in a duplicate inset has the same
  id in both places.
- For labels, "found" markers or zoom targets use `label` (the pixel deepest inside the region),
  not `centroid`, which can fall outside concave regions.

## Swift (iOS)

```swift
import CoreGraphics
import Foundation

/// Tap -> region id for one map level, using <level>.mask.bin.
struct RegionHitTester {
    let width: Int
    let height: Int
    private let ids: [UInt16]

    init(maskBin: Data, width: Int, height: Int) {
        precondition(maskBin.count == width * height * 2, "mask.bin size mismatch")
        self.width = width
        self.height = height
        self.ids = maskBin.withUnsafeBytes { raw in
            (0..<(width * height)).map {
                UInt16(littleEndian: raw.loadUnaligned(fromByteOffset: $0 * 2, as: UInt16.self))
            }
        }
    }

    /// Integer scale and centring offset in device pixels. Use the same values to size/position the
    /// map image (frame in points = pixels / screenScale) so drawing and hit-testing agree.
    static func layout(viewPixels: CGSize, width: Int, height: Int) -> (scale: Int, ox: Int, oy: Int) {
        let vw = Int(viewPixels.width), vh = Int(viewPixels.height)
        let s = max(1, min(vw / width, vh / height))
        return (s, (vw - width * s) / 2, (vh - height * s) / 2)
    }

    /// Region id under a tap (point in the map view's coordinate space), or nil for none.
    func regionID(at point: CGPoint, viewSize: CGSize, screenScale: CGFloat, snapRadius: Int = 2) -> UInt16? {
        let (s, ox, oy) = Self.layout(
            viewPixels: CGSize(width: viewSize.width * screenScale, height: viewSize.height * screenScale),
            width: width, height: height)
        let px = Int((point.x * screenScale).rounded(.down)) - ox
        let py = Int((point.y * screenScale).rounded(.down)) - oy
        guard px >= 0, py >= 0 else { return nil }          // avoid truncation toward zero
        let x = px / s, y = py / s
        guard x < width, y < height else { return nil }
        if let hit = lookup(x, y) { return hit }
        return nearest(x, y, radius: snapRadius)
    }

    private func lookup(_ x: Int, _ y: Int) -> UInt16? {
        guard x >= 0, y >= 0, x < width, y < height else { return nil }
        let v = ids[y * width + x]
        return v == 0 ? nil : v
    }

    /// Nearest non-zero id within `radius`; scanning y then x with a strict "<" breaks ties by (y, x).
    private func nearest(_ x: Int, _ y: Int, radius: Int) -> UInt16? {
        guard radius > 0 else { return nil }
        var best: (d: Int, id: UInt16)?
        for yy in (y - radius)...(y + radius) {
            for xx in (x - radius)...(x + radius) {
                guard let v = lookup(xx, yy) else { continue }
                let d = (xx - x) * (xx - x) + (yy - y) * (yy - y)
                if d <= radius * radius, d < (best?.d ?? Int.max) { best = (d, v) }
            }
        }
        return best?.id
    }
}
```

Rendering side (same layout): SpriteKit `texture.filteringMode = .nearest`; SwiftUI
`Image(...).interpolation(.none)` with a frame of `CGFloat(width * s) / screenScale` points.

## Web (JS)

Simplest: draw the art on a canvas whose backing store is the native size and scale it with CSS
by an integer factor of device pixels; then the canvas rect *is* the map and the inversion is a
proportion.

```js
// Load <level>.mask.bin -> Uint16Array (endianness-safe).
export async function loadMask(url, width, height) {
  const buf = await (await fetch(url)).arrayBuffer();
  if (buf.byteLength !== width * height * 2) throw new Error("mask.bin size mismatch");
  const dv = new DataView(buf);
  const ids = new Uint16Array(width * height);
  for (let i = 0; i < ids.length; i++) ids[i] = dv.getUint16(i * 2, true);
  return { width, height, ids };
}

// Size a native-resolution canvas to the largest integer device-pixel scale that fits its box.
export function layoutCanvas(canvas, box, width, height) {
  const dpr = window.devicePixelRatio || 1;
  const s = Math.max(1, Math.min(Math.floor((box.clientWidth * dpr) / width),
                                 Math.floor((box.clientHeight * dpr) / height)));
  canvas.width = width;                 // backing store = native pixels
  canvas.height = height;
  canvas.style.width = `${(width * s) / dpr}px`;
  canvas.style.height = `${(height * s) / dpr}px`;
  canvas.style.imageRendering = "pixelated";
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;    // re-set after every resize
  return s;
}

// Pointer event -> region id (0 = none), with an optional snap radius in native pixels.
export function hitTest(mask, canvas, evt, snapRadius = 2) {
  const r = canvas.getBoundingClientRect();
  const x = Math.floor(((evt.clientX - r.left) / r.width) * mask.width);
  const y = Math.floor(((evt.clientY - r.top) / r.height) * mask.height);
  const at = (xx, yy) =>
    xx >= 0 && yy >= 0 && xx < mask.width && yy < mask.height ? mask.ids[yy * mask.width + xx] : 0;
  if (x < 0 || y < 0 || x >= mask.width || y >= mask.height) return 0;
  if (at(x, y)) return at(x, y);
  // Nearest non-zero id; scanning y then x with a strict "<" breaks ties by (y, x).
  let best = 0, bestD = Infinity;
  for (let yy = y - snapRadius; yy <= y + snapRadius; yy++) {
    for (let xx = x - snapRadius; xx <= x + snapRadius; xx++) {
      const id = at(xx, yy), d = (xx - x) ** 2 + (yy - y) ** 2;
      if (id && d <= snapRadius * snapRadius && d < bestD) { best = id; bestD = d; }
    }
  }
  return best;
}
```

Fallback decode of `.mask.png` (only if you cannot ship the .bin):

```js
const bmp = await createImageBitmap(await (await fetch(url)).blob(),
  { colorSpaceConversion: "none", premultiplyAlpha: "none" });
const c = new OffscreenCanvas(bmp.width, bmp.height).getContext("2d", { colorSpace: "srgb" });
c.drawImage(bmp, 0, 0);
const d = c.getImageData(0, 0, bmp.width, bmp.height).data;
const ids = new Uint16Array(bmp.width * bmp.height);
for (let i = 0; i < ids.length; i++) {
  const id = (d[4 * i] << 8) | d[4 * i + 1];
  if (((id * 151) & 255) !== d[4 * i + 2]) throw new Error("mask.png was colour-managed");
  ids[i] = id;
}
```

## Selected / found states

They are palette swaps driven by the mask: for every pixel with `mask == id` whose art index is
not the theme's `border`/`coast` index, draw the theme's `selected` (or `found`) colour. The role
indices for each theme are in `regions.json` -> `themes.<theme>.roles`. Keep an untouched copy of
the base art to restore a region.

The reference implementation of the tap maths lives in
`tools/mapgen/tests/test_mapgen.py::test_hit_test_reference`.
