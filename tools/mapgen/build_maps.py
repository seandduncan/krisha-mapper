#!/usr/bin/env python3
"""Build pixel-art map levels (art PNG per theme, ID mask, regions.json) from GeoJSON.

Usage (from the repo root):
  python3 tools/mapgen/build_maps.py list
  python3 tools/mapgen/build_maps.py build                    # every level in the config
  python3 tools/mapgen/build_maps.py build --level world --level usa
  python3 tools/mapgen/build_maps.py build --check            # fail if outputs would change
  python3 tools/mapgen/build_maps.py build --preview          # also build/mapgen-preview/*.png
  python3 tools/mapgen/build_maps.py inspect data/raw/nyc/nta2020.geojson
  python3 tools/mapgen/build_maps.py patch-template nyc-ntas  # blank mask patch for Aseprite

Config: tools/mapgen/levels.json (start from levels.example.json), override with --config.
Paths in the config are relative to --root (default: the repo root).

Exit codes: 0 OK, 2 config/data/validation problem or --check drift, 1 unexpected error.
Stdlib only; Pillow is used if installed to read hand-edited PNGs (decor, mask patches).
"""
from __future__ import annotations

import argparse
import collections
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

from mapgen import MapgenError, geo, pipeline  # noqa: E402

REPO = os.path.dirname(os.path.dirname(HERE))
DEFAULT_CONFIG = os.path.join(HERE, "levels.json")


def log(msg=""):
    print(msg, file=sys.stderr)


def cmd_list(args, cfg):
    for lv in cfg["levels"]:
        spec = pipeline.level_spec(cfg, lv["name"])
        themes = sorted((cfg.get("themes") or {}).get(spec["region"], {}))
        flag = "" if lv.get("enabled", True) else "  (disabled: build with --level)"
        print(f"{lv['name']:24s} region={spec['region']:14s} canvas={spec['canvas'][0]}x{spec['canvas'][1]} "
              f"source={spec['source']} themes={themes}{flag}")
    return 0


def cmd_build(args, cfg):
    names = args.level or [lv["name"] for lv in cfg["levels"] if lv.get("enabled", True)]
    drift, problems = [], 0
    for name in names:
        try:
            b = pipeline.build_level(cfg, name, args.root, allow_missing_palettes=args.allow_missing_palettes)
        except MapgenError as e:
            log(f"mapgen: {name}: FAILED: {e}")
            problems += 1
            continue
        doc = b.doc
        log(f"mapgen: {name}: {len(b.regions)} regions, {len(doc['context'])} context, "
            f"canvas {b.width}x{b.height}, {len(doc['themes'])} theme(s)")
        for w in b.warnings:
            log(f"  warning: {w}")
        for e in doc["small_regions"]:
            log(f"  small: {e['name']} ({e['key']}): {e['pixels_before']} -> {e['pixels_after']} px [{e['status']}]")
        if doc["still_under_min"]:
            log(f"  {len(doc['still_under_min'])} region(s) still under {doc['min_pixels']} px: "
                "hand-fix with a mask patch or move them into an inset")
        for rel, data in sorted(b.outputs.items()):
            path = os.path.join(args.root, rel)
            if args.check:
                old = open(path, "rb").read() if os.path.isfile(path) else None
                if old != data:
                    drift.append(rel)
                continue
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, "wb") as f:
                f.write(data)
            if args.verbose:
                log(f"  wrote {rel} ({len(data):,} bytes)")
        if args.preview and b.previews:
            states = {}
            ids = [r.id for r in b.regions if b.doc["regions"][r.id - 1]["pixels"]]
            if ids:
                states[ids[0]] = "selected"
                for rid in ids[1::3]:
                    states[rid] = "found"
            pdir = os.path.join(args.root, "build", "mapgen-preview")
            os.makedirs(pdir, exist_ok=True)
            for theme in sorted(b.previews):
                p = os.path.join(pdir, f"{name}.{theme}.preview.png")
                with open(p, "wb") as f:
                    f.write(pipeline.preview(b, theme, states))
                log(f"  preview {os.path.relpath(p, args.root)}")
    if drift:
        log("mapgen: --check: outputs out of date (run build_maps.py build):")
        for rel in drift:
            log(f"  - {rel}")
    return 2 if (drift or problems) else 0


def cmd_inspect(args, cfg):
    paths = geo.source_paths(args.root, args.source)
    feats = geo.load_features(paths)
    gtypes = collections.Counter((f.get("geometry") or {}).get("type") for f in feats)
    print(f"{len(paths)} file(s), {len(feats)} features, geometry types {dict(gtypes)}")
    samples = collections.OrderedDict()
    for f in feats:
        for k, v in (f.get("properties") or {}).items():
            s = samples.setdefault(k, [])
            if len(s) < 4 and v not in s:
                s.append(v)
    for k, vals in samples.items():
        print(f"  {k}: {json.dumps(vals, ensure_ascii=False)[:110]}")
    return 0


def cmd_patch_template(args, cfg):
    spec = pipeline.level_spec(cfg, args.level_name)
    w, h = spec["canvas"]
    rel = (spec.get("mask_patch") or "data/maps/{level}.patch.png").format(level=args.level_name)
    path = os.path.join(args.root, rel)
    if os.path.exists(path) and not args.force:
        log(f"mapgen: {rel} exists (use --force to overwrite)")
        return 2
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(pipeline.patch_template(w, h))
    log(f"mapgen: wrote {rel} ({w}x{h}, fully transparent). Add \"mask_patch\": \"{rel}\" to the level.")
    return 0


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--config", default=DEFAULT_CONFIG)
    ap.add_argument("--root", default=REPO, help="repo root that config paths are relative to")
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("list", help="list configured levels")
    b = sub.add_parser("build", help="build levels")
    b.add_argument("--level", action="append", help="level name (repeatable); default all")
    b.add_argument("--check", action="store_true", help="write nothing; exit 2 if outputs would change")
    b.add_argument("--preview", action="store_true", help="also write 3x previews to build/mapgen-preview/")
    b.add_argument("--allow-missing-palettes", action="store_true",
                   help="skip themes whose palette file does not exist yet")
    b.add_argument("-v", "--verbose", action="store_true")
    i = sub.add_parser("inspect", help="show feature count and property names/samples of a source")
    i.add_argument("source")
    p = sub.add_parser("patch-template", help="write a blank (transparent) mask patch PNG for a level")
    p.add_argument("level_name")
    p.add_argument("--force", action="store_true")
    args = ap.parse_args(argv)
    args.root = os.path.abspath(args.root)
    try:
        cfg = None if args.cmd == "inspect" else pipeline.load_config(args.config)
        return {"list": cmd_list, "build": cmd_build, "inspect": cmd_inspect,
                "patch-template": cmd_patch_template}[args.cmd](args, cfg)
    except MapgenError as e:
        log(f"mapgen: FAILED: {e}")
        return 2


if __name__ == "__main__":
    sys.exit(main())
