#!/usr/bin/env python3
"""Krisha Mapper visual tests: one command, a contact sheet and a JSON summary. Read docs/TESTING.md first.

  python3 tools/vt/run.py --changed          games touched by this change (about 1 to 3 minutes): before every commit
  python3 tools/vt/run.py                    quick tier, every game, phone + desktop (about 10 minutes): before a merge
  python3 tools/vt/run.py --full             everything: before a deploy or iOS build (-j defaults to one page per CPU)
  python3 tools/vt/run.py --full --shard 1/2   half of it (machine A; 2/2 on machine B), then --merge DIR DIR
  python3 tools/vt/run.py --games phi,bag --suites motion,errors     while working on something
  python3 tools/vt/run.py --only 'motion.pan.phi.*'                  one check (prefix or glob of check ids)
  python3 tools/vt/run.py --only 'golden.nyc.*' --against main       A/B: the same checks on another commit, side by side
  python3 tools/vt/run.py --accept           copy the reviewed 'changed'/'new' goldens of the last run into the baselines

Output: out/vt/index.html (contact sheet), out/vt/summary.json, out/vt/img/. Exit 0 = nothing failed and nothing
changed or new is left unreviewed. Known issues (tools/vt/expectations.json) are reported but do not fail the run.
"""
import argparse, asyncio, fnmatch, json, os, re, shutil, subprocess, sys, tempfile, time, traceback
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import kmh
from kmh import Session
from scenarios import TIERS, VIEWPORTS, DIALOG_STATES, DIALOG_GAMES, CHANGED_MAP, ALL_SUITES, COST
from suites import tname
from report import Report, Expectations, Intent
import store as store_mod
import importlib

REPO = kmh.REPO


def git(*a, cwd=REPO):
    try: return subprocess.check_output(['git', *a], cwd=cwd, stderr=subprocess.DEVNULL, text=True).strip()
    except Exception: return ''


def commit_id(root):
    d = os.path.dirname(root.rstrip('/'))
    c = git('rev-parse', '--short', 'HEAD', cwd=d) or 'unknown'
    return c + ('+dirty' if git('status', '--porcelain', '--untracked-files=no', cwd=d) else '')


def changed_files(base):
    files = set()
    mb = git('merge-base', 'HEAD', base) or base
    for a in (('diff', '--name-only', mb), ('diff', '--name-only'), ('ls-files', '--others', '--exclude-standard')):
        files |= {f for f in git(*a).splitlines() if f}
    return sorted(files)


def games_for(files, games):
    out = set(); reasons = {}
    for f in files:
        hit = None
        for pat, fn in CHANGED_MAP:
            m = re.match(pat, f)
            if m: hit = fn(m); break
        if hit is None and (f.startswith('web/') or f.startswith('tools/vt/')): hit = list(games)
        for gm in hit or []:
            if gm in games: out.add(gm); reasons.setdefault(gm, f)
    return [g for g in games if g in out], reasons


class Ctx:
    def __init__(self, S, rep, store, cfg, args, info, root, ab=False):
        self.S, self.rep, self.store, self.cfg, self.args, self.info, self.root, self.ab = S, rep, store, cfg, args, info, root, ab
        self.globes = kmh.GLOBES


