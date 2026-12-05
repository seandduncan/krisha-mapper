-- globe_frames.lua -- export a globe animation to a sprite sheet PNG + JSON.
--
-- Exports all frames (or just one tag) of an .aseprite file as a sprite sheet
-- (one horizontal strip, or rows) plus Aseprite's JSON data (frame rects,
-- durations, tags), scaled by an integer factor with nearest-neighbour.
-- The source file is not modified.
--
-- Usage (params must come BEFORE --script):
--   "$ASEPRITE" -b \
--     --script-param input=art/globe/globe.aseprite \
--     --script-param out=build/art/globe \
--     --script-param tag=spin \
--     --script-param layout=rows --script-param columns=8 \
--     --script-param scale=2 \
--     --script tools/aseprite/globe_frames.lua
--
-- Params:
--   input    (required) .aseprite file
--   out      (optional) output path WITHOUT extension; writes <out>.png and
--            <out>.json. Default: <input dir>/<title>-sheet
--   tag      (optional) export only frames of this tag; default all frames
--   layout   (optional) "horizontal" (default) or "rows"
--   columns  (optional) columns for layout=rows; default ceil(sqrt(frames))
--   scale    (optional) integer >= 1; default 1
--   format   (optional) "array" (default) or "hash" JSON frame list

local p = app.params
local function fail(msg)
  io.stderr:write("globe_frames.lua: " .. msg .. "\n")
  error(msg)
end

local input = p.input
if not input or input == "" then fail("missing --script-param input=<file.aseprite>") end
if not app.fs.isFile(input) then fail("input not found: " .. input) end

local scale = tonumber(p.scale or "1")
if not scale or scale < 1 or scale ~= math.floor(scale) then
  fail("scale must be a positive integer, got " .. tostring(p.scale))
end

local layout = (p.layout and p.layout ~= "") and p.layout or "horizontal"
if layout ~= "horizontal" and layout ~= "rows" then
  fail("layout must be 'horizontal' or 'rows', got " .. layout)
end

local outBase = (p.out and p.out ~= "") and p.out
  or app.fs.joinPath(app.fs.filePath(input), app.fs.fileTitle(input) .. "-sheet")
local outDir = app.fs.filePath(outBase)
if outDir ~= "" then app.fs.makeAllDirectories(outDir) end

local sprite = app.open(input)
if not sprite then fail("could not open " .. input) end
app.activeSprite = sprite

local tagName = (p.tag and p.tag ~= "") and p.tag or nil
local frameCount = #sprite.frames
if tagName then
  local found = nil
  for _, t in ipairs(sprite.tags) do
    if t.name == tagName then found = t end
  end
  if not found then
    local names = {}
    for _, t in ipairs(sprite.tags) do names[#names + 1] = t.name end
    fail("tag '" .. tagName .. "' not found; tags: " .. table.concat(names, ", "))
  end
  frameCount = found.frames
end

if scale > 1 then
  app.command.SpriteSize{
    ui = false,
    width = sprite.width * scale,
    height = sprite.height * scale,
    lockRatio = true,
    method = "nearest" }
end

local opts = {
  ui = false,
  askOverwrite = false,
  type = SpriteSheetType.HORIZONTAL,
  textureFilename = outBase .. ".png",
  dataFilename = outBase .. ".json",
  dataFormat = (p.format == "hash") and SpriteSheetDataFormat.JSON_HASH
                                     or SpriteSheetDataFormat.JSON_ARRAY,
  filenameFormat = "{title}-{tag}-{tagframe}",
  borderPadding = 0, shapePadding = 0, innerPadding = 0,
  trimSprite = false, trim = false,
  ignoreEmpty = false, mergeDuplicates = false,
  splitLayers = false, splitTags = false,
  listLayers = false, listTags = true, listSlices = false,
  openGenerated = false,
}
if layout == "rows" then
  opts.type = SpriteSheetType.ROWS
  opts.columns = tonumber(p.columns or "") or math.ceil(math.sqrt(frameCount))
end
if tagName then opts.tag = tagName end

app.command.ExportSpriteSheet(opts)
print("wrote " .. outBase .. ".png and " .. outBase .. ".json (" .. frameCount ..
  " frames, scale " .. scale .. ")")

sprite:close()
