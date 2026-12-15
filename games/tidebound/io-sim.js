/* Tidebound - Open Sea (K5-Y): the rules of the .io-style mode. No DOM, no drawing, and nothing random but the seed: the same
   seed and the same steering give the same sea. Numbers are in io-data.js. IO.make -> a sea, IO.step moves it on. You steer
   your ship by setting me.want (an angle or null), me.go (0 to 1), me.fireL, me.fireR and me.dashOn before each step. */
(function (root) {
  'use strict';
  const TB = root.TB, IO = TB.IO, TAU = Math.PI * 2;
  const hyp = (x, y) => Math.sqrt(x * x + y * y), lerp = (p, k) => p[0] + (p[1] - p[0]) * k;
  const turnTo = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; return d; };
  const pickW = (R, list) => { let n = 0; for (const e of list) n += e[1]; let r = R() * n; for (const e of list) if ((r -= e[1]) < 0) return e[0]; return list[list.length - 1][0]; };
  IO.turnTo = turnTo;

  /* ---------- ships ---------- */
  IO.classAt = (lv) => { let c = 0; IO.CLASSES.forEach((k, i) => { if (lv >= k.at) c = i; }); return c; };
  // everything a ship's class and upgrades make it (the hull keeps its share when it changes)
  function refit(s) {
    const c = IO.CLASSES[s.cls = IO.classAt(s.level)], U = IO.UPGRADES, u = s.up, share = s.max ? s.hull / s.max : 1;
    s.len = c.len; s.beam = c.beam;
    s.max = Math.round(c.hull * (1 + U.hull.per * u.hull)); s.hull = s.max * share;
    s.guns = c.guns + u.cannon * U.cannon.per;
    s.dmg = IO.GUN.dmg * (1 + U.shot.per * u.shot);
    s.reloadT = IO.GUN.reload * (1 - U.reload.per * u.reload);
    s.range = (IO.GUN.range + c.len * 0.4) * (1 + U.range.per * u.range);
    s.speed = c.speed * (1 + U.sails.per * u.sails);
    s.turn = c.turn * (1 + U.rudder.per * u.rudder);
    s.ramK = 1 + U.ram.per * u.ram;
    s.mend = IO.MEND.share * (1 + U.repair.per * u.repair);
    s.pull = (IO.LOOT.pull + c.len * 0.4) * (1 + U.hooks.per * u.hooks);
    s.mass = c.len * c.len;
  }
  IO._refit = refit;
  // how strong a ship is, for a captain deciding whether to fight it (its hull, and what it fires a second)
  IO.power = (s) => Math.sqrt(Math.max(1, s.hull) * s.max * 0.5 + s.max) * Math.sqrt(s.guns * s.dmg / s.reloadT);
  function makeShip(M, o) {
    const s = { id: M.nextId++, name: o.name, human: !!o.human, color: o.color, x: 0, y: 0, a: 0, v: 0, kx: 0, ky: 0, want: null, go: 0, fireL: false, fireR: false, dashOn: false,
      level: 1, xp: 0, gold: 0, points: 0, offer: null, up: {}, hull: 1, max: 0, rl: 0, rr: 0, dash: IO.SAIL.dash.full, dashing: false, tired: false, safe: IO.SAFE, quiet: 99, hitT: 0, hitBy: {},
      ramT: {}, isleT: 0, sunk: 0, rams: 0, alive: true, backT: 0, ai: null };
    for (const k of IO.UP_LIST) s.up[k] = 0;
    refit(s); s.hull = s.max;
    return s;
  }
  // the three on offer for a level (of those that aren't full)
  function makeOffer(M, s) {
    const left = IO.UP_LIST.filter((k) => s.up[k] < IO.UPGRADES[k].max), out = [];
    while (out.length < 3 && left.length) out.push(left.splice(Math.floor(M.R() * left.length), 1)[0]);
    s.offer = out.length ? out : null;
    if (!s.offer) s.points = 0;
  }
  IO.choose = function (M, s, i) {
    const k = s.offer && s.offer[i];
    if (!k || !(s.points > 0) || !s.alive) return false;
    s.up[k]++; s.points--; s.offer = null;
    refit(s);
    if (s.points > 0) makeOffer(M, s);
    M.events.push({ type: 'upgrade', id: s.id, k, n: s.up[k] });
    return true;
  };
  function earn(M, s, n) {
    s.gold += n; s.xp += n;
    while (s.level < IO.LEVEL.max && s.xp >= IO.need(s.level)) {
      s.xp -= IO.need(s.level); s.level++; s.points++;
      const was = s.cls; refit(s); s.hull = Math.min(s.max, s.hull + s.max * IO.LEVEL.heal);
      if (!s.offer) makeOffer(M, s);
      M.events.push({ type: 'level', id: s.id, level: s.level, x: s.x, y: s.y });
      if (s.cls !== was) M.events.push({ type: 'class', id: s.id, cls: s.cls, x: s.x, y: s.y });
    }
  }
  IO.earn = earn;
  IO.goldFor = (lv) => { let n = 0; for (let i = 1; i < lv; i++) n += IO.need(i); return n; };
  // open water, at least `clear` from every ship (and `far` from you)
  function spot(M, clear, far) {
    const S = IO.SEA;
    let best = null, bd = -Infinity;
    for (let k = 0; k < 60; k++) {
      const x = 420 + M.R() * (S.w - 840), y = 420 + M.R() * (S.h - 840);
      if (M.isles.some((i) => hyp(i.x - x, i.y - y) < i.r + 90)) continue;
      let d = Infinity; for (const q of M.ships) if (q.alive) d = Math.min(d, hyp(q.x - x, q.y - y) - (q.human ? far - clear : 0));
      if (d >= clear) return [x, y];
      if (d > bd) { bd = d; best = [x, y]; }
    }
    return best || [S.w / 2, S.h / 2];
  }
  // a ship (again) at the start of its life; a bot's has its upgrades chosen already
  function launch(M, s, level) {
    level = Math.min(IO.LEVEL.max, level);
    for (const k of IO.UP_LIST) s.up[k] = 0;
    Object.assign(s, { level, xp: 0, gold: IO.goldFor(level), points: 0, offer: null, rl: 0, rr: 0, dash: IO.SAIL.dash.full, dashing: false, tired: false, safe: IO.SAFE, quiet: 99, hitBy: {}, ramT: {}, kx: 0, ky: 0, v: 0, max: 0, sunk: 0, rams: 0, alive: false });
    refit(s);
    const at = spot(M, 260, 760);
    s.alive = true;
    if (s.ai) { const n = M.events.length; for (let i = 1; i < level; i++) { s.points = 1; makeOffer(M, s); if (s.offer) IO.choose(M, s, botPick(M, s)); } s.points = 0; s.offer = null; M.events.length = n; Object.assign(s.ai, { mode: 'loot', target: 0, angry: 0, goal: null, from: 0, rest: 0 }); }
    s.hull = s.max;
    s.x = at[0]; s.y = at[1]; s.a = M.R() * TAU; s.want = s.a;
  }
  function newBrain(M) {
    const R = M.R, A = IO.AI, skill = R();
    return { skill, kind: pickW(R, Object.entries(A.kinds)), react: lerp(A.react, skill), aim: lerp(A.aim, skill), think: lerp(A.think, skill), see: lerp(A.see, skill), flee: lerp(A.flee, R()),
      mode: 'loot', target: 0, from: 0, angry: 0, seen: 0, since: 0, thinkT: R() * 0.5, goal: null, side: R() < 0.5 ? 1 : -1, rest: 0, stuck: 0, freeT: 0, homeT: 0, px: 0, py: 0, pt: 0, angle: 0.7 };
  }
  function newBot(M, i) {
    const N = IO.NAMES, R = M.R;
    let name; do { name = N.a[Math.floor(R() * N.a.length)] + ' ' + N.b[Math.floor(R() * N.b.length)]; } while (M.ships.some((q) => q.name === name));
    const s = makeShip(M, { name, color: 1 + (i % (IO.COLORS.length - 1)) });
    s.ai = newBrain(M);
    return s;
  }
  const startLevel = (M) => pickW(M.R, IO.BOTS.levels) + Math.floor(M.R() * (1 + Math.min(IO.BOTS.lateMax, M.t / IO.BOTS.late)));

  /* ---------- the sea ---------- */
  // o: seed, name, bots (how many), bot: true = a bot sails your ship (the tests)
  IO.make = function (o) {
    o = o || {};
    const S = IO.SEA, M = { R: TB.rng(o.seed == null ? 1 : o.seed), t: 0, w: S.w, h: S.h, ships: [], isles: [], loot: [], shots: [], events: [], nextId: 1, me: null, over: null, lootT: 0, crownT: 0, rank: 0, board: [], boardT: 0 };
    for (let k = 0; k < 900 && M.isles.length < S.islands; k++) {
      const r = S.r[0] + M.R() * (S.r[1] - S.r[0]), x = 220 + M.R() * (S.w - 440), y = 220 + M.R() * (S.h - 440);
      if (M.isles.every((i) => hyp(i.x - x, i.y - y) > i.r + r + S.gap)) M.isles.push({ x, y, r, seed: Math.floor(M.R() * 1e6) });
    }
    for (let i = 0; i < IO.LOOT.count * 0.85; i++) dropSea(M);
    const me = M.me = makeShip(M, { name: o.name || 'You', human: true, color: 0 });
    if (o.bot) me.ai = newBrain(M);
    M.ships.push(me);
    launch(M, me, 1);
    for (let i = 0; i < (o.bots == null ? IO.BOTS.count : o.bots); i++) { const s = newBot(M, i); M.ships.push(s); launch(M, s, startLevel(M)); s.safe = 0; }
    M.byId = new Map(M.ships.map((s) => [s.id, s]));
    M.events.length = 0;
    rankAll(M);
    return M;
  };
  function dropSea(M) {
    const K = IO.LOOT.kinds, S = IO.SEA;
    for (let k = 0; k < 12; k++) {
      const x = S.shore + M.R() * (S.w - 2 * S.shore), y = S.shore + M.R() * (S.h - 2 * S.shore);
      if (M.isles.some((i) => hyp(i.x - x, i.y - y) < i.r + 26)) continue;
      M.loot.push({ id: M.nextId++, kind: pickW(M.R, Object.entries(K).map(([id, v]) => [id, v.w])), x, y, vx: 0, vy: 0, life: Infinity });
      return;
    }
  }
  function rankAll(M) {
    M.board = M.ships.filter((s) => s.alive).sort((a, b) => b.gold - a.gold || a.id - b.id);
    M.rank = M.me.alive ? M.board.indexOf(M.me) + 1 : 0;
  }

  /* ---------- hurting and sinking ---------- */
  // a captain needs a moment before acting on something new (a ship to hunt, or run from, or one that has just shot at it)
  const notice = (M, s) => { s.ai.seen = Math.max(s.ai.seen, M.t + s.ai.react); };
  function hurt(M, s, n, by, how) {
    if (!s.alive || s.safe > 0 || !(n > 0)) return;
    s.hull -= n; s.quiet = 0; s.hitT = 0.18;
    if (by) { s.hitBy[by.id] = M.t; if (s.ai && by.id !== s.ai.target && (!s.ai.target || M.R() < 0.4)) { if (s.ai.angry !== by.id) notice(M, s); s.ai.angry = by.id; s.ai.thinkT = Math.min(s.ai.thinkT, s.ai.react); } }
    M.events.push({ type: 'hurt', id: s.id, by: by ? by.id : 0, n, how, x: s.x, y: s.y });
    if (s.hull <= 0) sink(M, s, by, how);
  }
  function sink(M, s, by, how) {
    const K = IO.SINK;
    rankAll(M);
    const rank = M.board.indexOf(s) + 1, bounty = Math.round(K.base + s.gold * K.share);
    s.alive = false; s.hull = 0; s.dashing = false;
    M.events.push({ type: 'sunk', id: s.id, by: by ? by.id : 0, how, x: s.x, y: s.y, len: s.len, bounty, level: s.level });
    if (by && by.alive) { by.sunk++; if (how === 'ram') by.rams++; earn(M, by, bounty); }
    for (const id of Object.keys(s.hitBy)) { const q = M.byId.get(+id); if (q && q !== by && q.alive && M.t - s.hitBy[id] < 10) { earn(M, q, K.assist); M.events.push({ type: 'assist', id: q.id, gold: K.assist, x: s.x, y: s.y }); } }
    // what it carried floats up where it went down
    let left = Math.round(K.base + s.gold * K.wreck), n = 0;
    while (left > 0 && n++ < K.wreckMax) {
      const kind = left > K.wreckMax * 2 && n % 2 ? 'chest' : left >= 4 && n % 3 ? 'crate' : 'barrel', a = M.R() * TAU, v = 30 + M.R() * 90;
      M.loot.push({ id: M.nextId++, kind, x: s.x, y: s.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: IO.LOOT.life * (0.8 + M.R() * 0.4) });
      left -= IO.LOOT.kinds[kind].gold;
    }
    if (s.human) M.over = { by: by ? by.name : '', byId: by ? by.id : 0, byLevel: by ? by.level : 0, how, rank, t: M.t };
    else s.backT = IO.BOTS.respawn[0] + M.R() * (IO.BOTS.respawn[1] - IO.BOTS.respawn[0]);
  }
  IO._hurt = hurt;

  /* ---------- cannons ---------- */
  // Who a broadside on this side (-1 left, 1 right) would go for: the nearest ship within its arc, led by how it moves.
  IO.aimAt = function (M, s, side) {
    const base = s.a + side * Math.PI / 2;
    let best = null, bd = s.range;
    for (const q of M.ships) {
      if (q === s || !q.alive || q.safe > 0) continue;
      const d = hyp(q.x - s.x, q.y - s.y);
      if (d > bd + q.len * 0.4) continue;
      const tt = d / IO.GUN.speed, lx = q.x + (Math.cos(q.a) * q.v + q.kx) * tt, ly = q.y + (Math.sin(q.a) * q.v + q.ky) * tt, a = Math.atan2(ly - s.y, lx - s.x);
      if (Math.abs(turnTo(base, a)) > IO.GUN.arc) continue;
      bd = Math.max(0, d - q.len * 0.4); best = { q, a, d };
    }
    return best;
  };
  function volley(M, s, side) {
    const G = IO.GUN, at = IO.aimAt(M, s, side), base = s.a + side * Math.PI / 2, err = s.ai ? (M.R() + M.R() - 1) * s.ai.aim : 0;
    const a0 = (at ? at.a : base) + err, cx = Math.cos(s.a), cy = Math.sin(s.a), n = s.guns;
    for (let i = 0; i < n; i++) {
      const off = n > 1 ? (i / (n - 1) - 0.5) * s.len * 0.62 : 0, a = a0 + (M.R() - 0.5) * 2 * G.spread, v = G.speed * (0.94 + M.R() * 0.12);
      M.shots.push({ x: s.x + cx * off - cy * side * s.beam * 0.5, y: s.y + cy * off + cx * side * s.beam * 0.5, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: s.range / v, by: s.id, dmg: s.dmg });
    }
    s.safe = 0;
    M.events.push({ type: 'fire', id: s.id, side, n, x: s.x, y: s.y, a: a0 });
  }

  /* ---------- sailing ---------- */
  function sail(M, s, dt) {
    const A = IO.SAIL, D = A.dash;
    if (s.want != null) {
      const d = turnTo(s.a, s.want), most = s.turn * dt * (A.turnSlow + (1 - A.turnSlow) * Math.min(1, s.v / (s.speed * 0.6)));
      s.a += Math.max(-most, Math.min(most, d));
    }
    s.a = ((s.a % TAU) + TAU) % TAU;
    if (s.dash <= 0) s.tired = true; else if (s.dash >= D.full * D.min) s.tired = false;
    s.dashing = !!s.dashOn && !s.tired && s.dash > 0 && s.go > 0.3;
    s.dash = Math.max(0, Math.min(D.full, s.dash + (s.dashing ? -dt : dt * D.refill)));
    const top = s.speed * Math.max(0, Math.min(1, s.go)) * (s.dashing ? D.mult : 1);
    s.v += (top - s.v) * Math.min(1, dt * (top > s.v ? A.accel * (s.dashing ? 2.2 : 1) : A.drag));
    s.x += (Math.cos(s.a) * s.v + s.kx) * dt; s.y += (Math.sin(s.a) * s.v + s.ky) * dt;
    const k = Math.exp(-dt * 2.6); s.kx *= k; s.ky *= k;
    // the edge of the sea, and the islands
    const e = IO.SEA.edge, m = s.beam * 0.5 + 4;
    if (s.x < e) s.kx += (e - s.x) * dt * 8; if (s.x > M.w - e) s.kx -= (s.x - M.w + e) * dt * 8;
    if (s.y < e) s.ky += (e - s.y) * dt * 8; if (s.y > M.h - e) s.ky -= (s.y - M.h + e) * dt * 8;
    s.x = Math.max(m, Math.min(M.w - m, s.x)); s.y = Math.max(m, Math.min(M.h - m, s.y));
    s.isleT = Math.max(0, s.isleT - dt);
    for (const i of M.isles) {
      if (Math.abs(i.x - s.x) > i.r + s.len || Math.abs(i.y - s.y) > i.r + s.len) continue;
      for (const off of [s.len * 0.36, 0, -s.len * 0.36]) {
        const px = s.x + Math.cos(s.a) * off, py = s.y + Math.sin(s.a) * off, d = hyp(px - i.x, py - i.y), need = i.r + s.beam * 0.45;
        if (d >= need) continue;
        const nx = d > 0.01 ? (px - i.x) / d : 1, ny = d > 0.01 ? (py - i.y) / d : 0;
        s.x += nx * (need - d); s.y += ny * (need - d);
        const into = -(Math.cos(s.a) * nx + Math.sin(s.a) * ny) * s.v;
        if (into > 20) {
          if (into > s.speed * 0.55 && s.isleT <= 0) { // (running aground hurts, but never sinks you)
            s.isleT = IO.RAM.islandCool; const n = s.safe > 0 ? 0 : Math.max(0, Math.min(s.hull - 1, s.max * IO.RAM.island));
            if (n > 0) { s.hull -= n; s.quiet = 0; s.hitT = 0.15; }
            M.events.push({ type: 'crash', id: s.id, x: px, y: py, n }); s.v *= 0.45;
          }
          s.v -= Math.min(s.v, into * Math.min(1, dt * 6));
        }
      }
    }
  }
  // two ships that touch push each other apart; a bow that hits a ship rams it
  function bump(M, a, b) {
    const reach = (a.len + b.len) / 2;
    if (Math.abs(a.x - b.x) > reach || Math.abs(a.y - b.y) > reach) return;
    for (const oa of [0.36, 0, -0.36]) for (const ob of [0.36, 0, -0.36]) {
      const ax = a.x + Math.cos(a.a) * a.len * oa, ay = a.y + Math.sin(a.a) * a.len * oa, bx = b.x + Math.cos(b.a) * b.len * ob, by = b.y + Math.sin(b.a) * b.len * ob;
      const d = hyp(bx - ax, by - ay), need = (a.beam + b.beam) * 0.5;
      if (d >= need) continue;
      const nx = d > 0.01 ? (bx - ax) / d : 1, ny = d > 0.01 ? (by - ay) / d : 0, ka = b.mass / (a.mass + b.mass), over = need - d;
      a.x -= nx * over * ka; a.y -= ny * over * ka; b.x += nx * over * (1 - ka); b.y += ny * over * (1 - ka);
      if (oa > 0) ramBy(M, a, b, nx, ny);
      if (ob > 0) ramBy(M, b, a, -nx, -ny);
      if (!a.alive || !b.alive) return;
    }
  }
  function ramBy(M, s, q, nx, ny) {
    const K = IO.RAM, face = Math.cos(s.a) * nx + Math.sin(s.a) * ny;
    if (!s.alive || !q.alive || face < Math.cos(K.face) || s.safe > 0 || q.safe > 0 || M.t < (s.ramT[q.id] || 0)) return;
    const close = (Math.cos(s.a) * s.v + s.kx - Math.cos(q.a) * q.v - q.kx) * nx + (Math.sin(s.a) * s.v + s.ky - Math.sin(q.a) * q.v - q.ky) * ny;
    if (close < K.min) return;
    s.ramT[q.id] = M.t + K.cool;
    const size = Math.max(0.6, Math.min(1.7, Math.sqrt(s.mass / q.mass))), n = close * K.k * size * s.ramK * (1 + s.len / 90);
    M.events.push({ type: 'ram', id: s.id, to: q.id, n, x: s.x + Math.cos(s.a) * s.len * 0.5, y: s.y + Math.sin(s.a) * s.len * 0.5 });
    const kb = K.knock * Math.min(1.5, size); q.kx += nx * kb; q.ky += ny * kb; s.kx -= nx * kb * 0.45; s.ky -= ny * kb * 0.45; s.v *= 0.5;
    hurt(M, q, n, s, 'ram');
    hurt(M, s, n * K.back / s.ramK, q, 'ram');
  }

  /* ---------- bot captains ---------- */
  function botPick(M, s) {
    const like = { gunner: ['cannon', 'shot', 'reload', 'range', 'hull'], rammer: ['ram', 'sails', 'hull', 'rudder', 'repair'], picker: ['hooks', 'sails', 'hull', 'repair', 'cannon'] }[s.ai.kind];
    let best = 0, bw = -1;
    s.offer.forEach((k, i) => { const j = like.indexOf(k), w = (j < 0 ? 0.6 : 2 - j * 0.2) * (0.5 + M.R()); if (w > bw) { bw = w; best = i; } });
    return best;
  }
  IO.hunters = (M, t, not) => { let n = 0; for (const q of M.ships) if (q.alive && q.ai && q !== not && q.ai.mode === 'hunt' && q.ai.target === t.id) n++; return n; };
  const flee = (M, ai, s, q) => { if (ai.from !== q.id) notice(M, s); ai.mode = 'flee'; ai.from = q.id; };
  // What a bot decides every so often: run, fight, or gather.
  function think(M, s) {
    const A = IO.AI, ai = s.ai, P = IO.power(s);
    ai.thinkT = ai.think * (0.8 + M.R() * 0.4);
    if (s.points > 0 && s.offer) IO.choose(M, s, botPick(M, s));
    let threat = null, td = ai.see, prey = null, best = 0;
    for (const q of M.ships) {
      if (q === s || !q.alive || q.safe > 0) continue;
      const d = hyp(q.x - s.x, q.y - s.y);
      if (d > ai.see) continue;
      const r = IO.power(q) / P;
      if (r > 1.1 && d < td) { td = d; threat = q; }
      if (!(q.id === ai.target && ai.mode === 'hunt') && (r > A.fair || (r * A.bully < 1 && ai.angry !== q.id) || IO.hunters(M, q, s) >= A.gang)) continue;
      if (r > A.fair * 1.25) continue;
      const w = (1.15 - d / ai.see) * (0.5 + 0.5 * Math.min(1.4, q.gold / (s.gold + 20))) * (1.5 - q.hull / q.max * 0.7) * (q.id === ai.angry ? 1.8 : 1) * (ai.kind === 'picker' ? 0.55 : 1) * (q.id === ai.target ? 1.35 : 1);
      if (w > best) { best = w; prey = q; }
    }
    const weak = s.hull / s.max < ai.flee;
    // it runs when it is badly hurt with trouble near, or when something far stronger comes close
    if (weak) { const from = threat || (s.quiet < 3 ? M.byId.get(ai.target || ai.angry) : null); if (from && from.alive) { flee(M, ai, s, from); return; } }
    if (threat && IO.power(threat) / P > A.fair * 1.2 && td < threat.range * 1.15) { flee(M, ai, s, threat); return; }
    if (ai.mode === 'flee') ai.mode = 'loot';
    if (ai.mode === 'hunt') { const q = M.byId.get(ai.target); if (!q || !q.alive || weak || hyp(q.x - s.x, q.y - s.y) > ai.see * 1.25 || M.t - ai.since > A.give * (s.quiet < 2 || q.quiet < 2 ? 2 : 1)) { ai.mode = 'loot'; ai.rest = M.t + 2 + M.R() * 4; ai.target = 0; ai.angry = 0; ai.goal = null; } }
    if (prey && !weak && M.t > ai.rest && (best > (ai.kind === 'picker' ? 0.75 : 0.45) || prey.id === ai.angry)) {
      if (ai.target !== prey.id || ai.mode !== 'hunt') { ai.target = prey.id; notice(M, s); ai.since = M.t; ai.angle = lerp(A.range, M.R()); }
      ai.mode = 'hunt';
      return;
    }
    if (ai.mode === 'hunt') return;
    let l = null, bw = 0; const E = IO.SEA.shore - 20;
    for (const k of M.loot) { const d = hyp(k.x - s.x, k.y - s.y); if (d > A.loot || k.x < E || k.y < E || k.x > M.w - E || k.y > M.h - E) continue; const w = (IO.LOOT.kinds[k.kind].gold + (k.kind === 'planks' && s.hull < s.max * 0.8 ? 6 : 0) + 1) / (60 + d) * (Math.abs(turnTo(s.a, Math.atan2(k.y - s.y, k.x - s.x))) > 1.8 ? 0.45 : 1); if (w > bw) { bw = w; l = k; } }
    if (l) ai.goal = [l.x, l.y]; else if (!ai.goal || hyp(ai.goal[0] - s.x, ai.goal[1] - s.y) < 120 || M.R() < 0.05) ai.goal = [300 + M.R() * (M.w - 600), 300 + M.R() * (M.h - 600)];
  }
  // steer round islands and away from the edge of the sea
  function clearWay(M, s, want) {
    const look = 70 + s.len + s.v * 0.9, safe = s.beam * 0.5 + 26;
    let out = want;
    for (const i of M.isles) {
      const dx = i.x - s.x, dy = i.y - s.y, d = hyp(dx, dy);
      if (d > i.r + look + safe) continue;
      const to = Math.atan2(dy, dx), off = turnTo(to, out), half = Math.asin(Math.min(1, (i.r + safe + s.len * 0.2) / Math.max(1, d)));
      if (Math.abs(off) < half + 0.06) out = to + (off >= 0 ? 1 : -1) * (half + 0.12);
    }
    const e = IO.SEA.edge + 10, far = e * 3;
    let vx = Math.cos(out), vy = Math.sin(out);
    if (s.x + vx * look < e) vx = (far - s.x) / look; else if (s.x + vx * look > M.w - e) vx = (M.w - far - s.x) / look;
    if (s.y + vy * look < e) vy = (far - s.y) / look; else if (s.y + vy * look > M.h - e) vy = (M.h - far - s.y) / look;
    return Math.abs(vx) + Math.abs(vy) < 0.05 ? Math.atan2(M.h / 2 - s.y, M.w / 2 - s.x) : Math.atan2(vy, vx);
  }
  function steer(M, s, dt) {
    const ai = s.ai;
    if ((ai.thinkT -= dt) <= 0) think(M, s);
    s.fireL = s.fireR = s.dashOn = false; s.go = 0.85;
    let want = s.want == null ? s.a : s.want;
    const q = ai.mode === 'hunt' ? M.byId.get(ai.target) : ai.mode === 'flee' ? M.byId.get(ai.from) : null;
    if (ai.mode === 'hunt' && q && q.alive) {
      const d = hyp(q.x - s.x, q.y - s.y), to = Math.atan2(q.y - s.y, q.x - s.x), tt = Math.min(1.2, d / 200), lead = Math.atan2(q.y + Math.sin(q.a) * q.v * tt - s.y, q.x + Math.cos(q.a) * q.v * tt - s.x);
      s.go = 1;
      if (ai.kind === 'rammer') { want = lead; s.dashOn = d < 230 && Math.abs(turnTo(s.a, lead)) < 0.35; }
      else {
        // circle at its range, showing a side
        const R0 = Math.min(s.range, 320) * ai.angle, side = Math.abs(turnTo(s.a, to - Math.PI / 2)) < Math.abs(turnTo(s.a, to + Math.PI / 2)) ? -1 : 1, pull = Math.max(-0.9, Math.min(1.2, (d - R0) / (R0 * 0.6)));
        want = d > s.range * 1.15 ? lead : to + side * (Math.PI / 2 - pull * 0.9);
        s.dashOn = d > s.range * 1.2 && s.dash > 1.4;
      }
    } else if (ai.mode === 'flee' && q && q.alive) {
      want = Math.atan2(s.y - q.y, s.x - q.x) + Math.sin(M.t * 0.9 + s.id) * 0.35; s.go = 1;
      s.dashOn = hyp(q.x - s.x, q.y - s.y) < q.range;
    } else if (ai.goal) {
      const d = hyp(ai.goal[0] - s.x, ai.goal[1] - s.y); want = Math.atan2(ai.goal[1] - s.y, ai.goal[0] - s.x);
      const off = Math.abs(turnTo(s.a, want)); if (d < 30) { ai.goal = null; ai.thinkT = Math.min(ai.thinkT, 0.1); } else if (d < 120 && off > 0.9) s.go = 0.35; // (slow down to turn onto something close)
    }
    // it fires only once it has had time to notice, and only at what it means to fight (or whoever is hurting it)
    if (M.t >= ai.seen && s.safe <= 0) for (const side of [-1, 1]) {
      if ((side < 0 ? s.rl : s.rr) > 0) continue;
      const at = IO.aimAt(M, s, side);
      if (at && (at.q.id === ai.target || at.q.id === ai.angry || (ai.mode === 'flee' && at.q.id === ai.from)) && at.d < s.range * 0.95) { if (side < 0) s.fireL = true; else s.fireR = true; }
    }
    // stuck against something: turn hard another way for a moment
    ai.stuck = s.v < s.speed * 0.12 && s.go > 0.3 ? ai.stuck + dt : 0;
    if (ai.stuck > 1) { ai.freeT = 1.2; ai.stuck = 0; ai.side = -ai.side; ai.goal = null; }
    if (hyp(s.x - ai.px, s.y - ai.py) > 40) { ai.px = s.x; ai.py = s.y; ai.pt = M.t; } else if (M.t - ai.pt > 4) { ai.pt = M.t; ai.homeT = 2; ai.goal = null; ai.rest = M.t + 3; } // (going nowhere: out to open water)
    if (ai.homeT > 0) { ai.homeT -= dt; want = Math.atan2(M.h / 2 - s.y, M.w / 2 - s.x); s.go = 1; }
    if (ai.freeT > 0) { ai.freeT -= dt; want = s.a + ai.side * 1.3; }
    s.want = clearWay(M, s, want);
  }

  /* ---------- a moment ---------- */
  IO.step = function (M, dt) {
    M.t += dt;
    const L = IO.LOOT;
    for (const s of M.ships) {
      if (!s.alive) { if (!s.human && (s.backT -= dt) <= 0) launch(M, s, startLevel(M)); continue; }
      if (s.ai) steer(M, s, dt);
      s.safe = Math.max(0, s.safe - dt); s.hitT = Math.max(0, s.hitT - dt); s.quiet += dt;
      s.rl = Math.max(0, s.rl - dt); s.rr = Math.max(0, s.rr - dt);
      if (s.quiet > IO.MEND.quiet) s.hull = Math.min(s.max, s.hull + s.max * s.mend * dt);
      sail(M, s, dt);
      if (s.fireL && s.rl <= 0) { s.rl = s.reloadT; volley(M, s, -1); }
      if (s.fireR && s.rr <= 0) { s.rr = s.reloadT; volley(M, s, 1); }
    }
    for (let i = 0; i < M.ships.length; i++) { const a = M.ships[i]; for (let j = i + 1; j < M.ships.length && a.alive; j++) if (M.ships[j].alive) bump(M, a, M.ships[j]); }
    // cannonballs
    for (let i = M.shots.length - 1; i >= 0; i--) {
      const b = M.shots[i];
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      let gone = b.life <= 0;
      if (gone) M.events.push({ type: 'splash', x: b.x, y: b.y });
      else for (const s of M.ships) {
        if (!s.alive || s.id === b.by || s.safe > 0 || Math.abs(s.x - b.x) > s.len || Math.abs(s.y - b.y) > s.len) continue;
        const dx = b.x - s.x, dy = b.y - s.y, c = Math.cos(s.a), n = Math.sin(s.a), fx = (dx * c + dy * n) / (s.len * 0.5 + IO.GUN.r), fy = (dy * c - dx * n) / (s.beam * 0.55 + IO.GUN.r);
        if (fx * fx + fy * fy > 1) continue;
        gone = true; M.events.push({ type: 'hit', id: s.id, by: b.by, x: b.x, y: b.y, n: b.dmg }); hurt(M, s, b.dmg, M.byId.get(b.by), 'shot'); break;
      }
      if (!gone) for (const k of M.isles) if (hyp(k.x - b.x, k.y - b.y) < k.r * 0.92) { gone = true; M.events.push({ type: 'thud', x: b.x, y: b.y }); break; }
      if (gone) M.shots.splice(i, 1);
    }
    // loot: floats, is drawn in by the ship nearest to it, and is taken
    for (let i = M.loot.length - 1; i >= 0; i--) {
      const l = M.loot[i];
      if ((l.life -= dt) <= 0) { M.loot.splice(i, 1); continue; }
      if (l.vx || l.vy) {
        const k = Math.exp(-dt * 1.8); l.x += l.vx * dt; l.y += l.vy * dt; l.vx *= k; l.vy *= k; if (Math.abs(l.vx) + Math.abs(l.vy) < 2) l.vx = l.vy = 0;
        l.x = Math.max(20, Math.min(M.w - 20, l.x)); l.y = Math.max(20, Math.min(M.h - 20, l.y));
        for (const k2 of M.isles) { const d = hyp(l.x - k2.x, l.y - k2.y), n = k2.r + 16; if (d < n && d > 0.01) { l.x = k2.x + (l.x - k2.x) / d * n; l.y = k2.y + (l.y - k2.y) / d * n; } }
      }
      let best = null, bd = 1;
      for (const s of M.ships) { if (!s.alive) continue; const dx = s.x - l.x, dy = s.y - l.y; if (Math.abs(dx) > s.pull || Math.abs(dy) > s.pull) continue; const d = hyp(dx, dy) / s.pull; if (d < bd) { bd = d; best = s; } }
      if (!best) continue;
      const d = hyp(best.x - l.x, best.y - l.y), v = (150 + best.v) * dt;
      if (d < L.take + best.beam * 0.5 + v) {
        const K = L.kinds[l.kind];
        M.loot.splice(i, 1);
        M.events.push({ type: 'loot', id: best.id, kind: l.kind, gold: K.gold, x: l.x, y: l.y });
        if (K.heal) best.hull = Math.min(best.max, best.hull + best.max * K.heal);
        earn(M, best, K.gold);
      } else { l.x += (best.x - l.x) / d * v; l.y += (best.y - l.y) / d * v; }
    }
    M.lootT += dt * L.grow;
    while (M.lootT >= 1) { M.lootT--; let n = 0; for (const l of M.loot) if (l.life === Infinity) n++; if (n < L.count) dropSea(M); }
    if ((M.boardT -= dt) <= 0) { M.boardT = 0.25; rankAll(M); }
    M.crownT = M.me.alive && M.rank === 1 ? M.crownT + dt : 0;
  };

  /* ---------- what is kept ---------- */
  IO.newSave = () => ({ v: 1, runs: 0, best: 0, level: 0, sunk: 0, rank: 0, time: 0, total: 0, seen: false });
  IO.cleanSave = function (raw) {
    const o = IO.newSave(), r = raw && typeof raw === 'object' ? raw : {}, num = (v, hi) => (Number.isFinite(+v) ? Math.max(0, Math.min(hi, Math.floor(+v))) : 0);
    o.runs = num(r.runs, 1e9); o.best = num(r.best, 1e9); o.level = num(r.level, IO.LEVEL.max); o.sunk = num(r.sunk, 1e6); o.rank = num(r.rank, 999); o.time = num(r.time, 1e7); o.total = num(r.total, 1e9); o.seen = r.seen === true;
    return o;
  };
  // a run is over: the bests it beat are kept, and which ones they were is returned
  IO.keep = function (save, r) {
    const out = [];
    save.runs++; save.total += r.sunk;
    if (r.gold > save.best) { if (save.best) out.push('gold'); save.best = Math.floor(r.gold); }
    if (r.level > save.level) { if (save.level) out.push('level'); save.level = r.level; }
    if (r.sunk > save.sunk) { if (save.sunk) out.push('sunk'); save.sunk = r.sunk; }
    if (r.rank && (!save.rank || r.rank < save.rank)) { if (save.rank) out.push('rank'); save.rank = r.rank; }
    if (r.time > save.time) { if (save.time) out.push('time'); save.time = Math.floor(r.time); }
    return out;
  };
})(typeof window !== 'undefined' ? window : globalThis);
