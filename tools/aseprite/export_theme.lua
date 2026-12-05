-- export_theme.lua -- export one .aseprite file to palette-locked PNG(s).
--
-- Opens the sprite, replaces its palette with the theme palette (.hex, one
-- RRGGBB per line; index 0 is reserved for transparency), converts to indexed
-- colour without dithering (any off-palette colour snaps to the nearest
-- palette entry), and saves a 1x PNG. If scale > 1 it also saves an
-- integer-scaled (nearest-neighbour) copy named <name>@<scale>x.png.
-- The .aseprite source is never modified.
--
-- Usage (params must come BEFORE --script):
--   ASEPRITE="${ASEPRITE:-/Applications/Aseprite.app/Contents/MacOS/aseprite}"
--   "$ASEPRITE" -b \
--     --script-param input=art/europe/coast/tiles/water.aseprite \
--     --script-param palette=palettes/europe-coast.hex \
--     --script-param out=art/europe/coast/tiles \
--     --script-param scale=1 \
--     --script tools/aseprite/export_theme.lua
--
-- Params:
--   input    (required) .aseprite/.ase source file
--   palette  (required) .hex palette file
--   out      (optional) output directory; default = the input's directory
--   scale    (optional) integer >= 1; default 1
--   name     (optional) output base name; default = input file title
--
-- Multi-frame sprites are saved as a numbered sequence by Aseprite; use
-- globe_frames.lua for animations.

local p = app.params
local function fail(msg)
  io.stderr:write("export_theme.lua: " .. msg .. "\n")
  error(msg)
end

local input = p.input
local palettePath = p.palette
if not input or input == "" then fail("missing --script-param input=<file.aseprite>") end
if not palettePath or palettePath == "" then fail("missing --script-param palette=<file.hex>") end
if not app.fs.isFile(input) then fail("input not found: " .. input) end
if not app.fs.isFile(palettePath) then fail("palette not found: " .. palettePath) end

local scale = tonumber(p.scale or "1")
if not scale or scale < 1 or scale ~= math.floor(scale) then
  fail("scale must be a positive integer, got " .. tostring(p.scale))
end

local outDir = (p.out and p.out ~= "") and p.out or app.fs.filePath(input)
local name = (p.name and p.name ~= "") and p.name or app.fs.fileTitle(input)
app.fs.makeAllDirectories(outDir)

-- Read .hex palette.
local colors = {}
local fh = io.open(palettePath, "r")
if not fh then fail("cannot read palette: " .. palettePath) end
for line in fh:lines() do
  local hex = line:match("^%s*#?(%x%x%x%x%x%x)%s*$")
  if hex then
    colors[#colors + 1] = Color{
      r = tonumber(hex:sub(1, 2), 16),
      g = tonumber(hex:sub(3, 4), 16),
      b = tonumber(hex:sub(5, 6), 16),
      a = 255 }
  end
end
fh:close()
if #colors == 0 then fail("no RRGGBB colours in " .. palettePath) end
if #colors > 255 then fail("palette has " .. #colors .. " colours; max 255 (index 0 is transparent)") end

local sprite = app.open(input)
if not sprite then fail("could not open " .. input) end
app.activeSprite = sprite

-- Work in RGB first so the palette swap doesn't remap existing indices.
if sprite.colorMode ~= ColorMode.RGB then
  app.command.ChangePixelFormat{ format = "rgb" }
end

local pal = Palette(#colors + 1)
pal:setColor(0, Color{ r = 0, g = 0, b = 0, a = 0 })
for i, c in ipairs(colors) do pal:setColor(i, c) end
sprite:setPalette(pal)

app.command.ChangePixelFormat{ format = "indexed", dithering = "none" }
sprite.transparentColor = 0

if #sprite.frames > 1 then
  io.stderr:write("export_theme.lua: warning: " .. input .. " has " .. #sprite.frames ..
    " frames; Aseprite will write a numbered PNG sequence\n")
end

local out1 = app.fs.joinPath(outDir, name .. ".png")
sprite:saveCopyAs(out1)
print("wrote " .. out1)

if scale > 1 then
  app.command.SpriteSize{
    ui = false,
    width = sprite.width * scale,
    height = sprite.height * scale,
    lockRatio = true,
    method = "nearest" }
  local outN = app.fs.joinPath(outDir, name .. "@" .. scale .. "x.png")
  sprite:saveCopyAs(outN)
  print("wrote " .. outN)
end

sprite:close()
