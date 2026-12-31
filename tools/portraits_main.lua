-- tools/portraits_main.lua
--
-- Lay each enemy's (and companion's) whole walk cycle out as a strip and write it to
-- docs/assets/img/enemies/<Type>.png for the bestiary.
--
--   tools/pictures.sh     (see README.md)
--
-- ── Why this is not just a file copy ─────────────────────────────────────────
-- An enemy can share its art with another one (the Fire Wizard and the Evil Wizard do):
-- what tells them apart is `hue`, `tint` and `scale` in its row.
--
-- So the shader here is the same one, character for character, lifted from
-- BaseEnemy.lua. If the game's recolouring changes, these regenerate different
-- and the wiki keeps matching what the player sees.

io.stdout:setvbuf("no")

-- The sprites come from the GAME; the portraits are written into THIS
-- repository. See tools/paths.lua.
local WIKI_HINT = (os.getenv("RR_WIKI") or "C:/Users/user/Desktop/ricochet-ritual-wiki")
    :gsub(string.char(92), "/"):gsub("/+$", "")
local PATHS = dofile(WIKI_HINT .. "/tools/paths.lua")

local pathsOk, pathsWhy = PATHS.check()
if not pathsOk then
    print("paths:\n  " .. pathsWhy)
    os.exit(1)
end

local ROOT = PATHS.game
local OUT  = PATHS.wiki .. "docs/assets/img/"

local LOG = io.open(PATHS.wiki .. "tools/portraits.log", "wb")
local function say(s)
    LOG:write(tostring(s) .. "\n")
    LOG:flush()
    print(s)
end

local cache = {}
local baseRequire = require
function require(name)
    if cache[name] ~= nil then return cache[name] end
    local path = ROOT .. tostring(name):gsub("%.", "/") .. ".lua"
    local chunk = loadfile(path)
    if not chunk then
        local ok, mod = pcall(baseRequire, name)
        cache[name] = (ok and mod ~= nil) and mod or true
        return cache[name]
    end
    cache[name] = true
    local ok, res = pcall(chunk, name)
    if not ok then
        say("!! require failed: " .. name .. " -- " .. tostring(res))
        return true
    end
    if res == nil then res = true end
    cache[name] = res
    return res
end

-- Verbatim from Objects/Entities/Enemies/Base/BaseEnemy.lua. Copied rather than
-- required because pulling BaseEnemy in drags the whole entity graph with it.
local hueShader = love.graphics.newShader([[
    extern number hue;
    const float SAT_LOW  = 0.06;
    const float SAT_HIGH = 0.18;
    vec4 effect(vec4 color, Image tex, vec2 uv, vec2 sc) {
        vec4 px = Texel(tex, uv);
        float y  = dot(px.rgb, vec3(0.299, 0.587, 0.114));
        float i  = dot(px.rgb, vec3(0.596, -0.274, -0.322));
        float q  = dot(px.rgb, vec3(0.211, -0.523, 0.312));

        float chroma = length(vec2(i, q));
        float amount = smoothstep(SAT_LOW, SAT_HIGH, chroma);
        float a = hue * amount;

        float c = cos(a);
        float s = sin(a);
        float i2 = i * c - q * s;
        float q2 = i * s + q * c;
        vec3 rgb = vec3(
            y + 0.956 * i2 + 0.621 * q2,
            y - 0.272 * i2 - 0.647 * q2,
            y - 1.106 * i2 + 1.703 * q2
        );
        return vec4(clamp(rgb, 0.0, 1.0), px.a) * color;
    }
]])

-- Load a PNG by absolute OS path.
--
-- love.graphics.newImage reads through LÖVE's virtual filesystem, which is
-- rooted at the harness folder and cannot see the game tree beside it. Reading
-- the bytes with plain io and handing them over as FileData sidesteps the VFS,
-- so the harness stays a two-file copy instead of needing the whole Sprites
-- directory duplicated into it.
local function imageFromDisk(absPath)
    local fh = io.open(absPath, "rb")
    if not fh then return nil, "cannot open " .. absPath end
    local bytes = fh:read("*a")
    fh:close()
    local ok, img = pcall(function()
        local fd = love.filesystem.newFileData(bytes, absPath:match("[^/]+$"))
        return love.graphics.newImage(love.image.newImageData(fd))
    end)
    if not ok then return nil, tostring(img) end
    return img
end

-- Trim fully transparent margins, so a 128px frame holding a 40px creature
-- does not publish as mostly empty space.
local function tightBounds(data)
    local w, h = data:getWidth(), data:getHeight()
    local x0, y0, x1, y1 = w, h, -1, -1
    for y = 0, h - 1 do
        for x = 0, w - 1 do
            local _, _, _, a = data:getPixel(x, y)
            if a > 0.02 then
                if x < x0 then x0 = x end
                if y < y0 then y0 = y end
                if x > x1 then x1 = x end
                if y > y1 then y1 = y end
            end
        end
    end
    if x1 < 0 then return 0, 0, w, h end
    return x0, y0, (x1 - x0 + 1), (y1 - y0 + 1)
