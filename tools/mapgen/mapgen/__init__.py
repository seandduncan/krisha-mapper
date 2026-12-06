"""mapgen: deterministic GeoJSON -> pixel-art map pipeline for Krisha Mapper.

Stdlib only (Pillow is used opportunistically to *read* hand-edited PNGs).

Modules
-------
errors      MapgenError, the single exception type the CLI reports.
geo         GeoJSON loading, filtering and grouping features into regions.
projection  Projections (equirectangular/local, Natural Earth I, Albers, Mercator)
            and fitting projected geometry into a pixel box.
raster      Aliasing-free scanline polygon fill into a uint16 ID mask.
analysis    Small-region repair, 1-px borders, adjacency, label points, colouring.
palette     .hex palettes and theme role maps.
png         Minimal deterministic PNG writer (indexed / RGB / RGBA) and reader.
pipeline    Level config -> output files (PNG per theme, mask, regions.json).
"""

__all__ = ["MapgenError", "__version__"]
__version__ = "1.0.0"

from .errors import MapgenError  # noqa: E402
