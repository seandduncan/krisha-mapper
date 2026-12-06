"""Level config -> output files.

build_level() is pure: it reads sources/palettes and returns {relative path: bytes}
plus a report, without writing anything, so the CLI can write, diff (--check)
or hash the result.

Stages for one level
  1. load + filter GeoJSON, group features into regions (ids 1..N by sorted key)
  2. resolve the projection (auto params from the data bbox) and fit the main
     regions (or "fit_bbox") into the canvas minus padding
  3. rasterise context layers into a separate context mask (not tappable)
  4. rasterise regions into the ID mask, largest first so small ones win overlaps
  5. insets: clear their box, draw a 1-px frame, rasterise inset regions with
     their own projection/fit
  6. small regions: grow to `min_pixels` (or report / fail)
  7. apply the hand-made mask patch (authoritative touch-ups), if configured
  8. derive borders, adjacency, stats, label points
  9. per theme: colourise from the role map into an indexed PNG (+ decor layer)
 10. write <level>.mask.png (RGB-encoded ids), <level>.mask.bin, <level>.regions.json
"""
from __future__ import annotations

import json
import os
import struct
import sys
from array import array

from . import analysis, geo, palette as pal, png, projection, raster
from .errors import MapgenError

DEFAULT_OUT = {
    "art": "art/{region}/{theme}/map/{level}.png",
    "decor": "art/{region}/{theme}/map/{level}.decor.png",
    "mask": "data/maps/{level}.mask.png",
    "mask_bin": "data/maps/{level}.mask.bin",
    "regions": "data/maps/{level}.regions.json",
}
LEVEL_DEFAULTS = {
    "canvas": [320, 180],
    "padding": 4,
    "min_pixels": 4,
    "small_regions": "grow",   # grow | report | error
    "write_mask_bin": True,
    "projection": {"type": "local"},
}
FORMAT = "krisha-mapper/mapgen-regions@1"
MASK_ENCODING = "rgb8: id = R*256 + G; B = (id*151) & 255 is a check byte; 0 = no region"


# --------------------------------------------------------------------------
# mask encoding (shared with docs/maps/hit-testing.md and the tests)
# --------------------------------------------------------------------------
def encode_id(rid: int):
    return rid >> 8, rid & 255, (rid * 151) & 255


def decode_rgb(r: int, g: int, b: int):
    """RGB -> id, or None when the check byte does not match (colour-managed/edited)."""
    rid = (r << 8) | g
    return rid if (rid * 151) & 255 == b else None


# --------------------------------------------------------------------------
# config
# --------------------------------------------------------------------------
def load_config(path: str) -> dict:
    try:
        with open(path, encoding="utf-8") as f:
            cfg = json.load(f)
    except FileNotFoundError:
        raise MapgenError(f"config not found: {path} (copy tools/mapgen/levels.example.json)") from None
    except json.JSONDecodeError as e:
        raise MapgenError(f"{path}: invalid JSON: {e}") from e
    if not isinstance(cfg.get("levels"), list):
        raise MapgenError(f"{path}: expected a top-level \"levels\" list")
    names = [lv.get("name") for lv in cfg["levels"]]
    if len(set(names)) != len(names) or None in names:
        raise MapgenError(f"{path}: every level needs a unique \"name\"")
    return cfg


def level_spec(cfg: dict, name: str) -> dict:
    for lv in cfg["levels"]:
        if lv["name"] == name:
            spec = dict(LEVEL_DEFAULTS)
            spec.update(cfg.get("defaults") or {})
            spec.update(lv)
            spec["out"] = {**DEFAULT_OUT, **(cfg.get("defaults") or {}).get("out", {}), **lv.get("out", {})}
            for req in ("source", "region", "name_property"):
                if req not in spec:
                    raise MapgenError(f"level {name!r}: missing {req!r}")
            return spec
    raise MapgenError(f"unknown level {name!r}; known: {[lv['name'] for lv in cfg['levels']]}")


# --------------------------------------------------------------------------
# build
# --------------------------------------------------------------------------
class Build:
    """Everything build_level computed (kept for previews and tests)."""

    def __init__(self, **kw):
        self.__dict__.update(kw)


