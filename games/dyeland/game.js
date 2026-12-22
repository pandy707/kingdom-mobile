/* Dye Land - the screens: menu, Campaign Road, Deck, quilt, options, the tutorial, the match and the results.
   Rules: sim.js. Bots: bot.js. Unlocks: progress.js. Art: sprites.js.
   Everything is drawn on a 1052 x 592 pixel sheet (the tall match in the middle), then blown up with no smoothing. */
(function () {
  'use strict';
  let { W, H, OX } = window.DL.art; // (K11-V: these change when a phone is held upright)
  const slimW = (h, min) => Math.max(min, Math.round(h / Math.max(1, (+globalThis.innerHeight - 150) / +globalThis.innerWidth || 1.78))); // (how wide to draw so a page h high fits)
  const DL = window.DL, A = DL.art, { X0, Y0, KX, KY, VW, VH } = A, sx = (x) => X0 + x * KX, sy = (y) => Y0 + y * KY,  U = DL.UNITS, ID = 'dyeland', LV = ['easy', 'medium', 'hard'], DARK = '#241a2e', CREAM = '#fff3c8', GOOD = '#b8f08a', BADC = '#ff9a6a';
  const kl = (a) => KP.input.label(a, ID, true), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), BADGE = ['', '#c98a5a', '#d5dde6', '#ffd95e'], KIND = { walk: 'Walker', shop: 'Building', fly: 'Flier (safe)', toss: 'Throw (anywhere)' };
  const OPTS = [['slow', 'Slow time while aiming', true], ['area', 'Show where dye will land', true], ['hp', 'Always show health bars', false], ['info', 'Card notes when pointing', true], ['log', 'Show rival cards played', true], ['shake', 'Screen shake', true]];
  let rematch = null; // Restart (pause menu) goes straight back into the same match
  KP.on('game:exit', () => { rematch = null; });

  KP.registerGame({
    id: ID, name: 'Dye Land', kind: 'progressive',
    description: 'Two dye workshops, one giant cloth. Send out critters, aim your splashes and cover every tile.',
    howTo: {
      goal: 'Own more of the cloth when the clock runs out, or dye all of it and win at once.',
      steps: [
        'You are at the bottom. Cards cost dye from the vat on the right, which fills by itself.',
        'Cards go on tiles of your colour, at least ' + DL.PLACE.gap + ' tiles back from rival dye. Everything they do dyes the tiles it touches.',
        'Dye left alone for 6 seconds sets and shows a pattern. Set tiles take two splashes to change, but a unit that goes right over one takes it at once.',
        'Your deck has 6 units: 4 in your hand, 1 next, 1 waiting. Pick them in Deck.',
        'Cards face the rival. Placed in the far quarter of the cloth, they face back. Dragging tilts them.', 'Walkers and buildings stay until they are popped. Dyeing rival land wears out Snails, Frogs, Flocks, Hogs and Moles.', 'Throw cards (the Splash Pot) land anywhere on the cloth.', 'You can have ' + DL.MAX_WORKSHOPS + ' buildings (the units on wooden platforms) at once, even all the same. Fliers can not be hurt.',
        'Beat rivals on the Campaign Road to unlock units and worlds. The vat fills twice as fast in the last 30 seconds.',
      ],
      controls: [
        '[[place:Press on your cloth, drag to aim and let go|Press {place} on your cloth, move to aim and let go]] to play the picked card. A tile off, it snaps onto your land. You can also drag a card straight onto the cloth.', 'Right-click a card (or {info} with a card picked) to see what it does, in a match or in Deck.', 'Right-click a unit on the cloth (yours or the rival’s) to see it and what it does, bottom left.', 'The mouse wheel turns the aim of the picked card before you place it.',
        '{card1} {card2} {card3} {card4}, or a press on the card, picks one. {cancel} away from the cards takes it back.',
        '[[pad:Keys only: {curUp} {curDown} {curLeft} {curRight} move the marker, {turnL} {turnR} turn the aim, {drop} plays.|Either stick moves the cursor. {turnL} / {turnR} turn the aim and {drop} plays it, or hold {place} and move.]]', '{cardPrev} / {cardNext}: the card to the left or right.',
        'A little short on dye? Play the card anyway: it waits and goes out as soon as you can pay.',
      ],
      tips: ['The Tutorial on the menu takes about 2 minutes.', 'Each world has a rule of its own.', 'A Soap Otter sets your dye early and heals friends.', 'A Pinch Crab is the answer to buildings.', 'Crane pods go straight through set dye.'],
    },
    width: W, height: H, hideHostTitle: true, pixelated: true, subtitleBottom: '4%',
    icon: { rows: ['YYYYPPPP', 'YLYYPPLP', 'YYYPPPPP', 'YYYYYPPP', 'YYYYPPPP', 'YLYPPPPP', 'YYYYYPLP', 'YYYYPPPP'], palette: { Y: '#f5bd3d', P: '#9a5bcb', L: '#fff3c8' } },
    achievements: [
      { id: 'first', name: 'First Batch', desc: 'Win a match.' },
      { id: 'hard', name: 'Master Dyer', desc: 'Beat the Hard bot.' },
      { id: 'tour', name: 'Cloth Merchant', desc: 'Win in all six worlds.' },
      { id: 'all', name: 'Every Last Thread', desc: 'Win by dyeing 95% of the cloth.' },
      { id: 'school', name: 'Trained Hands', desc: 'Finish the tutorial.' },
      { id: 'road', name: 'End of the Road', desc: 'Beat every rival on the Campaign Road.' },
      { id: 'stars', name: 'Legend of the Loom', desc: 'Earn all 54 stars.' },
      { id: 'gold', name: 'Old Friend', desc: 'Earn a gold badge with a unit.' },
    ],
    uses: ['pause'],
    cursorStick: 'both', moveKeys: [null, null, null, null], // (K6-D: either stick moves the cursor)
    pad: { 2: 'info', 3: 'drop', 4: 'cardPrev', 5: 'cardNext', 6: 'turnL', 7: 'turnR', 8: 'info', 12: 'card2', 13: 'card4', 14: 'card1', 15: 'card3' },
    actions: [
      { id: 'place', label: 'Press, drag, let go: play a card / press a button', keys: ['Mouse0', null] },
      { id: 'cancel', label: 'Take the card back / show a card / go back', keys: ['Mouse2', 'Backspace'] },
      ...[1, 2, 3, 4].map((n) => ({ id: 'card' + n, label: 'Pick card ' + n, keys: ['Digit' + n, 'Numpad' + n] })),
      { id: 'curUp', label: 'Marker up', keys: ['ArrowUp', 'KeyW'] }, { id: 'curDown', label: 'Marker down', keys: ['ArrowDown', 'KeyS'] },
      { id: 'curLeft', label: 'Marker left', keys: ['ArrowLeft', 'KeyA'] }, { id: 'curRight', label: 'Marker right', keys: ['ArrowRight', 'KeyD'] },
      { id: 'turnL', label: 'Turn the aim left', keys: ['KeyQ', null] }, { id: 'turnR', label: 'Turn the aim right', keys: ['KeyE', null] },
      { id: 'cardPrev', label: 'The card to the left', keys: ['KeyZ', null] }, { id: 'cardNext', label: 'The card to the right', keys: ['KeyX', null] },
      { id: 'info', label: 'Show what the card does', keys: ['KeyF', null] },
      { id: 'drop', label: 'Play the card at the marker / press', keys: ['Space', 'Enter'] },
    ],
    progress(save) { const n = DL.makeProgress({ get: save.get.bind(save), set() {} }).total(); return n ? n + ' of 54 stars' : 'New game'; },

    create(ctx) {
      const inp = ctx.input, save = ctx.save, P = DL.makeProgress(save), sheet = document.createElement('canvas'); sheet.width = W; sheet.height = H; const g = sheet.getContext('2d');
      const num = (v, hi) => clamp(v | 0, 0, hi), cfg = { world: num(save.get('world', 0), 5), level: LV.includes(save.get('level')) ? save.get('level') : 'easy' }; if (!P.hasWorld(cfg.world)) cfg.world = 0;
      const opt = (k) => { const v = (save.get('opt', {}) || {})[k]; return typeof v === 'boolean' ? v : OPTS.find((o) => o[0] === k)[2]; };
      let mode = 'menu', t = 0, at = 0, page = 0, deck = P.deck(), look = deck[0], msg = '', msgT = 0, demo = null, res = null, conf = [], shake = 0;
      let tilt = 0, spy = null; // (K6-U) the wheel's turn of the next card, and the unit you right-clicked
      let Z = null, bots = [], cur = null, sel = null, drag = null, queue = null, count = 0, stop = null, tut = null, log = [], lastPlay = null, done = false, ask = 0, peek = null, patch = 0, show = null;
      const tl = () => H > W, oy = () => (tl() && !peek && (mode === 'match' || mode === 'watch') ? A.OY : 0);
      const mouse = () => ({ x: inp.mouse.x - OX, y: inp.mouse.y - oy() }), tone = (o) => ctx.audio.tone(o), tell = (s, n) => { msg = s; msgT = n || 1.4; };
      const theme = () => A.WORLDS[mode === 'road' ? page : stop != null && mode === 'result' ? DL.ROAD[stop].world : cfg.world];
      function makeDemo() { const w = mode === 'road' ? page : cfg.world, seed = 1 + (Math.random() * 1e6 | 0); demo = { w, Z: DL.makeMatch({ seed, world: w, decks: [DL.randomDeck(seed), DL.randomDeck(seed + 1)] }) }; demo.bots = [DL.makeBot(demo.Z, 0, 'hard', seed), DL.makeBot(demo.Z, 1, 'hard', seed + 3)]; for (let i = 0; i < 700; i++) stepDemo(); }
      function stepDemo() { demo.bots.forEach((b) => b.step(DL.PACE / 60)); demo.Z.step(DL.PACE / 60); demo.Z.events.length = 0; }
      function go(m, i) { mode = m; peek = null; at = i == null ? 0 : i; msgT = 0; ask = 0; Z = null; sel = drag = cur = queue = null; if (m === 'road') page = DL.ROAD[stop != null ? stop : P.next()].world; if (m === 'deck') { deck = P.deck(); look = deck[0]; } if (m !== 'result') stop = m === 'road' ? stop : null; const w = m === 'road' ? page : cfg.world; if (!demo || demo.w !== w) makeDemo(); }
      function begin(o) { // { stop } on the Road, { world, level } for a quick match
        rematch = o; stop = o.stop != null ? o.stop : null; tut = null;
        const R = stop != null ? DL.ROAD[stop] : null, world = R ? R.world : o.world, seed = 1 + (Math.random() * 1e9 | 0);
        Z = DL.makeMatch({ seed, world, decks: [P.deck(), R ? R.deck : DL.randomDeck(seed)] }); bots = [DL.makeBot(Z, 1, R ? R.level : o.level, seed)]; start(); count = 3;
      }
      function start() { mode = 'match'; peek = null; sel = drag = cur = queue = spy = null; tilt = 0; done = false; msgT = 0; shake = 0; conf = []; log = []; demo = null; count = 0; ctx.audio.play('open'); }

      /* ---------- the tutorial: a real match with no rival bot, one idea at a time ---------- */
      const played = (k) => Z.stat.plays[0].includes(k), mineOf = (k) => Z.ents.some((e) => e.t === 0 && e.k === k), hand = (a) => { Z.hands[0] = [...a, ...DL.START.filter((k) => !a.includes(k))]; };
      const CARD0 = () => A.CARD(0), top = () => Z.ents.some((e) => e.t === 0 && e.k === 'flock');
      const LESSONS = [
        { s: () => 'You are GOLD. Cover more cloth than PURPLE to win! Pick the SNAIL card.', on: () => { hand(['snail', 'spider', 'crab', 'flock']); Z.vat[0] = 5; }, ok: () => sel === 'snail' || played('snail'), at: CARD0, only: 'snail' },
        { s: () => 'Press on your gold, drag to tilt it, and let go.', on: () => { Z.vat[0] = Math.max(Z.vat[0], 5); }, ok: () => played('snail'), at: () => ({ x: sx(50), y: sy(270), w: 140 * KX, h: 120 * KY }), only: 'snail', ghost: 1 },
        { s: () => 'It dyes all it touches! Shiny tiles are fresh. Patterned ones have SET: splashes need two hits.', ok: (n) => n > 4.5 },
        { s: () => (tl() ? 'What does a card do? Tap INFO (bottom right) to watch it. Try it now.' : 'What does a card do? RIGHT-CLICK it (or press ' + kl('info') + ') to watch it. Try one now.'), on: () => { hand(['spider', 'snail', 'crab', 'flock']); Z.vat[0] = 4; }, ok: () => tut.seen && !peek, at: () => (tl() ? A.INFO() : CARD0()), only: '-' },
        { s: () => 'The SPIDER is a building: it stays put and sweeps a thread. Place it near the middle.', on: () => { Z.vat[0] = 6; }, ok: () => played('spider'), at: CARD0, only: 'spider' },
        { s: () => 'The rival built one too! Send a CRAB. It hunts rival units by itself.', on: () => { const q = Z.tiles.find((v) => v.o === 1 && v.c === 12 && v.r === 17); Z.spawn(1, 'kettle', 120, q ? q.y : 160, 1.57); const k = Z.ents[Z.ents.length - 1]; k.hp = k.mhp = 80; hand(['crab', 'snail', 'spider', 'flock']); Z.vat[0] = 6; }, tick: () => { for (const e of Z.ents) if (e.k === 'kettle' && e.t === 1) e.age = Math.min(e.age, 1); if (played('crab') && !mineOf('crab')) Z.ents.filter((e) => e.t === 1).forEach((e) => { e.hp = 0; }); }, ok: () => played('crab') && !Z.ents.some((e) => e.t === 1), at: () => (played('crab') ? null : CARD0()), only: 'crab' },
        { s: () => 'Near the FAR END, cards face BACK at you. Too little dye? It waits, then goes by itself. Put the FLOCK up top!', on: () => { for (const q of Z.tiles) if (q.o === 1 && q.r > 2 && q.r < 10) { q.o = 0; q.born = Z.T; } hand(['flock', 'snail', 'spider', 'crab']); Z.vat[0] = 2.6; }, tick: () => { if (played('flock') && !top() && !tut.up) Z.vat[0] = Math.max(Z.vat[0], 4); for (const e of Z.ents) if (e.k === 'flock' && Math.sin(e.a) > 0.5) tut.up = 1; }, ok: () => tut.up && played('flock') && tut.n > 3, at: () => ({ x: sx(6), y: sy(32), w: 228 * KX, h: 66 * KY }), only: 'flock' },
        { s: () => 'Last job: dye 95% of the cloth! That wins at once. The POT can be thrown ANYWHERE. Try it!', on: () => { for (const q of Z.tiles) if (q.o === 1 && !(q.r > 12 && q.r < 20 && q.c > 6 && q.c < 17)) { q.o = 0; q.born = Z.T - 1; } for (const q of Z.tiles) if (q.o === 1) q.born = Z.T; hand(['pot', 'snail', 'flock', 'crab']); Z.vat[0] = 10; }, tick: () => { if (Z.vat[0] < 5) Z.vat[0] += 0.02; }, ok: () => false },
      ];
      function tutorial() { save.set('tried', true); rematch = { tutorial: true }; stop = null; Z = DL.makeMatch({ seed: 5, world: 0, decks: [DL.START, DL.START] }); bots = []; start(); tut = { i: 0, n: 0 }; lesson(0); }
      function lesson(i) { tut.i = i; tut.n = 0; const L = LESSONS[i]; if (L.on) L.on(); ctx.say(L.s()); if (i) tone({ freq: 660, dur: 0.1, type: 'triangle', vol: 0.12 }); }
      function tutStep(dt) { const L = LESSONS[tut.i]; tut.n += dt; Z.clock = DL.MATCH; if (L.tick) L.tick(); if (L.ok && L.ok(tut.n) && !Z.over) lesson(tut.i + 1); }
      const tutNext = () => tut && LESSONS[tut.i].next && !Z.over, SKIP_W = { x: -264, y: 440, w: 234, h: 44 }, skipB = () => (tl() ? { x: A.LL + A.WD - 180, y: -A.OY + 43, w: 180, h: 36 } : SKIP_W);

      /* ---------- watching a match again, from the quilt ---------- */
      function watch(i) { const q = P.quilt()[i], why = q ? DL.filmWhy(q.f) : 'Not recorded'; if (why) return no(why === 'Older rules' ? 'The rules have changed since' : 'This match was not recorded'); patch = i; const was = show; go('watch'); at = 1; show = { q, fast: was && was.q === q ? was.fast : 1, stop: false, acc: 0, goal: null, scrub: false }; reel(); demo = null; ctx.audio.play('open'); }
      // (K7-E) a fresh copy of the film from the very start
      function reel() { show.r = DL.replay(show.q.f); Z = show.r.Z; Z.pace = Math.max(...show.q.f.t.map((x) => x[0])) * 60; log = []; show.end = false; }
      // (K7-E) jumping: the match is played again quickly and quietly up to the goal frame, a few milliseconds each frame, so nothing
      // freezes. Going back starts from the beginning. The rival's last cards are still kept, so the panel is right when it lands.
      function quiet() { for (const e of Z.events) if (e.k === 'play' && e.t === 1) { log.unshift({ k: e.unit, t: Z.T }); log.length = Math.min(3, log.length); } Z.events.length = 0; }
      function seekTo(v) { if (!show) return; show.goal = Math.round(clamp(v, 0, 1) * show.r.n); if (show.goal < show.r.i) reel(); }
      const SPEEDS = [1, 2, 3, 4, 5]; // (K7-E: x3 and x5 added)
      function updWatch(dt) {
        if (!show) return;
        if (show.goal != null) { const t0 = Date.now(); while (show.r.i < show.goal && Date.now() - t0 < 10) { if (!show.r.step()) { show.goal = null; break; } quiet(); } if (show.goal != null && show.r.i >= show.goal) show.goal = null; if (show.goal == null) show.end = Z.over > 1.5; return; }
        if (show.stop) return; let n = show.fast; while (n-- > 0) { show.r.step(); sounds(); } if (Z.over > 1.5) show.end = true;
      }
      const clock = (n) => Math.floor(n / 3600) + ':' + String(Math.floor(n / 60) % 60).padStart(2, '0');

      /* ---------- buttons on every screen ---------- */
      const B = (id, x, y, w, h, o) => ({ id, x, y, w, h, ...o });
      // (K11-V) held upright: the same buttons in a slim sheet. The names are the same, so press() does not know the difference.
      function buttonsTall() {
        const x = A.LL, w = A.WD, yb = H - 68, back = (id) => B(id, x, yb, w, 56), half = (w - 8) / 2, third = (w - 16) / 3;
        if (peek) return [back('shut')];
        if (mode === 'menu') { const y = 360; return [B('road', -20, 104, 400, 244), B('quick', x, y, half, 68), B('deck', x + half + 8, y, half, 68), B('quilt', x, y + 78, half, 68), B('tut', x + half + 8, y + 78, half, 68), B('opts', x, y + 156, w, 56)]; }
        if (mode === 'road') { const h = Math.floor((yb - 104) / 3); return [...[0, 1, 2].map((i) => B('stop', x, 98 + i * h, w, h - 8, { i: page * 3 + i })), B('prev', x, yb, 90, 56, { off: page === 0 }), B('back', x + 98, yb, w - 196, 56), B('nextp', x + w - 90, yb, 90, 56, { off: page === 5 })]; }
        if (mode === 'quick') return [...DL.WORLDS.map((d, i) => B('world', x + (i % 2) * (half + 8), 58 + (i / 2 | 0) * 164, half, 156, { i })), ...LV.map((l, i) => B('level', x + i * (third + 8), 552, third, 50, { l })), B('play', x, 610, w, yb - 618), back('back')];
        if (mode === 'deck') { const st = w / 6, cw = Math.floor(st) - 5; return [...[0, 1, 2].map((i) => B('slot', x + i * (third + 8), 56, third, 40, { i })), ...deck.map((k, i) => B('in', x + 3 + i * st, 106, cw, 90, { k })), ...DL.IDS.filter((k) => !deck.includes(k)).map((k, i) => B('out', x + 3 + i % 6 * st, 212 + (i / 6 | 0) * 94, cw, 86, { k })), B('peek', x + w - 132, 504, 126, 48), B('mix', x, yb, 130, 56), B('save', x + 138, yb, w - 138, 56)]; }
        if (mode === 'quilt') return [back('back'), ...P.quilt().map((q, i) => B('patch', 3 + (i % 6) * 59, 72 + (i / 6 | 0) * 109, 57, 107, { i }))];
        if (mode === 'patch') { const n = P.quilt().length, q = P.quilt()[patch], off = !q || !!DL.filmWhy(q.f); return [B('board', 32, 62, 296, 452, { off }), B('film', x + 100, 636, w - 200, yb - 644, { off }), B('older', x, 636, 92, yb - 644, { off: patch < 1 }), B('newer', x + w - 92, 636, 92, yb - 644, { off: patch >= n - 1 }), back('toquilt')]; }
        if (mode === 'watch') { const y = VH + 74, h = H - A.OY - y - 8, q = (w - 18) / 4; return [B('seek', x + 6, VH + 44, w - 12, 26), ...['hold', 'fast', 'over', 'topatch'].map((id, i) => B(id, x + i * (q + 6), y, q, h))]; }
        if (mode === 'opts') return [...OPTS.map((o, i) => B('opt', x, 66 + i * 72, w, 62, { o })), B('wipe', x, 512, w, 56), back('back')];
        if (mode === 'result') { const n = stop != null && res && res.s.win && stop < 17, lost = res && !res.s.win; return [...(n ? [B('fwd', x, yb - 72, w, 64)] : lost ? [B('deck', x, yb - 66, w, 58)] : []), B('again', x, yb, half, 56), B('leave', x + half + 8, yb, half, 56)]; }
        return [];
      }
      function buttons() {
        if (tl()) return buttonsTall();
        if (peek) return [B('shut', 60, 516, 240, 54)];
        if (mode === 'menu') return [B('road', -138, 104, 400, 244), B('quick', 272, 104, 226, 56), B('deck', 272, 168, 226, 56), B('quilt', 272, 232, 226, 52), B('tut', 272, 292, 226, 56), B('opts', 272, 356, 226, 52)];
        if (mode === 'road') return [...[0, 1, 2].map((i) => B('stop', -138, 90 + i * 146, 636, 138, { i: page * 3 + i })), B('prev', -138, 534, 120, 48, { off: page === 0 }), B('back', -8, 534, 376, 48), B('nextp', 378, 534, 120, 48, { off: page === 5 })];
        if (mode === 'quick') return [...DL.WORLDS.map((d, i) => B('world', -138 + (i % 3) * 214, 62 + (i / 3 | 0) * 168, 208, 160, { i })), ...LV.map((l, i) => B('level', -138 + i * 214, 404, 208, 46, { l })), B('play', -138, 460, 636, 64), B('back', -138, 534, 636, 48)];
        if (mode === 'deck') return [...[0, 1, 2].map((i) => B('slot', -138 + i * 120, 56, 112, 38, { i })), ...deck.map((k, i) => B('in', -138 + i * 108, 104, 100, 104, { k })), ...DL.IDS.filter((k) => !deck.includes(k)).map((k, i, all) => { const n = all.length > 12 ? 6 : 4, w = n === 6 ? 61 : 92; return B('out', -138 + i % n * w, 218 + (i / n | 0) * 102, w - 6, 96, { k }); }), /* (K7-K) six to a row once there are more than 12 */ B('peek', 244, 470, 246, 44), B('mix', -138, 534, 200, 48), B('save', 72, 534, 426, 48)];
        if (mode === 'quilt') return [B('back', -138, 534, 636, 48), ...P.quilt().map((q, i) => B('patch', -124 + (i % 6) * 59, 72 + (i / 6 | 0) * 109, 57, 107, { i }))];
        if (mode === 'patch') { const n = P.quilt().length, q = P.quilt()[patch]; return [B('board', -140, 62, 296, 452, { off: !q || !!DL.filmWhy(q.f) }), B('film', 186, 384, 312, 66, { off: !q || !!DL.filmWhy(q.f) }), B('older', 186, 462, 150, 52, { off: patch < 1 }), B('newer', 348, 462, 150, 52, { off: patch >= n - 1 }), B('toquilt', -138, 534, 636, 48)]; }
        if (mode === 'watch') return [B('seek', -258, 206, 222, 26), B('hold', -264, 340, 234, 44), B('fast', -264, 390, 234, 44), B('over', -264, 440, 234, 44), B('topatch', -264, 490, 234, 44)];
        if (mode === 'opts') return [...OPTS.map((o, i) => B('opt', -138, 62 + i * 60, 636, 52, { o })), B('wipe', -138, 440, 636, 48), B('back', -138, 534, 636, 48)];
        if (mode === 'result') { const n = stop != null && res && res.s.win && stop < 17, lost = res && !res.s.win; return [...(n ? [B('fwd', -138, 468, 636, 58)] : lost ? [B('deck', -138, 474, 636, 50)] : []), B('again', -138, 534, 312, 48), B('leave', 186, 534, 312, 48)]; }
        return [];
      }
      const hit = (m) => buttons().find((b) => m.x >= b.x && m.x < b.x + b.w && m.y >= b.y && m.y < b.y + b.h), no = (s) => { tell(s); ctx.audio.play('error'); };
      function press(b) {
        if (!b || b.off) return; const snd = (n) => ctx.audio.play(n || 'click');
        if (b.id === 'tut') return tutorial();
        if (b.id === 'shut') { closePeek(); return snd('back'); }
        if (b.id === 'peek') return openPeek(look);
        if (['road', 'quick', 'quilt', 'opts'].includes(b.id)) { snd(); go(b.id); if (b.id === 'road') at = P.next() % 3; return; }
        if (b.id === 'deck') { snd(); go('deck'); return; }
        if (b.id === 'back') { snd('back'); go('menu'); return; }
        if (b.id === 'patch') { snd(); patch = b.i; go('patch'); return; }
        if (b.id === 'older' || b.id === 'newer') { patch += b.id === 'older' ? -1 : 1; return snd(); }
        if (b.id === 'film' || b.id === 'board') return watch(patch); // (K7-E: the board picture plays it too)
        if (b.id === 'seek') { seekTo(show.r.at + 10 * 60 / Math.max(1, show.r.n)); return snd('toggle'); } // (K7-E: a key on the timeline jumps 10 seconds; the mouse is below)
        if (b.id === 'toquilt') { snd('back'); const i = patch; go('quilt', 0); at = 1 + i; return; }
        if (b.id === 'topatch') { snd('back'); show = null; go('patch'); return; }
        if (b.id === 'hold') { if (show.end) return watch(patch); show.stop = !show.stop; return snd('toggle'); }
        if (b.id === 'fast') { show.fast = SPEEDS[(SPEEDS.indexOf(show.fast) + 1) % SPEEDS.length]; return snd('toggle'); }
        if (b.id === 'over') return watch(patch);
        if (b.id === 'prev' || b.id === 'nextp') { page += b.id === 'prev' ? -1 : 1; snd(); makeDemo(); return; }
        if (b.id === 'stop') { if (!P.open(b.i)) return no('Beat the rival before'); begin({ stop: b.i }); return; }
        if (b.id === 'world') { if (!P.hasWorld(b.i)) return no('Reach it on the Road'); cfg.world = b.i; save.set('world', b.i); snd(); makeDemo(); return; }
        if (b.id === 'level') { cfg.level = b.l; save.set('level', b.l); return snd(); }
        if (b.id === 'play') return begin({ world: cfg.world, level: cfg.level });
        if (b.id === 'slot') { if (deck.length < DL.DECK_SIZE) return no('Finish this deck first'); P.setSlot(b.i); deck = P.deck(); return snd(); }
        if (b.id === 'in') { look = b.k; deck.splice(deck.indexOf(b.k), 1); return snd(); }
        if (b.id === 'out') { look = b.k; if (!P.hasUnit(b.k)) return no('Beat ' + DL.ROAD[P.unitFrom(b.k)].name); if (deck.length >= DL.DECK_SIZE) return no('Take one out first'); deck.push(b.k); if (deck.length === DL.DECK_SIZE) P.setDeck(deck); return snd(); }
        if (b.id === 'mix') { deck = DL.randomDeck(1 + (Math.random() * 1e6 | 0), P.units()); P.setDeck(deck); deck = P.deck(); return snd(); }
        if (b.id === 'save') { if (deck.length < DL.DECK_SIZE) return no('Pick ' + (DL.DECK_SIZE - deck.length) + ' more'); P.setDeck(deck); snd('back'); go('menu', 2); return; }
        if (b.id === 'opt') { save.set('opt', { ...(save.get('opt', {}) || {}), [b.o[0]]: !opt(b.o[0]) }); return snd('toggle'); }
        if (b.id === 'wipe') { if (!ask) { ask = 1; return no('Press again to start over'); } for (const [k, v] of [['stars', {}], ['plays', {}], ['stats', {}], ['quilt', []], ['decks', []], ['slot', 0], ['keep', { units: [], worlds: [] }], ['wins', {}]]) save.set(k, v); cfg.world = 0; save.set('world', 0); snd('back'); go('opts'); tell('Dye Land starts over'); return; }
        if (b.id === 'fwd') return begin({ stop: stop + 1 });
        if (b.id === 'again') return rematch && rematch.tutorial ? tutorial() : begin(rematch || { world: cfg.world, level: cfg.level });
        if (b.id === 'leave') { snd('back'); const s = stop; rematch = null; go(s != null ? 'road' : rematch === null && res && res.tut ? 'menu' : 'quick'); }
      }
      // A look at what a card does: a tiny match of its own, over and over
      function openPeek(k) { if (!k) return; ctx.audio.play('open'); drag = null; peek = { k, t: 0, was: at }; at = 0; if (tut) tut.seen = 1; loopPeek(); }
      function closePeek() { if (!peek) return; at = peek.was; peek = null; inp.mouse.dx = inp.mouse.dy = 0; }
      function loopPeek() {
        const w = mode === 'match' ? Z.w : cfg.world, M = DL.makeMatch({ seed: 3, world: w }), k = peek.k, u = U[k]; peek.Z = M; peek.t = 0; M.ents = [];
        for (const q of M.tiles) { q.o = q.o < 0 ? -1 : q.r > 27 ? 0 : 1; q.born = -1; } if (k === 'otter') { for (const q of M.tiles) if (q.o === 0) q.born = M.T; M.spawn(0, 'kettle', 150, 330, 0); M.ents[0].hp = 50; }
        if (k === 'crab') M.spawn(1, 'kettle', 120, 215, 1.57); if (k === 'bellows' || k === 'drum' || k === 'disc') { M.spawn(1, 'snail', 112, 222, 1.57); M.spawn(1, 'crab', 150, 205, 1.57); } if (k === 'zipper') M.spawn(1, 'snail', 120, 150, 1.57); const y = u.kind === 'toss' ? 225 : u.kind === 'shop' || k === 'bees' || k === 'puff' || k === 'drum' || k === 'turtle' ? 268 : 320; M.spawn(0, k, 120, y, -Math.PI / 2 + (k === 'snail' ? 0.35 : 0));
      }
      function updPeek(dt) { peek.t += dt; peek.Z.step(dt * DL.PACE); peek.Z.events.length = 0; peek.Z.clock = 99; peek.Z.vat[0] = 0; if (peek.t > (U[peek.k].kind === 'toss' ? 2.4 : 6.5)) loopPeek(); }
      // Arrow keys jump to the nearest button that way
      function jump(dx, dy) { const L = buttons(), o = L[at] || L[0]; if (!o) return; const ox = o.x + o.w / 2, oy = o.y + o.h / 2; let best = -1, bd = 1e9; L.forEach((b, i) => { const x = b.x + b.w / 2 - ox, y = b.y + b.h / 2 - oy, along = x * dx + y * dy, off = Math.abs(x * dy - y * dx); if (along > 4 && along + off * 2 < bd) { bd = along + off * 2; best = i; } }); if (best >= 0) { at = best; if (L[at].k) look = L[at].k; ctx.audio.play('hover'); } }
      function updMenu(dt) {
        msgT -= dt; if (msgT < -1) ask = 0; if (res) res.t += dt; if (mode === 'watch') updWatch(dt); else if (!demo) makeDemo(); if (mode === 'watch') { /* the match is the show */ } else if (mode !== 'result') { stepDemo(); if (demo.Z.over > 4) makeDemo(); } else confetti(dt);
        if (peek) { updPeek(dt); if (inp.wasPressed('place') || inp.wasPressed('cancel') || inp.wasPressed('info') || inp.wasPressed('drop')) closePeek(); return; }
        if (mode === 'deck' && inp.wasPressed('info')) return openPeek(look);
        if (inp.wasPressed('cancel')) { const h = hit(mouse()); if (h && h.k) { look = h.k; return openPeek(h.k); } }
        const m = mouse(); if (inp.mouse.dx || inp.mouse.dy) { const h = hit(m); if (h) { at = buttons().findIndex((b) => b.x === h.x && b.y === h.y); if (h.k) look = h.k; } }
        if (show && show.scrub) { if (inp.isDown('place')) { { const q = buttons()[0]; seekTo((m.x - q.x) / q.w); } return; } show.scrub = false; } // (K7-E: dragging the timeline)
        if (inp.wasPressed('place')) { const h = hit(m); if (h && h.id === 'seek') { show.scrub = true; seekTo((m.x - h.x) / h.w); ctx.audio.play('toggle'); return; } press(h); return; } // (K7-E: a click on the timeline jumps right there)
        for (const [a, x, y] of [['curUp', 0, -1], ['curDown', 0, 1], ['curLeft', -1, 0], ['curRight', 1, 0]]) if (inp.wasPressed(a)) jump(x, y);
        if (inp.wasPressed('drop')) press(buttons()[at] || buttons()[0]); else if (inp.wasPressed('cancel') && mode !== 'menu') press(buttons().find((b) => b.id === 'back' || b.id === 'save' || b.id === 'leave' || b.id === 'toquilt' || b.id === 'topatch'));
      }

      /* ---------- playing ---------- */
      const pick = (i) => { const k = Z.hands[0][i]; if (sel === k) { sel = null; drag = null; } else { sel = k; tilt = 0; if (cur) cur.a = null; ctx.audio.play('click'); } };
      // (K6-U) the unit under the pointer on the cloth (fliers and buildings too), or null
      const unitAt = (m) => { const x = tcx(m), y = tcy(m); let b = null, bd = 16 * 16; for (const e of Z.ents) { const d = (e.x - x) ** 2 + (e.y - 8 - y) ** 2; if (d < bd) { bd = d; b = e; } } return b; };
      const cardAt = (m) => { if (tl()) { for (let i = 0; i < 4; i++) { const b = A.CARD(i); if (m.x >= b.x - 2 && m.x < b.x + b.w + 3 && m.y >= b.y - 8 && m.y < b.y + b.h + 8) return i; } return -1; } for (let i = 0; i < 4; i++) { const b = A.CARD(i); if (m.x >= b.x - 14 && m.x < b.x + b.w + 2 && m.y >= b.y - 2 && m.y < b.y + b.h + 2) return i; } return -1; };
      const tcx = (m) => (m.x - X0) / KX, tcy = (m) => (m.y - Y0) / KY; // from the screen to the rules' own cloth
      const onCloth = (m) => m.x >= X0 - 40 && m.x < X0 + VW + 40 && (!tl() || (m.y > Y0 - 30 && m.y < Y0 + VH + 12)); // a little past the edge still counts: it snaps
      function aimOf() { // what would be played right now: always on the closest tile of yours, facing up or down by half
        if (!sel) return null; const m = mouse(), near = onCloth(m), TL = 'tilt', at2 = (x, y, a) => { const q = Z.snap(0, x, y, sel); if (!q) return null; if (a === TL) a = tilt ? Z.facing(q.y) + tilt : NaN; return { k: sel, x: q.x, y: q.y, a: Z.turn(q.y, U[sel].aim ? a : NaN) }; }; // (K6-U) TL: turned by the wheel
        if (drag && drag.card) return near ? at2(tcx(m), tcy(m), TL) : null;
        if (drag) { const dx = tcx(m) - drag.x, dy = tcy(m) - drag.y; return at2(drag.x, drag.y, Math.hypot(dx, dy) > 9 ? Math.atan2(dy, dx) : TL); }
        if (cur) return at2(cur.x, cur.y, cur.a == null ? NaN : cur.a);
        return near && inp.mouse.inside ? at2(tcx(m), tcy(m), TL) : null;
      }
      const short = (a) => Z.why(0, a.k, a.x, a.y) === 'Not enough dye';
      function tryPlay(a) {
        if (tut && LESSONS[tut.i].only && a.k !== LESSONS[tut.i].only) return no(U[LESSONS[tut.i].only] ? 'Try the ' + U[LESSONS[tut.i].only].name.split(' ').pop() + ' first' : tl() ? 'Tap INFO first' : 'Right-click a card first');
        if (tut && LESSONS[tut.i].only === 'flock' && a.y > 115) return no('Up in the glowing part');
        if (tut && LESSONS[tut.i].next) return no('Read on first');
        // the card waits in line when dye is all it lacks (place and workshop room are checked as if it were paid for)
        if (short(a)) { const v = Z.vat[0]; Z.vat[0] = 10; const why = Z.why(0, a.k, a.x, a.y); Z.vat[0] = v; if (why) return no(why); queue = a; sel = drag = null; tell('Waiting for dye', 1); ctx.audio.play('toggle'); return; }
        const why = Z.why(0, a.k, a.x, a.y); if (why) return no(why);
        Z.play(0, a.k, a.x, a.y, a.a); lastPlay = a.k; sel = drag = null; if (queue && queue.k === a.k) queue = null;
      }
      function sounds() {
        for (const e of Z.events) {
          const p = e.t === 1 ? 0.75 : 1;
          if (e.k === 'play') { tone({ freq: 330 * p, slide: 180, dur: 0.12, type: 'triangle', vol: 0.13 }); if (e.t === 1) { log.unshift({ k: e.unit, t: Z.T }); log.length = Math.min(3, log.length); } }
          else if (e.k === 'splash') tone({ freq: 240 * p, slide: -120, dur: 0.1, type: 'sine', vol: 0.06 });
          else if (e.k === 'puff') ctx.audio.noise({ dur: 0.18, vol: 0.07, filter: 900 });
          else if (e.k === 'pinch') tone({ freq: 520, dur: 0.04, type: 'square', vol: 0.05 });
          else if (e.k === 'pins') tone({ freq: 900 * p, slide: -300, dur: 0.07, type: 'square', vol: 0.04 });
          else if (e.k === 'drum') { tone({ freq: 90 * p, slide: -40, dur: 0.25, type: 'sine', vol: 0.2 }); bump(0.06); }
          else if (e.k === 'tide') { tell('The tide! Dye is wet again'); ctx.say('[Wave: all dye is unset]'); ctx.audio.noise({ dur: 0.9, vol: 0.1, filter: 700 }); }
          else if (e.k === 'boil') { tone({ freq: 900 * p, slide: 500, dur: 0.16, type: 'sine', vol: 0.06 }); ctx.audio.noise({ dur: 0.4, vol: 0.11, filter: 1200 }); tone({ freq: 150 * p, slide: -60, dur: 0.22, type: 'sine', vol: 0.14 }); bump(0.06); }
          else if (e.k === 'swing') tone({ freq: 260 * p, slide: 220, dur: 0.22, type: 'sine', vol: 0.06 });
          else if (e.k === 'crash') { ctx.audio.noise({ dur: 0.25, vol: 0.14, filter: 2400 }); tone({ freq: 200 * p, slide: -120, dur: 0.2, type: 'triangle', vol: 0.16 }); bump(0.1); }
          else if (e.k === 'pop') { ctx.audio.play('hit'); bump(0.12); }
          else if (e.k === 'last') { { const n = Math.round(DL.LAST / DL.PACE); tell('Last ' + n + ' seconds!', 2.4); ctx.say('[Bell: last ' + n + ' seconds, double dye]'); } tone({ freq: 660, dur: 0.3, type: 'triangle', vol: 0.15 }); }
          else if (e.k === 'sudden') { tell('A tie! ' + Math.round(DL.SUDDEN / DL.PACE) + ' more seconds', 2.4); ctx.say('[Bell: sudden death]'); }
        }
        Z.events.length = 0;
      }
      const bump = (n) => { if (!ctx.reduceMotion && opt('shake')) shake = n; };
      function confetti(dt) { if (!conf.length) return; for (const c of conf) { c.x += c.vx * dt; c.y += c.vy * dt; c.a += dt * 7; if (c.y > H) { c.y = -8; c.x = Math.random() * W; } } }
      function updMatch(dt) {
        if (peek) { updPeek(dt); if (inp.wasPressed('place') || inp.wasPressed('cancel') || inp.wasPressed('info') || inp.wasPressed('drop')) closePeek(); return; } // the match waits
        msgT -= dt; shake -= dt;
        if (count > 0) { const b = Math.ceil(count); count -= dt; if (inp.wasPressed('place') || inp.wasPressed('drop')) count = 0; if (Math.ceil(count) !== b) tone({ freq: count > 0 ? 440 : 660, dur: 0.12, type: 'triangle', vol: 0.13 }); return; }
        if (!Z.over) {
          for (let i = 0; i < 4; i++) if (inp.wasPressed('card' + (i + 1))) pick(i);
          { const st = (inp.wasPressed('cardNext') ? 1 : 0) - (inp.wasPressed('cardPrev') ? 1 : 0); if (st && !drag) { const H = Z.hands[0], n = H.length, i = sel ? H.indexOf(sel) : st > 0 ? -1 : n; pick((i + st + n) % n); } }
          if (inp.wasPressed('cancel')) { const i = cardAt(mouse()); if (i >= 0 && inp.mouse.inside) return openPeek(Z.hands[0][i]); const e = !tut && inp.mouse.inside && onCloth(mouse()) ? unitAt(mouse()) : null; if (e) { spy = spy === e ? null : e; ctx.audio.play('click'); } else { spy = null; sel = drag = queue = null; } } // (K6-U) right-click a unit: what it is, bottom left
          if (inp.wasPressed('info')) { const i = cardAt(mouse()), k = i >= 0 ? Z.hands[0][i] : sel || Z.hands[0][0]; return openPeek(k); }
          const m = mouse();
          if (inp.mouse.dx || inp.mouse.dy) { if (!drag) cur = null; }
          if (inp.wasPressed('place')) {
            cur = null; const i = cardAt(m);
            const SKIP = skipB(); if (tl() && !(tut && LESSONS[tut.i].only && LESSONS[tut.i].only !== '-')) { const I = A.INFO(); if (m.x >= I.x && m.x < I.x + I.w && m.y >= I.y && m.y < I.y + I.h) return openPeek(sel || Z.hands[0][0]); }
            if (tut && m.x >= SKIP.x && m.x < SKIP.x + SKIP.w && m.y >= SKIP.y && m.y < SKIP.y + SKIP.h) { finishTut(false); return; }
            if (i >= 0) { const k = Z.hands[0][i], was = sel === k; pick(i); sel = k; drag = { card: true, was }; } else if (tutNext()) { lesson(tut.i + 1); } else if (onCloth(m)) { if (sel) drag = { x: tcx(m), y: tcy(m) }; else if (m.x >= X0 && m.x < X0 + VW) tell('Pick a card first'); }
          }
          const tap = (a, b) => (inp.wasPressed(b) ? 1 : 0) - (inp.wasPressed(a) ? 1 : 0); // a tap is one tile, holding glides
          const mx = inp.axis('curLeft', 'curRight') * 170 * dt + tap('curLeft', 'curRight') * 10, my = inp.axis('curUp', 'curDown') * 170 * dt + tap('curUp', 'curDown') * 10;
          if (my && cur && !drag) { const half = Z.facing(cur.y); if (Z.facing(clamp(cur.y + my, 5, DL.BH - 5)) !== half) cur.a = null; }
          if ((mx || my) && !drag) { if (!cur) cur = { x: 120, y: 380, a: null }; cur.x = clamp(cur.x + mx, 5, DL.BW - 5); cur.y = clamp(cur.y + my, 5, DL.BH - 5); }
          const tn = inp.axis('turnL', 'turnR') * 2.4 * dt + tap('turnL', 'turnR') * 0.12; if (tn && !drag) { if (!cur) cur = onCloth(m) ? { x: tcx(m), y: tcy(m), a: null } : { x: 120, y: 380, a: null }; cur.a = (cur.a == null ? Z.facing(cur.y) : cur.a) + tn; cur.a = Z.turn(cur.y, cur.a); }
          // (K6-U) the mouse wheel turns the aim of the picked card, before or while you place it
          if (inp.mouse.wheel && inp.mouse.inside && sel && U[sel].aim) { const s = (inp.mouse.wheel > 0 ? 1 : -1) * DL.WHEEL; if (cur && !drag) cur.a = Z.turn(cur.y, (cur.a == null ? Z.facing(cur.y) : cur.a) + s); else tilt = clamp(tilt + s, -DL.TILT, DL.TILT); tone({ freq: 700 + tilt * 120, dur: 0.03, type: 'square', vol: 0.03 }); }
          if (inp.wasPressed('drop')) { if (tutNext()) lesson(tut.i + 1); else if (sel) { const a = aimOf() || (cur = { x: 120, y: 380, a: null }, aimOf()); if (a) tryPlay(a); } }
          if (drag && !inp.isDown('place')) { const a = aimOf(), d = drag; drag = null; if (d.card) { if (onCloth(m) && a) tryPlay(a); else if (d.was) sel = null; } else if (a) tryPlay(a); }
        }
        // time runs slower while you aim with the mouse
        const sdt = drag && !drag.card && !Z.over && opt('slow') ? dt * DL.PACE * 0.45 : dt * DL.PACE; // (K5-Y: DL.PACE slows everything alike: units, vats, clock and bots)
        if (!Z.over) { if (tut) tutStep(sdt); for (const b of bots) b.step(sdt); }
        Z.step(sdt); if (tut) Z.vat[1] = 0;
        if (queue && !Z.over) { const why = Z.why(0, queue.k, queue.x, queue.y); if (!why) { const q = queue; queue = null; Z.play(0, q.k, q.x, q.y, q.a); lastPlay = q.k; if (sel === q.k) sel = null; } else if (why !== 'Not enough dye') { queue = null; tell(why); } }
        sounds(); if (spy && !Z.ents.includes(spy)) spy = null; // (it popped, wore out or flew off)
        if (Z.over) { sel = drag = queue = null; if (Z.win === 0 && !ctx.reduceMotion && ctx.quality !== 'low' && conf.length < 160) for (let i = 0; i < 4; i++) conf.push({ x: Math.random() * W, y: -8, vx: (Math.random() - 0.5) * 60, vy: 90 + Math.random() * 120, a: Math.random() * 6, c: A.WORLDS[Z.w].t[0][i % 3] }); confetti(dt); if (!done && Z.over > (Z.full ? 2.9 : 1.3)) { if (tut) finishTut(true); else result(); } }
      }
      function finishTut(won) { const first = !save.get('taught'); save.set('taught', true); rematch = null; if (won) { ctx.achieve('school'); ctx.audio.play('win'); } tut = null; go('menu', 0); if (won || first) tell(won ? 'Well done! Now the Campaign Road' : 'Tutorial skipped', 3); }
      function result() {
        done = true; const s = DL.summary(Z), world = Z.w, st = KP.store.gameStats(ID);
        const r = P.finish(s, { stop, world, map: DL.patch(Z), name: stop != null ? DL.ROAD[stop].name : DL.LEVELS[rematch.level].name + ' bot', day: Math.floor(Date.now() / 1000), film: s.win ? DL.film(Z) : null }); if (s.win) { st.wins++; const key = DL.WORLDS[world].id + '-' + (stop != null ? DL.ROAD[stop].level : rematch.level); const w = { ...(save.get('wins', {}) || {}) }; w[key] = (w[key] || 0) + 1; save.set('wins', w); ctx.achieve('first'); if (key.endsWith('-hard')) ctx.achieve('hard'); if (s.full) ctx.achieve('all'); if (DL.WORLDS.every((d) => Object.keys(w).some((k) => k.startsWith(d.id + '-')))) ctx.achieve('tour'); } else if (!s.draw) st.losses++;
        if (P.done()) ctx.achieve('road'); if (P.total() >= 54) ctx.achieve('stars'); if (r.badges.some((b) => b[1] === 3)) ctx.achieve('gold'); KP.store.saveSoon(); if (KP.achievements.checkHub) KP.achievements.checkHub();
        ctx.audio.play(s.win ? 'win' : s.draw ? 'open' : 'lose'); ctx.say(s.win ? '[You win]' : s.draw ? '[A draw]' : '[Rival wins]'); res = { s, r, t: 0, world, name: stop != null ? DL.ROAD[stop].name : DL.LEVELS[rematch.level].name + ' bot' }; const keepZ = Z; const keepStop = stop; go('result'); stop = keepStop; res.Z = keepZ;
      }

      /* ---------- drawing ---------- */
      const tx = (s, x, y, c, al, big) => A.tx(g, s, x, y, c, al || 'center', big || 16);
      const width = (s, n) => window.BW.pixelTextWidth(s, n || 16, g);
      function wrap(s, w, n) { const out = ['']; for (const x of s.split(' ')) { const l = out[out.length - 1], q = l ? l + ' ' + x : x; if (l && width(q, n) > w) out.push(x); else out[out.length - 1] = q; } return out; }
      function star(x, y, on, big) { const z = big ? 3 : 2, c = on ? '#ffd95e' : '#5d4c5e'; ['...X...', '...X...', 'XXXXXXX', '.XXXXX.', '..XXX..', '.XX.XX.', '.X...X.'].forEach((r, j) => [...r].forEach((ch, i) => { if (ch === 'X') A.rc(g, x + i * z - z, y + j * z - z, z * 3, z * 3, DARK); })); ['...X...', '...X...', 'XXXXXXX', '.XXXXX.', '..XXX..', '.XX.XX.', '.X...X.'].forEach((r, j) => [...r].forEach((ch, i) => { if (ch === 'X') A.rc(g, x + i * z, y + j * z, z, z, on && j < 3 ? '#fff0a8' : c); })); }
      function lock(x, y) { A.knob(g, x - 8, y - 12, 16, 16, DARK); A.rc(g, x - 4, y - 9, 8, 8, '#8d8088'); A.knob(g, x - 11, y - 4, 22, 17, DARK); A.knob(g, x - 10, y - 3, 20, 15, '#e8bf5a'); A.rc(g, x - 8, y - 2, 14, 2, '#fff0a8'); A.rc(g, x - 1, y + 2, 3, 5, DARK); }
      function frameOf(b) { const k = Math.round(Math.sin(t * 7)); for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const X = b.x + (x ? b.w + 1 + k : -3 - k), Y = b.y + (y ? b.h + 1 + k : -3 - k); A.rc(g, x ? X - 7 : X, Y, 9, 2, '#fffbe8'); A.rc(g, X, y ? Y - 7 : Y, 2, 9, '#fffbe8'); } }
      function meter(x, y, w, v, c) { A.knob(g, x, y, w, 12, DARK); if (v > 0) { A.rc(g, x + 2, y + 2, Math.max(2, (w - 4) * clamp(v, 0, 1)), 8, c); A.rc(g, x + 2, y + 2, Math.max(2, (w - 4) * clamp(v, 0, 1)), 2, CREAM); } }
      const label = (b, s, c) => tx(s, b.x + b.w / 2, b.y + b.h / 2 - 1, b.off ? '#8d8088' : c || CREAM);
      function gold(b, s, T) { A.knob(g, b.x + 4, b.y + 4, b.w - 8, b.h - 8, T.t[0][1]); A.knob(g, b.x + 4, b.y + 4, b.w - 8, b.h - 15, T.t[0][0]); A.rc(g, b.x + 8, b.y + 6, b.w - 16, 3, T.t[0][2]); tx(s, b.x + b.w / 2, b.y + b.h / 2 - 2 + Math.round(Math.sin(t * 4)), '#fff', 'center', b.h > 55 ? 30 : 16); }
      function screen(s) { const T = theme(), M = mode === 'result' && res ? res.Z : demo.Z; M.aim[0] = null; A.draw(g, M, t, {}); if (tl()) g.translate(0, -A.OY); g.fillStyle = 'rgba(24,10,34,.7)'; g.fillRect(-OX, 0, W, H); for (const c of mode === 'result' ? conf : []) A.rc(g, c.x - OX, c.y, Math.abs(Math.cos(c.a)) * 6 + 1, 4, c.c); if (tl()) A.pane(g, A.LL - 6, 4, A.WD + 12, H - 8, T.ui); else A.pane(g, -152, 2, 664, 588, T.ui); title(s, T, 32); return T; }
      function title(s, T, y) { for (const [d, c] of [[3, DARK], [0, T.t[0][2]]]) { g.save(); g.translate(180 + d, y + d); g.scale(2, 2); A.tx(g, s, 0, 0, c, 'center', 16, 0); g.restore(); } }
      // big text that steps down only when it would not fit
      const fitText = (s, x, y, c, al, w) => tx(s, x, y, c, al, width(s, 16) <= w ? 16 : 8);
      function badge(k, x, y) { const n = P.badge(k); if (!n) return; A.knob(g, x, y, 16, 16, DARK); A.knob(g, x + 1, y + 1, 14, 14, BADGE[n]); A.rc(g, x + 4, y + 3, 7, 3, '#ffffff'); }
      const lines = (s, x, y, w, c, al, gap) => { const L = wrap(s, w); L.forEach((l, i) => tx(l, x, y + i * (gap || 20), c, al)); return L.length; };
      function drawMenu() {
        const T = screen('DYE LAND'), u = T.ui, n = P.next(), R = DL.ROAD[n], rk = P.rank(), nr = P.nextRank(); A.put(g, 'snail', 0, (t * 4 | 0) % 2, cfg.world, tl() ? A.LL + 30 : -90, 44, false, 0, 1.5); A.put(g, 'drum', 1, (t * 4 | 0) % 2, cfg.world, tl() ? A.LL + A.WD - 30 : 450, 44, true, 0, 1.5);
        { const T1 = tl(), xl = T1 ? A.LL + 4 : -136, xs = T1 ? A.LL + A.WD - 74 : 402, xm = T1 ? xl + width(rk.name) + 14 : 40, yy = T1 ? 86 : 78; tx(rk.name, xl, yy, CREAM, 'left'); meter(xm, yy - 6, T1 ? xs - xm - 14 : 340, nr ? (P.total() - rk.at) / (nr.at - rk.at) : 1, '#ffd95e'); star(xs, yy - 8, true); tx(P.total() + '/54', xs + 22, yy, CREAM, 'left'); }
        for (const b of buttons()) {
          A.pane(g, b.x, b.y, b.w, b.h, u, b.id === 'road');
          if (b.id === 'road') { A.rc(g, b.x + 8, b.y + 8, 384, 128, DARK); g.drawImage(A.ground(R.world, true), 4, 90, 318, 105, b.x + 9, b.y + 9, 382, 126); const D = A.WORLDS[R.world]; for (let j = 0; j < 38; j++) for (let k = 0; k < 3; k++) { const c = D.t[j < 19 ? 0 : 1]; A.rc(g, b.x + 9 + j * 10, b.y + 106 + k * 10, 10, 10, c[(j + k * 2) % 4 ? 0 : 3]); if (!k) A.rc(g, b.x + 9 + j * 10, b.y + 106, 10, 2, c[2]); } P.deck().slice(0, 3).forEach((k, i) => A.put(g, k, 0, (t * 4 + i | 0) % 2, R.world, b.x + 42 + i * 58, b.y + 96 - Math.abs(Math.round(Math.sin(t * 5 + i) * 4)), false, 0, 1.5)); R.deck.slice(0, 3).forEach((k, i) => A.put(g, k, 1, (t * 4 + i | 0) % 2, R.world, b.x + 240 + i * 58, b.y + 96 - Math.abs(Math.round(Math.sin(t * 5 + i + 1) * 4)), true, 0, 1.5)); tx('CAMPAIGN ROAD', b.x + 200, b.y + 154, CREAM); tx(P.done() ? 'All rivals beaten! Go for the stars' : 'Stop ' + (n + 1) + ' of 18: ' + R.name, b.x + 200, b.y + 176, u[2]); gold({ x: b.x + 70, y: b.y + 190, w: 260, h: 48 }, P.done() || n ? 'GO ON' : 'START', T); }
          else label(b, { quick: 'QUICK MATCH', deck: 'DECK', quilt: 'QUILT', tut: 'TUTORIAL', opts: 'OPTIONS' }[b.id]);
          if (b.id === 'tut' && !save.get('tried') && !save.get('taught')) { const k = Math.round(Math.abs(Math.sin(t * 4)) * 3); A.knob(g, b.x + b.w - 136, b.y - 14 - k, 138, 24, DARK); A.knob(g, b.x + b.w - 135, b.y - 13 - k, 136, 22, '#e2574c'); tx('START HERE', b.x + b.w - 67, b.y - 2 - k, '#fff'); }
        }
        if (tl()) { const s = P.stat('streak'), st = A.WD / 6; tx(s > 1 ? s + ' wins in a row!' : 'Wins: ' + P.stat('wins'), 180, 594, s > 1 ? GOOD : u[2]); tx('Your deck', 180, 618, CREAM); P.deck().forEach((k, i) => { A.cardArt(g, k, A.LL + 3 + i * st, 640, Math.floor(st) - 5, 104, cfg.world, t + i, { can: true }); badge(k, A.LL + (i + 1) * st - 18, 636); }); return; }
        const s = P.stat('streak'); tx(s > 1 ? s + ' wins in a row!' : 'Wins: ' + P.stat('wins'), 62, 378, s > 1 ? GOOD : u[2]); tx('Your deck', 62, 408, CREAM); P.deck().forEach((k, i) => { A.cardArt(g, k, -138 + i * 108, 430, 100, 106, cfg.world, t + i, { can: true }); badge(k, -54 + i * 108, 426); });
        tx('Arrows choose, ' + kl('drop') + ' presses', 180, 566, u[2]);
      }
      function drawRoad() {
        const T = screen('CAMPAIGN ROAD'), u = T.ui, w = DL.WORLDS[page]; if (tl()) lines(w.name + ': ' + w.rule, 180, 64, A.WD - 10, CREAM, 'center', 18); else fitText(w.name + ': ' + w.rule, 180, 68, CREAM, 'center', 640);
        for (const b of buttons()) {
          if (b.id !== 'stop') { A.pane(g, b.x, b.y, b.w, b.h, u); if (b.off) { g.fillStyle = 'rgba(30,18,44,.45)'; g.fillRect(b.x + 2, b.y + 2, b.w - 4, b.h - 4); } label(b, b.id === 'back' ? 'BACK   (world ' + (page + 1) + ' of 6)' : b.id === 'prev' ? '<' : '>'); continue; }
          const R = DL.ROAD[b.i], open = P.open(b.i), bits = P.stars(b.i), now = b.i === P.next() && !P.beaten(b.i); A.pane(g, b.x, b.y, b.w, b.h, u, now);
          if (tl()) {
            const y = b.y + 36, ph = Math.min(132, b.h - 46), xr = b.x + 126, wr2 = b.w - 156; tx(open ? R.name : '???', b.x + 12, b.y + 19, open ? CREAM : '#b5a8b0', 'left'); tx(DL.LEVELS[R.level].name + (now ? ', next stop!' : ''), b.x + b.w - 12, b.y + 19, now ? GOOD : u[2], 'right');
            A.rc(g, b.x + 8, y, 108, ph, DARK); A.rc(g, b.x + 9, y + 1, 106, ph - 2, open ? T.t[1][2] : '#4c4250'); A.rc(g, b.x + 9, y + ph - 30, 106, 29, open ? T.t[1][0] : '#3c3340'); if (open) A.put(g, R.deck[0], 1, (t * 4 | 0) % 2, page, b.x + 62, y + ph - 52, true, 0, 2.5); else lock(b.x + 62, y + ph / 2);
            ['Win', 'Win with 60% or more', DL.goalText(R.goal)].forEach((s, i) => { const on = !!(bits & [1, 2, 4][i]); star(xr, y + 6 + i * 30, on); fitText(s, xr + 24, y + 13 + i * 30, on ? '#ffe08a' : '#f2e6dc', 'left', wr2); });
            if (R.unit) { const got = P.beaten(b.i); A.put(g, R.unit, 0, 0, page, xr + 16, y + 112, false, 0, 1); fitText((got ? 'Yours: ' : 'Prize: ') + U[R.unit].name, xr + 42, y + 112, got ? GOOD : '#ffe08a', 'left', wr2 - 18); } continue;
          } A.rc(g, b.x + 10, b.y + 10, 118, 118, DARK); A.rc(g, b.x + 11, b.y + 11, 116, 116, open ? T.t[1][2] : '#4c4250'); A.rc(g, b.x + 11, b.y + 98, 116, 29, open ? T.t[1][0] : '#3c3340');
          if (open) A.put(g, R.deck[0], 1, (t * 4 | 0) % 2, page, b.x + 69, b.y + 76, true, 0, 2.5); else lock(b.x + 69, b.y + 68);
          tx(open ? R.name : '???', b.x + 142, b.y + 20, open ? CREAM : '#b5a8b0', 'left'); tx(DL.LEVELS[R.level].name + (now ? ', next stop!' : ''), b.x + 470, b.y + 20, now ? GOOD : u[2], 'right');
          ['Win', 'Win with 60% or more', DL.goalText(R.goal)].forEach((s, i) => { const on = !!(bits & [1, 2, 4][i]); star(b.x + 144, b.y + 38 + i * 31, on); fitText(s, b.x + 168, b.y + 45 + i * 31, on ? '#ffe08a' : '#f2e6dc', 'left', 330); });
          if (R.unit) { const got = P.beaten(b.i); tx(got ? 'Yours' : 'Prize', b.x + 562, b.y + 20, got ? GOOD : CREAM); A.knob(g, b.x + 506, b.y + 34, 112, 66, DARK); A.knob(g, b.x + 507, b.y + 35, 110, 64, got ? '#5fb04a' : '#e8bf5a'); A.put(g, R.unit, 0, 0, page, b.x + 562, b.y + 72, false, 0, 1.5); fitText(U[R.unit].name.split(' ').pop(), b.x + 562, b.y + 115, CREAM, 'center', 112); }
        }
      }
      function drawQuick() {
        const T = screen('QUICK MATCH'), u = T.ui, w = save.get('wins', {}) || {};
        for (const b of buttons()) {
          A.pane(g, b.x, b.y, b.w, b.h, u, b.id === 'play' || (b.id === 'world' && b.i === cfg.world) || (b.id === 'level' && b.l === cfg.level));
          if (b.id === 'world') { const D = A.WORLDS[b.i], have = P.hasWorld(b.i), q = Object.keys(w).filter((k) => k.startsWith(D.id + '-')).reduce((s, k) => s + w[k], 0); g.save(); g.beginPath(); g.rect(b.x + 6, b.y + 6, b.w - 12, 70); g.clip(); g.drawImage(A.ground(b.i, true), 20, 100, 110, 70, b.x + 6, b.y + 6, 110, 70); for (let k = 0; k < 7; k++) for (let j = 0; j < 9; j++) { const c = D.t[k + (j > 4 ? 1 : 0) < 4 ? 1 : 0]; A.rc(g, b.x + 112 + j * 10, b.y + 6 + k * 10, 10, 10, c[(j * 2 + k) % 5 ? 0 : 3]); A.rc(g, b.x + 112 + j * 10, b.y + 6 + k * 10, 10, 1, c[2]); } g.restore(); tx(D.name, b.x + b.w / 2, b.y + 90, b.i === cfg.world ? CREAM : u[2]); wrap(have ? D.rule : 'Reach it on the Campaign Road', b.w - 10).slice(0, 3).forEach((x, i) => tx(x, b.x + b.w / 2, b.y + 110 + i * 18, '#f2e6dc')); if (q) { A.knob(g, b.x + 6, b.y + 6, 50, 22, DARK); tx('★' + q, b.x + 31, b.y + 16, '#ffe08a'); } if (!have) { g.fillStyle = 'rgba(30,18,44,.6)'; g.fillRect(b.x + 4, b.y + 4, b.w - 8, 74); lock(b.x + b.w / 2, b.y + 42); } }
          else if (b.id === 'level') label(b, DL.LEVELS[b.l].name, b.l === cfg.level ? CREAM : u[2]); else if (b.id === 'play') gold(b, 'PLAY', T); else label(b, 'BACK');
        }
      }
      function drawDeck() {
        const T = screen('DECK'), u = T.ui, n = DL.DECK_SIZE; const T1 = tl(); if (!T1) tx(deck.length === n ? 'Average cost ' + (deck.reduce((s, k) => s + U[k].cost, 0) / n).toFixed(1) : 'Pick ' + (n - deck.length) + ' more', 496, 76, deck.length === n ? GOOD : BADC, 'right');
        if (T1) { const st = A.WD / 6; for (let i = 0; i < n; i++) A.knob(g, A.LL + 3 + i * st, 106, Math.floor(st) - 5, 90, '#3a2c38'); A.pane(g, A.LL, 498, A.WD, H - 576, u); } else for (let i = 0; i < n; i++) { A.knob(g, -138 + i * 108, 104, 100, 104, DARK); A.knob(g, -137 + i * 108, 105, 98, 102, '#3a2c38'); }
        if (!T1) A.pane(g, 236, 218, 262, 304, u);
        for (const b of buttons()) {
          if (b.id === 'shut') continue;
          if (b.k) { const have = P.hasUnit(b.k); A.cardArt(g, b.k, b.x, b.y, b.w, b.h, cfg.world, t, { on: b.id === 'in', can: true, locked: !have }); if (!have) { lock(b.x + b.w / 2, b.y + 40); } else badge(b.k, b.x + b.w - 12, b.y - 4); }
          else { A.pane(g, b.x, b.y, b.w, b.h, u, b.id === 'slot' && b.i === P.slot()); label(b, b.id === 'slot' ? 'Deck ' + (b.i + 1) : { mix: 'RANDOM', save: 'DONE', peek: 'WATCH IT' }[b.id], b.id === 'peek' ? GOOD : CREAM); }
        }
        if (T1) {
          const k = look, d = U[k], have = P.hasUnit(k), x = A.LL, y = 506, wd = A.WD - 16; A.rc(g, x + 8, y, 88, 84, '#f1dfba'); A.rc(g, x + 8, y + 64, 88, 20, '#dcc496'); A.put(g, k, 0, (t * 4 | 0) % 2, cfg.world, x + 52, y + 48, false, 0, 2); badge(k, x + 10, y + 2);
          fitText(d.name, x + 106, y + 12, CREAM, 'left', A.WD - 246); fitText('Cost ' + d.cost + ' · ' + KIND[d.kind].split(' ')[0], x + 106, y + 34, '#ffe08a', 'left', A.WD - 246); tx(d.kind === 'fly' || d.kind === 'toss' ? 'Safe' : 'Health ' + d.hp, x + 106, y + 56, u[2], 'left'); fitText(deck.length === n ? 'Average cost ' + (deck.reduce((s, q) => s + U[q].cost, 0) / n).toFixed(1) : 'Pick ' + (n - deck.length) + ' more', x + A.WD - 8, y + 72, deck.length === n ? GOOD : BADC, 'right', A.WD - 112);
          const nl = lines(d.tip + (d.aim ? '. You aim it.' : '.'), 180, y + 104, wd, '#f2e6dc'), y2 = y + 112 + nl * 20; if (!have) lines('Beat ' + DL.ROAD[P.unitFrom(k)].name + ' to unlock', 180, y2, wd, BADC); else { const q = P.badgeNext(k); tx(q ? 'Played ' + P.plays(k) + ' / ' + q : 'Gold badge!', x + 10, y2, '#ffe08a', 'left'); meter(180, y2 - 6, A.WD / 2 - 12, q ? P.plays(k) / q : 1, '#ffd95e'); } return;
        }
        const k = look, d = U[k], have = P.hasUnit(k); A.rc(g, 244, 226, 88, 84, '#f1dfba'); A.rc(g, 244, 290, 88, 20, '#dcc496'); A.put(g, k, 0, (t * 4 | 0) % 2, cfg.world, 288, 274, false, 0, 2); badge(k, 246, 228); tx('Cost ' + d.cost, 344, 240, '#ffe08a', 'left'); tx(KIND[d.kind].split(' ')[0], 344, 264, u[2], 'left'); tx(d.kind === 'fly' || d.kind === 'toss' ? 'Safe' : 'Health ' + d.hp, 344, 288, u[2], 'left'); tx(d.name, 367, 330, CREAM);
        const nl = lines(d.tip + (d.aim ? '. You aim it.' : '.'), 367, 354, 240, '#f2e6dc', 'center'); if (!have) lines('Beat ' + DL.ROAD[P.unitFrom(k)].name + ' to unlock', 367, 362 + nl * 20, 240, BADC, 'center'); else { const x = P.badgeNext(k), y = 366 + nl * 20; tx(x ? 'Played ' + P.plays(k) + ' / ' + x : 'Gold badge!', 367, y, '#ffe08a'); meter(256, y + 12, 222, x ? P.plays(k) / x : 1, '#ffd95e'); tx('Right-click: watch', 367, 452, u[2]); }
      }
      function drawQuilt() {
        const T = screen('QUILT'), u = T.ui, Q = P.quilt(), BR = P.borders()[P.borders().length - 1].name, x0 = tl() ? 3 : -124, y0 = 72; A.rc(g, x0 - 14, y0 - 14, 382, 462, DARK); const c = { Plain: ['#b5804e', '#b5804e'], Rope: ['#e8d0a0', '#b5904e'], Checks: ['#d0506a', '#fff3dc'], Petals: ['#ff9db5', '#8ccf62'], Gold: ['#ffd95e', '#d4902a'], Rainbow: ['#ff6a5a', '#ffd95e', '#8ccf62', '#4fb3c0', '#9a5bcb'] }[BR], col = (i) => c[(i + (BR === 'Rope' ? t * 2 | 0 : 0)) % c.length];
        for (let i = 0; i < 38; i++) { A.rc(g, x0 - 13 + i * 10, y0 - 13, 10, 12, col(i)); A.rc(g, x0 - 13 + i * 10, y0 + 435, 10, 12, col(i + 1)); } for (let i = 0; i < 44; i++) { A.rc(g, x0 - 13, y0 - 1 + i * 10, 12, 10, col(i + 1)); A.rc(g, x0 + 355, y0 - 1 + i * 10, 12, 10, col(i)); }
        for (let i = 0; i < 24; i++) { const x = x0 + (i % 6) * 59, y = y0 + (i / 6 | 0) * 109, q = Q[i]; A.rc(g, x, y, 57, 107, '#4a3844'); if (q) { const D = A.WORLDS[q.w]; for (let r = 0; r < 24; r++) for (let k = 0; k < 12; k++) { const v = q.m[r * 12 + k]; A.rc(g, x + 2 + k * 4.4, y + 2 + r * 4.3, 5, 5, v === '.' ? D.g[2] : D.t[v === '1' ? 1 : 0][(r + k) % 4 ? 0 : 3]); } A.knob(g, x + 5, y + 82, 47, 22, DARK); tx(q.p + '%', x + 28, y + 92, '#ffe08a'); if (!DL.filmWhy(q.f)) { A.knob(g, x + 18, y + 40, 22, 22, DARK); for (let j = 0; j < 12; j++) A.rc(g, x + 25, y + 45 + j, Math.max(1, 12 - Math.abs(j * 2 - 11)), 1, '#ffffff'); } } for (let k = 0; k < 56; k += 7) A.rc(g, x + 1 + k, y, 4, 1, '#fff3dc'); for (let k = 0; k < 104; k += 7) A.rc(g, x, y + k, 1, 4, '#fff3dc'); }
        A.pane(g, tl() ? A.LL : 256, tl() ? 526 : 58, tl() ? A.WD : 242, tl() ? H - 602 : 462, u); [['Rank', P.rank().name], ['Stars', P.total() + ' of 54'], ['Border', BR], ['Matches', P.stat('matches')], ['Wins', P.stat('wins')], ['Best streak', P.stat('bestStreak')], ['Best win', P.stat('bestPct') + '%'], ['All dyed', P.stat('full')], ['Tiles', P.stat('dyed')]].forEach(([a, b], i) => { if (tl()) { const cw = A.WD / 3, x = A.LL + (i % 3 + 0.5) * cw, y = 546 + (i / 3 | 0) * ((H - 612) / 3); tx(a, x, y, u[2]); fitText(String(b), x, y + 20, CREAM, 'center', cw - 8); return; } const y = 82 + i * 48; tx(a, 270, y, u[2], 'left'); fitText(String(b), 486, y + 20, CREAM, 'right', 214); }); const b = buttons()[0]; A.pane(g, b.x, b.y, b.w, b.h, u); label(b, Q.length ? 'BACK   (' + (tl() ? 'tap' : 'click') + ' a patch to see it)' : 'BACK   (every win sews a patch)');
      }
      // One patch, big, with everything known about that match
      function drawPatch() {
        const T = screen('PATCH ' + (patch + 1) + ' OF ' + P.quilt().length), u = T.ui, q = P.quilt()[patch]; if (!q) return; const D = A.WORLDS[q.w], x0 = tl() ? 42 : -130, y0 = 72, z = 18; A.rc(g, x0 - 10, y0 - 10, 12 * z + 80, 24 * z + 20, DARK); const X = x0 + 30;
        for (let r = 0; r < 24; r++) for (let k = 0; k < 12; k++) { const v = q.m[r * 12 + k]; A.rc(g, X + k * z, y0 + r * z, z, z, v === '.' ? D.g[2] : D.t[v === '1' ? 1 : 0][(r + k) % 4 ? 0 : 3]); if (v !== '.') { A.rc(g, X + k * z, y0 + r * z, z, 2, D.t[v === '1' ? 1 : 0][2]); A.rc(g, X + k * z, y0 + r * z + z - 2, z, 2, D.t[v === '1' ? 1 : 0][1]); } }
        for (let j = 0; j < 12; j++) for (const x of [x0 + 8, X + 12 * z + 14]) A.rc(g, x, y0 + 8 + j * 36, 8, 18, j % 2 ? '#fff3dc' : D.t[0][0]);
        if (tl()) {
          const x = A.LL, y = 522, wd = A.WD - 166, why = DL.filmWhy(q.f), days = q.d ? Math.floor(Date.now() / 86400000) - Math.floor(q.d / 86400) : -1; A.pane(g, x, y, A.WD, 106, u); tx(q.p + '%', x + 12, y + 22, '#ffe08a', 'left', 30); tx(q.p >= 100 ? 'ALL DYED!' : 'You won', x + 90, y + 22, GOOD, 'left');
          fitText(q.n ? 'against ' + q.n : 'Rival not written down', x + 12, y + 48, CREAM, 'left', wd); fitText(DL.WORLDS[q.w].name + (days >= 0 ? ', ' + (days === 0 ? 'today' : days === 1 ? 'yesterday' : days + ' days ago') : ''), x + 12, y + 70, u[2], 'left', wd); fitText(why ? (why === 'Older rules' ? 'Rules changed since' : 'Not recorded') : 'Recorded: ' + clock(q.f.n), x + 12, y + 91, why ? BADC : GOOD, 'left', wd);
          if (q.f && Array.isArray(q.f.d) && Array.isArray(q.f.d[0])) q.f.d[0].filter((k) => U[k]).slice(0, 6).forEach((k, i) => { const X2 = x + A.WD - 150 + (i % 3) * 48, y2 = y + 6 + (i / 3 | 0) * 48; A.knob(g, X2, y2, 45, 45, DARK); A.knob(g, X2 + 1, y2 + 1, 43, 43, D.t[0][1]); A.put(g, k, 0, (t * 4 | 0) % 2, q.w, X2 + 22, y2 + 25); });
        } else {
        A.pane(g, 186, 62, 312, 300, u); tx(q.p + '%', 342, 96, '#ffe08a', 'center', 30); fitText(q.p >= 100 ? 'ALL DYED!' : 'You won', 342, 130, GOOD, 'center', 290); fitText(q.n ? 'against ' + q.n : 'Rival not written down', 342, 164, CREAM, 'center', 290); fitText(DL.WORLDS[q.w].name, 342, 190, u[2], 'center', 290);
        const days = q.d ? Math.floor(Date.now() / 86400000) - Math.floor(q.d / 86400) : -1; if (days >= 0) tx(days === 0 ? 'Today' : days === 1 ? 'Yesterday' : days + ' days ago', 342, 216, u[2]);
        if (q.f && Array.isArray(q.f.d) && Array.isArray(q.f.d[0])) { tx('Your deck', 342, 248, CREAM); q.f.d[0].filter((k) => U[k]).slice(0, 6).forEach((k, i) => { const x = 198 + (i % 6) * 49; A.knob(g, x, 264, 45, 44, DARK); A.knob(g, x + 1, 265, 43, 42, D.t[0][1]); A.put(g, k, 0, (t * 4 | 0) % 2, q.w, x + 22, 288); }); }
        const why = DL.filmWhy(q.f); tx(why ? (why === 'Older rules' ? 'Rules changed since' : 'Not recorded') : 'Recorded: ' + Math.floor(q.f.n / 3600) + ':' + String(Math.floor(q.f.n / 60) % 60).padStart(2, '0'), 342, 336, why ? BADC : GOOD);
        }
        const bd = buttons()[0]; if (bd && bd.id === 'board' && !bd.off) { const hov = buttons()[at] === bd, cx = x0 + 6 * z + 30, cy = y0 + 12 * z, r = hov ? 34 : 28; A.knob(g, cx - r - 4, cy - r - 4, r * 2 + 8, r * 2 + 8, hov ? '#ffe08a' : DARK); A.knob(g, cx - r, cy - r, r * 2, r * 2, hov ? T.t[0][0] : 'rgba(36,26,46,.82)'); for (let k = -12; k <= 12; k += 2) { const w = 22 - Math.abs(k) * 22 / 12; A.rc(g, cx - 7, cy + k, Math.max(2, w), 2, '#fff'); } A.knob(g, cx - 92, cy + r + 10, 184, 26, 'rgba(36,26,46,.86)'); tx(tl() ? 'TAP TO WATCH' : 'CLICK TO WATCH', cx, cy + r + 22, hov ? '#ffe08a' : CREAM); } // (K7-E: the board is a play button)
        for (const b of buttons()) { if (b.id === 'board') continue; A.pane(g, b.x, b.y, b.w, b.h, u, b.id === 'film'); if (b.id === 'film' && !b.off) gold(b, 'WATCH IT', T); else label(b, { film: 'WATCH IT', older: tl() ? '<' : '< OLDER', newer: tl() ? '>' : 'NEWER >', toquilt: 'BACK TO THE QUILT' }[b.id]); }
      }
      function drawWatch() {
        if (!show) return; const T = A.WORLDS[Z.w], u = T.ui, MX = -147, q = show.q; A.draw(g, Z, t, { hpAll: opt('hp'), keys: ['', '', '', ''], note: msgT > 0 ? msg : '', watch: true });
        if (tl()) {
          const x = A.LL, y = VH + 20, L = buttons(), sb = L[0], v = show.goal != null ? show.goal / Math.max(1, show.r.n) : show.r.at; A.pane(g, x, y, A.WD, 52, u, true); tx(show.goal != null ? 'SKIPPING' : show.end ? 'THE END' : show.stop ? 'PAUSED' : 'REPLAY', x + 10, y + 13, show.goal != null ? '#ffe08a' : show.stop ? BADC : GOOD, 'left'); fitText('You and ' + (q.n || 'a rival'), 180, y + 13, CREAM, 'center', 190); tx(clock(show.goal != null ? show.goal : show.r.i) + '/' + clock(show.r.n), x + A.WD - 10, y + 13, CREAM, 'right');
          meter(sb.x, sb.y + 6, sb.w, v, '#ffd95e'); const hx = sb.x + Math.round((sb.w - 8) * clamp(v, 0, 1)); A.knob(g, hx - 2, sb.y + 1, 12, 22, DARK); A.knob(g, hx - 1, sb.y + 2, 10, 20, CREAM);
          for (const b of L.slice(1)) { A.pane(g, b.x, b.y, b.w, b.h, u); label(b, { hold: show.end ? 'AGAIN' : show.stop ? 'GO ON' : 'PAUSE', fast: 'SPEED x' + show.fast, over: 'RESTART', topatch: 'BACK' }[b.id]); }
          return;
        }
        A.pane(g, -264, 158, 234, 78, u, true); tx(show.goal != null ? 'SKIPPING' : show.end ? 'THE END' : show.stop ? 'PAUSED' : 'REPLAY', -252, 176, show.goal != null ? '#ffe08a' : show.stop ? BADC : GOOD, 'left'); tx(clock(show.goal != null ? show.goal : show.r.i) + '/' + clock(show.r.n), -42, 176, CREAM, 'right'); /* (K7-E: the speed is on its button) */ fitText('You and ' + (q.n || 'a rival'), MX, 194, CREAM, 'center', 216);
        { const sb = buttons()[0], v = show.goal != null ? show.goal / Math.max(1, show.r.n) : show.r.at, hov = buttons()[at] === sb || show.scrub; meter(sb.x + 4, 213, sb.w - 8, v, '#ffd95e'); for (let k = 1; k < 4; k++) A.rc(g, sb.x + 4 + Math.round((sb.w - 8) * k / 4), 213, 1, 12, 'rgba(255,255,255,.25)'); const hx = sb.x + 4 + Math.round((sb.w - 12) * clamp(v, 0, 1)); A.knob(g, hx - 3, 209, 10, 20, DARK); A.knob(g, hx - 2, 210, 8, 18, hov ? '#ffe08a' : CREAM); } // (K7-E: the timeline: click or drag to jump)
        A.pane(g, -264, 244, 234, 86, u); tx('Rival played', MX, 258, u[2]); log.forEach((e, i) => { const x = -252 + i * 72; A.knob(g, x, 272, 66, 50, DARK); A.knob(g, x + 2, 274, 62, 46, T.t[1][1]); A.put(g, e.k, 1, 0, Z.w, x + 33, 300, true); });
        for (const b of buttons()) { if (b.id === 'seek') continue; A.pane(g, b.x, b.y, b.w, b.h, u); label(b, { hold: show.end ? 'WATCH AGAIN' : show.stop ? 'GO ON' : 'PAUSE', fast: 'SPEED x' + show.fast, over: 'FROM THE START', topatch: 'BACK' }[b.id]); }
      }
      function drawOpts() { const T = screen('OPTIONS'), u = T.ui; for (const b of buttons()) { A.pane(g, b.x, b.y, b.w, b.h, u); if (b.id === 'opt') { const on = opt(b.o[0]); const X = b.x + b.w - 76, Y = b.y + (b.h - 28) / 2 | 0; tx(b.o[1], b.x + 20, Y + 13, on ? CREAM : u[2], 'left'); A.knob(g, X, Y, 56, 28, DARK); A.knob(g, X + 2, Y + 2, 52, 24, on ? '#5fb04a' : '#6a5a64'); A.knob(g, X + (on ? 30 : 4), Y + 2, 22, 24, CREAM); } else label(b, b.id === 'wipe' ? (ask ? 'REALLY START OVER?' : 'START OVER') : 'BACK', b.id === 'wipe' ? BADC : CREAM); } tx('Sound and keys are in the pause menu', 180, tl() ? 600 : 510, u[2]); }
      function drawResult() {
        const { s, r } = res, T = screen(s.win ? (s.full ? 'ALL DYED!' : 'YOU WIN!') : s.draw ? 'A DRAW' : 'RIVAL WINS'), u = T.ui, k = clamp(res.t / 0.9, 0, 1); const T1 = tl(), xl = T1 ? A.LL : -138, wl = T1 ? A.WD : 636, wh = T1 ? A.WD : 312; fitText('against ' + res.name + ', ' + DL.WORLDS[res.world].name, 180, 68, u[2], 'center', wl); const p = s.pct * k; A.knob(g, xl, 84, wl, 38, DARK); A.rc(g, xl + 3, 87, wl - 6, 32, T.t[1][0]); A.rc(g, xl + 3, 87, (wl - 6) * p / 100, 32, T.t[0][0]); A.rc(g, xl + 3, 87, wl - 6, 4, 'rgba(255,255,255,.35)'); tx(Math.round(p) + '%', 180, 103, '#fff', 'center', 30);
        let y = 140; if (stop != null) { const bits = r.before | r.bits, R = DL.ROAD[stop]; A.pane(g, xl, y, wh, 150, u); ['Win', '60% or more', DL.goalText(R.goal)].forEach((x, i) => { const v = [1, 2, 4][i], late = res.t > 1 + i * 0.35, on = !!(r.before & v) || (late && !!(r.bits & v)); star(xl + 14, y + 18 + i * 44 - (late && (r.bits & v) && res.t < 1.2 + i * 0.35 ? 5 : 0), on, true); const L = wrap(x, wh - 62).slice(0, 2); L.forEach((l, j) => tx(l, xl + 48, y + 28 + i * 44 + (j - (L.length - 1) / 2) * 18, bits & v ? '#ffe08a' : '#f2e6dc', 'left')); }); y += 158; }
        A.pane(g, xl, y, wh, 148, u); [['Cards played', s.cards], ['Tiles dyed', s.dyed], ['Units popped', s.popped], ['Units lost', s.lost]].forEach(([a, b], i) => { tx(a, xl + 16, y + 24 + i * 33, u[2], 'left'); tx(String(b), xl + wh - 14, y + 24 + i * 33, CREAM, 'right'); });
        const news = []; if (r.unit) news.push(['New unit: ' + U[r.unit].name, r.unit]); if (r.world >= 0) news.push(['New world: ' + DL.WORLDS[r.world].name]); if (r.rank) news.push(['New rank: ' + r.rank]); if (r.border) news.push(['Quilt border: ' + r.border]); for (const b of r.badges.slice(0, 2)) news.push([['', 'Bronze', 'Silver', 'Gold'][b[1]] + ' badge: ' + U[b[0]].name, b[0]]); if (P.stat('streak') > 1) news.push([P.stat('streak') + ' wins in a row!']); if (!news.length) news.push([s.win ? 'A new patch for your quilt' : ['Crabs pinch buildings.', 'Fliers can not be hurt.', 'Set dye needs two touches.', 'Otters set dye early.', 'Keep your vat below 10.'][(s.dyed | 0) % 5]]);
        news.slice(0, 4).forEach(([x, k2], i) => { if (res.t < 1.6 + i * 0.3) return; if (T1) { const y3 = y + 156 + i * 50; if (y3 + 46 > buttons()[0].y - 2) return; A.pane(g, xl, y3, wh, 46, u, !!k2); if (k2) A.put(g, k2, 0, (t * 4 | 0) % 2, res.world, xl + 34, y3 + 25, false, 0, 1); fitText(x, 180, y3 + 22, k2 ? GOOD : CREAM, 'center', wh - (k2 ? 120 : 20)); return; } const yy = 140 + i * 78; A.pane(g, 186, yy, 312, 72, u, !!k2); if (k2) A.put(g, k2, 0, (t * 4 | 0) % 2, res.world, 226, yy + 42, false, 0, 1.5); const L = wrap(x, k2 ? 220 : 290).slice(0, 2); L.forEach((l, j) => tx(l, k2 ? 374 : 342, yy + 35 + (j - (L.length - 1) / 2) * 20, k2 ? GOOD : CREAM)); });
        for (const b of buttons()) { A.pane(g, b.x, b.y, b.w, b.h, u, b.id === 'fwd'); if (b.id === 'fwd') gold(b, 'NEXT: ' + DL.ROAD[stop + 1].name, T); else label(b, { again: s.win ? 'PLAY AGAIN' : 'TRY AGAIN', leave: stop != null ? 'CAMPAIGN ROAD' : 'BACK', deck: 'CHANGE DECK' }[b.id]); }
      }
      // The card window: the unit at work on a piece of cloth
      const pc = document.createElement('canvas'); pc.width = W; pc.height = H; const pg = pc.getContext('2d');
      function drawPeek() {
        const k = peek.k, d = U[k], w = peek.Z.w, T = A.WORLDS[w], u = T.ui; A.draw(pg, peek.Z, t, { plain: true }); pg.setTransform(1, 0, 0, 1, 0, 0);
        if (tl()) {
          g.setTransform(1, 0, 0, 1, OX, 0); g.fillStyle = 'rgba(20,8,30,.72)'; g.fillRect(-OX, 0, W, H); A.pane(g, A.LL - 6, 6, A.WD + 12, H - 12, u, true); title(d.name.toUpperCase(), T, 40);
          A.rc(g, 28, 68, 304, 379, DARK); g.drawImage(pc, OX + X0, A.OY + Y0 + 120, 240, 300, 30, 70, 300, 375); A.knob(g, 34, 74, 60, 26, DARK); tx('YOU', 64, 86, T.t[0][2]);
          const b = buttons()[0], wd = A.WD - 16; tx('Cost ' + d.cost, A.LL + 10, 468, '#ffe08a', 'left', 30); tx(KIND[d.kind], A.LL + A.WD - 10, 468, T.t[0][2], 'right');
          fitText((d.kind === 'toss' ? 'Nothing can hurt it' : 'Health ' + d.hp + (d.kind === 'fly' ? ', only shots hurt it' : '')) + '. ' + (d.kind === 'toss' ? 'Lands in a moment' : d.life ? 'Stays ' + Math.round(d.life / DL.PACE) + ' s' : d.wear ? 'Dyeing wears it out' : 'Stays until popped'), 180, 496, u[2], 'center', wd);
          let y = 524; y += 20 * lines(DL.ABOUT[k], 180, y, wd, CREAM) + 10; y += 20 * lines(d.aim ? 'You aim it: it faces the rival, or back from the far end. Drag to tilt.' : d.kind === 'toss' ? 'Put it anywhere. No aiming.' : 'It finds its own way. No aiming.', 180, y, wd, u[2]) + 10; lines('Good against: ' + DL.GOOD[k], 180, y, wd, GOOD); A.pane(g, b.x, b.y, b.w, b.h, u); label(b, 'CLOSE'); return;
        } g.fillStyle = 'rgba(20,8,30,.72)'; g.fillRect(-OX, 0, W, H); A.pane(g, -152, 22, 664, 560, u, true); title(d.name.toUpperCase(), T, 58);
        A.rc(g, -134, 92, 324, 404, DARK); g.drawImage(pc, OX + X0, Y0 + 120, 240, 300, -132, 94, 320, 400); A.knob(g, -128, 98, 60, 26, DARK); tx('YOU', -98, 110, T.t[0][2]);
        tx('Cost ' + d.cost, 210, 108, '#ffe08a', 'left', 30); tx(KIND[d.kind], 210, 144, T.t[0][2], 'left'); tx(d.kind === 'toss' ? 'Nothing can hurt it' : d.kind === 'fly' ? 'Health ' + d.hp + ', only shots hurt it' : 'Health ' + d.hp, 210, 170, u[2], 'left'); tx(d.kind === 'toss' ? 'Lands in a moment' : d.life ? 'Stays ' + Math.round(d.life / DL.PACE) + ' seconds' : d.wear ? 'Dyeing wears it out' : 'Stays until popped', 210, 196, u[2], 'left'); let y = 236; y += 20 * lines(DL.ABOUT[k], 210, y, 290, CREAM, 'left'); y += 16; y += 20 * lines(d.aim ? 'You aim it: it faces the rival, or back from the far end. Drag to tilt.' : d.kind === 'toss' ? 'Put it anywhere. No aiming.' : 'It finds its own way. No aiming.', 210, y, 290, u[2], 'left'); y += 14; lines('Good against: ' + DL.GOOD[k], 210, y, 290, GOOD, 'left'); const b = buttons()[0]; A.pane(g, b.x, b.y, b.w, b.h, u); label(b, 'CLOSE');
      }
      const goalNow = (G) => { const x = DL.summary(Z), v = { cards: 'Cards ' + x.cards + ' / ' + G.n, lost: 'Lost ' + x.lost + ' / ' + G.n, pop: 'Popped ' + x.popped + ' / ' + G.n, pct: x.pct + '% of ' + G.n + '%', noshop: x.used.some((k) => U[k].kind === 'shop') ? 'Failed' : 'No buildings', nofly: x.used.some((k) => U[k].kind === 'fly') ? 'Failed' : 'No fliers', kinds: 'Units ' + new Set(x.used).size + ' / 6' }[G.k], bad = v === 'Failed' || (G.k === 'cards' && x.cards > G.n) || (G.k === 'lost' && x.lost > G.n); return [v, bad]; };
      const noteNow = (Wd) => (Z.sudden ? 'EXTRA TIME' : Wd.wind && Z.wind ? (Z.wind > 0 ? 'Wind >>' : '<< Wind') : Wd.tide && Z.tideT < 0 ? 'Tide in ' + Math.ceil(20 - Z.T % 20) : Wd.spore ? 'Puff in ' + Math.ceil(7 - Z.T % 7) : Wd.fast ? 'Ice: walkers +35%' : Wd.lantern ? 'Lanterns fill vats' : '');
      function drawMatch() {
        const a = Z.over || count > 0 || peek ? null : aimOf(); Z.aim[0] = a; const raw = a ? Z.why(0, a.k, a.x, a.y) : '', why = raw === 'Not enough dye' ? '' : raw, hv = inp.mouse.inside && !drag ? cardAt(mouse()) : -1;
        A.draw(g, Z, t, { sel, hover: hv, keys: [1, 2, 3, 4].map((n) => kl('card' + n)), bad: !!why && !!a, note: msgT > 0 ? msg : '', queued: queue, noArea: !opt('area'), hpAll: opt('hp') }); const T = A.WORLDS[Z.w], u = T.ui, Wd = DL.WORLDS[Z.w], LX = -264, LW = 234, MX = LX + LW / 2;
        let y = 158; const R = stop != null ? DL.ROAD[stop] : null;
        if (tl() && !tut) { // (K11-V) upright: who you play, your goal, the weather and what the rival played, in one row over the cloth
          const yy = -A.OY + 43, x0 = A.LL, xr = x0 + A.WD; A.pane(g, x0, yy, A.WD, 36, u); fitText(R ? R.name : DL.LEVELS[bots[0].level].name + ' bot', x0 + 10, yy + (R && !Z.over ? 11 : 18), T.t[1][2], 'left', 170);
          if (R && !Z.over) { const [v, bad] = goalNow(R.goal); tx((bad ? '- ' : '★ ') + v, x0 + 10, yy + 26, bad ? BADC : '#ffe08a', 'left', 8); }
          const note = noteNow(Wd); if (note) fitText(note, x0 + 178 + (A.WD - 178 - 76) / 2, yy + 18, Z.sudden ? BADC : CREAM, 'center', A.WD - 178 - 80);
          if (opt('log')) log.slice(0, 2).forEach((e, i) => { const x = xr - 37 - i * 37; A.knob(g, x, yy + 2, 34, 32, Z.T - e.t < 0.6 ? CREAM : DARK); A.knob(g, x + 1, yy + 3, 32, 30, T.t[1][1]); g.save(); g.beginPath(); g.rect(x + 1, yy + 3, 32, 30); g.clip(); A.put(g, e.k, 1, 0, Z.w, x + 17, yy + 20, true); g.restore(); });
        }
        if (!tut && !tl()) {
          A.pane(g, LX, y, LW, 40, u); fitText(R ? R.name : DL.LEVELS[bots[0].level].name + ' bot', MX, y + 19, T.t[1][2], 'center', 216); y += 48;
          if (opt('log')) { A.pane(g, LX, y, LW, 84, u); tx('Rival played', MX, y + 15, u[2]); log.forEach((e, i) => { const k = Z.T - e.t, x = LX + 12 + i * 72; A.knob(g, x, y + 28, 66, 50, k < 0.6 ? CREAM : DARK); A.knob(g, x + 2, y + 30, 62, 46, T.t[1][1]); g.globalAlpha = clamp(1 - (k - 8) / 8, 0.45, 1); A.put(g, e.k, 1, 0, Z.w, x + 33, y + 56, true); g.globalAlpha = 1; }); y += 92; }
          if (R && !Z.over) { const [v, bad] = goalNow(R.goal); A.pane(g, LX, y, LW, 44, u); star(LX + 12, y + 14, !bad); tx(v, LX + 38, y + 21, bad ? BADC : CREAM, 'left'); y += 52; }
          const note = noteNow(Wd); if (note) { A.pane(g, LX, y, LW, 40, u); tx(note, MX, y + 19, Z.sudden ? BADC : CREAM); y += 48; }
          if (opt('info') && hv >= 0 && !Z.over && !spy) { const k = Z.hands[0][hv], d = U[k]; A.pane(g, LX, 370, LW, 116, u, true); fitText(d.name, MX, 388, CREAM, 'center', 218); tx(KIND[d.kind], MX, 410, T.t[0][2]); lines(d.tip, MX, 432, 220, '#f2e6dc', 'center', 18); fitText('Right-click: watch', MX, 472, GOOD, 'center', 222); }
        }
        if (spy && !tut && !tl()) { // (K6-U) the unit you right-clicked: a look at it and what it does, bottom left
          const e = spy, d = U[e.k], K = T.t[e.t], nL = wrap(DL.ABOUT[e.k], 214).length, ph = 134 + nL * 17, y0 = 586 - ph, safe = d.kind === 'toss', ex = sx(e.x), ey = sy(e.y) - 8 * KY, bk = 12 + Math.round(Math.sin(t * 6));
          for (const [p, q] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { A.rc(g, ex + p * bk - (p > 0 ? 5 : 0), ey + q * bk - (q > 0 ? 1 : 0), 6, 2, '#fff'); A.rc(g, ex + p * bk - (p > 0 ? 1 : 0), ey + q * bk - (q > 0 ? 5 : 0), 2, 6, '#fff'); }
          A.pane(g, LX, y0, LW, ph, u, true); fitText(d.name, MX, y0 + 19, CREAM, 'center', 218); A.knob(g, LX + 10, y0 + 34, 78, 74, DARK); A.knob(g, LX + 12, y0 + 36, 74, 70, K[1]); A.put(g, e.k, e.t, (t * 4 | 0) % 2, Z.w, LX + 49, y0 + 84, false, 0, 1.4);
          tx(e.t ? 'Rival' : 'Yours', LX + 98, y0 + 52, K[2], 'left');
          if (safe) fitText(d.life ? 'Gone in ' + Math.max(0, Math.ceil((d.life - e.age) / DL.PACE)) + ' s' : 'Can’t be hurt', LX + 98, y0 + 76, u[2], 'left', 126);
          else { fitText('HP ' + Math.max(0, Math.ceil(e.hp)) + '/' + e.mhp + (d.life ? ' · ' + Math.max(0, Math.ceil((d.life - e.age) / DL.PACE)) + ' s' : ''), LX + 98, y0 + 76, u[2], 'left', 126); A.rc(g, LX + 98, y0 + 90, 124, 8, DARK); A.rc(g, LX + 99, y0 + 91, Math.max(0, Math.round(122 * e.hp / e.mhp)), 6, e.hp < e.mhp * 0.3 ? BADC : GOOD); }
          lines(DL.ABOUT[e.k], MX, y0 + 124, 214, '#f2e6dc', 'center', 17);
        }
        if (queue) { const i = Z.hands[0].indexOf(queue.k); if (i >= 0 && i < 4) { const b = A.CARD(i); frameOf(b); A.knob(g, b.x + 6, b.y + 24, Math.min(92, b.w - 8), 24, DARK); tx('WAITING', b.x + 6 + Math.min(92, b.w - 8) / 2, b.y + 35, GOOD); } }
        if (a && !why && U[a.k].aim) { const up = Z.facing(a.y) < 0; for (let j = 0; j < 8; j++) { A.rc(g, sx(a.x) - 9 + j, sy(a.y) + (up ? -50 : 49) + (up ? -j : j) * 1, 18 - j * 2, 2, DARK); A.rc(g, sx(a.x) - 7 + j, sy(a.y) + (up ? -50 : 49) + (up ? -j : j), Math.max(0, 14 - j * 2), 1, '#ffffff'); } }
        if (tut && !Z.over) {
          const L = LESSONS[tut.i], T2 = wrap(L.s(), tl() ? A.WD - 40 : 212), SKIP = skipB(); if (tl()) { const y0 = tut.i === 6 ? 330 : 12, h = 34 + T2.length * 21; A.pane(g, A.LL + 6, y0, A.WD - 12, h, u, true); tx('STEP ' + (tut.i + 1) + ' OF ' + LESSONS.length, 180, y0 + 15, '#ffe08a'); T2.forEach((x, i) => tx(x, 180, y0 + 37 + i * 21, CREAM)); A.pane(g, SKIP.x, SKIP.y, SKIP.w, SKIP.h, u); tx('SKIP TUTORIAL', SKIP.x + SKIP.w / 2, SKIP.y + 17, u[2]); } else { A.pane(g, LX, 158, LW, 44 + T2.length * 22, u, true); tx('STEP ' + (tut.i + 1) + ' OF ' + LESSONS.length, MX, 174, '#ffe08a'); T2.forEach((x, i) => tx(x, MX, 198 + i * 22, CREAM)); A.pane(g, SKIP.x, SKIP.y, SKIP.w, SKIP.h, u); tx('SKIP TUTORIAL', MX, SKIP.y + 21, u[2]); }
          const b = !peek && L.at && L.at(); if (b) { frameOf(b); const k = Math.round(Math.abs(Math.sin(t * 5)) * 8), x = b.x + b.w / 2, yy = Math.max(9, b.y - 30) - k; for (let j = 0; j < 14; j++) { A.rc(g, x - 15 + j, yy + j, 30 - j * 2, 2, DARK); A.rc(g, x - 12 + j, yy + j, Math.max(0, 24 - j * 2), 1, '#ffd95e'); } }
          if (L.ghost && !drag) { const k = (t * 0.6) % 1, x = sx(110) + Math.min(1, k * 1.4) * 34, yy = sy(350) - Math.min(1, k * 1.4) * 70; for (let j = 0; j < 8; j++) { const f = j / 8 * Math.min(1, k * 1.4); A.rc(g, sx(110) + f * 34, sy(350) - f * 70, 4, 4, '#fffbe8'); } ['X', 'XX', 'XoX', 'XooX', 'XoooX', 'XooooX', 'XoooooX', 'XooXXXX', 'XoX', 'XX'].forEach((r, j) => [...r].forEach((c, i) => { A.rc(g, x + i * 2, yy + j * 2, 2, 2, c === 'X' ? DARK : '#fff'); })); }
        }
        if (count > 0) { const k = count % 1, s = 2 + Math.round(k * 2); A.pane(g, 100, 180, 160, 110, u, true); g.save(); g.translate(180, 236); g.scale(s, s); A.tx(g, String(Math.ceil(count)), 0, 0, CREAM, 'center', 30); g.restore(); const L = wrap(Wd.rule + (R ? '. Star: ' + DL.goalText(R.goal) : ''), 220); A.pane(g, 64, 300, 232, 20 + L.length * 20, u); L.forEach((x, i) => tx(x, 180, 319 + i * 20, CREAM)); }
        if (Z.over > 0.5 && !done) { A.pane(g, 64, 200, 232, 100, u, true); tx(Z.win === 0 ? (Z.full ? 'ALL DYED!' : 'YOU WIN!') : Z.win === 1 ? 'RIVAL WINS' : 'A DRAW', 180, 234, CREAM, 'center', 30); tx('Your cloth: ' + Math.round(Z.share() * 100) + '%', 180, 272, u[2]); }
        for (const c of conf) A.rc(g, c.x - OX, c.y, Math.abs(Math.cos(c.a)) * 6 + 1, 4, c.c);
      }
      const DRAW = { menu: drawMenu, road: drawRoad, quick: drawQuick, deck: drawDeck, quilt: drawQuilt, patch: drawPatch, watch: drawWatch, opts: drawOpts, result: drawResult, match: drawMatch };
      const inMatch = () => mode === 'match';
      function back() { rematch = null; const s = stop; tut = null; go(s != null ? 'road' : 'menu'); }

      if (rematch && rematch.tutorial) tutorial(); else if (rematch) begin(rematch); else go('menu', save.get('tried') || save.get('taught') || P.total() ? 0 : 4);
      return {
        // (K11-K) upright phone buttons: each card button shows its card, with its price
        touchNames: () => { if (mode !== 'match' || !Z) return null; const o = {}; (Z.hands[0] || []).slice(0, 4).forEach((k, i) => { if (U[k]) o['card' + (i + 1)] = U[k].name.split(' ').pop() + ' ' + U[k].cost; }); return o; },
        update(dt) { t += dt; if (mode === 'match') updMatch(dt); else updMenu(dt); },
        render() {
          A.teamColors(KP.settings.data().video.colorblind === 'off' ? null : ctx.palette().team);
          if (peek && peek.bg) { g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(peek.bg, 0, 0); g.translate(OX, 0); } else DRAW[mode](); if (peek && !peek.bg) { peek.bg = document.createElement('canvas'); peek.bg.width = W; peek.bg.height = H; peek.bg.getContext('2d').drawImage(sheet, 0, 0); } if (peek) drawPeek(); if (mode !== 'match' || peek) { const b = buttons()[at]; if (b) frameOf(b); if (msgT > 0 && mode !== 'watch') { const w = width(msg) + 28; A.pane(g, 180 - w / 2, 280, w, 44, theme().ui, true); tx(msg, 180, 301, CREAM); } }
          const c = ctx.g; c.imageSmoothingEnabled = false; const s = mode === 'match' && shake > 0 ? ((t * 60 | 0) % 2 ? 2 : -2) : 0; const B = ctx.bleed; if (!(B && B.l + B.t + B.r + B.b > 1)) { c.fillStyle = DARK; c.fillRect(0, 0, W, H); } c.drawImage(sheet, s, 0); // (K11-W: on a phone the meadow itself goes on to the edges)
        },
        inMatch, back,
        touchCancel(code) { if (!code || code === '@place') { drag = null; if (show) show.scrub = false; } }, // keep the card selected without playing it
        padSpots: () => (mode !== 'match' || peek ? buttons().map((b) => ({ x: b.x + OX, y: b.y + oy(), w: b.w, h: b.h })) : null),
        tallNow: () => slimW(806, 448), tallRows: () => -1, // (K11-V)
        onResize() { if (!(ctx.width > 0 && ctx.height > 0)) return; A.size(ctx.width, ctx.height); ({ W, H, OX } = A); for (const c of [sheet, pc]) { c.width = W; c.height = H; } if (peek) peek.bg = null; drag = null; conf = []; },
        dev: () => (mode !== 'match' ? [
          { label: 'Beat the next stop', info: 'one star', fn: () => { const i = P.next(); P.finish({ win: true, pct: 55, cards: 99, lost: 99, popped: 0, used: ['kettle', 'bees'], dyed: 1 }, { stop: i, world: DL.ROAD[i].world, map: '0'.repeat(288) }); return DL.ROAD[i].name + ' beaten'; } },
          { label: 'Finish the Road', info: 'every star and unit', fn: () => { save.set('stars', Object.fromEntries(DL.ROAD.map((r) => [r.id, 7]))); return 'All 54 stars'; } },
        ] : [
          { label: 'Fill the vat', fn: () => { Z.film.bad = true; Z.vat[0] = 10; return 'Vat filled'; } },
          { label: 'Dye almost everything', info: 'a little over 5% is left', fn: () => { Z.film.bad = true; for (const q of Z.tiles) if (q.o === 1 && !(q.r < 6 && q.c < 14)) { q.o = 0; q.born = Z.T; } return 'Nearly all dyed'; } },
          { label: 'Jump to the last 40 seconds', fn: () => { Z.film.bad = true; Z.clock = 31; return '0:41'; } },
        ]),
        get test() { return { get Z() { return Z; }, get mode() { return mode; }, get sel() { return sel; }, get count() { return count; }, get lastPlay() { return lastPlay; }, get deck() { return deck; }, get queue() { return queue; }, get tut() { return tut; }, get stop() { return stop; }, get res() { return res; }, get page() { return page; }, get peek() { return peek; }, get show() { return show; }, get patch() { return patch; }, get sheet() { return sheet; }, aim: () => aimOf(), openPeek, buttons, press, P, cfg }; },
        destroy() { Z = null; demo = null; A.size(1052, 592); ({ W, H, OX } = A); },
      };
    },
  });
})();
