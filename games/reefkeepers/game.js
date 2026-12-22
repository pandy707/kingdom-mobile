/* Reef Keepers - the screens: the title menu, the Shell Book, the settings and a tide. The rules are in sim.js, the
   drawing in art.js. Everything is drawn into a 320 x 180 picture and scaled up 3x. */
(function () {
  'use strict';
  const RK = globalThis.RK, A = RK.art, S = A.S, ID = 'reefkeepers', Z = 3, G = RK.GRID;
  let W = 960, H = 540, VW = RK.W, VH = RK.H; // (K11-V: taller than wide when a phone is held upright)
  const slimW = (h, min) => Math.max(min, 3 * Math.round(h / Math.max(1, (+globalThis.innerHeight - 150) / +globalThis.innerWidth || 1.78) / 3)); // (how wide to draw so a page h high fits)
  const CARDK = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'];
  const FOE_Y = { blob: 1, cancrab: 1, crab: 1, eel: -8, barrel: 1 };

  KP.registerGame({
    id: ID, name: 'Reef Keepers', kind: 'progressive',
    description: 'Sludge creeps onto a coral reef. Place brave sea critters in its way, grab pearls to pay for more, and hold on until the clean tide comes in.',
    progress(save) { const P = RK.makeProgress({ get: save.get.bind(save), set() {} }), n = P.cleared(); return n >= RK.TIDES.length ? 'All ' + n + ' tides won' : n ? 'Tide ' + P.next() + ' of ' + RK.TIDES.length : 'New game'; },
    howTo: {
      goal: 'Keep the sludge away from the coral castle on the left until the clean tide comes in.',
      steps: [
        'Sludge comes in from the sunken barrels on the right, each piece in one row, and creeps left.',
        'Pick a critter card at the top ({c1} to {c6}, or click it), then click a square of sand to put it there. Each card costs pearls and needs a moment to come back.',
        'Click the pearls that float up to grab them. Pearl Oysters grow more pearls, so put some down early.',
        'Clam Cannons shoot down their own row. Urchin Walls hold sludge back. Anemones slow everything close by. Kelp Catapults lob over cans. A Puffer Pop bursts once over a 3 by 3 patch.',
        'Each row has one Giant Clam Gate at the castle. It snaps shut once on everything in the row. If sludge gets past an empty gate, the tide is lost.',
        'Win a tide to open the next one and earn a new critter.',
      ],
      controls: ['[[pad:Mouse|Stick]]: point. {pick}: pick, place or grab. {c1} to {c6}: pick a card. {prev} {next}: the card before or after. {net}: the net, to take a critter back up. {cancel}: put the card down. {speed}: 2x speed.'],
      tips: ['Two or three Pearl Oysters early pay for themselves many times over.', 'The tide bar fills as the sludge comes. The flags on it are big waves.', 'Settings has Auto-grab pearls, if clicking them is too much.'],
    },
    width: 960, height: 540, pixelated: true, hideHostTitle: true, subtitleBottom: '24%',
    icon: { rows: ['........', '..PPPP..', '.PDDDDP.', '.PWEWEP.', '.PPPPPP.', 'PPLPPLPP', '.YYYYYY.', '........'], palette: { P: '#ff8a9a', D: '#5a1a2a', W: '#ffffff', E: '#140f1c', L: '#ffc4cc', Y: '#e8d098' } },
    achievements: [
      { id: 'first', name: 'Clean Water', desc: 'Win a tide.' },
      { id: 'all', name: 'Reef Keeper', desc: 'Win all 8 tides.', goal: 8 },
      { id: 'nogate', name: 'Not One Snap', desc: 'Win a tide without using a Clam Gate.' },
      { id: 'brute', name: 'Barrel Breaker', desc: 'Stop a Barrel Brute.' },
      { id: 'puff', name: 'Big Puff', desc: 'Stop 4 sludge with one Puffer Pop.' },
      { id: 'pearls', name: 'Pearl Diver', desc: 'Grab 300 pearls.', goal: 300 },
      { id: 'bare', name: 'Back to Basics', desc: 'Win tide 3 or later with only Clam Cannons and Pearl Oysters.', secret: true },
    ],
    uses: ['pause'],
    pad: { 0: 'pick', 1: 'cancel', 2: 'net', 3: 'speed', 4: 'prev', 5: 'next' }, padMenu: { 1: 'back' },
    actions: [
      { id: 'pick', label: 'Pick / place / grab (click)', keys: ['Mouse0', null] },
      { id: 'cancel', label: 'Put the card down', keys: ['Mouse2', null] },
      { id: 'c1', label: 'Card 1', keys: ['Digit1', null] },
      { id: 'c2', label: 'Card 2', keys: ['Digit2', null] },
      { id: 'c3', label: 'Card 3', keys: ['Digit3', null] },
      { id: 'c4', label: 'Card 4', keys: ['Digit4', null] },
      { id: 'c5', label: 'Card 5', keys: ['Digit5', null] },
      { id: 'c6', label: 'Card 6', keys: ['Digit6', null] },
      { id: 'prev', label: 'The card before', keys: ['KeyZ', null] },
      { id: 'next', label: 'The card after', keys: ['KeyX', null] },
      { id: 'net', label: 'The net (take a critter back up)', keys: ['KeyQ', null] },
      { id: 'speed', label: '2x speed on / off', keys: ['KeyF', null] },
      { id: 'back', label: 'Go back (menus)', keys: ['Backspace', 'Escape'] },
    ],

    create(ctx) {
      const inp = ctx.input, P = RK.makeProgress(ctx.save), low = () => ctx.quality === 'low', calm = () => !!ctx.reduceMotion;
      const opts = () => P.data().opts;
      let mode = 'menu', over = null, btns = [], t = 0, T = null, tideN = P.next(), sel = -1, netOn = false, ended = false, endT = 0, res = null;
      let parts = [], pops = [], banner = null, shake = 0, seed = (Date.now() % 100000) + 1, said = {}, bookI = 0, gateAnim = [0, 0, 0, 0, 0];
      // skins: what each kind is wearing (read again when it changes), and the shop's page
      let worn = {}, skinKind = 'pearl', skinSel = 0;
      const wornNow = () => { worn = {}; for (const k of RK.SKIN_KINDS) worn[k] = P.worn(k); };
      const sk = (id) => (worn[id] ? A.skin(id, worn[id]) : S[id]);
      const pk = () => A.skin('pearl', worn.pearl);
      wornNow();
      const buf = document.createElement('canvas'); buf.width = VW; buf.height = VH; const b = buf.getContext('2d'); b.imageSmoothingEnabled = false;

      /* ---------- (K11-V) held upright the reef stands on end: sludge comes down from the top. The rules know nothing of it: ----------
         they keep their 320 x 180 places, and these turn them into places on the picture and back. */
      const tl = () => VH > VW, B = { x: 5, y: 30, cw: 30, ch: 20, foot: 226 };
      function placeReef() { B.foot = VH - 60; B.x = Math.round((VW - 150) / 2); B.ch = Math.max(12, Math.floor((B.foot - 30 - 17) / 9)); B.y = B.foot - 17 - B.ch * 9; }
      const colX = (r) => B.x + r * B.cw + B.cw / 2, lineY = (x) => Math.round(B.y + 9 * B.ch - 1 - (x - G.x0 - G.tw / 2) / G.tw * B.ch);
      const rowOf = (y) => Math.max(0, Math.min(G.rows - 1, Math.ceil((y - RK.rowY(0)) / G.th)));
      const spot = (x, r, dy) => (tl() ? [colX(r), lineY(x) + (dy || 0)] : [x, RK.rowY(r) + (dy || 0)]); // a place in a row
      const seen = (x, y) => (tl() ? spot(x, rowOf(y), y - RK.rowY(rowOf(y))) : [x, y]); // any place

      // sounds, made here
      const tone = (f, d, type, v, o) => { if (opts().sound) ctx.audio.tone(Object.assign({ freq: f, dur: d || 0.08, type: type || 'triangle', vol: v || 0.05 }, o)); };
      const hiss = (d, v, f) => { if (opts().sound) ctx.audio.noise({ dur: d, vol: v, filter: f }); };
      const music = () => { if (opts().music && mode === 'play' && !ended) ctx.audio.music.play(RK.TUNE); else ctx.audio.music.stop(); };
      const bump = (n) => { if (opts().shake && !calm()) shake = Math.max(shake, n); };

      /* ---------- buttons (in the 320 x 180 picture) ---------- */
      const btn = (o) => btns.push(o);
      const mx = () => inp.mouse.x / Z, my = () => inp.mouse.y / Z;
      const at = () => (inp.mouse.inside ? btns.findIndex((q) => !q.off && mx() >= q.x && mx() <= q.x + q.w && my() >= q.y && my() <= q.y + q.h) : -1);
      function layoutTall() {
        const w = VW - 20;
        if (over === 'set') {
          [['sound', 'SOUND'], ['music', 'MUSIC'], ['shake', 'SCREEN SHAKE'], ['autoGrab', 'AUTO-GRAB PEARLS']].forEach(([k, label], i) => btn({ x: 16, y: 96 + i * 32, w: VW - 32, h: 26, label: label + ': ' + (opts()[k] ? 'ON' : 'OFF'), fn: () => { P.opt(k, !opts()[k]); if (k === 'music') music(); if (k === 'autoGrab' && T) T.autoGrab = opts().autoGrab; layout(); } }));
          btn({ x: 16, y: 232, w: VW - 32, h: 28, label: 'BACK', fn: () => { over = null; layout(); } });
        } else if (over === 'skins') {
          const x0 = Math.round((VW - 184) / 2);
          RK.SKIN_KINDS.forEach((k, i) => btn({ x: x0 + (i % 4) * 46, y: 22 + Math.floor(i / 4) * 27, w: 44, h: 25, tab: k, fn: () => { skinKind = k; skinSel = 0; layout(); } }));
          RK.SKINS[skinKind].forEach((x, i) => btn({ x: x0 + (i % 4) * 46, y: 82 + Math.floor(i / 4) * 40, w: 44, h: 37, skin: i, fn: () => { skinSel = i; layout(); } }));
          const x = RK.SKINS[skinKind][skinSel], open = P.skinOpen(skinKind, x.id);
          if (open && worn[skinKind] !== x.id) btn({ x: x0, y: VH - 62, w: 184, h: 25, label: 'WEAR IT', main: true, fn: () => { P.wear(skinKind, x.id); wornNow(); tone(880, 0.06, 'triangle', 0.04); layout(); } });
          else if (!open && x.price) { const can = P.data().stars >= x.price; btn({ x: x0, y: VH - 62, w: 184, h: 25, label: 'BUY: ' + x.price, main: can, off: !can, fn: () => { if (P.buy(skinKind, x.id) === null) { wornNow(); [784, 988, 1318].forEach((f, i) => tone(f, 0.1, 'triangle', 0.04, { delay: i * 0.07 })); } layout(); } }); }
          btn({ x: x0, y: VH - 32, w: 184, h: 24, label: 'BACK', fn: () => { over = null; layout(); } });
        } else if (over === 'book') {
          const n = bookList().length, y = VH - 60;
          btn({ x: 16, y, w: 40, h: 28, label: '<', fn: () => { bookI = (bookI + n - 1) % n; layout(); } });
          btn({ x: VW - 56, y, w: 40, h: 28, label: '>', fn: () => { bookI = (bookI + 1) % n; layout(); } });
          btn({ x: 62, y, w: VW - 124, h: 28, label: 'BACK', fn: () => { over = null; layout(); } });
        } else if (mode === 'menu') {
          const open = P.open(tideN), y = VH - 166;
          btn({ x: 10, y, w, h: 30, label: open ? 'PLAY TIDE ' + tideN : 'LOCKED', main: open, off: !open, fn: begin });
          btn({ x: 10, y: y + 36, w: 34, h: 32, label: '<', fn: () => { tideN = tideN > 1 ? tideN - 1 : RK.TIDES.length; layout(); } });
          btn({ x: VW - 44, y: y + 36, w: 34, h: 32, label: '>', fn: () => { tideN = tideN < RK.TIDES.length ? tideN + 1 : 1; layout(); } });
          btn({ x: 10, y: y + 74, w, h: 25, label: 'SHELL BOOK', fn: () => { over = 'book'; bookI = 0; layout(); } });
          btn({ x: 10, y: y + 103, w, h: 25, label: 'SKINS', fn: () => { over = 'skins'; skinSel = 0; wornNow(); layout(); } });
          btn({ x: 10, y: y + 132, w, h: 25, label: 'SETTINGS', fn: () => { over = 'set'; layout(); } });
        } else if (mode === 'play' && T && !T.over) {
          const x0 = Math.round((VW - 154) / 2);
          T.cards.forEach((cd, i) => btn({ x: x0 + i * 26, y: VH - 33, w: 24, h: 31, card: i, fn: () => pickCard(i) }));
          btn({ x: VW - 58, y: VH - 57, w: 22, h: 22, isNet: true, fn: () => { netOn = !netOn; sel = -1; tone(netOn ? 700 : 500, 0.04, 'square', 0.03); } });
          btn({ x: VW - 33, y: VH - 57, w: 30, h: 22, label: opts().fast ? '2X' : '1X', fn: toggleSpeed });
        }
      }
      function layout() {
        btns = [];
        if (tl()) { layoutTall(); return; }
        if (over === 'set') {
          const row = (k, label, y) => btn({ x: 100, y, w: 120, h: 13, label: label + ': ' + (opts()[k] ? 'ON' : 'OFF'), fn: () => { P.opt(k, !opts()[k]); if (k === 'music') music(); if (k === 'autoGrab' && T) T.autoGrab = opts().autoGrab; layout(); } });
          row('sound', 'SOUND', 44); row('music', 'MUSIC', 59); row('shake', 'SCREEN SHAKE', 74); row('autoGrab', 'AUTO-GRAB PEARLS', 89);
          btn({ x: 125, y: 112, w: 70, h: 14, label: 'BACK', fn: () => { over = null; layout(); } });
          return;
        }
        if (over === 'skins') {
          RK.SKIN_KINDS.forEach((k, i) => btn({ x: 48 + i * 32, y: 20, w: 30, h: 24, tab: k, fn: () => { skinKind = k; skinSel = 0; layout(); } }));
          RK.SKINS[skinKind].forEach((x, i) => btn({ x: 24 + (i % 4) * 41, y: 50 + Math.floor(i / 4) * 39, w: 38, h: 36, skin: i, fn: () => { skinSel = i; layout(); } }));
          const x = RK.SKINS[skinKind][skinSel], open = P.skinOpen(skinKind, x.id);
          if (open && worn[skinKind] !== x.id) btn({ x: 204, y: 134, w: 86, h: 14, label: 'WEAR IT', main: true, fn: () => { P.wear(skinKind, x.id); wornNow(); tone(880, 0.06, 'triangle', 0.04); layout(); } });
          else if (!open && x.price) { const can = P.data().stars >= x.price; btn({ x: 204, y: 134, w: 86, h: 14, label: 'BUY: ' + x.price, main: can, off: !can, fn: () => { if (P.buy(skinKind, x.id) === null) { wornNow(); [784, 988, 1318].forEach((f, i) => tone(f, 0.1, 'triangle', 0.04, { delay: i * 0.07 })); } layout(); } }); }
          btn({ x: 24, y: 152, w: 60, h: 14, label: 'BACK', fn: () => { over = null; layout(); } });
          return;
        }
        if (over === 'book') {
          const n = bookList().length;
          btn({ x: 62, y: 132, w: 16, h: 13, label: '<', fn: () => { bookI = (bookI + n - 1) % n; layout(); } });
          btn({ x: 242, y: 132, w: 16, h: 13, label: '>', fn: () => { bookI = (bookI + 1) % n; layout(); } });
          btn({ x: 125, y: 132, w: 70, h: 13, label: 'BACK', fn: () => { over = null; layout(); } });
          return;
        }
        if (mode === 'menu') {
          const open = P.open(tideN);
          btn({ x: 110, y: 79, w: 100, h: 15, label: open ? 'PLAY TIDE ' + tideN : 'LOCKED', main: open, off: !open, fn: begin });
          btn({ x: 110, y: 97, w: 14, h: 11, label: '<', fn: () => { tideN = tideN > 1 ? tideN - 1 : RK.TIDES.length; layout(); } });
          btn({ x: 196, y: 97, w: 14, h: 11, label: '>', fn: () => { tideN = tideN < RK.TIDES.length ? tideN + 1 : 1; layout(); } });
          btn({ x: 232, y: 79, w: 66, h: 12, label: 'SHELL BOOK', fn: () => { over = 'book'; bookI = 0; layout(); } });
          btn({ x: 232, y: 94, w: 66, h: 12, label: 'SETTINGS', fn: () => { over = 'set'; layout(); } });
          btn({ x: 232, y: 109, w: 66, h: 12, label: 'SKINS', fn: () => { over = 'skins'; skinSel = 0; wornNow(); layout(); } });
          return;
        }
        if (mode === 'play' && T && !T.over) {
          T.cards.forEach((cd, i) => btn({ x: 48 + i * 26, y: 2, w: 24, h: 31, card: i, fn: () => pickCard(i) }));
          btn({ x: 206, y: 6, w: 22, h: 22, isNet: true, fn: () => { netOn = !netOn; sel = -1; tone(netOn ? 700 : 500, 0.04, 'square', 0.03); } });
          btn({ x: 292, y: 23, w: 24, h: 10, label: opts().fast ? '2X' : '1X', fn: toggleSpeed });
        }
      }
      function press() { const o = at(); if (o >= 0 && inp.wasPressed('pick')) { tone(660, 0.05, 'square', 0.04); btns[o].fn(); return true; } return false; }
      function toggleSpeed() { P.opt('fast', !opts().fast); tone(opts().fast ? 880 : 440, 0.05, 'square', 0.03); layout(); }
      function pickCard(i) {
        if (!T || !T.cards[i]) return; netOn = false;
        if (sel === i) { sel = -1; return; }
        const cd = T.cards[i], C = RK.CRIT[cd.id];
        if (cd.cool > 0) { tone(200, 0.06, 'square', 0.03); return; }
        if (T.pearls < C.cost) { tone(200, 0.06, 'square', 0.03); flashNeed = 0.6; return; }
        sel = i; tone(760, 0.04, 'triangle', 0.04);
      }
      let flashNeed = 0, testPlayer = false, tick = 0;

      function begin() {
        if (!P.open(tideN)) return;
        seed++; T = RK.makeTide({ n: tideN, seed, autoGrab: opts().autoGrab });
        mode = 'play'; over = null; sel = -1; netOn = false; ended = false; endT = 0; res = null; parts = []; pops = []; banner = { s: 'TIDE ' + tideN + ': ' + T.def.name.toUpperCase(), t: 0, col: '#ffffff' }; gateAnim = [0, 0, 0, 0, 0];
        layout(); music();
        if (!said.go) { said.go = true; ctx.say(KP.input.fill('Pick a critter card, then click the sand. Grab the pearls that float up.' + (tl() ? ' The sludge comes down from the top.' : ''), ID)); }
      }
      function toMenu() { mode = 'menu'; over = null; T = null; ended = false; sel = -1; netOn = false; tideN = P.next(); ctx.audio.music.stop(); layout(); }
      function finish() {
        if (ended) return; ended = true;
        res = RK.result(T); const d = P.record(T, res);
        ctx.progress('pearls', Math.min(300, d.grabbed)); if (d.grabbed >= 300) ctx.achieve('pearls');
        if (res.win) {
          ctx.achieve('first');
          if (res.gatesLeft === 5) ctx.achieve('nogate');
          const kinds = Object.keys(T.stats.kinds); if (T.n >= 3 && kinds.length && kinds.every((k) => k === 'clam' || k === 'oyster')) ctx.achieve('bare');
          const n = P.cleared(); ctx.progress('all', n); if (n >= RK.TIDES.length) ctx.achieve('all');
        }
        ctx.audio.music.stop();
        const gets = (res.win && T.def.gets ? ' New critter: ' + RK.CRIT[T.def.gets].name + '!' : '') + (res.stars ? ' +' + res.stars + ' starfish (spend them on Skins).' : '');
        ctx.end({ outcome: res.win ? 'win' : 'lose', score: res.score, title: res.win ? 'The clean tide is in!' : 'The sludge got in',
          message: 'Tide ' + T.n + ', ' + T.def.name + '. You stopped ' + res.stopped + ' sludge and lost ' + res.lost + ' critters. Clam Gates left: ' + res.gatesLeft + ' of 5.' + gets });
      }

      /* ---------- what happened in a step ---------- */
      const puff = (x0, y0, n, cols, sp, life) => { const [x, y] = seen(x0, y0); if (low()) n = Math.ceil(n / 2); for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = sp * (0.3 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 10, life: life * (0.6 + Math.random() * 0.6), col: cols[Math.floor(Math.random() * cols.length)] }); } };
      const FOECOL = { blob: ['#6a7a2a', '#9aaa3a', '#a8e03a'], cancrab: ['#d8442a', '#ff8060', '#b8c0c8'], eel: ['#2a2238', '#ff6aa0', '#6ac8ff'], barrel: ['#9a5a2a', '#c07a3a', '#a8e03a'] };
      const pop = (o) => { if (tl()) [o.x, o.y] = seen(o.x, o.y); pops.push(o); };
      function events() {
        for (const e of T.events) {
          if (e.k === 'place') { puff(e.x, e.y - 6, 8, ['#e8d098', '#ffffff', '#c8f0ff'], 30, 0.4); tone(520, 0.05, 'triangle', 0.04); tone(780, 0.07, 'triangle', 0.04, { delay: 0.05 }); }
          else if (e.k === 'shoot') { if (e.what === 'kelp') tone(240, 0.06, 'triangle', 0.03); }
          else if (e.k === 'hit') puff(e.x, e.y, 3, ['#c8f0ff', '#ffffff'], 25, 0.25);
          else if (e.k === 'clink') { tone(e.gone ? 1600 : 1300, 0.04, 'square', 0.025); pop({ x: e.x, y: e.y - 26, s: e.gone ? 'CLONK!' : 'PLINK', t: 0, col: '#fff6c0' }); if (e.gone) puff(e.x - 6, e.y - 10, 8, ['#b8c0c8', '#7a8290', '#c84a3a'], 40, 0.5); }
          else if (e.k === 'pop') { puff(e.x, e.y - 8, e.what === 'barrel' ? 26 : 12, FOECOL[e.what], e.what === 'barrel' ? 60 : 40, 0.6); tone(e.what === 'barrel' ? 160 : 320, 0.12, 'sawtooth', 0.03); if (e.what === 'barrel') { ctx.achieve('brute'); bump(0.3); } }
          else if (e.k === 'sting') tone(900, 0.05, 'sine', 0.025, { slide: 600 });
          else if (e.k === 'burst') { puff(e.x, e.y, 30, ['#ffd84a', '#fff2a0', '#ff9a3a', '#ffffff'], 80, 0.6); hiss(0.3, 0.08, 900); tone(140, 0.25, 'sawtooth', 0.05); bump(0.4); if (e.n >= 4) ctx.achieve('puff'); if (e.n) pop({ x: e.x, y: e.y - 18, s: 'POP x' + e.n, t: 0, col: '#ffd84a' }); }
          else if (e.k === 'grab') { pop({ x: e.x, y: e.y - 8, s: '+' + e.v, t: 0, col: '#ffd84a', big: 1 }); tone(1046, 0.05, 'triangle', 0.04); tone(1568, 0.07, 'triangle', 0.03, { delay: 0.04 }); }
          else if (e.k === 'grow') tone(880, 0.04, 'sine', 0.02);
          else if (e.k === 'eaten') { puff(e.x, e.y - 8, 10, ['#ffffff', '#ff8a9a', '#e8d098'], 35, 0.5); tone(180, 0.15, 'square', 0.035); }
          else if (e.k === 'smash') { puff(e.x, e.y - 4, 10, ['#e8d098', '#c8aa6a'], 40, 0.4); hiss(0.12, 0.07, 500); bump(0.25); }
          else if (e.k === 'gate') { gateAnim[e.row] = 0.001; hiss(0.2, 0.08, 700); tone(260, 0.2, 'square', 0.05); bump(0.35); if (!said.gate) { said.gate = true; ctx.say('A Clam Gate snapped shut. Each one works only once.'); } }
          else if (e.k === 'flag') { banner = { s: e.n === 1 ? 'A BIG WAVE IS COMING!' : 'FINAL WAVE!', t: 0, col: e.n === 1 ? '#ffd84a' : '#ff8a7a' }; tone(392, 0.2, 'square', 0.05); tone(523, 0.3, 'square', 0.05, { delay: 0.18 }); }
          else if (e.k === 'won') { banner = { s: 'THE CLEAN TIDE IS IN!', t: 0, col: '#8ae4f4' }; [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.2, 'triangle', 0.05, { delay: i * 0.12 })); }
          else if (e.k === 'lost') { banner = { s: 'THE SLUDGE GOT IN!', t: 0, col: '#ff8a7a' }; tone(220, 0.4, 'sawtooth', 0.05); tone(147, 0.6, 'sawtooth', 0.05, { delay: 0.3 }); bump(0.6); }
          else if (e.k === 'scoop') { puff(e.x, e.y - 6, 6, ['#e8e0c8', '#ffffff'], 25, 0.3); tone(400, 0.06, 'triangle', 0.03); }
        }
        T.events.length = 0;
      }

      /* ---------- a step ---------- */
      function cellUnder() {
        if (!tl()) return RK.cellAt(mx(), my());
        const r = Math.floor((mx() - B.x) / B.cw), c = G.cols - 1 - Math.floor((my() - B.y) / B.ch); return c >= 0 && c < G.cols && r >= 0 && r < G.rows ? { c, r } : null;
      }
      function grab() { // the pearl under the pointer
        if (!tl()) return RK.grabAt(T, mx(), my());
        let best = null, bd = 13; for (const p of T.loose) { const [x, y] = seen(p.x, p.y), d = Math.hypot(x - mx(), y - 4 - my()); if (d <= bd) { bd = d; best = p; } } return best ? RK.grab(T, best) : false;
      }
      function play(dt) {
        layout();
        if (inp.wasPressed('speed')) toggleSpeed();
        CARDK.forEach((k, i) => { if (inp.wasPressed(k)) pickCard(i); });
        const n = T.cards.length;
        if (inp.wasPressed('next')) { let i = sel; for (let k = 0; k < n; k++) { i = (i + 1) % n; const cd = T.cards[i]; if (cd.cool <= 0 && T.pearls >= RK.CRIT[cd.id].cost) { sel = i; netOn = false; tone(760, 0.04, 'triangle', 0.04); break; } } }
        if (inp.wasPressed('prev')) { let i = sel < 0 ? 0 : sel; for (let k = 0; k < n; k++) { i = (i + n - 1) % n; const cd = T.cards[i]; if (cd.cool <= 0 && T.pearls >= RK.CRIT[cd.id].cost) { sel = i; netOn = false; tone(760, 0.04, 'triangle', 0.04); break; } } }
        if (inp.wasPressed('net')) { netOn = !netOn; sel = -1; tone(netOn ? 700 : 500, 0.04, 'square', 0.03); }
        if (inp.wasPressed('cancel') || inp.wasPressed('back')) { sel = -1; netOn = false; }
        if (!press() && inp.wasPressed('pick')) {
          if (grab()) { /* grabbed a pearl */ }
          else {
            const cl = cellUnder();
            if (cl && netOn) { if (RK.scoop(T, cl.c, cl.r)) netOn = false; }
            else if (cl && sel >= 0) { const why = RK.place(T, sel, cl.c, cl.r); if (!why) sel = -1; else tone(200, 0.06, 'square', 0.03); }
          }
        }
        if (sel >= 0 && (T.cards[sel].cool > 0 || T.pearls < RK.CRIT[T.cards[sel].id].cost)) sel = -1;
        if (testPlayer && ++tick % 6 === 0) RK.autoPlay(T); // (Dev tools: the test player)
        const steps = opts().fast ? 2 : 1;
        for (let i = 0; i < steps && !T.over; i++) RK.step(T, dt);
        events();
        if (T.over) { endT += dt; if (endT > 1.6) finish(); }
      }

      /* ---------- drawing a tide ---------- */
      const bob = (id, sp, amp) => (calm() ? 0 : Math.round(Math.sin(t * sp + id * 1.7) * amp));
      function hpBar(x, y, f, col) { A.R(b, x - 8, y, 16, 3, A.OL); A.R(b, x - 7, y + 1, Math.max(0, Math.round(14 * f)), 1, col); }
      function drawGate(r) {
        const [x, y] = spot(39, r, -4);
        if (T.gates[r]) A.put(b, S.gate, x, y);
        else if (gateAnim[r] > 0 && gateAnim[r] < 0.8) { b.globalAlpha = 1 - gateAnim[r] / 0.8; const m = gateAnim[r] * 30; A.put(b, S.gate, tl() ? x : x + m, tl() ? y - m : y); b.globalAlpha = 1; }
      }
      function drawCrit(k) {
        const [x, y] = spot(k.x, k.r);
        A.ellipse(b, x, y - 1, 8, 2, 'rgba(90,60,20,.3)');
        let spr = sk(k.k), dy = bob(k.id, 2.2, 1), sc = 1;
        if (k.k === 'urchin' && k.hp < k.max * 0.5) spr = A.skin('urchinHurt', worn.urchin);
        if (k.k === 'puffer') { sc = 1; dy = 0; const f = 1 - Math.max(0, k.fuse) / RK.CRIT.puffer.fuse; if (Math.floor(t * (6 + f * 18)) % 2) spr = A.flash(sk('puffer')); }
        A.put(b, k.hit > 0 && Math.floor(t * 30) % 2 ? A.flash(spr) : spr, x, y + dy, sc);
        if (k.hp < k.max && k.k !== 'puffer') hpBar(x, y + 1, k.hp / k.max, k.hp / k.max < 0.35 ? '#ff5a5a' : '#7affa0');
      }
      function drawFoe(f) {
        const [x, y] = spot(f.x, f.row), kind = f.k === 'cancrab' && f.can <= 0 ? 'crab' : f.k, spr = S[kind];
        const walk = f.bite != null ? Math.round(Math.sin(t * 14 + f.wob) * 1) : 0, dy = f.k === 'eel' ? bob(f.id, 3, 2) : f.bite != null ? 0 : -Math.abs(Math.round(Math.sin(t * 5 + f.wob) * 1));
        A.ellipse(b, x, y - 1, 8, 2, 'rgba(60,50,20,.35)');
        const lift = f.k === 'barrel' && f.bite != null ? -Math.round(Math.min(1, f.smashT / RK.FOE.barrel.smash) * 4) : 0;
        A.put(b, f.hit > 0 ? A.flash(spr) : spr, x + walk, y + FOE_Y[kind] + dy + lift);
        if (f.slowT > 0 && Math.floor(t * 6 + f.wob) % 2) { A.P(b, x - 6, y - 14, '#ffc4cc'); A.P(b, x + 5, y - 20, '#ffffff'); }
        if (f.hp < f.max) hpBar(x, y + 1, f.hp / f.max, '#ff8a5a');
      }
      function drawTide() {
        const tall = tl(); if (tall) placeReef();
        b.drawImage(tall ? A.tallField(VW, VH, B) : A.field(), 0, 0);
        if (!tall) for (let r = 0; r < G.rows; r++) drawGate(r);
        // where the card would go
        const cl = inp.mouse.inside ? cellUnder() : null;
        if (cl && (sel >= 0 || netOn) && !T.over) {
          const tw = tall ? B.cw : G.tw, th = tall ? B.ch : G.th, x = tall ? B.x + cl.r * tw : G.x0 + cl.c * tw, y = tall ? B.y + (G.cols - 1 - cl.c) * th : G.y0 + cl.r * th, taken = !!T.grid[cl.r][cl.c], bad = sel >= 0 ? taken : !taken, col = bad ? '#ff5a5a' : '#ffd84a';
          A.R(b, x, y, tw, th, bad ? 'rgba(255,90,90,.18)' : 'rgba(255,216,74,.18)');
          for (let i = 0; i < tw; i += 2) { A.P(b, x + i, y, col); A.P(b, x + i, y + th - 1, col); }
          for (let i = 0; i < th; i += 2) { A.P(b, x, y + i, col); A.P(b, x + tw - 1, y + i, col); }
          if (sel >= 0 && !taken) { const [px, py] = spot(RK.cellX(cl.c), cl.r); b.globalAlpha = 0.45; A.put(b, sk(T.cards[sel].id), px, py); b.globalAlpha = 1; }
        }
        if (tall) { // everything from the far end to the near one
          const L = T.foes.map((f) => [f.x, () => drawFoe(f)]); for (const row of T.grid) for (const k of row) if (k) L.push([k.x + 0.5, () => drawCrit(k)]);
          L.sort((p, q) => q[0] - p[0]).forEach((e) => e[1]()); for (let r = 0; r < G.rows; r++) drawGate(r);
        } else for (let r = 0; r < G.rows; r++) { // each row from the back: critters, then sludge
          for (let c = 0; c < G.cols; c++) if (T.grid[r][c]) drawCrit(T.grid[r][c]);
          for (const f of T.foes) if (f.row === r) drawFoe(f);
        }
        // shots, stings, pearls, bits
        for (const s of T.shots) { const [x, y] = spot(s.x, s.row, s.y - RK.rowY(s.row)); A.put(b, s.k === 'bub' ? S.bub : S.pebble, x, y + 3); }
        for (const p of T.loose) { if (p.life - p.age < 2 && Math.floor(t * 8) % 2) continue; const [x, y] = seen(p.x, p.y), q = pk(); A.pearl(b, Math.round(x), Math.round(y + bob(p.id, 3, 1)), calm() ? 0 : t * 1.6 + p.id * .37, q.spr, q.pal); }
        for (const p of parts) { b.fillStyle = p.col; b.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); }
        for (const p of pops) { b.globalAlpha = Math.max(0, 1 - p.t / 1.1); A.say(b, p.s, p.x, p.y - p.t * 12, p.col, { a: 'c', s: p.big ? 2 : 1 }); b.globalAlpha = 1; }
        if (tall) hudTall(); else drawHud();
        if (banner && banner.t < 2.6) { const y = tall ? B.y + 70 : 86, a = Math.min(1, (2.6 - banner.t) * 2); b.globalAlpha = a; A.R(b, 0, y - 4, VW, 17, 'rgba(6,24,44,.75)'); A.say(b, banner.s, VW / 2, y, banner.col, { a: 'c', s: 1 }); b.globalAlpha = 1; }
      }
      function tideBar(x0, y, w) {
        A.R(b, x0, y, w + 2, 7, A.OL); A.R(b, x0 + 1, y + 1, w, 5, '#2a2e18');
        const f = RK.progress(T), fill = Math.round(w * f);
        for (let x = 0; x < w; x++) A.R(b, x0 + 1 + x, y + 1, 1, 5, x < fill ? '#4ac4e0' : '#6a6a2a');
        for (const m of RK.flagMarks(T)) { const x = x0 + 1 + Math.round(w * m); A.R(b, x, y - 2, 1, 9, '#c03a3a'); A.R(b, x + 1, y - 2, 3, 2, '#ff6a5a'); }
      }
      // upright: the tide along the top; pearls, the net, the speed and the cards under your thumbs
      function hudTall() {
        const o = at(); A.R(b, 0, 0, VW, 13, 'rgba(6,24,44,.9)');
        A.say(b, 'TIDE ' + T.n, 4, 3, '#e8f8ff'); tideBar(46, 3, VW - 108); A.say(b, 'WAVE ' + Math.max(1, Math.min(2, T.flags + (T.flags < 2 ? 1 : 0))) + '/2', VW - 4, 3, '#cfe8f4', { a: 'r' });
        b.save(); b.translate(0, VH - 64); A.shell(b, pk().pal); A.say(b, '' + T.pearls, 25, 13, flashNeed > 0 && Math.floor(t * 10) % 2 ? '#ff5a5a' : '#ffd84a'); b.restore();
        btns.forEach((q, i) => {
          if (q.card != null) drawCardBtn(q, T.cards[q.card], false, false);
          else if (q.isNet) { A.R(b, q.x, q.y, 22, 22, netOn ? '#ffd84a' : A.OL); A.R(b, q.x + 1, q.y + 1, 20, 20, netOn ? '#3a7aa8' : '#2a5a7a'); A.net(b, q.x, q.y); }
          else { A.panel(b, q.x, q.y, q.w, q.h, false); A.say(b, q.label, q.x + q.w / 2, q.y + 8, opts().fast ? '#ffd84a' : '#cfe8f4', { a: 'c', sh: null }); }
        });
        const q = o >= 0 && inp.isDown('pick') ? btns[o] : null; // (hold a card to read about it)
        if (q && (q.card != null || q.isNet)) {
          const C = q.isNet ? { name: 'Net', about: 'Take a critter back up. No pearls back.' } : RK.CRIT[T.cards[q.card].id], lines = wrap(C.about, Math.floor((VW - 14) / 6)), h = 14 + lines.length * 9, y = B.foot - h - 2;
          A.panel(b, 2, y, VW - 4, h); A.say(b, C.name.toUpperCase() + (C.cost ? ' - ' + C.cost : ''), 6, y + 4, '#ffd84a'); lines.forEach((L, k) => A.say(b, L, 6, y + 13 + k * 9, '#e8f8ff', { sh: null }));
        }
      }
      function drawCardBtn(q, cd, hot, num) {
        const { x, y } = q, C = RK.CRIT[cd.id], poor = T.pearls < C.cost;
        A.R(b, x, y, 24, 31, A.OL); A.R(b, x + 1, y + 1, 22, 29, hot ? '#fffaf0' : '#f4e4c8'); A.R(b, x + 2, y + 2, 20, 20, '#2a8ac0'); A.R(b, x + 2, y + 16, 20, 6, '#e8d098');
        b.save(); b.beginPath(); b.rect(x + 2, y + 2, 20, 20); b.clip(); A.put(b, sk(cd.id), x + 12, y + 23); b.restore();
        A.say(b, '' + C.cost, x + 12, y + 23, poor ? '#b03a3a' : '#2a1a10', { a: 'c', sh: null });
        if (cd.cool > 0) { const f = cd.cool / C.cool; A.R(b, x + 1, y + 1, 22, Math.round(29 * f), 'rgba(6,16,30,.65)'); }
        else if (poor) A.R(b, x + 1, y + 1, 22, 21, 'rgba(6,16,30,.35)');
        if (num) A.say(b, '' + (q.card + 1), x + 3, y + 3, '#ffffff', { sh: A.OL });
        if (sel === q.card) { A.R(b, x - 1, y - 1, 26, 1, '#ffd84a'); A.R(b, x - 1, y + 31, 26, 1, '#ffd84a'); A.R(b, x - 1, y - 1, 1, 33, '#ffd84a'); A.R(b, x + 24, y - 1, 1, 33, '#ffd84a'); }
      }
      function drawHud() {
        const o = at();
        A.shell(b, pk().pal); A.say(b, '' + T.pearls, 25, 13, flashNeed > 0 && Math.floor(t * 10) % 2 ? '#ff5a5a' : '#ffd84a');
        T.cards.forEach((cd, i) => drawCardBtn({ x: 48 + i * 26, y: 2, card: i }, cd, o >= 0 && btns[o].card === i, true));
        const nh = o >= 0 && btns[o].isNet;
        A.R(b, 206, 6, 22, 22, netOn ? '#ffd84a' : A.OL); A.R(b, 207, 7, 20, 20, netOn ? '#3a7aa8' : nh ? '#2e6a90' : '#2a5a7a'); A.net(b, 206, 6);
        // the tide bar
        A.say(b, 'TIDE ' + T.n, 236, 4, '#e8f8ff');
        tideBar(240, 14, 68);
        A.disc(b, 237, 17, 4, A.OL); A.disc(b, 237, 17, 3, '#6a7a2a'); A.P(b, 236, 16, '#a8e03a');
        A.disc(b, 313, 17, 4, A.OL); A.disc(b, 313, 17, 3, '#4ac4e0'); A.P(b, 312, 16, '#c8f0ff');
        A.say(b, 'WAVE ' + Math.max(1, Math.min(2, T.flags + (T.flags < 2 ? 1 : 0))) + '/2', 238, 25, '#cfe8f4');
        const sp = btns.findIndex((q) => q.label === '1X' || q.label === '2X');
        if (sp >= 0) { const q = btns[sp]; A.panel(b, q.x, q.y, q.w, q.h, o === sp); A.say(b, q.label, q.x + q.w / 2, q.y + 2, opts().fast ? '#ffd84a' : '#cfe8f4', { a: 'c', sh: null }); }
        // what the card under the mouse is
        if (o >= 0 && btns[o].card != null) {
          const C = RK.CRIT[T.cards[btns[o].card].id], lines = wrap(C.about, 30), h = 13 + lines.length * 8;
          A.panel(b, 48, 36, 186, h); A.say(b, C.name.toUpperCase() + ' - ' + C.cost, 52, 39, '#ffd84a');
          lines.forEach((L, k) => A.say(b, L, 52, 48 + k * 8, '#e8f8ff', { sh: null }));
        } else if (o >= 0 && btns[o].isNet) { A.panel(b, 150, 36, 132, 21); A.say(b, 'NET: TAKE A CRITTER', 154, 39, '#ffd84a'); A.say(b, 'BACK UP (NO PEARLS)', 154, 48, '#e8f8ff', { sh: null }); }
      }
      const wrap = (str, n) => { const out = []; let line = ''; for (const w of str.toUpperCase().split(' ')) { if (line && (line + ' ' + w).length > n) { out.push(line); line = w; } else line = line ? line + ' ' + w : w; } if (line) out.push(line); return out; };

      /* ---------- the title menu, the Shell Book and the settings ---------- */
      function menuTall() {
        b.drawImage(A.titleTall(VW, VH), 0, 0); const y = VH - 166, o = at(), D = RK.TIDES[tideN - 1], won = P.won(tideN), m = Math.min(y - 14, 176), mid = VW / 2;
        [['oyster', -72], ['clam', -24], ['urchin', 24]].forEach(([k, x], i) => A.put(b, sk(k), mid + x, m + bob(i + 2, 2, 1), 2)); A.put(b, S.blob, mid + 74, m + 2 + bob(5, 2, 1), 2);
        A.put(b, S.eel, VW + 20 - ((t * 14) % (VW + 80)), 104 + bob(6, 3, 3)); for (let i = 0; i < 5; i++) A.ring(b, 14 + i * 42 + Math.sin(t + i) * 4, 170 - ((t * 18 + i * 31) % 160), 1 + (i % 2), 'rgba(200,240,255,.6)');
        A.R(b, 4, y - 6, VW - 8, 168, A.OL); A.R(b, 5, y - 5, VW - 10, 166, 'rgba(6,24,44,.92)'); btns.forEach((q, i) => drawBtn(q, i === o));
        A.say(b, 'TIDE ' + tideN + ' OF ' + RK.TIDES.length, mid, y + 38, '#e8f8ff', { a: 'c' }); A.say(b, D.name.toUpperCase(), mid, y + 48, won ? '#ffd84a' : P.open(tideN) ? '#cfe8f4' : '#7a8a9a', { a: 'c', sh: null });
        A.say(b, won ? 'WON - BEST ' + P.data().won[tideN].best : P.open(tideN) ? P.cleared() + ' OF ' + RK.TIDES.length + ' WON' : 'WIN TIDE ' + (tideN - 1) + ' FIRST', mid, y + 59, won ? '#ffd84a' : P.open(tideN) ? '#8aa8c0' : '#ff8a7a', { a: 'c' });
      }
      function drawMenu() {
        if (tl()) { menuTall(); return; }
        b.drawImage(A.title(), 0, 0);
        A.put(b, sk('anemone'), 30, 178 + bob(1, 2, 1)); A.put(b, sk('oyster'), 88, 178 + bob(2, 2, 1), 2); A.put(b, sk('clam'), 140, 178 + bob(3, 2, 1), 2); A.put(b, sk('urchin'), 190, 178 + bob(4, 2, 1), 2);
        A.put(b, S.blob, 242, 180 + bob(5, 2, 1), 2); A.put(b, S.barrel, 294, 180, 2);
        const ex = 330 - ((t * 14) % 420); A.put(b, S.eel, ex, 100 + bob(6, 3, 3));
        for (let i = 0; i < 6; i++) { const y = 170 - ((t * 18 + i * 31) % 160), x = 20 + i * 52 + Math.sin(t + i) * 4; A.ring(b, x, y, 1 + (i % 2), 'rgba(200,240,255,.6)'); }
        A.R(b, 106, 76, 108, 47, A.OL); A.R(b, 107, 77, 106, 45, 'rgba(6,24,44,.9)');
        const o = at(); btns.forEach((q, i) => drawBtn(q, i === o));
        const D = RK.TIDES[tideN - 1], won = P.won(tideN);
        A.say(b, 'TIDE ' + tideN + ' OF ' + RK.TIDES.length, 160, 99, '#e8f8ff', { a: 'c' });
        A.say(b, D.name.toUpperCase(), 160, 111, won ? '#ffd84a' : P.open(tideN) ? '#cfe8f4' : '#7a8a9a', { a: 'c', sh: null });
        if (won) A.say(b, 'WON - BEST ' + P.data().won[tideN].best, 270, 112, '#ffd84a', { a: 'c' });
        else if (!P.open(tideN)) A.say(b, 'WIN TIDE ' + (tideN - 1) + ' FIRST', 270, 112, '#ff8a7a', { a: 'c' });
        A.say(b, P.cleared() + ' OF ' + RK.TIDES.length + ' TIDES WON', 4, 4, '#e8f8ff');
      }
      function drawBtn(q, hot) {
        if (q.main) { A.R(b, q.x - 1, q.y - 1, q.w + 2, q.h + 2, A.OL); A.R(b, q.x, q.y, q.w, q.h, hot ? '#fff0a0' : '#ffd84a'); A.R(b, q.x, q.y + q.h - 2, q.w, 2, '#c89a20'); A.say(b, q.label, q.x + q.w / 2, q.y + Math.floor((q.h - 7) / 2), '#2a1a08', { a: 'c', sh: null }); return; }
        A.panel(b, q.x, q.y, q.w, q.h, hot && !q.off); A.say(b, q.label, q.x + q.w / 2, q.y + Math.floor((q.h - 7) / 2), q.off ? '#6a7a8a' : hot ? '#ffffff' : '#cfe8f4', { a: 'c' });
      }
      // the Shell Book: every critter and every kind of sludge, one page each
      function bookList() { return RK.CRIT_IDS.map((id) => ({ id, crit: true })).concat(RK.FOE_IDS.map((id) => ({ id, crit: false }))); }
      function drawBook() {
        const tall = tl(), mid = VW / 2, U = tall ? { px: mid - 30, py: 62, tx: mid, ty: 136, a: 'c', n: Math.floor((VW - 28) / 6), y: 50 } : { px: 70, py: 44, tx: 138, ty: 46, a: 'l', n: 20, y: 24 };
        A.R(b, 0, 0, VW, VH, 'rgba(4,12,24,.75)'); if (tall) A.panel(b, 8, 26, VW - 16, VH - 52); else A.panel(b, 56, 20, 208, 130);
        const L = bookList(), e = L[bookI], have = e.crit ? RK.cardsFor(P.cleared() + 1).includes(e.id) || RK.STARTER.includes(e.id) : true;
        const firstTide = e.crit ? (RK.TIDES.find((x) => x.gets === e.id) || {}).n : (RK.TIDES.find((x) => x.mix[e.id]) || {}).n;
        A.say(b, 'SHELL BOOK  ' + (bookI + 1) + '/' + L.length, mid, tall ? 34 : 24, '#ffd84a', { a: 'c' });
        A.say(b, e.crit ? 'REEF CRITTER' : 'SLUDGE', mid, tall ? 48 : 34, e.crit ? '#8ae4f4' : '#a8e03a', { a: 'c', sh: null });
        A.R(b, U.px, U.py, 60, 60, e.crit ? '#2a8ac0' : '#3e4628'); A.R(b, U.px, U.py + 48, 60, 12, e.crit ? '#e8d098' : '#8a8050');
        const spr = e.crit ? sk(e.id) : S[e.id], cx = U.px + 30;
        if (have) A.put(b, spr, cx, U.py + (e.id === 'eel' ? 46 : 57), e.id === 'barrel' ? 1 : 2);
        else { b.globalAlpha = 0.25; A.put(b, A.flash(spr), cx, U.py + 57, 2); b.globalAlpha = 1; A.say(b, '?', cx, U.py + 18, '#ffffff', { a: 'c', s: 2 }); }
        const X = e.crit ? RK.CRIT[e.id] : RK.FOE[e.id], al = (sh) => (sh === null ? { a: U.a, sh: null } : { a: U.a });
        A.say(b, have ? X.name.toUpperCase() : '???', U.tx, U.ty, '#ffffff', al());
        const lines = have ? wrap(X.about, U.n) : wrap(firstTide ? 'Win tide ' + (firstTide) + ' to get it.' : 'Not found yet.', U.n), foot = tall ? U.ty + 20 + lines.length * 11 : 104;
        lines.forEach((s, k) => A.say(b, s, U.tx, U.ty + (tall ? 16 + k * 11 : 12 + k * 9), '#cfe8f4', al(null)));
        if (have && e.crit) A.say(b, 'COST ' + X.cost + ' PEARLS', U.tx, foot, '#ffd84a', al(null));
        if (!e.crit && firstTide) A.say(b, 'FIRST IN TIDE ' + firstTide, U.tx, foot, '#a8e03a', al(null));
        const o = at(); btns.forEach((q, i) => drawBtn(q, i === o));
      }
      // the skin shop: a tab per kind, the skins of that kind, and the one you are looking at, big
      function star(x, y) { const c = '#ffb03a', d = '#a85a10'; A.R(b, x + 3, y, 1, 2, c); A.R(b, x, y + 2, 7, 1, c); A.R(b, x + 1, y + 3, 5, 1, c); A.R(b, x + 2, y + 4, 3, 1, c); A.R(b, x + 1, y + 5, 2, 1, c); A.R(b, x + 4, y + 5, 2, 1, c); A.P(b, x, y + 6, d); A.P(b, x + 6, y + 6, d); A.P(b, x + 3, y + 3, '#fff2a0'); }
      function showSkin(kind, id, x, y, s) {
        if (kind === 'pearl') { const q = A.skin('pearl', id); A.pearl(b, x, y - 4, 0, q.spr, q.pal); if (s > 1) { A.pearl(b, x - 14, y - 16, 0.7, q.spr, q.pal); A.pearl(b, x + 14, y - 22, 0.2, q.spr, q.pal); } return; }
        A.put(b, A.skin(kind, id), x, y, s);
      }
      function drawSkins() {
        A.R(b, 0, 0, VW, VH, 'rgba(4,12,24,.8)'); { const tall = tl(), rx = tall ? VW - 8 : 296; if (tall) A.panel(b, 2, 2, VW - 4, VH - 4); else A.panel(b, 16, 4, 288, 170);
        A.say(b, 'SKINS', tall ? 8 : 24, 9, '#ffd84a');
        const n = '' + P.data().stars; A.say(b, n + ' STARFISH', rx, 9, '#ffd84a', { a: 'r' }); star(rx - A.tw(n + ' STARFISH') - 11, 9); }
        const o = at(), d = P.data();
        btns.forEach((q, i) => {
          if (q.tab) {
            const on = q.tab === skinKind; A.R(b, q.x, q.y, q.w, q.h, on ? '#ffd84a' : A.OL); A.R(b, q.x + 1, q.y + 1, q.w - 2, q.h - 2, on ? '#3ab0d8' : i === o ? '#2a7aa8' : '#1a5a80');
            b.save(); b.beginPath(); b.rect(q.x + 1, q.y + 1, q.w - 2, q.h - 2); b.clip(); showSkin(q.tab, worn[q.tab], q.x + q.w / 2, q.y + (q.tab === 'pearl' ? 18 : 24), 1); b.restore();
          } else if (q.skin != null) {
            const x = RK.SKINS[skinKind][q.skin], open = P.skinOpen(skinKind, x.id, d), on = worn[skinKind] === x.id, pick = q.skin === skinSel;
            A.R(b, q.x, q.y, q.w, q.h, pick ? '#ffffff' : on ? '#ffd84a' : A.OL); A.R(b, q.x + 1, q.y + 1, q.w - 2, q.h - 2, i === o ? '#2a8ac0' : '#1a64a0'); A.R(b, q.x + 1, q.y + 26, q.w - 2, 9, '#e8d098');
            b.save(); b.beginPath(); b.rect(q.x + 1, q.y + 1, q.w - 2, q.h - 2); b.clip(); showSkin(skinKind, x.id, q.x + q.w / 2, q.y + (skinKind === 'pearl' ? 22 : 31), 1); b.restore();
            if (!open) { A.R(b, q.x + 1, q.y + 1, q.w - 2, q.h - 2, 'rgba(6,16,30,.55)'); if (x.price) { A.say(b, '' + x.price, q.x + 22, q.y + 27, '#ffd84a', { a: 'c' }); star(q.x + 7, q.y + 27); } else { A.R(b, q.x + 15, q.y + 14, 8, 6, '#c8d0e0'); A.R(b, q.x + 16, q.y + 10, 1, 4, '#c8d0e0'); A.R(b, q.x + 21, q.y + 10, 1, 4, '#c8d0e0'); A.R(b, q.x + 17, q.y + 9, 4, 1, '#c8d0e0'); A.P(b, q.x + 19, q.y + 16, A.OL); } }
            if (on) A.say(b, 'ON', q.x + q.w / 2, q.y + 27, '#2a1a10', { a: 'c', sh: null });
          } else drawBtn(q, i === o);
        });
        const x = RK.SKINS[skinKind][skinSel], open = P.skinOpen(skinKind, x.id, d);
        const tall = tl(), X = tall ? VW / 2 : 246, Y = tall ? 90 + Math.ceil(RK.SKINS[skinKind].length / 4) * 40 : 50;
        A.R(b, X - 50, Y, 100, 62, A.OL); A.R(b, X - 49, Y + 1, 98, 60, '#2a8ac0'); A.R(b, X - 49, Y + 48, 98, 13, '#e8d098');
        if (!open) b.globalAlpha = 0.55; showSkin(skinKind, x.id, X, Y + (skinKind === 'pearl' ? 40 : 59), 2); b.globalAlpha = 1;
        A.say(b, x.name.toUpperCase(), X, Y + 66, '#ffffff', { a: 'c' });
        const why = worn[skinKind] === x.id ? 'YOU ARE USING IT' : open ? (x.price ? 'YOURS' : skinSel === 0 ? 'THE FIRST LOOK' : 'EARNED!') : x.price ? (d.stars >= x.price ? 'COSTS ' + x.price + ' STARFISH' : 'NEED ' + (x.price - d.stars) + ' MORE STARFISH') : 'LOCKED: ' + RK.unlockText(x.unlock);
        A.say(b, why, X, Y + 75, open ? '#8ae4f4' : '#ffb08a', { a: 'c', sh: null });
        if (tall) return;
        A.say(b, 'WIN TIDES TO EARN STARFISH', 24, 132, '#cfe8f4', { sh: null });
        A.say(b, 'A FIRST WIN GIVES MORE', 24, 141, '#8aa8c0', { sh: null });
      }
      function drawSettings() {
        A.R(b, 0, 0, VW, VH, 'rgba(4,12,24,.75)'); if (tl()) A.panel(b, 6, 66, VW - 12, 204); else A.panel(b, 80, 24, 160, 110);
        A.say(b, 'SETTINGS', VW / 2, tl() ? 78 : 31, '#ffd84a', { a: 'c' });
        const o = at(); btns.forEach((q, i) => drawBtn(q, i === o));
      }

      function setSize() { VW = Math.round(W / Z); VH = Math.round(H / Z); if (buf.width !== VW || buf.height !== VH) { buf.width = VW; buf.height = VH; b.imageSmoothingEnabled = false; parts = []; pops = []; } if (tl()) placeReef(); }
      layout();
      return {
        // (K11-K) upright phone buttons: each card shows its critter and price; cards you don't have fade out
        touchNames: () => { if (!T || !T.cards) return null; const o = {}; T.cards.forEach((cd, i) => { const c = RK.CRIT[cd.id]; if (c && i < 6) o['c' + (i + 1)] = (c.name || cd.id) + ' ' + c.cost; }); return o; },
        touchIdle: () => { if (!T || !T.cards) return []; const out = []; for (let i = T.cards.length; i < 6; i++) out.push('c' + (i + 1)); if (sel < 0 && !netOn) out.push('cancel'); return out; },
        update(dt) {
          t += dt; shake = Math.max(0, shake - dt * 1.5); flashNeed = Math.max(0, flashNeed - dt);
          for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.pow(0.9, dt * 60); p.vy *= Math.pow(0.9, dt * 60); p.life -= dt; if (p.life <= 0) parts.splice(i, 1); }
          if (parts.length > 500) parts.splice(0, parts.length - 500);
          for (let i = pops.length - 1; i >= 0; i--) { pops[i].t += dt; if (pops[i].t > 1.1) pops.splice(i, 1); }
          if (banner) banner.t += dt;
          for (let r = 0; r < 5; r++) if (gateAnim[r] > 0) gateAnim[r] += dt;
          if (over) { if (inp.wasPressed('back')) { over = null; layout(); return; } press(); return; }
          if (mode === 'menu') { layout(); if (inp.wasPressed('prev')) { tideN = tideN > 1 ? tideN - 1 : RK.TIDES.length; layout(); } if (inp.wasPressed('next')) { tideN = tideN < RK.TIDES.length ? tideN + 1 : 1; layout(); } press(); return; }
          if (mode === 'play' && !ended) play(dt);
        },
        render() {
          const g = ctx.g;
          if (mode === 'menu') { drawMenu(); if (over === 'set') drawSettings(); if (over === 'book') drawBook(); if (over === 'skins') drawSkins(); }
          else drawTide();
          const sx = shake > 0 ? Math.round((Math.random() - 0.5) * shake * 8) : 0, sy = shake > 0 ? Math.round((Math.random() - 0.5) * shake * 8) : 0;
          g.imageSmoothingEnabled = false; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.drawImage(buf, sx, sy, W, H);
        },
        // controller spots: the buttons, the squares of sand and the pearls
        padSpots: () => {
          const out = btns.filter((q) => !q.off).map((q) => ({ x: q.x * Z, y: q.y * Z, w: q.w * Z, h: q.h * Z }));
          if (mode === 'play' && T && !T.over && !over && tl()) {
            for (let r = 0; r < G.rows; r++) for (let c = 0; c < G.cols; c++) out.push({ x: (B.x + r * B.cw) * Z, y: (B.y + c * B.ch) * Z, w: B.cw * Z, h: B.ch * Z });
          } else if (mode === 'play' && T && !T.over && !over) {
            for (let r = 0; r < G.rows; r++) for (let c = 0; c < G.cols; c++) out.push({ x: (G.x0 + c * G.tw) * Z, y: (G.y0 + r * G.th) * Z, w: G.tw * Z, h: G.th * Z });
            for (const p of T.loose) out.push({ x: (p.x - 5) * Z, y: (p.y - 9) * Z, w: 10 * Z, h: 10 * Z });
          }
          return out;
        },
        inMatch: () => mode === 'play',
        back: toMenu,
        dev: () => {
          const live = () => mode === 'play' && T && !T.over;
          return [
            { label: '+500 pearls', info: 'In a tide.', fn: () => (live() ? (T.pearls += 500, T.pearls + ' pearls') : 'Start a tide first.') },
            { label: 'Cards ready now', info: 'In a tide.', fn: () => (live() ? (T.cards.forEach((cd) => { cd.cool = 0; }), 'Ready.') : 'Start a tide first.') },
            { label: 'Win this tide now', info: 'In a tide.', fn: () => { if (!live()) return 'Start a tide first.'; T.planI = T.plan.length; T.come = T.total; T.foes = []; return 'Winning...'; } },
            { label: 'Test player on / off', info: 'In a tide: plays it by itself (the same simple player the checks use).', fn: () => { testPlayer = !testPlayer; return testPlayer ? 'Test player on.' : 'Test player off.'; } },
            { label: '+20 starfish', info: 'For the Skins shop (Dev save only).', fn: () => { const d = P.data(); d.stars += 20; ctx.save.set('rk', d); layout(); return d.stars + ' starfish.'; } },
            { label: 'Open every tide', info: 'Marks tides 1 to 7 as won (Dev save only).', fn: () => { const d = P.data(); for (let n = 1; n < RK.TIDES.length; n++) if (!d.won[n]) d.won[n] = { best: 1, gates: 0 }; ctx.save.set('rk', d); layout(); return 'Tides open.'; } },
          ];
        },
        debug: () => ({ mode, T, btns, ended, over, sel, netOn, tideN }),
        onPause() {}, onResume() {},
        tallNow: () => (mode === 'play' ? slimW(840, 480) : slimW(1050, 600)), tallRows: () => -1, // (K11-V)
        onResize() { if (!(ctx.width > 0 && ctx.height > 0)) return; W = ctx.width; H = ctx.height; setSize(); layout(); },
        destroy() { ctx.audio.music.stop(); W = 960; H = 540; VW = RK.W; VH = RK.H; },
      };
    },
  });
})();
