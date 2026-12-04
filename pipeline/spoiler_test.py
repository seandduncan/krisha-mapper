"""No game gives away another game's answers (the cross-game spoiler rule, web/js/app.js "spoiler guard").

For every game, with no progress at all, the test opens its home screen, Play (at the home view and aimed at a
spread of its places, zoomed in), the "named" panel's group names, Learn (labels, a few place cards: kicker and fact rows, and the A-Z place list),
and the done bar (this game finished, the others not). It records every text drawn on the label canvas and the text
of those cards, and fails if any of it is an accepted answer (a name or an alternative, normalised) of another game
that is not finished:
  - map labels: against every other game (a surrounding place is named only once each game it answers is done);
  - card texts (kicker, fact rows, group names, the place list): against the games of the same family (FAMILY in app.js).
Names of the game's own places are allowed where that game shows them (Learn, the done bar, named places).
Then, for each sibling pair, it finishes one game and checks that the other's map now names its places (the guard
lifts once that game is done: the states on the capitals map after US States).
Needs Playwright with Chromium. Usage: python3 pipeline/spoiler_test.py [game,game,...|all] [phone|desk|both]
Exit code 1 if anything fails.
"""
import asyncio, json, os, re, sys, unicodedata
from playwright.async_api import async_playwright

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web')
ALL = ['world', 'usa', 'usc', 'ny', 'nyc', 'nysub', 'nyhd', 'phi', 'php', 'mnl', 'bag']
FAMILY = {k: ['usa', 'usc', 'ny', 'nyc', 'nysub', 'nyhd'] for k in ['usa', 'usc', 'ny', 'nyc', 'nysub', 'nyhd']}
FAMILY.update({k: ['phi', 'php', 'mnl', 'bag'] for k in ['phi', 'php', 'mnl', 'bag']}); FAMILY['world'] = ['world']
DEV = {'phone': dict(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True),
       'desk': dict(viewport={'width': 1440, 'height': 900})}
games = sys.argv[1].split(',') if len(sys.argv) > 1 and sys.argv[1] != 'all' else ALL
devs = ['phone', 'desk'] if len(sys.argv) > 2 and sys.argv[2] == 'both' else [sys.argv[2] if len(sys.argv) > 2 else 'desk']

def raw(t): return re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFD', str(t)).encode('ascii', 'ignore').decode().lower().replace('&', 'and'))
def parts(t): return [p for p in re.split(r'\s*[,/()·–:]\s*|\s+-\s+', str(t)) if p.strip()]

HOOK = """(() => { window.__lbl = new Set(); const P2 = CanvasRenderingContext2D.prototype, f = P2.fillText;
  P2.fillText = function (t, ...a) { if (this.canvas && this.canvas.id === 'lbl' && window.__lbl) window.__lbl.add(String(t)); return f.call(this, t, ...a) } })()"""
STILL = "async () => { let a = '', n = 0; for (let k = 0; k < 60 && (n < 3 || k < 5); k++) { await new Promise(r => requestAnimationFrame(() => setTimeout(r, 30))); const b = JSON.stringify(__kmDbg().v); n = b === a ? n + 1 : 0; a = b } }"
IDLE = "!document.querySelector('#card').classList.contains('busy')"
CARD = """() => { const t = q => { const e = document.querySelector(q); return e ? e.innerText || e.textContent || '' : '' };
  return [t('#wkick'), ...[...document.querySelectorAll('#wfacts td, #wfacts th')].map(e => e.textContent)].filter(Boolean) }"""

async def answers(pg):
  """game -> {raw name or alternative}"""
  return await pg.evaluate("""() => { const A = window.KM_ANSWERS || [], o = {}; for (const [k, idx] of Object.entries(window.KM_ANSWERS_IN || {})) o[k] = idx.map(i => A[i]); return o }""")

