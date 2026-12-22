/* Lightline - data: grid, speeds, boost, arenas, bots. No DOM here (the soak test loads it in Node).
   Every number here is PROVISIONAL and meant to be tuned. */
(function (root) {
  'use strict';
  const LL = root.LL || (root.LL = {});

  // The arena is a grid of cells. The screen is 960 x 540, so 12 px cells give 80 x 45.
  LL.GRID = { w: 80, h: 45, cell: 12 };
  LL.TICK = 0.035;                       // one game tick (seconds)
  LL.SPEED = { normal: 2, boost: 1 };    // ticks per cell: normal = 2 ticks (~14 cells/s), boost = 1 tick
  LL.BOOST = { full: 1, drain: 0.85, refill: 0.16, min: 0.25 }; // per second; a full bar = ~1.2 s of boost
  LL.ROUND = { countdown: 2.4, end: 2.6, suddenAt: 45, fade: 1.0 }; // sudden death: after 45 s everyone is always boosted
  // Watching after you crash: hold to fast-forward. Starts at 2x and climbs by ramp each second, up to maxSpeed. (provisional)
  LL.SPECTATE = { ramp: 2, maxSpeed: 8 };
  LL.WIN_ROUNDS = 5;
  LL.OPPONENTS = { min: 1, max: 3, start: 3 }; // how many bot riders you race (K3-I)                     // first to this many round wins takes the match

  LL.RIDERS = [
    { name: 'You',  c: '#27e8ff' },
    { name: 'Vex',  c: '#ff3bd4' },
    { name: 'Nova', c: '#ffa21f' },
    { name: 'Rook', c: '#7dff3a' },
  ];
  // Start spots (cell x, cell y, direction 0=right 1=down 2=left 3=up). They rotate each round.
  LL.SPAWNS = [[8, 22, 0], [40, 5, 1], [71, 22, 2], [40, 39, 3]];

  // Arenas take turns, one per round. Blocks are [x, y, w, h] in cells.
  LL.ARENAS = [
    { name: 'Open Grid', blocks: [] },
    { name: 'Pillars', blocks: [[22, 12, 4, 4], [54, 12, 4, 4], [22, 29, 4, 4], [54, 29, 4, 4]] },
    { name: 'Crossroads', blocks: [[37, 15, 6, 6], [37, 24, 6, 6], [26, 20, 6, 5], [48, 20, 6, 5]] },
    { name: 'Lanes', blocks: [[18, 10, 18, 2], [44, 10, 18, 2], [18, 33, 18, 2], [44, 33, 18, 2]] },
  ];

  // How well bots ride. look = how many cells of space they count ahead; mistake = chance of a
  // careless turn; aggro = how keen they are to cut you off; boost = how often they use boost.
  // K3-P: the old Normal is now Hard, the old Hard is now Impossible, and Normal is a new bot in between (PROVISIONAL).
  LL.DIFFICULTY = {
    easy:       { name: 'Easy',       look: 50,  mistake: 0.10, aggro: 0,   boost: 0.15, react: 2 },
    normal:     { name: 'Normal',     look: 120, mistake: 0.06, aggro: 0.2, boost: 0.3,  react: 2 },
    hard:       { name: 'Hard',       look: 220, mistake: 0.03, aggro: 0.4, boost: 0.5,  react: 1 },
    impossible: { name: 'Impossible', look: 700, mistake: 0,    aggro: 0.8, boost: 1,    react: 1 },
  };
  LL.DIFFICULTY_LIST = ['easy', 'normal', 'hard', 'impossible'];
  // Edge help (K3-P, a setting, on by default): about to ride into the edge of the arena, your bike turns itself the
  // way with more room (only the edge, never a light wall), and the edge glows red when you head at it from `warn` cells.
  LL.EDGE = { warn: 6 };
  LL.HUD = { top: 15, bar: 5 }; // (K5-Z) how thick the top bar and the boost bar are (PROVISIONAL)
  // Border (K3-V): what the arena's edge does, for every rider. timed = safe for the first `time` seconds of a round
  // (riders turn along it), then it crashes you; full = always safe; off = it always crashes you. (PROVISIONAL)
  LL.BORDER = { time: 20, modes: ['timed', 'full', 'off'] };

  // (K11-W) An upright phone gets an arena of its own shape: as wide as WIDE, as tall as fits. The blocks and the start spots
  // are the same ones turned a quarter and spread over it (you start at the bottom, riding up).
  LL.UP = { w: 55, min: 30, max: 90 };
  LL.setGrid = (w, h) => { LL.GRID.w = w || 80; LL.GRID.h = h || 45; };
  LL.turned = () => LL.GRID.h > LL.GRID.w * 0.75;
  LL.spawnsNow = () => (!LL.turned() ? LL.SPAWNS : LL.SPAWNS.map(([x, y, d]) => [Math.round(y / 45 * LL.GRID.w), Math.round((79 - x) / 80 * LL.GRID.h), [3, 0, 1, 2][d]]));
  LL.arenaNow = (a) => (!LL.turned() ? a : { name: a.name, blocks: a.blocks.map(([x, y, w, h]) => {
    const G = LL.GRID, W = h > 6 ? Math.round(h / 45 * G.w) : h, H = w > 6 ? Math.round(w / 80 * G.h) : w;
    return [Math.round((y + h / 2) / 45 * G.w - W / 2), Math.round((x + w / 2) / 80 * G.h - H / 2), W, H];
  }) });

  LL.validate = function () {
    const out = [], G = LL.GRID;
    const inside = (x, y) => x >= 1 && y >= 1 && x < G.w - 1 && y < G.h - 1;
    for (const [x, y, d] of LL.SPAWNS) {
      if (!inside(x, y) || !(d >= 0 && d < 4)) out.push('bad spawn ' + x + ',' + y);
      for (const a of LL.ARENAS) for (const [bx, by, bw, bh] of a.blocks) {
        // the spawn and 6 cells ahead must be clear of blocks
        for (let k = 0; k <= 6; k++) {
          const cx = x + [1, 0, -1, 0][d] * k, cy = y + [0, 1, 0, -1][d] * k;
          if (cx >= bx && cx < bx + bw && cy >= by && cy < by + bh) out.push('arena ' + a.name + ' blocks the spawn at ' + x + ',' + y);
        }
      }
    }
    for (const a of LL.ARENAS) for (const [bx, by, bw, bh] of a.blocks) if (!inside(bx, by) || !inside(bx + bw - 1, by + bh - 1)) out.push('arena ' + a.name + ': block outside');
    if (LL.RIDERS.length !== LL.SPAWNS.length) out.push('riders and spawns differ');
    return out;
  };
})(typeof window !== 'undefined' ? window : globalThis);
