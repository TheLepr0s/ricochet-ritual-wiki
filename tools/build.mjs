// tools/build.mjs
//
// Generate docs/ — the GitHub Pages wiki — from tools/data.json plus the
// prose in content.mjs.
//
//   node tools/build.mjs
//
// data.json is written by dump_main.lua straight off the working tree, so
// regenerating after a balance change is two commands and the page cannot
// drift from the game. See README.md.

import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as C from "./content.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const DOCS = join(ROOT, "docs");

const D = JSON.parse(readFileSync(join(HERE, "data.json"), "utf8"));

/* ── Helpers ─────────────────────────────────────────────────────────── */
const esc = (s) =>
  String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// An id that is stable across rebuilds and safe in a URL fragment, so a link
// someone shared six months ago still lands on the same row.
// "DreadSovereign" as "Dread Sovereign".
const spaced = (k) => k.replace(/([a-z])([A-Z])/g, "$1 $2");
const slug = (s) =>
  String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const pct = (v, base = 1) => {
  if (v == null) return null;
  const n = Math.round((v - base) * 100);
  return (n > 0 ? "+" : "") + n + "%";
};

const RARITY_ORDER = ["common", "uncommon", "rare", "epic", "legendary"];
const NAME_BY_KEY = Object.fromEntries(D.upgrades.map((u) => [u.k, u.n]));

// ── Companions: their numbers, read from the game (D.pets) ──
// Pet stats are not on the card, so these lines are generated from each pet's
// constructor and file locals. Distances in metres (50 px = 1 m), like the cards.
const metres = (px) => String(Math.round((px / 50) * 10) / 10);
const share = (f) => `${Math.round(f * 100)}%`;
const PET_LINE = {
  OwlCompanion: (s, c) =>
    `You walk ${share(s.speed)} faster while it is with you. Every ${s.cooldown}s it screams once something is near, and everything within ${metres(s.range)} m of you is stunned for ${s.stun}s, a boss for ${c.BOSS_STUN}s. It deals no damage.`,
  DemonCompanion: (s, c) =>
    `${s.damage} claw damage at wave 1 every ${s.attack_cooldown}s, on enemies within ${metres(c.CHASE_RANGE)} m of you; every swipe rakes everything within ${metres(c.CLEAVE_RADIUS)} m of its target for ${share(c.CLEAVE_MULT)} and curses it: ×${s.curse_mult} damage taken for ${s.curse_duration}s.`,
  AngelCompanion: (s, c) =>
    `A halo every ${s.cooldown}s or so, on enemies within ${metres(c.RANGE)} m of you, worn for ${s.halo_duration}s. Each calls down a beam of ${s.damage} at wave 1 as it goes on and again every ${s.beat}s, and a haloed enemy hits you ${share(1 - s.humble)} softer.`,
  PupCompanion: (s, c) =>
    `A bite of ${s.damage} at wave 1 every ${s.cooldown}s, on enemies within ${metres(c.CHASE)} m of you. A bitten enemy keeps ${share(s.slow_mult)} of its speed for ${s.slow}s, a boss ${share(c.BOSS_SLOW)}. It runs at ${share(c.SPEED)} of your own speed.`,
  GoatCompanion: (s, c) =>
    `A ram of ${s.damage} at wave 1 every ${s.cooldown}s on whatever comes within ${metres(c.GUARD)} m of you; everything within ${metres(c.SPLASH)} m of the target takes ${share(c.SPLASH_MULT)}. It charges at ${metres(c.DASH_SPEED)} m/s, trots at ${metres(c.TROT_SPEED)} m/s, and between rams ambles at ${metres(c.WANDER_SPEED)} m/s, ${metres(c.WANDER_MIN)}–${metres(c.WANDER_MAX)} m from you.`,
};
function petLine(k) {
  const p = (D.pets || {})[k];
  const f = PET_LINE[k];
  if (!p || !f) return "";
  return `<div class="tot" data-pet="${esc(k)}"><b>Now:</b> ${esc(f(p.stats, p.consts))}${p.stats.damage ? " Damage grows with the waves." : ""}</div>`;
}
const ENEMY_BY_KEY = Object.fromEntries(D.enemies.map((e) => [e.k, e]));
const FAMILY_BY_ID = Object.fromEntries((D.families || []).map((f) => [f.id, f]));
// A family colour, as CSS.
const rgb = (c) => `rgb(${(c || [1, 1, 1]).map((v) => Math.round(v * 255)).join(",")})`;

// Everything a reader might type, lowercased, per row.
const hay = (...parts) => esc(parts.filter(Boolean).join(" ").toLowerCase());

/* ── Search index ────────────────────────────────────────────────────── */
const INDEX = [];
const idx = (n, section, page, anchor, key, extra) =>
  INDEX.push({ n, s: section, u: `${page}#${anchor}`, k: key || "", h: [n, key, extra].filter(Boolean).join(" ").toLowerCase() });

/* ── Page shell ──────────────────────────────────────────────────────── */
// `nav`: the sidebar entry to mark as current, when the page is not in the
// sidebar itself (a family's page marks Families).
function page({ file, title, lead, toc = [], body, wide = false, nav: navFile, head = "" }) {
  const nav = C.NAV.map(
    (n) =>
      `<a href="${n.file}"${n.file === (navFile || file) ? ' aria-current="page"' : ""}><em>${n.icon}</em>${esc(n.label)}</a>`
  ).join("\n        ");

  const tocHtml = toc.length
    ? `<div class="side-head">On this page</div>
        <div class="toc">${toc.map((t) => `<a href="#${t.id}">${esc(t.label)}</a>`).join("")}</div>`
    : "";

  return `<!DOCTYPE html>
<html lang="en" data-page="${slug(file)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · ${esc(C.SITE.title)}</title>
<meta name="description" content="${esc(lead)}">
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><text y='26' font-size='26'>&#128302;</text></svg>">
<link rel="stylesheet" href="assets/wiki.css">${head}
<script>
/* Applied before first paint so the page never flashes the wrong scheme. */
try { var t = localStorage.getItem("rr-theme"); if (t) document.documentElement.setAttribute("data-theme", t); } catch (e) {}
</script>
</head>
<body data-page="${slug(file)}">

<header class="topbar">
  <button class="menu-btn" id="menu-btn" aria-label="Menu">☰</button>
  <a class="brand" href="index.html"><b>${esc(C.SITE.title)}</b><span>wiki</span></a>
  <div class="search-wrap">
    <input id="site-search" type="search" placeholder="Search everything…  ( / )" autocomplete="off" aria-label="Search the wiki">
    <div id="search-results" role="listbox"></div>
  </div>
  <button class="theme-btn" id="theme-btn" aria-label="Toggle colour scheme">◐</button>
</header>

<div class="shell">
  <aside class="sidebar" id="sidebar">
    <nav>
        ${nav}
    </nav>
    ${tocHtml}
  </aside>

  <main>
    <div class="page-head" id="top">
      <h1>${esc(title)}</h1>
      <p>${lead}</p>
    </div>
${body}
    <footer>
      Generated by <code>Tools/wiki/build.mjs</code> from the game's own definition tables. Every
      number on this page is dumped out of the source — nothing here is typed by hand twice.
      The game's repository is private; this site is published from a separate public one.
      <br>
      <a href="${C.SITE.repo}">${esc(C.SITE.repoLabel || "This site on GitHub")}</a> ·
      <a href="index.html">Wiki home</a>
    </footer>
  </main>
</div>

<script src="assets/search.js"></script>
<script src="assets/wiki.js"></script>
</body>
</html>
`;
}

/* A search box + chip row + hit counter, for the list pages. */
function toolbar(placeholder, chips = []) {
  return `<div class="toolbar">
      <input class="filter" id="page-filter" type="search" placeholder="${esc(placeholder)}" autocomplete="off" aria-label="Filter this page">
      <div id="page-chips">${chips
        .map((c) => `<button type="button" class="chip" data-attr="${c.attr}" aria-pressed="false">${esc(c.label)}</button>`)
        .join("")}</div>
      <span class="hits" id="page-hits"></span>
    </div>`;
}
const EMPTY = `<div class="empty" id="page-empty" hidden>Nothing matches the current filters.</div>`;

/* ═══════════════════════════════════════════════════════════════════════
   Home
   ═══════════════════════════════════════════════════════════════════ */
function homePage() {
  const counts = [
    [D.enemies.length, "enemies"],
    [D.upgrades.length, "cards"],
    [D.abilities.length, "abilities"],
    [D.modifiers.length, "modifiers"],
    [D.compositions.length, "special waves"],
    [D.achievements.length, "achievements"],
    [D.consts.bossRotation.length, "bosses"],
  ];

  const tiles = C.NAV.filter((n) => n.file !== "index.html")
    .map((n) => {
      const blurb = {
        "guide.html": "Controls, the run loop, and what the orb actually does.",
        "coop.html": `Up to ${D.coop.max} wizards: party links, how a party scales the waves, and the revive shrines.`,
        "bestiary.html": "Every enemy, what drives it, and when it starts appearing.",
        "bosses.html": "Every place's boss, attack by attack.",
        "families.html": "The twelve families: the one you start with, their traits, and every card in each.",
        "builds.html": "Build names, curses, and the Essence Shop.",
        "cards.html": `All ${D.upgrades.length} upgrade cards, with stack caps, prerequisites and exclusions.`,
        "abilities.html": "The twelve F-key abilities, and how they measured against each other.",
        "waves.html": "Difficulty, modifiers, special waves, elites and the boss rotation.",
        "achievements.html": `All ${D.achievements.length}, including the hidden ones.`,
        "systems.html": "Damage, drops, score and sound — how the machinery fits together.",
      }[n.file];
      return `<a class="tile" href="${n.file}"><b>${n.icon} ${esc(n.label)}</b><span>${esc(blurb)}</span></a>`;
    })
    .join("\n      ");

  const loop = C.LOOP.map((l) => `<h3>${esc(l.h)}</h3>\n    <p>${l.p}</p>`).join("\n    ");

  const body = `    <div class="counts">
      ${counts.map(([n, l]) => `<div class="count"><b>${n}</b><span>${esc(l)}</span></div>`).join("\n      ")}
    </div>

    <div class="tiles">
      ${tiles}
    </div>

    <h2 id="what">What the game is</h2>
    ${loop}

    <div class="note">
      <b>This wiki is generated, not written.</b> Every stat, cost, cooldown, weight, cap and
      prerequisite on these pages is dumped out of the game's own definition tables by a script in
      the repository. The prose around them is hand-written; the numbers never are. If a number
      here is wrong, the game is wrong.
    </div>

    <h2 id="glossary">Glossary</h2>
    <table>
      <thead><tr><th>Term</th><th>Meaning</th></tr></thead>
      <tbody>
        ${C.GLOSSARY.map((g) => `<tr><td>${esc(g.t)}</td><td>${esc(g.d)}</td></tr>`).join("\n        ")}
      </tbody>
    </table>`;

  return page({
    file: "index.html",
    title: "Ricochet Ritual",
    lead: esc(C.SITE.tagline) + " You get one orb. Everything else is a consequence of that.",
    toc: [
      { id: "what", label: "What the game is" },
      { id: "glossary", label: "Glossary" },
    ],
    body,
  });
}

/* ═══════════════════════════════════════════════════════════════════════
   How to play
   ═══════════════════════════════════════════════════════════════════ */
