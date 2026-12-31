-- tools/dump_main.lua
--
-- Dump every definition table in the game as JSON, so the wiki under docs/ is
-- GENERATED from the game's source rather than transcribed from it.
--
--   tools/dump.sh          (see README.md)
--
-- ── Why upvalues ─────────────────────────────────────────────────────────────
-- Most of the numbers a reader actually wants -- which wave an enemy unlocks
-- on, its spawn weight, a card's stack cap, what a card requires -- are FILE
-- LOCALS in their module. They are not on the module table, so a naive dumper
-- cannot see them, and the previous reference page carried them as a
-- hand-typed copy with a footnote admitting it. Three of them had already
-- drifted.
--
-- In Lua 5.1 a file-scope local referenced by a function becomes that
-- function's upvalue, and debug.getupvalue can read it by name. Scanning every
-- function on a module table therefore recovers the union of every file local
-- any exported function touches -- which is exactly the set that governs
-- behaviour. Nothing in the game is modified, and a renamed local turns into a
-- missing key at build time rather than a page that quietly lies.

io.stdout:setvbuf("no")

-- Run without a window (dump.sh): whatever the game asks of love.graphics answers with
-- something that answers anything.
if not love.graphics then
    local any
    any = setmetatable({}, { __index = function() return function() return any end end, __call = function() return any end })
    love.graphics, love.window, love.audio = any, any, any
end

local BS = string.char(92)          -- a backslash, built rather than written

-- Where the game and this checkout are. See tools/paths.lua.
--
-- The harness copies this file elsewhere to run it, so it cannot reach its own
-- siblings relatively. paths.lua is loaded by absolute path, and where THAT is
-- comes from RR_WIKI or the default beside it.
local WIKI_HINT = (os.getenv("RR_WIKI") or "C:/Users/user/Desktop/ricochet-ritual-wiki")
    :gsub(BS, "/"):gsub("/+$", "")
local PATHS = dofile(WIKI_HINT .. "/tools/paths.lua")

-- Fail here, with the fix, rather than forty lines into a require chain.
local pathsOk, pathsWhy = PATHS.check()
if not pathsOk then
    print("paths:\n  " .. pathsWhy)
    os.exit(1)
end

local ROOT = PATHS.game
local OUT  = PATHS.wiki .. "tools/data.json"

local LOG = io.open(PATHS.wiki .. "tools/dump.log", "wb")
local function say(s)
    LOG:write(tostring(s) .. "\n")
    LOG:flush()
    print(s)
end

-- ── require shim: load the game's modules by absolute path ───────────────────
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
    cache[name] = true                    -- break require cycles
    local ok, res = pcall(chunk, name)
    if not ok then
        say("!! require failed: " .. name .. " -- " .. tostring(res))
        return true
    end
    if res == nil then res = true end
    cache[name] = res
    return res
end

-- ── Minimal ordered-JSON writer ──────────────────────────────────────────────
local function esc(s)
    s = s:gsub("[" .. BS .. BS .. '"]', BS .. "%0")
    s = s:gsub("\n", BS .. "n"):gsub("\r", BS .. "r"):gsub("\t", BS .. "t")
    return s
end

local function encNum(v)
    if v ~= v or v == math.huge or v == -math.huge then return "null" end
    if v == math.floor(v) and math.abs(v) < 1e14 then return string.format("%d", v) end
    return string.format("%.6g", v)
end

