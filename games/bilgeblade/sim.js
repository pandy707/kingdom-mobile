/* Bilge Blade - the rules. No drawing, no page, no clock: a run steps 1/60 s at a time and the same seed plays the same.
   BL.makeRun(level, { seed }) makes a run; set R.ctl and call BL.step(R, dt). Things that happened go in R.events for the
   screen to show and play. Bodies (seven points on sticks) are here too, so a body that is shoved lands the same each time. */
(function (root) {
  'use strict';
  const BL = root.BL = root.BL || {};
  const T = () => BL.TILE;
  const hyp = Math.hypot, cl = (v, a, b) => (v < a ? a : v > b ? b : v);
  const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
  BL.wrap = wrap;

  // a small seeded random (the same seed gives the same numbers)
  BL.rng = function (seed) { let s = (seed >>> 0) || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  // tiles: 0 planks, 1 hull, 2 crate, 3 barrel, 4 water, 5 doorway, 6 dock planks
  const KIND = { '#': 1, c: 2, o: 3, '~': 4, '+': 5, '=': 6 };
  BL.walkBlock = (k) => k >= 1 && k <= 4;
  BL.sightBlock = (k) => k >= 1 && k <= 3;
  const FOE_OF = { p: 'pistoleer', u: 'blunder', r: 'rattler', h: 'hatch', t: 'cutthroat' };
  const GUN_OF = { 1: 'pistol', 2: 'blunder', 3: 'rattle' };
  const FACE = { N: -Math.PI / 2, E: 0, S: Math.PI / 2, W: Math.PI };

  // a level's map, read into tiles and the things that stand on them
  BL.parse = function (L) {
    const rows = L.map, h = rows.length, w = Math.max(...rows.map((r) => r.length)), t = new Uint8Array(w * h), S = T();
    const M = { w, h, t, start: null, exit: null, bells: [], drops: [], vests: [], foes: [] };
    let fi = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ch = rows[y][x] || '#', cx = x * S + S / 2, cy = y * S + S / 2;
      t[y * w + x] = KIND[ch] != null ? KIND[ch] : [rows[y][x - 1], rows[y][x + 1], (rows[y - 1] || '')[x], (rows[y + 1] || '')[x]].includes('=') ? 6 : 0; /* (a letter stands on dock planks when dock is next to it) */
      if (ch === 'P') M.start = { x: cx, y: cy };
      else if (ch === 'X') M.exit = { x: cx, y: cy, tx: x, ty: y };
      else if (ch === 'B') M.bells.push({ x: cx, y: cy });
      else if (ch === 'v') M.vests.push({ x: cx, y: cy });
      else if (GUN_OF[ch]) M.drops.push({ x: cx, y: cy, k: GUN_OF[ch], ammo: BL.GUNS[GUN_OF[ch]].ammo });
      else if (FOE_OF[ch]) { const f = (L.face || 'S'), c = f[Math.min(fi, f.length - 1)]; M.foes.push({ k: FOE_OF[ch], x: cx, y: cy, a: FACE[c] != null ? FACE[c] : Math.PI / 2 }); fi++; }
    }
    return M;
  };
  const tileAt = (M, px, py) => { const S = T(), x = Math.floor(px / S), y = Math.floor(py / S); return x < 0 || y < 0 || x >= M.w || y >= M.h ? 1 : M.t[y * M.w + x]; };
  BL.tileAt = tileAt;

  // is the line from a to b clear of things you can't see through?
  BL.clear = function (M, ax, ay, bx, by) {
    const d = hyp(bx - ax, by - ay), n = Math.ceil(d / 3);
    for (let i = 1; i < n; i++) { const f = i / n; if (BL.sightBlock(tileAt(M, ax + (bx - ax) * f, ay + (by - ay) * f))) return false; }
    return true;
  };
  // can a round thing of size r walk straight from a to b? (water stops walking but not sight, so this is not BL.clear)
  BL.walkClear = function (M, ax, ay, bx, by, r) {
    const d = hyp(bx - ax, by - ay), n = Math.ceil(d / 3), px = -(by - ay) / (d || 1) * r, py = (bx - ax) / (d || 1) * r;
    for (let i = 1; i < n; i++) { const f = i / n, x = ax + (bx - ax) * f, y = ay + (by - ay) * f; if (BL.walkBlock(tileAt(M, x, y)) || BL.walkBlock(tileAt(M, x + px, y + py)) || BL.walkBlock(tileAt(M, x - px, y - py))) return false; }
    return true;
  };

  // move a round thing by (dx, dy), sliding along what blocks it; at a corner it is nudged round
  function slide(M, e, dx, dy, r) {
    const S = T();
    const hit = (x, y) => { for (let ty = Math.floor((y - r) / S); ty <= Math.floor((y + r) / S); ty++) for (let tx = Math.floor((x - r) / S); tx <= Math.floor((x + r) / S); tx++) { const k = tx < 0 || ty < 0 || tx >= M.w || ty >= M.h ? 1 : M.t[ty * M.w + tx]; if (!BL.walkBlock(k)) continue; const nx = cl(x, tx * S, tx * S + S), ny = cl(y, ty * S, ty * S + S); if (hyp(x - nx, y - ny) < r) return true; } return false; };
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 2));
    for (let i = 0; i < steps; i++) {
      const sx = dx / steps, sy = dy / steps;
      if (!hit(e.x + sx, e.y)) e.x += sx;
      else if (Math.abs(sx) > Math.abs(sy)) for (const s of [3, -3]) if (!hit(e.x + sx, e.y + s) && !hit(e.x, e.y + Math.sign(s) * 0.6)) { e.y += Math.sign(s) * 0.6; break; }
      if (!hit(e.x, e.y + sy)) e.y += sy;
      else if (Math.abs(sy) > Math.abs(sx)) for (const s of [3, -3]) if (!hit(e.x + s, e.y + sy) && !hit(e.x + Math.sign(s) * 0.6, e.y)) { e.x += Math.sign(s) * 0.6; break; }
    }
  }
  BL.slide = slide;

  /* ---------- bodies ---------- */
  // the seven points of a body, standing, as (forward, side) from its middle
  const POSE = [[1.2, 0], [-0.4, 0], [-3.4, 0], [3.2, -3.6], [3.2, 3.6], [-6.4, -2.2], [-6.4, 2.2]];
  const STICKS = [[0, 1, 2.2], [1, 2, 3.2], [1, 3, 5], [1, 4, 5], [2, 5, 3.6], [2, 6, 3.6], [3, 4, 0], [5, 6, 0]];
  function makeBody(x, y, a) { const p = POSE.map(([f, s]) => { const px = x + Math.cos(a) * f - Math.sin(a) * s, py = y + Math.sin(a) * f + Math.cos(a) * s; return { x: px, y: py, ox: px, oy: py }; }); return { p, down: false, still: 0 }; }
  BL.makeBody = makeBody;
  // a body that stands: its points follow the pose (with a walk swing), but a shove still moves them for a moment
  function holdBody(b, x, y, a, walk, swing, blade) {
    const ca = Math.cos(a), sa = Math.sin(a);
    for (let i = 0; i < 7; i++) {
      let [f, s] = POSE[i];
      if (i >= 5) f += Math.sin(walk) * 2.2 * (i === 5 ? 1 : -1);
      if (i === 3 && swing) { f = 4.5 + swing * 2; s = -3 + swing * 6; }
      if (i === 3 && blade != null) { f = 4.5 * Math.cos(blade - a); s = 4.5 * Math.sin(blade - a); } /* (K7-O) the sword hand holds the blade where it points */
      const tx = x + ca * f - sa * s, ty = y + sa * f + ca * s, q = b.p[i];
      const vx = (q.x - q.ox) * 0.6, vy = (q.y - q.oy) * 0.6;
      q.ox = q.x; q.oy = q.y; q.x += vx + (tx - q.x - vx) * 0.45; q.y += vy + (ty - q.y - vy) * 0.45;
    }
  }
  // a body that is down: points fly, slow on the planks, and are held by their sticks; walls stop them
  function flop(M, b, dt) {
    const B = BL.BODY, k = Math.pow(B.drag, dt * 60);
    let moved = 0;
    for (const q of b.p) {
      const vx = (q.x - q.ox) * k, vy = (q.y - q.oy) * k, sp = hyp(vx, vy), fl = sp > B.floor * dt ? (sp - B.floor * dt) / sp : 0;
      q.ox = q.x; q.oy = q.y; const nx = q.x + vx * fl, ny = q.y + vy * fl;
      if (BL.walkBlock(tileAt(M, nx, q.y)) && tileAt(M, nx, q.y) !== 4) { q.ox = q.x + vx * fl * B.bounce; } else q.x = nx;
      if (BL.walkBlock(tileAt(M, q.x, ny)) && tileAt(M, q.x, ny) !== 4) { q.oy = q.y + vy * fl * B.bounce; } else q.y = ny;
      moved += sp;
    }
    for (let it = 0; it < 3; it++) for (const [i, j, L] of STICKS) {
      if (!L) continue; const a = b.p[i], c = b.p[j], dx = c.x - a.x, dy = c.y - a.y, d = hyp(dx, dy) || 1e-6, f = (d - L) / d * 0.5;
      a.x += dx * f; a.y += dy * f; c.x -= dx * f; c.y -= dy * f;
    }
    for (const q of b.p) if (BL.sightBlock(tileAt(M, q.x, q.y))) { q.x = q.ox; q.y = q.oy; } /* (K7-O) the sticks never pull a point into a wall */
    b.still = moved < 0.05 ? b.still + dt : 0;
  }
  // shove a body: every point gets (vx, vy) pixels a second, the nearest one more
  function shove(b, x, y, vx, vy, dt) {
    for (const q of b.p) { const d = hyp(q.x - x, q.y - y), w = 0.55 + 0.9 / (1 + d * 0.25); q.ox -= vx * dt * w; q.oy -= vy * dt * w; }
    b.still = 0;
  }
  BL.shove = shove;

  /* ---------- the run ---------- */
  BL.makeRun = function (L, o) {
    o = o || {};
    const M = BL.parse(L), rnd = BL.rng((o.seed || 1) * 7919 + L.n * 31);
    const R = { L, M, rnd, t: 0, over: null, events: [], tides: BL.TIDES, downs: 0, kills: 0, parries: 0, shots: 0, swings: 0,
      bell: { x: M.start.x, y: M.start.y, i: -1 }, rung: M.bells.map(() => false), bullets: [], drops: M.drops.map((d) => ({ ...d })),
      vests: M.vests.map((v) => ({ ...v, got: false })), open: false, downT: 0, flow: new Map(), ctl: {}, nextId: 1,
      corpses: [], smashed: 0, heavies: 0, stabs: 0, flicks: 0, dazed: 0, reeled: 0, furies: 0, slowT: 0, slowCD: 0, slowWhy: null, cools: 0, meter: 1, mine: false, myK: 0, mySlows: 0, lastKill: -9, lastRef: -9, chainN: 0, bestChain: 0 };
    R.foes = M.foes.map((f, i) => makeFoe(R, f, i));
    R.K = BL.bladeStats(o.blade); /* (K7-P) the blade you took from the Blade Rack */
    R.you = makeYou(M.start.x, M.start.y);
    if (o.slow === false) R.noSlow = true; /* (K7-O) slow-mo turned off in Settings */
    return R;
  };
  function makeYou(x, y) { return { x, y, a: 0, gun: null, gunWait: 0, swingT: 0, swingWait: 0, bA: 0, bA0: 0, bW: 0, bSpd: 0, swDir: 1, lunge: 0, lungeA: 0, heavy: 0, heavyWait: 0, heavyDir: 1, stab: 0, stabWait: 0, ext: 0, stabOut: false, held: 0, holding: false, pinned: false, ad: null, thrust: 0, roll: 0, rollWait: 0, rvx: 0, rvy: 0, vest: 0, down: false, walk: 0, body: makeBody(x, y, 0) }; }
  function makeFoe(R, f, i) {
    const D = BL.FOES[f.k];
    return { id: i, k: f.k, x: f.x, y: f.y, a: f.a, home: { x: f.x, y: f.y, a: f.a }, home0: { x: f.x, y: f.y, a: f.a }, hp: D.hp, down: false, state: 'idle', react: 0, aimT: 0, aimA: f.a,
      wait: 0.5 + R.rnd() * 0.5, burst: 0, ammo: D.gun ? 999 : 0, wind: 0, hookWait: 0, seen: null, lost: 0, look: 2 + R.rnd() * 3, walk: 0, hurtT: 0, cutT: 0, body: makeBody(f.x, f.y, f.a) };
  }
  const ev = (R, k, o) => R.events.push(Object.assign({ k }, o));

  // the way to a tile: steps out from it over the planks (a pirate walks downhill on it). Kept for a moment, then made again.
  function flowTo(R, x, y) {
    const M = R.M, S = T(), tx = cl(Math.floor(x / S), 0, M.w - 1), ty = cl(Math.floor(y / S), 0, M.h - 1), key = ty * M.w + tx;
    let f = R.flow.get(key); if (f) return f;
    f = new Int16Array(M.w * M.h).fill(-1); f[key] = 0; const q = [key];
    for (let h = 0; h < q.length; h++) { const c = q[h], cx = c % M.w, cy = (c - cx) / M.w; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= M.w || ny >= M.h) continue; const n = ny * M.w + nx; if (f[n] >= 0 || BL.walkBlock(M.t[n])) continue; f[n] = f[c] + 1; q.push(n); } }
    if (R.flow.size > 40) R.flow.clear();
    R.flow.set(key, f); return f;
  }
  BL.flowTo = flowTo;
  // which way to walk from (x, y) to get nearer along a flow (a unit vector, or null when there is no way)
  function downhill(R, f, x, y) {
    const M = R.M, S = T(), tx = Math.floor(x / S), ty = Math.floor(y / S), here = f[ty * M.w + tx];
    if (here < 0) return null; if (here === 0) return { x: 0, y: 0, at: true };
    let best = null, bv = here;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = tx + dx, ny = ty + dy; if (nx < 0 || ny < 0 || nx >= M.w || ny >= M.h) continue; const v = f[ny * M.w + nx];
      if (v < 0 || v >= bv) continue; if (dx && dy && (f[ty * M.w + nx] < 0 || f[ny * M.w + tx] < 0)) continue;
      bv = v; best = [dx, dy];
    }
    if (!best) return null;
    const gx = (tx + best[0]) * S + S / 2 - x, gy = (ty + best[1]) * S + S / 2 - y, d = hyp(gx, gy) || 1;
    return { x: gx / d, y: gy / d };
  }
  BL.downhill = downhill;

  /* ---------- one step ---------- */
  BL.step = function (R, dt) {
    if (R.over) return;
    R.t += dt;
    const Y = R.you;
    // (K7-O) a slow step is dt of game time but more real time; slow-mo is counted in real time
    const real = dt / BL.timeScale(R);
    if (R.slowT > 0 || R.slowCD > 0) { R.slowT = Math.max(0, R.slowT - real); R.slowCD = Math.max(0, R.slowCD - real); }
    // (K8-X) your own slow-mo, on the Meter Bar: the key turns it on and off; it drains while on and fills while off
    const MB = BL.METER;
    if (R.ctl && R.ctl.slow) { if (R.mine) { R.mine = false; ev(R, 'myslow', { on: false }); } else if (R.meter >= MB.start && !Y.down) { R.mine = true; R.mySlows++; ev(R, 'myslow', { on: true }); } else ev(R, 'myslow', { on: false, low: true }); }
    if (R.mine) { R.meter = Math.max(0, R.meter - MB.drain * real); if (R.meter <= 0 || Y.down) { R.mine = false; ev(R, 'myslow', { on: false, empty: R.meter <= 0 }); } }
    else R.meter = Math.min(1, R.meter + MB.fill * real);
    R.myK = R.mine ? Math.min(1, R.myK + real / MB.ease) : Math.max(0, R.myK - real / MB.ease);
    if (Y.down) { R.downT += dt; flop(R.M, Y.body, dt); }
    else stepYou(R, dt);
    for (const f of R.foes) stepFoe(R, f, dt);
    stepBullets(R, dt);
    for (const f of R.foes) if (f.down) flop(R.M, f.body, dt);
    if (!R.open && R.foes.every((f) => f.down)) { R.open = true; ev(R, 'open', { x: R.M.exit.x, y: R.M.exit.y }); }
    if (!Y.down && R.open && hyp(Y.x - R.M.exit.x, Y.y - R.M.exit.y) < 9) { R.over = 'win'; ev(R, 'win'); }
  };

  function stepYou(R, dt) {
    const Y = R.you, C = R.ctl, U = BL.YOU, K = R.K;
    Y.gunWait = Math.max(0, Y.gunWait - dt); Y.swingWait = Math.max(0, Y.swingWait - dt); Y.rollWait = Math.max(0, Y.rollWait - dt);
    if (C.ax != null) Y.a = Math.atan2(C.ay - Y.y, C.ax - Y.x);
    let mx = C.mx || 0, my = C.my || 0; const ml = hyp(mx, my); if (ml > 1) { mx /= ml; my /= ml; }
    if (C.roll && Y.roll <= 0 && Y.rollWait <= 0) { const d = ml > 0.1 ? [mx / Math.min(1, ml), my / Math.min(1, ml)] : [Math.cos(Y.a), Math.sin(Y.a)], n = hyp(d[0], d[1]) || 1; Y.rvx = d[0] / n; Y.rvy = d[1] / n; Y.roll = U.roll.time; Y.rollWait = U.roll.wait; ev(R, 'roll'); }
    if (Y.lunge > 0) { Y.lunge -= dt; slide(R.M, Y, Math.cos(Y.lungeA) * R.K.lunge.speed * dt, Math.sin(Y.lungeA) * R.K.lunge.speed * dt, U.r); }
    else if (Y.roll > 0) { Y.roll -= dt; slide(R.M, Y, Y.rvx * U.roll.speed * dt, Y.rvy * U.roll.speed * dt, U.r); }
    else { const sl = (Y.heavy > 0 ? BL.HEAVY.walk : 1) * (Y.held > 0 ? 1 - (1 - BL.EXTEND.walk) * Y.held : 1); /* (K8-W) slower with the point held out */ slide(R.M, Y, mx * U.speed * sl * dt, my * U.speed * sl * dt, U.r); if (ml > 0.1) Y.walk += dt * 14; }
    // (K7-Q) a big hit: the blade spins right round, fast. Anything it meets takes two hits. Then a long wait.
    Y.heavyWait = Math.max(0, Y.heavyWait - dt);
    if (Y.heavy > 0) { Y.heavy -= dt; if (Y.heavy <= 0) { Y.heavy = 0; Y.bW *= 0.2; } } /* (it stops sharp at the end, back under your control) */
    if (C.heavy && Y.heavyWait <= 0) {
      const err = wrap(Y.a - Y.bA); Y.heavyDir = Math.abs(Y.bW) > 4 ? Math.sign(Y.bW) : Math.abs(err) > 0.1 ? Math.sign(err) : (Y.swDir = -Y.swDir);
      Y.heavy = BL.HEAVY.time; Y.heavyWait = BL.HEAVY.wait; R.heavies++; ev(R, 'heavy', { x: Y.x, y: Y.y, a: Y.bA }); hearAll(R, Y.x, Y.y, 60);
    }
    // the cutlass (K7-O): a swing is a hard push; then the blade moves, cuts and hits walls
    Y.swingT = Math.max(0, Y.swingT - dt);
    if (C.swing && Y.swingWait <= 0) {
      const err = wrap(Y.a - Y.bA); let dir = Math.abs(err) > 0.25 ? Math.sign(err) : (Y.swDir = -Y.swDir);
      if (Math.abs(err) <= 0.25 && Math.abs(Y.bW) > 4) dir = Math.sign(Y.bW);
      if (K.lunge) { Y.lunge = K.lunge.time; Y.lungeA = Y.bA; ev(R, 'lunge', { x: Y.x, y: Y.y, a: Y.bA }); } /* (K7-P) the pike lunges */
      Y.bW = cl(Y.bW + dir * K.kick, -K.maxW, K.maxW); Y.swingT = K.live; Y.swingWait = K.wait; R.swings++; ev(R, 'swing', { x: Y.x, y: Y.y, a: Y.bA }); hearAll(R, Y.x, Y.y, 40);
    }
    // (K7-R) a stab, with spear-like blades: the point shoots out where the blade points and drops what it meets
    Y.stabWait = Math.max(0, Y.stabWait - dt);
    // (K7-T) or just thrust the mouse: the aim going out fast along the blade pushes the point out, no key needed
    const ad = C.ax != null ? hyp(C.ax - Y.x, C.ay - Y.y) : 0, TH = BL.THRUST;
    Y.thrust = Y.ad != null ? Math.max(0, (Y.thrust || 0) * Math.exp(-dt / TH.keep) + (ad - Y.ad)) : 0; Y.ad = ad;
    const flick = !!K.stab && Y.thrust > TH.push && Math.abs(wrap(Y.a - Y.bA)) < TH.line && !(Y.held > 0);
    // (K8-W) holding the stab key keeps a spear's point out (not while the big hit spins)
    Y.holding = !!C.hold && !!K.stab && !(Y.heavy > 0);
    if ((C.stab || flick) && K.stab && Y.stabWait <= 0 && !(Y.heavy > 0)) { Y.stab = K.stab.time; Y.stabWait = K.stab.wait; Y.thrust = 0; R.stabs++; if (flick && !C.stab) R.flicks++; ev(R, 'stab', { x: Y.x, y: Y.y, a: Y.bA, flick }); hearAll(R, Y.x, Y.y, 30); }
    blade(R, dt);
    // a gun
    if (C.fire && Y.gun && Y.gunWait <= 0) fireYou(R);
    // things on the floor
    for (const v of R.vests) if (!v.got && hyp(v.x - Y.x, v.y - Y.y) < BL.PICK) { v.got = true; Y.vest = BL.VEST; ev(R, 'vest', { x: v.x, y: v.y }); }
    let near = null, nd = BL.PICK;
    for (const d of R.drops) { const dd = hyp(d.x - Y.x, d.y - Y.y); if (dd < nd) { nd = dd; near = d; } }
    R.near = near;
    if (near && (!Y.gun || C.pick)) { const old = Y.gun; R.drops.splice(R.drops.indexOf(near), 1); Y.gun = { k: near.k, ammo: near.ammo }; if (old && C.pick) R.drops.push({ x: Y.x, y: Y.y, k: old.k, ammo: old.ammo }); ev(R, 'pick', { gun: near.k }); }
    for (let i = 0; i < R.M.bells.length; i++) if (!R.rung[i] && hyp(R.M.bells[i].x - Y.x, R.M.bells[i].y - Y.y) < 11) { R.rung[i] = true; R.bell = { x: R.M.bells[i].x, y: R.M.bells[i].y, i }; ev(R, 'bell', { x: R.M.bells[i].x, y: R.M.bells[i].y }); }
    holdBody(Y.body, Y.x, Y.y, Y.a, Y.walk, 0, Y.bA);
    // walking over a body that is down shoves it along
    for (const f of R.foes) if (f.down) for (const q of f.body.p) { const d = hyp(q.x - Y.x, q.y - Y.y); if (d < 5 && d > 0) { q.ox -= (q.x - Y.x) / d * 0.35; q.oy -= (q.y - Y.y) / d * 0.35; f.body.still = 0; } }
  }

  /* ---------- the blade (K7-O) ---------- */
  // how much quicker your blade moves while the world is slow (1 when it is not)
  const boost = (R) => 1 + (BL.SLOW.blade - 1) * (1 - BL.timeScale(R)) / (1 - BL.SLOW.k);
  // (K7-R) how long the blade is right now: longer while a spear stabs
  const LEN = (R) => R.K.len + (R.you.ext || 0);
  BL.bladeLen = LEN;
  // is the angle phi inside the sweep from a0 turning by dA?
  const swept = (phi, a0, dA) => { const u = wrap(phi - a0); return dA >= 0 ? u >= 0 && u <= dA : u <= 0 && u >= dA; };
  // how far a point is from the blade when it points at angle A
  function segDist(R, px, py, A) { const Y = R.you, K = R.K, ux = Math.cos(A), uy = Math.sin(A), t = cl((px - Y.x) * ux + (py - Y.y) * uy, K.grip, LEN(R)); return hyp(px - (Y.x + ux * t), py - (Y.y + uy * t)); }
  // do two lines (a to b, c to d) cross?
  function cross(ax, ay, bx, by, cx, cy, dx, dy) {
    const r1 = bx - ax, r2 = by - ay, s1 = dx - cx, s2 = dy - cy, den = r1 * s2 - r2 * s1; if (Math.abs(den) < 1e-9) return false;
    const t = ((cx - ax) * s2 - (cy - ay) * s1) / den, u = ((cx - ax) * r2 - (cy - ay) * r1) / den; return t >= 0 && t <= 1 && u >= 0 && u <= 1;
  }
  // is the blade (pointing at A) in a wall? (not right by your body, so standing at a wall does not lock it)
  // (K8-W) a held point is checked all along the blade, so a long pole can't poke through a thin wall
  const WALL_AT = (R) => { const L = LEN(R); if (!(R.you.held > 0)) return [9, 15, L]; const a = []; for (let t = 9; t < L; t += 3) a.push(t); a.push(L); return a; };
  const inWall = (R, A) => { const Y = R.you; for (const t of WALL_AT(R)) if (BL.sightBlock(tileAt(R.M, Y.x + Math.cos(A) * t, Y.y + Math.sin(A) * t))) return true; return false; };
  BL.bladeInWall = inWall;
  // (K7-P) break the crates and barrels the blade is in: they become planks. True when something broke.
  function smash(R, A) {
    const Y = R.you, M = R.M, S = T(); let hit = false;
    for (const t of [9, 15, LEN(R)]) { const x = Y.x + Math.cos(A) * t, y = Y.y + Math.sin(A) * t, k = tileAt(M, x, y); if (k !== 2 && k !== 3) continue;
      const tx = Math.floor(x / S), ty = Math.floor(y / S); M.t[ty * M.w + tx] = 0; hit = true; R.smashed++; ev(R, 'smash', { x: tx * S + S / 2, y: ty * S + S / 2, tile: k }); hearAll(R, x, y, 70); }
    if (hit) R.flow.clear();
    return hit;
  }

  // the blade follows your aim like a spring, stops at walls, and cuts pirates it meets fast enough
  function blade(R, dt) {
    const Y = R.you, K = R.K, m = boost(R), n = m > 1.6 ? 3 : m > 1.05 ? 2 : 1, h = dt * m / n;
    Y.bA0 = Y.bA;
    // (K7-R) a stab: the spear shoots out along where it points and comes back; a wall stops it
    if (Y.stab > 0) { Y.stab = Math.max(0, Y.stab - dt); const u = 1 - Y.stab / K.stab.time; Y.ext = Math.sin(Math.PI * u) * K.stab.reach; Y.stabOut = Y.stab > 0 && u < 0.6;
      if (Y.holding && u >= 0.5) { Y.stab = 0; Y.stabOut = false; Y.held = Math.max(Y.held, Math.sin(Math.PI * u)); } /* (K8-W) held at the top of the stab: the point stays out */ }
    else { Y.stabOut = false; Y.ext = 0; }
    // (K8-W) the point slides out while the key is held, and back in when it is let go; a wall pushes it back in, quietly
    if (Y.stab <= 0 && K.stab) {
      const EX = BL.EXTEND; Y.held = Y.holding ? Math.min(1, Y.held + dt / EX.out) : Math.max(0, Y.held - dt / EX.back);
      Y.ext = K.stab.reach * Y.held; let blk = false;
      while (Y.held > 0 && inWall(R, Y.bA)) { blk = true; Y.held = Math.max(0, Y.held - 0.1); Y.ext = K.stab.reach * Y.held; }
      if (blk && !Y.pinned && Y.holding) { const L = LEN(R); ev(R, 'clang', { x: Y.x + Math.cos(Y.bA) * (L + 1), y: Y.y + Math.sin(Y.bA) * (L + 1), wall: true }); }
      Y.pinned = blk;
    }
    if (Y.stabOut && K.reel) for (const d of R.drops) if (!d.reeled && segDist(R, d.x, d.y, Y.bA) < 6) { d.reeled = true; d.x = Y.x; d.y = Y.y; R.reeled++; ev(R, 'reel', { x: d.x, y: d.y, gun: d.k }); } /* (K7-S) the harpoon pulls a gun to you */
    if (Y.ext > 0 && inWall(R, Y.bA)) { const L = LEN(R); ev(R, 'clang', { x: Y.x + Math.cos(Y.bA) * (L - 2), y: Y.y + Math.sin(Y.bA) * (L - 2), wall: true }); Y.stab = 0; Y.ext = 0; Y.stabOut = false; }
    for (let i = 0; i < n; i++) {
      if (Y.heavy > 0) Y.bW = Y.heavyDir * Math.PI * 2 * BL.HEAVY.turns / BL.HEAVY.time; /* (K7-Q) a big hit spins the blade right round */
      else { const tk = Y.held > 0 ? 1 - (1 - BL.EXTEND.turn) * Y.held : 1; /* (K8-W) a pole held out turns slower */
        const acc = cl(K.spring * tk * tk * wrap(Y.a - Y.bA) - K.damp * tk * Y.bW, -K.pull * tk, K.pull * tk); /* (the spring and its damping both slow by tk, so it settles the same, just slower) */ Y.bW = cl(Y.bW + acc * h, -K.maxW * tk, K.maxW * tk); }
      const prev = Y.bA; Y.bA = wrap(Y.bA + Y.bW * h);
      if (K.smash && Math.abs(Y.bW) > K.smash && smash(R, Y.bA)) Y.bW *= 0.6; /* (K7-P) the anchor breaks crates and barrels */
      if (inWall(R, Y.bA) && !inWall(R, prev)) {
        if (Math.abs(Y.bW) > 8 && !(R.t - (Y.wallT || -9) < 0.12)) { Y.wallT = R.t; ev(R, 'clang', { x: Y.x + Math.cos(Y.bA) * (K.len - 2), y: Y.y + Math.sin(Y.bA) * (K.len - 2), wall: true }); }
        Y.bA = prev; Y.bW = -Y.bW * K.wall; Y.heavy = 0;
      }
    }
    const dA = wrap(Y.bA - Y.bA0); Y.bSpd = Math.abs(dA) / dt;
    for (const f of R.foes) {
      if (f.down) continue;
      const dx = f.x - Y.x, dy = f.y - Y.y, r = hyp(dx, dy);
      if (r > LEN(R) + BL.FOE_R || r + BL.FOE_R < K.grip) continue;
      if (!(segDist(R, f.x, f.y, Y.bA) < BL.FOE_R + 0.5 || swept(Math.atan2(dy, dx), Y.bA0, dA))) continue;
      if (Y.held > 0 && !BL.clear(R.M, Y.x, Y.y, f.x, f.y)) continue; /* (K8-W) a held point never reaches round a wall */
      const sp = Math.abs(dA) / dt * (Y.held > 0 ? LEN(R) : K.len); /* (the speed of the tip: the blade's swing, not just where it touches) */
      // too slow to cut: the blade just rests against them
      if (sp < K.cut && !(Y.lunge > 0) && !(Y.heavy > 0) && !Y.stabOut) { if (K.daze) daze(R, f); if (r > K.grip + 2) { Y.bA = Y.bA0; Y.bW *= -0.2; } continue; }
      if (f.cutT > 0) continue;
      f.cutT = K.rehit;
      const D = BL.FOES[f.k], from = Math.atan2(Y.y - f.y, Y.x - f.x), s = Math.sign(dA) || 1, tx = -Math.sin(Y.bA) * s, ty = Math.cos(Y.bA) * s;
      if (Y.lunge > 0) Y.lunge = 0; /* (a lunge stops at what it hits) */
      if (D.shield && !K.smash && Math.abs(wrap(from - f.a)) < D.shield) { ev(R, 'clang', { x: f.x, y: f.y }); shove(f.body, Y.x, Y.y, -Math.cos(from) * 60, -Math.sin(from) * 60, 1 / 60); f.hookWait = Math.max(f.hookWait, 0.25); alert(R, f); Y.bA = Y.bA0; Y.bW = -Y.bW * 0.4; Y.heavy = 0; continue; }
      if (Y.heavy > 0) { const H = BL.HEAVY; f.hp = Math.max(1, f.hp - (H.hits - 1)); hurt(R, f, tx * K.shove * H.shove, ty * K.shove * H.shove, 'heavy'); continue; } /* (K7-Q) a big hit counts twice and knocks them far */
      if (Y.stabOut && K.reel) { const cx = Math.cos(from), cy = Math.sin(from); hurt(R, f, cx * K.shove * 0.6, cy * K.shove * 0.6, 'cut'); if (!f.down) { slide(R.M, f, cx * K.reel, cy * K.reel, BL.FOE_R); R.reeled++; ev(R, 'reel', { x: f.x, y: f.y }); } continue; } /* (K7-S) the harpoon drags them in */
      hurt(R, f, tx * K.shove, ty * K.shove, 'cut');
      if (K.daze && !f.down) daze(R, f); /* (K7-S) the pin dazes what it does not drop */
    }
  }

  // a gang bullet that meets the blade bounces off it (half step s of 2, from x0, y0). A bullet that hits the flat always
  // bounces; one that meets a still blade point-on slips past. It bounces like off a moving wall, always away from you, and
  // bends a little toward a pirate if one is close to its line. Then it is yours.
  function bounce(R, b, x0, y0, s, dt) {
    const Y = R.you, K = R.K, dA = wrap(Y.bA - Y.bA0), As = Y.bA0 + dA * s / 2, Ae = Y.bA0 + dA * (s + 1) / 2;
    const rx = b.x - Y.x, ry = b.y - Y.y, r = hyp(rx, ry);
    if (r > LEN(R) + 6 && hyp(x0 - Y.x, y0 - Y.y) > LEN(R) + 6) return false;
    const ux = Math.cos(Ae), uy = Math.sin(Ae);
    const hit = cross(x0, y0, b.x, b.y, Y.x + ux * K.grip, Y.y + uy * K.grip, Y.x + ux * LEN(R), Y.y + uy * LEN(R)) ||
      (r >= K.grip - 1 && r <= LEN(R) + BL.BULLET.r && swept(Math.atan2(ry, rx), As, Ae - As)) || segDist(R, b.x, b.y, Ae) < BL.BULLET.r + 0.8 + K.wide;
    if (!hit) return false;
    const sp = hyp(b.vx, b.vy), nx = -uy, ny = ux, flat = Math.abs((b.vx * nx + b.vy * ny) / sp), at = cl(r, K.grip, LEN(R)), vs = (Ae - As) / (dt / 2) * at;
    if (flat < 0.35 && Math.abs(vs) < K.block) return false;
    // off a moving wall: mirror it against the blade as the blade sees it, then add the blade's motion back
    const bx = nx * vs * K.carry, by = ny * vs * K.carry; let qx = b.vx - bx, qy = b.vy - by; const dn = qx * nx + qy * ny; qx -= 2 * dn * nx; qy -= 2 * dn * ny; qx += bx; qy += by;
    let q = hyp(qx, qy) || 1; qx /= q; qy /= q;
    const out = qx * ux + qy * uy; if (out < 0) { qx -= 2 * out * ux; qy -= 2 * out * uy; } /* (never back toward you) */
    const cx = Y.x + ux * at, cy = Y.y + uy * at;
    let a = Math.atan2(qy, qx), best = K.assist;
    for (const f of R.foes) { if (f.down) continue; const fa = Math.atan2(f.y - cy, f.x - cx), off = Math.abs(wrap(fa - a)); if (off < best && BL.clear(R.M, cx, cy, f.x, f.y)) { best = off; a = fa; } }
    if (K.id === 'gaff') { const f = R.foes[b.from]; if (f && !f.down && BL.clear(R.M, cx, cy, f.x, f.y)) a = Math.atan2(f.y - cy, f.x - cx); } /* (K7-P) the gaff sends it home */
    const v = sp * BL.BULLET.back; b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; b.x = cx + Math.cos(a) * 2.5; b.y = cy + Math.sin(a) * 2.5;
    b.team = 0; b.life = Math.max(b.life, 260); b.parried = true;
    R.parries++; R.chainN = R.t - R.lastRef <= BL.SLOW.chainWin ? R.chainN + 1 : 1; R.lastRef = R.t; R.bestChain = Math.max(R.bestChain, R.chainN);
    if (R.chainN === BL.SLOW.chainN) cool(R, 'chain', BL.SLOW.chain);
    ev(R, 'parry', { x: cx, y: cy, a, chain: R.chainN });
    return true;
  }

  /* ---------- slow-mo (K7-O) ---------- */
  // something cool happened: the world slows for len real seconds (not again too soon, except for the last pirate)
  function cool(R, why, len) {
    if (R.noSlow) return;
    if (R.slowCD > 0 && R.slowT <= 0 && why !== 'last') return;
    const was = R.slowT > 0; R.slowT = Math.max(R.slowT, len); R.slowCD = R.slowT + BL.SLOW.cool; R.slowWhy = why; R.cools++;
    ev(R, 'slow', { why, fresh: !was });
  }
  BL.cool = cool;
  // how fast the world runs now: 1, or slower while it is slow (it eases back up at the end)
  BL.timeScale = function (R) {
    const S = BL.SLOW, auto = R.slowT > 0 ? 1 - (1 - S.k) * Math.min(1, R.slowT / S.ease) : 1;
    const mine = R.myK > 0 ? 1 - (1 - BL.METER.k) * R.myK : 1; /* (K8-X) your own slow-mo; the slower of the two wins */
    return Math.min(auto, mine);
  };

  function fireYou(R) {
    const Y = R.you, G = BL.GUNS[Y.gun.k];
    for (let i = 0; i < G.shots; i++) { const a = Y.a + (R.rnd() - 0.5) * 2 * G.spread; R.bullets.push({ x: Y.x + Math.cos(Y.a) * 6, y: Y.y + Math.sin(Y.a) * 6, vx: Math.cos(a) * G.speed, vy: Math.sin(a) * G.speed, team: 0, life: G.range, k: Y.gun.k, id: R.nextId++ }); }
    Y.gunWait = G.wait; Y.gun.ammo--; R.shots++; ev(R, 'shot', { x: Y.x, y: Y.y, a: Y.a, gun: Y.gun.k, you: true });
    hearAll(R, Y.x, Y.y, G.loud * BL.HEAR);
    if (Y.gun.ammo <= 0) { ev(R, 'empty', { gun: Y.gun.k }); Y.gun = null; }
  }

  // a pirate is hit (by a cut or a bullet)
  // (K7-S) daze a pirate (the Belaying Pin): not his shield side, and not again while he is dazed
  function daze(R, f) {
    const D = BL.FOES[f.k], Y = R.you; if (f.down || f.daze > 0) return;
    if (D.shield && Math.abs(wrap(Math.atan2(Y.y - f.y, Y.x - f.x) - f.a)) < D.shield) return;
    f.daze = R.K.daze; f.state = 'fight'; f.seen = { x: Y.x, y: Y.y }; f.lost = 0; f.aimT = 0; f.burst = 0; f.wind = 0; R.dazed++; ev(R, 'daze', { x: f.x, y: f.y, id: f.id });
  }
  function hurt(R, f, vx, vy, how) {
    f.hp--; f.hurtT = 0.15; shove(f.body, f.x, f.y, vx * 0.5, vy * 0.5, 1 / 60); alert(R, f);
    if (f.hp > 0) { ev(R, 'hurt', { x: f.x, y: f.y, how }); return; }
    f.down = true; f.body.down = true; R.kills++;
    shove(f.body, f.x, f.y, vx, vy, 1 / 60);
    const D = BL.FOES[f.k];
    if (D.gun) R.drops.push({ x: f.x + Math.cos(f.a) * 5, y: f.y + Math.sin(f.a) * 5, k: D.gun, ammo: BL.GUNS[D.gun].ammo });
    ev(R, 'kill', { x: f.x, y: f.y, who: f.k, how, a: Math.atan2(vy, vx) });
    hearAll(R, f.x, f.y, 60);
    // (K7-O) cool things: slow-mo
    if (R.foes.every((g) => g.down)) cool(R, 'last', BL.SLOW.last);
    else if (how === 'parry') cool(R, 'reflect', BL.SLOW.reflect);
    else if (how === 'heavy') cool(R, 'heavy', BL.SLOW.heavy);
    else if (R.t - R.lastKill < BL.SLOW.multiWin) cool(R, 'multi', BL.SLOW.multi);
    R.lastKill = R.t;
    R.meter = Math.min(1, R.meter + BL.METER.kill); /* (K8-X) a drop fills the Meter Bar */
    if (R.K.fury && (how === 'cut' || how === 'heavy') && R.you.heavyWait > 0) { R.you.heavyWait = 0; R.furies++; ev(R, 'fury', { x: R.you.x, y: R.you.y }); } /* (K7-S) the cleaver: big hit ready again */
  }
  // you are hit
  function hitYou(R, vx, vy, how) {
    const Y = R.you;
    if (Y.down || (Y.roll > 0 && BL.YOU.roll.time - Y.roll < BL.YOU.roll.safe)) return false;
    if (Y.vest > 0) { Y.vest--; ev(R, 'vestHit', { x: Y.x, y: Y.y }); shove(Y.body, Y.x, Y.y, vx * 0.3, vy * 0.3, 1 / 60); return true; }
    Y.down = true; Y.body.down = true; R.downs++; R.downT = 0; shove(Y.body, Y.x, Y.y, vx, vy, 1 / 60);
    if (Y.gun) { R.drops.push({ x: Y.x, y: Y.y, k: Y.gun.k, ammo: Y.gun.ammo }); Y.gun = null; }
    ev(R, 'down', { x: Y.x, y: Y.y, how, a: Math.atan2(vy, vx) });
    return true;
  }

  // a noise: pirates near enough turn to look
  function hearAll(R, x, y, r) { for (const f of R.foes) if (!f.down && f.state !== 'fight' && hyp(f.x - x, f.y - y) < r) { f.state = 'look'; f.seen = { x, y }; f.lost = 0; } }
  function alert(R, f) { if (f.state !== 'fight') { f.state = 'fight'; f.react = Math.min(f.react || 0.25, 0.25); } f.seen = { x: R.you.x, y: R.you.y }; f.lost = 0; }

  // can this pirate see you?
  function sees(R, f) {
    const Y = R.you, D = BL.FOES[f.k]; if (Y.down) return false;
    const d = hyp(Y.x - f.x, Y.y - f.y); if (d > D.see) return false;
    if (d > 22 && Math.abs(wrap(Math.atan2(Y.y - f.y, Y.x - f.x) - f.a)) > D.cone && f.state !== 'fight') return false;
    return BL.clear(R.M, f.x, f.y, Y.x, Y.y);
  }
  BL.sees = sees;

  function stepFoe(R, f, dt) {
    if (f.down) return;
    const D = BL.FOES[f.k], Y = R.you, see = sees(R, f), d = hyp(Y.x - f.x, Y.y - f.y);
    f.hurtT = Math.max(0, f.hurtT - dt); f.cutT = Math.max(0, f.cutT - dt); f.hookWait = Math.max(0, f.hookWait - dt); f.wait = Math.max(0, f.wait - dt);
    // (K7-S) dazed (the Belaying Pin): he reels on the spot, no shooting, no hook, then fights on
    if (f.daze > 0) { f.daze -= dt; f.aimT = 0; f.burst = 0; f.wind = 0; f.a = wrap(f.a + dt * 3); holdBody(f.body, f.x, f.y, f.a, f.walk, 0); return; }
    let mvx = 0, mvy = 0, turnTo = null;
    if (see) {
      if (f.state !== 'fight' && f.state !== 'notice') { f.state = 'notice'; f.react = D.react[0] + R.rnd() * (D.react[1] - D.react[0]); ev(R, 'notice', { x: f.x, y: f.y, id: f.id }); }
      f.seen = { x: Y.x, y: Y.y }; f.lost = 0;
    } else if (f.state === 'fight' || f.state === 'notice') { f.lost += dt; if (f.lost > BL.FORGET) { f.state = 'look'; } }
    if (f.state === 'notice') { turnTo = Math.atan2(Y.y - f.y, Y.x - f.x); f.react -= dt; if (f.react <= 0) f.state = 'fight'; }
    else if (f.state === 'idle') { f.look -= dt; if (f.look <= 0) { f.look = 2.5 + R.rnd() * 3; f.tgtA = f.home.a + (R.rnd() - 0.5) * 1.6; } if (f.tgtA != null) turnTo = f.tgtA; }
    else if (f.state === 'look') {
      // go and look where the noise was, or where you were last seen; then give up and stand
      const fl = f.seen && flowTo(R, f.seen.x, f.seen.y), w = fl && downhill(R, fl, f.x, f.y);
      if (!w || w.at) { f.lost += dt; turnTo = f.a + dt * 2; if (f.lost > BL.FORGET + 2) { f.state = 'idle'; f.home = { x: f.x, y: f.y, a: f.a }; } }
      else { mvx = w.x; mvy = w.y; turnTo = Math.atan2(w.y, w.x); }
    } else if (f.state === 'fight') {
      const melee = !D.gun;
      if (see) {
        turnTo = Math.atan2(Y.y - f.y, Y.x - f.x);
        if (melee) {
          if (d > D.hook.reach - 2 && f.wind <= 0) { const w = straightOr(R, f, Y.x, Y.y); if (w) { mvx = w.x; mvy = w.y; } }
          if (d < D.hook.reach + 6 && f.wind <= 0 && f.hookWait <= 0) { f.wind = D.hook.wind; ev(R, 'wind', { x: f.x, y: f.y, id: f.id }); }
        } else {
          if (d > D.keep + 25) { const w = straightOr(R, f, Y.x, Y.y); if (w) { mvx = w.x * 0.8; mvy = w.y * 0.8; } }
          else if (d < D.keep - 25) { mvx = -Math.cos(turnTo) * 0.6; mvy = -Math.sin(turnTo) * 0.6; }
          shoot(R, f, D, dt, d);
        }
      } else {
        f.aimT = 0;
        const fl = f.seen && flowTo(R, f.seen.x, f.seen.y), w = fl && downhill(R, fl, f.x, f.y);
        if (w && !w.at) { mvx = w.x; mvy = w.y; turnTo = Math.atan2(w.y, w.x); } else { f.state = 'look'; f.lost = 0; }
      }
      if (melee && f.wind > 0) {
        f.wind -= dt; mvx *= 0.2; mvy *= 0.2;
        if (f.wind <= 0) { f.hookWait = D.hook.wait; ev(R, 'hook', { x: f.x, y: f.y, a: f.a }); if (d < D.hook.reach + BL.YOU.r && Math.abs(wrap(Math.atan2(Y.y - f.y, Y.x - f.x) - f.a)) < 1.2) hitYou(R, Math.cos(f.a) * 120, Math.sin(f.a) * 120, f.k); }
      }
    }
    if (f.state !== 'fight' || D.gun == null) f.aimT = f.state === 'fight' ? f.aimT : 0;
    if (turnTo != null) { const da = wrap(turnTo - f.a), rate = (f.state === 'fight' ? (BL.FOES[f.k].turn || 9) : 4) * dt; f.a += cl(da, -rate, rate); }
    const sp = D.speed * (f.hurtT > 0 ? 0.3 : 1) * (f.aimT > 0 ? 0.35 : 1);
    if (mvx || mvy) { slide(R.M, f, mvx * sp * dt, mvy * sp * dt, BL.FOE_R); f.walk += dt * 12; }
    // pirates don't stand in each other
    for (const g of R.foes) if (g !== f && !g.down) { const dx = f.x - g.x, dy = f.y - g.y, dd = hyp(dx, dy); if (dd < BL.FOE_R * 2 && dd > 0) slide(R.M, f, dx / dd * 0.4, dy / dd * 0.4, BL.FOE_R); }
    holdBody(f.body, f.x, f.y, f.a, f.walk, f.wind > 0 ? 0.2 : f.hookWait > (D.hook ? D.hook.wait - 0.15 : 0) && D.hook ? 1 : 0);
  }
  // straight at a point when nothing is in the way, otherwise along the planks
  function straightOr(R, f, x, y) {
    if (BL.walkClear(R.M, f.x, f.y, x, y, BL.FOE_R)) { const d = hyp(x - f.x, y - f.y) || 1; return { x: (x - f.x) / d, y: (y - f.y) / d }; }
    const w = downhill(R, flowTo(R, x, y), f.x, f.y); return w && !w.at ? w : null;
  }
  // a gunner: aims for a moment (its sight line shows), then fires; the Rattler fires a long burst
  function shoot(R, f, D, dt, d) {
    const G = BL.GUNS[D.gun], Y = R.you;
    // their aim follows you a little late
    const want = Math.atan2(Y.y - f.y, Y.x - f.x), da = wrap(want - f.aimA); f.aimA += cl(da, -4 * dt, 4 * dt);
    if (f.burst > 0) {
      if (f.wait <= 0) { fireFoe(R, f, G, D, d); f.burst--; f.wait = G.wait; if (f.burst <= 0) { f.wait = D.reload; f.aimT = 0; } }
      return;
    }
    if (f.wait > 0) return;
    if (d > G.range * 0.95) { f.aimT = 0; return; }
    f.aimT += dt;
    if (f.aimT >= D.aim) { f.aimT = 0; if (D.burst) { f.burst = D.burst; f.wait = 0; } else { fireFoe(R, f, G, D, d); f.wait = D.reload; } }
  }
  function fireFoe(R, f, G, D, d) {
    const err = D.miss * (1 + d / 80) * (R.you.roll > 0 ? 1.6 : 1);
    for (let i = 0; i < G.shots; i++) {
      const a = f.aimA + (R.rnd() - 0.5) * 2 * (err + G.spread);
      R.bullets.push({ x: f.x + Math.cos(f.aimA) * 6, y: f.y + Math.sin(f.aimA) * 6, vx: Math.cos(a) * G.speed, vy: Math.sin(a) * G.speed, team: 1, life: G.range, k: D.gun, id: R.nextId++, from: f.id });
    }
    ev(R, 'shot', { x: f.x, y: f.y, a: f.aimA, gun: D.gun, id: f.id });
  }

  function stepBullets(R, dt) {
    const Y = R.you;
    for (let i = R.bullets.length - 1; i >= 0; i--) {
      const b = R.bullets[i]; let gone = false;
      for (let s = 0; s < 2 && !gone; s++) {
        const x0 = b.x, y0 = b.y;
        b.x += b.vx * dt / 2; b.y += b.vy * dt / 2; b.life -= hyp(b.vx, b.vy) * dt / 2;
        if (b.life <= 0) { gone = true; break; }
        if (BL.sightBlock(tileAt(R.M, b.x, b.y))) { gone = true; ev(R, 'spark', { x: b.x - b.vx * dt / 2, y: b.y - b.vy * dt / 2 }); break; }
        if (b.team === 1 && !Y.down && bounce(R, b, x0, y0, s, dt)) continue;
        const G = BL.GUNS[b.k];
        if (b.team === 1) { if (!Y.down && hyp(b.x - Y.x, b.y - Y.y) < BL.YOU.r + BL.BULLET.r && hitYou(R, b.vx / hyp(b.vx, b.vy) * G.kick, b.vy / hyp(b.vx, b.vy) * G.kick, 'shot')) gone = true; }
        else for (const f of R.foes) {
          if (f.down || hyp(b.x - f.x, b.y - f.y) >= BL.FOE_R + BL.BULLET.r) continue;
          const D = BL.FOES[f.k], from = Math.atan2(-b.vy, -b.vx);
          if (D.shield && Math.abs(wrap(from - f.a)) < D.shield) { ev(R, 'clang', { x: b.x, y: b.y }); alert(R, f); gone = true; break; }
          const n = hyp(b.vx, b.vy); hurt(R, f, b.vx / n * G.kick, b.vy / n * G.kick, b.parried ? 'parry' : 'shot'); gone = true; break;
        }
      }
      if (gone) R.bullets.splice(i, 1);
    }
  }

  // after you go down: back at the last bell with a tide less (pirates you dropped stay down), or the run is lost
  BL.again = function (R) {
    if (!R.you.down) return;
    R.tides--;
    if (R.tides <= 0) { R.over = 'lose'; ev(R, 'lose'); return; }
    R.you = makeYou(R.bell.x, R.bell.y);
    R.bullets = [];
    for (const f of R.foes) if (!f.down) Object.assign(f, makeFoe(R, { k: f.k, x: f.home0.x, y: f.home0.y, a: f.home0.a }, f.id));
    ev(R, 'again', { x: R.bell.x, y: R.bell.y });
  };

  // what a finished run pays, and what is shown on its card
  BL.result = function (R) {
    const won = R.over === 'win', par = won && R.t <= R.L.par;
    return { won, time: R.t, tides: won ? R.tides : 0, par, kills: R.kills, parries: R.parries, pay: won ? BL.PAY.level + BL.PAY.tide * (R.tides - 1) + (par ? BL.PAY.par : 0) : 0 };
  };

  /* ---------- the save ---------- */
  // { won: { [n]: { best, tides } }, coins, runs, opts: { blood, slow, sound, music, shake } } (slow: K7-O; an older save gets it On)
  BL.makeProgress = function (save) {
    const fresh = () => ({ won: {}, coins: 0, runs: 0, owned: ['cutlass'], blade: 'cutlass', opts: { blood: true, slow: true, sound: true, music: true, shake: true } });
    const ok = (d) => { const f = fresh(); if (!d || typeof d !== 'object') return f; const out = { won: {}, coins: Math.max(0, Math.floor(Number(d.coins) || 0)), runs: Math.max(0, Math.floor(Number(d.runs) || 0)), opts: Object.assign({}, f.opts) };
      if (d.won && typeof d.won === 'object') for (const L of BL.LEVELS) { const w = d.won[L.n]; if (w && typeof w === 'object' && Number.isFinite(w.best) && w.best > 0) out.won[L.n] = { best: w.best, tides: cl(Math.floor(Number(w.tides) || 1), 1, BL.TIDES) }; }
      if (d.opts && typeof d.opts === 'object') for (const k of Object.keys(f.opts)) if (typeof d.opts[k] === 'boolean') out.opts[k] = d.opts[k];
      /* (K7-P) blades you own and the one you take; an older save has the cutlass */
      out.owned = ['cutlass'].concat(BL.BLADE_IDS.filter((id) => id !== 'cutlass' && Array.isArray(d.owned) && d.owned.includes(id)));
      out.blade = out.owned.includes(d.blade) ? d.blade : 'cutlass';
      return out; };
    let D = ok(save.get('bl', null));
    const put = () => save.set('bl', D);
    return {
      data: () => D,
      won: (n) => !!D.won[n],
      cleared: () => BL.LEVELS.filter((L) => D.won[L.n]).length,
      open: (n) => n === 1 || !!D.won[n - 1] || !!D.won[n],
      next: () => { const L = BL.LEVELS.find((x) => !D.won[x.n]); return L ? L.n : BL.LEVELS.length; },
      record(n, res) { D.runs++; if (res.won) { const w = D.won[n]; D.won[n] = { best: w ? Math.min(w.best, res.time) : res.time, tides: Math.max(w ? w.tides : 1, res.tides) }; D.coins += res.pay; } put(); },
      opt(k, v) { D.opts[k] = !!v; put(); },
      // (K7-P) the Blade Rack: buy a blade once (it is taken at once), and pick which one you take
      owns: (id) => D.owned.includes(id),
      buy(id) { const B = BL.BLADES[id]; if (!B || D.owned.includes(id) || D.coins < B.price) return false; D.coins -= B.price; D.owned.push(id); D.blade = id; put(); return true; },
      take(id) { if (!D.owned.includes(id)) return false; D.blade = id; put(); return true; },
    };
  };

  /* ---------- a simple player, for the checks ---------- */
  // walks at the nearest pirate, swings at bullets and at pirates in reach, fires a gun it picked up. Not clever; it shows a
  // level can be won and that a run always ends.
  BL.drive = function (R) {
    const Y = R.you, C = R.ctl = {};
    if (Y.down) return;
    let tgt = null, td = 1e9;
    for (const f of R.foes) if (!f.down) { const d = hyp(f.x - Y.x, f.y - Y.y); if (d < td) { td = d; tgt = f; } }
    const goal = tgt || (R.open ? R.M.exit : null);
    let threat = null, th = 34;
    for (const b of R.bullets) if (b.team === 1) { const d = hyp(b.x - Y.x, b.y - Y.y), toward = (Y.x - b.x) * b.vx + (Y.y - b.y) * b.vy > 0; if (toward && d < th) { th = d; threat = b; } }
    // a bullet coming: wave the blade to and fro across its line (as you would with the mouse)
    if (threat) { const ta = Math.atan2(threat.y - Y.y, threat.x - Y.x) + (Math.floor(R.t * 10) % 2 ? 0.9 : -0.9); C.ax = Y.x + Math.cos(ta) * 30; C.ay = Y.y + Math.sin(ta) * 30; }
    else if (tgt) { C.ax = tgt.x; C.ay = tgt.y; } else if (goal) { C.ax = goal.x; C.ay = goal.y; }
    if (R.K.stab && tgt && td < R.K.len + R.K.stab.reach + BL.FOE_R && Math.abs(wrap(Math.atan2(tgt.y - Y.y, tgt.x - Y.x) - Y.bA)) < 0.25 && !(BL.FOES[tgt.k].shield && Math.abs(wrap(Math.atan2(Y.y - tgt.y, Y.x - tgt.x) - tgt.a)) < BL.FOES[tgt.k].shield)) C.stab = true; /* (K7-R) a spear stabs what is in front */
    if (tgt && td < R.K.len + BL.FOE_R + 2) C.swing = true;
    if (tgt && td < R.K.len + BL.FOE_R && tgt.hp > 1 && !threat && !(tgt.burst > 0) && !(tgt.aimT > 0)) C.heavy = true; /* (K7-Q) a big hit for a tough one */
    if (tgt && Y.gun && td < 140 && BL.clear(R.M, Y.x, Y.y, tgt.x, tgt.y)) C.fire = true;
    if (goal) {
      const fl = flowTo(R, goal.x, goal.y), w = BL.walkClear(R.M, Y.x, Y.y, goal.x, goal.y, BL.YOU.r) && td > 14 ? { x: (goal.x - Y.x) / (hyp(goal.x - Y.x, goal.y - Y.y) || 1), y: (goal.y - Y.y) / (hyp(goal.x - Y.x, goal.y - Y.y) || 1) } : downhill(R, fl, Y.x, Y.y);
      if (w && !w.at && !(tgt && td < 12)) { C.mx = w.x; C.my = w.y; }
      if (!w && goal === R.M.exit) { C.mx = goal.x - Y.x; C.my = goal.y - Y.y; }
    }
    // a Hatchman with his door toward you: circle round him instead of swinging at the door
    if (tgt && tgt.k === 'hatch' && td < 60) {
      const from = Math.atan2(Y.y - tgt.y, Y.x - tgt.x), off = wrap(from - tgt.a);
      if (Math.abs(off) < BL.FOES.hatch.shield + 0.25) {
        const s = off >= 0 ? 1 : -1, ta = from + s * 1.2, px = tgt.x + Math.cos(ta) * 22 - Y.x, py = tgt.y + Math.sin(ta) * 22 - Y.y, n = hyp(px, py) || 1;
        C.mx = px / n; C.my = py / n; if (!threat) C.swing = false;
        if (td < 20 && tgt.wind > 0) C.roll = true;
      }
    }
  };
  // play a level out with BL.drive. Returns { over, ticks, R }. max: seconds before giving up (a check, not a rule)
  BL.playOut = function (L, seed, max) {
    const R = BL.makeRun(L, { seed }), dt = BL.DT, lim = Math.round((max || 600) / dt);
    let i = 0;
    for (; i < lim && !R.over; i++) { BL.drive(R); BL.step(R, dt); R.events.length = 0; if (R.you.down && R.downT > 1) BL.again(R); }
    return { over: R.over, ticks: i, R };
  };
})(globalThis);
