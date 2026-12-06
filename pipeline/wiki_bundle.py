#!/usr/bin/env python3
"""Resolve, verify and bundle a Wikipedia summary for every place in the game (standard library only).

For each required region:
  1. take its curated Wikipedia title (or, for NYC neighbourhoods, search Wikipedia for it)
  2. fetch the page summary (redirects followed)
  3. reject disambiguation pages, missing pages, and articles whose coordinates fall outside the region
Writes web/maps/wiki.js (bundled so the cards work offline from the first launch) and
reports/wikipedia.md listing anything that failed and needs a human decision.

Run:  python3 pipeline/wiki_bundle.py      (needs internet, ~5-10 minutes)
"""
import json, math, os, re, sys, time, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAPS = os.path.join(ROOT, "web", "maps")
UA = {"User-Agent": "KrishaMapper/1.0 (https://github.com/seandduncan/krisha-mapper) map-quiz build script",
      "Api-User-Agent": "KrishaMapper/1.0 (https://github.com/seandduncan/krisha-mapper)"}
LEVELS = ["world", "usa", "usc", "ny", "nyc", "nysub", "nyhd", "phi", "php", "mnl", "bag"]
# How far (degrees) an article's coordinates may sit outside the drawn shape (coastal capitals, simplified coastlines)
# checked by hand: the right article, whose single coordinate point lies off the region's outline (an island group's
# point in the sea between its islands, a capital's point at its city hall). Only these exact titles are accepted.
COORD_OK = {
    ("world", "Marshall Islands"): "Marshall Islands",
    ("usc", "Raleigh"): "Raleigh, North Carolina",
    ("phi", "Basilan"): "Basilan",
    ("php", "Basilan"): "Basilan",
    ("php", "Batanes"): "Batanes",
    ("php", "Benguet"): "Benguet",
    ("php", "Davao del Sur"): "Davao del Sur",
}
TOL = {"world": 1.0, "usa": 0.5, "usc": 0.1, "nysub": 0.01, "ny": 0.05, "nyc": 0.03, "nyhd": 0.01, "phi": 0.08, "php": 0.08, "mnl": 0.02, "bag": 0.003}


def get(url):
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
                return json.loads(r.read())
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            time.sleep(1 + i * 2)
        except Exception:
            time.sleep(1 + i * 2)
    return None


def level(k):
    p = os.path.join(MAPS, k + ".js")
    if not os.path.exists(p):
        return None
    s = open(p, encoding="utf-8").read()
    m = re.search(r'KM_DATA(?:\[%s\]|\.%s)\s*=' % (re.escape(json.dumps(k)), re.escape(k)), s)   # KM_DATA["k"]= or KM_DATA.k= (the subway)
    return json.loads(s[m.end():].strip().rstrip(";"))


def in_ring(x, y, r):
    ins, j = False, len(r) - 1
    for i in range(len(r)):
        (xi, yi), (xj, yj) = r[i], r[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / ((yj - yi) or 1e-15) + xi:
            ins = not ins
        j = i
    return ins


def dist(polys, x, y):
    best = 1e9
    for p in polys:
        if in_ring(x, y, p[0]) and not any(in_ring(x, y, h) for h in p[1:]):
            return 0.0
        for r in p:
            for i in range(len(r) - 1):
                (ax, ay), (bx, by) = r[i], r[i + 1]
                dx, dy = bx - ax, by - ay
                t = 0 if dx == dy == 0 else max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
                best = min(best, math.hypot(x - ax - t * dx, y - ay - t * dy))
    return best


def summary(title):
    return get("https://en.wikipedia.org/api/rest_v1/page/summary/" + urllib.parse.quote(title.replace(" ", "_"), safe=""))


def search(q):
    j = get("https://en.wikipedia.org/w/api.php?action=query&list=search&srlimit=5&format=json&srsearch=" + urllib.parse.quote(q))
    return [h["title"] for h in (j or {}).get("query", {}).get("search", [])]


def main():
    out, problems, notes = {}, [], []
    for k in LEVELS:
        d = level(k)
        if not d:
            continue
        out[k] = {}
        feats = [f for f in d["feats"] if f["req"]]
        print(f"{k}: {len(feats)} places")
        for f in feats:
            t = f.get("wiki")
            if not t:   # no card for this place: a note, not a failure
                notes.append(f"{k}: {f['name']} has no curated Wikipedia title")
                continue
            s = summary(t)
            if not s:
                problems.append(f"{k}: {f['name']} -> '{t}' does not exist"); continue
            if s.get("type") == "disambiguation":
                problems.append(f"{k}: {f['name']} -> '{t}' is a disambiguation page"); continue
            if not s.get("extract"):
                problems.append(f"{k}: {f['name']} -> '{t}' has no summary"); continue
            c = s.get("coordinates")
            if c:
                dd = dist(f["p"], c["lon"], c["lat"])
                if dd > TOL[k] and COORD_OK.get((k, f["name"])) != s["title"]:
                    problems.append(f"{k}: {f['name']} -> '{s['title']}' coordinates are {dd:.3f}° outside the region"); continue
            out[k][f["id"]] = {"q": t, "t": s["title"], "x": s["extract"],
                               "u": s.get("content_urls", {}).get("mobile", {}).get("page", ""), "v": 1}
            time.sleep(0.05)
    with open(os.path.join(MAPS, "wiki.js"), "w", encoding="utf-8") as fh:
        fh.write("window.KM_WIKI=" + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n")
    os.makedirs(os.path.join(ROOT, "reports"), exist_ok=True)
    total = sum(len(v) for v in out.values())
    lines = ["# Wikipedia link verification", "", f"Verified and bundled: {total} places.", ""]
    lines += (["## Needs a decision", ""] + [f"- {p}" for p in problems]) if problems else ["All places with a title verified."]
    if notes:
        lines += ["", "## No fact card (no curated title)", ""] + [f"- {n}" for n in notes]
    open(os.path.join(ROOT, "reports", "wikipedia.md"), "w", encoding="utf-8").write("\n".join(lines) + "\n")
    print(f"Bundled {total}; {len(problems)} problems, {len(notes)} places without a title (see reports/wikipedia.md)")
    if problems:
        sys.exit(1)


if __name__ == "__main__":
    main()
