# Palette credits (art pass, 2026-12-05)

| Palette | Used by | Origin |
|---|---|---|
| `egg-her.hex` (15 colours) | `art/egg/figures-her*.png`; the left figure of `art/egg/couple-*.png` | Original to this project: the bench Easter egg's foreground materials for her (hair, skin, eyeliner, lips, hoops) in `web/js/egg.js`. No third-party palette. |
| `egg-him.hex` (15 colours) | `art/egg/figures-him*.png`; the right figure of `art/egg/couple-*.png` | Original to this project: his materials (buzz cut, beard, skin, light eyes, hoop) in `web/js/egg.js`. No third-party palette. |

The couple frames (`art/egg/couple-*.png`, 52 colours with both figures' clothes in both versions) are not registered
in `art/themes.json`: they exceed a 16-colour theme palette. Every colour of them is mapped to an `egg.js` material by
`art/egg/couple-*.png.keys.json`, and `tools/checks/egg_motion.py` fails on any colour without a material.
