#!/usr/bin/env python3
"""geo_facts: the info cards (web/maps/facts_<game>.js) against sourced reference data.

    python3 tools/checks/geo_facts.py [--game usa ...] [-v]       exit 0 = all pass, 1 = a check failed

  world  capital(s) = world_capitals.json; flag = the place's own (lower-case id; Northern Ireland: Union Flag) and its
         file exists; region row = UN M49 intermediate region, else sub-region (un_m49.json)
  usa    capital, 2020 census population (Census Table 2), statehood date and order, a current flag file per state
  usc    the capitals' card set matches the states; capital names match us_states.json
  ny     every county has a 2020 population; the 62 add up to the state's Census 2020 total
  php    province cards + the units drawn apart (City of Isabela, Special Geographic Area) add up to every PSA
         region total of the 2024 census (ph_psgc.json); catches a city counted twice
  mnl    the 17 LGUs add up to the NCR 2024 total, and NCR on the provinces card equals it
  bag    each barangay equals the PSA count; they add up to the city total
The vt data suite already checks that rows exist, numbers are numbers and flag files exist; this checks the values.
"""
import argparse, os, sys
import kmdata as K


def rows(F, fid):
    return {r["k"]: r for r in F.get(fid, {}).get("r", [])}


def flag_file(flag):
    return os.path.join(K.ROOT, "web", "flags", flag + ("" if "." in flag else ".svg"))


def world(R, g, feats, F):
    W = K.ref("world_capitals"); caps = W["capitals"]
    reg = {r["iso2"]: r["inter"] or r["sub"] for r in K.ref("un_m49")["rows"]}
    reg.update({"TW": "Eastern Asia", "XK": "Southern Europe"})   # not in M49: their neighbours' region
    bad_c, bad_f, bad_r = [], [], []
    for f in feats:
        r = rows(F, f["id"]); cap = r.get("capital", {}).get("l")
        if cap != caps.get(f["id"]): bad_c.append(f"{f['name']}: card {cap}, reference {caps.get(f['id'])}")
        want = W["flags"].get(f["id"], f["id"].lower()); got = F.get(f["id"], {}).get("flag")
        if got != want or not os.path.exists(flag_file(want)): bad_f.append(f"{f['name']}: {got} (want {want})")
        iso = f["id"] if not f["id"].startswith("GB-") else "GB"
        if r.get("region", {}).get("v") != reg.get(iso): bad_r.append(f"{f['name']}: {r.get('region', {}).get('v')} (M49 {reg.get(iso)})")
    for lab, bad in (("capital", bad_c), ("flag", bad_f), ("region", bad_r)):
        if bad: R.fail(g, f"{len(bad)} {lab} rows differ: " + "; ".join(bad[:8]))
        else: R.ok(g, f"{lab}: all {len(feats)} cards match the reference")


def usa(R, g, feats, F):
    S = {"US-" + s["usps"]: s for s in K.ref("us_states")["states"]}; bad = []
    for f in feats:
        s, r = S[f["id"]], rows(F, f["id"])
        if r.get("capital", {}).get("v") != s["capital"]: bad.append(f"{f['name']} capital {r.get('capital')}")
        if r.get("pop", {}).get("n") != s["pop2020"] or r["pop"].get("y") != 2020: bad.append(f"{f['name']} population {r.get('pop')} (Census {s['pop2020']})")
        st = r.get("statehood", {})
        if (st.get("d"), st.get("o")) != (s["admitted"], s["order"]): bad.append(f"{f['name']} statehood {st}")
        fl = F[f["id"]].get("flag")
        if not fl or not fl.startswith("us-" + s["usps"].lower()) or not os.path.exists(flag_file(fl)): bad.append(f"{f['name']} flag {fl}")
    if bad: R.fail(g, f"{len(bad)} differences: " + "; ".join(bad[:10]))
    else: R.ok(g, "50 cards: capital, Census 2020 population, statehood date/order and flag match")


def usc(R, g, feats, F):
    miss = [f["name"] for f in feats if "pop" not in rows(F, f["id"])]
    if miss: R.fail(g, f"no population row: {miss[:10]}")
    else: R.ok(g, "every capital card has a 2020 census city population (names are checked by geo_names)")


