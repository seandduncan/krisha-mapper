"""layout: the interface at every viewport (docs/visual_testing.md 6.3).

States: browse, play, selected (keyboard up on touch), named, zoomed (overview shown), dialogs, safe (simulated
notch and home-indicator insets on touch viewports). Checks: inside, overlap, clipped, targets, safe, stage,
visible (the selected place stays in view above the keyboard), dialogs. One row per check and state."""
import random
import imgdiff
from scenarios import TH
from suites import cid, tags, outline, inter

LAYOUT_JS = """(() => {
  const vis = e => { if (!e) return false; const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0 || (e.checkVisibility ? !e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : e.closest('.hide'))) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 };
  const R = e => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] };
  const out = { vw: innerWidth, vh: innerHeight, items: [], clipped: [], small: [], ctrls: [] };
  const names = ['header.bar', '#back', '#listbtn', '#gear', '#pause', '#hthm', '#lname', '#lprog', '#ltime', '#card', '#cplay', '#clearn', '#crestart', '#prev', '#next', '#prevcap', '#nextcap', '#sheet', '#ask', '#guess', '#gb', '#findbtn', '#peek', '.zoom', '#zin', '#zout', '#zfit', '#mini', '#dock.kb-on #kbd', '#toast.show', '#gpanel', '#donebar', '#dfind', '#dnext'];
  for (const n of names) { const e = document.querySelector(n); if (vis(e)) out.items.push([n, R(e)]) }
  const scope = document.querySelector('.over:not(.hide)') || document.querySelector('#main');
  for (const e of scope.querySelectorAll('button, b, p, label, h2, h3, span, small, td, th, summary, a')) { if (!vis(e) || !e.textContent.trim()) continue; if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
    const s = getComputedStyle(e); if ((s.overflow !== 'visible' || s.textOverflow === 'ellipsis' || s.overflowX === 'hidden') && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight * 1.5 + 4) && s.overflowY !== 'auto' && s.overflowY !== 'scroll')
      out.clipped.push([e.id || (e.className && String(e.className)) || e.tagName, e.textContent.trim().slice(0, 40), R(e)]) }
  if (matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window) for (const e of scope.querySelectorAll('button')) { if (!vis(e) || e.classList.contains('key') || e.classList.contains('link')) continue; const r = e.getBoundingClientRect(); if (r.width < 44 || r.height < 44) out.small.push([e.id || String(e.className), Math.round(r.width), Math.round(r.height), R(e)]) }
  for (const e of scope.querySelectorAll('button, input, a, #lname, #lprog, #ltime')) { if (vis(e) && !e.closest('#kbd') && !e.closest('#glist') && !e.closest('#plist') && !e.closest('.wnav')) out.ctrls.push([e.id || String(e.className) || e.tagName, R(e)]) }
  return out })()"""
NO_OVERLAP = [('.zoom', '#sheet'), ('.zoom', '#mini'), ('.zoom', 'header.bar'), ('#mini', 'header.bar'), ('#mini', '#sheet'), ('#card', 'header.bar'), ('#prev', '#card'), ('#next', '#card'),
              ('#lname', '#gear'), ('#lname', '#back'), ('#lname', '#pause'), ('#lname', '#listbtn'), ('#lprog', '#gear'), ('#ltime', '#gear'), ('#ltime', '#pause'), ('#guess', '#gb'), ('#findbtn', '#peek'),
              ('#prevcap', '#nextcap'), ('#toast.show', 'header.bar'), ('#hthm', '#gear'), ('#lname', '#hthm'), ('#zin', '#dock.kb-on #kbd'), ('.zoom', '#dock.kb-on #kbd')]
DIALOGS = [('settings', 'browse', 'settings'), ('games', 'browse', 'games'), ('tip', 'browse', 'tip'), ('hello', 'browse', 'hello'), ('paused', 'play', 'pause'), ('win', 'play', 'win'),
           ('places', 'learn', 'places'), ('wiki', 'learn', 'card:0')]
INSETS = {'portrait': {'top': 47, 'bottom': 34, 'left': 0, 'right': 0}, 'landscape': {'top': 0, 'bottom': 21, 'left': 44, 'right': 44}}


