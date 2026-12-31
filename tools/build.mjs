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

import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as C from "./content.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const DOCS = join(ROOT, "docs");

const D = JSON.parse(readFileSync(join(HERE, "data.json"), "utf8").replaceAll(" -- ", " – "));
// The walk cycles tools/pictures.sh laid out: { w, h, n } of each.
const PIC = JSON.parse(readFileSync(join(HERE, "pictures.json"), "utf8"));

/* ── Helpers ─────────────────────────────────────────────────────────── */
const esc = (s) =>
  String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// An id that is stable across rebuilds and safe in a URL fragment, so a link
// someone shared six months ago still lands on the same row.
// "FireWizard" as "Fire Wizard".
const spaced = (k) => k.replace(/([a-z])([A-Z])/g, "$1 $2");
const slug = (s) =>
  String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const pct = (v, base = 1) => {
  if (v == null) return null;
  const n = Math.round((v - base) * 100);
  return (n > 0 ? "+" : "") + n + "%";
};

// A walk cycle, playing (wiki.css .sprite), at `s` screen pixels to one of its own: always a
// whole number, or pixel art comes out squeezed.
function sprite(name, label, s = 1) {
  const p = PIC[name];
  return `<span class="sprite" role="img" aria-label="${esc(label)}" style="--w:${p.w};--h:${p.h};--n:${p.n};--s:${s};background-image:url(assets/img/${name}.png)"></span>`;
}
// A film of the game (tools/scenes_main.lua, tools/gif.mjs), if there is one of it.
const GIF_DIR = join(ROOT, "docs", "assets", "gif");
function film(name, label) {
  const file = join(GIF_DIR, name + ".gif");
  if (!existsSync(file)) return "";
  const b = readFileSync(file);
  return `<img class="film" src="assets/gif/${name}.gif" width="${b.readUInt16LE(6)}" height="${b.readUInt16LE(8)}" alt="${esc(label)}" loading="lazy">`;
}
const enemyName = spaced;
// How big the game draws one, to the nearest whole pixel.
const size = (e) => Math.max(1, Math.round(e.scale));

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
    `A halo sent every ${s.cooldown}s at whoever is on the screen, worn for ${s.halo_duration}s. Each calls down a beam of ${s.damage} at wave 1 as it goes on and again every ${s.beat}s, and a haloed enemy hits you ${share(1 - s.humble)} softer.`,
  SpiderCompanion: (s, c) =>
    `A bite of ${s.damage} at wave 1 every ${s.cooldown}s, on enemies within ${metres(c.CHASE)} m of you. A bitten enemy keeps ${share(s.slow_mult)} of its speed for ${s.slow}s, a boss ${share(c.BOSS_SLOW)}. It is as fast as you are.`,
  GoatCompanion: (s, c) =>
    `A ram of ${s.damage} at wave 1 every ${s.cooldown}s on whatever comes within ${metres(c.GUARD)} m of you; everything within ${metres(c.SPLASH)} m of the target takes ${share(c.SPLASH_MULT)}. It charges at ${metres(c.DASH_SPEED)} m/s and walks as fast as you do.`,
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
function page({ file, title, lead, toc = [], body, nav: navFile, head = "", banner }) {
  const current = navFile || file;
  const tocHtml = toc.length
    ? `<div class="toc">${toc.map((t) => `<a href="#${t.id}">${esc(t.label)}</a>`).join("")}</div>`
    : "";
  let group = "";
  const nav = C.NAV.map((n) => {
    const label = n.group === group ? "" : `<div class="nav-group">${esc((group = n.group))}</div>`;
    const here = n.file === current;
    return `${label}<a href="${n.file}"${here ? ' aria-current="page"' : ""}>${esc(n.label)}</a>${here ? tocHtml : ""}`;
  }).join("\n      ");
  const home = file === "index.html";

  return `<!DOCTYPE html>
<html lang="en" data-page="${slug(file)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${home ? "Ricochet Ritual wiki" : `${esc(title)} · ${esc(C.SITE.title)}`}</title>
<meta name="description" content="${esc(lead.replace(/<[^>]+>/g, ""))}">
<link rel="icon" href="assets/img/family/arcane.png">
<link rel="stylesheet" href="assets/wiki.css">${head}
<script>
/* Applied before first paint so the page never flashes the wrong scheme. */
try { var t = localStorage.getItem("rr-theme"); if (t) document.documentElement.setAttribute("data-theme", t); } catch (e) {}
</script>
</head>
<body data-page="${slug(file)}"${home ? ' class="front"' : ""}>

<header class="topbar"><div class="topbar-in">
  <button class="menu-btn" id="menu-btn" aria-label="Menu">Menu</button>
  <a class="brand" href="index.html"${home ? ' aria-current="page"' : ""}>${esc(C.SITE.title)}</a>
  <div class="search-wrap">
    <input id="site-search" type="search" placeholder="Search the wiki" autocomplete="off" aria-label="Search the wiki">
    <div id="search-results" role="listbox"></div>
  </div>
  <button class="theme-btn" id="theme-btn" aria-label="Light or dark">Auto</button>
</div></header>

<div class="shell">
  <aside class="sidebar" id="sidebar">
    <nav>
      ${nav}
    </nav>
  </aside>

  <main>
    <div class="banner" style="background-image:url(assets/img/maps/${banner || C.BANNER[file] || C.BANNER[current]}.png)"></div>
    <div class="sheet">
    <div class="page-head" id="top">
      <h1>${esc(title)}</h1>
      <p>${lead}</p>
    </div>
${body}
    <footer>
      The numbers here are read straight from the game. The heading font is
      <a href="https://yukipixels.itch.io/boldpixels">BoldPixels by YukiPixels</a>
      (<a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>).
      <a href="${C.SITE.repo}">${esc(C.SITE.repoLabel || "This site on GitHub")}</a>.
    </footer>
    </div>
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
        .map((c) => `<button type="button" class="chip" data-attr="${c.attr}"${c.set ? ` data-set="${c.set}"` : ""} aria-pressed="${c.on ? "true" : "false"}">${esc(c.label)}</button>`)
        .join("")}</div>
      <span class="hits" id="page-hits"></span>
    </div>`;
}
const EMPTY = `<div class="empty" id="page-empty" hidden>Nothing matches the current filters.</div>`;

