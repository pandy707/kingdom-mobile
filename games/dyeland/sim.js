/* Dye Land - the rules. Seeded, no drawing and no sound: the same seed and the same plays give the same match.
   DL.makeMatch({ seed, world }) -> Z. Call Z.step(1/60). Things that happened are in Z.events (the screen empties it). */
(function (root) {
  'use strict';
  const DL = root.DL, { C, R, S, BW, BH } = DL;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  DL.rng = (a) => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // the numbers a match is timed with: how long, the fast end, the extra time, and how many buildings at once
  DL.times = () => [DL.MATCH, DL.LAST, DL.SUDDEN, DL.MAX_WORKSHOPS];
  const OLD_TIMES = [180, 30, 30, 3]; // (matches recorded before K6-I do not say)
  DL.makeMatch = function (o) {
    o = o || {};
    const UNITS = o.units || DL.UNITS; // (an old match is watched with the numbers it was played with)
    const [MATCH, LAST, SUDDEN, MAX_SHOPS] = o.times || DL.times(); // (an old match is watched with its own clock and its own limit)
    const harsh = o.harsh !== false;
    const k7m = o.k7m !== false; /* (K7-M) false = the rules before K7-M (a Splash Pot never hurt fliers) */
    const k7l = o.k7l !== false; // (K7-L) false = the rules before K7-L (only every last tile won at once)
    const k7j = o.k7j !== false; // (K7-J) false = the rules before K7-J (a Crab dyes a small trail, shots aim at the middle of a bee swarm)
    const k7i = o.k7i !== false; // (K7-I) false = the rules before K7-I (vat every 2 s, snap reach 12, shots never hit fliers), for older recordings // (K6-U) false = the rules before K6-U (front-line placing, a Bellows that hardly hurt), for older recordings
    const world = DL.WORLDS[o.world || 0], rnd = DL.rng((o.seed || 1) * 7919 + 17), fxr = DL.rng(99);
    const Z = { w: o.world || 0, T: 0, clock: MATCH, long: MATCH, hot: LAST, maxShops: MAX_SHOPS, sudden: false, over: 0, win: -1, full: false, ents: [], shots: [], fx: [], vis: [], tideT: -1, stat: { plays: [[], []], lost: [0, 0], dyed: 0 }, events: [], tiles: [], vat: [DL.VAT.start, DL.VAT.start], aim: [null, null], last: [null, null], rnd, nextId: 1 };
    // Everything needed to play the match again: who played what after how many steps, and how long the steps were.
    const film = Z.film = { seed: o.seed || 1, world: Z.w, decks: [0, 1].map((t) => ((o.decks && o.decks[t]) || DL.DECK).slice()), n: 0, plays: [], dts: [] };
    const canHit = (e) => UNITS[e.k].kind !== 'fly' && UNITS[e.k].kind !== 'toss' && !e.under; // fliers, thrown things and diggers can't be hurt
    const canShoot = (e) => (k7i ? UNITS[e.k].kind !== 'toss' && !e.under : canHit(e)); // (K7-I) shots (pins, seeds) hit fliers as well
    // (K7-J) how near a shot is to a unit; Bobbin Bees are three bees circling the middle, so a shot hits the nearest bee
    const near = (e, x, y) => { if (!k7j || e.k !== 'bees') return Math.hypot(e.x - x, e.y - y); let m = 1e9; for (let i = 0; i < 3; i++) { const b = e.age * 2.5 * (e.t ? -1 : 1) + i * Math.PI * 2 / 3, r = 10 + e.age * 10; m = Math.min(m, Math.hypot(e.x + Math.cos(b) * r - x, e.y + Math.sin(b) * r - y)); } return m; };
    const inBlock = (c, r) => world.blocks.some((b) => c >= b[0] && c < b[0] + 3 && r >= b[1] && r < b[1] + 3);
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) Z.tiles.push({ c, r, x: c * S + S / 2, y: r * S + S / 2, o: inBlock(c, r) ? -1 : r < R / 2 ? 1 : 0, born: -99, hit: -9, v: fxr() });
    Z.hands = [0, 1].map((t) => { const a = ((o.decks && o.decks[t]) || DL.DECK).slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }); // 0-3 in hand, 4 is next, 5 waits
    const at = Z.at = (x, y) => { const c = Math.floor(x / S), r = Math.floor(y / S); return c < 0 || r < 0 || c >= C || r >= R ? null : Z.tiles[r * C + c]; };
    // (K7-K) t given: a walker of team t, which also bounces off the other side's zipped seam
    const solid = Z.solid = (x, y, t) => { const q = at(x, y); return !q || q.o < 0 || (t != null && q.zip > Z.T && q.zt !== t); };
    const ev = (k, d) => { if (Z.events.length < 80) Z.events.push(Object.assign({ k }, d)); };

    Z.count = (t) => { let n = 0; for (const q of Z.tiles) if (q.o === t) n++; return n; };
    Z.share = () => { const a = Z.count(0), b = Z.count(1); return a / (a + b); };
    Z.isSet = (q) => Z.T - q.born > DL.SET_AFTER;
    let dyed = 0; // rival tiles dyed since the running unit's turn began (it wears runners out)
    // One touch of dye on one tile. A set tile loses its setting on the first touch and changes on the second.
    Z.touch = function (q, t, strong) { // strong: goes straight through set dye (pods, pins, and whatever a unit walks right over)
      if (!q || q.o < 0 || q.o === t || Z.T - q.hit < DL.TOUCH_GAP) return 0;
      if ((q.hole > Z.T && q.ht !== t) || (q.zip > Z.T && q.zt !== t)) return 0; // (K7-K) the rival can't dye a moth's hole or a seam (its maker can)
      q.hit = Z.T;
      if (!strong && Z.isSet(q)) { q.born = Z.T - DL.SET_AFTER / 2; return 0; }
      q.o = t; q.born = Z.T; dyed++; if (t === 0) Z.stat.dyed++; return 1;
    };
    function drop(x, y, t, n) { for (let i = 0; i < n && Z.fx.length < 180; i++) Z.fx.push({ x, y, vx: (fxr() - 0.5) * 90, vy: -30 - fxr() * 70, g: y + 4 + fxr() * 6, t, a: 0 }); }
    // Only for the eyes: rings, smoke and stars. The rules never read these.
    function vis(k, x, y, t, r, l) { if (Z.vis.length < 90) Z.vis.push({ k, x, y, t, r: r || 12, l: l || 0.4, a: 0, s: fxr() }); }
    function shoot(k, t, x, y, a, left, by) { Z.shots.push({ k, t, by, x, y, vx: Math.cos(a) * 95, vy: Math.sin(a) * 95, left, x0: x, y0: y, d: 0 }); }
    function roam(e, sp) { const nx = e.x + Math.cos(e.a) * sp, ny = e.y + Math.sin(e.a) * sp; if (solid(nx, e.y, e.t)) e.a = Math.PI - e.a; else e.x = nx; if (solid(e.x, ny, e.t)) e.a = -e.a; else e.y = ny; e.flip = Math.cos(e.a) < 0; }
    // (K7-K) a few steps towards g, round whatever is in the way (Thimble Ants)
    function toward(e, g, sp) { const a = Math.atan2(g.y - e.y, g.x - e.x); for (const off of [0, 0.8, -0.8, 1.5, -1.5, 2.2, -2.2]) { const nx = e.x + Math.cos(a + off) * sp, ny = e.y + Math.sin(a + off) * sp; if (!solid(nx, ny, e.t)) { e.x = nx; e.y = ny; e.flip = Math.cos(a + off) < 0; return; } } }
    // strong: true = everywhere, a number = within that many pixels of the middle (a unit's own path)
    Z.splash = function (x, y, r, t, dmg, strong) {
      let n = 0;
      for (let b = Math.max(0, Math.floor((y - r) / S)); b <= Math.min(R - 1, Math.floor((y + r) / S)); b++) for (let a = Math.max(0, Math.floor((x - r) / S)); a <= Math.min(C - 1, Math.floor((x + r) / S)); a++) { const d = Math.hypot(a * S + S / 2 - x, b * S + S / 2 - y); if (d <= r) n += Z.touch(Z.tiles[b * C + a], t, strong === true || d <= strong); }
      if (dmg) for (const e of Z.ents) if (e.t !== t && canHit(e) && Math.hypot(e.x - x, e.y - y) < r + 5) { e.hp -= dmg; e.hurt = 0.12; }
      if (n && fxr() < 0.5) drop(x, y, t, 2);
      if (r > 16 && n) vis('ring', x, y, t, r + 6);
      return n;
    };
    // Cards face the rival, except in the last quarter before the rival's end (DL.TURN): there they face back. A drag only tilts them.
    Z.facing = (y, t) => (t ? (y > BH * DL.TURN ? -1 : 1) : (y < BH * (1 - DL.TURN) ? 1 : -1)) * Math.PI / 2;
    Z.turn = (y, a, t) => { const f = Z.facing(y, t); if (!Number.isFinite(a)) return f; const d = Math.atan2(Math.sin(a - f), Math.cos(a - f)); return f + clamp(d, -DL.TILT, DL.TILT); };
    // (K6-U) Room to place: your colour, with no rival dye within DL.PLACE.gap tiles (the front line is no place for a new card).
    Z.room = (t, q) => { if (!q || q.o !== t) return false; if (!harsh) return true; const g = DL.PLACE.gap; for (let r = Math.max(0, q.r - g); r <= Math.min(R - 1, q.r + g); r++) for (let c = Math.max(0, q.c - g); c <= Math.min(C - 1, q.c + g); c++) if (Z.tiles[r * C + c].o === 1 - t) return false; return true; };
    // Where a card would go: thrown ones on the closest tile of the cloth; others on a tile with room, at most DL.PLACE.reach away,
    // or else the tile right under the point (so Z.why can say what is wrong with it).
    Z.snap = (t, x, y, k) => {
      let b = null, bd = 1e9;
      if (k && UNITS[k].kind === 'toss') { for (const q of Z.tiles) if (q.o >= 0) { const d = (q.x - x) ** 2 + (q.y - y) ** 2; if (d < bd) { bd = d; b = q; } } return b; }
      const re = k7i ? DL.PLACE.reach : 12; bd = re * re;
      for (let r = Math.max(0, Math.floor((y - re) / S)); r <= Math.min(R - 1, Math.floor((y + re) / S)); r++) for (let c = Math.max(0, Math.floor((x - re) / S)); c <= Math.min(C - 1, Math.floor((x + re) / S)); c++) { const q = Z.tiles[r * C + c], d = (q.x - x) ** 2 + (q.y - y) ** 2; if (d <= bd && Z.room(t, q)) { bd = d; b = q; } }
      return b || at(clamp(x, 0, BW - 1), clamp(y, 0, BH - 1));
    };
    Z.workshops = (t) => Z.ents.filter((e) => e.t === t && UNITS[e.k].kind === 'shop').length;
    // Buildings never leave by themselves. With a hand of only buildings and no room, the next one takes the oldest one's place.
    Z.jammed = (t) => Z.workshops(t) >= MAX_SHOPS && Z.hands[t].slice(0, 4).every((k) => UNITS[k].kind === 'shop');
    // Why a card can't be played there ('' = it can).
    Z.why = function (t, k, x, y) {
      const q = at(x, y);
      if (Z.over) return 'The match is over';
      if (Z.hands[t].indexOf(k) < 0 || Z.hands[t].indexOf(k) > 3) return 'Not in your hand';
      if (Z.vat[t] < UNITS[k].cost) return 'Not enough dye';
      if (UNITS[k].kind === 'shop' && Z.workshops(t) >= MAX_SHOPS && !Z.jammed(t)) return 'Only ' + MAX_SHOPS + ' buildings';
      if (UNITS[k].kind === 'toss') return q && q.o >= 0 ? '' : 'Throw it on the cloth';
      if (!q || q.o !== t) return 'Place on your colour';
      if (!Z.room(t, q)) return 'Too close to rival dye';
      return '';
    };
    // Put a unit on the cloth for free (cards use Z.play).
    Z.spawn = function (t, k, x, y, a) {
      const U = UNITS[k], mk = (b) => Z.ents.push({ id: Z.nextId++, t, k, m: U.m || 1, x, y, a: b, hp: U.hp, mhp: U.hp, age: 0, cd: 0.3, hop: 0, left: 220, hurt: 0, flip: Math.cos(b) < 0 });
      if (k === 'flock') for (let i = -2; i <= 2; i++) mk(a + i * 0.22); else if (k === 'ants') for (let i = 0; i < 4; i++) { mk(a); const n = Z.ents[Z.ents.length - 1]; n.x = clamp(x + (i - 1.5) * 6, 4, BW - 4); n.y = y + (i % 2) * 4; n.cd = 0.3 + i * 0.25; n.x0 = n.x; n.y0 = n.y; } else mk(a);
      const e = Z.ents[Z.ents.length - 1]; if (k !== 'ants') { e.x0 = x; e.y0 = y; }
      drop(x, y, t, 8); vis('poof', x, y, t, 22, 0.45); vis('ring', x, y, t, 26);
    };
    Z.play = function (t, k, x, y, a) {
      if (Z.why(t, k, x, y)) return false;
      film.plays.push([film.n, t, k, x, y, Number.isFinite(a) ? a : null]);
      a = UNITS[k].aim ? Z.turn(y, a, t) : Z.facing(y, t);
      if (Z.jammed(t)) { const o = Z.ents.find((e) => e.t === t && UNITS[e.k].kind === 'shop'); if (o) { o.gone = 1; vis('poof', o.x, o.y, t, 24, 0.5); Z.ents = Z.ents.filter((e) => e !== o); } }
      Z.vat[t] -= UNITS[k].cost; Z.spawn(t, k, x, y, a);
      Z.last[t] = { k, x, y, T: Z.T }; Z.hands[t].push(Z.hands[t].splice(Z.hands[t].indexOf(k), 1)[0]);
      Z.stat.plays[t].push(k); ev('play', { t, unit: k }); return true;
    };

    const ACT = {
      snail(e, t, dt) { const sp = 30 * dt, nx = e.x + Math.cos(e.a) * sp, ny = e.y + Math.sin(e.a) * sp; if (solid(nx, e.y, t)) e.a = Math.PI - e.a; else e.x = nx; if (solid(e.x, ny, t)) e.a = -e.a; else e.y = ny; e.flip = Math.cos(e.a) < 0; Z.splash(e.x, e.y, 18 * e.m, t, 14 * dt, 14); },
      crab(e, t, dt) {
        let g = null, bd = 1e9; for (const q of Z.ents) if (q.t !== t && q.hp > 0 && canHit(q) && dist(q, e) < bd) { bd = dist(q, e); g = q; }
        if (!g) { if (!e.goal || dist(e.goal, e) < 12 || e.goal.o !== 1 - t) { const f = Z.tiles.filter((q) => q.o === 1 - t).sort((a, b) => dist(a, e) - dist(b, e)); e.goal = f[Math.min(f.length - 1, rnd() * 40 | 0)]; } g = e.goal; bd = 99; }
        if (g && bd > 22) { const a = Math.atan2(g.y - e.y, g.x - e.x); for (const off of [0, 0.8, -0.8, 1.5, -1.5, 2.2, -2.2]) { const nx = e.x + Math.cos(a + off) * (bd === 99 ? 9 : 28) * dt, ny = e.y + Math.sin(a + off) * (bd === 99 ? 9 : 28) * dt; if (!solid(nx, ny, t)) { e.x = nx; e.y = ny; e.flip = Math.cos(a + off) < 0; break; } } }
        else if (g && e.cd <= 0) { e.cd = 0.6; g.hp -= UNITS[g.k].kind === 'shop' ? 11 : 4; g.hurt = 0.15; drop(g.x, g.y, t, 4); ev('pinch', { t }); }
        if (!k7j) Z.splash(e.x, e.y, 8 * e.m, t, 0, true); // (K7-J) it only pinches now
      },
      frog(e, t, dt) {
        if (e.hop > 0) { e.hop -= dt; e.x = clamp(e.x + e.vx * dt, 10, BW - 10); e.y = clamp(e.y + e.vy * dt, 10, BH - 10); if (world.wind) e.x = clamp(e.x + Z.wind * dt, 10, BW - 10); if (e.hop <= 0) { Z.splash(e.x, e.y, 27 * e.m, t, UNITS.frog.dmg == null ? 26 : UNITS.frog.dmg, 18); drop(e.x, e.y, t, 8); e.cd = 0.34; ev('splash', { t }); } }
        else if (e.cd <= 0) { if ((e.x < 14 && Math.cos(e.a) < 0) || (e.x > BW - 14 && Math.cos(e.a) > 0)) e.a = Math.PI - e.a; if ((e.y < 14 && Math.sin(e.a) < 0) || (e.y > BH - 14 && Math.sin(e.a) > 0)) e.a = -e.a; const a = e.a + (rnd() - 0.5) * 0.9; e.vx = Math.cos(a) * 62; e.vy = Math.sin(a) * 62; e.hop = 0.5; e.flip = e.vx < 0; }
      },
      flock(e, t, dt) { const sp = 44 * dt, nx = e.x + Math.cos(e.a) * sp, ny = e.y + Math.sin(e.a) * sp; if (solid(nx, ny, t)) e.a += 1.9; else { e.x = nx; e.y = ny; } e.flip = Math.cos(e.a) < 0; e.dry = e.hp < e.mhp * 0.3 ? 1 : 0; Z.splash(e.x, e.y, 10 * e.m, t, 10 * dt, true); },
      // It heats up, then boils over: a wave of dye runs out all round, a bit further every time.
      kettle(e, t, dt) {
        e.heat = (e.heat == null ? 1.3 : e.heat) + dt; if (fxr() < 0.04) drop(e.x, e.y - 12, t, 1);
        if (e.heat >= 2.6) { e.heat = 0; e.boils = (e.boils || 0) + 1; e.spill = 4; e.pulse = 0.5; drop(e.x, e.y - 10, t, 16); vis('poof', e.x, e.y - 10, t, 24, 0.5); ev('boil', { t }); }
        if (!e.spill) return; const r0 = e.spill, r1 = Math.min(56, 30 + e.boils * 8) * e.m; e.spill += 110 * dt;
        for (const q of Z.tiles) { const d = dist(q, e); if (d <= e.spill && d > r0 - 8 && d <= r1) Z.touch(q, t, true); } if (e.spill > r1 + 8) e.spill = 0;
      },
      // one whole sweep, a rest, then one whole sweep back
      spider(e, t, dt) { const n = Math.floor(e.age / 2.2), p = Math.min(1, (e.age - n * 2.2) / 1.1), was = e.swing, s = p * p * (3 - 2 * p); if (e.n !== n) { e.n = n; ev('swing', { t }); } e.swing = e.a + (n % 2 ? 1 - 2 * s : 2 * s - 1) * 0.85; e.sweep = was == null ? 0 : e.swing - was; e.len = 12; for (let d = 12; d < 104 * e.m; d += 6) { const x = e.x + Math.cos(e.swing) * d, y = e.y + Math.sin(e.swing) * d; if (solid(x, y)) break; Z.touch(at(x, y), t, true); e.len = d; for (const q of Z.ents) if (q.t !== t && canHit(q) && Math.hypot(q.x - x, q.y - y) < 9) { q.hp -= 30 * dt; q.hurt = 0.1; } } },
      bellows(e, t, dt) {
        if (e.cd <= 0) { e.cd = 2; e.puff = 0; e.hit = {}; ev('puff', { t }); }
        if (!harsh) { if (e.puff == null || e.puff >= 0.6) return; e.puff += dt; const d = 14 + e.puff * 135; for (let i = -3; i <= 3; i++) { const b = e.a + i * 0.14; Z.splash(e.x + Math.cos(b) * d + (world.wind ? Z.wind * e.puff * 2 : 0), e.y + Math.sin(b) * d, 8 * e.m, t, 0); } for (const q of Z.ents) if (q.t !== t && UNITS[q.k].kind === 'walk') { const a = Math.atan2(q.y - e.y, q.x - e.x); if (Math.abs(Math.atan2(Math.sin(a - e.a), Math.cos(a - e.a))) < 0.5 && Math.abs(dist(q, e) - d) < 14) { const nx = q.x + Math.cos(a) * 110 * dt, ny = q.y + Math.sin(a) * 110 * dt; if (!solid(nx, ny)) { q.x = nx; q.y = ny; } q.hp -= 40 * dt; q.hurt = 0.1; } } return; } // (the old Bellows, word for word)
        if (e.puff == null || e.puff >= 0.6) return;
        e.puff += dt; const d = 14 + e.puff * 135;
        for (let i = -3; i <= 3; i++) { const b = e.a + i * 0.14; Z.splash(e.x + Math.cos(b) * d + (world.wind ? Z.wind * e.puff * 2 : 0), e.y + Math.sin(b) * d, 8 * e.m, t, 0); }
        // (K6-U) each puff hurts every rival unit it reaches once (buildings too), and blows walkers back
        for (const q of Z.ents) if (q.t !== t && canHit(q)) { const a = Math.atan2(q.y - e.y, q.x - e.x); if (Math.abs(Math.atan2(Math.sin(a - e.a), Math.cos(a - e.a))) < 0.5 && Math.abs(dist(q, e) - d) < 14) { if (UNITS[q.k].kind === 'walk') { const nx = q.x + Math.cos(a) * 110 * dt, ny = q.y + Math.sin(a) * 110 * dt; if (!solid(nx, ny)) { q.x = nx; q.y = ny; } } if (!e.hit[q.id]) { e.hit[q.id] = 1; q.hp -= UNITS.bellows.dmg == null ? 6 : UNITS.bellows.dmg; q.hurt = 0.15; drop(q.x, q.y, t, 4); } } }
      },
      crane(e, t, dt) { e.x += (Math.cos(e.a) * 85 + (world.wind ? Z.wind : 0)) * dt; e.y += Math.sin(e.a) * 85 * dt; if (e.cd <= 0) { e.cd = 0.24; Z.splash(e.x, e.y, 20 * e.m, t, 22, true); drop(e.x, e.y, t, 5); ev('splash', { t }); } if (e.x < -30 || e.y < -30 || e.x > BW + 30 || e.y > BH + 30) e.gone = 1; },
    };

    Object.assign(ACT, {
      hog(e, t, dt) { roam(e, 26 * dt); Z.splash(e.x, e.y, 9 * e.m, t, 0, true); if (e.cd <= 0) { e.cd = 1.7 / e.m; e.pulse = 0.3; for (let i = 0; i < 8; i++) shoot('pin', t, e.x, e.y, e.a + i * Math.PI / 4, 58, e); ev('pins', { t }); } },
      mole(e, t, dt) {
        if (e.stage == null) { e.stage = 1.5; e.under = 1; }
        e.stage -= dt;
        if (e.under) { const nx = e.x + Math.cos(e.a) * 52 * dt, ny = e.y + Math.sin(e.a) * 52 * dt; if (nx < 10 || nx > BW - 10) e.a = Math.PI - e.a; else e.x = nx; if (ny < 10 || ny > BH - 10) e.a = -e.a; else e.y = ny; e.flip = Math.cos(e.a) < 0; if (fxr() < 0.2) vis('dirt', e.x, e.y + 6, t, 6, 0.5); if (e.stage <= 0) { e.under = 0; e.stage = 0.9; e.pops = (e.pops || 0) + 1; e.pulse = 0.4; Z.splash(e.x, e.y, 30 * e.m, t, 45, true); drop(e.x, e.y, t, 12); vis('poof', e.x, e.y, t, 26, 0.5); ev('splash', { t }); } }
        else if (e.stage <= 0) { e.under = 1; e.stage = 1.3; vis('poof', e.x, e.y, t, 16); }
      },
      pot(e, t) { if (e.age < 0.75) return; e.gone = 1; Z.splash(e.x, e.y, 34 * e.m, t, UNITS.pot.dmg == null ? 30 : UNITS.pot.dmg, true); drop(e.x, e.y, t, 22); if (k7m) { const d = UNITS.pot.dmg == null ? 30 : UNITS.pot.dmg; for (const f of Z.ents) if (f.t !== t && UNITS[f.k].kind === 'fly' && !f.under && near(f, e.x, e.y) < 34 * e.m + 5) { f.hp -= d; f.hurt = 0.12; } } vis('poof', e.x, e.y, t, 30, 0.5); vis('star', e.x, e.y, t, 24, 0.35); vis('ring', e.x, e.y, t, 34 * e.m + 6, 0.5); ev('crash', { t }); },
      otter(e, t, dt) { roam(e, 15 * dt); Z.splash(e.x, e.y, 10 * e.m, t, 0, true); if (e.cd <= 0) { e.cd = 0.6; let n = 0; for (const q of Z.tiles) if (q.o === t && !Z.isSet(q) && Z.T - q.born > 0.4 && dist(q, e) < 40) { q.born = Z.T - DL.SET_AFTER - 0.01; if (n++ % 6 === 0) vis('shine', q.x, q.y, t, 4, 0.5); } for (const f of Z.ents) if (f.t === t && f !== e && f.hp > 0 && canHit(f) && f.hp < f.mhp && dist(f, e) < 46) { f.hp = Math.min(f.mhp, f.hp + 4); vis('heal', f.x, f.y - 12, t, 5, 0.6); } vis('bubble', e.x + (fxr() - 0.5) * 24, e.y - 6, t, 4, 0.9); } },
      jelly(e, t, dt) { e.x += (Math.cos(e.a) * 27 + (world.wind ? Z.wind : 0)) * dt; e.y += Math.sin(e.a) * 27 * dt; if ((e.x < 8 && Math.cos(e.a) < 0) || (e.x > BW - 8 && Math.cos(e.a) > 0)) e.a = Math.PI - e.a; if ((e.y < 8 && Math.sin(e.a) < 0) || (e.y > BH - 8 && Math.sin(e.a) > 0)) e.a = -e.a; e.x = clamp(e.x, 2, BW - 2); e.y = clamp(e.y, 2, BH - 2); if (e.cd <= 0) { e.cd = 0.38; e.pulse = 0.2; Z.splash(e.x, e.y, 16 * e.m, t, 9, 12); drop(e.x, e.y - 14, t, 2); } },
      bees(e, t, dt) { for (let i = 0; i < 3; i++) { const b = e.age * 2.5 * (t ? -1 : 1) + i * Math.PI * 2 / 3, r = 10 + e.age * 10; Z.splash(e.x + Math.cos(b) * r, e.y + Math.sin(b) * r, 8 * e.m, t, 12 * dt, true); } },
      cloud(e, t, dt) { e.x = clamp(e.x + (Math.cos(e.a) * 24 + (world.wind ? Z.wind : 0)) * dt, 4, BW - 4); e.y = clamp(e.y + Math.sin(e.a) * 24 * dt, 4, BH - 4); if (e.cd <= 0) { e.cd = 0.11 / e.m; const b = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 32, x = e.x + Math.cos(b) * r, y = e.y + Math.sin(b) * r; Z.splash(x, y, 9, t, 10, true); vis('rain', x, y, t, 4, 0.22); } },
      puff(e, t) { const n = e.age > 1.8 ? 1 + Math.floor((e.age - 1.8) / 4) : 0; if (n > (e.bursts || 0)) { e.bursts = n; e.pulse = 0.4; for (let i = 0; i < 18; i++) { const b = i * Math.PI / 9 + rnd() * 0.4, r = 26 + rnd() * 62; Z.shots.push({ k: 'seed', t, r: 11 * e.m, x: e.x, y: e.y, x0: e.x, y0: e.y, tx: clamp(e.x + Math.cos(b) * r, 4, BW - 4), ty: clamp(e.y + Math.sin(b) * r, 4, BH - 4), d: 0 }); } ev('puff', { t }); } },
      drum(e, t, dt) {
        if (e.cd <= 0) { e.cd = 2.7; e.ring = 6; e.pulse = 0.3; e.hit = {}; ev('drum', { t }); }
        if (!e.ring) return; e.ring += 120 * dt; if (e.ring > 56 * e.m) { e.ring = 0; return; }
        for (const q of Z.tiles) if (Math.abs(dist(q, e) - e.ring) < 6) Z.touch(q, t);
        for (const q of Z.ents) if (q.t !== t && UNITS[q.k].kind === 'walk' && canHit(q) && !e.hit[q.id] && Math.abs(dist(q, e) - e.ring) < 10) { e.hit[q.id] = 1; q.stun = 0.9; q.hp -= 16; q.hurt = 0.15; }
      },
    });

    // (K7-K) the six new units. Numbers in DL.TUNE (and UNITS); none of this runs unless one of them is out.
    const TU = DL.TUNE, holes = []; // holes still open
    Object.assign(ACT, {
      // slow; every so often the 3 x 3 tiles under it turn yours, set dye too
      turtle(e, t, dt) { roam(e, TU.turtle.speed * dt); if (e.cd <= 0) { e.cd = TU.turtle.every / e.m; e.pulse = 0.4; const c = Math.floor(e.x / S), r = Math.floor(e.y / S); let n = 0; for (let j = r - 1; j <= r + 1; j++) for (let i = c - 1; i <= c + 1; i++) if (i >= 0 && j >= 0 && i < C && j < R) n += Z.touch(Z.tiles[j * C + i], t, true); if (n) { drop(e.x, e.y, t, 6); vis('ring', e.x, e.y, t, 20, 0.4); ev('splash', { t }); } } },
      // one ant: to the nearest fresh rival tile, takes it (blank), carries it home to the vat
      ants(e, t, dt) {
        if (e.cd > 0) return; const sp = TU.ants.speed * dt, ok = (q) => q && q.o === 1 - t && !Z.isSet(q) && !(q.zip > Z.T) && !(q.hole > Z.T);
        if (!e.dry) {
          if (!ok(e.goal)) { let f = Z.tiles.filter(ok); if (!f.length) f = Z.tiles.filter((q) => q.o === 1 - t); f.sort((a, b) => dist(a, e) - dist(b, e)); e.goal = f[Math.min(f.length - 1, rnd() * 6 | 0)] || null; }
          if (!e.goal) return; toward(e, e.goal, sp);
          if (dist(e.goal, e) < 6 && ok(e.goal)) { const q = e.goal; q.o = 2; q.born = Z.T; q.hit = Z.T; e.dry = 1; e.goal = null; drop(q.x, q.y, 1 - t, 3); ev('pinch', { t }); }
        } else {
          toward(e, { x: e.x0, y: e.y0 }, sp);
          if (Math.hypot(e.x - e.x0, e.y - e.y0) < 8) { Z.vat[t] = Math.min(DL.VAT.max, Z.vat[t] + TU.ants.give); e.dry = 0; e.trips = (e.trips || 0) + 1; vis('shine', e.x, e.y - 8, t, 6, 0.5); if (e.trips >= TU.ants.trips) e.gone = 1; }
        }
      },
      // throws a disc the way it faces
      disc(e, t) { if (e.cd <= 0) { e.cd = TU.disc.every; e.pulse = 0.3; const v = TU.disc.speed; Z.shots.push({ k: 'disc', t, x: e.x, y: e.y - 4, vx: Math.cos(e.a) * v, vy: Math.sin(e.a) * v, left: TU.disc.reach, b: TU.disc.bounces, hit: {}, m: e.m }); ev('pins', { t }); } },
      // blooms a small spot now and then (its vat bonus is in Z.step)
      garden(e, t) { if (e.cd <= 0) { e.cd = TU.garden.bloom; e.pulse = 0.4; const b = rnd() * Math.PI * 2, r = 14 + rnd() * 24, x = clamp(e.x + Math.cos(b) * r, 4, BW - 4), y = clamp(e.y + Math.sin(b) * r, 4, BH - 4); Z.splash(x, y, 11 * e.m, t, 0, true); vis('poof', x, y, t, 14, 0.4); ev('puff', { t }); } },
      // straight on until an edge or a block; the seam behind it stops rival walkers and rival dye
      zipper(e, t, dt) {
        const sp = TU.zipper.speed * dt, nx = e.x + Math.cos(e.a) * sp, ny = e.y + Math.sin(e.a) * sp;
        if (nx < 4 || nx > BW - 4 || ny < 4 || ny > BH - 4 || solid(nx, ny, t)) { e.gone = 1; vis('poof', e.x, e.y, t, 18, 0.4); return; }
        e.x = nx; e.y = ny; e.flip = Math.cos(e.a) < 0; Z.splash(e.x, e.y, 6 * e.m, t, 0, true);
        for (let j = Math.floor((e.y - 7) / S); j <= Math.floor((e.y + 7) / S); j++) for (let i = Math.floor((e.x - 7) / S); i <= Math.floor((e.x + 7) / S); i++) { const q = i >= 0 && j >= 0 && i < C && j < R ? Z.tiles[j * C + i] : null; if (q && q.o === t && Math.hypot(q.x - e.x, q.y - e.y) < 8) { q.zip = Z.T + TU.zipper.seam; q.zt = t; } }
      },
      // wavy flight; rival dye under it becomes a hole: nobody's, and no dye takes for a while
      moth(e, t, dt) {
        const a = e.a + Math.sin(e.age * 2.6) * 0.7; e.x += (Math.cos(a) * TU.moth.speed + (world.wind ? Z.wind : 0)) * dt; e.y += Math.sin(a) * TU.moth.speed * dt; e.flip = Math.cos(a) < 0;
        if ((e.x < 8 && Math.cos(e.a) < 0) || (e.x > BW - 8 && Math.cos(e.a) > 0)) e.a = Math.PI - e.a; if ((e.y < 8 && Math.sin(e.a) < 0) || (e.y > BH - 8 && Math.sin(e.a) > 0)) e.a = -e.a; e.x = clamp(e.x, 2, BW - 2); e.y = clamp(e.y, 2, BH - 2);
        if (e.cd <= 0) { e.cd = 0.12; let n = 0; for (const q of Z.tiles) if (q.o === 1 - t && Math.hypot(q.x - e.x, q.y - e.y) < 8 * e.m) { q.o = 2; q.born = Z.T; q.hit = Z.T; q.hole = Z.T + TU.moth.hole; q.ht = t; q.zip = 0; holes.push(q); n++; } if (n) drop(e.x, e.y, 1 - t, 1); }
      },
    });

    function finish(win, full) { Z.over = 0.001; Z.win = win; Z.full = !!full; Z.aim[0] = Z.aim[1] = null; ev('over', { t: win }); }
    // Dyeing rival land wears a runner out. That is not a pop: the rival gets nothing for it.
    function wearOut(e) { const w = UNITS[e.k].wear; if (!w || !dyed || e.hp <= 0) return; e.hp -= e.mhp * dyed / w; if (e.hp <= 0) { e.worn = 1; e.gone = 1; } }
    Z.step = function (dt) {
      if (!Z.over) { film.n++; const l = film.dts[film.dts.length - 1]; if (l && l[0] === dt) l[1]++; else film.dts.push([dt, 1]); }
      Z.T += dt;
      for (const f of Z.fx) { f.a += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 260 * dt; }
      Z.fx = Z.fx.filter((f) => f.a < 1 && f.y < f.g);
      if (Z.over) { Z.over += dt; for (const v of Z.vis) v.a += dt; return; }
      for (const v of Z.vis) v.a += dt;
      Z.vis = Z.vis.filter((v) => v.a < v.l);
      const before = Z.clock; Z.clock -= dt;
      const fast = Z.sudden || Z.clock <= LAST;
      if (!Z.sudden && before > LAST && Z.clock <= LAST) ev('last');
      Z.wind = (world.wind || 0) * (Math.sin(Z.T * 0.35) >= 0 ? 1 : -1); // it turns every 9 seconds
      for (const t of [0, 1]) Z.vat[t] = Math.min(DL.VAT.max, Z.vat[t] + dt / (k7i ? DL.VAT.every : 2) * (fast ? 2 : 1) * (Z.ents.some((e) => e.t === t && e.k === 'garden') ? DL.TUNE.garden.vat : 1)); // (K7-K) a Dye Garden: faster
      if (world.lantern) for (const b of world.blocks) { const n = [0, 0]; for (const q of Z.tiles) if (q.o >= 0 && q.c >= b[0] - 1 && q.c <= b[0] + 3 && q.r >= b[1] - 1 && q.r <= b[1] + 3) n[q.o]++; for (const t of [0, 1]) if (n[t] && !n[1 - t]) Z.vat[t] = Math.min(DL.VAT.max, Z.vat[t] + dt * world.lantern); }
      // half the steps run back to front, so neither side always moves first
      const list = Z.ents.slice(); if ((Z.T * 60 | 0) & 1) list.reverse();
      for (const e of list) { if (e.hp <= 0) continue; e.age += dt; e.cd -= dt; e.hurt -= dt; if (e.pulse > 0) e.pulse -= dt; dyed = 0; if (e.stun > 0) e.stun -= dt; else ACT[e.k](e, e.t, world.fast && UNITS[e.k].kind === 'walk' ? dt * world.fast : dt); wearOut(e); if (UNITS[e.k].life && e.age > UNITS[e.k].life) e.gone = 1; }
      for (const e of Z.ents) if (e.worn) { drop(e.x, e.y, e.t, 8); vis('poof', e.x, e.y, e.t, 18, 0.5); } else if (e.hp <= 0) { Z.stat.lost[e.t]++; drop(e.x, e.y, e.t, 12); vis('poof', e.x, e.y, e.t, 24, 0.5); vis('star', e.x, e.y, e.t, 20, 0.35); ev('pop', { t: e.t, unit: e.k }); }
      Z.ents = Z.ents.filter((e) => e.hp > 0 && !e.gone);
      for (const p of Z.shots) {
        if (p.k === 'pin') { p.x += p.vx * dt; p.y += p.vy * dt; p.left -= 95 * dt; const q = at(p.x, p.y); if (p.left <= 0 || !q || q.o < 0) { p.done = 1; vis('spark', p.x, p.y, p.t, 4, 0.2); continue; } dyed = 0; Z.splash(p.x, p.y, 7.5, p.t, 0, true); if (p.by) wearOut(p.by); for (const e of Z.ents) if (e.t !== p.t && canShoot(e) && near(e, p.x, p.y) < 11) { e.hp -= 14; e.hurt = 0.12; p.done = 1; } }
        else if (p.k === 'disc') { // (K7-K) bounces off edges and blocks; dyes a line, set dye too; hurts each unit once
          const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt; if (nx < 2 || nx > BW - 2 || solid(nx, p.y)) { p.vx = -p.vx; p.b--; } else p.x = nx; if (ny < 2 || ny > BH - 2 || solid(p.x, ny)) { p.vy = -p.vy; p.b--; } else p.y = ny;
          p.left -= Math.hypot(p.vx, p.vy) * dt; if (p.b < 0 || p.left <= 0) { p.done = 1; vis('spark', p.x, p.y, p.t, 6, 0.3); continue; }
          Z.splash(p.x, p.y, 6 * (p.m || 1), p.t, 0, true); for (const e of Z.ents) if (e.t !== p.t && canShoot(e) && !p.hit[e.id] && near(e, p.x, p.y) < 11) { p.hit[e.id] = 1; e.hp -= UNITS.disc.dmg == null ? 12 : UNITS.disc.dmg; e.hurt = 0.12; }
        }
        else { p.d += dt / 0.95; p.x = p.x0 + (p.tx - p.x0) * p.d; p.y = p.y0 + (p.ty - p.y0) * p.d; if (p.d >= 1) { p.done = 1; Z.splash(p.tx, p.ty, p.r, p.t, 8, true); if (k7i) for (const e of Z.ents) if (e.t !== p.t && UNITS[e.k].kind === 'fly' && near(e, p.tx, p.ty) < p.r + 5) { e.hp -= 8; e.hurt = 0.12; } vis('ring', p.tx, p.ty, p.t, 10, 0.3); } }
      }
      Z.shots = Z.shots.filter((p) => !p.done);
      if (holes.length) for (let i = holes.length - 1; i >= 0; i--) { const q = holes[i]; if (q.hole > Z.T) continue; holes.splice(i, 1); if (q.o === 2 && q.hole) { q.o = q.ht; q.born = Z.T; q.hit = Z.T; } q.hole = 0; } // (K7-K) a hole nobody dyed is darned in its moth's colour
      if (world.tide) { // a wave from the middle out to both ends, so it reaches both sides together
        if (Math.floor(Z.T / world.tide) > Math.floor((Z.T - dt) / world.tide)) { Z.tideT = 0; ev('tide'); }
        if (Z.tideT >= 0) { const was = Z.tideT * 100; Z.tideT += dt; const now = Z.tideT * 100; for (const q of Z.tiles) { const d = Math.abs(q.y - BH / 2); if (d >= was && d < now && q.o >= 0 && Z.isSet(q)) q.born = Z.T - 1; } if (now > BH / 2 + 20) Z.tideT = -1; }
      }
      if (world.spore && Math.floor(Z.T / world.spore) > Math.floor((Z.T - dt) / world.spore)) for (const b of world.blocks) {
        const n = [0, 0], c = { x: (b[0] + 1.5) * S, y: (b[1] + 1.5) * S }; for (const q of Z.tiles) if (q.o >= 0 && q.c >= b[0] - 1 && q.c <= b[0] + 3 && q.r >= b[1] - 1 && q.r <= b[1] + 3) n[q.o]++;
        if (n[0] !== n[1]) { const t = n[0] > n[1] ? 0 : 1; Z.splash(c.x, c.y, 38, t, 12, true); vis('poof', c.x, c.y, t, 40, 0.8); vis('ring', c.x, c.y, t, 42, 0.5); ev('puff', { t }); }
      }
      const a = Z.count(0), b = Z.count(1);
      if (k7l ? a >= (a + b) * DL.TAKE : !b) finish(0, true); else if (k7l ? b >= (a + b) * DL.TAKE : !a) finish(1, true); // (K7-L) 95% wins at once
      else if (Z.clock <= 0) { if (a !== b) finish(a > b ? 0 : 1); else if (!Z.sudden) { Z.sudden = true; Z.clock = SUDDEN; ev('sudden'); } else finish(2); } // 2 = draw
    };
    return Z;
  };

  /* ---------- watching a match again (K5-X) ---------- */
  // The rules a match was played with: code that has changed since would play it differently. The units' numbers travel with the film.
  let key = '';
  DL.rulesKey = function () { if (key) return key; let h = 7; for (const c of DL.makeMatch.toString().replace(/\r/g, '') + JSON.stringify([DL.VAT, DL.SET_AFTER, DL.TOUCH_GAP, DL.TILT, DL.TURN, DL.DECK_SIZE, DL.PLACE, DL.TUNE, DL.TAKE, DL.WORLDS.map((w) => [w.id, w.blocks, w.wind, w.fast, w.tide, w.spore, w.lantern])])) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return key = h.toString(36); };
  const NUMS = ['cost', 'hp', 'wear', 'life', 'm', 'kind', 'aim', 'dmg'];
  // (K5-Y) rules that play an older match exactly as it went: { the key of these rules: the keys that are the same to them }. Anything else that
  // changes gives these rules another key, and then nothing is promised.
  const SAME = { '13y51m6': ['16vz1pp', 'ykemoi', 'q2d64', 'qo8s3l', 'lh8l7w', '1y6xv9r', 't2sefu', 'wu66lu'] }; // (K6-U: older ones play with harsh: false, the rules they were played with;
  // K7-I: everything before it plays with k7i: false; K7-J: everything before it plays with k7j: false)
  // K7-K added six units and their rules, and changed nothing the older units do: a K7-J recording plays with every rule it had
  // K7-L: a match won at 95% at once; everything before plays with k7l: false
  // K7-M: a Splash Pot hurts fliers too; everything before plays with k7m: false
  const K7L = '16vz1pp';
  const K7K = 'ykemoi';
  const K7J = 'q2d64';
  const K7I = 'qo8s3l'; // the rules from K7-I to K7-J: harsh and k7i, but not k7j
  const K6U = 'lh8l7w'; // the rules from K6-U to K7-I: harsh, but not k7i
  const sameRules = (v) => v === DL.rulesKey() || (SAME[DL.rulesKey()] || []).includes(v);
  // A finished match, small enough to save. null when it can't be kept (dev tools changed it).
  DL.film = function (Z) { const f = Z.film; if (!f || f.bad || !Z.over) return null; const u = {}; for (const k of new Set([...f.decks[0], ...f.decks[1]])) u[k] = NUMS.map((n) => (DL.UNITS[k][n] == null ? null : DL.UNITS[k][n])); return { v: DL.rulesKey(), s: f.seed, w: f.world, d: f.decks, u, p: f.plays, t: f.dts, n: f.n, c: DL.times() }; };
  // Why a film can't be watched ('' = it can).
  DL.filmWhy = function (f) {
    if (!f || typeof f !== 'object') return 'Not recorded';
    if (!sameRules(f.v)) return 'Older rules';
    const okDeck = (d) => Array.isArray(d) && d.length === DL.DECK_SIZE && d.every((k) => DL.UNITS[k] && Array.isArray(f.u && f.u[k]));
    const ok = DL.WORLDS[f.w] && Number.isFinite(f.s) && Array.isArray(f.d) && f.d.length === 2 && f.d.every(okDeck) && Array.isArray(f.p) && f.p.every((p) => Array.isArray(p) && (p[1] === 0 || p[1] === 1) && DL.UNITS[p[2]]) && (f.c == null || (Array.isArray(f.c) && f.c.length === 4 && f.c.every((v) => Number.isFinite(v) && v > 0 && v < 1000))) && Array.isArray(f.t) && f.t.every((x) => Array.isArray(x) && x[0] > 0 && x[0] < 0.2 && x[1] > 0);
    return ok ? '' : 'Not recorded';
  };
  // Plays it again, step by step. step() returns false when the match was already over.
  DL.replay = function (f) {
    const units = {}; for (const k of DL.IDS) { const n = f.u[k]; units[k] = { ...DL.UNITS[k] }; if (n) NUMS.forEach((x, i) => { if (n[i] == null) delete units[k][x]; else units[k][x] = n[i]; }); }
    const Z = DL.makeMatch({ seed: f.s, world: f.w, decks: f.d, units, harsh: f.v === DL.rulesKey() || f.v === K7L || f.v === K7K || f.v === K7J || f.v === K7I || f.v === K6U, k7i: f.v === DL.rulesKey() || f.v === K7L || f.v === K7K || f.v === K7J || f.v === K7I, k7j: f.v === DL.rulesKey() || f.v === K7L || f.v === K7K || f.v === K7J, k7l: f.v === DL.rulesKey() || f.v === K7L, k7m: f.v === DL.rulesKey(), times: Array.isArray(f.c) ? f.c : OLD_TIMES }); let i = 0, p = 0, a = 0, b = 0;
    return { Z, get at() { return f.n ? Math.min(1, i / f.n) : 1; }, get i() { return i; }, n: f.n || 0, step() { // (K7-E: i and n, so the timeline can jump)
      if (Z.over || a >= f.t.length) { Z.step(1 / 60); return false; }
      while (p < f.p.length && f.p[p][0] <= i) { const [, t, k, x, y, an] = f.p[p++]; Z.play(t, k, x, y, an == null ? NaN : an); }
      Z.step(f.t[a][0]); i++; if (++b >= f.t[a][1]) { a++; b = 0; } return true;
    } };
  };
})(globalThis);
