"""flows: gameplay and the interface around it, scripted with real input and the real clock (docs/visual_testing.md 6.8).
Folded in from the ad-hoc scripts that found the bugs they test (e2e, kb, kh, touch, confirm, facts, find, clip, gp,
hover, erase, bagtest, kbnav). Each flow is one row: flows.<flow>.<game>.<theme>.<viewport>.

'_ui' jobs run the interface flows on a small game (Metro Manila: 17 places); per-game jobs run Learn and its cards."""
import json, os, re
import kmh
from suites import cid, tags

UI_GAME = 'mnl'


async def ok(C, job, flow, probs, game=None, **m):
    j = dict(job, game=game or job['game'])
    if 'skipped' in m and not probs: return C.rep.add(cid('flows', flow, j), 'flows', 'skip', m['skipped'], **tags(j))
    C.rep.add(cid('flows', flow, j), 'flows', 'fail' if probs else 'pass', '; '.join(probs)[:500], metrics=m, **tags(j))


async def vis(g, sel):
    return await g.ev("s => { const e = document.querySelector(s); if (!e || !e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 }", sel)


async def text(g, sel): return (await g.ev("s => { const e = document.querySelector(s); return e ? e.textContent : '' }", sel)) or ''


async def saved(g): return await g.ev("JSON.parse(localStorage.getItem('km:save') || '{}')")


async def wait_card(g):
    await g.pg.wait_for_function("!document.querySelector('#card').classList.contains('busy')", timeout=20000); await g.pg.wait_for_timeout(250)


async def run(C, job):
    if job['game'] == '_ui':
        flows = [first_run, play_loop, spelling, pause, finish, backup, settings, keyboard, groups]
        if job['vp'] == 'desktop': flows += [carousel, games_list, hover, themes]
        else: flows += [wobble_tap, touch_keys, touch_ghost]
        for fl in flows:
            try: await fl(C, dict(job, game=UI_GAME))
            except Exception as e:
                C.rep.add(cid('flows', fl.__name__, dict(job, game=UI_GAME)), 'flows', 'fail', 'the flow broke: ' + repr(e)[:300], **tags(dict(job, game=UI_GAME)))
    elif job.get('learn'):
        await learn(C, job)
        if job['game'] in kmh.SCENES:
            try: await plaza(C, job)
            except Exception as e: C.rep.add(cid('flows', 'plaza', job), 'flows', 'fail', 'the flow broke: ' + repr(e)[:300], **tags(job))
            try: await flag_modes(C, job)
            except Exception as e: C.rep.add(cid('flows', 'flag_modes', job), 'flows', 'fail', 'the flow broke: ' + repr(e)[:300], **tags(job))
            try: await flag_finale(C, job)
            except Exception as e: C.rep.add(cid('flows', 'flag_finale', job), 'flows', 'fail', 'the flow broke: ' + repr(e)[:300], **tags(job))
            for v in ('phone', 'desktop'):
                try: await plaza_spoilers(C, dict(job, vp=v))
                except Exception as e: C.rep.add(cid('flows', 'plaza_spoilers', dict(job, vp=v)), 'flows', 'fail', 'the flow broke: ' + repr(e)[:300], **tags(dict(job, vp=v)))
                try: await plaza_board(C, dict(job, vp=v))
                except Exception as e: C.rep.add(cid('flows', 'plaza_board', dict(job, vp=v)), 'flows', 'fail', 'the flow broke: ' + repr(e)[:300], **tags(dict(job, vp=v)))
            try: await plaza_touch(C, dict(job, vp='phone'))
            except Exception as e: C.rep.add(cid('flows', 'plaza_touch', dict(job, vp='phone')), 'flows', 'fail', 'the flow broke: ' + repr(e)[:300], **tags(dict(job, vp='phone')))


async def first_run(C, job):
    g = await C.S.game(job['game'], job['vp'], mode='browse', fresh=True, lazy=False); p = []
    try:
        await g.pg.wait_for_timeout(500)
        if not await vis(g, '#hello'): p.append('the welcome note did not show on the first start')
        else: await g.pg.click('#hellook'); await g.pg.wait_for_timeout(300)
        await g.pg.click('#cplay'); await g.pg.wait_for_timeout(700)
        if not await vis(g, '#tip'): p.append('"How to play" did not show on the first game')
        else: await g.pg.click('#tipok'); await g.pg.wait_for_timeout(600)
        await g.pg.reload(); await g.pg.wait_for_function("window.__kmDbg && __kmDbg() && !document.querySelector('#pmsg').textContent"); await g.pg.wait_for_timeout(800)
        if await vis(g, '#hello'): p.append('the welcome note showed again after a reload')
        await g.pg.click('#cplay'); await g.pg.wait_for_timeout(700)
        if await vis(g, '#tip'): p.append('"How to play" showed again')
        p += await g.errs()
    finally: await g.close()
    await ok(C, job, 'first_run', p)


async def play_loop(C, job):
    g = await C.S.game(job['game'], job['vp'], lazy=False); p = []
    try:
        await g.pick_one(800)
        s0 = await g.state(); name = s0['sel']
        if not name: p.append('"Find one I missed" selected nothing')
        else:
            if g.is_touch and not s0['kbd']: p.append('the keyboard did not come up on a selection')
            await g.type('Zzzq Wxy'); await g.pg.wait_for_timeout(250)
            cls = await g.ev("[document.querySelector('#guess').className, document.querySelector('#ask').className, document.querySelector('#ask').textContent]")
            if 'stale' not in cls[0]: p.append('a wrong answer is not marked to be replaced')
            if 'bad' not in cls[1] or not cls[2].strip(): p.append(f'no hint after a wrong answer ({cls[2]!r})')
            elif g.kt:   # the hint is the app's own answer to that guess (hint() wording changes with the gameplay rules; never hard-code it)
                want = (await g.ev("([t, n]) => KM_TEST.answers([[t, n]])[0][2]", ['Zzzq Wxy', name]))
                if not want.startswith('no: ') or want[4:].strip() != cls[2].strip(): p.append(f'the hint after a wrong answer is {cls[2]!r}, the answer check says {want!r}')
            await g.type('Q', enter=False); v = await g.ev("document.querySelector('#guess').value")
            if v.upper() != 'Q': p.append(f'typing after a wrong answer did not start fresh ({v!r})')
            await g.ev("document.querySelector('#guess').value=''")
            await g.type(name); await g.pg.wait_for_timeout(700)
            s1 = await g.state(); prog = await text(g, '#lprog')
            if s1['solved'] != s0['solved'] + 1: p.append(f'the right answer "{name}" was not accepted')
            if not prog.startswith(f'{s0["solved"] + 1} /'): p.append(f'the counter shows {prog!r}')
            if not s1['sel'] or s1['sel'] == name: p.append('auto-next did not select the next place')
            if g.kt:
                px = await g.ev("""n => { const P = KM_TEST, s = document.querySelector('#pc')._s, r = P.req().find(x => x.name === n), d = s.ctx.getImageData(0, 0, s.W, s.H).data, pal = P.palette(); let hit = 0, all = 0;
                    for (let k = 0; k < s.ids.length; k++) if (s.ids[k] === r.i) { all++; if (pal.sol.some(c => Math.abs(d[k*4]-c[0]) < 3 && Math.abs(d[k*4+1]-c[1]) < 3 && Math.abs(d[k*4+2]-c[2]) < 3)) hit++ } return [hit, all] }""", name)
                if px[1] and px[0] < px[1] * .3: p.append(f'the named place is not painted in a named colour ({px[0]} of {px[1]} px)')
        p += await g.errs()
    finally: await g.close()
    await ok(C, job, 'play_loop', p)


def typos(n):
    import unicodedata
    n = ''.join(c for c in unicodedata.normalize('NFD', n) if not unicodedata.combining(c)); out = []
    if len(n) > 4: out.append(n[0] + n[2] + n[1] + n[3:])
    if len(n) > 5: out.append(n[:3] + n[4:])
    out.append(n + n[-1])
    return out


