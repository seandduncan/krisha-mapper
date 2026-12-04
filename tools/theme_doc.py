"""Writes the palette tables of docs/themes.md (between the <!-- palettes --> markers) from web/js/themes.js."""
import json, os, re, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); DOC = os.path.join(HERE, '..', 'docs', 'themes.md')
data = json.loads(subprocess.check_output(['node', os.path.join(HERE, 'dump_themes.js')]))
h = lambda c: '#%02x%02x%02x' % tuple(int(round(v)) for v in c)
out = []
for e in data:
  t = e['th']; arts = t.get('arts') or {}
  out.append(f"**{e['name']}** · `{e['game']}`" + (" (original palette)" if e['theme'] == 'classic' else '') + '\n')
  out.append('| part | colours |\n|---|---|')
  out.append(f"| sea (light/mid/dark) | {' '.join(h(c) for c in t['oc'])}{' (not on this map: Baguio has no water)' if e['game'] == 'bag' else ''} |")
  out.append(f"| unnamed land | {h(t['land']) if (e['game'] != 'world' or t.get('flat')) else 'realistic landscape (biomes)'} |")
  out.append(f"| surrounding land | {h(t['ctx'])} |")
  if t.get('kc'): out.append('| subway map: ' + ' / '.join(t['kc']) + ' | ' + ' / '.join(h(c) for c in t['kc'].values()) + ' |')
  out.append(f"| shown with “Show me” | {h(t['rev'])} |")
  out.append(f"| selected (blink / outline) | {h(t['sel'])} ↔ {h(t.get('selb') or t['sel2'])} / {h(t['sel2'])} |")
  out.append(f"| borders | land × {t['bord']} |")
  out.append(f"| named (6) | {' '.join(h(c) for c in t['sol'])} |")
  out.append(f"| label outline (text #ffffff) | {t['lab']} |")
  out.append(f"| UI bg / panel / line / accent / button | {' / '.join(t['css'])} (button text {'#ffffff' if t.get('hw', e['game'] in ('usa','usc','ny','php','mnl','bag')) else '#1a0705'}) |")
  if t.get('sp'): out.append(f"| space / atmosphere | {' '.join(h(c) for c in t['sp'])} / {' '.join(h(c) for c in t['rim'])} |")
  out.append(f"| scene (web/js/art.js) | {', '.join(f'`{v}`' for v in sorted(set(arts.values()))) if arts else 'the game’s own'} |\n")
s = open(DOC).read()
s = re.sub(r'<!-- palettes -->.*<!-- /palettes -->', '<!-- palettes -->\n' + '\n'.join(out) + '\n<!-- /palettes -->', s, flags=re.S)
open(DOC, 'w').write(s)