async def run(C, job):
    if job['game'] == '_hdr': return await header(C, job)
    states = job.get('states') or C.cfg.get('layout_states') or ['browse', 'play']
    for state in states:
        if state == 'safe': continue          # done inside browse and play on touch viewports
        if state == 'dialogs':
            if job['game'] not in ('world', 'nyc', 'bag') and C.cfg.get('dialog_states'): continue
            await dialogs(C, job); continue
        mode = 'browse' if state == 'browse' else 'play'
        g = await C.S.game(job['game'], job['vp'], mode=mode, theme=job.get('theme'))
        try:
            if state == 'zoomed':
                await g.pg.click('#zin'); await g.pg.wait_for_timeout(350); await g.pg.click('#zin'); await g.pg.wait_for_timeout(600)
            if state == 'selected':
                if g.kt: await g.ev("KM_TEST.select(0)")
                else: await g.pg.click('#findbtn')
                await g.pg.wait_for_timeout(500)
            if state == 'named' and g.kt: await g.ev("KM_TEST.solve(.4)"); await g.pg.wait_for_timeout(300)
            await audit(C, job, g, state)
            if state == 'selected' and g.kt: await visible(C, job, g)
            if state in ('browse', 'play') and g.is_touch and 'safe' in states:
                await safe(C, job, g, state)
        finally: await g.close()


async def audit(C, job, g, state, dialog=None):
    L = await g.ev(LAYOUT_JS); it = {n: r for n, r in L['items']}; probs = {'inside': [], 'overlap': [], 'clipped': [], 'targets': [], 'stage': []}; warns = {'targets': []}
    kb = '#dock.kb-on #kbd' in it
    for n, r in it.items():
        if n == '#dock.kb-on #kbd' and not kb: continue
        if r[0] < -1 or r[1] < -1 or r[2] > L['vw'] + 1 or r[3] > L['vh'] + 1: probs['inside'].append(f'{n} leaves the window {r}')
    for a, b in NO_OVERLAP:
        if a in it and b in it and inter(it[a], it[b], 1): probs['overlap'].append(f'{a} overlaps {b}')
    probs['clipped'] = [f'text cut off: {c[0]} "{c[1]}"' for c in L['clipped']]
    for s in L['small']:
        (probs if min(s[1], s[2]) < TH['target_min'] else warns)['targets'].append(f'touch target {s[0]} is {s[1]}x{s[2]} px')
    if state in ('play', 'selected', 'named', 'zoomed') and 'header.bar' in it and '#sheet' in it:
        top = it['header.bar'][3]; bot = it['#sheet'][1]; frac = (bot - top) / L['vh']; land = L['vw'] > L['vh']
        need = TH['stage_frac_land'] if land and not kb else TH['stage_frac']
        if frac < need: probs['stage'].append(f'the map above the answer panel is {frac:.0%} of the window height (< {need:.0%})')
    shot = None
    for ch in ('inside', 'overlap', 'clipped', 'targets', 'stage'):
        if ch == 'targets' and not g.is_touch: continue
        if ch == 'stage' and state not in ('play', 'selected', 'named', 'zoomed'): continue
        p, w = probs[ch], warns.get(ch, [])
        st = 'fail' if p else 'warn' if w else 'pass'
        ims = []
        if st != 'pass':
            if shot is None:
                path = C.rep.path(f'layout.{job["game"]}.{job["vp"]}.{state}{"." + dialog if dialog else ""}.png'); await g.shot(path); shot = imgdiff.load(path)
            dsf = shot.shape[1] / L['vw']
            bx = [r for n, r in it.items() if any(n in x for x in p + w)] + [c[2] for c in L['clipped']] + ([s[3] for s in L['small']] if ch == 'targets' else [])
            name = cid('layout', ch, job, state + ('.' + dialog if dialog else ''))
            ims = [C.rep.img(name, outline(shot, [[v * dsf for v in b] for b in bx]), 1)]
        C.rep.add(cid('layout', ch, job, state + ('.' + dialog if dialog else '')), 'layout', st, '; '.join(sorted(set(p + w)))[:400], metrics={'problems': len(p), 'warnings': len(w)}, images=ims, **tags(job, state=state))


