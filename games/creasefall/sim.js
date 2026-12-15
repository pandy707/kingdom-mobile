/* Creasefall - the rules. Seeded, no drawing, no Math.random. Side 0 is you (left), side 1 the rival (right).
   A fight uses no dice at all, and everything in a step is worked out before any of it happens, so neither side is
   ever first: two equal books always tie. */
(function (root) {
  'use strict';
  const C = root.CRF, U = C.UNITS, F = C.FIELD;
  C.rng = function (a) { a = a >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  // moves are cut to 1/1024 of a step, so left and right round exactly alike (or a tiny error would pick the winner)
  const cut = (v) => Math.trunc(v * 1024) / 1024;
  const mirror = (x, k) => (k ? F.w - x : x);

  /* ---------- a fight ---------- */
  // where a whole army stands: [{ u, line }] -> [{ u, x, y }] for that side
  C.stand = function (army, k) {
    const out = [], per = 9;
    for (const line of C.LINES) {
      const list = army.filter((a) => a.line === line);
      list.forEach((a, i) => { const col = Math.floor(i / per), n = Math.min(per, list.length - col * per), row = i % per; out.push({ u: a.u, x: mirror(Math.max(16, C.LINE_X[line] - col * 24), k), y: F.h * (row + 0.5) / n }); });
    }
    return out;
  };
  // o: { armies: [a, b], folds: [{}, {}], notes: [[], []], spread: 0 to 3 }
  C.makeFight = function (o) {
    const Z = { t: 0, u: [], dots: [], events: [], spread: o.spread || 0, over: false, win: -1, marks: [0, 0], rally: [0, 0], called: [false, false], done: [{}, {}], notes: o.notes || [[], []] };
    for (const k of [0, 1]) {
      const mine = Z.notes[k], foe = Z.notes[1 - k]; Z.marks[k] = mine.filter((n) => n === 'mark').length * C.NOTES.mark.n;
      C.stand(o.armies[k], k).forEach((p, i) => {
        const d = U[p.u], gold = !!(o.folds && o.folds[k][p.u]), hp = d.hp * (gold ? C.FOLD.hp : 1) * (mine.includes('cover') ? C.NOTES.cover.hp : 1);
        Z.u.push({ id: k + '-' + i, k, u: p.u, x: p.x, y: p.y, hp, max: hp, dmg: d.dmg * (gold ? C.FOLD.dmg : 1) * (mine.includes('bold') ? C.NOTES.bold.dmg : 1), cd: 0.3 + (i % 4) * 0.1, rest: 0, stuck: foe.includes('blot') ? C.NOTES.blot.time : 0, dodge: gold && d.dodgeUp ? d.dodgeUp : d.dodge || 0, gold, antlers: 0, gone: 0, walk: false, lunge: 0, hit: 0, trav: 0, tx: k ? 0 : F.w, ty: p.y, pace: mine.includes('gust') ? C.NOTES.gust.speed : 1 });
      });
    }
    Z.call = (k) => { if (Z.over || Z.called[k]) return false; Z.called[k] = true; Z.rally[k] = C.RALLY.time; Z.events.push({ type: 'rally', k }); return true; };
    Z.step = (dt) => step(Z, dt);
    Z.alive = (k) => Z.u.filter((a) => a.k === k && a.hp > 0);
    return Z;
  };
  function step(Z, dt) {
    if (Z.over) return;
    Z.t += dt; const sp = C.SPREADS[Z.spread].id, L = [Z.alive(0), Z.alive(1)], hurts = [], heals = [], binds = [], moves = [], loud = Z.rally.map((v) => v > 0); for (const k of [0, 1]) Z.rally[k] = Math.max(0, Z.rally[k] - dt);
    for (const k of [0, 1]) for (const a of L[k]) {
      const d = U[a.u], foes = L[1 - k]; a.walk = false; a.cd -= dt; a.rest -= dt; a.lunge = Math.max(0, a.lunge - dt * 4); a.hit = Math.max(0, a.hit - dt * 5);
      if (a.stuck > 0) { a.stuck -= dt; continue; }
      if (!foes.length) continue;
      let tg = null, bd = 1e9; for (const b of foes) { let s = Math.hypot(b.x - a.x, b.y - a.y); if (a.u === 'fox' && (b.u === 'heron' || b.u === 'moth')) s -= 2000; if (s < bd - 1e-7) { bd = s; tg = b; } }
      a.tx = tg.x; a.ty = tg.y; // (which way it looks; only the drawing reads it)
      const dist = Math.hypot(tg.x - a.x, tg.y - a.y), range = d.range * (sp === 'maze' && a.u === 'heron' ? 0.5 : 1), every = d.every * (sp === 'night' && d.fly ? 0.8 : 1) * (a.gold && a.u === 'wasp' ? 1 / 1.5 : 1);
      let dx = 0, dy = 0;
      if (dist > range) { const wade = sp === 'river' && !d.fly && !d.swim && Math.abs(a.x - F.w / 2) < F.gutter ? 0.5 : 1, go = Math.min(dist - range + 0.5, d.speed * a.pace * (loud[k] ? C.RALLY.speed : 1) * wade * dt); dx = (tg.x - a.x) / dist * go; dy = (tg.y - a.y) / dist * go * (Math.abs(tg.x - a.x) > 50 && a.u !== 'fox' ? 0.3 : 1); a.walk = true; }
      else if (a.cd <= 0) {
        a.cd = every; a.lunge = 1; const dmg = a.dmg * (1 + a.antlers * C.ANTLER.dmg) * (loud[k] ? C.RALLY.dmg : 1);
        if (d.heal) {
          const torn = L[k].filter((b) => b.hp < b.max - 0.5 && Math.hypot(b.x - a.x, b.y - a.y) < 190).sort((p, q) => p.hp / p.max - q.hp / q.max).slice(0, a.gold ? 2 : 1);
          if (torn.length) for (const b of torn) heals.push([b, d.heal]); else hurts.push([tg, dmg, a]);
        } else if (a.u === 'heron') Z.dots.push({ k, x: a.x, y: a.y, tg, dmg, gold: a.gold, from: a });
        else {
          hurts.push([tg, dmg, a]);
          if (d.ring) { const R = d.ring * (a.gold ? 1.5 : 1); for (const b of foes) if (Math.hypot(b.x - tg.x, b.y - tg.y) < R) { if (b !== tg) hurts.push([b, dmg * 0.4, a]); if (a.gold) binds.push([b, 0.4]); } Z.events.push({ type: 'ring', x: tg.x, y: tg.y, r: R }); }
          if (d.rest && a.rest <= 0) { a.rest = d.rest; let n = a.gold ? 2 : 1; for (const b of [tg].concat(foes.filter((q) => q !== tg && Math.hypot(q.x - a.x, q.y - a.y) < 150))) if (n > 0 && b.stuck <= 0) { n--; binds.push([b, C.BIND]); Z.events.push({ type: 'bind', x: b.x, y: b.y }); } }
        }
      }
      for (const M of [L[k], foes]) for (const b of M) if (b !== a && (b.k === k || !!U[b.u].fly === !!d.fly)) { const ex = a.x - b.x, ey = a.y - b.y, q = Math.hypot(ex, ey), m = a.u === 'wasp' || b.u === 'wasp' ? 22 : 36; if (q < m && q > 1e-6) { dx += ex / q * (m - q) * 3 * dt; dy += (Math.abs(ey) < 1e-9 ? 0 : ey / q) * (m - q) * 9 * dt; } }
      moves.push([a, cut(dx), cut(dy)]);
    }
    Z.dots = Z.dots.filter((p) => { const dx = p.tg.x - p.x, dy = p.tg.y - p.y, q = Math.hypot(dx, dy), go = 360 * dt; if (q <= go) { hurts.push([p.tg, p.dmg, p.from]); if (p.gold) for (const b of L[1 - p.k]) if (b !== p.tg && Math.hypot(b.x - p.tg.x, b.y - p.tg.y) < U.heron.burst) hurts.push([b, p.dmg * U.heron.share, p.from]); return false; } p.x += cut(dx / q * go); p.y += cut(dy / q * go); return true; });
    // now all of it happens
    for (const [a, dx, dy] of moves) { a.trav += Math.hypot(dx, dy); a.x = Math.max(10, Math.min(F.w - 10, a.x + dx)); a.y = Math.max(4, Math.min(F.h - 4, a.y + dy)); }
    for (const [b, n] of heals) { b.hp = Math.min(b.max, b.hp + n); Z.events.push({ type: 'heal', x: b.x, y: b.y }); }
    const kills = [];
    for (const [b, n, a] of hurts) { if (b.hp <= 0) continue; if (!b.dodge) Z.done[a.k][a.u] = (Z.done[a.k][a.u] || 0) + Math.min(n, b.hp); if (b.dodge > 0) { b.dodge--; Z.events.push({ type: 'dodge', x: b.x, y: b.y }); continue; } b.hp -= n; b.hit = 1; Z.events.push({ type: 'hit', x: b.x, y: b.y, k: b.k, u: a.u }); if (b.hp <= 0) kills.push(a); }
    if (Z.t > C.FRAY.from) for (const M of L) for (const a of M) a.hp -= a.max * C.FRAY.rate * (Z.t - C.FRAY.from) * dt;
    for (const a of kills) if (a.u === 'fox' && a.gold && a.hp > 0) a.hp = Math.min(a.max, a.hp + a.max * 0.4);
    for (const [b, n] of binds) if (b.hp > 0) b.stuck = Math.max(b.stuck, n);
    const fell = [0, 0];
    for (const k of [0, 1]) for (const a of L[k]) if (a.hp <= 0) {
      if (Z.marks[k] > 0) { Z.marks[k]--; a.hp = a.max * 0.5; a.stuck = 0; Z.events.push({ type: 'mark', x: a.x, y: a.y }); continue; }
      a.hp = 0; fell[k]++; Z.events.push({ type: 'fold', x: a.x, y: a.y, k });
    }
    for (const k of [0, 1]) if (fell[k]) for (const a of L[k]) if (a.u === 'stag' && a.hp > 0) { const n = Math.min(U.stag.antlers - a.antlers, fell[k] * (a.gold ? 2 : 1)); a.antlers += n; a.hp = Math.min(a.max, a.hp + n * C.ANTLER.hp); if (n) Z.events.push({ type: 'antler', x: a.x, y: a.y }); }
    const n0 = Z.alive(0).length, n1 = Z.alive(1).length;
    if (!n0 || !n1 || Z.t > 90) { Z.over = true; Z.win = n0 && !n1 ? 0 : n1 && !n0 ? 1 : -1; Z.events.push({ type: 'over', win: Z.win }); }
  }
  C.runFight = function (o, dt) { const Z = C.makeFight(o); while (!Z.over) { Z.step(dt || 1 / 60); Z.events.length = 0; } return Z; };

  /* ---------- a match ---------- */
  // phase: 'draft' (both sides choose, PICKS times), 'fight', 'end' (look at the seals), 'over'
  C.makeMatch = function (o) {
    const M = { seed: o.seed >>> 0, decks: o.decks.map((d) => d.slice()), start: o.spread | 0, round: 1, seals: [C.SEALS, C.SEALS], army: [[], []], folds: [{}, {}], notes: [[], []], pick: [0, 0], swaps: [C.SWAPS, C.SWAPS], hands: [[], []], phase: 'draft', fight: null, last: null, win: null, log: [], before: null };
    for (const k of [0, 1]) if (o.ups && o.ups[k] && M.decks[k].includes(o.ups[k])) M.folds[k][o.ups[k]] = true; // the starting Level Ups
    const R = [C.rng(M.seed * 2 + 1), C.rng(M.seed * 2 + 2)];
    M.spread = () => (Math.floor((M.round - 1) / 2) + M.start) % C.SPREADS.length;
    M.errata = (k) => M.seals[1 - k] - M.seals[k] >= C.BEHIND;
    const snap = () => { M.before = { army: M.army.map((a) => a.slice()), folds: M.folds.map((f) => ({ ...f })) }; };
    const owns = (k, u) => M.army[k].some((a) => a.u === u);
    function deal(k) {
      const r = R[k], size = C.HAND + (M.errata(k) ? 1 : 0), gilt = M.round >= C.GILT.from && r() < C.GILT.chance, take = (list) => list.splice(Math.floor(r() * list.length), 1)[0];
      const units = M.decks[k].map((u) => ({ type: 'unit', u, n: U[u].n })), extra = M.decks[k].filter((u) => owns(k, u) && !M.folds[k][u]).map((u) => ({ type: 'fold', u }));
      const hand = [take(units)]; if (gilt) { hand[0].gilt = true; hand[0].n *= 2; }
      if (extra.length && r() < C.FOLD.chance) hand.push(take(extra));
      if (M.round >= C.NOTE.from && r() < C.NOTE.chance) hand.push({ type: 'note', note: C.NOTE_IDS[Math.floor(r() * C.NOTE_IDS.length)] });
      while (hand.length < size && units.length) hand.push(take(units));
      while (hand.length < size && extra.length) hand.push(take(extra));
      for (let i = Math.floor(r() * C.NOTE_IDS.length); hand.length < size; i++) hand.push({ type: 'note', note: C.NOTE_IDS[i % C.NOTE_IDS.length] }); // (a squad of three does not fill four pages)
      for (let i = hand.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [hand[i], hand[j]] = [hand[j], hand[i]]; }
      M.hands[k] = hand;
    }
    M.choose = function (k, i, line) {
      const c = M.hands[k][i]; if (M.phase !== 'draft' || M.pick[k] >= C.PICKS || !c || (c.type === 'unit' && !C.LINES.includes(line))) return false;
      if (c.type === 'unit') for (let j = 0; j < c.n; j++) M.army[k].push({ u: c.u, line });
      if (c.type === 'fold') M.folds[k][c.u] = true;
      if (c.type === 'note') M.notes[k].push(c.note);
      M.pick[k]++; M.log.push({ k, round: M.round, card: c, line: c.type === 'unit' ? line : null }); M.hands[k] = [];
      if (M.pick[k] < C.PICKS) deal(k);
      if (M.pick[0] === C.PICKS && M.pick[1] === C.PICKS) { M.fight = C.makeFight({ armies: M.army, folds: M.folds, notes: M.notes, spread: M.spread() }); M.phase = 'fight'; }
      return true;
    };
    // turn your pages over for new ones, a few times a match
    M.swap = function (k) { if (M.phase !== 'draft' || M.pick[k] >= C.PICKS || M.swaps[k] < 1) return false; M.swaps[k]--; deal(k); return true; };
    M.rally = (k) => M.phase === 'fight' && M.fight.call(k);
    M.step = function (dt) {
      if (M.phase !== 'fight') return; M.fight.step(dt); if (!M.fight.over) return;
      const w = M.fight.win; M.last = { win: w, round: M.round, done: M.fight.done }; if (w >= 0) M.seals[1 - w]--; M.notes = [[], []]; M.phase = 'end';
    };
    M.next = function () {
      if (M.phase !== 'end') return false;
      const [a, b] = M.seals; if (!a || !b || M.round >= C.MAX_ROUNDS) { M.phase = 'over'; M.win = a > b ? 0 : b > a ? 1 : 2; return true; }
      M.round++; M.pick = [0, 0]; M.phase = 'draft'; snap(); deal(0); deal(1); return true;
    };
    snap(); deal(0); deal(1);
    return M;
  };

  /* ---------- bots ---------- */
  // A bot sees its own hand, its own book, and the rival's book as it was when the round began. Nothing else.
  C.makeBot = function (M, k, level, seed) {
    const r = C.rng(seed || 1);
    const turn = function () {
      const hand = M.hands[k]; if (!hand.length) return false;
      const lineOf = (c) => (c.type === 'unit' ? U[c.u].line : null), any = () => C.LINES[Math.floor(r() * 3)];
      if (level === 'easy') { const i = Math.floor(r() * hand.length); return M.choose(k, i, hand[i].type === 'unit' ? (r() < 0.5 ? lineOf(hand[i]) : any()) : null); }
      const mine = M.army[k], val = hand.map((c) => {
        const own = c.u ? mine.filter((a) => a.u === c.u).length / U[c.u].n : 0;
        if (c.type === 'fold') return own * 0.75 + 0.1;
        if (c.type === 'note') return Math.min(2, mine.length * 0.06) * (c.note === 'mark' ? 0.7 : 1);
        const front = mine.filter((a) => a.line === 'front' && a.u !== 'wasp').length; return (c.gilt ? 2 : 1) + (U[c.u].line === 'front' && front < M.round ? 0.35 : 0) - (c.u === 'moth' && own >= M.round ? 0.5 : 0) + (M.folds[k][c.u] ? 0.45 : 0);
      });
      if (M.swaps[k] > 0 && Math.max(...val) < 0.95 && r() < 0.6) { M.swap(k); return turn(); }
      let score = val.map((v) => v + r() * 0.55);
      if (level === 'hard') score = hand.map((c, i) => {
        const a = mine.slice(), f = { ...M.folds[k] }, n = M.notes[k].slice(); if (c.type === 'unit') for (let j = 0; j < c.n; j++) a.push({ u: c.u, line: lineOf(c) }); if (c.type === 'fold') f[c.u] = true; if (c.type === 'note') n.push(c.note);
        let foe = M.before.army[1 - k]; foe = foe.concat(foe.slice(0, Math.ceil(foe.length / Math.max(1, M.round - 1) * M.pick[k] / C.PICKS))); if (!foe.length) return val[i] + r() * 0.2;
        const Z = C.runFight({ armies: k ? [foe, a] : [a, foe], folds: k ? [M.before.folds[0], f] : [f, M.before.folds[1]], notes: k ? [[], n] : [n, []], spread: M.spread() }, 1 / 15);
        const left = (s) => Z.alive(s).reduce((t, q) => t + q.hp, 0) / (Z.u.filter((q) => q.k === s).reduce((t, q) => t + q.max, 0) || 1); return (left(k) - left(1 - k)) * 1.2 + val[i] + r() * 0.05;
      });
      let i = 0; score.forEach((s, j) => { if (s > score[i]) i = j; });
      return M.choose(k, i, lineOf(hand[i]));
    };
    // when it calls its Rally: easy whenever, the others when enough of its troops are in the thick of it. It sees only the field.
    let when = 0, of = null;
    turn.fight = function () {
      const Z = M.fight; if (!Z || Z.over || Z.called[k]) return false; if (of !== Z) { of = Z; when = level === 'easy' ? 4 + r() * 10 : level === 'medium' ? 0.35 + r() * 0.3 : 0.45; }
      if (level === 'easy') return Z.t > when && M.rally(k); if (Z.t < 2) return false; const L = Z.alive(k), foe = Z.alive(1 - k); if (!L.length || !foe.length) return false;
      const busy = L.filter((a) => foe.some((b) => Math.hypot(a.x - b.x, a.y - b.y) < U[a.u].range + 8)).length / L.length; return (busy >= when || Z.t > 14) && M.rally(k);
    };
    return turn;
  };
  C.randomDeck = function (seed, from, n) { const r = C.rng(seed), l = (from || C.IDS).slice(), d = []; while (d.length < (n || C.DECK)) d.push(l.splice(Math.floor(r() * l.length), 1)[0]); return d; };

  // a rival's squad: as big as yours, and always with one of the starting troops in it (so it begins with a Level Up too)
  C.rivalDeck = (seed, n) => { const d = C.randomDeck(seed, null, n); if (!d.some((u) => C.START.includes(u))) d[seed % d.length] = C.START[seed % C.START.length]; return d; };
  // both sides' starting Level Ups. Even: if one squad has no starting troop in it, neither side gets one
  C.ups = (mine, want, theirs, seed) => { const a = C.startUp(mine, want), b = C.startUp(theirs, C.START[seed % C.START.length]); return a && b ? [a, b] : [null, null]; };
  // which troop of a squad starts with a Level Up: the one you want if it is a starting troop you brought, else the first such one
  C.startUp = (deck, want) => (C.START.includes(want) && deck.includes(want) ? want : deck.find((u) => C.START.includes(u)) || null);

  /* ---------- progress ---------- */
  const num = (v, hi) => (Number.isFinite(v) ? Math.max(0, Math.min(hi, Math.floor(v))) : 0);
  C.makeProgress = function (save) {
    // (K5-Y) The first troops changed. Whoever played before keeps every troop they had then.
    const old = (() => { const k = save.get('kept', null); if (Array.isArray(k)) return k.filter((u) => U[u]); const a = save.get('pages', null), t = (i) => (Array.isArray(a) ? num(a[i], C.PAGES) : 0), was = Array.isArray(a) || save.get('deck', null) || save.get('taught', null) || save.get('level', null); return was ? C.OLD.start.concat(Object.keys(C.OLD.gives).filter((i) => t(i) >= C.PAGES).map((i) => C.OLD.gives[i])) : []; })();
    if (!Array.isArray(save.get('kept', null))) save.set('kept', old);
    const okDeck = (d, ok) => Array.isArray(d) && d.length >= C.DECK_MIN && d.length <= C.DECK && new Set(d).size === d.length && d.every((u) => ok.includes(u));
    const P = {
      pages: () => { const a = save.get('pages', []); return C.CHAPTERS.map((_, i) => num(Array.isArray(a) ? a[i] : 0, C.PAGES)); },
      open: (i) => i === 0 || (i > 0 && i < C.CHAPTERS.length && P.pages()[i - 1] >= C.PAGES),
      next: () => { const i = P.pages().findIndex((p) => p < C.PAGES); return i < 0 ? C.CHAPTERS.length - 1 : i; },
      total: () => P.pages().reduce((a, b) => a + b, 0), done: () => P.pages().filter((p) => p >= C.PAGES).length,
      units: () => C.IDS.filter((u) => C.START.includes(u) || old.includes(u) || C.CHAPTERS.some((c, i) => c.gives === u && P.pages()[i] >= C.PAGES)),
      where: (u) => C.CHAPTERS.findIndex((c) => c.gives === u) + 1,
      deck() { const d = save.get('deck', null), ok = P.units(); return okDeck(d, ok) ? d.slice() : old.length ? C.OLD.start.slice(0, C.DECK) : C.START.slice(); },
      setDeck(d) { if (!okDeck(d, P.units())) return false; save.set('deck', d.slice()); return true; },
      up: () => C.startUp(P.deck(), save.get('up', null)),
      setUp(u) { if (!C.START.includes(u)) return false; save.set('up', u); return true; },
      // write a finished match down; stop: the chapter, or null in a quick match
      finish(M, stop) {
        const out = { page: false, chapter: false, unit: null }; if (M.phase !== 'over' || M.win !== 0 || stop == null || !P.open(stop)) return out;
        const a = P.pages(); if (a[stop] >= C.PAGES) return out; a[stop]++; save.set('pages', a); out.page = true; if (a[stop] >= C.PAGES) { out.chapter = true; out.unit = C.CHAPTERS[stop].gives || null; } return out;
      },
    };
    return P;
  };
})(typeof window !== 'undefined' ? window : globalThis);
