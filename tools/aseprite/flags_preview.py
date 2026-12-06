#!/usr/bin/env python3
"""flags_preview.py: a review GIF (and a PNG of its frames) of waving pixel flags, drawn by the game's own module
(web/js/gen/flags.js, run in node by flags_preview.js), on the plaza's sky, each on its pole.
  flags_preview.py OUT.gif [--size 24x16] [--codes fr,de,...] [--scale 4]
Python 3 + Pillow; node."""
import argparse, base64, json, os, subprocess, sys, tempfile
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
REVIEW = 'us,gb,jp,br,ca,in,cn,za,mx,kr,np,ch,td,ro,id,mc,ie,ci,lk,bt,sa,ke,tr,ar'

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('out'); ap.add_argument('--size', default='24x16')
    ap.add_argument('--codes', default=REVIEW); ap.add_argument('--scale', type=int, default=4); ap.add_argument('--cols', type=int, default=8)
    a = ap.parse_args()
    with tempfile.TemporaryDirectory() as t:
        j = os.path.join(t, 'f.json'); subprocess.run(['node', os.path.join(HERE, 'flags_preview.js'), a.size, a.codes, j], check=True)
        D = json.load(open(j))
    P = D['pole']; pole = Image.frombytes('RGBA', (P['w'], P['h']), base64.b64decode(P['d']))
    f0 = [f for f in D['frames'][0]['flags'] if f][0]; bw, bh = f0['w'], f0['h']; cw, ch = bw + P['w'] + 4, bh + 10
    n = len(a.codes.split(',')); rows = -(-n // a.cols); out = []
    for fr in D['frames']:
        cv = Image.new('RGBA', (a.cols * cw + 4, rows * ch + 4), (113, 144, 194, 255))
        for i, f in enumerate(fr['flags']):
            if not f: continue
            X = 4 + (i % a.cols) * cw + P['w'] + 1; Y = 6 + (i // a.cols) * ch
            im = Image.frombytes('RGBA', (f['w'], f['h']), base64.b64decode(f['d']))
            px = X + f['x'] - 1 - P['x']; cv.alpha_composite(pole.crop((0, 0, P['w'], ch - 4)), (px, Y + f['y'] - 2)); cv.alpha_composite(im, (X, Y))
        out.append(cv.resize((cv.width * a.scale, cv.height * a.scale), Image.NEAREST))
    out[0].save(a.out, save_all=True, append_images=out[1:], duration=D['dur'], loop=0, disposal=2)
    sheet = Image.new('RGBA', (out[0].width, out[0].height * len(out)))
    for i, f in enumerate(out): sheet.paste(f, (0, i * f.height))
    sheet.save(a.out[:-4] + '-frames.png'); print('wrote', a.out, 'and', a.out[:-4] + '-frames.png')

if __name__ == '__main__': sys.exit(main())