async def visible(C, job, g):
    """after selecting any of 10 seeded places, the place (or its marker) is in the visible map area"""
    req = await g.ev("KM_TEST.req()"); pick = random.Random(11).sample(req, min(10, len(req))); hidden = []
    for r in pick:
        await g.ev("n => { KM_TEST.select(n); KM_TEST.focus(n) }", r['name']); await g.settle(); await g.pg.wait_for_timeout(300)
        ok = await g.ev("""([i, id]) => { const u = KM_TEST.ui(), s = document.querySelector('#pc')._s, top = u.header ? u.header[3] : 0, bot = Math.min(u.sheet ? u.sheet[1] : innerHeight, u.kbd ? u.kbd[1] : innerHeight);
            const m = KM_TEST.marks().find(m => m.id === id); const inside = (x, y) => { const [X, Y] = KM_TEST.toPage(x, y); return X >= 0 && X <= innerWidth && Y >= top && Y <= bot };
            if (m && inside(m.x, m.y)) return true; let n = 0; for (let k = 0; k < s.ids.length; k++) if (s.ids[k] === i && inside(k % s.W + .5, (k / s.W | 0) + .5)) n++; return n > 0 }""", [r['i'], r['id']])
        if not ok: hidden.append(r['name'])
    C.rep.add(cid('layout', 'visible', job, 'selected'), 'layout', 'fail' if hidden else 'pass', f'{len(hidden)} of {len(pick)} selected places not in the visible map area: ' + ', '.join(hidden[:8]) if hidden else '', metrics={'places': len(pick)}, **tags(job, state='selected'))


async def safe(C, job, g, state):
    """simulated safe-area insets (notch, home indicator): no control inside an inset"""
    L0 = await g.ev("[innerWidth, innerHeight]"); land = L0[0] > L0[1]; ins = INSETS['landscape' if land else 'portrait']
    try: await g.cdp.send('Emulation.setSafeAreaInsetsOverride', {'insets': ins})
    except Exception as e:
        return C.rep.add(cid('layout', 'safe', job, state), 'layout', 'skip', 'this browser cannot simulate safe-area insets: ' + str(e)[:80], **tags(job, state=state))
    await g.pg.wait_for_timeout(400); await g.frames(3)
    L = await g.ev(LAYOUT_JS); W, H = L['vw'], L['vh']
    bands = {'top': [0, 0, W, ins['top']], 'bottom': [0, H - ins['bottom'], W, H], 'left': [0, 0, ins['left'], H], 'right': [W - ins['right'], 0, W, H]}
    bad = sorted({f'{n} in the {b} inset' for n, r in L['ctrls'] for b, br in bands.items() if br[2] > br[0] and br[3] > br[1] and inter(r, br, 0)})
    try: await g.cdp.send('Emulation.setSafeAreaInsetsOverride', {'insets': {'top': 0, 'bottom': 0, 'left': 0, 'right': 0}})
    except Exception: pass
    C.rep.add(cid('layout', 'safe', job, state), 'layout', 'fail' if bad else 'pass', '; '.join(bad)[:400], metrics={'insets': ins}, **tags(job, state=state))


async def dialogs(C, job):
    """each dialog fits the window, its close control is inside it, and its content scrolls if it is taller"""
    for over, mode, what in DIALOGS:
        g = await C.S.game(job['game'], job['vp'], mode=mode, theme=job.get('theme'))
        try:
            if not g.kt:
                C.rep.add(cid('layout', 'dialog', job, 'dialogs.' + over), 'layout', 'skip', 'needs the ?test hook', **tags(job, state='dialogs')); continue
            await g.ev("w => KM_TEST.open(w)", what); await g.pg.wait_for_timeout(1200 if what == 'win' else 400)
            if what == 'win': await g.pg.wait_for_timeout(1200)
            r = await g.ev("""id => { const o = document.getElementById(id); if (!o || o.classList.contains('hide')) return null; const c = o.querySelector('.card') || o; const r = c.getBoundingClientRect(), cs = getComputedStyle(c);
                const cl = o.querySelector('.close, [id$=close], #presume, #hellook, #tipok, #whome, #wlook'); const q = cl ? cl.getBoundingClientRect() : null;
                return { card: [r.left, r.top, r.right, r.bottom], sh: c.scrollHeight, ch: c.clientHeight, ov: cs.overflowY, close: q ? [q.left, q.top, q.right, q.bottom] : null, vw: innerWidth, vh: innerHeight } }""", over)
            probs = []
            if r is None: probs.append(f'#{over} did not open')
            else:
                c = r['card']
                if c[0] < -1 or c[1] < -1 or c[2] > r['vw'] + 1 or c[3] > r['vh'] + 1: probs.append(f'#{over} does not fit the window {[round(v) for v in c]}')
                if r['close'] is None: probs.append(f'#{over} has no close control')
                else:
                    q = r['close']
                    if q[0] < -1 or q[1] < -1 or q[2] > r['vw'] + 1 or q[3] > r['vh'] + 1: probs.append(f'the close control of #{over} is outside the window')
                if r['sh'] > r['ch'] + 2 and r['ov'] not in ('auto', 'scroll'): probs.append(f'#{over} content is taller than the dialog and does not scroll')
            C.rep.add(cid('layout', 'dialog', job, 'dialogs.' + over), 'layout', 'fail' if probs else 'pass', '; '.join(probs), **tags(job, state='dialogs'))
            if r is not None: await audit(C, job, g, 'dialogs', over)
        finally: await g.close()


