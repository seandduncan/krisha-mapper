# The in-game keyboard

The pixel keyboard (`#kbd` in `web/index.html`, built and wired in the "in-game keyboard" section of `web/js/app.js`,
styled in `web/css/app.css`) follows the iPhone keyboard's shape and feel (reference: `docs/ios_keyboard_ref.png`), in
the app's colours and theme. It replaces the system keyboard so the map never jumps.

## Layout

| Row | Keys | As on iOS |
|---|---|---|
| digits (only maps whose names have digits: the subway) | 1 to 0, slim keys | in the suggestion strip above the letters |
| 1 | q w e r t y u i o p | ten equal keys |
| 2 | a s d f g h j k l | nine keys, set in by half a key; a and l reach the edges (their hit areas, not their caps) |
| 3 | ⇧ z x c v b n m ⌫ | wide shift and delete, a wider gap to z and m |
| 4 | 123, hide, space, Guess | 123 and the emoji key 1.25 keys each, space 5, return 2.5: hide sits in the emoji place, Guess in the return place |

**123** swaps rows 1 to 3 for the iOS numbers layout: `1 2 3 4 5 6 7 8 9 0`, `- / : ; ( ) $ & @ "`, then
`ABC . , ? ! ' ⌫` (iOS has #+= where ABC is). As on iOS it goes back to the letters after a space or an apostrophe, and
after Guess. Both layers have the same height, so switching never resizes the keyboard.

**Punctuation is optional.** Answers are compared with punctuation turned into spaces (`norm`), so "Wilkes Barre",
"St Louis" and "Teachers Camp" are right. That is why the hyphen could leave the shift place: names need it often
(441 names have one) but no answer needs it.

**Shift.** The keys show lower case, and capitals when the next letter will be one. Shift follows the answer by
itself (on at the start and after a space, hyphen or full stop), as iOS does. A tap sets it for the next letter (on or
off), a double tap locks capitals (a bar under the arrow), and a tap unlocks. Shift on is a palette swap: a filled
arrow on a letter-coloured key. A computer's keyboard ignores the on-screen shift and keeps the automatic capitals.

**Sizes.** One cell is a tenth of the row (CSS `10cqw`). Each button fills its whole cell, gaps included, and the key
you see is the `.cap` inside it, so a tap between two keys still types one of them: at 320 px every target is 31.6 px
wide. Key height, key gap and row gap are `--kh`, `--kg` and `--kv` on `.kbd`: 42, 6 and 11 px on phones (iPhone: 42 to
43, 6 and 11 to 12 pt), 39 / 9 px on short phones, 28 / 6 px in landscape. The digit row is 30 px (28, 22). The bottom
padding includes `env(safe-area-inset-bottom)`, so the last row sits above the home indicator.

## Touch, as on iOS

- A key lights (the accent colour, a palette swap) and shows its **preview** (`#kpop`: the letter, larger, above the
  finger; letters, digits and marks only) the moment a finger lands. Edge keys keep the preview on the screen.
- A letter, digit, mark or space **types when the finger lifts**. A finger that lands on the wrong key can slide to the
  right one before it lifts. 123, hide and Guess act only if the finger lifts on them.
- **Several fingers.** Every finger is tracked by its own pointer id. When a finger lands while others still hold
  keys, theirs type first, in order: fast two-thumb typing keeps every letter, in order. One finger lifting never
  clears another's key or preview.
- **Delete** acts on touch-down, repeats after 450 ms every 85 ms, and after 14 letters deletes a word at a time
  (every 260 ms), until that finger lifts. Another finger landing stops the repeat. **Shift** acts on touch-down.
- A touch on the keyboard's own edges (its padding, the strip above the home indicator, up to 16 px below the last
  row) goes to the nearest key. No tap lands nowhere.
- A slide that starts on the keys is typing; only a drag down on the answer panel hides the keyboard.
- Click sound and haptic on touch-down (not for hide and Guess, which have their own).

The keyboard's height is measured, never assumed: the dock slide (`--kbh`), the zoom buttons and auto-next framing
(`visBox`) all read it. Typing changes the answer box and a few classes, never a size: the map is never laid out again
per key (the `ResizeObserver` relayout fires only when the keyboard appears or the digit row changes).

## Diagnosis (2026-12-05)

Krisha reported the keyboard as glitchy, not very responsive, and not shaped like the iPhone's. Measured with
`tools/vt` helpers and Playwright: Chromium 159 with real CDP touch points (each finger its own id) at 390x844 @3x, and
WebKit 27.2 with mobile emulation (`is_mobile`, touch). No Xcode on this Mac, so no iOS Simulator run.

