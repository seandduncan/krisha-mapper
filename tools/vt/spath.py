"""sprites.path: how every moving sprite moves at 120 Hz (docs/visual_testing.md 6.4).

The scene of the current view is drawn again and again, synchronously, with its clock stepped (no screen refresh is
waited for, so a path of two minutes is checked in a few seconds). Its fields and veil are skipped while it runs
(they place nothing); props, movers, fliers and the sky's birds are drawn as in the app and report where they were
drawn (KM_SCENE.items, with the mirror flag). First a coarse pass over the longest period (100 ms steps) finds the
moments where something happens (a turn, a flip, a fade, an entry or exit, a big step); then each of those moments,
and the first second, is drawn at 120 Hz (8.33 ms steps). On those fine tracks:

  whole     every drawn position is a whole pixel
  jump      no step between two frames is larger than max(2, 3 x the median moving step) px (no teleport)
  jitter    no back-and-forth: between two reversals of the horizontal direction the sprite travels at least 2 px
  flip      a sprite that faces a way is mirrored only where it turns round: while it moves, its mirror flag agrees
            with its direction (the convention is learned per item from the majority of its moving frames)
  pop       on the screen, its alpha never changes by more than .35 in one frame and it never appears or vanishes
            away from a screen edge with alpha >= .5
  surface   the framework's cut-sprite counter stays 0 (every sprite pixel on its surface)
Items without a facing (birds, gulls, leaves, fish, the satellite, fireworks) skip the flip test."""

PROBE = r"""
async ({ coarse, fine, dur, win, maxWin, only }) => {
  const dbg = window.__kmDbg && __kmDbg(), key = dbg && dbg.key, A = window.KM_ART && KM_ART[key];
  if (!A || !A.deco || !window.KM_SCENE || !KM_SCENE.defs) return null;
  /* the scene that is shown (a theme scene replaces the game's own: find it by what the engine calls) */
  let cc = null, sk = null; const defs = KM_SCENE.defs;
  const saved = {};
  for (const k of Object.keys(defs)) { const a = KM_ART[k]; if (!a || !a.deco) continue; saved[k] = a.deco; const d0 = a.deco; a.deco = function (c) { cc = c; sk = k; return d0.call(this, c) } }
  __kmSet({}); await __frames(3);
  for (const k in saved) KM_ART[k].deco = saved[k];
  if (!cc || !sk) return null;
  const def = defs[sk], f0 = def.fields, v0 = def.veil, t0 = cc.t, d0 = new Uint8ClampedArray(cc.d), rec = KM_SCENE.record;
  def.fields = null; def.veil = null; KM_SCENE.record = true; KM_SCENE.stats.guard = 0; KM_SCENE.stats.by = null;
  const W = cc.W, H = cc.H, draw = KM_ART[sk].deco;
  const tracks = {};
  const shot = (T, pass) => {
    cc.t = T; draw.call(KM_ART[sk], cc);
    for (const it of KM_SCENE.items) {
      if (it.kind === 'scatter' || it.kind === 'frame' || (only && it.id !== only)) continue;
      const e = it.e || 0, x = it.x + e, y = it.y + e, w = it.w - 2 * e, h = it.h - 2 * e;
      const on = x + w > 0 && y + h > 0 && x < W && y < H;
      (tracks[it.id] || (tracks[it.id] = { kind: it.kind, w, h, c: [], f: [] }))[pass].push([T - t0, x, y, it.a, it.f || 0, on ? 1 : 0]);
    }
  };
  try {
    for (let T = 0; T <= dur; T += coarse) shot(t0 + T, 'c');
    /* moments worth a close look, from the coarse tracks */
    const at = [0];
    for (const id in tracks) {
      const c = tracks[id].c; let sg = 0;
      for (let i = 1; i < c.length; i++) {
        const p = c[i - 1], q = c[i], dx = q[1] - p[1];
        if (dx) { const s = Math.sign(dx); if (sg && s !== sg) at.push(q[0]); sg = s }
        if (q[4] !== p[4] || q[5] !== p[5] || Math.abs(q[3] - p[3]) > .01 || Math.abs(dx) > 6 || Math.abs(q[2] - p[2]) > 6 || q[0] - p[0] > coarse * 1.5) at.push(q[0]);
      }
      if (c.length && c[c.length - 1][0] < dur - coarse) at.push(c[c.length - 1][0] + coarse);   /* it stopped being drawn */
    }
    at.sort((a, b) => a - b);
    const wins = []; for (const t of at) { const a = Math.max(0, t - win), b = t + win; if (wins.length && a <= wins[wins.length - 1][1]) wins[wins.length - 1][1] = Math.max(wins[wins.length - 1][1], b); else wins.push([a, b]) }
    const pick = wins.length > maxWin ? wins.filter((_, i) => i % Math.ceil(wins.length / maxWin) === 0) : wins;
    let n = 0;
    for (const [a, b] of pick) { for (let T = a; T <= b; T += fine) { shot(t0 + T, 'f'); n++ } for (const id in tracks) tracks[id].f.push(null) }   /* null: a gap between windows */
    const deep = [];   /* items placed but not shown at this scale: where and from which scale they show */
    if (!only) for (const it of (KM_SCENE._st[sk] || {}).placed || []) { if (it.kind === 'frame' || !(it.pos || it.wob || it.bob)) continue; if (cc.globe ? !it.Rmin || it.Rmin <= cc.view.R * 1.001 : !it.kmin || it.kmin <= cc.k * 1.001) continue; const p = it.pos ? it.pos(t0) : it.m; deep.push({ id: it.id, kmin: it.kmin, Rmin: it.Rmin, m: [p[0], p[1]], o: it.pos ? 0 : it.wob ? 1 : 2 }) }
    deep.sort((a, b) => a.o - b.o);
    return { scene: sk, deep, k: cc.k, R: cc.globe && cc.view ? cc.view.R : 0, W, H, tracks, wins: pick.length, frames: n, guard: KM_SCENE.stats.guard || 0, by: KM_SCENE.stats.by || null };
  } finally {
    def.fields = f0; def.veil = v0; KM_SCENE.record = rec; cc.t = t0; cc.d.set(d0); __kmSet({});
  }
}
"""

