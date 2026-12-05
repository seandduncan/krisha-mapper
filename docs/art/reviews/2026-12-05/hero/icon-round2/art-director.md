# Icon / fireworks / classic palettes round 2 — art-director
Icon HOLD (low/med pixel fixes), fireworks HOLD, classic palettes PASS.

Icon fixes:
- 64 px:
  - (15,10)→1D5492; (53,27)→A0844E.
  - Isthmus: (28,37) and (30,37)→1D5492, (28-30,36)→7FAE58, giving one straight isthmus (26..31,36).
  - Cloud fused to the rim: (11,13) and (12,12)→1D5492.
- 32 px:
  - Ice: (13,2) and (16,2)→1D5492; (20,3) and (20,5)→15306E.
  - Land: (21,3)→15306E; (15,16)→1D5492; (18,16)→15306E.
  - Limb: (4,23)→15306E.
  - South American sand: (17,24-25)→4E8A4A.
  - Stars at (4,4), (27,4), (4,27), (27,27).
  - Lower-right ring (27,24)–(24,27)→3A6CBC.
- Reviewers' extras:
  - 64 px southern puffs dimmed one step (C6D6E4 body, 7DB6EE underside, lit top-left kept).
  - Shade the Sahara's right edge on rows 27–31.
  - 32 px lit heart pixel at (14,9).
  - Ocean lit step: 1D5492→~1E6496.

Fireworks:
- One drop per burst: `const drop = Math.round(f*f*5)` outside the spoke and tail loops, so the spokes stay clean staircases.
- Re-capture mid-flight (f≈0.5) and burn-out (f>0.8).

Classic palettes, non-blocking:
- TH.world.css[3] #2fd3e0 and TH.nyc/nyhd.css[4] #ff3caa no longer match the new fill colours (#21C5D2, #FF6DD1). Update them if the accent is meant to echo the fill.