local enc
enc = function(v)
    local t = type(v)
    if v == nil then return "null"
    elseif t == "boolean" then return tostring(v)
    elseif t == "number" then return encNum(v)
    elseif t == "string" then return '"' .. esc(v) .. '"'
    elseif t == "table" then
        if v.__arr then
            local parts = {}
            for i = 1, #v do parts[#parts + 1] = enc(v[i]) end
            return "[" .. table.concat(parts, ",") .. "]"
        end
        local parts = {}
        for _, k in ipairs(v.__keys or {}) do
            parts[#parts + 1] = '"' .. esc(k) .. '":' .. enc(v[k])
        end
        return "{" .. table.concat(parts, ",") .. "}"
    end
    return "null"
end

local function obj(...)
    local a = { ... }
    local n = select("#", ...)
    local o = { __keys = {} }
    for i = 1, n, 2 do
        local k, val = a[i], a[i + 1]
        o.__keys[#o.__keys + 1] = k
        o[k] = val
    end
    return o
end
local function put(o, k, v)
    o.__keys[#o.__keys + 1] = k
    o[k] = v
end
local function arr(t) t.__arr = true; return t end

-- Sorted keys of a plain table, so the JSON is stable across runs and a diff
-- of data.json is a diff of the GAME rather than of hash order.
local function sortedKeys(t)
    local ks = {}
    for k in pairs(t or {}) do
        if type(k) == "string" then ks[#ks + 1] = k end
    end
    table.sort(ks)
    return ks
end

-- A flat { key = scalar } table, in key order.
local function scalarMap(t)
    local o = obj()
    for _, k in ipairs(sortedKeys(t)) do
        local v = t[k]
        local ty = type(v)
        if ty == "number" or ty == "string" or ty == "boolean" then put(o, k, v) end
    end
    return o
end

-- ── Upvalue recovery ─────────────────────────────────────────────────────────
-- Direct functions only, deliberately: recursing into an upvalue that happens
-- to be a function would walk into whatever module it came from and start
-- reporting another file's locals under this file's name.
local function fileLocals(mod)
    local found, order = {}, {}
    local function scan(fn)
        local i = 1
        while true do
            local ok, name, val = pcall(debug.getupvalue, fn, i)
            if not ok or not name then break end
            if found[name] == nil and name ~= "_ENV" then
                found[name] = val
                order[#order + 1] = name
            end
            i = i + 1
        end
    end
    if type(mod) == "table" then
        for _, v in pairs(mod) do
            if type(v) == "function" then scan(v) end
        end
        local mt = getmetatable(mod)
        if mt and type(mt.__index) == "table" then
            for _, v in pairs(mt.__index) do
                if type(v) == "function" then scan(v) end
            end
        end
    elseif type(mod) == "function" then
        scan(mod)
    end
    return found
end

-- Pull a named local, loudly. A rename upstream should break the BUILD, not
-- silently blank a column in the published page.
local REQUIRED_MISSING = {}
local function need(locals, name, what)
    local v = locals[name]
    if v == nil then
        REQUIRED_MISSING[#REQUIRED_MISSING + 1] = (what or "?") .. "." .. name
        say("!! missing local: " .. (what or "?") .. "." .. name)
    end
    return v
end

-- ── Build ────────────────────────────────────────────────────────────────────
local function build()
    local UPGRADETP      = require("ENUMS/UPGRADETP")
    local UpgradeList    = require("Utilities/systems/cards/UpgradeList")
    local UpgradeManager = require("Utilities/systems/cards/UpgradeManager")
    local Achievements   = require("Utilities/systems/progress/Achievements")
    local Utility        = require("Utilities/systems/cards/UtilityAbility")
    local WaveModifier   = require("Utilities/systems/waves/WaveModifier")
    local WaveComposition= require("Utilities/systems/waves/WaveComposition")
    local WaveManager    = require("Utilities/systems/waves/WaveManager")
    local Difficulty     = require("Utilities/systems/waves/Difficulty")
    local Pickup         = require("Objects/Pickups/Pickup")
    local Families       = require("Utilities/systems/cards/Families")
    local Curses         = require("Utilities/systems/cards/Curses")
    local Shop           = require("Utilities/systems/economy/Shop")
    local EnemyTypes     = require("Objects/Entities/Enemies/Base/EnemyTypes")

    local TPNAME = {}
    for k, v in pairs(UPGRADETP) do TPNAME[v] = k end

    local umLocals = fileLocals(UpgradeManager)
    local wmLocals = fileLocals(WaveManager)
    local pkLocals = fileLocals(Pickup)
    local wcLocals = fileLocals(WaveComposition)
    local shLocals = fileLocals(Shop)

    -- ── Upgrade cards ────────────────────────────────────────────────────────
    local STACK_CAPS = need(umLocals, "STACK_CAPS", "UpgradeManager") or {}
    local REQUIRES   = need(umLocals, "REQUIRES",   "UpgradeManager") or {}
    local CONFLICTS  = need(umLocals, "CONFLICTS",  "UpgradeManager") or {}
    local RARITY_W   = need(umLocals, "RARITY_WEIGHT", "UpgradeManager") or {}

    -- CONFLICTS is a list of mutually-exclusive GROUPS. Flatten it to
    -- "card -> everything it locks out" so a row can state its own exclusions.
    local conflictOf = {}
    for _, group in ipairs(CONFLICTS) do
        for _, a in ipairs(group) do
            for _, b in ipairs(group) do
                if a ~= b then
                    conflictOf[a] = conflictOf[a] or {}
                    conflictOf[a][#conflictOf[a] + 1] = b
                end
            end
        end
    end

    local ups = arr({})
    for _, k in ipairs(sortedKeys(UpgradeList)) do
        local u = UpgradeList[k]
        if type(u) == "table" and u.name then
            local row = obj(
                "k", k, "n", u.name, "r", u.rarity,
                -- The rarity further stacks are drawn at, when it differs
                -- (UpgradeList stack_rarity).
                "sr", u.stack_rarity,
                "t", TPNAME[u.type] or tostring(u.type),
                "v", (type(u.variable) == "string") and u.variable or nil,
                "val", (type(u.value) == "number") and u.value or nil,
                "s", u.stackable and true or false,
                "cap", STACK_CAPS[k],
                "req", REQUIRES[k],
                -- The family a card belongs to (Families.lua).
                "fam", u.family,
                "d", u.description)
            if conflictOf[k] then
                local c = arr({})
                table.sort(conflictOf[k])
                for _, x in ipairs(conflictOf[k]) do c[#c + 1] = x end
                put(row, "con", c)
            end
            ups[#ups + 1] = row
        end
    end

    -- ── Achievements ─────────────────────────────────────────────────────────
    local achs = arr({})
    for _, a in ipairs(Achievements.DEFS) do
        achs[#achs + 1] = obj("id", a.id, "n", a.name, "d", a.desc,
            "stat", a.stat, "scope", a.scope, "t", a.target,
            "md", a.minDiff, "h", a.hidden and true or false)
    end

    -- ── Utility abilities ────────────────────────────────────────────────────
    local abis = arr({})
    for _, a in ipairs(Utility.DEFS) do
        abis[#abis + 1] = obj("id", a.id, "n", a.name,
            "cd", a.cooldown, "dur", a.duration, "d", a.desc or a.description)
    end

    -- ── Wave modifiers ───────────────────────────────────────────────────────
    local SKIP_MOD = { id = true, name = true, desc = true, color = true, colour = true }
    local mods = arr({})
    for _, m in ipairs(WaveModifier.DEFS) do
        local f = obj()
        local fkeys = {}
        for fk, val in pairs(m) do
            if not SKIP_MOD[fk] and type(val) ~= "table" and type(val) ~= "function" then
                fkeys[#fkeys + 1] = fk
            end
        end
        table.sort(fkeys)
        for _, fk in ipairs(fkeys) do put(f, fk, m[fk]) end
        mods[#mods + 1] = obj("id", m.id, "n", m.name, "d", m.desc, "f", f)
    end

    -- ── Enemies ──────────────────────────────────────────────────────────────
    local UNLOCK_WAVE   = need(wmLocals, "UNLOCK_WAVE",    "WaveManager") or {}
    local SPAWN_WEIGHTS = need(wmLocals, "SPAWN_WEIGHTS",  "WaveManager") or {}
    local CONC_CAP      = need(wmLocals, "CONCURRENT_CAP", "WaveManager") or {}
    local ENEMY_CLASS   = need(wmLocals, "ENEMY_CLASS",    "WaveManager") or {}

    -- ENEMY_CLASS maps a type to a CONSTRUCTOR CLOSURE, not to the AI module --
    -- `function(x, y) return MeleeEnemy.new(x, y, "Mushroom") end`. The module
    -- is that closure's only upvalue, so reading the upvalue and matching it by
    -- identity against a re-require of each AI file recovers the class name.
    -- Which AI drives a type is otherwise unknowable from the data, and it is
    -- the single most useful fact about an enemy.
    --
    -- A type whose module is not in this list dumps with ai = nil and the page
    -- shows it with no behaviour at all -- which is what happened to the
    -- Slug and the Flaming Eye for a day. So an unresolved constructor is
    -- recorded as MISSING below and fails the dump, the same as a renamed local.
    local AI_FILES = {
        "Base/MeleeEnemy", "Base/RangedEnemy", "Maps/Graveyard/BomberEnemy", "Maps/Dungeon/VampireEnemy",
        "Maps/Forest/FrogEnemy", "Maps/Graveyard/SplitterEnemy", "Maps/Dungeon/ShieldEnemy", "Maps/Caves/ZombieEnemy", "Maps/Caves/AmalgamationEnemy", "Maps/Caves/PlaguePriestEnemy",
        "Maps/Dungeon/EvilWizardEnemy", "Maps/Caves/SlugEnemy", "Maps/Ruins/FlamingEyeEnemy", "Maps/Dungeon/CandleEnemy",
        "Maps/Forest/SnakeEnemy", "Maps/Ruins/MoltenRockEnemy",
        "Bosses/FireWizardBoss", "Bosses/RevenantBoss", "Bosses/CollectorBoss", "Bosses/ElderOakBoss", "Bosses/SnowBeastBoss", "Bosses/GluttonBoss",
        "Base/BaseEnemy",
    }
    local aiName = {}
    for _, f in ipairs(AI_FILES) do
        local mod = require("Objects/Entities/Enemies/" .. f)
        if type(mod) == "table" then aiName[mod] = f:match("[^/]+$") end
    end
    local function aiOf(ctor)
        if type(ctor) ~= "function" then return nil end
        local i = 1
        while true do
            local ok, _, val = pcall(debug.getupvalue, ctor, i)
            if not ok or val == nil and i > 8 then break end
            if aiName[val] then return aiName[val] end
            i = i + 1
            if i > 8 then break end
        end
        return nil
    end

    -- SPAWN_WEIGHTS[name] is a five-column ramp, one weight per wave, with the
    -- column index clamped at 5 -- so column 5 is the weight a type carries for
    -- the rest of the run and the one worth printing as "how common is this".
    local function lateWeight(ws)
        if type(ws) ~= "table" then return nil end
        return ws[5]
    end
    local function weightRamp(ws)
        if type(ws) ~= "table" then return nil end
        local a = arr({})
        for i = 1, 5 do a[#a + 1] = ws[i] or 0 end
        return a
    end

    local KNOWN = { animations = true, hitbox = true, glow = true, health = true,
                    speed = true, damage = true, attackRange = true, scale = true,
                    hue = true, tint = true, projectile = true,
                    explosion_radius = true, explosion_damage = true }
    local ens = arr({})
    for _, k in ipairs(sortedKeys(EnemyTypes)) do
        local e = EnemyTypes[k]
        local hb = e.hitbox or {}
        -- The candle's constructor requires its module when called, so it holds no upvalue.
        local ai = aiOf(ENEMY_CLASS[k]) or (k == "LivingCandle" and "CandleEnemy" or nil)
        if ENEMY_CLASS[k] and not ai then
            REQUIRED_MISSING[#REQUIRED_MISSING + 1] = "AI module for " .. k .. " (add it to AI_FILES)"
            say("!! unresolved AI module for " .. k)
        end
        -- What it pays into the Essence Shop's purse (Essence.lua).
        local Essence = require("Utilities/systems/economy/Essence")
        local eLo, eHi
        if e.is_boss then eLo, eHi = Essence.BOSS[1], Essence.BOSS[2]
        else eLo, eHi = Essence.range(k) end
        local row = obj(
            "k", k,
            "ess", arr({ eLo, eHi }),
            "hp", e.health, "spd", e.speed, "dmg", e.damage,
            "range", e.attackRange,
            "rx", hb.rx, "ry", hb.ry,
            "scale", e.scale or 1,
            "hue", e.hue,
            "glow", e.glow and true or false,
            "proj", e.projectile,
            "br", e.explosion_radius, "bd", e.explosion_damage,
            -- Straight off WaveManager's own tables rather than retyped.
            "ai", ai,
            "unlock", UNLOCK_WAVE[k],
            "weight", lateWeight(SPAWN_WEIGHTS[k]),
            "ramp", weightRamp(SPAWN_WEIGHTS[k]),
            "cap", CONC_CAP[k])
        if e.tint then
            put(row, "tint", arr({ e.tint[1], e.tint[2], e.tint[3] }))
        end
        -- The sheet a type draws from. A recoloured variant points at the
        -- original's art, which is the fact the bestiary needs to explain why
        -- two rows share a silhouette.
        local anim = (e.animations and e.animations[1]) or {}
        local walk = anim.walkAnim or {}
        if walk.sprite then
            put(row, "sheet", walk.sprite)
            put(row, "frames", walk.frames)
        end
        local xk = {}
        for fk, val in pairs(e) do
            if not KNOWN[fk] and type(val) ~= "table" and type(val) ~= "function" then
                xk[#xk + 1] = fk
            end
        end
        table.sort(xk)
        local extra = obj()
        for _, fk in ipairs(xk) do put(extra, fk, e[fk]) end
        put(row, "x", extra)
        ens[#ens + 1] = row
    end

    -- ── Designed waves ───────────────────────────────────────────────────────
    local comps = arr({})
    for _, c in ipairs(WaveComposition.DEFS) do
        local pool = arr({})
        for _, k in ipairs(sortedKeys(c.pool)) do
            pool[#pool + 1] = obj("k", k, "w", c.pool[k])
        end
        comps[#comps + 1] = obj("id", c.id, "n", c.name, "d", c.desc, "place", c.place,
                                "minWave", c.minWave, "pool", pool,
                                "countMult", c.countMult,
                                "maxAliveMult", c.maxAliveMult,
                                "scoreMult", c.scoreMult,
                                "speedMult", c.speedMult)
    end

    -- ── Difficulty ───────────────────────────────────────────────────────────
    local diffs = arr({})
    for _, p in ipairs(Difficulty.PRESETS) do
        local row = obj("id", p.id, "n", p.label, "d", p.blurb, "tag", p.tag)
        for _, fk in ipairs({ "healthMult", "damageMult", "speedMult", "rampMult",
                              "spawnIntervalMult", "maxAliveMult",
                              "healFrac", "healFlat", "rerolls", "banishes",
                              "dropMult", "bossEvery", "bossHealthMult", "priceMult" }) do
            put(row, fk, p[fk])
        end
        if type(p.rarityMult) == "table" then put(row, "rarityMult", scalarMap(p.rarityMult)) end
        diffs[#diffs + 1] = row
    end

    -- ── Loose constants, each read from the module that owns it ──────────────
    local consts = obj()
    put(consts, "bossRotation", (function()
        local a = arr({})
        for _, p in ipairs(require("Utilities/systems/maps/Places").DEFS) do a[#a + 1] = p.boss end
        return a
    end)())
    put(consts, "upgrade", scalarMap({
        REROLL_EVERY_WAVES = need(umLocals, "REROLL_EVERY_WAVES", "UpgradeManager"),
        BANISH_EVERY_WAVES = need(umLocals, "BANISH_EVERY_WAVES", "UpgradeManager"),
        REROLL_CAP         = need(umLocals, "REROLL_CAP",         "UpgradeManager"),
        BANISH_CAP         = need(umLocals, "BANISH_CAP",         "UpgradeManager"),
    }))
    put(consts, "rarityWeight", scalarMap(RARITY_W))
    put(consts, "pickup", scalarMap({
        LIFETIME     = need(pkLocals, "LIFETIME",     "Pickup"),
        BLINK_AT     = need(pkLocals, "BLINK_AT",     "Pickup"),
        MAGNET_RANGE = need(pkLocals, "MAGNET_RANGE", "Pickup"),
        MAGNET_SPEED = need(pkLocals, "MAGNET_SPEED", "Pickup"),
        PICKUP_RANGE = need(pkLocals, "PICKUP_RANGE", "Pickup"),
        MAX_ACTIVE   = need(pkLocals, "MAX_ACTIVE",   "Pickup"),
    }))
    put(consts, "composition", scalarMap({
        FIRST_WAVE = need(wcLocals, "FIRST_WAVE", "WaveComposition"),
        CHANCE     = need(wcLocals, "CHANCE",     "WaveComposition"),
    }))
    -- How every spawn scales with the wave, and the boss-only compounding.
    -- All WaveManager file-locals read by :_scaleEnemy.
    put(consts, "scaling", scalarMap({
        HEALTH_SCALE       = need(wmLocals, "HEALTH_SCALE",       "WaveManager"),
        DAMAGE_SCALE       = need(wmLocals, "DAMAGE_SCALE",       "WaveManager"),
        ORB_DAMAGE_SCALE   = need(wmLocals, "ORB_DAMAGE_SCALE",   "WaveManager"),
        SPEED_BASE         = need(wmLocals, "SPEED_BASE",         "WaveManager"),
        SPEED_SCALE        = need(wmLocals, "SPEED_SCALE",        "WaveManager"),
        SPEED_RAMP_MAX     = need(wmLocals, "SPEED_RAMP_MAX",     "WaveManager"),
        BOSS_SPEED_SCALE   = need(wmLocals, "BOSS_SPEED_SCALE",   "WaveManager"),
        BOSS_HEALTH_GROWTH = need(wmLocals, "BOSS_HEALTH_GROWTH", "WaveManager"),
        BOSS_DAMAGE_GROWTH = need(wmLocals, "BOSS_DAMAGE_GROWTH", "WaveManager"),
        BOSS_EVERY         = need(wmLocals, "BOSS_EVERY",         "WaveManager"),
        BOSS_HEALTH_MULT   = need(wmLocals, "BOSS_HEALTH_MULT",   "WaveManager"),
        BOSS_DAMAGE_MULT   = need(wmLocals, "BOSS_DAMAGE_MULT",   "WaveManager"),
        BOSS_WAVE_COUNT    = need(wmLocals, "BOSS_WAVE_COUNT",    "WaveManager"),
        BOSS_WAVE_ALIVE    = need(wmLocals, "BOSS_WAVE_ALIVE",    "WaveManager"),
    }))


    -- ── Families, curses, the Essence Shop ──────────────────────────────────
    -- Each family's three shop boosts (FamilyBoons.lua), in the shop's order,
    -- with the game's own names and descriptions, so the page cannot drift
    -- from the shelf.
    local FamilyBoons = require("Utilities/systems/cards/FamilyBoons")
    -- The family traits: three tiers per family, each named
    -- and described by the game. Older checkouts have no FamilyTraits.
    local okT, FamilyTraits = pcall(require, "Utilities/systems/cards/FamilyTraits")
    if not okT then FamilyTraits = nil end
    local fams = arr({})
    for _, d in ipairs(Families.DEFS or {}) do
        local col = d.color or {}
        local bs = arr({})
        for k = 1, FamilyBoons.MAX do
            local b = FamilyBoons.boost(d.id, k)
            bs[#bs + 1] = obj("n", b.name, "d", b.desc)
        end
        local ts = arr({})
        if FamilyTraits then
            for t = 1, 3 do
                ts[#ts + 1] = obj("n", FamilyTraits.name(d.id, t), "d", FamilyTraits.describe(d.id, t),
                                  "at", (FamilyTraits.steps and FamilyTraits.steps(d.id) or FamilyTraits.TIERS)[t])
            end
        end
        fams[#fams + 1] = obj("id", d.id, "n", d.name, "adj", d.adj, "noun", d.noun,
                              "d", d.blurb,
                              "col", arr({ col[1] or 1, col[2] or 1, col[3] or 1 }),
                              "boosts", bs, "traits", ts,
                              -- The opening card picked with the family on the menu: one of these.
                              "start", arr(UpgradeManager.starterPool and UpgradeManager.starterPool(d.id) or {}))
    end
    put(consts, "family", scalarMap({ PULL = need(Families, "PULL", "Families"), CAP = need(Families, "CAP", "Families"),
                                       HOME = need(Families, "HOME", "Families"), SET = need(Families, "SET", "Families"),
                                       SET_PULL = need(Families, "SET_PULL", "Families") }))

    local curses = arr({})
    for _, c in ipairs(Curses.DEFS or {}) do
        curses[#curses + 1] = obj("id", c.id, "n", c.name, "d", c.text)
    end

    -- Shop prices are units x the size of the wave just cleared, so the dump
    -- carries both halves and the page multiplies: the wave sizes come from
    -- WaveManager's own formula rather than a retyped copy of it.
    local shopWaves = arr({})
    for w = Shop.EVERY, Shop.EVERY * 8, Shop.EVERY do
        shopWaves[#shopWaves + 1] = obj("wave", w, "unit", Shop.unit and Shop.unit(w)
                                        or WaveManager._enemyCountForWave(w))
    end
    local trans = arr({})
    for _, r in ipairs({ "common", "uncommon", "rare", "epic" }) do
        local t = (Shop.TRANSMUTE or {})[r]
        if t then trans[#trans + 1] = obj("from", r, "need", t.need, "into", t.into) end
    end
    local Essence = require("Utilities/systems/economy/Essence")
    local ESS = obj("eliteRolls", Essence.ELITE_ROLLS, "boss", arr({ Essence.BOSS[1], Essence.BOSS[2] }),
                    "cards", scalarMap(UpgradeManager.ESSENCE_CARDS or {}))
    put(consts, "shop", obj(
        "every", Shop.EVERY,
        "restockUnits", need(shLocals, "RESTOCK_UNITS", "Shop"),
        "restockStep", need(shLocals, "RESTOCK_STEP", "Shop"),
        "boostUnits", arr({ unpack(Shop.BOOST_UNITS or {}) }),
        "packUnits", Shop.PACK_UNITS,
        "recombUnits", Shop.RECOMB_UNITS,
        "recombChance", Shop.RECOMB_CHANCE,
        "waves", shopWaves,
        "transmute", trans,
        "essence", ESS))

    -- ── Companions ───────────────────────────────────────────────────────────
    -- A pet's numbers live in its constructor (self.stats) and its file locals,
    -- nowhere else. Each pet is built for real here, with a stub standing in for
    -- Animation so no sprite has to load; the locals the page prints go through
    -- need(), so a rename breaks the dump rather than blanking a number.
    local PET_FILES = {
        { "OwlCompanion",   "Owl",   { "BOSS_STUN" } },
        { "SpiderCompanion", "Spider", { "CHASE", "BOSS_SLOW" } },
        { "DemonCompanion", "Demon", { "CHASE_RANGE", "CLEAVE_RADIUS", "CLEAVE_MULT" } },
        { "AngelCompanion", "Angel", {} },
        { "GoatCompanion",  "Goat",  { "GUARD", "SPLASH", "SPLASH_MULT", "DASH_SPEED" } },
    }
    local ANIM = "Utilities/core/Animation"
    local realAnim = cache[ANIM]
    cache[ANIM] = { new = function()
        return setmetatable({}, { __index = function() return function() end end })
    end }
    local hadObjects = PhysicalObjects
    PhysicalObjects = {}            -- BaseObject.new registers into it
    local pets = obj()
    for _, p in ipairs(PET_FILES) do
        local card, file, wanted = p[1], p[2], p[3]
        local chunk, why = loadfile(ROOT .. "Objects/Entities/Pets/" .. file .. ".lua")
        local ok, mod = false, why
        if chunk then ok, mod = pcall(chunk) end
        local built, inst = false, nil
        if ok and type(mod) == "table" and mod.new then built, inst = pcall(mod.new, 0) end
        if not (built and type(inst) == "table" and inst.stats) then
            REQUIRED_MISSING[#REQUIRED_MISSING + 1] = "pet " .. file .. " (" .. tostring(inst or mod) .. ")"
            say("!! could not build pet " .. file .. ": " .. tostring(inst or mod))
        else
            local L = fileLocals(mod)
            local c = obj()
            for _, name in ipairs(wanted) do put(c, name, need(L, name, file)) end
            put(pets, card, obj("file", file, "stats", scalarMap(inst.stats), "consts", c))
        end
    end
    cache[ANIM] = realAnim
    PhysicalObjects = hadObjects

    -- ── Co-op ────────────────────────────────────────────────────────────────
    -- The party's size and how it scales a wave, the revive shrine's numbers
    -- (its task at a few waves), the seat colours and the port.
    local Seats  = require("Utilities/net/Seats")
    local Shrine = require("Objects/Shrine")
    local NetMod = require("Utilities/net/Net")
    local tasks, colors = {}, {}
    for _, w in ipairs({ 1, 5, 10, 20, 30 }) do
        tasks[#tasks + 1] = obj("wave", w, "kills", Shrine.killsFor(w), "hold", Shrine.holdFor(w))
    end
    for _, c in ipairs(Seats.COLORS) do
        colors[#colors + 1] = obj("n", c.name, "rgb", arr({ c.rgb[1], c.rgb[2], c.rgb[3] }))
    end
    local T = Shrine.TUNING
    local coop = obj("max", NetMod.MAX, "extraEnemies", Seats.EXTRA_ENEMIES, "extraHealth", Seats.EXTRA_HEALTH,
                     "essence", Seats.ESSENCE,
                     "port", NetMod.PORT, "radius", T.radius, "distMin", T.distMin, "distMax", T.distMax,
                     "reviveHealth", T.reviveHealth, "reviveGuard", T.reviveGuard, "vigilDrain", T.vigilDrain,
                     "tasks", arr(tasks), "colors", arr(colors))

    -- ── Places and Runes ─────────────────────────────────────────────────────
    local PlacesMod, places = require("Utilities/systems/maps/Places"), arr({})
    for _, p in ipairs(PlacesMod.DEFS) do
        places[#places + 1] = obj("id", p.id, "n", p.name, "d", p.blurb, "opens", p.opensText, "roster", arr(p.roster),
                                    "boss", p.boss)
        for _, k in ipairs(p.roster) do assert(EnemyTypes[k], k) end
    end
    put(consts, "ground", obj("lavaHurt", need(PlacesMod, "LAVA_HURT", "Places"), "lavaEvery", need(PlacesMod, "LAVA_EVERY", "Places"),
                              "spikeHurt", need(PlacesMod, "SPIKE_HURT", "Places"), "bounce", need(PlacesMod, "BOUNCE", "Places"),
                              "spikeBeat", PlacesMod.SPIKE_DOWN + PlacesMod.SPIKE_WARN + PlacesMod.SPIKE_UP, "spikeWarn", PlacesMod.SPIKE_WARN,
                              "acidPace", PlacesMod.ACID_PACE, "acidGrace", PlacesMod.ACID_GRACE, "acidHurt", PlacesMod.ACID_HURT, "acidEvery", PlacesMod.ACID_EVERY))
    -- the book on the main menu
    local story = arr({})
    for _, p in ipairs(require("Utilities/ui/Book").PAGES) do story[#story + 1] = obj("n", p.title, "d", p.text, "riddle", p.riddle, "god", p.god) end
    -- Each place's own event: its tuning is the capitals on its row.
    local PE, events = require("Utilities/systems/maps/PlaceEvents"), arr({})
    for _, d in ipairs(PE.DEFS) do
        local t = {}
        for k, v in pairs(d) do if type(k) == "string" and k:match("^[A-Z_]+$") and type(v) == "number" then t[k] = v end end
        events[#events + 1] = obj("id", d.id, "place", d.place, "n", d.name, "d", d.desc, "score", d.scoreMult, "t", scalarMap(t),
                                  "burn", d.BURN and arr({ d.BURN[1], d.BURN[2] }) or nil)
    end
    put(consts, "eventEvery", need(PE, "EVERY", "PlaceEvents"))
    local Obst = require("Objects/Obstacles/Obstacle")
    put(consts, "chest", obj("units", need(Obst, "CHEST_UNITS", "Obstacle"), "least", need(Obst, "CHEST_LEAST", "Obstacle")))
    local RunesMod, packs, rcurses = require("Utilities/systems/economy/Runes"), arr({}), arr({})
    for _, p in ipairs(RunesMod.PACKS) do
        local cards = arr({})
        for _, c in ipairs(p.cards) do cards[#cards + 1] = UpgradeList[c].name end
        packs[#packs + 1] = obj("n", p.name, "fam", p.family, "cost", p.cost, "cards", cards)
    end
    for _, c in ipairs(RunesMod.CURSES) do rcurses[#rcurses + 1] = obj("n", c.name, "d", c.text, "bonus", c.bonus) end
    local runes = obj("base", RunesMod.BASE, "wave", RunesMod.PER_WAVE, "boss", RunesMod.PER_BOSS, "best", RunesMod.NEW_BEST,
                      "ability", RunesMod.ABILITY_COST, "color", RunesMod.COLOR_COST, "curse", RunesMod.CURSE_COST,
                      "packs", packs, "curses", rcurses)
    local relics = arr({})
    for _, r in ipairs(require("Utilities/systems/progress/Relics").DEFS) do relics[#relics + 1] = obj("n", r.name, "d", r.text, "boss", r.boss) end

    -- ── The shop's looks, cheapest first, a boss's gift last ─────────────────
    local function looks(list)
        for i, l in ipairs(list) do l.i = i end
        table.sort(list, function(a, b)
            local ca, cb = a.beat and math.huge or a.cost, b.beat and math.huge or b.cost
            if ca ~= cb then return ca < cb end
            return a.i < b.i
        end)
        local out = arr({})
        for _, l in ipairs(list) do out[#out + 1] = obj("id", l.id, "n", l.n, "d", l.d, "cost", l.cost, "beat", l.beat) end
        return out
    end
    local wiz, orbs = {}, {}
    for _, s in ipairs(Seats.SKINS) do
        wiz[#wiz + 1] = { id = s.id, n = s.name, d = s.text, beat = s.beat, cost = s.cost }
    end
    for _, b in ipairs(Seats.BALLS) do
        orbs[#orbs + 1] = { id = b.id, n = b.name, d = b.text, beat = b.beat, cost = b.cost }
    end
    local skins = obj("robe", need(RunesMod, "COLOR_COST", "Runes"), "dye", need(RunesMod, "ORB_COST", "Runes"),
                      "wizard", looks(wiz), "orb", looks(orbs))

    -- ── Out ──────────────────────────────────────────────────────────────────
    local root = obj("upgrades", ups, "achievements", achs,
                     "abilities", abis, "modifiers", mods, "enemies", ens,
                     "compositions", comps,
                     "difficulties", diffs, "families", fams, "curses", curses,
                     "consts", consts, "pets", pets, "coop", coop, "places", places, "story", story, "runes", runes, "relics", relics, "events", events, "skins", skins)

    local fh = assert(io.open(OUT, "wb"))
    fh:write(enc(root))
    fh:close()
    say(string.format("wrote %s", OUT))
    say(string.format("%d upgrades, %d achievements, %d abilities, %d modifiers, " ..
        "%d enemies, %d compositions, %d difficulties",
        #ups, #achs, #abis, #mods, #ens, #comps, #diffs))
    if #REQUIRED_MISSING > 0 then
        say("MISSING " .. #REQUIRED_MISSING .. ": " .. table.concat(REQUIRED_MISSING, ", "))
    end
end

function love.load()
    local ok, err = xpcall(build, debug.traceback)
    if not ok then say("ERROR:\n" .. tostring(err)) end
    LOG:close()
    love.event.quit(#REQUIRED_MISSING > 0 and 1 or 0)
end

function love.draw() end
