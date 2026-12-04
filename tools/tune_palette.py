"""Nudges a theme's named colours and selection colours toward every hard rule of check_themes.py, staying close
to the hand-picked colours (each may move at most ΔE `--max` from where it started; the selection colours twice that).
Usage: python3 tools/tune_palette.py <group> <theme> <game[,game2]> [iterations] [--fields sol,sel,sel2,selb] [--max 22]
(several games: values they share, e.g. a theme's `all`, are tuned for all of them at once)
Prints the tuned values to paste into web/js/themes.js (into `all`, or `per[game]` if only that map uses them)."""
import json, random, sys, os, copy
sys.path.insert(0, os.path.dirname(__file__))
from check_themes import de, data, score, checks  # noqa
args = [a for a in sys.argv[1:] if not a.startswith('--')]
opt = lambda n, d: sys.argv[sys.argv.index(n) + 1] if n in sys.argv else d
g, tid, games = args[0], args[1], args[2].split(','); its = int(args[3]) if len(args) > 3 else 4000
fields = opt('--fields', 'sol,sel2,selb').split(','); mx = float(opt('--max', '22'))
E0 = [next(e for e in data if e['group'] == g and e['theme'] == tid and e['game'] == k) for k in games]
for e in E0:
  if 'selb' in fields and 'selb' not in e['th']: e['th']['selb'] = list(e['th']['sel2'])
e0 = E0[0]
def get(e):
  out = []
  for f in fields: out += [list(c) for c in e['th'][f]] if f == 'sol' else [list(e['th'][f])]
  return out
def put(e, P):
  e = copy.deepcopy(e); i = 0
  for f in fields:
    if f == 'sol': e['th']['sol'] = P[i:i+6]; i += 6
    else: e['th'][f] = P[i]; i += 1
  return e
orig = get(e0); lim = [mx if (j < 6 and 'sol' in fields) else mx * 2 for j in range(len(orig))]
def sc(P): return min(score(put(e, P)) for e in E0) - .001 * sum(de(a, b) for a, b in zip(P, orig))
random.seed(int(opt('--seed', '1'))); P = [c[:] for c in orig]; best = sc(P)
for it in range(its):
  Q = [c[:] for c in P]; i = random.randrange(len(Q)); st = 18 if it < its * .6 else 6
  Q[i] = [min(255, max(0, v + random.randint(-st, st))) for v in Q[i]]
  if de(Q[i], orig[i]) > lim[i]: continue
  s = sc(Q)
  if s > best: best, P = s, Q
e1 = put(e0, P); print(json.dumps({f: e1['th'][f] for f in fields}), 'score', round(min(score(put(e, P)) for e in E0), 3))
for e in E0: print('  ' + e['game'] + ' still below target:', ', '.join(f'{n} {v:.1f}' for n, v, need, hard, up in checks(put(e, P)) if hard and (v > need if up else v < need)) or 'none')
