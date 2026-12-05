#!/usr/bin/env python3
"""Motion checks for the bench Easter egg (web/js/egg.js, docs/easter_egg.md): the couple's hand-drawn frames,
their timeline, and how they move in the picture.

    ~/.venvs/km/bin/python tools/checks/egg_motion.py [--t1 45] [--fps 24] [-v] [--frames-only]

Frames and timeline (no browser):
  frames    the generated module web/js/gen/egg_figures.js holds, for each version (KM_GEN.EGG_SPRING, EGG_SNOW),
            exactly the frames, durations and tags of the Aseprite exports art/egg/couple-<mood>.png/.json
            (tools/aseprite/globe_frames.lua), pixel for pixel; every colour names a material of egg.js
  timeline  every frame the timeline picks exists, every frame is picked at some time, tags run in story order
            without gaps, and spring and snow are the same animation (frame count, tags, durations)
  seated    the seated bodies (frame rows 42 down) change at most 12% of their colours between consecutive frames,
            except across the view changes below: catches a redrawn pattern or coat that pops while the outline holds
  sheets    the model sheets art/egg/figures-her.png and figures-him.png (tools/aseprite/export_theme.lua) are the
            heads of the animation: the back views are found in the first frame, the kiss views in the kiss frame

In the picture, for each version and a tall and a wide picture (195x422, 422x195 game px), stepped at 24 a second
over the story and the closing loop (each figure's visible pixel mask, KM_EGG.frame(..., {fig: 1}).fig):
  planted   the row each sits on (y 24) keeps its extent (no sliding on the seat)
  pops      between consecutive steps the crown moves at most 2 px, and at most 12% of a figure's pixels change (not counting
            pixels the other one covers or uncovers),
            except across the view changes the story asks for (a head turning, the kiss, his arm lifting)
  sizes     heads (pixels in the 14 rows under the crown) and crowns are the same in both versions at every moment
            before his arm comes round her, and the same in the tall and the wide picture
  heights   he is taller than she is in every frame (his crown higher)
  cost      a frame costs under 25 ms on average (the limit in pipeline/egg_test.py), and no single one over 60 ms

Exit 0 when all pass, 1 otherwise. Plain Playwright + headless Chromium, offline (file://); node for the module.
"""
import argparse, asyncio, json, os, re, subprocess, sys
from PIL import Image

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ROOT = os.path.join(REPO, 'web')
SIZES = [(195, 422), (422, 195)]
MOODS = {'spring': 'EGG_SPRING', 'snow': 'EGG_SNOW'}
STORY = ['look', 'glance', 'turn', 'lean', 'kiss', 'part', 'settle', 'rest', 'nuzzle', 'end']
# tag changes where a figure may change more than 12% of its pixels in one step: a head turns, the kiss, the arm lifts
VIEW = {('look', 'glance'), ('glance', 'turn'), ('turn', 'lean'), ('lean', 'kiss'), ('kiss', 'part'), ('part', 'settle')}
SEAT = 42   # first frame row of the seated bodies, below the bench back's top rail


def module():
    js = "global.window={};require(process.argv[1]);process.stdout.write(JSON.stringify(window.KM_GEN))"
    return json.loads(subprocess.run(['node', '-e', js, os.path.join(ROOT, 'js', 'gen', 'egg_figures.js')], check=True, capture_output=True, text=True).stdout)


