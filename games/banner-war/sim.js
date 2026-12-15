/* Banner War - battle simulation: units, combat, flags, economy, the enemy general (AI) and win rules.
   No DOM here, so the soak test can run whole battles in Node. */
(function (root) {
  'use strict';
  const BW = root.BW;
  const ENEMY = { blue: 'red', red: 'blue' };
  const CELL = 32;

  function rng(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const hyp = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

  /* ================= setup ================= */

  /* ---------- Custom Battles (K3-H) ---------- */
  // Everything a Custom Battle can change. Defaults = a normal battle on that map with every unit allowed for you
  // and the map's own army for the enemy.
  BW.customDefaults = function (mapId) {
    const map = BW.MAPS.find((m) => m.id === mapId) || BW.MAPS[0], E = BW.ECONOMY, units = {};
    for (const [t, st] of Object.entries(BW.UNITS)) units[t] = { cost: st.cost, you: BW.PLAYER_ROSTER.includes(t), enemy: t === 'miner' || map.enemyRoster.includes(t), youStart: 0, enemyStart: 0 };
    return { mapId: map.id, difficulty: 'normal', time: Math.round(map.time / 60), cap: map.popCap || E.popCap, train: 1, income: 1,
      gold: { blue: E.startGold, red: E.startGold }, keep: { blue: 0, red: 0 }, units };
  };
  // Clean a saved / typed set of rules: anything broken falls back to the default, every number is kept in its limits.
  BW.cleanCustom = function (c) {
    c = c && typeof c === 'object' ? c : {};
    const C = BW.CUSTOM, D = BW.customDefaults(c.mapId), num = (v, lim, def) => (Number.isFinite(+v) && v !== null && v !== '' ? Math.round(Math.max(lim[0], Math.min(lim[1], +v))) : def);
    const pick = (v, list, def) => (list.includes(+v) ? +v : def), side = (o, k) => (o && typeof o === 'object' ? o[k] : undefined);
    const out = { mapId: D.mapId, difficulty: BW.DIFFICULTY[c.difficulty] ? c.difficulty : D.difficulty, time: num(c.time, C.time, D.time), cap: num(c.cap, C.cap, D.cap),
      train: pick(c.train, C.train, 1), income: pick(c.income, C.income, 1), gold: {}, keep: {}, units: {} };
    for (const t2 of ['blue', 'red']) { out.gold[t2] = num(side(c.gold, t2), C.gold, D.gold[t2]); out.keep[t2] = num(side(c.keep, t2), [0, BW.KEEP_UPGRADES.length], 0); }
    for (const [t2, d] of Object.entries(D.units)) {
      const u = c.units && typeof c.units === 'object' && c.units[t2] && typeof c.units[t2] === 'object' ? c.units[t2] : {};
      out.units[t2] = { cost: num(u.cost, C.cost, d.cost), you: BW.PLAYER_ROSTER.includes(t2) && (typeof u.you === 'boolean' ? u.you : d.you), enemy: typeof u.enemy === 'boolean' ? u.enemy : d.enemy,
        youStart: num(u.youStart, C.start, 0), enemyStart: num(u.enemyStart, C.start, 0) };
    }
    return out;
  };
  // What a unit costs and how long it trains in this battle
  BW.unitCost = (s, type) => (s && s.custom ? s.custom.units[type].cost : BW.UNITS[type].cost);
  BW.unitBuild = (s, type) => BW.UNITS[type].build / (s && s.custom ? s.custom.train : 1);

  BW.createBattle = function (o) {
    const custom = o.custom ? BW.cleanCustom(o.custom) : null;
    if (custom) { o = Object.assign({}, o, { mapId: custom.mapId, difficulty: custom.difficulty }); }
    const map = BW.MAPS.find((m) => m.id === o.mapId) || BW.MAPS[0];
    const diff = BW.DIFFICULTY[o.difficulty] || BW.DIFFICULTY.normal;
    const R = rng(o.seed == null ? 12345 : o.seed);
    const team = (name) => {
      const [x, y] = map.keeps[name];
      const other = map.keeps[ENEMY[name]];
      const dir = other[0] >= x ? 1 : -1;
      return {
        name, dir,
        gold: custom ? custom.gold[name] : BW.ECONOMY.startGold,
        income: (name === 'red' ? diff.income * (map.aiIncome || 1) : 1) * (custom ? custom.income : 1),
        cap: custom ? custom.cap : map.popCap || BW.ECONOMY.popCap,
        // Everyone can train Miners (in a Custom Battle: only the units allowed for that side).
        roster: custom ? Object.keys(BW.UNITS).filter((t) => custom.units[t][name === 'blue' ? 'you' : 'enemy'])
          : ['miner'].concat(name === 'blue' ? o.unlocked || BW.STARTING_UNITS : map.enemyRoster).filter((t, i, a) => BW.UNITS[t] && a.indexOf(t) === i),
        queue: [],      // training queue: [{ type, left, total }], the first one is training now
        stored: [],     // (K5-H) troops inside the castle (taken off the map; they keep their health and enchantment)
        plan: {},       // (K5-H) defense plan: { footman: { x, y, r } } = where that type goes when let out
        afterTrain: name === 'blue' ? 'rally' : 'army', // (K5-H) what new troops do (BW.AFTER_TRAIN)
        stance: 'rally', gather: name === 'blue', // (your new troops go to your rally flag first)
        rallies: [{ x: x + dir * 64, y: y + (other[1] - y) * 0.12 }], rallyNext: 0, // (K3-J: up to BW.RALLY.max flags, new troops shared out in turn)
        keep: { kind: 'keep', id: name === 'blue' ? -1 : -2, team: name, x, y, hp: BW.KEEP.hp, max: BW.KEEP.hp, radius: BW.KEEP.radius, alive: true, cd: 0, dmg: BW.KEEP.dmg, level: 0 },
        ai: null,
        mined: 0,
      };
    };
    const s = {
      map, diff, R, t: 0, timeLeft: custom ? custom.time * 60 : map.time, nextId: 1, custom,
      units: [], shots: [], events: [], over: null,
      teams: { blue: team('blue'), red: team('red') },
      flags: map.flags.map(([x, y], i) => ({ i, x, y, p: 0, owner: null })),
      mines: (map.mines || []).map(([x, y], i) => ({ i, x, y, gold: BW.MINE.gold, max: BW.MINE.gold })),
      grid: new Map(),
      mode: custom ? null : map.mode || null, // (K5-S: a Chapter 2 battle's own way to win; not in Custom Battles)
      vents: (map.vents || []).map(([x, y, r], i) => ({ x, y, r, t: 6 + ((i * 7) % BW.VENT.every) })),
      chests: [], chestT: BW.CHEST.first, score: { blue: 0, red: 0 }, waveN: 0, boss: null,
    };
    for (const T of Object.values(s.teams)) Object.defineProperty(T, 'rally', { get() { return this.rallies[0]; }, set(v) { this.rallies[0] = v; }, enumerable: true });
    s.teams.blue.enchants = !!(o.enchants || custom); // (K3-K: you, once unlocked; always in a Custom Battle)
    s.teams.red.enchants = !!(diff.enchant > 0 && (custom || map.enemyEnchants)); // (K3-N: the enemy too, from Green Vale on)
    s.teams.red.ai = { timer: 2, saveFor: null };
    if (o.playerAI) s.teams.blue.ai = { timer: 2, saveFor: null };
    if (custom) for (const name of ['blue', 'red']) {
      // the keep starts upgraded (for free) and the starting troops stand ready
      const k = s.teams[name].keep;
      for (let i = 0; i < custom.keep[name]; i++) { const up = BW.KEEP_UPGRADES[i]; k.level++; k.max += up.hp; k.hp += up.hp; k.dmg += up.dmg; s.teams[name].cap += BW.ECONOMY.capPerKeep; } // (K5-E: and the army cap)
      for (const [t, u] of Object.entries(custom.units)) for (let i = 0; i < u[name === 'blue' ? 'youStart' : 'enemyStart']; i++) spawnUnit(s, name, t);
    }
    if (s.mode && s.mode.kind === 'hold') s.mode = Object.assign({}, s.mode, { next: s.mode.first });
    if (s.mode && s.mode.kind === 'boss') {
      const u = spawnUnit(s, 'red', s.mode.unit), k = s.teams.red.keep, K = o.difficulty === 'easy' ? 0.75 : o.difficulty === 'hard' ? 1.15 : 1;
      u.x = k.x + s.teams.red.dir * 34; u.max = u.hp = Math.round(u.max * K); u.boss = true; u.free = true; u.order = { kind: 'defend', told: true }; u.job = { kind: 'boss' }; s.boss = u;
    }
    s.events.length = 0;
    return s;
  };

  // Army size: units on the field plus units waiting in the training queue (so the cap can't be beaten by queueing).
  BW.popField = (s, team) => s.units.reduce((n, u) => n + (u.alive && u.team === team && !u.free ? BW.UNITS[u.type].pop : 0), 0); // (K5-S: night raiders and the Warlord don't fill the army)
  BW.popQueued = (s, team) => s.teams[team].queue.reduce((n, q) => n + BW.UNITS[q.type].pop, 0);
  BW.popStored = (s, team) => (s.teams[team].stored || []).reduce((n, u) => n + BW.UNITS[u.type].pop, 0); // (K5-H)
  BW.pop = (s, team) => BW.popField(s, team) + BW.popQueued(s, team) + BW.popStored(s, team);
  BW.queuedOf = (s, team, type) => s.teams[team].queue.reduce((n, q) => n + (q.type === type ? 1 : 0), 0);
  BW.flagsOwned = (s, team) => s.flags.reduce((n, f) => n + (f.owner === team ? 1 : 0), 0);

  /* ================= player/AI actions ================= */

  // Buy a unit: pays now, and the unit joins the training queue. It appears at the keep when trained.
  BW.trySpawn = function (s, team, type) {
    const T = s.teams[team], st = BW.UNITS[type];
    if (s.over || !T.keep.alive) return { ok: false, reason: 'over' };
    if (!st || !T.roster.includes(type)) return { ok: false, reason: 'locked' };
    if (T.queue.length >= BW.queueMax(s, team)) return { ok: false, reason: 'queue' };
    const cost = BW.unitCost(s, type), build = BW.unitBuild(s, type);
    if (T.gold < cost) return { ok: false, reason: 'gold' };
    if (BW.pop(s, team) + st.pop > T.cap) return { ok: false, reason: 'pop' };
    T.gold -= cost;
    const item = { type, left: build, total: build, paid: cost };
    T.queue.push(item);
    s.events.push({ type: 'queued', team, unitType: type });
    return { ok: true, queued: item };
  };

  // Cancel a unit in the training queue (the last one if no index is given). You get all its gold back.
  BW.cancelTraining = function (s, team, index) {
    const T = s.teams[team];
    if (s.over || !T.queue.length) return { ok: false, reason: 'empty' };
    const i = index == null ? T.queue.length - 1 : index;
    if (!(i >= 0 && i < T.queue.length)) return { ok: false, reason: 'empty' };
    const [q] = T.queue.splice(i, 1);
    const back = q.paid != null ? q.paid : BW.unitCost(s, q.type); // (you get back what you paid)
    T.gold += back;
    s.events.push({ type: 'cancelled', team, unitType: q.type, refund: back });
    return { ok: true, type: q.type, refund: back };
  };
  // Cancel the last queued unit of one type (right-click its card).
  BW.cancelLastOf = function (s, team, type) {
    const Q = s.teams[team].queue;
    for (let i = Q.length - 1; i >= 0; i--) if (Q[i].type === type) return BW.cancelTraining(s, team, i);
    return { ok: false, reason: 'none' };
  };

  // Training: up to BW.TRAINING.lanes units train at the same time, of different types, first in line first
  // (so a second Footman waits for the first, while an Archer behind it starts at once). Leftover time carries on.
  // How many units train at once: 1, plus one for every keep upgrade (K2-P).
  // How many can wait in line: more with each keep upgrade (K3-J)
  BW.queueMax = (s, team) => BW.TRAINING.queueByLevel[Math.min(BW.TRAINING.queueByLevel.length - 1, s.teams[team].keep.level || 0)];
  BW.lanes = (s, team) => BW.TRAINING.lanes + (s.teams[team].keep.level || 0);
  BW.activeTraining = function (s, team) {
    const out = [], seen = new Set(), lanes = BW.lanes(s, team);
    for (const q of s.teams[team].queue) {
      if (out.length >= lanes) break;
      if (seen.has(q.type)) continue;
      seen.add(q.type); out.push(q);
    }
    return out;
  };
  function train(s, team, dt) {
    const T = s.teams[team];
    let rest = dt, guard = 0;
    while (T.queue.length && rest > 0 && guard++ < 20) {
      const act = BW.activeTraining(s, team);
      for (const q of T.queue) q.active = act.includes(q);
      // run all lanes up to the moment the first one finishes (or the end of this step)
      const step = Math.min(rest, ...act.map((q) => Math.max(0, q.left)));
      for (const q of act) q.left -= step;
      rest -= step;
      const done = act.filter((q) => q.left <= 1e-9);
      if (!done.length) break;
      for (const q of done) { T.queue.splice(T.queue.indexOf(q), 1); spawnUnit(s, team, q.type); }
    }
    for (const q of T.queue) q.active = BW.activeTraining(s, team).includes(q);
  }

  function spawnUnit(s, team, type) {
    const T = s.teams[team], st = BW.UNITS[type];
    const k = T.keep;
    const u = {
      id: s.nextId++, kind: 'unit', type, team,
      x: k.x + T.dir * 20, y: k.y + (s.R() - 0.5) * 20,
      hp: st.hp, max: st.hp, cd: st.cd * s.R(), radius: st.radius, alive: true,
      order: { kind: st.worker ? 'work' : T.gather ? 'gather' : T.stance }, flag: st.worker ? 0 : (T.rallyNext++) % T.rallies.length, target: null, focus: null, retarget: 0, job: null, // (gather: to the rally flag first, K2-P)
      face: T.dir, anim: s.R() * 2, attackT: 0, moving: false,
      slot: s.R() * Math.PI * 2, slotR: 3 + s.R() * 16,
      carry: 0, mine: null, mineT: 0,
    };
    // (K5-H) what it does now: rally flag / army order / into the castle / its post in the defense plan
    if (!st.worker) {
      const how = T.afterTrain || (T.gather ? 'rally' : 'army');
      if (how === 'army') u.order = { kind: T.flagOff && T.stance === 'rally' ? 'defend' : T.stance }; // (flag off: under the Rally order they guard the keep)
      else if (how === 'plan' && T.plan[type]) u.order = planOrder(s, team, u);
      else if (how === 'castle' && BW.castleRoom(s, team) > 0) { u.inside = true; T.stored.push(u); s.events.push({ type: 'stored', team, id: u.id, unitType: type, x: k.x, y: k.y }); return u; }
    }
    s.units.push(u);
    s.events.push({ type: 'spawn', team, unit: u });
    return u;
  }

  /* ---------- (K5-H) the castle: store troops, let them out, the defense plan ---------- */
  BW.castleCap = (s, team) => BW.CASTLE.cap[Math.min(BW.CASTLE.cap.length - 1, s.teams[team].keep.level || 0)];
  BW.castleRoom = (s, team) => BW.castleCap(s, team) - s.teams[team].stored.length;
  // send troops to the castle: they walk to its door and go in (if it has room when they get there)
  BW.storeOrder = function (s, team, ids) {
    const T = s.teams[team];
    if (s.over || !T.keep.alive) return 0;
    let n = 0;
    for (const u of s.units) {
      if (!u.alive || u.team !== team || !ids.includes(u.id) || isWorker(u) || u.ctrl) continue;
      u.order = { kind: 'enter', told: true }; u.target = null; u.focus = null; u.retarget = 0; n++;
    }
    return n;
  };
  // put one troop inside now (it must be by the door)
  function storeUnit(s, team, u) {
    const T = s.teams[team];
    if (BW.castleRoom(s, team) <= 0) return false;
    u.target = null; u.focus = null; u.moving = false; u.burn = null; u.slowUntil = 0; u.frozenUntil = 0; u.weakUntil = 0;
    u.inside = true;
    T.stored.push(u);
    s.units = s.units.filter((v) => v !== u);
    for (const v of s.units) { if (v.target === u) { v.target = null; v.retarget = 0; } if (v.focus === u) v.focus = null; if (v.revenge === u) v.revenge = null; } // (everyone forgets it)
    s.events.push({ type: 'stored', team, id: u.id, unitType: u.type, x: T.keep.x, y: T.keep.y });
    return true;
  }
  BW._storeUnit = storeUnit;
  // the post a troop goes to by the plan: a defend circle (a shared group per type, so its outline shows once)
  function planOrder(s, team, u) {
    const P = s.teams[team].plan[u.type], r = P.r || BW.CASTLE.planR, a = s.R() * Math.PI * 2, d = Math.sqrt(s.R()) * r * 0.6;
    return { kind: 'area', x: P.x, y: P.y, r, defend: true, sx: clampX(s, P.x + Math.cos(a) * d), sy: clampY(s, P.y + Math.sin(a) * d * 0.7), group: 'plan-' + team + '-' + u.type, told: true };
  }
  // let troops out: how = 'army' (the army's order), 'attack', 'defend' or 'plan' (each type to its post; types without
  // one follow the army's order). ids: only these (default: all of them).
  BW.release = function (s, team, how, ids) {
    const T = s.teams[team], k = T.keep;
    if (s.over || !k.alive || !T.stored.length) return 0;
    const out = T.stored.filter((u) => !ids || ids.includes(u.id));
    T.stored = T.stored.filter((u) => !out.includes(u));
    out.forEach((u, i) => {
      u.x = clampX(s, k.x + T.dir * (20 + (i % 3) * 6)); u.y = clampY(s, k.y + ((i % 5) - 2) * 5 + (s.R() - 0.5) * 4);
      u.inside = false; u.target = null; u.focus = null; u.retarget = 0; u.face = T.dir;
      u.order = how === 'attack' ? { kind: 'attack', told: true } : how === 'defend' ? { kind: 'defend', told: true } : how === 'plan' && T.plan[u.type] ? planOrder(s, team, u) : { kind: T.stance };
      s.units.push(u);
    });
    s.events.push({ type: 'released', team, count: out.length, how, x: k.x, y: k.y });
    return out.length;
  };
  // the defense plan: where a type goes when it is let out (null clears it)
  BW.setPlanPost = function (s, team, type, x, y, r) {
    const T = s.teams[team];
    if (!BW.UNITS[type] || BW.UNITS[type].worker) return false;
    if (x == null) { delete T.plan[type]; return true; }
    T.plan[type] = { x: clampX(s, x), y: clampY(s, y), r: Math.max(20, Math.min(BW.AREA ? BW.AREA.max || 120 : 120, r || BW.CASTLE.planR)) };
    return true;
  };
  BW.setAfterTrain = function (s, team, how) {
    if (!BW.AFTER_TRAIN.some((a) => a.id === how)) return false;
    const T = s.teams[team]; T.afterTrain = how; T.gather = how === 'rally'; T.flagOff = how === 'army';
    return true;
  };

  /* ---------- enchantments (K3-K) ---------- */
  // Which enchantments a troop can take: healers only Boost (they don't hit anyone); miners none.
  // (K5-F) miners can take Boost (only Boost: they hardly hit anyone)
  BW.canEnchantType = (type, kind) => { const st = BW.UNITS[type]; return !!st && (st.worker || st.kind === 'heal' || st.kind === 'aura' ? kind === 'boost' : true); };
  // What the next level of `kind` costs on unit u (null = already at the top, or not allowed)
  BW.enchantCost = (u, kind) => { const E = BW.ENCHANTS[kind]; if (!E || !BW.canEnchantType(u.type, kind)) return null; const lv = u.ench && u.ench.kind === kind ? u.ench.level : 0; return lv >= 3 ? null : E.cost[lv]; };
  // (K5-R) on this one troop. many: part of a bigger purchase (so the screen says it once)
  BW.enchant = function (s, team, id, kind, many) {
    const T = s.teams[team], u = s.units.find((v) => v.id === id && v.alive && v.team === team);
    if (s.over) return { ok: false, reason: 'over' };
    if (!T.enchants) return { ok: false, reason: 'locked' };
    if (!u || !BW.ENCHANTS[kind]) return { ok: false, reason: 'none' };
    if (!BW.canEnchantType(u.type, kind)) return { ok: false, reason: 'type' };
    const cost = BW.enchantCost(u, kind);
    if (cost == null) return { ok: false, reason: 'max' };
    if (T.gold < cost) return { ok: false, reason: 'gold' };
    T.gold -= cost;
    const level = u.ench && u.ench.kind === kind ? u.ench.level + 1 : 1;
    u.ench = { kind, level }; u.iceHits = null;
    s.events.push({ type: 'enchant', team, kind, level, id: u.id, unitType: u.type, many: !!many, x: u.x, y: u.y });
    return { ok: true, level, cost };
  };
  // (K5-R) Enchant several troops at once: each one gets its own next level and pays its own price.
  // plan: the troops it would go on (the least enchanted first), what that costs in all, how many of them your gold pays
  // for, and the troops that are already at the top (max) or can't take it (no).
  BW.enchantPlan = function (s, team, ids, kind) {
    const out = { ids: [], cost: 0, can: 0, max: [], no: [] }, got = [], seen = new Set();
    const byId = new Map(); for (const u of s.units) if (u.alive && u.team === team) byId.set(u.id, u);
    for (const id of ids || []) {
      const u = byId.get(id);
      if (!u || seen.has(id)) continue;
      seen.add(id);
      if (!BW.canEnchantType(u.type, kind)) { out.no.push(id); continue; }
      const c = BW.enchantCost(u, kind);
      if (c == null) { out.max.push(id); continue; }
      got.push({ id, c, lv: u.ench && u.ench.kind === kind ? u.ench.level : 0 });
    }
    got.sort((a, b) => a.lv - b.lv);
    let gold = s.teams[team].gold;
    for (const q of got) { out.ids.push(q.id); out.cost += q.c; if (out.can === out.ids.length - 1 && gold >= q.c) { gold -= q.c; out.can++; } }
    return out;
  };
  // as many as you can pay for
  BW.enchantMany = function (s, team, ids, kind) {
    const T = s.teams[team];
    if (s.over) return { ok: false, reason: 'over' };
    if (!T.enchants) return { ok: false, reason: 'locked' };
    if (!BW.ENCHANTS[kind]) return { ok: false, reason: 'none' };
    const p = BW.enchantPlan(s, team, ids, kind);
    if (!p.ids.length) return { ok: false, reason: p.max.length ? 'max' : p.no.length ? 'type' : 'none' };
    if (!p.can) return { ok: false, reason: 'gold', cost: p.cost };
    const g0 = T.gold;
    let n = 0;
    for (const id of p.ids.slice(0, p.can)) if (BW.enchant(s, team, id, kind, p.ids.length > 1).ok) n++;
    return { ok: n > 0, cost: g0 - T.gold, count: n, left: p.ids.length - n };
  };
  // what an enchanted hit does to its target (dealt = the damage that really landed)
  function enchantHit(s, by, t, dealt) {
    const E = BW.ENCHANTS[by.ench.kind], L = by.ench.level - 1;
    if (by.ench.kind === 'vampiric') { if (by.alive && dealt > 0) by.hp = Math.min(by.max, by.hp + dealt * E.steal[L]); return; }
    if (t.kind !== 'unit' || !t.alive) return;
    if (by.ench.kind === 'fire') t.burn = { dps: Math.max(E.dps[L], (t.burn && t.burn.until > s.t && t.burn.dps) || 0), until: s.t + E.time };
    else if (by.ench.kind === 'weak') { t.weak = E.cut[L]; t.weakUntil = s.t + E.time; }
    else if (by.ench.kind === 'ice') {
      t.slow = E.slow[L]; t.slowUntil = s.t + E.time;
      if (!by.iceHits || by.iceHits.id !== t.id) by.iceHits = { id: t.id, n: 0 };
      if (++by.iceHits.n >= E.every[L]) { by.iceHits.n = 0; if (!t.boss) t.frozenUntil = s.t + E.freeze; s.events.push({ type: 'freeze', team: t.team, x: t.x, y: t.y }); }
    }
  }
  // speed and damage after slows and boosts
  // (K5-R) is a point in a bog?
  BW.inBog = (map, x, y) => !!map.bogs && map.bogs.some(([bx, by, r]) => hyp(x, y, bx, by) < r);
  const speedOf = (s, u, st) => st.speed * (s.map.bogs && BW.inBog(s.map, u.x, u.y) ? BW.BOG.speed : 1) * (u.slowUntil > s.t ? 1 - u.slow : 1) * (1 + ((s.boost && s.boost.get(u.id)) || { spd: 0 }).spd);
  // (K5-S) a Berserker's rage: 0 when unhurt, up to its full rage near death
  const rageOf = (u) => { const st = BW.UNITS[u.type]; return st.rage ? st.rage * Math.max(0, 1 - u.hp / u.max) : 0; };
  BW.rageOf = rageOf;
  const dmgMul = (s, u) => (1 + rageOf(u)) * (u.weakUntil > s.t ? 1 - u.weak : 1) * (1 + ((s.boost && s.boost.get(u.id)) || { dmg: 0 }).dmg);
  BW.speedOf = speedOf;

  // Keep upgrade: more health (also heals by the same amount) and stronger arrows.
  BW.nextKeepUpgrade = (s, team) => BW.KEEP_UPGRADES[s.teams[team].keep.level] || null;
  BW.upgradeKeep = function (s, team) {
    const T = s.teams[team], k = T.keep, up = BW.nextKeepUpgrade(s, team);
    if (s.over || !k.alive) return { ok: false, reason: 'over' };
    if (!up) return { ok: false, reason: 'max' };
    if (T.gold < up.cost) return { ok: false, reason: 'gold' };
    T.gold -= up.cost;
    k.level++; k.max += up.hp; k.hp += up.hp; k.dmg += up.dmg;
    T.cap += BW.ECONOMY.capPerKeep; // (K5-E: a bigger army too)
    s.events.push({ type: 'keepUpgraded', team, level: k.level, x: k.x, y: k.y });
    return { ok: true };
  };

  // (K5-F) a miner you told to fight is a soldier until you send it back to mining
  const isWorker = (u) => !!BW.UNITS[u.type].worker && !u.armed;
  BW.isWorker = isWorker;
  BW.armMiner = function (s, team, id, on) {
    const T = s.teams[team], u = s.units.find((v) => v.id === id && v.alive && v.team === team && BW.UNITS[v.type].worker);
    if (s.over || !u) return { ok: false, reason: 'none' };
    if (!!u.armed === !!on) return { ok: false, reason: 'same' };
    u.armed = !!on; u.target = null; u.focus = null; u.job = null; u.mineT = 0; u.retarget = 0;
    if (on) { u.mine = null; u.order = { kind: T.stance }; u.flag = (T.rallyNext++) % T.rallies.length; }
    else u.order = { kind: 'work' };
    s.events.push({ type: 'arm', team, id: u.id, on: !!on, x: u.x, y: u.y });
    return { ok: true };
  };

  // kind: attack | defend | rally | retreat | move. ids = null means every unit of the team (and sets the stance for new units).
  BW.order = function (s, team, ids, kind, x, y) {
    const T = s.teams[team];
    let list = s.units.filter((u) => u.alive && u.team === team && !isWorker(u)); // miners keep mining
    if (ids && ids.length) list = list.filter((u) => ids.includes(u.id));
    else if (kind !== 'move') { T.stance = kind; T.told = true; } // (K4-S: troops trained later are under this order too)
    if (kind === 'rally' && x != null) T.rally = { x: clampX(s, x), y: clampY(s, y) };
    for (const u of list) {
      // (K4-S) told: an order from a commander: the troop does not leave it to chase a shooter or to knock on a keep
      // far from where it was sent. go: a move order is walked first, whatever is going on around, and fought after.
      if (kind === 'move') {
        const mx = clampX(s, x), my = clampY(s, y);
        u.order = { kind, x: mx, y: my, told: true, go: true, giveUp: s.t + (hyp(u.x, u.y, mx, my) / Math.max(1, speedOf(s, u, BW.UNITS[u.type]))) * BW.MARCH.slack + BW.MARCH.extra };
      } else u.order = { kind, told: true };
      u.focus = null; u.target = null; u.retarget = 0; u.job = null;
    }
    return list.length;
  };

  // Q / E: attack or defend an area. ids = null means every troop of the team. The order lasts until another one.
  // Each unit gets its own spot inside the circle, so they spread out.
  // poly (K3-G, R key): a shape you drew, as [[x, y], ...]. The troops guard the inside of the shape instead of a circle.
  BW.areaOrder = function (s, team, ids, x, y, r, defend, poly) {
    let list = s.units.filter((u) => u.alive && u.team === team && !isWorker(u));
    if (ids && ids.length) list = list.filter((u) => ids.includes(u.id));
    poly = BW.cleanShape(s, poly);
    if (poly) { const c = shapeCenter(poly); x = c.x; y = c.y; r = c.r; }
    const R = poly ? r : Math.max(BW.AREA.min, Math.min(BW.AREA.max, r || BW.AREA.start)), n = list.length;
    x = clampX(s, x); y = clampY(s, y);
    // (K3-F) defenders spread over more of the circle, and a defend group knows the flags inside it
    const spread = defend ? BW.DEFEND.spread : 0.6, group = (s.nextGroup = (s.nextGroup || 0) + 1);
    const flags = defend ? s.flags.filter((fl) => (poly ? inShape(poly, fl.x, fl.y) : hyp(fl.x, fl.y, x, y) <= R)).map((fl) => fl.i) : [];
    const spots = poly ? shapeSpots(poly, n) : null;
    list.forEach((u, i) => {
      const rr = n > 1 ? R * spread * Math.sqrt((i + 0.5) / n) : 0, a = i * 2.39996;
      const sx = spots ? spots[i][0] : x + Math.cos(a) * rr, sy = spots ? spots[i][1] : y + Math.sin(a) * rr * 0.75;
      u.order = { kind: 'area', defend: !!defend, x, y, r: R, poly, sx: clampX(s, sx), sy: clampY(s, sy), group, flags, hold: null };
      u.focus = null; u.target = null; u.retarget = 0; u.job = null;
    });
    if (flags.length) defendDuty(s, team);
    if (list.length) s.events.push({ type: 'area', team, defend: !!defend, x, y, r: R, poly, group, count: list.length, flags: flags.length });
    return list.length;
  };

  /* ---- drawn shapes (K3-G) ---- */
  function inShape(P, x, y) {
    let inside = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const [xi, yi] = P[i], [xj, yj] = P[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  function shapeEdgeDist(P, x, y) {
    let best = Infinity;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const [ax, ay] = P[j], [bx, by] = P[i], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1;
      const k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L));
      best = Math.min(best, hyp(x, y, ax + dx * k, ay + dy * k));
    }
    return best;
  }
  function shapeArea(P) { let a = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) a += P[j][0] * P[i][1] - P[i][0] * P[j][1]; return Math.abs(a / 2); }
  // the middle of the shape and its reach (furthest corner from the middle)
  function shapeCenter(P) {
    let x = 0, y = 0; for (const p of P) { x += p[0]; y += p[1]; } x /= P.length; y /= P.length;
    let r = 0; for (const p of P) r = Math.max(r, hyp(p[0], p[1], x, y));
    return { x, y, r };
  }
  // n evenly spread spots inside the shape (a fixed, even pattern over its box, keeping the ones inside)
  function shapeSpots(P, n) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of P) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const out = [], c = shapeCenter(P);
    for (let i = 0; out.length < n && i < n * 60 + 200; i++) {
      const x = x0 + ((i * 0.618034 + 0.31) % 1) * (x1 - x0), y = y0 + ((i * 0.754878 + 0.57) % 1) * (y1 - y0);
      if (inShape(P, x, y) && shapeEdgeDist(P, x, y) > 3) out.push([x, y]);
    }
    while (out.length < n) out.push([c.x, c.y]);
    return out;
  }
  // A drawn shape is usable when it has 3+ corners and isn't tiny; corners are kept on the map and thinned out.
  BW.cleanShape = function (s, poly) {
    if (!Array.isArray(poly) || poly.length < 3) return null;
    let P = poly.filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])).map((p) => [clampX(s, p[0]), clampY(s, p[1])]);
    const keep = [P[0]]; for (const p of P) if (hyp(p[0], p[1], keep[keep.length - 1][0], keep[keep.length - 1][1]) >= BW.DRAW.step) keep.push(p);
    P = keep; while (P.length > BW.DRAW.maxPoints) P = P.filter((_, i) => i % 2 === 0);
    if (P.length < 3 || shapeArea(P) < BW.DRAW.minArea) return null;
    return P;
  };
  BW.inShape = inShape;
  // how far a point is outside an area order (0 = inside)
  function areaOut(a, x, y) { const Z = a.zone; return Z.poly ? (inShape(Z.poly, x, y) ? 0 : shapeEdgeDist(Z.poly, x, y)) : Math.max(0, hyp(x, y, Z.x, Z.y) - Z.r); }

  // Defend Area with flags (K3-F): every flag in the circle gets troops of the group standing on it: up to
  // DEFEND.take while it isn't ours (or enemies stand on it), and DEFEND.hold once it is. The nearest free troops go;
  // extra ones go back to their spot. Fallen holders are replaced.
  function defendDuty(s, team) {
    const groups = new Map();
    for (const u of s.units) if (u.alive && u.team === team && !u.ctrl && u.order.kind === 'area' && u.order.defend && u.order.flags && u.order.flags.length) {
      let g = groups.get(u.order.group); if (!g) groups.set(u.order.group, (g = [])); g.push(u);
    }
    const foe = ENEMY[team];
    for (const g of groups.values()) {
      const flags = g[0].order.flags.map((i) => s.flags[i]);
      const need = flags.map((fl) => {
        const enemiesOn = s.units.some((e) => e.alive && e.team === foe && hyp(e.x, e.y, fl.x, fl.y) <= BW.FLAG.radius * 1.5);
        return fl.owner === team && !enemiesOn ? BW.DEFEND.hold : BW.DEFEND.take;
      });
      // first make sure every flag has one, then top up (so a small group still covers every flag)
      for (const pass of [1, 2]) flags.forEach((fl, k) => {
        const holders = g.filter((u) => u.order.hold === fl.i), want = pass === 1 ? Math.min(1, need[k]) : need[k];
        if (pass === 2) for (const u of holders.slice(want)) { u.order.hold = null; u.retarget = 0; }
        if (holders.length >= want) return;
        const free = g.filter((u) => u.order.hold == null).sort((a, b) => hyp(a.x, a.y, fl.x, fl.y) - hyp(b.x, b.y, fl.x, fl.y));
        for (const u of free.slice(0, want - holders.length)) { u.order.hold = fl.i; u.retarget = 0; }
      });
    }
  }
  BW._defendDuty = defendDuty;

  // Q: pick the enemy troops inside a circle; ids (or the whole army) hunt exactly those, nearest first, then hold
  // where they finish. No circle stays on the map (K2-K). Returns { troops, enemies }.
  BW.huntOrder = function (s, team, ids, x, y, r) {
    const foe = ENEMY[team], R = Math.max(BW.AREA.min, Math.min(BW.AREA.max, r || BW.AREA.start));
    const marks = s.units.filter((e) => e.alive && e.team === foe && hyp(e.x, e.y, x, y) <= R + (e.radius || 3)).map((e) => e.id);
    if (!marks.length) return { troops: 0, enemies: 0 };
    let list = s.units.filter((u) => u.alive && u.team === team && !isWorker(u));
    if (ids && ids.length) list = list.filter((u) => ids.includes(u.id));
    for (const u of list) { u.order = { kind: 'hunt', marks: marks.slice(), x: clampX(s, x), y: clampY(s, y) }; u.focus = null; u.target = null; u.retarget = 0; u.job = null; huntNext(s, u); }
    if (list.length) s.events.push({ type: 'hunt', team, x, y, r: R, count: list.length, enemies: marks.length });
    return { troops: list.length, enemies: marks.length };
  };
  // The nearest marked enemy still alive becomes the unit's focus; with none left it holds where it is.
  function huntNext(s, u) {
    const o = u.order, alive = [];
    for (const id of o.marks) { const e = s.units.find((v) => v.id === id && v.alive); if (e) alive.push(e); }
    o.marks = alive.map((e) => e.id);
    if (!alive.length) { u.order = { kind: 'move', x: clampX(s, u.x), y: clampY(s, u.y) }; u.focus = null; return; }
    let best = null, bd = Infinity;
    for (const e of alive) { const d = hyp(e.x, e.y, u.x, u.y); if (d < bd) { bd = d; best = e; } }
    u.focus = best; u.target = best;
  }
  BW._huntNext = huntNext;

  BW.focus = function (s, team, ids, target) {
    let n = 0;
    for (const u of s.units) {
      if (!u.alive || u.team !== team || !ids.includes(u.id) || isWorker(u)) continue;
      u.focus = target; u.target = target; u.order = { kind: 'move', x: target.x, y: target.y }; u.retarget = 0.5; u.job = null;
      n++;
    }
    return n;
  };

  // Take control of one of your units (not a miner): you steer it, it fights whatever is in reach.
  // id = null lets go. Returns the unit, or null.
  BW.control = function (s, team, id) {
    for (const u of s.units) if (u.team === team && u.ctrl) { u.ctrl = null; u.retarget = 0; }
    s.teams[team].controlled = null;
    if (id == null) return null;
    const u = s.units.find((v) => v.id === id && v.alive && v.team === team && !isWorker(v));
    if (!u) return null;
    u.ctrl = { dx: 0, dy: 0 }; u.focus = null; u.target = null;
    s.teams[team].controlled = u.id;
    s.events.push({ type: 'control', team, unit: u });
    return u;
  };
  BW.steer = function (s, team, dx, dy) {
    const u = s.units.find((v) => v.id === s.teams[team].controlled);
    if (u && u.ctrl) { u.ctrl.dx = dx; u.ctrl.dy = dy; }
  };
  BW.controlled = (s, team) => { const id = s.teams[team].controlled; return id == null ? null : s.units.find((u) => u.id === id && u.alive) || null; };

  function updateControlled(s, u, st, dt) {
    u.cd -= dt;
    if (u.attackT > 0) u.attackT -= dt;
    u.retarget -= dt;
    // aim: the enemy you right-clicked (while it's in sight), otherwise the nearest thing in reach
    if (u.focus && (!u.focus.alive || hyp(u.focus.x, u.focus.y, u.x, u.y) > st.sight * 1.5)) u.focus = null;
    if (u.retarget <= 0 || !u.target || !u.target.alive) {
      u.retarget = 0.15;
      let best = u.focus, bd = Infinity;
      if (!best) {
        forNear(s, u.x, u.y, st.range + 12, (e) => { if (!e.alive || e.team === u.team) return; const d = hyp(e.x, e.y, u.x, u.y) - (e.radius || 3); if (d <= st.range && d < bd && !(st.minRange && d < st.minRange)) { bd = d; best = e; } });
        const k = s.teams[ENEMY[u.team]].keep;
        if (!best && k.alive && hyp(k.x, k.y, u.x, u.y) - k.radius <= st.range) best = k;
      }
      u.target = best;
    }
    if (st.kind === 'heal') { const v = hurtAlly(s, u, st.range); if (v && u.cd <= 0) heal(s, u, st, v); u.target = null; } // (you steer it; it heals whoever is hurt in reach)
    if (st.kind === 'aura') u.target = null;
    const t = st.kind === 'heal' || st.kind === 'aura' ? null : u.target;
    if (t && t.alive && hyp(t.x, t.y, u.x, u.y) - (t.radius || 3) <= st.range && u.cd <= 0) {
      u.face = t.x >= u.x ? 1 : -1;
      attack(s, u, st, t);
      u.cd = st.cd * (0.9 + s.R() * 0.2);
      u.attackT = 0.25;
    }
    // move only where you steer
    const L = Math.hypot(u.ctrl.dx, u.ctrl.dy);
    u.moving = false;
    if (L > 0.01) {
      const sp = speedOf(s, u, st) * BW.CONTROL.speed * dt;
      u.x = clampX(s, u.x + (u.ctrl.dx / L) * sp); u.y = clampY(s, u.y + (u.ctrl.dy / L) * sp);
      u.moving = true;
      if (Math.abs(u.ctrl.dx) > 0.1 && u.attackT <= 0) u.face = u.ctrl.dx > 0 ? 1 : -1;
      u.anim += dt * (st.speed > 30 ? 9 : 5);
    }
  }

  // Move rally flag i (0 = the first). Add one (up to BW.RALLY.max) or take one away (never the last).
  BW.setRally = function (s, team, x, y, i) { const T = s.teams[team]; T.rallies[i > 0 && i < T.rallies.length ? i : 0] = { x: clampX(s, x), y: clampY(s, y) }; };
  BW.addRally = function (s, team, x, y) {
    const T = s.teams[team];
    if (T.rallies.length >= BW.RALLY.max) return -1;
    T.rallies.push({ x: clampX(s, x), y: clampY(s, y) });
    return T.rallies.length - 1;
  };
  BW.removeRally = function (s, team, i) {
    const T = s.teams[team];
    if (T.rallies.length <= 1 || !(i >= 0 && i < T.rallies.length)) return false;
    T.rallies.splice(i, 1);
    for (const u of s.units) if (u.team === team && u.flag != null) { if (u.flag === i) u.flag = 0; else if (u.flag > i) u.flag--; } // (its troops go to the first flag)
    T.rallyNext = 0;
    return true;
  };
  const flagOf = (T, u) => T.rallies[u.flag] || T.rallies[0];

  const clampX = (s, x) => Math.max(6, Math.min(s.map.w - 6, x));
  const clampY = (s, y) => Math.max(10, Math.min(s.map.h - 4, y));

  /* ================= spatial grid ================= */

  function buildGrid(s) {
    s.grid.clear();
    for (const u of s.units) {
      if (!u.alive) continue;
      const k = ((u.x / CELL) | 0) + ',' + ((u.y / CELL) | 0);
      let l = s.grid.get(k);
      if (!l) s.grid.set(k, (l = []));
      l.push(u);
    }
  }
  function forNear(s, x, y, r, fn) {
    const x0 = ((x - r) / CELL) | 0, x1 = ((x + r) / CELL) | 0, y0 = ((y - r) / CELL) | 0, y1 = ((y + r) / CELL) | 0;
    for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
      const l = s.grid.get(cx + ',' + cy);
      if (l) for (const u of l) fn(u);
    }
  }

  /* ================= combat ================= */

  function damage(s, t, d, by) {
    if (!t.alive || t.inside || d <= 0) return; // (K5-H: nothing reaches a troop inside the castle)
    // (K3-J) a Knight's shield: troops right next to a friendly Knight take less damage
    if (t.kind === 'unit') { let cut = 0; forNear(s, t.x, t.y, 30, (k) => { const G = k !== t && k.alive && k.team === t.team && BW.UNITS[k.type].guard; if (G && hyp(k.x, k.y, t.x, t.y) <= G.r) cut = Math.max(cut, G.cut); }); d *= 1 - cut; }
    const before = t.hp;
    t.hp = Math.max(0, t.hp - d);
    if (by && by.ench && by.kind === 'unit') enchantHit(s, by, t, before - t.hp); // (K3-K)
    // (K3-F) a shooter that gets shot remembers who did it, unless you gave it a target yourself
    if (by && by.kind === 'unit' && by.alive && t.kind === 'unit' && !t.focus && !t.ctrl && BW.UNITS[by.type].kind !== 'melee') {
      const tk = BW.UNITS[t.type].kind;
      if (tk === 'arrow' || tk === 'bolt') { if (t.revenge !== by) t.retarget = 0; t.revenge = by; t.revengeT = s.t + BW.REVENGE.time; }
    }
    if (t.kind === 'keep') s.events.push({ type: 'keepHit', team: t.team, x: t.x, y: t.y });
    if (t.hp <= 0) {
      t.alive = false;
      s.events.push({ type: 'death', kind: t.kind, unitType: t.type, team: t.team, x: t.x, y: t.y });
    }
  }

  function bonusFor(st, t) { return (st.bonus && st.bonus[t.kind === 'keep' ? 'keep' : t.type]) || 1; }

  // (K5-R) where a catapult throws: the spot near its target where the stone catches the most, as they will stand when it lands
  function stoneSpot(s, u, st, t) {
    const at = (e) => { // where e will be when a stone thrown now comes down there
      let x = e.x, y = e.y;
      if (e.kind === 'unit') for (let i = 0; i < 2; i++) { const dur = 0.6 + hyp(x, y, u.x, u.y) / 120; x = clampX(s, e.x + (e.vx || 0) * dur); y = clampY(s, e.y + (e.vy || 0) * dur); }
      return { x, y };
    };
    if (t.kind !== 'unit') return { x: t.x, y: t.y };
    const near = []; forNear(s, t.x, t.y, 40, (e) => { if (e.alive && e.team === t.team && near.length < 24 && hyp(e.x, e.y, t.x, t.y) <= 40) near.push({ e, p: at(e) }); });
    const own = at(t); let best = own, bs = -1;
    for (const q of [{ e: t, p: own }].concat(near)) {
      const d = hyp(q.p.x, q.p.y, u.x, u.y); if (q.e !== t && (d > st.range + 10 || d < st.minRange)) continue;
      let sc = q.e === t ? 0.2 : 0; for (const o of near) { const k = hyp(o.p.x, o.p.y, q.p.x, q.p.y); if (k <= st.splash) sc += 1 - st.fall * (k / st.splash); }
      if (sc > bs) { bs = sc; best = q.p; }
    }
    return best;
  }
  // a stone comes down: less hurt toward the edge, and it throws troops back
  function stoneHit(s, p) {
    const st = BW.UNITS[p.from || 'catapult'];
    forNear(s, p.x1, p.y1, p.r, (e) => {
      if (!e.alive || e.team === p.team) return;
      const d = hyp(e.x, e.y, p.x1, p.y1); if (d > p.r) return;
      const k = 1 - st.fall * (d / p.r);
      damage(s, e, p.dmg * k, p.by);
      if (!e.alive || e.inside) return;
      const heavy = e.type === 'catapult' || BW.UNITS[e.type].heavy ? 0 : BW.UNITS[e.type].guard ? 0.5 : 1, L = d || 1;
      e.x = clampX(s, e.x + ((e.x - p.x1) / L) * st.push * k * heavy); e.y = clampY(s, e.y + ((e.y - p.y1) / L) * st.push * k * heavy);
      if (heavy) e.cd = Math.max(0, e.cd) + st.stagger;
    });
    const k = s.teams[ENEMY[p.team]].keep;
    if (k.alive && hyp(k.x, k.y, p.x1, p.y1) <= p.r + k.radius) damage(s, k, p.dmg * (p.keepBonus || 1));
  }
  BW._stoneSpot = stoneSpot; BW._stoneHit = stoneHit;

  function splash(s, team, x, y, r, d, skip, keepBonus, by) {
    forNear(s, x, y, r, (e) => {
      if (e === skip || !e.alive || e.team === team) return;
      if (hyp(e.x, e.y, x, y) <= r) damage(s, e, d, by);
    });
    const k = s.teams[ENEMY[team]].keep;
    if (k !== skip && k.alive && hyp(k.x, k.y, x, y) <= r + k.radius) damage(s, k, d * (keepBonus || 1));
  }

  function attack(s, u, st, t) {
    const base = st.dmg * (0.85 + s.R() * 0.3) * (u.ctrl ? BW.CONTROL.dmg : 1) * dmgMul(s, u); // (hits harder while you control it)
    if (st.kind === 'melee') {
      const ts = t.kind === 'unit' ? BW.UNITS[t.type] : null;
      if (ts && ts.dodge && s.R() < ts.dodge) { s.events.push({ type: 'dodge', team: t.team, x: t.x, y: t.y }); return; } // (K3-J: dodged it)
      damage(s, t, base * bonusFor(st, t) * ((ts && ts.armor && ts.armor.melee) || 1), u);
      // (K5-S) a giant's blow hits everyone around what it struck, for half
      if (st.slam) { forNear(s, t.x, t.y, st.slam, (e) => { if (e === t || !e.alive || e.team === u.team || hyp(e.x, e.y, t.x, t.y) > st.slam) return; damage(s, e, base * 0.5, u); }); s.events.push({ type: 'slam', team: u.team, x: t.x, y: t.y, r: st.slam }); }
      s.events.push({ type: 'melee', team: u.team, x: (u.x + t.x) / 2, y: (u.y + t.y) / 2 - 6, ench: u.ench ? u.ench.kind : null });
    } else if (st.kind === 'arrow') {
      s.shots.push({ kind: 'arrow', team: u.team, x: u.x + u.face * 4, y: u.y - 9, target: t, lx: t.x, ly: t.y - 6, dmg: base * bonusFor(st, t), speed: st.noArmor ? 190 : 150, by: u, noArmor: !!st.noArmor, pierce: st.pierce || 0, x0: u.x, y0: u.y });
      s.events.push({ type: 'shoot', team: u.team, x: u.x, y: u.y, ench: u.ench ? u.ench.kind : null });
    } else if (st.kind === 'bolt') {
      damage(s, t, base * bonusFor(st, t), u);
      splash(s, u.team, t.x, t.y, st.splash, base * 0.5, t, 1, u);
      s.events.push({ type: 'bolt', team: u.team, x0: u.x + u.face * 4.5, y0: u.y - 21, x1: t.x, y1: t.y - 6, ench: u.ench ? u.ench.kind : null });
    } else if (st.kind === 'stone') {
      const spot = stoneSpot(s, u, st, t), d = hyp(spot.x, spot.y, u.x, u.y);
      s.shots.push({ kind: 'stone', team: u.team, x0: u.x, y0: u.y - 20, x1: spot.x + (s.R() - 0.5) * 8, y1: spot.y + (s.R() - 0.5) * 6,
        t: 0, dur: 0.6 + d / 120, dmg: base, keepBonus: (st.bonus && st.bonus.keep) || 1, r: st.splash, by: u, from: u.type });
      s.events.push({ type: 'launch', team: u.team, x: u.x, y: u.y, ench: u.ench ? u.ench.kind : null });
    }
  }

  /* ================= unit brain ================= */

  function anchor(s, u) {
    const T = s.teams[u.team], E = s.teams[ENEMY[u.team]], o = u.order;
    switch (o.kind) {
      case 'attack': return { x: E.keep.x, y: E.keep.y, leash: Infinity, exact: true };
      case 'defend': return { x: T.keep.x + T.dir * 32, y: T.keep.y, leash: 130 };
      case 'retreat': return { x: T.keep.x + T.dir * 18, y: T.keep.y, leash: 0 };
      case 'enter': return { x: T.keep.x + T.dir * 8, y: T.keep.y + 4, leash: 0, exact: true }; // (K5-H: into the castle)
      case 'move': return { x: o.x, y: o.y, leash: 90 };
      // hunt (Q): go wherever the marked enemy is
      case 'hunt': return u.focus && u.focus.alive ? { x: u.focus.x, y: u.focus.y, leash: Infinity, exact: true } : { x: o.x, y: o.y, leash: 90 };
      // area: stand on our own spot; fight what is inside the circle (a defender reaches a bit past its edge)
      case 'area': {
        if (o.hold != null) { const fl = s.flags[o.hold], st = BW.UNITS[u.type], L = Math.max(BW.FLAG.radius * 1.6, st.range); // (on its flag: fight what comes near it)
          return { x: fl.x + Math.cos(u.slot) * BW.FLAG.radius * 0.45, y: fl.y + Math.sin(u.slot) * BW.FLAG.radius * 0.3, cx: fl.x, cy: fl.y, zone: { x: fl.x, y: fl.y, r: 0 }, reach: L, chaseOut: L * 1.2, zr: L, exact: true, area: true }; }
        // (reach / chaseOut: how far outside the circle or drawn shape it fights / chases)
        return { x: o.sx, y: o.sy, cx: o.x, cy: o.y, zone: { x: o.x, y: o.y, r: o.r, poly: o.poly }, reach: o.defend ? o.r * (BW.AREA.defendReach - 1) : 0, chaseOut: o.r * (BW.AREA.chase - 1), zr: o.r, exact: true, area: true };
      }
      // gather (new troops): walk to the rally flag, fighting only what is close on the way
      case 'gather': { const F = flagOf(T, u); return { x: F.x, y: F.y, leash: 60 }; }
      default: { const F = flagOf(T, u); return { x: F.x, y: F.y, leash: 100 }; }
    }
  }

  function findTarget(s, u, st, a) {
    if (u.order.kind === 'retreat' || u.order.kind === 'enter' || u.order.go) return null; // (K4-S: marching to where it was sent; K5-H: or into the castle)
    if (u.focus && u.focus.alive) return u.focus;
    // (K4-S) under an order of yours with a place to stay near (move, rally, defend), nothing far from that place counts
    const told = u.order.told && !a.area && a.leash !== Infinity;
    const foe = ENEMY[u.team];
    // an archer or mage that was shot goes after the shooter (K3-F), unless that means leaving a defended spot too far
    if (u.revenge) {
      const e = u.revenge;
      if (!e.alive || s.t > u.revengeT) u.revenge = null;
      else if (hyp(e.x, e.y, u.x, u.y) <= st.sight + st.range && !(a.area && u.order.defend && areaOut(a, e.x, e.y) > a.chaseOut) && !(told && hyp(e.x, e.y, a.x, a.y) > a.leash + st.range)) return e;
    }
    let best = null, bd = Infinity;
    const cur = u.target && u.target.alive && u.target.kind === 'unit' ? u.target : null;
    const look = a.area ? Math.max(st.sight, hyp(u.x, u.y, a.cx, a.cy) + a.zr * BW.AREA.chase) : st.sight;
    forNear(s, u.x, u.y, look, (e) => {
      if (!e.alive || e.team !== foe) return;
      const dx = e.x - u.x, dy = e.y - u.y, d = dx * dx + dy * dy;
      if (d > look * look) return;
      // (in the circle, measured from its middle; or outside it and attacking one of ours)
      if (a.area) { const out = areaOut(a, e.x, e.y); if (out > a.reach && !(e.target && e.target.team === u.team && (!u.order.defend || out <= a.chaseOut))) return; } // (attackers chase whoever shoots them; defenders only so far)
      else if (a.leash !== Infinity && hyp(e.x, e.y, a.x, a.y) > a.leash + st.range) return;
      let score = d;
      if (st.minRange && d < st.minRange * st.minRange) score += 1e6;
      if (st.bonus && st.bonus[e.type]) score *= 0.5; // prefer what you counter
      score *= 0.5 + 0.5 * (e.hp / e.max);             // finish off the wounded
      const et = BW.UNITS[e.type];
      if (et.kind !== 'melee' || et.worker) score *= 0.75; // archers, mages, catapults and miners are juicy targets
      // (K3-F) smarter picks:
      if (e.target && e.target.team === u.team) score *= 0.8;               // it is hurting one of us
      if (et.bonus && et.bonus[u.type] && e.target !== u) score *= 1.3;      // a bad match-up for us: rather not
      if (st.speed >= 40 && et.kind !== 'melee') score *= 0.35;               // fast riders dive the shooters
      const piled = s.aimed && s.aimed.get(e.id);                            // enough of us already on it: pick another
      if (piled && e !== cur && piled >= e.hp * 1.2) score *= 1.8;
      if (e === cur) score *= 0.8;                                           // don't flip-flop between targets
      if (score < bd) { bd = score; best = e; }
    });
    const k = s.teams[foe].keep;
    if (k.alive) {
      const d = Math.max(0, hyp(k.x, k.y, u.x, u.y) - k.radius);
      const inLeash = a.area ? !u.order.defend && areaOut(a, k.x, k.y) <= a.reach + k.radius : a.leash === Infinity || hyp(k.x, k.y, a.x, a.y) <= a.leash + st.range + k.radius;
      if (d <= st.sight && inLeash && (!best || (st.bonus && st.bonus.keep) || d * d < bd * 0.25)) best = k;
      // no enemy troops around and their keep is close: knock it down (K3-F), on any order but retreat
      else if (!best && d <= st.sight * BW.SIEGE.reach && u.order.kind !== 'gather' && !(told && hyp(k.x, k.y, a.x, a.y) > a.leash + st.sight * BW.SIEGE.reach)) best = k;
    }
    return best;
  }

  /* ---------- miners ---------- */
  function mineIsSafe(s, u, m) {
    let danger = false;
    forNear(s, m.x, m.y, 60, (e) => { if (!danger && e.alive && e.team !== u.team && !isWorker(e) && hyp(e.x, e.y, m.x, m.y) < 60) danger = true; });
    return !danger;
  }
  function moveToward(s, u, tx, ty, speed, dt) {
    const dx = tx - u.x, dy = ty - u.y, L = Math.hypot(dx, dy) || 1;
    const step = Math.min(L, speed * dt);
    u.x = clampX(s, u.x + (dx / L) * step);
    u.y = clampY(s, u.y + (dy / L) * step);
    u.moving = step > 0.01;
    if (Math.abs(dx) > 0.5) u.face = dx > 0 ? 1 : -1;
    return L;
  }
  function updateWorker(s, u, st, dt) {
    const T = s.teams[u.team], k = T.keep;
    u.moving = false;
    u.retarget -= dt;
    if (u.mineT > 0) {                              // digging
      u.mineT -= dt;
      u.attackT = (u.mineT % 0.5) < 0.25 ? 0.2 : 0;
      if (u.mineT <= 0) {
        const take = Math.min(st.carry, u.mine.gold);
        u.mine.gold -= take; u.carry = take;
        s.events.push({ type: 'dug', team: u.team, x: u.mine.x, y: u.mine.y });
      }
    } else if (u.carry > 0) {                        // walking home with gold
      const L = moveToward(s, u, k.x + T.dir * 16, k.y + 6, speedOf(s, u, st), dt);
      if (L < 6 + k.radius * 0.5) {
        T.gold += u.carry; T.mined += u.carry;
        s.events.push({ type: 'deposit', team: u.team, amount: u.carry, x: u.x, y: u.y });
        u.carry = 0; u.mine = null;
      }
    } else {                                         // find a mine and walk to it
      if (!u.mine || u.mine.gold <= 0 || u.retarget <= 0) {
        u.retarget = 1 + s.R();
        let best = null, bd = Infinity;
        for (const m of s.mines) {
          if (m.gold <= 0 || !mineIsSafe(s, u, m)) continue;
          const d = hyp(m.x, m.y, k.x, k.y) + hyp(m.x, m.y, u.x, u.y) * 0.5;
          if (d < bd) { bd = d; best = m; }
        }
        u.mine = best;
      }
      if (u.mine) {
        const L = moveToward(s, u, u.mine.x + Math.cos(u.slot) * 6, u.mine.y + Math.sin(u.slot) * 4, speedOf(s, u, st), dt);
        if (L < 2) { u.mineT = st.mineTime; u.face = u.mine.x >= u.x ? 1 : -1; }
      } else {
        moveToward(s, u, k.x + T.dir * 24 + Math.cos(u.slot) * 10, k.y + 14, speedOf(s, u, st), dt); // no safe mine: wait at home
      }
    }
    if (u.moving) u.anim += dt * 5;
  }

  /* ---------- healers (K3-J) ---------- */
  // The most hurt troop of ours within reach (not itself), by health missing
  function hurtAlly(s, u, reach) {
    let best = null, bm = 0.5;
    forNear(s, u.x, u.y, reach, (v) => { if (v === u || !v.alive || v.team !== u.team || hyp(v.x, v.y, u.x, u.y) > reach) return; const miss = v.max - v.hp; if (miss > bm) { bm = miss; best = v; } });
    return best;
  }
  function heal(s, u, st, v) {
    const add = Math.min(v.max - v.hp, st.heal);
    v.hp += add; u.cd = st.cd * (0.9 + s.R() * 0.2); u.attackT = 0.3; u.face = v.x >= u.x ? 1 : -1;
    s.events.push({ type: 'heal', team: u.team, x0: u.x, y0: u.y - 12, x1: v.x, y1: v.y - 8, amount: Math.round(add) });
  }
  function updateHealer(s, u, st, dt) {
    const a = anchor(s, u);
    u.cd -= dt; if (u.attackT > 0) u.attackT -= dt; u.retarget -= dt;
    let tx, ty;
    // an enemy fighter too close: back away from it
    let near = null, nd = 50; // (closer than 34: back away; closer than 50: don't walk toward it)
    forNear(s, u.x, u.y, 56, (e) => { if (!e.alive || e.team === u.team || isWorker(e)) return; const d = hyp(e.x, e.y, u.x, u.y); if (d < nd) { nd = d; near = e; } });
    if (u.retarget <= 0 || !u.target || !u.target.alive || u.target.hp >= u.target.max) { u.target = hurtAlly(s, u, st.sight); u.retarget = 0.4 + s.R() * 0.2; }
    const v = u.target;
    if (marching(s, u, a)) { tx = a.x + Math.cos(u.slot) * u.slotR; ty = a.y + Math.sin(u.slot) * u.slotR * 0.7; } // (K4-S)
    else if (near && nd < 34 && u.order.kind !== 'retreat') { tx = u.x - (near.x - u.x); ty = u.y - (near.y - u.y); }
    else if (v && v.alive) { const d = hyp(v.x, v.y, u.x, u.y); if (d > st.range * 0.85) { tx = v.x; ty = v.y; } }
    else if (near) { /* an enemy close by: wait here rather than walk back toward it */ }
    else { tx = a.x + (a.exact ? 0 : Math.cos(u.slot) * u.slotR); ty = a.y + (a.exact ? 0 : Math.sin(u.slot) * u.slotR * 0.7); if (hyp(tx, ty, u.x, u.y) < 2.5) tx = undefined; }
    if (v && v.alive && u.cd <= 0 && hyp(v.x, v.y, u.x, u.y) <= st.range) heal(s, u, st, v);
    u.moving = false;
    if (tx !== undefined) { moveToward(s, u, tx, ty, speedOf(s, u, st), dt); if (u.attackT > 0 && v) u.face = v.x >= u.x ? 1 : -1; }
    if (u.moving) u.anim += dt * 5;
  }

  // (K5-S) a Bannerman: follows its order, but on the attack it stays with the troops instead of walking in alone, and it
  // backs away from enemies that get close
  function updateAura(s, u, st, dt) {
    if (u.order.kind === 'gather') { const T = s.teams[u.team], F = flagOf(T, u); if (hyp(u.x, u.y, F.x, F.y) < 22) u.order = { kind: T.stance, told: !!T.told }; }
    if (u.order.kind === 'hunt' && !(u.focus && u.focus.alive)) huntNext(s, u);
    const a = anchor(s, u);
    u.cd -= dt; u.target = null;
    let near = null, nd = 46, n = 0, cx = 0, cy = 0;
    forNear(s, u.x, u.y, 46, (e) => { if (!e.alive || e.team === u.team || isWorker(e)) return; const d = hyp(e.x, e.y, u.x, u.y); if (d < nd) { nd = d; near = e; } });
    let tx = a.x + (a.exact ? 0 : Math.cos(u.slot) * u.slotR), ty = a.y + (a.exact ? 0 : Math.sin(u.slot) * u.slotR * 0.7);
    if (marching(s, u, a)) { /* walk */ }
    else if (near && nd < 30 && u.order.kind !== 'retreat') { tx = u.x - (near.x - u.x); ty = u.y - (near.y - u.y); }
    else if (u.order.kind === 'attack' || u.order.kind === 'hunt') {
      for (const v of s.units) if (v !== u && v.alive && v.team === u.team && !isWorker(v) && BW.UNITS[v.type].dmg > 0 && hyp(v.x, v.y, u.x, u.y) < 170) { n++; cx += v.x; cy += v.y; }
      if (n) { tx = cx / n; ty = cy / n; } else { const k = s.teams[u.team].keep; tx = k.x + s.teams[u.team].dir * 40; ty = k.y; }
    }
    u.moving = false;
    if (hyp(tx, ty, u.x, u.y) > 4) moveToward(s, u, tx, ty, speedOf(s, u, st), dt);
    else if (u.order.kind === 'retreat') u.order = { kind: 'defend' };
    if (u.moving) u.anim += dt * 5;
  }

  // (K4-S) Still on its way to where you sent it? It is there when it reaches its own spot, or when the walk has taken
  // much longer than it should (a crowded spot). Until then it does nothing but walk.
  function marching(s, u, a) {
    const o = u.order;
    if (!o.go) return false;
    const gx = a.x + Math.cos(u.slot) * u.slotR, gy = a.y + Math.sin(u.slot) * u.slotR * 0.7;
    if (hyp(gx, gy, u.x, u.y) <= BW.MARCH.arrive || s.t >= o.giveUp) { o.go = false; u.retarget = 0; return false; }
    u.target = null;
    return true;
  }
  function updateUnit(s, u, dt) {
    const st = BW.UNITS[u.type];
    if (u.frozenUntil > s.t) { u.moving = false; return; } // (K3-K: frozen solid by an Ice hit)
    if (st.worker && !u.armed) { updateWorker(s, u, st, dt); return; } // (K5-F: an armed miner fights)
    if (st.kind === 'aura' && !u.ctrl) { updateAura(s, u, st, dt); return; }
    if (st.kind === 'heal' && !u.ctrl) { if (u.order.kind === 'gather') { const T = s.teams[u.team], F = flagOf(T, u); if (hyp(u.x, u.y, F.x, F.y) < 22) u.order = { kind: T.stance, told: !!T.told }; } updateHealer(s, u, st, dt); return; }
    if (u.ctrl) { updateControlled(s, u, st, dt); return; }
    if (u.order.kind === 'gather') { const T = s.teams[u.team], F = flagOf(T, u); if (hyp(u.x, u.y, F.x, F.y) < 22) u.order = { kind: T.stance, told: !!T.told }; } // at the flag: join the army's order
    if (u.order.kind === 'hunt' && !(u.focus && u.focus.alive)) huntNext(s, u);
    const a = anchor(s, u);
    u.cd -= dt;
    if (u.attackT > 0) u.attackT -= dt;
    u.retarget -= dt;
    marching(s, u, a); // (K4-S)
    // a defender never chases far from its circle
    if (a.area && u.order.defend && u.target && u.target.alive && u.target.kind !== 'keep' && areaOut(a, u.target.x, u.target.y) > a.chaseOut) { u.target = null; u.retarget = 0; }
    if (u.retarget <= 0 || (u.target && !u.target.alive)) {
      u.target = findTarget(s, u, st, a);
      u.retarget = 0.3 + s.R() * 0.25; // a little reaction delay
    }
    let tx, ty;
    const speed = speedOf(s, u, st) * (u.order.kind === 'retreat' ? 1.25 : 1);
    const t = u.target;
    if (t && t.alive) {
      const d = hyp(t.x, t.y, u.x, u.y) - (t.radius || 3);
      if (d > st.range) { tx = t.x; ty = t.y; }
      else {
        u.face = t.x >= u.x ? 1 : -1;
        if (st.minRange && d < st.minRange) { tx = u.x - (t.x - u.x); ty = u.y - (t.y - u.y); }
        // archers and mages keep their distance from the troops they shoot, on any order (K2-K): too close, they
        // step back and keep shooting
        else if ((st.kind === 'arrow' || st.kind === 'bolt' || st.keepAway) && t.kind === 'unit' && d < st.range * (st.keepAway || BW.KITE.keep)) { // (K3-J: spearmen keep their spear's length too)
          tx = u.x - (t.x - u.x); ty = u.y - (t.y - u.y);
        }
        if (u.cd <= 0) {
          attack(s, u, st, t);
          u.cd = (st.cd / (1 + rageOf(u) * 0.6)) * (0.9 + s.R() * 0.2);
          u.attackT = 0.25;
        }
      }
    } else {
      u.target = null;
      if (u.focus && !u.focus.alive) u.focus = null;
      tx = a.x + (a.exact ? 0 : Math.cos(u.slot) * u.slotR);
      ty = a.y + (a.exact ? 0 : Math.sin(u.slot) * u.slotR * 0.7);
      if (hyp(tx, ty, u.x, u.y) < 2.5) {
        tx = undefined;
        if (u.order.kind === 'retreat') u.order = { kind: 'defend' };
      }
    }
    u.moving = false;
    if (tx !== undefined) {
      const dx = tx - u.x, dy = ty - u.y, L = Math.hypot(dx, dy) || 1;
      const step = Math.min(L, speed * dt);
      u.x = clampX(s, u.x + (dx / L) * step);
      u.y = clampY(s, u.y + (dy / L) * step);
      u.moving = step > 0.01;
      if (Math.abs(dx) > 0.5 && !(t && t.alive && u.attackT > 0)) u.face = dx > 0 ? 1 : -1;
    }
    if (u.moving) u.anim += dt * (st.speed > 30 ? 9 : 5);
  }

  // Keep units from standing inside each other.
  function separate(s) {
    for (const u of s.units) {
      if (!u.alive) continue;
      forNear(s, u.x, u.y, 12, (v) => {
        if (v === u || !v.alive || v.id < u.id) return;
        const min = u.radius + v.radius + 1;
        const dx = v.x - u.x, dy = v.y - u.y, d = Math.hypot(dx, dy);
        if (d >= min) return;
        const push = (min - (d || 0.01)) / 2, nx = d ? dx / d : 1, ny = d ? dy / d : 0;
        const wu = u.type === 'catapult' ? 0.3 : 1, wv = v.type === 'catapult' ? 0.3 : 1;
        u.x = clampX(s, u.x - nx * push * wu); u.y = clampY(s, u.y - ny * push * wu);
        v.x = clampX(s, v.x + nx * push * wv); v.y = clampY(s, v.y + ny * push * wv);
      });
    }
  }

  /* ================= enemy general ================= */

  const WEIGHTS = { raider: 4, footman: 4, archer: 3, pikeman: 2, rider: 2, hexer: 1.2, mage: 1.2, catapult: 0.7, knight: 1.5, horseArcher: 1.5, healer: 0.8, berserker: 2, crossbow: 1.6, bomber: 1, bannerman: 0.5, golem: 0.6, warlord: 0 };

  function pickType(s, team) {
    const T = s.teams[team], foe = ENEMY[team];
    const count = {};
    for (const u of s.units) if (u.alive && u.team === foe) count[u.type] = (count[u.type] || 0) + 1;
    const ranged = (count.archer || 0) + (count.mage || 0) + (count.hexer || 0);
    const riders = count.rider || 0;
    const melee = (count.footman || 0) + (count.raider || 0) + (count.pikeman || 0);
    const w = T.roster.map((t) => {
      if (BW.UNITS[t].worker) return 0; // miners are bought separately
      let v = WEIGHTS[t] || 1;
      if (t === 'rider' && ranged >= 4) v += 3;
      if (t === 'pikeman' && riders >= 2) v += 3;
      if ((t === 'archer' || t === 'mage' || t === 'hexer') && melee >= 6) v += 1.5;
      if (t === 'catapult' && s.teams[foe].keep.hp > BW.KEEP.hp * 0.5 && s.t > 120) v += 1;
      if (t === 'healer') { const own = s.units.filter((u) => u.alive && u.team === team && !BW.UNITS[u.type].worker); v = own.filter((u) => u.type === 'healer').length * 6 >= own.length ? 0 : v + (own.length >= 6 ? 1 : 0); } // (K3-N)
      if (t === 'bannerman') { const own = s.units.filter((u) => u.alive && u.team === team && !BW.UNITS[u.type].worker); v = own.length < 6 || own.filter((u) => u.type === 'bannerman').length * 9 >= own.length ? 0 : v + 0.5; } // (K5-S)
      if (t === 'crossbow' && (count.knight || 0) + (count.footman || 0) >= 5) v += 1;
      if (t === 'bomber' && melee >= 6) v += 1;
      if (t === 'knight' && melee >= 4) v += 1; // (a wall of knights against a big melee army)
      if (t === 'horseArcher' && ranged >= 3) v += 1;
      return v;
    });
    let r = s.R() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return T.roster[i]; }
    return T.roster[0];
  }

  // (K3-N) The general's enchantments: the best fit for each troop, on its most valuable troops first; it upgrades
  // once they all have one. Only on troops worth 100 gold or more (a cheap raider dies too soon to be worth it), and
  // only with gold to spare: not while it saves up for a big troop, and either rich or with its army nearly full.
  const ENCHANT_FOR = { healer: 'boost', archer: 'ice', horseArcher: 'ice', mage: 'weak', hexer: 'weak', rider: 'fire', catapult: 'fire',
    bannerman: 'boost', berserker: 'vampiric', crossbow: 'ice', bomber: 'fire', golem: 'vampiric', warlord: 'vampiric',
    knight: 'vampiric', footman: 'vampiric', raider: 'fire', pikeman: 'vampiric' };
  function aiEnchant(s, team) {
    const T = s.teams[team];
    const mine = s.units.filter((u) => u.alive && u.team === team && !isWorker(u) && BW.UNITS[u.type].cost >= 100).sort((a, b) => BW.UNITS[b.type].cost - BW.UNITS[a.type].cost || a.id - b.id);
    for (let i = mine.length - 1; i >= 0; i--) if (mine[i].boss) mine.splice(i, 1); // (the Warlord needs no help)
    const pick = mine.find((u) => !u.ench) || mine.filter((u) => u.ench && u.ench.level < 3).sort((a, b) => a.ench.level - b.ench.level)[0];
    if (!pick) return false;
    const kind = pick.ench ? pick.ench.kind : ENCHANT_FOR[pick.type] || 'fire';
    const cost = BW.enchantCost(pick, kind);
    const full = BW.pop(s, team) >= T.cap * 0.8;
    const spare = ((team === 'red' ? s.diff : BW.DIFFICULTY.normal).spare) || 300;
    if (cost == null || (T.ai && T.ai.saveFor) || T.gold < cost + (full ? 40 : spare)) return false;
    return BW.enchant(s, team, pick.id, kind).ok;
  }
  BW._aiEnchant = aiEnchant; BW.AI_ENCHANT_FOR = ENCHANT_FOR;

  function runAI(s, team, dt) {
    const T = s.teams[team], ai = T.ai;
    ai.timer -= dt;
    if (ai.timer > 0) return;
    const Dd = team === 'red' ? s.diff : BW.DIFFICULTY.normal;
    ai.timer = Dd.think * (0.7 + s.R() * 0.6);
    const foe = ENEMY[team];
    const threats = s.units.filter((u) => u.alive && u.team === foe && !isWorker(u) && hyp(u.x, u.y, T.keep.x, T.keep.y) < 150).length;

    // 0. Keep enough miners working, and upgrade the keep when rich or under pressure.
    const miners = s.units.filter((u) => u.alive && u.team === team && isWorker(u)).length + BW.queuedOf(s, team, 'miner');
    const canQueue = T.queue.length < BW.TRAINING.aiQueue; // don't tie up gold in a long line at the keep
    const minerGoal = Math.min(Dd.miners, 3 + Math.floor(s.t / 90));
    const up = BW.nextKeepUpgrade(s, team);
    if (Dd.upgrade && up && T.gold >= up.cost + 150 && (threats >= 2 || s.t > 200) && s.R() < 0.5) BW.upgradeKeep(s, team);
    else if (!canQueue) { /* keep is busy training: wait */ }
    else if (miners < minerGoal && s.mines.some((m) => m.gold > 0) && s.R() < 0.7 && BW.trySpawn(s, team, 'miner').ok) { /* bought a miner */ }
    else {
      // 1. Buy troops (sometimes save up for an expensive one, like a person would).
      const want = ai.saveFor || pickType(s, team);
      const r = BW.trySpawn(s, team, want);
      if (r.ok) ai.saveFor = null;
      else if (r.reason === 'gold' && BW.unitCost(s, want) > 150 && s.R() < 0.6) ai.saveFor = want;
      else {
        ai.saveFor = null;
        const cheap = T.roster.filter((t) => !BW.UNITS[t].worker && BW.unitCost(s, t) <= T.gold);
        if (cheap.length) BW.trySpawn(s, team, cheap[Math.floor(s.R() * cheap.length)]);
      }
    }

    const mine = s.units.filter((u) => u.alive && u.team === team && !isWorker(u));
    // 1b. Enchant a troop now and then, when there is gold to spare (K3-N)
    if (T.enchants && Dd.enchant && mine.length >= 3 && s.R() < Dd.enchant) aiEnchant(s, team);

    // 2. Defend the keep if enemies are close.
    if (threats >= 2) {
      for (const u of mine) {
        if (u.job && (u.job.kind === 'boss' || u.job.kind === 'night')) continue;
        if (u.order.kind !== 'defend' && hyp(u.x, u.y, T.keep.x, T.keep.y) < 260) { u.order = { kind: 'defend' }; u.job = null; u.retarget = 0; }
      }
      ai.defending = true;
      return;
    }
    if (ai.defending) {
      ai.defending = false;
      for (const u of mine) if (u.order.kind === 'defend' && !(u.job && u.job.kind === 'boss')) u.order = { kind: 'rally' };
    }

    const F = s.teams[foe];
    const power = (list) => list.reduce((n, u) => n + (u.hp * BW.UNITS[u.type].dmg) / BW.UNITS[u.type].cd, 0);
    const foes = s.units.filter((u) => u.alive && u.team === foe && !isWorker(u));
    const freeUnits = () => mine.filter((u) => !u.job && u.order.kind === 'rally');

    // 2b. Guard our miners: send help to a mine where raiders are hitting our workers.
    for (const m of s.mines) {
      const working = s.units.some((u) => u.alive && u.team === team && isWorker(u) && u.mine === m);
      const raiders = foes.filter((e) => hyp(e.x, e.y, m.x, m.y) < 70);
      const guards = mine.filter((u) => u.job && u.job.kind === 'guard' && u.job.mine === m);
      if (working && raiders.length && guards.length < raiders.length + 1) {
        const pick = freeUnits().sort((a, b) => hyp(a.x, a.y, m.x, m.y) - hyp(b.x, b.y, m.x, m.y)).slice(0, raiders.length + 1 - guards.length);
        for (const u of pick) { u.job = { kind: 'guard', mine: m }; u.order = { kind: 'move', x: m.x, y: m.y }; u.retarget = 0; }
      } else if (!raiders.length) for (const u of guards) { u.job = null; u.order = { kind: 'rally' }; }
    }

    // 2c. Raid: send the two fastest free units after enemy miners at an unguarded mine.
    const raidersOut = mine.filter((u) => u.job && u.job.kind === 'raid');
    for (const u of raidersOut) {
      const m = u.job.mine;
      if (hyp(u.x, u.y, m.x, m.y) < 30 && !s.units.some((e) => e.alive && e.team === foe && isWorker(e) && hyp(e.x, e.y, m.x, m.y) < 60)) { u.job = null; u.order = { kind: 'rally' }; }
    }
    if (!raidersOut.length && s.t > 60 && s.R() < Dd.raid) {
      const spot = s.mines.find((m) => s.units.some((u) => u.alive && u.team === foe && isWorker(u) && u.mine === m) && !foes.some((e) => hyp(e.x, e.y, m.x, m.y) < 80));
      const fast = freeUnits().sort((a, b) => BW.UNITS[b.type].speed - BW.UNITS[a.type].speed).slice(0, 2);
      if (spot && fast.length === 2 && freeUnits().length >= 5) {
        for (const u of fast) { u.job = { kind: 'raid', mine: spot }; u.order = { kind: 'move', x: spot.x, y: spot.y }; u.retarget = 0; }
        s.events.push({ type: 'raid', team, x: spot.x, y: spot.y });
      }
    }

    // 2d. (K5-S) Treasure chests: the nearest free troop fetches each one.
    for (const u of mine) if (u.job && u.job.kind === 'chest' && !s.chests.includes(u.job.c)) { u.job = null; u.order = { kind: 'rally' }; u.retarget = 0; }
    for (const c of s.chests) if (!mine.some((u) => u.job && u.job.kind === 'chest' && u.job.c === c)) { const u = freeUnits().sort((a, b) => hyp(a.x, a.y, c.x, c.y) - hyp(b.x, b.y, c.x, c.y))[0]; if (u) { u.job = { kind: 'chest', c }; u.order = { kind: 'move', x: c.x, y: c.y, told: true, go: true, giveUp: s.t + 60 }; u.slotR = Math.min(u.slotR, 5); u.retarget = 0; } }

    // 3. Send small groups to take flags.
    let idle = mine.filter((u) => !u.job && u.order.kind === 'rally');
    for (const f of s.flags) {
      const squad = mine.filter((u) => u.job === f);
      if (f.owner === team) { for (const u of squad) { u.job = null; u.order = { kind: 'rally' }; } continue; }
      if (squad.length >= 3 || idle.length < 4) continue;
      idle.sort((a, b) => hyp(a.x, a.y, f.x, f.y) - hyp(b.x, b.y, f.x, f.y));
      for (const u of idle.splice(0, 3 - squad.length)) { u.job = f; u.order = { kind: 'move', x: f.x, y: f.y }; u.retarget = 0; }
    }

    // 4. Attack when our gathered army is clearly stronger than what guards their keep
    //    (or when the army is so big that waiting longer makes no sense).
    idle = mine.filter((u) => !u.job && u.order.kind === 'rally');
    const ratio = Dd.wave;
    const defenders = foes.filter((e) => hyp(e.x, e.y, F.keep.x, F.keep.y) < 260);
    const keepFire = (F.keep.dmg / BW.KEEP.cd) * (F.keep.hp / 10);
    const minWave = Math.round((4 + s.t / 60) * ratio);
    const strongEnough = power(idle) > (power(defenders) + keepFire) * 1.25 * ratio;
    if (s.t >= Dd.firstWave && idle.length >= minWave && (strongEnough || BW.pop(s, team) >= T.cap * 0.75 || idle.length >= minWave * 2.5)) {
      for (const u of idle) { u.order = { kind: 'attack' }; u.job = { kind: 'wave' }; u.retarget = 0; }
      ai.wavePower = power(idle);
      s.events.push({ type: 'wave', team, count: idle.length });
    }

    // 5. Regroup: if the attack is going badly, pull the survivors back to rally and try again bigger.
    const waveUnits = mine.filter((u) => u.job && u.job.kind === 'wave');
    if (Dd.regroup && waveUnits.length && ai.wavePower) {
      const near = foes.filter((e) => waveUnits.some((u) => hyp(u.x, u.y, e.x, e.y) < 90));
      if (power(waveUnits) < ai.wavePower * 0.35 && power(near) > power(waveUnits)) {
        for (const u of waveUnits) { u.job = null; u.order = { kind: 'rally' }; u.retarget = 0; }
        ai.wavePower = 0;
        s.events.push({ type: 'regroup', team });
      }
    }
  }

  /* ================= step ================= */

  BW.step = function (s, dt) {
    if (s.over) return;
    s.t += dt;
    s.timeLeft = Math.max(0, s.timeLeft - dt);

    for (const name of ['blue', 'red']) {
      const T = s.teams[name];
      T.gold += (BW.ECONOMY.incomePerSec * T.income * (s.map.incomeK || 1) + BW.flagsOwned(s, name) * BW.ECONOMY.flagIncomePerSec) * dt;
      train(s, name, dt);
      if (T.ai) runAI(s, name, dt);
    }

    buildGrid(s);
    // (K3-K) Boost auras: every troop near one of its side's Boost troops (not the booster itself) gets the best one
    s.boost = new Map();
    for (const b of s.units) if (b.alive && b.ench && b.ench.kind === 'boost') {
      const E = BW.ENCHANTS.boost, L = b.ench.level - 1;
      forNear(s, b.x, b.y, E.r, (v) => { if (v === b || !v.alive || v.team !== b.team || hyp(v.x, v.y, b.x, b.y) > E.r) return; const cur = s.boost.get(v.id); if (!cur || cur.dmg < E.dmg[L]) s.boost.set(v.id, { dmg: E.dmg[L], spd: E.speed[L] }); });
    }
    // (K5-S) Bannermen: the same for everyone near one (not itself), and they mend; the better of this and Boost counts
    for (const b of s.units) { const A = b.alive && BW.UNITS[b.type].aura; if (!A) continue; forNear(s, b.x, b.y, A.r, (v) => { if (v === b || !v.alive || v.team !== b.team || hyp(v.x, v.y, b.x, b.y) > A.r) return; const cur = s.boost.get(v.id) || { dmg: 0, spd: 0, mend: 0 }; s.boost.set(v.id, { dmg: Math.max(cur.dmg, A.dmg), spd: Math.max(cur.spd, A.speed), mend: Math.max(cur.mend || 0, A.regen) }); }); }
    for (const u of s.units) { const m = u.alive && s.boost.get(u.id); if (m && m.mend && u.hp < u.max) u.hp = Math.min(u.max, u.hp + m.mend * dt); }
    for (const u of s.units) if (u.alive && u.burn) { if (u.burn.until > s.t) damage(s, u, u.burn.dps * dt); else u.burn = null; } // burning
    // how much damage each enemy already has coming its way (so troops spread their attacks, K3-F)
    s.aimed = new Map();
    for (const u of s.units) if (u.alive && u.target && u.target.alive && u.target.kind === 'unit') { const st = BW.UNITS[u.type]; s.aimed.set(u.target.id, (s.aimed.get(u.target.id) || 0) + st.dmg * Math.max(1, 3 / st.cd)); }
    for (const name of ['blue', 'red']) { const T = s.teams[name]; T.dutyAcc = (T.dutyAcc || 0) + dt; if (T.dutyAcc >= BW.DEFEND.every) { T.dutyAcc = 0; defendDuty(s, name); } }
    // (K5-R) how fast everyone is really moving (catapults lead them)
    for (const u of s.units) { if (u.lx !== undefined) { u.vx = (u.x - u.lx) / dt; u.vy = (u.y - u.ly) / dt; } u.lx = u.x; u.ly = u.y; }
    for (const u of s.units) if (u.alive) updateUnit(s, u, dt);
    separate(s);

    // projectiles
    for (let i = s.shots.length - 1; i >= 0; i--) {
      const p = s.shots[i];
      if (p.kind === 'arrow') {
        if (p.target.alive) { p.lx = p.target.x; p.ly = p.target.y - 6; }
        const dx = p.lx - p.x, dy = p.ly - p.y, L = Math.hypot(dx, dy), step = p.speed * dt;
        if (L <= step) {
          if (p.target.alive && hyp(p.target.x, p.target.y - 6, p.lx, p.ly) < 8) { const ar = !p.noArmor && p.target.kind === 'unit' && BW.UNITS[p.target.type].armor; damage(s, p.target, p.dmg * ((ar && ar.arrow) || 1), p.by);
            if (p.pierce && p.target.kind === 'unit') { // (K5-S) and on into the troop behind it
              const t0 = p.target, ux = t0.x - p.x0, uy = t0.y - p.y0, ul = Math.hypot(ux, uy) || 1; let nx = null, nd = 30;
              forNear(s, t0.x, t0.y, 30, (e) => { if (e === t0 || !e.alive || e.team === p.team) return; const vx = e.x - t0.x, vy = e.y - t0.y, d = Math.hypot(vx, vy); if (d > 0.5 && d < nd && (vx * ux + vy * uy) / (d * ul) > 0.75) { nd = d; nx = e; } });
              if (nx) damage(s, nx, p.dmg * p.pierce, p.by);
            } }
          s.shots.splice(i, 1);
        } else { p.x += (dx / L) * step; p.y += (dy / L) * step; }
      } else {
        p.t += dt;
        if (p.t >= p.dur) {
          stoneHit(s, p);
          s.events.push({ type: 'impact', team: p.team, x: p.x1, y: p.y1, r: p.r });
          s.shots.splice(i, 1);
        }
      }
    }

    // keeps shoot back
    for (const name of ['blue', 'red']) {
      const k = s.teams[name].keep;
      if (!k.alive) continue;
      k.cd -= dt;
      if (k.cd > 0) continue;
      let best = null, bd = BW.KEEP.range;
      forNear(s, k.x, k.y, BW.KEEP.range, (e) => {
        if (!e.alive || e.team === name) return;
        const d = hyp(e.x, e.y, k.x, k.y);
        if (d < bd) { bd = d; best = e; }
      });
      if (best) {
        k.cd = BW.KEEP.cd;
        s.shots.push({ kind: 'arrow', team: name, x: k.x, y: k.y - 30, target: best, lx: best.x, ly: best.y - 6, dmg: k.dmg, speed: 170 });
      }
    }

    // flags you hold heal your hurt troops near them
    for (const f of s.flags) {
      if (!f.owner) continue;
      forNear(s, f.x, f.y, BW.FLAG.healR, (u) => { if (u.alive && u.team === f.owner && u.hp < u.max && hyp(u.x, u.y, f.x, f.y) <= BW.FLAG.healR) u.hp = Math.min(u.max, u.hp + BW.FLAG.heal * dt); });
    }
    // flags
    for (const f of s.flags) {
      let b = 0, r = 0;
      forNear(s, f.x, f.y, BW.FLAG.radius, (u) => {
        if (u.alive && hyp(u.x, u.y, f.x, f.y) <= BW.FLAG.radius) { if (u.team === 'blue') b++; else r++; }
      });
      if (b && r) continue;
      if (!b && !r) continue;
      const dir = b ? 1 : -1, n = Math.min(3, b || r);
      f.p = Math.max(-1, Math.min(1, f.p + dir * BW.FLAG.rate * (0.6 + 0.4 * n) * dt));
      const prev = f.owner;
      if (prev === 'blue' && f.p <= 0) f.owner = null;
      if (prev === 'red' && f.p >= 0) f.owner = null;
      if (f.p >= 1) f.owner = 'blue';
      if (f.p <= -1) f.owner = 'red';
      if (prev && f.owner !== prev) s.events.push({ type: 'flagLost', team: prev, flag: f.i, x: f.x, y: f.y });
      if (f.owner && f.owner !== prev) s.events.push({ type: 'flagTaken', team: f.owner, flag: f.i, x: f.x, y: f.y });
    }

    chapterRules(s, dt);
    s.units = s.units.filter((u) => u.alive);
    // (K5-H) troops at the castle door go in (if there is room: if not, they wait by the door and join the army); inside, they heal
    for (const name of ['blue', 'red']) {
      const T = s.teams[name], k = T.keep;
      if (!k.alive) continue;
      for (const u of s.units.slice()) if (u.team === name && u.order.kind === 'enter' && hyp(u.x, u.y, k.x, k.y) <= k.radius + BW.CASTLE.door) { if (!storeUnit(s, name, u)) u.order = { kind: T.stance }; }
      for (const u of T.stored) u.hp = Math.min(u.max, u.hp + BW.CASTLE.heal * dt);
    }

    // win / lose / draw
    const bk = s.teams.blue.keep, rk = s.teams.red.keep;
    const M = s.mode;
    if (M && M.kind === 'boss' && s.boss && !s.boss.alive && bk.alive) s.over = { winner: 'blue', reason: 'boss' };
    else if (M && M.kind === 'score' && bk.alive && rk.alive && (s.score.blue >= M.to || s.score.red >= M.to || s.timeLeft <= 0)) s.over = { winner: Math.abs(s.score.blue - s.score.red) < 0.5 ? null : s.score.blue > s.score.red ? 'blue' : 'red', reason: 'score' };
    else if (M && M.kind === 'hold' && bk.alive && rk.alive && s.timeLeft <= 0) s.over = { winner: 'blue', reason: 'hold' };
    else if (!bk.alive || !rk.alive) {
      s.over = { winner: !rk.alive && bk.alive ? 'blue' : !bk.alive && rk.alive ? 'red' : null, reason: 'keep' };
    } else if (s.timeLeft <= 0) {
      const diff = bk.hp / bk.max - rk.hp / rk.max;
      s.over = { winner: Math.abs(diff) < 0.02 ? null : diff > 0 ? 'blue' : 'red', reason: 'time' };
    }
    if (s.over) s.events.push({ type: 'over', winner: s.over.winner });
  };

  /* ---------- Chapter 2's rules (K5-S) ---------- */
  function chapterRules(s, dt) {
    // fire vents: smoke, then a burst that hurts everyone near (both sides; keeps are stone)
    for (const v of s.vents) {
      const was = v.t; v.t -= dt;
      if (was > BW.VENT.warn && v.t <= BW.VENT.warn) s.events.push({ type: 'ventWarn', x: v.x, y: v.y, r: v.r });
      if (v.t > 0) continue;
      v.t += BW.VENT.every * (0.85 + s.R() * 0.3);
      s.events.push({ type: 'vent', x: v.x, y: v.y, r: v.r });
      forNear(s, v.x, v.y, v.r, (e) => {
        const d = hyp(e.x, e.y, v.x, v.y); if (!e.alive || d > v.r) return;
        damage(s, e, BW.VENT.dmg * (1 - 0.4 * (d / v.r)));
        if (!e.alive || BW.UNITS[e.type].heavy || e.type === 'catapult') return;
        const L = d || 1; e.x = clampX(s, e.x + ((e.x - v.x) / L) * BW.VENT.push); e.y = clampY(s, e.y + ((e.y - v.y) / L) * BW.VENT.push);
      });
    }
    // treasure chests: one drops on each side at once, the first troop to reach one gets its gold (not miners: they are busy)
    const C = s.map.chests;
    if (C) {
      s.chestT -= dt;
      if (s.chestT <= 0) {
        s.chestT += BW.CHEST.every;
        const free = []; for (let i = 0; i + 1 < C.length; i += 2) if (![C[i], C[i + 1]].some(([x, y]) => s.chests.some((c) => c.x === x && c.y === y))) free.push(i);
        if (free.length && s.chests.length + 2 <= BW.CHEST.max) { const i = free[Math.floor(s.R() * free.length)]; for (const [x, y] of [C[i], C[i + 1]]) { s.chests.push({ x, y }); s.events.push({ type: 'chest', x, y }); } }
      }
      for (let i = s.chests.length - 1; i >= 0; i--) {
        const c = s.chests[i]; let by = null, bd = BW.CHEST.r;
        forNear(s, c.x, c.y, BW.CHEST.r, (u) => { if (!u.alive || isWorker(u)) return; const d = hyp(u.x, u.y, c.x, c.y); if (d < bd) { bd = d; by = u; } });
        if (by) { s.teams[by.team].gold += BW.CHEST.gold; s.chests.splice(i, 1); s.events.push({ type: 'chestTaken', team: by.team, gold: BW.CHEST.gold, x: c.x, y: c.y }); }
      }
    }
    const M = s.mode; if (!M || s.over) return;
    if (M.kind === 'score') for (const f of s.flags) if (f.owner) s.score[f.owner] = Math.min(M.to, s.score[f.owner] + dt);
    // The Long Night: raiders out of the dark, more each time (free: they cost the enemy nothing and don't fill its army)
    if (M.kind === 'hold' && s.t >= M.next && s.teams.red.keep.alive) {
      M.next += M.every; s.waveN++;
      const K = s.diff === BW.DIFFICULTY.easy ? 0.7 : s.diff === BW.DIFFICULTY.hard ? 1.3 : 1, n = Math.max(1, Math.round((M.base + s.t / M.grow) * K));
      for (let i = 0; i < n; i++) {
        const kinds = ['raider', 'raider'].concat(s.t > 60 ? ['archer', 'pikeman'] : [], s.t > 130 ? ['rider', 'berserker'] : [], s.t > 220 ? ['hexer', 'bomber'] : []);
        const u = spawnUnit(s, 'red', kinds[Math.floor(s.R() * kinds.length)]);
        u.free = true; u.x = s.map.w - 24; u.y = 40 + s.R() * (s.map.h - 80); u.order = { kind: 'attack' }; u.job = { kind: 'night' };
      }
      s.events.push({ type: 'night', n, wave: s.waveN });
    }
    if (M.kind === 'boss' && s.boss && s.boss.alive && !M.gone && s.t >= M.march) { s.mode = Object.assign({}, M, { gone: true }); s.boss.order = { kind: 'attack', told: true }; s.boss.retarget = 0; s.events.push({ type: 'march', x: s.boss.x, y: s.boss.y }); }
  }
  BW._chapterRules = chapterRules;

  BW._rng = rng;
  BW._damage = damage; BW._attack = attack; // (for tests)
})(typeof window !== 'undefined' ? window : globalThis);