/* ═══════════════════════════════════════════════════════════════════════
   Home
   ═══════════════════════════════════════════════════════════════════ */
function homePage() {
  const groups = [...new Set(C.NAV.map((n) => n.group))];
  const lineup = D.enemies.filter((e) => !e.x.is_boss).sort((a, b) => a.unlock - b.unlock || a.k.localeCompare(b.k)).slice(0, 12);
  const body = `    <h2 id="maps">Five worlds to die in</h2>
    ${mapTiles()}

    <h2 id="contents">What is in here</h2>
    <div class="contents">
      ${groups.map((g) => `<section><h3>${esc(g)}</h3><dl>${C.NAV.filter((n) => n.group === g)
        .map((n) => `<dt><a href="${n.file}">${esc(n.label)}</a></dt><dd>${esc(n.d)}</dd>`).join("")}</dl></section>`).join("\n      ")}
    </div>

    <h2 id="what">How a run goes</h2>
    ${C.LOOP.map((l) => `<h3>${esc(l.h)}</h3>\n    <p>${l.p}</p>`).join("\n    ")}

    <h2 id="horde">Who you will meet first</h2>
    <div class="lineup">
      ${lineup.map(lineupLink).join("\n      ")}
    </div>
    <p><a href="bestiary.html">All ${D.enemies.length} enemies and bosses</a></p>`;
  return page({
    file: "index.html",
    title: "Ricochet Ritual",
    lead: "You are a wizard with one orb. Throw it at the horde, pull it back through them, and see how many waves you last.",
    body,
  });
}
const lineupLink = (e) => `<a href="bestiary.html#${slug(e.k)}">${sprite("enemies/" + e.k, enemyName(e.k), size(e))}${esc(enemyName(e.k))}</a>`;

/* ═══════════════════════════════════════════════════════════════════════
   Maps
   ═══════════════════════════════════════════════════════════════════ */
const placeName = (q) => q.n.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
function mapTiles() {
  return `<div class="maps">
      ${D.places.map((q) => `<a href="maps.html#place-${slug(q.id)}"><img src="assets/img/maps/${q.id}.png" width="1200" height="640" alt="${esc(placeName(q))}" loading="lazy"><b>${esc(placeName(q))}</b><span>${esc(q.d)}</span></a>`).join("\n      ")}
    </div>`;
}
function storyPage() {
  const para = (s) => s.split(/\n+/).map((p) => `<p>${esc(p)}</p>`).join("\n    ");
  const pages = D.story.map((p) => {
    idx(p.n, "Story", "story.html", slug(p.n), p.god || "", p.riddle || p.d);
    if (!p.god) return `    <h2 id="${slug(p.n)}">${esc(placeName(p))}</h2>
    ${para(p.d)}`;
    const q = D.places.find((x) => x.boss === p.god);
    return `    <h2 id="${slug(p.n)}">${esc(placeName(p))}</h2>
    <p><em>"${esc(p.riddle)}"</em></p>
    <details><summary>What the page says once the <a href="bosses.html#${slug(p.god)}">${esc(spaced(p.god))}</a> of the <a href="maps.html#place-${slug(q.id)}">${esc(placeName(q).replace(/^The /, ""))}</a> is beaten</summary>
    ${para(p.d)}
    </details>`;
  }).join("\n\n");
  return page({
    file: "story.html", title: "The story",
    lead: "What is written in THE BOOK on the main menu. The first four pages are open from the start. The rest are riddles, until the god each one is about has fallen.",
    toc: D.story.map((p) => ({ id: slug(p.n), label: placeName(p) })),
    body: `${pages}

    <h2 id="mages">The mages</h2>
    <p>Every god but the one in the forest keeps mages. When it falls, one of them walks out, says something, and goes home.</p>
    <h2 id="skull">The Skull knows something</h2>
    <p>The <a href="skins.html#orb-skull">Skull orb</a> has something to say about every world, and now and then about whoever else is in there with him.</p>`,
  });
}
function mapsPage() {
  const G = D.consts.ground;
  // What each has that the others do not.
  const DANGER = {
    forest: "Nothing on the ground hurts you here. There are plenty of trees, which stop enemy shots, and your orb.",
    graveyard: "On ice you slide, and the faster you walk the further. The orb slides further too.",
    ruins: `Lava takes ${G.lavaHurt} health every ${G.lavaEvery} seconds you stand in it, and drags at the orb while it rolls. A pillar with a glowing band throws the orb back ${Math.round((G.bounce - 1) * 100)}% faster than it hit.`,
    caves: `You are under solid rock: chambers with passages between them, and it is dim past what your own light reaches. The orb bounces off the rock, and no shot goes through it. Acid lies about in pools. It slows you to ${share(G.acidPace)} of your pace, and creeps up your robe while you stand in it. After ${G.acidGrace} seconds it takes ${G.acidHurt} health every ${G.acidEvery} seconds until you step out. The enemies here do not mind it.`,
    dungeon: `Spikes come up through every iron grate at once, every ${+G.spikeBeat.toFixed(1)} seconds, for ${G.spikeHurt} damage. Their tips show ${G.spikeWarn} seconds before. Some rooms have a chest: hit it with the orb and it breaks open for at least ${D.consts.chest.least} essence.`,
  };
  const sections = D.places.map((q) => {
    idx(placeName(q), "Maps", "maps.html", `place-${slug(q.id)}`, q.id, q.d);
    const v = D.events.find((x) => x.place === q.id);
    if (v) idx(v.n, "Map event", "maps.html", `event-${slug(v.id)}`, v.id, v.d);
    const lives = q.roster.map((k) => `<a href="bestiary.html#${slug(k)}">${esc(spaced(k))}</a>`);
    return `    <h2 id="place-${slug(q.id)}">${esc(placeName(q))}</h2>
    <figure><img src="assets/img/maps/${q.id}.png" width="1200" height="640" alt="A fight in ${esc(placeName(q))}" loading="lazy"></figure>
    <p>${esc(q.d)}</p>
    <table>
      <tbody>
        <tr><td>How to open it</td><td>${esc(q.opens || "Open from the start.")}</td></tr>
        <tr><td>The ground</td><td>${DANGER[q.id]}</td></tr>
        <tr><td>Boss</td><td><a href="bosses.html#${slug(q.boss)}">${esc(spaced(q.boss))}</a></td></tr>
        <tr><td>Enemies</td><td>${lives.join(", ")}. They live nowhere else.</td></tr>
        <tr><td>Event</td><td>${v ? `<a href="#event-${slug(v.id)}">${esc(placeName(v))}</a>` : "None."}</td></tr>
      </tbody>
    </table>${v ? `
    <h3 id="event-${slug(v.id)}">Event: ${esc(placeName(v))}</h3>
    <p>${C.PLACE_EVENT[v.id](v)}</p>
    <figure><img src="assets/img/maps/event-${v.id}.png" width="1200" height="640" alt="${esc(placeName(v))}" loading="lazy"></figure>` : ""}`;
  }).join("\n\n");
  const body = `    <p>
      You pick a map after the difficulty. Beating a map's boss for the first time opens the next one, and every map
      keeps its own best wave and score. No two runs are laid out the same.
    </p>
    <p>
      Three of the maps have an event. It fills a whole wave: the first on wave ${D.consts.eventEvery}, then every
      ${D.consts.eventEvery}th wave that is not a boss's. An event wave is worth ×${D.events[0].score} score. Lava and spikes hurt
      walking enemies too, but not bosses, anything that floats, or whatever was born in it.
    </p>

${sections}`;
  return page({
    file: "maps.html", title: "Maps",
    lead: "Five worlds, each with its own ground, its own enemies, its own god and its own way of getting you killed.",
    toc: D.places.map((q) => ({ id: `place-${slug(q.id)}`, label: placeName(q) })), body,
  });
}

