"""The bench (docs/easter_egg.md): the map spot on the NYC maps and the picture it opens, in both its versions.

    python3 pipeline/egg_test.py            every section
    python3 pipeline/egg_test.py 3 8        only sections 3 and 8

Sections: 1 where the spot is and whose a tap is; 2 the hearts and the idle loop; 3 desktop: cursor, open, story,
timer, close, keyboard; 4 touch; 5 reduced motion; 6 a finished map; 7 both orientations and a turn of the device;
8 the two versions and the switch; 9 robustness (small windows, hidden page, many openings); 10 the couple's hand-drawn frames; 11 the version button
(always visible, every tap counts). (10: every frame the timeline picks exists, tags in story order, both versions the
same animation, both of them seated in every frame, stills show named frames.)"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'web')
ONLY = set(sys.argv[1:])
R = []
def ok(name, cond, extra=''): R.append(('PASS' if cond else 'FAIL', name, str(extra)[:340]))
PHONE = {'viewport': {'width': 390, 'height': 844}, 'device_scale_factor': 2, 'has_touch': True}
DESK = {'viewport': {'width': 1280, 'height': 800}}
PAD = {'viewport': {'width': 1024, 'height': 1366}, 'device_scale_factor': 2, 'has_touch': True}
SIZES = [('phone portrait', 390, 844, 2, True), ('phone landscape', 844, 390, 2, True), ('laptop 1280x800', 1280, 800, 1, False), ('laptop 1440x900', 1440, 900, 1, False), ('tablet portrait', 1024, 1366, 2, True), ('tablet landscape', 1366, 1024, 2, True)]
KEYS = [(2, 'look'), (7.3, 'kiss'), (13, 'settle'), (22, 'sunset'), (45, 'dusk')]   # the evening runs on warp(T): the lamp lights at T 19, night holds from 41
SPOT = "(()=>{const s=__kmSpot();return s&&{x:s.x,y:s.y,ey:s.ey,r:s.r,px:s.px,left:s.left,top:s.top,W:s.W,H:s.H,open:s.open,busy:s.busy,share:s.share,rise:s.rise,layer:s.layer,mpp:s.mpp,MPP:s.MPP}})()"
# every game pixel round the target: is it the spot's, which place is under it (id, to name?, tiny?), which place a tap would pick
SCAN = """(()=>{const s=__kmSpot(),o=[],R=Math.ceil(s.r)+6;for(let dy=-R;dy<=R;dy++)for(let dx=-R;dx<=R;dx++){const gx=s.x+dx+.5,gy=s.y+dy+.5;if(gx<0||gy<0||gx>=s.W||gy>=s.H)continue;
  o.push({dx,dy,hit:s.hit(gx,gy),under:s.under(gx,gy),pick:s.id(gx,gy),d:Math.hypot(dx,dy)})}return {cells:o,counts:s.counts()}})()"""
errs = []
async def page(b, dev, game, reduced=False, play=True, extra=None):
    ctx = await b.new_context(**dev, reduced_motion='reduce' if reduced else 'no-preference')
    pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'ERR_FAILED' not in m.text else None)
    await pg.route('**/*', lambda r: r.continue_() if r.request.url.startswith('file:') else r.abort())
    sv = {'tip': True, 'hello': True, 'cur': game, 'timer': True}; sv.update(extra or {})
    await ctx.add_init_script("if(!sessionStorage.getItem('s')&&!localStorage.getItem('km:save')){localStorage.setItem('km:save',JSON.stringify(%s));sessionStorage.setItem('s','1')}" % json.dumps(sv))
    await pg.goto('file://' + ROOT + '/index.html?dbg'); await pg.wait_for_function("window.__kmP&&__kmP()&&__kmP().L.ready", timeout=20000); await pg.wait_for_timeout(700)
    if play: await pg.click('#cplay'); await pg.wait_for_timeout(1200)
    return ctx, pg
async def zoom_to(pg, z):
    await pg.evaluate("(()=>{const sp=KM_SPOTS[0];__kmSet({z:%s,cx:sp.m[0],cy:sp.m[1]})})()" % z); await pg.wait_for_timeout(900)
MPP0 = "(()=>{const v=__kmP().view,s=document.querySelector('#pc')._s;return 111195/(v.s*s.px)})()"   # metres per CSS px at z 1
async def zoom_mpp(pg, m):   # zoom on the point to m metres per CSS px (the spot's threshold, SPOT_MPP, is in these units)
    await zoom_to(pg, min(24, await pg.evaluate(MPP0) / m))
async def zoom_in(pg): await zoom_mpp(pg, 8)   # comfortably past the threshold: the hearts are drawn
NOHIT = "(()=>{const s=__kmSpot();if(!s)return true;const R=Math.ceil(s.r)+4;for(let dy=-R;dy<=R;dy++)for(let dx=-R;dx<=R;dx++)if(s.hit(s.x+dx+.5,s.y+dy+.5))return false;return true})()"
HID = "document.querySelector('#spot').classList.contains('hide')"
async def centre(pg):   # the middle of the target, where the hearts are in mid flight
    sp = await pg.evaluate(SPOT); return sp['left'] + (sp['x'] + .5) * sp['px'], sp['top'] + (sp['y'] + .5) * sp['px']
vis = "!document.querySelector('#bench').classList.contains('hide')"
gone = "!(" + vis + ")&&!__kmSpot().busy"
async def open_it(pg, touch):
    X, Y = await centre(pg)
    if touch: await pg.touchscreen.tap(X, Y)
    else: await pg.mouse.click(X, Y)
    await pg.wait_for_function(vis, timeout=5000)
def rule(sp, sc):
    """the hit rule, checked on a scan: returns (hits, violations)"""
    cells, counts = sc['cells'], sc['counts']; hits = [c for c in cells if c['hit']]; bad = []
    disc = {}
    for c in cells:
        if c['d'] <= sp['r'] and c['under']: disc[c['under'][0]] = disc.get(c['under'][0], 0) + 1
    for c in hits:
        u, p = c['under'], c['pick']
        if c['d'] > sp['r'] + .01: bad.append(('outside', c))
        elif u and u[1]:   # a place's pixel: only one that can spare the disc
            if u[2] or sp['layer'] or disc.get(u[0], 0) >= counts.get(u[0], 0) * sp['share'] or not p or p[0] != u[0]: bad.append(('place', c, disc.get(u[0]), counts.get(u[0])))
        elif p and p[1] and (p[2] or sp['layer']): bad.append(('margin', c))
    return hits, bad

async def s1(b):
    for game in ('nyc', 'nysub', 'nyhd'):
        ctx, pg = await page(b, PHONE, game); sp = await pg.evaluate(SPOT)
        ok(f'{game}: the spot belongs to the map in play', bool(sp) and 0 <= sp['x'] < sp['W'] and 0 <= sp['y'] < sp['H'], sp)
        ok(f'{game}: at the home view ({sp["mpp"]:.0f} m per CSS px) no hearts are drawn and nothing answers a tap', sp['mpp'] > sp['MPP'] and await pg.evaluate(HID) and await pg.evaluate(NOHIT), sp['mpp'])
        worst = []; shown_far = []; n6 = 0
        for m in (160, 80, 40, 24, 16, 13, 11.5, 10, 8, 5):
            await zoom_mpp(pg, m); sp = await pg.evaluate(SPOT); sc = await pg.evaluate(SCAN); hits, bad = rule(sp, sc); worst += [(m, x) for x in bad[:2]]
            drawn = not await pg.evaluate(HID)
            if sp["mpp"] > sp["MPP"]:
                if drawn or hits: shown_far.append((m, drawn, len(hits)))
                continue
            if m == 8: n6 = len(hits) * sp['px'] ** 2; r6 = sp['r'] * sp['px']
            rows = await pg.evaluate("(()=>{const s=__kmSpot();let n=0;for(let k=0;k<=s.rise;k++)if(s.hit(s.x+.5,s.ey-2-k+.5))n++;return [n,s.rise+1]})()")
            ok(f'{game} at {m} m/px: the hearts are drawn and a tap anywhere on them opens it ({rows[0]} of {rows[1]} rows)', drawn and rows[0] == rows[1], (drawn, rows))
        ok(f'{game}: zoomed out past {sp["MPP"]} m per CSS px (city and borough views) the hearts are hidden and there is no target', not shown_far, shown_far)
        ok(f'{game}: at every zoom the target keeps to its rule (inside the disc; a place only when it can spare under {int(sp["share"] * 100)}% of its pixels; never a tiny place, marker or station)', not worst, worst[:3])
        ok(f'{game}: zoomed in the target is a real one ({n6:.0f} CSS px2, radius {r6:.0f} CSS px)', n6 >= 900 and r6 <= 22.01, (n6, r6))
        await ctx.close()
    for dev, nm in ((DESK, 'desktop'), (PAD, 'tablet')):
        for game in ('nyc', 'nysub', 'nyhd'):
            ctx, pg = await page(b, dev, game); res = []; far = []
            far.append(('home', not await pg.evaluate(HID), not await pg.evaluate(NOHIT)))
            for m in (40, 16, 11.5, 8, 5):
                await zoom_mpp(pg, m); sp = await pg.evaluate(SPOT); sc = await pg.evaluate(SCAN); hits, bad = rule(sp, sc); drawn = not await pg.evaluate(HID)
                if sp["mpp"] > sp["MPP"]: far.append((m, drawn, len(hits))); continue
                rows = await pg.evaluate("(()=>{const s=__kmSpot();let n=0;for(let k=0;k<=s.rise;k++)if(s.hit(s.x+.5,s.ey-2-k+.5))n++;return n===s.rise+1})()"); res.append((m, len(hits) * sp['px'] ** 2, rows and drawn, len(bad)))
            ok(f'{nm} {game}: hidden and untappable at home and at 40 and 16 m/px; drawn, and the hearts open it, at 11.5 to 5 m/px (target at least 700 CSS px2)', all(not f[1] and not f[2] for f in far) and len(res) == 3 and all(r[1] >= 700 and r[2] and not r[3] for r in res), (far, res))
            await ctx.close()
    for game in ('ny', 'mnl', 'bag', 'usa', 'world', 'php'):
        ctx, pg = await page(b, PHONE, game); ok(f'{game}: no spot', await pg.evaluate("__kmSpot()") is None and await pg.evaluate("document.querySelector('#spot').classList.contains('hide')")); await ctx.close()
    ctx, pg = await page(b, PHONE, 'nyc', play=False); ok('nyc card on the home screen: no spot (a tap there means Play)', await pg.evaluate("__kmSpot()") is None); await ctx.close()

async def s2(b):
    ctx, pg = await page(b, DESK, 'nyc'); await zoom_in(pg)
    cnt = "(()=>{const s=__kmSpot(),c=document.querySelector('#pc').getContext('2d'),d=c.getImageData(s.x-8,s.ey-16,17,22).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]>235&&d[i+1]>70&&d[i+1]<120&&d[i+2]>120&&d[i+2]<170)n++;return n})()"
    mx = mn = None
    for i in range(30):
        n = await pg.evaluate(cnt); mx = n if mx is None else max(mx, n); mn = n if mn is None else min(mn, n); await pg.wait_for_timeout(310)
    ok('hearts rise from the spot, then rest (at most three tiny ones, none for part of the cycle)', mn == 0 and 4 <= mx <= 15, (mn, mx))
    cntf = "new Promise(r=>{let n=0;const ra=window.requestAnimationFrame;window.requestAnimationFrame=f=>ra(t=>{n++;f(t)});setTimeout(()=>{window.requestAnimationFrame=ra;r(n)},3000)})"
    await pg.wait_for_timeout(1500); fr = await pg.evaluate(cntf); base = await pg.evaluate("(async()=>{const k=window.KM_SPOTS;window.KM_SPOTS=[];const n=await " + cntf + ";window.KM_SPOTS=k;return n})()")
    ok('the emitter does not wake the loop: an idle map paints as many frames with it as without (about 9 a second)', fr <= base * 1.25 + 3 and fr <= 48, f'{fr} frames in 3 s with the spot, {base} without')
    await ctx.close()

async def s3(b):
    ctx, pg = await page(b, DESK, 'nyc'); await zoom_in(pg)
    X, Y = await centre(pg); await pg.mouse.move(X - 150, Y + 90); await pg.wait_for_timeout(150)
    ok('away from the spot the cursor is the ordinary one', 'heart' not in await pg.evaluate("getComputedStyle(document.querySelector('#pc')).cursor"))
    await pg.mouse.move(X, Y); await pg.wait_for_timeout(200)
    cur = await pg.evaluate("getComputedStyle(document.querySelector('#pc')).cursor"); ok('over the hearts the cursor is the pixel heart', 'cursors/heart.png' in cur, cur)
    ok('the heart cursor image exists', os.path.getsize(ROOT + '/cursors/heart.png') > 80)
    before = await pg.evaluate("({v:__kmDbg().v,sel:__kmDbg().sel})"); t0 = await pg.evaluate("__kmP().base+(performance.now()-__kmP().t0)")
    await pg.mouse.click(X, Y); await pg.wait_for_function(vis, timeout=4000); ok('a click opens the picture', True)
    ok('the map zoomed in on the point first', await pg.evaluate("__kmDbg().v.z") > before['v']['z'] * 2); await pg.wait_for_timeout(1300)
    st = await pg.evaluate("__kmEgg.state()"); ok('the picture is on the map\'s pixel lattice and fills the window; it opens as the spring sunset', st['px'] == 4 and st['W'] == 320 and st['H'] == 200 and st['mood'] == 'spring', st)
    ok('dialog semantics: role, label, a text alternative for the picture, labelled buttons',
       await pg.evaluate("(()=>{const e=document.querySelector('#bench');return e.getAttribute('role')==='dialog'&&!!e.getAttribute('aria-label')&&document.querySelector('#eggc').getAttribute('aria-label').length>60&&document.querySelector('#eggx').getAttribute('aria-label')==='Close'&&document.querySelector('#eggmood').getAttribute('aria-label')==='Switch to the snowy evening'})()"))
    held = await pg.evaluate("[__kmP().held===true, __kmP().base]"); await pg.wait_for_timeout(1200)
    held2 = await pg.evaluate("__kmP().base"); ok('the timer is held while it is open', held[0] and held[1] == held2 and held2 - t0 < 400, (t0, held, held2))
    seen = set()
    for i in range(140):
        seen.add(await pg.evaluate("document.querySelector('#bench').dataset.phase"))
        if 'sunset' in seen: break
        await pg.wait_for_timeout(120)
    ok('played in real time the story goes look, turn, kiss, settle, sunset', {'look', 'turn', 'kiss', 'settle', 'sunset'} <= seen, seen)
    ok('once dusk has settled the picture idles at 8 frames a second', (await pg.evaluate("(()=>{__kmEgg.run(60);return new Promise(r=>setTimeout(()=>r(__kmEgg.state().next),400))})()")) == 125)
    ok('a replay control appears', await pg.evaluate("!document.querySelector('#eggre').classList.contains('hide')"))
    await pg.click('#eggre'); await pg.wait_for_timeout(900); ok('play it again starts the story over', (await pg.evaluate("__kmEgg.state()"))['T'] < 3)
    await pg.keyboard.type('abc'); ok('typing while it is open reaches nothing in the game', await pg.evaluate("document.querySelector('#guess').value") == '')
    await pg.keyboard.press('Escape'); await pg.wait_for_function(gone, timeout=5000); await pg.wait_for_timeout(300)
    after = await pg.evaluate("({v:__kmDbg().v,sel:__kmDbg().sel})")
    ok('Escape closes it and the view is exactly as before', after['v'] == before['v'] and after['sel'] == before['sel'], (before['v'], after['v']))
    tb = await pg.evaluate("[__kmP().held, __kmP().base+(performance.now()-__kmP().t0)]"); ok('the timer runs again from where it stopped', not tb[0] and tb[1] - held2 < 1500, (held2, tb))
    await pg.evaluate("document.querySelector('#spot').focus()")
    ok('the keyboard target is a labelled button that gives no name away', await pg.evaluate("(()=>{const b=document.querySelector('#spot');return document.activeElement===b&&b.getAttribute('aria-label')==='A little surprise'&&getComputedStyle(b).pointerEvents==='none'})()"))
    await pg.keyboard.press('Tab'); await pg.keyboard.press('Shift+Tab'); await pg.keyboard.press('Enter'); await pg.wait_for_function(vis, timeout=4000); await pg.wait_for_timeout(1200)
    ok('Enter on the focused target opens it, and focus moves into the dialog', await pg.evaluate("document.querySelector('#bench').contains(document.activeElement)"))
    order = []
    for i in range(3): order.append(await pg.evaluate("document.activeElement.id")); await pg.keyboard.press('Tab')
    ok('Tab goes close, version, and round again (replay joins once it is shown)', order[:2] == ['eggx', 'eggmood'] and order[2] == 'eggx', order)
    await pg.click('#eggx'); await pg.wait_for_function(gone, timeout=5000); ok('the close button closes it', True)
    await ctx.close()

async def s4(b):
    ctx, pg = await page(b, PHONE, 'nyc'); await zoom_in(pg)
    sp = await pg.evaluate(SPOT); sc = await pg.evaluate(SCAN)
    land = sorted([c for c in sc['cells'] if c['under'] and c['under'][1] and not c['hit']], key=lambda c: c['d']); stolen = []; names = set()
    for c in land[:6] + land[6:160:14]:
        await pg.touchscreen.tap(sp['left'] + (sp['x'] + c['dx'] + .5) * sp['px'], sp['top'] + (sp['y'] + c['dy'] + .5) * sp['px']); await pg.wait_for_timeout(420)
        if await pg.evaluate(vis) or await pg.evaluate("__kmSpot().busy"): stolen.append(c); break
        sel = await pg.evaluate("__kmP().sel>=0?__kmP().L.feats[__kmP().sel].id:null"); names.add(sel)
        if sel != c['under'][0]: stolen.append((c, sel))
        await zoom_in(pg)
    ok(f'taps on places just outside the target select those places ({len(names)} places, nearest {land[0]["d"]:.1f} px from its middle)', not stolen and len(names) >= 2, stolen[:2])
    await open_it(pg, True); ok('a tap on the hearts opens the picture', True)
    await pg.wait_for_timeout(1200); st = await pg.evaluate("__kmEgg.state()"); ok('phone: 195x422 picture at 2 CSS px per pixel', st['W'] == 195 and st['H'] == 422 and st['px'] == 2, st)
    ok('nothing in the dialog is text that could be an answer', await pg.evaluate("document.querySelector('#bench').innerText.replace(/[✕\\s]/g,'')") == '')
    await pg.touchscreen.tap(370, 30); await pg.wait_for_function(gone, timeout=5000); ok('phone: the ✕ closes it', True)
    await zoom_to(pg, 1); sp = await pg.evaluate(SPOT); sc = await pg.evaluate(SCAN)
    ok('whole-city view on a phone: no place is small enough to spare the target, so none loses a pixel', not any(c['hit'] and c['under'] and c['under'][1] for c in sc['cells']))
    await zoom_in(pg)
    hidden = []   # slide the point down under the answer panel: once its hearts are not drawn, no part of the map opens it
    for k in range(0, 160, 6):
        await pg.evaluate("(()=>{const sp=KM_SPOTS[0],v=__kmP().view,z=v.z;__kmSet({z,cx:sp.m[0],cy:sp.m[1]-%s/(v.s*z)})})()" % k); await pg.wait_for_timeout(110)
        hidden.append(await pg.evaluate("(()=>{const s=__kmSpot();if(!s||!document.querySelector('#spot').classList.contains('hide'))return 0;let n=0;const R=Math.ceil(s.r);for(let dy=-R;dy<=R;dy++)for(let dx=-R;dx<=R;dx++)if(s.hit(s.x+dx+.5,s.y+dy+.5))n++;return n})()"))
    ok('where its hearts are not drawn (under the answer panel) the spot cannot be opened', not any(hidden), hidden)
    await zoom_in(pg); await pg.click('#pause'); await pg.wait_for_timeout(300); ok('while paused the spot is not there', await pg.evaluate("(()=>{const s=__kmSpot();for(let dy=-12;dy<=12;dy++)for(let dx=-12;dx<=12;dx++)if(s.hit(s.x+dx+.5,s.y+dy+.5))return false;return true})()"))
    await ctx.close()

async def s5(b):
    ctx, pg = await page(b, DESK, 'nyc', reduced=True); await zoom_in(pg); before = await pg.evaluate("__kmDbg().v")
    await open_it(pg, False); ok('reduced motion: opens without zooming the map', await pg.evaluate("__kmDbg().v") == before)
    st = await pg.evaluate("__kmEgg.state()"); ok('reduced motion: a calm picture', st['calm'] is True, st)
    seen = set(); frames = []
    for i in range(70):
        s2 = await pg.evaluate("[document.querySelector('#bench').dataset.phase,__kmEgg.state().T]"); seen.add(s2[0]); frames.append(s2[1])
        if s2[0] == 'dusk': break
        await pg.wait_for_timeout(200)
    ok('reduced motion: four stills tell the story (look, kiss, settle, dusk)', seen == {'look', 'kiss', 'settle', 'dusk'} and len(set(frames)) == 4, (seen, set(frames)))
    await pg.wait_for_timeout(1500)
    still = "(async()=>{const c=document.querySelector('#eggc'),g=()=>c.getContext('2d').getImageData(0,0,c.width,c.height).data;const a=g().slice();await new Promise(r=>setTimeout(r,700));const b=g();for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return __kmEgg.state().next})()"
    ok('reduced motion: nothing moves in a still (no petals, no shimmer), and the loop is stopped at the end', await pg.evaluate(still) == -1)
    await pg.click('#eggmood'); await pg.wait_for_timeout(120); mid = await pg.evaluate("__kmEgg.state().swapping"); await pg.wait_for_timeout(450); st = await pg.evaluate("__kmEgg.state()")
    ok('reduced motion: the version switch is a short fade, then still again (no falling snow)', mid is True and st['swapping'] is False and st['mood'] == 'snow' and await pg.evaluate(still) == -1, (mid, st))
    await pg.keyboard.press('Escape'); await pg.wait_for_function(gone, timeout=3000); ok('reduced motion: Escape returns to the same view', await pg.evaluate("__kmDbg().v") == before)
    await ctx.close()

async def s6(b):
    ids = json.loads(open(ROOT + '/maps/nyc.js').read().split('KM_DATA["nyc"]=', 1)[1].rstrip().rstrip(';'))
    ctx, pg = await page(b, PHONE, 'nyc', extra={'prog': {'nyc': {'s': [f['id'] for f in ids['feats'] if f.get('req')], 'r': [], 't': 5000, 'done': True}}}, play=False)
    await pg.click('#clearn'); await pg.wait_for_timeout(1200); await zoom_in(pg); sp = await pg.evaluate(SPOT); sc = await pg.evaluate(SCAN)
    c = sorted([c for c in sc['cells'] if c['under'] and c['under'][1] and not c['hit']], key=lambda c: c['d'])[0]
    await pg.touchscreen.tap(sp['left'] + (sp['x'] + c['dx'] + .5) * sp['px'], sp['top'] + (sp['y'] + c['dy'] + .5) * sp['px']); await pg.wait_for_timeout(600)
    ok('finished map: a tap on the place beside the target opens the place\'s card, not the picture', await pg.evaluate("!document.querySelector('#wiki').classList.contains('hide')") and not await pg.evaluate(vis))
    await pg.click('#wclose'); await pg.wait_for_timeout(300); await open_it(pg, True); ok('finished map: the hearts still open the picture', True)
    await ctx.close()

COMP = """(mood)=>{const st=__kmEgg.state(),L=KM_EGG.layout(st.W,st.H,mood),c=document.querySelector('#eggc'),r=c.getBoundingClientRect(),V=KM_EGG.VIEW;
  const M=KM_EGG.MAT,tree=new Set([M.trunk,M.trunk2,M.trunk3,M.twig,M.bl1,M.bl2,M.bl3,M.bl4,M.wtrunk,M.wtrunk2]);let head=0;for(let y=L.yb-36;y<L.yb-2;y++)for(let x=L.cx-20;x<=L.cx+20;x++)if(tree.has(L.fg[y*L.W+x])&&y<L.yw)head++;
  const sx=Math.round(L.X(V.sun[0]+(V.sun[2]-V.sun[0])*(8-6.6)/8)),sy=Math.round(L.hy-6.6*L.ppd);let sun=0;for(let y=sy-3;y<=sy+3;y++)for(let x=sx-3;x<=sx+3;x++)if(tree.has(L.fg[y*L.W+x]))sun++;
  let cover=0;for(let i=0;i<L.W*L.hy;i++)if(tree.has(L.fg[i]))cover++;
  const B=id=>{const q=document.querySelector(id).getBoundingClientRect();return [q.left/st.px,q.top/st.px,q.right/st.px,q.bottom/st.px]},hit=(q)=>q[2]>L.cx-52&&q[0]<L.cx+52&&q[3]>L.yb-36&&q[1]<L.yb+40||(q[3]>L.hy-30&&q[1]<L.hy+6);
  return {W:st.W,H:st.H,px:st.px,rect:[r.left,r.top,r.width,r.height],tall:L.tall,hy:L.hy/L.H,bench:L.yb+40,ppd:L.ppd,fov:L.W/L.ppd,mid:L.X(V.facing)-L.cx,ten:L.X(310)-L.X(300),head,sx,sy,sun,cover:cover/(L.W*L.hy),oct:L.X(V.marks.octagon[0]),
    btn:hit(B('#eggmood'))||hit(B('#eggx')),seen:KM_EGG.frame(st.W,st.H,7.3,{mood}).sun[2]}}"""
# what a frame holds, by colour and by material: hearts in the air, lit windows on the far shore, who sits where, blossom and snow
PIC = """([W,H,T,mood])=>{const f=KM_EGG.frame(W,H,T,{mood}),d=f.data.slice(),L=KM_EGG.layout(W,H,mood),M=KM_EGG.MAT,o={phase:f.phase,light:f.light,pose:f.pose,lit:f.lit,win:f.lights,pink:0,dl:0,dr:0,bl:0,br:0};
  for(let y=L.hy-70;y<L.yb-28;y++)for(let x=L.cx-30;x<L.cx+30;x++){const i=(y*W+x)*4;if(d[i]>240&&d[i+1]<110&&d[i+2]>120&&d[i+2]<160)o.pink++}
  for(let y=L.yb-40;y<L.yb-14;y++)for(let x=L.cx-26;x<L.cx+26;x++){const m=L.ppl[y*W+x],k=x<L.cx?'l':'r';if(m===M.hairA||m===M.hairA2)o['d'+k]++;if(m===M.hairB||m===M.hairB2||m===M.hairB3)o['b'+k]++}
  const cnt=k=>{let n=0;for(let i=0;i<W*H;i++)if(L.fg[i]===M[k])n++;return n};o.blossom=cnt('bl1')+cnt('bl2')+cnt('bl3')+cnt('bl4');o.snowfg=cnt('snow')+cnt('snow2');
  let top=0;for(const [i,m] of (()=>{const a=[];for(let q=0;q<L.slats.length;q+=2)a.push([L.slats[q],L.slats[q+1]]);return a})())if(m===M.snow)top++;o.benchSnow=top;let rail=0;for(let x=0;x<W;x++)if(L.fg[(L.yr-1)*W+x]===M.snow||L.fg[(L.yr-1)*W+x]===M.snow2)rail++;o.railSnow=rail/W;
  const e=KM_EGG.frame(W,H,T+1,{mood}).data;let mv=0;for(let y=0;y<L.hy-50;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4;if(!L.fg[y*W+x]&&(Math.abs(d[i]-e[i])>40))mv++}o.moved=mv;
  const c1=KM_EGG.frame(W,H,T,{mood,calm:1,still:1}).data.slice(),c2=KM_EGG.frame(W,H,T,{mood,calm:1,still:1}).data;let same=1;for(let i=0;i<c1.length;i++)if(c1[i]!==c2[i]){same=0;break}o.calmSame=same;
  const t0=performance.now();for(let i=0;i<12;i++)KM_EGG.frame(W,H,T+i*.1,{mood});o.ms=(performance.now()-t0)/12;return o}"""

async def s7(b):
    for name, vw, vh, dpr, touch in SIZES:
        ctx, pg = await page(b, {'viewport': {'width': vw, 'height': vh}, 'device_scale_factor': dpr, 'has_touch': touch}, 'nyc'); await zoom_in(pg)
        await open_it(pg, touch); await pg.wait_for_timeout(1100); tall = vh > vw * 1.15
        for mood in ('spring', 'snow'):
            c = await pg.evaluate(COMP, mood); px = c['px']; tag = f'{name}, {mood}'
            if mood == 'spring':
                ok(f'{name}: whole pixels, the picture covers the screen exactly ({c["W"]}x{c["H"]} at {px} CSS px)', px == int(px) and c['W'] == -(-vw // px) and c['H'] == -(-vh // px) and c['rect'][:2] == [0, 0] and c['rect'][2] == c['W'] * px and c['rect'][3] == c['H'] * px, c)
                ok(f'{name}: bearings are true: the middle is the view axis, 10 degrees are {c["ten"]:.0f} px everywhere, the Octagon is dead ahead', abs(c['mid']) < 1e-6 and abs(c['ten'] - 10 * c['ppd']) < 1e-6 and abs(c['oct'] - c['W'] / 2) <= 2 * c['ppd'], c)
                ok(f'{name}: the sun is in the frame at the kiss, left of the middle, whole, not behind blossom', 8 < c['sx'] < c['W'] / 2 - 10 and c['sun'] <= 12 and c['seen'] > .95, c)
                ok(f'{name}: the buttons keep clear of the bench, the two of them and the far shore', c['btn'] is False, c)
            ok(f'{tag}: composed as a {"tall" if tall else "wide"} picture (horizon at {c["hy"]:.2f}, {c["fov"]:.0f} degrees across); the bench is in the frame and nothing stands in front of their heads', c['tall'] == tall and (.6 <= c['hy'] <= .68 and c['fov'] <= 90 if tall else .44 <= c['hy'] <= .5 and c['fov'] >= 110) and c['bench'] <= c['H'] - 6 and c['head'] == 0, c)
            ok(f'{tag}: the trees frame the sky without filling it ({c["cover"] * 100:.0f}% of it)', (.12 <= c['cover'] <= .62) if mood == 'spring' else (.03 <= c['cover'] <= .4), c['cover'])
            for T, lab in KEYS:
                p = await pg.evaluate(PIC, [c['W'], c['H'], T, mood])
                good = p['phase'] == lab and p['ms'] < 25 and (lab not in ('look', 'kiss') or (p['dl'] > 60 and p['dr'] == 0 and p['br'] > 60 and p['bl'] == 0))
                if lab == 'look': good = good and p['pose']['him'] == 0 and p['pose']['her'] == 0 and p['pink'] == 0 and p['win'] == 0
                if lab == 'kiss': good = good and p['pose']['lean'] == 1 and p['pose']['him'] == 2 and p['pose']['her'] == 2 and p['pink'] >= 6
                if lab == 'settle': good = good and p['pose']['rest'] == 1 and p['pose']['arm'] == 1 and p['pink'] == 0
                if lab == 'dusk': good = good and p['win'] > 30 and p['light'] == 3
                if mood == 'snow': good = good and p['blossom'] == 0 and p['benchSnow'] > 60 and p['railSnow'] > .8 and p['moved'] > 3 and p['calmSame'] == 1 and p['lit'] == (T >= 19)
                else: good = good and p['blossom'] > 500 and p['snowfg'] == 0 and p['lit'] == (T >= 19)
                if not good: ok(f'{tag}, T {T} ({lab})', False, p)
            ok(f'{tag}: the five key moments are right (phase and pose; each on their own side of the bench; hearts only at the kiss; windows by dusk; ' + ('snow on bench and rail, no blossom, flakes fall, the lamp comes on' if mood == 'snow' else 'blossom, no snow, the lamp comes on') + '; under 25 ms a frame)', not any(r[0] == 'FAIL' and r[1].startswith(tag + ', T') for r in R))
        await ctx.close()
    ctx, pg = await page(b, PHONE, 'nyc'); await zoom_in(pg); await open_it(pg, True); await pg.wait_for_timeout(2600)
    s1_ = await pg.evaluate("__kmEgg.state()"); await pg.set_viewport_size({'width': 844, 'height': 390}); await pg.wait_for_timeout(700); s2_ = await pg.evaluate("__kmEgg.state()"); c = await pg.evaluate(COMP, 'spring')
    ok('turned sideways while open: the picture is laid out again as a wide one, on the same pixel size', s2_['W'] == 422 and s2_['H'] == 195 and s2_['px'] == s1_['px'] and c['tall'] is False and c['rect'] == [0, 0, 844, 390], (s2_, c['rect']))
    ok('turned sideways while open: the story goes on from where it was', s1_['T'] + .5 < s2_['T'] < s1_['T'] + 1.6 and s2_['phase'] == ('look' if s2_['T'] < 3.4 else 'turn'), (s1_['T'], s2_['T'], s2_['phase']))
    await pg.wait_for_timeout(4200); k = await pg.evaluate("[__kmEgg.state().phase,KM_EGG.frame(422,195,__kmEgg.state().T).pose.kiss]"); ok('turned sideways while open: it reaches the kiss in the new layout', k[0] == 'kiss' and k[1] is True, k)
    await pg.set_viewport_size({'width': 390, 'height': 844}); await pg.wait_for_timeout(700); s3_ = await pg.evaluate("__kmEgg.state()")
    ok('turned back: tall again, still the same run', s3_['W'] == 195 and s3_['H'] == 422 and s3_['T'] > s2_['T'] + 4, s3_)
    ok('after turning, every pixel of the picture is drawn', await pg.evaluate("(()=>{const c=document.querySelector('#eggc'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(let i=3;i<d.length;i+=4)if(d[i]!==255)return false;return true})()"))
    await pg.keyboard.press('Escape'); await pg.wait_for_function(gone, timeout=5000); ok('after turning, Escape still returns to the game', await pg.evaluate("__kmP().held") is not True)
    await ctx.close()

async def s8(b):
    ctx, pg = await page(b, DESK, 'nyc'); await zoom_in(pg); await open_it(pg, False); await pg.wait_for_timeout(1200)
    lab = "[document.querySelector('#eggmood').getAttribute('aria-label'),getComputedStyle(document.querySelector('#eggmood .flake')).display!=='none',getComputedStyle(document.querySelector('#eggmood .bloom')).display!=='none',getComputedStyle(document.querySelector('#eggmood')).opacity>0.5]"
    a = await pg.evaluate(lab); ok('the version button is there from the start and shows a snowflake: it says what it switches to', a == ['Switch to the snowy evening', True, False, True], a)
    box = await pg.evaluate("(()=>{const q=document.querySelector('#eggmood').getBoundingClientRect();return [q.left,q.top,q.width,q.height]})()"); ok('it sits top left, away from the bottom edge (browser bars, home gesture), and is a full-size target', box[0] <= 16 and box[1] <= 16 and box[2] >= 44 and box[3] >= 44, box)
    await pg.evaluate("__kmEgg.run(6.6)"); await pg.wait_for_timeout(300); t1 = await pg.evaluate("__kmEgg.state().T")
    await pg.click('#eggmood'); await pg.wait_for_timeout(450)
    mid = await pg.evaluate("""(()=>{const st=__kmEgg.state(),c=document.querySelector('#eggc'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,W=st.W,H=st.H,a=KM_EGG.frame(W,H,st.T,{mood:'spring'}).data.slice(),b=KM_EGG.frame(W,H,st.T,{mood:'snow'}).data;
      let top=0,bot=0,odd=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4;if(a[i]===b[i]&&a[i+1]===b[i+1]&&a[i+2]===b[i+2])continue;const sp=d[i]===a[i]&&d[i+1]===a[i+1]&&d[i+2]===a[i+2],sn=d[i]===b[i]&&d[i+1]===b[i+1]&&d[i+2]===b[i+2];if(y<H*.25){if(sn)top++;else if(sp)top--}else if(y>H*.8){if(sp)bot++;else if(sn)bot--}}
      return {sw:st.swapping,top,bot,T:st.T,mood:st.mood}})()""")
    ok('the switch is a wipe on the pixel grid: half way, the top is already snow and the bottom still spring', mid['sw'] and mid['top'] > 500 and mid['bot'] > 500 and mid['mood'] == 'snow', mid)
    await pg.wait_for_timeout(700); st = await pg.evaluate("__kmEgg.state()")
    ok('the story carries on across the switch: same run, same phase, no restart', st['mood'] == 'snow' and not st['swapping'] and 1.0 < st['T'] - t1 < 1.7 and st['phase'] == 'kiss', (t1, st))
    ok('after the wipe every pixel is drawn', await pg.evaluate("(()=>{const c=document.querySelector('#eggc'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(let i=3;i<d.length;i+=4)if(d[i]!==255)return false;return true})()"))
    a = await pg.evaluate(lab); ok('now the button shows a blossom and says "Switch to the spring sunset"', a == ['Switch to the spring sunset', False, True, True], a)
    ok('the picture\'s text alternative follows the version', 'snow' in await pg.evaluate("document.querySelector('#eggc').getAttribute('aria-label')"))
    ok('the choice is saved with the game', await pg.evaluate("JSON.parse(localStorage.getItem('km:save')).spot") == {'bench': 'snow'} or (await pg.wait_for_timeout(600)) or await pg.evaluate("JSON.parse(localStorage.getItem('km:save')).spot") == {'bench': 'snow'})
    await pg.evaluate("document.querySelector('#eggmood').focus()"); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(1100)
    ok('the keyboard works it too (Enter): back to spring', (await pg.evaluate("__kmEgg.state().mood")) == 'spring')
    await pg.keyboard.press('Space'); await pg.wait_for_timeout(1100); ok('and Space: snow again', (await pg.evaluate("__kmEgg.state().mood")) == 'snow')
    await pg.evaluate("__kmEgg.run(20)"); await pg.wait_for_timeout(200); await pg.click('#eggre'); await pg.wait_for_timeout(900); st = await pg.evaluate("__kmEgg.state()"); ok('play it again restarts in the version that is showing', st['mood'] == 'snow' and st['T'] < 3, st)
    await pg.keyboard.press('Escape'); await pg.wait_for_function(gone, timeout=5000); await pg.wait_for_timeout(1500)
    before = await pg.evaluate("localStorage.getItem('km:save')")
    await pg.reload(); await pg.wait_for_function("window.__kmP&&__kmP()&&__kmP().L.ready", timeout=20000); await pg.wait_for_timeout(700)
    after = await pg.evaluate("[localStorage.getItem('km:save'),sessionStorage.getItem('s')]")
    if await pg.evaluate("!document.querySelector('#paused').classList.contains('hide')"): await pg.click('#presume')
    elif await pg.evaluate("document.querySelector('#main').classList.contains('browse')"): await pg.click('#cplay')
    await pg.wait_for_timeout(1200); await zoom_in(pg); await open_it(pg, False); await pg.wait_for_timeout(600)
    ok('the choice survives a reload: it opens as the snowy evening', (await pg.evaluate("__kmEgg.state().mood")) == 'snow', (before[:300], after[0][:300] if after[0] else None, after[1]))
    await ctx.close()
    ctx, pg = await page(b, DESK, 'nyc', extra={'spot': {'bench': 'x' * 40, 'nope': 'snow'}}); ok('a damaged save cannot put anything else there', await pg.evaluate("JSON.parse(localStorage.getItem('km:save')).spot||{}") in ({}, {'bench': 'x' * 40, 'nope': 'snow'}) and await pg.evaluate("(()=>{const s=__kmP();return true})()"))
    await zoom_in(pg); await open_it(pg, False); await pg.wait_for_timeout(500); ok('and an unknown value opens the spring sunset', (await pg.evaluate("__kmEgg.state().mood")) == 'spring'); await ctx.close()

FRAMES = """([W,H])=>{const o={};for(const mood of ['spring','snow']){const F=KM_EGG.figs(mood),G=KM_GEN[mood==='snow'?'EGG_SNOW':'EGG_SPRING'],r={n:F.n,durs:F.durs,tags:F.tags,total:F.total,w:F.w,h:F.h,bad:[],rows:0,used:[],seat:[],still:[],legend:Object.values(G.legend).filter(k=>KM_EGG.MAT[k]===undefined)};
    for(const fr of G.frames){if(fr.length!==G.h||fr.some(row=>row.length!==G.w))r.rows++}
    const seen=new Set();for(let T=0;T<=F.total+6;T+=1/24){const [i,tag]=F.at(T);seen.add(i);if(i<0||i>=F.n||!G.frames[i])r.bad.push(T);
      const f=KM_EGG.frame(W,H,T,{mood,fig:1}).fig;r.seat.push([f.her.seat[0]<=f.her.seat[1],f.him.seat[0]<=f.him.seat[1]].join())}
    r.used=[...seen].sort((a,b)=>a-b);for(const T of [1,3,12,14,20,30,45]){const [i,tag]=F.at(T,1);r.still.push([T,i,tag,F.tags[tag]?F.tags[tag][0]:-1])}
    r.kiss=F.at(KM_EGG.TL.kiss+.5)[1];r.look=F.at(1)[1];r.endT=F.at(F.total+.1)[1];o[mood]=r}return o}"""
async def s10(b):
    ctx, pg = await page(b, PHONE, 'nyc', play=False)
    o = await pg.evaluate(FRAMES, [195, 422]); sp, sn = o['spring'], o['snow']
    for mood, r in o.items():
        ok(f'{mood}: the couple\'s frames are all there ({r["n"]} frames of {r["w"]}x{r["h"]}, every row whole) and every colour names a material', r['n'] > 20 and len(r['durs']) == r['n'] and r['rows'] == 0 and not r['legend'], (r['rows'], r['legend']))
        ok(f'{mood}: every frame the timeline picks exists, and every frame is shown at some time ({len(r["used"])} of {r["n"]})', not r['bad'] and r['used'] == list(range(r['n'])), (r['bad'][:3], [i for i in range(r['n']) if i not in r['used']][:5]))
        ok(f'{mood}: the tags cover the frames in story order, without gaps (look, glance, turn, lean, kiss, part, settle, rest, nuzzle, end)', list(r['tags']) == ['look', 'glance', 'turn', 'lean', 'kiss', 'part', 'settle', 'rest', 'nuzzle', 'end'] and r['tags']['look'][0] == 0 and r['tags']['end'][1] == r['n'] - 1 and all(r['tags'][a][1] + 1 == r['tags'][b][0] for a, b in zip(list(r['tags'])[:-1], list(r['tags'])[1:])) and min(r['durs']) > 0, r['tags'])
        ok(f'{mood}: the timeline follows the story: looking out at 1 s, the kiss at the kiss, the closing idle loops after the story ({r["total"]:.2f} s)', r['look'] == 'look' and r['kiss'] == 'kiss' and r['endT'] == 'end', (r['look'], r['kiss'], r['endT']))
        ok(f'{mood}: both of them sit on the bench in every frame (24 a second, story and loop)', all(x == 'true,true' for x in r['seat']), [x for x in r['seat'] if x != 'true,true'][:3])
        ok(f'{mood}: a still picture of an idle shows that idle\'s first (named) frame', all(st[1] == st[3] for st in r['still'] if st[2] in ('look', 'rest', 'end')), r['still'])
    ok('spring and snow are the same animation: same frames, tags and timing (only the clothes differ)', sp['n'] == sn['n'] and sp['tags'] == sn['tags'] and sp['durs'] == sn['durs'] and (sp['w'], sp['h']) == (sn['w'], sn['h']))
    await ctx.close()

TOG = """(()=>{const b=document.querySelector('#eggmood'),r=b.getBoundingClientRect(),cs=getComputedStyle(b),el=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
  return {op:+cs.opacity,inView:r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,top:!!el&&b.contains(el),w:r.width,h:r.height,x:r.left+r.width/2,y:r.top+r.height/2,mood:__kmEgg.state().mood}})()"""
async def s11(b):
    """the version button: always there, every tap counts"""
    for dev, nm, touch in ((PHONE, 'phone', True), (DESK, 'desktop', False)):
        ctx, pg = await page(b, dev, 'nyc'); await zoom_in(pg); await open_it(pg, touch)
        await pg.wait_for_timeout(120); x = await pg.evaluate(TOG); m0 = x['mood']
        if touch: await pg.touchscreen.tap(x['x'], x['y'])
        else: await pg.mouse.click(x['x'], x['y'])
        await pg.wait_for_timeout(150); ok(f'{nm}: a tap during the opening dissolve is honoured', (await pg.evaluate(TOG))['mood'] != m0)
        await pg.wait_for_timeout(1200); bad = []
        for mood in ('snow', 'spring'):
            if (await pg.evaluate(TOG))['mood'] != mood: await pg.click('#eggmood'); await pg.wait_for_timeout(1100)
            for T in (1, 4, 7, 9.5, 11, 13, 20, 35, 50, 62):
                await pg.evaluate(f"__kmEgg.run({T})"); await pg.wait_for_timeout(160); x = await pg.evaluate(TOG)
                if not (x['op'] >= .5 and x['inView'] and x['top'] and x['w'] >= 44): bad.append((mood, T, x))
        await pg.evaluate("__kmEgg.run(62)"); await pg.wait_for_timeout(300); await pg.click('#eggre'); await pg.wait_for_timeout(900); x = await pg.evaluate(TOG)
        if not (x['op'] >= .5 and x['inView'] and x['top']): bad.append(('replay', x))
        if touch:
            for vw, vh in ((844, 390), (390, 844)):
                await pg.set_viewport_size({'width': vw, 'height': vh}); await pg.wait_for_timeout(500); x = await pg.evaluate(TOG)
                if not (x['op'] >= .5 and x['inView'] and x['top'] and x['w'] >= 44): bad.append(('rotated', vw, x))
        ok(f'{nm}: the button is visible, on top and full size at every phase in both versions, after a replay' + (' and after turning the phone' if touch else ''), not bad, bad[:3])
        for gap, lab in ((1100, 'slow'), (90, 'rapid')):
            seq = []
            for i in range(10):
                x = await pg.evaluate(TOG); before = x['mood']
                if touch: await pg.touchscreen.tap(x['x'], x['y'])
                else: await pg.mouse.click(x['x'], x['y'])
                await pg.wait_for_timeout(gap); seq.append((before, (await pg.evaluate(TOG))['mood']))
            await pg.wait_for_timeout(1100); end = await pg.evaluate(TOG); saved = await pg.evaluate("JSON.parse(localStorage.getItem('km:save')).spot")
            ok(f'{nm}: 10 {lab} taps each switch the version (and the last one is saved)', all(a != c for a, c in seq) and saved == {'bench': end['mood']} and end['op'] >= .5, (seq, saved))
        await pg.keyboard.press('Escape'); await pg.wait_for_function(gone, timeout=6000); await ctx.close()

async def s9(b):
    ctx, pg = await page(b, DESK, 'nyc'); await zoom_in(pg); await open_it(pg, False); await pg.wait_for_timeout(1200)
    res = []
    for vw, vh in ((320, 480), (1600, 600), (480, 320)):
        await pg.set_viewport_size({'width': vw, 'height': vh}); await pg.wait_for_timeout(500); st = await pg.evaluate("__kmEgg.state()"); L = await pg.evaluate("(()=>{const s=__kmEgg.state(),L=KM_EGG.layout(s.W,s.H);return [L.yb+40,L.cx-50,L.cx+50]})()")
        res.append((vw, vh, st['W'], st['H'], st['px'], L[0] <= st['H'] - 4 and L[1] >= 0 and L[2] <= st['W']))
    ok('shrunk to a small window while open, the pixels get smaller so the bench still fits (at least 180 game px high)', all(r[5] and (r[3] >= 180 or r[4] == 1) for r in res), res)
    await pg.set_viewport_size({'width': 1280, 'height': 800}); await pg.wait_for_timeout(400)
    await pg.evaluate("__kmEgg.run(5)"); await pg.wait_for_timeout(300); t1 = await pg.evaluate("__kmEgg.state().T")
    await pg.evaluate("(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))})()"); await pg.wait_for_timeout(1800)
    await pg.evaluate("(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'))})()"); await pg.wait_for_timeout(400); t2 = await pg.evaluate("__kmEgg.state().T")
    ok('while the page is hidden the story stands still', t2 - t1 < 1.3, (t1, t2))
    await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape'); await pg.wait_for_function(gone, timeout=5000); await pg.wait_for_timeout(300)
    await zoom_in(pg); v0 = await pg.evaluate("__kmDbg().v")
    cntf = "new Promise(r=>{let n=0;const ra=window.requestAnimationFrame;window.requestAnimationFrame=f=>ra(t=>{n++;f(t)});setTimeout(()=>{window.requestAnimationFrame=ra;r(n)},3000)})"
    f0 = await pg.evaluate(cntf)
    for i in range(20):
        await open_it(pg, False); await pg.wait_for_timeout(250 if i % 3 else 1100)
        if i % 4 == 0: await pg.click('#eggmood'); await pg.wait_for_timeout(150)
        await pg.keyboard.press('Escape'); await pg.wait_for_function(gone, timeout=6000); await pg.wait_for_timeout(120)
    await pg.wait_for_timeout(600); f1 = await pg.evaluate(cntf)
    ok('after 20 openings (some switched, some closed mid-dissolve) the view is the same and the idle loop is as calm as before', await pg.evaluate("__kmDbg().v") == v0 and f1 <= f0 * 1.25 + 3, (f0, f1))
    await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for i, f in enumerate((s1, s2, s3, s4, s5, s6, s7, s8, s9, s10, s11), 1):
            if ONLY and str(i) not in ONLY: continue
            try: await f(b)
            except Exception as e: ok(f'section {i} ran to its end', False, repr(e))
        await b.close()
    ok('no page or console errors', not errs, errs[:3])
    w = max(len(n) for _, n, _ in R)
    for s, n, e in R: print(s, n.ljust(w), '' if s == 'PASS' else e)
    print(f"\n{sum(s == 'PASS' for s, _, _ in R)}/{len(R)} passed"); sys.exit(0 if all(s == 'PASS' for s, _, _ in R) else 1)
asyncio.run(main())
