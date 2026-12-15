/* Tidebound 1 - seas (K4-D): every sea has its own feel. The Merchant Waters have convoys, the Shattered Reefs rocks (in
   battle too) and hidden coves, Blackwater is fought at night, the Forgotten Isles hide shrines with relics, some of
   them cursed. Also three new deck parts and small things that happen at sea between stops. Rules only, no DOM. Loaded
   after legends.js. All numbers PROVISIONAL. */
(function (root) {
  'use strict';
  const TB = root.TB;
  const hyp = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const between = (R, [a, b]) => a + R() * (b - a);

  // The five seas, in order (after the fifth they come round again, tougher). kinds: changes to how often each stop
  // shows up (added to TB.VOYAGE.kinds). lootMul: what loot sells for there. rocks: [min, max] rocks in each battle.
  // night: how far you can see in a battle (px). prizeMul: battle loot and gold.
  TB.SEAS = {
    shallows:   { name: 'Shallows', info: 'Gentle water for new captains.', kinds: {} },
    merchant:   { name: 'Merchant Waters', info: 'Busy trade lanes: more merchants, and convoys to trade with (or rob). Loot sells for 20% more.', kinds: { merchant: 2, convoy: 3 }, lootMul: 1.2 },
    reefs:      { name: 'Shattered Reefs', info: 'Rocks everywhere: coves to search, and rocks in every battle (ramming one hurts).', kinds: { reef: 3, wreck: 1 }, rocks: [6, 9] },
    blackwater: { name: 'Blackwater', info: 'Dark water: every battle is fought at night (a crow’s nest helps). More pirates, but richer prizes.', kinds: { pirate: 1, shrine: 1 }, night: 260, prizeMul: 1.25 },
    isles:      { name: 'Forgotten Isles', info: 'Old islands and older shrines. Relics to find... and curses.', kinds: { island: 2, shrine: 3, convoy: 1, reef: 1 } },
  };
  TB.SEA_ORDER = ['shallows', 'merchant', 'reefs', 'blackwater', 'isles'];
  TB.seaKey = (n) => TB.SEA_ORDER[(Math.max(1, n) - 1) % TB.SEA_ORDER.length];
  TB.seaOf = (voy) => TB.SEAS[(voy && voy.sea) || TB.seaKey(voy ? voy.n : 1)];
  TB.seaName = (n) => TB.SEAS[TB.seaKey(n)].name + (n > TB.SEA_ORDER.length ? ' ' + (Math.floor((n - 1) / TB.SEA_ORDER.length) + 1) : '');
  TB.seaKinds = function (n) {
    const out = Object.assign({}, TB.VOYAGE.kinds), add = TB.SEAS[TB.seaKey(n)].kinds;
    for (const k of Object.keys(add)) out[k] = Math.max(0, (out[k] || 0) + add[k]);
    return out;
  };

  // The new stops
  TB.STOPS.convoy = { name: 'Convoy', info: 'Merchant ships under guard. Trade, or attack.' };
  TB.STOPS.reef = { name: 'Reef cove', info: 'A hidden cove behind the rocks. Treasure, if you get in.' };
  TB.STOPS.shrine = { name: 'Shrine', info: 'An old shrine on a rock. Something glows there.' };
  // convoy: trade (loot sells for tradeMul more, food at half price) or attack the escort (and merchants pay `wanted` less
  // for the rest of the voyage). reef: the chance to slip in safely is safe + sail x best sailor; if not, the hull takes
  // hull damage and you get `badLoot` of the treasure.
  TB.EVENTS.convoy = { tradeMul: 1.3, foodHalf: true, wanted: 0.7 };
  TB.EVENTS.reef = { safe: 0.45, sail: 0.5, loot: [3, 6], gold: [20, 50], hull: [12, 22], badLoot: 0.5 };
  TB.EVENTS.shrine = { offers: 2 };
  // the convoy's escort: a sturdy ship guarding rich cargo
  TB.ENEMIES.escort = { name: 'Convoy escort', hull: 95, guns: 2, speed: 50, turn: 1.0, reload: 3.8, dmg: 7.5, loot: [7, 11], gold: [60, 100], length: 70, beam: 26, sails: 3, color: '#3a3a52', sail: '#e8e0c8' };

  // New deck parts. sight: see further in fog and at night (px). powder: cannons hit harder, but a hit on the hull may set
  // it off. pump: storms, reefs, rocks and tentacles do less damage.
  TB.PARTS.nest = { name: 'Crow’s nest', cost: 75, weight: 1, sight: 140, info: 'A lookout up high: you see much further in fog and at night.' };
  TB.PARTS.powder = { name: 'Powder room', cost: 85, weight: 2, powder: 1, info: 'Cannons hit 15% harder... but a hit on the hull may set it off (12 damage).' };
  TB.PARTS.pump = { name: 'Bilge pump', cost: 65, weight: 1, pump: 1, info: 'Pumps the water out: storms, reefs, rocks and tentacles do 35% less damage.' };
  TB.PART_LIST.push('nest', 'powder', 'pump');
  TB.POWDER = { dmg: 0.15, chance: 0.04, blast: 12, max: 2 };
  TB.PUMP = { k: 0.65, min: 0.45 };

  // Relics: carry up to `max`. A cursed one gives something strong and takes something too, and can only be laid down
  // at a shrine. An ordinary one can be thrown overboard in port.
  TB.RELICS = {
    comb:    { short: 'Comb', name: 'Mermaid’s Comb', info: 'The crew heal 60% faster.' },
    glass:   { short: 'Storm Glass', name: 'Storm Glass', info: 'Storms and reefs do half damage.' },
    coin:    { short: 'Doubloon', name: 'Lucky Doubloon', info: 'Wrecks and reefs are half as risky.' },
    lantern: { short: 'Lantern', name: 'Saint’s Lantern', info: 'See 80% further in fog and at night.' },
    pearl:   { short: 'Black Pearl', name: 'Black Pearl', cursed: true, info: 'Loot sells for 35% more.', curse: 'The crew grow uneasy: a little less cheerful every day.' },
    tooth:   { short: 'Tooth', name: 'Serpent’s Tooth', cursed: true, info: 'Cannons hit 20% harder.', curse: 'The hull is 20 weaker.' },
    dice:    { short: 'Bone Dice', name: 'Bone Dice', cursed: true, info: 'Battles pay 60% more gold.', curse: 'The crew eat 30% more.' },
    bell:    { short: 'Bell', name: 'Drowned Bell', cursed: true, info: 'Pirates give up sooner.', curse: 'Every battle is fought in fog.' },
  };
  TB.RELIC_LIST = Object.keys(TB.RELICS);
  TB.RELIC_RULES = { max: 3, comb: 1.6, glass: 0.5, coin: 0.5, lantern: 1.8, pearl: 1.35, pearlMorale: -3, tooth: 1.2, toothHull: 20, dice: 1.6, diceFood: 1.3, bellSurrender: 1.6, bellSight: 360 };
  TB.hasRelic = (st, k) => !!(st && st.relics && st.relics.includes(k));
  TB.takeRelic = function (st, k) {
    if (!TB.RELICS[k] || TB.hasRelic(st, k)) return { ok: false, reason: 'You already have it.' };
    if (st.relics.length >= TB.RELIC_RULES.max) return { ok: false, reason: 'You can carry ' + TB.RELIC_RULES.max + ' relics. Lay one down first.' };
    st.relics.push(k); st.hull = Math.min(st.hull, TB.stats(st).hullMax);
    return { ok: true };
  };
  // drop one: ordinary relics anywhere in port; cursed ones only at a shrine (atShrine)
  TB.dropRelic = function (st, k, atShrine) {
    const i = st.relics.indexOf(k);
    if (i < 0) return { ok: false, reason: 'You don’t have it.' };
    if (TB.RELICS[k].cursed && !atShrine) return { ok: false, reason: 'It won’t leave you. A cursed relic can only be laid down at a shrine.' };
    st.relics.splice(i, 1);
    return { ok: true };
  };
  TB.shrineOffers = function (st, R) {
    const pool = TB.RELIC_LIST.filter((k) => !TB.hasRelic(st, k)), out = [];
    while (out.length < TB.EVENTS.shrine.offers && pool.length) out.push(pool.splice(Math.floor(R() * pool.length), 1)[0]);
    return out;
  };

  // saves keep the relics
  const baseNew = TB.newGame;
  TB.newGame = function (seed) { const st = baseNew(seed); st.relics = []; return st; };
  const baseClean = TB.cleanSave;
  TB.cleanSave = function (raw, seed) {
    const st = baseClean(raw, seed);
    st.relics = raw && Array.isArray(raw.relics) ? [...new Set(raw.relics.filter((k) => TB.RELICS[k]))].slice(0, TB.RELIC_RULES.max) : [];
    st.hull = Math.min(st.hull, TB.stats(st).hullMax);
    return st;
  };

  // what the parts and relics add up to (on top of TB.stats)
  const baseStats = TB.stats;
  TB.stats = function (st, loot) {
    const s = baseStats(st, loot), RR = TB.RELIC_RULES;
    let sight = 0, powder = 0, pump = 0;
    for (const p of TB.parts(st)) { const P = TB.PARTS[p.k]; if (P.sight) sight += P.sight; if (P.powder) powder += P.powder; if (P.pump) pump += P.pump; }
    s.sight = sight; s.powder = Math.min(powder, TB.POWDER.max); s.pump = pump;
    s.pumpK = pump ? Math.max(TB.PUMP.min, TB.PUMP.k ** pump) : 1;
    if (TB.hasRelic(st, 'tooth')) s.hullMax = Math.max(20, s.hullMax - RR.toothHull);
    if (TB.hasRelic(st, 'comb')) s.heal *= RR.comb;
    if (TB.hasRelic(st, 'dice')) s.food *= RR.diceFood;
    return s;
  };

  // loot sells for more (or less) depending on the sea, curses and whether the merchants have heard about you
  const baseValue = TB.lootValue;
  TB.lootValue = function (voy, st) {
    const sea = TB.seaOf(voy);
    return Math.round(baseValue(voy) * (sea.lootMul || 1) * (voy && voy.wanted ? TB.EVENTS.convoy.wanted : 1) * (TB.hasRelic(st, 'pearl') ? TB.RELIC_RULES.pearl : 1));
  };
  TB.sellLoot = function (st, voy, mul) { const g = Math.round(voy.loot * TB.lootValue(voy, st) * (mul || 1)); st.gold += g; voy.gold += g; voy.loot = 0; return g; };

  // a voyage remembers its sea
  const baseVoyage = TB.makeVoyage;
  TB.makeVoyage = function (n, seed, st) { const v = baseVoyage(n, seed, st); v.sea = TB.seaKey(n); v.wanted = false; return v; };

  // storms: a pump and the Storm Glass take some of the damage
  const baseStorm = TB.storm;
  TB.storm = function (st, voy, R, ride) {
    const before = st.hull, r = baseStorm(st, voy, R, ride);
    if (ride && r.hull) {
      const k = TB.stats(st).pumpK * (TB.hasRelic(st, 'glass') ? TB.RELIC_RULES.glass : 1);
      r.hull = Math.round(r.hull * k); st.hull = Math.max(0, before - r.hull); r.sunk = st.hull <= 0;
    }
    return r;
  };

  // A day at sea: now and then something small happens (and a cursed pearl makes the crew uneasy).
  TB.SEA_EVENTS = { chance: 0.2, bottle: [15, 40], dolphins: 8, rats: [2, 4], driftwood: 8 };
  TB.dayEvent = function (st, voy, R) {
    const E = TB.SEA_EVENTS;
    if (TB.hasRelic(st, 'pearl') && TB.cheer) TB.cheer(st, TB.RELIC_RULES.pearlMorale);
    if (R() >= E.chance) return null;
    const pick = ['bottle', 'dolphins', 'rats', 'driftwood'][Math.floor(R() * 4)];
    if (pick === 'bottle') { const g = Math.round(between(R, E.bottle) * voy.scale); st.gold += g; voy.gold += g; return { kind: pick, gold: g, text: 'A bottle bobs past. Inside, a note and a few coins: +' + g + ' gold.' }; }
    if (pick === 'dolphins') { if (TB.cheer) TB.cheer(st, E.dolphins); return { kind: pick, text: 'Dolphins race the bow all morning. The crew cheer up.' }; }
    if (pick === 'rats') { const f = Math.min(st.food, Math.round(between(R, E.rats))); st.food = Math.round((st.food - f) * 10) / 10; return { kind: pick, food: f, text: f ? 'Rats got into the stores: -' + f + ' food.' : 'Rats in the hold... but there was no food left to eat.' }; }
    const h = Math.min(E.driftwood, TB.stats(st).hullMax - st.hull); st.hull += h; return { kind: pick, hull: h, text: 'Good driftwood floats by. The carpenter patches the hull (+' + h + ').' };
  };
  const baseSail = TB.sailTo;
  TB.sailTo = function (st, voy, id) { const out = baseSail(st, voy, id); if (out) out.event = TB.dayEvent(st, voy, TB.rng((voy.seed || 1) * 31 + voy.day * 7)); return out; };

  // The convoy: trade with it...
  TB.convoyTrade = function (st, voy) {
    const g = TB.sellLoot(st, voy, TB.EVENTS.convoy.tradeMul);
    return { gold: g };
  };
  TB.convoyFoodPrice = () => Math.ceil(TB.EVENTS.merchant.foodPackPrice / 2);
  // ...or attack it (TB.newBattle with kind 'escort'); afterwards merchants this voyage pay less.
  TB.robbedConvoy = function (voy) { voy.wanted = true; };

  // A reef cove
  TB.reef = function (st, voy, R, go) {
    if (!go) return { skipped: true };
    const E = TB.EVENTS.reef, s = TB.stats(st), best = st.crew.reduce((m, c) => Math.max(m, c.sail), 0);
    const risk = (1 - clamp(E.safe + E.sail * best, 0, 0.95)) * (TB.hasRelic(st, 'coin') ? TB.RELIC_RULES.coin : 1), safe = R() >= risk;
    let hull = 0;
    if (!safe) { hull = Math.round(between(R, E.hull) * Math.sqrt(voy.scale) * s.pumpK * (TB.hasRelic(st, 'glass') ? TB.RELIC_RULES.glass : 1)); st.hull = Math.max(0, st.hull - hull); }
    const k = safe ? 1 : E.badLoot, l = TB.addLoot(st, voy, between(R, E.loot) * voy.scale * k), gold = Math.round(between(R, E.gold) * voy.scale * k);
    st.gold += gold; voy.gold += gold;
    return { safe, hull, loot: l.got, lost: l.lost, gold, sunk: st.hull <= 0, risk };
  };

  /* ================= battles: rocks, night, powder, relics ================= */
  TB.ROCKS = { r: [22, 40], dmg: 5, cool: 1.0, slow: 0.3, clear: 170 };
  const baseBattle = TB.newBattle;
  TB.newBattle = function (st, voy, kind, seed, rival) {
    const b = baseBattle(st, voy, kind, seed, rival), sea = TB.seaOf(voy), s = TB.stats(st, voy ? voy.loot : 0), RR = TB.RELIC_RULES, R = TB.rng((seed | 0) + 17);
    const me = b.me;
    me.pumpK = s.pumpK; me.powder = s.powder;
    me.dmg *= (1 + TB.POWDER.dmg * s.powder) * (TB.hasRelic(st, 'tooth') ? RR.tooth : 1);
    b.surrenderK = TB.hasRelic(st, 'bell') ? RR.bellSurrender : 1;
    // rocks (not too close to where the ships start, and not on top of each other)
    if (sea.rocks && !b.foe.legend) { // (a legend meets you in open water)
      const A = TB.BATTLE.arena, n = Math.round(between(R, sea.rocks)), C = TB.ROCKS; b.rocks = [];
      for (let tries = 0; b.rocks.length < n && tries < 200; tries++) {
        const r = between(R, C.r), x = 120 + R() * (A.w - 240), y = 120 + R() * (A.h - 240);
        if (b.ships.some((sh) => hyp(sh.x, sh.y, x, y) < C.clear + r) || b.rocks.some((o) => hyp(o.x, o.y, x, y) < o.r + r + 60)) continue;
        b.rocks.push({ x, y, r, seed: Math.floor(R() * 1e6) });
      }
    }
    // night (Blackwater) or the Drowned Bell's fog: you only see so far. A crow's nest and the Lantern see further.
    const base = sea.night || (TB.hasRelic(st, 'bell') ? RR.bellSight : 0);
    if (base) { b.night = !!sea.night; b.dark = true; b.fogT = 1e9; b.sight = Math.round(base * (TB.hasRelic(st, 'lantern') ? RR.lantern : 1) + s.sight); }
    b.seeK = 1 + (TB.hasRelic(st, 'lantern') ? RR.lantern - 1 : 0); // (the legends' own fog and ink: the lantern and nest help there too)
    b.sightPlus = s.sight;
    return b;
  };
  // each step: ships hitting rocks
  TB.seaStep = function (b, dt) {
    if (!b.rocks) return;
    const C = TB.ROCKS;
    for (const s of b.ships) {
      if (s.kind === 'kraken') continue;
      if (s.rockT > 0) s.rockT -= dt;
      for (const o of b.rocks) {
        const d = hyp(s.x, s.y, o.x, o.y), reach = o.r + s.beam * 0.6;
        if (d >= reach || d === 0) continue;
        // pushed back out, slowed, and (now and then) holed
        s.x = o.x + ((s.x - o.x) / d) * reach; s.y = o.y + ((s.y - o.y) / d) * reach;
        // (only sailing into it hurts: a ship touching a rock while turning away can still get going)
        const into = Math.cos(s.a) * (o.x - s.x) + Math.sin(s.a) * (o.y - s.y) > 0, fast = s.v > 8;
        if (!into) continue;
        s.v *= C.slow;
        if (fast && !(s.rockT > 0)) { const dmg = C.dmg * (b.voy ? Math.sqrt(b.voy.scale) : 1) * (s.pumpK || 1); s.hull = Math.max(0, s.hull - dmg); s.rockT = C.cool; b.events.push({ type: 'rock', who: s.side, x: s.x, y: s.y, dmg }); }
      }
    }
  };
  // a cannonball that hits a rock stops there
  TB.rockHit = function (b, shot) {
    if (!b.rocks) return false;
    for (const o of b.rocks) if (hyp(o.x, o.y, shot.x, shot.y) < o.r) { b.events.push({ type: 'rockHit', x: shot.x, y: shot.y }); return true; }
    return false;
  };
  // captains (and the bot) steer around rocks ahead of them
  TB.avoidRocks = function (b, s, desired) {
    if (!b.rocks) return desired;
    const look = 140 + s.v * 1.6;
    for (let pass = 0; pass < 2; pass++) for (const o of b.rocks) {
      const dx = o.x - s.x, dy = o.y - s.y, d = Math.hypot(dx, dy);
      if (d > look + o.r) continue;
      // the course would pass too close: take the edge of the rock nearest the course (a wider berth when close)
      const toRock = Math.atan2(dy, dx), half = Math.asin(Math.min(1, (o.r + s.beam + 26) / Math.max(1, d))), off = TB.angDiff(desired, toRock);
      if (Math.abs(off) < half) desired = toRock + (off >= 0 ? half : -half) * 1.05;
    }
    return desired;
  };
  // the powder store: a hit on your hull may set it off
  TB.powderCheck = function (b, s) {
    if (!s.powder || s.hull <= 0) return;
    if (b.R() < TB.POWDER.chance * s.powder) {
      s.hull = Math.max(0, s.hull - TB.POWDER.blast);
      const all = s.guns.L.concat(s.guns.R).filter((g) => g.hp > 0); if (all.length) all[Math.floor(b.R() * all.length)].hp -= 0.5;
      b.events.push({ type: 'blast', who: s.side, x: s.x, y: s.y });
    }
  };
  // how far you can see right now in a battle (Infinity: clear)
  TB.sightNow = (b) => (b.fogT > 0 ? (b.sight || 260) : Infinity);

  // prizes: Blackwater's richer battles, the Bone Dice
  const baseResult = TB.battleResult;
  TB.battleResult = function (st, voy, b) {
    const out = baseResult(st, voy, b);
    if (out.win) {
      const k = (TB.seaOf(voy).prizeMul || 1) * (TB.hasRelic(st, 'dice') ? TB.RELIC_RULES.dice : 1);
      if (k !== 1) { const extra = Math.round(out.gold * (k - 1)); st.gold += extra; voy.gold += extra; out.gold += extra; }
      if (b.kind === 'escort') { TB.robbedConvoy(voy); out.robbed = true; }
    }
    return out;
  };
})(typeof window !== 'undefined' ? window : globalThis);
