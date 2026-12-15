/* Catabolt - the Campaign (K3-R): an incremental siege. Coins from every cube you break and from the castle treasury
   (also while you are away, up to a cap), spent on upgrades and new balls; crests from every 5th wave, spent on the
   skin tree. Rules only, no DOM (the tests load this in Node). The numbers live in CB.CAMP (data.js). */
(function (root) {
  'use strict';
  const CB = root.CB;
  const C = () => CB.CAMP;
  const num = (v, lo, hi, d) => (Number.isFinite(+v) && v !== null && v !== '' ? Math.max(lo, Math.min(hi, +v)) : d);

  const Camp = {};
  Camp.blank = (now) => ({ coins: 0, crests: 0, wave: 1, best: 0, crestWave: 0, up: {}, balls: ['bolt'], skins: ['oak', 'classic', 'blue'], eq: { cat: 'oak', ball: 'classic', castle: 'blue' }, lastSeen: now || 0, stats: { kills: 0, waves: 0, earned: 0 } });

  // A saved campaign, cleaned part by part: anything broken falls back, numbers stay in their limits.
  Camp.clean = function (raw, now) {
    const b = Camp.blank(now), r = raw && typeof raw === 'object' ? raw : {};
    b.coins = Math.floor(num(r.coins, 0, 1e15, 0)); b.crests = Math.floor(num(r.crests, 0, 1e6, 0));
    b.best = Math.floor(num(r.best, 0, 1e6, 0)); b.wave = Math.floor(num(r.wave, 1, Math.max(1, b.best + 1), 1)); b.crestWave = Math.floor(num(r.crestWave, 0, b.best, 0));
    for (const id of Object.keys(C().up)) b.up[id] = Math.floor(num(r.up && r.up[id], 0, C().up[id].max, 0));
    if (Array.isArray(r.balls)) b.balls = ['bolt'].concat(r.balls.filter((k, i, a) => C().balls[k] && k !== 'bolt' && a.indexOf(k) === i));
    if (Array.isArray(r.skins)) b.skins = Object.values(C().roots).concat(r.skins.filter((k, i, a) => C().tree[k] && a.indexOf(k) === i && !Object.values(C().roots).includes(k)));
    // a skin only counts if the one it grows from is owned too
    b.skins = b.skins.filter((k) => !C().tree[k].parent || b.skins.includes(C().tree[k].parent));
    const eq = r.eq && typeof r.eq === 'object' ? r.eq : {};
    for (const slot of Object.keys(C().roots)) b.eq[slot] = b.skins.includes(eq[slot]) && C().tree[eq[slot]].slot === slot ? eq[slot] : C().roots[slot];
    b.lastSeen = num(r.lastSeen, 0, 1e15, now || 0);
    const st = r.stats && typeof r.stats === 'object' ? r.stats : {};
    b.stats = { kills: Math.floor(num(st.kills, 0, 1e12, 0)), waves: Math.floor(num(st.waves, 0, 1e9, 0)), earned: Math.floor(num(st.earned, 0, 1e18, 0)) };
    return b;
  };

  /* ---------- upgrades ---------- */
  Camp.level = (c, id) => c.up[id] || 0;
  Camp.upCost = (id, level) => { const U = C().up[id]; return level >= U.max ? null : Math.round(U.cost * Math.pow(U.grow, level)); };
  Camp.buyUp = function (c, id) {
    const U = C().up[id];
    if (!U) return { ok: false, reason: 'none' };
    const cost = Camp.upCost(id, Camp.level(c, id));
    if (cost == null) return { ok: false, reason: 'max' };
    if (c.coins < cost) return { ok: false, reason: 'coins' };
    c.coins -= cost; c.up[id] = Camp.level(c, id) + 1;
    return { ok: true, level: c.up[id], cost };
  };
  // what the upgrades add up to
  Camp.dmgMul = (c) => 1 + C().up.dmg.step * Camp.level(c, 'dmg');
  Camp.reloadMul = (c) => Math.pow(1 - C().up.reload.step, Camp.level(c, 'reload'));
  Camp.baseBonus = (c) => C().up.hp.step * Camp.level(c, 'hp');
  Camp.coinMul = (c) => 1 + C().up.coin.step * Camp.level(c, 'coin');
  Camp.treasury = (c) => C().up.treasury.step * Camp.level(c, 'treasury'); // coins a second
  Camp.helpers = (c) => Math.min(C().helperSpots.length, Camp.level(c, 'helpers'));
  Camp.helperEvery = (c) => C().helperEvery * Math.pow(1 - C().up.helperSpeed.step, Camp.level(c, 'helperSpeed'));

  /* ---------- balls ---------- */
  Camp.buyBall = function (c, kind) {
    const B = C().balls[kind];
    if (!B) return { ok: false, reason: 'none' };
    if (c.balls.includes(kind)) return { ok: false, reason: 'owned' };
    if (c.coins < B.cost) return { ok: false, reason: 'coins' };
    c.coins -= B.cost; c.balls.push(kind);
    c.balls.sort((a, b) => C().ballOrder.indexOf(a) - C().ballOrder.indexOf(b));
    return { ok: true, cost: B.cost };
  };

  /* ---------- the skin tree ---------- */
  Camp.canBuySkin = (c, id) => { const S = C().tree[id]; return !!S && !c.skins.includes(id) && (!S.parent || c.skins.includes(S.parent)) && c.crests >= S.cost; };
  Camp.buySkin = function (c, id) {
    const S = C().tree[id];
    if (!S) return { ok: false, reason: 'none' };
    if (c.skins.includes(id)) return { ok: false, reason: 'owned' };
    if (S.parent && !c.skins.includes(S.parent)) return { ok: false, reason: 'locked' };
    if (c.crests < S.cost) return { ok: false, reason: 'crests' };
    c.crests -= S.cost; c.skins.push(id); c.eq[S.slot] = id; // (wear it straight away)
    return { ok: true };
  };
  Camp.equip = function (c, id) { const S = C().tree[id]; if (!S || !c.skins.includes(id)) return false; c.eq[S.slot] = id; return true; };

  /* ---------- coins, waves, crests, time away ---------- */
  Camp.coinsFor = (c, cube, wave) => Math.max(1, Math.round((C().coins[cube] || 1) * (1 + C().coinGrow * (wave - 1)) * Camp.coinMul(c)));
  Camp.earn = (c, n) => { n = Math.max(0, Math.floor(n)); c.coins += n; c.stats.earned += n; return n; };
  // the wave you go back to after the walls fall (or you leave): the last checkpoint at or below it (waves 1, 6, 11, ...)
  Camp.checkpoint = (wave) => Math.max(1, Math.floor((Math.max(1, wave) - 1) / C().checkpoint) * C().checkpoint + 1);
  // a new wave reached: the best is remembered, and every 5th wave (the first time) gives a crest
  Camp.reachWave = function (c, wave) {
    let crests = 0;
    if (wave > c.best) c.best = wave;
    while (c.crestWave + C().crestEvery <= wave) { c.crestWave += C().crestEvery; c.crests++; crests++; }
    return crests;
  };
  // the castle treasury pays while you are away too, up to C().offlineCap seconds
  Camp.away = function (c, now) {
    const secs = Math.max(0, Math.min(C().offlineCap, (now - (c.lastSeen || now)) / 1000));
    c.lastSeen = now;
    return Camp.earn(c, secs * Camp.treasury(c));
  };
  // what a campaign siege starts with
  Camp.matchOptions = (c, seed) => ({ seed, level: 'campaign', campWave: c.wave, owned: c.balls.slice(), dmgMul: Camp.dmgMul(c), reloadMul: Camp.reloadMul(c), baseBonus: Camp.baseBonus(c) });

  CB.Camp = Camp;
})(typeof window !== 'undefined' ? window : globalThis);
