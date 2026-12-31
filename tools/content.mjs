// Tools/wiki/content.mjs
//
// The half of the wiki that cannot be dumped.
//
// data.json carries every NUMBER in the game, straight off the working tree.
// What it cannot carry is what those numbers mean: an AI class's behaviour
// lives in a 200-line update function, not in a field, and "why is this card
// rare" is a design decision with no representation in source at all.
//
// So everything here is hand-written and should read as such. Anything that
// could have been derived belongs in dump_main.lua instead -- if a number
// appears in this file, that is a bug waiting to drift.

export const SITE = {
  title: "Ricochet Ritual",
  tagline: "A wave-survival game about one orb, thrown and recalled.",

  // The published site's own repository. The game's repository is private, so
  // linking it from a public page would 404 for every visitor.
  repo: "https://github.com/TheLepr0s/ricochet-ritual-wiki",
  repoLabel: "This site on GitHub",
};

// The sidebar and the front page's contents. `d` is the line under the link on the front page.
export const NAV = [
  { group: "Playing", file: "guide.html",  label: "How to play", d: "Controls, how a run goes, hearts, Runes and difficulty." },
  { group: "Playing", file: "coop.html",   label: "Co-op", d: "Up to four wizards: inviting friends, and bringing them back." },
  { group: "The world", file: "story.html",    label: "The story", d: "The orb, the thief who took it, and the gods who want it back." },
  { group: "The world", file: "maps.html",     label: "Maps", d: "The five worlds, what is dangerous in each, and their events." },
  { group: "The world", file: "bestiary.html", label: "Enemies", d: "Everything that wants you dead." },
  { group: "The world", file: "bosses.html",   label: "Bosses", d: "Every attack, and how to get out of its way." },
  { group: "The world", file: "waves.html",    label: "Waves", d: "When enemies show up, wave twists, special waves and elites." },
  { group: "Your build", file: "cards.html",     label: "Cards", d: "Every upgrade card in the game." },
  { group: "Your build", file: "families.html",  label: "Families", d: "The twelve families and their traits." },
  { group: "Your build", file: "abilities.html", label: "Abilities", d: "The one you bring along and cast with F." },
  { group: "Your build", file: "builds.html",    label: "Shop and curses", d: "What essence buys, and what a build is called." },
  { group: "Extras", file: "skins.html",        label: "Skins", d: "Every wizard and orb, with pictures and prices." },
  { group: "Extras", file: "achievements.html", label: "Achievements", d: "All of them, the hidden ones too." },
  { group: "Extras", file: "systems.html",      label: "The fine print", d: "How damage, drops, score and sound are worked out." },
];

// The picture at the top of each page (docs/assets/img/maps).
export const BANNER = {
  "index.html": "forest", "guide.html": "forest", "coop.html": "event-cold", "maps.html": "graveyard", "bestiary.html": "dungeon",
  "bosses.html": "boss-FireWizard", "waves.html": "event-magma", "cards.html": "ruins", "families.html": "ruins",
  "abilities.html": "boss-SnowBeast", "builds.html": "dungeon", "skins.html": "boss-Collector", "achievements.html": "boss-ElderOak",
  "systems.html": "graveyard", "story.html": "boss-ElderOak", "join.html": "event-cold",
};

/* ── Controls ──────────────────────────────────────────────────────────────
   Read off Objects/Entities/Input/Playerinput.lua and main.lua's keypressed. */
export const CONTROLS = [
  { key: "W A S D",   act: "Move",
    note: "" },
  { key: "Mouse",     act: "Aim",
    note: "A controller works too. Every key and button can be changed in the settings." },
  { key: "Left click", act: "Throw",
    note: "Hits the orb away from you. With the Charged Shot card you can hold it to wind up." },
  { key: "Right click (hold)", act: "Pull",
    note: "Pulls the orb back to you. Let go early and it keeps its speed." },
  { key: "Space",     act: "Blink",
    note: "A short teleport, straight through enemies, trees and walls." },
  { key: "F",         act: "Ability",
    note: "If you brought one. You unlock them with Runes and pick one in the Ritual Circle before the run." },
  { key: "U",         act: "My Upgrades",
    note: "Shows every card you have." },
  { key: "Escape",    act: "Pause",
    note: "Sound, picture, controls, and options such as less shake, softer flashes and larger text." },
  { key: "F11",       act: "Fullscreen" },
  { key: "F3",        act: "Cheat menu",
    note: "For trying things out: any enemy, any card, any wave." },
];

/* ── The run, in one page ───────────────────────────────────────────────── */
export const LOOP = [
  { h: "Throw it, get it back",
    p: `You have one orb. Left click throws it, and it flies until it runs out of speed, bouncing off
        walls and enemies on the way. Hold right click to pull it back. It hits just as hard coming home, so a good
        pull is a second attack. Trees and rocks stop it, going out and coming back.` },
  { h: "Catch it",
    p: `Walk into a moving orb and you catch it. You do not have to wait until it lies still. If you let go of a pull
        early, the orb keeps the speed it had, which is how you steer it into a crowd.` },
  { h: "Clear a wave, take a card",
    p: `When everything is dead you are dealt three cards and take <b>one</b>. The next wave only starts once you have
        picked. Now and then you also get a reroll (three new cards) and a banish (never see that card again this run).` },
  { h: "Lean into a family",
    p: `Every card belongs to one of twelve <a href="families.html">families</a>. The more you own of one, the more of it
        you are offered, and with enough different cards its three <a href="families.html#traits">traits</a> switch on. You pick
        the family you <a href="families.html#start">start with</a> before the run.` },
  { h: "Spend your essence",
    p: `Kills give essence. After every fifth wave the <a href="builds.html#shop">Essence Shop</a> opens and sells boosts,
        packs and trades. A legendary bought there comes with a curse, printed on the card. What you do not spend, you keep.` },
  { h: "Beat the boss",
    p: `Every tenth wave brings the <a href="bosses.html">boss</a> of the <a href="maps.html">map</a> you are on. Beat it for the first time and the
        next map opens.` },
];

// Smaller things about a run, for the guide.
export const GOOD_TO_KNOW = [
  { h: "Your first run", p: `The first time you play, a short lesson comes before wave one. Hold Enter to skip it. TUTORIAL,
        under PLAY on the main menu, plays it again.` },
  { h: "Use the trees", p: `Shooters only fire when they can see you, and their shots stop at the first tree. They do fly over rocks and
        stumps. A Flaming Eye's beam breaks as soon as something stands between you. On easy and normal there is always room for
        two orbs between any two obstacles; on hard the woods are tight.` },
  { h: "Arrows at the edge", p: `A big arrow points to your orb when it is off the screen, with how far away it is. A red one points to
        the boss. When three or fewer enemies are left, arrows point to them too.` },
  { h: "When you die", p: `The end screen shows what killed you, who hurt you most, which cards did the most damage and your biggest hit.
        <b>See Upgrades</b> shows every card you had. Your build gets a name too, like <i>Frost Juggernaut</i>, and each name
        keeps its own records.` },
  { h: "Old runs", p: `Your last 60 runs are under HISTORY on the main menu. Click one to see its end screen again.` },
];

/* ── AI classes ─────────────────────────────────────────────────────────────
   Keyed by the MODULE NAME the dumper recovers from ENEMY_CLASS, so a class
   that gets renamed shows up as an unstyled row rather than silently keeping
   the old description. `label` is the friendly name for the badge. */