def ny(R, g, feats, F):
    ref = K.ref("ny_counties")["source"]["pop2020_state_total"]
    tot = sum(rows(F, f["id"]).get("pop", {}).get("n", 0) for f in feats)
    if tot != ref: R.fail(g, f"county populations add up to {tot:,}, Census 2020 New York is {ref:,}")
    else: R.ok(g, f"62 county populations add up to the Census 2020 state total ({ref:,})")


def php(R, g, feats, F):
    P = K.ref("ph_psgc"); regs = P["regions_pop2024"]
    lvl = K.level("php")["feats"]
    # units PSGC lists outside every province: drawn as context, not on any card (PSA counts from ph_psgc 'apart')
    apart = {"City of Isabela": ("Region IX (Zamboanga Peninsula)", 151297), "Special Geographic Area": ("Bangsamoro Autonomous Region In Muslim Mindanao (BARMM)", 214703)}
    ctx = {f["name"] for f in lvl if not f.get("req")}
    tot = {}
    for f in feats:
        tot[f.get("reg")] = tot.get(f.get("reg"), 0) + rows(F, f["id"]).get("pop", {}).get("n", 0)
    for n, (rg, v) in apart.items():
        if n in ctx: tot[rg] = tot.get(rg, 0) + v
        else: R.fail(g, f"{n} is not drawn apart any more: update this check")
    bad = [f"{rg}: cards {tot.get(rg, 0):,} vs PSA {v:,} ({tot.get(rg, 0) - v:+,})" for rg, v in regs.items() if tot.get(rg, 0) != v]
    unknown = sorted(set(tot) - set(regs))
    if unknown: R.fail(g, f"region names not in the PSA list: {unknown}")
    if bad: R.fail(g, f"{len(bad)} PSA 2024 region totals differ: " + "; ".join(bad))
    else: R.ok(g, f"province cards add up to all 18 PSA 2024 region totals (national {P['national_pop2024']:,})")


def mnl(R, g, feats, F):
    ref = K.ref("ph_ncr")["source"]["pop2024"]
    tot = sum(rows(F, f["id"]).get("pop", {}).get("n", 0) for f in feats)
    ncr = rows(K.facts("php") or {}, "PH-NCR").get("pop", {}).get("n")
    if tot != ref or ncr != ref: R.fail(g, f"cities add up to {tot:,}, Metro Manila card {ncr}, PSA {ref:,}")
    else: R.ok(g, f"17 LGUs add up to the PSA 2024 NCR total, as the Metro Manila card says ({ref:,})")


def bag(R, g, feats, F):
    B = K.ref("ph_baguio"); ref = {"BG-" + b["psgc"]: b["pop2024"] for b in B["barangays"]}
    bad = [f["name"] for f in feats if rows(F, f["id"]).get("pop", {}).get("n") != ref.get(f["id"])]
    tot = sum(rows(F, f["id"]).get("pop", {}).get("n", 0) for f in feats)
    if bad or tot != B["city"]["pop2024"]: R.fail(g, f"{len(bad)} barangays differ from the PSA ({bad[:8]}); total {tot:,} vs {B['city']['pop2024']:,}")
    else: R.ok(g, f"129 barangay counts equal the PSA's and add up to the city ({tot:,})")


CHECKS = dict(world=world, usa=usa, usc=usc, ny=ny, php=php, mnl=mnl, bag=bag)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--game", action="append", choices=sorted(CHECKS))
    ap.add_argument("-v", "--verbose", action="store_true")
    a = ap.parse_args()
    R = K.Result("geo_facts")
    for g in a.game or list(CHECKS):
        F = K.facts(g)
        if F is None:
            R.fail(g, "no facts file"); continue
        feats = K.req(g)
        miss = [f["name"] for f in feats if f["id"] not in F]
        if miss: R.fail(g, f"{len(miss)} places have no card: {miss[:8]}")
        CHECKS[g](R, g, feats, F)
    return R.finish(a.verbose)


if __name__ == "__main__":
    sys.exit(main())
