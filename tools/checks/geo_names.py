#!/usr/bin/env python3
"""geo_names: every game's list of places to name against an authoritative list (count, ids, spelling, duplicates).

    python3 tools/checks/geo_names.py [--game world ...] [-v]       exit 0 = all pass, 1 = a check failed

References (tools/checks/data/*.json, each with its source in a "source" header; refresh with make_refs.py):
  world  un_m49.json + world_countries.json  UN members (193) and M49 names, with the owner's decisions (no Israel,
                                             UK as four countries, + Vatican City, Palestine, Taiwan, Kosovo) and
                                             the short names the game shows (a listed 'display' name)
  usa    us_states.json      Census 2020 FIPS state list         usc   us_states.json  state capitals
  ny     ny_counties.json    Census 2020 county FIPS (62)        nyc   nyc_nta2020.json  NYC Planning 2020 NTAs (197)
  nysub  nysub_complexes.json  MTA station complexes (424 / 472 stations)
  nyhd   nyhd_lpc.json       LPC designated districts (every record is in exactly one place)
  phi    pipeline/canonical.py PH_ISLANDS_RANKED (Wikipedia's area table, as cited there)
  php    ph_psgc.json        PSA PSGC 3Q 2026 provinces (82) + Metro Manila
  mnl    ph_ncr.json         PSA PSGC NCR: 16 cities + Pateros  bag   ph_baguio.json  PSA PSGC Baguio barangays (129)
Spelling: a game name must equal the official name, or the official name in the game's documented display form
(canonical.py tables). Fast: reads only the shipped JSON (about a second).
"""
import argparse, re, sys
import kmdata as K


def dupes(R, g, feats):
    ids = [f["id"] for f in feats]; names = [K.fold(f["name"]) for f in feats]
    d_id = sorted({i for i in ids if ids.count(i) > 1})
    if d_id: R.fail(g, f"duplicate ids: {d_id[:10]}")
    if g != "nysub":   # station names repeat on purpose (86 St x6): the game accepts any of them per dot
        d_n = sorted({f["name"] for f in feats if names.count(K.fold(f["name"])) > 1})
        if d_n: R.fail(g, f"two places with the same name: {d_n[:10]}")


def compare(R, g, got, want, label):
    """got/want: {key: name}. Keys must match exactly; names must match exactly."""
    miss = sorted(set(want) - set(got)); extra = sorted(set(got) - set(want))
    if miss: R.fail(g, f"missing from the game ({len(miss)}): " + ", ".join(f"{k} {want[k]}" for k in miss[:12]))
    if extra: R.fail(g, f"not in {label} ({len(extra)}): " + ", ".join(f"{k} {got[k]}" for k in extra[:12]))
    bad = [(k, got[k], want[k]) for k in sorted(set(got) & set(want)) if got[k] != want[k]]
    for k, a, b in bad[:12]:
        R.fail(g, f"{k}: game spells '{a}', {label} has '{b}'" + (" (only case/accents/punctuation differ)" if K.fold(a) == K.fold(b) else ""))
    if not (miss or extra or bad):
        R.ok(g, f"{len(want)} places match {label} (ids and spelling)")


def world(R, g, feats):
    W = K.ref("world_countries"); od = W["owner_decisions"]
    un = {m["iso2"]: m["name"] for m in W["un_members"]}
    if len(un) != 193: R.fail(g, f"reference lists {len(un)} UN members, not 193")
    want = {k: v for k, v in un.items() if k not in od["remove"]}
    m49 = {r["iso2"]: r["name"] for r in K.ref("un_m49")["rows"]}
    for k in od["add"]:
        want[k] = m49.get(k, od["add"][k].split(" (")[0])
    want = {k: W["display"].get(k, v) for k, v in want.items()}
    import canonical as C   # the four UK countries and the not-in-M49 additions are named in canonical.py
    cn = {c[0]: c[1] for c in C.COUNTRIES}
    for k in ("TW", "XK", "GB-ENG", "GB-SCT", "GB-WLS", "GB-NIR"):
        want[k] = cn[k]
    got = {f["id"]: f["name"] for f in feats}
    compare(R, g, got, want, "UN members + owner decisions")
    if len(feats) != W["expected_count"]: R.fail(g, f"{len(feats)} places, README says {W['expected_count']}")
    for k in od["remove"]:
        if k in got: R.fail(g, f"{k} is on the map against the owner's decision: {od['remove'][k]}")


def usa(R, g, feats):
    S = K.ref("us_states")["states"]
    compare(R, g, {f["id"]: f["name"] for f in feats}, {"US-" + s["usps"]: s["name"] for s in S}, "Census FIPS states")


def usc(R, g, feats):
    S = K.ref("us_states")["states"]
    compare(R, g, {f["id"]: f["name"] for f in feats}, {"CAP-" + s["usps"]: s["capital"] for s in S}, "state capitals")
    st = {"CAP-" + s["usps"]: s["name"] for s in S}
    bad = [f"{f['name']} says state '{f.get('st')}'" for f in feats if f["id"] in st and f.get("st") != st[f["id"]]]
    if bad: R.fail(g, "capital in the wrong state: " + "; ".join(bad[:10]))
    else: R.ok(g, "every capital is tied to its own state")


def ny(R, g, feats):
    compare(R, g, {f["id"]: f["name"] for f in feats}, {c["fips"]: c["name"] for c in K.ref("ny_counties")["counties"]}, "Census county FIPS")


