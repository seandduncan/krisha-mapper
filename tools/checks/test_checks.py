#!/usr/bin/env python3
"""Self-test: each geo check fails on a planted error (so a PASS means something).

    python3 tools/checks/test_checks.py
"""
import copy, os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kmdata as K
import geo_names, geo_mask, geo_facts

_level, _facts = K.level, K.facts


def planted(game, fn=None, facts_fn=None):
    """K.level/K.req/K.facts return a mutated copy for one game"""
    lv = copy.deepcopy(_level(game)); fc = copy.deepcopy(_facts(game))
    if fn: fn(lv["feats"])
    if facts_fn: facts_fn(fc)
    K.level = lambda g: lv if g == game else _level(g)
    K.req = lambda g: [f for f in K.level(g)["feats"] if f.get("req")]
    K.facts = lambda g: fc if g == game else _facts(g)


class T(unittest.TestCase):
    def tearDown(self):
        K.level, K.facts = _level, _facts
        K.req = lambda g: [f for f in K.level(g)["feats"] if f.get("req")]

    def run_check(self, mod, game, *args):
        R = K.Result("t")
        f = K.req(game)
        if mod is geo_names: mod.dupes(R, game, f); mod.CHECKS[game](R, game, f)
        elif mod is geo_facts: mod.CHECKS[game](R, game, f, K.facts(game))
        else: mod.check(R, game, False)
        return R.fails

    def test_clean(self):
        for g in ("world", "nyc", "bag"):
            self.assertEqual(self.run_check(geo_names, g), [])
            self.assertEqual(self.run_check(geo_mask, g), [])

    def test_misspelling(self):
        def bad(fs): [f.update(name="Phillipines") for f in fs if f.get("id") == "PH"]
        planted("world", bad); self.assertTrue(self.run_check(geo_names, "world"))

    def test_missing_and_duplicate(self):
        def bad(fs):
            r = [f for f in fs if f.get("req")]; r[1]["name"] = r[0]["name"]; fs.remove(r[2])
        planted("nyc", bad); self.assertGreaterEqual(len(self.run_check(geo_names, "nyc")), 2)

    def test_owner_decision_israel(self):
        planted("world", lambda fs: fs.append(dict(fs[-1], id="IL", name="Israel")))
        self.assertTrue(any("owner" in m or "not in" in m for _, m in self.run_check(geo_names, "world")))

    def test_tiny_without_marker(self):
        def bad(fs):
            for f in fs:
                if f.get("name") == "Stuyvesant Town-Peter Cooper Village": f.pop("c")
        planted("nyc", bad); self.assertTrue(self.run_check(geo_mask, "nyc"))

    def test_marker_on_wrong_place(self):
        def bad(fs):
            for f in fs:
                if f.get("name") == "Gramercy": f["c"] = [-73.80, 40.70]
        planted("nyc", bad); self.assertTrue(self.run_check(geo_mask, "nyc"))

    def test_city_counted_twice(self):
        def bad(fc):
            for r in fc["PH-105500000"]["r"]:
                if r["k"] == "pop": r["n"] += 174777   # Dagupan added to Pangasinan again
        planted("php", facts_fn=bad); self.assertTrue(self.run_check(geo_facts, "php"))

    def test_wrong_capital(self):
        def bad(fc):
            for r in fc["US-NY"]["r"]:
                if r["k"] == "capital": r["v"] = "New York City"
        planted("usa", facts_fn=bad); self.assertTrue(self.run_check(geo_facts, "usa"))


if __name__ == "__main__":
    unittest.main(verbosity=1)
