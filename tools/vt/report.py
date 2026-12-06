"""Results of a run: one row per check, an HTML contact sheet (out/vt/index.html) and out/vt/summary.json.

Statuses
  pass     the check holds
  fail     it does not, and nothing says it was expected: a regression until shown otherwise
  known    it fails, and tools/vt/expectations.json lists it as a known issue (does not fail the run)
  changed  a golden or data snapshot differs, and tools/vt/intent.json says this change was meant (needs review)
  new      no baseline yet (a new game, theme, viewport or state): review the image, then --accept
  warn     worth a look, never fails the run (small touch targets, a stale expectation, a noisy perf sample)
  skip     not applicable here (a globe for a flat-map check, no themes in this app, baselines for another browser)
"""
import fnmatch, html, json, os, sys, time
import numpy as np
from PIL import Image

ORDER = ['fail', 'changed', 'new', 'known', 'warn', 'skip', 'pass']
COLOR = {'fail': '#ff6b5a', 'changed': '#ffd23f', 'new': '#7fb8ff', 'known': '#c792ea', 'warn': '#ffa94d', 'skip': '#8890a0', 'pass': '#5fe08a'}


class Expectations:
    """tools/vt/expectations.json: known failures, by check-id glob, each with a reason"""
    def __init__(self, path):
        self.items = []
        if path and os.path.exists(path):
            self.items = json.load(open(path)).get('known', [])
        self.hits = {i: {'fail': 0, 'pass': 0} for i in range(len(self.items))}

    def match(self, cid):
        for i, e in enumerate(self.items):
            if fnmatch.fnmatchcase(cid, e['id']): return i, e
        return None, None


class Intent:
    """tools/vt/intent.json (not committed): what the change in progress is expected to alter"""
    def __init__(self, path):
        self.reason = ''; self.expect = []
        if path and os.path.exists(path):
            d = json.load(open(path)); self.reason = d.get('reason', ''); self.expect = d.get('expect', [])

    def covers(self, cid): return any(fnmatch.fnmatchcase(cid, p) for p in self.expect)


