"""Minimal, deterministic PNG writer and a small PNG reader (stdlib only).

Writer
    Output depends only on the pixel data and the zlib version: no timestamps,
    no gamma/ICC chunks, filter type 0 on every row, zlib level 9.

    encode_indexed  colour type 3 (palette), 8-bit indices, optional tRNS with
                    alpha 0 for chosen indices (never partial alpha)
    encode_rgb      colour type 2, 8-bit
    encode_rgba     colour type 6, 8-bit

Reader
    read_rgba(path) -> (width, height, [(r, g, b, a), ...]) row-major.
    Uses Pillow when importable (handles every PNG flavour), otherwise the
    built-in decoder, which supports non-interlaced PNGs of colour types
    0/2/3/4/6 at bit depths 1-8 (palette/grey) and 8/16 (others).
"""
from __future__ import annotations

import struct
import zlib

from .errors import MapgenError

SIGNATURE = b"\x89PNG\r\n\x1a\n"


# --------------------------------------------------------------------------
# writer
# --------------------------------------------------------------------------
def _chunk(tag: bytes, data: bytes) -> bytes:
    crc = zlib.crc32(tag + data) & 0xFFFFFFFF
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)


def _encode(width: int, height: int, colour_type: int, row_bytes: int, data: bytes,
            extra=()) -> bytes:
    if len(data) != row_bytes * height:
        raise ValueError("pixel buffer has the wrong size")
    raw = bytearray()
    for y in range(height):
        raw.append(0)  # filter type 0 (None)
        raw += data[y * row_bytes:(y + 1) * row_bytes]
    ihdr = struct.pack(">IIBBBBB", width, height, 8, colour_type, 0, 0, 0)
    parts = [SIGNATURE, _chunk(b"IHDR", ihdr)]
    parts += [_chunk(tag, payload) for tag, payload in extra]
    parts.append(_chunk(b"IDAT", zlib.compress(bytes(raw), 9)))
    parts.append(_chunk(b"IEND", b""))
    return b"".join(parts)


def encode_indexed(width: int, height: int, indices, palette, transparent=()) -> bytes:
    """Indexed PNG. `indices` is a bytes-like of width*height palette indices,
    `palette` a list of (r, g, b); indices listed in `transparent` get alpha 0."""
    if not 1 <= len(palette) <= 256:
        raise ValueError("palette must have 1-256 entries")
    plte = bytes(c for rgb in palette for c in rgb)
    extra = [(b"PLTE", plte)]
    if transparent:
        n = max(transparent) + 1
        extra.append((b"tRNS", bytes(0 if i in transparent else 255 for i in range(n))))
    return _encode(width, height, 3, width, bytes(indices), extra)


def encode_rgb(width: int, height: int, data) -> bytes:
    """Truecolour PNG from width*height*3 bytes."""
    return _encode(width, height, 2, width * 3, bytes(data))


def encode_rgba(width: int, height: int, data) -> bytes:
    """Truecolour + alpha PNG from width*height*4 bytes."""
    return _encode(width, height, 6, width * 4, bytes(data))


# --------------------------------------------------------------------------
# reader
# --------------------------------------------------------------------------
def _paeth(a: int, b: int, c: int) -> int:
    p = a + b - c
    pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
    if pa <= pb and pa <= pc:
        return a
    return b if pb <= pc else c


def decode(data: bytes):
    """Decode PNG bytes -> (width, height, [(r, g, b, a)]) with the stdlib."""
    if data[:8] != SIGNATURE:
        raise MapgenError("not a PNG file")
    pos, idat, plte, trns, ihdr = 8, bytearray(), None, None, None
    while pos < len(data):
        (length,) = struct.unpack(">I", data[pos:pos + 4])
        tag = data[pos + 4:pos + 8]
        body = data[pos + 8:pos + 8 + length]
        pos += 12 + length
        if tag == b"IHDR":
            ihdr = struct.unpack(">IIBBBBB", body)
        elif tag == b"PLTE":
            plte = [tuple(body[i:i + 3]) for i in range(0, len(body), 3)]
        elif tag == b"tRNS":
            trns = body
        elif tag == b"IDAT":
            idat += body
        elif tag == b"IEND":
            break
    if ihdr is None:
        raise MapgenError("PNG without IHDR")
    w, h, depth, ctype, _comp, _filt, interlace = ihdr
    if interlace:
        raise MapgenError("interlaced PNG: install Pillow or re-export without interlacing")
    channels = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}.get(ctype)
    if channels is None:
        raise MapgenError(f"unsupported PNG colour type {ctype}")
    bits = channels * depth
    stride = (w * bits + 7) // 8
    bpp = max(1, bits // 8)
    raw = zlib.decompress(bytes(idat))
    rows, prev, p = [], bytearray(stride), 0
    for _ in range(h):
        ftype = raw[p]
        line = bytearray(raw[p + 1:p + 1 + stride])
        p += 1 + stride
        for i in range(stride):
            a = line[i - bpp] if i >= bpp else 0
            b = prev[i]
            c = prev[i - bpp] if i >= bpp else 0
            if ftype == 1:
                line[i] = (line[i] + a) & 255
            elif ftype == 2:
                line[i] = (line[i] + b) & 255
            elif ftype == 3:
                line[i] = (line[i] + ((a + b) >> 1)) & 255
            elif ftype == 4:
                line[i] = (line[i] + _paeth(a, b, c)) & 255
        rows.append(line)
        prev = line

    def samples(line):
        if depth == 8:
            return list(line)
        if depth == 16:
            return [line[i] for i in range(0, len(line), 2)]  # keep the high byte
        per, mask = 8 // depth, (1 << depth) - 1
        out = []
        for byte in line:
            for k in range(per):
                out.append((byte >> (8 - depth * (k + 1))) & mask)
        return out

    pixels = []
    alpha_pal = list(trns) if (trns and ctype == 3) else []
    scale = 255 // ((1 << depth) - 1) if depth < 8 else 1
    for line in rows:
        s = samples(line)
        for x in range(w):
            if ctype == 3:
                i = s[x]
                r, g, b = plte[i]
                pixels.append((r, g, b, alpha_pal[i] if i < len(alpha_pal) else 255))
            elif ctype == 0:
                v = s[x] * scale
                pixels.append((v, v, v, 255))
            elif ctype == 4:
                v, a = s[2 * x], s[2 * x + 1]
                pixels.append((v, v, v, a))
            elif ctype == 2:
                pixels.append((s[3 * x], s[3 * x + 1], s[3 * x + 2], 255))
            else:
                pixels.append(tuple(s[4 * x:4 * x + 4]))
    return w, h, pixels


def read_rgba(path: str, prefer_pillow: bool = True):
    """Read any PNG as (width, height, [(r, g, b, a)])."""
    if prefer_pillow:
        try:
            from PIL import Image
        except ImportError:
            Image = None
        if Image is not None:
            with Image.open(path) as im:
                im = im.convert("RGBA")
                getter = getattr(im, "get_flattened_data", None) or im.getdata
                return im.width, im.height, [tuple(px) for px in getter()]
    with open(path, "rb") as f:
        return decode(f.read())