function guidePage() {
  const u = D.consts.upgrade;
  const p = D.consts.pickup;

  const controls = C.CONTROLS.map(
    (c) =>
      `<tr><td><code>${esc(c.key)}</code></td><td>${esc(c.act)}</td><td>${esc(c.note || "")}</td></tr>`
  ).join("\n        ");

  const diffs = D.difficulties
    .map((d) => {
      const cells = [
        ["enemy health", pct(d.healthMult)],
        ["enemy damage", pct(d.damageMult)],
        ["enemy speed", pct(d.speedMult)],
        ["boss health, on top", d.bossHealthMult != null ? pct(d.bossHealthMult) : null],
        ["scaling rate", pct(d.rampMult)],
        ["spawn interval", pct(d.spawnIntervalMult)],
        ["concurrent cap", pct(d.maxAliveMult)],
      ]
        .filter(([, v]) => v && v !== "+0%")
        .map(([l, v]) => `<div class="per">${esc(l)} <span class="tot">${v}</span></div>`)
        .join("");
      return `<div class="row" id="diff-${slug(d.id)}" style="--stripe:var(--${
        d.id === "easy" ? "uncommon" : d.id === "hard" ? "warn" : d.id === "nightmare" ? "epic" : "rare"
      })" data-hay="${hay(d.id, d.n, d.d, d.tag)}">
        <div class="r-name" data-anchor><span>${esc(d.n)}</span><span class="r-key">${esc(d.id)}</span></div>
        <div class="r-desc"><div>${esc(d.d)}</div><div class="tot">${esc(d.tag)}</div></div>
        <div class="r-meta">${cells}
          <div class="dep">heals ${Math.round(d.healFrac * 100)}%${
        d.healFlat ? ` + ${d.healFlat}` : ""
      } of max health between waves</div>
          <div class="dep">${d.rerolls} rerolls · ${d.banishes} banishes</div>${
        d.dropMult != null ? `\n          <div class="dep">hearts ×${d.dropMult}</div>` : ""
      }${d.priceMult ? `\n          <div class="dep">shop prices ×${d.priceMult}</div>` : ""}${d.bossEvery ? `\n          <div class="dep">a boss every ${d.bossEvery}th wave</div>` : ""}${
        d.rarityMult
          ? `\n          <div class="dep">odds: ${RARITY_ORDER.map((r) => `${r} ×${d.rarityMult[r]}`).join(", ")}</div>`
          : ""
      }
        </div>
      </div>`;
    })
    .join("\n      ");

  for (const q of D.places) idx(q.n, "Place", "guide.html", `place-${slug(q.id)}`, q.id, q.d);
  for (const v of D.events) idx(v.n, "Place event", "guide.html", `event-${slug(v.id)}`, v.id, v.d);
  idx("Skins", "System", "guide.html", "skins", "skins shop wizard orb looks", "Every wizard and orb skin and what it costs.");
  idx("Runes and the Ritual Circle", "System", "guide.html", "runes", "runes", "What a finished run pays, and what it buys.");
  for (const d of D.difficulties) idx(d.n, "Difficulty", "guide.html", `diff-${slug(d.id)}`, d.id, d.d);

  const body = `    <h2 id="controls">Controls</h2>
    <table>
      <thead><tr><th>Input</th><th>Does</th><th></th></tr></thead>
      <tbody>
        ${controls}
      </tbody>
    </table>

    <h2 id="loop">The run</h2>
    ${C.LOOP.map((l) => `<h3>${esc(l.h)}</h3>\n    <p>${l.p}</p>`).join("\n    ")}

    <h2 id="upgrades">The upgrade screen</h2>
    <p>
      Clearing a wave opens it. You are dealt three cards and take <b>one</b>.
      <a href="abilities.html">Utility abilities</a> are never in it: you pick one in the
      <a href="#runes">Ritual Circle</a> before the run. After every
      <b>${D.consts.shop.every}th</b> wave the
      <a href="builds.html#shop">Essence Shop</a> opens once you have chosen. Which cards you are dealt leans toward the
      <a href="families.html">families</a> you already own, and a legendary bought in the shop carries a curse.
    </p>
    <p>
      <b>Rerolls</b> redraw the screen; <b>banishes</b> remove a card from the pool for the rest of
      the run. Both accumulate on a timer rather than being spent currency: you gain a reroll every
      <b>${u.REROLL_EVERY_WAVES}</b> waves and a banish every <b>${u.BANISH_EVERY_WAVES}</b>,
      capped at <b>${u.REROLL_CAP}</b> and <b>${u.BANISH_CAP}</b>. A bad screen late in a run is
      therefore a much smaller disaster than a bad screen early, which is the intent — the early
      screens are where a build is decided.
    </p>
    <p>
      Rarity is a draw weight, not a power ranking. A card is offered in proportion to it:
      ${RARITY_ORDER.map((r) => `<code>${r} ${D.consts.rarityWeight[r]}</code>`).join(" · ")}.
      Cards at their stack cap, cards whose prerequisite you do not own, and cards that conflict
      with something you already took are all removed from the draw rather than offered and
      wasted.
    </p>

    <h2 id="drops">Staying alive</h2>
    <p>
      Bodies drop hearts, and the chance depends on how badly you need one — it reads your health
      <b>fraction</b>, so the field stays clean while you are healthy and starts paying out when
      you are not.
    </p>
    <table>
      <thead><tr><th>When</th><th>Chance</th><th></th></tr></thead>
      <tbody>
        ${C.DROPS.map(
          (d) => `<tr><td>${esc(d.n)}</td><td><code>${esc(d.rate)}</code> ${esc(d.per)}</td><td>${esc(d.d)}</td></tr>`
        ).join("\n        ")}
      </tbody>
    </table>
    <p class="tot">
      A heart lives <b>${p.LIFETIME}s</b>, flashes for the last <b>${p.BLINK_AT}s</b>, drifts to
      you inside <b>${p.MAGNET_RANGE}px</b> at <b>${p.MAGNET_SPEED}px/s</b> and is collected at
      <b>${p.PICKUP_RANGE}px</b>. At most <b>${p.MAX_ACTIVE}</b> sit on the field at once, so a
      wipe in a big wave cannot carpet the ground.
    </p>
    <div class="note">${C.DROP_NOTE}</div>

    <h2 id="places">Places</h2>
    <p>
      A run happens in one of <b>${D.places.length}</b> places, picked after the difficulty. Each has its own boss, and
      beating it for the first time opens the next place. Each keeps its own best wave and score.
    </p>
    <table>
      <thead><tr><th>Place</th><th>What is different</th><th>Boss</th><th>Opens</th><th>Comes more often</th></tr></thead>
      <tbody>
        ${D.places.map((q) => `<tr id="place-${slug(q.id)}"><td>${esc(q.n)}</td><td>${esc(q.d)}${Object.entries(q.swap || {}).map(([a, b]) => ` ${esc(spaced(b))}s come instead of ${esc(spaced(a))}s.`).join("")}</td><td><a href="bosses.html#${slug(q.boss)}">${esc(spaced(q.boss))}</a></td><td>${esc(q.opens || "From the start.")}</td><td>${esc((q.favor || []).map((k) => spaced((q.swap || {})[k] || k)).join(", ") || "Everything alike")}</td></tr>`).join("\n        ")}
      </tbody>
    </table>
    <p class="tot">
      Lava takes ${D.consts.ground.lavaHurt} health every ${D.consts.ground.lavaEvery}s you stand in it, whether or not you were just hit, and drags at the orb while it
      rolls. The Dungeon's spikes come up through every grate at once, every ${+D.consts.ground.spikeBeat.toFixed(1)}s, for
      ${D.consts.ground.spikeHurt}; their tips show ${D.consts.ground.spikeWarn}s before. Both hurt walking enemies too, but not bosses or
      anything that floats. On ice, the faster you walk the further you slide. A ruin pillar with a glowing band throws
      the orb back ${Math.round((D.consts.ground.bounce - 1) * 100)}% faster than it hit. The Dungeon has chests about: an
      orb that hits one breaks it open for essence, at least ${D.consts.chest.least}, and more as the waves go on.
    </p>

    <h2 id="events">Place events</h2>
    <p>
      The forest leaves you alone. Every other place has one event of its own, for a whole wave: the first on wave
      <b>${D.consts.eventEvery}</b>, then every ${D.consts.eventEvery}th wave that is not a boss's. Nothing else twists that wave,
      and it is worth ×${D.events[0].score} score.
    </p>
    <table>
      <thead><tr><th>Event</th><th>Where</th><th>What happens</th></tr></thead>
      <tbody>
        ${D.events.map((v) => `<tr id="event-${slug(v.id)}"><td><b>${esc(v.n)}</b></td><td>${esc(D.places.find((q) => q.id === v.place).n)}</td><td>${C.PLACE_EVENT[v.id](v)}</td></tr>`).join("\n        ")}
      </tbody>
    </table>

    <h2 id="runes">Runes and the Ritual Circle</h2>
    <p>
      Every finished run pays Runes: ${D.runes.base} for playing, ${D.runes.wave} for each wave cleared, ${D.runes.boss} for each boss and
      ${D.runes.best} for a new best. The Ritual Circle opens between picking the place and picking the family, and spends them on more <b>choices</b>,
      never on a stronger wizard: packs of cards that join the pool, an ability to bring with you (${D.runes.ability}) and
      curses (${D.runes.curse}) that make runs harder for more Runes. <b>Today's run</b>, under PLAY, is the same place, family,
      map and cards for everyone that day, and only your first try is scored.
    </p>
    <table>
      <thead><tr><th>Card pack</th><th>Cards</th><th>Runes</th></tr></thead>
      <tbody>
        ${D.runes.packs.map((q) => `<tr><td>${esc(q.n)}</td><td>${q.cards.map(esc).join(", ")}</td><td>${q.cost}</td></tr>`).join("\n        ")}
      </tbody>
    </table>
    <table>
      <thead><tr><th>Curse</th><th>What it does</th><th>Runes</th></tr></thead>
      <tbody>
        ${D.runes.curses.map((q) => `<tr><td>${esc(q.n)}</td><td>${esc(q.d)}</td><td>+${Math.round(q.bonus * 100)}%</td></tr>`).join("\n        ")}
      </tbody>
    </table>

    <h2 id="skins">The shop: skins</h2>
    <p>
      The SHOP sign on the main menu sells looks for Runes, cheapest first: skins for the wizard and skins for the orb. They change how
      you look, never how strong you are. A plain robe colour is ${D.skins.robe} Runes and a plain orb colour ${D.skins.dye}. The two at the
      bottom are not for sale: a boss gives them the first time you beat it. Skins are for runs you play alone; in a party
      everyone picks a colour in the lobby.
    </p>
    ${["wizard", "orb"].map((w) => `<h3>${w === "wizard" ? "Wizard skins" : "Orb skins"}</h3>
    <table>
      <thead><tr><th>Skin</th><th></th><th>Runes</th></tr></thead>
      <tbody>
        ${D.skins[w].map((s) => `<tr><td>${esc(s.n)}</td><td>${esc(s.d)}</td><td>${s.beat ? `Beat the ${esc(spaced(s.beat))}` : s.cost}</td></tr>`).join("\n        ")}
      </tbody>
    </table>`).join("\n    ")}

    <h2 id="difficulty">Difficulty</h2>
    <p>
      Picked first at the start of a run, before the place and the starting family, and locked for its duration — changing the
      menu mid-run cannot rewrite what you are playing. Records store the difficulty alongside the
      score, because a HARD score and an EASY score are not the same number.
    </p>
    <div class="rows">
      ${diffs}
    </div>`;

  return page({
    file: "guide.html",
    title: "How to play",
    lead: "One orb, thrown and recalled. Everything below follows from that.",
    toc: [
      { id: "controls", label: "Controls" },
      { id: "loop", label: "The run" },
      { id: "upgrades", label: "The upgrade screen" },
      { id: "drops", label: "Staying alive" },
      { id: "places", label: "Places" },
      { id: "events", label: "Place events" },
      { id: "runes", label: "Runes" },
      { id: "skins", label: "The shop: skins" },
      { id: "difficulty", label: "Difficulty" },
    ],
    body,
  });
}

