/* Creasefall - the screen: menu, Units (your squad and the road), quick match, the match (tall or wide), results. Rules: sim.js. Numbers:
   data.js. Drawings: art.js. */
(function () {
  'use strict';
  const C = window.CRF, A = C.art, ID = 'creasefall', U = C.UNITS, F = C.FIELD;
  let W = 960, H = 540; // (K11-V: taller than wide when a phone is held upright)
  const slimW = (h, min) => Math.max(min, Math.round(h / Math.max(1, (+globalThis.innerHeight - 150) / +globalThis.innerWidth || 1.78))); // (how wide to draw so a page h high fits)
  const { cl, rr, poly, ell, vg, txt, unit, seal, TEAM, CRM, INK, SER } = A;
  const BX = 60, BY = 92, BW = 840, BH = 404, FY = 150; // the book on the desk (wide view), and where the field starts in it
  const TALLW = { x: 480, y0: 386, y1: 48, w0: 330, w1: 272, z0: 0.88, z1: 0.72, fy: 498, fw0: 368, fw1: 300, fz: 1.12 }; // f: while they fight (no pages to show, so the book comes closer); // the tall view: your edge (0) is at the bottom and near, the rival's (1) at the top and further off
  const KIND = [0, 3, 4, 1], SOFT = '#6e5638', CREAM = '#f8e8cf', GOLD = '#ffe7a6', RED = '#8e2438';
  const kl = (a, s) => KP.input.label(a, ID, s), kf = (s) => KP.input.fill(s, ID), short = (u, n) => { const w = U[u].name.split(' ')[1].replace(/s$/, ''); return n > 1 ? w + (/x$/.test(w) ? 'es' : 's') : w; };
  let rematch = null; KP.on('game:exit', () => { rematch = null; });

  KP.registerGame({
    id: ID, name: 'Creasefall', kind: 'mini',
    description: 'Two storybooks open on a desk. Choose pages, place your paper troops, and let them fight it out.',
    howTo: {
      goal: 'Break all four wax seals on the other book before yours are gone.',
      steps: [
        'Each round you choose a page three times, out of three. So does your rival.',
        'A page gives you troops. Say which line they stand in: back, middle or front.',
        'Then hands off: the troops fight by themselves. A beaten one folds flat.',
        'Lose the round and one of your seals breaks. Your whole army stands up again for the next round, and grows.',
        'A Level Up makes every copy of one troop bigger for the rest of the match, and teaches it a trick. One of your starting troops has one from the beginning: pick it in Units. Your rival has one too.',
        'Once in every fight you can call a Rally: for 4 seconds your troops hit harder and walk faster. Twice in a match you can turn your pages over for new ones.',
        'Margin notes last one round. Gilt pages come from round 6 and hold twice as many troops.',
        'Two seals behind? You get an Errata: a fourth page to choose from.',
        'Every two rounds the page turns, and the new ground changes one rule.',
        'You begin with Guards, Archers and Ducks. In Units you choose the squad you bring: three or four troops. Win three pages to finish a chapter. Some chapters give you a new troop.',
      ],
      controls: [
        '[[press:Click|Press {press} on]] a page, then a line (in the tall view you can also drag it there). {cancel} takes the page back.',
        '{pick1} {pick2} {pick3} {pick4} choose a page, {lineB} {lineM} {lineF} choose the back, middle or front line.',
        'Or move with {up+left+down+right} and choose with {ok}.',
        '{rally} or {ok}: Rally. {swap}: new pages. Hold {peek} to see both books. Hold {fast} to speed up a fight. {view} changes the view.',
        '{speed}: the match runs at 1×, 2× or 4× (it stays like that). {skip}, or Skip on the screen: straight to the end of the fight.',
      ],
      tips: ['Guards and Smiths in front, Archers at the back.', 'Griffins fly straight for Archers and Monks.', 'A Level Up is worth more the more copies you have.', 'Save your Rally for when the lines meet.', 'Nothing you win makes a troop stronger. Both books always start even, each with one Level Up.'],
    },
    width: 960, height: 540, hideHostTitle: true, subtitleBottom: '26%',
    icon: { rows: ['TTTT.CCCC', 'TWWWTWWWC', 'TWGWTWRWC', 'TGGWTWRRC', 'TWGWTWRWC', 'TWWWTWWWC', 'TTTTTCCCC'], palette: { T: '#125f62', C: '#a53a2c', W: '#fbf1dc', G: '#1f8f8a', R: '#e2664a' } },
    achievements: [
      { id: 'first', name: 'Once Upon a Time', desc: 'Win a match.' },
      { id: 'clean', name: 'Mint Condition', desc: 'Win without losing a seal.' },
      { id: 'back', name: 'Corrected Edition', desc: 'Win after an Errata.' },
      { id: 'folds', name: 'Four Times Folded', desc: 'Give all four of your troops a Level Up in one match.' },
      { id: 'forest', name: 'Full of Courage', desc: 'Raise a Banner Captain to 12 courage.' },
      { id: 'hard', name: 'Master Binder', desc: 'Beat a Hard rival.' },
      { id: 'all', name: 'Complete Works', desc: 'Own all nine troops.' },
      { id: 'rally', name: 'With Me!', desc: 'Win a round with a Rally.' },
      { id: 'ducks', name: 'In a Row', desc: 'Have 30 Ducks in your army.', goal: 30 },
      { id: 'end', name: 'The End', desc: 'Finish all seven chapters.' },
      { id: 'pages', name: 'Page Turner', desc: 'Win every page on the road.', goal: 21 },
    ],
    uses: ['pause'],
    padHop: true, pad: { 2: 'cancel', 3: 'fast', 4: 'rally', 5: 'swap', 6: 'peek', 7: 'fast', 8: 'speed', 10: 'view' }, // (K6-D)
    actions: [
      { id: 'press', label: 'Choose / press a button', keys: ['Mouse0', null] }, { id: 'ok', label: 'Choose what is marked', keys: ['Space', 'Enter'] }, { id: 'cancel', label: 'Take the page back / go back', keys: ['Backspace', 'Mouse2'] },
      { id: 'up', label: 'Marker up', keys: ['ArrowUp', null] }, { id: 'down', label: 'Marker down', keys: ['ArrowDown', null] }, { id: 'left', label: 'Marker left', keys: ['ArrowLeft', null] }, { id: 'right', label: 'Marker right', keys: ['ArrowRight', null] },
      ...[1, 2, 3, 4].map((n) => ({ id: 'pick' + n, label: 'Choose page ' + n, keys: ['Digit' + n, 'Numpad' + n] })),
      { id: 'lineB', label: 'Back line', keys: ['KeyQ', null] }, { id: 'lineM', label: 'Middle line', keys: ['KeyW', null] }, { id: 'lineF', label: 'Front line', keys: ['KeyE', null] },
      { id: 'peek', label: 'See both books (hold)', keys: ['Tab', null] }, { id: 'fast', label: 'Speed up the fight (hold)', keys: ['KeyF', 'ShiftLeft'] }, { id: 'rally', label: 'Call the Rally', keys: ['KeyT', null] }, { id: 'swap', label: 'New pages', keys: ['KeyR', null] }, { id: 'view', label: 'Change the view (tall / wide)', keys: ['KeyV', null] },
      { id: 'speed', label: 'Match speed (1×, 2×, 4×)', keys: ['KeyG', null] }, { id: 'skip', label: 'Skip to the end of the fight', keys: ['KeyH', null] }, // (K6-E)
    ],
    progress(save) { const P = C.makeProgress({ get: save.get.bind(save), set() {} }); return P.total() ? P.total() + ' of 21 pages · ' + P.done() + ' of 7 chapters' : 'New game'; },

    create(ctx) {
      const inp = ctx.input, save = ctx.save, P = C.makeProgress(save), tone = (f, d, type, v, o) => ctx.audio.tone(Object.assign({ freq: f, dur: d || 0.08, type: type || 'triangle', vol: v || 0.06 }, o));
      let g = null, mode = 'menu', t = 0, at = 0, btns = [], last = null, msg = '', msgT = 0;
      let M = null, bot = null, opt = null, sel = null, clock = 0, intro = 0, rival = [], parts = [], endT = 0, res = null, fast = false, wasErr = false, deck = P.deck(), swap = null, drag = false, grow = 0, level = C.LEVELS.includes(save.get('level')) ? save.get('level') : 'easy', hand = null;
      // (K6-E) how fast a match runs, and going straight to the end of a fight (the rival still calls its Rally when it would have)
      let pace = C.SPEEDS.includes(save.get('speed')) ? save.get('speed') : 1, rate = 1;
      function setPace() { pace = C.SPEEDS[(C.SPEEDS.indexOf(pace) + 1) % C.SPEEDS.length]; save.set('speed', pace); tone(440 + pace * 90, 0.07); tell('Match speed ' + pace + '×'); layout(); }
      function skipFight() { if (mode !== 'match' || M.phase !== 'fight' || intro > 0) return; for (let i = 0; i < 12000 && M.phase === 'fight'; i++) { bot.fight(); M.step(1 / 60); if (M.phase === 'fight' && i % 30) M.fight.events.length = 0; else events(); } parts = []; }
      function ended() { if (M.phase === 'end') { endT = 0; const w = M.last.win; if (w === 0 && M.fight.called[0]) ctx.achieve('rally'); ctx.say(w < 0 ? '[Both books are spent]' : w ? '[One of your seals cracks]' : '[A rival seal cracks]', { kind: 'sound', duration: 1500 }); } }
      const timed = () => save.get('timer', true) !== false, tell = (s) => { msg = s; msgT = 1.8; };
      // (K5-Y) two views of the same field. V: a place of the rules on the sheet, and how big things are there
      const up = () => H > W, tall = () => up() || save.get('view', 'tall') !== 'wide', mix = A.mix;
      let both = false; // (K11-V) upright: looking at both books (a button on the picture)
      const VU = () => ({ x: W / 2, y0: H - 414, y1: 166, w0: Math.min(W - 40, 560), w1: Math.min(W - 40, 560) * 0.87, z0: 1.32, z1: 1.14, fy: H - 414, fw0: Math.min(W - 40, 560), fw1: Math.min(W - 40, 560) * 0.87, fz: 1 });
      const V = (x, y) => { if (!tall()) return [BX + x, FY + y, 1]; const k = x / F.w, TALL = up() ? VU() : TALLW; return [TALL.x + (y / F.h - 0.5) * mix(mix(TALL.w0, TALL.fw0, grow), mix(TALL.w1, TALL.fw1, grow), k), mix(mix(TALL.y0, TALL.fy, grow), TALL.y1, k), mix(TALL.z0, TALL.z1, k) * mix(1, TALL.fz, grow)]; };
      const setView = () => { save.set('view', tall() ? 'wide' : 'tall'); parts = []; drag = false; tone(600, 0.05); tell(tall() ? 'Tall view' : 'Wide view'); };
      const calm = () => ctx.reduceMotion, now = () => (calm() ? 1 : t);

      /* ---------- a match ---------- */
      function begin(o) { // { stop } on the road, or { level }
        const S = o.stop != null ? C.CHAPTERS[o.stop] : null, seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0; opt = rematch = o;
        M = C.makeMatch({ seed, ...((d) => ({ decks: [P.deck(), d], ups: C.ups(P.deck(), save.get('up', null), d, seed) }))(S ? S.deck : C.rivalDeck(seed, P.deck().length)), spread: S ? S.spread : seed % 4 }); bot = C.makeBot(M, 1, S ? S.level : o.level, seed + 3);
        mode = 'match'; sel = null; both = false; clock = C.TIME; intro = 1.7; rival = []; parts = []; grow = 0; endT = 0; res = null; wasErr = false; at = 0; hand = null; msgT = 0; ctx.audio.play('open');
        if (!P.total() && !save.get('taught')) { save.set('taught', true); ctx.say('Choose a page, then tell your troops where to stand.', { speaker: 'The Binder' }); }
      }
      const rivalName = () => (opt.stop != null ? C.CHAPTERS[opt.stop].name : opt.level[0].toUpperCase() + opt.level.slice(1) + ' rival');
      function pick(i) {
        if (mode !== 'match' || M.phase !== 'draft' || intro > 0) return; const c = M.hands[0][i]; if (!c) return;
        if (c.type === 'unit') { sel = i; at = 0; drag = tall() && inp.isDown('press'); tone(520, 0.06); layout(); at = Math.max(0, btns.findIndex((b) => b.line === U[c.u].line)); last = { x: inp.mouse.x, y: inp.mouse.y }; } else choose(i, null);
      }
      function choose(i, line) {
        if (!M.choose(0, i, line)) { tone(150, 0.1, 'square', 0.04); return; }
        sel = null; at = 0; clock = C.TIME; tone(440, 0.07); tone(660, 0.1, 'triangle', 0.06, { delay: 0.06 }); ctx.audio.noise({ dur: 0.12, vol: 0.06, filter: 2600 });
        if (C.DECK === Object.keys(M.folds[0]).length) ctx.achieve('folds'); ctx.progress('folds', Object.keys(M.folds[0]).length); ctx.progress('ducks', Math.min(30, M.army[0].filter((a) => a.u === 'duck').length));
        bot(); const e = M.log[M.log.length - 1]; if (e.k === 1) rival.push({ s: cardName(e.card), t: 0 });
        if (M.phase === 'fight') { intro = 1.1; fast = false; parts = []; }
      }
      const cardName = (c) => (c.type === 'unit' ? '+' + c.n + ' ' + short(c.u, c.n) + (c.gilt ? ' (gilt)' : '') : c.type === 'fold' ? 'Level Up: ' + short(c.u, 2) : C.NOTES[c.note].name);
      const bits = (n, x, y, cols) => { if (ctx.quality === 'low') n = Math.ceil(n / 2); for (let i = 0; i < n && parts.length < 240; i++) parts.push({ x, y, vx: (Math.random() - 0.5) * 160, vy: -30 - Math.random() * 90, a: 0.7, c: cols[i % cols.length], r: Math.random() * 6 }); };
      let heard = 0;
      function events() {
        for (const e of M.fight.events) {
          if (e.type === 'rally') { tone(392, 0.16, 'sawtooth', 0.05, { filter: 1600 }); tone(587, 0.3, 'sawtooth', 0.05, { delay: 0.14, filter: 1600 }); ctx.say(e.k ? '[The rival calls a Rally]' : '[You call a Rally]', { kind: 'sound', duration: 1400 }); if (e.k) rival.push({ s: 'Rally!', t: 0 }); continue; }
          const q = V(e.x, e.y), x = q[0], y = q[1] - 22 * q[2];
          if (e.type === 'hit') { bits(1, x, y, [TEAM[e.k][Math.random() < 0.5 ? 0 : 2]]); if (t > heard) { heard = t + 0.07; tone(180 + Math.random() * 60, 0.05, 'triangle', 0.035); } }
          if (e.type === 'fold') { bits(7, x, y, [TEAM[e.k][0], CRM, TEAM[e.k][2]]); ctx.audio.noise({ dur: 0.1, vol: 0.06, filter: 2200 }); }
          if (e.type === 'ring') parts.push({ ring: e.r * (up() ? 0.7 : tall() ? 0.42 : 1), x, y: y + 22 * q[2], a: 0.4 }); if (e.type === 'heal' && parts.length < 160) parts.push({ heal: 1, x, y, a: 0.7 });
          if (e.type === 'bind') { parts.push({ word: 'Chained', x, y: y - 20, a: 0.8 }); tone(380, 0.1, 'sine', 0.04); } if (e.type === 'dodge') parts.push({ word: 'Block', x, y: y - 16, a: 0.7 }); if (e.type === 'mark') parts.push({ word: 'Bookmark', x, y: y - 16, a: 0.9 }); if (e.type === 'antler') parts.push({ word: '+courage', x, y: y - 34, a: 0.7 });
        }
        M.fight.events.length = 0; if (M.fight.u.some((a) => a.k === 0 && a.antlers >= U.stag.antlers)) ctx.achieve('forest'); ctx.progress('forest', Math.max(0, ...M.fight.u.map((a) => (a.k === 0 ? a.antlers || 0 : 0))));
      }
      function finish() {
        const out = P.finish(M, opt.stop != null ? opt.stop : null), st = KP.store.gameStats(ID), won = M.win === 0; res = out; mode = 'result'; at = 0; layout();
        if (won) st.wins++; else if (M.win === 1) st.losses++; KP.store.saveSoon(); if (KP.achievements.checkHub) KP.achievements.checkHub(); ctx.audio.play(won ? 'win' : 'lose', { caption: false });
        if (won) { ctx.achieve('first'); ctx.progress('clean', M.seals[0]); if (M.seals[0] === C.SEALS) ctx.achieve('clean'); if (wasErr) ctx.achieve('back'); if ((opt.stop != null ? C.CHAPTERS[opt.stop].level : opt.level) === 'hard') ctx.achieve('hard'); }
        ctx.progress('pages', P.total()); if (P.units().length === C.IDS.length) ctx.achieve('all'); if (P.done() === C.CHAPTERS.length) ctx.achieve('end');
      }
      function rally() { if (M.rally(0)) tone(700, 0.05); }
      function turnOver() { if (M.phase !== 'draft' || intro > 0 || !M.swap(0)) { tone(150, 0.1, 'square', 0.04); return; } sel = null; at = 0; drag = false; hand = M.hands[0]; ctx.audio.noise({ dur: 0.16, vol: 0.08, filter: 2400 }); tone(520, 0.08); layout(); }
      function updMatch(dt) {
        if (inp.wasPressed('view') && !up()) { setView(); layout(); }
        { const to = M.phase === 'draft' ? 0 : 1; grow = calm() ? to : grow + cl(to - grow, -dt * 2.4, dt * 2.4); }
        for (const r of rival) r.t += dt; rival = rival.filter((r) => r.t < 2.6); for (const p of parts) { p.a -= dt; if (p.vx && !p.dust) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 240 * dt; p.r += dt * 6; } } parts = parts.filter((p) => p.a > 0);
        if (M.errata(0)) wasErr = true;
        if (inp.wasPressed('speed')) setPace();
        if (intro > 0) { intro -= dt * pace; if (M.phase === 'draft' && (inp.wasPressed('press') || inp.wasPressed('ok'))) intro = 0; return; }
        if (M.phase === 'draft') {
          if (inp.isDown('peek')) return;
          if (both) { layout(); if (inp.wasPressed('press') || inp.wasPressed('ok') || inp.wasPressed('cancel')) { both = false; layout(); } return; }
          if (timed()) { const was = Math.ceil(clock); clock -= dt; if (clock < 5 && Math.ceil(clock) < was && clock > 0) tone(600, 0.04, 'sine', 0.03); if (clock <= 0) { const i = sel != null ? sel : Math.max(0, M.hands[0].findIndex((c) => c.type === 'unit')), c = M.hands[0][i]; tell('Time! A page was chosen for you'); choose(i, c.type === 'unit' ? U[c.u].line : null); return; } }
          if (inp.wasPressed('swap')) { turnOver(); return; }
          if (M.hands[0] !== hand) { hand = M.hands[0]; sel = null; }
          if (sel == null) for (let i = 0; i < 4; i++) if (inp.wasPressed('pick' + (i + 1))) { pick(i); return; }
          if (sel != null) { const L = [['lineB', 'back'], ['lineM', 'middle'], ['lineF', 'front']].find((q) => inp.wasPressed(q[0])); if (L) { choose(sel, L[1]); return; } for (let i = 0; i < 4; i++) if (inp.wasPressed('pick' + (i + 1)) && M.hands[0][i]) { pick(i); return; } if (inp.wasPressed('cancel')) { sel = null; at = 0; drag = false; tone(392, 0.06); return; } }
          menuKeys();
          if (drag && !inp.isDown('press')) { drag = false; if (sel != null && M.phase === 'draft') { layout(); const mo = inp.mouse, b = btns.find((q) => q.line && mo.x >= q.x && mo.y >= q.y && mo.x < q.x + q.w && mo.y < q.y + q.h); if (b) b.fn(); } }
        } else if (M.phase === 'fight') { fast = inp.isDown('fast'); rate = fast ? Math.max(3, pace) : pace; layout();
          { const mo = inp.mouse, b = mo.inside && inp.wasPressed('press') ? btns.find((q) => mo.x >= q.x && mo.y >= q.y && mo.x < q.x + q.w && mo.y < q.y + q.h) : null; if (b) b.fn(); else if (btns[0] && btns[0].rally && (inp.wasPressed('rally') || inp.wasPressed('ok'))) rally(); }
          if (inp.wasPressed('skip')) skipFight();
          for (let i = 0; i < rate && M.phase === 'fight'; i++) { bot.fight(); M.step(dt); events(); }
          ended(); }
        else if (M.phase === 'end') {
          const was = endT; endT += dt * pace; if (was < 1.9 && endT >= 1.9 && M.last.win >= 0) { ctx.audio.noise({ dur: 0.25, vol: 0.14, filter: 1400 }); tone(M.last.win ? 180 : 520, 0.2, 'triangle', 0.07); }
          if (endT > 1.4 && (inp.wasPressed('press') || inp.wasPressed('ok')) && endT < 3.1) endT = Math.max(endT, 3.1); else if (endT > 4.6 || (endT > 3.2 && (inp.wasPressed('press') || inp.wasPressed('ok')))) { M.next(); if (M.phase === 'over') finish(); else { clock = C.TIME; intro = 1.5; sel = null; at = 0; rival = []; parts = []; } }
        }
      }

      /* ---------- buttons ---------- */
      const button = (x, y, w, h, fn, o) => btns.push(Object.assign({ x, y, w, h, fn }, o));
      function go(m) { if (m !== 'result') { M = null; rematch = null; } mode = m; at = 0; swap = null; both = false; deck = P.deck(); msgT = 0; layout(); if (m === 'bind') { const i = btns.findIndex((b) => b.stop === P.next()); at = Math.max(0, i); } }
      // (K11-V) held upright: every button of a match on the picture, under the book
      function layoutUp() {
        const y = H - 80, w = (W - 60) / 3, q = (i, n, fn, o) => button(20 + i * (w + 10), y, w * n + (n - 1) * 10, 66, fn, Object.assign({ fs: 21 }, o));
        if (intro > 0) return;
        if (M.phase === 'draft' && both) { q(0, 3, () => { both = false; layout(); }, { label: 'Back to your pages' }); return; }
        if (M.phase === 'draft') {
          const hold = M.hands[0], n = hold.length, cw = (W - 40 - (n - 1) * 10) / n;
          if (sel != null) C.LINES.forEach((l, i) => { const a = V(C.LINE_X[l] + 53, 0), b = V(C.LINE_X[l] - 53, 0); button(b[0] - 4, a[1] + 1, V(C.LINE_X[l], F.h)[0] - b[0] + 8, b[1] - a[1] - 2, () => choose(sel, l), { line: l, i }); });
          hold.forEach((c, i) => button(20 + i * (cw + 10), H - 304, cw, 212, () => pick(i), { card: c, i, n }));
          if (sel != null) q(0, 1, () => { sel = null; at = 0; drag = false; tone(392, 0.06); layout(); }, { label: 'Take it back', util: 1 });
          else if (M.swaps[0] > 0) q(0, 1, turnOver, { swap: 1, label: 'New pages', util: 1 });
          q(1, 1, () => { both = true; sel = null; drag = false; layout(); }, { label: 'Both books', util: 1 }); q(2, 1, setPace, { label: 'Speed ' + pace + '×', util: 1 });
        } else if (M.phase === 'fight') {
          if (!M.fight.called[0]) button(20, H - 304, W - 40, 130, rally, { rally: 1 });
          button(20, y - 14, W / 2 - 25, 80, setPace, { util: 1, label: 'Speed ' + pace + '×', fs: 24 }); button(W / 2 + 5, y - 14, W / 2 - 25, 80, skipFight, { util: 1, label: 'Skip ▸▸', fs: 24 });
        }
      }
      // ...and the buttons of a menu one under the other
      function stack(y0, h, gap) { let y = y0; const w = Math.min(W - 60, 540); for (const b of btns) { b.x = W / 2 - w / 2; b.w = w; b.y = y; b.h = b.note || b.big ? h : Math.round(h * 0.78); b.fs = 28; y += b.h + gap; } }
      const BO = () => (up() ? { ox: (W - 620) / 2, px: 20, py: 536, pw: W - 40, ph: H - 78 - 536, ty: 562, r0: 586, st: (H - 78 - 586 - 4) / 7, z: 1.16 } : { ox: 0, px: 628, py: 26, pw: 296, ph: 478, ty: 66, r0: 101, st: 52, z: 1 }); // where the parts of Units go
      function layout() {
        btns = [];
        if (up() && mode === 'match') { layoutUp(); if (at >= btns.length) at = 0; return; }
        if (mode === 'menu') { button(340, 214, 280, 56, () => go('bind'), { label: 'Units', note: P.total() ? P.total() + ' of 21 pages won' : 'your squad and the road', big: 1 }); button(340, 278, 280, 56, () => go('quick'), { label: 'Quick match', note: 'any rival, any pages' }); button(340, 386, 280, 36, setView, { label: 'View: ' + (tall() ? 'tall (you at the bottom)' : 'wide (you on the left)') }); button(340, 342, 280, 36, () => { save.set('timer', !timed()); tone(600, 0.05); }, { label: 'Choosing time: ' + (timed() ? C.TIME + ' seconds' : 'no limit') }); }
        if (mode === 'quick') { C.LEVELS.forEach((l, i) => button(340, 190 + i * 66, 280, 56, () => { level = l; save.set('level', l); begin({ level: l }); }, { label: l[0].toUpperCase() + l.slice(1), note: ['chooses by whim', 'builds a sound book', 'tries every page in its head'][i], big: l === level })); button(340, 396, 280, 40, () => go('menu'), { label: 'Back' }); }
        if (mode === 'bind') {
          Array.from({ length: C.DECK }, (_, i) => deck[i] || '').forEach((u, i) => button(56 + i * 131, 70, 116, 122, () => {
            if (swap && swap.loose) { if (u) deck[i] = swap.u; else deck.push(swap.u); P.setDeck(deck); swap = null; tone(660, 0.08); } else if (!u) { tell(P.units().length > deck.length ? 'Choose a troop below for this place' : 'Finish chapter 1 to find a fourth troop'); tone(150, 0.1, 'square', 0.04); } else { swap = swap && swap.i === i ? null : { i, u }; tone(520, 0.05); } }, { slot: u || '-', i }));
          C.START.forEach((u, i) => button(224 + i * 122, 230, 114, 46, () => { if (!deck.includes(u)) { tone(150, 0.1, 'square', 0.04); tell('Put them in your squad first'); return; } P.setUp(u); [523, 784].forEach((f, j) => tone(f, 0.12, 'triangle', 0.06, { delay: j * 0.08 })); }, { up: u, i }));
          C.IDS.filter((u) => !deck.includes(u)).forEach((u, i) => button(36 + i * 94, 312, 88, 162, () => { if (!P.units().includes(u)) { tone(150, 0.1, 'square', 0.04); tell('Finish chapter ' + P.where(u) + ' to find it'); return; } if (swap && swap.i != null) { deck[swap.i] = u; P.setDeck(deck); swap = null; tone(660, 0.08); } else if (deck.length < C.DECK) { deck.push(u); P.setDeck(deck); swap = null; tone(660, 0.08); } else { swap = swap && swap.u === u ? null : { loose: 1, u }; tone(520, 0.05); } }, { loose: u, i }));
          C.CHAPTERS.forEach((c, i) => button(642, 101 + i * 52, 268, 46, () => { if (P.open(i)) begin({ stop: i }); else { tone(150, 0.1, 'square', 0.04); tell('Finish chapter ' + i + ' first'); } }, { stop: i }));
          button(40, 488, 120, 40, () => go('menu'), { label: 'Back' });
        }
        if (mode === 'match' && M.phase === 'fight' && intro <= 0 && !M.fight.called[0]) { if (tall()) button(702, 320, 216, 60, rally, { rally: 1 }); else button(W / 2 - 108, 496, 216, 38, rally, { rally: 1 }); }
        if (mode === 'match' && M.phase === 'fight' && intro <= 0) { const y = tall() ? 402 : 496, x = tall() ? 26 : 40; button(x, y, 110, 34, setPace, { pace: 1, label: 'Speed ' + pace + '×' }); button(x + 120, y, 110, 34, skipFight, { pace: 1, label: 'Skip ▸▸' }); }
        if (mode === 'match' && M.phase === 'draft' && intro <= 0 && tall()) {
          const hold = M.hands[0], n = hold.length, gap = n > 4 ? 150 : 164, w = gap - 12; if (sel != null) C.LINES.forEach((l, i) => { const a = V(C.LINE_X[l] + 53, 0), b = V(C.LINE_X[l] - 53, 0); button(b[0] - 8, a[1] + 1, V(C.LINE_X[l], F.h)[0] - b[0] + 24, b[1] - a[1] - 2, () => choose(sel, l), { line: l, i }); });
          hold.forEach((c, i) => button(W / 2 + (i - (n - 1) / 2) * gap - w / 2, 428, w, 106, () => pick(i), { card: c, i, n })); if (M.swaps[0] > 0) button(714, 340, 192, 42, turnOver, { swap: 1 });
        } else if (mode === 'match' && M.phase === 'draft' && intro <= 0) {
          if (sel == null && M.swaps[0] > 0) button(40, 494, 192, 38, turnOver, { swap: 1 });
          if (sel == null) { const n = M.hands[0].length, w = n > 3 ? 190 : 208, gap = n > 3 ? 212 : 240; M.hands[0].forEach((c, i) => btns.splice(i, 0, { x: W / 2 + (i - (n - 1) / 2) * gap - w / 2, y: 140, w, h: 300, fn: () => pick(i), card: c, i, n })); }
          else C.LINES.forEach((l, i) => button(BX + C.LINE_X[l] - 52, BY + 34, 104, BH - 60, () => choose(sel, l), { line: l, i }));
        }
        if (mode === 'result') { const more = M.win === 0 && res && res.chapter && opt.stop + 1 < C.CHAPTERS.length; button(260, 440, 210, 48, () => begin(more ? { stop: opt.stop + 1 } : opt), { label: more ? 'Next chapter' : opt.stop != null ? (M.win === 0 ? (P.pages()[opt.stop] < C.PAGES ? 'Next page' : 'Play again') : 'Try again') : 'Play again', big: 1 }); button(490, 440, 210, 48, () => go(opt.stop != null ? 'bind' : 'menu'), { label: opt.stop != null ? 'Units' : 'Menu' }); }
        if (up()) {
          if (mode === 'menu') { btns = btns.filter((b) => !/^View/.test(b.label)); stack(H - 384, 96, 14); }
          if (mode === 'quick') stack(H - 460, 96, 14);
          if (mode === 'result') stack(H - 270, 96, 16);
          if (mode === 'bind') { const o = BO(); for (const b of btns) { if (b.stop != null) { b.x = o.px + 12; b.w = o.pw - 24; b.y = o.r0 + b.stop * o.st; b.h = o.st - 4; } else if (b.label) { b.x = 20; b.y = H - 68; b.w = W - 40; b.h = 58; b.fs = 26; } else b.x += o.ox; } }
        }
        if (at >= btns.length) at = 0;
      }
      function move(dx, dy) { const a = btns[at]; if (!a) return; const cx = a.x + a.w / 2, cy = a.y + a.h / 2; let best = -1, bv = 1e9; btns.forEach((b, i) => { if (i === at) return; const ex = b.x + b.w / 2 - cx, ey = b.y + b.h / 2 - cy, f = ex * dx + ey * dy, s = Math.abs(ex * dy) + Math.abs(ey * dx); if (f > 8 && f + s * 2 < bv) { bv = f + s * 2; best = i; } }); if (best >= 0) { at = best; tone(660, 0.04, 'sine', 0.03); } }
      function menuKeys() {
        layout(); const mo = inp.mouse; if (inp.wasPressed('left')) move(-1, 0); if (inp.wasPressed('right')) move(1, 0); if (inp.wasPressed('up')) move(0, -1); if (inp.wasPressed('down')) move(0, 1);
        const over = mo.inside ? btns.findIndex((b) => mo.x >= b.x && mo.y >= b.y && mo.x < b.x + b.w && mo.y < b.y + b.h) : -1; if (over >= 0 && (!last || Math.hypot(mo.x - last.x, mo.y - last.y) > 1)) at = over; last = { x: mo.x, y: mo.y };
        if (mode !== 'match' && inp.wasPressed('cancel')) { if (mode === 'bind' && swap) swap = null; else if (mode !== 'menu') go(mode === 'result' && opt.stop != null ? 'bind' : 'menu'); return; }
        const b = inp.wasPressed('press') ? btns[over] : inp.wasPressed('ok') ? btns[at] : null; if (b) { tone(700, 0.04, 'sine', 0.03); b.fn(); }
      }

      /* ---------- drawing ---------- */
      const wood = document.createElement('canvas'); function sand() { wood.width = W * 2; wood.height = H * 2; const c = wood.getContext('2d'); c.scale(2, 2); A.desk(c, W, H); } sand();
      const desk = () => g.drawImage(wood, 0, 0, W, H), shadow = (x, y, w, h, r) => { g.fillStyle = 'rgba(0,0,0,.35)'; rr(g, x + 5, y + 7, w, h, r); g.fill(); };
      const tops = () => { for (let i = 0; i < C.SEALS; i++) { seal(g, 40 + i * 36, 34, 14, 0, i >= M.seals[0]); seal(g, W - 130 - i * 36, 34, 14, 1, i >= M.seals[1]); } }; // (clear of the Pause button)
      function title(y) { const w = [78, 58, 60, 58, 54, 60, 48, 58, 44, 44]; 'Creasefall'.split('').forEach((c, i) => { const x = W / 2 - 281 + w.slice(0, i).reduce((a, b) => a + b, 0) + w[i] / 2; g.save(); g.translate(x, y + (i % 2 ? 7 : -3)); g.rotate((i % 2 ? 1 : -1) * 0.035); txt(g, c, 4, 8, 104, 'rgba(0,0,0,.45)', { f: SER }); txt(g, c, 0, 0, 104, CRM, { f: SER, st: CRM, lw: 12 }); txt(g, c, 0, 0, 104, TEAM[i < 5 ? 0 : 1][0], { f: SER }); g.restore(); }); }
      // words made smaller when they would not fit
      function fit(str, x, y, px, col, max, o) { g.font = ((o && o.w) || 700) + ' ' + px + 'px ' + ((o && o.f) || '"Segoe UI", system-ui, sans-serif'); const w = g.measureText(str).width; txt(g, str, x, y, w > max ? px * max / w : px, col, o); }
      function plain(b, on) { shadow(b.x - 3, b.y - 3, b.w, b.h, 8); g.fillStyle = b.big ? vg(g, b.y, b.y + b.h, '#ffe9a6', '#f0bf52') : on ? '#fff8e8' : CRM; rr(g, b.x, b.y, b.w, b.h, 8); g.fill(); g.strokeStyle = on ? RED : '#c9ae7c'; g.lineWidth = on ? 3.5 : 1.5; g.stroke(); if (b.fs) { const cx = b.x + b.w / 2, cy = b.y + b.h / 2; fit(b.label, cx, cy - (b.note ? 15 : 0), b.fs, INK, b.w - 16, { f: SER }); if (b.note) fit(b.note, cx, cy + 20, 19, SOFT, b.w - 16, { w: 600 }); return; } if (b.note) { txt(g, b.label, b.x + b.w / 2, b.y + 21, 21, INK, { f: SER }); txt(g, b.note, b.x + b.w / 2, b.y + 42, 13, SOFT, { w: 600 }); } else txt(g, b.label, b.x + b.w / 2, b.y + b.h / 2, b.h > 44 ? 20 : 17, INK, { f: SER }); }
      function drawCard(b, on) {
        const c = b.card, w = b.w, h = b.h, gold = c.type === 'fold' || c.gilt; g.save(); g.translate(b.x + w / 2, b.y + h / 2 - (on ? 14 : 0)); g.rotate((b.i - (b.n - 1) / 2) * 0.04);
        g.fillStyle = 'rgba(20,8,20,.45)'; rr(g, -w / 2 + 5, -h / 2 + 9, w, h, 5); g.fill(); poly(g, gold ? '#fff3cf' : c.type === 'note' ? '#f1ecdf' : CRM, -w / 2, -h / 2, w / 2 - 24, -h / 2, w / 2, -h / 2 + 24, w / 2, h / 2, -w / 2, h / 2); poly(g, gold ? '#e8b63a' : '#e6d3ad', w / 2 - 24, -h / 2, w / 2 - 24, -h / 2 + 24, w / 2, -h / 2 + 24); if (on) { g.strokeStyle = RED; g.lineWidth = 4; g.strokeRect(-w / 2, -h / 2, w, h); }
        g.fillStyle = gold ? vg(g, -h / 2, h / 4, '#ffe9a6', '#f5c75a') : c.type === 'note' ? '#dfe3ea' : vg(g, -h / 2, h / 4, '#e3f0e4', '#c9e2d9'); g.fillRect(-w / 2 + 11, -h / 2 + 35, w - 22, h * 0.52 - 2); g.strokeStyle = gold ? '#d39a1d' : '#c9ae7c'; g.lineWidth = 2; g.strokeRect(-w / 2 + 10, -h / 2 + 34, w - 20, h * 0.52); txt(g, (b.i + 1) + '', w / 2 - 12, h / 2 - 16, 13, '#a08a6a', { w: 800 });
        txt(g, c.type === 'note' ? 'MARGIN NOTE' : U[c.u].job.toUpperCase() + (c.gilt ? ' · GILT' : ''), -w / 2 + 12, -h / 2 + 18, 12, '#8a5a3a', { a: 'left', w: 800 }); const by = -h / 2 + 30 + h * 0.5;
        if (c.type === 'unit') { const n = c.n, cols = n > 4 ? 5 : n, gap = Math.min(w * 0.4, (w - 64) / Math.max(1, cols - 1) * (n > 4 ? 0.92 : 1)), z = n === 1 ? 1.1 : n <= 2 ? 0.82 : n <= 4 ? 0.62 : 0.6; for (let i = 0; i < n; i++) { const r = Math.floor(i / cols), k = i % cols; unit(g, c.u, 0, (k - (cols - 1) / 2) * (n === 2 ? 72 : n === 3 ? 54 : gap), by - (n > 5 ? (1 - r) * 62 : 0) - (n > 4 ? (k % 2) * 34 : n > 1 ? (k % 2) * 20 : 0) - (n > 1 ? 4 : 0), z); } txt(g, c.n + ' ' + short(c.u, c.n), 0, h * 0.22, 21, INK, { f: SER }); lines(U[c.u].tip, 24).forEach((s, i) => txt(g, s, 0, h * 0.31 + i * 20, 14, SOFT, { w: 600 })); }
        if (c.type === 'fold') { unit(g, c.u, 0, -2, by, 1.1, { gold: true }); txt(g, 'Level Up', 0, h * 0.22, 21, INK, { f: SER }); lines(short(c.u, 2) + ' grow. ' + U[c.u].trick, 27).forEach((s, i) => txt(g, s, 0, h * 0.3 + i * 18, 13, SOFT, { w: 600 })); const n = M.army[0].filter((a) => a.u === c.u).length; txt(g, 'You have ' + n, -w / 2 + 12, h / 2 - 16, 13, '#a08a6a', { a: 'left', w: 800 }); }
        if (c.type === 'note') { drawNote(c.note, 0, -h * 0.09, 1); txt(g, C.NOTES[c.note].name, 0, h * 0.22, 21, INK, { f: SER }); C.NOTES[c.note].tip.forEach((s, i) => txt(g, s, 0, h * 0.31 + i * 20, 14, SOFT, { w: 600 })); } g.restore();
      }
      function drawNote(n, x, y, z) { g.save(); g.translate(x, y); g.scale(z, z); if (n === 'blot') { const r = A.rng(7); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, d = 22 + r() * 16; ell(g, INK, Math.cos(a) * d, Math.sin(a) * d * 0.8, 7 + r() * 8); } ell(g, INK, 0, 0, 34, 28); ell(g, 'rgba(255,255,255,.25)', -10, -10, 9, 5, -0.6); } if (n === 'bold') { txt(g, 'Roar', 0, -8, 46, INK, { f: SER }); g.fillStyle = RED; g.fillRect(-56, 24, 112, 7); g.fillRect(-46, 36, 92, 4); } if (n === 'cover') { g.fillStyle = TEAM[0][1]; rr(g, -38, -48, 76, 96, 5); g.fill(); g.fillStyle = TEAM[0][0]; rr(g, -30, -48, 68, 96, 5); g.fill(); g.strokeStyle = '#e8b63a'; g.lineWidth = 3; g.strokeRect(-20, -38, 48, 76); seal(g, 4, 0, 15, 1, false); } if (n === 'gust') { for (let i = 0; i < 4; i++) { g.save(); g.translate(-18, 34); g.rotate(-0.5 + i * 0.36); poly(g, i % 2 ? '#e6d3ad' : CRM, 0, 0, 6, -70, 50, -66, 46, 0); g.strokeStyle = '#b89a6a'; g.lineWidth = 2; g.strokeRect(12, -56, 26, 0.1); g.strokeRect(12, -46, 26, 0.1); g.restore(); } g.strokeStyle = TEAM[0][0]; g.lineWidth = 4; g.lineCap = 'round'; for (const [x, y, w] of [[-56, -30, 26], [-60, -14, 34], [-54, 2, 24]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.stroke(); } } if (n === 'mark') { poly(g, RED, -18, -52, 18, -52, 18, 48, 0, 30, -18, 48); g.fillStyle = '#e8b63a'; g.fillRect(-18, -44, 36, 5); } g.restore(); }
      const lines = (s, n) => s.split(' ').reduce((a, w) => { if (a.length && (a[a.length - 1] + ' ' + w).length <= n) a[a.length - 1] += ' ' + w; else a.push(w); return a; }, []);
      const size = (u, gold) => (u === 'wasp' ? 0.44 : u === 'duck' ? 0.46 : u === 'bear' || u === 'heron' ? 0.58 : 0.68) * (gold ? 1.22 : 1);
      function army(k, al) { const list = C.stand(M.army[k], k); list.map((a) => ({ u: a.u, q: V(a.x, a.y) })).sort((a, b) => a.q[1] - b.q[1]).forEach((a, i) => unit(g, a.u, k, a.q[0], a.q[1] + 14 * a.q[2], size(a.u, M.folds[k][a.u]) * a.q[2], { flip: k, gold: M.folds[k][a.u], a: al, fr: A.flies(a.u) && !calm() ? 1 + Math.floor(t * 7 + i * 1.3) % 4 : 0, r: Math.sin(now() * 2 + i) * 0.03 })); }
      function spreadName() { const s = C.SPREADS[M.spread()]; txt(g, 'Round ' + M.round + ': ' + s.name, W / 2, 24, 22, CREAM, { f: SER }); txt(g, s.rule, W / 2, 52, 14, GOLD, { w: 600 }); }
      function drawMatch() {
        if (M.phase === 'end' && endT > 1.2) return drawSeals();
        if (up()) return drawUp();
        if (tall()) return drawTall();
        desk(); A.book(g, BX, BY, BW, BH, KIND[M.spread()], now()); tops(); spreadName();
        if (M.phase === 'draft') {
          const peek = inp.isDown('peek'); army(0); army(1);
          if (intro > 0) { g.fillStyle = 'rgba(28,14,30,.6)'; g.fillRect(0, 232, W, 96); const turn = M.round > 1 && (M.round - 1) % 2 === 0; txt(g, turn ? 'The page turns' : 'Round ' + M.round, W / 2, 266, 40, CRM, { f: SER }); txt(g, M.errata(0) ? 'Errata: four pages to choose from' : M.round === C.GILT.from ? 'Gilt pages join the book' : M.round === 1 ? 'You against ' + rivalName() : C.SPREADS[M.spread()].rule, W / 2, 304, 17, GOLD, { w: 600 }); }
          else if (peek) drawPeek();
          else if (sel == null) { g.fillStyle = 'rgba(28,14,30,.5)'; g.fillRect(0, 70, W, H); btns.forEach((b, i) => { if (i !== at && b.card) drawCard(b, false); }); if (btns[at] && btns[at].card) drawCard(btns[at], true); btns.forEach((b, i) => { if (b.swap) drawSwap(b, i === at); }); }
          else { const c = M.hands[0][sel]; btns.forEach((b, i) => { g.fillStyle = i === at ? 'rgba(255,214,110,.5)' : 'rgba(255,250,230,.3)'; rr(g, b.x, b.y, b.w, b.h, 10); g.fill(); g.strokeStyle = i === at ? RED : 'rgba(110,86,56,.6)'; g.lineWidth = i === at ? 3 : 1.5; g.stroke(); txt(g, b.line[0].toUpperCase() + b.line.slice(1), b.x + b.w / 2, b.y + 20, 18, INK, { f: SER }); txt(g, kl(['lineB', 'lineM', 'lineF'][i], true), b.x + b.w / 2, b.y + b.h - 16, 15, RED, { w: 800 }); }); if (btns[at] && btns[at].line) for (let i = 0; i < Math.min(5, c.n); i++) unit(g, c.u, 0, btns[at].x + 52 + (i % 2 ? 16 : -16) * (c.n > 1 ? 1 : 0), BY + 150 + i * 46, size(c.u) * 1.15, { a: 0.75 }); g.fillStyle = 'rgba(28,14,30,.78)'; rr(g, 500, 240, 360, 96, 10); g.fill(); txt(g, 'Where do they stand?', 680, 268, 24, CRM, { f: SER }); txt(g, cardName(c).slice(1) + (c.n > 1 ? ' like the ' : ' likes the ') + U[c.u].line + ' line', 680, 298, 15, GOLD, { w: 600 }); txt(g, kl('cancel') + ' takes the page back', 680, 320, 13, CREAM, { w: 600 }); }
          if (intro <= 0 && !peek) { if (timed()) A.ribbonBar(g, 300, 488, 360, cl(clock / C.TIME, 0, 1)); txt(g, 'Choice ' + Math.min(C.PICKS, M.pick[0] + 1) + ' of ' + C.PICKS, W / 2, 520, 18, GOLD, { w: 800 }); if (KP.settings.data().gameplay.hints) txt(g, kf('Hold {peek} to see both books'), W - 40, 520, 13, CREAM, { a: 'right', w: 600 }); }
        } else drawFight();
        if (!(M.phase === 'draft' && inp.isDown('peek'))) rival.forEach((r, i) => { g.globalAlpha = cl((2.6 - r.t) * 2, 0, 1); const y = 78 + i * 30; g.font = '700 15px "Segoe UI", system-ui, sans-serif'; const w = g.measureText(r.s).width + 28; g.fillStyle = TEAM[1][1]; rr(g, W - 40 - w, y, w, 26, 13); g.fill(); txt(g, r.s, W - 40 - w / 2, y + 13, 15, '#fff3e2'); g.globalAlpha = 1; });
      }
      function drawPeek() { g.fillStyle = 'rgba(28,14,30,.82)'; g.fillRect(0, 70, W, H); for (const k of [0, 1]) { const x = k ? 500 : 60; txt(g, k ? rivalName() : 'Your book', x + 200, 108, 26, CRM, { f: SER }); M.decks[k].forEach((u, i) => { const y = 136 + i * 88, n = M.army[k].filter((a) => a.u === u).length; g.fillStyle = M.folds[k][u] ? '#ffefbd' : CRM; rr(g, x, y, 400, 80, 8); g.fill(); unit(g, u, k, x + 48, y + 70, u === 'stag' ? 0.58 : 0.64, { gold: M.folds[k][u], a: n ? 1 : 0.35 }); txt(g, U[u].name, x + 104, y + 24, 19, INK, { a: 'left', f: SER }); txt(g, M.folds[k][u] ? U[u].trick : U[u].tip, x + 104, y + 46, 13, SOFT, { a: 'left', w: 600 }); txt(g, C.LINES.map((l) => [l, M.army[k].filter((a) => a.u === u && a.line === l).length]).filter((q) => q[1]).map((q) => q[1] + ' ' + q[0]).join(', ') || 'none yet', x + 104, y + 65, 13, RED, { a: 'left', w: 700 }); txt(g, n, x + 380, y + 40, 30, TEAM[k][0], { a: 'right', f: SER }); }); if (M.notes[k].length && !k) txt(g, 'This round: ' + M.notes[0].map((n) => C.NOTES[n].name).join(', '), x + 200, 506, 14, GOLD, { w: 600 }); } }
      // (K6-E) how a troop walks, worked out from how it really moves on the screen: a pushed or waiting troop stands, a walking one puts its
      // feet down as fast as it goes on. Only for the drawing: the rules never read it. p: where it is on the screen, z: how big it is drawn
      function gait(a, p, z) {
        const dt = cl(t - (a.gt == null ? t : a.gt), 0, 0.1); a.gt = t;
        if (a.sx == null) { a.sx = p[0]; a.sy = p[1]; a.lx = p[0]; a.ly = p[1]; a.vx = a.vy = 0; a.step = (a.y * 0.37 + a.x * 0.11) % 1; a.go = 0; a.walks = false; a.face = a.k ? -1 : 1; a.turn = 0; }
        if (dt <= 0) return;
        const e = Math.min(1, dt * 16 * Math.max(1, rate)); a.sx += (p[0] - a.sx) * e; a.sy += (p[1] - a.sy) * e;  // (jostling to and fro is not shown...)
        const vx = (a.sx - a.lx) / dt, vy = (a.sy - a.ly) / dt; a.lx = a.sx; a.ly = a.sy;
        const k = Math.min(1, dt * 7); a.vx += (vx - a.vx) * k; a.vy += (vy - a.vy) * k;                       // (...and comes to nothing here)
        const v = Math.hypot(a.vx, a.vy), on = a.hp > 0 && a.stuck <= 0 && a.walk; { const w = on && v > (a.walks ? 3 : 7); a.off = w ? 0 : (a.off || 0) + dt; a.on = w ? (a.on || 0) + dt : 0; if (w && a.on > 0.1) a.walks = true; else if (!w && a.off > 0.16) a.walks = false; if (a.hp <= 0 || a.stuck > 0) a.walks = false; } // (a moment's stop is not a stop)
        a.go += ((a.walks ? 1 : 0) - a.go) * Math.min(1, dt * 10);
        if (a.walks) a.step = (a.step + dt * cl(v / (2 * A.STRIDE * z), 0.9, 4.5)) % 1;                          // (one whole stride takes it two steps on)
        // it turns only when the one it looks at has been on the other side for a little while
        const side = tall() ? a.ty - a.y : a.tx - a.x, want = side < 0 ? -1 : 1; if (a.hp > 0 && Math.abs(side) > (tall() ? 34 : 14) && want !== a.face) { a.turn += dt * Math.max(1, rate); if (a.turn > 0.3) { a.face = want; a.turn = 0; } } else a.turn = 0;
      }
      // one troop in a fight: it walks with its own feet, rises and leans with them, waddles, and throws itself into a hit
      function drawTroop(Z, a, p, up0, n) {
        const live = a.hp > 0, fly = A.flies(a.u), still = calm(), z = size(a.u, a.gold) * p[2]; gait(a, p, z);
        const q = [a.sx, a.sy, p[2]], f = a.face, walking = a.walks, go = still || !live ? 0 : a.go, th = a.step * Math.PI * 2, beat = Math.cos(th), bow = a.u === 'heron' || a.u === 'moth';
        const fr = still || !live || a.stuck > 0.05 ? 0 : fly ? 1 + Math.floor((t * (walking ? 2.6 : 1.7) + n * 0.37) % 1 * A.STEP_N) : go > 0.3 ? 1 + Math.floor(a.step * A.STEP_N) % A.STEP_N : 0;
        const bob = still || !live ? 0 : fly ? Math.sin(t * 7 + n) * 3 - 5 : -Math.abs(Math.sin(th)) * (a.u === 'duck' ? 3.4 : 2.6) * go, sway = still || !live ? 0 : fly ? Math.sin(t * 3 + n) * 0.025 : beat * ({ duck: 0.13, boar: 0.06, bear: 0.04, moth: 0.04 }[a.u] || 0.028) * go + Math.sin(t * 2.4 + n) * 0.018 * (1 - go);
        const r = live ? sway + f * (0.05 * go + a.lunge * (bow ? -0.12 : 0.24)) - (still ? 0 : a.hit * 0.1 * (a.k ? -1 : 1)) : 0, push = a.lunge * (bow ? -3 : 9) * q[2], T = tall() ? V(a.tx, a.ty) : null, d = T ? Math.hypot(T[0] - q[0], T[1] - q[1]) || 1 : 1;
        const x = q[0] + (T ? (T[0] - q[0]) / d * push : f * push), y = q[1] + (T ? (T[1] - q[1]) / d * push : 0) + 14 * q[2] + bob * q[2];
        { const foot = a.step < 0.5 ? 0 : 1; if (walking && !fly && !still && ctx.quality !== 'low' && foot !== a.foot) { a.foot = foot; if (parts.length < 150) parts.push({ dust: 1, x: q[0] - f * 4, y: q[1] + 14 * q[2], a: 0.35 }); } }
        if (live && Z.rally[a.k] > 0) { g.strokeStyle = 'rgba(255,206,79,.9)'; g.lineWidth = 2; g.beginPath(); g.ellipse(q[0], q[1] + 14 * q[2], 24 * z, (9 + (still ? 0 : Math.sin(t * 10) * 1.5)) * z, 0, 0, 6.283); g.stroke(); }
        unit(g, a.u, a.k, x, y, z, { flip: f < 0, gold: a.gold, fr, up: (live ? up0 : cl(1 - a.gone * 3, 0.06, 1)), a: live ? 1 : cl(1.2 - a.gone, 0, 0.8), r });
        if (!live) return; if (a.hp < a.max - 0.5) { const w = (a.u === 'wasp' || a.u === 'duck' ? 20 : 32) * q[2], h = 4.5 * q[2], by = q[1] + 18 * q[2]; g.fillStyle = 'rgba(40,20,40,.6)'; g.fillRect(q[0] - w / 2, by, w, h); g.fillStyle = TEAM[a.k][0]; g.fillRect(q[0] - w / 2, by, w * a.hp / a.max, h); }
        if (a.stuck > 0.05) { g.strokeStyle = 'rgba(142,36,56,.8)'; g.lineWidth = 2.5; for (let i = 0; i < 2; i++) { g.beginPath(); g.ellipse(q[0], q[1] - (2 + i * 12) * q[2], 17 * z * 1.4, 5 * q[2], 0.2, 0, 6.283); g.stroke(); } }
        if (a.antlers) txt(g, '+' + a.antlers, q[0] + 20 * q[2] * f, q[1] - 36 * q[2], 12, '#8a5a1b', { st: '#fff6dc', lw: 3 });
      }
      function drawSwap(b, on) { plain({ ...b, label: kl('swap', true) + ' · New pages (' + M.swaps[0] + ')' }, on); }
      function drawPace(b) { const m = inp.mouse, on = m.inside && m.x >= b.x && m.y >= b.y && m.x < b.x + b.w && m.y < b.y + b.h; g.fillStyle = on ? '#ffefbd' : CRM; rr(g, b.x, b.y, b.w, b.h, 8); g.fill(); g.strokeStyle = on ? RED : '#c9ae7c'; g.lineWidth = on ? 2.5 : 1.5; g.stroke(); txt(g, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 15, INK, { f: SER }); }
      function drawRally(b) { const k = calm() ? 0.5 : 0.5 + 0.5 * Math.sin(t * 5); g.fillStyle = 'rgba(0,0,0,.35)'; rr(g, b.x + 3, b.y + 5, b.w, b.h, 10); g.fill(); g.fillStyle = vg(g, b.y, b.y + b.h, '#ffe9a6', '#f0a832'); rr(g, b.x, b.y, b.w, b.h, 10); g.fill(); g.strokeStyle = RED; g.lineWidth = 2 + k * 1.6; g.stroke(); const big = b.h > 44; txt(g, 'Rally!', b.x + (big ? b.w / 2 : 70), b.y + (big ? 23 : b.h / 2), big ? 26 : 22, RED, { f: SER }); txt(g, big ? kl('rally') + ' · harder and faster for ' + C.RALLY.time + ' s' : kl('rally') + ' · ' + C.RALLY.time + ' seconds', b.x + (big ? b.w / 2 : 152), b.y + (big ? 46 : b.h / 2), big ? 12.5 : 13, INK, { w: 700 }); }
      // the tall view: your end of the book at the bottom, the rival's at the top, your pages along the bottom edge
      const side = (x, y, w, h) => { g.fillStyle = 'rgba(28,14,30,.62)'; rr(g, x, y, w, h, 12); g.fill(); g.strokeStyle = 'rgba(232,182,58,.4)'; g.lineWidth = 1.4; g.stroke(); };
      const drawLines = () => {
          btns.forEach((b, i) => { if (b.line) { const a = V(C.LINE_X[b.line] - 53, 0), c = V(C.LINE_X[b.line] + 53, 0), w0 = V(C.LINE_X[b.line] - 53, F.h)[0], w1 = V(C.LINE_X[b.line] + 53, F.h)[0], on = i === at; g.beginPath(); g.moveTo(a[0], a[1] - 2); g.lineTo(w0, a[1] - 2); g.lineTo(w1, c[1] + 2); g.lineTo(c[0], c[1] + 2); g.closePath(); g.fillStyle = on ? 'rgba(255,214,110,.6)' : 'rgba(255,250,230,.3)'; g.fill(); g.strokeStyle = on ? RED : 'rgba(110,86,56,.6)'; g.lineWidth = on ? 2.5 : 1.3; g.stroke(); if (on && M.hands[0][sel]) { const c2 = M.hands[0][sel], n = Math.min(6, c2.n), list = C.stand(Array.from({ length: n }, () => ({ u: c2.u, line: b.line })), 0); list.forEach((p) => { const q = V(p.x, p.y); unit(g, c2.u, 0, q[0], q[1] + 12, size(c2.u, M.folds[0][c2.u]) * q[2], { a: 0.75 }); }); } txt(g, b.line[0].toUpperCase() + b.line.slice(1), a[0] + (up() ? 50 : 34), (a[1] + c[1]) / 2, up() ? 24 : 15, INK, { f: SER, st: 'rgba(255,250,232,.85)', lw: 4 }); if (!up()) txt(g, kl(['lineB', 'lineM', 'lineF'][b.i], true), w0 - 20, (a[1] + c[1]) / 2, 14, RED, { w: 800, st: 'rgba(255,250,232,.85)', lw: 4 });  } });
      };
      // (K11-V) held upright: the rival at the top, the book standing up, your troops and seals under it, then your pages
      function drawUp() {
        const draft = M.phase === 'draft', sp = C.SPREADS[M.spread()], Z = M.fight, mid = W / 2, cap = (s2) => s2[0].toUpperCase() + s2.slice(1); desk(); A.tallBook(g, V, F, KIND[M.spread()], now());
        const chips = (k, y) => { const n = M.decks[k].length, w = 92; M.decks[k].forEach((u, i) => { const x = W - 20 - (n - i) * (w + 6) + 6, q = Z && !draft ? Z.u.filter((a) => a.k === k && a.u === u && a.hp > 0).length : (k ? (M.before ? M.before.army[1] : []) : M.army[0]).filter((a) => a.u === u).length, up2 = M.folds[k][u]; g.fillStyle = up2 ? 'rgba(255,214,110,.32)' : 'rgba(28,14,30,.62)'; rr(g, x, y, w, 50, 8); g.fill(); unit(g, u, k, x + 28, y + 46, 0.5, { flip: k, gold: up2, a: q ? 1 : 0.35 }); txt(g, q, x + 72, y + 27, 26, q ? (k ? TEAM[1][2] : CRM) : '#9c8c98', { f: SER }); }); };
        g.fillStyle = 'rgba(28,14,30,.62)'; g.fillRect(0, 0, W, 78); fit('Round ' + M.round + ': ' + cap(sp.name), mid, 26, 27, CRM, W - 40, { f: SER }); fit(sp.rule, mid, 57, 19, GOLD, W - 30, { w: 600 });
        fit(rivalName(), 20, 98, 21, TEAM[1][2], 168, { a: 'left', f: SER }); for (let i = 0; i < C.SEALS; i++) { seal(g, 34 + i * 34, 128, 13, 1, i >= M.seals[1]); seal(g, 34 + i * 34, H - 350, 13, 0, i >= M.seals[0]); }
        chips(1, 90); chips(0, H - 376); txt(g, 'Your book', 20, H - 378, 20, TEAM[0][2], { a: 'left', f: SER });
        if (draft) { army(1); army(0); } else drawFight();
        if (draft && both) { drawPeekUp(); btns.forEach((b, i) => plain(b, i === at)); return; }
        if (draft && intro <= 0) {
          drawLines(); btns.forEach((b, i) => { if (b.card) upCard(b, i === at, sel === b.i); });
          if (timed()) A.ribbonBar(g, 20, H - 400, W - 40, cl(clock / C.TIME, 0, 1));
          if (drag && sel != null && M.hands[0][sel] && inp.mouse.y < H - 310) unit(g, M.hands[0][sel].u, 0, inp.mouse.x, inp.mouse.y + 20, 0.9, { a: 0.9 });
          txt(g, sel != null ? 'Where do they stand? Tap a line.' : 'Choose a page: ' + Math.min(C.PICKS, M.pick[0] + 1) + ' of ' + C.PICKS, mid, 190, 23, CRM, { f: SER, st: 'rgba(28,14,30,.9)', lw: 7 });
        }
        btns.forEach((b) => { if (b.util) plain({ ...b, label: b.swap ? b.label + ' (' + M.swaps[0] + ')' : b.label }, false); });
        if (M.phase === 'fight') {
          btns.forEach((b) => { if (b.rally) { const k = calm() ? 0.5 : 0.5 + 0.5 * Math.sin(t * 5); shadow(b.x, b.y, b.w, b.h, 14); g.fillStyle = vg(g, b.y, b.y + b.h, '#ffe9a6', '#f0a832'); rr(g, b.x, b.y, b.w, b.h, 14); g.fill(); g.strokeStyle = RED; g.lineWidth = 3 + k * 2; g.stroke(); txt(g, 'Rally!', mid, b.y + 50, 46, RED, { f: SER }); txt(g, 'harder and faster for ' + C.RALLY.time + ' seconds, once a fight', mid, b.y + 98, 20, INK, { w: 700 }); } });
          if (Z.rally[0] > 0) txt(g, 'Rally! ' + Z.rally[0].toFixed(1), mid, H - 240, 44, '#ffce4f', { f: SER }); else if (Z.called[0]) txt(g, 'Rally is spent', mid, H - 240, 22, '#b9a6b4', { w: 600 });
          if (Z.t > C.FRAY.from) txt(g, 'The paper frays', mid, 190, 22, '#ffb199', { w: 800, st: 'rgba(28,14,30,.9)', lw: 6 });
          Z.notes.forEach((L, k) => L.forEach((n2, i) => { const x = 22 + i * 48, y = k ? 168 : H - 440; g.fillStyle = CRM; rr(g, x, y, 42, 36, 5); g.fill(); drawNote(n2, x + 21, y + 18, 0.28); }));
        }
        const band = (a, b2) => { g.fillStyle = 'rgba(28,14,30,.72)'; g.fillRect(0, H / 2 - 190, W, 120); fit(a, mid, H / 2 - (b2 ? 145 : 130), 46, CRM, W - 40, { f: SER }); if (b2) fit(b2, mid, H / 2 - 98, 21, GOLD, W - 30, { w: 600 }); };
        if (intro > 0) band(draft ? (M.round > 1 && (M.round - 1) % 2 === 0 ? 'The page turns' : 'Round ' + M.round) : 'Hands off!', draft ? (M.errata(0) ? 'Errata: four pages to choose from' : M.round === C.GILT.from ? 'Gilt pages join the book' : M.round === 1 ? 'You against ' + rivalName() : sp.rule) : 'Call your Rally when it counts');
        if (M.phase === 'end') { const w = M.last.win; band(w < 0 ? 'Both books are spent' : w ? rivalName() + ' takes the page' : 'You take the page'); }
        rival.forEach((r, i) => { g.globalAlpha = cl((2.6 - r.t) * 2, 0, 1); const y = 214 + i * 42; g.font = '700 21px "Segoe UI", system-ui, sans-serif'; const w = g.measureText(r.s).width + 34; g.fillStyle = TEAM[1][1]; rr(g, mid - w / 2, y, w, 36, 18); g.fill(); txt(g, r.s, mid, y + 18, 21, '#fff3e2'); g.globalAlpha = 1; });
      }
      function drawPeekUp() {
        g.fillStyle = 'rgba(28,14,30,.93)'; g.fillRect(0, 0, W, H); const st = Math.floor((H - 100) / 2), rh = Math.floor((st - 60) / C.DECK);
        for (const k of [1, 0]) { const y0 = k ? 10 : 10 + st; txt(g, (k ? rivalName() : 'Your book') + (M.notes[k].length && !k ? ' · ' + M.notes[0].map((n) => C.NOTES[n].name).join(', ') : ''), W / 2, y0 + 22, 28, k ? TEAM[1][2] : CRM, { f: SER });
          M.decks[k].forEach((u, i) => { const y = y0 + 46 + i * rh, n = M.army[k].filter((a) => a.u === u).length, f = M.folds[k][u]; g.fillStyle = f ? '#ffefbd' : CRM; rr(g, 20, y, W - 40, rh - 8, 8); g.fill(); unit(g, u, k, 70, y + rh - 16, 0.66, { gold: f, a: n ? 1 : 0.35 }); fit(U[u].name, 130, y + rh * 0.24, 24, INK, W - 240, { a: 'left', f: SER }); fit(f ? U[u].trick : U[u].tip, 130, y + rh * 0.5, 18, SOFT, W - 240, { a: 'left', w: 600 }); txt(g, C.LINES.map((l) => [l, M.army[k].filter((a) => a.u === u && a.line === l).length]).filter((q) => q[1]).map((q) => q[1] + ' ' + q[0]).join(', ') || 'none yet', 130, y + rh * 0.73, 18, RED, { a: 'left', w: 700 }); txt(g, n, W - 40, y + rh * 0.45, 40, TEAM[k][0], { a: 'right', f: SER }); }); }
      }
      function upCard(b, on, held) {
        const c = b.card, w = b.w, h = b.h, gold = c.type === 'fold' || c.gilt, many = b.n > 3; g.save(); g.translate(b.x, b.y - (held ? 14 : 0)); g.fillStyle = 'rgba(20,8,20,.45)'; rr(g, 4, 7, w, h, 6); g.fill(); poly(g, gold ? '#fff3cf' : c.type === 'note' ? '#f1ecdf' : CRM, 0, 0, w - 20, 0, w, 20, w, h, 0, h); poly(g, gold ? '#e8b63a' : '#e6d3ad', w - 20, 0, w - 20, 20, w, 20);
        g.fillStyle = gold ? vg(g, 8, 96, '#ffe9a6', '#f5c75a') : c.type === 'note' ? '#dfe3ea' : vg(g, 8, 96, '#e3f0e4', '#c9e2d9'); g.fillRect(8, 24, w - 16, 78); if (held) { g.strokeStyle = RED; g.lineWidth = 5; g.strokeRect(0, 0, w, h); }
        txt(g, c.type === 'fold' ? 'LEVEL UP' : c.type === 'note' ? 'THIS ROUND' : c.gilt ? 'GILT' : U[c.u].job.toUpperCase(), 9, 13, 13, '#8a5a3a', { a: 'left', w: 800 });
        g.save(); g.beginPath(); g.rect(8, 6, w - 16, 96); g.clip(); if (c.type === 'unit') { const n = Math.min(5, c.n), gap = Math.min(46, (w - 60) / Math.max(1, n - 1)); for (let i = 0; i < n; i++) unit(g, c.u, 0, w / 2 + (i - (n - 1) / 2) * gap, 98 - (i % 2 ? 8 : 0), (n > 3 ? 0.56 : n > 1 ? 0.7 : 0.84) * (many ? 0.85 : 1)); } else if (c.type === 'fold') unit(g, c.u, 0, w / 2, 99, 0.84, { gold: true }); else drawNote(c.note, w / 2, 63, 0.66); g.restore();
        fit(c.type === 'unit' ? c.n + ' ' + short(c.u, c.n) : c.type === 'fold' ? short(c.u, 2) + ' grow' : C.NOTES[c.note].name, w / 2, 118, 22, INK, w - 12, { f: SER });
        const tip = c.type === 'unit' ? U[c.u].tip : c.type === 'fold' ? U[c.u].trick : C.NOTES[c.note].tip.join(' '); lines(tip, many ? 16 : 21).slice(0, 4).forEach((s2, i) => fit(s2, w / 2, 141 + i * 19, many ? 15 : 16.5, SOFT, w - 10, { w: 600 })); g.restore();
      }
      function drawTall() {
        const draft = M.phase === 'draft', peek = draft && inp.isDown('peek'), sp = C.SPREADS[M.spread()], Z = M.fight; desk(); A.tallBook(g, V, F, KIND[M.spread()], now());
        side(26, 20, 230, 376); txt(g, rivalName(), 141, 48, 21, TEAM[1][2], { f: SER }); for (let i = 0; i < C.SEALS; i++) { seal(g, 84 + i * 38, 84, 15, 1, i >= M.seals[1]); seal(g, 84 + i * 38, 366, 15, 0, i >= M.seals[0]); }
        txt(g, 'Round ' + M.round, 141, 148, 30, CRM, { f: SER }); txt(g, sp.name[0].toUpperCase() + sp.name.slice(1), 141, 182, 18, GOLD, { f: SER }); lines(sp.rule, 27).forEach((s2, i) => txt(g, s2, 141, 208 + i * 19, 14, CREAM, { w: 600 }));
        txt(g, draft ? 'Choice ' + Math.min(C.PICKS, M.pick[0] + 1) + ' of ' + C.PICKS : M.phase === 'fight' && Z.t > C.FRAY.from ? 'The paper frays' : rate > 1 ? rate + '× speed' : 'They fight by themselves', 141, 274, 16, draft ? GOLD : '#ffb199', { w: 800 }); txt(g, 'Your book', 141, 330, 21, TEAM[0][2], { f: SER });
        side(702 - 18, 52, 252, 344); txt(g, draft ? 'You and the rival' : 'Still standing', 810, 78, 20, CRM, { f: SER }); M.decks[0].forEach((u, i) => { const y = 112 + i * 50, n = Z && !draft ? Z.u.filter((a) => a.k === 0 && a.u === u && a.hp > 0).length : M.army[0].filter((a) => a.u === u).length, up = M.folds[0][u]; g.fillStyle = up ? 'rgba(255,214,110,.28)' : 'rgba(255,245,225,.1)'; rr(g, 696, y - 20, 112, 44, 7); g.fill(); unit(g, u, 0, 720, y + 20, 0.44, { gold: up, a: n ? 1 : 0.35 }); txt(g, n, 792, y + 2, 22, n ? CRM : '#9c8c98', { a: 'right', f: SER }); });
        M.decks[1].forEach((u, i) => { const y = 112 + i * 50, n = Z && !draft ? Z.u.filter((a) => a.k === 1 && a.u === u && a.hp > 0).length : (M.before ? M.before.army[1] : []).filter((a) => a.u === u).length, up = M.folds[1][u]; g.fillStyle = up ? 'rgba(255,214,110,.28)' : 'rgba(255,245,225,.1)'; rr(g, 814, y - 20, 112, 44, 7); g.fill(); unit(g, u, 1, 900, y + 20, 0.44, { flip: 1, gold: up, a: n ? 1 : 0.35 }); txt(g, n, 832, y + 2, 22, n ? TEAM[1][2] : '#9c8c98', { a: 'left', f: SER }); });
        if (draft) { army(1); army(0); } else drawFight();
        if (draft && intro <= 0 && !peek) {
          drawLines();
          btns.forEach((b, i) => { if (b.card) tallCard(b, i === at, sel === b.i); if (b.swap) drawSwap(b, i === at); }); if (timed()) A.ribbonBar(g, 330, 413, 300, cl(clock / C.TIME, 0, 1));
          if (drag && sel != null && M.hands[0][sel] && inp.mouse.y < 424) unit(g, M.hands[0][sel].u, 0, inp.mouse.x, inp.mouse.y + 20, 0.6, { a: 0.9 });
          if (sel != null) txt(g, 'Where do they stand?', W / 2, 34, 18, CRM, { f: SER, st: 'rgba(28,14,30,.9)', lw: 6 });
          if (KP.settings.data().gameplay.hints) { txt(g, kf('Hold {peek}: both books'), W - 14, 440, 13, CREAM, { a: 'right', w: 600 }); txt(g, kf('{view}: wide view'), W - 14, 462, 13, CREAM, { a: 'right', w: 600 }); }
        }
        if (M.phase === 'fight') { btns.forEach((b) => { if (b.rally) drawRally(b); if (b.pace) drawPace(b); }); if (Z.rally[0] > 0) txt(g, 'Rally! ' + Z.rally[0].toFixed(1), 810, 350, 24, '#ffce4f', { f: SER }); else if (Z.called[0]) txt(g, 'Rally is spent', 810, 350, 15, '#b9a6b4', { w: 600 }); if (KP.settings.data().gameplay.hints) { txt(g, kf('Hold {fast} to speed up'), 40, 454, 13, CREAM, { a: 'left', w: 600 }); txt(g, kf('{view}: wide view'), 40, 473, 13, CREAM, { a: 'left', w: 600 }); } Z.notes.forEach((L, k) => L.forEach((n2, i) => { const x = (k ? 702 : 40) + i * 34, y = k ? 410 : 484; g.fillStyle = CRM; rr(g, x, y, 30, 26, 4); g.fill(); drawNote(n2, x + 15, y + 13, 0.2); })); }
        if (intro > 0) { g.fillStyle = 'rgba(28,14,30,.66)'; g.fillRect(0, 190, W, 96); const turn = M.round > 1 && (M.round - 1) % 2 === 0; txt(g, draft ? (turn ? 'The page turns' : 'Round ' + M.round) : 'Hands off!', W / 2, 226, 40, CRM, { f: SER }); txt(g, draft ? (M.errata(0) ? 'Errata: four pages to choose from' : M.round === C.GILT.from ? 'Gilt pages join the book' : M.round === 1 ? 'You against ' + rivalName() : sp.rule) : 'Call your Rally when it counts', W / 2, 264, 17, GOLD, { w: 600 }); }
        if (M.phase === 'end') { const w = M.last.win; g.fillStyle = 'rgba(28,14,30,.68)'; g.fillRect(0, 190, W, 90); txt(g, w < 0 ? 'Both books are spent' : w ? rivalName() + ' takes the page' : 'You take the page', W / 2, 236, 42, CRM, { f: SER }); }
        if (peek) drawPeek(); else rival.forEach((r, i) => { g.globalAlpha = cl((2.6 - r.t) * 2, 0, 1); const y = 62 + i * 30; g.font = '700 15px "Segoe UI", system-ui, sans-serif'; const w = g.measureText(r.s).width + 28; g.fillStyle = TEAM[1][1]; rr(g, 480 - w / 2, y, w, 26, 13); g.fill(); txt(g, r.s, 480, y + 13, 15, '#fff3e2'); g.globalAlpha = 1; });
      }
      function tallCard(b, on, held) {
        const c = b.card, w = b.w, h = b.h, gold = c.type === 'fold' || c.gilt, y = b.y - (held ? 12 : on ? 6 : 0); g.save(); g.translate(b.x, y); g.fillStyle = 'rgba(20,8,20,.45)'; rr(g, 4, 6, w, h, 6); g.fill(); poly(g, gold ? '#fff3cf' : c.type === 'note' ? '#f1ecdf' : CRM, 0, 0, w - 16, 0, w, 16, w, h, 0, h); poly(g, gold ? '#e8b63a' : '#e6d3ad', w - 16, 0, w - 16, 16, w, 16);
        g.fillStyle = gold ? vg(g, 8, 62, '#ffe9a6', '#f5c75a') : c.type === 'note' ? '#dfe3ea' : vg(g, 8, 62, '#e3f0e4', '#c9e2d9'); g.fillRect(8, 8, w - 30, 54); if (on || held) { g.strokeStyle = RED; g.lineWidth = held ? 4 : 3; g.strokeRect(0, 0, w, h); }
        g.save(); g.beginPath(); g.rect(8, 6, w - 30, 56); g.clip(); const mid = 8 + (w - 30) / 2; if (c.type === 'unit') { const n = Math.min(5, c.n), gap = n > 3 ? 21 : 30; for (let i = 0; i < n; i++) unit(g, c.u, 0, mid + (i - (n - 1) / 2) * gap, 60 - (i % 2 ? 5 : 0), n > 3 ? 0.4 : n > 1 ? 0.5 : 0.58); } else if (c.type === 'fold') unit(g, c.u, 0, mid, 61, 0.56, { gold: true }); else drawNote(c.note, mid, 35, 0.48); g.restore();
        txt(g, c.type === 'unit' ? c.n + ' ' + short(c.u, c.n) + (c.gilt ? ' · gilt' : '') : c.type === 'fold' ? 'Level Up: ' + short(c.u, 2) : C.NOTES[c.note].name, w / 2, 75, 15.5, INK, { f: SER }); const tip = c.type === 'unit' ? U[c.u].tip : c.type === 'fold' ? U[c.u].trick : C.NOTES[c.note].tip.join(' '), L = lines(tip, 25); L.slice(0, 2).forEach((s2, i) => txt(g, s2, w / 2, (L.length > 1 ? 87 : 92) + i * 11, 10.5, SOFT, { w: 600 })); txt(g, b.i + 1, w - 9, 30, 12, '#a08a6a', { w: 800 }); g.restore();
      }
      function drawFight() {
        const Z = M.fight; for (const a of Z.u) { if (a.hp <= 0) a.gone += calm() ? 0.05 : 1 / 60; else a.gone = 0; }
        const up0 = intro > 0 ? cl((1.1 - intro) * 2.2, 0.04, 1) : 1; Z.u.map((a) => ({ a, q: V(a.x, a.y) })).sort((p, q) => p.q[1] - q.q[1]).forEach(({ a, q }, n) => { if (a.hp <= 0 && a.gone > 1.2) return; drawTroop(Z, a, q, up0, n); });
        Z.dots.forEach((p) => { const a = V(p.x, p.y), b = V(p.tg.x, p.tg.y), r = Math.atan2(b[1] - a[1], b[0] - a[0]), L = (p.gold ? 12 : 9) * a[2]; g.save(); g.translate(a[0], a[1] - 26 * a[2]); g.rotate(r); g.fillStyle = '#7a4a1e'; g.fillRect(-L, -1.2, L * 2, 2.4); poly(g, INK, L - 1, -4, L + 6, 0, L - 1, 4); poly(g, p.gold ? '#e8b63a' : TEAM[p.k][0], -L - 3, -4, -L + 4, 0, -L - 3, 4, -L, 0); g.restore(); });
        for (const p of parts) { g.save(); g.globalAlpha = cl(p.a * 2, 0, 1); g.translate(p.x, p.y); if (p.ring) { g.strokeStyle = RED; g.lineWidth = 3; g.beginPath(); g.ellipse(0, 0, p.ring * (1.3 - p.a * 2), p.ring * 0.45 * (1.3 - p.a * 2), 0, 0, 6.283); g.stroke(); } else if (p.heal) { g.fillStyle = '#f0b92f'; g.fillRect(-2, -10 - (0.7 - p.a) * 30, 4, 12); g.fillRect(-6, -6 - (0.7 - p.a) * 30, 12, 4); } else if (p.word) txt(g, p.word, 0, -(0.9 - p.a) * 24, 13, RED, { st: '#fff6dc', lw: 4, w: 800 }); else if (p.dust) ell(g, 'rgba(150,120,80,.35)', 0, 0, 2 + (0.35 - p.a) * 12, 1 + (0.35 - p.a) * 5); else { g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-4, -3, 8, 6); } g.restore(); }
        if (tall()) return;
        for (const k of [0, 1]) { const n = Z.alive(k).length; txt(g, n, k ? W - 80 : 80, 78, 18, TEAM[k][2], { w: 800 }); Z.notes[k].forEach((n2, i) => { g.fillStyle = CRM; rr(g, k ? W - 130 - i * 34 : 100 + i * 34, 64, 30, 26, 4); g.fill(); drawNote(n2, k ? W - 115 - i * 34 : 115 + i * 34, 77, 0.2); }); }
        btns.forEach((b) => { if (b.rally) drawRally(b); if (b.pace) drawPace(b); });
        if (intro > 0) { g.fillStyle = 'rgba(28,14,30,.5)'; g.fillRect(0, 250, W, 64); txt(g, 'Hands off!', W / 2, 283, 36, CRM, { f: SER }); }
        if (M.phase === 'fight' && Z.t > C.FRAY.from) txt(g, 'The paper frays', W / 2, 78, 15, '#ffb199', { w: 800 }); else if (rate > 1) txt(g, rate + '× speed', W / 2, 78, 15, GOLD, { w: 800 }); else if (KP.settings.data().gameplay.hints && M.phase === 'fight') txt(g, kf('Hold {fast} to speed up'), W - 40, 520, 13, CREAM, { a: 'right', w: 600 });
        if (M.phase === 'end') { const w = M.last.win; g.fillStyle = 'rgba(28,14,30,.62)'; g.fillRect(0, 250, W, 90); txt(g, w < 0 ? 'Both books are spent' : w ? rivalName() + ' takes the page' : 'You take the page', W / 2, 296, 42, CRM, { f: SER }); }
      }
      function drawSeals() {
        desk(); const tallS = up(), sz = tallS ? Math.min(1.1, (H - 200) / 2 / 416) : 1, w = M.last.win, p = calm() ? (endT > 1.9 ? 1 : 0) : cl((endT - 1.9) * 2, 0, 1); for (const k of [0, 1]) { const x = k ? 510 : 80; g.save(); if (tallS) { g.translate(W / 2 - (x + 185) * sz, (k ? 70 : 70 + 416 * sz) - 56 * sz); g.scale(sz, sz); } g.fillStyle = 'rgba(0,0,0,.4)'; rr(g, x + 8, 70, 370, 400, 14); g.fill(); g.fillStyle = vg(g, 56, 460, TEAM[k][0], TEAM[k][1]); rr(g, x, 56, 370, 400, 14); g.fill(); g.save(); g.clip(); g.globalAlpha = 0.5; A.pat2(g, k, x); g.restore(); g.strokeStyle = '#e8b63a'; g.lineWidth = 3; rr(g, x + 16, 72, 338, 368, 8); g.stroke(); g.lineWidth = 1; rr(g, x + 23, 79, 324, 354, 6); g.stroke(); txt(g, k ? rivalName() : 'Your Book', x + 185, 118, 26, GOLD, { f: SER }); const u = M.decks[k][0]; unit(g, u, k, x + 185, 322, u === 'stag' || u === 'heron' || u === 'moth' ? 1.5 : 1.75, { flip: k, r: calm() || k === 1 - w ? 0 : Math.sin(t * 3) * 0.04, gold: M.folds[k][u] }); for (let i = 0; i < C.SEALS; i++) { const now2 = w >= 0 && k === 1 - w && i === M.seals[k], br = i >= M.seals[k]; seal(g, x + 74 + i * 74, 382, 29, k, br && (!now2 || p > 0), now2 ? p : 1); if (now2 && p > 0 && p < 1) for (let j = 0; j < 12; j++) { const a = j / 12 * 6.283; ell(g, TEAM[k][1], x + 74 + i * 74 + Math.cos(a) * p * 70, 382 + Math.sin(a) * p * 60, 4 * (1 - p)); } } g.restore(); }
        g.save(); g.translate(W / 2, 28); poly(g, RED, -170, -24, 170, -24, 154, 0, 170, 24, -170, 24, -154, 0); txt(g, w < 0 ? 'Round ' + M.round + ' is a tie' : w ? 'Round ' + M.round + ' is lost' : 'Round ' + M.round + ' is yours', 0, 1, 24, '#fff3d8', { f: SER }); g.restore();
        { const best = (k) => Object.entries(M.last.done[k]).sort((a, b) => b[1] - a[1])[0], b = best(0); if (b) txt(g, 'Your best: ' + short(b[0], 2) + ', ' + Math.round(b[1]) + ' damage', W / 2, H - (tallS ? 26 : 16), tallS ? 21 : 15, GOLD, { w: 700 }); }
        const d = M.seals[0] - M.seals[1]; txt(g, !M.seals[0] || !M.seals[1] ? '' : -d >= C.BEHIND ? 'Two seals behind: your next draft gets an Errata page.' : d >= C.BEHIND ? 'Their next draft gets an Errata page.' : w < 0 ? 'No seal breaks.' : M.round % 2 === 0 ? 'Next the page turns.' : 'Everyone stands up again.', W / 2, H - (tallS ? 62 : 42), tallS ? 21 : 18, CREAM, { w: 600 });
      }
      const cast = (L, y0, k) => L.forEach((u, i) => unit(g, u[0], u[1], W / 2 + (u[2] - 480) * k, y0 + u[3], u[4], { flip: u[1], up: 0.95 + Math.sin(now() * 1.8 + i) * 0.05, r: Math.sin(now() * 1.5 + i) * 0.025, gold: i === 2 }));
      function drawMenu() {
        if (up()) { const y = 230, h = H - 384 - 40 - y; desk(); A.glow(g, W / 2, y + h / 2, 360, 'rgba(255,200,110,.22)'); A.book(g, 20, y, W - 40, h, 1, now()); cast([['moth', 0, 150, h * 0.36, 1], ['heron', 0, 290, h * 0.42, 1.25], ['bear', 0, 330, h * 0.86, 1.5], ['wasp', 0, 120, h * 0.72, 0.8], ['wasp', 0, 190, h * 0.84, 0.8], ['stag', 1, 720, h * 0.46, 1.35], ['moth', 1, 850, h * 0.36, 1], ['boar', 1, 620, h * 0.86, 1.4], ['fox', 1, 800, h * 0.88, 1.15]], y, 0.58); title(110); txt(g, 'Fold. Stand. Fight.', W / 2, 194, 30, GOLD, { f: SER }); return; }
        desk(); A.glow(g, 480, 330, 340, 'rgba(255,200,110,.22)'); A.book(g, 90, 250, 780, 252, 1, now()); [['moth', 0, 150, 335, 1], ['heron', 0, 232, 372, 1.2], ['bear', 0, 296, 446, 1.35], ['wasp', 0, 140, 450, 0.7], ['wasp', 0, 186, 474, 0.7], ['stag', 1, 750, 372, 1.25], ['moth', 1, 836, 340, 1], ['boar', 1, 672, 446, 1.3], ['fox', 1, 790, 462, 1.05]].forEach((u, i) => unit(g, u[0], u[1], u[2], u[3], u[4], { flip: u[1], up: 0.95 + Math.sin(now() * 1.8 + i) * 0.05, r: Math.sin(now() * 1.5 + i) * 0.025, gold: i === 2 })); title(100); txt(g, 'Fold. Stand. Fight.', W / 2, 184, 25, GOLD, { f: SER }); }
      function drawQuick() {
        if (up()) { const y = 180, h = H - 460 - 40 - y; desk(); A.book(g, 20, y, W - 40, h, 0, now()); cast([['bear', 0, 230, h * 0.86, 1.5], ['heron', 0, 330, h * 0.5, 1.2], ['stag', 1, 740, h * 0.88, 1.5], ['fox', 1, 640, h * 0.5, 1.1]], y, 0.58); txt(g, 'Quick match', W / 2, 70, 54, CRM, { f: SER }); txt(g, 'A random rival with random troops,', W / 2, 120, 21, GOLD, { w: 600 }); txt(g, 'on a random page', W / 2, 148, 21, GOLD, { w: 600 }); return; }
        desk(); A.book(g, 90, 160, 780, 330, 0, now()); [['bear', 0, 200, 430, 1.3], ['heron', 0, 280, 350, 1.1], ['stag', 1, 750, 430, 1.3], ['fox', 1, 680, 330, 1]].forEach((u, i) => unit(g, u[0], u[1], u[2], u[3], u[4], { flip: u[1], r: Math.sin(now() * 1.5 + i) * 0.025 })); txt(g, 'Quick match', W / 2, 78, 46, CRM, { f: SER }); txt(g, 'A random rival with random troops, on a random page', W / 2, 122, 16, GOLD, { w: 600 }); }
      function drawBind() {
        desk(); const o = BO(), z = o.z, b = btns[at], mineUp = P.up(); g.save(); g.translate(o.ox, 0); txt(g, 'Your squad', 40, 34, 24, '#ffe7bd', { a: 'left', f: SER }); txt(g, deck.length + ' of ' + C.DECK + ' places', 578, 36, 14, GOLD, { a: 'right', w: 600 }); g.fillStyle = '#5a3527'; rr(g, 30, 54, 560, 160, 6); g.fill(); g.fillStyle = '#34201d'; g.fillRect(42, 64, 536, 130); g.fillStyle = '#7c4c33'; g.fillRect(30, 192, 560, 22);
        txt(g, 'Starting Level Up', 40, 246, 19, '#ffe7bd', { a: 'left', f: SER }); txt(g, mineUp ? 'for one of these' : 'bring one of these', 40, 267, 12.5, '#cdb598', { a: 'left', w: 600 }); txt(g, 'More troops', 40, 296, 19, '#ffe7bd', { a: 'left', f: SER }); g.restore();
        btns.forEach((q, i) => {
          const on = i === at, u = q.slot || q.loose;
          if (q.slot === '-') { g.setLineDash([6, 6]); g.strokeStyle = 'rgba(255,231,189,.5)'; g.lineWidth = 2; rr(g, q.x + 3, q.y + 3, 110, 116, 6); g.stroke(); g.setLineDash([]); txt(g, 'Empty', q.x + 58, q.y + 61, 15, '#cdb598', { f: SER }); }
          else if (q.slot) { const x = q.x, picked = swap && swap.i === q.i; g.fillStyle = picked ? '#ffe9a6' : CRM; rr(g, x, q.y, 116, 122, 4); g.fill(); g.fillStyle = u === mineUp ? '#ffe3a0' : '#cfe5dc'; g.fillRect(x + 7, q.y + 7, 102, 80); g.save(); g.beginPath(); g.rect(x + 2, q.y + 2, 112, 86); g.clip(); unit(g, u, 0, x + 56, q.y + 84, u === 'stag' ? 0.64 : 0.72, { gold: u === mineUp, r: Math.sin(now() * 2 + i) * 0.03 }); g.restore(); fit(U[u].n + ' × ' + short(u, U[u].n), x + 58, q.y + 99, 14.5 * z, INK, 110, { f: SER }); txt(g, U[u].job, x + 58, q.y + 114, 11 * z, SOFT, { w: 600 }); }
          if (q.up) { const has = deck.includes(q.up), sel2 = q.up === mineUp; g.fillStyle = sel2 ? vg(g, q.y, q.y + q.h, '#ffe9a6', '#f0bf52') : has ? CRM : '#a8967e'; rr(g, q.x, q.y, q.w, q.h, 7); g.fill(); g.strokeStyle = sel2 ? RED : '#c9ae7c'; g.lineWidth = sel2 ? 3 : 1.5; g.stroke(); unit(g, q.up, 0, q.x + 21, q.y + 42, 0.4, { gold: sel2, a: has ? 1 : 0.5 }); txt(g, short(q.up, 2), q.x + 48, q.y + (sel2 ? 17 : 24), 15, INK, { a: 'left', f: SER }); if (sel2) txt(g, 'Level Up', q.x + 48, q.y + 34, 12, RED, { a: 'left', w: 800 }); }
          if (q.loose) { const lock = !P.units().includes(u); g.fillStyle = 'rgba(0,0,0,.35)'; rr(g, q.x + 4, q.y + 6, q.w, q.h, 4); g.fill(); g.fillStyle = lock ? '#b8a78f' : swap && swap.u === u ? '#ffe9a6' : CRM; rr(g, q.x, q.y, q.w, q.h, 4); g.fill(); g.fillStyle = lock ? '#9c8c78' : '#f4dcc9'; g.fillRect(q.x + 5, q.y + 5, q.w - 10, 92); g.save(); g.beginPath(); g.rect(q.x + 2, q.y + 2, q.w - 4, 98); g.clip(); unit(g, u, 0, q.x + q.w / 2 - 3, q.y + 94, u === 'stag' ? 0.66 : 0.74, { a: lock ? 0.3 : 1 }); g.restore(); fit(U[u].n + ' × ' + short(u, U[u].n), q.x + q.w / 2, q.y + 114, 13 * z, INK, q.w - 4, { f: SER }); fit(lock ? 'Chapter ' + P.where(u) : U[u].job, q.x + q.w / 2, q.y + 136, 12.5 * z, SOFT, q.w - 4, { w: 600 }); }
          if (on && (q.slot || q.loose || q.up)) { g.strokeStyle = GOLD; g.lineWidth = 3.5; rr(g, q.x - 3, q.y - 3, q.w + 6, q.h + 6, 7); g.stroke(); }
        });
        shadow(o.px + 3, o.py + 3, o.pw, o.ph, 6); g.fillStyle = vg(g, o.py, o.py + o.ph, '#fbf1d8', '#ecdab2'); rr(g, o.px, o.py, o.pw, o.ph, 6); g.fill(); txt(g, 'Contents', o.px + o.pw / 2, o.ty, 32, RED, { f: SER }); if (!up()) { g.strokeStyle = '#c9ae7c'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(656, 92); g.lineTo(896, 92); g.stroke(); }
        const pages = P.pages(); C.CHAPTERS.forEach((c, i) => { const q = btns.find((n) => n.stop === i), y = q.y + q.h / 2, R = q.x + q.w, on = q === b, open = P.open(i), done = pages[i] >= C.PAGES; if (on || (open && !done)) { g.fillStyle = on ? '#f3c65a' : '#f8e2a6'; rr(g, q.x, q.y, q.w, q.h, 5); g.fill(); if (on) { g.strokeStyle = RED; g.lineWidth = 2.5; g.stroke(); } } txt(g, (i + 1) + '.  ' + c.name, q.x + 14, y - 5 * z, 18 * z, open ? INK : '#a08a6a', { a: 'left', f: SER }); txt(g, done ? 'Finished' : open ? pages[i] + ' of ' + C.PAGES + ' pages won · ' + c.level : 'Sealed', q.x + 38, y + 13 * z, 12 * z * z, open ? SOFT : '#96805f', { a: 'left', w: 600 }); if (c.gives && !done && open) { unit(g, c.gives, 0, R - 26, y + 18, 0.36, { a: 0.8 }); } else if (done) seal(g, R - 22, y, 12, 1, 1); else txt(g, String(c.page), R - 14, y - 3, 16 * z, open ? INK : '#a08a6a', { a: 'right', f: SER }); });
        const s = swap ? (swap.loose ? 'Now choose which troop it replaces' : 'Now choose a troop below to take its place') : b && b.up ? short(b.up, 2) + ' begin every match with a Level Up: ' + U[b.up].trick.toLowerCase() : b && U[b.slot || b.loose] ? U[b.slot || b.loose].tip + '. Level Up: ' + U[b.slot || b.loose].trick.toLowerCase() : b && b.stop != null ? (P.open(b.stop) ? 'Rival: ' + C.CHAPTERS[b.stop].deck.map((u) => U[u].name).join(', ') : 'Sealed until chapter ' + b.stop + ' is finished') : ''; if (up()) lines(s, 62).slice(0, 2).forEach((q, i) => txt(g, q, W / 2, 496 + i * 22, 17, GOLD, { w: 600 })); else txt(g, s, 176, 508, 13.5, GOLD, { a: 'left', w: 600 });
      }
      function drawResult() {
        if (up()) {
          const won = M.win === 0, k = won ? 0 : 1, y = 130, h = H - 270 - 220 - y, n = M.decks[k].length; desk(); A.book(g, 20, y, W - 40, h, KIND[M.spread()], now()); fit(M.win === 2 ? 'A draw' : won ? 'The page is yours' : 'The rival’s page', W / 2, 72, 54, CRM, W - 40, { f: SER });
          M.decks[k].forEach((u, i) => unit(g, u, k, W / 2 + (i - (n - 1) / 2) * 128, y + h * 0.72, 1.3, { flip: k, gold: M.folds[k][u], r: Math.sin(now() * 2 + i) * 0.04 }));
          const cy = H - 470; g.fillStyle = 'rgba(251,241,220,.95)'; rr(g, 30, cy, W - 60, 170, 10); g.fill(); for (let i = 0; i < C.SEALS; i++) { seal(g, 70 + i * 48, cy + 40, 19, 0, i >= M.seals[0]); seal(g, W - 70 - i * 48, cy + 40, 19, 1, i >= M.seals[1]); }
          fit(M.round + (M.round === 1 ? ' round' : ' rounds') + ' against ' + rivalName(), W / 2, cy + 92, 22, SOFT, W - 90, { w: 600 }); fit(res.unit ? 'New troop: ' + U[res.unit].name + '!' : res.chapter ? 'Chapter finished!' : res.page ? 'Page ' + P.pages()[opt.stop] + ' of ' + C.PAGES + ' won' : !won && M.win !== 2 ? 'Nothing lost. Turn back and try again.' : '', W / 2, cy + 134, 26, RED, W - 90, { f: SER }); return;
        }
        desk(); A.book(g, 130, 70, 700, 340, KIND[M.spread()], now()); const won = M.win === 0, k = won ? 0 : 1; txt(g, M.win === 2 ? 'A draw' : won ? 'The page is yours' : 'The rival’s page', W / 2, 40, 44, CRM, { f: SER }); M.decks[k].forEach((u, i) => unit(g, u, k, 220 + i * 92 + (i > 1 ? 152 : 0), 250, u === 'stag' ? 1.05 : 1.15, { flip: k, gold: M.folds[k][u], r: Math.sin(now() * 2 + i) * 0.04 })); g.fillStyle = 'rgba(251,241,220,.9)'; rr(g, 270, 278, 420, 118, 8); g.fill(); for (let i = 0; i < C.SEALS; i++) { seal(g, 306 + i * 38, 306, 15, 0, i >= M.seals[0]); seal(g, 654 - i * 38, 306, 15, 1, i >= M.seals[1]); }
        const L = [M.round + (M.round === 1 ? ' round' : ' rounds') + ' against ' + rivalName()]; if (res.unit) L.push('New troop: ' + U[res.unit].name + '!'); else if (res.chapter) L.push('Chapter finished!'); else if (res.page) L.push('Page ' + P.pages()[opt.stop] + ' of ' + C.PAGES + ' won'); else if (!won && M.win !== 2) L.push('Nothing lost. Turn back and try again.'); L.forEach((s, i) => txt(g, s, W / 2, 342 + i * 30, i ? 20 : 16, i ? RED : SOFT, i ? { f: SER } : { w: 600 }));
      }
      const inMatch = () => mode === 'match'; function back() { go(opt && opt.stop != null ? 'bind' : 'menu'); }
      if (rematch) begin(rematch); else layout();
      return {
        update(dt) { t += dt; msgT = Math.max(0, msgT - dt); if (mode === 'match') updMatch(dt); else menuKeys(); },
        render() { g = ctx.g; g.globalAlpha = 1; A.teams(KP.settings.data().video.colorblind === 'off' ? null : ctx.palette().team); layout(); ({ menu: drawMenu, quick: drawQuick, bind: drawBind, match: drawMatch, result: drawResult })[mode](); if (mode !== 'match') btns.forEach((b, i) => { if (b.label) plain(b, i === at); }); if (msgT > 0) { g.globalAlpha = cl(msgT * 3, 0, 1); g.fillStyle = 'rgba(28,14,30,.88)'; { const u = up(), y = u ? H / 2 : 238, w = u ? W - 60 : 380; rr(g, W / 2 - w / 2, y, w, u ? 60 : 44, 10); g.fill(); if (u) fit(msg, W / 2, y + 31, 25, CRM, w - 20, { f: SER }); else txt(g, msg, W / 2, 260, 18, CRM, { f: SER }); } g.globalAlpha = 1; } },
        touchIdle() {
          const fight = mode === 'match' && M && M.phase === 'fight', draft = mode === 'match' && M && M.phase === 'draft';
          const idle = fight ? [] : ['fast', 'skip'];
          if (!fight || intro > 0 || M.fight.called[0]) idle.push('rally');
          if (!draft) idle.push('peek');
          if (!draft || !M.swaps[0]) idle.push('swap');
          if (!draft || sel == null) idle.push('cancel', 'lineB', 'lineM', 'lineF');
          for (let i = draft ? M.hands[0].length : 0; i < 4; i++) idle.push('pick' + (i + 1));
          return idle;
        },
        touchCancel(code) { if (!code || code === '@press') drag = false; }, // leave the page selected without choosing a line
        tallNow: () => slimW(1040, 600), tallRows: () => -1, // (K11-V)
        onResize() { if (!(ctx.width > 0 && ctx.height > 0)) return; W = ctx.width; H = ctx.height; sand(); parts = []; drag = false; layout(); },
        inMatch, back, onPause() {}, onResume() {},
        padSpots: () => (btns.length ? btns.filter((b) => sel == null || !b.swap).map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h })) : null),
        dev: () => (mode === 'match' ? [{ label: 'Break a rival seal', fn: () => { M.seals[1] = Math.max(1, M.seals[1] - 1); return M.seals[1] + ' left'; } }, { label: 'Break one of yours', fn: () => { M.seals[0] = Math.max(1, M.seals[0] - 1); return M.seals[0] + ' left'; } }] : [{ label: 'Win the next page', fn: () => { const i = P.next(), a = P.pages(); a[i] = Math.min(C.PAGES, a[i] + 1); save.set('pages', a); return C.CHAPTERS[i].name + ' ' + a[i]; } }, { label: 'Finish every chapter', fn: () => { save.set('pages', C.CHAPTERS.map(() => C.PAGES)); return 'All 21 pages'; } }]),
        get test() { return { get M() { return M; }, get mode() { return mode; }, get btns() { return btns; }, get at() { return at; }, get sel() { return sel; }, get intro() { return intro; }, get clock() { return clock; }, set clock(v) { clock = v; }, get res() { return res; }, P, begin, go }; },
        destroy() { M = null; W = 960; H = 540; },
      };
    },
  });
})();
