"""Shared loaders for the scripted geography checks (tools/checks/geo_*.py).

Plain python3 (json, re); no browser, no build step. Reads the shipped game data:
  web/maps/<game>.js        KM_DATA[<game>] = {"feats": [...], "proj": ...}
  web/maps/facts_<game>.js  KM_FACTS[<game>] = {"f": {<id>: {"flag": ..., "r": [rows]}}}
and the sourced reference files in tools/checks/data/*.json (each carries a "source" header).
"""
import json, os, re, sys, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
MAPS = os.path.join(ROOT, "web", "maps")
DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data")
sys.path.insert(0, os.path.join(ROOT, "pipeline"))

# every game of the carousel (README); nyhd ships only once its data was downloaded
GAMES = ["world", "usa", "usc", "ny", "nyc", "nysub", "nyhd", "phi", "php", "mnl", "bag"]


def _payload(path, var, game):
    with open(path, encoding="utf-8") as fh:
        s = fh.read()
    m = re.search(r"%s(?:\[\"%s\"\]|\.%s)\s*=" % (var, game, game), s)
    if not m:
        raise ValueError(f"{path}: no {var}[{game}]")
    body = s[m.end():].strip()
    if body.endswith(";"):
        body = body[:-1]
    return json.loads(body)


def has_game(game):
    return os.path.exists(os.path.join(MAPS, game + ".js"))


def level(game):
    return _payload(os.path.join(MAPS, game + ".js"), "KM_DATA", game)


def req(game):
    return [f for f in level(game)["feats"] if f.get("req")]


def facts(game):
    p = os.path.join(MAPS, f"facts_{game}.js")
    return _payload(p, "KM_FACTS", game)["f"] if os.path.exists(p) else None


def ref(name):
    with open(os.path.join(DATA, name + ".json"), encoding="utf-8") as fh:
        return json.load(fh)


def fold(s):
    """spelling-insensitive key: accents, case, punctuation and 'saint'/'st.' folded away"""
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    s = s.replace("’", "'").replace("st.", "saint ")
    return re.sub(r"[^a-z0-9]", "", s)


class Result:
    """collects failures and notes; exit code 1 when any check failed"""

    def __init__(self, name):
        self.name, self.fails, self.notes, self.passes = name, [], [], []

    def ok(self, game, msg): self.passes.append((game, msg))
    def fail(self, game, msg): self.fails.append((game, msg))
    def note(self, game, msg): self.notes.append((game, msg))

    def finish(self, verbose=False):
        if verbose:
            for g, m in self.passes:
                print(f"  ok    {g:6} {m}")
        for g, m in self.notes:
            print(f"  note  {g:6} {m}")
        for g, m in self.fails:
            print(f"  FAIL  {g:6} {m}")
        print(f"{self.name}: {'FAIL' if self.fails else 'PASS'} ({len(self.passes)} passed, {len(self.fails)} failed, {len(self.notes)} notes)")
        return 1 if self.fails else 0