async def spelling(C, job):
    """spelling help: a near miss asks to confirm, the question expires, a second Guess while it shows accepts"""
    g = await C.S.game(job['game'], job['vp'], lazy=False); p = []
    try:
        await g.pick_one(800); name = (await g.state())['sel']
        typo = None
        if g.kt:
            res = await g.ev("p => KM_TEST.answers(p)", [[t, name] for t in typos(name)])
            typo = next((r[0] for r in res if r[2] == 'typo'), None)
        if not typo:
            return await ok(C, job, 'spelling', [], skipped=f'no near miss of {name} counts as a typo')
        await g.type(typo); await g.pg.wait_for_timeout(300)
        a = await g.ev("document.querySelector('#ask').innerHTML")
        if '<s>' not in a: p.append(f'a near miss ({typo!r}) did not ask to confirm: {a[:80]!r}')
        await g.pg.wait_for_timeout(6400)
        a2 = await g.ev("document.querySelector('#ask').innerHTML")
        if '<s>' in a2: p.append('the confirm question did not expire after 6 s')
        n0 = (await g.state())['solved']
        await g.type('', enter=True); await g.pg.wait_for_timeout(300)
        if (await g.state())['solved'] != n0: p.append('Guess after the question expired accepted the near miss without asking again')
        await g.type('', enter=True); await g.pg.wait_for_timeout(400)
        if (await g.state())['solved'] != n0 + 1: p.append('a second Guess while the question showed did not accept')
        p += await g.errs()
    finally: await g.close()
    await ok(C, job, 'spelling', p)


async def pause(C, job):
    g = await C.S.game(job['game'], job['vp'], lazy=False); p = []
    try:
        if g.kt: await g.ev("KM_TEST.solve(2)")
        await g.pg.wait_for_timeout(2100)
        await g.pg.click('#pause'); await g.pg.wait_for_timeout(300); t1 = await text(g, '#ltime')   # read once paused: a second may tick before the tap lands
        if not await vis(g, '#paused'): p.append('the pause screen did not open')
        await g.pg.wait_for_timeout(2100); t2 = await text(g, '#ltime')
        if t1 != t2: p.append(f'the timer ran while paused ({t1} -> {t2})')
        await g.pg.click('#presume'); await g.pg.wait_for_timeout(2200); t3 = await text(g, '#ltime')
        if await vis(g, '#paused'): p.append('Resume did not close the pause screen')
        if t3 == t2: p.append('the timer did not continue after Resume')
        await g.pg.click('#pause'); await g.pg.wait_for_timeout(300); await g.pg.click('#prestart'); await g.pg.wait_for_timeout(200)
        if not (await text(g, '#lprog')).startswith('2 /') and g.kt: p.append('one tap on "Start this map over" already erased the map')
        await g.pg.click('#prestart'); await g.pg.wait_for_timeout(400)
        if not (await text(g, '#lprog')).startswith('0 /'): p.append(f'two taps on "Start this map over" did not erase it ({await text(g, "#lprog")})')
        p += await g.errs()
    finally: await g.close()
    await ok(C, job, 'pause', p)


async def open_settings(g):
    await g.pg.click('#gear'); await g.pg.wait_for_timeout(350)


async def close_settings(g):
    await g.pg.click('#sclose'); await g.pg.wait_for_timeout(300)


async def finish(C, job):
    """developer "almost finish", name the last place: win dialog, time, next game, "see my map" """
    g = await C.S.game(job['game'], job['vp'], mode='browse', lazy=False); p = []
    try:
        await open_settings(g)
        for _ in range(7): await g.pg.click('#ver')
        await g.pg.wait_for_timeout(200)
        if not await vis(g, '#devbox'): p.append('7 taps on the version did not show the developer options')
        await g.pg.click('#dsolve'); await g.pg.wait_for_timeout(400)
        if await vis(g, '#settings'): await close_settings(g)
        await g.pg.click('#cplay'); await g.pg.wait_for_timeout(700)
        await g.pick_one(900); name = (await g.state())['sel']
        await g.type(name or 'x'); await g.pg.wait_for_timeout(2200)
        if not await vis(g, '#win'): p.append('naming the last place did not show the win dialog')
        else:
            if not re.match(r'^\d+:\d\d', (await text(g, '#wtime')).strip()): p.append(f'the win dialog shows no time ({await text(g, "#wtime")!r})')
            if 'Next' not in await text(g, '#wkids'): p.append('the win dialog offers no next game')
            await g.pg.click('#wlook'); await g.pg.wait_for_timeout(900)
            if not await vis(g, '#donebar'): p.append('"See my map" did not show the finished map')
        sv = await saved(g)
        if not (sv.get('prog', {}).get(job['game'], {}).get('done') and sv.get('best', {}).get(job['game'])): p.append('the finished map and its best time were not saved')
        p += await g.errs()
    finally: await g.close()
    await ok(C, job, 'finish', p)


async def backup(C, job):
    """export gives valid JSON; erase needs the phrase; import of the export restores progress"""
    g = await C.S.game(job['game'], job['vp'], mode='browse', save={'prog': {job['game']: {'s': [], 'r': [], 't': 1234}}}, lazy=False); p = []
    try:
        await g.pg.click('#cplay'); await g.pg.wait_for_timeout(500)
        if g.kt: await g.ev("KM_TEST.solve(3)")
        await g.pg.click('#back'); await g.pg.wait_for_timeout(700)
        await open_settings(g)
        async with g.pg.expect_download() as d: await g.pg.click('#sexport')
        path = await (await d.value).path()
        try: data = json.load(open(path)); got = len(data['save']['prog'][job['game']]['s'])
        except Exception as e: data = None; got = 0; p.append(f'the export is not valid JSON with the progress ({e})')
        if data is not None and g.kt and got != 3: p.append(f'the export holds {got} named places, not 3')
        await g.pg.click('#sreset'); await g.pg.wait_for_timeout(300)
        await g.pg.fill('#etext', 'delete'); dis = await g.ev("document.querySelector('#ego').disabled")
        if not dis: p.append('erase is possible without the phrase')
        await g.pg.fill('#etext', 'yes, delete all my data'); await g.pg.wait_for_timeout(100); await g.pg.click('#ego'); await g.pg.wait_for_timeout(500)
        if (await saved(g)).get('prog', {}).get(job['game'], {}).get('s'): p.append('erase with the phrase did not erase the progress')
        if data is not None:
            if await vis(g, '#settings') is False: await open_settings(g)
            await g.pg.set_input_files('#sfile', path); await g.pg.wait_for_timeout(500)
            if not await vis(g, '#import'): p.append('choosing a backup file did not open the import dialog')
            else:
                await g.pg.click('#igo'); await g.pg.wait_for_timeout(500)
                n = len((await saved(g)).get('prog', {}).get(job['game'], {}).get('s', []))
                if n != got: p.append(f'import restored {n} named places, not {got}')
        p += await g.errs()
    finally: await g.close()
    await ok(C, job, 'backup', p)


async def settings(C, job):
    """each toggle changes its saved value and survives a reload; sound sub-toggles follow the master; themes switch"""
    g = await C.S.game(job['game'], job['vp'], mode='browse', lazy=False); p = []
    try:
        await open_settings(g)
        keys = {'sspell': 'spell', 'stimer': 'timer', 'sauto': 'auto'}
        before = {k: await g.ev("id => document.querySelector('#' + id).checked", k) for k in keys}
        for k in keys: await g.pg.click(f'label:has(#{k})'); await g.pg.wait_for_timeout(120)
        await g.pg.wait_for_timeout(700); sv = await saved(g)
        for k, f in keys.items():
            if sv.get(f, True) == before[k]: p.append(f'turning {k} {"off" if before[k] else "on"} was not saved')
        await g.pg.click('#sounds summary'); await g.pg.wait_for_timeout(200)
        await g.pg.click('label:has(#ssound)'); await g.pg.wait_for_timeout(300)
        sub = await g.ev("[...document.querySelectorAll('[data-sfx]')].map(b => b.checked)")
        if any(sub): p.append('sound effects still on after the master sound switch was turned off')
        if await g.ev("!!document.querySelector('#thlist .thopt')"):
            t0 = (await g.state()).get('theme'); await g.pg.click('#thlist .thopt:nth-child(2)'); await g.pg.wait_for_timeout(300)
            if (await g.state()).get('theme') == t0: p.append('choosing a theme in Settings did not switch it')
        await g.pg.wait_for_timeout(600)
        await g.pg.reload(); await g.pg.wait_for_function("window.__kmDbg && __kmDbg() && !document.querySelector('#pmsg').textContent"); await g.pg.wait_for_timeout(600)
        await open_settings(g)
        for k in keys:
            if await g.ev("id => document.querySelector('#' + id).checked", k) == before[k]: p.append(f'{k} did not survive a reload')
        p += await g.errs()
    finally: await g.close()
    await ok(C, job, 'settings', p)


