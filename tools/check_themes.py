"""Readability check for every theme of every game (run: python3 tools/check_themes.py [-v] [--md out.md]).
Contrast ratios are WCAG 2.x; colour differences are CIEDE2000; colour-vision deficiencies are simulated
with Machado et al. (2009) at full severity (protanopia, deuteranopia, tritanopia) on linear RGB.
Theme 1 of each region (the original look) is reported but never fails: it must stay as it is.
Every rule, with its threshold and why, is listed in RULES below and in docs/theme_checks.md."""
import json, math, subprocess, sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
data = json.loads(subprocess.check_output(['node', os.path.join(HERE, 'dump_themes.js')]))
BIOME = [[196,212,226],[168,172,146],[64,104,70],[98,146,82],[46,122,62],[214,184,122],[172,164,104],[130,120,96]]
HOTWHITE = {'usa','usc','ny','php','mnl','bag'}
LANDLOCKED = {'bag'}
SCATTERED = {'nyhd'}   # the places to name are small islands in other land (the historic districts in the city)   # no water anywhere on the map (Baguio): the sea rules do not apply
MARKER = [255, 240, 200]   # the cream frame of an unselected tiny-place marker (app.js drawMarks); a selected one is framed in sel2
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

def selb(t): return t.get('selb') or t['sel2']
def checks(e):
  """[(name, value, need, hard, upper)] for one game + theme. upper: the value must be <= need instead of >=."""
  t, k = e['th'], e['game']; out = []
  def chk(name, val, need, hard=True, upper=False): out.append((name, val, need, hard, upper))
  lands = BIOME if (k == 'world' and not t.get('flat')) else [t['land']]
  sea = t['oc']; sol = t['sol']; ctx = [t['ctx']]; sub = k == 'nysub'   # the subway layer draws stations itself (MTA black and white): fills, sol and sel are not used
  kc = dict(e.get('subKinds') or {}, **(t.get('kc') or {})) if sub else t.get('kc')   # NYC maps: colours per kind of surrounding feature (subway: the data's own, which a theme may replace)
  if sub: lands = [kc['boro']]; ctx = [kc['outside']]
  elif kc: ctx = [kc[n] for n in e.get('kinds', []) if n in kc] or ctx   # neighbourhoods / historic districts: every kind shown round the places (parks, cemeteries, the city round the districts, the land outside)
  dry = k in LANDLOCKED
  ctx_shown = k != 'world' or t.get('flat')   # the realistic globe dims the landscape for Antarctica instead of using ctx
  chk('label', cr([255,255,255], hx(t['lab'])), 4.5)
  if not sub:
    for m in MODES: chk(f'land~named[{m}]', dmin(lands, sol, m), 20 if m == 'normal' else 12)
    for m in MODES: chk(f'named~named[{m}]', pmin(sol, m), 15 if m == 'normal' else 7, hard=(m == 'normal'))
    if not dry:
      for m in MODES: chk(f'named~sea[{m}]', dmin(sea, sol, m), 15 if m == 'normal' else 10)
    if ctx_shown:
      for m in MODES: chk(f'named~surrounding[{m}]', dmin(ctx, sol, m), 15 if m == 'normal' else 10)
    sa, sb, so = t['sel'], selb(t), t['sel2']
    chk('blink sel~selb', de(sa, sb), 30); chk('blink comfort sel~selb', de(sa, sb), 65, upper=True)
    chk('selected~land', max(dmin(lands, [sa], 'normal'), dmin(lands, [sb], 'normal')), 30)
    chk('outline~land', dmin(lands, [so], 'normal'), 25)
    for m in MODES: chk(f'outline~named[{m}]', dmin([so], sol, m), 25 if m == 'normal' else 12)
    chk('marker frame selected~unselected', de(so, MARKER), 20)   # tiny places: the selected marker's frame (sel2) vs the cream frame of the others
    chk('outline~blink B', de(so, sb), 20)   # in the second blink phase the outline must still edge the fill (no flat, edgeless place)
    if ctx_shown:
      chk('blink A~surrounding', dmin(ctx, [sa], 'normal'), 15); chk('blink B~surrounding', dmin(ctx, [sb], 'normal'), 15)   # a blinking place never looks like unplayable land
    if not dry: chk('outline~sea', dmin(sea, [so], 'normal'), 25); chk('blink A~sea', dmin(sea, [sa], 'normal'), 25); chk('blink B~sea', dmin(sea, [sb], 'normal'), 20)
    chk('blink A~named', dmin([sa], sol, 'normal'), 25); chk('blink B~named', dmin([sb], sol, 'normal'), 25)   # each blink fill: a selected place never looks named in either phase
    chk('shown~land', dmin(lands, [t['rev']], 'normal'), 10); chk('shown~named', dmin([t['rev']], sol, 'normal'), 15)
  if not dry: chk('sea~land', dmin(lands, sea, 'normal'), 20)
  if ctx_shown and not sub:
    chk('surrounding~land', dmin(lands, ctx, 'normal'), 10)
    # the fill of a place to name against every other land colour drawn on its map (each kind of surrounding feature,
    # NYC maps), also under protanopia and deuteranopia: a park or cemetery must never pass for a place to name. Where
    # the places are small islands scattered in other land (historic districts) this is the game itself: 20 / 15. Where
    # they tile the map and the other land is holes and edges (neighbourhoods, every other map): 10 / 7
    pn, pc = (20, 15) if k in SCATTERED else (10, 7)
    for m in ('normal', 'protan', 'deutan'): chk(f'playable~other land[{m}]', dmin(lands, ctx, m), pn if m == 'normal' else pc)
  if ctx_shown and not dry: chk('surrounding~sea', dmin(sea, ctx, 'normal'), 10)
  if sub:   # subway: the lines and the black-and-white stations need light boroughs; parks and the land outside must still read
    chk('subway boroughs light', lum(kc['boro']), .78)
    chk('subway parks~boroughs', de(kc['park'], kc['boro']), 8); chk('subway cemeteries~boroughs', de(kc['cemetery'], kc['boro']), 8); chk('subway airports~boroughs', de(kc['airport'], kc['boro']), 5)
    chk('subway outside~boroughs', de(kc['outside'], kc['boro']), 15)   # the city's edge reads by colour, not only by its outline
    chk('subway outside~parks', de(kc['outside'], kc['park']), 12); chk('subway outside~cemeteries', de(kc['outside'], kc['cemetery']), 12)   # New Jersey never reads as one huge park, a cemetery never as a hole of "outside"
    for n in ('outside', 'park', 'cemetery', 'airport'): chk(f'subway {n}~sea', dmin(sea, [kc[n]], 'normal'), 10)
    chk('subway water~lines', dmin(sea, e['subLines'], 'normal'), 12)   # the MTA lines cross the rivers on the bridges
  sc = e.get('scene') or {}
  if sc.get('coast'): chk('scene coast water~land', dmin(lands, sc['coast'], 'normal'), 15)
  if sc.get('water'): chk('scene water~land', dmin(lands, sc['water'], 'normal'), 10)
  if sc.get('fx'):
    chk('scene shapes~land', dmin(lands, sc['fx'], 'normal'), 20)
    if not sub: chk('scene shapes~outline', dmin([t['sel2']], sc['fx'], 'normal'), 15)
  if sc.get('spark') and not sub: chk('scene lights~outline', dmin([t['sel2']], sc['spark'], 'normal'), 12)
  if sc.get('ctx'):   # shapes drawn on the surrounding (unplayable) land: pines, lying snow
    if not sub: chk('scene on surrounding~named', dmin(sol, sc['ctx'], 'normal'), 15); chk('scene on surrounding~outline', dmin([t['sel2']], sc['ctx'], 'normal'), 15)
    chk('scene on surrounding~land', dmin(lands, sc['ctx'], 'normal'), 10)
  if sc.get('sky'):   # the skyline silhouettes that stand on the water along the bottom edge (NYC maps)
    chk('scene skyline~land', dmin(lands, sc['sky'], 'normal'), 10)
    if not sub: chk('scene skyline~outline', dmin([t['sel2']], sc['sky'], 'normal'), 12)
  if sc.get('boat') and not sub:   # boats, ferries, ships: small movers on open water, never mistaken for a named or selected place
    chk('scene boats~named', dmin(sol, sc['boat'], 'normal'), 8); chk('scene boats~outline', dmin([t['sel2']], sc['boat'], 'normal'), 12)
    chk('scene boats~blink', dmin([t['sel'], selb(t)], sc['boat'], 'normal'), 8)
  if sc.get('fly') and not sub: chk('scene fliers~outline', dmin([t['sel2']], sc['fly'], 'normal'), 12)   # birds cross everything, a selected place too
  if sc.get('veil') and not sub: veil_checks(t, lands, sea, sol, ctx, sc, chk, ctx_shown)
  chk('scene colours declared', 0 if e.get('undeclared') else 1, 1)   # every theme scene lists what it draws in cols(), so every rule above sees it
  f = t['bord']; chk('border', min(cr(c, [x*f for x in c]) for c in lands+([] if sub else sol)), 1.3)
  css = [hx(c) for c in t['css']]; deep = css[1]
  hw = t['hw'] if 'hw' in t else k in HOTWHITE
  chk('ui text', cr([0xee,0xf5,0xff], deep), 4.5); chk('ui dim text', cr([0x9d,0xb3,0xd1], deep), 4.5)
  chk('ui heading', cr(css[3], deep), 3); chk('button text', cr([255,255,255] if hw else [0x1a,0x07,0x05], css[4]), 4.5)
  return out
