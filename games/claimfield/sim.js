/* Claimfield - match rules: land and ropes, buildings, gold, units, combat, bots and win/lose.
   No DOM here, so the soak test can run whole matches in Node. */
(function (root) {
  'use strict';
  const CF = root.CF;
  const TAU = Math.PI * 2;
  const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  const hyp = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

  function rng(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function distSeg(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L));
    return Math.hypot(px - ax - dx * t, py - ay - dy * t);
  }
  const circle = (x, y, r, n) => Array.from({ length: n || 32 }, (_, i) => [x + Math.cos((i / (n || 32)) * TAU) * r, y + Math.sin((i / (n || 32)) * TAU) * r]);

  // Walls are line segments; everything else is a circle. These work for both.
  const isWall = (o) => o.type === 'wall';
  // Distance from a point to the EDGE of a building (0 or less = touching / inside).
  CF.distTo = function (o, x, y) {
    if (isWall(o)) return distSeg(x, y, o.x1, o.y1, o.x2, o.y2) - o.thick / 2;
    return hyp(o.x, o.y, x, y) - (o.r || 6);
  };
  // The point of a building closest to (x, y): where to walk to, or where to shoot.
  function aimPoint(o, x, y) {
    if (!isWall(o)) return [o.x, o.y];
    const dx = o.x2 - o.x1, dy = o.y2 - o.y1, L = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - o.x1) * dx + (y - o.y1) * dy) / L));
    return [o.x1 + dx * t, o.y1 + dy * t];
  }
  CF.aimPoint = aimPoint;

  /* ================= land ================= */

  CF.ownerAt = function (m, x, y) {
    const cx = Math.floor(x / m.cell), cy = Math.floor(y / m.cell);
    if (cx < 0 || cy < 0 || cx >= m.GW || cy >= m.GH) return 0;
    return m.own[cy * m.GW + cx];
  };

  // Fill a polygon into the land grid (scanline). Returns how many cells changed hands.
  function claimPoly(m, id, pts) {
    const c = m.cell;
    let y0 = Infinity, y1 = -Infinity, x0 = Infinity, x1 = -Infinity;
    for (const [x, y] of pts) { if (y < y0) y0 = y; if (y > y1) y1 = y; if (x < x0) x0 = x; if (x > x1) x1 = x; }
    const B = CF.bounds(m), cy0 = Math.max(B.y0 / c, Math.floor(y0 / c)), cy1 = Math.min(B.y1 / c - 1, Math.floor(y1 / c));
    let n = 0;
    const xs = [];
    for (let cy = cy0; cy <= cy1; cy++) {
      const yc = cy * c + c / 2;
      xs.length = 0;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const yi = pts[i][1], yj = pts[j][1];
        if ((yi > yc) !== (yj > yc)) xs.push(pts[i][0] + ((yc - yi) * (pts[j][0] - pts[i][0])) / (yj - yi));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const ca = Math.max(B.x0 / c, Math.ceil((xs[k] - c / 2) / c)), cb = Math.min(B.x1 / c - 1, Math.floor((xs[k + 1] - c / 2) / c));
        for (let cx = ca; cx <= cb; cx++) {
          const idx = cy * m.GW + cx;
          if (m.own[idx] !== id) { m.own[idx] = id; n++; }
        }
      }
    }
    m.dirty.push([Math.max(0, Math.floor(x0 / c) - 1), Math.max(0, cy0 - 1), Math.min(m.GW - 1, Math.floor(x1 / c) + 1), Math.min(m.GH - 1, cy1 + 1)]);
    m.landDirty = true;
    return n;
  }

  // Claim the cells the rope itself runs over. The polygon fill only takes cells whose CENTER is
  // inside, so without this a rope that hugs your border leaves a thin unclaimed strip.
  function claimPath(m, id, pts) {
    const c = m.cell, half = c / 2;
    let n = 0, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / half));
      for (let s = 0; s <= steps; s++) {
        const cx = Math.floor((ax + ((bx - ax) * s) / steps) / c), cy = Math.floor((ay + ((by - ay) * s) / steps) / c);
        if (cx < 0 || cy < 0 || cx >= m.GW || cy >= m.GH) continue;
        const k = cy * m.GW + cx;
        if (m.own[k] !== id) { m.own[k] = id; n++; }
        if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (cy < y0) y0 = cy; if (cy > y1) y1 = cy;
      }
    }
    if (n) { m.dirty.push([Math.max(0, x0 - 1), Math.max(0, y0 - 1), Math.min(m.GW - 1, x1 + 1), Math.min(m.GH - 1, y1 + 1)]); m.landDirty = true; }
    return n;
  }

  // Close thin cracks: a cell with your land on both sides (left+right or up+down, within 2 cells)
  // becomes yours. This fixes the 1-3 cell gaps two claims leave between them, even when the gap
  // leaks out to open land (so it isn't "enclosed").
  function closeGaps(m, id, r) {
    const GW = m.GW, GH = m.GH, own = m.own;
    const x0 = Math.max(0, r[0] - 3), y0 = Math.max(0, r[1] - 3), x1 = Math.min(GW - 1, r[2] + 3), y1 = Math.min(GH - 1, r[3] + 3);
    const at = (x, y) => x >= 0 && y >= 0 && x < GW && y < GH && own[y * GW + x] === id;
    // never take the ground right under an enemy building this way
    const c = m.cell, guard = [];
    for (const b of m.buildings || []) if (b.alive && b.owner !== id && !isWall(b) && b.x > (x0 - 6) * c && b.x < (x1 + 6) * c && b.y > (y0 - 6) * c && b.y < (y1 + 6) * c) guard.push(b);
    const guarded = (x, y) => { for (const b of guard) if (hyp(b.x, b.y, (x + 0.5) * c, (y + 0.5) * c) < b.r + c) return true; return false; };
    let n = 0;
    for (let pass = 0; pass < 2; pass++) {
      const add = [];
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        if (own[y * GW + x] === id || (guard.length && guarded(x, y))) continue;
        const h = (at(x - 1, y) || at(x - 2, y)) && (at(x + 1, y) || at(x + 2, y));
        const v = (at(x, y - 1) || at(x, y - 2)) && (at(x, y + 1) || at(x, y + 2));
        if (h || v) add.push(y * GW + x);
      }
      for (const k of add) own[k] = id;
      n += add.length;
      if (!add.length) break;
    }
    if (n) { m.dirty.push([x0, y0, x1, y1]); m.landDirty = true; }
    return n;
  }

  // Any land fully surrounded by one player's land becomes theirs. This removes the gaps and
  // slivers a loop leaves next to your old border (it can also swallow enemy land you surround).
  // Small pockets squeezed between your land and the map edge are filled too (unless an enemy
  // building stands in them), so nothing is left that you can never claim.
  CF.SLIVER = 220; // cells (6x6 px each): pockets at the map edge up to this size get filled
  let fillSeen = null, fillQueue = null, fillComp = null;
  function fillEnclosed(m, id) {
    const N = m.own.length, GW = m.GW, GH = m.GH, own = m.own;
    if (!fillSeen || fillSeen.length !== N) { fillSeen = new Uint8Array(N); fillQueue = new Int32Array(N); fillComp = new Int32Array(N); }
    const seen = fillSeen, q = fillQueue, comp = fillComp;
    seen.fill(0);
    // cells with an enemy building on them can't be swallowed as an edge pocket
    const blocked = new Set();
    for (const b of m.buildings || []) if (b.alive && b.owner !== id && !isWall(b)) {
      const cx = Math.floor(b.x / m.cell), cy = Math.floor(b.y / m.cell);
      if (cx >= 0 && cy >= 0 && cx < GW && cy < GH) blocked.add(cy * GW + cx);
    }
    let n = 0, x0 = GW, y0 = GH, x1 = -1, y1 = -1;
    for (let s = 0; s < N; s++) {
      if (seen[s] || own[s] === id) continue;
      // flood one patch of not-our land
      let head = 0, tail = 0, edge = false, hasB = false;
      seen[s] = 1; q[tail++] = s;
      while (head < tail) {
        const k = q[head++], x = k % GW;
        comp[head - 1] = k;
        if (x === 0 || x === GW - 1 || k < GW || k >= N - GW) edge = true;
        if (blocked.has(k)) hasB = true;
        if (x > 0 && !seen[k - 1] && own[k - 1] !== id) { seen[k - 1] = 1; q[tail++] = k - 1; }
        if (x < GW - 1 && !seen[k + 1] && own[k + 1] !== id) { seen[k + 1] = 1; q[tail++] = k + 1; }
        if (k >= GW && !seen[k - GW] && own[k - GW] !== id) { seen[k - GW] = 1; q[tail++] = k - GW; }
        if (k < N - GW && !seen[k + GW] && own[k + GW] !== id) { seen[k + GW] = 1; q[tail++] = k + GW; }
      }
      if (edge && (tail > CF.SLIVER || hasB)) continue;
      for (let i = 0; i < tail; i++) {
        const k = comp[i];
        own[k] = id; n++;
        const x = k % GW, y = (k - x) / GW;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    if (n) { m.dirty.push([Math.max(0, x0 - 1), Math.max(0, y0 - 1), Math.min(GW - 1, x1 + 1), Math.min(GH - 1, y1 + 1)]); m.landDirty = true; }
    return n;
  }
  CF._fillEnclosed = fillEnclosed; // for the soak test
  CF._closeGaps = closeGaps;

  // A finished loop: the polygon, the rope line itself, thin cracks, then anything now enclosed.
  function claimLoop(m, id, pts) {
    let n = claimPoly(m, id, pts);
    n += claimPath(m, id, pts);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const c = m.cell;
    n += closeGaps(m, id, [Math.floor(x0 / c), Math.floor(y0 / c), Math.floor(x1 / c), Math.floor(y1 / c)]);
    n += fillEnclosed(m, id);
    return n;
  }
  CF._claimLoop = claimLoop;

  /* ---------- (K4-Q) small helpers for the screen ---------- */
  // Buy up to n of a unit in one go. It stops at the first one that can't be bought, and says why.
  CF.buyMany = function (m, p, type, n) {
    let got = 0, r = null;
    for (let i = 0; i < n; i++) { r = CF.buy(m, p, type); if (!r.ok) break; got++; }
    return { ok: got > 0, n: got, reason: r && !r.ok ? r.reason : null };
  };
  // About how much of the map (in percent) you would gain if you closed your rope now by walking straight to pt (a
  // spot on your land; left out = straight back to where the rope began). Land you already own does not count.
  CF.loopGain = function (m, p, pt) {
    const s = p.sv, rope = s.rope;
    if (!rope || rope.length < 3) return 0;
    const poly = [], skip = Math.max(1, Math.floor(rope.length / 90));
    for (let i = 0; i < rope.length; i += skip) poly.push(rope[i]);
    poly.push([s.x, s.y]); if (pt) poly.push(pt);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of poly) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const c = m.cell, cx0 = Math.max(0, Math.floor(x0 / c)), cy0 = Math.max(0, Math.floor(y0 / c)), cx1 = Math.min(m.GW - 1, Math.floor(x1 / c)), cy1 = Math.min(m.GH - 1, Math.floor(y1 / c));
    const st = Math.max(1, Math.ceil(Math.sqrt(((cx1 - cx0 + 1) * (cy1 - cy0 + 1)) / 3000))); // big loops: look at every 2nd or 3rd cell
    let n = 0;
    for (let cy = cy0; cy <= cy1; cy += st) for (let cx = cx0; cx <= cx1; cx += st) {
      if (m.own[cy * m.GW + cx] === p.id) continue;
      const x = (cx + 0.5) * c, y = (cy + 0.5) * c; let inside = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside; }
      if (inside) n++;
    }
    return ((n * st * st) / m.own.length) * 100;
  };
  // What you did this match, as short bits for the result box ("12 loops closed", "most land 18.4%", ...).
  CF.matchSummary = function (m, p) {
    const s = p.stats, out = [], add = (n, one, many) => { if (n > 0) out.push(n + ' ' + (n === 1 ? one : many)); };
    add(s.claims, 'loop closed', 'loops closed');
    out.push('most land ' + Math.max(s.peak || 0, p.out ? 0 : p.land || 0).toFixed(1) + '%');
    add(s.built, 'building placed', 'buildings placed');
    add(s.captured, 'building taken', 'buildings taken');
    add(s.bought, 'unit trained', 'units trained');
    add(s.kills, 'enemy unit beaten', 'enemy units beaten');
    add(s.cuts || 0, 'rope cut', 'ropes cut');
    return out;
  };
  CF._eliminate = eliminate; // (Dev Mode, K3-L)

  // Separated land (K2-N): after p's claim, any piece of another player's land that is no longer joined to that
  // player's keep becomes p's (Claim) or no one's (Destroy). A player whose keep stands on land that isn't theirs is
  // left alone (the held-keep rule deals with that).
  let sepSeen = null, sepQ = null;
  function separate2(m, p) {
    const N = m.own.length, GW = m.GW, own = m.own, how = CF.sepOf(m, p); // (K5-B: the claimer's own rule, if they have one)
    if (!sepSeen || sepSeen.length !== N) { sepSeen = new Uint8Array(N); sepQ = new Int32Array(N); }
    let total = 0;
    for (const q of m.players) {
      if (q === p || q.out || q.raider) continue;
      const keep = m.buildings.find((b) => b.alive && b.type === 'keep' && b.owner === q.id);
      if (!keep) continue;
      const k0 = Math.floor(keep.y / m.cell) * GW + Math.floor(keep.x / m.cell);
      if (own[k0] !== q.id) continue;
      sepSeen.fill(0);
      let head = 0, tail = 0; sepSeen[k0] = 1; sepQ[tail++] = k0;
      while (head < tail) {
        const k = sepQ[head++], x = k % GW;
        if (x > 0 && !sepSeen[k - 1] && own[k - 1] === q.id) { sepSeen[k - 1] = 1; sepQ[tail++] = k - 1; }
        if (x < GW - 1 && !sepSeen[k + 1] && own[k + 1] === q.id) { sepSeen[k + 1] = 1; sepQ[tail++] = k + 1; }
        if (k >= GW && !sepSeen[k - GW] && own[k - GW] === q.id) { sepSeen[k - GW] = 1; sepQ[tail++] = k - GW; }
        if (k < N - GW && !sepSeen[k + GW] && own[k + GW] === q.id) { sepSeen[k + GW] = 1; sepQ[tail++] = k + GW; }
      }
      let n = 0, sx = 0, sy = 0;
      for (let k = 0; k < N; k++) if (own[k] === q.id && !sepSeen[k]) { own[k] = how === 'claim' ? p.id : 0; n++; sx += k % GW; sy += Math.floor(k / GW); }
      if (n) { total += n; m.events.push({ type: 'separated', owner: p.id, from: q.id, cells: n, how, x: (sx / n + 0.5) * m.cell, y: (sy / n + 0.5) * m.cell }); }
    }
    if (total) { m.dirty.push([0, 0, GW - 1, m.GH - 1]); m.landDirty = true; }
    return total;
  }
  CF._separate = separate2;

  function countLand(m) {
    const counts = new Array(m.players.length + 1).fill(0);
    for (let k = 0; k < m.own.length; k++) counts[m.own[k]]++;
    for (const p of m.players) { p.land = (counts[p.id] / m.own.length) * 100; p.landArea = p.land * (m.areaK || 1); if (p.stats && p.land > (p.stats.peak || 0)) p.stats.peak = p.land; }
    m.landDirty = false;
  }

  /* ================= setup ================= */

  // Where you can walk, build and claim: the whole map, or Survival's arena (it starts small and grows).
  CF.bounds = (m) => m.arena || m.full || (m.full = { x0: 0, y0: 0, x1: m.w, y1: m.h });
  CF.arenaShare = (wave) => Math.min(1, CF.SURVIVAL.arena.start + CF.SURVIVAL.arena.grow * Math.floor(wave / CF.SURVIVAL.arena.every));
  function setArena(m) {
    const k = CF.arenaShare(m.wave), c = m.cell, snap = (v) => Math.round(v / c) * c;
    m.arenaK = k; m.arena = k >= 1 ? null : { x0: snap(m.w * (1 - k) / 2), y0: snap(m.h * (1 - k) / 2), x1: snap(m.w * (1 + k) / 2), y1: snap(m.h * (1 + k) / 2) };
  }
  CF.createMatch = function (o) {
    o = o || {};
    const size = CF.SIZES[o.size] ? o.size : 'normal', S = CF.SIZES[size], cell = CF.WORLD.cell, w = S.w, h = S.h;
    const survival = o.mode === 'survival';
    const endless = !survival && o.minutes === 'endless';
    const minutes = endless ? 'endless' : CF.LENGTHS.includes(o.minutes) ? o.minutes : CF.ROUND_TIME / 60;
    const R = rng(o.seed == null ? 7 : o.seed);
    const pick = (k, v) => { const O = CF.OPTIONS[k]; return O.list.find((x) => (x.id || x) === v) || O.list.find((x) => (x.id || x) === O.def); };
    const rules = { enemies: pick('enemies', o.enemies), factory: pick('factory', o.factory).gold, factoryId: pick('factory', o.factory).id,
      reach: pick('reach', o.reach).px, reachId: pick('reach', o.reach).id, spacing: pick('spacing', o.spacing).px, spacingId: pick('spacing', o.spacing).id,
      powerups: pick('powerups', o.powerups) === 'on', hearts: pick('hearts', o.hearts) === 'on',
      keepHold: pick('keepHold', o.keepHold) === 'on', takeLand: pick('takeLand', o.takeLand) === 'on',
      cutCool: pick('cutCool', o.cutCool).s, cutCoolId: pick('cutCool', o.cutCool).id, separated: pick('separated', o.separated).id,
      stamina: o.mode === 'survival' && pick('stamina', o.stamina) === 'on', rivals: o.mode === 'survival' && pick('rivals', o.rivals) === 'on', startGold: pick('startGold', o.startGold).gold, startGoldId: pick('startGold', o.startGold).id }; // stamina is a Survival thing (and can be off there too)
    const m = {
      rules,
      R, t: 0, timeLeft: survival || endless ? Infinity : minutes * 60, endless, pickups: [], pickT: CF.PICKUPS.every * 0.5, w, h, cell, GW: w / cell, GH: h / cell,
      size, minutes, mode: survival ? 'survival' : 'battle', areaK: (w * h) / (CF.SIZES.normal.w * CF.SIZES.normal.h),
      wave: 0, nextWave: Infinity, rivals: 0,
      own: new Int8Array((w / cell) * (h / cell)), dirty: [], landDirty: true,
      players: [], buildings: [], units: [], shots: [], events: [], nextId: 1, over: null, tick: 0,
      diffId: CF.DIFFICULTY[o.difficulty] ? o.difficulty : 'normal',
    };
    m.diff = CF.DIFFICULTY[m.diffId];
    m.hardWaves = survival && !o.raid; if (m.hardWaves) setArena(m); // (a campaign defence keeps the whole map and the old waves)
    // Survival has just you (in the middle-ish) and the Raiders (who have no land and no keep).
    const roster = survival ? [CF.PLAYERS[0], CF.RAIDERS] : CF.PLAYERS.slice(0, 1 + rules.enemies);
    // (K4-O) randomStart: everyone moves round the same set of start spots by a random number of places, so you are
    // not always in the top-left corner (the campaign's attack maps use it)
    const slots = [0].concat(CF.SPAWN_PICK[rules.enemies]), shift = o.randomStart ? Math.floor(R() * slots.length) : 0;
    const spawnOf = (i) => CF.SPAWNS[slots[(i + shift) % slots.length]];
    roster.forEach((info, i) => {
      const raider = survival && i === 1;
      const [x, y] = survival ? (raider ? [-9999, -9999] : [Math.round(w / 2), Math.round(h / 2)]) : spawnOf(i).map((v) => Math.round(v * S.scale));
      addPlayer(m, info, x, y, { human: i === 0 && !o.botsOnly, raider, noStyle: !!o.noStyles, legacy: (o.legacyAI || []).includes(i) });
    });
    // everyone starts with a couple of builders next to their keep
    for (const p of m.players) if (!p.raider) for (let k = 0; k < CF.START.builders; k++) spawnUnit(m, p, 'builder', p.home[0] - 30 + k * 60, p.home[1] + 34);
    countLand(m);
    if (survival) m.nextWave = CF.waveTiming(m).first;
    return m;
  };

  // A player (you, a bot, the Raiders or a rival lord): a keep and start land round x, y (the Raiders have neither).
  function addPlayer(m, info, x, y, o) {
      const R = m.R, rules = m.rules, i = m.players.length, raider = !!o.raider;
      const p = {
        i, id: i + 1, name: info.name, c: info.c, l: info.l, human: !!o.human, raider,
        gold: rules.startGold, income: 0, land: 0, out: false, stance: 'defend', target: null, lives: CF.ROPE_LIVES,
        sv: { x: x + 55, y: y + 10, a: R() * TAU, rope: [], stun: 0, safe: 0, stam: CF.STAMINA.base, stamMax: CF.STAMINA.base, tired: false, boost: CF.SPRINT.full, sprint: false, sprinting: false, restT: 0, boostT: 0, shieldT: 0, bumpT: 0, freshT: 0, blockW: null, blockT: 0, inX: 0, inY: 0, moving: false, bob: 0 },
        // each bot gets a slightly different personality: how bold its loops are and how keen it is to cut ropes
        ai: { econT: 2 + R() * 2, dir: R() * TAU, out: 0, outT: 1, turnT: 1, turn: 1, homeT: 0, home: [x, y],
              boldness: 0.8 + R() * 0.5, aggro: 0.5 + R() * 0.5, thinkT: 0, mode: 'home', hunt: null, attackPower: 0,
              grudge: {}, revenge: null, rallyUntil: 0, wallT: 40 + R() * 40 },
        rally: null, posts: null, postsT: 0,
        home: [x, y], stats: { claims: 0, built: 0, bought: 0, snaps: 0, converts: 0, captured: 0, pickups: 0, kills: 0, bounty: 0 },
      };
      m.players.push(p);
      // (K4-P) a named bot plays in its own style
      p.style = !p.human && !raider && !o.noStyle && CF.STYLE_OF[info.name] ? CF.STYLE_OF[info.name] : 'plain';
      { const S = CF.styleOf(p); p.ai.boldness *= S.bold; p.ai.aggro = Math.min(1.2, p.ai.aggro * S.aggro); if (o.legacy) p.ai.legacy = true; }
      if (raider) { p.stance = 'attack'; p.target = 1; p.sv.stun = Infinity; return p; } // raiders only send armies
      claimPoly(m, p.id, circle(x, y, CF.START.radius + Math.max(0, rules.spacing - 20)));
      const keep = addBuilding(m, p, 'keep', x, y);
      keep.done = true; keep.hp = keep.max; keep.prog = keep.need;
      return p;
  }

  // Bots read m.diff live, so the difficulty can be picked on the start screen after the map is made.
  CF.setDifficulty = function (m, id) { if (CF.DIFFICULTY[id]) { m.diffId = id; m.diff = CF.DIFFICULTY[id]; if (m.mode === 'survival' && !m.wave) m.nextWave = m.t + CF.waveTiming(m).first; } };

  // New buildings start as a building site (done = false). A builder has to finish it.
  function addBuilding(m, p, type, x, y) {
    const b = CF.BUILDINGS[type];
    const o = { id: m.nextId++, kind: 'building', type, owner: p.id, x, y, hp: b.hp, max: b.hp, r: b.r, cd: 0, cut: false, alive: true,
      done: false, prog: 0, need: b.buildTime || 1 };
    o.hp = Math.max(1, Math.round(b.hp * 0.2));
    m.buildings.push(o);
    return o;
  }

  function spawnUnit(m, p, type, x, y) {
    const st = CF.UNITS[type];
    const u = {
      id: m.nextId++, kind: 'unit', type, owner: p.id, x, y,
      hp: st.hp, max: st.hp, r: st.r, cd: st.support ? 0 : st.cd * m.R(), target: null, retarget: 0, alive: true, face: 1, anim: 0, atkT: 0,
      slot: m.R() * TAU, slotR: 20 + m.R() * 50, moving: false, job: null, blockW: null, blockT: 0,
      order: null, conv: null, convT: 0, claimT: 1 + m.R(), spot: null, spotT: 0,
    };
    m.units.push(u);
    return u;
  }
  CF.addBuilding = addBuilding; // (K4-M: skills can start you with a building)
  CF.spawnUnit = spawnUnit; // (K4-G: the campaign’s home base adds units at the start)

  // How fast someone's surveyor walks: more land = faster.
  CF.speedOf = (p, m) => (p.speedK || 1) * CF.SURVEYOR.speed * (1 + Math.min(CF.SURVEYOR.maxBonus, (p.landArea != null ? p.landArea : p.land || 0) * CF.SURVEYOR.landSpeed)) * (p.sv && p.sv.tired ? CF.STAMINA.tired : 1) * (p.sv && p.sv.boostT > 0 ? CF.PICKUPS.kinds.speed.mult : 1)
    * (p.sv && p.sv.sprinting ? CF.SPRINT.mult : 1) * (m && p.sv && CF.foreign(m, p.id, p.sv.x, p.sv.y) ? CF.FOREIGN.slow : 1);
  // Is (x, y) someone else's land (not open land, not yours)?
  CF.foreign = (m, id, x, y) => { const o = CF.ownerAt(m, x, y); return o !== 0 && o !== id; };
  // Hold to sprint (uses the Boost bar).
  CF.sprint = function (m, p, on) { p.sv.sprint = !!on; };
  // Most stamina you can have: more land = more.
  CF.staminaMax = (p) => Math.min(CF.STAMINA.max, CF.STAMINA.base + CF.STAMINA.perLand * (p.landArea != null ? p.landArea : p.land || 0));

  /* ================= actions (player and bots) ================= */

  // Returns null if OK, or a short reason. o.noGold: skip the gold check (used to draw the red no-build areas).
  // (K5-B) A player can have their own build reach, building gap, Boost size, separated-land rule and take-land rule
  // (the campaign's home base gives them to you); anyone without one uses the match's.
  CF.reachOf = (m, p) => (p && p.reach > 0 ? p.reach : m.rules.reach);
  CF.gapOf = (m, p) => (p && p.spacing != null ? p.spacing : m.rules.spacing);
  CF.boostFull = (p) => CF.SPRINT.full * ((p && p.boostK) || 1);
  CF.sepOf = (m, p) => (p && p.sepMode) || m.rules.separated;
  CF.takesLand = (m, k) => !!(m.rules.takeLand || (k && k.takeLand));
  CF.canBuild = function (m, p, type, x, y, o) {
    const b = CF.BUILDINGS[type];
    if (!b || !b.buildable) return 'Unknown building';
    if (p.out || m.over) return 'Match over';
    if (!(o && o.noGold) && p.gold < b.cost) return 'Not enough gold';
    const B = CF.bounds(m);
    if (x < B.x0 + b.r + 4 || y < B.y0 + b.r + 4 || x > B.x1 - b.r - 4 || y > B.y1 - b.r - 4) return 'Too close to the edge';
    if (!(o && o.noReach) && hyp(x, y, p.sv.x, p.sv.y) > CF.reachOf(m, p)) return 'Too far from you';
    for (let k = 0; k < 9; k++) {
      const a = (k / 8) * TAU, rr = k === 8 ? 0 : b.r + 3;
      if (CF.ownerAt(m, x + Math.cos(a) * rr, y + Math.sin(a) * rr) !== p.id) return 'Build on your own land';
    }
    // (the gap between buildings is a match option; walls only need a little room)
    for (const q of m.buildings) if (q.alive && CF.distTo(q, x, y) < b.r + (isWall(q) ? 3 : CF.gapOf(m, p))) return isWall(q) ? 'Too close to a wall' : 'Too close to another building';
    // planned (pre-requested) buildings keep their spot too
    for (const q of p.plans || []) if (q !== (o && o.plan) && q.kind === 'building' && hyp(q.x, q.y, x, y) < b.r + CF.BUILDINGS[q.type].r + CF.gapOf(m, p)) return 'Too close to a planned building';
    return null;
  };

  CF.build = function (m, p, type, x, y, opts) {
    const why = CF.canBuild(m, p, type, x, y, opts);
    if (why) return { ok: false, reason: why };
    p.gold -= CF.BUILDINGS[type].cost;
    const o = addBuilding(m, p, type, x, y);
    p.stats.built++;
    m.events.push({ type: 'built', owner: p.id, building: type, x, y });
    return { ok: true, building: o };
  };

  // Walls: a line from (x1,y1) to (x2,y2). size = 0 (Light), 1 (Stone) or 2 (Fortress).
  CF.canWall = function (m, p, x1, y1, x2, y2, size, o) { // (lengths get a hair of slack for rounding)
    const W = CF.WALL, S = W.sizes[size];
    if (!S) return 'Unknown wall size';
    if (p.out || m.over) return 'Match over';
    const len = hyp(x1, y1, x2, y2);
    if (len < W.minLen) return 'Too short';
    if (len > W.maxLen + 1e-6) return 'Too long (max ' + W.maxLen + ')';
    if (!(o && o.noGold) && p.gold < CF.wallCost(len, size)) return 'Not enough gold';
    const edge = S.thick / 2 + 2, B = CF.bounds(m);
    for (const [x, y] of [[x1, y1], [x2, y2]]) {
      if (x < B.x0 + edge || y < B.y0 + edge || x > B.x1 - edge || y > B.y1 - edge) return 'Too close to the edge';
      if (!(o && o.noReach) && hyp(x, y, p.sv.x, p.sv.y) > CF.reachOf(m, p)) return 'Too far from you';
    }
    const n = Math.max(2, Math.ceil(len / 8));
    for (let i = 0; i <= n; i++) {
      const x = x1 + ((x2 - x1) * i) / n, y = y1 + ((y2 - y1) * i) / n, own = CF.ownerAt(m, x, y);
      if (own !== p.id) return 'Walls go on your own land';
      for (const q of m.buildings) if (q.alive && !isWall(q) && CF.distTo(q, x, y) < S.thick / 2 + 3) return 'Too close to a building';
    }
    return null;
  };

  CF.buildWall = function (m, p, x1, y1, x2, y2, size, o) {
    const why = CF.canWall(m, p, x1, y1, x2, y2, size, o);
    if (why) return { ok: false, reason: why };
    const S = CF.WALL.sizes[size], len = hyp(x1, y1, x2, y2), cost = CF.wallCost(len, size);
    p.gold -= cost;
    const hp = Math.round(len * S.hpPerPx);
    const w = { id: m.nextId++, kind: 'building', type: 'wall', owner: p.id, x1, y1, x2, y2, x: (x1 + x2) / 2, y: (y1 + y2) / 2,
      r: len / 2, len, size, thick: S.thick, hp: Math.max(1, Math.round(hp * 0.2)), max: hp, cd: 0, cut: false, alive: true,
      done: false, prog: 0, need: CF.wallTime(len, size), cost };
    m.buildings.push(w);
    p.stats.built++;
    m.events.push({ type: 'built', owner: p.id, building: 'wall', x: w.x, y: w.y });
    return { ok: true, building: w };
  };

  // Units in training count toward your army (so you can't over-fill it by queueing).
  const queuedOf = (m, p, type) => m.buildings.reduce((n, b) => n + (b.alive && b.owner === p.id && b.queue ? b.queue.reduce((k, q) => k + (!type || q.type === type ? 1 : 0), 0) : 0), 0);
  CF.queued = queuedOf;
  /* ---------- pre-requested builds ---------- */
  // Place a building (or wall) you can't pay for yet: it waits as a plan, and is started (paid for and handed to
  // your builders) as soon as you have the gold, first planned first. Right-click it to take it away.
  CF.plan = function (m, p, type, x, y) {
    const why = CF.canBuild(m, p, type, x, y, { noGold: true });
    if (why) return { ok: false, reason: why };
    const q = { id: m.nextId++, kind: 'building', type, x, y, cost: CF.BUILDINGS[type].cost };
    (p.plans || (p.plans = [])).push(q);
    m.events.push({ type: 'planned', owner: p.id, building: type, x, y });
    return { ok: true, plan: q };
  };
  CF.planWall = function (m, p, x1, y1, x2, y2, size) {
    const why = CF.canWall(m, p, x1, y1, x2, y2, size, { noGold: true });
    if (why) return { ok: false, reason: why };
    const q = { id: m.nextId++, kind: 'wall', type: 'wall', x1, y1, x2, y2, size, x: (x1 + x2) / 2, y: (y1 + y2) / 2, cost: CF.wallCost(hyp(x1, y1, x2, y2), size) };
    (p.plans || (p.plans = [])).push(q);
    m.events.push({ type: 'planned', owner: p.id, building: 'wall', x: q.x, y: q.y });
    return { ok: true, plan: q };
  };
  CF.cancelPlan = function (m, p, id) {
    const i = (p.plans || []).findIndex((q) => q.id === id);
    if (i < 0) return false;
    p.plans.splice(i, 1);
    return true;
  };
  // The plan under a point (for right-click), or null.
  CF.planAt = function (p, x, y, pad) {
    for (const q of (p.plans || []).slice().reverse()) {
      if (q.kind === 'wall' ? distSeg(x, y, q.x1, q.y1, q.x2, q.y2) < CF.WALL.sizes[q.size].thick / 2 + (pad || 8) : hyp(x, y, q.x, q.y) < CF.BUILDINGS[q.type].r + (pad || 8)) return q;
    }
    return null;
  };
  function stepPlans(m, p) {
    const q = p.plans && p.plans[0];
    if (!q || p.out) return;
    // still OK to build there? (the land may have been lost, or something else built on the spot)
    const why = q.kind === 'wall' ? CF.canWall(m, p, q.x1, q.y1, q.x2, q.y2, q.size, { noGold: true, noReach: true }) : CF.canBuild(m, p, q.type, q.x, q.y, { noGold: true, noReach: true, plan: q });
    if (why) { p.plans.shift(); m.events.push({ type: 'planDropped', owner: p.id, building: q.type, x: q.x, y: q.y, reason: why }); return; }
    if (p.gold < q.cost) return;
    const r = q.kind === 'wall' ? CF.buildWall(m, p, q.x1, q.y1, q.x2, q.y2, q.size, { noReach: true }) : CF.build(m, p, q.type, q.x, q.y, { noReach: true, plan: q });
    p.plans.shift();
    if (r.ok) m.events.push({ type: 'planStarted', owner: p.id, building: q.type, x: q.x, y: q.y });
  }
  CF._stepPlans = stepPlans;

  CF.pop = (m, p) => m.units.reduce((n, u) => n + (u.alive && u.owner === p.id ? 1 : 0), 0) + queuedOf(m, p);
  // Army room: grows with every finished House that isn't cut off.
  CF.popCap = (m, p) => (p.raider ? CF.ECON.popMax : Math.min(CF.ECON.popMax, CF.ECON.popBase + CF.ECON.perHouse *
    m.buildings.reduce((n, b) => n + (b.alive && b.done && !b.cut && b.owner === p.id && b.type === 'house' ? 1 : 0), 0)));
  CF.count = (m, p, type) => m.buildings.reduce((n, b) => n + (b.alive && b.owner === p.id && b.type === type ? 1 : 0), 0);
  CF.unitCount = (m, p, type) => m.units.reduce((n, u) => n + (u.alive && u.owner === p.id && u.type === type ? 1 : 0), 0) + queuedOf(m, p, type);
  CF.sitesLeft = (m, p) => m.buildings.reduce((n, b) => n + (b.alive && b.owner === p.id && !b.done ? 1 : 0), 0);

  // o.now: the unit appears at once (only tests use this).
  CF.buy = function (m, p, type, o) {
    const st = CF.UNITS[type];
    if (!st) return { ok: false, reason: 'Unknown unit' };
    if (p.out || m.over) return { ok: false, reason: 'Match over' };
    if (CF.unitLocked(m, p, type)) return { ok: false, reason: CF.lockText(type) };
    // builders come out of the keep; fighters need a finished barracks
    const from = m.buildings.filter((b) => b.alive && b.owner === p.id && b.done && !b.cut && b.type === (st.worker ? 'keep' : 'barracks'));
    if (!from.length) return { ok: false, reason: st.worker ? 'Your keep is cut off' : 'Build a Barracks first' };
    if (p.gold < st.cost) return { ok: false, reason: 'Not enough gold' };
    if (CF.pop(m, p) >= CF.popCap(m, p)) return { ok: false, reason: CF.popCap(m, p) < CF.ECON.popMax ? 'Your army is full: build a House' : 'Your army is full' };
    // the building with the shortest line trains it
    const b = from.slice().sort((a, c) => (a.queue ? a.queue.length : 0) - (c.queue ? c.queue.length : 0))[0];
    if (!(o && o.now) && b.queue && b.queue.length >= CF.TRAINING.queueMax) return { ok: false, reason: 'Training line is full' };
    p.gold -= st.cost;
    p.stats.bought++;
    if (o && o.now) return { ok: true, unit: popOut(m, p, b, type) }; // (tests: skip the training)
    (b.queue || (b.queue = [])).push({ type, t: 0, need: st.train, cost: st.cost });
    m.events.push({ type: 'queued', owner: p.id, unit: type, x: b.x, y: b.y });
    return { ok: true, queued: true, building: b };
  };
  // A trained unit walks out of its building.
  function popOut(m, p, b, type) {
    const a = m.R() * TAU;
    const u = spawnUnit(m, p, type, b.x + Math.cos(a) * (b.r + 8), b.y + Math.sin(a) * (b.r + 8));
    m.events.push({ type: 'bought', owner: p.id, unit: type, x: u.x, y: u.y });
    return u;
  }
  // Take the last unit of this kind (or any kind) out of training and get all its gold back.
  CF.cancelTraining = function (m, p, type) {
    let best = null;
    for (const b of m.buildings) {
      if (!b.alive || b.owner !== p.id || !b.queue) continue;
      for (let i = b.queue.length - 1; i >= 0; i--) if (!type || b.queue[i].type === type) { if (!best || b.queue[i].t < best.q.t) best = { b, i, q: b.queue[i] }; break; }
    }
    if (!best) return false;
    best.b.queue.splice(best.i, 1);
    p.gold += best.q.cost;
    m.events.push({ type: 'cancelled', owner: p.id, unit: best.q.type });
    return true;
  };
  // Training moves on in finished buildings that aren't cut off; a destroyed building gives the gold back.
  // How fast your Barracks train: each finished one (not cut off) after the first adds CF.TRAINING.perBarracks.
  CF.trainSpeed = (m, p) => { const n = m.buildings.reduce((k, b) => k + (b.alive && b.done && !b.cut && b.owner === p.id && b.type === 'barracks' ? 1 : 0), 0); return Math.min(CF.TRAINING.maxSpeed, 1 + CF.TRAINING.perBarracks * Math.max(0, n - 1)); };
  function stepTraining(m, b, p, dt) {
    if (!b.queue || !b.queue.length) return;
    if (!b.alive) { for (const q of b.queue) p.gold += q.cost; b.queue.length = 0; return; }
    if (!b.done || p.out || CF.ownerAt(m, b.x, b.y) !== b.owner) return; // (checked here, so a fresh cut stops it at once)
    const q = b.queue[0];
    q.t += dt * (b.type === 'barracks' ? CF.trainSpeed(m, p) : 1);
    if (q.t >= q.need) { b.queue.shift(); popOut(m, p, b, q.type); }
  }

  CF.setStance = function (m, p, stance) {
    p.stance = stance;
    if (stance === 'attack') p.target = pickVictim(m, p);
  };

  // Orders for a group of units. kind: 'fight' (go there, fighting anything on the way, then guard
  // the spot), 'move' (just walk there, then guard it) or 'target' (go after one enemy unit/building).
  // Builders aren't ordered: they build. Returns how many units took the order.
  CF.canCommand = (u) => !CF.UNITS[u.type].worker;
  // (K3-U) Units that can hurt things. Priests, Scouts, Sappers and Builders can't, so they ignore attack orders
  // (Q, and right-clicking an enemy building; a Priest still goes for an enemy unit you right-click: to convert it).
  CF.canDamage = (u) => CF.UNITS[u.type].dmg > 0;
  CF.fighters = (m, p) => m.units.filter((u) => u.alive && u.owner === p.id && CF.canDamage(u));
  // Q (K3-U, like Banner War): the enemies inside the circle are marked, and the units (or, with none given, the whole
  // army) hunt exactly those, nearest first; then they hold where they finish. Units are marked first; with no enemy
  // units inside, the enemy buildings are. Returns { troops, enemies }.
  CF.huntOrder = function (m, p, units, x, y, r) {
    const R = Math.max(CF.FIGHT.direct.min, Math.min(CF.FIGHT.direct.max, r || CF.FIGHT.direct.start));
    const marks = CF.huntMarks(m, p, x, y, R);
    if (!marks.length) return { troops: 0, enemies: 0 };
    const list = (units && units.length ? units : m.units).filter((u) => u.alive && u.owner === p.id && CF.canDamage(u));
    for (const u of list) { u.order = { kind: 'hunt', marks: marks.slice(), x, y, r: R }; u.conv = null; u.via = null; u.target = null; u.retarget = 0; huntNext(m, p, u); }
    return { troops: list.length, enemies: marks.length };
  };
  CF.huntMarks = function (m, p, x, y, R) {
    const units = m.units.filter((e) => e.alive && e.owner !== p.id && hyp(e.x, e.y, x, y) <= R + (e.r || 6));
    return units.length ? units : m.buildings.filter((b) => b.alive && b.owner !== p.id && !isWall(b) && CF.distTo(b, x, y) <= R);
  };
  // The nearest marked enemy still standing (and still an enemy) becomes the target; with none left: hold here.
  function huntNext(m, p, u) {
    const o = u.order;
    o.marks = o.marks.filter((e) => e.alive && e.owner !== p.id);
    if (!o.marks.length) { u.order = { kind: 'fight', x: u.x, y: u.y }; u.target = null; return; }
    let best = null, bd = Infinity;
    for (const e of o.marks) { const d = e.kind === 'building' ? CF.distTo(e, u.x, u.y) * 1.15 : hyp(e.x, e.y, u.x, u.y); if (d < bd) { bd = d; best = e; } }
    u.target = best;
  }
  CF._huntNext = huntNext;
  CF.command = function (m, p, units, kind, x, y, target, radius) {
    // (K3-U) an attack (on an enemy, or an attack area) is ignored by units that can't hurt anything (a Priest still
    // takes an enemy unit: it converts it)
    const skip = (u) => (kind === 'area' && !CF.canDamage(u)) || (kind === 'target' && target && !CF.canDamage(u) && !(u.type === 'priest' && target.kind === 'unit' && target.type !== 'priest'));
    const list = units.filter((u) => u.alive && u.owner === p.id && CF.canCommand(u) && !skip(u));
    list.forEach((u, i) => {
      u.conv = null; u.retarget = 0;
      const usable = target && (u.type === 'scout' || u.type === 'sapper' ? false : u.type === 'priest' ? target.kind === 'unit' && target.type !== 'priest' : true);
      if (kind === 'target' && usable) { u.order = { kind: 'target', t: target, x: target.x, y: target.y }; u.target = u.type === 'priest' ? null : target; return; }
      if (kind === 'area' || kind === 'defend') {
        // Q (attack area): fighters go for every enemy inside the circle. E (defend area): they spread out over it and
        // fight whatever comes in. Either way they stay until given a new order. Priests and scouts just go there.
        if (u.type === 'priest' || u.type === 'scout' || u.type === 'sapper') kind = 'fight';
        else {
          const R = Math.max(20, radius || CF.FIGHT.direct.start), n = list.length, rr = n > 1 ? R * 0.65 * Math.sqrt((i + 0.5) / n) : 0, aa = i * 2.39996;
          u.order = { kind: 'area', defend: kind === 'defend', x, y, r: R, sx: x + Math.cos(aa) * rr, sy: y + Math.sin(aa) * rr };
          u.target = null; return;
        }
      }
      // spread the group round the spot (a small sunflower) so they don't all stand in one place
      const r = i ? 11 * Math.sqrt(i) : 0, a = i * 2.4;
      u.order = { kind: kind === 'move' ? 'move' : 'fight', x: Math.max(CF.bounds(m).x0 + 6, Math.min(CF.bounds(m).x1 - 6, x + Math.cos(a) * r)), y: Math.max(CF.bounds(m).y0 + 6, Math.min(CF.bounds(m).y1 - 6, y + Math.sin(a) * r)) };
      u.target = null;
    });
    return list.length;
  };
  // Back to following the army stance (Defend / Attack).
  CF.clearOrders = function (m, p, units) { for (const u of units || m.units) if (u.owner === p.id) { u.order = null; u.retarget = 0; u.conv = null; u.convT = 0; u.via = null; } };

  // Human steering: a direction (does not need to be normalized). 0,0 = stand still.
  CF.steer = function (m, p, dx, dy) { p.sv.inX = dx; p.sv.inY = dy; };

  // Rough fighting strength of a player's army (or of what defends them).
  const unitPower = (u) => { const st = CF.UNITS[u.type]; return (u.hp / st.hp) * (st.hp * st.dmg) / st.cd / 100; };
  CF.armyPower = (m, p) => m.units.reduce((n, u) => n + (u.alive && u.owner === p.id ? unitPower(u) : 0), 0);
  function defensePower(m, q) {
    let n = CF.armyPower(m, q);
    for (const b of m.buildings) if (b.alive && b.done && !b.cut && b.owner === q.id && !isWall(b) && CF.BUILDINGS[b.type].range) n += (CF.BUILDINGS[b.type].dmg / CF.BUILDINGS[b.type].cd) * 0.6;
    return n;
  }

  // (K4-P) What would really meet an attack on q: their fighters near home, and their towers and keep.
  function homeDefense(m, q) {
    let n = 0;
    for (const u of m.units) if (u.alive && u.owner === q.id && !CF.UNITS[u.type].worker && !CF.UNITS[u.type].support && hyp(u.x, u.y, q.home[0], q.home[1]) < CF.BOT.attack.homeR) n += unitPower(u);
    for (const b of m.buildings) if (b.alive && b.done && !b.cut && b.owner === q.id && !isWall(b) && CF.BUILDINGS[b.type].range) n += (CF.BUILDINGS[b.type].dmg / CF.BUILDINGS[b.type].cd) * 0.6;
    return n;
  }
  // What the army should knock down first: half-built sites and towers before factories, the keep last (unless it is
  // weak, or all that is left); near the army counts for more. It sticks with its choice unless another is much better.
  function pickFocus(m, p, q) {
    const c = armyCenter(m, p) || { x: p.home[0], y: p.home[1] }, list = m.buildings.filter((b) => b.alive && b.owner === q.id && !isWall(b));
    const cost = (b) => (hyp(b.x, b.y, c.x, c.y) + 120) * (!b.done ? 0.5 : b.type === 'tower' ? 0.75 : b.type === 'barracks' ? 0.8 : b.type === 'keep' ? (list.length === 1 || b.hp < b.max * 0.4 ? 0.45 : 1.3) : 1);
    let best = null, bs = Infinity;
    for (const b of list) { const v = cost(b); if (v < bs) { bs = v; best = b; } }
    const cur = p.ai.focus;
    return cur && cur.alive && cur.owner === q.id && best && cost(cur) < bs * 1.35 ? cur : best;
  }
  CF._attack = { homeDefense, pickFocus }; // (for tests)
  // Pick who to attack: close, weakly defended and worth it (lots of land).
  function pickVictim(m, p) {
    const mine = CF.armyPower(m, p) + 1;
    let best = null, bs = Infinity;
    for (const q of m.players) {
      if (q === p || q.out || q.raider) continue;
      const d = hyp(q.home[0], q.home[1], p.home[0], p.home[1]);
      let score = (d / 600) * (1 + defensePower(m, q) / mine) / (0.6 + q.land / 15);
      // bots go after whoever hurt them most lately, and (below Hard) pick on you less
      if (!p.human) score /= 1 + ((p.ai.grudge && p.ai.grudge[q.id]) || 0) / 150;
      if (q.human && !p.human) score *= m.diff.humanFocus;
      if (!p.human && !p.ai.legacy) {
        // (K4-P) each style has its favourite victim; and a keep that is already hurt is tempting to anyone
        const S = CF.styleOf(p), g = (p.ai.grudge && p.ai.grudge[q.id]) || 0, top = m.players.reduce((k, o) => (o !== p && !o.out && !o.raider ? Math.max(k, o.land) : k), 1);
        if (S.victim === 'weak') score *= 0.6 + Math.min(1.4, defensePower(m, q) / mine);
        else if (S.victim === 'leader') score /= 0.5 + (1.5 * q.land) / top;
        else if (S.victim === 'grudge') score *= g > 30 ? 1 / (1 + g / 60) : 1.4;
        else score *= 0.5 + d / 900;
        const kp = m.buildings.find((b) => b.alive && b.owner === q.id && b.type === 'keep'); if (kp) score *= 0.6 + (0.4 * kp.hp) / kp.max;
      }
      if (score < bs) { bs = score; best = q; }
    }
    return best ? best.id : null;
  }

  /* ================= combat ================= */

  function damage(m, t, d, by, what) {
    if (!t.alive || d <= 0) return;
    if (t.type === 'keep' && by) { t.lastBy = by; t.lastWhat = what || null; }
    if (t.kind === 'building' && !t.done && t.need) d *= 1 + CF.SITE.extra * (1 - Math.min(1, (t.prog || 0) / t.need)); // (K4-K: half-built is easy to knock down)
    t.hp = Math.max(0, t.hp - d);
    t.hitAt = m.t; // (for the white flash when something is hit)
    if (by && by !== t.owner) { const v = m.players[t.owner - 1]; if (v) v.ai.grudge[by] = (v.ai.grudge[by] || 0) + d; } // remember who hit us
    if (t.kind === 'building') m.events.push({ type: 'hitBuilding', owner: t.owner, building: t.type, x: t.x, y: t.y });
    if (t.hp > 0) return;
    t.alive = false;
    m.events.push({ type: t.kind === 'building' ? 'destroyed' : 'died', owner: t.owner, what: t.type, x: t.x, y: t.y, by });
    if (t.kind === 'unit' && by && by !== t.owner) { const k = m.players[by - 1]; k.stats.kills++; reward(m, k, Math.round(CF.UNITS[t.type].cost * CF.BOUNTY.unitShare), t.x, t.y, 'kill'); }
    if (t.kind === 'building' && t.type === 'keep') eliminate(m, m.players[t.owner - 1], by || t.heldBy || null,by ? 'keep' : 'crumbled', by ? what : null);
  }

  // Gold for a kill, a cut rope or a knock-out (raiders don't need gold).
  function reward(m, k, gold, x, y, why) {
    if (!k || k.out || k.raider || !(gold > 0)) return;
    k.gold += gold; k.stats.bounty += gold;
    m.events.push({ type: 'bounty', owner: k.id, gold, x, y, why });
  }



  // how: 'keep' (knocked down by "by", using "what"), 'crumbled' (cut off too long), 'held' (kept on "by"'s land
  // too long), 'rope' (last rope cut by "by").
  function eliminate(m, p, by, how, what) {
    if (p.out) return;
    p.outHow = how || 'keep';
    p.outBy = by || null; p.outWhat = what || null; p.outTook = false;
    p.out = true;
    p.sv.rope = []; p.plans = [];
    const k = by ? m.players[by - 1] : null, heir = k && k !== p && !k.out && !k.raider && CF.takesLand(m, k) ? k : null;
    for (const b of m.buildings) {
      if (b.owner !== p.id || !b.alive) continue;
      if (heir && b.type !== 'keep') { if (b.queue) b.queue = []; b.owner = heir.id; b.cut = false; b.conv = 0; heir.stats.captured++; m.events.push({ type: 'captured', owner: heir.id, from: p.id, building: b.type, x: b.x, y: b.y }); continue; }
      b.alive = false; m.events.push({ type: 'destroyed', owner: p.id, what: b.type, x: b.x, y: b.y });
    }
    for (const u of m.units) if (u.owner === p.id) u.alive = false;
    for (let c = 0; c < m.own.length; c++) if (m.own[c] === p.id) m.own[c] = heir ? heir.id : 0;
    p.outTook = !!heir;
    if (k && k !== p) reward(m, k, CF.BOUNTY.knockout, p.home[0], p.home[1], 'knockout');
    m.dirty.push([0, 0, m.GW - 1, m.GH - 1]);
    m.landDirty = true;
    m.events.push({ type: 'out', owner: p.id, by: p.outBy, how: p.outHow, what: p.outWhat, took: !!heir });
    for (const q of m.players) if (q.target === p.id) q.target = pickVictim(m, q);
  }

  // A cut rope costs a life. Lose them all and you're out.
  function snap(m, p, by) {
    if (!p.sv.rope.length || p.out || p.sv.safe > 0 || p.sv.shieldT > 0) return;
    p.lives = Math.max(0, p.lives - 1);
    m.events.push({ type: 'snap', owner: p.id, by, x: p.sv.x, y: p.sv.y, rope: p.sv.rope.slice(0, 200), lives: p.lives });
    p.sv.rope = [];
    p.sv.stun = CF.SURVEYOR.stun;
    p.sv.safe = CF.SURVEYOR.stun + (m.rules.cutCool != null ? m.rules.cutCool : CF.SURVEYOR.safe); // no instant second cut (Cut cooldown option)
    p.stats.snaps++;
    if (by && by !== p.id) { const k = m.players[by - 1]; k.stats.cuts = (k.stats.cuts || 0) + 1; } // (K4-Q: for the match summary)
    if (by && by !== p.id) reward(m, m.players[by - 1], CF.BOUNTY.rope, p.sv.x, p.sv.y, 'rope');
    // a bot whose rope you cut usually comes after YOUR rope for a while
    if (!p.human && by && by !== p.id && m.players[by - 1].human && m.R() < m.diff.revenge) p.ai.revenge = { id: by, until: m.t + 25 };
    if (by && by !== p.id) p.ai.grudge[by] = (p.ai.grudge[by] || 0) + 120;
    if (p.lives <= 0) eliminate(m, p, by, 'rope');
  }

  CF._snap = snap; // for the soak test

  // Enemy buildings standing on land you've just claimed become yours (not keeps: a keep on your land is cut
  // off and crumbles, as before). Walls need both ends and the middle on your land. Their training lines are
  // refunded to the old owner.
  function capture(m, p) {
    for (const b of m.buildings) {
      if (!b.alive || b.owner === p.id || b.type === 'keep') continue;
      const on = isWall(b) ? [[b.x1, b.y1], [b.x2, b.y2], [b.x, b.y]].every(([x, y]) => CF.ownerAt(m, x, y) === p.id) : CF.ownerAt(m, b.x, b.y) === p.id;
      if (!on) continue;
      handOver(m, b, p);
    }
  }
  CF._capture = capture; // (instant: used by tests. In a match buildings switch slowly, see switchSides)
  function handOver(m, b, p, site) {
    const from = m.players[b.owner - 1];
    if (b.queue && b.queue.length) { for (const q of b.queue) from.gold += q.cost; b.queue = []; }
    b.owner = p.id; b.cut = false; b.conv = 0; b.convBy = 0;
    p.stats.captured++;
    m.events.push({ type: 'captured', owner: p.id, from: from.id, building: b.type, x: b.x, y: b.y, site: !!site });
  }
  // A cut-off building (or a wall that is all on one rival's land) fills a "switching" bar in that rival's colour;
  // when it is full the building is theirs. Back on its owner's land, the bar drains again.
  function switchSides(m, b, L, dt, time) {
    const q = L ? m.players[L - 1] : null;
    if (!q || q.out || q.raider || L === b.owner) { b.conv = Math.max(0, (b.conv || 0) - dt / time); if (!b.conv) b.convBy = 0; return false; }
    if (b.convBy !== L) { b.convBy = L; b.conv = 0; }
    b.conv = (b.conv || 0) + dt / time;
    if (b.conv >= 1) handOver(m, b, q);
    return true;
  }
  CF._switchSides = switchSides;

  // Enemy units on our land or within CF.DEFEND.edge of it (worked out twice a second).
  function intruders(m, p) {
    if (p.intr && m.t < p.intrT) return p.intr;
    p.intrT = m.t + 0.5;
    const E = CF.DEFEND.edge, ours = (x, y) => CF.ownerAt(m, x, y) === p.id;
    const near = (x, y) => { if (ours(x, y)) return true; for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; if (ours(x + Math.cos(a) * E, y + Math.sin(a) * E)) return true; } return false; };
    p.intr = new Set(m.units.filter((e) => e.alive && e.owner !== p.id && near(e.x, e.y)));
    return p.intr;
  }
  CF.intruders = intruders;
  // (K4-L) enemy fighters (things that can hurt) within r of x, y
  function fightersNear(m, p, x, y, r) { let n = 0; for (const o of m.units) if (o.alive && o.owner !== p.id && !CF.UNITS[o.type].support && !CF.UNITS[o.type].worker && Math.abs(o.x - x) < r && Math.abs(o.y - y) < r && hyp(o.x, o.y, x, y) < r) n++; for (const b of m.buildings) if (b.alive && b.done && b.owner !== p.id && !b.cut && CF.BUILDINGS[b.type] && CF.BUILDINGS[b.type].range && hyp(b.x, b.y, x, y) < CF.BUILDINGS[b.type].range + 20) n++; return n; } // (enemy towers and keeps count too)
  CF.fightersNear = fightersNear;
  // our own fighters and towers within r of x, y (so a guarded worker keeps working)
  function friendsNear(m, p, x, y, r) { let n = 0; for (const o of m.units) if (o.alive && o.owner === p.id && !CF.UNITS[o.type].support && !CF.UNITS[o.type].worker && Math.abs(o.x - x) < r && Math.abs(o.y - y) < r && hyp(o.x, o.y, x, y) < r) n++; for (const bb of m.buildings) if (bb.alive && bb.done && bb.owner === p.id && !bb.cut && CF.BUILDINGS[bb.type] && CF.BUILDINGS[bb.type].range && hyp(bb.x, bb.y, x, y) < CF.BUILDINGS[bb.type].range) n += 2; return n; }
  // a worker, scout or sapper keeps an eye out: an enemy fighter close by and it backs off for a moment
  function spooked(m, u, p, r, dt, guarded) {
    if (u.calmT > 0) u.calmT -= dt;
    if ((u.lookT = (u.lookT || 0) - dt) <= 0) { u.lookT = 0.3; const foes = fightersNear(m, p, u.x, u.y, r); if (foes && (!guarded || foes > friendsNear(m, p, u.x, u.y, r * 1.3))) u.calmT = CF.BRAIN.calm; } // (a guarded builder keeps working unless the enemies there outnumber our fighters and towers)
    return u.calmT > 0;
  }
  // somewhere safer: back toward our keep
  function fallBack(m, p, u) { const [hx, hy] = p.home, d = hyp(u.x, u.y, hx, hy); return d < 60 ? [hx + Math.cos(u.slot) * 30, hy + Math.sin(u.slot) * 30] : [u.x + ((hx - u.x) / d) * 120, u.y + ((hy - u.y) / d) * 120]; }
  function findTarget(m, u, st, p, free) {
    const defending = (!free && p.stance === 'defend') || u.homeGuard > m.t;
    const intr = defending && !p.raider ? intruders(m, p) : null;
    let best = null, bd = Infinity;
    const sight = st.sight;
    const ok = (o) => !defending || (intr && intr.has(o)) || CF.ownerAt(m, o.x, o.y) === p.id || hyp(o.x, o.y, p.home[0], p.home[1]) < 260 || hyp(o.x, o.y, u.x, u.y) < 90;
    for (const e of m.units) {
      if (!e.alive || e.owner === p.id) continue;
      const d = hyp(e.x, e.y, u.x, u.y);
      if (d > sight || !ok(e)) continue;
      // finish off hurt enemies first; archers love targets that can't hit back from range
      let score = (u.type === 'ram' ? d * 3 : d) * (0.55 + 0.45 * (e.hp / e.max));
      if (m.tgtCount && u.target !== e && (m.tgtCount.get(e) || 0) >= Math.ceil(e.hp / CF.BRAIN.focus.hpPer)) score *= CF.BRAIN.focus.over; // (K4-L: it has enough attackers already)
      if (u.type === 'archer' && e.type === 'ram') score *= 0.7;
      if (score < bd) { bd = score; best = e; }
    }
    // (K4-L) far away and already chased by more than twice what it needs: leave it to them
    if (best && m.tgtCount && u.target !== best && (m.tgtCount.get(best) || 0) >= 2 * Math.ceil(best.hp / CF.BRAIN.focus.hpPer) && hyp(best.x, best.y, u.x, u.y) > 90) { best = null; bd = Infinity; }
    for (const b of m.buildings) {
      if (!b.alive || b.owner === p.id) continue;
      const d = CF.distTo(b, u.x, u.y);
      if (isWall(b)) {
        // walls are only worth hitting when one is in our way
        if (b === u.blockW && u.blockT > 0 && d < 30) { const score = d * 0.5 + 10; if (score < bd) { bd = score; best = b; } }
        continue;
      }
      if (d > sight || !ok(b)) continue;
      const score = u.type === 'ram' ? d * 0.4 : d * 1.3;
      if (score < bd) { bd = score; best = b; }
    }
    // (Units leave surveyors alone: they don't push players or bots off their land, and never cut ropes. K2-K)
    // nothing in sight: defenders still answer the alarm for enemies on (or at the edge of) our land
    if (!best && intr && intr.size) {
      let bd2 = CF.DEFEND.alarm;
      for (const e of intr) { let d = hyp(e.x, e.y, u.x, u.y); if (m.tgtCount && u.target !== e && (m.tgtCount.get(e) || 0) >= Math.ceil(e.hp / CF.BRAIN.focus.hpPer)) d *= CF.BRAIN.focus.over; if (d < bd2 && e.alive) { bd2 = d; best = e; } } // (K4-L: spread out here too)
    }
    return best;
  }

  function moveUnit(m, u, st, gx, gy, dt) {
    u.moving = false;
    if (gx === undefined) return;
    const dx = gx - u.x, dy = gy - u.y, L = Math.hypot(dx, dy);
    if (L <= 3) return;
    const s = Math.min(L, st.speed * (CF.foreign(m, u.owner, u.x, u.y) ? CF.FOREIGN.slow : 1) * dt);
    const B = CF.bounds(m);
    u.x = Math.max(B.x0 + 4, Math.min(B.x1 - 4, u.x + (dx / L) * s));
    u.y = Math.max(B.y0 + 4, Math.min(B.y1 - 4, u.y + (dy / L) * s));
    u.moving = true; u.anim += dt * 8;
    if (Math.abs(dx) > 1 && u.atkT <= 0) u.face = dx > 0 ? 1 : -1;
  }

  // Builders: walk to the nearest unfinished building of ours and work on it. Two builders on one
  // site build it twice as fast. With nothing to build they wait by the keep.
  // A spot just past one end of a wall, to walk around it. Picks the end that makes the trip from
  // (x,y) to the goal shortest (or the other end when flip is set, e.g. after getting stuck).
  function detour(w, x, y, gx, gy, pad, flip) {
    const opts = [[w.x1, w.y1, w.x2, w.y2], [w.x2, w.y2, w.x1, w.y1]].map(([ex, ey, ox, oy]) => {
      const L = hyp(ex, ey, ox, oy) || 1, px = ex + ((ex - ox) / L) * pad, py = ey + ((ey - oy) / L) * pad;
      return { p: [px, py], cost: hyp(x, y, px, py) + hyp(px, py, gx, gy) };
    }).sort((a, b) => a.cost - b.cost);
    return opts[flip ? 1 : 0].p;
  }

  // Spots spread evenly over our land (so idle builders aren't all bunched up at the keep, and the
  // next site is never far away). Worked out every few seconds; each builder takes its own spot.
  function builderPosts(m, p) {
    if (p.bPosts && m.t < p.bPostsT) return p.bPosts;
    p.bPostsT = m.t + 4;
    const pts = [], step = 60, [hx, hy] = p.home;
    for (let y = hy - 720; y <= hy + 720; y += step) for (let x = hx - 720; x <= hx + 720; x += step) {
      { const B = CF.bounds(m); if (x < B.x0 + 20 || y < B.y0 + 20 || x > B.x1 - 20 || y > B.y1 - 20) continue; }
      // well inside our land (not right on the border)
      let inside = CF.ownerAt(m, x, y) === p.id;
      for (let k = 0; inside && k < 4; k++) inside = CF.ownerAt(m, x + [30, -30, 0, 0][k], y + [0, 0, 30, -30][k]) === p.id;
      if (inside) pts.push([x, y, Math.atan2(y - hy, x - hx), hyp(x, y, hx, hy)]);
    }
    // order them round the keep, then from the middle out, so picking every n-th one covers the land evenly
    pts.sort((a, b) => a[2] - b[2] || a[3] - b[3]);
    p.bPosts = pts.length ? pts : [[hx, hy + 30]];
    return p.bPosts;
  }
  function builderPost(m, p, u) {
    const ps = builderPosts(m, p);
    const crew = m.units.filter((o) => o.alive && o.owner === p.id && o.type === 'builder' && !o.job).sort((a, b) => a.id - b.id);
    const k = Math.max(0, crew.indexOf(u)), n = Math.max(1, crew.length);
    const q = ps[Math.floor(((k + 0.5) * ps.length) / n) % ps.length];
    return [q[0] + Math.cos(u.slot) * 10, q[1] + Math.sin(u.slot) * 10];
  }
  CF._builderPost = builderPost;

  function pickJob(m, u, p) {
    let best = null, bs = Infinity;
    for (const b of m.buildings) {
      if (!b.alive || b.done || b.owner !== p.id || b.cut) continue; // (K4-P: not on land that is no longer ours)
      if (b === u.skip && u.skipT > 0) continue; // couldn't reach it a moment ago
      const helpers = m.units.reduce((n, o) => n + (o !== u && o.alive && o.job === b ? 1 : 0), 0);
      if (fightersNear(m, p, b.x, b.y, CF.BRAIN.flee.builder)) continue; // (K4-L: not into a fight)
      const score = CF.distTo(b, u.x, u.y) + helpers * 140 + (b.cut ? 400 : 0) - 80 * (b.prog / b.need);
      if (helpers >= CF.BRAIN.siteCap) continue; // (K4-L: enough builders on it already)
      if (score < bs) { bs = score; best = b; }
    }
    return best;
  }
  function stepBuilder(m, u, st, p, dt) {
    u.retarget -= dt;
    if (u.atkT > 0) u.atkT -= dt;
    if (u.skipT > 0) u.skipT -= dt;
    // walking around an enemy wall
    if (u.via) {
      u.viaT -= dt;
      if (hyp(u.x, u.y, u.via[0], u.via[1]) < 6) { u.via = null; u.blockW = null; u.blockT = 0; }
      else if (u.viaT <= 0) { u.via = null; u.flip = !u.flip; } // that end didn't work: try the other one next time
      else { moveUnit(m, u, st, u.via[0], u.via[1], dt); return; }
    }
    if (u.job && (!u.job.alive || u.job.done || u.job.owner !== p.id || u.job.cut)) u.job = null; // (K4-P: stolen land: stop building there)
    // (K4-L) an enemy fighter close by: drop the work and back off toward the keep for a moment
    if (!p.raider && spooked(m, u, p, CF.BRAIN.flee.builder, dt, true)) { if (u.job) { u.skip = u.job; u.skipT = CF.BRAIN.calm; } u.job = null; u.fix = null; const [fx, fy] = fallBack(m, p, u); moveUnit(m, u, st, fx, fy, dt); return; }
    if (!u.job || u.retarget <= 0) { u.job = pickJob(m, u, p); u.retarget = 0.8 + m.R() * 0.4; }
    // nothing to build: mend a damaged building (when it is safe there)
    if (!u.job) {
      const RP = CF.BRAIN.repair;
      if (u.fix && (!u.fix.alive || u.fix.owner !== p.id || u.fix.hp >= u.fix.max)) u.fix = null;
      if (!u.fix && (u.fixT = (u.fixT || 0) - dt) <= 0) { u.fixT = 1; let bd = Infinity; for (const b of m.buildings) if (b.alive && b.done && b.owner === p.id && !isWall(b) && b.hp < b.max * RP.below && !fightersNear(m, p, b.x, b.y, RP.safe)) { const d = CF.distTo(b, u.x, u.y); if (d < bd) { bd = d; u.fix = b; } } }
      if (u.fix) {
        const f = u.fix, d = CF.distTo(f, u.x, u.y);
        if (d > 8) { const [tx, ty] = aimPoint(f, u.x, u.y); walkTo(m, u, st, tx, ty, dt); return; }
        f.hp = Math.min(f.max, f.hp + RP.hps * dt); u.moving = false; if (u.atkT <= 0) u.atkT = 0.45; const [ax] = aimPoint(f, u.x, u.y); u.face = ax >= u.x ? 1 : -1;
        if (f.hp >= f.max) { m.events.push({ type: 'repaired', owner: p.id, building: f.type, x: f.x, y: f.y }); u.fix = null; }
        return;
      }
    } else u.fix = null;
    let gx, gy;
    const j = u.job;
    if (j) {
      const d = CF.distTo(j, u.x, u.y);
      const w = u.blockW;
      if (d > 8 && w && w.alive && u.blockT > 0) {
        // an enemy wall is in the way: go round it; if that keeps failing, work on something else for a while
        u.blockedFor = (u.blockedFor || 0) + dt;
        if (u.blockedFor > 8) { u.skip = j; u.skipT = 12; u.job = null; u.blockedFor = 0; u.blockW = null; }
        else {
          const [tx, ty] = aimPoint(j, u.x, u.y);
          u.via = detour(w, u.x, u.y, tx, ty, w.thick / 2 + u.r + 16, u.flip); // (K3-O: wider, so two builders at a corner don't block each other)
          u.viaT = 6; u.blockW = null; u.blockT = 0;
        }
      } else if (d > 8) [gx, gy] = aimPoint(j, u.x, u.y);
      else {
        u.blockedFor = 0;
        // hammer away
        const was = j.prog;
        j.prog = Math.min(j.need, j.prog + dt * st.buildRate);
        j.hp = Math.min(j.max, j.hp + (j.max * 0.8 * (j.prog - was)) / j.need);
        const [ax] = aimPoint(j, u.x, u.y);
        u.face = ax >= u.x ? 1 : -1;
        if (u.atkT <= 0) u.atkT = 0.45;
        if (j.prog >= j.need) {
          j.done = true;
          m.events.push({ type: 'finished', owner: p.id, building: j.type, x: j.x, y: j.y });
          u.job = null; u.retarget = 0;
        }
      }
    } else [gx, gy] = builderPost(m, p, u); // nothing to build: wait somewhere on our land, spread out evenly
    moveUnit(m, u, st, gx, gy, dt);
  }

  function stepUnit(m, u, dt) {
    const st = CF.UNITS[u.type], p = m.players[u.owner - 1];
    if (u.blockT > 0) u.blockT -= dt;
    if (st.worker) { stepBuilder(m, u, st, p, dt); return; }
    if (u.type === 'priest') { stepPriest(m, u, st, p, dt); return; }
    if (u.type === 'scout') { stepScout(m, u, st, p, dt); return; }
    if (u.type === 'sapper') { stepSapper(m, u, st, p, dt); return; }
    u.cd -= dt; u.retarget -= dt;
    if (u.atkT > 0) u.atkT -= dt;
    const gone = (t) => !t.alive || (t.kind === 'unit' && t.owner === p.id); // dead, or one of ours now (converted)
    if (u.order && u.order.kind === 'target') {
      if (gone(u.order.t)) u.order = { kind: 'fight', x: u.x, y: u.y }; // got it: guard here
      else u.target = u.order.t;
    }
    if (u.target && gone(u.target)) { u.target = null; u.retarget = 0; }
    // (K3-U) Q: hunt the marked enemies, one after another (an enemy wall in the way gets smashed first)
    if (u.order && u.order.kind === 'hunt') {
      if (!u.target || gone(u.target) || u.retarget <= 0) { huntNext(m, p, u); u.retarget = 0.3 + m.R() * 0.15; }
      if (u.blockW && u.blockW.alive && u.blockT > 0) u.target = u.blockW;
    }
    const ord = u.order;
    if (ord && ord.kind === 'move') {
      // just walking: ignore everything until we get there, then guard the spot
      if (hyp(u.x, u.y, ord.x, ord.y) > 6) { u.target = null; walkTo(m, u, st, ord.x, ord.y, dt); return; }
      u.order = { kind: 'fight', x: ord.x, y: ord.y };
    }
    if (ord && ord.kind === 'area') {
      // a defender never chases far from its circle
      if (ord.defend && u.target && u.target.alive && hyp(u.target.x, u.target.y, ord.x, ord.y) > ord.r * CF.FIGHT.direct.chase) { u.target = null; u.retarget = 0; }
      if (u.retarget <= 0) {
        u.target = ord.defend ? defendTarget(m, p, u, ord) : enemyInCircle(m, p, u, ord);
        u.retarget = 0.25 + m.R() * 0.15;
      }
    } else if (!(ord && (ord.kind === 'target' || ord.kind === 'hunt')) && u.retarget <= 0) {
      const onTheWay = ord && ord.kind === 'fight' && hyp(u.x, u.y, ord.x, ord.y) > 40;
      u.target = onTheWay ? inTheWay(m, u, st, p) : findTarget(m, u, st, p, !!ord);
      // sent somewhere: don't wander too far chasing things
      if (u.target && ord && u.target !== u.blockW && hyp(u.x, u.y, ord.x, ord.y) < 60 && hyp(u.target.x, u.target.y, ord.x, ord.y) > 230) u.target = null;
      u.retarget = 0.35 + m.R() * 0.25;
    }
    let gx, gy;
    const t = u.target;
    if (t && t.alive) {
      const d = t.kind === 'building' ? CF.distTo(t, u.x, u.y) : hyp(t.x, t.y, u.x, u.y) - (t.r || 6);
      const [tx, ty] = t.kind === 'building' ? aimPoint(t, u.x, u.y) : [t.x, t.y];
      if (d > st.range) { gx = tx; gy = ty; }
      else {
        u.face = tx >= u.x ? 1 : -1;
        // archers back off from melee fighters that get too close (and keep shooting)
        if (u.type === 'archer' && t.kind === 'unit' && t.type !== 'archer' && d < 45) { gx = u.x - (t.x - u.x); gy = u.y - (t.y - u.y); }
        if (u.cd <= 0) {
          u.cd = st.cd * (0.9 + m.R() * 0.2);
          u.atkT = 0.25;
          {
            const mult = t.kind === 'building' ? st.vsBuild : st.vsUnit;
            // shots at a wall fly to one fixed spot on it (a wall's "middle" can be far away)
            if (u.type === 'archer') m.shots.push({ x: u.x, y: u.y - 8, target: t, lx: tx, ly: ty, fixed: isWall(t), dmg: st.dmg * mult * CF.FIGHT.pace, speed: 260, owner: p.id, kind: 'arrow', what: u.type, L0: Math.max(1, hyp(tx, ty, u.x, u.y)) });
            else { damage(m, t, st.dmg * mult * CF.FIGHT.pace * (0.85 + m.R() * 0.3), p.id, u.type); m.events.push({ type: 'hit', x: (u.x + tx) / 2, y: (u.y + ty) / 2 - 6, unit: u.type, face: u.face }); }
          }
        }
      }
    } else {
      u.target = null;
      if (u.order && u.order.kind === 'area') { gx = u.order.sx != null ? u.order.sx : u.order.x; gy = u.order.sy != null ? u.order.sy : u.order.y; } // our own spot in the circle
      else if (u.order) { gx = u.order.x; gy = u.order.y; } // guard the spot we were sent to
      else if (u.homeGuard > m.t && p.threatAt) { gx = p.threatAt[0] + Math.cos(u.slot) * 20; gy = p.threatAt[1] + Math.sin(u.slot) * 20; } // (K4-L: back home to deal with it)
      else if (p.stance === 'attack' && m.mode === 'survival' && !p.raider && raiderNear(m, p, u)) { const e = raiderNear(m, p, u); gx = e.x; gy = e.y; } // (K3-U) Attack in Survival: go and get the Raiders
      else if (p.stance === 'attack' && p.target) {
        if (p.rally && m.t < p.ai.rallyUntil) { gx = p.rally[0] + Math.cos(u.slot) * u.slotR * 0.7; gy = p.rally[1] + Math.sin(u.slot) * u.slotR * 0.7; } // gather first
        else {
          const q = m.players[p.target - 1];
          const fo = p.ai.focus; // (K4-P: a bot's army goes for one building together)
          const goal = q && !q.out ? (fo && fo.alive && fo.owner === q.id ? fo : m.buildings.filter((b) => b.alive && b.owner === q.id && !isWall(b)).sort((a, b) => hyp(a.x, a.y, u.x, u.y) - hyp(b.x, b.y, u.x, u.y))[0]) : null;
          if (goal) {
            // a unit far behind the army catches up with it first, instead of walking in alone
            const c = armyCenter(m, p), behind = c && c.n >= 3 && hyp(u.x, u.y, c.x, c.y) > 220 && hyp(u.x, u.y, goal.x, goal.y) > hyp(c.x, c.y, goal.x, goal.y) + 60;
            if (behind) { gx = c.x + Math.cos(u.slot) * 20; gy = c.y + Math.sin(u.slot) * 20; } else { gx = goal.x; gy = goal.y; }
          } else p.target = pickVictim(m, p);
        }
      }
      if (gx === undefined) [gx, gy] = guardPost(m, p, u);
    }
    moveUnit(m, u, st, gx, gy, dt);
  }

  // (K3-U) The Raider nearest to this unit, anywhere on the map (Attack in Survival hunts them down).
  function raiderNear(m, p, u) {
    if (u.rq && u.rqT > m.t && u.rq.alive) return u.rq;
    let best = null, bd = Infinity;
    for (const e of m.units) { if (!e.alive || !m.players[e.owner - 1].raider) continue; const d = hyp(e.x, e.y, u.x, u.y); if (d < bd) { bd = d; best = e; } }
    u.rq = best; u.rqT = m.t + 0.6;
    return best;
  }

  // Walk to a spot, going round an enemy wall if one is in the way (the way builders do).
  function walkTo(m, u, st, gx, gy, dt) {
    if (u.via) {
      u.viaT -= dt;
      if (hyp(u.x, u.y, u.via[0], u.via[1]) < 6) { u.via = null; u.blockW = null; u.blockT = 0; }
      else if (u.viaT <= 0) { u.via = null; u.flip = !u.flip; }
      else { moveUnit(m, u, st, u.via[0], u.via[1], dt); return; }
    }
    const w = u.blockW;
    if (w && w.alive && u.blockT > 0) { u.via = detour(w, u.x, u.y, gx, gy, w.thick / 2 + u.r + 16, u.flip) /* (K3-O: wider, so two units at a corner don't block each other) */; u.viaT = 6; u.blockW = null; u.blockT = 0; moveUnit(m, u, st, u.via[0], u.via[1], dt); return; }
    moveUnit(m, u, st, gx, gy, dt);
  }

  // Enemies inside a Direct Attack circle (also used by the screen to paint them red).
  CF.inCircle = function (m, p, x, y, r) {
    const out = [];
    for (const e of m.units) if (e.alive && e.owner !== p.id && hyp(e.x, e.y, x, y) <= r) out.push(e);
    for (const b of m.buildings) if (b.alive && b.owner !== p.id && CF.distTo(b, x, y) <= r) out.push(b);
    return out;
  };
  function enemyInCircle(m, p, u, ord) {
    let best = null, bd = Infinity;
    for (const e of CF.inCircle(m, p, ord.x, ord.y, ord.r * 1.1)) {
      if (isWall(e) && e !== u.blockW) continue; // walls only when one is in our way
      const d = e.kind === 'building' ? CF.distTo(e, u.x, u.y) * 1.2 : hyp(e.x, e.y, u.x, u.y) * (0.55 + 0.45 * (e.hp / e.max));
      if (d < bd) { bd = d; best = e; }
    }
    if (!best && u.blockW && u.blockW.alive && u.blockT > 0) best = u.blockW;
    // nothing left inside the circle (or on the way there): still hit back at an enemy that is attacking us
    if (!best) {
      const reach = CF.UNITS[u.type].range + 12;
      for (const e of m.units) if (e.alive && e.owner !== p.id && e.target === u && hyp(e.x, e.y, u.x, u.y) - (e.r || 6) <= reach) { const d = hyp(e.x, e.y, u.x, u.y); if (d < bd) { bd = d; best = e; } }
    }
    return best;
  }

  // A unit walking to where you sent it: only an enemy unit hitting it, or one (or a wall) right in its way.
  function inTheWay(m, u, st, p) {
    let best = null, bd = Infinity;
    for (const e of m.units) {
      if (!e.alive || e.owner === p.id) continue;
      const d = hyp(e.x, e.y, u.x, u.y);
      if ((e.target === u && d < st.range + 40) || d < st.range + 12) { if (d < bd) { bd = d; best = e; } }
    }
    if (!best && u.blockW && u.blockW.alive && u.blockT > 0) best = u.blockW;
    return best;
  }

  // Where the bulk of an attacking army is (fighters with no order of their own), worked out twice a second.
  function armyCenter(m, p) {
    if (p.armyC && m.t < p.armyCT) return p.armyC;
    p.armyCT = m.t + 0.5;
    let x = 0, y = 0, n = 0;
    for (const u of m.units) if (u.alive && u.owner === p.id && !u.order && !CF.UNITS[u.type].worker && !CF.UNITS[u.type].support) { x += u.x; y += u.y; n++; }
    p.armyC = n ? { x: x / n, y: y / n, n } : null;
    return p.armyC;
  }

  // Defend area: the nearest enemy unit inside the circle (or a little past its edge), anything attacking one of
  // our units or buildings in it, then enemy surveyors on our land in it. Buildings are left alone (defending,
  // not attacking).
  function defendTarget(m, p, u, ord) {
    const reach = ord.r * CF.FIGHT.direct.defendReach;
    let best = null, bd = Infinity;
    for (const e of m.units) {
      if (!e.alive || e.owner === p.id) continue;
      const dc = hyp(e.x, e.y, ord.x, ord.y);
      const hitsOurs = e.target && e.target.owner === p.id && hyp(e.target.x, e.target.y, ord.x, ord.y) <= ord.r;
      if (dc > reach && !hitsOurs) continue;
      const d = hyp(e.x, e.y, u.x, u.y) * (hitsOurs ? 0.6 : 1) * (0.55 + 0.45 * (e.hp / e.max)) * (m.tgtCount && u.target !== e && (m.tgtCount.get(e) || 0) >= Math.ceil(e.hp / CF.BRAIN.focus.hpPer) ? CF.BRAIN.focus.over : 1); // (K4-L: spread out)
      if (d < bd) { bd = d; best = e; }
    }
    if (!best && u.blockW && u.blockW.alive && u.blockT > 0) best = u.blockW;
    return best;
  }

  // How far our land reaches from home along angle a (in px).
  function edgeAlong(m, p, a, max) {
    const [hx, hy] = p.home;
    let r = 0;
    while (r < (max || 900) && CF.ownerAt(m, hx + Math.cos(a) * (r + 12), hy + Math.sin(a) * (r + 12)) === p.id) r += 12;
    return r;
  }
  // Where defenders stand: spread round the inside of our border and next to our buildings.
  function guardPosts(m, p) {
    if (p.posts && m.t < p.postsT) return p.posts;
    p.postsT = m.t + 3;
    const out = [];
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * TAU, r = Math.max(40, edgeAlong(m, p, a, 700) - 36);
      out.push([p.home[0] + Math.cos(a) * r, p.home[1] + Math.sin(a) * r]);
    }
    for (const b of m.buildings) if (b.alive && b.done && b.owner === p.id && !isWall(b) && b.type !== 'keep') out.push([b.x + 24, b.y + 20]);
    p.posts = out;
    return out;
  }
  function guardPost(m, p, u) {
    const ps = guardPosts(m, p), q = ps[u.id % ps.length];
    return [q[0] + Math.cos(u.slot) * 12, q[1] + Math.sin(u.slot) * 12];
  }
  CF.guardPosts = guardPosts;

  // (K4-L) While the army is out attacking, enemy fighters on our land send just enough of our nearest free fighters home.
  function homeGuard(m, p) {
    p.threatAt = null;
    if (p.stance !== 'attack') return;
    const foes = [...intruders(m, p)].filter((e) => e.alive && !CF.UNITS[e.type].support && !CF.UNITS[e.type].worker);
    if (!foes.length) return;
    const threat = foes.reduce((n, e) => n + unitPower(e), 0);
    p.threatAt = [foes.reduce((n, e) => n + e.x, 0) / foes.length, foes.reduce((n, e) => n + e.y, 0) / foes.length];
    const free = m.units.filter((u) => u.alive && u.owner === p.id && !u.order && !CF.UNITS[u.type].support && !CF.UNITS[u.type].worker).sort((a, b) => hyp(a.x, a.y, p.threatAt[0], p.threatAt[1]) - hyp(b.x, b.y, p.threatAt[0], p.threatAt[1]));
    let sent = 0;
    for (const u of free) { if (sent >= threat * CF.BRAIN.guard.margin) break; u.homeGuard = m.t + CF.BRAIN.guard.check + 0.5; sent += unitPower(u); }
  }
  CF.homeGuard = homeGuard;

  /* ---------- Priests: turn enemy units to our side ---------- */
  function findConvert(m, u, st, p) {
    if (CF.pop(m, p) >= CF.popCap(m, p)) return null;
    const defending = !u.order && p.stance === 'defend';
    let best = null, bs = Infinity;
    for (const e of m.units) {
      if (!e.alive || e.owner === p.id || e.type === 'priest') continue;
      if (p.raider && (CF.UNITS[e.type].worker || CF.UNITS[e.type].support)) continue; // raiders only take fighters
      const d = hyp(e.x, e.y, u.x, u.y);
      if (d > st.sight) continue;
      if (defending && CF.ownerAt(m, e.x, e.y) !== p.id && hyp(e.x, e.y, p.home[0], p.home[1]) > 260 && d > 90) continue;
      const score = d / (0.5 + CF.UNITS[e.type].cost / 100); // expensive units are worth more
      if (score < bs) { bs = score; best = e; }
    }
    return best;
  }
  function convert(m, e, p) {
    const from = e.owner;
    e.owner = p.id; e.target = null; e.order = null; e.job = null; e.conv = null; e.via = null; e.retarget = 0; e.spot = null;
    p.stats.converts++;
    m.events.push({ type: 'converted', owner: p.id, from, unit: e.type, x: e.x, y: e.y });
    const v = m.players[from - 1];
    if (v) v.ai.grudge[p.id] = (v.ai.grudge[p.id] || 0) + 150;
  }
  function stepPriest(m, u, st, p, dt) {
    if (u.cd > 0) u.cd -= dt;
    if (u.atkT > 0) u.atkT -= dt;
    u.retarget -= dt;
    let ord = u.order;
    if (ord && ord.kind === 'move') {
      if (hyp(u.x, u.y, ord.x, ord.y) > 6) { u.conv = null; walkTo(m, u, st, ord.x, ord.y, dt); return; }
      ord = u.order = { kind: 'fight', x: ord.x, y: ord.y };
    }
    if (ord && ord.kind === 'target') {
      const t = ord.t;
      if (t.kind === 'unit' && t.alive && t.owner !== p.id && t.type !== 'priest') { if (u.conv !== t) { u.conv = t; u.convT = 0; } }
      else ord = u.order = { kind: 'fight', x: u.x, y: u.y };
    }
    let c = u.conv;
    if (c && (!c.alive || c.owner === p.id)) c = u.conv = null;
    // 3: let go of a target that ran away (out of sight, off our land while defending, or far from our spot)
    if (c && !(ord && ord.kind === 'target')) {
      const far = hyp(c.x, c.y, u.x, u.y) > st.sight * 1.2;
      const offLand = !ord && p.stance === 'defend' && CF.ownerAt(m, c.x, c.y) !== p.id && hyp(c.x, c.y, p.home[0], p.home[1]) > 260;
      const leash = ord && hyp(c.x, c.y, ord.x, ord.y) > 230;
      if (far || offLand || leash) { c = u.conv = null; u.convT = 0; }
    }
    if (!c && u.cd <= 0 && u.retarget <= 0) { u.retarget = 0.5; c = u.conv = findConvert(m, u, st, p); u.convT = 0; }
    if (c && u.cd <= 0) {
      const d = hyp(c.x, c.y, u.x, u.y);
      if (d > st.range) { u.convT = Math.max(0, u.convT - dt * 2); walkTo(m, u, st, c.x, c.y, dt); return; }
      u.moving = false; u.face = c.x >= u.x ? 1 : -1;
      if (CF.pop(m, p) >= CF.popCap(m, p)) { u.conv = null; return; } // no room in our army
      u.convT += dt; u.atkT = 0.2;
      if (u.convT >= st.convert) { convert(m, c, p); u.conv = null; u.convT = 0; u.cd = st.cd; }
      return;
    }
    // nothing to convert: stay a little behind our fighters (or on our spot / guard post)
    let gx, gy;
    if (ord) { gx = ord.x; gy = ord.y; }
    else if (p.stance === 'attack') {
      let f = null, fd = Infinity;
      for (const o of m.units) if (o.alive && o.owner === p.id && !CF.UNITS[o.type].support && !CF.UNITS[o.type].worker) { const d = hyp(o.x, o.y, u.x, u.y); if (d < fd) { fd = d; f = o; } }
      if (f) { const a = Math.atan2(p.home[1] - f.y, p.home[0] - f.x); gx = f.x + Math.cos(a) * 30; gy = f.y + Math.sin(a) * 30; }
    }
    if (gx === undefined) [gx, gy] = guardPost(m, p, u);
    walkTo(m, u, st, gx, gy, dt);
  }

  /* ---------- Scouts: grow our land into empty ground ---------- */
  // Claim the EMPTY cells in a circle (never enemy land). Returns how many changed.
  function claimNeutral(m, id, x, y, r) {
    const c = m.cell, x0 = Math.max(0, Math.floor((x - r) / c)), x1 = Math.min(m.GW - 1, Math.floor((x + r) / c));
    const y0 = Math.max(0, Math.floor((y - r) / c)), y1 = Math.min(m.GH - 1, Math.floor((y + r) / c));
    const GW = m.GW, inside = (cx, cy) => cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1 && hyp((cx + 0.5) * c, (cy + 0.5) * c, x, y) <= r;
    // flood out from our own cells through EMPTY cells only, staying inside the circle
    const q = [], seen = new Set();
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) if (m.own[cy * GW + cx] === id) { q.push(cx, cy); seen.add(cy * GW + cx); }
    let n = 0;
    for (let h = 0; h < q.length; h += 2) {
      const qx = q[h], qy = q[h + 1];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = qx + dx, ny = qy + dy, k = ny * GW + nx;
        if (!inside(nx, ny) || seen.has(k) || m.own[k] !== 0) continue;
        seen.add(k); m.own[k] = id; n++; q.push(nx, ny);
      }
    }
    if (n) { m.dirty.push([Math.max(0, x0 - 1), Math.max(0, y0 - 1), Math.min(m.GW - 1, x1 + 1), Math.min(m.GH - 1, y1 + 1)]); m.landDirty = true; }
    return n;
  }
  CF._claimNeutral = claimNeutral;
  const touchesOwn = (m, p, x, y, r) => {
    if (CF.ownerAt(m, x, y) === p.id) return true;
    for (let k = 0; k < 8; k++) if (CF.ownerAt(m, x + Math.cos((k / 8) * TAU) * r, y + Math.sin((k / 8) * TAU) * r) === p.id) return true;
    return false;
  };
  // A good place to grow: just outside our border, on empty land, preferring dents in our border
  // (so land grows round, not in long fingers), away from enemies.
  function scoutSpot(m, p, u) {
    let best = null, bs = -Infinity;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU + m.R() * 0.3, e = edgeAlong(m, p, a, 900) + 14;
      const x = p.home[0] + Math.cos(a) * e, y = p.home[1] + Math.sin(a) * e;
      if (x < CF.bounds(m).x0 + 10 || y < CF.bounds(m).y0 + 10 || x > CF.bounds(m).x1 - 10 || y > CF.bounds(m).y1 - 10 || CF.ownerAt(m, x, y) !== 0) continue;
      let ownN = 0;
      for (let i = 0; i < 8; i++) if (CF.ownerAt(m, x + Math.cos((i / 8) * TAU) * 45, y + Math.sin((i / 8) * TAU) * 45) === p.id) ownN++;
      let danger = 0;
      for (const o of m.units) if (o.alive && o.owner !== p.id && !CF.UNITS[o.type].support && hyp(o.x, o.y, x, y) < 140) danger++;
      const crowd = m.units.filter((o) => o !== u && o.alive && o.owner === p.id && o.type === 'scout' && o.spot && hyp(o.spot[0], o.spot[1], x, y) < CF.BRAIN.spread.scout).length; // (K4-L: spread out)
      const score = ownN - danger * 2 - crowd * 5 - hyp(x, y, u.x, u.y) / 300 + m.R() * 0.5;
      if (score > bs) { bs = score; best = [x, y]; }
    }
    return best;
  }
  function stepScout(m, u, st, p, dt) {
    u.claimT -= dt; u.spotT -= dt;
    if (u.atkT > 0) u.atkT -= dt;
    const ord = u.order;
    let goal = null;
    if (ord) {
      if (ord.kind === 'target') u.order = null; // scouts don't fight
      else {
        goal = [ord.x, ord.y];
        if (ord.kind === 'move' && hyp(u.x, u.y, ord.x, ord.y) < 6) u.order = { kind: 'fight', x: ord.x, y: ord.y };
      }
    }
    if (!goal && spooked(m, u, p, CF.BRAIN.flee.scout, dt)) { u.spot = null; goal = fallBack(m, p, u); } // (K4-L: back off from enemy fighters)
    if (!goal) {
      if (!u.spot || u.spotT <= 0 || CF.ownerAt(m, u.spot[0], u.spot[1]) !== 0) { u.spot = scoutSpot(m, p, u); u.spotT = 6; }
      goal = u.spot || guardPost(m, p, u);
    }
    if (hyp(u.x, u.y, goal[0], goal[1]) > 5) walkTo(m, u, st, goal[0], goal[1], dt); else u.moving = false;
    if (u.claimT <= 0) {
      u.claimT = st.claimEvery;
      // only at the edge of our own land, so new land always joins up with old land
      if (touchesOwn(m, p, u.x, u.y, st.claimR - 4)) {
        const n = claimNeutral(m, p.id, u.x, u.y, st.claimR);
        if (n) { fillEnclosed(m, p.id); u.atkT = 0.5; m.events.push({ type: 'scoutClaim', owner: p.id, cells: n, x: u.x, y: u.y }); }
      }
    }
  }

  /* ---------- Sappers: dig up enemy land ---------- */
  // Enemy land cells inside the circle (not near any keep) become no one's again. Returns how many.
  function dig(m, p, x, y, r, keepSafe) {
    const c = m.cell, GW = m.GW, x0 = Math.max(0, Math.floor((x - r) / c)), x1 = Math.min(GW - 1, Math.floor((x + r) / c));
    const y0 = Math.max(0, Math.floor((y - r) / c)), y1 = Math.min(m.GH - 1, Math.floor((y + r) / c));
    const keeps = m.buildings.filter((b) => b.alive && b.type === 'keep');
    let n = 0;
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const k = cy * GW + cx, o = m.own[k], px = (cx + 0.5) * c, py = (cy + 0.5) * c;
      if (o === 0 || o === p.id || hyp(px, py, x, y) > r) continue;
      if (keeps.some((b) => hyp(px, py, b.x, b.y) < keepSafe)) continue;
      m.own[k] = 0; n++;
    }
    if (n) { m.dirty.push([Math.max(0, x0 - 1), Math.max(0, y0 - 1), Math.min(GW - 1, x1 + 1), Math.min(m.GH - 1, y1 + 1)]); m.landDirty = true; }
    return n;
  }
  CF._dig = dig;
  // A spot just inside a rival's border (their land, next to land that isn't theirs), away from their keep and
  // their army. Rivals we are attacking come first.
  function sapperSpot(m, p, u) {
    const st = CF.UNITS.sapper;
    let best = null, bs = -Infinity;
    for (const q of m.players) {
      if (q === p || q.out || q.raider) continue;
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * TAU + m.R() * 0.4, e = edgeAlong(m, q, a, 900) - 10;
        if (e < st.keepSafe) continue;
        const x = q.home[0] + Math.cos(a) * e, y = q.home[1] + Math.sin(a) * e;
        if (x < CF.bounds(m).x0 + 10 || y < CF.bounds(m).y0 + 10 || x > CF.bounds(m).x1 - 10 || y > CF.bounds(m).y1 - 10 || CF.ownerAt(m, x, y) !== q.id) continue;
        let danger = 0;
        for (const o of m.units) if (o.alive && o.owner === q.id && !CF.UNITS[o.type].support && !CF.UNITS[o.type].worker && hyp(o.x, o.y, x, y) < 160) danger++;
        const crowd = m.units.filter((o) => o !== u && o.alive && o.owner === p.id && o.type === 'sapper' && o.spot && hyp(o.spot[0], o.spot[1], x, y) < CF.BRAIN.spread.sapper).length; // (K4-L: spread out)
        const score = -danger * 3 - crowd * 3 - hyp(x, y, u.x, u.y) / 300 + (p.target === q.id ? 1.5 : 0) + m.R() * 0.5;
        if (score > bs) { bs = score; best = [x, y, q.id]; }
      }
    }
    return best;
  }
  function stepSapper(m, u, st, p, dt) {
    u.claimT -= dt; u.spotT -= dt;
    if (u.atkT > 0) u.atkT -= dt;
    const ord = u.order;
    let goal = null;
    if (ord) {
      if (ord.kind === 'target') u.order = null; // sappers don't fight
      else {
        goal = [ord.x, ord.y];
        if (ord.kind === 'move' && hyp(u.x, u.y, ord.x, ord.y) < 6) u.order = { kind: 'fight', x: ord.x, y: ord.y };
      }
    }
    if (!goal && spooked(m, u, p, CF.BRAIN.flee.sapper, dt)) { u.spot = null; u.spotT = 0; goal = fallBack(m, p, u); } // (K4-L: back off, then dig somewhere else)
    if (!goal) {
      const o = u.spot && CF.ownerAt(m, u.spot[0], u.spot[1]);
      if (!u.spot || u.spotT <= 0 || o === 0 || o === p.id) { u.spot = sapperSpot(m, p, u); u.spotT = 8; }
      goal = u.spot || guardPost(m, p, u);
    }
    if (hyp(u.x, u.y, goal[0], goal[1]) > 5) walkTo(m, u, st, goal[0], goal[1], dt); else u.moving = false;
    if (u.claimT <= 0) {
      u.claimT = st.digEvery;
      const here = CF.ownerAt(m, u.x, u.y);
      if (here !== 0 && here !== p.id) {
        const n = dig(m, p, u.x, u.y, st.digR, st.keepSafe);
        if (n) { u.atkT = 0.5; m.events.push({ type: 'sapperDig', owner: p.id, from: here, cells: n, x: u.x, y: u.y }); const v = m.players[here - 1]; if (v && !v.human) v.ai.digAt = { x: u.x, y: u.y, t: m.t }; }
      }
    }
  }

  // Push something round (a unit or a surveyor) out of every finished ENEMY wall it overlaps.
  // Returns the last wall that pushed it (or null).
  function wallPush(m, ent, ownerId, rad) {
    let hit = null;
    for (const w of m.buildings) {
      if (!w.alive || !w.done || w.type !== 'wall' || w.owner === ownerId) continue;
      const min = w.thick / 2 + rad;
      if (ent.x < Math.min(w.x1, w.x2) - min || ent.x > Math.max(w.x1, w.x2) + min || ent.y < Math.min(w.y1, w.y2) - min || ent.y > Math.max(w.y1, w.y2) + min) continue;
      const [cx, cy] = aimPoint(w, ent.x, ent.y);
      let dx = ent.x - cx, dy = ent.y - cy, d = Math.hypot(dx, dy);
      if (d >= min) continue;
      if (d < 0.01) { dx = -(w.y2 - w.y1); dy = w.x2 - w.x1; d = Math.hypot(dx, dy) || 1; } // right on the line: push sideways
      { const B = CF.bounds(m); ent.x = Math.max(B.x0 + 4, Math.min(B.x1 - 4, cx + (dx / d) * min)); ent.y = Math.max(B.y0 + 4, Math.min(B.y1 - 4, cy + (dy / d) * min)); }
      hit = w;
    }
    return hit;
  }

  function separate(m) {
    const us = m.units;
    for (let i = 0; i < us.length; i++) {
      const a = us[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < us.length; j++) {
        const b = us[j];
        if (!b.alive) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        if (Math.abs(dx) > 20 || Math.abs(dy) > 20) continue;
        const d = Math.hypot(dx, dy), min = a.r + b.r;
        if (d >= min) continue;
        const push = (min - (d || 0.1)) / 2;
        // push apart along the line between them, turned a little to one side, so two units that
        // meet head-on slide past each other instead of blocking each other forever
        const bx0 = d ? dx / d : 1, by0 = d ? dy / d : 0, nx = bx0 * 0.96 - by0 * 0.28, ny = by0 * 0.96 + bx0 * 0.28;
        a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
      }
    }
  }

  /* ================= surveyors ================= */

  /* ---------- bot thinking ---------- */

  // How close the nearest enemy (surveyor or unit) is to our rope or to us. Infinity if nobody is near.
  function ropeThreat(m, p) {
    const s = p.sv, pts = s.rope;
    let best = Infinity;
    const check = (x, y) => {
      for (let i = 0; i < pts.length; i += 3) { const d = Math.abs(pts[i][0] - x) + Math.abs(pts[i][1] - y); if (d < best) best = d; }
      const d = Math.abs(s.x - x) + Math.abs(s.y - y); if (d < best) best = d;
    };
    for (const q of m.players) if (q !== p && !q.out && q.sv.stun <= 0) check(q.sv.x, q.sv.y);
    for (const u of m.units) if (u.alive && u.owner !== p.id) check(u.x, u.y);
    return best;
  }

  /* ---- bots and walls / power-ups (K3-O) ---- */
  // The first enemy wall (one we can't walk through) across the straight path from (x1, y1) to (x2, y2), or null.
  function wallBetween(m, p, x1, y1, x2, y2) {
    const L = hyp(x1, y1, x2, y2), n = Math.max(1, Math.ceil(L / 10));
    let best = null, bt = Infinity;
    for (const w of m.buildings) {
      if (!w.alive || !w.done || w.type !== 'wall' || w.owner === p.id) continue;
      const pad = w.thick / 2 + 9;
      if (Math.max(x1, x2) < Math.min(w.x1, w.x2) - pad || Math.min(x1, x2) > Math.max(w.x1, w.x2) + pad || Math.max(y1, y2) < Math.min(w.y1, w.y2) - pad || Math.min(y1, y2) > Math.max(w.y1, w.y2) + pad) continue;
      for (let i = 1; i <= n; i++) { const k = i / n; if (distSeg(x1 + (x2 - x1) * k, y1 + (y2 - y1) * k, w.x1, w.y1, w.x2, w.y2) < pad) { if (k < bt) { bt = k; best = w; } break; } }
    }
    return best;
  }
  CF._wallBetween = wallBetween;
  // How much a bot wants a power-up now (0 = not at all): a heart only when it lost a life, the Mason's kit only with
  // damaged buildings, Second wind only when its stamina runs low, a rope shield most before it heads out.
  function pickupWant(m, p, k) {
    const s = p.sv;
    if (k.kind === 'heart') return p.lives < CF.ROPE_LIVES ? 1.7 : 0;
    if (k.kind === 'repair') return m.buildings.some((b) => b.alive && b.owner === p.id && b.done && b.hp < b.max * 0.7) ? 1.3 : 0;
    if (k.kind === 'stamina') return m.rules.stamina && s.stam < s.stamMax * 0.6 ? 1.4 : 0.2;
    if (k.kind === 'shield') return s.shieldT > 3 ? 0.2 : 1.3;
    if (k.kind === 'speed') return s.boostT > 3 ? 0.2 : 1;
    return 1; // gold
  }
  CF._pickupWant = pickupWant;
  CF._ai = { chooseDirection: (m, p) => chooseDirection(m, p), findHunt: (m, p, n) => findHunt(m, p, n), botSteer: (m, p, dt) => botSteer(m, p, dt) }; // (for tests)

  // (K4-P) Is this bot thinking the smart way right now? (less often on easier levels; never for a legacy bot)
  const smart = (m, p) => !p.ai.legacy && m.R() < (m.diff.smart == null ? 1 : m.diff.smart);
  const smartPlans = (m, p) => !p.ai.legacy && (m.diff.smart == null ? 1 : m.diff.smart) >= 0.6;
  // Plan the next loop from where we stand: for 12 directions, both turns and a few sizes, how much new land it wins
  // (open land is best, a rival's land is worth something, our own is wasted), how long the walk to our border is, and
  // whether an enemy surveyor could get to the rope before we close it. Returns the best { a, turn, leg, score }.
  function planLoop(m, p) {
    const s = p.sv, ai = p.ai, S = CF.styleOf(p), sp = CF.speedOf(p, m), width = (2 * sp) / 1.25, caution = (ai.caution || 1) * S.caution * m.diff.caution;
    const foes = m.players.filter((q) => q !== p && !q.out && !q.raider && !(q.sv.stun > 0.5));
    let best = null, bs = -Infinity;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU + m.R() * 0.3, ca = Math.cos(a), sa = Math.sin(a);
      let e = 0; while (e < 720 && CF.ownerAt(m, s.x + ca * (e + 16), s.y + sa * (e + 16)) === p.id) e += 16; // (to our border that way)
      const ex = s.x + ca * e, ey = s.y + sa * e;
      { const B = CF.bounds(m); if (ex < B.x0 + 40 || ey < B.y0 + 40 || ex > B.x1 - 40 || ey > B.y1 - 40) continue; }
      if (wallBetween(m, p, s.x, s.y, ex + ca * 70, ey + sa * 70)) continue;
      for (const turn of [1, -1]) for (const leg of CF.BOT.loop.legs) {
        const L = leg * ai.boldness * sp, nx = -sa * turn, ny = ca * turn;
        let gain = 0, own = 0, off = 0;
        for (const d of [30, 30 + L / 2, 30 + L]) for (const lat of [12, width / 2, width - 12]) {
          const x = ex + ca * d + nx * lat, y = ey + sa * d + ny * lat;
          { const B = CF.bounds(m); if (x < B.x0 + 20 || y < B.y0 + 20 || x > B.x1 - 20 || y > B.y1 - 20) { off++; continue; } }
          const o = CF.ownerAt(m, x, y);
          if (o === 0) gain += 2; else if (o === p.id) own++; else gain += S.steal;
        }
        if (off > 3) continue;
        // the rope is out for about this long; an enemy who can reach the loop sooner makes it a risky one
        const T = (2 * L + 60 + (Math.PI * width) / 2) / sp, cx = ex + ca * (30 + L / 2) + (nx * width) / 2, cy = ey + sa * (30 + L / 2) + (ny * width) / 2, rad = Math.hypot(L / 2 + 30, width / 2);
        let danger = 0;
        for (const q of foes) { const tq = Math.max(0, hyp(q.sv.x, q.sv.y, cx, cy) - rad) / CF.speedOf(q, m) + (q.sv.rope.length ? 0.8 : 0); if (tq < T) danger += (1 - tq / T) * 9 * caution; }
        // (K4-T) someone roped our land a moment ago: stay on that side, and keep the loops short
        let lean = 0;
        if (ai.watch && m.t < ai.watch.until) { const G = CF.BOT.guard, wa = Math.atan2(ai.watch.y - s.y, ai.watch.x - s.x); lean = G.pull * Math.cos(angDiff(wa, a)) - (leg > CF.BOT.loop.legs[0] ? G.short : 0); }
        const score = gain - own * 1.2 - danger - e / 260 + lean + m.R() * 1.2;
        if (score > bs) { bs = score; best = { a, turn, leg: L / sp, score, danger }; }
      }
    }
    return best;
  }
  // Seconds to spare: how soon the nearest enemy surveyor could be on our rope, less how soon we could be home.
  // (Units are left out: only surveyors cut ropes.)
  function ropeSlack(m, p) {
    const s = p.sv, pts = s.rope;
    if (!pts.length) return Infinity;
    let tE = Infinity;
    for (const q of m.players) {
      if (q === p || q.out || q.raider || q.sv.stun > 0.4) continue;
      let d = hyp(q.sv.x, q.sv.y, s.x, s.y);
      for (let i = 0; i < pts.length; i += 3) { const di = hyp(pts[i][0], pts[i][1], q.sv.x, q.sv.y); if (di < d) d = di; }
      const t = d / CF.speedOf(q, m); if (t < tE) tE = t;
    }
    return tE - hyp(s.x, s.y, pts[0][0], pts[0][1]) / CF.speedOf(p, m);
  }
  CF._plan = { planLoop, ropeSlack };
  CF._hunt = (m, p, ropeLen) => findHunt(m, p, ropeLen); // (K4-T, for tests) // (for tests)
  // Score 12 directions: open land is good, enemy land is worth stealing, enemies nearby are dangerous.
  function chooseDirection(m, p) {
    const s = p.sv, caution = p.ai.caution || 1;
    let best = p.ai.dir, bs = -Infinity;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU + m.R() * 0.3;
      let score = 0;
      for (const d of [110, 190, 270]) {
        const x = s.x + Math.cos(a) * d, y = s.y + Math.sin(a) * d;
        { const B = CF.bounds(m); if (x < B.x0 + 30 || y < B.y0 + 30 || x > B.x1 - 30 || y > B.y1 - 30) { score -= 6; continue; } }
        if (wallBetween(m, p, s.x, s.y, x, y)) { score -= 7; break; } // (K3-O: an enemy wall that way: we'd only bump into it)
        const o = CF.ownerAt(m, x, y);
        score += o === 0 ? 2 : o === p.id ? -1.5 : 0.5; // enemy land is tempting but risky (they cut ropes on their land)
        for (const q of m.players) if (q !== p && !q.out && hyp(q.sv.x, q.sv.y, x, y) < 230) score -= 5 * caution;
        for (const u of m.units) if (u.alive && u.owner !== p.id && hyp(u.x, u.y, x, y) < 150) score -= 1.2 * caution;
      }
      score += m.R() * 1.5;
      if (score > bs) { bs = score; best = a; }
    }
    return best;
  }

  // Look for an enemy rope worth cutting. Ropes of players on their last life are extra tempting.
  // Bots defend: they only chase rope that comes onto (or right next to) their own land.
  function findHunt(m, p, ropeLen) {
    const s = p.sv;
    // Revenge: whoever cut our rope gets chased, even far outside our land (while ours is short).
    const rv = p.ai.revenge && m.t < p.ai.revenge.until ? m.players[p.ai.revenge.id - 1] : null;
    const shielded = s.shieldT > 2; // (K3-O: our own rope can't be cut, so we can afford to hunt with it out)
    if (rv && !rv.out && rv.sv.rope.length >= 2 && rv.sv.safe <= 0 && !(rv.sv.shieldT > 0) && (ropeLen < 110 || shielded)) {
      let best = null, bd = 950 * m.diff.hunt;
      const pts = rv.sv.rope;
      for (let i = 0; i < pts.length; i += 2) { const d = hyp(pts[i][0], pts[i][1], s.x, s.y); if (d < bd && !wallBetween(m, p, s.x, s.y, pts[i][0], pts[i][1])) { bd = d; best = { q: rv, i, revenge: true }; } }
      if (best) return best;
    }
    // (K4-T) guard: a rope lying on OUR land is cut from much farther away, with no going easy on a human, and
    // even when our own rope is out (then we run home first)
    const G = CF.BOT.guard, base = (60 + 160 * p.ai.aggro) * m.diff.hunt, guard = !p.ai.legacy && m.diff.guard ? Math.max(base, G.reach * m.diff.guard) : 0;
    const out = ropeLen >= 12 && !shielded;
    if (out && !(guard && m.diff.guard >= G.homeAt)) return null;
    let best = null, bd = base;
    for (const q of m.players) {
      if (q === p || q.out || q.sv.rope.length < 4 || q.sv.safe > 0 || q.sv.shieldT > 0) continue; // (K3-O: a shielded rope can't be cut)
      const pts = q.sv.rope;
      for (let i = 0; i < pts.length; i += 2) {
        const o = CF.ownerAt(m, pts[i][0], pts[i][1]);
        const nearOurs = o === p.id || CF.ownerAt(m, pts[i][0] + 30, pts[i][1]) === p.id || CF.ownerAt(m, pts[i][0] - 30, pts[i][1]) === p.id ||
          CF.ownerAt(m, pts[i][0], pts[i][1] + 30) === p.id || CF.ownerAt(m, pts[i][0], pts[i][1] - 30) === p.id;
        if (o !== p.id && !(nearOurs && p.ai.aggro > 0.85)) continue; // only the boldest bots cut ropes just outside their land
        const ours = !!guard && o === p.id;
        if (out && !ours) continue;
        const raw = hyp(pts[i][0], pts[i][1], s.x, s.y) * (q.lives <= 1 ? 0.7 : 1);
        const d = ours ? raw * (base / guard) : raw * (q.human ? m.diff.humanFocus : 1);
        if (d < bd && !wallBetween(m, p, s.x, s.y, pts[i][0], pts[i][1])) { bd = d; best = { q, i, guard: ours, home: out }; }
      }
    }
    return best;
  }

  function botSteer(m, p, dt) {
    const s = p.sv, ai = p.ai;
    ai.caution = p.lives <= 1 ? 1.7 : 1;
    ai.thinkT -= dt;
    const think = ai.thinkT <= 0;
    if (think) ai.thinkT = (0.15 + m.R() * 0.12) * m.diff.think; // a human-like reaction delay (shorter on harder levels)

    // 1. Cut a nearby enemy rope (only while our own rope is short, so we don't risk much).
    if (think) ai.hunt = findHunt(m, p, s.rope.length);
    if (ai.hunt && ai.hunt.q.sv.shieldT > 0) ai.hunt = null; // (K3-O: they picked up a rope shield: no point chasing it)
    const h = ai.hunt;
    if (h && h.home && s.rope.length && !h.q.out && h.q.sv.rope.length) ai.flee = true; // (K4-T) someone is roping our land while we are out: home first
    const huntPt = h && !(h.home && s.rope.length) && !h.q.out && h.q.sv.rope.length ? h.q.sv.rope[Math.min(h.i, h.q.sv.rope.length - 1)] : null;
    if (huntPt && h.guard) ai.watch = { x: huntPt[0], y: huntPt[1], until: m.t + CF.BOT.guard.watch }; // (K4-T) remember where they came in
    if (huntPt) {
      s.sprint = h.guard ? s.boost > 0.5 && hyp(huntPt[0], huntPt[1], s.x, s.y) < CF.BOT.guard.sprint : s.boost > 1.5 && hyp(huntPt[0], huntPt[1], s.x, s.y) < 140; // a quick dash to cut it (K4-T: a longer one on our own land)
      s.a += angDiff(Math.atan2(huntPt[1] - s.y, huntPt[0] - s.x), s.a) * Math.min(1, dt * 6);
    } else if (!s.rope.length) {
      s.sprint = false;
      // 2. At home: aim the next loop at open or stealable land, away from danger.
      // (a power-up close by is worth a detour: hearts more so when we have lost a life)
      if (think && m.pickups.length) {
        let best = null, bd = 260;
        for (const k of m.pickups) { const want = pickupWant(m, p, k); if (want <= 0 || wallBetween(m, p, s.x, s.y, k.x, k.y)) continue; const d = hyp(k.x, k.y, s.x, s.y) / want; if (d < bd) { bd = d; best = k; } }
        if (best) { ai.dir = Math.atan2(best.y - s.y, best.x - s.x); ai.mode = 'pickup'; }
      }
      if (think && ai.towerDue > m.t && !ai.rescue && ai.mode !== 'reclaim') { ai.mode = 'hold'; ai.holdUntil = ai.towerDue; } // (K4-T) home, to place the guard tower
      if (think && ai.rescue && ai.rescue.why !== 'sapper') {
        // win land back: head for the spot, and plan a loop round it (three points, then home)
        const S = ai.rescue, H = [s.x, s.y], L = Math.max(1, hyp(S.x, S.y, H[0], H[1])), ux = (S.x - H[0]) / L, uy = (S.y - H[1]) / L, R = S.keep ? 70 : 55;
        ai.dir = Math.atan2(uy, ux); ai.mode = 'reclaim';
        ai.wps = [[S.x - uy * R, S.y + ux * R], [S.x + ux * R, S.y + uy * R], [S.x + uy * R, S.y - ux * R]];
      } else if (think && ai.mode !== 'pickup' && ai.mode !== 'reclaim' && !(ai.mode === 'hold' && m.t < ai.holdUntil) && (ai.mode !== 'home' || m.R() < 0.05)) {
        // (K4-P) plan the loop: where to, which way to turn, how big. If every plan is a bad one, stay home a moment.
        const plan = smart(m, p) ? planLoop(m, p) : null;
        if (plan && plan.score < CF.BOT.loop.minScore && (ai.holds = (ai.holds || 0) + 1) < CF.BOT.loop.maxHolds) { ai.mode = 'hold'; ai.holdUntil = m.t + CF.BOT.loop.hold; ai.plan = null; }
        else { ai.holds = 0; ai.plan = plan; ai.dir = plan ? plan.a : chooseDirection(m, p); ai.mode = 'home'; }
      }
      if (ai.mode === 'hold') { if (hyp(s.x, s.y, p.home[0], p.home[1]) < 60) { s.sprint = false; return [0, 0]; } ai.dir = Math.atan2(p.home[1] - s.y, p.home[0] - s.x); } // (waiting: back by the keep)
      if (ai.mode === 'reclaim' && !ai.rescue) ai.mode = 'back';
      if (ai.mode === 'pickup' && !m.pickups.length) ai.mode = 'back';
      s.a += angDiff(ai.dir, s.a) * Math.min(1, dt * 3);
    } else {
      // 3. Out with a rope: loop, but run home the moment someone gets close to the rope.
      const reclaiming = ai.mode === 'reclaim' || ai.mode === 'reclaimOut';
      ai.mode = reclaiming && ai.wps && ai.wps.length ? 'reclaimOut' : 'out';
      ai.out += dt;
      // (on easier levels a bot sometimes doesn't notice the danger in time)
      const safe = s.shieldT > 1.5; // (K3-O: our rope can't be cut)
      // (K4-P) smart bots judge it by time: could an enemy be on the rope before we are home? (soldiers can't cut ropes)
      const scared = smartPlans(m, p) ? ropeSlack(m, p) < CF.BOT.loop.slack * ai.caution * CF.styleOf(p).caution * m.diff.caution : ropeThreat(m, p) < 170 * ai.caution * m.diff.caution;
      if (think && !safe && scared && m.R() >= m.diff.slip) ai.flee = true;
      if (safe && ai.flee && ropeThreat(m, p) > 60) ai.flee = false;
      // (with a shield or Swift boots the loop can be bigger; when the shield is about to run out, head home)
      const big = safe ? 1.7 : s.boostT > 2 ? 1.3 : 1;
      if (think && s.shieldT > 0 && s.shieldT <= 1.5 && s.rope.length > 20) ai.flee = true;
      const tooLong = s.rope.length > (150 * big) / ai.caution || (m.rules.stamina && !(s.freshT > 0) && s.stam < ai.out * 0.9 + 1); // (and head back before running out of stamina)
      s.sprint = !!(ai.flee && s.boost > 0.5);
      if (ai.mode === 'reclaimOut' && !ai.flee && !tooLong) {
        // follow the loop round the spot we are winning back, then go home (that closes the loop)
        const w = ai.wps[0];
        if (hyp(w[0], w[1], s.x, s.y) < 22) ai.wps.shift();
        if (ai.wps.length) s.a += angDiff(Math.atan2(w[1] - s.y, w[0] - s.x), s.a) * Math.min(1, dt * 5);
        else { ai.out = ai.outT + ai.turnT; ai.mode = 'out'; }
      } else if (ai.flee || tooLong || ai.out >= (ai.outT + ai.turnT) * big) {
        ai.homeT -= dt;
        if (ai.homeT <= 0) { ai.homeT = 0.6; ai.home = nearestOwn(m, p); }
        s.a += angDiff(Math.atan2(ai.home[1] - s.y, ai.home[0] - s.x), s.a) * Math.min(1, dt * (ai.flee ? 7 : 3.5));
      } else if (ai.out >= ai.outT * big) s.a += (ai.turn * 1.25 * dt) / big; // wide turns = round claims (wider with a shield or boots)
    }
    const e = 50;
    const B = CF.bounds(m); if (s.x < B.x0 + e || s.x > B.x1 - e || s.y < B.y0 + e || s.y > B.y1 - e) s.a += angDiff(Math.atan2(m.h / 2 - s.y, m.w / 2 - s.x), s.a) * Math.min(1, dt * 5);
    // bumped into an enemy wall: walk round the end that suits where we want to go. If that end turns
    // out to be blocked too (a corner), the next try uses the other end.
    if (s.via) {
      s.viaT -= dt;
      if (hyp(s.x, s.y, s.via[0], s.via[1]) < 8) { s.via = null; s.blockW = null; }
      else if (s.viaT <= 0) { s.via = null; s.flip = !s.flip; }
      else return [s.via[0] - s.x, s.via[1] - s.y];
    }
    // (K3-O) look ahead: an enemy wall right in front? Go round it now instead of walking into it.
    if (!s.blockW) { const ahead = wallBetween(m, p, s.x, s.y, s.x + Math.cos(s.a) * 48, s.y + Math.sin(s.a) * 48); if (ahead) { s.blockW = ahead; s.seen = (s.seen || 0) + 1; } }
    if (s.blockW && s.blockW.alive) {
      const w = s.blockW;
      s.via = detour(w, s.x, s.y, s.x + Math.cos(s.a) * 300, s.y + Math.sin(s.a) * 300, w.thick / 2 + 16, s.flip);
      s.viaT = 3; s.blockW = null; s.blockT = 0;
      if (!s.rope.length && think) ai.mode = 'back'; // at home: pick another way out afterwards
      return [s.via[0] - s.x, s.via[1] - s.y];
    }
    return [Math.cos(s.a), Math.sin(s.a)];
  }

  // The nearest bit of our own land (where to run when fleeing).
  function nearestOwn(m, p) {
    let best = p.home, bd = Infinity;
    for (let k = 0; k < m.own.length; k += 7) {
      if (m.own[k] !== p.id) continue;
      const x = (k % m.GW) * m.cell, y = Math.floor(k / m.GW) * m.cell, d = hyp(x, y, p.sv.x, p.sv.y);
      if (d < bd) { bd = d; best = [x, y]; }
    }
    return best;
  }

  function stepSurveyor(m, p, dt) {
    const s = p.sv;
    s.bob += dt * 10;
    s.moving = false;
    if (s.safe > 0) s.safe -= dt;
    if (s.bumpT > 0) s.bumpT -= dt;
    // stamina (Survival only): drains off your land, fills up on it; tired (slow) once it's empty, until you're home
    s.stamMax = CF.staminaMax(p);
    const home = CF.ownerAt(m, s.x, s.y) === p.id;
    if (s.boostT > 0) s.boostT -= dt;
    if (s.shieldT > 0) s.shieldT -= dt;
    if (!m.rules.stamina) { s.stam = s.stamMax; s.tired = false; }
    else {
      if (s.freshT > 0) { s.freshT -= dt; s.stam = s.stamMax; s.tired = false; }
      if (home) { s.stam = Math.min(s.stamMax, s.stam + CF.STAMINA.refill * dt); s.tired = false; }
      else if (!(s.freshT > 0)) { s.stam = Math.max(0, s.stam - dt); if (s.stam <= 0) s.tired = true; }
    }
    // Boost (sprint): drains while you sprint and move; fills back up a moment after you stop
    const SP = CF.SPRINT;
    const going = p.human ? Math.hypot(s.inX, s.inY) > 0.01 : s.moving0, trying = !!(s.sprint && going && s.stun <= 0);
    s.sprinting = trying && s.boost > 0;
    if (trying) { if (s.sprinting) s.boost = Math.max(0, s.boost - dt); s.restT = SP.delay; } // (no refill while you keep trying to sprint)
    else if ((s.restT -= dt) <= 0) s.boost = Math.min(CF.boostFull(p), s.boost + SP.refill * dt);
    if (s.stun > 0) { s.stun -= dt; return; }
    const [vx, vy] = p.human ? [s.inX, s.inY] : botSteer(m, p, dt);
    const L = Math.hypot(vx, vy);
    s.moving0 = L > 0.01; // (so sprinting only uses Boost while you are really walking)
    if (L > 0.01) {
      const sp = CF.speedOf(p, m);
      const B = CF.bounds(m);
      s.x = Math.max(B.x0 + 6, Math.min(B.x1 - 6, s.x + (vx / L) * sp * dt));
      s.y = Math.max(B.y0 + 6, Math.min(B.y1 - 6, s.y + (vy / L) * sp * dt));
      s.a = Math.atan2(vy, vx);
      s.moving = true;
    }
    // enemy walls stop you; remember which one so bots can walk around it
    const w = wallPush(m, s, p.id, 8);
    if (w) { s.blockW = w; s.blockT = 0.5; } else if ((s.blockT -= dt) <= 0) s.blockW = null;
    const inside = CF.ownerAt(m, s.x, s.y) === p.id;
    if (!inside) {
      const last = s.rope[s.rope.length - 1];
      if (!last) {
        s.rope.push([s.x, s.y]);
        if (!p.human) {
          const ai = p.ai;
          ai.out = 0; ai.flee = false; ai.homeT = 0;
          ai.outT = ((0.8 + m.R() * 1.4) * ai.boldness) / (ai.caution || 1); // smaller loops on the last life
          ai.turnT = 2.2 + m.R() * 0.8; ai.turn = m.R() < 0.5 ? 1 : -1;
          if (ai.plan) { ai.outT = ai.plan.leg / (ai.caution || 1); ai.turn = ai.plan.turn; ai.plan = null; } // (K4-P: the loop it planned)
        }
      } else if (hyp(s.x, s.y, last[0], last[1]) >= CF.SURVEYOR.ropeStep) s.rope.push([s.x, s.y]);
    } else if (s.rope.length) {
      if (s.rope.length > 3) {
        s.rope.push([s.x, s.y]);
        const n = claimLoop(m, p.id, s.rope);
        if (CF.sepOf(m, p) !== 'off') separate2(m, p);
        p.stats.claims++;
        m.events.push({ type: 'claim', owner: p.id, cells: n, x: s.x, y: s.y });
      }
      s.rope = [];
      if (!p.human) { p.ai.mode = 'back'; p.ai.flee = false; } // pick a fresh direction next think
    }
  }

  // Another player's surveyor touching your rope snaps it. (Units can't: only players and bots cut ropes.)
  function ropeChecks(m) {
    for (const p of m.players) {
      const rope = p.sv.rope;
      if (rope.length < 2 || p.out || p.sv.safe > 0 || p.sv.shieldT > 0) continue;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const [x, y] of rope) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
      x0 -= 8; y0 -= 8; x1 += 8; y1 += 8;
      const touches = (x, y) => {
        if (x < x0 || x > x1 || y < y0 || y > y1) return false;
        for (let i = 0; i < rope.length - 1; i++) if (distSeg(x, y, rope[i][0], rope[i][1], rope[i + 1][0], rope[i + 1][1]) < 6) return true;
        return distSeg(x, y, rope[rope.length - 1][0], rope[rope.length - 1][1], p.sv.x, p.sv.y) < 6 && Math.hypot(x - p.sv.x, y - p.sv.y) > 10;
      };
      let by = null;
      for (const q of m.players) if (q !== p && !q.out && q.sv.stun <= 0 && touches(q.sv.x, q.sv.y)) { by = q.id; break; }
      if (by) snap(m, p, by);
    }
  }

  /* ================= bot economy ================= */

  // Towers go on the side facing the nearest rival; factories and barracks hide on the far side.
  function placeBuilding(m, p, type, inner) {
    let foe = null, fd = Infinity;
    for (const q of m.players) if (q !== p && !q.out) { const d = hyp(q.home[0], q.home[1], p.home[0], p.home[1]); if (d < fd) { fd = d; foe = q; } }
    // Bots follow the same rule as you: they can only build close to their surveyor.
    let best = null, bs = -Infinity;
    for (let k = 0; k < 40; k++) {
      const ra = m.R() * TAU, rd = Math.sqrt(m.R()) * (m.rules.reach - 10);
      const x = p.sv.x + Math.cos(ra) * rd, y = p.sv.y + Math.sin(ra) * rd;
      if (CF.canBuild(m, p, type, x, y)) continue;
      const a = Math.atan2(y - p.home[1], x - p.home[0]), d = hyp(x, y, p.home[0], p.home[1]);
      let toward = 0;
      if (foe) { const fa = Math.atan2(foe.home[1] - p.home[1], foe.home[0] - p.home[0]); toward = Math.cos(a - fa); }
      // deep inside our land is safer (harder to cut off)
      let depth = 0;
      for (let i = 0; i < 6; i++) { const aa = (i / 6) * TAU; if (CF.ownerAt(m, x + Math.cos(aa) * 50, y + Math.sin(aa) * 50) === p.id) depth++; }
      // (K4-T) a guard tower stands where it covers the most of our buildings (the keep counts for three)
      let cover = 0;
      if (inner) {
        const R = CF.BUILDINGS.tower.range, TW = CF.BOT.towers;
        for (const b of m.buildings) { if (!b.alive || b.owner !== p.id || isWall(b)) continue; const bd = hyp(b.x, b.y, x, y); if (b.type === 'tower') { if (bd < TW.apart) cover -= 3; } else if (bd < R) cover += b.type === 'keep' ? 3 : 1; }
        if (cover < TW.cover) continue;
      }
      const score = (inner ? cover + toward * 0.6 : type === 'tower' ? toward * 2 + d / 200 : -toward - d / 300) + depth * 0.35 + m.R() * 0.5;
      if (score > bs) { bs = score; best = [x, y]; }
    }
    return best ? CF.build(m, p, type, best[0], best[1]).ok : false;
  }

  // A short wall just inside our border, across the way to the nearest rival.
  function findWallSpot(m, p) {
    let foe = null, fd = Infinity;
    for (const q of m.players) if (q !== p && !q.out) { const d = hyp(q.home[0], q.home[1], p.home[0], p.home[1]); if (d < fd) { fd = d; foe = q; } }
    if (!foe) return false;
    const a0 = Math.atan2(foe.home[1] - p.home[1], foe.home[0] - p.home[0]);
    for (let k = 0; k < 14; k++) {
      const a = a0 + (m.R() - 0.5) * 2.4, e = edgeAlong(m, p, a);
      if (e < 100) continue;
      const cx = p.home[0] + Math.cos(a) * (e - 28), cy = p.home[1] + Math.sin(a) * (e - 28), L = 70 + m.R() * 60, nx = -Math.sin(a), ny = Math.cos(a);
      const size = p.gold > 500 ? 1 : 0;
      const x1 = cx + (nx * L) / 2, y1 = cy + (ny * L) / 2, x2 = cx - (nx * L) / 2, y2 = cy - (ny * L) / 2;
      if (hyp(cx, cy, p.sv.x, p.sv.y) > m.rules.reach - L / 2) continue; // (has to be within reach of our surveyor)
      if (!CF.canWall(m, p, x1, y1, x2, y2, size, { noGold: true })) return { x1, y1, x2, y2, size, cost: CF.wallCost(L, size) };
    }
    return null;
  }

  function botEconomy(m, p, dt) {
    const ai = p.ai, S = CF.styleOf(p), smartA = smartPlans(m, p);
    ai.econT -= dt;
    if (ai.econT > 0) return;
    ai.econT = (0.9 + m.R() * 0.6) * (0.6 + 0.4 * m.diff.think);
    for (const k in ai.grudge) ai.grudge[k] *= 0.96; // grudges fade
    const nF = CF.count(m, p, 'factory'), nB = CF.count(m, p, 'barracks'), nT = CF.count(m, p, 'tower');
    const army = CF.pop(m, p) - CF.unitCount(m, p, 'builder'); // fighters only
    // Who is on (or near) our land right now, and how strong are they compared with us?
    const intruders = m.units.filter((u) => u.alive && u.owner !== p.id && !CF.UNITS[u.type].worker && (CF.ownerAt(m, u.x, u.y) === p.id || hyp(u.x, u.y, p.home[0], p.home[1]) < 300));
    const threatPower = intruders.reduce((n, u) => n + unitPower(u), 0);
    const myPower = CF.armyPower(m, p);
    let want = null, inner = false;
    // (K4-T) a standing guard: towers by the keep as the match goes on (sooner on harder levels), whoever is around
    const TW = CF.BOT.towers, gt = m.t * (m.diff.guard || 0);
    const guardTowers = ai.legacy || gt < TW.first ? 0 : Math.min(TW.max, 1 + Math.floor((gt - TW.first) / TW.every));
    // Builders build everything, so keep two around. Don't pile up sites nobody can work on.
    const builders = CF.unitCount(m, p, 'builder'), sites = CF.sitesLeft(m, p);
    if (builders < CF.START.builders && p.gold >= CF.UNITS.builder.cost && CF.pop(m, p) < CF.popCap(m, p) && CF.buy(m, p, 'builder').ok) return; // (a cut-off keep can't make one: carry on)
    const canPlace = builders > 0 && sites <= builders;
    if (intruders.length && nB && myPower < threatPower * 1.2 && p.gold >= 40) want = 'unit';
    else if (intruders.length && nT < 2 + Math.floor(m.t / 180) && p.gold >= 125 && (!nB || myPower < threatPower)) want = 'tower';
    else if (nF >= 2 && CF.pop(m, p) >= CF.popCap(m, p) - 2 && CF.popCap(m, p) < CF.ECON.popMax && !m.buildings.some((b) => b.alive && !b.done && b.owner === p.id && b.type === 'house') && p.gold >= CF.BUILDINGS.house.cost) want = 'house';
    // (K4-T) before one more factory: the guard tower when it is due, and a second and third Barracks sooner (an army
    // can only be trained as fast as there are Barracks, and gold was being left lying about)
    else if (nB && nT < guardTowers && p.gold >= 125 && m.t >= (ai.towerT || 0)) { want = 'tower'; inner = true; }
    else if (!ai.legacy && nB === 1 && nF >= 4 + S.ecoFirst && p.gold >= 150) want = 'barracks';
    else if (!ai.legacy && nB === 2 && nF >= 9 && m.t > 240 && p.gold >= 150) want = 'barracks';
    else if (nF < 2 + Math.floor(p.land / 4) && p.gold >= 100 && (nF < 2 + S.ecoFirst || nB)) want = 'factory';
    else if (!nB && p.gold >= 150) want = 'barracks';
    else if (nB < 2 && nF >= 4 && p.gold >= 250) want = 'barracks';
    else if (S.towers && nB && nT < S.towers + Math.floor(m.t / 240) && p.gold >= 125 && m.R() < 0.5) want = 'tower'; // (K4-P: styles that like towers)
    else if (nB && p.gold >= (p.stance === 'attack' ? 40 : 60)) want = 'unit';
    // now and then a wall on our border facing the nearest rival (not on Easy); save a little for it
    const wallDue = m.diff.walls && !intruders.length && canPlace && m.t > ai.wallT && CF.count(m, p, 'wall') < Math.round((1 + Math.floor(m.t / 150)) * S.walls);
    const spot = wallDue ? findWallSpot(m, p) : null;
    if (spot && p.gold >= spot.cost) { ai.wallT = m.t + 20 + m.R() * 20; if (CF.buildWall(m, p, spot.x1, spot.y1, spot.x2, spot.y2, spot.size).ok) want = null; }
    else if (spot && want === 'unit') want = null; // a good spot and nearly enough gold: save up for the wall
    if (want === 'unit') {
      // Decide what to buy next and SAVE for it (instead of always grabbing the cheapest soldier).
      if (ai.nextUnit && m.t > ai.nextT) ai.nextUnit = null; // waited too long: pick again
      if (!ai.nextUnit) {
        ai.nextT = m.t + 25;
        // counter what's coming: archers against fighters, rams when we're the ones attacking
        const melee = intruders.filter((u) => u.type !== 'archer').length;
        const rams = CF.unitCount(m, p, 'ram');
        const r = m.R();
        let type = r < S.units.soldier ? 'soldier' : 'archer';
        if (p.stance === 'attack' && rams < (army / 4) * S.ram && r < 0.5 * Math.min(1.6, S.ram)) type = 'ram';
        else if (melee > 2 && r < 0.6) type = 'archer';
        // a scout or two to grow land, and priests once the army is big enough to protect them
        const nScout = CF.unitCount(m, p, 'scout'), nPriest = CF.unitCount(m, p, 'priest');
        if (!intruders.length && nScout < (m.diff.rally ? 2 : 1) + S.scouts && nF >= 2 && r < 0.45) type = 'scout';
        else if (!intruders.length && army >= 5 && CF.unitCount(m, p, 'sapper') < 1 + S.sappers && r > 0.55 && r < 0.7 + 0.08 * S.sappers) type = 'sapper';
        else if (nPriest < Math.round((1 + Math.floor(army / 9)) * S.priests) && army >= 5 && r > 0.75 - 0.1 * (S.priests - 1)) type = 'priest';
        ai.nextUnit = type;
      }
      if (p.gold >= CF.UNITS[ai.nextUnit].cost) { const r = CF.buy(m, p, ai.nextUnit); if (r.ok) ai.nextUnit = null; }
      else if (intruders.length && myPower < threatPower && p.gold >= CF.UNITS.soldier.cost) CF.buy(m, p, 'soldier'); // losing a fight at home: no time to save
    } else if (want && canPlace) {
      const ok = placeBuilding(m, p, want, inner);
      // (K4-T) a guard tower with no good spot in reach: the surveyor walks home (see botSteer) and it is tried again
      // from there, with the gold kept for it; if that takes too long, other things first and try again later
      if (inner) {
        if (ok) { ai.towerDue = 0; ai.holdUntil = m.t; }
        else if (!(ai.towerDue > 0)) ai.towerDue = m.t + CF.BOT.towers.wait;
        else if (m.t > ai.towerDue) { ai.towerDue = 0; ai.towerT = m.t + CF.BOT.towers.later; }
      }
    }

    // Watch out (K2-O): a held keep, a building switching sides, a Sapper digging our land, or a sudden big loss of
    // land. The army goes to defend that spot and the surveyor loops round it to win the land back.
    watchOut(m, p, army);

    // Army: defend when invaded, attack only when clearly stronger, and pull back to regroup if an attack goes badly.
    if ((intruders.length && threatPower > myPower * 0.5) || ai.alarmUntil > m.t) { if (p.stance !== 'defend') CF.setStance(m, p, 'defend'); }
    else if (p.stance === 'defend') {
      const vid = pickVictim(m, p), q = vid && m.players[vid - 1];
      // (K4-P) smart bots count what would really meet them (an army that is away from home doesn't), follow their
      // style, strike sooner at someone who hurt them, and rest after an attack that failed
      const def = q ? (smartA ? Math.min(defensePower(m, q), homeDefense(m, q) + 2) : defensePower(m, q)) : 0, sore = q && ai.grudge[q.id] > 120;
      const go = (q && m.t >= (smartA ? S.early : 0) && !(ai.nextAttack > m.t) && army >= (smartA ? S.minArmy : 6) && myPower > def * m.diff.attackRatio * (smartA ? S.ratio * (sore ? 0.85 : 1) : 1)) || (q && m.timeLeft < 150 && army >= 4) || // (or a late push)
        (q && m.endless && m.t > CF.ENDLESS.pushAfter && army >= CF.ENDLESS.pushArmy); // (endless: they get bolder, so it ends)
      if (go) {
        CF.setStance(m, p, 'attack'); p.target = q.id; ai.attackPower = myPower; ai.focus = null;
        if (!ai.legacy) leaveGuard(m, p); // (K4-T) not everyone marches
        // gather at our border first, then go in together (not on Easy)
        if (m.diff.rally) { const a = Math.atan2(q.home[1] - p.home[1], q.home[0] - p.home[0]), e = Math.max(40, edgeAlong(m, p, a) - 30); p.rally = [p.home[0] + Math.cos(a) * e, p.home[1] + Math.sin(a) * e]; ai.rallyUntil = m.t + 14; }
      }
    } else if (p.stance === 'attack') {
      const q = p.target ? m.players[p.target - 1] : null;
      const losing = myPower < ai.attackPower * 0.4 || (smartA && q && !q.out && army < 4 && myPower < homeDefense(m, q) * 0.6);
      if (losing) { CF.setStance(m, p, 'defend'); ai.focus = null; if (smartA) ai.nextAttack = m.t + CF.BOT.attack.rest; }
      else ai.focus = smartA && q && !q.out ? pickFocus(m, p, q) : null;
    }
    if (p.stance !== 'attack' && ai.guardIds && ai.guardIds.length) { // (K4-T) the army is home again: the guard rejoins it
      for (const u of m.units) if (u.alive && u.owner === p.id && ai.guardIds.includes(u.id) && u.order && u.order.homeGuard) { u.order = null; u.retarget = 0; }
      ai.guardIds = [];
    }
    // gathered enough? then march now
    if (p.stance === 'attack' && p.rally && m.t < ai.rallyUntil) {
      const fighters = m.units.filter((u) => u.alive && u.owner === p.id && !u.order && !CF.UNITS[u.type].worker && !CF.UNITS[u.type].support);
      if (fighters.filter((u) => hyp(u.x, u.y, p.rally[0], p.rally[1]) < 90).length >= fighters.length * 0.75) ai.rallyUntil = 0;
    }
  }

  // (K4-T) When the army goes out, some of it stays by the keep (the ones nearest to it) and fights what comes close.
  function leaveGuard(m, p) {
    const HG = CF.BOT.homeGuard, ai = p.ai;
    const list = m.units.filter((u) => u.alive && u.owner === p.id && !u.order && !CF.UNITS[u.type].worker && !CF.UNITS[u.type].support && u.type !== 'ram');
    const n = Math.min(list.length - HG.march, Math.max(HG.min, Math.round(list.length * HG.share * Math.min(1.2, m.diff.guard || 0))));
    ai.guardIds = [];
    if (n <= 0 || !m.diff.guard) return 0;
    const stay = list.sort((a, b) => hyp(a.x, a.y, p.home[0], p.home[1]) - hyp(b.x, b.y, p.home[0], p.home[1])).slice(0, n);
    CF.command(m, p, stay, 'defend', p.home[0], p.home[1], null, HG.radius);
    for (const u of stay) if (u.order) u.order.homeGuard = true;
    ai.guardIds = stay.map((u) => u.id);
    return stay.length;
  }
  CF._leaveGuard = leaveGuard;
  // What is the most urgent thing we are losing? { x, y, why, keep } or null.
  const RESCUE_VALUE = { keep: 100, barracks: 6, factory: 5, tower: 4, house: 3, wall: 1 };
  function trouble(m, p) {
    let best = null, bs = 0;
    for (const b of m.buildings) {
      if (!b.alive || b.owner !== p.id) continue;
      let v = 0;
      if (b.type === 'keep' && (b.held > 0 || b.cut)) v = 100 + (b.held || 0);
      else if (b.conv > 0 && b.convBy) v = (RESCUE_VALUE[b.type] || 1) * (1 + b.conv * 3);
      else if (b.cut && b.type !== 'wall') v = (RESCUE_VALUE[b.type] || 1) * 0.6;
      if (v > bs) { bs = v; best = { x: b.x, y: b.y, why: b.type === 'keep' ? 'keep' : 'building', keep: b.type === 'keep' }; }
    }
    if (best) return best;
    // a Sapper digging our land
    const dig = p.ai.digAt && m.t - p.ai.digAt.t < 6 ? p.ai.digAt : null;
    if (dig) return { x: dig.x, y: dig.y, why: 'sapper' };
    return null;
  }
  function watchOut(m, p, army) {
    const ai = p.ai;
    // a sudden big loss of land: be careful for a while (defend, more units)
    ai.landLog = ai.landLog || [];
    ai.landLog.push([m.t, p.land]);
    while (ai.landLog.length && m.t - ai.landLog[0][0] > 25) ai.landLog.shift();
    const peak = ai.landLog.reduce((k, e) => Math.max(k, e[1]), 0);
    if (peak > 3 && p.land < peak * 0.72) { if (!(ai.alarmUntil > m.t)) m.events.push({ type: 'botAlarm', owner: p.id, why: 'land' }); ai.alarmUntil = m.t + 25; }
    const tr = trouble(m, p);
    if (!tr) { endRescue(m, p); return; }
    const was = ai.rescue;
    ai.rescue = { x: tr.x, y: tr.y, why: tr.why, keep: tr.keep, until: m.t + 10 };
    if (!was || hyp(was.x, was.y, tr.x, tr.y) > 40) m.events.push({ type: 'botRescue', owner: p.id, why: tr.why, x: tr.x, y: tr.y });
    // the army: (most of) it defends the spot; a Sapper gets hunted by the nearest two
    const fighters = m.units.filter((u) => u.alive && u.owner === p.id && !CF.UNITS[u.type].worker && !CF.UNITS[u.type].support);
    if (tr.why === 'sapper') {
      const sap = m.units.find((u) => u.alive && u.owner !== p.id && u.type === 'sapper' && hyp(u.x, u.y, tr.x, tr.y) < 120);
      if (sap) { const near = fighters.slice().sort((a, b) => hyp(a.x, a.y, sap.x, sap.y) - hyp(b.x, b.y, sap.x, sap.y)).slice(0, 2); CF.command(m, p, near, 'target', 0, 0, sap); ai.rescueIds = near.map((u) => u.id); }
      return;
    }
    const send = fighters.slice().sort((a, b) => hyp(a.x, a.y, tr.x, tr.y) - hyp(b.x, b.y, tr.x, tr.y)).slice(0, Math.max(3, Math.ceil(fighters.length * (tr.keep ? 1 : 0.6))));
    const fresh = send.filter((u) => !(u.order && u.order.kind === 'defend' && hyp(u.order.x, u.order.y, tr.x, tr.y) < 40));
    if (fresh.length) CF.command(m, p, fresh, 'defend', tr.x, tr.y, null, 110);
    ai.rescueIds = send.map((u) => u.id);
  }
  function endRescue(m, p) {
    const ai = p.ai;
    if (!ai.rescue) return;
    if (m.t < ai.rescue.until && trouble(m, p)) return;
    ai.rescue = null; ai.wps = null;
    for (const u of m.units) if (u.alive && u.owner === p.id && (ai.rescueIds || []).includes(u.id)) { u.order = null; u.retarget = 0; } // back to the normal plan
    ai.rescueIds = [];
  }
  CF._trouble = trouble;

  /* ================= step ================= */

  /* ---------- Survival waves ---------- */
  // Wave n: base + grow*n units (times the difficulty factor), from one random edge of the map,
  // all marching on your buildings. Later waves bring archers, rams and priests.
  // (K3-U) When the first wave comes and the gap between waves, per difficulty. The first wave waits longer when
  // you start with less gold (prepPerGold seconds for each gold short of prepGold), never past firstMax.
  CF.waveTiming = function (m) {
    const T = CF.SURVIVAL.timing[m.diffId] || CF.SURVIVAL.timing.normal, S = CF.SURVIVAL;
    const short = Math.max(0, S.prepGold - ((m.rules && m.rules.startGold) || 0));
    const H = S.hard, gap = m.hardWaves ? Math.max(H.gapMin, T.gap - H.gapCut * (m.wave || 0)) : T.gap;
    return { first: Math.min(S.firstMax, T.first + short * S.prepPerGold), gap };
  };
  CF.isSurge = (m, n) => !!m.hardWaves && n > 0 && n % CF.SURVIVAL.hard.surge.every === 0;
  CF.waveSize = (m, n) => { const S = CF.SURVIVAL, Q = m.hardWaves ? S.hard : S; return Math.max(1, Math.round((Q.base + Q.grow * n) * (S.waves[m.diffId] || 1) * (CF.isSurge(m, n) ? S.hard.surge.k : 1))); };
  // (K5-Y) Waves beaten: every wave before the one that is on, and that one too once its last Raider is down.
  CF.wavesBeaten = (m) => Math.max(0, m.wave - 1, m.beaten || 0);
  function countBeaten(m) {
    const was = m.beaten || 0, now = Math.max(0, m.wave - (m.wave && m.t - (m.waveT || 0) > 0.5 && !CF.raidersLeft(m) ? 0 : 1));
    if (now <= was) return;
    m.beaten = now;
    const you = m.players.find((p) => !p.raider);
    if (m.hardWaves) for (const ty of CF.SURVIVAL.unlocks.list) { const at = CF.unlockAt(ty); if (at > was && at <= now) m.events.push({ type: 'unlock', owner: you.id, unit: ty }); }
  }
  // (K5-Y) Survival: which wave you have to beat for a unit (0: yours from the start), and whether it is still locked.
  // Bots, rival lords and campaign defences have every unit.
  CF.unlockAt = function (type) { const U = CF.SURVIVAL.unlocks; return (U.list.indexOf(type) + 1) * U.every; };
  CF.unitLocked = (m, p, type) => !!(m.hardWaves && p.human && CF.unlockAt(type) > CF.wavesBeaten(m));
  CF.lockText = (type) => CF.UNITS[type].name + ' unlocks after you beat wave ' + CF.unlockAt(type);
  // the next unit you will unlock (or null)
  CF.nextUnlock = (m, p) => CF.SURVIVAL.unlocks.list.find((ty) => CF.unitLocked(m, p, ty)) || null;
  // (K5-Y) The next wave now: why you can't ('' = you can). A campaign defence never skips past its last wave.
  CF.raidersLeft = (m) => m.units.reduce((k, u) => k + (u.alive && m.players[u.owner - 1].raider ? 1 : 0), 0);
  CF.skipWaveWhy = function (m) {
    const K = CF.SURVIVAL.skip, you = m.players.find((p) => !p.raider);
    if (m.mode !== 'survival' || m.over || !you || you.out) return 'Survival only';
    if (m.raidGoal && m.wave >= m.raidGoal) return 'This is the last wave';
    if (!m.wave) return '';
    const left = CF.raidersLeft(m), most = Math.floor((m.waveCount || 0) * K.left);
    if (left > most) return 'Beat ' + (left - most) + ' more Raider' + (left - most === 1 ? '' : 's') + ' first';
    if (m.t - (m.waveT || 0) < K.rest) return 'The wave has only just come';
    return '';
  };
  CF.skipWave = function (m) {
    const why = CF.skipWaveWhy(m);
    if (why) return { ok: false, reason: why };
    m.nextWave = m.t; m.skips = (m.skips || 0) + 1; m.waveT = m.t; m.waveCount = 0; // (one press, one wave: stepWaves fills these in again)
    return { ok: true };
  };
  function stepWaves(m) {
    if (m.t < m.nextWave) return;
    const raid = m.players.find((p) => p.raider), you = m.players.find((p) => !p.raider);
    if (!raid || !you || you.out) return;
    m.wave++;
    m.nextWave = m.t + CF.waveTiming(m).gap;
    const H = CF.SURVIVAL.hard, surge = CF.isSurge(m, m.wave), tough = m.hardWaves ? Math.min(H.hpMax, H.hp * (m.wave - 1)) : 0, limit = m.hardWaves ? H.maxAlive : CF.SURVIVAL.maxAlive;
    if (m.hardWaves) { const k = m.arenaK; setArena(m); if (m.arenaK > k) { m.dirty.push([0, 0, m.GW - 1, m.GH - 1]); m.events.push({ type: 'arena', share: m.arenaK }); } }
    const alive = m.units.reduce((k, u) => k + (u.alive && u.owner === raid.id ? 1 : 0), 0);
    const n = Math.max(0, Math.min(CF.waveSize(m, m.wave), limit - alive)), kinds = CF.SURVIVAL.mix.filter((k) => m.wave >= k.from).map((k) => k.type);
    const side = Math.floor(m.R() * 4), along = 0.15 + m.R() * 0.7;
    const B = CF.bounds(m), spotOn = (s) => [[B.x0 + (B.x1 - B.x0) * along, B.x1 - 20, B.x0 + (B.x1 - B.x0) * along, B.x0 + 20][s], [B.y0 + 20, B.y0 + (B.y1 - B.y0) * along, B.y1 - 20, B.y0 + (B.y1 - B.y0) * along][s]];
    const [ex, ey] = spotOn(side), [ex2, ey2] = surge ? spotOn((side + 2) % 4) : [ex, ey];
    for (let i = 0; i < n; i++) {
      // a few of each kind, mostly soldiers
      const r = m.R(), type = kinds[Math.min(kinds.length - 1, Math.floor(r * r * kinds.length * 1.3))];
      const a = m.R() * TAU, rr = 10 + m.R() * 40;
      const u = spawnUnit(m, raid, type, Math.max(B.x0 + 6, Math.min(B.x1 - 6, (i & 1 ? ex2 : ex) + Math.cos(a) * rr)), Math.max(B.y0 + 6, Math.min(B.y1 - 6, (i & 1 ? ey2 : ey) + Math.sin(a) * rr)));
      if (tough) { u.max = Math.round(u.max * (1 + tough)); u.hp = u.max; }
    }
    m.waveT = m.t; m.waveCount = n;
    raid.stance = 'attack'; raid.target = you.id;
    m.events.push({ type: 'wave', wave: m.wave, count: n, x: ex, y: ey, side, surge });
    // (K3-U) rarely, a rival lord settles on the map
    const RV = CF.SURVIVAL.rival;
    if (m.rules.rivals && m.wave >= RV.from && m.rivals < RV.max && !m.players.some((q) => q.rival && !q.out) && m.R() < RV.chance) spawnRival(m, you);
  }
  // A spot for a rival lord: on open land, away from you, your land and the map edge.
  function rivalSpot(m, you) {
    const RV = CF.SURVIVAL.rival, r0 = CF.START.radius + 50;
    for (let k = 0; k < 120; k++) {
      const B = CF.bounds(m), x = B.x0 + r0 + 20 + m.R() * (B.x1 - B.x0 - 2 * r0 - 40), y = B.y0 + r0 + 20 + m.R() * (B.y1 - B.y0 - 2 * r0 - 40);
      if (hyp(x, y, you.sv.x, you.sv.y) < RV.keepAway || hyp(x, y, you.home[0], you.home[1]) < RV.keepAway) continue;
      let open = CF.ownerAt(m, x, y) === 0;
      for (let j = 0; open && j < 12; j++) { const a = (j / 12) * TAU; open = CF.ownerAt(m, x + Math.cos(a) * r0, y + Math.sin(a) * r0) === 0; }
      // and not on top of your own land's edge (a ring further out must be free of your land too)
      for (let j = 0; open && j < 16; j++) { const a = (j / 16) * TAU; open = CF.ownerAt(m, x + Math.cos(a) * r0 * 1.5, y + Math.sin(a) * r0 * 1.5) !== you.id; }
      if (open) return [Math.round(x), Math.round(y)];
    }
    return null;
  }
  function spawnRival(m, you) {
    const at = rivalSpot(m, you);
    if (!at) return null;
    const info = CF.PLAYERS[1 + (m.rivals % (CF.PLAYERS.length - 1))];
    const p = addPlayer(m, info, at[0], at[1], {});
    p.rival = true; p.gold = m.rules.startGold + CF.SURVIVAL.rival.gold;
    for (let k = 0; k < CF.START.builders; k++) spawnUnit(m, p, 'builder', p.home[0] - 30 + k * 60, p.home[1] + 34);
    m.rivals++;
    countLand(m);
    m.events.push({ type: 'rival', owner: p.id, x: at[0], y: at[1] });
    return p;
  }
  CF._spawnRival = spawnRival; // (tests, Dev Mode)

  /* ---------- power-ups ---------- */
  function pickKind(m) {
    const K = CF.PICKUPS.kinds, list = CF.PICKUPS.modes[m.mode] || Object.keys(K);
    const ids = list.filter((k) => K[k] && !K[k].heart && (k !== 'stamina' || m.rules.stamina));
    let r = m.R() * ids.reduce((n, k) => n + K[k].w, 0);
    for (const k of ids) { r -= K[k].w; if (r <= 0) return k; }
    return ids[0];
  }
  function stepPickups(m, dt) {
    const P = CF.PICKUPS;
    if (!m.rules.powerups && !m.rules.hearts) return;
    // (K5-D) a power-up on claimed land (anyone's) never runs out: it stays full until someone takes it; on open land
    // it counts down as before
    for (let i = m.pickups.length - 1; i >= 0; i--) {
      const k = m.pickups[i];
      if (CF.ownerAt(m, k.x, k.y)) { k.life = P.life; k.kept = true; continue; }
      k.kept = false;
      if ((k.life -= dt) <= 0) m.pickups.splice(i, 1);
    }
    m.pickT -= dt;
    if (m.pickT <= 0) {
      m.pickT = P.every * (0.7 + m.R() * 0.6);
      // (K5-D) ones kept on claimed land don't stop new ones on open land; never more than twice the usual in all
      if (m.pickups.filter((k) => !k.kept).length < P.max && m.pickups.length < P.max * 2) {
        // hearts only (power-ups off), or any kind
        const kind = m.rules.powerups && (!m.rules.hearts || m.R() > 0.18) ? pickKind(m) : 'heart';
        // (K5-Y) only on land nobody owns (no open land, no power-up this time), away from buildings and the edge
        let spot = null;
        for (let k = 0; k < P.tries && !spot; k++) {
          const B = CF.bounds(m), x = B.x0 + 60 + m.R() * (B.x1 - B.x0 - 120), y = B.y0 + 60 + m.R() * (B.y1 - B.y0 - 120);
          if (CF.ownerAt(m, x, y) !== 0) continue;
          if (m.buildings.some((b) => b.alive && CF.distTo(b, x, y) < 40)) continue;
          spot = [x, y];
        }
        if (spot) { m.pickups.push({ id: m.nextId++, kind, x: spot[0], y: spot[1], life: P.life }); m.events.push({ type: 'pickupSpawn', kind, x: spot[0], y: spot[1] }); }
      }
    }
    for (const p of m.players) {
      if (p.out || p.raider || p.sv.stun > 0) continue;
      for (let i = m.pickups.length - 1; i >= 0; i--) {
        const k = m.pickups[i];
        if (hyp(k.x, k.y, p.sv.x, p.sv.y) > P.r + 8) continue;
        if (k.kind === 'heart' && p.lives >= CF.ROPE_LIVES) continue; // full lives: leave it for someone who needs it
        m.pickups.splice(i, 1);
        CF.applyPickup(m, p, k.kind);
        m.events.push({ type: 'pickup', owner: p.id, kind: k.kind, x: k.x, y: k.y });
      }
    }
  }
  CF.applyPickup = function (m, p, kind) {
    const K = CF.PICKUPS.kinds[kind], s = p.sv;
    if (!K) return false;
    p.stats.pickups++;
    if (kind === 'gold') p.gold += K.amount;
    else if (kind === 'speed') s.boostT = K.time;
    else if (kind === 'shield') s.shieldT = K.time;
    else if (kind === 'stamina') { s.freshT = K.time; s.stam = s.stamMax; s.tired = false; }
    else if (kind === 'heart') p.lives = Math.min(CF.ROPE_LIVES, p.lives + 1);
    else if (kind === 'repair') for (const b of m.buildings) if (b.alive && b.owner === p.id && b.done) b.hp = Math.min(b.max, b.hp + b.max * K.heal);
    return true;
  };

  CF.step = function (m, dt) {
    if (m.over) return;
    m.t += dt;
    m.tick++;
    m.timeLeft = Math.max(0, m.timeLeft - dt);

    for (const p of m.players) {
      if (p.out) continue;
      if (p.raider) continue;
      stepSurveyor(m, p, dt);
      stepPlans(m, p);
      if (!p.human) botEconomy(m, p, dt);
    }
    if (m.mode === 'survival') { stepWaves(m); countBeaten(m); }
    stepPickups(m, dt);
    ropeChecks(m);

    // (K4-L) who is going after whom (so nobody piles on), and home guards for armies that are out attacking
    m.tgtCount = new Map(); for (const u of m.units) if (u.alive && u.target && u.target.kind === 'unit') m.tgtCount.set(u.target, (m.tgtCount.get(u.target) || 0) + 1);
    if ((m.guardT = (m.guardT || 0) - dt) <= 0) { m.guardT = CF.BRAIN.guard.check; for (const p of m.players) if (!p.out && !p.raider) homeGuard(m, p); }
    for (const u of m.units) if (u.alive) stepUnit(m, u, dt);
    separate(m);
    if (m.hardWaves) { const B = CF.bounds(m); for (const u of m.units) { u.x = Math.max(B.x0 + 4, Math.min(B.x1 - 4, u.x)); u.y = Math.max(B.y0 + 4, Math.min(B.y1 - 4, u.y)); } } // a crowd can't shove anyone through the fence
    for (const u of m.units) {
      if (!u.alive) continue;
      const w = wallPush(m, u, u.owner, u.r);
      if (w && u.moving) { u.blockW = w; if (u.blockT <= 0) u.retarget = 0; u.blockT = 1.2; } // stuck on a wall: smash it
    }

    for (let i = m.shots.length - 1; i >= 0; i--) {
      const s = m.shots[i];
      if (s.target.alive && !s.fixed) { s.lx = s.target.x; s.ly = s.target.y - 6; }
      const dx = s.lx - s.x, dy = s.ly - s.y, L = Math.hypot(dx, dy), step = s.speed * dt;
      if (L <= step) { if (s.target.alive && s.target.owner !== s.owner) damage(m, s.target, s.dmg, s.owner, s.what); m.shots.splice(i, 1); } // (no hitting a unit that just joined us)
      else { s.x += (dx / L) * step; s.y += (dy / L) * step; }
    }

    // buildings: shooting, income and being cut off
    for (const b of m.buildings) {
      const p = m.players[b.owner - 1];
      stepTraining(m, b, p, dt);
      if (!b.alive) continue;
      if (isWall(b)) { // walls never get "cut off", but one that is all on a rival's land switches to them
        const o = CF.ownerAt(m, b.x, b.y), all = o && CF.ownerAt(m, b.x1, b.y1) === o && CF.ownerAt(m, b.x2, b.y2) === o;
        switchSides(m, b, all ? o : 0, dt, CF.CAPTURE.wall);
        continue;
      }
      const L = CF.ownerAt(m, b.x, b.y);
      b.cut = L !== b.owner;
      if (b.type === 'keep') {
        // a keep never switches sides; on a rival's land it is "held", and held too long its owner is out
        const q = b.cut && L ? m.players[L - 1] : null;
        b.heldBy = q && !q.out ? L : 0;
        if (q && !q.out && m.rules.keepHold) { b.held = (b.held || 0) + dt; if (b.held >= CF.CAPTURE.keepHold) { eliminate(m, p, L, 'held'); continue; } }
        else b.held = Math.max(0, (b.held || 0) - dt * 2);
        if (b.cut) { damage(m, b, CF.CUT_OFF_DECAY.keep * dt, null); continue; }
      } else if (b.cut) {
        // (K4-P) a half-built building on land a rival has taken is theirs at once: their builders finish it
        { const q = L ? m.players[L - 1] : null; if (!b.done && q && !q.out && !q.raider) { handOver(m, b, q, true); continue; } }
        if (!switchSides(m, b, L, dt, CF.CAPTURE.time)) damage(m, b, CF.CUT_OFF_DECAY.other * dt, null); // no one's land: it crumbles
        continue;
      } else switchSides(m, b, 0, dt, CF.CAPTURE.time);
      if (!b.done) continue; // a building site does nothing until a builder finishes it
      const def = CF.BUILDINGS[b.type];
      if (def.range) {
        b.cd -= dt;
        if (b.cd <= 0) {
          let best = null, bd = def.range;
          for (const u of m.units) if (u.alive && u.owner !== b.owner) { const d = hyp(u.x, u.y, b.x, b.y); if (d < bd) { bd = d; best = u; } }
          if (best) { b.cd = def.cd; m.shots.push({ x: b.x, y: b.y - b.r - 6, target: best, lx: best.x, ly: best.y, dmg: def.dmg * CF.FIGHT.pace, speed: 300, owner: p.id, kind: 'bolt', what: 'tower', L0: Math.max(1, bd) }); }
        }
      }
    }

    if (m.landDirty) countLand(m);
    for (const p of m.players) {
      if (p.out) { p.income = 0; continue; }
      const f = m.buildings.reduce((n, b) => n + (b.alive && b.done && !b.cut && b.owner === p.id && b.type === 'factory' ? 1 : 0), 0);
      if (p.raider) { p.income = 0; continue; }
      p.income = (CF.ECON.base + (p.landArea != null ? p.landArea : p.land) * CF.ECON.perLandPct + f * m.rules.factory * (p.incomeK || 1)) * (p.human ? 1 : m.diff.income);
      p.gold += p.income * dt;
    }

    m.units = m.units.filter((u) => u.alive);
    if (m.tick % 60 === 0) { for (const b of m.buildings) if (!b.alive) stepTraining(m, b, m.players[b.owner - 1], 0); m.buildings = m.buildings.filter((b) => b.alive); }

    // end of the match
    const alive = m.players.filter((p) => !p.out);
    const human = m.players.find((p) => p.human);
    if (human && human.out) m.over = { reason: 'out', ranking: CF.ranking(m) };
    else if (alive.length <= 1) m.over = { reason: 'last', ranking: CF.ranking(m) };
    else if (m.timeLeft <= 0) m.over = { reason: 'time', ranking: CF.ranking(m) };
    if (m.over) m.events.push({ type: 'over' });
  };

  // Power = land % + 2 per building. Players still in always rank above players who are out.
  // (Walls and unfinished sites don't count.)
  CF.buildingCount = (m, p) => m.buildings.reduce((n, b) => n + (b.alive && b.done && b.owner === p.id && !isWall(b) ? 1 : 0), 0);
  CF.power = (m, p) => (p.out ? -1 : p.land + 2 * CF.buildingCount(m, p));
  CF.ranking = (m) => m.players.slice().sort((a, b) => CF.power(m, b) - CF.power(m, a)).map((p) => p.id);

  CF._rng = rng;
  CF._spawnUnit = spawnUnit;
})(typeof window !== 'undefined' ? window : globalThis);