export const AI = {
  SnakeEnemy: {
    label: "Constrictor", tone: "warn",
    p: `Slithers at you, coils on the spot and springs along the lane it marks. If it lands on you it winds itself round you: you walk slower and it bites every 0.6 seconds, and <b>it does not let go until you blink</b> or it dies. Step out of the lane, or keep a blink ready.`,
  },
  MoltenRockEnemy: {
    label: "Out of the lava", tone: "warn",
    p: `Comes up through the nearest lava: the bubbles are the warning. Then it jumps at you, lands, and runs. With no lava about, it walks in like anyone else.`,
  },
  GluttonBoss: {
    label: "Boss", tone: "legendary",
    p: `A belly with a mouth in it. A tongue that hauls you in, acid that stays where it lands, and a jump. The whole fight is on the bosses page.`,
  },
  MeleeEnemy: {
    label: "Melee", tone: "common",
    p: `Walks straight at you and swings once in reach. The first swing lands almost at once, so treat its reach as something you never step into. If you stay in reach, the swings after that take their full wind-up.`,
  },
  RangedEnemy: {
    label: "Ranged", tone: "rare",
    p: `Walks into range, stops and throws fireballs that grow stronger with the waves. One that throws a fan of them hits for less with each. <b>Trees are cover</b>: a shot dies on the first tree it meets, and a shooter only fires when it can see you. Rocks and stumps are too low to stop one. When it cannot see you, it circles, then comes closer. Get close, leave, or put a tree between you.`,
  },
  BomberEnemy: {
    label: "Bomber", tone: "warn",
    p: `It never swings. It runs at you, lights its fuse 1.8 m away and goes off after a 0.45s flash. The blast reaches 2.7 m. One plain hit from the orb pops it, so hit it early. Freezing or stunning it stops even a lit fuse.`,
  },
  VampireEnemy: {
    label: "Vampire", tone: "epic",
    p: `Its bite hurts you and <b>it does not let go</b>: for a second it wraps its arms round you, backs away with you in its teeth and drinks, and every pull heals it a little. Kill it during the bite and you are free at once. After any hold ends, nothing can hold you again for 3s.`,
  },
  EvilWizardEnemy: {
    label: "Caster", tone: "legendary",
    p: `Stands still and sends a line of grasping hands to where you stood when it began. A hand that catches you holds you for 1s and hurts. Hitting it stops the spell. Come within 2 m and it uses <b>Backlash</b> instead: a blast at its own feet after 0.4s, with a hard shove. Between spells it keeps its distance, so you have to go to it.`,
  },
  FrogEnemy: {
    label: "Leaper", tone: "warn",
    p: `It comes closer in small hops, crouches, shows a green lane on the ground, then leaps along it. The lane is fixed the moment it appears and shows exactly where the leap will hurt, so step out of it. After the leap the frog stands winded, and that is your moment to hit it. It cannot jump through walls, trees or rocks: the lane stops there, and so does the frog. With too little room to leap, it hops closer instead.`,
  },
  SplitterEnemy: {
    label: "Splitter", tone: "uncommon",
    p: `An ordinary fighter until it dies. Then two smaller ones come out of it, each with part of its health. They cannot be hurt for a moment after they appear, so one explosion does not clear them all.`,
  },
  ShieldEnemy: {
    label: "Shield", tone: "rare",
    p: `Its shield covers a wide side of it and turns to face you. An orb that hits the shield does no damage and bounces off hard. Bring the orb in from behind, throw it fast enough to break through, or blink past: the shield turns quickly, but not at once.`,
  },
  ZombieEnemy: {
    label: "Mender", tone: "uncommon",
    p: `It knows it is soft. While an Infected Armor or an Amalgamation is near, it stays behind it, on the far side from you, and comes no faster than its cover does. With no one to hide behind, or when you get round to it, it walks up to you and claws at you. When something near it is hurt, it stops every few seconds, bends over backwards into an arch, and its ribs swing open and let small blue motes out of its chest. They fly to the most wounded and give each a little health. After 2.6 seconds it gets up and comes at you again. <b>A hit while it stands like that ends it.</b>`,
  },
  PlaguePriestEnemy: {
    label: "Plague", tone: "uncommon",
    p: `It never comes close. It stays at middle distance and halves your healing while you stand in its ring, and every few seconds it stops and shoots three gobs of acid at you, one after another. Trees and walls stop them, and a steady walk sideways makes them miss.`,
  },
  AmalgamationEnemy: {
    label: "Heavy", tone: "legendary",
    p: `Crawls at you and brings its claw down in front of it. Once in a long while, when you are between 3.4 and 10.8 m away and nothing stands between you, it stops and tears its own chest open. A red line shows where, and most of a second later a spine shoots out along it, straight and very fast. Step off the line, or put rock between you.`,
  },
  SlugEnemy: {
    label: "Hazard", tone: "uncommon",
    p: `The floor is its weapon. It leaves small pools of rot behind it as it walks. It stops 2.6 m short of you and never bites: from anywhere within 8.8 m it throws a ball of poison every 3 seconds at the spot where you stand. The spot is marked while the ball flies, and the ball bursts there into a big pool. Standing in a pool hurts you again and again. A pool lasts under three seconds, even after the slug is dead. It dies quickly itself.`,
  },
  FlamingEyeEnemy: {
    label: "Burning stare", tone: "epic",
    p: `It keeps its distance, winds up for more than a second, then stares, and you burn. It starts small and gets three times as hot in 4 seconds. It needs to see you: put a pillar or a wall between you, or walk out of its 7.6 m, and it starts over from the bottom.`,
  },
  CandleEnemy: {
    label: "Hopper", tone: "uncommon",
    p: `A shooter that moves in jumps, like the Frog. It only shoots while it stands on the ground, so watch it when it lands.`,
  },
  ElderOakBoss: {
    label: "Boss", tone: "legendary",
    p: `The slow one, with the ground on its side: roots under your feet, arms of leaves, a closing
        ring of thorns, and a long arm for anyone who stands too close.`,
  },
  SnowBeastBoss: {
    label: "Boss", tone: "legendary",
    p: `Everything he does lands somewhere you were shown first: lobbed snowballs, lanes of ice
        that stay standing, a leap, and a cone of freezing breath that follows you.`,
  },
  FireWizardBoss: {
    label: "Boss", tone: "legendary",
    p: `Three phases, with a flash as each new one begins. From far away it uses patterns of fire in a fixed order, so you can learn the fight.`,
  },
  RevenantBoss: {
    label: "Boss", tone: "legendary",
    p: `The fast one. Dashes one after another, a leap, the Phantom Cross and the Reaper's Wheel. It never shoots, and trees and rocks do not stop anything it does.`,
  },
  CollectorBoss: {
    label: "Boss", tone: "legendary",
    p: `The thief. It takes your three best cards when it arrives and keeps away from you for the whole fight, with fans of coins that trees stop, a grab that pulls you in, and chests and money bags that burst around you. Kill it and every card comes back.`,
  },
};