def check_frames(check):
    gen = module()
    mats = set(re.findall(r"m\('(\w+)', '#[0-9a-f]{6}'", open(os.path.join(ROOT, 'js', 'egg.js')).read()))
    out = {}
    for mood, name in MOODS.items():
        G = gen.get(name)
        if not G: check(f'{mood}: KM_GEN.{name} is in web/js/gen/egg_figures.js', False); continue
        png, meta = os.path.join(REPO, 'art', 'egg', f'couple-{mood}.png'), json.load(open(os.path.join(REPO, 'art', 'egg', f'couple-{mood}.json')))
        keys = json.load(open(png + '.keys.json')); im = Image.open(png).convert('RGBA')
        fr = meta['frames']; bad = []
        if len(fr) != len(G['frames']) or [f['duration'] for f in fr] != G['durs']: bad.append(('count or durations', len(fr), len(G['frames'])))
        for i, (f, rows) in enumerate(zip(fr, G['frames'])):
            x0, y0, w, h = f['frame']['x'], f['frame']['y'], f['frame']['w'], f['frame']['h']
            if (w, h) != (G['w'], G['h']) or len(rows) != h: bad.append((i, 'size')); continue
            for y in range(h):
                for x in range(w):
                    r, g, b, a = im.getpixel((x0 + x, y0 + y)); c = rows[y][x]
                    want = None if a == 0 else keys.get('%02X%02X%02X' % (r, g, b), '?')
                    have = None if c == '.' else G['legend'][c]
                    if want != have: bad.append((i, x, y, want, have)); break
                else: continue
                break
        tags = {t['name']: [t['from'], t['to']] for t in meta['meta'].get('frameTags', [])}
        if tags and tags != G['tags']: bad.append(('tags', tags, G['tags']))
        check(f'{mood}: the generated frames are the Aseprite export art/egg/couple-{mood}.png ({len(fr)} frames, durations, tags, pixel for pixel)', not bad, bad[:4])
        unknown = sorted(set(G['legend'].values()) - mats)
        check(f'{mood}: every colour of the frames names a material of egg.js', not unknown, unknown)
        T = G['tags']; order = list(T)
        check(f'{mood}: the tags run in story order without gaps ({", ".join(order)})', order == STORY and T['look'][0] == 0 and T['end'][1] == len(G['frames']) - 1
              and all(T[a][1] + 1 == T[b][0] for a, b in zip(order, order[1:])) and min(G['durs']) > 0, T)
        # the seated bodies (rows from SEAT down, behind the bench back) do not move, so their cloth must not change colour
        # between frames: a redraw there pops even when the outline holds (the mask check in the picture misses it)
        tag = {i: t for t, (a, b) in T.items() for i in range(a, b + 1)}; L = G['legend']; pops = []
        for i in range(1, len(G['frames'])):
            if (tag[i - 1], tag[i]) in VIEW: continue
            a, b = G['frames'][i - 1], G['frames'][i]
            both = [(a[y][x], b[y][x]) for y in range(SEAT, len(b)) for x in range(len(b[y])) if a[y][x] != '.' and b[y][x] != '.']
            r = sum(L[p] != L[q] for p, q in both) / max(len(both), 1)
            if r > .12: pops.append((i - 1, i, round(r, 3)))
        check(f'{mood}: the seated bodies (rows {SEAT}+) change at most 12% of their colours from frame to frame (no redraw pops)', not pops, pops[:4])
        out[mood] = G
    if len(out) == 2:
        a, b = out['spring'], out['snow']
        check('spring and snow are the same animation (frame count, tags, durations; only the clothes differ)', len(a['frames']) == len(b['frames']) and a['tags'] == b['tags'] and a['durs'] == b['durs'] and (a['w'], a['h']) == (b['w'], b['h']))
    # the model sheets are the animation's heads: back views (x 0) in the first frame, kiss views (x 63) in the kiss frame
    for who in ('her', 'him'):
        sh = Image.open(os.path.join(REPO, 'art', 'egg', f'figures-{who}.png')).convert('RGBA')
        for mood in out:
            fr = json.load(open(os.path.join(REPO, 'art', 'egg', f'couple-{mood}.json')))['frames']; im = Image.open(os.path.join(REPO, 'art', 'egg', f'couple-{mood}.png')).convert('RGBA')
            for view, vx, fi in (('back', 0, 0), ('kiss', 63, out[mood]['tags']['kiss'][0])):
                f = fr[fi]['frame']; rows = 12   # the head above the collar
                pts = [(x, y, sh.getpixel((vx + x, y))) for y in range(rows) for x in range(19) if sh.getpixel((vx + x, y))[3]]
                hit = None
                for oy in range(f['h'] - rows):
                    for ox in range(-2, f['w'] - 17):
                        if all(0 <= ox + x < f['w'] and im.getpixel((f['x'] + ox + x, f['y'] + oy + y)) == c for x, y, c in pts): hit = (ox, oy); break
                    if hit: break
                check(f'{who}, {mood}: the {view} view of art/egg/figures-{who}.png is the head in frame {fi}', hit is not None, hit)
    return out


STEP = """([W,H,mood,t1,fps])=>{const out=[];let prev=null;const F=KM_EGG.figs(mood);
  const mask=f=>{const s=new Set();for(let i=0;i<f.runs.length;i+=3)for(let x=f.runs[i+1];x<=f.runs[i+2];x++)s.add(f.runs[i]*1000+x);return s};
  for(let k=0;k<=Math.round(t1*fps);k++){const T=k/fps,t0=performance.now(),f=KM_EGG.frame(W,H,T,{mood,fig:1}),ms=performance.now()-t0,P=f.pose,[fi,tag]=F.at(T);
    const r={T,ms,fi,tag,bad:fi<0||fi>=F.n,arm:P.arm,fig:{}};
    const M={her:mask(f.fig.her),him:mask(f.fig.him)};
    for(const w of ['her','him']){const g=f.fig[w],m=M[w],o=w==='her'?'him':'her';let ch=0;   /* a pixel the other one covers or uncovers (his arm passing over her) is not her change */
      if(prev){for(const q of m)if(!prev[w].has(q)&&!prev[o].has(q))ch++;for(const q of prev[w])if(!m.has(q)&&!M[o].has(q))ch++}
      r.fig[w]={top:g.y0,x0:g.x0,x1:g.x1,n:g.n,head:g.head,seat:g.seat,ch};r[w+'M']=m}
    prev={her:r.herM,him:r.himM};delete r.herM;delete r.himM;out.push(r)}
  return out}"""


