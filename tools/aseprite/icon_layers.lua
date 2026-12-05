-- icon_layers.lua -- export each visible layer of a square icon as its own
-- square PNG, scaled up to the target size (default 1024x1024) by an integer
-- factor with nearest-neighbour, for Apple's Icon Composer.
--
-- Fails if the canvas is not square or the target size is not an exact
-- multiple of the canvas width (e.g. 16, 32, 64, 128, 256, 512 for 1024).
-- Uses frame 1. Layer opacity and blend modes are NOT applied (Icon Composer
-- handles layer effects); hidden layers, reference layers, and layers inside
-- hidden groups are skipped. Files are numbered bottom-to-top so the order
-- survives: 01-background.png, 02-land.png, ...
--
-- Usage (params must come BEFORE --script):
--   "$ASEPRITE" -b \
--     --script-param input=art/icon/app-icon.aseprite \
--     --script-param out=build/icon-layers \
--     --script-param size=1024 \
--     --script tools/aseprite/icon_layers.lua
--
-- Params:
--   input  (required) square .aseprite file
--   out    (optional) output directory; default <input dir>/<title>-layers
--   size   (optional) output edge in px; default 1024

local p = app.params
local function fail(msg)
  io.stderr:write("icon_layers.lua: " .. msg .. "\n")
  error(msg)
end

local input = p.input
if not input or input == "" then fail("missing --script-param input=<file.aseprite>") end
if not app.fs.isFile(input) then fail("input not found: " .. input) end

local size = tonumber(p.size or "1024")
if not size or size < 1 or size ~= math.floor(size) then
  fail("size must be a positive integer, got " .. tostring(p.size))
end

local outDir = (p.out and p.out ~= "") and p.out
  or app.fs.joinPath(app.fs.filePath(input), app.fs.fileTitle(input) .. "-layers")
app.fs.makeAllDirectories(outDir)

local sprite = app.open(input)
if not sprite then fail("could not open " .. input) end
app.activeSprite = sprite

local w, h = sprite.width, sprite.height
if w ~= h then fail(("canvas must be square, got %dx%d"):format(w, h)) end
if size % w ~= 0 then
  fail(("%d is not divisible by canvas width %d; use a canvas of 16, 32, 64, 128, 256 or 512 px")
    :format(size, w))
end
local factor = size // w

-- Work in RGB so pixel values are colours, not palette indices.
if sprite.colorMode ~= ColorMode.RGB then
  app.command.ChangePixelFormat{ format = "rgb" }
end

local function slug(s)
  s = s:gsub("[^%w%-_]+", "-"):gsub("^-+", ""):gsub("-+$", "")
  if s == "" then s = "layer" end
  return s:lower()
end

-- Collect visible leaf layers bottom-to-top.
local leaves = {}
local function walk(layers)
  for _, layer in ipairs(layers) do
    if layer.isVisible and not layer.isReference then
      if layer.isGroup then
        walk(layer.layers)
      else
        leaves[#leaves + 1] = layer
      end
    end
  end
end
walk(sprite.layers)
if #leaves == 0 then fail("no visible layers in " .. input) end

local frame = sprite.frames[1]
local written = 0
for i, layer in ipairs(leaves) do
  local cel = layer:cel(frame)
  if not cel then
    io.stderr:write("icon_layers.lua: warning: layer '" .. layer.name .. "' is empty in frame 1; skipped\n")
  else
    -- Flatten the cel onto a canvas-sized image.
    local src = Image(w, h, ColorMode.RGB)
    src:clear(0)
    src:drawImage(cel.image, cel.position)

    -- Integer nearest-neighbour upscale.
    local dst = Image(size, size, ColorMode.RGB)
    dst:clear(0)
    for y = 0, h - 1 do
      for x = 0, w - 1 do
        local px = src:getPixel(x, y)
        if app.pixelColor.rgbaA(px) > 0 then
          local bx, by = x * factor, y * factor
          for dy = 0, factor - 1 do
            for dx = 0, factor - 1 do
              dst:drawPixel(bx + dx, by + dy, px)
            end
          end
        end
      end
    end

    local fname = app.fs.joinPath(outDir, ("%02d-%s.png"):format(i, slug(layer.name)))
    dst:saveAs(fname)
    print("wrote " .. fname)
    written = written + 1
  end
end

print(("exported %d layer(s) at %dx%d (x%d)"):format(written, size, size, factor))
sprite:close()
