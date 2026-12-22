/* Lightline - match rules: bikes, light walls, boost, crashes, rounds and bots.
   No DOM here, so the soak test can run whole matches in Node. */
(function (root) {
  'use strict';
  const LL = root.LL;
  const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
  const BLOCK = 9; // grid value for arena blocks (bikes are 1..4)

  function rng(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  LL._rng = rng;

  LL.createMatch = function (o) {
    o = o || {};
    const O = LL.OPPONENTS, opp = Math.max(O.min, Math.min(O.max, Number.isFinite(+o.opponents) && o.opponents !== null && o.opponents !== '' ? Math.round(+o.opponents) : O.start)), n = 1 + opp;
    const m = {
      n,
      R: rng(o.seed == null ? 5 : o.seed),
      diffId: LL.DIFFICULTY[o.difficulty] ? o.difficulty : 'normal',
      // (K3-V) the border setting; the old edgeAssist flag (K3-P) means full protection
      border: LL.BORDER.modes.includes(o.border) ? o.border : o.edgeAssist ? 'full' : o.edgeAssist === false ? 'off' : 'full',
      botsOnly: !!o.botsOnly,
      round: 0, wins: LL.RIDERS.slice(0, n).map(() => 0), target: o.winRounds || LL.WIN_ROUNDS,
      events: [], over: null, t: 0,
      stats: LL.RIDERS.slice(0, n).map(() => ({ kills: 0, crashes: 0, cells: 0, boosts: 0 })),
    };
    m.diff = LL.DIFFICULTY[m.diffId];
    newRound(m);
    return m;
  };

  // (K3-V) is the edge safe right now?
  LL.borderSafe = (m) => m.border === 'full' || (m.border === 'timed' && m.roundT < LL.BORDER.time);
  LL.free = (m, x, y) => x >= 0 && y >= 0 && x < LL.GRID.w && y < LL.GRID.h && m.grid[y * LL.GRID.w + x] === 0;

  function newRound(m) {
    const G = LL.GRID;
    m.round++;
    m.arena = LL.arenaNow(LL.ARENAS[(m.round - 1) % LL.ARENAS.length]); const SP = LL.spawnsNow(); // (K11-W)
    m.grid = new Int8Array(G.w * G.h);
    for (const [bx, by, bw, bh] of m.arena.blocks) for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) m.grid[y * G.w + x] = BLOCK;
    m.state = 'count'; m.stateT = LL.ROUND.countdown; m.roundT = 0; m.acc = 0; m.tick = 0; m.sudden = false; m.roundWinner = null; m.borderGone = false;
    // (fewer riders start spread out: 2 face each other from opposite sides)
    m.bikes = LL.RIDERS.slice(0, m.n).map((r, i) => {
      const [x, y, d] = SP[(Math.floor((i * SP.length) / m.n) + m.round - 1) % SP.length];
      m.grid[y * G.w + x] = i + 1;
      return { i, name: r.name, human: i === 0 && !m.botsOnly, x, y, px: x, py: y, d, alive: true, fade: 1,
        pts: [[x, y]], queue: [], boost: LL.BOOST.full, boosting: false, mv: 0, deadAt: 0, think: 0 };
    });
    m.events.push({ type: 'round', round: m.round, arena: m.arena.name });
  }

  /* ---------- player input ---------- */
  // Turn to an absolute direction (0 right, 1 down, 2 left, 3 up). You can't turn straight back.
  // Two quick turns are remembered, so a fast "up then left" both happen.
  LL.turn = function (m, i, d) {
    const b = m.bikes[i];
    if (!b || !b.alive || m.state === 'over') return false;
    const last = b.queue.length ? b.queue[b.queue.length - 1] : b.d;
    if (d === last || d === (last + 2) % 4 || b.queue.length >= 2) return false;
    b.queue.push(d);
    return true;
  };
  // Turn left (-1) or right (+1) of where you're heading (mouse buttons).
  LL.turnSide = (m, i, side) => { const b = m.bikes[i]; if (!b) return false; const last = b.queue.length ? b.queue[b.queue.length - 1] : b.d; return LL.turn(m, i, (last + (side > 0 ? 1 : 3)) % 4); };
  LL.boost = function (m, i, on) {
    const b = m.bikes[i];
    if (!b || !b.alive) return;
    if (on && !b.boosting && b.boost >= LL.BOOST.min) { b.boosting = true; m.stats[i].boosts++; m.events.push({ type: 'boost', i }); }
    else if (!on) b.boosting = false;
  };

  /* ---------- bots ---------- */
  // How many free cells can be reached from (x, y), counting up to `cap`. More room = safer.
  const seen = new Int32Array(6000); let stamp = 0;
  const queue = new Int32Array(6000); // (room for the tallest upright arena)
  function room(m, x, y, cap) {
    const G = LL.GRID;
    if (!LL.free(m, x, y)) return 0;
    stamp++;
    let h = 0, t = 0;
    queue[t++] = y * G.w + x; seen[y * G.w + x] = stamp;
    while (h < t && t < cap) {
      const k = queue[h++], cx = k % G.w, cy = (k - cx) / G.w;
      for (let d = 0; d < 4; d++) {
        const nx = cx + DX[d], ny = cy + DY[d];
        if (nx < 0 || ny < 0 || nx >= G.w || ny >= G.h) continue;
        const nk = ny * G.w + nx;
        if (seen[nk] === stamp || m.grid[nk] !== 0) continue;
        seen[nk] = stamp; queue[t++] = nk;
      }
    }
    return t;
  }
  LL._room = room;
  const straight = (m, x, y, d, max) => { let n = 0; while (n < max && LL.free(m, x + DX[d] * (n + 1), y + DY[d] * (n + 1))) n++; return n; };

  function botThink(m, b) {
    const D = m.diff;
    if (--b.think > 0) return; // easy bots react a little late
    b.think = D.react;
    const options = [b.d, (b.d + 1) % 4, (b.d + 3) % 4];
    // the nearest rival's head: hard bots like to ride across its path
    let foe = null, fd = Infinity;
    for (const o of m.bikes) if (o !== b && o.alive) { const d = Math.abs(o.x - b.x) + Math.abs(o.y - b.y); if (d < fd) { fd = d; foe = o; } }
    let best = b.d, bs = -Infinity;
    const scores = [];
    for (const d of options) {
      const nx = b.x + DX[d], ny = b.y + DY[d];
      if (!LL.free(m, nx, ny)) { scores.push([d, -1e9]); continue; }
      let s = Math.min(room(m, nx, ny, D.look), D.look) * 10;
      s += Math.min(straight(m, b.x, b.y, d, 8), 8) * 2;          // room straight ahead
      if (d === b.d) s += 3;                                        // don't wiggle for no reason
      // a rival could move into this cell this very tick: risky
      for (const o of m.bikes) if (o !== b && o.alive && Math.abs(o.x + DX[o.d] - nx) + Math.abs(o.y + DY[o.d] - ny) === 0) s -= 400;
      if (foe && D.aggro && fd < 25) {
        // aim a few cells in front of the rival to cut it off
        const ax = foe.x + DX[foe.d] * 4, ay = foe.y + DY[foe.d] * 4;
        const before = Math.abs(ax - b.x) + Math.abs(ay - b.y), after = Math.abs(ax - nx) + Math.abs(ay - ny);
        s += (before - after) * 25 * D.aggro;
      }
      scores.push([d, s]);
      if (s > bs) { bs = s; best = d; }
    }
    // the odd careless turn (but never straight into a wall)
    if (D.mistake && m.R() < D.mistake) {
      const ok = scores.filter(([, s]) => s > -1e8);
      if (ok.length) best = ok[Math.floor(m.R() * ok.length)][0];
    }
    if (best !== b.d) b.queue = [best];
    // boost: to cut someone off, or to run for open space
    const ahead = straight(m, b.x, b.y, best, 20);
    const want = ahead > 12 && b.boost > 0.6 && ((foe && fd < 18 && D.aggro) || m.R() < 0.02) && m.R() < D.boost;
    if (want && !b.boosting) LL.boost(m, b.i, true);
    if (b.boosting && ahead < 5) LL.boost(m, b.i, false);
  }

  /* ---------- ticks ---------- */
  function kill(m, b, hitOwner) {
    b.alive = false; b.boosting = false; b.deadAt = m.t;
    b.pts.push([b.x, b.y]);
    m.stats[b.i].crashes++;
    if (hitOwner >= 1 && hitOwner <= m.bikes.length && hitOwner - 1 !== b.i) m.stats[hitOwner - 1].kills++;
    m.events.push({ type: 'crash', i: b.i, x: b.x, y: b.y, by: hitOwner >= 1 && hitOwner <= m.bikes.length ? hitOwner - 1 : -1 });
  }

  function tick(m) {
    const G = LL.GRID;
    m.tick++;
    const moving = [];
    for (const b of m.bikes) {
      if (!b.alive) continue;
      b.mv++;
      const need = b.boosting || m.sudden ? LL.SPEED.boost : LL.SPEED.normal;
      if (b.mv < need) continue;
      b.mv = 0;
      if (!b.human) botThink(m, b);
      if (b.queue.length) { const d = b.queue.shift(); if (d !== (b.d + 2) % 4) { b.d = d; b.pts.push([b.x, b.y]); } }
      // (K3-V) a safe border: about to leave the arena? turn the way with more room (if there is any). Every rider.
      if (LL.borderSafe(m)) {
        const nx = b.x + DX[b.d], ny = b.y + DY[b.d];
        if (nx < 0 || ny < 0 || nx >= G.w || ny >= G.h) {
          const opts2 = [(b.d + 1) % 4, (b.d + 3) % 4].map((d) => [d, LL.free(m, b.x + DX[d], b.y + DY[d]) ? room(m, b.x + DX[d], b.y + DY[d], 300) : -1]).sort((p, q) => q[1] - p[1]);
          if (opts2[0][1] > 0) { b.d = opts2[0][0]; b.pts.push([b.x, b.y]); m.events.push({ type: 'edgeTurn', i: b.i }); }
        }
      }
      moving.push(b);
    }
    // everyone moves at the same time: two bikes into one cell both crash
    const target = new Map();
    for (const b of moving) { const k = (b.y + DY[b.d]) * G.w + (b.x + DX[b.d]); target.set(k, (target.get(k) || 0) + 1); }
    for (const b of moving) {
      const nx = b.x + DX[b.d], ny = b.y + DY[b.d], k = ny * G.w + nx;
      b.px = b.x; b.py = b.y;
      if (!LL.free(m, nx, ny)) { kill(m, b, nx >= 0 && ny >= 0 && nx < G.w && ny < G.h ? m.grid[k] : 0); continue; }
      if (target.get(k) > 1) { b.x = nx; b.y = ny; kill(m, b, 0); continue; } // head-on
      b.x = nx; b.y = ny; m.grid[k] = b.i + 1; m.stats[b.i].cells++;
    }
  }

  LL.step = function (m, dt) {
    if (m.over) return;
    m.t += dt;
    if (m.state === 'count') { m.stateT -= dt; if (m.stateT <= 0) { m.state = 'play'; m.events.push({ type: 'go' }); } return; }
    for (const b of m.bikes) {
      if (!b.alive) continue;
      if (b.boosting) { b.boost = Math.max(0, b.boost - LL.BOOST.drain * dt); if (b.boost <= 0) b.boosting = false; }
      else b.boost = Math.min(LL.BOOST.full, b.boost + LL.BOOST.refill * dt);
    }
    // a crashed bike's wall fades away after a moment
    for (const b of m.bikes) if (!b.alive && b.fade > 0) {
      b.fade = Math.max(0, 1 - (m.t - b.deadAt) / LL.ROUND.fade);
      if (b.fade <= 0) for (let k = 0; k < m.grid.length; k++) if (m.grid[k] === b.i + 1) m.grid[k] = 0;
    }
    if (m.state === 'play') {
      m.roundT += dt;
      if (!m.sudden && m.roundT >= LL.ROUND.suddenAt) { m.sudden = true; m.events.push({ type: 'sudden' }); }
      if (m.border === 'timed' && !m.borderGone && m.roundT >= LL.BORDER.time) { m.borderGone = true; m.events.push({ type: 'borderOff' }); }
      m.acc += dt;
      while (m.acc >= LL.TICK && m.state === 'play') {
        m.acc -= LL.TICK;
        tick(m);
        const alive = m.bikes.filter((b) => b.alive);
        if (alive.length <= 1) {
          m.state = 'end'; m.stateT = LL.ROUND.end;
          m.roundWinner = alive.length ? alive[0].i : -1;
          if (alive.length) m.wins[alive[0].i]++;
          m.events.push({ type: 'roundOver', winner: m.roundWinner });
        }
      }
      return;
    }
    if (m.state === 'end') {
      m.stateT -= dt;
      if (m.stateT > 0) return;
      const champ = m.wins.findIndex((w) => w >= m.target);
      if (champ >= 0) { m.over = { winner: champ, wins: m.wins.slice() }; m.state = 'over'; m.events.push({ type: 'over', winner: champ }); }
      else newRound(m);
    }
  };

  // How far along the move to the next cell a bike is (for smooth drawing), 0..1.
  LL.moveFrac = (m, b) => {
    if (!b.alive || m.state !== 'play') return 1;
    const need = b.boosting || m.sudden ? LL.SPEED.boost : LL.SPEED.normal;
    return Math.min(1, (b.mv + m.acc / LL.TICK) / need);
  };
})(typeof window !== 'undefined' ? window : globalThis);
