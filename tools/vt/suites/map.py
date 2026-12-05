"""map: correctness and readability of the map itself (docs/visual_testing.md 6.2).
seams, borders, markers, pick, labels (legible), props (labels off the frame props, frame props opaque), stable (labels while dragging),
minimap, colours, states."""
import json
import numpy as np
import color
from scenarios import TH
from suites import cid, tags, buf, outline, inter

MAXZ = {'world': 14, 'flg': 14, 'usa': 30, 'usc': 30}


async def run(C, job):
    checks = job.get('checks') or C.cfg.get('map') or ['seams', 'markers', 'colours']
    g = await C.S.game(job['game'], job['vp'], theme=job.get('theme'))
    try:
        await g.freeze(200000); await g.repaint()
        for ch in checks:
            fn = CHECKS[ch]
            if fn in NEEDS_HOOK and not g.kt:
                C.rep.add(cid('map', ch, job), 'map', 'skip', 'needs the app\'s ?test hook (KM_TEST)', **tags(job)); continue
            try: await fn(C, job, g)
            except Exception as e:
                C.rep.add(cid('map', ch, job), 'map', 'fail', 'the test itself failed: ' + repr(e)[:250], **tags(job))
            if g.kt: await g.ev("KM_TEST.reset()"); await g.step(50); await g.repaint()
    finally: await g.close()


def zooms(game, globe):
    return [1, 3, 9] if not globe else [1, 3, min(9, MAXZ.get(game, 9) / 2.7)]


async def seams(C, job, g):
    globe = job['game'] in C.globes; v0 = await g.view(); bad = {}; imgs = []; worst = None
    if globe: return C.rep.add(cid('map', 'seams', job), 'map', 'skip', 'globe: the raster is a projection, borders are checked on the flat maps', **tags(job))
    for z in zooms(job['game'], globe):
        await g.set_view(z=v0['z'] * z); await g.repaint()
        ids, al = await g.raster()
        w = ids == -1; cov = (al >= 128) if al is not None else np.ones_like(w)
        lr = np.zeros_like(w); ud = np.zeros_like(w)
        lr[:, 1:-1] = w[:, 1:-1] & cov[:, 1:-1] & (ids[:, :-2] >= 0) & (ids[:, 2:] >= 0) & (ids[:, :-2] != ids[:, 2:])
        ud[1:-1, :] = w[1:-1, :] & cov[1:-1, :] & (ids[:-2, :] >= 0) & (ids[2:, :] >= 0) & (ids[:-2, :] != ids[2:, :])
        m = lr | ud; n = int(m.sum())
        if n: bad[f'z{z}'] = n; worst = worst or (m, ids)
    await g.set_view(**{k: v0[k] for k in ('z', 'cx', 'cy')})
    if worst is not None:
        m, ids = worst; im = np.where(ids[:, :, None] >= 0, 200, 40).astype(np.uint8).repeat(3, 2); im[m] = [255, 40, 40]; imgs = [C.rep.img(cid('map', 'seams', job), im, 2)]
    C.rep.add(cid('map', 'seams', job), 'map', 'fail' if bad else 'pass', f'unhealed border pixels (water with land coverage between two places): {bad}' if bad else '',
              metrics={'seams': bad, 'coverage_test': True}, images=imgs, **tags(job))


