/* What you have done so far toward each achievement (K6-A), shown on the Achievements tab. It only reads: the saves the games
   already keep, the hub's counts, and a few bests that KP.achTrack asks games to remember (ctx.progress on an achievement
   without a goal keeps the best; it never unlocks anything).
   KP.achDone.of(gameId, a) -> { n, of, unit, items: [[what, done]], lines: [text] }
     n / of = the bar, items = the parts one by one, lines = anything else worth knowing.
   A new achievement needs no entry here (it gets a bar from its goal, or not done / done), but it is nicer with one. */
(function (KP) {
  'use strict';
  // game -> achievement (without a goal of its own) -> how far it goes. Games send ctx.progress(id, value).
  const TRACK = {
    'banner-war': { 'all-flags': 100 },
    lightline: { champion: 5 },
    catabolt: { 'combo-5': 5, untouched: 3 },
    tidebound: { rich: 2000, 'full-crew': 5, collector: 3, 'io-crown': 30, loyal: 5, expert: 75 },
    dyeland: {},
    kindlewyrm: { 'melt-100': 100, 'melt-500': 500, charms: 3 },
    creasefall: { clean: 4, folds: 4, forest: 12 },
    underkeep: { rich: 1000000, all5: 3 },
    honeycut: { half: 50 },
  };
  KP.achTrack = (g, id) => (Object.prototype.hasOwnProperty.call(TRACK, g) && TRACK[g][id]) || 0;

  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), arr = (v) => (Array.isArray(v) ? v : []);
  const num = (v) => (Number.isFinite(+v) && +v > 0 ? Math.floor(+v) : 0), cap = (s) => s[0].toUpperCase() + s.slice(1);
  const lib = (n) => globalThis[n];
  const raw = (g) => obj(KP.store.data.games[g]);
  const save = (g) => ({ get: (k, f) => { const v = raw(g)[k]; return v === undefined ? f : KP.clone(v); }, set() {} }); // (looking never changes a save)
  const stat = (g) => obj(KP.store.data.stats.perGame[g]);
  const best = (g, id) => KP.achievements.progressOf(g, id);
  const sum = (o) => Object.values(obj(o)).reduce((t, v) => t + num(v), 0);
  const list = (items, lines) => ({ n: items.filter((i) => i[1]).length, of: items.length, items, lines });
  const upTo = (n, of, unit, lines) => ({ n: Math.min(num(n), of), of, unit, lines });
  const says = (...lines) => ({ lines });
  const plays = (g) => { const s = stat(g), n = num(s.plays); return 'Opened ' + n + (n === 1 ? ' time' : ' times') + (num(s.wins) ? ' · ' + num(s.wins) + (num(s.wins) === 1 ? ' win' : ' wins') : ''); };
  const mins = (ms) => { const m = Math.floor(num(ms) / 60000); return m >= 60 ? Math.floor(m / 60) + ' h ' + (m % 60) + ' min' : m + ' min'; };
  // "Easy 3 wins, Hard 0": one part for every level of bot
  const levels = (ids, wins) => ids.map((k) => [cap(k) + ': ' + num(wins(k)) + (num(wins(k)) === 1 ? ' win' : ' wins'), num(wins(k)) > 0]);

  /* ---------- the hub ---------- */
  const G = () => KP.games.list, hubTime = () => G().map((g) => [g.name, num(stat(g.id).playTimeMs)]).filter((x) => x[1] >= 60000).sort((a, b) => b[1] - a[1]).map(([n, t]) => [n + ': ' + mins(t), true]);
  const won = (a) => ({ n: Math.min(a.goal, G().filter((g) => num(stat(g.id).wins)).length), of: a.goal, items: G().map((g) => [g.name, num(stat(g.id).wins) > 0]) });
  const tally = (a) => ({ items: [{ id: 'hub', name: 'Kingdom Projects' }].concat(G()).map((g) => { const c = KP.achievements.count(g.id); return [g.name + ': ' + c.got + ' of ' + c.total, c.total > 0 && c.got === c.total, c.total]; }).filter((i) => i[2]).map((i) => [i[0], i[1]]) });
  const packs = (a) => ({ n: Math.min(a.goal, KP.shop.ownedPacks().length), of: a.goal, items: KP.PACKS.map((p) => [p.name, !!KP.shop.owns(p)]) });
  const time = (a) => ({ ...upTo(num(KP.store.data.stats.playTimeMs) / 60000, a.goal, 'min'), items: hubTime() });
  const HUB = {
    explorer: () => list(G().map((g) => [g.name, num(stat(g.id).plays) > 0])),
    bookworm: () => says('Press “? How to play” on any game.'),
    'all-rounder': won, champion: won, collector: tally, 'trophy-hall': tally,
    dedicated: time, marathon: time,
    'first-loaf': () => says(KP.shop.balance() + ' Bread to spend'), decorator: packs, curator: packs,
    regular: () => ({ items: G().filter((g) => num(stat(g.id).plays)).sort((a, b) => stat(b.id).plays - stat(a.id).plays).map((g) => [g.name + ': ' + num(stat(g.id).plays), true]) }),
    librarian: () => says('Press Play on a browser game in the Library.'),
    // K6-P
    sampler: (a) => ({ ...upTo(G().filter((g) => num(stat(g.id).plays)).length, a.goal, 'games'), items: G().map((g) => [g.name, num(stat(g.id).plays) > 0]) }),
    centurion: (a) => ({ ...upTo(KP.store.data.stats.gamesPlayed, a.goal, 'games'), items: G().filter((g) => num(stat(g.id).plays)).sort((p, q) => num(stat(q.id).plays) - num(stat(p.id).plays)).map((g) => [g.name + ': ' + num(stat(g.id).plays), true]) }),
    'ten-hours': time,
    favourite: (a) => { const l = G().map((g) => [g.name, num(stat(g.id).plays)]).filter((x) => x[1]).sort((p, q) => q[1] - p[1]); return { ...upTo(l.length ? l[0][1] : 0, a.goal, 'plays', l.length ? ['Most played: ' + l[0][0]] : []), items: l.slice(0, 5).map(([n, k]) => [n + ': ' + k, k >= a.goal]) }; },
    devoted: (a) => { const l = G().map((g) => [g.name, num(stat(g.id).playTimeMs)]).filter((x) => x[1] >= 60000).sort((p, q) => q[1] - p[1]); return { ...upTo(l.length ? l[0][1] / 60000 : 0, a.goal, 'min'), items: l.slice(0, 5).map(([n, t]) => [n + ': ' + mins(t), t >= a.goal * 60000]) }; },
    winner: (a) => wins(a), conqueror: (a) => wins(a), 'grand-champion': won,
    'hall-of-fame': tally,
    master: () => mastery(), grandmaster: () => mastery(),
    'lucky-dip': (a) => upTo(obj(KP.store.data.shop.boxes).opened, a.goal, 'boxes', [KP.shop.balance() + ' Bread to spend']), 'treasure-hunter': (a) => upTo(obj(KP.store.data.shop.boxes).opened, a.goal, 'boxes', [KP.shop.balance() + ' Bread to spend']),
    wardrobe: packs,
    'big-spender': (a) => upTo(KP.store.data.shop.spent, a.goal, 'Bread', [KP.shop.balance() + ' Bread to spend']),
    'in-the-know': () => says('Open the Updates tab, left of the Shop.'),
    'fresh-coat': () => says('Pick a theme in Settings \u203a Interface, or press Use on a pack in the Shop.'),
    'early-bird': () => says('It depends on when you play.'), weekend: () => says('It depends on when you play.'),
  };
  // (K6-P) wins in all games, most first; every achievement in a game
  const wins = (a) => { const l = G().filter((g) => num(stat(g.id).wins)).sort((p, q) => num(stat(q.id).wins) - num(stat(p.id).wins)); return { ...upTo(l.reduce((t, g) => t + num(stat(g.id).wins), 0), a.goal, 'wins'), items: l.map((g) => [g.name + ': ' + num(stat(g.id).wins), true]) }; };
  const mastery = () => ({ items: G().map((g) => { const c = KP.achievements.count(g.id); return [g.name + ': ' + c.got + ' of ' + c.total, c.total > 0 && c.got === c.total, c.total]; }).filter((i) => i[2]).sort((p, q) => q[1] - p[1] || p[0].localeCompare(q[0])).map((i) => [i[0], i[1]]), lines: ['The hub\u2019s own do not count.'] });

  /* ---------- the games ---------- */
  const bw = () => obj(raw('banner-war').progress), bwBeat = (id) => arr(bw().beaten).includes(id), bwStars = (m) => num(obj(obj(bw().best)[m.id]).stars);
  const bwMaps = (c) => list(lib('BW').MAPS.filter((m) => lib('BW').chapterOf(m) === c).map((m) => [m.name, bwBeat(m.id)]));
  const BW = {
    'first-win': () => says(plays('banner-war')),
    'three-stars': () => { const M = lib('BW').MAPS, top = Math.max(0, ...M.map(bwStars)); return { n: top, of: 3, unit: 'stars', items: M.filter(bwStars).map((m) => [m.name + ' ' + '★'.repeat(bwStars(m)), bwStars(m) >= 3]) }; },
    'all-flags': () => upTo(best('banner-war', 'all-flags'), 100, '% of the flags', ['Your best so far on one map']),
    puppet: () => says(plays('banner-war')), 'hard-win': () => says(arr(bw().beaten).length + ' battles won so far'),
    campaign: () => bwMaps(1), chapter2: () => bwMaps(2),
  };

  const cf = () => lib('CF').campClean(save('claimfield').get('camp', null)), CFL = () => lib('CF').DIFFICULTY_LIST;
  const cfWins = () => levels(CFL(), (k) => obj(raw('claimfield').wins)[k]);
  const CF = {
    'first-claim': () => ({ items: cfLand() }), realm: () => ({ ...list(cfLand()), lines: ['Only The High Keep is needed.'] }),
    manor: () => { const C = lib('CF'), c = cf(), L = C.HOMEBASE_LIST, lv = (k) => num(c.base[k]), top = (k) => C.HOMEBASE[k].costs.length; return { n: L.reduce((s, k) => s + lv(k), 0), of: L.reduce((s, k) => s + top(k), 0), unit: 'levels', items: L.map((k) => [C.HOMEBASE[k].name + ' ' + lv(k) + '/' + top(k), lv(k) >= top(k)]) }; },
    'held-raid': () => { const c = cf(); return says(num(c.raidsHeld) + ' raids held, ' + num(c.raidsLost) + ' lost'); },
    'first-skill': () => ({ items: cfSkills() }),
    capstone: () => { const C = lib('CF'), s = cf().skills, N = C.SKILLS.nodes, deep = C.SKILLS.branches.map((b) => [b.name, Math.max(0, ...s.filter((k) => N[k].branch === b.id).map((k) => N[k].tier))]); return { n: Math.max(...deep.map((d) => d[1])), of: 4, unit: 'steps in one branch', items: deep.map(([n, t]) => [n + ' ' + t + '/4', t >= 4]) }; },
    'first-win': () => ({ items: cfWins() }), impossible: () => ({ items: cfWins() }),
    'land-grab': () => ({ unit: '% of the map', lines: ['Your best in one match'] }), thief: () => says(plays('claimfield')),
    'rope-cutter': () => ({ unit: 'ropes' }),
    survivor: () => ({ unit: 'waves', items: CFL().map((k) => [k, num(obj(raw('claimfield').bestWave)[k])]).map(([k, n]) => [cap(k) + ': ' + n + (n === 1 ? ' wave' : ' waves'), n >= 10]) }),
    'second-chance': () => says(plays('claimfield')), 'rival-down': () => says('Best Survival so far: ' + Math.max(0, ...Object.values(obj(raw('claimfield').bestWave)).map(num)) + ' waves'),
  };
  const cfLand = () => { const C = lib('CF'), o = cf().owned; return C.CAMP_LIST.filter((k) => !C.CAMPAIGN.regions[k].home).map((k) => [C.CAMPAIGN.regions[k].name, o.includes(k)]); };
  const cfSkills = () => { const C = lib('CF'), s = cf().skills; return Object.keys(C.SKILLS.nodes).map((k) => [C.SKILLS.nodes[k].name, s.includes(k)]); };

  const llWins = () => { const w = obj(raw('lightline').wins), old = num(raw('lightline').levels || 1) < 2; return old ? { hard: w.normal, impossible: w.hard, easy: w.easy } : w; };
  const llAll = () => levels(lib('LL').DIFFICULTY_LIST, (k) => llWins()[k]);
  const LL = {
    'first-round': () => says('Most rounds won in one match: ' + best('lightline', 'champion')),
    champion: () => ({ ...upTo(best('lightline', 'champion'), lib('LL').WIN_ROUNDS, 'rounds in your best match'), items: llAll() }),
    crasher: () => ({ unit: 'riders' }), 'hard-champ': () => ({ items: llAll().slice(2) }), flawless: () => ({ items: llAll() }),
    'edge-walker': () => says(sum(llWins()) + ' matches won (any border)'),
  };

  const rec = (g, f) => Object.entries(obj(raw(g).rec)).filter(([k]) => f(k)).reduce((t, [, r]) => ({ w: t.w + num(obj(r).w), d: t.d + num(obj(r).d), l: t.l + num(obj(r).l) }), { w: 0, d: 0, l: 0 });
  const three = (g, f) => ['easy', 'medium', 'hard'].map((k) => [k, rec(g, (x) => f(x, k))]).map(([k, r]) => [cap(k) + ': ' + r.w + ' won, ' + r.d + ' drawn, ' + r.l + ' lost', r.w > 0]);
  const TTT = {
    'first-win': () => ({ items: three('tictactoe', (x, k) => x.endsWith('-' + k)) }), 'hold-line': () => ({ items: three('tictactoe', (x, k) => x.endsWith('-' + k)).slice(2) }),
    kingdom: () => ({ items: three('tictactoe', (x, k) => x === 'kingdom-' + k) }), 'kingdom-hard': () => ({ items: three('tictactoe', (x, k) => x === 'kingdom-' + k).slice(2) }),
    friendly: () => says(plays('tictactoe')),
  };
  const psAll = () => three('puttsoccer', (x, k) => x.startsWith(k + '-'));
  const PS = { goal: () => says(plays('puttsoccer')), 'first-win': () => ({ items: psAll() }), 'clean-sheet': () => ({ items: psAll() }), pro: () => ({ items: psAll().slice(2) }), 'ability-win': () => ({ items: three('puttsoccer', (x, k) => x.startsWith(k + '-') && x.endsWith('-ab')) }), oops: () => says(plays('puttsoccer')) };

  const bsP = () => { const p = obj(raw('brickslide').prog); return { stars: num(p.set || 1) === num(lib('BS').LEVEL_SET || 1) ? arr(p.stars).map(num) : [], endless: num(p.endlessBest) }; };
  const bsList = (from, to, need) => { const s = bsP().stars, out = []; for (let i = from; i < to; i++) out.push(['Level ' + (i + 1) + (s[i] ? ' ' + '★'.repeat(Math.min(3, s[i])) : ''), (s[i] || 0) >= need]); return out; };
  const bsN = () => lib('BS').LEVELS.length;
  const BS = {
    'first-clear': () => says(bsP().stars.filter(Boolean).length + ' levels cleared'),
    'three-stars': () => ({ n: Math.max(0, ...bsP().stars), of: 3, unit: 'stars', items: bsList(0, bsN(), 3).filter((x) => /★/.test(x[0])) }),
    'no-help': () => ({ lines: ['Levels you have cleared from 10 on (with or without helpers):'], items: bsList(9, bsN(), 1) }),
    halfway: () => { const x = bsList(0, 15, 1); return { n: x.filter((i) => i[1]).length, of: 15, unit: 'levels', items: x, lines: ['Only level 15 is needed.'] }; },
    stars: () => ({ unit: 'stars', items: bsList(0, bsN(), 3) }), master: () => list(bsList(0, bsN(), 1)),
    'endless-10': () => upTo(bsP().endless, 10, 'yards', ['Your best Endless run']), 'endless-25': () => upTo(bsP().endless, 25, 'yards', ['Your best Endless run']),
  };

  const cb = () => obj(raw('catabolt').prog), camp = () => obj(raw('catabolt').camp), cbDone = (L) => !!obj(cb().cleared)[L.id], cbStar = (L) => num(obj(cb().stars)[L.id]);
  const cbList = (d) => list(lib('CB').LEVELS.filter((L) => L.diff === d).map((L) => [L.name, cbDone(L)]));
  const CB = {
    'first-break': () => says(plays('catabolt')), 'camp-25': () => upTo(camp().best, 25, 'waves', ['Your best Campaign wave']),
    'camp-skin': () => says(Math.max(0, arr(camp().skins).length - 3) + ' looks bought, ' + num(camp().crests) + ' crests to spend'),
    'combo-5': () => upTo(best('catabolt', 'combo-5'), 5, 'in a row', ['Your best combo']), courtyard: () => ({ items: [['The Courtyard', !!obj(cb().cleared)['courtyard-1']]] }),
    untouched: () => upTo(Math.max(best('catabolt', 'untouched'), 0, ...Object.values(obj(cb().stars)).map(num)), 3, 'stars', ['Your best level']),
    'easy-done': () => cbList('easy'), 'medium-done': () => cbList('medium'), 'hard-done': () => cbList('hard'),
    'all-stars': () => { const L = lib('CB').LEVELS; return { n: L.reduce((s, x) => s + Math.min(3, cbStar(x)), 0), of: L.length * 3, unit: 'stars', items: L.map((x) => [x.name + (cbStar(x) ? ' ' + '★'.repeat(cbStar(x)) : ''), cbStar(x) >= 3]) }; },
    'endless-10': () => upTo(obj(cb().endless).wave, 10, 'waves', ['Your best Endless run']), shopper: () => says(num(cb().gems) + ' gems to spend'), 'battle-shop': () => says(num(cb().gems) + ' gems, ' + num(camp().coins) + ' Campaign coins'),
  };

  const tb = () => obj(raw('tidebound').tb), io = () => obj(raw('tidebound').io), crew = () => arr(tb().crew).map(obj), skill = (c) => Math.round(Math.max(0, ...[c.gun, c.sail, c.carp].map((v) => (Number.isFinite(v) ? v : 0))) * 100);
  const relics = () => arr(tb().relics).filter((k) => lib('TB').RELICS[k]).map((k) => [lib('TB').RELICS[k].name, true, !!lib('TB').RELICS[k].cursed]);
  const sea = () => says('Voyages finished: ' + num(tb().done));
  const TB = {
    'first-prize': sea, 'white-flag': sea, boarded: sea, mercy: sea, convoy: sea, night: sea, drowned: sea, kraken: sea, 'storm-rider': sea,
    saltjaw: () => ({ items: [['The first sea: ' + (num(tb().unlocked) > 1 ? 'beaten' : 'not beaten yet'), num(tb().unlocked) > 1]] }), voyages: () => ({ unit: 'voyages' }),
    shipwright: () => { const c = {}; for (const r of arr(tb().grid)) for (const k of arr(r)) if (lib('TB').PARTS[k]) c[k] = (c[k] || 0) + 1; return { unit: 'squares', items: Object.keys(c).map((k) => [lib('TB').PARTS[k].name + ' ×' + c[k], true]) }; },
    'full-crew': () => ({ ...upTo(Math.max(crew().length, best('tidebound', 'full-crew')), 5, 'crew'), items: crew().map((c) => [String(c.name), true]) }),
    expert: () => ({ ...upTo(Math.max(0, best('tidebound', 'expert'), ...crew().map(skill)), 75, '% skill (an Expert has 75)'), items: crew().map((c) => [c.name + ': ' + skill(c) + '%', skill(c) >= 75]) }),
    nemesis: () => { const r = arr(tb().rivals).map(obj).filter((x) => num(x.beaten)); return { n: Math.min(3, Math.max(0, ...r.map((x) => num(x.beaten)))), of: 3, unit: 'times', items: r.map((x) => { let n = 'A rival'; try { n = lib('TB').rivalName(x); } catch (e) { /* an old save */ } return [n + ': beaten ' + num(x.beaten) + '×', num(x.beaten) >= 3]; }) }; },
    loyal: () => ({ ...upTo(Math.max(0, best('tidebound', 'loyal'), ...crew().map((c) => num(c.voyages))), 5, 'voyages together'), items: crew().map((c) => [c.name + ': ' + num(c.voyages), num(c.voyages) >= 5]) }),
    relic: () => ({ items: relics(), lines: ['Voyages finished: ' + num(tb().done)] }), cursed: () => ({ n: Math.min(2, relics().filter((x) => x[2]).length), of: 2, unit: 'cursed relics', items: relics() }),
    admiral: () => list([1, 2, 3, 4, 5].map((n) => [lib('TB').seaName(n), num(tb().unlocked) > n])),
    collector: () => ({ ...upTo(Math.max(relics().length, best('tidebound', 'collector')), 3, 'relics at once'), items: relics() }),
    rich: () => upTo(Math.max(num(tb().gold), best('tidebound', 'rich')), 2000, 'gold', ['You have ' + num(tb().gold) + ' now']),
    'io-first': () => says('Open Sea runs: ' + num(io().runs)), 'io-ram': () => says('Open Sea ships sunk: ' + num(io().total)),
    'io-sink': () => ({ unit: 'ships', lines: ['Most in one run: ' + num(io().sunk)] }), 'io-crown': () => upTo(best('tidebound', 'io-crown'), 30, 'seconds at the top'),
    'io-manowar': () => { const l = num(io().level); return list(lib('TB').IO.CLASSES.map((c) => [c.name, l >= c.at])); },
  };

  const dl = () => lib('DL').makeProgress(save('dyeland')), dlWins = () => Object.keys(obj(raw('dyeland').wins)).filter((k) => num(raw('dyeland').wins[k]));
  const DL = {
    first: () => says(plays('dyeland')), hard: () => ({ items: levels(['easy', 'medium', 'hard'], (l) => Object.entries(obj(raw('dyeland').wins)).filter(([k]) => k.endsWith('-' + l)).reduce((t, [, v]) => t + num(v), 0)) }),
    tour: () => list(lib('DL').WORLDS.map((w) => [w.name, dlWins().some((k) => k.startsWith(w.id + '-'))])),
    all: () => upTo(dl().stat('bestPct'), 100, '% of the cloth', ['Your best win']), school: () => says(raw('dyeland').tried ? 'Started' : 'Not started yet'),
    road: () => { const P = dl(); return list(lib('DL').ROAD.map((r, i) => [r.name, P.beaten(i)])); },
    stars: () => { const P = dl(), R = lib('DL').ROAD; return { n: P.total(), of: R.length * 3, unit: 'stars', items: R.map((r, i) => [r.name + ' ' + lib('DL').bitCount(P.stars(i)) + '/3', P.stars(i) === 7]) }; },
    gold: () => { const P = dl(), D = lib('DL'), x = D.IDS.map((k) => [D.UNITS[k].name, P.plays(k)]).filter((y) => y[1]).sort((a, b) => b[1] - a[1]); return { n: Math.min(200, x.length ? x[0][1] : 0), of: 200, unit: 'plays of one unit', items: x.map(([n, p]) => [n + ': ' + p, p >= 200]) }; },
  };

  const kw = () => lib('KW').makeProgress(save('kindlewyrm')), kwIn = (id) => { const P = kw(), b = P.beacons() * lib('KW').BEACON.every; return list(lib('KW').AREAS.slice(0, lib('KW').AREAS.findIndex((a) => a.id === id) + 1).map((a, i) => [a.name, !i ? P.best() > 0 || b > 0 : b >= a.from])); };
  const KW = {
    beacon: () => says('Beacons lit: ' + kw().beacons()), 'melt-100': () => upTo(Math.max(kw().best(), best('kindlewyrm', 'melt-100')), 100, 'melted', ['Your best run']), 'melt-500': () => upTo(Math.max(kw().best(), best('kindlewyrm', 'melt-500')), 500, 'melted', ['Your best run']),
    long: () => ({ unit: 'lanterns', lines: ['Your longest dragon'] }), exact: () => says(plays('kindlewyrm')), charms: () => upTo(best('kindlewyrm', 'charms'), 3, 'kinds in one run'),
    nine: () => { const C = lib('KW').CHARMS, had = arr(raw('kindlewyrm').kinds); return list(Object.keys(C).map((k) => [C[k].name, had.includes(k)])); },
    areas: () => ({ ...kwIn('springs'), lines: ['Counted by the beacons you have lit'] }), stars: () => kwIn('stars'), wick: () => says(arr(raw('kindlewyrm').kinds).length + ' kinds of charm used'), daily: () => says(raw('kindlewyrm').daily ? 'You have tried one' : 'Not tried yet'),
    summit: () => list(kw().levels().map((f, i) => ['Level ' + (i + 1), !!(f & 1)])), flames: () => ({ unit: 'flames', items: kw().levels().map((f, i) => ['Level ' + (i + 1) + ' ' + ((f & 1) + (f >> 1 & 1) + (f >> 2 & 1)) + '/3', f === 7]) }),
  };

  const cr = () => lib('CRF').makeProgress(save('creasefall'));
  const crPages = () => { const C = lib('CRF'); return cr().pages().map((p, i) => [C.CHAPTERS[i].name + ' ' + p + '/' + C.PAGES, p >= C.PAGES]); };
  const CR = {
    first: () => says(plays('creasefall')), clean: () => upTo(best('creasefall', 'clean'), 4, 'seals left in your best win'), back: () => says(plays('creasefall')), folds: () => upTo(best('creasefall', 'folds'), 4, 'Level Ups in one match'),
    forest: () => upTo(best('creasefall', 'forest'), 12, 'courage'), hard: () => ({ items: crPages() }), rally: () => says(plays('creasefall')), ducks: () => ({ unit: 'Ducks' }),
    all: () => { const C = lib('CRF'), u = cr().units(); return list(C.IDS.map((k) => [C.UNITS[k].name, u.includes(k)])); }, end: () => list(crPages()), pages: () => ({ ...upTo(cr().total(), 21, 'pages'), items: crPages() }),
  };

  const ukA = () => obj(raw('underkeep').run), ukBest = () => Math.max(1, num(ukA().best), ...arr(ukA().shelf).map(num)), ukTo = (t) => () => { const S = lib('UK').SHOVELS; return list(S.slice(0, t).map((s, i) => [s[0], ukBest() > i])); };
  const ukSites = () => lib('UK').SITES.map((s, i) => [s, num(ukA().site) > i]);
  const UK = {
    merge: () => says('Drops: ' + num(ukA().drops)), iron: ukTo(6), gold: ukTo(9), crown: ukTo(15), comet: ukTo(25), root: ukTo(27), coffer: () => says('Drops: ' + num(ukA().drops)),
    site: () => ({ items: ukSites() }), heart: () => list(ukSites()), amber: () => says('Drops: ' + num(ukA().drops)), all5: () => upTo(best('underkeep', 'all5'), 3, 'coffers in one drop'), drops: () => ({ unit: 'drops' }),
    rich: () => upTo(Math.max(num(ukA().coins), best('underkeep', 'rich')), 1000000, 'coins', ['Your most so far']),
  };
  const hc = () => lib('HC').makeProgress(save('honeycut')), hcL = (f, t) => { const s = hc().levels(); return s.map((b, i) => [t(lib('HC').LEVELS[i], b), f(b)]); };
  const HC = {
    first: () => says(plays('honeycut')), ten: () => ({ unit: 'levels', items: hcL((b) => !!b, (L) => L.n + '. ' + L.name) }), all: () => list(hcL((b) => !!b, (L) => L.n + '. ' + L.name)),
    stars: () => ({ ...upTo(hc().total(), 120, 'stars'), items: hcL((b) => b === 7, (L, b) => L.n + '. ' + L.name + ' ' + lib('HC').count(b) + '/3') }),
    half: () => upTo(best('honeycut', 'half'), 50, '% with one cut', ['Your biggest piece']), one: () => says(hc().cleared() + ' levels finished'), berry: () => says('Best Endless run: ' + hc().cakes() + ' cakes (a golden berry is on every third one)'),
    'cakes-5': () => upTo(hc().cakes(), 5, 'cakes'), 'cakes-15': () => upTo(hc().cakes(), 15, 'cakes'), score: () => upTo(hc().best(), 10000, 'points', ['Your best Endless run']), close: () => says(plays('honeycut')),
  };
  const sj = () => lib('SJ').makeProgress(save('sandjar')), sjL = (a, b) => { const P = sj(); return Array.from({ length: b - a + 1 }, (_, i) => ['Level ' + (a + i), P.done(a + i)]); };
  const sjKind = (f) => { const P = sj(); return lib('SJ').LEVELS.filter(f).map((L) => ['Level ' + L.n, P.done(L.n)]); };
  const SJ = {
    first: () => says(plays('sandjar')), hard: () => ({ items: sjKind((L) => L.kind === 'hard') }), urn: () => ({ items: sjKind((L) => !!L.urn) }), wet: () => ({ items: sjKind((L) => !!L.wet) }),
    clean: () => says(sj().cleared() + ' levels finished'), oasis: () => list(sjL(1, 20)), salt: () => list(sjL(21, 40)), all: () => ({ ...upTo(sj().cleared(), 60, 'levels'), items: sjL(1, 60) }),
    rich: () => upTo(sj().data().coins, 1000, 'coins', ['In your purse now']), swift: () => says(sj().cleared() + ' levels finished'),
  };
  const bb = () => lib('BB').makeProgress(save('boltbrigade')), bbL = () => { const P = bb(); return lib('BB').LEVELS.map((L) => [L.n + '. ' + L.name, P.won(L.n)]); };
  const BBD = {
    first: () => says(plays('boltbrigade')), turn: () => says(plays('boltbrigade')), prize: () => says(plays('boltbrigade')), armour: () => says(plays('boltbrigade')),
    hundred: () => says(plays('boltbrigade')), muster: () => { const u = bb().data().up; return upTo(Math.max(...lib('BB').UP_IDS.map((k) => u[k])), 10, 'pips', ['Your highest banner']); },
    all: () => { const L = bbL().slice(0, 10); return { ...upTo(L.filter((x) => x[1]).length, 10, 'levels'), items: L }; }, lone: () => says(bb().cleared() + ' levels won'),
    ogre: () => says(plays('boltbrigade')), rack: () => says(plays('boltbrigade')), banner: () => says(plays('boltbrigade')),
    gate5: () => upTo(Math.max(0, ...Object.values(bb().data().gate)), 5, 'stacks', ['Most gatehouse stacks broken in one run']),
    causeway: () => ({ ...upTo(bb().cleared(), lib('BB').LEVELS.length, 'levels'), items: bbL() }),
  };
  const bl = () => lib('BL').makeProgress(save('bilgeblade')), blL = () => { const P = bl(); return lib('BL').LEVELS.map((L) => [L.n + '. ' + L.name, P.won(L.n)]); };
  const BLD = {
    first: () => says(plays('bilgeblade')), parry: () => says(plays('bilgeblade')), chain: () => says(plays('bilgeblade')), hatch: () => says(plays('bilgeblade')),
    gun: () => says(plays('bilgeblade')), clean: () => says(bl().cleared() + ' levels won'), quick: () => says(bl().cleared() + ' levels won'),
    all: () => ({ ...upTo(bl().cleared(), lib('BL').LEVELS.length, 'levels'), items: blL() }), cork: () => says(plays('bilgeblade')),
  };
  // (K7-U) Galaxy Ships: rounds, best scores and the ships you have flown
  const gs = () => lib('GS').makeProgress(save('galaxyships')).data(), gsR = () => gs().rounds + (gs().rounds === 1 ? ' round' : ' rounds') + ' played';
  const gsN = (k) => { const c = gs().camp; return c && Array.isArray(c[k]) ? c[k].length : 0; };
  const gsBest = () => lib('GS').DIFF_IDS.map((k) => cap(k) + ': best ' + num(gs().best[k])).join(' · ');
  const GSD = {
    first: () => says(gsR()), pop: () => says(gsR()), branch: () => says(gsR()), bloom: () => says(gsR()), comet: () => says(gsR()),
    top: () => says(gs().tops + ' rounds ended first', gsBest()), max: () => says(gsBest()), ram: () => says(gsR()),
    all: () => list(lib('GS').CLS_IDS.map((c) => [lib('GS').CLS[c].name, !!gs().flown[c]])),
    // (K8-F) the Campaign: bosses, derelicts and the Explorer Log
    boss: () => says(gsN('bosses') + ' of 4 bosses beaten'), wreck: () => says(gsN('wrecks') + ' of 12 derelicts salvaged'),
    chart: () => says(gsN('bosses') + ' of 4 bosses, ' + gsN('wrecks') + ' of 12 derelicts, ' + gsN('gates') + ' of 4 gates, ' + (((gs().camp || {}).seen || '').split('1').length - 1) + ' of 49 areas'),
  };
  // Reef Keepers: tides won, tries and pearls grabbed
  const rk = () => lib('RK').makeProgress(save('reefkeepers')), rkT = () => rk().cleared() + ' of ' + lib('RK').TIDES.length + ' tides won';
  const RKD = {
    first: () => says(rkT()), nogate: () => says(rkT()), brute: () => says(rk().data().tries + ' tides played'), puff: () => says(rk().data().tries + ' tides played'), bare: () => says(rkT()),
    pearls: () => upTo(rk().data().grabbed, 300, 'pearls'),
    all: () => list(lib('RK').TIDES.map((x) => [x.n + '. ' + x.name, rk().won(x.n)])),
  };
  // (K8-H) Moonblade: duels won, masters beaten, shuriken and weapons
  const mb = () => lib('MB').makeProgress(save('moonblade')), mbW = () => mb().cleared() + ' of ' + lib('MB').FIGHTS.length + ' duels won';
  const MBD = {
    first: () => says(mbW()), flawless: () => says(mb().data().tries + ' duels fought'), art: () => says(mb().data().tries + ' duels fought'), comeback: () => says(mb().data().tries + ' duels fought'),
    master: () => list(lib('MB').FIGHTS.filter((x) => x.master).map((x) => [x.name, mb().won(x.n)])),
    all: () => list(lib('MB').FIGHTS.map((x) => [x.n + '. ' + x.name, mb().won(x.n)])),
    stars: () => upTo(mb().data().stars, 50, 'shuriken hits'),
    armory: () => list(lib('MB').WEAPON_IDS.filter((id) => lib('MB').WEAPONS[id].price > 0).map((id) => [lib('MB').WEAPONS[id].name, mb().data().owned.includes(id)])), // (the free katana is not listed)
  };
  const DONE = { moonblade: MBD, hub: HUB, 'banner-war': BW, claimfield: CF, lightline: LL, tictactoe: TTT, puttsoccer: PS, brickslide: BS, catabolt: CB, tidebound: TB, dyeland: DL, kindlewyrm: KW, creasefall: CR, underkeep: UK, honeycut: HC, sandjar: SJ, boltbrigade: BBD, bilgeblade: BLD, galaxyships: GSD, reefkeepers: RKD };

  function of(game, a) {
    const got = KP.achievements.isUnlocked(game, a.id);
    let r = null;
    try { const f = Object.prototype.hasOwnProperty.call(DONE, game) && DONE[game][a.id]; r = f ? f(a) : null; } catch (e) { console.error('[KP] achievement ' + game + '/' + a.id, e); } // (a damaged save: the plain bar)
    r = r || {};
    const max = Math.max(1, a.goal || num(r.of) || 1);
    let n = a.goal ? KP.achievements.progressOf(game, a.id) : num(r.n);
    if (a.goal && num(r.of) === a.goal) n = Math.max(n, num(r.n));
    n = got ? max : Math.min(max, num(n));
    return { n, of: max, unit: r.unit || '', items: (r.items || []).map((i) => [String(i[0]), !!i[1]]), lines: got ? [] : r.lines || [] };
  }
  KP.achDone = { of, TRACK, DONE };
})(globalThis.KP);
