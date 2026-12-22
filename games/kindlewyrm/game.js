/* Kindlewyrm - the screen: menu, the 30 beacon levels, the climb, the results. Rules: sim.js. Numbers: data.js. Drawings: art.js. */
(function () {
  'use strict';
  const KW = window.KW, A = KW.art, B = KW.BOARD, ID = 'kindlewyrm', HY = 420; // HY: where the head is on the board
  let W = 1066, H = 600, OX = 353; // (K11-U: taller than wide when a phone is held upright; OX: where the board starts)
  const slimW = (h, min) => Math.max(min, Math.round(h / Math.max(1, (+globalThis.innerHeight - 150) / +globalThis.innerWidth || 1.78))); // (how wide to draw so a page h high fits)
  const { cl, mix, rr, poly, ell, vg, txt, SER } = A;
  const kl = (a, short) => KP.input.label(a, ID, short), kf = (s) => KP.input.fill(s, ID);
  const GOLD = '#ffd76a', PALE = '#e6f5ff', SOFT = '#a9d4ec', INK = '#4a1712';
  const MODES = { climb: 'Climb', daily: 'Daily Pass', level: 'Beacons' };
  const today = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
  let rematch = null; // Restart in the pause menu starts the same thing again
  KP.on('game:exit', () => { rematch = null; });

  KP.registerGame({
    id: ID, name: 'Kindlewyrm', kind: 'mini',
    description: 'Steer a dragon made of lanterns up a frozen pass. Gather embers, spend them on ice, light the beacons.',
    howTo: {
      goal: 'Climb as far as you can and melt as much ice as you can before your lanterns run out.',
      steps: [
        'The wyrm climbs by itself. You steer left and right, as fast as your hand can.',
        'Embers add lanterns to your tail. The flag beside your head shows how many you have.',
        'Every bump into ice costs one lantern, melts one layer and scores one point. The number on a block is how many layers are left.',
        'Heat spreads: every third bump also melts a layer off the ice on both sides, for free.',
        'A gate is a full row of ice. There is always a block you can pay for when it comes into view.',
        'Every 10th row has a beacon. Pass close to light it, and you can start later climbs from there.',
        'The mountain has eight areas, each with its own look and its own weather: wind, mist, frost moths and more. The first is calm.',
        'Bump into ice with no lanterns left and the run ends.',
      ],
      controls: [
        'Hold {press} and the head follows the pointer, or steer with {left+right}.',
        '{charm*} or {cancel}: use your charm. You can carry two.',
        'In the menus: {up+down+left+right} and {charm}, or {press}.',
      ],
      tips: [
        'You can slide sideways off a block while you are bumping it.',
        'Behind one of the dearer blocks of every gate is a lane of embers, fenced off by icicles.',
        'Steam Bell drifts through ice. Flare doubles embers. Cinder Seed halves every block in the next row.',
        'Moth Lure brings embers to you. Snow Hourglass slows the climb. Iron Horns melt three layers a bump. Wildfire spreads heat with every bump.',
        'Thaw Drum clears your column in the next two rows. A Spare Wick uses itself: it lights you again when you burn out.',
        'Daily Pass is the same mountain all day long.',
      ],
    },
    width: W, height: H, hideHostTitle: true, subtitleBottom: '13%',
    icon: { rows: ['..R...R..', '..YRRRY..', '.RYYYYYR.', '.YKYYYKY.', '.RYYYYYR.', '..RYRYR..', '...RRR...', '....Y....'], palette: { R: '#e8432a', Y: '#ffb23a', K: '#3a0d12' } },
    achievements: [
      { id: 'beacon', name: 'First Light', desc: 'Light a beacon on the Climb.' },
      { id: 'melt-100', name: 'Thaw', desc: 'Melt 100 in one run.' },
      { id: 'melt-500', name: 'Spring Comes Early', desc: 'Melt 500 in one run.' },
      { id: 'long', name: 'Festival Dragon', desc: 'Grow to 60 lanterns.', goal: 60 },
      { id: 'exact', name: 'Last Lantern', desc: 'Open a gate with your very last lantern.', secret: true },
      { id: 'charms', name: 'Charmed', desc: 'Use three kinds of charm in one run.' },
      { id: 'nine', name: 'The Whole Pouch', desc: 'Use every kind of charm.', goal: 9 },
      { id: 'areas', name: 'Seasoned Traveller', desc: 'Reach the Warm Springs in a climb.' },
      { id: 'stars', name: 'Among the Stars', desc: 'Reach the Star Summit in a climb.', secret: true },
      { id: 'wick', name: 'Not Today', desc: 'Be lit again by a Spare Wick.' },
      { id: 'daily', name: 'Regular Climber', desc: 'Finish a Daily Pass.' },
      { id: 'summit', name: 'Summit', desc: 'Light all 30 beacons in Beacons.', goal: 30 },
      { id: 'flames', name: 'Every Flame', desc: 'Win all 90 flames in Beacons.', goal: 90 },
    ],
    uses: ['up', 'down', 'left', 'right', 'pause'],
    pad: { 2: 'charm', 3: 'charm' },
    actions: [
      { id: 'charm', label: 'Use a charm / choose', keys: ['Space', 'Enter'] },
      { id: 'press', label: 'Steer (hold) / press a button', keys: ['Mouse0', null] },
      { id: 'again', label: 'Climb again (results)', keys: ['KeyR', null] },
      { id: 'cancel', label: 'Use a charm / go back (menus)', keys: ['Mouse2', 'Backspace'] },
    ],
    progress(save) { const P = KW.makeProgress({ get: save.get.bind(save), set() {} }); return P.best() || P.total() ? 'Best climb ' + P.best() + ' · ' + P.total() + ' of 90 flames' : 'New game'; },

    create(ctx) {
      const inp = ctx.input, P = KW.makeProgress(ctx.save), tone = (f, d, type, v, o) => ctx.audio.tone(Object.assign({ freq: f, dur: d || 0.08, type: type || 'triangle', vol: v || 0.06 }, o));
      let mode = 'menu', t = 0, at = 0, btns = [], S = null, run = null, res = null, from = Math.min(P.beacons(), ctx.save.get('from', 0) | 0), lvl = Math.min(KW.LEVELS, P.cleared() + 1);
      const tl = () => H > W; let ry = 0; // (ry: upright, how far down the result card is)
      let path = [], px = 0, py = 0, parts = [], pops = [], hot = new Map(), hold = 0, endT = 0, steer = '', mx = -1, shake = 0, kinds = new Set(), saved = false, back2 = null, g = null, sign = null, flash = 0, oldArea = -1, fade = 0;
      const area = () => KW.AREAS[S ? S.area : KW.areaAt(from * KW.BEACON.every + 1)];

      /* ---------- runs ---------- */
      function begin(o) { // { mode, from } or { mode: 'level', level }
        rematch = o; run = Object.assign({ day: today() }, o);
        const seed = o.mode === 'daily' ? KW.dateSeed(run.day) : (Date.now() ^ (Math.random() * 1e9)) >>> 0;
        S = KW.makeRun(o.mode === 'level' ? { level: o.level } : { seed, from: o.mode === 'climb' ? o.from | 0 : 0 });
        mode = 'play'; path = trail(S); px = S.x; py = S.y; parts = []; pops = []; hot = new Map(); hold = 0.9; endT = 0; kinds = new Set(); saved = false; res = null; shake = 0; sign = null; flash = 0; fade = 0; oldArea = S.area; steer = ''; mx = inp.mouse.x; // (it goes straight on until you steer)
        ctx.audio.play('open');
        if (o.mode === 'climb' && !P.best()) ctx.say('Gather embers, then spend them on ice. ' + (KP.touch && KP.touch.active && KP.touch.active() ? 'Hold and drag to steer.' : kf('Steer with {left+right}, or hold {press} and drag.')), { speaker: 'Old Lamplighter' });
      }
      const trail = (s) => Array.from({ length: 300 }, (_, i) => ({ x: s.x, y: s.y - i * 3 }));
      const follow = (p, s) => { if (Math.hypot(s.x - p[0].x, s.y - p[0].y) > 1.5) { p.unshift({ x: s.x, y: s.y }); if (p.length > 420) p.length = 420; } };
      function write() { // put the run in the save, once
        if (!S || saved) return null; saved = true; const out = P.finish(S, run.mode, run.day), st = KP.store.gameStats(ID);
        if (run.mode !== 'level' && S.score > (st.best || 0)) st.best = S.score;
        if (S.over && S.over.won) st.wins++; else if (S.over) st.losses++;
        KP.store.saveSoon(); if (KP.achievements.checkHub) KP.achievements.checkHub();
        ctx.progress('long', S.longest); ctx.progress('melt-100', S.score); ctx.progress('melt-500', S.score); if (S.score >= 100) ctx.achieve('melt-100'); if (S.score >= 500) ctx.achieve('melt-500');
        if (run.mode === 'daily' && S.over) ctx.achieve('daily'); ctx.progress('summit', P.cleared()); ctx.progress('flames', P.total());
        return out;
      }
      function finish() {
        res = write() || { best: false, flames: 0, fresh: 0 }; mode = 'result'; at = 0;
        const won = S.over && S.over.won; ctx.audio.play(won || res.best ? 'win' : 'lose', { caption: false });
      }
      function leave() { if (mode === 'play') write(); S = null; }
      function go(m) { leave(); if (m !== 'result') rematch = null; mode = m; at = m === 'levels' ? lvl - 1 : 0; from = Math.min(from, P.beacons()); }

      function events() {
        for (const e of S.events) {
          const dust = (n, x, y, cols, v) => { if (ctx.quality === 'low') n = Math.ceil(n / 2); for (let i = 0; i < n && parts.length < 260; i++) parts.push({ x, y, vx: (Math.random() - 0.5) * v, vy: (Math.random() - 0.4) * v, a: 0.4 + Math.random() * 0.4, c: cols[i % cols.length], r: 1.4 + Math.random() * 2 }); };
          const ink = (r) => KW.ICE_KINDS[Math.max(0, KW.iceKind(Math.max(1, r)))][1];
          if (e.type === 'bump') { tone(300 + Math.min(40, S.streak) * 14, 0.05, 'triangle', 0.07); dust(4, e.x, e.y, ['#ffb840', ink(e.row.c[e.c]), '#fff6c4'], 190); hot.set(e.row.n * 5 + e.c, 1); shake = Math.max(shake, 1); }
          if (e.type === 'heat') { hot.set(e.row.n * 5 + e.c, 1); dust(2, KW.mid(e.c), e.row.y, ['#ff9a30'], 90); }
          if (e.type === 'clear') { tone(720, 0.12, 'sine', 0.08, { slide: 500 }); ctx.audio.noise({ dur: 0.12, vol: 0.08, filter: 3800 }); dust(18, KW.mid(e.c), e.row.y + 30, ['#dff5ff', '#9fd8f2', '#ffffff'], 300); shake = 4; if (e.last && e.gate) ctx.achieve('exact'); }
          if (e.type === 'ember') { tone(660 + Math.min(12, e.n) * 30, 0.09, 'sine', 0.07); dust(5, e.x, e.y, ['#ffa126', '#fff0a8'], 110); pops.push({ x: e.x, y: e.y, s: '+' + e.n, t: 0 }); }
          if (e.type === 'charm') { tone(880, 0.12, 'triangle', 0.07); tone(1175, 0.16, 'triangle', 0.07, { delay: 0.08 }); pops.push({ x: e.x, y: e.y, s: KW.CHARMS[e.k].name, t: 0 }); }
          if (e.type === 'use') { kinds.add(e.k); ctx.progress('charms', kinds.size); if (kinds.size >= 3) ctx.achieve('charms'); { const had = ctx.save.get('kinds', []), all = (Array.isArray(had) ? had : []).filter((k) => KW.CHARMS[k]); if (!all.includes(e.k)) { all.push(e.k); ctx.save.set('kinds', all); } ctx.progress('nine', new Set(all).size); } if (e.k === 'wick') { ctx.achieve('wick'); shake = 6; dust(30, S.x, S.y, ['#ffa126', '#ffd76a', '#fff6c4'], 260); } tone(520, 0.25, 'sawtooth', 0.05, { slide: 700, filter: 2400 }); ctx.say('[' + KW.CHARMS[e.k].name + ']', { kind: 'sound', duration: 1200 }); }
          if (e.type === 'cinder') { for (let i = 0; i < B.cols; i++) { hot.set(e.row.n * 5 + i, 1); dust(6, KW.mid(i), e.row.y + 20, ['#ff9a30', '#ffd76a', '#7a1d1a'], 220); } shake = 6; }
          if (e.type === 'drum') { for (let i = 0; i < 4; i++) ctx.audio.noise({ dur: 0.18, vol: 0.12, filter: 260, delay: i * 0.12 }); shake = 8; parts.push({ ring: 1, x: e.x, y: e.y, vx: 0, vy: 0, a: 0.6, c: '#ffe7a6', r: 1 }); }
          if (e.type === 'steal') { tone(900, 0.2, 'sine', 0.06, { slide: -520 }); dust(8, e.x, e.y, ['#eaf6ff', '#8fb8d8'], 160); pops.push({ x: e.x, y: e.y, s: e.n ? '−' + e.n : 'Shooed!', t: 0 }); }
          if (e.type === 'area') { const a = KW.AREAS[e.i]; sign = { a, t: 0 }; fade = 1; [392, 523, 659].forEach((f, i) => tone(f, 0.35, 'sine', 0.06, { delay: i * 0.12 })); if (run.mode !== 'level') { if (a.id === 'springs') ctx.achieve('areas'); if (a.id === 'stars') ctx.achieve('stars'); } }
          if (e.type === 'nothing') tone(150, 0.1, 'square', 0.04);
          if (e.type === 'beacon') { for (let i = 0; i < 4; i++) tone([523, 659, 784, 1047][i], 0.22, 'triangle', 0.08, { delay: i * 0.08 }); dust(26, e.x, e.y + 20, ['#ffa126', '#ffd76a', '#fff6c4'], 260); pops.push({ x: e.x, y: e.y + 50, s: 'Beacon ' + e.n + ' lit', t: -0.6 }); if (!S.level) { ctx.achieve('beacon'); if (run.mode === 'climb') P.keep(S); } ctx.say('[Beacon lit]', { kind: 'sound', duration: 1500 }); }
          if (e.type === 'dead') { ctx.audio.noise({ dur: 0.5, vol: 0.14, filter: 900 }); tone(220, 0.6, 'sawtooth', 0.06, { slide: -160, filter: 900 }); dust(46, e.x, e.y, ['#ff6a3a', '#ffa126', '#5a2630', '#9fb4c8'], 320); shake = 8; }
        }
        S.events.length = 0;
      }
      function updPlay(dt) {
        const mo = inp.mouse, dir = inp.axis('left', 'right');
        if (dir) steer = 'keys'; if (Math.abs(mo.x - mx) > 1.5) { steer = 'mouse'; mx = mo.x; }
        for (const [k, v] of hot) { if (v - dt * 2.5 <= 0) hot.delete(k); else hot.set(k, v - dt * 2.5); }
        for (const p of parts) { p.a -= dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.ring) p.r += dt * 620; else p.vy -= 260 * dt; } if (sign && (sign.t += dt) > 2.8) sign = null; fade = Math.max(0, fade - dt); flash = Math.max(0, flash - dt * 3); parts = parts.filter((p) => p.a > 0);
        for (const p of pops) p.t += dt; pops = pops.filter((p) => p.t < 0.9); shake = Math.max(0, shake - dt * 26);
        px = S.x; py = S.y;
        if (hold > 0) { hold -= dt; return; }
        if (S.over) { endT += dt; if (endT > 1.15) finish(); return; }
        const pad = !!(KP.PAD && KP.PAD.state && KP.PAD.state.used), held = inp.isDown('press'), was = S.area, h = KW.steer({ dir, held, pad, moved: steer === 'mouse' && mx >= 0, x: cl(mo.x - OX, 0, B.w) }); // (the pointer steers only while its button is held; a controller's cursor always does)
        if (area().id === 'storm' && !ctx.reduceMotion && Math.random() < dt * 0.22) { flash = 0.5; ctx.audio.noise({ dur: 0.7, vol: 0.05, filter: 240, delay: 0.3 }); }
        S.step(dt, { dir: h.dir, x: h.x, charm: inp.wasPressed('charm') || inp.wasPressed('cancel') || (pad && inp.wasPressed('press')) }); if (S.area !== was) oldArea = was;
        follow(path, S); events();
      }

      /* ---------- buttons ---------- */
      function layoutTall() { // (K11-U) held upright: wide buttons under each other
        const x = 30, w = W - 60, o = Math.max(0, Math.round((H - 850) / 2)), n = P.beacons();
        if (mode === 'menu') {
          const d = P.daily(today());
          button('Climb', x, o + 566, n ? w - 148 : w, 72, () => { ctx.save.set('from', from); begin({ mode: 'climb', from }); }, { big: 1, note: n ? (from ? 'beacon ' + from + ' · ' : '') + KW.AREAS[KW.areaAt(from * KW.BEACON.every + 1)].name : 'as far as you can' });
          if (n) { button('◀', x + w - 138, o + 566, 64, 72, () => { from = (from + n) % (n + 1); tone(480, 0.05); }, { name: 'Start lower' }); button('▶', x + w - 64, o + 566, 64, 72, () => { from = (from + 1) % (n + 1); tone(520, 0.05); }, { name: 'Start higher' }); }
          button('Daily Pass', x, o + 652, w, 72, () => begin({ mode: 'daily' }), { big: 1, note: d ? 'today’s best ' + d : 'same mountain all day' });
          button('Beacons', x, o + 738, w, 72, () => go('levels'), { big: 1, note: P.total() + ' of 90 flames' });
        }
        if (mode === 'levels') { // (a tap picks a beacon and shows its goals; the wide button starts it)
          const cw = (W - 24) / 5, ch = Math.min(88, (H - 330) / 6);
          for (let i = 1; i <= KW.LEVELS; i++) button(String(i), 12 + ((i - 1) % 5) * cw + 4, 80 + Math.floor((i - 1) / 5) * ch, cw - 8, ch - 8, () => { lvl = i; at = i - 1; if (!P.open(i)) tone(150, 0.1, 'square', 0.04); }, { level: i, off: !P.open(i) });
          button('Back', 16, H - 78, 130, 62, () => go('menu')); if (P.open(lvl)) button('Climb to beacon ' + lvl, 156, H - 78, W - 172, 62, () => begin({ mode: 'level', level: lvl }), { big: 1 });
        }
        if (mode === 'result') {
          const again = rematch || run, won = S && S.over && S.over.won, y = ry + 606, bx = OX + 6; let two = 348;
          if (won && S.level < KW.LEVELS) button('Next beacon', bx, y, 348, 54, () => { lvl = S.level + 1; begin({ mode: 'level', level: lvl }); }, { big: 1 }); else button(run.mode === 'level' && !won ? 'Try again' : 'Climb again', bx, y, 348, 54, () => begin(again), { big: 1 });
          if (won && S.level < KW.LEVELS) { two = 169; button('Again', bx + 179, y + 62, 169, 50, () => begin({ mode: 'level', level: S.level })); }
          button(run.mode === 'level' ? 'Beacons' : 'Menu', bx, y + 62, two, 50, () => { if (S && S.level) lvl = S.level; go(run.mode === 'level' ? 'levels' : 'menu'); });
        }
      }
      const button = (label, x, y, w, h, fn, o) => btns.push(Object.assign({ label, x, y, w, h, fn }, o));
      function layout() {
        btns = [];
        if (tl()) { layoutTall(); if (at >= btns.length) at = 0; return; }
        if (mode === 'menu') {
          const n = P.beacons();
          button('Climb', 64, 238, 250, 54, () => { ctx.save.set('from', from); begin({ mode: 'climb', from }); }, { big: 1, note: n ? (from ? 'beacon ' + from + ' · ' : '') + KW.AREAS[KW.areaAt(from * KW.BEACON.every + 1)].name : 'as far as you can' });
          if (n) { button('◀', 324, 238, 40, 54, () => { from = (from + n) % (n + 1); tone(480, 0.05); }, { name: 'Start lower' }); button('▶', 370, 238, 40, 54, () => { from = (from + 1) % (n + 1); tone(520, 0.05); }, { name: 'Start higher' }); }
          const d = P.daily(today()); button('Daily Pass', 64, 302, 250, 54, () => begin({ mode: 'daily' }), { big: 1, note: d ? 'today’s best ' + d : 'same mountain all day' });
          button('Beacons', 64, 366, 250, 54, () => go('levels'), { big: 1, note: P.total() + ' of 90 flames' });
        }
        if (mode === 'levels') {
          for (let i = 1; i <= KW.LEVELS; i++) { const c = (i - 1) % 6, r = Math.floor((i - 1) / 6); button(String(i), 54 + c * 104, 112 + r * 84, 92, 72, () => { if (P.open(i)) { lvl = i; begin({ mode: 'level', level: i }); } else tone(150, 0.1, 'square', 0.04); }, { level: i, off: !P.open(i) }); }
          button('Back', 54, 542, 120, 40, () => go('menu'));
        }
        if (mode === 'result') {
          const o = rematch || run, won = S && S.over && S.over.won;
          if (won && S.level < KW.LEVELS) button('Next beacon', OX + 34, 508, 168, 44, () => { lvl = S.level + 1; begin({ mode: 'level', level: lvl }); }, { big: 1 }); else button(run.mode === 'level' && !won ? 'Try again' : 'Climb again', OX + 34, 508, 168, 44, () => begin(o), { big: 1 });
          button(run.mode === 'level' ? 'Beacons' : 'Menu', OX + 212, 508, 114, 44, () => { if (S && S.level) lvl = S.level; go(run.mode === 'level' ? 'levels' : 'menu'); });
          if (won && S.level < KW.LEVELS) button('Again', OX + 130, 560, 100, 32, () => begin({ mode: 'level', level: S.level }));
        }
        if (at >= btns.length) at = 0;
      }
      function move(dx, dy) {
        const a = btns[at], cx = a.x + a.w / 2, cy = a.y + a.h / 2; let best = -1, bv = 1e9;
        btns.forEach((b, i) => { if (i === at) return; const ex = b.x + b.w / 2 - cx, ey = b.y + b.h / 2 - cy, f = ex * dx + ey * dy, s = Math.abs(ex * dy) + Math.abs(ey * dx); if (f > 8 && f + s * 2.2 < bv) { bv = f + s * 2.2; best = i; } });
        if (best >= 0) { at = best; tone(660, 0.04, 'sine', 0.03); }
      }
      function updMenu() {
        layout(); const mo = inp.mouse;
        if (inp.wasPressed('left')) move(-1, 0); if (inp.wasPressed('right')) move(1, 0); if (inp.wasPressed('up')) move(0, -1); if (inp.wasPressed('down')) move(0, 1);
        const over = mo.inside ? btns.findIndex((b) => mo.x >= b.x && mo.y >= b.y && mo.x < b.x + b.w && mo.y < b.y + b.h) : -1;
        if (over >= 0 && Math.hypot(mo.x - (back2 ? back2.x : -9), mo.y - (back2 ? back2.y : -9)) > 1) at = over; back2 = { x: mo.x, y: mo.y };
        if (inp.wasPressed('cancel')) { if (mode === 'levels' || mode === 'result') { const m = mode === 'result' && run.mode === 'level' ? 'levels' : 'menu'; if (m === 'levels') lvl = S.level; go(m); } return; }
        if (mode === 'result' && inp.wasPressed('again')) { begin(rematch || run); return; }
        const b = inp.wasPressed('press') ? btns[over] : inp.wasPressed('charm') ? btns[at] : null; if (b) { tone(700, 0.06); b.fn(); }
      }

      /* ---------- drawing ---------- */
      const skies = new Map(); // the sky and mountains of an area, drawn once each (only the last two are kept)
      function skyOf(id) {
        let c = skies.get(id); if (!c) { c = document.createElement('canvas'); c.width = W * 1.5; c.height = H * 1.5; const q = c.getContext('2d'); q.scale(1.5, 1.5); A.sky(q, W, H, id); for (const k of skies.keys()) if (skies.size > 1) skies.delete(k); }
        else skies.delete(id); skies.set(id, c); return c;
      }
      function backdrop(id) {
        g.drawImage(skyOf(id || 'pass'), 0, 0, W, H); if (id && fade > 0 && oldArea >= 0) { g.globalAlpha = fade; g.drawImage(skyOf(KW.AREAS[oldArea].id), 0, 0, W, H); g.globalAlpha = 1; skyOf(id); }
        if (flash > 0) { g.fillStyle = 'rgba(220,225,255,' + flash * 0.4 + ')'; g.fillRect(0, 0, W, H); }
      }
      // the weather over the board: slanted snow in the wind, mist, steam, the dark
      function weather(a, x, y, tt) {
        const low = ctx.quality === 'low', r = A.rng(12), still = ctx.reduceMotion;
        if (a.wind && a.id !== 'stars' && !low) { const w = S.wind / (a.wind || 1), n = a.id === 'storm' ? 46 : 22; g.strokeStyle = a.id === 'storm' ? 'rgba(220,230,255,.4)' : 'rgba(215,245,225,.32)'; g.lineWidth = 1.4; g.beginPath(); for (let i = 0; i < n; i++) { const px = (r() * 420 + tt * w * 90 * (0.6 + r()) + 4200) % 420 - 30, py = (r() * H + tt * 240 * (0.6 + r())) % H; g.moveTo(px, py); g.lineTo(px + w * 22, py + 9); } g.stroke(); }
        if (a.wind && Math.abs(S.wind) > a.wind * 0.35) { const f = S.wind > 0 ? 1 : -1, p = still ? 0 : (tt * 2) % 1; for (let k = 0; k < 3; k++) { g.globalAlpha = 0.5 * (1 - Math.abs(k - 1) * 0.4); poly(g, '#e6f5ff', 180 + f * (k * 16 + p * 10 - 22), 66, 180 + f * (k * 16 + p * 10 - 12), 73, 180 + f * (k * 16 + p * 10 - 22), 80); } g.globalAlpha = 1; }
        if (a.id === 'caves' && !low) for (let i = 0; i < 18; i++) { const px = r() * B.w, py = (r() * 700 + y * 0.5) % 700 - 40, b = 0.5 + 0.5 * Math.sin(tt * 2.5 + i * 1.7); ell(g, 'rgba(255,220,255,' + b * 0.6 + ')', px, py, 1.6); }
        if (a.id === 'ruins' && !low) for (let i = 0; i < 26; i++) ell(g, 'rgba(255,230,170,.35)', (r() * B.w + Math.sin(tt * 0.7 + i) * 18 + B.w) % B.w, (r() * H + tt * 22 * (0.4 + r())) % H, 1 + r() * 1.4);
        if (a.fog) { const top = HY - a.fog; g.fillStyle = vg(g, top - 60, top + 90, 'rgba(196,212,212,.96)', 'rgba(196,212,212,0)'); g.fillRect(0, -10, B.w, top + 100); if (!low) for (let i = 0; i < 5; i++) ell(g, 'rgba(214,226,226,.28)', (r() * 520 + tt * (12 + i * 5)) % 520 - 80, top - 40 + i * 24, 110, 20); }
        if (a.dark) { g.fillStyle = A.rad(g, x, HY - 40, a.dark, 'rgba(2,2,14,0)', 'rgba(2,2,14,.12)', 'rgba(2,2,14,.93)'); g.fillRect(-10, 0, B.w + 20, H); }
      }
      function snow(n, w, h, sc) { if (ctx.quality === 'low') return; if (ctx.reduceMotion) n = n >> 2; const r = A.rng(4), tt = ctx.reduceMotion ? 3 : t; for (let i = 0; i < n; i++) { const z = r(), x = (r() * w + Math.sin(tt + i) * 12 + w) % w, y = (r() * h + tt * (18 + z * 40) + (sc || 0)) % h; ell(g, 'rgba(235,248,255,' + (0.2 + z * 0.5) + ')', x, y, 0.7 + z * 1.5); } }
      const box = (x, y, w, h, o) => { g.fillStyle = 'rgba(7,14,38,' + (o || 0.72) + ')'; rr(g, x, y, w, h, 12); g.fill(); };
      function drawBtns() {
        btns.forEach((b, i) => {
          const on = i === at; if (b.level) return drawCell(b, on);
          g.fillStyle = b.big ? vg(g, b.y, b.y + b.h, '#ffc65a', '#f58a2a') : on ? 'rgba(60,96,150,.95)' : 'rgba(20,36,76,.9)'; rr(g, b.x, b.y, b.w, b.h, 12); g.fill(); g.strokeStyle = on ? '#fff' : b.big ? '#7a2a14' : '#6d93bd'; g.lineWidth = on ? 3 : 1.6; g.stroke();
          const c = b.big ? INK : PALE; if (b.note && tl()) { txt(g, b.label, b.x + 22, b.y + 27, 25, c, { a: 'left', w: 800 }); txt(g, b.note, b.x + 22, b.y + 52, 17, '#6b2a12', { a: 'left', w: 600 }); } else if (b.note) { txt(g, b.label, b.x + 20, b.y + 20, 20, c, { a: 'left', w: 800 }); txt(g, b.note, b.x + 20, b.y + 40, 13, '#6b2a12', { a: 'left', w: 600 }); } else txt(g, b.label, b.x + b.w / 2, b.y + b.h / 2, b.h < 36 ? 14 : 18, c, { w: 800 });
        });
      }
      const flames = (f, x, y, s, gap) => { for (let i = 0; i < 3; i++) { const fx = x + (i - 1) * gap; if (f >> i & 1) A.flame(g, fx, y, s, ctx.reduceMotion ? 0 : t); else { ell(g, '#2c4468', fx, y, s * 0.7); g.strokeStyle = '#5d7ea6'; g.lineWidth = 1.2; g.stroke(); } } };
      function drawCell(b, on) { const f = P.flames(b.level); g.fillStyle = b.off ? 'rgba(14,24,52,.72)' : f ? vg(g, b.y, b.y + b.h, '#34598f', '#1e3a6b') : vg(g, b.y, b.y + b.h, '#b4ecfa', '#69c6e6'); rr(g, b.x, b.y, b.w, b.h, 10); g.fill(); g.strokeStyle = on ? '#fff' : b.off ? '#35507a' : 'rgba(255,255,255,.55)'; g.lineWidth = on ? 3 : 1.4; g.stroke(); txt(g, b.label, b.x + b.w / 2, b.y + 26, 24, b.off ? '#5d7ea6' : f ? '#fff' : '#0e3a58', { w: 800 }); if (b.off) txt(g, 'Frozen', b.x + b.w / 2, b.y + 53, 13, '#7f9cc0', { w: 600 }); else flames(f, b.x + b.w / 2, b.y + 54, 7, 22); }
      function menuTall() {
        const o = Math.max(0, Math.round((H - 850) / 2)), tt = ctx.reduceMotion ? 1 : t; backdrop(); g.save(); g.translate(W / 2 - 800, o - 30);
        A.beacon(g, 866, 262, 1.7, 1, t); poly(g, '#122a52', 690, 470, 790, 340, 826, 262, 906, 262, 960, 340, 1066, 470); poly(g, '#e7f4fb', 826, 262, 906, 262, 928, 292, 886, 282, 858, 302, 820, 278, 814, 286); A.beacon(g, 866, 266, 1.7, 1, t);
        [[780, 8], [872, 27], [964, 60]].forEach(([x, n], i) => A.ice(g, x, 408 - i * 8, 88, 82, n, i === 0 ? 0.5 : 0.15)); const at2 = (u) => ({ x: 720 - u * 660, y: 448 + Math.sin(u * 7 + tt * 1.2) * 46 * Math.min(1, u * 4) + u * 74 }), pts = []; for (let i = 0; i < 20; i++) pts.push(at2(i / 30));
        A.glow(g, 620, 470, 260, 'rgba(255,120,30,.28)'); for (let i = 19; i > 0; i--) { const p = pts[i], q = pts[i - 1]; ell(g, 'rgba(4,12,36,.25)', p.x, p.y + 32, 24, 6); A.lantern(g, p.x, p.y, 25 - i * 0.3, i, Math.atan2(q.y - p.y, q.x - p.x) + Math.PI / 2); } A.wyrmHead(g, 722, 444, 2.5, 1.05, tt); g.restore(); snow(100, W, H);
        txt(g, 'Kindlewyrm', W / 2, o + 74, 72, GOLD, { f: SER, st: '#47110f', lw: 13 }); txt(g, 'Kindlewyrm', W / 2, o + 71, 72, vg(g, o + 32, o + 104, '#fff6c8', '#ffb23a', '#ee5a22'), { f: SER }); txt(g, 'Spend the fire. Open the pass.', W / 2, o + 136, 24, PALE, { w: 600, f: SER, st: 'rgba(8,16,40,.6)', lw: 5 });
        if (P.best()) txt(g, 'Best climb ' + P.best() + ' · ' + P.beacons() + ' beacons lit', W / 2, o + 834, 18, PALE, { w: 600, st: 'rgba(8,16,40,.6)', lw: 4 });
        drawBtns();
      }
      function levelsTall() {
        backdrop(); g.fillStyle = 'rgba(6,12,34,.5)'; g.fillRect(0, 0, W, H); snow(50, W, H); txt(g, 'Beacons', 18, 42, 42, vg(g, 20, 66, '#fff6c8', '#ffb23a', '#ee5a22'), { a: 'left', f: SER, st: '#47110f', lw: 8 }); txt(g, P.total() + ' of 90 flames', W - 20, 44, 19, GOLD, { a: 'right', w: 800 }); drawBtns();
        const i = lvl, y = H - 240; box(14, y, W - 28, 152, 0.8); txt(g, 'Beacon ' + i, 32, y + 28, 27, '#fff', { a: 'left', f: SER });
        if (!P.open(i)) { txt(g, 'Light beacon ' + (i - 1) + ' first', 32, y + 76, 20, SOFT, { a: 'left', w: 600 }); return; }
        const G = KW.goals(i), f = P.flames(i); txt(g, 'You start with ' + Math.round(KW.LEVEL.len + i * KW.LEVEL.lenGrow) + ' lanterns', W - 32, y + 29, 16, SOFT, { a: 'right', w: 600 });
        [['Reach the beacon', 1], ['Melt ' + G.melt, 2], ['Arrive with ' + G.keep + ' lanterns', 4]].forEach(([s, bit], k) => { const yy = y + 62 + k * 32; if (f & bit) A.flame(g, 44, yy, 10, t); else ell(g, '#2c4468', 44, yy, 8); txt(g, s, 66, yy, 19, f & bit ? '#ffe7a6' : PALE, { a: 'left', w: 600 }); });
      }
      // upright, the board fills the picture: the goals under the score, the charms you carry in the bottom corner
      function overTall() {
        const tt = ctx.reduceMotion ? 1 : t; g.save(); g.translate(OX, 0);
        if (S.level) { const G = KW.goals(S.level); txt(g, 'Melt ' + G.melt + ' · arrive with ' + G.keep + ' lanterns', 180, 66, 16, S.score >= G.melt && S.len >= G.keep ? GOLD : '#fff', { w: 800, st: 'rgba(8,16,40,.75)', lw: 5 }); }
        for (let i = 0; i < KW.POUCH; i++) { const k = S.charms[i], x = 8 + i * 58, y = H - 62; box(x, y, 52, 52, k ? 0.75 : 0.4); if (k) { const first = i === S.charms.findIndex((c) => c && !KW.CHARMS[c].own); g.strokeStyle = first ? GOLD : '#4c6c98'; g.lineWidth = first ? 2.5 : 1.4; g.stroke(); A.charm(g, k, x + 26, y + 29, 0.5, tt); } }
        KW.CHARM_IDS.filter((k) => KW.CHARMS[k].time && S[k] > 0).slice(0, 4).forEach((k, i) => { const y = H - 32 - i * 30; box(222, y - 13, 130, 26, 0.7); A.charm(g, k, 238, y + 1, 0.22, tt); g.fillStyle = '#22406e'; g.fillRect(256, y - 4, 88, 8); g.fillStyle = '#ff9a4a'; g.fillRect(256, y - 4, 88 * Math.min(1, S[k] / KW.CHARMS[k].time), 8); });
        g.restore();
      }
      function drawMenu() {
        if (tl()) { menuTall(); return; }
        backdrop(); A.beacon(g, 866, 262, 1.7, 1, t); poly(g, '#122a52', 690, 470, 790, 340, 826, 262, 906, 262, 960, 340, W, 470); poly(g, '#e7f4fb', 826, 262, 906, 262, 928, 292, 886, 282, 858, 302, 820, 278, 814, 286); A.beacon(g, 866, 266, 1.7, 1, t);
        [[780, 8], [872, 27], [964, 60]].forEach(([x, n], i) => A.ice(g, x, 408 - i * 8, 88, 82, n, i === 0 ? 0.5 : 0.15)); const tt = ctx.reduceMotion ? 1 : t, at2 = (u) => ({ x: 720 - u * 660, y: 448 + Math.sin(u * 7 + tt * 1.2) * 46 * Math.min(1, u * 4) + u * 74 }), pts = []; for (let i = 0; i < 38; i++) pts.push(at2(i / 30));
        A.glow(g, 620, 470, 260, 'rgba(255,120,30,.28)'); for (let i = 37; i > 0; i--) { const p = pts[i], q = pts[i - 1]; ell(g, 'rgba(4,12,36,.25)', p.x, p.y + 32, 24, 6); A.lantern(g, p.x, p.y, 25 - i * 0.3, i, Math.atan2(q.y - p.y, q.x - p.x) + Math.PI / 2); } A.wyrmHead(g, 722, 444, 2.5, 1.05, tt); snow(100, W, H);
        txt(g, 'Kindlewyrm', 60, 124, 96, GOLD, { a: 'left', f: SER, st: '#47110f', lw: 14 }); txt(g, 'Kindlewyrm', 60, 121, 96, vg(g, 76, 160, '#fff6c8', '#ffb23a', '#ee5a22'), { a: 'left', f: SER }); txt(g, 'Spend the fire. Open the pass.', 66, 192, 23, PALE, { a: 'left', w: 600, f: SER, st: 'rgba(8,16,40,.6)', lw: 5 });
        if (P.best()) { box(434, 238, 176, 78); txt(g, 'Best climb', 452, 260, 14, SOFT, { a: 'left', w: 600 }); txt(g, P.best(), 592, 260, 20, '#fff', { a: 'right', w: 800 }); txt(g, 'Beacons lit', 452, 292, 14, SOFT, { a: 'left', w: 600 }); txt(g, P.beacons(), 592, 292, 20, '#fff', { a: 'right', w: 800 }); }
        drawBtns();
      }
      function drawLevels() {
        if (tl()) { levelsTall(); return; }
        backdrop(); g.fillStyle = 'rgba(6,12,34,.5)'; g.fillRect(0, 0, W, H); snow(50, W, H); txt(g, 'Beacons', 54, 62, 44, vg(g, 40, 86, '#fff6c8', '#ffb23a', '#ee5a22'), { a: 'left', f: SER, st: '#47110f', lw: 8 }); txt(g, P.total() + ' of 90 flames', 660, 66, 18, GOLD, { a: 'right', w: 800 }); drawBtns();
        const b = btns[at], i = b && b.level ? b.level : lvl; box(706, 112, 306, 408, 0.8); txt(g, 'Beacon ' + i, 859, 148, 30, '#fff', { f: SER }); A.beacon(g, 859, 268, 1.8, P.flames(i) & 1, t);
        if (!P.open(i)) { txt(g, 'Light beacon ' + (i - 1) + ' first', 859, 340, 18, SOFT, { w: 600 }); return; }
        const G = KW.goals(i), f = P.flames(i); [['Reach the beacon', 1], ['Melt ' + G.melt, 2], ['Arrive with ' + G.keep + ' lanterns', 4]].forEach(([s, bit], k) => { const y = 332 + k * 42; if (f & bit) A.flame(g, 738, y, 10, t); else ell(g, '#2c4468', 738, y, 8); txt(g, s, 764, y, 18, f & bit ? '#ffe7a6' : PALE, { a: 'left', w: 600 }); });
        txt(g, 'You start with ' + Math.round(KW.LEVEL.len + i * KW.LEVEL.lenGrow) + ' lanterns', 859, 480, 15, SOFT, { w: 600 });
      }
      function points(s, p, x, y, n) { const o = [{ x, y: HY }]; let d = 0, need = 17, lx = x, ly = y; for (const q of p) { const e = Math.hypot(q.x - lx, q.y - ly); while (e > 0 && d + e >= need && o.length <= n) { const k = (need - d) / e; o.push({ x: mix(lx, q.x, k), y: HY + y - mix(ly, q.y, k) }); need += 13; } d += e; lx = q.x; ly = q.y; if (o.length > n) break; } return o; }
      // the last row passed, and how many rows there are to the next beacon
      const rowNow = () => Math.max(0, Math.floor((S.y - B.first) / B.gap) + 1), toBeacon = () => (S.level ? Math.max(0, 10 - rowNow()) : 10 - rowNow() % 10);
      function drawBoard(alpha) {
        const x = mix(px, S.x, hold > 0 ? 1 : alpha), y = mix(py, S.y, hold > 0 ? 1 : alpha), Y = (w) => HY - (w - y), seen = (w) => Y(w) > -90 && Y(w) < H + 80, tt = ctx.reduceMotion ? 1 : t;
        g.save(); g.beginPath(); g.rect(OX, 0, B.w, H); g.clip(); g.translate(OX + (ctx.reduceMotion || shake < 0.5 ? 0 : Math.sin(t * 70) * shake * 0.5), 0);
        const a = area(); A.glacier(g, B.w, H, y, tt, a.id);
        for (const r of S.rows) for (const f of r.f) { const hh = f.y1 - f.y0; A.fence(g, f.x, Y(f.y1), hh - 10); }
        for (const r of S.rows) if (r.kind === 'beacon' && Y(r.y) > -120 && Y(r.y) < H + 60) { if (S.level) { g.fillStyle = 'rgba(255,200,100,.25)'; g.fillRect(0, Y(r.y) - 2, B.w, 4); } A.beacon(g, r.bx, Y(r.y) + 8, 1.2, r.lit, tt); if (!r.lit) { g.strokeStyle = 'rgba(255,200,100,' + (0.35 + 0.25 * Math.sin(tt * 4)) + ')'; g.lineWidth = 2; g.setLineDash([4, 6]); g.beginPath(); g.ellipse(r.bx, Y(r.y) + 2, 46, 20, 0, 0, 6.283); g.stroke(); g.setLineDash([]); } }
        for (const e of S.emb) if (seen(e.y)) { A.flame(g, e.x, Y(e.y), e.n > 5 ? 11 : 9, tt); txt(g, (e.n + (a.bonus || 0)) * (S.flare > 0 ? 2 : 1), e.x, Y(e.y) + 18, 13, '#ffe7a6', { st: '#16264a', lw: 4, w: 800 }); }
        for (const e of S.items) if (seen(e.y)) { g.fillStyle = 'rgba(8,16,40,.6)'; g.beginPath(); g.arc(e.x, Y(e.y), 21, 0, 6.283); g.fill(); g.strokeStyle = GOLD; g.lineWidth = 2; g.stroke(); A.charm(g, e.k, e.x, Y(e.y) + 1, 0.45, tt); }
        for (const m of S.moths) if (seen(m.y)) { A.glow(g, m.x, Y(m.y), 34, 'rgba(150,200,255,.35)'); A.moth(g, m.x, Y(m.y), tt); }
        if (S.lure > 0 && !S.over) { g.strokeStyle = 'rgba(255,217,138,.55)'; g.lineWidth = 2; g.setLineDash([3, 7]); for (const e of S.emb.concat(S.items)) if (e.y > S.y && e.y - S.y < KW.LURE.from) { g.beginPath(); g.moveTo(x, HY - 14); g.lineTo(e.x, Y(e.y)); g.stroke(); } g.setLineDash([]); }
        if (!(S.over && !S.over.won)) { if (S.ram > 0) A.glow(g, x, HY, 70, 'rgba(190,210,240,.5)'); if (S.wild > 0) A.glow(g, x, HY, 90, 'rgba(255,110,40,.6)'); g.globalAlpha = S.steam > 0 ? 0.5 + 0.18 * Math.sin(tt * 12) : 1; A.wyrm(g, points(S, path, x, y, Math.min(34, S.len)), tt); g.globalAlpha = 1; if (S.steam > 0) if (S.ram > 0) A.charm(g, 'ram', x, HY - 14, 0.5, tt); if (S.steam > 0) for (let i = 0; i < 6; i++) ell(g, 'rgba(230,246,255,.35)', x + Math.sin(tt * 3 + i * 2) * 22, HY + i * 12 - ((tt * 40) % 12), 9 - i); }
        for (const r of S.rows) if (Y(r.y) > -20 && Y(r.y) < H + 80) for (let i = 0; i < B.cols; i++) if (r.c[i] > 0) { const k = hot.get(r.n * 5 + i) || 0; A.ice(g, KW.colX(i), Y(r.y) - B.row, B.col, B.row, r.c[i], k, !ctx.reduceMotion && k > 0.7 ? Math.sin(t * 60) * 1.6 : 0); }
        weather(a, x, y, tt);
        for (const p of parts) { g.globalAlpha = cl(p.a * 2, 0, 1); if (p.ring) { g.strokeStyle = p.c; g.lineWidth = 5; g.beginPath(); g.arc(p.x, Y(p.y), p.r, 0, 6.283); g.stroke(); } else ell(g, p.c, p.x, Y(p.y), p.r); } g.globalAlpha = 1;
        if (!S.over) A.flag(g, cl(x + (x > 250 ? -50 : 50), 26, B.w - 26), HY + 4, S.len);
        for (const p of pops) { g.globalAlpha = cl((0.9 - p.t) * 2.5, 0, 1); txt(g, p.s, p.x, Y(p.y) - 22 - Math.max(0, p.t) * 34, 17, '#fff0c8', { st: '#47110f', lw: 5, w: 800 }); } g.globalAlpha = 1;
        if (a.id !== 'springs' && a.id !== 'ruins' && a.id !== 'caves' && a.id !== 'stars') snow(36, B.w, H, y * 0.4);
        g.fillStyle = 'rgba(8,16,40,.66)'; rr(g, 34, 12, B.w - 68, 38, 19); g.fill(); txt(g, S.score, B.w / 2, 32, 24, '#fff', { w: 800 }); txt(g, 'MELTED', 56, 32, 11, SOFT, { a: 'left' }); const left = toBeacon(); txt(g, left > 0 ? left + (left === 1 ? ' row' : ' rows') : 'here', B.w - 76, 32, 13, GOLD, { a: 'right', w: 800 }); A.flame(g, B.w - 58, 34, 7, tt);
        if (hold > 0) { g.fillStyle = 'rgba(8,16,40,.55)'; rr(g, 60, 236, 240, 74, 14); g.fill(); txt(g, run.mode === 'level' ? 'Beacon ' + run.level : MODES[run.mode], 180, 262, 26, '#fff6c8', { f: SER }); txt(g, a.name, 180, 290, 15, SOFT, { w: 600 }); }
        if (sign && !S.over) { const k = cl(Math.min(sign.t * 3, (2.8 - sign.t) * 3), 0, 1), up = ctx.reduceMotion ? 0 : (1 - k) * -16; g.globalAlpha = k; g.fillStyle = 'rgba(8,12,34,.78)'; g.fillRect(0, 92 + up, B.w, 74); g.fillStyle = GOLD; g.fillRect(0, 92 + up, B.w, 2); g.fillRect(0, 164 + up, B.w, 2); txt(g, sign.a.name, 180, 118 + up, 26, '#fff6c8', { f: SER }); txt(g, sign.a.tip, 180, 146 + up, 15, SOFT, { w: 600 }); g.globalAlpha = 1; }
        if (S.over) { const won = S.over.won; txt(g, won ? 'Beacon lit!' : 'Burned out', 180, 250, 46, won ? GOLD : '#ffb23a', { f: SER, st: '#47110f', lw: 9 }); }
        g.restore(); g.strokeStyle = 'rgba(207,234,248,.55)'; g.lineWidth = 3; g.strokeRect(OX - 1.5, -4, B.w + 3, H + 8);
      }
      function drawSides() {
        const row = rowNow(), tt = ctx.reduceMotion ? 1 : t;
        box(34, 60, 286, S.level ? 250 : 196); { const a = area(), y = S.level ? 326 : 272; box(34, y, 286, 76); txt(g, a.name, 56, y + 27, 21, '#fff6c8', { a: 'left', f: SER }); txt(g, a.tip, 56, y + 54, 14, SOFT, { a: 'left', w: 600 }); } txt(g, run.mode === 'level' ? 'Beacon ' + run.level : MODES[run.mode], 56, 92, 26, '#fff6c8', { a: 'left', f: SER });
        const line = (s, v, y) => { txt(g, s, 56, y, 16, SOFT, { a: 'left', w: 600 }); txt(g, v, 298, y, 20, '#fff', { a: 'right', w: 800 }); };
        if (S.level) { const G = KW.goals(S.level), ok = [false, S.score >= G.melt, S.len >= G.keep]; [['Reach the beacon', ''], ['Melt ' + G.melt, S.score], ['Arrive with ' + G.keep, S.len]].forEach(([s, v], k) => { const y = 140 + k * 46; if (ok[k]) A.flame(g, 64, y, 9, tt); else ell(g, '#2c4468', 64, y, 7); txt(g, s, 84, y, 16, PALE, { a: 'left', w: 600 }); txt(g, v, 298, y, 20, ok[k] ? GOLD : '#fff', { a: 'right', w: 800 }); }); line('Lanterns', S.len, 286); }
        else { line('Melted', S.score, 130); line(run.mode === 'daily' ? 'Best today' : 'Best', Math.max(S.score, run.mode === 'daily' ? P.daily(run.day) : P.best()), 162); line('Longest', S.longest, 194); line('Row', row, 226); }
        box(746, 60, 286, 250); txt(g, 'Charms', 768, 92, 26, '#fff6c8', { a: 'left', f: SER }); txt(g, kl('charm'), 1010, 92, 15, GOLD, { a: 'right', w: 800 });
        for (let i = 0; i < KW.POUCH; i++) { const k = S.charms[i], y = 148 + i * 86; g.fillStyle = 'rgba(40,66,112,.6)'; rr(g, 764, y - 34, 68, 68, 12); g.fill(); const first = k && i === S.charms.findIndex((c) => !KW.CHARMS[c].own); g.strokeStyle = first ? GOLD : '#4c6c98'; g.lineWidth = first ? 2.5 : 1.4; g.stroke(); if (k) { A.charm(g, k, 798, y + 4, 0.62, tt); txt(g, KW.CHARMS[k].name, 846, y - 14, 17, '#ffe7a6', { a: 'left', w: 800 }); wrap(KW.CHARMS[k].tip, 22).forEach((s, j) => txt(g, s, 846, y + 7 + j * 17, 13, '#d6ebf7', { a: 'left', w: 600 })); } else txt(g, i ? 'Empty' : 'Find one on the way', 846, y, 14, '#86a6c8', { a: 'left', w: 600 }); }
        KW.CHARM_IDS.filter((k) => KW.CHARMS[k].time && S[k] > 0).slice(0, 5).map((k) => [k, S[k]]).forEach(([k, v], i) => { { const y = 336 + i * 40; box(746, y, 286, 32); A.charm(g, k, 766, y + 17, 0.26, tt); g.fillStyle = '#22406e'; rr(g, 790, y + 11, 222, 10, 5); g.fill(); g.fillStyle = k === 'steam' || k === 'hush' ? '#bfe9f8' : k === 'ram' ? '#b4c0d4' : k === 'lure' ? '#ffd98a' : '#ff9a4a'; rr(g, 790, y + 11, Math.max(10, 222 * Math.min(1, v / KW.CHARMS[k].time)), 10, 5); g.fill(); } });
        if (KP.settings.data().gameplay.hints) (KP.touch && KP.touch.active && KP.touch.active() ? ['Hold and drag to steer', 'Charm button: use a charm'] : [kf('[[pad:Hold {press} or {left+right}|Stick]] to steer'), kf('{charm} or {cancel}: use a charm')]).forEach((s, i) => txt(g, s, W - 34, 552 + i * 22, 14, '#dcefff', { a: 'right', w: 600, st: 'rgba(8,16,40,.7)', lw: 4 }));
      }
      const wrap = (s, n) => s.split(' ').reduce((a, w) => { if (a.length && (a[a.length - 1] + ' ' + w).length <= n) a[a.length - 1] += ' ' + w; else a.push(w); return a; }, []);
      function drawPlay(alpha) { backdrop(area().id); g.fillStyle = 'rgba(6,12,34,.28)'; g.fillRect(0, 0, W, H); if (tl()) { drawBoard(alpha); overTall(); return; } drawSides(); drawBoard(alpha); }
      function drawResult() {
        backdrop(); g.save(); g.translate(OX, tl() ? ry : 0); const won = S.over && S.over.won, n = S.level ? P.cleared() : P.beacons();
        poly(g, '#18315e', -230, 600, -40, 452, 60, 330, 110, 350, 170, 190, 214, 120, 260, 210, 300, 260, 430, 440, 600, 600); poly(g, '#14294f', 214, 120, 260, 210, 300, 260, 430, 440, 600, 600, 250, 600, 226, 300); poly(g, '#eaf6fd', 214, 118, 181, 172, 194, 168, 203, 184, 214, 168, 227, 188, 236, 172, 246, 184);
        const M = [[70, 424], [142, 378], [112, 326], [196, 286], [176, 226], [218, 150]], first = Math.max(0, Math.floor(Math.max(0, n - 1) / 6) * 6), k = n - first; g.save(); g.setLineDash([2, 7]); g.lineCap = 'round'; g.lineWidth = 3; M.slice(1).forEach((b, i) => { g.strokeStyle = i + 1 < k ? 'rgba(255,200,100,.8)' : 'rgba(170,210,240,.45)'; g.beginPath(); g.moveTo(M[i][0], M[i][1]); g.lineTo(b[0], b[1]); g.stroke(); }); g.restore(); M.forEach((b, i) => { A.beacon(g, b[0], b[1], i === k - 1 ? 0.85 : 0.6, i < k, t); txt(g, first + i + 1, b[0] + 22, b[1] - 8, 12, i < k ? '#ffe7a6' : '#86a6c8', { w: 800 }); });
        txt(g, won ? 'Beacon lit!' : 'Burned out', 180, 48, 44, vg(g, 24, 72, '#fff6c8', '#ffb23a', '#ee5a22'), { f: SER, st: '#47110f', lw: 8 });
        txt(g, won ? (res.fresh ? 'New flames!' : 'Well climbed') : res.best ? (run.mode === 'daily' ? 'Today’s new best' : 'A new best climb') : res.beacon || S.lit.length ? 'You lit ' + (S.lit.length === 1 ? 'a beacon' : S.lit.length + ' beacons') : run.mode === 'level' ? 'So close to beacon ' + S.level : 'The embers are waiting', 180, 88, 17, PALE, { w: 600, f: SER, st: 'rgba(8,16,40,.6)', lw: 4 });
        box(26, 434, 308, 160, 0.86); g.strokeStyle = '#ffb840'; g.lineWidth = 2; g.stroke();
        if (won) { flames(res.flames, 180, 462, 12, 44); txt(g, S.score + ' melted · ' + S.len + ' lanterns left', 180, 490, 14, '#bfe0f2', { w: 600 }); }
        else [[S.score, 'ice melted'], [S.longest, 'longest wyrm'], [S.level ? rowNow() : P.beacons(), S.level ? 'rows' : 'beacons lit']].forEach((q, i) => { const x = 78 + i * 102; txt(g, q[0], x, 458, 26, '#ffe7a6', { w: 800 }); txt(g, q[1], x, 483, 12, '#bfe0f2', { w: 600 }); });
        if (!won) txt(g, run.mode === 'daily' ? 'Best today ' + P.daily(run.day) : run.mode === 'climb' ? 'Best climb ' + P.best() : 'Melt ' + KW.goals(S.level).melt + ' · arrive with ' + KW.goals(S.level).keep, 180, 573, 14, SOFT, { w: 600 });
        g.restore(); snow(60, W, H); drawBtns();
      }

      const inMatch = () => mode === 'play';
      function back() { const l = run && run.mode === 'level'; if (l) lvl = run.level; go(l ? 'levels' : 'menu'); }
      if (rematch) begin(rematch);
      return {
        update(dt) { t += dt; if (mode === 'play') updPlay(dt); else updMenu(); },
        render(alpha) { g = ctx.g; A.low = ctx.quality === 'low'; g.globalAlpha = 1; g.lineCap = 'butt'; if (mode !== 'play') layout(); if (mode === 'menu') drawMenu(); else if (mode === 'levels') drawLevels(); else if (mode === 'result') drawResult(); else drawPlay(cl(alpha == null ? 1 : alpha, 0, 1)); },
        touchIdle: () => (mode === 'play' && S && !S.over && S.charms.some(Boolean) ? [] : ['charm']), // (K11-I: phone buttons that can't do anything now fade out)
        inMatch, back, onPause() {}, onResume() { if (mode === 'play' && S && !S.over) hold = Math.max(hold, 0.6); mx = inp.mouse.x; },
        padSpots: () => (mode === 'play' ? null : btns.map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h }))),
        dev: () => (mode === 'play' ? [
          { label: 'Add 20 lanterns', fn: () => { S.len += 20; return S.len + ' lanterns'; } },
            { label: 'On to the next area', fn: () => { const n = KW.AREAS[S.area + 1]; if (!n || S.level) return 'No further'; const r = KW.makeRun({ seed: S.seed, from: Math.ceil(n.from / 10) }); r.len = Math.max(r.len, S.len); S = r; path = trail(S); hold = 0.6; return KW.AREAS[S.area].name; } },
          ...KW.CHARM_IDS.map((k) => ({ label: 'Give a ' + KW.CHARMS[k].name, fn: () => { S.charms = [k].concat(S.charms).slice(0, KW.POUCH); return KW.CHARMS[k].name; } })),
          { label: 'Burn out now', fn: () => { S.len = 0; S.over = { won: false }; return 'Burned out'; } },
        ] : [
          { label: 'Light 5 more beacons', info: 'places to start a climb', fn: () => { ctx.save.set('beacons', P.beacons() + 5); return P.beacons() + ' beacons'; } },
          { label: 'Open every level', info: 'one flame each', fn: () => { ctx.save.set('levels', P.levels().map((f) => f | 1)); return 'All 30 open'; } },
        ]),
        get test() { return { get S() { return S; }, get mode() { return mode; }, get btns() { return btns; }, get at() { return at; }, get hold() { return hold; }, get steer() { return steer; }, get res() { return res; }, P, begin, go }; },
        tallNow: () => (mode === 'play' ? Math.max(376, Math.round(560 / Math.max(1, (+globalThis.innerHeight - 221) / +globalThis.innerWidth || 1.6))) : mode === 'result' ? slimW(730, 380) : slimW(870, 480)), tallRows: () => -4,
        onResize() { if (!(ctx.width > 0 && ctx.height > 0)) return; const o = mx - OX; W = ctx.width; H = ctx.height; OX = tl() ? Math.round((W - B.w) / 2) : 353; ry = Math.max(0, Math.round((H - 724) / 2)); mx = o + OX; skies.clear(); if (mode === 'play') { steer = ''; mx = inp.mouse.x; } else layout(); },
        destroy() { leave(); skies.clear(); W = 1066; H = 600; OX = 353; },
      };
    },
  });
})();
