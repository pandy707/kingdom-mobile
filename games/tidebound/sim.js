/* Tidebound 1 - rules: the ship (built from parts on a deck grid), its crew, voyages (a chart of stops), the stops
   themselves, and real-time sea battles. No DOM (the tests and the soak load it in Node). Numbers live in data.js. */
(function (root) {
  'use strict';
  const TB = root.TB;
  const TAU = Math.PI * 2;
  const hyp = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
  TB.angDiff = angDiff;
  TB.rng = function (seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const between = (R, [a, b]) => a + R() * (b - a);
  const ibetween = (R, [a, b]) => Math.floor(a + R() * (b - a + 1));

  /* ================= the ship ================= */
  TB.cellOk = (c, r) => r >= 0 && r < TB.DECK_H && c >= 0 && c < TB.DECK_W && TB.DECK[r][c] === '#';
  const emptyGrid = () => Array.from({ length: TB.DECK_H }, () => Array(TB.DECK_W).fill(''));

  // A fresh captain: the start ship, a little gold and food, and two crew.
  TB.newGame = function (seed) {
    const R = TB.rng(seed == null ? 1 : seed);
    const st = { v: 1, gold: TB.START.gold, food: TB.START.food, grid: emptyGrid(), crew: [], nextId: 1, hull: 0, unlocked: 1, best: 0, done: 0, recruits: [],
      stats: { battles: 0, wins: 0, surrenders: 0, wrecks: 0, voyages: 0, sunk: 0, boarded: 0 } };
    for (const [k, c, r] of TB.START.layout) st.grid[r][c] = k;
    for (let i = 0; i < TB.START.crew; i++) st.crew.push(TB.makeCrew(st, R));
    st.hull = TB.stats(st).hullMax;
    TB.refreshRecruits(st, R);
    return st;
  };

  // A save, cleaned part by part: anything broken falls back; parts on bad squares (or cannons off the edge) are dropped.
  TB.cleanSave = function (raw, seed) {
    const st = TB.newGame(seed);
    if (!raw || typeof raw !== 'object') return st;
    const num = (v, lo, hi, d) => (Number.isFinite(+v) && v !== null && v !== '' ? clamp(+v, lo, hi) : d);
    st.gold = Math.floor(num(raw.gold, 0, 1e9, st.gold)); st.food = Math.floor(num(raw.food, 0, 9999, st.food));
    st.unlocked = Math.floor(num(raw.unlocked, 1, 999, 1)); st.best = Math.floor(num(raw.best, 0, 999, 0)); st.done = Math.floor(num(raw.done, 0, 1e6, 0));
    if (Array.isArray(raw.grid)) {
      st.grid = emptyGrid();
      for (let r = 0; r < TB.DECK_H; r++) for (let c = 0; c < TB.DECK_W; c++) {
        const k = raw.grid[r] && raw.grid[r][c];
        if (TB.PARTS[k] && TB.cellOk(c, r) && (!TB.PARTS[k].edge || c === 0 || c === TB.DECK_W - 1)) st.grid[r][c] = k;
      }
    }
    if (Array.isArray(raw.crew)) {
      const seen = new Set();
      st.crew = raw.crew.filter((c) => c && typeof c.name === 'string').slice(0, 40).map((c) => ({
        id: Math.floor(num(c.id, 1, 1e9, 1)), name: c.name.slice(0, 30), traits: (Array.isArray(c.traits) ? c.traits : []).filter((t) => TB.TRAITS[t]).slice(0, 2),
        gun: num(c.gun, 0, 1, 0), sail: num(c.sail, 0, 1, 0), carp: num(c.carp, 0, 1, 0), hp: num(c.hp, 1, 100, 100), voyages: Math.floor(num(c.voyages, 0, 1e6, 0)),
      })).filter((c) => !seen.has(c.id) && seen.add(c.id));
      st.nextId = Math.max(1, ...st.crew.map((c) => c.id + 1), Math.floor(num(raw.nextId, 1, 1e9, 1)));
    }
    st.hull = num(raw.hull, 1, TB.stats(st).hullMax, TB.stats(st).hullMax);
    if (Array.isArray(raw.recruits)) st.recruits = raw.recruits.filter((c) => c && typeof c.name === 'string').slice(0, 5).map((c) => ({ id: 0, name: c.name.slice(0, 30), traits: (c.traits || []).filter((t) => TB.TRAITS[t]).slice(0, 2), gun: num(c.gun, 0, 1, 0), sail: num(c.sail, 0, 1, 0), carp: num(c.carp, 0, 1, 0), hp: 100, voyages: 0 }));
    const s0 = raw.stats && typeof raw.stats === 'object' ? raw.stats : {};
    for (const k of Object.keys(st.stats)) st.stats[k] = Math.floor(num(s0[k], 0, 1e9, 0));
    return st;
  };

  const parts = (st) => { const out = []; for (let r = 0; r < TB.DECK_H; r++) for (let c = 0; c < TB.DECK_W; c++) if (st.grid[r][c]) out.push({ k: st.grid[r][c], c, r }); return out; };
  TB.parts = parts;
  TB.count = (st, k) => parts(st).filter((p) => p.k === k).length;

  // Everything the layout adds up to. loot = crates on board (they weigh a little too).
  TB.stats = function (st, loot) {
    const S = TB.SHIP, ps = parts(st);
    let weight = S.baseWeight + S.helmWeight, wr = (TB.DECK_H - 1) * S.helmWeight, wc = 2 * S.helmWeight, sails = 0, hold = 0, beds = 1, repair = 0, heal = 0, food = 1, armor = 0, ghost = 0;
    const guns = { L: [], R: [] };
    for (const p of ps) {
      const P = TB.PARTS[p.k];
      weight += P.weight; wr += p.r * P.weight; wc += p.c * P.weight;
      if (P.sail) sails += P.sail;
      if (P.hold) hold += P.hold;
      if (P.beds) beds += P.beds;
      if (P.repair) repair += P.repair;
      if (P.armor) armor += P.armor; // (K4-C: kraken plating)
      if (P.ghost) ghost += P.sail; // (K4-C: ghost sails)
      if (P.heal) heal += P.heal;
      if (P.food) food = Math.min(food, P.food);
      if (P.edge) (p.c === 0 ? guns.L : guns.R).push({ row: p.r, hp: 1 });
    }
    const lw = (loot || 0) * S.lootWeight; weight += lw;
    const used = weight - S.baseWeight - lw;
    const cmRow = (wr + (loot ? lw * 4 : 0)) / Math.max(1e-6, used + (loot ? lw : 0)), cmCol = (wc + (loot ? lw * 2 : 0)) / Math.max(1e-6, used + (loot ? lw : 0));
    const trim = (3.5 - cmRow) / 3.5, list = (cmCol - 2) / 2; // trim > 0 = bow-heavy; list > 0 = leans right
    const listK = 1 - 0.3 * Math.min(1, Math.abs(list) * 1.5);
    const speed = ((S.thrust + S.perSail * sails) / (0.5 + weight / S.weightK)) * listK;
    const turn = (S.turn * (1 - 0.5 * Math.min(1, Math.abs(trim) * 1.4))) / (1 + weight / S.turnWeightK);
    const warnings = [];
    if (!sails) warnings.push('No sails: the ship can barely move.');
    if (trim > 0.25) warnings.push('Bow-heavy: it turns slowly. Move weight back.');
    if (trim < -0.25) warnings.push('Stern-heavy: it turns slowly. Move weight forward.');
    if (Math.abs(list) > 0.25) warnings.push('Leans to the ' + (list > 0 ? 'right' : 'left') + ': slower. Balance the sides.');
    if (!guns.L.length) warnings.push('No cannons on the left side.');
    if (!guns.R.length) warnings.push('No cannons on the right side.');
    return { weight, sails, speed, turn, hullMax: S.hull + armor, ghost: sails ? ghost / sails : 0, sailMax: sails * TB.PARTS.sail.hp, guns, hold, beds, repair, heal, food, trim, list, warnings };
  };

  // Building. buy: pay for a new part; moving or selling never costs.
  TB.canPlace = function (st, k, c, r) {
    const P = TB.PARTS[k];
    if (!P) return 'No such part.';
    if (TB.partOpen && !TB.partOpen(st, k)) return 'Beat ' + TB.LEGENDS[P.legend].name + ' to unlock this part.';
    if (!TB.cellOk(c, r)) return 'No deck there.';
    if (st.grid[r][c]) return 'That square is taken.';
    if (P.edge && c !== 0 && c !== TB.DECK_W - 1) return 'Cannons go on the left or right edge.';
    return '';
  };
  TB.buy = function (st, k, c, r) {
    const why = TB.canPlace(st, k, c, r);
    if (why) return { ok: false, reason: why };
    if (st.gold < TB.PARTS[k].cost) return { ok: false, reason: 'Not enough gold (' + TB.PARTS[k].cost + ').' };
    st.gold -= TB.PARTS[k].cost; st.grid[r][c] = k;
    return { ok: true };
  };
  TB.move = function (st, c0, r0, c1, r1) {
    const k = st.grid[r0] && st.grid[r0][c0];
    if (!k) return { ok: false, reason: 'Nothing there.' };
    if (c0 === c1 && r0 === r1) return { ok: true };
    st.grid[r0][c0] = '';
    const why = TB.canPlace(st, k, c1, r1);
    if (why) { st.grid[r0][c0] = k; return { ok: false, reason: why }; }
    st.grid[r1][c1] = k;
    return { ok: true };
  };
  TB.sell = function (st, c, r) {
    const k = st.grid[r] && st.grid[r][c];
    if (!k) return { ok: false, reason: 'Nothing there.' };
    if (k === 'bunk' && TB.stats(st).beds - 1 < st.crew.length) return { ok: false, reason: 'Someone sleeps there. You have ' + st.crew.length + ' crew.' };
    st.grid[r][c] = ''; const back = Math.floor(TB.PARTS[k].cost * TB.SELL_BACK); st.gold += back;
    st.hull = Math.min(st.hull, TB.stats(st).hullMax);
    return { ok: true, gold: back };
  };

  /* ================= crew ================= */
  TB.makeCrew = function (st, R) {
    const N = TB.NAMES, pick = (a) => a[Math.floor(R() * a.length)];
    const used = new Set(st.crew.map((c) => c.name));
    let name = '';
    for (let k = 0; k < 20 && (!name || used.has(name)); k++) name = pick(N.first) + ' ' + pick(N.last);
    const traits = [pick(TB.TRAIT_LIST)];
    if (R() < 0.55) { const t2 = pick(TB.TRAIT_LIST); if (t2 !== traits[0]) traits.push(t2); }
    return { id: st.nextId++, name, traits, gun: R() * 0.3, sail: R() * 0.3, carp: R() * 0.3, hp: 100, voyages: 0 };
  };
  TB.refreshRecruits = function (st, R) { st.recruits = []; for (let i = 0; i < TB.PORT.recruits; i++) { const c = TB.makeCrew(st, R); st.nextId--; c.id = 0; st.recruits.push(c); } };
  TB.has = (c, t) => c.traits.includes(t);
  TB.skillWord = (v) => TB.SKILL_WORDS.find(([min]) => v >= min)[1];
  TB.wage = (c) => (TB.has(c, 'greedy') ? TB.PORT.greedyWage : TB.PORT.wage);
  TB.hire = function (st, i) {
    const c = st.recruits[i];
    if (!c) return { ok: false, reason: 'Nobody there.' };
    if (st.crew.length >= TB.stats(st).beds) return { ok: false, reason: 'No free bed. Build a bunk first.' };
    if (st.gold < TB.PORT.hire) return { ok: false, reason: 'Not enough gold (' + TB.PORT.hire + ').' };
    st.gold -= TB.PORT.hire; c.id = st.nextId++; st.crew.push(c); st.recruits.splice(i, 1);
    return { ok: true, crew: c };
  };
  TB.dismiss = function (st, id) { const i = st.crew.findIndex((c) => c.id === id); if (i < 0) return false; st.crew.splice(i, 1); return true; };
  // Who does what: the best gunners man the cannons (left first, then right), then the best carpenter, the rest sail.
  TB.jobs = function (st) {
    const s = TB.stats(st), free = st.crew.slice().sort((a, b) => b.gun - a.gun || a.id - b.id);
    const L = [], Rr = [];
    for (let i = 0; i < s.guns.L.length + s.guns.R.length && free.length; i++) {
      const wantL = L.length < s.guns.L.length && (L.length <= Rr.length || Rr.length >= s.guns.R.length);
      (wantL ? L : Rr).push(free.shift());
    }
    free.sort((a, b) => b.carp - a.carp);
    const carpenter = s.repair ? free.shift() || null : null;
    return { L, R: Rr, carpenter, sailors: free };
  };
  TB.jobOf = function (st, c) { const j = TB.jobs(st); return j.L.includes(c) ? 'Gunner (left)' : j.R.includes(c) ? 'Gunner (right)' : j.carpenter === c ? 'Carpenter' : 'Sailor'; };
  const learn = (c, skill, k) => { c[skill] = Math.min(1, c[skill] + TB.LEARN[skill] * k * (1 - c[skill])); };
  TB._learn = learn;

  /* ================= voyages ================= */
  TB.voyageScale = (n) => 1 + TB.VOYAGE.scale * (Math.max(1, n) - 1);
  TB.makeVoyage = function (n, seed, st) {
    const R = TB.rng(seed), V = TB.VOYAGE, W = TB.seaKinds ? TB.seaKinds(n) : V.kinds, kinds = Object.keys(W).filter((k) => W[k] > 0), total = kinds.reduce((s, k) => s + W[k], 0); // (K4-D: each sea has its own mix of stops)
    const pickKind = (layer) => { for (let tries = 0; tries < 20; tries++) { let r = R() * total; for (const k of kinds) { r -= W[k]; if (r <= 0) { if (k === 'pirate' && layer < V.firstPirateLayer) break; return k; } } } return 'calm'; };
    const layers = [];
    let id = 1;
    for (let L = 0; L < V.layers; L++) {
      const n2 = ibetween(R, V.perLayer), row = [];
      for (let i = 0; i < n2; i++) row.push({ id: id++, layer: L, kind: pickKind(L), x: (i + 0.5) / n2, next: [] });
      if (row.every((s) => s.kind === row[0].kind) && row.length > 1) row[1].kind = row[0].kind === 'calm' ? 'island' : 'calm';
      layers.push(row);
    }
    // a merchant somewhere in the middle, so there is always a place to sell and resupply
    if (!layers.slice(2, 5).some((row) => row.some((s) => s.kind === 'merchant'))) layers[3][0].kind = 'merchant';
    const boss = { id: id++, layer: V.layers, kind: 'boss', x: 0.5, next: [] };
    // routes: each stop leads to the nearest one or two in the next row; every stop can be reached
    for (let L = 0; L < V.layers; L++) {
      const row = layers[L], nxt = L + 1 < V.layers ? layers[L + 1] : [boss];
      row.forEach((s, i) => {
        const j = Math.round((i * (nxt.length - 1)) / Math.max(1, row.length - 1));
        s.next.push(nxt[j].id);
        const k = j + (R() < 0.5 ? 1 : -1);
        if (nxt[k] && R() < 0.6) s.next.push(nxt[k].id);
      });
      for (const t of nxt) if (!row.some((s) => s.next.includes(t.id))) row[Math.floor(R() * row.length)].next.push(t.id);
    }
    const all = layers.flat().concat([boss]);
    const legend = st && TB.legendFor ? TB.legendFor(st, n, R) : null; // (K4-C)
    return { n, seed, scale: TB.voyageScale(n), stops: all, start: layers[0].map((s) => s.id), at: 0, day: 0, loot: 0, gold: 0, captain: legend ? TB.LEGENDS[legend].name : TB.BOSSES[(n - 1) % TB.BOSSES.length], legend, log: [], over: null };
  };
  TB.stopById = (voy, id) => voy.stops.find((s) => s.id === id) || null;
  TB.nextStops = (voy) => (voy.at ? TB.stopById(voy, voy.at).next : voy.start).map((id) => TB.stopById(voy, id));

  // Sailing to the next stop takes a day: the crew eat, heal and learn; the carpenter mends.
  TB.sailTo = function (st, voy, id) {
    if (voy.over || !TB.nextStops(voy).some((s) => s.id === id)) return null;
    voy.at = id; voy.day++;
    const s = TB.stats(st, voy.loot), jobs = TB.jobs(st), out = { hungry: false };
    const eat = st.crew.reduce((n, c) => n + TB.SHIP.foodPerCrew * (TB.has(c, 'hardy') ? 0.7 : 1), 0) * s.food;
    if (st.food >= eat) st.food = Math.round((st.food - eat) * 10) / 10;
    else { st.food = 0; out.hungry = true; for (const c of st.crew) c.hp = Math.max(1, c.hp - 15); }
    for (const c of st.crew) { learn(c, 'sail', TB.has(c, 'seasick') ? 0.4 : 1); if (!out.hungry) c.hp = Math.min(100, c.hp + s.heal * (TB.has(c, 'hardy') ? 1.5 : 1)); }
    if (s.repair && jobs.carpenter && st.hull < s.hullMax) { st.hull = Math.min(s.hullMax, st.hull + s.repair * carpK(jobs.carpenter)); learn(jobs.carpenter, 'carp', 1); }
    return Object.assign(out, { stop: TB.stopById(voy, id) });
  };
  const mk = (c) => (TB.moraleK ? TB.moraleK(c) : 1); // (K4-B: a happy crew works better)
  const carpK = (c) => (0.6 + 0.8 * c.carp) * (TB.has(c, 'clumsy') ? 0.7 : 1) * (0.5 + 0.5 * c.hp / 100) * mk(c);
  const keen = (st) => st.crew.some((c) => TB.has(c, 'keen'));
  const addLoot = (st, voy, n) => { const room = Math.max(0, TB.stats(st).hold - voy.loot), k = Math.min(room, Math.max(0, Math.round(n))); voy.loot += k; return { got: k, lost: Math.round(n) - k }; };
  TB.addLoot = addLoot;

  // The stops. Each returns what happened (for the screen to show).
  TB.calm = function (st, voy, R) {
    const E = TB.EVENTS.calm, sailor = st.crew.reduce((m, c) => Math.max(m, c.sail), 0);
    const fish = Math.round(between(R, E.fish) * (1 + sailor));
    st.food += fish; for (const c of st.crew) c.hp = Math.min(100, c.hp + E.heal);
    st.hull = Math.min(TB.stats(st).hullMax, st.hull + E.repair);
    return { fish, heal: E.heal, repair: E.repair };
  };
  TB.wreck = function (st, voy, R, search) {
    if (!search) return { skipped: true };
    const E = TB.EVENTS.wreck, k = keen(st);
    const loot = addLoot(st, voy, between(R, E.loot) * voy.scale + (k ? 1 : 0)), gold = Math.round(between(R, E.gold) * voy.scale);
    st.gold += gold; voy.gold += gold;
    let hurt = null, hull = 0;
    if (R() < E.risk * (k ? 0.67 : 1) * (TB.hasRelic && TB.hasRelic(st, 'coin') ? TB.RELIC_RULES.coin : 1)) {
      if (R() < 0.5 && st.crew.length) { hurt = st.crew[Math.floor(R() * st.crew.length)]; hurt.hp = Math.max(1, hurt.hp - E.hurt); }
      else { hull = Math.round(between(R, E.hullHit)); st.hull = Math.max(0, st.hull - hull); }
    }
    return { loot: loot.got, lost: loot.lost, gold, hurt: hurt && hurt.name, hull, sunk: st.hull <= 0 };
  };
  TB.storm = function (st, voy, R, ride) {
    const E = TB.EVENTS.storm, s = TB.stats(st, voy.loot);
    if (!ride) { const eat = st.crew.length * s.food; st.food = Math.max(0, Math.round((st.food - eat) * 10) / 10); voy.day++; return { around: true, food: eat }; }
    const steady = 1 - 0.4 * Math.min(1, Math.abs(s.list) + Math.abs(s.trim) * 0.5); // a balanced ship rides it better
    const hull = Math.round(between(R, E.hull) / steady * voy.scale ** 0.5);
    st.hull = Math.max(0, st.hull - hull);
    return { hull, sunk: st.hull <= 0 };
  };
  TB.island = function (st, voy, R) {
    const E = TB.EVENTS.island, food = ibetween(R, E.food);
    st.food += food;
    const cast = R() < E.castaway && st.crew.length < TB.stats(st).beds ? TB.makeCrew(st, R) : null;
    if (cast) st.nextId--, cast.id = 0;
    return { food, castaway: cast };
  };
  TB.takeCastaway = function (st, c) { if (!c || st.crew.length >= TB.stats(st).beds) return false; c.id = st.nextId++; st.crew.push(c); return true; };
  // merchant: sell all loot, buy food packs, buy repairs
  TB.lootValue = (voy) => Math.round(((TB.LOOT.value[0] + TB.LOOT.value[1]) / 2) * voy.scale);
  TB.sellLoot = function (st, voy) { const g = voy.loot * TB.lootValue(voy); st.gold += g; voy.gold += g; voy.loot = 0; return g; };
  TB.buyFood = function (st) { const E = TB.EVENTS.merchant; if (st.gold < E.foodPackPrice) return false; st.gold -= E.foodPackPrice; st.food += E.foodPack; return true; };
  TB.buyRepair = function (st) { const E = TB.EVENTS.merchant, max = TB.stats(st).hullMax; if (st.gold < E.repairPackPrice || st.hull >= max) return false; st.gold -= E.repairPackPrice; st.hull = Math.min(max, st.hull + E.repairPack); return true; };

  // The end of a voyage. won: the boss is beaten (sell the loot at home, a bonus, the next voyage opens). Otherwise
  // wrecked: towed home, the loot is lost, the hull left at a third.
  TB.endVoyage = function (st, voy, won) {
    voy.over = won ? 'won' : 'wrecked';
    const out = { won, loot: voy.loot, gold: 0, bonus: 0 };
    if (won) {
      out.gold = TB.sellLoot(st, voy); out.bonus = Math.round(100 * voy.scale); st.gold += out.bonus;
      st.done++; st.stats.voyages++; if (voy.n >= st.unlocked) st.unlocked = voy.n + 1; st.best = Math.max(st.best, voy.n);
      for (const c of st.crew) c.voyages++;
    } else {
      voy.loot = 0; st.stats.wrecks++;
      st.hull = Math.max(st.hull, TB.stats(st).hullMax * TB.WRECKED.hullLeft);
    }
    // wages, at the end of every voyage (unpaid wages are simply owed down to zero gold)
    out.wages = st.crew.reduce((n, c) => n + TB.wage(c), 0); st.gold = Math.max(0, st.gold - out.wages);
    return out;
  };

  /* ================= battles ================= */
  function shipFromState(st, voy, x, y, a) {
    const s = TB.stats(st, voy ? voy.loot : 0), jobs = TB.jobs(st);
    const man = (side, list) => s.guns[side].map((g, i) => Object.assign(g, { man: list[i] || null }));
    return { side: 'me', name: 'Your ship', x, y, a, v: 0, throttle: 2, steer: 0, hull: st.hull, hullMax: s.hullMax, sail: s.sailMax, sailMax: s.sailMax,
      maxSpeed: s.speed * (1 + 0.15 * jobs.sailors.reduce((m, c) => Math.max(m, c.sail), 0)), turn: s.turn, ghost: s.ghost || 0, fearT: 0, grabT: 0, guns: { L: man('L', jobs.L), R: man('R', jobs.R) },
      reload: { L: 0, R: 0 }, dmg: TB.PARTS.cannon.dmg, list: s.list, repair: s.repair && jobs.carpenter ? s.repair * carpK(jobs.carpenter) : 0, carpenter: jobs.carpenter,
      length: TB.SHIP.length, beam: TB.SHIP.beam, hold: s.hold, think: 0, aim: { L: 0, R: 0 }, mode: 'fight', far: 0 };
  }
  function enemyShip(kind, scale, x, y, a, name, n) {
    const E = TB.ENEMIES[kind], nGuns = E.gunsBy ? E.gunsBy[Math.min(E.gunsBy.length, Math.max(1, n || 1)) - 1] : E.guns, guns = (n) => Array.from({ length: n }, (_, i) => ({ row: 1.5 + (i * 4) / Math.max(1, n - 1 || 1), hp: 1, man: null }));
    return { side: 'foe', kind, name: name || E.name, x, y, a, v: 0, throttle: 3, steer: 0, hull: E.hull * scale, hullMax: E.hull * scale, sail: E.sails * TB.PARTS.sail.hp, sailMax: E.sails * TB.PARTS.sail.hp,
      maxSpeed: E.speed, turn: E.turn, guns: { L: guns(nGuns), R: guns(nGuns) }, reload: { L: 0, R: 0 }, reloadBase: E.reload, dmg: E.dmg * scale, list: 0, repair: 0,
      length: E.length, beam: E.beam, think: 0, aim: { L: 0, R: 0 }, mode: 'fight', far: 0, color: E.color, sailColor: E.sail };
  }
  TB.newBattle = function (st, voy, kind, seed, rival) {
    const A = TB.BATTLE.arena, R = TB.rng(seed), d = TB.BATTLE.start;
    const me = shipFromState(st, voy, A.w / 2 - d / 2, A.h / 2 + 80, -Math.PI / 2 + 0.6);
    if (kind === 'boss' && voy && voy.legend) kind = voy.legend; // (K4-C: this sea's captain is a legend)
    const legend = TB.LEGENDS && TB.LEGENDS[kind];
    // (a legend is made for its own sea; later rematches are tougher)
    const foe = legend ? Object.assign(TB.makeLegend(kind, voy ? voy.scale / TB.voyageScale(legend.voyage) : 1, A), kind === 'kraken' ? {} : { x: A.w / 2 + d / 2, y: A.h / 2 - 80, a: Math.PI / 2 + 0.6 }) : enemyShip(kind, voy ? voy.scale : 1, A.w / 2 + d / 2, A.h / 2 - 80, Math.PI / 2 + 0.6, kind === 'boss' && voy ? voy.captain : null, voy ? voy.n : 1);
    if (kind === 'boss') foe.boss = true;
    if (rival) { // (K4-B) a rival captain's own ship: their hull, guns, damage and colours
      const r = TB.rivalShip(rival), gl = (n) => Array.from({ length: n }, (_, i) => ({ row: 1.5 + (i * 4) / Math.max(1, n - 1 || 1), hp: 1, man: null }));
      Object.assign(foe, { name: r.name, hull: r.hull, hullMax: r.hull, guns: { L: gl(r.guns), R: gl(r.guns) }, dmg: r.dmg, maxSpeed: r.speed, sailColor: r.sail, rival: rival.i });
    }
    return { t: 0, R, kind, isBoss: !!foe.boss, wind: R() * TAU, ships: [me, foe], me, foe, shots: [], splash: [], events: [], over: null, st, voy, rival: rival ? rival.i : null, boardCool: 0, fogT: 0 };
  };

  const sideDir = (s, side) => s.a + (side === 'L' ? -Math.PI / 2 : Math.PI / 2);
  const working = (s, side) => s.guns[side].filter((g) => g.hp > 0);
  function reloadTime(s, side) {
    if (s.side === 'foe') return s.reloadBase;
    const gs = working(s, side); if (!gs.length) return Infinity;
    const manned = gs.filter((g) => g.man), k = manned.length ? manned.reduce((n, g) => n + (0.6 + 0.8 * g.man.gun) * (TB.has(g.man, 'quick') ? 1.18 : 1) * (0.5 + 0.5 * g.man.hp / 100) * mk(g.man), 0) / manned.length : 1;
    const unmannedShare = (gs.length - manned.length) / gs.length;
    return (TB.BATTLE.reload / k) * (1 + unmannedShare * (TB.BATTLE.unmanned - 1));
  }
  TB.reloadTime = reloadTime;
  // Fire one side: every working cannon on it shoots a ball out to that side.
  TB.fire = function (b, s, side) {
    if (b.over || s.reload[side] > 0) return false;
    const gs = working(s, side); if (!gs.length) return false;
    const dir = sideDir(s, side), B = TB.BATTLE.shot;
    for (const g of gs) {
      const off = ((3.5 - g.row) / 3.5) * s.length * 0.4, x = s.x + Math.cos(s.a) * off, y = s.y + Math.sin(s.a) * off;
      const skill = g.man ? g.man.gun : 0, steady = g.man && TB.has(g.man, 'steady') ? B.steadyFix : 1;
      const spread = B.spread * (s.side === 'foe' ? 1.3 : 1) * (1 - 0.5 * skill) * steady * (1 + Math.abs(s.list) * 0.6);
      const d = dir + (b.R() - 0.5) * 2 * spread, sp = B.speed * (0.94 + b.R() * 0.12);
      let dmg = s.dmg * (g.man ? (1 + 0.5 * g.man.gun) * (TB.has(g.man, 'brave') ? 1.15 : 1) * (0.6 + 0.4 * g.man.hp / 100) * mk(g.man) : 0.85);
      b.shots.push({ x, y, vx: Math.cos(d) * sp + Math.cos(s.a) * s.v * 0.5, vy: Math.sin(d) * sp + Math.sin(s.a) * s.v * 0.5, life: B.range / B.speed, from: s, dmg, fear: s.legend === 'drowned' });
      if (g.man) learn(g.man, 'gun', 1);
    }
    s.reload[side] = reloadTime(s, side) * (s.fearT > 0 && TB.LEGENDS ? TB.LEGENDS.drowned.fear.reload : 1);
    b.events.push({ type: 'fire', who: s.side, side, n: gs.length, x: s.x, y: s.y });
    return true;
  };
  function hits(s, x, y) {
    const dx = x - s.x, dy = y - s.y, along = Math.cos(s.a) * dx + Math.sin(s.a) * dy, across = -Math.sin(s.a) * dx + Math.cos(s.a) * dy;
    return (along / (s.length / 2)) ** 2 + (across / (s.beam / 2)) ** 2 <= 1;
  }
  function damage(b, s, dmg, x, y) {
    const r = b.R(), B = TB.BATTLE;
    let what = 'hull';
    if (r < B.hitSails && s.sail > 0) { s.sail = Math.max(0, s.sail - dmg * 1.3); what = 'sails'; }
    else if (r < B.hitSails + B.hitGun) { const all = s.guns.L.concat(s.guns.R).filter((g) => g.hp > 0); if (all.length) { const g = all[Math.floor(b.R() * all.length)]; g.hp -= 0.5; what = g.hp <= 0 ? 'gunLost' : 'gun'; } else s.hull -= dmg; }
    else s.hull -= dmg;
    s.hull = Math.max(0, s.hull);
    b.events.push({ type: 'hit', who: s.side, what, x, y, dmg });
  }
  function windK(b, s) {
    const W = TB.BATTLE.wind, d = Math.abs(angDiff(s.a, b.wind)) / Math.PI; // 0 = wind at your back, 1 = into the wind
    const k = d < 0.5 ? W.downwind + (W.beam - W.downwind) * (d / 0.5) : W.beam + (W.upwind - W.beam) * ((d - 0.5) / 0.5);
    return s.ghost > 0 && k < W.beam ? k + (W.beam - k) * s.ghost : k; // (K4-C: ghost sails ignore a head wind)
  }
  TB.windK = windK;
  function moveShip(b, s, dt) {
    const A = TB.BATTLE.arena;
    const target = s.maxSpeed * (s.throttle / 3) * windK(b, s) * (s.sailMax ? 0.35 + 0.65 * (s.sail / s.sailMax) : 0.2) * (s.grabT > 0 ? 0.5 : 1);
    const acc = TB.SHIP.accel;
    s.v += clamp(target - s.v, -acc * 1.6 * dt, acc * dt);
    const tr = s.turn * (0.35 + 0.65 * clamp(s.v / Math.max(1, s.maxSpeed * 0.5), 0, 1));
    s.a += clamp(s.steer, -1, 1) * tr * dt;
    s.x += Math.cos(s.a) * s.v * dt; s.y += Math.sin(s.a) * s.v * dt;
    const m = 30;
    if (s.x < m || s.x > A.w - m || s.y < m || s.y > A.h - m) { s.x = clamp(s.x, m, A.w - m); s.y = clamp(s.y, m, A.h - m); s.v *= 1 - 2 * dt; }
    for (const k of ['L', 'R']) if (s.reload[k] > 0) s.reload[k] -= dt;
    if (s.repair && s.hull > 0 && s.hull < s.hullMax) s.hull = Math.min(s.hullMax, s.hull + s.repair * TB.BATTLE.repairInBattle * dt);
  }

  // The computer captain (and the soak's bot for your side): sail to put your stronger side against the other ship at a
  // good range, fire when it lines up (after a short reaction), run when badly hurt.
  TB.ai = function (b, s, t, dt) {
    const A = TB.BATTLE.arena, AI = TB.BATTLE.ai, d = hyp(s.x, s.y, t.x, t.y);
    const lead = Math.min(1.2, d / TB.BATTLE.shot.speed), tx = t.x + Math.cos(t.a) * t.v * lead, ty = t.y + Math.sin(t.a) * t.v * lead;
    const bearing = Math.atan2(ty - s.y, tx - s.x);
    let desired, throttle = 3;
    if (s.mode === 'flee') desired = bearing + Math.PI;
    else {
      const ready = (k) => working(s, k).length * (s.reload[k] <= 1 ? 2 : 1);
      const side = ready('L') >= ready('R') ? 'L' : 'R', sgn = side === 'L' ? 1 : -1;
      desired = bearing + sgn * Math.PI / 2;
      if (d > AI.range[1]) desired -= sgn * Math.min(0.9, (d - AI.range[1]) / 200);
      else if (d < AI.range[0]) desired += sgn * 0.6;
      throttle = d > AI.range[1] + 160 ? 3 : 2;
    }
    // keep off the edge of the sea
    const m = 140;
    if (s.x < m || s.x > A.w - m || s.y < m || s.y > A.h - m) desired = Math.atan2(A.h / 2 - s.y, A.w / 2 - s.x);
    if (b.rocks) desired = TB.avoidRocks(b, s, desired); // (K4-D)
    const seen = !b.dark || d < (b.sight || 300) + 20; // (at night or in the Bell's fog, nobody fires at what they can't see)
    s.steer = clamp(angDiff(desired, s.a) * 2.2, -1, 1);
    s.throttle = throttle;
    for (const k of ['L', 'R']) {
      const off = Math.abs(angDiff(sideDir(s, k), bearing));
      if (off < 0.22 && d < TB.BATTLE.shot.range * 0.95 && seen && s.reload[k] <= 0 && !s.ghost && working(s, k).length) { s.aim[k] += dt; if (s.aim[k] >= AI.react) { TB.fire(b, s, k); s.aim[k] = 0; } }
      else s.aim[k] = 0;
    }
  };

  TB.stepBattle = function (b, dt) {
    if (b.over || b.boarding) return;
    b.t += dt;
    if (b.boardCool > 0) b.boardCool -= dt;
    const { me, foe } = b, B = TB.BATTLE;
    // the other captain's mood: run when badly hurt (a boss never runs); give up when beaten and you are clearly winning
    if (!foe.boss && foe.mode !== 'flee' && foe.hull < foe.hullMax * B.flee) { foe.mode = 'flee'; b.events.push({ type: 'flee' }); }
    // (a beaten crew doesn't always give up at once: each second there is a chance they strike their flag; some fight on and sink)
    if (!foe.boss && foe.hull < foe.hullMax * B.surrender * (b.surrenderK || 1) && me.hull / me.hullMax > foe.hull / foe.hullMax && b.R() < B.surrenderPerSec * dt) { b.over = { win: true, surrender: true }; b.events.push({ type: 'surrender' }); return; }
    if (foe.legend) TB.legendStep(b, dt); // (K4-C)
    const kraken = foe.kind === 'kraken';
    if (!kraken) TB.ai(b, foe, me, dt);
    if (b.autoMe) TB.ai(b, me, kraken ? TB.krakenTarget(b) : foe, dt);
    moveShip(b, me, dt); if (!kraken) moveShip(b, foe, dt);
    if (b.rocks) TB.seaStep(b, dt); // (K4-D: rocks)
    for (let i = b.shots.length - 1; i >= 0; i--) {
      const s = b.shots[i];
      s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
      const target = s.from === me ? foe : me;
      if (target === foe && kraken) { if (TB.krakenHit(b, s)) { b.shots.splice(i, 1); continue; } if (!foe.up) { if (s.life <= 0) b.shots.splice(i, 1); continue; } }
      if (b.rocks && TB.rockHit(b, s)) { b.shots.splice(i, 1); continue; }
      if (target === foe && foe.ghost) { if (s.life <= 0) b.shots.splice(i, 1); continue; } // (a faded ghost ship: the balls fly straight through)
      if (hits(target, s.x, s.y)) { if (kraken && target === foe) { foe.hull = Math.max(0, foe.hull - s.dmg); b.events.push({ type: 'hit', who: 'foe', what: 'head', x: s.x, y: s.y, dmg: s.dmg }); } else { damage(b, target, s.dmg, s.x, s.y); if (target.powder) TB.powderCheck(b, target); } if (s.fear && target === me) me.fearT = TB.LEGENDS.drowned.fear.time; b.shots.splice(i, 1); continue; }
      if (s.life <= 0) { b.events.push({ type: 'splash', x: s.x, y: s.y }); b.shots.splice(i, 1); }
    }
    // how it ends: a ship sinks, one sails out of reach, or (so it never runs forever) the pirates give up the chase
    if (foe.hull <= 0) { b.over = { win: true, sunk: true }; b.events.push({ type: 'sunk', who: 'foe' }); return; }
    if (me.hull <= 0) { b.over = { win: false, sunk: true }; b.events.push({ type: 'sunk', who: 'me' }); return; }
    const d = hyp(me.x, me.y, foe.x, foe.y);
    me.far = d > B.escape ? me.far + dt : 0;
    if (me.far > 4) { b.over = foe.mode === 'flee' ? { win: false, gotAway: true } : { win: false, escaped: true }; b.events.push({ type: 'apart' }); return; }
    if (b.t > B.timeLimit * (foe.legend ? TB.LEGEND_RULES.timeMul : 1)) { b.over = { win: false, timeUp: true }; b.events.push({ type: 'apart' }); }
  };

  // What a finished battle means for the voyage: the hull you are left with, loot and gold, and stats.
  TB.battleResult = function (st, voy, b) {
    const E = TB.ENEMIES[b.kind] || TB.LEGENDS[b.kind], o = b.over, R = b.R, out = { win: !!o.win, surrender: !!o.surrender, boarded: !!o.boarded, loot: 0, lost: 0, gold: 0 };
    if (o.win && TB.LEGENDS && TB.LEGENDS[b.kind]) { out.legend = b.kind; if (!st.legends.includes(b.kind)) { st.legends.push(b.kind); out.reward = TB.LEGENDS[b.kind].reward; } } // (K4-C)
    st.hull = Math.max(0, Math.round(b.me.hull));
    st.stats.battles++;
    if (o.win) {
      st.stats.wins++; if (o.surrender) st.stats.surrenders++; else if (o.boarded) st.stats.boarded = (st.stats.boarded || 0) + 1; else st.stats.sunk++;
      const k = o.boarded ? TB.BOARD.lootMul : o.surrender ? 1.4 : 0.7, l = addLoot(st, voy, between(R, E.loot) * voy.scale * k + (o.surrender || o.boarded ? 1 : 0));
      out.loot = l.got; out.lost = l.lost; out.gold = Math.round(between(R, E.gold) * voy.scale * (o.boarded ? TB.BOARD.goldMul : k));
      st.gold += out.gold; voy.gold += out.gold;
    }
    out.sunk = o.sunk && !o.win;
    return out;
  };
})(typeof window !== 'undefined' ? window : globalThis);
