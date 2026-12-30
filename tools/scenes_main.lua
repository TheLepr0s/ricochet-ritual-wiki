-- tools/scenes_main.lua
--
-- Pictures that only the running game can take: the four maps, their events, the bosses in
-- them, and every skin and orb of the shop. tools/pictures.sh stages a copy of the game with
-- this as its main.lua and runs it out of sight.
--
--   lovec <staged copy> <docs/assets/img> <what>      what: places, bosses, looks
io.stdout:setvbuf("no")
require("game_main")
local windowed = require("harness_windowed")
local load_, update, draw = love.load, love.update, love.draw
local OUT
math.randomseed(7)

local function frame(n) for _ = 1, n or 1 do update(1 / 60); draw(); love.graphics.present() end end
local function write(path, data)
    local f = assert(io.open(OUT .. "/" .. path .. ".png", "wb"))
    f:write(data:encode("png"):getString()); f:close(); print("  " .. path)
end
-- The middle of the screen, w x h.
local function shot(path, w, h, dy)
    love.graphics.captureScreenshot(function(img)
        local W, H = img:getDimensions()
        local out = love.image.newImageData(w, h)
        out:paste(img, 0, 0, math.floor((W - w) / 2), math.floor((H - h) / 2) + (dy or 0), w, h)
        out:mapPixel(function(_, _, r, g, b) return r, g, b, 1 end)
        write(path, out)
    end)
    draw(); love.graphics.present()
end

local function begin(place, seed)
    love.math.setRandomSeed(seed or 11); math.randomseed(seed or 11)
    startGame("kinetic", nil, { place = place }); gameState = 1; GOD_MODE = true
    -- no HUD, but for what a place's event lays over the screen (the dark, the frost)
    HUD.draw = function() if ActiveWave.place_event then ActiveWave.place_event:drawOverlay(Viewport:getDimensions()) end end
    ActiveWave.wave_enemies_n, ActiveWave.boss_pending, ActiveWave.new_wave = 0, false, false
end
-- The open ground nearest the middle that has the place's own stuff about it.
local function look(kind)
    local g, M = MapInstance.grid, MapInstance
    if kind == "room" then
        local best, d = nil, 1e9
        for _, r in ipairs(M.rooms) do for _, c in ipairs(M.chests or {}) do
            local cx, cy = (r.x + r.w / 2) * TILE_W, (r.y + r.h / 2) * TILE_W
            local q = (c.x - cx) ^ 2 + (c.y - cy) ^ 2
            if q < d then best, d = { cx, cy }, q end
        end end
        return best
    end
    local best, score = nil, -1e9
    for i = 1, 500 do
        local x, y = 40 + (i * 37) % (GRID_W - 80), 40 + (i * 61) % (GRID_H - 80)
        local n, own = 0, 0
        for v = -10, 10, 2 do for u = -16, 16, 2 do n = n + (g[y + v] and g[y + v][x + u] or 0) end end
        for v = -2, 2 do for u = -2, 2 do own = own + g[y + v][x + u] end end
        local things = 0
        for _, o in ipairs(PhysicalObjects) do
            if o.coll_class == COLLISION.WALL and math.abs(o.x - x * TILE_W) < 560 and math.abs(o.y - y * TILE_W) < 300 then things = things + 1 end
        end
        local s = (kind == "forest" and 0 or n) + math.min(things, 16) * 5 - own * 100
        if s > score then best, score = { x * TILE_W, y * TILE_W }, s end
    end
    return best
end
local function stand(p) Player.x, Player.y = p[1], p[2]; GameRunner:snapCamera(); local o = Player.orbs[1]; o.x, o.y, o.vx, o.vy = p[1] + 60, p[2] + 40, 0, 0 end
local function put(kind, dx, dy) local e = ActiveWave:spawnEnemyOfType(kind, Player.x + dx, Player.y + dy, true); return e end