async def keyboard(C, job):
    g = await C.S.game(job['game'], job['vp'], lazy=False); p = []
    try:
        if not g.is_touch:   # computer keyboard (kbnav, e2e)
            v0 = await g.view(); await g.pg.keyboard.press('ArrowLeft'); await g.pg.wait_for_timeout(500)
            if await g.view() == v0: p.append('an arrow key did not move the map')
            await g.pg.keyboard.press('a'); await g.pg.wait_for_timeout(200)
            if 'first' not in (await text(g, '#ask')): p.append('typing with nothing selected does not ask to pick a place first')
            await g.pg.keyboard.press('Escape'); await g.pg.wait_for_timeout(300)
            if not await vis(g, '#paused'): p.append('Escape does not pause')
            await g.pg.keyboard.press('Escape'); await g.pg.wait_for_timeout(300)
            if await vis(g, '#paused'): p.append('a second Escape does not resume')
            await g.pick_one(700); await g.pg.keyboard.type('ab'); v = await g.ev("document.querySelector('#guess').value")
            if v.lower() != 'ab': p.append(f'typing did not reach the answer box ({v!r})')
        else:                # on-screen keyboard (kb, kh)
            await g.pick_one(800)
            if not (await g.state())['kbd']: p.append('the on-screen keyboard did not come up')
            await g.type('AB', enter=False); v = await g.ev("document.querySelector('#guess').value")
            if v.lower() != 'ab': p.append(f'the on-screen keys did not type ({v!r})')
            if g.kt:
                cover = await g.ev("""() => { const st = KM_TEST.state(), r = KM_TEST.req().find(x => x.name === st.sel), s = document.querySelector('#pc')._s, u = KM_TEST.ui(); let n = 0, vis = 0;
                    for (let k = 0; k < s.ids.length; k++) if (s.ids[k] === r.i) { n++; const [, y] = KM_TEST.toPage(k % s.W, k / s.W | 0); if (y < (u.kbd ? Math.min(u.kbd[1], u.sheet[1]) : u.sheet[1])) vis++ }
                    const m = KM_TEST.marks().find(m => m.id === r.id); return n ? vis > 0 : !!m }""")
                if not cover: p.append('the keyboard covers the selected place')
            await g.ev("(()=>{const b=document.querySelector('.khide');for(const t of ['pointerdown','pointerup'])b.dispatchEvent(new PointerEvent(t,{bubbles:true}))})()"); await g.pg.wait_for_timeout(400)
            if (await g.state())['kbd']: p.append('the hide key did not put the keyboard away')
        p += await g.errs()
    finally: await g.close()
    await ok(C, job, 'keyboard', p)


# ---------- the on-screen keyboard under real multi-touch (docs/keyboard.md, "Diagnosis") ----------
KJS = """k => { const b = [...document.querySelectorAll('#kbd .key')].find(b => b.dataset.k === k && b.offsetParent);
  if (!b) return null; const c = (b.querySelector('.cap') || b).getBoundingClientRect(); return [c.left + c.width / 2, c.top + c.height / 2, c.top, c.width] }"""


async def touch_keys(C, job):
    """the pixel keyboard the way a thumb uses it (CDP touch points with their own ids, so two fingers can overlap):
    every key of fast typing registers once; rolling two-thumb typing keeps the held key lit; taps in the gaps beside
    A and L type them; a finger that slides to the next key types that one; held delete repeats until it lifts; the
    key preview sits above the finger and inside the screen; a slide on the keys never hides them; shift and the 123
    layer work as on an iPhone; and typing never re-lays out the map (no observed size change, LAY kept, no scene
    re-placement, the view unchanged)."""
    g = await C.S.game(job['game'], job['vp'], lazy=False); p = []; m = {}
    try:
        if not g.is_touch: return await ok(C, job, 'touch_keys', [], skipped='no on-screen keyboard on this viewport')
        async def T(typ, pts): await g.cdp.send('Input.dispatchTouchEvent', {'type': typ, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in pts]})
        async def tap(k, hold=25):
            c = await g.ev(KJS, k)
            if not c: p.append(f'no visible key {k!r}'); return False
            await T('touchStart', [(0, c[:2])]); await g.pg.wait_for_timeout(hold); await T('touchEnd', [(0, c[:2])]); await g.pg.wait_for_timeout(15); return True
        val = lambda: g.ev("document.querySelector('#guess').value")
        clear = lambda v='': g.ev("v => { const g = document.querySelector('#guess'); g.value = v; g.classList.remove('stale') }", v)
        await g.pick_one(800)
        if not (await g.state())['kbd']: return await ok(C, job, 'touch_keys', ['the keyboard did not come up'])
        # 1. fast single-finger typing, and no relayout while typing
        await clear()
        await g.ev("""(() => { const w = window.__kbw = { sizes: 0, lay: KM_TEST && __KM_IN().lay(), place: window.KM_SCENE ? KM_SCENE.stats.place : -1, view: JSON.stringify(__kmDbg().v) };
          w.ro = new ResizeObserver(en => { if (w.armed) w.sizes += en.length }); for (const q of ['#stage', 'header.bar', '#sheet', '#donebar', '#kbd', '.zoom', '#lbl', '#mini']) { const e = document.querySelector(q); if (e) w.ro.observe(e) }
          setTimeout(() => { w.armed = true }, 50) })()""")
        await g.pg.wait_for_timeout(120)
        word = 'MAKATI CITY'
        for ch in word: await tap(' ' if ch == ' ' else ch, 20)
        await g.pg.wait_for_timeout(300)
        v = await val()
        if v.upper() != word: p.append(f'fast typing lost or doubled keys: typed {v!r} for {word!r}')
        w = await g.ev("""(() => { const w = window.__kbw; w.ro.disconnect(); return { sizes: w.sizes, lay: __KM_IN().lay() === w.lay, place: (window.KM_SCENE ? KM_SCENE.stats.place : -1) - w.place, view: JSON.stringify(__kmDbg().v) === w.view } })()""")
        m['relayout'] = w
        if w['sizes'] or not w['lay'] or w['place'] or not w['view']: p.append(f'typing re-laid out the map ({w})')
        # 2. rolling two-thumb typing: every finger lands before the previous one lifts
        await clear(); word = 'PASIG'; act = {}; lit = []
        for i, ch in enumerate(word):
            c = await g.ev(KJS, ch); act[i] = tuple(c[:2]); await T('touchStart', list(act.items()))
            if i: await T('touchEnd', [(i - 1, act.pop(i - 1))])
            lit.append(await g.ev("k => { const b = [...document.querySelectorAll('#kbd .key.down')].map(b => b.dataset.k); return b.length === 1 && b[0] === k && !document.querySelector('#kpop').classList.contains('hide') }", ch))
            await g.pg.wait_for_timeout(20)
        await T('touchEnd', [(len(word) - 1, act.pop(len(word) - 1))]); await g.pg.wait_for_timeout(100)
        v = await val()
        if v.upper() != word: p.append(f'rolling two-thumb typing typed {v!r} for {word!r}')
        if not all(lit): p.append(f'a key still held lost its pressed look or preview when the other finger lifted ({lit.count(False)} of {len(word)})')
        # 3. taps in the gaps beside A and L (the iPhone types them)
        r = await g.ev("(() => { const k = document.querySelector('#kbd').getBoundingClientRect(), a = document.querySelector('.key[data-k=A] .cap').getBoundingClientRect(), l = document.querySelector('.key[data-k=L] .cap').getBoundingClientRect(); return [k.left + 3, a.top + a.height / 2, k.right - 3, l.top + l.height / 2] })()")
        for k, pt in (('A', r[:2]), ('L', r[2:])):
            await clear(); await T('touchStart', [(0, pt)]); await T('touchEnd', [(0, pt)]); await g.pg.wait_for_timeout(60)
            v = await val()
            if v.upper() != k: p.append(f'a tap in the gap beside {k} typed {v!r}')
        # 4. slide to correct: lands on Q, slides to W, lifts: W
        await clear(); q, w_ = await g.ev(KJS, 'Q'), await g.ev(KJS, 'W')
        await T('touchStart', [(0, q[:2])]); await T('touchMove', [(0, ((q[0] + w_[0]) / 2, q[1]))]); await T('touchMove', [(0, w_[:2])]); await T('touchEnd', [(0, w_[:2])]); await g.pg.wait_for_timeout(60)
        v = await val()
        if v.upper() != 'W': p.append(f'a finger that slid from Q to W typed {v!r}')
        # 5. the key preview: above the finger, centred on the key, inside the screen (Q is at the edge)
        for k in ('G', 'Q'):
            c = await g.ev(KJS, k); await T('touchStart', [(0, c[:2])]); await g.pg.wait_for_timeout(40)
            kp = await g.ev("(() => { const e = document.querySelector('#kpop'); if (e.classList.contains('hide')) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom, e.textContent] })()")
            await T('touchEnd', [(0, c[:2])]); await g.pg.wait_for_timeout(40)
            if not kp: p.append(f'no key preview while {k} is held'); continue
            if kp[4].upper() != k: p.append(f'the preview of {k} shows {kp[4]!r}')
            if kp[3] > c[2] + c[3] * .4 or kp[1] < 0: p.append(f'the preview of {k} is not above the key ({[round(x) for x in kp[:4]]}, key top {round(c[2])})')
            if kp[0] < 0 or kp[2] > await g.ev("innerWidth"): p.append(f'the preview of {k} runs off the screen ({round(kp[0])} to {round(kp[2])})')
            if k == 'G' and abs((kp[0] + kp[2]) / 2 - c[0]) > 2: p.append('the preview of G is not centred on its key')
        # 6. shift: auto capital at the start, a tap on shift for one capital, a double tap for caps lock
        await clear(); await tap('⌫')   # the box was emptied behind the app's back: a key press repaints shift
        if not await g.ev(KJS, '⇧'): p.append('no shift key')
        else:
            if not await g.ev("document.querySelector('#kbd').classList.contains('caps')"): p.append('shift is not on at the start of the answer')
            await tap('A'); await tap('B'); await tap('⇧'); await tap('C'); await tap('D'); await tap('⇧', 10); await tap('⇧', 10); await tap('E'); await tap('F'); await tap('⇧'); await tap('G')
            v = await val()
            if v != 'AbCdEFg': p.append(f'shift typed {v!r} for "AbCdEFg" (tap: one capital; double tap: caps lock; tap again: off)')
        # 7. the 123 layer: digits and punctuation, back to letters after a space, as on an iPhone
        await clear('Ab')
        if not await g.ev(KJS, '123'): p.append('no 123 key')
        else:
            await tap('123'); ok_ = await tap('-') and await tap('1') and await tap(' ')
            if ok_ and not await g.ev(KJS, 'Q'): p.append('the letters did not come back after a space on the 123 layer')
            v = await val()
            if v != 'Ab-1 ': p.append(f'the 123 layer typed {v!r} for "Ab-1 "')
        # 8. held delete repeats, and stops when it lifts
        await clear('Abcdefghijklmnopqrst'); d = await g.ev(KJS, '⌫')
        await T('touchStart', [(0, d[:2])]); await g.pg.wait_for_timeout(1000); n1 = len(await val())
        await T('touchEnd', [(0, d[:2])]); await g.pg.wait_for_timeout(400); n2 = len(await val())
        m['delete'] = [n1, n2]
        if n1 > 15: p.append(f'held delete did not repeat (20 letters, {n1} left after 1 s)')
        if n2 != n1: p.append(f'delete went on after the finger lifted ({n1} -> {n2})')
        # 9. a slide that starts on the keys (here beside A) never hides them; a drag down on the answer panel does
        await clear(); x, y = r[:2]
        await T('touchStart', [(0, (x, y))])
        for i in range(6): await T('touchMove', [(0, (x, y + 12 * (i + 1)))]); await g.frames(1)
        await T('touchEnd', [(0, (x, y + 72))]); await g.pg.wait_for_timeout(400)
        if not (await g.state())['kbd']: p.append('a slide that started on the keys hid the keyboard')
        else:
            a = await g.ev("(() => { const r = document.querySelector('#ask').getBoundingClientRect(); return [r.left + 20, r.top + r.height / 2] })()")
            await T('touchStart', [(0, a)])
            for i in range(6): await T('touchMove', [(0, (a[0], a[1] + 12 * (i + 1)))]); await g.frames(1)
            await T('touchEnd', [(0, (a[0], a[1] + 72))]); await g.pg.wait_for_timeout(400)
            if (await g.state())['kbd']: p.append('a drag down on the answer panel no longer hides the keyboard')
        p += await g.errs()
    finally: await g.close()
    await ok(C, job, 'touch_keys', p, **m)


