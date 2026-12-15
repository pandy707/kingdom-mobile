/* Tidebound - Open Sea (K5-Y): data for the .io-style mode. One big sea, you and a crowd of bot captains: collect, level up,
   grow, sink others. No DOM. Every number here is PROVISIONAL and meant to be tuned. */
(function (root) {
  'use strict';
  const TB = root.TB || (root.TB = {});
  const IO = TB.IO = {};

  // The sea (px), its islands, and the stretch by the edge where the current pushes you back.
  IO.SEA = { w: 4600, h: 4600, islands: 22, r: [55, 135], gap: 150, edge: 60, shore: 200 }; // (shore: loot is never put nearer the edge than this)
  // How many bot captains sail, and how the stronger ones are spread out: weights for the level each starts at.
  // late: every this many seconds, a captain who comes back may start one level higher (up to lateMax more).
  IO.BOTS = { count: 22, levels: [[1, 7], [2, 5], [4, 4], [6, 3], [9, 2], [12, 1]], respawn: [4, 10], late: 100, lateMax: 8 };

  // Levels. need(level): gold to collect on that level before the next one.
  IO.LEVEL = { max: 40, base: 8, step: 5, pow: 1.22, heal: 0.2 }; // (heal: hull back when you level up)
  IO.need = (lv) => Math.round(IO.LEVEL.base + IO.LEVEL.step * Math.pow(lv - 1, IO.LEVEL.pow));

  // Ship classes: your ship changes shape at these levels. len / beam: size; hull, speed and turn are the class's own
  // (upgrades add to them); masts and guns (cannons a side to begin with) show on the ship.
  IO.CLASSES = [
    { name: 'Dinghy',     at: 1,  len: 40,  beam: 18, hull: 60,  speed: 128, turn: 2.5,  masts: 1, guns: 1 },
    { name: 'Sloop',      at: 5,  len: 54,  beam: 22, hull: 95,  speed: 126, turn: 2.2,  masts: 1, guns: 2 },
    { name: 'Brig',       at: 10, len: 70,  beam: 27, hull: 145, speed: 122, turn: 1.9,  masts: 2, guns: 3 },
    { name: 'Frigate',    at: 16, len: 88,  beam: 32, hull: 210, speed: 118, turn: 1.65, masts: 3, guns: 4 },
    { name: 'Galleon',    at: 23, len: 106, beam: 40, hull: 290, speed: 112, turn: 1.45, masts: 3, guns: 5 },
    { name: 'Man-o’-war', at: 31, len: 126, beam: 48, hull: 390, speed: 108, turn: 1.3, masts: 4, guns: 7 },
  ];

  // Upgrades: one to pick every level, out of three on offer. max: how many times. per: what one gives.
  IO.UPGRADES = {
    hull:    { name: 'Oak planks',  max: 8, per: 0.16, info: '+16% hull', icon: 'hull' },
    cannon:  { name: 'More cannons', max: 5, per: 1,   info: '+1 cannon on each side', icon: 'cannon' },
    shot:    { name: 'Heavy shot',  max: 8, per: 0.12, info: '+12% cannon damage', icon: 'shot' },
    reload:  { name: 'Quick hands', max: 6, per: 0.1,  info: 'Reload 10% faster', icon: 'reload' },
    range:   { name: 'Long barrels', max: 5, per: 0.1, info: '+10% cannon range', icon: 'range' },
    sails:   { name: 'More sail',   max: 6, per: 0.06, info: '+6% speed', icon: 'sails' },
    rudder:  { name: 'Big rudder',  max: 5, per: 0.1,  info: 'Turn 10% faster', icon: 'rudder' },
    ram:     { name: 'Iron prow',   max: 6, per: 0.25, info: '+25% ram damage, and it hurts you less', icon: 'ram' },
    repair:  { name: 'Carpenter',   max: 6, per: 0.5,  info: 'Mends your hull faster', icon: 'repair' },
    hooks:   { name: 'Long hooks',  max: 4, per: 0.25, info: 'Pulls in loot from 25% further', icon: 'hooks' },
  };
  IO.UP_LIST = Object.keys(IO.UPGRADES);

  // Sailing. accel: how fast a ship gets up to speed (share of the gap a second); drag when slowing; grip: how fast it
  // stops sliding sideways. Full sail (dash): mult x speed while the bar lasts (seconds), filling back at refill a second.
  IO.SAIL = { accel: 1.6, drag: 1.1, turnSlow: 0.55, idle: 0.35, perLevel: 0.0, dash: { mult: 1.55, full: 2.2, refill: 0.28, min: 0.35 } };

  // Cannons. They fire sideways, and swing up to arc (rad) toward a ship there, leading it. dmg: one ball. A ball does
  // less to a much bigger ship: no. spread: (rad). Sinking gives the sinker share of what it had, and the rest floats.
  IO.GUN = { reload: 1.55, dmg: 8, speed: 360, range: 300, arc: 0.5, spread: 0.07, gap: 0.05, r: 4 };
  // Ramming: the bow must be pointing at them (within face rad). dmg = closing speed x k x size share; you take back of it.
  IO.RAM = { k: 0.165, face: 0.75, back: 0.4, min: 45, cool: 0.8, knock: 90, island: 0.045, islandCool: 0.7 };
  // Mending: after quiet s without being hit, share of the hull a second.
  IO.MEND = { quiet: 4, share: 0.018 };
  // New ships can't be hurt (and can't hurt anyone) for safe seconds, or until they fire.
  IO.SAFE = 3.5;

  // Floating loot: gold each is worth, how often it is found (w), and some mend the hull. count: how many float at once.
  IO.LOOT = {
    count: 230, grow: 10, pull: 62, take: 14, life: 45, // (life: how long a wreck's loot floats, s)
    kinds: {
      barrel: { name: 'Barrel', gold: 2, w: 62 },
      crate:  { name: 'Crate',  gold: 4, w: 26 },
      planks: { name: 'Planks', gold: 1, heal: 0.18, w: 8 },
      chest:  { name: 'Chest',  gold: 14, w: 4 },
    },
  };
  // Sinking a ship: bounty = base + share of all the gold it had collected, straight to you; as much again (wreck) floats there.
  IO.SINK = { base: 4, share: 0.22, wreck: 0.3, wreckMax: 26, assist: 6 };

  // Bot captains. Each has a skill from 0 to 1 that sets these between the two ends [worst, best]. react: seconds before it
  // acts on what it sees; aim: aim error (rad); think: seconds between decisions; see: how far it notices ships (px).
  // flee: hull share it runs at. gang: at most this many may hunt the same ship. fair: how much stronger than it (x) a ship
  // may be before it keeps away. kind: what it likes doing.
  IO.AI = { react: [0.65, 0.22], aim: [0.34, 0.1], think: [0.65, 0.28], see: [400, 620], flee: [0.2, 0.42], gang: 2, fair: 1.35, give: 9, bully: 2.1,
    kinds: { gunner: 5, rammer: 2, picker: 3 }, loot: 620, range: [0.55, 0.85] };

  IO.NAMES = { a: ['Salty', 'Old', 'Red', 'Grim', 'Lucky', 'Mad', 'One-Eye', 'Silver', 'Black', 'Merry', 'Iron', 'Barnacle', 'Windy', 'Rusty', 'Sly', 'Gentle', 'Stormy', 'Young', 'Copper', 'Quiet'],
    b: ['Bess', 'Finn', 'Hobb', 'Mags', 'Corrin', 'Nell', 'Tobb', 'Vane', 'Pike', 'Marrow', 'Wick', 'Jessa', 'Brine', 'Oda', 'Crake', 'Lune', 'Gull', 'Roe', 'Tamsin', 'Drake'] };
  // sail colours (yours is the first)
  IO.COLORS = ['#f4ecd8', '#c8453a', '#3f6fc4', '#3f9a58', '#d59a2c', '#8a56b8', '#2f9c9c', '#c9568f', '#5c6470', '#a8763c', '#7fa83a', '#d4733a'];

  // What you can end a run with.
  IO.KEEP = { crown: 30 }; // seconds at the top of the list for the achievement

  IO.validate = function () {
    const out = [];
    IO.CLASSES.forEach((c, i) => { for (const k of ['len', 'beam', 'hull', 'speed', 'turn', 'masts', 'guns']) if (!(c[k] > 0)) out.push('class ' + c.name + ': ' + k); if (i && !(c.at > IO.CLASSES[i - 1].at && c.len > IO.CLASSES[i - 1].len && c.hull > IO.CLASSES[i - 1].hull)) out.push('class order ' + c.name); });
    for (const [k, u] of Object.entries(IO.UPGRADES)) if (!(u.max > 0 && u.per > 0 && u.name && u.info)) out.push('upgrade ' + k);
    const ups = IO.UP_LIST.reduce((n, k) => n + IO.UPGRADES[k].max, 0); if (ups < IO.LEVEL.max - 1 + 2) out.push('not enough upgrades for every level');
    for (const [k, l] of Object.entries(IO.LOOT.kinds)) if (!(l.gold > 0 && l.w > 0)) out.push('loot ' + k);
    for (const k of ['react', 'aim', 'think']) if (!(IO.AI[k][0] > IO.AI[k][1] && IO.AI[k][1] > 0)) out.push('ai ' + k);
    for (let lv = 1; lv < IO.LEVEL.max; lv++) if (!(IO.need(lv + 1) > IO.need(lv))) out.push('level ' + lv);
    return out;
  };
})(typeof window !== 'undefined' ? window : globalThis);