async def borders(C, job, g):
    """every pair of adjacent pixels of two different places has at least one of them painted darker than its fill"""
    if job['game'] in C.globes: return C.rep.add(cid('map', 'borders', job), 'map', 'skip', 'globe: shading and landscape colours; borders are checked on the flat maps', **tags(job))
    f = await g.one(('base', 'ids', 'fin')); ids = f.idmap(); img = (f.rgb('base') if f.base is not None and f.base.any() else buf(f)).astype(np.float32)
    lum = img @ np.array([.2126, .7152, .0722], np.float32)
    n = int(ids.max()) + 1 if ids.max() >= 0 else 0
    if n <= 0: return C.rep.add(cid('map', 'borders', job), 'map', 'skip', 'no places on screen', **tags(job))
    reqmask = np.zeros(n, bool)
    for r in await g.ev("KM_TEST.req()") if g.kt else []:
        if r['i'] < n: reqmask[r['i']] = True
    if not g.kt: reqmask[:] = True
    # a place's fill: its pixels away from its borders (all four neighbours the same place). A place with none on screen
    # (a scatter of islets, every pixel a border pixel and drawn darker) takes the fill of its kind (places to name, or
    # context land) from the places that have some: its own pixels would make the border shade its fill
    inner = np.zeros_like(ids, bool); inner[1:-1, 1:-1] = (ids[1:-1, 1:-1] >= 0) & (ids[1:-1, 1:-1] == ids[:-2, 1:-1]) & (ids[1:-1, 1:-1] == ids[2:, 1:-1]) & (ids[1:-1, 1:-1] == ids[1:-1, :-2]) & (ids[1:-1, 1:-1] == ids[1:-1, 2:])
    fill = np.zeros(n, np.float32); flat = ids.ravel(); L = lum.ravel(); IN = inner.ravel(); none = []
    for i in np.unique(flat[flat >= 0]):
        m = flat == i
        if (m & IN).any(): fill[i] = np.percentile(L[m & IN], 90)
        else: none.append(i)
    for kind in (True, False):
        m = IN & (flat >= 0) & (reqmask[np.maximum(flat, 0)] == kind); kf = np.percentile(L[m], 90) if m.any() else None
        for i in none:
            if reqmask[i] == kind: fill[i] = kf if kf is not None else np.percentile(L[flat == i], 90)
    def pairs(a, b, la, lb):
        sel = (a >= 0) & (b >= 0) & (a != b)
        sel &= reqmask[np.maximum(a, 0)] | reqmask[np.maximum(b, 0)]
        ok = (la[sel] < fill[a[sel]] - 1.5) | (lb[sel] < fill[b[sel]] - 1.5)
        return int(sel.sum()), int((~ok).sum())
    t1, f1 = pairs(ids[:, :-1], ids[:, 1:], lum[:, :-1], lum[:, 1:]); t2, f2 = pairs(ids[:-1, :], ids[1:, :], lum[:-1, :], lum[1:, :])
    tot, fails = t1 + t2, f1 + f2; frac = fails / max(1, tot)
    C.rep.add(cid('map', 'borders', job), 'map', 'fail' if frac > TH['border_fail_frac'] else 'pass', f'{fails} of {tot} border pixel pairs are not drawn darker ({frac:.2%})' if frac > TH['border_fail_frac'] else '',
              metrics={'pairs': tot, 'not_dark': fails}, **tags(job))


async def markers(C, job, g):
    """every place to name covers 9 pixels at the home view, or has a marker, or separates by zoom 8"""
    req = await g.ev("KM_TEST.req()"); ids, _ = await g.raster(); cnt = np.bincount(ids[ids >= 0].ravel(), minlength=max(1, int(ids.max()) + 1))
    marks = {m['id'] for m in await g.ev("KM_TEST.marks()")}
    miss = [r for r in req if (cnt[r['i']] if r['i'] < len(cnt) else 0) < TH['marker_min_px'] and r['id'] not in marks]
    globe = job['game'] in C.globes; still = []
    if miss:
        v0 = await g.view()
        for r in miss[:40]:
            ok = False
            for z in (2, 4, 8):
                if globe:
                    if not r['c']: break
                    await g.set_view(lam=r['c'][0], phi=max(-70, min(70, r['c'][1])), zoom=min(MAXZ.get(job['game'], 30), v0['zoom'] * z))
                else:
                    if not r['pc']: break
                    await g.set_view(cx=r['pc'][0], cy=r['pc'][1], z=min(24, v0['z'] * z))
                ids2, _ = await g.raster(); n = int((ids2 == r['i']).sum()); mk = r['id'] in {m['id'] for m in await g.ev("KM_TEST.marks()")}
                if n >= TH['marker_min_px'] or mk: ok = True; break
            if not ok: still.append(r['name'])
        await g.set_view(**{k: v0[k] for k in v0 if k in ('z', 'cx', 'cy', 'lam', 'phi', 'zoom')})
    C.rep.add(cid('map', 'markers', job), 'map', 'fail' if still else 'pass', f'{len(still)} places neither visible (9 px) nor marked, even at zoom 8: ' + ', '.join(still[:10]) if still else '',
              metrics={'places': len(req), 'small_at_home': len(miss), 'marked_at_home': len(marks), 'unreachable': still[:40]}, **tags(job))


