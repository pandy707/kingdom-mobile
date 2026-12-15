/* Dye Land - the bots. They play by your rules: same vat, same hand, and they never look at yours.
   (K6-J) And like a person: a new rival unit is only noticed after a moment (react), the aim is never perfect, and
   there is a pause between plays.
   DL.makeBot(Z, team, level, seed) -> { step(dt) } */
(function (root) {
  'use strict';
  const DL = root.DL, { UNITS, BW, BH } = DL;
  // About how many rival tiles this play would dye (counting a set tile as half).
  function guess(Z, t, k, x, y, a) {
    const ca = Math.cos(a), sa = Math.sin(a); let n = 0;
    for (const q of Z.tiles) {
      if (q.o !== 1 - t) continue;
      const dx = q.x - x, dy = q.y - y, d = Math.hypot(dx, dy), al = dx * ca + dy * sa, off = Math.abs(dy * ca - dx * sa), an = Math.abs(Math.atan2(off, al));
      const hit = k === 'snail' ? al > -10 && al < 240 && off < 15 : k === 'crane' ? al > -10 && off < 18 : k === 'frog' ? al > 0 && al < 190 && off < 30 : k === 'flock' ? al > 0 && d < 190 && an < 0.5 : k === 'kettle' ? d < 56 * UNITS.kettle.m : k === 'pot' ? d < 34 * UNITS.pot.m : k === 'spider' ? d < 100 && an < 0.75 : k === 'bellows' ? d < 92 && an < 0.5 : k === 'hog' ? al > -10 && al < 230 && off < 46 : k === 'mole' ? al > 50 && al < 250 && off < 26 : k === 'otter' ? al > -10 && al < 220 && off < 10 : k === 'jelly' ? al > -10 && al < 270 && off < 14 : k === 'bees' ? d < 66 : k === 'cloud' ? al > -20 && al < 240 && off < 28 : k === 'puff' ? d < 88 : k === 'drum' ? d < 56 : k === 'turtle' ? al > -10 && al < 90 && off < 15 : k === 'ants' ? d < 70 && !Z.isSet(q) : k === 'disc' ? al > -10 && al < 160 && off < 8 : k === 'garden' ? d < 40 : k === 'zipper' ? al > -10 && al < 240 && off < 8 : k === 'moth' ? al > -10 && al < 200 && off < 14 : d < 50;
      if (hit) n += (Z.isSet(q) && k !== 'crane' && k !== 'cloud' && k !== 'mole' && k !== 'puff' && k !== 'hog' && k !== 'turtle' && k !== 'moth' ? 0.55 : 1) * (k === 'frog' || k === 'flock' || k === 'hog' || k === 'mole' || k === 'puff' ? 0.55 : 1);
    }
    return n;
  }
  // Six cards picked at random, always with a cheap one.
  DL.randomDeck = function (seed, from) { const r = DL.rng(seed * 13 + 3), a = (from || DL.IDS).slice(); for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } const d = a.slice(0, DL.DECK_SIZE); if (!d.some((k) => UNITS[k].cost <= 3)) d[0] = 'snail'; return d; };
  DL.makeBot = function (Z, t, level, seed) {
    const L = DL.LEVELS[level] || DL.LEVELS.medium, rnd = DL.rng((seed || 1) * 31 + t * 7 + 5);
    let wait = 1 + rnd(), want = null;
    const seen = new Map(), rr = DL.rng((seed || 1) * 17 + t * 3 + 11), RE = L.react || [0.3, 0.3], react = () => (RE[0] + rr() * (RE[1] - RE[0])) * DL.PACE; // (rules-seconds; its own dice, so noticing changes nothing else)
    const noticed = (e) => { if (!seen.has(e.id)) seen.set(e.id, Z.T + react()); return Z.T >= seen.get(e.id); };
    const U_ = (k) => UNITS[k], pickOne = (a) => a[rnd() * a.length | 0];
    function answer(hand) { // Hard: reply to what is on the cloth now
      const foes = Z.ents.filter((e) => e.t !== t && noticed(e)), shops = foes.filter((e) => UNITS[e.k].kind === 'shop'), walkers = foes.filter((e) => UNITS[e.k].kind === 'walk');
      if (shops.length && hand.includes('crab') && !Z.ents.some((e) => e.t === t && e.k === 'crab')) return 'crab';
      if (walkers.length > 2) { if (hand.includes('bellows')) return 'bellows'; if (hand.includes('drum')) return 'drum'; }
      return null;
    }
    function think() {
      const hand = Z.hands[t].slice(0, 4).filter((k) => UNITS[k].kind !== 'shop' || Z.workshops(t) < Z.maxShops || Z.jammed(t));
      if (!hand.length) return;
      if (L.saves && !Z.sudden && Z.clock < DL.LAST + 8 && Z.clock > DL.LAST && Z.vat[t] < 9) return;
      const reply = L.answers ? answer(hand.filter((k) => UNITS[k].cost <= Z.vat[t])) : null;
      if (!reply && !hand.includes(want)) want = L.saves ? null : pickOne(hand);
      const ks = reply ? [reply] : want ? [want] : hand.filter((k) => UNITS[k].cost <= Z.vat[t]);
      if (!ks.length || UNITS[ks[0]].cost > Z.vat[t]) return;
      // (K6-U) only tiles with room (2 back from rival dye), like you; Sharp and Hard look at more of them to find a good one
      const mine = Z.tiles.filter((q) => q.o === t && Z.room(t, q) && q.x > 14 && q.x < BW - 14 && q.y > 14 && q.y < BH - 14), foe = Z.tiles.filter((q) => q.o === 1 - t);
      if (!mine.length || !foe.length) return;
      let best = null, bs = -1;
      for (let i = 0; i < L.tries; i++) {
        const k = pickOne(ks), g = pickOne(foe); let p = UNITS[k].kind === 'toss' ? g : pickOne(mine);
        if (UNITS[k].kind !== 'toss') for (let j = 0; j < (L.answers ? 30 : 12); j++) { const m = pickOne(mine), d = (q) => Math.abs(Math.hypot(q.x - g.x, q.y - g.y) - (k === 'crane' ? 170 : k === 'kettle' ? 30 : UNITS[k].kind === 'shop' ? 56 : 50)); if (L.tries > 1 && d(m) < d(p)) p = m; }
        const a = U_(k).aim ? Z.turn(p.y, Math.atan2(g.y - p.y, g.x - p.x), t) : 0, s = L.tries > 1 ? guess(Z, t, k, p.x, p.y, a) / Math.sqrt(UNITS[k].cost) : 0;
        if (s > bs) { bs = s; best = { k, x: p.x, y: p.y, a }; }
      }
      if (best && Z.play(t, best.k, best.x, best.y, best.a + (rnd() - 0.5) * 2 * Math.max(0.06, L.slop))) { want = null; wait = Math.max(0.6, L.think[0] + rnd() * (L.think[1] - L.think[0])); }
    }
    return { level, step(dt) { if (Z.over) return; for (const e of Z.ents) if (e.t !== t) noticed(e); wait -= dt; if (wait > 0) return; wait = 0.25; think(); } };
  };
})(globalThis);
