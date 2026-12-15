/* Banner War - data: units, maps, economy, difficulty. No DOM here (the soak test loads it in Node).
   Every number here is PROVISIONAL and meant to be tuned. */
(function (root) {
  'use strict';
  const BW = root.BW || (root.BW = {});

  // The world is drawn in "pixels"; the screen shows 320 x 180 of them, scaled up 3x.
  BW.VIEW = { w: 320, h: 180, scale: 3 };

  BW.ECONOMY = {
    startGold: 300,
    incomePerSec: 5,      // everyone gets this (mines are the other big source now)
    flagIncomePerSec: 3,  // extra per flag you hold
    popCap: 40,
    // (K5-E) each keep upgrade raises the army cap by this much: 40, then 50, then 60 on a normal map. PROVISIONAL.
    capPerKeep: 10,
  };

  // Gold mines: Miners walk out, dig, and carry gold home to the keep.
  BW.MINE = { gold: 2500, radius: 9 };

  // Keep upgrades (bought one at a time).
  BW.KEEP_UPGRADES = [
    { cost: 300, hp: 1500, dmg: 4 },
    { cost: 500, hp: 2000, dmg: 6 },
  ];

  // (K5-H) Your castle (keep) can hold troops: cap[level] of them (it grows with each keep upgrade). Troops inside are
  // safe, still count toward your army, and heal 'heal' hp a second. door: how close to the keep a troop must walk to
  // go in. planR: the size of a defense-plan post (wheel changes it). ALL PROVISIONAL.
  BW.CASTLE = { cap: [10, 15, 20], heal: 4, door: 16, planR: 40 };
  // What your new troops do when they finish training (in the castle's pop-up):
  //   rally: walk to your rally flag first (the old way); army: the rally flag is off: the army's order, or guard the keep if that order is Rally;
  //   castle: go into the castle (if it has room); plan: go to their type's post in your defense plan.
  BW.AFTER_TRAIN = [
    { id: 'rally', name: 'Rally flag', info: 'New troops walk to your rally flag first.' },
    { id: 'army', name: 'Flag off', info: 'New troops never walk to the rally flag: they follow the army’s order, or guard your keep if that order is Rally.' },
    { id: 'castle', name: 'Into castle', info: 'New troops go into your castle (while it has room).' },
    { id: 'plan', name: 'Defense plan', info: 'New troops go to their post in your defense plan.' },
  ];
  // Taking control of one of your units (T): it moves a bit faster and hits harder while you steer it.
  BW.CONTROL = { speed: 1.15, dmg: 1.25 };

  // Zoom levels for the battle camera (screen pixels per world pixel). Lower = see more. 1.5 = default.
  // K3-M: 0.5 and 0.4 show the whole of even the biggest map (Crimson Gate). PROVISIONAL.
  BW.ZOOMS = [0.4, 0.5, 0.65, 0.8, 1, 1.25, 1.5, 2, 2.5, 3];
  BW.DEFAULT_ZOOM = 1.5;

  // Training: buying a unit pays the gold at once and puts it in your keep's queue. One unit trains at a
  // time; it walks out of the keep when its training time (the unit's 'build', in seconds) is done.
  // Queued units already count toward the army cap. Provisional.
  // lanes: how many units train at the same time. They must be different types (two Footmen still go one after
  // the other, but a Footman and an Archer train side by side).
  // K2-P: lanes is where you START (1); every keep upgrade adds one more (so 1, 2, 3).
  BW.TRAINING = { queueMax: 5, aiQueue: 3, lanes: 1, queueByLevel: [5, 8, 10] }; // aiQueue: the computer general keeps at most this many waiting
  // K3-J: queueByLevel = how many can wait in line at keep level 0, 1, 2 (upgrading the keep lets you line up more). PROVISIONAL.
  // RALLY: how many rally flags you can have (new troops are shared out between them in turn).
  BW.RALLY = { max: 4 };
  // Enchantments (K3-K): put one on a single troop of yours (click it, then pick one). Each has 3 levels; cost[i] is
  // what level i+1 costs (buying it, then each upgrade). A troop has one enchantment; buying another replaces it.
  // (K5-R) On that one troop only (K5-E had made it the whole type). Pick several and you enchant them all at once: each
  // one pays its own price. Numbers per level. ALL PROVISIONAL.
  //   ice: its hits slow the enemy (slow, for time s); every `every` hits on the same enemy freeze it for `freeze` s.
  //   fire: its hits set the enemy burning (dps for time s).   vampiric: it heals by `steal` x the damage it deals.
  //   weak: enemies it hits deal `cut` less damage for time s.   boost: your other troops within r get +dmg and +speed.
  BW.ENCHANTS = {
    ice:      { name: 'Ice',       color: '#8fd8ff', cost: [80, 120, 180], slow: [0.3, 0.4, 0.5], time: 2, every: [5, 4, 3], freeze: 1, info: 'Hits slow enemies; every few hits on one enemy freeze it.' },
    fire:     { name: 'Fire',      color: '#ff8a3c', cost: [80, 120, 180], dps: [3, 5, 8], time: 3, info: 'Hits set enemies on fire for 3 s.' },
    vampiric: { name: 'Vampiric',  color: '#e0405a', cost: [90, 140, 200], steal: [0.2, 0.3, 0.4], info: 'Heals by part of the damage it deals.' },
    weak:     { name: 'Weakening', color: '#b07cff', cost: [70, 110, 160], cut: [0.15, 0.25, 0.35], time: 4, info: 'Enemies it hits deal less damage for 4 s.' },
    boost:    { name: 'Boost',     color: '#ffd84a', cost: [100, 150, 220], r: 40, dmg: [0.1, 0.15, 0.2], speed: [0.1, 0.15, 0.2], info: 'Your other troops nearby hit harder and move faster.' },
  };
  BW.ENCHANT_LIST = ['ice', 'fire', 'vampiric', 'weak', 'boost'];
  // (K5-E) An enchanted troop takes on its element's colours (armour, trim and magic; its team colour stays, so you can
  // still tell the sides apart), and gives off sparks of it: idle, when it attacks, and on what it hits.
  BW.ENCHANT_LOOK = {
    ice:      { metal: '#c8eeff', metalDark: '#5a9cc8', trim: '#eafcff', trimDark: '#7fc4e8', magic: '#8fd8ff', glow: '#dff6ff', robe: '#3f7fb0', robeLight: '#7fc4e8', robeDark: '#24506e', spark: ['#ffffff', '#dff6ff', '#8fd8ff'], drift: 'down' },
    fire:     { metal: '#ffb46a', metalDark: '#c0521e', trim: '#ffd84a', trimDark: '#e0702a', magic: '#ff7b2e', glow: '#ffd08a', robe: '#b8401a', robeLight: '#ff7b2e', robeDark: '#6e2410', spark: ['#ffd84a', '#ff8a3c', '#ff5a1e'], drift: 'up' },
    vampiric: { metal: '#8a1f30', metalDark: '#3e0a14', trim: '#ff5a72', trimDark: '#8a1a2c', magic: '#ff3a5a', glow: '#ff9aa8', robe: '#5e0f1e', robeLight: '#a32238', robeDark: '#2e060e', spark: ['#ff3a5a', '#e0405a', '#8a1a2c'], drift: 'down' },
    weak:     { metal: '#b39ae0', metalDark: '#5a3e8a', trim: '#d8bcff', trimDark: '#7a56c0', magic: '#b07cff', glow: '#e2c6ff', robe: '#5a3e8a', robeLight: '#9168ea', robeDark: '#2e1e4a', spark: ['#e2c6ff', '#b07cff', '#7a56c0'], drift: 'swirl' },
    boost:    { metal: '#ffe68a', metalDark: '#b8921e', trim: '#fff6c0', trimDark: '#d8b23a', magic: '#ffd84a', glow: '#fff2b0', robe: '#c79a1e', robeLight: '#ffd84a', robeDark: '#7a5a10', spark: ['#fff6c0', '#ffd84a', '#ffb020'], drift: 'up' },
  };
  BW.ENCHANT_UNLOCK = 'green-vale'; // win this campaign battle to unlock enchantments (always open in Custom Battles)

  // Q / E: attack or defend an area (a circle you drop with the mouse; the wheel sizes it). In world pixels.
  // defendReach: defenders fight enemies this far out (x radius); chase: never further than this from the middle.
  BW.AREA = { min: 24, max: 260, start: 64, grow: 1.15, defendReach: 1.25, chase: 1.6 };
  // Shooters (archers, mages) keep their distance: when an enemy unit they are shooting is closer than keep x their
  // range, they step back (and keep shooting). K2-K. PROVISIONAL.
  BW.KITE = { keep: 0.6 };
  // MARCH (K4-S): a move order from you is walked first and fought after. arrive: how close to its spot counts as
  // there (px); slack / extra: it stops marching anyway after (the walk's time x slack + extra s), e.g. when the
  // spot is crowded. PROVISIONAL.
  BW.MARCH = { arrive: 12, slack: 1.6, extra: 2 };
  // K3-F (all PROVISIONAL):
  // DEFEND: a Defend Area with flags in it keeps at least `hold` troops on each flag it owns and sends up to `take`
  //   onto a flag it doesn't own (or that enemies stand on); troops spread over `spread` x the circle; checked every `every` s.
  // REVENGE: an archer or mage shot by an enemy shooter goes after that shooter for `time` s (unless you picked its target).
  // SIEGE: with no enemy troops in sight, troops attack an enemy keep within `reach` x their sight.
  BW.DEFEND = { hold: 1, take: 3, spread: 0.8, every: 0.5 };
  BW.REVENGE = { time: 6 };
  BW.SIEGE = { reach: 1.6 };
  // R (K3-G): draw a shape to defend. Corners at least `step` px apart, at most `maxPoints`, and at least `minArea` px²
  // inside (smaller = not a shape). GROUPS: how many groups of troops you can save (keys 7, 8, 9, 0). PROVISIONAL.
  BW.DRAW = { step: 6, maxPoints: 48, minArea: 900 };
  BW.GROUPS = 4;
  // Custom Battles (K3-H): what you can set, and the limits. time in minutes; train / income are multipliers.
  BW.CUSTOM = { time: [3, 40], gold: [0, 5000], cap: [5, 150], cost: [0, 3000], start: [0, 20],
    train: [0.25, 0.5, 1, 1.5, 2, 4], income: [0, 0.5, 1, 1.5, 2, 3] };

  // kind: melee | arrow | bolt (instant magic, splash) | stone (lobbed, splash)
  // build: training time in seconds (Miners are the fastest by design). Provisional.
  // bonus: damage multiplier against a unit type, or "keep" for buildings.
  BW.BOG = { speed: 0.55 }; // (K5-R) how fast troops walk in a bog. PROVISIONAL.
  BW.UNITS = {
    miner:    { name: 'Miner',    sprite: 'miner',    cost: 50,  pop: 1, hp: 45,  dmg: 3,  cd: 1.0, range: 6,   speed: 30, sight: 40,  build: 1.5, kind: 'melee', radius: 3,
                worker: true, carry: 20, mineTime: 2.2, info: 'Digs gold at mines and carries it home. Does not fight.' },
    footman: { name: 'Footman',  sprite: 'footman',  cost: 50,  pop: 1, hp: 120, dmg: 12, cd: 0.8, range: 7,   speed: 22, sight: 64,  build: 3.5, kind: 'melee', radius: 3,
                armor: { arrow: 0.6 }, info: 'Tough shield fighter. Holds the front line. Its shield stops 40% of each arrow.' },
    archer:   { name: 'Archer',   sprite: 'archer',   cost: 100, pop: 1, hp: 60,  dmg: 9,  cd: 1.1, range: 72,  speed: 22, sight: 84,  build: 4.5, kind: 'arrow', radius: 3,
                info: 'Shoots from far away. Weak up close.' },
    mage:     { name: 'Mage',     sprite: 'mage',     cost: 300, pop: 2, hp: 55,  dmg: 22, cd: 2.0, range: 66,  speed: 18, sight: 80,  build: 8,   kind: 'bolt',  radius: 3,
                splash: 14, info: 'Magic bolts that hit a small crowd.' },
    catapult: { name: 'Catapult', sprite: 'catapult', cost: 600, pop: 3, hp: 220, dmg: 55, cd: 3.6, range: 135, minRange: 28, speed: 13, sight: 140, build: 14, kind: 'stone', radius: 8, keepAway: 0.45,
                splash: 26, fall: 0.5, push: 7, stagger: 0.3, bonus: { keep: 3 }, info: 'Slow. Lobs stones at the thickest crowd, knocks troops back, and smashes keeps from far away.' },
    // (K5-R) Catapult: it leads moving troops and throws at the thickest crowd near its target; the stone hurts less toward the
    // edge (fall: how much less at the very edge), throws troops back (push, px) and stops them for a moment (stagger, s added
    // to their next blow); it rolls back from troops closer than keepAway x its range. PROVISIONAL.
    // K3-J new units (all PROVISIONAL). Knight: heavy armour (arrows and blows hurt less) and a shield that guards
    // troops standing next to it. Healer: heals hurt troops nearby and stays out of fights. Horse Archer: a fast archer
    // on horseback.
    knight:   { name: 'Knight',   sprite: 'knight',   cost: 200, pop: 2, hp: 300, dmg: 11, cd: 1.0, range: 8,   speed: 17, sight: 64,  build: 7,   kind: 'melee', radius: 4,
                armor: { arrow: 0.5, melee: 0.7 }, guard: { r: 22, cut: 0.2 }, info: 'Heavy armour: arrows do half, blows 70%. Troops next to it take 20% less damage.' },
    healer:   { name: 'Healer',   sprite: 'healer',   cost: 150, pop: 1, hp: 65,  dmg: 0,  cd: 1.3, range: 50,  speed: 22, sight: 96,  build: 5,   kind: 'heal', radius: 3,
                heal: 10, info: 'Heals the most hurt troop nearby (10 health a heal). Doesn\u2019t fight, and backs away from enemies.' },
    horseArcher: { name: 'Horse Archer', sprite: 'horseArcher', cost: 225, pop: 2, hp: 95, dmg: 8, cd: 1.0, range: 62, speed: 36, sight: 84, build: 6, kind: 'arrow', radius: 6,
                info: 'A fast archer on horseback: shoots on the move and rides away from anything that gets close.' },
    // (K5-S) Chapter 2, one for each battle won there (ALL PROVISIONAL).
    // Berserker: rage = how much harder and faster it hits when nearly dead. Crossbow: ignores armour and goes through into a
    // second troop (pierce: how much of the blow that one takes). Bomber: a short, quick throw. Bannerman: aura = everyone of
    // yours within r hits harder, walks faster and mends (regen, hp a second); it does not fight. Golem: slam = splash around
    // what it hits; nothing pushes or stops it.
    berserker: { name: 'Berserker', sprite: 'berserker', cost: 125, pop: 1, hp: 115, dmg: 13, cd: 0.8, range: 7, speed: 28, sight: 72, build: 5, kind: 'melee', radius: 3,
                rage: 0.8, info: 'The more it is hurt, the harder and faster it hits.' },
    crossbow: { name: 'Crossbow', sprite: 'crossbow', cost: 175, pop: 1, hp: 65, dmg: 19, cd: 2.1, range: 80, speed: 19, sight: 92, build: 6, kind: 'arrow', radius: 3,
                noArmor: true, pierce: 0.6, info: 'Slow, heavy bolts that ignore shields and armour and go on into the troop behind.' },
    bomber:   { name: 'Bomber',   sprite: 'bomber',   cost: 250, pop: 2, hp: 80, dmg: 30, cd: 2.8, range: 58, minRange: 12, speed: 22, sight: 74, build: 7, kind: 'stone', radius: 3, keepAway: 0.4,
                splash: 18, fall: 0.4, push: 5, stagger: 0.25, bonus: { keep: 1.5 }, info: 'Throws bombs that hurt and scatter a crowd.' },
    bannerman: { name: 'Bannerman', sprite: 'bannerman', cost: 200, pop: 1, hp: 100, dmg: 0, cd: 1, range: 46, speed: 23, sight: 90, build: 6, kind: 'aura', radius: 3,
                aura: { r: 46, dmg: 0.15, speed: 0.15, regen: 1.5 }, info: 'Doesn\u2019t fight. Your troops around it hit harder, walk faster and slowly mend.' },
    golem:    { name: 'Golem',    sprite: 'golem',    cost: 500, pop: 4, hp: 850, dmg: 36, cd: 1.9, range: 9, speed: 12, sight: 64, build: 14, kind: 'melee', radius: 7,
                armor: { arrow: 0.5 }, slam: 16, heavy: true, info: 'A huge stone giant. Slow, very tough, and its blows hit everyone around.' },
    // Red army
    raider:   { name: 'Raider',   sprite: 'footman',  cost: 50,  pop: 1, hp: 100, dmg: 12, cd: 0.8, range: 7,   speed: 24, sight: 64,  build: 3.5, kind: 'melee', radius: 3,
                info: 'Fast, hard-hitting shock troop.' },
    pikeman:  { name: 'Pikeman',  sprite: 'spearman', cost: 125, pop: 1, hp: 105, dmg: 10, cd: 0.9, range: 10,  speed: 20, sight: 64,  build: 5,   kind: 'melee', radius: 3,
                bonus: { rider: 3 }, info: 'Holds the line.' },
    rider:    { name: 'Rider',    sprite: 'rider',    cost: 250, pop: 2, hp: 150, dmg: 16, cd: 1.0, range: 8,   speed: 40, sight: 84,  build: 7,   kind: 'melee', radius: 6,
                bonus: { archer: 1.8, mage: 1.8, hexer: 1.8 }, info: 'Fast charger. Hunts archers and mages.' },
    warlord:  { name: 'Iron Warlord', sprite: 'warlord', cost: 1500, pop: 6, hp: 3800, dmg: 42, cd: 1.7, range: 12, speed: 11, sight: 80, build: 30, kind: 'melee', radius: 8,
                armor: { arrow: 0.6 }, slam: 24, heavy: true, boss: true, info: 'The red army\u2019s champion.' },
    hexer:    { name: 'Hexer',    sprite: 'mage',     cost: 300, pop: 2, hp: 55,  dmg: 22, cd: 2.0, range: 66,  speed: 18, sight: 80,  build: 8,   kind: 'bolt',  radius: 3,
                splash: 14, info: 'Fire magic that hits a small crowd.' },
  };

  BW.PLAYER_ROSTER = ['miner', 'footman', 'archer', 'mage', 'catapult', 'knight', 'healer', 'horseArcher', 'berserker', 'crossbow', 'bomber', 'bannerman', 'golem']; // (K5-E: no Spearman; K5-S: Chapter 2's five)
  BW.CHAPTERS = [{ id: 1, name: 'Chapter 1', title: 'The Red Road' }, { id: 2, name: 'Chapter 2', title: 'The Iron Warlord' }];
  BW.chapterOf = (m) => m.chapter || 1;
  // (K5-S) Chapter 2's rules (ALL PROVISIONAL). VENT: a vent smokes for `warn` s, then bursts (dmg, push), every `every` s.
  // CHEST: a pair of chests (one on each side) drops every `every` s, at most `max` lying around, `gold` each.
  BW.VENT = { every: 15, warn: 2.6, dmg: 42, push: 10 };
  BW.CHEST = { every: 13, first: 8, max: 6, gold: 90, r: 10 };
  BW.STARTING_UNITS = ['miner', 'footman', 'archer'];
  // (K6-K) Every campaign battle unlocks ONE unit, the first time you win it. Before K6-K, Green Vale and Dune Road gave two each
  // and the last two Chapter 1 battles none: what an old save got that way it keeps (OLD_UNLOCK, read once when loading).
  BW.OLD_UNLOCK = { 'frost-field': ['knight'], 'green-vale': ['mage', 'healer'], 'dune-road': ['catapult', 'horseArcher'] };

  BW.KEEP = { hp: 4500, dmg: 9, cd: 1.2, range: 84, radius: 14 };
  // A flag you hold also heals your hurt troops standing near it (heal hp a second, within healR).
  BW.FLAG = { radius: 22, rate: 0.3, heal: 3, healR: 40 };

  // How the red general plays. income: its gold from the keep; think: seconds between decisions; wave: how much
  // stronger it wants to be before attacking; miners: the most Miners it keeps; raid: chance it sends riders after
  // your Miners; firstWave: no attack before this many seconds; regroup: pulls back a losing attack to try again;
  // upgrade: upgrades its keep. (Your side never gets any of this for free.) Tuned 2026-11-19 so that the same AI
  // playing your side wins most Easy battles, about half on Normal and fewer on Hard. Provisional.
  // K3-N: enchant = the chance, at each decision, that the general spends spare gold on an enchantment (on maps with
  // enemyEnchants, and in Custom Battles); spare = gold it keeps on top of the price (less once its army is nearly full).
  // PROVISIONAL.
  BW.DIFFICULTY = {
    easy:   { name: 'Easy',   income: 0.7,  think: 2.6, wave: 1.5, miners: 4, raid: 0,    firstWave: 150, regroup: false, upgrade: false, enchant: 0.12, spare: 400 },
    normal: { name: 'Normal', income: 1.0,  think: 1.4, wave: 1.0, miners: 6, raid: 0.25, firstWave: 70,  regroup: true,  upgrade: true, enchant: 0.45, spare: 300 },
    hard:   { name: 'Hard',   income: 1.5,  think: 0.8, wave: 0.8, miners: 8, raid: 0.4,  firstWave: 45,  regroup: true,  upgrade: true, enchant: 0.7, spare: 100 },
  };

  // Maps get bigger as the campaign goes on. Every map is bigger than one screen (320 x 180).
  // 2026-11-19: every map is about 1.5x wider and 1.35x taller than before, so the keeps sit about
  // 50% farther apart (keeps, flags and mines all scaled together, decor scaled with area, time +30%). Provisional.
  BW.MAPS = [
    { id: 'frost-field', chapter: 1, name: 'Frost Field', biome: 'snow', w: 960, h: 486, time: 780, aiIncome: 0.85,
      desc: 'A snowy plain. Learn the basics: send troops, take flags, break the keep.',
      keeps: { blue: [84, 243], red: [876, 243] }, flags: [[480, 243], [480, 95], [480, 392]], mines: [[240, 95], [240, 392], [720, 95], [720, 392], [150, 150], [150, 336], [810, 150], [810, 336]],
      enemyRoster: ['raider', 'archer'], unlock: ['knight'], decor: { trees: 142, rocks: 49 } },
    { id: 'green-vale', name: 'Green Vale', biome: 'grass', w: 1200, h: 567, time: 860, aiIncome: 0.95,
      desc: 'Rolling hills with four flags. The enemy brings pikemen.',
      keeps: { blue: [96, 284], red: [1104, 284] }, flags: [[390, 149], [810, 419], [600, 284], [600, 68]], mines: [[255, 122], [255, 446], [945, 122], [945, 446], [600, 486], [170, 200], [170, 370], [1030, 200], [1030, 370]],
      enemyRoster: ['raider', 'archer', 'pikeman', 'knight'], enemyEnchants: true, unlock: ['mage'], decor: { trees: 223, rocks: 61 } },
    { id: 'dune-road', name: 'Dune Road', biome: 'sand', w: 1320, h: 648, time: 940, aiIncome: 1.0,
      desc: 'A long desert road. Watch out for fast riders.',
      keeps: { blue: [105, 513], red: [1215, 135] }, flags: [[450, 405], [870, 243], [660, 324], [300, 122], [1035, 540]], mines: [[240, 338], [450, 594], [1080, 311], [870, 54], [660, 162], [660, 513], [130, 400], [280, 600], [1190, 250], [1040, 40]],
      enemyRoster: ['raider', 'archer', 'pikeman', 'rider', 'knight', 'healer'], enemyEnchants: true, unlock: ['healer'], decor: { trees: 162, rocks: 101 } },
    // (K5-R) the fen: bogs = [x, y, radius] where everyone on foot or hoof walks at BW.BOG.speed
    { id: 'hollow-fen', name: 'Hollow Fen', biome: 'fen', w: 1440, h: 700, time: 980, aiIncome: 1.0,
      desc: 'Misty wetland. Troops wade slowly through the dark bogs: go around, or catch the enemy stuck in one.',
      keeps: { blue: [110, 520], red: [1330, 180] }, flags: [[720, 350], [450, 250], [990, 450], [400, 590], [1040, 110]], mines: [[250, 400], [1190, 300], [250, 620], [1190, 80], [560, 600], [880, 100], [130, 390], [1310, 310], [620, 120], [820, 580]],
      bogs: [[720, 350, 78], [540, 420, 62], [900, 280, 62], [600, 190, 54], [840, 510, 54], [330, 330, 46], [1110, 370, 46], [720, 560, 50], [720, 140, 50]],
      enemyRoster: ['raider', 'archer', 'pikeman', 'rider', 'knight', 'healer', 'horseArcher'], enemyEnchants: true, unlock: ['catapult'], decor: { trees: 190, rocks: 60 } },
    { id: 'crimson-gate', name: 'Crimson Gate', biome: 'ash', w: 1560, h: 729, time: 1010, aiIncome: 1.05, popCap: 50,
      desc: 'The red army\'s home. Burnt land, five flags and their whole army.',
      keeps: { blue: [105, 365], red: [1455, 365] }, flags: [[450, 162], [450, 567], [780, 365], [1110, 162], [1110, 567]], mines: [[255, 189], [255, 540], [1305, 189], [1305, 540], [780, 108], [780, 621], [170, 260], [170, 470], [1390, 260], [1390, 470], [400, 365], [1160, 365]],
      enemyRoster: ['raider', 'archer', 'pikeman', 'rider', 'hexer', 'knight', 'healer', 'horseArcher'], enemyEnchants: true, unlock: ['horseArcher'], decor: { trees: 182, rocks: 122 } },

    /* ---------- Chapter 2 (K5-S): every battle has its own rule ---------- */
    { id: 'ember-fields', chapter: 2, name: 'Ember Fields', biome: 'lava', w: 1400, h: 680, time: 960, aiIncome: 1.0, popCap: 50,
      rule: 'Fire vents burst all over the field. Watch for smoke.',
      desc: 'Burning ground. A vent smokes before it bursts and hurts everyone near it: lead the enemy into one.',
      keeps: { blue: [105, 340], red: [1295, 340] }, flags: [[700, 340], [430, 160], [970, 520], [430, 520], [970, 160]], mines: [[250, 150], [1150, 530], [250, 530], [1150, 150], [180, 240], [1220, 440], [180, 440], [1220, 240], [560, 90], [840, 590]],
      vents: [[700, 340, 40], [570, 270, 34], [830, 410, 34], [570, 420, 34], [830, 260, 34], [430, 340, 32], [970, 340, 32], [700, 180, 36], [700, 500, 36], [320, 230, 28], [1080, 450, 28], [320, 450, 28], [1080, 230, 28]],
      enemyRoster: ['raider', 'archer', 'pikeman', 'rider', 'knight', 'healer', 'berserker'], enemyEnchants: true, unlock: ['berserker'], decor: { trees: 110, rocks: 130 } },
    { id: 'gilded-vale', chapter: 2, name: 'Gilded Vale', biome: 'grass', w: 1240, h: 600, time: 900, aiIncome: 1.0, popCap: 50, incomeK: 0.5,
      rule: 'Little gold from your keep: treasure chests drop all over the vale.',
      desc: 'An old king hid his gold here. Two mines each and poor taxes, but chests keep dropping: be there first.',
      keeps: { blue: [100, 300], red: [1140, 300] }, flags: [[620, 300], [370, 120], [870, 480], [370, 480], [870, 120]], mines: [[190, 150], [1050, 450], [190, 450], [1050, 150]],
      chests: [[430, 300], [810, 300], [540, 150], [700, 450], [540, 450], [700, 150], [290, 230], [950, 370], [290, 370], [950, 230], [620, 80], [620, 520]],
      enemyRoster: ['raider', 'archer', 'rider', 'knight', 'healer', 'horseArcher', 'crossbow'], enemyEnchants: true, unlock: ['crossbow'], decor: { trees: 170, rocks: 60 } },
    { id: 'long-night', chapter: 2, name: 'The Long Night', biome: 'snow', w: 1180, h: 560, time: 330, aiIncome: 0.5, popCap: 60, night: true,
      mode: { kind: 'hold', first: 24, every: 27, base: 1, grow: 95 },
      rule: 'Hold your keep until the sun comes up.',
      desc: 'They come out of the dark, more each time. You win if your keep still stands when the clock runs out.',
      keeps: { blue: [270, 280], red: [1060, 280] }, flags: [[270, 100], [270, 460], [560, 280]], mines: [[90, 180], [90, 380], [400, 90], [400, 470], [160, 100], [960, 110], [960, 450], [1110, 190], [1110, 370], [880, 280]],
      enemyRoster: ['raider', 'archer', 'pikeman', 'rider', 'hexer', 'berserker', 'bomber'], enemyEnchants: true, unlock: ['bomber'], decor: { trees: 150, rocks: 50 } },
    { id: 'banner-hill', chapter: 2, name: 'Banner Hill', biome: 'sand', w: 1260, h: 640, time: 900, aiIncome: 0.82, popCap: 50,
      mode: { kind: 'score', to: 600 },
      rule: 'Every flag you hold gives a point a second. First to 600 wins.',
      desc: 'Seven old banners on one hill. Hold more of them for longer than the enemy does.',
      keeps: { blue: [105, 320], red: [1155, 320] }, flags: [[630, 320], [630, 110], [630, 530], [420, 220], [840, 420], [420, 420], [840, 220]], mines: [[230, 110], [1030, 530], [230, 530], [1030, 110], [160, 210], [1100, 430], [160, 430], [1100, 210], [520, 60], [740, 580]],
      enemyRoster: ['raider', 'archer', 'rider', 'knight', 'healer', 'horseArcher', 'bannerman'], enemyEnchants: true, unlock: ['bannerman'], decor: { trees: 130, rocks: 90 } },
    { id: 'warlords-march', chapter: 2, name: 'The Warlord\u2019s March', biome: 'blight', w: 1500, h: 700, time: 1020, aiIncome: 0.8, popCap: 60,
      mode: { kind: 'boss', unit: 'warlord', march: 150 },
      rule: 'Slay the Iron Warlord. After 2:30 he marches on your keep.',
      desc: 'The Iron Warlord leads the red army himself. Fell him, or bring down his keep, and the war is over.',
      keeps: { blue: [105, 350], red: [1395, 350] }, flags: [[750, 350], [440, 150], [1060, 550], [440, 550], [1060, 150]], mines: [[250, 150], [1250, 550], [250, 550], [1250, 150], [170, 240], [1330, 460], [170, 460], [1330, 240], [600, 90], [900, 610], [560, 350], [940, 350]],
      enemyRoster: ['raider', 'archer', 'pikeman', 'rider', 'hexer', 'knight', 'healer', 'berserker', 'crossbow', 'bomber', 'bannerman'], enemyEnchants: true, unlock: ['golem'], decor: { trees: 190, rocks: 110 } },
  ];

  // Returns a list of problems (empty = all good).
  BW.validate = function () {
    const out = [];
    for (const [id, u] of Object.entries(BW.UNITS)) {
      for (const k of ['cost', 'pop', 'hp', 'dmg', 'cd', 'range', 'speed', 'sight', 'build', 'radius']) {
        if (!(Number.isFinite(u[k]) && (u[k] > 0 || (k === 'dmg' && (u.kind === 'heal' || u.kind === 'aura') && u[k] === 0)))) out.push('unit ' + id + ': ' + k + ' must be > 0'); // (healers deal no damage)
      }
      if (!['melee', 'arrow', 'bolt', 'stone', 'heal', 'aura'].includes(u.kind)) out.push('unit ' + id + ': bad kind');
    }
    for (const t of BW.PLAYER_ROSTER) if (!BW.UNITS[t]) out.push('player roster: unknown unit ' + t);
    if (!(Number.isInteger(BW.TRAINING.queueMax) && BW.TRAINING.queueMax > 0)) out.push('training: queueMax must be a whole number > 0');
    if (!(BW.TRAINING.aiQueue > 0 && BW.TRAINING.aiQueue <= BW.TRAINING.queueMax)) out.push('training: aiQueue must be 1..queueMax');
    if (BW.TRAINING.queueByLevel.length !== BW.KEEP_UPGRADES.length + 1 || BW.TRAINING.queueByLevel[0] !== BW.TRAINING.queueMax) out.push('training: queueByLevel needs one per keep level, starting at queueMax');
    for (const [t, u] of Object.entries(BW.UNITS)) if (u.kind === 'heal' && !(u.heal > 0)) out.push('unit ' + t + ': a healer needs heal > 0');
    for (const k of BW.ENCHANT_LIST) { const E = BW.ENCHANTS[k]; if (!E || E.cost.length !== 3 || !E.cost.every((c, i) => c > 0 && (!i || c >= E.cost[i - 1]))) out.push('enchant ' + k + ': needs 3 rising costs'); }
    if (!BW.MAPS.some((m) => m.id === BW.ENCHANT_UNLOCK)) out.push('enchant unlock map missing');
    if (!(Number.isInteger(BW.TRAINING.lanes) && BW.TRAINING.lanes >= 1)) out.push('training: lanes must be a whole number >= 1');
    if (!(BW.AREA.min > 0 && BW.AREA.max > BW.AREA.min && BW.AREA.grow > 1)) out.push('area: bad sizes');
    for (const [id, u] of Object.entries(BW.UNITS)) {
      if (id !== 'miner' && u.build <= BW.UNITS.miner.build) out.push('unit ' + id + ': must train slower than the Miner');
    }
    const ids = new Set();
    for (const m of BW.MAPS) {
      if (ids.has(m.id)) out.push('map ' + m.id + ': duplicate id');
      ids.add(m.id);
      if (m.w <= BW.VIEW.w || m.h <= BW.VIEW.h) out.push('map ' + m.id + ': must be bigger than one screen');
      for (const t of m.enemyRoster) if (!BW.UNITS[t]) out.push('map ' + m.id + ': unknown enemy unit ' + t);
      for (const t of [].concat(m.unlock || [])) if (!BW.PLAYER_ROSTER.includes(t)) out.push('map ' + m.id + ': unlock ' + t + ' is not a player unit');
      if ([].concat(m.unlock || []).length !== 1) out.push('map ' + m.id + ': must unlock exactly one unit (K6-K)');
      const inside = ([x, y]) => x > 20 && y > 20 && x < m.w - 20 && y < m.h - 20;
      if (!inside(m.keeps.blue) || !inside(m.keeps.red)) out.push('map ' + m.id + ': keep outside the map');
      for (const f of m.flags) if (!inside(f)) out.push('map ' + m.id + ': flag outside the map');
      for (const f of m.mines || []) if (!inside(f)) out.push('map ' + m.id + ': mine outside the map');
      for (const [x, y, r] of m.bogs || []) { if (!(r > 10) || !inside([x, y])) out.push('map ' + m.id + ': bad bog'); for (const k of [m.keeps.blue, m.keeps.red]) if (Math.hypot(x - k[0], y - k[1]) < r + 60) out.push('map ' + m.id + ': a bog at a keep'); }
      if (!BW.CHAPTERS.some((c) => c.id === BW.chapterOf(m))) out.push('map ' + m.id + ': unknown chapter');
      for (const [x, y, r] of m.vents || []) if (!(r > 10) || !inside([x, y])) out.push('map ' + m.id + ': bad vent');
      for (const c of m.chests || []) if (!inside(c)) out.push('map ' + m.id + ': chest outside the map');
      if ((m.chests || []).length % 2) out.push('map ' + m.id + ': chests come in pairs');
      if (m.mode && (!['hold', 'score', 'boss'].includes(m.mode.kind) || (m.mode.kind === 'boss' && !BW.UNITS[m.mode.unit]))) out.push('map ' + m.id + ': bad mode');
      if (!(m.mines && m.mines.length)) out.push('map ' + m.id + ': has no mines');
      for (const [mx, my] of m.mines || []) for (const k of [m.keeps.blue, m.keeps.red]) if (Math.hypot(mx - k[0], my - k[1]) < 50) out.push('map ' + m.id + ': mine on top of a keep');
      const side = (team) => (m.mines || []).filter(([mx, my]) => Math.hypot(mx - m.keeps[team][0], my - m.keeps[team][1]) < Math.hypot(mx - m.keeps[team === 'blue' ? 'red' : 'blue'][0], my - m.keeps[team === 'blue' ? 'red' : 'blue'][1])).length;
      if (Math.abs(side('blue') - side('red')) > 1) out.push('map ' + m.id + ': mines are not shared fairly');
    }
    return out;
  };
})(typeof window !== 'undefined' ? window : globalThis);
