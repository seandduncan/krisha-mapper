-- icon_sizes.lua -- export a flattened square icon at several pixel sizes, for the
-- web (favicons, touch icon, manifest icons) and the iOS asset catalogue.
--
-- Each size is reached by an integer nearest-neighbour scale of the canvas, plus an
-- even padding in the colour of the top-left pixel when the size is not an exact
-- multiple (e.g. 180 = 64 x 2 + 2 x 26). Never resampled. The output is RGB(A):
-- opaque when every visible pixel is opaque (as iOS app icons must be), so unlike
-- export_theme.lua (indexed, with a transparent index 0) it carries no alpha chunk.
--
-- Usage (params must come BEFORE --script):
--   "$ASEPRITE" -b \
--     --script-param input=art/app/icon/icon.aseprite \
--     --script-param out=web \
--     --script-param sizes=192:icon-192,512:icon-512,180:apple-touch-icon \
--     --script-param hide=background \
--     --script tools/aseprite/icon_sizes.lua
--
-- Params:
--   input  (required) square .aseprite file (frame 1, visible layers)
--   out    (required) output directory
--   sizes  (required) comma list of <px>:<file name> (.png added unless the name has an extension, e.g. favicon.ico)
--   hide   (optional) comma list of layer names to hide (e.g. the background, for a
--          dark-appearance icon with a transparent background; then no padding colour)
--   grey   (optional) 1 = convert to greyscale luminance (iOS tinted appearance)

local p = app.params
local function fail(msg) io.stderr:write("icon_sizes.lua: " .. msg .. "\n"); error(msg) end
local input, outDir, sizes = p.input, p.out, p.sizes
if not input or not app.fs.isFile(input) then fail("input not found: " .. tostring(input)) end
if not outDir or outDir == "" then fail("missing out=") end
if not sizes or sizes == "" then fail("missing sizes=") end
app.fs.makeAllDirectories(outDir)

local sprite = app.open(input)
if not sprite then fail("could not open " .. input) end
local w, h = sprite.width, sprite.height
if w ~= h then fail(("canvas must be square, got %dx%d"):format(w, h)) end
if sprite.colorMode ~= ColorMode.RGB then app.command.ChangePixelFormat{ format = "rgb" } end

local hidden = {}
for n in string.gmatch(p.hide or "", "[^,]+") do hidden[n] = true end
local src = Image(w, h, ColorMode.RGB)
src:clear(0)
local function walk(layers)
  for _, layer in ipairs(layers) do
    if layer.isVisible and not hidden[layer.name] then
      if layer.isGroup then walk(layer.layers)
      else local cel = layer:cel(1); if cel then src:drawImage(cel.image, cel.position) end end
    end
  end
end
walk(sprite.layers)

local pc = app.pixelColor
if p.grey == "1" then
  for y = 0, h - 1 do for x = 0, w - 1 do
    local c = src:getPixel(x, y)
    if pc.rgbaA(c) > 0 then
      local l = math.floor(0.2126 * pc.rgbaR(c) + 0.7152 * pc.rgbaG(c) + 0.0722 * pc.rgbaB(c) + 0.5)
      src:drawPixel(x, y, pc.rgba(l, l, l, 255))
    end
  end end
end
local pad = src:getPixel(0, 0)

for item in string.gmatch(sizes, "[^,]+") do
  local px, name = item:match("^(%d+):(.+)$")
  px = tonumber(px); if not px or not name then fail("bad size item " .. item) end
  local k = px // w
  if k < 1 then fail(("%d px is smaller than the %d px canvas: draw a smaller icon"):format(px, w)) end
  local rest = px - k * w
  if rest % 2 ~= 0 then fail(("%d px: %d px of padding cannot be split evenly"):format(px, rest)) end
  local off = rest // 2
  local dst = Image(px, px, ColorMode.RGB)
  if pc.rgbaA(pad) == 255 then dst:clear(pad) else dst:clear(0) end
  for y = 0, h - 1 do for x = 0, w - 1 do
    local c = src:getPixel(x, y)
    if pc.rgbaA(c) > 0 then
      for dy = 0, k - 1 do for dx = 0, k - 1 do dst:drawPixel(off + x * k + dx, off + y * k + dy, c) end end
    end
  end end
  local f = app.fs.joinPath(outDir, name:match("%.%a+$") and name or (name .. ".png"))   -- a name with an extension (favicon.ico) keeps it
  -- saved through a sprite: with a Background layer (every pixel opaque) the PNG is plain RGB, no alpha channel
  local opaque = true
  for it in dst:pixels() do if pc.rgbaA(it()) < 255 then opaque = false; break end end
  local s = Sprite(px, px, ColorMode.RGB)
  app.activeSprite = s
  s.cels[1].image = dst
  s.cels[1].position = Point(0, 0)
  if opaque then app.command.BackgroundFromLayer() end
  s:saveCopyAs(f)
  s:close()
  app.activeSprite = sprite
  print(("wrote %s (%dx, padding %d%s)"):format(f, k, off, opaque and ", opaque RGB" or ", RGBA"))
end
sprite:close()
