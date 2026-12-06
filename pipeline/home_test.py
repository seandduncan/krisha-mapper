"""Back to all games: the map is at the game's own home view again, whatever happened in play or Learn.

For every game (on a phone by default, or W x H), from the home screen: Play, pan and zoom, then back by the back
button, by pause and "Back to all games", from Learn by its "All games" bar, and right after "Show me" (a camera tween
still running); each time the view must equal the home view (__kmHome(), the browse framing of the current layout) and
the view the home screen first showed. Then the carousel: the next game arrives at its home view, Play and back keeps
it, and the previous arrow returns home. The world spins on the home screen, so its longitude is not compared.
Usage: python3 pipeline/home_test.py [game,game,...|all] [WxH]   Exit code 1 if anything fails.
"""
import asyncio, json, sys
from playwright.async_api import async_playwright
import os
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','web')
games=sys.argv[1].split(',') if len(sys.argv)>1 and sys.argv[1]!='all' else ['world','usa','usc','ny','nyc','nysub','nyhd','phi','php','mnl','bag']
SPIN=('world','flg')   # the home globes that spin (app.js isWorld): their longitude is not compared
# World Flags' Learn is the UN plaza: settle() first waits for it to dissolve (#main.plaza) and the globe to fly home (#card busy)
vp=sys.argv[2] if len(sys.argv)>2 else '390x844'; W,H=map(int,vp.split('x'))
H0="(()=>{const v=__kmHome();const o={};for(const k of ['lam','phi','zoom','z','cx','cy'])if(k in v)o[k]=+(+v[k]).toFixed(4);return o})()"
V="(()=>{const v=__kmDbg().v;const o={};for(const k of ['lam','phi','zoom','z','cx','cy','oy'])if(k in v)o[k]=+(+v[k]).toFixed(5);if(v.s)o.px=1/(v.s*v.z);return o})()"
async def settle(pg): await pg.evaluate("""async()=>{for(let k=0;k<200&&((window.KM_PLAZA&&KM_PLAZA.isOpen())||document.querySelector('#main').classList.contains('plaza')||document.querySelector('#card').classList.contains('busy'));k++)await new Promise(r=>setTimeout(r,50));let a='',n=0;for(let k=0;k<80&&(n<4||k<6);k++){await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,40)));const b=JSON.stringify(__kmDbg().v);n=b===a?n+1:0;a=b}}""")
def close(a,b,spin=False):
  for k in a:
    if k not in b or k=='px': continue
    if k=='lam' and spin: continue
    if k=='lam': d=abs(((a[k]-b.get(k,1e9))+180)%360-180)
    else: d=abs(a[k]-b.get(k,1e9))
    tol=0.02 if k in('zoom','z') else (1.0 if k=='oy' else 0.02 if k in ('lam','phi') else .6*b.get('px',a.get('px',1e-3)))   # cx, cy: within the pixel lattice snap
    if d>tol: return False
  return True
async def run(p,g):
  b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':W,'height':H},device_scale_factor=2,has_touch=True,is_mobile=W<700)
  pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
  await pg.route('**/*',lambda r: r.continue_() if r.request.url.startswith('file:') else r.abort())
  await ctx.add_init_script("if(!sessionStorage.getItem('s')){localStorage.setItem('km:save',JSON.stringify({tip:true,tipFlag:true,hello:true,cur:%s}));sessionStorage.setItem('s','1')}"%json.dumps(g))
  await pg.goto('file://'+os.path.abspath(ROOT)+'/index.html?dbg',timeout=120000)
  await pg.wait_for_function("window.__kmDbg && __kmDbg() && !document.querySelector('#card').classList.contains('busy')",timeout=90000)
  await settle(pg); home=await pg.evaluate(V); out=[]
  async def mess():
    if 'lam' in home: await pg.evaluate("__kmSet({lam:__kmDbg().v.lam+23,phi:__kmDbg().v.phi-9,zoom:__kmDbg().v.zoom*2.3})")
    else: await pg.evaluate("__kmSet({z:__kmDbg().v.z*3.1,cx:__kmDbg().v.cx+.0123*Math.abs(__kmDbg().v.cx||1),cy:__kmDbg().v.cy+.01*Math.abs(__kmDbg().v.cy||1)})")
    await pg.wait_for_timeout(150)
  for how in ['back','pause','learn','peekback']:
    if how=='learn': await pg.click('#clearn')
    else: await pg.click('#cplay')
    await pg.wait_for_timeout(700); await mess()
    if how=='back': await pg.click('#back')
    elif how=='pause': await pg.click('#pause'); await pg.wait_for_timeout(300); await pg.click('#phome')
    elif how=='learn': await pg.click('#dhome')
    elif how=='peekback':
      await pg.evaluate("(()=>{const P=__kmP();__kmSel(P.L.req.find(f=>f.c&&!P.solved.has(f.id)).i)})()"); await pg.wait_for_timeout(100)
      await pg.evaluate("document.querySelector('#peek').click()"); await pg.wait_for_timeout(120); await pg.click('#back')
    await settle(pg); v=await pg.evaluate(V); h=await pg.evaluate(H0); out.append((how, close(h,v,g in SPIN) and close(home,v,g in SPIN), (v,h)))
  # carousel: next then prev returns to same home
  await pg.click('#next'); await pg.wait_for_function("!document.querySelector('#card').classList.contains('busy')",timeout=30000); await settle(pg)
  k2=await pg.evaluate("__kmDbg().key"); v2=await pg.evaluate(V)
  await pg.click('#cplay'); await pg.wait_for_timeout(600); await pg.click('#back'); await settle(pg); v3=await pg.evaluate(V)
  h2=await pg.evaluate(H0); out.append(('carousel->'+k2+' arrives at its home view', close(h2,v2,k2 in SPIN), (v2,h2))); out.append(('carousel->'+k2+' play and back', close(h2,v3,k2 in SPIN), (v3,h2)))
  await pg.click('#prev'); await pg.wait_for_function("!document.querySelector('#card').classList.contains('busy')",timeout=30000); await settle(pg); v4=await pg.evaluate(V)
  h4=await pg.evaluate(H0); out.append(('carousel back', close(h4,v4,g in SPIN), (v4,h4)))
  await b.close(); return g,home,out,errs
async def main():
  async with async_playwright() as p:
    sem=asyncio.Semaphore(4)
    async def one(g):
      async with sem: return await run(p,g)
    bad=0
    for g,home,out,errs in await asyncio.gather(*[one(g) for g in games]):
      print(g,'home',home, 'errs' if errs else '', errs or '')
      for how,ok,v in out:
        print('   ','PASS' if ok else 'FAIL',how,'' if ok else v); bad+=not ok
    print('ALL PASS' if not bad else f'FAILURES {bad}'); sys.exit(1 if bad else 0)
asyncio.run(main())
