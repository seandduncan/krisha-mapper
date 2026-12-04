"""Golden images and data snapshots: storage, comparison, review and acceptance (docs/visual_testing.md section 7).

Layout:  tools/vt/baselines/meta.json                                  browser, platform, commit they were made from
         tools/vt/baselines/<game>/<theme>/<viewport>/<state>.buf.png   the game's pixel buffer, 1:1, compared exactly
         tools/vt/baselines/<game>/<theme>/<viewport>/<state>.page.png  a screenshot at device scale 1, compared perceptually
         tools/vt/baselines/data/<name>.json                           data snapshots (answer outcomes, ...)
Every image of this run is also written to out/vt/cur/<same path>, so --accept can copy exactly what was reviewed.
"""
import json, os, platform, shutil, fnmatch
import numpy as np
from PIL import Image
import imgdiff

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.join(HERE, 'baselines')


def plat(): return f'{platform.system().lower()}-{platform.machine()}'


class Store:
    def __init__(self, args, rep, browser):
        self.args = args; self.rep = rep; self.browser = browser
        self.base = args.baselines; self.cur = os.path.join(rep.out, 'cur')
        self.meta = json.load(open(os.path.join(self.base, 'meta.json'))) if os.path.exists(os.path.join(self.base, 'meta.json')) else None
        self.mode = 'update' if args.update else 'compare'
        self.mismatch = None
        if self.mode == 'compare' and self.meta and not args.ab_baselines:
            if self.meta.get('browser') != browser or self.meta.get('platform') != plat():
                self.mismatch = f'baselines were made with {self.meta.get("browser")} on {self.meta.get("platform")}, this is {browser} on {plat()}: run with --against <ref> (A/B mode)'

    # ---------- images ----------
    def golden(self, cid, rel, arr, kind, scale=1, deco=None, **tags):
        """rel: <game>/<theme>/<viewport>/<state>.<kind>.png ; kind: 'buf' (exact) or 'page' (perceptual)"""
        rep = self.rep
        cp = os.path.join(self.cur, rel); os.makedirs(os.path.dirname(cp), exist_ok=True)
        Image.fromarray(np.ascontiguousarray(arr)).save(cp, optimize=True)
        bpath = os.path.join(self.args.ab_baselines or self.base, rel)
        tags.update(rel=rel, kind=kind)
        if self.mode == 'update':
            os.makedirs(os.path.dirname(os.path.join(self.base, rel)), exist_ok=True); shutil.copyfile(cp, os.path.join(self.base, rel))
            return rep.add(cid, 'golden', 'pass', 'baseline written (--update)', **tags)
        if self.mismatch:
            return rep.add(cid, 'golden', 'skip', self.mismatch, **tags)
        if not os.path.exists(bpath):
            return rep.add(cid, 'golden', 'new', 'no baseline yet: review the image, record it in out/vt/review.json, then --accept', images=[rep.img(cid, arr, 2 if kind == 'buf' else 1)], **tags)
        base = imgdiff.load(bpath)
        r = imgdiff.compare(base, arr, tau=0 if kind == 'buf' else 10, blur=kind == 'page')
        st = imgdiff.verdict(r, 'buffer' if kind == 'buf' else 'page'); m = r.pop('mask', None)
        if st == 'pass': return rep.add(cid, 'golden', 'pass', '', metrics={'exact': r.get('exact')}, **tags)
        ims = []
        if m is not None and deco is not None and deco.shape == m.shape:
            # which layer changed: pixels the scene drew in this run (scene) or the map under it (map)
            sc, mp = int((m & deco).sum()), int((m & ~deco).sum()); tags['layer'] = 'both' if sc and mp else 'scene' if sc else 'map'
        if m is not None:
            p = rep.path(cid + '.diff.png'); imgdiff.triptych(base, arr, m, p, 2 if kind == 'buf' else 1); ims = ['img/' + cid + '.diff.png']
        if r.get('same_size') is False: msg = f'size changed from {base.shape[1]}x{base.shape[0]} to {arr.shape[1]}x{arr.shape[0]}'
        else: msg = f'{r.get("changed")} px changed, largest blob {r.get("largest_blob")} px, {r.get("blocks")} blocks over 12 %'
        if tags.get('layer'): msg += f'; layer: {tags["layer"]}'
        status = 'changed' if self.rep.intent.covers(cid) else 'fail'
        if status == 'fail': msg += ' (unexpected: not in intent.json)'
        return rep.add(cid, 'golden', status, msg, metrics={k: v for k, v in r.items() if k in ('changed', 'largest_blob', 'blocks', 'frac')}, images=ims, **tags)

    # ---------- data snapshots ----------
    def snapshot(self, cid, name, data, suite='data', **tags):
        """compare a JSON-able dict with baselines/data/<name>.json; per-key differences are listed"""
        rel = f'data/{name}.json'; cp = os.path.join(self.cur, rel); os.makedirs(os.path.dirname(cp), exist_ok=True)
        json.dump(data, open(cp, 'w'), indent=1, ensure_ascii=False, sort_keys=True)
        bpath = os.path.join(self.base, rel); tags.update(rel=rel, kind='data')
        if self.mode == 'update':
            os.makedirs(os.path.dirname(bpath), exist_ok=True); shutil.copyfile(cp, bpath)
            return self.rep.add(cid, suite, 'pass', 'snapshot written (--update)', **tags)
        if not os.path.exists(bpath):
            return self.rep.add(cid, suite, 'new', f'no snapshot yet ({len(data)} entries): review out/vt/cur/{rel}, then --accept', **tags)
        old = json.load(open(bpath))
        diff = [f'{k}: {old.get(k)!r} -> {data.get(k)!r}' for k in sorted(set(old) | set(data)) if old.get(k) != data.get(k)]
        if not diff: return self.rep.add(cid, suite, 'pass', '', metrics={'entries': len(data)}, **tags)
        status = 'changed' if self.rep.intent.covers(cid) else 'fail'
        return self.rep.add(cid, suite, status, f'{len(diff)} of {len(data)} changed: ' + '; '.join(diff[:6]), metrics={'changed': len(diff), 'diff': diff[:40]}, **tags)

    def write_meta(self, commit):
        if self.mode != 'update': return
        os.makedirs(self.base, exist_ok=True)
        json.dump({'browser': self.browser, 'platform': plat(), 'commit': commit, 'note': 'Goldens are valid for this browser build only; elsewhere use --against <ref>.'},
                  open(os.path.join(self.base, 'meta.json'), 'w'), indent=1)