/* ── One line each on what a type is FOR ────────────────────────────────── */
export const ENEMY_NOTE = {
  Snake:      "Slithers up fast, coils and jumps at you. If it lands it wraps itself round you, slows you and keeps biting. Blink to shake it off.",
  ThornVine:  "The forest's shooter. It creeps along on its roots, and spits one thorn at a time.",
  Snowman:    "Drags himself up to you, then brings his head and both arms down on you. He only fights up close, so keep walking.",
  LivingArmor: "A suit of armor with nobody in it, half melted and kept standing by the lava inside. It winds up behind itself and sweeps its sword right across the front of it.",
  MoltenRock: "Jumps out of the lava at you. Bubbles come up where it is about to. Fast, and it falls apart at a touch.",
  PapaMoltenRock: "What the little ones call when they are losing. Slabs of rock with lava between them and a small volcano on its back. It rears up on its hind legs and drops both fists, and the ground splits: a lot of health, a very heavy hit, and slow feet.",
  InfectedArmor: "Whoever wore this armor is gone, and it is full of acid now. Slow, and only dangerous up close: it swings its spiked club right round with both hands and brings it down, and what is on it poisons you. Then it needs a second to lift it again.",
  Amalgamation: "A dozen bodies that became one, and it did not stop when it was done. It walks on five legs that were never its own, with more eyes than anyone has counted, and it is full of acid that runs out of all of it. The heaviest thing in the caves: never let it get close. An elite one swings slower. Very rarely, from a distance, it tears its chest open and shoots a spine at you: a red line shows where.",
  Glutton:        "The Infected Caves' boss. A god that never stopped eating, with a crown, a halo and tentacles of its own infection. The mouth is on his belly, and so is the tongue.",
  Mushroom:   "The first thing you meet. It walks up to you, leans back and brings its cap down on you. Two hits with a plain orb kill it.",
  Goblin:     "Small, quick and easy to kill. It crouches and its dagger glints just before it stabs, so you can step back.",
  StoneGolem: "Boulders and moss with a lot of health. It lifts both fists over its head and slams them down on you. That hurts, but you can always outwalk it.",
  FireSpirit: "Throws the burning rocks that circle it. A new rock gathers beside it before each throw. It is slow, so you can simply walk away.",
  IceSpirit:  "The Frozen Graveyard's Fire Spirit. It keeps blocks of ice around it and throws them one at a time.",
  LivingCandle: "The Dungeon's Fire Spirit. It hops after you on its dish and throws the flame off its own wick, but only while it is on the ground. When the torches go out, its flame still lights the floor.",
  Wisp:       "An angry flame under an iron cap. It keeps up with you and shoots from far away. It rears back and breathes in before it spits.",
  Bomber:     "Runs at you with a bomb over its head and blows itself up. Kill it early, or get out of the red circle.",
  Vampire:    "Bites, holds on, and drags you along while he drinks, healing himself. He throws his cloak open into a pair of wings just before he bites. Move then.",
  EvilWizard: "Casts from far away. Standing next to him is no safer: anyone too close gets hit by his backlash.",
  Frog:       "Shows you a green lane, then leaps down it. Step out of the lane and hit it while it catches its breath.",
  BigSlime:   "Hops at you and throws its weight around. When it dies it comes apart into two Small Slimes, so kill it with some room around you.",
  SmallSlime: "Half of a Big Slime: quicker, weaker and in a hurry. It never comes by itself.",
  Orc:        "Holds up a shield that turns to face you and throws your orb back. Hit him from behind, or hit him very fast. His axe hits hard.",
  Zombie:     "Hides behind Infected Armors and Amalgamations and comes on slowly with them. Alone, it claws at you. Now and then it bends over backwards, opens its ribs and sends blue motes out of its chest to mend whoever is hurt near it. Hit it then. There are never more than two at once.",
  Slug:       "It never bites. It keeps its distance and throws balls of poison at you, and leaves a trail of slime behind it that poisons you too. Poison hurts once a second for three seconds. While you have it, your health bar is purple.",
  FlamingEye: "Stays back and stares, and its stare burns. The longer it looks at you, the more it burns. Put something between you and it starts over.",
  PlaguePriest: "While you stand in its ring you heal only half as much. It also shoots acid at you, three gobs one after another, and they poison. The game says HEALING HALVED next to your health bar.",
  ElderOak:       "The Mossy Forest's boss. Slow, and it warns you well ahead, but the ground itself fights for it.",
  SnowBeast:      "The Frozen Graveyard's boss. Every attack is shown first, and each one covers a different shape.",
  FireWizard: "The Ember Ruins' boss. A burning robe with a beard of fire. It walks slowly and fights from far away.",
  PaleRevenant:   "Belongs to no map: it only comes from the F3 developer menu. It is fast and dashes in straight lines.",
  Collector:      "The Dungeon's boss. It takes your three best cards and keeps them until it dies.",
};

/* Facts about a type that live in its AI file rather than its data row, and so
   would otherwise be invisible. Only where there is something to say. */
export const ENEMY_EXTRA = {
  Bomber:       "The bomb swells and glows for 0.45 seconds before it goes off.",
  PaleRevenant: "It goes straight through trees and rocks, so nothing on the map protects you from it.",
  Slug:         "It drops slime by how far it walks, so one that is stuck does not pile it up. The pool from a thrown ball is the big one, and slime stays for a moment after the Slug dies.",
};

/* ── Cards: facts that live in code rather than on the card ────────────────
   Keyed by card key. Only where the card text leaves out something a player
   would want to know. */