class Report:
    def __init__(self, out, expectations=None, intent=None, quiet=False):
        self.out = out; self.checks = []; self.t0 = time.time(); self.quiet = quiet
        os.makedirs(out + '/img', exist_ok=True)
        self.exp = expectations or Expectations(None); self.intent = intent or Intent(None)
        self.timing = {}; self.job_times = []

    def add(self, cid, suite, status, msg='', metrics=None, images=None, **tags):
        """record one check. A 'fail' listed in expectations.json becomes 'known'."""
        expected = None
        i, e = self.exp.match(cid)
        if e is not None:
            if status == 'fail': status = 'known'; expected = e.get('reason', ''); self.exp.hits[i]['fail'] += 1
            elif status == 'pass': self.exp.hits[i]['pass'] += 1
        rec = {'id': cid, 'suite': suite, 'status': status, 'message': msg, 'metrics': metrics or {}, 'images': images or []}
        if expected is not None: rec['known_issue'] = expected
        rec.update(tags)
        self.checks.append(rec)
        if not self.quiet:
            print(('PASS' if status == 'pass' else status.upper()).ljust(7), cid, (msg or '')[:150]); sys.stdout.flush()
        return status

    def amend(self, cid, fail_msg, **metrics):
        """turn a recorded check into a failure (a second finding of the same check, e.g. the cut-sprite counter)"""
        for c in reversed(self.checks):
            if c['id'] != cid: continue
            c['metrics'].update(metrics); c['message'] = ((c['message'] + '; ') if c['message'] else '') + fail_msg
            if c['status'] in ('pass', 'warn', 'skip'):
                i, e = self.exp.match(cid)
                if e is not None: c['status'] = 'known'; c['known_issue'] = e.get('reason', ''); self.exp.hits[i]['fail'] += 1; self.exp.hits[i]['pass'] = max(0, self.exp.hits[i]['pass'] - 1)
                else: c['status'] = 'fail'
                if not self.quiet: print(c['status'].upper().ljust(7), cid, c['message'][:150]); sys.stdout.flush()
            return True
        return False

    def img(self, name, arr, scale=1):
        p = f'img/{name}.png'; im = Image.fromarray(np.ascontiguousarray(arr))
        if scale != 1: im = im.resize((arr.shape[1] * scale, arr.shape[0] * scale), Image.NEAREST)
        im.save(os.path.join(self.out, p), optimize=False); return p

    def path(self, name): return os.path.join(self.out, 'img', name)

    def finish_expectations(self):
        """an expectation that matched only passing checks is stale: say so (warn), so it gets removed"""
        for i, e in enumerate(self.exp.items):
            h = self.exp.hits[i]
            if h['pass'] and not h['fail']:
                self.add('expect.stale.' + e['id'], 'expect', 'warn', f'listed as a known issue but all {h["pass"]} matching checks passed: remove it from expectations.json ({e.get("reason", "")[:80]})')

    def totals(self):
        return {s: sum(1 for c in self.checks if c['status'] == s) for s in ORDER}

    def write(self, meta):
        tot = self.totals()
        meta = dict(meta, seconds=round(time.time() - self.t0, 1), suite_seconds={k: round(v, 1) for k, v in self.timing.items()})
        summ = {'meta': meta, 'totals': tot, 'checks': sorted(self.checks, key=lambda c: (ORDER.index(c['status']), c['id']))}
        json.dump(summ, open(os.path.join(self.out, 'summary.json'), 'w'), indent=1, default=str)
        json.dump(self.job_times, open(os.path.join(self.out, 'jobs.json'), 'w'), indent=0)    # seconds per job (scheduling, profiling)
        open(os.path.join(self.out, 'index.html'), 'w').write(self.html(summ))
        return tot

    # ---------- contact sheet ----------
    def html(self, summ):
        E = html.escape; meta = summ['meta']; tot = summ['totals']; checks = summ['checks']
        def row(c, images=True):
            ims = ''.join(f'<a href="{E(p)}"><img loading="lazy" src="{E(p)}"></a>' for p in c['images']) if images else ''
            mt = E(json.dumps(c['metrics'], default=str)) if c['metrics'] else ''
            ki = f'<div class="k">known issue: {E(c["known_issue"])}</div>' if c.get('known_issue') else ''
            return (f'<tr class="{c["status"]}" id="c-{E(c["id"])}"><td class="st">{c["status"]}</td><td><b>{E(c["id"])}</b><br>{E(c["message"] or "")}'
                    f'{ki}<div class="m">{mt}</div></td><td>{ims}</td></tr>')
        def counts(key):
            vals = sorted({c.get(key) for c in checks if c.get(key)})
            out = []
            for v in vals:
                cs = [c for c in checks if c.get(key) == v]; bad = [c for c in cs if c['status'] not in ('pass', 'skip')]
                cells = ' '.join(f'<span style="color:{COLOR[s]}">{sum(1 for c in cs if c["status"] == s)} {s}</span>' for s in ORDER if any(c['status'] == s for c in cs))
                out.append(f'<li><a href="#{key}-{E(v)}">{E(v)}</a>: {cells}</li>')
            return '<ul class="idx">' + ''.join(out) + '</ul>'
        def section(key):
            out = []
            for v in sorted({c.get(key) for c in checks if c.get(key)}):
                cs = [c for c in checks if c.get(key) == v and c['status'] not in ('pass',)]
                lst = ''.join(f'<li class="{c["status"]}"><a href="#c-{E(c["id"])}">{E(c["id"])}</a> <span class="st">{c["status"]}</span></li>' for c in cs) or '<li>all pass</li>'
                out.append(f'<h3 id="{key}-{E(v)}">{key}: {E(v)}</h3><ul class="lst">{lst}</ul>')
            return ''.join(out)
        notpass = [c for c in checks if c['status'] != 'pass']
        sheets = [c for c in checks if c['metrics'].get('sheet') and c['images']]
        sheet_html = ('<h2 id="sheets">Sheets (' + str(len(sheets)) + ')</h2><p>Every game and theme: the home view, then three frames of a drag at 2x zoom. Look at them: a decoration on land, cut off or under the interface shows here even when no check fails.</p>'
                      + ''.join(f'<div><b>{E(c["game"])} · {E(c.get("theme") or "")} · {E(c["viewport"])}</b><br><a href="{E(c["images"][0])}"><img loading="lazy" class="sh" src="{E(c["images"][0])}"></a></div>' for c in sorted(sheets, key=lambda c: (c['game'], c.get('theme') or '', c['viewport'])))) if sheets else ''
        passed = [c for c in checks if c['status'] == 'pass']
        head = ' · '.join(f'<a href="#st-{s}" style="color:{COLOR[s]}"><b>{tot[s]}</b> {s}</a>' for s in ORDER)
        by_status = ''.join(f'<h2 id="st-{s}">{s} ({tot[s]})</h2><table>{"".join(row(c) for c in checks if c["status"] == s)}</table>' for s in ORDER if s != 'pass' and tot[s])
        return f'''<!doctype html><meta charset="utf-8"><title>Krisha Mapper visual tests</title>
<style>body{{font:14px system-ui;margin:16px;background:#14161c;color:#e8e8ee}}a{{color:#9cf}}table{{border-collapse:collapse;width:100%}}td{{border-top:1px solid #333;padding:6px 8px;vertical-align:top}}
.st{{font-weight:700;text-transform:uppercase}}{"".join(f".{s} .st,li.{s} .st{{color:{COLOR[s]}}}" for s in ORDER)}
img{{max-height:200px;max-width:640px;image-rendering:pixelated;margin:2px;border:1px solid #444}}.m{{color:#99a;font:12px ui-monospace,monospace;word-break:break-all}}.k{{color:#c792ea}}
img.sh{{max-height:260px;max-width:100%}}.idx li{{display:inline-block;margin:2px 14px 2px 0}}.lst{{columns:2;font:12px ui-monospace,monospace}}h3{{margin:14px 0 4px}}</style>
<h1>Krisha Mapper visual tests</h1>
<p>commit <b>{E(str(meta.get("commit")))}</b> · tier <b>{E(str(meta.get("tier")))}</b> · {E(str(meta.get("browser")))} · {E(str(meta.get("platform")))} · {meta.get("seconds")} s · games {E(", ".join(meta.get("games", [])))} · viewports {E(", ".join(meta.get("viewports", [])))}</p>
<p>{head}</p>
<p>Golden triptychs: baseline | this run | changed pixels in red. Motion sheets: first frame | last frame | unexplained pixels in red. Layout shots: offending boxes outlined.
{('<br>Intent: ' + E(meta.get("intent"))) if meta.get("intent") else ''}</p>
<h2>Filters</h2><p><b>By suite</b></p>{counts("suite")}<p><b>By game</b></p>{counts("game")}<p><b>By viewport</b></p>{counts("viewport")}
{by_status}
{sheet_html}
<h2 id="st-pass">pass ({tot["pass"]})</h2><table>{"".join(row(c, False) for c in passed)}</table>
<h2>Sections</h2>{section("suite")}{section("game")}{section("viewport")}
'''
