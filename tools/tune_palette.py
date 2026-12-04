"""Nudges a hand-picked named-place palette (and the selection outline) toward the readability targets of
check_themes.py while staying close to the original hues (each colour may move at most ~ΔE 22).
Usage: python3 tools/tune_palette.py <group> <theme> [iterations] [game]   -> prints the tuned sol/sel2 to paste into themes.js"""
import json, random, sys, subprocess, os
sys.path.insert(0, os.path.dirname(__file__))
from check_themes import de, sim, MODES, BIOME, data  # noqa
g, tid = sys.argv[1], sys.argv[2]
es = [e for e in data if e['group'] == g and e['theme'] == tid]
if len(sys.argv) > 4: es = [e for e in es if e['game'] == sys.argv[4]] + [e for e in es if e['game'] != sys.argv[4]]
th = es[0]['th']; lands = []
es = [e for e in es if e['th']['sol'] == th['sol'] and e['th']['sel2'] == th['sel2']]   # games sharing this palette
for e in es: lands += BIOME if (e['game'] == 'world' and not e['th'].get('flat')) else [e['th']['land']]
sel = th['sel']; orig = [list(c) for c in th['sol']] + [list(th['sel2'])]
def score(P):
  S, o = P[:6], P[6]; s = 9
  for m in MODES:
    t1, t2, t3 = (20, 15, 15) if m == 'normal' else (12, 7, 8)
    s = min(s, min(de(sim(l, m), sim(c, m)) for l in lands for c in S) / t1)
    s = min(s, min(de(sim(S[i], m), sim(S[j], m)) for i in range(6) for j in range(i+1, 6)) / t2)
    s = min(s, min(de(sim(o, m), sim(c, m)) for c in S) / t3)
  s = min(s, de(sel, o) / 30)
  return s - .002 * sum(de(a, b) for a, b in zip(P, orig))
random.seed(1); P = [c[:] for c in orig]; best = score(P)
for it in range(int(sys.argv[3]) if len(sys.argv) > 3 else 2500):
  Q = [c[:] for c in P]; i = random.randrange(7)
  Q[i] = [min(255, max(0, v + random.randint(-14, 14))) for v in Q[i]]
  if de(Q[i], orig[i]) > 22: continue
  sc = score(Q)
  if sc > best: best, P = sc, Q
print(json.dumps({'sol': P[:6], 'sel2': P[6], 'score': round(best, 3)}))