export const CARD_NOTE = {
  TwinOrbs:    "The second orb matches the first's size, Heavy Orb included, and drops Overload when it ends. The second orb's direct hits deal 30% more.",
  Thunderclap: "Needs a real bounce: a wall touched slower than the orb's damage speed does nothing, as with Carom and Fracture.",
  BlackHoleCore: "Stacks up to three: 3 m at one card, 4.1 m at two, 5.2 m at three. The pull and the grind are as strong at the centre at every size and fade to nothing at the rim, so a wider well also pulls harder at any given distance, not just further. The grind, 9 a second at the centre, is a wave-1 figure that grows with the waves.",
  OwlCompanion:  "Its numbers above are read from the game. It holds the scream until there is something near enough to hear it. Tailwind makes it up to +30% speed, Piercing Scream up to 2.5s of stun, Far Cry up to 12.8 m.",
  SpiderCompanion: "What a Beast run starts with. It goes for the nearest enemy that is not slowed yet, and keeps close to you when there is nobody to bite. Its slow counts for every card that asks for a slowed enemy.",
  DemonCompanion: "Its numbers above are read from the game. Its damage rides the enemy health curve, every swipe rakes the enemies around its target as well, and the curse multiplies damage from every source, the orb included; Curse Potency tops out at ×2.15. It goes for the nearest enemy that is NOT cursed yet, changing target the moment its swipe marks one; only when everything in reach is cursed does it renew the curse closest to running out. It walks round trees, not through them.",
  OrbitMode:     "A shard's hit carries the orb's standing bonuses — Berserker, Blood Pact, Momentum, Adrenaline, Rampage, Last Stand — can crit through Critical Mass, and grows with the square root of the enemy health curve (about ×1.9 by wave 20). Per-throw bonuses like Charged Shot and Comet do not apply: the ring is not a throw.",
  Quickening:    "+9 move speed a stack, so ten stacks is +90 (+45%). A hit costs 4 stacks.",
  Seeker:        "An epic to find, a rare to stack: once you own one, further copies are drawn at rare odds and in a rare frame. A redirect relaunches the orb at no less than 8 m/s and looks 9.2 m for its next target, up to five redirects a throw.",
  Backhand:      "A swing that meets the orb while it is still flying at you (faster than 1.2 m/s) counts too, judged per orb, so you can rally it: slap it back, it returns, slap it again. An orb already heading away does not count, so swinging twice cannot bank a second bonus.",
  MagneticGrip:  "Pulls the orb home until it is within 0.8 m of you (inside swing reach), then brakes it to rest there.",
  ReserveCharge: "Your F ability holds two charges, and the cooldown refills one at a time whenever you are below two, so while one charge sits ready the other is already coming back. Spending the spare mid-refill does not restart the clock. Only offered once an ability is in the slot, and a newly swapped-in ability arrives with both charges. The ability bar shows the count after its name.",
  SecondWind:    "It puts you back on 30 HP and makes you invulnerable for 3 seconds: no damage and no roots, shown as a golden shell that flickers in its last second. The window is its own timer, so the Evil Wizard's hand, which wipes your ordinary iframes when it grabs you, cannot cut it short. The blast's 90 is a wave-1 figure that grows with the waves.",
  LifeSteal:     "Heals on the KILL — 2 HP for every enemy the orb kills — not on every hit.",
  Overflow:      "Only half of any overheal becomes shield. Shields hold at most 30 (Guardian's Steadfast boost adds 15) and never drain — see Staying alive on How to play.",
  IronSkin:      "On top of the 2s everyone gets after a hit, up to three stacks.",
  SafeHands:     "0.6s of invulnerability on every catch, without having to be hit for it.",
  GoatCompanion: "Its numbers above are read from the game. It rams whatever comes near you — always whatever is closest to you, switching mid-charge if something else gets nearer — and shoves the target hard, straight away from you; everything beside it is shoved the same way by the same share it takes of the damage. Between rams it walks beside you, and stands when you stand. It has no daze of its own: Concussion adds one, and the shove plays under the daze rather than after it. It walks round trees, not through them.",
  AngelCompanion: "Its numbers above are read from the game. It keeps to your right shoulder, faces the way you do, and lifts a hand to send its halo over in a high arch to the nearest enemy without one; another lights up over its head. A haloed enemy hits you softer, its shots included. In all it is worth as much as the Demon: the Demon makes everything you do hit harder, the Angel strikes by itself and softens what hits you.",
  AngelPass:     "The nearest three without a halo, and each of them is struck as its halo lands, so a crowd of the nearly dead can go down one after another.",
  GoatDamage:    "+7 is a wave-1 figure and rides the wave like the ram itself. Each stack also gives 20% more rams, down to a 0.4s floor between them.",
  GoatDaze:      "The goat's only daze. Everything a ram reaches is dazed, the target and the splash, 0.5s a stack up to 1.5s; bosses stay capped at 0.2s. A dazed enemy takes 15% more damage for as long as the daze lasts.",
  Boomerang:     "The return cannot be cancelled, and a throw that has not come home sets off again by itself. The return counts as a recall — Static Charge lets go when it starts, Tether and Gravity Snap work on the way, Volatile Core goes off on its first hit — but it does not spend the recall cooldown.",
  RaiseDead:     "A risen enemy fights the way it did alive: a Slug lobs its ball and leaves pools, a Fire Spirit shoots, an Evil Wizard sends its hands, a Zombie heals you. None of it can hurt you. With nothing to fight near it, it walks back to you.",
  WreckingBall:  "The 20% slow applies to the throw and the recall alike (a recall tops out at 6.1 m/s instead of 7.6).",
  Shatter:       "A freeze is not the rare state it sounds: Freezing Shot re-freezes on every second hit, so a body you keep hitting stays frozen.",
  Bowling:       "The orb shoves twice as hard with it. What a thrown body strikes takes the full hit, and the thrown body hurts itself once: the hit again, off scenery or off another enemy.",
  DeathNova:     "18 is a wave-1 figure: it grows with the waves like enemy health, as the companions and abilities do.",
  VolatileCore:  "20 is a wave-1 figure that grows with the waves. It goes off on the first enemy the returning orb hits, once a recall; a recall that hits nothing does nothing. A Boomerang return sets it off too.",
  StaticCharge:  "A recall spends only the charges it actually fires — one per enemy within 6.4 m of the orb — and keeps the rest.",
  ChainLightning: "Stackable: each copy after the first adds one jump, 1.5 m of reach and 5 damage a jump. 12 a jump is a wave-1 figure that grows with the waves.",
  CursedGlass:   "8 a shard is a wave-1 figure that grows with the waves. Each shard homes on the nearest enemy within 6.4 m and cuts up to two.",
  Fracture:      "Each shard homes on the nearest enemy within 6.4 m and cuts up to two.",
  Firestorm:     "A spread burn is as strong as the burn it came from. Every half second, each burning enemy lights its 2 nearest unburnt neighbours.",
  Combustion:    "A burn that keeps being topped up keeps counting, so the burst is everything it dealt since it was lit.",
  ColdStorage:   "Cold Storage's own payout is not banked, and an enemy that dies while frozen takes its bank with it.",
  StormSurge:    "The first chain is ordinary Chain Lightning. The arcs after it deal 25% of the hit that set the chain off, or a normal arc's damage if that is more, ignore the chain cooldown, and never strike the same enemy twice in one surge, the enemy the orb struck included.",
  GroundedOrb:   "At rest means slower than 0.8 m/s, not being recalled, and more than 1.6 m from your hand.",
  PerfectEdge:   "At 160% crit chance from other cards, it makes 200%: every hit lands two criticals.",
  FlowState:     "Never offered alongside On the Beat, which pays out as the combo timer runs low.",
  HeadStart:     "5% rounds down, so a combo under 20 still falls to nothing.",
  Exsanguinate:  "Each stack ticks for Open Wound's 5 a second, doubled by Bloodbath (Blood III). It does not grow with the waves.",
  RiftStep:      "25 is a wave-1 figure that grows with the waves.",
  Executioner:   "Judged on what a direct hit LEAVES: a hit that would drop an enemy under 15% of its max health (a boss: 5%) kills it instead, after curses and every other multiplier.",
  Rupture:       "30 is a wave-1 figure that grows with the waves.",
  Thornmail:     "22 is a wave-1 figure that grows with the waves.",
  PhaseShot:     "Cannot be held with Juggernaut: Juggernaut already lets every enemy through.",
  ColdSnap:      "Offered only once you own something that chills or freezes (Freezing Shot, Frozen Court, Hoarfrost, Absolute Zero, Temporal Rift or Tether).",
  Tether:        "24 damage every 0.36s to everything on the cord, 67 a second at wave 1 and growing with the waves, and the slow is ×0.70 for 0.8s.",
  VoidPulse:     "14 a ring is a wave-1 figure that grows with the waves.",
  OrbFire:       "20 a second is a wave-1 figure that grows with the waves.",
  TemporalRift:  "The bleed, 7 a second, is a wave-1 figure that grows with the waves.",
  Frostbite:     "The nova's 30 is a wave-1 figure that grows with the waves.",
  Resonance:     "The detonation's 45 is a wave-1 figure that grows with the waves.",
  StaticField:   "6 a pulse is a wave-1 figure that grows with the waves.",
};

/* ── Place events ──────────────────────────────────────────────────────────
   Keyed by event id; `v.t` is the event's own tuning, from PlaceEvents.lua. */
const m = (px) => +(px / 50).toFixed(1);
export const PLACE_EVENT = {
  magma: ({ t }) => `The mountain throws a handful of rocks every ${t.EVERY}s, ${t.COUNT} at first and more in later
    waves. Red marks show where they will land ${t.FALL}s ahead. One does ${t.HURT} to you, or
    ${Math.round(t.ENEMY * 100)}% of its health to an enemy, and leaves a pool that burns for ${t.POOL}s.`,
  cold: ({ t, burn }) => `You freeze away from the campfires: slower and slower, up to ${Math.round(t.SLOW * 100)}%, and after
    ${t.FREEZE}s frozen through, which costs ${t.BITE} health every ${t.BITE_EVERY}s. ${t.FIRES} fires burn at once, each warms
    ${m(t.RANGE)} m round it, and each burns down after ${burn[0]} to ${burn[1]}s and is lit again somewhere else. Arrows point to them,
    and one that is about to go out counts down its last ${t.WARN}s.`,
  dark: ({ t }) => `Every torch and candle goes out, comes back for a moment, and goes out again: dark for
    ${Math.round(t.SHARE * 100)}% of every ${t.CYCLE}s. In the dark you see ${m(t.SEE)} m round you, and a little round
    your orb and every Living Candle.`,
};

