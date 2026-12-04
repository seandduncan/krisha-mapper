"""Readability check for every theme of every game (run: python3 tools/check_themes.py [--md out.md]).
Contrast ratios are WCAG 2.x; colour differences are CIEDE2000; colour-vision deficiencies are simulated
with Machado et al. (2009) at full severity (protanopia, deuteranopia, tritanopia) on linear RGB.
Theme 1 of each region (the original look) is reported but never fails: it must stay as it is."""
import json, math, subprocess, sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
data = json.loads(subprocess.check_output(['node', os.path.join(HERE, 'dump_themes.js')]))
BIOME = [[196,212,226],[168,172,146],[64,104,70],[98,146,82],[46,122,62],[214,184,122],[172,164,104],[130,120,96]]
HOTWHITE = {'usa','usc','ny','php','mnl'}
def hx(h): h = h.lstrip('#'); return [int(h[i:i+2], 16) for i in (0, 2, 4)]
def lin(c): c = c/255; return c/12.92 if c <= .04045 else ((c+.055)/1.055)**2.4
def unlin(v): v = min(1, max(0, v)); return 255*(v*12.92 if v <= .0031308 else 1.055*v**(1/2.4)-.055)
def lum(c): r, g, b = (lin(x) for x in c); return .2126*r+.7152*g+.0722*b
def cr(a, b): la, lb = lum(a), lum(b); return (max(la, lb)+.05)/(min(la, lb)+.05)
M = {'protan': [[0.152286,1.052583,-0.204868],[0.114503,0.786281,0.099216],[-0.003882,-0.048116,1.051998]],
     'deutan': [[0.367322,0.860646,-0.227968],[0.280085,0.672501,0.047413],[-0.011820,0.042940,0.968881]],
     'tritan': [[1.255528,-0.076749,-0.178779],[-0.078411,0.930809,0.147602],[0.004733,0.691367,0.303900]]}
def sim(c, m):
  if m == 'normal': return c
  v = [lin(x) for x in c]; return [unlin(sum(M[m][i][j]*v[j] for j in range(3))) for i in range(3)]
def lab(c):
  r, g, b = (lin(x) for x in c)
  X = (r*.4124+g*.3576+b*.1805)/.95047; Y = r*.2126+g*.7152+b*.0722; Z = (r*.0193+g*.1192+b*.9505)/1.08883
  f = lambda t: t**(1/3) if t > 216/24389 else (24389/27*t+16)/116
  return 116*f(Y)-16, 500*(f(X)-f(Y)), 200*(f(Y)-f(Z))
def de(c1, c2):
  L1, a1, b1 = lab(c1); L2, a2, b2 = lab(c2)
  C1, C2 = math.hypot(a1, b1), math.hypot(a2, b2); Cb = (C1+C2)/2; G = .5*(1-math.sqrt(Cb**7/(Cb**7+25**7)))
  a1p, a2p = a1*(1+G), a2*(1+G); C1p, C2p = math.hypot(a1p, b1), math.hypot(a2p, b2)
  h1 = math.degrees(math.atan2(b1, a1p)) % 360; h2 = math.degrees(math.atan2(b2, a2p)) % 360
  dL, dC = L2-L1, C2p-C1p; dh = 0 if C1p*C2p == 0 else (h2-h1 if abs(h2-h1) <= 180 else h2-h1-360 if h2 > h1 else h2-h1+360)
  dH = 2*math.sqrt(C1p*C2p)*math.sin(math.radians(dh/2)); Lb, Cbp = (L1+L2)/2, (C1p+C2p)/2
  hb = h1+h2 if C1p*C2p == 0 else ((h1+h2)/2 if abs(h1-h2) <= 180 else ((h1+h2+360)/2 if h1+h2 < 360 else (h1+h2-360)/2))
  T = 1-.17*math.cos(math.radians(hb-30))+.24*math.cos(math.radians(2*hb))+.32*math.cos(math.radians(3*hb+6))-.2*math.cos(math.radians(4*hb-63))
  SL = 1+.015*(Lb-50)**2/math.sqrt(20+(Lb-50)**2); SC = 1+.045*Cbp; SH = 1+.015*Cbp*T
  RT = -2*math.sqrt(Cbp**7/(Cbp**7+25**7))*math.sin(math.radians(60*math.exp(-((hb-275)/25)**2)))
  return math.sqrt((dL/SL)**2+(dC/SC)**2+(dH/SH)**2+RT*(dC/SC)*(dH/SH))
