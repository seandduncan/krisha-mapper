# Pixel-art fundamentals (project summary)

Short rules of thumb, written for this project. Apply them at native resolution.

## Colour ramps
- Build each material as a ramp of 3-5 steps, dark to light.
- Shift hue along the ramp, not just value: shadows move cooler (toward blue/purple),
  highlights move warmer (toward yellow/orange). About 10-20 degrees of hue per step is a
  good starting point; also lower saturation slightly at the extreme ends.
- Ramps should share colours where they can (a shared dark, a shared highlight) so the
  whole palette stays small and coherent.

## Limited palettes
- Max 16 colours per theme palette, ideally fewer. Every colour must earn its slot.
- Keep a clear value spread: test the palette in greyscale; neighbours should not merge.

## Light and form
- Choose one light direction per scene (default: top-left) and stick to it.
- Avoid pillow shading (dark rim all round, light centre): it flattens form and ignores
  the light source. Shade by planes facing toward or away from the light.

## Outlines
- Use outlines selectively. Prefer coloured (darkened local colour) outlines over pure
  black; drop or lighten the outline where light hits the edge ("selout").
- Region borders on maps are data, drawn by the pipeline; do not restyle them by hand.

## Clean edges, no accidental AA
- No partial alpha and no soft brushes. Every pixel is a deliberate palette colour.
- Manual anti-aliasing is allowed only on purpose, with palette colours, on large curves.
  Never on outer silhouettes against transparency.
- Watch for jaggies: lines should step in consistent runs (1-1-1, 2-2-2, 1-2-1-2), not 1-3-1.
- Remove orphan pixels and "doubles" (L-shaped corners) on 1px lines.

## Clusters over noise
- Group pixels into readable clusters of colour. Single stray pixels read as noise.
- Texture is suggested with a few deliberate clusters, not scattered speckles.

## Dithering
- Use sparingly: for large gradients (sky, ocean) or a deliberate retro look.
- Never dither small sprites, glyphs, or anything that must read at 1x; never on moving
  edges (it shimmers during globe rotation).
- Exception: allowed on large, slow, grid-locked fields (pattern fixed to map coordinates, only the boundary
  moves, frozen under reduced motion), e.g. the Habagat rain squalls (`docs/art/themes/philippines-habagat.md`).

## Readability at 1x
- Judge every asset at 1x and at the real on-screen scale first; zoomed views lie.
- Silhouette must read in one flat colour. Contrast between neighbouring regions and
  between selected/unselected states must be obvious at a glance.

## Scaling
- Integer scale factors only, nearest-neighbour only. Never bilinear, never 1.5x.

## Further reading
- Pedro Medeiros (Saint11) pixel art tutorials, CC BY 4.0: https://saint11.org/blog/pixel-art-tutorials/
- Slynyrd Pixelblog: https://www.slynyrd.com/pixelblog-catalogue
- Pixel Logic by Michael Azzi (book; sold via the author's Gumroad - verify the current link)