end

-- A whole walk cycle, its frames side by side, trimmed to what they cover together: the page
-- plays it (wiki.css .sprite), so nobody is caught in one bad frame, and shows it at a whole
-- number of screen pixels to one of its own.
local META = {}
local function strip(path, out, n, w, hue, tint, over, under)
    local img, err = imageFromDisk(ROOT .. path)
    if not img then error(err) end
    img:setFilter("nearest", "nearest")
    local sw, sh = img:getDimensions()
    local canvas = love.graphics.newCanvas(sw, sh)
    love.graphics.setCanvas(canvas); love.graphics.clear(0, 0, 0, 0)
    -- `cols`, `col`: it is one picture of a sheet, laid on by its top edge
    local function lay(over)
        local o = imageFromDisk(ROOT .. over[1])
        local cols, ow = over.cols or 1, o:getWidth() / (over.cols or 1)
        local q = love.graphics.newQuad((over.col or 0) * ow, 0, ow, o:getHeight(), o:getDimensions())
        for i = 0, n - 1 do love.graphics.draw(o, q, i * w + over[2] - ow / 2, over.cols and over[3] or over[3] - o:getHeight() / 2) end
    end
    if under then lay(under) end
    if hue then hueShader:send("hue", hue); love.graphics.setShader(hueShader) end
    if tint then love.graphics.setColor(tint[1], tint[2], tint[3], 1) end
    love.graphics.draw(img, 0, 0)
    love.graphics.setShader(); love.graphics.setColor(1, 1, 1, 1)
    if over then lay(over) end
    love.graphics.setCanvas()
    local data = canvas:newImageData()
    local x0, y0, x1, y1 = 1e9, 1e9, -1, -1
    for i = 0, n - 1 do
        local one = love.image.newImageData(w, sh); one:paste(data, 0, 0, i * w, 0, w, sh)
        local bx, by, bw, bh = tightBounds(one)
        x0, y0, x1, y1 = math.min(x0, bx), math.min(y0, by), math.max(x1, bx + bw), math.max(y1, by + bh)
    end
    local W, H = x1 - x0, y1 - y0
    local sheet = love.image.newImageData(W * n, H)
    for i = 0, n - 1 do sheet:paste(data, i * W, 0, i * w + x0, y0, W, H) end
    local fh = assert(io.open(OUT .. out .. ".png", "wb"))
    fh:write(sheet:encode("png"):getString()); fh:close()
    META[#META + 1] = string.format('  "%s": { "w": %d, "h": %d, "n": %d }', out, W, H, n)
    say(string.format("%-26s %3dx%-3d x%d", out, W, H, n))
end

local function build()
    local EnemyTypes = require("Objects/Entities/Enemies/Base/EnemyTypes")
    local keys = {}
    for k in pairs(EnemyTypes) do keys[#keys + 1] = k end
    table.sort(keys)
    for _, key in ipairs(keys) do
        local e = EnemyTypes[key]
        local walk = e.animations and e.animations[1] and e.animations[1].walkAnim
        if walk and walk.sprite then
            local img = assert(imageFromDisk(ROOT .. walk.sprite))
            strip(walk.sprite, "enemies/" .. key, walk.frames or 1, math.floor(img:getWidth() / (walk.frames or 1)), e.hue, e.tint,
                  -- his shield is a sheet of its own, and the arm that holds it, from behind him, another
                  key == "Orc" and { "Sprites/Enemy/Maps/Dungeon/Orc/orc_shield_16.png", walk.xoffset, 0, cols = 16, col = 1 } or nil,
                  key == "Orc" and { "Sprites/Enemy/Maps/Dungeon/Orc/orc_shield_arm_16.png", walk.xoffset, 0, cols = 16, col = 1 } or nil)
        else say("!! no walk sheet: " .. key) end
    end
    local P = "Sprites/Pets/"
    strip(P .. "Owl/owl_fly_4.png", "pets/OwlCompanion", 4, assert(imageFromDisk(ROOT .. P .. "Owl/owl_fly_4.png")):getWidth() / 4)
    strip(P .. "Demon/demon_walk_4.png", "pets/DemonCompanion", 4, 64)
    strip(P .. "Angel/angel_fly_6.png", "pets/AngelCompanion", 6, 64, nil, nil, { P .. "Angel/angel_halo.png", 33, 13 })
    strip(P .. "Goat/goat_walk_10.png", "pets/GoatCompanion", 10, 74)
    strip(P .. "Spider/spider_walk_10.png", "pets/SpiderCompanion", 10, 76)
    local fh = assert(io.open(PATHS.wiki .. "tools/pictures.json", "wb"))
    fh:write("{\n" .. table.concat(META, ",\n") .. "\n}\n"); fh:close()
end

function love.load()
    local ok, err = xpcall(build, debug.traceback)
    if not ok then say("ERROR:\n" .. tostring(err)) end
    LOG:close()
    love.event.quit()
end

function love.draw() end
