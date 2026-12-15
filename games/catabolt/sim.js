/* Catabolt - rules and physics (cannon.js). No DOM and no Three.js: the Node tests run this directly.
   A match: cubes come out of the castle gates in waves and roll (tumble) toward you; you throw orbs from the
   catapult. Hard hits wear a cube down (from orbs, other cubes, flying pieces, walls); a broken cube bursts into
   pieces that fly off and can break other cubes. A cube that reaches your base takes Base HP.
   K3-B: six ammo types (bolt, burst, fire, frost, lure, void) and four cube types (red, blue, green, iron). */
(function (root) {
  'use strict';
  const CB = root.CB || (root.CB = {});
  const C = () => root.CANNON;
  const lerp = (a, b, k) => a + (b - a) * k;
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  CB.createMatch = function (o) {
    o = o || {};
    const CANNON = C();
    const campaign = o.level === 'campaign', endless = o.level === 'endless' || campaign; // (K3-R: the Campaign is a siege of endless waves)
    const level = campaign ? { id: 'campaign', name: 'Campaign', diff: 'campaign', waves: [] } : endless ? { id: 'endless', name: CB.ENDLESS.name, diff: 'endless', waves: [] } : CB.LEVELS.find((L) => L.id === o.level) || CB.LEVELS[0];
    const world = new CANNON.World();
    world.gravity.set(0, CB.PHYS.gravity, 0);
    world.broadphase = new CANNON.SAPBroadphase(world);
    world.solver.iterations = 10;
    const mat = { ground: new CANNON.Material('ground'), cube: new CANNON.Material('cube'), orb: new CANNON.Material('orb') };
    const P = CB.PHYS;
    world.addContactMaterial(new CANNON.ContactMaterial(mat.ground, mat.cube, { friction: P.groundFriction, restitution: P.groundBounce }));
    world.addContactMaterial(new CANNON.ContactMaterial(mat.ground, mat.orb, { friction: 0.4, restitution: P.orbBounce }));
    world.addContactMaterial(new CANNON.ContactMaterial(mat.cube, mat.cube, { friction: 0.4, restitution: 0.15 }));
    world.addContactMaterial(new CANNON.ContactMaterial(mat.cube, mat.orb, { friction: 0.3, restitution: 0.3 }));
    const m = {
      world, mat, level, R: rng(o.seed == null ? 7 : o.seed), t: 0, nextId: 1,
      cubes: [], orbs: [], frags: [], statics: [], events: [], kill: [], hits: new Map(), pending: [],
      zones: [], lures: [], holes: [], later: [], ignite: [],  // ice patches, lure bubbles, black holes; cubes to add, cubes to light
      ammo: Object.assign({}, o.ammo || level.ammo || CB.START_AMMO), boltLevel: Math.max(0, Math.min(2, o.boltLevel | 0)),
      baseHp: CB.BASE.hp + (o.baseBonus | 0), baseMax: CB.BASE.hp + (o.baseBonus | 0), endless, wave: 0, restT: endless ? 2 : null, score: 0, kills: 0, combo: 1, comboT: 0, bestCombo: 1, shots: 0, used: {},
      reloadT: 0, over: null, spawns: [],
      // (K3-R) the Campaign: your owned balls are unlimited; upgrades make shots hit harder and the catapult reload faster
      campaign, unlimited: campaign, owned: campaign ? (o.owned || ['bolt']).filter((k) => CB.AMMO[k]) : null,
      dmgMul: campaign ? Math.max(1, +o.dmgMul || 1) : 1, reloadMul: campaign ? Math.max(0.05, Math.min(1, +o.reloadMul || 1)) : 1, hpMul: 1,
    };
    if (campaign) m.wave = Math.max(0, (o.campWave | 0) - 1);
    // the courtyard: ground, the castle front wall, side walls, a back stop behind you, and a few stone pillars
    const ground = new CANNON.Body({ mass: 0, material: mat.ground });
    ground.addShape(new CANNON.Plane());
    ground.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), -Math.PI / 2);
    ground.cb = { kind: 'ground' };
    world.addBody(ground);
    const A = CB.ARENA, W = A.halfWidth;
    const wall = (x, y, z, hx, hy, hz) => { const b = new CANNON.Body({ mass: 0, material: mat.ground }); b.addShape(new CANNON.Box(new CANNON.Vec3(hx, hy, hz))); b.position.set(x, y, z); b.cb = { kind: 'wall' }; world.addBody(b); m.statics.push({ x, y, z, hx, hy, hz }); return b; };
    wall(0, 4, A.back - 1, W + 2, 4, 1);
    wall(-W - 1, 4, (A.back + A.front) / 2, 1, 4, (A.front - A.back) / 2 + 2);
    wall(W + 1, 4, (A.back + A.front) / 2, 1, 4, (A.front - A.back) / 2 + 2);
    wall(0, 2, A.front + 1, W + 2, 2, 1);
    for (const [x, z] of CB.PILLARS) wall(x, 0.9, z, 0.6, 0.9, 0.6);
    // the waves, as a list of single spawns in time order
    for (const w of level.waves) for (let i = 0; i < w.count; i++) m.spawns.push({ t: w.at + i * w.every, gate: w.gate, type: w.type });
    m.spawns.sort((a, b) => a.t - b.t);
    m.total = m.spawns.length;
    // (K6-T) Gem cubes (when the game asks for them: o.gemCubes). Their own list and their own dice, so the level's
    // cubes come out just as before; they are not in "Cubes left", and each comes out before the level's last cube.
    m.gemSpawns = []; m.gemsFound = 0; m.gemOn = !!o.gemCubes && !campaign; m.G = rng(((o.seed == null ? 7 : o.seed) ^ 0x5bd1e995) >>> 0);
    if (m.gemOn && !endless && m.spawns.length) {
      const i = Math.max(0, CB.LEVELS.indexOf(level)), a = m.spawns[0].t + 2, b = Math.max(a, m.spawns[m.spawns.length - 1].t), gates = Object.keys(CB.ARENA.gates);
      for (let k = 0; k < CB.gemCubesFor(i); k++) m.gemSpawns.push({ t: a + m.G() * (b - a), gate: gates[Math.floor(m.G() * gates.length)], gems: CB.gemsFor(i) });
      m.gemSpawns.sort((x, y) => x.t - y.t);
    }
    return m;
  };
  // small stone pillars in the courtyard (lanterns): cubes bump round them
  CB.PILLARS = [[-13, -32], [13, -32], [-19, -14], [19, -14]];

  /* ---------- spawning ---------- */
  // From a gate (at = null), or at a spot with a starting speed (green cubes splitting).
  function spawnCube(m, type, gateId, at) {
    const CANNON = C(), st = CB.CUBES[type], h = st.size / 2;
    const b = new CANNON.Body({ mass: st.mass, material: m.mat.cube, linearDamping: 0.05, angularDamping: 0.1 });
    b.addShape(new CANNON.Box(new CANNON.Vec3(h, h, h)));
    if (at) { b.position.set(at.x, Math.max(h + 0.05, at.y), at.z); b.velocity.set(at.vx || 0, at.vy || 0, at.vz || 0); }
    else {
      const g = CB.ARENA.gates[gateId];
      b.position.set(g.x + (m.R() - 0.5) * Math.max(0, g.w - st.size), h + 0.05, g.z + 1.5);
      b.velocity.set((m.R() - 0.5) * 1.5, 0, 2.5); // it rolls out of the gate
    }
    b.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), m.R() * Math.PI);
    const hp = st.hp * (m.hpMul || 1); // (K3-R: Campaign cubes get tougher every wave)
    const c = { id: m.nextId++, type, body: b, hp, max: hp, alive: true, burnT: 0, iced: false, guardT: at ? m.t + 0.7 : 0, // (split-off cubes get away from the burst first)
      lane: (m.R() - 0.5) * 2 * (CB.ARENA.base.r * 0.8), wobble: m.R() * 6.28, still: 0, born: m.t, lastHitBy: null };
    b.cb = { kind: 'cube', ref: c };
    b.addEventListener('collide', (e) => noteHit(m, b, e.body, e.contact));
    m.world.addBody(b);
    if (CB.CUBES[type].gem) c.gems = (at && at.gems) || CB.gemsFor(0); // (K6-T)
    m.cubes.push(c);
    m.events.push({ type: 'spawn', id: c.id, cube: type, gate: gateId || null });
    return c;
  }
  CB._spawnCube = spawnCube;

  /* ---------- firing ---------- */
  // yaw: radians, 0 = straight at the castle, + = to your left. power: 0..1 (how far you pulled).
  CB.aim = function (yaw, power) {
    const K = CB.CATAPULT, p = Math.max(0, Math.min(1, power));
    const speed = lerp(K.speed[0], K.speed[1], p), pitch = (lerp(K.pitch[0], K.pitch[1], p) * Math.PI) / 180;
    return { x: -Math.sin(yaw) * Math.cos(pitch) * speed, y: Math.sin(pitch) * speed, z: -Math.cos(yaw) * Math.cos(pitch) * speed, speed, pitch };
  };
  CB.ammoLeft = (m, kind) => (m.unlimited ? (m.owned.includes(kind) ? Infinity : 0) : CB.AMMO[kind].unlimited ? Infinity : m.ammo[kind] || 0);
  CB.canFire = (m, kind) => !m.over && m.reloadT <= 0 && CB.ammoLeft(m, kind || 'bolt') > 0;
  CB.fire = function (m, yaw, power, kind) {
    kind = kind || 'bolt';
    if (!CB.AMMO[kind] || !CB.canFire(m, kind)) return null;
    const o = launch(m, CB.CATAPULT.at, yaw, power, kind);
    if (!CB.AMMO[kind].unlimited && !m.unlimited) m.ammo[kind]--;
    m.used[kind] = (m.used[kind] || 0) + 1;
    // (K3-T) every ball has its own reload: the Campaign's from CB.CAMP.balls, the levels' from CB.AMMO (the Bolt orb is slower)
    m.reloadT = m.reloadMax = CB.CATAPULT.reload * m.reloadMul * (m.campaign ? (CB.CAMP.balls[kind] || { reload: 1 }).reload : CB.AMMO[kind].reload || 1); m.shots++;
    m.events.push({ type: 'fire', kind, power, yaw });
    return o;
  };
  // (K3-R) a helper catapult's shot: from its own spot, no reload or ammo of yours (a Bolt orb)
  CB.fireFrom = function (m, at, yaw, power) {
    if (m.over) return null;
    const o = launch(m, at, yaw, power, 'bolt');
    o.helper = true;
    m.events.push({ type: 'helperFire', x: at.x, z: at.z, yaw });
    return o;
  };
  function launch(m, at, yaw, power, kind) {
    const CANNON = C(), A = CB.AMMO[kind], v = CB.aim(yaw, power);
    const b = new CANNON.Body({ mass: A.mass, material: m.mat.orb, linearDamping: A.drag, angularDamping: 0.3 }); // (drag: a rolling orb slows down, so only real hits count)
    b.addShape(new CANNON.Sphere(A.r));
    b.position.set(at.x, at.y, at.z);
    b.velocity.set(v.x, v.y, v.z);
    const o = { id: m.nextId++, kind, body: b, alive: true, born: m.t, rest: 0, went: null, zapped: false };
    b.cb = { kind: 'orb', ref: o };
    // trigger ammo goes off the moment it touches anything (noted here, done after the physics step)
    if (A.trigger) b.addEventListener('collide', () => { if (!o.went && m.t - o.born > 0.02) o.went = { x: b.position.x, y: b.position.y, z: b.position.z }; });
    m.world.addBody(b);
    m.orbs.push(o);
    return o;
  }

  /* ---------- damage ---------- */
  // quiet: no 'hit' event (fire and the void hurt a little every step)
  function hurt(m, c, dmg, x, y, z, by, quiet) {
    if (!c.alive || dmg <= 0 || m.t < c.guardT) return;
    const ar = CB.CUBES[c.type].armor;
    if (ar && ar[by] != null) dmg *= ar[by];
    if (m.dmgMul !== 1 && by !== 'cube' && by !== 'wall' && by !== 'piece') dmg *= m.dmgMul; // (K3-R)
    c.hp -= dmg; c.lastHitBy = by;
    if (by !== 'cube' && by !== 'wall') c.knockT = m.t; // (you set it moving: its own bumps can hurt for a while)
    if (!quiet) m.events.push({ type: 'hit', id: c.id, dmg, x, y, z, by });
    if (c.hp <= 0) killCube(m, c, by);
  }
  CB._hurt = hurt;
  function killCube(m, c, by) {
    if (!c.alive) return;
    c.alive = false;
    m.kill.push(c);
    // combo: kills close together multiply the points (up to x5)
    m.combo = m.comboT > 0 ? Math.min(CB.SCORE.comboMax, m.combo + 1) : 1;
    m.comboT = CB.SCORE.combo; m.bestCombo = Math.max(m.bestCombo, m.combo);
    const st = CB.CUBES[c.type], pts = st.points * m.combo, p = c.body.position;
    m.score += pts; m.kills++;
    if (st.gem) m.gemsFound = (m.gemsFound || 0) + (c.gems | 0); // (K6-T) a broken Gem cube drops its gems
    m.events.push({ type: 'kill', id: c.id, cube: c.type, x: p.x, y: p.y, z: p.z, points: pts, combo: m.combo, by, gems: st.gem ? c.gems | 0 : 0 });
    shatter(m, c);
    pop(m, c);
    // a splitter breaks into smaller cubes that keep its speed and carry on
    if (st.split) {
      const b = c.body, n = st.split.n;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + m.R(), r = st.size * 0.45;
        m.later.push({ type: st.split.into, at: { x: p.x + Math.cos(a) * r, y: p.y + 0.3, z: p.z + Math.sin(a) * r, vx: b.velocity.x * 0.8 + Math.cos(a) * 3, vy: 3 + m.R() * 2, vz: b.velocity.z * 0.8 + Math.sin(a) * 3 } });
      }
      m.total += n;
      m.events.push({ type: 'split', id: c.id, x: p.x, y: p.y, z: p.z, n });
    }
  }
  // the broken cube bursts into pieces that fly off (they are real bodies and can hit other cubes)
  function shatter(m, c) {
    const CANNON = C(), D = CB.DAMAGE, st = CB.CUBES[c.type], b = c.body, s = st.size * 0.42, h = s / 2;
    for (let i = 0; i < D.frags; i++) {
      const f = new CANNON.Body({ mass: D.fragMass, material: m.mat.cube, linearDamping: 0.05 });
      f.addShape(new CANNON.Box(new CANNON.Vec3(h, h, h)));
      const a = (i / D.frags) * Math.PI * 2 + m.R() * 0.6, up = 0.3 + m.R() * 0.6;
      f.position.set(b.position.x + Math.cos(a) * s * 0.6, b.position.y + (m.R() - 0.3) * s, b.position.z + Math.sin(a) * s * 0.6);
      const sp = lerp(D.fragSpeed[0], D.fragSpeed[1], m.R());
      f.velocity.set(b.velocity.x * 0.6 + Math.cos(a) * sp, b.velocity.y * 0.4 + up * sp + 2, b.velocity.z * 0.6 + Math.sin(a) * sp);
      f.angularVelocity.set((m.R() - 0.5) * 20, (m.R() - 0.5) * 20, (m.R() - 0.5) * 20);
      const fr = { id: m.nextId++, body: f, alive: true, born: m.t, type: c.type, size: s, burning: c.burnT > 0 };
      f.cb = { kind: 'frag', ref: fr };
      m.world.addBody(f);
      m.frags.push(fr);
    }
    while (m.frags.length > D.fragMax) dropFrag(m, m.frags[0]); // (oldest pieces go first)
  }
  // A push-and-damage burst round a point: everything within r, stronger closer in. Used by a breaking cube (small),
  // Burst ammo (big), a lure popping and a black hole letting go.
  function blast(m, x, y, z, r, dmg, push, by, skip) {
    for (const o of m.cubes) {
      if (!o.alive || o === skip) continue;
      const q = o.body.position, dx = q.x - x, dy = q.y - y, dz = q.z - z, d = Math.hypot(dx, dy, dz);
      if (d > r) continue;
      const k = 1 - d / r, L = d || 1, mk = Math.min(1, 2.5 / o.body.mass); // (heavy cubes are pushed less)
      o.body.velocity.set(o.body.velocity.x + (dx / L) * push * k * mk, o.body.velocity.y + push * 0.55 * k * mk, o.body.velocity.z + (dz / L) * push * k * mk);
      o.body.angularVelocity.set(o.body.angularVelocity.x + (m.R() - 0.5) * 6 * k, o.body.angularVelocity.y, o.body.angularVelocity.z + (m.R() - 0.5) * 6 * k);
      if (dmg > 0) m.pending.push([o, dmg * k, by]);
    }
    for (const f of m.frags) { const q = f.body.position, dx = q.x - x, dz = q.z - z, d = Math.hypot(dx, q.y - y, dz); if (d < r) { const k = 1 - d / r, L = d || 1; f.body.velocity.set(f.body.velocity.x + (dx / L) * push * k, f.body.velocity.y + push * 0.6 * k, f.body.velocity.z + (dz / L) * push * k); } }
  }
  function pop(m, c) { const P = CB.DAMAGE.pop, p = c.body.position; blast(m, p.x, p.y, p.z, P.r, P.dmg, P.push, 'burst', c); }
  function dropFrag(m, f) { f.alive = false; m.world.removeBody(f.body); m.frags.splice(m.frags.indexOf(f), 1); }

  // The moment two things touch (before the physics bounces them apart), note how hard: the hardest per pair, per
  // step. After the step every hard hit hurts the cubes involved. Fire spreads on any touch.
  function noteHit(m, me, other, eq) {
    if (!other.cb) return;
    const c = me.cb.ref;
    if (other.cb.kind === 'cube' && c.burnT > 0 && other.cb.ref.burnT <= 0) m.ignite.push(other.cb.ref);
    if (other.cb.kind === 'frag' && other.cb.ref.burning && c.burnT <= 0) m.ignite.push(c);
    const v = Math.abs(eq.getImpactVelocityAlongNormal());
    if (v <= CB.DAMAGE.soft) return;
    const key = me.id < other.id ? me.id + ':' + other.id : other.id + ':' + me.id;
    const was = m.hits.get(key);
    if (!was || was.v < v) m.hits.set(key, { v, a: me, b: other });
  }
  function contacts(m) {
    const D = CB.DAMAGE;
    for (const { v, a, b } of m.hits.values()) {
      for (const [me, other] of [[a, b], [b, a]]) {
        if (me.cb.kind !== 'cube') continue;
        const c = me.cb.ref, ok = other.cb.kind;
        // cubes rolling into each other (or a wall) only hurt if one of them was knocked by you just now: chains
        // start with your shot, and cubes never break themselves just by tumbling along
        if (ok === 'cube' || ok === 'wall' || ok === 'ground') { const ko = ok === 'cube' ? other.cb.ref.knockT : -1e9; if (!(m.t - (c.knockT == null ? -1e9 : c.knockT) < D.knocked || m.t - ko < D.knocked)) continue; }
        // static things (ground, walls) hurt by the cube's own weight, and only on a real slam
        const mass = ok === 'ground' || ok === 'wall' ? (v > 7 ? me.mass * 0.5 : 0) : other.mass;
        const dmg = (v - D.soft) * mass * D.k * (ok === 'orb' ? CB.AMMO[other.cb.ref.kind].punch || 1 : ok === 'cube' ? D.cubeHit : ok === 'frag' ? D.fragHit : 1);
        const by = ok === 'orb' ? 'orb' : ok === 'frag' ? 'piece' : ok === 'cube' ? 'cube' : 'wall';
        hurt(m, c, dmg, me.position.x, me.position.y, me.position.z, by);
        if (ok === 'orb') { m.events.push({ type: 'orbHit', x: me.position.x, y: me.position.y, z: me.position.z, v }); zap(m, other.cb.ref, c); }
      }
    }
    m.hits.clear();
  }
  // Bolt lightning (with the upgrade): from the cube a Bolt orb hits, to the nearest others
  function zap(m, o, from) {
    const n = CB.AMMO.bolt.chain.counts[m.boltLevel] || 0;
    if (o.kind !== 'bolt' || o.zapped || !n) return;
    o.zapped = true;
    const Z = CB.AMMO.bolt.chain, p = from.body.position, list = [];
    for (const c of m.cubes) { if (!c.alive || c === from) continue; const d = c.body.position.distanceTo(p); if (d < Z.r) list.push([d, c]); }
    list.sort((x, y) => x[0] - y[0]);
    const pts = [[p.x, p.y, p.z]];
    for (const [, c] of list.slice(0, n)) { const q = c.body.position; pts.push([q.x, q.y, q.z]); m.pending.push([c, Z.dmg, 'zap']); }
    if (pts.length > 1) m.events.push({ type: 'zap', pts });
  }

  /* ---------- ammo going off ---------- */
  function goOff(m, o) {
    const A = CB.AMMO[o.kind], p = o.went || o.body.position, x = p.x, y = Math.max(0.3, p.y), z = p.z;
    if (A.blast) { blast(m, x, y, z, A.blast.r, A.blast.dmg, A.blast.push, 'burst'); m.events.push({ type: 'blast', x, y, z, r: A.blast.r }); }
    if (A.burn) {
      let n = 0;
      for (const c of m.cubes) if (c.alive && c.body.position.distanceTo(new (C().Vec3)(x, y, z)) < A.burn.r) { light(m, c); n++; }
      m.events.push({ type: 'fireball', x, y, z, r: A.burn.r, n });
    }
    if (A.ice) { m.zones.push({ id: m.nextId++, kind: 'ice', x, z, r: A.ice.r, until: m.t + A.ice.time, time: A.ice.time }); m.events.push({ type: 'ice', x, z, r: A.ice.r }); }
    if (A.lure) { m.lures.push({ id: m.nextId++, x, y: 0.9, z, until: m.t + A.lure.time, time: A.lure.time }); m.events.push({ type: 'lure', x, z }); }
    if (A.hole) { m.holes.push({ id: m.nextId++, x, y: 1.4, z, until: m.t + A.hole.time, time: A.hole.time }); m.events.push({ type: 'void', x, z }); }
  }
  function light(m, c) { if (!c.alive) return; if (c.burnT <= 0) m.events.push({ type: 'burn', id: c.id }); c.burnT = Math.max(c.burnT, CB.AMMO.fire.burn.time); }

  /* ---------- cube brains: roll toward the base (or a lure), round things, never stay stuck ---------- */
  function drive(m, c, dt) {
    const st = CB.CUBES[c.type], b = c.body, p = b.position;
    // aim at a point beside the base (each cube has its own lane, drifting a little), so they spread out
    const prog = Math.max(0, Math.min(1, -p.z / 60));
    let tx = c.lane * prog + Math.sin(m.t * 0.4 + c.wobble) * 1.5 * prog, tz = 0;
    // a lure in reach pulls it off course
    let lure = null, ld = CB.AMMO.lure.lure.reach;
    for (const L of m.lures) { const d = Math.hypot(L.x - p.x, L.z - p.z); if (d < ld) { ld = d; lure = L; } }
    if (lure) { tx = lure.x; tz = lure.z; }
    let dx = tx - p.x, dz = tz - p.z; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    if (c.detourT > 0) { c.detourT -= dt; const sx = -dz * c.detourSide, sz = dx * c.detourSide; dx = dx * 0.35 + sx; dz = dz * 0.35 + sz; const L2 = Math.hypot(dx, dz) || 1; dx /= L2; dz /= L2; } // (going round something)
    // on ice: slow, and it slides (less grip on its own rolling)
    c.iced = m.zones.some((z) => z.kind === 'ice' && Math.hypot(z.x - p.x, z.z - p.z) < z.r);
    const slow = c.iced ? CB.AMMO.frost.ice.slow : 1;
    b.angularDamping = c.iced ? 0.02 : 0.1; b.linearDamping = c.iced ? 0.005 : 0.05;
    const onGround = p.y < st.size * 0.95;
    if (onGround && !(lure && ld < 1.2)) {
      // roll: twist round the axis that makes it tip forward (up x direction), up to its top spin
      b.torque.x += dz * st.roll * slow; b.torque.z += -dx * st.roll * slow;
      b.force.x += dx * st.mass * 2.2 * slow; b.force.z += dz * st.mass * 2.2 * slow; // and a little shove so it keeps going
      const w = b.angularVelocity, sp = Math.hypot(w.x, w.y, w.z), cap = st.spin * (c.iced ? 0.5 : 1);
      if (sp > cap) { const k = cap / sp; w.x *= k; w.y *= k; w.z *= k; } // (on ice too: it slows and slides, it doesn't spin up)
    }
    // stuck (against a pillar or a pile): hop and twist out of it (not while it waits at a lure)
    const hv = Math.hypot(b.velocity.x, b.velocity.z);
    c.still = hv < 0.35 && onGround && !lure ? c.still + dt : 0;
    if (c.still > 1.6) {
      c.still = 0; c.lane = (m.R() - 0.5) * 2 * CB.ARENA.base.r;
      c.detourSide = m.R() < 0.5 ? -1 : 1; c.detourT = 1.8; // sidestep for a moment
      b.velocity.set(b.velocity.x - dz * c.detourSide * 3.5, 5, b.velocity.z + dx * c.detourSide * 3.5);
      b.angularVelocity.set((m.R() - 0.5) * 8, (m.R() - 0.5) * 4, (m.R() - 0.5) * 8);
      m.events.push({ type: 'hop', id: c.id });
    }
  }
  // black holes pull everything near them in (cubes, pieces); cubes in the core get ground down
  function holes(m, dt) {
    const H = CB.AMMO.void.hole;
    for (const h of m.holes) {
      for (const c of m.cubes) {
        if (!c.alive) continue;
        const p = c.body.position, dx = h.x - p.x, dy = h.y - p.y, dz = h.z - p.z, d = Math.hypot(dx, dy, dz);
        if (d > H.reach) continue;
        const k = (1 - d / H.reach) * 0.7 + 0.3, L = d || 1;
        c.body.force.x += (dx / L) * H.pull * c.body.mass * k; c.body.force.y += (dy / L) * H.pull * c.body.mass * k * 0.5; // (no lift: cubes are dragged in, not thrown up) c.body.force.z += (dz / L) * H.pull * c.body.mass * k;
        if (d < H.core) hurt(m, c, H.dps * dt, p.x, p.y, p.z, 'void', true);
      }
      for (const f of m.frags) { const p = f.body.position, dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, h.y - p.y, dz); if (d < H.reach) { f.body.force.x += (dx / (d || 1)) * H.pull * f.body.mass; f.body.force.z += (dz / (d || 1)) * H.pull * f.body.mass; f.body.force.y += 6 * f.body.mass; } }
    }
  }

  CB.step = function (m, dt) {
    if (m.over) return;
    m.t += dt;
    if (m.reloadT > 0) m.reloadT -= dt;
    if (m.comboT > 0) { m.comboT -= dt; if (m.comboT <= 0) m.combo = 1; }
    endlessStep(m);
    while (m.spawns.length && m.spawns[0].t <= m.t) { const s = m.spawns.shift(); spawnCube(m, s.type, s.gate); }
    while (m.gemSpawns && m.gemSpawns.length && m.gemSpawns[0].t <= m.t) { const s = m.gemSpawns.shift(), c = spawnCube(m, 'gem', s.gate); c.gems = s.gems; } // (K6-T)
    m.later = m.later || []; m.ignite = m.ignite || [];
    const n = CB.PHYS.sub, h = dt / n;
    for (let k = 0; k < n; k++) {
      for (const c of m.cubes) if (c.alive) drive(m, c, h);
      holes(m, h);
      m.world.step(h);
      contacts(m);
      while (m.pending.length) { const [o, d, by] = m.pending.shift(); const q = o.body.position; hurt(m, o, d, q.x, q.y, q.z, by || 'burst'); }
      while (m.ignite.length) light(m, m.ignite.shift());
    }
    // fire: burning cubes lose hp every step
    const B = CB.AMMO.fire.burn;
    for (const c of m.cubes) if (c.alive && c.burnT > 0) { c.burnT -= dt; const p = c.body.position; hurt(m, c, B.dps * dt, p.x, p.y, p.z, 'fire', true); }
    // ammo that touched something goes off now (outside the physics step)
    for (let i = m.orbs.length - 1; i >= 0; i--) { const o = m.orbs[i]; if (o.went) { goOff(m, o); o.alive = false; m.world.removeBody(o.body); m.orbs.splice(i, 1); } }
    while (m.pending.length) { const [o, d, by] = m.pending.shift(); const q = o.body.position; hurt(m, o, d, q.x, q.y, q.z, by || 'burst'); }
    // lures pop, black holes let go, ice melts
    for (let i = m.lures.length - 1; i >= 0; i--) { const L = m.lures[i]; if (m.t >= L.until) { const P = CB.AMMO.lure.lure; blast(m, L.x, L.y, L.z, P.r, P.dmg, P.push, 'burst'); m.events.push({ type: 'lurePop', x: L.x, z: L.z, r: P.r }); m.lures.splice(i, 1); } }
    for (let i = m.holes.length - 1; i >= 0; i--) { const H = m.holes[i]; if (m.t >= H.until) { const P = CB.AMMO.void.hole; blast(m, H.x, H.y, H.z, P.core * 2.5, 0, P.push, 'void'); m.events.push({ type: 'voidEnd', x: H.x, z: H.z }); m.holes.splice(i, 1); } }
    while (m.pending.length) { const [o, d, by] = m.pending.shift(); const q = o.body.position; hurt(m, o, d, q.x, q.y, q.z, by || 'burst'); }
    for (let i = m.zones.length - 1; i >= 0; i--) if (m.t >= m.zones[i].until) m.zones.splice(i, 1);
    // what is done: broken cubes, cubes at the base, old orbs and pieces
    const A = CB.ARENA;
    for (const c of m.cubes) {
      if (!c.alive) continue;
      const p = c.body.position;
      if (Math.hypot(p.x, p.z) < A.base.r && CB.CUBES[c.type].gem) { c.alive = false; m.kill.push(c); m.events.push({ type: 'gemEscape', id: c.id, x: p.x, y: p.y, z: p.z, gems: c.gems | 0 }); } // (K6-T: no harm done, but its gems are gone)
      else if (Math.hypot(p.x, p.z) < A.base.r) {
        c.alive = false; m.kill.push(c);
        m.baseHp = Math.max(0, m.baseHp - CB.CUBES[c.type].dmg);
        m.events.push({ type: 'breach', id: c.id, cube: c.type, x: p.x, y: p.y, z: p.z, hp: m.baseHp });
      } else if (p.y < -5 || Math.abs(p.x) > A.halfWidth + 6 || p.z < A.back - 6 || p.z > A.front + 6) { c.alive = false; m.kill.push(c); } // (fell out of the world: never counts against you)
    }
    for (const c of m.kill) { m.world.removeBody(c.body); const i = m.cubes.indexOf(c); if (i >= 0) m.cubes.splice(i, 1); }
    m.kill.length = 0;
    // green cubes' pieces join now (outside the physics step)
    while (m.later.length) { const s = m.later.shift(); spawnCube(m, s.type, null, s.at); }
    for (let i = m.orbs.length - 1; i >= 0; i--) {
      const o = m.orbs[i], b = o.body, sp = b.velocity.length();
      o.rest = sp < 1.2 && b.position.y < 1 ? o.rest + dt : 0;
      if (m.t - o.born > CB.AMMO[o.kind].life || o.rest > 1.2 || b.position.y < -5) { if (CB.AMMO[o.kind].trigger) goOff(m, o); o.alive = false; m.world.removeBody(b); m.orbs.splice(i, 1); }
    }
    for (let i = m.frags.length - 1; i >= 0; i--) if (m.t - m.frags[i].born > CB.DAMAGE.fragLife) dropFrag(m, m.frags[i]);
    // the end
    if (m.baseHp <= 0) { m.over = { won: false, reason: 'base' }; m.events.push({ type: 'over', won: false }); }
    else if (!m.endless && !m.spawns.length && !(m.gemSpawns && m.gemSpawns.length) && !m.cubes.length && !m.later.length) { m.over = { won: true, reason: 'cleared' }; m.events.push({ type: 'over', won: true }); }
  };
  CB.remaining = (m) => m.spawns.length + m.cubes.filter((c) => !CB.CUBES[c.type].gem).length; // (K6-T: Gem cubes are extra, not counted)

  /* ---------- Endless (K3-C) ---------- */
  // Wave n: more cubes, closer together, from more gates, with greens and irons mixed in as it goes on.
  CB.endlessWave = function (m, n) {
    const E = CB.ENDLESS, count = Math.round(E.base + E.grow * n), every = Math.max(E.every[1], E.every[0] - E.every[2] * n);
    const gates = n >= E.sides ? ['main', 'left', 'right'] : ['main'], out = [];
    for (let i = 0; i < count; i++) {
      const r = m.R();
      let type = r < 0.3 ? 'blue' : 'red';
      if (n >= E.green && m.R() < 0.15) type = 'green';
      if (n >= E.iron && m.R() < Math.min(0.2, 0.06 + 0.01 * n)) type = 'iron';
      out.push({ t: m.t + 1 + Math.floor(i / gates.length) * every + (i % gates.length) * 0.25, gate: gates[i % gates.length], type });
    }
    return out;
  };
  function endlessStep(m) {
    if (!m.endless || m.spawns.length || m.later.length || m.cubes.length > 2) return;
    if (m.restT == null) { m.restT = m.t + CB.ENDLESS.rest; return; }
    if (m.t < m.restT) return;
    m.restT = null; m.wave++;
    if (m.campaign) m.hpMul = 1 + CB.CAMP.hpGrow * (m.wave - 1);
    const add = CB.endlessWave(m, m.campaign ? Math.min(m.wave, CB.CAMP.capWave) : m.wave);
    m.spawns.push(...add); m.spawns.sort((a, b) => a.t - b.t); m.total += add.length;
    if (m.gemOn && add.length) { const G = CB.GEMCUBE, n = m.wave; if (m.G() < Math.min(G.chanceMax, G.chance + G.chanceGrow * n)) { const a = add[0].t + 1, b = Math.max(a, add[add.length - 1].t), gates = Object.keys(CB.ARENA.gates); m.gemSpawns.push({ t: a + m.G() * (b - a), gate: gates[Math.floor(m.G() * gates.length)], gems: Math.min(G.gemsMax, G.gems + Math.floor(n / 2)) }); m.gemSpawns.sort((x, y) => x.t - y.t); } } // (K6-T)
    m.events.push({ type: 'wave', wave: m.wave, count: add.length });
  }
})(typeof window !== 'undefined' ? window : globalThis);
