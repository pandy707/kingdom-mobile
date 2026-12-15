/* Honeycut - numbers: bees, cakes, the 40 levels, Endless. No drawing here. Every number is PROVISIONAL. */
(function (root) {
  'use strict';
  const HC = root.HC = root.HC || {};
  HC.BOX = { x: 590, y: 306, r: 252 };          // where the cake is on the screen, and how big
  HC.KNIFE = { speed: 340, rest: 0.18, hit: 0.9, near: 6 }; // px a second each way; a breath after a cut; after a hit; how close to a bee you may start
  HC.KNIVES = 3;
  HC.BEES = {
    bumble: { name: 'Bumble', tip: 'Flies straight and bounces', r: 13, v: 150 },
    wasp: { name: 'Wasp', tip: 'Small and fast', r: 9, v: 245 },
    queen: { name: 'Queen', tip: 'Big and slow', r: 24, v: 95 },
    dozer: { name: 'Dozer', tip: 'Naps, then dashes', r: 14, v: 225, fly: 1.7, nap: 1.2 },
    dizzy: { name: 'Dizzy', tip: 'Flies in curves', r: 12, v: 150, turn: 1.5 },
    busy: { name: 'Busy bee', tip: 'Faster after every cut', r: 11, v: 115, more: 0.11, most: 2.1 },
  };
  HC.KEYS = { b: 'bumble', w: 'wasp', q: 'queen', d: 'dozer', z: 'dizzy', y: 'busy' };
  // cakes: corners, in units of BOX.r (all of them bulge outward, so any straight cut makes exactly two pieces)
  const ring = (n, a, sx, sy) => Array.from({ length: n }, (_, i) => { const q = (a || 0) + i / n * Math.PI * 2; return [Math.cos(q) * (sx || 1), Math.sin(q) * (sy || 1)]; });
  HC.SHAPES = {
    round: ring(28), square: ring(4, Math.PI / 4, 1.22, 1.22), slab: [[-1.32, -0.72], [1.32, -0.72], [1.32, 0.72], [-1.32, 0.72]], hex: ring(6, 0, 1.08, 1.08),
    tri: ring(3, -Math.PI / 2, 1.25, 1.16).map(([x, y]) => [x, y + 0.22]), loaf: ring(28, 0, 1.4, 0.74), kite: [[0, -1], [1.02, -0.2], [0, 1], [-1.02, -0.2]],
    moon: Array.from({ length: 17 }, (_, i) => [Math.cos(Math.PI + i / 16 * Math.PI) * 1.3, Math.sin(Math.PI + i / 16 * Math.PI) * 1.3 + 0.6]),
    five: ring(5, -Math.PI / 2, 1.1, 1.1), gem: [[-0.55, -0.85], [0.55, -0.85], [1.1, -0.2], [0, 1], [-1.1, -0.2]],
  };
  // a level: [name, cake, bees, how much may be left (%), stale cake?]
  HC.LEVELS = [
    ['First Slice', 'round', 'b', 34], ['Corner Piece', 'square', 'b', 26], ['Long Loaf', 'loaf', 'b', 23], ['Two for Tea', 'round', 'bb', 23], ['Six Sides', 'hex', 'b', 9],
    ['Sharp One', 'slab', 'w', 18], ['Toast Point', 'tri', 'bb', 20], ['Her Majesty', 'round', 'q', 18], ['Pair of Wasps', 'square', 'ww', 20], ['Ladies in Waiting', 'hex', 'qb', 20],
    ['Nap Time', 'round', 'd', 11], ['Half Moon', 'moon', 'bw', 15], ['Sleepyheads', 'slab', 'dd', 17], ['Kite Tail', 'kite', 'bb', 13], ['Triple Tier', 'round', 'bbb', 19],
    ['Dizzy Spell', 'square', 'z', 9], ['Stale Bread', 'loaf', 'b', 12, 1], ['Round and Round', 'round', 'zz', 16], ['Cut Gem', 'gem', 'bd', 15], ['High Five', 'five', 'bbw', 18],
    ['Busy Morning', 'hex', 'y', 8], ['Slow Queen', 'square', 'qw', 16], ['Crust', 'slab', 'bz', 13, 1], ['Two Busy', 'round', 'yy', 15], ['Wasp Nest', 'five', 'www', 19],
    ['Siesta', 'moon', 'ddb', 19], ['Crooked Flight', 'tri', 'zb', 15], ['Royal Pair', 'slab', 'qq', 19], ['Day Old', 'hex', 'wb', 13, 1], ['Full House', 'round', 'bbbb', 20],
    ['Rush Hour', 'square', 'yyb', 17], ['Carousel', 'round', 'zzz', 19], ['Night Shift', 'loaf', 'dw', 13], ['Court', 'five', 'qbz', 19], ['Hard Crust', 'kite', 'yb', 15, 1],
    ['Swarm', 'round', 'wwbb', 20], ['Late Sleepers', 'gem', 'ddw', 18], ['Hive Mind', 'hex', 'yzb', 17], ['Two Queens', 'square', 'qqw', 21], ['The Whole Hive', 'round', 'qwdzy', 23],
  ].map(([name, shape, bees, goal, stale], i) => ({ n: i + 1, name, shape, bees, goal, stale: !!stale }));
  // the third star: at most this many cuts (from a bot that sees ahead, and a bit of room: tools/hc-soak.mjs)
  HC.PAR = [2, 2, 3, 4, 4, 3, 4, 3, 4, 3, 3, 4, 4, 6, 6, 3, 3, 4, 4, 7, 3, 4, 6, 4, 6, 6, 5, 7, 4, 6, 8, 6, 3, 4, 5, 8, 8, 7, 8, 7];
  // Endless: cake after cake. A cake that takes long makes its bees hurry.
  HC.ENDLESS = { goal: 16, hurry: 30, faster: 0.025, most: 2, berry: 40, gold: 3, bonus: 100 };
})(globalThis);