def _project_regions(regions, proj, fit):
    """id -> list of pixel-space polygons (each a list of rings)."""
    return {r.id: [[fit.ring(proj.ring(ring)) for ring in poly] for poly in r.polygons] for r in regions}


def _rasterise(mask, w, regions_px, clip, order_ids):
    for rid in order_ids:
        for poly in regions_px[rid]:
            raster.fill_polygon(mask, w, poly, rid, clip)


def _area_order(regions_px):
    """Largest first, so small regions drawn later win any overlap."""
    areas = {rid: sum(raster.polygon_area(p) for p in polys) for rid, polys in regions_px.items()}
    return sorted(areas, key=lambda rid: (-areas[rid], rid))


def _seed(polys):
    """Centroid of the largest polygon's outer ring (pixel space)."""
    best = max(polys, key=lambda p: (raster.polygon_area(p), -len(p[0])))
    return raster.ring_centroid(best[0])


def _select(regions, inset):
    keys = set(map(str, inset.get("keys") or []))
    where = inset.get("where")
    return [r for r in regions if r.key in keys or (where and geo.matches(r.props, where))]


def build_level(cfg: dict, name: str, root: str, allow_missing_palettes: bool = False) -> Build:
    spec = level_spec(cfg, name)
    w, h = (int(v) for v in spec["canvas"])
    if not (8 <= w <= 4096 and 8 <= h <= 4096):
        raise MapgenError(f"level {name!r}: canvas {w}x{h} out of range")
    warnings = []

    # 1. regions
    paths = geo.source_paths(root, spec["source"])
    feats = geo.apply_filter(geo.load_features(paths), spec.get("filter"))
    dropped = []
    regions = geo.build_regions(feats, name_property=spec["name_property"],
                                id_property=spec.get("id_property"),
                                merge_property=spec.get("merge_property"),
                                merge_map=spec.get("merge_map"),
                                rename=spec.get("rename"),
                                keep_properties=spec.get("keep_properties"),
                                dropped=dropped)
    if dropped:
        warnings.append(f"{len(dropped)} feature(s) not in merge_map, dropped: {sorted(set(dropped))[:20]}")
    if not regions:
        raise MapgenError(f"level {name!r}: no regions after filtering {spec['source']}")
    n = len(regions)
    by_id = {r.id: r for r in regions}

    insets = spec.get("insets") or []
    inset_of = {}
    for ins in insets:
        for r in _select(regions, ins):
            inset_of.setdefault(r.id, ins)
    main = [r for r in regions if r.id not in inset_of or inset_of[r.id].get("duplicate")]
    if not main:
        raise MapgenError(f"level {name!r}: every region is in an inset")

    # 2. projection + fit
    fit_bbox = spec.get("fit_bbox")
    proj = projection.make(spec.get("projection"), fit_bbox or geo.lonlat_bbox(main))
    if fit_bbox:
        pbbox = projection.plane_bbox([projection.lonlat_box_outline(proj, fit_bbox)])
    else:
        pbbox = projection.plane_bbox([proj.ring(ring) for r in main for p in r.polygons for ring in p])
    fit = projection.fit_to_box(pbbox, (0, 0, w, h), float(spec["padding"]))
    canvas = (0, 0, w, h)

    # 3. context layers
    ctx = raster.new_mask(w, h)
    context_info = []
    for li, layer in enumerate(spec.get("context") or []):
        try:
            cpaths = geo.source_paths(root, layer["source"])
        except MapgenError as e:
            if not layer.get("optional"):
                raise
            warnings.append(f"optional context layer skipped: {e}")
            continue
        cfeats = geo.apply_filter(geo.load_features(cpaths), layer.get("filter"))
        cregs = geo.build_regions(cfeats, name_property=layer.get("name_property", spec["name_property"]),
                                  id_property=layer.get("id_property"),
                                  merge_property=layer.get("merge_property"), keep_properties=[])
        base = len(context_info)
        for r in cregs:
            r.id += base
            context_info.append({"id": r.id, "key": r.key, "name": r.name,
                                 "layer": layer.get("name", f"context{li}")})
        if len(context_info) > 65535:
            raise MapgenError(f"level {name!r}: too many context features")
        cpx = _project_regions(cregs, proj, fit)
        _rasterise(ctx, w, cpx, canvas, _area_order(cpx))

    # 4. main regions
    mask = raster.new_mask(w, h)
    main_px = _project_regions(main, proj, fit)
    _rasterise(mask, w, main_px, canvas, _area_order(main_px))
    seeds = {rid: _seed(polys) for rid, polys in main_px.items()}

    # 5. insets
    frame = bytearray(w * h)
    inset_info = []
    for ins in insets:
        members = _select(regions, ins)
        if not members:
            warnings.append(f"inset {ins.get('name')!r} matches no region")
            continue
        bx, by, bw, bh = (int(v) for v in ins["box"])
        if bx < 0 or by < 0 or bx + bw > w or by + bh > h or bw < 4 or bh < 4:
            raise MapgenError(f"level {name!r}: inset box {ins['box']} outside the {w}x{h} canvas")
        for y in range(by, by + bh):
            for x in range(bx, bx + bw):
                i = y * w + x
                mask[i] = ctx[i] = 0
                if ins.get("frame", True) and (x in (bx, bx + bw - 1) or y in (by, by + bh - 1)):
                    frame[i] = 1
        inner = (bx + 1, by + 1, bw - 2, bh - 2) if ins.get("frame", True) else (bx, by, bw, bh)
        ibbox = ins.get("fit_bbox")
        iproj = projection.make(ins.get("projection") or {"type": "local"}, ibbox or geo.lonlat_bbox(members))
        if ibbox:
            ipb = projection.plane_bbox([projection.lonlat_box_outline(iproj, ibbox)])
        else:
            ipb = projection.plane_bbox([iproj.ring(ring) for r in members for p in r.polygons for ring in p])
        ifit = projection.fit_to_box(ipb, inner, float(ins.get("padding", 1)))
        ipx = _project_regions(members, iproj, ifit)
        clip = (inner[0], inner[1], inner[0] + inner[2], inner[1] + inner[3])
        _rasterise(mask, w, ipx, clip, _area_order(ipx))
        for rid, polys in ipx.items():
            if rid not in seeds or not ins.get("duplicate"):
                seeds[rid] = _seed(polys)
        inset_info.append({"name": ins.get("name"), "box": [bx, by, bw, bh],
                           "regions": sorted(r.id for r in members),
                           "duplicate": bool(ins.get("duplicate")),
                           "transform": {"projection": iproj.params, **ifit.as_dict()}})

    # 6. small regions
    min_px = int(spec["min_pixels"])
    mode = spec["small_regions"]
    if mode not in ("grow", "report", "error"):
        raise MapgenError(f"level {name!r}: small_regions must be grow, report or error")
    small = analysis.ensure_min_pixels(mask, w, h, n, seeds, min_px, grow=(mode == "grow"), blocked=frame)
    for e in small:
        e["key"], e["name"] = by_id[e["id"]].key, by_id[e["id"]].name
    if mode == "error" and small:
        raise MapgenError(f"level {name!r}: {len(small)} region(s) under {min_px} px: "
                          + ", ".join(f"{e['name']} ({e['pixels_before']})" for e in small))

    # 7. mask patch (hand touch-ups; authoritative)
    patch_rel = spec.get("mask_patch")
    patched = 0
    if patch_rel:
        patched = _apply_patch(mask, w, h, n, os.path.join(root, patch_rel.format(level=name)), frame)

    # 8. borders, stats, labels
    counts = analysis.pixel_counts(mask, n)
    border, cborder, neighbours, cleared = analysis.derive_borders(mask, ctx, w, h, n, counts)
    stats = analysis.region_stats(mask, border, w, h, n)
    labels = analysis.label_points(mask, w, h, stats)
    still_small = [r for r in range(1, n + 1) if counts[r] < min_px]
    missing = [r for r in range(1, n + 1) if counts[r] == 0]
    if missing:
        warnings.append("regions with NO pixels (not tappable): "
                        + ", ".join(by_id[r].name for r in missing))

    # 9. themes
    out = spec["out"]
    fmt = {"level": name, "region": spec["region"]}
    outputs, theme_info = {}, {}
    themes = (cfg.get("themes") or {}).get(spec["region"]) or {}
    if not themes:
        warnings.append(f"no themes configured for region {spec['region']!r}; only mask + regions.json written")
    previews = {}
    for tname in sorted(themes):
        tspec = themes[tname]
        ppath = tspec["palette"].format(**fmt, theme=tname)
        if not os.path.isfile(os.path.join(root, ppath)) and allow_missing_palettes:
            warnings.append(f"theme {tname!r}: palette {ppath} missing; skipped")
            continue
        colours = pal.load_hex(os.path.join(root, ppath))
        roles = pal.resolve_roles(tspec.get("roles"), colours, f"themes.{spec['region']}.{tname}.roles")
        slots = analysis.colour_slots(n, neighbours, len(roles["land"]))
        decor_rel = tspec.get("decor", out["decor"]).format(**fmt, theme=tname)
        decor = _load_decor(os.path.join(root, decor_rel), w, h, colours)
        idx, plte, transparent = colorize(mask, ctx, border, cborder, frame, w, h, roles, slots,
                                          colours, decor=decor)
        art_rel = out["art"].format(**fmt, theme=tname)
        outputs[art_rel] = png.encode_indexed(w, h, idx, plte, transparent)
        theme_info[tname] = {"png": art_rel, "palette": ppath, "decor": decor_rel if decor else None,
                             "roles": {k: v for k, v in roles.items()},
                             "land_slot_of_region": None if len(roles["land"]) == 1 else
                             {str(r): slots[r] for r in range(1, n + 1)}}
        previews[tname] = (roles, slots, colours, decor)

    # 10. mask + regions.json
    rgb = bytearray(w * h * 3)
    for i, rid in enumerate(mask):
        if rid:
            rgb[3 * i:3 * i + 3] = bytes(encode_id(rid))
    mask_rel = out["mask"].format(**fmt)
    outputs[mask_rel] = png.encode_rgb(w, h, rgb)
    bin_rel = None
    if spec.get("write_mask_bin", True):
        bin_rel = out["mask_bin"].format(**fmt)
        outputs[bin_rel] = struct.pack("<%dH" % (w * h), *mask)

    region_rows = []
    for r in regions:
        st = stats[r.id]
        region_rows.append({
            "id": r.id, "key": r.key, "name": r.name, "props": r.props,
            "pixels": st["pixels"], "fill_pixels": st["fill_pixels"], "bbox": st["bbox"],
            "centroid": st["centroid"], "label": labels.get(r.id),
            "neighbours": neighbours.get(r.id, []),
            "inset": (inset_of[r.id].get("name") if r.id in inset_of else None),
        })
    doc = {
        "format": FORMAT,
        "level": name,
        "region": spec["region"],
        "canvas": [w, h],
        "source": {"path": spec["source"], "sha256": geo.sources_digest(paths),
                   "filter": spec.get("filter"), "name_property": spec["name_property"],
                   "id_property": spec.get("id_property")},
        "mask": {"png": mask_rel, "encoding": MASK_ENCODING,
                 "bin": bin_rel, "bin_encoding": "uint16 little-endian, row-major, width*height"},
        "transform": {"projection": proj.params, **fit.as_dict(),
                      "note": "px = tx + scale*x, py = ty - scale*y, (x, y) = projection(lon, lat)"},
        "insets": inset_info,
        "min_pixels": min_px,
        "small_regions": small,
        "still_under_min": still_small,
        "fill_cleared": cleared,
        "mask_patch": {"path": patch_rel, "pixels": patched} if patch_rel else None,
        "themes": theme_info,
        "context": context_info,
        "regions": region_rows,
    }
    regions_rel = out["regions"].format(**fmt)
    outputs[regions_rel] = (json.dumps(doc, indent=1, sort_keys=True, ensure_ascii=False) + "\n").encode()

    return Build(name=name, spec=spec, width=w, height=h, regions=regions, mask=mask, ctx=ctx,
                 border=border, cborder=cborder, frame=frame, neighbours=neighbours,
                 outputs=outputs, doc=doc, warnings=warnings, previews=previews)