**Speed was not the problem.** Before the rebuild, per key: 1 ms of script in WebKit (median, max 2 ms), 0
`ResizeObserver` callbacks, no change to `LAY`, no scene re-placement, no extra map draws (15 to 16 canvas draws while
typing a word, the same as idling for the same time), 2.2 layouts and 5.9 style recalcs (0.3 ms and 0.9 ms in all).
Profiled under 4x CPU throttling, typing added nothing visible to the main thread; the 18 to 20 ms input delay seen
there is the map's ambient redraw (about nine frames a second) and is the same with the keyboard idle. The key masks
(`mask-border`) and the preview did not change WebKit's frame times either. After the rebuild the numbers are the same
(1 ms per key in WebKit; 2.2 layouts, 4.9 style recalcs per key in Chromium, now over two frames: touch-down and lift).

**The glitches were in the touch handling.** Each of these was reproduced with real touches and is now a check in
`flows.touch_keys`:

| What Krisha would feel | Cause | Before | After |
|---|---|---|---|
| Rolling two-thumb typing flickers | `pointerup`, `pointercancel` and `pointerleave` on `#kbd` cleared every lit key and the preview, whichever finger lifted | the held key went dark and its preview vanished on 8 of 9 letters of MINNESOTA | lit, with its preview, on 9 of 9 |
| Taps that do nothing | row 2 is set in by half a key, and the half cells beside a and l were empty | a tap beside A or L typed nothing | A, L |
| No way to fix a slip | keys typed on touch-down; a slide did nothing | land on Q, slide to W: "Q" | "W" |
| The keyboard drops away mid-typing | a finger landing outside a key (the empty half cells) and moving 40 px down counted as the drag-to-hide gesture | hidden | stays |
| Held delete stops | any finger's lift cleared the one repeat timer | stopped when another finger lifted | runs until its own finger lifts |
| Preview cut off | the preview was centred on the key with no clamp | Q's preview ran 2 px off the left edge | inside |
| Not shaped like the iPhone | a hyphen in the shift place; apostrophe and full stop beside a narrower space bar | no shift, no 123 | shift with auto-caps and caps lock, 123 layer, iOS bottom row |

Fast single-finger typing (MAKATI CITY, keys 35 ms apart) already registered every key once, and still does.

## Library or our own

Compared with fixing the in-house keyboard (one section of `app.js`, no dependencies). simple-keyboard's built code
was read; the other two only from their npm metadata and what they are built for (blank cells: not examined).

| | simple-keyboard 3.8 (MIT) | KioskBoard 2.3 (MIT) | Mottie Virtual Keyboard 1.30 (MIT) | in-house |
|---|---|---|---|---|
| Size | 106 KB script (33 KB gzipped) + 3 KB CSS | 233 KB package | 813 KB package, needs jQuery | a few KB |
| Model | a keyboard bound to your own handler | opens on focus of a real input | a jQuery plugin on a real input | our own `#guess` box |
| iPhone layout | custom layout and CSS needed anyway | its own look | its own look | as above |
| Key preview | none built in | | | yes |
| Multi-touch | no pointer ids: one global hold state, the same "one lift clears all" problem | | | per pointer id |
| Slide to correct | no hit testing (no `elementFromPoint`) | | | yes |
| Hold to repeat | yes, but letter keys repeat too (iOS doesn't) | | | delete only, then by words |
| No build step, offline | yes (UMD build) | yes | yes, plus jQuery | yes |
| Pixel styling | possible with a full restyle | its own themes | its own themes | native (palette swaps, no partial alpha, the app's fonts) |
| Last release | December 2026 | October 2022 | June 2022 | |

**Decision: keep our own.** None of the libraries does what the bugs called for (per-finger tracking, commit on lift,
slide to correct, a key preview), and each would need a full restyle to the pixel look, plus a vendored copy in the
service-worker precache. Nothing is vendored, so the About text needs no credit.

## Tests

- `flows.touch_keys` (touch viewports, in the `_ui` job): fast typing registers every key once; typing re-lays out
  nothing (no observed size change on the elements the app's `ResizeObserver` watches, `lay()` unchanged, no scene
  re-placement, the view unchanged); rolling two-thumb typing; taps beside A and L; slide from Q to W; the preview of
  G (centred, above the key) and Q (inside the screen); shift (tap, double tap, unlock); the 123 layer and its return
  to letters; held delete repeats and stops on lift; a slide on the keys does not hide them while a drag on the
  answer panel does.
- `flows.keyboard`, `motion.dock`, `layout.*` and the goldens cover the rest. The test helpers press keys with a
  `pointerdown` and a `pointerup` (keys type on lift).

## On an iPhone, try

Fast two-thumb typing of a long name; a tap just left of A or right of L; landing on a wrong letter and sliding to the
right one; holding delete on a long answer (letters, then words); shift (tap, double tap); 123 for a hyphen; typing
with the phone on its side. Tell us if a key ever types twice, or not at all.
