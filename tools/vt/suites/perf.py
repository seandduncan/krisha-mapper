"""perf: frame time, scene time, opening a game, idle painting and memory (docs/visual_testing.md 6.6).

Measured with inject.js (JavaScript time of each animation frame, and of the scene inside it) on the phone viewport,
with the CPU throttled 2x through the DevTools protocol for frame times (a safety margin, not a phone emulation: the
measurement that counts is on a 120 Hz iPhone). Frame times on a shared machine are noisy: a failing check is
repeated twice and fails only if all three runs fail. Every result is appended to out/vt/perf_history.json (last 20
per check) and a rise of the median by more than 25 % against that history is a warning."""
import json, math, os
import numpy as np
from scenarios import TH
from suites import cid, tags


def stats(a, skip=5):
    a = list(a[skip:]) if len(a) > skip + 5 else list(a)
    if not a: return {}
    s = sorted(a); n = len(s)
    return {'n': n, 'median': round(s[n // 2], 2), 'p95': round(s[min(n - 1, int(n * .95))], 2), 'max': round(s[-1], 2)}


def history(C, key, value):
    p = os.path.join(C.rep.out, 'perf_history.json')
    h = json.load(open(p)) if os.path.exists(p) else {}
    old = h.get(key, []); h[key] = (old + [value])[-20:]
    json.dump(h, open(p, 'w'), indent=1)
    if len(old) >= 3:
        med = sorted(old)[len(old) // 2]
        if med and value > med * 1.25: return f'median rose from {med:.2f} to {value:.2f} ms (> 25 %)'
    return None


async def measure(C, job, what):
    g = await C.S.game(job['game'], job['vp'], lazy=False)
    try:
        cdp = g.cdp; cx, cy = await g.stage_point(.5, .4); geo = await g.geom(); px = geo['px']
        if what in ('pan', 'pinch', 'tween'):
            await cdp.send('Emulation.setCPUThrottlingRate', {'rate': 2})
            await g.cap_start(False)
            if what == 'pan':
                pts = [(int(60 * math.sin(i / 9)), int(40 * math.cos(i / 13))) for i in range(61)]
                steps = [(b[0] - a[0], b[1] - a[1]) for a, b in zip(pts, pts[1:])]
                await g.drag(cx, cy, [(-16, 0)] + steps)
            elif what == 'pinch': await g.pinch(cx, cy, 80, 260, 30, settle=False); await g.pinch(cx, cy, 260, 90, 30)
            else:
                for _ in range(3):
                    await g.dbl(cx, cy); await g.pg.wait_for_timeout(400)
                await g.pg.click('#zfit'); await g.pg.wait_for_timeout(700)
            fr = await g.cap_stop(())
            await cdp.send('Emulation.setCPUThrottlingRate', {'rate': 1})
            ms = [f.m['frameMs'] for f in fr]; sc = [f.m['decoMs'] for f in fr if f.m.get('key')]
            return stats(ms), stats(sc, 0)
        if what == 'open':
            await g.pg.click('#back'); await g.pg.wait_for_timeout(700)
            await g.ev("(() => { window.__lt = []; try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)) }).observe({ entryTypes: ['longtask'] }) } catch (e) {} })()")
            t = await g.ev("""() => new Promise(r => { const t0 = __clk.real(); document.querySelector('#cplay').click();
                const f = () => { if (document.querySelector('#main').classList.contains('playing') && __cap) { requestAnimationFrame(() => r(__clk.real() - t0)) } else requestAnimationFrame(f) }; requestAnimationFrame(f) })""")
            await g.pg.wait_for_timeout(300); lt = await g.ev("window.__lt || []")
            return {'total_ms': round(t, 1), 'long_tasks': sorted(lt)[-5:]}, None
        if what == 'idle':
            await g.pg.wait_for_timeout(1500); n0 = await g.ev("window.__paints"); await g.pg.wait_for_timeout(10000); n1 = await g.ev("window.__paints")
            return {'fps': round((n1 - n0) / 10, 1)}, None
        if what == 'memory':
            async def heap():
                await cdp.send('HeapProfiler.collectGarbage'); await g.pg.wait_for_timeout(200); await cdp.send('HeapProfiler.collectGarbage')
                u = await cdp.send('Runtime.getHeapUsage'); return (u.get('usedSize', 0) + u.get('backingStorageSize', 0)) / 1e6
            await cdp.send('HeapProfiler.enable')
            async def drags(k):
                pts = [(int(90 * math.sin(i / 7 + k)), int(60 * math.cos(i / 11 + k))) for i in range(81)]
                await g.drag(cx, cy, [(-16, 0)] + [(b[0] - a[0], b[1] - a[1]) for a, b in zip(pts, pts[1:])])
            await drags(0); m0 = await heap()
            for k in range(1, 6): await drags(k)
            m1 = await heap()
            return {'mb_after_1': round(m0, 1), 'mb_after_6': round(m1, 1), 'growth_mb': round(m1 - m0, 2)}, None
    finally: await g.close()


def verdict(what, r, sc):
    p = []
    if what in ('pan', 'pinch', 'tween'):
        if r.get('median', 0) > TH['frame_median_ms']: p.append(f'median frame {r["median"]} ms > {TH["frame_median_ms"]}')
        if r.get('p95', 0) > TH['frame_p95_ms']: p.append(f'95th percentile {r["p95"]} ms > {TH["frame_p95_ms"]}')
        # the longest single frame is reported (metrics) but does not fail: one stall on a shared machine says little
    if what == 'open':
        if r['total_ms'] > TH['open_total_ms']: p.append(f'Play to first frame {r["total_ms"]} ms > {TH["open_total_ms"]}')
        if [x for x in r['long_tasks'][:-1] if x > TH['open_task_ms']]: p.append(f'long tasks {r["long_tasks"]}')
    if what == 'idle' and r['fps'] > TH['idle_fps']: p.append(f'{r["fps"]} paints per second while idle > {TH["idle_fps"]}')
    if what == 'memory' and r['growth_mb'] > TH['memory_mb']: p.append(f'memory grew {r["growth_mb"]} MB over five more drags > {TH["memory_mb"]}')
    return p


async def scene_cost(C, job):
    """(folded in from the framework branch's perf.py) a theme's scene cost: JavaScript time of the scene in each frame
    while panning and while zooming (pinch), unthrottled, no pixel capture. Budget: median 1.5 ms"""
    g = await C.S.game(job['game'], job['vp'], theme=job.get('theme'), lazy=False)
    try:
        geo = await g.geom(); px = geo['px']; cx, cy = geo['x'] + geo['w'] * .5, geo['y'] + geo['h'] * .4
        if job['game'] not in __import__('kmh').GLOBES: v = await g.view(); await g.set_view(z=v['z'] * 2)
        out = {}
        await g.cap_start(False); await g.drag(cx, cy, [(-8 * px, -6 * px)] + [(-2 * px, -px)] * 25 + [(3 * px, 2 * px)] * 25)
        fr = await g.cap_stop(()); out['pan'] = stats([f.m['decoMs'] for f in fr if f.m.get('key')], 3)
        await g.cap_start(False)
        if g.is_touch: await g.pinch(cx, cy, 80, 300, 25); await g.pinch(cx, cy, 300, 90, 25)
        else: await g.wheel(cx, cy, [-30] * 25 + [30] * 25)
        fr = await g.cap_stop(()); out['zoom'] = stats([f.m['decoMs'] for f in fr if f.m.get('key')], 3)
    finally: await g.close()
    for what, r in out.items():
        bad = r and r['median'] > TH['scene_median_ms']
        C.rep.add(cid('perf', 'scene.' + what, job), 'perf', 'fail' if bad else 'pass', f'scene median {r["median"]} ms > {TH["scene_median_ms"]}' if bad else '', metrics=r, **tags(job))


async def run(C, job):
    if job.get('theme'): return await scene_cost(C, job)
    for what in ('pan', 'pinch', 'tween', 'open', 'idle', 'memory'):
        id_ = cid('perf', 'frame.' + what if what in ('pan', 'pinch', 'tween') else what, job)
        if what == 'pinch' and not __import__('scenarios').VIEWPORTS[job['vp']][2]:
            C.rep.add(id_, 'perf', 'skip', 'no touch', **tags(job)); continue
        runs = []
        for attempt in range(3):
            r, sc = await measure(C, job, what); p = verdict(what, r, sc); runs.append((r, sc, p))
            if not p: break
        r, sc, p = runs[-1]
        warn = history(C, id_, r.get('median', r.get('total_ms', r.get('fps', r.get('growth_mb', 0)))))
        C.rep.add(id_, 'perf', 'fail' if p else 'warn' if warn else 'pass', '; '.join(p) + (f' (all {len(runs)} runs)' if p else '') if p else (warn or ''), metrics=dict(r, attempts=len(runs)), **tags(job))
        if what in ('pan', 'pinch') and sc:
            # scene cost, unthrottled numbers are lower; the throttled median is a conservative bound
            sid = cid('perf', 'scene.' + what, job); bad = sc.get('median', 0) > TH['scene_median_ms'] * 2
            C.rep.add(sid, 'perf', 'fail' if bad else 'pass', f'scene median {sc["median"]} ms (2x throttled) > {TH["scene_median_ms"] * 2}' if bad else '', metrics=sc, **tags(job))