async def run(p, g, dev, fails, done_others=()):
  b = await p.chromium.launch(); ctx = await b.new_context(**DEV[dev]); pg = await ctx.new_page(); errs = []
  pg.on('pageerror', lambda e: errs.append(str(e)))
  await pg.route('**/*', lambda r: r.continue_() if r.request.url.startswith('file:') else r.abort())
  prog = {k: {'s': [], 'r': [], 't': 1, 'done': True} for k in done_others}
  await ctx.add_init_script("if(!sessionStorage.getItem('s')){localStorage.setItem('km:save',JSON.stringify({tip:true,hello:true,cur:%s,prog:%s}));sessionStorage.setItem('s','1')}" % (json.dumps(g), json.dumps(prog)))
  await ctx.add_init_script(HOOK)
  await pg.goto('file://' + os.path.abspath(ROOT) + '/index.html?dbg', timeout=120000)
  await pg.wait_for_function("window.__kmDbg && __kmDbg() && " + IDLE, timeout=90000)
  A = await answers(pg); own = {raw(n) for n in A.get(g, [])}
  other_map = {}; other_fam = {}
  for k, ns in A.items():
    if k == g or k in done_others: continue
    for n in ns:
      other_map.setdefault(raw(n), k)
      if k in FAMILY[g]: other_fam.setdefault(raw(n), k)
  seen = {}
  async def labels(phase):
    await pg.evaluate("() => { window.__lbl = new Set(); __kmSet({}) }"); await pg.evaluate(STILL); await pg.wait_for_timeout(120)
    for t in await pg.evaluate("[...window.__lbl]"): seen.setdefault(('label', t), phase)
  def texts(phase, ts):
    for t in ts: seen.setdefault(('card', t), phase)
  await pg.evaluate(STILL); await labels('home')
  await pg.click('#cplay'); await pg.wait_for_timeout(700); await pg.evaluate(STILL); await labels('play')
  # the "named" panel: its group names (By borough, By island group ...)
  texts('play groups panel', await pg.evaluate("() => { const b = document.querySelector('#lprog'); if (b) b.click(); return new Promise(r => setTimeout(() => { const t = [...document.querySelectorAll('#gpanel .gname')].map(e => e.textContent).filter(Boolean); if (b) b.click(); r(t) }, 300)) }"))
  ids = await pg.evaluate("__kmIds()")
  pick = [ids[i * len(ids) // 6][0] for i in range(6)] if ids else []
  for z in (3, 7):
    for i in pick:
      if await pg.evaluate("([i, z]) => __kmAim(i, z)", [i, z]): await labels(f'play aimed z{z}')
  # Learn
  await pg.evaluate("__kmLearn(false)"); await pg.wait_for_timeout(500); await labels('learn')
  for i in pick[:4]:
    if await pg.evaluate("([i, z]) => __kmAim(i, z)", [i, 4]): await labels('learn aimed')
    name = dict(ids)[i]; await pg.evaluate("n => __kmOpen(n)", name); await pg.wait_for_timeout(400)
    texts(f'learn card {name}', await pg.evaluate(CARD)); await pg.evaluate("() => document.querySelector('#wclose').click()"); await pg.wait_for_timeout(150)
  smalls = await pg.evaluate("""() => { const b = [...document.querySelectorAll('button')].find(x => /find a place|places/i.test(x.textContent) && x.offsetParent); if (b) b.click(); return new Promise(r => setTimeout(() => r([...document.querySelectorAll('#plist .prow small')].map(e => e.textContent).filter(Boolean)), 300)) }""")
  texts('learn place list', smalls)
  # the done bar: this game finished
  await pg.evaluate("() => { for (const id of ['places', 'wiki']) { const e = document.querySelector('#' + id); if (e) e.classList.add('hide') } }")
  await pg.evaluate("__kmLearn(true)"); await pg.wait_for_timeout(500); await labels('done bar')
  for i in pick[:3]:
    if await pg.evaluate("([i, z]) => __kmAim(i, z)", [i, 4]): await labels('done aimed')
  await b.close()
  if errs: fails.append(f'{g} {dev}: page errors {errs[:2]}')
  bad = []
  for (kind, t), phase in seen.items():
    if raw(t) in own: continue   # a place of this game, by its own name ("Upper West Side/Central Park West", a historic district)
    for part in [t] + parts(t):
      r = raw(part)
      if not r or (kind == 'label' and r in own) or (kind == 'card' and r in own): continue
      hit = (other_map if kind == 'label' else other_fam).get(r)
      if hit: bad.append(f'{phase}: {kind} "{t}" is an answer of {hit}'); break
  return bad, seen

async def main():
  fails = []
  async with async_playwright() as p:
    for dev in devs:
      for g in games:
        bad, seen = await run(p, g, dev, fails)
        nl = sum(1 for k in seen if k[0] == 'label'); print(f'{g:6} {dev:5} {"FAIL" if bad else "ok  "} ({nl} label texts, {len(seen) - nl} card texts)')
        for x in bad[:8]: print('   ', x)
        fails += [f'{g} {dev}: {x}' for x in bad]
      # the guard lifts once the other game is finished: the capitals map names the states after US States
      for a, bk, probe in [('usc', 'usa', 'Texas'), ('php', 'phi', None)]:
        if a not in games: continue
        bad, seen = await run(p, a, dev, fails, done_others=(bk,))
        if probe:
          ok = ('label', probe) in seen; print(f'{a:6} {dev:5} {"ok  " if ok else "FAIL"} names "{probe}" once {bk} is done')
          if not ok: fails.append(f'{a} {dev}: "{probe}" not named after {bk} is done')
  print('\nPASS' if not fails else f'\nFAIL ({len(fails)})')
  sys.exit(1 if fails else 0)

asyncio.run(main())