# --------------------------------------------------------------------------
# colourising
# --------------------------------------------------------------------------
def colorize(mask, ctx, border, cborder, frame, w, h, roles, slots, colours, states=None, decor=None):
    """Return (index bytes, PNG palette, transparent indices).

    `states` maps region id -> "selected" | "found" (used for previews; at
    runtime the same swap is done on the GPU/canvas from the mask). Every
    output index is a palette index; a transparent ocean gets one extra
    palette entry with alpha 0 (never partial alpha).
    """
    plte = list(colours)
    transparent = ()
    ocean = roles["ocean"]
    if ocean is None:
        ocean = len(plte)
        plte.append(colours[0])
        transparent = (ocean,)
    land = roles["land"]
    states = states or {}
    b_idx, c_idx = roles["border"], roles["coast"]
    ctx_idx, cb_idx, fr_idx = roles["context"], roles["context_border"], roles["inset_frame"]
    out = bytearray(w * h)
    for i in range(w * h):
        if frame[i]:
            v = fr_idx
        else:
            rid = mask[i]
            if rid:
                b = border[i]
                if b == analysis.BORDER:
                    v = b_idx
                elif b == analysis.COAST:
                    v = c_idx
                else:
                    st = states.get(rid)
                    v = roles[st] if st else land[slots.get(rid, 0)]
            elif ctx[i]:
                v = cb_idx if cborder[i] else ctx_idx
            else:
                v = ocean
        out[i] = v
    if decor is not None:
        for i, v in decor.items():
            out[i] = v
    return bytes(out), plte, transparent


