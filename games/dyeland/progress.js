/* Dye Land - the Road, unlocks, mastery and the quilt. No drawing. Nothing here makes a unit stronger: you unlock choices.
   DL.makeProgress(save) wraps the game's save ({ get, set }). */
(function (root) {
  'use strict';
  const DL = root.DL, STOPS = DL.ROAD.length;
  const clean = (d, ok) => [...new Set(Array.isArray(d) ? d : [])].filter((k) => ok.includes(k)).slice(0, DL.DECK_SIZE);
  // What a match was like, from your side.
  DL.summary = (Z) => ({ win: Z.win === 0, draw: Z.win === 2, full: Z.full && Z.win === 0, pct: Math.round(Z.share() * 100), cards: Z.stat.plays[0].length, lost: Z.stat.lost[0], popped: Z.stat.lost[1], used: Z.stat.plays[0].slice(), dyed: Z.stat.dyed });
  DL.goalText = (g) => ({ pct: 'Win with ' + g.n + '% or more', cards: 'Win with ' + g.n + ' cards or fewer', noshop: 'Win without buildings', nofly: 'Win without fliers', lost: 'Win and lose ' + g.n + ' units or fewer', pop: 'Win and pop ' + g.n + ' rival units', kinds: 'Win using all 6 of your units' }[g.k]);
  DL.goalMet = function (g, s) {
    if (!s.win) return false;
    const has = (kind) => s.used.some((k) => DL.UNITS[k].kind === kind);
    return { pct: s.pct >= g.n, cards: s.cards <= g.n, noshop: !has('shop'), nofly: !has('fly'), lost: s.lost <= g.n, pop: s.popped >= g.n, kinds: new Set(s.used).size >= DL.DECK_SIZE }[g.k];
  };
  // Three stars: win, win with 60%, and the stop's own goal. Returned as bits (1, 2, 4), so they can be won one at a time.
  DL.starBits = (stop, s) => (s.win ? 1 : 0) | (s.win && s.pct >= 60 ? 2 : 0) | (DL.goalMet(stop.goal, s) ? 4 : 0);
  const bitCount = (b) => (b & 1) + (b >> 1 & 1) + (b >> 2 & 1);
  DL.bitCount = bitCount;

  DL.makeProgress = function (save) {
    const num = (v) => (Number.isFinite(v) && v > 0 ? v : 0), obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    const P = {
      stars: (i) => num(obj(save.get('stars', {}))[DL.ROAD[i].id]) & 7,
      beaten: (i) => !!(P.stars(i) & 1),
      open: (i) => i === 0 || P.beaten(i - 1),
      next() { for (let i = 0; i < STOPS; i++) if (!P.beaten(i)) return i; return STOPS - 1; },
      total: () => DL.ROAD.reduce((s, _, i) => s + bitCount(P.stars(i)), 0),
      done: () => DL.ROAD.every((_, i) => P.beaten(i)),
      rank() { const t = P.total(); let r = DL.RANKS[0]; for (const x of DL.RANKS) if (t >= x.at) r = x; return r; },
      nextRank: () => DL.RANKS.find((x) => x.at > P.total()) || null,
      keep: () => obj(save.get('keep', {})), // what players of the first version already had
      hasUnit: (k) => DL.START.includes(k) || (P.keep().units || []).includes(k) || DL.ROAD.some((s, i) => s.unit === k && P.beaten(i)),
      units: () => DL.IDS.filter(P.hasUnit),
      unitFrom: (k) => DL.ROAD.findIndex((s) => s.unit === k),
      hasWorld: (w) => w === 0 || (P.keep().worlds || []).includes(w) || DL.ROAD.some((s, i) => s.world === w && P.open(i)),
      // decks: three slots of six
      slot: () => Math.min(2, num(save.get('slot', 0)) | 0),
      deck(n) { n = n == null ? P.slot() : n; const all = save.get('decks', []), d = clean(Array.isArray(all) ? all[n] : null, P.units()); for (const k of [...DL.START, ...P.units()]) if (d.length < DL.DECK_SIZE && !d.includes(k)) d.push(k); return d; },
      setDeck(d, n) { n = n == null ? P.slot() : n; d = clean(d, P.units()); if (d.length !== DL.DECK_SIZE) return false; const a = [0, 1, 2].map((i) => P.deck(i)); a[n] = d; save.set('decks', a); return true; },
      setSlot(n) { save.set('slot', Math.max(0, Math.min(2, n | 0))); },
      // mastery: play a unit to earn a badge. Looks only.
      plays: (k) => num(obj(save.get('plays', {}))[k]),
      badge(k) { const n = P.plays(k); return n >= 200 ? 3 : n >= 80 ? 2 : n >= 20 ? 1 : 0; },
      badgeNext: (k) => [20, 80, 200].find((n) => n > P.plays(k)) || 0,
      stat: (k) => num(obj(save.get('stats', {}))[k]),
      quilt: () => (Array.isArray(save.get('quilt')) ? save.get('quilt').filter((q) => q && typeof q.m === 'string' && DL.WORLDS[q.w]) : []),
      borders: () => DL.BORDERS.filter((b) => P.total() >= b.at),
      // Save one finished match. Returns what is new, for the results screen.
      finish(s, o) {
        const out = { bits: 0, before: 0, gained: 0, unit: null, world: -1, badges: [], rank: null, border: null }, r0 = P.rank(), b0 = P.borders().length;
        const plays = { ...obj(save.get('plays', {})) }; for (const k of s.used) { const a = P.badge(k); plays[k] = num(plays[k]) + 1; save.set('plays', { ...plays }); if (P.badge(k) > a) out.badges.push([k, P.badge(k)]); }
        const st = { ...obj(save.get('stats', {})) }, add = (k, n) => { st[k] = num(st[k]) + n; }; add('matches', 1); if (s.win) add('wins', 1); if (s.full) add('full', 1); add('dyed', s.dyed); add('popped', s.popped); add('cards', s.cards); st.streak = s.win ? num(st.streak) + 1 : 0; st.bestStreak = Math.max(num(st.bestStreak), st.streak); st.bestPct = Math.max(num(st.bestPct), s.win ? s.pct : 0); save.set('stats', st);
        if (o.stop != null) {
          const i = o.stop, had = P.stars(i), w0 = DL.WORLDS.map((_, w) => P.hasWorld(w)), u0 = DL.ROAD[i].unit && P.hasUnit(DL.ROAD[i].unit); out.bits = DL.starBits(DL.ROAD[i], s); out.before = had; out.gained = bitCount((had | out.bits) & ~had);
          if ((had | out.bits) !== had) save.set('stars', { ...obj(save.get('stars', {})), [DL.ROAD[i].id]: had | out.bits });
          if (DL.ROAD[i].unit && !u0 && P.hasUnit(DL.ROAD[i].unit)) out.unit = DL.ROAD[i].unit;
          out.world = DL.WORLDS.findIndex((_, w) => !w0[w] && P.hasWorld(w));
        }
        if (P.rank() !== r0) out.rank = P.rank().name; if (P.borders().length > b0) out.border = P.borders()[P.borders().length - 1].name;
        if (s.win) { const q = P.quilt(); q.push({ w: o.world, p: s.pct, m: o.map, ...(o.name ? { n: String(o.name) } : {}), ...(o.day ? { d: o.day } : {}), ...(o.film ? { f: o.film } : {}) }); save.set('quilt', q.slice(-24)); }
        return out;
      },
    };
    // First run: people who played before the Road existed keep the worlds they won in and the units they had picked.
    if (!save.get('keep')) {
      const wins = obj(save.get('wins', {})), old = save.get('deck');
      save.set('keep', { units: Array.isArray(old) ? DL.IDS.filter((k) => old.includes(k)) : [], worlds: DL.WORLDS.map((w, i) => i).filter((i) => Object.keys(wins).some((k) => k.startsWith(DL.WORLDS[i].id + '-') && wins[k])) });
      if (Array.isArray(old)) { const d = clean(old, P.units()); if (d.length === DL.DECK_SIZE) P.setDeck(d, 0); }
    }
    // (K5-W) The Kettle is not a starter any more: whoever played before that keeps it.
    if (!save.get('kettled')) {
      save.set('kettled', true); const k = P.keep(), units = Array.isArray(k.units) ? k.units : [];
      if (!units.includes('kettle') && (P.stat('matches') || P.total() || save.get('decks') || save.get('taught') || Object.keys(obj(save.get('plays'))).length || Object.keys(obj(save.get('wins'))).length)) save.set('keep', { ...k, units: [...units, 'kettle'] });
    }
    return P;
  };
  // The cloth as a 12 x 24 patch for the quilt: 0, 1 or . for a block.
  DL.patch = (Z) => { let m = ''; for (let r = 0; r < 24; r++) for (let c = 0; c < 12; c++) { const q = Z.tiles[r * 2 * DL.C + c * 2]; m += q.o < 0 || q.o > 1 ? '.' : q.o; /* (K7-K) a blank or eaten tile shows as no one's */ } return m; };
})(globalThis);