def plan(cfg, args, games, info):
    """the job list: (suite, job dict). A new game or theme from the app adds its jobs here, with no test code."""
    vps = cfg['viewports']; jobs = []
    maps = [g for g in games if g not in kmh.SCENES]   # a scene game's map is another game's: map, motion, sprites, perf and theme checks run there
    scene_states = ('browse', 'play', 'finished', 'pause', 'settings', 'games', 'card', 'finder')
    two = [v for v in ('phone', 'desktop') if v in vps] or vps[:2]
    for su in cfg['suites']:
        if su == 'errors':
            jobs += [(su, dict(game=g, vp=v)) for g in games for v in vps]
            jobs += [(su, dict(game='_storage', vp=v)) for v in two]
        elif su == 'golden':
            jobs += [(su, dict(game=g, vp=v, states=[x for x in states_at(cfg, cfg['states'], v) if g not in kmh.SCENES or x in scene_states])) for g in games for v in vps]
            if cfg.get('dialog_states'):
                jobs += [(su, dict(game=g, vp=v, states=cfg['dialog_states'])) for g in games if g in DIALOG_GAMES for v in cfg['dialog_viewports'] if v in vps]
        elif su == 'motion':
            jobs += [(su, dict(game=g, vp=v)) for g in maps for v in cfg.get('motion_viewports', vps)]
        elif su == 'sprites':
            jobs += [(su, dict(game=g, vp=v)) for g in maps for v in cfg.get('sprites_viewports', vps)]
        elif su == 'layout':
            jobs += [(su, dict(game=g, vp=v, states=[x for x in states_at(cfg, cfg.get('layout_states', ['browse', 'play']), v) if g not in kmh.SCENES or x in scene_states + ('dialogs', 'safe')])) for g in games for v in cfg.get('layout_viewports', vps)]
            if cfg.get('header_sizes'):     # one job per window size: nine rows that can run side by side
                from suites.layout import HDR_SIZES
                jobs += [(su, dict(game='_hdr', vp='desktop', size=s)) for s in HDR_SIZES]
        elif su == 'map':
            jobs += [(su, dict(game=g, vp=v)) for g in maps for v in cfg.get('map_viewports', vps)]
        elif su == 'flows':
            jobs += [(su, dict(game='_ui', vp=v)) for v in two]
            jobs += [(su, dict(game=g, vp=v, learn=True)) for g in games for v in two[:1]]
        elif su == 'pipeline':
            from suites.pipeline import SCRIPTS, PER_GAME, FLAT_ONLY
            for case in SCRIPTS:
                if case in PER_GAME: jobs += [(su, dict(game=g, vp='script', case=case)) for g in games if not (case in FLAT_ONLY and g in kmh.GLOBES)]
                elif 'phi' in games or 'usa' in games: jobs.append((su, dict(game='_siblings', vp='script', case=case)))
        elif su == 'data':
            jobs += [(su, dict(game=g, vp='desktop')) for g in games]
        elif su == 'perf':
            jobs += [(su, dict(game=g, vp='phone')) for g in games]
            th = info.get('themes') or {}
            if cfg.get('perf_themes'): jobs += [(su, dict(game=g, vp='phone', theme=(th[g]['group'], t))) for g, t in theme_selection(cfg, args, th, maps)]
        elif su == 'themes':
            th = info.get('themes') or {}
            sel = theme_selection(cfg, args, th, maps)
            if not th: jobs.append((su, dict(game='_none', vp='desktop')))
            jobs += [(su, dict(game=g, vp=v, theme=(th[g]['group'], t))) for g, t in sel for v in two]
            if th: jobs.append((su, dict(game='_check', vp='desktop')))
    return jobs


def states_at(cfg, states, vp):
    dv = cfg.get('detail_viewports')
    return [s for s in states if not dv or vp in dv or s in ('browse', 'play', 'selected', 'safe') or (s == 'dialogs' and vp in cfg.get('dialog_viewports', []))]


def theme_selection(cfg, args, th, games):
    mode = args.themes or cfg.get('themes', 'changed')
    out = []
    for g in games:
        if g not in th: continue
        ids = [t for t in th[g]['ids'] if t != 'classic']
        if mode == 'all': out += [(g, t) for t in ids]
        elif mode == 'changed':
            files = changed_files(args.base)
            if any(f in ('web/js/themes.js', 'web/js/art.js', 'web/js/scene.js', 'web/js/scenes.js') for f in files): out += [(g, t) for t in ids]
        elif mode != 'none': out += [(g, t) for t in ids if t in mode.split(',')]
    return out


def only_filter(jobs, pats):
    if not pats: return jobs
    toks = {t for p in pats for t in re.split(r'[.]', p) if t and '*' not in t and '?' not in t}
    sel = []
    for su, j in jobs:
        heads = [p.split('.')[0] for p in pats]
        if not any(fnmatch.fnmatchcase(su, h) or h == su for h in heads): continue
        gs = toks & (set(kmh.FALLBACK_GAMES) | {'_storage', '_ui', '_none', '_check', '_hdr', '_siblings'})
        if gs and j['game'] not in gs: continue
        vs = toks & set(VIEWPORTS)
        if vs and j['vp'] not in vs: continue
        sel.append((su, j))
    return sel