async def pick(C, job, g):
    """tapping each place selects it: aimed at as auto-next does (the app's own ?dbg sweep hooks), at the first zoom
    where it is not stacked under a neighbour's marker or covered by smaller neighbours' markers, a real tap at the
    point a person would tap (__kmLook) selects it. A seeded sample of 40 places on desktop, 25 on phones. Plus the regression for "a tap inside Italy selects San Marino": the deepest point of each of the 12
    biggest places on screen, at a zoom where they cover 60 px, selects that place (a marker wins over the place under
    the finger only within half a fingertip)."""
    import random
    if job['game'] == 'nysub': return C.rep.add(cid('map', 'pick', job), 'map', 'skip', 'stations are picked by the subway layer, not by map pixels (map.sweep and flows cover tapping a station)', **tags(job))
    game = job['game']; ids = await g.ev("__kmIds()")
    n = 40 if job['vp'] == 'desktop' else 25
    sample = ids if len(ids) <= n else random.Random(7).sample(ids, n)
    zs = SWEEP_ZOOMS.get(game, SWEEP_FLAT); v0 = await g.view(); wrong = []; tried = 0
    if g.is_touch: await g.ev("document.activeElement && document.activeElement.blur()")
    await g.freeze()
    for pid, name in sample:
        await g.ev("__kmSel(-1)")
        for z in zs:
            await g.ev("([i,z])=>__kmAim(i,z)", [pid, z]); await still(g)
            lk = await g.ev("i=>__kmLook(i)", pid)
            if ((lk['mk'] == 2 and lk['px'] < 8) or lk.get('crowded') or not (lk['px'] >= 8 or lk['mk'])) and z != zs[-1]: continue
            break
        if lk['at'] is None or lk['covered']: wrong.append((name, 'nothing to tap' if lk['at'] is None else 'tap point under the interface')); continue
        tried += 1; sel = await tap_sel(g, lk['at'], pid)
        if sel != pid: wrong.append((name, f'selected {sel}'))
    # interior taps of big places (regression: Italy -> San Marino, Austria -> Slovenia)
    from scipy import ndimage
    await g.ev("__kmSel(-1)"); await g.set_view(**{k: v0[k] for k in v0 if k in ('z', 'cx', 'cy', 'lam', 'phi', 'zoom')}); await still(g)
    big = []; interior = []
    for zf in ((1, 2.5) if game in C.globes else (1, 3)):
        if game in C.globes: await g.set_view(zoom=min(MAXZ.get(game, 30), v0['zoom'] * zf))
        else: await g.set_view(z=v0['z'] * zf)
        await still(g); ras, _ = await g.raster(); req = {r['i']: r for r in await g.ev("KM_TEST.req()")}
        cnt = np.bincount(ras[ras >= 0].ravel()); order = [i for i in np.argsort(-cnt) if i in req and cnt[i] >= 60 and req[i]['id'] not in big][:12 if zf == 1 else 6]
        for i in order:
            await g.ev("__kmSel(-1)")
            if g.is_touch: await g.ev("document.activeElement && document.activeElement.blur()")
            await still(g); ras, _ = await g.raster(); m = ras == i
            if m.sum() < 60: continue
            d = ndimage.distance_transform_edt(np.pad(m, 1))[1:-1, 1:-1]; y, x = np.unravel_index(int(np.argmax(d)), d.shape)
            pt = await g.ev("([x,y]) => KM_TEST.toPage(x, y)", [float(x) + .5, float(y) + .5])
            if not await g.ev("""([x,y]) => { const e = document.elementFromPoint(x, y), u = KM_TEST.ui();   /* not on or next to a control (the zoom column fades in and out) */
                return !!e && e.id === 'pc' && !['zoom', 'mini', 'sheet', 'header', 'kbd', 'prev', 'next'].some(k => u[k] && x > u[k][0] - 8 && x < u[k][2] + 8 && y > u[k][1] - 8 && y < u[k][3] + 8) }""", pt): continue
            probe = await g.ev("([x,y]) => { const I = __KM_IN(), i = I.pick(x, y, true); return i >= 0 ? I.P.L.feats[i].id : null }", [float(x) + .5, float(y) + .5])
            big.append(req[i]['id']); sel = await tap_sel(g, pt, req[i]['id'])
            if sel != req[i]['id']: interior.append((req[i]['name'], f'a tap at its deepest point ({x}, {y}: the app\'s pick() says {probe}) selected {sel}'))
    await g.ev("__kmSel(-1)"); await g.set_view(**{k: v0[k] for k in v0 if k in ('z', 'cx', 'cy', 'lam', 'phi', 'zoom')})
    allw = wrong + interior
    C.rep.add(cid('map', 'pick', job), 'map', 'fail' if allw else 'pass', f'{len(allw)} places not selected by a tap on them: ' + '; '.join(f'{a} ({b})' for a, b in allw[:8]) if allw else '',
              metrics={'sampled': len(sample), 'tapped': tried, 'interior': len(big), 'wrong': allw[:40]}, **tags(job))