MODES = ['normal', 'protan', 'deutan', 'tritan']
def dmin(A, B, m): return min(de(sim(a, m), sim(b, m)) for a in A for b in B)
def pmin(A, m): return min(de(sim(A[i], m), sim(A[j], m)) for i in range(len(A)) for j in range(i+1, len(A)))
def main():
  global fails
  rows = []; fails = 0
  for e in data:
    t, k = e['th'], e['game']; classic = e['theme'] == 'classic'; out = []; bad = []
    lands = BIOME if (k == 'world' and not t.get('flat')) else [t['land']]
    def chk(name, val, need, hard=True):
      ok = val >= need; out.append(f"{name} {val:.1f}{'' if ok else ' (<%g)' % need}")
      if not ok and hard and not classic: bad.append(name)
    chk('label', cr([255,255,255], hx(t['lab'])), 4.5)
    sub = k == 'nysub'   # the subway layer draws the stations itself (MTA black and white): fills, sol and sel2 are not used
    for m in MODES:
      if sub: break
      chk(f'land~named[{m}]', dmin(lands, t['sol'], m), 20 if m == 'normal' else 12)
    for m in MODES:
      if sub: break
      chk(f'named~named[{m}]', pmin(t['sol'], m), 15 if m == 'normal' else 7, hard=(m == 'normal'))
    if not sub:
      chk('blink sel~sel2', de(t['sel'], t['sel2']), 30)
      chk('selected~land', max(dmin(lands, [t['sel']], 'normal'), dmin(lands, [t['sel2']], 'normal')), 30)
      for m in MODES: chk(f'outline~named[{m}]', dmin([t['sel2']], t['sol'], m), 15 if m == 'normal' else 8, hard=(m == 'normal'))
      chk('shown~land', dmin(lands, [t['rev']], 'normal'), 10)
    chk('sea~land', dmin(lands, [t['oc'][1]], 'normal'), 20)
    if k != 'world':
      chk('surrounding~land', de(t['ctx'], t['land']), 8, hard=False); chk('surrounding~sea', de(t['ctx'], t['oc'][1]), 10)
    f = t['bord']; chk('border', min(cr(c, [x*f for x in c]) for c in lands+([] if sub else t['sol'])), 1.3)
    css = [hx(c) for c in t['css']]; deep = css[1]
    hw = t['hw'] if 'hw' in t else k in HOTWHITE
    chk('ui text', cr([0xee,0xf5,0xff], deep), 4.5); chk('ui dim text', cr([0x9d,0xb3,0xd1], deep), 4.5)
    chk('ui heading', cr(css[3], deep), 3); chk('button text', cr([255,255,255] if hw else [0x1a,0x07,0x05], css[4]), 4.5)
    if bad: fails += 1
    rows.append((e['group'], e['name'], k, 'original' if classic else ('FAIL: ' + ', '.join(bad) if bad else 'pass'), out))
  if '--md' in sys.argv:
    with open(sys.argv[sys.argv.index('--md')+1], 'w') as fh:
      fh.write('# Theme readability report\n\nGenerated by `tools/check_themes.py` (WCAG contrast ratios; CIEDE2000 colour differences, '
               'also under simulated protanopia, deuteranopia and tritanopia, Machado 2009). The original look of each region is reported '
               'but exempt. Targets: label halo 4.5:1; unnamed vs named ΔE ≥ 20 (≥ 12 under each deficiency); named colours ΔE ≥ 15 '
               'from each other (≥ 7 under deficiencies, advisory: borders always separate neighbours); the selection blink ΔE ≥ 30; '
               'its outline ΔE ≥ 15 from every named colour; sea vs land ΔE ≥ 20; borders 1.3:1; UI text 4.5:1, headings 3:1.\n\n')
      for g, n, k, v, o in rows: fh.write(f"## {g} · {n} · {k}: {v}\n\n" + '; '.join(o) + '\n\n')
  for g, n, k, v, o in rows:
    print(f'{g:6} {n:22} {k:6} {v}')
    if '-v' in sys.argv: print('   ', '; '.join(o))
  print('themes failing:', fails); sys.exit(1 if fails else 0)

if __name__ == '__main__': main()