def job_key(su, j):
    return '|'.join([su, j['game'], j['vp'], tname(j.get('theme')), ','.join(j.get('states') or []), j.get('case', ''), 'x'.join(map(str, j.get('size') or ()))])


def static_cost(cfg, su, j):
    """a rough cost of a job in seconds (scenarios.COST): the same on every machine, so --shard splits a tier the same way"""
    g = j['game']
    if (su, g) in COST['special']: return COST['special'][(su, g)]
    if su == 'golden': return sum(COST['golden'].get(s, COST['golden']['*']) for s in j.get('states') or cfg['states'])
    if su == 'layout': return sum(COST['layout'].get(s, COST['layout']['*']) for s in j.get('states') or ['browse'])
    if su == 'motion': return COST['boot'] + sum(COST['motion'].get(c, COST['motion']['*']) for c in cfg.get('motion', []))
    if su == 'map': return COST['boot'] + sum(COST['map'].get(c, COST['map']['*']) for c in cfg.get('map', []))
    return COST['suite'].get(su, 10)


def load_history(out):
    try: return json.load(open(os.path.join(out, 'job_history.json')))
    except Exception: return {}


def save_history(out, hist, times):
    for t in times: hist[t['key']] = t['s']
    try: json.dump(hist, open(os.path.join(out, 'job_history.json'), 'w'), indent=0, sort_keys=True)
    except OSError: pass


def order(cfg, jobs, hist):
    """longest job first (by this machine's last run of the job, else the static estimate): the run ends when the last
    long job ends, so starting the long ones first keeps every worker busy to the end"""
    return sorted(jobs, key=lambda x: -hist.get(job_key(*x), static_cost(cfg, *x)))


def shard(cfg, jobs, i, n):
    """--shard i/n: jobs split into n parts of about equal static cost (greedy, longest first). Deterministic: every
    machine computes the same split from the same plan, and the parts together are exactly the plan"""
    bins = [[0.0, []] for _ in range(n)]
    for x in sorted(jobs, key=lambda x: (-static_cost(cfg, *x), job_key(*x))):
        b = min(bins, key=lambda b: b[0]); b[0] += static_cost(cfg, *x); b[1].append(x)
    keep = {job_key(*x) for x in bins[i - 1][1]}
    return [x for x in jobs if job_key(*x) in keep]


def auto_j():
    """pages in parallel: one per CPU this process may use, at most one per 1.5 GB of available memory"""
    try: cpus = len(os.sched_getaffinity(0))
    except AttributeError: cpus = os.cpu_count() or 1
    mem = None
    try:
        for line in open('/proc/meminfo'):
            if line.startswith('MemAvailable:'): mem = int(line.split()[1]) / 1e6
    except OSError: pass
    return max(1, min(cpus, int(mem / 1.5) if mem else cpus))