local WHAT = {}
function WHAT.places()
    local PLACES = {
        { "forest", "forest", { { "Mushroom", 260, -120 }, { "Goblin", -250, 40 }, { "Frog", 300, 130 }, { "Vampire", -330, -130 } } },
        { "graveyard", "ice", { { "IceSpirit", 280, -110 }, { "Vampire", -270, -80 }, { "Bomber", 300, 120 }, { "Bonecaller", -330, 120 } } },
        { "ruins", "lava", { { "FireSpirit", 280, -110 }, { "Brute", -290, 60 }, { "EvilWizard", 320, 110 }, { "Goblin", -220, -130 } } },
        { "dungeon", "room", { { "LivingCandle", 210, -60 }, { "Goblin", -210, 60 }, { "Bulwark", 230, 110 }, { "Witchdoctor", -230, -90 } } },
    }
    for i, p in ipairs(PLACES) do
        begin(i); stand(look(p[2])); frame(20)
        for _, e in ipairs(p[3]) do put(e[1], e[2], e[3]) end
        frame(14); shot("maps/" .. p[1], 1200, 640)
    end
    local PE = require("Utilities/systems/PlaceEvents")
    local function event(place, id, kind)
        begin(place, 5); stand(look(kind)); ActiveWave.new_wave = true
        local e = ActiveWave:spawnEnemyOfType("Mushroom", 300, 300, true); e.update = function() end
        ActiveWave:startPlaceEvent(PE.byId(id)); return ActiveWave.place_event
    end
    event(3, "magma", "lava"); put("Goblin", 230, 90); frame(200); shot("maps/event-magma", 1200, 640)
    event(4, "dark", "room"); put("Goblin", 200, 60); put("LivingCandle", -220, -70); frame(230); shot("maps/event-dark", 1200, 640)
    local c = event(2, "cold", "ice"); frame(40)
    local q = c.fires[1]; stand({ q.x - 150, q.y - 30 }); Player.cold = .6; frame(40); shot("maps/event-cold", 1200, 640)
end

function WHAT.bosses()
    for i, b in ipairs({ { "ElderOak", "forest", "roots", 105 }, { "SnowBeast", "ice", "spikes", 62 }, { "DreadSovereign", "lava" }, { "Collector", "room" } }) do
        begin(i, 3); stand(look(b[2]))
        for _, list in ipairs({ PhysicalObjects, GameRunner.activeObjects }) do for k = #list, 1, -1 do
            local o = list[k]
            if o.static and math.abs(o.x - Player.x - 300) < 230 and math.abs(o.y - Player.y + 20) < 190 then table.remove(list, k) end
        end end
        frame(10)
        local e = put(b[1], 300, -40); ActiveWave.boss_ref = e; e.attack_cd = b[3] and 99 or 0.3
        frame(20); if b[3] then e:begin(b[3]); frame(b[4]) else frame(95) end
        shot("maps/boss-" .. b[1], 1200, 640)
    end
end

-- Every look of the shop: the wizard facing you, and the orb's frames side by side.
function WHAT.looks()
    local lg = love.graphics
    local function canvas(w, h, fn)
        local c = lg.newCanvas(w, h, { dpiscale = 1 }); lg.push("all"); lg.reset(); lg.setCanvas(c); lg.clear(0, 0, 0, 0); fn(); lg.pop(); return c:newImageData()
    end
    local IC = require("Utilities/core/ImageCache")
    for _, s in ipairs(Seats.SKINS) do
        local img = IC.get(Seats.sheets(s) .. "wizard_idle_down_16.png")
        write("skins/" .. s.id, canvas(64, 92, function()
            local dyed = Seats.dye(s); lg.draw(img, lg.newQuad(0, 0, 64, 92, img:getDimensions()), 0, 0); if dyed then lg.setShader() end
        end))
    end
    for _, b in ipairs(Seats.BALLS) do
        local img = Seats.ballImage(b); local w = img:getWidth()
        write("orbs/" .. b.id, canvas(w, 40, function() lg.draw(img, lg.newQuad(0, 0, w, 40, img:getDimensions()), 0, 0) end))
    end
end

function love.load(args)
    OUT = args[1]
    load_({}); windowed()
    if Runes then Runes.save = function() end end
    if AudioManager then AudioManager.muted = true end
    for i = 2, #args do local ok, e = xpcall(WHAT[args[i]], debug.traceback); if not ok then print("ERROR " .. args[i] .. ": " .. e) end end
    love.event.quit()
end
function love.update() end
function love.draw() end