async def still(g):
    """step the frozen clock until the view stops moving (the globe slides with the answer panel)"""
    a = ''; same = 0
    for k in range(60):   # the keyboard and the panel slide in real time (CSS): wait a little real time too
        await g.step(50); await g.frames(2); await g.pg.wait_for_timeout(25); b = json.dumps([await g.view(), await g.ev("[innerHeight, document.querySelector('#dock').getBoundingClientRect().top]")]); same = same + 1 if b == a else 0; a = b
        if same >= 3 and k >= 4: break


async def tap_sel(g, at, pid):
    """a real tap (never two within the double-tap time); the id of the place selected afterwards"""
    await g.step(400); x, y = at
    if g.is_touch: await g.touch('touchStart', [(x, y)]); await g.touch('touchEnd', [])
    else: await g.pg.mouse.click(x, y)
    await g.frames(2); await g.step(60); await g.frames(2)
    return (await g.ev("i=>__kmLook(i)", pid))['sel']


async def labels(C, job, g):
    """named state: every label inside the stage, off the interface, not overlapping, big enough, readable"""
    await g.ev("KM_TEST.solve(.4)"); await g.step(300); await g.repaint(); await g.frames(3)
    L = await g.ev("KM_TEST.labels()"); ui = await g.ui(); probs = []
    st = ui.get('stage'); blocks = {k: ui[k] for k in ('header', 'sheet', 'zoom', 'mini', 'prev', 'next', 'kbd') if k in ui}
    boxes = [(b['x0'], b['y0'], b['x1'], b['y1']) for b in L]
    for i, b in enumerate(boxes):
        if st and (b[0] < st[0] - 1 or b[2] > st[2] + 1 or b[1] < st[1] - 1 or b[3] > st[3] + 1): probs.append(f'label {i} outside the stage')
        for k, r in blocks.items():
            if inter(b, r, 1): probs.append(f'label {i} under the {k}')
        for j in range(i):
            if inter(b, boxes[j], 1): probs.append(f'labels {j} and {i} overlap')
    if L:
        size, outl = L[0]['size'], L[0]['outline']; lab = L[0]['lab'].lstrip('#'); lab = tuple(int(lab[i:i + 2], 16) for i in (0, 2, 4))
        cr = color.contrast((255, 255, 255), lab)
        if size < TH['label_min_css_px']: probs.append(f'label font {size:.1f} px (< {TH["label_min_css_px"]})')
        if outl < TH['label_outline_px']: probs.append(f'label outline {outl} px')
        if cr < TH['label_contrast']: probs.append(f'label contrast {cr:.2f} against its outline (< {TH["label_contrast"]})')
    ims = []
    if probs:
        p = C.rep.path(cid('map', 'labels', job) + '.png'); await g.shot(p)
        import imgdiff; im = imgdiff.load(p); dsf = im.shape[1] / ui['vw']
        C.rep.img(cid('map', 'labels', job), outline(im, [[v * dsf for v in b] for b in boxes]), 1); ims = ['img/' + cid('map', 'labels', job) + '.png']
    C.rep.add(cid('map', 'labels', job), 'map', 'fail' if probs else 'pass', '; '.join(sorted(set(probs)))[:400], metrics={'labels': len(L), 'problems': len(probs)}, images=ims, **tags(job))