def merge(args):
    """--merge DIR...: the shards of one run (--shard i/n, same commit and tier) as one run in --out"""
    out = os.path.abspath(args.out); dirs = [os.path.abspath(d) for d in args.merge]
    if out in dirs: print('--merge: --out must be another directory than the shards'); return 2
    sums = []
    for d in dirs:
        try: sums.append(json.load(open(os.path.join(d, 'summary.json'))))
        except Exception as e: print(f'--merge: no summary in {d} ({e})'); return 2
    metas = [s['meta'] for s in sums]
    if any(m.get('partial') for m in metas): print('--merge: a shard did not finish (partial summary)'); return 2
    for k in ('commit', 'tier', 'browser'):
        if len({m.get(k) for m in metas}) > 1: print(f'--merge: the shards differ in {k}: {sorted({str(m.get(k)) for m in metas})}'); return 2
    sh = [tuple(m.get('shard') or ()) for m in metas]; n = sh[0][1] if sh[0] else 0
    complete = bool(n) and sorted(sh) == [(i, n) for i in range(1, n + 1)]
    if not complete: print(f'note: these are not all the shards of one run ({sh}): stale expectations are not checked')
    if os.path.exists(out):
        for f in os.listdir(out):
            if f in ('review.json', 'perf_history.json', 'job_history.json'): continue
            p = os.path.join(out, f); shutil.rmtree(p) if os.path.isdir(p) else os.remove(p)
    rep = Report(out, Expectations(args.expectations), Intent(os.path.join(HERE, 'intent.json')), quiet=True)
    for d, s in zip(dirs, sums):
        for sub in ('img', 'cur'):
            if os.path.isdir(os.path.join(d, sub)): shutil.copytree(os.path.join(d, sub), os.path.join(out, sub), dirs_exist_ok=True)
        try: rep.job_times += json.load(open(os.path.join(d, 'jobs.json')))
        except Exception: pass
        rep.checks += s['checks']
        for su, v in (s['meta'].get('suite_seconds') or {}).items(): rep.timing[su] = rep.timing.get(su, 0) + v
    if complete and all(m.get('whole_plan') for m in metas):
        for c in rep.checks:     # the hits each shard saw, so an entry that only passes anywhere is reported stale
            i, e = rep.exp.match(c['id'])
            if e is not None and c['status'] in ('known', 'pass'): rep.exp.hits[i]['fail' if c['status'] == 'known' else 'pass'] += 1
        rep.quiet = False; rep.finish_expectations()
    rep.t0 = time.time() - max(m.get('seconds') or 0 for m in metas)     # the run took as long as its slowest shard
    meta = dict(metas[0], jobs=sum(m.get('jobs') or 0 for m in metas), shard=None, merged=dirs, parallel=[m.get('parallel') for m in metas])
    tot = rep.write(meta)
    return report_exit(rep, tot, args, meta.get('tier'), None, args.out)


def report_exit(rep, tot, args, tier, budget, out):
    rv = {}
    rp = os.path.join(out, 'review.json')
    if os.path.exists(rp):
        d = json.load(open(rp)); rv = {x['id'] for x in (d if isinstance(d, list) else d.get('items', []))}
    unrev = [c['id'] for c in rep.checks if c['status'] in ('changed', 'new') and c['id'] not in rv]
    print(json.dumps(tot), f'{round(time.time() - rep.t0)} s', '->', os.path.join(out, 'index.html'))
    if unrev: print(f'{len(unrev)} changed/new items need review (docs/TESTING.md "Accepting baselines"); first: {unrev[0]}')
    if budget and time.time() - rep.t0 > budget * 1.5 and not args.games: print(f'note: the {tier} tier took longer than its budget of {budget} s')
    return 1 if tot['fail'] or (unrev and not args.update) else 0


async def execute(S, rep, store, cfg, args, info, root, jobs, ab=False, label=''):
    C = Ctx(S, rep, store, cfg, args, info, root, ab)
    mods = {su: importlib.import_module('suites.' + su) for su in {s for s, _ in jobs}}
    serial = [x for x in jobs if x[0] == 'perf']; par = order(cfg, [x for x in jobs if x[0] != 'perf'], args.history)
    q = list(par); done = [0]; n = len(jobs); t0 = time.time()

    async def one(su, job):
        ts = time.time()
        try:
            try: await mods[su].run(C, job)
            except Exception as e:
                if 'crashed' not in str(e) and 'closed' not in str(e): raise
                print(f'--- {su} {job["game"]} {job["vp"]}: the browser page crashed ({str(e)[:60]}); retrying once'); await mods[su].run(C, job)
        except Exception as e:
            tb = traceback.format_exc()
            rep.add(f'{su}.harness.{job["game"]}.{job["vp"]}' + (f'.{job["theme"][1]}' if job.get('theme') else ''), su, 'fail', 'the test itself failed: ' + tb.strip().splitlines()[-1][:300], metrics={'trace': tb[-1500:]}, game=job['game'], viewport=job['vp'])
        rep.timing[su] = rep.timing.get(su, 0) + time.time() - ts
        rep.job_times.append({'key': job_key(su, job), 's': round(time.time() - ts, 1), 'start': round(ts - t0, 1), 'est': round(static_cost(cfg, su, job), 1)})
        done[0] += 1
        if done[0] % 25 == 0 and getattr(rep, 'partial', None): rep.partial()   # a run that dies (OOM, a restart) still leaves its results so far
        if not args.quiet and done[0] % 10 == 0: print(f'--- {label}{done[0]}/{n} jobs, {time.time() - t0:.0f} s'); sys.stdout.flush()

    async def worker():
        while q:
            su, job = q.pop(0); await one(su, job)
    await asyncio.gather(*[worker() for _ in range(max(1, args.j))])
    for su, job in serial: await one(su, job)


