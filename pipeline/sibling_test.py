"""Switching between sibling games (one map, other borders) keeps the view and dissolves only what differs.

Siblings are the games with the same LV `geo` in web/js/app.js (docs/siblings.md): Philippine islands and provinces
(phi, php), US states and capitals (usa, usc). For each pair, on a phone and a computer, in the classic theme and in
a theme both games share, at the home view and zoomed in, the test switches A -> B with the carousel arrow and back,
and checks on every animation frame of both switches that
  1. the pixel wipe of other transitions never shows, and the map is never blank (the old frame dissolves into the new
     one, which is drawn before the dissolve starts);
  2. the view (centre and zoom) after the switch is the view before it;
  3. in a shared theme, the decoration items (KM_SCENE.items: id, kind and, for props and frame props, position) are
     the same before and after, and no sprite pixel was drawn off its surface (KM_SCENE.stats.guard).
With SHOTS=1 it also saves the frames of a slowed-down dissolve (2.4 s) as contact strips in out/siblings/.
Needs Playwright with Chromium. Usage: python3 pipeline/sibling_test.py [phone|desk|both]
Exit code 1 if anything fails.
"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web')
OUT = os.environ.get('SHOTS_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'out', 'siblings')
PAIRS = [('phi', 'php', 'phi', 'parol'), ('usa', 'usc', 'usa', 'july')]   # games, theme group, a theme both share
DEV = {'phone': dict(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True),
       'desk': dict(viewport={'width': 1280, 'height': 800})}

VIEW = "(() => { const v = __kmDbg().v, o = {}; for (const k of ['lam', 'phi', 'zoom', 'z', 'cx', 'cy']) if (k in v) o[k] = v[k]; o.k = (v.s || 0) * (v.z || 0); o.R = v.R || 0; return o })()"
ITEMS = "(() => (KM_SCENE.items || []).map(i => i.kind === 'prop' || i.kind === 'frame' ? [i.id, i.kind, Math.round(i.x), Math.round(i.y)] : [i.id, i.kind]).map(String).filter(s => !s.includes('#')).sort())()"
RECORD = """() => { window.__rec = []; const pc = document.querySelector('#pc'), xf = document.querySelector('#xf');
  const blank = cv => { if (!cv.width) return true; const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, seen = new Set(); for (let i = 0; i < d.length; i += 4 * 7) { if (!d[i + 3]) continue; seen.add(d[i] << 16 | d[i + 1] << 8 | d[i + 2]); if (seen.size > 1) return false } return true };   /* nothing drawn, or one flat colour */
  const st = () => { if (!window.__rec) return; const w = document.querySelector('#wipe'); window.__rec.push({ wipe: !w.classList.contains('hide'), xf: !xf.classList.contains('hide'), blank: blank(pc) }); requestAnimationFrame(st) }; requestAnimationFrame(st) }"""
STILL = "async () => { let a = '', n = 0; for (let k = 0; k < 80 && (n < 4 || k < 6); k++) { await new Promise(r => requestAnimationFrame(() => setTimeout(r, 40))); const b = JSON.stringify(__kmDbg().v); n = b === a ? n + 1 : 0; a = b } }"


def same_view(a, b):
    for k in a:
        if k in ('k', 'R'): continue
        tol = 1e-3 if k in ('lam', 'phi', 'zoom') else 0
        if k in ('cx', 'cy'): tol = .75 / max(a['k'], 1e-9)   # within the pixel lattice snap
        if k == 'z': tol = 1e-4 * a[k]
        if abs(a[k] - b.get(k, 1e9)) > tol: return False
    return True


async def run(p, a, b, grp, th, dev, zoomed, shots):
    # decorations are compared with motion reduced: scenes then hold their clock still (scene.js still()), so a bobbing
    # lantern is in the same place in both pictures; the switch is then instant, and the dissolve is checked in the other runs
    still = th not in ('classic',) and not th.endswith('!')
    ctx = await (await p.chromium.launch()).new_context(**DEV[dev], **({'reduced_motion': 'reduce'} if still else {}))
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.route('**/*', lambda r: r.continue_() if r.request.url.startswith('file:') else r.abort())
    save = {'tip': True, 'hello': True, 'cur': a}
    if th != 'classic': save['theme'] = {grp: th.rstrip('!')}
    await ctx.add_init_script("if(!sessionStorage.getItem('s')){localStorage.setItem('km:save',%s);sessionStorage.setItem('s','1')}" % json.dumps(json.dumps(save)))
    await pg.goto('file://' + os.path.abspath(ROOT) + '/index.html?dbg', timeout=120000)
    await pg.wait_for_function("window.__kmDbg && __kmDbg() && !document.querySelector('#card').classList.contains('busy') && !document.querySelector('#pmsg').textContent", timeout=90000)
    await pg.evaluate("KM_SCENE.record = true"); await pg.wait_for_timeout(600)
    if zoomed:
        await pg.evaluate("(() => { const v = __kmDbg().v; if ('zoom' in v) __kmSet({ zoom: v.zoom * 2, lam: v.lam + 4, phi: v.phi - 2 }); else __kmSet({ z: v.z * 2.5, cx: v.cx + 1.1 / v.s, cy: v.cy - 0.6 / v.s }) })()")
    await pg.evaluate(STILL)
    probs = []; tag = '%s<->%s %-5s %-7s %s' % (a, b, dev, th, 'zoomed' if zoomed else 'home')
    for go, want in (('#next', b), ('#prev', a)):
        v0 = await pg.evaluate(VIEW); it0 = await pg.evaluate(ITEMS); g0 = await pg.evaluate("KM_SCENE.stats.guard")
        if shots: await pg.evaluate("__kmXF(2400)")
        await pg.evaluate(RECORD); await pg.click(go)
        if shots:
            os.makedirs(OUT, exist_ok=True); frames = []
            await pg.wait_for_function("!document.querySelector('#xf').classList.contains('hide')", timeout=20000)
            for i in range(7):
                fn = os.path.join(OUT, '_%s_%s_%s_%d.png' % (a, dev, th, i)); await pg.screenshot(path=fn); frames.append(fn); await pg.wait_for_timeout(380)
            from PIL import Image
            ims = [Image.open(f) for f in frames]; w, h = ims[0].size; sc = 300 / w
            strip = Image.new('RGB', (int(w * sc) * len(ims), int(h * sc)))
            for i, im in enumerate(ims): strip.paste(im.resize((int(w * sc), int(h * sc))), (int(w * sc) * i, 0))
            strip.save(os.path.join(OUT, '%s_%s_%s_%s.png' % (a if go == '#next' else b, want, dev, th))); [os.remove(f) for f in frames]
        await pg.wait_for_function("!document.querySelector('#card').classList.contains('busy') && __kmDbg().key === %s" % json.dumps(want), timeout=30000)
        await pg.wait_for_timeout(700)
        rec = await pg.evaluate("(() => { const r = window.__rec; window.__rec = null; return r })()")
        v1 = await pg.evaluate(VIEW); it1 = await pg.evaluate(ITEMS); g1 = await pg.evaluate("KM_SCENE.stats.guard")
        if any(r['wipe'] for r in rec): probs.append('%s: the pixel wipe showed' % go)
        if any(r['blank'] for r in rec): probs.append('%s: %d blank frames' % (go, sum(r['blank'] for r in rec)))
        if not any(r['xf'] for r in rec) and not shots and not still: probs.append('%s: no dissolve' % go)
        if not same_view(v0, v1): probs.append('%s: view moved %s -> %s' % (go, v0, v1))
        if still:
            if it0 != it1: probs.append('%s: decorations changed (%s gone, %s new)' % (go, sorted(set(it0) - set(it1))[:4], sorted(set(it1) - set(it0))[:4]))
            if g1 > g0: probs.append('%s: %d sprite pixels off their surface' % (go, g1 - g0))
        shots = False
    await ctx.browser.close()
    return tag, probs + ['JS error: ' + e for e in errs]


async def main():
    devs = ['phone', 'desk'] if len(sys.argv) < 2 or sys.argv[1] == 'both' else [sys.argv[1]]
    jobs = [(a, b, g, t, d, z) for a, b, g, shared in PAIRS for d in devs for t in ('classic', shared) for z in (False, True)]
    # the dissolve itself in the shared theme too (motion on; decorations then move with their clock, so not compared)
    jobs += [(a, b, g, shared + '!', d, z) for a, b, g, shared in PAIRS for d in devs for z in (False, True)]
    bad = 0
    async with async_playwright() as p:
        sem = asyncio.Semaphore(int(os.environ.get('JOBS', '3')))
        async def one(j):
            async with sem: return await run(p, *j, shots=bool(os.environ.get('SHOTS')) and not j[5] and (j[3] == 'classic' or j[3].endswith('!')))
        for tag, probs in await asyncio.gather(*[one(j) for j in jobs]):
            print(('PASS ' if not probs else 'FAIL ') + tag)
            for x in probs: print('    ' + x)
            bad += bool(probs)
    print('ALL PASS' if not bad else 'FAILURES: %d' % bad)
    sys.exit(1 if bad else 0)

asyncio.run(main())
