/* Ink Knight (K11-D): the rules. No DOM, no drawing, no clock, no Math.random: tools/k11d-test.mjs loads this file in vm.
   The run lives in W as plain data (W.s is the seed, rnd(W) is every random roll), so SAVE + QUIT and CONTINUE just store W.
   The pixel mask (what is solid, what is water) is derived from W and rebuilt by buildMask(W). */
(function () {
  'use strict';
  const IK = globalThis.IK = globalThis.IK || {};
  const { INKS, GAP, KW, KH, PHYS, DMG, POT, STOMP, WELL0, WELL_UP, PAGES, EN } = IK;
  const M_PAPER = IK.M.PAPER, M_BLACK = IK.M.BLACK, M_RED = IK.M.RED, M_GOLD = IK.M.GOLD, M_WATER = IK.M.WATER;
  const MAT = [M_BLACK, M_RED, M_WATER, M_GOLD];
  const TAU = Math.PI * 2;
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  // rnd(o): the same numbers from a seed kept in o.s, so a saved run (o) keeps its luck when it is continued
  function rnd(o) { o.s = o.s + 0x6D2B79F5 | 0; let t = Math.imul(o.s ^ o.s >>> 15, 1 | o.s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }

  /* ---------- the mask: one byte a pixel, derived from the page and W.lines ---------- */
  let MW = 0, MH = 0, BASE = null, MK = null, MASKPAGE = -1;
  const DIRTY = []; // [x0, y0, x1, y1] regions the drawing layer must redo
  function buildBase(pi) {
    const pg = PAGES[pi]; MW = pg.w; MH = pg.h; BASE = new Uint8Array(MW * MH);
    for (const [x, y, w, h] of pg.blocks) for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < MW && j < MH) BASE[j * MW + i] = M_PAPER;
    MASKPAGE = pi;
  }
  function buildMask(W) { buildBase(W.pg); MK = BASE.slice(); restamp(W, 0, 0, MW - 1, MH - 1); }
  const rad = (L) => (L.c === 2 ? L.w + 3 : L.w);
  function stamp(x, y, c, w, x0, y0, x1, y1) {
    const m = MAT[c], r = c === 2 ? w + 3 : w, lim = r * r + r;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > lim) continue; const X = x + dx, Y = y + dy;
      if (X < x0 || Y < y0 || X > x1 || Y > y1 || X < 0 || Y < 0 || X >= MW || Y >= MH) continue;
      const i = Y * MW + X; if (BASE[i]) continue;
      if (m === M_WATER && MK[i] && MK[i] !== M_WATER) continue; MK[i] = m;
    }
  }
  function restamp(W, x0, y0, x1, y1) {
    x0 = Math.max(0, x0 | 0); y0 = Math.max(0, y0 | 0); x1 = Math.min(MW - 1, x1 | 0); y1 = Math.min(MH - 1, y1 | 0); if (x1 < x0 || y1 < y0) return;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) MK[y * MW + x] = BASE[y * MW + x];
    for (const pass of [0, 1]) for (const L of W.lines) { // water first, then solid inks on top
      if ((L.c === 2) !== (pass === 0)) continue; const r = rad(L) + 1, p = L.p;
      for (let i = 0; i < p.length; i += 2) if (p[i] >= x0 - r && p[i] <= x1 + r && p[i + 1] >= y0 - r && p[i + 1] <= y1 + r) stamp(p[i], p[i + 1], L.c, L.w, x0, y0, x1, y1);
    }
    DIRTY.push([x0, y0, x1, y1]);
  }
  const mat = (x, y) => (x < 0 || x >= MW ? M_PAPER : y < 0 || y >= MH ? 0 : MK[(y | 0) * MW + (x | 0)]);
  const solidAt = (x, y) => { const m = mat(x, y); return m >= 1 && m <= 4; };
  function boxHit(x, y, w, h) {
    for (let i = 0; i < w; i++) if (solidAt(x + i, y) || solidAt(x + i, y + h - 1)) return true;
    for (let j = 1; j < h - 1; j++) if (solidAt(x, y + j) || solidAt(x + w - 1, y + j)) return true;
    return false;
  }
  function boxCount(x, y, w, h, m) { let n = 0; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (mat(x + i, y + j) === m) n++; return n; }
  const onGround = (e) => { for (let i = 0; i < e.w; i++) if (solidAt(e.x + i, e.y + e.h)) return true; return false; };
  const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

  /* ---------- moving a box through the mask a pixel at a time (ramps: step up to `up` px) ---------- */
  function moveX(e, dx, up) {
    e.fx += dx; let n = Math.trunc(e.fx); e.fx -= n; const s = Math.sign(n);
    while (n) {
      if (!boxHit(e.x + s, e.y, e.w, e.h)) e.x += s;
      else { let ok = false; for (let u = 1; u <= up; u++) if (!boxHit(e.x + s, e.y - u, e.w, e.h)) { e.x += s; e.y -= u; ok = true; break; } if (!ok) { e.fx = 0; return true; } }
      n -= s;
    }
    return false;
  }
  function moveY(e, dy) {
    e.fy += dy; let n = Math.trunc(e.fy); e.fy -= n; const s = Math.sign(n);
    while (n) { if (!boxHit(e.x, e.y + s, e.w, e.h)) e.y += s; else { e.fy = 0; return true; } n -= s; }
    return false;
  }
  function unstick(e) { for (let u = 0; u < 14 && boxHit(e.x, e.y, e.w, e.h); u++) e.y--; }

  /* ---------- a new page ---------- */
  // prof: what the player owns: { inks (1-4 unlocked), well (0-2), fine (0/1), broad (0/1) }
  function newRun(pi, seed, prof) {
    const pg = PAGES[pi], max = WELL0 + WELL_UP * (prof.well || 0);
    const W = {
      v: 1, s: seed | 0 || 1, pg: pi, t: 0, done: 0, why: '', prof: Object.assign({ inks: 1, well: 0, fine: 0, broad: 0 }, prof),
      k: { x: pg.start[0], y: pg.start[1], w: KW, h: KH, fx: 0, fy: 0, vx: 0, vy: 0, face: 1, gr: false, coy: 0, buf: 0, hurt: 0, swim: false, run: 0 },
      ink: max, max, used: 0, low: 1e9, lines: [], pen: null, dryT: 0,
      fl: pg.h + 6, fires: [], fireT: 0, dissT: 0,
      en: pg.en.map(([kind, x, y], i) => ({ id: i, kind, x, y, w: EN[kind].w, h: EN[kind].h, fx: 0, fy: 0, vx: (i % 2 ? -1 : 1) * EN[kind].sp, vy: 0, dir: i % 2 ? -1 : 1, hx: x, hy: y, ph: 0, chew: 0, dead: 0 })),
      pots: pg.pots.map(([x, y]) => ({ x, y, got: 0 })), seals: pg.seals.map(([x, y]) => ({ x, y, got: 0 })),
      drips: pg.drips.map((x) => ({ x, t: 0 })), drops: [], ev: [], sealsGot: 0, kills: 0,
    };
    for (const e of W.en) e.ph = rnd(W) * TAU;
    for (const d of W.drips) d.t = 1 + rnd(W) * 2;
    return W;
  }
  const ev = (W, e, x, y, o) => W.ev.push(Object.assign({ e, x: Math.round(x), y: Math.round(y) }, o || {}));

  /* ---------- drawing and erasing ---------- */
  const costOf = (W, c, opt) => GAP * INKS[c].cost * (W.prof.fine ? 0.75 : 1) * ((opt && opt.drain) || 1);
  const keepOut = (W, x, y, r, wet, red) => { // no solid ink inside the knight or a creature (no getting stuck), no ink in printed paper
    if (x < 0 || y < 0 || x >= MW || y >= MH || BASE[y * MW + x]) return true;
    if (wet) return false;
    const K = W.k; if (x > K.x - r - 2 && x < K.x + K.w + r + 1 && y > K.y - r - 2 && y < K.y + K.h + r + 1) return true;
    if (!red) for (const e of W.en) if (!e.dead && x > e.x - r - 1 && x < e.x + e.w + r && y > e.y - r - 1 && y < e.y + e.h + r) return true;
    return false;
  };
  function penPoint(W, x, y, c, opt) {
    x = Math.round(x); y = Math.round(y); const w = W.prof.broad ? 2 : 1, r = c === 2 ? w + 3 : w;
    if (keepOut(W, x, y, r, c === 2, c === 1)) { W.pen.li = -1; return true; }
    const cost = costOf(W, c, opt);
    if (W.ink - cost < 1) { if (W.dryT <= 0) ev(W, 'dry', x, y); W.dryT = 0.6; W.pen.li = -1; return false; }
    W.ink -= cost; W.used += cost; W.low = Math.min(W.low, W.ink);
    let L = W.pen.li >= 0 ? W.lines[W.pen.li] : null;
    if (!L || L.c !== c) { L = { c, w, p: [], age: 0 }; W.lines.push(L); W.pen.li = W.lines.length - 1; if (W.pen.n === 0) ev(W, 'ink', x, y, { c }); }
    L.p.push(x, y); W.pen.n++; W.pen.cost += cost;
    stamp(x, y, c, w, 0, 0, MW - 1, MH - 1); DIRTY.push([x - r - 1, y - r - 1, x + r + 1, y + r + 1]);
    return true;
  }
  // pen: hold-and-drag. Call penAt every step while drawing, penUp when let go
  function penAt(W, x, y, c, opt) {
    if (c >= W.prof.inks) return;
    if (!W.pen) { W.pen = { x: Math.round(x), y: Math.round(y), li: -1, n: 0, cost: 0, c }; penPoint(W, x, y, c, opt); return; }
    if (W.pen.c !== c) { W.pen.c = c; W.pen.li = -1; }
    const dx = x - W.pen.x, dy = y - W.pen.y, d = Math.hypot(dx, dy); if (d < GAP) return;
    const n = Math.floor(d / GAP);
    for (let i = 1; i <= n; i++) { const px = W.pen.x + dx * i * GAP / d, py = W.pen.y + dy * i * GAP / d; if (!penPoint(W, px, py, c, opt)) { W.pen.x = px; W.pen.y = py; return; } }
    W.pen.x += dx * n * GAP / d; W.pen.y += dy * n * GAP / d;
  }
  function penUp(W) { if (W.pen && W.pen.n > 0) ev(W, 'stroke', W.pen.x, W.pen.y, { n: W.pen.n, cost: W.pen.cost }); W.pen = null; }
  // a straight line from a to b in one go (LINE STYLE: STRAIGHT)
  function penLine(W, x0, y0, x1, y1, c, opt) { W.pen = null; penAt(W, x0, y0, c, opt); penAt(W, x1, y1, c, opt); penUp(W); }

  // remove line points where test(x, y, line) is true; lines split where points go. Returns the removed points
  function cut(W, test) {
    const out = [], keep = []; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const L of W.lines) {
      let cur = null, any = false;
      for (let i = 0; i < L.p.length; i += 2) {
        const x = L.p[i], y = L.p[i + 1];
        if (test(x, y, L)) { any = true; out.push({ x, y, c: L.c, w: L.w }); const r = rad(L) + 1; x0 = Math.min(x0, x - r); y0 = Math.min(y0, y - r); x1 = Math.max(x1, x + r); y1 = Math.max(y1, y + r); cur = null; }
        else { if (!cur) { cur = { c: L.c, w: L.w, p: [], age: L.age }; keep.push(cur); } cur.p.push(x, y); }
      }
      if (!any) { if (cur) keep.pop(); keep.push(L); }
    }
    if (out.length) { W.lines = keep.filter((L) => L.p.length); if (W.pen) W.pen.li = -1; restamp(W, x0, y0, x1, y1); }
    return out;
  }
  function erase(W, x, y, opt) {
    const r = 6, got = cut(W, (px, py, L) => L.c !== 3 && (px - x) ** 2 + (py - y) ** 2 <= r * r);
    if (!got.length) return 0;
    let back = 0; for (const q of got) back += costOf(W, q.c, opt) * 0.5; // half the ink comes back. PROVISIONAL
    W.ink = Math.min(W.max, W.ink + back); ev(W, 'erase', x, y, { n: got.length, back });
    return back;
  }

  /* ---------- hurting the knight ---------- */
  function hurt(W, n, fromX, opt) {
    const K = W.k; if (K.hurt > 0 || W.done) return;
    n *= (opt && opt.hit) || 1; W.ink -= n; W.low = Math.min(W.low, W.ink); K.hurt = 1.1;
    K.vx = (K.x + K.w / 2 < fromX ? -1 : 1) * 95; K.vy = -140; K.fy = 0;
    ev(W, 'hurt', K.x + K.w / 2, K.y + 4, { n: Math.round(n) });
    if (W.ink <= 0) die(W, 'RAN DRY');
  }
  function die(W, why) { if (W.done) return; W.done = -1; W.why = why; W.ink = Math.max(0, W.ink); ev(W, 'die', W.k.x + 3, W.k.y + 5, { why }); }

  /* ---------- one fixed step ----------
     inp: { lr, jump (pressed), held (jump held), up (held), pen: { x, y } or null, c (ink), line: [x0,y0,x1,y1] or null, erase: { x, y } or null }
     opt: { flood (speed x), drain (ink cost x), hit (damage x) } */
  function step(W, inp, opt, dt) {
    if (W.done) return;
    opt = opt || {}; W.t += dt; W.dryT -= dt;
    const pg = PAGES[W.pg], K = W.k;

    // the pen
    if (inp.line) penLine(W, ...inp.line, inp.c, opt);
    else if (inp.pen) penAt(W, inp.pen.x, inp.pen.y, inp.c, opt); else if (W.pen) penUp(W);
    if (inp.erase) erase(W, inp.erase.x, inp.erase.y, opt);

    // the knight
    const wasGr = K.gr, inW = boxCount(K.x, K.y + 3, K.w, K.h - 3, M_WATER) > 6;
    if (inW && !K.swim && !(K.spl > 0)) { ev(W, 'splash', K.x + 3, K.y + 6); K.spl = 0.6; }
    K.spl = (K.spl || 0) - dt;
    K.swim = inW;
    const ctl = K.hurt > 0.75 ? 0.2 : 1, lr = inp.lr * ctl;
    if (lr) K.face = lr > 0 ? 1 : -1;
    const acc = K.gr ? 900 : 520; K.vx += clamp(lr * PHYS.run - K.vx, -acc * dt, acc * dt);
    if (inp.jump) K.buf = 0.12; else K.buf -= dt;
    K.coy = K.gr ? 0.1 : K.coy - dt;
    if (K.swim) {
      K.vy += ((inp.held || inp.up) ? -PHYS.swimUp : -PHYS.float) * dt; K.vy *= 1 - 3 * dt; K.vy = clamp(K.vy, -100, 70);
      if (K.buf > 0) { K.buf = 0; K.vy = Math.min(K.vy, -70); ev(W, 'swim', K.x + 3, K.y + 4); }
    } else {
      if (K.buf > 0 && K.coy > 0) { K.vy = -PHYS.jump; K.buf = 0; K.coy = 0; K.gr = false; ev(W, 'jump', K.x + 3, K.y + K.h); }
      K.vy += PHYS.grav * dt; if (!inp.held && K.vy < 0) K.vy += 900 * dt; K.vy = Math.min(K.vy, 320);
    }
    if (K.swim) K.vx *= 1 - 5 * dt;
    unstick(K);
    if (moveX(K, K.vx * dt, K.gr ? 4 : 1)) K.vx = 0;
    const fallV = K.vy;
    if (moveY(K, K.vy * dt)) { if (K.vy > 0 && fallV > 230) ev(W, 'land', K.x + 3, K.y + K.h); K.vy = 0; }
    K.gr = onGround(K);
    if (wasGr && !K.gr && K.vy >= 0 && !K.swim) for (let d = 1; d <= 3; d++) if (!boxHit(K.x, K.y + d, K.w, K.h) && boxHit(K.x, K.y + d + 1, K.w, K.h)) { K.y += d; K.gr = true; break; }
    K.hurt -= dt; K.run += Math.abs(K.vx) * dt;
    if (K.y > pg.h + 30) die(W, 'FELL OFF THE PAGE');

    // pickups
    const kb = { x: K.x, y: K.y, w: K.w, h: K.h };
    for (const p of W.pots) if (!p.got && overlap(kb, { x: p.x - 4, y: p.y - 5, w: 9, h: 10 })) { p.got = 1; const a = Math.min(POT, W.max - W.ink); W.ink += a; ev(W, 'pot', p.x, p.y, { n: Math.round(a) }); }
    for (const p of W.seals) if (!p.got && overlap(kb, { x: p.x - 4, y: p.y - 4, w: 9, h: 9 })) { p.got = 1; W.sealsGot++; ev(W, 'seal', p.x, p.y, { n: W.sealsGot }); }
    if (overlap(kb, { x: pg.exit[0] - 6, y: pg.exit[1] - 4, w: 13, h: 26 })) { W.done = 1; ev(W, 'win', pg.exit[0], pg.exit[1]); return; }

    // creatures
    for (const e of W.en) if (!e.dead) stepEnemy(W, e, opt, dt);
    W.en = W.en.filter((e) => !e.dead || (e.dead += dt) < 0.6);

    // red ink: ages, and lights black lines it touches; blue dries up
    let aged = false;
    for (const L of W.lines) { L.age += dt; if ((L.c === 1 && L.age > INKS[1].life) || (L.c === 2 && L.age > INKS[2].life)) aged = true; }
    if (aged) { const gone = cut(W, (x, y, L) => (L.c === 1 && L.age > INKS[1].life) || (L.c === 2 && L.age > INKS[2].life)); if (gone.length) { const q = gone[gone.length >> 1]; ev(W, q.c === 1 ? 'burnout' : 'dried', q.x, q.y); } }
    if ((W.fireT -= dt) <= 0) {
      W.fireT = 0.1;
      for (const L of W.lines) if (L.c === 0) for (let i = 0; i < L.p.length; i += 2) {
        const x = L.p[i], y = L.p[i + 1]; let hot = false;
        for (let dy = -2; dy <= 2 && !hot; dy++) for (let dx = -2; dx <= 2; dx++) if (mat(x + dx, y + dy) === M_RED) { hot = true; break; }
        if (hot) light(W, x, y);
      }
    }
    // fire runs along black lines like a fuse; water puts it out
    if (W.fires.length) {
      const ready = [];
      W.fires = W.fires.filter((f) => { if (mat(f.x, f.y) === M_WATER || boxCount(f.x - 2, f.y - 2, 5, 5, M_WATER) > 3) { ev(W, 'hiss', f.x, f.y); return false; } f.t -= dt; if (f.t <= 0) { ready.push(f); return false; } return true; });
      if (ready.length) {
        const gone = cut(W, (x, y, L) => L.c === 0 && ready.some((f) => (x - f.x) ** 2 + (y - f.y) ** 2 <= 5));
        for (const q of gone) for (const L of W.lines) if (L.c === 0) for (let i = 0; i < L.p.length; i += 2) if ((L.p[i] - q.x) ** 2 + (L.p[i + 1] - q.y) ** 2 <= 13) light(W, L.p[i], L.p[i + 1]);
        if (gone.length) ev(W, 'burn', gone[0].x, gone[0].y, { n: gone.length });
      }
    }

    // drips from ink stains on the top edge
    for (const d of W.drips) if ((d.t -= dt) <= 0) { d.t = 1.8 + rnd(W) * 1.4; W.drops.push({ x: d.x + Math.round((rnd(W) - 0.5) * 6), y: 2, vy: 0 }); }
    W.drops = W.drops.filter((q) => {
      q.vy = Math.min(260, q.vy + 400 * dt); q.y += q.vy * dt;
      if (overlap(kb, { x: q.x - 1, y: q.y - 2, w: 3, h: 4 })) { hurt(W, DMG.drop, q.x, opt); ev(W, 'drip', q.x, q.y); return false; }
      if (mat(q.x, q.y) || q.y > W.fl || q.y > MH) { ev(W, 'drip', q.x, q.y); return false; }
      return true;
    });

    // the flood: spilled ink rises up the page and eats what it covers
    if (W.t > pg.delay) W.fl -= pg.flood * ((opt.flood === undefined ? 1 : opt.flood)) * dt;
    if ((W.dissT -= dt) <= 0) { W.dissT = 0.25; const fl = W.fl; if (W.lines.some((L) => L.c !== 3 && L.p.some((v, i) => i % 2 && v > fl + 2))) cut(W, (x, y, L) => L.c !== 3 && y > fl + 2); }
    if (K.y + K.h > W.fl + 3) {
      W.ink -= 45 * dt; W.low = Math.min(W.low, W.ink); K.vx *= 0.9; if (K.vy > 0) K.vy *= 0.8;
      if (Math.floor(W.t * 4) !== Math.floor((W.t - dt) * 4)) ev(W, 'gulp', K.x + 3, W.fl);
      if (K.y > W.fl + 2 || W.ink <= 0) die(W, W.fl >= pg.h - 2 && K.y > pg.h - 4 ? 'FELL OFF THE PAGE' : 'SWALLOWED BY INK');
    }
  }

  function light(W, x, y) { if (!W.fires.some((f) => (f.x - x) ** 2 + (f.y - y) ** 2 < 4)) W.fires.push({ x, y, t: 0.07 }); } // PROVISIONAL: fuse speed

  function stepEnemy(W, e, opt, dt) {
    const K = W.k, sp = EN[e.kind].sp;
    // red ink or fire burns any creature
    if (boxCount(e.x - 1, e.y - 1, e.w + 2, e.h + 2, M_RED) > 0 || W.fires.some((f) => f.x >= e.x - 2 && f.x <= e.x + e.w + 2 && f.y >= e.y - 2 && f.y <= e.y + e.h + 2)) { kill(W, e, 'burnt'); return; }
    if (e.y > W.fl + 2 || e.y > MH + 10) { e.dead = 0.01; ev(W, 'sink', e.x + e.w / 2, W.fl); return; }
    const wet = boxCount(e.x, e.y, e.w, e.h, M_WATER) > e.w * e.h / 3;
    if (e.kind === 'wasp') {
      e.ph += dt * 5;
      const dx = K.x + 3 - (e.x + e.w / 2), dy = K.y + 5 - (e.y + e.h / 2), d = Math.hypot(dx, dy);
      let tx, ty, s;
      if (d < 100 && !W.done) { tx = dx / d; ty = dy / d; s = sp; e.mad = 1; } else { const hx = e.hx - e.x, hy = e.hy + Math.sin(e.ph * 0.5) * 8 - e.y, hd = Math.hypot(hx, hy) || 1; tx = hx / hd; ty = hy / hd; s = Math.min(24, hd * 2); e.mad = 0; }
      e.vx += (tx * s - e.vx) * Math.min(1, dt * 2.2); e.vy += (ty * s - e.vy) * Math.min(1, dt * 2.2) + Math.sin(e.ph) * 30 * dt;
      if (wet) e.vy -= 260 * dt;
      if (e.vx) e.dir = e.vx > 0 ? 1 : -1;
      if (moveX(e, e.vx * dt, 0)) { e.vx *= -0.7; ev(W, 'bonk', e.x + e.w / 2, e.y + 3); }
      if (moveY(e, e.vy * dt)) e.vy *= -0.7;
    } else {
      // walkers: blots and bookworms follow any surface, turn at walls and edges
      if (wet) { e.vy = Math.max(-40, e.vy - 300 * dt); e.vy *= 0.95; moveY(e, e.vy * dt); moveX(e, e.dir * 6 * dt, 0); }
      else {
        e.vy = Math.min(250, e.vy + 500 * dt); if (moveY(e, e.vy * dt)) e.vy = 0;
        if (onGround(e)) {
          const fx = e.dir > 0 ? e.x + e.w : e.x - 1; let edge = true; for (let d = 0; d <= 3; d++) if (solidAt(fx, e.y + e.h + d)) edge = false;
          if (edge || moveX(e, e.dir * sp * dt, 2)) { e.dir *= -1; e.fx = 0; }
        }
      }
      if (e.kind === 'worm' && (e.chew -= dt) <= 0) { // bookworms eat black and blue ink. never gold or paper
        e.chew = 0.25; const mx = e.dir > 0 ? e.x + e.w + 1 : e.x - 2, my = e.y + e.h;
        let best = null, bd = 30;
        for (const L of W.lines) if (L.c === 0 || L.c === 2) for (let i = 0; i < L.p.length; i += 2) { const d = (L.p[i] - mx) ** 2 + (L.p[i + 1] - my) ** 2; if (d < bd) { bd = d; best = [L.p[i], L.p[i + 1], L]; } }
        if (best) { if (best[2].w > 1) e.chew = 0.6; const [bx, by] = best; cut(W, (x, y, L) => x === bx && y === by && (L.c === 0 || L.c === 2)); ev(W, 'nom', bx, by); }
      }
    }
    // meeting the knight: land on top to squash it, anything else spills your ink
    if (!W.done && overlap(K, e)) {
      if (K.vy > 30 && K.y + K.h <= e.y + 4) { kill(W, e, 'stomp'); K.vy = -170; W.ink = Math.min(W.max, W.ink + STOMP); }
      else hurt(W, DMG[e.kind], e.x + e.w / 2, opt);
    }
  }
  function kill(W, e, how) { e.dead = 0.01; W.kills++; ev(W, how, e.x + e.w / 2, e.y + e.h / 2, { kind: e.kind, n: how === 'stomp' ? STOMP : 0 }); }

  /* page progress 0..1 (how far along to the bookmark) */
  function pageProgress(W) { const pg = PAGES[W.pg], K = W.k, d0 = Math.hypot(pg.exit[0] - pg.start[0], pg.exit[1] - pg.start[1]), d = Math.hypot(pg.exit[0] - K.x, pg.exit[1] - K.y); return clamp(1 - d / d0, 0, 1); }

  /* ---------- the save: one object under 'ink' in the hub's save for this game ----------
     { v, opts: settings, seen: tips seen, run: a page to CONTINUE (a W) or null, data: IK.DATA0 and on } */
  // saved data over the defaults, all the way down, so a new key in DATA0 appears in old saves too
  function deep(def, got) { if (!got || typeof got !== 'object' || Array.isArray(def) || typeof def !== 'object' || def === null) return got === undefined ? def : got; const out = Object.assign({}, got); for (const k in def) out[k] = deep(def[k], got[k]); return out; }
  const sealsIn = (v) => (v & 1) + ((v >> 1) & 1) + ((v >> 2) & 1);
  IK.makeProgress = function (save) {
    const raw = () => { const s = save.get('ink', null); return s && typeof s === 'object' ? s : null; };
    const data = () => { const s = raw(); return deep(JSON.parse(JSON.stringify(IK.DATA0)), s && s.data && typeof s.data === 'object' ? s.data : {}); };
    return {
      raw, data,
      found: () => data().found.reduce((n, v) => n + sealsIn(v | 0), 0),
      // the line on the game's card in the hub
      card() { const d = data(), s = raw(); if (!d.done && !(s && s.run)) return 'New game'; return (d.done >= PAGES.length ? 'All ' + PAGES.length + ' pages' : 'Page ' + Math.min(PAGES.length, d.done + 1) + ' of ' + PAGES.length) + ' · ' + this.found() + ' of ' + IK.SEALS_ALL + ' seals'; },
    };
  };

  IK.sim = {
    newRun, step, buildMask, penAt, penUp, penLine, erase, solidAt, mat, pageProgress, costOf, rnd, deep, sealsIn, TAU, clamp,
    get MK() { return MK; }, get BASE() { return BASE; }, get MW() { return MW; }, get MH() { return MH; }, DIRTY,
  };
})();