async def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--tier', choices=list(TIERS), default=None)
    ap.add_argument('--full', action='store_true', help='= --tier full'); ap.add_argument('--changed', action='store_true', help='= --tier changed (games touched since --base)')
    ap.add_argument('--games'); ap.add_argument('--suites'); ap.add_argument('--viewports'); ap.add_argument('--themes', help='all | changed | none | id,id')
    ap.add_argument('--only', action='append', help='check id prefix or glob (repeatable)')
    ap.add_argument('--against', help='A/B mode: run the same checks on this git ref and compare (no stored images needed)')
    ap.add_argument('--accept', action='store_true', help='accept the reviewed changed/new items of the last run (out/vt/review.json)')
    ap.add_argument('--update', action='store_true', help='write every golden of this run as the baseline (first creation only; see docs/TESTING.md)')
    ap.add_argument('-j', type=int, default=0, help='pages in parallel (default 0 = one per CPU, at most one per 1.5 GB free memory; perf always runs alone)')
    ap.add_argument('--shard', help='i/n: run only part i of n of the planned jobs (equal shares, the same split on every machine); --merge the parts')
    ap.add_argument('--merge', nargs='+', metavar='DIR', help='combine the out directories of the shards of one run into --out (summary, contact sheet, images) and exit as a whole run would')
    ap.add_argument('--root', default=os.environ.get('KM_ROOT', kmh.ROOT)); ap.add_argument('--out', default=None, help='default out/vt (out/vt-shard<i>of<n> with --shard)')
    ap.add_argument('--baselines', default=os.path.join(HERE, 'baselines')); ap.add_argument('--base', default='origin/main', help='base ref for --changed')
    ap.add_argument('--app-clock', action='store_true', help="use the app's own ?test clock instead of inject.js's")
    ap.add_argument('--idle-s', type=float, default=20); ap.add_argument('--list', action='store_true', help='print the planned jobs and exit')
    ap.add_argument('--quiet', action='store_true'); ap.add_argument('--expectations', default=os.path.join(HERE, 'expectations.json'))
    args = ap.parse_args(); args.ab_baselines = None
    if args.shard:
        try: si, sn = (int(x) for x in args.shard.split('/')); assert 1 <= si <= sn
        except Exception: ap.error('--shard takes i/n, for example 1/2')
        args.shard = (si, sn)
    args.out = args.out or os.path.join(REPO, 'out', f'vt-shard{args.shard[0]}of{args.shard[1]}' if args.shard else 'vt')
    if args.merge: sys.exit(merge(args))
    if args.j <= 0: args.j = auto_j()
    if args.accept:
        sys.exit(store_mod.accept(args.out, args.baselines, os.path.join(args.out, 'review.json')))
    tier = args.tier or ('full' if args.full else 'changed' if args.changed else 'quick')
    cfg = dict(TIERS[tier])
    if args.suites: cfg['suites'] = [s for s in args.suites.split(',') if s]
    if args.viewports:
        cfg['viewports'] = args.viewports.split(',')
        for k in ('motion_viewports', 'map_viewports', 'sprites_viewports', 'dialog_viewports', 'layout_viewports'):
            if k in cfg: cfg[k] = [v for v in cfg[k] if v in cfg['viewports']] or cfg['viewports']
    root = os.path.abspath(args.root)
    if os.path.exists(args.out) and not args.list:
        keep = {'review.json', 'perf_history.json', 'job_history.json'}
        for f in os.listdir(args.out):
            if f in keep: continue
            p = os.path.join(args.out, f); shutil.rmtree(p) if os.path.isdir(p) else os.remove(p)
    rep = Report(args.out, Expectations(args.expectations), Intent(os.path.join(HERE, 'intent.json')), quiet=args.quiet)
    async with Session(root, app_clock=args.app_clock) as S:
        info = await S.discover()
        games = [g for g in (args.games.split(',') if args.games else info['games'])]
        reasons = {}
        if tier == 'changed' and not args.games:
            games, reasons = games_for(changed_files(args.base), info['games'])
            print('changed: games touched since', args.base, '->', games or 'none', {k: v for k, v in reasons.items()})
        jobs = only_filter(plan(cfg, args, games, info), args.only); planned = len(jobs)
        if args.shard: jobs = shard(cfg, jobs, *args.shard)
        args.history = load_history(args.out)
        if args.only: rep.only = args.only
        if args.list:
            for su, j in order(cfg, jobs, args.history): print(su, j, f'~{args.history.get(job_key(su, j), static_cost(cfg, su, j)):.0f} s')
            est = sum(args.history.get(job_key(*x), static_cost(cfg, *x)) for x in jobs)
            print(len(jobs), 'jobs' + (f' (shard {args.shard[0]}/{args.shard[1]} of {planned})' if args.shard else ''), f'~{est:.0f} worker-s; -j {args.j}'); return
        print(f'tier {tier}: {len(games)} games, viewports {cfg["viewports"]}, suites {cfg["suites"]}, {len(jobs)} jobs'
              + (f' (shard {args.shard[0]}/{args.shard[1]} of {planned})' if args.shard else '') + f', -j {args.j}, chromium {S.version}, hook: {info.get("hook")}')
        st = store_mod.Store(args, rep, S.version)
        rep.partial = lambda: rep.write({'commit': commit_id(root), 'tier': tier, 'partial': True, 'games': games, 'viewports': cfg['viewports'], 'suites': cfg['suites'], 'jobs': len(jobs)})
        if args.against:
            sha = git('rev-parse', '--short', args.against)
            if not sha: print('unknown ref', args.against); sys.exit(2)
            wt = os.path.join(tempfile.gettempdir(), 'km-vt-ab', sha)
            if not os.path.exists(os.path.join(wt, 'web', 'index.html')):
                os.makedirs(os.path.dirname(wt), exist_ok=True); git('worktree', 'add', '--detach', wt, sha)
            abdir = os.path.join(args.out, 'ab'); os.makedirs(abdir, exist_ok=True)
            brep = Report(abdir, quiet=True)
            bargs = argparse.Namespace(**vars(args)); bargs.update = True; bargs.baselines = os.path.join(abdir, 'baselines'); bargs.ab_baselines = None
            bst = store_mod.Store(bargs, brep, S.version)
            print(f'A/B: running {len(jobs)} jobs on {args.against} ({sha}) in {wt}')
            async with Session(os.path.join(wt, 'web')) as S2:
                await execute(S2, brep, bst, cfg, bargs, info, os.path.join(wt, 'web'), jobs, ab=True, label='A/B ')
            args.ab_baselines = bargs.baselines; st = store_mod.Store(args, rep, S.version)
            rep.base_status = {c['id']: c['status'] for c in brep.checks}
        await execute(S, rep, st, cfg, args, info, root, jobs, ab=bool(args.against))
        if args.only:
            rep.checks = [c for c in rep.checks if any(fnmatch.fnmatchcase(c['id'], p) or c['id'].startswith(p) for p in args.only)]
        if getattr(rep, 'base_status', None):
            for c in rep.checks:
                if c['suite'] != 'golden' and c['id'] in rep.base_status: c['base_status'] = rep.base_status[c['id']]; c['message'] = (c['message'] or '') + f' [on {args.against}: {rep.base_status[c["id"]]}]'
        if not args.only and not args.games and not args.suites and not args.shard: rep.finish_expectations()
        save_history(args.out, args.history, rep.job_times)
        commit = commit_id(root); st.write_meta(commit)
        meta = {'commit': commit, 'tier': tier, 'browser': 'chromium ' + S.version, 'platform': store_mod.plat(), 'games': games, 'viewports': cfg['viewports'],
                'suites': cfg['suites'], 'jobs': len(jobs), 'parallel': args.j, 'shard': list(args.shard) if args.shard else None, 'whole_plan': not (args.only or args.games or args.suites), 'against': args.against, 'intent': rep.intent.reason, 'changed_reasons': reasons, 'budget_s': cfg.get('budget_s')}
    tot = rep.write(meta)
    sys.exit(report_exit(rep, tot, args, tier, None if args.shard else cfg.get('budget_s'), args.out))


if __name__ == '__main__':
    asyncio.run(main())
