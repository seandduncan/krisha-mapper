# The in-game keyboard

The pixel keyboard (`#kbd` in `web/index.html`, built and wired in `web/js/app.js`, styled in `web/css/app.css`) follows
the iPhone keyboard's layout and proportions (reference: `docs/ios_keyboard_ref.png`), in the app's colours and theme.

| Row | Keys | As on iOS |
|---|---|---|
| digits (only maps whose names have digits: the subway) | 1 to 0, slim keys | in the suggestion strip above the letters |
| 1 | q w e r t y u i o p | ten equal keys |
| 2 | a s d f g h j k l | nine keys, set in by half a key |
| 3 | **-** z x c v b n m ⌫ | wide key in the shift place, wide delete, a wider gap to z and m |
| 4 | hide, ', space, ., Guess | hide in the 123 place, a wide space bar, a wide Guess (return) on the right |

**No shift key.** The app capitalises every word by itself (start of the answer, after a space, a hyphen or a full
stop), so a shift key would do nothing. Its place holds the hyphen, which names need often (Wilkes-Barre,
Bedford-Stuyvesant, Lapu-Lapu); the apostrophe and the full stop sit either side of the space bar, as on the iOS email
keyboard. Like iOS, the letter keys show lower case, and capitals when the next letter typed will be a capital.

**Sizes.** One cell is a tenth of the row (CSS `10cqw`). Each button fills its whole cell, gaps included, and the key you
see is the `.cap` inside it, so a tap between two keys still types one of them: at 320 px every target is 31.6 px wide.
Key height, key gap and row gap are `--kh`, `--kg` and `--kv` on `.kbd`: 42, 6 and 11 px on phones (iPhone: 42 to 43, 6
and 11 to 12 pt), 39 / 9 px on short phones, 28 / 6 px in landscape. The digit row is 30 px (28, 22).

**Press.** A pressed key turns the accent colour; on touch screens a letter or digit also shows the iOS key preview, a
larger copy above the finger (`#kpop`). The keyboard's height is measured, never assumed: the dock slide (`--kbh`), the
zoom buttons and auto-next framing (`visBox`) all read it.