FRAME_JS = """(() => { const S = window.KM_SCENE, its = (S && S.items || []).filter(i => i.kind === 'frame'), r = document.getElementById('pc').getBoundingClientRect(), s = document.getElementById('pc')._s;
  const kx = r.width / s.W, ky = r.height / s.H;
  return { boxes: its.map(i => [r.left + i.x * kx, r.top + i.y * ky, r.left + (i.x + i.w) * kx, r.top + (i.y + i.h) * ky, i.id]), fpx: S && S.fpx ? Array.from(S.fpx) : [], W: s.W, H: s.H } })()"""


async def props(C, job, g):
    """frame props (the NYC skyline): no map label on them, at the home view in browse and in play with 40 % named,
    and every pixel a prop draws opaque at the home view is still its colour once the frame is done: nothing of the
    scene (a sky tint, a veil, weather) is drawn over it, so no part of it turns into a see-through ghost"""
    probs, nlab, nfr, npx, tinted, thin = [], 0, 0, 0, 0, 0
    await g.ev("KM_TEST.scene({record: true, instant: true})")
    for st in ('browse', 'named'):
        if st == 'browse': await g.ev("x => KM_TEST.browse(x)", job['game'])
        else: await g.ev("KM_TEST.play()"); await g.ev("KM_TEST.solve(.4)")
        await g.step(300); await g.repaint(); await g.frames(3); await g.ev("KM_TEST.settle(400)"); await g.repaint(); await g.frames(2)
        L = await g.ev("KM_TEST.labels()"); F = await g.ev(FRAME_JS); nlab += len(L); nfr += len(F['boxes'])
        for b in L:
            for fb in F['boxes']:
                if inter((b['x0'], b['y0'], b['x1'], b['y1']), fb[:4], 0): probs.append(f'{st}: a label at ({b["x0"]:.0f}, {b["y0"]:.0f}) lies on the frame prop {fb[4]}'); break
        if F['fpx']:
            px = await g.ev("KM_TEST.pixels()"); import base64
            rgba = np.frombuffer(base64.b64decode(px['rgba']), dtype=np.uint8).reshape(px['H'], px['W'], 4)
            q = np.array(F['fpx'], dtype=np.float64).reshape(-1, 6); last = {}
            for x, y, r, gg, b, a in q:
                if 0 <= x < px['W'] and 0 <= y < px['H']: last[(int(x), int(y))] = (r, gg, b, a)
            n = len(last); npx += n; bad = 0; th = 0
            for (x, y), (r, gg, b, a) in last.items():
                if a < .999: th += 1; continue
                if np.abs(rgba[y, x, :3].astype(int) - np.round([r, gg, b])).max() > 1: bad += 1
            tinted += bad; thin += th
            if bad: probs.append(f'{st}: {bad} of {n} opaque frame-prop pixels were drawn over afterwards (tinted, veiled or snowed on)')
            if th > .1 * n: probs.append(f'{st}: {th} of {n} frame-prop pixels are translucent')
    await g.ev("KM_TEST.scene({record: false, instant: false})")
    C.rep.add(cid('map', 'props', job), 'map', 'fail' if probs else 'pass', '; '.join(sorted(set(probs)))[:400],
              metrics={'labels': nlab, 'frames': nfr, 'pixels': npx, 'drawn_over': tinted, 'translucent': thin}, **tags(job))


