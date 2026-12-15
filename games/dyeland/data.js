/* Dye Land - the numbers: board, units, worlds, bot levels. All numbers are PROVISIONAL. No drawing here. */
(function (root) {
  'use strict';
  const DL = root.DL || (root.DL = {});
  DL.C = 24; DL.R = 48; DL.S = 10; // the cloth: 24 x 48 tiles of 10 pixels; team 0 (you) at the bottom, team 1 at the top
  DL.BW = DL.C * DL.S; DL.BH = DL.R * DL.S;
  DL.PACE = 0.75; // how fast a match runs on the screen. The rules keep their own seconds (a match is 90 of them, so 2 minutes)
  DL.MATCH = 90; DL.LAST = 22.5; DL.SUDDEN = 15; // seconds of the rules: 2 minutes, the last 30 s and 20 s more for a tie on the screen (K6-I: was 180, 30, 30)
  DL.SET_AFTER = 6; DL.TOUCH_GAP = 0.35; // dye left alone this long sets; a tile feels one touch per gap
  DL.VAT = { max: 10, start: 5, every: 1.8 }; // (K7-I: every was 2, so the vat fills a bit faster)
  DL.MAX_WORKSHOPS = 8; // buildings out at once, all alike if you want (K6-I: was 3)
  DL.TILT = 1.3; // how far (radians) a drag can tilt a unit away from straight up or down
  DL.PLACE = { reach: 14, gap: 2 }; // (K7-I: reach was 12) // (K6-U) a card snaps at most this far (pixels) onto your land, and never closer than gap tiles to rival dye. PROVISIONAL
  DL.WHEEL = 0.15; // (K6-U) radians one notch of the mouse wheel turns the aim. PROVISIONAL
  DL.TAKE = 0.95; // (K7-L) dye this share of the coloured cloth and you win at once (it was every last tile). PROVISIONAL
  DL.TURN = 0.75; // a card placed further than this up the cloth (from your own end) turns round and faces back
  // hp: walkers and buildings stay until it is gone. wear: a runner that has dyed this many rival tiles is worn out. life: fliers only.
  // kind: walk | shop | fly | toss (thrown: lands anywhere on the cloth, yours or not). aim: you pick the direction.
  // (K7-I) fliers (kind fly) have real health now: only shots hurt them (Pin Hog's pins, Seed Puff's seeds).
  // dmg: what a Splash Pot takes from rivals where it lands (30 when not given, as before K7-I); what a Frog's landing takes from a rival it hits (26 when it is not given, as it was before K5-Y), and what each puff of the Bellows takes (K6-U).
  // m: how strong its dye is (areas, reach), 1 = the plain number in sim.js. Tuned by tools/dl-power.mjs so every unit is worth a place.
  DL.UNITS = {
    snail: { name: 'Sock Snail', cost: 2, hp: 65, wear: 105, kind: 'walk', aim: true, m: 0.88, tip: 'Wide stripe, bounces' },
    crab: { name: 'Pinch Crab', cost: 3, hp: 36, kind: 'walk', aim: false, m: 0.4, tip: 'Hunts rival units' },
    frog: { name: 'Puddle Frog', cost: 4, dmg: 11, hp: 62, wear: 151, kind: 'walk', aim: true, m: 1.2, tip: 'Hops and splashes' },
    flock: { name: 'Flock', cost: 4, hp: 28, wear: 33, kind: 'walk', aim: true, m: 1.13, tip: 'Five sheep in a fan' },
    kettle: { name: 'Drip Kettle', cost: 3, hp: 105, kind: 'shop', aim: false, m: 0.89, tip: 'Boils over' },
    spider: { name: 'Loom Spider', cost: 3, hp: 90, kind: 'shop', aim: true, m: 0.52, tip: 'Sweeps a wet thread' },
    bellows: { name: 'Big Bellows', cost: 4, dmg: 22, hp: 120, kind: 'shop', aim: true, m: 0.7, tip: 'Mist that hurts' },
    crane: { name: 'Paper Crane', cost: 5, hp: 70, kind: 'fly', aim: true, life: 20, m: 1.69, tip: 'Drops dye pods' },
    hog: { name: 'Pin Hog', cost: 4, hp: 54, wear: 158, kind: 'walk', aim: true, m: 0.72, tip: 'Throws eight pins' },
    mole: { name: 'Button Mole', cost: 4, hp: 65, wear: 104, kind: 'walk', aim: true, m: 1.15, tip: 'Digs, then bursts up' },
    otter: { name: 'Soap Otter', cost: 2, hp: 60, kind: 'walk', aim: true, m: 0.5, tip: 'Sets dye, heals' },
    jelly: { name: 'Balloon Jelly', cost: 4, hp: 50, kind: 'fly', aim: true, life: 10, m: 2.07, tip: 'Drifts and drips' },
    bees: { name: 'Bobbin Bees', cost: 4, hp: 40, kind: 'fly', aim: false, life: 6, m: 2.14, tip: 'A growing circle' },
    cloud: { name: 'Storm Cloud', cost: 4, hp: 60, kind: 'fly', aim: true, life: 11, m: 2.6, tip: 'Rains dye' },
    puff: { name: 'Seed Puff', cost: 3, hp: 80, kind: 'shop', aim: false, m: 0.63, tip: 'Bursts of seeds' },
    drum: { name: 'Thunder Drum', cost: 4, hp: 90, kind: 'shop', aim: false, m: 0.68, tip: 'Rings that stun' },
    // (K7-K) six new units. PROVISIONAL. How they act is in DL.TUNE below.
    turtle: { name: 'Quilt Turtle', cost: 4, hp: 160, wear: 140, kind: 'walk', aim: true, m: 2.6, tip: 'Stitches patches yours' },
    ants: { name: 'Thimble Ants', cost: 3, hp: 12, kind: 'walk', aim: false, m: 1, tip: 'Carry dye to your vat' },
    disc: { name: 'Shiny Disc', cost: 4, dmg: 12, hp: 85, kind: 'shop', aim: true, m: 2, tip: 'Discs that bounce' },
    garden: { name: 'Dye Garden', cost: 3, hp: 70, kind: 'shop', aim: false, m: 1, tip: 'Your vat fills faster' },
    zipper: { name: 'Zipper Snake', cost: 2, hp: 50, kind: 'walk', aim: true, m: 2.8, tip: 'Zips a seam shut' },
    moth: { name: 'Hole Moth', cost: 3, hp: 40, kind: 'fly', aim: true, life: 10, m: 1.6, tip: 'Eats holes in dye' },
    pot: { name: 'Splash Pot', cost: 3, dmg: 34, hp: 999, kind: 'toss', aim: false, life: 2, m: 1.84, tip: 'Throw it anywhere' },
  };
  DL.IDS = Object.keys(DL.UNITS);
  // (K7-K) how the new units act. Seconds and pixels are the rules' own. PROVISIONAL.
  //  turtle: walks at speed, stitches the 3 x 3 tiles under it to your colour (set dye too) every so often.
  //  ants: four of them; each takes one fresh rival tile (it goes blank) home for give dye, trips times.
  //  disc: throws a disc every so often; it flies reach px, bounces off edges and blocks, and hurts what it passes (dmg in UNITS).
  //  garden: while one stands, your vat fills vat times as fast; it blooms a small spot every bloom seconds.
  //  zipper: slides straight until it meets an edge or a block; the seam behind it lasts seam seconds: rival walkers bounce
  //    off it and rival dye can't touch it. moth: eats rival dye under it; a hole is nobody's, only its side can dye it, and after hole seconds it is darned in its side's colour.
  DL.TUNE = { turtle: { speed: 20, every: 3.5 }, ants: { speed: 34, give: 0.5, trips: 3 }, disc: { every: 2.6, speed: 120, reach: 200, bounces: 2 }, garden: { vat: 1.25, bloom: 4 }, zipper: { speed: 40, seam: 10 }, moth: { speed: 52, hole: 12 } };
  DL.DECK_SIZE = 6; // 4 in hand, 1 next, 1 waiting
  DL.START = ['snail', 'crab', 'frog', 'flock', 'pot', 'spider']; // the units you begin with
  DL.DECK = DL.START.slice();
  // t: each team's base, dark, light and set colours. blocks: top-left tile of each 3 x 3 block.
  // Every world reads the same from both ends (turned half way round), so neither side has better ground.
  DL.WORLDS = [
    { id: 'meadow', name: 'Wool Meadow', rule: 'Walkers bounce off the stones', g: ['#5fa04e', '#6fb25a', '#4c8843'], t: [['#f5bd3d', '#d4902a', '#ffe08a', '#e8a92f'], ['#9a5bcb', '#6f3aa3', '#c79aea', '#8748b8']], blocks: [[4, 10], [17, 10], [4, 35], [17, 35]], ui: ['#4a3323', '#6d4c33', '#f6e3b8'] },
    { id: 'market', name: 'Night Market', rule: 'Dye all round a lantern: faster vat', lantern: 0.05, g: ['#2b2d4a', '#34375a', '#22233b'], t: [['#2fb5a5', '#1c8480', '#86ead3', '#249c92'], ['#f27a6a', '#c04e54', '#ffb6a0', '#dc6460']], blocks: [[10, 8], [3, 22], [18, 23], [11, 37]], ui: ['#1d1a33', '#3c3663', '#ffe9b0'] },
    { id: 'dunes', name: 'Dune Bazaar', rule: 'Wind pushes cranes, frogs and mist', wind: 7, g: ['#dcae6c', '#e8c080', '#c79555'], t: [['#a5c93d', '#759a2a', '#dcf08a', '#8fb332'], ['#a8437f', '#772a5f', '#dc86b4', '#933670']], blocks: [[3, 15], [18, 30], [15, 7], [6, 38]], ui: ['#5b3424', '#8a5434', '#fbe6bf'] },
    { id: 'frost', name: 'Frost Fair', rule: 'Ice! Walkers slide faster', fast: 1.35, g: ['#cfe3ee', '#e2f0f7', '#b4cfe0'], t: [['#f08a3c', '#c8622a', '#ffc27a', '#dd7a32'], ['#3f8f86', '#2a6a68', '#86cfc0', '#37807a']], blocks: [[2, 20], [19, 25], [12, 9], [9, 36]], ui: ['#33465c', '#54708c', '#eaf4fa'] },
    { id: 'tide', name: 'Tide Pools', rule: 'Every 27 s a wave unsets all dye', tide: 20, g: ['#e6d3a3', '#f1e2ba', '#cfb884'], t: [['#f26d8d', '#c44670', '#ffb0bd', '#de5c80'], ['#4a8f3f', '#356b34', '#9acb74', '#428038']], blocks: [[4, 14], [17, 31], [16, 14], [5, 31]], ui: ['#24505c', '#3f7a84', '#f6ecd0'] },
    { id: 'hollow', name: 'Glow Hollow', rule: 'Mushrooms puff for the side around them', spore: 7, g: ['#2c2338', '#352a44', '#231b2e'], t: [['#e8c84a', '#b8932e', '#fff09a', '#d4b23e'], ['#c650a8', '#8f3580', '#f29ad8', '#b04496']], blocks: [[3, 9], [18, 36], [10, 18], [11, 27]], ui: ['#241a33', '#4c3a66', '#f0e4ff'] },
  ];
  // Bots: think = seconds between plays, tries = placements compared, slop = how far the aim can be off (radians),
  // react = how long a new rival unit is out before they notice it (seconds on the screen, like a person). (K6-J) No bot
  // aims perfectly or plays faster than a person could: slop at least 0.06, think at least 0.6 s.
  DL.LEVELS = {
    easy: { name: 'Easy', think: [2.6, 4.6], tries: 1, slop: 0.8, react: [0.55, 0.65] },
    steady: { name: 'Steady', think: [1.7, 3.2], tries: 3, slop: 0.45, react: [0.45, 0.6] },
    medium: { name: 'Medium', think: [0.9, 2], tries: 6, slop: 0.25, react: [0.35, 0.55] },
    sharp: { name: 'Sharp', think: [0.7, 1.4], tries: 12, slop: 0.1, answers: true, react: [0.25, 0.45] },
    hard: { name: 'Hard', think: [0.6, 1.1], tries: 22, slop: 0.06, answers: true, react: [0.2, 0.4] }, // (K6-J: was 0.35-0.9 s and slop 0, a perfect aim)
  };
  // The Road: three rivals in each world. goal = the third star. unit = what beating it unlocks.
  const S = (id, name, world, level, deck, goal, unit) => ({ id, name, world, level, deck: deck.split(' '), goal, unit });
  // (K7-L) the later rivals (Frost Fair on) play some of the K7-K cards, mostly the one you win from them
  DL.ROAD = [
    S('m1', 'Wooly Pip', 0, 'easy', 'flock snail crab kettle frog spider', { k: 'pct', n: 64 }, 'bellows'),
    S('m2', 'Granny Slow', 0, 'easy', 'snail kettle otter crab flock puff', { k: 'cards', n: 20 }, 'hog'),
    S('m3', 'Ram Barnaby', 0, 'steady', 'flock crab bellows snail kettle frog', { k: 'pop', n: 5 }, 'puff'),
    S('n1', 'Lamp Lil', 1, 'steady', 'bees jelly snail crab frog otter', { k: 'noshop' }, 'otter'),
    S('n2', 'Tinker Tock', 1, 'steady', 'kettle bellows puff crab snail flock', { k: 'pct', n: 63 }, 'crane'),
    S('n3', 'Madam Moth', 1, 'steady', 'bees crane jelly snail crab kettle', { k: 'lost', n: 3 }, 'bees'),
    S('d1', 'Sandy Claws', 2, 'steady', 'crab snail hog kettle frog flock', { k: 'kinds' }, 'jelly'),
    S('d2', 'Windy Wes', 2, 'medium', 'jelly crane bellows snail frog kettle', { k: 'nofly' }, 'mole'),
    S('d3', 'The Potter', 2, 'steady', 'mole puff crab snail bellows frog', { k: 'pop', n: 3 }, 'drum'),
    S('f1', 'Skater Sue', 3, 'medium', 'flock hog snail disc mole otter', { k: 'cards', n: 20 }, 'cloud'),
    S('f2', 'Old Frosty', 3, 'steady', 'otter jelly snail zipper bellows frog', { k: 'noshop' }, 'kettle'),
    S('f3', 'Mitten Max', 3, 'medium', 'hog mole frog ants flock snail', { k: 'lost', n: 5 }, 'ants'),
    S('t1', 'Shelly', 4, 'medium', 'snail turtle otter jelly frog crab', { k: 'kinds' }, 'turtle'),
    S('t2', 'Captain Damp', 4, 'medium', 'cloud jelly crane zipper frog snail', { k: 'nofly' }, 'zipper'),
    S('t3', 'The Undertow', 4, 'medium', 'mole frog drum disc bees snail', { k: 'pop', n: 3 }, 'disc'),
    S('g1', 'Spore Norah', 5, 'medium', 'puff bees otter snail garden hog', { k: 'cards', n: 20 }, 'garden'),
    S('g2', 'Twin Caps', 5, 'medium', 'spider moth crab hog cloud snail', { k: 'noshop' }, 'moth'),
    S('g3', 'The Great Dyer', 5, 'sharp', 'disc bellows cloud crab crane mole', { k: 'pct', n: 58 }),
  ];
  DL.RANKS = [[0, 'Rinser'], [6, 'Apprentice'], [14, 'Dyer'], [24, 'Weaver'], [36, 'Master Dyer'], [48, 'Royal Dyer'], [54, 'Legend of the Loom']].map(([at, name]) => ({ at, name }));
  DL.BORDERS = [[0, 'Plain'], [8, 'Rope'], [18, 'Checks'], [30, 'Petals'], [42, 'Gold'], [54, 'Rainbow']].map(([at, name]) => ({ at, name })); // the quilt's edge, by stars
})(globalThis);