async def groups(C, job):
    """the progress counter opens the group panel (continents on the world map)"""
    j = dict(job, game='world'); g = await C.S.game('world', job['vp'], lazy=False); p = []
    try:
        await g.pg.click('#lprog'); await g.pg.wait_for_timeout(400)
        n = await g.ev("document.querySelectorAll('#gpanel .grow2').length")
        if not await vis(g, '#gpanel') or n < 2: p.append(f'the progress panel did not list the groups ({n})')
        await g.pg.click('#lprog'); await g.pg.wait_for_timeout(300)
        if await vis(g, '#gpanel'): p.append('a second tap did not close the panel')
        p += await g.errs()
    finally: await g.close()
    await ok(C, j, 'groups', p)


async def carousel(C, job):
    """the arrows visit every game once and wrap around (e2e)"""
    g = await C.S.game('world', job['vp'], mode='browse', lazy=False); p = []; seen = []
    try:
        n = len(C.info['games'])
        for _ in range(n + 1):
            seen.append(await g.ev("__kmDbg().key")); await g.pg.click('#next'); await wait_card(g)
        if sorted(set(seen[:n])) != sorted(C.info['games']): p.append(f'visited {seen[:n]}')
        if seen[n] != seen[0]: p.append('the carousel did not wrap around to the first game')
        await g.pg.click('#prev'); await wait_card(g)
        if await g.ev("__kmDbg().key") != seen[n]: p.append('the previous arrow did not go back')
        p += await g.errs()
    finally: await g.close()
    await ok(C, dict(job, game='world'), 'carousel', p, visited=seen)


async def games_list(C, job):
    g = await C.S.game('world', job['vp'], mode='browse', lazy=False); p = []
    try:
        await g.pg.click('#listbtn'); await g.pg.wait_for_timeout(400)
        rows = await g.ev("[...document.querySelectorAll('#glist .grow')].map(b => b.dataset.k)")
        if sorted(rows) != sorted(C.info['games']): p.append(f'the games list shows {rows}')
        target = C.info['games'][-1]
        title = await g.ev("k => document.querySelector(`#glist .grow[data-k=${k}] b`).textContent", target)
        word = [w for w in re.findall(r'[A-Za-z]{4,}', title)][-1:] or ['zz']
        await g.pg.fill('#gsearch', word[0].lower()); await g.pg.wait_for_timeout(300)
        rows2 = await g.ev("[...document.querySelectorAll('#glist .grow')].map(b => b.dataset.k)")
        if target not in rows2 or len(rows2) >= len(rows): p.append(f'searching "{word[0]}" did not narrow the list to {target} ({rows2})')
        await g.pg.click(f'#glist .grow[data-k={target}]'); await wait_card(g)
        if await g.ev("__kmDbg().key") != target: p.append('tapping a row did not open that game')
        p += await g.errs()
    finally: await g.close()
    await ok(C, dict(job, game='world'), 'games_list', p)


async def hover(C, job):
    """on a computer: moving the mouse over the map never zooms, and in Learn the place under it is named (hover, find)"""
    g = await C.S.game(job['game'], job['vp'], mode='learn', lazy=False); p = []; seen = set()
    try:
        v0 = await g.view(); geo = await g.geom()
        for fy in (.3, .45, .6):
            for fx in [i / 12 for i in range(2, 11)]:
                await g.pg.mouse.move(geo['x'] + geo['w'] * fx, geo['y'] + geo['h'] * fy); await g.pg.wait_for_timeout(60)
                t = await g.ev("(() => { const e = document.querySelector('#htag'); return e && !e.classList.contains('hide') ? e.textContent : '' })()")
                if t: seen.add(t)
        if await g.view() != v0: p.append('moving the mouse changed the view')
        if not seen: p.append('no name appeared under the mouse in Learn')
        p += await g.errs()
    finally: await g.close()
    await ok(C, job, 'hover', p, names=len(seen))


async def wobble_tap(C, job):
    """a tap whose finger moves a few pixels still counts as a tap (touch)"""
    g = await C.S.game(job['game'], job['vp'], lazy=False); p = []
    try:
        x, y = await g.stage_point(.5, .35)
        await g.touch('touchStart', [(x, y)]); await g.touch('touchMove', [(x + 4, y - 3)]); await g.touch('touchMove', [(x + 8, y - 6)]); await g.touch('touchEnd', [])
        await g.pg.wait_for_timeout(500)
        if not (await g.state())['sel']: p.append('a tap that wobbled 10 px did not select a place')
        p += await g.errs()
    finally: await g.close()
    await ok(C, job, 'wobble_tap', p)


GHOST = """([sel, x, y, primary]) => { const c = document.querySelector(sel); c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 77, pointerType: 'touch', isPrimary: primary, clientX: x, clientY: y, button: 0, buttons: 1 })) }"""