/* ═══════════════════════════════════════════════════════════════════════
   Bestiary
   ═══════════════════════════════════════════════════════════════════ */
function bestiaryPage() {
  const ordinary = D.enemies.filter((e) => !e.x.is_boss).sort((a, b) => (a.unlock ?? 99) - (b.unlock ?? 99) || a.k.localeCompare(b.k));
  const bosses = D.enemies.filter((e) => e.x.is_boss);

  // Which types share a sheet, so a recoloured variant can say so.
  const bySheet = {};
  for (const e of D.enemies) {
    if (!e.sheet) continue;
    (bySheet[e.sheet] ||= []).push(e.k);
  }

  function beast(e) {
    const ai = C.AI[e.ai] || { label: e.ai || "—", tone: "common", p: "" };
    const stats = [];
    stats.push(`<span class="stat">HP <b>${e.hp}</b></span>`);
    if (e.ess) stats.push(`<span class="stat">essence <b>${e.ess[0]}–${e.ess[1]}</b></span>`);
    stats.push(`<span class="stat">speed <b>${e.spd}</b></span>`);
    if (e.dmg) stats.push(`<span class="stat">damage <b>${e.dmg}</b></span>`);
    if (e.range) stats.push(`<span class="stat">range <b>${e.range}</b></span>`);
    if (e.br) stats.push(`<span class="stat">blast <b>${e.br}</b> for <b>${e.bd}</b></span>`);
    if (e.proj) stats.push(`<span class="stat">fires <b>${esc(e.proj)}</b></span>`);
    if (e.unlock) stats.push(`<span class="stat">from wave <b>${e.unlock}</b></span>`);
    if (e.weight) stats.push(`<span class="stat">weight <b>${e.weight}</b></span>`);
    if (e.cap) stats.push(`<span class="stat">max <b>${e.cap}</b> alive</span>`);
    stats.push(`<span class="stat">hitbox <b>${e.rx}×${e.ry}</b></span>`);

    // A shared sheet means one of these is the original and the rest are
    // recolours of it, so each side says which it is.
    const isRecolour = !!(e.hue || e.tint);
    const shares = (bySheet[e.sheet] || []).filter((k) => k !== e.k);
    const how = e.tint ? "a colour tint" : "a hue rotation";
    const shareLine = !shares.length
      ? ""
      : isRecolour
      ? `<p class="tot">A recolour of ${shares
          .filter((k) => !ENEMY_BY_KEY[k].hue && !ENEMY_BY_KEY[k].tint)
          .map((k) => `<a href="#${slug(k)}">${esc(k)}</a>`)
          .join(", ") || "the shared sheet"}'s art, told apart by ${how}.</p>`
      : `<p class="tot">The original art. ${shares
          .map((k) => `<a href="#${slug(k)}">${esc(k)}</a>`)
          .join(", ")} ${shares.length > 1 ? "are recolours" : "is a recolour"} of it.</p>`;

    const extra = C.ENEMY_EXTRA[e.k] ? `<p class="tot">${C.ENEMY_EXTRA[e.k]}</p>` : "";
    const bossLink = e.x.is_boss ? ` <a href="bosses.html#${slug(e.k)}" class="tot">full fight →</a>` : "";

    return `<div class="beast" id="${slug(e.k)}" style="--stripe:var(--${ai.tone})"
        data-hay="${hay(e.k, ai.label, C.ENEMY_NOTE[e.k], e.proj, "wave " + e.unlock)}"
        data-boss="${e.x.is_boss ? 1 : 0}" data-ranged="${e.range >= 200 ? 1 : 0}"
        data-variant="${isRecolour ? 1 : 0}">
        <div class="portrait"><img src="assets/img/${esc(e.k)}.png" alt="${esc(e.k)}" loading="lazy" width="82"></div>
        <div class="beast-body">
          <div class="beast-head" data-anchor>
            <h3>${esc(e.x.boss_name || e.k)}</h3>
            <span class="badge">${esc(ai.label)}</span>
            ${e.x.boss_name ? `<span class="badge plain">${esc(e.k)}</span>` : ""}
            ${bossLink}
          </div>
          <p>${esc(C.ENEMY_NOTE[e.k] || "")}</p>
          <div class="statline">${stats.join("")}</div>
          ${shareLine}${extra}
        </div>
      </div>`;
  }

  for (const e of D.enemies) {
    idx(e.x.boss_name || e.k, "Bestiary", "bestiary.html", slug(e.k), e.k, C.ENEMY_NOTE[e.k]);
  }

  const aiUsed = [...new Set(D.enemies.map((e) => e.ai))].filter((a) => C.AI[a]);
  const aiRows = aiUsed
    .map((a) => {
      const c = C.AI[a];
      const members = D.enemies.filter((e) => e.ai === a).map((e) => `<a href="#${slug(e.k)}">${esc(e.k)}</a>`);
      return `<div class="row" id="ai-${slug(a)}" style="--stripe:var(--${c.tone})" data-hay="${hay(a, c.label, c.p)}">
        <div class="r-name" data-anchor><span>${esc(c.label)}</span><span class="r-key">${esc(a)}</span></div>
        <div class="r-desc">${c.p}</div>
        <div class="r-meta"><div class="per">${members.join(", ")}</div></div>
      </div>`;
    })
    .join("\n      ");

  // Two classes share the label "Boss", so index them by module name.
  for (const a of aiUsed) {
    const dup = aiUsed.filter((x) => C.AI[x].label === C.AI[a].label).length > 1;
    idx(dup ? `${C.AI[a].label} AI (${a})` : `${C.AI[a].label} AI`,
        "Behaviour", "bestiary.html", `ai-${slug(a)}`, a, C.AI[a].p);
  }

  const body = `    ${toolbar("Filter enemies…", [
      { attr: "boss", label: "bosses" },
      { attr: "ranged", label: "ranged" },
      { attr: "variant", label: "recolours" },
    ])}

    <h2 id="roster">The roster</h2>
    <p>
      Ordered by the wave they start appearing on. <b>Weight</b> is how often a type is drawn once
      it has unlocked, relative to everything else eligible — the behaviour enemies are deliberately
      rare, because a wave that is half Frogs is not six times as interesting as a wave with one
      in it.
    </p>
    <div class="rows">
      ${ordinary.map(beast).join("\n      ")}
    </div>

    <h2 id="bosses">Bosses</h2>
    <p>Exempt from wave modifiers' health multipliers, and never elite. <a href="bosses.html">The fights in full →</a></p>
    <div class="rows">
      ${bosses.map(beast).join("\n      ")}
    </div>

    <h2 id="behaviour">Behaviour classes</h2>
    <p>
      What actually drives each type. Several enemies share a class and differ only in their stat
      block — a Nosferatu is a Vampire with different numbers — and that is the cheap half of the
      roster. The rest have their own code.
    </p>
    <div class="rows">
      ${aiRows}
    </div>
    ${EMPTY}`;

  return page({
    file: "bestiary.html",
    title: "Bestiary",
    lead: `All ${D.enemies.length} enemy types, with the AI that drives each one. Portraits are rendered through the game's own recolour shader, so a variant looks here exactly as it does in play.`,
    toc: [
      { id: "roster", label: "The roster" },
      { id: "bosses", label: "Bosses" },
      { id: "behaviour", label: "Behaviour classes" },
    ],
    body,
  });
}

/* ═══════════════════════════════════════════════════════════════════════
   Bosses
   ═══════════════════════════════════════════════════════════════════ */
function bossesPage() {
  const rot = D.consts.bossRotation;
  // Then the bosses no place has.
  const all = rot.concat(Object.keys(C.BOSSES).filter((k) => !rot.includes(k)));

  const sections = all
    .map((key, i) => {
      const e = ENEMY_BY_KEY[key];
      const b = C.BOSSES[key];
      if (!e || !b) return "";
      idx(e.x.boss_name || key, "Bosses", "bosses.html", slug(key), key, b.lead);
      const stats = [
        `<span class="stat">base HP <b>${e.hp}</b></span>`,
        e.ess ? `<span class="stat">essence <b>${e.ess[0]}–${e.ess[1]}</b></span>` : "",
        `<span class="stat">speed <b>${e.spd}</b></span>`,
        `<span class="stat">contact <b>${e.dmg}</b></span>`,
        `<span class="stat">hitbox <b>${e.rx}×${e.ry}</b></span>`,
        `<span class="stat">scale <b>×${e.scale}</b></span>`,
      ].join("");
      return `    <h2 id="${slug(key)}">${esc(e.x.boss_name || key)}</h2>
    <div class="beast" style="--stripe:var(--legendary)">
      <div class="portrait"><img src="assets/img/${esc(key)}.png" alt="${esc(key)}" loading="lazy" width="82"></div>
      <div class="beast-body">
        <div class="beast-head">
          <h3>${esc(b.sub)}</h3>
          <span class="badge">${esc((C.AI[e.ai] || {}).label || "Boss")}</span>
        </div>
        <p>${b.lead}</p>
        <div class="statline">${stats}</div>
      </div>
    </div>
    <table>
      <thead><tr><th>Move</th><th>What it does</th></tr></thead>
      <tbody>
        ${b.moves.map((m) => `<tr><td>${esc(m.n)}</td><td>${m.d}</td></tr>`).join("\n        ")}
      </tbody>
    </table>
    <p>${b.close}</p>`;
    })
    .join("\n\n");

  const body = `    <div class="note">${C.BOSS_SHARED}</div>

    <h2 id="rotation">Who comes where</h2>
    <p>
      A boss arrives every tenth wave, and which one depends on the place:
    </p>
    <table>
      <thead><tr><th>Place</th><th>Boss</th><th></th></tr></thead>
      <tbody>
        ${rot
          .map((k, i) => {
            const e = ENEMY_BY_KEY[k];
            return `<tr><td>${esc(D.places[i].n)}</td><td><a href="#${slug(
              k
            )}">${esc(e?.x.boss_name || k)}</a></td><td>${esc(C.ENEMY_NOTE[k] || "")}</td></tr>`;
          })
          .join("\n        ")}
      </tbody>
    </table>

