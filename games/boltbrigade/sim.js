/* Bolt Brigade - the rules, with no page and no drawing: the march, bolts, arches, bales, imps, the gatehouse, the Moss Ogre,
   road banners, weapon racks, crowns, the Muster and the save.
   The squad always walks forward. The player only picks where it is across the road (tx). Fixed steps: step(R, 1/60). */
(function (root) {
  'use strict';
  const BB = root.BB, cl = (v, a, b) => Math.max(a, Math.min(b, v));
  BB.rng = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

  /* ---------- the Muster: what the banners give ---------- */
  BB.cleanUps = (u) => { const o = {}; for (const id of BB.UP_IDS) { const n = Math.floor(+((u || {})[id]) || 0); o[id] = cl(n, 0, BB.UPS[id].max); } return o; };
  BB.stats = (up) => { const u = BB.cleanUps(up), U = BB.UPS; return { fire: BB.BOLT.fire * (1 + U.fire.per * u.fire), dmg: BB.BOLT.dmg + U.dmg.per * u.dmg, tithe: 1 + U.tithe.per * u.tithe, start: 1 + u.knight * U.knight.per }; };
  BB.price = (id, pips) => Math.round(BB.UPS[id].base * Math.pow(BB.UPS[id].grow, pips));

  /* ---------- arches ---------- */
  BB.parseArch = (s) => { const v = s[0] === 'x' ? +s.slice(1) : +s; return { op: s[0] === 'x' ? 'mul' : 'add', v, v0: v }; };
  BB.archShown = (a) => (a.op === 'mul' ? Math.round(a.v * 100) / 100 : Math.round(a.v)); // what the arch says
  BB.archText = (a) => { const v = BB.archShown(a); return a.op === 'mul' ? '×' + v : (v >= 0 ? '+' : '−') + Math.abs(v); };
  BB.archGood = (a) => (a.op === 'mul' ? BB.archShown(a) >= 1 : BB.archShown(a) >= 0);
  // what walking through one half does, once
  BB.through = (half, n) => { const v = BB.archShown(half), m = half.op === 'mul' ? Math.floor(n * v + 1e-9) : n + v; return cl(m, BB.ARCH_FLOOR, BB.MAX); };
  // ... and as many times as it works (twice with a road banner). The ghost number ("you will have") calls this too, so they agree.
  BB.throughN = (half, n, times) => { for (let i = 0; i < (times || 1); i++) n = BB.through(half, n); return n; };
  BB.preview = (R, a, side) => BB.throughN(side ? a.R : a.L, R.n, R.carry ? BB.BANNER.times : 1);
  BB.raise = (half, part) => { const A = BB.ARCH, top = half.op === 'mul' ? Math.min(A.mulCap, half.v0 + A.mulRise) : Math.min(A.addCap, half.v0 + A.addRise); half.v = Math.min(Math.max(top, half.v), half.v + (half.op === 'mul' ? A.mul : A.add) * (part || 1)); };

  // how wide the squad is (each side of its middle). (K10-E: it used to stop at 0.42)
  BB.halfW = (n) => { const Q = BB.ARMY, w = (k) => Q.base + Q.per * Math.sqrt(Math.max(1, k)); if (n <= Q.even) return w(n); const a = w(Q.even), g = Q.grow * Math.log2(Math.min(n, 1e300) / Q.even); return a + (1 - a) * g / (1 + g); };
  // the ground it stands on, [left, right]: a wide army at a wall (or at the middle wall of a split road) stands closer together
  BB.span = (R, sx) => { const hw = BB.halfW(R.n), s = sx == null ? R.sx : sx; return [Math.max(R.side === 1 ? 0.02 : -1, s - hw), Math.min(R.side === 0 ? -0.02 : 1, s + hw)]; };
  // how the knights you see stand: so many across, in so many rows
  BB.ranks = (n) => { const Q = BB.ARMY, per = Math.max(1, Math.min(Math.ceil(Math.sqrt(Math.min(n, 1e6) * 1.6)), Math.round(BB.halfW(n) * 1.8 / Q.room) + 1)), rows = Math.min(Q.rowsMax, Math.ceil(n / per)); return { m: Math.min(n, per * rows), per: Math.min(n, per), rows }; };
  // where knight i (0 is the leftmost) of them stands: [x, paces from the front]. Drawn there, and its bolts start there.
  BB.spot = (R, i, q, sp) => { q = q || BB.ranks(R.n); sp = sp || BB.span(R); const Q = BB.ARMY, gap = q.rows > 1 ? Math.min(Q.gap, Q.deep / (q.rows - 1)) : 0, last = q.m - q.per * (q.rows - 1), even = last === q.per;
    // (every other row stands half a step over, so no gap runs through the whole squad)
    const r = even ? i % q.rows : Math.floor(i / q.per), c = even ? Math.floor(i / q.rows) : i % q.per, f = !even && r === q.rows - 1 ? (c + 0.5) / last : q.rows > 1 ? (c + (r % 2) * 0.5) / (q.per - 0.5) : q.per > 1 ? c / (q.per - 1) : 0.5;
    const w = (sp[1] - sp[0]) * 0.9; return [(sp[0] + sp[1]) / 2 + (Math.min(1, f) - 0.5) * w, -r * gap]; };

  /* ---------- a run ---------- */
  function makeRun(L, up, seed) {
    const st = BB.stats(up), r = BB.rng((seed >>> 0) || 7), G = BB.GATE, R = {
      L, st, n: st.start, peak: st.start, sx: 0, tx: 0, d: 0, t: 0, over: null, cr: 0, kills: 0, fireAcc: 0, shot: 0,
      bolts: [], imps: [], bales: [], arches: [], banners: [], ev: [], rnd: r, raisedOver: false, prizes: 0, armourKills: 0, spent: 0,
      blades: [], splits: [], muds: [], snap: false, side: -1, cut: 0, blasts: 0, dodged: 0,
      carry: false, weapon: 0, reached: false, stacks: 0, racks: 0, ogres: 0, lifted: 0, doubled: 0, flag: 0, left: 0,
    };
    for (const it of L.items) {
      const k = it[0];
      if (k === 'A') R.arches.push({ turn: it[4] || 0, wait: it[4] || 0, turned: 0, d: it[1], L: BB.parseArch(it[2]), R: BB.parseArch(it[3]), passed: false, flash: [0, 0], start: [BB.parseArch(it[2]), BB.parseArch(it[3])] });
      else if (k === 'B' || k === 'C') R.bales.push(bale(it[1], it[2], 0.17, it[3], { prize: it[4] || 0, crate: k === 'C' }));
      else if (k === 'W') R.bales.push(bale(it[1], it[2], BB.STACK_W, it[3], { wheel: true, rack: it[4] ? 1 : 0 })); // a cartwheel stack (a rack on it: 1)
      else if (k === 'I') { // a horde: [I, d, how many, middle x, spread, number each]
        const [, d, n, x, sp, hp] = it;
        for (let i = 0; i < n; i++) { const row = Math.floor(i / 6), col = i % 6, cols = Math.min(6, n - row * 6), f = cols > 1 ? col / (cols - 1) * 2 - 1 : 0; R.imps.push(imp(d + row * 0.9 + r() * 0.4, cl(x + f * sp + (r() - 0.5) * 0.08, -0.92, 0.92), hp || 1, false)); R.imps[R.imps.length - 1].horde = it; }
      } else if (k === 'T') R.imps.push(imp(it[1], it[2], it[3], true)); // an armoured imp
      else if (k === 'O') R.imps.push(Object.assign(imp(it[1], 0, it[2], false), { ogre: true, r: BB.OGRE.r, speed: BB.OGRE.speed, turn: BB.OGRE.turn, wake: BB.OGRE.wake })); // the Moss Ogre
      else if (k === 'P') R.bales.push(bale(it[1], it[2], BB.POWDER.w, it[3], { powder: true })); // (K10-A) a powder barrel
      else if (k === 'X') R.blades.push({ d: it[1], every: it[2], ph: it[3] || 0, passed: false }); // a swinging blade
      else if (k === 'S') R.splits.push({ d: it[1], end: it[1] + it[2] }); // the split road
      else if (k === 'L') R.imps.push(Object.assign(imp(it[1], it[2], it[3], false), { sling: true, load: 0.5, r: 0.08, speed: 0, turn: 0, wake: BB.SLING.wake })); // a mud slinger
      else if (k === 'D') R.imps.push(Object.assign(imp(it[1], it[2], it[3], false), { drum: true, r: 0.09, speed: BB.DRUM.speed, wake: BB.DRUM.wake })); // the drummer
      else if (k === 'F') R.banners.push({ d: it[1], x: it[2], w: BB.BANNER.w, taken: false, passed: false }); // a road banner
    }
    // the gatehouse: rows of cartwheel stacks across the whole road, after the end of the level
    if (L.gate) for (let row = 0; row < G.rows; row++) for (const x of G.xs) R.bales.push(bale(L.len + G.first + row * G.gap, x, G.w, Math.round(L.gate * (1 + G.grow * row)), { wheel: true, gate: true, row }));
    R.gateEnd = L.gate ? L.len + G.first + (G.rows - 1) * G.gap + 0.5 : L.len;
    R.arches.sort((a, b) => a.d - b.d); R.banners.sort((a, b) => a.d - b.d);
    return R;
  }
  const bale = (d, x, w, hp, o) => Object.assign({ d, x, w, hp, max: hp, prize: 0, crate: false, powder: false, wheel: false, rack: 0, gate: false, dead: false, passed: false, flash: 0 }, o);
  const I0 = () => BB.IMP;
  const imp = (d, x, hp, armour) => ({ d, x, hp, max: hp, armour, awake: false, dead: false, flash: 0, gone: 0, r: I0().r, speed: I0().speed, turn: I0().turn, wake: I0().wake });

  const pay = (R, c) => { R.cr += c * R.st.tithe; };
  // what something with a number pays
  BB.worth = (max, k) => { const v = max / BB.PAY[k], s = BB.PAY.soft; return Math.ceil(v <= s ? v : s * Math.sqrt(v / s)); };
  const crowns = (R) => Math.floor(R.cr + 1e-9);
  BB.crowns = crowns;
  BB.weapon = (R) => BB.WEAPONS[R.weapon] || BB.WEAPONS[0];

  // knights walk into something with a number (a crate, a stack, the Ogre): one is spent per PUSH of it. Returns true if it broke.
  function crash(R, q) {
    const push = BB.PUSH * R.st.dmg, need = Math.ceil(q.hp / push), k = Math.min(R.n, need); R.n -= k; R.spent += k; q.hp = Math.max(0, q.hp - k * push); // (K10-A: Damage helps here too)
    R.ev.push({ k: 'spend', q, n: k }); return k === need;
  }

  /* ---------- (K10-A) ---------- */
  // a share of the squad is lost (a blade, mud, a blast): at least one knight. Returns true if that was the last one.
  function hurt(R, share, k, o) { const n = Math.min(R.n, Math.max(1, Math.ceil(R.n * share - 1e-9))); R.n -= n; R.cut += n; R.ev.push(Object.assign({ k, n }, o)); return R.n <= 0; }
  // how much of the squad something from x - w to x + w touches (0 to 1)
  const touch = (R, x, w, sx) => { const [l, r] = BB.span(R, sx); return cl((Math.min(r, x + w) - Math.max(l, x - w)) / Math.max(0.01, r - l), 0, 1); };
  const meets = (R, x, w, sx) => { const [l, r] = BB.span(R, sx); return x + w > l && x - w < r; }; // (K10-E) does the squad stand on any of it
  BB.touch = touch;
  BB.bladeX = (b, t) => BB.BLADE.swing * Math.sin((t / b.every + b.ph) * Math.PI * 2);
  const pace = (R) => BB.MARCH * (R.carry ? BB.BANNER.slow : 1);
  BB.split = (R, d) => R.splits.find((s) => d >= s.d && d < s.end) || null;
  // the furthest the squad's middle may go: the road's walls, and the middle wall of a split road
  BB.bounds = (R) => { const hw = BB.halfW(R.n), m = BB.ARMY.reach, far = Math.max(m, 1 - hw), near = Math.min(m, hw + 0.02); return R.side < 0 ? [-far, far] : R.side ? [near, far] : [-far, -near]; };
  // something on the road is shot (or blasted) down
  function broke(R, q) {
    q.dead = true; q.hp = 0;
    if (q.powder) { blast(R, q); return; }
    if (q.gate) { R.stacks++; pay(R, BB.worth(q.max, 'stack')); R.ev.push({ k: 'stack', q }); }
    else if (q.wheel) { pay(R, BB.worth(q.max, 'stack')); if (q.rack && R.weapon < 1) { R.weapon = 1; R.racks++; R.ev.push({ k: 'rack', q }); } R.ev.push({ k: 'bale', q, prize: 0 }); }
    else { pay(R, BB.worth(q.max, 'bale')); if (q.prize) { R.n = Math.min(BB.MAX, R.n + q.prize); R.prizes++; } R.ev.push({ k: 'bale', q, prize: q.prize }); }
  }
  function slain(R, m) {
    m.dead = true; m.hp = 0; R.kills++;
    if (m.ogre) { R.ogres++; pay(R, BB.worth(m.max, 'ogre')); R.ev.push({ k: 'ogre', m }); } else if (m.armour || m.sling || m.drum) { if (m.armour) R.armourKills++; pay(R, BB.worth(m.max, 'armour')); } else pay(R, BB.PAY.imp);
    R.ev.push({ k: 'kill', m });
  }
  function blast(R, q) {
    const Q = BB.POWDER, dmg = q.max * Q.times; R.blasts++; R.ev.push({ k: 'boom', q });
    for (const m of R.imps) if (!m.dead && Math.abs(m.d - q.d) <= Q.d && Math.abs(m.x - q.x) <= Q.x + (m.ogre ? m.r : 0)) { m.hp -= dmg; m.flash = 0.1; if (m.hp <= 0) slain(R, m); }
    for (const o of R.bales) if (o !== q && !o.dead && !o.passed && !o.gate && Math.abs(o.d - q.d) <= Q.d && Math.abs(o.x - q.x) <= Q.x + o.w) { o.hp -= dmg; o.flash = 0.1; if (o.hp <= 0) broke(R, o); }
    if (q.d - R.d <= Q.near && touch(R, q.x, Q.x) > 0) hurt(R, Q.share, 'burn', { q });
  }

  function step(R, dt) {
    if (R.over) return;
    const B = BB.BOLT, Wp = BB.weapon(R); R.t += dt;
    // slide toward where the player wants to be (the road's walls stop the squad)
    // (K10-A) snap: the mouse puts it there at once (the user's ask). Keys and the controller still slide.
    const sp = BB.split(R, R.d); if (!sp) R.side = -1; else if (R.side < 0) { R.side = R.sx < 0 ? 0 : 1; R.ev.push({ k: 'split', side: R.side }); }
    const [lo, hi] = BB.bounds(R), tx = cl(R.tx, lo, hi), mv = R.snap ? 9 : BB.SLIDE * dt; R.sx = cl(R.sx + cl(tx - R.sx, -mv, mv), lo, hi);
    R.d += pace(R) * dt;
    // turning arches: the halves change places, until the squad is close
    for (const a of R.arches) if (a.turn && !a.passed && a.d - R.d < BB.TURN.see && a.d - R.d > BB.TURN.stop) { a.wait -= dt; if (a.wait <= 0) { a.wait += a.turn; const h = a.L; a.L = a.R; a.R = h; a.turned++; a.flash = [0.12, 0.12]; R.ev.push({ k: 'turned', a }); } }
    // fire: n x fire-rate bolts a second, at most VOLLEY x bolts real ones (more with Fire Rate). Each one then counts for more.
    // (K10-E) steady: the same time between any two, and the knights take turns: a golden step across the squad, so any few bolts
    // in a row come from all over it, and everyone fires as often as the next.
    const rate = R.n * R.st.fire, full = B.volley * Math.pow(R.st.fire / B.fire, B.many), vol = Math.min(rate, full * B.bolts), weight = rate / vol, part = Math.min(1, full / vol), dmg = R.st.dmg * Wp.dmg;
    R.fireAcc += vol * dt;
    if (R.fireAcc >= 1) {
      const q = BB.ranks(R.n), sp2 = BB.span(R), mid = (sp2[0] + sp2[1]) / 2, half = Math.max(0.01, (sp2[1] - sp2[0]) / 2);
      while (R.fireAcc >= 1) {
        R.fireAcc -= 1; R.shot = (R.shot + 0.6180339887498949) % 1; const s = BB.spot(R, Math.min(q.m - 1, Math.floor(R.shot * q.m)), q, sp2), to = s[0] + (Wp.wide ? (s[0] - mid) / half * Wp.wide + (R.shot * 89 % 1 - 0.5) * 0.1 : 0);
        R.bolts.push({ x: s[0], to: cl(to, R.side === 1 ? 0.02 : -0.98, R.side === 0 ? -0.02 : 0.98), d: R.d + s[1] + 0.4, w: weight, part, go: 0, age: R.fireAcc / vol }); // (age: how long ago in this step it left)
      }
    }
    // imps (and the Ogre) wake, run at you and turn toward you
    const drums = R.imps.filter((m) => m.drum && m.awake && !m.dead);
    for (const m of R.imps) {
      if (m.dead) { m.gone += dt; continue; }
      if (!m.awake && m.d - R.d < m.wake) m.awake = true;
      if (!m.awake) continue;
      if (m.sling) { // (K10-A) it stands still and lobs mud at where you are now
        m.load -= dt; if (m.load <= 0 && m.d - R.d > BB.SLING.min) { m.load += BB.SLING.every; R.muds.push({ x: R.sx, t: BB.SLING.fly, d: m.d, fx: m.x }); R.ev.push({ k: 'lob', m }); }
        if (m.flash > 0) m.flash -= dt; continue;
      }
      const fast = !m.ogre && !m.drum && drums.some((q) => q.d >= m.d - 1 && q.d - m.d < BB.DRUM.reach), side = m.x; m.fast = fast;
      m.d -= m.speed * (fast ? BB.DRUM.fast : 1) * dt; m.x = cl(m.x + cl(R.sx - m.x, -m.turn * dt, m.turn * dt), -0.95 + (m.ogre ? m.r : 0), 0.95 - (m.ogre ? m.r : 0));
      if (R.splits.length && !m.ogre && BB.split(R, m.d)) m.x = side < 0 ? Math.min(m.x, -0.07) : Math.max(m.x, 0.07); // (nobody climbs the middle wall)
      if (m.flash > 0) m.flash -= dt;
    }
    // mud lands
    for (const u of R.muds) { u.t -= dt; if (u.t > 0) continue; const f = touch(R, u.x, BB.SLING.w); if (f > 0) { if (hurt(R, BB.SLING.share * f, 'mud', { u })) return out(R); } else { R.dodged++; R.ev.push({ k: 'splat', u }); } }
    if (R.muds.length) R.muds = R.muds.filter((u) => u.t > 0);
    // bolts fly; each one stops at the first thing it meets (bolts never go through bales, stacks, arches or the Ogre)
    // (K10-E) only what a bolt could meet now is looked at: there are more bolts than before
    const keep = [], top = R.d + B.range + 3, bales = R.bolts.length ? R.bales.filter((q) => !q.dead && !q.passed && q.d < top) : [], imps = R.bolts.length ? R.imps.filter((m) => !m.dead && m.awake && m.d < top) : [], arches = R.arches.filter((a) => !a.passed && a.d < top);
    for (const b of R.bolts) {
      const nd = b.d + B.speed * (b.age == null ? dt : Math.min(dt, b.age)); b.age = null; let best = null, bd = Infinity, kind = '';
      for (const a of arches) if (!a.passed && a.d >= b.d && a.d <= nd && a.d < bd && a.d - R.d > 0.4) { best = a; bd = a.d; kind = 'arch'; }
      for (const q of bales) if (!q.dead && !q.passed && q.d >= b.d && q.d <= nd && q.d < bd && Math.abs(b.x - q.x) <= q.w) { best = q; bd = q.d; kind = 'bale'; }
      for (const m of imps) if (!m.dead && m.awake && m.d >= b.d - 0.1 && m.d <= nd && m.d < bd && Math.abs(b.x - m.x) <= m.r + 0.02) { best = m; bd = m.d; kind = 'imp'; }
      if (kind === 'arch') { const side = b.x < 0 ? 0 : 1, half = side ? best.R : best.L, was = BB.archGood(half); BB.raise(half, b.part); best.flash[side] = 0.12; if (!was && BB.archGood(half)) { R.raisedOver = true; R.ev.push({ k: 'turn', a: best, side }); } continue; }
      if (kind === 'bale') {
        best.hp -= b.w * dmg; best.flash = 0.1;
        if (best.hp <= 0) { broke(R, best); if (R.n <= 0) return out(R); }
        continue;
      }
      if (kind === 'imp') {
        best.hp -= b.w * dmg; best.flash = 0.1;
        if (best.hp <= 0) slain(R, best);
        continue;
      }
      if (b.to != null && b.to !== b.x) b.x += cl(b.to - b.x, -2.4 * dt, 2.4 * dt); // (twin crossbows fan out)
      b.go += nd - b.d; b.d = nd; if (b.go < B.range) keep.push(b);
    }
    R.bolts = keep;
    // an imp that reaches the squad costs knights by what is left of its number, as a crate does: one for a plain imp (and that
    // imp is gone). (K10-A: an armoured one used to cost only one too.)
    for (const m of R.imps) {
      if (m.dead || !m.awake) continue;
      if (m.d <= R.d + 0.3 && m.d >= R.d - 1 && meets(R, m.x, m.r)) {
        if (m.ogre) { m.dead = true; m.bit = true; m.smashed = crash(R, m); if (R.n <= 0) return out(R); continue; }
        const k = Math.min(R.n, Math.ceil(m.hp / (BB.PUSH * R.st.dmg))); m.dead = true; m.bit = true; R.n -= k; R.ev.push({ k: 'bite', m, n: k }); if (R.n <= 0) return out(R);
      } else if (m.d < R.d - 1) { m.dead = true; m.gone = 9; } // it missed and ran on behind you
    }
    // walking into a bale, crate or stack: knights are spent on it until it breaks (it is gone either way)
    for (const q of R.bales) {
      if (q.dead || q.passed || q.d > R.d) continue;
      q.passed = true;
      if (q.powder) { if (meets(R, q.x, q.w)) { q.smashed = true; broke(R, q); if (R.n <= 0) return out(R); } continue; } // (K10-A) bang
      if (meets(R, q.x, q.w)) {
        q.dead = true; q.smashed = true; const broke = crash(R, q);
        if (broke && q.gate) { R.stacks++; pay(R, BB.worth(q.max, 'stack')); R.ev.push({ k: 'stack', q }); }
        if (R.n <= 0) return out(R);
      }
    }
    // (K10-A) swinging blades: the knights under one are gone
    for (const b of R.blades) {
      if (b.passed || b.d > R.d) continue;
      b.passed = true; const f = touch(R, BB.bladeX(b, R.t), BB.BLADE.w); if (f > 0) { if (hurt(R, f, 'cut', { b })) return out(R); } else R.dodged++;
    }
    // road banners: walk through one to lift it (until the next arch: slower, and that arch works twice)
    for (const f of R.banners) {
      if (f.passed || f.d > R.d) continue;
      f.passed = true; if (!R.carry && meets(R, f.x, f.w)) { f.taken = true; R.carry = true; R.lifted++; R.ev.push({ k: 'banner', f }); }
    }
    // arches: the half the squad's middle is on
    for (const a of R.arches) {
      if (a.passed || a.d > R.d) continue;
      a.passed = true; const side = R.sx < 0 ? 0 : 1, half = side ? a.R : a.L, from = R.n, twice = R.carry;
      R.n = BB.throughN(half, R.n, twice ? BB.BANNER.times : 1); R.carry = false; if (twice && R.n > from) R.doubled++;
      R.peak = Math.max(R.peak, R.n); R.ev.push({ k: 'arch', a, side, from, to: R.n, twice });
    }
    // the gatehouse: reaching it wins the level; then on through the stacks until the knights are spent or the last row is passed
    if (!R.reached && R.d >= R.L.len) { R.reached = true; R.carry = false; R.flag = Math.round((BB.PAY.flag + BB.PAY.flagPer * R.L.n) * R.st.tithe); R.cr += R.flag; R.ev.push({ k: 'gate' }); }
    if (R.reached && R.d >= R.gateEnd) end(R);
  }
  function out(R) { if (R.reached) end(R); else { R.n = 0; R.over = 'lose'; R.ev.push({ k: 'lose' }); } }
  function end(R) { R.n = Math.max(0, R.n); R.left = Math.round(BB.PAY.knight * Math.min(R.n, 100) * R.st.tithe); R.cr += R.left; R.over = 'win'; R.ev.push({ k: 'win' }); }
  // (K10-A) what each level brings for the first time: { level: ['P', ...] } (keys of BB.NEW)
  BB.kindOf = (it) => (it[0] === 'A' ? (it[4] ? 'A4' : '') : BB.NEW[it[0]] ? it[0] : '');
  BB.fresh = (n) => { const seen = new Set(), out = []; for (const L of BB.LEVELS) { if (L.n > n) break; for (const it of L.items) { const k = BB.kindOf(it); if (k && !seen.has(k)) { seen.add(k); if (L.n === n) out.push(k); } } } return out; };
  BB.pct = (R) => cl(R.d / R.L.len, 0, 1);
  BB.next = (R) => R.arches.find((a) => !a.passed) || null;
  BB.gateRows = (R) => (R.L.gate ? BB.GATE.rows : 0);
  BB.makeRun = makeRun; BB.step = step;

  /* ---------- a simple driver (tests, the level makers, the dev button). It reads only what a player can see. ---------- */
  BB.autopilot = (R) => {
    // at the gatehouse: aim at the weakest stack of the nearest row still standing
    const row = R.bales.filter((q) => q.gate && !q.dead && !q.passed && q.d >= R.d && q.d - R.d < 12).sort((a, b) => a.d - b.d || a.hp - b.hp);
    if (row.length && (R.reached || R.d > R.L.len - 6)) return row[0].x;
    const xs = [-0.7, -0.45, -0.2, 0.2, 0.45, 0.7], a = BB.next(R), dps = R.n * R.st.fire * R.st.dmg * BB.weapon(R).dmg;
    const spd = pace(R), [lo, hi] = BB.bounds(R), reach = (x) => cl(x, lo, hi);
    const flag = a && R.banners.find((f) => !f.passed && f.d >= R.d && f.d < a.d && a.d - R.d < 30);
    let best = R.sx, score = -Infinity;
    for (const x0 of xs) {
      const x = reach(x0); let s = -Math.abs(x - R.sx) * 0.3, n = R.n;
      for (const q of R.bales) { if (q.dead || q.passed || q.gate || q.d < R.d || q.d - R.d > 16 || (a && q.d > a.d)) continue; if (q.powder) { if (meets(R, q.x, q.w, x)) { const t2 = (q.d - R.d) / spd; if (dps * t2 * 0.25 < q.hp) n *= 1 - BB.POWDER.share; else if (q.d - R.d > 4) s += 0.3; } continue; }
        if (meets(R, q.x, q.w, x)) { const left = Math.max(0, q.hp - dps * (q.d - R.d) / BB.MARCH * 0.6); n -= Math.ceil(left / (BB.PUSH * R.st.dmg)); if (q.prize) s += 0.3; } }
      // (K10-A) blades, mud, and imps about to reach the squad
      for (const b of R.blades) if (!b.passed && b.d - R.d < 9) n *= 1 - touch(R, BB.bladeX(b, R.t + (b.d - R.d) / spd), BB.BLADE.w + 0.03, x);
      for (const u of R.muds) if (u.t < 0.7) n *= 1 - BB.SLING.share * touch(R, u.x, BB.SLING.w + 0.03, x);
      for (const m of R.imps) if (!m.dead && m.awake && !(a && m.d > a.d)) { const near = m.d - R.d, on = meets(R, m.x, m.r, x); if (near > 0 && near < 5 && on) n -= Math.ceil(m.hp / (BB.PUSH * R.st.dmg)); else if (near >= 5 && near < 26 && on && (m.armour || m.sling || m.drum || m.ogre)) s += 0.25; }
      const times = R.carry || (flag && meets(R, flag.x, flag.w, x)) ? BB.BANNER.times : 1;
      if (a && a.d - R.d < 30) n = BB.throughN(x < 0 ? a.L : a.R, Math.max(1, n), times);
      s += Math.log(Math.max(0.5, n)) * 4;
      if (s > score) { score = s; best = x; }
    }
    return best;
  };
  // play a level to the end with the driver: { over, n, crowns, pct, t }
  BB.playOut = (L, up, seed, dt) => { const R = makeRun(L, up, seed); let k = 0; while (!R.over && k < 1e6) { R.tx = BB.autopilot(R); step(R, dt || 1 / 60); R.ev.length = 0; k++; } return { R, over: R.over, n: R.n, crowns: crowns(R), pct: BB.pct(R), t: R.t, ticks: k }; };

  /* ---------- the save ---------- */
  const lv = (n) => { n = Math.floor(+n); return n >= 1 && n <= BB.LEVELS.length ? n : 0; };
  BB.clean = (s) => {
    s = s && typeof s === 'object' && !Array.isArray(s) ? s : {};
    const best = {}, won = {}, gate = {}, num = (v) => (Number.isFinite(+v) ? +v : 0), obj = (o) => (o && typeof o === 'object' ? o : {});
    for (const [k, v] of Object.entries(obj(s.best))) if (lv(k)) best[lv(k)] = cl(Math.floor(num(v)), 0, 100);
    for (const [k, v] of Object.entries(obj(s.won))) if (lv(k) && v) won[lv(k)] = 1;
    for (const [k, v] of Object.entries(obj(s.gate))) if (lv(k)) gate[lv(k)] = cl(Math.floor(num(v)), 0, BB.GATE.rows * BB.GATE.xs.length); // (K6-O) most stacks broken
    const o = obj(s.opts);
    return {
      best, won, gate, crowns: Math.max(0, Math.floor(num(s.crowns))), earned: Math.max(0, Math.floor(num(s.earned))), runs: Math.max(0, Math.floor(num(s.runs))),
      up: BB.cleanUps(s.up), opts: { sound: o.sound !== false, music: o.music !== false, follow: o.follow === true },
    };
  };
  BB.makeProgress = (save) => {
    const KEY = 'bb', data = () => BB.clean(save.get(KEY, null)), put = (D) => save.set(KEY, D);
    const won = (n) => !!data().won[n], open = (n) => n === 1 || won(n - 1);
    const P = {
      data, won, open, cleared: () => Object.keys(data().won).length,
      next() { const D = data(); for (const L of BB.LEVELS) if (!D.won[L.n]) return L.n; return BB.LEVELS.length; },
      best: (n) => data().best[n] || 0, stacks: (n) => data().gate[n] || 0,
      // a run is over (or left): crowns are kept win or lose, and the best distance is kept. Reaching the gatehouse is a win,
      // even if the run was left or the knights were spent on the stacks.
      finish(n, R) {
        const D = data(), c = crowns(R), pct = Math.floor(BB.pct(R) * 100 + 1e-9), win = R.over === 'win' || R.reached, first = win && !D.won[n];
        D.crowns += c; D.earned += c; D.runs++; D.best[n] = Math.max(D.best[n] || 0, pct); if (win) D.won[n] = 1;
        if (R.reached) D.gate[n] = Math.max(D.gate[n] || 0, R.stacks);
        put(D); return { crowns: c, pct, first, win, best: D.best[n], stacks: R.stacks, bestStacks: D.gate[n] || 0 };
      },
      price: (id) => { const p = data().up[id]; return p >= BB.UPS[id].max ? null : BB.price(id, p); },
      buy(id) { const D = data(), p = D.up[id]; if (p >= BB.UPS[id].max) return false; const c = BB.price(id, p); if (D.crowns < c) return false; D.crowns -= c; D.up[id] = p + 1; put(D); return true; },
      buyMax(id) { let k = 0; while (P.buy(id)) k++; return k; },
      setOpt(k, v) { const D = data(); D.opts[k] = v; put(D); },
      give(c) { const D = data(); D.crowns += c; put(D); }, // (Dev tools only)
    };
    return P;
  };
})(globalThis);
