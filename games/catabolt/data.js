/* Catabolt - data. Every gameplay number lives here (all PROVISIONAL, meant to be tuned). No DOM, no Three.js:
   the rules (sim.js) and the Node tests load this. World units are metres; you (the catapult) stand at x 0, z 0,
   facing the castle down the -z axis. */
(function (root) {
  'use strict';
  const CB = root.CB || (root.CB = {});

  CB.ARENA = {
    halfWidth: 30,        // courtyard: x from -30 to 30
    back: -64,            // the castle front wall
    front: 14,            // behind you
    gates: { main: { x: 0, z: -60, w: 6 }, left: { x: -24, z: -50, w: 4 }, right: { x: 24, z: -50, w: 4 } },
    base: { r: 5.5 },     // a cube that gets this close to you hits your base (and is gone)
  };
  CB.BASE = { hp: 100 };
  CB.PHYS = {
    gravity: -20,         // a little stronger than real: snappier arcs
    sub: 2,               // physics steps per update (60 a second): 120 Hz, so fast orbs don't skip through cubes
    groundFriction: 0.55, groundBounce: 0.12, orbBounce: 0.35,
  };
  // The catapult: where shots leave from, and the pull-to-power range.
  CB.CATAPULT = {
    at: { x: 0, y: 1.7, z: -0.6 },
    speed: [7, 40],       // m/s at the weakest and strongest shot (K3-E: 16 -> 7, so you can hit cubes right in front of you)
    pitch: [4, 30],       // degrees: stronger shots throw a little higher
    yawMax: 38,           // degrees left/right of where you look
    reload: 0.45,         // seconds between shots
  };
  // The catapult's animation (K3-Q; looks only, the shot itself is unchanged). Arm angles in radians (0 = level):
  // rest = cocked and loaded; pull = how much further a full pull winds it back; stop = where it slams into the padded
  // crossbar. Times in seconds: swing up, slam and bounce, winch it back down (together about the reload time).
  // Where the camera sits behind the catapult (K3-Q): Back shows the whole catapult; Close is the old view (a setting).
  CB.CAMERA = { back: { y: 4.3, z: 6.6, lookY: 0.6 }, close: { y: 3.4, z: 3.4, lookY: 1.0 } };
  CB.CATAPULT_ANIM = { rest: -0.14, pull: 0.3, stop: 0.42, swing: 0.09, slam: 0.15, reload: 0.19 };
  CB.LOOK = { yawMax: 75, keySpeed: 70 }; // camera: how far you can turn (degrees) and how fast with A / D

  // Ammo (K3-B). punch: extra damage on a direct hit. trigger: it goes off the moment it touches anything.
  //   bolt:  unlimited. chain: lightning jumps from a cube it hits to the nearest others (how many: the Bolt upgrade
  //          level, 0 / 1 / 2 -> 0 / 2 / 3 cubes, bought in the shop in K3-C).
  //   burst: blast = everything within r takes dmg and a push (both stronger closer in).
  //   fire:  cubes within r catch fire: dps for time seconds; a burning cube sets fire to cubes it touches.
  //   frost: an ice patch (r, time): cubes on it roll at slow x speed and slide.
  //   lure:  a heart bubble (time): cubes within reach head for it instead of you; then it pops (r, dmg, push).
  //   void:  a black hole (time): pulls cubes within reach in; cubes in the core take dps; then lets go.
  CB.AMMO = {
    // reload: the catapult takes this much longer after this ball (K3-T: the free Bolt orb reloads 30% slower).
    // info: one line for the ammo bar's tooltip and the in-game shop.
    bolt:  { name: 'Bolt orb', key: '1', r: 0.45, mass: 6, punch: 1.6, drag: 0.12, color: '#3d8fe8', glow: '#1d5fb8', unlimited: true, life: 7, reload: 1.3, info: 'Unlimited. A solid hit; with the Lightning upgrade it zaps nearby cubes.',
             chain: { counts: [0, 2, 3], r: 7, dmg: 26 } },
    burst: { name: 'Burst', key: '2', r: 0.5, mass: 4, punch: 1, drag: 0.04, color: '#ffae3a', glow: '#ff7a1a', life: 7, trigger: true,
             blast: { r: 5.5, dmg: 75, push: 13 }, info: 'Explodes on touch: hurts and pushes every cube nearby.' },
    fire:  { name: 'Fireball', key: '3', r: 0.5, mass: 4, punch: 1, drag: 0.04, color: '#e8541f', glow: '#ff3a0a', life: 7, trigger: true,
             burn: { r: 3.2, time: 5, dps: 10 }, info: 'Sets cubes on fire. Burning cubes light the ones they touch.' },
    frost: { name: 'Frost', key: '4', r: 0.5, mass: 4, punch: 1, drag: 0.04, color: '#a9dcff', glow: '#5ab4ff', life: 7, trigger: true,
             ice: { r: 6, time: 9, slow: 0.3 }, info: 'An ice patch: cubes on it crawl and slide.' },
    lure:  { name: 'Lure', key: '5', r: 0.5, mass: 3, punch: 1, drag: 0.04, color: '#ff6fae', glow: '#ff2d84', life: 7, trigger: true,
             lure: { reach: 16, time: 4.5, r: 5, dmg: 40, push: 11 }, info: 'A heart bubble that pulls cubes in, then pops.' },
    void:  { name: 'Void', key: '6', r: 0.5, mass: 4, punch: 1, drag: 0.04, color: '#6a4fd8', glow: '#3b1fa8', life: 7, trigger: true,
             hole: { reach: 10, time: 3.2, pull: 34, core: 2, dps: 40, push: 5 }, info: 'A black hole: sucks cubes in and crushes the ones in the middle.' },
  };
  CB.AMMO_LIST = ['bolt', 'burst', 'fire', 'frost', 'lure', 'void'];
  // K3-R: a ball only the Campaign has (not in the levels): a heavy iron ball that hits much harder.
  CB.AMMO.heavy = { name: 'Iron ball', key: 'H', r: 0.5, mass: 8, punch: 2.3, drag: 0.1, color: '#6b6e7a', glow: '#2d2f38', life: 7, campaign: true, info: 'Heavy iron: hits much harder than a Bolt orb.' };
  CB.FAST = 2; // (K3-T) fast forward (F): the battle runs this many times as fast

  CB.START_AMMO = { burst: 3, fire: 2, frost: 2, lure: 1, void: 1 }; // (until the shop, K3-C: each level gives this)

  // Cubes. size = edge (m); hp is worn down by hard hits; dmg = Base HP lost when it gets through;
  // roll = how hard it twists itself forward (torque), spin = its top spin speed (rad/s).
  // To tip over an edge a cube needs roll > mass x 20 x size / 2. armor: damage from these sources is multiplied.
  // split: breaks into n of another type (they keep its speed). child: never comes out of a gate by itself.
  CB.CUBES = {
    red:    { name: 'Red cube', size: 1.2, mass: 2, hp: 40, dmg: 10, roll: 26, spin: 4.2, color: '#e24b4a', points: 100 },
    blue:   { name: 'Swift cube', size: 1.0, mass: 1.4, hp: 26, dmg: 8, roll: 20, spin: 7.5, color: '#2a6fd6', points: 120 },
    green:  { name: 'Splitter cube', size: 1.6, mass: 3.5, hp: 60, dmg: 15, roll: 72, spin: 3.4, color: '#4fae3a', points: 150, split: { into: 'sprout', n: 4 } },
    sprout: { name: 'Sprout', size: 0.75, mass: 0.8, hp: 12, dmg: 4, roll: 9, spin: 7, color: '#8fdc5f', points: 40, child: true },
    iron:   { name: 'Iron cube', size: 1.35, mass: 6, hp: 150, dmg: 20, roll: 90, spin: 2.3, color: '#4a4b55', points: 300,
              armor: { piece: 0.35, burst: 0.55, fire: 0.3, cube: 0.6, void: 0.7, zap: 0.6 } },
    // (K6-T) a rare purple Gem cube: breaking it drops gems. It never hurts your base (if it gets through, it just gets away).
    gem:    { name: 'Gem cube', size: 0.95, mass: 1.3, hp: 30, dmg: 0, roll: 19, spin: 7.8, color: '#9b4dff', points: 200, child: true, gem: true },
  };
  CB.CUBE_LIST = ['red', 'blue', 'green', 'iron'];
  // (K6-T) Gem cubes, ALL PROVISIONAL. Levels: first + one more every "every" levels (level 1: 1, level 30: 8), at random
  // times and gates, never after the level's last cube; each drops gems + one more every gemsEvery levels (5 to 14).
  // Endless: a wave has one with chance (chance + chanceGrow x wave, up to chanceMax), dropping gems + wave / 2 (up to gemsMax).
  // Not in the Campaign (it pays in coins).
  CB.GEMCUBE = { first: 1, every: 4, gems: 5, gemsEvery: 3, chance: 0.3, chanceGrow: 0.04, chanceMax: 0.9, gemsMax: 20 };
  CB.gemCubesFor = (i) => CB.GEMCUBE.first + Math.floor(i / CB.GEMCUBE.every); // i: the level's place in CB.LEVELS, from 0
  CB.gemsFor = (i) => CB.GEMCUBE.gems + Math.floor(i / CB.GEMCUBE.gemsEvery);
  // Damage from a hit = (impact speed - soft) x the other thing's mass x k. Pieces of a broken cube fly off and
  // can break others (chain reactions).
  // cubeHit / fragHit: extra damage when a knocked cube or a flying piece hits a cube (so chains really happen).
  // pop: a cube that breaks gives a small burst: cubes within r get dmg and a push (stronger the closer they are).
  // knocked: for this many seconds after you hit a cube, its slams into other cubes and walls hurt (chains).
  CB.DAMAGE = { soft: 2.5, k: 0.42, cubeHit: 2.5, fragHit: 6, knocked: 2.5, frags: 6, fragLife: 2.6, fragSpeed: [3, 7], fragMax: 220, fragMass: 0.35,
    pop: { r: 2.6, dmg: 12, push: 6 } };
  CB.SCORE = { combo: 2.0, comboMax: 5 }; // kills within 2 s of each other build a combo, up to x5

  // The levels (K3-C): 10 Easy, 10 Medium, 10 Hard, played in order. Each wave is [when (s), how many, cube type,
  // gate, seconds between]. Types: r red, b blue (fast), g green (splits), i iron. Gates: m main, l left, r right.
  const T = { r: 'red', b: 'blue', g: 'green', i: 'iron' }, G = { m: 'main', l: 'left', r: 'right' };
  const L = (id, name, diff, waves, extra) => Object.assign({ id, name, diff, waves: waves.map(([at, count, ty, gate, every]) => ({ at, count, type: T[ty], gate: G[gate], every })) }, extra);
  CB.LEVELS = [
    L('courtyard-1', 'The Courtyard', 'easy', [[2, 6, 'r', 'm', 1.6], [18, 8, 'r', 'm', 1.2], [34, 6, 'r', 'l', 1.3], [34, 6, 'r', 'r', 1.3]]),
    L('e2', 'Two Lanes', 'easy', [[2, 5, 'r', 'm', 1.4], [14, 5, 'r', 'l', 1.4], [26, 5, 'r', 'r', 1.4], [38, 6, 'r', 'm', 1.0]]),
    L('e3', 'Quick Feet', 'easy', [[2, 6, 'r', 'm', 1.3], [12, 4, 'b', 'm', 1.5], [24, 6, 'r', 'm', 1.0], [34, 5, 'b', 'm', 1.0]]),
    L('gatehouse', 'The Gatehouse', 'easy', [[2, 6, 'r', 'm', 1.2], [8, 5, 'b', 'm', 1.0], [20, 3, 'g', 'm', 3], [30, 6, 'r', 'l', 1.3], [30, 4, 'b', 'r', 1.5], [44, 2, 'i', 'm', 5], [50, 6, 'r', 'm', 0.9]], { ammo: { burst: 4, fire: 3, frost: 2, lure: 2, void: 1 } }),
    L('e5', 'Side Doors', 'easy', [[2, 6, 'r', 'l', 1.2], [2, 6, 'r', 'r', 1.2], [20, 4, 'b', 'l', 1.3], [20, 4, 'b', 'r', 1.3], [36, 8, 'r', 'm', 0.9]]),
    L('e6', 'First Splitters', 'easy', [[2, 6, 'r', 'm', 1.2], [12, 2, 'g', 'm', 4], [26, 6, 'b', 'm', 1.0], [38, 3, 'g', 'm', 3.5]]),
    L('e7', 'Crossfire', 'easy', [[2, 5, 'r', 'l', 1.0], [6, 5, 'r', 'r', 1.0], [16, 5, 'b', 'm', 0.9], [30, 8, 'r', 'm', 0.8], [42, 4, 'b', 'l', 1.0], [42, 4, 'b', 'r', 1.0]]),
    L('e8', 'Green Tide', 'easy', [[2, 3, 'g', 'm', 3], [14, 8, 'r', 'm', 0.9], [26, 3, 'g', 'l', 3], [26, 3, 'g', 'r', 3]]),
    L('e9', 'Rush', 'easy', [[2, 10, 'b', 'm', 0.7], [16, 10, 'r', 'm', 0.7], [30, 10, 'b', 'm', 0.6]]),
    L('e10', 'Iron Gate', 'easy', [[2, 8, 'r', 'm', 1.0], [14, 1, 'i', 'm', 1], [22, 6, 'b', 'l', 1.0], [22, 6, 'b', 'r', 1.0], [38, 2, 'i', 'm', 6], [44, 6, 'r', 'm', 0.8]]),
    L('m1', 'March', 'medium', [[2, 10, 'r', 'm', 0.9], [16, 6, 'b', 'l', 1.0], [16, 6, 'b', 'r', 1.0], [32, 3, 'g', 'm', 2.5], [44, 10, 'r', 'm', 0.7]]),
    L('m2', 'Ironworks', 'medium', [[2, 2, 'i', 'm', 5], [8, 8, 'r', 'l', 1.0], [8, 8, 'r', 'r', 1.0], [30, 3, 'i', 'm', 4], [44, 8, 'b', 'm', 0.8]]),
    L('m3', 'Splitting Hairs', 'medium', [[2, 4, 'g', 'm', 2.2], [14, 4, 'g', 'l', 2.2], [14, 4, 'g', 'r', 2.2], [34, 10, 'r', 'm', 0.7]]),
    L('m4', 'Blue Streak', 'medium', [[2, 12, 'b', 'm', 0.6], [14, 8, 'b', 'l', 0.8], [14, 8, 'b', 'r', 0.8], [32, 12, 'b', 'm', 0.5]]),
    L('m5', 'Shield Wall', 'medium', [[2, 3, 'i', 'm', 2], [6, 10, 'r', 'm', 0.6], [24, 3, 'i', 'l', 3], [24, 3, 'i', 'r', 3], [40, 10, 'r', 'm', 0.6]]),
    L('m6', 'Three Gates', 'medium', [[2, 8, 'r', 'm', 0.8], [2, 6, 'b', 'l', 0.9], [2, 6, 'b', 'r', 0.9], [24, 4, 'g', 'm', 2], [36, 8, 'r', 'l', 0.8], [36, 8, 'r', 'r', 0.8]]),
    L('m7', 'Heavy Rain', 'medium', [[2, 16, 'r', 'm', 0.45], [18, 6, 'g', 'm', 1.5], [34, 16, 'b', 'm', 0.45]]),
    L('m8', 'Grinder', 'medium', [[2, 4, 'i', 'm', 2.5], [10, 4, 'g', 'l', 2], [10, 4, 'g', 'r', 2], [30, 12, 'r', 'm', 0.6], [44, 3, 'i', 'm', 3]]),
    L('m9', 'Stampede', 'medium', [[2, 10, 'b', 'l', 0.6], [2, 10, 'b', 'r', 0.6], [18, 12, 'r', 'm', 0.5], [34, 10, 'b', 'm', 0.5], [44, 4, 'g', 'm', 1.5]]),
    L('m10', 'The Long Day', 'medium', [[2, 10, 'r', 'm', 0.8], [16, 5, 'g', 'm', 2], [30, 4, 'i', 'm', 2.5], [40, 10, 'b', 'l', 0.7], [40, 10, 'b', 'r', 0.7], [58, 12, 'r', 'm', 0.6]]),
    L('h1', 'Siege', 'hard', [[2, 14, 'r', 'm', 0.5], [10, 8, 'b', 'l', 0.6], [10, 8, 'b', 'r', 0.6], [26, 4, 'i', 'm', 2], [34, 6, 'g', 'm', 1.4]]),
    L('h2', 'Avalanche', 'hard', [[2, 6, 'g', 'm', 1.2], [10, 6, 'g', 'l', 1.4], [10, 6, 'g', 'r', 1.4], [30, 16, 'b', 'm', 0.4]]),
    L('h3', 'Iron Tide', 'hard', [[2, 6, 'i', 'm', 1.8], [14, 12, 'r', 'l', 0.6], [14, 12, 'r', 'r', 0.6], [34, 6, 'i', 'm', 1.8]]),
    L('h4', 'Swarm', 'hard', [[2, 20, 'b', 'm', 0.35], [12, 14, 'b', 'l', 0.45], [12, 14, 'b', 'r', 0.45], [30, 20, 'r', 'm', 0.35]]),
    L('h5', 'Breakers', 'hard', [[2, 5, 'g', 'm', 1.0], [2, 3, 'i', 'l', 2], [2, 3, 'i', 'r', 2], [22, 16, 'r', 'm', 0.4], [38, 6, 'g', 'm', 1.0]]),
    L('h6', 'No Rest', 'hard', [[2, 12, 'r', 'm', 0.5], [10, 10, 'b', 'l', 0.5], [18, 10, 'b', 'r', 0.5], [26, 6, 'g', 'm', 1.2], [34, 5, 'i', 'm', 1.6], [44, 14, 'r', 'm', 0.4]]),
    L('h7', 'Hammerfall', 'hard', [[2, 8, 'i', 'm', 1.4], [16, 10, 'b', 'l', 0.5], [16, 10, 'b', 'r', 0.5], [34, 8, 'i', 'm', 1.4]]),
    L('h8', 'Green Storm', 'hard', [[2, 8, 'g', 'm', 0.9], [12, 6, 'g', 'l', 1.0], [12, 6, 'g', 'r', 1.0], [30, 8, 'g', 'm', 0.9], [40, 12, 'b', 'm', 0.4]]),
    L('h9', 'Last Light', 'hard', [[2, 16, 'r', 'l', 0.4], [2, 16, 'r', 'r', 0.4], [16, 8, 'i', 'm', 1.2], [30, 10, 'g', 'm', 0.9], [44, 20, 'b', 'm', 0.3]]),
    L('h10', 'The Cube King', 'hard', [[2, 20, 'r', 'm', 0.35], [10, 10, 'b', 'l', 0.4], [10, 10, 'b', 'r', 0.4], [24, 8, 'g', 'm', 0.9], [36, 8, 'i', 'm', 1.0], [48, 12, 'g', 'l', 0.8], [48, 12, 'g', 'r', 0.8], [64, 24, 'b', 'm', 0.3]]),
  ];
  CB.DIFFS = [{ id: 'easy', name: 'Easy' }, { id: 'medium', name: 'Medium' }, { id: 'hard', name: 'Hard' }];

  // Endless: wave after wave, each a little bigger and meaner, until your base falls. Wave n (from 1):
  // count = base + grow x n cubes, every (s between them) shrinks to a floor; more types and gates as it goes.
  CB.ENDLESS = { id: 'endless', name: 'Endless', base: 4, grow: 2.2, every: [1.3, 0.35, 0.06], rest: 4, sides: 3, green: 4, iron: 7 };

  // Stars (when you win): 1 for winning, 2 if your base still has at least "two" of its HP, 3 if it took no damage
  // at all (a Perfect).
  CB.STARS = { two: 0.6 };
  CB.stars = (m) => (!m.over || !m.over.won ? 0 : m.baseHp >= m.baseMax ? 3 : m.baseHp >= m.baseMax * CB.STARS.two ? 2 : 1);

  // Gems: from your score (score / perScore) plus starBonus for each NEW star. Endless: perWave for each wave held.
  CB.GEMS = { perScore: 40, starBonus: 15, perWave: 6 };
  // The shop. Ammo comes in packs; an ammo type is on sale once you have cleared the level named in "after".
  // Upgrades are bought once each, in order: Bolt lightning (2, then 3 cubes) and stronger walls (+Base HP).
  CB.SHOP = {
    ammo: {
      burst: { pack: 3, price: 60, after: null },
      fire:  { pack: 3, price: 75, after: 'e3' },
      frost: { pack: 3, price: 60, after: 'e5' },
      lure:  { pack: 2, price: 90, after: 'e8' },
      void:  { pack: 1, price: 120, after: 'm2' },
    },
    bolt: [{ price: 400, name: 'Lightning I', info: 'A Bolt orb that hits a cube zaps 2 more nearby.' }, { price: 900, name: 'Lightning II', info: 'The zap jumps to 3 cubes.' }],
    walls: [{ price: 350, hp: 25, name: 'Stone walls', info: '+25 Base HP' }, { price: 750, hp: 25, name: 'Fortress walls', info: '+25 more Base HP' }],
    gift: { burst: 3 }, // what a new player starts with
  };

  // The Campaign (K3-R): an incremental siege. ALL PROVISIONAL.
  // up: upgrades bought with coins: cost x grow^level, up to max; step = what each level adds (dmg / coin: +step,
  //   reload / helperSpeed: x(1 - step) each, hp: +step Base HP, treasury: +step coins a second, helpers: one more each).
  // balls: bought once with coins, then unlimited in the Campaign; reload = how much longer the catapult takes after one.
  // coins: per cube broken (x (1 + coinGrow x (wave - 1))); hpGrow: cubes get this much tougher every wave;
  // capWave: waves stop getting bigger after this (they keep getting tougher); checkpoint: when the walls fall you go back to
  // waves 1, 6, 11, ...; crestEvery: a crest every 5th wave (the first time); offlineCap: the treasury pays for at most
  // this many seconds while you are away.
  CB.CAMP = {
    up: {
      dmg:         { name: 'Heavier shots', info: '+15% damage', cost: 40, grow: 1.45, max: 40, step: 0.15 },
      reload:      { name: 'Faster winch', info: 'reloads 6% faster', cost: 60, grow: 1.5, max: 15, step: 0.06 },
      hp:          { name: 'Thicker walls', info: '+20 Base HP', cost: 30, grow: 1.4, max: 40, step: 20 },
      coin:        { name: 'Coin sense', info: '+10% coins from cubes', cost: 50, grow: 1.5, max: 30, step: 0.1 },
      treasury:    { name: 'Treasury', info: '+0.5 coins a second, even while away', cost: 25, grow: 1.35, max: 60, step: 0.5 },
      helpers:     { name: 'Helper catapult', info: 'a small catapult that fires on its own', cost: 300, grow: 4, max: 4, step: 1 },
      helperSpeed: { name: 'Helper drills', info: 'helpers fire 8% faster', cost: 200, grow: 1.6, max: 12, step: 0.08 },
    },
    upOrder: ['dmg', 'reload', 'hp', 'coin', 'treasury', 'helpers', 'helperSpeed'],
    balls: {
      bolt:  { cost: 0, reload: 1.3 },   // (K3-T: 1 -> 1.3, like the levels)
      heavy: { cost: 150, reload: 1.5 }, // (K3-T: 1.3 -> 1.5, so it stays slower than the Bolt orb)
      burst: { cost: 400, reload: 2.2 },
      fire:  { cost: 700, reload: 2 },
      frost: { cost: 1000, reload: 2.5 },
      lure:  { cost: 1600, reload: 3 },
      void:  { cost: 3000, reload: 4 },
    },
    ballOrder: ['bolt', 'heavy', 'burst', 'fire', 'frost', 'lure', 'void'],
    coins: { red: 3, blue: 3, green: 5, sprout: 1, iron: 10 }, coinGrow: 0.12,
    hpGrow: 0.09, capWave: 14, checkpoint: 5, crestEvery: 5, offlineCap: 7200,
    helperEvery: 3.2, helperSpots: [[-3.4, 0.4], [3.4, 0.4], [-5.6, -1.4], [5.6, -1.4]],
    // The skin tree: each look grows from the one before it (parent) and costs crests. Three branches; the roots are free.
    roots: { cat: 'oak', ball: 'classic', castle: 'blue' },
    tree: {
      oak:      { slot: 'cat', name: 'Oak', cost: 0, wood: '#9a6b3c', dark: '#6e4a28' },
      birch:    { slot: 'cat', name: 'Birch', parent: 'oak', cost: 1, wood: '#e6d3ae', dark: '#a88f63' },
      ebony:    { slot: 'cat', name: 'Ebony', parent: 'birch', cost: 2, wood: '#3a2a22', dark: '#1d1512' },
      painted:  { slot: 'cat', name: 'Painted', parent: 'oak', cost: 1, wood: '#b8342e', dark: '#e0b33a' },
      royal:    { slot: 'cat', name: 'Royal gold', parent: 'painted', cost: 2, wood: '#e8c04a', dark: '#8f6a1c' },
      crystal:  { slot: 'cat', name: 'Crystal', parent: 'royal', cost: 3, wood: '#9fe3ff', dark: '#5aa9d8', glow: true },
      classic:  { slot: 'ball', name: 'Classic', cost: 0 },
      sparkle:  { slot: 'ball', name: 'Sparkle trail', parent: 'classic', cost: 1, trail: '#ffffff' },
      ember:    { slot: 'ball', name: 'Ember trail', parent: 'sparkle', cost: 2, trail: '#ff8a3c' },
      rainbow:  { slot: 'ball', name: 'Rainbow', parent: 'ember', cost: 3, trail: 'rainbow', rainbow: true },
      pixel:    { slot: 'ball', name: 'Pixel cubes', parent: 'classic', cost: 2, pixel: true },
      blue:     { slot: 'castle', name: 'White banners', cost: 0, banner: '#f7f7f9' },
      green:    { slot: 'castle', name: 'Green banners', parent: 'blue', cost: 1, banner: '#4fae3a' },
      purple:   { slot: 'castle', name: 'Purple banners', parent: 'green', cost: 1, banner: '#8a5ad8' },
      gold:     { slot: 'castle', name: 'Gold banners', parent: 'purple', cost: 2, banner: '#f4c542' },
      night:    { slot: 'castle', name: 'Night banners', parent: 'gold', cost: 3, banner: '#20202a' },
    },
  };
  CB.validate = function () {
    const out = [];
    for (const [id, c] of Object.entries(CB.CUBES)) for (const k of ['size', 'mass', 'hp', 'dmg', 'roll', 'spin']) if (!(c[k] > 0) && !(k === 'dmg' && c.gem && c[k] === 0)) out.push('cube ' + id + ': ' + k);
    for (const [id, a] of Object.entries(CB.AMMO)) for (const k of ['r', 'mass', 'life']) if (!(a[k] > 0)) out.push('ammo ' + id + ': ' + k);
    for (const [id, c] of Object.entries(CB.CUBES)) { if (c.roll <= c.mass * -CB.PHYS.gravity * c.size / 2) out.push('cube ' + id + ': too weak to roll'); if (c.split && !CB.CUBES[c.split.into]) out.push('cube ' + id + ': splits into nothing'); }
    if (CB.LEVELS.length !== 30 || CB.DIFFS.some((d) => CB.LEVELS.filter((L2) => L2.diff === d.id).length !== 10)) out.push('levels: 10 per difficulty');
    if (new Set(CB.LEVELS.map((L2) => L2.id)).size !== CB.LEVELS.length) out.push('levels: ids must be different');
    for (const [k, a] of Object.entries(CB.SHOP.ammo)) { if (!CB.AMMO[k]) out.push('shop: ' + k); if (a.after && !CB.LEVELS.some((L2) => L2.id === a.after)) out.push('shop ' + k + ': after ' + a.after); }
    for (const [k, U] of Object.entries(CB.CAMP.up)) if (!(U.cost > 0 && U.grow >= 1 && U.max > 0 && U.step > 0)) out.push('camp up ' + k);
    for (const k of CB.CAMP.ballOrder) if (!CB.AMMO[k] || !CB.CAMP.balls[k]) out.push('camp ball ' + k);
    for (const [k, S] of Object.entries(CB.CAMP.tree)) { if (S.parent && (!CB.CAMP.tree[S.parent] || CB.CAMP.tree[S.parent].slot !== S.slot)) out.push('skin ' + k + ': parent'); if (!S.parent && CB.CAMP.roots[S.slot] !== k) out.push('skin ' + k + ': no parent but not a root'); }
    for (const L of CB.LEVELS) for (const w of L.waves) { if (!CB.ARENA.gates[w.gate]) out.push(L.id + ': gate ' + w.gate); if (!CB.CUBES[w.type]) out.push(L.id + ': cube ' + w.type); }
    return out;
  };
})(typeof window !== 'undefined' ? window : globalThis);