${sections}`;

  return page({
    file: "bosses.html",
    title: "Bosses",
    lead: "One boss for each place, equally strong, and each asking something different of you.",
    toc: [{ id: "rotation", label: "Who comes where" }].concat(
      all.map((k) => ({ id: slug(k), label: ENEMY_BY_KEY[k]?.x.boss_name || k }))
    ),
    body,
  });
}

/* ═══════════════════════════════════════════════════════════════════════
   Cards
   ═══════════════════════════════════════════════════════════════════ */
/* How every spawn scales with the wave. Read from WaveManager's own locals
   (consts.scaling), so the numbers here cannot drift from the game. */
function scalingPara() {
  const s = D.consts.scaling || {};
  const p = (x) => `+${Math.round(x * 1000) / 10}%`;
  const capWave = Math.round((s.SPEED_RAMP_MAX - 1) / s.SPEED_SCALE + 1);
  return `<p>
      <b>How enemies scale.</b> Each wave adds <b>${p(s.HEALTH_SCALE)}</b> health and
      <b>${p(s.DAMAGE_SCALE)}</b> damage to every spawn, of its wave-1 figures. Speed starts
      <b>${p(s.SPEED_BASE - 1)}</b> above an enemy's listed speed and adds
      <b>${p(s.SPEED_SCALE)}</b> a wave, stopping at <b>×${s.SPEED_RAMP_MAX}</b> of the ramp
      (wave ${capWave} on medium). The difficulty's scaling rate stretches all three ramps, and
      a wave's event multiplies on top: Blood Moon, Frenzy and The Hunt are the fast ones.
    </p>
    <p>
      <b>Your orb grows too.</b> Its damage adds <b>${p(s.ORB_DAMAGE_SCALE)}</b> of its base a
      wave (×${(1 + 9 * s.ORB_DAMAGE_SCALE).toFixed(2)} at wave 10,
      ×${(1 + 19 * s.ORB_DAMAGE_SCALE).toFixed(2)} at wave 20) on every difficulty, and so does
      everything that deals a share of it, such as Static Charge, Storm Front or Reckoning.
      Cards still have to carry the rest of the climb.
    </p>
    <p>
      <b>Bosses compound.</b> Every boss carries ×${s.BOSS_HEALTH_MULT} health and
      ×${s.BOSS_DAMAGE_MULT} damage, and the Nth boss of a run (wave ${s.BOSS_EVERY}×N) also gets
      ×${s.BOSS_HEALTH_GROWTH}<sup>N</sup> health and ×${s.BOSS_DAMAGE_GROWTH}<sup>N</sup>
      damage on top of the ramp, so each boss keeps pace with a build that grows a card a wave.
      A boss wave sends only ${Math.round(s.BOSS_WAVE_COUNT * 100)}% of its normal count as an
      escort, and no more than ${s.BOSS_WAVE_ALIVE} enemies are alive at once, the boss included.
      No boss summons help.
      Bosses keep a gentler speed ramp (${p(s.BOSS_SPEED_SCALE)} a wave) so they can
      always be outrun.
    </p>`;
}

/* A family's icon, copied from the game's Sprites/Icons/Family. */
const famIcon = (id, big) =>
  `<img class="fam-ic${big ? " big" : ""}" src="assets/img/family/${id}.png" alt="">`;
const ROMAN = ["I", "II", "III"];

/* ═══════════════════════════════════════════════════════════════════════
   Families: one overview page with the circle, and one page per family
   ═══════════════════════════════════════════════════════════════════ */
const famPage = (id) => `family-${slug(id)}.html`;
const METAL = ["bronze", "silver", "gold"];
const famCards = (f) =>
  D.upgrades
    .filter((u) => u.fam === f.id)
    .sort((a, b) => RARITY_ORDER.indexOf(a.r) - RARITY_ORDER.indexOf(b.r) || a.n.localeCompare(b.n));
const cardLink = (k) => {
  const u = D.upgrades.find((x) => x.k === k);
  return `<a href="cards.html#${slug(k)}" style="color:var(--${u ? u.r : "common"})">${esc(NAME_BY_KEY[k] || k)}</a>`;
};
// The cards a family starts a run with: one of these, at random.
const starterLinks = (f) => (f.start || []).map(cardLink).join(" or ");

// "3, 5 and 7 (Kinetic 2, 4 and 6; Frost and Void 3, 4 and 7)", from the data.
function traitSteps() {
  const by = {};
  for (const f of D.families || []) {
    const k = (f.traits || []).map((t) => t.at).join(",");
    (by[k] ||= []).push(f.n);
  }
  const sorted = Object.entries(by).sort((a, b) => b[1].length - a[1].length);
  const words = (k) => k.split(",").join(", ").replace(/, (\d+)$/, " and $1");
  const [main, ...rest] = sorted;
  if (!main) return "";
  const others = rest.map(([k, names]) => `${names.join(" and ")} ${words(k)}`).join("; ");
  return `<b>${words(main[0])}</b>${others ? ` (${others})` : ""}`;
}

// A family's three tiers, TFT-style: bronze, silver, and the gold capstone.
// Searched on the family's own page; `index` false for the overview's copy.
function traitPanel(f, onPage, index = true) {
  const tiers = f.traits
    .map((t, i) => {
      if (index) idx(`${t.n} (${f.n} ${ROMAN[i]})`, "Families", onPage, `trait-${slug(f.id)}`, f.id, t.d);
      const cap = i === 2;
      return `<li class="tier ${METAL[i]}${cap ? " cap" : ""}">
            <span class="hex" title="${t.at} ${esc(f.n)} cards">${t.at}</span>
            <div class="tier-body">
              <div class="tier-name">${cap ? `<span class="cap-tag">Capstone</span>` : `<span class="tier-num">${ROMAN[i]}</span>`}<b>${esc(t.n)}</b></div>
              <div class="tier-desc">${esc(t.d)}</div>
            </div>
          </li>`;
    })
    .join("");
  return `<article class="trait" id="trait-${slug(f.id)}" style="--fam:${rgb(f.col)}" data-hay="${hay(f.id, f.n, ...f.traits.map((t) => t.n + " " + t.d))}">
        <header class="trait-head">
          <a class="emblem" href="${famPage(f.id)}">${famIcon(f.id, true)}</a>
          <h3><a href="${famPage(f.id)}">${esc(f.n)}</a></h3>
          <span class="steps">${f.traits.map((t) => t.at).join(" · ")}</span>
        </header>
        <ol class="tiers">${tiers}</ol>
      </article>`;
}

// The menu's transmutation circle, as a page element: the families on a ring,
// clockwise from the top in the game's order. Hovering one pops it up, names
// it, lights its spoke and the inner ring, and fills the middle with what it
// is and what it starts with; clicking one opens its page. No JavaScript: the
// hover is CSS (:has), so the circle works wherever the page does.
//
// Geometry in the SVG's units (a 600-wide viewBox centred on 0,0), in
// proportion to the game's circle.
const FC = { R: 230, OUT: 290, OUT2: 281, IN: 156, NODE: 38 };
function familyCircle() {
  const fams = D.families || [];
  const n = fams.length;
  const ang = (i) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const pt = (a, r) => [Math.cos(a) * r, Math.sin(a) * r].map((v) => +v.toFixed(2));
  const pctOf = (v) => (50 + (v / 600) * 100).toFixed(3) + "%";

  const ticks = [];
  for (let k = 0; k < 72; k++) {
    const a = (k * Math.PI) / 36;
    const long = k % 6 === 0;
    const [x1, y1] = pt(a, long ? FC.OUT2 : FC.OUT2 + 2);
    const [x2, y2] = pt(a, long ? FC.OUT : FC.OUT - 2);
    ticks.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`);
  }
  // The star's points sit BETWEEN the families, so no line joins two of them.
  const star = [];
  for (let i = 0; i < n; i++) {
    const [x1, y1] = pt(ang(i) + Math.PI / n, FC.R);
    const [x2, y2] = pt(ang((i + 5) % n) + Math.PI / n, FC.R);
    star.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`);
  }
  const hexagram = [0, 1]
    .map((s) => {
      const pts = [0, 1, 2]
        .map((k) => pt(-Math.PI / 2 + (s * Math.PI) / 3 + (k * 2 * Math.PI) / 3, FC.IN - 6).join(","))
        .join(" ");
      return `<polygon class="fc-tri fc-tri-${s}" points="${pts}"/>`;
    })
    .join("");
  const spokes = fams
    .map((f, i) => {
      const [x1, y1] = pt(ang(i), FC.R - FC.NODE);
      const [x2, y2] = pt(ang(i), FC.IN);
      return `<line class="fc-spoke" data-f="${esc(f.id)}" style="stroke:${rgb(f.col)}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
    })
    .join("");

  const nodes = fams
    .map((f, i) => {
      const [x, y] = pt(ang(i), FC.R);
      return `<a class="fc-node" href="${famPage(f.id)}" data-f="${esc(f.id)}" style="left:${pctOf(x)};top:${pctOf(y)};--fam:${rgb(f.col)}" aria-label="${esc(f.n)}">
          <img src="assets/img/family/${f.id}.png" alt=""><span class="fc-name">${esc(f.n)}</span>
        </a>`;
    })
    .join("\n        ");

  const infos = fams
    .map((f) => {
      const names = (f.start || []).map((k) => {
        const u = D.upgrades.find((x) => x.k === k);
        return `<span style="color:var(--${u ? u.r : "common"})">${esc(NAME_BY_KEY[k] || k)}</span>`;
      });
      const list = names.length > 1 ? names.slice(0, -1).join(", ") + " or " + names[names.length - 1] : names[0] || "";
      return `<div class="fc-info" data-f="${esc(f.id)}">
          <b class="fc-title" style="color:${rgb(f.col)}">${esc(f.n)}</b>
          <span class="fc-blurb">${esc(f.d)}</span>
          <span class="fc-lead">${names.length > 1 ? "Starts with one of" : "Starts with"}</span>
          <span class="fc-start">${list}</span>
        </div>`;
    })
    .join("\n        ");

  // One rule per family: the hovered (or keyboard-focused) family shows its
  // middle, lights its spoke, and colours the inner ring.
  const on = (f) => `.fcircle:has(.fc-node[data-f="${f.id}"]:is(:hover,:focus-visible))`;
  const css = fams
    .map(
      (f) =>
        `${on(f)}{--lit:${rgb(f.col)}}${on(f)} .fc-info[data-f="${f.id}"]{display:flex}${on(f)} .fc-spoke[data-f="${f.id}"]{opacity:1}`
    )
    .join("\n");

  return `<style>
${css}
</style>
    <div class="fcircle">
      <svg class="fc-art" viewBox="-300 -300 600 600" aria-hidden="true">
        <circle class="fc-back" r="${FC.OUT}"/>
        <circle class="fc-ink fc-bold" r="${FC.OUT}"/>
        <circle class="fc-ink" r="${FC.OUT2}"/>
        <g class="fc-ticks">${ticks.join("")}</g>
        <circle class="fc-ink fc-faint" r="${FC.R}"/>
        <g class="fc-star">${star.join("")}</g>
        <circle class="fc-inner" r="${FC.IN}"/>
        <g class="fc-hex">${hexagram}</g>
        ${spokes}
      </svg>
      <div class="fc-mid">
        <div class="fc-info fc-default"><span class="fc-blurb">Hover a family to see what it is and what it starts you with. Click it for its page.</span></div>
        ${infos}
      </div>
        ${nodes}
    </div>`;
}

function familiesPage() {
  const fams = D.families || [];
  const fc = D.consts.family || {};

  const rows = fams
    .map((f) => {
      idx(f.n + " family", "Families", famPage(f.id), "top", f.id, f.d);
      const cards = famCards(f);
      return `<div class="row" id="fam-${slug(f.id)}" style="--stripe:${rgb(f.col)}" data-hay="${hay(f.id, f.n, f.d, f.adj, f.noun, cards.map((u) => u.n).join(" "))}">
        <div class="r-name" data-anchor><a href="${famPage(f.id)}" style="color:${rgb(f.col)}">${famIcon(f.id, true)}${esc(f.n)}</a><span class="r-key">${cards.length} cards</span></div>
        <div class="r-desc"><div>${esc(f.d)}</div>${
          f.start && f.start.length ? `<div class="tot">Starts a run with ${starterLinks(f)}</div>` : ""
        }${
          f.traits && f.traits.length
            ? `<div class="tot"><a href="#trait-${slug(f.id)}">Traits</a>: ${f.traits
                .map((t, i) => (i === 2 ? `<b class="metal-gold">${esc(t.n)}</b>` : esc(t.n)))
                .join(" · ")}</div>`
            : ""
        }</div>
        <div class="r-meta"><div class="per"><a href="${famPage(f.id)}">its page →</a></div></div>
      </div>`;
    })
    .join("\n      ");

  const panels = fams.filter((f) => f.traits && f.traits.length).map((f) => traitPanel(f, "families.html", false)).join("\n      ");

  const body = `    <h2 id="start">Choosing a family</h2>
    <p>${C.START_NOTE}</p>
    ${familyCircle()}

    <h2 id="families">The twelve families</h2>
    <p>
      Every card belongs to exactly one family. Each card you own in a family multiplies the draw
      weight of that family's other cards by <b>+${Math.round((fc.PULL || 0) * 100)}%</b>, up to
      <b>${fc.CAP}</b> cards' worth (×${(1 + (fc.PULL || 0) * (fc.CAP || 0)).toFixed(1)} at most).
      The family you started the run with is pulled up another +${Math.round(fc.HOME * 100)}%, and so is any family you
      own <b>${fc.SET}</b> cards of, by +${Math.round(fc.SET_PULL * 100)}%.
      Rarity, the difficulty's odds and family all multiply together, so a family you lean into
      still keeps its legendaries rare. Your two leading families also
      <a href="builds.html#names">name the build</a>.
    </p>
    ${toolbar("Filter families, traits or cards…")}
    <div class="rows">
      ${rows}
    </div>

    <h2 id="traits">Traits</h2>
    <p>
      Hold ${traitSteps()} different cards of one family and its three tiers switch on — a second
      copy of a card does not count: <span class="metal-bronze">bronze</span>,
      <span class="metal-silver">silver</span>, and the <span class="metal-gold">gold capstone</span>.
      They are never bought or picked: they follow your cards, and a card given up (Transmute, the
      Collector) takes its tier with it. In a run, the column on the right of the screen shows every
      family you hold and how far it is to the next tier, and hovering a row shows all three. A card
      that would complete a tier says so above it on the card screen.
    </p>
    <div class="traits">
      ${panels}
    </div>
    ${EMPTY}`;

  return page({
    file: "families.html",
    title: "Families",
    lead: `Twelve families. You pick one to start a run with, every card belongs to one, and holding enough of one switches its traits on.`,
    toc: [
      { id: "start", label: "Choosing a family" },
      { id: "families", label: "The twelve families" },
      { id: "traits", label: "Traits" },
    ],
    body,
  });
}