async def main(a):
    fails, notes = [], []
    def check(name, cond, extra=''):
        (notes if cond else fails).append(f"{'PASS' if cond else 'FAIL'} {name}" + ('' if cond or not extra else f'  {extra}'))
    check_frames(check)
    if a.frames_only:
        for line in (notes if a.v else []) + fails: print(line)
        print(f"\n{len(notes)}/{len(notes) + len(fails)} passed"); sys.exit(1 if fails else 0)
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('**/*', lambda r: r.continue_() if r.request.url.startswith('file:') else r.abort())
        await pg.goto('file://' + os.path.join(ROOT, 'index.html')); await pg.wait_for_function('window.KM_EGG && KM_EGG.frame')
        runs = {}
        for W, H in SIZES:
            for mood in MOODS:
                runs[(W, H, mood)] = await pg.evaluate(STEP, [W, H, mood, a.t1, a.fps])
        n = {m: await pg.evaluate("m=>KM_EGG.figs(m).n", m) for m in MOODS}
        await b.close()
    if errs: check('no page errors', False, errs[:3])
    for mood in MOODS:
        fr = runs[(195, 422, mood)]; used = {r['fi'] for r in fr}
        check(f'{mood}: every frame the timeline picks exists, and all {n[mood]} frames are shown', not any(r['bad'] for r in fr) and used == set(range(n[mood])), sorted(set(range(n[mood])) - used)[:6])
    for (W, H, mood), fr in runs.items():
        tag = f'{mood} {W}x{H}'
        for w in ('her', 'him'):
            seats = [tuple(r['fig'][w]['seat']) for r in fr]
            l = [s[0] for s in seats]; rr = [s[1] for s in seats]
            check(f'{tag}: {w} stays planted on the seat (row 24 from {min(l)}..{max(l)} to {min(rr)}..{max(rr)})', max(l) - min(l) <= 1 and max(rr) - min(rr) <= 1)
        bad = []
        for i in range(1, len(fr)):
            q, r = fr[i - 1], fr[i]
            swap = (q['tag'], r['tag']) in VIEW
            for w in ('her', 'him'):
                f0, f1 = q['fig'][w], r['fig'][w]
                if abs(f1['top'] - f0['top']) > 2: bad.append((round(r['T'], 3), w, 'crown', f0['top'], f1['top']))
                if not swap and f1['ch'] > .12 * max(f0['n'], f1['n']): bad.append((round(r['T'], 3), w, 'pixels', f1['ch'], f1['n'], q['fi'], r['fi']))
        check(f'{tag}: no pops in {len(fr)} steps at {a.fps:g} a second', not bad, bad[:6])
        tall = [round(r['T'], 3) for r in fr if not r['fig']['him']['top'] < r['fig']['her']['top']]
        check(f'{tag}: he is taller in every frame', not tall, tall[:6])
        ms = [r['ms'] for r in fr]; mean = sum(ms) / len(ms)
        check(f'{tag}: frame cost {mean:.1f} ms on average, {max(ms):.1f} at most', mean < 25 and max(ms) < 60)
    for W, H in SIZES:
        sp, sn = runs[(W, H, 'spring')], runs[(W, H, 'snow')]
        diff = [(round(r['T'], 3), w, r['fig'][w]['head'], s['fig'][w]['head'], r['fig'][w]['top'], s['fig'][w]['top']) for r, s in zip(sp, sn) for w in ('her', 'him')
                if r['fig'][w]['top'] != s['fig'][w]['top'] or (r['fig'][w]['head'] != s['fig'][w]['head'] and r['arm'] == 0)]   # (once his arm is round her, his sleeve, a pixel fuller in the puffer, covers a little of her head)
        check(f'{W}x{H}: same heads and crowns in both versions at every moment', not diff, diff[:6])
    for mood in MOODS:
        a_, b_ = runs[(195, 422, mood)], runs[(422, 195, mood)]
        diff = [(round(r['T'], 3), w) for r, s in zip(a_, b_) for w in ('her', 'him') if r['fig'][w]['head'] != s['fig'][w]['head'] or r['fig'][w]['top'] != s['fig'][w]['top']]
        check(f'{mood}: same heads and crowns in the tall and the wide picture', not diff, diff[:6])
    look = [r for r in runs[(195, 422, 'spring')] if r['tag'] == 'look']
    for w in ('her', 'him'):
        hs = {r['fig'][w]['head'] for r in look}
        check(f'{w}: the head keeps its size while they look out ({sorted(hs)} px)', max(hs) - min(hs) <= 2)
    for line in (notes if a.v else []) + fails: print(line)
    print(f"\n{len(notes)}/{len(notes) + len(fails)} passed"); sys.exit(1 if fails else 0)


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--t1', type=float, default=45); ap.add_argument('--fps', type=float, default=24); ap.add_argument('-v', action='store_true'); ap.add_argument('--frames-only', action='store_true')
    asyncio.run(main(ap.parse_args()))