/* ═══════════════════════════════════════════════════════════════════════
   Skins
   ═══════════════════════════════════════════════════════════════════ */
function skinsPage() {
  const price = (s) => s.beat ? `Beat the ${esc(spaced(s.beat))}` : `${s.cost} Runes`;
  for (const [w, list] of [["Wizard skin", D.skins.wizard], ["Orb skin", D.skins.orb]])
    for (const s of list) idx(s.n, w, "skins.html", `${w === "Orb skin" ? "orb" : "skin"}-${slug(s.id)}`, s.id, s.d);
  const wizards = D.skins.wizard.map((s) => `<div class="look" id="skin-${slug(s.id)}"><div class="stage"><img src="assets/img/skins/${s.id}.png" width="128" height="184" alt="" loading="lazy"></div><b>${esc(s.n)}</b>${esc(s.d)} <span class="cost">${price(s)}</span></div>`).join("\n      ");
  const orbs = D.skins.orb.map((s) => {
    const file = readFileSync(join(DOCS, "assets", "img", "orbs", s.id + ".png"));
    const n = file.readUInt32BE(16) / 40;                    // a PNG's width is at byte 16; a frame is 40 across
    return `<div class="look orb" id="orb-${slug(s.id)}"><div class="stage"><span class="sprite" style="--w:40;--h:40;--n:${n};--s:2;background-image:url(assets/img/orbs/${s.id}.png)"></span></div><b>${esc(s.n)}</b>${esc(s.d)} <span class="cost">${price(s)}</span></div>`;
  }).join("\n      ");
  const body = `    <p>
      The SHOP sign on the main menu sells these for Runes, which every finished run pays. A skin only changes how you look. You
      wear them when you play alone, and in co-op too: pick one under SKINS in the lobby. Only one wizard to a skin.
    </p>
    <h2 id="wizards">Wizards</h2>
    <p>A plain robe colour costs ${D.skins.robe} Runes. Some skins bring an orb of their own, unless you pick another.</p>
    <div class="looks">
      ${wizards}
    </div>
    <h2 id="orbs">Orbs</h2>
    <p>A plain orb colour costs ${D.skins.dye} Runes. The Skull talks to you, and the Snowbeast gets angry when you hit it.</p>
    <div class="looks">
      ${orbs}
    </div>`;
  return page({
    file: "skins.html", title: "Skins", lead: `${D.skins.wizard.length} wizards and ${D.skins.orb.length} orbs. Two of them a boss has to give you.`,
    toc: [{ id: "wizards", label: "Wizards" }, { id: "orbs", label: "Orbs" }], body,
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
        <div class="r-name" data-anchor><span>${esc(d.n)}</span></div>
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

  idx("Portals", "System", "guide.html", "portals", "portals", "The way to the next map, once its boss has fallen.");
  for (const q of D.relics) idx(q.n, "Relic", "guide.html", "relics", "relics", q.d);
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

    <h2 id="know">Good to know</h2>
    ${C.GOOD_TO_KNOW.map((l) => `<h3>${esc(l.h)}</h3>\n    <p>${l.p}</p>`).join("\n    ")}

    <h2 id="upgrades">Picking a card</h2>
    <p>
      Clearing a wave opens it. You are dealt three cards and take <b>one</b>.
      <a href="abilities.html">Utility abilities</a> are never in it: you pick one in the
      <a href="#runes">Ritual Circle</a> before the run. After every
      <b>${D.consts.shop.every}th</b> wave the
      <a href="builds.html#shop">Essence Shop</a> opens once you have chosen. Which cards you are dealt leans toward the
      <a href="families.html">families</a> you already own, and a legendary bought in the shop carries a curse.
    </p>
    <p>
      A <b>reroll</b> deals three new cards, and a <b>banish</b> removes a card for the rest of the run. You get a reroll every
      <b>${u.REROLL_EVERY_WAVES}</b> waves and a banish every <b>${u.BANISH_EVERY_WAVES}</b>, and can save up
      <b>${u.REROLL_CAP}</b> and <b>${u.BANISH_CAP}</b>.
    </p>
    <p>
      A rarer card is not always a stronger one. It just turns up less often:
      ${RARITY_ORDER.map((r) => `<code>${r} ${D.consts.rarityWeight[r]}</code>`).join(" · ")}.
      Cards at their stack cap, cards whose prerequisite you do not own, and cards that conflict
      with something you already took are all removed from the draw rather than offered and
      wasted.
    </p>

    <h2 id="drops">Staying alive</h2>
    <p>
      Enemies drop hearts, and the less health you have, the more often they do.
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

    <h2 id="places">Where you play</h2>
    <p>
      A run starts on one of <b>${D.places.length}</b> <a href="maps.html">maps</a>, picked after the difficulty. Beating a
      map's boss opens the next.
    </p>

    <h2 id="portals">Portals</h2>
    <p>
      A fallen boss leaves a portal open, to the next map this run has not been on. Stand in it for a moment to go through, whenever
      you like, or stay where you are for the rest of the run. An arrow at the edge of the screen shows the way to it. You keep your cards, your
      orbs and your companions, and the wave you were on starts again on the other side. If you leave a boss wave after
      killing the boss, that wave counts as won: you get its cards on arrival and go on to the next wave. Enemies walk around a portal and never go through it.
      In co-op one wizard going in takes the whole party along. On the last map there is nowhere left to go.
    </p>

    <h2 id="relics">Relics and the freed mages</h2>
    <p>
      The first time you beat a boss, its relic is yours for good. <b>One</b> relic can lie on the tree stump on the main menu, and every run
      starts with what it gives. Click the stump to swap it. Relics do not count in Today's run. The mages you free from the bosses' worlds stand on the main menu
      too: click one for a tip, and they will have something to say about whatever killed you last.
    </p>
    <table>
      <thead><tr><th>Relic</th><th>What it gives</th><th>From</th></tr></thead>
      <tbody>
        ${D.relics.map((q) => `<tr><td>${esc(q.n)}</td><td>${esc(q.d)}</td><td><a href="bosses.html#${slug(q.boss)}">${esc(spaced(q.boss))}</a></td></tr>`).join("\n        ")}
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

    <h2 id="glossary">Words the game uses</h2>
    <table>
      <tbody>
        ${C.GLOSSARY.map((g) => `<tr><td>${esc(g.t)}</td><td>${esc(g.d)}</td></tr>`).join("\n        ")}
      </tbody>
    </table>

    <h2 id="difficulty">Difficulty</h2>
    <p>
      You pick it first, before the map and the family, and it stays for the whole run. Records are kept with the difficulty
      they were set on.
    </p>
    <div class="rows">
      ${diffs}
    </div>`;

  return page({
    file: "guide.html",
    title: "How to play",
    lead: "Throw the orb, pull it back, stay alive. The rest is detail, and it is all here.",
    toc: [
      { id: "controls", label: "Controls" },
      { id: "loop", label: "The run" },
      { id: "know", label: "Good to know" },
      { id: "upgrades", label: "Picking a card" },
      { id: "drops", label: "Staying alive" },
      { id: "places", label: "Where you play" },
      { id: "portals", label: "Portals" },
      { id: "relics", label: "Relics" },
      { id: "runes", label: "Runes" },
      { id: "glossary", label: "Words the game uses" },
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

  // The map it lives on (Places.roster); a Small Slime lives where the Big one does.
  const on = (e) => D.places.filter((q) => q.boss === e.k || q.roster.includes(e.k) || q.roster.some((k) => ENEMY_BY_KEY[k].x.splits_into === e.k));

  function beast(e) {
    const ai = C.AI[e.ai] || { label: "", tone: "common", p: "" };
    const facts = [["Health", e.hp]];
    if (e.dmg) facts.push(["Damage", e.dmg]);
    if (e.bd) facts.push(["Blast", `${e.bd}, ${metres(e.br)} m around it`]);
    facts.push(["Speed", `${metres(e.spd)} m/s`]);
    if (e.range >= 200) facts.push(["Reach", `${metres(e.range)} m`]);
    if (e.unlock) facts.push(["First seen", `wave ${e.unlock}`]);
    if (e.ess) facts.push(["Essence", `${e.ess[0]} to ${e.ess[1]}`]);
    if (e.cap) facts.push(["At once", `${e.cap} at most`]);
    facts.push(["Found", on(e).map(placeName).join(", ") || "no map yet"]);
    const p = PIC["enemies/" + e.k];
    const extra = C.ENEMY_EXTRA[e.k] ? `<p>${C.ENEMY_EXTRA[e.k]}</p>` : "";
    const wide = p.w > 160;
    return `<div class="beast" id="${slug(e.k)}"${wide ? ' style="grid-template-columns:276px 1fr"' : ""}
        data-hay="${hay(e.k, enemyName(e.k), ai.label, C.ENEMY_NOTE[e.k], "wave " + e.unlock)}"
        data-boss="${e.x.is_boss ? 1 : 0}" ${D.places.map((q) => `data-${q.id}="${on(e).includes(q) ? 1 : 0}"`).join(" ")} data-ranged="${e.range >= 200 ? 1 : 0}">
        <div class="portrait">${sprite("enemies/" + e.k, enemyName(e.k), p.w * 2 <= 160 ? 2 : 1)}</div>
        <div>
          <h3 data-anchor><span>${esc(enemyName(e.k))}</span></h3>
          <p class="kind">${ai.label === enemyName(e.k) || e.x.is_boss ? "" : esc(ai.label)}${e.x.is_boss ? `<a href="bosses.html#${slug(e.k)}">The whole fight</a>` : ""}</p>
          <p>${esc(C.ENEMY_NOTE[e.k] || "")}</p>${extra}
          <div class="facts">${facts.map(([l, v]) => `<div><span>${l}</span><b>${v}</b></div>`).join("")}</div>
          ${e.x.is_boss ? "" : film("attack-" + e.k.toLowerCase(), enemyName(e.k) + " attacking")}
        </div>
      </div>`;
  }

  for (const e of D.enemies) {
    idx(e.x.boss_name || enemyName(e.k), "Enemies", "bestiary.html", slug(e.k), e.k, C.ENEMY_NOTE[e.k]);
  }

  const aiUsed = [...new Set(D.enemies.map((e) => e.ai))].filter((a) => C.AI[a]);
  const aiRows = aiUsed
    .map((a) => {
      const c = C.AI[a];
      const members = D.enemies.filter((e) => e.ai === a).map((e) => `<a href="#${slug(e.k)}">${esc(enemyName(e.k))}</a>`);
      return `<div class="row" id="ai-${slug(a)}" style="--stripe:var(--${c.tone})" data-hay="${hay(a, c.label, c.p)}">
        <div class="r-name" data-anchor><span>${esc(c.label)}</span></div>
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
      { attr: "", set: "where", label: "All", on: true },
      ...D.places.map((q) => ({ attr: q.id, set: "where", label: placeName(q) })),
      { attr: "boss", set: "where", label: "Bosses" },
      { attr: "ranged", label: "Ranged" },
    ])}

    <div class="lineup">
      ${ordinary.map(lineupLink).join("\n      ")}
    </div>

    <p>The numbers are for wave 1 on normal; everything gets tougher as the waves go on. Every enemy lives on one map only, and on each map they are listed in the order they start showing up.</p>
    <div class="rows">
      ${D.places.map((q) => `<h2 class="group-label" id="in-${slug(q.id)}">${esc(placeName(q))}</h2>
      ${ordinary.filter((e) => on(e).includes(q)).map(beast).join("\n      ")}`).join("\n      ")}
      <h2 class="group-label" id="bosses">Bosses</h2>
      ${bosses.map(beast).join("\n      ")}
    </div>

    <h2 id="behaviour">How each kind fights</h2>
    <p>Some enemies share the same way of fighting and only differ in their numbers.</p>
    <div class="rows">
      ${aiRows}
    </div>
    ${EMPTY}`;

  return page({
    file: "bestiary.html",
    title: "Enemies",
    lead: `${ordinary.length} kinds of enemy and ${bosses.length} bosses, standing here about as big as they are next to each other.`,
    toc: [
      ...D.places.map((q) => ({ id: `in-${slug(q.id)}`, label: placeName(q) })),
      { id: "bosses", label: "Bosses" },
      { id: "behaviour", label: "How each kind fights" },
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
      const place = D.places.find((q) => q.boss === key);
      return `    <h2 id="${slug(key)}">${esc(spaced(key))}</h2>${place ? `
    <figure><img src="assets/img/maps/boss-${key}.png" width="1200" height="640" alt="${esc(spaced(key))} in ${esc(placeName(place))}" loading="lazy"><figcaption>In <a href="maps.html#place-${slug(place.id)}">${esc(placeName(place))}</a></figcaption></figure>` : ""}
    <h3>${esc(b.sub)}</h3>
    <p>${b.lead}</p>
    <div class="facts"><div><span>Health at first</span><b>${e.hp}</b></div><div><span>Damage on touch</span><b>${e.dmg}</b></div><div><span>Speed</span><b>${metres(e.spd)} m/s</b></div>${e.ess ? `<div><span>Essence</span><b>${e.ess[0]} to ${e.ess[1]}</b></div>` : ""}</div>
    <div class="moves">
      ${b.moves.map((m) => `<div class="move">${film(`move-${key.toLowerCase()}-${slug(m.n)}`, `${spaced(key)}: ${m.n}`)}<h4>${esc(m.n)}</h4><div>${m.d}</div></div>`).join("\n      ")}
    </div>
    <p>${b.close}</p>`;
    })
    .join("\n\n");

  const body = `    <div class="note">${C.BOSS_SHARED}</div>

    <h2 id="rotation">Who comes where</h2>
    <p>
      A boss comes every tenth wave. Which one depends on the map:
    </p>
    <div class="lineup stone">
      ${rot.map((k) => `<a href="#${slug(k)}">${sprite("enemies/" + k, spaced(k), size(ENEMY_BY_KEY[k]))}${esc(spaced(k))}</a>`).join("\n      ")}
    </div>
    <table>
      <thead><tr><th>Map</th><th>Boss</th><th></th></tr></thead>
      <tbody>
        ${rot
          .map((k, i) => {
            const e = ENEMY_BY_KEY[k];
            return `<tr><td>${esc(placeName(D.places[i]))}</td><td><a href="#${slug(k)}">${esc(spaced(k))}</a></td><td>${esc(C.ENEMY_NOTE[k] || "")}</td></tr>`;
          })
          .join("\n        ")}
      </tbody>
    </table>

