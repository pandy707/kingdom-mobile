/* Tic-Tac-Toe - the screen: start card (mode, bot level, Bot / Friend), Classic and Kingdom boards,
   scores, keys 1-9 (number-pad layout) and sounds. Rules and bots live in sim.js. */
(function () {
  'use strict';
  const kl = (a, short) => KP.input.label(a, 'tictactoe', short), kf = (str) => KP.input.fill(str, 'tictactoe'); // (K5-I: the keys you really play with)
  const T = window.TTT;
  let W = 960, H = 540; // (K11-T: taller than wide when a phone is held upright)
  const slimW = (h, min) => Math.max(min, Math.round(h / Math.max(1, (+globalThis.innerHeight - 150) / +globalThis.innerWidth || 1.78))); // (how wide to draw so a page h high fits)
  const RED = '#e5484d', BLUE = '#2fa7e8', INK = '#3b2a1a';
  const FONT = (px, w) => (w || 800) + ' ' + px + 'px "Segoe UI", system-ui, sans-serif';
  const LEVEL_NAME = { easy: 'Easy', medium: 'Medium', hard: 'Hard' }, LEVEL_COL = { easy: '#3aa655', medium: '#e8930c', hard: RED };
  const KEYPAD = [6, 7, 8, 3, 4, 5, 0, 1, 2]; // key 1..9 -> square (7 8 9 is the top row, like a number pad)

  function text(g, s, x, y, font, col, align) { g.font = font; g.fillStyle = col; g.textAlign = align || 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function cross(g, cx, cy, r, k, lw, col) {
    g.strokeStyle = col || RED; g.lineWidth = lw; g.lineCap = 'round';
    const a = Math.min(1, k * 2), b = Math.max(0, k * 2 - 1);
    g.beginPath(); g.moveTo(cx - r, cy - r); g.lineTo(cx - r + 2 * r * a, cy - r + 2 * r * a); g.stroke();
    if (b > 0) { g.beginPath(); g.moveTo(cx + r, cy - r); g.lineTo(cx + r - 2 * r * b, cy - r + 2 * r * b); g.stroke(); }
  }
  function circle(g, cx, cy, r, k, lw, col) {
    g.strokeStyle = col || BLUE; g.lineWidth = lw; g.lineCap = 'round';
    g.beginPath(); g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + 6.283 * k); g.stroke();
  }

  KP.registerGame({
    id: 'tictactoe',
    name: 'Tic-Tac-Toe',
    kind: 'mini',
    description: 'Red cross against blue circle: three in a row wins. Play a bot or a friend. Kingdom mode has 9 boards.',
    howTo: {
      "goal": "Get three of your marks in a row.",
      "steps": [
        "Take turns putting a mark in an empty square.",
        "Three in a row, across, down or corner to corner, wins.",
        "Kingdom mode has 9 small boards. Win a small board to claim it. Get three small boards in a row to win.",
        "In Kingdom mode, the square you pick sends the other player to that board."
      ],
      "controls": [
        "[[pick:Click|Press {pick} on]] a square to play there.[[pad:| The d-pad jumps from square to square.]]",
        "[[pad:Number keys also work, like a number pad: {k7+k8+k9} is the top row.|The right stick moves the cursor.]]",
        "[[pick:Drag|Hold {pick} and move]] the slider on the start card to set how smart the bot is.",
        "{again*}: new game. {menu}: back to the start card."
      ],
      "tips": [
        "The middle square is part of the most lines."
      ]
    },
    width: W, height: H,
    hideHostTitle: true,
    icon: {
      rows: ['R.R.#.BBB', '.R..#.B.B', 'R.R.#.BBB', '#########', 'BBB.#.R.R', 'B.B.#..R.', 'BBB.#.R.R', '#########', 'R.R.#.BBB'],
      palette: { R: RED, B: BLUE },
    },
    achievements: [
      {"id":"first-win","name":"Three in a Row","desc":"Beat a bot."},
      {"id":"hold-line","name":"Hold the Line","desc":"Don’t lose to the Hard bot (a draw counts)."},
      {"id":"kingdom","name":"Kingdom Ruler","desc":"Beat a bot in Kingdom mode."},
      {"id":"kingdom-hard","name":"High King","desc":"Beat the Hard bot in Kingdom mode."},
      {"id":"friendly","name":"Friendly Match","desc":"Finish a game against a friend."},
    ],
    uses: ['pause'],
    // (K5-L) controller: the d-pad jumps from square to square (and button to button), A marks it, X plays again, View = menu
    pad: { 2: 'again', 8: 'menu' },
    padNormal: 'The d-pad jumps from square to square, {0} marks one. The right stick is a cursor.',
    padStyles: [ // (K5-Q)
      { id: 'grid', name: 'Tilt and mark', info: 'Tilt the left stick toward a square (middle: do not tilt) and press {0}. In Kingdom, first the board, then the square. {3} clicks with the cursor.', grid: { button: 0, items: ['k7', 'k8', 'k9', 'k4', 'k5', 'k6', 'k1', 'k2', 'k3'] }, moveKeys: [null, null, null, null], pad: { 0: [], 2: 'again', 3: 'pick', 8: 'menu' } },
    ],
    actions: [
      { id: 'pick', label: 'Place a mark / press a button', keys: ['Mouse0', null] },
      ...Array.from({ length: 9 }, (_, i) => ({ id: 'k' + (i + 1), label: 'Square ' + (i + 1) + ' (number-pad layout: 7 8 9 is the top row)', keys: ['Digit' + (i + 1), 'Numpad' + (i + 1)] })),
      { id: 'again', label: 'New game (when a game is over)', keys: ['Space', 'Enter'] },
      { id: 'menu', label: 'Back to the start card', keys: ['KeyM', null] },
    ],

    create(ctx) {
      const inp = ctx.input;
      let screen = 'card', ended = false;
      let mode = ctx.save.get('mode', 'classic') === 'kingdom' ? 'kingdom' : 'classic';
      let level = T.LEVELS.includes(ctx.save.get('level')) ? ctx.save.get('level') : 'medium';
      let vs = 'bot', g = null, nextFirst = 'X', botT = 0, keyBoard = -1, hits = [], hover = null;
      let slider = null, drag = null; // the bot-level slider: where it is drawn, and the knob while you drag it
      const marks = []; // {key, t} for draw-in animation
      const tally = { X: 0, O: 0, D: 0, games: 0 };
      const rec = Object.assign({}, ctx.save.get('rec', {}));
      const recKey = () => mode + '-' + level;
      const human = (p) => vs === 'friend' || p === 'X';

      const tone = (f, d, type) => ctx.audio.tone({ freq: f, type: type || 'triangle', dur: d || 0.08, vol: 0.07 });

      function newGame() {
        g = T.create(mode, nextFirst);
        nextFirst = T.other(nextFirst);
        marks.length = 0; keyBoard = -1; botT = 0.6; screen = 'play';
        if (!human(g.turn)) ctx.say('The bot goes first this time.', { speaker: 'Board' });
      }
      function start(withWhom) {
        vs = withWhom; tally.X = tally.O = tally.D = tally.games = 0; nextFirst = 'X';
        ctx.save.set('mode', mode); ctx.save.set('level', level);
        newGame();
      }
      function finishGame() {
        const w = g.over.winner;
        tally.games++;
        if (w) tally[w]++; else tally.D++;
        if (vs === 'bot' && w === 'X') { ctx.achieve('first-win'); if (g.mode === 'kingdom') ctx.achieve('kingdom'); if (g.mode === 'kingdom' && level === 'hard') ctx.achieve('kingdom-hard'); }
        if (vs === 'bot' && level === 'hard' && w !== 'O') ctx.achieve('hold-line');
        if (vs === 'friend') ctx.achieve('friendly');
        if (vs === 'bot') {
          const r = rec[recKey()] || { w: 0, l: 0, d: 0 };
          if (w === 'X') r.w++; else if (w === 'O') r.l++; else r.d++;
          rec[recKey()] = r; ctx.save.set('rec', rec);
        }
        const who = w === 'X' ? (vs === 'bot' ? 'You win!' : 'Red wins!') : w === 'O' ? (vs === 'bot' ? 'The bot wins.' : 'Blue wins!') : 'A draw.';
        ctx.say(who + (g.over.count ? ' (most small boards)' : ''), { speaker: 'Board' });
        if (w === 'X' || (w && vs === 'friend')) ctx.audio.play('win', { caption: false });
        else if (w === 'O') ctx.audio.play('lose', { caption: false });
        else tone(330, 0.2);
      }
      function place(mv) {
        if (!g || g.over || !T.play(g, mv)) return false;
        marks.push({ key: String(mv), t: 0 });
        tone(g.mode === 'classic' ? 520 : 600, 0.06);
        if (g.over) finishGame();
        else if (!human(g.turn)) botT = 0.45 + Math.random() * 0.35;
        return true;
      }
      function endSession() {
        if (ended) return;
        ended = true;
        const me = tally.X, them = tally.O;
        ctx.end({
          outcome: vs === 'friend' ? 'done' : me > them ? 'win' : me < them ? 'lose' : 'draw',
          score: vs === 'bot' ? me * 10 + tally.D * 3 : tally.games,
          message: vs === 'bot' ? (mode === 'kingdom' ? 'Kingdom' : 'Classic') + ' vs ' + LEVEL_NAME[level] + ' bot: you won ' + me + ', lost ' + them + ', drew ' + tally.D + '.'
            : 'Red ' + tally.X + ', Blue ' + tally.O + ', draws ' + tally.D + '.',
        });
      }

      /* ---------- layout ---------- */
      const BOARD = { x: 70, y: 50, s: 440 }, tl = () => H > W, midY = (h) => Math.max(0, Math.round((H - h) / 2));
      const placeBoard = () => Object.assign(BOARD, tl() ? { x: 24, y: midY(850) + 236, s: W - 48 } : { x: 70, y: 50, s: 440 });
      function cellRect(b, c) {
        if (mode === 'classic' || !g || g.mode === 'classic') { const cs = BOARD.s / 3; return { x: BOARD.x + (c % 3) * cs, y: BOARD.y + Math.floor(c / 3) * cs, w: cs, h: cs }; }
        const bs = BOARD.s / 3, cs = (bs - 16) / 3, bx = BOARD.x + (b % 3) * bs + 8, by = BOARD.y + Math.floor(b / 3) * bs + 8;
        return { x: bx + (c % 3) * cs, y: by + Math.floor(c / 3) * cs, w: cs, h: cs };
      }
      function moveAt(mx, my) {
        if (!g) return null;
        if (g.mode === 'classic') { for (let c = 0; c < 9; c++) { const r = cellRect(0, c); if (mx >= r.x && my >= r.y && mx < r.x + r.w && my < r.y + r.h) return c; } return null; }
        for (let b = 0; b < 9; b++) for (let c = 0; c < 9; c++) { const r = cellRect(b, c); if (mx >= r.x && my >= r.y && mx < r.x + r.w && my < r.y + r.h) return [b, c]; }
        return null;
      }
      const hitAt = (x, y) => { for (const h of hits) if (x >= h.x && y >= h.y && x < h.x + h.w && y < h.y + h.h) return h; return null; };

      /* ---------- input ---------- */
      function update(dt) {
        for (const mk of marks) mk.t += dt;
        if (ended) return;
        const mo = inp.mouse;
        hover = mo.inside ? hitAt(mo.x, mo.y) : null;
        if (inp.wasPressed('pick') && hover && hover.slider) drag = { x: mo.x, level };
        else if (inp.wasPressed('pick') && hover && hover.fn) { hover.fn(); return; }
        if (drag) {
          // drag the knob: it follows the mouse, the level changes as it passes each third, and it snaps when you let go
          const S = slider, f = Math.max(0, Math.min(0.9999, (mo.x - S.x) / S.w)), lv = T.LEVELS[Math.floor(f * 3)];
          drag.x = S.x + f * S.w;
          if (lv !== level) { level = lv; tone(440 + T.LEVELS.indexOf(lv) * 110); }
          if (!inp.isDown('pick') || screen !== 'card') drag = null;
          return;
        }
        if (screen === 'card') {
          for (let i = 0; i < 3; i++) if (inp.wasPressed('k' + (i + 1))) { level = T.LEVELS[i]; tone(440 + i * 110); }
          if (inp.wasPressed('again')) start('bot');
          return;
        }
        if (inp.wasPressed('menu')) { screen = 'card'; return; }
        if (g.over) { if (inp.wasPressed('again') || (inp.wasPressed('pick') && !hover)) newGame(); return; }
        if (!human(g.turn)) {
          botT -= dt;
          if (botT <= 0) place(T.botMove(g, level));
          return;
        }
        if (inp.wasPressed('pick') && mo.inside) { const mv = moveAt(mo.x, mo.y); if (mv !== null && !place(mv)) tone(160, 0.08, 'square'); }
        for (let i = 0; i < 9; i++) {
          if (!inp.wasPressed('k' + (i + 1))) continue;
          const sq = KEYPAD[i];
          if (g.mode === 'classic') { if (!place(sq)) tone(160, 0.08, 'square'); }
          else if (g.active >= 0) { if (!place([g.active, sq])) tone(160, 0.08, 'square'); }
          else if (keyBoard < 0) { if (!g.small[sq]) { keyBoard = sq; tone(700, 0.05); } else tone(160, 0.08, 'square'); } // first key picks the board
          else { if (place([keyBoard, sq])) keyBoard = -1; else tone(160, 0.08, 'square'); }
        }
      }

      /* ---------- drawing ---------- */
      function button(gx, x, y, w, h, label, col, fn, sub) {
        const hov = hover && hover.label === label;
        rr(gx, x, y + 4, w, h, 14); gx.fillStyle = 'rgba(0,0,0,.18)'; gx.fill();
        rr(gx, x, y, w, h, 14); gx.fillStyle = col; gx.fill();
        if (hov) { gx.lineWidth = 3; gx.strokeStyle = '#fff'; gx.stroke(); }
        if (sub) { text(gx, sub, x + w / 2, y + h / 2 - 11, FONT(12, 800), 'rgba(255,255,255,.85)'); text(gx, label, x + w / 2, y + h / 2 + 9, FONT(22, 900), '#fff'); }
        else text(gx, label, x + w / 2, y + h / 2, FONT(18, 900), '#fff');
        hits.push({ x, y, w, h, label, fn });
      }
      function background(gx) {
        const gr = gx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#1f6f8b'); gr.addColorStop(1, '#174f66'); gx.fillStyle = gr; gx.fillRect(0, 0, W, H);
        gx.save(); gx.globalAlpha = 0.1;
        for (const [x, y, k] of [[40, 400, 0], [820, 60, 1], [860, 430, 0], [420, 470, 1]]) { if (k) circle(gx, x, y, 30, 1, 12, '#fff'); else cross(gx, x, y, 26, 1, 12, '#fff'); }
        gx.restore();
      }
      function drawCard(gx) {
        const up = tl(), oy = up ? midY(700) : 0;
        if (up) { // (K11-T) upright: the name, then the card
          text(gx, 'TIC-TAC-TOE', W / 2, oy + 48, FONT(46, 900), '#fff'); text(gx, 'Get three in a row to win!', W / 2, oy + 88, FONT(17, 700), 'rgba(255,255,255,.9)');
          cross(gx, W / 2 - 48, oy + 150, 30, 1, 14); circle(gx, W / 2 + 48, oy + 150, 32, 1, 13);
        } else {
        text(gx, 'TIC-TAC-TOE', 250, 120, FONT(48, 900), '#fff');
        text(gx, 'Red is the cross, Blue is the circle.', 250, 168, FONT(16, 700), 'rgba(255,255,255,.9)');
        text(gx, 'Get three in a row to win!', 250, 192, FONT(16, 700), 'rgba(255,255,255,.9)');
        cross(gx, 200, 290, 46, 1, 20); circle(gx, 310, 290, 48, 1, 18);
        text(gx, kf('[[pick:Click|Press {pick} on]] a square[[pad:, or use keys {k1}-{k9}|]]'), 250, 380, FONT(13, 700), 'rgba(255,255,255,.75)');
        text(gx, '(7 8 9 is the top row, like a number pad)', 250, 400, FONT(12, 600), 'rgba(255,255,255,.6)');
        }
        // the card
        const X = up ? (W - 380) / 2 : 520, Y = up ? oy + 206 : 30, CW = 380, CH = 484;
        rr(gx, X, Y, CW, CH, 24); gx.fillStyle = '#fbe9d7'; gx.fill();
        // mode switch
        ['classic', 'kingdom'].forEach((md, i) => {
          const x = X + 30 + i * 165, on = mode === md;
          rr(gx, x, Y + 22, 155, 38, 12); gx.fillStyle = on ? INK : '#eadbc8'; gx.fill();
          text(gx, md === 'classic' ? 'Classic 3×3' : 'Kingdom 9×9', x + 77, Y + 41, FONT(15, 900), on ? '#fff' : INK);
          hits.push({ x, y: Y + 22, w: 155, h: 38, label: md, fn: () => { mode = md; tone(500); }, tip: md });
        });
        text(gx, mode === 'classic' ? 'The classic game on one board.' : 'Win small boards; three small boards in a row wins.', X + CW / 2, Y + 80, FONT(12, 600), '#6e5638');
        // bot face + level
        const lc = LEVEL_COL[level], fx = X + CW / 2, fy = Y + 150;
        gx.fillStyle = INK; gx.beginPath(); gx.arc(fx, fy, 50, 0, 6.283); gx.fill();
        gx.fillStyle = lc; gx.beginPath(); gx.arc(fx, fy, 44, 0, 6.283); gx.fill();
        gx.fillStyle = INK; gx.beginPath(); gx.arc(fx - 14, fy - 6, 6, 0, 6.283); gx.arc(fx + 14, fy - 6, 6, 0, 6.283); gx.fill();
        gx.strokeStyle = INK; gx.lineWidth = 4; gx.lineCap = 'round'; gx.beginPath();
        if (level === 'easy') gx.arc(fx, fy + 6, 14, 0.25, Math.PI - 0.25);
        else if (level === 'medium') { gx.moveTo(fx - 12, fy + 16); gx.lineTo(fx + 12, fy + 16); }
        else { gx.arc(fx, fy + 26, 14, Math.PI + 0.35, -0.35); gx.moveTo(fx - 24, fy - 22); gx.lineTo(fx - 8, fy - 15); gx.moveTo(fx + 24, fy - 22); gx.lineTo(fx + 8, fy - 15); }
        gx.stroke();
        text(gx, LEVEL_NAME[level].toUpperCase(), fx, Y + 232, FONT(30, 900), lc);
        // slider: click a third to pick
        const sx = X + 70, sw = CW - 140, sy = Y + 262, li = T.LEVELS.indexOf(level);
        rr(gx, sx, sy, sw, 26, 13); gx.fillStyle = '#ddd0c0'; gx.fill();
        const kx = drag ? drag.x : sx + sw * (li + 0.5) / 3;
        slider = { x: sx, w: sw };
        rr(gx, sx, sy, kx - sx + 13, 26, 13); gx.fillStyle = lc; gx.fill();
        for (let i = 1; i < 3; i++) { gx.fillStyle = 'rgba(0,0,0,.12)'; gx.fillRect(sx + (sw * i) / 3 - 1, sy + 6, 2, 14); }
        gx.fillStyle = '#fff'; gx.beginPath(); gx.arc(kx, sy + 13, drag ? 20 : 18, 0, 6.283); gx.fill(); gx.strokeStyle = lc; gx.lineWidth = 3; gx.stroke();
        hits.push({ x: sx - 20, y: sy - 12, w: sw + 40, h: 50, label: 'slider', slider: true });
        text(gx, up ? 'Easy · Medium · Hard' : kf('{k1} Easy · {k2} Medium · {k3} Hard'), fx, Y + 306, FONT(up ? 13 : 11, 700), '#9a8466');
        const r = rec[recKey()];
        text(gx, r ? 'Your record: ' + r.w + ' won · ' + r.l + ' lost · ' + r.d + ' drawn' : 'No games against this bot yet', fx, Y + 330, FONT(12, 700), '#6e5638');
        button(gx, X + 40, Y + 350, CW - 80, 56, 'BOT', '#f0a020', () => start('bot'), 'PLAY vs');
        button(gx, X + 40, Y + 414, CW - 80, 56, 'FRIEND', '#8e5bb5', () => start('friend'), up ? 'PLAY vs (same phone)' : 'PLAY vs (same computer)');
      }
      function drawBoard(gx) {
        const B = BOARD;
        rr(gx, B.x - 18, B.y - 18, B.s + 36, B.s + 36, 22); gx.fillStyle = '#fbf3e2'; gx.fill();
        const markOf = (key) => marks.find((mk) => mk.key === key);
        const mo = inp.mouse, hv = !g.over && human(g.turn) && mo.inside ? moveAt(mo.x, mo.y) : null;
        if (g.mode === 'classic') {
          const cs = B.s / 3;
          gx.strokeStyle = '#c9b48f'; gx.lineWidth = 8; gx.lineCap = 'round';
          for (let k = 1; k < 3; k++) { gx.beginPath(); gx.moveTo(B.x + k * cs, B.y + 12); gx.lineTo(B.x + k * cs, B.y + B.s - 12); gx.stroke(); gx.beginPath(); gx.moveTo(B.x + 12, B.y + k * cs); gx.lineTo(B.x + B.s - 12, B.y + k * cs); gx.stroke(); }
          for (let c = 0; c < 9; c++) {
            const r = cellRect(0, c), cx = r.x + r.w / 2, cy = r.y + r.h / 2, v = g.cells[c];
            if (v) { const mk = markOf(String(c)), k = mk ? Math.min(1, mk.t * 4) : 1; if (v === 'X') cross(gx, cx, cy, 44, k, 20); else circle(gx, cx, cy, 46, k, 18); }
            else if (hv === c) { gx.globalAlpha = 0.25; if (g.turn === 'X') cross(gx, cx, cy, 44, 1, 20); else circle(gx, cx, cy, 46, 1, 18); gx.globalAlpha = 1; }
            text(gx, String(KEYPAD.indexOf(c) + 1), r.x + 14, r.y + 16, FONT(11, 700), '#d6c4a4');
          }
        } else {
          const bs = B.s / 3;
          for (let b = 0; b < 9; b++) {
            const bx = B.x + (b % 3) * bs + 4, by = B.y + Math.floor(b / 3) * bs + 4, playable = !g.over && !g.small[b] && (g.active < 0 || g.active === b);
            rr(gx, bx, by, bs - 8, bs - 8, 10);
            gx.fillStyle = playable ? (g.turn === 'X' ? 'rgba(229,72,77,.12)' : 'rgba(47,167,232,.14)') : 'rgba(0,0,0,.03)'; gx.fill();
            if (playable && (g.active === b || keyBoard === b)) { gx.lineWidth = 3; gx.strokeStyle = g.turn === 'X' ? RED : BLUE; gx.stroke(); }
            const cs = (bs - 16) / 3;
            gx.strokeStyle = '#d6c4a4'; gx.lineWidth = 3; gx.lineCap = 'round';
            for (let k = 1; k < 3; k++) { gx.beginPath(); gx.moveTo(bx + 4 + k * cs, by + 8); gx.lineTo(bx + 4 + k * cs, by + bs - 16); gx.stroke(); gx.beginPath(); gx.moveTo(bx + 8, by + 4 + k * cs); gx.lineTo(bx + bs - 16, by + 4 + k * cs); gx.stroke(); }
            for (let c = 0; c < 9; c++) {
              const r = cellRect(b, c), cx = r.x + r.w / 2, cy = r.y + r.h / 2, v = g.cells[b][c];
              if (v) { const mk = markOf(b + ',' + c), k = mk ? Math.min(1, mk.t * 4) : 1; if (v === 'X') cross(gx, cx, cy, 11, k, 6); else circle(gx, cx, cy, 12, k, 5); }
              else if (hv && hv[0] === b && hv[1] === c && playable) { gx.globalAlpha = 0.3; if (g.turn === 'X') cross(gx, cx, cy, 11, 1, 6); else circle(gx, cx, cy, 12, 1, 5); gx.globalAlpha = 1; }
            }
            if (g.small[b]) {
              rr(gx, bx, by, bs - 8, bs - 8, 10); gx.fillStyle = 'rgba(251,243,226,.72)'; gx.fill();
              const cx = bx + (bs - 8) / 2, cy = by + (bs - 8) / 2;
              if (g.small[b] === 'X') cross(gx, cx, cy, 40, 1, 16); else if (g.small[b] === 'O') circle(gx, cx, cy, 42, 1, 14); else text(gx, 'DRAW', cx, cy, FONT(16, 900), '#9a8466');
            }
          }
          gx.strokeStyle = INK; gx.lineWidth = 5;
          for (let k = 1; k < 3; k++) { gx.beginPath(); gx.moveTo(B.x + k * bs, B.y); gx.lineTo(B.x + k * bs, B.y + B.s); gx.stroke(); gx.beginPath(); gx.moveTo(B.x, B.y + k * bs); gx.lineTo(B.x + B.s, B.y + k * bs); gx.stroke(); }
        }
        if (g.over && g.over.line) {
          const l = g.over.line, k = Math.min(1, (marks.length ? marks[marks.length - 1].t : 1) * 3);
          const ctr = (i) => (g.mode === 'classic' ? (() => { const r = cellRect(0, i); return [r.x + r.w / 2, r.y + r.h / 2]; })() : [B.x + (i % 3) * B.s / 3 + B.s / 6, B.y + Math.floor(i / 3) * B.s / 3 + B.s / 6]);
          const [ax, ay] = ctr(l[0]), [bx, by] = ctr(l[2]);
          gx.strokeStyle = INK; gx.lineWidth = 10; gx.lineCap = 'round'; gx.beginPath(); gx.moveTo(ax, ay); gx.lineTo(ax + (bx - ax) * k, ay + (by - ay) * k); gx.stroke();
        }
      }
      function drawSide(gx) {
        const up = tl(), oy = up ? midY(850) : 0, X = up ? 10 : 560, CW = up ? W - 20 : 360, yb = up ? oy + 718 : 300;
        rr(gx, X, up ? oy + 8 : 40, CW, up ? 196 : 460, 22); gx.fillStyle = 'rgba(251,233,215,.96)'; gx.fill();
        gx.save(); if (up) gx.translate(0, oy - 48); /* (upright: the same words, above the board) */
        const name = (p) => (vs === 'bot' ? (p === 'X' ? 'You' : LEVEL_NAME[level] + ' bot') : p === 'X' ? 'Red' : 'Blue');
        // score
        cross(gx, X + 60, 100, 18, 1, 8); circle(gx, X + CW - 60, 100, 19, 1, 7);
        text(gx, name('X'), X + 60, 140, FONT(14, 800), RED); text(gx, name('O'), X + CW - 60, 140, FONT(14, 800), BLUE);
        text(gx, tally.X + '  –  ' + tally.O, X + CW / 2, 100, FONT(38, 900), INK);
        text(gx, 'draws ' + tally.D, X + CW / 2, 136, FONT(12, 700), '#9a8466');
        text(gx, (g.mode === 'classic' ? 'Classic' : 'Kingdom') + (vs === 'bot' ? ' · vs ' + LEVEL_NAME[level] + ' bot' : ' · two players'), X + CW / 2, 170, FONT(13, 700), '#6e5638');
        // status
        let msg, col = INK;
        if (g.over) { const w = g.over.winner; msg = w ? (vs === 'bot' ? (w === 'X' ? 'YOU WIN!' : 'THE BOT WINS') : (w === 'X' ? 'RED WINS!' : 'BLUE WINS!')) : 'DRAW'; col = w === 'X' ? RED : w === 'O' ? BLUE : INK; }
        else msg = human(g.turn) ? (vs === 'bot' ? 'Your turn' : (g.turn === 'X' ? 'Red' : 'Blue') + '’s turn') : 'The bot is thinking…';
        text(gx, msg, X + CW / 2, up ? 205 : 228, FONT(28, 900), g.over ? col : g.turn === 'X' ? RED : BLUE);
        if (g.over && g.over.count) text(gx, '(no line of three: most small boards wins)', X + CW / 2, up ? 233 : 258, FONT(up ? 14 : 12, 700), '#6e5638');
        if (!g.over && g.mode === 'kingdom' && human(g.turn)) {
          const hint = g.active >= 0 ? 'Play in the highlighted board.' : keyBoard >= 0 ? kf('Now pick a square in that board' + (tl() ? '.' : '[[pad: ({k1}-{k9})|]].')) : kf('Play in any open board.' + (tl() ? '' : '[[pad: (Keys: board first, then square.)|]]'));
          text(gx, hint, X + CW / 2, up ? 233 : 260, FONT(up ? 14 : 12, 700), '#6e5638');
        }
        gx.restore();
        if (g.over) button(gx, X + (up ? 14 : 40), yb, CW - (up ? 28 : 80), up ? 58 : 54, 'Play again', '#3aa655', newGame);
        if (up) { const hw = (CW - 40) / 2; button(gx, X + 14, yb + 70, hw, 54, 'Menu', '#8e7a60', () => { screen = 'card'; }); button(gx, X + 26 + hw, yb + 70, hw, 54, 'Done', INK, endSession); return; }
        button(gx, X + 40, 370, (CW - 96) / 2, 48, 'Menu', '#8e7a60', () => { screen = 'card'; });
        button(gx, X + 56 + (CW - 96) / 2, 370, (CW - 96) / 2, 48, 'Done', INK, endSession);
        const tilt = KP.PAD.state.used && !KP.PAD.state.cursor && KP.PAD.styleOf('tictactoe') === 'grid';
        text(gx, g.over ? kf('{again}: play again · {menu}: menu') : tilt ? kf('Tilt toward a square and press {k5} · {menu}: menu') : kf('[[pick:Click|Press {pick} on]] a square[[pad: or press {k1}-{k9}|]] · {menu}: menu'), X + CW / 2, 450, FONT(11, 700), '#9a8466');
      }
      function render() {
        const gx = ctx.g;
        hits = [];
        background(gx);
        if (screen === 'card') drawCard(gx);
        else { drawBoard(gx); drawSide(gx); }
      }

      // For testing from the browser console.
      TTT.debug = { get game() { return g; }, get screen() { return screen; }, get tally() { return tally; }, start, get level() { return level; }, set level(v) { level = v; }, set mode(v) { mode = v; } };
      // Quit (pause menu) goes back to the pick-your-game card first (K2-K)
      const inMatch = () => screen !== 'card';
      function back() { screen = 'card'; ended = false; }
      // Dev Mode tools (K3-L): shown in the pause menu when Dev Mode is on. Each returns a message.
      function devTools() {
        if (screen !== 'play' || !g || g.over) return [];
        return [{ label: 'Win this game (X wins)', fn: () => { g.over = { winner: 'X' }; finishGame(); return 'X wins!'; } }];
      }
      // (K5-L) where the d-pad can jump: the buttons, and the squares you may mark (found by asking what each point would be)
      let spotKey = '', spotList = [];
      function padSpots() {
        if (screen === 'card' || !g || g.over) return hits;
        const key = g.mode + '|' + g.active + '|' + g.turn + '|' + JSON.stringify(g.cells || g.small || 0) + '|' + JSON.stringify(g.boards || 0) + W + 'x' + H;
        if (key !== spotKey) {
          spotKey = key; const seen = new Map();
          for (let y = 3; y < H; y += 6) for (let x = 3; x < W; x += 6) { const mv = moveAt(x, y); if (mv === null || mv === undefined) continue; const k = JSON.stringify(mv), s = seen.get(k); if (!s) seen.set(k, { x, y, x2: x, y2: y }); else { s.x = Math.min(s.x, x); s.y = Math.min(s.y, y); s.x2 = Math.max(s.x2, x); s.y2 = Math.max(s.y2, y); } }
          spotList = [...seen.values()].map((s) => ({ x: s.x, y: s.y, w: s.x2 - s.x, h: s.y2 - s.y }));
        }
        return spotList.concat(hits);
      }
      // (K5-Q) Tilt and mark: where square i is right now
      const padCell = (i) => { if (!g || screen === 'card' || g.over || !human(g.turn)) return null; const r = g.mode === 'classic' ? cellRect(0, i) : g.active >= 0 ? cellRect(g.active, i) : keyBoard >= 0 ? cellRect(keyBoard, i) : cellRect(i, 4); return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; };
      function touchCancel(code) { if (drag && (!code || code === '@pick')) { level = drag.level; drag = null; } }
      return { dev: devTools, update, render, inMatch, back, padSpots, padCell, touchCancel, tallNow: () => (screen === 'card' ? slimW(700, 400) : slimW(850, 480)), tallRows: () => -1,
        onResize() { if (ctx.width > 0 && ctx.height > 0) { W = ctx.width; H = ctx.height; placeBoard(); } }, destroy() { W = 960; H = 540; } };
    },
  });
})();
