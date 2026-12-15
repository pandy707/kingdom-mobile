/* Brickslide - rules and solver. A castle yard full of toy bricks: drag a brick and it slides until it
   hits something; a brick that reaches a door of its own colour (and fits through it) leaves the yard.
   Clear every coloured brick. No DOM here (the level maker and the tests load it in Node). */
(function (root) {
  'use strict';
  const BS = root.BS || (root.BS = {});
  BS.COLORS = ['red', 'blue', 'yellow', 'white', 'green', 'purple'];
  BS.DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
  const SIDE_OF = { left: 'left', right: 'right', up: 'top', down: 'bottom' };
  BS.HELPERS = { hammer: { name: 'Hammer', info: 'Break one brick or stone.' }, swap: { name: 'Swap', info: 'Two bricks of the same size change places.' },
    glass: { name: 'Hourglass', info: 'Stop the timer for 15 seconds.' } };
  BS.ECON = { coins: [10, 20, 35], helperCost: 40, startHelpers: 3, glassTime: 15 }; // coins for 1/2/3 stars (PROVISIONAL)
  // Endless (K3-V): yard after yard on one timer. start = seconds you begin with; clearing a yard adds bonus x that
  // yard's own time (at least minBonus s); coins per yard cleared. Yard n comes from the levels up to 3 + ramp x n (the
  // last `window` of them), so it gets harder as you go. All PROVISIONAL.
  BS.ENDLESS = { start: 100, bonus: 0.55, minBonus: 25, coins: 5, ramp: 2, window: 10 };
  // A level turned into a new-looking yard: mirrored left-right and/or top-bottom, and its colours swapped for others.
  // A mirror image of a yard that can be cleared can be cleared the same way (mirrored), and so can one with its
  // colours swapped (doors swap with their bricks), so every Endless yard can be cleared.
  BS.transformLevel = function (L, flipX, flipY, colorMap) {
    const cm = (c) => (colorMap && colorMap[c]) || c;
    const fx = (x, w) => (flipX ? L.w - x - w : x), fy = (y, h) => (flipY ? L.h - y - h : y);
    let rows = L.rows.map((r) => (flipX ? r.split('').reverse().join('') : r));
    if (flipY) rows = rows.slice().reverse();
    const doors = L.doors.map((d) => {
      let side = d.side, at = d.at;
      if (side === 'left' || side === 'right') { if (flipX) side = side === 'left' ? 'right' : 'left'; if (flipY) at = L.h - d.at - d.len; }
      else { if (flipY) side = side === 'top' ? 'bottom' : 'top'; if (flipX) at = L.w - d.at - d.len; }
      return { side, at, len: d.len, c: cm(d.c) };
    });
    const bricks = L.bricks.map((b) => Object.assign({}, b, { c: cm(b.c), x: fx(b.x, b.w), y: fy(b.y, b.h) }));
    const stones = (L.stones || []).map((t) => Object.assign({}, t, { x: fx(t.x, t.w), y: fy(t.y, t.h) }));
    return { w: L.w, h: L.h, rows, doors, bricks, stones, par: L.par, time: L.time };
  };
  // Endless yard number n (0 = the first), using the random numbers R (a function giving 0..1).
  BS.endlessLevel = function (n, R) {
    const E = BS.ENDLESS, hi = Math.min(BS.LEVELS.length - 1, 3 + n * E.ramp), lo = Math.max(0, hi - E.window);
    const i = lo + Math.floor(R() * (hi - lo + 1)), L = BS.LEVELS[i];
    const used = [...new Set(L.bricks.map((b) => b.c).concat(L.doors.map((d) => d.c)))], pool = BS.COLORS.slice();
    for (let k = pool.length - 1; k > 0; k--) { const j = Math.floor(R() * (k + 1)); [pool[k], pool[j]] = [pool[j], pool[k]]; }
    const map = {}; used.forEach((c, k) => { map[c] = pool[k]; });
    return Object.assign(BS.transformLevel(L, R() < 0.5, R() < 0.5, map), { from: i });
  };
  BS.rng = function (seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  /* ---------- a level in play ----------
     level: { w, h, rows: ['##.#', ...] ('#' floor, '.' no floor), doors: [{side, at, len, c}],
              bricks: [{c, x, y, w, h, ice?}], stones: [{x, y, w, h}], time } */
  BS.start = function (level) {
    const g = {
      w: level.w, h: level.h, rows: level.rows, doors: level.doors.map((d) => ({ ...d })),
      bricks: level.bricks.map((b, i) => ({ id: i, c: b.c, x: b.x, y: b.y, w: b.w, h: b.h, ice: b.ice || 0, gone: false })),
      stones: (level.stones || []).map((s, i) => ({ id: 'S' + i, x: s.x, y: s.y, w: s.w, h: s.h, stone: true, gone: false })),
      timeLeft: level.time, time: level.time, exited: 0, moves: 0, over: null, history: [], frozenT: 0, events: [],
    };
    return g;
  };
  BS.floor = (g, x, y) => x >= 0 && y >= 0 && x < g.w && y < g.h && g.rows[y][x] === '#';
  const pieces = (g) => g.bricks.filter((b) => !b.gone).concat(g.stones.filter((s) => !s.gone));
  function occupied(g, x, y, skip) {
    for (const p of pieces(g)) if (p !== skip && x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h) return p;
    return null;
  }
  BS.pieceAt = (g, x, y) => occupied(g, x, y, null);
  BS.left = (g) => g.bricks.filter((b) => !b.gone).length;

  // Where a slide ends: { dist, exit: door|null }. dist 0 = it can't move that way.
  BS.slideResult = function (g, b, dir) {
    const [dx, dy] = BS.DIRS[dir];
    let dist = 0;
    for (;;) {
      const nx = b.x + dx * (dist + 1), ny = b.y + dy * (dist + 1);
      // the cells the brick would cover after one more step
      let blocked = false, outside = false;
      for (let yy = ny; yy < ny + b.h && !blocked; yy++) for (let xx = nx; xx < nx + b.w; xx++) {
        if (xx < 0 || yy < 0 || xx >= g.w || yy >= g.h) { outside = true; continue; }
        if (!BS.floor(g, xx, yy) || occupied(g, xx, yy, b)) { blocked = true; break; }
      }
      if (blocked) return { dist, exit: null };
      if (outside) {
        // the brick is touching the yard edge: is there a door of its colour that it fits through?
        const side = SIDE_OF[dir], horiz = side === 'top' || side === 'bottom';
        const from = horiz ? b.x + dx * dist : b.y + dy * dist, span = horiz ? b.w : b.h;
        const door = g.doors.find((d) => d.side === side && d.c === b.c && d.at <= from && d.at + d.len >= from + span);
        return { dist, exit: door || null };
      }
      dist++;
    }
  };

  // Slide a brick. Returns { ok, dist, exit } (ok false if it can't move, is ice, or is a stone).
  BS.slide = function (g, id, dir) {
    if (g.over) return { ok: false };
    const b = g.bricks.find((k) => k.id === id && !k.gone);
    if (!b || b.ice > 0) return { ok: false, reason: b ? 'ice' : 'none' };
    const r = BS.slideResult(g, b, dir);
    if (!r.dist && !r.exit) return { ok: false, reason: 'stuck' };
    g.history.push(snapshot(g));
    const [dx, dy] = BS.DIRS[dir];
    const fromX = b.x, fromY = b.y;
    b.x += dx * r.dist; b.y += dy * r.dist;
    g.moves++;
    if (r.exit) {
      b.gone = true; g.exited++;
      for (const k of g.bricks) if (!k.gone && k.ice > 0) k.ice--;
      g.events.push({ type: 'exit', id, c: b.c, dir, fromX, fromY, x: b.x, y: b.y });
      if (!BS.left(g)) { g.over = { won: true, timeLeft: g.timeLeft, stars: BS.stars(g) }; g.events.push({ type: 'won' }); }
    } else g.events.push({ type: 'slide', id, dir, fromX, fromY, x: b.x, y: b.y, dist: r.dist });
    return { ok: true, dist: r.dist, exit: !!r.exit };
  };

  /* ---------- free movement (K2-C) ----------
     Bricks are not stuck to the grid: you drag one anywhere it fits, in any direction, even diagonally. It never goes
     through other bricks, stones, holes or the yard wall, and slides along whatever it bumps into. Pushed against a
     door of its own colour that it fits through, it leaves (if it is nearly lined up with the door, within
     BS.FREE.snap of a cell, it is lined up for you). Positions are in cells, and can be fractions. */
  BS.FREE = { step: 0.1, snap: 0.35, assist: 0.45 }; // assist (K3-I): how far a brick is nudged sideways to slip round a corner or into a gap
  const EPS = 1e-6;
  // Can brick b sit at (x, y)? Inside the yard, on floor, not overlapping anything.
  BS.fits = function (g, b, x, y) {
    if (x < -EPS || y < -EPS || x + b.w > g.w + EPS || y + b.h > g.h + EPS) return false;
    for (let cy = Math.floor(y + EPS); cy < Math.ceil(y + b.h - EPS); cy++) for (let cx = Math.floor(x + EPS); cx < Math.ceil(x + b.w - EPS); cx++) if (!BS.floor(g, cx, cy)) return false;
    for (const p of pieces(g)) if (p !== b && x < p.x + p.w - EPS && x + b.w > p.x + EPS && y < p.y + p.h - EPS && y + b.h > p.y + EPS) return false;
    return true;
  };
  function exitBrick(g, b, dir, fromX, fromY) {
    b.gone = true; g.exited++;
    for (const k of g.bricks) if (!k.gone && k.ice > 0) k.ice--;
    g.events.push({ type: 'exit', id: b.id, c: b.c, dir, fromX, fromY, x: b.x, y: b.y });
    if (!BS.left(g)) { g.over = { won: true, timeLeft: g.timeLeft, stars: BS.stars(g) }; g.events.push({ type: 'won' }); }
  }
  // Pushing b out through `side`: a door of its colour that it fits through (nearly lined up is fine)?
  function tryExit(g, b, side, fromX, fromY) {
    const horiz = side === 'top' || side === 'bottom', span = horiz ? b.w : b.h, cur = horiz ? b.x : b.y;
    // it has to be right at that edge of the yard
    const edge = side === 'left' ? b.x : side === 'right' ? g.w - (b.x + b.w) : side === 'top' ? b.y : g.h - (b.y + b.h);
    if (edge > BS.FREE.step + EPS) return false;
    for (const d of g.doors) {
      if (d.side !== side || d.c !== b.c || d.len < span) continue;
      const want = Math.max(d.at, Math.min(d.at + d.len - span, cur));
      if (Math.abs(want - cur) > BS.FREE.snap) continue;
      const nx = horiz ? want : side === 'left' ? 0 : g.w - b.w, ny = horiz ? (side === 'top' ? 0 : g.h - b.h) : want;
      if (!BS.fits(g, b, nx, ny)) continue;
      b.x = nx; b.y = ny;
      exitBrick(g, b, { left: 'left', right: 'right', top: 'up', bottom: 'down' }[side], fromX, fromY);
      return true;
    }
    return false;
  }
  function assist(g, b, dx, dy, ST) {
    const A = BS.FREE.assist;
    for (const main of Math.abs(dx) >= Math.abs(dy) ? ['x', 'y'] : ['y', 'x']) {
      const side = main === 'x' ? 'y' : 'x', go = main === 'x' ? dx : dy;
      if (Math.abs(go) < 0.05) continue;
      const cur = b[side], step = Math.sign(go) * Math.min(ST, Math.abs(go));
      // the nearest whole-cell lines on that side, closest first
      for (const line of [Math.round(cur), Math.floor(cur), Math.ceil(cur)].filter((v, i, a) => a.indexOf(v) === i).sort((p, q) => Math.abs(p - cur) - Math.abs(q - cur))) {
        const off = line - cur;
        if (Math.abs(off) < 1e-4 || Math.abs(off) > A) continue;
        const [ax, ay] = main === 'x' ? [b.x + step, line] : [line, b.y + step];
        if (!BS.fits(g, b, ax, ay)) continue; // lined up, it still can't go: no help
        const nudge = Math.sign(off) * Math.min(ST, Math.abs(off)), nx = side === 'x' ? b.x + nudge : b.x, ny = side === 'y' ? b.y + nudge : b.y;
        if (BS.fits(g, b, nx, ny)) { b.x = nx; b.y = ny; return { side, line }; }
      }
    }
    return null;
  }
  BS._assist = assist;

  // Move brick `id` toward (tx, ty) as far as it can go. Returns { ok, moved (cells), exit }.
  BS.moveFree = function (g, id, tx, ty) {
    if (g.over) return { ok: false };
    const b = g.bricks.find((k) => k.id === id && !k.gone);
    if (!b || b.ice > 0) return { ok: false, reason: b ? 'ice' : 'none' };
    const fromX = b.x, fromY = b.y, ST = BS.FREE.step;
    let moved = 0;
    for (let n = 0; n < 400; n++) {
      const dx = tx - b.x, dy = ty - b.y, L = Math.hypot(dx, dy);
      if (L < 1e-4) break;
      const s = Math.min(ST, L), nx = b.x + (dx / L) * s, ny = b.y + (dy / L) * s;
      if (BS.fits(g, b, nx, ny)) { b.x = nx; b.y = ny; moved += s; continue; }
      // blocked: slide along it (just the x part, or just the y part)
      const sx = Math.sign(dx) * Math.min(ST, Math.abs(dx)), sy = Math.sign(dy) * Math.min(ST, Math.abs(dy));
      if (Math.abs(dx) > 1e-4 && BS.fits(g, b, b.x + sx, b.y)) { b.x += sx; moved += Math.abs(sx); continue; }
      if (Math.abs(dy) > 1e-4 && BS.fits(g, b, b.x, b.y + sy)) { b.y += sy; moved += Math.abs(sy); continue; }
      // (K3-I) caught on a corner or a gap edge by a fraction of a cell: line it up sideways a little, the way you
      // mean to go, so it slips through instead of sticking
      // (and from then on aim along that line, so the mouse doesn't pull it straight back off it)
      const as = assist(g, b, dx, dy, ST);
      if (as) { if (as.side === 'x') tx = as.line; else ty = as.line; moved += ST * 0.5; continue; }
      // against the yard wall: maybe it's a door of its colour
      const sides = [];
      if (b.x + sx < -EPS) sides.push('left'); if (b.x + b.w + sx > g.w + EPS) sides.push('right');
      if (b.y + sy < -EPS) sides.push('top'); if (b.y + b.h + sy > g.h + EPS) sides.push('bottom');
      for (const side of sides) if (tryExit(g, b, side, fromX, fromY)) return { ok: true, moved: moved + 0.5, exit: true };
      // creep the last little bit up to whatever stopped it (so it ends flush against it)
      let crept = false;
      for (const k of [0.5, 0.25, 0.1, 0.04]) {
        const cx = b.x + (dx / L) * s * k, cy = b.y + (dy / L) * s * k;
        if (BS.fits(g, b, cx, cy)) { b.x = cx; b.y = cy; moved += s * k; crept = true; break; }
      }
      if (!crept) break;
    }
    // tidy: land exactly on a whole cell when it is a hair away (so it lines up with doors and gaps)
    for (const k of ['x', 'y']) { const r = Math.round(b[k]); if (Math.abs(b[k] - r) < 0.02 && BS.fits(g, b, k === 'x' ? r : b.x, k === 'y' ? r : b.y)) b[k] = r; }
    return { ok: moved > 1e-4, moved, exit: false };
  };
  // A drag: grab() before moving (so undo can put it back), release() after (counts one move if it went anywhere).
  BS.grab = function (g) { if (g.over) return false; g.history.push(snapshot(g)); g._drag = 0; return true; };
  BS.release = function (g, moved, id) {
    const b = id != null ? g.bricks.find((k) => k.id === id && !k.gone) : null;
    if (b) for (const [x, y] of [[Math.round(b.x), Math.round(b.y)], [Math.round(b.x), b.y], [b.x, Math.round(b.y)]]) if (Math.hypot(x - b.x, y - b.y) <= 0.3 && BS.fits(g, b, x, y)) { b.x = x; b.y = y; break; }
    if (moved) { g.moves++; return true; }
    if (!g.over) g.history.pop(); // nothing happened: nothing to undo
    return false;
  };
  // Keys: push the brick all the way in one direction (like a flick), as one move.
  BS.push = function (g, id, dir) {
    const b = g.bricks.find((k) => k.id === id && !k.gone);
    if (!b || g.over) return { ok: false };
    if (b.ice > 0) return { ok: false, reason: 'ice' };
    const [dx, dy] = BS.DIRS[dir], fromX = b.x, fromY = b.y;
    BS.grab(g);
    const r = BS.moveFree(g, id, b.x + dx * (g.w + g.h + 2), b.y + dy * (g.w + g.h + 2));
    BS.release(g, r.ok || r.exit);
    if (r.ok && !r.exit) g.events.push({ type: 'slide', id, dir, fromX, fromY, x: b.x, y: b.y, dist: r.moved });
    return { ok: !!(r.ok || r.exit), exit: !!r.exit, dist: r.moved };
  };

  /* ---------- helpers, undo, timer ---------- */
  function snapshot(g) { return { bricks: g.bricks.map((b) => ({ ...b })), stones: g.stones.map((s) => ({ ...s })), exited: g.exited }; }
  // Undo the last slide (the game allows this once per level for free).
  BS.undo = function (g) {
    if (g.over || !g.history.length) return false;
    const s = g.history.pop();
    g.bricks = s.bricks; g.stones = s.stones; g.exited = s.exited; g.moves++;
    g.events.push({ type: 'undo' });
    return true;
  };
  // Hammer: break one brick or stone. A broken brick counts as cleared (it also melts ice a step).
  BS.hammer = function (g, piece) {
    if (g.over || !piece || piece.gone) return false;
    g.history.push(snapshot(g));
    piece.gone = true;
    if (!piece.stone) { g.exited++; for (const k of g.bricks) if (!k.gone && k.ice > 0) k.ice--; }
    g.events.push({ type: 'smash', x: piece.x, y: piece.y, w: piece.w, h: piece.h });
    if (!BS.left(g)) { g.over = { won: true, timeLeft: g.timeLeft, stars: BS.stars(g) }; g.events.push({ type: 'won' }); }
    return true;
  };
  // Swap: two bricks of the same size change places.
  BS.swap = function (g, a, b) {
    if (g.over || !a || !b || a === b || a.stone || b.stone || a.gone || b.gone || a.w !== b.w || a.h !== b.h) return false;
    g.history.push(snapshot(g));
    [a.x, b.x] = [b.x, a.x]; [a.y, b.y] = [b.y, a.y];
    g.events.push({ type: 'swap' });
    return true;
  };
  BS.freeze = function (g) { if (g.over) return false; g.frozenT += BS.ECON.glassTime; return true; };
  BS.tick = function (g, dt) {
    if (g.over) return;
    if (g.frozenT > 0) { const use = Math.min(g.frozenT, dt); g.frozenT -= use; dt -= use; if (dt <= 0) return; } // (the rest of the step counts)
    g.timeLeft = Math.max(0, g.timeLeft - dt);
    if (g.timeLeft <= 0) { g.over = { won: false }; g.events.push({ type: 'timeout' }); }
  };
  // 3 stars with more than half the time left, 2 with more than a quarter, 1 otherwise.
  BS.stars = (g) => (g.timeLeft > g.time * 0.5 ? 3 : g.timeLeft > g.time * 0.25 ? 2 : 1);

  /* ---------- solver (used by the level maker and the tests) ----------
     A best-first search over brick positions that prefers states with fewer bricks left. It finds a way to
     clear the yard quickly (not always the very shortest). Returns the number of slides (and the moves), or
     null if it can't find one within `cap` positions. */
  // (A fast copy of the slide rule on a small grid; the tests replay its answers with BS.slide to prove they match.)
  BS.solve = function (level, cap) {
    cap = cap || 200000;
    const W = level.w, H = level.h, n = level.bricks.length, DIRL = Object.keys(BS.DIRS);
    const base = new Int8Array(W * H); // -2 = no floor or stone, -1 = empty
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) base[y * W + x] = level.rows[y][x] === '#' ? -1 : -2;
    for (const s of level.stones || []) for (let y = s.y; y < s.y + s.h; y++) for (let x = s.x; x < s.x + s.w; x++) base[y * W + x] = -2;
    const B = level.bricks;
    const enc = (st) => st.join(',');
    const start = []; for (const b of B) start.push(b.x, b.y, b.ice || 0, 0); // x, y, ice, gone
    const seen = new Map([[enc(start), null]]);
    // a small binary heap ordered by f = slides so far + 3 x bricks left
    const heap = [];
    const push = (it) => { heap.push(it); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p].f <= it.f) break; heap[i] = heap[p]; i = p; } heap[i] = it; };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].f < heap[c].f) c++; if (heap[c].f >= last.f) break; heap[i] = heap[c]; i = c; } heap[i] = last; } return top; };
    const leftOf = (st) => { let k = 0; for (let j = 0; j < n; j++) if (!st[j * 4 + 3]) k++; return k; };
    push({ st: start, d: 0, f: 3 * n });
    let count = 0;
    const grid = new Int8Array(W * H);
    while (heap.length) {
      const { st, d: depth } = pop();
      {
        grid.set(base);
        for (let i = 0; i < n; i++) if (!st[i * 4 + 3]) for (let y = st[i * 4 + 1]; y < st[i * 4 + 1] + B[i].h; y++) for (let x = st[i * 4]; x < st[i * 4] + B[i].w; x++) grid[y * W + x] = i;
        for (let i = 0; i < n; i++) {
          if (st[i * 4 + 3] || st[i * 4 + 2] > 0) continue;
          const bx = st[i * 4], by = st[i * 4 + 1], bw = B[i].w, bh = B[i].h;
          for (const dir of DIRL) {
            const [dx, dy] = BS.DIRS[dir];
            let dist = 0, exit = false;
            for (;;) {
              const nx = bx + dx * (dist + 1), ny = by + dy * (dist + 1);
              let blocked = false, outside = false;
              for (let yy = ny; yy < ny + bh && !blocked; yy++) for (let xx = nx; xx < nx + bw; xx++) {
                if (xx < 0 || yy < 0 || xx >= W || yy >= H) { outside = true; continue; }
                const v = grid[yy * W + xx];
                if (v === -2 || (v >= 0 && v !== i)) { blocked = true; break; }
              }
              if (blocked) break;
              if (outside) {
                const side = SIDE_OF[dir], horiz = side === 'top' || side === 'bottom';
                const from = horiz ? bx + dx * dist : by + dy * dist, span = horiz ? bw : bh;
                exit = level.doors.some((d) => d.side === side && d.c === B[i].c && d.at <= from && d.at + d.len >= from + span);
                break;
              }
              dist++;
            }
            if (!dist && !exit) continue;
            const ns = st.slice();
            ns[i * 4] = bx + dx * dist; ns[i * 4 + 1] = by + dy * dist;
            if (exit) { ns[i * 4 + 3] = 1; for (let j = 0; j < n; j++) if (!ns[j * 4 + 3] && ns[j * 4 + 2] > 0) ns[j * 4 + 2]--; }
            const k = enc(ns);
            if (seen.has(k)) continue;
            seen.set(k, [enc(st), i, dir]);
            let done = true; for (let j = 0; j < n; j++) if (!ns[j * 4 + 3]) { done = false; break; }
            if (done) {
              // walk back to get the moves
              const path = []; let cur = k;
              while (seen.get(cur)) { const [prev, id, d] = seen.get(cur); path.unshift([id, d]); cur = prev; }
              return { moves: path.length, path };
            }
            if (++count > cap) return null;
            push({ st: ns, d: depth + 1, f: depth + 1 + 3 * leftOf(ns) });
          }
        }
      }
    }
    return null;
  };

  /* ---------- free-movement solver (K2-L) ----------
     Matches how the game is played since K2-C: one DRAG moves one brick to any spot it can reach by sliding through
     open floor (cell by cell, any route), or out through a door of its colour that it lines up with. A breadth-first
     search finds the FEWEST drags. Ice: a brick with ice can't move until that many other bricks have left.
     Returns { moves, path: [{ id, x, y, exit }] } (exit: the side it leaves by, or null), or null if it finds no way
     within `cap` positions. Used by tools/brick-gen.mjs and the tests. */
  const EXIT_SIDES = [['left', -1, 0], ['right', 1, 0], ['top', 0, -1], ['bottom', 0, 1]];
  BS.solveFree = function (level, cap) {
    cap = cap || 400000;
    const W = level.w, H = level.h, B = level.bricks, n = B.length;
    const base = new Int8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) base[y * W + x] = level.rows[y][x] === '#' ? -1 : -2;
    for (const s of level.stones || []) for (let y = s.y; y < s.y + s.h; y++) for (let x = s.x; x < s.x + s.w; x++) base[y * W + x] = -2;
    const grid = new Int8Array(W * H);
    const fits = (i, x, y) => {
      if (x < 0 || y < 0 || x + B[i].w > W || y + B[i].h > H) return false;
      for (let yy = y; yy < y + B[i].h; yy++) for (let xx = x; xx < x + B[i].w; xx++) { const v = grid[yy * W + xx]; if (v === -2 || (v >= 0 && v !== i)) return false; }
      return true;
    };
    const exitAt = (i, x, y) => {
      for (const [side] of EXIT_SIDES) {
        const horiz = side === 'top' || side === 'bottom';
        const atEdge = side === 'left' ? x === 0 : side === 'right' ? x + B[i].w === W : side === 'top' ? y === 0 : y + B[i].h === H;
        if (!atEdge) continue;
        const from = horiz ? x : y, span = horiz ? B[i].w : B[i].h;
        if (level.doors.some((d) => d.side === side && d.c === B[i].c && d.at <= from && d.at + d.len >= from + span)) return side;
      }
      return null;
    };
    const start = []; for (const b of B) start.push(b.x, b.y, 0);
    const key = (st) => st.join(',');
    const seen = new Map([[key(start), null]]);
    let frontier = [start], count = 0;
    while (frontier.length) {
      const next = [];
      for (const st of frontier) {
        let gone = 0; for (let j = 0; j < n; j++) gone += st[j * 3 + 2];
        grid.set(base);
        for (let j = 0; j < n; j++) if (!st[j * 3 + 2]) for (let y = st[j * 3 + 1]; y < st[j * 3 + 1] + B[j].h; y++) for (let x = st[j * 3]; x < st[j * 3] + B[j].w; x++) grid[y * W + x] = j;
        const sk = key(st);
        // every spot each free brick can reach (flood fill over its top-left corner)
        const reaches = [];
        let exitNow = -1;
        for (let i = 0; i < n; i++) {
          if (st[i * 3 + 2] || (B[i].ice || 0) > gone) continue;
          const sx = st[i * 3], sy = st[i * 3 + 1], reach = [[sx, sy]], got = new Set([sx + ',' + sy]);
          for (let q = 0; q < reach.length; q++) {
            const [x, y] = reach[q];
            for (const [, dx, dy] of EXIT_SIDES) { const nx = x + dx, ny = y + dy, k = nx + ',' + ny; if (!got.has(k) && fits(i, nx, ny)) { got.add(k); reach.push([nx, ny]); } }
          }
          reaches[i] = reach;
          if (exitNow < 0 && reach.some(([x, y]) => exitAt(i, x, y))) exitNow = i;
        }
        // A brick that can leave now may as well leave now: it only frees space (and melts ice), so it never makes
        // the answer longer. Trying only that keeps the search small.
        for (let i = 0; i < n; i++) {
          const reach = reaches[i];
          if (!reach || (exitNow >= 0 && i !== exitNow)) continue;
          const sx = st[i * 3], sy = st[i * 3 + 1];
          let exited = false;
          for (const [x, y] of reach) {
            const side = exited ? null : exitAt(i, x, y);
            if (exitNow >= 0 && !side) continue;
            const ns = st.slice();
            if (side) { exited = true; ns[i * 3] = -1; ns[i * 3 + 1] = -1; ns[i * 3 + 2] = 1; } // (gone: where it left doesn't matter)
            else { if (x === sx && y === sy) continue; ns[i * 3] = x; ns[i * 3 + 1] = y; }
            const k = key(ns);
            if (seen.has(k)) continue;
            seen.set(k, [sk, i, x, y, side]);
            if (side) {
              let done = true; for (let j = 0; j < n; j++) if (!ns[j * 3 + 2]) { done = false; break; }
              if (done) {
                const path = []; let cur = k;
                while (seen.get(cur)) { const [prev, id, px, py, ex] = seen.get(cur); path.unshift({ id, x: px, y: py, exit: ex }); cur = prev; }
                return { moves: path.length, path, explored: seen.size };
              }
            }
            if (++count > cap) return null;
            next.push(ns);
          }
        }
      }
      frontier = next;
    }
    return null;
  };
  // The cells a brick passes through to get to (tx, ty) in the game right now (cell by cell), or null. Used to replay
  // a solver answer with the real drag rules.
  BS.routeTo = function (g, id, tx, ty) {
    const b = g.bricks.find((k) => k.id === id && !k.gone);
    if (!b) return null;
    const sx = Math.round(b.x), sy = Math.round(b.y), prev = new Map([[sx + ',' + sy, null]]), q = [[sx, sy]];
    for (let i = 0; i < q.length; i++) {
      const [x, y] = q[i];
      if (x === tx && y === ty) { const out = []; let k = x + ',' + y; while (k) { out.unshift(k.split(',').map(Number)); k = prev.get(k); } return out; }
      for (const [, dx, dy] of EXIT_SIDES) { const nx = x + dx, ny = y + dy, k = nx + ',' + ny; if (!prev.has(k) && BS.fits(g, b, nx, ny)) { prev.set(k, x + ',' + y); q.push([nx, ny]); } }
    }
    return null;
  };

  // A quick check that a level is sane (used by tests).
  BS.check = function (level) {
    const out = [], g = BS.start(level);
    if (level.rows.length !== level.h || level.rows.some((r) => r.length !== level.w)) out.push('rows do not match the size');
    for (const p of pieces(g)) for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) {
      if (!BS.floor(g, x, y)) out.push('piece off the floor at ' + x + ',' + y);
      const o = pieces(g).filter((q) => q !== p && x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h);
      if (o.length) out.push('pieces overlap at ' + x + ',' + y);
    }
    for (const b of g.bricks) if (!g.doors.some((d) => d.c === b.c)) out.push('no door for ' + b.c);
    return [...new Set(out)];
  };
})(typeof window !== 'undefined' ? window : globalThis);
