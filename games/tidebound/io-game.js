/* Tidebound - Open Sea (K5-Y): what you see and hear of the .io-style mode, and how you steer. Rules live in io-sim.js, numbers in
   io-data.js; nothing here decides anything. TB.ioGame(api) makes one run; game.js shows it and takes you back to the menu. */
(function () {
  'use strict';
  const TB = window.TB, IO = TB.IO, TAU = Math.PI * 2;
  const hash = (x, y) => (((x * 73856093) ^ (y * 19349663)) >>> 0);
  function shade(hex, f) { const n = parseInt(hex.slice(1), 16), ch = (v) => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f); return 'rgb(' + ch(n >> 16) + ',' + ch((n >> 8) & 255) + ',' + ch(n & 255) + ')'; }

  /* ---------- one ship, seen from above (the menu draws them too) ---------- */
  // s: anything with len, beam, cls, guns, up, color, v, speed, hitT
  TB.ioDrawShip = function (g, s, t, o) {
    o = o || {};
    const L = s.len, B = s.beam, C = IO.CLASSES[s.cls], col = IO.COLORS[s.color] || IO.COLORS[0], U = s.up || {}, k = s.speed ? Math.min(1.4, s.v / s.speed) : 0.8;
    const hull = (d) => { g.beginPath(); g.moveTo(L / 2 + d, 0); g.bezierCurveTo(L * 0.34, -B * 0.5 - d, L * 0.1, -B * 0.52 - d, -L * 0.3, -B * 0.46 - d); g.lineTo(-L / 2 - d, -B * 0.3 - d * 0.5); g.lineTo(-L / 2 - d, B * 0.3 + d * 0.5); g.lineTo(-L * 0.3, B * 0.46 + d); g.bezierCurveTo(L * 0.1, B * 0.52 + d, L * 0.34, B * 0.5 + d, L / 2 + d, 0); g.closePath(); };
    g.fillStyle = 'rgba(4,28,42,.35)'; g.save(); g.rotate(-(s.a || 0)); g.translate(3, 5); g.rotate(s.a || 0); hull(1); g.fill(); g.restore();
    // what sticks out: the rudder, hooks, the iron prow
    if (U.rudder) { g.fillStyle = '#3a2412'; g.fillRect(-L / 2 - 4 - U.rudder, -1.5, 6 + U.rudder, 3); }
    if (U.hooks) { g.strokeStyle = '#d9c27a'; g.lineWidth = 1.5; for (const y of [-1, 1]) { const r = B * 0.5 + 3 + U.hooks * 2; g.beginPath(); g.moveTo(-L * 0.12, y * B * 0.4); g.lineTo(-L * 0.12, y * r); g.lineTo(-L * 0.12 + 4, y * (r + 1)); g.stroke(); } }
    if (U.ram) { const r = 5 + U.ram * 2.2; g.fillStyle = '#8d97a3'; g.beginPath(); g.moveTo(L / 2 + r, 0); g.lineTo(L * 0.36, -B * 0.17 - U.ram * 0.5); g.lineTo(L * 0.36, B * 0.17 + U.ram * 0.5); g.closePath(); g.fill(); g.strokeStyle = '#4a525c'; g.lineWidth = 1; g.stroke(); }
    // cannons: as many as it has, longer and fatter with their upgrades
    const n = s.guns, gw = Math.min(L * 0.5 / n, 3.6 + (U.shot || 0) * 0.35), gl = 5 + (U.range || 0) * 0.9 + C.len * 0.02;
    g.fillStyle = '#16181d';
    for (let i = 0; i < n; i++) { const x = n > 1 ? (i / (n - 1) - 0.5) * L * 0.62 : 0; g.fillRect(x - gw / 2, -B * 0.5 - gl * 0.6, gw, gl); g.fillRect(x - gw / 2, B * 0.5 + gl * 0.6 - gl, gw, gl); }
    // the hull: a painted band, then the deck
    const wood = ['#8a5c34', '#85552e', '#7a4a28', '#6b4024', '#5c361f', '#4a2a1a'][s.cls];
    hull(0); g.fillStyle = s.hitT > 0 && !o.calm ? '#ffffff' : wood; g.fill();
    g.lineWidth = 1.6 + (U.hull || 0) * 0.3; g.strokeStyle = U.hull > 4 ? '#5b6672' : '#2c180c'; g.stroke();
    hull(-2.2); g.lineWidth = 1.6; g.strokeStyle = col; g.stroke();
    hull(-4); g.fillStyle = s.hitT > 0 && !o.calm ? '#ffe9e0' : ['#c99a62', '#c4925a', '#bd8850', '#b27e48', '#a87442', '#9c6a3c'][s.cls]; g.fill();
    g.save(); hull(-4); g.clip(); g.fillStyle = 'rgba(70,40,18,.28)'; for (let y = -B / 2; y < B / 2; y += 4.5) g.fillRect(-L / 2, y, L, 0.9); g.restore();
    // raised decks and what stands on them
    if (s.cls >= 2) { g.fillStyle = wood; g.fillRect(-L * 0.47, -B * 0.28, L * 0.15, B * 0.56); g.fillStyle = col; g.fillRect(-L * 0.47, -B * 0.28, 2, B * 0.56); }
    if (s.cls >= 4) { g.fillStyle = wood; g.beginPath(); g.moveTo(L * 0.4, 0); g.lineTo(L * 0.27, -B * 0.3); g.lineTo(L * 0.27, B * 0.3); g.fill(); g.fillStyle = '#f2c14e'; for (const y of [-B * 0.2, 0, B * 0.2]) g.fillRect(-L * 0.485, y - 1.5, 3, 3); }
    if (U.repair) { g.fillStyle = '#e0d3b0'; g.fillRect(-L * 0.28, -3, 6, 6); g.fillStyle = '#b8443a'; g.fillRect(-L * 0.28 + 2, -3, 2, 6); g.fillRect(-L * 0.28, -1, 6, 2); }
    // sails: one across the ship for each mast, wider with more sail
    const m = C.masts, sw = B * (0.62 + (U.sails || 0) * 0.035);
    for (let i = 0; i < m; i++) {
      const x = m > 1 ? L * (0.27 - 0.5 * i / (m - 1)) : L * 0.06, w = sw * (m > 2 && (i === 0 || i === m - 1) ? 0.82 : 1), b = 3 + 6 * k;
      g.fillStyle = 'rgba(30,16,6,.25)'; g.beginPath(); g.moveTo(x - 1, -w + 2); g.quadraticCurveTo(x + b, 3, x - 1, w + 2); g.quadraticCurveTo(x + b * 0.2, 3, x - 1, -w + 2); g.fill();
      g.fillStyle = col; g.beginPath(); g.moveTo(x - 3, -w); g.quadraticCurveTo(x + b + 2, 0, x - 3, w); g.lineTo(x - 5, w * 0.94); g.quadraticCurveTo(x + b * 0.3 - 2, 0, x - 5, -w * 0.94); g.closePath(); g.fill();
      g.strokeStyle = shade(col, -0.35); g.lineWidth = 0.9; g.stroke();
      g.fillStyle = '#3a2410'; g.beginPath(); g.arc(x - 2, 0, 1.6 + s.cls * 0.25, 0, TAU); g.fill();
    }
    // the flag at the stern
    const f = Math.sin(t * 6 + L) * 2; g.fillStyle = col; g.beginPath(); g.moveTo(-L / 2, -1); g.lineTo(-L / 2 - 8, -3 + f); g.lineTo(-L / 2 - 8, 2 + f); g.lineTo(-L / 2, 2); g.fill();
  };
  TB.ioDrawLoot = function (g, kind, x, y, t, id) {
    const bob = Math.sin(t * 2.4 + (id || 0)) * 1.4;
    g.save(); g.translate(x, y + bob); g.rotate(Math.sin(t * 0.8 + (id || 0) * 1.7) * 0.3);
    g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(0, 1, 11, 8, 0, 0, TAU); g.stroke();
    if (kind === 'barrel') { g.fillStyle = '#9a6231'; g.beginPath(); g.ellipse(0, 0, 8, 5.5, 0, 0, TAU); g.fill(); g.fillStyle = '#5a5f66'; g.fillRect(-4.5, -5, 1.8, 10); g.fillRect(2.7, -5, 1.8, 10); g.fillStyle = 'rgba(255,230,180,.35)'; g.fillRect(-5, -3, 10, 1.6); }
    else if (kind === 'crate') { g.fillStyle = '#c08a4a'; g.fillRect(-7.5, -7.5, 15, 15); g.strokeStyle = '#6b4424'; g.lineWidth = 1.8; g.strokeRect(-6.6, -6.6, 13.2, 13.2); g.beginPath(); g.moveTo(-6.6, -6.6); g.lineTo(6.6, 6.6); g.stroke(); }
    else if (kind === 'planks') { g.fillStyle = '#d7a868'; for (const y2 of [-5, -0.8, 3.4]) g.fillRect(-9, y2, 18, 3.2); g.fillStyle = '#f7f3e8'; g.fillRect(-4, -4, 8, 8); g.fillStyle = '#3fa35a'; g.fillRect(-1.3, -3.2, 2.6, 6.4); g.fillRect(-3.2, -1.3, 6.4, 2.6); }
    else { g.fillStyle = 'rgba(255,214,90,' + (0.22 + 0.12 * Math.sin(t * 5)) + ')'; g.beginPath(); g.arc(0, 0, 17, 0, TAU); g.fill(); g.fillStyle = '#7a4a1e'; g.fillRect(-10, -7, 20, 14); g.fillStyle = '#9a6228'; g.fillRect(-10, -7, 20, 6); g.fillStyle = '#f2c14e'; g.fillRect(-10, -1.6, 20, 2); g.fillRect(-2.2, -3.6, 4.4, 6); g.fillRect(-10, -7, 2, 14); g.fillRect(8, -7, 2, 14); }
    g.restore();
  };
  // an upgrade's picture, about 30 px across, at 0, 0
  TB.ioIcon = function (g, k) {
    g.save(); g.lineWidth = 2.4; g.lineCap = 'round';
    if (k === 'hull') { for (const y of [-9, -2, 5]) { g.fillStyle = y === -2 ? '#a8743e' : '#c08a52'; g.fillRect(-14, y, 28, 6); g.fillStyle = '#4a2f16'; g.fillRect(-11, y + 2, 2, 2); g.fillRect(9, y + 2, 2, 2); } }
    else if (k === 'cannon' || k === 'range') { g.save(); g.rotate(-0.35); g.fillStyle = '#5d656f'; g.fillRect(-12, -5, k === 'range' ? 28 : 21, k === 'range' ? 8 : 10); g.fillStyle = '#939ca8'; g.fillRect(-12, -5, k === 'range' ? 28 : 21, 2.5); g.restore(); g.fillStyle = '#8a5a32'; g.beginPath(); g.arc(-6, 8, 6, 0, TAU); g.fill(); g.fillStyle = '#4a2f16'; g.beginPath(); g.arc(-6, 8, 2, 0, TAU); g.fill(); }
    else if (k === 'shot') { for (const [x, y, r] of [[-7, 5, 6.5], [7, 5, 6.5], [0, -6, 6.5]]) { g.fillStyle = '#6a737f'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(x - 2, y - 2, 2, 0, TAU); g.fill(); } }
    else if (k === 'reload') { g.strokeStyle = '#f2c14e'; g.beginPath(); g.arc(0, 0, 11, -0.4, 4.6); g.stroke(); g.fillStyle = '#f2c14e'; g.beginPath(); g.moveTo(5, -14); g.lineTo(-2, -15); g.lineTo(1, -7); g.fill(); g.strokeStyle = '#f6ead0'; g.beginPath(); g.moveTo(0, -5); g.lineTo(0, 0); g.lineTo(5, 3); g.stroke(); }
    else if (k === 'sails') { g.fillStyle = '#5c3a1e'; g.fillRect(-2, -14, 3, 28); g.fillStyle = '#f4ecd8'; g.beginPath(); g.moveTo(1, -12); g.quadraticCurveTo(17, -2, 1, 9); g.fill(); g.beginPath(); g.moveTo(-3, -8); g.quadraticCurveTo(-13, -1, -3, 7); g.fill(); }
    else if (k === 'rudder') { g.strokeStyle = '#c08a52'; g.beginPath(); g.arc(0, 0, 8, 0, TAU); g.stroke(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.beginPath(); g.moveTo(Math.cos(a) * 3, Math.sin(a) * 3); g.lineTo(Math.cos(a) * 13, Math.sin(a) * 13); g.stroke(); } }
    else if (k === 'ram') { g.fillStyle = '#9aa4b0'; g.beginPath(); g.moveTo(15, 0); g.lineTo(-8, -11); g.lineTo(-3, 0); g.lineTo(-8, 11); g.fill(); g.fillStyle = '#5c6672'; g.beginPath(); g.moveTo(15, 0); g.lineTo(-8, 11); g.lineTo(-3, 0); g.fill(); }
    else if (k === 'repair') { g.fillStyle = '#8a5a32'; g.save(); g.rotate(0.7); g.fillRect(-2, -4, 4, 18); g.fillStyle = '#8d97a3'; g.fillRect(-9, -11, 18, 8); g.restore(); }
    else { g.strokeStyle = '#d9c27a'; g.beginPath(); g.moveTo(3, -13); g.lineTo(3, 4); g.arc(-3, 4, 6, 0, Math.PI); g.stroke(); g.fillStyle = '#d9c27a'; g.beginPath(); g.moveTo(-9, 5); g.lineTo(-13, -2); g.lineTo(-5, -1); g.fill(); }
    g.restore();
  };

  TB.ioGame = function (api) {
    const { ctx, FONT, SERIF, text, rr, C, kl, kf } = api, inp = ctx.input; let W = api.W, H = api.H; // (K11-P: the picture can change shape; read again each frame)
    const save = IO.cleanSave(ctx.save.get('io', null));
    let M = IO.make({ seed: api.seed == null ? (Date.now() % 1e9) | 0 : api.seed }), me = M.me;
    let t = 0, fx = [], pops = [], feed = [], hits = [], hover = null, banner = null, shake = 0, flash = 0, lootRun = 0, lootT = 0, mouse = !KP.PAD.state.used, god = false, overT = 0, result = null, fightT = 0, crownDone = false, hint = save.seen ? 4 : 16, wasMouse = [0, 0], cardPress = false;
    const cam = { x: me.x, y: me.y, z: 1.3 };
    const isle = M.isles.map((i) => { const R = TB.rng(i.seed), n = 14, pts = Array.from({ length: n }, () => 0.9 + R() * 0.16), palms = Array.from({ length: 2 + Math.floor(i.r / 26) }, () => { const a = R() * TAU, d = Math.sqrt(R()) * i.r * 0.5; return [Math.cos(a) * d, Math.sin(a) * d, 0.75 + R() * 0.5]; }).sort((a, b) => a[1] - b[1]); return { i, pts, palms }; });
    const tone = (freq, dur, type, vol, delay, slide) => ctx.audio.tone({ freq, dur, type: type || 'triangle', vol: vol || 0.06, delay: delay || 0, slide });
    const near = (x, y) => { const d = Math.hypot(x - me.x, y - me.y); return Math.max(0, 1 - d / 620); };
    const seen = (x, y, r) => Math.abs(x - cam.x) < W / 2 / cam.z + r && Math.abs(y - cam.y) < H / 2 / cam.z + r;
    const bump = (n) => { if (!ctx.reduceMotion) shake = Math.min(11, Math.max(shake, n)); };
    const puff = (o) => { if (fx.length < 420) fx.push(Object.assign({ t: 0, life: 0.6, vx: 0, vy: 0, r: 3, col: '#fff' }, o)); };
    const say = (s, col) => { feed.unshift({ s, col: col || C.text, t: 6 }); feed.length = Math.min(feed.length, 4); };
    const nameOf = (id) => { const q = M.byId.get(id); return !q ? 'The sea' : q === me ? 'You' : q.name; };
    // numbers that float up; hits on the same ship close together add up
    function pop(key, n, x, y, col, pre) {
      const p = key && pops.find((q) => q.key === key && q.t < 0.3);
      if (p) { p.n += n; p.t = Math.min(p.t, 0.1); p.x = x; p.y = y; } else pops.push({ key, n, x, y, col, pre: pre || '', t: 0, dx: (Math.random() - 0.5) * 16 });
      if (pops.length > 40) pops.shift();
    }

    /* ---------- steering ---------- */
    function control() {
      const mo = inp.mouse, ls = inp.sticks && inp.sticks.l, ax = inp.axis('left', 'right'), ay = inp.axis('up', 'down');
      if (Math.abs(mo.x - wasMouse[0]) + Math.abs(mo.y - wasMouse[1]) > 3 && !KP.PAD.state.used) mouse = true;
      wasMouse = [mo.x, mo.y];
      if (ls && Math.hypot(ls.x, ls.y) > 0.25) { mouse = false; me.want = Math.atan2(ls.y, ls.x); me.go = Math.min(1, Math.hypot(ls.x, ls.y) + 0.15); }
      else if (!ls && (ax || ay)) { mouse = false; me.want = Math.atan2(ay, ax); me.go = 1; }
      else if (mouse && mo.inside) {
        const dx = (mo.x - W / 2) / cam.z + cam.x - me.x, dy = (mo.y - H / 2) / cam.z + cam.y - me.y, d = Math.hypot(dx, dy), r = me.len * 0.4;
        if (d > r) me.want = Math.atan2(dy, dx);
        me.go = Math.max(0, Math.min(1, (d - r) / 80));
      } else { me.want = null; me.go = mouse ? me.go : IO.SAIL.idle; }
      const on = (id) => inp.isDown(id) || inp.wasPressed(id), onCard = hover && hover.fn, all = (on('click') && !onCard) || on('next') || on('board'); // (a tap shorter than a tick counts too)
      me.fireL = all || on('fireL'); me.fireR = all || on('fireR');
      me.dashOn = inp.isDown('dash') || inp.isDown('cancel');
      // (a press on a card picks it, and that press fires nothing until it is let go)
      if (inp.wasPressed('click')) cardPress = !!onCard; if (cardPress && inp.isDown('click') && !inp.isDown('next') && !inp.isDown('board')) { me.fireL = on('fireL'); me.fireR = on('fireR'); }
      for (let i = 0; i < 3; i++) if (inp.wasPressed('pick' + (i + 1))) choose(i);
      if (inp.wasPressed('click') && onCard && !hover.off) hover.fn();
    }
    function choose(i) { if (IO.choose(M, me, i)) { tone(660, 0.07); tone(990, 0.12, 'triangle', 0.06, 0.06); } }

    /* ---------- what happened ---------- */
    function onEvent(e) {
      const mine = e.id === me.id, v = e.x == null ? 0 : near(e.x, e.y), vis = e.x != null && seen(e.x, e.y, 60);
      if (e.type === 'fire') {
        if (vis) for (let i = 0; i < Math.min(7, 2 + e.n); i++) { const q = M.byId.get(e.id), off = (Math.random() - 0.5) * q.len * 0.6, sp = 20 + Math.random() * 50; puff({ kind: 'smoke', x: e.x + Math.cos(q.a) * off + Math.cos(e.a) * q.beam * 0.6, y: e.y + Math.sin(q.a) * off + Math.sin(e.a) * q.beam * 0.6, vx: Math.cos(e.a) * sp, vy: Math.sin(e.a) * sp, r: 4 + Math.random() * 4, life: 0.6 + Math.random() * 0.4 }); }
        if (v > 0.05) { ctx.audio.noise({ dur: 0.14, vol: (mine ? 0.12 : 0.07 * v) + 0.005 * Math.min(6, e.n), filter: mine ? 900 : 600 }); if (mine) tone(86, 0.14, 'triangle', 0.09, 0, -40); }
        if (mine) bump(1 + e.n * 0.25);
      } else if (e.type === 'hit') {
        if (vis) for (let i = 0; i < 5; i++) puff({ kind: 'chip', x: e.x, y: e.y, vx: (Math.random() - 0.5) * 150, vy: (Math.random() - 0.5) * 150, r: 2 + Math.random() * 2, life: 0.45, col: i % 2 ? '#8a5c34' : '#c99a62' });
        if (e.by === me.id) { tone(220, 0.06, 'square', 0.035, 0, -90); ctx.audio.noise({ dur: 0.06, vol: 0.07, filter: 1800 }); } else if (mine) { ctx.audio.noise({ dur: 0.12, vol: 0.14, filter: 700 }); bump(4); }
      } else if (e.type === 'hurt') {
        if (mine) { pop('me', e.n, e.x, e.y - me.len * 0.4, '#ff7a6a', '-'); flash = Math.min(0.5, flash + 0.12); fightT = 7; }
        else if (e.by === me.id) { const q = M.byId.get(e.id); pop('s' + e.id, e.n, e.x, e.y - q.len * 0.4, '#ffe27a'); fightT = 7; }
      } else if (e.type === 'splash') { if (vis) puff({ kind: 'ring', x: e.x, y: e.y, r: 9, life: 0.5 }); }
      else if (e.type === 'thud') { if (vis) for (let i = 0; i < 4; i++) puff({ kind: 'chip', x: e.x, y: e.y, vx: (Math.random() - 0.5) * 80, vy: (Math.random() - 0.5) * 80, r: 2, life: 0.4, col: '#e3cf9a' }); }
      else if (e.type === 'ram') {
        const q = M.byId.get(e.to), my = mine || q === me;
        if (vis) for (let i = 0; i < 16; i++) puff({ kind: i % 3 ? 'chip' : 'spray', x: e.x, y: e.y, vx: (Math.random() - 0.5) * 240, vy: (Math.random() - 0.5) * 240, r: 2 + Math.random() * 3, life: 0.6, col: i % 2 ? '#6b4426' : '#c99a62' });
        if (v > 0.1) { ctx.audio.noise({ dur: 0.28, vol: my ? 0.24 : 0.1 * v, filter: 420 }); tone(72, 0.2, 'square', my ? 0.09 : 0.03 * v, 0, -30); }
        if (my) bump(9);
        if (mine) banner = banner && banner.big ? banner : { s: 'RAM!', t: 0.8, col: '#ffd166' };
      } else if (e.type === 'crash') { if (vis) for (let i = 0; i < 8; i++) puff({ kind: 'chip', x: e.x, y: e.y, vx: (Math.random() - 0.5) * 120, vy: (Math.random() - 0.5) * 120, r: 2.4, life: 0.5, col: '#e3cf9a' }); if (mine) { ctx.audio.noise({ dur: 0.25, vol: 0.14, filter: 380 }); bump(5); if (e.n >= 1) pop('me', e.n, e.x, e.y - 20, '#ff7a6a', '-'); } }
      else if (e.type === 'loot') {
        if (!mine) return;
        lootRun = lootT > 0 ? Math.min(12, lootRun + 1) : 0; lootT = 1.1;
        tone(520 * Math.pow(1.0595, lootRun), 0.06, 'triangle', 0.05); if (e.kind === 'chest') { ctx.audio.play('coin', { caption: false }); bump(2); }
        pop('loot', e.gold, me.x, me.y - me.len * 0.55 - 6, '#ffd75e', '+'); if (e.kind === 'planks') pop(null, 0, e.x, e.y - 10, '#8fe39b', 'Repaired');
        for (let i = 0; i < 4; i++) puff({ kind: 'spark', x: e.x, y: e.y, vx: (Math.random() - 0.5) * 70, vy: -20 - Math.random() * 50, r: 2, life: 0.4, col: e.kind === 'planks' ? '#8fe39b' : '#ffe08a' });
      } else if (e.type === 'level') {
        if (!mine) return;
        [523, 659, 784].forEach((f, i) => tone(f, 0.1, 'triangle', 0.07, i * 0.06));
        banner = { s: 'LEVEL ' + e.level, t: 1.3, col: '#ffe27a' };
        for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; puff({ kind: 'spark', x: me.x + Math.cos(a) * me.len * 0.5, y: me.y + Math.sin(a) * me.len * 0.5, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60, r: 2.4, life: 0.7, col: '#ffe08a' }); }
      } else if (e.type === 'class') {
        if (!mine) return;
        [392, 523, 659, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.09, 0.15 + i * 0.1));
        const K = IO.CLASSES[e.cls]; banner = { s: K.name.toUpperCase(), sub: 'Your ship has grown: bigger hull, ' + me.guns + ' cannons a side', t: 2.8, col: '#ffd166', big: true };
        bump(6);
        for (let i = 0; i < 26; i++) { const a = Math.random() * TAU, d = Math.random() * me.len; puff({ kind: 'smoke', x: me.x + Math.cos(a) * d * 0.5, y: me.y + Math.sin(a) * d * 0.5, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60, r: 7, life: 0.9 }); }
        if (e.cls === IO.CLASSES.length - 1) ctx.achieve('io-manowar');
      } else if (e.type === 'assist') { if (mine) pop(null, e.gold, e.x, e.y, '#bfe6f2', 'Assist +'); }
      else if (e.type === 'sunk') {
        if (vis) { for (let i = 0; i < 30; i++) { const a = Math.random() * TAU, sp = Math.random() * 170; puff({ kind: i % 4 === 0 ? 'smoke' : 'chip', x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 2 + Math.random() * 4, life: 0.6 + Math.random() * 0.7, col: ['#6b4426', '#c99a62', '#ff9a3a', '#2c180c'][i % 4] }); } puff({ kind: 'ring', x: e.x, y: e.y, r: e.len * 0.9, life: 0.9 }); puff({ kind: 'ring', x: e.x, y: e.y, r: e.len * 0.5, life: 0.6 }); puff({ kind: 'wreck', x: e.x, y: e.y, r: e.len, life: 1.6, cls: IO.classAt(e.level) }); }
        if (v > 0.05) { ctx.audio.noise({ dur: 0.6, vol: 0.2 * v, filter: 340 }); tone(60, 0.5, 'sine', 0.12 * v, 0, -25); }
        if (e.by === me.id) {
          tone(784, 0.12, 'triangle', 0.08, 0.1); tone(1175, 0.2, 'triangle', 0.08, 0.2); bump(7); pop(null, e.bounty, e.x, e.y - 14, '#ffd75e', '+');
          if (!banner || !banner.big) banner = { s: 'SUNK ' + nameOf(e.id).toUpperCase(), sub: '+' + e.bounty + ' gold, and the rest is floating here', t: 2, col: '#9df0b0' };
          ctx.achieve('io-first'); if (e.how === 'ram') ctx.achieve('io-ram');
        }
        if (mine) { ctx.audio.play('lose', { caption: false }); bump(11); say(e.by ? nameOf(e.by) + (e.how === 'ram' ? ' rammed you down' : ' sank you') : 'You went down', '#ff9a8a'); }
        else if (e.by === me.id) say('You sank ' + nameOf(e.id) + ' (level ' + e.level + ')', '#9df0b0'); else if (vis) say(nameOf(e.by) + ' sank ' + nameOf(e.id), C.dim);
      }
    }
    function finish() {
      if (result) return result;
      const r = { gold: Math.round(me.gold), level: me.level, cls: me.cls, sunk: me.sunk, rank: M.over ? M.over.rank : M.rank, time: M.t, by: M.over ? M.over : null };
      r.news = IO.keep(save, r); r.first = save.runs === 1; save.seen = true;
      ctx.save.set('io', save);
      ctx.addProgress('io-sink', r.sunk);
      return (result = r);
    }

    /* ---------- update ---------- */
    function update(dt) { W = api.W; H = api.H;
      t += dt;
      const mo = inp.mouse;
      hover = null; for (const h of hits) if (mo.inside && mo.x >= h.x && mo.y >= h.y && mo.x < h.x + h.w && mo.y < h.y + h.h) { hover = h; break; }
      if (!M.over) { control(); if (god) me.safe = Math.max(me.safe, 0.5); }
      else {
        overT += dt;
        if (overT > 1.3) { finish(); if (inp.wasPressed('click') && hover && hover.fn) { tone(640, 0.04); hover.fn(); return; } if (overT > 1.8 && inp.wasPressed('next')) { api.again(); return; } }
      }
      IO.step(M, M.over ? dt * 0.5 : dt);
      for (const e of M.events) onEvent(e);
      M.events.length = 0;
      if (M.crownT >= IO.KEEP.crown && !crownDone) { crownDone = true; ctx.achieve('io-crown'); } else if (M.crownT > 0 && ctx.progress) ctx.progress('io-crown', M.crownT);
      // wakes
      for (const s of M.ships) if (s.alive && s.v > 24 && seen(s.x, s.y, s.len) && Math.random() < dt * (s.dashing ? 44 : 20)) { const b = (Math.random() - 0.5) * s.beam * 0.7; puff({ kind: 'wake', x: s.x - Math.cos(s.a) * s.len * 0.5 - Math.sin(s.a) * b, y: s.y - Math.sin(s.a) * s.len * 0.5 + Math.cos(s.a) * b, r: 3 + s.beam * 0.16, life: 1.1 + s.len * 0.006 }); }
      // the bow throws water at full sail, and a hurt ship smokes
      for (const s of M.ships) if (s.alive && seen(s.x, s.y, s.len)) { if (s.dashing && Math.random() < dt * 40) { const y = Math.random() < 0.5 ? -1 : 1; puff({ kind: 'spray', x: s.x + Math.cos(s.a) * s.len * 0.42, y: s.y + Math.sin(s.a) * s.len * 0.42, vx: -Math.sin(s.a) * y * 70, vy: Math.cos(s.a) * y * 70, r: 2.5, life: 0.4 }); } if (s.hull < s.max * 0.35 && Math.random() < dt * 9) puff({ kind: 'smoke', x: s.x, y: s.y, vx: 12, vy: -26, r: 5, life: 1, dark: true }); }
      const each = (list) => { for (let i = list.length - 1; i >= 0; i--) if ((list[i].t += dt) > list[i].life) list.splice(i, 1); };
      each(fx); for (const f of fx) { f.x += f.vx * dt; f.y += f.vy * dt; const k = Math.exp(-dt * (f.kind === 'spark' || f.kind === 'spray' ? 2 : 3)); f.vx *= k; f.vy *= k; }
      for (let i = pops.length - 1; i >= 0; i--) if ((pops[i].t += dt) > 1) pops.splice(i, 1);
      for (let i = feed.length - 1; i >= 0; i--) if ((feed[i].t -= dt) <= 0) feed.splice(i, 1);
      if (banner && (banner.t -= dt) <= 0) banner = null;
      shake = Math.max(0, shake - dt * 22); flash = Math.max(0, flash - dt * 1.4); lootT = Math.max(0, lootT - dt); hint = Math.max(0, hint - dt); fightT = Math.max(0, fightT - dt);
      const want = Math.max(0.82, Math.min(1.3, 1.36 - (me.len - 40) * 0.0062)); cam.z += (want - cam.z) * Math.min(1, dt * 1.5);
      const k = Math.min(1, dt * 5), lead = 0.35;
      if (me.alive) { cam.x += (me.x + Math.cos(me.a) * me.v * lead - cam.x) * k; cam.y += (me.y + Math.sin(me.a) * me.v * lead - cam.y) * k; }
    }

    /* ---------- drawing ---------- */
    function drawSea(g, x0, y0, x1, y1) {
      g.fillStyle = '#1d7390'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
      const S = 360;
      for (let y = Math.floor(y0 / S) - 1; y * S < y1 + S; y++) for (let x = Math.floor(x0 / S) - 1; x * S < x1 + S; x++) { const h = hash(x + 91, y + 37); g.fillStyle = h % 3 ? 'rgba(13,74,104,.17)' : 'rgba(74,178,196,.12)'; g.beginPath(); g.ellipse(x * S + h % 300, y * S + (h >>> 9) % 300, 120 + h % 130, 70 + (h >>> 5) % 90, (h % 10) / 5, 0, TAU); g.fill(); }
      const st = 62; g.strokeStyle = 'rgba(206,238,246,.34)'; g.lineWidth = 1.6; g.beginPath();
      for (let y = Math.floor(y0 / st); y * st < y1; y++) for (let x = Math.floor(x0 / st); x * st < x1; x++) { const h = hash(x, y); if (h % 5 < 2) continue; const px = x * st + h % 50, py = y * st + (h >>> 7) % 50 + Math.sin(t * 1.3 + h % 60) * 2, w = 5 + (h >>> 4) % 8; g.moveTo(px, py); g.quadraticCurveTo(px + w * 0.5, py - 3, px + w, py); g.quadraticCurveTo(px + w * 1.5, py - 3, px + w * 2, py); }
      g.stroke();
      // the end of the sea: a ring of surf and dark water beyond
      g.fillStyle = 'rgba(7,30,48,.75)';
      if (x0 < 0) g.fillRect(x0, y0, -x0, y1 - y0); if (x1 > M.w) g.fillRect(M.w, y0, x1 - M.w, y1 - y0);
      if (y0 < 0) g.fillRect(Math.max(0, x0), y0, Math.min(M.w, x1) - Math.max(0, x0), -y0); if (y1 > M.h) g.fillRect(Math.max(0, x0), M.h, Math.min(M.w, x1) - Math.max(0, x0), y1 - M.h);
      if (x0 < 80 || y0 < 80 || x1 > M.w - 80 || y1 > M.h - 80) { g.strokeStyle = 'rgba(230,248,255,' + (0.4 + 0.12 * Math.sin(t * 2)) + ')'; g.lineWidth = 7; g.strokeRect(0, 0, M.w, M.h); g.lineWidth = 2; g.setLineDash([26, 18]); g.strokeRect(34, 34, M.w - 68, M.h - 68); g.setLineDash([]); }
    }
    function drawIsle(g, o) {
      const { i, pts, palms } = o, ring = (k) => { g.beginPath(); pts.forEach((p, n) => { const a = n / pts.length * TAU, a2 = (n + 0.5) / pts.length * TAU, q = (p + pts[(n + 1) % pts.length]) / 2, x = Math.cos(a) * p * i.r * k, y = Math.sin(a) * p * i.r * k; if (!n) { const pz = (pts[pts.length - 1] + p) / 2, az = -0.5 / pts.length * TAU; g.moveTo(Math.cos(az) * pz * i.r * k, Math.sin(az) * pz * i.r * k); } g.quadraticCurveTo(x, y, Math.cos(a2) * q * i.r * k, Math.sin(a2) * q * i.r * k); }); g.closePath(); };
      g.save(); g.translate(i.x, i.y);
      g.fillStyle = 'rgba(90,200,200,.35)'; ring(1.26); g.fill(); g.fillStyle = 'rgba(150,226,216,.4)'; ring(1.13); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2.4; ring(1.06 + 0.015 * Math.sin(t * 1.8 + i.seed)); g.stroke();
      g.fillStyle = '#e8d296'; ring(1); g.fill(); g.strokeStyle = '#c9ab68'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#6fae58'; ring(0.74); g.fill(); g.fillStyle = '#5b9a4a'; ring(0.52); g.fill();
      for (const [x, y, k] of palms) { g.save(); g.translate(x, y); g.scale(k, k); g.fillStyle = 'rgba(20,50,20,.25)'; g.beginPath(); g.ellipse(5, 6, 17, 10, 0, 0, TAU); g.fill(); g.fillStyle = '#7a5632'; g.fillRect(-2, -6, 4, 14); for (let a = 0; a < 6; a++) { g.save(); g.translate(0, -7); g.rotate(a / 6 * TAU + 0.2 + Math.sin(t + x) * 0.04); g.fillStyle = a % 2 ? '#3f8a3c' : '#4fa048'; g.beginPath(); g.ellipse(10, 0, 11, 4, 0.12, 0, TAU); g.fill(); g.restore(); } g.restore(); }
      g.restore();
    }
    function drawFx(g, under) {
      for (const f of fx) {
        const k = f.t / f.life, low = f.kind === 'wake' || f.kind === 'ring' || f.kind === 'wreck';
        if (low !== under || !seen(f.x, f.y, 60)) continue;
        if (f.kind === 'wake') { g.fillStyle = 'rgba(220,244,250,' + 0.3 * (1 - k) + ')'; g.beginPath(); g.arc(f.x, f.y, f.r * (0.6 + k * 1.3), 0, TAU); g.fill(); }
        else if (f.kind === 'ring') { g.strokeStyle = 'rgba(255,255,255,' + 0.8 * (1 - k) + ')'; g.lineWidth = 2; g.beginPath(); g.arc(f.x, f.y, 2 + f.r * k, 0, TAU); g.stroke(); }
        else if (f.kind === 'wreck') { g.save(); g.globalAlpha = 0.6 * (1 - k); g.translate(f.x, f.y); g.scale(1 - k * 0.3, 1 - k * 0.3); g.fillStyle = '#3a2412'; g.beginPath(); g.ellipse(0, 0, f.r * 0.45, f.r * 0.18, 0.4, 0, TAU); g.fill(); g.restore(); }
        else if (f.kind === 'smoke') { g.fillStyle = f.dark ? 'rgba(50,50,56,' + 0.5 * (1 - k) + ')' : 'rgba(240,240,236,' + 0.6 * (1 - k) + ')'; g.beginPath(); g.arc(f.x, f.y, f.r * (0.7 + k * 1.7), 0, TAU); g.fill(); }
        else if (f.kind === 'spray') { g.fillStyle = 'rgba(225,246,255,' + 0.9 * (1 - k) + ')'; g.beginPath(); g.arc(f.x, f.y, f.r, 0, TAU); g.fill(); }
        else { g.globalAlpha = 1 - k; g.fillStyle = f.col; g.fillRect(f.x - f.r / 2, f.y - f.r / 2, f.r, f.r); g.globalAlpha = 1; }
      }
    }
    // how a ship compares with yours: green weaker, pale even, red stronger
    const rate = (s) => { const r = IO.power(s) / IO.power(me); return r > 1.3 ? '#ff8a78' : r < 0.75 ? '#a8ecb0' : '#fdf3d8'; };
    function drawWorld(g) {
      const vw = W / 2 / cam.z, vh = H / 2 / cam.z;
      g.save();
      if (shake > 0.2 && !ctx.reduceMotion) g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      g.translate(W / 2, H / 2); g.scale(cam.z, cam.z); g.translate(-cam.x, -cam.y);
      drawSea(g, cam.x - vw - 12, cam.y - vh - 12, cam.x + vw + 12, cam.y + vh + 12);
      drawFx(g, true);
      for (const o of isle) if (seen(o.i.x, o.i.y, o.i.r * 1.4)) drawIsle(g, o);
      for (const l of M.loot) if (seen(l.x, l.y, 24)) { if (l.life < 5) g.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(l.life * 4)); TB.ioDrawLoot(g, l.kind, l.x, l.y, t, l.id); g.globalAlpha = 1; }
      // your cannons' arcs: clear at first, then only a hint; and who each side would hit
      if (me.alive && !M.over) for (const side of [-1, 1]) {
        const ready = (side < 0 ? me.rl : me.rr) <= 0, at = IO.aimAt(M, me, side), base = me.a + side * Math.PI / 2, al = hint > 0 ? 0.11 : at ? 0.09 : 0.04;
        g.fillStyle = 'rgba(255,244,200,' + (ready ? al : al * 0.4) + ')'; g.beginPath(); g.moveTo(me.x, me.y); g.arc(me.x, me.y, me.range, base - IO.GUN.arc, base + IO.GUN.arc); g.closePath(); g.fill();
        if (at) { const r = at.q.len * 0.62 + 4; g.strokeStyle = ready ? 'rgba(255,220,110,.95)' : 'rgba(255,255,255,.35)'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + t * 0.8; g.beginPath(); g.arc(at.q.x, at.q.y, r, a, a + 0.7); g.stroke(); } }
      }
      for (const s of M.ships) {
        if (!s.alive || !seen(s.x, s.y, s.len + 30)) continue;
        g.save(); g.translate(s.x, s.y);
        if (s.safe > 0) { g.strokeStyle = 'rgba(200,240,255,' + (0.5 + 0.3 * Math.sin(t * 8)) + ')'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, s.len * 0.66, 0, TAU); g.stroke(); }
        g.rotate(s.a); TB.ioDrawShip(g, s, t); g.restore();
      }
      for (const b of M.shots) if (seen(b.x, b.y, 12)) { g.fillStyle = 'rgba(4,28,42,.35)'; g.beginPath(); g.arc(b.x + 3, b.y + 5, 3.2, 0, TAU); g.fill(); g.strokeStyle = b.by === me.id ? 'rgba(255,236,170,.5)' : 'rgba(255,150,130,.45)'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(b.x - b.vx * 0.045, b.y - b.vy * 0.045); g.lineTo(b.x, b.y); g.stroke(); g.fillStyle = b.by === me.id ? '#2a2418' : '#3a0f0a'; g.beginPath(); g.arc(b.x, b.y, 3 + b.dmg * 0.06, 0, TAU); g.fill(); }
      drawFx(g, false);
      // names, levels and hulls (drawn the same size at any zoom)
      const lead = M.board[0];
      for (const s of M.ships) {
        if (!s.alive || !seen(s.x, s.y, 80)) continue;
        g.save(); g.translate(s.x, s.y - s.len * 0.5 - 10); g.scale(1 / cam.z, 1 / cam.z);
        const bw = 34 + s.len * 0.28, k = s.hull / s.max;
        if (s !== me) { g.lineWidth = 3; g.strokeStyle = 'rgba(6,26,38,.75)'; g.font = FONT(12, 800); g.textAlign = 'center'; g.textBaseline = 'middle'; const n = s.name + '  ' + s.level; g.strokeText(n, 0, -8); g.fillStyle = rate(s); g.fillText(n, 0, -8); }
        if (s === me || k < 0.999) { g.fillStyle = 'rgba(6,26,38,.75)'; g.fillRect(-bw / 2 - 1, 0, bw + 2, 6); g.fillStyle = k > 0.5 ? '#7fd15a' : k > 0.25 ? '#f2b84e' : '#ff6a5a'; g.fillRect(-bw / 2, 1, bw * Math.max(0, k), 4); }
        if (s === lead) crown(g, 0, s === me ? -12 : -24, 1);
        g.restore();
      }
      for (const p of pops) { const k = p.t; g.save(); g.translate(p.x + p.dx, p.y - k * 30); g.scale(1 / cam.z, 1 / cam.z); g.globalAlpha = Math.min(1, (1 - k) * 2); const s = p.pre + (p.n ? (p.pre === '+' || p.pre === '-' || !p.pre || /\+$/.test(p.pre) ? '' : ' ') + Math.round(p.n) : ''), sz = 13 + Math.min(9, p.n * 0.12) + (k < 0.12 ? (0.12 - k) * 60 : 0); g.lineWidth = 3.4; g.strokeStyle = 'rgba(10,18,26,.8)'; g.font = FONT(sz, 900); g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeText(s, 0, 0); g.fillStyle = p.col; g.fillText(s, 0, 0); g.restore(); }
      g.restore();
    }
    function crown(g, x, y, k) { g.save(); g.translate(x, y); g.scale(k, k); g.fillStyle = '#ffd14a'; g.beginPath(); g.moveTo(-9, 5); g.lineTo(-10, -5); g.lineTo(-4, 0); g.lineTo(0, -8); g.lineTo(4, 0); g.lineTo(10, -5); g.lineTo(9, 5); g.closePath(); g.fill(); g.strokeStyle = '#8a5a12'; g.lineWidth = 1.2; g.stroke(); g.restore(); }
    const glass = (g, x, y, w, h, r) => { rr(g, x, y, w, h, r || 8); g.fillStyle = 'rgba(12,26,36,.72)'; g.fill(); g.lineWidth = 1; g.strokeStyle = 'rgba(255,255,255,.12)'; g.stroke(); };
    const bar = (g, x, y, w, h, k, col) => { rr(g, x, y, w, h, h / 2); g.fillStyle = 'rgba(0,0,0,.45)'; g.fill(); const f = Math.max(0, Math.min(1, k)) * w; if (f > h) { rr(g, x, y, f, h, h / 2); g.fillStyle = col; g.fill(); } else if (f > 0.5) { g.fillStyle = col; g.fillRect(x + 1, y + 1, f, h - 2); } };
    const cut = (g, s, w, font) => { g.font = font; if (g.measureText(s).width <= w) return s; while (s.length > 1 && g.measureText(s + '…').width > w) s = s.slice(0, -1); return s + '…'; };
    const clock = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
    function drawHud(g) {
      hits = [];
      // edges go red when you are hurt or nearly sunk
      const low = me.alive && me.hull < me.max * 0.3 ? 0.18 + 0.1 * Math.sin(t * 6) : 0, red = Math.max(flash, low);
      if (red > 0.02) { const gr = g.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, W * 0.62); gr.addColorStop(0, 'rgba(200,30,20,0)'); gr.addColorStop(1, 'rgba(200,30,20,' + red + ')'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
      // top left: the run so far
      glass(g, 10, 10, 178, 46);
      g.fillStyle = '#ffd14a'; g.beginPath(); g.arc(27, 27, 8, 0, TAU); g.fill(); g.strokeStyle = '#8a5a12'; g.lineWidth = 1.5; g.stroke();
      text(g, String(Math.round(me.gold)), 42, 27, FONT(18, 900), '#ffe9b0');
      text(g, me.sunk + ' sunk', 178, 23, FONT(12, 800), C.text, 'right'); text(g, clock(M.t), 178, 43, FONT(11, 700), C.dim, 'right');
      text(g, M.rank ? (M.rank === 1 ? 'Top of the list!' : 'Rank ' + M.rank + ' of ' + M.board.length) : '', 20, 44, FONT(11, 800), M.rank === 1 ? '#ffd14a' : C.dim);
      feed.forEach((f, i) => { g.globalAlpha = Math.min(1, f.t) * (i ? 0.75 : 1); g.font = FONT(12, 800); const s = cut(g, f.s, 250, FONT(12, 800)); g.lineWidth = 3; g.strokeStyle = 'rgba(6,26,38,.7)'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.strokeText(s, 14, 72 + i * 18); text(g, s, 14, 72 + i * 18, FONT(12, 800), f.col); g.globalAlpha = 1; });
      // top right: the list (left of the Pause button's corner)
      const rows = M.board.slice(0, 7), mineIn = rows.includes(me), n = rows.length + (mineIn || !me.alive ? 0 : 1), lx = W - 186, ly = 46, lw = 176;
      glass(g, lx, ly, lw, 24 + n * 17 + 4);
      text(g, 'RICHEST CAPTAINS', lx + 10, ly + 13, FONT(10, 900), C.dim);
      rows.concat(mineIn || !me.alive ? [] : [me]).forEach((s, i) => { const y = ly + 32 + i * 17, r = M.board.indexOf(s) + 1; if (s === me) { g.fillStyle = 'rgba(255,209,74,.16)'; g.fillRect(lx + 3, y - 8, lw - 6, 16); } g.fillStyle = IO.COLORS[s.color]; g.fillRect(lx + 28, y - 4, 8, 8); text(g, String(r), lx + 22, y, FONT(11, 800), C.dim, 'right'); text(g, cut(g, s.name, 82, FONT(11, s === me ? 900 : 700)), lx + 41, y, FONT(11, s === me ? 900 : 700), s === me ? '#ffe9b0' : C.text); text(g, String(Math.round(s.gold)), lx + lw - 9, y, FONT(11, 800), '#ffd98a', 'right'); });
      // bottom right: the map
      const mw = 112, mx = W - mw - 10, my = H - mw - 10, k = mw / M.w;
      glass(g, mx - 4, my - 4, mw + 8, mw + 8); g.fillStyle = '#155f7c'; g.fillRect(mx, my, mw, mw);
      g.fillStyle = '#d8c488'; for (const i of M.isles) { g.beginPath(); g.arc(mx + i.x * k, my + i.y * k, Math.max(1.4, i.r * k), 0, TAU); g.fill(); }
      g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 1; g.save(); g.beginPath(); g.rect(mx, my, mw, mw); g.clip(); g.strokeRect(mx + (cam.x - W / 2 / cam.z) * k, my + (cam.y - H / 2 / cam.z) * k, W / cam.z * k, H / cam.z * k); g.restore();
      for (const s of M.board) { if (s === me) continue; g.fillStyle = s === M.board[0] ? '#ffd14a' : rate(s) === '#ff8a78' ? '#ff8a78' : '#cfe6ee'; const r = s === M.board[0] ? 2.4 : 1.5; g.fillRect(mx + s.x * k - r, my + s.y * k - r, r * 2, r * 2); }
      if (me.alive) { g.save(); g.translate(mx + me.x * k, my + me.y * k); g.rotate(me.a); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(6, 0); g.lineTo(-4, -3.6); g.lineTo(-4, 3.6); g.fill(); g.restore(); }
      if (!M.over) { drawShipPanel(g); drawCards(g); }
      if (banner) { const a = Math.min(1, banner.t * 3); g.save(); g.globalAlpha = a; g.textAlign = 'center'; g.textBaseline = 'middle'; const y = banner.big ? 118 : 106, f = SERIF(banner.big ? 44 : 28); g.font = f; g.lineWidth = 6; g.strokeStyle = 'rgba(8,24,34,.75)'; g.strokeText(banner.s, W / 2, y); text(g, banner.s, W / 2, y, f, banner.col, 'center'); if (banner.sub) { g.font = FONT(14, 800); g.lineWidth = 4; g.strokeText(banner.sub, W / 2, y + (banner.big ? 36 : 26)); text(g, banner.sub, W / 2, y + (banner.big ? 36 : 26), FONT(14, 800), '#fff6dc', 'center'); } g.restore(); }
      if (hint > 0 && !M.over) {
        const s = [KP.PAD.state.used ? 'Sail with the left stick' : kf('Point where you want to sail, or use {up+left+down+right}'), kf('{click} or {next} fires both sides ({fireL} left, {fireR} right) · {dash} or {cancel}: full sail'), 'Collect what floats, sink who you can (green names are weaker, red ones stronger), and grow'];
        g.save(); g.globalAlpha = Math.min(1, hint); g.font = FONT(12, 800); const w = Math.max(...s.map((x) => g.measureText(x).width)) + 28, z = Math.min(1, (W < 900 ? W - 20 : 566) / w); g.translate(W / 2, W < 900 ? H - 150 - 66 * z : 10); /* (K11-P: narrow: above the hull bar, clear of the corners) */ g.scale(z, z); glass(g, -w / 2, 0, w, 66, 10); s.forEach((x, i) => text(g, x, 0, 16 + i * 17, FONT(12, i === 2 ? 700 : 800), i === 2 ? C.dim : '#fff6dc', 'center')); g.restore();
      }
    }
    function drawShipPanel(g) {
      const w = 372, x = W / 2 - w / 2, y = H - 66;
      glass(g, x, y, w, 58, 12);
      const K = IO.CLASSES[me.cls], nx = IO.CLASSES[me.cls + 1];
      text(g, 'Level ' + me.level, x + 14, y + 14, FONT(13, 900), '#ffe27a'); g.font = FONT(13, 900); const lw = g.measureText('Level ' + me.level).width;
      text(g, K.name, x + 22 + lw, y + 14, FONT(13, 800), C.text); if (nx) text(g, nx.name + ' at level ' + nx.at, x + w - 14, y + 14, FONT(11, 700), C.dim, 'right');
      bar(g, x + 14, y + 23, w - 28, 12, me.hull / me.max, me.hull > me.max * 0.5 ? '#6cc24a' : me.hull > me.max * 0.25 ? '#f2b84e' : '#ff6a5a'); text(g, Math.ceil(me.hull) + ' / ' + me.max, W / 2, y + 29.5, FONT(10, 900), '#ffffff', 'center');
      bar(g, x + 14, y + 38, w - 28, 6, me.level >= IO.LEVEL.max ? 1 : me.xp / IO.need(me.level), '#ffd14a');
      bar(g, x + 14, y + 47, 110, 5, me.dash / IO.SAIL.dash.full, me.tired ? '#7d8790' : '#7fd3ee'); text(g, 'Full sail ' + kl('dash', true), x + 130, y + 49.5, FONT(10, 800), me.tired ? '#8a949c' : C.dim);
      for (const [side, r, bx] of [['L', me.rl, x + w - 120], ['R', me.rr, x + w - 64]]) { const ok = r <= 0; bar(g, bx, y + 47, 36, 5, 1 - r / me.reloadT, ok ? '#ffd14a' : '#c98a4a'); text(g, kl('fire' + side, true), bx + 41, y + 49.5, FONT(10, 900), ok ? '#ffe9b0' : C.dim); }
    }
    function drawCards(g) {
      if (!me.offer) return;
      const n = me.offer.length, cw = 190, gap = 6, ch = 60, y0 = H - 10 - n * ch - (n - 1) * gap; // (down the left side: the middle is where you look)
      text(g, me.points > 1 ? 'Pick an upgrade (' + me.points + ' to pick)' : 'Pick an upgrade', 14, y0 - 12, FONT(13, 900), '#ffe27a');
      me.offer.forEach((k, i) => {
        const U = IO.UPGRADES[k], x = 10, y = y0 + i * (ch + gap), on = hover && hover.id === 'card' + i;
        rr(g, x, y, cw, ch, 10); g.fillStyle = on ? 'rgba(62,48,26,.96)' : 'rgba(18,32,42,.9)'; g.fill(); g.lineWidth = on ? 2.4 : 1.4; g.strokeStyle = on ? '#ffd14a' : 'rgba(255,209,74,.45)'; g.stroke();
        g.save(); g.translate(x + 26, y + ch / 2); TB.ioIcon(g, k); g.restore();
        text(g, U.name, x + 50, y + 14, FONT(13, 900), '#fff6dc');
        const ws = U.info.split(' '), lines = ['']; g.font = FONT(11, 600); for (const w of ws) { const s = lines[lines.length - 1], s2 = s ? s + ' ' + w : w; if (g.measureText(s2).width > cw - 60 && s) lines.push(w); else lines[lines.length - 1] = s2; }
        lines.slice(0, 2).forEach((s, j) => text(g, s, x + 50, y + 29 + j * 12, FONT(11, 600), C.dim));
        for (let j = 0; j < U.max; j++) { g.fillStyle = j < me.up[k] ? '#ffd14a' : 'rgba(255,255,255,.16)'; g.fillRect(x + 50 + j * 9, y + ch - 8, 7, 4); }
        const ks = kl('pick' + (i + 1), true); if (ks) { g.font = FONT(10, 900); const kw = g.measureText(ks).width + 10; rr(g, x + cw - kw - 6, y + 6, kw, 15, 5); g.fillStyle = 'rgba(255,209,74,.2)'; g.fill(); text(g, ks, x + cw - 6 - kw / 2, y + 14, FONT(10, 900), '#ffe27a', 'center'); }
        hits.push({ id: 'card' + i, x, y, w: cw, h: ch, fn: () => choose(i) });
      });
    }
    function drawResult(g) {
      const k = Math.min(1, (overT - 1.3) * 3), r = result, w = 480, x = W / 2 - w / 2, y = 70 - (1 - k) * 20, h = 400;
      g.save(); g.globalAlpha = k; g.fillStyle = 'rgba(6,18,28,.5)'; g.fillRect(0, 0, W, H);
      rr(g, x, y, w, h, 14); g.fillStyle = 'rgba(30,22,16,.96)'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#7a5228'; g.stroke();
      text(g, 'Sunk!', W / 2, y + 42, SERIF(38), '#ffb4a8', 'center');
      const b = r.by; text(g, b && b.by ? (b.how === 'ram' ? 'Rammed by ' : 'Sunk by ') + b.by + ' (level ' + b.byLevel + ')' : 'The sea took your ship', W / 2, y + 76, FONT(14, 700), C.dim, 'center');
      g.save(); g.translate(x + 92, y + 190); g.rotate(-0.5); { const z = Math.min(2.6, 128 / me.len); g.scale(z, z); } TB.ioDrawShip(g, Object.assign({}, me, { a: 0, v: me.speed * 0.5, hitT: 0 }), t, { calm: true }); g.restore();
      text(g, IO.CLASSES[r.cls].name, x + 92, y + 290, FONT(13, 800), C.text, 'center');
      const rows = [['gold', 'Gold', r.gold, save.best], ['level', 'Level', r.level, save.level], ['sunk', 'Ships sunk', r.sunk, save.sunk], ['rank', 'Rank', r.rank ? '#' + r.rank : '-', save.rank ? '#' + save.rank : '-'], ['time', 'Time afloat', clock(r.time), clock(save.time)]];
      text(g, 'This run', x + 350, y + 110, FONT(11, 800), C.dim, 'right'); text(g, 'Best', x + w - 28, y + 110, FONT(11, 800), C.dim, 'right');
      rows.forEach(([id, label, v, best], i) => { const yy = y + 138 + i * 34, nw = r.news.includes(id); g.fillStyle = nw ? 'rgba(255,209,74,.14)' : 'rgba(255,255,255,.04)'; rr(g, x + 180, yy - 14, w - 200, 28, 6); g.fill(); text(g, label, x + 192, yy, FONT(14, 700), C.text); text(g, String(v), x + 350, yy, FONT(16, 900), nw ? '#ffd14a' : '#fff6dc', 'right'); text(g, nw ? '★ NEW' : String(best), x + w - 28, yy, FONT(nw ? 12 : 13, 800), nw ? '#ffd14a' : C.dim, 'right'); });
      const btn = (bx, label, fn, main) => { const on = hover && hover.id === label, by = y + h - 64; rr(g, bx, by, 200, 46, 9); g.fillStyle = main ? (on ? '#ffe08a' : C.gold) : on ? '#5a4432' : '#47362a'; g.fill(); g.lineWidth = 2; g.strokeStyle = main ? '#8a5a12' : '#7a5228'; g.stroke(); text(g, label, bx + 100, by + 24, FONT(17, 900), main ? '#3a2410' : C.text, 'center'); if (k >= 1) hits.push({ id: label, x: bx, y: by, w: 200, h: 46, fn, primary: main }); };
      btn(x + 30, 'Sail again', () => api.again(), true); btn(x + w - 230, 'Menu', () => api.exit());
      g.restore();
    }
    function render(g) { W = api.W; H = api.H; drawWorld(g); drawHud(g); if (M.over && result) drawResult(g); }

    return {
      update, render, get hits() { return hits; }, get over() { return !!M.over; }, get fighting() { return fightT > 0 && !M.over; }, get M() { return M; }, get result() { return result; }, finish, choose,
      // (K5-M) on the results the d-pad jumps between the buttons; while sailing it steers
      spots: () => (M.over ? hits : null),
      padItems: (b) => (b === 8 && me.offer ? { title: 'Upgrade', items: me.offer.map((k, i) => ['pick' + (i + 1), IO.UPGRADES[k].name]) } : null),
      dev: () => [
        { label: 'Level up', fn: () => { IO.earn(M, me, IO.need(me.level) - me.xp); return 'Level ' + me.level; } },
        { label: 'Five levels up', fn: () => { for (let i = 0; i < 5 && me.level < IO.LEVEL.max; i++) IO.earn(M, me, IO.need(me.level) - me.xp); return 'Level ' + me.level; } },
        { label: god ? 'God mode: off' : 'God mode: on', info: 'nothing can hurt you until you fire', fn: () => { god = !god; return god ? 'Nothing can hurt you' : 'Back to normal'; } },
        { label: 'Sink the nearest ship', fn: () => { const q = M.ships.filter((s) => s !== me && s.alive).sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0]; if (!q) return 'Nobody about'; q.safe = 0; IO._hurt(M, q, q.max * 2, me, 'shot'); return 'Sank ' + q.name; } },
        { label: 'Sink my ship', fn: () => { me.safe = 0; god = false; IO._hurt(M, me, me.max * 2, M.board.find((s) => s !== me) || null, 'shot'); return 'Glug'; } },
      ],
    };
  };
})();