async def stable(C, job, g):
    """named state, slow drag: a label whose anchor stays in the inner 60 % of the stage is present at every re-layout"""
    if job['game'] in C.globes: return C.rep.add(cid('map', 'stable', job), 'map', 'skip', 'globe', **tags(job))
    await g.ev("KM_TEST.solve(.4)"); await g.step(300); await g.repaint()
    cx, cy = await g.stage_point(.5, .4); seen = []
    await g.cap_start(False)
    steps = [(-10, 0)] * 14
    if g.is_touch: await g.touch('touchStart', [(cx, cy)])
    else: await g.pg.mouse.move(cx, cy); await g.pg.mouse.down()
    x = cx
    for i, (dx, dy) in enumerate([(-16, 0)] + steps):
        x += dx
        if g.is_touch: await g.touch('touchMove', [(x, cy)])
        else: await g.pg.mouse.move(x, cy)
        await g.step(260); await g.frames(3)
    if g.is_touch: await g.touch('touchEnd', [])
    else: await g.pg.mouse.up()
    await g.frames(2); fr = await g.cap_stop(())
    # one list of label texts per full re-layout, with the drag offset at that time
    lays = []; last = -1
    for f in fr:
        if f.m['lblRedraw'] != last and f.m['lbl']:
            last = f.m['lblRedraw']; lays.append({t[0]: (t[1], t[2]) for t in f.m['lbl']})
    W = await g.ev("document.querySelector('#lbl').getBoundingClientRect().width"); H = await g.ev("document.querySelector('#lbl').getBoundingClientRect().height")
    flick = set()
    if len(lays) >= 3:
        inner = lambda p: W * .2 <= p[0] <= W * .8 and H * .2 <= p[1] <= H * .8
        first = lays[1]
        for t, p in first.items():
            if not inner(p): continue
            for L in lays[2:-1]:
                if t not in L and any(inner(q) for q in [p]): flick.add(t); break
    C.rep.add(cid('map', 'stable', job), 'map', 'fail' if flick else 'pass', f'{len(flick)} labels disappeared during a slow drag while their place stayed in view: ' + ', '.join(sorted(flick)[:8]) if flick else '',
              metrics={'relayouts': len(lays)}, **tags(job))


async def minimap(C, job, g):
    await g.pg.click('#zfit'); await g.settle(); await g.step(50); await g.frames(3); vz0 = await g.view()
    hidden_home = await g.ev("document.querySelector('#mini').classList.contains('hide') || getComputedStyle(document.querySelector('#mini')).display === 'none'")
    await g.pg.click('#zin'); await g.settle(); await g.pg.click('#zin'); await g.settle(); await g.step(50); await g.frames(3); await g.pg.wait_for_timeout(300)
    shown = await g.ev("!document.querySelector('#mini').classList.contains('hide') && getComputedStyle(document.querySelector('#mini')).display !== 'none'")
    frame = await g.ev("""(() => { const c = document.querySelector('#mini'); if (!c.width) return 0; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] > 235 && d[i + 1] > 235 && d[i + 2] > 235 && d[i + 3] > 200) n++; return n })()""")
    await g.pg.click('#zfit'); await g.settle()
    vz = vz0.get('z', 1)
    probs = ([] if hidden_home or vz >= 1.4 else ['the overview shows at the whole-map view'])   # a home view zoomed in (inData) may show it + ([] if shown else ['the overview is hidden when zoomed in']) + ([] if not shown or frame else ['no bright view frame on the overview'])
    C.rep.add(cid('map', 'minimap', job), 'map', 'fail' if probs else 'pass', '; '.join(probs), metrics={'frame_px': frame}, **tags(job))


LANDLOCKED = {'bag'}   # as tools/check_themes.py (docs/themes.md, readability rules: Baguio has no water)


