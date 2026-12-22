/* Bilge Blade (K7-N) - the screens: the dock board (levels), a run, the end card and the options. The rules are in sim.js,
   the drawing in art.js. The world is drawn into a 320 x 180 picture and scaled up 3x; the words are drawn on top at 960 x 540. */
(function () {
  'use strict';
  const BL = globalThis.BL, A = BL.art, ID = 'bilgeblade', Z = 3;
  let W = 960, H = 540, VW = BL.W, VH = BL.H; // (K11-O) the picture can change shape: upright on a phone it is drawn tall
  const UI = 'ui-monospace, "Cascadia Mono", Consolas, monospace';
  const hyp = Math.hypot, cl = (v, a, b) => (v < a ? a : v > b ? b : v);
  const fmt = (s) => { s = Math.max(0, s); const m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1); };
  const txt = (g, s, x, y, px, col, o) => { o = o || {}; g.font = (o.w || 700) + ' ' + px + 'px ' + UI; g.textAlign = o.a || 'center'; g.textBaseline = 'middle'; if (o.st) { g.lineJoin = 'round'; g.lineWidth = o.lw || 5; g.strokeStyle = o.st; g.strokeText(s, x, y); } g.fillStyle = col; g.fillText(s, x, y); };

  KP.registerGame({
    id: ID, name: 'Bilge Blade', kind: 'progressive',
    description: 'A deckhand with a cutlass against the Brine Gang, at night on the harbour. Whip the blade with the mouse to bounce bullets back.',
    howTo: {
      goal: 'Drop every pirate on the level, then go down the hatch. ' + BL.LEVELS.length + ' levels.',
      steps: [
        'You go down in one hit, and so do most pirates. Your cutlass is always out and follows your aim like a real blade: flick the [[pad:right stick|mouse]] fast and it whips round. A fast blade drops a pirate it hits; a slow one just bumps.',
        '{swing} gives the blade a hard push, for a quick slash.',
        '{heavy} is a big hit: the blade spins right round, fast. Whatever it meets takes two hits (a Rattler drops at once) and flies. You walk slowly while it spins, a spinning blade only stops some bullets, and you must wait a moment before the next one.',
        'A bullet that hits the flat of your blade bounces off and is yours: it can drop a pirate. Keep the blade moving across a burst to hold it all off. Held still and pointing at a bullet, the blade lets it slip by.',
        'A pirate shows an orange sight line just before firing. That is your moment to get the blade across it.',
        'Cool moves slow the world down for a moment: a bounced bullet that drops a pirate, two pirates dropped close together, a long run of parries, and the last pirate down. Your blade stays quick while it is slow.',
        'Pirates drop their guns. Walk over one to take it (or press {pick} to swap), then fire it. When it is empty you throw it away.',
        'The Hatchman holds a hatch door up. It stops your blade and bullets from the front: get round him, or roll past.',
        'Roll ({roll}) to get out of the way. For a moment at the start of a roll, bullets miss you.',
        'You have 3 tides. Go down and you are back at the last bell you rang, with the pirates you dropped still down. Out of tides and the level starts over.',
        'A cork vest takes one hit for you.',
        'Spend doubloons at the Blade Rack (on the dock board). Each blade has a trick no other has: the Gaff Hook sends bullets home to whoever fired them, the Ship\'s Oar stops bullets even held still, the Boarding Pike lunges (and, being spear-like, can stab with {stab}: its point shoots out and drops what it meets), the Anchor smashes crates and doors, the Belaying Pin dazes with a soft tap, the Harpoon\'s long stab drags pirates and guns to you, and each drop with the Galley Cleaver makes your big hit ready again.',
        'Spear-like blades (the Boarding Pike, the Harpoon) stab with {stab}, or just by thrusting: push the [[pad:right stick|mouse]] out fast the way the blade points and the point shoots out.',
        'Hold {stab} with a spear-like blade and its point stays out, so it reaches further until you let go. Only the stab itself drops at any speed; a held point must move fast to cut, and a long pole turns and walks slower.',
        'Press {slow} to go into slow-mo yourself, and again to stop. It uses the Meter Bar: the bar drains while you are slow, fills back up over time, and fills a lot each time you drop a pirate.',
        'Win a level for doubloons: more for tides you kept, and more for beating its quick time.',
      ],
      controls: [
        '{up+down+left+right}: walk. Aim with the [[pad:right stick|mouse]].',
        'Move the [[pad:right stick|mouse]] to move the blade. {swing}: slash. {heavy}: big hit. {stab} (or a quick thrust of the [[pad:right stick|mouse]]): stab (spear-like blades). {fire}: fire a gun you picked up. {roll}: roll. {slow}: slow-mo on or off (uses the Meter Bar). {pick}: pick up or swap a gun. {again}: start the level again. Hold {stab} to keep a spear\'s point out.',
      ],
      tips: ['A Rattler fires a long burst: crates stop bullets, or stand and keep the blade moving.', 'Your blade bumps off walls: give it room to swing.', 'Pirates hear gunshots. A quiet blade keeps the others asleep.', 'Settings (on the dock board) can turn the blood or the slow-mo off.'],
    },
    width: W, height: H, pixelated: true, hideHostTitle: true,
    icon: { rows: ['......WW', '.....WW.', '....WW..', '.R.WW...', '..RW....', '..BR....', '.B..R...', 'B.......'], palette: { W: '#d8dde4', R: '#c9a03a', B: '#6b4426' } },
    achievements: [
      { id: 'first', name: 'Shore Leave', desc: 'Win a level.' },
      { id: 'parry', name: 'Return to Sender', desc: 'Drop a pirate with a bullet you parried.' },
      { id: 'chain', name: 'Rattle and Roll', desc: 'Parry 10 bullets in a row, each close after the last.' },
      { id: 'hatch', name: 'Round the Back', desc: 'Drop a Hatchman.' },
      { id: 'gun', name: 'Finders Keepers', desc: 'Drop a pirate with a gun you picked up.' },
      { id: 'clean', name: 'Not a Scratch', desc: 'Win a level without going down.' },
      { id: 'quick', name: 'Fair Winds', desc: 'Win a level in its quick time.' },
      { id: 'all', name: 'The Whole Harbour', desc: 'Win all ' + BL.LEVELS.length + ' levels.', goal: BL.LEVELS.length }, /* (K8-Y) 10 levels now */
      { id: 'cork', name: 'Saved by a Cork', desc: 'Let a cork vest take a hit.', secret: true },
    ],
    uses: ['up', 'down', 'left', 'right', 'pause'],
    pad: { 0: 'roll', 1: 'stab', 2: 'pick', 3: 'again', 5: 'swing', 7: 'heavy', 4: 'fire', 6: 'fire', 10: 'slow' }, padMenu: { 1: 'back' },
    actions: [
      { id: 'swing', label: 'Slash (a hard push of the blade) / press a button', keys: ['Mouse0', null] },
      { id: 'heavy', label: 'Big hit (the blade spins right round)', keys: ['Mouse2', null] },
      { id: 'stab', label: 'Stab (spear-like blades, like the Boarding Pike); hold to keep the point out', keys: ['KeyQ', null] },
      { id: 'fire', label: 'Fire a gun', keys: ['KeyF', null] },
      { id: 'roll', label: 'Roll', keys: ['Space', null] },
      { id: 'slow', label: 'Slow-mo on or off (uses the Meter Bar)', keys: ['ShiftLeft', null] }, /* (K8-X) */
      { id: 'pick', label: 'Pick up or swap a gun', keys: ['KeyE', null] },
      { id: 'again', label: 'Start the level again', keys: ['KeyR', null] },
      { id: 'back', label: 'Go back (menus)', keys: ['Backspace', 'Escape'] },
    ],
    progress(save) { const P = BL.makeProgress({ get: save.get.bind(save), set() {} }), n = P.cleared(), D = P.data(); return n ? (n >= BL.LEVELS.length ? 'All ' + n + ' levels' : 'Level ' + P.next() + ' of ' + BL.LEVELS.length) + ' · ' + D.coins + ' doubloons' : D.runs ? 'Level 1 of ' + BL.LEVELS.length : 'New game'; },

    create(ctx) {
      const inp = ctx.input, P = BL.makeProgress(ctx.save), low = () => ctx.quality === 'low', calm = () => !!ctx.reduceMotion;
      const opts = () => P.data().opts;
      let mode = 'board', over = null, btns = [], t = 0, lvl = P.next(), R = null, res = null, cam = { x: 0, y: 0 }, shake = 0, seed = 1;
      let floor = null, stains = null, parts = [], pops = [], cardT = 0, tideT = 0, said = {};
      let rackMsg = '', rackAsk = null, OX = 0, OY = 0; // (K11-O) OX, OY: where a box made for 960 x 540 sits in a tall picture
      const tall = () => H > W;
      let acc = 0, q = {}, slowNow = 1, trail = [], whoosh = 0; /* (K7-O) the slow-mo clock, presses kept for the next step, the blade's trail */
      const buf = document.createElement('canvas'); buf.width = VW; buf.height = VH; const b = buf.getContext('2d');
      const dark = document.createElement('canvas'); dark.width = VW; dark.height = VH; const dg = dark.getContext('2d');

      // sounds: all made here from tones and noise
      const tone = (f, d, type, v, o) => { if (opts().sound) ctx.audio.tone(Object.assign({ freq: f, dur: d || 0.08, type: type || 'triangle', vol: v || 0.06 }, o)); };
      const hiss = (d, v, f) => { if (opts().sound) ctx.audio.noise({ dur: d, vol: v, filter: f }); };
      const music = () => { if (opts().music && mode === 'play') ctx.audio.music.play(BL.TUNE); else ctx.audio.music.stop(); };
      const bump = (n) => { if (opts().shake && !calm()) shake = Math.max(shake, n); };

      /* ---------- buttons ---------- */
      const btn = (o) => btns.push(o);
      const at = () => { const m = inp.mouse, x = m.x - OX, y = m.y - OY; return m.inside ? btns.findIndex((q) => !q.off && x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h) : -1; };
      const touchOn = () => { try { return !!(typeof KP !== 'undefined' && KP.touch && KP.touch.active && KP.touch.active()); } catch (e) { return false; } };
      function layout() {
        btns = [];
        { const boxed = tall() && (over === 'set' || over === 'card'); OX = boxed ? Math.round((W - 960) / 2) : 0; OY = boxed ? Math.round((H - 540) / 2) : 0; }
        if (over === 'rack') {
          // (K7-P) the Blade Rack: a row for each blade. Owned: take it. Not owned: buy it, if you have the doubloons.
          const tl = tall(), rh = Math.min(104, Math.floor((H - 236) / BL.BLADE_IDS.length)); /* (K11-S) upright: one column, bigger rows */
          BL.BLADE_IDS.forEach((id, i) => btn({ x: tl ? 16 : 112 + (i >> 2) * 376, y: tl ? 112 + i * rh : 116 + (i & 3) * 84, w: tl ? W - 32 : 360, h: tl ? rh - 6 : 78, blade: id, fn: () => { /* (K7-S) two columns of 4 */
            const B = BL.BLADES[id];
            if (touchOn() && !P.owns(id) && P.data().coins >= B.price && rackAsk !== id) { rackAsk = id; rackMsg = 'Tap the ' + B.name + ' again to buy it.'; layout(); return; } /* (K11-S: a thumb can slip) */
            rackAsk = null;
            if (P.owns(id)) { P.take(id); tone(740, 0.05, 'square', 0.04); rackMsg = B.name + ' taken.'; }
            else if (P.buy(id)) { tone(660, 0.08, 'triangle', 0.06); tone(990, 0.12, 'triangle', 0.06, { delay: 0.08 }); rackMsg = 'Bought the ' + B.name + '!'; }
            else { tone(160, 0.12, 'square', 0.04); rackMsg = 'You need ' + (B.price - P.data().coins) + ' more doubloons for the ' + B.name + '.'; }
            layout(); } }));
          btn({ x: tl ? 16 : 380, y: tl ? H - 82 : 474, w: tl ? W - 32 : 200, h: tl ? 66 : 38, label: 'Back', fn: () => { over = null; layout(); } });
          return;
        }
        if (over === 'set') {
          const row = (k, label, y) => btn({ x: 300, y, w: 360, h: 50, label: label + ': ' + (opts()[k] ? 'On' : 'Off'), fn: () => { P.opt(k, !opts()[k]); if (k === 'music') music(); layout(); } });
          row('blood', 'Blood', 140); row('slow', 'Slow-mo', 196); row('shake', 'Screen shake', 252); row('sound', 'Sound', 308); row('music', 'Music', 364);
          btn({ x: 380, y: 436, w: 200, h: 48, label: 'Back', fn: () => { over = null; layout(); } });
          return;
        }
        if (mode === 'board' && tall()) { // (K11-O) upright: two columns of levels, as wide as the screen
          const T0 = boardTop(), cw = (W - 50) / 2;
          BL.LEVELS.forEach((L, i) => btn({ x: 20 + (i % 2) * (cw + 10), y: T0 + 140 + Math.floor(i / 2) * 108, w: cw, h: 100, lvl: L.n, off: !P.open(L.n), fn: () => begin(L.n) }));
          const yb = T0 + 140 + Math.ceil(BL.LEVELS.length / 2) * 108 + 8;
          btn({ x: 20, y: yb, w: cw, h: 50, label: 'Blade Rack', fn: () => { over = 'rack'; rackMsg = ''; rackAsk = null; layout(); } });
          btn({ x: 30 + cw, y: yb, w: cw, h: 50, label: 'Settings', fn: () => { over = 'set'; layout(); } });
          return;
        }
        if (mode === 'board') {
          BL.LEVELS.forEach((L, i) => { const x = 50 + (i % 4) * 218, y = 122 + Math.floor(i / 4) * 108; btn({ x, y, w: 205, h: 100, /* (K8-Y) 10 levels: 3 rows of 4 */ lvl: L.n, off: !P.open(L.n), fn: () => begin(L.n) }); });
          btn({ x: 270, y: 466, w: 200, h: 44, label: 'Blade Rack', fn: () => { over = 'rack'; rackMsg = ''; rackAsk = null; layout(); } });
          btn({ x: 490, y: 466, w: 200, h: 44, label: 'Settings', fn: () => { over = 'set'; layout(); } });
          return;
        }
        if (over === 'card') {
          const nx = BL.LEVELS.find((L) => L.n === lvl + 1);
          if (res.won && nx) btn({ x: 250, y: 380, w: 200, h: 50, label: 'Next level', fn: () => begin(nx.n) });
          btn({ x: res.won && nx ? 510 : 380, y: 380, w: 200, h: 50, label: res.won ? 'Play again' : 'Try again', fn: () => begin(lvl) });
          btn({ x: 380, y: 446, w: 200, h: 44, label: 'Dock board', fn: toBoard });
        }
      }
      const boardTop = () => (tall() ? Math.max(0, Math.round((H - (140 + Math.ceil(BL.LEVELS.length / 2) * 108 + 70)) / 2)) : 0); // (the board, in the middle of a tall picture)
      function press() { const o = at(); if (o >= 0 && inp.wasPressed('swing')) { tone(660, 0.05, 'square', 0.04); btns[o].fn(); return true; } return false; }

      function toBoard() { mode = 'board'; over = null; R = null; lvl = P.next(); ctx.audio.music.stop(); layout(); }
      function begin(n) {
        lvl = n; seed++; const L = BL.LEVELS.find((x) => x.n === n);
        R = BL.makeRun(L, { seed, slow: opts().slow && !calm(), blade: P.data().blade }); res = null; over = null; mode = 'play'; parts = []; pops = []; tideT = 0; acc = 0; q = {}; slowNow = 1; trail = [];
        floor = A.level(R.M); stains = A.decals(R.M);
        cam.x = cl(R.you.x - VW / 2, 0, Math.max(0, R.M.w * BL.TILE - VW)); cam.y = cl(R.you.y - VH / 2, 0, Math.max(0, R.M.h * BL.TILE - VH));
        layout(); music();
        if (!said[n]) { said[n] = true; ctx.say(L.hint); }
      }
      function finish() {
        res = BL.result(R); P.record(lvl, res); ctx.result({ outcome: res.won ? 'win' : 'lose' }); over = 'card'; cardT = 0; ctx.audio.music.stop();
        if (res.won) {
          ctx.achieve('first'); if (R.downs === 0) ctx.achieve('clean'); if (res.par) ctx.achieve('quick');
          ctx.progress('all', P.cleared()); if (P.cleared() >= BL.LEVELS.length) ctx.achieve('all');
          tone(523, 0.12, 'triangle', 0.07); tone(659, 0.12, 'triangle', 0.07, { delay: 0.1 }); tone(784, 0.2, 'triangle', 0.07, { delay: 0.2 });
        } else { tone(196, 0.3, 'sawtooth', 0.05); tone(147, 0.4, 'sawtooth', 0.05, { delay: 0.2 }); }
        layout();
      }

      /* ---------- what happened in a step ---------- */
      const puff = (x, y, n, cols, sp, life) => { if (low()) n = Math.ceil(n / 2); for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = sp * (0.3 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: life * (0.6 + Math.random() * 0.6), col: cols[Math.floor(Math.random() * cols.length)] }); } };
      const spray = (x, y, a, n, cols, sp) => { if (low()) n = Math.ceil(n / 2); for (let i = 0; i < n; i++) { const s = a + (Math.random() - 0.5) * 1.2, v = sp * (0.4 + Math.random()); parts.push({ x, y, vx: Math.cos(s) * v, vy: Math.sin(s) * v, life: 0.25 + Math.random() * 0.35, col: cols[Math.floor(Math.random() * cols.length)] }); } };
      function events() {
        const C = A.C, red = opts().blood;
        for (const e of R.events) {
          if (e.k === 'swing') { hiss(0.06, 0.05, 3200); tone(420, 0.04, 'sine', 0.03); }
          else if (e.k === 'parry') { tone(1400 + Math.min(e.chain, 10) * 60, 0.05, 'square', 0.05); spray(e.x, e.y, e.a, 4, [C.spark, '#fff'], 120); if (e.chain >= 10) ctx.achieve('chain'); }
          else if (e.k === 'slow') { if (e.fresh) { tone(110, 0.5, 'sine', 0.08); hiss(0.4, 0.05, 300); } pops.push({ x: R.you.x, y: R.you.y - 16, s: { reflect: 'Return to sender!', multi: 'Double!', last: 'Last one!', chain: 'Parry chain!', heavy: 'Big hit!' }[e.why] || '', t: 0 }); }
          else if (e.k === 'shot') { hiss(e.gun === 'rattle' ? 0.05 : 0.12, e.you ? 0.12 : 0.08, e.gun === 'blunder' ? 700 : 1400); spray(e.x + Math.cos(e.a) * 7, e.y + Math.sin(e.a) * 7, e.a, 3, ['#ffe9a0', '#ff9a3c'], 60); if (e.you) bump(0.12); }
          else if (e.k === 'spark') { A.scorch(stains, e.x, e.y); puff(e.x, e.y, 3, [C.spark, '#c9a06a'], 50, 0.2); }
          else if (e.k === 'clang' && e.wall) { tone(500, 0.04, 'square', 0.03); puff(e.x, e.y, 3, [C.spark, '#c9a06a'], 50, 0.2); }
          else if (e.k === 'clang') { tone(900, 0.06, 'square', 0.05); tone(1350, 0.08, 'triangle', 0.04, { delay: 0.02 }); puff(e.x, e.y, 5, [C.spark, '#fff'], 70, 0.25); }
          else if (e.k === 'hurt') { tone(220, 0.06, 'square', 0.05); if (red) { A.splat(stains, e.x, e.y, 0, 6, true); spray(e.x, e.y, Math.random() * 6.3, 6, C.blood, 70); } else puff(e.x, e.y, 5, C.splinter, 60, 0.3); }
          else if (e.k === 'kill') {
            hiss(0.14, 0.09, 500); tone(150, 0.12, 'triangle', 0.07); bump(0.2);
            if (red) { A.splat(stains, e.x, e.y, e.a, 22, true); spray(e.x, e.y, e.a, 14, C.blood, 140); } else puff(e.x, e.y, 10, C.splinter.concat(['#ddd']), 90, 0.4);
            if (e.how === 'parry') ctx.achieve('parry'); if (e.how === 'shot') ctx.achieve('gun'); if (e.who === 'hatch') ctx.achieve('hatch');
            pops.push({ x: e.x, y: e.y - 8, s: R.foes.filter((f) => !f.down).length ? '' + R.foes.filter((f) => !f.down).length + ' left' : 'All down!', t: 0 });
          }
          else if (e.k === 'down') { tone(130, 0.35, 'sawtooth', 0.06); hiss(0.2, 0.1, 400); bump(0.35); if (red) { A.splat(stains, e.x, e.y, e.a, 24, true); spray(e.x, e.y, e.a, 14, C.blood, 140); } else puff(e.x, e.y, 10, C.splinter, 90, 0.4); tideT = 0; }
          else if (e.k === 'vestHit') { ctx.achieve('cork'); tone(330, 0.1, 'square', 0.06); puff(e.x, e.y, 10, ['#d9b77c', '#fff'], 80, 0.4); pops.push({ x: e.x, y: e.y - 10, s: 'The vest held!', t: 0 }); }
          else if (e.k === 'vest') { tone(880, 0.08, 'triangle', 0.06); pops.push({ x: e.x, y: e.y - 10, s: 'Cork vest', t: 0 }); }
          else if (e.k === 'pick') { tone(740, 0.05, 'square', 0.05); tone(990, 0.06, 'square', 0.04, { delay: 0.05 }); pops.push({ x: R.you.x, y: R.you.y - 12, s: BL.GUNS[e.gun].name, t: 0 }); }
          else if (e.k === 'empty') { tone(300, 0.05, 'square', 0.04); pops.push({ x: R.you.x, y: R.you.y - 12, s: 'Empty', t: 0 }); }
          else if (e.k === 'bell') { tone(660, 0.4, 'sine', 0.07); tone(990, 0.5, 'sine', 0.05, { delay: 0.03 }); pops.push({ x: e.x, y: e.y - 12, s: 'Bell rung: you start here', t: 0 }); }
          else if (e.k === 'open') { tone(392, 0.15, 'triangle', 0.06); tone(523, 0.2, 'triangle', 0.06, { delay: 0.12 }); ctx.say('Every pirate is down. The hatch is open!'); }
          else if (e.k === 'notice') { tone(700, 0.04, 'square', 0.025); }
          else if (e.k === 'wind') { tone(260, 0.1, 'sawtooth', 0.03); }
          else if (e.k === 'roll') { hiss(0.08, 0.04, 900); }
          else if (e.k === 'lunge') { hiss(0.1, 0.06, 1800); }
          else if (e.k === 'daze') { tone(880, 0.05, 'triangle', 0.04); tone(660, 0.07, 'triangle', 0.04, { delay: 0.05 }); pops.push({ x: e.x, y: e.y - 12, s: 'Dazed!', t: 0 }); }
          else if (e.k === 'reel') { hiss(0.12, 0.05, 900); }
          else if (e.k === 'fury') { tone(300, 0.12, 'sawtooth', 0.04); tone(600, 0.12, 'sawtooth', 0.03, { delay: 0.06 }); pops.push({ x: R.you.x, y: R.you.y - 16, s: 'Big hit ready!', t: 0 }); }
          else if (e.k === 'stab') { hiss(0.07, 0.06, 2600); tone(520, 0.04, 'square', 0.03); }
          else if (e.k === 'heavy') { hiss(0.25, 0.09, 1400); tone(90, 0.25, 'sawtooth', 0.05); bump(0.1); }
          else if (e.k === 'smash') { floor = A.level(R.M); hiss(0.18, 0.1, 600); tone(110, 0.12, 'square', 0.05); bump(0.18); puff(e.x, e.y, 14, e.tile === 3 ? ['#8a5a2e', '#3b3b44', '#a56f3c'] : ['#b08550', '#7d5a32', '#5b3f20'], 90, 0.5); }
          else if (e.k === 'myslow') { if (e.on) { tone(140, 0.35, 'sine', 0.07); hiss(0.3, 0.04, 300); } else if (e.low) { tone(160, 0.1, 'square', 0.04); pops.push({ x: R.you.x, y: R.you.y - 16, s: 'Meter too low', t: 0 }); } else { tone(260, 0.2, 'sine', 0.05); if (e.empty) pops.push({ x: R.you.x, y: R.you.y - 16, s: 'Meter empty', t: 0 }); } } /* (K8-X) */
          else if (e.k === 'again') { tone(440, 0.1, 'triangle', 0.05); trail = []; }
        }
        R.events.length = 0;
      }

      /* ---------- a step ---------- */
      function play(dt) {
        if (inp.wasPressed('again')) { begin(lvl); return; }
        // (K7-O) the world runs in whole steps; slow-mo makes fewer of them come each second. A press waits for a step to use it.
        if (inp.wasPressed('swing')) q.swing = true; if (inp.wasPressed('roll')) q.roll = true; if (inp.wasPressed('pick')) q.pick = true; if (inp.wasPressed('heavy')) q.heavy = true; if (inp.wasPressed('stab')) q.stab = true; if (inp.wasPressed('slow')) q.slow = true;
        slowNow = BL.timeScale(R); acc += dt * slowNow;
        while (acc >= BL.DT - 1e-9 && mode === 'play' && !over) {
          acc -= BL.DT;
          const m = inp.mouse, ml = (inp.isDown('right') ? 1 : 0) - (inp.isDown('left') ? 1 : 0), mu = (inp.isDown('down') ? 1 : 0) - (inp.isDown('up') ? 1 : 0);
          R.ctl = { mx: ml, my: mu, ax: cam.x + m.x / Z, ay: cam.y + m.y / Z, swing: !!q.swing, fire: inp.isDown('fire'), roll: !!q.roll, pick: !!q.pick, heavy: !!q.heavy, stab: !!q.stab, slow: !!q.slow, hold: inp.isDown('stab') }; /* (K8-W) hold: the stab key held down */ q = {};
          BL.step(R, BL.DT);
          trail.unshift(R.you.bA); if (trail.length > 5) trail.length = 5;
          if (R.you.bSpd > 14 && !R.you.down) { whoosh -= BL.DT; if (whoosh <= 0) { hiss(0.05, Math.min(0.06, R.you.bSpd / 600), 2600); whoosh = 0.12; } }
          events();
          if (R.you.down) { tideT += BL.DT; if (tideT > 1.2) { BL.again(R); events(); if (R.over === 'lose') { finish(); break; } } }
          if (R.over === 'win') { finish(); break; }
        }
        if (!R) return;
        // the camera leads toward where you aim
        const Y = R.you, m = inp.mouse, ax = cam.x + m.x / Z, ay = cam.y + m.y / Z, lx = Y.x + cl((ax - Y.x) * 0.25, -40, 40), ly = Y.y + cl((ay - Y.y) * 0.25, -26, 26);
        const tx = cl(lx - VW / 2, 0, Math.max(0, R.M.w * BL.TILE - VW)), ty = cl(ly - VH / 2, Math.min(0, (R.M.h * BL.TILE - VH) / 2), Math.max(0, R.M.h * BL.TILE - VH));
        const k = calm() ? 1 : 1 - Math.pow(0.002, dt); cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
      }

      /* ---------- drawing ---------- */
      function drawWorld() {
        const ox = Math.round(cam.x), oy = Math.round(cam.y), Y = R.you, M = R.M, C = A.C;
        b.fillStyle = C.sea; b.fillRect(0, 0, VW, VH);
        b.drawImage(floor, -ox, -oy); A.sea(b, M, ox, oy, t, VW, VH); b.drawImage(stains, -ox, -oy);
        A.hatch(b, M.exit, R.open, ox, oy, t);
        M.bells.forEach((q, i) => A.bell(b, q, R.rung[i], ox, oy, t));
        for (const v of R.vests) if (!v.got) A.vest(b, v, ox, oy, t);
        for (const d of R.drops) A.drop(b, d, ox, oy, t);
        // the fallen first, then who stands
        for (const f of R.foes) if (f.down) A.body(b, f.body, f.k, { ox, oy });
        if (Y.down) A.body(b, Y.body, 'you', { ox, oy });
        const seen = (f) => hyp(f.x - Y.x, f.y - Y.y) < 320 && BL.clear(M, Y.x, Y.y, f.x, f.y);
        for (const f of R.foes) {
          if (f.down || !seen(f)) continue;
          const D = BL.FOES[f.k];
          if (f.aimT > 0 && D.gun) { const n = Math.min(1, f.aimT / D.aim), len = 26 + n * 120; b.globalAlpha = 0.35 + n * 0.5; b.fillStyle = C.aim; for (let s = 6; s < len; s += 3) { const x = f.x + Math.cos(f.aimA) * s - ox, y = f.y + Math.sin(f.aimA) * s - oy; if (BL.sightBlock(BL.tileAt(M, x + ox, y + oy))) break; b.fillRect(Math.round(x), Math.round(y), 1, 1); } b.globalAlpha = 1; }
          A.body(b, f.body, f.k, { ox, oy });
          if (f.daze > 0) { b.fillStyle = '#ffe680'; for (let k = 0; k < 3; k++) { const t = R.t * 6 + k * 2.1; b.fillRect(Math.round(f.x + Math.cos(t) * 5 - ox), Math.round(f.y - 9 + Math.sin(t) * 2 - oy), 1, 1); } } /* (K7-S) dazed: little stars */
          if (D.shield) A.held(b, f.body, 'door', f.a, { ox, oy }); else if (D.gun) A.held(b, f.body, D.gun, f.burst > 0 || f.aimT > 0 ? f.aimA : f.a, { ox, oy }); else A.held(b, f.body, 'hook', f.a, { ox, oy });
          if (f.wind > 0) { b.fillStyle = '#ff5a3c'; b.fillRect(Math.round(f.x - ox) - 1, Math.round(f.y - oy) - 10, 2, 4); }
          if (f.state === 'notice') { b.fillStyle = '#ffd36a'; b.fillRect(Math.round(f.x - ox), Math.round(f.y - oy) - 11, 1, 4); b.fillRect(Math.round(f.x - ox), Math.round(f.y - oy) - 6, 1, 1); }
        }
        if (!Y.down) {
          A.body(b, Y.body, 'you', { ox, oy });
          if (Y.gun) A.held(b, Y.body, Y.gun.k, Y.a, { ox, oy });
          A.blade(b, Y, trail, ox, oy, R.K);
          if (Y.vest > 0) { b.fillStyle = '#d9b77c'; b.fillRect(Math.round(Y.x - ox) - 2, Math.round(Y.y - oy) + 6, 5, 1); }
        }
        for (const q of R.bullets) { const x = Math.round(q.x - ox), y = Math.round(q.y - oy), n = hyp(q.vx, q.vy); b.fillStyle = q.team ? 'rgba(243,230,192,0.35)' : 'rgba(255,211,106,0.45)'; b.fillRect(Math.round(x - q.vx / n * 3), Math.round(y - q.vy / n * 3), 1, 1); b.fillStyle = q.team ? C.bullet : C.bulletYou; b.fillRect(x - 1, y - 1, 2, 2); }
        for (const p of parts) { b.fillStyle = p.col; b.fillRect(Math.round(p.x - ox), Math.round(p.y - oy), 1, 1); }
        // the dark: what you can't see from where you stand
        {
          const pts = A.sight(M, Y.x, Y.y, low() ? 120 : 220, 300);
          dg.globalCompositeOperation = 'source-over'; dg.clearRect(0, 0, VW, VH); dg.fillStyle = C.dark; dg.fillRect(0, 0, VW, VH);
          dg.globalCompositeOperation = 'destination-out'; dg.fillStyle = '#000'; dg.beginPath(); dg.moveTo(pts[0] - ox, pts[1] - oy); for (let i = 2; i < pts.length; i += 2) dg.lineTo(pts[i] - ox, pts[i + 1] - oy); dg.closePath(); dg.fill();
          dg.globalCompositeOperation = 'source-over';
          b.drawImage(dark, 0, 0);
          if (slowNow < 1) { const k = (1 - slowNow) / (1 - BL.SLOW.k); b.fillStyle = 'rgba(70,110,170,' + (0.22 * k).toFixed(3) + ')'; b.fillRect(0, 0, VW, VH); b.fillStyle = 'rgba(0,0,0,' + (0.5 * k).toFixed(3) + ')'; const bar = Math.round(14 * k); b.fillRect(0, 0, VW, bar); b.fillRect(0, VH - bar, VW, bar); } /* (K7-O) slow-mo: a cold tint and bars */
          const lg = b.createRadialGradient(Y.x - ox, Y.y - oy, 4, Y.x - ox, Y.y - oy, 90); lg.addColorStop(0, 'rgba(255,190,110,0.12)'); lg.addColorStop(1, 'rgba(255,190,110,0)'); b.fillStyle = lg; b.fillRect(0, 0, VW, VH);
        }
      }
      function drawHud(g) {
        const Y = R.you, left = R.foes.filter((f) => !f.down).length;
        // bottom bar: tides (waves), the gun, the vest
        g.fillStyle = 'rgba(10,14,24,0.72)'; g.fillRect(16, H - 58, 330, 42);
        txt(g, 'TIDES', 30, H - 37, 13, '#9fb6d0', { a: 'left' });
        for (let i = 0; i < BL.TIDES; i++) { const x = 84 + i * 26, on = i < R.tides; g.fillStyle = on ? '#5fb0e8' : '#2a3a4c'; for (let k = 0; k < 4; k++) g.fillRect(x + k * 4, H - 40 + (k % 2 ? -3 : 0), 5, 5); }
        txt(g, Y.gun ? BL.GUNS[Y.gun.k].name + ' x' + Y.gun.ammo : BL.BLADES[R.K.id].name, 172, H - 37, 14, Y.gun ? '#ffd36a' : '#d8dde4', { a: 'left' });
        if (Y.vest > 0) txt(g, '+ vest', 300, H - 37, 12, '#d9b77c', { a: 'left' });
        if (R.K.stab && !Y.gun) txt(g, KP.input.fill(Y.held > 0 ? 'Point held out' : '{stab}: stab (hold to keep it out)'), 172, H - 22, 11, '#9fb6d0', { a: 'left' }); /* (K7-R) a spear can stab */
        // (K7-Q) the big hit: ready, or filling back up
        { const k = 1 - Y.heavyWait / BL.HEAVY.wait; g.fillStyle = 'rgba(10,14,24,0.72)'; g.fillRect(356, H - 58, 150, 42); g.fillStyle = '#2a3a4c'; g.fillRect(368, H - 30, 126, 6); g.fillStyle = k >= 1 ? '#ffd36a' : '#7a8aa0'; g.fillRect(368, H - 30, Math.round(126 * k), 6); txt(g, k >= 1 ? 'BIG HIT ready' : 'BIG HIT', 368, H - 44, 12, k >= 1 ? '#ffd36a' : '#9fb6d0', { a: 'left' }); }
        // (K8-X) the Meter Bar for your own slow-mo
        if (tall()) { g.save(); g.translate(-500, -50); } // (K11-O: upright, it sits above the tides box)
        { const k = R.meter, on = R.mine, ok = on || k >= BL.METER.start; g.fillStyle = 'rgba(10,14,24,0.72)'; g.fillRect(516, H - 58, 170, 42); g.fillStyle = '#2a3a4c'; g.fillRect(528, H - 30, 146, 6); g.fillStyle = on ? '#8fd0ff' : ok ? '#5fb0e8' : '#7a8aa0'; g.fillRect(528, H - 30, Math.round(146 * k), 6); g.fillStyle = '#d8dde4'; g.fillRect(528 + Math.round(146 * BL.METER.start), H - 32, 1, 10); txt(g, on ? 'SLOW-MO on' : KP.input.fill('SLOW-MO {slow}'), 528, H - 44, 12, on ? '#8fd0ff' : ok ? '#9fb6d0' : '#6a7a8a', { a: 'left' }); }
        if (tall()) g.restore();
        // top right: the level, the pirates left, the time
        g.fillStyle = 'rgba(10,14,24,0.72)'; g.fillRect(W - 300, 14, 286, 56);
        txt(g, R.L.n + '. ' + R.L.name, W - 24, 30, 14, '#f0e2c4', { a: 'right' });
        txt(g, (left ? left + ' pirate' + (left === 1 ? '' : 's') + ' left' : 'The hatch is open!') + '   ' + fmt(R.t), W - 24, 54, 13, left ? '#9fb6d0' : '#ffd36a', { a: 'right' });
        if (R.near && Y.gun && !Y.down) { const x = (R.near.x - cam.x) * Z, y = (R.near.y - cam.y) * Z - 22; txt(g, KP.input.fill('{pick}: swap'), x, y, 12, '#ffd36a', { st: '#000', lw: 4 }); }
        for (const p of pops) { const a = Math.max(0, 1 - p.t / 1.4); if (!p.s) continue; g.globalAlpha = a; txt(g, p.s, (p.x - cam.x) * Z, (p.y - cam.y) * Z - p.t * 24, 13, '#fff1c8', { st: '#1a0f09', lw: 4 }); g.globalAlpha = 1; }
        if (Y.down && !R.over) { const left2 = R.tides - 1; txt(g, left2 > 0 ? 'Down! ' + left2 + (left2 === 1 ? ' tide' : ' tides') + ' left' : 'Down! No tides left', W / 2, H / 2 - 40, 26, '#ffd0a0', { st: '#000', lw: 6 }); }
      }
      function drawBoard(g) {
        g.fillStyle = '#0e1a28'; g.fillRect(0, 0, W, H);
        // a dock at night: planks, the sea, a lantern
        for (let y = 0; y < H; y += 24) { g.fillStyle = y % 48 ? '#2a1d14' : '#24180f'; g.fillRect(0, y, W, 24); }
        const T0 = boardTop(); g.save(); g.translate(0, T0);
        g.fillStyle = 'rgba(14,34,54,0.85)'; g.fillRect(0, -T0, W, 110 + T0);
        for (let i = 0; i < 24; i++) { g.fillStyle = '#3c6684'; g.fillRect((i * 97 + Math.floor(t * 20)) % W, 30 + (i * 37) % 70, 10, 2); }
        txt(g, 'BILGE BLADE', W / 2, 52, 52, '#f0d79a', { st: '#1a0f09', lw: 10 });
        txt(g, 'Doubloons: ' + P.data().coins + '   ·   Levels won: ' + P.cleared() + ' of ' + BL.LEVELS.length, W / 2, 104, 16, '#c8d6e4');
        g.restore();
        const o = at();
        if (!over) btns.forEach((q, i) => { // (K11-P: under Settings the list is Settings' own buttons, drawn by it)
          const hot = i === o;
          if (q.lvl) {
            const L = BL.LEVELS[q.lvl - 1], w = P.data().won[q.lvl];
            g.fillStyle = q.off ? '#1c1a1a' : hot ? '#5a3c22' : '#40291a'; g.fillRect(q.x, q.y, q.w, q.h);
            g.fillStyle = q.off ? '#2a2626' : '#7d5a32'; g.fillRect(q.x, q.y, q.w, 4); g.fillRect(q.x, q.y + q.h - 4, q.w, 4);
            txt(g, L.n + '. ' + L.name, q.x + 12, q.y + 21, 14, q.off ? '#6a6460' : '#f0e2c4', { a: 'left' });
            if (q.off) txt(g, 'Win level ' + (L.n - 1) + ' first', q.x + 12, q.y + 50, 13, '#6a6460', { a: 'left' });
            else if (w) { txt(g, 'Best ' + fmt(w.best) + (w.best <= L.par ? ' (quick!)' : ''), q.x + 12, q.y + 44, 13, '#ffd36a', { a: 'left' }); txt(g, 'Most tides kept: ' + w.tides, q.x + 12, q.y + 64, 12, '#9fb6d0', { a: 'left' }); }
            else { txt(g, 'Not won yet', q.x + 12, q.y + 44, 13, '#9fb6d0', { a: 'left' }); txt(g, 'Quick time ' + fmt(L.par), q.x + 12, q.y + 64, 12, '#9fb6d0', { a: 'left' }); }
            if (!q.off) txt(g, BL.parse(L).foes.length + ' pirates', q.x + 12, q.y + 84, 12, '#c8a070', { a: 'left' });
          } else drawBtn(g, q, hot);
        });
      }
      function drawBtn(g, q, hot) { g.fillStyle = hot ? '#7d5a32' : '#5a3c22'; g.fillRect(q.x, q.y, q.w, q.h); g.fillStyle = '#2a1a10'; g.fillRect(q.x, q.y + q.h - 4, q.w, 4); txt(g, q.label, q.x + q.w / 2, q.y + q.h / 2 - 1, 18, '#f7ecd2'); }
      // (K7-P) the Blade Rack
      const icon = document.createElement('canvas'); icon.width = 44; icon.height = 22; const ig = icon.getContext('2d');
      function drawRack(g) {
        g.fillStyle = 'rgba(6,10,18,0.82)'; g.fillRect(0, 0, W, H); const tl = tall(); g.fillStyle = '#2a1d14'; g.fillRect(tl ? 6 : 100, tl ? 8 : 26, tl ? W - 12 : 760, tl ? H - 16 : 496); g.fillStyle = '#7d5a32'; g.fillRect(tl ? 6 : 100, tl ? 12 : 30, tl ? W - 12 : 760, 6);
        txt(g, 'The Blade Rack', W / 2, tl ? 46 : 56, tl ? 36 : 30, '#f0d79a', { st: '#1a0f09', lw: 8 });
        txt(g, 'Doubloons: ' + P.data().coins, W / 2, tl ? 88 : 92, tl ? 20 : 16, '#ffd36a');
        const o = at();
        btns.forEach((q, i) => {
          if (!q.blade) { drawBtn(g, q, i === o); return; }
          const B = BL.BLADES[q.blade], own = P.owns(q.blade), on = P.data().blade === q.blade, can = !own && P.data().coins >= B.price;
          g.fillStyle = on ? '#4a3a20' : i === o ? '#5a3c22' : '#3a2616'; g.fillRect(q.x, q.y, q.w, q.h);
          if (on) { g.fillStyle = '#ffd36a'; g.fillRect(q.x, q.y, 4, q.h); }
          ig.clearRect(0, 0, 44, 22); A.blade(ig, { x: 6, y: 16, bA: -0.45, bSpd: 0 }, [], 0, 0, BL.bladeStats(q.blade));
          g.imageSmoothingEnabled = false; g.drawImage(icon, q.x + 4, q.y + 2, 88, 44);
          const fs = tl ? 16 : 11, ax = tl ? 100 : 12; txt(g, B.name, q.x + (tl ? 100 : 96), q.y + (tl ? 20 : 16), tl ? 21 : 15, '#f0e2c4', { a: 'left' });
          // the short line, wrapped to two lines under the name
          g.font = '400 ' + fs + 'px ' + UI; const words = B.about.split(' '), lines = ['']; for (const w of words) { const t = lines[lines.length - 1] ? lines[lines.length - 1] + ' ' + w : w; if (g.measureText(t).width > q.w - ax - 12 && lines[lines.length - 1]) lines.push(w); else lines[lines.length - 1] = t; }
          lines.slice(0, 2).forEach((l, k) => txt(g, l, q.x + ax, q.y + (tl ? 47 : 50) + k * (tl ? 20 : 14), fs, '#c8b8a0', { a: 'left', w: 400 }));
          txt(g, on ? 'Taken' : own ? 'Take' : (rackAsk === q.blade ? 'Tap again: ' : 'Buy: ') + B.price, q.x + q.w - 10, q.y + (tl ? 20 : 16), tl ? 19 : 14, on ? '#ffd36a' : own ? '#9fd0a0' : can ? '#f7ecd2' : '#7a6a5a', { a: 'right' });
        });
        if (rackMsg) txt(g, rackMsg, W / 2, tl ? H - 102 : 458, tl ? 18 : 14, '#ffd0a0');
      }
      // (K11-O) a screen made for 960 x 540, drawn as it is, in the middle of a tall picture
      let RW = 960, RH = 540; // (the real picture's size, while a boxed screen draws)
      function boxed(g, fn) { const w0 = W, h0 = H; RW = W; RH = H; g.save(); g.translate(OX, OY); W = 960; H = 540; try { fn(); } finally { W = w0; H = h0; RW = 960; RH = 540; g.restore(); } }
      function drawPanel(g, title) { g.fillStyle = 'rgba(6,10,18,0.78)'; g.fillRect(-OX, -OY, Math.max(W, RW), Math.max(H, RH)); g.fillStyle = '#2a1d14'; g.fillRect(220, 70, 520, 430); g.fillStyle = '#7d5a32'; g.fillRect(220, 70, 520, 6); txt(g, title, W / 2, 110, 30, '#f0d79a', { st: '#1a0f09', lw: 8 }); }

      layout();
      return {
        touchIdle: () => { const Y = R && R.you, out = []; if (!(R && R.K && R.K.stab) || (Y && Y.gun)) out.push('stab'); if (!(Y && Y.gun)) out.push('fire'); if (!(R && R.near && Y && Y.gun)) out.push('pick'); return out; }, // (K11-I: phone buttons that can't do anything now fade out)
        inMatch: () => mode === 'play', back: () => toBoard(), // (K11-F: the hub knows the level board is a menu: no touch buttons there, Quit goes back one)
        update(dt) {
          t += dt; shake = Math.max(0, shake - dt * 1.5);
          const wd = dt * (mode === 'play' && !over ? slowNow : 1); /* (bits of the world slow down with it; words do not) */
          for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.x += p.vx * wd; p.y += p.vy * wd; p.vx *= Math.pow(0.9, wd * 60); p.vy *= Math.pow(0.9, wd * 60); p.life -= wd; if (p.life <= 0) parts.splice(i, 1); }
          for (let i = pops.length - 1; i >= 0; i--) { pops[i].t += dt; if (pops[i].t > 1.4) pops.splice(i, 1); }
          if (over === 'rack') { if (inp.wasPressed('back') || inp.wasPressed('heavy')) { over = null; layout(); return; } press(); return; }
          if (over === 'set') { if (inp.wasPressed('back') || inp.wasPressed('heavy')) { over = null; layout(); return; } press(); return; }
          if (mode === 'board') { press(); return; }
          if (over === 'card') { cardT += dt; if (inp.wasPressed('again')) { begin(lvl); return; } if (inp.wasPressed('back')) { toBoard(); return; } if (cardT > 0.3) press(); return; }
          if (mode === 'play') { if (inp.wasPressed('back')) { toBoard(); return; } play(dt); }
        },
        render() {
          const g = ctx.g;
          if (mode === 'board') { drawBoard(g); if (over === 'rack') { drawRack(g); return; } if (over === 'set') boxed(g, () => { drawPanel(g, 'Settings'); const o = at(); btns.forEach((q, i) => drawBtn(g, q, i === o)); }); return; }
          drawWorld();
          const sx = shake > 0 ? Math.round((Math.random() - 0.5) * shake * 8) : 0, sy = shake > 0 ? Math.round((Math.random() - 0.5) * shake * 8) : 0;
          g.imageSmoothingEnabled = false; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.drawImage(buf, sx, sy, W, H);
          drawHud(g);
          if (over === 'card') boxed(g, () => {
            drawPanel(g, res.won ? 'Level won!' : 'Out of tides');
            const L = R.L;
            txt(g, L.n + '. ' + L.name, W / 2, 160, 18, '#f0e2c4');
            if (res.won) {
              txt(g, 'Time ' + fmt(res.time) + (res.par ? '  ·  quick time!' : '  ·  quick time ' + fmt(L.par)), W / 2, 210, 16, res.par ? '#ffd36a' : '#c8d6e4');
              txt(g, 'Tides kept: ' + res.tides + ' of ' + BL.TIDES + '   ·   Parries: ' + res.parries, W / 2, 246, 16, '#c8d6e4');
              txt(g, '+' + res.pay + ' doubloons', W / 2, 300, 24, '#ffd36a', { st: '#1a0f09', lw: 6 });
            } else { txt(g, 'Pirates dropped: ' + res.kills + ' of ' + R.foes.length, W / 2, 220, 16, '#c8d6e4'); txt(g, 'The level starts over from the dock.', W / 2, 260, 16, '#9fb6d0'); }
            const o = at(); btns.forEach((q, i) => drawBtn(g, q, i === o));
          });
        },
        padSpots: () => (mode === 'play' && !over ? null : btns.filter((q) => !q.off).map((q) => ({ x: q.x + OX, y: q.y + OY, w: q.w, h: q.h }))),
        onPause() {}, onResume() {},
        onResize() { // (K11-O) the host changed the picture's shape: upright on a phone it is drawn tall
          const w = ctx.width, h = ctx.height; if (w === W && h === H) return;
          W = w; H = h; VW = Math.round(W / Z); VH = Math.round(H / Z); buf.width = VW; buf.height = VH; dark.width = VW; dark.height = VH; layout();
        },
        tallNow: () => (mode === 'play' ? 660 : 600), // (a level 220 game pixels wide; the board two columns, the Blade Rack one)
        destroy() { ctx.audio.music.stop(); },
      };
    },
  });
})();
