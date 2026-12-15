/* Putt Soccer - rules, physics and bots. Each turn you aim any of your five discs, then they all fly at once;
   get the ball into the other goal. Ability Match adds four abilities. No DOM here (the test loads it in Node). Every number is PROVISIONAL. */
(function (root) {
  'use strict';
  const PS = root.PS || (root.PS = {});

  PS.FIELD = { x0: 70, y0: 56, x1: 890, y1: 500, mouth: [222, 334], depth: 40 };
  PS.DISC = { r: 19, m: 1 };
  PS.BALL = { r: 10, m: 0.45 };
  PS.MAX_POWER = 900;           // px/s for the hardest flick
  PS.RULES = { goals: 3, turns: 10, rounds: 16, rollMax: 9 }; // first to 3, or the most goals after 10 turns each (16 rounds when both play at once)
  PS.limit = (g) => (g.play === 'together' ? PS.RULES.rounds : PS.RULES.turns);
  PS.HOME = {
    red:  [[110, 278], [215, 190], [215, 366], [350, 215], [350, 341]],
    blue: [[850, 278], [745, 190], [745, 366], [610, 215], [610, 341]],
  };
  // How many discs each side plays with (K3-I): 1 to 5. Red's spots for each count (Blue's are the mirror image).
  PS.SIZES = [1, 2, 3, 4, 5];
  PS.FORMATIONS = {
    1: [[300, 278]],
    2: [[150, 278], [340, 278]],
    3: [[110, 278], [300, 190], [300, 366]],
    4: [[110, 278], [250, 196], [250, 360], [380, 278]],
    5: [[110, 278], [215, 190], [215, 366], [350, 215], [350, 341]],
  };
  PS.spots = (team, n) => (PS.FORMATIONS[n] || PS.FORMATIONS[5]).map(([x, y]) => (team === 'red' ? [x, y] : [960 - x, y]));
  // friction: how fast things slow down (per second); ice is slippery. posts: round pillars that never move.
  PS.PITCHES = {
    meadow: { name: 'Meadow', friction: 1.5, ballFriction: 1.0, posts: [] },
    castle: { name: 'Castle Yard', friction: 1.5, ballFriction: 1.0, posts: [[300, 150, 16], [300, 406, 16], [660, 150, 16], [660, 406, 16]] },
    ice:    { name: 'Ice Rink', friction: 0.45, ballFriction: 0.3, posts: [] },
  };
  PS.PITCH_LIST = ['meadow', 'castle', 'ice'];
  PS.LEVELS = ['easy', 'medium', 'hard'];
  // Normal Match: just discs. Ability Match: each side also has the abilities below, one per turn.
  PS.MODES = ['normal', 'ability'];
  // How a round is played (K2-M): 'together' = both sides aim at the same time and every disc flies at once;
  // 'turns' = the sides take turns (the old way). The game picks it from Settings; plain PS.create() means 'turns'.
  PS.PLAYS = ['together', 'turns'];
  // wait = how many of your turns you must wait before you can use it again. (all provisional)
  PS.ABILITIES = {
    power:  { name: 'Power Shot', target: 'own', wait: 1, speed: 1.5, mass: 2, desc: 'One of your discs flies 1.5× as hard and hits like a heavy disc.' },
    anchor: { name: 'Anchor', target: 'own', wait: 2, desc: 'One of your discs is stuck to the ground until your next turn. Nothing can move it.' },
    giant:  { name: 'Giant', target: 'own', wait: 2, r: 31, mass: 2, desc: 'One of your discs grows big and heavy until your next turn.' },
    freeze: { name: 'Freeze', target: 'enemy', wait: 3, desc: 'One enemy disc can\u2019t be flicked on their next turn.' },
  };
  PS.ABILITY_LIST = ['power', 'anchor', 'giant', 'freeze'];
  const other = (t) => (t === 'red' ? 'blue' : 'red');
  PS.other = other;

  PS.create = function (o) {
    o = o || {};
    const sz = (v) => (PS.SIZES.includes(+v) ? +v : 5);
    const g = { size: { red: sz(o.size && o.size.red), blue: sz(o.size && o.size.blue) }, pitch: PS.PITCHES[o.pitch] ? o.pitch : 'meadow', mode: o.mode === 'ability' ? 'ability' : 'normal', play: o.play === 'together' ? 'together' : 'turns', round: 0, cool: { red: {}, blue: {} },
      turn: o.first || 'red', state: 'aim', score: { red: 0, blue: 0 },
      turns: { red: 0, blue: 0 }, over: null, events: [], rollT: 0, lastGoal: null };
    reset(g);
    return g;
  };
  function reset(g) {
    g.discs = [];
    for (const team of ['red', 'blue']) PS.spots(team, g.size ? g.size[team] : 5).forEach(([x, y], i) => g.discs.push({ id: team[0] + i, team, x, y, vx: 0, vy: 0, r: PS.DISC.r, m: PS.DISC.m }));
    g.ball = { ball: true, x: 480, y: 278, vx: 0, vy: 0, r: PS.BALL.r, m: PS.BALL.m };
  }
  const bodies = (g) => g.discs.concat([g.ball]);
  PS.moving = (g) => bodies(g).some((o) => o.vx || o.vy);

  // Can disc d be flicked this turn? (yours, not stuck by Anchor, not frozen)
  PS.canFlick = (g, d) => !!d && d.team === g.turn && !d.anchor && !d.frozen;
  // Can the side to play use this ability now? (Ability Match, not waiting)
  PS.canUse = (g, kind) => g.mode === 'ability' && !!PS.ABILITIES[kind] && !g.over && g.state === 'aim' && !(g.cool[g.turn][kind] > 0);
  // Is disc d a fair target for this ability?
  PS.canTarget = (g, kind, d) => { const A = PS.ABILITIES[kind]; return !!(A && d && (A.target === 'enemy' ? d.team !== g.turn : d.team === g.turn)); };

  // The turn: shots = [{ id, angle (radians), power 0..1 }] for any of your discs (each disc once), all fly at the
  // same moment. ability = { kind, id } (Ability Match only). Returns false if nothing valid was asked for.
  PS.launch = function (g, shots, ability) {
    if (g.over || g.state !== 'aim' || g.play === 'together') return false;
    const team = g.turn, P = prepare(g, team, shots, ability);
    if (!P) return false;
    apply(g, team, P);
    g.state = 'roll'; g.rollT = 0; g.shooter = team;
    g.turns[team]++;
    g.events.push({ type: 'launch', team, n: P.list.length, ability: P.ab ? { kind: P.ab.kind, id: P.ab.d.id } : null, power: P.list.reduce((m, x) => Math.max(m, x.power), 0) });
    return true;
  };
  // Both sides at once (play 'together'): plans = { red: { shots, ability }, blue: { shots, ability } }. Each side's
  // plan is checked against the same field, then every disc flies at the same moment. A side may pass (no plan).
  PS.launchTogether = function (g, plans) {
    if (g.over || g.state !== 'aim' || g.play !== 'together') return false;
    const keep = g.turn, P = {};
    for (const team of ['red', 'blue']) { g.turn = team; const p = (plans && plans[team]) || {}; P[team] = prepare(g, team, p.shots, p.ability); }
    g.turn = keep;
    if (!P.red && !P.blue) return false;
    for (const team of ['red', 'blue']) if (P[team]) apply(g, team, P[team]);
    g.state = 'roll'; g.rollT = 0; g.shooter = 'both';
    g.turns.red++; g.turns.blue++;
    const ab = (team) => (P[team] && P[team].ab ? { team, kind: P[team].ab.kind, id: P[team].ab.d.id } : null);
    g.events.push({ type: 'launch', team: 'both', n: (P.red ? P.red.list.length : 0) + (P.blue ? P.blue.list.length : 0), abilities: [ab('red'), ab('blue')].filter(Boolean),
      power: ['red', 'blue'].reduce((m, t) => (P[t] ? P[t].list.reduce((k, x) => Math.max(k, x.power), m) : m), 0) });
    return true;
  };
  // Check one side's shots and ability (g.turn must be that side). Returns { list, ab } or null if nothing valid.
  function prepare(g, team, shots, ability) {
    const used = new Set(), list = [];
    for (const sh of shots || []) {
      const d = sh && g.discs.find((k) => k.id === sh.id);
      if (!PS.canFlick(g, d) || used.has(d.id) || !Number.isFinite(sh.angle) || !Number.isFinite(sh.power)) continue;
      used.add(d.id); list.push({ d, angle: sh.angle, power: Math.max(0.05, Math.min(1, sh.power)) });
    }
    let ab = null;
    if (ability && PS.canUse(g, ability.kind)) {
      const d = g.discs.find((k) => k.id === ability.id);
      // Power Shot needs that disc to be flicked; Anchor can't go on a disc you're flicking
      if (PS.canTarget(g, ability.kind, d) && !(ability.kind === 'power' && !used.has(d.id))) ab = { kind: ability.kind, d };
    }
    if (ab && ab.kind === 'anchor') { const i = list.findIndex((x) => x.d === ab.d); if (i >= 0) list.splice(i, 1); }
    if (!list.length && !ab) return null;
    return { list, ab };
  }
  function apply(g, team, P) {
    const { list, ab } = P;
    if (ab) {
      const A = PS.ABILITIES[ab.kind], d = ab.d;
      if (ab.kind === 'power') { d.power = true; d.m = PS.DISC.m * A.mass; }
      if (ab.kind === 'anchor') { d.anchor = true; d.vx = d.vy = 0; }
      if (ab.kind === 'giant') { d.giant = true; d.r = A.r; d.m = PS.DISC.m * A.mass; }
      if (ab.kind === 'freeze') { d.frozen = true; d.frozenUntil = g.round + 1; } // (together: frozen for the next round)
      g.cool[team][ab.kind] = A.wait + 1; // counts down at the start of each of your turns
    }
    for (const x of list) {
      const p = x.power * PS.MAX_POWER * (x.d.power ? PS.ABILITIES.power.speed : 1);
      x.d.vx = Math.cos(x.angle) * p; x.d.vy = Math.sin(x.angle) * p;
    }
  }
  // One disc only (kept for tests and simple callers).
  PS.flick = (g, id, angle, power) => PS.launch(g, [{ id, angle, power }]);

  /* ---------- physics ---------- */
  function physics(g, dt) {
    const P = PS.PITCHES[g.pitch], F = PS.FIELD;
    for (const o of bodies(g)) {
      if (o.anchor) { o.vx = 0; o.vy = 0; continue; }
      o.x += o.vx * dt; o.y += o.vy * dt;
      const f = Math.exp(-(o.ball ? P.ballFriction : P.friction) * dt); o.vx *= f; o.vy *= f;
      if (o.vx * o.vx + o.vy * o.vy < 25) { o.vx = 0; o.vy = 0; }
      const inMouth = o.ball && o.y > F.mouth[0] + o.r * 0.5 && o.y < F.mouth[1] - o.r * 0.5;
      if (!inMouth) {
        if (o.x - o.r < F.x0) { o.x = F.x0 + o.r; o.vx = Math.abs(o.vx) * 0.8; bump(g, o); }
        if (o.x + o.r > F.x1) { o.x = F.x1 - o.r; o.vx = -Math.abs(o.vx) * 0.8; bump(g, o); }
      }
      if (o.y - o.r < F.y0) { o.y = F.y0 + o.r; o.vy = Math.abs(o.vy) * 0.8; bump(g, o); }
      if (o.y + o.r > F.y1) { o.y = F.y1 - o.r; o.vy = -Math.abs(o.vy) * 0.8; bump(g, o); }
      for (const [px, py, pr] of P.posts) {
        const dx = o.x - px, dy = o.y - py, d = Math.hypot(dx, dy), min = pr + o.r;
        if (d >= min || d === 0) continue;
        const nx = dx / d, ny = dy / d; o.x = px + nx * min; o.y = py + ny * min;
        const vn = o.vx * nx + o.vy * ny; if (vn < 0) { o.vx -= 1.8 * vn * nx; o.vy -= 1.8 * vn * ny; bump(g, o); }
      }
    }
    const list = bodies(g);
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = a.r + b.r;
      if (d >= min || d === 0) continue;
      // an anchored disc can't be pushed (it has no "give"), so the other one takes all the bounce
      const ia = a.anchor ? 0 : 1 / a.m, ib = b.anchor ? 0 : 1 / b.m;
      if (!ia && !ib) continue;
      const nx = dx / d, ny = dy / d, over = min - d;
      a.x -= nx * over * ia / (ia + ib); a.y -= ny * over * ia / (ia + ib); b.x += nx * over * ib / (ia + ib); b.y += ny * over * ib / (ia + ib);
      const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rv > 0) continue;
      const imp = (-(1 + 0.9) * rv) / (ia + ib);
      a.vx -= imp * ia * nx; a.vy -= imp * ia * ny; b.vx += imp * ib * nx; b.vy += imp * ib * ny;
      if (!g.sim && Math.abs(rv) > 60) g.events.push({ type: 'hit', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, ball: a.ball || b.ball, power: Math.min(1, Math.abs(rv) / 700) });
    }
  }
  function bump(g, o) { if (!g.sim && Math.hypot(o.vx, o.vy) > 80) g.events.push({ type: 'wall', x: o.x, y: o.y, ball: !!o.ball }); }

  // The red goal is on the left; blue's on the right. A ball past the goal line scores for the other side.
  function goalCheck(g) {
    const F = PS.FIELD, b = g.ball;
    if (b.x < F.x0 - b.r) return 'blue';
    if (b.x > F.x1 + b.r) return 'red';
    return null;
  }

  PS.step = function (g, dt) {
    if (g.over) return;
    if (g.state === 'goal') { g.goalT -= dt; if (g.goalT <= 0) afterGoal(g); return; }
    if (g.state !== 'roll') return;
    const n = Math.max(1, Math.ceil(dt / (1 / 240)));
    for (let k = 0; k < n; k++) {
      physics(g, dt / n);
      const sc = goalCheck(g);
      if (sc) {
        const own = g.shooter !== 'both' && sc !== g.shooter; // (when both sides flew, nobody's goal is an own goal)
        g.score[sc]++; g.lastGoal = { team: sc, own };
        g.events.push({ type: 'goal', team: sc, own, score: { red: g.score.red, blue: g.score.blue } });
        g.ball.vx = g.ball.vy = 0;
        if (g.sim) { g.state = 'aim'; return; }
        g.state = 'goal'; g.goalT = 1.6;
        return;
      }
    }
    g.rollT += dt;
    if (!PS.moving(g) || g.rollT > PS.RULES.rollMax) {
      for (const o of bodies(g)) { o.vx = 0; o.vy = 0; }
      endTurn(g, g.play === 'together' ? 'red' : other(g.shooter));
    }
  };
  function afterGoal(g) {
    reset(g);
    // the side that let the goal in kicks off next
    endTurn(g, g.play === 'together' ? 'red' : g.lastGoal.team === 'red' ? 'blue' : 'red');
  }
  // Abilities wear off: Power Shot after its roll, Freeze once the frozen side has had its turn,
  // Anchor and Giant when their owner's next turn starts. Waits count down at the start of your turn.
  function wearOff(g, next) {
    if (g.play === 'together') {
      // a round is over: Power Shot, Anchor and Giant wear off; Freeze lasts through the next round; both sides' waits tick
      g.round++;
      for (const d of g.discs) {
        if (d.power) d.power = false;
        if (d.anchor) d.anchor = false;
        if (d.giant) d.giant = false;
        d.r = PS.DISC.r; d.m = PS.DISC.m;
        if (d.frozen && !(d.frozenUntil >= g.round)) d.frozen = false;
      }
      for (const t of ['red', 'blue']) { const c = g.cool[t]; for (const k in c) if (c[k] > 0) c[k]--; }
      return;
    }
    for (const d of g.discs) {
      if (d.power) { d.power = false; if (!d.giant) d.m = PS.DISC.m; }
      if (d.frozen && d.team === g.shooter) d.frozen = false;
      if (d.team === next && d.anchor) d.anchor = false;
      if (d.team === next && d.giant) { d.giant = false; d.r = PS.DISC.r; d.m = PS.DISC.m; }
    }
    const c = g.cool[next];
    for (const k in c) if (c[k] > 0) c[k]--;
  }
  function endTurn(g, next) {
    const R = PS.RULES;
    wearOff(g, next);
    if (g.score.red >= R.goals || g.score.blue >= R.goals || (g.turns.red >= PS.limit(g) && g.turns.blue >= PS.limit(g))) {
      g.over = { winner: g.score.red > g.score.blue ? 'red' : g.score.blue > g.score.red ? 'blue' : null, score: { red: g.score.red, blue: g.score.blue } };
      g.state = 'over'; g.events.push({ type: 'over', winner: g.over.winner });
      return;
    }
    g.turn = next; g.state = 'aim';
    g.events.push({ type: 'turn', team: next });
  }

  // Run a flick forward in a copy, until everything stops (for bots, and for the aim preview).
  PS.clone = (g) => ({ pitch: g.pitch, mode: g.mode, cool: { red: { ...g.cool.red }, blue: { ...g.cool.blue } }, turn: g.turn, state: g.state, score: { ...g.score }, turns: { ...g.turns }, over: null, events: [], rollT: 0,
    discs: g.discs.map((d) => ({ ...d })), ball: { ...g.ball }, sim: true, shooter: g.shooter });
  // plan = { shots: [...], ability } (or the old (g, id, angle, power, maxT) for one disc)
  PS.simulate = function (g, plan, angle, power, maxT) {
    if (typeof plan === 'string') plan = { shots: [{ id: plan, angle, power }] }; else maxT = angle;
    const c = PS.clone(g);
    if (!PS.launch(c, plan.shots, plan.ability)) return null;
    let t = 0;
    while (c.state === 'roll' && t < (maxT || 5)) {
      physics(c, 1 / 120); t += 1 / 120;
      const sc = goalCheck(c);
      if (sc) { c.scored = sc; break; }
      if (!PS.moving(c)) break;
    }
    return c;
  };

  /* ---------- bots ---------- */
  // How good the position is for `team` (bigger = better): goals win, ball near their goal is good, near ours is bad.
  function judge(c, team) {
    const F = PS.FIELD;
    if (c.scored) return c.scored === team ? 100000 : -100000;
    const toward = team === 'red' ? F.x1 : F.x0, mid = (F.mouth[0] + F.mouth[1]) / 2;
    const dGoal = Math.hypot(c.ball.x - toward, c.ball.y - mid), dOwn = Math.hypot(c.ball.x - (team === 'red' ? F.x0 : F.x1), c.ball.y - mid);
    let s = -dGoal + dOwn * 0.6;
    // a disc of ours between the ball and our goal is a good guard
    for (const d of c.discs) if (d.team === team && Math.abs(d.y - mid) < 120 && (team === 'red' ? d.x < c.ball.x : d.x > c.ball.x)) { s += 25; break; }
    return s;
  }
  // The angle from a disc that sends the ball toward (tx, ty): aim at the far side of the ball.
  function throughBall(g, d, tx, ty) {
    const b = g.ball, ga = Math.atan2(ty - b.y, tx - b.x);
    const hx = b.x - Math.cos(ga) * (PS.DISC.r + PS.BALL.r - 2), hy = b.y - Math.sin(ga) * (PS.DISC.r + PS.BALL.r - 2);
    return { a: Math.atan2(hy - d.y, hx - d.x), dist: Math.hypot(hx - d.x, hy - d.y), cut: Math.cos(Math.atan2(hy - d.y, hx - d.x) - ga) };
  }
  // How hard to flick a disc so it stops about `dist` away (things slow down evenly, so distance = speed / friction).
  function powerFor(g, dist) { return Math.max(0.05, Math.min(1, (dist * PS.PITCHES[g.pitch].friction) / PS.MAX_POWER)); }
  // Where the other discs go while one disc plays the ball: the one nearest our goal keeps goal, the rest cover
  // the space between the ball and our goal, and the last one waits up field for a pass.
  function supportShots(g, team, strikerId, R, wobble) {
    const F = PS.FIELD, mid = (F.mouth[0] + F.mouth[1]) / 2, ownX = team === 'red' ? F.x0 : F.x1, dir = team === 'red' ? 1 : -1, b = g.ball;
    const rest = g.discs.filter((d) => d.team === team && d.id !== strikerId && PS.canFlick(g, d)).sort((p, q) => Math.abs(p.x - ownX) - Math.abs(q.x - ownX));
    const spots = [
      [ownX + dir * 45, mid + Math.max(-40, Math.min(40, (b.y - mid) * 0.3))],
      [ownX + (b.x - ownX) * 0.38, b.y + (b.y > mid ? -70 : 70)],
      [ownX + (b.x - ownX) * 0.62, b.y + (b.y > mid ? 60 : -60)],
      [b.x + dir * 130, b.y > mid ? b.y - 110 : b.y + 110],
    ];
    const out = [];
    rest.forEach((d, i) => {
      const sp = spots[Math.min(i, spots.length - 1)];
      const tx = Math.max(F.x0 + 25, Math.min(F.x1 - 25, sp[0] + (R() - 0.5) * wobble)), ty = Math.max(F.y0 + 25, Math.min(F.y1 - 25, sp[1] + (R() - 0.5) * wobble));
      const dist = Math.hypot(tx - d.x, ty - d.y);
      if (dist < 35) return; // already there
      out.push({ id: d.id, angle: Math.atan2(ty - d.y, tx - d.x), power: powerFor(g, dist) });
    });
    return out;
  }
  // The bot's turn: { shots: [...], ability: { kind, id } | null }. It tries a few plans in a quick look-ahead.
  PS.botMove = function (g, level, R) {
    R = R || Math.random;
    const team = g.turn, F = PS.FIELD, goalX = team === 'red' ? F.x1 + 30 : F.x0 - 30, mid = (F.mouth[0] + F.mouth[1]) / 2;
    const mine = g.discs.filter((d) => d.team === team && PS.canFlick(g, d));
    const ownX = team === 'red' ? F.x0 : F.x1;
    const usable = PS.ABILITY_LIST.filter((k) => PS.canUse(g, k));
    if (!mine.length) {
      // everything is stuck: use any ability that works, or the game would stall
      const enemy = g.discs.find((d) => d.team !== team);
      for (const k of usable) { const d = PS.ABILITIES[k].target === 'enemy' ? enemy : g.discs.find((x) => x.team === team && !x.anchor); if (d && k !== 'power') return { shots: [], ability: { kind: k, id: d.id } }; }
      return { shots: [], ability: null };
    }
    if (level === 'easy') {
      // a random disc, roughly at the ball, with a shaky hand; the others wander toward their places
      const d = mine[Math.floor(R() * mine.length)], sh = throughBall(g, d, goalX, mid);
      const shots = [{ id: d.id, angle: sh.a + (R() - 0.5) * 0.5, power: 0.45 + R() * 0.5 }];
      for (const x of supportShots(g, team, d.id, R, 120)) if (R() < 0.5) shots.push(x);
      let ability = null;
      if (usable.length && R() < 0.3) {
        const k = usable[Math.floor(R() * usable.length)], A = PS.ABILITIES[k];
        const t = k === 'power' ? d : A.target === 'enemy' ? g.discs.find((x) => x.team !== team) : mine.find((x) => x !== d) || d;
        ability = { kind: k, id: t.id };
      }
      return { shots, ability };
    }
    // try a striker shot for each disc, with the others moving to their places, and keep the best
    const cands = [];
    const support = {};
    for (const d of mine) {
      support[d.id] = supportShots(g, team, d.id, R, level === 'hard' ? 0 : 50);
      const add = (sh) => cands.push({ shots: [sh].concat(support[d.id]), ability: null });
      for (const ty of level === 'hard' ? [mid - 40, mid, mid + 40] : [mid]) {
        const sh = throughBall(g, d, goalX, ty);
        if (sh.cut < 0.2) continue;
        for (const pw of level === 'hard' ? [0.55, 0.75, 0.95] : [0.8]) add({ id: d.id, angle: sh.a, power: Math.min(1, pw + sh.dist / 2000) });
      }
      add({ id: d.id, angle: Math.atan2(g.ball.y - d.y, g.ball.x - d.x), power: 0.85 });
    }
    const score = (p) => { const r = PS.simulate(g, p, 4); return r ? judge(r, team) : -Infinity; };
    let best = null, bs = -Infinity;
    for (const c of cands) {
      let v = score(c);
      if (level === 'medium') v += (R() - 0.5) * 120;
      if (v > bs) { bs = v; best = c; }
    }
    if (!best) { const d = mine[0]; return { shots: [{ id: d.id, angle: Math.atan2(g.ball.y - d.y, g.ball.x - d.x), power: 0.7 }], ability: null }; }
    if (level === 'medium') best = { shots: best.shots.map((x, i) => (i ? x : { ...x, angle: x.angle + (R() - 0.5) * 0.06 })), ability: null };
    // abilities: try each one that's ready on the most useful disc. The look-ahead can't see the next turn, so
    // the defensive ones get a small bonus when the ball is near our goal. Medium only sometimes bothers.
    if (usable.length && (level === 'hard' || R() < 0.6)) {
      const striker = best.shots[0], danger = Math.abs(g.ball.x - ownX) < (F.x1 - F.x0) * 0.5 ? 1 : 0.3;
      const keeper = g.discs.filter((d) => d.team === team && !d.frozen).sort((p, q) => Math.abs(p.x - ownX) - Math.abs(q.x - ownX))[0];
      const foe = g.discs.filter((d) => d.team !== team).sort((p, q) => Math.hypot(p.x - g.ball.x, p.y - g.ball.y) - Math.hypot(q.x - g.ball.x, q.y - g.ball.y))[0];
      const tries = [];
      if (usable.includes('power')) tries.push({ kind: 'power', id: striker.id, bonus: 0 });
      if (usable.includes('anchor') && keeper && keeper.id !== striker.id) tries.push({ kind: 'anchor', id: keeper.id, bonus: 60 * danger });
      if (usable.includes('giant') && keeper && keeper.id !== striker.id) tries.push({ kind: 'giant', id: keeper.id, bonus: 45 * danger });
      if (usable.includes('freeze') && foe) tries.push({ kind: 'freeze', id: foe.id, bonus: 40 });
      let pick = null, ps = bs + 15; // only worth it if it clearly helps
      for (const t of tries) {
        const plan = { shots: t.kind === 'anchor' ? best.shots.filter((x) => x.id !== t.id) : best.shots, ability: { kind: t.kind, id: t.id } };
        const v = score(plan) + t.bonus;
        if (v > ps) { ps = v; pick = plan; }
      }
      if (pick) best = pick;
    }
    return best;
  };
})(typeof window !== 'undefined' ? window : globalThis);