NOFACE = ('bird', 'gull', 'leaf', 'fish', 'satellite', 'rocket', 'goose', 'egret', 'sun', 'pen', 'bunting', 'falls', 'parol', 'compass', 'dsun', 'anch', 'pine', 'berry', 'ship')


def segments(f):
    seg, cur = [], []
    for r in f:
        if r is None:
            if cur: seg.append(cur)
            cur = []
        else: cur.append(r)
    if cur: seg.append(cur)
    return seg


def judge(res, edge=3):
    """problems per item: list of (item, test, message)"""
    out = []; W, H = res['W'], res['H']
    for iid, t in res['tracks'].items():
        segs = segments(t['f'])
        steps = []
        for s in segs:
            for p, q in zip(s, s[1:]):
                if p[5] and q[5]: steps.append(max(abs(q[1] - p[1]), abs(q[2] - p[2])))
        mv = sorted(v for v in steps if v)
        med = mv[len(mv) // 2] if mv else 0
        lim = max(2, 3 * med)
        bad = {'whole': 0, 'jump': [], 'jitter': [], 'flip': [], 'pop': []}
        votes = {(1, 0): 0, (1, 1): 0, (-1, 0): 0, (-1, 1): 0}; flipsteps = []
        for s in segs:
            for r in s:
                if r[1] != int(r[1]) or r[2] != int(r[2]): bad['whole'] += 1
            last_rev, sg, travel = None, 0, 0
            for p, q in zip(s, s[1:]):
                dx, dy = q[1] - p[1], q[2] - p[2]
                if p[5] and q[5] and max(abs(dx), abs(dy)) > lim: bad['jump'].append((round(q[0]), max(abs(dx), abs(dy))))
                if dx:
                    sx = 1 if dx > 0 else -1
                    if sg and sx != sg:
                        if last_rev is not None and travel < 2 and q[5]: bad['jitter'].append(round(q[0]))
                        last_rev, travel = q[0], 0
                    travel += abs(dx); sg = sx
                # pops: alpha jumps on screen, appearing / vanishing away from an edge
                if p[5] and q[5] and abs(q[3] - p[3]) > .35: bad['pop'].append((round(q[0]), 'alpha %.2f -> %.2f' % (p[3], q[3])))
            # appear / vanish inside a fine window (present in one frame, absent in the next)
        # presence gaps inside fine windows: rows are per frame only while drawn; a time gap > 1.5 frames inside a segment
        for s in segs:
            for p, q in zip(s, s[1:]):
                if q[0] - p[0] > 8.34 * 1.5:
                    for r, what in ((p, 'vanished'), (q, 'appeared')):
                        x, y = r[1], r[2]; w, h = t['w'], t['h']
                        inside = x > edge and y > edge and x + w < W - edge and y + h < H - edge
                        if inside and r[3] >= .5: bad['pop'].append((round(r[0]), what + ' at %d,%d' % (x, y)))
        # facing and back-and-forth over the whole period, on the coarse track (100 ms steps)
        c = t['c']; last_rev, sg, travel = None, 0, 0
        for p, q in zip(c, c[1:]):
            dx = q[1] - p[1]
            if not dx or not (p[5] and q[5]): continue
            sx = 1 if dx > 0 else -1
            if q[3] > 0: votes[(sx, q[4])] += 1; flipsteps.append((q[0], sx, q[4]))
            if sg and sx != sg:
                if last_rev is not None and travel < 2: bad['jitter'].append(round(q[0]))
                last_rev, travel = q[0], 0
            travel += abs(dx); sg = sx
        if not any(n in iid for n in NOFACE) and flipsteps:
            conv = 0 if votes[(1, 0)] + votes[(-1, 1)] >= votes[(1, 1)] + votes[(-1, 0)] else 1   # 0: unmirrored faces right
            wrong = [(t_, sx, fl) for t_, sx, fl in flipsteps if (fl ^ conv) != (0 if sx > 0 else 1)]
            if len(wrong) > max(2, .02 * len(flipsteps)): bad['flip'] = [round(w[0]) for w in wrong]
        msgs = []
        if bad['whole']: msgs.append(('whole', f'{bad["whole"]} drawn positions not on whole pixels'))
        if bad['jump']: msgs.append(('jump', f'{len(bad["jump"])} steps over {lim} px (largest {max(j[1] for j in bad["jump"])} px at {bad["jump"][0][0]} ms)'))
        if bad['jitter']: msgs.append(('jitter', f'{len(bad["jitter"])} back-and-forth reversals (first at {bad["jitter"][0]} ms)'))
        if bad['flip']: msgs.append(('flip', f'mirrored against its direction in {len(bad["flip"])} of {len(flipsteps)} moving 100 ms steps (first at {bad["flip"][0]} ms)'))
        if bad['pop']: msgs.append(('pop', f'{len(bad["pop"])} pops ({bad["pop"][0][1]} at {bad["pop"][0][0]} ms)'))
        for test, m in msgs: out.append((iid, test, m))
    return out


ARGS = {'coarse': 100, 'fine': 1000 / 120, 'win': 450, 'maxWin': 40}


async def run_path(C, id_, job, g, dur=120000, deep=6):
    """at the home view, then for each moving item that shows only closer in (a ferry from zoom 14), at the scale
    from which it shows, centred on it"""
    from suites import tags
    res = await g.ev(PROBE, dict(ARGS, dur=dur, only=None))
    if not res:
        return C.rep.add(id_, 'sprites', 'skip', 'no scene on the decoration framework at this view', **tags(job))
    probs = judge(res)
    v0 = await g.view(); zoomed = []
    for it in res.get('deep', [])[:deep]:
        if it.get('Rmin'): await g.set_view(lam=it['m'][0], phi=it['m'][1], zoom=v0['zoom'] * it['Rmin'] * 1.08 / res['R'])   # a globe: R grows with zoom
        else: await g.set_view(cx=it['m'][0], cy=it['m'][1], z=it['kmin'] * 1.08 / (res['k'] / v0['z']))   # k = s * z
        await g.repaint()
        r2 = await g.ev(PROBE, dict(ARGS, dur=dur, only=it['id']))
        if not r2: continue
        zoomed.append(it['id']); probs += [(i + ' (zoom)', t, m) for i, t, m in judge(r2)]
        res['guard'] += r2['guard']; res['tracks'].update({i + ' (zoom)': t for i, t in r2['tracks'].items()})
        if r2['guard']: res['by'] = dict(res['by'] or {}, **(r2['by'] or {}))
    if zoomed: await g.set_view(**{k: v0[k] for k in ('cx', 'cy', 'z', 'lam', 'phi', 'zoom') if k in v0}); await g.repaint()
    moving = {i: t for i, t in res['tracks'].items() if len({(r[1], r[2]) for r in t['c']}) > 1}
    msg = '; '.join(f'{i}: {m}' for i, _, m in probs[:8])
    if res['guard']: msg = (msg + '; ' if msg else '') + f'{res["guard"]} sprite pixels off their surface (' + ', '.join(sorted((res['by'] or {}).keys())[:4]) + ')'
    st = 'fail' if probs or res['guard'] else 'pass'
    C.rep.add(id_, 'sprites', st, msg, metrics={'scene': res['scene'], 'items': len(res['tracks']), 'zoomed': zoomed, 'moving': sorted(moving), 'windows': res['wins'], 'frames': res['frames'], 'guard': res['guard'],
              'problems': [list(p) for p in probs]}, **tags(job))
    return res
