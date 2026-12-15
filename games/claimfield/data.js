/* Claimfield - data: map, buildings, units, economy. No DOM (the soak test loads it in Node).
   Every number here is PROVISIONAL and meant to be tuned. */
(function (root) {
  'use strict';
  const CF = root.CF || (root.CF = {});

  // The map is about 2.5 x 3 screens. Land is tracked on a grid of small cells.
  CF.WORLD = { w: 2400, h: 1584, cell: 6 };
  CF.ROUND_TIME = 600; // seconds
  // (K4-K) a building site takes extra damage: x(1 + extra) when nobody has started it, easing to x1 as it is finished
  CF.SITE = { extra: 2.5 };
  // (K4-L) How units think. focus: a target already has enough attackers when they number its hp / hpPer (rounded up);
  // more pick something else unless nothing else is near (its score is x over). flee: how close (px) an enemy fighter
  // gets before a builder, scout or sapper backs off (for `calm` s). siteCap: most builders on one site (the rest
  // repair or wait). repair: builders mend buildings under `below` of their hp, `hps` hp a second each, when no enemy is
  // within `safe`. guard: while your army is out attacking, enough of the nearest fighters (power x margin) turn back
  // to deal with enemies on your land. spread: scouts and sappers keep their spots this far apart. All PROVISIONAL.
  CF.BRAIN = { focus: { hpPer: 45, over: 3 }, flee: { builder: 110, scout: 140, sapper: 130 }, calm: 3, siteCap: 3,
    repair: { below: 0.8, hps: 22, safe: 160 }, guard: { margin: 1.4, check: 1 }, spread: { scout: 120, sapper: 150 } };
  CF.START = { gold: 70, radius: 90, builders: 2 }; // (K3-P: 70 gold to start, was 150; a match option changes it)
  // Army room: popBase units, plus perHouse for every finished House, never more than popMax.
  // (K6-V) the Modern HUD's panels can be stretched: each side from min to max times its normal size, one side at most ratio times the
  // other (so words stay readable), grabbed within edge pixels of a side. PROVISIONAL
  CF.HUDBOX = { min: 0.6, max: 2, ratio: 1.7, edge: 7, ids: ['card', 'stand', 'dock'] };
  CF.ECON = { base: 2, perLandPct: 0.25, popBase: 15, perHouse: 5, popMax: 60 };
  // Units take time to train (seconds, per unit: see "train" on each unit). Each Barracks (and the Keep, for
  // Builders) trains one at a time and can have up to queueMax waiting. More Barracks = more at once.
  // perBarracks: every finished Barracks after the first trains everyone 25% faster, up to maxSpeed times as fast.
  CF.TRAINING = { queueMax: 5, perBarracks: 0.25, maxSpeed: 2 };
  // Stamina: it drains while you are off your land and fills back up (refill times as fast) on it. When it runs
  // out you walk at "tired" speed until you are home. More land = more stamina: base + perLand seconds per 1%.
  CF.STAMINA = { base: 10, perLand: 0.5, max: 30, refill: 3, tired: 0.6 }; // (Survival only since K2-E, and it can be switched off)
  // Sprint (hold Space): walk "mult" times as fast while the Boost bar lasts. full = seconds of sprint when full;
  // it fills back up at "refill" seconds a second, starting "delay" seconds after you stop sprinting.
  CF.SPRINT = { mult: 1.5, full: 4, refill: 0.6, delay: 1 };
  // Anyone (surveyors and units) moves this much slower on someone else's land. Open land is normal speed.
  CF.FOREIGN = { slow: 0.85 };
  // Defenders (army on Defend) go after any enemy unit on your land or within "edge" px of it, from up to
  // "alarm" px away (not only what they can see).
  CF.DEFEND = { edge: 60, alarm: 650 };
  // Match options on the start screen (the first value in each list is NOT the default: see "def").
  CF.OPTIONS = {
    enemies: { name: 'Enemies', list: [1, 2, 3, 4, 5, 6, 7, 8], def: 4 },
    factory: { name: 'Factory gold', list: [{ id: 'slow', name: 'Slow', gold: 1 }, { id: 'normal', name: 'Normal', gold: 2 }, { id: 'fast', name: 'Fast', gold: 3 }], def: 'normal' },
    reach:   { name: 'Build reach', list: [{ id: 'short', name: 'Short', px: 180 }, { id: 'normal', name: 'Normal', px: 240 }, { id: 'long', name: 'Long', px: 340 }, { id: 'far', name: 'Very long', px: 480 }], def: 'normal' },
    // Building gap: how far apart buildings must be (px between their edges). Close = the old gap. A gap over 20
    // also makes your starting land bigger by the difference, so a Barracks still fits next to your keep.
    powerups: { name: 'Power-ups', list: ['on', 'off'], def: 'on' },
    stamina:  { name: 'Stamina', list: ['on', 'off'], def: 'on' }, // (Survival only)
    // Rival lords (K3-U, Survival only): now and then (rarely) a computer player settles somewhere on the map, away from you.
    rivals:   { name: 'Rival lords', list: ['on', 'off'], def: 'on' },
    hearts:   { name: 'Hearts', list: ['on', 'off'], def: 'on' },
    // A keep standing on someone else's land for CF.CAPTURE.keepHold seconds knocks its owner out (K2-G).
    keepHold: { name: 'Lose a held keep', list: ['on', 'off'], def: 'on' },
    // Knock someone out and their land and buildings become yours (off: their land goes back to no one).
    takeLand: { name: 'Take their land', list: ['on', 'off'], def: 'off' },
    // Cut cooldown (K2-N): after your rope is cut (and the stun), how long nobody can cut it again.
    cutCool: { name: 'Cut cooldown', list: [{ id: 'off', name: 'Off', s: 0 }, { id: 'short', name: 'Short', s: 1 }, { id: 'long', name: 'Long', s: 5 }], def: 'off' }, // (K4-I: no cooldown by default)
    // Separated land (K2-N): when someone's claim cuts a piece of your land off from your keep, that piece stays yours
    // (Off), becomes theirs (Claim) or becomes no one's (Destroy).
    separated: { name: 'Separated land', list: [{ id: 'off', name: 'Off' }, { id: 'claim', name: 'Claim' }, { id: 'destroy', name: 'Destroy' }], def: 'off' },
    // Start gold (K3-P): what everyone (you and the bots) starts with. PROVISIONAL list.
    startGold: { name: 'Start gold', list: [{ id: 'g0', name: '0', gold: 0 }, { id: 'g40', name: '40', gold: 40 }, { id: 'g70', name: '70', gold: 70 }, { id: 'g150', name: '150', gold: 150 }, { id: 'g300', name: '300', gold: 300 }, { id: 'g600', name: '600', gold: 600 }], def: 'g70' },
    spacing: { name: 'Building gap', list: [{ id: 'close', name: 'Close', px: 8 }, { id: 'normal', name: 'Normal', px: 20 }, { id: 'wide', name: 'Wide', px: 40 }], def: 'normal' },
  };
  // Power-ups lying on the map. A surveyor who walks over one takes it. Every "every" seconds a new one may appear
  // (at most "max" at once, each lasts "life" seconds), only on open land (and stays if that land is claimed). w = how often each kind turns up.
  CF.PICKUPS = {
    every: 14, max: 6, life: 60, r: 14, tries: 60, // (tries: spots looked at for one; K5-Y: only land nobody owns will do)
    kinds: {
      gold:    { name: 'Gold bag',    w: 3, amount: 150, info: '+150 gold' },
      speed:   { name: 'Swift boots', w: 2, time: 12, mult: 1.4, info: 'Walk 40% faster for 12 s' },
      shield:  { name: 'Rope shield', w: 2, time: 10, info: 'Nobody can cut your rope for 10 s' },
      stamina: { name: 'Second wind', w: 2, time: 12, info: 'Full stamina, and it doesn\u2019t run down for 12 s' },
      heart:   { name: 'Heart',       w: 1, info: 'Get back a lost life', heart: true },
      repair:  { name: 'Mason\u2019s kit', w: 2, heal: 0.4, info: 'Repairs all your buildings by 40%' },
    },
    // Which power-ups each mode has (K2-N). Battle: nobody's stamina runs down and raiders don't exist, so a rope
    // shield matters; Survival: raiders never cut ropes, but they wreck buildings, so a Mason's kit helps instead.
    modes: { battle: ['gold', 'speed', 'shield', 'heart'], survival: ['gold', 'speed', 'stamina', 'repair', 'heart'] },
  };
  // Endless matches have no timer. To make sure they still end, bots get bolder as time goes on: after
  // "pushAfter" seconds they attack whenever they have "pushArmy" fighters.
  CF.ENDLESS = { pushAfter: 1200, pushArmy: 4 };
  // Which spawn points the bots get, by how many there are (you always get the first one).
  CF.SPAWN_PICK = { 1: [4], 2: [1, 3], 3: [1, 3, 4], 4: [1, 2, 3, 4], 5: [1, 3, 4, 5, 6], 6: [1, 2, 3, 4, 5, 6], 7: [1, 2, 3, 4, 5, 6, 8], 8: [1, 2, 3, 4, 5, 6, 7, 8] };
  // landSpeed: +1.5% walking speed per 1% of the map you own, up to +45%.
  // safe: after your rope is cut you can't be cut again for this many seconds (after the stun).
  CF.SURVEYOR = { speed: 125, stun: 1.2, ropeStep: 8, landSpeed: 0.015, maxBonus: 0.45, safe: 1.0 };
  // pace: every hit (units, arrows, towers) does this share of its damage, so fights last longer.
  // direct: the Q "Direct Attack" circle (radius in px; the mouse wheel changes it while aiming).
  // direct: the Q (attack) and E (defend) area circles: radius in px. The mouse wheel grows or shrinks the circle by
  // "grow" a notch while aiming. defendReach: defenders go after enemies this far out (x radius); chase: and never
  // further than this from the middle.
  CF.FIGHT = { pace: 0.5, direct: { min: 40, max: 600, start: 90, grow: 1.15, defendReach: 1.25, chase: 1.6 } };
  CF.BUILD_REACH = 240; // you can only build this close to your surveyor
  CF.ROPE_LIVES = 2; // get your rope cut this many times and you're out
  CF.CUT_OFF_DECAY = { keep: 5, other: 12 }; // health lost per second while cut off (on land that is no one's)
  // A cut-off building on another player's land slowly switches to their side: time = seconds for a building,
  // wall = seconds for a wall (all of it must be on their land). keepHold: seconds a keep can stand on someone
  // else's land before its owner is out (if that option is on). Keeps never switch sides.
  CF.CAPTURE = { time: 10, wall: 8, keepHold: 60 };
  // Gold for kills: a share of the cost of every enemy unit you kill, a little for each rope you cut, and a big
  // bag for knocking a player out.
  CF.BOUNTY = { unitShare: 0.25, rope: 40, knockout: 250 };

  CF.BUILDINGS = {
    keep:     { name: 'Keep',     cost: 0,   hp: 1200, r: 22, range: 130, dmg: 8,  cd: 1.1, buildable: false,
                info: 'Your home. If it falls, you are out.' },
    factory:  { name: 'Factory',  cost: 100, hp: 260,  r: 16, buildable: true, buildTime: 6,
                info: 'Makes gold every second (how much is set on the start screen).' },
    barracks: { name: 'Barracks', cost: 150, hp: 380,  r: 18, buildable: true, buildTime: 8,
                info: 'Lets you buy units. They come out here.' },
    tower:    { name: 'Tower',    cost: 125, hp: 320,  r: 12, range: 160, dmg: 11, cd: 0.9, buildable: true, buildTime: 7,
                info: 'Shoots enemy units that come close.' },
    house:    { name: 'House',    cost: 75,  hp: 200,  r: 13, buildable: true, buildTime: 5,
                info: 'Room for 5 more units in your army.' },
  };
  CF.BUILD_LIST = ['factory', 'barracks', 'tower', 'house'];

  // Walls: a line you draw on your own land (only there). Enemy units and
  // surveyors can't walk through them; your own can. The longer the wall, the more each bit costs.
  CF.WALL = {
    name: 'Wall', minLen: 16, maxLen: 360, snap: 14,
    base: 4, perPx: 0.1, perPxSq: 0.0003,      // cost = (base + perPx*len + perPxSq*len^2) * size.mult
    timeBase: 1.5, timePerPx: 1 / 60,          // build seconds = (timeBase + len*timePerPx) * size.mult
    sizes: [
      { name: 'Light', thick: 6, hpPerPx: 3, mult: 1 },
      { name: 'Stone', thick: 9, hpPerPx: 6, mult: 1.8 },
      { name: 'Fortress', thick: 13, hpPerPx: 10, mult: 3 },
    ],
    info: 'Blocks enemy units and ropemen. Only on your own land. [[place:Click|Press {place} on]] the start, then the end. {wallSize} changes the size.',
  };
  CF.wallCost = (len, size) => Math.round((CF.WALL.base + CF.WALL.perPx * len + CF.WALL.perPxSq * len * len) * CF.WALL.sizes[size].mult);
  CF.wallTime = (len, size) => (CF.WALL.timeBase + len * CF.WALL.timePerPx) * CF.WALL.sizes[size].mult;

  CF.UNITS = {
    soldier: { name: 'Soldier', cost: 40,  hp: 70,  dmg: 9,  cd: 0.8, range: 14,  speed: 60, sight: 150, vsBuild: 1,   vsUnit: 1,    r: 6, train: 4,
               info: 'Cheap fighter.' },
    archer:  { name: 'Archer',  cost: 60,  hp: 40,  dmg: 7,  cd: 1.0, range: 120, speed: 55, sight: 170, vsBuild: 0.6, vsUnit: 1,    r: 6, train: 5,
               info: 'Shoots from far away.' },
    ram:     { name: 'Ram',     cost: 120, hp: 180, dmg: 32, cd: 1.4, range: 18,  speed: 38, sight: 170, vsBuild: 1,   vsUnit: 0.15, r: 9, train: 8,
               info: 'Smashes buildings. Weak against units.' },
  };
  // Support units: they never hit anything.
  CF.UNITS.priest = { name: 'Priest', cost: 150, hp: 45, dmg: 0, cd: 6, range: 70, speed: 48, sight: 170, vsBuild: 0, vsUnit: 0, r: 6, train: 8,
                      support: true, convert: 3, info: 'Stands near an enemy unit for 3 s and turns it to your side. Rests 6 s after.' };
  CF.UNITS.scout = { name: 'Scout', cost: 100, hp: 50, dmg: 0, cd: 1, range: 10, speed: 85, sight: 150, vsBuild: 0, vsUnit: 0, r: 6, train: 6,
                     support: true, claimR: 24, claimEvery: 1.4, info: 'Stands at your border and slowly grows your land into empty ground.' };
  // The Scout's opposite: it sneaks onto enemy land and digs it up, so that land belongs to no one again (K2-F).
  // It never digs within keepSafe px of a keep. digR: how wide each dig is; digEvery: seconds between digs.
  CF.UNITS.sapper = { name: 'Sapper', cost: 110, hp: 55, dmg: 0, cd: 1, range: 10, speed: 80, sight: 150, vsBuild: 0, vsUnit: 0, r: 6, train: 6,
                      support: true, digR: 22, digEvery: 1.6, keepSafe: 70, info: 'Sneaks onto enemy land and digs it up: that land belongs to no one again.' };
  CF.UNIT_LIST = ['soldier', 'archer', 'ram', 'priest', 'scout', 'sapper'];

  // Difficulty: how well bots think. think = reaction time, hunt = how far they go for ropes,
  // revenge = chance they chase whoever cut their rope, humanFocus > 1 = they pick on you less,
  // attackRatio = how much stronger they want to be before attacking, slip = chance of a silly mistake,
  // income = bonus gold (only Impossible cheats a little). All PROVISIONAL.
  CF.DIFFICULTY = {
    easy:       { name: 'Easy',       think: 1.5,  hunt: 0.7, revenge: 0.6,  humanFocus: 1.7, attackRatio: 1.5,  caution: 0.8, slip: 0.1,  income: 0.9,  walls: false, rally: false, smart: 0.5,  guard: 0.55 },
    normal:     { name: 'Normal',     think: 0.9,  hunt: 1.1, revenge: 0.85, humanFocus: 1.2, attackRatio: 1.2,  caution: 1.0, slip: 0.04, income: 1.0,  walls: true,  rally: true, smart: 0.85, guard: 0.85 },
    hard:       { name: 'Hard',       think: 0.7,  hunt: 1.3, revenge: 0.95, humanFocus: 1.0, attackRatio: 1.08, caution: 1.15, slip: 0.01, income: 1.1,  walls: true,  rally: true, smart: 1,    guard: 1 },
    impossible: { name: 'Impossible', think: 0.5,  hunt: 1.5, revenge: 1,    humanFocus: 0.85, attackRatio: 0.95, caution: 1.3, slip: 0,    income: 1.3,  walls: true,  rally: true, smart: 1,    guard: 1.15 },
  };
  CF.DIFFICULTY_LIST = ['easy', 'normal', 'hard', 'impossible'];
  // (K4-P) Bot brains. smart (above, per level): how often a bot plans its loop instead of guessing; at 0.6 and over
  // it also judges danger by time and attacks with a plan. loop: legs = straight-out times to try (s, x boldness);
  // a plan scoring under minScore is a bad one, so the bot stays home `hold` s (after maxHolds it goes anyway); slack:
  // run home when an enemy surveyor could reach the rope less than this many seconds after we could be home.
  // attack: homeR = how near their keep an enemy fighter must be to count as defending it; rest = seconds after a
  // failed attack before the next. All PROVISIONAL.
  CF.BOT = { loop: { legs: [0.5, 1.1, 1.8], minScore: 3, hold: 1.4, maxHolds: 3, slack: 0.9 }, attack: { homeR: 520, rest: 25 },
    // (K4-T) guard (x the level's guard number): reach = how far across its own land a bot runs to cut a rope that
    // lies on it (px); sprint = it dashes from this far; homeAt = from this guard number up, a bot whose own rope is
    // out runs home first to deal with it. towers: a standing guard by the keep, the first at "first" seconds, one
    // more every "every", up to max. PROVISIONAL.
    // homeGuard: when the army attacks, this share of the fighters (x the guard number, at least min, never so many
    // that fewer than "march" go) stays by the keep, within radius px.
    // watch / pull / short: for "watch" seconds after someone roped its land, a bot's loops lean toward that spot
    // (pull = how strongly) and long loops count for less (short).
    guard: { reach: 620, sprint: 320, homeAt: 0.8, watch: 35, pull: 3, short: 2 }, towers: { first: 100, every: 170, max: 3, cover: 3, apart: 120, wait: 10, later: 25 },
    homeGuard: { share: 0.3, min: 2, march: 4, radius: 150 } };
  // Each named bot has its own way of playing. bold: loop size; aggro: rope cutting; caution: how soon it runs home;
  // steal: how much it likes looping over other lords' land; ratio: how much stronger it wants to be before attacking
  // (under 1 = attacks sooner); minArmy: fighters before it attacks; early: no attack before this second; ecoFirst:
  // extra factories before the first barracks; units: share of soldiers (the rest archers); ram, scouts, sappers,
  // priests, towers, walls: how much it likes each; victim: who it picks on (near, weak, leader, grudge).
  const STYLE0 = { title: '', info: 'Balanced.', bold: 1, aggro: 1, caution: 1, steal: 0.5, ratio: 1, minArmy: 6, early: 0, ecoFirst: 0, units: { soldier: 0.55 }, ram: 1, scouts: 0, sappers: 0, priests: 1, towers: 0, walls: 1, victim: 'near' };
  const style = (o) => Object.assign({}, STYLE0, o);
  CF.STYLES = {
    plain:     style({}),
    warlord:   style({ title: 'the Warlord', info: 'Builds an army early and attacks often.', ratio: 0.92, minArmy: 6, units: { soldier: 0.65 }, ram: 1.5, walls: 0.7, aggro: 1.1, victim: 'weak' }),
    gardener:  style({ title: 'the Gardener', info: 'Careful and defensive: towers and walls, then one strong late push.', caution: 1.3, bold: 0.85, ratio: 1.35, minArmy: 8, towers: 2, walls: 1.6, units: { soldier: 0.4 }, scouts: 1, victim: 'grudge' }),
    tycoon:    style({ title: 'the Tycoon', info: 'Factories first, then a big, rich army.', ecoFirst: 1, ratio: 1.08, minArmy: 8, early: 120, priests: 1.5, victim: 'leader' }),
    trickster: style({ title: 'the Trickster', info: 'Cuts ropes, digs up land and turns your units.', aggro: 1.6, sappers: 2, priests: 2, steal: 1.2, units: { soldier: 0.5 }, victim: 'leader' }),
    raider:    style({ title: 'the Raider', info: 'Small, fast loops over other lords\u2019 land and quick strikes with Rams.', bold: 0.9, steal: 1.4, caution: 1, ratio: 0.95, minArmy: 6, ram: 2, victim: 'near' }),
    explorer:  style({ title: 'the Explorer', info: 'Huge loops and Scouts: land, land, land.', bold: 1.35, scouts: 2, steal: 0.2, ratio: 1.2, minArmy: 7, victim: 'near' }),
    marksman:  style({ title: 'the Marksman', info: 'Archers and towers; goes after whoever is winning.', units: { soldier: 0.3 }, towers: 1, ratio: 1.05, victim: 'leader' }),
    avenger:   style({ title: 'the Avenger', info: 'Keeps to itself until you hurt it. Then it never forgets.', ratio: 1.25, walls: 1.4, minArmy: 7, victim: 'grudge' }),
  };
  CF.LEAD_QUIET = 45; CF.LEAD_HOLD = 4; // (K4-Q) "X took the lead": not in the first 45 s, and only after 4 s in front
  CF.STYLE_OF = { Ruby: 'warlord', Moss: 'gardener', Sunny: 'tycoon', Plum: 'trickster', Ember: 'raider', Tide: 'explorer', Rose: 'marksman', Coal: 'avenger' };
  CF.styleOf = (p) => CF.STYLES[p && p.style] || CF.STYLES.plain;
  // Builders build everything you place. Bought at your Keep (no Barracks needed). They never fight.
  CF.UNITS.builder = { name: 'Builder', cost: 50, hp: 55, dmg: 0, cd: 1, range: 10, speed: 72, sight: 0, vsBuild: 0, vsUnit: 0, r: 6, train: 4,
                       worker: true, buildRate: 1, info: 'Builds what you place. Two builders work twice as fast.' };

  CF.PLAYERS = [
    { name: 'You',   c: '#3b7ddd', l: '#b3cff5' },
    { name: 'Ruby',  c: '#e04b4b', l: '#f6b9b9' },
    { name: 'Moss',  c: '#3aa655', l: '#b2e2bf' },
    { name: 'Sunny', c: '#e0a910', l: '#f6e09b' },
    { name: 'Plum',  c: '#9b59d0', l: '#dcc6f2' },
    { name: 'Ember', c: '#ef7a22', l: '#f9cfa9' },
    { name: 'Tide',  c: '#15a3a0', l: '#a7e3e1' },
    { name: 'Rose',  c: '#e0569b', l: '#f6bfda' },
    { name: 'Coal',  c: '#4b4f58', l: '#bfc2c8' },
  ];
  CF.SPAWNS = [[400, 400], [2000, 400], [1200, 800], [400, 1190], [2000, 1190], [1200, 300], [1200, 1290], [300, 795], [2100, 795]];

  // Map sizes (spawns are spread out by "scale"). On a bigger map, land counts by area, so each bit of
  // land gives the same gold and speed as on the normal map.
  CF.SIZES = {
    small:  { name: 'Small',  w: 1920, h: 1266, scale: 0.8 },
    normal: { name: 'Normal', w: 2400, h: 1584, scale: 1 },
    big:    { name: 'Big',    w: 3600, h: 2376, scale: 1.5 },
    huge:   { name: 'Huge',   w: 4800, h: 3168, scale: 2 },
  };
  CF.LENGTHS = [10, 15, 20]; // match length choices, in minutes (or 'endless': no timer)

  // Survival: you alone against waves of Raiders that come in from the edges of the map.
  // wave n has round(base + grow * n) units (times the difficulty's "waves" factor).
  CF.RAIDERS = { name: 'Raiders', c: '#4a3b35', l: '#b9a99f' };
  CF.SURVIVAL = {
    base: 2, grow: 1.6, maxAlive: 80, // at most this many Raiders at once
    // (K3-U) seconds to the first wave and between waves, per difficulty (tuned by tools/cf-survival-test.mjs); with less
    // than prepGold start gold the first wave waits prepPerGold s more for each gold short, up to firstMax s.
    timing: { easy: { first: 70, gap: 50 }, normal: { first: 65, gap: 50 }, hard: { first: 60, gap: 47 }, impossible: { first: 65, gap: 46 } },
    prepGold: 150, prepPerGold: 0.25, firstMax: 150,
    // which units a wave can have, from which wave on
    mix: [{ type: 'soldier', from: 1 }, { type: 'archer', from: 2 }, { type: 'ram', from: 4 }, { type: 'priest', from: 7 }],
    waves: { easy: 0.7, normal: 1, hard: 1.3, impossible: 1.7 },
    // Survival on its own (not a campaign defence) is harder: more Raiders, shorter gaps, tougher ones as it goes on, and a
    // surge every "every" waves that comes from two sides at once.
    hard: { base: 2.6, grow: 2.35, maxAlive: 130, gapCut: 0.7, gapMin: 30, hp: 0.035, hpMax: 1.4, surge: { every: 5, k: 1.5 } },
    // The arena: a fenced part of the map in the middle. start = share of the map's width and height, +grow every "every" waves.
    arena: { start: 0.5, grow: 0.1, every: 5 },
    // (K5-Y) You begin with Builders, Soldiers and Archers. Every "every" waves you beat unlock the next one on the list
    // (weakest first). Only you, and not in a campaign defence.
    unlocks: { every: 2, list: ['scout', 'sapper', 'ram', 'priest'] },
    // (K5-Y) Sending for the next wave yourself: only once at most this share of the last wave is still about, and not in
    // the first "rest" seconds of a wave. (So nobody can press it over and over to count waves they never fought.)
    skip: { left: 0.25, rest: 1.5 },
    // Rival lords (K3-U): from wave "from", after each wave there is a "chance" that a computer player settles on the
    // map (never while one is still in, at most "max" a match). It starts with the start gold + "gold", at least
    // "keepAway" px from you and your land.
    rival: { from: 5, chance: 0.15, max: 2, gold: 250, keepAway: 520 },
  };

  CF.validate = function () {
    const out = [];
    const W = CF.WORLD;
    if (W.w % W.cell || W.h % W.cell) out.push('world size must be a multiple of the cell size');
    for (const [id, b] of Object.entries(CF.BUILDINGS)) for (const k of ['hp', 'r']) if (!(b[k] > 0)) out.push('building ' + id + ': ' + k);
    for (const [id, u] of Object.entries(CF.UNITS)) for (const k of (u.worker ? ['cost', 'hp', 'speed', 'r', 'buildRate'] : u.support ? ['cost', 'hp', 'cd', 'range', 'speed', 'sight', 'r'] : ['cost', 'hp', 'dmg', 'cd', 'range', 'speed', 'sight', 'r'])) if (!(u[k] > 0)) out.push('unit ' + id + ': ' + k);
    for (const t of CF.SURVIVAL.unlocks.list) if (!CF.UNIT_LIST.includes(t)) out.push('unlock ' + t);
    for (const t of CF.BUILD_LIST) if (!(CF.BUILDINGS[t].buildTime > 0)) out.push('building ' + t + ': buildTime');
    for (const [id, u] of Object.entries(CF.UNITS)) if (!(u.train > 0)) out.push('unit ' + id + ': train');
    for (const [k, o] of Object.entries(CF.PICKUPS.kinds)) if (!(o.w > 0)) out.push('pickup ' + k + ': w');
    for (const [k, o] of Object.entries(CF.OPTIONS)) if (!o.list.some((v) => (v.id || v) === o.def)) out.push('option ' + k + ': default not in the list');
    for (const n of CF.OPTIONS.enemies.list) if (!CF.SPAWN_PICK[n] || CF.SPAWN_PICK[n].length !== n) out.push('spawn pick for ' + n);
    CF.WALL.sizes.forEach((s, i) => { if (!(s.thick > 0 && s.hpPerPx > 0 && s.mult > 0)) out.push('wall size ' + i); });
    for (const k of CF.DIFFICULTY_LIST) if (!CF.DIFFICULTY[k]) out.push('difficulty ' + k);
    if (!(CF.WALL.minLen > 0 && CF.WALL.maxLen > CF.WALL.minLen)) out.push('wall lengths');
    if (CF.SPAWNS.length < CF.PLAYERS.length) out.push('not enough spawn points');
    for (const [id, s] of Object.entries(CF.SIZES)) {
      if (s.w % W.cell || s.h % W.cell) out.push('size ' + id + ': not a multiple of the cell size');
      for (const [x, y] of CF.SPAWNS) if (x * s.scale < CF.START.radius || y * s.scale < CF.START.radius || x * s.scale > s.w - CF.START.radius || y * s.scale > s.h - CF.START.radius) out.push('size ' + id + ': spawn off the map');
    }
    for (const [x, y] of CF.SPAWNS) if (x < CF.START.radius || y < CF.START.radius || x > W.w - CF.START.radius || y > W.h - CF.START.radius) out.push('spawn too close to the edge');
    return out;
  };
})(typeof window !== 'undefined' ? window : globalThis);