def accept(out, baselines, review_path):
    """--accept: copy exactly the reviewed, ok 'changed' and 'new' items of the last run into the baselines"""
    summ = json.load(open(os.path.join(out, 'summary.json')))
    fails = [c['id'] for c in summ['checks'] if c['status'] == 'fail']
    if fails:
        print(f'refused: {len(fails)} failing checks remain (first: {fails[0]}). Fix them, or list them in intent.json and re-run.'); return 2
    pend = [c for c in summ['checks'] if c['status'] in ('changed', 'new') and c.get('rel')]
    rv = {}
    if os.path.exists(review_path):
        d = json.load(open(review_path)); rv = {x['id']: x for x in (d if isinstance(d, list) else d.get('items', []))}
    def reviewed(cid):
        if cid in rv: return rv[cid]
        for k, x in rv.items():
            if '*' in k and fnmatch.fnmatchcase(cid, k): return x
        return None
    missing = [c['id'] for c in pend if not reviewed(c['id'])]
    bad = [c['id'] for c in pend if reviewed(c['id']) and not reviewed(c['id']).get('ok')]
    if missing:
        print(f'refused: {len(missing)} changed/new items are not in {review_path} (first: {missing[0]}). Look at each image and add {{"id": ..., "ok": true, "note": ...}}.'); return 2
    if bad:
        print(f'refused: {len(bad)} items were reviewed as not ok (first: {bad[0]}). Fix the code first.'); return 2
    n = 0
    for c in pend:
        src = os.path.join(out, 'cur', c['rel']); dst = os.path.join(baselines, c['rel'])
        if not os.path.exists(src): print('missing image of this run:', src); return 2
        os.makedirs(os.path.dirname(dst), exist_ok=True); shutil.copyfile(src, dst); n += 1
    print(f'accepted {n} baselines into {baselines}. Commit them with the code; quote the intent reason in the message.')
    return 0
