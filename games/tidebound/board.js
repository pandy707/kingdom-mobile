/* Tidebound 1 - boarding (K4-B): when your ship is alongside a battered (or stopped) enemy, throw the grapples and fight
   for their deck. You steer your captain; your crew fight on their own (brave ones hit harder, hurt ones are weaker, morale
   counts). Win and the ship is yours (the most loot); lose and you are pushed back to your own deck, bruised, and the
   battle goes on. Rules only, no DOM. Loaded after social.js. */
(function (root) {
  'use strict';
  const TB = root.TB;
  const hyp = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // range: how close the ships must be (px); hullBelow: or the enemy so battered; slowBelow: or nearly stopped.
  // The deck is w x h; units: hp, damage a hit, speed, reach, seconds between hits. The pirates' crew: base + perGun a cannon
  // (x the voyage's scale). timeLimit: after this you are pushed back. lootMul / goldMul: a captured ship's loot. PROVISIONAL.
  TB.BOARD = { range: 90, hullBelow: 0.5, slowBelow: 16, deck: { w: 600, h: 240 }, timeLimit: 60, lootMul: 1.7, goldMul: 1.5, cooldown: 12,
    captain: { hp: 220, dmg: 18, speed: 125, reach: 30, cd: 0.42 }, crew: { dmg: 10, speed: 95, reach: 22, cd: 0.8 }, foe: { hp: 62, dmg: 6, speed: 88, reach: 22, cd: 1.0 },
    foeBase: 3, perGun: 1 };

  TB.canBoard = function (b) {
    if (!b || b.over || b.boardCool > 0 || !b.st || !b.st.crew.length || b.foe.kind === 'kraken' || b.foe.ghost) return false; // (no boarding a sea monster, or a ship that isn't there)
    const { me, foe } = b, B = TB.BOARD;
    return hyp(me.x, me.y, foe.x, foe.y) < B.range && (foe.hull < foe.hullMax * B.hullBelow || foe.v < B.slowBelow);
  };
  TB.newBoarding = function (b, seed) {
    const B = TB.BOARD, R = TB.rng(seed), D = B.deck, st = b.st, scale = Math.sqrt(b.voy ? b.voy.scale : 1), units = []; // (deck crews toughen more slowly than ships)
    const add = (o) => { units.push(Object.assign({ alive: true, cd: R() * 0.5, face: 1, hit: 0 }, o)); };
    add({ team: 'me', kind: 'captain', x: 70, y: D.h / 2, hp: B.captain.hp, max: B.captain.hp, dmg: B.captain.dmg, speed: B.captain.speed, reach: B.captain.reach, cdMax: B.captain.cd });
    st.crew.filter((c) => c.hp > 15).forEach((c, i) => {
      const k = TB.moraleK(c);
      add({ team: 'me', kind: 'crew', ref: c, x: 40 + (i % 2) * 30, y: 40 + ((i * 47) % (D.h - 80)), hp: c.hp * 0.8, max: 80, dmg: B.crew.dmg * k * (1 + 0.5 * c.gun) * (TB.has(c, 'brave') ? 1.25 : 1) * (TB.has(c, 'clumsy') ? 0.85 : 1), speed: B.crew.speed * (TB.has(c, 'quick') ? 1.15 : 1), reach: B.crew.reach, cdMax: B.crew.cd });
    });
    const dead = b.foe.legend === 'drowned', DC = dead ? TB.LEGENDS.drowned.crew : { hpMul: 1, nMul: 1 }; // (K4-C: the Drowned Captain's crew: more of them, but brittle)
    const guns = b.foe.guns.L.length + b.foe.guns.R.length, n = Math.round((B.foeBase + guns * B.perGun) * (0.8 + 0.2 * scale) * DC.nMul) + (b.foe.boss ? 2 : 0);
    for (let i = 0; i < n; i++) add({ team: 'foe', kind: i === 0 && b.foe.boss ? 'boss' : dead ? 'drowned' : 'pirate', x: D.w - 60 - (i % 3) * 40, y: 30 + ((i * 53) % (D.h - 60)), hp: B.foe.hp * scale * DC.hpMul * (i === 0 && b.foe.boss ? 2.2 : 1), max: B.foe.hp * scale * DC.hpMul * (i === 0 && b.foe.boss ? 2.2 : 1), dmg: B.foe.dmg * scale, speed: B.foe.speed, reach: B.foe.reach, cdMax: B.foe.cd });
    return { t: 0, R, units, over: null, events: [], b };
  };
  const enemies = (bd, u) => bd.units.filter((o) => o.alive && o.team !== u.team);
  function strike(bd, u, t) {
    t.hp -= u.dmg * (0.85 + bd.R() * 0.3); t.hit = 0.15; u.cd = u.cdMax;
    bd.events.push({ type: 'hit', x: t.x, y: t.y, team: t.team });
    if (t.hp <= 0) { t.alive = false; bd.events.push({ type: 'down', x: t.x, y: t.y, team: t.team, kind: t.kind, name: t.ref ? t.ref.name : null }); }
  }
  // input: { dx, dy } to move the captain (-1..1), attack: true to swing (only when the cutlass is ready)
  TB.stepBoarding = function (bd, dt, input) {
    if (bd.over) return;
    bd.t += dt;
    const D = TB.BOARD.deck;
    for (const u of bd.units) {
      if (!u.alive) continue;
      if (u.cd > 0) u.cd -= dt; if (u.hit > 0) u.hit -= dt;
      const foes = enemies(bd, u);
      if (!foes.length) continue;
      let near = null, nd = Infinity;
      for (const o of foes) { const d = hyp(o.x, o.y, u.x, u.y); if (d < nd) { nd = d; near = o; } }
      if (u.kind === 'captain' && input) {
        const L = Math.hypot(input.dx || 0, input.dy || 0);
        if (L > 0) { u.x += (input.dx / L) * u.speed * dt; u.y += (input.dy / L) * u.speed * dt; if (Math.abs(input.dx) > 0.1) u.face = input.dx > 0 ? 1 : -1; }
        if (input.attack && u.cd <= 0) { u.cd = u.cdMax * 0.5; bd.events.push({ type: 'swing', x: u.x, y: u.y }); if (near && nd <= u.reach) strike(bd, u, near); }
      } else {
        // the others walk to the nearest enemy and fight
        if (nd > u.reach) { u.x += ((near.x - u.x) / nd) * u.speed * dt; u.y += ((near.y - u.y) / nd) * u.speed * dt; u.face = near.x > u.x ? 1 : -1; }
        else if (u.cd <= 0) strike(bd, u, near);
      }
      u.x = clamp(u.x, 14, D.w - 14); u.y = clamp(u.y, 14, D.h - 14);
    }
    // nobody stands in the same spot
    for (let i = 0; i < bd.units.length; i++) for (let j = i + 1; j < bd.units.length; j++) {
      const a = bd.units[i], c = bd.units[j]; if (!a.alive || !c.alive) continue;
      const d = hyp(a.x, a.y, c.x, c.y); if (d > 0 && d < 16) { const k = (16 - d) / 2 / d; a.x -= (c.x - a.x) * k; a.y -= (c.y - a.y) * k; c.x += (c.x - a.x) * k; c.y += (c.y - a.y) * k; }
    }
    const mine = bd.units.filter((u) => u.alive && u.team === 'me'), theirs = bd.units.filter((u) => u.alive && u.team === 'foe');
    const cap = bd.units.find((u) => u.kind === 'captain');
    if (!theirs.length) bd.over = { win: true };
    else if (!cap.alive || !mine.length) bd.over = { win: false };
    else if (bd.t > TB.BOARD.timeLimit) bd.over = { win: false, timeUp: true };
  };
  // Back to the battle: the crew's wounds carry over. A win takes the ship.
  TB.endBoarding = function (bd) {
    const b = bd.b;
    for (const u of bd.units) if (u.ref) u.ref.hp = clamp(Math.round(u.alive ? Math.max(u.hp / 0.8, 5) : 5), 1, 100);
    b.boardCool = TB.BOARD.cooldown;
    if (bd.over.win) { b.over = { win: true, boarded: true }; b.events.push({ type: 'boarded' }); }
    else b.events.push({ type: 'repelled' });
    return bd.over.win;
  };
})(typeof window !== 'undefined' ? window : globalThis);