async def colours(C, job, g):
    """palette distances (CIE Lab) under normal vision and simulated protanopia, deuteranopia, tritanopia"""
    p = await g.ev("KM_TEST.palette()"); probs = []; m = {}
    if job['game'] == 'nysub':
        return C.rep.add(cid('map', 'colours', job), 'map', 'skip', 'the subway layer draws its stations itself (MTA black and white)', **tags(job))
    land = [p['land']] if not (job['game'] in ('world', 'flg') and not p.get('flat')) else []
    sol, oc, sel = p['sol'], p['oc'], [p['sel2']]
    if job['game'] in LANDLOCKED:   # no water anywhere on the map: the sea colours never show, so the sea rules do not apply
        oc = []
    def d(a, b): return color.delta_e(a, b)
    def dw(a, b): return color.worst_delta_e(a, b)
    def need(name, val, lim):
        m[name] = round(val, 1)
        if val < lim: probs.append(f'{name} {val:.1f} < {lim}')
    for i, s in enumerate(sol):
        for l in land:
            need(f'land~named{i}', d(l, s), TH['dE_unnamed_named'][0]); need(f'land~named{i}[cvd]', dw(l, s), TH['dE_unnamed_named'][1])
        for j in range(i):
            need(f'named{j}~named{i}', d(sol[j], s), TH['dE_named_named'][0]); need(f'named{j}~named{i}[cvd]', dw(sol[j], s), TH['dE_named_named'][1])
    for o in oc:
        for l in land + [p['ctx']]:
            need('land~water', min(d(l, o), dw(l, o)), TH['dE_land_water'][1])
    for x in land + sol + oc + [p['rev']]:
        need('selected~all', d(sel[0], x), TH['dE_selected'][0]); need('selected~all[cvd]', dw(sel[0], x), TH['dE_selected'][1])
    worst = {}
    for pr in probs:
        k = pr.split(' ')[0]; worst.setdefault(k, pr)
    C.rep.add(cid('map', 'colours', job), 'map', 'fail' if probs else 'pass', f'{len(probs)} colour pairs too close: ' + '; '.join(list(worst.values())[:8]) if probs else '',
              metrics={'min': {k: v for k, v in sorted(m.items(), key=lambda x: x[1])[:8]}}, **tags(job))


async def states(C, job, g):
    """named state plus one selected place: every place is painted in the colour its state calls for"""
    if job['game'] in C.globes or job['game'] == 'nysub':
        return C.rep.add(cid('map', 'states', job), 'map', 'skip', 'globe or subway layer' if job['game'] != 'nysub' else 'subway layer draws stations itself', **tags(job))
    names = await g.ev("KM_TEST.solve(.4)"); p = await g.ev("KM_TEST.palette()")
    # select the biggest unnamed place on screen, so its blinking fill is plain to see
    sel = await g.ev("""named => { const s = document.querySelector('#pc')._s, n = {}; for (const v of s.ids) if (v >= 0) n[v] = (n[v] || 0) + 1;
        const r = KM_TEST.req().filter(r => !named.includes(r.name)).sort((a, b) => (n[b.i] || 0) - (n[a.i] || 0))[0]; return r ? KM_TEST.select(r.name) : null }""", names)
    req = {r['i']: r for r in await g.ev("KM_TEST.req()")}; solved = set(names)
    bad = []; blink = set()
    for t in (0, 260, 520):
        await g.step(260 if t else 1); f = await g.one(('base', 'ids', 'fin')); ids = f.idmap(); img = f.rgb('base') if f.base is not None and f.base.any() else buf(f)
        flat = ids.ravel(); px = img.reshape(-1, 3)
        for i in np.unique(flat[flat >= 0]):
            if i not in req: continue
            q = px[flat == i]; u, c = np.unique(q, axis=0, return_counts=True); mode = tuple(int(x) for x in u[c.argmax()])
            r = req[i]
            if r['name'] == sel: blink.add(mode); continue
            want = [tuple(s) for s in p['sol']] if r['name'] in solved else [tuple(p['land'])]
            want += [tuple(int(c * p.get('bord', .5)) for c in w) for w in want]   # a small place is mostly border (its colour, darkened)
            if t == 0 and not any(np.abs(np.array(mode) - np.array(w)).max() <= 2 for w in want): bad.append(f'{r["name"]} painted {mode}, expected {"a named colour" if r["name"] in solved else "the land colour"}')
    sc = {tuple(p['sel']), tuple(p.get('selb') or p['sel2']), tuple(p['sel2'])}
    if sel and not (len(blink) >= 2 and any(any(np.abs(np.array(b) - np.array(s)).max() <= 2 for s in sc) for b in blink)): bad.append(f'the selected place does not blink between the selection colours (saw {sorted(blink)})')
    C.rep.add(cid('map', 'states', job), 'map', 'fail' if bad else 'pass', f'{len(bad)} places in the wrong colour: ' + '; '.join(bad[:6]) if bad else '', metrics={'places': len(req), 'named': len(solved)}, **tags(job))