function familyPage(f) {
  const fams = D.families || [];
  const i = fams.indexOf(f);
  const prev = fams[(i - 1 + fams.length) % fams.length];
  const next = fams[(i + 1) % fams.length];
  const file = famPage(f.id);
  const cards = famCards(f);

  const strip = fams
    .map(
      (g) =>
        `<a href="${famPage(g.id)}" title="${esc(g.n)}"${g.id === f.id ? ' aria-current="page"' : ""} style="--fam:${rgb(g.col)}">${famIcon(g.id, true)}</a>`
    )
    .join("");

  const cardRow = (u) => {
    const meta = [`<div class="per" style="color:var(--${u.r})">${esc(u.r)}</div>`];
    if (u.s) meta.push(`<div class="tot">stacks${u.cap ? ` (up to ${u.cap})` : ""}</div>`);
    if (u.req) meta.push(`<div class="dep">needs ${cardLink(u.req)}</div>`);
    return `<div class="row" id="${slug(u.k)}" style="--stripe:var(--${u.r})" data-hay="${hay(u.n, u.k, u.d, u.r)}">
        <div class="r-name" data-anchor><a href="cards.html#${slug(u.k)}" style="color:var(--${u.r})">${esc(u.n)}</a><span class="r-key">${esc(u.k)}</span></div>
        <div class="r-desc">${esc(u.d)}</div>
        <div class="r-meta">${meta.join("")}</div>
      </div>`;
  };
  const starters = (f.start || []).map((k) => D.upgrades.find((u) => u.k === k)).filter(Boolean);

  const boosts = (f.boosts || [])
    .map((b, k) => `<tr><td><b>${ROMAN[k]}</b></td><td><b style="color:${rgb(f.col)}">${esc(b.n)}</b></td><td>${esc(b.d)}</td></tr>`)
    .join("\n        ");

  const others = fams.filter((g) => g.id !== f.id);
  const leading = others.map((g) => `${esc(f.adj)} ${esc(g.noun)}`).join(", ");
  const second = others.map((g) => `${esc(g.adj)} ${esc(f.noun)}`).join(", ");

  const body = `    <nav class="fam-strip" aria-label="Every family">${strip}</nav>

    <h2 id="start">Starting with ${esc(f.n)}</h2>
    <p>
      Pick ${esc(f.n)} on the circle before a run and the run starts with ${
        starters.length > 1 ? `one of these ${starters.length}, at random` : "this card"
      } — ${esc(f.n)}'s weakest card${starters.length > 1 ? "s" : ""} that a fresh run can be dealt.
      See <a href="families.html#start">choosing a family</a>.
    </p>
    <div class="rows">
      ${starters.map(cardRow).join("\n      ").replace(/id="([^"]+)"/g, 'id="start-$1"')}
    </div>

    ${
      f.traits && f.traits.length
        ? `<h2 id="traits">Traits</h2>
    <p>Hold ${f.traits.map((t) => t.at).join(", ").replace(/, (\d+)$/, " and $1")} different ${esc(f.n)} cards for its three tiers. See <a href="families.html#traits">how traits work</a>.</p>
    <div class="traits">
      ${traitPanel(f, file)}
    </div>`
        : ""
    }

    ${
      boosts
        ? `<h2 id="boosts">Shop boosts</h2>
    <p>Bought on ${esc(f.n)}'s panel in the <a href="builds.html#shop">Essence Shop</a>, which shows your two most prominent families.</p>
    <table>
      <thead><tr><th></th><th>Boost</th><th>Effect</th></tr></thead>
      <tbody>
        ${boosts}
      </tbody>
    </table>`
        : ""
    }

    <h2 id="cards">Cards</h2>
    <p>All ${cards.length} ${esc(f.n)} cards, rarest last. Each one you own makes the others likelier to be dealt.</p>
    ${toolbar(`Filter ${f.n} cards…`)}
    <div class="rows">
      ${cards.map(cardRow).join("\n      ")}
    </div>
    ${EMPTY}

    <h2 id="names">Build names</h2>
    <p>Leading with ${esc(f.n)}: ${leading}; alone, a <i>${esc(f.adj)} Adept</i>.</p>
    <p>${esc(f.n)} as the runner-up: ${second}.</p>

    <p class="fam-nav">
      <a href="${famPage(prev.id)}">← ${famIcon(prev.id)}${esc(prev.n)}</a>
      <a href="families.html">All families</a>
      <a href="${famPage(next.id)}">${famIcon(next.id)}${esc(next.n)} →</a>
    </p>`;

  return page({
    file,
    nav: "families.html",
    title: f.n,
    lead: esc(f.d),
    toc: [
      { id: "start", label: `Starting with ${f.n}` },
      ...(f.traits && f.traits.length ? [{ id: "traits", label: "Traits" }] : []),
      ...(boosts ? [{ id: "boosts", label: "Shop boosts" }] : []),
      { id: "cards", label: "Cards" },
      { id: "names", label: "Build names" },
    ],
    body,
  });
}

function cardsPage() {
  const byRarity = {};
  for (const u of D.upgrades) (byRarity[u.rarity || u.r] ||= []).push(u);

  // Grouping by family as well as by rarity. Every row carries its place in
  // both orders -- group, then position in the group -- and wiki.js lays the
  // list out in whichever the reader picks. A family is listed rarest last,
  // then by name, the same order as the By family table.
  const FAM_ORDER = Object.fromEntries((D.families || []).map((f, i) => [f.id, i]));
  const famRank = {};
  for (const fam of D.families || []) {
    D.upgrades
      .filter((u) => u.fam === fam.id)
      .sort((a, b) => RARITY_ORDER.indexOf(a.r) - RARITY_ORDER.indexOf(b.r) || a.n.localeCompare(b.n))
      .forEach((u, i) => (famRank[u.k] = i));
  }

  const groups = RARITY_ORDER.map((r, ri) => {
    const list = (byRarity[r] || []).sort((a, b) => a.n.localeCompare(b.n));
    if (!list.length) return "";
    const rows = list
      .map((u, ui) => {
        idx(u.n, "Cards", "cards.html", slug(u.k), u.k, u.d);
        const meta = [];
        if (u.s) {
          meta.push(
            `<div class="per">stackable${u.cap ? ` · <b>cap ${u.cap}</b>` : " · <b>no cap</b>"}</div>`
          );
        }
        if (u.sr && u.sr !== r) {
          meta.push(
            `<div class="per">further stacks drawn as <b style="color:var(--${u.sr})">${esc(u.sr)}</b></div>`
          );
        }
        if (u.val != null && u.v) {
          meta.push(`<div class="tot"><code>${esc(u.v)}</code> ${u.t === "ADD" ? "+" : "="}${u.val}</div>`);
        } else if (u.v) {
          meta.push(`<div class="tot"><code>${esc(u.v)}</code></div>`);
        }
        if (u.req) {
          meta.push(
            `<div class="dep">needs <a href="#${slug(u.req)}"><b>${esc(NAME_BY_KEY[u.req] || u.req)}</b></a></div>`
          );
        }
        if (u.con) {
          meta.push(
            `<div class="dep flag">excludes ${u.con
              .map((c) => `<a href="#${slug(c)}"><b>${esc(NAME_BY_KEY[c] || c)}</b></a>`)
              .join(", ")}</div>`
          );
        }
        const fam = FAMILY_BY_ID[u.fam];
        if (fam) {
          meta.unshift(
            `<div class="per">family <a href="${famPage(fam.id)}">${famIcon(fam.id)}<b style="color:${rgb(fam.col)}">${esc(fam.n)}</b></a></div>`
          );
        }
        const note = C.CARD_NOTE[u.k];
        const pet = petLine(u.k);
        return `<div class="row" id="${slug(u.k)}" style="--stripe:var(--${r})"
          data-hay="${hay(u.k, u.n, u.d, u.v, r, note, fam && fam.n)}"
          data-stackable="${u.s ? 1 : 0}" data-req="${u.req ? 1 : 0}" data-con="${u.con ? 1 : 0}"
          data-grp-rarity="${r}" data-gord-rarity="${ri}" data-ord-rarity="${ui}"
          data-grp-family="${esc(u.fam || "none")}" data-gord-family="${FAM_ORDER[u.fam] ?? 99}" data-ord-family="${famRank[u.k] ?? 999}">
          <div class="r-name" data-anchor><span>${esc(u.n)}</span><span class="r-key">${esc(u.k)}</span></div>
          <div class="r-desc">${esc(u.d)}${pet}${note ? `<div class="tot">${esc(note)}</div>` : ""}</div>
          <div class="r-meta">${meta.join("")}</div>
        </div>`;
      })
      .join("\n      ");
    return `<div class="group-label" id="${slug(r)}" data-mode="rarity" data-grp="${r}" data-gord="${ri}">${r} <span style="opacity:.6">· ${list.length} cards · draw weight ${D.consts.rarityWeight[r]}</span></div>
      ${rows}`;
  }).join("\n      ");

  // The family headings, hidden until the reader groups by family.
  const famLabels = (D.families || [])
    .map((fam, i) => {
      const n = D.upgrades.filter((u) => u.fam === fam.id).length;
      if (!n) return "";
      return `<div class="group-label" id="group-${slug(fam.id)}" data-mode="family" data-grp="${esc(fam.id)}" data-gord="${i}" hidden>${famIcon(fam.id)}<span style="color:${rgb(fam.col)}">${esc(fam.n)}</span> <span style="opacity:.6">· ${n} cards · ${esc(fam.d)}</span></div>`;
    })
    .join("\n      ");

  // Every family and the cards in it, one row each. Builds & shop has the pull mechanics.
  const famTable = (D.families || [])
    .map((f) => {
      const cards = D.upgrades
        .filter((u) => u.fam === f.id)
        .sort((a, b) => RARITY_ORDER.indexOf(a.r) - RARITY_ORDER.indexOf(b.r) || a.n.localeCompare(b.n));
      const list = cards
        .map(
          (u) =>
            `<a href="#${slug(u.k)}" style="color:var(--${u.r})">${esc(u.n)}</a>`
        )
        .join(" · ");
      return `<tr id="family-${slug(f.id)}"><td><a href="${famPage(f.id)}">${famIcon(f.id, true)}<b style="color:${rgb(f.col)}">${esc(f.n)}</b></a><div class="tot">${esc(f.d)}</div></td><td>${cards.length}</td><td>${list}</td></tr>`;
    })
    .join("\n        ");
  const unfamilied = D.upgrades.filter((u) => !FAMILY_BY_ID[u.fam]);

  const stackable = D.upgrades.filter((u) => u.s).length;
  const capped = D.upgrades.filter((u) => u.cap).length;
  const gated = D.upgrades.filter((u) => u.req).length;
  const exclusive = D.upgrades.filter((u) => u.con).length;

  const body = `    <div class="counts">
      <div class="count"><b>${D.upgrades.length}</b><span>cards</span></div>
      <div class="count"><b>${stackable}</b><span>stackable</span></div>
      <div class="count"><b>${capped}</b><span>with a cap</span></div>
      <div class="count"><b>${gated}</b><span>need a prereq</span></div>
      <div class="count"><b>${exclusive}</b><span>mutually exclusive</span></div>
    </div>

    ${toolbar("Filter cards by name, effect or stat key…", [
      { attr: "stackable", label: "stackable" },
      { attr: "req", label: "has prereq" },
      { attr: "con", label: "exclusive" },
    ])}
    <div class="groupbar" role="group" aria-label="Group the cards by">
      <span class="gb-label">Group by</span>
      <button type="button" class="chip" id="group-rarity" data-group="rarity" aria-pressed="true">rarity</button>
      <button type="button" class="chip" id="group-family" data-group="family" aria-pressed="false">family</button>
    </div>

    <div class="note">
      <b>Rarity is a draw weight, not a power ranking.</b> A legendary is not strictly better than a
      rare — it is rarer, which usually means it changes how a build works rather than how big its
      numbers are. Cards are removed from the draw entirely when they cannot help you: at their
      stack cap, missing a prerequisite, or conflicting with something you already own. Being
      offered a card that does nothing is worse than being offered nothing.
    </div>

    <div class="rows" id="card-list">
      ${groups}
      ${famLabels}
    </div>
    ${EMPTY}

    <h2 id="families">By family</h2>
    <p>
      Every card belongs to one of <b>${(D.families || []).length}</b> families. Owning cards in a
      family makes its other cards turn up more often, and your two biggest families name your
      build — see <a href="families.html">Families</a>. Cards are listed rarest last,
      in their rarity's colour.
    </p>
    <div class="scroll"><table>
      <thead><tr><th>Family</th><th>Cards</th><th>Which</th></tr></thead>
      <tbody>
        ${famTable}
      </tbody>
    </table></div>${
      unfamilied.length
        ? `
    <p class="tot">No family: ${unfamilied.map((u) => `<a href="#${slug(u.k)}">${esc(u.n)}</a>`).join(", ")}</p>`
        : ""
    }`;

  return page({
    file: "cards.html",
    title: "Upgrade cards",
    lead: `All ${D.upgrades.length} of them, grouped by rarity or, with the switch above the list, by family — and listed by family again at the end. Stack caps, prerequisites and exclusions are read out of the upgrade manager rather than transcribed.`,
    toc: [
      ...RARITY_ORDER.filter((r) => byRarity[r]).map((r) => ({ id: slug(r), label: r })),
      { id: "families", label: "by family" },
    ],
    body,
  });
}

