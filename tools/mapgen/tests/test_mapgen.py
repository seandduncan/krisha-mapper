"""Tests for tools/mapgen on synthetic GeoJSON (squares, a triangle, a multipolygon,
a polygon with a hole, a region too tiny to rasterise, and a context layer).

Run from the repo root:
  python3 -m unittest discover -s tools/mapgen/tests -v
Pillow is optional: when installed it is used to decode PNGs, so the outputs are
checked by an independent decoder; otherwise the stdlib decoder is used.
"""
from __future__ import annotations

import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
MAPGEN = os.path.dirname(HERE)
sys.path.insert(0, MAPGEN)

from mapgen import MapgenError, analysis, palette, png, projection, raster  # noqa: E402
from mapgen import pipeline  # noqa: E402

FIXTURES = os.path.join(HERE, "fixtures")
W, H = 64, 40
MIN_PX = 4

try:  # noqa: SIM105
    import PIL  # noqa: F401
    HAVE_PIL = True
except ImportError:
    HAVE_PIL = False


def make_config(**level_overrides):
    level = {
        "name": "synthetic",
        "region": "synthetic",
        "source": "fixtures/synthetic.geojson",
        "name_property": "name",
        "id_property": "code",
        "filter": {"exclude": {"code": ["Z"]}},
        "projection": {"type": "equirectangular", "lon0": 0, "lat_ts": 0},
        "canvas": [W, H],
        "padding": 2,
        "min_pixels": MIN_PX,
        "context": [{"name": "neighbours", "source": "fixtures/synthetic-context.geojson",
                     "name_property": "name"}],
    }
    level.update(level_overrides)
    return {
        "levels": [level],
        "themes": {"synthetic": {
            "plain": {"palette": "fixtures/test.hex",
                      "roles": {"ocean": 0, "land": 1, "border": 3, "context": 4,
                                "context_border": 5, "selected": 6, "found": 7}},
            "slots": {"palette": "fixtures/test.hex",
                      "roles": {"ocean": None, "land": [1, 2, 5], "border": "3B2F2F", "coast": 3,
                                "context": 4, "selected": 6, "found": 7}},
        }},
    }


class Workspace:
    """A temp repo root holding the fixtures; outputs are written under it."""

    def __init__(self):
        self.root = tempfile.mkdtemp(prefix="mapgen-test-")
        shutil.copytree(FIXTURES, os.path.join(self.root, "fixtures"))

    def cleanup(self):
        shutil.rmtree(self.root, ignore_errors=True)


def read_bytes(path: str) -> bytes:
    with open(path, "rb") as f:
        return f.read()


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


class PipelineTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.ws = Workspace()
        cls.cfg = make_config()
        cls.build = pipeline.build_level(cls.cfg, "synthetic", cls.ws.root)
        cls.doc = cls.build.doc
        cls.by_key = {r["key"]: r for r in cls.doc["regions"]}
        cls.colours = set(palette.load_hex(os.path.join(FIXTURES, "test.hex")))
        cls.decoded = {}
        for rel, data in cls.build.outputs.items():
            if rel.endswith(".png"):
                path = os.path.join(cls.ws.root, "dec-" + rel.replace("/", "_"))
                with open(path, "wb") as f:
                    f.write(data)
                cls.decoded[rel] = png.read_rgba(path)

    @classmethod
    def tearDownClass(cls):
        cls.ws.cleanup()

    def art(self, theme):
        return self.decoded[f"art/synthetic/{theme}/map/synthetic.png"]

    def mask_ids(self):
        w, h, px = self.decoded["data/maps/synthetic.mask.png"]
        ids = [pipeline.decode_rgb(r, g, b) for r, g, b, _ in px]
        self.assertNotIn(None, ids, "mask check byte mismatch")
        return w, h, ids

    # ---- outputs ---------------------------------------------------------
    def test_expected_outputs(self):
        self.assertEqual(sorted(self.build.outputs), [
            "art/synthetic/plain/map/synthetic.png",
            "art/synthetic/slots/map/synthetic.png",
            "data/maps/synthetic.mask.bin",
            "data/maps/synthetic.mask.png",
            "data/maps/synthetic.regions.json",
        ])
        self.assertEqual(self.doc["canvas"], [W, H])
        self.assertEqual([r["key"] for r in self.doc["regions"]], ["A", "B", "C", "D", "E", "T"])
        self.assertEqual([r["id"] for r in self.doc["regions"]], [1, 2, 3, 4, 5, 6])

    def test_deterministic(self):
        again = pipeline.build_level(make_config(), "synthetic", self.ws.root)
        self.assertEqual({k: sha(v) for k, v in self.build.outputs.items()},
                         {k: sha(v) for k, v in again.outputs.items()})

    def test_deterministic_via_cli_on_disk(self):
        cfg_path = os.path.join(self.ws.root, "levels.json")
        with open(cfg_path, "w") as f:
            json.dump(make_config(), f)
        cmd = [sys.executable, os.path.join(MAPGEN, "build_maps.py"), "--config", cfg_path,
               "--root", self.ws.root, "build"]
        hashes = []
        for _ in range(2):
            r = subprocess.run(cmd, capture_output=True, text=True)
            self.assertEqual(r.returncode, 0, r.stderr)
            hashes.append({rel: sha(read_bytes(os.path.join(self.ws.root, rel)))
                           for rel in sorted(self.build.outputs)})
        self.assertEqual(hashes[0], hashes[1])
        self.assertEqual(hashes[0], {k: sha(v) for k, v in sorted(self.build.outputs.items())})
        r = subprocess.run(cmd + ["--check"], capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stderr)

    def test_png_dimensions(self):
        for rel, (w, h, _) in self.decoded.items():
            self.assertEqual((w, h), (W, H), rel)

    def test_no_partial_alpha(self):
        for rel, (_, _, px) in self.decoded.items():
            alphas = {p[3] for p in px}
            self.assertTrue(alphas <= {0, 255}, f"{rel}: alpha values {sorted(alphas)}")
        self.assertIn(0, {p[3] for p in self.art("slots")[2]}, "transparent ocean expected")
        self.assertEqual({p[3] for p in self.art("plain")[2]}, {255})

    def test_only_palette_colours(self):
        for theme in ("plain", "slots"):
            used = {p[:3] for p in self.art(theme)[2] if p[3] == 255}
            self.assertTrue(used <= self.colours, f"{theme}: off-palette {used - self.colours}")

    def test_png_palette_is_hex_order(self):
        data = self.build.outputs["art/synthetic/plain/map/synthetic.png"]
        i = data.index(b"PLTE")
        n = int.from_bytes(data[i - 4:i], "big")
        plte = data[i + 4:i + 4 + n]
        self.assertEqual([tuple(plte[k:k + 3]) for k in range(0, n, 3)],
                         palette.load_hex(os.path.join(FIXTURES, "test.hex")))

    # ---- mask --------------------------------------------------------------
    def test_every_region_in_mask(self):
        _, _, ids = self.mask_ids()
        self.assertEqual(set(ids) - {0}, {r["id"] for r in self.doc["regions"]})
        for r in self.doc["regions"]:
            self.assertGreaterEqual(r["pixels"], MIN_PX, r["key"])
            self.assertEqual(ids.count(r["id"]), r["pixels"], r["key"])

    def test_mask_bin_matches_png(self):
        _, _, ids = self.mask_ids()
        binary = pipeline.mask_from_bin(self.build.outputs["data/maps/synthetic.mask.bin"])
        self.assertEqual(list(binary), ids)

    def test_tiny_region_grown_and_reported(self):
        small = {e["key"]: e for e in self.doc["small_regions"]}
        self.assertIn("T", small)
        self.assertEqual(small["T"]["pixels_before"], 0)
        self.assertGreaterEqual(small["T"]["pixels_after"], MIN_PX)
        self.assertEqual(small["T"]["status"], "grown")
        self.assertEqual(self.doc["still_under_min"], [])

    def test_report_mode_does_not_grow(self):
        b = pipeline.build_level(make_config(small_regions="report"), "synthetic", self.ws.root)
        small = {e["key"]: e for e in b.doc["small_regions"]}
        self.assertEqual(small["T"]["status"], "reported")
        self.assertEqual(small["T"]["pixels_after"], 0)
        self.assertIn(6, b.doc["still_under_min"])

    def test_error_mode_fails(self):
        with self.assertRaises(MapgenError):
            pipeline.build_level(make_config(small_regions="error"), "synthetic", self.ws.root)

    def test_multipolygon_and_hole(self):
        w, _, ids = self.mask_ids()
        d = self.by_key["D"]
        # Two separate parts: the bbox is much taller than either square part.
        self.assertGreater(d["bbox"][3], 2 * d["bbox"][2])
        e = self.by_key["E"]
        cx, cy = e["centroid"]  # the centroid of a square ring with a centred hole is in the hole
        self.assertEqual(ids[int(cy) * w + int(cx)], 0, "hole pixel should be empty")

    def test_label_inside_region(self):
        w, _, ids = self.mask_ids()
        for r in self.doc["regions"]:
            x, y = r["label"]
            self.assertEqual(ids[int(y) * w + int(x)], r["id"], r["key"])

    # ---- borders -----------------------------------------------------------
    def test_borders_computed(self):
        w, h, ids = self.mask_ids()
        border_rgb = palette.load_hex(os.path.join(FIXTURES, "test.hex"))[3]
        _, _, px = self.art("plain")
        border_px = [i for i, p in enumerate(px) if p[:3] == border_rgb]
        self.assertTrue(border_px, "no border pixels drawn")
        for i in border_px:
            self.assertNotEqual(ids[i], 0)
            nb = [j for j in analysis._neighbours4(i, w, h)]
            self.assertTrue(any(ids[j] != ids[i] for j in nb), f"border pixel {i} not on an edge")
        # A|B share an edge: exactly one 1-px column, on the larger region's side.
        self.assertIn(self.by_key["B"]["id"], self.by_key["A"]["neighbours"])
        self.assertIn(self.by_key["C"]["id"], self.by_key["A"]["neighbours"])
        # Every region keeps fill pixels.
        for r in self.doc["regions"]:
            self.assertGreater(r["fill_pixels"], 0, r["key"])

    def test_border_is_one_pixel_thick(self):
        b = self.build
        w, h = b.width, b.height
        # No two horizontally/vertically adjacent BORDER pixels belong to *different*
        # regions: the shared edge is drawn on one side only.
        for i in range(w * h):
            if b.border[i] != analysis.BORDER:
                continue
            for j in analysis._neighbours4(i, w, h):
                if b.border[j] == analysis.BORDER and b.mask[j] != b.mask[i] and b.mask[j]:
                    a, c = b.mask[i], b.mask[j]
                    # allowed only where a third region is involved (corners)
                    self.assertTrue(any(b.mask[k] not in (a, c) for k in analysis._neighbours4(i, w, h))
                                    or any(b.mask[k] not in (a, c) for k in analysis._neighbours4(j, w, h)),
                                    f"double border at {i}/{j}")

    def test_context_layer(self):
        self.assertEqual([c["name"] for c in self.doc["context"]], ["Neighbour", "Northland"])
        ctx_rgb = palette.load_hex(os.path.join(FIXTURES, "test.hex"))[4]
        self.assertIn(ctx_rgb, {p[:3] for p in self.art("plain")[2]})

    def test_land_slots_differ_for_neighbours(self):
        slots = self.doc["themes"]["slots"]["land_slot_of_region"]
        for r in self.doc["regions"]:
            for nb in r["neighbours"]:
                self.assertNotEqual(slots[str(r["id"])], slots[str(nb)], (r["key"], nb))

    # ---- states, patch, hit test ------------------------------------------
    def test_selected_state_is_palette_swap(self):
        b = self.build
        rid = self.by_key["A"]["id"]
        roles, slots, colours, decor = b.previews["plain"]
        base, _, _ = pipeline.colorize(b.mask, b.ctx, b.border, b.cborder, b.frame, W, H, roles, slots, colours)
        sel, _, _ = pipeline.colorize(b.mask, b.ctx, b.border, b.cborder, b.frame, W, H, roles, slots,
                                      colours, states={rid: "selected"})
        diff = [i for i in range(W * H) if base[i] != sel[i]]
        self.assertTrue(diff)
        self.assertTrue(all(b.mask[i] == rid and sel[i] == roles["selected"] for i in diff))
        self.assertEqual(len(diff), self.by_key["A"]["fill_pixels"])

    def test_mask_patch_is_authoritative(self):
        ws = Workspace()
        try:
            rid = self.by_key["B"]["id"]
            data = bytearray(4 * W * H)  # transparent RGBA = "keep"
            x, y = 1, 1  # an ocean pixel in the corner
            i = 4 * (y * W + x)
            data[i:i + 4] = bytes(pipeline.encode_id(rid)) + b"\xff"
            os.makedirs(os.path.join(ws.root, "data/maps"), exist_ok=True)
            with open(os.path.join(ws.root, "data/maps/synthetic.patch.png"), "wb") as f:
                f.write(png.encode_rgba(W, H, data))
            b = pipeline.build_level(make_config(mask_patch="data/maps/{level}.patch.png"),
                                     "synthetic", ws.root)
            self.assertEqual(b.mask[y * W + x], rid)
            self.assertEqual(b.doc["mask_patch"]["pixels"], 1)
            # a colour that is not a region id is rejected
            data[i:i + 4] = b"\x12\x34\x56\xff"
            with open(os.path.join(ws.root, "data/maps/synthetic.patch.png"), "wb") as f:
                f.write(png.encode_rgba(W, H, data))
            with self.assertRaises(MapgenError):
                pipeline.build_level(make_config(mask_patch="data/maps/{level}.patch.png"), "synthetic", ws.root)
        finally:
            ws.cleanup()

    def test_hit_test_reference(self):
        """The algorithm documented in docs/maps/hit-testing.md, in Python."""
        _, _, ids = self.mask_ids()

        def hit(tap_x, tap_y, view_w, view_h):
            scale = max(1, min(view_w // W, view_h // H))
            ox, oy = (view_w - W * scale) // 2, (view_h - H * scale) // 2
            x, y = (tap_x - ox) // scale, (tap_y - oy) // scale
            if not (0 <= x < W and 0 <= y < H):
                return 0
            return ids[y * W + x]

        view_w, view_h = 1179, 2556  # iPhone 15 Pro portrait in device pixels
        scale = min(view_w // W, view_h // H)
        ox, oy = (view_w - W * scale) // 2, (view_h - H * scale) // 2
        for r in self.doc["regions"]:
            lx, ly = r["label"]
            tx, ty = ox + int(lx * scale), oy + int(ly * scale)
            self.assertEqual(hit(tx, ty, view_w, view_h), r["id"], r["key"])
        self.assertEqual(hit(0, 0, view_w, view_h), 0)

    def test_insets(self):
        cfg = make_config(insets=[{"name": "tiny-inset", "keys": ["T"], "box": [44, 24, 18, 14],
                                   "projection": {"type": "local"}}])
        b = pipeline.build_level(cfg, "synthetic", self.ws.root)
        t = next(r for r in b.doc["regions"] if r["key"] == "T")
        self.assertEqual(t["inset"], "tiny-inset")
        bx, by, bw, bh = 44, 24, 18, 14
        x, y, w, h = t["bbox"]
        self.assertTrue(bx < x and by < y and x + w < bx + bw and y + h < by + bh)
        self.assertGreater(t["pixels"], 50)  # zoomed in, no longer tiny
        self.assertTrue(all(b.frame[(by) * W + xx] for xx in range(bx, bx + bw)))


    def test_merge_map_and_optional_context(self):
        cfg = make_config(merge_map={"A": "West", "B": "West", "C": "West", "D": "East", "E": "East"},
                          context=[{"name": "missing", "source": "fixtures/nope.geojson",
                                    "name_property": "name", "optional": True}])
        b = pipeline.build_level(cfg, "synthetic", self.ws.root)
        self.assertEqual([r["name"] for r in b.doc["regions"]], ["East", "West"])
        self.assertEqual(b.doc["context"], [])
        self.assertTrue(any("merge_map" in w for w in b.warnings))  # T was dropped
        self.assertTrue(any("optional context" in w for w in b.warnings))

    def test_example_config_is_valid(self):
        cfg = pipeline.load_config(os.path.join(MAPGEN, "levels.example.json"))
        for lv in cfg["levels"]:
            spec = pipeline.level_spec(cfg, lv["name"])
            self.assertIn(spec["region"], cfg["themes"] if lv.get("enabled", True) else
                          list(cfg["themes"]) + [spec["region"]])
            projection.resolve(spec["projection"], (0, 0, 1, 1))
        dummy = [(i, i, i) for i in range(16)]
        for region, themes in cfg["themes"].items():
            for name, t in themes.items():
                palette.resolve_roles(t["roles"], dummy, f"{region}.{name}")


class UnitTests(unittest.TestCase):
    def test_fill_shared_edge_no_overlap(self):
        m = raster.new_mask(10, 10)
        raster.fill_polygon(m, 10, [[(0, 0), (5, 0), (5, 10), (0, 10)]], 1, (0, 0, 10, 10))
        raster.fill_polygon(m, 10, [[(5, 0), (10, 0), (10, 10), (5, 10)]], 2, (0, 0, 10, 10))
        self.assertEqual(list(m).count(1), 50)
        self.assertEqual(list(m).count(2), 50)

    def test_fill_triangle_and_hole(self):
        m = raster.new_mask(20, 20)
        outer = [(0, 0), (20, 0), (20, 20), (0, 20)]
        hole = [(5, 5), (15, 5), (15, 15), (5, 15)]
        n = raster.fill_polygon(m, 20, [outer, hole], 7, (0, 0, 20, 20))
        self.assertEqual(n, 400 - 100)
        self.assertEqual(m[10 * 20 + 10], 0)

    def test_projections(self):
        ne = projection.make({"type": "natural_earth"}, (-180, -90, 180, 90))
        self.assertEqual(ne.point(0, 0), (0.0, 0.0))
        x1, _ = ne.point(90, 10)
        x2, _ = ne.point(-90, 10)
        self.assertAlmostEqual(x1, -x2)
        alb = projection.make({"type": "albers", "lon0": -96, "lat0": 37.5, "lat1": 29.5, "lat2": 45.5},
                              (-125, 24, -66, 50))
        x, y = alb.point(-96, 37.5)
        self.assertAlmostEqual(x, 0.0)
        self.assertAlmostEqual(y, 0.0)
        self.assertGreater(alb.point(-70, 40)[0], 0)
        loc = projection.make({"type": "local"}, (120, 16, 121, 17))
        self.assertEqual(loc.params["lon0"], 120.5)
        # antimeridian: a ring crossing 180 stays continuous
        ring = loc.ring([(179.5, 0), (-179.5, 0)])
        self.assertLess(abs(ring[1][0] - ring[0][0]), 0.1)

    def test_png_roundtrip_stdlib(self):
        idx = bytes(i % 3 for i in range(12))
        data = png.encode_indexed(4, 3, idx, [(1, 2, 3), (4, 5, 6), (7, 8, 9)], transparent=(2,))
        w, h, px = png.decode(data)
        self.assertEqual((w, h), (4, 3))
        self.assertEqual(px[0], (1, 2, 3, 255))
        self.assertEqual(px[2], (7, 8, 9, 0))

    @unittest.skipUnless(HAVE_PIL, "Pillow not installed")
    def test_png_matches_pillow(self):
        from io import BytesIO
        from PIL import Image
        rgb = bytes((i * 37) & 255 for i in range(5 * 4 * 3))
        im = Image.open(BytesIO(png.encode_rgb(5, 4, rgb))).convert("RGB")
        getter = getattr(im, "get_flattened_data", None) or im.getdata
        self.assertEqual(bytes(c for p in getter() for c in p), rgb)

    def test_roles_validation(self):
        pal = [(0, 0, 0), (1, 1, 1), (2, 2, 2)]
        with self.assertRaises(MapgenError):
            palette.resolve_roles({"ocean": 0, "land": 1, "border": 1, "context": 2,
                                   "selected": 2, "found": 2}, pal, "t")
        with self.assertRaises(MapgenError):
            palette.resolve_roles({"ocean": 0, "land": 1}, pal, "t")
        with self.assertRaises(MapgenError):
            palette.resolve_roles({"ocean": 0, "land": "FFFFFF", "border": 2, "context": 0,
                                   "selected": 0, "found": 0}, pal, "t")

    def test_mask_encoding(self):
        for rid in (0, 1, 255, 256, 4095, 65535):
            self.assertEqual(pipeline.decode_rgb(*pipeline.encode_id(rid)), rid)
        self.assertIsNone(pipeline.decode_rgb(0, 1, 0))


if __name__ == "__main__":
    unittest.main()