${sections}`;

  return page({
    file: "bosses.html",
    title: "Bosses",
    lead: "One for each map, every tenth wave. They are equally strong, and each fights in its own way.",
    toc: [{ id: "rotation", label: "Who comes where" }].concat(
      all.map((k) => ({ id: slug(k), label: spaced(k) }))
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
  return `<p>
      <b>Enemies grow.</b> Each wave adds <b>${p(s.HEALTH_SCALE)}</b> health and <b>${p(s.DAMAGE_SCALE)}</b> damage of what they had on
      wave 1, and a little speed (<b>${p(s.SPEED_SCALE)}</b>, up to ×${s.SPEED_RAMP_MAX}). Harder difficulties speed all of that up.
    </p>
    <p>
      <b>So does your orb.</b> Its damage grows by <b>${p(s.ORB_DAMAGE_SCALE)}</b> a wave: ×${(1 + 9 * s.ORB_DAMAGE_SCALE).toFixed(1)} on wave 10,
      ×${(1 + 19 * s.ORB_DAMAGE_SCALE).toFixed(1)} on wave 20. Your cards have to do the rest.
    </p>
    <p>
      <b>Bosses grow faster.</b> Each has ×${s.BOSS_HEALTH_MULT} health and ×${s.BOSS_DAMAGE_MULT} damage, and the Nth of a run also gets
      ×${s.BOSS_HEALTH_GROWTH}<sup>N</sup> health and ×${s.BOSS_DAMAGE_GROWTH}<sup>N</sup> damage. Fewer enemies come with one:
      ${Math.round(s.BOSS_WAVE_COUNT * 100)}% of a normal wave, and never more than ${s.BOSS_WAVE_ALIVE} alive at once.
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
              <div class="tier-name"><b>${esc(t.n)}</b></div>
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
        <div class="r-name" data-anchor><a href="${famPage(f.id)}" style="color:${rgb(f.col)}">${famIcon(f.id, true)}${esc(f.n)}</a><div class="tot">${cards.length} cards</div></div>
        <div class="r-desc"><div>${esc(f.d)}</div>${
          f.start && f.start.length ? `<div class="tot">Starts a run with ${starterLinks(f)}</div>` : ""
        }${
          f.traits && f.traits.length
            ? `<div class="tot"><a href="#trait-${slug(f.id)}">Traits</a>: ${f.traits
                .map((t, i) => (i === 2 ? `<b class="metal-gold">${esc(t.n)}</b>` : esc(t.n)))
                .join(" · ")}</div>`
            : ""
        }</div>
        <div class="r-meta"></div>
      </div>`;
    })
    .join("\n      ");

  const panels = fams.filter((f) => f.traits && f.traits.length).map((f) => traitPanel(f, "families.html", false)).join("\n      ");

  const body = `    <h2 id="start">Choosing a family</h2>
    <p>${C.START_NOTE}</p>
    ${familyCircle()}

    <h2 id="families">The twelve families</h2>
    <p>
      The more cards you own of a family, the more often you are dealt its others: <b>+${Math.round((fc.PULL || 0) * 100)}%</b> for each,
      up to <b>${fc.CAP}</b> cards. The family you started with gets another +${Math.round(fc.HOME * 100)}%, and so does any family you own
      <b>${fc.SET}</b> cards of (+${Math.round(fc.SET_PULL * 100)}%). Your two biggest families also <a href="builds.html#names">name your build</a>.
    </p>
    ${toolbar("Filter families, traits or cards…")}
    <div class="rows">
      ${rows}
    </div>

    <h2 id="traits">Traits</h2>
    <p>
      Own ${traitSteps()} different cards of one family and its three traits switch on: <span class="metal-bronze">bronze</span>,
      <span class="metal-silver">silver</span> and <span class="metal-gold">gold</span>. A second copy of the same card does not count, and if you
      lose a card you can lose its trait. The column on the right of the screen shows how far you are, and a card that would complete a
      trait says so.
    </p>
    <div class="traits">
      ${panels}
    </div>
    ${EMPTY}`;

  return page({
    file: "families.html",
    title: "Families",
    lead: "Every card belongs to one of twelve families. Collect enough of one and it gives you something extra.",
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
    if (u.s) meta.push(`<div class="tot">${u.cap ? `up to ${u.cap} times` : "as often as you like"}</div>`);
    if (u.req) meta.push(`<div class="dep">needs ${cardLink(u.req)}</div>`);
    return `<div class="row" id="${slug(u.k)}" style="--stripe:var(--${u.r})" data-hay="${hay(u.n, u.k, u.d, u.r)}">
        <div class="r-name" data-anchor><a href="cards.html#${slug(u.k)}" style="color:var(--${u.r})">${esc(u.n)}</a></div>
        <div class="r-desc">${PIC["pets/" + u.k] ? `<div class="with-pet">${sprite("pets/" + u.k, u.n)}<div>${esc(u.d)}</div></div>` : esc(u.d)}</div>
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
      }.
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
            `<div class="per">${u.cap ? `up to ${u.cap} times` : "as often as you like"}</div>`
          );
        }
        if (u.sr && u.sr !== r) {
          meta.push(
            `<div class="per">the next ones are <b style="color:var(--${u.sr})">${esc(u.sr)}</b></div>`
          );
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
            `<div class="per"><a href="${famPage(fam.id)}">${famIcon(fam.id)}<b style="color:${rgb(fam.col)}">${esc(fam.n)}</b></a></div>`
          );
        }
        const note = C.CARD_NOTE[u.k];
        const pet = petLine(u.k);
        return `<div class="row" id="${slug(u.k)}" style="--stripe:var(--${r})"
          data-hay="${hay(u.k, u.n, u.d, u.v, r, note, fam && fam.n)}"
          data-stackable="${u.s ? 1 : 0}" data-req="${u.req ? 1 : 0}" data-con="${u.con ? 1 : 0}"
          data-grp-rarity="${r}" data-gord-rarity="${ri}" data-ord-rarity="${ui}"
          data-grp-family="${esc(u.fam || "none")}" data-gord-family="${FAM_ORDER[u.fam] ?? 99}" data-ord-family="${famRank[u.k] ?? 999}">
          <div class="r-name" data-anchor><span>${esc(u.n)}</span></div>
          <div class="r-desc">${pet ? `<div class="with-pet">${sprite("pets/" + u.k, u.n)}<div>${esc(u.d)}</div></div>` : esc(u.d)}${pet}${note ? `<div class="tot">${esc(note)}</div>` : ""}</div>
          <div class="r-meta">${meta.join("")}</div>
        </div>`;
      })
      .join("\n      ");
    return `<div class="group-label" id="${slug(r)}" data-mode="rarity" data-grp="${r}" data-gord="${ri}">${r} <span style="opacity:.6">${list.length} cards</span></div>
      ${rows}`;
  }).join("\n      ");

  // The family headings, hidden until the reader groups by family.
  const famLabels = (D.families || [])
    .map((fam, i) => {
      const n = D.upgrades.filter((u) => u.fam === fam.id).length;
      if (!n) return "";
      return `<div class="group-label" id="group-${slug(fam.id)}" data-mode="family" data-grp="${esc(fam.id)}" data-gord="${i}" hidden>${famIcon(fam.id)}<span style="color:${rgb(fam.col)}">${esc(fam.n)}</span> <span style="opacity:.6">${n} cards. ${esc(fam.d)}</span></div>`;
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

  const body = `    ${toolbar("Find a card by name or what it does", [
      { attr: "stackable", label: "can be taken again" },
      { attr: "req", label: "needs another card" },
      { attr: "con", label: "rules another out" },
    ])}
    <div class="groupbar" role="group" aria-label="Group the cards by">
      <span class="gb-label">Group by</span>
      <button type="button" class="chip" id="group-rarity" data-group="rarity" aria-pressed="true">rarity</button>
      <button type="button" class="chip" id="group-family" data-group="family" aria-pressed="false">family</button>
    </div>

    <p>
      You are never offered a card that would do nothing for you: one you cannot take again, one that needs a card you do not
      have, or one that does not go with something you already own.
    </p>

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
    title: "Cards",
    lead: `All ${D.upgrades.length} upgrade cards. After every wave you are dealt three and take one.`,
    toc: [
      ...RARITY_ORDER.filter((r) => byRarity[r]).map((r) => ({ id: slug(r), label: r[0].toUpperCase() + r.slice(1) })),
      { id: "families", label: "By family" },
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

  const nameRows = fams.map((f) => `<tr><td><a href="${famPage(f.id)}">${famIcon(f.id)}${esc(f.n)}</a></td><td>${esc(f.adj)}</td><td>${esc(f.noun)}</td></tr>`).join("\n        ");

  // ── Curses ──
  const curseRows = (D.curses || [])
    .map((c) => {
      idx(c.n + " (curse)", "Builds", "builds.html", `curse-${slug(c.id)}`, c.id, c.d);
      return `<tr id="curse-${slug(c.id)}"><td><b>${esc(c.n)}</b></td><td>${esc(c.d)}</td></tr>`;
    })
    .join("\n        ");

  // ── Shop prices, visit by visit ──
  const priceRows = (shop.waves || [])
    .map((w) => {
      const prices = [...(shop.boostUnits || []), shop.packUnits, shop.recombUnits, shop.restockUnits];
      return `<tr><td><b>${w.wave}</b></td>${prices
        .map((u) => `<td>${Math.max(1, Math.floor(u * w.unit + 0.5))}</td>`)
        .join("")}</tr>`;
    })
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

  const body = `    <p>${C.BUILDS_NOTE}</p>

    <h2 id="shop">The Essence Shop</h2>
    <p>${C.SHOP_NOTE}</p>
    <p>
      A weak enemy gives <b>0–2</b> essence and a Stone Golem <b>3–6</b>; what each one gives is on the
      <a href="bestiary.html">Enemies</a> page. An elite gives about ${ess.eliteRolls} times as much, and a boss
      <b>${(ess.boss || []).join("–")}</b>.
    </p>

    <h3 id="family-items">What it sells</h3>
    <p>${C.FAMILY_SHOP_NOTE}</p>
    <ul>
      <li><b>A boost</b> makes one family stronger for the rest of the run. Every family has three, listed on
        <a href="families.html#families">its own page</a>, and you can buy each of them once.</li>
      <li><b>A pack</b> shows three cards of that family and you keep <b>one</b>. A legendary in it comes with a
        <a href="#curses">curse</a>.</li>
      <li><b>The Recombobulator</b> ${C.RECOMB_NOTE}</li>
      <li><b>Transmute</b> trades cards you own for a rarer one. See <a href="#transmute">below</a>.</li>
      <li><b>Reroll</b> puts new things on the shelf. It costs more each time in the same visit.</li>
    </ul>
    <p>Prices go up with the waves, and so does what you earn.${D.difficulties.filter((d) => d.priceMult).map((d) => ` On <b>${esc(d.n)}</b> everything costs ${Math.round((1 - d.priceMult) * 100)}% less.`).join("")}</p>
    <div class="scroll"><table>
      <thead><tr><th>After wave</th>${(shop.boostUnits || []).map((_, i) => `<th>Boost ${ROMAN[i]}</th>`).join("")}<th>Pack</th><th>Recombobulator</th><th>First reroll</th></tr></thead>
      <tbody>
        ${priceRows}
      </tbody>
    </table></div>

    <h3 id="essence-cards">Cards about essence</h3>
    <ul>${D.upgrades
      .filter((u) => ["DeepPockets", "BountyHunter", "Jackpot", "TipJar", "Interest", "BloodMoney",
                      "EssenceNova", "Spendthrift", "DragonsHoard"].includes(u.k))
      .map((u) => `<li><a href="cards.html#${slug(u.k)}" style="color:var(--${u.r})"><b>${esc(u.n)}</b></a>: ${esc(u.d)}</li>`)
      .join("\n      ")}</ul>
    <p>${C.ESSENCE_POWER_NOTE(ess.cards || {})}</p>

    <h3 id="transmute">Transmute</h3>
    <p>${C.TRANSMUTE_NOTE}</p>
    <table>
      <tbody>
        ${transRows}
      </tbody>
    </table>

    <h2 id="curses">Curses</h2>
    <p>${C.CURSE_NOTE}</p>
    <table>
      <thead><tr><th>Curse</th><th>Effect</th></tr></thead>
      <tbody>
        ${curseRows}
      </tbody>
    </table>

    <h2 id="names">Build names</h2>
    <p>${C.BUILD_NAME_NOTE}</p>
    <table>
      <thead><tr><th>Family</th><th>As your biggest</th><th>As your second</th></tr></thead>
      <tbody>
        ${nameRows}
      </tbody>
    </table>`;

  return page({
    file: "builds.html",
    title: "Shop and curses",
    lead: "What the Essence Shop sells, what a curse does to you, and how builds get their names.",
    toc: [
      { id: "shop", label: "The Essence Shop" },
      { id: "transmute", label: "Transmute" },
      { id: "curses", label: "Curses" },
      { id: "names", label: "Build names" },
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
        meta.push(`<div class="per">about ${m.kills} kills a cast</div>`);
        if (m.note) meta.push(`<div class="dep">${esc(m.note)}</div>`);
      } else {
        if (!/\d+ damage/.test(a.d)) meta.push(`<div class="dep">does no damage</div>`);
      }
      return `<div class="move" id="${slug(a.id)}"
        data-hay="${hay(a.id, a.n, a.d)}" data-damaging="${m ? 1 : 0}">
        ${film("ability-" + a.id, a.n)}
        <h3 data-anchor><span>${esc(a.n)}</span></h3>
        <div>${esc(a.d)}</div>
        <div class="r-meta">${meta.join("")}</div>
      </div>`;
    })
    .join("\n      ");

  const u = D.consts.upgrade;
  const body = `    ${toolbar("Filter abilities…", [{ attr: "damaging", label: "damaging" }])}

    <p>
      You can bring one. Abilities are unlocked with Runes (${D.runes.ability} each) and picked in the
      <a href="guide.html#runes">Ritual Circle</a> before the run. Press <code>F</code> to cast it. The cooldown starts once the
      effect is over.
    </p>

    <div class="moves">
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
    title: "Abilities",
    lead: "One big spell on a long cooldown. Pick it before the run and save it for when it goes wrong.",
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
        <div class="r-name" data-anchor><span>${esc(m.n)}</span></div>
        <div class="r-desc">${esc(m.d)}</div>
        <div class="r-meta">${fields}</div>
      </div>`;
    })
    .join("\n      ");

  const comps = D.compositions
    .map((c) => {
      idx(c.n, "Special waves", "waves.html", slug(c.id), c.id, c.d);
      const pool = c.pool
        .map((p) => `<a href="bestiary.html#${slug(p.k)}">${esc(spaced(p.k))}</a>`)
        .join(", ");
      return `<div class="row" id="${slug(c.id)}" style="--stripe:var(--epic)"
        data-hay="${hay(c.id, c.n, c.d, c.pool.map((p) => p.k).join(" "))}">
        <div class="r-name" data-anchor><span>${esc(c.n)}</span></div>
        <div class="r-desc">
          <div>${esc(c.d)}</div>
          <div class="tot"><b>Answer:</b> ${esc(C.COMP_ANSWER[c.id] || "")}</div>
          <div class="per">In the ${esc(placeName(D.places.find((q) => q.id === c.place)).replace(/^The /, ""))}: ${pool}</div>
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
          .map((e) => `<a href="bestiary.html#${slug(e.k)}">${esc(spaced(e.k))}</a>`)
          .join(", ")}</td></tr>`
    )
    .join("\n        ");

  const body = `    ${toolbar("Filter modifiers and special waves…")}

    <h2 id="shape">How a wave works</h2>
    <p>
      Enemies keep coming from just off the screen until the wave has sent them all, with a limit on how many are alive at once.
      Later waves and higher difficulties send more. Kill everything and the wave is over. One that falls far behind is brought back
      near you, and when three or fewer are left, arrows point to them.
    </p>
    <p>
      A wave can have <b>one</b> twist: a modifier, a special wave, or the <a href="maps.html">map's own event</a>. Never two at once.
    </p>
    ${scalingPara()}

    <h2 id="unlocks">When each enemy appears</h2>
    <p>
      Once a kind has shown up, it can come in any wave after that.
    </p>
    <table>
      <thead><tr><th>From</th><th>You can meet</th></tr></thead>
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
        .map((k, i) => `<b>${esc(placeName(D.places[i]))}</b> has the <a href="bosses.html#${slug(k)}">${esc(spaced(k))}</a>`)
        .join(", ")}.
    </p>
    ${EMPTY}`;

  return page({
    file: "waves.html",
    title: "Waves",
    lead: "When each enemy shows up, how they grow, and the twists a wave can have.",
    toc: [
      { id: "shape", label: "How a wave works" },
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
      if (a.t > 1) meta.push(`<div class="per">${a.t.toLocaleString("en")}</div>`);
      meta.push(`<div class="tot">${a.scope === "run" ? "single run" : "lifetime"}</div>`);
      if (a.md) meta.push(`<div class="dep flag"><b>HARD only</b></div>`);
      if (a.h) meta.push(`<div class="dep">hidden until earned</div>`);
      return `<div class="row" id="${slug(a.id)}" style="--stripe:var(--${
        a.md ? "warn" : a.h ? "epic" : a.scope === "run" ? "rare" : "uncommon"
      })"
        data-hay="${hay(a.id, a.n, a.d, a.stat)}"
        data-hidden="${a.h ? 1 : 0}" data-run="${a.scope === "run" ? 1 : 0}" data-hard="${a.md ? 1 : 0}">
        <div class="r-name" data-anchor><span>${esc(a.n)}</span></div>
        <div class="r-desc">${esc(a.d)}</div>
        <div class="r-meta">${meta.join("")}</div>
      </div>`;
    })
    .join("\n      ");

  const hidden = D.achievements.filter((a) => a.h).length;
  const perRun = D.achievements.filter((a) => a.scope === "run").length;

  const body = `    ${toolbar("Filter achievements…", [
      { attr: "run", label: "single run" },
      { attr: "hard", label: "HARD only" },
      { attr: "hidden", label: "hidden" },
    ])}

    <p>
      ${perRun} of them have to be done in a single run; the rest add up over all of them. ${hidden} are hidden in the game until you
      earn them, and are listed here anyway, so stop reading if you want the surprise. What you have earned is never taken back.
    </p>

    <div class="rows">
      ${rows}
    </div>
    ${EMPTY}`;

  return page({
    file: "achievements.html",
    title: "Achievements",
    lead: `All ${D.achievements.length}, the hidden ones too.`,
    body,
  });
}

/* ═══════════════════════════════════════════════════════════════════════
   Systems
   ═══════════════════════════════════════════════════════════════════ */
function systemsPage() {
  const combat = C.COMBAT.map((c) => `<h3 id="${slug(c.h)}">${esc(c.h)}</h3>\n    <p>${c.p}</p>`).join("\n    ");
  for (const c of C.COMBAT) idx(c.h, "Systems", "systems.html", slug(c.h), "", c.p.replace(/<[^>]+>/g, ""));

  const tiers = C.KILL_TIERS.map((k) => `<tr><td>${esc(k.name)}</td><td>${k.at} ${k.at === 1 ? "hit" : "hits"}</td></tr>`).join("\n        ");

  const body = `    <h2 id="combat">Combat</h2>
    ${combat}

    <h2 id="combo">Combo</h2>
    <p>
      Every hit with the orb adds to your combo, and it runs out if you do not hit anything for a while. Several cards get stronger
      with it.
    </p>
    <table>
      <thead><tr><th>Step</th><th>From</th></tr></thead>
      <tbody>
        ${tiers}
      </tbody>
    </table>

    <h2 id="score">Score</h2>
    <p>${C.SCORE}</p>

    <h2 id="sound">Sound</h2>
    <p>${C.AUDIO_NOTE}</p>`;

  return page({
    file: "systems.html",
    title: "The fine print",
    lead: "How damage, score and sound are worked out, for those who want to know.",
    toc: [
      { id: "combat", label: "Combat" },
      { id: "combo", label: "Combo" },
      { id: "score", label: "Score" },
      { id: "sound", label: "Sound" },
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
    <p>Each player picks a colour in the lobby, from the palette on their own seat, or one of their
    <a href="skins.html">skins</a> under SKINS there. No two in a party can wear the same one: what somebody else has on is
    locked. The game remembers your pick for the next party. A colour is worn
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
  "story.html": storyPage,
  "maps.html": mapsPage,
  "skins.html": skinsPage,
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

for (const f of ["wiki.css", "wiki.js", "boldpixels.woff2"]) {
  copyFileSync(join(HERE, "src", f), join(DOCS, "assets", f));
}

// GitHub Pages runs Jekyll by default, which skips files and folders beginning
// with an underscore and can rewrite what it thinks is a template. This is a
// plain static site; .nojekyll turns all of that off.
writeFileSync(join(DOCS, ".nojekyll"), "", "utf8");

console.log(
  `${Object.keys(PAGES).length} pages, ${INDEX.length} search entries, ${D.upgrades.length} cards, ${D.enemies.length} enemies, ${D.achievements.length} achievements`
);