/* ═══════════════════════════════════════════════════════════════════════
   Builds & shop
   ═══════════════════════════════════════════════════════════════════ */
function buildsPage() {
  const fams = D.families || [];
  const shop = D.consts.shop || {};

  // ── Build names: every pairing ──
  const nameHead = fams.map((f) => `<th style="color:${rgb(f.col)}">${esc(f.noun)}</th>`).join("");
  const nameRows = fams
    .map(
      (a) =>
        `<tr><td style="color:${rgb(a.col)}"><b>${esc(a.adj)}</b></td>${fams
          .map((b) => (a.id === b.id ? `<td class="tot">${esc(a.adj)} Adept</td>` : `<td>${esc(a.adj)} ${esc(b.noun)}</td>`))
          .join("")}</tr>`
    )
    .join("\n        ");

  // ── Curses ──
  const curseRows = (D.curses || [])
    .map((c) => {
      idx(c.n + " (curse)", "Builds", "builds.html", `curse-${slug(c.id)}`, c.id, c.d);
      return `<tr id="curse-${slug(c.id)}"><td><b>${esc(c.n)}</b></td><td>${esc(c.d)}</td></tr>`;
    })
    .join("\n        ");

  // ── Shop prices, visit by visit ──
  const priceRows = (shop.waves || [])
    .map(
      (w) =>
        `<tr><td>after wave <b>${w.wave}</b></td><td>${Math.max(1, Math.floor(shop.restockUnits * w.unit + 0.5))}</td></tr>`
    )
    .join("\n        ");
  const transRows = (shop.transmute || [])
    .map(
      (t) =>
        `<tr><td><b style="color:var(--${t.from})">${t.need} ${esc(t.from)}</b></td><td>→</td><td>a choice of one of three <b style="color:var(--${t.into})">${esc(t.into)}</b></td></tr>`
    )
    .join("\n        ");
  const ess = shop.essence || {};
  idx("Essence Shop", "Builds", "builds.html", "shop", "shop", C.SHOP_NOTE.replace(/<[^>]+>/g, ""));
  idx("Transmute", "Builds", "builds.html", "transmute", "transmute", C.TRANSMUTE_NOTE.replace(/<[^>]+>/g, ""));

  const body = `    <div class="note">${C.BUILDS_NOTE}</div>

    <h2 id="names">Build names</h2>
    <p>${C.BUILD_NAME_NOTE}</p>
    <div class="scroll"><table>
      <thead><tr><th>leading ↓ / runner-up →</th>${nameHead}</tr></thead>
      <tbody>
        ${nameRows}
      </tbody>
    </table></div>

    <h2 id="curses">Curses</h2>
    <p>${C.CURSE_NOTE}</p>
    <table>
      <thead><tr><th>Curse</th><th>Effect</th></tr></thead>
      <tbody>
        ${curseRows}
      </tbody>
    </table>

    <h2 id="shop">The Essence Shop</h2>
    <p>${C.SHOP_NOTE}</p>
    <p>
      Essence: a kill pays by how strong the enemy was — a range rolled on each kill, from
      <b>0–2</b> for a Mushroom to <b>3–6</b> for a Brute (every enemy's is in the
      <a href="bestiary.html">bestiary</a>) — an elite rolls its range <b>${ess.eliteRolls}</b> times,
      and a boss pays <b>${(ess.boss || []).join("–")}</b>. Small purple motes fly from the body to the
      counter in the top-right as it is paid (the same counter stays lit over the shop). The Taxed
      curse pays 70% of it, and nine <a href="#essence-cards">cards</a> deal in it. The shop is a
      <a href="#family-items">row for each of your two biggest families</a> — a boost and a
      pack — then Transmute, then Reroll and Leave. Packs are its only cards, and they turn over like
      a wave's hand does.
      A price is a number of <b>units</b> — a pack <code>${shop.packUnits}</code> — times the
      size of the wave you just cleared: income is kills and the kill count grows with the wave, so
      one curve keeps a visit worth about the same at wave 5 and at wave 40. A reroll costs
      <code>${shop.restockUnits}</code> units, and <code>${shop.restockStep}</code> more each time in
      the same visit.${D.difficulties.filter((d) => d.priceMult).map((d) => ` On <b>${esc(d.n)}</b> every price is ×${d.priceMult}.`).join("")}
    </p>
    <table>
      <thead><tr><th>Visit</th><th>Reroll</th></tr></thead>
      <tbody>
        ${priceRows}
      </tbody>
    </table>

    <h3 id="essence-cards">Essence cards</h3>
    <p>${D.upgrades
      .filter((u) => ["DeepPockets", "BountyHunter", "Jackpot", "TipJar", "Interest", "BloodMoney",
                      "EssenceNova", "Spendthrift", "DragonsHoard"].includes(u.k))
      .map((u) => `<a href="cards.html#${slug(u.k)}" style="color:var(--${u.r})">${esc(u.n)}</a> — ${esc(u.d)}`)
      .join("<br>")}</p>
    <p>${C.ESSENCE_POWER_NOTE(ess.cards || {})}</p>

    <h3 id="family-items">Family items</h3>
    <p>${C.FAMILY_SHOP_NOTE}</p>
    <ul>
      <li><b>One boost</b> — one of the family's own three (listed on each
        <a href="families.html#families">family's page</a>), drawn at random from those you do not own yet; a reroll draws again.
        Each is bought once. They cost <code>${(shop.boostUnits || []).join(" / ")}</code> units by
        their place, I to III.</li>
      <li><b>A pack</b> — three cards of that family you can still take, and you keep <b>one</b>
        (a legendary among them comes cursed). One a visit per family; a reroll puts it back.
        <code>${shop.packUnits}</code> units.</li>
      <li><b>The Recombobulator</b>, on ${Math.round((shop.recombChance || 0) * 100)}% of visits (and
        of rerolls), standing in place of <b>one</b> panel's boost — ${C.RECOMB_NOTE}
        <code>${shop.recombUnits}</code> units.</li>
    </ul>
    <table>
      <thead><tr><th>Visit</th>${(shop.boostUnits || []).map((_, i) => `<th>Boost ${ROMAN[i]}</th>`).join("")}<th>Pack</th><th>Recombobulator</th></tr></thead>
      <tbody>
        ${(shop.waves || [])
          .map(
            (w) =>
              `<tr><td>after wave <b>${w.wave}</b></td>${(shop.boostUnits || [])
                .map((u) => `<td>${Math.max(1, Math.floor(u * w.unit + 0.5))}</td>`)
                .join("")}<td>${Math.max(1, Math.floor(shop.packUnits * w.unit + 0.5))}</td><td>${Math.max(
                1,
                Math.floor(shop.recombUnits * w.unit + 0.5)
              )}</td></tr>`
          )
          .join("\n        ")}
      </tbody>
    </table>

    <h3 id="transmute">Transmute</h3>
    <p>${C.TRANSMUTE_NOTE}</p>
    <table>
      <tbody>
        ${transRows}
      </tbody>
    </table>`;

  return page({
    file: "builds.html",
    title: "Builds & shop",
    lead: `Build names, ${(D.curses || []).length} curses and the Essence Shop: how a run turns into a build rather than a pile.`,
    toc: [
      { id: "names", label: "Build names" },
      { id: "curses", label: "Curses" },
      { id: "shop", label: "The Essence Shop" },
      { id: "transmute", label: "Transmute" },
    ],
    body,
  });
}

/* ═══════════════════════════════════════════════════════════════════════
   Abilities
   ═══════════════════════════════════════════════════════════════════ */
