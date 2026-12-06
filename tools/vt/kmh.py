"""Krisha Mapper test harness (Playwright + Chromium, offline).

One Game = one browser page on one game, with the instrumentation of inject.js (virtual clock, seeded random,
per-frame capture of the pixel buffer before/after the decoration, the id raster and the view) and, when the app
has it (any commit with the ?test hook), the app's own test API window.KM_TEST (web/js/test.js).
Every interaction (mouse drag, touch drag, pinch, wheel, double tap, tap, typing, resize) goes through real browser
input, so the app's own gesture code runs. Requests outside the app folder are blocked and recorded.
"""
import asyncio, base64, json, os, re, zlib
import numpy as np
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
ROOT = os.environ.get('KM_ROOT', os.path.join(REPO, 'web'))
INJECT = open(os.path.join(HERE, 'inject.js')).read()
PULL_CHUNK = 64      # frame planes per deflated transfer (kmh.Game.cap_stop)
FALLBACK_GAMES = ['world', 'flg', 'usa', 'usc', 'ny', 'nyc', 'nysub', 'nyhd', 'phi', 'php', 'mnl', 'bag']
GLOBES = {'world', 'flg', 'usa', 'usc'}
SAME_MAP = {'flg': 'world'}   # games that are another game's map (LV src): their data is that game's file
SCENES = {'flg': 'plaza'}     # games with a scene over the map (World Flags: the UN plaza, js/plaza.js: Learn, the UN button, the finale; play is on the globe). Their map is another game's (SAME_MAP), tested there: the map suites skip them
from scenarios import VIEWPORTS

_DATA = {}


def map_data(game, root=None):
    """the game's map file as Python data (feats with id, name, req), read from disk: works on any commit"""
    game = SAME_MAP.get(game, game)
    key = (root or ROOT, game)
    if key not in _DATA:
        s = open(os.path.join(root or ROOT, 'maps', game + '.js')).read()
        m = re.search(r'KM_DATA(?:\["%s"\]|\.%s)\s*=' % (game, game), s); j = m.end()
        _DATA[key] = json.loads(s[j:].strip().rstrip(';'))
    return _DATA[key]


def req_ids(game, root=None):
    """the places to name, A-Z by name: [(id, name)]"""
    skip = {'GB-NIR'} if game == 'flg' else set()   # the flag game asks only about places with a flag of their own (app.js NO_OWN_FLAG)
    return sorted(((f['id'], f['name']) for f in map_data(game, root)['feats'] if f.get('req') and f['id'] not in skip), key=lambda x: x[1])


def subset(lst, frac):
    """the same spread-out subset as KM_TEST.solve(frac)"""
    return [x for i, x in enumerate(lst) if ((i + 1) * 0.6180339887) % 1 < frac]


class Frame:
    __slots__ = ('m', 'base', 'after', 'ids', 'fin')

    def __init__(self, m):
        self.m = m; self.base = self.after = self.ids = self.fin = None

    @property
    def W(self): return self.m['W']

    @property
    def H(self): return self.m['H']

    @property
    def view(self): return self.m['view'] or (self.m['dbg'] or {}).get('v')

    def k(self):
        v = self.view
        return v['s'] * v['z'] if v and v.get('s') else 0

    def off(self):
        v = self.view; k = self.k()
        return (v['cx'] * k - self.W / 2, v['cy'] * k - self.H / 2)

    def rgb(self, what='after'):
        a = getattr(self, what)
        return None if a is None else a.reshape(self.H, self.W, 4)[:, :, :3]

    def idmap(self):
        return None if self.ids is None else self.ids.reshape(self.H, self.W)


