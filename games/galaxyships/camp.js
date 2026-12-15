/* Galaxy Ships (K8-C) - the Campaign: one big open world of 7 x 7 areas in five biomes, rocks made of materials you mine
   into your cargo hold, pirate ships that get tougher the further you fly from home, and Haven Station in the middle,
   where you sell what you mined and buy upgrades. Pure rules (no drawing); built on sim.js. Every number is PROVISIONAL.
   Only the part of the world near you moves: far rocks and pirates wait, frozen, until you come close (so a big world
   stays quick). */
(function (root) {
  'use strict';
  const GS = root.GS, hyp = Math.hypot, cl = (v, a, b) => (v < a ? a : v > b ? b : v);

  /* ---------- numbers ---------- */
  // materials: what they sell for at the station and their colour (for the hold and the pick-up text)
  GS.MATS = {
    stone: { name: 'Stone', price: 2, col: '#a8a2b8' },
    iron: { name: 'Iron', price: 4, col: '#d0a080' },
    ice: { name: 'Ice', price: 3, col: '#9ae8ff' },
    frost: { name: 'Frost Crystal', price: 10, col: '#d8f4ff' },
    copper: { name: 'Copper', price: 6, col: '#ff9a50' },
    scrap: { name: 'Scrap', price: 5, col: '#b8b0a0' },
    ember: { name: 'Ember Ore', price: 8, col: '#ff6a3a' },
    magma: { name: 'Magma Glass', price: 15, col: '#ffd23a' },
    dust: { name: 'Stardust', price: 7, col: '#e8c0ff' },
    void: { name: 'Void Crystal', price: 20, col: '#b05aff' },
    gem: { name: 'Star Gem', price: 32, col: '#c890ff' },
  };
  GS.MAT_IDS = Object.keys(GS.MATS);
  // the Campaign's rocks (the sim reads hp, xp, r and body). mat: what it gives, n: how much; look/pal: how art.js draws it
  Object.assign(GS.ROCKS, {
    stoneRock: { name: 'Stone Rock', hp: 14, xp: 8, r: 6, body: 5, mat: 'stone', n: [1, 3], look: 'lump', pal: ['#4a4658', '#7a7488', '#a8a2b8', '#d0cce0'] },
    ironRock: { name: 'Iron Rock', hp: 30, xp: 18, r: 6, body: 6, mat: 'iron', n: [1, 2], look: 'block', pal: ['#5a3e30', '#8a6450', '#b08068', '#ffc890'] },
    iceRock: { name: 'Ice Chunk', hp: 10, xp: 8, r: 5, body: 4, mat: 'ice', n: [1, 3], look: 'shard', pal: ['#2a7aa8', '#6ac8f0', '#c8f4ff', '#ffffff'] },
    frostRock: { name: 'Frost Crystal', hp: 40, xp: 30, r: 7, body: 7, mat: 'frost', n: [1, 2], look: 'gem', pal: ['#4a8ab8', '#9ad8ff', '#e8faff', '#ffffff'] },
    copperRock: { name: 'Copper Rock', hp: 30, xp: 20, r: 6, body: 6, mat: 'copper', n: [1, 2], look: 'block', pal: ['#6a3a1a', '#b0602a', '#e8904a', '#ffd0a0'] },
    scrapRock: { name: 'Old Wreck', hp: 22, xp: 14, r: 6, body: 6, mat: 'scrap', n: [1, 3], look: 'wreck', pal: ['#3a3a40', '#6a6a70', '#9a9890', '#ff5a3a'] },
    emberRock: { name: 'Ember Rock', hp: 36, xp: 26, r: 6, body: 9, mat: 'ember', n: [1, 2], look: 'lump', pal: ['#4a1a10', '#8a2a14', '#e84a1a', '#ffb03a'] },
    magmaRock: { name: 'Magma Glass', hp: 55, xp: 40, r: 7, body: 10, mat: 'magma', n: [1, 2], look: 'gem', pal: ['#8a3a0a', '#e87a1a', '#ffd23a', '#fff4c0'] },
    dustRock: { name: 'Stardust Cloud', hp: 18, xp: 14, r: 5, body: 3, mat: 'dust', n: [2, 3], look: 'shard', pal: ['#6a3a9a', '#b07ae0', '#e8c0ff', '#ffffff'] },
    voidRock: { name: 'Void Crystal', hp: 70, xp: 55, r: 8, body: 8, mat: 'void', n: [1, 2], look: 'gem', pal: ['#1a0a3a', '#5a24b0', '#b05aff', '#f0d8ff'] },
  });
  GS.ROCKS.gem.mat = 'gem'; GS.ROCKS.gem.n = [1, 1]; GS.ROCKS.shard.mat = 'ice'; GS.ROCKS.ore.mat = 'iron'; // (in case one drifts in)
  // biomes: name, tint (drawn over space), rocks (kind: weight; rare kinds get more common the further out), rocks per area
  GS.BIOMES = {
    haven: { name: 'Haven Field', tint: '#3a6ab8', rocks: { stoneRock: 6, ironRock: 3, iceRock: 1, metIron: 0.4 }, count: 44 },
    frost: { name: 'Frost Drift', tint: '#9ad8ff', rocks: { iceRock: 6, frostRock: 2, stoneRock: 1, gem: 0.25, metIron: 0.2, metCrystal: 0.3 }, count: 50 },
    rust: { name: 'Rust Belt', tint: '#d0783a', rocks: { ironRock: 3, copperRock: 4, scrapRock: 3, gem: 0.25, metIron: 0.8 }, count: 50 },
    ember: { name: 'Ember Reach', tint: '#ff4a1a', rocks: { emberRock: 5, magmaRock: 2, stoneRock: 1, gem: 0.25, metIron: 0.2, metMagma: 0.25 }, count: 48 },
    nebula: { name: 'Violet Nebula', tint: '#b05aff', rocks: { dustRock: 5, voidRock: 1.6, gem: 0.35, metCrystal: 0.2, metVoid: 0.15 }, count: 46 },
  };
  GS.BIOME_IDS = Object.keys(GS.BIOMES);
  const RARE = { frostRock: 1, magmaRock: 1, voidRock: 1, gem: 1, metCrystal: 1, metMagma: 1, metVoid: 1 }; // (K10-F) and the harder meteors
  // the world: n x n areas the size of a normal belt; you start at Haven Station in the middle one.
  // tiers: how dangerous an area is (1 next to home .. 3 at the edge): pirate count, levels and pilots
  GS.CAMP = {
    n: 7, cell: { w: 1040, h: 780 }, dock: 40, near: 560, far: 720, pirNear: 1100, pirFar: 1500, regrow: 2, pirBack: 150, save: 20,
    hold: 30, holdPer: 20, armorPer: 0.12,
    tiers: [null, { pirates: 1, lvl: [4, 10], diff: 'easy' }, { pirates: 2, lvl: [14, 28], diff: 'normal' }, { pirates: 3, lvl: [30, 50], diff: 'hard' }],
    bounty: { base: 10, lvl: 3 },
  };
  GS.CAMP.world = { w: GS.CAMP.n * GS.CAMP.cell.w, h: GS.CAMP.n * GS.CAMP.cell.h };
  GS.CAMP.home = { x: GS.CAMP.world.w / 2, y: GS.CAMP.world.h / 2 };
  // station upgrades: each level costs credits and materials
  GS.UPS = {
    hold: { name: 'Cargo Hold', about: 'Carry 20 more.', costs: [{ cr: 60, iron: 8 }, { cr: 150, iron: 10, copper: 10 }, { cr: 300, ice: 15, scrap: 10 }, { cr: 600, ember: 12, frost: 6 }, { cr: 1200, magma: 6, void: 6 }] },
    armor: { name: 'Armour Plating', about: '12% more health.', costs: [{ cr: 80, stone: 12 }, { cr: 180, iron: 15, copper: 6 }, { cr: 380, scrap: 15, frost: 4 }, { cr: 750, ember: 10, magma: 6 }, { cr: 1500, void: 8, gem: 2 }] },
  };
  GS.UP_IDS = Object.keys(GS.UPS);
  GS.PIRATE_NAMES = ['Raider', 'Cutthroat', 'Scav', 'Marauder', 'Corsair', 'Reaver'];
  // (K8-D) the refinery: materials from your hold make parts, kept at the station (they take no room, and are never lost)
  GS.PARTS = {
    plate: { name: 'Alloy Plate', short: 'PLATE', need: { iron: 3, stone: 2 }, col: '#d0d8e8' },
    wire: { name: 'Copper Wire', short: 'WIRE', need: { copper: 2, scrap: 2 }, col: '#ff9a50' },
    cryo: { name: 'Cryo Cell', short: 'CRYO', need: { ice: 3, frost: 1 }, col: '#9ae8ff' },
    core: { name: 'Ember Core', short: 'CORE', need: { ember: 2, magma: 1 }, col: '#ff6a3a' },
    lens: { name: 'Void Lens', short: 'LENS', need: { dust: 3, void: 1 }, col: '#c890ff' },
  };
  GS.PART_IDS = Object.keys(GS.PARTS);
  // (K8-D) ships built in the station's hangar (Campaign only; not part of the level 20 / 30 branches). at: the level you
  // need to fly it; cost: credits and parts; hold: extra hold room; mine: x damage to rocks; yield: extra material a rock
  const G = (a, side, len, hw, o) => Object.assign({ a, side, len, hw, dmg: 1, rate: 1, spd: 1, spread: 0.06, off: 0, r: 2, recoil: 1 }, o);
  GS.CAMP_SHIPS = {
    prospector: { name: 'Prospector', at: 8, short: 'DRILL X2.5, +1 A ROCK, +10 HOLD', r: 7, guns: [G(0, 0, 13, 2, { dmg: 0.9, rate: 0.55, spd: 0.75, spread: 0.05 })], drill: true, pods: true, mine: 2.5, yield: 1, hold: 10, body: 1.2, hull: 1.1, move: 0.95, keep: 60,
      about: 'A mining ship. Its drill gun breaks rocks 2.5x as fast, and every rock gives 1 more. +10 hold.', more: { reload: 2 }, cost: { cr: 150, plate: 4, wire: 2 } },
    hauler: { name: 'Star Hauler', at: 12, short: '+60 HOLD, VERY TOUGH, SLOW', r: 8, guns: [G(0, 0, 12, 1.6, { dmg: 0.9 })], pods: true, hold: 60, body: 1.4, hull: 1.6, move: 0.85, keep: 120,
      about: 'A big, tough freighter. +60 hold and lots of health, but slow.', more: { hull: 3, plating: 12 }, cost: { cr: 300, plate: 10, cryo: 2 } },
    corsair: { name: 'Corsair', at: 20, short: 'THREE GUNS, FAST', r: 7, guns: [G(-0.12, -2.2, 15, 1.4, { dmg: 0.8 }), G(0.12, 2.2, 15, 1.4, { dmg: 0.8, off: 0.5 }), G(0, 0, 17, 1.6, { dmg: 1.1, off: 0.25 })], fins: true, body: 1, hull: 1.1, move: 1.12, keep: 100,
      about: 'A fast warship with three guns, made for hunting pirates.', more: { reload: 2, thrust: 2, barrage: 12 }, cost: { cr: 600, plate: 8, wire: 6, core: 3 } },
    lancer: { name: 'Frost Lancer', at: 25, short: 'RAIL GUN, MINES X1.5, +10 HOLD', r: 6, guns: [G(0, 0, 21, 1.5, { dmg: 2.4, rate: 1.5, spd: 1.6, spread: 0.015, recoil: 2 })], scope: true, mine: 1.5, hold: 10, body: 1, hull: 1, move: 1.02, keep: 170,
      about: 'A long, cold rail gun. Hard, fast shots that crack rocks well too (1.5x). +10 hold.', more: { power: 3, speed: 2, pierce: 12 }, cost: { cr: 800, cryo: 6, wire: 4, lens: 1 } },
    warden: { name: 'Void Warden', at: 35, short: '6 DRONES AND A GUN, +20 HOLD', r: 8, guns: [G(0, 0, 13, 1.6, { dmg: 0.8 })], hatches: [[2.3, 11], [-2.3, 11]], drones: 6, hold: 20, body: 1.2, hull: 1.3, move: 1, keep: 110,
      about: 'Six drones that fly to your aim, and a gun as well. +20 hold.', more: { cap: 12, power: 2 }, cost: { cr: 1500, plate: 10, core: 4, lens: 4 } },
  };
  for (const [k, a] of [['prospector', 'quake'], ['hauler', 'shell'], ['corsair', 'side'], ['lancer', 'frost'], ['warden', 'split']]) GS.CAMP_SHIPS[k].alt = a; // (K10-T) their right click
  GS.CAMP_SHIP_IDS = Object.keys(GS.CAMP_SHIPS);
  GS.CAMP.pirShip = { chance: 0.3, from: 2, ships: ['corsair', 'lancer', 'warden'] }; // (K8-D) some pirates at danger 2+ fly a built warship
  for (const k of GS.CAMP_SHIP_IDS) GS.CLS[k] = Object.assign({ camp: true }, GS.CAMP_SHIPS[k]); // (GS.CLS_IDS stays the round ships; (K10-X) rounds have their own versions of these five: rCorsair and so on, in data.js)

  // (K8-E) pirate bases and bosses: ships only pirates fly (camp: true, so never in GS.CLS_IDS)
  const ring = (n, o) => Array.from({ length: n }, (_, i) => G(i / n * Math.PI * 2, 0, o.len, o.hw, Object.assign({ off: i / n }, o)));
  GS.FOE_CLS = {
    fort: { name: 'Pirate Base', at: 1, r: 14, guns: ring(6, { len: 19, hw: 2, dmg: 1.1, rate: 1.5, r: 3 }), fort: true, body: 3, hull: 4, move: 0.02, keep: 0, about: 'A pirate base: six turrets.' },
    glacier: { name: 'The Glacier Queen', at: 1, r: 13, guns: [G(0, 0, 24, 2, { dmg: 2.2, rate: 1.6, spd: 1.6, spread: 0.02, r: 3 }), G(-0.3, -3, 20, 1.6, { dmg: 1.4, rate: 1.6, spd: 1.5, off: 0.5 }), G(0.3, 3, 20, 1.6, { dmg: 1.4, rate: 1.6, spd: 1.5, off: 0.5 })], scope: true, fins: true, crown: true, body: 2, hull: 4, move: 0.7, keep: 210, about: 'Three cold rail guns. Keep moving.' },
    scrapKing: { name: 'The Scrap King', at: 1, r: 14, guns: [G(0, 0, 15, 2.2, { dmg: 0.9, r: 3 })], hatches: [[0.9, 13], [-0.9, 13], [2.3, 13], [-2.3, 13]], drones: 10, droneT: 0.25, pods: true, crown: true, body: 2, hull: 4, move: 0.75, keep: 130, about: 'Ten drones, always more coming.' },
    magmaTyrant: { name: 'The Magma Tyrant', at: 1, r: 14, guns: [G(-0.45, 0, 15, 1.8, { dmg: 0.8 }), G(0.45, 0, 15, 1.8, { dmg: 0.8, off: 0.5 })], spikes: { n: 14, arc: Math.PI * 2 }, crown: true, body: 4, hull: 4.5, move: 1, keep: 0, about: 'Spikes all round. It rams.' },
    voidMother: { name: 'The Void Mother', at: 1, r: 13, guns: [G(0, 0, 23, 1.6, { dmg: 2.6, rate: 2, spd: 1.75, spread: 0.01 })], hatches: [[2.2, 12], [-2.2, 12], [Math.PI, 12]], drones: 6, droneT: 0.45, scope: true, fins: true, crown: true, body: 2, hull: 3.6, move: 0.85, keep: 190, about: 'A sniper gun and six drones.' },
  };
  // (K8-E) how bases and bosses fly: they always take you on and never run (not in GS.STYLE_IDS, so no normal bot gets it)
  GS.STYLES.warlord = { name: 'Warlord', fight: 1, grudge: 1, flee: -0.5, heal: 0.5, weak: 0.3 };
  for (const k of Object.keys(GS.FOE_CLS)) GS.CLS[k] = Object.assign({ camp: true, foe: true }, GS.FOE_CLS[k].hatches ? { alt: 'split' } : null, GS.FOE_CLS[k]); // (the drone bosses guard themselves, as they did)
  // a boss in the far middle of each outer biome; part: the part its biome's loot leans to
  GS.BOSSES = { frost: { cls: 'glacier', cx: 3, cy: 0 }, rust: { cls: 'scrapKing', cx: 6, cy: 3 }, ember: { cls: 'magmaTyrant', cx: 3, cy: 6 }, nebula: { cls: 'voidMother', cx: 0, cy: 3 } };
  GS.OUTER = Object.keys(GS.BOSSES);
  GS.BIOME_PART = { frost: 'cryo', rust: 'wire', ember: 'core', nebula: 'lens' };
  // base: a fort at danger 2 and 3 in each outer biome (lvl by danger), guards: pirates around it (they come back only
  // while it stands), back: seconds it takes to come back, cr/parts: what it pays. boss: lvl, hullX (x health), back, cr
  // the first time (a trophy) / again, parts. All PROVISIONAL.
  GS.CAMP.base = { lvl: [0, 0, 26, 42], guards: 2, back: 600, cr: [0, 0, 350, 750], parts: [0, 0, 2, 4] };
  GS.CAMP.boss = { lvl: 45, hullX: 3, back: 900, cr: 2500, again: 500, parts: 6, again_parts: 2 };
  // jobs from the station board: hunt (credits a pirate x danger), haul (x the material's price), base, boss; part: parts
  GS.CAMP.jobs = { hunt: 45, haulX: 2.5, base: 600, boss: 1800, part: 1 };

  /* ---------- (K8-F) exploring: hazards, derelicts, outposts, jump gates and the Explorer Log ---------- */
  // hazards: patches of space in the outer biomes that only trouble YOU (pirates know their way round them).
  // slow: top speed x; drain: boost fuel a second; pull: drags you in (x your speed); burn: health a second (x max);
  // core: the rift only burns in its middle (this much of it). All PROVISIONAL.
  GS.HAZARDS = {
    storm: { name: 'Ice Storm', col: '#c8f4ff', warn: 'ICE STORM: SLOW', slow: 0.5 },
    static: { name: 'Static Field', col: '#ffe14a', warn: 'STATIC: NO BOOST', drain: 2 },
    flare: { name: 'Solar Flare', col: '#ff6a3a', warn: 'SOLAR FLARE: BURNING', burn: 0.05 },
    rift: { name: 'Void Rift', col: '#c070ff', warn: 'VOID RIFT: PULLING', pull: 0.5, burn: 0.1, core: 0.3 },
  };
  GS.BIOME_HAZ = { frost: 'storm', rust: 'static', ember: 'flare', nebula: 'rift' };
  // per: hazards an area by danger; r: size. wreck: how near (r) and how long (time) to salvage, and what it gives by
  // danger. post: outposts buy at this x the station's price. gate: lit when you come this near, r to use it, cost a jump
  // (back to Haven is free). goal: credits for finishing the Explorer Log. All PROVISIONAL.
  GS.CAMP.haz = { per: [0, 0, 1, 2], r: [80, 130] };
  GS.CAMP.wreck = { r: 36, time: 2.5, cr: [0, 60, 140, 260], parts: [0, 1, 2, 3], xp: [0, 150, 400, 900] };
  GS.CAMP.post = { price: 0.8 };
  GS.CAMP.gate = { lit: 90, r: 24, cost: 40 };
  GS.CAMP.goal = { cr: 5000 };
  // derelicts (lost ships to salvage): three in each outer biome, at danger 1, 2 and 3, each with the last line of its log
  GS.WRECKS = [
    { name: 'Lantern Moth', log: 'ENGINES FROZE. WE BURNED THE MAPS.' }, { name: 'Snowfinch 9', log: 'STORMS MOVE. NEVER PARK IN ONE.' }, { name: 'Pale Courier', log: 'THE QUEEN HEARD OUR GUNS. WE RAN.' },
    { name: 'Tin Wagon', log: 'WE SOLD IT ALL. EVEN THE CHAIRS.' }, { name: 'Copper Mule', log: 'STATIC ATE OUR BOOST. WE DRIFTED.' }, { name: 'Iron Psalm', log: 'THE KING MAKES DRONES OF SHIPS.' },
    { name: 'Cinder Hawk', log: 'TOO HOT TO STAY. TOO SLOW TO GO.' }, { name: 'Red Kettle', log: 'FLARES COOK HULLS. DO NOT STAY.' }, { name: 'Last Ember', log: 'THE TYRANT RAMS. STAY BACK.' },
    { name: 'Quiet Star', log: 'THE DUST SINGS IF YOU LISTEN.' }, { name: 'Violet Sparrow', log: 'RIFTS PULL. THE MIDDLE BITES.' }, { name: 'Hollow Crown', log: 'THE MOTHER WATCHES FROM AFAR.' },
  ];

  /* ---------- where things are ---------- */
  GS.campCell = function (x, y) {
    const C = GS.CAMP, cx = cl(Math.floor(x / C.cell.w), 0, C.n - 1), cy = cl(Math.floor(y / C.cell.h), 0, C.n - 1), m = (C.n - 1) / 2, dx = cx - m, dy = cy - m;
    const tier = Math.max(Math.abs(dx), Math.abs(dy));
    const biome = tier === 0 ? 'haven' : Math.abs(dy) >= Math.abs(dx) ? (dy < 0 ? 'frost' : 'ember') : (dx > 0 ? 'rust' : 'nebula');
    return { cx, cy, i: cy * C.n + cx, biome, tier };
  };
  GS.holdCap = (S) => GS.CAMP.hold + GS.CAMP.holdPer * (S.up.hold | 0) + ((GS.CLS[S.cls] || {}).hold || 0);
  GS.holdUsed = (S) => GS.MAT_IDS.reduce((a, k) => a + (S.cargo[k] | 0), 0);

  /* ---------- the save ---------- */
  GS.campNew = () => ({ v: 2, seed: 1 + Math.floor((root.Date ? root.Date.now() : 1) % 99991), x: GS.CAMP.home.x, y: GS.CAMP.home.y + 30, xp: 0, cls: 'spark', st: GS.STATS.map(() => 0), ov: GS.STATS.map(() => 0), pd: GS.STATS.map(() => 0), /* (K10-P) points paid for past full */
    cargo: {}, cr: 0, up: { hold: 0, armor: 0 }, seen: '', t: 0, pops: 0, mined: 0, sold: 0, line: 'spark', owned: [], parts: {}, job: null, jobN: 0, jobsDone: 0, bosses: [], wrecks: [], gates: [], spawn: 'haven', won: false });
  // (K8-G) XP from a save made before K8-G (the old level curve): the same level, and the same share of the way to the next
  GS.xpMove = function (xp) {
    if (!(xp > 0)) return 0;
    let L = 1; while (GS.xpOld(L + 1) <= xp) L++;
    const a = GS.xpOld(L), b = GS.xpOld(L + 1), f = (xp - a) / (b - a);
    return Math.floor(GS.xpFor(L) + f * (GS.xpFor(L + 1) - GS.xpFor(L)));
  };
  // an old or broken save is made safe (anything odd goes back to where a new one starts)
  GS.campClean = function (o) {
    const S = GS.campNew(), num = (v, d) => (Number.isFinite(v) && v >= 0 ? v : d), W = GS.CAMP.world;
    if (!o || typeof o !== 'object') return S;
    S.seed = Number.isInteger(o.seed) && o.seed > 0 ? o.seed : S.seed;
    S.xp = Math.floor(num(o.xp, 0)); if (o.v !== 2) S.xp = GS.xpMove(S.xp); S.cr = Math.floor(num(o.cr, 0)); S.t = num(o.t, 0); S.pops = Math.floor(num(o.pops, 0)); S.mined = Math.floor(num(o.mined, 0)); S.sold = Math.floor(num(o.sold, 0));
    if (Number.isFinite(o.x) && Number.isFinite(o.y) && o.x > 0 && o.y > 0 && o.x < W.w && o.y < W.h) { S.x = o.x; S.y = o.y; }
    for (const k of GS.UP_IDS) { const v = o.up && o.up[k]; S.up[k] = Number.isInteger(v) && v >= 0 ? Math.min(v, GS.UPS[k].costs.length) : 0; }
    const lvl = GS.levelOf(S.xp);
    // (K8-D) ships you built, and parts at the station
    S.owned = Array.isArray(o.owned) ? GS.CAMP_SHIP_IDS.filter((k) => o.owned.includes(k)) : [];
    if (o.parts && typeof o.parts === 'object') for (const k of GS.PART_IDS) { const v = o.parts[k]; if (Number.isInteger(v) && v > 0) S.parts[k] = v; }
    // your line ship (the level 20 / 30 branches): one you could have reached at this level
    const lineOk = (c) => typeof c === 'string' && GS.CLS[c] && !GS.CLS[c].camp && !GS.CLS[c].round && (() => { for (let x = c; x; x = GS.CLS[x].from) if ((GS.CLS[x].old || GS.CLS[x].at) > lvl) return false; return true; })(); // (K10-L) old: a ship you got before it moved to level 20 stays
    S.line = lineOk(o.line) ? o.line : lineOk(o.cls) ? o.cls : 'spark';
    // the ship you fly: your line ship, or a built one you have the level for
    const cls = typeof o.cls === 'string' && GS.CAMP_SHIPS[o.cls] && S.owned.includes(o.cls) && lvl >= GS.CAMP_SHIPS[o.cls].at ? o.cls : S.line;
    S.cls = cls;
    const sh = { cls, lvl };
    // (K8-G) a save from before K8-G has the Boost stat 8th: its points go back to be spent again
    const st0 = Array.isArray(o.st) && o.v !== 2 && o.st.length === 9 ? o.st.filter((_, i) => i !== 7) : o.st;
    // too many points for the level: take them off the biggest stat until they fit (K8-G: was all back to 0)
    Object.assign(S, GS.cleanPts(sh, st0, o.ov, o.pd));
    if (o.cargo && typeof o.cargo === 'object') { let room = GS.holdCap(S); for (const k of GS.MAT_IDS) { const v = o.cargo[k]; if (Number.isInteger(v) && v > 0 && room > 0) { S.cargo[k] = Math.min(v, room); room -= S.cargo[k]; } } }
    // (K8-E) the job you took, and the bosses you beat
    S.jobN = Number.isInteger(o.jobN) && o.jobN >= 0 ? o.jobN : 0; S.jobsDone = Math.floor(num(o.jobsDone, 0));
    S.bosses = Array.isArray(o.bosses) ? GS.OUTER.filter((b) => o.bosses.includes(b)) : [];
    S.job = GS.jobClean(o.job);
    // (K8-F) derelicts salvaged, gates lit, where you fly again, and the Explorer Log
    S.wrecks = Array.isArray(o.wrecks) ? GS.WRECKS.map((_, i) => i).filter((i) => o.wrecks.includes(i)) : [];
    S.gates = Array.isArray(o.gates) ? GS.OUTER.filter((b) => o.gates.includes(b)) : [];
    S.spawn = GS.OUTER.includes(o.spawn) ? o.spawn : 'haven'; S.won = o.won === true;
    S.seen = typeof o.seen === 'string' && /^[01]*$/.test(o.seen) && o.seen.length === GS.CAMP.n * GS.CAMP.n ? o.seen : '';
    return S;
  };
  // the save as it is now (where you are, your ship, hold and money)
  GS.campSave = function (C) {
    const Y = C.R.you, S = C.S;
    if (!Y.dead) { S.x = Y.x; S.y = Y.y; }
    S.xp = Math.floor(Y.xp); S.cls = Y.cls; if (!GS.CLS[Y.cls].camp) S.line = Y.cls; S.st = Y.st.slice(); S.ov = Y.ov.slice(); S.pd = Y.pd.slice();
    S.seen = C.seen.map((v) => (v ? '1' : '0')).join('');
    C.saveT = 0;
    return JSON.parse(JSON.stringify(S));
  };

  /* ---------- starting the world ---------- */
  GS.campStart = function (save, o) {
    o = o || {};
    const S = GS.campClean(save), K = GS.CAMP, W = K.world;
    const R = GS.makeRound({ seed: S.seed, diff: 'normal', camp: true, arena: { w: W.w, h: W.h }, home: { x: K.home.x, y: K.home.y }, auto: !!o.auto, rocks: o.rocks });
    const Y = R.you;
    Y.xp = S.xp; Y.peak = Y.xp; Y.lvl = GS.levelOf(Y.xp); Y.cls = S.cls; Y.gt = GS._sim.gunTimers(Y); Y.st = S.st.slice(); Y.ov = S.ov.slice(); Y.pd = S.pd.slice(); Y.hullX = 1 + K.armorPer * S.up.armor;
    Y.x = S.x; Y.y = S.y; Y.hull = GS.maxHull(Y); Y.fuel = GS.boostMax(Y); Y.shield = GS.ROUND.shield;
    const C = { R, S, cold: [], pir: [], seen: GS.campSeenList(S), streamT: 0, regrowT: 0, saveT: 0, area: null, nextName: 1, rnd: GS.rng(S.seed * 7 + 3), dockable: false };
    // rocks for every area (seeded, so the world looks the same each time you load it)
    for (let cy = 0; cy < K.n; cy++) for (let cx = 0; cx < K.n; cx++) {
      const A = GS.campCell((cx + 0.5) * K.cell.w, (cy + 0.5) * K.cell.h), B = GS.BIOMES[A.biome];
      const was = C.cold.length; for (let i = 0; i < B.count; i++) newRock(C, A, cx, cy);
      if (R.rockX < 1) C.cold.length = was + rocksIn(C, B); // (K10-D) ROCKS: FEW (made first and then taken away, so the rest of the world stays the same)
      // pirates: more and tougher the further out (none at home)
      if (A.tier > 0) for (let i = 0; i < K.tiers[A.tier].pirates; i++) {
        const T = K.tiers[A.tier], lvl = T.lvl[0] + Math.floor(C.rnd() * (T.lvl[1] - T.lvl[0] + 1));
        C.pir.push({ id: C.pir.length, cell: A.i, tier: A.tier, hx: (cx + 0.2 + C.rnd() * 0.6) * K.cell.w, hy: (cy + 0.2 + C.rnd() * 0.6) * K.cell.h, lvl, xp: GS.xpFor(lvl), cls: null, st: null,
          alive: true, back: 0, ship: null, name: GS.PIRATE_NAMES[Math.floor(C.rnd() * GS.PIRATE_NAMES.length)] + '-' + (1 + Math.floor(C.rnd() * 9)), sk: null, style: null });
      }
    }
    // (K8-E) pirate bases (with guards) and the bosses
    const foe = (kind, A, cx, cy, x, y, lvl, cls, name, biome) => { const p = { id: C.pir.length, cell: A.i, tier: A.tier, hx: x, hy: y, lvl, xp: GS.xpFor(lvl), cls, st: null, alive: true, back: 0, ship: null, name, sk: null, style: 'warlord', kind, biome }; C.pir.push(p); return p; };
    for (const b of GS.OUTER) {
      for (const t of [2, 3]) {
        const cells = []; for (let cy = 0; cy < K.n; cy++) for (let cx = 0; cx < K.n; cx++) { const A = GS.campCell((cx + 0.5) * K.cell.w, (cy + 0.5) * K.cell.h); if (A.biome === b && A.tier === t && !(cx === GS.BOSSES[b].cx && cy === GS.BOSSES[b].cy)) cells.push([cx, cy, A]); }
        const [cx, cy, A] = cells[Math.floor(C.rnd() * cells.length)], bx = (cx + 0.35 + C.rnd() * 0.3) * K.cell.w, by = (cy + 0.35 + C.rnd() * 0.3) * K.cell.h;
        const base = foe('base', A, cx, cy, bx, by, K.base.lvl[t], 'fort', GS.BIOMES[b].name + ' Base', b);
        for (let g = 0; g < K.base.guards; g++) { const T = K.tiers[t], lvl = T.lvl[0] + Math.floor(C.rnd() * (T.lvl[1] - T.lvl[0] + 1)), a = g * Math.PI;
          C.pir.push({ id: C.pir.length, cell: A.i, tier: t, hx: bx + Math.cos(a) * 110, hy: by + Math.sin(a) * 80, lvl, xp: GS.xpFor(lvl), cls: null, st: null, alive: true, back: 0, ship: null, name: 'Guard-' + (g + 1), sk: null, style: null, guard: base.id }); }
      }
      const Bo = GS.BOSSES[b], A = GS.campCell((Bo.cx + 0.5) * K.cell.w, (Bo.cy + 0.5) * K.cell.h);
      foe('boss', A, Bo.cx, Bo.cy, (Bo.cx + 0.5) * K.cell.w, (Bo.cy + 0.5) * K.cell.h, K.boss.lvl, Bo.cls, GS.CLS[Bo.cls].name, b);
    }
    if (R.rockX > 1) { const dice = C.rnd; C.rnd = GS.rng(S.seed * 17 + 11); // (K10-D) ROCKS: MANY, LOADS (their own dice, for the same reason)
      for (let cy = 0; cy < K.n; cy++) for (let cx = 0; cx < K.n; cx++) { const A = GS.campCell((cx + 0.5) * K.cell.w, (cy + 0.5) * K.cell.h), B = GS.BIOMES[A.biome]; for (let i = B.count; i < rocksIn(C, B); i++) newRock(C, A, cx, cy); }
      C.rnd = dice; }
    C.forts = C.pir.filter((p) => p.kind === 'base');
    explore(C); R.spawnAt = spawnAt(C);
    stream(C, true); pirates(C);
    C.area = GS.campCell(Y.x, Y.y); C.seen[C.area.i] = true;
    return C;
  };
  // (K8-F) outposts, jump gates, derelicts and hazards. Their own seeded dice, so the rocks, pirates, bases and bosses
  // are just where they were before K8-F.
  function explore(C) {
    const K = GS.CAMP, rnd = GS.rng(C.S.seed * 13 + 5), cw = K.cell.w, ch = K.cell.h;
    const cellsOf = (b, t) => { const o = []; for (let cy = 0; cy < K.n; cy++) for (let cx = 0; cx < K.n; cx++) { const A = GS.campCell((cx + 0.5) * cw, (cy + 0.5) * ch); if (A.biome === b && A.tier === t && !(cx === GS.BOSSES[b].cx && cy === GS.BOSSES[b].cy)) o.push(A); } return o; };
    const spots = C.pir.filter((p) => p.kind).map((p) => ({ x: p.hx, y: p.hy, r: 0 })); spots.push({ x: K.home.x, y: K.home.y, r: 0 });
    const clear = (x, y, gap) => spots.every((s) => hyp(s.x - x, s.y - y) > gap + s.r);
    const place = (A, lo, hi, gap) => { let x = 0, y = 0; for (let k = 0; k < 16; k++) { x = (A.cx + lo + rnd() * (hi - lo)) * cw; y = (A.cy + lo + rnd() * (hi - lo)) * ch; if (clear(x, y, gap)) return [x, y]; } return null; };
    const fortCells = C.forts.map((p) => p.cell), free = (b, t) => { const a = cellsOf(b, t), f = a.filter((A) => !fortCells.includes(A.i)); return f.length ? f : a; };
    C.posts = []; C.gates = [{ id: 'haven', biome: 'haven', x: K.home.x + 150, y: K.home.y }]; C.wrecks = []; C.haz = [];
    spots.push({ x: K.home.x + 150, y: K.home.y, r: 0 });
    for (const b of GS.OUTER) {
      const pa = free(b, 2), A = pa[Math.floor(rnd() * pa.length)], p = place(A, 0.35, 0.65, 160) || [(A.cx + 0.5) * cw, (A.cy + 0.5) * ch];
      C.posts.push({ id: b, biome: b, x: p[0], y: p[1], cell: A.i, name: GS.BIOMES[b].name.split(' ')[0] + ' Outpost' }); spots.push({ x: p[0], y: p[1], r: 0 });
      const ga = free(b, 3), G2 = ga[Math.floor(rnd() * ga.length)], g = place(G2, 0.35, 0.65, 160) || [(G2.cx + 0.5) * cw, (G2.cy + 0.5) * ch];
      C.gates.push({ id: b, biome: b, x: g[0], y: g[1], cell: G2.i }); spots.push({ x: g[0], y: g[1], r: 0 });
    }
    GS.OUTER.forEach((b, bi) => [1, 2, 3].forEach((t) => {
      const a = cellsOf(b, t), A = a[Math.floor(rnd() * a.length)], w = place(A, 0.2, 0.8, 150) || [(A.cx + 0.3) * cw, (A.cy + 0.3) * ch];
      C.wrecks.push({ i: bi * 3 + t - 1, biome: b, tier: t, x: w[0], y: w[1], cell: A.i, a: rnd() * Math.PI * 2 }); spots.push({ x: w[0], y: w[1], r: 0 });
    }));
    for (const b of GS.OUTER) for (const t of [2, 3]) for (const A of cellsOf(b, t)) for (let n = 0; n < K.haz.per[t]; n++) {
      const r = K.haz.r[0] + rnd() * (K.haz.r[1] - K.haz.r[0]), p = place(A, 0.15, 0.85, r + 130);
      if (p) { C.haz.push({ k: GS.BIOME_HAZ[b], x: p[0], y: p[1], r, cell: A.i }); spots.push({ x: p[0], y: p[1], r }); }
    }
    // no rock sits on an outpost, a gate or a derelict
    C.clear = C.posts.concat(C.gates, C.wrecks);
    C.cold = C.cold.filter((r) => C.clear.every((s) => hyp(s.x - r.x, s.y - r.y) > 50));
  }
  GS.campSeenList = (S) => Array.from({ length: GS.CAMP.n * GS.CAMP.n }, (_, i) => S.seen[i] === '1');
  function pickKind(C, A) {
    const B = GS.BIOMES[A.biome], ks = Object.keys(B.rocks), w = ks.map((k) => B.rocks[k] * (RARE[k] ? Math.max(1, A.tier) : 1)), tot = w.reduce((a, x) => a + x, 0);
    let r = C.rnd() * tot; for (let i = 0; i < ks.length; i++) { r -= w[i]; if (r <= 0) return ks[i]; } return ks[0];
  }
  const rocksIn = (C, B) => Math.round(B.count * C.R.rockX); // (K10-D) rocks an area holds
  function newRock(C, A, cx, cy, away) {
    const K = GS.CAMP, k = pickKind(C, A);
    let x = 0, y = 0;
    for (let tries = 0; tries < (away ? 24 : 8); tries++) {
      x = (cx + 0.03 + C.rnd() * 0.94) * K.cell.w; y = (cy + 0.03 + C.rnd() * 0.94) * K.cell.h;
      // keep the station's own space clear, and (when growing back) out of your sight
      if (hyp(x - K.home.x, y - K.home.y) < 90) continue;
      if (away && hyp(x - away.x, y - away.y) < 420) continue;
      if (C.clear && C.clear.some((s) => hyp(s.x - x, s.y - y) < 50)) continue; // (K8-F)
      break;
    }
    if (away && hyp(x - away.x, y - away.y) < 420) return null; // (K10-P) no spot out of your sight: not this time
    const r = GS._sim.addRock(C.R, k, { x, y }); C.R.rocks.pop();
    C.cold.push(r); return r;
  }

  /* ---------- only what is near you moves ---------- */
  // (K10-D) ... and what your shots are about to reach: a far shot wakes the rocks and pirates along its way, so it can hit them
  // (they used to sleep through it). ahead: seconds of flight looked at (more than the time between two looks); wide: px either side
  const WAKE = { ahead: 0.4, rock: 50, ship: 160 };
  function inWay(C, x, y, wide) {
    for (const q of C.far) { const dx = x - q.x, dy = y - q.y, L2 = q.vx * q.vx + q.vy * q.vy || 1, t = Math.max(0, Math.min(Math.min(WAKE.ahead, q.life), (dx * q.vx + dy * q.vy) / L2)), ex = dx - q.vx * t, ey = dy - q.vy * t; if (ex * ex + ey * ey < wide * wide) return true; }
    return false;
  }
  function stream(C, all) {
    const R = C.R, Y = R.you, K = GS.CAMP, n2 = K.near * K.near, f2 = K.far * K.far;
    const keep = [];
    C.far = R.shots.filter((q) => q.own === Y.id && q.life > 0 && q.hp > 0 && hyp(q.x - Y.x, q.y - Y.y) + hyp(q.vx, q.vy) * Math.min(WAKE.ahead, q.life) > K.near - WAKE.ship); // (K10-D) your shots that will soon be past what is awake
    for (const r of R.rocks) { if (r.k === 'comet' || r.hp <= 0) continue; const dx = r.x - Y.x, dy = r.y - Y.y; if (dx * dx + dy * dy > f2 && !inWay(C, r.x, r.y, WAKE.rock)) { r.vx = r.vy = 0; C.cold.push(r); } else keep.push(r); }
    R.rocks = keep;
    R.shots = R.shots.filter((q) => { if (q.own === Y.id) return true; const dx = q.x - Y.x, dy = q.y - Y.y; return dx * dx + dy * dy < f2 * 2.25; }); // (others' shots that far out can't hit anything awake; yours fly on, K10-D)
    const cold = [];
    for (const r of C.cold) { const dx = r.x - Y.x, dy = r.y - Y.y; if (dx * dx + dy * dy < n2 || inWay(C, r.x, r.y, WAKE.rock)) R.rocks.push(r); else cold.push(r); }
    C.cold = cold;
  }
  function pirates(C) {
    const R = C.R, Y = R.you, K = GS.CAMP;
    for (const p of C.pir) {
      const s = p.ship;
      if (s) {
        if (s.dead) { // popped: gone until it comes back a while later
          R.ships.splice(R.ships.indexOf(s), 1); delete R.byId[s.id]; p.ship = null; p.alive = false; p.back = R.t + (p.kind ? K[p.kind].back : K.pirBack); p.xp = GS.xpFor(p.lvl);
          continue;
        }
        const d = hyp(s.x - Y.x, s.y - Y.y), busy = s.ai.foe === Y.id && s.ai.mode === 'fight';
        if (d > K.pirFar && !busy && !inWay(C, s.x, s.y, WAKE.ship)) { // far away: put it to sleep
          p.xp = s.xp; p.lvl = s.lvl; p.cls = s.cls; p.st = s.st.slice(); p.ov = s.ov.slice(); p.pd = s.pd.slice(); if (!p.kind) { p.hx = s.x; p.hy = s.y; } // (bases and bosses keep their spot)
          R.ships.splice(R.ships.indexOf(s), 1); delete R.byId[s.id]; for (const dr of R.drones) if (dr.own === s.id) dr.hp = 0; p.ship = null;
          continue;
        }
        // it stays near its own patch of space unless it is chasing someone
        if (s.ai.mode !== 'fight' && hyp(s.ai.wx - p.hx, s.ai.wy - p.hy) > 260) { s.ai.wx = p.hx + (C.rnd() - 0.5) * 400; s.ai.wy = p.hy + (C.rnd() - 0.5) * 300; }
        continue;
      }
      if (p.guard != null && !p.alive && !C.pir[p.guard].alive) continue; // (K8-E) guards come back only with their base
      if (!p.alive) { if (R.t >= p.back && hyp(p.hx - Y.x, p.hy - Y.y) > K.pirFar) p.alive = true; continue; }
      if (hyp(p.hx - Y.x, p.hy - Y.y) > K.pirNear && !inWay(C, p.hx, p.hy, WAKE.ship)) continue;
      // wake it up
      const T = K.tiers[p.tier], s2 = GS._sim.addShip(R, p.name, true, 1);
      s2.pirate = p.id; s2.x = p.hx; s2.y = p.hy; s2.shield = 0; s2.xp = p.xp; s2.peak = p.xp; s2.lvl = GS.levelOf(p.xp);
      if (p.sk == null) { const D = GS.DIFF[T.diff]; p.sk = D.skill[0] + C.rnd() * (D.skill[1] - D.skill[0]); p.style = p.style || (C.rnd() < 0.5 ? 'bold' : 'hunter'); }
      s2.ai.sk = p.sk; s2.ai.style = p.style; s2.ai.D = GS.pilot(GS.DIFF[T.diff], p.sk, p.style); s2.ai.wx = p.hx; s2.ai.wy = p.hy;
      if (p.cls && p.st) { s2.cls = p.cls; s2.gt = GS._sim.gunTimers(s2); s2.st = p.st.slice(); if (p.ov) { s2.ov = p.ov.slice(); s2.pd = p.pd.slice(); } }
      else if (p.kind) { s2.cls = p.cls; s2.gt = GS._sim.gunTimers(s2); grow(R, s2); }
      else {
        grow(R, s2);
        const W = K.pirShip, ws = W.ships.filter((k) => GS.CLS[k].at <= s2.lvl);
        if (p.tier >= W.from && ws.length && C.rnd() < W.chance) { GS._sim.setCls(R, s2, ws[Math.floor(C.rnd() * ws.length)]); grow(R, s2); }
      }
      if (p.kind) { s2.foe = p.kind; s2.hullX = p.kind === 'boss' ? K.boss.hullX : 1; }
      s2.hull = GS.maxHull(s2); s2.fuel = GS.boostMax(s2);
      p.ship = s2;
    }
  }
  // a pirate made at a level spends its points and picks its ship at once (its build's way)
  function grow(R, s) {
    for (let n = 0; n < 200; n++) {
      const ch = GS.botShip(R, s);
      if (ch) { GS.pick(R, s, ch); continue; }
      if (GS.freePts(s) <= 0) break;
      const order = GS.BUILDS[s.ai.build].st; let done = false;
      for (let k = 0; k < order.length && !done; k++) { const i = order[(s.ai.spent + k) % order.length]; if (s.st[i] < GS.statMax(s, i)) { done = GS.spend(R, s, i); s.ai.spent += k + 1; } }
      if (!done) for (let i = 0; i < GS.STATS.length && !done; i++) done = GS.spend(R, s, i);
      if (!done) break;
    }
    R.events = R.events.filter((e) => e.id !== s.id);
  }
  // rocks grow back, out of your sight, in areas that are short of them
  function regrow(C) {
    const K = GS.CAMP, cnt = new Array(K.n * K.n).fill(0), Y = C.R.you;
    for (const r of C.R.rocks) if (r.k !== 'comet' && r.hp > 0) cnt[GS.campCell(r.x, r.y).i]++;
    for (const r of C.cold) cnt[GS.campCell(r.x, r.y).i]++;
    let added = 0;
    for (let k = 0; k < 6 * Math.max(1, C.R.rockX) && added < 3 * Math.max(1, C.R.rockX); k++) {
      const i = Math.floor(C.rnd() * cnt.length), cx = i % K.n, cy = Math.floor(i / K.n), A = GS.campCell((cx + 0.5) * K.cell.w, (cy + 0.5) * K.cell.h);
      if (cnt[i] < rocksIn(C, GS.BIOMES[A.biome])) { if (!newRock(C, A, cx, cy, Y)) continue; cnt[i]++; added++; }
    }
  }

  /* ---------- a step of the Campaign (after GS.step) ---------- */
  GS.campStep = function (C, dt) {
    const R = C.R, Y = R.you, K = GS.CAMP, S = C.S, add = [];
    S.t += dt; C.saveT += dt;
    for (const p of C.forts) if (p.ship) { const s = p.ship; s.x = p.hx; s.y = p.hy; s.vx = s.vy = 0; } // (K8-E) bases do not move
    hazards(C, dt); // (K8-F) before the events, so a hazard that pops you takes your hold like anything else
    for (const e of R.events) {
      if (e.k === 'rock' && e.by === Y.id) { // mined: the rock's material goes in your hold, if there is room
        const D = GS.ROCKS[e.rk]; if (!D || !D.mat) continue;
        let full = false;
        // (K10-F) the best of a meteor first (also), so a nearly full hold gets that
        [...(D.also || []), [D.mat, D.n[0], D.n[1], GS.CLS[Y.cls].yield || 0]].forEach(([mat, lo, hi, plus], i) => {
          const n = lo + Math.floor(C.rnd() * (hi - lo + 1)) + (plus || 0), room = GS.holdCap(S) - GS.holdUsed(S), got = Math.min(n, room);
          if (got > 0) { S.cargo[mat] = (S.cargo[mat] | 0) + got; S.mined += got; add.push({ k: 'loot', mat, n: got, x: e.x, y: e.y + (D.also ? 15 + (1 - i) * 9 : 0) }); /* (under the XP, one line each) */ }
          if (got < n) full = true;
        });
        if (full) add.push({ k: 'full', x: e.x, y: e.y });
      } else if (e.k === 'pop' && e.by === Y.id && R.byId[e.id] && R.byId[e.id].pirate != null) { // a pirate: a bounty
        const s = R.byId[e.id], p = C.pir[s.pirate];
        if (p.kind === 'base') { // (K8-E) a base: credits and parts
          const cr = K.base.cr[p.tier], parts = loot(C, p.biome, K.base.parts[p.tier]); S.cr += cr; add.push({ k: 'base', cr, parts, name: p.name, x: e.x, y: e.y });
        } else if (p.kind === 'boss') { // (K8-E) a boss: a trophy the first time
          const first = !S.bosses.includes(p.biome), cr = first ? K.boss.cr : K.boss.again, parts = loot(C, p.biome, first ? K.boss.parts : K.boss.again_parts);
          if (first) S.bosses.push(p.biome); S.cr += cr; add.push({ k: 'boss', cr, parts, first, name: p.name, biome: p.biome, x: e.x, y: e.y });
        } else { const cr = K.bounty.base + K.bounty.lvl * s.lvl; S.cr += cr; S.pops++; add.push({ k: 'bounty', cr, x: e.x, y: e.y }); }
        const J = S.job; // (K8-E) the job you took
        if (J && !J.done && ((J.kind === 'hunt' && !p.kind && GS.campCell(s.x, s.y).biome === J.biome) || (J.kind === p.kind && p.biome === J.biome))) { J.have++; if (J.have >= J.n) { J.done = true; add.push({ k: 'jobDone' }); } }
      } else if (e.k === 'branch' && e.id === Y.id) { S.cls = e.cls; if (!GS.CLS[e.cls].camp) S.line = e.cls; // (K8-D) keep the hold's size right
      } else if (e.k === 'pop' && e.id === Y.id) { // you: your hold is lost (your ship, level and money are kept)
        const n = GS.holdUsed(S); S.cargo = {}; add.push({ k: 'lost', n, haz: C.inHaz && e.by == null ? C.inHaz.k : null });
      }
    }
    for (const e of add) R.events.push(e);
    C.streamT -= dt; if (C.streamT <= 0) { C.streamT = 0.25; stream(C); pirates(C); }
    C.regrowT -= dt; if (C.regrowT <= 0) { C.regrowT = K.regrow; regrow(C); }
    // a new area: say where you are
    const A = GS.campCell(Y.x, Y.y);
    if (!C.area || A.i !== C.area.i) { const first = !C.seen[A.i]; C.seen[A.i] = true; if (!C.area || A.biome !== C.area.biome || first) R.events.push({ k: 'area', biome: A.biome, tier: A.tier, first }); C.area = A; }
    explorer(C, dt);
    // where you can dock (Haven or an outpost) or jump (a lit gate)
    C.at = null;
    if (!Y.dead) {
      if (hyp(Y.x - K.home.x, Y.y - K.home.y) < K.dock) C.at = { kind: 'haven', id: 'haven' };
      for (const p of C.posts) if (!C.at && hyp(Y.x - p.x, Y.y - p.y) < K.dock) C.at = { kind: 'post', id: p.id };
      for (const g of C.gates) if (!C.at && GS.gateLit(S, g.id) && hyp(Y.x - g.x, Y.y - g.y) < K.gate.r) C.at = { kind: 'gate', id: g.id };
    }
    C.dockable = !!C.at;
    if (C.at && C.at.kind !== 'gate' && Y.hull < GS.maxHull(Y)) Y.hull = Math.min(GS.maxHull(Y), Y.hull + GS.maxHull(Y) * 0.5 * dt); // the station mends you
    return C.saveT >= K.save; // time to save
  };

  /* ---------- (K8-F) exploring ---------- */
  // the hazard you are in (if any) does its thing to you
  function hazards(C, dt) {
    const R = C.R, Y = R.you; let hz = null;
    if (!Y.dead) for (const h of C.haz) { const d = hyp(Y.x - h.x, Y.y - h.y); if (d < h.r) { hz = h; h.d = d; break; } }
    if (hz !== C.inHaz) { if (hz) R.events.push({ k: 'haz', haz: hz.k }); C.inHaz = hz; }
    if (!hz) return;
    const H = GS.HAZARDS[hz.k], sp = GS.moveSpeed(Y);
    if (H.slow) { const v = hyp(Y.vx, Y.vy), cap = sp * H.slow * GS.boostNow(Y); if (v > cap) { Y.vx *= cap / v; Y.vy *= cap / v; } }
    if (H.drain) { Y.fuel = Math.max(0, Y.fuel - H.drain * dt); Y.bWait = Math.max(Y.bWait, 0.5); }
    if (H.pull) { const d = hz.d || 1, f = sp * GS.BASE.accel * H.pull * dt; Y.vx += (hz.x - Y.x) / d * f; Y.vy += (hz.y - Y.y) / d * f; }
    const burn = H.core ? (hz.d < hz.r * H.core ? H.burn : 0) : H.burn || 0;
    if (burn) GS._sim.hurt(R, Y, GS.maxHull(Y) * burn * dt, null, 'hazard');
  }
  // salvaging derelicts, lighting gates, and the Explorer Log
  function explorer(C, dt) {
    const R = C.R, Y = R.you, S = C.S, K = GS.CAMP;
    let w = null;
    if (!Y.dead) for (const x of C.wrecks) if (!S.wrecks.includes(x.i) && hyp(Y.x - x.x, Y.y - x.y) < K.wreck.r) { w = x; break; }
    if (!w) C.salv = null;
    else {
      if (!C.salv || C.salv.i !== w.i) C.salv = { i: w.i, t: 0 };
      C.salv.t += dt;
      if (C.salv.t >= K.wreck.time) {
        const cr = K.wreck.cr[w.tier], xp = K.wreck.xp[w.tier], parts = loot(C, w.biome, K.wreck.parts[w.tier]);
        S.wrecks.push(w.i); S.cr += cr; GS._sim.gain(R, Y, xp); C.salv = null;
        R.events.push({ k: 'wreck', i: w.i, cr, xp, parts, x: w.x, y: w.y });
      }
    }
    if (!Y.dead) for (const g of C.gates) if (!GS.gateLit(S, g.id) && hyp(Y.x - g.x, Y.y - g.y) < K.gate.lit) { S.gates.push(g.id); R.events.push({ k: 'gate', id: g.id, x: g.x, y: g.y }); }
    if (!S.won && GS.campLog(C).every((L) => L.have >= L.n)) { S.won = true; S.cr += K.goal.cr; R.events.push({ k: 'won', cr: K.goal.cr }); }
  }
  // the Explorer Log: the Campaign's goal
  GS.campLog = (C) => [
    { id: 'areas', name: 'AREAS', have: C.seen.filter(Boolean).length, n: GS.CAMP.n * GS.CAMP.n },
    { id: 'wrecks', name: 'DERELICTS', have: C.S.wrecks.length, n: GS.WRECKS.length },
    { id: 'gates', name: 'GATES', have: C.S.gates.length, n: GS.OUTER.length },
    { id: 'bosses', name: 'BOSSES', have: C.S.bosses.length, n: GS.OUTER.length },
  ];
  // where you fly again when popped: Haven, or the outpost you last docked at
  function spawnAt(C) { const p = C.posts.find((q) => q.id === C.S.spawn); return p ? { x: p.x, y: p.y } : null; }
  // docking (at Haven or an outpost) makes it where you fly again
  GS.campDock = function (C) { if (!C.at) return null; if (C.at.kind !== 'gate') { C.S.spawn = C.at.id; C.R.spawnAt = spawnAt(C); } return C.at.kind; };
  // jump gates: Haven's is always lit; the others light up when you find them
  GS.gateLit = (S, id) => id === 'haven' || S.gates.includes(id);
  GS.jumpCost = (id) => (id === 'haven' ? 0 : GS.CAMP.gate.cost);
  GS.jumpWhy = function (C, id) {
    if (!C.at || C.at.kind !== 'gate') return 'NOT AT A GATE';
    if (!C.gates.some((g) => g.id === id)) return 'NO GATE';
    if (C.at.id === id) return 'YOU ARE HERE';
    if (!GS.gateLit(C.S, id)) return 'NOT FOUND YET';
    if (C.S.cr < GS.jumpCost(id)) return 'NEED ' + GS.jumpCost(id) + ' CR';
    return '';
  };
  GS.campJump = function (C, id) {
    if (GS.jumpWhy(C, id)) return false;
    const R = C.R, Y = R.you, g = C.gates.find((q) => q.id === id), from = { x: Y.x, y: Y.y };
    C.S.cr -= GS.jumpCost(id);
    Y.x = g.x; Y.y = g.y + 40; Y.vx = Y.vy = 0; Y.hist = [];
    for (const d of R.drones) if (d.own === Y.id) d.hp = 0; // (your drones stay behind; new ones come out)
    for (const p of C.pir) if (p.ship && p.ship.ai.foe === Y.id) { p.ship.ai.foe = null; p.ship.ai.mode = 'farm'; } // whoever chased you lost you
    stream(C); pirates(C); C.at = null; C.salv = null;
    R.events.push({ k: 'jump', id, from, x: Y.x, y: Y.y });
    return true;
  };

  // (K8-E) parts dropped by a base or boss: mostly its biome's part, the rest Alloy Plate
  function loot(C, biome, n) { const o = {}; for (let i = 0; i < n; i++) { const k = C.rnd() < 0.6 ? GS.BIOME_PART[biome] : 'plate'; o[k] = (o[k] | 0) + 1; C.S.parts[k] = (C.S.parts[k] | 0) + 1; } return o; }

  /* ---------- (K8-E) jobs from the station board ---------- */
  const JOB_KINDS = ['hunt', 'haul', 'base', 'boss'];
  GS.jobClean = function (j) {
    if (!j || typeof j !== 'object' || !JOB_KINDS.includes(j.kind)) return null;
    const n = j.n, ok = Number.isInteger(n) && n >= 1 && n <= 60 && Number.isInteger(j.cr) && j.cr >= 0 && j.cr <= 10000 && (j.kind === 'haul' ? GS.MATS[j.mat] : GS.OUTER.includes(j.biome));
    if (!ok) return null;
    const o = { kind: j.kind, n, have: Number.isInteger(j.have) && j.have >= 0 ? Math.min(j.have, n) : 0, cr: j.cr, parts: {} };
    if (j.kind === 'haul') o.mat = j.mat; else o.biome = j.biome;
    if (j.parts && typeof j.parts === 'object') for (const k of GS.PART_IDS) { const v = j.parts[k]; if (Number.isInteger(v) && v > 0 && v <= 20) o.parts[k] = v; }
    o.done = j.kind !== 'haul' && o.have >= n; return o;
  };
  // three offers, the same until you finish or drop a job (seeded by your save and how many jobs you have had)
  GS.jobOffers = function (S) {
    const rnd = GS.rng(S.seed * 31 + S.jobN * 7 + 1), J = GS.CAMP.jobs, lvl = GS.levelOf(S.xp), tier = lvl >= 30 ? 3 : lvl >= 14 ? 2 : 1, pick = (a) => a[Math.floor(rnd() * a.length)];
    const hunt = () => { const n = 3 + Math.floor(rnd() * 4); return { kind: 'hunt', biome: pick(GS.OUTER), n, cr: n * J.hunt * tier }; };
    const mats = GS.MAT_IDS.filter((m) => m !== 'gem'), M = pick(mats.slice(0, 4 + tier * 2)), hn = 8 + Math.floor(rnd() * 13);
    const out = [hunt(), { kind: 'haul', mat: M, n: hn, cr: Math.round(hn * GS.MATS[M].price * J.haulX) }];
    if (lvl >= 35 && rnd() < 0.5) out.push({ kind: 'boss', biome: pick(GS.OUTER), n: 1, cr: J.boss });
    else if (lvl >= 14) out.push({ kind: 'base', biome: pick(GS.OUTER), n: 1, cr: J.base });
    else out.push(hunt());
    return out.map((j) => GS.jobClean(Object.assign({ have: 0, parts: { [j.biome ? GS.BIOME_PART[j.biome] : 'plate']: J.part * (j.kind === 'boss' ? 4 : j.kind === 'base' ? 2 : 1) } }, j)));
  };
  GS.jobText = (j) => j.kind === 'hunt' ? 'POP ' + j.n + ' PIRATES IN ' + GS.BIOMES[j.biome].name.toUpperCase() : j.kind === 'haul' ? 'BRING ' + j.n + ' ' + GS.MATS[j.mat].name.toUpperCase() + ' HERE'
    : j.kind === 'base' ? 'BLOW UP A BASE IN ' + GS.BIOMES[j.biome].name.toUpperCase() : 'BEAT ' + GS.CLS[GS.BOSSES[j.biome].cls].name.toUpperCase();
  GS.jobHave = (S, j) => (j.kind === 'haul' ? Math.min(S.cargo[j.mat] | 0, j.n) : j.have);
  GS.jobReady = (S, j) => !!j && (j.kind === 'haul' ? (S.cargo[j.mat] | 0) >= j.n : j.done);
  GS.campTake = function (C, i) { const S = C.S; if (S.job) return false; const j = GS.jobOffers(S)[i]; if (!j) return false; S.job = j; return true; };
  GS.campClaim = function (C) {
    const S = C.S, j = S.job; if (!GS.jobReady(S, j)) return false;
    if (j.kind === 'haul') { S.cargo[j.mat] -= j.n; if (!S.cargo[j.mat]) delete S.cargo[j.mat]; }
    S.cr += j.cr; for (const k of Object.keys(j.parts)) S.parts[k] = (S.parts[k] | 0) + j.parts[k];
    S.job = null; S.jobN++; S.jobsDone++; return true;
  };
  GS.campDrop = function (C) { if (!C.S.job) return false; C.S.job = null; C.S.jobN++; return true; };
  // the job's target on the map (a cell), if it has one
  GS.jobCell = function (C) { const j = C.S.job; if (!j || j.kind === 'haul' || j.kind === 'hunt') return null; const p = C.pir.find((q) => q.kind === j.kind && q.biome === j.biome && q.alive); return p ? GS.campCell(p.hx, p.hy) : null; };

  /* ---------- the station ---------- */
  // what your next upgrades still need (SELL ALL keeps it)
  GS.keepFor = function (S) { const k = {}; for (const id of GS.UP_IDS) { const c = GS.upCost(S, id); if (c) for (const m of Object.keys(c)) if (m !== 'cr') k[m] = (k[m] || 0) + c[m]; } return k; };
  GS.campSell = function (C, mat, x) { // x: (K8-F) the price an outpost pays (x the station's)
    const S = C.S, keep = mat ? {} : GS.keepFor(S); let cr = 0;
    for (const k of mat ? [mat] : GS.MAT_IDS) { const have = S.cargo[k] | 0, n = Math.max(0, have - (keep[k] || 0)); if (n > 0) { cr += Math.floor(n * GS.MATS[k].price * (x || 1)); S.sold += n; S.cargo[k] = have - n; if (!S.cargo[k]) delete S.cargo[k]; } }
    S.cr += cr; return cr;
  };
  GS.upCost = (S, id) => GS.UPS[id].costs[S.up[id] | 0] || null;
  /* ---------- (K9-M) every Campaign item, for the ALL ITEMS screen: what it is, where it comes from and what it is for ---------- */
  GS.ITEM_KINDS = [['mat', 'MATERIALS'], ['part', 'PARTS'], ['up', 'UPGRADES'], ['ship', 'SHIPS']];
  GS.itemIds = (kind) => (kind === 'mat' ? GS.MAT_IDS : kind === 'part' ? GS.PART_IDS : kind === 'up' ? GS.UP_IDS : kind === 'ship' ? GS.CAMP_SHIP_IDS : []);
  const iname = (k) => (k === 'cr' ? 'CR' : GS.PARTS[k] ? GS.PARTS[k].short : GS.MATS[k] ? GS.MATS[k].name.toUpperCase() : k.toUpperCase());
  GS.costText = (c) => Object.keys(c).map((k) => (k === 'cr' ? c.cr + ' CR' : c[k] + ' ' + iname(k))).join(', ');
  // how many you have of an item (a number; upgrades: the level; ships: 1 if built)
  GS.itemHave = (S, kind, id) => (kind === 'mat' ? S.cargo[id] | 0 : kind === 'part' ? S.parts[id] | 0 : kind === 'up' ? S.up[id] | 0 : kind === 'ship' ? (S.owned.includes(id) ? 1 : 0) : 0);
  // { name, col, have: what the count means, rows: [[label, text]] } (all from the numbers above, so it never goes stale)
  GS.itemInfo = function (S, kind, id) {
    const rows = [], n = GS.itemHave(S, kind, id);
    if (kind === 'mat') {
      const M = GS.MATS[id], where = GS.BIOME_IDS.filter((b) => Object.keys(GS.BIOMES[b].rocks).some((r) => GS.ROCKS[r] && (GS.ROCKS[r].mat === id || (GS.ROCKS[r].also || []).some((q) => q[0] === id)) && GS.BIOMES[b].rocks[r] > 0));
      rows.push(['SELLS FOR', M.price + ' CR AT HAVEN']);
      rows.push(['FOUND IN', where.length ? where.map((b) => GS.BIOMES[b].name.toUpperCase()).join(', ') : 'NOWHERE YET']);
      const mk = GS.PART_IDS.filter((p) => GS.PARTS[p].need[id]); if (mk.length) rows.push(['MAKES', mk.map((p) => GS.PARTS[p].name.toUpperCase() + ' (' + GS.PARTS[p].need[id] + ')').join(', ')]);
      const up = []; for (const u of GS.UP_IDS) { const lv = []; GS.UPS[u].costs.forEach((c, i) => { if (c[id]) lv.push(i + 1); }); if (lv.length) up.push(GS.UPS[u].name.toUpperCase() + ' LV ' + lv.join(', ')); }
      if (up.length) rows.push(['UPGRADES', up.join('; ')]);
      const k = GS.keepFor(S)[id]; if (k) rows.push(['NEXT UPGRADES NEED', k + ' (SELL ALL KEEPS THEM)']);
      return { name: M.name.toUpperCase(), col: M.col, have: n + ' IN YOUR HOLD', rows };
    }
    if (kind === 'part') {
      const Pt = GS.PARTS[id], bs = GS.BIOME_IDS.filter((b) => GS.BIOME_PART[b] === id);
      rows.push(['MADE FROM', GS.costText(Pt.need) + ' AT THE REFINERY']);
      rows.push(['ALSO FROM', (bs.length ? 'BASES, BOSSES AND WRECKS IN ' + bs.map((b) => GS.BIOMES[b].name.toUpperCase()).join(', ') : 'BASES, BOSSES AND WRECKS ANYWHERE') + ', AND JOBS']);
      const sh = GS.CAMP_SHIP_IDS.filter((c) => GS.CAMP_SHIPS[c].cost[id]); if (sh.length) rows.push(['BUILDS', sh.map((c) => GS.CAMP_SHIPS[c].name.toUpperCase() + ' (' + GS.CAMP_SHIPS[c].cost[id] + ')').join(', ')]);
      return { name: Pt.name.toUpperCase(), col: Pt.col, have: n + ' AT THE STATION (NEVER LOST)', rows };
    }
    if (kind === 'up') {
      const U = GS.UPS[id];
      rows.push(['EACH LEVEL', U.about.toUpperCase()]);
      U.costs.forEach((c, i) => rows.push([(i < n ? 'DONE ' : 'LEVEL ') + (i + 1), GS.costText(c), i < n]));
      return { name: U.name.toUpperCase(), col: '#7affa0', have: 'LEVEL ' + n + ' OF ' + U.costs.length + ', AT HAVEN', rows };
    }
    if (kind === 'ship') {
      const Sh = GS.CAMP_SHIPS[id];
      rows.push(['DOES', Sh.about.toUpperCase()]);
      rows.push(['NEEDS', 'LEVEL ' + Sh.at]);
      rows.push(['COSTS', GS.costText(Sh.cost) + ' (HANGAR)']);
      return { name: Sh.name.toUpperCase(), col: '#ffd23a', have: n ? 'BUILT: SWAP TO IT IN THE HANGAR' : 'NOT BUILT YET', rows };
    }
    return null;
  };
  GS.canBuy = function (S, id) {
    const c = GS.upCost(S, id); if (!c) return false;
    return Object.keys(c).every((k) => (k === 'cr' ? S.cr >= c.cr : (S.cargo[k] | 0) >= c[k]));
  };
  GS.campBuy = function (C, id) {
    const S = C.S; if (!GS.canBuy(S, id)) return false;
    const c = GS.upCost(S, id);
    for (const k of Object.keys(c)) { if (k === 'cr') S.cr -= c.cr; else { S.cargo[k] -= c[k]; if (S.cargo[k] <= 0) delete S.cargo[k]; } }
    S.up[id]++;
    if (id === 'armor') { const Y = C.R.you, f = Y.hull / GS.maxHull(Y); Y.hullX = 1 + GS.CAMP.armorPer * S.up.armor; Y.hull = GS.maxHull(Y) * f; }
    return true;
  };
  /* ---------- (K8-D) the refinery and the hangar ---------- */
  const has = (S, need, from) => Object.keys(need).every((k) => (k === 'cr' ? S.cr >= need.cr : ((from === 'parts' || GS.PARTS[k] ? S.parts[k] : S.cargo[k]) | 0) >= need[k]));
  GS.canCraft = (S, id) => has(S, GS.PARTS[id].need);
  GS.campCraft = function (C, id, n) {
    const S = C.S, need = GS.PARTS[id].need; let made = 0;
    for (let i = 0; i < (n || 1) && GS.canCraft(S, id); i++) { for (const k of Object.keys(need)) { S.cargo[k] -= need[k]; if (!S.cargo[k]) delete S.cargo[k]; } S.parts[id] = (S.parts[id] | 0) + 1; made++; }
    return made;
  };
  GS.canBuild = (S, id) => !S.owned.includes(id) && has(S, GS.CAMP_SHIPS[id].cost);
  GS.campBuild = function (C, id) {
    const S = C.S; if (!GS.CAMP_SHIPS[id] || !GS.canBuild(S, id)) return false;
    const c = GS.CAMP_SHIPS[id].cost;
    for (const k of Object.keys(c)) { if (k === 'cr') S.cr -= c.cr; else { S.parts[k] -= c[k]; if (!S.parts[k]) delete S.parts[k]; } }
    S.owned.push(id); return true;
  };
  // can you fly this one now? ('line' = your line ship). Not if your hold would not fit in it.
  GS.flyWhy = function (C, id) {
    const S = C.S, Y = C.R.you, cls = id === 'line' ? S.line : id;
    if (id !== 'line' && !S.owned.includes(id)) return 'NOT BUILT';
    if (Y.lvl < GS.CLS[cls].at) return 'LEVEL ' + GS.CLS[cls].at;
    if (Y.cls === cls) return 'FLYING';
    if (GS.holdUsed(S) > GS.holdCap(Object.assign({}, S, { cls }))) return 'HOLD TOO FULL';
    return '';
  };
  GS.campFly = function (C, id) {
    if (GS.flyWhy(C, id)) return false;
    const S = C.S, Y = C.R.you, cls = id === 'line' ? S.line : id;
    GS._sim.setCls(C.R, Y, cls); S.cls = cls; return true;
  };

  // the world map's colours for one area (seen or not)
  GS.campMap = (C) => Array.from({ length: GS.CAMP.n * GS.CAMP.n }, (_, i) => { const K = GS.CAMP, A = GS.campCell(((i % K.n) + 0.5) * K.cell.w, (Math.floor(i / K.n) + 0.5) * K.cell.h); return { seen: C.seen[i], biome: A.biome, tier: A.tier, cx: A.cx, cy: A.cy }; });
})(globalThis);
