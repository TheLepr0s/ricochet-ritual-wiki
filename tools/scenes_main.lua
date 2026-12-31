-- tools/scenes_main.lua
--
-- Pictures that only the running game can take: the four maps, their events, the bosses in
-- them, and every skin and orb of the shop. tools/pictures.sh stages a copy of the game with
-- this as its main.lua and runs it out of sight.
--
--   lovec <staged copy> <docs/assets/img> <what>      what: places, bosses, looks
--   lovec <staged copy> <a folder> <what>             what: abilities, moves, attacks
--
-- The last three are films: raw frames, which tools/gif.mjs makes GIFs of.
io.stdout:setvbuf("no")
require("game_main")
local windowed = require("harness_windowed")
local load_, update, draw = love.load, love.update, love.draw
local OUT
math.randomseed(7)

-- The game's own clock, so what plays off it plays at the right speed in a film.
local clock = 100
love.timer.getTime = function() return clock end
local function tick(n) for _ = 1, n or 1 do clock = clock + 1 / 60; update(1 / 60) end end
local function frame(n) for _ = 1, n or 1 do tick(); draw(); love.graphics.present() end end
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
        -- never in solid rock, nor with it where the fight will be
        if M.rock then for v = -6, 7 do for u = -9, 14 do if M:isRock(x + u, y + v) then s = s - 40 end end end end
        if s > score then best, score = { x * TILE_W, y * TILE_W }, s end
    end
    return best
end
local function stand(p) Player.x, Player.y = p[1], p[2]; GameRunner:snapCamera(); local o = Player.orbs[1]; o.x, o.y, o.vx, o.vy = p[1] + 60, p[2] + 40, 0, 0 end
local function put(kind, dx, dy) local e = ActiveWave:spawnEnemyOfType(kind, Player.x + dx, Player.y + dy, true); return e end

local WHAT = {}
function WHAT.places()
    local PLACES = {
        { "forest", "forest", { { "Mushroom", 260, -120 }, { "Snake", -230, 60 }, { "Frog", 300, 130 }, { "ThornVine", -330, -110 }, { "StoneGolem", 440, 0 } } },
        { "graveyard", "ice", { { "IceSpirit", 280, -110 }, { "Snowman", -230, -70 }, { "Bomber", 300, 120 }, { "BigSlime", -330, 120 }, { "Wisp", 450, 10 } } },
        { "ruins", "lava", { { "FireSpirit", 280, -110 }, { "PapaMoltenRock", -290, 60 }, { "FlamingEye", 340, 110 }, { "MoltenRock", -200, -130 }, { "LivingArmor", 450, 0 } } },
        { "dungeon", "room", { { "LivingCandle", 210, -60 }, { "Goblin", -210, 60 }, { "Orc", 230, 110 }, { "Vampire", -250, -90 }, { "EvilWizard", 400, 0 } } },
        { "caves", "acid", { { "Zombie", 230, -110 }, { "Slug", -230, 90 }, { "InfectedArmor", 240, 100 }, { "Amalgamation", -330, -60 }, { "PlaguePriest", 420, 0 } } },
    }
    for i, p in ipairs(PLACES) do
        begin(i); stand(look(p[2])); frame(20)
        for _, e in ipairs(p[3]) do put(e[1], e[2], e[3]) end
        frame(14); shot("maps/" .. p[1], 1200, 640)
    end
    local PE = require("Utilities/systems/maps/PlaceEvents")
    local function event(place, id, kind)
        begin(place, 5); stand(look(kind)); ActiveWave.new_wave = true
        local e = ActiveWave:spawnEnemyOfType("Mushroom", 300, 300, true); e.update = function() end
        ActiveWave:startPlaceEvent(PE.byId(id)); return ActiveWave.place_event
    end
    event(3, "magma", "lava"); put("MoltenRock", 230, 90); frame(200); shot("maps/event-magma", 1200, 640)
    event(4, "dark", "room"); put("Goblin", 200, 60); put("LivingCandle", -220, -70); frame(230); shot("maps/event-dark", 1200, 640)
    local c = event(2, "cold", "ice"); frame(40)
    local q = c.fires[1]; stand({ q.x - 150, q.y - 30 }); Player.cold = .6; frame(40); shot("maps/event-cold", 1200, 640)