/* ── Bosses ─────────────────────────────────────────────────────────────── */
export const BOSSES = {
  ElderOak: {
    sub: "The Mossy Forest's boss",
    lead: `A tree that has had enough, and the first boss most players meet. It is slow and everything
           it does is told well ahead, but the ground is on its side.`,
    moves: [
      { n: "Roots", d: `Both fists into the earth, and roots come up under your feet one after another —
                        5, 7, then 10 of them as phases fall — each where you stood a moment before.
                        Keep walking. Caught by one, you are held for about half a second. A root
                        stands there a while after it comes up.` },
      { n: "Leaves", d: `It shakes its crown and leaves wind out from it in three, four, then five
                         arms. Go round with them.` },
      { n: "Thorns", d: `A ring of brambles closes round you with one way out, marked a second ahead.
                         Take it, or stay in for the four or five seconds it stands and dodge what
                         comes next in there. Your orb bounces off the brambles.` },
      { n: "Acorns", d: `Shaken out of its crown onto marked spots, one of them always on you: 5, 7, then 10.
                         Brambles spring up for a moment where they land.` },
      { n: "Hunt", d: `A root goes after you under the ground, breaking out behind you as you run. It is a
                       little faster than you but turns slowly, so cut back past it. Two of them from
                       phase two.` },
      { n: "Sweep", d: `Stand too close and a long arm comes right across the front of it, and throws
                        you back.` },
      { n: "The end", d: `It sinks into the ground, and what is left is a bush with its dead face in it. Anyone standing there is pushed out of the way, and from then on it blocks the way like any other tree.` },
    ],
    close: `Beating it for the first time opens the Frozen Graveyard.`,
  },
  SnowBeast: {
    sub: "The Frozen Graveyard's boss",
    lead: `Everything he does lands somewhere you were shown first, and each attack asks you to leave
           a different shape.`,
    moves: [
      { n: "Snowballs", d: `Three, four, then six lobbed at marked circles, one of them always on you.
                            From phase two they break into shards where they land.` },
      { n: "Spikes", d: `Both fists into the ground, and ice runs out along marked lanes: one, three,
                         then five of them. The spikes stand for about two seconds and hurt whoever
                         touches them until they are gone.` },
      { n: "Boulder", d: `He rolls a great ball of snow down a marked lane at you: once, twice, then three
                          times. It breaks on the first solid thing it meets, so a grave is cover. From phase
                          two it breaks into shards.` },
      { n: "Rings", d: `Fists down, and ice comes up round him in two, three, then four rings, from the
                        nearest out. Each is marked first and stands for half a second. Stand between two
                        of them.` },
      { n: "Leap", d: `Up, and down on the circle he picked. Three in a row in phase three.` },
      { n: "Roar", d: `Phase two onwards. A cone of freezing breath that turns after you while he walks
                       slowly behind it. Stay in it for two thirds of a second and you freeze solid for
                       a moment.` },
      { n: "The end", d: `It throws its hands up and runs for its life on all fours.` },
    ],
    close: `Beating him for the first time opens the Ember Ruins, and gives you the <b>Yeti</b> skin and
            the <b>Snowbeast</b> orb, which are not for sale.`,
  },
  Glutton: {
    sub: "The Infected Caves' boss",
    lead: `The god the others threw their mistakes to. He is slow and he is enormous, and the mouth to watch is the one on his belly.`,
    moves: [
      { n: "Tongue", d: `A lane is marked on the ground for 0.8 seconds, and then the tongue goes down it, 12 metres of it. If it
                        touches you it sticks, and hauls you in. Blink to tear loose. If you do not, he lets go at the mouth, and you
                        have a moment to walk out before it shuts. He throws it once, twice or three times as the phases go on.` },
      { n: "Spew", d: `Gobs of acid out of the belly onto marked spots: 4, 6, then 8 of them. Each one leaves a pool where it lands,
                      so step out towards clean ground.` },
      { n: "Feelers", d: `The infection is in the ground too. Tentacles come up round you one after another, 3, 4, then 6 of
                         them, and each brings itself down across where you stood. The lane it will fall on is marked from
                         the moment the ground swells, so step out between them.` },
      { n: "Spray", d: `A long pour of acid, swept from one side of him to the other over the wide red cone he shows
                       first. Run round behind it. In phase three it comes back again.` },
      { n: "Flop", d: `He jumps, and comes down on a marked circle belly first. From phase two it also splashes gobs all round him,
                      with gaps between them.` },
      { n: "Inhale", d: `Phase three. The belly breathes in and drags everyone near towards it, and then it bites. Turn round and walk
                        away from him the whole time.` },
      { n: "The end", d: `It swells for three seconds, its skin splits, and it bursts into acid. That acid hurts nobody.` },
    ],
    close: `Keep a blink for the tongue. The pools he leaves are the real clock of this fight: lead him away from where he has already
            been. Beating him for the first time opens the last page of <a href="story.html">the book</a>.`,
  },
  FireWizard: {
    sub: "The Ember Ruins' boss",
    lead: `A robe of charred cloth that never stops burning, with two embers and a beard of fire in its hood. It moves
           at a walking pace and the whole fight is read from a distance — every attack announces itself long before it lands, and every one of them
           is survivable by moving.`,
    moves: [
      { n: "Slam", d: `A wide ground telegraph, then a shockwave. The radius and the wind-up are
                       tuned together against one rule: running must work. From the edge of its
                       own trigger range you can clear the circle on foot, without blink, in its
                       1.15s wind-up.` },
      { n: "Bolt ring", d: `A full ring of oversized bolts, one aimed at you — 8, 11 then 15 as
                            phases fall. They catch fire round him nearly a second before they leave,
                            with sparks running the way each will go. Big enough to walk between: a movement puzzle, not a
                            damage check. The bolts fly at 495px/s, fast enough that a ring has to
                            be read rather than strolled through.` },
      { n: "Alternating rings", d: `Three to five rings in quick succession, each turned half a
                                    gap from the one before, so the lane you stood in for one ring
                                    is a bolt for the next. You step sideways every ring. Each ring is shown
                                    before it leaves.` },
      { n: "Wall", d: `A line of bolts fifteen wide, aimed at you, with a two-bolt hole in
                       it. The line and its hole are drawn on the ground first and it fires exactly
                       as drawn. The hole is never where you stand and never further than you can
                       walk before it arrives, even from slam range. Two walls back to back in
                       phase three.` },
      { n: "Volley", d: `A line on the ground turns after you for 0.9 seconds. Then a fast stream of five to nine single bolts, each re-aimed at you as it
                         fires. Standing still eats every one; a steady sideways walk makes each
                         miss behind you.` },
      { n: "Spiral", d: `Phase two onwards. Two arms of bolts wound out over a second and a half.
                         The space between shots widens as they fly, so the way through is a little
                         way out, not up close.` },
      { n: "Pillars", d: `Fire comes up out of the ground in a line that walks towards you, nine pillars to a line: one line at
                          first, three from phase two. Every spot is marked at least 1.1 seconds before it burns, and a step to
                          the side is enough.` },
      { n: "The end", d: `His own fire climbs him, until there is only fire, and then not even that.` },
    ],
    close: `The telegraph lengths are the design. At a second or so of warning for every attack, the Fire Wizard is
            asking you to read it.
            The ranged patterns come in a <b>fixed order per phase</b> — ring, wall, volley,
            alternating rings in phase one — so the fight can be learned, and each new phase
            starts its rotation from the top. Everything shares one cooldown, and a pattern's own
            length is added to it, so it never does two things at once. Beating it for the first time
            opens the Dungeon.`,
  },
  PaleRevenant: {
    sub: "No place's boss",
    lead: `Only the F3 developer menu brings this one. The opposite of the Fire Wizard: nearly three times the Fire Wizard's
           speed, not one projectile, and every move a commitment you beat by moving rather than
           by standing somewhere clever.`,
    moves: [
      { n: "Dash combo", d: `Three, four, then five dashes in a row as phases fall, each with its
                             own short wind-up and a gap between. The direction locks at the
                             wind-up, so a combo is a sequence of dodges rather than one. Every dash
                             runs its full length straight through trees and rocks, and the lane is
                             drawn full length to match.` },
      { n: "Leap", d: `Goes airborne and comes down in a wide circle. The hitbox stays on the
                       ground for the whole flight — only the sprite is lifted — so what you see
                       and what hurts never disagree.` },
      { n: "Forced leap", d: `After two dash combos it must leap, even at close range.` },
      { n: "Phantom Cross", d: `Every third attack. It plants and marks two, three, then four
                                lanes that all cross at your feet, a thousand pixels long. After the
                                wind-up it slashes down the lanes itself, one after another: it
                                vanishes, reappears at the end of a lane and streaks through in a
                                tenth of a second, so the whole X lands in about half a second. It
                                goes through scenery, and the boss and its lanes are drawn over the
                                scenery for the whole attack. One hit however many lanes you stand
                                in. Step out of the X between two lanes: the wind-up is long enough
                                that walking between them clears the nearest lane even in phase
                                three.` },
      { n: "Reaper's Wheel", d: `When you are close it plants, and a spectral scythe appears
                                  pointing just past you, with arrows round a 300 / 330 / 350px
                                  circle showing which way it will turn. Then it swings one full
                                  turn. The blade starts past you, so it reaches you last: running
                                  straight out of the circle always works, even from point blank.
                                  Running the way it turns carries you across the blade.` },
    ],
    close: `Its speed is capped below the wizard's own, even at phase three, on purpose: kiting
            has to stay an answer, or the fight stops being about reading it and becomes a
            question about whether blink is up.`,
  },
  Collector: {
    sub: "The Dungeon's boss",
    lead: `The one that tests your build rather than your footwork. It arrives and <b>takes your
           three best cards</b> — highest rarity first, then whichever has done the most damage
           this run — and holds them, circling its head and named under its health bar, until it
           dies. Then every one comes back.`,
    moves: [
      { n: "The theft", d: `On arrival. It takes anything the shop's Transmute could take back
                            exactly, and companions, which it holds rather than kills (the pet
                            simply stops until it is returned). Never Twin Orbs or a Contract, and
                            never a card that something else you own depends on. A stackable card
                            goes with all its stacks.
                            <br><br>
                            You are shown what it took: a <b>THE COLLECTOR TAKES</b> banner deals
                            the three cards face up and chains them, each card circling its head
                            wears a padlock, the health bar names them in their rarity colours,
                            and your <b>[U] upgrade list</b> keeps them, dimmed and chained, marked
                            <em>held by the Collector</em>, until it dies.` },
      { n: "Coin fan", d: `Aimed fans of gold coins — 4, 5 then 6 wide, two or three rounds, each
                           round shifted half a gap. There is room to stand between two coins. Unlike the Fire Wizard's patterns these die on
                           whatever they hit: cover is a real answer here.` },
      { n: "Snatch", d: `A grab lane locked on you, drawn for 0.8s. Still inside it when it closes
                         and you are hit and yanked across the floor to its feet. Measured from the
                         same point and at the same width the lane is drawn.` },
      { n: "Vault", d: `Three, four then five chests thrown at marked spots around you, one always on
                        you. They break open where they land and the coins fly out.` },
      { n: "Bags", d: `Money bags lobbed at you, smaller and quicker than the chests, that burst the
                       same way.` },
      { n: "Spill", d: `Phase two onwards. It empties a purse at you: handfuls of coins, thrown from side to
                        side. Step through between two of them.` },
      { n: "Hoard", d: `If you are within 200px when its next attack comes up, a ring of coins
                        outward instead. It does not want you near.` },
      { n: "Blink", d: `It steps away to somewhere at range and clear of scenery, and the next
                        attack follows quickly. It also blinks out if it is stuck against
                        something.` },
      { n: "The end", d: `He goes off in a cloud of smoke. His hat comes down after him.` },
    ],
    close: `It keeps its distance and strafes, like a merchant behind a counter: the other bosses
            come to you, so this one makes you do the chasing.`,
  },
};