# the header at nine window sizes (folded in from the themes branch's hdr3.py): phones upright and on their side,
# and a computer. Games with a long title, a globe, and the one game without themes.
HDR_SIZES = [(320, 568), (360, 640), (375, 667), (390, 844), (568, 320), (640, 360), (667, 375), (844, 390), (1280, 800)]
HDR_GAMES = ['nyhd', 'usc', 'world', 'bag']
HDR_JS = """() => { const r = q => { const e = document.querySelector(q); if (!e || !e.offsetParent) return null; return e.getBoundingClientRect() };
  const t = r('#main .ttl'), h = r('#hthm'), z = r('#zin'), hb = document.querySelector('#main .bar').getBoundingClientRect(), lb = document.querySelector('#lname');
  let zhit = null; if (z) { const e = document.elementFromPoint((z.left + z.right) / 2, (z.top + z.bottom) / 2); zhit = e && e.id }
  const K = window.KM_THEMES, key = __kmDbg().key, grp = K && K.groupOf(key), n = grp && K.GROUPS[grp] ? K.GROUPS[grp].themes.length : 0;
  return { hthm: !!h, themes: n, overlap: !!(t && h && t.right > h.left + 1), titleCut: lb && lb.offsetParent ? lb.scrollWidth > lb.clientWidth + 1 : false,
    zin: z ? [Math.round(z.top), Math.round(hb.bottom)] : null, zinOk: !z || (z.top >= hb.bottom && zhit === 'zin') } }"""


async def header(C, job):
    """the theme button fits the header beside the title (no overlap, title not cut) on the home screen, in play and in
    Learn; it shows wherever the region has themes (in play only on phones wider than 360 px); the zoom-in button is
    never under the header. One row per size, all four games and three screens in it."""
    for w, h in [tuple(job['size'])] if job.get('size') else HDR_SIZES:     # run.py plans one job per size
        touch = w < 1000; probs = []
        for game in HDR_GAMES:
            g = await C.S.game(game, (w, h, touch, 2), mode='browse')
            try:
                for st in ('home', 'play', 'learn'):
                    if st == 'play': await g.pg.click('#cplay'); await g.pg.wait_for_timeout(900)
                    if st == 'learn': await g.pg.click('#back'); await g.pg.wait_for_timeout(900); await g.pg.click('#clearn'); await g.pg.wait_for_timeout(900)
                    r = await g.ev(HDR_JS); want = r['themes'] > 1 and (st != 'play' or w > 360)
                    if r['overlap']: probs.append(f'{game} {st}: the theme button overlaps the title')
                    if r['titleCut']: probs.append(f'{game} {st}: the title is cut off')
                    if not r['zinOk']: probs.append(f'{game} {st}: the zoom-in button is under the header {r["zin"]}')
                    if r['hthm'] != want: probs.append(f'{game} {st}: theme button {"shown" if r["hthm"] else "missing"}')
                probs += [f'{game}: {e}' for e in await g.errs()]
            finally: await g.close()
        C.rep.add(f'layout.header.{w}x{h}', 'layout', 'fail' if probs else 'pass', '; '.join(probs)[:500], metrics={'games': HDR_GAMES}, game='_hdr', viewport=f'{w}x{h}')
