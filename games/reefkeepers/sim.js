/* Reef Keepers - the rules. Pure: no page, no drawing, its own seeded randomness, fixed steps (RK.DT). A tide is one
   object (T); the screens send it commands (place, scoop, grab) and call RK.step. What happened goes in T.events. */
(function (root) {
  'use strict';
  const RK = root.RK, G = RK.GRID;

  RK.rng = function (seed) { let s = seed | 0 || 1; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  RK.cellX = (c) => G.x0 + c * G.tw + G.tw / 2;      // the middle of a square
  RK.rowY = (r) => G.y0 + r * G.th + G.th - 1;        // the bottom of a row (where things stand)
  RK.cellAt = (x, y) => { const c = Math.floor((x - G.x0) / G.tw), r = Math.floor((y - G.y0) / G.th); return c >= 0 && c < G.cols && r >= 0 && r < G.rows ? { c, r } : null; };
  const SEEN = 292; // sludge further right than this is still in the murk: critters do not shoot at it yet

  // the critters you can take into tide n: the starters, and what each earlier tide gives
  RK.cardsFor = function (n) { const out = RK.STARTER.slice(); for (const T of RK.TIDES) if (T.n < n && T.gets) out.push(T.gets); return out; };

  // when each piece of sludge comes, and in which row. Same tide and seed, same plan.
  RK.plan = function (def, rnd) {
    const kinds = Object.keys(def.mix), tot = kinds.reduce((a, k) => a + def.mix[k], 0);
    const pick = (plain) => { if (plain) return 'blob'; let x = rnd() * tot; for (const k of kinds) { x -= def.mix[k]; if (x < 0) return k; } return kinds[0]; };
    const out = []; let last = -1;
    const row = () => { let r; do r = Math.floor(rnd() * G.rows); while (r === last && rnd() < 0.7); last = r; return r; };
    let t = def.first; const half = Math.floor(def.trickle / 2);
    for (let i = 0; i < def.trickle; i++) {
      out.push({ t, k: pick(i < 3), row: row() });
      t += def.gap * (0.85 + rnd() * 0.3);
      if (i === half - 1) { t += def.gap * 0.6; out.push({ t, flag: 1 }); for (let j = 0; j < def.flags[0]; j++) out.push({ t: t + 0.5 + j * 0.7, k: pick(j === 0 && kinds.length === 1), row: row() }); t += def.flags[0] * 0.7 + def.gap * 1.6; }
    }
    t += def.gap * 0.8; out.push({ t, flag: 2 });
    for (let j = 0; j < def.flags[1]; j++) out.push({ t: t + 0.5 + j * 0.6, k: pick(false), row: row() });
    return out;
  };

  RK.makeTide = function (o) {
    const def = RK.TIDES[(o.n || 1) - 1], rnd = RK.rng(o.seed || 1), plan = RK.plan(def, rnd);
    const cards = (o.cards || RK.cardsFor(def.n)).map((id) => ({ id, cool: RK.STARTER.includes(id) ? 0 : RK.CRIT[id].cool * 0.5 }));
    return {
      n: def.n, def, t: 0, pearls: RK.START_PEARLS, cards, rnd, plan, planI: 0, total: plan.filter((p) => p.k).length, come: 0,
      grid: Array.from({ length: G.rows }, () => Array(G.cols).fill(null)), foes: [], shots: [], loose: [], gates: Array(G.rows).fill(true),
      skyT: RK.PEARL.skyFirst, over: null, events: [], autoGrab: !!o.autoGrab, nextId: 1, flags: 0,
      stats: { grabbed: 0, placed: 0, lost: 0, stopped: 0, gatesUsed: 0, puffBest: 0, brutes: 0, kinds: {} },
    };
  };

  /* ---------- commands ---------- */
  // put a critter down: null when it worked, or why not
  RK.place = function (T, i, c, r) {
    if (T.over) return 'over'; const cd = T.cards[i]; if (!cd) return 'card';
    if (!(c >= 0 && c < G.cols && r >= 0 && r < G.rows)) return 'cell';
    const C = RK.CRIT[cd.id];
    if (cd.cool > 0) return 'cool'; if (T.pearls < C.cost) return 'pearls'; if (T.grid[r][c]) return 'taken';
    T.pearls -= C.cost; cd.cool = C.cool;
    const k = { id: T.nextId++, k: cd.id, c, r, x: RK.cellX(c), hp: C.hp, max: C.hp, t: cd.id === 'oyster' ? RK.PEARL.oysterFirst : 0.4, fuse: C.fuse || 0, hit: 0 };
    T.grid[r][c] = k; T.stats.placed++; T.stats.kinds[cd.id] = true;
    T.events.push({ k: 'place', what: cd.id, c, r, x: k.x, y: RK.rowY(r) });
    return null;
  };
  // take a critter back up with the net (no pearls back)
  RK.scoop = function (T, c, r) { const k = T.grid[r] && T.grid[r][c]; if (!k || T.over) return false; T.grid[r][c] = null; T.events.push({ k: 'scoop', x: k.x, y: RK.rowY(r) }); return true; };
  RK.grab = function (T, p) { const i = T.loose.indexOf(p); if (i < 0 || T.over) return false; T.loose.splice(i, 1); T.pearls += p.v; T.stats.grabbed++; T.events.push({ k: 'grab', x: p.x, y: p.y, v: p.v }); return true; };
  RK.grabAt = function (T, x, y) { let best = null, bd = RK.PEARL.grabR; for (const p of T.loose) { const d = Math.hypot(p.x - x, p.y - y); if (d <= bd) { bd = d; best = p; } } return best ? RK.grab(T, best) : false; };

  /* ---------- a step ---------- */
  const pearl = (T, x, y, rise, src) => { T.loose.push({ id: T.nextId++, x, y, y0: y, rise, age: 0, life: RK.PEARL.life, v: RK.PEARL.value, src }); };
  const inRow = (T, r) => T.foes.filter((f) => f.row === r && !f.dead);
  function hurt(T, f, d, how) {
    if (f.dead) return;
    if (how !== 'lob' && how !== 'burst' && how !== 'sting' && f.can > 0) { f.can = Math.max(0, f.can - d); T.events.push({ k: 'clink', x: f.x, y: RK.rowY(f.row), gone: f.can === 0 }); return; }
    f.hp = Math.max(0, f.hp - d); f.hit = 0.12;
    if (f.hp <= 0) { f.dead = true; T.stats.stopped++; if (f.k === 'barrel') T.stats.brutes++; T.events.push({ k: 'pop', what: f.k, x: f.x, y: RK.rowY(f.row), how }); }
  }
  function lose(T, f) { if (T.over) return; T.over = 'lose'; T.events.push({ k: 'lost', row: f.row, x: f.x }); }

  RK.step = function (T, dt) {
    if (T.over) return;
    T.t += dt; const P = RK.PEARL;
    // sludge comes
    while (T.planI < T.plan.length && T.plan[T.planI].t <= T.t) {
      const p = T.plan[T.planI++];
      if (p.flag) { T.flags = p.flag; T.events.push({ k: 'flag', n: p.flag }); continue; }
      const F = RK.FOE[p.k];
      T.foes.push({ id: T.nextId++, k: p.k, row: p.row, x: RK.SPAWN_X + T.rnd() * 8, hp: F.hp, max: F.hp, can: F.can || 0, slowT: 0, smashT: 0, bite: null, hit: 0, dead: false, wob: T.rnd() * 6 });
      T.come++;
    }
    // pearls from the sea, and pearls fading away
    T.skyT -= dt;
    if (T.skyT <= 0) { T.skyT = P.sky; const c = Math.floor(T.rnd() * G.cols), r = Math.floor(T.rnd() * G.rows); pearl(T, RK.cellX(c) + (T.rnd() - 0.5) * 10, RK.rowY(r) - 4, 12, 'sky'); }
    for (let i = T.loose.length - 1; i >= 0; i--) {
      const p = T.loose[i]; p.age += dt; p.y = p.y0 - Math.min(1, p.age) * p.rise;
      if (T.autoGrab && p.age >= P.autoGrab) { RK.grab(T, p); continue; }
      if (p.age >= p.life) { T.loose.splice(i, 1); T.events.push({ k: 'fade', x: p.x, y: p.y }); }
    }
    for (const cd of T.cards) cd.cool = Math.max(0, cd.cool - dt);
    // critters
    for (let r = 0; r < G.rows; r++) for (let c = 0; c < G.cols; c++) {
      const k = T.grid[r][c]; if (!k) continue; const C = RK.CRIT[k.k]; k.hit = Math.max(0, k.hit - dt);
      if (k.k === 'oyster') { k.t -= dt; if (k.t <= 0) { k.t = P.oyster; pearl(T, k.x + 6, RK.rowY(r) - 10, 8, 'oyster'); T.events.push({ k: 'grow', x: k.x, y: RK.rowY(r) }); } }
      else if (k.k === 'clam' || k.k === 'kelp') {
        k.t -= dt; if (k.t > 0) continue;
        const ahead = inRow(T, r).filter((f) => f.x > k.x - 4 && f.x < SEEN).sort((a, b) => a.x - b.x);
        if (!ahead.length) continue;
        k.t = C.fire;
        if (k.k === 'clam') T.shots.push({ k: 'bub', row: r, x: k.x + 8, y: RK.rowY(r) - 12, dmg: C.dmg, v: C.speed });
        else { const f = ahead[0], F = RK.FOE[f.k], d = Math.max(12, f.x - k.x), tt = d / C.speed, tx = f.x - (F.swim ? F.speed : F.speed * (f.bite ? 0 : 1)) * tt;
          T.shots.push({ k: 'peb', row: r, sx: k.x + 4, x: k.x + 4, tx: Math.max(k.x + 8, tx), tt: Math.max(0.3, tt), age: 0, y0: RK.rowY(r) - 18, y: RK.rowY(r) - 18, dmg: C.dmg }); }
        T.events.push({ k: 'shoot', what: k.k, x: k.x, y: RK.rowY(r) });
      } else if (k.k === 'anemone') {
        k.t -= dt; if (k.t > 0) continue;
        const near = T.foes.filter((f) => !f.dead && f.x < SEEN && Math.hypot((f.x - k.x) / G.tw, f.row - r) <= C.reach);
        if (!near.length) continue; k.t = C.fire;
        for (const f of near) { hurt(T, f, C.dmg, 'sting'); f.slowT = C.slowFor; }
        T.events.push({ k: 'sting', x: k.x, y: RK.rowY(r) });
      } else if (k.k === 'puffer') {
        k.fuse -= dt; if (k.fuse > 0) continue;
        let n = 0; for (const f of T.foes) if (!f.dead && Math.abs(f.row - r) <= 1 && Math.abs(f.x - k.x) <= G.tw * 1.5) { hurt(T, f, C.dmg, 'burst'); if (f.dead) n++; }
        T.stats.puffBest = Math.max(T.stats.puffBest, n); T.grid[r][c] = null;
        T.events.push({ k: 'burst', x: k.x, y: RK.rowY(r) - 10, n });
      }
    }
    // shots
    for (let i = T.shots.length - 1; i >= 0; i--) {
      const s = T.shots[i];
      if (s.k === 'bub') {
        s.x += s.v * dt;
        const f = inRow(T, s.row).find((q) => q.x < SEEN + 4 && Math.abs(q.x - s.x) < 6);
        if (f) { hurt(T, f, s.dmg, 'bub'); T.shots.splice(i, 1); T.events.push({ k: 'hit', x: s.x, y: s.y }); continue; }
        if (s.x > RK.W + 4) T.shots.splice(i, 1);
      } else {
        s.age += dt; const q = Math.min(1, s.age / s.tt); s.x = s.sx + (s.tx - s.sx) * q; s.y = s.y0 - Math.sin(q * Math.PI) * 26 + q * 6;
        if (q >= 1) { const f = inRow(T, s.row).filter((p) => Math.abs(p.x - s.x) < 12).sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x))[0];
          if (f) hurt(T, f, s.dmg, 'lob'); T.events.push({ k: f ? 'hit' : 'thud', x: s.x, y: s.y }); T.shots.splice(i, 1); }
      }
    }
    // sludge moves, bites and smashes
    for (const f of T.foes) {
      if (f.dead) continue; const F = RK.FOE[f.k]; f.hit = Math.max(0, f.hit - dt); f.slowT = Math.max(0, f.slowT - dt);
      const spd = F.speed * (f.slowT > 0 ? RK.CRIT.anemone.slow : 1);
      let k = null;
      if (!F.swim) for (let c = G.cols - 1; c >= 0; c--) { const q = T.grid[f.row][c]; if (q && f.x - 7 <= q.x + 9 && f.x >= q.x - 4) { k = q; break; } }
      if (k) {
        f.bite = k.id;
        if (f.k === 'barrel') { f.smashT += dt * (f.slowT > 0 ? RK.CRIT.anemone.slow : 1); if (f.smashT >= F.smash) { f.smashT = 0; k.hp = Math.max(0, k.hp - F.smashDmg); k.hit = 0.2; T.events.push({ k: 'smash', x: k.x, y: RK.rowY(f.row) }); } }
        else { k.hp = Math.max(0, k.hp - F.bite * dt * (f.slowT > 0 ? RK.CRIT.anemone.slow : 1)); k.hit = 0.1; }
        if (k.k === 'urchin') hurt(T, f, RK.CRIT.urchin.poke * dt, 'poke');
        if (k.hp <= 0) { T.grid[k.r][k.c] = null; T.stats.lost++; T.events.push({ k: 'eaten', what: k.k, x: k.x, y: RK.rowY(k.r) }); f.bite = null; }
      } else { f.bite = null; f.smashT = 0; f.x -= spd * dt; }
      // the last line: the row's Giant Clam Gate snaps shut on everything in the row
      if (!f.dead && f.x <= RK.GATE_X && T.gates[f.row]) {
        T.gates[f.row] = false; T.stats.gatesUsed++; T.events.push({ k: 'gate', row: f.row });
        for (const q of T.foes) if (q.row === f.row && !q.dead && q.x < SEEN) hurt(T, q, 99999, 'gate');
      }
      if (!f.dead && f.x <= RK.HOME_X) lose(T, f);
    }
    T.foes = T.foes.filter((f) => !f.dead);
    if (!T.over && T.planI >= T.plan.length && T.foes.length === 0) { T.over = 'win'; T.events.push({ k: 'won' }); }
  };

  RK.result = function (T) {
    const win = T.over === 'win', gatesLeft = T.gates.filter(Boolean).length;
    return { win, n: T.n, stopped: T.stats.stopped, lost: T.stats.lost, gatesLeft, grabbed: T.stats.grabbed, time: T.t, puffBest: T.stats.puffBest, brutes: T.stats.brutes,
      score: T.stats.stopped * 10 + (win ? 200 + gatesLeft * 50 : 0) };
  };
  // how far the tide has come in (0 to 1), for the tide bar
  RK.progress = (T) => (T.over === 'win' ? 1 : Math.min(1, T.come / Math.max(1, T.total)));
  // the time of the two big waves, as parts of the bar (for its marks)
  RK.flagMarks = (T) => { let n = 0; const out = []; for (const p of T.plan) { if (p.flag) out.push(n / T.total); else n++; } return out; };

  /* ---------- a simple player (for the checks): places critters by a fixed plan, grabs every pearl ---------- */
  RK.autoPlay = function (T) {
    if (T.over) return;
    for (const p of T.loose.slice()) RK.grab(T, p);
    const has = (id) => T.cards.findIndex((cd) => cd.id === id), G2 = T.grid;
    const tryPut = (id, c, r) => { const i = has(id); return i >= 0 && !G2[r][c] && !RK.place(T, i, c, r); };
    const can = (id) => { const i = has(id); return i >= 0 && T.cards[i].cool <= 0 && T.pearls >= RK.CRIT[id].cost; };
    // danger first: a row with sludge close and nothing to shoot it, or a big brute
    for (const f of T.foes) {
      if (f.x > SEEN) continue;
      const row = G2[f.row];
      if (!row.some((k) => k && (k.k === 'clam' || k.k === 'kelp'))) { for (let c = 1; c < 5; c++) if (tryPut('clam', c, f.row)) return; }
      if ((f.k === 'barrel' || f.x < 110) && can('puffer')) { const cl = RK.cellAt(f.x, RK.rowY(f.row) - 4); if (cl && tryPut('puffer', Math.max(0, cl.c), f.row)) return; }
    }
    const order = [];
    for (let r = 0; r < 5; r++) order.push(['oyster', 0, r]);
    for (let r = 0; r < 5; r++) order.push(['clam', 1, r]);
    for (let r = 0; r < 5; r++) order.push(['urchin', 6, r]);
    for (let r = 0; r < 5; r++) order.push(['clam', 2, r]);
    for (let r = 0; r < 5; r++) order.push([has('kelp') >= 0 ? 'kelp' : 'clam', 3, r]);
    order.push(['anemone', 5, 1], ['anemone', 5, 3]);
    for (let r = 0; r < 5; r++) order.push(['clam', 4, r]);
    for (const [id, c, r] of order) {
      if (has(id) < 0 || G2[r][c]) continue;
      if (G2[r][c] === null && id === 'urchin' && G2[r][6]) continue;
      if (!can(id)) return; // save up for it
      tryPut(id, c, r); return;
    }
  };

  /* ---------- the save ---------- */
  // a skin earned by playing: { tide: n } win tide n, { all: 1 } win every tide, { perfect: 1 } win a tide with all 5 gates, { grabbed: n } grab n pearls
  RK.skinUnlocked = function (d, u) {
    if (!u) return false;
    if (u.tide) return !!d.won[u.tide];
    if (u.all) return RK.TIDES.every((T) => d.won[T.n]);
    if (u.perfect) return Object.keys(d.won).some((n) => d.won[n].gates >= 5);
    if (u.grabbed) return d.grabbed >= u.grabbed;
    return false;
  };
  RK.unlockText = (u) => (u.tide ? 'WIN TIDE ' + u.tide : u.all ? 'WIN EVERY TIDE' : u.perfect ? 'WIN A TIDE, NO GATE USED' : u.grabbed ? 'GRAB ' + u.grabbed + ' PEARLS' : '');
  RK.makeProgress = function (save) {
    const fresh = () => ({ v: 1, won: {}, tries: 0, grabbed: 0, stars: 0, skins: { own: {}, wear: {} }, opts: { sound: true, music: true, shake: true, autoGrab: false, fast: false } });
    const ok = (d) => {
      const f = fresh(); if (!d || typeof d !== 'object') return f;
      f.tries = Math.max(0, Math.floor(Number(d.tries) || 0)); f.grabbed = Math.max(0, Math.floor(Number(d.grabbed) || 0));
      if (d.won && typeof d.won === 'object') for (const T of RK.TIDES) { const w = d.won[T.n]; if (w && typeof w === 'object' && Number.isFinite(w.best)) f.won[T.n] = { best: Math.max(0, Math.floor(w.best)), gates: Math.max(0, Math.min(5, Math.floor(Number(w.gates) || 0))) }; }
      if (d.opts && typeof d.opts === 'object') for (const k of Object.keys(f.opts)) if (typeof d.opts[k] === 'boolean') f.opts[k] = d.opts[k];
      f.stars = Math.max(0, Math.floor(Number(d.stars) || 0));
      const sk = d.skins && typeof d.skins === 'object' ? d.skins : {};
      for (const k of RK.SKIN_KINDS) {
        const ids = RK.SKINS[k].filter((x) => x.price).map((x) => x.id);
        const own = sk.own && Array.isArray(sk.own[k]) ? sk.own[k].filter((id, i, a) => ids.includes(id) && a.indexOf(id) === i) : [];
        if (own.length) f.skins.own[k] = own;
        if (sk.wear && RK.SKINS[k].some((x) => x.id === sk.wear[k])) f.skins.wear[k] = sk.wear[k];
      }
      return f;
    };
    const D = () => ok(save.get('rk', null));
    return {
      data: D,
      opt(k, v) { const d = D(); d.opts[k] = v; save.set('rk', d); },
      won: (n) => !!D().won[n],
      cleared: () => RK.TIDES.filter((T) => D().won[T.n]).length,
      open: (n) => n === 1 || !!D().won[n - 1],
      // skins: open = you can wear it (the first one, one you bought, or one you earned)
      skinOpen(k, id, d) { d = d || D(); const L = RK.SKINS[k] || [], i = L.findIndex((x) => x.id === id), x = L[i]; if (!x) return false; if (i === 0) return true;
        if (x.price) return !!(d.skins.own[k] && d.skins.own[k].includes(id)); return RK.skinUnlocked(d, x.unlock); },
      worn(k) { const d = D(), id = d.skins.wear[k]; return id && this.skinOpen(k, id, d) ? id : RK.SKINS[k][0].id; },
      wear(k, id) { const d = D(); if (!this.skinOpen(k, id, d)) return false; d.skins.wear[k] = id; save.set('rk', d); return true; },
      buy(k, id) { const d = D(), x = (RK.SKINS[k] || []).find((q) => q.id === id); if (!x || !x.price || this.skinOpen(k, id, d)) return 'no'; if (d.stars < x.price) return 'stars';
        d.stars -= x.price; (d.skins.own[k] = d.skins.own[k] || []).push(id); d.skins.wear[k] = id; save.set('rk', d); return null; },
      next() { const d = D(); const T = RK.TIDES.find((x) => !d.won[x.n]); return T ? T.n : RK.TIDES.length; },
      record(T, res) {
        const d = D(); d.tries++; d.grabbed += res.grabbed; res.stars = 0;
        if (res.win) { res.stars = d.won[res.n] ? RK.STARS.again : RK.STARS.first(res.n); d.stars += res.stars; }
        if (res.win) { const w = d.won[res.n] || { best: 0, gates: 0 }; d.won[res.n] = { best: Math.max(w.best, res.score), gates: Math.max(w.gates, res.gatesLeft) }; }
        save.set('rk', d); return d;
      },
    };
  };
})(globalThis);