def vmix(c, col, a): return [c[i] + (255 - c[i]) * col[i] / 255 * a for i in range(3)]   # the veil's screen blend (scene.js veilPx)
def veil_checks(t, lands, sea, sol, ctx, sc, chk, ctx_shown):
  """scene glow over playable land (a scene `veil`, scene.js): light laid translucently over the places to be named.
  Every fill under the glow, at half and at the full alpha cap, must keep the separations the fills have without it,
  against the fills with and without glow (a country half under the ring), also under each colour-vision deficiency.
  The selected place is never veiled (scene.js), so its blink fills and outline are compared as drawn."""
  V = sc['veil']; sa, sb, so = t['sel'], selb(t), t['sel2']
  def under(C, key): return [vmix(c, v['col'], v[key] * f) for v in V for c in C for f in (.5, 1)]
  VL, VN, VC, VR = under(lands, 'land'), under(sol, 'land'), under(ctx, 'ctx'), under([t['rev']], 'land')
  VS = [vmix(c, v['col'], v.get('coast', v['land'] / 2) * f) for v in V for c in sea for f in (.5, 1)]   # water touching land: capped at `coast`
  chk('glow alpha cap', max(v['land'] for v in V), .25, upper=True)   # low alpha only: a veil is a tint, not paint
  for m in MODES:
    chk(f'glow land~named[{m}]', min(dmin(VL, sol + VN, m), dmin(lands, VN, m)), 20 if m == 'normal' else 12)
    chk(f'glow named~sea[{m}]', min(dmin(sea + VS, VN, m), dmin(VS, sol, m)), 15 if m == 'normal' else 10)   # VS: water touching land, capped like the land
    chk(f'glow outline~named[{m}]', dmin([so], VN, m), 25 if m == 'normal' else 12)
  pairs = [de(VN[a], x) for a in range(len(VN)) for j, x in enumerate(sol) if j != (a // 2) % len(sol)]
  vn = [VN[a] for a in range(len(VN))]; pairs += [de(vn[a], vn[b]) for a in range(len(vn)) for b in range(a + 1, len(vn)) if (a // 2) % len(sol) != (b // 2) % len(sol)]
  chk('glow named~named', min(pairs), 15)
  chk('glow outline~land', dmin(VL, [so], 'normal'), 25)
  chk('glow selected~land', max(dmin(VL, [sa], 'normal'), dmin(VL, [sb], 'normal')), 30)
  chk('glow blink A~named', dmin([sa], VN, 'normal'), 20); chk('glow blink B~named', dmin([sb], VN, 'normal'), 20)
  chk('glow sea~land', min(dmin(VL, sea + VS, 'normal'), dmin(lands, VS, 'normal')), 20)
  chk('glow shown~land', min(dmin(VL, [t['rev']], 'normal'), dmin(lands, VR, 'normal')), 10)
  chk('glow shown~named', min(dmin(VR, sol + VN, 'normal'), dmin([t['rev']], VN, 'normal')), 15)
  if ctx_shown:
    for m in MODES: chk(f'glow surrounding~named[{m}]', min(dmin(VC, sol + VN, m), dmin(ctx, VN, m)), 15 if m == 'normal' else 10)
    chk('glow surrounding~land', min(dmin(VC, lands + VL, 'normal'), dmin(ctx, VL, 'normal')), 10)
  f = t['bord']; chk('glow border', min(cr(c, [x * f for x in c]) for c in VL + VN), 1.3)
  LN = [v for v in V if v.get('line')]
  if LN:   # a thin dotted line may be brighter (every other pixel of a 1-px line): its mean stays within the land cap, and a dot never looks like the selection
    chk('glow line mean / cap', max(v['line'] / 2 / v['land'] for v in LN), 1, upper=True)
    dots = [vmix(c, v['col'], v['line']) for v in LN for c in lands + sol + ctx]
    chk('glow line~outline', dmin([so], dots, 'normal'), 15); chk('glow line~blink', dmin([sa, sb], dots, 'normal'), 15)   # border pixels are fill x bord, both under the same glow
def distinct(e, f):
  """between two themes of the same game: sea, land, surrounding land and the named colours (mean of the closest pairs)"""
  a, b = e['th'], f['th']
  def surr(th):   # what fills the surrounding land in play: the city round the districts (historic districts), else the land outside the city
    kc = th.get('kc') or {}
    return kc.get('boro' if e['game'] == 'nyhd' else 'outside') or th['ctx']
  named = sum(min(de(x, y) for y in b['sol']) for x in a['sol']) / 6
  parts = {'sea': de(a['oc'][1], b['oc'][1]), 'land': de(a['land'], b['land']), 'surrounding': de(surr(a), surr(b)), 'named': named}
  if e['game'] == 'nysub':
    parts.pop('named')
    sub = lambda th, n: (th.get('kc') or {}).get(n) or e['subKinds'][n]   # the subway map's own kind colours (data) unless the theme recolours them
    parts = {'sea': parts['sea'], 'boroughs': de(sub(a, 'boro'), sub(b, 'boro')), 'outside': de(sub(a, 'outside'), sub(b, 'outside')), 'parks': de(sub(a, 'park'), sub(b, 'park'))}
    # the MTA's light land stays in every theme: the water must differ, and so must the land outside the city or the parks
    return parts, parts['sea'] >= 15 and (parts['outside'] >= 12 or parts['parks'] >= 12)
  big = [n for n, v in parts.items() if v >= 12]
  body = {'nyhd': ['surrounding'], 'nyc': ['land', 'named'], 'bag': ['land', 'surrounding', 'named']}.get(e['game'], ['sea', 'land', 'named'])   # Baguio: no water, the towns around fill much of the screen   # what fills most of the screen in play
  return parts, len(big) >= 2 and any(n in big for n in body)
def score(e, extra=None):
  """min over hard rules of value/need (>= 1 means every rule passes); used by tools/tune_palette.py"""
  s = 9
  for n, v, need, hard, up in checks(e):
    if not hard: continue
    s = min(s, (need / max(v, .01)) if up else v / need)
  return s
def main():
  rows = []; fails = 0; byg = {}
  for e in data: byg.setdefault(e['game'], []).append(e)
  for e in data:
    classic = e['theme'] == 'classic'; out = []; bad = []
    for n, v, need, hard, up in checks(e):
      okk = v <= need if up else v >= need
      out.append(f"{n} {v:.1f}{'' if okk else (' (>%g)' if up else ' (<%g)') % need}")
      if not okk and hard and not classic: bad.append(n)
    for f in byg[e['game']]:
      if f is e or classic: continue
      parts, okd = distinct(e, f)
      out.append(f"vs {f['name']}: " + ' '.join(f'{n} {v:.0f}' for n, v in parts.items()) + ('' if okd else ' (too alike)'))
      if not okd: bad.append('distinct from ' + f['name'])
    if bad: fails += 1
    rows.append((e['group'], e['name'], e['game'], 'original' if classic else ('FAIL: ' + ', '.join(bad) if bad else 'pass'), out))
  if '--md' in sys.argv:
    with open(sys.argv[sys.argv.index('--md')+1], 'w') as fh:
      fh.write(MD_HEAD)
      for g, n, k, v, o in rows: fh.write(f"## {g} · {n} · {k}: {v}\n\n" + '; '.join(o) + '\n\n')
  for g, n, k, v, o in rows:
    print(f'{g:6} {n:22} {k:6} {v}')
    if '-v' in sys.argv: print('   ', '; '.join(o))
  print('themes failing:', fails); sys.exit(1 if fails else 0)
MD_HEAD = """# Theme readability report

Generated by `tools/check_themes.py` (WCAG contrast ratios; CIEDE2000 colour differences ΔE, also under simulated
protanopia, deuteranopia and tritanopia, Machado 2009, full severity). The original look of each region is reported
but exempt. Every rule below is hard (a new theme must pass it) unless marked advisory.

| rule | target | why |
|---|---|---|
| label | white text on its `lab` halo ≥ 4.5:1 | names stay legible on any fill |
| land~named | unnamed vs named ΔE ≥ 20 (≥ 12 under each deficiency) | named and still-to-name places never look alike |
| named~named | ΔE ≥ 15 (deficiencies ≥ 7, advisory: borders always separate neighbours) | |
| named~sea | ΔE ≥ 15 (≥ 10 under each deficiency) | coastal places and islets don't melt into the water |
| named~surrounding | ΔE ≥ 15 (≥ 10 under each deficiency) | a named place never looks like unplayable land |
| blink sel~selb | the two blink colours ΔE ≥ 30 | the selected place is obvious |
| blink comfort | the two blink colours ΔE ≤ 65 | no harsh white/black flashing over large areas |
| selected~land | one blink colour ΔE ≥ 30 from the land | |
| outline~land | selection outline ΔE ≥ 25 from the land | |
| outline~named | ΔE ≥ 25 (≥ 12 under each deficiency) | a selected place never looks named |
| outline~sea, blink A~sea, blink B~sea | ΔE ≥ 25 / 25 / 20 against all three sea shades | the outline at a coast, and tiny-place markers on water, stay visible |
| blink A/B~named | each blink fill ΔE ≥ 25 from every named colour | a selected place never looks named in either phase of the blink |
| marker frame selected~unselected | the selected tiny-place marker's frame (`sel2`) ΔE ≥ 20 from the cream frame of the others | tiny countries and islands show which one is selected |
| outline~blink B | the outline ΔE ≥ 20 from the second blink fill | the selected place keeps an edge in both phases, never a flat patch that looks named |
| blink A/B~surrounding | each blink fill ΔE ≥ 15 from the surrounding land | a blinking place never looks like unplayable land |
| shown~land, shown~named | “Show me” colour ΔE ≥ 10 from land, ≥ 15 from named | |
| sea~land | every sea shade ΔE ≥ 20 from the land | |
| surrounding~land, surrounding~sea | ΔE ≥ 10 | context land (incl. Antarctica on the globes) reads as its own thing |
| playable~other land | the fill of a place to name vs every other land colour on its map (every kind of surrounding feature: parks, cemeteries, airports, the city round the districts, the land outside), normal and under protanopia and deuteranopia: ΔE ≥ 20 / 15 where the places are small islands in other land (historic districts), ≥ 10 / 7 elsewhere | a park, cemetery or the city round a district never passes for a place to name, for any player |
| scene coast water~land | water the scene recolours next to the coast (ice, poster bands, mist) ΔE ≥ 15 from land | the coastline doesn't grow into the water |
| scene water~land | other recoloured water ΔE ≥ 10 from land | |
| scene shapes~land, ~outline | suns, lanterns, rain, aurora ΔE ≥ 20 from land, ≥ 15 from the selection outline | nothing drawn on the water looks like an island or a selection |
| scene lights~outline | small lights ΔE ≥ 12 from the selection outline | |
| scene skyline~land, ~outline | skyline silhouettes (`sky`) ΔE ≥ 10 from land, ≥ 12 from the outline | |
| scene boats~named, ~outline, ~blink | boats (`boat`) ΔE ≥ 8 from every named colour, ≥ 12 from the outline, ≥ 8 from both blink fills | a boat never looks like a named or selected place |
| scene on surrounding~named, ~outline, ~land | shapes on the surrounding land (`ctx`: pines, lying snow) ΔE ≥ 15 from named, ≥ 15 from the outline, ≥ 10 from land | |
| scene fliers~outline | birds (`fly`) ΔE ≥ 12 from the outline | they cross a selected place too |
| scene glow over playable land (`glow …`) | a scene `veil` (light over the places to be named, screen-blended, `cols().veil`): alpha cap ≤ .25; every fill under the glow at half and full cap vs the fills with and without glow: land~named ≥ 20 (≥ 12 under each deficiency), named~named ≥ 15, named~sea and coast water under the glow (capped like the land) ≥ 15 (≥ 10), outline~named ≥ 25 (≥ 12), outline~land ≥ 25, one blink fill ≥ 30 from glowing land, blink fills ≥ 20 from glowing named, sea~land ≥ 20, shown~land ≥ 10, shown~named ≥ 15, surrounding~named ≥ 15 (≥ 10), surrounding~land ≥ 10, borders ≥ 1.3:1; a dotted 1-px line (`line`, every other pixel) may reach `line` alpha if `line / 2` ≤ the land cap and each dot is ΔE ≥ 15 from the outline and both blink fills | the aurora may cross countries without making a country look named, unnamed, selected or like the sea; the selected place itself is never veiled |
| scene colours declared | every theme scene returns a non-empty `cols()` | nothing a scene draws escapes the rules above |
| border | ≥ 1.3:1 against every fill | |
| UI | text 4.5:1 on panels, headings 3:1, button text 4.5:1 | |
| subway kinds | boroughs light (luminance ≥ 0.78); parks and cemeteries ΔE ≥ 8 and airports ≥ 5 from the boroughs; the land outside the city ≥ 15 from the boroughs and ≥ 12 from parks and cemeteries; outside, parks, cemeteries and airports ≥ 10 from every water shade; every water shade ≥ 12 from every MTA line colour. The kind and line colours are read from the map's data (`maps/nysub.js`), with the theme's `kc` laid over them | the city's edge reads by colour; New Jersey never reads as a park; the lines stay visible on the bridges |
| distinct | against every other theme of the same game, at least two of sea / land / surrounding land / named colours (mean closest-pair) differ by ΔE ≥ 12, and one of them is what fills the screen in play (neighborhoods: land or named; historic districts: surrounding land; others: sea, land or named). The subway map keeps the MTA's light land in every theme, so there its water must differ by ΔE ≥ 15 | themes look clearly different in play, not just on the home screen |

"""
if __name__ == '__main__': main()