def nyc(R, g, feats):
    ref = K.ref("nyc_nta2020")["ntas"]
    compare(R, g, {f["id"]: f["name"] for f in feats}, {n["nta2020"]: n["name"] for n in ref}, "NYC Planning 2020 NTAs")
    bb = [f"{f['name']} ({f.get('boro')})" for f in feats for n in ref if n["nta2020"] == f["id"] and f.get("boro") != n["boro"]]
    if bb: R.fail(g, "wrong borough: " + ", ".join(bb[:10]))


def nysub(R, g, feats):
    D = K.ref("nysub_complexes"); ref = {"cx" + c["complex_id"]: c for c in D["complexes"]}
    got = {f["id"]: f for f in feats}
    miss = sorted(set(ref) - set(got)); extra = sorted(set(got) - set(ref))
    if miss: R.fail(g, f"MTA complexes missing ({len(miss)}): {miss[:10]}")
    if extra: R.fail(g, f"not an MTA subway complex ({len(extra)}): {extra[:10]}")
    bad = [f"{k} '{got[k]['name']}'" for k in sorted(set(ref) & set(got))
           if K.fold(got[k]["name"]) not in {K.fold(n) for n in ref[k]["names"]} and
           not all(any(K.fold(p) in K.fold(n) for n in ref[k]["names"]) for p in re.split(r"[/-]", got[k]["name"]) if p.strip())]
    if bad: R.fail(g, "name is not an MTA stop name of that complex: " + ", ".join(bad[:10]))
    st = sum(ref[k]["stations"] for k in got if k in ref)
    if not (miss or extra or bad):
        R.ok(g, f"{len(got)} complexes ({st} MTA stations) match the MTA list, every name is an MTA stop name of its complex")
    if st != D["source"]["stations"]: R.fail(g, f"{st} stations, MTA says {D['source']['stations']}")


def nyhd(R, g, feats):
    recs = {r["lp"]: r["name"] for r in K.ref("nyhd_lpc")["districts"]}
    seen = {}
    for f in feats:
        for lp in f.get("lp", []):
            seen.setdefault(lp, []).append(f["name"])
    miss = sorted(set(recs) - set(seen)); twice = {k: v for k, v in seen.items() if len(v) > 1}; extra = sorted(set(seen) - set(recs))
    if miss: R.fail(g, f"LPC districts in no place ({len(miss)}): " + ", ".join(f"{k} {recs[k]}" for k in miss[:10]))
    if twice: R.fail(g, f"LPC districts in two places: {list(twice.items())[:5]}")
    if extra: R.fail(g, f"not a designated LPC district: {extra[:10]}")
    off = [f["name"] for f in feats if not any(K.fold(f["name"]) in K.fold(recs.get(lp, "")) or
                                             K.fold(f["name"]).replace("upperwestsidecentralparkwest", "") == "" for lp in f.get("lp", []))]
    if off: R.fail(g, "name is not in any of its LPC records: " + ", ".join(off[:10]))
    if not (miss or twice or extra or off):
        R.ok(g, f"all {len(recs)} designated LPC records are in exactly one of {len(feats)} places, named after them")


def phi(R, g, feats):
    import canonical as C
    compare(R, g, {f["id"]: f["name"] for f in feats}, {"ISL-" + n: n for _, n, _, _, _ in C.PH_ISLANDS_RANKED}, "Wikipedia's 33 largest islands (canonical.py)")


def php(R, g, feats):
    P = K.ref("ph_psgc")
    want = {"PH-" + str(p["psgc"]): p["name"] for p in P["provinces"]}; want["PH-NCR"] = P["ncr"]["name"]
    compare(R, g, {f["id"]: f["name"] for f in feats}, want, "PSA PSGC provinces + NCR")


def mnl(R, g, feats):
    import canonical as C
    disp = {psgc: game for game, psgc, _ in C.METRO_MANILA}
    want = sorted(disp.get(n, "?" + n) for n in K.ref("ph_ncr")["lgus"])
    got = sorted(f["name"] for f in feats)
    if got != want: R.fail(g, f"game {sorted(set(got) - set(want))} vs PSGC {sorted(set(want) - set(got))}")
    else: R.ok(g, f"{len(got)} LGUs match PSA PSGC NCR (16 cities + Pateros; 'City of X' shown as 'X')")


def bag(R, g, feats):
    import canonical as C
    B = K.ref("ph_baguio")["barangays"]
    want = {"BG-" + b["psgc"]: C.BAGUIO.get(b["name"], (b["name"],))[0] for b in B}
    odd = [b["name"] for b in B if "," in b["name"] and b["name"] not in C.BAGUIO]
    if odd: R.fail(g, f"PSA index-form names with no everyday form in canonical.BAGUIO: {odd[:10]}")
    compare(R, g, {f["id"]: f["name"] for f in feats}, want, "PSA PSGC Baguio barangays (everyday word order)")


CHECKS = dict(world=world, usa=usa, usc=usc, ny=ny, nyc=nyc, nysub=nysub, nyhd=nyhd, phi=phi, php=php, mnl=mnl, bag=bag)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--game", action="append", choices=K.GAMES)
    ap.add_argument("-v", "--verbose", action="store_true")
    a = ap.parse_args()
    R = K.Result("geo_names")
    for g in a.game or K.GAMES:
        if not K.has_game(g):
            R.note(g, "no data file (optional game not built)"); continue
        feats = K.req(g)
        dupes(R, g, feats)
        CHECKS[g](R, g, feats)
    return R.finish(a.verbose)


if __name__ == "__main__":
    sys.exit(main())
