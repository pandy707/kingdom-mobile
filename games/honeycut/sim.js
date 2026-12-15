/* Honeycut - the rules. No drawing, and no dice once a cake is on the table: the same cuts at the same moments always end the same.
   makeCake({ shape, bees, goal, stale, seed }) -> Z: Z.pieces (corner lists), Z.bees, Z.cut (the knife now), Z.step(dt), Z.start(x, y, angle). */
(function (root) {
  'use strict';
  const HC = root.HC, B = HC.BOX;
  HC.rng = (seed) => { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const area = HC.area = (P) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - a[1] * b[0]; } return s / 2; };
  // how far (x, y) is inside edge i of a piece: below 0 is outside
  const edge = (P, i, x, y) => { const a = P[i], b = P[(i + 1) % P.length], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; return { d: (dx * (y - a[1]) - dy * (x - a[0])) / L, nx: -dy / L, ny: dx / L }; };
  const depth = HC.depth = (P, x, y) => { let m = Infinity; for (let i = 0; i < P.length; i++) m = Math.min(m, edge(P, i, x, y).d); return m; };
  HC.center = (P) => { let x = 0, y = 0, s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], k = a[0] * b[1] - a[1] * b[0]; x += (a[0] + b[0]) * k; y += (a[1] + b[1]) * k; s += k; } return s ? [x / (3 * s), y / (3 * s)] : P[0]; };
  // the two halves of a piece along a line through (x, y)
  HC.split = function (P, x, y, a) {
    const nx = -Math.sin(a), ny = Math.cos(a), side = (p) => (p[0] - x) * nx + (p[1] - y) * ny, A = [], C = [];
    for (let i = 0; i < P.length; i++) {
      const p = P[i], q = P[(i + 1) % P.length], s = side(p), t = side(q);
      if (s >= 0) A.push(p); if (s <= 0) C.push(p);
      if (s * t < 0) { const k = s / (s - t), m = [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; A.push(m); C.push(m.slice()); }
    }
    const tidy = (L) => L.filter((p, i) => { const q = L[(i + 1) % L.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.01; });
    return [tidy(A), tidy(C)];
  };
  // how far it is from (x, y) to the rim, going along (dx, dy)
  const reach = (P, x, y, dx, dy) => { let best = Infinity; for (let i = 0; i < P.length; i++) { const e = edge(P, i, x, y), v = dx * e.nx + dy * e.ny; if (v < -1e-9) best = Math.min(best, Math.max(0, e.d) / -v); } return best; };
  HC.reach = reach;
  HC.toLine = (c, x, y) => { const s = Math.max(-c.b, Math.min(c.f, (x - c.x) * c.dx + (y - c.y) * c.dy)); return Math.hypot(x - c.x - c.dx * s, y - c.y - c.dy * s); };

  HC.makeCake = function (o) {
    const R = HC.rng(o.seed == null ? 1 : o.seed), shape = HC.SHAPES[o.shape] || HC.SHAPES.round, fast = o.fast || 1;
    const P0 = shape.map(([x, y]) => [B.x + x * B.r, B.y + y * B.r]); if (area(P0) < 0) P0.reverse();
    const Z = { shape: o.shape, goal: o.goal, stale: !!o.stale, pieces: [P0], bees: [], cut: null, t: 0, rest: 0, cuts: 0, hits: 0, whole: area(P0), events: [], over: false, hurry: 1, berry: null };
    const spot = (r, room) => { for (let k = 0; k < 400; k++) { const x = B.x + (R() * 2 - 1) * B.r * 1.4, y = B.y + (R() * 2 - 1) * B.r * 1.4; if (depth(P0, x, y) > r + room && Z.bees.every((b) => Math.hypot(b.x - x, b.y - y) > b.r + r + 12)) return [x, y]; } return HC.center(P0); };
    for (const ch of o.bees) { const kind = HC.KEYS[ch], K = HC.BEES[kind]; if (!K) continue; const [x, y] = spot(K.r, 14), a = R() * Math.PI * 2; Z.bees.push({ kind, x, y, r: K.r, a, v: K.v * fast, nap: 0, clock: R() * 1.2, ph: R() * 6.28, piece: 0 }); }
    if (o.berry) { const [x, y] = spot(10, 26); Z.berry = { x, y, gold: o.berry === 'gold' }; }
    Z.left = () => Z.pieces.reduce((s, p) => s + area(p), 0) / Z.whole * 100;
    Z.pieceAt = (x, y) => Z.pieces.findIndex((p) => depth(p, x, y) > 0.5);
    // why a cut can't start here ('' = it can)
    Z.why = function (x, y) {
      if (Z.over) return 'Done';
      if (Z.cut) return 'One cut at a time';
      if (Z.rest > 0) return 'Wait a moment';
      if (Z.pieceAt(x, y) < 0) return 'Start on the cake';
      return Z.bees.some((b) => Math.hypot(b.x - x, b.y - y) < b.r + HC.KNIFE.near) ? 'Too close to a bee' : '';
    };
    Z.start = function (x, y, a) {
      if (![x, y, a].every(Number.isFinite) || Z.why(x, y)) return false;
      const i = Z.pieceAt(x, y), dx = Math.cos(a), dy = Math.sin(a);
      Z.cut = { x, y, a, dx, dy, f: 0, b: 0, F: reach(Z.pieces[i], x, y, dx, dy), B: reach(Z.pieces[i], x, y, -dx, -dy), piece: i };
      Z.events.push({ type: 'start', x, y });
      return true;
    };
    function fly(b, dt) {
      const K = HC.BEES[b.kind]; let v = b.v * Z.hurry; b.clock += dt;
      if (K.nap) { b.nap = b.clock % (K.fly + K.nap) > K.fly ? 1 : 0; if (b.nap) return; }
      if (K.turn) b.a += Math.sin(b.clock * 0.9 + b.ph) * K.turn * dt;
      if (K.more) v *= Math.min(K.most, 1 + K.more * Z.cuts);
      const P = Z.pieces[b.piece], ox = b.x, oy = b.y; let vx = Math.cos(b.a), vy = Math.sin(b.a), hit = false;
      b.x += vx * v * dt; b.y += vy * v * dt;
      for (let k = 0; k < 4; k++) {
        let far = false;
        for (let i = 0; i < P.length; i++) { const e = edge(P, i, b.x, b.y); if (e.d < b.r - 1e-6) { far = hit = true; b.x += e.nx * (b.r - e.d); b.y += e.ny * (b.r - e.d); const s = vx * e.nx + vy * e.ny; if (s < 0) { vx -= 2 * s * e.nx; vy -= 2 * s * e.ny; } } }
        if (!far) break;
      }
      if (depth(P, b.x, b.y) < b.r - 0.5) { b.x = ox; b.y = oy; vx = -Math.cos(b.a); vy = -Math.sin(b.a); hit = true; } // (a tight corner: back the way it came)
      if (hit) { b.a = Math.atan2(vy, vx); Z.events.push({ type: 'bounce', b }); }
    }
    function finish() {
      const c = Z.cut, mine = Z.bees.filter((b) => b.piece === c.piece), keep = [], off = []; let gone = 0;
      Z.cut = null; Z.rest = HC.KNIFE.rest; Z.cuts++;
      for (const s of HC.split(Z.pieces[c.piece], c.x, c.y, c.a)) { if (s.length < 3 || area(s) < 1e-3) continue; const live = mine.filter((b) => depth(s, b.x, b.y) > 0); if (live.length) keep.push([s, live]); else { gone += area(s); off.push(s); } }
      const was = Z.bees.map((b) => Z.pieces[b.piece]); Z.pieces = Z.pieces.filter((_, i) => i !== c.piece).concat(keep.map((k) => k[0]));
      Z.bees.forEach((b, i) => { b.piece = Z.pieces.indexOf(was[i]); });
      for (const [s, live] of keep) for (const b of live) b.piece = Z.pieces.indexOf(s);
      let berry = null; if (Z.berry && off.some((s) => depth(s, Z.berry.x, Z.berry.y) >= 0)) { berry = Z.berry; Z.berry = null; }
      Z.events.push({ type: 'cut', pct: gone / Z.whole * 100, off, berry, two: keep.length === 2 });
      if (Z.left() <= Z.goal + 1e-9) { Z.over = true; Z.events.push({ type: 'done', left: Z.left() }); }
    }
    Z.tick = function () {
      if (Z.over) return; const dt = 1 / 120;
      Z.t += dt; Z.rest = Math.max(0, Z.rest - dt);
      for (const b of Z.bees) fly(b, dt);
      const c = Z.cut; if (!c) return;
      const v = HC.KNIFE.speed * (Z.stale ? 0.6 : 1); c.f = Math.min(c.F, c.f + v * dt); c.b = Math.min(c.B, c.b + v * dt);
      const bad = Z.bees.find((b) => b.piece === c.piece && HC.toLine(c, b.x, b.y) < b.r);
      if (bad) { Z.cut = null; Z.hits++; Z.rest = HC.KNIFE.hit; Z.events.push({ type: 'hit', b: bad, cut: c }); } else if (c.f >= c.F && c.b >= c.B) finish();
    };
    // fixed steps of 1/120 s, so it is the same at every frame rate
    let owed = 0;
    Z.step = function (dt) { owed += Math.min(0.1, dt); while (owed >= 1 / 120 - 1e-9) { owed -= 1 / 120; Z.tick(); } };
    // a copy to look ahead with (tools and tests)
    Z.copy = function () { const c = HC.makeCake(Object.assign({}, o, { bees: '', berry: null })); c.pieces = Z.pieces.map((p) => p.map((q) => q.slice())); c.bees = Z.bees.map((b) => ({ ...b })); c.t = Z.t; c.rest = Z.rest; c.cuts = Z.cuts; c.hurry = Z.hurry; return c; };
    return Z;
  };
  HC.level = (n) => { const L = HC.LEVELS[n - 1]; return HC.makeCake({ shape: L.shape, bees: L.bees, goal: L.goal, stale: L.stale, seed: 700 + n }); };
  // stars as bits: 1 done, 2 no knife lost, 4 within par
  HC.stars = (n, Z) => (Z.over ? 1 | (Z.hits ? 0 : 2) | (Z.cuts <= HC.PAR[n - 1] ? 4 : 0) : 0);
  HC.count = (b) => (b & 1) + (b >> 1 & 1) + (b >> 2 & 1);

  // Endless: the n-th cake of a run (1, 2, ...)
  HC.endless = function (seed, n) {
    const R = HC.rng(seed + n * 7919), E = HC.ENDLESS, shapes = Object.keys(HC.SHAPES), open = n < 3 ? 'bb' : n < 6 ? 'bbwq' : n < 9 ? 'bwqdz' : 'bwqdzy', many = Math.min(5, 1 + Math.floor((n + 1) / 4)); let bees = '';
    for (let i = 0; i < many; i++) bees += open[Math.floor(R() * open.length)];
    return HC.makeCake({ shape: n === 1 ? 'round' : shapes[Math.floor(R() * shapes.length)], bees, goal: E.goal + (many - 1) * 3, stale: n > 6 && R() < 0.2, seed: Math.floor(R() * 1e9), fast: 1 + Math.min(0.5, n * 0.012), berry: n % E.gold === 0 ? 'gold' : 'red' });
  };
  // makeRun(seed): Endless. r.Z is the cake now; r.step(dt); r.over when the last knife breaks.
  HC.makeRun = function (seed) {
    const E = HC.ENDLESS, r = { seed, n: 1, score: 0, knives: HC.KNIVES, over: false, events: [], cakes: 0, best: 0, wait: 0 };
    r.Z = HC.endless(seed, 1);
    r.step = function (dt) {
      if (r.over) return;
      if (r.wait > 0) { r.wait -= dt; if (r.wait <= 0) { r.n++; r.Z = HC.endless(seed, r.n); r.events.push({ type: 'cake', n: r.n }); } return; }
      r.Z.hurry = Math.min(E.most, 1 + Math.max(0, r.Z.t - E.hurry) * E.faster); r.Z.step(dt);
      for (const e of r.Z.events) {
        r.events.push(e);
        if (e.type === 'hit') { r.knives--; if (r.knives <= 0) { r.over = true; r.events.push({ type: 'end' }); break; } }
        if (e.type === 'cut') {
          e.points = Math.round(e.pct * 10) + (e.pct >= 30 ? Math.round(e.pct * 5) : 0) + (e.berry ? E.berry : 0); r.best = Math.max(r.best, e.pct);
          if (e.berry && e.berry.gold) { if (r.knives < HC.KNIVES) { r.knives++; e.knife = true; } else e.points += E.bonus; }
          r.score += e.points;
        }
        if (e.type === 'done') { r.cakes++; r.score += E.bonus; r.wait = 1.1; }
      }
      r.Z.events.length = 0;
    };
    return r;
  };
  HC.makeProgress = function (save) {
    const num = (v, hi) => (Number.isFinite(v) ? Math.max(0, Math.min(hi == null ? 1e9 : hi, Math.floor(v))) : 0);
    const P = {
      levels: () => { const a = save.get('levels', []); return HC.LEVELS.map((_, i) => num(Array.isArray(a) ? a[i] : 0, 7)); }, stars: (n) => P.levels()[n - 1] || 0,
      open: (n) => n === 1 || (n > 1 && n <= HC.LEVELS.length && P.stars(n - 1) > 0), next: () => { const i = P.levels().findIndex((s) => !s); return i < 0 ? HC.LEVELS.length : i + 1; },
      cleared: () => P.levels().filter(Boolean).length, total: () => P.levels().reduce((s, b) => s + HC.count(b), 0), best: () => num(save.get('best', 0)), cakes: () => num(save.get('cakes', 0)),
      keep(n, bits) { const a = P.levels(), had = a[n - 1]; a[n - 1] = had | bits; save.set('levels', a); return bits & ~had; },
      run(r) { const out = r.score > P.best(); if (out) save.set('best', r.score); if (r.cakes > P.cakes()) save.set('cakes', r.cakes); return out; },
    };
    return P;
  };
})(globalThis);