export const BOSS_SHARED = `All five have the same health and damage; what sets them apart is how they fight. A dead boss heals you a lot on
  the spot and adds one extra card to your next pick. Each one goes in its own way, and the wave ends when it has gone. It leaves a <a href="guide.html#portals">portal</a>
  to the next map, and the first time also its <a href="guide.html#relics">relic</a>. On <b>Nightmare</b> a boss comes every seventh wave instead of every tenth.
  <br><br>
  Only a few enemies come with a boss: there are never more than five alive at once, the boss included. Bosses can hardly be pushed
  around, but they are slow enough that you can always outrun them.
  <br><br>
  Each boss of a run is tougher than the last. Every one has ×1.3 health and ×1.15 damage, and the Nth also gets
  ×1.75<sup>N</sup> health and ×1.15<sup>N</sup> damage, on top of <a href="waves.html#shape">how all enemies grow</a>.`;

/* ── Abilities ──────────────────────────────────────────────────────────── */
export const ABI_MEASURED = {
  nuke:        { kills: "20.0", per: "0.40+", note: "ceiling — it clears the screen" },
  singularity: { kills: "18.9", per: "0.34" },
  storm:       { kills: "15.0", per: "0.33" },
  meteor:      { kills: "14.8", per: "0.33" },
  sentry:      { kills: "12.1", per: "0.30", note: "capped by shot count, not by targets" },
};

export const ABI_NOTE = `<b>The five damaging abilities are measured against each other.</b> An
  ability is a button, not a passive, so the fixture leaves the wizard completely idle — no
  swinging, no moving, orb pinned in hand — fires the ability the moment it is off cooldown, and
  counts <b>kills</b> rather than damage. Kills, because damage clamps at the target's remaining
  health and so cannot see <em>overkill</em>: a Nuke does several times a trash enemy's health.
  <br><br>
  Thunderstorm's bolts splash to a neighbour, so a bolt that lands on something already dying is
  not wasted. <b>The Nuke stays above the band on purpose</b> — it is the only ability that takes
  your weapon away for five seconds to do what it does.
  <br><br>
  <b>Six of the twelve do no damage at all</b> and come back as a row of zeros: the fixture cannot
  see them, which is not a verdict. <b>Overload</b> is in the same position for a different
  reason: it amplifies an orb this fixture never throws. All seven are covered instead by
  behavioural tests that check that pressing the button does its stated thing.
  <br><br>
  <b>Rewind</b> with nothing to rewind to does not spend its cooldown. <b>Cryostasis</b> stops a
  Bomber even once its fuse is lit. <b>Nuke</b>, <b>Meteor</b>, <b>Forcefield</b> and
  <b>Singularity</b> move enemies through the same collision as everything else, so none of them
  throws a body into a tree.`;

/* ── Designed waves ─────────────────────────────────────────────────────── */
export const COMP_ANSWER = {
  siege:        "Kill the Goblins first: they are quick and die to anything. Then go round the shields.",
  eruption:     "Watch the lava for bubbles and stand well back from it. They die to a single hit, so keep the orb moving.",
  murmuration:  "Close the distance, or swat the shots out of the air.",
  thehunt:      "Footwork. Nothing here can be out-damaged from a standstill.",
  congregation: "Target priority. Kill the Zombies and the Priests first, or the rest will not die.",
  demolition:   "Spacing. Everything on the field punishes killing it up close.",
  coven:        "Do not get chained. Every one of them is a root somewhere on the map.",
};

export const COMP_NOTE = `<b>Every entry pays for its roster.</b> A wave of nothing but Orcs
  at the normal count is not a themed wave, it is a wall — so THE SIEGE runs at a
  fraction of the usual number with a tighter concurrent cap, while MURMURATION, built from things
  that die to a glance, runs above it. A composition is a different <b>shape</b> of wave, not a
  harder one, and the score multiplier is what it pays you for the trouble.
  <br><br>
  <b>The same two safety rails as an ordinary wave still apply</b>: members are filtered against
  their own unlock waves, and the concurrent caps hold — so THE CONGREGATION cannot put four
  healers on the field however its weights fall. If every member of a rolled composition turns out
  to be locked or capped, the spawn table falls back to the normal one, because a wave that spawns
  nothing never ends.
  <br><br>
  They are <b>events</b>, not a per-wave roll: never two waves running, and never on a wave that
  already carries a modifier. Two banners at once is two things to read and no time to read
  either.`;

/* ── Drops ──────────────────────────────────────────────────────────────── */
export const DROPS = [
  { n: "Above 85% health", rate: "1.2%",   per: "per body",
    d: "You are fine, so the field stays clean. A heart here would only be walked over and wasted." },
  { n: "60 – 85%",         rate: "4.5%",   per: "per body",
    d: "Chipped. Just often enough to notice that bodies are worth walking to." },
  { n: "35 – 60%",         rate: "10%",    per: "per body",
    d: "In trouble. The wave starts paying you back for clearing it." },
  { n: "Below 35%",        rate: "20%",    per: "per body",
    d: "One in five. The band is deliberately steep at the bottom, because this is where a run is decided." },
  { n: "After wave 15",    rate: "×½",     per: "every band above",
    d: "By then a build is strong enough that a steady trickle of hearts would make it unkillable. The recap's healing average restarts here." },
  { n: "Elite kill",       rate: "×2",     per: "capped at 85%",
    d: "A fight you chose to take should pay for itself." },
  { n: "Boss kill",        rate: "2 drops", per: "guaranteed",
    d: "On top of the boss's own large heal." },
  { n: "Nightmare",        rate: "×0.7",   per: "on top of everything",
    d: "Fewer hearts, but the same third-of-max heal between waves as every difficulty." },
];

