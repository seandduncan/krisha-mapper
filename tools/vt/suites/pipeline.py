"""pipeline: the gameplay tests that live in pipeline/*_test.py (written with the fixes they guard), run as they are,
one job per game where the script takes a game list, so they spread over the workers. Each script starts its own
Chromium, works offline from web/, prints what fails and exits 1 if anything does; the row is that exit code and the
last lines of its output.

  home_test.py     back to all games lands on the game's own home view, from play, pause, Learn and "Show me"
  frame_test.py    auto-next frames the next place in the middle of the open map at a comfortable size
  thin_test.py     thin land stays in one piece and neighbours touch, at 1x to 8x, phone and computer
  sibling_test.py  sibling games (phi/php, usa/usc) switch without a wipe, keep the view and the decorations
(sweep_test.py runs as map.sweep on a sample; run the script itself for every place.)"""
import asyncio, os, sys, time
from suites import cid, tags

SCRIPTS = {'home': ('home_test.py', lambda g: [g]), 'frame': ('frame_test.py', lambda g: [g, 'both', '8']),
           'thin': ('thin_test.py', lambda g: [g, 'both']), 'sibling': ('sibling_test.py', lambda g: ['both'])}
FLAT_ONLY = {'thin'}
PER_GAME = {'home', 'frame', 'thin'}
NO_FRAME = {'flg': 'World Flags never frames the country asked (app.js vsel): that would give the answer away'}   # games where frame_test.py does not apply (it is not in its own GAMES)


async def run(C, job):
    name = job['case']; script, argv = SCRIPTS[name]
    repo = os.path.dirname(C.root.rstrip('/')); path = os.path.join(repo, 'pipeline', script)
    j = dict(job, game=job['game'])
    if not os.path.exists(path): return C.rep.add(cid('pipeline', name, j), 'pipeline', 'skip', f'pipeline/{script} not in this commit', **tags(j))
    if name == 'frame' and job['game'] in NO_FRAME: return C.rep.add(cid('pipeline', name, j), 'pipeline', 'skip', NO_FRAME[job['game']], **tags(j))
    t0 = time.time()
    p = await asyncio.create_subprocess_exec(sys.executable, path, *argv(job['game']), cwd=repo, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.STDOUT)
    try: out, _ = await asyncio.wait_for(p.communicate(), timeout=1500)
    except asyncio.TimeoutError:
        p.kill(); return C.rep.add(cid('pipeline', name, j), 'pipeline', 'fail', f'pipeline/{script} did not finish in 25 minutes', **tags(j))
    lines = [l for l in out.decode(errors='replace').splitlines() if l.strip()]
    bad = [l.strip() for l in lines if any(w in l for w in ('FAIL', 'fail', 'BAD', 'break', 'Error'))][:6]
    C.rep.add(cid('pipeline', name, j), 'pipeline', 'pass' if p.returncode == 0 else 'fail', '' if p.returncode == 0 else ' | '.join(bad or lines[-4:])[:500],
              metrics={'exit': p.returncode, 'seconds': round(time.time() - t0), 'tail': lines[-8:]}, **tags(j))
