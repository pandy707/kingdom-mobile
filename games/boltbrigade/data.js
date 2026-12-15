/* Bolt Brigade - numbers: the march, bolts, arches, bales, imps, the gatehouse, the Moss Ogre, banners, weapons, crowns
   and the Muster upgrades. No drawing here.
   Every number is PROVISIONAL. The levels are in levels.js. */
(function (root) {
  'use strict';
  const BB = root.BB = root.BB || {};
  // the road: x from -1 (left wall) to 1 (right wall). Distance along it in paces.
  BB.MARCH = 6;        // paces a second the squad walks (it never stops)
  BB.SLIDE = 4.5;      // how fast the squad can slide across (the road is 2 wide; K6-O: was 2.4, the user wanted it quicker)
  BB.MAX = Infinity;   // the most knights a squad can have: no limit (K6-W, the user's ask; was 999)
  BB.DRAWN = 64;       // up to here every knight is drawn for sure; past it the crowd still grows, but slower than the number above it (K10-E: was a hard stop)
  // (K10-E) how wide the army is (each side of its middle; the road is 1 each side): it grows with the root of the knights up to
  // `even` of them, then a bit more every time the army doubles. It never stops growing and never quite fills the road.
  BB.ARMY = { base: 0.05, per: 0.024, even: 237, grow: 0.25, reach: 0.5, room: 0.044, rowsMax: 7, gap: 0.6, deep: 2.6 }; // reach: however wide, its middle can go at least this far to each side. room: how far apart the knights you see stand, rowsMax rows deep
  // bolts: every knight fires by itself. At most VOLLEY real bolts fly each second; with more knights each one hits harder.
  // (K10-A, harder) Fire Rate lets only a few more real bolts fly (volley x (more fire) ^ many); the rest of it goes into how hard
  // each one hits. So arches still rise on every hit, but a trained squad no longer turns each one into x7.
  // (K10-E) bolts: that many times more real bolts than VOLLEY fly for a big army, so they come from everywhere it stands. Each one
  // then counts for that much less (damage, and what it adds to an arch), so the army is not stronger for it.
  BB.BOLT = { speed: 44, range: 30, volley: 24, many: 0.3, fire: 1.6, dmg: 1, bolts: 4 };
  // arches: every bolt that hits raises the number you see: x arches by 0.01, +/- arches by 1 (K6-O: the user wants every
  // hit to count, as in the concept, where x0.05 climbs to x1.15 and -41 to +38). Only the far caps stop it: x9.99 and +999.
  BB.ARCH = { mul: 0.01, add: 1, mulRise: 99, addRise: 9999, mulCap: 9.99, addCap: 999 };
  // an arch never takes your last knight (the concept sketch floors at 1)
  BB.ARCH_FLOOR = 1;
  // bales and crates: a knight who walks into one knocks this much off its number, and is spent
  BB.PUSH = 6;
  // imps: how fast they run at you, how fast they turn toward you, how wide they are
  BB.IMP = { speed: 3.5, turn: 0.22, r: 0.06, wake: 26 };
  // crowns: a plain imp, an armoured one per 4 of its number, a bale per 5 of its number, reaching the gatehouse
  // (flag + flagPer x the level), a cartwheel stack per 40 of its number, the Moss Ogre per 20 of its number,
  // and every knight still standing at the end (at most 100 of them)
  BB.PAY = { imp: 1, armour: 4, bale: 5, flag: 20, flagPer: 5, knight: 1, stack: 40, ogre: 20, soft: 25 }; // (K10-A) soft: above this, what one thing pays grows slower (BB.worth): its numbers are far bigger now
  // (K6-O) the gatehouse at the end of every level: rows of three cartwheel stacks across the road. The level is won when you
  // reach it; then the squad crashes on through as many stacks as it can (knights are spent on them as on crates).
  // A row's stacks are gate x (1 + grow x the row). The run ends when the knights are spent or the last row is behind you.
  BB.GATE = { rows: 5, gap: 5, first: 4, grow: 0.5, w: 0.3, xs: [-0.62, 0, 0.62] };
  BB.STACK_W = 0.3;    // a cartwheel stack on the road is this wide (each side of its middle): it blocks a whole lane
  // (K6-O) the Moss Ogre: slow and wide, it walks at you down the middle. Shoot it down; if it reaches you, knights
  // are spent on it as on a crate (one per PUSH of what is left of its number).
  BB.OGRE = { speed: 1.2, turn: 0.12, r: 0.3, wake: 30 };
  // (K6-O) road banners: walk through one to lift it. Until the next arch the squad walks slower, and that arch works twice
  // (x2 makes x4, +10 makes +20, but -10 makes -20 too).
  BB.BANNER = { w: 0.15, slow: 0.6, times: 2 };
  // (K6-O) weapons: a rack on a cartwheel stack. Shoot the stack down (not walk into it) and the whole squad takes the
  // rack's weapon for the rest of the run: bolts fan out wider, and hit harder. (The user has not said yet if this is right.)
  BB.WEAPONS = [{ name: 'Crossbow', wide: 0, dmg: 1 }, { name: 'Twin crossbow', wide: 0.25, dmg: 1.25 }];
  /* ---------- (K10-A) the new things on the road. Each first shows up on its own level; levels.js says where. ---------- */
  // powder barrels: shoot one to 0 and it blasts everything near it (x across, d along) for times x its number; barrels set each
  // other off. Walk into one, or have it go off closer than near paces, and the squad loses that share of its knights.
  BB.POWDER = { w: 0.13, x: 0.6, d: 5, times: 12, near: 2.5, share: 0.35 };
  // turning arches: the two halves change places every so many seconds, from see paces away until stop paces away
  BB.TURN = { see: 40, stop: 5, warn: 0.5 };
  // swinging blades: cannot be shot. They take the knights they touch as the squad walks under.
  BB.BLADE = { w: 0.2, swing: 0.74 };
  // mud slingers: an imp on a stump. It stands still and lobs mud at where you are; a ring shows where it lands.
  BB.SLING = { wake: 28, every: 2.1, fly: 1.0, w: 0.15, share: 0.22, min: 4 };
  // the drummer: while it drums, the imps up to reach paces in front of it run this much faster
  BB.DRUM = { speed: 2.6, reach: 18, fast: 1.6, wake: 30 };
  // what is new, for the Muster and the Sergeant (the key is the item's letter; 'A4' is an arch that turns)
  BB.NEW = {
    P: { name: 'Powder barrels', say: 'Powder barrels! Shoot one and it blasts every imp near it. Never walk into one.' },
    A4: { name: 'Turning arches', say: 'A turning arch! Its halves change places. They stop just before we reach it, so watch.' },
    X: { name: 'Swinging blades', say: 'A swinging blade! Bolts do nothing to it. Walk where it is not.' },
    S: { name: 'The split road', say: 'The road splits! Pick a side before the wall, for you cannot cross until it ends.' },
    L: { name: 'Mud slingers', say: 'A mud slinger! Step out of the ring before the mud lands, then shoot the slinger.' },
    D: { name: 'The drummer', say: 'A drummer! The imps run faster while it drums. Shoot it first if you can.' },
  };
  // the Muster: four banners. Each buy is one pip; five pips make a rank. price = base x grow ^ pips bought
  BB.UPS = {
    fire: { name: 'Fire Rate', base: 40, grow: 1.32, max: 25, per: 0.1 },   // +10% bolts a second per pip
    dmg: { name: 'Damage', base: 50, grow: 1.34, max: 25, per: 0.25 },      // +0.25 damage per pip
    tithe: { name: 'Tithe', base: 60, grow: 1.36, max: 25, per: 0.15 },     // +15% crowns per pip
    knight: { name: '+1 Knight', base: 120, grow: 1.6, max: 9, per: 1 },    // one more knight at the start
  };
  BB.UP_IDS = ['fire', 'dmg', 'tithe', 'knight'];
  BB.TIME = { wipe: 0.6, card: 1.0 };
  // the causeway's tune: a brisk march
  BB.TUNE = { bpm: 116, lead: { type: 'square', vol: 0.06, filter: 2400 }, bass: { type: 'triangle', vol: 0.16 }, style: 'arp',
    chords: [['G2', 'D4', 'G4', 'B4'], ['C3', 'E4', 'G4', 'C5'], ['D3', 'F#4', 'A4', 'D5'], ['G2', 'B3', 'D4', 'G4']] };
})(globalThis);