export const DROP_NOTE = `The drop rate reads your health <b>fraction</b>, so it is a rubber band
  rather than a constant. Shield drops only roll for a build that can actually hold them — without
  Overflow or Kinetic Plating there is nowhere to put the points, and a pickup that does nothing is
  worse than no pickup at all.
  <br><br>
  <b>Healing goes somewhere.</b> <code>Player:heal</code> banks the excess so Overflow can turn it
  into shield instead of letting it evaporate at the cap. Shield absorbs before health, and draws
  as plates over the bar. Mitigation — Stoneskin, Last Stand — runs through a single
  <code>mitigate()</code> funnel, so two sources cannot silently multiply into immunity.
  <br><br>
  <b>Dying stays possible late in a run.</b> A hit leaves you flashing and untouchable for
  <b>2s</b>, but a hit that holds you, like the Evil Wizard's hand, leaves you open to one more first, and
  what wears you down (lava, poison, the cold) does not wait. Shields are capped at <b>30</b> (they never drain, but never grow
  past that). Life Steal heals on kills rather than hits, Overflow converts
  half, Second Wind is 3 seconds, Ward rebuilds in 25, and every difficulty heals a third of your
  max health between waves (Easy 40%). Every heal runs through one function, so a
  <a href="bestiary.html#plaguepriest">Plague Priest</a>'s aura, the Withered curse and Blood
  Price all scale it the same way — and the death recap can count it.`;

/* ── Combat model ───────────────────────────────────────────────────────── */
export const COMBAT = [
  { h: "Being hit",
    p: `After a hit you flash for a second and a half and nothing can hurt you. The exception is an enemy that holds you: the hit that
        came with the hold does not protect you, so you can be hit once more.` },
  { h: "Hitting the same enemy twice",
    p: `An enemy cannot be hit again for a moment (0.15 seconds) by the same kind of blow. Explosions, fire and other damage from your cards
        ignore that.` },
  { h: "What you see is what hits",
    p: `Red circles, cones and lanes on the ground are drawn at exactly the size that hurts. If you stand outside, it misses.` },
  { h: "How enemies walk",
    p: `They go round trees and rocks, and a big one never tries a gap only a small one fits through. If they cannot reach you at all, they
        wait in the open until you come out. They spread into a ring around you instead of standing in a heap.` },
  { h: "A stuck orb",
    p: `If the orb gets caught between two rocks or trees, it frees itself after about a second and a half.` },
  { h: "Damage numbers",
    p: `The colour shows how big the hit was: white is small, then yellow from 20, orange from 50, red from 100, and on through pink, purple and blue to gold at 1000. From 2000 it is a rainbow. A star and an exclamation mark mean a critical hit.` },
];

/* ── Score ──────────────────────────────────────────────────────────────── */
export const SCORE = `Every kill gives score: more for a stronger enemy, more on a later wave and more with a high combo. Clearing a wave
  gives some too, and a twist or an event on it multiplies what it is worth. Records are kept for each difficulty.`;

/* ── Audio ─────────────────────────────────────────────────────────────── */
export const AUDIO_NOTE = `Every kill with the orb makes a short sound that gets higher as your combo climbs, and reaching a new step plays a
  bigger one. The only sound that falls is the one for losing your combo. You hear things from where they are, so you can tell where
  something off the screen is happening. The Frozen Graveyard and the Dungeon have songs of their own.`;

// The combo ladder: tier, the combo it starts at, and its banner.
export const KILL_TIERS = [
  { t: 1,  at: 1,   name: "COMBO" },
  { t: 2,  at: 5,   name: "NICE" },
  { t: 3,  at: 12,  name: "SLICK" },
  { t: 4,  at: 25,  name: "WICKED" },
  { t: 5,  at: 45,  name: "SAVAGE" },
  { t: 6,  at: 75,  name: "RUTHLESS" },
  { t: 7,  at: 120, name: "BRUTAL" },
  { t: 8,  at: 190, name: "UNREAL" },
  { t: 9,  at: 300, name: "LEGENDARY" },
  { t: 10, at: 500, name: "GODLIKE" },
];

/* ── Modifier field labels ─────────────────────────────────────────────── */
export const FIELD_LABEL = {
  healthMult: "enemy health", damageMult: "enemy damage", speedMult: "enemy speed",
  countMult: "wave size", spawnIntervalMult: "spawn interval", maxAliveMult: "concurrent cap",
  scoreMult: "score per kill", essenceMult: "essence per kill", allElite: "every spawn is elite", volatile: "corpses explode",
  splitAll: "everything splits on death", rampMult: "scaling rate",
  healFrac: "between-wave heal", healFlat: "between-wave heal (flat)",
  rerolls: "starting rerolls", banishes: "starting banishes",
};

export const ELITES = `Any ordinary spawn can arrive <b>crowned</b>: more health, more damage,
  a visible crown and a wider health bar, and a much better drop. They are a fight you can choose
  to take or leave, and the reward is scaled so that taking one is usually correct but never
  free. Bosses are never elite — they are already the exception to the health multipliers.
  <br><br>
  <b>The health bonus is not one number.</b> Base health across the roster spans twelve-fold, so
  a flat multiplier would charge every type the same percentage and a wildly different
  <em>absolute</em> price: an elite Stone Golem would take most of a boss fight to kill. So the bonus
  falls off with the type's <b>base</b> health on a square root: quadruple the base and the bonus
  halves, with a floor so a tank is still meaningfully tankier. It is read off the row rather
  than off the scaled figure, so the shape is identical on every wave and elites do not weaken as
  a run goes on. Anything at or below the reference keeps the full multiplier, so elite trash
  gets the whole bonus.`;

/* ── Builds & shop ─────────────────────────────────────────────────────────
   The numbers on that page come from data.json (families, curses,
   consts.family, consts.shop); this is only what they mean. */
export const BUILDS_NOTE = `You take one card a wave, and every card belongs to one <a href="families.html">family</a>. The more cards you own of a family, the more of
  it you are dealt, so your first few picks shape the run. Nothing is ever locked out, though.`;

export const BUILD_NAME_NOTE = `The end screen names your build after your two biggest families: three Frost cards and two Kinetic ones make a <i>Frost
  Juggernaut</i>. One family alone makes an <i>Adept</i>, and no cards at all an <i>Empty Hand</i>. In a tie the family listed first below
  wins. Every name keeps its own best wave, best score and number of runs.`;

export const CURSE_NOTE = `<b>A legendary bought in the Essence Shop comes with a curse</b>, out of a Family Pack or from Transmute. One you are dealt after a
  wave does not. The curse is printed on the card in red, so you know what you are getting. It lasts for the rest of the run, and two of
  the same kind add up.`;

export const START_NOTE = `The last thing you do before a run is pick a family on this circle. You start with one of its weakest cards, never one that needs
  something else first. If several fit, you get one of them at random.`;

export const SHOP_NOTE = `After every fifth wave, once you have taken your card, the <b>Essence Shop</b> opens. Every kill gives essence, whoever made it: your pets
  and a burning enemy count too, and stronger enemies give more. Chests in the Dungeon hold some as well. What you do not spend you keep, so
  you can save up for the next shop.`;

export const FAMILY_SHOP_NOTE = `The shop has a row for each of your <b>two biggest families</b> (a random one, if you do not have two yet). Each row sells a
  boost and a pack of cards. Now and then the boost is a Recombobulator instead.`;


// The epic and legendary essence cards.
export const ESSENCE_POWER_NOTE = (c) => `<b>Dragon's Hoard</b> counts what you hold against shop prices: the price of two packs in your
  pocket gives +${Math.round((c.HOARD_MAX || 0) * 100 * (1 - Math.exp(-4 / c.HOARD_K)))}%, and the more you save the closer you get to +${Math.round((c.HOARD_MAX || 0) * 100)}%. <b>Spendthrift</b> pays you for
  spending instead, so you cannot have both.`;

export const RECOMB_NOTE = `sits on the shelf now and then in place of a boost. It swaps every card you own of one family for a random card
  of the same rarity from another family, and the boosts you bought move over too. Twin Orbs, Contracts and cards that others need stay.
  You see what you got before you go back to the shop.`;

export const TRANSMUTE_NOTE = `Give up a few cards of one rarity and choose one of three from the next rarity up. The game picks which of
  your cards go, at random, and asks you to click twice. It never takes Twin Orbs, a Contract, or a card that another of your cards needs.`;

/* ── Glossary ──────────────────────────────────────────────────────────── */
/* ── Co-op ─────────────────────────────────────────────────────────────────
   Read off Utilities/net (Seats, Net, Invite), Objects/Shrine.lua and the
   lobby. The numbers come from data.json's `coop`. */