def _load_decor(path, w, h, colours):
    """Optional hand-painted decoration layer -> {pixel index: palette index}."""
    if not os.path.isfile(path):
        return None
    dw, dh, px = png.read_rgba(path)
    if (dw, dh) != (w, h):
        raise MapgenError(f"{path}: decor is {dw}x{dh}, canvas is {w}x{h}")
    lookup = {c: i for i, c in reversed(list(enumerate(colours)))}
    out = {}
    for i, (r, g, b, a) in enumerate(px):
        if a == 0:
            continue
        if a != 255:
            raise MapgenError(f"{path}: partial alpha at ({i % w},{i // w})")
        if (r, g, b) not in lookup:
            raise MapgenError(f"{path}: colour {r:02X}{g:02X}{b:02X} at ({i % w},{i // w}) not in palette")
        out[i] = lookup[(r, g, b)]
    return out


def _apply_patch(mask, w, h, n, path, frame) -> int:
    """Hand-made mask patch: RGBA PNG, transparent = keep, opaque = force id (mask encoding)."""
    if not os.path.isfile(path):
        raise MapgenError(f"mask_patch not found: {path} (create one with `build_maps.py patch-template`)")
    pw, ph, px = png.read_rgba(path)
    if (pw, ph) != (w, h):
        raise MapgenError(f"{path}: patch is {pw}x{ph}, canvas is {w}x{h}")
    changed = 0
    for i, (r, g, b, a) in enumerate(px):
        if a == 0:
            continue
        rid = decode_rgb(r, g, b)
        if a != 255 or rid is None or rid > n:
            raise MapgenError(f"{path}: pixel ({i % w},{i // w}) = {r:02X}{g:02X}{b:02X} a={a} is not a "
                              f"valid region colour; pick colours from the .mask.png with the eyedropper")
        if frame[i]:
            continue
        if mask[i] != rid:
            mask[i] = rid
            changed += 1
    return changed


def patch_template(w: int, h: int) -> bytes:
    return png.encode_rgba(w, h, bytes(4 * w * h))


def preview(build: Build, theme: str, states: dict, scale: int = 3) -> bytes:
    """Integer-scaled preview PNG with some regions selected/found (for eyeballing)."""
    roles, slots, colours, decor = build.previews[theme]
    idx, plte, tr = colorize(build.mask, build.ctx, build.border, build.cborder, build.frame,
                             build.width, build.height, roles, slots, colours, states=states, decor=decor)
    w, h = build.width, build.height
    big = bytearray()
    for y in range(h):
        row = bytearray()
        for x in range(w):
            row += bytes([idx[y * w + x]]) * scale
        big += bytes(row) * scale
    return png.encode_indexed(w * scale, h * scale, big, plte, tr)


def mask_from_bin(data: bytes) -> array:
    """Decode a .mask.bin (uint16 little-endian) into an array('H')."""
    a = array("H")
    a.frombytes(data)
    if sys.byteorder == "big":
        a.byteswap()
    return a
