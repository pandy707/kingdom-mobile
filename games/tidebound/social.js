/* Tidebound 1 - people (K4-B): rival captains who sail between your voyages and remember you, and a crew with morale,
   memories and things to say. Rules only, no DOM (the tests and the soak load it). Loaded after sim.js. */
(function (root) {
  'use strict';
  const TB = root.TB;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const pick = (R, a) => a[Math.floor(R() * a.length)];

  /* ================= data (PROVISIONAL) ================= */
  // Five rival captains, each with a home sea (the voyage number they sail in, and the ones next to it) and a nature.
  TB.RIVAL_LIST = [
    { name: 'Ines Vale', title: 'the Red Lantern', nature: 'bold', sail: '#a8322a', sea: 1 },
    { name: 'Bram Holloway', title: 'of the Gull', nature: 'cautious', sail: '#2f6f8f', sea: 1 },
    { name: 'Old Wick', title: 'the Tar', nature: 'greedy', sail: '#5c3a1e', sea: 2 },
    { name: 'Sable Morrow', title: 'the Grey', nature: 'vengeful', sail: '#55555f', sea: 2 },
    { name: 'Tamsin Rook', title: 'of the Black Kite', nature: 'honourable', sail: '#1d1d24', sea: 3 },
  ];
  // appear: the chance a pirate stop is a rival instead (a grudge makes them come looking: + grudgeBoost x grudge / 100).
  // start / perSea: their ship, tougher in later seas. season: what they do between your voyages (earn gold, buy a gun
  // or a stronger hull, mend after a beating). grudge goes -100 (a friend) .. 100 (out for revenge).
  TB.RIVAL = { appear: 0.35, grudgeBoost: 0.3, start: { hull: 66, guns: 1, dmg: 7, speed: 58 }, perSea: 0.25, maxGuns: 4,
    season: { gold: [25, 70], gunCost: 220, hullCost: 120, hullStep: 20, cool: 0.9 }, friendPass: -25 };
  // Morale 0..100: start, changes, and how much it matters (skill x (low + span x morale / 100)). Below leaveBelow at the end
  // of a voyage, a crew member may leave.
  TB.MORALE = { start: 70, win: 8, surrender: 10, captain: 15, loss: -15, wrecked: -20, hungry: -8, calm: 3, island: 3, wages: 4, storm: -4, home: 2,
    low: 0.85, span: 0.3, leaveBelow: 20 };
  TB.MORALE_WORDS = [[80, 'Cheerful'], [55, 'Content'], [35, 'Grumbling'], [0, 'Miserable']];

  /* ================= rivals ================= */
  function newRival(def, i) {
    const k = 1 + TB.RIVAL.perSea * (def.sea - 1), S = TB.RIVAL.start;
    return { i, name: def.name, title: def.title, nature: def.nature, sail: def.sail, sea: def.sea, hull: Math.round(S.hull * k), guns: S.guns, dmg: Math.round(S.dmg * k * 10) / 10, speed: S.speed,
      gold: 0, grudge: 0, met: 0, beaten: 0, beatYou: 0, spared: 0, down: 0, mem: [] };
  }
  TB.initSocial = function (st) {
    st.rivals = TB.RIVAL_LIST.map(newRival);
    for (const c of st.crew) { if (c.morale == null) c.morale = TB.MORALE.start; if (!c.mem) c.mem = []; }
  };
  const baseNew = TB.newGame;
  TB.newGame = function (seed) { const st = baseNew(seed); TB.initSocial(st); return st; };
  const baseMake = TB.makeCrew;
  TB.makeCrew = function (st, R) { const c = baseMake(st, R); c.morale = TB.MORALE.start; c.mem = []; return c; };
  // a saved game: the rivals and the crew's morale and memories come back (anything broken falls back)
  const baseClean = TB.cleanSave;
  TB.cleanSave = function (raw, seed) {
    const st = baseClean(raw, seed);
    const num = (v, lo, hi, d) => (Number.isFinite(+v) && v !== null && v !== '' ? clamp(+v, lo, hi) : d);
    const cleanMem = (m) => (Array.isArray(m) ? m.filter((x) => x && typeof x.what === 'string').slice(-8).map((x) => ({ v: Math.floor(num(x.v, 0, 1e6, 0)), what: x.what.slice(0, 20), txt: String(x.txt || '').slice(0, 80) })) : []);
    if (raw && Array.isArray(raw.crew)) for (const c of st.crew) { const r = raw.crew.find((x) => x && x.id === c.id) || {}; c.morale = num(r.morale, 0, 100, TB.MORALE.start); c.mem = cleanMem(r.mem); }
    if (raw && Array.isArray(raw.rivals)) st.rivals = st.rivals.map((rv, i) => {
      const r = raw.rivals[i]; if (!r || typeof r !== 'object') return rv;
      return Object.assign(rv, { hull: num(r.hull, 20, 2000, rv.hull), guns: Math.floor(num(r.guns, 1, TB.RIVAL.maxGuns, rv.guns)), dmg: num(r.dmg, 1, 100, rv.dmg), gold: Math.floor(num(r.gold, 0, 1e7, 0)),
        grudge: num(r.grudge, -100, 100, 0), met: Math.floor(num(r.met, 0, 1e6, 0)), beaten: Math.floor(num(r.beaten, 0, 1e6, 0)), beatYou: Math.floor(num(r.beatYou, 0, 1e6, 0)), spared: Math.floor(num(r.spared, 0, 1e6, 0)), down: Math.floor(num(r.down, 0, 9, 0)), mem: cleanMem(r.mem) });
    });
    for (const c of st.recruits) { c.morale = TB.MORALE.start; c.mem = []; }
    return st;
  };

  const lastMem = (rv) => rv.mem[rv.mem.length - 1] || null;
  const remember = (who, what, txt, v) => { who.mem.push({ v: v || 0, what, txt: txt || '' }); if (who.mem.length > 8) who.mem.shift(); };
  TB.rememberRival = remember;
  TB.grudgeWord = (g) => (g < -40 ? 'Friendly' : g < -10 ? 'Respectful' : g < 20 ? 'Wary' : g < 60 ? 'Hostile' : 'Vengeful');
  TB.rivalName = (rv) => rv.name + ' ' + rv.title;

  // Is this pirate stop a rival captain? (A rival who is still mending their ship stays home.)
  TB.rivalFor = function (st, voy, R) {
    const near = st.rivals.filter((rv) => !rv.down && Math.abs(rv.sea - voy.n) <= 1);
    if (!near.length) return null;
    const boost = Math.max(0, ...near.map((rv) => rv.grudge)) / 100 * TB.RIVAL.grudgeBoost;
    if (R() >= TB.RIVAL.appear + boost) return null;
    const w = near.map((rv) => 1 + Math.max(0, rv.grudge) / 40), total = w.reduce((a, b) => a + b, 0);
    let r = R() * total;
    for (let i = 0; i < near.length; i++) { r -= w[i]; if (r <= 0) return near[i]; }
    return near[near.length - 1];
  };
  // What they shout across the water, from what happened last time (and their nature the first time).
  const FIRST = {
    bold: 'Fresh sails on my sea? Strike your colours or go to the bottom!',
    cautious: 'I’d rather not fight you... but that hold of yours looks heavy.',
    greedy: 'Everything you carry. Hand it over and nobody gets wet.',
    vengeful: 'Nobody crosses my waters twice. You’ve crossed them once.',
    honourable: 'A fair fight, then! Run out your guns, Captain.',
  };
  TB.rivalHail = function (st, rv) {
    const m = lastMem(rv), name = 'you';
    void name;
    if (!m) return FIRST[rv.nature];
    if (m.what === 'beatYou') return 'You again? Last time you limped home with an empty hold.';
    if (m.what === 'sunk') return rv.nature === 'cautious' ? 'I swore I’d stay out of your way... but my crew wants their revenge.' : 'You sank my ship. I built a better one. Let’s see you do it twice.';
    if (m.what === 'spared') return rv.grudge < TB.RIVAL.friendPass ? 'You let me go once. Pass in peace, Captain: I remember a kindness.' : 'You let me go once. Don’t think that makes us friends.';
    if (m.what === 'plundered') return 'You stripped my ship bare. Today you pay for every nail.';
    if (m.what === 'boarded') return 'You took my ship from under my feet. I’ve got a new one, and a longer memory.';
    if (m.what === 'gotAway') return 'We never finished our last fight. Shall we?';
    return FIRST[rv.nature];
  };
  // A friendly rival offers to pass by.
  TB.rivalPeaceful = (rv) => rv.grudge < TB.RIVAL.friendPass;

  // After a fight with a rival. how: 'sunk' | 'plundered' (they surrendered, you took it all) | 'spared' (they
  // surrendered, you let them go with some of it) | 'boarded' | 'beatYou' | 'gotAway'.
  TB.rivalAfter = function (st, rv, how, v) {
    rv.met++;
    const vengeful = rv.nature === 'vengeful' ? 1.4 : 1;
    if (how === 'sunk') { rv.beaten++; rv.grudge += 35 * vengeful; rv.down = 1; rv.gold = Math.floor(rv.gold * 0.5); remember(rv, 'sunk', 'sunk by you', v); }
    else if (how === 'plundered') { rv.beaten++; rv.grudge += 25 * vengeful; rv.down = 1; rv.gold = 0; remember(rv, 'plundered', 'plundered by you', v); }
    else if (how === 'spared') { rv.beaten++; rv.spared++; rv.grudge -= rv.nature === 'honourable' ? 55 : 40; remember(rv, 'spared', 'spared by you', v); }
    else if (how === 'boarded') { rv.beaten++; rv.grudge += 40 * vengeful; rv.down = 2; rv.gold = 0; remember(rv, 'boarded', 'boarded by you', v); }
    else if (how === 'beatYou') { rv.beatYou++; rv.grudge -= 5; rv.gold += 60; remember(rv, 'beatYou', 'beat you', v); }
    else remember(rv, 'gotAway', 'met you', v);
    rv.grudge = clamp(rv.grudge, -100, 100);
  };
  // Between voyages the rivals sail too: they earn gold, buy guns or a stronger hull, mend after a beating, and
  // slowly cool down (grudges fade).
  TB.seasonStep = function (st, R) {
    const S = TB.RIVAL.season;
    for (const rv of st.rivals) {
      if (rv.down > 0) { rv.down--; continue; }
      rv.gold += Math.round(S.gold[0] + R() * (S.gold[1] - S.gold[0]));
      if (rv.guns < TB.RIVAL.maxGuns && rv.gold >= S.gunCost && R() < 0.6) { rv.gold -= S.gunCost; rv.guns++; }
      else if (rv.gold >= S.hullCost) { rv.gold -= S.hullCost; rv.hull += S.hullStep; }
      rv.grudge *= S.cool;
    }
  };
  // the enemy ship for a battle with a rival
  TB.rivalShip = function (rv) { return { hull: rv.hull, guns: rv.guns, dmg: rv.dmg, speed: rv.speed, name: TB.rivalName(rv), sail: rv.sail }; };

  /* ================= crew: morale, memories, words ================= */
  TB.moraleK = (c) => (c ? TB.MORALE.low + TB.MORALE.span * clamp(c.morale == null ? TB.MORALE.start : c.morale, 0, 100) / 100 : 1);
  TB.moraleWord = (m) => TB.MORALE_WORDS.find(([min]) => m >= min)[1];
  TB.cheer = function (st, d) { for (const c of st.crew) c.morale = clamp((c.morale == null ? TB.MORALE.start : c.morale) + d * (d < 0 && TB.has(c, 'brave') ? 0.7 : 1), 0, 100); };
  TB.crewRemember = function (st, what, txt, v, only) { for (const c of only || st.crew) { c.mem = c.mem || []; remember(c, what, txt, v); } };
  // The end of a voyage: paid wages cheer them up; a miserable crew member may leave (returns their names).
  TB.crewAtPort = function (st, R) {
    TB.cheer(st, TB.MORALE.wages);
    const gone = [];
    for (const c of st.crew.slice()) if (c.morale < TB.MORALE.leaveBelow && R() < 0.6 && st.crew.length > 1) { gone.push(c.name); TB.dismiss(st, c.id); }
    return gone;
  };

  // What the crew say. Each event has lines anyone might say, and lines only someone with a certain trait says.
  TB.LINES = {
    win: ['That’ll teach them to fly the black flag.', 'Another prize for the hold!', 'Did you see that broadside, Captain?', 'Not a bad day’s work.'],
    surrender: ['They gave up! Look at them, waving that rag.', 'Smart pirates. Shame there are so few of them.'],
    loss: ['We’ll get them next time, Captain.', 'My hands are still shaking.', 'That could have gone better...'],
    captain: ['{boss} won’t trouble these waters again!', 'They’ll sing about the day we beat {boss}.'],
    storm: ['I’ve never seen waves like that.', 'Hold on to something!', 'The sea’s angry today.'],
    hungry: ['My stomach’s eating itself, Captain.', 'When did we last eat?', 'I’d trade my boots for a biscuit.'],
    rescued: ['I owe you my life, Captain.', 'Dry planks under my feet. I could cry.'],
    rival: ['I know that flag. That’s {rival}!', 'Here comes {rival} again.'],
    boarded: ['Their deck is ours!', 'Cutlasses away, lads. She’s ours.'],
    wreck: ['Something shiny down there, Captain.', 'Careful, those timbers are rotten.'],
    calm: ['Finally, a quiet day.', 'Fish for supper!'],
  };
  TB.TRAIT_LINES = {
    brave: { win: ['Next time, let me lead the charge!'], loss: ['Let me at them, Captain. Just once more.'], storm: ['Ha! Is that all the sea has?'] },
    greedy: { win: ['Is that my share I see?', 'Gold! Real gold!'], wreck: ['Finders keepers.'] },
    seasick: { win: ['We won? Good. Now can the sea stop moving?'], storm: ['I’m going to be sick. Again.'], calm: ['Oh, blessed flat water.'] },
    clumsy: { win: ['I only dropped the ramrod twice!'], loss: ['That one might have been my fault.'] },
    hardy: { hungry: ['I’ve gone longer without. Don’t worry about me.'] },
    keen: { wreck: ['I see a chest under that beam.'], rival: ['Sails on the horizon. I know those colours.'] },
    steady: { win: ['Steady aim wins the day.'], storm: ['Just keep her head into the waves, Captain.'] },
    quick: { win: ['Loaded and fired before they blinked!'] },
  };
  // A memory brought up on a quiet day.
  const RECALL = ['Remember {m}? I still think about it.', 'Captain... {m}. Those were the days.', 'I’ll never forget {m}.'];
  TB.crewSays = function (st, event, R, fill) {
    if (!st.crew.length) return null;
    const by = st.crew.filter((c) => c.traits.some((t) => TB.TRAIT_LINES[t] && TB.TRAIT_LINES[t][event]));
    let c, line;
    if (by.length && R() < 0.6) { c = pick(R, by); const t = c.traits.find((x) => TB.TRAIT_LINES[x] && TB.TRAIT_LINES[x][event]); line = pick(R, TB.TRAIT_LINES[t][event]); }
    else if (TB.LINES[event]) { c = pick(R, st.crew); line = pick(R, TB.LINES[event]); }
    else return null;
    for (const [k, v] of Object.entries(fill || {})) line = line.split('{' + k + '}').join(v);
    return { who: c.name, text: line };
  };
  // Sometimes on a quiet stop someone remembers something that happened (a real memory, not a made-up one).
  TB.crewRecalls = function (st, R) {
    const withMem = st.crew.filter((c) => c.mem && c.mem.some((m) => m.txt));
    if (!withMem.length) return null;
    const c = pick(R, withMem), mems = c.mem.filter((m) => m.txt), m = mems[mems.length - 1 - Math.floor(R() * Math.min(3, mems.length))];
    return { who: c.name, text: pick(R, RECALL).split('{m}').join(m.txt) };
  };
  /* ================= what events mean for people (used by the game and the soak) ================= */
  // after a stop: kind = the stop; info = what happened (hungry, storm damage...)
  TB.onStop = function (st, kind, info, v) {
    const M = TB.MORALE;
    if (info && info.hungry) { TB.cheer(st, M.hungry); TB.crewRemember(st, 'hungry', '', v); }
    if (kind === 'calm') TB.cheer(st, M.calm);
    if (kind === 'island') TB.cheer(st, M.island);
    if (kind === 'storm' && info && info.hull) { TB.cheer(st, M.storm); if (info.hull >= 15) TB.crewRemember(st, 'storm', 'that storm that nearly took the mast', v); }
  };
  // after a battle. choice (only when a rival surrendered): 'spare' (they keep half the loot) or 'plunder' (the default).
  // Returns the rival's new standing (or null).
  TB.onBattleEnd = function (st, voy, b, res, choice) {
    const M = TB.MORALE, v = voy ? voy.n : 0, rv = b.rival != null ? st.rivals[b.rival] : null;
    const name = rv ? TB.rivalName(rv) : b.kind === 'boss' && voy ? voy.captain : 'a pirate sloop';
    if (res.win) {
      TB.cheer(st, res.surrender ? M.surrender : M.win);
      if (b.kind === 'boss') { TB.cheer(st, M.captain); TB.crewRemember(st, 'captain', 'the day we beat ' + name, v); }
      else if (res.boarded) TB.crewRemember(st, 'boarded', 'when we boarded ' + name, v);
      else if (rv) TB.crewRemember(st, 'rival', 'how we beat ' + name, v);
    } else if (res.sunk) TB.cheer(st, M.loss);
    for (const c of st.crew) if (c.hp < 25) { c.mem = c.mem || []; TB.crewRemember(st, 'nearDeath', 'the fight with ' + name + ', when I nearly died', v, [c]); }
    if (!rv) return null;
    let how = res.win ? (res.boarded ? 'boarded' : res.surrender ? (choice === 'spare' ? 'spared' : 'plundered') : 'sunk') : res.sunk ? 'beatYou' : 'gotAway';
    if (how === 'spared') { const back = Math.floor(res.loot / 2), goldBack = Math.floor(res.gold / 2); voy.loot = Math.max(0, voy.loot - back); st.gold = Math.max(0, st.gold - goldBack); voy.gold -= goldBack; res.loot -= back; res.gold -= goldBack; }
    TB.rivalAfter(st, rv, how, v);
    return { rival: rv, how };
  };
  // the end of a voyage: cheer or gloom, a memory of it, the rivals' season, and anyone too miserable to stay leaves
  TB.onVoyageEnd = function (st, voy, won, R) {
    if (!won) TB.cheer(st, voy && voy.over === 'home' ? TB.MORALE.home : TB.MORALE.wrecked);
    if (!won && voy && voy.over === 'wrecked') TB.crewRemember(st, 'wrecked', 'the voyage we lost the ship to the sea', voy.n);
    TB.seasonStep(st, R);
    return { gone: TB.crewAtPort(st, R) };
  };

  // the memory a crew member talks about most (for the Crew tab)
  TB.bestMemory = (c) => { const m = (c.mem || []).filter((x) => x.txt); return m.length ? m[m.length - 1].txt : ''; };
})(typeof window !== 'undefined' ? window : globalThis);
