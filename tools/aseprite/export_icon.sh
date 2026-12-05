#!/bin/sh
# Re-export every app-icon file from its Aseprite sources (run from the worktree root).
set -e
A="${ASEPRITE:-/Applications/Aseprite.app/Contents/MacOS/aseprite}"
I=ios/KrishaMapper/Assets.xcassets/AppIcon.appiconset
"$A" -b --script-param input=art/app/icon/icon.aseprite --script-param out=web --script-param sizes=512:icon-512,256:icon,192:icon-192,180:apple-touch-icon,64:favicon-64,64:favicon.ico --script tools/aseprite/icon_sizes.lua
"$A" -b --script-param input=art/app/icon/icon-32.aseprite --script-param out=web --script-param sizes=32:favicon-32 --script tools/aseprite/icon_sizes.lua
"$A" -b --script-param input=art/app/icon/icon.aseprite --script-param out=$I --script-param sizes=1024:AppIcon --script tools/aseprite/icon_sizes.lua
"$A" -b --script-param input=art/app/icon/icon.aseprite --script-param out=$I --script-param sizes=1024:AppIcon-dark --script-param hide=background --script tools/aseprite/icon_sizes.lua
"$A" -b --script-param input=art/app/icon/icon.aseprite --script-param out=$I --script-param sizes=1024:AppIcon-tinted --script-param grey=1 --script-param hide=background --script tools/aseprite/icon_sizes.lua
"$A" -b --script-param input=art/app/icon/icon.aseprite --script-param out=art/app/icon/layers --script tools/aseprite/icon_layers.lua
"$A" -b --script-param input=art/app/icon/icon.aseprite --script-param palette=palettes/app-icon.hex --script-param out=art/app/icon/export --script-param scale=4 --script tools/aseprite/export_theme.lua
"$A" -b --script-param input=art/app/icon/icon-32.aseprite --script-param palette=palettes/app-icon.hex --script-param out=art/app/icon/export --script-param scale=4 --script tools/aseprite/export_theme.lua
