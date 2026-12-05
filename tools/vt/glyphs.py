#!/usr/bin/env python3
"""Glyph coverage: every character the game can show (place names and answers in web/maps/*.js, fact cards in
facts_*.js, notes.js, the interface strings in index.html and the app's scripts) must be in the pixel fonts that draw it,
or the browser falls back to a system font for that letter (a smooth "ñ" in the middle of a pixel word).

  python3 tools/vt/glyphs.py            report, exit 1 if a font misses a character it has to draw
  python3 tools/vt/glyphs.py --list     also list every character and where it first appears

Fonts and what they draw (web/css/app.css): Jersey 10 = body text, answers, place cards, keyboard, labels;
Silkscreen = titles (place names on cards and the home card), kickers, small captions. Plain Python, no fontTools."""
import glob, json, os, re, struct, sys, unicodedata
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.abspath(os.path.join(HERE, '..', '..')); WEB = os.path.join(REPO, 'web')
FONTS = {'Jersey 10': ['fonts/Jersey10-Regular.ttf'], 'Silkscreen': ['fonts/Silkscreen-Regular.ttf', 'fonts/Silkscreen-Bold.ttf']}
# characters every font must have: the rest of a word in the same font matters more than a rare symbol
IGNORE = set('\n\r\t ​‌‍️') | {c for c in '←→↑↓▸▾✓✔︎'}   # drawn as SVG or only in code comments


def cmap(path):
    """the set of code points a TrueType/OpenType font maps (cmap formats 4 and 12)"""
    b = open(path, 'rb').read(); n = struct.unpack('>H', b[4:6])[0]; tabs = {}
    for i in range(n):
        tag, _, off, ln = struct.unpack('>4sIII', b[12 + 16 * i: 28 + 16 * i]); tabs[tag] = off
    c = tabs[b'cmap']; nt = struct.unpack('>H', b[c + 2:c + 4])[0]; out = set()
    for i in range(nt):
        pid, eid, off = struct.unpack('>HHI', b[c + 4 + 8 * i: c + 12 + 8 * i]); o = c + off; fmt = struct.unpack('>H', b[o:o + 2])[0]
        if fmt == 4:
            segx2 = struct.unpack('>H', b[o + 6:o + 8])[0]; seg = segx2 // 2
            ends = struct.unpack('>%dH' % seg, b[o + 14:o + 14 + segx2]); starts = struct.unpack('>%dH' % seg, b[o + 16 + segx2:o + 16 + 2 * segx2])
            for s, e in zip(starts, ends):
                if s != 0xFFFF: out |= set(range(s, e + 1))
        elif fmt == 12:
            ng = struct.unpack('>I', b[o + 12:o + 16])[0]
            for j in range(ng):
                s, e, _ = struct.unpack('>III', b[o + 16 + 12 * j:o + 28 + 12 * j]); out |= set(range(s, e + 1))
    return out


def strings():
    """(text, source) of everything the game shows; JS string literals of the map, fact and note files, and the
    visible text of index.html and the interface scripts"""
    src = []
    for p in sorted(glob.glob(os.path.join(WEB, 'maps', '*.js'))) + [os.path.join(WEB, 'js', 'notes.js')]:
        s = open(p, encoding='utf-8').read()
        for m in re.finditer(r'"((?:[^"\\]|\\.)*)"', s):
            t = m.group(1)
            if '\\u' in t or '\\' in t:
                try: t = json.loads('"' + t + '"')
                except Exception: pass
            src.append((t, os.path.relpath(p, REPO)))
    for p in [os.path.join(WEB, 'index.html')] + [os.path.join(WEB, 'js', f) for f in ('app.js', 'themes.js', 'subway.js')]:
        s = open(p, encoding='utf-8').read()
        s = re.sub(r'/\*.*?\*/', '', s, flags=re.S); s = re.sub(r'(?m)^\s*//.*$', '', s); s = re.sub(r'<!--.*?-->', '', s, flags=re.S)
        if p.endswith('.html'): s = re.sub(r'<svg.*?</svg>', '', s, flags=re.S); s = re.sub(r'<script.*?</script>', '', s, flags=re.S); s = re.sub(r'<[^>]+>', ' ', s)
        else: s = ' '.join(m.group(2) for m in re.finditer(r'([\'"`])((?:(?!\1)[^\\]|\\.)*)\1', s))
        src.append((s, os.path.relpath(p, REPO)))
    return src


def pixel(ch):
    """a character the pixel fonts are meant to draw: Latin letters with their accents, digits, punctuation, the
    interface's own symbols; not other scripts, currency signs of other countries or emoji (a system font is right there)"""
    n = unicodedata.name(ch, ''); cp = ord(ch)
    if n.startswith('LATIN') or n.startswith('MODIFIER LETTER') or cp < 0x250: return True
    if 0x2000 <= cp < 0x2070: return True            # general punctuation: dashes, quotes, ellipsis
    return ch in '−✕⌫×'


def main():
    seen = {}
    for t, where in strings():
        for ch in t:
            if ch in IGNORE or ord(ch) < 32: continue
            seen.setdefault(ch, where)
    bad = 0
    for name, files in FONTS.items():
        have = None
        for f in files:
            cm = cmap(os.path.join(WEB, f)); have = cm if have is None else have & cm
        miss = sorted(ch for ch in seen if ord(ch) not in have and not ch.isspace())
        need = [c for c in miss if pixel(c)]; fb = [c for c in miss if not pixel(c)]
        print(f'{name}: {len(seen) - len(miss)} of {len(seen)} characters; missing {len(need)} it should draw' + (': ' + ' '.join(f'{c} U+{ord(c):04X} ({unicodedata.name(c, "?").lower()}, {seen[c]})' for c in need) if need else ''))
        if fb: print(f'  {len(fb)} more fall back to a system font, as expected (other scripts, currency signs, emoji): ' + ''.join(fb))
        bad += bool(need)
    if '--list' in sys.argv:
        for ch in sorted(seen): print(f'U+{ord(ch):04X} {ch} {seen[ch]}')
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