function abilitiesPage() {
  const rows = [...D.abilities]
    .sort((a, b) => a.cd - b.cd)
    .map((a) => {
      idx(a.n, "Abilities", "abilities.html", slug(a.id), a.id, a.d);
      const m = C.ABI_MEASURED[a.id];
      const meta = [`<div class="per">${a.cd}s cooldown</div>`];
      meta.push(`<div class="tot">${a.dur ? `${a.dur}s active` : "instant"}</div>`);
      if (m) {
        meta.push(`<div class="per"><b>${m.kills}</b> kills/cast</div>`);
        meta.push(`<div class="tot">${m.per} per second of cooldown</div>`);
        if (m.note) meta.push(`<div class="dep">${esc(m.note)}</div>`);
      } else {
        meta.push(`<div class="dep">no damage — judged behaviourally</div>`);
      }
      return `<div class="row" id="${slug(a.id)}" style="--stripe:var(--legendary)"
        data-hay="${hay(a.id, a.n, a.d)}" data-damaging="${m ? 1 : 0}">
        <div class="r-name" data-anchor><span>${esc(a.n)}</span><span class="r-key">${esc(a.id)}</span></div>
        <div class="r-desc">${esc(a.d)}</div>
        <div class="r-meta">${meta.join("")}</div>
      </div>`;
    })
    .join("\n      ");

  const u = D.consts.upgrade;
  const body = `    ${toolbar("Filter abilities…", [{ attr: "damaging", label: "damaging" }])}

    <p>
      Bound to <code>F</code>. You carry exactly one, and they are sold <b>only in the
      <a href="builds.html#shop">Essence Shop</a></b>: every visit has one on the shelf, on a card of
      its own (cut corners, lit in the ability's colour, the cooldown in its footer) so it is never
      taken for an upgrade, and a reroll deals a different one. Buying one replaces what you had.
      Pressing F drains the ability's bar over the effect's duration, and the cooldown starts once
      the effect has ended.
    </p>

    <div class="rows">
      ${rows}
    </div>
    ${EMPTY}

    <h2 id="balance">How these were balanced</h2>
    <div class="note">${C.ABI_NOTE}</div>

    <h3>Kills per cast, and per second of cooldown</h3>
    <table>
      <thead><tr><th>Ability</th><th>Kills / cast</th><th>Per second of cooldown</th><th></th></tr></thead>
      <tbody>
        ${Object.entries(C.ABI_MEASURED)
          .map(([id, m]) => {
            const a = D.abilities.find((x) => x.id === id);
            return `<tr><td><a href="#${slug(id)}">${esc(a ? a.n : id)}</a></td><td><code>${m.kills}</code></td><td><code>${
              m.per
            }</code></td><td>${esc(m.note || "")}</td></tr>`;
          })
          .join("\n        ")}
      </tbody>
    </table>`;

  return page({
    file: "abilities.html",
    title: "Utility abilities",
    lead: "Twelve buttons on a long cooldown. Five of them do damage, and those five were measured against each other rather than tuned by eye.",
    toc: [{ id: "balance", label: "How these were balanced" }],
    body,
  });
}

/* ═══════════════════════════════════════════════════════════════════════
   Waves
   ═══════════════════════════════════════════════════════════════════ */
function wavesPage() {
  const mods = D.modifiers
    .map((m) => {
      idx(m.n, "Wave modifiers", "waves.html", slug(m.id), m.id, m.d);
      const fields = Object.entries(m.f)
        .map(([k, v]) => {
          const label = C.FIELD_LABEL[k] || k;
          if (v === true) return `<div class="per">${esc(label)}</div>`;
          return `<div class="per">${esc(label)} <span class="tot">${pct(v)}</span></div>`;
        })
        .join("");
      return `<div class="row" id="${slug(m.id)}" style="--stripe:var(--epic)" data-hay="${hay(m.id, m.n, m.d)}">
        <div class="r-name" data-anchor><span>${esc(m.n)}</span><span class="r-key">${esc(m.id)}</span></div>
        <div class="r-desc">${esc(m.d)}</div>
        <div class="r-meta">${fields}</div>
      </div>`;
    })
    .join("\n      ");

  const comps = D.compositions
    .map((c) => {
      idx(c.n, "Special waves", "waves.html", slug(c.id), c.id, c.d);
      const pool = c.pool
        .map((p) => `<a href="bestiary.html#${slug(p.k)}">${esc(p.k)}</a> <span class="tot">${p.w}</span>`)
        .join(" · ");
      return `<div class="row" id="${slug(c.id)}" style="--stripe:var(--epic)"
        data-hay="${hay(c.id, c.n, c.d, c.pool.map((p) => p.k).join(" "))}">
        <div class="r-name" data-anchor><span>${esc(c.n)}</span><span class="r-key">${esc(c.id)}</span></div>
        <div class="r-desc">
          <div>${esc(c.d)}</div>
          <div class="tot"><b>Answer:</b> ${esc(C.COMP_ANSWER[c.id] || "")}</div>
          <div class="per">${pool}</div>
        </div>
        <div class="r-meta">
          <div class="per">wave size <span class="tot">${pct(c.countMult)}</span></div>
          <div class="per">concurrent cap <span class="tot">${pct(c.maxAliveMult)}</span></div>
          <div class="per">score <span class="tot">${pct(c.scoreMult)}</span></div>
          ${c.speedMult ? `<div class="per">speed <span class="tot">${pct(c.speedMult)}</span></div>` : ""}
          <div class="dep">from <b>wave ${c.minWave}</b></div>
        </div>
      </div>`;
    })
    .join("\n      ");

  const cc = D.consts.composition;
  const rot = D.consts.bossRotation;

  // The unlock ladder, straight off the dumped UNLOCK_WAVE.
  const ladder = D.enemies
    .filter((e) => e.unlock)
    .sort((a, b) => a.unlock - b.unlock || a.k.localeCompare(b.k))
    .reduce((acc, e) => {
      (acc[e.unlock] ||= []).push(e);
      return acc;
    }, {});

  const ladderRows = Object.entries(ladder)
    .map(
      ([w, list]) =>
        `<tr><td>Wave ${w}</td><td>${list
          .map((e) => `<a href="bestiary.html#${slug(e.k)}">${esc(e.k)}</a> <span class="tot">(weight ${e.weight})</span>`)
          .join(", ")}</td></tr>`
    )
    .join("\n        ");

  const body = `    ${toolbar("Filter modifiers and special waves…")}

    <h2 id="shape">The shape of a wave</h2>
    <p>
      Enemies spawn over time rather than all at once, against a cap on how many can be alive
      together. Both the count and the cap ramp with the wave number and are scaled by the
      difficulty, but the cap never goes above 150, however late the wave or big the party:
      past it a wave gets longer rather than denser. Clearing the field ends the wave and
      opens the upgrade screen.
    </p>
    <p>
      They arrive from just outside the camera's view — the real view, which stops at the map's
      edge, so nothing pops in on screen when you fight near a border. One left far out of sight
      for a few seconds is brought back to just off screen, ahead of where you are heading; a boss
      never is. Once the wave has nothing left to send and three or fewer remain, arrows at the
      screen edge point to them.
    </p>
    <p>
      A wave can also carry <b>one</b> event: a modifier, a designed roster, or the
      <a href="guide.html#events">place's own</a>. Never more than one — two
      banners at once is two things to read and no time to read either.
    </p>
    ${scalingPara()}

    <h2 id="unlocks">When each enemy appears</h2>
    <p>
      New types stagger in rather than arriving together.
    </p>
    <table>
      <thead><tr><th>From</th><th>Joins the pool</th></tr></thead>
      <tbody>
        ${ladderRows}
      </tbody>
    </table>

    <h2 id="modifiers">Wave modifiers</h2>
    <p>A named rule change on a single wave, announced by a banner before it starts.</p>
    <div class="rows">
      ${mods}
    </div>

    <h2 id="compositions">Special waves</h2>
    <p>
      A hand-picked roster instead of the usual weighted table. They start from
      <b>wave ${cc.FIRST_WAVE}</b> and roll at about <b>${Math.round(cc.CHANCE * 100)}%</b> on an
      eligible wave, so they stay an event rather than a rotation.
    </p>
    <div class="rows">
      ${comps}
    </div>
    <div class="note">${C.COMP_NOTE}</div>

    <h2 id="elites">Elites</h2>
    <div class="note">${C.ELITES}</div>

    <h2 id="bossrot">Boss waves</h2>
    <p>
      Every tenth wave, and always the place's own: ${rot
        .map((k, i) => `<b>${esc(D.places[i].n)}</b> has the <a href="bosses.html#${slug(k)}">${esc(spaced(k))}</a>`)
        .join(", ")}.
    </p>
    ${EMPTY}`;

  return page({
    file: "waves.html",
    title: "Waves",
    lead: "How a wave is built, what can be done to it, and when each enemy joins the pool.",
    toc: [
      { id: "shape", label: "The shape of a wave" },
      { id: "unlocks", label: "When each enemy appears" },
      { id: "modifiers", label: "Wave modifiers" },
      { id: "compositions", label: "Special waves" },
      { id: "elites", label: "Elites" },
      { id: "bossrot", label: "Boss waves" },
    ],
    body,
  });
}

/* ═══════════════════════════════════════════════════════════════════════
   Achievements
   ═══════════════════════════════════════════════════════════════════ */
function achievementsPage() {
  const rows = D.achievements
    .map((a) => {
      idx(a.n, "Achievements", "achievements.html", slug(a.id), a.id, a.d);
      const meta = [];
      if (a.t > 1) meta.push(`<div class="per">target <b>${a.t.toLocaleString("en")}</b></div>`);
      meta.push(`<div class="tot">${a.scope === "run" ? "single run" : "lifetime"}</div>`);
      if (a.md) meta.push(`<div class="dep flag"><b>HARD only</b></div>`);
      if (a.h) meta.push(`<div class="dep">hidden until earned</div>`);
      meta.push(`<div class="tot"><code>${esc(a.stat)}</code></div>`);
      return `<div class="row" id="${slug(a.id)}" style="--stripe:var(--${
        a.md ? "warn" : a.h ? "epic" : a.scope === "run" ? "rare" : "uncommon"
      })"
        data-hay="${hay(a.id, a.n, a.d, a.stat)}"
        data-hidden="${a.h ? 1 : 0}" data-run="${a.scope === "run" ? 1 : 0}" data-hard="${a.md ? 1 : 0}">
        <div class="r-name" data-anchor><span>${esc(a.n)}</span><span class="r-key">${esc(a.id)}</span></div>
        <div class="r-desc">${esc(a.d)}</div>
        <div class="r-meta">${meta.join("")}</div>
      </div>`;
    })
    .join("\n      ");

  const hidden = D.achievements.filter((a) => a.h).length;
  const hard = D.achievements.filter((a) => a.md).length;
  const bestiary = D.achievements.find((a) => a.id === "ACH_BESTIARY");
  const perRun = D.achievements.filter((a) => a.scope === "run").length;

  const body = `    <div class="counts">
      <div class="count"><b>${D.achievements.length}</b><span>total</span></div>
      <div class="count"><b>${perRun}</b><span>single run</span></div>
      <div class="count"><b>${D.achievements.length - perRun}</b><span>lifetime</span></div>
      <div class="count"><b>${hard}</b><span>HARD only</span></div>
      <div class="count"><b>${hidden}</b><span>hidden</span></div>
    </div>

    ${toolbar("Filter achievements…", [
      { attr: "run", label: "single run" },
      { attr: "hard", label: "HARD only" },
      { attr: "hidden", label: "hidden" },
    ])}

    <div class="note">
      <b>Hidden ones are listed here anyway.</b> A wiki that omits them is a wiki you stop trusting
      the moment you find one it did not mention. They are hidden <em>in the game</em>, which is
      where the surprise belongs.
      <br><br>
      Every one is backed by a counter with a stable id, so progress survives a rename and nothing
      is ever revoked once earned — a reconcile pass grants retroactively but never takes back.
      <br><br>
      <b>Full Bestiary</b> counts ${bestiary ? bestiary.t : "every"} lines: one for every ordinary
      enemy type, the Witchdoctor and the Bonecaller separately, and neither boss — they have
      achievements of their own.
    </div>

    <div class="rows">
      ${rows}
    </div>
    ${EMPTY}`;

  return page({
    file: "achievements.html",
    title: "Achievements",
    lead: `All ${D.achievements.length}, hidden ones included, with the counter behind each.`,
    body,
  });
}

/* ═══════════════════════════════════════════════════════════════════════
   Systems
   ═══════════════════════════════════════════════════════════════════ */