end

function WHAT.bosses()
    for i, b in ipairs({ { "ElderOak", "forest", "roots", 105 }, { "SnowBeast", "ice", "spikes", 62 }, { "FireWizard", "lava" }, { "Collector", "room" }, { "Glutton", "acid", "spew", 70 } }) do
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

-- ── Films ────────────────────────────────────────────────────────────────────
-- `secs` seconds of the middle of the screen, w x h, twelve pictures a second. `cue` is a
-- list of { when, what to do }.
local FPS = 12
local function film(name, secs, w, h, cue, ox, oy)
    local n = math.floor(secs * FPS)
    local fh = assert(io.open(OUT .. "/" .. name .. ".raw", "wb"))
    fh:write(w, " ", h, " ", n, " ", FPS, "\n")
    for i = 1, n do
        for _, c in ipairs(cue or {}) do if not c.done and (i - 1) / FPS >= c[1] then c.done = true; c[2]() end end
        tick(60 / FPS)
        love.graphics.captureScreenshot(function(img)
            local W, H = img:getDimensions()
            local out = love.image.newImageData(w, h)
            out:paste(img, 0, 0, math.floor((W - w) / 2) + (ox or 0), math.floor((H - h) / 2) + (oy or 0), w, h)
            fh:write(out:getString())
        end)
        draw(); love.graphics.present()
    end
    fh:close(); print("  film " .. name)
end
-- The ground round him is bare of what stands in the way, and the picture holds still.
local function clearing(rx, ry)
    for _, list in ipairs({ PhysicalObjects, GameRunner.activeObjects }) do for k = #list, 1, -1 do
        local o = list[k]
        if o.static and math.abs(o.x - Player.x) < rx and math.abs(o.y - Player.y) < ry then table.remove(list, k) end
    end end
    Grid.walls, Grid.wallBuckets = {}, {}
    if ScreenFX then ScreenFX.hit = function() end end
end
-- Only the `k`th of every `of`, so several of these can run side by side.
local share = { 1, 1 }
local turn = 0
local function mine() turn = turn + 1; return (turn - 1) % share[2] + 1 == share[1] end

