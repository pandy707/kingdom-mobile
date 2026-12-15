/* Underkeep - the rules. No drawing, no Math.random: chance comes from a seed kept in the save.
   A: the account (coins, shelf, upgrades, the site). D: one drop. A shovel is its kind's number, 1 to 15; 0 is an empty place. */
(function (root) {
  'use strict';
  const U = root.UK, S = U.SITE;
  U.rng = function (a) { a = a >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  U.power = (t) => U.FIRST * Math.pow(U.POWER, t - 1);
  U.speedAt = (held) => { const P = U.SPEED, k = Math.max(0, Math.min(1, (held - P.wait) / P.ease)); return P.from + (P.to - P.from) * k * k * (3 - 2 * k); }; // how fast the dig runs when the button has been held this long
  U.short = (n) => { if (n < 10000) return String(Math.floor(n)); const u = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx']; let i = 0; while (n >= 1000 && i < u.length - 1) { n /= 1000; i++; } return (n >= 100 ? Math.floor(n) : Math.floor(n * 10) / 10) + u[i]; };
  U.siteName = (n) => (n < U.SITES.length ? U.SITES[n] : 'The Deep ' + (n - U.SITES.length + 1));
  const int = (v, lo, hi, or) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : or);

  U.makeAccount = function (save) {
    const raw = save && typeof save === 'object' && !Array.isArray(save) ? save : {}, A = { coins: int(raw.coins, 0, 1e30, U.START), best: int(raw.best, 1, U.TIERS, 1), seed: int(raw.seed, 1, 4294967295, 7), drops: int(raw.drops, 0, 1e9, 0), merges: int(raw.merges, 0, 1e9, 0), site: int(raw.site, 0, 9999, 0), up: {}, open: [], shelf: [] };
    // (K6-W) a save from before counted Bigger shelf in whole rows of 5; now it counts places (sv: 2)
    const oldShelf = raw.sv !== 2 && raw.up && Number.isFinite(raw.up.shelf) ? raw.up.shelf * U.COLS : null;
    for (const k of U.UPS) A.up[k] = int(k === 'shelf' && oldShelf != null ? oldShelf : raw.up && raw.up[k], 0, U.UP[k].max, 0);
    A.open = Array.from({ length: U.COLS }, (_, i) => !!(Array.isArray(raw.open) && raw.open[i] === true)); if (A.open.every(Boolean)) A.open.fill(false);
    A.size = () => U.ROWS * U.COLS + A.up.shelf * U.UP.shelf.each; // (K6-W: the last row may be part full)
    A.shelf = Array.from({ length: A.size() }, (_, i) => int(Array.isArray(raw.shelf) ? raw.shelf[i] : 0, 0, U.TIERS, 0));
    for (const t of A.shelf) A.best = Math.max(A.best, t);
    if (!Array.isArray(raw.shelf) || A.shelf.every((t) => !t)) A.shelf[2] = 1; // (there is always a shovel to start with)
    const roll = () => { const r = U.rng(A.seed); const v = r(); A.seed = Math.floor(r() * 4294967294) + 1; return v; };
    A.look = () => U.ground(A, U.rng(U.siteSeed(A.site))); // the ground belongs to the site: the same after every drop, loss and reload, and another only when the site is cleared
    A.save = () => ({ sv: 2, coins: A.coins, best: A.best, seed: A.seed, drops: A.drops, merges: A.merges, site: A.site, up: { ...A.up }, open: A.open.slice(), shelf: A.shelf.slice() });
    A.energy = () => U.ENERGY + A.up.grip;
    A.price = () => Math.floor(U.BUY.base * Math.pow(U.BUY.grow, A.best - 1));
    A.low = () => Math.max(0, A.best - U.BUY.last); // this many of the weakest kinds are not sold any more
    // how likely each kind is: only kinds you have had before, each rarer than the one before it
    A.odds = () => { const q = U.BUY.rare + A.up.luck * U.UP.luck.rare, low = A.low(), w = Array.from({ length: A.best }, (_, i) => (i < low ? 0 : Math.pow(q, i - low))), all = w.reduce((a, b) => a + b, 0); return w.map((v) => v / all); };
    A.random = () => { let v = roll(); const o = A.odds(); for (let i = 0; i < o.length; i++) { v -= o[i]; if (v < 0) return i + 1; } return A.low() + 1; };
    A.free = () => A.shelf.indexOf(0);
    A.canBuy = () => (A.free() < 0 ? 'The shelf is full' : A.coins < A.price() ? 'Not enough coins' : '');
    A.buy = function () { if (A.canBuy()) return null; A.coins -= A.price(); const t = A.random(), i = A.free(); A.shelf[i] = t; return { t, i }; };
    // put the shovel at a on place b: merge two alike, or swap them
    // at: the game's clock, for a merge you made yourself (a combo needs it; tidying up and the bot leave it out). A.combo: { n, t, bonus } (not saved)
    A.combo = { n: 0, t: -1e9, bonus: 0 };
    A.move = function (a, b, at) {
      const n = A.shelf.length, ok = (i) => Number.isInteger(i) && i >= 0 && i < n; if (!ok(a) || !ok(b) || a === b || !A.shelf[a]) return '';
      if (A.shelf[a] === A.shelf[b] && A.shelf[b] < U.TIERS) { A.shelf[b]++; A.shelf[a] = 0; A.merges++; comboAt(at, A.shelf[b]); const fresh = A.shelf[b] > A.best; if (fresh) A.best = A.shelf[b]; return fresh ? 'new' : 'merge'; }
      [A.shelf[a], A.shelf[b]] = [A.shelf[b], A.shelf[a]]; return A.shelf[a] ? 'swap' : 'move';
    };
    function comboAt(at, t) {
      const C = A.combo; C.bonus = 0; if (!Number.isFinite(at)) return;
      C.n = at - C.t <= U.COMBO.gap && at >= C.t ? C.n + 1 : 1; C.t = at;
      if (C.n > 1) { C.bonus = Math.max(1, Math.floor(A.worth(t) * U.COMBO.share * Math.min(C.n - 1, U.COMBO.max))); A.coins += C.bonus; }
    }
    // (K6-R) Quick merge. quickOn: unlocked yet. twin(i): the nearest other shovel like the one in slot i (on the shelf's grid; the
    // lower slot when two are as near), or -1 when there is none or it is already the best there is.
    A.quickOn = () => A.site >= U.QUICK;
    A.twin = (i) => { const k = A.shelf[i]; if (!k || k >= U.TIERS) return -1; let best = -1, bd = Infinity; for (let j = 0; j < A.shelf.length; j++) { if (j === i || A.shelf[j] !== k) continue; const dx = (j % U.COLS) - (i % U.COLS), dy = Math.floor(j / U.COLS) - Math.floor(i / U.COLS), d = dx * dx + dy * dy; if (d < bd) { bd = d; best = j; } } return best; };
    A.worth = (t) => Math.max(1, Math.floor(U.BUY.base * U.MELT * Math.pow(U.BUY.grow, t - 1)));
    A.melt = function (i) { if (!A.shelf[i] || A.shelf.filter(Boolean).length < 2) return 0; const n = A.worth(A.shelf[i]); A.shelf[i] = 0; A.coins += n; return n; };
    A.cost = (k) => Math.floor(U.UP[k].base * Math.pow(U.UP[k].grow, A.up[k]));
    A.canUp = (k) => (A.up[k] >= U.UP[k].max ? 'Finished' : A.coins < A.cost(k) ? 'Not enough coins' : '');
    A.upgrade = function (k) { if (!U.UP[k] || A.canUp(k)) return false; A.coins -= A.cost(k); A.up[k]++; while (A.shelf.length < A.size()) A.shelf.push(0); return true; };
    A.rows = () => Math.min(S.most, S.rows + A.site * S.more);
    A.prize = () => Math.floor(S.prize * U.tough(A.site) * Math.pow(S.poorer, A.site) * A.rows() * S.coin);
    A.drop = () => makeDrop(A, roll);
    return A;
  };

  U.siteSeed = (site) => Math.imul((site + 1) ^ 0x5bd1e995, 0x9E3779B1) >>> 0;
  // how tough a site is next to the first one
  U.tough = (site) => { let m = 1; for (let i = 0; i < Math.min(site, 60); i++) m *= S.grow + S.growMore * i; return m; };
  U.weight = (k, d, site) => { const G = U.GROUND[k], w = G.w[0] + (G.w[1] - G.w[0]) * d; return k === 'iron' ? (site < U.HARD.from ? 0 : Math.min(U.HARD.most, U.HARD.more * (site - U.HARD.from + 1)) * (0.4 + d)) : G.coin > 2 || k === 'amber' ? w * Math.pow(U.HARD.dry, site) : w; };
  // the ground of one drop: five columns of blocks with a coffer under each
  U.ground = function (A, r) {
    const rows = A.rows(), unit = S.hp * U.tough(A.site), pay = Math.pow(S.poorer, A.site), deep = S.deep + S.deepMore * A.site, cols = []; let amber = 0;
    for (let c = 0; c < U.COLS; c++) {
      const col = [];
      for (let y = 0; y < rows; y++) {
        const d = rows > 1 ? y / (rows - 1) : 0, w = U.KINDS.map((k) => U.weight(k, d, A.site)); let v = r() * w.reduce((a, b) => a + b, 0), k = 'soil'; for (let i = 0; i < w.length; i++) { v -= w[i]; if (v < 0) { k = U.KINDS[i]; break; } }
        if (y === 0 || (k === 'amber' && ++amber > S.amber)) k = 'soil'; // (the same amber is there every drop, so only so much of it)
        const G = U.GROUND[k], base = unit * (1 + d * (deep - 1)), hp = base * G.hp; col.push({ k, hp, max: hp, coin: Math.max(1, Math.round(base * G.hp * G.coin * S.coin * pay)) });
      }
      const hp = unit * (S.coffer + S.cofferMore * A.site); col.push({ k: 'coffer', hp: A.open[c] ? Infinity : hp, max: hp, coin: A.prize(), done: A.open[c] }); cols.push(col);
    }
    return cols;
  };
  function makeDrop(A, roll) {
    const F = U.FALL, D = { cols: A.look(), rows: A.rows(), site: A.site, t: 0, earned: 0, broken: 0, found: [], events: [], over: false, cleared: false, shovels: [], top: Array(U.COLS).fill(0), opened: 0 };
    const n = Array(U.COLS).fill(0);
    for (let i = A.shelf.length - 1; i >= 0; i--) if (A.shelf[i]) { const c = i % U.COLS; D.shovels.push({ t: A.shelf[i], c, y: -F.first - n[c] * F.gap, v: 0, e: A.energy(), slot: i, spin: 0 }); n[c]++; }
    A.drops++;
    const earn = (v) => { A.coins += v; D.earned += v; };
    function smash(s, c) { // hit with all it has; what is left over carries on into the next block
      let dmg = U.power(s.t);
      while (dmg > 1e-9 && D.top[c] < D.cols[c].length) {
        const b = D.cols[c][D.top[c]]; if (b.done) break; const hit = Math.min(dmg, b.hp); b.hp -= hit; dmg -= hit;
        D.events.push({ type: 'hit', c, y: D.top[c], k: b.k, t: s.t }); if (b.hp > 1e-9) break;
        if (b.k === 'coffer') { b.done = true; b.hp = 0; A.open[c] = true; D.opened++; earn(b.coin); D.events.push({ type: 'coffer', c, y: D.top[c], n: b.coin, open: A.open.filter(Boolean).length }); if (A.open.every(Boolean)) D.cleared = true; break; }
        earn(b.coin); D.broken++; D.events.push({ type: 'break', c, y: D.top[c], k: b.k, n: b.coin }); if (b.k === 'amber') { const t = A.random(); D.found.push(t); D.events.push({ type: 'amber', c, y: D.top[c], t }); } D.top[c]++;
      }
    }
    D.step = function (dt) {
      if (D.over) return; D.t += dt;
      for (const s of D.shovels) {
        if (s.e <= 0) continue; s.v = Math.min(F.max, s.v + F.g * dt); s.y += s.v * dt; s.spin += dt * 9;
        const floor = D.top[s.c]; if (s.v > 0 && s.y >= floor) { s.y = floor; s.e--; smash(s, s.c); s.v = -F.bounce; const b = D.cols[s.c][D.top[s.c]]; if (b && b.done) s.e = 0; if (s.e <= 0) D.events.push({ type: 'spent', c: s.c, y: s.y, t: s.t }); }
      }
      if (D.shovels.every((s) => s.e <= 0)) end();
    };
    function end() {
      D.over = true; D.kept = [];
      let scrap = 0; for (let c = 0; c < U.COLS; c++) { const b = D.cols[c][D.top[c]]; if (b && !b.done && b.k !== 'coffer' && b.hp < b.max) scrap += b.coin * S.scrap * (1 - b.hp / b.max); }
      D.scrap = Math.floor(scrap); if (D.earned + D.scrap < 1 && D.shovels.some((s) => D.cols[s.c][D.top[s.c]] && !D.cols[s.c][D.top[s.c]].done)) D.scrap = 1; if (D.scrap) earn(D.scrap); // (a site can be tough, but you are never stuck without coins)
      for (const t of D.found) { const i = A.free(); if (i >= 0) { A.shelf[i] = t; D.kept.push(t); } else earn(A.worth(t)); }
      if (D.cleared) { D.bonus = A.prize() * 2; earn(D.bonus); A.site++; A.open.fill(false); }
      D.events.push({ type: 'over' });
    }
    D.run = (dt) => { while (!D.over && D.t < 200) D.step(dt || 1 / 60); return D; };
    return D;
  }

  /* ---------- a bot that plays sensibly (tests, balance) ---------- */
  U.tidy = function (A) { // merge everything there is; true if it did anything
    let did = false, again = true; while (again) { again = false; for (let a = 0; a < A.shelf.length && !again; a++) for (let b = 0; b < a; b++) if (A.shelf[a] && A.shelf[a] === A.shelf[b] && A.shelf[a] < U.TIERS) { A.move(a, b); again = did = true; break; } } return did;
  };
  U.botTurn = function (A) {
    for (let n = 0; n < 500; n++) {
      U.tidy(A); const u = U.UPS.filter((k) => !A.canUp(k) && A.cost(k) < A.coins * (k === 'shelf' ? 0.8 : 0.4))[0]; if (u) { A.upgrade(u); continue; }
      if (A.buy()) continue;
      if (A.free() < 0 && A.coins >= A.price()) { const low = Math.min(...A.shelf); A.melt(A.shelf.indexOf(low)); if (A.random && low === A.best) break; if (!A.buy()) break; if (n > 60) break; continue; }
      break;
    }
    U.tidy(A); // spread the shovels: the strongest go over coffers still shut
    const all = A.shelf.filter(Boolean).sort((a, b) => b - a), order = A.shelf.map((_, i) => i).sort((a, b) => A.open[a % U.COLS] - A.open[b % U.COLS] || a - b); A.shelf.fill(0); all.forEach((t, i) => { A.shelf[order[i]] = t; });
    return A.drop();
  };
})(typeof window !== 'undefined' ? window : globalThis);
