"""themes: every theme of every game (docs/visual_testing.md 6.5). Themes are discovered from the app
(KM_TEST.themes(), else KM_THEMES.GROUPS), so a theme added to web/js/themes.js is covered with no test change.
Per theme (its original look 'classic' is covered by the other suites): goldens (buf) of browse, play and named;
motion pan, release, clock and a drag sheet (full tier); map colours, states and labels on the themed palette; plus tools/check_themes.py once."""
import os, subprocess, sys
from suites import cid, tags, tname
from suites import golden, motion, map as mapsuite


# motion cases per theme in the full tier: the decoration framework's conformance cases that a theme scene can break
# (its own props, movers, scatter, fliers and sky); the path-dependence cases (history, resize) are engine properties
THEME_MOTION = ['pan', 'release', 'clock', 'sheet', 'guard']


async def run(C, job):
    if job['game'] == '_none':
        return C.rep.add('themes.discovery', 'themes', 'skip', 'this app defines no themes (no KM_THEMES); they are covered automatically once web/js/themes.js exists', game='_none', viewport=job['vp'])
    if job['game'] == '_check':
        return check_themes(C, job)
    th = job['theme']
    full = (C.args.themes or C.cfg.get('themes')) == 'all'
    await golden.run(C, dict(job, states=['browse', 'play', 'named'] if full else ['play']))
    await motion.run(C, dict(job, cases=THEME_MOTION if full else ['pan', 'release', 'guard']))
    await mapsuite.run(C, dict(job, checks=['colours', 'states', 'labels', 'props']))
    await sprites_path(C, job)


async def sprites_path(C, job):
    """the theme's moving sprites at 120 Hz (spath.py), at its home view"""
    from spath import run_path
    g = await C.S.game(job['game'], job['vp'], theme=job.get('theme'))
    try:
        await g.ev("if (window.KM_SCENE) { KM_SCENE.instant = true; KM_SCENE.record = true }")
        await g.freeze(200000); await g.repaint()
        await run_path(C, cid('sprites', 'path', job), job, g)
    finally: await g.close()


def check_themes(C, job):
    repo = os.path.dirname(C.root.rstrip('/'))
    script = os.path.join(repo, 'tools', 'check_themes.py')
    if not os.path.exists(script):
        return C.rep.add('themes.check_themes', 'themes', 'skip', 'tools/check_themes.py not in this repository', game='_check', viewport=job['vp'])
    try:
        out = subprocess.run([sys.executable, script], cwd=repo, capture_output=True, text=True, timeout=300)
        tail = (out.stdout + out.stderr).strip().splitlines()[-6:]
        C.rep.add('themes.check_themes', 'themes', 'pass' if out.returncode == 0 else 'fail', ' | '.join(tail)[:500], metrics={'exit': out.returncode}, game='_check', viewport=job['vp'])
    except Exception as e:
        C.rep.add('themes.check_themes', 'themes', 'fail', f'tools/check_themes.py could not run: {e}', game='_check', viewport=job['vp'])