export const COOP = {
  party: `From the main menu, <b>Play → Play together → Host party</b> opens a lobby with four seats and
    <b>Copy invite link</b>. Paste the link to your friends: clicking it opens the game and
    drops them into your lobby, or they can copy it and press <b>Join from link</b> on the same
    screen, which reads it off the clipboard. Each player picks their own colour from the
    palette on their seat, or a skin they have bought under <b>Skins</b>, and their starting family with the arrows; the host picks the
    difficulty and presses <b>Start run</b>. A host still alone in the lobby gets
    <b>Play solo</b> there instead, an ordinary single-player run on that difficulty and family.
    Everyone needs the same version of the game: a different one is turned away at the door.`,
  reach: (c) => `The host's game listens on <b>UDP port ${c.port}</b> and asks the router to open
    it (UPnP); the lobby says whether that worked. A link carries every address the host might be
    reached at – its public address (from the router, or from a public STUN server when the router
    will not say), its address on the local network, and any VPN adapter's – and the joining game
    tries them all at once. <b>Join from link</b> also takes a bare address someone copied by hand.`,
  networks: (c) => [
    `<b>Share a VPN</b> (no router settings): both players install a free gaming VPN such as
      <b>Radmin VPN</b> or <b>ZeroTier</b> and join the same network; the host then hosts and copies
      the invite link as usual. The link includes the host's VPN address, so the friend just clicks it.`,
    `<b>Or forward the port</b>: on the host's router, forward <b>UDP ${c.port}</b> to the host's PC
      (the lobby shows its local address). The link already carries the public address.`,
    `<b>Every player allows the game through Windows Firewall</b>: Windows asks the first time
      you open <b>Multiplayer</b>. Tick <b>both</b> private and public networks (a VPN's network is
      often counted as public) and press Allow. If anyone misses it the party cannot connect; fix it
      in Windows Security, Firewall &amp; network protection, Allow an app through firewall.`,
    `<b>Play the same build</b>: a different version is turned away at the door, so send your friend
      the same zip you are playing from.`,
    `If someone's internet provider shares their address between customers, the router can be
      forwarded and still not be reachable; the one who can be reached should host, or use the VPN.`,
  ],
  stats: `When a co-op run ends, the game-over screen opens on <b>the party board</b>: every wizard's
    kills, score, damage dealt and taken, how often they went down and for how long, the revives they
    gave and their cards, with a title for what each did most – <i>MVP</i>, <i>Medic</i>,
    <i>Heavy Hitter</i>, <i>Punching Bag</i>, <i>Professional Spectator</i>, <i>Hoarder</i>,
    <i>Shrine Keeper</i>, or <i>Along for the Ride</i>. <b>PARTY</b> on that screen shows it again.
    Co-op runs keep their own bests, shown on the Multiplayer menu: the furthest wave for each party
    size, runs played, and the revives you have given and the times you have gone down.`,
  own: (c) => `<b>Everyone plays their own build in a shared world.</b> Each wizard has their own cards,
    essence, Essence Shop, rerolls and banishes, ability, companions, combo and score. When a wave
    ends, every wizard is dealt their own hand, and the world waits until <b>everyone</b> has
    picked (the screen says who it is waiting for). <b>[U]</b> lists your cards; <b>Tab</b>, or a
    click on a name at its top, turns to a teammate's. An enemy chases whichever wizard is nearest,
    and keeps chasing it unless another comes clearly closer, but a blast, a slam, a lane or a pool
    hurts <b>every</b> wizard caught in it, not only the one it was aimed at. A kill, and what it triggers
    (kill cards, score), goes to whoever landed it, including burns and other damage over time.
    <b>Essence is shared:</b> every kill pays every wizard a share, so over a wave each one earns
    ${c.essence}× what a wizard playing alone would, the extra enemies counted, and the first
    shop is as affordable as in a solo run. Drops go to whoever reaches them.`,
  shrine: (c) => `A wizard who goes down leaves a ghost where they fell, and a <b>shrine</b> rises
    ${Math.round(c.distMin / 50)}–${Math.round(c.distMax / 50)} m away, with a ring
    ${(2 * c.radius / 50).toFixed(1)} m across. The rest of the party revives them by doing the shrine's
    task: an <b>Offering</b> counts enemies killed inside the ring, by anyone and by anything;
    a <b>Vigil</b> counts seconds spent standing in it, and drains back at
    ${c.vigilDrain} s a second while nobody is there, so it has to be held rather than visited. A
    boss wave has no crowd to offer, so its shrines are always a Vigil. Done, the wizard stands
    up in the ring at ${Math.round(c.reviveHealth * 100)}% health with ${c.reviveGuard} s in
    which nothing can touch them. A downed player's companions stand still and out of sight
    until then. A downed player watches whoever is nearest, still picks cards
    between waves, and sees how far along their shrine is. <b>The run ends only when the whole
    party is down at once.</b>`,
  different: `<b>No hitstop:</b> one wizard's hit freezing the world would stall the other three.
    <b>The pause menu and [U] do not stop the world</b>, since it is not yours alone, and the F3
    cheat menu is off. Co-op runs are <b>not recorded</b> in your personal bests; achievements
    count what <b>you</b> did, not what a teammate did.`,
  sync: `Every machine in the party runs the whole game itself from the same seed, and the only thing
    sent is each player's controls, a few ticks ahead of when they are used. The delay is set from the
    party's ping when the run starts, and the run moves at the pace of its slowest connection:
    if someone's input is late, everyone waits for it (the screen names who). Each machine
    fingerprints its world every two seconds and the host compares them, so if the copies ever
    disagree the game says <i>out of sync</i> rather than playing on quietly wrong. Each player's
    game then writes <code>coop_report.txt</code> in its save folder
    (<code>%APPDATA%\\Ricochet Ritual</code>), with that machine's world at the moment it went out of
    step and any frames that ran slow; the two reports side by side show what differed. A player who
    leaves mid-run is out from that moment, a still ghost marked <i>(left)</i> where they stood,
    their companions with them; the rest play on.`,
};

export const GLOSSARY = [
  { t: "Direct hit", d: "The orb striking an enemy body, as opposed to an explosion, arc or aura. Most on-hit cards read direct hits only." },
  { t: "Recall", d: "Holding right click to drag the orb back. A returning orb does full damage." },
  { t: "Combo", d: "Consecutive hits inside a time window. Drops to zero if the window lapses (to half, once a streak, with Combo's third trait); several cards scale off it." },
  { t: "Elite", d: "A crowned ordinary enemy with boosted stats and a far better drop." },
  { t: "Modifier", d: "A named rule change applied to a single wave, announced by a banner." },
  { t: "Special wave", d: "A wave built from a hand-picked roster instead of the usual weighted table." },
  { t: "Starting family", d: "Picked on the circle before a run. The run starts with one of that family's weakest cards." },
  { t: "Utility", d: "The F-key ability. Unlocked with Runes and picked in the Ritual Circle before a run; you bring one at a time." },
  { t: "Stack cap", d: "How many times a repeatable card can be taken. At the cap it stops being offered." },
  { t: "Banish", d: "Removing a card from the pool for the rest of the run, rather than rerolling the screen." },
  { t: "Cover", d: "A tree between you and a ranged enemy. Its shots die on the first tree they cross (rocks and stumps they fly over), and it will not fire without a clear line." },
  { t: "Family", d: "One of twelve groups every card belongs to. Owning a family's cards makes its other cards likelier, and your two leading families name the build." },
  { t: "Trait", d: "A family's tiers, I, II and III, switched on by owning 3, 5 and 7 different cards of it (2, 4 and 6 for Kinetic; 3, 4 and 7 for Frost and Void). Never bought or picked; a card given up takes its tier with it. Shown in a column on the right of the screen." },
  { t: "Curse", d: "The downside a legendary bought in the Essence Shop comes with, printed on the card. It lasts the rest of the run." },
  { t: "Essence", d: "The Essence Shop's currency, shown top-right with a purple orb: every kill pays by how strong the enemy was, and the Dungeon's chests hold some. Carried over between shops." },
  { t: "Transmute", d: "Sacrificing random cards you own of one rarity, in the Essence Shop, for a choice of one card a rarity higher." },
];