function systemsPage() {
  const combat = C.COMBAT.map((c) => `<h3 id="${slug(c.h)}">${esc(c.h)}</h3>\n    <p>${c.p}</p>`).join("\n    ");
  for (const c of C.COMBAT) idx(c.h, "Systems", "systems.html", slug(c.h), "", c.p.replace(/<[^>]+>/g, ""));

  const tiers = C.KILL_TIERS.map(
    (k) => `<tr><td>${esc(k.name)}</td><td><code>×${k.at}</code></td><td>${
      k.t === 1 ? "where every combo starts — nothing is promoted into it" : "promotes here: a banner, and the next rung of the streak"
    }</td></tr>`
  ).join("\n        ");

  const body = `    <h2 id="combat">Combat</h2>
    ${combat}

    <h2 id="combo">The combo ladder</h2>
    <p>
      Consecutive hits inside a window. Several cards scale off it, and the audio tracks it — every
      kill fires a confirm pitched to your current tier, so the sound of a run climbing is
      information rather than decoration.
    </p>
    <table>
      <thead><tr><th>Tier</th><th>At</th><th></th></tr></thead>
      <tbody>
        ${tiers}
      </tbody>
    </table>

    <h2 id="score">Score</h2>
    <p>${C.SCORE}</p>

    <h2 id="sound">Sound</h2>
    <div class="note">${C.AUDIO_NOTE}</div>

    <h2 id="tooling">How this wiki is built</h2>
    <p>
      Two commands, run from this site's own repository against a checkout of the game.
      <code>tools/dump_main.lua</code> runs under LÖVE, loads the game's own modules, and writes
      every definition table to JSON — including the ones that are
      <em>file-local</em> and therefore invisible to an ordinary dumper. Those are recovered
      through <code>debug.getupvalue</code>, which is how unlock waves, spawn weights, stack caps
      and prerequisites reach this site without anyone retyping them.
    </p>
    <p>
      <code>tools/build.mjs</code> then renders <code>docs/</code> from that JSON plus the
      hand-written prose in <code>content.mjs</code>. The split is the point: if a fact could have
      been derived and was typed instead, it is a bug waiting to drift.
    </p>
    <p>
      Enemy portraits are not copied out of the sprite folder. ${D.enemies.length - new Set(D.enemies.map((e) => e.sheet)).size}
      of the ${D.enemies.length} types borrow another one's art, so <code>tools/portraits_main.lua</code> renders each frame through
      the same recolour shader the game uses at draw time — a hue rotation in YIQ, or a multiply
      tint for the sprites with no chroma to rotate. Copying the PNGs would produce a bestiary in
      which a third of the roster is the same picture repeated.
    </p>`;

  return page({
    file: "systems.html",
    title: "Systems",
    lead: "The machinery underneath: how damage resolves, how score is earned, how the audio tracks a run, and how these pages are generated.",
    toc: [
      { id: "combat", label: "Combat" },
      { id: "combo", label: "The combo ladder" },
      { id: "score", label: "Score" },
      { id: "sound", label: "Sound" },
      { id: "tooling", label: "How this wiki is built" },
    ],
    body,
  });
}

/* ═══════════════════════════════════════════════════════════════════════
   Write
   ═══════════════════════════════════════════════════════════════════ */
mkdirSync(join(DOCS, "assets", "img"), { recursive: true });
/* ═══════════════════════════════════════════════════════════════════════
   Co-op, and the page a party link opens
   ═══════════════════════════════════════════════════════════════════ */
function coopPage() {
  const c = D.coop;
  const sections = [
    ["party", "Starting a party"], ["reach", "Reaching the host"], ["networks", "Two different networks"],
    ["colours", "Who is who"],
    ["scaling", "Harder with more"], ["own", "Your run, together"], ["shrines", "Falling, and the shrines"],
    ["stats", "The party board"], ["achievements", "Co-op achievements"],
    ["different", "What changes"], ["sync", "How it stays in step"],
  ];
  for (const [id, label] of sections) idx(label, "Co-op", "coop.html", id, "co-op multiplayer party", "");
  idx("Shrine", "Co-op", "coop.html", "shrines", "co-op revive offering vigil", "");

  const colours = c.colors
    .map((s) => `<b style="color:${rgb(s.rgb)}">${esc(s.n)}</b>`)
    .join(" · ");
  const scaling = [1, 2, 3, 4]
    .map((n) => `<tr><td>${n}</td><td>×${(1 + c.extraEnemies * (n - 1)).toFixed(2)}</td><td>×${(1 + c.extraHealth * (n - 1)).toFixed(2)}</td></tr>`)
    .join("\n        ");
  const coopAchs = D.achievements
    .filter((a) => a.id.startsWith("ACH_COOP_"))
    .map((a) => `<tr><td><b>${esc(a.n)}</b></td><td>${a.h ? "<i>hidden until earned</i>" : esc(a.d)}</td></tr>`)
    .join("\n        ");
  const tasks = c.tasks
    .map((t) => `<tr><td>${t.wave}</td><td>${t.kills} kills</td><td>${Math.round(t.hold * 10) / 10} s</td></tr>`)
    .join("\n        ");

  const body = `    <h2 id="party">Starting a party</h2>
    <p>${C.COOP.party}</p>

    <h2 id="reach">Reaching the host</h2>
    <p>${C.COOP.reach(c)}</p>

    <h2 id="networks">Two different networks</h2>
    <ul>
      ${C.COOP.networks(c).map((l) => `<li>${l}</li>`).join("\n      ")}
    </ul>

    <h2 id="colours">Who is who</h2>
    <p>Each player picks a colour in the lobby, from the palette on their own seat; no two in a
    party can wear the same one, and the game remembers your pick for the next party. It is worn
    on the wizard's robe, its orb, the ring at its feet, its name over its head and its bar in the
    party list at the bottom left. An arrow at the edge of the screen points at a teammate, or a
    shrine, that is out of sight.</p>
    <p>${colours}</p>

    <h2 id="scaling">Harder with more</h2>
    <p>Each wizard past the first adds <b>${Math.round(c.extraEnemies * 100)}% more enemies</b> to a
    wave, and to how many can be alive at once, and <b>${Math.round(c.extraHealth * 100)}% more health</b>
    to every enemy, bosses included. Enemy damage is unchanged. Abilities and cards that deal flat
    damage still scale with the wave alone, so a bigger party is a bigger fight rather than a
    weaker one.</p>
    <table>
      <thead><tr><th>Wizards</th><th>Enemies</th><th>Enemy health</th></tr></thead>
      <tbody>
        ${scaling}
      </tbody>
    </table>

    <h2 id="own">Your run, together</h2>
    <p>${C.COOP.own(c)}</p>

    <h2 id="shrines">Falling, and the shrines</h2>
    <p>${C.COOP.shrine(c)}</p>
    <table>
      <thead><tr><th>Wave</th><th>Offering</th><th>Vigil</th></tr></thead>
      <tbody>
        ${tasks}
      </tbody>
    </table>

    <h2 id="stats">The party board</h2>
    <p>${C.COOP.stats}</p>

    <h2 id="achievements">Co-op achievements</h2>
    <p>Counted for the player at the keyboard: a teammate's revive is theirs. The hidden ones are
    listed on <a href="achievements.html">Achievements</a> with the rest.</p>
    <table>
      <thead><tr><th>Achievement</th><th>What it takes</th></tr></thead>
      <tbody>
        ${coopAchs}
      </tbody>
    </table>

    <h2 id="different">What changes</h2>
    <p>${C.COOP.different}</p>

    <h2 id="sync">How it stays in step</h2>
    <div class="note">${C.COOP.sync}</div>`;

  return page({
    file: "coop.html",
    title: "Co-op",
    lead: `Up to ${c.max} wizards in one run, invited with a link.`,
    toc: sections.map(([id, label]) => ({ id, label })),
    body,
  });
}

// Where a party link lands. It hands the code to the game through the
// ricochet:// handler the game registers for itself, and shows the code to
// paste in by hand. The href is set by the script (only http links, mailto and
// "#" are left out of the link check).
function joinPage() {
  const body = `    <div class="note" id="join-none" hidden>
      This link has no party code in it. Ask the host to press <b>Copy invite link</b> again and send you
      what it copies.
    </div>
    <div id="join-ok" hidden>
      <p><a class="join-btn" id="join-open" href="#">Open Ricochet Ritual and join</a></p>
      <p>Windows asks the first time whether to open the game; say yes. If nothing happens, open the
      game yourself, copy this page's address, and press <b>Multiplayer → Join from link</b>.</p>
      <p>Party code: <code id="join-code"></code> <button type="button" id="join-copy">Copy link</button></p>
    </div>
    <p>The host's game has to be open, in its lobby, and on the same version as yours. See
    <a href="coop.html">Co-op</a> for how parties work.</p>
    <script>
    (function () {
      var m = (location.hash || "").match(/r2[A-Za-z0-9_-]{6,60}/);
      document.getElementById(m ? "join-ok" : "join-none").hidden = false;
      if (!m) return;
      var open = document.getElementById("join-open");
      open.setAttribute("href", "ricochet" + "://join/" + m[0]);
      document.getElementById("join-code").textContent = m[0];
      document.getElementById("join-copy").onclick = function () {
        if (navigator.clipboard) navigator.clipboard.writeText(location.href);
        this.textContent = "Copied";
      };
      location.href = open.getAttribute("href");
    })();
    </script>`;
  return page({
    file: "join.html",
    title: "Join a party",
    lead: "Someone has invited you to a co-op run.",
    body,
    nav: "coop.html",
  });
}


const PAGES = {
  "index.html": homePage,
  "guide.html": guidePage,
  "coop.html": coopPage,
  "join.html": joinPage,
  "bestiary.html": bestiaryPage,
  "bosses.html": bossesPage,
  "cards.html": cardsPage,
  "families.html": familiesPage,
  ...Object.fromEntries((D.families || []).map((f) => [famPage(f.id), () => familyPage(f)])),
  "builds.html": buildsPage,
  "abilities.html": abilitiesPage,
  "waves.html": wavesPage,
  "achievements.html": achievementsPage,
  "systems.html": systemsPage,
};

// Rendered in order; the search index accumulates as a side effect, so it is
// written last.
const rendered = {};
for (const [file, fn] of Object.entries(PAGES)) rendered[file] = fn();

for (const [file, html] of Object.entries(rendered)) writeFileSync(join(DOCS, file), html, "utf8");

writeFileSync(
  join(DOCS, "assets", "search.js"),
  "/* Generated by Tools/wiki/build.mjs — do not edit. */\nwindow.SEARCH_INDEX=" +
    JSON.stringify(INDEX) +
    ";\n",
  "utf8"
);

for (const f of ["wiki.css", "wiki.js"]) {
  copyFileSync(join(HERE, "src", f), join(DOCS, "assets", f));
}

// GitHub Pages runs Jekyll by default, which skips files and folders beginning
// with an underscore and can rewrite what it thinks is a template. This is a
// plain static site; .nojekyll turns all of that off.
writeFileSync(join(DOCS, ".nojekyll"), "", "utf8");

const imgs = readdirSync(join(DOCS, "assets", "img")).filter((f) => f.endsWith(".png"));
console.log(
  `${Object.keys(PAGES).length} pages · ${INDEX.length} search entries · ${imgs.length} portraits · ${
    D.upgrades.length
  } cards, ${D.enemies.length} enemies, ${D.achievements.length} achievements`
);

// A portrait referenced by the bestiary but never generated is a broken image
// on a published page, which is exactly the kind of thing nobody notices.
const missing = D.enemies.filter((e) => !imgs.includes(e.k + ".png")).map((e) => e.k);
if (missing.length) {
  console.error("MISSING PORTRAITS: " + missing.join(", "));
  process.exitCode = 1;
}
