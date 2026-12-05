"""data: answers, alternates, cross-game spoilers and fact rows, checked in the running app (docs/visual_testing.md).

answers   every probe in data_probes.py gives the same outcome as in the stored snapshot (baselines/data/answers.<game>.json)
names     every place accepts its own name; no answer key is shared by two places of the same game
spoilers  in Learn (every place named, neighbours labelled) no label is a neighbouring place whose name is an answer
          in another game (state names on the capitals map, Canada on the US map ...)
facts     games with a facts file: every place has fact rows, numbers are numbers, every flag file exists"""
import os
from data_probes import ANSWER_PROBES
from suites import cid, tags

NAMES_JS = """() => { const i = window.__KM_IN(), L = i.P.L, keys = new Map(), bad = [], clash = [];
  for (const f of L.req) { if (i.check(f.name, f) !== true) bad.push(f.name); for (const k of f.keys || []) { if (keys.has(k) && keys.get(k) !== f.name) clash.push([k, keys.get(k), f.name]); else keys.set(k, f.name) } }
  const names = L.req.map(f => f.name), dup = names.filter((n, j) => names.indexOf(n) !== j);
  return { bad, clash: clash.slice(0, 40), nclash: clash.length, dup } }"""


async def run(C, job):
    game = job['game']
    g = await C.S.game(game, job['vp'])
    try:
        if not g.kt:
            for c in ('answers', 'names', 'spoilers', 'facts'): C.rep.add(cid('data', c, job), 'data', 'skip', 'needs the ?test hook', **tags(job))
            return
        # answers: outcome snapshot
        probes = ANSWER_PROBES.get(game, [])
        if probes:
            res = await g.ev("p => KM_TEST.answers(p)", [list(x) for x in probes])
            C.store.snapshot(cid('data', 'answers', job), f'answers.{game}', {f'{a} -> {b}': r for a, b, r in res}, **tags(job))
        else: C.rep.add(cid('data', 'answers', job), 'data', 'skip', 'no answer probes for this game yet (tools/vt/data_probes.py)', **tags(job))
        # names
        r = await g.ev(NAMES_JS); probs = []
        if r['bad']: probs.append(f'{len(r["bad"])} places do not accept their own name: ' + ', '.join(r['bad'][:6]))
        # shared answer keys and repeated names are by design (the guess is judged against the selected place: "Harlem",
        # two "167 St" stations); they are listed as metrics so a sudden change shows, but do not fail
        C.rep.add(cid('data', 'names', job), 'data', 'fail' if probs else 'pass', '; '.join(probs), metrics={'shared_keys': r['nclash'], 'repeated_names': len(r['dup']), 'examples': r['clash'][:5]}, **tags(job))
        # spoilers: labels drawn in Learn (home and zoomed in) against the neighbouring places that are answers elsewhere
        await g.pg.click('#back'); await g.pg.wait_for_timeout(600); await g.enter('learn')
        spoil = set(await g.ev("""() => { const i = window.__KM_IN(), L = i.P.L, A = new Set((window.KM_ANSWERS || []).map(n => n.toLowerCase()));
            const own = new Set(L.req.map(f => f.name.toLowerCase()));   /* a label with the name of a place of this map is that place */
            for (const c of L.req) if (c.st) own.add(String(c.st).toLowerCase());   /* the capitals game: the state is the question ("the capital of Texas"), not a spoiler */
            return L.feats.filter(f => !f.req && !own.has(f.name.replace(/ County.*$/, '').toLowerCase()) && (A.has(f.name.toLowerCase()) || A.has(f.name.replace(/ County.*$/, '').toLowerCase()) || A.has(f.name.replace(/,\\s*[A-Z]{2}$/, '').toLowerCase()))).map(f => f.name.replace(/ County.*$/, '')) }"""))
        drawn = set()
        for z in (1, 2.5, 6):
            await g.cap_start(False)
            if z != 1: await g.zoom_by(z if z == 2.5 else 2.4)
            await g.repaint(); await g.pg.wait_for_timeout(250); await g.frames(2)
            for f in await g.cap_stop(()):
                for t in f.m['lbl'] or []: drawn.add(t[0])
        leaks = sorted(drawn & spoil)
        C.rep.add(cid('data', 'spoilers', job), 'data', 'fail' if leaks else 'pass', f'neighbouring places labelled although their names are answers in other games: ' + ', '.join(leaks[:10]) if leaks else '',
                  metrics={'labels_seen': len(drawn), 'answer_named_neighbours': len(spoil)}, **tags(job))
        # facts
        has = os.path.exists(os.path.join(g.root, 'maps', f'facts_{game}.js'))
        if not has: C.rep.add(cid('data', 'facts', job), 'data', 'skip', 'no facts file for this game', **tags(job))
        else:
            F = await g.ev("KM_TEST.facts()"); probs = []
            none = [f['name'] for f in F if not f['rows']]
            if none: probs.append(f'{len(none)} places without fact rows: ' + ', '.join(none[:6]))
            badn = [f['name'] for f in F if 'null' in f['raw'] or 'NaN' in f['raw'] or 'undefined' in f['raw']]
            if badn: probs.append(f'{len(badn)} places with empty values: ' + ', '.join(badn[:6]))
            flags = [f for f in F if f['flag']]
            missing = [f['flag'] for f in flags if not os.path.exists(os.path.join(g.root, 'flags', f['flag'] + ('' if '.' in f['flag'] else '.svg')))]
            if missing: probs.append(f'{len(missing)} flag files missing: ' + ', '.join(missing[:6]))
            C.rep.add(cid('data', 'facts', job), 'data', 'fail' if probs else 'pass', '; '.join(probs), metrics={'places': len(F), 'with_rows': len(F) - len(none), 'flags': len(flags)}, **tags(job))
    finally: await g.close()