async def touch_ghost(C, job):
    """(owner's report, 2026-12-06) a finger whose lift the page never hears (a half-done swipe back, a long press that
    starts a text selection) must not break touch: afterwards one finger still pans (never zooms) and a pinch still zooms.
    The lost finger is made with a pointerdown that never gets its pointerup"""
    g = await C.S.game(job['game'], job['vp'], lazy=False); p = []
    try:
        home = await g.view()
        for primary in (True, False):
            await g.ev("v => __kmSet(v)", home); await g.frames(2)
            x, y = await g.stage_point(.5, .4)
            await g.ev(GHOST, ['#pc', x - 90, y + 60, primary])
            v0 = await g.view(); await g.touch_drag(x, y, [(-12, 0)] * 8); await g.pg.wait_for_timeout(300); v1 = await g.view()
            z0, z1 = v0.get('z', v0.get('zoom')), v1.get('z', v1.get('zoom'))
            if abs(z1 - z0) > 1e-6: p.append(f'after a lost finger (primary={primary}) one finger zoomed ({z0:.3f} -> {z1:.3f}) instead of panning')
            elif v1 == v0: p.append(f'after a lost finger (primary={primary}) one finger did not pan')
            await g.pinch(x, y, 80, 260); await g.pg.wait_for_timeout(300); v2 = await g.view(); z2 = v2.get('z', v2.get('zoom'))
            if not z2 > z1 * 1.3: p.append(f'after a lost finger (primary={primary}) a pinch did not zoom in ({z1:.3f} -> {z2:.3f})')
        p += await g.errs()
    finally: await g.close()
    await ok(C, job, 'touch_ghost', p)


async def plaza_touch(C, job):
    """the UN plaza on a phone: after a lost finger (see touch_ghost) one finger still pans the street and does not open
    the board; a pinch in on the street makes the flags bigger, a pinch out smaller (the street's zoom), and the scroll
    keeps the pole under the fingers"""
    game = job['game']; g = await C.S.game(game, job['vp'], mode='learn', lazy=False); p = []
    try:
        x, y = await g.stage_point(.5, .5)
        await g.ev(GHOST, ['#plz', x - 90, y + 60, True])
        s0 = await g.ev("KM_PLAZA.state()"); await g.touch_drag(x, y, [(12 if s0['scroll'] > s0['max'] / 2 else -12, 0)] * 8); await g.pg.wait_for_timeout(300); s1 = await g.ev("KM_PLAZA.state()")
        if s1['view'] != 'street': p.append(f'after a lost finger one finger opened the {s1["view"]}')
        elif abs(s1['scroll'] - s0['scroll']) < 20: p.append(f'after a lost finger one finger did not pan the street ({s0["scroll"]:.0f} -> {s1["scroll"]:.0f})')
        if 'fw' not in s1: p.append('the street has no zoom (KM_PLAZA.state().fw)')
        else:
            await g.pinch(x, y, 70, 250); await g.pg.wait_for_timeout(500); s2 = await g.ev("KM_PLAZA.state()")
            if not s2['fw'] > s1['fw']: p.append(f'a pinch in did not make the flags bigger ({s1["fw"]} -> {s2["fw"]})')
            await g.pinch(x, y, 250, 150); await g.pg.wait_for_timeout(500); s3 = await g.ev("KM_PLAZA.state()")
            if s3['view'] != 'street' or not s3['fw'] < s2['fw']: p.append(f'a small pinch out did not make the flags smaller ({s2["fw"]} -> {s3.get("fw")}, {s3["view"]})')
        p += await g.errs()
    finally: await g.close()
    await ok(C, job, 'plaza_touch', p)


