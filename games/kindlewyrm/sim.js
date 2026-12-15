/* Kindlewyrm - the rules. Seeded, no drawing, no Math.random: the same seed and the same steering give the same run.
   y grows up the mountain. A row of ice fills row.y to row.y + BOARD.row. The head is a box round (x, y).
   Rows come only from the seed and their number, with one mercy: a gate you could not pay for has its cheapest block
   brought down to the lanterns you have when it comes into view, so no gate is ever a dead end. */
(function (root) {
  'use strict';
  const KW = root.KW, B = KW.BOARD, H = KW.HEAD, EPS = 0.001;
  const colX = (c) => B.x + B.col * c, mid = (c) => colX(c) + B.col / 2, LO = B.x + H.half, HI = B.x + B.col * B.cols - H.half;
  const colOf = (x) => Math.max(0, Math.min(B.cols - 1, Math.floor((x - B.x) / B.col)));
  KW.colX = colX; KW.mid = mid; KW.colOf = colOf;

  KW.rng = function (a) { a = a >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  KW.hash = function (seed, n) { let h = (seed ^ 0x9E3779B9) >>> 0; h = Math.imul(h ^ n, 0x85EBCA6B) >>> 0; h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35) >>> 0; return (h ^ (h >>> 16)) >>> 0; };
  KW.dateSeed = function (s) { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
  KW.kindOf = (n) => (n % KW.BEACON.every === 0 ? 'beacon' : n % KW.BEACON.every % 3 === 0 ? 'gate' : 'part');

  // the embers that lie past row n (row 0 = the foot of the mountain)
  KW.embersAfter = function (seed, n, hard) {
    const r = KW.rng(KW.hash(seed, n * 4 + 1)), E = KW.EMBER;
    return E.at.map((dy) => ({ c: Math.floor(r() * B.cols), dy, n: Math.floor(E.min + r() * E.spread + hard * E.perRow), gone: r() < (E.at.indexOf(dy) === 2 ? KW.ramp('less3', hard) : E.at.indexOf(dy) === 1 ? KW.ramp('less2', hard) : 0) })).filter((e) => !e.gone);
  };
  // Row n, from the seed and n only. hard: how far up it counts as (a level can be harder than its row number).
  KW.rowFor = function (seed, n, hard) {
    const r = KW.rng(KW.hash(seed, n * 4)), I = KW.ICE, kind = KW.kindOf(n), c = [0, 0, 0, 0, 0], y = n * B.gap + (B.first - B.gap);
    const row = { n, y, kind, c, f: [], emb: KW.embersAfter(seed, n, hard), charm: null, bx: 0, lit: false, rich: -1, easy: -1 };
    if (kind === 'beacon') row.bx = mid(1 + Math.floor(r() * 3));
    if (kind === 'gate') {
      let placed = 0; for (let k = Math.max(0, n - 3); k < n; k++) placed += KW.embersAfter(seed, k, hard).reduce((s, e) => s + e.n, 0);
      row.easy = Math.floor(r() * B.cols);
      const cheap = Math.max(1, Math.min(Math.round(I.gateMin + hard * I.gateGrow + r() * 4), Math.floor(placed * Math.min(I.gateFull, I.gateShare + hard * I.gateTight))));
      for (let i = 0; i < B.cols; i++) c[i] = i === row.easy ? cheap : Math.min(I.most, cheap + 2 + Math.floor(Math.pow(r(), 1.5) * (I.gateSpread + hard * I.gateMore)));
      // one dearer block hides a lane of embers, fenced off from the rest
      row.rich = (row.easy + 1 + Math.floor(r() * (B.cols - 1))) % B.cols;
      for (const dy of [88, 138]) row.emb.push({ c: row.rich, dy, n: Math.max(3, Math.round(c[row.rich] * I.rich)) });
      for (const i of [row.rich, row.rich + 1]) if (i > 0 && i < B.cols) row.f.push({ x: colX(i), y0: y + B.row, y1: y + B.row + 110 });
    }
    if (kind === 'part') {
      for (let i = 0; i < B.cols; i++) if (r() < KW.ramp('ice', hard)) c[i] = Math.min(I.most, 1 + Math.floor(Math.pow(r(), 1.4) * (I.partSpread + hard * I.partMore)));
      const one = Math.floor(r() * B.cols); if (c.every((v) => v > 0)) c[one] = 0; if (c.every((v) => v === 0)) c[one] = 2 + Math.floor(r() * 5);
      // (an icicle below a row only where the row before has none above it, so there is always room to steer between rows)
      if (r() < KW.ramp('icicle', hard)) { const i = 1 + Math.floor(r() * (B.cols - 1)), hang = r() < 0.5, up = hang || n % KW.BEACON.every !== 1; row.f.push(up ? { x: colX(i), y0: y + B.row, y1: y + B.row + 90 } : { x: colX(i), y0: y - 90, y1: y }); }
    }
    const area = KW.AREAS[KW.areaAt(hard)]; if (area.thieves && kind !== 'beacon' && n % 2 === 0) { const q = KW.rng(KW.hash(seed, n * 4 + 2)); row.moth = { ph: q() * 6.28, n: area.thieves }; }
    if (n % 5 === 2) row.charm = { k: KW.CHARM_IDS[Math.floor(r() * KW.CHARM_IDS.length)], c: Math.floor(r() * B.cols), dy: 248 };
    if (row.charm && r() < KW.ramp('bare', hard)) row.charm = null;
    return row;
  };

  // opts: { seed, from (the beacon you start at), level (1 to 30) }
  KW.makeRun = function (opts) {
    const o = opts || {}, level = o.level | 0, from = level ? 0 : Math.max(0, o.from | 0), seed = level ? 7000 + level : (o.seed >>> 0) || 1, n0 = from * KW.BEACON.every;
    const S = { seed, level, from, n0, x: B.x + B.col * B.cols / 2, y: n0 * B.gap + (n0 ? B.first - B.gap + 70 : 0), len: 0, longest: 0, score: 0, spent: 0, hits: 0, streak: 0, cd: 0, T: 0, v: 0, steam: 0, flare: 0, lure: 0, hush: 0, ram: 0, wild: 0, wind: 0, area: 0, moths: [], charms: [], rows: [], emb: [], items: [], next: n0 + 1,
      lit: [], used: 0, last: null, over: null, blocked: false, events: [] };
    S.len = S.longest = level ? Math.round(KW.LEVEL.len + level * KW.LEVEL.lenGrow) : Math.min(KW.START.most, KW.START.len + from * KW.START.perBeacon);
    S.hardOf = (n) => (level ? (level - 1) * KW.LEVEL.hard + n : n);
    S.rowNow = () => Math.max(0, Math.floor((S.y - B.first) / B.gap) + 1); // (the last row it passed, plus one)
    S.area = KW.areaAt(S.hardOf(S.rowNow()));
    S.ev = (type, d) => S.events.push(Object.assign({ type }, d));
    const drop = (y, list) => { for (const e of list) S.emb.push({ x: mid(e.c), y: y + e.dy, n: e.n }); };
    drop(S.y - 40, KW.embersAfter(seed, n0, S.hardOf(n0)));
    S.drop = drop;
    S.step = (dt, inp) => step(S, dt, inp || {});
    S.fire = () => fire(S);
    spawn(S);
    return S;
  };
  function spawn(S) {
    while (S.next * B.gap + (B.first - B.gap) < S.y + 900) {
      if (S.level && S.next > KW.BEACON.every) break;
      const row = KW.rowFor(S.seed, S.next, S.hardOf(S.next)); S.rows.push(row); S.next++;
      if (S.level && row.kind === 'beacon') continue; // (a level ends at its beacon)
      S.drop(row.y, row.emb); if (row.moth) S.moths.push({ x: B.w / 2, y: row.y + KW.MOTH.at, ph: row.moth.ph, n: row.moth.n }); if (row.charm) S.items.push({ k: row.charm.k, x: mid(row.charm.c), y: row.y + row.charm.dy });
    }
    for (const r of S.rows) if (r.kind === 'gate' && !r.seen && r.y - S.y < KW.VIEW) { r.seen = true; const can = S.len; /* none left: it stands open */ if (Math.min(...r.c) > can) r.c[r.easy] = can; }
  }
  const beside = (S, r) => S.y + H.top > r.y + EPS && S.y - H.back < r.y + B.row - EPS;
  // how far left and right the head can go just now: the edges, ice it is beside, icicles
  function bounds(S) {
    let lo = LO, hi = HI;
    if (S.steam <= 0) for (const r of S.rows) if (beside(S, r)) for (let i = 0; i < B.cols; i++) if (r.c[i] > 0) { if (mid(i) > S.x) hi = Math.min(hi, colX(i) - H.half); else lo = Math.max(lo, colX(i) + B.col + H.half); }
    for (const r of S.rows) for (const f of r.f) if (S.y + H.top > f.y0 + EPS && S.y - H.back < f.y1) { if (f.x > S.x) hi = Math.min(hi, f.x - H.half); else lo = Math.max(lo, f.x + H.half); }
    return [lo, hi];
  }
  KW.inside = (S) => S.steam <= 0 && S.rows.some((r) => beside(S, r) && r.c.some((n, i) => n > 0 && S.x + H.half > colX(i) + 0.01 && S.x - H.half < colX(i) + B.col - 0.01));

  const TIMED = KW.CHARM_IDS.filter((k) => KW.CHARMS[k].time && k !== 'steam');
  // How the hand steers. i: { dir: keys, held: the button is down, pad: a controller is in use, moved: its cursor moved, x: where the pointer is }
  KW.steer = (i) => ({ dir: i.dir, x: !i.dir && (i.held || (i.pad && i.moved)) ? i.x : null });

  function step(S, dt, inp) {
    if (S.over) return;
    S.T += dt; S.cd -= dt;
    for (const k of TIMED) if (S[k] > 0) S[k] = Math.max(0, S[k] - dt);
    const ar = KW.areaAt(S.hardOf(S.rowNow())); if (ar !== S.area) { S.area = ar; S.ev('area', { i: ar }); }
    const A = KW.AREAS[S.area]; S.wind = A.wind ? A.wind * Math.sin(S.T * 0.9 + S.seed % 7) : 0;
    if (S.steam > 0) { S.steam -= dt; if (S.steam <= 0) { S.steam = 0; if (KW.inside(S)) S.steam = 0.02; else S.ev('steamEnd'); } } // (it never ends inside ice)
    if (inp.charm) fire(S);
    // sideways
    const keys = Math.max(KW.MOVE.keys, S.v * KW.MOVE.keysFast), want = inp.dir ? inp.dir * keys * dt : inp.x != null ? inp.x - S.x : 0, most = (inp.dir ? keys : KW.MOVE.mouse) * dt;
    // (the wind pushes like a weak hand: it can not push through anything, and not while you are bumping)
    let [lo, hi] = bounds(S); const x0 = S.x; S.x = Math.max(lo, Math.min(hi, S.x + Math.max(-most, Math.min(most, want)) + (S.blocked || want ? 0 : S.wind * dt)));
    // up
    const row = S.rows.length ? Math.round((S.y - B.first) / B.gap) : 0, v = Math.min(KW.MOVE.max, KW.MOVE.speed + Math.max(0, S.level ? S.level * 2 + row : row) * KW.MOVE.perRow) * (S.hush > 0 ? KW.HUSH : 1); S.v = v;
    let to = S.y + v * dt; S.blocked = false;
    if (S.steam <= 0) for (const r of S.rows) if (S.y + H.top <= r.y + EPS && to + H.top > r.y) {
      const c = colOf(S.x);
      if (r.c[c] > 0) { to = Math.max(S.y, r.y - H.top); S.blocked = true; bump(S, r, c); break; }
      // the column is open but the cheeks would catch on the next block: slip into the middle (a side touch is no bump)
      if (c > 0 && r.c[c - 1] > 0) S.x = Math.max(S.x, colX(c) + H.half); if (c < B.cols - 1 && r.c[c + 1] > 0) S.x = Math.min(S.x, colX(c) + B.col - H.half);
    }
    if (S.over) return;
    if (!S.blocked) S.streak = 0;
    for (const r of S.rows) for (const f of r.f) if (S.y + H.top <= f.y0 + EPS && to + H.top > f.y0 && Math.abs(S.x - f.x) < H.half) S.x = f.x + (S.x >= f.x ? 1 : -1) * H.half; // an icicle's tip
    S.y = to;
    // what it picks up (everything it swept past sideways in this step, or a fast hand would jump over an ember)
    const near = (e) => e.x > Math.min(x0, S.x) - KW.EMBER.reach && e.x < Math.max(x0, S.x) + KW.EMBER.reach && Math.abs(e.y - S.y) < 17;
    if (S.lure > 0) for (const e of S.emb.concat(S.items)) if (e.y > S.y - 20 && e.y - S.y < KW.LURE.from) e.x += Math.max(-KW.LURE.speed * dt, Math.min(KW.LURE.speed * dt, S.x - e.x));
    S.emb = S.emb.filter((e) => { if (near(e)) { const n = (e.n + (A.bonus || 0)) * (S.flare > 0 ? 2 : 1); S.len += n; S.ev('ember', { x: e.x, y: e.y, n }); return false; } return e.y > S.y - 320; });
    S.items = S.items.filter((e) => { if (near(e)) { if (S.charms.length < KW.POUCH) { S.charms.push(e.k); S.ev('charm', { k: e.k, x: e.x, y: e.y }); } else { S.len += KW.SPARE; S.ev('ember', { x: e.x, y: e.y, n: KW.SPARE }); } return false; } return e.y > S.y - 320; });
    S.longest = Math.max(S.longest, S.len);
    // frost moths: they never take what the next gate in view would cost you
    S.moths = S.moths.filter((m) => {
      m.x = B.w / 2 + Math.sin(S.T * KW.MOTH.tempo + m.ph) * KW.MOTH.sway; if (S.steam > 0 || Math.abs(m.x - S.x) >= KW.MOTH.reach || Math.abs(m.y - S.y) >= 15) return m.y > S.y - 320;
      const need = Math.max(0, ...S.rows.filter((r) => r.kind === 'gate' && r.seen && r.y + B.row > S.y).map((r) => Math.min(...r.c))), n = Math.max(0, Math.min(m.n, S.len - need)); S.len -= n; S.ev('steal', { x: m.x, y: m.y, n }); return false;
    });
    // beacons
    for (const r of S.rows) if (r.kind === 'beacon' && !r.lit) {
      if (S.level ? S.y >= r.y : Math.abs(S.y - r.y) < 24 && Math.abs(S.x - r.bx) < KW.BEACON.reach) { r.lit = true; const b = S.level || r.n / KW.BEACON.every; S.lit.push(b); S.ev('beacon', { n: b, x: r.bx, y: r.y }); if (S.level) { S.over = { won: true }; S.ev('done'); return; } }
    }
    S.rows = S.rows.filter((r) => r.y > S.y - 330);
    spawn(S);
  }
  function bump(S, r, c) {
    if (S.cd > 0) return;
    if (S.len <= 0 && S.charms.includes('wick')) { S.charms.splice(S.charms.indexOf('wick'), 1); S.used++; S.last = 'wick'; S.len += KW.WICK; S.cd = KW.BUMP.every; S.ev('use', { k: 'wick' }); S.ev('ember', { x: S.x, y: S.y, n: KW.WICK }); return; }
    if (S.len <= 0) { S.over = { won: false }; S.ev('dead', { x: S.x, y: S.y }); return; } // the bump after your last lantern
    S.len--; S.spent++; S.score++; S.hits++; S.streak++; r.c[c] = Math.max(0, r.c[c] - (S.ram > 0 ? KW.RAM : 1)); S.cd = S.streak > KW.BUMP.after ? KW.BUMP.fast : KW.BUMP.every;
    S.ev('bump', { row: r, c, x: S.x, y: r.y });
    if (r.c[c] === 0) S.ev('clear', { row: r, c, last: S.len === 0, gate: r.kind === 'gate' });
    // heat spreads: free melting, so it costs nothing and scores nothing
    if (S.wild > 0 || S.hits % (KW.AREAS[S.area].heat || KW.HEAT) === 0) for (const d of [c - 1, c + 1]) if (d >= 0 && d < B.cols && r.c[d] > 0) { r.c[d]--; S.ev('heat', { row: r, c: d }); }
  }
  function fire(S) {
    if (S.over || !S.charms.length) return false;
    const at = S.charms.findIndex((c) => !KW.CHARMS[c].own), k = S.charms[at]; if (at < 0) { S.ev('nothing'); return false; } // (a Spare Wick uses itself)
    if (k === 'cinder') {
      const r = S.rows.find((q) => q.y + B.row > S.y && q.c.some((n) => n > 0)); if (!r || r.y - S.y > KW.SIGHT) { S.ev('nothing'); return false; }
      r.c = r.c.map((n) => Math.floor(n / 2)); S.ev('cinder', { row: r });
    }
    if (k === 'drum') {
      const L = S.rows.filter((q) => q.y + B.row > S.y && q.y - S.y <= KW.SIGHT && q.c.some((n) => n > 0)).slice(0, KW.DRUM); if (!L.length) { S.ev('nothing'); return false; }
      const c = colOf(S.x); for (const r of L) if (r.c[c] > 0) { r.c[c] = 0; S.ev('clear', { row: r, c, free: true }); } for (const r of S.rows) r.f = r.f.filter((f) => f.y0 - S.y > KW.SIGHT || f.y1 < S.y); S.ev('drum', { x: S.x, y: S.y });
    }
    if (KW.CHARMS[k].time) S[k] = KW.CHARMS[k].time;
    S.charms.splice(at, 1); S.used++; S.last = k; S.ev('use', { k });
    return true;
  }

  /* ---------- bots (tests, the menu) ---------- */
  // style: 'saver' spends as little as it can, 'melter' as much as it dares, 'human' is a slow and sloppy saver, 'wild' steers by chance
  KW.makeBot = function (style, seed) {
    const r = KW.rng(seed || 1); let t = 0, wx = 180;
    if (style === 'human') { // looks every now and then, aims a little off
      const b = KW.makeBot('saver', seed); let out = { x: 180 };
      return (S) => { let ch = false; if (S.T >= t) { t = S.T + 0.18 + r() * 0.22; out = b(S); ch = out.charm; out = { x: out.x + (r() + r() - 1) * 26 }; } return { x: out.x, charm: ch }; };
    }
    return function (S) {
      if (style === 'wild') { if (S.T > t) { t = S.T + 0.1 + r() * 0.7; wx = B.x + r() * B.col * B.cols; } return { x: wx, charm: r() < 0.01 }; }
      const row = S.rows.find((q) => q.y + B.row + H.back > S.y && q.c.some((n) => n > 0)), past = row && S.y + H.top > row.y + 0.01, d = row ? row.y - S.y : 1e9;
      const ems = S.emb.concat(S.items.map((i) => ({ x: i.x, y: i.y, n: 4 }))).filter((e) => e.y > S.y + 4).sort((a, b) => a.y - b.y), em = ems.find((e) => !row || e.y < row.y || past);
      let x = S.x;
      if (row && !past && d < 170) {
        let best = 1e9; for (let i = 0; i < B.cols; i++) { const n = row.c[i], far = Math.abs(mid(i) - S.x) / 40, gain = ems.filter((e) => e.y > row.y && e.y < row.y + 200 && Math.abs(e.x - mid(i)) < 20).reduce((s, e) => s + e.n, 0);
          const s = n > S.len ? 1000 + n : style === 'melter' ? -n * 1.2 - gain * 0.6 + far * 0.2 : n - gain * 0.8 + far; if (s < best) { best = s; x = mid(i); } }
      } else if (em) x = em.x; else if (!row) { const b = S.rows.find((q) => q.kind === 'beacon' && q.y > S.y); if (b) x = b.bx; }
      const bc = S.rows.find((q) => q.kind === 'beacon' && !q.lit && q.y > S.y - 10 && q.y - S.y < 150); if (bc) x = bc.bx;
      const gate = row && row.kind === 'gate' && d < 200 && Math.min(...row.c) > S.len * 0.6;
      const use = S.charms.find((k) => !KW.CHARMS[k].own); return { x, charm: !!use && (use === 'flare' || use === 'lure' ? !!em : gate && !past) };
    };
  };
  KW.play = function (S, bot, seconds) { for (let i = 0; i < (seconds || 600) * 60 && !S.over; i++) { S.step(1 / 60, bot(S)); S.events.length = 0; } return S; };

  /* ---------- levels and progress ---------- */
  // A level's three flames: reach the beacon, melt this much, arrive with this many lanterns. The numbers are a share of what
  // a few bots manage on that same level, so every flame can be won.
  const goals = {};
  KW.goals = function (level) {
    if (goals[level]) return goals[level];
    let melt = 0, keep = 0;
    for (const [style, sd] of [['saver', level], ['melter', level], ['human', level], ['human', level + 100]]) { const S = KW.play(KW.makeRun({ level }), KW.makeBot(style, sd), 180); if (S.over && S.over.won) { melt = Math.max(melt, S.score); keep = Math.max(keep, S.len); } }
    return (goals[level] = { melt: Math.max(5, Math.floor(melt * KW.LEVEL.melt)), keep: Math.max(3, Math.floor(keep * KW.LEVEL.keep)) });
  };
  KW.flames = (S) => (S.level && S.over && S.over.won ? 1 | (S.score >= KW.goals(S.level).melt ? 2 : 0) | (S.len >= KW.goals(S.level).keep ? 4 : 0) : 0);

  const num = (v, hi) => (Number.isFinite(v) ? Math.max(0, Math.min(hi == null ? 1e9 : hi, Math.floor(v))) : 0);
  KW.makeProgress = function (save) {
    const P = {
      best: () => num(save.get('best', 0)), longest: () => num(save.get('longest', 0)), beacons: () => num(save.get('beacons', 0), 99),
      levels: () => { const a = save.get('levels', []); return Array.from({ length: KW.LEVELS }, (_, i) => num(Array.isArray(a) ? a[i] : 0, 7)); },
      flames: (i) => P.levels()[i - 1] || 0, open: (i) => i === 1 || (i > 1 && i <= KW.LEVELS && P.flames(i - 1) > 0),
      total: () => P.levels().reduce((s, f) => s + (f & 1) + (f >> 1 & 1) + (f >> 2 & 1), 0), cleared: () => P.levels().filter((f) => f & 1).length,
      daily: (day) => { const d = save.get('daily', null); return d && d.day === day ? num(d.best) : 0; },
      // Write a finished (or quit) run down. mode: 'climb' | 'daily' | 'level'
      finish(S, mode, day) {
        const out = { best: false, flames: 0, fresh: 0, beacon: 0 };
        if (S.longest > P.longest()) save.set('longest', S.longest);
        if (mode === 'climb') { if (S.score > P.best()) { out.best = true; save.set('best', S.score); } out.beacon = P.keep(S); }
        if (mode === 'daily') { if (S.score > P.daily(day) || !P.daily(day)) { out.best = S.score > 0; save.set('daily', { day, best: S.score }); } }
        if (mode === 'level' && S.over && S.over.won) { const a = P.levels(), had = a[S.level - 1]; out.flames = KW.flames(S); out.fresh = out.flames & ~had; a[S.level - 1] = had | out.flames; save.set('levels', a); }
        return out;
      },
      // beacons are kept the moment you light them, even if you quit
      keep(S) { const b = Math.max(0, ...S.lit); if (!S.level && b > P.beacons()) { save.set('beacons', b); return b; } return 0; },
    };
    return P;
  };
})(typeof window !== 'undefined' ? window : globalThis);
