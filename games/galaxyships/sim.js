/* Galaxy Ships (K7-U) - the rules: ships, guns, shots, drones, rocks, crashes, levels, the bot pilots and a round.
   No drawing, no page and no clock here: it runs in a bare vm (tools/k7u-test.mjs). Everything random comes from the
   round's own seeded generator, so the same seed plays the same. */
(function (root) {
  'use strict';
  const GS = root.GS, A = GS.ARENA, B = GS.BASE, PI = Math.PI, TAU = PI * 2;
  const hyp = Math.hypot, cl = (v, a, b) => (v < a ? a : v > b ? b : v);
  const wrap = (a) => { a %= TAU; if (a > PI) a -= TAU; if (a < -PI) a += TAU; return a; };

  GS.rng = function (seed) { let s = (seed >>> 0) || 1; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

  /* ---------- a ship's numbers ---------- */
  // (K7-Y) no top level: work out the level from the XP curve, then fix it by a step either way
  // (K8-G) found by halving the gap, since the curve bends more past level 15 now
  GS.levelOf = (xp) => { if (!(xp > 0)) return 1; let lo = 1, hi = 2; while (GS.xpFor(hi) <= xp) { lo = hi; hi *= 2; } while (hi - lo > 1) { const m = (lo + hi) >> 1; if (GS.xpFor(m) <= xp) lo = m; else hi = m; } return lo; };
  // (K7-Y) how many points stat i can take on this ship: GS.MAXSTAT, plus or minus the ship's extra (CLS[].more); Capacity is
  // 0 unless the ship says so
  GS.statMax = (s, i) => { const S = GS.STATS[i], m = (GS.CLS[s.cls].more || {})[S.id] || 0; return Math.max(0, (S.only ? 0 : GS.MAXSTAT) + m); };
  // (K8-I) the stats this ship can take (the rest are hidden), its secret stat (Capacity, Barrage, Pierce or Plating, or none),
  // and the key that spends a stat (1-7, and 8 for the secret one)
  GS.shownStats = (s) => GS.STATS.map((_, i) => i).filter((i) => GS.statMax(s, i) > 0);
  GS.secretsOf = (s) => { const L = GS.STATS.map((_, i) => i).filter((i) => GS.STATS[i].only && GS.statMax(s, i) > 0), m = L.indexOf(GS.SI.mastery); if (m >= 0) L.push(L.splice(m, 1)[0]); return L; }; // (K10-P) a ship that stayed has two: its kind's own, and (K11-A: always last) Mastery
  GS.secretOf = (s) => { const L = GS.secretsOf(s); return L.length ? L[0] : null; };
  GS.statKey = (i, s) => (GS.STATS[i].only ? (s && GS.secretsOf(s).indexOf(i) === 1 ? 9 : 8) : i + 1); // (s: the ship; its second secret stat is on key 9)
  // (K10-P) s.ov = the points past full of each stat. (K11-A) What the n-th point in a stat costs (GS.COST): only its number counts, not your level, nor
  // where full is. s.pd = the stat points paid on top of 1 for each point in s.st (so a point past full adds all it cost).
  GS.ptCost = (n) => { let c = 1; for (const [from, p] of GS.COST) if (n >= from) c = p; return c; };
  GS.ptSum = (n) => { let t = 0; for (let k = 1; k <= n; k++) t += GS.ptCost(k); return t; }; // and the first n of them
  const extra = (st, ov) => GS.ptSum(st + ov) - st; // what s.pd is at today's prices
  const over = GS.over = (s, i) => (s.ov && s.ov[i]) || 0;
  GS.paid = (s) => (s.pd ? s.pd.reduce((a, b) => a + b, 0) : 0);
  GS.statCost = (s, i) => (GS.statMax(s, i) <= 0 ? Infinity : GS.ptCost((s.st[i] || 0) + over(s, i) + 1));
  GS.canSpend = (s) => { const f = GS.freePts(s); return f > 0 && GS.STATS.some((_, i) => GS.statCost(s, i) <= f); };
  GS.isFull = (s, i) => { const m = GS.statMax(s, i); return m > 0 && s.st[i] >= m; };
  // how much n points in stat i count for (see GS.SLOW): little at first, as before once it is full
  const SLOWS = GS.STATS.map((S) => (GS.SLOW[S.id] != null ? GS.SLOW[S.id] : GS.SLOW.def));
  GS.curve = (i, n) => { const a = SLOWS[i]; return n * (a + (1 - a) * Math.min(n, GS.MAXSTAT) / GS.MAXSTAT); };
  // (K8-I) the secret stats: Barrage (chance of a second shot), Pierce (share of damage a shot keeps after a ship), Plating (less crash damage)
  // (K10-D) points past SECRET.from count for less, so none of them reaches 100%
  // (K10-P) and the first few count for less too (by K.from points it is as before)
  GS.secretPts = (n) => { const K = GS.SECRET, m = Math.min(n, K.from); return m * (K.slow + (1 - K.slow) * m / K.from) + Math.max(0, n - K.from) * K.x; };
  // points past full add a little each, but never reach K.top
  // (K11-C) for ever: a share stat (SECRET.share) comes ever closer to top but each point still adds a little (it used to stop growing); the others
  // just keep adding per x SECRET.x a point
  const SHARE = GS.SECRET.share;
  const sec = (s, id) => { const K = GS.SECRET, i = GS.SI[id], per = GS.STATS[i].per, v = per * GS.secretPts(s.st[i] || 0), o = over(s, i), room = K.top - v; if (o <= 0) return v; if (!SHARE.includes(id)) return v + per * K.x * o;
    const u = room > 0 ? K.top - room * Math.exp(-per * K.x * o / room) : v; return u + (K.top2 - u) * o / (o + K.far); }; // (as before, and then on up toward top2)
  GS.mastery = (s) => sec(s, 'mastery'); // (K10-P) a share more damage, health and healing
  GS.barrage = (s) => sec(s, 'barrage');
  GS.pierce = (s) => sec(s, 'pierce');
  GS.plating = (s) => sec(s, 'plating');
  // (K10-U) the Sun Lens: how fast its beam heats up, how long it is, and what it burns a second (cold; x hot when it is hot).
  // The Tow Hook: how long it holds what it hooked
  GS.focus = (s) => sec(s, 'focus'); GS.grip = (s) => sec(s, 'grip');
  GS.magnet = (s) => sec(s, 'magnet'); GS.ambush = (s) => sec(s, 'ambush'); GS.chain = (s) => sec(s, 'chain'); // (K11-A)
  // (K11-A) your secret stat makes your right click better too. GS.altPow: how far along (0: no points in it, never quite 1); GS.altN: a number of
  // its right click as it is for this ship (GS.ALT[].up); GS.altAbout: what it does, with those numbers
  const SECRETS = GS.STATS.map((_, i) => i).filter((i) => GS.STATS[i].only);
  // (K11-C) it never stops growing (ALTUP.tail), so it can pass 1. An up under 1 (a rest, a share of damage taken) goes as u ^ altPow, so it never reaches 0
  GS.altPow = (s) => { let n = 0; for (const i of SECRETS) n += (s.st[i] || 0) + over(s, i); const U = GS.ALTUP; return n > 0 ? 1 - Math.exp(-n / U.half) + U.tail * Math.log(Math.max(1, n / (2 * U.half))) : 0; };
  const altN = GS.altN = (s, k) => { const K = GS.altOf(s.cls), u = K && K.up && K.up[k]; if (!K) return 0; if (!u) return K[k]; const p = GS.altPow(s); return K[k] * (u >= 1 ? 1 + (u - 1) * p : Math.pow(u, p)); };
  GS.altAbout = (s) => { const K = GS.altOf(s.cls); return K ? K.tpl.replace(/\{(\w+)\}/g, (_, k) => '' + Math.round(altN(s, k) * 10) / 10) : ''; };
  // a Moon Jockey's chain (px) and how fast its moon can go round (radians a second)
  GS.moonLen = (s) => { const K = GS.CLS[s.cls].moon; return K.len * (1 + K.long * GS.chain(s)); };
  GS.moonTop = (s) => { const K = GS.CLS[s.cls].moon; return K.w * (1 + K.wPer * GS.chain(s)); };
  GS.heatTime = (s) => { const K = GS.CLS[s.cls].beam; return K.time / (1 + K.focus * GS.focus(s)); };
  GS.beamLen = (s) => { const K = GS.CLS[s.cls].beam; return K.len * (1 + K.lenPer * ef(s, GS.SI.speed)); };
  GS.beamDps = (s) => GS.shotDmg(s) * GS.CLS[s.cls].beam.dmg / GS.reload(s);
  // (K10-Z) seconds until its right click is ready again. (K11-C) Your secret stat makes every one come back sooner (GS.ALTUP.cd); the Tow Hook's goes by
  // Grip, and Dash and Decoy by their own up.cd, as before
  GS.altCdX = (s) => 1 / (1 + GS.ALTUP.cd * GS.altPow(s));
  GS.altRest = (s) => { const K = GS.altOf(s.cls); return !K || !K.cd ? 0 : K === GS.ALT.reel ? K.cd / (1 + K.rest * GS.grip(s)) : K.up && K.up.cd ? altN(s, 'cd') : K.cd * GS.altCdX(s); };
  GS.holdTime = (s) => GS.ALT.reel.hold + GS.ALT.reel.grip * GS.grip(s);
  // (K9-X) how heavy things are (1 = a Spark Pod or an Ore Block), and how much harder a crash hits at speed v (px/s)
  GS.shipMass = (s) => { const C = GS.CLS[s.cls]; return (C.r / 6) * (C.r / 6) * (C.hull || 1); };
  GS.rockMass = (r) => cl(Math.sqrt(GS.ROCKS[r.k].hp / 32), 0.5, 4);
  GS.crashX = (v) => { const K = GS.BUMP; return cl(K.min + (1 - K.min) * Math.max(0, v) / K.ref, K.min, K.max); };
  GS.rockPierce = (p) => (p > 0 ? Math.min(GS.ROCKPIERCE.max, GS.ROCKPIERCE.base + p) : 0);
  // (K8-I) a ship's description (and its secret stat)
  GS.shipDesc = (cls) => { const C = GS.CLS[cls], d = C.desc || C.about || ''; const k = GS.secretOf({ cls, st: [] }); return k == null || /Secret stat/.test(d) || /Capacity|Barrage|Pierce|Resistance|Focus|Grip|Magnet|Ambush|Chain/.test(d) ? d : d + ' Secret stat: ' + GS.STATS[k].name + '.'; };
  GS.droneMax = (s) => (GS.CLS[s.cls].drones || 0) + (GS.CLS[s.cls].drones ? (s.st[GS.SI.cap] || 0) + over(s, GS.SI.cap) : 0);
  GS.freePts = (s) => Math.max(0, s.lvl - 1 - s.st.reduce((a, b) => a + b, 0) - GS.paid(s));
  // the new ships it can pick now. (K10-P) a Spark Pod that stayed can still pick one from its `late` level
  // (K11-A) a level 40 ship (fam) is open to every level 30 ship of its kind
  GS.choices = (s) => { const C = GS.CLS[s.cls], late = C.late > 0 && s.lvl >= C.late, fam = C.at === 30 ? GS.famOf(s.cls) : null; return GS.CLS_IDS.filter((k) => { const N = GS.CLS[k]; return !(s.camp && N.round) /* (K10-X) the Campaign builds those in its hangar */ && (N.fam ? N.fam === fam : N.from === s.cls || (late && N.from === C.base)) && s.lvl >= N.at; }); };
  // (K10-P) the better version of its own ship it can stay with now (or null), and everything it can pick: new ships, then staying
  GS.stayAs = (s) => GS.STAY_IDS.find((k) => GS.CLS[k].from === s.cls && s.lvl >= GS.CLS[k].at) || null;
  GS.options = (s) => { const L = GS.choices(s), k = GS.stayAs(s); if (k) L.push(k); return L; };
  // (K8-M) a main stat as it works: your points, plus a little for each level (GS.LVLB) if the ship can take that stat at all
  // (K10-P) the points count for less until the stat is nearly full (GS.curve); each point past full counts as a whole one
  const ef = GS.ef = (s, i) => GS.curve(i, s.st[i] || 0) + over(s, i) + ((GS.STATS[i].only || GS.statMax(s, i) <= 0) ? 0 : GS.LVLB * Math.max(0, (s.lvl || 1) - 1));
  GS.maxHull = (s) => (B.hull + B.hullPer * ef(s, 1) + B.hullLvl * (s.lvl - 1)) * GS.CLS[s.cls].hull * (s.hullX || 1) * (1 + GS.mastery(s)); // hullX: (K8-C) Campaign armour
  GS.reload = (s) => B.reload / (1 + B.reloadPer * ef(s, 5));
  GS.shotSpeed = (s) => B.shotSpd * (1 + B.shotSpdPer * ef(s, 3));
  GS.shotDmg = (s) => B.dmg * (1 + B.dmgPer * ef(s, 4)) * (1 + GS.mastery(s));
  GS.shotHp = (s) => B.shotHp * (1 + B.shotHpPer * ef(s, 4));
  GS.moveSpeed = (s) => B.move * (1 + B.movePer * ef(s, 6)) * GS.CLS[s.cls].move * (1 - B.moveLvl * (Math.min(s.lvl, GS.GROWN) - 1));
  GS.bodyDmg = (s) => B.ram * (1 + B.ramPer * ef(s, 2)) * GS.CLS[s.cls].body * (1 + GS.mastery(s));
  GS.regenRate = (s) => (B.regen + B.regenPer * ef(s, 0)) * (1 + GS.mastery(s));
  // (K8-M) drones: speed (Speed), damage and toughness (Power), and seconds until the next one comes out (Reload)
  GS.droneSpeed = (s) => GS.DRONE.speed * (1 + GS.DRONE.per * ef(s, 3));
  GS.droneReach = (s) => GS.DRONE.leash * (1 + GS.DRONE.leashPer * ef(s, 3)); // (K10-V) how far they may fly from their ship: Speed makes it longer
  GS.droneDmg = (s) => GS.DRONE.dmg * (1 + B.dmgPer * ef(s, 4)) * (1 + GS.mastery(s));
  GS.droneHp = (s) => GS.DRONE.hp * (1 + 0.15 * ef(s, 4));
  GS.droneTime = (s) => GS.DRONE.respawn * (GS.CLS[s.cls].droneT || 1) / (1 + B.droneReload * ef(s, 5));
  // (K7-X) boost; (K8-G) it grows with Thrust now (there is no Boost stat)
  const BO = GS.BOOST, thr = (s) => ef(s, GS.SI.thrust);
  GS.boostMax = (s) => BO.fuel + BO.fuelPer * thr(s);
  GS.boostX = (s) => BO.x + BO.xPer * thr(s);
  // (K10-L) how many times as fast it flies right now: a boost builds up over BOOST.ramp seconds (s.bUp: 0 to 1)
  GS.boostNow = (s) => (s.boosting ? 1 + (GS.boostX(s) - 1) * (s.bUp || 0) : 1);
  GS.boostRefill = (s) => BO.refill + BO.refillPer * thr(s);
  // (K7-W) a stat for the screen: what a point does, what you have now and what one more point gives (null at the top)
  GS.statInfo = function (s, i) {
    const S = GS.STATS[i], C = GS.CLS[s.cls], hive = !C.guns.length && !!C.drones, up = Object.assign({}, s, { st: s.st.slice(), ov: s.ov ? s.ov.slice() : GS.STATS.map(() => 0) });
    const f = (x) => {
      const id = S.id;
      if (id === 'regen') return (GS.regenRate(x) * 100).toFixed(1) + '% A SEC';
      if (id === 'hull') return Math.round(GS.maxHull(x)) + ' HEALTH';
      if (C.moon && id === 'ram') return Math.round(GS.bodyDmg(x) * C.moon.dmg) + ' A MOON HIT'; if (C.claw && id === 'ram') return Math.round(GS.bodyDmg(x) * altN(x, 'crush')) + ' CRUSH A SEC';
      if (id === 'ram') return Math.round(GS.bodyDmg(x)) + ' A SEC';
      if (C.beam && id === 'speed') return Math.round(GS.beamLen(x)) + ' BEAM LENGTH'; // (K10-U)
      if (C.beam && (id === 'power' || id === 'reload')) return Math.round(GS.beamDps(x)) + ' TO ' + Math.round(GS.beamDps(x) * C.beam.hot) + ' A SEC';
      if (id === 'focus') return C.beam ? 'HOT IN ' + GS.heatTime(x).toFixed(2) + ' S' : 'LENS SHIPS ONLY'; if (id === 'grip') return C.claw ? 'HOLD ' + GS.holdTime(x).toFixed(2) + ' REST ' + GS.altRest(x).toFixed(2) : 'TOW HOOK ONLY';
      // (K11-B) the Mine Moth tosses mines: what speed, power and reload do for them; the moon and the claw use Ram
      if (C.mines && id === 'speed') return 'TOSS RANGE ' + Math.round(GS.range(x)); if (C.mines && id === 'power') return (GS.shotDmg(x) * C.guns[0].dmg).toFixed(1) + ' A BLAST';
      if (C.mines && id === 'reload') return (1 / (GS.reload(x) * C.guns[0].rate)).toFixed(2) + ' MINES A SEC';
      if (id === 'speed') return hive ? 'DRONE ' + Math.round(GS.droneSpeed(x)) + ' REACH ' + Math.round(GS.droneReach(x)) /* (19 letters fit in the tip) */ : Math.round(GS.shotSpeed(x)) + ' SHOT SPEED';
      if (id === 'power') return hive ? GS.droneDmg(x).toFixed(1) + ' A DRONE HIT' : GS.shotDmg(x).toFixed(1) + ' A HIT';
      if (id === 'reload') return hive ? '1 DRONE / ' + GS.droneTime(x).toFixed(2) + ' S' : (1 / GS.reload(x)).toFixed(1) + ' SHOTS A SEC'; // (K8-M) Hive: faster drones
      if (id === 'thrust') return Math.round(GS.moveSpeed(x)) + ' SPEED, ' + GS.boostMax(x).toFixed(1) + ' S BOOST'; // (K8-G) and boost
      if (id === 'magnet') return C.mines ? 'PULLS FROM ' + Math.round(creep(x, 0)) + ' PX' : 'MINE SHIPS ONLY'; if (id === 'ambush') return C.cloak ? 'FIRST SHOT X' + GS.ambushX(x).toFixed(2) : 'RAY SHIPS ONLY'; if (id === 'chain') return C.moon ? 'CHAIN ' + GS.moonLen(x).toFixed(1) + ', SPIN ' + GS.moonTop(x).toFixed(1) : 'MOON SHIPS ONLY'; // (K11-A)
      if (id === 'barrage') return Math.round(GS.barrage(x) * 100) + '% DOUBLE SHOTS'; // (K8-I)
      if (id === 'pierce') return Math.round(GS.pierce(x) * 100) + '% GOES ON';
      if (id === 'plating') return Math.round(GS.plating(x) * 100) + '% LESS CRASH DMG';
      if (id === 'mastery') return '+' + Math.round(GS.mastery(x) * 100) + '% DMG AND HEALTH'; // (K10-P)
      return C.drones ? GS.droneMax(x) + ' DRONES' : 'HIVE SHIPS ONLY';
    };
    const top = GS.statMax(s, i), full = top > 0 && s.st[i] >= top; if (full) up.ov[i] = over(s, i) + 1; else up.st[i] = Math.min(top, up.st[i] + 1);
    // (K10-P) full: it can go on, for `cost` stat points a step; over: how many steps it has past full
    // (K10-U) a beam has no shots: what these do for it
    const beamAbout = { speed: 'Your beam reaches further.', power: 'Your beam burns harder.', reload: 'Your beam burns harder.' }, K = GS.altOf(s.cls);
    // (K11-B) the level 40 ships and the Tow Hook: what a stat does for their own way of fighting
    const own = C.mines ? { speed: 'You toss your mines further.', power: 'Your mines blow up harder and hurt everything near them.', reload: 'You toss mines more often. Only ' + C.mines.n + ' can wait at once: a new one takes the place of your oldest.', ram: 'Crashing into rocks and ships damages them more. Your mines do not use it.' }
      : C.moon ? { ram: 'Your moon hits harder, and so do your crashes. The moon is your weapon, so this is your damage.', hull: 'More health, so you can take more hits before you pop.' }
      : C.claw ? { ram: 'Your claw crushes harder while you hold Shoot, and your crashes hurt more.' }
      : C.cloak ? { power: 'Your shots hit harder and fly further. The first shot out of hiding hits harder still (Ambush).', thrust: 'Your ship flies faster, and you get more boost. Stay away from ships to stay hidden.' } : {};
    return { name: S.name, about: (C.beam && beamAbout[S.id]) || own[S.id] || S.about, click: S.only && K && K.up ? K.name + ': ' + K.upT : null, /* (K11-A) what it does for its right click */ pts: s.st[i], max: top, more: top - (S.only ? 0 : GS.MAXSTAT), full, over: over(s, i), cost: GS.statCost(s, i), now: f(s), next: top > 0 ? f(up) : null };
  };
  // (K8-J) the Ship Info sheet: [label, value] rows for a ship as it is now (guns or drones, speed and boost, its secret stat).
  // S: the Campaign save, for the hold and mining (leave it out in a round)
  GS.shipSheet = function (s, S) {
    const C = GS.CLS[s.cls], rows = [], g0 = C.guns[0], add = (a, b) => rows.push([a, b]);
    add('HEALTH', '' + Math.round(GS.maxHull(s))); if (s.hullX > 1) add('ARMOUR', 'X' + s.hullX.toFixed(2));
    add('HEALING', (GS.regenRate(s) * 100).toFixed(1) + '%/S');
    if (C.guns.length) {
      add('GUNS', C.guns.length + (C.guns.length > 1 && C.guns.every((g) => g.off === g0.off) ? ' AT ONCE' : ''));
      add('A HIT', (GS.shotDmg(s) * g0.dmg).toFixed(1));
      add('SHOTS/SEC', C.guns.reduce((a, g) => a + 1 / (GS.reload(s) * g.rate), 0).toFixed(1));
      add('SHOT SPEED', '' + Math.round(GS.shotSpeed(s) * g0.spd)); add('RANGE', '' + Math.round(GS.range(s)));
    }
    if (C.beam) { add('BURNS', Math.round(GS.beamDps(s)) + ' TO ' + Math.round(GS.beamDps(s) * C.beam.hot) + '/S'); add('HOT IN', GS.heatTime(s).toFixed(1) + 'S'); add('BEAM LENGTH', '' + Math.round(GS.beamLen(s))); } // (K10-U)
    if (C.claw) { add('HOOK REACH', '' + Math.round(altN(s, 'reach'))); add('HOLDS FOR', GS.holdTime(s).toFixed(1) + 'S'); add('HOOK REST', GS.altRest(s).toFixed(1) + 'S'); }
    if (C.mines) { add('MINES', '' + C.mines.n); add('MINE PULL', creep(s, 0).toFixed(0) + ' PX'); } if (C.cloak) { add('HIDES IN', C.cloak.after.toFixed(1) + 'S'); add('FIRST SHOT', 'X' + GS.ambushX(s).toFixed(2)); } if (C.moon) { add('CHAIN', '' + Math.round(GS.moonLen(s))); add('MOON HIT', '' + Math.round(moonHit(s))); } // (K11-A)
    if (C.drones) { add('DRONES', '' + GS.droneMax(s)); add('DRONE HIT', GS.droneDmg(s).toFixed(1)); add('NEW DRONE', GS.droneTime(s).toFixed(2) + 'S'); add('DRONE REACH', '' + Math.round(GS.droneReach(s))); }
    add('CRASH', Math.round(GS.bodyDmg(s)) + '/S');
    add('SPEED', '' + Math.round(GS.moveSpeed(s)));
    add('BOOST', GS.boostMax(s).toFixed(1) + 'S ' + GS.boostX(s).toFixed(2) + 'X');
    for (const k of GS.secretsOf(s)) if (GS.SI.cap !== k) add(GS.STATS[k].name.toUpperCase(), Math.round(sec(s, GS.STATS[k].id) * 100) + '%'); // (K10-P) both, when it has two
    if (GS.altPow(s) > 0) add('CLICK BONUS', Math.round(GS.altPow(s) * 100) + '%'); // (K11-A)
    if (S) { add('HOLD', GS.holdUsed(S) + '/' + GS.holdCap(S)); if (C.mine) add('MINING', 'X' + C.mine + (C.yield ? ' +' + C.yield : '')); }
    else if (C.mine) { add('MINING', 'X' + C.mine); if (C.ore) add('ROCK XP', 'X' + C.ore); } // (K10-X) in a round
    return rows;
  };
  GS.shotLife = (s) => B.shotLife * (1 + B.lifePer * ef(s, GS.SI.power)); // (K8-P) Power: shots fly further (they last longer)
  // (K11-A) a Mine Moth's reach is how far it can toss; a Moon Jockey's, its chain
  const creep = (s, i) => { const [a, b] = GS.CLS[s.cls].mines.creep[i]; return a + (b - a) * GS.magnet(s); }, moonHit = (s) => GS.bodyDmg(s) * GS.CLS[s.cls].moon.dmg;
  GS.ambushX = (s) => { const K = GS.CLS[s.cls].cloak; return K.first + K.ambush * GS.ambush(s); };
  GS.range = (s) => { const C = GS.CLS[s.cls], g = C.guns[0]; if (C.beam) return GS.beamLen(s); if (C.claw) return altN(s, 'reach'); /* (K10-U) */ if (C.mines) return GS.shotSpeed(s) * g.spd / C.mines.drag + 10; if (C.moon) return GS.moonLen(s) + C.moon.r + 8; return g ? GS.shotSpeed(s) * g.spd * GS.shotLife(s) : C.drones ? GS.droneReach(s) + 10 : 140; };

  /* ---------- a round ---------- */
  // o: { seed, diff: 'easy'|'normal'|'hard'|'impossible', rocks: (K10-D) a GS.ROCKAMT id, len: seconds, bots: how many, auto: true = a bot flies your ship too (tests),
  //      inf: true = Infinite (no timer; bots come and go), fresh: (K8-G) true = a popped ship keeps no XP (starts over at level 1), camp: true = the Campaign's open world (K8-C: no timer, no rocks or bots
  //      of its own - camp.js streams them in; you keep your ship when popped and fly again at R.home; teams are sides) }
  GS.makeRound = function (o) {
    o = o || {};
    const rnd = GS.rng(o.seed || 1), D = GS.DIFF[o.diff] || GS.DIFF.normal;
    const M = GS.MAPS[o.map] || GS.MAPS.small; // (K8-N) the map size
    const R = { A: o.arena || { w: M.w, h: M.h }, map: o.arena ? null : GS.MAPS[o.map] ? o.map : 'small', camp: !!o.camp, home: o.home || null, t: 0, len: o.inf || o.camp ? Infinity : o.len || GS.ROUND.lens[GS.ROUND.def], inf: !!o.inf, police: !!o.police, raids: [], life: 1, /* (K10-S) police: they are on (the game sets it every step); raids: the raids going on; life: the level your ship came back at */ keep: GS.ROUND.keeps.includes(o.keep) ? o.keep : o.fresh ? 0 : GS.ROUND.keep, /* (K9-Y) keep: 0, 0.25, 0.5 or 1 */ joins: [], merge: o.inf && GS.MERGE.mins.includes(o.merge) ? o.merge * 60 : 0, mergeT: 0, merged: 0, /* (K9-L) */ rocks0: GS.ROCKAMT_IDS.includes(o.rocks) ? o.rocks : 'normal', rockX: GS.rockX(o.rocks), /* (K10-D) */ rnd, D, diff: GS.DIFF[o.diff] ? o.diff : 'normal', ships: [], rocks: [], shots: [], drones: [], events: [], over: null,
      nextId: 1, seed: o.seed || 1, open: false, openT: 0, big: 0, top: null, view: null, /* (K10-P) open: the border is open to everyone; big: how many level 50s are inside; view: what your camera shows */ cometT: 0, ctl: {}, byId: {}, stats: { pops: 0, popsBy: 0, rams: 0, rocks: 0, comets: 0, bestLvl: 1, classes: {}, left: 0, joined: 0 } };
    R.cometT = GS.COMET.every[0] + rnd() * (GS.COMET.every[1] - GS.COMET.every[0]); R.mergeT = R.merge;
    if (R.inf && o.merged > 0) { R.merged = o.merged; const k = GS.mergeGrow(R.merged, R.map); R.A = { w: Math.round(M.w * k), h: Math.round(M.h * k) }; } // (K9-L) a saved round that had merged
    const names = GS.NAMES.slice(); for (let i = names.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [names[i], names[j]] = [names[j], names[i]]; }
    const n = o.camp ? 0 : o.bots == null ? GS.BOTS : o.bots;
    R.lobby = Math.min(GS.LOBBY.max, o.lobby || n + 1); // (K10-D) how many ships this round was made for (a merge never goes under it)
    R.you = addShip(R, 'You', false, 0); if (o.auto) R.you.ai = brain(R, GS.BUILD_IDS[Math.floor(rnd() * GS.BUILD_IDS.length)]);
    for (let i = 0; i < n; i++) addShip(R, i < names.length ? names[i] : freshName(R), true, 1 + (i % (GS.TEAMS.length - 1)));
    R.rockN = Math.round(GS.ROCK_COUNT * R.rockX * R.A.w * R.A.h / (GS.ARENA.w * GS.ARENA.h)); // (K8-N) more room, more rocks
    if (!o.camp) for (let i = 0; i < R.rockN; i++) addRock(R, pickRock(R));
    // (K10-L) outer: true = the outer belt, past the border, for ships of level GS.OUT.lvl and up (the game always asks for it)
    R.out = o.outer && !o.camp ? GS.OUT.room : 0; R.outN = GS.outCount(R);
    for (let i = 0; i < R.outN; i++) addOut(R);
    // (K10-V) deep: true = the deep belt round that, for ships of level GS.DEEP.lvl and up (the game always asks for it). far: how far past
    // the border the world goes; open2, openT2, big2: the second border's own open, openT and big. prnd: the police's own dice
    if (R.out && o.deep) { R.far = R.out + GS.DEEP.room; R.deepN = GS.deepCount(R); for (let i = 0; i < R.deepN; i++) addOut(R, 2); } else { R.far = R.out; R.deepN = 0; }
    R.race = !!o.race && !o.camp; R.raceT = 0; R.fast = []; R.chase = []; // (K10-Z)
    R.open2 = false; R.openT2 = 0; R.big2 = 0; R.prnd = GS.rng((o.seed || 1) * 613 + 29); R.hunted = [];
    R.holes = []; R.hrnd = GS.rng((o.seed || 1) * 977 + 41); R.holeT = o.holes && !o.camp ? between(R.hrnd, GS.HOLE.first) : Infinity; // (K11-A) wormholes, with their own dice
    return R;
  };
  // (K10-L) how many rocks the outer belt holds; whether a ship may leave the border; and how far past it a ship may fly (0 = not at all)
  GS.outCount = (R) => (R.out ? Math.round(GS.ROCK_COUNT * R.rockX * GS.OUT.dense * ((R.A.w + 2 * R.out) * (R.A.h + 2 * R.out) - R.A.w * R.A.h) / (A.w * A.h)) : 0);
  GS.deepCount = (R) => { const w = R.A.w + 2 * R.out, h = R.A.h + 2 * R.out, d = 2 * (R.far - R.out); return Math.round(GS.ROCK_COUNT * R.rockX * GS.DEEP.dense * ((w + d) * (h + d) - w * h) / (A.w * A.h)); }; // (K10-V)
  // (K10-V) AREAS: 0 = inside the border, 1 = the outer belt, 2 = the deep belt. GS.area: which one this thing is in
  GS.area = (R, o) => { const d = Math.max(-o.x, -o.y, o.x - R.A.w, o.y - R.A.h); return d <= 0 ? 0 : d > R.out && R.far > R.out ? 2 : 1; };
  // the furthest area a ship may fly to. Its level says so. (K10-P) You may also go where a border is open (too many big ships inside), and
  // stay out there (s.pass: the area) until you come back in. Smaller bots never may (GS.OUT.crowd.bots). The police go anywhere.
  GS.reach = function (R, s) {
    if (!(R.out > 0)) return 0; const top = R.far > R.out ? 2 : 1; if (s.cop) return top;
    let z = s.lvl >= GS.DEEP.lvl ? 2 : s.lvl >= GS.OUT.lvl ? 1 : 0;
    if (!s.bot || GS.OUT.crowd.bots) { if (z < 1 && R.open) z = 1; if (z === 1 && R.open2) z = 2; z = Math.max(z, s.pass | 0); }
    return Math.min(top, Math.max(z, s.wz | 0)); // (K11-A) a wormhole brought it here: it may stay until it leaves
  };
  GS.canLeave = (R, s) => GS.reach(R, s) > 0;
  GS.crew = (R) => R.ships.reduce((n, s) => n + (s.cop ? 0 : 1), 0); // (K10-S) the ships in the round, without the police
  GS.crowdAt = (R) => Math.max(GS.OUT.crowd.min, Math.ceil(GS.crew(R) * GS.OUT.crowd.share)); // this many is too many
  const edge = GS.edge = (R, s) => { const z = GS.reach(R, s); return z === 2 ? R.far : z ? R.out : 0; };
  GS.outside = (R, o) => o.x < 0 || o.y < 0 || o.x > R.A.w || o.y > R.A.h;
  // (K10-S) is a out past the border and b inside it? Then nothing a shoots gets to b (the other way round it does). (K10-V) The same at
  // both borders. Drones do fly in and out of every area, so a ship with only drones can get at b (bars)
  const shut = GS.shut = (R, a, b) => R.out > 0 && GS.area(R, a) > GS.area(R, b);
  const onlyDrones = (s) => { const C = GS.CLS[s.cls]; return !!C.drones && !C.guns.length; }, bars = (R, s, o) => !onlyDrones(s) && shut(R, s, o);
  // (K10-S) the police fight only the ship they came for, and only that ship can fight them. Would a and b leave each other alone?
  const truce = (a, b) => (a.cop ? a.cop !== b.id : !!b.cop && b.cop !== a.id);
  // (K10-P) once a step, before anyone moves: is the border open to everyone, and who out there may stay?
  function border(R, dt) {
    if (!R.out) return;
    const K = GS.OUT, was = [true, R.open, R.open2], top = GS.crowdAt(R); let n = 0, n2 = 0;
    for (const s of R.ships) { if (s.dead || s.cop || s.lvl < K.lvl) continue; const z = GS.area(R, s); if (!z) n++; if (s.lvl >= GS.DEEP.lvl && z < 2) n2++; }
    R.big = n; R.big2 = n2;
    if (n >= top) { R.openT = K.crowd.calm; if (!R.open) { R.open = true; R.events.push({ k: 'outOpen', n, z: 1 }); } }
    else if (R.open && (R.openT -= dt) <= 0) { R.open = false; R.events.push({ k: 'outShut', n, z: 1 }); }
    if (R.far > R.out) { // (K10-V) the second border, when too many level 100s are on this side of it
      if (n2 >= top) { R.openT2 = K.crowd.calm; if (!R.open2) { R.open2 = true; R.events.push({ k: 'outOpen', n: n2, z: 2 }); } }
      else if (R.open2 && (R.openT2 -= dt) <= 0) { R.open2 = false; R.events.push({ k: 'outShut', n: n2, z: 2 }); }
    }
    for (const s of R.ships) if (s.wz && !s.dead) s.wz = Math.min(s.wz, GS.area(R, s)); // (K11-A)
    for (const s of R.ships) {
      if (s.dead || s.cop || s.lvl >= GS.DEEP.lvl || (s.bot && !K.crowd.bots)) { s.pass = 0; continue; }
      const z = GS.area(R, s); s.pass = z > (s.lvl >= K.lvl ? 1 : 0) && (was[z] || (s.pass | 0) >= z) ? z : 0;
    }
  }
  // (K10-P) would something at x, y pop up in front of you? The screen hands over what your camera shows (R.view); m: px more each way
  const inView = (R, x, y, m) => { const v = R.view; return !!v && x > v.x0 - m && x < v.x1 + m && y > v.y0 - m && y < v.y1 + m; };
  const HIDE = 36; // (the biggest rock, and a meteor's tail)
  /* ---------- (K9-M) a Classic round saved, to carry on later ---------- */
  // Light state only: the round's settings, time and stats, and each pilot (name, team, ship, level, stats, pilot style,
  // your health). Rocks, shots and drones start fresh, and everyone flies again from a new spot with the spawn shield.
  GS.roundSave = function (R) {
    if (!R || R.camp || R.over) return null;
    const sh = (s) => { const d = s.dead; return { name: s.name, team: s.team, you: s === R.you, xp: Math.floor(s.xp), peak: Math.floor(Math.max(s.peak, s.xp)), cls: d ? 'spark' : s.cls, st: d ? GS.STATS.map(() => 0) : s.st.slice(), ov: d ? [] : s.ov.slice(), pd: d ? [] : s.pd.slice(), pass: d ? 0 : Math.max(s.pass | 0, s.wz | 0), /* (K10-P; K10-V: the area) */ from: s.from | 0, fromT: s.from ? Math.floor(s.fromT) : 0, /* (K10-F) its universe */ heat: d ? 0 : s.heat, chase: !d && R.raids.some((q) => q.id === s.id), // (K10-V) its crimes, and are the police after it?
      pops: s.pops, downs: s.downs, hp: d ? 1 : Math.round(cl(s.hull / GS.maxHull(s), 0.05, 1) * 100) / 100, ai: s.bot && s.ai ? { build: s.ai.build, sk: s.ai.sk, style: s.ai.style, goal: s.ai.goal, stay: Number.isFinite(s.ai.stay) ? s.ai.stay : null } : null }; };
    return { v: 1, diff: R.diff, map: R.map, rocks: R.rocks0, lobby: R.lobby, /* (K10-D) */ inf: R.inf, len: R.inf ? 0 : R.len, keep: R.keep, merged: R.merged, mergeT: R.merge ? Math.round(R.mergeT) : null, /* (K9-L) */ outer: R.out > 0, deep: R.far > R.out, /* (K10-V) */ t: Math.floor(R.t * 10) / 10, cometT: R.cometT, stats: JSON.parse(JSON.stringify(R.stats)),
      life: R.life, /* (K10-S) */ joins: R.joins.map((j) => ({ t: Math.max(0, j.t - R.t), team: j.team })), ships: R.ships.filter((s) => !s.cop).map(sh) };
  };
  // (K10-P) saved stat points made safe: none over what the ship takes, points past full only on full stats and at a price that can be
  // right, and no more spent than the level gives (what is too much comes off the points past full first, then off the biggest stat)
  GS.cleanPts = function (sh, st0, ov0, pd0) {
    const int = (a, i) => (Array.isArray(a) && Number.isInteger(a[i]) && a[i] >= 0 ? a[i] : 0), have = sh.lvl - 1;
    const st = GS.STATS.map((_, i) => Math.min(int(st0, i), GS.statMax(sh, i)));
    const ov = GS.STATS.map((_, i) => (st[i] > 0 && st[i] >= GS.statMax(sh, i) ? Math.min(int(ov0, i), have) : 0));
    // (K11-A) paid more at the old prices than today's? The rest comes back. Paid less? That is fine, it keeps them
    const pd = ov.map((n, i) => cl(int(pd0, i), n, extra(st[i], n))), sum = (a) => a.reduce((x, v) => x + v, 0), big = (a) => a.indexOf(Math.max(...a)), less = (m, p) => { pd[m] = cl(pd[m] - p, ov[m], extra(st[m], ov[m])); };
    while (sum(st) + sum(pd) > have && sum(ov) > 0) { const m = big(ov), p = GS.ptCost(st[m] + ov[m]); ov[m]--; less(m, p); }
    while (sum(st) + sum(pd) > have) { const m = big(st), p = GS.ptCost(st[m]) - 1; st[m]--; less(m, p); }
    return { st, ov, pd };
  };
  // a saved round made safe: null if it is broken or cannot be carried on
  GS.roundClean = function (o) {
    if (!o || typeof o !== 'object' || o.v !== 1 || !Array.isArray(o.ships)) return null;
    const fin = (v, a, b, d) => (typeof v === 'number' && Number.isFinite(v) ? cl(v, a, b) : d), int = (v) => (Number.isInteger(v) && v >= 0 ? v : 0);
    const inf = o.inf === true, len = inf ? 0 : GS.ROUND.lens.includes(o.len) ? o.len : 0;
    if (!inf && !len) return null;
    const t = fin(o.t, 0, inf ? 1e8 : len - 1, 0), ships = [];
    for (const s of o.ships.slice(0, GS.LOBBY.max)) {
      if (!s || typeof s !== 'object') continue;
      const xp = Math.floor(fin(s.xp, 0, 1e12, 0)), lvl = GS.levelOf(xp);
      const ok = (c) => typeof c === 'string' && GS.CLS[c] && !GS.CLS[c].camp && (() => { for (let x = c; x; x = GS.CLS[x].from) if ((GS.CLS[x].old || GS.CLS[x].at) > lvl) return false; return true; })(); // (K10-L) old: a ship you got before it moved to level 20 stays
      const cls = ok(s.cls) ? s.cls : 'spark', sh = { cls, lvl };
      const { st, ov, pd } = GS.cleanPts(sh, s.st, s.ov, s.pd);
      const a = s.ai && typeof s.ai === 'object' && !s.you ? { goal: GS.GOAL_IDS.includes(s.ai.goal) ? s.ai.goal : null, build: Object.prototype.hasOwnProperty.call(GS.BUILDS, s.ai.build) ? s.ai.build : GS.BUILD_IDS[0], sk: fin(s.ai.sk, 0, 1, 0.5), style: GS.STYLE_IDS.includes(s.ai.style) ? s.ai.style : GS.STYLE_IDS[0], stay: fin(s.ai.stay, -1e8, 1e8, null) } : null;
      ships.push({ name: typeof s.name === 'string' ? s.name.slice(0, 16) : 'Pilot', team: Number.isInteger(s.team) && s.team >= 0 && s.team < GS.TEAMS.length ? s.team : 1, you: s.you === true, xp, peak: Math.max(xp, Math.floor(fin(s.peak, 0, 1e12, 0))),
        cls, st, ov, pd, pass: s.pass === true || s.pass === 1 ? 1 : s.pass === 2 ? 2 : 0, from: inf && !s.you ? Math.min(999, int(s.from)) : 0, fromT: fin(s.fromT, 0, t, 0), pops: int(s.pops), downs: int(s.downs), hp: fin(s.hp, 0.05, 1, 1), heat: s.heat === undefined && s.law === 0 ? 1 : Math.min(GS.POLICE.need[4] + 1, int(s.heat)), chase: s.heat === undefined ? s.law === 0 : s.chase === true && int(s.heat) > 0, /* (K10-V) (a save from before the stars: law 0 = the police were coming) */ ai: a });
    }
    const yi = ships.findIndex((s) => s.you); if (yi < 0) return null;
    const you = ships.splice(yi, 1)[0]; you.team = 0; ships.forEach((s) => { s.you = false; if (!s.ai) s.ai = { build: GS.BUILD_IDS[0], sk: 0.5, style: GS.STYLE_IDS[0], stay: null }; });
    const st0 = o.stats && typeof o.stats === 'object' ? o.stats : {}, stats = {};
    for (const k of ['pops', 'popsBy', 'rams', 'rocks', 'comets', 'left', 'joined', 'merges']) stats[k] = int(st0[k]);
    stats.bestLvl = Math.max(1, int(st0.bestLvl)); stats.classes = {}; if (st0.classes && typeof st0.classes === 'object') for (const c of Object.keys(st0.classes)) if (GS.CLS[c] && !GS.CLS[c].camp) stats.classes[c] = true;
    const joins = inf && Array.isArray(o.joins) ? o.joins.slice(0, 12).filter((j) => j && typeof j === 'object').map((j) => ({ t: fin(j.t, 0, 60, 5), team: Number.isInteger(j.team) && j.team > 0 && j.team < GS.TEAMS.length ? j.team : 1 })) : [];
    return { v: 1, diff: GS.DIFF[o.diff] ? o.diff : 'normal', map: GS.MAPS[o.map] ? o.map : GS.MAP_DEF, rocks: GS.ROCKAMT_IDS.includes(o.rocks) ? o.rocks : 'normal', lobby: Number.isInteger(o.lobby) && o.lobby > 0 ? Math.min(GS.LOBBY.max, o.lobby) : 0, /* (K10-D) */ inf, len, keep: GS.ROUND.keeps.includes(o.keep) ? o.keep : GS.ROUND.keep, /* (K9-Y) */ merged: inf ? Math.min(999, int(o.merged)) : 0, mergeT: inf ? fin(o.mergeT, 0, 3600, null) : null, /* (K9-L) */ outer: o.outer !== false, /* (K10-L) */ deep: o.outer !== false && o.deep !== false, /* (K10-V) */ t, cometT: fin(o.cometT, 0, 999, GS.COMET.every[0]), life: Number.isInteger(o.life) && o.life > 0 ? o.life : 1, /* (K10-S) */ stats, joins, ships: [you].concat(ships) };
  };
  // carry on a saved round (null if the save is broken)
  GS.roundLoad = function (save, o) {
    const Sv = GS.roundClean(save); if (!Sv) return null;
    o = o || {};
    const R = GS.makeRound({ seed: o.seed || 1, diff: Sv.diff, map: Sv.map, rocks: Sv.rocks, lobby: Sv.lobby || GS.BOTS + 1, inf: Sv.inf, len: Sv.len || undefined, keep: Sv.keep, race: !!o.race, holes: !!o.holes, /* (K9-Y) */ bots: Sv.ships.length - 1, auto: !!o.auto, merge: o.merge, merged: Sv.merged, outer: Sv.outer, deep: Sv.deep });
    if (R.merge && Sv.mergeT != null) R.mergeT = Math.max(GS.MERGE.warn + 5, Math.min(R.merge, Sv.mergeT)); // (K9-L) the countdown goes on (never at once)
    R.t = Sv.t; R.cometT = Sv.cometT; R.stats = Sv.stats; R.joins = Sv.joins.map((j) => ({ t: R.t + j.t, team: j.team }));
    R.ships.forEach((s, i) => {
      const v = Sv.ships[i]; s.name = v.name; s.team = v.team; s.xp = v.xp; s.peak = v.peak; s.lvl = GS.levelOf(v.xp); s.cls = v.cls; s.st = v.st.slice(); s.ov = v.ov.slice(); s.pd = v.pd.slice(); s.pops = v.pops; s.downs = v.downs; s.from = v.from; s.fromT = v.fromT;
      if (s.bot && v.ai) { s.ai = brain(R, v.ai.build); s.ai.sk = v.ai.sk; s.ai.style = v.ai.style; s.ai.D = GS.pilot(R.D, v.ai.sk, v.ai.style); smarten(R, s, v.ai.goal); if (R.inf) s.ai.stay = v.ai.stay != null ? v.ai.stay : GS.INF.stay[0]; }
      s.heat = v.heat; s.fadeT = GS.POLICE.fade; if (v.chase) newRaid(R, s); // (K10-V) the police still want it
      s.gt = gunTimers(s); s.hull = GS.maxHull(s) * (s === R.you ? v.hp : 1); s.fuel = GS.boostMax(s); s.shield = GS.ROUND.shield;
      if (v.pass && R.out && !s.bot) { const z = Math.min(v.pass, R.far > R.out ? 2 : 1), d = z === 2 ? (R.out + R.far) / 2 : R.out * 0.4; s.pass = z; s.x = s.x < R.A.w / 2 ? -d : R.A.w + d; } // (K10-P) it was out past a shut border: it comes back out there
    });
    R.stats.bestLvl = Math.max(R.stats.bestLvl, R.you.lvl); R.stats.classes[R.you.cls] = true; R.loaded = true; R.life = Sv.life;
    return R;
  };
  // (K9-Y) the bot's own ways, rolled once (see GS.PERSONA)
  function persona(R) { const q = {}; for (const k of Object.keys(GS.PERSONA)) { const [a, b] = GS.PERSONA[k]; q[k] = a + R.rnd() * (b - a); } return q; }
  function brain(R, build) {
    const [lo, hi] = R.D.skill, sk = lo + R.rnd() * (hi - lo), style = GS.STYLE_IDS[Math.floor(R.rnd() * GS.STYLE_IDS.length)];
    return { q: persona(R), modeT: -99, strafeT: 0, lapseT: -99, backT: -99, build, sk, style, D: GS.pilot(R.D, sk, style), mode: 'farm', foe: null, react: 0, memX: 0, memY: 0, memT: -99, think: R.rnd() * 0.3, rock: null, err: 0,
      strafe: R.rnd() < 0.5 ? 1 : -1, wx: R.A.w / 2, wy: R.A.h / 2, spent: 0, wf: 1.2 + R.rnd() * 1.6, wp: R.rnd() * TAU, engage: true, mend: false,
      grudge: null, grudgeT: -99, hitSeen: -99, dodge: 0, dvx: 0, dvy: 0, sTime: 0 };
  }
  // (K7-Z) one bot's own numbers: the difficulty's, moved by its skill (the middle of the range = the difficulty's numbers)
  // and its style. Reaction stays in 0.18-0.65 s, sight never goes past the difficulty's (x ZOOM.see, K8-N), aim is never perfect.
  GS.pilot = function (D, sk, style) {
    const S = GS.STYLES[style] || GS.STYLES.bold, [lo, hi] = D.skill, m = cl((sk - (lo + hi) / 2) / ((hi - lo) || 1), -0.5, 0.5);
    const react = [cl(D.react[0] * (1 - 0.5 * m), 0.18, 0.65), cl(D.react[1] * (1 - 0.5 * m), 0.18, 0.65)];
    return { react, aim: D.aim * (1 - 0.9 * m), lead: cl(D.lead + 0.4 * m, 0.1, 0.95), turn: D.turn * (1 + 0.4 * m), see: Math.min(GS.SENSE.view, D.see * GS.ZOOM.see * (0.95 + 0.05 * sk)), /* (K9-Y) never past your own screen */
      mem: D.mem * (0.9 + 0.3 * sk), think: D.think * (1 - 0.5 * m), slip: Math.max(0.01, D.slip * (1 - 1.2 * m)), flee: cl(D.flee + S.flee, 0.12, 0.7),
      stat: cl(D.stat * (1 + 0.3 * m), 0.3, 1), lag: react[0], dodge: cl((sk - 0.35) * 1.3, 0, 0.75), cone: 0.25 + 0.5 * (1 - sk), mess: (1 - sk) * 0.25 };
  };
  function addShip(R, name, bot, team) {
    const s = { id: R.nextId++, name, bot, team, cls: 'spark', lvl: 1, xp: 0, peak: 0, st: GS.STATS.map(() => 0), ov: GS.STATS.map(() => 0), pd: GS.STATS.map(() => 0), pass: 0, fair: {}, heat: 0, fadeT: 0, /* (K10-V) its crimes; seconds until it loses a star */ x: 0, y: 0, vx: 0, vy: 0, a: 0,
      hull: 0, dead: false, respawn: 0, shield: 0, calm: 99, fuel: 0, boostIn: false, boosting: false, bWait: 0, bEmpty: false, gt: [], dT: 0, mx: 0, my: 0, fire: false, aimX: null, aimY: null, last: null, lastT: -99, pops: 0, downs: 0, ai: null, hist: [], from: 0, fromT: 0, split: false };
    if (R.camp) s.camp = true; // (K10-X) it flies in the Campaign (GS.choices)
    altClear(s);
    if (bot) s.ai = brain(R, GS.BUILD_IDS[Math.floor(R.rnd() * GS.BUILD_IDS.length)]);
    if (bot) smarten(R, s); // (K10-P)
    if (bot && R.inf) s.ai.stay = GS.INF.stay[0] + R.rnd() * (GS.INF.stay[1] - GS.INF.stay[0]);
    R.ships.push(s); R.byId[s.id] = s; spawn(R, s); return s;
  }
  function spawn(R, s) {
    let best = null, bd = -1;
    for (let k = 0; k < 24; k++) {
      const x = 40 + R.rnd() * (R.A.w - 80), y = 40 + R.rnd() * (R.A.h - 80);
      let d = 1e9; for (const o of R.ships) if (o !== s && !o.dead) d = Math.min(d, hyp(o.x - x, o.y - y));
      if (d > bd) { bd = d; best = [x, y]; } if (d > 220) break;
    }
    // (K8-C) in the Campaign you fly again next to the station with your ship and stats
    const keep = R.camp && s === R.you && R.home;
    if (keep) { const H = R.spawnAt || R.home; best = [H.x + (R.rnd() - 0.5) * 30, H.y + 30]; } // (K8-F) or the outpost you last docked at
    s.x = best[0]; s.y = best[1]; s.vx = s.vy = 0; s.a = Math.atan2(R.A.h / 2 - s.y, R.A.w / 2 - s.x);
    s.lvl = GS.levelOf(s.xp); if (!keep) { s.cls = 'spark'; for (const k of ['st', 'ov', 'pd']) s[k] = GS.STATS.map(() => 0); } s.pass = s.wz = 0; s.dead = false; s.shield = GS.ROUND.shield; s.calm = 99; s.mending = false;
    s.hull = GS.maxHull(s); s.gt = gunTimers(s); s.dT = 0; s.last = null; s.hist = []; s.fuel = GS.boostMax(s); s.boosting = false; s.bUp = 0; s.bWait = 0; s.bEmpty = false; s.split = false; altClear(s);
    if (s === R.you) R.life = s.lvl; // (K10-S)
  }
  // (K10-T) everything a ship's right click keeps: abT: seconds until it is ready; abOn: seconds it still works; dashT: the dash; ch: how
  // loaded it is (0 to 1); alt: it is being held; slowT: seconds it is slowed by someone's Frost Shot
  // (K10-U) bm: a Sun Lens's beams; hook: a Tow Hook's hook; freeT: seconds nobody can hook it (it just got out)
  // (K11-A) mn: a Moon Jockey's moon; hid: how hidden a Night Ray is (0 to 1); fake: its decoy
  // (K11-C) fs: a Flak Burst's shell in flight; runT: a Corsair's next shot on a Strafing Run; tw: (on a rock or ship) a Tow Hook threw it
  // (K11-L) fw: a Hailstorm's Flak Wall shells; sg: a Dread Corsair's side cannons' timers; ln: a Hive Empress's Drone Lance; up: a Star Breaker
  // in the air (Meteor Drop); tr, trT: its fire trail; web: a Web Weaver's strings this step (for the screen)
  function altClear(s) { s.abT = s.abOn = s.dashT = s.ch = s.slowT = s.freeT = s.hid = s.runT = s.trT = 0; s.alt = false; s.bm = s.hook = s.mn = s.fake = s.fs = s.fw = s.sg = s.ln = s.up = s.tr = s.web = null; }
  // (K10-F) split: the drones go into two groups. Half (one more, if odd) go where their ship aims. (K10-T) The other half guard it (Void Warden)
  // or go to the other side of it (Hive Pod); a Swarm Mother keeps all of them round itself. True when it did.
  GS.split = function (R, s, on) {
    if (s.dead || !GS.CLS[s.cls].drones) return false;
    s.split = on; let i = 0; const all = GS.CLS[s.cls].alt === 'defend'; for (const d of R.drones) if (d.own === s.id && d.hp > 0) d.g = on && (all || i++ % 2 === 1);
    R.events.push({ k: 'split', id: s.id, on, alt: GS.CLS[s.cls].alt }); return true;
  };
  // the mark of a ship from another universe: which one (1, 2, ...), or 0 for none. show: '15', 'always' or 'off' (GS.UNI)
  GS.uniMark = (R, s, show) => (s.from && (show === 'always' || (show !== 'off' && R.t - s.fromT < GS.UNI.mark)) ? s.from : 0);
  function gunTimers(s) { return GS.CLS[s.cls].guns.map((g) => g.off * GS.reload(s) * g.rate); }
  function pickRock(R, W) { const k = GS.ROCK_KINDS, w = (x) => (W ? W[x] || 0 : GS.ROCKS[x].w), tot = k.reduce((a, x) => a + w(x), 0); let r = R.rnd() * tot; for (const x of k) { r -= w(x); if (r <= 0) return x; } return 'shard'; }
  // (K10-L) a rock for the outer belt (o: true), somewhere past the border and not on top of a ship
  // (K10-V) z: 2 = one for the deep belt (o: the area it belongs to)
  function addOut(R, z) {
    const o = z === 2 ? R.far : R.out, n = z === 2 ? R.out : 0, w = R.A.w, h = R.A.h, g = 24;
    for (let i = 0; i < 40; i++) {
      const x = g - o + R.rnd() * (w + 2 * (o - g)), y = g - o + R.rnd() * (h + 2 * (o - g));
      if (inView(R, x, y, HIDE)) continue; // (K10-P) never in front of you
      if ((x > -g - n && y > -g - n && x < w + g + n && y < h + g + n) || R.ships.some((s) => !s.dead && hyp(s.x - x, s.y - y) < 60)) continue;
      return addRock(R, pickRock(R, z === 2 ? GS.DEEP.w : GS.OUT.w), { x, y, o: z || 1 });
    }
    return null;
  }
  // (K10-L) outer rocks stay in the outer belt: they turn back at its far edge and at the border
  function keepOut(R, r) {
    const deep = r.o === 2, o = deep ? R.far : R.out, w = R.A.w, h = R.A.h, q = r.r, i = q + (deep ? R.out : 0); // (K10-V) (and deep ones in the deep belt)
    if (r.x < q - o) { r.x = q - o; r.vx = Math.abs(r.vx); } if (r.x > w + o - q) { r.x = w + o - q; r.vx = -Math.abs(r.vx); }
    if (r.y < q - o) { r.y = q - o; r.vy = Math.abs(r.vy); } if (r.y > h + o - q) { r.y = h + o - q; r.vy = -Math.abs(r.vy); }
    if (r.x <= -i || r.y <= -i || r.x >= w + i || r.y >= h + i) return;
    const d = [r.x + i, w + i - r.x, r.y + i, h + i - r.y], m = Math.min(...d);
    if (m === d[0]) { r.x = -i; r.vx = -Math.abs(r.vx); } else if (m === d[1]) { r.x = w + i; r.vx = Math.abs(r.vx); } else if (m === d[2]) { r.y = -i; r.vy = -Math.abs(r.vy); } else { r.y = h + i; r.vy = Math.abs(r.vy); }
  }
  function addRock(R, k, at) {
    const D = GS.ROCKS[k];
    let x, y;
    // (K10-P) never in front of you: it looks further for a spot, and with none it makes no rock this time (null)
    let hid = !R.view || !!at; for (let i = 0; i < (R.view ? 40 : 12); i++) { x = 30 + R.rnd() * (R.A.w - 60); y = 30 + R.rnd() * (R.A.h - 60); if (inView(R, x, y, HIDE)) continue; hid = true; if (!R.ships.some((s) => !s.dead && hyp(s.x - x, s.y - y) < 60)) break; }
    if (!hid) return null;
    const r = { id: R.nextId++, k, x, y, vx: (R.rnd() - 0.5) * 6 * (D.fast || 1), vy: (R.rnd() - 0.5) * 6 * (D.fast || 1), a: R.rnd() * TAU, spin: (R.rnd() - 0.5) * 0.8, hp: D.hp, max: D.hp, r: D.r, fast: D.fast || 1, met: D.met || 0, last: null, lastT: -99, life: 0 };
    if (r.met) { const q = r.id * 2.4; r.vx = Math.cos(q) * r.met; r.vy = Math.sin(q) * r.met; } // (K10-F) (no dice, so a Campaign world stays the same)
    if (at) Object.assign(r, at);
    R.rocks.push(r); return r;
  }
  function addComet(R) {
    const sp = GS.COMET.speed; let x, y, a;
    for (let i = 0; i < 12; i++) { // (K10-P) it comes in from a spot you can't see
    const side = Math.floor(R.rnd() * 4), j = (R.rnd() - 0.5) * 0.6;
    if (side === 0) { x = 10; y = 80 + R.rnd() * (R.A.h - 160); a = 0 + j; } else if (side === 1) { x = R.A.w - 10; y = 80 + R.rnd() * (R.A.h - 160); a = PI + j; }
    else if (side === 2) { x = 80 + R.rnd() * (R.A.w - 160); y = 10; a = PI / 2 + j; } else { x = 80 + R.rnd() * (R.A.w - 160); y = R.A.h - 10; a = -PI / 2 + j; }
    if (!inView(R, x, y, HIDE)) break; }
    const r = addRock(R, 'comet', { x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: GS.COMET.life });
    R.events.push({ k: 'comet', x, y }); return r;
  }

  /* ---------- growing ---------- */
  // (K10-Z) x the XP this ship gets now: less for the one in front, more for the best few bots
  const front = GS.front = (R) => (R.race && R.top && !R.top.dead && R.top.lvl >= GS.RACE.from ? R.top : null);
  GS.xpX = (R, s) => (!R.race ? 1 : s === front(R) ? GS.RACE.tax : s.bot && R.fast.includes(s) ? GS.RACE.fast : 1);
  function gain(R, s, n) { // (and how much it got)
    if (!s || s.dead || s.cop || n <= 0) return 0; const x = GS.xpX(R, s); if (x !== 1) n = Math.max(1, Math.round(n * x));
    s.xp += n; s.peak = Math.max(s.peak, s.xp);
    const L = GS.levelOf(s.xp);
    if (L > s.lvl) {
      const k = GS.maxHull(s) > 0 ? s.hull / GS.maxHull(s) : 1, from = s.lvl;
      s.lvl = L; s.hull = GS.maxHull(s) * k;
      R.events.push({ k: 'level', id: s.id, lvl: L, from, x: s.x, y: s.y });
      if (s === R.you) R.stats.bestLvl = Math.max(R.stats.bestLvl, L);
      if (GS.options(s).length) R.events.push({ k: 'branchReady', id: s.id });
    }
    return n;
  }
  // spend on a stat (i: its place in GS.STATS): 1 point, or (K10-P) more once it is full (GS.statCost). True when it was spent.
  GS.spend = function (R, s, i) {
    if (s.dead || !(i >= 0 && i < GS.STATS.length)) return false;
    const c = GS.statCost(s, i); if (c > GS.freePts(s)) return false;
    const k = s.hull / GS.maxHull(s), past = GS.isFull(s, i); if (past) { s.ov[i]++; s.pd[i] += c; } else { s.st[i]++; s.pd[i] += c - 1; } s.hull = GS.maxHull(s) * k;
    if (!past && GS.isFull(s, i)) R.events.push({ k: 'full', id: s.id, i }); // (K10-P) it just got full
    else if (GS.statCost(s, i) > c) R.events.push({ k: 'dearer', id: s.id, i, cost: GS.statCost(s, i) }); // (K10-S) its next point costs more
    if (i === 5) s.gt = s.gt.map((t) => Math.min(t, GS.reload(s) * 2));
    R.events.push({ k: 'stat', id: s.id, i }); return true;
  };
  // it becomes this ship: the same share of its health, and stat points the new one can't take come back to spend again
  function turnInto(R, s, cls) {
    const k = s.hull / GS.maxHull(s), was = GS.CLS[s.cls].alt; s.cls = cls;
    if (GS.CLS[cls].alt !== was) { altClear(s); s.split = false; for (const d of R.drones) if (d.own === s.id) d.g = false; } // (K10-T) another right click
    fitPts(s);
    s.hull = GS.maxHull(s) * k; s.gt = gunTimers(s);
    // (K10-P) from one drone ship to another the drones that are out stay out (only ones over the new ship's number go)
    let room = GS.CLS[cls].drones ? GS.droneMax(s) : 0; for (const d of R.drones) if (d.own === s.id && d.hp > 0 && room-- <= 0) d.hp = 0;
    if (!GS.CLS[cls].drones) s.split = false;
  }
  // (K7-Y) a stat this ship cannot take as high gives its extra points back; (K10-P) a locked one also gives back what was paid past full
  function fitPts(s) { s.st = s.st.map((v, i) => Math.min(v, GS.statMax(s, i))); s.st.forEach((_, i) => { if (GS.statMax(s, i) <= 0) s.ov[i] = s.pd[i] = 0; else s.pd[i] = Math.min(s.pd[i], extra(s.st[i], s.ov[i])); }); }
  // change to a branch, or (K10-P) stay with a better version of your own ship. True when it changed.
  GS.pick = function (R, s, cls) {
    if (s.dead || !GS.options(s).includes(cls)) return false;
    turnInto(R, s, cls);
    if (s === R.you) R.stats.classes[cls] = true;
    R.events.push({ k: 'branch', id: s.id, cls, stay: !!GS.CLS[cls].stay, x: s.x, y: s.y }); return true;
  };

  /* ---------- hurting things ---------- */
  // (K10-P) your shield lasts until it runs out, or until you hit another ship
  function bare(R, id) { const s = R.byId[id]; if (s && s.shield > 0) s.shield = 0; }
  // (K10-Z) SELF-DEFENCE: ship a hits ship t. If a did not just hit back, then a started it, and for GS.POLICE.self seconds after its last hit
  // t may pop it without a crime (t.fair: who, and when)
  const mayPop = GS.mayPop = (R, s, o) => s.fair[o.id] != null && R.t - s.fair[o.id] < GS.POLICE.self;
  function attack(R, a, t) {
    if (!a || a === t || !R.police || R.camp || a.cop || t.cop || a.dead || mayPop(R, a, t)) return;
    const was = mayPop(R, t, a); t.fair[a.id] = R.t; if (!was && t === R.you && t.lvl - a.lvl >= GS.POLICE.gap) R.events.push({ k: 'fair', id: t.id, of: a.id });
  }
  // crash: two ships bumped (who flew into whom is sorted out there)
  function hurt(R, t, dmg, by, how, crash) {
    if (dmg <= 0 || t.dead || t.hp === 0 || t.up) return; // (K11-L) up: a Star Breaker in the air
    if (t.tw && t.tw.t > 0 && (crash || how === 'rock' || !by) && R.byId[t.tw.by]) by = t.tw.by; // (K11-C) a thrown thing that breaks on something: the Tow Hook broke it
    else if (crash && by && R.byId[by] && R.byId[by].tw && R.byId[by].tw.by !== t.id && R.byId[R.byId[by].tw.by]) by = R.byId[by].tw.by; // (and a thrown ship that crashes into one: the Tow Hook did that too)
    if (t.hull != null) { // a ship
      if (by && !crash && how !== 'rock') { const a = R.byId[by]; if (a && (how !== 'drone' || a.fire || a.split)) attack(R, a, t); } // (drones that just circle their ship attack nobody)
      if (t.shield > 0 || (t.cop && how === 'rock')) return; // (K10-S) the police know their way round rocks
      if (t.abOn > 0 && GS.CLS[t.cls].alt === 'shell') dmg *= altN(t, 'x'); // (K10-T) Hard Shell
      if (how === 'rock' || how === 'ram' || how === 'drone') dmg *= 1 - GS.plating(t); // (K8-I) Plating
      t.hull = Math.max(0, t.hull - dmg); t.calm = 0;
      if (by && by !== t.id) { t.last = by; t.lastT = R.t; t.lastHow = how; }
      if (t.hull <= 0) popShip(R, t);
    } else { // a rock or a drone
      t.hp = Math.max(0, t.hp - dmg);
      if (by) { t.last = by; t.lastT = R.t; }
      if (t.hp <= 0 && t.k) popRock(R, t);
    }
  }
  function popShip(R, s) {
    if (s.dead) return; // (never twice)
    s.dead = true; s.respawn = GS.ROUND.respawn; s.downs++; s.hull = 0;
    for (const d of R.drones) if (d.own === s.id) d.hp = 0;
    const k = s.last != null && R.t - s.lastT < 6 ? R.byId[s.last] : null;
    const bounty = k && !k.dead && !k.cop && GS.hasBounty(s) ? GS.bountyFor(s) : 0; // (K10-V)
    let prize = Math.round(GS.KILL.base + GS.KILL.share * s.xp * (s.cop ? GS.FORCES[s.force].prize : 1)) + bounty, chips = s === R.you && !R.camp ? GS.chipsFor(s.lvl, R.life) : 0;
    if (k && !k.dead) crime(R, k, s); // (K10-S) (before the prize, which can give it levels)
    s.heat = 0; // (K10-V) popped: every star is gone
    s.fair = {}; if (k && k.fair) delete k.fair[s.id]; // (K10-Z) that fight is over
    if (s.ai && k) { s.ai.grudge = k.id; s.ai.grudgeT = R.t + 25; }
    if (R.inf && s.bot && R.rnd() < GS.INF.tilt) s.ai.stay = Math.min(s.ai.stay, 0); // (K8-B) had enough: it leaves after this
    if (k && !k.dead) { k.pops++; prize = gain(R, k, prize); if (k === R.you) { R.stats.popsBy++; if (s.lastHow === 'ram') R.stats.rams++; } }
    if (s === R.you) R.stats.pops++;
    R.events.push({ k: 'pop', id: s.id, name: s.name, byName: k ? k.name : null, byBot: k ? !!k.bot : false, by: k ? k.id : null, how: s.lastHow || null, x: s.x, y: s.y, cls: s.cls, team: s.team, prize: k ? prize : 0, lvl: s.lvl, chips, bounty, cop: !!s.cop, byCop: !!(k && k.cop) });
    if (!(R.camp && s === R.you)) s.xp = Math.floor(s.xp * R.keep); // (K8-C) the Campaign takes your cargo instead. (K8-G) R.keep: 0 = start over
  }
  // (K10-S) Galaxy Chips for a ship lost at level lvl that came back at level `from`: a chip a level, if it went up at all
  GS.chipsFor = (lvl, from) => (lvl > (from || 1) ? lvl : 0);
  GS.endChips = (R) => (R.camp || R.you.dead ? 0 : GS.chipsFor(R.you.lvl, R.life)); // and for the ship you end a round with

  /* ---------- (K10-S) the police, (K10-V) with stars ---------- */
  // s.heat: how many crimes it did. Its stars come from that (GS.POLICE.need); at 5 there is a bounty on it
  GS.starsFor = (n) => GS.POLICE.need.reduce((k, v) => k + (n >= v ? 1 : 0), 0);
  GS.stars = (s) => GS.starsFor(s.heat | 0);
  GS.hasBounty = (s) => GS.stars(s) >= GS.BOUNTY.stars;
  GS.bountyFor = (s) => Math.round(GS.BOUNTY.base + GS.BOUNTY.xp * s.xp); // the XP on top of the normal prize
  // would it be a crime if k popped s? (With a bounty on either of them a ship is fair game; popping police always counts.)
  GS.isCrime = (R, k, s) => !!R.police && !R.camp && !k.cop && (s.cop ? s.cop === k.id : k.lvl - s.lvl >= GS.POLICE.gap && !mayPop(R, k, s) && !GS.hasBounty(s) && !GS.hasBounty(k));
  const raidOf = (R, id) => R.raids.find((q) => q.id === id);
  // ship k popped ship s
  function crime(R, k, s) {
    if (!GS.isCrime(R, k, s)) return; const K = GS.POLICE, was = GS.stars(k); k.heat = Math.min(K.need[4] + 1, k.heat + 1); k.fadeT = K.fade;
    const n = GS.stars(k), Q = raidOf(R, k.id); if (Q) { Q.x = k.x; Q.y = k.y; Q.vx = k.vx; Q.vy = k.vy; Q.lost = 0; } // (they hear of it, and where it was)
    if (n > was) starNews(R, k, n, true); else if (n < 5) R.events.push({ k: 'crime', id: k.id, n, left: K.need[n] - k.heat });
    if (!Q) newRaid(R, k);
  }
  function starNews(R, s, n, up) { R.events.push({ k: 'star', id: s.id, n, up }); if (up ? n === GS.BOUNTY.stars : n === GS.BOUNTY.stars - 1) R.events.push({ k: 'wanted', id: s.id, on: up, xp: GS.bountyFor(s) }); }
  // they are after this ship. t: seconds until the next ones fly in (0: none on the way); on: have any come yet; n: how many are out;
  // star: the stars the last ones came for; know: seconds they still know where it is; lost: seconds nobody saw it; x, y: where it was last seen
  function newRaid(R, s) { const K = GS.POLICE, Q = { id: s.id, t: K.warn, on: false, n: 0, star: 0, know: 0, lost: 0, x: s.x, y: s.y, vx: 0, vy: 0 }; R.raids.push(Q); R.events.push({ k: 'raidSoon', id: s.id, s: K.warn, force: forceOf(GS.stars(s)) }); return Q; }
  const forceOf = GS.forceOf = (n) => (GS.POLICE.waves[cl(n, 1, 5)] || [])[0];
  // call them on a ship with at least this many stars (the testing tools, and the checks). False when they are after it already
  GS.callPolice = function (R, s, n) { if (s.cop || raidOf(R, s.id)) return false; const was = GS.stars(s), to = cl(n || 1, 1, 5); if (to > was) { s.heat = GS.POLICE.need[to - 1]; starNews(R, s, to, true); } newRaid(R, s); return true; };
  GS.addStar = function (R, s) { const n = GS.stars(s) + 1; if (n > 5 || s.cop || s.dead) return false; s.heat = GS.POLICE.need[n - 1]; s.fadeT = GS.POLICE.fade; starNews(R, s, n, true); if (!raidOf(R, s.id)) newRaid(R, s); return true; };
  // the next ones fly in: as many as its stars ask for, less those still out. False when there is no room for them yet
  function arrive(R, Q, T) {
    const K = GS.POLICE, m = R.far, n = GS.stars(T), [id, many] = K.waves[cl(n, 1, 5)], F = GS.FORCES[id], rnd = R.prnd, left = many - Q.n;
    if (left > 0 && T !== R.you && R.ships.reduce((k, s) => k + (s.cop && s.cop !== R.you.id ? 1 : 0), 0) + left > K.most) return false;
    const turn = rnd() * TAU, st = Math.round(GS.MAXSTAT * F.x * Math.min(1, F.fit[0] + Math.max(0, T.lvl - 50) / F.fit[1]));
    for (let j = 0; j < left; j++) {
      const s = addShip(R, F.tag + '-' + (j + 1), true, id); s.cop = T.id; s.force = id; s.hullX = F.hullX; s.cls = F.cls[j % F.cls.length]; s.lvl = Math.max(1, T.lvl + F.lvl); s.xp = s.peak = GS.xpFor(s.lvl);
      s.st = GS.STATS.map((S) => (S.only ? 0 : st)); if (F.x >= 1) for (let k = 0; k < 600 && GS.canSpend(s); k++) GS.spend(R, s, [4, 1, 3, 5, 6, 0][k % 6]);
      s.ai.goal = null; s.ai.sk = F.sk; s.ai.style = 'law'; s.ai.D = GS.pilot(GS.DIFF[F.diff], F.sk, 'law'); s.ai.think = 0;
      // in from all sides, where you can't see it (or else as far off as there is room)
      let best = null, bd = -1; for (let i = 0; i < 12; i++) {
        const a = turn + j / left * TAU + i * 0.55, d = K.far[0] + rnd() * (K.far[1] - K.far[0]), x = cl(T.x + Math.cos(a) * d, 20 - m, R.A.w - 20 + m), y = cl(T.y + Math.sin(a) * d, 20 - m, R.A.h - 20 + m), v = hyp(x - T.x, y - T.y) - (inView(R, x, y, 12) ? 1000 : 0);
        if (v > bd || !best) { bd = v; best = [x, y]; } if (v > K.far[0] * 0.9) break;
      }
      s.x = best[0]; s.y = best[1]; s.shield = 0; s.hist = []; s.gt = gunTimers(s); s.hull = GS.maxHull(s); s.fuel = GS.boostMax(s); s.a = Math.atan2(T.y - s.y, T.x - s.x);
    }
    Q.n += Math.max(0, left); Q.star = n; Q.on = true; Q.t = 0; Q.know = K.know; Q.lost = 0;
    if (left > 0) R.events.push({ k: 'raid', id: T.id, n: left, force: id }); return true;
  }
  // once a step: raids begin, grow and end, and stars fade. A raid ends when the ship is popped or leaves, or when they have lost it
  function policing(R, dt) {
    const K = GS.POLICE; R.hunted.length = 0;
    for (const s of R.ships) {
      if (!s.heat) continue; if (!R.police) { s.heat = 0; continue; }
      if (!s.dead && !raidOf(R, s.id) && (s.fadeT -= dt) <= 0) { const n = GS.stars(s) - 1; s.heat = n > 0 ? K.need[n - 1] : 0; s.fadeT = K.fade; starNews(R, s, n, false); } // (a star less)
      if (!s.dead && GS.hasBounty(s)) R.hunted.push(s);
    }
    if (!R.raids.length) return;
    const away = (s) => { R.ships.splice(R.ships.indexOf(s), 1); delete R.byId[s.id]; };
    for (const s of R.ships.filter((q) => q.cop && q.dead)) away(s); // (popped: it does not come back)
    for (const Q of R.raids.slice()) {
      const T = R.byId[Q.id], cops = R.ships.filter((s) => s.cop === Q.id); let end = !R.police ? 'off' : !T ? 'gone' : T.dead ? 'caught' : Q.gone ? 'lost' : ''; Q.n = cops.length; // (K11-C) gone: it got away through a wormhole
      if (!end) {
        if (Q.t > 0) { if ((Q.t -= dt) <= 0 && !arrive(R, Q, T)) Q.t = 2; }
        else if (!Q.n) { Q.t = K.again; R.events.push({ k: 'waveBeat', id: Q.id, s: K.again }); } // (all popped: there are more where they came from)
        else if (GS.stars(T) > Q.star) { Q.t = K.more; R.events.push({ k: 'raidMore', id: Q.id, s: K.more, force: forceOf(GS.stars(T)) }); }
        if (cops.length) { // does any of them see it? They tell each other
          if (Q.know > 0 || cops.some((s) => GS.inSight(s, T, s.ai.D.see))) { Q.know -= dt; Q.lost = 0; Q.x = spot(T).x; Q.y = spot(T).y; Q.vx = T.vx; Q.vy = T.vy; } else if ((Q.lost += dt) >= K.lose[Math.max(1, GS.stars(T)) - 1]) end = 'lost';
        }
      }
      if (!end) continue;
      for (const s of cops) { if (end !== 'off') R.events.push({ k: 'copOff', x: s.x, y: s.y }); away(s); }
      R.raids.splice(R.raids.indexOf(Q), 1); if (T) T.fadeT = K.fade; R.events.push({ k: 'raidEnd', id: Q.id, how: end, came: Q.on });
    }
  }
  // how a police ship decides where to go: at the ship it wants while one of them sees it, else round the place where they lost it
  function patrol(R, s, D) {
    const ai = s.ai, Q = raidOf(R, s.cop), T = R.byId[s.cop]; ai.think = D.think * (0.7 + R.prnd() * 0.6); ai.rock = null;
    if (!Q || !T || T.dead) { ai.foe = null; ai.mode = 'farm'; ai.wx = s.x; ai.wy = s.y; return; }
    if (ai.hole && !(R.holes.includes(ai.hole.P) && holeOpen(ai.hole.P))) ai.hole = null; // (K11-C) after it, into the wormhole it took (while that is open)
    if (ai.hole) { ai.foe = T.id; ai.mode = 'fight'; ai.memT = R.t; ai.memX = ai.hole.x; ai.memY = ai.hole.y; ai.lookT = 0; return; }
    if (ai.foe !== T.id) ai.react = D.react[0] + R.prnd() * (D.react[1] - D.react[0]);
    ai.foe = T.id; ai.mode = 'fight'; ai.memT = R.t;
    if (GS.inSight(s, T, D.see)) { const p = look(ai, T, R.t); ai.memX = p.x; ai.memY = p.y; ai.lookT = 0; }
    else if (Q.lost <= 0) { ai.memX = spot(T).x; ai.memY = spot(T).y; ai.lookT = 0; }
    else { // (K10-W) they fly after it the way it was going, as many seconds ahead as their force can guess (it turned? Then they guess wrong)
      const g = Math.min(Q.lost, GS.FORCES[s.force].guess), px = cl(Q.x + Q.vx * g, 20 - R.far, R.A.w - 20 + R.far), py = cl(Q.y + Q.vy * g, 20 - R.far, R.A.h - 20 + R.far);
      if (!ai.lookT || Q.lost < GS.FORCES[s.force].guess) { ai.memX = px; ai.memY = py; ai.lookT = 1; }
      else if (hyp(ai.memX - s.x, ai.memY - s.y) < 40) { const a = R.prnd() * TAU, d = 60 + Q.lost * 25; ai.memX = cl(px + Math.cos(a) * d, 20 - R.far, R.A.w - 20 + R.far); ai.memY = cl(py + Math.sin(a) * d, 20 - R.far, R.A.h - 20 + R.far); } // then round there, wider and wider
    }
  }
  // (K10-V) the ship with a bounty a bot goes for (the map shows everyone where it is): the nearest one in an area it may fly to
  function quarry(R, s) {
    let b = null, bd = 1e9; if (s.cop || R.camp) return null; for (const o of R.hunted) { if (o === s || o.dead || o.shield > 0 || o.hid >= 1 /* (K11-A) off the map */ || GS.area(R, o) > GS.reach(R, s)) continue; const d = hyp(o.x - s.x, o.y - s.y); if (d < bd) { bd = d; b = o; } } return b || (R.chase.includes(s) && s !== front(R) ? front(R) : null); // (K10-Z) nobody wanted: the ship in front
  }
  const sent = (R, s, o) => R.race && o === front(R) && R.chase.includes(s); // (K10-Z) is it one of the few that go after the ship in front?
  // a bot that keeps the law leaves ships alone that it may not pop (one that shot it first is its own fault). The bold ones and the Hunters do not care
  const decent = (R, s, o) => !!R.police && !s.cop && !o.cop && s.ai.style !== 'bold' && s.ai.goal !== 'hunt' && GS.isCrime(R, s, o);
  function popRock(R, r) {
    const k = r.last != null && R.t - r.lastT < 6 ? R.byId[r.last] : null;
    let xp = 0; if (k) { xp = gain(R, k, Math.round(GS.ROCKS[r.k].xp * (GS.CLS[k.cls].ore || 1))); if (k === R.you) { R.stats.rocks++; if (r.k === 'comet') R.stats.comets++; } } // (K10-X) ore: a Prospector gets more out of a rock
    R.events.push({ k: 'rock', rk: r.k, x: r.x, y: r.y, by: k ? k.id : null, xp });
    // (K8-M) a popped Comet Core breaks into Star Gems and Ore Blocks, flying out from where it was (in a round; the Campaign has its own rocks)
    if (r.k === 'comet' && k && !R.camp) for (const [rk, n] of GS.COMET.bits) for (let i = 0; i < n; i++) { const a = R.rnd() * TAU, b = addRock(R, rk, {}); b.x = Math.max(20, Math.min(R.A.w - 20, r.x + Math.cos(a) * 14)); b.y = Math.max(20, Math.min(R.A.h - 20, r.y + Math.sin(a) * 14)); b.vx = Math.cos(a) * 30; b.vy = Math.sin(a) * 30; }
  }

  /* ---------- guns and drones ---------- */
  // one shot from gun g of ship s. o: { dmg, spd: x the gun's; life: seconds; r: its size; slow: (K10-T) seconds it slows the ship it hits }
  function bolt(R, s, g, x, y, a, o) {
    const sp = GS.shotSpeed(s) * g.spd * (o && o.spd || 1), k = g.dmg * (o && o.dmg || 1), hp = GS.shotHp(s) * k;
    const q = { n: R.nextShot = (R.nextShot | 0) + 1, t0: R.t, /* (K10-P) its number, and when it was fired */ own: s.id, team: s.team, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, dmg: GS.shotDmg(s) * k, hp, max: hp, life: o && o.life || GS.shotLife(s), r: o && o.r || g.r, mine: GS.CLS[s.cls].mine || 1, pierce: GS.pierce(s), cop: s.cop || 0, o: R.out > 0 ? GS.area(R, s) : 0 /* (K10-S) fired from past the border (K10-V: the area) */ }; // mine: (K8-D) x damage to rocks; pierce: (K8-I)
    if (o && o.slow) q.slow = o.slow; R.shots.push(q); return q;
  }

  /* ---------- (K10-T) right click ---------- */
  // the ships s may hurt, up to r px from it (edge to edge)
  function foesNear(R, s, r, all) { return R.ships.filter((o) => o !== s && !o.dead && !truce(s, o) && !(R.camp && o.team === s.team) && (all || !shut(R, s, o)) && hyp(o.x - s.x, o.y - s.y) - GS.CLS[o.cls].r < r); }
  const shove = (s, o, v) => { const dx = o.x - s.x, dy = o.y - s.y, d = hyp(dx, dy) || 1; o.vx += dx / d * v; o.vy += dy / d * v; };
  // (K11-L) where a jump to the aim ends (Shadow Step, Meteor Drop): no further than reach, inside the world it may fly in and in its own area.
  // behind: a ship right at that spot? Then just behind it, on its far side
  function landing(R, s, reach, behind) {
    const C = GS.CLS[s.cls], e = edge(R, s), ax = s.aimX != null ? s.aimX : s.x + Math.cos(s.a) * reach, ay = s.aimY != null ? s.aimY : s.y + Math.sin(s.a) * reach;
    let dx = ax - s.x, dy = ay - s.y, d = hyp(dx, dy) || 1; if (d > reach) { dx *= reach / d; dy *= reach / d; d = reach; }
    let x = s.x + dx, y = s.y + dy;
    if (behind) for (const o of R.ships) if (o !== s && !o.dead && !truce(s, o) && hyp(o.x - x, o.y - y) < GS.CLS[o.cls].r + 14) { x = o.x + dx / d * (GS.CLS[o.cls].r + C.r + 8); y = o.y + dy / d * (GS.CLS[o.cls].r + C.r + 8); break; }
    x = cl(x, C.r - e, R.A.w - C.r + e); y = cl(y, C.r - e, R.A.h - C.r + e);
    const z = R.out > 0 ? GS.area(R, s) : 0; for (let i = 0; i < 10 && z && GS.area(R, { x, y }) !== z; i++) { x = (x + s.x) / 2; y = (y + s.y) / 2; } // (never into another area)
    if (z && GS.area(R, { x, y }) !== z) { x = s.x; y = s.y; }
    return { x, y };
  }
  // (K11-L) a ship that jumps away gets out of any claw that holds it
  function free(R, s) { const H = holder(R, s); if (H) letGo(R, H, false); }
  // (K11-L) Snap: each of its mines flies at the nearest ship in reach of it. look: only say whether one has a ship in reach
  function snapAll(R, s, look) {
    const K = GS.ALT.snap; let any = false;
    for (const q of R.shots) {
      if (!q.trap || q.own !== s.id || q.hp <= 0 || q.life <= 0) continue; let o = null, od = K.reach;
      for (const p of R.ships) { if (p === s || p.dead || p.up || p.shield > 0 || truce(s, p) || (R.camp && p.team === s.team) || (q.o && GS.area(R, p) < q.o) || hides(s, p)) continue; const d = hyp(p.x - q.x, p.y - q.y) - GS.CLS[p.cls].r; if (d < od) { od = d; o = p; } }
      if (!o) continue; any = true; if (look) return true; q.snap = o.id; q.snapT = K.wait;
    }
    return any;
  }
  // a click: true when something happened. (The held ones work in altStep.)
  GS.useAlt = function (R, s) {
    const C = GS.CLS[s.cls], id = C.alt, K = GS.ALT[id]; if (!K || s.dead || K.how === 'hold') return false;
    if (K.how === 'toggle') return GS.split(R, s, !s.split);
    if (id === 'reel' && s.hook) { if (!s.hook.on) return false; letGo(R, s, true); return true; } // (K10-U) a second click lets go (K11-C: throws it)
    if (id === 'blast' && s.fs) { flakPop(R, s); return true; } // (K11-C) a second click: the shell bursts now
    if (s.abT > 0) return false;
    if (id === 'reel') { // (K10-U) (its rest starts when it lets go)
      const ca = Math.cos(s.a), sa = Math.sin(s.a); s.hook = { x: s.x + ca * C.r, y: s.y + sa * C.r, vx: ca * K.v + s.vx, vy: sa * K.v + s.vy, left: altN(s, 'reach') / K.v, on: null, in: false, t: 0 };
      R.events.push({ k: 'alt', id: s.id, alt: id, x: s.x, y: s.y, a: s.a }); return true;
    }
    if (id === 'bang' && !R.shots.some((q) => q.trap && q.own === s.id && q.hp > 0)) return false; // (K11-A) no mines out; no moon on the chain
    if (id === 'moon' && !(s.mn && !s.mn.out && s.mn.g >= 1)) return false;
    if ((id === 'snap' && !snapAll(R, s, true)) || (id === 'lance' && !R.drones.some((d) => d.own === s.id && d.hp > 0)) || (id === 'meteor' && s.up)) return false; // (K11-L) no mine near a ship; no drones; in the air
    s.abT = GS.altRest(s); const g = C.guns[0], say = (o) => R.events.push(Object.assign({ k: 'alt', id: s.id, alt: id, x: s.x, y: s.y, a: s.a }, o));
    const gun = (a, side, o) => { const ca = Math.cos(a), sa = Math.sin(a), n = C.r + 4; bolt(R, s, g, s.x + ca * n - sa * side, s.y + sa * n + ca * side, a, o); s.shotT = R.t; };
    if (id === 'dash') { const still = Math.abs(s.mx) + Math.abs(s.my) < 0.1, a = still ? s.a : Math.atan2(s.my, s.mx); s.dashT = K.time; s.vx = Math.cos(a) * K.v; s.vy = Math.sin(a) * K.v; say({ a }); }
    else if (id === 'over' || id === 'shell') { s.abOn = altN(s, 'time'); say(); }
    // (K11-A) every mine goes off; it hides and a fake ship flies on; the moon flies off to the aim
    else if (id === 'bang') { const r = altN(s, 'r'), dm = altN(s, 'dmg'); for (const q of R.shots) if (q.trap && q.own === s.id && q.hp > 0) boom(R, q, r, dm); say(); }
    else if (id === 'decoy') { const v = hyp(s.vx, s.vy), a = v > 20 ? Math.atan2(s.vy, s.vx) : s.a, u = Math.max(v, GS.moveSpeed(s) * 0.8); s.abOn = altN(s, 'time'); s.hid = 1; s.fake = { x: s.x, y: s.y, vx: Math.cos(a) * u, vy: Math.sin(a) * u, a: s.a, t: s.abOn, n: K.n }; say(); }
    else if (id === 'moon') { const M = s.mn, p = moonAt(s), a = s.aimX != null && hyp(s.aimX - p.x, s.aimY - p.y) > 12 ? Math.atan2(s.aimY - p.y, s.aimX - p.x) : s.a; M.out = { x: p.x, y: p.y, vx: Math.cos(a) * K.v + s.vx * 0.4, vy: Math.sin(a) * K.v + s.vy * 0.4, t: altN(s, 'time') }; M.hit = {}; say({ x: p.x, y: p.y, a }); }
    else if (id === 'blast') { // (K11-C) the shell flies to the aim (flings)
      const ca = Math.cos(s.a), sa = Math.sin(s.a), d = s.aimX != null ? cl(hyp(s.aimX - s.x, s.aimY - s.y), 30, K.reach) : K.reach;
      s.fs = { x: s.x + ca * (C.r + 3), y: s.y + sa * (C.r + 3), vx: ca * K.v + s.vx * 0.5, vy: sa * K.v + s.vy * 0.5, t: d / K.v, a: s.a }; s.vx -= ca * 40; s.vy -= sa * 40; say();
    } else if (id === 'side') { s.abOn = s.dashT = altN(s, 'time'); s.runT = 0; s.vx = Math.cos(s.a) * K.v; s.vy = Math.sin(s.a) * K.v; say(); } // (K11-C) Strafing Run (altStep fires)
    else if (id === 'frost') { gun(s.a, 0, { dmg: K.dmg, r: 3, slow: altN(s, 'slow') }); say(); }
    // (K11-L) the level 150 ships
    else if (id === 'flakwall') { s.fw = []; for (let i = 0; i < K.n4; i++) { const a = s.a + PI / 4 + i * PI / 2, ca = Math.cos(a), sa = Math.sin(a); s.fw.push({ x: s.x + ca * (C.r + 3), y: s.y + sa * (C.r + 3), vx: ca * K.v + s.vx, vy: sa * K.v + s.vy, t: K.reach / K.v, a }); } say(); }
    else if (id === 'ghosts' || id === 'saw') { s.abOn = altN(s, 'time'); say(); }
    else if (id === 'shadow') { const p = landing(R, s, K.reach, true), x0 = s.x, y0 = s.y; free(R, s); s.x = p.x; s.y = p.y; s.vx *= 0.3; s.vy *= 0.3; s.hist = []; s.abOn = altN(s, 'time'); s.hid = 1; s.fake = null; say({ x0, y0, x: s.x, y: s.y }); }
    else if (id === 'lance') { const a = s.aimX != null && hyp(s.aimX - s.x, s.aimY - s.y) > 8 ? Math.atan2(s.aimY - s.y, s.aimX - s.x) : s.a; s.ln = { t: K.form + altN(s, 'time'), a, go: 0, f: K.form }; say({ a }); }
    else if (id === 'snap') { snapAll(R, s, false); say(); }
    else if (id === 'meteor') { const p = landing(R, s, K.reach, false); free(R, s); s.up = { t: K.time, T: K.time, x0: s.x, y0: s.y, x1: p.x, y1: p.y }; s.dashT = K.time; s.vx = (p.x - s.x) / K.time; s.vy = (p.y - s.y) / K.time; say({ x1: p.x, y1: p.y }); }
    else if (id === 'quake') { const dm = GS.shotDmg(s) * altN(s, 'dmg') * (C.mine || 1), kr = altN(s, 'r'); for (const r of R.rocks) if (r.hp > 0 && !shut(R, s, r) && hyp(r.x - s.x, r.y - s.y) - r.r < kr) { shove(s, r, 40); hurt(R, r, dm, s.id, 'shot'); } say({ r: kr }); }
    return true;
  };
  // once a step: it gets ready again, and what a held right click does
  function altStep(R, s, dt) {
    const C = GS.CLS[s.cls], id = C.alt, K = GS.ALT[id]; if (s.slowT > 0) s.slowT -= dt; if (s.freeT > 0) s.freeT -= dt;
    if (!K) return;
    if (s.abT > 0 && (s.abT -= dt) <= 0) { s.abT = 0; R.events.push({ k: 'altReady', id: s.id }); } if (s.abOn > 0) s.abOn = Math.max(0, s.abOn - dt);
    if (id === 'side' && s.abOn > 0) { // (K11-C) Strafing Run: it keeps rushing the way it aims, and both sides fire
      const v = Math.max(K.v, GS.moveSpeed(s)); s.dashT = Math.max(s.dashT, 0.02); s.vx = Math.cos(s.a) * v; s.vy = Math.sin(s.a) * v;
      if ((s.runT -= dt) <= 0) { s.runT += K.every; const g = C.guns[0], n = C.r + 2; for (const d of [-1, 1]) { const a = s.a + d * PI / 2, j = (R.rnd() - 0.5) * 8; bolt(R, s, g, s.x + Math.cos(a) * n - Math.sin(a) * j, s.y + Math.sin(a) * n + Math.cos(a) * j, a + (R.rnd() - 0.5) * 0.12, { dmg: altN(s, 'dmg') }); } s.shotT = R.t; R.events.push({ k: 'shot', id: s.id, x: s.x, y: s.y, a: s.a, big: false }); }
    }
    if (id === 'sunburst') { // (K11-L) hold to gather the beam, let go: one blast down it
      if (s.alt && s.fire) { const was = s.ch; s.ch = Math.min(1, s.ch + dt / K.time); if (s.ch >= 1 && was < 1) R.events.push({ k: 'altFull', id: s.id }); }
      else if (s.ch > 0) { if (s.ch >= K.min) sunburst(R, s); s.ch = 0; }
    } else if (id === 'lance' && s.ln) { const L = s.ln; L.t -= dt; if ((L.f -= dt) <= 0) L.go += K.v * dt; if (L.t <= 0) s.ln = null; }
    else if (id === 'meteor' && s.up) { const U = s.up; U.t -= dt; s.dashT = Math.max(s.dashT, 0.02); s.vx = (U.x1 - U.x0) / U.T; s.vy = (U.y1 - U.y0) / U.T; if (U.t <= 0) land(R, s); }
    if (id === 'charge') {
      const g = C.guns[0], rel = GS.reload(s) * g.rate;
      if (s.alt && (s.ch > 0 || s.gt[0] <= 0)) { const was = s.ch; s.ch = Math.min(1, s.ch + dt / (rel * altN(s, 'time'))); if (s.ch >= 1 && was < 1) R.events.push({ k: 'altFull', id: s.id }); }
      else if (s.ch > 0) {
        if (s.ch >= K.min) { const ca = Math.cos(s.a), sa = Math.sin(s.a); bolt(R, s, g, s.x + ca * g.len, s.y + sa * g.len, s.a, { dmg: 1 + (altN(s, 'dmg') - 1) * s.ch, spd: 1 + (K.spd - 1) * s.ch, r: s.ch >= 1 ? 4 : 3 }); s.gt[0] = rel; s.shotT = R.t; s.vx -= ca * B.recoil * 5 * s.ch; s.vy -= sa * B.recoil * 5 * s.ch; R.events.push({ k: 'alt', id: s.id, alt: id, x: s.x + ca * g.len, y: s.y + sa * g.len, a: s.a, full: s.ch >= 1 }); }
        s.ch = 0;
      }
    } else if (id === 'nova') {
      if (s.alt) { if (s.abT <= 0) { const was = s.ch; s.ch = Math.min(1, s.ch + dt / K.time); if (s.ch >= 1 && was < 1) R.events.push({ k: 'altFull', id: s.id }); } }
      else if (s.ch > 0) {
        if (s.ch >= 1) {
          s.abT = GS.altRest(s); const dm = GS.bodyDmg(s) * altN(s, 'dmg'), kr = altN(s, 'r'); for (const o of foesNear(R, s, kr)) { bare(R, s.id); if (!(o.shield > 0)) shove(s, o, K.push); hurt(R, o, dm, s.id, 'ram'); }
          for (const r of R.rocks) if (r.hp > 0 && !shut(R, s, r) && hyp(r.x - s.x, r.y - s.y) - r.r < kr) { shove(s, r, 60); hurt(R, r, dm, s.id, 'ram'); }
          for (const d of R.drones) if (d.own !== s.id && d.hp > 0 && !(R.camp && d.team === s.team) && hyp(d.x - s.x, d.y - s.y) < kr) d.hp -= dm;
          R.events.push({ k: 'alt', id: s.id, alt: id, x: s.x, y: s.y, a: s.a, r: kr });
        }
        s.ch = 0;
      }
    }
  }
  // (K11-L) Sunburst: everything in a line down the beam takes its burn for a moment, more the hotter it was (then it is cold)
  function sunburst(R, s) {
    const C = GS.CLS[s.cls], K = GS.ALT.sunburst, L = C.r + GS.beamLen(s), w = K.w, ca = Math.cos(s.a), sa = Math.sin(s.a), h = s.bm ? Math.max(...s.bm.map((b) => b.h)) : 0;
    const dm = GS.beamDps(s) * altN(s, 'dmg') * s.ch * (1 + (C.beam.hot - 1) * h * Math.min(1, altN(s, 'heat'))), on = (o, r) => { const x = o.x - s.x, y = o.y - s.y, p = x * ca + y * sa; return p > 0 && p < L + r && Math.abs(x * sa - y * ca) < w + r; };
    for (const o of R.ships) { if (o === s || o.dead || truce(s, o) || (R.camp && o.team === s.team) || shut(R, s, o) || !on(o, GS.CLS[o.cls].r)) continue; bare(R, s.id); if (o.shield > 0) continue; hurt(R, o, dm, s.id, 'shot'); }
    for (const o of R.rocks) if (o.hp > 0 && !shut(R, s, o) && on(o, o.r)) hurt(R, o, dm * (C.mine || 1), s.id, 'shot');
    for (const d of R.drones) if (d.hp > 0 && d.own !== s.id && !(R.camp && d.team === s.team) && on(d, GS.DRONE.r)) d.hp -= dm;
    if (s.bm) for (const b of s.bm) b.h = 0; s.shotT = R.t;
    R.events.push({ k: 'alt', id: s.id, alt: 'sunburst', x: s.x, y: s.y, a: s.a, len: L, w, f: s.ch });
  }
  // (K11-L) Meteor Drop: it comes down, and all near it are hurt and shoved
  function land(R, s) {
    const K = GS.ALT.meteor, kr = altN(s, 'r'), dm = GS.bodyDmg(s) * altN(s, 'dmg'); s.up = null; s.dashT = 0; s.vx *= 0.2; s.vy *= 0.2;
    for (const o of foesNear(R, s, kr)) { bare(R, s.id); if (o.shield > 0) continue; shove(s, o, K.push); hurt(R, o, dm, s.id, 'ram'); }
    for (const r of R.rocks) if (r.hp > 0 && !shut(R, s, r) && hyp(r.x - s.x, r.y - s.y) - r.r < kr) { shove(s, r, 80); hurt(R, r, dm, s.id, 'ram'); }
    for (const d of R.drones) if (d.own !== s.id && d.hp > 0 && !(R.camp && d.team === s.team) && hyp(d.x - s.x, d.y - s.y) < kr) d.hp -= dm;
    R.events.push({ k: 'alt', id: s.id, alt: 'meteor', land: true, x: s.x, y: s.y, r: kr });
  }
  // (K11-L) once a step: a level 150 ship's own trick that is not its right click (side cannons, fire trail, laser strings)
  function t3Step(R, s, dt) {
    const C = GS.CLS[s.cls]; if (!C.t3) return;
    const foe = (o) => o !== s && !o.dead && !o.up && !truce(s, o) && !(R.camp && o.team === s.team) && !shut(R, s, o);
    if (C.broad) { // side cannons: only at a ship you are fighting (you hit it, it hit you, it has a bounty), so they never make you a criminal
      const K = C.broad, g = C.guns[0]; s.sg = s.sg || [0, 0];
      [-1, 1].forEach((d, i) => {
        if ((s.sg[i] -= dt) > 0) return; s.sg[i] = 0.1; const side = s.a + d * PI / 2; let best = null, bd = K.reach;
        for (const o of R.ships) {
          if (!foe(o) || hides(s, o) || o.shield > 0) continue; const x = o.x - s.x, y = o.y - s.y, l = hyp(x, y) - GS.CLS[o.cls].r; if (l > bd || Math.abs(wrap(Math.atan2(y, x) - side)) > K.arc) continue;
          if (R.police && !R.camp && !(o.last === s.id && R.t - o.lastT < 8) && !mayPop(R, s, o) && !(s.last === o.id && R.t - s.lastT < 10) && !GS.hasBounty(o) && !(s.cop && s.cop === o.id)) continue;
          bd = l; best = o;
        }
        if (!best) return; s.sg[i] = K.every * GS.reload(s); const a = Math.atan2(best.y - s.y, best.x - s.x), n = C.r + 2, x = s.x + Math.cos(side) * n, y = s.y + Math.sin(side) * n;
        bolt(R, s, g, x, y, a, { dmg: K.dmg / g.dmg }); if (R.rnd() < GS.barrage(s)) bolt(R, s, g, x, y, a + GS.BASE.barrageA, { dmg: K.dmg / g.dmg });
        s.shotT = R.t; R.events.push({ k: 'shot', id: s.id, x, y, a, big: false, side: true });
      });
    }
    if (C.trail) { // a fire trail while it boosts
      const K = C.trail, T = s.tr || (s.tr = []); while (T.length && R.t - T[0].t > K.life) T.shift();
      if (s.boosting && !s.up && (s.trT -= dt) <= 0) { s.trT = K.gap; T.push({ x: s.x - Math.cos(s.a) * C.r, y: s.y - Math.sin(s.a) * C.r, t: R.t }); if (T.length > 60) T.shift(); }
      if (T.length) { const dm = GS.bodyDmg(s) * K.dps * dt; for (const o of R.ships) { if (!foe(o)) continue; const rr = GS.CLS[o.cls].r + K.r; if (T.some((p) => Math.abs(p.x - o.x) < rr && Math.abs(p.y - o.y) < rr && hyp(p.x - o.x, p.y - o.y) < rr)) { bare(R, s.id); if (!(o.shield > 0)) hurt(R, o, dm, s.id, 'ram'); } } }
    }
    if (C.web) { // laser strings between its mines
      const K = C.web, len = K.len + K.lenPer * GS.magnet(s), M = R.shots.filter((q) => q.trap && q.own === s.id && q.hp > 0 && q.life > 0 && R.t - q.t0 > C.mines.arm), W = []; s.web = W;
      for (let i = 0; i < M.length; i++) for (let j = i + 1; j < M.length; j++) if (hyp(M[i].x - M[j].x, M[i].y - M[j].y) < len) W.push([M[i].x, M[i].y, M[j].x, M[j].y]);
      if (W.length) { const dm = GS.shotDmg(s) * C.guns[0].dmg * K.dps * dt;
        for (const o of R.ships) { if (!foe(o) || o.shield > 0) continue; const rr = GS.CLS[o.cls].r + 1;
          if (W.some(([x1, y1, x2, y2]) => { const vx = x2 - x1, vy = y2 - y1, u = cl(((o.x - x1) * vx + (o.y - y1) * vy) / (vx * vx + vy * vy || 1), 0, 1); return hyp(x1 + vx * u - o.x, y1 + vy * u - o.y) < rr; })) { bare(R, s.id); hurt(R, o, dm, s.id, 'shot'); o.slowT = Math.max(o.slowT || 0, K.slow); } } }
    }
  }
  // how fast it flies because of a right click (its own, or a Frost Shot it got)
  const altMove = (s) => { const id = GS.CLS[s.cls].alt; return (s.slowT > 0 ? GS.ALT.frost.x : 1) * (id === 'scope' && s.alt ? altN(s, 'move') : s.alt && GS.ALT[id].ram ? altN(s, 'x') || 1 : id === 'shell' && s.abOn > 0 ? GS.ALT.shell.move : 1); };
  // when a bot uses its own. The better the pilot, the more often it thinks of it. It goes by what it is doing, never by your keys
  function botAlt(R, s) {
    const C = GS.CLS[s.cls], id = C.alt, K = GS.ALT[id], ai = s.ai; if (!K || (C.foe && !GS.smart(R, s))) return; // (a drone boss splits only where it did before: with the smart pilots)
    const o = ai.foe != null && ai.mode !== 'farm' ? R.byId[ai.foe] : null, d = o && !o.dead && !hides(s, o) ? hyp(spot(o).x - s.x, spot(o).y - s.y) : 1e9, hot = ai.mode === 'fight' && s.fire && d < 1e9;
    const keen = mix(s.id, Math.floor(R.t * 2)) < 0.04 + 0.8 * ai.sk * ai.sk, can = keen && !(s.shield > 0);
    if (K.how === 'toggle') {
      if (R.t <= (ai.splitT || 0)) return; let on;
      if (id === 'mirror') { on = false; if (s.aimX != null && s.fire) { const ax = s.aimX - s.x, ay = s.aimY - s.y, al = hyp(ax, ay) || 1; for (const q of R.ships) { if (q === s || q.dead || truce(s, q)) continue; const x = q.x - s.x, y = q.y - s.y, l = hyp(x, y) || 1; if (l < 130 && (x * ax + y * ay) / l / al < -0.6) { on = true; break; } } } }
      else { on = ai.mode === 'flee'; if (!on) for (const q of R.ships) if (q !== s && !q.dead && !truce(s, q) && hyp(q.x - s.x, q.y - s.y) < 70) { on = true; break; } }
      if (on !== s.split && (!on || keen || id === 'split')) { GS.split(R, s, on); ai.splitT = R.t + 3; } return;
    }
    if (K.how === 'hold') {
      if (id === 'charge') s.alt = s.ch > 0 ? hot ? s.ch < 1 || Math.abs(wrap(Math.atan2(s.aimY - s.y, s.aimX - s.x) - s.a)) > 0.12 : false : can && hot && d > 80;
      else if (id === 'scope') s.alt = hot && d > 100 && (s.alt || can);
      else if (id === 'prism') { // (K10-U) when there is another ship beside the one it burns
        s.alt = hot && (s.alt || can) && R.ships.some((q) => { if (q === s || q === o || q.dead || truce(s, q) || (R.camp && q.team === s.team)) return false; const w = Math.abs(wrap(Math.atan2(q.y - s.y, q.x - s.x) - s.a)); return w > 0.2 && w < K.spread + 0.2 && hyp(q.x - s.x, q.y - s.y) < GS.range(s); });
      } else if (id === 'fwd') s.alt = hot && d < 160 && (s.alt || can);
      else if (id === 'sunburst') s.alt = s.ch > 0 ? hot && s.ch < 1 : can && hot && d < GS.beamLen(s); // (K11-L) gather, then let go
      else if (id === 'nova') s.alt = s.ch > 0 ? ai.mode === 'fight' && !(s.ch >= 1 && d < altN(s, 'r') * 0.8) : can && ai.mode === 'fight' && s.abT <= 0 && d < 170;
      return;
    }
    // (K10-U) a bot throws its hook at a ship it is lined up with, and lets go of a rock it got by mistake
    if (id === 'reel') { if (s.hook) { if (s.hook.in && s.hook.on.hull == null && keen) GS.useAlt(R, s); } else if (can && o && ai.mode === 'fight' && s.abT <= 0 && d > 34 && d < altN(s, 'reach') * 0.9 && !(o.freeT > 0 || o.shield > 0) && Math.abs(wrap(Math.atan2(s.aimY - s.y, s.aimX - s.x) - s.a)) < 0.12) GS.useAlt(R, s); return; }
    if (s.abT > 0 || !keen) return;
    // (K11-A) the mines go off when one of them is close enough to a ship; the moon flies at a ship past the end of the chain
    if (id === 'bang') { const kr = (C.mines || GS.CLS.mineMoth.mines).r * altN(s, 'r') * 0.8; if (R.shots.some((q) => q.trap && q.own === s.id && q.hp > 0 && R.ships.some((p) => p !== s && !p.dead && !(p.shield > 0) && !truce(s, p) && !hides(s, p) && !(R.camp && p.team === s.team) && hyp(p.x - q.x, p.y - q.y) - GS.CLS[p.cls].r < kr))) GS.useAlt(R, s); return; }
    if (id === 'moon') { if (can && o && ai.mode === 'fight' && d > GS.moonLen(s) + 10 && d < 190) GS.useAlt(R, s); return; }
    if (id === 'snap') { if (snapAll(R, s, true)) GS.useAlt(R, s); return; } // (K11-L)
    // (K10-X) in a round they look around them for a rock close enough for Rock Quake (K11-C: Broadside is a Strafing Run now: see below)
    if (GS.CLS[s.cls].round && id === 'quake') { if (ai.mode === 'farm' && R.rocks.some((r) => r.hp > 0 && !shut(R, s, r) && hyp(r.x - s.x, r.y - s.y) - r.r < altN(s, 'r') - 6)) GS.useAlt(R, s); return; }
    const hurtNow = s.calm < 0.6 && s.last != null, off = Math.abs(Math.sin((o ? Math.atan2(o.y - s.y, o.x - s.x) : 0) - s.a));
    if (id === 'decoy' ? hurtNow && s.hull < GS.maxHull(s) * 0.7 : id === 'dash' ? hurtNow && (ai.mode === 'flee' || ai.mode === 'fight') : id === 'shell' ? hurtNow && s.hull < GS.maxHull(s) * 0.6 : id === 'quake' ? ai.mode === 'farm' && ai.rock && ai.rock.hp > 0 && hyp(ai.rock.x - s.x, ai.rock.y - s.y) < 50
      : can && hot && (id === 'over' ? d < GS.range(s) * 0.8 : id === 'blast' ? d > 30 && d < 160 : id === 'side' ? d < 150 : id === 'flakwall' ? d < 90 : id === 'ghosts' ? d < GS.range(s) * 0.8 : id === 'shadow' ? d > 70 && d < GS.ALT.shadow.reach : id === 'lance' ? d < 190 : id === 'meteor' ? d > 50 && d < GS.ALT.meteor.reach : id === 'saw' ? d < GS.moonLen(s) + 30 : id === 'frost' && d < GS.range(s) * 0.8)) GS.useAlt(R, s);
  }
  /* ---------- (K10-U) the Sun Lens's beam ---------- */
  // what a beam from s at angle a meets first: { t: what (or null), d: how far it goes }. It goes past ships a shot goes past.
  function ray(R, s, a, len, w, skip) {
    const ca = Math.cos(a), sa = Math.sin(a), out = R.out > 0 ? GS.area(R, s) : 0; let t = null, d = len;
    if (out) for (let k = 0; k <= len; k += 4) if (GS.area(R, { x: s.x + ca * k, y: s.y + sa * k }) < out) { d = k; break; } // (like a shot, it ends at the border)
    const look = (o, r) => { const x = o.x - s.x, y = o.y - s.y, p = x * ca + y * sa, q = x * sa - y * ca, rr = r + w; if (p <= 0 || p - rr > d || q >= rr || q <= -rr) return; const at = Math.max(0, p - Math.sqrt(rr * rr - q * q)); if (at < d && !(out && GS.area(R, o) < out) && !(skip && skip.includes(o))) { d = at; t = o; } };
    for (const o of R.ships) if (o !== s && !o.dead && !o.up && !truce(s, o) && !(R.camp && o.team === s.team)) look(o, GS.CLS[o.cls].r);
    for (const r of R.rocks) if (r.hp > 0) look(r, r.r);
    for (const q of R.drones) if (q.hp > 0 && q.own !== s.id && !(R.camp && q.team === s.team)) look(q, GS.DRONE.r);
    return { t, d };
  }
  // s.bm: its three beams (the side ones only with Prism): lit, a: where it points, d: how far it goes, on: the id of what it heats, h: how hot (0 to 1)
  function beams(R, dt) {
    for (const s of R.ships) {
      const K = GS.CLS[s.cls].beam; if (!K || s.dead) continue;
      const P = GS.ALT.prism, n = !s.fire ? 0 : s.alt && GS.CLS[s.cls].alt === 'prism' ? P.n : 1, w = GS.CLS[s.cls].r, up = dt / GS.heatTime(s), down = dt / K.cool, got = [];
      if (!s.bm) s.bm = [0, -1, 1].map((i) => ({ i, lit: false, a: s.a, d: 0, on: 0, h: 0, hit: false }));
      if (n) s.shotT = R.t; // (it gives you away, like a shot)
      s.bm.forEach((b, i) => {
        b.lit = i < n; b.a = wrap(s.a + b.i * P.spread); b.hit = false; const was = b.h; b.h = Math.max(0, b.h - down); if (!b.lit) return;
        const q = ray(R, s, b.a, w + GS.beamLen(s), K.r), o = q.t; b.d = q.d; if (!o) return; b.hit = true;
        if (got.includes(o)) return; got.push(o); // (two beams on one thing burn like one)
        if (o.hull != null) { bare(R, s.id); if (o.shield > 0) return; }
        if (b.on === o.id) b.h = Math.min(1, was + up); else if (b.h <= 0 || K.keep) b.on = o.id; // (K11-L) keep: the heat goes with it to the next one
        const burn = (o, f) => { const ship = o.hull != null, drone = !ship && o.own != null, dm = GS.beamDps(s) * (n > 1 ? altN(s, 'dmg') : 1) * (b.on === o.id || K.keep ? 1 + (K.hot - 1) * b.h : 1) * f * dt;
          if (drone) { const m = R.byId[o.own]; o.hp -= dm * (o.g && m && GS.CLS[m.cls].alt === 'defend' ? altN(m, 'x') : 1); } else hurt(R, o, dm * (ship ? 1 : GS.CLS[s.cls].mine || 1), s.id, 'shot'); };
        burn(o, 1);
        if (K.thru) { const seen = [o]; for (let k = 1; k <= K.thru; k++) { const q2 = ray(R, s, b.a, w + GS.beamLen(s), K.r, seen), o2 = q2.t; b.d = q2.d; if (!o2) { b.d = w + GS.beamLen(s); break; } seen.push(o2); if (o2.hull != null) { bare(R, s.id); if (o2.shield > 0) break; } if (!got.includes(o2)) { got.push(o2); burn(o2, Math.pow(K.thruX, k)); } } } // (K11-L) on through, into the ones behind
      });
    }
  }
  /* ---------- (K10-U) the Tow Hook's hook ---------- */
  const holder = (R, o) => R.ships.find((q) => q.hook && q.hook.on === o); // who has it
  // it lets go: a ship always flies off in front (so it gets a chance), a rock only when you clicked (toss)
  // (K11-C) a click THROWS it: faster, and for a while it smashes what it meets for you (o.tw; see flings). A thrown ship can be hooked again.
  function letGo(R, s, toss) {
    const H = s.hook, o = H.on, K = GS.ALT.reel; s.hook = null; s.abT = GS.altRest(s);
    if (o && o.hull != null && !toss) o.freeT = K.free; if (o && (toss || o.hull != null)) { const v = toss ? K.throw : K.toss; o.vx = s.vx + Math.cos(s.a) * v; o.vy = s.vy + Math.sin(s.a) * v; }
    if (o && toss) { o.tw = { by: s.id, t: K.fly, hit: {} }; if (o.hull != null) o.dashT = K.stun; } // (a thrown ship can't steer for a moment)
    R.events.push({ k: 'hookOff', id: s.id, of: o && o.hull != null ? o.id : 0, x: o ? o.x : H.x, y: o ? o.y : H.y, miss: !o });
  }
  function hooks(R, dt) {
    const K = GS.ALT.reel;
    for (const s of R.ships) {
      const H = s.hook; if (!H) continue; const C = GS.CLS[s.cls]; if (s.dead) { if (H.on && H.on.hull != null) H.on.freeT = K.free; s.hook = null; continue; }
      if (!H.on) { // it flies, in short hops so it skips nothing
        const n = Math.ceil(hyp(H.vx, H.vy) * dt / 4); let o = null;
        for (let i = 0; i < n && !o; i++) {
          H.x += H.vx * dt / n; H.y += H.vy * dt / n;
          o = R.ships.find((q) => q !== s && !q.dead && !q.up && !truce(s, q) && !(R.camp && q.team === s.team) && !shut(R, s, q) && hyp(q.x - H.x, q.y - H.y) < GS.CLS[q.cls].r + K.r) || R.rocks.find((r) => r.hp > 0 && Math.abs(r.x - H.x) < 40 && !shut(R, s, r) && hyp(r.x - H.x, r.y - H.y) < r.r + K.r);
        }
        H.left -= dt;
        if (o) { // too big (a base or a boss), shielded, a comet, just got out, or someone has it: it slips off
          const D = GS.CLS[o.cls], ok = o.hull != null ? !(o.shield > 0 || o.freeT > 0 || D.fort || D.crown || holder(R, o)) : o.k !== 'comet' && !holder(R, o) && (!R.out || (o.o | 0) === GS.area(R, s));
          if (ok) { H.on = o; H.t = 0; if (o.hull != null) { bare(R, s.id); attack(R, s, o); } R.events.push({ k: 'hookOn', id: s.id, of: o.hull != null ? o.id : 0, x: o.x, y: o.y }); } else letGo(R, s);
        } else if (H.left <= 0) letGo(R, s);
        continue;
      }
      const o = H.on, ship = o.hull != null;
      if (ship ? o.dead || R.byId[o.id] !== o || o.dashT > 0 || o.shield > 0 || truce(s, o) || shut(R, s, o) : o.hp <= 0 || !R.rocks.includes(o) || (R.out > 0 && (o.o | 0) !== GS.area(R, s))) { letGo(R, s); continue; } // (a Dash gets you out)
      H.t += dt; const ro = ship ? GS.CLS[o.cls].r : o.r, far = C.r + ro + 3, x = s.x + Math.cos(s.a) * far, y = s.y + Math.sin(s.a) * far, dx = x - o.x, dy = y - o.y, d = hyp(dx, dy);
      const ms = GS.shipMass(s), v = H.in ? 480 : K.pull * cl(1.5 * ms / (ms + (ship ? GS.shipMass(o) : GS.rockMass(o))), 0.5, 1.2), go = Math.min(d, v * dt);
      if (d > 0) { o.x += dx / d * go; o.y += dy / d * go; }
      if (ship) { const r = ro - edge(R, o); o.x = cl(o.x, r, R.A.w - r); o.y = cl(o.y, r, R.A.h - r); }
      H.x = o.x; H.y = o.y;
      if (!H.in) { if (d - go < 3) { H.in = true; H.t = 0; R.events.push({ k: 'hookIn', id: s.id, of: ship ? o.id : 0, x: o.x, y: o.y }); } else if (H.t > K.max || d > altN(s, 'reach') * 1.8) { letGo(R, s); continue; } }
      if (!H.in) continue;
      o.vx = s.vx; o.vy = s.vy; if (d - go > 30 || H.t > GS.holdTime(s) * (ship ? 1 : K.rock)) { letGo(R, s); continue; }
      if (ship && (s.ai || s.grab)) { hurt(R, o, GS.bodyDmg(s) * altN(s, 'crush') * dt, s.id, 'ram'); if (o.dead) letGo(R, s); } // (K10-Z) it crushes while you hold Shoot (bots always do)
    }
  }
  /* ---------- (K11-A) mines, a moon and hiding: three of the level 40 ships ---------- */
  const between = (rnd, [a, b]) => a + rnd() * (b - a);
  // a mine (a shot with trap: true) goes off: all near it get its damage. rx, dx: x its size and its damage (Big Bang)
  function boom(R, q, rx, dx) {
    const K = GS.CLS.mineMoth.mines, r = K.r * rx, dm = q.dmg * dx, me = R.byId[q.own], far = (o) => q.o && GS.area(R, o) < q.o; q.hp = 0; q.life = 0;
    R.events.push({ k: 'boom', id: q.own, x: q.x, y: q.y, r });
    for (const o of R.ships) { if (o.dead || o.id === q.own || (me && truce(me, o)) || (R.camp && o.team === q.team) || far(o) || hyp(o.x - q.x, o.y - q.y) - GS.CLS[o.cls].r >= r) continue; bare(R, q.own); if (o.shield > 0) continue; shove(q, o, 70); hurt(R, o, dm, q.own, 'shot'); }
    for (const o of R.rocks) if (o.hp > 0 && !far(o) && hyp(o.x - q.x, o.y - q.y) - o.r < r) { shove(q, o, 30); hurt(R, o, dm * (q.mine || 1), q.own, 'shot'); }
    for (const d of R.drones) if (d.own !== q.own && d.hp > 0 && !(R.camp && d.team === q.team) && hyp(d.x - q.x, d.y - q.y) < r) d.hp -= dm;
  }
  // a mine's step: it slows down, waits, and (Magnet) creeps to the nearest ship. A lying one does not mind rocks; one just tossed goes off on them
  function trap(R, q, dt) {
    const me = R.byId[q.own]; if (q.hp <= 0) return; if (!me || me.dead) { q.life = 0; return; } const K = GS.CLS[me.cls].mines || GS.CLS.mineMoth.mines;
    if (q.snap) { // (K11-L) Snap: it flies at its ship and goes off there (or where it is, when time is up)
      const o = R.byId[q.snap], S = GS.ALT.snap, big = () => boom(R, q, GS.CLS[me.cls].alt === 'snap' ? altN(me, 'r') : 1, GS.CLS[me.cls].alt === 'snap' ? altN(me, 'dmg') : 1);
      if ((q.snapT -= dt) <= 0 || !o || o.dead || o.up) { big(); return; } const d = hyp(o.x - q.x, o.y - q.y) || 1; if (d < GS.CLS[o.cls].r + q.r + 3) { big(); return; }
      q.vx = (o.x - q.x) / d * S.v; q.vy = (o.y - q.y) / d * S.v; return;
    }
    const k = Math.exp(-K.drag * dt); q.vx *= k; q.vy *= k; if (R.t - q.t0 < K.arm) return;
    const pull = GS.CLS[me.cls].mines ? creep(me, 0) : 0; let o = null, od = pull;
    for (const p of R.ships) { if (p.dead || p.up || p === me || p.shield > 0 || truce(me, p) || (R.camp && p.team === q.team) || (q.o && GS.area(R, p) < q.o)) continue; const d = hyp(p.x - q.x, p.y - q.y) - GS.CLS[p.cls].r; if (d < q.r + 5) { boom(R, q, 1, 1); return; } if (d < od) { od = d; o = p; } }
    if (o) { const v = creep(me, 1), d = hyp(o.x - q.x, o.y - q.y) || 1, u = Math.min(1, 6 * dt); q.vx += ((o.x - q.x) / d * v - q.vx) * u; q.vy += ((o.y - q.y) / d * v - q.vy) * u; }
    if (R.t - q.t0 < 1.5) for (const r of R.rocks) if (r.hp > 0 && !(q.o && GS.area(R, r) < q.o) && hyp(r.x - q.x, r.y - q.y) < r.r + q.r) { boom(R, q, 1, 1); return; }
    for (const d of R.drones) if (d.own !== q.own && d.hp > 0 && !(R.camp && d.team === q.team) && hyp(d.x - q.x, d.y - q.y) < q.r + GS.DRONE.r + 2) { boom(R, q, 1, 1); return; }
  }
  // the moon of a Moon Jockey: th: where on its chain, w: how fast it goes round, g: how grown it is (0 to 1), out: it was let go, hit: when it last hit what
  const moonAt = GS.moonAt = (s, j) => { const M = s.mn, l = GS.moonLen(s), th = M.th + (j ? PI : 0); return M.out && !j ? M.out : { x: s.x + Math.cos(th) * l, y: s.y + Math.sin(th) * l }; }; // (K11-L) j: Twin Moons' second moon
  function moon(R, s, dt) {
    const K = GS.CLS[s.cls].moon; if (!K) return; const M = s.mn || (s.mn = { th: wrap(s.a + PI), w: 0, g: 1, dir: 1, out: null, hit: {} }), top = GS.moonTop(s); let f;
    if (M.out) {
      const O = M.out; O.x += O.vx * dt; O.y += O.vy * dt; O.t -= dt; f = altN(s, 'dmg');
      if (O.t <= 0) { R.events.push({ k: 'moonGone', id: s.id, x: O.x, y: O.y }); M.out = null; M.g = 0; M.w = 0; M.th = wrap(s.a + PI); return; }
    } else {
      M.g = Math.min(1, M.g + dt / K.grow);
      const saw = GS.CLS[s.cls].alt === 'saw' && s.abOn > 0; // (K11-L) Buzzsaw: they spin by themselves, faster
      if (s.fire || saw) { if (Math.abs(M.w) > 0.5) M.dir = M.w < 0 ? -1 : 1; M.w += (top * (saw ? GS.ALT.saw.spin : 1) * M.dir - M.w) * Math.min(1, K.up * (saw ? 3 : 1) * dt); } // (round and round, the way it was going)
      else { const a = s.aimX != null && hyp(s.aimX - s.x, s.aimY - s.y) > 4 ? Math.atan2(s.aimY - s.y, s.aimX - s.x) : s.a; M.w += (cl(wrap(a - M.th) * 4, -top, top) - M.w) * Math.min(1, 3 * dt); } // (K11-C) it points where you aim (it trailed behind); never faster than a full swing
      M.th = wrap(M.th + M.w * dt); f = Math.min(2, Math.abs(M.w) / K.w); if (M.g < 1 || f < 0.15) return;
    }
    for (let j = 0; j < (M.out ? 1 : K.n || 1); j++) {
    const p = moonAt(s, j), dm = moonHit(s) * f, r = K.r, fresh = (o) => !(R.t - M.hit[o.id] < (M.out ? 9 : K.rest)), kv = M.out ? 120 : 90;
    for (const o of R.ships) { if (o === s || o.dead || truce(s, o) || (R.camp && o.team === s.team) || shut(R, s, o) || !fresh(o) || hyp(o.x - p.x, o.y - p.y) >= r + GS.CLS[o.cls].r) continue; M.hit[o.id] = R.t; bare(R, s.id); R.events.push({ k: 'moonHit', id: s.id, x: o.x, y: o.y, f }); if (o.shield > 0) continue; shove(p, o, kv); hurt(R, o, dm, s.id, 'ram'); }
    for (const o of nearRocks(p.x, p.y)) if (o.hp > 0 && fresh(o) && !shut(R, s, o) && hyp(o.x - p.x, o.y - p.y) < r + o.r) { M.hit[o.id] = R.t; shove(p, o, 50); R.events.push({ k: 'moonHit', id: s.id, x: o.x, y: o.y, f }); hurt(R, o, dm, s.id, 'ram'); }
    for (const d of R.drones) if (d.hp > 0 && d.own !== s.id && !(R.camp && d.team === s.team) && hyp(d.x - p.x, d.y - p.y) < r + GS.DRONE.r) d.hp -= dm;
    }
  }
  // a Night Ray hides when it has not shot and was not hurt for a moment; its decoy flies on
  function cloak(R, s, dt) {
    const K = GS.CLS[s.cls].cloak; if (!K) return; const quiet = Math.min(s.shotT != null ? R.t - s.shotT : 99, K.hit ? 99 : s.calm), /* (K11-L) hit: a hit does not show it */ was = s.hid, e = edge(R, s) - 8;
    if (s.fake) { const F = s.fake; F.x = cl(F.x + F.vx * dt, -e, R.A.w + e); F.y = cl(F.y + F.vy * dt, -e, R.A.h + e); F.t -= dt; if (F.t <= 0 || F.n <= 0) { R.events.push({ k: 'fakeGone', id: s.id, x: F.x, y: F.y }); s.fake = null; } }
    s.hid = s.abOn > 0 ? 1 : cl((quiet - K.after / 2) / (K.after / 2), 0, 1); if (s.hid >= 1 && was < 1) R.events.push({ k: 'hid', id: s.id });
  }
  // is ship o hidden from ship s? And where does everyone think o is (its decoy, if it has one out)
  const hides = GS.hides = (s, o) => o.hid >= 1 && !o.fake && hyp(o.x - s.x, o.y - s.y) > (GS.CLS[o.cls].cloak || GS.CLS.nightRay.cloak).near, spot = GS.spot = (o) => o.fake || o;

  /* ---------- (K11-C) things that fly and smash: a Flak Burst's shell, and what a Tow Hook threw ---------- */
  // the shell bursts: all near it are hurt and shoved, and shrapnel flies out all round
  function flakPop(R, s, F0) {
    const F = F0 || s.fs, K = GS.altOf(s.cls) || GS.ALT.blast, C = GS.CLS[s.cls], g = C.guns[0]; if (!F0) s.fs = null; if (!F) return; // (K11-L) F0: one of a Flak Wall's shells
    const r = altN(s, 'r'), dx = altN(s, 'dmg'), dm = GS.shotDmg(s) * dx, n = Math.round(altN(s, 'n')), w = R.rnd() * TAU, foe = (o) => o === s || truce(s, o) || (R.camp && o.team === s.team) || shut(R, s, o);
    for (const o of R.ships) { if (o.dead || foe(o) || hyp(o.x - F.x, o.y - F.y) - GS.CLS[o.cls].r >= r) continue; bare(R, s.id); if (o.shield > 0) continue; shove(F, o, K.push); hurt(R, o, dm, s.id, 'shot'); }
    for (const o of R.rocks) if (o.hp > 0 && !shut(R, s, o) && hyp(o.x - F.x, o.y - F.y) - o.r < r) { shove(F, o, K.push * 0.3); hurt(R, o, dm * (C.mine || 1), s.id, 'shot'); }
    for (const d of R.drones) if (d.hp > 0 && d.own !== s.id && !(R.camp && d.team === s.team) && hyp(d.x - F.x, d.y - F.y) < r) d.hp -= dm;
    for (let i = 0; i < n; i++) { const a = w + i / n * TAU; bolt(R, s, g, F.x + Math.cos(a) * 3, F.y + Math.sin(a) * 3, a, { dmg: K.bit * dx / K.dmg / g.dmg, spd: 1.3, life: K.bitT, r: 2 }); }
    R.events.push({ k: 'flakPop', id: s.id, x: F.x, y: F.y, r });
  }
  // a thrown rock or ship (o.tw: by, t: seconds left, hit: what it already hit): it smashes into ships, rocks and drones it meets, harder the faster it goes
  function fling(R, o, dt) {
    const T = o.tw, K = GS.ALT.reel, me = R.byId[T.by], ship = o.hull != null, v = hyp(o.vx, o.vy);
    if ((T.t -= dt) <= 0 || !me || me.dead || (ship ? o.dead : o.hp <= 0) || v < 35 || (ship && !(o.dashT > 0) && v < GS.moveSpeed(o) * 1.3) || holder(R, o)) { o.tw = null; return; } // (a ship that flies on by itself again is no longer thrown)
    const ro = ship ? GS.CLS[o.cls].r : o.r, dm = GS.bodyDmg(me) * K.slam * GS.crashX(v);
    const smash = (q) => { T.hit[q.id] = 1; shove(o, q, Math.min(170, v * 0.6)); hurt(R, q, dm, me.id, 'ram'); hurt(R, o, dm * K.self, me.id, 'ram'); o.vx *= 0.65; o.vy *= 0.65; R.events.push({ k: 'slam', id: me.id, x: (o.x + q.x) / 2, y: (o.y + q.y) / 2, big: v > 160 }); };
    for (const q of R.ships) { if (q === o || q === me || q.dead || T.hit[q.id] || truce(me, q) || (R.camp && q.team === me.team) || shut(R, me, q) || hyp(q.x - o.x, q.y - o.y) >= GS.CLS[q.cls].r + ro) continue; bare(R, me.id); if (q.shield > 0) { T.hit[q.id] = 1; continue; } smash(q); if (!o.tw) return; }
    for (const q of nearRocks(o.x, o.y).slice()) if (q !== o && q.hp > 0 && !T.hit[q.id] && !shut(R, me, q) && hyp(q.x - o.x, q.y - o.y) < q.r + ro) smash(q);
    for (const d of R.drones) if (d.hp > 0 && d.own !== me.id && d.own !== o.id && !(R.camp && d.team === me.team) && hyp(d.x - o.x, d.y - o.y) < ro + GS.DRONE.r) d.hp -= dm;
  }
  function flings(R, dt) {
    const K = GS.ALT.blast;
    for (const s of R.ships) {
      if (s.tw) fling(R, s, dt);
      if (s.fw) { if (s.dead) s.fw = null; else { for (const W of s.fw) { W.x += W.vx * dt; W.y += W.vy * dt; W.t -= dt; if (W.t <= 0 || R.ships.some((o) => o !== s && !o.dead && !o.up && !truce(s, o) && !(R.camp && o.team === s.team) && !shut(R, s, o) && hyp(o.x - W.x, o.y - W.y) < GS.CLS[o.cls].r + 3)) { W.t = 0; flakPop(R, s, W); } } s.fw = s.fw.filter((W) => W.t > 0); if (!s.fw.length) s.fw = null; } } // (K11-L) Flak Wall
      const F = s.fs; if (!F) continue; if (s.dead) { s.fs = null; continue; }
      F.x += F.vx * dt; F.y += F.vy * dt; F.t -= dt; let pop = F.t <= 0 || (R.out > 0 && GS.area(R, F) < GS.area(R, s));
      if (!pop) pop = R.ships.some((o) => o !== s && !o.dead && !truce(s, o) && !(R.camp && o.team === s.team) && !shut(R, s, o) && hyp(o.x - F.x, o.y - F.y) < GS.CLS[o.cls].r + 3) || nearRocks(F.x, F.y).some((o) => o.hp > 0 && !shut(R, s, o) && hyp(o.x - F.x, o.y - F.y) < o.r + 3);
      if (pop) flakPop(R, s);
    }
    for (const r of R.rocks) if (r.tw) fling(R, r, dt);
  }

  /* ---------- (K11-A) wormholes (see GS.HOLE) ---------- */
  // a spot for an end in area z, far from q (the other end, if it has one)
  function holeSpot(R, z, q) {
    const K = GS.HOLE, rnd = R.hrnd, o = z === 2 ? R.far : z ? R.out : 0, n = z === 2 ? R.out : 0, m = z ? Math.min(40, (o - n) * 0.3) : 40; let best = null, bd = -1;
    for (let i = 0; i < 80; i++) {
      const x = m - o + rnd() * (R.A.w + 2 * (o - m)), y = m - o + rnd() * (R.A.h + 2 * (o - m));
      if (z && x > -m - n && y > -m - n && x < R.A.w + m + n && y < R.A.h + m + n) continue;
      if (R.ships.some((s) => !s.dead && hyp(s.x - x, s.y - y) < K.clear) || R.holes.some((P) => P.ends.some((e) => hyp(e.x - x, e.y - y) < 90))) continue;
      const d = q ? hyp(q.x - x, q.y - y) : 1e9; if (d > bd) { bd = d; best = { x, y }; } if (d >= K.apart) break;
    }
    return best;
  }
  // a new pair (at: where the first end goes, z: the area of the second: for the testing tools and the checks). null when there is no room
  GS.addHole = function (R, at, z) {
    const K = GS.HOLE, rnd = R.hrnd, far = rnd() < K.far, deep = rnd() < 0.4; if (z == null) z = R.out > 0 && far ? (R.far > R.out && deep ? 2 : 1) : 0;
    const a = at || holeSpot(R, 0, null), b = a && holeSpot(R, z, a); if (!b) return null;
    const P = { id: R.nextHole = (R.nextHole | 0) + 1, ends: [{ x: a.x, y: a.y, z: GS.area(R, a) }, { x: b.x, y: b.y, z: GS.area(R, b) }], t: 0, life: between(rnd, K.life) };
    R.holes.push(P); R.events.push({ k: 'hole', n: P.id, ends: P.ends, z }); return P;
  };
  const holeOpen = GS.holeOpen = (P) => P.t >= GS.HOLE.open && P.t < P.life;
  function wormholes(R, dt) {
    const K = GS.HOLE; if (!R.camp && R.holeT < Infinity && (R.holeT -= dt) <= 0) { R.holeT = between(R.hrnd, K.every); if (R.holes.length < K.max) GS.addHole(R); }
    if (!R.holes.length) return;
    for (const P of R.holes) {
      P.t += dt; if (P.t >= P.life) { R.events.push({ k: 'holeShut', ends: P.ends }); continue; } if (!holeOpen(P)) continue;
      for (const s of R.ships) { if (s.dead || s.up || R.t < (s.holeT || 0)) continue; const i = P.ends.findIndex((e) => hyp(e.x - s.x, e.y - s.y) < K.r); if (i >= 0) through(R, s, P.ends[i], P.ends[1 - i]); }
    }
    R.holes = R.holes.filter((P) => P.t < P.life);
  }
  function through(R, s, e, to) {
    const K = GS.HOLE, H = holder(R, s), x0 = s.x, y0 = s.y, v = hyp(s.vx, s.vy), a = v > 5 ? Math.atan2(s.vy, s.vx) : s.a, d = K.r + GS.CLS[s.cls].r + 2;
    if (H) letGo(R, H); if (s.hook) letGo(R, s); // (a hook does not reach through)
    s.x = to.x + Math.cos(a) * d; s.y = to.y + Math.sin(a) * d; s.vx = Math.cos(a) * Math.max(v, K.out); s.vy = Math.sin(a) * Math.max(v, K.out); s.holeT = R.t + K.rest; s.hist = []; s.pv = null; s.fake = null;
    s.wz = 0; const z = GS.area(R, s); if (z > GS.reach(R, s)) s.wz = z; // it did not need the level to get here, and may stay until it leaves
    for (const q of R.drones) if (q.own === s.id && q.hp > 0) { const ox = q.x - x0, oy = q.y - y0, l = hyp(ox, oy) || 1, k = Math.min(1, 30 / l); q.x = s.x + ox * k; q.y = s.y + oy * k; }
    if (s.ai) { const ai = s.ai; ai.foe = ai.rock = ai.hole = null; ai.trip = 0; ai.memT = -99; ai.mode = 'farm'; ai.think = 0; ai.wx = s.x + Math.cos(a) * 120; ai.wy = s.y + Math.sin(a) * 120; if (ai.thr) ai.thr.length = 0; }
    // (K11-C) ESCAPE: police that saw a wanted ship go in may follow it (GS.HOLE.follow, by force); if none do, they have lost it at once
    if (s.cop) { const C = raidOf(R, s.cop); if (C && C.lost > 0) { C.x = s.x; C.y = s.y; } } // (K11-C) a police ship that followed looks round the far end
    const Q = !s.cop && raidOf(R, s.id); if (Q) { const cops = R.ships.filter((c) => c.cop === s.id && !c.dead && c.ai), P = R.holes.find((q) => q.ends.includes(e)); let n = 0;
      for (const c of cops) if (P && GS.inSight(c, { x: x0, y: y0 }, c.ai.D.see) && R.prnd() < (K.follow[c.force] || 0)) { c.ai.hole = { P, x: e.x, y: e.y }; n++; }
      Q.know = 0; Q.x = e.x; Q.y = e.y; Q.vx = Q.vy = 0; Q.lost = 0; if (!n) Q.gone = true; R.events.push({ k: 'copHole', id: s.id, n }); } // (gone: the raid ends; one on its way is called off too)
    R.events.push({ k: 'worm', id: s.id, x: s.x, y: s.y, x0: e.x, y0: e.y, z, small: s.wz > 0 });
  }
  // does this bot fly into a wormhole it sees? To get away, or (some of them) because it is there
  function holeFor(R, s, D) {
    if (!R.holes.length || s.cop || R.t < (s.holeT || 0) + 4) return null; const ai = s.ai, K = GS.HOLE, flee = ai.mode === 'flee', v = GS.moveSpeed(s); if (!flee && (ai.mode === 'fight' || s.shield > 0)) return null;
    for (const P of R.holes) for (const e of P.ends) {
      const d = hyp(e.x - s.x, e.y - s.y); if (!GS.inSight(s, e, D.see) || e.z > GS.reach(R, s) || d > (P.life - P.t - 0.5) * v || P.t < K.open - d / v) continue;
      if (flee) { const o = R.byId[ai.foe], q = o && !o.dead ? spot(o) : null; if (d < 170 && !(q && hyp(q.x - e.x, q.y - e.y) < d * 0.8)) return e; } else if (mix(s.id, P.id * 31 + 7) < K.curious) return e;
    }
    return null;
  }
  // (snap: it flies like a player on keys, in 8 directions)
  function toHole(R, s, D, snap) { const e = holeFor(R, s, D); if (!e) return; let a = Math.atan2(e.y - s.y, e.x - s.x); if (snap && hyp(e.x - s.x, e.y - s.y) > 30) a = Math.round(a / (PI / 4)) * PI / 4; s.mx = Math.cos(a); s.my = Math.sin(a); }

  function fireGuns(R, s, dt) {
    const C = GS.CLS[s.cls], al = C.alt, over = al === 'over' && s.abOn > 0 ? GS.ALT.over.x : 1, dead = al === 'scope' && s.alt, sc = dead ? { dmg: altN(s, 'dmg'), spd: GS.ALT.scope.spd } : al === 'fwd' && s.alt ? { dmg: altN(s, 'dmg') } : null; // (K10-T)
    (al === 'fwd' && s.alt ? C.fwd : C.guns).forEach((g, i) => {
      const rel = GS.reload(s) * g.rate * over; if (over < 1 && s.gt[i] > rel) s.gt[i] = rel;
      if (!s.fire || s.ch > 0 || (al === 'charge' && s.alt)) { // (K10-T) a Rail ship holds its fire while it loads a shot
         s.gt[i] = Math.max(s.gt[i] - dt, g.off * rel); return; }
      s.gt[i] -= dt;
      if (s.gt[i] > 0) return;
      s.gt[i] += rel; s.shotT = R.t; // (K8-O) a shot gives you away to bots that hear it
      const a = s.a + g.a + (R.rnd() - 0.5) * g.spread * (dead ? 0 : 2), ca = Math.cos(s.a + g.a), sa = Math.sin(s.a + g.a);
      const x = s.x + ca * g.len - sa * g.side, y = s.y + sa * g.len + ca * g.side, o = sc ? Object.assign({}, sc) : C.mines || C.cloak ? {} : null;
      if (C.cloak && s.hid >= 1) { o.dmg = GS.ambushX(s); o.r = 3; s.hid = 0; s.fake = null; s.abOn = 0; R.events.push({ k: 'ambush', id: s.id, x, y }); } // (K11-A) out of hiding
      if (C.mines) { const K = C.mines, v = GS.shotSpeed(s) * g.spd, d = s.aimX != null ? hyp(s.aimX - x, s.aimY - y) : 1e9; o.life = K.life; o.spd = cl(d * K.drag / v, 0.1, 1); let n = 0, old = null; for (const q of R.shots) if (q.trap && q.own === s.id && q.hp > 0 && q.life > 0) { n++; if (!old) old = q; } if (n >= K.n) old.life = 0; } // it stops where you aim (or as far as it gets); the oldest makes room
      const gh = al === 'ghosts' && s.abOn > 0 ? GS.ALT.ghosts.gap : 0, gd = gh ? altN(s, 'dmg') : 0; // (K11-L) Ghost Fleet: two ghosts copy the shot; Hailstorm: it bursts later
      const shot = (a) => { const q = bolt(R, s, g, x, y, a, o); if (C.mines) q.trap = true; if (C.hail) q.burst = R.t + C.hail.at; for (const d of gh ? [-1, 1] : []) { const p = bolt(R, s, g, x - Math.sin(s.a) * gh * d, y + Math.cos(s.a) * gh * d, a, Object.assign({}, o, { dmg: (o && o.dmg || 1) * gd })); p.ghost = 1; if (C.hail) p.burst = q.burst; } };
      shot(a);
      const bar = GS.barrage(s); if (bar > 0 && R.rnd() < bar) { shot(a + (R.rnd() < 0.5 ? -1 : 1) * GS.BASE.barrageA); R.events.push({ k: 'barrage', id: s.id }); } // (K8-I) Barrage: a second shot beside it
      s.vx -= Math.cos(a) * B.recoil * g.recoil; s.vy -= Math.sin(a) * B.recoil * g.recoil;
      R.events.push({ k: 'shot', id: s.id, x, y, a, big: g.dmg >= 2 });
    });
  }
  function hatchDrones(R, s, dt) {
    const C = GS.CLS[s.cls]; if (!C.drones) return;
    let n = 0, ng = 0; for (const d of R.drones) if (d.own === s.id && d.hp > 0) { n++; if (d.g) ng++; }
    s.dT -= dt;
    if (n < GS.droneMax(s) && s.dT <= 0) {
      s.dT = GS.droneTime(s); // droneT: (K8-E) bosses launch faster; (K8-M) Reload too
      const h = C.hatches[n % C.hatches.length], a = s.a + h[0];
      R.drones.push({ id: R.nextId++, own: s.id, team: s.team, x: s.x + Math.cos(a) * h[1], y: s.y + Math.sin(a) * h[1], vx: Math.cos(a) * 40, vy: Math.sin(a) * 40, a, hp: GS.droneHp(s), n: n, g: !!s.split && (C.alt === 'defend' || ng < n - ng) }); // (K10-F) g: it guards (a new one joins the smaller group)
    }
  }
  // (K10-F) what a ship's guards go for: the nearest enemy ship or drone close to it
  function threat(R, s) {
    let best = null, bd = GS.CLS[s.cls].alt === 'split' ? altN(s, 'guard') : GS.DRONE.guard;
    for (const o of R.ships) { if (o.dead || o.id === s.id || truce(s, o)) continue; const d = hyp(o.x - s.x, o.y - s.y) - GS.CLS[o.cls].r; if (d < bd) { bd = d; best = o; } }
    for (const o of R.drones) { if (o.hp <= 0 || o.own === s.id) continue; const d = hyp(o.x - s.x, o.y - s.y); if (d < bd) { bd = d; best = o; } }
    return best;
  }

  // (K10-T) Defend: a Swarm Mother's drones keep a ring round it. in: what comes at it (shots, ships, drones); at: whose place is where
  function guards(R, s) {
    const K = GS.ALT.defend, at = {}, come = []; let n = 0; for (const d of R.drones) if (d.own === s.id && d.hp > 0) at[d.id] = n++;
    const r = Math.max(GS.CLS[s.cls].r + K.ring, n * GS.DRONE.gap * 1.15 / TAU); // (K11-C) a ring wide enough for all of them, so they never push each other off it (that was the shaking)
    for (const q of R.shots) { if (q.own === s.id || q.hp <= 0 || (q.cop && q.cop !== s.id) || (R.camp && q.team === s.team)) continue; const x = s.x - q.x, y = s.y - q.y, l = hyp(x, y); if (l > r + 70 || x * q.vx + y * q.vy <= 0) continue;
      const v = hyp(q.vx, q.vy) || 1; if (Math.abs(x * q.vy - y * q.vx) / v > GS.CLS[s.cls].r + 5) continue; const lead = Math.max(0, l - r); come.push([q.x + q.vx / v * lead, q.y + q.vy / v * lead]); } // (it will hit: where it crosses the ring)
    for (const o of foesNear(R, s, r + 12, true)) come.push([o.x, o.y]); for (const o of R.drones) if (o.own !== s.id && o.hp > 0 && !(R.camp && o.team === s.team) && hyp(o.x - s.x, o.y - s.y) < r + 12) come.push([o.x, o.y]);
    return { at, come, n, r };
  }
  function post(R, s, d, W) {
    const a = R.t * 0.9 + W.at[d.id] / W.n * TAU, x = s.x + Math.cos(a) * W.r, y = s.y + Math.sin(a) * W.r; let best = null, bd = GS.ALT.defend.near; // (K11-C: no lead; they fly with the ship now)
    for (const c of W.come) { const l = hyp(c[0] - d.x, c[1] - d.y) + (c[2] || 0) * 14; if (l < bd) { bd = l; best = c; } } if (best) { best[2] = (best[2] || 0) + 1; return best; } // (two or three to each, not all of them)
    return [x, y];
  }
  function moveDrones(R, dt) {
    const foe = {}, wall = {}, lix = {}, m = R.far || 0; // (K10-S) they fly out past a border, whatever the level of their ship, and (K10-V) in past it too: only the end of the world stops them
    for (const d of R.drones) {
      const s = R.byId[d.own]; if (!s || s.dead) { d.hp = 0; continue; }
      let tx, ty;
      const g = s.split && d.g, al = GS.CLS[s.cls].alt, def = g && al === 'defend' ? (wall[s.id] || (wall[s.id] = guards(R, s))) : null, T = g && !def && al !== 'mirror' ? (s.id in foe ? foe[s.id] : (foe[s.id] = threat(R, s))) : null;
      const ln = s.ln; if (ln) { const k = lix[s.id] = (lix[s.id] || 0) + 1, dd = GS.CLS[s.cls].r + 4 + k * GS.DRONE.gap + ln.go; tx = s.x + Math.cos(ln.a) * dd; ty = s.y + Math.sin(ln.a) * dd; } // (K11-L) Drone Lance: one long line
      else if (def) { [tx, ty] = post(R, s, d, def); } else if (T) { tx = T.x; ty = T.y; } else if (g && al === 'mirror' && s.fire && s.aimX != null) { tx = 2 * s.x - s.aimX; ty = 2 * s.y - s.aimY; } // (K10-T) Mirror: the same spot on the other side of its ship
      else if (!g && s.fire && s.aimX != null) { tx = s.aimX; ty = s.aimY; }
      else { const q = R.t * 1.6 + d.n * 1.3; tx = s.x + Math.cos(q) * GS.DRONE.orbit * 1.4; ty = s.y + Math.sin(q) * GS.DRONE.orbit; }
      { const ox = tx - s.x, oy = ty - s.y, o = hyp(ox, oy), lm = ln ? 1e9 : GS.droneReach(s); if (o > lm) { tx = s.x + ox / o * lm; ty = s.y + oy / o * lm; } } // (K8-G) the leash
      // (K11-C) a drone whose spot goes with its ship (its ring, round it, or your aim) flies with the ship's own speed added, so a fast ship never
      // leaves it behind. In the ring and round the ship it also eases in to its spot (no overshoot, no shaking). One that goes after a foe flies as before.
      const dx = tx - d.x, dy = ty - d.y, L = hyp(dx, dy) || 1, top = ln ? Math.max(GS.droneSpeed(s), GS.ALT.lance.v * 1.6) : GS.droneSpeed(s) * (def ? GS.ALT.defend.fast : 1), rel = !T, calm = def || ln || (rel && !(s.fire && s.aimX != null));
      const sp = calm ? Math.min(top + Math.max(0, L - 40) * 2, L * (def ? 10 : 6)) : top, /* (one left far behind hurries back) */ wx = (rel ? s.vx : 0) + dx / L * sp, wy = (rel ? s.vy : 0) + dy / L * sp;
      const k = Math.min(1, (def ? 14 : calm ? 8 : 5) * dt); d.vx += (wx - d.vx) * k; d.vy += (wy - d.vy) * k;
      d.x += d.vx * dt; d.y += d.vy * dt; if (hyp(d.vx, d.vy) > 6) d.a = Math.atan2(d.vy, d.vx); // (K11-C: one that hardly moves keeps its way, no flicker)
      d.x = cl(d.x, 2 - m, R.A.w - 2 + m); d.y = cl(d.y, 2 - m, R.A.h - 2 + m);
    }
    // (K9-W) a ship's own drones push apart, so a swarm spreads round your aim instead of piling into one spot
    const G = GS.DRONE.gap, by = {};
    for (const d of R.drones) if (d.hp > 0) (by[d.own] || (by[d.own] = [])).push(d);
    for (const k of Object.keys(by)) { const L = by[k];
      for (let go = L.length > 10 ? 4 : 1; go > 0; go--) for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
        const a = L[i], b = L[j]; let dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy);
        if (d >= G) continue; if (d < 0.01) { const q = (i * 2.4 + j) % TAU; dx = Math.cos(q); dy = Math.sin(q); d = 0.01; } else { dx /= d; dy /= d; }
        const m = (G - d) / 2; a.x -= dx * m; a.y -= dy * m; b.x += dx * m; b.y += dy * m;
      }
      for (const d of L) { d.x = cl(d.x, 2 - m, R.A.w - 2 + m); d.y = cl(d.y, 2 - m, R.A.h - 2 + m); } }
  }

  /* ---------- the bot pilots ---------- */
  const gauss = (R) => (R.rnd() + R.rnd() + R.rnd() - 1.5) * 1.4;
  // (K7-Z) what a bot sees of a ship: where it was a beat ago (its lag), not where it is now
  function look(ai, o, t) {
    if (o.fake) return o.fake; // (K11-A) it falls for the decoy
    const h = o.hist, at = t - ai.D.lag;
    for (let i = h.length - 1; i >= 0; i--) if (h[i].t <= at) return h[i];
    return h[0] || o;
  }
  // (K8-O) can bot s see ship o? Only inside its sight box (the shape of a screen); a ship outside it is not seen
  // (K11-A) nor a hidden one, unless it is very close; with a decoy out, the decoy is what it sees
  GS.inSight = (s, o, see) => { const q = o.fake || o; return Math.abs(q.x - s.x) <= see && Math.abs(q.y - s.y) <= see * GS.SENSE.tall && !(o.hid >= 1 && hides(s, o)); };
  // (K8-O) did bot s hear ship o shoot? (o fired in the last SENSE.shotT seconds, within see x hear)
  const heard = (R, s, o, see) => o.shotT != null && !(s.ai.deaf === o.id && R.t < s.ai.deafT) && R.t - o.shotT <= GS.SENSE.shotT && hyp(o.x - s.x, o.y - s.y) <= see * GS.SENSE.hear;
  // (K8-O) how grown a bot is: 0 up to GROW.from, 1 at GROW.to (Campaign pirates stay 0)
  GS.growth = (R, s) => (R.camp ? 0 : cl(((s.lvl || 1) - GS.GROW.from) / (GS.GROW.to - GS.GROW.from), R.D.grown || 0, 1)); // (K10-D) grown: Impossible pilots start grown
  // (K8-O) a pilot's numbers at growth g (0 = the same object back, so the early game is just as before)
  GS.grow = function (P, g) {
    if (!(g > 0)) return P;
    const G = GS.GROW, r = (x) => cl(x * (1 - G.react * g), 0.18, 0.65);
    return Object.assign({}, P, { react: [r(P.react[0]), r(P.react[1])], aim: P.aim * (1 - G.aim * g), turn: P.turn * (1 + G.turn * g), think: P.think * (1 - G.think * g),
      slip: P.slip * (1 - G.slip * g), dodge: Math.min(0.95, P.dodge + G.dodge * g), cone: P.cone * (1 - G.cone * g), lead: cl(P.lead + G.lead * g, 0.1, 0.95), g });
  };
  // the numbers a bot flies by now: its own pilot, sharpened by how grown it is (kept until its level or pilot changes)
  function sharp(R, s) {
    const ai = s.ai, g = GS.growth(R, s);
    if (!(g > 0)) return ai.D;
    if (!ai.G || ai.G.of !== ai.D || ai.G.at !== g) { ai.G = GS.grow(ai.D, g); ai.G.of = ai.D; ai.G.at = g; }
    return ai.G;
  }
  // (K10-P) the ship a bot picks now (null: none to pick): the one its build likes. Half of the builds end in a ship that stayed (their pref says so); of the others, STAYS of the pilots keep the ship they have.
  GS.STAYS = 0.14;
  GS.botShip = function (R, s) {
    const L = GS.options(s); if (!L.length) return null;
    const p = GS.BUILDS[s.ai.build].pref.find((c) => L.includes(c)), k = GS.stayAs(s), q = s.ai.q; // (its own number, with no dice)
    if (k && q && (q.weave * 997) % 1 < GS.STAYS && !(p && GS.CLS[p].stay)) return k;
    const n = (GS.BUILDS[s.ai.build].or || []).filter((c) => L.includes(c)), i = Math.floor(mix(s.id, (R.seed | 0) + 71) * (n.length + 1)); if (i < n.length) return n[i]; // (K10-U, K10-X) one of these, or the one below
    return p || L[Math.floor(R.rnd() * L.length)];
  };
  // (K10-X) the stat order for a ship: its own if it has one (a Star Hauler is not flown like a Ram), or its pilot's
  const orderOf = (s) => GS.BUILDS[GS.CLS[s.cls].build || s.ai.build].st;
  function growUp(R, s, D) {
    const ai = s.ai;
    // grow: spend points in the build's order (sometimes a beat late, newer pilots sometimes on a whim), and branch when it can
    if (GS.canSpend(s) && R.rnd() < D.stat) {
      const order = orderOf(s);
      let done = false;
      // (K10-P) a full stat of the kind its build likes best: some pilots go on with it (they save up for that), others fill the rest first
      if (ai.goal) { const i = order[0]; if (GS.isFull(s, i) && (ai.deep || 0) > 0.5 && over(s, i) < s.st[GS.SI.hull] + 4) { if (GS.statCost(s, i) > GS.freePts(s)) return; done = GS.spend(R, s, i); } }
      if (!done && R.rnd() < D.mess) { const i = Math.floor(R.rnd() * GS.STATS.length); if (s.st[i] < GS.statMax(s, i)) done = GS.spend(R, s, i); }
      for (let k = 0; k < order.length * 2 && !done; k++) { const i = order[(ai.spent + k) % order.length]; if (s.st[i] < GS.statMax(s, i)) { done = GS.spend(R, s, i); ai.spent += k + 1; } }
      if (!done) for (let i = 0; i < GS.STATS.length && !done; i++) done = GS.spend(R, s, i);
      if (done) ai.think += 0.1 + R.rnd() * 0.2; // a moment to pick, like a player
    }
    const next = GS.botShip(R, s); if (next) GS.pick(R, s, next);
  }
  // (K10-Z) who goes after the ship in front: the nearest few that could take it on (the map shows everyone where the ships are)
  function chasers(R) {
    const o = front(R), K = GS.RACE; R.chase = []; if (!o || o.shield > 0 || o.hid >= 1) return; const far = (s) => hyp(s.x - o.x, s.y - o.y);
    R.chase = R.ships.filter((s) => s.bot && s.ai && s !== o && !s.dead && !s.cop && !s.ai.mend && !truce(s, o) && s.lvl >= o.lvl * K.near && GS.area(R, o) <= GS.reach(R, s)).sort((a, b) => far(a) - far(b) || a.id - b.id).slice(0, K.hunt);
  }
  function think(R, s) {
    const ai = s.ai, D = sharp(R, s), S = GS.STYLES[ai.style];
    if (s.cop) { patrol(R, s, D); steady(R, s, D); return; } // (K10-V)
    ai.think = D.think * (0.7 + R.rnd() * 0.6);
    growUp(R, s, D);
    // who to watch: ships in sight (space has no walls, so sight is only how far), plus one that just hit it from further off.
    // It sticks with the one it has, goes after one that hit or popped it, and likes hurt ones (how much depends on its style)
    const hitBy = s.last != null && R.t - s.lastT < 2.5 ? s.last : null;
    let foe = null, fv = 1e9;
    for (const o of R.ships) {
      if (o === s || o.dead || (R.camp && o.team === s.team) || truce(s, o)) continue;
      // (K8-O) only ships in its sight box, one that just hit it, or one it heard shoot
      const d = hyp(o.x - s.x, o.y - s.y), sees = GS.inSight(s, o, D.see), ear = !sees && heard(R, s, o, D.see);
      if (!sees && o.id !== hitBy && !ear) continue;
      let v = d * (sees ? 1 : 1.5);
      if (D.g && o.lvl < s.lvl - 5) v *= 1 - GS.GROW.hunt * D.g; // (K8-O) a grown bot hunts smaller ships
      if (o === R.you && R.D.you) v *= R.D.you; // (K10-D) Impossible pilots pick you over others
      if (o === front(R)) v *= GS.RACE.lure; // (K10-Z)
      if (o.id === ai.foe) v *= 0.65;
      if (o.id === hitBy) v *= 0.5;
      if (o.id === ai.grudge && R.t < ai.grudgeT) v *= 0.6;
      v *= 1 - 0.5 * S.weak * (1 - o.hull / GS.maxHull(o));
      if (R.hunted.length && R.hunted.includes(o)) v /= GS.BOUNTY.keen; else if (o.id !== hitBy && decent(R, s, o)) v *= 3; // (K10-V)
      if (v < fv) { fv = v; foe = o; }
    }
    if (foe) {
      const isNew = ai.foe !== foe.id, hit = foe.id === hitBy && s.lastT > ai.hitSeen;
      if (isNew) ai.react = D.react[0] + R.rnd() * (D.react[1] - D.react[0]);
      // (K9-Y) hit by a ship it had not seen: a startled moment first, and a nervous pilot backs off before it decides
      if (hit && !GS.inSight(s, foe, D.see) && ai.mode !== 'fight') { const q = ai.q || {}; ai.react = Math.max(ai.react, D.react[1] + (q.startle || 0)); if (R.rnd() > (q.nerve != null ? q.nerve : 1)) ai.backT = R.t + 0.6 + R.rnd() * 0.8; }
      // does it take this one on? a new ship: its style's fight chance. One that hit or popped it: its grudge chance
      const ear = !hit && !GS.inSight(s, foe, D.see) && foe.id !== hitBy; // (K8-O) only heard
      if (isNew || hit) ai.engage = R.rnd() < (hit || foe.id === ai.grudge ? S.grudge : S.fight * (ear ? GS.SENSE.ear : 1));
      if (R.hunted.includes(foe)) ai.engage = true; else if (!hit && foe.id !== hitBy && decent(R, s, foe)) ai.engage = false; // (K10-V)
      if (!ear) ai.earT = R.t; else if (isNew) ai.earT = R.t;
      if (ear && R.t - ai.earT > GS.SENSE.look) { ai.deaf = foe.id; ai.deafT = R.t + GS.SENSE.deaf; ai.foe = null; ai.memT = -99; foe = null; } // gave up looking
    }
    if (foe) {
      const hit = foe.id === hitBy && s.lastT > ai.hitSeen;
      if (hit) ai.hitSeen = s.lastT;
      ai.foe = foe.id;
      if (GS.inSight(s, foe, D.see)) { const p = look(ai, foe, R.t); ai.memX = p.x; ai.memY = p.y; }

      else if (heard(R, s, foe, D.see) && !hit) { ai.memX = foe.x + gauss(R) * GS.SENSE.blur; ai.memY = foe.y + gauss(R) * GS.SENSE.blur; } // (K8-O) heard it shoot: roughly there
      else if (hit) { ai.memX = foe.x + gauss(R) * 25; ai.memY = foe.y + gauss(R) * 25; } // hit from afar: it knows roughly where from
      ai.memT = R.t;
    } else if (ai.foe != null && R.t - ai.memT > D.mem) ai.foe = null;
    // run, mend, fight or mine. After running it keeps away until it has mended enough (its style says how much)
    const hk = s.hull / GS.maxHull(s), o = ai.foe != null ? R.byId[ai.foe] : null, big = o && o.lvl > s.lvl + 10 && o.hull > s.hull;
    if (hk < D.flee) ai.mend = true; else if (hk >= S.heal) ai.mend = false;
    const near = o && !o.dead && GS.inSight(s, o, D.see * 0.85), q = ai.q || {};
    // (K9-Y) a lapse: now and then (slip) it looks away for a few seconds, instead of flipping every thought
    if (R.t >= ai.lapseT && R.rnd() < D.slip * 0.2) ai.lapseT = R.t + (q.lapse || 1) * (0.6 + R.rnd() * 0.8);
    let want = 'farm';
    if (o && ((ai.mend || (big && hk < 0.9)) && near || R.t < ai.backT)) want = 'flee';
    else if (o && !ai.mend && ai.engage && R.t >= ai.lapseT) want = 'fight';
    // (K9-Y) it sticks with what it decided for a while (each pilot its own time), unless it has to run or has no one left
    const must = want === 'flee' && (hk < D.flee || R.t < ai.backT), gone = !o && ai.mode !== 'farm';
    if (want !== ai.mode && (R.t >= ai.modeT || must || gone)) { ai.mode = want; ai.modeT = R.t + (q.hold || 0) * (0.7 + R.rnd() * 0.6) * (1 - 0.5 * (D.g || 0)); } // (a grown pilot makes up its mind faster)
    if (!o && ai.mode !== 'farm') ai.mode = 'farm';
    if (ai.mode === 'farm') {
      let best = null, bv = 0;
      const shy = ai.mend && R.t - ai.memT < 6, m = edge(R, s), z = GS.reach(R, s), prey = ai.mend ? null : quarry(R, s);
      // (K10-L) a bot that may leave the border heads out to the outer belt now and then, and mines there for a while
      if (m && !prey) {
        const gone = GS.outside(R, s);
        if (ai.trip && (gone || R.t > ai.trip)) { ai.trip = 0; ai.outT = R.t + GS.OUT.wait[0] + R.rnd() * (GS.OUT.wait[1] - GS.OUT.wait[0]); }
        else if (!ai.trip && !gone && !ai.mend && R.t >= (ai.outT || 0)) {
          ai.trip = R.t + GS.OUT.trip; const d = [s.x, R.A.w - s.x, s.y, R.A.h - s.y], k = d.indexOf(Math.min(...d)), f = m * (z === 2 ? 0.4 + R.rnd() * 0.5 : 0.2 + R.rnd() * 0.5), j = (R.rnd() - 0.5) * 300;
          ai.wx = k === 0 ? -f : k === 1 ? R.A.w + f : cl(s.x + j, 0, R.A.w); ai.wy = k === 2 ? -f : k === 3 ? R.A.h + f : cl(s.y + j, 0, R.A.h);
        }
      }
      if (!(m && ai.trip) && !prey) for (const r of R.rocks) { if (r.hp <= 0 || (r.o | 0) > z || bars(R, s, r)) continue; const d = hyp(r.x - s.x, r.y - s.y); if (!GS.inSight(s, r, D.see)) continue; /* (K9-Y) only rocks it can see */ if (shy && hyp(r.x - ai.memX, r.y - ai.memY) < 110) continue; const v = GS.ROCKS[r.k].xp / GS.ROCKS[r.k].hp / (40 + d) * (r.k === 'comet' ? 3 : 1); if (v > bv) { bv = v; best = r; } }
      if (best !== ai.rock) { ai.rock = best; if (best) ai.react = Math.max(ai.react, D.react[0] * 0.6); }
      if (prey) { ai.trip = 0; ai.wx = prey.x; ai.wy = prey.y; } // (K10-V) there is a bounty: off to it
      else if (!best && hyp(ai.wx - s.x, ai.wy - s.y) < 30) { ai.wx = 60 - m + R.rnd() * (R.A.w + 2 * m - 120); ai.wy = 60 - m + R.rnd() * (R.A.h + 2 * m - 120); }
    }
    steady(R, s, D);
  }
  // how far off its aim is, which way it circles, and does it see a shot coming?
  function steady(R, s, D) {
    const ai = s.ai, o = ai.foe != null ? R.byId[ai.foe] : null;
    // it drifts toward a new miss each time (worse far away and against a fast target), no snapping
    const T = ai.mode === 'farm' ? ai.rock || o : o, td = T ? hyp(T.x - s.x, T.y - s.y) : 0, tv = T ? hyp(T.vx || 0, T.vy || 0) : 0;
    ai.err += (gauss(R) * D.aim * (1 + td / 220 + tv / 120) - ai.err) * 0.6;
    if (ai.q ? R.t >= ai.strafeT : R.rnd() < 0.12) { ai.strafe = -ai.strafe; ai.strafeT = R.t + (ai.q ? ai.q.weave : 1) * (0.6 + R.rnd() * 0.8); } // (K9-Y) its own rhythm
    // dodging: better pilots sometimes see a shot coming and slide out of its way
    if (ai.dodge <= 0 && R.rnd() < D.dodge) {
      const r0 = GS.CLS[s.cls].r;
      for (const q of R.shots) {
        if (q.own === s.id || q.hp <= 0 || (q.cop && q.cop !== s.id)) continue;
        const rx = s.x - q.x, ry = s.y - q.y; if (Math.abs(rx) > 110 || Math.abs(ry) > 110) continue;
        const sp = hyp(q.vx, q.vy) || 1, along = (rx * q.vx + ry * q.vy) / sp, side = (rx * q.vy - ry * q.vx) / sp;
        if (along > 0 && along < 110 && Math.abs(side) < r0 + q.r + 4) { const g = side >= 0 ? 1 : -1; ai.dodge = 0.35; ai.dvx = q.vy / sp * g; ai.dvy = -q.vx / sp * g; break; }
      }
    }
  }
  /* ---------- (K10-P) Hard and Impossible pilots ---------- */
  // They fly the same ships as you, with the same numbers. What they know: ships and rocks on their screen (the same sight box as every
  // bot), where they last saw a ship, ships they hear shoot, who hit them, and the board. They act on it after their reaction time.
  const mix = (a, b) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }; // 0 to 1, always the same for the same two numbers
  GS.smart = (R, s) => (!R.camp && s.ai && s.ai.goal ? R.D.smart || 0 : 0);
  // give a bot what it is after, its build and its own ways (its own numbers, so no other dice move)
  function smarten(R, s, goal) {
    const ai = s.ai; if (!R.D.smart || R.camp || !ai) return;
    const z = GS.rng(R.seed * 131 + s.id * 7919 + 17), all = Object.keys(GS.BUILDS);
    ai.goal = goal || GS.GOAL_IDS[Math.floor(z() * GS.GOAL_IDS.length)]; if (!goal) ai.build = all[Math.floor(z() * all.length)];
    ai.deep = z(); ai.reach = 0.62 + z() * 0.3; ai.weave = 0.35 + z() * 0.6; ai.cool = z(); // reach: the share of its range it fights at; weave: how much it circles; cool: how late it boosts
    ai.hx = s.x; ai.hy = s.y; ai.thr = []; ai.steerT = z() * 0.1; ai.dx = ai.dy = 0; ai.on = 0;
  }
  // how strong a ship looks: its level, its kind and its health bar (all on your screen too)
  const share = (o) => (o.hk != null ? o.hk : o.hull / GS.maxHull(o));
  const might = (o) => { const C = GS.CLS[o.cls], L = o.lvl || 1; return (60 + 9 * L) * (C.hull || 1) * (0.12 + 0.88 * share(o)) * (1 + 0.07 * L) * (C.t3 ? 2 : C.fam || (C.stay && C.at >= 40) ? 1.7 : C.from ? (GS.CLS[C.from].from ? 1.5 : 1.25) : 1); };
  // how much damage a second its own ship does
  function punch(s) {
    const C = GS.CLS[s.cls]; let n = 0;
    for (const g of C.guns) if (Math.cos(g.a) > -0.1) n += g.dmg / g.rate;
    n *= GS.shotDmg(s) / GS.reload(s) * (1 + GS.barrage(s)); if (C.drones) n += GS.droneMax(s) * GS.droneDmg(s) * 0.5; if (C.spikes) n += GS.bodyDmg(s) * 2.5; if (C.beam) n += GS.beamDps(s) * (1 + C.beam.hot) / 2; // (K10-U) (half hot)
    if (C.moon) n += moonHit(s) * GS.moonTop(s) / TAU; // (K11-A) (a hit each time round)
    return Math.max(1, n);
  }
  // every rock in its sight box (by the squares they are sorted in)
  function rocksSeen(R, s, see, fn) {
    if (grid.of !== R) gridRocks(R);
    const h = see * GS.SENSE.tall, x0 = Math.floor((s.x - see) / CELL), x1 = Math.floor((s.x + see) / CELL), y0 = Math.floor((s.y - h) / CELL), y1 = Math.floor((s.y + h) / CELL);
    for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) { const c = grid.get(i * 8192 + j); if (c) for (const r of c) if (r.hp > 0 && Math.abs(r.x - s.x) <= see && Math.abs(r.y - s.y) <= h) fn(r); }
  }
  // what to do now: which ship or rock brings the most for the time it takes, and is it time to get out of here?
  function plan(R, s, D) {
    const ai = s.ai, S = GS.STYLES[ai.style], G = GS.GOALS[ai.goal], K = GS.SMART, m = edge(R, s);
    ai.think = D.think * (0.7 + R.rnd() * 0.6);
    growUp(R, s, D);
    const hk = share(s), me = might(s), dps = punch(s), rg = GS.range(s), sp = GS.moveSpeed(s), off = K.guess * (1 - ai.sk), fresh = R.t - s.lastT < 2.5;
    const hitBy = s.last != null && fresh ? s.last : null, thr = ai.thr; thr.length = 0;
    let foe = null, bv = 0, bo = 0, fs = false, danger = 0, hot = 0;
    for (const o of R.ships) {
      if (o === s || o.dead || truce(s, o)) continue;
      const ddx = spot(o).x - s.x, ddy = spot(o).y - s.y; if (Math.abs(ddx) > 420 || Math.abs(ddy) > 420) { if (o.id !== hitBy) continue; }
      const d = hyp(ddx, ddy), sees = GS.inSight(s, o, D.see), hit = o.id === hitBy, ear = !sees && !hit && heard(R, s, o, D.see);
      if (!sees && !hit && !ear) continue;
      const th = might(o) * (1 + (mix(s.id, o.id) - 0.5) * off), odds = me / (me + th), busy = o.last != null && o.last !== s.id && R.t - o.lastT < 2;
      if (sees || hit) { const w = (1 - odds) * Math.min(1.2, 150 / (d + 1)) * (hit ? 1.4 : 1) * (busy && !hit ? 0.5 : 1) * ((GS.CLS[o.cls].spikes || GS.CLS[o.cls].moon) && d < 130 ? 1.3 : 1); thr.push(o, w); if (d < 190 || hit) { danger += w; if (w > hot) hot = w; } }
      if (o.shield > 0 || s.shield > 1.5) continue; // a shielded ship can't be hurt, and its own shield is better spent on rocks
      const L = o.lvl || 1, hp = (60 + 10 * L) * GS.CLS[o.cls].hull * share(o), time = hp / dps * 1.7 + Math.max(0, d - rg * 0.7) / (sp * 0.6) + 1.5;
      let v = (GS.KILL.base + GS.KILL.share * o.xp) * odds * odds / time * G.fight;
      v *= 1 + G.weak * (1 - share(o)); if (o === R.top) v *= 1 + G.top + (o === front(R) ? GS.RACE.keen : 0) + (sent(R, s, o) ? GS.RACE.keen : 0); if (busy) v *= 1 + G.busy; if (Math.abs(odds - 0.5) < 0.1) v *= 1 + G.even;
      if (G.home) v *= hyp(o.x - ai.hx, o.y - ai.hy) < K.home ? 1.6 : 0.6;
      if (ear) v *= GS.SENSE.ear; if (o === R.you && R.D.you) v /= R.D.you;
      if (hit) v *= 1 + S.grudge; if (o.id === ai.grudge && R.t < ai.grudgeT) v *= 1.5; if (o.id === ai.foe) v *= 1.6;
      const prized = R.hunted.length > 0 && R.hunted.includes(o); if (prized) v *= GS.BOUNTY.keen; else if (!hit && decent(R, s, o)) v *= 0.02; // (K10-V)
      if (odds < G.sure - (prized || sent(R, s, o) ? 0.2 : 0) - (o.id === ai.foe ? 0.08 : 0) && !(share(o) < 0.25 && hk > 0.5)) v *= 0.04;
      if (v > bv) { bv = v; foe = o; bo = odds; fs = sees; }
    }
    // the best rock: XP for the time it takes to get there and break it (not next to a ship that scares it)
    let rock = null, rv = 0; const spk = !!GS.CLS[s.cls].spikes, z = GS.reach(R, s), prey = ai.mend || (foe && R.hunted.includes(foe)) ? null : quarry(R, s);
    if (!prey) rocksSeen(R, s, D.see, (r) => {
      if (bars(R, s, r) || (r.o | 0) > z + 1) return; // (K10-S) its shots do not go in there
      const W = GS.ROCKS[r.k], d = hyp(r.x - s.x, r.y - s.y), tk = r.hp / dps * 1.2 + Math.max(0, d - (spk ? 10 : Math.min(rg * 0.7, 90))) / sp + 0.4;
      if (spk && ((r.o | 0) > z || (!m && (r.x < 4 || r.y < 4 || r.x > R.A.w - 4 || r.y > R.A.h - 4)))) return;
      let v = W.xp / tk; if (r.met || r.k === 'comet') v *= G.rare; if (tk > 14) v *= 0.3; if (r === ai.rock) v *= 1.3;
      if (danger > 0.3) for (let i = 0; i < thr.length; i += 2) if (thr[i + 1] > 0.3 && hyp(thr[i].x - r.x, thr[i].y - r.y) < 130) v *= 0.25;
      if (v > rv) { rv = v; rock = r; }
    });
    if (rock !== ai.rock) { ai.rock = rock; if (rock) ai.rockT = R.t + D.react[0] * 0.7; }
    // someone new: it takes a moment, as before (longer when the hit came out of nowhere)
    if (foe) {
      const hit = foe.id === hitBy && s.lastT > ai.hitSeen; if (ai.foe !== foe.id) { ai.react = D.react[0] + R.rnd() * (D.react[1] - D.react[0]); ai.on = 0; ai.earT = R.t; }
      if (hit) { if (!fs && ai.mode !== 'fight') ai.react = Math.max(ai.react, D.react[1] + (ai.q.startle || 0)); ai.hitSeen = s.lastT; }
      const ear = !fs && foe.id !== hitBy; if (!ear) ai.earT = R.t;
      if (ear && R.t - ai.earT > GS.SENSE.look) { ai.deaf = foe.id; ai.deafT = R.t + GS.SENSE.deaf; ai.foe = null; ai.memT = -99; foe = null; }
      else {
        ai.foe = foe.id; if (fs) { const p = look(ai, foe, R.t); ai.memX = p.x; ai.memY = p.y; } else if (ear) { ai.memX = foe.x + gauss(R) * GS.SENSE.blur; ai.memY = foe.y + gauss(R) * GS.SENSE.blur; } else { ai.memX = foe.x + gauss(R) * 25; ai.memY = foe.y + gauss(R) * 25; }
        ai.memT = R.t;
      }
    } else if (ai.foe != null && R.t - ai.memT > D.mem) ai.foe = null;
    // run, fight or mine
    const ff = cl(D.flee + G.flee - K.brave * (1 - R.D.smart), 0.1, 0.6); if (hk < ff) ai.mend = true; else if (hk >= Math.max(ff + 0.15, S.heal)) ai.mend = false;
    if (R.t >= ai.lapseT && R.rnd() < D.slip * 0.2) ai.lapseT = R.t + (ai.q.lapse || 1) * (0.6 + R.rnd() * 0.8);
    const near = thr.length > 0 && hot > 0.15, losing = hitBy != null && foe && bo < G.sure - K.mend, swarmed = danger > 1.15 + 0.5 * (ai.q.nerve || 0);
    let want = 'farm';
    if (s.shield > 1.5) want = 'farm'; else if (near && ((ai.mend && danger > 0.2) || losing || swarmed)) want = 'flee'; else if (foe && !ai.mend && bv > rv * G.rock * (ai.mode === 'fight' ? 0.6 : 1) && R.t >= ai.lapseT) want = 'fight';
    const must = want === 'flee' || (ai.mode === 'fight' && !foe);
    if (want !== ai.mode && (must || R.t >= ai.modeT)) { ai.mode = want; ai.modeT = R.t + (ai.q.hold || 1) * (0.5 + R.rnd() * 0.5); }
    if (ai.mode === 'fight' && ai.foe == null) ai.mode = 'farm';
    ai.odds = bo;
    if (ai.mode === 'farm' && prey) { ai.trip = 0; ai.wx = prey.x; ai.wy = prey.y; } // (K10-V) there is a bounty: off to it
    else if (ai.mode === 'farm' && !ai.rock) wander(R, s, G, m); else if (ai.mode === 'farm' && m && G.far && !ai.trip && !GS.outside(R, s)) wander(R, s, G, m);
    if (!m) ai.trip = 0; ai.wx = cl(ai.wx, 30 - m, R.A.w - 30 + m); ai.wy = cl(ai.wy, 30 - m, R.A.h - 30 + m); // (only where it may go)
    if (R.t >= ai.strafeT) { ai.strafe = -ai.strafe; ai.strafeT = R.t + ai.q.weave * (0.5 + R.rnd() * 0.8); }
    const T = ai.mode === 'farm' ? ai.rock : R.byId[ai.foe], td = T ? hyp(T.x - s.x, T.y - s.y) : 0, tv = T ? hyp(T.vx || 0, T.vy || 0) : 0;
    ai.err += (gauss(R) * D.aim * (1 + td / 240 + tv / 130) * (1 + K.wild * (1 - R.D.smart)) * (1 - K.track * R.D.smart * Math.min(1, ai.on / 3)) - ai.err) * 0.6;
  }
  // nothing to do here: where to look next. Each goal has its own idea of a good place
  function wander(R, s, G, m) {
    const ai = s.ai, there = hyp(ai.wx - s.x, ai.wy - s.y) < 45;
    if (m && G.far && !GS.outside(R, s) && !ai.mend && !ai.trip && R.t >= (ai.outT || 0)) { // out to the outer belt
      if (R.rnd() < 0.5 * G.far) {
        const d = [s.x, R.A.w - s.x, s.y, R.A.h - s.y], k = d.indexOf(Math.min(...d)), f = m * (m > R.out ? 0.4 + R.rnd() * 0.5 : 0.2 + R.rnd() * 0.5), j = (R.rnd() - 0.5) * 300; ai.trip = R.t + GS.OUT.trip;
        ai.wx = k === 0 ? -f : k === 1 ? R.A.w + f : cl(s.x + j, 0, R.A.w); ai.wy = k === 2 ? -f : k === 3 ? R.A.h + f : cl(s.y + j, 0, R.A.h); return;
      }
      ai.outT = R.t + GS.OUT.wait[0] * (0.5 + R.rnd());
    }
    if (ai.trip && (R.t > ai.trip || GS.outside(R, s))) { ai.trip = 0; ai.outT = R.t + GS.OUT.wait[0] + R.rnd() * (GS.OUT.wait[1] - GS.OUT.wait[0]); }
    if (!there && !(G.home && hyp(ai.wx - ai.hx, ai.wy - ai.hy) > GS.SMART.home)) return;
    const o = m && GS.outside(R, s) ? m : 0;
    if (G.home) { ai.wx = cl(ai.hx + (R.rnd() - 0.5) * 2 * GS.SMART.home, 40, R.A.w - 40); ai.wy = cl(ai.hy + (R.rnd() - 0.5) * 2 * GS.SMART.home, 40, R.A.h - 40); }
    else if (G.top > 1 && R.top && R.top !== s && s.lvl > 12) { ai.wx = cl(R.top.x + (R.rnd() - 0.5) * 300, 40, R.A.w - 40); ai.wy = cl(R.top.y + (R.rnd() - 0.5) * 300, 40, R.A.h - 40); } // (the map shows everyone where the ships are)
    else { ai.wx = 60 - o + R.rnd() * (R.A.w + 2 * o - 120); ai.wy = 60 - o + R.rnd() * (R.A.h + 2 * o - 120); }
  }
  // where to fly: it weighs the 8 directions of the keys (and letting go) by where it wants to be and what would hit it there
  const WAYS = [[0, 0], [1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071], [-1, 0], [-0.7071, -0.7071], [0, -1], [0.7071, -0.7071]], inc = [];
  function steer(R, s, D) {
    const ai = s.ai, C = GS.CLS[s.cls], K = GS.SMART, r0 = C.r, sp = GS.moveSpeed(s) * GS.boostNow(s), m = edge(R, s), rg = GS.range(s), spk = !!C.spikes, hk = share(s);
    let wx = 0, wy = 0, boostIt = false; const fuel = s.fuel / GS.boostMax(s);
    const o = ai.foe != null ? R.byId[ai.foe] : null, seen = !!o && !o.dead && GS.inSight(s, o, D.see);
    if (ai.mode === 'flee') {
      for (let i = 0; i < ai.thr.length; i += 2) { const q = ai.thr[i], ex = s.x - q.x, ey = s.y - q.y, d = hyp(ex, ey) || 1, w = ai.thr[i + 1] / (40 + d); wx += ex / d * w; wy += ey / d * w; if (d < 150 && (hk < 0.5 || d < 90)) boostIt = true; }
      // not into a corner: the closer a wall, the more it turns along it
      const lx = s.x + m, rx = R.A.w + m - s.x, ty = s.y + m, by = R.A.h + m - s.y, q = hyp(wx, wy) || 1; wx /= q; wy /= q;
      if (Math.min(lx, rx) < 90) { wx += lx < rx ? 0.9 : -0.9; wy += (ty < by ? 0.6 : -0.6); } if (Math.min(ty, by) < 80) { wy += ty < by ? 0.9 : -0.9; wx += (lx < rx ? 0.6 : -0.6); }
      wx += -wy * 0.35 * ai.strafe; wy += wx * 0.35 * ai.strafe;
    } else if (ai.mode === 'fight' && o) {
      const tx = seen ? spot(o).x : ai.memX, ty = seen ? spot(o).y : ai.memY, ex = tx - s.x, ey = ty - s.y, d = hyp(ex, ey) || 1, F = GS.CLS[o.cls];
      // how far away it likes to be: at its own reach, just past theirs if it shoots further, and in close on a ship that is nearly gone
      let want = spk ? 0 : C.drones && !C.guns.length ? Math.min(GS.droneReach(s) * 0.8, 150) : Math.min(rg * ai.reach, D.see * 0.8);
      if (!spk && F.spikes) want = Math.max(want, 120); else if (!spk && F.moon && !C.moon) want = Math.max(want, GS.moonLen(o) + 50); if (!spk && share(o) < 0.3 && ai.odds > 0.5) want *= 0.6; if (!seen || bars(R, s, o)) want = 0; // (K10-S) it has to fly in to fight a ship inside
      const go = cl((d - want) / 30, -1, 1.2); wx = ex / d * go; wy = ey / d * go;
      if (want > 0 && seen) { wx += -ey / d * ai.weave * ai.strafe; wy += ex / d * ai.weave * ai.strafe; }
      if (seen && ((spk && d > 30 && d < 170) || (share(o) < 0.35 && d > want + 40 && fuel > K.save * (1 - 0.5 * ai.cool)))) boostIt = true;
    } else if (ai.rock && ai.rock.hp > 0 && !(m && ai.trip)) {
      const q = ai.rock, ex = q.x - s.x, ey = q.y - s.y, d = hyp(ex, ey) || 1, want = spk ? 0 : C.drones && !C.guns.length ? 80 : Math.min(rg * 0.7, 75), go = cl((d - want) / 25, -1, 1); wx = ex / d * go; wy = ey / d * go;
      if (!spk && d < want + 30) { wx += -ey / d * 0.35 * ai.strafe; wy += ex / d * 0.35 * ai.strafe; }
      if (d > 110 && fuel > 0.9 && (q.k === 'comet' || q.met || ai.cool < 0.3)) ai.dash = true; if (d < 60 || fuel < K.save) ai.dash = false; if (ai.dash) boostIt = true;
    } else { const ex = ai.wx - s.x, ey = ai.wy - s.y, d = hyp(ex, ey) || 1; wx = ex / d; wy = ey / d; if (fuel > 0.95 && d > 200) ai.dash = true; if (fuel < 0.6) ai.dash = false; if (ai.dash) boostIt = true; }
    // (K10-U) someone burns it with a beam: out of it to the nearer side
    if (!(s.shield > 0.5)) for (let i = 0; i < ai.thr.length; i += 2) { const q = ai.thr[i]; if (q.dead || !q.fire || !GS.CLS[q.cls].beam) continue; const ex = s.x - q.x, ey = s.y - q.y, d = hyp(ex, ey) || 1, w = wrap(Math.atan2(ey, ex) - q.a); if (d > GS.range(q) + 20 || Math.abs(w) > 0.3) continue; const e = (w >= 0 ? 1 : -1) * (0.3 + 0.6 * ai.sk); wx -= ey / d * e; wy += ex / d * e; }
    // what is coming at it. A shot counts once it has been flying for its reaction time, and only if this pilot noticed it
    inc.length = 0; const nt = Math.min(0.97, (K.note + D.dodge) * R.D.smart);
    if (!(s.shield > 0.5)) for (const q of R.shots) { if (q.own === s.id || q.hp <= 0 || (q.cop && q.cop !== s.id)) continue; const x = q.x - s.x, y = q.y - s.y; if (x > 150 || x < -150 || y > 110 || y < -110 || R.t - (q.t0 || 0) < D.lag || x * (q.vx - s.vx) + y * (q.vy - s.vy) > 0 || mix(q.n | 0, s.id) > nt) continue; inc.push(x, y, q.vx, q.vy, r0 + q.r + (q.trap ? 12 : 3), Math.min(K.shots, q.life), Math.min(2.6, 0.9 + 14 * q.dmg / GS.maxHull(s))); }
    if (!spk) { if (grid.of !== R) gridRocks(R); for (const r of nearRocks(s.x, s.y)) if (r.hp > 0) inc.push(r.x - s.x, r.y - s.y, r.vx, r.vy, r0 + r.r + 2, 0.55, 1); }
    for (let i = 0; i < ai.thr.length; i += 2) { const q = ai.thr[i], x = q.x - s.x, y = q.y - s.y, F = GS.CLS[q.cls]; if (q.dead || x * x + y * y > 14400 || (spk && q === o)) continue; inc.push(x, y, q.vx, q.vy, r0 + F.r + (F.spikes ? 14 : F.moon && !C.moon ? GS.moonLen(q) : 6), 0.7, F.spikes ? 2 : 1); }
    for (const q of R.drones) { if (q.own === s.id || q.hp <= 0) continue; const x = q.x - s.x, y = q.y - s.y; if (x * x + y * y < 4900) inc.push(x, y, q.vx, q.vy, r0 + GS.DRONE.r + 2, 0.5, 0.5); }
    let best = 0, bs = -1e9;
    for (let i = 0; i < 9; i++) {
      const W = WAYS[i], vx = W[0] * sp, vy = W[1] * sp; let v = W[0] * wx + W[1] * wy + 0.12 * (W[0] * ai.dx + W[1] * ai.dy) - (i ? 0 : 0.05);
      for (let k = 0; k < inc.length; k += 7) {
        const ux = inc[k + 2] - vx, uy = inc[k + 3] - vy, x = inc[k], y = inc[k + 1], q = ux * ux + uy * uy, tt = q > 1 ? cl(-(x * ux + y * uy) / q, 0, inc[k + 5]) : 0, px = x + ux * tt, py = y + uy * tt, n = inc[k + 4];
        if (px * px + py * py < n * n) v -= inc[k + 6] * (1 - 0.6 * tt / inc[k + 5]);
      }
      const ax = s.x + vx * 0.4, ay = s.y + vy * 0.4; if (ax < 16 - m || ax > R.A.w - 16 + m) v -= 1.2; if (ay < 16 - m || ay > R.A.h - 16 + m) v -= 1.2;
      if (v > bs) { bs = v; best = i; }
    }
    ai.dx = WAYS[best][0]; ai.dy = WAYS[best][1]; ai.boost = boostIt || (bs < -1.2 && fuel > 0.5);
  }
  function flySmart(R, s, dt) {
    const ai = s.ai, C = GS.CLS[s.cls], D = sharp(R, s);
    ai.think -= dt; if (ai.think <= 0) plan(R, s, D);
    ai.steerT -= dt; if (ai.steerT <= 0) { const K = GS.SMART.steer; ai.steerT = (K[0] + (K[1] - K[0]) * (1 - ai.sk) + R.rnd() * 0.04) * (1 + GS.SMART.slow * (1 - R.D.smart)); steer(R, s, D); }
    if (ai.react > 0) ai.react -= dt;
    s.mx = ai.dx; s.my = ai.dy; s.boostIn = !!ai.boost; toHole(R, s, D, true); // (K11-A)
    // what to shoot at: the ship it fights (or that is after it), or else a rock in reach
    const o = ai.foe != null ? R.byId[ai.foe] : null, seen = !!o && !o.dead && GS.inSight(s, o, D.see), rg = GS.range(s), g0 = C.guns[0];
    let tx = s.x + (ai.dx || Math.cos(s.a)) * 60, ty = s.y + (ai.dy || Math.sin(s.a)) * 60, shoot = false, near = 1e9;
    if (seen && ai.mode !== 'farm' && !(o.shield > 0) && !(s.shield > 1.5) && !bars(R, s, o)) {
      // where the shot and the ship meet, from where it saw the ship a beat ago and how it was flying (a ship that weaves is aimed at less far ahead)
      const p = look(ai, o, R.t), h = o.hist[0] || p, sp = C.claw ? GS.ALT.reel.v : GS.shotSpeed(s) * (g0 ? g0.spd : 1), ox = p.t > h.t ? (p.x - h.x) / (p.t - h.t) : p.vx, oy = p.t > h.t ? (p.y - h.y) / (p.t - h.t) : p.vy, f = D.lead, qx = (p.vx * 0.7 + ox * 0.3) * f, qy = (p.vy * 0.7 + oy * 0.3) * f;
      let k = 0; if (g0 || C.claw) for (let i = 0; i < 3; i++) k = hyp(p.x + qx * (D.lag + k) - s.x, p.y + qy * (D.lag + k) - s.y) / sp; k = Math.min(k, 1.4);
      tx = p.x + qx * (D.lag + k); ty = p.y + qy * (D.lag + k); near = hyp(tx - s.x, ty - s.y); shoot = ai.react <= 0 && near < (C.drones && !g0 ? Math.max(190, rg * 1.1) : rg * 1.02); if (shoot) ai.on += dt;
    } else ai.on = Math.max(0, ai.on - dt);
    if (!shoot && ai.rock && ai.rock.hp > 0 && R.t >= (ai.rockT || 0)) { const d = hyp(ai.rock.x - s.x, ai.rock.y - s.y); if (d < (C.drones && !g0 ? Math.max(170, rg) : rg * 0.92)) { tx = ai.rock.x + ai.rock.vx * d / 150; ty = ai.rock.y + ai.rock.vy * d / 150; shoot = true; } }
    const dx = tx - s.x, dy = ty - s.y, want = Math.atan2(dy, dx) + ai.err + Math.sin(R.t * ai.wf + ai.wp) * D.aim * 0.5, turn = D.turn * dt, da = wrap(want - s.a); s.a = wrap(s.a + cl(da, -turn, turn));
    s.fire = shoot && (!!(C.drones && !g0) || !!C.moon || Math.abs(wrap(want - s.a)) < Math.min(D.cone, 0.3));
    if (C.drones) { s.aimX = tx + Math.cos(ai.err * 3) * 6; s.aimY = ty + Math.sin(ai.err * 3) * 6; } else { s.aimX = tx; s.aimY = ty; }
  }

  function fly(R, s, dt) {
    if (GS.smart(R, s)) { flySmart(R, s, dt); return; } // (K10-P)
    const ai = s.ai, C = GS.CLS[s.cls];
    ai.think -= dt; if (ai.think <= 0) think(R, s);
    const D = sharp(R, s); // (K8-O)
    if (ai.react > 0) ai.react -= dt;
    if (ai.dodge > 0) ai.dodge -= dt;
    let tx = ai.wx, ty = ai.wy, mx = 0, my = 0, want = null, shoot = false, keep = 0, seen = false;
    const o = ai.foe != null ? R.byId[ai.foe] : null;
    if ((ai.mode === 'fight' || ai.mode === 'flee') && o) {
      seen = !o.dead && GS.inSight(s, o, D.see); // (K8-O) its sight box
      // (K7-Z) it aims at where it saw the ship a beat ago, carried on along the way it saw it going: a ship that turns
      // fools it until it catches up
      if (seen) { const p = look(ai, o, R.t), t = D.lag + (C.beam ? 0 : hyp(p.x - s.x, p.y - s.y) / (C.claw ? GS.ALT.reel.v : GS.shotSpeed(s) * ((C.guns[0] || {}).spd || 1))); tx = p.x + p.vx * t * D.lead; ty = p.y + p.vy * t * D.lead; }
      else { tx = ai.memX; ty = ai.memY; }
      const far = bars(R, s, o); // (K10-S) its shots do not go in there, so it flies in
      keep = C.keep * (ai.q ? ai.q.range : 1); if (far || (s.cop && !seen)) keep = 0; /* (K10-V: and the police go right to where it was) */ shoot = seen && ai.react <= 0 && !far; // (K9-Y) each likes its own distance
    } else if (ai.mode === 'farm' && ai.rock && ai.rock.hp > 0) {
      tx = ai.rock.x; ty = ai.rock.y; keep = C.keep ? Math.min(C.keep, 70) : 0; shoot = ai.react <= 0 && hyp(tx - s.x, ty - s.y) < GS.range(s) * 0.8;
    } else { keep = 0; }
    const dx = tx - s.x, dy = ty - s.y, d = hyp(dx, dy) || 1;
    if (ai.mode === 'flee') { mx = -dx / d; my = -dy / d; mx += -dy / d * 0.4 * ai.strafe; my += dx / d * 0.4 * ai.strafe; }
    else {
      const go = d > keep + 20 ? 1 : d < keep - 20 ? -1 : 0;
      mx = dx / d * go; my = dy / d * go;
      if (keep > 0 && (ai.mode === 'fight')) { mx += -dy / d * 0.6 * ai.strafe; my += dx / d * 0.6 * ai.strafe; }
    }
    if (ai.dodge > 0) { mx += ai.dvx * 1.6; my += ai.dvy * 1.6; }
    // stay off the edge of the belt
    const eg = 50 - edge(R, s); if (s.x < eg) mx += 1; if (s.x > R.A.w - eg) mx -= 1; if (s.y < eg) my += 1; if (s.y > R.A.h - eg) my -= 1;
    const L = hyp(mx, my); s.mx = L > 1 ? mx / L : mx; s.my = L > 1 ? my / L : my;
    toHole(R, s, D); // (K11-A)
    want = Math.atan2(dy, dx) + ai.err + Math.sin(R.t * ai.wf + ai.wp) * D.aim * 0.5; // a hand is never quite still
    if (ai.mode === 'flee' && !shoot) want = Math.atan2(my, mx);
    const turn = D.turn * dt, da = wrap(want - s.a); s.a = wrap(s.a + cl(da, -turn, turn));
    s.fire = shoot && (!!C.moon || Math.abs(wrap(want - s.a)) < D.cone); // newer pilots fire before they are lined up
    // (K7-X) bots boost to get away, to ram, and to chase a comet
    const hk = s.hull / GS.maxHull(s);
    s.boostIn = (ai.mode === 'flee' && seen && hk < 0.6) || (ai.mode === 'fight' && seen && !!C.spikes && d > 30 && d < 170) || (ai.mode === 'farm' && ai.rock && ai.rock.k === 'comet' && d > 90)
      || (ai.mode === 'fight' && seen && D.g > 0.3 && o.hull / GS.maxHull(o) < 0.4 && d > keep + 40) // (K8-O) a grown bot chases down a hurt ship
      || (!!s.cop && !C.slow && (!seen || d > keep + 60)); // (K10-S; K10-V: Space Police never boost)
    if (C.slow) s.boostIn = false;
    if (C.drones) { s.fire = shoot; s.aimX = tx + Math.cos(ai.err * 3) * 6; s.aimY = ty + Math.sin(ai.err * 3) * 6; } else { s.aimX = tx; s.aimY = ty; }
  }

  // (K7-X) boost: hold to fly faster while there is fuel. Empty = let go and wait for it to refill to the start amount.
  function boost(R, s, dt) {
    const moving = Math.abs(s.mx) + Math.abs(s.my) > 0.1, mx = GS.boostMax(s);
    if (!s.boostIn) s.bEmpty = false;
    const go = s.boostIn && moving && !s.bEmpty && (s.boosting ? s.fuel > 0 : s.fuel >= BO.start);
    if (go) {
      if (!s.boosting) R.events.push({ k: 'boost', id: s.id, x: s.x, y: s.y });
      s.boosting = true; s.bUp = Math.min(1, (s.bUp || 0) + dt / BO.ramp); /* (K10-L) it builds up */ s.fuel = Math.max(0, s.fuel - dt); s.bWait = BO.wait;
      if (s.fuel <= 0) { s.bEmpty = true; s.boosting = false; R.events.push({ k: 'boostOut', id: s.id }); }
    } else {
      s.boosting = false; s.bUp = 0;
      if (s.bWait > 0) s.bWait -= dt; else s.fuel = Math.min(mx, s.fuel + GS.boostRefill(s) * dt);
    }
    if (s.fuel > mx) s.fuel = mx;
  }

  /* ---------- a step ---------- */
  GS.step = function (R, dt) {
    if (R.over) return;
    R.t += dt;
    const c = R.ctl || {}, Y = R.you;
    // you
    if (!Y.dead) {
      if (Y.ai) fly(R, Y, dt);
      else {
        const L = hyp(c.mx || 0, c.my || 0); Y.mx = L > 1 ? c.mx / L : c.mx || 0; Y.my = L > 1 ? c.my / L : c.my || 0;
        if (Number.isFinite(c.ax) && Number.isFinite(c.ay)) { Y.a = Math.atan2(c.ay - Y.y, c.ax - Y.x); Y.aimX = c.ax; Y.aimY = c.ay; }
        const al = GS.altOf(Y.cls), ram = !!al && !!al.ram; Y.alt = !!c.front && !!al && al.how === 'hold'; // (K10-T) right click: c.front: held, c.split: pressed this step
        // (K10-L) a Ram ship's right click flies it at the mouse (with the keys held too, they push it to the side). It slows just
        // before it gets there, so it does not shake on the spot.
        if (ram && c.front && Y.aimX != null) { const dx = Y.aimX - Y.x, dy = Y.aimY - Y.y, d = hyp(dx, dy), f = d < 3 ? 0 : Math.min(1, d / 20) / d, qx = Y.mx + dx * f, qy = Y.my + dy * f, q = hyp(qx, qy); Y.mx = q > 1 ? qx / q : qx; Y.my = q > 1 ? qy / q : qy; }
        Y.fire = !!c.fire || (Y.alt && !ram); Y.grab = c.hold != null ? !!c.hold : !!c.fire; Y.boostIn = !!c.boost; // (the held moves of gun ships shoot by themselves)
        if (c.split) GS.useAlt(R, Y);
        if (c.spend != null) GS.spend(R, Y, c.spend);
        if (c.pick) GS.pick(R, Y, c.pick);
      }
    }
    R.ctl = {}; border(R, dt);
    if (R.D.smart || R.race) { R.top = null; for (const s of R.ships) if (!s.dead && !s.cop && (!R.top || s.xp > R.top.xp)) R.top = s; } // (first on the board)
    if (R.race && (R.raceT -= dt) <= 0) { R.raceT = 1; R.fast = R.ships.filter((s) => s.bot && !s.cop && !s.dead).sort((a, b) => b.xp - a.xp || a.id - b.id).slice(0, GS.RACE.best); chasers(R); } // (K10-Z)
    for (const s of R.ships) {
      if (s.dead && s.cop) continue;
      if (s.dead) { s.respawn -= dt; if (s.respawn <= 0) { spawn(R, s); R.events.push({ k: 'spawn', id: s.id, x: s.x, y: s.y }); } continue; }
      if (s.bot) { fly(R, s, dt); if (!s.cop) botAlt(R, s); } else if (s.ai) botAlt(R, s);
      altStep(R, s, dt); // (K10-T)
      // fly
      boost(R, s, dt);
      const sp = GS.moveSpeed(s) * GS.boostNow(s) * altMove(s), k = s.dashT > 0 ? 0 : Math.min(1, B.accel * (s.boosting ? BO.accel : 1) * dt);
      s.vx += (s.mx * sp - s.vx) * k; s.vy += (s.my * sp - s.vy) * k;
      s.x += s.vx * dt; s.y += s.vy * dt; if (s.dashT > 0 && (s.dashT -= dt) <= 0) { s.vx *= 0.3; s.vy *= 0.3; } // (K10-T)
      const r = GS.CLS[s.cls].r - edge(R, s); // (K10-L) level 50 and up: past the border, to the end of the outer belt
      if (s.x < r) { s.x = r; s.vx = Math.max(0, s.vx); } if (s.x > R.A.w - r) { s.x = R.A.w - r; s.vx = Math.min(0, s.vx); }
      if (s.y < r) { s.y = r; s.vy = Math.max(0, s.vy); } if (s.y > R.A.h - r) { s.y = R.A.h - r; s.vy = Math.min(0, s.vy); }
      if (s.shield > 0) s.shield = Math.max(0, s.shield - dt);
      s.hist.push({ t: R.t, x: s.x, y: s.y, vx: s.vx, vy: s.vy }); while (s.hist.length && s.hist[0].t < R.t - 0.8) s.hist.shift();
      // mend
      s.calm += dt;
      const mh = GS.maxHull(s), was = s.mending; s.hk = s.hull / mh;
      s.mending = s.calm > B.regenWait && s.hull < mh;
      if (s.mending) s.hull = Math.min(mh, s.hull + mh * GS.regenRate(s) * (s.calm > B.regenFast ? B.regenFastX : 1) * dt);
      // (K7-W) mending starts / the hull is whole again, so the screen can show it
      if (s.mending && !was) R.events.push({ k: 'mend', id: s.id });
      else if (was && s.hull >= mh) { s.mending = false; R.events.push({ k: 'mended', id: s.id }); }
      cloak(R, s, dt); fireGuns(R, s, dt); hatchDrones(R, s, dt); t3Step(R, s, dt); // (K11-A: cloak) (K11-L: t3Step)
    }
    wormholes(R, dt); moveDrones(R, dt);
    // rocks drift and spin; comets streak and fade
    for (const r of R.rocks) {
      r.x += r.vx * dt; r.y += r.vy * dt; r.a += r.spin * dt;
      if (r.k === 'comet') { r.life -= dt; if (r.life <= 0 || r.x < -20 || r.y < -20 || r.x > R.A.w + 20 || r.y > R.A.h + 20) r.hp = 0; continue; }
      if (r.met) { // (K10-F) a meteor keeps flying (it wakes up standing still in the Campaign), and stays off the station
        const v = hyp(r.vx, r.vy);
        if (v < 0.5) { r.vx = Math.cos(r.id * 2.4) * r.met; r.vy = Math.sin(r.id * 2.4) * r.met; } else { const w = (v + (r.met - v) * Math.min(1, dt)) / v; r.vx *= w; r.vy *= w; }
        if (R.home) { const dx = r.x - R.home.x, dy = r.y - R.home.y, d = hyp(dx, dy) || 1; if (d < 140) { r.vx += dx / d * 60 * dt; r.vy += dy / d * 60 * dt; } }
      } else { r.vx *= 1 - 0.6 * dt; r.vy *= 1 - 0.6 * dt; r.vx += Math.sin(R.t * 0.3 + r.id) * 1.2 * (r.fast || 1) * dt; r.vy += Math.cos(R.t * 0.27 + r.id) * 1.2 * (r.fast || 1) * dt; } // (K8-N) Gold Nuggets wander quicker
      if (r.o) { keepOut(R, r); continue; } // (K10-L)
      if (r.x < r.r) { r.x = r.r; r.vx = Math.abs(r.vx); } if (r.x > R.A.w - r.r) { r.x = R.A.w - r.r; r.vx = -Math.abs(r.vx); }
      if (r.y < r.r) { r.y = r.r; r.vy = Math.abs(r.vy); } if (r.y > R.A.h - r.r) { r.y = R.A.h - r.r; r.vy = -Math.abs(r.vy); }
    }
    // shots fly
    const far = 10 + (R.far || 0); for (const q of R.shots) { if (q.trap) trap(R, q, dt); if (q.burst && R.t >= q.burst) burst(R, q); q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; if (q.x < -far || q.y < -far || q.x > R.A.w + far || q.y > R.A.h + far) q.life = 0; else if (q.o && GS.area(R, q) < q.o) stopShot(R, q, dt); }
    hooks(R, dt); beams(R, dt); // (K10-U)
    hits(R, dt);
    // clear the popped and spent
    R.shots = R.shots.filter((q) => q.life > 0 && q.hp > 0);
    for (const d of R.drones) if (d.hp <= 0 && !d.bm) { d.bm = 1; const o = R.byId[d.own], K = o && !o.dead && GS.CLS[o.cls].bomb; if (K) droneBomb(R, o, d, K); } // (K11-L) a Hive Empress's popped drone blows up
    R.drones = R.drones.filter((d) => d.hp > 0);
    const before = R.rocks.length; R.rocks = R.rocks.filter((r) => r.hp > 0);
    let have = 0, outN = 0, deepN = 0; for (const r of R.rocks) if (r.o === 2) deepN++; else if (r.o) outN++; else if (r.k !== 'comet') have++; // (K10-L) the outer belt is counted by itself
    // (K10-D) a bigger lobby mines faster, so rocks come back faster too (up to 8 ships: as before)
    if (!R.camp && before) for (let p = 2 * dt * R.rockN / GS.ROCK_COUNT * Math.max(1, R.ships.length / 8); have < R.rockN && p > 0; p--) if (R.rnd() < p && addRock(R, pickRock(R))) have++;
    if (R.out) for (let p = 2 * dt * R.outN / GS.ROCK_COUNT; outN < R.outN && p > 0; p--) if (R.rnd() < p && addOut(R)) outN++;
    if (R.deepN) for (let p = 2 * dt * R.deepN / GS.ROCK_COUNT; deepN < R.deepN && p > 0; p--) if (R.rnd() < p && addOut(R, 2)) deepN++; // (K10-V)
    if (!R.camp) R.cometT -= dt;
    if (R.cometT <= 0) { R.cometT = GS.COMET.every[0] + R.rnd() * (GS.COMET.every[1] - GS.COMET.every[0]); if (!R.rocks.some((r) => r.k === 'comet')) addComet(R); }
    policing(R, dt);
    if (R.inf) comeAndGo(R, dt);
    if (R.merge) merging(R, dt);
    if (R.t >= R.len) { R.over = 'end'; R.events.push({ k: 'end' }); }
  };

  // (K11-L) a Hive Empress's drone blows up: all near it are hurt (not her own drones)
  function droneBomb(R, s, d, K) {
    const dm = GS.droneDmg(s) * K.dmg;
    for (const o of R.ships) { if (o === s || o.dead || o.up || truce(s, o) || (R.camp && o.team === s.team) || shut(R, s, o) || hyp(o.x - d.x, o.y - d.y) - GS.CLS[o.cls].r >= K.r) continue; bare(R, s.id); if (o.shield > 0) continue; hurt(R, o, dm, s.id, 'drone'); }
    for (const o of R.rocks) if (o.hp > 0 && !shut(R, s, o) && hyp(o.x - d.x, o.y - d.y) - o.r < K.r) hurt(R, o, dm, s.id, 'drone');
    for (const e of R.drones) if (e.own !== s.id && e.hp > 0 && !(R.camp && e.team === s.team) && hyp(e.x - d.x, e.y - d.y) < K.r) e.hp -= dm;
    R.events.push({ k: 'droneBomb', id: s.id, x: d.x, y: d.y, r: K.r });
  }
  // (K11-L) a Hailstorm's shot bursts into shrapnel (Barrage: more bits)
  function burst(R, q) {
    q.burst = 0; const s = R.byId[q.own], K = s && GS.CLS[s.cls].hail; if (!K || q.hp <= 0 || q.life <= 0) return;
    const n = K.n + Math.round(GS.barrage(s) * K.nPer), a0 = Math.atan2(q.vy, q.vx), v = hyp(q.vx, q.vy) * 1.1;
    for (let i = 0; i < n; i++) { const a = a0 + (n > 1 ? (i / (n - 1) - 0.5) * 2 * K.a : 0); R.shots.push(Object.assign({}, q, { n: R.nextShot = (R.nextShot | 0) + 1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, dmg: q.dmg * K.bit, hp: q.hp * K.bit, max: q.max * K.bit, life: K.life, r: 2, burst: 0, bit: 1 })); }
    q.life = 0; R.events.push({ k: 'hail', id: s.id, x: q.x, y: q.y });
  }
  // (K10-S) a shot from the outer belt ends at the border: put back to where it crossed (it still hits what is out there on the way)
  function stopShot(R, q, dt) {
    const g = q.o === 2 ? R.out : 0, dx = q.vx * dt, dy = q.vy * dt, x = q.x - dx, y = q.y - dy, w = R.A.w + g, h = R.A.h + g; q.life = 0; // (K10-V) g: which border
    if (GS.area(R, { x, y }) < q.o) { q.hp = 0; return; } // (its gun poked through)
    const f = Math.max(x < -g ? (-g - x) / dx : x > w ? (w - x) / dx : 0, y < -g ? (-g - y) / dy : y > h ? (h - y) / dy : 0); q.x = x + dx * f; q.y = y + dy * f;
    R.events.push({ k: 'hit', x: q.x, y: q.y });
  }

  // (K8-B) Infinite: a bot whose time is up leaves once it is not in a fight (or anyway, a while later), and a new bot
  // flies in a few seconds after, at level 1 with its own name, skill and style
  function comeAndGo(R, dt) {
    for (const s of R.ships.slice()) {
      if (!s.bot || s.cop) continue;
      s.ai.stay -= dt;
      if (s.ai.stay > 0 || (s.ai.mode === 'fight' && !s.dead && s.ai.stay > -GS.INF.late)) continue;
      R.ships.splice(R.ships.indexOf(s), 1); delete R.byId[s.id];
      for (const d of R.drones) if (d.own === s.id) d.hp = 0;
      R.stats.left++; R.events.push({ k: 'leave', id: s.id, name: s.name, team: s.team, x: s.x, y: s.y, dead: s.dead });
      R.joins.push({ t: R.t + GS.INF.gap[0] + R.rnd() * (GS.INF.gap[1] - GS.INF.gap[0]), team: s.team });
    }
    for (let i = R.joins.length - 1; i >= 0; i--) {
      if (R.t < R.joins[i].t) continue;
      const { team } = R.joins.splice(i, 1)[0], s = addShip(R, freshName(R), true, team);
      R.stats.joined++; R.events.push({ k: 'join', id: s.id, name: s.name, team, x: s.x, y: s.y });
    }
  }
  // a name no ship in the round has; (K9-L) when all the names are out, one gets a new number (Vega-42)
  function freshName(R) {
    const used = new Set(R.ships.map((s) => s.name)), free = GS.NAMES.filter((n) => !used.has(n));
    if (free.length) return free[Math.floor(R.rnd() * free.length)];
    for (let i = 0; i < 200; i++) { const n = GS.NAMES[Math.floor(R.rnd() * GS.NAMES.length)].split('-')[0] + '-' + (10 + Math.floor(R.rnd() * 90)); if (!used.has(n)) return n; }
    return 'Pilot-' + R.nextId;
  }
  /* ---------- (K9-L) Merging Universes ---------- */
  GS.mergeGrow = (n, map) => Math.min((GS.MAPS[map] || 0).grow || GS.MERGE.growMax, 1 + GS.MERGE.grow * n); // (K10-S) map: the biggest ones grow less
  function merging(R, dt) {
    const was = R.mergeT; R.mergeT -= dt;
    if (R.mergeT <= GS.MERGE.warn && was > GS.MERGE.warn) R.events.push({ k: 'mergeSoon', s: GS.MERGE.warn });
    if (R.mergeT <= 0) { R.mergeT = R.merge; GS.mergeNow(R); }
  }
  // a pilot that has been flying for a while: its level, its ships on the way and its stat points, spent the way its build does
  function grown(R, s, lvl) {
    s.xp = GS.xpFor(lvl) + Math.floor(R.rnd() * (GS.xpFor(lvl + 1) - GS.xpFor(lvl))); s.peak = s.xp; s.lvl = lvl;
    for (let i = 0; i < 6; i++) { const k = GS.botShip(R, s); if (!k) break; s.cls = k; }
    const W = { st: orderOf(s) }, put = (i) => { const c = GS.statCost(s, i); if (s.st[i] >= GS.statMax(s, i) || c > GS.freePts(s)) return false; s.st[i]++; s.pd[i] += c - 1; return true; }; fitPts(s); // (K11-A) at the price you pay
    for (let n = 0, miss = 0; GS.freePts(s) > 0 && miss < W.st.length; n++) { const i = W.st[n % W.st.length]; if (put(i)) miss = 0; else miss++; s.ai.spent = n + 1; }
    for (let i = 0; i < s.st.length; i++) while (put(i));
    s.hull = GS.maxHull(s); s.gt = gunTimers(s); s.fuel = GS.boostMax(s);
  }
  GS.mergeNow = function (R) {
    const K = GS.MERGE, gone = [], most = Math.max(K.max, Math.min(GS.LOBBY.max, R.lobby + K.bots)); // (K10-D) a big lobby keeps its ships
    // full up: the weakest bots make room (the ones that are out, then the least XP; never you)
    while (GS.crew(R) + R.joins.length + K.bots > most && R.joins.length) R.joins.pop();
    while (GS.crew(R) + K.bots > most) {
      const s = R.ships.filter((q) => q.bot && !q.cop).sort((a, b) => b.dead - a.dead || a.xp - b.xp)[0]; if (!s) break;
      R.ships.splice(R.ships.indexOf(s), 1); delete R.byId[s.id]; for (const d of R.drones) if (d.own === s.id) d.hp = 0; gone.push(s.name);
    }
    // the belt grows to the right and down, so nothing in it moves
    const a = GS.mergeGrow(R.merged, R.map), b = GS.mergeGrow(++R.merged, R.map); R.A = { w: Math.round(R.A.w * b / a), h: Math.round(R.A.h * b / a) };
    let came2 = 0; if (R.out) for (const r of R.rocks) if (r.o) { const z = GS.area(R, r); if (z >= r.o) continue; r.o = z; if (!z) came2++; } // (K10-L) outer rocks the belt grew over are its own now (K10-V: and deep ones the outer belt grew over)
    const want = Math.round(GS.ROCK_COUNT * R.rockX * R.A.w * R.A.h / (A.w * A.h)); for (let i = R.rockN + came2; i < want; i++) addRock(R, pickRock(R)); R.rockN = want;
    if (R.out) { R.outN = GS.outCount(R); let n = 0, n2 = 0; for (const r of R.rocks) if (r.o === 2) n2++; else if (r.o) n++; for (; n < R.outN; n++) addOut(R); if (R.deepN) { R.deepN = GS.deepCount(R); for (; n2 < R.deepN; n2++) addOut(R, 2); } }
    const best = Math.max(K.least, ...R.ships.map((s) => (s.cop ? 0 : s.lvl))), came = [];
    for (let i = 0; i < K.bots; i++) {
      const u = (i + R.rnd()) / K.bots, top = i === K.bots - 1 ? best * (K.top[0] + R.rnd() * (K.top[1] - K.top[0])) : best * K.top[0] * Math.pow(u, K.bend);
      const s = addShip(R, freshName(R), true, 1 + Math.floor(R.rnd() * (GS.TEAMS.length - 1))); grown(R, s, Math.max(1, Math.round(top))); s.from = R.merged; s.fromT = R.t; /* (K10-F) */ came.push(s.id);
    }
    R.stats.merges = (R.stats.merges | 0) + 1;
    R.events.push({ k: 'merge', n: came.length, ids: came, gone: gone.length, ships: GS.crew(R) });
  };
  // (K8-C) the Campaign (camp.js) builds its world with these
  GS._sim = { smarten, gunTimers, hurt: (R, t, dmg, by, how) => hurt(R, t, dmg, by, how), // (K8-F) hazards
    setCls: (R, s, cls) => { turnInto(R, s, cls); R.events.push({ k: 'branch', id: s.id, cls, x: s.x, y: s.y, swap: true }); },
    addShip: (R, name, bot, team) => addShip(R, name, bot, team), addRock: (R, k, at) => addRock(R, k, at), gain: (R, s, n) => gain(R, s, n) };
  // (K8-B) leave an Infinite round (from the Pause menu): it ends now and counts
  GS.leave = (R) => { if (R && !R.over) { R.over = 'left'; R.events.push({ k: 'end' }); } };

  // (K9-X) the speed a ship came in with: kept for a moment, since the first touch already slows it down
  function pace(s, dt) {
    const v = hyp(s.vx, s.vy), p = s.pv || (s.pv = { x: 0, y: 0, t: 0 }); p.t -= dt;
    if (p.t <= 0 || v >= hyp(p.x, p.y)) { p.x = s.vx; p.y = s.vy; p.t = GS.BUMP.hold; }
  }
  // (K10-D) the rocks sorted into squares once a step, so a shot or a ship looks only at the ones close by (with 30 ships and
  // ROCKS: LOADS, looking at all of them took most of a frame). Same order as R.rocks, so nothing plays differently.
  const CELL = 64, grid = new Map(), nr = []; // (wider than the biggest ship and rock touching, with room to be shoved)
  function gridRocks(R) {
    grid.of = R; grid.clear(); const L = R.rocks;
    for (let i = 0; i < L.length; i++) { const r = L[i]; r.gi = i; const k = Math.floor(r.x / CELL) * 8192 + Math.floor(r.y / CELL), c = grid.get(k); if (c) c.push(r); else grid.set(k, [r]); }
  }
  function nearRocks(x, y) {
    nr.length = 0; const cx = Math.round(x / CELL) - 1, cy = Math.round(y / CELL) - 1; // (the four squares round the nearest corner: 32 px or more each way)
    for (let i = cx; i < cx + 2; i++) for (let j = cy; j < cy + 2; j++) { const c = grid.get(i * 8192 + j); if (c) for (const r of c) nr.push(r); }
    if (nr.length > 1) nr.sort((a, b) => a.gi - b.gi);
    return nr;
  }
  // one shot, where it is now, against ships, rocks and drones
  function strike(R, S, q) {
    for (const s of S) { if (s.id === q.own || s.dead || (R.camp && q.team === s.team) || (q.hit && q.hit.includes(s.id)) || (q.cop ? q.cop !== s.id : s.cop && s.cop !== q.own) || (q.o && GS.area(R, s) < q.o) /* (K10-S) */) continue; const rr = GS.CLS[s.cls].r + q.r, dx = s.x - q.x, dy = s.y - q.y; if (dx > rr || dx < -rr || dy > rr || dy < -rr) continue; if (hyp(dx, dy) < rr) { const sh = s.shield > 0; bare(R, q.own); hurt(R, s, q.dmg, q.own, 'shot');
        // (K8-I) Pierce: the shot goes on through with part of its damage (it never hits the same ship twice)
        if (q.pierce > 0 && q.dmg * q.pierce >= 1) { q.dmg *= q.pierce; q.hp *= q.pierce; (q.hit = q.hit || []).push(s.id); } else q.hp = 0; R.events.push({ k: 'hit', x: q.x, y: q.y, ship: true, block: sh }); if (q.slow && !sh && !s.dead) { s.slowT = q.slow; R.events.push({ k: 'slow', id: s.id, x: s.x, y: s.y }); } s.vx += q.vx * 0.03; s.vy += q.vy * 0.03; break; } }
    if (q.hp <= 0) return;
    for (const r of nearRocks(q.x, q.y)) { if (r.hp <= 0 || (q.hit && q.hit.includes(r.id)) || (q.o && GS.area(R, r) < q.o)) continue; const rr = r.r + q.r, dx = r.x - q.x, dy = r.y - q.y; if (dx > rr || dx < -rr || dy > rr || dy < -rr) continue; if (hyp(dx, dy) < rr) { const before = r.hp, md = q.dmg * (q.mine || 1); hurt(R, r, md, q.own, 'shot');
        // (K9-X) Pierce: sometimes a shot goes on through a rock it did not pop, as it does through a ship
        if (md <= before && q.pierce > 0 && q.dmg * q.pierce >= 1 && R.rnd() < GS.rockPierce(q.pierce)) { q.dmg *= q.pierce; q.hp *= q.pierce; (q.hit = q.hit || []).push(r.id); R.events.push({ k: 'pierce', id: q.own, x: q.x, y: q.y }); }
        else q.hp = md > before ? q.hp * (1 - before / md) : 0; r.vx += q.vx * 0.04; r.vy += q.vy * 0.04; R.events.push({ k: 'hit', x: q.x, y: q.y }); break; } }
    if (q.hp <= 0) return;
    for (const d of R.drones) { if (d.own === q.own || d.hp <= 0) continue; const rr = GS.DRONE.r + q.r, dx = d.x - q.x, dy = d.y - q.y; if (dx > rr || dx < -rr || dy > rr || dy < -rr) continue; if (hyp(dx, dy) < rr) { const o = R.byId[d.own], k = d.g && o && GS.CLS[o.cls].alt === 'defend' ? altN(o, 'x') : 1, m = Math.min(q.hp, d.hp / k); d.hp -= q.dmg * k; q.hp -= m; break; } /* (K10-T) k: a drone that defends is tougher against shots */ }
  }
  function hits(R, dt) {
    const S = R.ships.filter((s) => !s.dead && !s.up), BK = GS.BUMP[R.bump] && GS.BUMP[R.bump].name ? GS.BUMP[R.bump] : GS.BUMP[GS.BUMP.def];
    for (const s of S) pace(s, dt);
    gridRocks(R);
    // shot against shot (different owners): both wear down
    const Q = R.shots;
    for (let i = 0; i < Q.length; i++) { const a = Q[i]; if (a.hp <= 0) continue;
      for (let j = i + 1; j < Q.length; j++) { const b = Q[j]; if (b.own === a.own || b.hp <= 0) continue; const rr = a.r + b.r, dx = a.x - b.x; if (dx > rr || dx < -rr) continue; const dy = a.y - b.y; if (dy > rr || dy < -rr) continue; if (hyp(dx, dy) < rr) { const m = Math.min(a.hp, b.hp); a.hp -= m; b.hp -= m; } } }
    for (const s of S) { if (s.fake) for (const q of Q) if (q.own !== s.id && q.hp > 0 && !q.trap && hyp(q.x - s.fake.x, q.y - s.fake.y) < 9) { q.hp = 0; s.fake.n--; R.events.push({ k: 'hit', x: q.x, y: q.y }); } if (!s.dead) moon(R, s, dt); } // (K11-A) a decoy stops a few shots
    flings(R, dt); // (K11-C)
    for (const q of Q) {
      if (q.trap) continue; // (K11-A) (a mine goes off by itself)
      // (K10-D) a fast shot goes further in one step than a rock is wide, so it is looked at in short hops (it used to skip over things)
      const n = Math.min(12, Math.ceil(hyp(q.vx, q.vy) * dt / 5)); if (n < 2) { if (q.hp > 0 && q.life > 0) strike(R, S, q); continue; }
      if (q.hp <= 0) continue; // (a fast one that just ran out, or left the belt, still hits what it crossed on the way)
      // (K10-P) its whole way this step in one box: only the ships that touch the box are looked at in each hop (same hits, less work)
      const x1 = q.x, y1 = q.y, bx = q.x - q.vx * dt / 2, by = q.y - q.vy * dt / 2, bw = Math.abs(q.vx) * dt / 2 + q.r + 1, bh = Math.abs(q.vy) * dt / 2 + q.r + 1, near = [];
      for (const s of S) { const sr = GS.CLS[s.cls].r, dx = s.x - bx, dy = s.y - by; if (dx < bw + sr && dx > -bw - sr && dy < bh + sr && dy > -bh - sr) near.push(s); }
      let k = 1; for (; k <= n; k++) { const f = (n - k) * dt / n; q.x = x1 - q.vx * f; q.y = y1 - q.vy * f; strike(R, near, q); if (q.hp <= 0) break; }
    }
    // drones crash into rocks, ships and other drones
    for (const d of R.drones) {
      if (d.hp <= 0) continue;
      const o = R.byId[d.own], dm = o ? GS.droneDmg(o) * (d.g && o.split && altN(o, 'hit') || 1) * (o.ln ? altN(o, 'hit') : 1) : GS.DRONE.dmg; // (K11-L) the lance hits harder // (K10-V) it hits what it meets in any area
      for (const r of nearRocks(d.x, d.y)) { if (r.hp <= 0) continue; if (hyp(r.x - d.x, r.y - d.y) < r.r + GS.DRONE.r) { hurt(R, r, dm, d.own, 'drone'); d.hp -= GS.ROCKS[r.k].body * 1.5; d.vx *= -0.5; d.vy *= -0.5; break; } }
      if (d.hp <= 0) continue;
      for (const s of S) { if (s.id === d.own || s.dead || (R.camp && d.team === s.team) || (s.cop && s.cop !== d.own)) continue; if (hyp(s.x - d.x, s.y - d.y) < GS.CLS[s.cls].r + GS.DRONE.r) { bare(R, d.own); hurt(R, s, dm, d.own, 'drone'); d.hp -= GS.bodyDmg(s) * 1.5; d.vx *= -0.5; d.vy *= -0.5; break; } }
      if (d.hp <= 0) continue;
      for (const e of R.drones) { if (e === d || e.own === d.own || e.hp <= 0) continue; if (hyp(e.x - d.x, e.y - d.y) < GS.DRONE.r * 2) { d.hp -= dm; e.hp -= dm; } }
    }
    // crashes: a ship against a rock, or two ships. Both take the other's crash damage while they touch, and push apart.
    for (const s of S) {
      if (s.dead) continue;
      const sr = GS.CLS[s.cls].r;
      for (const r of nearRocks(s.x, s.y)) {
        if (r.hp <= 0 || (s.hook && s.hook.on === r)) continue; /* (K10-U) (the rock in its claw) */ const rr = sr + r.r, dx = r.x - s.x, dy = r.y - s.y; if (Math.abs(dx) > rr || Math.abs(dy) > rr) continue;
        const d = hyp(dx, dy); if (d >= rr) continue;
        const nx = d ? dx / d : 1, ny = d ? dy / d : 0, push = (rr - d);
        // (K9-X) the heavier one moves less, and a crash hurts more the faster you came in (a rock does part of that back)
        const ms = GS.shipMass(s), f = BK.weight ? cl(ms / (ms + GS.rockMass(r)) * 1.4, 0.15, 0.95) : 0.7, kn = 300 * dt * BK.knock * (f / 0.7);
        const x = GS.crashX(s.pv.x * nx + s.pv.y * ny + Math.max(0, -(r.vx * nx + r.vy * ny)));
        r.x += nx * push * f; r.y += ny * push * f; s.x -= nx * push * (1 - f); s.y -= ny * push * (1 - f);
        r.vx += nx * kn; r.vy += ny * kn;
        hurt(R, r, GS.bodyDmg(s) * B.crash * dt * x, s.id, 'ram');
        if (r.hp > 0 || r.k === 'comet') hurt(R, s, GS.ROCKS[r.k].body * B.crash * dt * (1 + (x - 1) * GS.BUMP.take), null, 'rock');
        if (s.dead) break;
      }
    }
    for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) {
      const a = S[i], b = S[j]; if (a.dead || b.dead || (a.hook && a.hook.on === b) || (b.hook && b.hook.on === a)) continue; // (K10-U) (a ship in a claw is crushed, not rammed)
      const rr = GS.CLS[a.cls].r + GS.CLS[b.cls].r, dx = b.x - a.x, dy = b.y - a.y; if (Math.abs(dx) > rr || Math.abs(dy) > rr) continue;
      const d = hyp(dx, dy); if (d >= rr) continue;
      const nx = d ? dx / d : 1, ny = d ? dy / d : 0, push = rr - d;
      // (K9-X) the lighter ship is shoved further; each ship hits harder the faster it flew at the other
      const ma = GS.shipMass(a), mb = GS.shipMass(b), fa = BK.weight ? mb / (ma + mb) : 0.5, fb = 1 - fa, kn = 80 * BK.knock;
      const xa = GS.crashX(a.pv.x * nx + a.pv.y * ny), xb = GS.crashX(-(b.pv.x * nx + b.pv.y * ny));
      a.x -= nx * push * fa; a.y -= ny * push * fa; b.x += nx * push * fb; b.y += ny * push * fb;
      a.vx -= nx * kn * fa; a.vy -= ny * kn * fa; b.vx += nx * kn * fb; b.vy += ny * kn * fb;
      // (K10-P) a shielded ship that flies into another one loses its shield (the one that came in faster); one that is rammed keeps it.
      // With a shield it does no crash damage either.
      const va = a.pv.x * nx + a.pv.y * ny, vb = -(b.pv.x * nx + b.pv.y * ny); if (a.shield > 0 && va > 40 && va > vb) a.shield = 0; else if (b.shield > 0 && vb > 40 && vb > va) b.shield = 0;
      if (truce(a, b)) continue; // (K10-S) (they just bump)
      const da = GS.bodyDmg(b) * B.crash * dt * B.shipCrash * xb, db = GS.bodyDmg(a) * B.crash * dt * B.shipCrash * xa; // (K8-M) rams hurt more (was x2)
      if (va > 40 && va > vb) attack(R, a, b); else if (vb > 40 && vb > va) attack(R, b, a); // (K10-Z) the one that came in faster started it
      if (!(b.shield > 0)) hurt(R, a, da, b.id, 'ram', true); if (!(a.shield > 0)) hurt(R, b, db, a.id, 'ram', true);
      R.events.push({ k: 'crash', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    }
  }

  /* ---------- the board and the result ---------- */
  GS.board = (R) => R.ships.filter((s) => !s.cop).sort((a, b) => b.xp - a.xp || a.id - b.id);
  // (K10-S) which ships the board shows, and how. want: 'all', 'ten' or 'five' (and you); room: the height it has (HUD px); most: the
  // most rows in normal letters (a long list in those would cover your ship); turn: counts up now and then, to turn the pages when not all fit. { rows, h: a row's height (8, or 6 in small letters), cols, lines, page, pages }
  GS.boardFit = function (B, you, want, room, most, turn) {
    const top = (n) => { const L = B.slice(0, n); if (!L.includes(you)) L.push(you); return L; }, L = want === 'five' ? top(5) : want === 'ten' ? top(10) : B, n = L.length;
    const big = Math.max(6, Math.min(most, Math.floor((room - 13) / 8))), small = Math.max(8, Math.floor((room - 14) / 6));
    if (n <= big) return { rows: L, h: 8, cols: 1, lines: n, page: 0, pages: 1 };
    if (n <= small) return { rows: L, h: 6, cols: 1, lines: n, page: 0, pages: 1 };
    if (n <= small * 2) return { rows: L, h: 6, cols: 2, lines: Math.ceil(n / 2), page: 0, pages: 1 };
    const rest = L.filter((s) => s !== you), per = small * 2 - 1, pages = Math.ceil(rest.length / per), page = turn % pages; // (you are on every page, in your place: on top when you are first)
    return { rows: rest.slice(page * per, page * per + per).concat(you).sort((a, b) => B.indexOf(a) - B.indexOf(b)), h: 6, cols: 2, lines: small, page, pages };
  };
  GS.result = function (R) {
    const B2 = GS.board(R), rank = B2.indexOf(R.you) + 1;
    return { rank, of: B2.length, score: Math.round(R.you.peak), now: Math.round(R.you.xp), top: rank === 1, lvl: Math.max(R.stats.bestLvl, R.you.lvl), pops: R.stats.popsBy, downs: R.stats.pops, rocks: R.stats.rocks, comets: R.stats.comets, classes: Object.keys(R.stats.classes), inf: R.inf, time: Math.floor(R.t + 1e-6), left: R.stats.left, joined: R.stats.joined };
  };
  // a whole round with a bot flying your ship too (for tests and checks)
  GS.playOut = function (seed, diff, len) {
    const R = GS.makeRound({ seed, diff, len: len || 120, auto: true });
    let n = 0; while (!R.over && n < 60 * 60 * 30) { GS.step(R, GS.DT); R.events.length = 0; n++; }
    return { R, ticks: n, over: R.over };
  };

  // the HUD options from a save, made safe (an old or broken save gets the normal HUD)
  GS.hudOpts = function (o) {
    o = o || {}; const n = (v, len, d) => (Number.isInteger(v) && v >= 0 && v < len ? v : d);
    const r = { size: n(o.hudSize, GS.HUD.sizes.length, GS.HUD.def.size), see: n(o.hudSeeP, GS.HUD.seeMax + 1, GS.HUD.see[n(o.hudSee, GS.HUD.see.length, 0)]), /* (K10-F) a % now; an old save's step still counts */ stats: ['always', 'points', 'off'].includes(o.hStats) ? o.hStats : 'always' };
    // (K8-I) tips: how much the stat and ship tips say (full, short = just the numbers, off); blink: the gold edge on the stats
    // panel and ship picker when there is something to pick (on = blinks, steady = always lit, off = never)
    r.tips = ['full', 'short', 'off'].includes(o.hTips) ? o.hTips : 'full'; r.blink = ['on', 'steady', 'off'].includes(o.hBlink) ? o.hBlink : GS.HUD.def.blink;
    for (const [k] of GS.HUD.parts) r[k] = o[k] !== false;
    for (const [k, , ch] of GS.HUD.picks) r[k] = ch.includes(o[k]) ? o[k] : GS.HUD.def[k] || ch[0]; // (K8-K) a missing or broken value gets the normal one (K11-B: GS.HUD.def)
    r.uni = GS.UNI.picks.includes(o.hUni) ? o.hUni : GS.UNI.picks[0]; // (K10-F)
    { const [k, ch] = GS.HUD.boardN; r[k] = ch.includes(o[k]) ? o[k] : ch[0]; } // (K10-S)
    // (K9-L) each piece's own place, size and look: only what is set and safe is kept
    r.el = {}; const E = o.hudEl && typeof o.hudEl === 'object' ? o.hudEl : {}, fr = (v) => typeof v === 'number' && v >= 0 && v <= 1;
    for (const [id] of GS.HUD.els) {
      const has = !!E[id] && typeof E[id] === 'object', e = has ? E[id] : GS.HUD.defEl[id], q = {}; if (!e) continue; // (K11-B) a piece you never changed has the normal look (GS.HUD.defEl)
      if (fr(e.x) && fr(e.y)) { q.x = e.x; q.y = e.y; }
      if (typeof e.k === 'number' && e.k >= GS.HUD.elK[0] && e.k <= GS.HUD.elK[1] && Math.round(e.k * 100) !== 100) q.k = Math.round(e.k * 100) / 100; // (K10-F) any 1%
      if (Number.isInteger(e.a) && e.a > 0 && e.a <= GS.HUD.elA[1]) q.a = e.a;
      if (GS.HUD.elS.includes(e.s) && e.s !== 'normal') q.s = e.s;
      if (Number.isInteger(e.c) && e.c > 0 && e.c < GS.HUD.elC.length) q.c = e.c;
      if (has || Object.keys(q).length) r.el[id] = q; // (K11-B) {}: you set it back to plain (kept, so the normal look does not come back)
    }
    r.z = GS.HUD.sizes[r.size].z; r.alpha = 1 - r.see / 100;
    return r;
  };

  // (K10-L) a mark's settings from a save, made safe. w: 'kill' or 'level'
  GS.markOpts = function (o, w) {
    o = o || {}; const K = GS.MARK, M = K[w], e = o[M.save[1]] && typeof o[M.save[1]] === 'object' ? o[M.save[1]] : {}, D = M.def;
    const pick = (L, v, d) => (L.some((q) => q[0] === v) ? v : d), int = (v, n, d) => (Number.isInteger(v) && v >= 0 && v < n ? v : d);
    const id = pick(M.styles, o[M.save[0]], M.styles[0][0]), st = M.styles.find((q) => q[0] === id), col = int(e.col, K.cols.length, D.col);
    return { id, on: id !== 'off', name: st[1], pic: K.pics[id] || null, col, css: K.cols[col][1] || st[2] || '#ffffff', size: int(e.size, K.sizes.length, D.size), gap: int(e.gap, K.gapMax + 1, D.gap), time: int(e.time, K.times.length, D.time),
      place: pick(K.places, e.place, D.place), move: pick(K.moves, e.move, D.move), text: pick(M.texts, e.text, D.text), when: pick(M.whens, e.when, D.when), snd: pick(K.snds, e.snd, D.snd) };
  };
  // (K10-P) FULL STAT NEWS from a save, made safe, and what it says (st: the stat's name; cost: points a step)
  GS.fullOpts = function (o) {
    const K = GS.FULL, e = o && o[K.save] && typeof o[K.save] === 'object' ? o[K.save] : {}, D = K.def, M = GS.MARK;
    const pick = (L, v, d) => (L.some((q) => q[0] === v) ? v : d), int = (v, n, d) => (Number.isInteger(v) && v >= 0 && v < n ? v : d);
    const look = pick(K.looks, e.look, D.look), col = int(e.col, M.cols.length, D.col);
    return { look, on: look !== 'off', col, css: M.cols[col][1] || '#ffffff', time: int(e.time, K.times.length, D.time), when: pick(K.whens, e.when, D.when), snd: pick(M.snds, e.snd, D.snd) };
  };
  const points = (n) => n + (n === 1 ? ' POINT' : ' POINTS');
  GS.fullText = function (look, st, cost) {
    const a = st.toUpperCase() + ' IS FULL', p = points(cost);
    return look === 'two' ? [a, 'GO ON FOR ' + p] : look === 'one' ? [a + ': ' + p + ' A STEP'] : [st.toUpperCase() + ' +: ' + p];
  };
  // (K10-S) the price of this stat just went up (K11-A: at: how many points it has now)
  GS.dearText = function (look, st, cost, at) { const a = st.toUpperCase() + ' HAS ' + at, p = points(cost); return look === 'two' ? [a, 'A STEP COSTS ' + p + ' NOW'] : look === 'one' ? [a + ': ' + p + ' A STEP'] : [st.toUpperCase() + ' ' + at + ': ' + p]; };
  // (K10-S) the looks in a save, made safe: what you own, and what you wear of each kind (nothing = the standard look)
  GS.looksClean = function (o) {
    const q = o && typeof o === 'object' ? o : {}, own = GS.LOOKS.map((L) => L.id).filter((id) => Array.isArray(q.own) && q.own.includes(id)), wear = {};
    for (const [k] of GS.LOOK_KINDS) { const id = q.wear && q.wear[k]; if (own.includes(id) && GS.LOOK[id].kind === k) wear[k] = id; }
    return { own, wear };
  };
  // does this level up show the mark? (from, to: your level before and after; ship: a new ship just opened)
  GS.levelMarks = (when, from, to, ship) => (when === 'five' ? Math.floor(to / 5) > Math.floor(from / 5) : when === 'ship' ? !!ship : true);

  // (K9-L) where a piece is drawn on the screen (px). b: its normal box in HUD pixels, z: screen pixels a HUD pixel, e: its own
  // settings. It is kept in the same share of the free room, so it never leaves the screen, whatever its size.
  GS.elPlace = function (b, z, W, H, e) {
    e = e || {}; const c1 = (v) => cl(v, 0, 1), w0 = b.w * z, h0 = b.h * z, k = Math.min(e.k || 1, W / w0, H / h0), w = w0 * k, h = h0 * k;
    const fx = e.x != null ? e.x : W - w0 > 0.5 ? c1(b.x * z / (W - w0)) : 0, fy = e.y != null ? e.y : H - h0 > 0.5 ? c1(b.y * z / (H - h0)) : 0;
    return { x: fx * (W - w), y: fy * (H - h), w, h, k, b };
  };
  GS.bestKey = (diff, inf) => (inf ? 'inf-' : '') + diff;
  // your save: options, best scores, ships flown, rounds
  GS.makeProgress = function (save) {
    const def = () => ({ v: 1, rounds: 0, best: {}, tops: 0, flown: {}, diff: 'normal', len: GS.ROUND.def, map: GS.MAP_DEF, fresh: false, chips: 0, looks: { own: [], wear: {} }, opts: { sound: true, music: true, shake: true, auto: false, hudSee: 0, zoom: 3, hStats: 'always', hBoard: true, hMap: true, hTimer: true, hScore: true, hNames: true } });
    const data = () => { const d = save.get('gs', null); const o = def(); if (!d || typeof d !== 'object') return o; return Object.assign(o, d, { opts: Object.assign(o.opts, d.opts || {}), best: Object.assign({}, d.best || {}), flown: Object.assign({}, d.flown || {}), chips: Number.isFinite(d.chips) && d.chips > 0 ? Math.floor(d.chips) : 0, looks: GS.looksClean(d.looks) }); };
    return {
      data,
      hud() { return GS.hudOpts(data().opts); },
      opt(k, v) { const d = data(); d.opts[k] = v; save.set('gs', d); },
      set(k, v) { const d = data(); d[k] = v; save.set('gs', d); },
      // (K10-S) Galaxy Chips: add some; buy a look (and wear it); wear one you own (id null: the standard look). True when it worked
      chips(n) { const d = data(); d.chips += n; save.set('gs', d); return d.chips; },
      buy(id) { const d = data(), L = GS.LOOK[id]; if (!L || d.looks.own.includes(id) || d.chips < L.cost) return false; d.chips -= L.cost; d.looks.own.push(id); d.looks.wear[L.kind] = id; save.set('gs', d); return true; },
      wear(kind, id) { const d = data(); if (id && !(d.looks.own.includes(id) && GS.LOOK[id].kind === kind)) return false; if (id) d.looks.wear[kind] = id; else delete d.looks.wear[kind]; save.set('gs', d); return true; },
      record(R, res) { const d = data(); d.rounds++; if (res.top) d.tops++; const bk = GS.bestKey(R.diff, R.inf); d.best[bk] = Math.max(d.best[bk] || 0, res.score); if (R.inf) d.longest = Math.max(d.longest || 0, Math.floor(R.t + 1e-6)); for (const c of res.classes) d.flown[c] = true; d.flown.spark = true; save.set('gs', d); return d; },
    };
  };
})(globalThis);