class Game:
    def __init__(self, session, game, vp='desktop', root=None, theme=None, save=None, clock0=False, storage=None,
                 app_clock=False, reduced=False, fresh=False, size=None, lazy=True):
        self.S = session; self.browser = session.browser; self.game = game; self.vpname = vp
        self.root = root or session.root; self.theme = theme; self.save = save; self.clock0 = clock0
        self.storage = storage; self.app_clock = app_clock; self.reduced = reduced; self.fresh = fresh; self.size = size; self.lazy = lazy
        self.errors = []; self.blocked = []; self.kt = False; self.ctx = None

    # ---------- lifecycle ----------
    async def open(self, mode='play'):
        w, h, touch, dsf = VIEWPORTS[self.vpname] if isinstance(self.vpname, str) else self.vpname
        if self.size: w, h = self.size
        self.is_touch = touch; self.dsf = dsf
        self.ctx = await self.browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dsf, has_touch=touch, is_mobile=False,
                                                  reduced_motion='reduce' if self.reduced else 'no-preference', accept_downloads=True)
        self.pg = pg = await self.ctx.new_page()
        pg.on('pageerror', lambda e: self.errors.append('pageerror: ' + str(e)[:300]))
        pg.on('console', lambda m: m.type == 'error' and 'net::' not in m.text and 'Failed to load resource' not in m.text and self.errors.append('console: ' + m.text[:300]))

        async def route(r):
            if r.request.url.startswith('file:'): await r.continue_()
            else: self.blocked.append(r.request.url); await r.abort()
        await pg.route('**/*', route)
        sv = {'tip': True, 'tipFlag': True, 'hello': True, 'cur': self.game}
        if self.theme: sv['theme'] = {self.theme[0]: self.theme[1]}
        if self.save: sv.update(self.save)
        if self.storage == 'none':
            await self.ctx.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new DOMException('denied','SecurityError')}})")
        elif isinstance(self.storage, str):      # a raw (possibly corrupt) km:save string
            await self.ctx.add_init_script("if(window.name!=='__vt'){localStorage.setItem('km:save',%s);window.name='__vt'}" % json.dumps(self.storage))
        elif not self.fresh:
            await self.ctx.add_init_script("if(window.name!=='__vt'){localStorage.setItem('km:save',%s);window.name='__vt'}" % json.dumps(json.dumps(sv)))
        pre = ('window.__vtNoClock=1;' if self.app_clock else '')
        await self.ctx.add_init_script(pre + INJECT + (';__clk.freeze(0);' if self.clock0 and not self.app_clock else ''))
        q = 'dbg&test' + ('&lazy' if self.lazy else '') + ('&t=0' if self.clock0 and self.app_clock else '')
        await pg.goto('file://' + self.root + '/index.html?' + q)
        key = json.dumps(self.game)
        await pg.wait_for_function("window.__kmDbg && __kmDbg() && (%s === null || __kmDbg().key === %s) && !document.querySelector('#pmsg').textContent" % (key if self.storage is None and not self.fresh else 'null', key), timeout=45000)
        self.kt = await pg.evaluate("!!window.__KM_IN")
        if self.kt:
            await pg.wait_for_function("window.KM_TEST", timeout=10000)
            await pg.evaluate("KM_TEST.ready()")
        await pg.wait_for_timeout(150 if self.clock0 else 400)
        if mode in ('play', 'learn'):
            await self.enter(mode)
        self.cdp = await self.ctx.new_cdp_session(pg)
        return self

    async def enter(self, mode='play'):
        pg = self.pg
        if self.game in SCENES:   # after Back the plaza dissolves and the globe flies home: the card is busy until then
            idle = "document.querySelector('#main').classList.contains('browse') && !document.querySelector('#card').classList.contains('busy')"
            if self.clock0 and not self.app_clock:
                for _ in range(160):
                    if await pg.evaluate(idle): break
                    await self.step(50); await self.frames(1)
            await pg.wait_for_function(idle, timeout=30000)
        await pg.click('#clearn' if mode == 'learn' else '#cplay')
        if self.game in SCENES:   # Learn: the globe flies to the scene first, then the scene dissolves in (play stays on the globe); on a frozen clock, run it
            done = "document.querySelector('#main').classList.contains('playing') && !document.querySelector('#card').classList.contains('busy')" + (" && !!window.KM_PLAZA && KM_PLAZA.covers()" if mode == 'learn' else '')
            if self.clock0 and not self.app_clock:
                for _ in range(160):
                    if await pg.evaluate(done): break
                    await self.step(50); await self.frames(1)
            await pg.wait_for_function(done, timeout=30000)
        await pg.wait_for_function("document.querySelector('#main').classList.contains('playing')")
        if not self.clock0: await pg.wait_for_timeout(500)
        else: await self.frames(3)

    async def close(self):
        if self.ctx: await self.ctx.close(); self.ctx = None
        # Playwright keeps closed pages (and the listeners above, which hold this object) until the browser closes:
        # drop the captured frames a suite left on the game, or a full run grows by gigabytes
        for k in [k for k, v in self.__dict__.items() if k not in ('S', 'browser', 'errors', 'blocked') and not isinstance(v, (str, int, float, bool, type(None), tuple))]:
            if k not in ('pg', 'cdp', 'ctx'): setattr(self, k, None)

    # ---------- state ----------
    async def ev(self, js, arg=None):
        return await self.pg.evaluate(js, arg) if arg is not None else await self.pg.evaluate(js)

    async def view(self): return (await self.ev("__kmDbg()"))['v']

    async def dbg(self): return await self.ev("__kmDbg()")

    async def state(self):
        if self.kt: return await self.ev("KM_TEST.state()")
        d = await self.dbg(); return {'key': d['key'], 'view': d['v'], 'sel': d['sel']}

    async def set_view(self, **kw): await self.ev("__kmSet(%s)" % json.dumps(kw)); await self.frames(2)

    async def zoom_by(self, f):
        v = await self.view()
        if 'z' in v: await self.set_view(z=v['z'] * f)
        else: await self.set_view(zoom=v['zoom'] * f)

    async def geom(self):
        return await self.ev("(()=>{const c=document.querySelector('#pc'),r=c.getBoundingClientRect(),s=c._s;return {x:r.left,y:r.top,w:r.width,h:r.height,W:s.W,H:s.H,px:s.px,fullH:s.fullH,top:s.top}})()")

    async def frames(self, n=2): await self.ev("__frames(%d)" % n)

    async def freeze(self, at=None): await self.ev("__clk.freeze(%s)" % ('undefined' if at is None else at))

    async def step(self, ms): await self.ev("__clk.step(%s)" % ms)

    async def run(self, ms, step=1000 / 60):
        """advance the frozen clock by ms in steps, one painted frame per step"""
        t = 0
        while t < ms: await self.step(step); await self.frames(1); t += step

    async def unfreeze(self): await self.ev("__clk.unfreeze()")

    async def repaint(self): await self.ev("__kmSet({})"); await self.frames(2)

    async def settle(self, ms=4000):
        if self.kt: await self.ev("KM_TEST.settle(%d)" % ms)
        else: await self.run(700)

    async def errs(self):
        js = await self.ev("window.KM_TEST ? KM_TEST.errors() : (window.__errs || []).concat(window.__artErr ? ['a scene threw (window.__artErr)'] : [])")
        out = list(self.errors)
        for e in js:
            if not any(e in x for x in out): out.append(e)
        return out

    def net(self):
        """requests that left the app folder, except the Wikipedia download (blocked; never required)"""
        return [u for u in self.blocked if 'wikipedia.org' not in u and 'wikimedia.org' not in u]

    async def ui(self):
        if self.kt: return await self.ev("KM_TEST.ui()")
        return await self.ev(UI_JS)

    # ---------- capture ----------
    async def cap_start(self, pixels=True): await self.ev("__cap.start(%s)" % ('true' if pixels else 'false'))

    async def cap_stop(self, pull=('base', 'after', 'ids'), every=1):
        await self.ev("__cap.stop()")
        meta = await self.ev("__cap.meta()")
        out = [Frame(m) for m in meta]
        spec = [(i, w) for i, m in enumerate(meta) if i % every == 0 or i == len(meta) - 1 for w in pull if m['has'].get(w)]
        for k in range(0, len(spec), PULL_CHUNK):     # deflated in the page, in chunks: the same bytes, a third of the time
            part = spec[k:k + PULL_CHUNK]
            r = await self.ev("s => __cap.pullz(s)", [list(x) for x in part])
            raw = zlib.decompress(base64.b64decode(r['z'])); o = 0
            for (i, w), n in zip(part, r['lens']):
                setattr(out[i], w, np.frombuffer(raw, dtype=np.int16 if w == 'ids' else np.uint8, count=n // (2 if w == 'ids' else 1), offset=o).copy()); o += n
        return out

    async def one(self, pull=('base', 'after', 'ids', 'fin')):
        """force one full repaint and return it"""
        await self.cap_start(); await self.repaint(); fr = await self.cap_stop(pull)
        fr = [f for f in fr if f.fin is not None or f.after is not None]
        f = fr[-1] if fr else None
        if f is not None and f.fin is None: f.fin = f.after
        if f is not None and f.after is None and f.fin is not None: f.after = f.fin
        return f

    async def raster(self):
        """id raster and land coverage of the last full draw (KM_TEST), or the ids of a fresh frame"""
        if self.kt:
            r = await self.ev("KM_TEST.raster()")
            ids = np.frombuffer(base64.b64decode(r['ids']), np.int16).reshape(r['H'], r['W'])
            al = np.frombuffer(base64.b64decode(r['alpha']), np.uint8).reshape(r['H'], r['W']) if r['alpha'] else None
            return ids, al
        f = await self.one(('ids',)); return f.idmap(), None

    # ---------- input ----------
    async def drag(self, x0, y0, steps, settle=True):
        return await (self.touch_drag if self.is_touch else self.mouse_drag)(x0, y0, steps, settle)

    async def mouse_drag(self, x0, y0, steps, settle=True, hold=None):
        """steps: list of (dx, dy) in CSS px, one frame per step. The app starts dragging after 13 px."""
        pg = self.pg
        await pg.mouse.move(x0, y0); await pg.mouse.down(); x, y = x0, y0
        for dx, dy in steps:
            x += dx; y += dy; await pg.mouse.move(x, y); await self.frames(2)
            if hold: await hold()
        if settle is not None:
            await pg.mouse.up()
            if settle: await self.frames(3)

    async def touch(self, typ, pts):
        await self.cdp.send('Input.dispatchTouchEvent', {'type': typ, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(pts)]})

    async def touch_drag(self, x0, y0, steps, settle=True):
        await self.touch('touchStart', [(x0, y0)]); x, y = x0, y0
        for dx, dy in steps:
            x += dx; y += dy; await self.touch('touchMove', [(x, y)]); await self.frames(2)
        if settle is None: return
        await self.touch('touchEnd', [])
        if settle: await self.frames(3)

    async def pinch(self, cx, cy, d0, d1, n=12, settle=True):
        await self.touch('touchStart', [(cx - d0 / 2, cy)]); await self.touch('touchStart', [(cx - d0 / 2, cy), (cx + d0 / 2, cy)])
        for i in range(1, n + 1):
            d = d0 + (d1 - d0) * i / n
            await self.touch('touchMove', [(cx - d / 2, cy), (cx + d / 2, cy)]); await self.frames(2)
        await self.touch('touchEnd', [])
        if settle: await self.frames(3)

    async def wheel(self, x, y, deltas):
        await self.pg.mouse.move(x, y)
        for d in deltas:
            await self.pg.mouse.wheel(0, d); await self.frames(2)

    async def dbl(self, x, y):
        if self.is_touch:
            for _ in range(2):
                await self.touch('touchStart', [(x, y)]); await self.touch('touchEnd', []); await self.pg.wait_for_timeout(60)
        else:
            await self.pg.mouse.click(x, y); await self.pg.wait_for_timeout(60); await self.pg.mouse.click(x, y)

    async def pick_one(self, wait=800):
        """select a place to answer: "Find one I missed". The flag game has no such button: it always asks about a flag, so it is selected already"""
        if not (await self.state() or {}).get('sel'): await self.pg.click('#findbtn')
        await self.pg.wait_for_timeout(wait)

    async def tap(self, x, y):
        if self.is_touch:
            await self.touch('touchStart', [(x, y)]); await self.touch('touchEnd', [])
        else: await self.pg.mouse.click(x, y)
        await self.frames(2)

    async def type(self, text, enter=True):
        """type an answer the way the player would: on-screen keys on touch viewports, the keyboard on desktop.
        Letters with accents are typed plain (Las Pinas), as on a keyboard without them; the app accepts both."""
        import unicodedata
        text = ''.join(c for c in unicodedata.normalize('NFD', text) if not unicodedata.combining(c))
        if self.is_touch and await self.ev("document.querySelector('#dock').classList.contains('kb-on')"):
            for ch in text:
                k = 'space' if ch == ' ' else ch.upper()
                ok = await self.ev("k=>{const b=document.querySelector(`.key[data-k=\"${k}\"]`)||(k==='space'&&document.querySelector('.key.space'));if(!b)return false;b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));b.dispatchEvent(new PointerEvent('pointerup',{bubbles:true}));return true}", k)
                if not ok: await self.ev("c=>{const g=document.querySelector('#guess');g.value+=c}", ch)
            if enter: await self.ev("(()=>{const b=document.querySelector('.key.go');b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));b.dispatchEvent(new PointerEvent('pointerup',{bubbles:true}))})()")
        else:
            await self.pg.keyboard.type(text)
            if enter: await self.pg.keyboard.press('Enter')
        await self.frames(2)

    async def shot(self, path, clip=None, full=False):
        await self.pg.screenshot(path=path, clip=clip, animations='disabled', caret='hide', full_page=full)

    async def stage_point(self, fx=.5, fy=.4):
        g = await self.geom(); return g['x'] + g['w'] * fx, g['y'] + g['h'] * fy


UI_JS = """(() => { const vis = e => { if (!e) return false; const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0 || (e.checkVisibility ? !e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : e.closest('.hide'))) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 };
  const out = {}; const N = { header: 'header.bar', sheet: '#sheet', zoom: '.zoom', mini: '#mini', card: '#card', prev: '#prev', next: '#next', prevcap: '#prevcap', nextcap: '#nextcap', toast: '#toast.show', stage: '#stage', pc: '#pc', dock: '#dock' };
  for (const k in N) { const e = document.querySelector(N[k]); if (vis(e)) { const r = e.getBoundingClientRect(); out[k] = [r.left, r.top, r.right, r.bottom] } }
  if (document.querySelector('#dock').classList.contains('kb-on')) { const r = document.querySelector('#kbd').getBoundingClientRect(); out.kbd = [r.left, r.top, r.right, r.bottom] }
  out.vw = innerWidth; out.vh = innerHeight; return out })()"""


class Session:
    """async with Session(root) as S: g = await S.game('phi', 'desktop')"""
    def __init__(self, root=None, app_clock=False):
        self.root = root or ROOT; self.app_clock = app_clock

    async def __aenter__(self):
        self._pw = await async_playwright().start()
        self.browser = await self._pw.chromium.launch()
        self.version = self.browser.version
        return self

    async def __aexit__(self, *a):
        try: await self.browser.close()
        finally: await self._pw.stop()

    async def game(self, game, vp='desktop', mode='play', **kw):
        kw.setdefault('app_clock', self.app_clock)
        g = Game(self, game, vp, **kw)
        try: return await g.open(mode)
        except Exception:
            await g.close(); raise

    async def discover(self):
        """games and themes from the app itself (KM_TEST, else the carousel dots and KM_THEMES)"""
        g = await self.game('world', 'desktop', mode='browse')
        try:
            info = await g.ev("""(()=>{ if (window.KM_TEST) return {games: KM_TEST.games(), themes: KM_TEST.themes(), hook: true};
              const th = {}; if (window.KM_THEMES) for (const k in KM_THEMES.GROUPS) for (const game of KM_THEMES.GROUPS[k].games) th[game] = {group: k, ids: KM_THEMES.GROUPS[k].themes.map(t => t.id)};
              return {games: null, ndots: document.querySelectorAll('#dots i').length, themes: th, hook: false} })()""")
        finally: await g.close()
        if not info['games']:
            info['games'] = FALLBACK_GAMES[:info.get('ndots') or len(FALLBACK_GAMES)]
        return info
