/* Sandjar - the rules: pouring, corking, hidden layers, wet sand, the urn, boosters, the solver and the save. No drawing here.
   A board is a list of jars, each a string of sand letters from the bottom up ('aab' = two red, then gold on top).
   One pour() is used by the game and by the solver, so they can never disagree. */
(function (root) {
  'use strict';
  const SJ = root.SJ = root.SJ || {};

  // the same numbers every time from a seed
  SJ.rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const uniform = (s) => { for (let i = 1; i < s.length; i++) if (s[i] !== s[0]) return false; return true; };
  const run = (s) => { let n = 1; while (n < s.length && s[s.length - 1 - n] === s[s.length - 1]) n++; return n; };

  // a level as it starts: J = the jars, M = what never changes while you play it
  SJ.setup = function (L) {
    const J = L.jars.slice(), caps = J.map(() => SJ.CAP), total = {};
    let urn = -1;
    if (L.urn) { urn = J.length; J.push(''); caps.push(SJ.URN); }
    for (const s of J) for (const ch of s) total[ch] = (total[ch] || 0) + 1;
    return { J, M: { caps, urn, urnC: L.urn || '', wet: !!L.wet, total } };
  };
  // a jar is corked when it holds every layer of its sand: 4 for most, 8 for the urn's own (only the urn can hold those)
  SJ.corked = (J, M, i) => { const s = J[i]; return s.length > 0 && s.length === M.total[s[0]] && uniform(s); };
  SJ.won = (J, M) => J.every((s, i) => !s.length || SJ.corked(J, M, i));
  // how many layers would go from a to b (0 = you can't)
  SJ.amount = function (J, M, a, b) {
    if (a === b) return 0;
    const s = J[a], t = J[b];
    if (!s || !s.length || SJ.corked(J, M, a) || SJ.corked(J, M, b)) return 0;
    const room = M.caps[b] - t.length, c = s[s.length - 1];
    if (room <= 0) return 0;
    if (b === M.urn && c !== M.urnC) return 0;      // the urn takes only its own sand
    if (t.length && t[t.length - 1] !== c) return 0; // onto the same sand, or into an empty jar
    return Math.min(M.wet ? 1 : run(s), room);       // wet sand pours one layer at a time
  };
  SJ.pour = function (J, M, a, b) {
    const n = SJ.amount(J, M, a, b);
    if (!n) return 0;
    const s = J[a]; J[a] = s.slice(0, s.length - n); J[b] += s.slice(s.length - n);
    return n;
  };
  // every pour you could make. smart = leave out the ones that never help (for the solver and the hint)
  SJ.moves = function (J, M, smart) {
    const out = [], into = [];
    for (let a = 0; a < J.length; a++) {
      if (!J[a].length) continue;
      let emptyDone = false;
      for (let b = 0; b < J.length; b++) {
        if (!SJ.amount(J, M, a, b)) continue;
        if (smart && !J[b].length && b !== M.urn) {
          if (uniform(J[a]) || emptyDone) continue; // a jar of one sand into an empty jar, or a second empty jar: the same
          emptyDone = true; into.push([a, b]); continue;
        }
        out.push([a, b]);
      }
    }
    return out.concat(into);
  };
  SJ.stuck = (J, M) => SJ.moves(J, M, false).length === 0;
  // the same board, whichever way round the jars are (the urn stays apart, it is not like the others)
  SJ.key = function (J, M) { const r = []; for (let i = 0; i < J.length; i++) if (i !== M.urn) r.push(J[i]); r.sort(); return (M.urn >= 0 ? J[M.urn] : '') + '|' + r.join(','); };
  // a way to win from here: { path: [[a, b], ...] } or { path: null }. It gives up after `cap` boards (capped: true).
  SJ.solve = function (J0, M, cap) {
    cap = cap || 300000;
    const seen = new Set([SJ.key(J0, M)]), path = [], stack = [{ J: J0.slice(), m: SJ.moves(J0, M, true), i: 0 }];
    let nodes = 0;
    while (stack.length) {
      const top = stack[stack.length - 1];
      if (SJ.won(top.J, M)) return { path: path.slice(), nodes, capped: false };
      if (top.i >= top.m.length) { stack.pop(); path.pop(); continue; }
      if (++nodes > cap) return { path: null, nodes, capped: true };
      const [a, b] = top.m[top.i++], J = top.J.slice();
      SJ.pour(J, M, a, b);
      const k = SJ.key(J, M);
      if (seen.has(k)) continue;
      seen.add(k); path.push([a, b]); stack.push({ J, m: SJ.moves(J, M, true), i: 0 });
    }
    return { path: null, nodes, capped: false };
  };

  /* ---------- a level being played: hidden layers, undo, boosters ---------- */
  // stock = the player's own boosters { undo, shake, jar } (changed in place when one is used)
  SJ.makeBoard = function (L, stock, rnd) {
    const B = { L, stock: stock || { undo: 0, shake: 0, jar: 0 }, rnd: rnd || Math.random, events: [], over: false };
    B.hard = L.kind === 'hard'; B.easy = L.kind === 'easy';
    function fresh() {
      const s = SJ.setup(L); B.J = s.J; B.M = s.M;
      B.hid = B.J.map((j) => (B.hard ? Math.max(0, j.length - 1) : 0)); // Hard: every layer under the top is wrapped
      B.hist = []; B.pours = 0; B.extra = 0; B.over = false;
      B.left = { undo: SJ.BOOST.per, shake: SJ.BOOST.per, jar: SJ.BOOST.per };
    }
    fresh();
    const snap = () => ({ J: B.J.slice(), hid: B.hid.slice(), pours: B.pours });
    B.can = (a, b) => !B.over && SJ.amount(B.J, B.M, a, b) > 0;
    B.isCorked = (i) => SJ.corked(B.J, B.M, i);
    B.pour = function (a, b) {
      if (!B.can(a, b)) return 0;
      const was = snap(), c = B.J[a][B.J[a].length - 1], n = SJ.pour(B.J, B.M, a, b);
      B.hist.push(was); B.pours++;
      B.events.push({ type: 'pour', a, b, n, c });
      const len = B.J[a].length;
      if (B.hid[a] > Math.max(0, len - 1)) { B.hid[a] = Math.max(0, len - 1); if (len) B.events.push({ type: 'reveal', i: a, c: B.J[a][len - 1] }); }
      if (SJ.corked(B.J, B.M, b)) B.events.push({ type: 'cork', i: b, c });
      if (SJ.won(B.J, B.M)) { B.over = true; B.events.push({ type: 'win' }); }
      return n;
    };
    // where a booster would come from: 'free' (Undo on Easy), 'level' (this level's 3), 'stock' (your own), or null
    B.from = function (k) {
      if (k === 'undo' && B.easy) return 'free';
      if (k === 'jar' && B.extra >= SJ.BOOST.per) return null;
      return B.left[k] > 0 ? 'level' : B.stock[k] > 0 ? 'stock' : null;
    };
    B.count = (k) => (k === 'undo' && B.easy ? Infinity : k === 'jar' && B.extra >= SJ.BOOST.per ? 0 : B.left[k] + (B.stock[k] || 0));
    const spend = (k) => { const f = B.from(k); if (f === 'level') B.left[k]--; if (f === 'stock') B.stock[k]--; return f; };
    B.undo = function () {
      if (B.over || !B.hist.length || !B.from('undo')) return false;
      spend('undo'); const s = B.hist.pop(); B.J = s.J; B.hid = s.hid; B.pours = s.pours;
      B.events.push({ type: 'undo' }); return true;
    };
    B.addJar = function () {
      if (B.over || !B.from('jar')) return false;
      spend('jar'); B.extra++; B.J.push(''); B.hid.push(0); B.M.caps.push(SJ.CAP);
      for (const s of B.hist) { s.J.push(''); s.hid.push(0); } // undo keeps the new jar
      B.events.push({ type: 'jar', i: B.J.length - 1 }); return true;
    };
    // Shake: mixes the sand in every open jar again (each jar keeps how full it is), always into a board you can still win.
    // Hard: the layers under each top are wrapped again (PROVISIONAL). Nothing is used up if no such mix is found.
    B.shake = function () {
      if (B.over || !B.from('shake')) return false;
      const open = []; let sand = [];
      B.J.forEach((s, i) => { if (s.length && i !== B.M.urn && !SJ.corked(B.J, B.M, i)) { open.push(i); sand = sand.concat(s.split('')); } });
      if (open.length < 2) return false;
      for (let t = 0; t < SJ.SOLVE.tries; t++) {
        for (let i = sand.length - 1; i > 0; i--) { const k = Math.floor(B.rnd() * (i + 1)); [sand[i], sand[k]] = [sand[k], sand[i]]; }
        const J = B.J.slice(); let p = 0;
        for (const i of open) { J[i] = sand.slice(p, p + B.J[i].length).join(''); p += B.J[i].length; }
        if (SJ.key(J, B.M) === SJ.key(B.J, B.M) || SJ.won(J, B.M)) continue;
        if (!SJ.solve(J, B.M, SJ.SOLVE.shake).path) continue;
        B.hist.push(snap()); spend('shake'); B.J = J;
        if (B.hard) for (const i of open) B.hid[i] = Math.max(0, J[i].length - 1);
        B.events.push({ type: 'shake' }); return true;
      }
      return false;
    };
    B.restart = () => { fresh(); B.events.push({ type: 'restart' }); };
    B.stuck = () => !B.over && SJ.stuck(B.J, B.M);
    // the next pour on a way to win, or null when there is none from here (or it is too far to see)
    B.hint = () => { if (B.over) return null; const r = SJ.solve(B.J, B.M, SJ.SOLVE.hint); B.hintCapped = r.capped; return r.path && r.path.length ? r.path[0] : null; }; // (capped: it gave up looking, so it can't say there is no way)
    B.sands = () => Object.keys(B.M.total).length;
    return B;
  };

  /* ---------- the road: what you have done, coins, presents, your own boosters ---------- */
  const int = (v, lo, hi, f) => (Number.isFinite(+v) ? Math.max(lo, Math.min(hi, Math.floor(+v))) : f);
  SJ.clean = function (o) {
    o = o && typeof o === 'object' && !Array.isArray(o) ? o : {};
    const n = () => (SJ.LEVELS ? SJ.LEVELS.length : 60), best = {}, time = {}, ob = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    const lv = (k) => (/^\d+$/.test(k) && +k >= 1 && +k <= n() ? +k : 0); // a level that is not on the road is dropped, not moved
    for (const [k, v] of Object.entries(ob(o.best))) { const l = lv(k), p = int(v, 0, 99999, 0); if (l && p >= 1) best[l] = p; }
    for (const [k, v] of Object.entries(ob(o.time))) { const l = lv(k), s = int(v, 0, 359999, 0); if (best[l] && s >= 1) time[l] = s; }
    const st = ob(o.stock), op = ob(o.opts), stock = {}, opts = {};
    for (const k of ['undo', 'shake', 'jar']) stock[k] = int(st[k], 0, SJ.BOOST.max, SJ.BOOST.start[k]);
    for (const k of ['sound', 'music', 'shake', 'hint']) opts[k] = typeof op[k] === 'boolean' ? op[k] : true;
    const gifts = [...new Set((Array.isArray(o.gifts) ? o.gifts : []).map((v) => int(v, 0, n(), 0)).filter((v) => v >= 5 && v % 5 === 0 && best[v]))].sort((a, b) => a - b);
    return { best, time, coins: int(o.coins, 0, 1e9, 0), earned: int(o.earned, 0, 1e12, 0), stock, gifts, opts };
  };
  SJ.giftFor = (n) => (n % 5 ? null : n % 20 === 0 ? ['coins', SJ.CHAPTER_GIFT] : SJ.GIFTS[(n / 5 - 1) % SJ.GIFTS.length]);
  SJ.chapterOf = (n) => SJ.CHAPTERS.findIndex(([, a, b]) => n >= a && n <= b);
  SJ.payFor = (L, first) => (first ? (SJ.PAY.level + SJ.PAY.jar * SJ.sandsIn(L)) * SJ.KINDS[L.kind].pay : SJ.PAY.replay);
  SJ.sandsIn = (L) => new Set(L.jars.join('')).size;
  // wraps a game save ({ get, set }); everything goes through clean(), so a broken save can't break the game
  SJ.makeProgress = function (save) {
    const P = {};
    P.data = () => SJ.clean(save.get('sj', null));
    const put = (d) => save.set('sj', SJ.clean(d));
    P.done = (n) => !!P.data().best[n];
    P.cleared = () => Object.keys(P.data().best).length;
    P.open = (n) => n === 1 || P.done(n) || P.done(n - 1);
    P.next = () => { const d = P.data(); for (let n = 1; n <= SJ.LEVELS.length; n++) if (!d.best[n]) return n; return SJ.LEVELS.length; };
    // a level won: pays once in full (x3 on Hard), less again after; a present the first time you finish every fifth level
    P.win = function (n, pours, secs) {
      const d = P.data(), L = SJ.LEVELS[n - 1], first = !d.best[n], coins = SJ.payFor(L, first);
      const better = first || pours < d.best[n];
      d.best[n] = first ? pours : Math.min(d.best[n], pours);
      if (secs >= 1 && (!d.time[n] || secs < d.time[n])) d.time[n] = Math.round(secs);
      d.coins += coins; d.earned += coins;
      let gift = null;
      if (SJ.giftFor(n) && !d.gifts.includes(n)) {
        gift = SJ.giftFor(n); d.gifts.push(n);
        if (gift[0] === 'coins') { d.coins += gift[1]; d.earned += gift[1]; } else d.stock[gift[0]] = Math.min(SJ.BOOST.max, d.stock[gift[0]] + gift[1]);
      }
      put(d); return { coins, first, better, gift };
    };
    P.buy = function (k) {
      const d = P.data(), price = SJ.SHOP[k];
      if (!price || d.coins < price || d.stock[k] >= SJ.BOOST.max) return false;
      d.coins -= price; d.stock[k]++; put(d); return true;
    };
    P.setStock = (stock) => { const d = P.data(); d.stock = stock; put(d); };
    P.setOpt = (k, v) => { const d = P.data(); d.opts[k] = !!v; put(d); };
    P.records = () => P.cleared() >= SJ.RECORDS;
    return P;
  };
})(globalThis);
