# Egg round 1: pixel-art-style-reviewer, NEEDS_WORK 69/100

No blockers. The heads are strong. The bodies and ramps are weak.

## Fixes

- **His hair:** ramp hue-shift.
  - hairBo 7A6442→6E5246
  - hairB2 A08656→9C7A56
  - hairB3 DCC79A→E6D69A
  - On the lit top-left, outline with hairB2, not hairBo (this removes the pillow ring).
  - Add a third beard tone (~#6E4630) under the jaw.
- **Plaid:**
  - jack2 5A6E90→525E8C
  - jack3 9FB2CC→A8BACC
  - Replace the dead grey plc2 #9A9A98 with #8E96A8.
- **Puffer:**
  - puff2 2C323D→2A2B40
  - puff3 5A6577→667078
- **Her snow coat:**
  - Add a real shadow mass (3–5 px clusters of wcoat2) on the right and under the hair, and shift wcoat2 toward #3E2830.
  - Widen the lit area into a 2–4 px top-left shoulder cluster.
- **Her spring top:**
  - Replace the 1 px rim with a 2–3 px lit cluster on the top-left shoulder and a shadow cluster down the right and under the hair.
  - Shift the shadow #1B1920 toward violet.
- **Her hair:**
  - Grow the 4C3A46 highlight to 5–8% of hair pixels, as strand clusters on the crown and outer curve.
  - Add a lighter, cooler rim step so the hair separates from the black railing.
- **Patterns:**
  - Bend the dot and plaid rows 1 px over the shoulders and back.
  - Use the darker dot and line colours on the shadow side, and fewer bright dots, so the faces stay the brightest point.
- **Hands:** add 1 shadow pixel on the underside of each.
- **Palette:** merge the near-duplicate whites and creams kept only for per-person keys, where the keys allow it.
- **Scene (egg.js):** in spring, his blond head is low-contrast against the sunset band. Lower the sky value behind his head by 1 step.
