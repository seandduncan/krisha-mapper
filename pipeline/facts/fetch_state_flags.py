#!/usr/bin/env python3
"""Fetch the current flags of states that changed since the vendored set (Mississippi 2021, Minnesota 2024, Utah 2024)
from Wikimedia Commons (public domain) into data/raw/facts/flags_states_current/, then run build_facts.py.
Needs internet. Run:  python3 pipeline/facts/fetch_state_flags.py && python3 pipeline/facts/build_facts.py"""
import os, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "data", "raw", "facts", "flags_states_current"); os.makedirs(OUT, exist_ok=True)
UA = {"User-Agent": "KrishaMapper/1.0 (https://github.com/seandduncan/krisha-mapper) flag fetch"}
for st, title in [("ms", "Flag_of_Mississippi.svg"), ("mn", "Flag_of_Minnesota.svg"), ("ut", "Flag_of_Utah.svg")]:
    url = "https://commons.wikimedia.org/wiki/Special:FilePath/" + title
    data = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()
    assert data.lstrip().startswith(b"<") and b"<svg" in data[:2000], title
    open(os.path.join(OUT, "us-%s.svg" % st), "wb").write(data); print("saved", st, len(data), "bytes")
