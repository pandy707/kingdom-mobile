/* Lightline - the game screen: start menu, neon arena, glowing trails, bikes, HUD, controls and sounds.
   Rules live in sim.js and numbers in data.js. */
(function () {
  'use strict';
  const kl = (a, short) => KP.input.label(a, 'lightline', short), km = (str) => KP.input.fill(str, 'lightline', true), kf = (str) => KP.input.fill(str, 'lightline'); // (K5-I: the keys you really play with)
  const LL = window.LL;
  const C = LL.GRID.cell;
  let W = 960, H = 540; // (K11-T: the start screen is taller than wide when a phone is held upright; the arena stays wide)
  const slimW = (h, min) => Math.max(min, Math.round(h / Math.max(1, (+globalThis.innerHeight - 150) / +globalThis.innerWidth || 1.78))); // (how wide to draw so a page h high fits)
  const FONT = (px, w) => (w || 800) + ' ' + px + 'px "Segoe UI", system-ui, sans-serif';
  const DIR_ANG = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
  const TRACK = { bpm: 128, lead: { type: 'sawtooth', vol: 0.05 }, bass: { type: 'square', vol: 0.09 }, style: 'arp',
    chords: [['A2', 'A3', 'C4', 'E4'], ['F2', 'F3', 'A3', 'C4'], ['C3', 'C4', 'E4', 'G4'], ['G2', 'G3', 'B3', 'D4']] };

  function text(g, s, x, y, font, col, align) { g.font = font; g.fillStyle = col; g.textAlign = align || 'left'; g.textBaseline = 'middle'; g.fillText(s, x, y); }
  function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  KP.registerGame({
    id: 'lightline',
    name: 'Lightline',
    kind: 'mini',
    description: 'Neon bikes leave walls of light. Make the others crash into yours. First to 5 round wins.',
    howTo: {
      "goal": "Make every other bike crash. First to 5 round wins.",
      "steps": [
        "Your bike never stops. It leaves a wall of light behind it.",
        "Hitting any wall crashes you. The edge of the arena depends on the Border setting: Timed (safe for the first " + LL.BORDER.time + " s of each round), Full (always safe: you turn along it) or None (it crashes you).",
        "The last bike still riding wins the round.",
        "If a round goes long, every bike speeds up."
      ],
      "controls": [
        "{up+left+down+right}: ride that way. {turnLeft*}: turn left. {turnRight*}: turn right.",
        "{boost*}: boost. Tap for a short burst, hold for longer.",
        "After you crash: hold {fastForward} to fast-forward (it gets faster the longer you hold). Press {skipRound} to skip to the next round.",
        "{hideHud} hides the UI (the round, the riders, the boost bar) for a clear view; press it again to bring it back.",
        "Start screen: [[pad:{pick1} / {pick2} / {pick3} / {pick4} pick Easy / Normal / Hard / Impossible. {up} / {down} (or the buttons) pick 1, 2 or 3 rivals. {start} starts.|the d-pad jumps between the cards and buttons, {#Pad0} picks one.]]"
      ],
      "tips": [
        "Turns are left and right of where your bike is going, not of the screen.",
        "Boost to cut in front of a bike, then turn away."
      ]
    },
    width: W, height: H,
    subtitleBottom: '26%',
    icon: {
      rows: ['.........', '.CCCCC...', '.C...C...', '.C...CCC.', '.C.....C.', '.CCCC..C.', '....C..M.', '....MMMM.', '.........'],
      palette: { C: '#27e8ff', M: '#ff3bd4' },
    },
    achievements: [
      {"id":"first-round","name":"Still Riding","desc":"Win a round."},
      {"id":"champion","name":"Champion of Light","desc":"Win a match."},
      {"id":"crasher","name":"Wall Builder","desc":"Make 25 riders crash into your wall (over all your matches).","goal":25},
      {"id":"hard-champ","name":"Neon Legend","desc":"Win a match on Hard or Impossible."},
      {"id":"flawless","name":"Flawless","desc":"Win a match without losing a round.","secret":true},
      {"id":"edge-walker","name":"No Safety Net","desc":"Win a match with the Border set to None."},
    ],
    uses: ['up', 'down', 'left', 'right', 'pause'],
    // (K5-L) controller: stick or d-pad steers (one direction at a time), A or RT boosts, LB / RB turn left / right
    padStick: 4, padCursor: false,
    pad: { 0: 'boost', 1: [], 2: 'skipRound', 3: 'hideHud', 4: 'turnLeft', 5: 'turnRight', 6: 'fastForward', 7: 'boost', 12: 'up', 13: 'down', 14: 'left', 15: 'right' },
    hideHostTitle: true, smallHud: true, // (K5-Z: more of the arena)
    padNormal: 'Push the stick or the d-pad the way you want to ride.',
    padStyles: [ // (K5-Q)
      { id: 'handlebars', name: 'Handlebars', info: 'Stick or d-pad left and right turn the bike left and right, whichever way it rides. {0} or {7} boosts.', moveKeys: [null, null, 'turnLeft', 'turnRight'],
        pad: { 0: 'boost', 1: [], 2: 'skipRound', 3: 'hideHud', 4: 'turnLeft', 5: 'turnRight', 6: 'fastForward', 7: 'boost', 14: 'turnLeft', 15: 'turnRight' } },
      { id: 'triggers', name: 'Triggers', info: '{6} turns left, {7} turns right, {0} or {1} boosts. No sticks needed.', moveKeys: [null, null, null, null],
        pad: { 0: 'boost', 1: 'boost', 2: 'skipRound', 3: 'hideHud', 4: 'fastForward', 5: [], 6: 'turnLeft', 7: 'turnRight' } },
    ],
    actions: [
      { id: 'boost', label: 'Boost (hold)', keys: ['Space', 'ShiftLeft'] },
      { id: 'turnLeft', label: 'Turn left (of where you are going)', keys: ['Mouse0', 'KeyQ'] },
      { id: 'turnRight', label: 'Turn right (of where you are going)', keys: ['Mouse2', 'KeyE'] },
      { id: 'pick1', label: 'Start screen: Easy', keys: ['Digit1', null] },
      { id: 'pick2', label: 'Start screen: Normal', keys: ['Digit2', null] },
      { id: 'pick3', label: 'Start screen: Hard', keys: ['Digit3', null] },
      { id: 'pick4', label: 'Start screen: Impossible', keys: ['Digit4', null] },
      { id: 'start', label: 'Start screen: start', keys: ['Enter', 'NumpadEnter'] },
      { id: 'fastForward', label: 'After you crash: hold to fast-forward (faster the longer you hold)', keys: ['KeyF', null] },
      { id: 'skipRound', label: 'After you crash: skip to the next round', keys: ['KeyN', null] },
      { id: 'hideHud', label: 'Hide / show the UI', keys: ['KeyU', null] }, // (K5-D)
    ],

    create(ctx) {
      const inp = ctx.input;
      let opps = Math.max(LL.OPPONENTS.min, Math.min(LL.OPPONENTS.max, +ctx.save.get('opponents', LL.OPPONENTS.start) || LL.OPPONENTS.start)); // how many rivals (K3-I)
      let m = null, menu = true, t = 0, ended = false, hover = null, menuMouse = null;
      if (ctx.save.get('levels', 1) < 2) { // (K3-P: the levels moved up one; keep your wins and pick with the bots you beat)
        const w0 = Object.assign({}, ctx.save.get('wins', {})), w1 = { easy: w0.easy || 0, normal: 0, hard: w0.normal || 0, impossible: w0.hard || 0 };
        ctx.save.set('wins', w1); ctx.save.set('difficulty', { normal: 'hard', hard: 'impossible' }[ctx.save.get('difficulty', 'normal')] || ctx.save.get('difficulty', 'normal')); ctx.save.set('levels', 2);
      }
      let diffIdx = Math.max(0, LL.DIFFICULTY_LIST.indexOf(ctx.save.get('difficulty', 'normal')));
      const wins = Object.assign({}, ctx.save.get('wins', {}));
      const parts = [], banners = [];
      let bg = null, bgRound = -1, shake = 0, lastCount = -1, boostUntil = 0, ffHeld = 0, ffSpeed = 1;
      let hudHidden = !!ctx.save.get('hudHidden', false), hudNote = 0; // (K5-D: hide the UI, remembered)
      const keyOf = (a) => kl(a);
      const glow = () => ctx.quality !== 'low';
      const cols = () => {
        const mode = KP.settings.get('video.colorblind');
        return mode === 'off' ? LL.RIDERS.map((r) => r.c) : ctx.palette().team.slice(0, 4);
      };

      // (K11-W) where the arena is on the picture. Upright it has its own shape and fits between the riders' bar and the boost bar.
      const isUp = () => W < 900, TOPUP = 28, LOWUP = 20;
      const area = () => {
        const aw = LL.GRID.w * C, ah = LL.GRID.h * C; if (!isUp()) { const k = Math.min(W / aw, H / ah); return { x: (W - aw * k) / 2, y: (H - ah * k) / 2, kx: k, ky: k }; }
        const h = H - TOPUP - LOWUP, k = Math.min(W / aw, h / ah), ky = W / aw - k < 0.03 && h / ah - k < 0.03 ? h / ah : k; return { x: (W - aw * k) / 2, y: TOPUP + (h - ah * ky) / 2, kx: k, ky };
      };
      const shape = () => { if (isUp()) LL.setGrid(LL.UP.w, Math.max(LL.UP.min, Math.min(LL.UP.max, Math.floor((H - TOPUP - LOWUP) / (W / LL.UP.w))))); else LL.setGrid(); };
      const newMatch = () => { shape(); bg = null; m = LL.createMatch({ seed: (Date.now() % 1e9) | 0, difficulty: LL.DIFFICULTY_LIST[diffIdx], opponents: opps, border: KP.settings.get('gameplay.llBorder') }); };

      function startMatch(i) {
        diffIdx = i;
        const id = LL.DIFFICULTY_LIST[i];
        ctx.save.set('difficulty', id);
        newMatch(); menu = false; t = 0;
        ctx.audio.music.play(TRACK);
        ctx.say('Ride! Leave walls of light, and make the others crash into them.', { speaker: 'Announcer' });
      }

      /* ---------- start screen ---------- */
      const INFO = { easy: 'Slow to react, and they sometimes turn the wrong way.', normal: 'Steady riders who now and then try to cut you off.', hard: 'Careful riders who will try to cut you off.', impossible: 'Sharp, fast riders who box you in and boost a lot.' };
      const NCARD = LL.DIFFICULTY_LIST.length;
      const onTouch = () => !!(KP.touch && KP.touch.active && KP.touch.active()); // (no key names on a phone)
      const tall = () => H > W, topY = () => Math.max(0, Math.round((H - 850) / 2)), third = (i, y) => { const w = (W - 60) / 3; return { x: 20 + i * (w + 10), y: topY() + y, w, h: 56 }; }; /* (K11-T: held upright, everything under each other) */
      const cardsAt = () => { if (tall()) return LL.DIFFICULTY_LIST.map((id, i) => ({ id, i, x: 20, y: topY() + 384 + i * 112, w: W - 40, h: 102 })); const w = 205, gap = 14, x0 = (W - (w * NCARD + gap * (NCARD - 1))) / 2; return LL.DIFFICULTY_LIST.map((id, i) => ({ id, i, x: x0 + i * (w + gap), y: 200, w, h: 150 })); };
      const oppsAt = () => { const out = []; for (let n = LL.OPPONENTS.min; n <= LL.OPPONENTS.max; n++) out.push(tall() ? Object.assign({ n }, third(n - LL.OPPONENTS.min, 200)) : { n, x: W / 2 - 400 + (n - 1) * 124, y: 438, w: 116, h: 40 }); return out; };
      // (K3-V) the border, next to the rivals
      const BNAME = { timed: 'Timed', full: 'Full', off: 'None' };
      const borderAt = () => LL.BORDER.modes.map((k, i) => (tall() ? Object.assign({ k }, third(i, 302)) : { k, x: W / 2 + 32 + i * 124, y: 438, w: 116, h: 40 }));
      function handleMenu() {
        const mo = inp.mouse;
        if (inp.wasPressed('right')) diffIdx = (diffIdx + 1) % NCARD;
        if (inp.wasPressed('left')) diffIdx = (diffIdx + NCARD - 1) % NCARD;
        for (let i = 0; i < NCARD; i++) if (inp.wasPressed('pick' + (i + 1))) { startMatch(i); return; }
        const moved = !menuMouse || menuMouse[0] !== mo.x || menuMouse[1] !== mo.y;
        menuMouse = [mo.x, mo.y];
        hover = null;
        // rivals: 1, 2 or 3 (click, or up / down)
        const setOpps = (n) => { if (n === opps) return; opps = n; ctx.save.set('opponents', n); ctx.audio.tone({ freq: 500 + n * 90, type: 'triangle', dur: 0.06, vol: 0.06 }); };
        if (inp.wasPressed('up')) setOpps(Math.min(LL.OPPONENTS.max, opps + 1));
        if (inp.wasPressed('down')) setOpps(Math.max(LL.OPPONENTS.min, opps - 1));
        for (const b of oppsAt()) if (mo.inside && mo.x >= b.x && mo.y >= b.y && mo.x < b.x + b.w && mo.y < b.y + b.h && inp.wasPressed('turnLeft')) { setOpps(b.n); return; }
        for (const b of borderAt()) if (mo.inside && mo.x >= b.x && mo.y >= b.y && mo.x < b.x + b.w && mo.y < b.y + b.h && inp.wasPressed('turnLeft')) { KP.settings.set('gameplay.llBorder', b.k); ctx.audio.tone({ freq: 520 + LL.BORDER.modes.indexOf(b.k) * 90, type: 'triangle', dur: 0.06, vol: 0.06 }); return; }
        for (const c of cardsAt()) if (mo.inside && mo.x >= c.x && mo.y >= c.y && mo.x < c.x + c.w && mo.y < c.y + c.h) { hover = c.i; if (moved) diffIdx = c.i; }
        if (inp.wasPressed('turnLeft') && hover !== null) startMatch(hover);
        else if (inp.wasPressed('start') || inp.wasPressed('boost')) startMatch(diffIdx);
      }
      function drawMenu(g) {
        g.fillStyle = 'rgba(2,4,10,.72)'; g.fillRect(0, 0, W, H);
        g.save(); if (glow()) { g.shadowColor = '#27e8ff'; g.shadowBlur = 26; }
        const up = tall(), o = up ? topY() : 0, touch = onTouch();
        text(g, 'LIGHTLINE', W / 2, up ? o + 50 : 96, FONT(64, 900), '#e9fdff', 'center'); g.restore();
        if (up) { text(g, 'Your bike leaves a wall of light. Hit any wall', W / 2, o + 100, FONT(17, 600), '#a9dfea', 'center'); text(g, 'and you are out. The last bike riding wins.', W / 2, o + 124, FONT(17, 600), '#a9dfea', 'center'); }
        else text(g, 'Your bike leaves a wall of light. Hit any wall and you are out. Last bike riding wins the round.', W / 2, 146, FONT(15, 600), '#a9dfea', 'center');
        text(g, 'First to ' + LL.WIN_ROUNDS + ' round wins takes the match', W / 2, up ? o + 156 : 172, FONT(up ? 15 : 13, 700), '#ffd35a', 'center');
        const dc = { easy: '#7dff3a', normal: '#27e8ff', hard: '#ffa21f', impossible: '#ff3bd4' };
        for (const c of cardsAt()) {
          const on = c.i === diffIdx, D = LL.DIFFICULTY[c.id];
          rrect(g, c.x, c.y, c.w, c.h, 12); g.fillStyle = on ? 'rgba(20,40,60,.95)' : 'rgba(10,18,30,.9)'; g.fill();
          g.save(); if (on && glow()) { g.shadowColor = dc[c.id]; g.shadowBlur = 16; }
          g.lineWidth = on ? 3 : 1.5; g.strokeStyle = on ? dc[c.id] : 'rgba(120,200,230,.35)'; g.stroke(); g.restore();
          if (!up && !touch) text(g, kf('[[pad:{pick' + (c.i + 1) + '}|]]'), c.x + 14, c.y + 18, FONT(11), '#6f8fa0');
          text(g, D.name, c.x + c.w / 2, c.y + (up ? 28 : 42), FONT(up ? 27 : 24, 900), dc[c.id], 'center');
          if (up) { text(g, INFO[c.id], c.x + c.w / 2, c.y + 59, FONT(15, 600), '#c8e8f0', 'center'); const k = wins[c.id] || 0; text(g, k ? 'Won ' + k + (k === 1 ? ' match' : ' matches') : 'Not won yet', c.x + c.w / 2, c.y + 84, FONT(14, 700), k ? '#ffd35a' : '#6f8fa0', 'center'); continue; }
          const words = INFO[c.id].split(' '); let line = '', ly = c.y + 78; g.font = FONT(12, 600);
          for (const wd of words) { const tl = line ? line + ' ' + wd : wd; if (g.measureText(tl).width > c.w - 28) { text(g, line, c.x + c.w / 2, ly, FONT(12, 600), '#c8e8f0', 'center'); ly += 17; line = wd; } else line = tl; }
          if (line) text(g, line, c.x + c.w / 2, ly, FONT(12, 600), '#c8e8f0', 'center');
          const n = wins[c.id] || 0;
          text(g, n ? 'Won ' + n + (n === 1 ? ' match' : ' matches') : 'Not won yet', c.x + c.w / 2, c.y + c.h - 16, FONT(11, 700), n ? '#ffd35a' : '#6f8fa0', 'center');
        }
        if (!up) text(g, touch ? 'Tap a card to start' : kf('[[pad:Click a card · or {pick1+pick2+pick3+pick4} · or arrows + {start}|D-pad to a card, then {turnLeft}]]'), W / 2, 376, FONT(touch ? 17 : 13, 700), '#a9dfea', 'center');
        if (!up) text(g, touch ? 'Steer with the stick or the Turn buttons. Hold Boost to go faster.' : km('Steer: {up+left+down+right} · or {turnLeft} / {turnRight} to turn · Boost: hold {boost}'), W / 2, 400, FONT(touch ? 14 : 12, 600), '#6f8fa0', 'center');
        text(g, up || touch ? 'RIVALS' : kf('RIVALS[[pad: ({up} / {down})|]]'), up ? W / 2 : W / 2 - 220, up ? o + 186 : 424, FONT(up ? 14 : 11, 800), '#6f8fa0', 'center');
        const bNow = KP.settings.get('gameplay.llBorder');
        text(g, 'BORDER · ' + (bNow === 'timed' ? 'safe for the first ' + LL.BORDER.time + ' s of a round' : bNow === 'full' ? 'always safe' : 'crashes you'), up ? W / 2 : W / 2 + 218, up ? o + 288 : 424, FONT(up ? 14 : 11, 800), '#6f8fa0', 'center');
        for (const b of borderAt()) {
          const on = b.k === bNow;
          rrect(g, b.x, b.y, b.w, b.h, 10); g.fillStyle = on ? 'rgba(20,40,60,.95)' : 'rgba(10,18,30,.9)'; g.fill();
          g.lineWidth = on ? 3 : 1.5; g.strokeStyle = on ? (b.k === 'off' ? '#ff3b4a' : '#27e8ff') : 'rgba(120,200,230,.35)'; g.stroke();
          text(g, BNAME[b.k], b.x + b.w / 2, b.y + b.h / 2, FONT(15, 900), on ? '#e9fdff' : '#8fb4c4', 'center');
        }
        for (const b of oppsAt()) {
          const on = b.n === opps;
          rrect(g, b.x, b.y, b.w, b.h, 10); g.fillStyle = on ? 'rgba(20,40,60,.95)' : 'rgba(10,18,30,.9)'; g.fill();
          g.lineWidth = on ? 3 : 1.5; g.strokeStyle = on ? '#27e8ff' : 'rgba(120,200,230,.35)'; g.stroke();
          text(g, b.n + (b.n === 1 ? ' rival' : ' rivals'), b.x + b.w / 2 - 10, b.y + b.h / 2, FONT(15, 900), on ? '#e9fdff' : '#8fb4c4', 'center');
          for (let k = 0; k < b.n; k++) { g.fillStyle = cols()[k + 1]; g.fillRect(b.x + b.w - 30 + k * 7, b.y + b.h / 2 - 6, 5, 12); }
        }
      }

      /* ---------- the arena background (redrawn when the arena changes) ---------- */
      // (K11-W) on a phone: the glowing floor the arena stands on, to every edge of the screen
      function floor(g) {
        const B = ctx.bleed, x0 = -B.l, y0 = -B.t, x1 = W + B.r, y1 = H + B.b, q = 48;
        const k = g.createLinearGradient(0, y0, 0, y1); k.addColorStop(0, '#0d3550'); k.addColorStop(0.45, '#0a2236'); k.addColorStop(1, '#10486a'); g.fillStyle = k; g.fillRect(x0, y0, x1 - x0, y1 - y0);
        g.fillStyle = 'rgba(70,200,255,.22)'; for (let x = W / 2 % q - q * Math.ceil((B.l + q) / q); x < x1; x += q) g.fillRect(x, y0, 1.5, y1 - y0); for (let y = y1; y > y0; y -= q) g.fillRect(x0, y, x1 - x0, 1.5);
      }
      function makeBg() {
        const W = LL.GRID.w * C, H = LL.GRID.h * C, c = document.createElement('canvas'); c.width = W; c.height = H; // (the arena's own size)
        const b = c.getContext('2d');
        b.fillStyle = '#04050c'; b.fillRect(0, 0, W, H);
        for (let x = 0; x <= LL.GRID.w; x++) { b.fillStyle = x % 5 ? 'rgba(40,150,200,.10)' : 'rgba(40,170,220,.24)'; b.fillRect(x * C, 0, 1, H); }
        for (let y = 0; y <= LL.GRID.h; y++) { b.fillStyle = y % 5 ? 'rgba(40,150,200,.10)' : 'rgba(40,170,220,.24)'; b.fillRect(0, y * C, W, 1); }
        if (m) for (const [bx, by, bw, bh] of m.arena.blocks) {
          b.fillStyle = '#0d1a2c'; b.fillRect(bx * C, by * C, bw * C, bh * C);
          b.save(); if (glow()) { b.shadowColor = '#5aa8ff'; b.shadowBlur = 12; }
          b.strokeStyle = '#5aa8ff'; b.lineWidth = 2; b.strokeRect(bx * C + 1, by * C + 1, bw * C - 2, bh * C - 2); b.restore();
        }
        b.save(); if (glow()) { b.shadowColor = '#27e8ff'; b.shadowBlur = 18; }
        b.strokeStyle = '#27e8ff'; b.lineWidth = 3; b.strokeRect(1.5, 1.5, W - 3, H - 3); b.restore();
        return c;
      }

      /* ---------- input ---------- */
      function handleInput() {
        const me = m.bikes[0];
        if (!me.alive || m.state === 'over') return;
        if (inp.wasPressed('up')) LL.turn(m, 0, 3);
        if (inp.wasPressed('down')) LL.turn(m, 0, 1);
        if (inp.wasPressed('left')) LL.turn(m, 0, 2);
        if (inp.wasPressed('right')) LL.turn(m, 0, 0);
        if (inp.wasPressed('turnLeft')) LL.turnSide(m, 0, -1);
        if (inp.wasPressed('turnRight')) LL.turnSide(m, 0, 1);
        if (m.state === 'play') {
          // hold to keep boosting; a quick tap still gives a short burst (0.3 s)
          if (inp.wasPressed('boost') || (inp.isDown('boost') && !me.boosting)) { LL.boost(m, 0, true); if (me.boosting) boostUntil = t + 0.3; }
          else if (me.boosting && !inp.isDown('boost') && t >= boostUntil) LL.boost(m, 0, false);
        }
      }

      function banner(s, col, life) { banners.length = 0; banners.push({ s, col, t: 0, life: life || 2 }); }
      function burst(x, y, c) {
        const n = ctx.quality === 'low' ? 16 : 40;
        for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = 60 + Math.random() * 260; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + Math.random() * 0.6, c }); }
      }

      function handleEvents() {
        const cl = cols();
        for (const e of m.events) {
          switch (e.type) {
            case 'round': bgRound = -1; break;
            case 'borderOff': // (K3-V) the timed border stops protecting you
              ctx.say('The border is deadly now!', { speaker: 'Announcer' });
              ctx.audio.tone({ freq: 330, type: 'square', dur: 0.12, vol: 0.06, filter: 1500 }); ctx.audio.tone({ freq: 220, type: 'square', dur: 0.2, vol: 0.06, filter: 1500, delay: 0.12 });
              break;
            case 'go': banner('GO!', '#e9fdff', 0.8); ctx.audio.tone({ freq: 880, type: 'square', dur: 0.18, vol: 0.07, filter: 3000 }); break;
            case 'boost': if (e.i === 0) ctx.audio.noise({ dur: 0.25, vol: 0.06, filter: 1800 }); break;
            case 'crash': {
              burst(e.x * C + C / 2, e.y * C + C / 2, cl[e.i]);
              ctx.audio.noise({ dur: 0.35, vol: 0.16, filter: 900 });
              if (e.i === 0) { shake = 0.4; ctx.say(e.by > 0 ? 'You crashed into ' + LL.RIDERS[e.by].name + "'s wall!" : 'You crashed!', { speaker: 'Announcer' }); }
              else if (e.by === 0) { ctx.addProgress('crasher', 1); banner(LL.RIDERS[e.i].name + ' crashed into your wall!', cl[0], 1.6); ctx.audio.tone({ freq: 660, type: 'triangle', dur: 0.12, vol: 0.07 }); }
              break;
            }
            case 'sudden': banner('SUDDEN DEATH · everyone boosts', '#ffd35a', 2.2); ctx.say('Sudden death! Everyone is boosting now.', { speaker: 'Announcer' }); break;
            case 'roundOver': {
              const w = e.winner;
              if (ctx.progress) ctx.progress('champion', m.wins[0]); // (K6-A: your best match so far)
              const s = w < 0 ? 'DRAW' : (w === 0 ? 'YOU WIN' : LL.RIDERS[w].name.toUpperCase() + ' WINS') + ' THE ROUND';
              banner(s, w < 0 ? '#e9fdff' : cl[w], 2.4);
              if (w === 0) { ctx.audio.play('win', { caption: false }); ctx.achieve('first-round'); } else ctx.audio.tone({ freq: 220, type: 'sawtooth', dur: 0.3, vol: 0.06, filter: 900 });
              ctx.say(w < 0 ? 'Everyone crashed. A draw!' : (w === 0 ? 'You win round ' : LL.RIDERS[w].name + ' wins round ') + m.round + '.', { speaker: 'Announcer' });
              break;
            }
            case 'over': finish(); break;
          }
        }
        m.events.length = 0;
      }

      // Play the rest of this round at once (no sounds for the crashes on the way), then show who won it.
      function skipRound() {
        const r = m.round;
        for (let n = 0; n < 20000 && m.round === r && !m.over; n++) LL.step(m, 0.1);
        m.events = m.events.filter((e) => e.type === 'roundOver' || e.type === 'over');
        parts.length = 0; ffHeld = 0; ffSpeed = 1;
        ctx.audio.tone({ freq: 520, type: 'triangle', dur: 0.1, vol: 0.06 });
        handleEvents();
      }

      function finish() {
        if (ended) return;
        ended = true;
        const won = m.over.winner === 0, id = LL.DIFFICULTY_LIST[diffIdx];
        if (won) {
          wins[id] = (wins[id] || 0) + 1; ctx.save.set('wins', wins);
          ctx.achieve('champion');
          if (id === 'hard' || id === 'impossible') ctx.achieve('hard-champ');
          if (m.wins.every((n, i) => i === 0 || n === 0)) ctx.achieve('flawless');
          if (m.border === 'off') ctx.achieve('edge-walker'); // (K3-W)
        }
        const st = m.stats[0];
        ctx.end({
          outcome: won ? 'win' : 'lose',
          score: m.wins[0] * 100 + st.kills * 25,
          message: '[' + LL.DIFFICULTY[id].name + '] ' + (won ? 'You won the match ' : LL.RIDERS[m.over.winner].name + ' won the match ') +
            m.wins.join('-') + '. You made ' + st.kills + (st.kills === 1 ? ' rider' : ' riders') + ' crash into your wall.',
        });
      }

      function update(dt) {
        t += dt;
        if (ended) return;
        if (menu) { handleMenu(); return; }
        handleInput();
        if (inp.wasPressed('hideHud')) { hudHidden = !hudHidden; hudNote = 2.5; ctx.save.set('hudHidden', hudHidden); ctx.audio.tone({ freq: hudHidden ? 440 : 660, type: 'triangle', dur: 0.06, vol: 0.05 }); } // (K5-D)
        if (hudNote > 0) hudNote -= dt;
        // Watching after you crash: hold F (or boost) to fast-forward, N skips to the next round.
        const watching = spectating();
        if (watching && inp.wasPressed('skipRound')) { skipRound(); return; }
        if (watching && (inp.isDown('fastForward') || inp.isDown('boost'))) { ffHeld += dt; ffSpeed = Math.min(LL.SPECTATE.maxSpeed, 2 + ffHeld * LL.SPECTATE.ramp); }
        else { ffHeld = 0; ffSpeed = 1; }
        LL.step(m, dt * ffSpeed);
        // countdown beeps
        if (m.state === 'count') { const n = Math.ceil(m.stateT); if (n !== lastCount && n <= 3) { lastCount = n; ctx.audio.tone({ freq: 440, type: 'square', dur: 0.1, vol: 0.05, filter: 2500 }); } }
        else lastCount = -1;
        handleEvents();
        if (shake > 0) shake -= dt;
        for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94; }
        for (let i = banners.length - 1; i >= 0; i--) { banners[i].t += dt; if (banners[i].t > banners[i].life) banners.splice(i, 1); }
      }

      /* ---------- drawing ---------- */
      function drawBike(g, x, y, ang, col) {
        g.save(); g.translate(x, y); g.rotate(ang);
        if (glow()) { const hl = g.createRadialGradient(30, 0, 0, 30, 0, 50); hl.addColorStop(0, col + '44'); hl.addColorStop(1, 'transparent'); g.fillStyle = hl; g.fillRect(0, -36, 90, 72); g.shadowColor = col; g.shadowBlur = 14; }
        g.fillStyle = '#0a0f1a'; g.strokeStyle = col; g.lineWidth = 2;
        g.beginPath(); g.moveTo(-12, -5); g.lineTo(5, -5); g.lineTo(13, 0); g.lineTo(5, 5); g.lineTo(-12, 5); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = col; g.fillRect(-13, -3, 3, 6); g.fillRect(10, -2, 3, 4);
        g.shadowBlur = 0; g.fillStyle = '#fff'; g.fillRect(-4, -1, 8, 2);
        g.restore();
      }

      function render() {
        const g = ctx.g;
        if (!bg || (m && bgRound !== m.round)) { bg = makeBg(); bgRound = m ? m.round : -1; }
        g.save(); const R = area(); if (ctx.bleed && (ctx.bleed.t || ctx.bleed.l || ctx.bleed.b)) floor(g); else { g.fillStyle = '#04050c'; g.fillRect(0, 0, W, H); }
        if (menu) g.drawImage(bg, 0, 0, W, H); // (only a pattern behind the start screen)
        g.translate(R.x, R.y); g.scale(R.kx, R.ky);
        if (shake > 0) g.translate((Math.random() - 0.5) * 8 * shake, (Math.random() - 0.5) * 8 * shake);
        if (!menu) g.drawImage(bg, 0, 0);
        if (m) {
          const W = LL.GRID.w * C, H = LL.GRID.h * C;
          const cl = cols();
          g.lineJoin = 'miter'; g.lineCap = 'square';
          for (const b of m.bikes) {
            if (b.fade <= 0) continue;
            const f = LL.moveFrac(m, b);
            const nx = b.alive && m.state === 'play' ? b.x : b.x, hx = (b.px + (nx - b.px) * f) * C + C / 2, hy = (b.py + (b.y - b.py) * f) * C + C / 2;
            g.save(); g.globalAlpha = b.alive ? 1 : Math.max(0, b.fade);
            g.beginPath(); g.moveTo(b.pts[0][0] * C + C / 2, b.pts[0][1] * C + C / 2);
            for (const p of b.pts) g.lineTo(p[0] * C + C / 2, p[1] * C + C / 2);
            g.lineTo(hx, hy);
            if (glow()) { g.shadowColor = cl[b.i]; g.shadowBlur = 12; }
            g.strokeStyle = cl[b.i]; g.lineWidth = 4; g.stroke();
            g.shadowBlur = 0; g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1.2; g.stroke();
            g.restore();
            if (b.alive) {
              drawBike(g, hx, hy, DIR_ANG[b.d], cl[b.i]);
              if (b.i === 0 && m.state === 'count') { g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2; g.beginPath(); g.arc(hx, hy, 18 + Math.sin(t * 6) * 3, 0, 6.283); g.stroke(); text(g, 'YOU', hx, hy - 28, FONT(12), '#fff', 'center'); }
            }
          }
          // (K3-P) heading for the edge of the arena: that edge glows red, brighter the closer you get
          { const me = m.bikes[0];
            // (K3-V) a safe border: a soft cyan frame (pulsing in its last 5 s when it is Timed)
            if (m.state !== 'over' && LL.borderSafe(m)) {
              const left = m.border === 'timed' ? LL.BORDER.time - m.roundT : Infinity, a = left < 5 ? 0.35 + 0.35 * Math.sin(t * 12) : 0.4;
              g.save(); g.globalAlpha = Math.max(0.1, a); g.strokeStyle = '#27e8ff'; g.lineWidth = 4; if (glow()) { g.shadowColor = '#27e8ff'; g.shadowBlur = 14; } g.strokeRect(2, 2, W - 4, H - 4); g.restore();
            }
            if (me && me.alive && me.human && m.state === 'play' && !LL.borderSafe(m)) {
              const G = LL.GRID, dist = [G.w - 1 - me.x, G.h - 1 - me.y, me.x, me.y][me.d];
              if (dist <= LL.EDGE.warn) {
                const a = (1 - dist / (LL.EDGE.warn + 1)) * (0.55 + 0.45 * Math.sin(t * 14));
                g.save(); g.globalAlpha = Math.max(0.15, a); g.fillStyle = '#ff3b4a'; if (glow()) { g.shadowColor = '#ff3b4a'; g.shadowBlur = 18; }
                if (me.d === 0) g.fillRect(W - 5, 0, 5, H); else if (me.d === 2) g.fillRect(0, 0, 5, H); else if (me.d === 1) g.fillRect(0, H - 5, W, 5); else g.fillRect(0, 0, W, 5);
                g.restore();
              }
            } }
          g.save(); g.globalCompositeOperation = 'lighter';
          for (const p of parts) { g.globalAlpha = Math.min(1, p.life * 1.5); g.strokeStyle = p.c; g.lineWidth = 2; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); g.stroke(); }
          g.restore();
        }
        g.restore();
        if (menu) { drawMenu(g); return; }
        if (!isUp()) { drawHUD(g, W, H); return; }
        g.save(); g.scale(1.5, 1.5); drawHUD(g, W / 1.5, H / 1.5, true); g.restore(); // (bigger words on a narrow picture)
      }

      function drawHUD(g, W, H, up) {
        const cl = cols(), op = KP.settings.data().gameplay.hudOpacity / 100;
        // (K5-D) UI hidden: only the countdown, and for a moment a note saying how to bring it back
        if (hudHidden) {
          if (hudNote > 0) { g.save(); g.globalAlpha = Math.min(1, hudNote); const s = 'UI hidden · ' + keyOf('hideHud') + ' to show it'; g.font = FONT(12); const w = g.measureText(s).width + 20; rrect(g, W / 2 - w / 2, 10, w, 24, 8); g.fillStyle = 'rgba(4,8,16,.75)'; g.fill(); text(g, s, W / 2, 22, FONT(12), '#a9dfea', 'center'); g.restore(); }
          if (m.state === 'count') { const n = Math.ceil(m.stateT); g.save(); if (glow()) { g.shadowColor = '#27e8ff'; g.shadowBlur = 24; } text(g, n > 3 ? 'ROUND ' + m.round : String(n), W / 2, H / 2 - 10, FONT(n > 3 ? 46 : 72, 900), '#e9fdff', 'center'); g.restore(); }
          return;
        }
        g.save(); g.globalAlpha = op;
        // top-left: round and arena
        const TOP = LL.HUD.top, mid = 2 + TOP / 2; // (K5-Z: thin bars at the very edges)
        const low = up ? TOP + 5 : 0; rrect(g, 4, 2 + low, 138, TOP, 4); g.fillStyle = 'rgba(4,8,16,.6)'; g.fill();
        text(g, 'ROUND ' + m.round + ' · ' + m.arena.name.toUpperCase(), 10, mid + low, FONT(9), '#a9dfea');
        // top-middle: the riders and their round wins (first to N)
        const cw = 88, x0 = W / 2 - (cw * m.bikes.length + 4 * (m.bikes.length - 1)) / 2;
        m.bikes.forEach((b, i) => {
          const x = x0 + i * (cw + 4);
          rrect(g, x, 2, cw, TOP, 4); g.fillStyle = b.alive ? 'rgba(4,8,16,.65)' : 'rgba(4,8,16,.4)'; g.fill();
          g.lineWidth = i === 0 ? 1.5 : 0.75; g.strokeStyle = cl[i]; g.stroke();
          text(g, b.name, x + 6, mid, FONT(10), b.alive ? cl[i] : '#56606a');
          let dots = '';
          for (let k = 0; k < m.target; k++) dots += k < m.wins[i] ? '●' : '○';
          text(g, dots, x + cw - 5, mid, FONT(8, 700), b.alive ? cl[i] : '#56606a', 'right');
        });
        // bottom: your boost bar
        const me = m.bikes[0], bw = 200, bh = LL.HUD.bar, bx = up ? 46 : W / 2 - bw / 2, by = H - bh - 5;
        rrect(g, bx - 42, by - 3, bw + 48, bh + 6, 4); g.fillStyle = 'rgba(4,8,16,.6)'; g.fill();
        text(g, 'BOOST', bx - 37, by + bh / 2, FONT(9), '#a9dfea');
        g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(bx, by, bw, bh);
        const full = me.boost >= LL.BOOST.min;
        g.fillStyle = m.sudden ? '#ffd35a' : me.boosting ? '#ffffff' : full ? cl[0] : '#56606a';
        g.fillRect(bx, by, bw * (m.sudden ? 1 : me.boost / LL.BOOST.full), bh);
        g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(bx + bw * LL.BOOST.min, by - 2, 1, bh + 4);
        if (m.border === 'timed' && (m.state === 'play' || m.state === 'count') && LL.borderSafe(m)) text(g, 'Safe border: ' + Math.ceil(LL.BORDER.time - m.roundT) + ' s', W - 8, H - 9, FONT(10), LL.BORDER.time - m.roundT < 5 ? '#ffd35a' : '#27e8ff', 'right');
        if (m.state === 'play' && m.roundT > LL.ROUND.suddenAt - 10 && !m.sudden) text(g, 'Sudden death in ' + Math.ceil(LL.ROUND.suddenAt - m.roundT), W - 8, H - 9, FONT(10), '#ffd35a', 'right');
        g.restore();
        // watching after a crash: how to speed up or skip
        if (!me.alive && (m.state === 'play' || m.state === 'end')) {
          const s = ffSpeed > 1 ? '▶▶ ' + ffSpeed.toFixed(1) + kf('×  ·  {skipRound} skips the round') : onTouch() ? 'Hold Faster to speed up  ·  Skip: on to the next round' : kf('Hold {fastForward} to fast-forward  ·  {skipRound} skips to the next round');
          rrect(g, W / 2 - 165, H - 34, 330, 17, 4); g.fillStyle = 'rgba(4,8,16,.65)'; g.fill();
          text(g, s, W / 2, H - 25, FONT(11), ffSpeed > 1 ? '#ffd35a' : '#a9dfea', 'center');
        }
        // countdown and banners (full strength)
        if (m.state === 'count') {
          const n = Math.ceil(m.stateT);
          g.save(); if (glow()) { g.shadowColor = '#27e8ff'; g.shadowBlur = 24; }
          text(g, n > 3 ? 'ROUND ' + m.round : String(n), W / 2, H / 2 - 10, FONT(n > 3 ? 46 : 72, 900), '#e9fdff', 'center'); g.restore();
          if (KP.settings.data().gameplay.hints && m.round === 1 && (up || onTouch())) { text(g, 'Steer with the stick or the Turn buttons.', W / 2, H / 2 + 46, FONT(14, 700), '#a9dfea', 'center'); text(g, 'Hold Boost to go faster. Don’t hit any wall!', W / 2, H / 2 + 66, FONT(14, 700), '#a9dfea', 'center'); }
          else if (KP.settings.data().gameplay.hints && m.round === 1) text(g, kf('Steer with {up+left+down+right} or [[pad:the mouse buttons|{turnLeft} / {turnRight}]] · hold {boost} to boost · don’t hit any wall · ') + keyOf('hideHud') + ' hides the UI', W / 2, H / 2 + 46, FONT(14, 700), '#a9dfea', 'center');
        }
        for (const bn of banners) {
          g.save(); g.globalAlpha = Math.min(1, bn.t * 4, (bn.life - bn.t) * 3);
          if (glow()) { g.shadowColor = bn.col; g.shadowBlur = 22; }
          text(g, bn.s, W / 2, H / 2 - 60, FONT(34, 900), '#fff', 'center'); g.restore();
        }
      }

      // For testing from the browser console.
      LL.debug = { get match() { return m; }, get menu() { return menu; }, get hudHidden() { return hudHidden; }, start: (i) => startMatch(i == null ? diffIdx : i), skipRound, get ffSpeed() { return ffSpeed; } };

      // Quit (pause menu) goes back to this start screen first (K2-K)
      const inMatch = () => !menu;
      function back() { menu = true; ended = false; ctx.audio.music.stop(); }
      // Dev Mode tools (K3-L): shown in the pause menu when Dev Mode is on. Each returns a message.
      function devTools() {
        if (menu || !m || m.over || m.state !== 'play' || !m.bikes[0].alive) return [];
        const crashOthers = () => { for (const b of m.bikes) if (b.i !== 0 && b.alive) { b.alive = false; b.boosting = false; b.deadAt = m.t; } };
        return [
          { label: 'Win this round', info: 'every rival crashes', fn: () => { crashOthers(); return 'Round won!'; } },
          { label: 'Win the match', fn: () => { m.wins[0] = Math.max(m.wins[0], m.target - 1); crashOthers(); return 'Match won!'; } },
        ];
      }
      const padSpots = () => (menu ? cardsAt().concat(oppsAt(), borderAt()) : null); // (K5-L)
      const spectating = () => m && !m.bikes[0].alive && (m.state === 'play' || m.state === 'end');
      const touchIdle = () => {
        const out = [];
        if (!m || m.state === 'over' || m.state === 'count') out.push('boost');
        if (!m || !m.bikes[0].alive || m.state === 'over') out.push('turnLeft', 'turnRight', 'up', 'down', 'left', 'right');
        if (!spectating()) out.push('skipRound', 'fastForward');
        return out;
      };
      const touchNames = () => ({ boost: spectating() ? 'Faster' : 'Boost' });
      return { dev: devTools, update, render, inMatch, back, padSpots, touchIdle, touchNames, onPause() {}, tallNow: () => (menu ? slimW(850, 480) : LL.UP.w * C),
        onResize() { if (ctx.width > 0 && ctx.height > 0) { W = ctx.width; H = ctx.height; bg = null; if (m && !menu && m.round === 1 && m.state === 'count') newMatch(); } }, // (K11-W: a match that has not begun takes the new shape; one that has keeps its arena)
        destroy() { ctx.audio.music.stop(); W = 960; H = 540; LL.setGrid(); } };
    },
  });
})();
