/* Sandjar - the screens: the caravan road, the stall (pouring), the boosters, the cards, records. Rules: sim.js. Numbers: data.js.
   Levels: levels.js. Drawings: art.js. */
(function () {
  'use strict';
  const SJ = window.SJ, A = SJ.art, ID = 'sandjar', TAU = Math.PI * 2;
  let W = 960, H = 600; // (K11-U: taller than wide when a phone is held upright)
  const slimW = (h, min) => Math.max(min, Math.round(h / Math.max(1, (+globalThis.innerHeight - 150) / +globalThis.innerWidth || 1.78))); // (how wide to draw so a page h high fits)
  const { rr, txt, ell } = A, kf = (s) => KP.input.fill(s, ID), cl = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;
  const INK = '#3b2a1a', CREAM = '#efe0bf', EDGE = '#7a5a32', RED = '#8b1e1e', SOFT = '#6e5638';
  const BOOSTS = [['undo', 'Undo'], ['shake', 'Shake'], ['addjar', '+Jar'], ['restart', 'Start again']], KEYOF = { undo: 'undo', shake: 'shake', addjar: 'jar' };
  const sandName = (ch) => SJ.SANDS[ch][0];
  let rematch = null; // Restart in the pause menu plays the same level again
  KP.on('game:exit', () => { rematch = null; });

  KP.registerGame({
    id: ID, name: 'Sandjar', kind: 'mini', // (K6-R: moved from Progressive to Minigames)
    description: 'A tortoise at the desert market has mixed up her coloured sands. Pour them back so every jar holds one sand.',
    howTo: {
      goal: 'Sort the sand: pour until every jar holds one sand only. Then it is corked and sold. 60 levels on the Caravan Road.',
      steps: [
        'A jar holds 4 layers. Pick a jar (it lifts), then pick where to pour.',
        'Sand pours only onto the same sand, or into an empty jar. All the same sand on top pours at once, as much as fits.',
        'A jar with all 4 layers of one sand is corked and sold, and the coin goes to your purse when the level is done.',
        'Hard levels (the skull) wrap every layer under the top. Pour off the top to see what is under it. They pay x3.',
        'The tall urn holds 8 layers, but only of the sand on its flag. That sand has 8 layers, and only the urn can hold them all.',
        'Wet sand (the drop) pours one layer at a time.',
        'Boosters: Undo takes back a pour, Shake mixes the open jars again (always into a level you can still win), +Jar gives you an empty jar. You get 3 of each every level; presents and the shop give you more to keep.',
        'No pours left? Undo, add a jar, or start again. Nothing is ever lost, and there are no lives and no clock.',
        'A present waits every 5 levels. Your records open after 40 levels.',
      ],
      controls: [
        '[[pad:{pick}: pick a jar, then {pick} where to pour. Or drag one jar onto another.|Move to a jar and press {pick}, then do the same where to pour.]]',
        '{drop}: put the jar down (or go back).',
        '{undo}: undo. {shake}: shake. {addjar}: +Jar. {restart}: start again.',
        '[[pad:Keys only: {jar1} to {jar10} pick jars, or {up+down+left+right} and {choose}.|]]',
      ],
      tips: ['Fill an empty jar with one sand only. A mixed empty jar is a lost jar.', 'Undo is free on Easy levels: try things.', 'Stuck for a while? A hint pour glows after 20 seconds (you can turn it off in the gear menu).', 'Each sand has its own pattern too: dots, stripes, checks, zigzags and more.'],
    },
    width: W, height: H, hideHostTitle: true, subtitleBottom: '19%',
    icon: { rows: ['..CCCC..', '..GGGG..', '.G....G.', '.GRRRRG.', '.GBBBBG.', '.GYYYYG.', '.GRRRRG.', '..GGGG..'], palette: { C: '#8a5a2b', G: '#efe3c4', R: '#d9534a', B: '#4b6fd6', Y: '#f1c232' } },
    achievements: [
      { id: 'first', name: 'First Sale', desc: 'Finish a level.' },
      { id: 'hard', name: 'Under Wraps', desc: 'Finish a Hard level.' },
      { id: 'urn', name: 'Tall Order', desc: 'Fill the tall urn.' },
      { id: 'wet', name: 'Damp Day', desc: 'Finish a level of wet sand.' },
      { id: 'clean', name: 'Steady Hands', desc: 'Finish a Normal or Hard level without a booster.' },
      { id: 'oasis', name: 'Oasis Market', desc: 'Finish levels 1 to 20.' },
      { id: 'salt', name: 'Salt Flats', desc: 'Finish levels 21 to 40.' },
      { id: 'all', name: 'Glass Dunes', desc: 'Finish all 60 levels.', goal: 60 },
      { id: 'rich', name: 'Heavy Purse', desc: 'Have 1000 coins at once.' },
      { id: 'swift', name: 'Quick Hands', desc: 'Finish a level from level 8 on in under 30 seconds.', secret: true },
    ],
    uses: ['up', 'down', 'left', 'right', 'pause'],
    pad: { 2: 'undo', 3: 'shake', 4: 'addjar', 6: 'restart' },
    actions: [
      { id: 'pick', label: 'Pick a jar / pour / press a button', keys: ['Mouse0', null] },
      { id: 'drop', label: 'Put the jar down / go back', keys: ['Mouse2', 'Backspace'] },
      { id: 'choose', label: 'Pick the marked jar (keys) / choose', keys: ['Space', 'Enter'] },
      { id: 'undo', label: 'Undo', keys: ['KeyZ', 'KeyU'] },
      { id: 'shake', label: 'Shake', keys: ['KeyX', null] },
      { id: 'addjar', label: '+Jar', keys: ['KeyC', null] },
      { id: 'restart', label: 'Start again', keys: ['KeyR', null] },
    ].concat(Array.from({ length: 10 }, (_, i) => ({ id: 'jar' + (i + 1), label: 'Jar ' + (i + 1), keys: ['Digit' + ((i + 1) % 10), 'Numpad' + ((i + 1) % 10)] }))),
    progress(save) { const P = SJ.makeProgress({ get: save.get.bind(save), set() {} }), n = P.cleared(); return n ? (n >= SJ.LEVELS.length ? 'All ' + n + ' levels' : 'Level ' + P.next() + ' of ' + SJ.LEVELS.length) + ' · ' + P.data().coins + ' coins' : 'New game'; },

    create(ctx) {
      const inp = ctx.input, P = SJ.makeProgress(ctx.save), calm = () => !!ctx.reduceMotion, low = () => ctx.quality === 'low';
      let mode = 'road', over = null, t = 0, btns = [], at = 0, chap = 0, mx = -1, my = -1;
      let B = null, lvl = 0, sel = -1, drag = null, anim = null, later = [], kcur = -1, keys = false, idle = 0, hintMove = null, hintAsked = false;
      let secs = 0, used = false, winT = 0, res = null, parts = [], fly = [], pops = [], msg = '', msgT = 0, shake = 0, wob = {}, purseT = 0, happy = 0;
      const opts = () => P.data().opts;
      const tone = (f, d, type, v, o) => { if (opts().sound) ctx.audio.tone(Object.assign({ freq: f, dur: d || 0.08, type: type || 'triangle', vol: v || 0.06 }, o)); };
      const hiss = (d, v, f) => { if (opts().sound) ctx.audio.noise({ dur: d, vol: v, filter: f }); };
      const sfx = (n) => { if (opts().sound) ctx.audio.play(n, { caption: false }); };
      const music = () => { if (opts().music) ctx.audio.music.play(SJ.TUNE); else ctx.audio.music.stop(); };
      const say = (s) => { msg = s; msgT = 1.8; };
      const seller = (s) => ctx.say(s, { speaker: 'Sand-seller' });
      const met = (k) => { const m = ctx.save.get('met', []), a = Array.isArray(m) ? m : []; if (a.includes(k)) return true; ctx.save.set('met', a.concat(k)); return false; };

      /* ---------- where the jars stand ---------- */
      const tl = () => H > W, tallRowsOf = () => Math.max(2, Math.ceil(B.J.filter((_, i) => i !== B.M.urn).length / 4));
      function spotsTall() { // (K11-U) held upright: up to four jars a row, the urn in the corner
        const order = B.J.map((_, i) => i).filter((i) => i !== B.M.urn), urn = B.M.urn >= 0, left = 10, right = urn ? W - 92 : W - 10, n = tallRowsOf(), len = order.length, per = Math.ceil(len / n), step = (H - 200) / n, base = [], out = [];
        for (let k = 0; k < n; k++) { base.push(Math.round(104 + step * (k + 1) - Math.max(16, (step - 130) / 2))); const r = order.slice(Math.ceil(k * len / n), Math.ceil((k + 1) * len / n)), sp = Math.min(100, (right - left) / per), x0 = (left + right) / 2 - (sp * (r.length - 1)) / 2; r.forEach((i, j) => out.push({ i, x: x0 + j * sp, y: base[k], cap: SJ.CAP, sp })); }
        if (urn) out.push({ i: B.M.urn, x: W - 48, y: base[n - 1], cap: SJ.URN, urn: true });
        for (const s of out) { const h = A.jarH(s.cap), w = Math.min(A.JW + 24, s.sp || 99); s.r = { x: s.x - w / 2, y: s.y - h - 22, w, h: h + 34 }; }
        return { list: out, rows: n, base, left: 30, right: right - 20 };
      }
      function spots() {
        if (tl()) return spotsTall();
        const order = B.J.map((_, i) => i).filter((i) => i !== B.M.urn), n = order.length, urn = B.M.urn >= 0, left = 54, right = urn ? 788 : 906;
        const rows = n <= 7 ? [order] : [order.slice(0, Math.ceil(n / 2)), order.slice(Math.ceil(n / 2))], base = rows.length === 1 ? [440] : [294, 486], out = [];
        rows.forEach((r, k) => { const sp = Math.min(104, (right - left) / r.length), x0 = (left + right) / 2 - (sp * (r.length - 1)) / 2; r.forEach((i, j) => out.push({ i, x: x0 + j * sp, y: base[k], cap: SJ.CAP })); });
        if (urn) out.push({ i: B.M.urn, x: 868, y: base[base.length - 1], cap: SJ.URN, urn: true });
        for (const s of out) { const h = A.jarH(s.cap); s.r = { x: s.x - A.JW / 2 - 12, y: s.y - h - 22, w: A.JW + 24, h: h + 30 }; }
        return { list: out, rows: rows.length, base, left, right };
      }
      const spotOf = (L, i) => L.list.find((s) => s.i === i);
      const inR = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
      const jarAt = (x, y) => { const s = spots().list.find((q) => inR(q.r, x, y)); return s ? s.i : -1; };

      /* ---------- starting, leaving, winning ---------- */
      function begin(n) {
        const L = SJ.LEVELS[n - 1]; lvl = n; rematch = n; B = SJ.makeBoard(L, Object.assign({}, P.data().stock));
        mode = 'play'; over = null; sel = -1; drag = null; anim = null; later = []; kcur = -1; secs = 0; used = false; winT = 0; res = null; parts = []; fly = []; pops = []; wob = {}; touched(); layout(); music();
        hiss(0.3, 0.04, 1800);
        if (n === 1 && !P.cleared()) seller(kf('[[pad:Pick a jar, then pick where to pour.|Move to a jar, press {pick}, then do the same where to pour.]] Put each sand back in a jar of its own.'));
        else if (L.kind === 'hard' && !met('hard')) seller('These jars are wrapped. Pour off the top to see what is under it.');
        else if (L.urn && !met('urn')) seller('See the tall urn? It holds 8 layers, but only of the sand on its flag.');
        else if (L.wet && !met('wet')) seller('Wet sand today. It pours one layer at a time.');
      }
      function go(m) { if (m !== 'play') rematch = null; mode = m; over = null; at = 0; if (m === 'road') { chap = Math.max(0, SJ.chapterOf(lvl || P.next())); B = null; } layout(); if (m === 'road') { const i = btns.findIndex((b) => b.stop === (lvl || P.next())); if (i >= 0) at = i; } music(); }
      function touched() { idle = 0; hintMove = null; hintAsked = false; }
      function finishWin() {
        winT = 0; const L = SJ.LEVELS[lvl - 1]; P.setStock(B.stock); res = P.win(lvl, B.pours, secs);
        const st = KP.store.gameStats(ID); st.wins++; ctx.achieve('first'); if (L.kind === 'hard') ctx.achieve('hard'); if (L.wet) ctx.achieve('wet'); if (!used && L.kind !== 'easy') ctx.achieve('clean'); if (lvl >= 8 && secs < 30) ctx.achieve('swift');
        const done = (a, b) => { for (let k = a; k <= b; k++) if (!P.done(k)) return false; return true; }; if (done(1, 20)) ctx.achieve('oasis'); if (done(21, 40)) ctx.achieve('salt'); ctx.progress('all', P.cleared()); if (P.data().coins >= 1000) ctx.achieve('rich');
        KP.store.saveSoon(); if (KP.achievements.checkHub) KP.achievements.checkHub();
        over = 'win'; at = 0; layout(); sfx('win'); happy = 3;
        if (res.gift) [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', 0.06, { delay: 0.5 + i * 0.08 }));
      }

      /* ---------- pouring and the boosters ---------- */
      const topOf = (i) => B.J[i][B.J[i].length - 1];
      function why(a, b) { if (B.isCorked(b)) return 'That jar is sold'; if (b === B.M.urn && topOf(a) !== B.M.urnC) return 'The urn takes only ' + sandName(B.M.urnC); if (B.J[b].length >= B.M.caps[b]) return 'That jar is full'; return 'Only onto the same sand'; }
      function nope(i, s) { say(s); tone(150, 0.09, 'square', 0.035); if (opts().shake && !calm()) wob[i] = 0.35; }
      function tap(i) {
        if (!B || B.over || over) return;
        if (anim) endAnim();
        if (over) return;
        if (sel < 0) { if (B.J[i].length && !B.isCorked(i)) { sel = i; tone(520, 0.05); } else nope(i, B.isCorked(i) ? 'That jar is sold' : 'That jar is empty'); return; }
        if (sel === i) { sel = -1; tone(380, 0.04); return; }
        if (B.can(sel, i)) { const a = sel, c = topOf(a), n = B.pour(a, i); anim = { a, b: i, n, c, t: 0, d: SJ.TIME.pour + 0.07 * n }; sel = -1; touched(); heard(); return; }
        nope(i, why(sel, i)); sel = B.J[i].length && !B.isCorked(i) ? i : -1;
      }
      function endAnim() { if (!anim) return; anim = null; const l = later; later = []; for (const e of l) fire(e); if (!B.over && B.stuck() && !over) { over = 'stuck'; at = 0; layout(); tone(220, 0.25, 'sine', 0.05); seller('No pours left. Nothing is lost: undo, add a jar, or start again.'); } }
      function heard() {
        for (const e of B.events.splice(0)) {
          if (e.type === 'pour') { hiss(0.2 + 0.08 * e.n, 0.05, 2400); tone(300 + e.n * 40, 0.06, 'sine', 0.025, { delay: 0.15 }); }
          else if (e.type === 'cork' || e.type === 'reveal' || e.type === 'win') (anim ? later.push(e) : fire(e));
          else if (e.type === 'undo') tone(440, 0.07, 'triangle', 0.05, { slide: -120 });
          else if (e.type === 'shake') { hiss(0.45, 0.07, 900); if (!calm()) for (let i = 0; i < B.J.length; i++) wob[i] = 0.5; }
          else if (e.type === 'jar') { tone(880, 0.08, 'sine', 0.05); tone(1320, 0.12, 'sine', 0.04, { delay: 0.06 }); }
          else if (e.type === 'restart') hiss(0.3, 0.04, 1800);
        }
      }
      function fire(e) {
        const L = spots(), s = spotOf(L, e.i);
        if (e.type === 'cork' && s) { const y = s.y - A.jarH(s.cap); burst(10, s.x, y, ['#ffe7a6', '#f4c542', SJ.SANDS[e.c][1]], 160); fly.push({ x: s.x, y: y - 10, t: 0 }); pops.push({ x: s.x, y: y - 30, t: 0, s: 'Sold!' }); tone(988, 0.1, 'triangle', 0.05); tone(1319, 0.16, 'triangle', 0.05, { delay: 0.08 }); if (e.i === B.M.urn) ctx.achieve('urn'); }
        if (e.type === 'reveal' && s) { const y = s.y - 2 - A.LH * (B.J[e.i].length - 0.5); burst(14, s.x, y, ['#fff6d0', SJ.SANDS[e.c][1], '#ffffff'], 120); tone(1175, 0.12, 'sine', 0.04); }
        if (e.type === 'win') { winT = 0.001; burst(50, W / 2, H / 2, ['#f4c542', '#ffe7a6', '#d9534a', '#4b6fd6', '#8fc93a'], 420); }
      }
      const burst = (n, x, y, cols, v) => { if (low()) n = Math.ceil(n / 3); for (let i = 0; i < n && parts.length < 260; i++) parts.push({ x, y, vx: (Math.random() - 0.5) * v, vy: (Math.random() - 0.8) * v, a: 0.6 + Math.random() * 0.5, r: 1.5 + Math.random() * 2.5, c: cols[i % cols.length] }); };
      function boost(k) {
        if (!B || B.over) return;
        if (anim) endAnim();
        if (k === 'restart') { B.restart(); sel = -1; secs = 0; used = false; touched(); over = null; heard(); layout(); return; }
        const key = KEYOF[k], from = B.from(key), name = k === 'addjar' ? '+Jar' : k[0].toUpperCase() + k.slice(1);
        if (k === 'undo' && !B.hist.length) { say('Nothing to undo yet'); return; }
        if (k === 'addjar' && B.extra >= SJ.BOOST.per) { say('No room for more jars'); return; }
        if (!from) { say('No ' + name + ' left. More come from presents and the shop.'); tone(150, 0.09, 'square', 0.035); return; }
        const ok = k === 'undo' ? B.undo() : k === 'shake' ? B.shake() : B.addJar();
        if (!ok) { say(k === 'shake' ? 'The sand will not mix any better' : 'You can’t do that now'); return; }
        if (from === 'stock') P.setStock(B.stock);
        if (from !== 'free') used = true;
        sel = -1; touched(); heard(); if (over === 'stuck') { over = null; layout(); }
      }

      /* ---------- buttons ---------- */
      const button = (label, x, y, w, h, fn, o) => btns.push(Object.assign({ label, x, y, w, h, fn }, o));
      function layout() {
        btns = [];
        if (tl()) { layoutTall(); if (at >= btns.length) at = 0; return; }
        if (mode === 'road') {
          const n0 = SJ.CHAPTERS[chap][1];
          for (let k = 0; k < 20; k++) { const n = n0 + k, [x, y] = stopXY(k); button(String(n), x - 34, y - 26, 68, 52, () => { if (P.open(n)) begin(n); else { say('Finish level ' + (n - 1) + ' first'); tone(150, 0.1, 'square', 0.04); } }, { stop: n, off: !P.open(n) }); }
          button('', 334, 50, 44, 40, () => { chap = Math.max(0, chap - 1); layout(); }, { arrow: -1, off: chap === 0 }); button('', 896, 50, 44, 40, () => { chap = Math.min(SJ.CHAPTERS.length - 1, chap + 1); layout(); }, { arrow: 1, off: chap === SJ.CHAPTERS.length - 1 });
          const nx = P.next(); button(P.cleared() >= SJ.LEVELS.length ? 'Play again' : 'Play level ' + nx, 26, 236, 278, 58, () => begin(nx), { big: 1 });
          [['undo', 'Undo'], ['shake', 'Shake'], ['jar', '+Jar']].forEach(([k, l], i) => button(l, 26 + i * 94, 368, 86, 62, () => { if (P.buy(k)) { tone(988, 0.1); sfx('coin'); say('One more ' + l + ' for your stock'); } else { say(P.data().stock[k] >= SJ.BOOST.max ? 'Your ' + l + ' stock is full' : 'Not enough coins'); tone(150, 0.1, 'square', 0.04); } }, { shop: k }));
          button('Records', 26, 462, 278, 46, () => { if (P.records()) go('records'); else { say('Records open after ' + SJ.RECORDS + ' levels'); tone(150, 0.1, 'square', 0.04); } }, { off: !P.records(), note: P.records() ? 'your best pours and times' : 'open after ' + SJ.RECORDS + ' levels (' + P.cleared() + ' done)' });
        }
        if (mode === 'records') button('Back', 40, 540, 140, 42, () => go('road'));
        if (mode === 'play') {
          if (!over) { BOOSTS.forEach(([k, l], i) => button(l, 300 + i * 96, 532, 86, 56, () => boost(k), { boost: k })); button('', 900, 52, 44, 44, () => { over = 'set'; at = 0; layout(); }, { gear: 1 }); }
          if (over === 'set') {
            [['sound', 'Sounds'], ['music', 'Music'], ['shake', 'Wobble on a wrong pour'], ['hint', 'Hint after 20 s stuck']].forEach(([k, l], i) => button(l, 330, 170 + i * 58, 300, 48, () => { P.setOpt(k, !opts()[k]); if (k === 'music') music(); tone(600, 0.05); }, { opt: k }));
            button('Back to the stall', 330, 410, 300, 48, () => { over = null; layout(); }, { big: 1 }); button('Leave this level', 330, 466, 300, 44, () => go('road'));
          }
          if (over === 'stuck') { button('Undo', 312, 330, 160, 52, () => boost('undo'), { boost: 'undo' }); button('+Jar', 488, 330, 160, 52, () => boost('addjar'), { boost: 'addjar' }); button('Start again', 312, 394, 336, 52, () => boost('restart'), { big: 1 }); }
          if (over === 'win') { const n = lvl; if (n < SJ.LEVELS.length) button('Next level', 320, 400, 320, 56, () => begin(n + 1), { big: 1 }); button('Again', 320, 466, 152, 44, () => begin(n)); button('The road', 488, 466, 152, 44, () => go('road')); if (n >= SJ.LEVELS.length) btns[0].x = 488; }
        }
        if (at >= btns.length) at = 0;
      }
      const buyOne = (k, l) => { if (P.buy(k)) { tone(988, 0.1); sfx('coin'); say('One more ' + l + ' for your stock'); } else { say(P.data().stock[k] >= SJ.BOOST.max ? 'Your ' + l + ' stock is full' : 'Not enough coins'); tone(150, 0.1, 'square', 0.04); } };
      const topY = () => Math.max(0, Math.round((H - 876) / 2)), cardAt = () => (tl() ? [Math.round(W / 2 - 480), Math.round(H / 2 - 315)] : [0, 0]); // (where the cards are drawn)
      function layoutTall() { // (K11-U) held upright: the same buttons, bigger and under each other
        const o = topY(), w = W - 20;
        if (mode === 'road') {
          const n0 = SJ.CHAPTERS[chap][1], nx = P.next();
          for (let k = 0; k < 20; k++) { const n = n0 + k, [x, y] = stopXY(k); button(String(n), x - 44, y - 28, 88, 56, () => { if (P.open(n)) begin(n); else { say('Finish level ' + (n - 1) + ' first'); tone(150, 0.1, 'square', 0.04); } }, { stop: n, off: !P.open(n) }); }
          button('', 20, o + 176, 64, 52, () => { chap = Math.max(0, chap - 1); layout(); }, { arrow: -1, off: chap === 0 }); button('', W - 84, o + 176, 64, 52, () => { chap = Math.min(SJ.CHAPTERS.length - 1, chap + 1); layout(); }, { arrow: 1, off: chap === SJ.CHAPTERS.length - 1 });
          button(P.cleared() >= SJ.LEVELS.length ? 'Play again' : 'Play level ' + nx, 10, o + 92, w, 64, () => begin(nx), { big: 1 });
          [['undo', 'Undo'], ['shake', 'Shake'], ['jar', '+Jar']].forEach(([k, l], i) => button(l, 10 + i * (w + 8) / 3, o + 722, (w - 16) / 3, 72, () => buyOne(k, l), { shop: k }));
          button('Records', 10, o + 808, w, 60, () => { if (P.records()) go('records'); else { say('Records open after ' + SJ.RECORDS + ' levels'); tone(150, 0.1, 'square', 0.04); } }, { off: !P.records(), note: P.records() ? 'your best pours and times' : 'open after ' + SJ.RECORDS + ' levels (' + P.cleared() + ' done)' });
        }
        if (mode === 'records') button('Back', 16, H - 74, 170, 60, () => go('road'));
        if (mode === 'play') {
          const [dx, dy] = cardAt(), b = (l, x, y, bw, h, fn, q) => button(l, x + dx, y + dy, bw, h, fn, q), cw = (w - 24) / 4;
          if (!over) { BOOSTS.forEach(([k, l], i) => button(k === 'restart' ? 'Restart' : l, 10 + i * (cw + 8), H - 72, cw, 62, () => boost(k), { boost: k })); button('', W - 60, 8, 52, 52, () => { over = 'set'; at = 0; layout(); }, { gear: 1 }); }
          if (over === 'set') { [['sound', 'Sounds'], ['music', 'Music'], ['shake', 'Wobble on a wrong pour'], ['hint', 'Hint after 20 s stuck']].forEach(([k, l], i) => b(l, 320, 168 + i * 58, 320, 50, () => { P.setOpt(k, !opts()[k]); if (k === 'music') music(); tone(600, 0.05); }, { opt: k })); b('Back to the stall', 320, 404, 320, 54, () => { over = null; layout(); }, { big: 1 }); b('Leave this level', 320, 466, 320, 52, () => go('road')); }
          if (over === 'stuck') { b('Undo', 312, 326, 160, 58, () => boost('undo'), { boost: 'undo' }); b('+Jar', 488, 326, 160, 58, () => boost('addjar'), { boost: 'addjar' }); b('Start again', 312, 396, 336, 58, () => boost('restart'), { big: 1 }); }
          if (over === 'win') { const n = lvl, more = n < SJ.LEVELS.length; if (more) b('Next level', 312, 392, 336, 60, () => begin(n + 1), { big: 1 }); b('Again', more ? 312 : 488, 464, 160, 52, () => begin(n)); b('The road', more ? 488 : 312, 464, 160, 52, () => go('road')); }
        }
      }
      function stopXY(k) { if (tl()) { const r = Math.floor(k / 4), c = k % 4; return [Math.round(W / 2 + ((r % 2 ? 3 - c : c) - 1.5) * ((W - 40) / 4)), topY() + 282 + r * 82]; } const r = Math.floor(k / 5), c = k % 5, cc = r % 2 ? 4 - c : c; return [418 + cc * 112, 160 + r * 104]; }
      function nav(dx, dy) { const a = btns[at]; if (!a) return; const cx = a.x + a.w / 2, cy = a.y + a.h / 2; let best = -1, bs = Infinity; btns.forEach((b, i) => { if (i === at) return; const ox = b.x + b.w / 2 - cx, oy = b.y + b.h / 2 - cy, ahead = ox * dx + oy * dy, off = Math.abs(dx ? oy : ox); if (ahead < 5) return; const s = ahead + off * 2.5; if (s < bs) { bs = s; best = i; } }); if (best >= 0) { at = best; tone(440, 0.03); } }
      const dirs = () => [(inp.wasPressed('right') ? 1 : 0) - (inp.wasPressed('left') ? 1 : 0), (inp.wasPressed('down') ? 1 : 0) - (inp.wasPressed('up') ? 1 : 0)];
      const btnAt = (x, y) => btns.findIndex((b) => inR(b, x, y));
      function updButtons() { // menus, cards: the mouse, arrows and choose
        const mo = inp.mouse, o = mo.inside ? btnAt(mo.x, mo.y) : -1;
        if (Math.abs(mo.x - mx) + Math.abs(mo.y - my) > 1.5) { mx = mo.x; my = mo.y; if (o >= 0) at = o; }
        const [dx, dy] = dirs(); if (dx || dy) nav(dx, dy);
        if (inp.wasPressed('pick') && o >= 0) { at = o; btns[o].fn(); return true; }
        if (inp.wasPressed('choose') && btns[at]) { btns[at].fn(); return true; }
        return false;
      }

      /* ---------- every frame ---------- */
      function updFx(dt) {
        for (const p of parts) { p.a -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt; } parts = parts.filter((p) => p.a > 0);
        for (const f of fly) f.t += dt * 1.4; const got = fly.filter((f) => f.t >= 1).length; if (got) { purseT = 0.3; tone(1568, 0.06, 'square', 0.025); } fly = fly.filter((f) => f.t < 1);
        for (const p of pops) p.t += dt; pops = pops.filter((p) => p.t < 1.1); for (const k in wob) if ((wob[k] -= dt) <= 0) delete wob[k];
        msgT = Math.max(0, msgT - dt); shake = Math.max(0, shake - dt * 20); purseT = Math.max(0, purseT - dt); happy = Math.max(0, happy - dt);
      }
      function updPlay(dt) {
        if (over) { if (inp.wasPressed('drop') && over !== 'win') { over = null; layout(); return; } if (over === 'stuck' || over === 'set') { if (inp.wasPressed('undo')) return boost('undo'); if (inp.wasPressed('addjar')) return boost('addjar'); if (inp.wasPressed('restart')) return boost('restart'); } updButtons(); return; }
        if (!B.over) secs += dt;
        if (anim && (anim.t += dt) >= anim.d) endAnim();
        if (winT && !anim && (winT += dt) > 1) { finishWin(); return; }
        idle += anim || B.over ? 0 : dt;
        if (opts().hint && idle > SJ.HINT && !hintAsked && !B.over) { hintAsked = true; hintMove = B.hint(); if (!hintMove) say(B.hintCapped ? 'No hint this time. Try Undo or Shake.' : 'No way through from here. Try Undo or Shake.'); }
        for (const [k] of BOOSTS) if (inp.wasPressed(k)) { boost(k); return; }
        const L = spots(), mo = inp.mouse;
        if (Math.abs(mo.x - mx) + Math.abs(mo.y - my) > 1.5) { mx = mo.x; my = mo.y; keys = false; const b = btnAt(mo.x, mo.y); if (b >= 0) at = b; }
        for (let k = 1; k <= 10; k++) if (inp.wasPressed('jar' + k)) { const s = L.list[k - 1]; if (s) { kcur = k - 1; tap(s.i); } return; }
        const [dx, dy] = dirs();
        if (dx || dy) { keys = true; if (kcur < 0 || kcur >= L.list.length) kcur = 0; else { const a = L.list[kcur]; let best = -1, bs = Infinity; L.list.forEach((b, i) => { if (i === kcur) return; const ox = b.x - a.x, oy = b.y - a.y, ahead = ox * dx + oy * dy, off = Math.abs(dx ? oy : ox); if (ahead < 5) return; const s = ahead + off * 2.5; if (s < bs) { bs = s; best = i; } }); if (best >= 0) kcur = best; } tone(440, 0.03); }
        if (inp.wasPressed('choose') && kcur >= 0 && L.list[kcur]) tap(L.list[kcur].i);
        if (inp.wasPressed('drop') && sel >= 0) { sel = -1; tone(380, 0.04); }
        if (inp.wasPressed('pick')) { const b = btnAt(mo.x, mo.y); if (b >= 0) { btns[b].fn(); return; } const i = jarAt(mo.x, mo.y); if (i >= 0) drag = { i, x: mo.x, y: mo.y, moved: false, sel }; else if (sel >= 0) { sel = -1; tone(380, 0.04); } }
        if (drag) {
          if (!drag.moved && Math.hypot(mo.x - drag.x, mo.y - drag.y) > 12) { drag.moved = true; if (anim) endAnim(); if (B.J[drag.i].length && !B.isCorked(drag.i)) sel = drag.i; }
          if (!inp.isDown('pick')) { const d = drag; drag = null; if (!d.moved) tap(d.i); else if (sel === d.i) { const to = jarAt(mo.x, mo.y); if (to >= 0 && to !== d.i) tap(to); else { sel = -1; tone(380, 0.04); } } }
        }
      }

      /* ---------- drawing ---------- */
      let g = null;
      const panel = (x, y, w, h, r) => { g.fillStyle = 'rgba(0,0,0,.3)'; rr(g, x + 3, y + 6, w, h, r || 14); g.fill(); g.fillStyle = CREAM; rr(g, x, y, w, h, r || 14); g.fill(); g.strokeStyle = EDGE; g.lineWidth = 3; g.stroke(); };
      function gear(x, y, on) { g.save(); g.translate(x, y); g.fillStyle = on ? '#fff3cf' : CREAM; g.strokeStyle = on ? '#f4c542' : EDGE; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 20, 0, TAU); g.fill(); g.stroke(); g.fillStyle = EDGE; for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * TAU / 8); g.fillRect(-3, -13, 6, 6); g.restore(); } ell(g, EDGE, 0, 0, 9); ell(g, on ? '#fff3cf' : CREAM, 0, 0, 4); g.restore(); }
      function boostIcon(k, x, y) {
        g.strokeStyle = INK; g.fillStyle = INK; g.lineWidth = 3; g.lineCap = 'round';
        if (k === 'undo') { g.beginPath(); g.arc(x, y + 2, 9, -Math.PI * 0.95, Math.PI * 0.5); g.stroke(); g.beginPath(); g.moveTo(x - 14, y - 4); g.lineTo(x - 8, y + 4); g.lineTo(x - 3, y - 5); g.fill(); }
        if (k === 'shake') { g.save(); g.translate(x, y + 12); g.scale(0.24, 0.24); A.jar(g, -14, 0, 'ab', 0, { tilt: -0.3 }); A.jar(g, 30, 0, 'ba', 0, { tilt: 0.3 }); g.restore(); }
        if (k === 'addjar') { g.beginPath(); g.moveTo(x - 9, y); g.lineTo(x + 9, y); g.moveTo(x, y - 9); g.lineTo(x, y + 9); g.stroke(); }
        if (k === 'restart') { g.beginPath(); g.arc(x, y, 9, -Math.PI * 0.3, Math.PI * 1.5); g.stroke(); g.beginPath(); g.moveTo(x + 4, y - 14); g.lineTo(x + 11, y - 6); g.lineTo(x + 1, y - 4); g.fill(); }
        g.lineCap = 'butt';
      }
      function drawBtns() {
        btns.forEach((b, i) => {
          const mo = inp.mouse, hot = mode !== 'play' || over ? i === at : (mo.inside && !keys && inR(b, mo.x, mo.y)); g.globalAlpha = b.off ? 0.5 : 1;
          if (b.stop) return drawStop(b, hot);
          if (b.gear) { gear(b.x + b.w / 2, b.y + b.h / 2, hot); g.globalAlpha = 1; return; }
          if (b.arrow) { g.fillStyle = hot ? '#fff3cf' : CREAM; rr(g, b.x, b.y, b.w, b.h, 10); g.fill(); g.strokeStyle = hot ? '#f4c542' : EDGE; g.lineWidth = 3; g.stroke(); g.fillStyle = INK; g.beginPath(); const cx = b.x + b.w / 2, cy = b.y + b.h / 2; g.moveTo(cx + b.arrow * 9, cy); g.lineTo(cx - b.arrow * 7, cy - 10); g.lineTo(cx - b.arrow * 7, cy + 10); g.fill(); g.globalAlpha = 1; return; }
          g.fillStyle = 'rgba(0,0,0,.35)'; rr(g, b.x, b.y + 4, b.w, b.h, 12); g.fill();
          g.fillStyle = b.big ? (hot ? '#ffe28a' : '#f4c542') : hot ? '#fff3cf' : '#f0d6a0'; rr(g, b.x, b.y, b.w, b.h, 12); g.fill(); g.strokeStyle = hot ? '#fff' : EDGE; g.lineWidth = hot ? 3.5 : 2.5; g.stroke();
          if (b.boost) {
            const k = KEYOF[b.boost], cnt = k && B ? B.count(k) : null; boostIcon(b.boost, b.x + b.w / 2, b.y + 20 + (tl() ? 4 : 0)); txt(g, b.label, b.x + b.w / 2, b.y + b.h - 12, tl() ? 15 : 12, INK, { w: 800 });
            if (cnt != null) { const free = cnt === Infinity; g.fillStyle = cnt ? RED : '#8a7a66'; rr(g, b.x + b.w - (free ? 34 : 22), b.y - 8, free ? 40 : 28, 20, 10); g.fill(); txt(g, free ? 'free' : String(Math.min(cnt, 99)), b.x + b.w - (free ? 14 : 8), b.y + 2, 11, '#fff', { w: 900 }); }
          } else if (b.shop && tl()) {
            boostIcon(b.shop === 'jar' ? 'addjar' : b.shop, b.x + 26, b.y + 24); txt(g, b.label, b.x + 88, b.y + 24, 20, INK, { w: 800 }); A.coin(g, b.x + 20, b.y + 53, 8); txt(g, SJ.SHOP[b.shop] + ' · have ' + P.data().stock[b.shop], b.x + 33, b.y + 54, 15, SOFT, { w: 800, a: 'left' });
          } else if (b.shop) {
            boostIcon(b.shop === 'jar' ? 'addjar' : b.shop, b.x + 22, b.y + 22); txt(g, b.label, b.x + 56, b.y + 22, 13, INK, { w: 800 }); A.coin(g, b.x + 24, b.y + 47, 7); txt(g, String(SJ.SHOP[b.shop]), b.x + 52, b.y + 47, 13, INK, { w: 800 });
          } else if (b.opt) {
            const v = opts()[b.opt]; txt(g, b.label, b.x + 18, b.y + b.h / 2, 16, INK, { a: 'left' }); g.fillStyle = v ? '#5fa83a' : '#a89a86'; rr(g, b.x + b.w - 66, b.y + 12, 50, 24, 12); g.fill(); ell(g, '#fff', b.x + b.w - (v ? 28 : 54), b.y + 24, 9); txt(g, v ? 'on' : 'off', b.x + b.w - (v ? 52 : 30), b.y + 24, 10, '#fff', { w: 900 });
          } else { txt(g, b.label, b.x + b.w / 2, b.y + b.h / 2 - (b.note ? 8 : 0), (b.big ? 22 : 17) + (tl() ? 3 : 0), INK, { w: 800, f: b.big ? A.SER : A.UI }); if (b.note) txt(g, b.note, b.x + b.w / 2, b.y + b.h / 2 + 12 + (tl() ? 3 : 0), tl() ? 15 : 11, SOFT, { w: 600 }); }
          g.globalAlpha = 1;
        });
      }
      function drawStop(b, hot) {
        const n = b.stop, L = SJ.LEVELS[n - 1], d = P.data(), done = !!d.best[n], now = n === P.next() && !done, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
        g.globalAlpha = 1; if (now && !calm()) { g.fillStyle = 'rgba(255,215,106,' + (0.35 + 0.2 * Math.sin(t * 4)) + ')'; rr(g, b.x - 6, b.y - 6, b.w + 12, b.h + 12, 16); g.fill(); }
        g.fillStyle = 'rgba(0,0,0,.3)'; rr(g, b.x + 2, b.y + 5, b.w, b.h, 12); g.fill();
        g.fillStyle = b.off ? '#a8977d' : done ? '#5fa83a' : L.kind === 'hard' ? '#7a2b2b' : CREAM; rr(g, b.x, b.y, b.w, b.h, 12); g.fill(); g.strokeStyle = hot ? '#fff' : now ? '#f4c542' : EDGE; g.lineWidth = hot || now ? 4 : 2.5; g.stroke();
        const ink = b.off ? '#5e5244' : done || L.kind === 'hard' ? '#fff' : INK; txt(g, String(n), cx, cy - (done ? 7 : 0), 20, ink, { w: 900 });
        if (done) txt(g, d.best[n] + ' pours', cx, cy + 13, tl() ? 14 : 10, '#eaffd8', { w: 700 });
        if (b.off) { g.strokeStyle = '#5e5244'; g.lineWidth = 2; g.beginPath(); g.arc(cx + 22, cy - 16, 5, Math.PI, 0); g.stroke(); g.fillStyle = '#5e5244'; g.fillRect(cx + 15, cy - 16, 14, 10); }
        if (L.kind === 'hard') A.skull(g, b.x + 6, b.y + 4, 16); if (L.wet) A.drop(g, b.x + 6, b.y + 6, 16); if (L.urn) A.urnIcon(g, b.x + 6, b.y + 6, 18);
        if (SJ.giftFor(n)) A.present(g, b.x + b.w + 2, b.y + b.h - 2, 18, d.gifts.includes(n));
        if (now) A.camel(g, cx - 4, b.y - 18, t, calm());
      }
      const drawParts = () => { for (const p of parts) { g.globalAlpha = Math.min(1, p.a * 2); g.fillStyle = p.c; g.fillRect(p.x, p.y, p.r * 1.6, p.r * 1.6); } g.globalAlpha = 1; };
      function purse(x, y) { const d = P.data(); g.fillStyle = '#3b2a1a'; rr(g, x, y, 128, 34, 17); g.fill(); const s = 1 + purseT; g.save(); g.translate(x + 18, y + 17); g.scale(s, s); A.coin(g, 0, 0, 10); g.restore(); txt(g, d.coins.toLocaleString('en-GB'), x + 76, y + 18, 15, '#ffe7a6', { w: 800 }); }
      const wrap = (s, n) => s.split(' ').reduce((a, w) => { if (a.length && (a[a.length - 1] + ' ' + w).length <= n) a[a.length - 1] += ' ' + w; else a.push(w); return a; }, []);
      function toast(y) { if (msgT <= 0) return; if (tl()) { const L = wrap(msg, 30), w = Math.max(...L.map((s) => s.length)) * 10 + 36, h = L.length * 22 + 14; g.globalAlpha = Math.min(1, msgT * 3); g.fillStyle = 'rgba(40,20,10,.92)'; rr(g, W / 2 - w / 2, H - 92 - h, w, h, 14); g.fill(); L.forEach((s, i) => txt(g, s, W / 2, H - 74 - h + i * 22, 18, '#ffe7a6')); g.globalAlpha = 1; return; } g.globalAlpha = Math.min(1, msgT * 3); g.font = '700 16px ' + A.UI; const w = g.measureText(msg).width + 36; g.fillStyle = 'rgba(40,20,10,.88)'; rr(g, W / 2 - w / 2, y, w, 34, 17); g.fill(); txt(g, msg, W / 2, y + 17, 16, '#ffe7a6'); g.globalAlpha = 1; }

      function levelText(n, sep) { const L = SJ.LEVELS[n - 1], d = P.data(), best = d.best[n], gift = SJ.giftFor(n); return 'Level ' + n + ' · ' + SJ.KINDS[L.kind].name + (L.kind === 'hard' ? ' x3' : '') + ' · ' + SJ.sandsIn(L) + ' sands' + (L.urn ? ' · tall urn' : '') + (L.wet ? ' · wet sand' : '') + (best ? ' · best ' + best + ' pours' : '') + (gift && !d.gifts.includes(n) ? ' · a present' : ''); }
      function roadTall() {
        const o = topY(); A.bazaar(g, W, H, t, calm()); panel(10, o + 8, W - 20, 76, 16); A.tortoise(g, 62, o + 66, t, happy > 0 ? 1 : 0, calm()); txt(g, 'Sandjar', 222, o + 47, 42, '#c8463a', { w: 900, f: A.SER, st: '#fff3cf', lw: 6 }); purse(W - 148, o + 30);
        g.fillStyle = 'rgba(243,217,164,.94)'; rr(g, 10, o + 166, W - 20, 512, 16); g.fill(); g.strokeStyle = EDGE; g.lineWidth = 3; g.stroke();
        g.strokeStyle = '#a5763e'; g.lineWidth = 12; g.lineCap = 'round'; g.setLineDash([2, 14]); g.beginPath(); for (let k = 0; k < 20; k++) { const [x, y] = stopXY(k); if (k) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); g.setLineDash([]); g.lineCap = 'butt';
        const [name, a, b] = SJ.CHAPTERS[chap]; txt(g, name, W / 2, o + 192, 27, INK, { w: 900, f: A.SER }); txt(g, 'levels ' + a + '–' + b, W / 2, o + 219, 16, SOFT, { w: 700 });
        drawBtns(); const s = btns[at], n = s && s.stop ? s.stop : P.next(); txt(g, levelText(n), W / 2, o + 660, levelText(n).length > 52 ? 13 : 16, INK, { w: 700 });
        txt(g, 'The shop: one more for your stock', W / 2, o + 702, 17, '#ffe7a6', { w: 700, st: 'rgba(40,20,10,.7)', lw: 4 });
        drawParts(); toast();
      }
      function recordsTall() {
        A.bazaar(g, W, H, t, calm()); panel(8, 8, W - 16, H - 16, 16); txt(g, 'Your records', W / 2, 42, 34, '#c8463a', { w: 900, f: A.SER });
        const d = P.data(), ns = Object.keys(d.best).map(Number), sum = ns.reduce((s, n) => s + d.best[n], 0), tm = Object.values(d.time).reduce((s, v) => s + v, 0), hard = ns.filter((n) => SJ.LEVELS[n - 1].kind === 'hard').length, clock = (s) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
        txt(g, ns.length + ' levels · ' + sum + ' pours in all · ' + clock(tm), W / 2, 78, 17, SOFT, { w: 700 }); txt(g, hard + ' Hard levels · ' + d.earned.toLocaleString('en-GB') + ' coins earned', W / 2, 101, 17, SOFT, { w: 700 });
        const cw = (W - 32) / 6, ch = Math.min(68, (H - 208) / 10);
        for (let n = 1; n <= SJ.LEVELS.length; n++) { const i = n - 1, x = 18 + (i % 6) * cw, y = 120 + Math.floor(i / 6) * ch, L = SJ.LEVELS[i]; g.fillStyle = d.best[n] ? '#fdf3dc' : 'rgba(0,0,0,.06)'; rr(g, x, y, cw - 6, ch - 6, 8); g.fill(); g.strokeStyle = L.kind === 'hard' ? '#8b1e1e' : '#c9ac7a'; g.lineWidth = 1.5; g.stroke(); txt(g, String(n), x + 13, y + 13, 13, SOFT, { w: 800 }); if (d.best[n]) { txt(g, d.best[n] + '', x + cw / 2 + 4, y + ch / 2 - 9, 22, INK, { w: 900 }); txt(g, (d.time[n] ? clock(d.time[n]) : '–') + ' · ' + L.moves, x + cw / 2 - 3, y + ch - 18, 13, SOFT, { w: 600 }); } else txt(g, '–', x + cw / 2 - 3, y + ch / 2, 18, '#a89a86'); }
        ['Big: your fewest pours.', 'Small: best time · the solver’s pours.'].forEach((s, i) => txt(g, s, W / 2 + 92, H - 54 + i * 22, 15, SOFT, { w: 600 })); drawBtns();
      }
      function headTall(Lv) { // the level, the purse; the gear is a button
        g.fillStyle = CREAM; rr(g, 8, 8, 146, 52, 12); g.fill(); g.strokeStyle = EDGE; g.lineWidth = 3; g.stroke(); let tx = 98;
        txt(g, 'Level ' + lvl, 18, 27, 19, INK, { w: 900, f: A.SER, a: 'left' }); txt(g, 'Pours ' + B.pours, 18, 47, 14, SOFT, { w: 800, a: 'left' });
        if (Lv.kind === 'hard') { ell(g, RED, tx + 6, 26, 12); A.skull(g, tx + 6, 28, 16); txt(g, 'x3', tx + 32, 27, 15, RED, { w: 900 }); } if (Lv.wet) A.drop(g, tx + 38, 46, 18); if (Lv.kind === 'easy') txt(g, 'Easy', tx + 26, 28, 15, '#3f7a2a', { w: 900 }); purse(W - 200, 17);
      }
      function drawRoad() {
        if (tl()) { roadTall(); return; }
        A.bazaar(g, W, H, t, calm());
        panel(14, 56, 304, 530, 16); txt(g, 'Sandjar', 166, 104, 46, '#c8463a', { w: 900, f: A.SER, st: '#fff3cf', lw: 6 }); txt(g, 'Pour the sand back where it belongs.', 166, 140, 13, SOFT, { w: 600 });
        A.tortoise(g, 76, 200, t, happy > 0 ? 1 : 0, calm()); purse(176, 186);
        const d = P.data(); txt(g, 'Your own boosters', 166, 320, 14, INK, { w: 800 }); txt(g, 'Undo ' + d.stock.undo + ' · Shake ' + d.stock.shake + ' · +Jar ' + d.stock.jar, 166, 342, 13, SOFT, { w: 700 });
        txt(g, 'The shop: one more for your stock', 166, 446, 11, SOFT, { w: 600 });
        // the road
        g.fillStyle = 'rgba(243,217,164,.92)'; rr(g, 330, 44, 618, 542, 16); g.fill(); g.strokeStyle = EDGE; g.lineWidth = 3; g.stroke();
        const r = SJ.rng(5); for (let i = 0; i < 120; i++) { g.fillStyle = 'rgba(140,90,40,.14)'; g.fillRect(340 + r() * 600, 100 + r() * 480, 2, 1); }
        g.strokeStyle = '#a5763e'; g.lineWidth = 12; g.lineCap = 'round'; g.setLineDash([2, 14]); g.beginPath(); for (let k = 0; k < 20; k++) { const [x, y] = stopXY(k); if (k) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); g.setLineDash([]); g.lineCap = 'butt';
        const [name, a, b] = SJ.CHAPTERS[chap]; txt(g, name, 639, 70, 24, INK, { w: 900, f: A.SER }); txt(g, 'levels ' + a + '–' + b, 639, 92, 12, SOFT, { w: 700 });
        drawBtns(); const s = btns[at];
        if (s && s.stop) { const L = SJ.LEVELS[s.stop - 1], best = d.best[s.stop], gift = SJ.giftFor(s.stop); txt(g, 'Level ' + s.stop + ' · ' + SJ.KINDS[L.kind].name + (L.kind === 'hard' ? ' x3' : '') + ' · ' + SJ.sandsIn(L) + ' sands' + (L.urn ? ' · tall urn' : '') + (L.wet ? ' · wet sand' : '') + (best ? ' · best ' + best + ' pours' : '') + (gift && !d.gifts.includes(s.stop) ? ' · a present' : ''), 639, 568, 13, INK, { w: 700 }); }
        drawParts(); toast(500);
      }
      function drawRecords() {
        if (tl()) { recordsTall(); return; }
        A.bazaar(g, W, H, t, calm()); panel(30, 50, 900, 540, 16); txt(g, 'Your records', 480, 86, 30, '#c8463a', { w: 900, f: A.SER });
        const d = P.data(), ns = Object.keys(d.best).map(Number), sum = ns.reduce((s, n) => s + d.best[n], 0), tm = Object.values(d.time).reduce((s, v) => s + v, 0), hard = ns.filter((n) => SJ.LEVELS[n - 1].kind === 'hard').length;
        const clock = (s) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
        txt(g, ns.length + ' levels · ' + sum + ' pours in all · ' + clock(tm) + ' · ' + hard + ' Hard levels · ' + d.earned.toLocaleString('en-GB') + ' coins earned', 480, 116, 14, SOFT, { w: 700 });
        for (let n = 1; n <= SJ.LEVELS.length; n++) { const i = n - 1, x = 58 + (i % 10) * 86, y = 140 + Math.floor(i / 10) * 64, L = SJ.LEVELS[i]; g.fillStyle = d.best[n] ? '#fdf3dc' : 'rgba(0,0,0,.06)'; rr(g, x, y, 78, 56, 8); g.fill(); g.strokeStyle = L.kind === 'hard' ? '#8b1e1e' : '#c9ac7a'; g.lineWidth = 1.5; g.stroke(); txt(g, String(n), x + 12, y + 12, 11, SOFT, { w: 800 }); if (d.best[n]) { txt(g, d.best[n] + '', x + 44, y + 26, 18, INK, { w: 900 }); txt(g, (d.time[n] ? clock(d.time[n]) : '–') + ' · ' + L.moves, x + 39, y + 45, 10, SOFT, { w: 600 }); } else txt(g, '–', x + 39, y + 30, 16, '#a89a86'); }
        txt(g, 'Each box: fewest pours (big), fastest time, and the pours the solver used', 560, 562, 12, SOFT, { w: 600 }); drawBtns();
      }
      function drawPlay() {
        A.bazaar(g, W, H, t, calm());
        g.save(); if (shake) g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
        const L = spots(), Lv = SJ.LEVELS[lvl - 1], mo = inp.mouse;
        if (L.rows === 1) A.shelf(g, L.left - 30, L.right + 30, L.base[0]); else L.base.forEach((y) => A.shelf(g, L.left - 30, L.right + 30, y));
        if (B.M.urn >= 0) { const s = L.list[L.list.length - 1]; A.plinth(g, s.x, s.y, B.M.urnC); }
        const flying = anim ? anim.a : drag && drag.moved && sel === drag.i ? drag.i : -1, hov = !keys && !over && mo.inside ? jarAt(mo.x, mo.y) : -1;
        L.list.forEach((s, k) => {
          if (s.i === flying) return;
          const lift = s.i === sel ? SJ.TIME.lift : 0, w = wob[s.i] ? Math.sin(wob[s.i] * 40) * 0.06 * (wob[s.i] / 0.5) : 0, corked = B.isCorked(s.i) && !(anim && anim.b === s.i);
          let str = B.J[s.i], tail = null; if (anim && anim.b === s.i) { const f = flowK(); str = str.slice(0, str.length - anim.n); tail = { c: anim.c, amt: anim.n * f }; }
          const glow = hintMove && (hintMove[0] === s.i || hintMove[1] === s.i) && !calm() ? 'rgba(255,215,106,' + (0.6 + 0.4 * Math.sin(t * 6)) + ')' : hintMove && hintMove[0] === s.i ? '#ffd76a' : null;
          A.jar(g, s.x, s.y - lift, str, B.hid[s.i], { cap: s.cap, tilt: w, tail, cork: corked, sel: s.i === sel || (keys && k === kcur) || s.i === hov, glow, urn: s.urn });
          if (keys && k < 10 && !over) txt(g, String((k + 1) % 10), s.x, s.y + 22, 11, 'rgba(255,240,210,.75)', { w: 800 });
        });
        if (hintMove && !anim) { const a = spotOf(L, hintMove[0]), b = spotOf(L, hintMove[1]); if (a && b) { const ya = a.y - A.jarH(a.cap) - 30, yb = b.y - A.jarH(b.cap) - 30; g.strokeStyle = 'rgba(255,215,106,.9)'; g.lineWidth = 4; g.setLineDash([8, 7]); g.beginPath(); g.moveTo(a.x, ya); g.quadraticCurveTo((a.x + b.x) / 2, Math.min(ya, yb) - 50, b.x, yb); g.stroke(); g.setLineDash([]); ell(g, '#ffd76a', b.x, yb, 6); } }
        if (flying >= 0) drawFlying(L);
        drawParts();
        for (const p of pops) { g.globalAlpha = Math.min(1, (1.1 - p.t) * 2); txt(g, p.s, p.x, p.y - p.t * 30, 18, '#ffe7a6', { w: 900, st: '#5a2a10', lw: 4 }); } g.globalAlpha = 1;
        g.restore();
        // top: the level, the purse, the gear
        if (tl()) { headTall(Lv); for (const f of fly) { const k = f.t; A.coin(g, mix(f.x, W - 182, k), mix(f.y, 34, k) - Math.sin(k * Math.PI) * 60, 9); } drawBtns(); toast(); if (over) drawCard(); return; }
        g.fillStyle = CREAM; rr(g, 14, 50, 214, 52, 12); g.fill(); g.strokeStyle = EDGE; g.lineWidth = 3; g.stroke();
        txt(g, 'Level ' + lvl, 70, 68, 19, INK, { w: 900, f: A.SER }); txt(g, SJ.CHAPTERS[SJ.chapterOf(lvl)][0], 70, 88, 11, SOFT, { w: 700 });
        let tx = 146; if (Lv.kind === 'hard') { ell(g, RED, tx, 76, 13); A.skull(g, tx, 78, 17); txt(g, 'x3', tx + 24, 77, 13, RED, { w: 900 }); tx += 46; } if (Lv.wet) { A.drop(g, tx, 76, 22); tx += 26; } if (Lv.kind === 'easy') txt(g, 'Easy', tx + 14, 77, 12, '#3f7a2a', { w: 900 });
        txt(g, 'Pours ' + B.pours, 300, 76, 15, '#ffe7a6', { w: 800, st: 'rgba(40,20,10,.7)', lw: 4 });
        purse(756, 58);
        for (const f of fly) { const k = f.t, x = mix(f.x, 774, k), y = mix(f.y, 75, k) - Math.sin(k * Math.PI) * 80; A.coin(g, x, y, 9); }
        A.tortoise(g, 92, 548, t, happy > 0 || winT ? 1 : 0, calm());
        drawBtns(); toast(480);
        if (over) drawCard();
      }
      const flowK = () => (anim ? cl((anim.t / anim.d - 0.22) / 0.58, 0, 1) : 0);
      function drawFlying(L) {
        const a = anim ? anim.a : drag.i, s = spotOf(L, a); if (!s) return;
        const h = A.jarH(s.cap) - A.NECK, R = h / 2 + A.NECK;
        if (!anim) { const mo = inp.mouse; A.jar(g, mo.x, mo.y + h / 2, B.J[a], B.hid[a], { cap: s.cap, sel: true, urn: s.urn }); return; }
        const b = spotOf(L, anim.b); if (!b) return; const p = anim.t / anim.d, mv = cl(p / 0.22, 0, 1), back = cl((p - 0.85) / 0.15, 0, 1), f = flowK(), th = 1.75 + 0.2 * f;
        const tt = b.y - A.jarH(b.cap), side = tl() ? (b.x < W / 2 ? -1 : 1) : b.x > W - 120 ? -1 : 1, mxp = b.x - side * 6, myp = tt - 16;
        const cx = mxp - side * Math.sin(th) * R, cy = myp + Math.cos(th) * R, fx = cx, fy = cy + h / 2;
        const k = mv * (1 - back), x = mix(s.x, fx, k), y = mix(s.y - SJ.TIME.lift, fy, k), tilt = side * mix(0, th, k);
        A.jar(g, x, y, B.J[a], B.hid[a], { cap: s.cap, tilt, tail: { c: anim.c, amt: anim.n * (1 - f) }, urn: s.urn });
        if (f > 0 && f < 1 && mv >= 1) { const top = b.y - 2 - A.LH * (B.J[anim.b].length - anim.n + anim.n * f); g.fillStyle = SJ.SANDS[anim.c][1]; for (let i = 0; i < 22; i++) { const yy = myp + ((i * 9 + t * 260) % Math.max(10, top - myp)); g.fillRect(mxp - 2 + Math.sin(i * 7) * 2, yy, 3, 3); } }
      }
      function drawCard() {
        g.fillStyle = 'rgba(20,10,6,.55)'; g.fillRect(0, 0, W, H); const at2 = cardAt(); g.save(); g.translate(at2[0], at2[1]);
        if (over === 'set') { panel(300, 110, 360, 420, 16); txt(g, 'Settings', 480, 140, 24, INK, { w: 900, f: A.SER }); }
        if (over === 'stuck') { panel(290, 150, 380, 320, 16); txt(g, 'No pours left', 480, 184, 28, RED, { w: 900, f: A.SER }); g.save(); g.translate(480, 296); g.scale(0.7, 0.7); A.jar(g, 0, 0, 'aeb', 0, { tilt: calm() ? 0 : Math.sin(t * 2) * 0.15 }); g.restore(); txt(g, 'Nothing is lost.', 480, 314, 14, SOFT, { w: 700 }); }
        if (over === 'win') {
          panel(290, 100, 380, 430, 18); const Lv = SJ.LEVELS[lvl - 1]; txt(g, 'Sold out!', 480, 142, 38, '#c8463a', { w: 900, f: A.SER }); txt(g, 'Level ' + lvl + ' · ' + SJ.CHAPTERS[SJ.chapterOf(lvl)][0], 480, 178, 14, SOFT, { w: 700 });
          A.coin(g, 430, 222, 14); txt(g, '+' + res.coins, 486, 223, 28, INK, { w: 900 }); if (Lv.kind === 'hard' && res.first) txt(g, 'Hard: x3', 480, 250, 13, RED, { w: 800 }); else if (!res.first) txt(g, 'played before: a smaller pay', 480, 250, 12, SOFT, { w: 700 });
          const d = P.data(); txt(g, B.pours + ' pours' + (res.better && !res.first ? ' · a new best!' : ' · best ' + d.best[lvl]) + ' · ' + Math.floor(secs / 60) + ':' + String(Math.floor(secs % 60)).padStart(2, '0'), 480, 282, 15, INK, { w: 700 });
          if (res.gift) { A.present(g, 400, 340, 34, false); const [k, v] = res.gift; txt(g, 'A present: ' + (k === 'coins' ? v + ' coins' : '+' + v + ' ' + (k === 'jar' ? '+Jar' : k[0].toUpperCase() + k.slice(1))), 500, 340, 16, INK, { w: 800 }); }
          else if (lvl === SJ.LEVELS.length) txt(g, 'That was the last stall on the road!', 480, 340, 16, RED, { w: 800 });
        }
        g.restore(); drawBtns();
      }

      layout(); music(); chap = Math.max(0, SJ.chapterOf(P.next()));
      if (rematch) begin(rematch); else { layout(); const i = btns.findIndex((b) => b.stop === P.next()); if (i >= 0) at = i; }
      return {
        update(dt) { t += dt; updFx(dt); if (mode === 'play') updPlay(dt); else { if (inp.wasPressed('drop') && mode === 'records') { go('road'); return; } updButtons(); } },
        render() { g = ctx.g; g.globalAlpha = 1; g.setLineDash([]); if (mode === 'play') drawPlay(); else if (mode === 'records') drawRecords(); else drawRoad(); },
        inMatch: () => mode === 'play', back() { go('road'); }, onPause() { drag = null; },
        touchCancel(code) { if (drag && (!code || code === '@pick')) { sel = drag.sel; drag = null; } },
        padSpots: () => (mode === 'play' && !over ? spots().list.map((s) => s.r).concat(btns.map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h }))) : btns.map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h }))),
        dev: () => (mode === 'play' && B && !B.over ? [{ label: 'Pour the way to win', info: 'the solver plays it', fn: () => { const r = SJ.solve(B.J, B.M, 400000); if (!r.path) return 'No way from here'; for (const [a, b] of r.path) B.pour(a, b); anim = null; heard(); return r.path.length + ' pours'; } }]
          : [{ label: 'Give 1000 coins', fn: () => { const d = P.data(); d.coins += 1000; ctx.save.set('sj', d); return 'Rich'; } }]),
        get test() { return { get B() { return B; }, get mode() { return mode; }, get over() { return over; }, get btns() { return btns; }, get sel() { return sel; }, get anim() { return anim; }, get res() { return res; }, get hintMove() { return hintMove; }, spots, tap, boost, begin, go, P, endAnim, set idle(v) { idle = v; } }; },
        tallNow: () => (mode === 'play' && B ? slimW(tallRowsOf() * 146 + 200, 396) : slimW(876, 500)), tallRows: () => -1,
        onResize() { if (ctx.width > 0 && ctx.height > 0) { drag = null; W = ctx.width; H = ctx.height; layout(); } },
        destroy() { ctx.audio.music.stop(); W = 960; H = 600; },
      };
    },
  });
})();