async def learn(C, job):
    """Learn: every place named; a tap opens the place's card (name, facts, flag); previous/next walk A-Z; long
    names are not cut off; closing returns to the map; nothing is saved"""
    game = job['game']; g = await C.S.game(game, job['vp'], mode='learn', lazy=False); p = []
    try:
        if not g.kt: return await ok(C, job, 'learn', [], skipped='needs the ?test hook')
        st = await g.state()
        if not st['learn'] or st['solved'] != st['total']: p.append(f'Learn does not show every place named ({st["solved"]}/{st["total"]})')
        # tap the biggest place on screen, once the view is still (Learn may frame the map after it opens)
        a = None
        for _ in range(30):
            await g.pg.wait_for_timeout(100); b = await g.view()
            if b == a: break
            a = b
        if game in kmh.SCENES:   # World Flags: Learn is the plaza with every flag up; tap the flag in the middle of the screen
            vis_ = await g.ev("KM_PLAZA.visible()")
            if not vis_: p.append('Learn shows no raised flag on screen'); tgt = None
            else: f0 = vis_[len(vis_) // 2]; tgt = {'name': f0['name'], 'pt': [f0['x'], f0['y']]}
        else: tgt = await g.ev("""() => { const s = document.querySelector('#pc')._s, n = {}; for (const v of s.ids) if (v >= 0) n[v] = (n[v] || 0) + 1; const req = KM_TEST.req(), ri = new Set(req.map(r => r.i));
            const u = KM_TEST.ui(), bot = u.dock ? u.dock[1] : innerHeight; let best = -1, bn = 0;
            for (const k in n) if (ri.has(+k) && n[k] > bn) { best = +k; bn = n[k] }
            if (best < 0) return null; let sx = 0, sy = 0, c = 0; for (let k = 0; k < s.ids.length; k++) if (s.ids[k] === best) { sx += k % s.W; sy += k / s.W | 0; c++ }
            let bx = 0, by = 0, bd = 1e9; for (let k = 0; k < s.ids.length; k++) if (s.ids[k] === best) { const x = k % s.W, y = k / s.W | 0, d = (x - sx / c) ** 2 + (y - sy / c) ** 2; const [, Y] = KM_TEST.toPage(x, y); if (d < bd && Y < bot - 4) { bd = d; bx = x; by = y } }
            return { name: req.find(r => r.i === best).name, pt: KM_TEST.toPage(bx + .5, by + .5) } }""")
        if not tgt:   # every place is a marker or a station (capitals, subway): open the first card as the place list does
            az0 = (await g.ev("KM_TEST.req()"))[0]['name']; await g.ev("n => KM_TEST.open('card:' + n)", az0); await g.pg.wait_for_timeout(600)
            tgt = {'name': az0}
            if (await text(g, '#wtitle')) != az0: p.append(f'the card of {az0} did not open')
        else:
            await g.tap(*tgt['pt']); await g.pg.wait_for_timeout(900)
            if not await vis(g, '#wiki'): p.append(f'tapping {tgt["name"]} did not open its card')
            elif (await text(g, '#wtitle')) != tgt['name']: p.append(f'the card shows {await text(g, "#wtitle")!r}, not {tgt["name"]!r}')
        facts = await g.ev("KM_TEST.facts()")
        if await vis(g, '#wiki'):
            f = next((x for x in facts if x['name'] == (tgt or {}).get('name')), None)
            if f and f['rows'] and not await vis(g, '#wfacts'): p.append('the card has no fact rows although the place has facts')
            if f and f['flag']:
                await g.pg.wait_for_timeout(400)
                if not await g.ev("(() => { const i = document.querySelector('#wflag'); return !i.classList.contains('hide') && i.naturalWidth > 0 })()"): p.append(f'the flag {f["flag"]} did not load')
            az = sorted(x['name'] for x in facts); i = az.index(await text(g, '#wtitle'))
            for k in range(1, 4):
                await g.pg.click('#wnext'); await g.pg.wait_for_timeout(250)
                if (await text(g, '#wtitle')) != az[(i + k) % len(az)]: p.append('Next does not walk the places A-Z'); break
            await g.pg.click('#wprev'); await g.pg.wait_for_timeout(250)
            if (await text(g, '#wtitle')) != az[(i + 2) % len(az)]: p.append('Previous does not walk back')
            # the longest names: title and neighbour buttons inside the window, not cut off (clip, bagtest)
            for nm in sorted(az, key=len)[-4:]:
                await g.ev("n => KM_TEST.open('card:' + n)", nm); await g.pg.wait_for_timeout(200)
                cut = await g.ev("""() => { const o = []; for (const s of ['#wtitle', '#wprev', '#wnext', '#wkick']) { const e = document.querySelector(s); if (!e || e.closest('.hide')) continue; const r = e.getBoundingClientRect();
                    if (e.scrollWidth > e.clientWidth + 1 || r.left < 0 || r.right > innerWidth || e.scrollHeight > e.clientHeight + 4) o.push(s) } return o }""")
                if cut: p.append(f'card of {nm}: {", ".join(cut)} cut off')
            await g.pg.click('#wclose'); await g.pg.wait_for_timeout(300)
            if await vis(g, '#wiki'): p.append('the close button did not close the card')
        sv = await saved(g)
        if (sv.get('prog', {}).get(game) or {}).get('s'): p.append('Learn saved progress')
        p += await g.errs()
    finally: await g.close()
    await ok(C, job, 'learn', p)


async def plaza(C, job):
    """World Flags: play is on the globe (no plaza over it); a right answer puts a small flag on the country on the globe;
    the UN button flies to the UN and the plaza covers the map (opaque, every pixel alpha 0 or 255, the map asleep under
    it) with that country's flag up on screen; a tap on it opens its card; Globe goes back with the same question; Back
    returns to the card"""
    game = job['game']; g = await C.S.game(game, job['vp'], lazy=False); p = []
    try:
        if await vis(g, '#plz'): p.append('the plaza is up when play starts (play is on the globe)')
        name = (await g.dbg())['sel']
        if not name: p.append('no flag is asked')
        else:
            await g.type(name); await g.pg.wait_for_timeout(1200)
            gf = await g.ev("(document.querySelector('#pc')._s.gflags || []).map(o => o.id)")
            nid = await g.ev("n => KM_TEST.req().find(x => x.name === n).id", name) if g.kt else None
            if nid and nid not in gf: p.append(f'no flag on the globe for {name} after naming it ({gf})')
            asked = (await g.dbg())['sel']
            await open_un(g)
            st = await g.ev("KM_PLAZA.state()")
            if not st or not st['full']: p.append(f'the UN button did not cover the map with the plaza ({st})')
            alpha = await g.ev("(() => { const c = document.querySelector('#plz'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let part = 0, clear = 0; for (let i = 3; i < d.length; i += 4) { if (d[i] && d[i] < 255) part++; if (!d[i]) clear++ } return [part, clear] })()")
            if alpha[0]: p.append(f'{alpha[0]} plaza pixels have partial alpha')
            if alpha[1]: p.append(f'{alpha[1]} plaza pixels are see-through once it has opened')
            vis_ = await g.ev("KM_PLAZA.visible()"); hit = next((v for v in vis_ if v['name'] == name), None)
            if not hit: p.append(f'the flag of {name} is not on screen at the UN ({[v["name"] for v in vis_]})')
            else:
                order = await g.ev("KM_PLAZA.order()"); i = order.index(name)
                if i and order[i - 1] > name and not order[i - 1].startswith('The'): p.append(f'the row is not alphabetical around {name}')
                await g.tap(hit['x'], hit['y']); await g.pg.wait_for_timeout(900)
                if not await vis(g, '#wiki'): p.append(f'tapping the flag of {name} did not open its card')
                elif (await text(g, '#wtitle')) != name: p.append(f'tapping the flag of {name} opened {await text(g, "#wtitle")!r}')
                await g.pg.click('#wclose'); await g.pg.wait_for_timeout(300)
            await g.pg.click('#fun'); await g.pg.wait_for_timeout(3500)
            if await vis(g, '#plz'): p.append('Globe did not take the plaza away')
            if (await g.dbg())['sel'] != asked: p.append('the question changed while at the UN')
            if not await vis(g, '#flagbox'): p.append('the flag asked is not shown again after the UN')
        await g.pg.click('#back'); await g.pg.wait_for_timeout(3200)
        if await vis(g, '#plz'): p.append('the plaza is still up after Back')
        if not await g.ev("document.querySelector('#main').classList.contains('browse')"): p.append('Back did not return to the game card')
        p += await g.errs()
    finally: await g.close()
    await ok(C, job, 'plaza', p)


async def flag_modes(C, job):
    """World Flags' questions: Name the flag shows the real flag file (not pixels) and is typed; Find the flag shows a flag
    and a tap on its country on the globe answers it, into the same count as Name the flag (one total); a wrong tap names
    the country tapped; Lookalikes: a set of similar flags, the answer shows how to tell them apart, and the count does not
    move. A save from before (flagQ 'pick', flagView, progress) carries over: the same countries named, Find the flag"""
    game = job['game']; p = []
    g = await C.S.game(game, job['vp'], lazy=False, save={'flagQ': 'pick', 'flagView': 'un', 'prog': {'flg': {'s': ['KE', 'FR'], 'r': ['TD'], 't': 5000, 'done': False}}})
    try:
        st0 = await g.state()
        if g.kt and st0['solved'] + st0['rev'] != 3: p.append(f'an old save with 3 countries named opens with {st0["solved"] + st0["rev"]}')
        if not await g.ev("document.querySelector('#fbar [data-q=find]').getAttribute('aria-pressed') === 'true'"): p.append("an old save's Find the flag ('pick') does not open in Find the flag")
        if await vis(g, '#plz'): p.append('the plaza is up during play')
        # Find the flag: the flag shown, no answer box; tap the biggest unnamed country on screen (a tiny one is a pixel or two at this zoom)
        if not await vis(g, '#flagbox'): p.append('Find the flag shows no flag')
        if await vis(g, '#guess'): p.append('Find the flag shows the answer box (it is a tap on the globe)')
        if g.kt:
            big = await g.ev("""() => { const s = document.querySelector('#pc')._s, n = {}, st = KM_TEST.state(); for (const v of s.ids) if (v >= 0) n[v] = (n[v] || 0) + 1; let best = null, done = new Set(['KE', 'FR', 'TD']);
                for (const r of KM_TEST.req()) if (n[r.i] && !done.has(r.id) && (!best || n[r.i] > n[best.i])) best = r; return best && best.name }""")
            await g.ev("n => __kmSel(KM_TEST.req().find(x => x.name === n).i)", big); await g.pg.wait_for_timeout(300)
            src = await g.ev("document.querySelector('#flagc').getAttribute('src') || ''")
            if not src.endswith('.svg'): p.append(f'the flag asked is not the flag file itself ({src!r})')
            ctr = """n => { const s = document.querySelector('#pc')._s, r = KM_TEST.req().find(x => x.name === n); if (!r) return null; let c = 0, sx = 0, sy = 0; for (let k = 0; k < s.ids.length; k++) if (s.ids[k] === r.i) { sx += k % s.W; sy += k / s.W | 0; c++ } if (!c) return null; return KM_TEST.toPage(sx / c + .5, sy / c + .5) }"""
            other = await g.ev("""b => { const s = document.querySelector('#pc')._s, n = {}; for (const v of s.ids) if (v >= 0) n[v] = (n[v] || 0) + 1; let best = null; for (const r of KM_TEST.req()) if (n[r.i] && r.name !== b && !['KE','FR','TD'].includes(r.id) && (!best || n[r.i] > n[best.i])) best = r; return best && best.name }""", big)
            pt = await g.ev(ctr, other) if other else None
            if pt:
                await g.tap(*pt); await g.pg.wait_for_timeout(400)
                if other not in await text(g, '#ask'): p.append(f'a wrong tap (on {other}) does not name the country tapped ({await text(g, "#ask")!r})')
                if (await g.state())['solved'] != 2: p.append('a wrong tap counted')
            await g.pg.wait_for_timeout(2600)
            pt = await g.ev(ctr, big)
            if pt:
                await g.tap(*pt); await g.pg.wait_for_timeout(600)
                if (await g.state())['solved'] != 3: p.append(f'a tap on {big} on the globe did not answer its flag')
        # Name the flag: typed, into the same count
        await g.pg.click('#fbar [data-q=flag]'); await g.pg.wait_for_timeout(300)
        if not await vis(g, '#guess'): p.append('Name the flag shows no answer box')
        nm = (await g.dbg())['sel']
        if nm:
            await g.type(nm); await g.pg.wait_for_timeout(500)
            if g.kt and (await g.state())['solved'] != 4: p.append('a typed answer did not add to the same count as Find the flag')
        lp = await text(g, '#lprog')
        if g.kt and not lp.startswith('5 / '): p.append(f'the header count is {lp!r}, not 5 (2 + 1 shown before, 1 found, 1 named)')
        # Lookalikes
        await g.pg.click('#fbar [data-q=look]'); await g.pg.wait_for_timeout(400)
        n = await g.ev("document.querySelectorAll('#fchoices .ftile').length"); ask = await text(g, '#ask')
        if n < 2 or not ask.startswith('Which one is'): p.append(f'Lookalikes shows {n} flags and asks {ask!r}')
        await g.pg.click('#fchoices .ftile:nth-child(1)'); await g.pg.wait_for_timeout(400)
        if not await vis(g, '#fnote') or len(await text(g, '#fnote')) < 20: p.append('Lookalikes does not say how to tell the flags apart after an answer')
        if g.kt and (await g.state())['solved'] != 4: p.append('Lookalikes changed the count')
        sv = await saved(g)
        if sv.get('flagQ') != 'look' or 'flagView' in sv: p.append(f'the save keeps flagQ {sv.get("flagQ")!r} and flagView {sv.get("flagView")!r}')
        p += await g.errs()
    finally: await g.close()
    await ok(C, job, 'flag_modes', p)


async def flag_finale(C, job):
    """World Flags' finale: the last country named, the globe flies to the UN, the plaza opens with every flag up, then the
    win dialog shows over it"""
    game = job['game']; g = await C.S.game(game, job['vp'], lazy=False); p = []
    try:
        if not g.kt: return await ok(C, job, 'flag_finale', [], skipped='needs the ?test hook')
        await g.ev("KM_TEST.finish()")
        try: await g.pg.wait_for_function("!!window.KM_PLAZA && KM_PLAZA.covers()", timeout=15000)
        except Exception: p.append('the plaza did not open when every country was named')
        try: await g.pg.wait_for_function("!document.querySelector('#win').classList.contains('hide')", timeout=8000)
        except Exception: p.append('the win dialog did not show after the finale')
        if g.kt and await g.ev("KM_PLAZA.visible().length") == 0: p.append('no flag is up on screen at the finale')
        p += await g.errs()
    finally: await g.close()
    await ok(C, job, 'flag_finale', p)


async def open_un(g):
    """World Flags: open the UN plaza from play (the collection view, button #fun); older builds play in it already"""
    if await vis(g, '#fun'):
        await g.pg.click('#fun'); await g.pg.wait_for_function("!!window.KM_PLAZA && KM_PLAZA.covers()", timeout=20000); await g.pg.wait_for_timeout(300)


async def plaza_spoilers(C, job):
    """(owner's report, 2026-12-05) the UN board must not give unnamed answers away: pointing at or pressing an unnamed
    country's cell names nothing (the label line says no country's name that is not named yet, above all not the one
    asked); a tap on a bare pole in the street does not ask that pole's flag (its place in the A-Z row would tell the
    answer's initial). A named country's cell does name it"""
    game = job['game']; g = await C.S.game(game, job['vp'], lazy=False); p = []
    try:
        asked = (await g.dbg())['sel']; named = await g.ev("KM_TEST.solve(['Kenya'])") if g.kt else []
        await open_un(g)
        st = await g.ev("KM_PLAZA.state()"); order = await g.ev("KM_PLAZA.order()")
        # the street: a tap on a bare pole
        bare = next((i for i, nm in enumerate(order) if nm != asked and nm not in named and 1 < i), 3)
        await g.ev("i => KM_PLAZA.panTo(i)", bare); await g.pg.wait_for_timeout(200); st = await g.ev("KM_PLAZA.state()")
        pt = await g.ev("i => { const r = document.querySelector('#plz').getBoundingClientRect(), s = KM_PLAZA.state(); return [r.left + (7 + i * 11 - Math.round(s.scroll)) * s.px, r.top + (s.gy - 10) * s.px] }", bare)
        await g.tap(*pt); await g.pg.wait_for_timeout(300)
        if (await g.dbg())['sel'] != asked: p.append(f'a tap on the bare pole of {order[bare]} changed the question to {(await g.dbg())["sel"]!r}: the pole\'s place gives its initial away')
        # the board: point at (or press) unnamed cells, the asked one first
        await g.pg.click('#plzall'); await g.pg.wait_for_timeout(500)
        st = await g.ev("KM_PLAZA.state()"); cells = st['cells'] or []
        unnamed = set(order) - set(named)
        probe = [c for c in cells if c['name'] == asked] + [c for c in cells if c['name'] in unnamed and c['name'] != asked][::37][:5]
        for c in probe:
            if g.is_touch: await g.touch('touchStart', [(c['x'], c['y'])])
            else: await g.pg.mouse.move(c['x'], c['y'])
            await g.pg.wait_for_timeout(120); lbl = await g.ev("[...document.querySelectorAll('#plzlbl > *')].map(e => e.textContent).join(' | ')"); aria = await g.ev("document.querySelector('#plz').getAttribute('aria-label') || ''")
            if g.is_touch: await g.touch('touchCancel', [])
            leak = [nm for nm in unnamed if re.search(r'\b' + re.escape(nm) + r'\b', lbl + ' ' + aria)]
            if leak: p.append(f'pointing at an unnamed cell on the board shows {leak[0]!r}' + (' (the country asked)' if leak[0] == asked else '')); break
        ke = next((c for c in cells if c['name'] == 'Kenya'), None)
        if named and ke:
            if g.is_touch: await g.touch('touchStart', [(ke['x'], ke['y'])])
            else: await g.pg.mouse.move(ke['x'], ke['y'])
            await g.pg.wait_for_timeout(120)
            if 'Kenya' not in await text(g, '#plzlbl'): p.append('pointing at a named country (Kenya) on the board does not name it')
            if g.is_touch: await g.touch('touchCancel', [])
        p += await g.errs()
    finally: await g.close()
    await ok(C, job, 'plaza_spoilers', p)


async def plaza_board(C, job):
    """the UN plaza's roll-call board: the button opens it; all 198 countries fit above the panel (it never scrolls);
    every pixel is alpha 0 or 255; a tap on Kenya's cell takes the street to Kenya's pole, lit; Escape closes the board
    before it leaves the UN or pauses the game; Ctrl+wheel zooms the street out step by step and then opens it on a computer""" 
    game = job['game']; g = await C.S.game(game, job['vp'], lazy=False); p = []
    try:
        await open_un(g)
        await g.pg.click('#plzall'); await g.pg.wait_for_timeout(500)
        st = await g.ev("KM_PLAZA.state()")
        if st['view'] != 'board': p.append('the button did not open the board')
        else:
            b = st['board']
            if b['bh'] > st['vb'] - st['top']: p.append(f'the board needs {b["bh"]} rows, the scene has {st["vb"] - st["top"]}')
            if len(st['cells']) != st['n']: p.append(f'the board shows {len(st["cells"])} of {st["n"]} countries')
            part = await g.ev("(() => { const c = document.querySelector('#plz'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] && d[i] < 255) n++; return n })()")
            if part: p.append(f'{part} board pixels have partial alpha')
            ke = next((c for c in st['cells'] if c['name'] == 'Kenya'), None)
            await g.tap(ke['x'], ke['y']); await g.pg.wait_for_timeout(700)
            st2 = await g.ev("KM_PLAZA.state()"); order = await g.ev("KM_PLAZA.order()"); i = order.index('Kenya')
            x = 7 + i * st2.get('sp', 11) - st2['scroll']
            if st2['view'] != 'street': p.append('a tap on a country did not take the board back to the street')
            if not (0 < x < st2['W']): p.append("Kenya's pole is not on screen after picking it on the board")
            if st2['lit'] != i: p.append("Kenya's pole is not lit after picking it on the board")
        await g.pg.click('#plzall'); await g.pg.wait_for_timeout(400)
        await g.pg.keyboard.press('Escape'); await g.pg.wait_for_timeout(400)
        if (await g.ev("KM_PLAZA.state()"))['view'] != 'street': p.append('Escape did not close the board')
        if await vis(g, '#paused'): p.append('Escape paused the game instead of closing the board first')
        if not g.is_touch:
            r = await g.ev("(() => { const r = document.querySelector('#plz').getBoundingClientRect(); return [r.left + r.width / 2, r.top + 40] })()")
            # Ctrl + wheel zooms the street out a step per notch (2026-12-06), then opens the board past the smallest step
            await g.pg.mouse.move(*r); await g.pg.keyboard.down('Control'); fws = []
            for _ in range(6):
                await g.pg.mouse.wheel(0, 120); await g.pg.wait_for_timeout(150); s_ = await g.ev("KM_PLAZA.state()"); fws.append(s_['fw'] if s_['view'] == 'street' else 'board')
                if s_['view'] == 'board': break
            await g.pg.keyboard.up('Control'); await g.pg.wait_for_timeout(400)
            if (await g.ev("KM_PLAZA.state()"))['view'] != 'board': p.append(f'Ctrl + wheel did not open the board ({fws})')
            elif len(fws) > 1 and any(isinstance(a, int) and isinstance(b, int) and b >= a for a, b in zip(fws, fws[1:])): p.append(f'Ctrl + wheel did not make the flags smaller step by step ({fws})')
        p += await g.errs()
    finally: await g.close()
    await ok(C, job, 'plaza_board', p)


async def themes(C, job):
    """(folded in from the themes branch's themetest.py) theme mechanics on a computer: damaged theme choices dropped,
    the header button (size, tooltip, next theme, toast), the T key only where nothing is typed (home screen, Learn,
    finished map) and Alt+T everywhere (an answer being typed is kept), the Settings list (one tab stop, Enter, arrow
    keys with focus), a tap mid-flight applied on arrival to the new map's region, export and import (applied at
    once), and no theme button on a map without themes"""
    raw = json.dumps({'tip': True, 'hello': True, 'cur': 'nyc', 'theme': {'nyc': 'bogus', 'zz': 'x', 'phi': 'alitaptap', 'ny': 'snow'}})
    g = await C.S.game('nyc', 'desktop', mode='browse', storage=raw, lazy=False); p = []; pg = g.pg
    def ok(name, cond, x=''):
        if not cond: p.append(name + (f' ({x})' if x else ''))
    try:
        if not await g.ev("!!(window.KM_THEMES && window.KM_HOST)"): return await globals()['ok'](C, job, 'themes', [], game='nyc', skipped='no themes in this app')
        await g.pg.wait_for_timeout(600)
        tid = lambda: g.ev("KM_THEMES.current(KM_HOST.key(), KM_HOST.save.theme)")
        sv = lambda: saved(g)
        ids = await g.ev("KM_THEMES.GROUPS[KM_THEMES.groupOf('nyc')].themes.map(t => t.id)")
        th = await g.ev("JSON.stringify(KM_HOST.save.theme)")
        ok('damaged or removed theme choices are dropped, valid ones kept', th == '{"ny":"snow"}', th)
        ok('no theme button in the play zoom column', await g.ev("!document.querySelector('#zthm') && document.querySelectorAll('.zoom button').length === 3"))
        bb = await g.ev("(()=>{const r=document.querySelector('#hthm').getBoundingClientRect(),g=document.querySelector('#gear').getBoundingClientRect();return [r.width,r.height,g.width,g.height]})()")
        ok('the header theme button is the size of the Settings button (44x44)', bb[0] == bb[2] and bb[1] == bb[3] and bb[0] >= 44, str(bb))
        await pg.hover('#hthm'); await pg.wait_for_timeout(250)
        tip = await g.ev("(()=>{const t=document.querySelector('#hthmtip');return t ? [getComputedStyle(t).visibility,t.textContent] : ['', '']})()")
        ok('hovering it shows the theme name and the shortcut', tip[0] == 'visible' and 'Alt+T' in tip[1], str(tip))
        await pg.mouse.move(600, 400)
        t0 = await tid(); await pg.click('#hthm'); await pg.wait_for_timeout(300); t1 = await tid()
        ok('the header button switches to the next theme', t1 == ids[(ids.index(t0) + 1) % len(ids)], f'{t0} -> {t1}')
        name1 = await g.ev("id => KM_THEMES.find('nyc', id).name", t1); toast = await text(g, '#toast')
        ok('a toast names the theme', name1 in toast, toast)
        await pg.keyboard.press('t'); await pg.wait_for_timeout(200); t2 = await tid()
        ok('T on the home screen switches', t2 == ids[(ids.index(t1) + 1) % len(ids)], t2)
        await pg.wait_for_timeout(600); ok('the choice is saved', (await sv()).get('theme', {}).get('nyc', 'classic') == t2)
        await pg.click('#gear'); await pg.wait_for_timeout(300)
        n = await g.ev("document.querySelectorAll('#thlist .thopt').length"); ok('Settings lists the region themes', n == len(ids), str(n))
        ok('the theme list is one tab stop', await g.ev("[...document.querySelectorAll('#thlist .thopt')].filter(b=>b.tabIndex===0).length") == 1)
        last = ids[-1]
        await pg.focus(f'#thlist .thopt[data-id={last}]'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
        ok('a Settings choice applies', await tid() == last and await g.ev("document.querySelector('#thlist [aria-checked=true]').dataset.id") == last)
        ok('focus stays on the chosen theme', await g.ev("document.activeElement && document.activeElement.dataset.id") == last)
        await pg.keyboard.press('ArrowDown'); await pg.wait_for_timeout(200)
        ok('arrow keys move the choice and the focus (and wrap)', await tid() == ids[0] and await g.ev("document.activeElement.dataset.id") == ids[0])
        await pg.keyboard.press('ArrowUp'); await pg.wait_for_timeout(200); ok('ArrowUp goes back', await tid() == last)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        await pg.click('#cplay'); await pg.wait_for_timeout(800)
        await pg.keyboard.press('t'); await pg.wait_for_timeout(300)
        ok('T in play with nothing selected does not switch (it asks for a place)', await tid() == last and 'first' in (await text(g, '#ask')))
        await pg.keyboard.press('Alt+t'); await pg.wait_for_timeout(200); ok('Alt+T in play switches', await tid() == ids[0])
        await g.pick_one(500)
        await pg.keyboard.type('Tt'); v = await g.ev("document.querySelector('#guess').value")
        ok('T while a place is selected types a letter, theme unchanged', v.lower() == 'tt' and await tid() == ids[0], v)
        await pg.keyboard.press('Alt+t'); await pg.wait_for_timeout(200)
        ok('Alt+T switches even while typing, the answer is kept', await tid() == ids[1] and (await g.ev("document.querySelector('#guess').value")).lower() == 'tt')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        if await vis(g, '#paused'): await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        await pg.click('#back'); await pg.wait_for_timeout(800)
        await g.ev("KM_HOST.save.theme={};KM_HOST.retheme()")
        await pg.click('#clearn'); await pg.wait_for_timeout(700); await pg.keyboard.press('t'); await pg.wait_for_timeout(200)
        ok('T in Learn switches', await tid() == ids[1], await tid())
        await pg.click('#back'); await pg.wait_for_timeout(800)
        # no theme change while flying to another game; the tap is applied once on arrival, to the new map's region
        await g.ev("KM_HOST.save.theme={};KM_HOST.retheme()"); before = json.dumps(await g.ev("KM_HOST.save.theme"))
        await pg.click('#next'); await pg.wait_for_timeout(30); await pg.click('#hthm', force=True); await pg.wait_for_timeout(60)
        mid = json.dumps(await g.ev("KM_HOST.save.theme")); busy = await g.ev("KM_HOST.busy ? KM_HOST.busy() : false")
        ok('a tap on the theme button mid-flight changes nothing while flying', not busy or mid == before, mid)
        await wait_card(g); await pg.wait_for_timeout(600)
        aft = await g.ev("({t: KM_HOST.save.theme, k: KM_HOST.key(), g: KM_THEMES.groupOf(KM_HOST.key()), n: KM_THEMES.next(KM_HOST.key(), {}, 1)})")
        ok('... and is applied once on arrival, to the new map\'s region', aft['t'] == {aft['g']: aft['n']} or (aft['n'] in (None, 'classic') and not aft['t']), json.dumps(aft))
        await pg.click('#prev'); await wait_card(g)
        # export and import keep the theme, and an import applies it at once
        await g.ev("KM_HOST.save.theme={nyc:'snow',world:'desk'};KM_HOST.persist(true)")
        await pg.click('#gear'); await pg.wait_for_timeout(300)
        async with pg.expect_download() as d: await pg.click('#sexport')
        path = await (await d.value).path(); data = json.load(open(path))
        ok('the export includes the theme', data['save'].get('theme') == {'nyc': 'snow', 'world': 'desk'}, json.dumps(data['save'].get('theme')))
        await g.ev("KM_HOST.save.theme={};KM_HOST.persist(true);KM_HOST.retheme()")
        await pg.set_input_files('#sfile', path); await pg.wait_for_timeout(400); await pg.click('#igo'); await pg.wait_for_timeout(500)
        ok('import restores the theme', (await sv()).get('theme') == {'nyc': 'snow', 'world': 'desk'}, json.dumps((await sv()).get('theme')))
        bg = await g.ev("getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()"); want = await g.ev("KM_THEMES.find('nyc','snow').all.css[0]")
        ok('import applies the theme at once (colours and Settings)', await tid() == 'snow' and bg == want and await g.ev("document.querySelector('#thlist [aria-checked=true]').dataset.id") == 'snow', f'{bg} {want}')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        # a map without themes has no theme button
        lone = await g.ev("KM_TEST.games().filter(k => { const gr = KM_THEMES.groupOf(k); return !gr || !KM_THEMES.GROUPS[gr] || KM_THEMES.GROUPS[gr].themes.length < 2 })")
        if lone:
            await g.ev("KM_HOST.save.theme={};KM_HOST.persist(true)"); await g.ev("k => KM_TEST.browse(k)", lone[0]); await pg.wait_for_timeout(500)
            ok(f'no theme button on a map without themes ({lone[0]})', await g.ev("document.querySelector('#hthm').classList.contains('hide')"))
        p += await g.errs()
    finally: await g.close()
    await globals()['ok'](C, dict(job, game='nyc'), 'themes', p)
