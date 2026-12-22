/* Ink Knight (K11-D): the screens. Title menu, the writing desk, a page in play, the HUD, settings (pixel UI, hub mode) and the
   juice. The rules are in sim.js, the pictures in art.js, the numbers in data.js. Everything is drawn into a 320 x 180 picture
   and scaled up 3x. Ported from the standalone page: same pages, art, feel, settings, tips and desk. */
(function () {
  'use strict';
  const IK = globalThis.IK, A = IK.art, S = IK.sim, ID = 'inkknight', Z = 3;
  const { OL, GOLD, mk, R, P, disc, orb, blob, vgrad, anim, bob, build, text, tw, bigText, panel, THEME, tone, makeUI } = IK.kit;
  const { DT, GAME, INKS, PAGES, INKC, INK_TAG, CAPES, WAX, WASP, BLOT, WORM, INK_ROWS, INK_SH, ITEMS, TUNE } = IK;
  const { TAU, clamp, newRun, step, buildMask, mat, pageProgress } = S;
  THEME.edge = IK.PANEL.edge; THEME.fill = IK.PANEL.fill; // deep sepia panels with a parchment edge

  KP.registerGame({
    id: ID, name: 'Ink Knight', kind: 'progressive',
    description: 'A little knight runs across the pages of an old book. Draw bridges and ramps with your pen, but every line costs ink, and ink is your life.',
    width: IK.VW * Z, height: IK.VH * Z, pixelated: true, hideHostTitle: true,
    icon: { rows: ['...GG...', '..GSSS..', '.SSSSSS.', '.SKKKSS.', '.SSSSSSQ', '..SSSSQ.', '.GGGGQ..', '.G..GN..'], palette: { G: '#22a066', S: '#a0a8bc', K: '#06070f', Q: '#efe8d6', N: '#2a2446' } },
    howTo: {
      goal: 'Run across the six pages of an old book to the purple bookmark at the end of each one. The lines you draw are solid, but every line costs ink, and your ink is your life.',
      steps: [
        'Run with {left+right}. Jump with {jump} or {up}.',
        'Hold {draw} and drag to draw a line[[pad:| (the right stick moves the pen)]]. Lines are solid: draw bridges over gaps, ramps up walls, and roofs over your head.',
        'Every line costs ink from your well (top left). Hits from creatures and drips spill ink too. If it runs out, the page is lost. The pen stops at one drop, so drawing alone never kills you.',
        '{erase} rubs a line out and gives back half of its ink.',
        'Ink pots refill your well. Jump on a blot to squash it and get a little back.',
        'Pick an ink with {ink1} {ink2} {ink3} {ink4}, {inkL} / {inkR}, or the {wheel}. You get a new one after each of the first three pages.',
        'BLACK is a plain line. Bookworms eat it, and fire runs along it like a fuse.',
        'RED burns any creature it touches and lights black lines. It burns away by itself after 7 seconds.',
        'BLUE is water, not a floor: walk in and hold {jump} to swim up it. A tall blue line is a lift. Creatures float away in it. It dries up after 14 seconds.',
        'GOLD costs double, but nothing can eat it, burn it or rub it out.',
        'After a few seconds, spilt ink starts to rise up the page. It eats lines and knights, so keep moving up and to the right.',
        'Each page hides three wax seals. Spend seals at THE WRITING DESK on a FINE NIB (lines cost less), a BROAD NIB (thick lines worms chew slowly) and a BIG WELL (more ink). Finishing a page the first time gives a seal for every ' + IK.BONUS_PER + ' ink you have left, and a new cape.',
        'Leave a page (Pause > SAVE + QUIT, or Back to the Ink Knight menu) and it is kept: CONTINUE picks it up where you were.',
        'SETTINGS (on the menu, at the desk, or GAME SETTINGS in the Pause menu) has the line style (FREEHAND or STRAIGHT), ink drain, rising ink, how hard hits are, the paper, the camera, the pen cursor, the HUD and the tips.',
      ],
      controls: ['{left+right}: run. {jump} or {up}: jump (hold to swim up blue ink). {draw}: draw (hold). {erase}: rub out. {ink1} to {ink4}, {inkL} / {inkR} or the {wheel}: pick an ink. [[pad:The mouse is the pen.|The right stick moves the pen.]]'],
      tips: ['A line under your feet is cheaper than a fall: draw the bridge before you run at the gap.', 'Red ink next to a black line sets it alight. Use it to clear a bookworm, but not your own bridge.', 'Wasps cannot pass a line. Box them in.'],
    },
    achievements: [
      { id: 'first', name: 'The First Line', desc: 'Finish page 1.' },
      { id: 'book', name: 'The Book Is Written', desc: 'Finish all 6 pages.' },
      { id: 'drop', name: 'By One Drop', desc: 'Finish a page with under 5 ink left.' },
      { id: 'seals', name: 'Sealed', desc: 'Find all 18 wax seals.', goal: IK.SEALS_ALL },
      { id: 'burn', name: 'Fire Starter', desc: 'Burn 10 creatures with red ink or fire.', goal: 10 },
      { id: 'squash', name: 'Squash!', desc: 'Squash 20 creatures by landing on them.', goal: 20 },
      { id: 'nib', name: 'New Nib', desc: 'Buy something at the writing desk.' },
      { id: 'gold', name: 'Gilded', desc: 'Finish a page drawing only in gold ink.', secret: true },
    ],
    uses: ['up', 'down', 'left', 'right', 'jump', 'pause'],
    actions: [
      { id: 'jump', label: 'Jump (hold to swim up blue ink)', keys: ['Space', null] },
      { id: 'draw', label: 'Draw (hold) / press a button', keys: ['Mouse0', 'KeyF'] },
      { id: 'erase', label: 'Rub out (hold)', keys: ['Mouse2', 'KeyR'] },
      { id: 'inkL', label: 'Ink: the one before', keys: ['KeyZ', null] },
      { id: 'inkR', label: 'Ink: the next one', keys: ['KeyX', null] },
      { id: 'ink1', label: 'Ink 1: black', keys: ['Digit1', null] },
      { id: 'ink2', label: 'Ink 2: red', keys: ['Digit2', null] },
      { id: 'ink3', label: 'Ink 3: blue', keys: ['Digit3', null] },
      { id: 'ink4', label: 'Ink 4: gold', keys: ['Digit4', null] },
      { id: 'ok', label: 'Press the picked button (menus)', keys: ['Enter', 'NumpadEnter'] },
      { id: 'back', label: 'Go back (menus)', keys: ['Backspace', 'Escape'] },
      { id: 'tabL', label: 'Settings: the tab to the left', keys: ['KeyQ', null] },
      { id: 'tabR', label: 'Settings: the tab to the right', keys: ['KeyE', null] },
    ],
    // in a page: A jumps, RT draws, LT (or B) rubs out, LB / RB change ink, the right stick moves the pen (the game reads it: analog)
    pad: { 0: 'jump', 7: 'draw', 6: 'erase', 4: 'inkL', 5: 'inkR' }, padMenu: { 1: 'back', 4: 'tabL', 5: 'tabR' }, analog: true, padCursor: false,
    progress(save) { return IK.makeProgress({ get: save.get.bind(save), set() {} }).card(); },

    create(ctx) {
      const low = () => ctx.quality === 'low';
      const [buf, b] = mk(IK.VW, IK.VH);
      /* (K11-O) upright on a phone the picture is drawn tall (IK.VW x IK.VH change). The title and the end cards are made for
         320 x 180: they are drawn as they are, in the middle (OX, OY), and their buttons are moved there too. */
      let OX = 0, OY = 0, RVW = 320, RVH = 180;
      const tallV = () => IK.VH > IK.VW;
      function boxNow() { const on = tallV() && (over === 'won' || over === 'dead' || (mode === 'menu' && (!over || over === 'help'))); OX = on ? Math.round((IK.VW - 320) / 2) : 0; OY = on ? Math.max(4, Math.round((IK.VH - (mode === 'menu' ? 340 : 270)) / 2)) : 0; } // (K11-S: the picture sits higher, thumb-size buttons go under it)
      function boxed(fn) { const w0 = IK.VW, h0 = IK.VH; RVW = w0; RVH = h0; b.save(); b.translate(OX, OY); IK.VW = 320; IK.VH = 180; try { fn(); } finally { IK.VW = w0; IK.VH = h0; b.restore(); } }
      const rand = Math.random; // looks only. Rules never use it (they use rnd(W))
      IK.out = ctx.audio; // every sound goes through the hub (its volume and mute)
      let sure = 0, mode = 'menu', over = null, t = 0, shake = 0, W = null, RES = null, pageDirty = false, deskMsg = '', deskMsgT = 0, noDraw = false;
      let cam = { x: 0, y: 0 }, FX = [], WORDS = [], RINGS = [];
      const pen = { sx: 160, sy: 90, pad: false, lastMX: -1, lastMY: -1, scratch: 0, anchor: null };

      /* ---------- pixel UI (hub mode): what is special about this game ---------- */
      const UI = makeUI({
        ctx, key: 'ink', tipY: 24,
        rows: [
          { k: 'style', name: 'LINE STYLE', vals: ['free', 'straight'], names: ['FREEHAND', 'STRAIGHT'], def: 'free', tip: 'FREEHAND: DRAG TO DRAW. STRAIGHT: DRAG, LET GO, GET A RULER LINE' },
          { k: 'drain', name: 'INK DRAIN', vals: [0.7, 1, 1.4], names: ['LIGHT', 'NORMAL', 'HEAVY'], def: 1, tip: 'HOW MUCH INK EACH LINE COSTS' },
          { k: 'rise', name: 'RISING INK', vals: [0, 0.6, 1, 1.4], names: ['OFF', 'SLOW', 'NORMAL', 'FAST'], def: 1, tip: 'HOW FAST SPILLED INK FILLS THE PAGE' },
          { k: 'hits', name: 'HITS', vals: [0.6, 1, 1.4], names: ['SOFT', 'NORMAL', 'HARSH'], def: 1, tip: 'HOW MUCH INK A HIT SPILLS' },
          { k: 'penSp', name: 'PAD PEN SPEED', vals: [80, 140, 220], names: ['SLOW', 'NORMAL', 'FAST'], def: 140, tip: 'HOW FAST THE RIGHT STICK MOVES THE PEN' },
        ],
        tabs: [{ name: 'LOOK', rows: [
          { k: 'paper', name: 'PAPER', vals: ['old', 'cream', 'graph'], names: ['OLD', 'CREAM', 'GRAPH'], def: 'old', tip: 'THE PAGE THE KNIGHT RUNS ON' },
          { k: 'ruled', name: 'RULED LINES', vals: [true, false], names: ['ON', 'OFF'], def: true, tip: 'FAINT BLUE LINES AND THE RED MARGIN' },
          { k: 'fx', name: 'SPLATS', vals: ['many', 'few', 'off'], names: ['MANY', 'FEW', 'OFF'], def: 'many', tip: 'INK DROPS, SPARKS, DUST AND STAINS' },
          { k: 'words', name: 'POP WORDS', vals: [true, false], names: ['ON', 'OFF'], def: true, tip: 'WORDS LIKE SQUASH! AND +35 INK' },
          { k: 'cam', name: 'CAMERA', vals: ['lead', 'centre'], names: ['LOOK AHEAD', 'CENTRED'], def: 'lead', tip: 'LOOK AHEAD SHOWS MORE PAGE IN FRONT OF YOU' },
          { k: 'cursor', name: 'PEN CURSOR', vals: ['nib', 'cross', 'dot'], names: ['NIB', 'CROSS', 'DOT'], def: 'nib', tip: 'THE MARK THAT SHOWS WHERE YOU DRAW' },
        ] }],
        pieces: [{ id: 'well', name: 'INK WELL', tip: 'YOUR INK IS YOUR LIFE. IT BLINKS WHEN LOW' }, { id: 'inks', name: 'INK PICKER' }, { id: 'page', name: 'PAGE PROGRESS' }, { id: 'flood', name: 'FLOOD WARNING' }, { id: 'cost', name: 'LINE COST', tip: 'WHAT THE LINE YOU ARE DRAWING COSTS' }],
        blinkPiece: 'well',
        data: IK.DATA0,
        keyList: [['RUN LEFT', 'left'], ['RUN RIGHT', 'right'], ['JUMP', 'jump'], ['DRAW', 'draw'], ['RUB OUT', 'erase'], ['INK <', 'inkL'], ['INK >', 'inkR']],
        act: { ok: ['ok', 'jump'], back: ['back'], tabL: ['tabL'], tabR: ['tabR'], click: 'draw', alt: 'erase' },
        quiet: () => !!over,
        onOpt: (k) => { if (k === 'paper' || k === 'ruled' || k === '*') pageDirty = true; },
      });
      const D = () => UI.data;
      const prof = () => ({ inks: Math.min(4, 1 + D().done), well: D().well, fine: D().fine, broad: D().broad === 1 ? 1 : 0 });
      const opt = () => ({ flood: UI.o.rise, drain: UI.o.drain, hit: UI.o.hits });
      // an action's second key (the first is often a mouse button): 'R' for rub out
      const k2 = (a) => { const t = KP.touch && KP.touch.label && KP.touch.label(a, 'inkknight'); if (t) return t.toUpperCase(); const k = ctx.input.keysFor(a) || []; /* (K11-E: the touch button's name) */ return String(ctx.input.codeName(k[1] || k[0] || null)).toUpperCase(); };
      // achievements that count up: the count is kept in the game's own data too
      const count = (k, id) => { const d = D(); d[k] = (d[k] | 0) + 1; ctx.progress(id, d[k]); };

      /* ---------- sound: its own set (scratchy nib, glugs, crackles) ---------- */
      const SND = {
        scratch: () => tone(1500 + rand() * 900, 0.025, 'square', 0.007),
        jump: () => tone(330, 0.09, 'triangle', 0.04, { slide: 260 }),
        land: () => tone(120, 0.07, 'square', 0.03, { slide: -50 }),
        hurt: () => { tone(220, 0.16, 'sawtooth', 0.05, { slide: -140 }); tone(80, 0.22, 'square', 0.04); },
        pot: () => [330, 392, 494, 659].forEach((f, i) => tone(f, 0.07, 'triangle', 0.05, { delay: i * 0.05, slide: 40 })),
        seal: () => [784, 988, 1319, 1568].forEach((f, i) => tone(f, 0.12, 'triangle', 0.05, { delay: i * 0.07 })),
        squash: () => { tone(170, 0.09, 'square', 0.05, { slide: -110 }); tone(620, 0.05, 'triangle', 0.03, { delay: 0.04 }); },
        crackle: () => { for (let i = 0; i < 4; i++) tone(300 + rand() * 900, 0.03, 'square', 0.02, { delay: i * 0.03 }); },
        rub: () => tone(240, 0.08, 'sawtooth', 0.015, { slide: -70 }),
        dry: () => { tone(190, 0.12, 'square', 0.03, { slide: -90 }); tone(150, 0.1, 'square', 0.02, { delay: 0.1 }); },
        splash: () => tone(760, 0.14, 'sine', 0.05, { slide: -480 }),
        bubble: () => tone(480 + rand() * 200, 0.06, 'sine', 0.03, { slide: 260 }),
        nom: () => { tone(260, 0.04, 'square', 0.025); tone(210, 0.05, 'square', 0.025, { delay: 0.07 }); },
        hiss: () => tone(2600, 0.22, 'sawtooth', 0.012, { slide: -1600 }),
        bonk: () => tone(420, 0.05, 'triangle', 0.03, { slide: -120 }),
        plip: () => tone(1400, 0.04, 'sine', 0.02, { slide: -700 }),
        gulp: () => tone(90, 0.18, 'sine', 0.05, { slide: -30 }),
        beat: () => { tone(70, 0.08, 'sine', 0.06); tone(62, 0.08, 'sine', 0.05, { delay: 0.13 }); },
        ink: (c) => tone([880, 560, 700, 1180][c], 0.06, 'triangle', 0.03),
        win: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.14, 'square', 0.035, { delay: i * 0.1 })); [784, 988, 1318].forEach((f) => tone(f, 0.5, 'triangle', 0.03, { delay: 0.45 })); },
        die: () => { [392, 311, 262, 196].forEach((f, i) => tone(f, 0.2, 'triangle', 0.05, { delay: i * 0.15 })); tone(70, 0.6, 'sine', 0.05, { delay: 0.3, slide: -30 }); },
      };
      let musT = 0, musI = 0;
      function music(dt) { if (!UI.o.music || (musT -= dt) > 0) return; musT = 0.26; const f = TUNE[musI++ % TUNE.length]; if (f) { tone(f, 0.24, 'triangle', 0.02, { music: true }); if (musI % 6 === 1) tone(f / 2, 0.5, 'sine', 0.015, { music: true }); } }


      /* ---------- juice: puffs, rings, words, stains ---------- */
      const fxK = () => ({ many: 1, few: 0.4, off: 0 })[UI.o.fx] * (low() ? 0.5 : 1); // (hub: Graphics LOW halves the splats. PROVISIONAL)
      function puff(x, y, n, cols, o) {
        o = o || {}; n = Math.round(n * fxK());
        for (let i = 0; i < n; i++) {
          const a = o.up ? -Math.PI / 2 + (rand() - 0.5) * (o.spread || 2) : rand() * TAU, s = (o.s || 50) * (0.35 + rand() * 0.8), life = (o.t || 0.6) * (0.6 + rand() * 0.6);
          FX.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: life, m: life, col: cols[i % cols.length], gr: o.gr || 0, stain: !!o.stain, sz: o.sz || 1 });
        }
        if (FX.length > 500) FX.splice(0, FX.length - 500);
      }
      function word(x, y, s, col) { if (!UI.o.words) return; if (WORDS.some((w) => w.s === s && w.t > 0.7 && Math.abs(w.x - x) < 30)) return; for (const w of WORDS) if (Math.abs(w.x - x) < 40 && Math.abs(w.y - (y - 4)) < 8) w.y -= 8; WORDS.push({ x, y, s, col: col || '#ffffff', t: 1.1 }); }
      function ring(x, y, col, r) { if (fxK()) RINGS.push({ x, y, col, r: r || 2, t: 0.45 }); }
      const near = (x, y) => x > cam.x - 40 && x < cam.x + IK.VW + 40 && y > cam.y - 40 && y < cam.y + IK.VH + 40;
      let nomT = 0, burnT = 0;
      function juice(e) {
        const K = W.k, ic = INKC[W.c || 0];
        switch (e.e) {
          case 'ink': SND.ink(e.c); puff(e.x, e.y, 5, INKC[e.c], { s: 30, t: 0.3 }); if (e.c === 1) UI.tip('red1', 'RED INK BURNS ANY CREATURE IT TOUCHES AND LIGHTS BLACK LINES LIKE A FUSE. IT BURNS AWAY IN 7 SECONDS', 'RED BURNS'); if (e.c === 2) UI.tip('blue1', 'BLUE INK IS WATER, NOT A FLOOR. WALK IN AND HOLD JUMP TO SWIM UP. CREATURES FLOAT AWAY IN IT', 'BLUE: SWIM UP'); if (e.c === 3) UI.tip('gold1', 'GOLD INK COSTS DOUBLE. NOTHING CAN EAT IT, BURN IT OR RUB IT OUT', 'GOLD LASTS'); break;
          case 'stroke': UI.S.seen.draw = 1; word(e.x, e.y - 6, '-' + Math.max(1, Math.round(e.cost)), INKC[W.c || 0][2]); UI.tip('stroke1', 'EVERY LINE COSTS INK, AND INK IS YOUR LIFE. ' + (helpList() !== GAME.help ? 'TAP RUB OUT, THEN A LINE: THAT RUBS IT OUT' : 'RIGHT CLICK (OR ' + k2('erase') + ') RUBS A LINE OUT') + ' FOR HALF THE INK BACK', 'LINES COST INK'); break;
          case 'dry': SND.dry(); puff(e.x, e.y, 6, ['#6a5a48', '#2a2446'], { s: 30, t: 0.4, gr: 200 }); word(e.x, e.y - 8, 'DRY!', '#ff9a7a'); UI.tip('dry', 'THE PEN STOPS AT ONE DROP, SO DRAWING NEVER KILLS YOU. A HIT WILL', 'ONE DROP LEFT'); break;
          case 'erase': if (rand() < 0.5) SND.rub(); puff(e.x, e.y, 3, ['#e8a0a8', '#f8d0d0'], { s: 30, t: 0.4, gr: 220 }); if (e.back >= 1) word(e.x, e.y - 8, '+' + Math.round(e.back), '#b0e0ff'); break;
          case 'jump': SND.jump(); puff(e.x, e.y, 5, ['#c8b48a', '#efe4c6'], { s: 30, t: 0.3 }); break;
          case 'land': SND.land(); puff(e.x, e.y, 6, ['#c8b48a', '#efe4c6'], { s: 40, t: 0.35 }); break;
          case 'hurt': SND.hurt(); shake = Math.max(shake, 0.4); puff(e.x, e.y, 16, ['#0c0a18', '#2a2446', '#6a62a0'], { up: true, spread: 2.6, s: 110, t: 0.9, gr: 380, stain: true }); word(e.x, e.y - 10, '-' + e.n + ' INK', '#ff9a7a'); ring(e.x, e.y, '#ff9a7a', 3);
            if (W.ink < 25 && W.ink > 0) UI.tip('low', 'LOW INK! ONE MORE HIT AND YOU RUN DRY. FIND A POT, OR SQUASH A BLOT', 'LOW INK'); break;
          case 'die': SND.die(); shake = 0.8; puff(e.x, e.y, 40, ['#0c0a18', '#2a2446', '#6a62a0', '#ffffff'], { up: true, spread: 3, s: 150, t: 1.2, gr: 380, stain: true }); word(e.x, e.y - 14, e.why === 'RAN DRY' ? 'RAN DRY!' : 'GLUG!', '#ffffff'); break;
          case 'pot': SND.pot(); puff(e.x, e.y, 14, ['#2a2446', '#6a62a0', '#b0e0ff'], { up: true, s: 80, t: 0.7, gr: 200 }); ring(e.x, e.y, '#b0e0ff'); word(e.x, e.y - 10, e.n > 0 ? '+' + e.n + ' INK' : 'FULL', '#b0e0ff'); UI.tip('pot', 'INK POTS REFILL YOUR WELL. YOUR WELL IS YOUR LIFE', 'POTS REFILL'); break;
          case 'seal': SND.seal(); puff(e.x, e.y, 16, [WAX[1], WAX[2], GOLD], { s: 70, t: 0.8 }); ring(e.x, e.y, GOLD, 4); word(e.x, e.y - 10, 'SEAL ' + W.seals.filter((s) => s.got).length + '/3', GOLD); UI.tip('seal', 'WAX SEALS BUY NEW NIBS AND A BIGGER WELL AT THE WRITING DESK', 'SEALS BUY NIBS'); break;
          case 'stomp': count('squashed', 'squash'); SND.squash(); shake = Math.max(shake, 0.15); puff(e.x, e.y, 14, e.kind === 'blot' ? BLOT : e.kind === 'worm' ? WORM : WASP, { up: true, spread: 3, s: 90, t: 0.6, gr: 300, stain: e.kind === 'blot' }); word(e.x, e.y - 10, 'SQUASH! +' + e.n, '#ffffff'); ring(e.x, e.y, '#ffffff'); break;
          case 'burnt': count('burnt', 'burn'); SND.crackle(); puff(e.x, e.y, 16, ['#ff4a2a', '#ffb03a', '#fff0a0', '#2a2020'], { up: true, s: 70, t: 0.7 }); word(e.x, e.y - 10, 'BURNT!', '#ffb03a'); ring(e.x, e.y, '#ff7a3a', 3); break;
          case 'burn': if ((burnT -= 1) <= 0) { burnT = 3; SND.crackle(); } puff(e.x, e.y, 4, ['#ff4a2a', '#ffb03a', '#3a3030'], { up: true, s: 40, t: 0.5 }); UI.tip('fuse', 'RED FIRE RUNS ALONG BLACK LINES. GOLD AND WATER STOP IT', 'FIRE SPREADS'); break;
          case 'burnout': SND.hiss(); puff(e.x, e.y, 10, ['#5a5048', '#8a8070', '#ff7a3a'], { up: true, s: 30, t: 0.9 }); word(e.x, e.y - 8, 'BURNT OUT', '#ff9a7a'); break;
          case 'dried': SND.bubble(); puff(e.x, e.y, 8, INKC[2], { up: true, s: 30, t: 0.7 }); word(e.x, e.y - 8, 'DRIED UP', '#b0e0ff'); break;
          case 'hiss': SND.hiss(); puff(e.x, e.y, 6, ['#ffffff', '#c8d0e0'], { up: true, s: 30, t: 0.8 }); break;
          case 'splash': SND.splash(); puff(e.x, e.y, 10, INKC[2], { up: true, s: 70, t: 0.5, gr: 250 }); word(e.x, e.y - 10, 'SPLASH', '#b0e0ff'); break;
          case 'swim': SND.bubble(); puff(e.x, e.y, 3, ['#ffffff', '#b0e0ff'], { up: true, s: 30, t: 0.6 }); break;
          case 'nom': if ((nomT -= 1) <= 0) { nomT = 4; SND.nom(); word(e.x, e.y - 8, 'NOM', '#ffd0b0'); } puff(e.x, e.y, 3, INKC[0], { s: 30, t: 0.4, gr: 200 }); break;
          case 'bonk': if (near(e.x, e.y)) { SND.bonk(); puff(e.x, e.y, 4, WASP, { s: 40, t: 0.3 }); } break;
          case 'sink': SND.bubble(); puff(e.x, e.y, 5, ['#6a62a0', '#ffffff'], { up: true, s: 30, t: 0.6 }); break;
          case 'drip': if (near(e.x, e.y)) { if (rand() < 0.6) SND.plip(); puff(e.x, e.y, 4, INKC[0], { up: true, s: 40, t: 0.4, gr: 300, stain: true }); } break;
          case 'gulp': SND.gulp(); puff(e.x, e.y, 4, ['#6a62a0', '#ffffff'], { up: true, s: 40, t: 0.5 }); word(K.x + 3, K.y - 6, 'GLUG', '#b8b0f0'); break;
          case 'win': SND.win(); for (let i = 0; i < 4; i++) puff(e.x, e.y, 12, INKC[i], { up: true, spread: 3, s: 130, t: 1.2, gr: 160 }); ring(e.x, e.y, GOLD, 6); word(e.x, e.y - 14, 'PAGE DONE!', GOLD); break;
        }
        void ic;
      }


      /* ---------- start, win, die ---------- */
      function startPage(pi, saved) {
        if (saved) W = JSON.parse(JSON.stringify(saved));
        else { W = newRun(pi, (Date.now() % 1e6) | 0, prof()); W.seals.forEach((s, i) => { if ((D().found[pi] >> i) & 1) s.got = 2; }); }
        W.c = Math.min(W.c || 0, W.prof.inks - 1); W.ev = [];
        buildMask(W); A.live(t, W, D().cape, b); A.pagePic(W.pg, UI.o.paper, UI.o.ruled, true); pageDirty = false; A.buildInk(); FX = []; WORDS = []; RINGS = []; RES = null;
        mode = 'play'; over = null; pen.anchor = null; noDraw = true; UI.clearRun(); D().sel = W.pg; UI.store(); camTo(true); UI.relayout();
        const tch = helpList() !== GAME.help; /* (K11-S: a phone has no keys) */
        UI.tip('move', (tch ? 'RUN WITH YOUR LEFT THUMB, TAP JUMP TO JUMP' : 'RUN WITH ' + UI.keyOf('left') + ' / ' + UI.keyOf('right') + ' OR THE ARROWS, JUMP WITH ' + UI.keyOf('jump')) + '. REACH THE PURPLE BOOKMARK AT THE END OF THE PAGE', 'RUN, JUMP, FIND THE BOOKMARK');
        if (W.pg === 1) UI.tip('red0', 'NEW INK: RED. ' + (tch ? 'TAP IT AT THE TOP TO PICK IT' : 'PRESS 2 (OR THE WHEEL) TO PICK IT'), tch ? 'NEW: RED INK' : 'RED INK: 2');
        if (W.pg === 2) UI.tip('blue0', 'NEW INK: BLUE. ' + (tch ? 'TAP IT AT THE TOP' : 'PRESS 3') + '. A TALL BLUE LINE IS A LIFT', tch ? 'NEW: BLUE INK' : 'BLUE INK: 3');
        if (W.pg === 3) UI.tip('gold0', 'NEW INK: GOLD. ' + (tch ? 'TAP IT AT THE TOP' : 'PRESS 4') + '. WORMS CANNOT EAT IT', tch ? 'NEW: GOLD INK' : 'GOLD INK: 4');
      }
      function pageWon() {
        const d = D(), pi = W.pg; let newSeals = 0;
        W.seals.forEach((s, i) => { if (s.got === 1 && !((d.found[pi] >> i) & 1)) { d.found[pi] |= 1 << i; newSeals++; } });
        const first = d.done <= pi, bonus = first ? Math.floor(W.ink / IK.BONUS_PER) : 0; // PROVISIONAL: a seal for every 30 ink left, first time only
        if (first) d.done = pi + 1;
        d.seals += newSeals + bonus; if (!d.best[pi] || W.t < d.best[pi]) d.best[pi] = Math.round(W.t * 10) / 10;
        d.sel = Math.min(pi + 1, PAGES.length - 1);
        RES = { newSeals, bonus, first, newInk: first && pi + 1 <= 3 ? pi + 1 : -1, cape: first && pi + 1 < CAPES.length ? pi + 1 : -1, low: W.low, t: W.t, used: W.used, last: pi === PAGES.length - 1 };
        UI.store(); UI.clearRun(); over = 'won'; UI.relayout();
        // the hub: a page won counts as a win; achievements
        ctx.result({ outcome: 'win' });
        ctx.achieve('first'); if (d.done >= PAGES.length) ctx.achieve('book'); if (W.ink < 5) ctx.achieve('drop'); if (!W.mixed && W.used > 0) ctx.achieve('gold');
        ctx.progress('seals', d.found.reduce((n, v) => n + S.sealsIn(v | 0), 0));
      }
      function pageLost() { D().deaths++; UI.store(); UI.clearRun(); over = 'dead'; UI.relayout(); ctx.result({ outcome: 'lose' }); }

      /* ---------- play: input to rules, rules to juice ---------- */
      function pickInk(i) { if (i >= W.prof.inks) { SND.dry(); word(W.k.x + 3, W.k.y - 8, 'LOCKED', '#a0a8d0'); return; } if (W.c !== i) { W.c = i; SND.ink(i); word(W.k.x + 3, W.k.y - 8, INKS[i].name, INKC[i][2]); } }
      let beatT = 0, lastInkTip = 0, inkHit = []; // (where the ink picker's colours are on screen: a tap on one picks it)
      function play(dt) {
        const K = W.k, st = UI.stick();
        for (let i = 0; i < 4; i++) if (UI.pressed('ink' + (i + 1))) pickInk(i);
        const cyc = (UI.pressed('inkR') ? 1 : 0) - (UI.pressed('inkL') ? 1 : 0) + Math.sign(UI.mouse.wheel);
        if (cyc) pickInk((W.c + cyc + W.prof.inks) % W.prof.inks);
        if (UI.pressed('draw') && UI.mouse.inside && inkHit.length) { // (a tap on a colour picks it; anywhere else on the ink panel, the next one)
          const mx = UI.mouse.x, my = UI.mouse.y, P = inkHit.panel, hit = inkHit.find((r) => mx >= r.x - 1 && mx <= r.x + r.s + 1 && my >= r.y - 3 && my <= r.y + r.s + 3);
          if (hit) { pickInk(hit.i); noDraw = true; } else if (P && mx >= P.x - 2 && mx <= P.x + P.w + 2 && my >= P.y - 3 && my <= P.y + P.h + 6) { if (W.prof.inks > 1) pickInk((W.c + 1) % W.prof.inks); noDraw = true; }
        }
        // where the pen is: the mouse, or the right stick moving it (the hub hands the game its sticks in a page)
        const s2 = UI.stick2(), m = UI.mouse;
        if (s2.x || s2.y) { pen.pad = true; pen.sx = clamp(pen.sx + s2.x * UI.o.penSp * dt, 0, IK.VW - 1); pen.sy = clamp(pen.sy + s2.y * UI.o.penSp * dt, 0, IK.VH - 1); }
        if (m.x !== pen.lastMX || m.y !== pen.lastMY) { pen.lastMX = m.x; pen.lastMY = m.y; if (m.inside) { pen.pad = false; pen.sx = m.x; pen.sy = m.y; } }
        const wx = Math.round(cam.x + pen.sx), wy = Math.round(cam.y + pen.sy);
        if (!UI.down('draw')) noDraw = false; // (a click that pressed a button does not also draw)
        const want = UI.down('draw') && !noDraw, inp = { lr: st.x, jump: UI.pressed('jump') || UI.pressed('up'), held: UI.down('jump') || UI.down('up'), up: UI.down('up'), pen: null, c: W.c, line: null, erase: null };
        if (UI.o.style === 'straight') { if (want && !pen.anchor) pen.anchor = [wx, wy]; if (!want && pen.anchor) { inp.line = [...pen.anchor, wx, wy]; pen.anchor = null; } }
        else { pen.anchor = null; if (want) inp.pen = { x: wx, y: wy }; }
        if (UI.down('erase') && !want) inp.erase = { x: wx, y: wy };
        const inkBefore = W.ink, usedBefore = W.used;
        step(W, inp, opt(), dt);
        if (W.used > usedBefore && inp.c !== 3) W.mixed = 1; // (any ink but gold drawn: no Gilded achievement on this page)
        if (inp.pen && W.ink < inkBefore && (pen.scratch -= dt) <= 0) { pen.scratch = 0.05; SND.scratch(); if (rand() < 0.5) puff(wx, wy, 1, INKC[W.c], { s: 20, t: 0.3, gr: 200, stain: W.c !== 2 }); }
        for (const e of W.ev) juice(e); W.ev = [];
        // tips the first time a creature or the flood comes near
        for (const e of W.en) if (!e.dead && Math.abs(e.x - K.x) < 130 && Math.abs(e.y - K.y) < 90) {
          if (e.kind === 'blot') UI.tip('blot', 'AN INK BLOT! TOUCHING IT SPILLS YOUR INK. JUMP ON IT TO SQUASH IT AND GET A LITTLE BACK', 'BLOTS: JUMP ON THEM');
          if (e.kind === 'worm') UI.tip('worm', 'A BOOKWORM. IT EATS BLACK AND BLUE LINES. IT CANNOT EAT GOLD, AND RED BURNS IT', 'WORMS EAT LINES');
          if (e.kind === 'wasp') UI.tip('wasp', 'A PAPER WASP. IT FLIES AT YOU BUT CANNOT PASS A LINE. DRAW A BOX ROUND IT', 'LINES STOP WASPS');
        }
        if (W.t > PAGES[W.pg].delay && !W.rose && UI.o.rise > 0) { W.rose = 1; UI.tip('flood', 'SPILLED INK IS RISING UP THE PAGE. IT EATS LINES AND KNIGHTS. KEEP MOVING UP AND RIGHT', 'THE INK RISES'); word(K.x + 3, K.y - 14, 'THE INK RISES!', '#b8b0f0'); SND.gulp(); }
        if (W.t > 2.5 && !W.used) UI.tip('draw', (helpList() !== GAME.help ? 'PUT A FINGER ON THE PAGE' : 'HOLD ' + (UI.keyOf('draw') === 'LEFT CLICK' ? 'THE LEFT MOUSE BUTTON' : UI.keyOf('draw'))) + ' AND DRAG TO DRAW. LINES ARE SOLID: BRIDGE THAT GAP', 'DRAG TO DRAW');
        if (PAGES[W.pg].drips.length && W.t > 1) UI.tip('drips', 'INK DRIPS FROM THE TOP OF THIS PAGE. A LINE ABOVE YOUR HEAD IS AN UMBRELLA', 'DRIPS: DRAW A ROOF');
        if (W.ink < 20 && !W.done && (beatT -= dt) <= 0) { beatT = 0.9; SND.beat(); }
        if (W.ink < 6 && W.t - lastInkTip > 20) { lastInkTip = W.t; word(K.x + 3, K.y - 14, 'ONE DROP LEFT', '#ff9a7a'); }
        camTo(false, dt);
        if (W.done === 1) pageWon(); else if (W.done === -1) pageLost();
      }

      function camTo(snap, dt) {
        const pg = PAGES[W.pg], K = W.k, lead = UI.o.cam === 'lead' ? K.face * 36 : 0;
        const tx = K.x + 3 - IK.VW / 2 + lead, ty = K.y + 5 - IK.VH / 2 + 12, k = snap ? 1 : Math.min(1, (dt || DT) * 4);
        cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
        cam.x = clamp(cam.x, 0, Math.max(0, pg.w - IK.VW)); cam.y = clamp(cam.y, Math.min(0, pg.h - IK.VH), Math.max(0, pg.h - IK.VH));
      }
      function stepFx(dt) {
        FX = FX.filter((p) => {
          p.vy += p.gr * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (!p.gr) { p.vx *= 0.93; p.vy *= 0.93; }
          if (p.gr && S.MK && p.vy > 0 && (mat(p.x | 0, p.y | 0) || (W && p.y > W.fl))) { if (p.stain && UI.o.fx !== 'off') A.stain(p.x, p.y - 1, p.col === '#ffffff' ? '#2a2446' : p.col); return false; }
          return (p.t -= dt) > 0;
        });
        WORDS = WORDS.filter((w) => { w.y -= 14 * dt; return (w.t -= dt) > 0; });
        RINGS = RINGS.filter((r) => { r.r += 40 * dt; return (r.t -= dt) > 0; });
        if (W && !W.done && fxK() && rand() < 0.15) { const x = cam.x + rand() * IK.VW; if (W.fl < cam.y + IK.VH + 4) FX.push({ x, y: W.fl + 3, vx: 0, vy: -12, t: 0.5, m: 0.5, col: '#6a62a0', gr: 0, sz: 1 }); }
      }



      /* ---------- screens: buttons are data (the hub's Pause menu replaces the game's own) ---------- */
      function open(o) { over = o; UI.relayout(); }
      function toMenu(save) { if (save && W && mode === 'play' && !W.done) UI.saveRun(W); mode = 'menu'; over = null; W = null; pen.anchor = null; UI.clearTips(); UI.relayout(); } // (a page's tips do not follow you off it)
      function settings() { if (!UI.inSettings) UI.openSettings(() => { noDraw = true; UI.relayout(); }); }
      function toDesk() { mode = 'desk'; over = null; W = null; UI.clearTips(); UI.relayout(); }
      function buy(it) {
        const d = D();
        if (it.k === 'cape') { const n = Math.min(CAPES.length, 1 + d.done); d.cape = (d.cape + 1) % n; SND.ink(d.cape % 4); UI.store(); UI.relayout(); return; }
        if (it.k === 'broad' && d.broad) { d.broad = d.broad === 1 ? 2 : 1; SND.ink(0); UI.store(); UI.relayout(); return; }
        const lvl = d[it.k], cost = it.cost[lvl];
        if (cost === undefined) return;
        if (d.seals < cost) { SND.dry(); deskMsg = 'NEED ' + cost + ' SEALS. FIND THEM ON THE PAGES'; deskMsgT = 2.5; return; }
        d.seals -= cost; d[it.k] = lvl + 1; SND.seal(); deskMsg = it.name + (it.k === 'well' ? ' ' + (lvl + 1) : '') + '!'; deskMsgT = 2; UI.store(); UI.relayout();
        UI.tip('desk1', 'NIBS AND WELLS STAY WITH YOU FOR EVERY PAGE, OLD AND NEW', 'KEPT FOR GOOD');
        ctx.achieve('nib');
      }
      /* (K11-S) where each thing on the desk sits: four in a row, or upright two by two. The pictures and the buttons both ask here */
      const deskAt = (i) => (tallV() ? { x: 4 + (i % 2) * ((IK.VW - 14) / 2 + 6), y: 22 + (i >> 1) * 124, w: (IK.VW - 14) / 2, h: 118, by: 91, bh: 23, tl: true } : { x: 6 + i * 78, y: 20, w: 74, h: 88, by: 72, bh: 13 });
      const helpList = () => { try { if (KP.touch.active()) return GAME.helpTouch; } catch (e) { /* no touch here */ } return GAME.help; };
      const helpLine = (l0, i) => { const ks = [['jump'], [], [], [], ['#erase'], ['inkL', 'inkR']][i] || []; let l = l0; for (const a of ks) l = l.replace('#', a[0] === '#' ? k2(a.slice(1)) : UI.keyOf(a)); return l; };
      function helpTall() { // (K11-S) How to play upright: every line wrapped, as tall as it needs
        const out = []; let y = 0;
        helpList().forEach((l0, i) => { let cur = ''; for (const wd of helpLine(l0, i).split(' ')) { const n = cur ? cur + ' ' + wd : wd; if (cur && tw(n, 1) > IK.VW - 32) { out.push([cur, y, i]); y += 11; cur = wd; } else cur = n; } out.push([cur, y, i]); y += 18; });
        const y0 = Math.max(4, Math.round((IK.VH - y - 66) / 2)); return { out, y0, y1: y0 + 26 + y, h: y + 60 };
      }
      UI.setLayout(() => {
        boxNow(); const B = (x, y, w, label, fn, o) => UI.btn(Object.assign({ x: x + OX, y: y + OY, w, h: 13, label, fn }, o));
        if (over === 'help') { if (tallV()) { UI.btn({ x: 14, y: helpTall().y1, w: IK.VW - 28, h: 26, label: 'BACK', fn: () => open(null), main: true }); return; } B(120, 152, 80, 'BACK', () => open(null)); return; }
        /* (K11-S) upright: big rows under the picture. Each row is a list of [label, what it does, more] */
        const rowsAt = (y, rows) => rows.forEach((r) => { const w = (IK.VW - 12 - (r.length - 1) * 6) / r.length, h = r[0][2] && r[0][2].main ? 34 : 29; r.forEach(([label, fn, o], i) => UI.btn(Object.assign({ x: 6 + i * (w + 6), y, w, label, fn }, o, { h }))); y += h + 5; });
        if (tallV() && over === 'won') { rowsAt(OY + 146, [[[RES.last ? 'THE END' : 'TO THE DESK', toDesk, { main: true }]], [['AGAIN', () => startPage(W.pg)], ['MENU', () => toMenu()]]]); return; }
        if (tallV() && over === 'dead') { rowsAt(OY + 118, [[['TRY AGAIN', () => startPage(W.pg), { main: true }]], [['DESK', toDesk], ['MENU', () => toMenu()]]]); return; }
        if (over === 'won') { if (!RES.last) B(98, 138, 124, 'TO THE DESK', toDesk, { main: true, h: 15 }); else B(98, 138, 124, 'THE END', toDesk, { main: true, h: 15 }); B(98, 156, 60, 'AGAIN', () => startPage(W.pg)); B(162, 156, 60, 'MENU', () => toMenu()); return; }
        if (over === 'dead') { B(98, 112, 124, 'TRY AGAIN', () => startPage(W.pg), { main: true, h: 15 }); B(98, 130, 60, 'DESK', toDesk); B(162, 130, 60, 'MENU', () => toMenu()); return; }
        if (mode === 'menu') {
          const d = D(), run = UI.run, sel = d.sel;
          const pick = (k) => { const n = Math.min(PAGES.length, d.done + 1); d.sel = (d.sel + k + n) % n; UI.store(); UI.relayout(); }, fresh = () => { if (sure > t) { sure = 0; startPage(sel); } else { sure = t + 3; UI.relayout(); } };
          if (tallV()) {
            const how = ['HOW TO PLAY', () => open('help')];
            rowsAt(OY + 196, [[run ? ['CONTINUE PAGE ' + (run.pg + 1), () => startPage(run.pg, run), { main: true }] : ['PLAY PAGE ' + (sel + 1), () => startPage(sel), { main: true }]], [['< PAGE ' + (sel + 1) + ': ' + PAGES[sel].name + ' >', () => pick(1), { lr: pick, id: 'pagepick' }]], [['THE DESK', toDesk], ['SETTINGS', settings]], run ? [how, [sure > t ? 'SURE? SAVE GOES' : 'NEW: PAGE ' + (sel + 1), fresh, { id: 'newpage' }]] : [how]]);
            return;
          }
          if (run) B(96, 56, 128, 'CONTINUE PAGE ' + (run.pg + 1), () => startPage(run.pg, run), { main: true, h: 15 });
          else B(96, 56, 128, 'PLAY PAGE ' + (sel + 1), () => startPage(sel), { main: true, h: 15 });
          B(70, 75, 180, '< PAGE ' + (sel + 1) + ': ' + PAGES[sel].name + ' >', () => pick(1), { lr: pick, id: 'pagepick' });
          B(70, 91, 88, 'THE DESK', toDesk); B(162, 91, 88, 'SETTINGS', settings);
          if (run) B(162, 107, 88, sure > t ? 'SURE? SAVE GOES' : 'NEW: PAGE ' + (sel + 1), fresh, { id: 'newpage' });
          B(run ? 70 : 116, 107, 88, 'HOW TO PLAY', () => open('help'));
        }
        if (mode === 'desk') {
          ITEMS.forEach((it, i) => {
            const q = deskAt(i), d = D(), lvl = d[it.k] || 0, max = it.cost.length;
            let label, off = false;
            if (it.k === 'cape') { label = 'CHANGE'; off = Math.min(CAPES.length, 1 + d.done) < 2; }
            else if (it.k === 'broad' && d.broad) label = d.broad === 1 ? 'IN USE: ON' : 'IN USE: OFF';
            else if (lvl >= max) { label = 'OWNED'; off = true; }
            else label = 'BUY: ' + it.cost[lvl] + ' SEALS';
            B(q.x + 4, q.y + q.by, q.w - 8, label, () => buy(it), { off, id: 'buy' + i, h: q.bh });
          });
          const nx = Math.min(D().done, PAGES.length - 1), tl = tallV(), wb = IK.VW - 8, hb = (wb - 6) / 2; /* (K11-S) upright: big buttons under it all */
          const big = tl ? [4, 354, wb] : [96, 152, 128], bo = { main: true, h: tl ? 30 : 15 };
          if (UI.run) B(...big, 'CONTINUE PAGE ' + (UI.run.pg + 1), () => startPage(UI.run.pg, UI.run), bo); else B(...big, D().done >= PAGES.length ? 'PLAY PAGE ' + (nx + 1) + ' AGAIN' : 'NEXT: PAGE ' + (nx + 1), () => { D().sel = nx; startPage(nx); }, bo);
          if (tl) { B(4, 390, hb, 'MENU', () => toMenu(), { h: 28 }); B(10 + hb, 390, hb, 'SETTINGS', settings, { h: 28 }); }
          else { B(8, 154, 56, 'MENU', () => toMenu()); B(256, 154, 56, 'SETTINGS', settings); }
        }
      });

      /* ---------- one fixed step (the hub calls it 60 times a second, never while paused) ---------- */
      function update(dt) {
        UI.update(dt); t += dt; shake = Math.max(0, shake - dt * 2); deskMsgT -= dt;
        if (sure && t > sure) { sure = 0; UI.relayout(); }
        if (UI.inSettings) { /* the panel has the keys; the page waits */ }
        else if (over) { if (UI.pressed('back') && over === 'help') { UI.consume(); open(null); } }
        else if (mode === 'play') { play(dt); music(dt); }
        else if (mode === 'desk' && UI.pressed('back')) { UI.consume(); toMenu(); }
        if (W) stepFx(dt); else { FX = FX.filter((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.gr * dt; return (p.t -= dt) > 0; }); }
        UI.end();
      }

      /* ---------- drawing the page ---------- */
      let behind = null;
      function drawWorld() {
        const pg = PAGES[W.pg], cx = Math.round(cam.x), cy = Math.round(cam.y);
        const pageC = A.pagePic(W.pg, UI.o.paper, UI.o.ruled, pageDirty); pageDirty = false;
        A.flushInk();
        if (!behind) { let c; [behind, c] = mk(IK.VW, IK.VH); vgrad(c, 0, 0, IK.VW, IK.VH, ['#1a1016', '#2a1a16']); }
        b.drawImage(behind, 0, 0); // the desk, if any shows past the page
        b.drawImage(pageC, -cx, -cy);
        const ex = pg.exit[0] - cx, ey = pg.exit[1] - cy;
        blob(b, ex, ey + 8, 18 + bob(t, 2, 2), 22, 'rgba(255,210,90,0.5)', 0.7);
        A.ribbon(b, ex, -cy, ey + 8);
        b.drawImage(A.inkC, -cx, -cy);
        // living ink: flames on red, light in water, glints on gold
        for (const L of W.lines) {
          const p = L.p, dying = (L.c === 1 && L.age > INKS[1].life - 1.5) || (L.c === 2 && L.age > INKS[2].life - 2);
          for (let i = 0; i < p.length; i += 2) {
            const x = p[i] - cx, y = p[i + 1] - cy; if (x < -4 || y < -8 || x > IK.VW + 4 || y > IK.VH + 4) continue; const n = i >> 1;
            if (L.c === 1 && (n + Math.floor(t * 12)) % 5 === 0) { const h = 1 + ((n * 7 + Math.floor(t * 15)) % 3); R(b, x, y - L.w - h, 1, h, dying ? '#8a8070' : '#ffb03a'); P(b, x, y - L.w - h - 1, dying ? '#5a5048' : '#fff0a0'); }
            if (L.c === 2 && (n * 3 + Math.floor(t * 6)) % 11 === 0) P(b, x + Math.round(Math.sin(t * 3 + n)), y - ((t * 14 + n * 5) % 6), '#ffffff');
            if (L.c === 3 && (n * 5 + Math.floor(t * 4)) % 37 === 0) { P(b, x, y - L.w - 1, '#ffffff'); P(b, x - 1, y - L.w, '#fff2a8'); P(b, x + 1, y - L.w, '#fff2a8'); }
            if (dying && L.c === 2 && n % 4 === 0 && Math.floor(t * 6) % 2) P(b, x, y, '#efe4c6');
          }
        }
        for (const f of W.fires) { const x = f.x - cx, y = f.y - cy; R(b, x - 1, y - 2, 3, 2, '#ff4a2a'); P(b, x, y - 3 - anim(t + f.x, 14, 2), '#fff0a0'); P(b, x + (anim(t, 10, 2) ? 1 : -1), y - 4, '#ffb03a'); }
        for (const p of W.pots) if (!p.got) { const y = p.y - cy + bob(t + p.x, 3, 1); blob(b, p.x - cx, y, 8, 8, 'rgba(176,224,255,0.5)', 0.6); A.potPic(b, p.x - cx, y); }
        for (const s of W.seals) if (s.got !== 1) A.sealPic(b, s.x - cx, s.y - cy + bob(t + s.x, 2.5, 1), s.got === 2);
        for (const e of W.en) {
          const fl = e.dead > 0, x = e.x - cx, y = e.y - cy; if (x < -20 || x > IK.VW + 20 || y < -20 || y > IK.VH + 20) continue;
          if (fl && Math.floor(e.dead * 20) % 2) continue;
          if (e.kind === 'blot') A.blot(b, x + e.w / 2, y + e.h, e, fl); else if (e.kind === 'worm') A.worm(b, x + e.w / 2, y + e.h, e, fl); else A.wasp(b, x + e.w / 2, y + e.h / 2 + bob(t + e.ph, 9, 1), e, fl);
        }
        for (const q of W.drops) { const x = q.x - cx, y = q.y - cy; R(b, x - 1, y - 3, 1, 1, OL); R(b, x - 1, y - 2, 3, 3, OL); P(b, x, y - 2, '#2a2446'); R(b, x - 1, y - 1, 3, 1, '#2a2446'); P(b, x, y, '#2a2446'); P(b, x - 1, y - 1, '#6a62a0'); }
        for (const d of W.drips) if (d.t < 0.6) { const x = d.x - cx, y = -cy + 4 + Math.round((0.6 - d.t) * 6); R(b, x - 1, -cy + 2, 2, y + cy - 2, '#0c0a18'); disc(b, x, y, 1, '#2a2446'); }
        const K = W.k;
        if (!(W.done === -1)) {
          if (K.hurt > 0 && Math.floor(t * 16) % 2 && K.hurt < 0.9) { /* blink while safe */ }
          else A.knight(b, K.x + 3 - cx + (K.face < 0 ? 1 : 0), K.y + K.h - cy, K.face, K, K.hurt > 0.95);
          if (K.swim && Math.floor(t * 4) % 2) P(b, K.x + 3 - cx, K.y - 4 - cy - ((t * 10) % 5), '#ffffff');
        }
        for (const p of FX) { const a = p.t / p.m; if (a < 0.3 && Math.floor(t * 20) % 2) continue; R(b, p.x - cx, p.y - cy, p.sz, p.sz, p.col); }
        for (const r of RINGS) { const n = 16; for (let i = 0; i < n; i++) { const a = i / n * TAU; P(b, r.x - cx + Math.cos(a) * r.r, r.y - cy + Math.sin(a) * r.r, r.col); } }
        A.drawFlood(cx, cy);
        if (!low()) A.motes(cx, cy); b.drawImage(A.vignette(), 0, 0); // (hub: no dust motes on Graphics LOW)
        for (const w of WORDS) if (w.t > 0.25 || Math.floor(t * 16) % 2) text(b, w.s, w.x - cx, w.y - cy, w.col, { a: 'c' });
        if (!W.done && !over && !UI.inSettings) drawPen(cx, cy);
      }

      function drawPen(cx, cy) {
        const x = Math.round(pen.sx), y = Math.round(pen.sy), C = INKC[W.c], wx = x + cx, wy = y + cy;
        if (pen.anchor) { // STRAIGHT: a dotted preview of the ruler line
          const [ax, ay] = pen.anchor, d = Math.hypot(wx - ax, wy - ay), n = Math.floor(d / 3);
          for (let i = 0; i <= n; i++) { const qx = ax + (wx - ax) * i / Math.max(1, n), qy = ay + (wy - ay) * i / Math.max(1, n); P(b, qx - cx, qy - cy, i % 2 ? C[1] : C[2]); }
        }
        if (UI.down('erase')) { for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; P(b, x + Math.cos(a) * 6, y + Math.sin(a) * 6, i % 2 ? '#ffffff' : '#e8a0a8'); } return; }
        const style = UI.o.cursor;
        if (style === 'dot') { R(b, x - 1, y - 1, 3, 3, OL); P(b, x, y, C[2]); return; }
        if (style === 'cross') { for (const [dx, dy] of [[-3, 0], [-2, 0], [2, 0], [3, 0], [0, -3], [0, -2], [0, 2], [0, 3]]) P(b, x + dx, y + dy, C[2]); P(b, x, y, OL); return; }
        build(b, x, y, 0, 1, [[[[0, 0], [5, -6], [8, -4], [2, 1]], C[1]], [[[5, -6], [9, -10], [11, -8], [8, -4]], '#efe4c6'], [[[1, -1], [3, -2], [2, 0]], C[2], true], [[[6, -6], [9, -9], [10, -8], [7, -5]], '#ffffff', true]]);
        P(b, x, y, C[2]);
      }

      /* ---------- the HUD: every piece marked with UI.piece ---------- */
      function drawHud() {
        const H = UI.H, s = UI.hs(), sm = s.sm, k = s.k, th = sm ? 5 : 7, K = W.k;
        // the ink well: your life
        if (UI.on('well')) {
          const bw = Math.round(70 * k), bh = Math.round(7 * k), w = bw + 24, h = Math.max(bh + 12, 20), x = 2, y = 2, f = W.ink / W.max, low = W.ink < 25;
          panel(H, x, y, w, h, low && UI.blink(t));
          A.potPic(H, x + 9, y + Math.round(h / 2) - 1);
          const bx = x + 17, by = y + 3;
          R(H, bx, by, bw, bh, OL); R(H, bx + 1, by + 1, bw - 2, bh - 2, '#3a2a24'); const fw = Math.round((bw - 2) * clamp(f, 0, 1));
          R(H, bx + 1, by + 1, fw, bh - 2, low ? (UI.blink(t) ? '#d0302a' : '#5a0a0e') : '#2a2446'); R(H, bx + 1, by + 1, fw, 1, low ? '#ff9a7a' : '#6a62a0');
          if (fw > 2) P(H, bx + fw, by + 1 + ((Math.floor(t * 8)) % Math.max(1, bh - 2)), '#b0e0ff');
          for (let q = 25; q < W.max; q += 25) P(H, bx + Math.round((bw - 2) * q / W.max), by + bh - 2, '#8a7658');
          text(H, 'INK ' + Math.max(0, Math.ceil(W.ink)) + '/' + W.max, bx, by + bh + 2, low ? '#ff9a7a' : '#e8dcc0', { sh: null, sm: true });
          UI.piece('well', x, y, w, h);
        }
        // the ink picker
        inkHit = [];
        if (UI.on('inks')) {
          const sz = Math.round(11 * k), x = 2, y = UI.on('well') ? Math.max(24, Math.round(7 * k) + 16) : 2, w = 4 * (sz + 2) + 3 + 50, h = sz + 6;
          panel(H, x, y, w, h); inkHit = []; inkHit.panel = { x, y, w, h };
          for (let i = 0; i < 4; i++) {
            const sx = x + 3 + i * (sz + 2), sy = y + 3, lock = i >= W.prof.inks, on = i === W.c;
            inkHit.push({ x: sx, y: sy, s: sz, i });
            R(H, sx, sy, sz, sz, on ? GOLD : '#5a4a3a'); R(H, sx + 1, sy + 1, sz - 2, sz - 2, '#1a1210');
            if (lock) { R(H, sx + sz / 2 - 2, sy + sz / 2 - 1, 4, 3, '#6a6070'); P(H, sx + sz / 2 - 1, sy + sz / 2 - 2, '#6a6070'); }
            else { orb(H, sx + sz / 2, sy + sz / 2, Math.max(2, sz / 2 - 2.5), INKC[i]); }
            text(H, String(i + 1), sx + sz - 3, sy + sz - 4, on ? GOLD : '#a0a8d0', { sm: true });
          }
          text(H, INKS[W.c].name, x + 4 * (sz + 2) + 5, y + 3, INKC[W.c][W.c === 0 ? 2 : 2], { sm });
          text(H, INK_TAG[W.c], x + 4 * (sz + 2) + 5, y + 3 + th + 1, '#a0a8d0', { sh: null, sm: true, fit: 48 });
          UI.piece('inks', x, y, w, h);
        }
        // page progress: name, a ribbon track to the bookmark, the seals
        if (UI.on('page')) {
          const pg = PAGES[W.pg], tw0 = Math.round(80 * k), w = tw0 + 10, x = IK.VW - w - 2, y = 2, h = 26;
          panel(H, x, y, w, h);
          text(H, 'P' + (W.pg + 1) + ' ' + pg.name, x + 4, y + 3, '#e8dcc0', { sm: true, fit: w - 8 });
          const ty = y + 11, f = pageProgress(W);
          R(H, x + 4, ty + 2, tw0, 1, '#5a4a3a'); for (let i = 0; i <= tw0; i += 8) P(H, x + 4 + i, ty + 1, '#5a4a3a');
          R(H, x + 4, ty + 2, Math.round(tw0 * f), 1, CAPES[D().cape][1][1]);
          R(H, x + 4 + tw0 - 1, ty - 1, 3, 6, '#8a3aa8'); P(H, x + 4 + tw0, ty + 5, GOLD);
          const kx = x + 4 + Math.round(tw0 * f); R(H, kx - 1, ty, 3, 3, '#ffffff'); P(H, kx, ty + 1, CAPES[D().cape][1][1]);
          W.seals.forEach((sl, i) => { const sx = x + 6 + i * 8, sy = y + 20; disc(H, sx, sy, 2, sl.got === 1 ? WAX[1] : sl.got === 2 ? '#6a3a3a' : '#2a1a18'); if (sl.got === 1) P(H, sx - 1, sy - 1, WAX[2]); });
          text(H, Math.floor(W.t / 60) + ':' + String(Math.floor(W.t % 60)).padStart(2, '0'), x + w - 4, y + 17, '#a0a8d0', { a: 'r', sh: null, sm: true });
          UI.piece('page', x, y, w, h);
        }
        // the flood warning
        if (UI.on('flood') && UI.o.rise > 0) {
          const pg = PAGES[W.pg], gap = Math.round(W.fl - (K.y + K.h)), wait = pg.delay - W.t, danger = wait <= 0 && gap < 40;
          const s1 = wait > 0 ? 'THE INK STIRS IN ' + Math.ceil(wait) : danger ? 'INK RISING! ' + Math.max(0, gap) + ' BELOW' : 'INK ' + gap + ' BELOW';
          const w = tw(s1, 1, sm) + 18, h = th + 6, x = Math.round(IK.VW / 2 - w / 2), y = IK.VH - h - 2;
          panel(H, x, y, w, h, danger && UI.blink(t));
          for (let i = 0; i < 3; i++) R(H, x + 4 + i, y + 3 + i, 5 - i * 2, 1, danger ? '#ff9a7a' : '#8a7ad8');
          text(H, s1, x + 13, y + 3, danger ? (UI.blink(t) ? '#ff9a7a' : '#ffffff') : '#c8c0e8', { sh: null, sm });
          UI.piece('flood', x, y, w, h);
        }
        // what the line in hand costs
        if (UI.on('cost') && (W.pen || pen.anchor || UI.inSettings)) {
          let c = 0; if (W.pen) c = W.pen.cost; else if (!pen.anchor) c = 0; else if (pen.anchor) { const [ax, ay] = pen.anchor; c = Math.hypot(cam.x + pen.sx - ax, cam.y + pen.sy - ay) * INKS[W.c].cost * (W.prof.fine ? 0.75 : 1) * UI.o.drain; }
          const s1 = '-' + Math.round(c), w = tw(s1, 1, true) + 6, x = clamp(Math.round(pen.sx + 8), 0, IK.VW - w), y = clamp(Math.round(pen.sy + 6), 0, IK.VH - 9);
          panel(H, x, y, w, 9); text(H, s1, x + 3, y + 2, c > W.ink - 1 ? '#ff9a7a' : INKC[W.c][2], { sh: null, sm: true });
          UI.piece('cost', x, y, w, 9);
        }
      }

      /* ---------- title and desk: a candle-lit writing desk with the open book ---------- */
      function drawTitle() {
        if (!A.deskBg) A.buildDesk();
        b.drawImage(A.deskBg, 0, 0); A.candle(30, 88);
        // on the right-hand page: a little knight running along a line that draws itself, with a blot and a wasp
        const T = t % 7, kx = 172 + T * 20, ly = 158;
        const lineTo = Math.min(296, 178 + T * 26);
        for (let x = 172; x < lineTo; x++) { const y = ly + Math.round(Math.sin(x * 0.05) * 3); P(b, x, y - 1, '#6a62a0'); P(b, x, y, '#2a2446'); P(b, x, y + 1, '#0c0a18'); }
        if (T < 4.7) { const qx = lineTo, qy = ly + Math.round(Math.sin(qx * 0.05) * 3); build(b, qx, qy, 0, 1, [[[[0, 0], [5, -6], [8, -4], [2, 1]], '#2a2446'], [[[5, -6], [9, -10], [11, -8], [8, -4]], '#efe4c6']]); }
        if (kx < 290) { const fk = { gr: true, swim: false, vx: 60, run: T * 60 }; A.knight(b, kx, ly + Math.round(Math.sin(kx * 0.05) * 3) - 2, 1, fk, false); }
        A.blot(b, 70 + Math.sin(t * 0.5) * 30, 160, { ph: 1 }, false);
        A.wasp(b, 120 + Math.sin(t * 0.8) * 16, 140 + Math.sin(t * 1.7) * 5, { dir: Math.cos(t * 0.8) > 0 ? 1 : -1, mad: 0 }, false);
        for (let i = 0; i < 3; i++) { const fx = 280 - ((t * 9 + i * 40) % 120), fy = 120 - ((t * 7 + i * 50) % 120); P(b, fx, fy, 'rgba(255,220,150,0.6)'); } // dust in the candlelight
        R(b, 0, 0, IK.VW, 54, 'rgba(10,6,12,0.25)');
        bigText(b, GAME.title, IK.VW / 2, 12, 3, INK_ROWS, INK_SH);
        for (let i = 0; i < 4; i++) { const dx = 82 + i * 51, dl = (Math.floor(t * 1.5 + i * 1.7) % 5); if (dl < 3) R(b, dx, 38 + dl * 2, 1, 2, '#6450b8'); } // the title drips
        text(b, GAME.tag, IK.VW / 2, 44, '#f0d8a8', { a: 'c', sm: UI.msm() });
        const d = D(), found = d.found.reduce((s, v) => s + ((v & 1) + ((v >> 1) & 1) + ((v >> 2) & 1)), 0);
        text(b, 'PAGES DONE ' + d.done + '/' + PAGES.length + '  SEALS ' + d.seals + '  FOUND ' + found + '/18', OX < 0 ? 160 : 96, 171, '#5a4a3a', { a: 'c', sh: null, sm: true });
        text(b, UI.run ? 'SAVED: PAGE ' + (UI.run.pg + 1) : d.deaths ? 'INK SPILT ' + d.deaths + ' TIMES' : 'A STORY IN INK', OX < 0 ? 160 : 232, OX < 0 ? 186 : 171, UI.run ? '#7a3a6a' : '#5a4a3a', { a: 'c', sh: null, sm: true });
      }

      function deskStatic(c) {
        const d = D();
        ITEMS.forEach((it, i) => {
          const q0 = deskAt(i), tl = q0.tl, bx = q0.x, y = q0.y, x = bx + q0.w / 2 - 37, lvl = d[it.k] || 0; panel(c, bx, y, q0.w, q0.h, i < 3 && lvl > 0);
          R(c, bx + 2, y + 2, q0.w - 4, 34, 'rgba(60,40,30,0.5)'); blob(c, x + 37, y + 19, 22, 14, 'rgba(255,200,110,0.18)', 0.8);
          A.itemIcon(c, it.k, x + 37, y + 18, lvl);
          text(c, it.name, x + 37, y + 40, '#ffffff', { a: 'c', fit: 70 });
          it.d.forEach((l, j) => text(c, l, x + 37, y + 50 + j * (tl ? 10 : 7), '#c8c0b0', { a: 'c', sh: null, sm: !tl, fit: q0.w - 4 }));
          if (it.cost.length > 1) for (let q = 0; q < it.cost.length; q++) R(c, x + 30 + q * 8, y + (tl ? 82 : 66), 6, 3, q < lvl ? GOLD : '#3a2a24');
          if (it.k === 'cape') text(c, CAPES[d.cape][0], x + 37, y + (tl ? 80 : 64), CAPES[d.cape][1][2], { a: 'c', sh: null, sm: true });
        });
        // the ink shelf: what each ink does, and when you get it
        const tl = tallV(); panel(c, tl ? 4 : 6, tl ? 270 : 112, tl ? IK.VW - 8 : 308, tl ? 72 : 36);
        text(c, 'INKS', 12, tl ? 274 : 116, GOLD, { sm: true });
        for (let i = 0; i < 4; i++) {
          const x = tl ? 12 + (i % 2) * 114 : 16 + i * 75, yo = tl ? 159 + (i >> 1) * 29 : 0, open = i < Math.min(4, 1 + d.done); /* (yo: how far down from the wide place) */
          orb(c, x + 6, yo + 132, 5, open ? INKC[i] : ['#2a2220', '#3a3230', '#5a5048']);
          text(c, INKS[i].name, x + 15, yo + 124, open ? INKC[i][2] : '#6a6070', { sm: true });
          text(c, open ? INK_TAG[i] : 'AFTER PAGE ' + i, x + 15, yo + 131, open ? '#c8c0b0' : '#6a6070', { sh: null, sm: true, fit: tl ? 96 : 58 });
          text(c, open ? '1 PX: ' + INKS[i].cost.toFixed(1) : '', x + 15, yo + 138, '#8a8070', { sh: null, sm: true });
        }
      }
      let deskC = null, deskKey = '';
      function drawDesk() {
        if (!A.deskBg) A.buildDesk();
        const tl = tallV();
        if (!tl) { b.drawImage(A.deskBg, 0, 0); A.candle(30, 88); R(b, 0, 0, IK.VW, IK.VH, 'rgba(10,6,12,0.45)'); }
        const key = IK.VW + 'x' + IK.VH + JSON.stringify(D()); if (key !== deskKey || !deskC) { deskKey = key; let c; [deskC, c] = mk(IK.VW, IK.VH); if (tl) vgrad(c, 0, 0, IK.VW, IK.VH, ['#0c0810', '#1a1014', '#2a1a16', '#3a2418']); deskStatic(c); }
        b.drawImage(deskC, 0, 0);
        text(b, 'THE WRITING DESK', tl ? 8 : IK.VW / 2, tl ? 8 : 6, GOLD, { a: tl ? undefined : 'c' });
        const sx = tl ? IK.VW - 42 : 268; A.sealPic(b, sx, tl ? 12 : 10, false); text(b, 'X ' + D().seals, sx + 8, tl ? 9 : 7, '#ffffff');
        if (deskMsgT > 0) text(b, deskMsg, IK.VW / 2, tl ? 345 : 142, '#ffffff', { a: 'c', sm: true });
      }
      function drawOverlay(title, x, y, w, h, col) { R(b, -OX, -OY, Math.max(IK.VW, RVW), Math.max(IK.VH, RVH), 'rgba(10,6,12,0.6)'); panel(b, x, y, w, h); text(b, title, IK.VW / 2, y + 6, col || GOLD, { a: 'c' }); }
      function drawWon() {
        drawOverlay(RES.last ? 'THE BOOK IS WRITTEN!' : 'PAGE ' + (W.pg + 1) + ' DONE!', 70, 22, 180, OY ? 118 : 152);
        const L = (y, a, v, col) => { text(b, a, 84, y, '#c8c0b0', { sh: null }); text(b, v, 236, y, col || '#ffffff', { a: 'r', sh: null }); };
        L(36, 'TIME', Math.floor(RES.t / 60) + ':' + String(Math.floor(RES.t % 60)).padStart(2, '0') + (D().best[W.pg] === Math.round(RES.t * 10) / 10 ? ' BEST' : ''));
        L(46, 'INK DRAWN', String(Math.round(RES.used)));
        L(56, 'LOWEST INK', String(Math.max(0, Math.floor(RES.low))), RES.low < 4 ? '#ff9a7a' : '#ffffff');
        L(66, 'SEALS FOUND', W.seals.filter((s) => s.got === 1).length + '/3 (+' + RES.newSeals + ')', GOLD);
        L(76, 'INK LEFT BONUS', RES.first ? '+' + RES.bonus + ' SEALS' : 'FIRST TIME ONLY', RES.first ? GOLD : '#8a8070');
        W.seals.forEach((s, i) => A.sealPic(b, 140 + i * 14, 92, s.got !== 1));
        let y = 106;
        if (RES.low < 4) { text(b, 'BY ONE DROP OF INK!', IK.VW / 2, y, Math.floor(t * 4) % 2 ? '#ff9a7a' : '#ffffff', { a: 'c' }); y += 10; }
        if (RES.newInk > 0) { orb(b, 104, y + 3, 3, INKC[RES.newInk]); text(b, 'NEW INK: ' + INKS[RES.newInk].name, 112, y, INKC[RES.newInk][2]); y += 10; }
        else if (RES.cape > 0 && y < 126) { text(b, 'NEW CAPE: ' + CAPES[RES.cape][0], IK.VW / 2, y, CAPES[RES.cape][1][2], { a: 'c' }); y += 10; }
      }
      function drawDead() {
        drawOverlay(W.why === 'RAN DRY' ? 'YOU RAN DRY' : W.why === 'FELL OFF THE PAGE' ? 'OFF THE PAGE' : 'SWALLOWED BY INK', 76, 40, 168, OY ? 72 : 108, '#ff9a7a');
        const hint = W.why === 'FELL OFF THE PAGE' ? ['A LINE UNDER YOUR FEET IS CHEAPER', 'THAN A FALL. DRAW THE BRIDGE', 'BEFORE YOU RUN AT THE GAP'] : W.why === 'SWALLOWED BY INK' && W.prof.inks < 3 ? ['THE INK RISES ALL THE TIME.', 'SPEND LESS TIME STILL. RAMPS', 'UP ARE WORTH THEIR INK'] : W.why === 'RAN DRY' ? ['HITS SPILL INK. POTS AND SQUASHED', 'BLOTS GIVE IT BACK. RUB OUT OLD', 'LINES FOR HALF THEIR INK'] : ['THE INK RISES ALL THE TIME.', 'SPEND LESS TIME STILL. A BLUE', 'LINE IS THE FASTEST WAY UP'];
        hint.forEach((l, i) => text(b, l, IK.VW / 2, 58 + i * 9, '#c8c0b0', { a: 'c', sh: null, sm: true }));
        text(b, 'PAGE ' + (W.pg + 1) + ': ' + Math.round(pageProgress(W) * 100) + '% OF THE WAY', IK.VW / 2, 92, '#ffffff', { a: 'c', sm: true });
      }


      function render() {
        A.live(t, W, D().cape, b);
        const k = UI.shakeK() * shake * 4, sx = Math.round((rand() - 0.5) * k), sy = Math.round((rand() - 0.5) * k);
        if (mode === 'menu' && OY) { R(b, 0, 0, IK.VW, OY + 1, '#0c0810'); R(b, 0, OY + 179, IK.VW, IK.VH, '#3a2418'); boxed(drawTitle); } // (K11-O: the desk's own colours above and below)
        else if (mode === 'menu') drawTitle();
        else if (mode === 'desk') drawDesk();
        else { b.save(); b.translate(sx, sy); drawWorld(); b.restore(); UI.hudBegin(); drawHud(); UI.hudEnd(b); }
        if (!UI.inSettings) {
          if (over === 'won') boxed(drawWon);
          if (over === 'dead') boxed(drawDead);
          if (over === 'help' && tallV()) { const q = helpTall(); R(b, 0, 0, IK.VW, IK.VH, 'rgba(10,6,12,0.6)'); panel(b, 6, q.y0, IK.VW - 12, q.h); text(b, 'HOW TO PLAY', IK.VW / 2, q.y0 + 8, GOLD, { a: 'c' }); for (const [l, y, i] of q.out) text(b, l, IK.VW / 2, q.y0 + 26 + y, i % 2 ? '#e8dcc0' : '#ffffff', { a: 'c', sh: null }); }
          else if (over === 'help') { drawOverlay('HOW TO PLAY', 26, 14, 268, 160); helpList().forEach((l0, i) => { const l = helpLine(l0, i); text(b, l, IK.VW / 2, 30 + i * 14, i % 2 ? '#e8dcc0' : '#ffffff', { a: 'c', sh: null, fit: 258, sm: UI.msm() }); }); }
        }
        UI.draw(b, t);
        const g = ctx.g; g.imageSmoothingEnabled = false; g.fillStyle = '#000'; g.fillRect(0, 0, ctx.width, ctx.height); g.drawImage(buf, 0, 0, ctx.width, ctx.height);
      }
      const keepRun = () => { if (mode === 'play' && W && !W.done && !over) UI.saveRun(W); }; // a page left half done is there to CONTINUE

      UI.relayout();
      return {
        update, render,
        padSpots: () => UI.spots(),
        // in a page (not over its end card or settings): the hub's Pause then has "Back to the Ink Knight menu", and the controller plays
        inMatch: () => mode === 'play' && !over && !UI.inSettings,
        back: () => toMenu(true),
        pauseItems: () => (UI.inSettings ? [] : mode === 'play' && W && !W.done && !over
          ? [{ label: 'GAME SETTINGS', fn: settings }, { label: 'RESTART PAGE', fn: () => startPage(W.pg) }, { label: 'SAVE + QUIT', fn: () => toMenu(true) }]
          : [{ label: 'GAME SETTINGS', fn: settings }]),
        dev: () => {
          const live = () => mode === 'play' && W && !W.done && !over;
          return [
            { label: 'Fill the ink well', keep: true, info: 'In a page.', fn: () => (live() ? (W.ink = W.max, 'Ink ' + W.max) : 'Start a page first.') },
            { label: 'Finish this page', info: 'In a page.', fn: () => { if (!live()) return 'Start a page first.'; W.done = 1; pageWon(); return 'Page done'; } },
            { label: '+10 wax seals', keep: true, info: 'For the writing desk.', fn: () => { D().seals += 10; UI.store(); UI.relayout(); return D().seals + ' seals'; } },
            { label: 'Open every page and ink', keep: true, info: 'On the menu.', fn: () => { D().done = PAGES.length; UI.store(); UI.relayout(); return 'All ' + PAGES.length + ' pages open'; } },
          ];
        },
        debug: () => ({ mode, over, W, RES, UI, cam, pen, t, FX }),
        // Keep the ink already drawn. Discard any pending straight line and start the next stroke afresh.
        touchCancel(code) { if (!code || code === '@draw') { pen.anchor = null; if (W) W.pen = null; } },
        onPause() { keepRun(); },
        onResume() { noDraw = true; },
        onResize() { // (K11-O) the host changed the picture's shape
          const w = Math.round(ctx.width / Z), h = Math.round(ctx.height / Z); if (w === IK.VW && h === IK.VH) return;
          IK.VW = w; IK.VH = h; buf.width = w; buf.height = h; b.imageSmoothingEnabled = false; behind = null; if (W && mode === 'play') camTo(true); UI.relayout();
        },
        // (K11-O) upright: a page and the title 240 pixels wide (bigger). (K11-S) the desk and How to play too; a bit wider on a short phone, so the desk's 424 rows fit
        tallNow: () => (mode === 'desk' || over === 'help' ? Math.max(720, Math.ceil(424 / Math.max(1, (+globalThis.innerHeight - 150) / +globalThis.innerWidth || 1.78)) * Z) : 720),
        destroy() { keepRun(); if (IK.out === ctx.audio) IK.out = null; IK.VW = 320; IK.VH = 180; },
      };
    },
  });
})();
