# tools/mapgen

Deterministic GeoJSON -> pixel-art map pipeline: per level an indexed PNG per theme
(`art/<region>/<theme>/map/<level>.png`), an ID mask (`data/maps/<level>.mask.png` + `.mask.bin`)
and `data/maps/<level>.regions.json`. Stdlib only (Python 3.10+); Pillow optional.

```sh
cp tools/mapgen/levels.example.json tools/mapgen/levels.json   # then edit
python3 tools/mapgen/build_maps.py inspect data/raw/amcharts/usaLow.json
python3 tools/mapgen/build_maps.py build --level usa-states --preview -v
python3 -m unittest discover -s tools/mapgen/tests -v
```

Full docs: `.claude/skills/map-raster/` (pipeline, config, small regions, Aseprite touch-ups,
new levels) and `docs/maps/hit-testing.md` (tap -> region id on iOS and web).