CHECKS = {'seams': seams, 'borders': borders, 'markers': markers, 'pick': pick, 'labels': labels, 'props': props, 'stable': stable, 'minimap': minimap, 'colours': colours, 'states': states}
NEEDS_HOOK = {markers, pick, labels, props, colours, states}


SWEEP_ZOOMS = {'world': [1.15, 2, 3, 5, 9, 14], 'flg': [1.15, 2, 3, 5, 9, 14], 'usa': [2.7, 5, 10, 20, 30], 'usc': [2.7, 5, 10, 20, 30]}
SWEEP_FLAT = [1, 2, 4, 8, 16, 24]
SWEEP_N = 12   # places per game and viewport (seeded); pipeline/sweep_test.py runs every place


async def sweep(C, job, g):
    """(pipeline/sweep_test.py) every place can be seen and tapped at every zoom: aimed at as auto-next does, at each
    zoom from the whole map to the closest, a place shows 8 px of its own colour or its marker, and a real tap on it
    selects it. Where markers are stacked at a far zoom (or a smaller neighbour's markers cover all of it) it is checked
    closer up; at the closest zoom every place must pass. Games over 12 places: a seeded sample of 12 (every place: pipeline/sweep_test.py)."""
    import random, time
    game = job['game']; pg = g.pg
    ids = await g.ev("__kmIds()")
    sample = ids if len(ids) <= SWEEP_N else random.Random(5).sample(ids, SWEEP_N)
    if g.is_touch: await g.ev("document.activeElement && document.activeElement.blur()")
    zs = SWEEP_ZOOMS.get(game, SWEEP_FLAT); fails = []; n = stacked = 0
    await g.freeze()
    for pid, name in sample:
        for z in zs:
            n += 1
            await g.ev("([i,z])=>__kmAim(i,z)", [pid, z]); await still(g)
            lk = await g.ev("i=>__kmLook(i)", pid); why = []
            if not (lk['px'] >= 8 or lk['mk'] > 0 or game == 'nysub'): why.append(f'invisible (px={lk["px"]}, no marker)')
            if ((lk['mk'] == 2 and lk['px'] < 8) or lk.get('crowded')) and z != zs[-1]: stacked += 1; continue
            if lk['at'] is None: why.append('nothing to tap')
            elif lk['covered']: why.append('tap point under the interface')
            else:
                for attempt in range(3):
                    await g.step(400)   # never two taps within the double-tap time
                    x, y = lk['at']
                    if g.is_touch: await g.touch('touchStart', [(x, y)]); await g.touch('touchEnd', [])
                    else: await pg.mouse.click(x, y)
                    await g.frames(2); await g.step(60 if attempt == 0 else 400); await g.frames(2)
                    lk2 = await g.ev("i=>__kmLook(i)", pid)
                    if lk2['sel'] == pid or game != 'nysub': break   # only the subway may zoom in to tell stations apart
                    lk = lk2
                if lk2['sel'] != pid: why.append(f'tap selects {lk2["sel"]}')
            if why: fails.append(f'{name} @ zoom {z}: {"; ".join(why)}')
        await g.ev("__kmSel(-1)")
    C.rep.add(cid('map', 'sweep', job), 'map', 'fail' if fails else 'pass', f'{len(fails)} of {n} place x zoom checks failed: ' + ' | '.join(fails[:6]) if fails else '',
              metrics={'places': len(sample), 'of': len(ids), 'checks': n, 'stacked': stacked, 'fails': fails[:40]}, **tags(job))


CHECKS['sweep'] = sweep