local GROUND = { "forest", "ice", "lava", "room", "acid" }
function WHAT.abilities()
    local Utility = require("Utilities/systems/cards/UtilityAbility")
    local LONG = { nuke = 2.8, sentry = 4.5, storm = 4.5, singularity = 4.6, overload = 4.5, decoy = 4.5, rewind = 4.4, cryo = 4.2, dilation = 4.5 }
    local WIDE = { forcefield = { 840, 540 }, nuke = { 760, 480 }, singularity = { 680, 480, 30, -90 }, meteor = { 640, 400 } }
    for _, d in ipairs(Utility.DEFS) do if mine() then
        begin(1, 3); stand(look("forest")); clearing(420, 300); frame(5)
        Player:setUtility(d); Player.utility_charges = 1
        for i = 0, 7 do
            local a = i / 8 * 2 * math.pi + .3
            local e = put(({ "Mushroom", "Goblin", "Mushroom", "StoneGolem" })[i % 4 + 1], math.cos(a) * 235, math.sin(a) * 140)
            e.stats.health = e.stats.health * (d.id == "sentry" and 1 or 1.6); e.stats.max_health = e.stats.health
        end
        local o = Player.orbs[1]
        local cue = { { .7, function() if not Player:fireUtility() then print("ERROR " .. d.id .. " did not go off") end end } }
        if d.id == "overload" then for i, v in ipairs({ { 900, 260 }, { -900, 150 }, { 700, -420 }, { -800, -200 } }) do
            cue[#cue + 1] = { .3 + i * .8, function() o.x, o.y, o.vx, o.vy = Player.x, Player.y, v[1], v[2] end }
        end end
        if d.id == "rewind" then                                    -- he has to have been somewhere
            Player.x = Player.x - 150; GameRunner:snapCamera()
            local act = Player.inputSource.getAction
            Player.inputSource.getAction = function(...) local a = act(...); a.x_m, a.y_m, a.moved = clock < Player._until and 1 or 0, 0, clock < Player._until; return a end
            Player._until = clock + 1.5; cue[1][1] = 2.2
        end
        local W = WIDE[d.id] or { 560, 340 }
        film("ability-" .. d.id, LONG[d.id] or 3.6, W[1], W[2], cue, W[3], W[4])
    end end
end

-- Every attack of every boss, the wizard standing off to the left of it.
function WHAT.moves()
    local function boss(kind, place, moves)
        if kind ~= "PaleRevenant" then
            moves[#moves + 1] = { "the-end", go = function(e) e.stats.health = 1; e:takeDamageRaw(40, "big", "Orb") end, secs = ({ Glutton = 4.6, ElderOak = 3.6, SnowBeast = 2.4 })[kind] or 3, far = 130, w = 760, h = 520 }
        end
        for _, m in ipairs(moves) do if mine() then
            begin(place, 3); stand(look(GROUND[place])); clearing(700, 460)
            local far = m.far or 270
            local e = put(kind, far, -20); ActiveWave.boss_ref = e
            e._stole, e.attack_cd, e.phase = true, 99, m.phase or 2
            e.slam_cd, e.slam_timer = 99, e.slam_timer
            if kind ~= "PaleRevenant" then e.stats.speed = 0 end          -- it stays in the picture
            frame(12); e.attack_cd = 99
            local cue = { { .4, function() m.go(e) end } }
            film("move-" .. kind:lower() .. "-" .. m[1], m.secs or 3.6, m.w or 640, m.h or 380, cue, m.w and 0 or 120, m.w and 0 or -20)
        end end
    end
    local function act(k) return function(e) e:begin(k) end end
    local function call(k) return function(e) e[k](e) end end
    boss("ElderOak", 1, { { "roots", go = act("roots"), secs = 5 }, { "leaves", go = act("leaves"), secs = 4 }, { "thorns", go = act("thorns"), secs = 4, w = 760, h = 580 }, { "acorns", go = act("acorns"), secs = 4 }, { "hunt", go = act("hunt"), secs = 5 }, { "sweep", go = act("sweep"), far = 200, secs = 2.6 } })
    boss("SnowBeast", 2, { { "snowballs", go = act("snowballs"), secs = 3.6 }, { "spikes", go = act("spikes"), secs = 3.6 }, { "boulder", go = act("boulder"), secs = 4, w = 800 }, { "rings", go = act("rings"), secs = 4, w = 820, h = 600 }, { "leap", go = act("leap"), secs = 3 }, { "roar", go = act("roar"), secs = 3.6 } })
    boss("FireWizard", 3, { { "slam", go = function(e) e.slam_cd, e.slam_cooldown = 0, 0; e:_slam() end, far = 190, secs = 2.6 }, { "bolt-ring", go = call("_barrage"), secs = 3.4, far = 330 }, { "alternating-rings", go = call("_alternate"), secs = 4.6, far = 330 },
        { "wall", go = call("_wall"), secs = 3.6, far = 330 }, { "volley", go = call("_volley"), secs = 3.8, far = 330 }, { "spiral", go = call("_spiral"), secs = 4.4, far = 330 }, { "pillars", go = call("_pillars"), secs = 3.4, far = 330 } })
    boss("Glutton", 5, { { "tongue", go = act("tongue"), secs = 4.4, far = 330 }, { "spew", go = act("spew"), secs = 3.6 }, { "feelers", go = act("feelers"), secs = 5 }, { "spray", go = act("spray"), secs = 4.4 }, { "flop", go = act("flop"), secs = 3 }, { "inhale", go = act("inhale"), secs = 4, phase = 3 } })
    boss("PaleRevenant", 4, { { "dash-combo", go = call("_beginCombo"), secs = 4 }, { "leap", go = call("_beginLeap"), secs = 3 }, { "phantom-cross", go = call("_beginPhantom"), secs = 4, w = 800, h = 520 }, { "reaper-s-wheel", go = call("_beginReap"), far = 150, secs = 4 } })
    boss("Collector", 4, { { "coin-fan", go = call("_fan"), secs = 3 }, { "snatch", go = call("_beginSnatch"), secs = 2.6 }, { "vault", go = call("_vault"), secs = 4 }, { "bags", go = call("_bags"), secs = 3.6 },
        { "spill", go = call("_spill"), secs = 4 }, { "hoard", go = call("_hoard"), far = 170, secs = 2.6 }, { "blink", go = call("_blink"), secs = 2, w = 900, h = 700 },
        { "the-theft", go = function(e) for _, k in ipairs({ "SecondWind", "Juggernaut", "OrbDamage" }) do for _, u in ipairs(UpgradeManager.AllUpgrades) do if u.name == k then UpgradeManager:applyUpgrade(u) end end end; e:_steal() end, secs = 3 } })
end

-- What each enemy does to you. It is played through once to see when it first attacks, and
-- then again, the same, with the camera on.
function WHAT.attacks()
    local PLACE = { SmallSlime = 2 }
    for i, p in ipairs(require("Utilities/systems/maps/Places").DEFS) do for _, k in ipairs(p.roster) do PLACE[k] = i end end
    local FAR = { EvilWizard = 210, Zombie = 180, FlamingEye = 190, ThornVine = 210, Snake = 210, MoltenRock = 210, FireSpirit = 200, IceSpirit = 200, Wisp = 200, Frog = 210, Slug = 190, Amalgamation = 215, LivingCandle = 190, PlaguePriest = 180 }
    local WITH = { Zombie = { "InfectedArmor", 130, 70 } }
    local ANIMTP = require("ENUMS/ANIMTP")
    for _, kind in ipairs(WaveManager and WaveManager.SPAWNABLE or require("Utilities/systems/waves/WaveManager").SPAWNABLE) do
        local row = require("Objects/Entities/Enemies/Base/EnemyTypes")[kind]
        if row and not row.is_boss and mine() then
            local at
            local function set()
                clock = 100
                begin(PLACE[kind] or 1, 9); stand(look(GROUND[PLACE[kind] or 1])); clearing(520, 360)
                local e = put(kind, FAR[kind] or 150, 10); if WITH[kind] then e.stats.speed = 0 end          -- stays in the picture
                if WITH[kind] then local b = put(WITH[kind][1], WITH[kind][2], WITH[kind][3]); b.stats.health = b.stats.max_health * .3 end
                -- its ribs first, seldom as that is, and then the claw
                if kind == "Amalgamation" then e.burst_cd, e.stats.speed = .4, 70 end
                Player.orbs[1].x = Player.x - 60
                -- It holds nobody it cannot hurt.
                GOD_MODE = kind ~= "Snake" and kind ~= "Vampire"; Player.stats.max_health, Player.stats.health = 5000, 5000
                return e
            end
            local e = set()
            for i = 1, 60 * 9 do
                tick(); draw()
                local hit = e.animation.type == ANIMTP.ATTACK or e.mending or not e.stats.alive
                for _, o in ipairs(PhysicalObjects) do if o.coll_class == COLLISION.PROJECTILE_ENEMY then hit = true end end
                if hit then at = i break end
            end
            e = set()
            local skip = math.max(0, (at or 60) - 42)
            for _ = 1, skip do tick(); draw() end
            film("attack-" .. kind:lower(), kind == "Amalgamation" and 5 or 3.4, 480, 280, nil, 60, 0)
        end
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
    if args[#args]:match("^%d/%d$") then local a, b = table.remove(args):match("(%d)/(%d)"); share = { tonumber(a), tonumber(b) } end
    for i = 2, #args do local ok, e = xpcall(WHAT[args[i]], debug.traceback); if not ok then print("ERROR " .. args[i] .. ": " .. e) end end
    love.event.quit()
end
function love.update() end
function love.draw() end
