/* Honeycut - the screen: menu, the 40 levels, Endless, results, and every drawing. Rules: sim.js. Numbers: data.js. */
(function () {
  'use strict';
  const HC = window.HC, ID = 'honeycut', B = HC.BOX, TAU = Math.PI * 2;
  let W = 960, H = 600; // (K11-T: taller than wide when a phone is held upright)
  const slimW = (h, min) => Math.max(min, Math.round(h / Math.max(1, (+globalThis.innerHeight - 150) / +globalThis.innerWidth || 1.78))); // (how wide to draw so a page h high fits)
  const kf = (s) => KP.input.fill(s, ID), cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const INK = '#4a2a12', SOFT = '#8a6038', CREAM = '#fff6e2', HONEY = '#f2a516', RED = '#c43b32', SER = 'Georgia, "Palatino Linotype", serif';
  const F = (px, w) => (w || 700) + ' ' + px + 'px ' + SER;
  const tx = (g, s, x, y, px, col, al, w) => { g.font = F(px, w); g.fillStyle = col; g.textAlign = al || 'left'; g.textBaseline = 'middle'; g.fillText(s, x, y); };
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const path = (g, P, dx, dy) => { g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x + (dx || 0), y + (dy || 0)) : g.moveTo(x + (dx || 0), y + (dy || 0)))); g.closePath(); };
  let rematch = null; // Restart in the pause menu starts the same thing again
  KP.on('game:exit', () => { rematch = null; });

  /* ---------- drawings ---------- */
  function star(g, x, y, r, on) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fillStyle = on ? '#f6b51e' : 'rgba(90,50,20,.16)'; g.fill(); if (on) { g.strokeStyle = '#b87407'; g.lineWidth = Math.max(1, r * 0.1); g.stroke(); } }
  function knife(g, x, y, s, on) { g.save(); g.translate(x, y); g.rotate(-0.5); g.globalAlpha *= on ? 1 : 0.22; g.fillStyle = '#8a4f24'; rr(g, -s, -s * 0.16, s * 0.8, s * 0.32, s * 0.1); g.fill(); g.fillStyle = '#e6ebef'; g.beginPath(); g.moveTo(-s * 0.2, -s * 0.2); g.lineTo(s * 0.9, -s * 0.2); g.quadraticCurveTo(s * 1.15, 0, s * 0.8, s * 0.22); g.lineTo(-s * 0.2, s * 0.22); g.closePath(); g.fill(); g.strokeStyle = '#8d99a3'; g.lineWidth = 1; g.stroke(); g.restore(); }
  const COAT = { bumble: ['#f7c331', '#3a2410'], wasp: ['#ffdf3a', '#1d1a16'], queen: ['#e79b2c', '#5a2c12'], dozer: ['#b9c3e8', '#3b4270'], dizzy: ['#f29ac0', '#6a2450'], busy: ['#8fd06a', '#24501c'] };
  function bee(g, b, t, still) {
    const r = b.r, [c, d] = COAT[b.kind], left = Math.cos(b.a) < 0, flap = still || b.nap ? 0.25 : Math.sin(t * 60 + b.ph * 5);
    g.save(); g.fillStyle = 'rgba(60,30,10,.22)'; g.beginPath(); g.ellipse(b.x + 3, b.y + r * 0.9 + 5, r * 0.9, r * 0.32, 0, 0, TAU); g.fill();
    g.translate(b.x, b.y - (b.nap ? 0 : 2)); g.scale(left ? -1 : 1, 1); g.rotate(cl(Math.sin(b.a) * 0.4, -0.4, 0.4));
    g.fillStyle = 'rgba(235,248,255,.85)'; g.strokeStyle = 'rgba(120,150,180,.6)'; g.lineWidth = 1; for (const q of [-0.35, 0.25]) { g.save(); g.translate(q * r * 0.5, -r * 0.5); g.rotate(q - 0.2 + flap * 0.35); g.beginPath(); g.ellipse(0, -r * 0.55, r * 0.36, r * 0.7, 0, 0, TAU); g.fill(); g.stroke(); g.restore(); }
    const bw = b.kind === 'wasp' ? 1.15 : 1; g.beginPath(); g.ellipse(0, 0, r * bw, r * (b.kind === 'wasp' ? 0.62 : 0.8), 0, 0, TAU); g.fillStyle = c; g.fill(); g.save(); g.clip(); g.fillStyle = d; for (const x of [-0.62, -0.12]) g.fillRect(x * r, -r, r * 0.26, r * 2); g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.ellipse(0, -r * 0.5, r, r * 0.3, 0, 0, TAU); g.fill(); g.restore(); g.strokeStyle = d; g.lineWidth = 1.6; g.beginPath(); g.ellipse(0, 0, r * bw, r * (b.kind === 'wasp' ? 0.62 : 0.8), 0, 0, TAU); g.stroke();
    g.fillStyle = d; g.beginPath(); g.moveTo(-r * bw, -r * 0.13); g.lineTo(-r * (bw + 0.35), 0); g.lineTo(-r * bw, r * 0.13); g.closePath(); g.fill();
    g.strokeStyle = d; g.lineWidth = 1.4; g.beginPath(); g.moveTo(r * 0.7, -r * 0.5); g.quadraticCurveTo(r * 0.9, -r * 1.1, r * 1.2, -r * 0.95); g.stroke();
    if (b.nap) { g.beginPath(); g.arc(r * 0.58, -r * 0.1, r * 0.16, 0.2, Math.PI - 0.2); g.stroke(); } else { g.fillStyle = '#fff'; g.beginPath(); g.arc(r * 0.58, -r * 0.14, r * 0.23, 0, TAU); g.fill(); g.fillStyle = '#201208'; g.beginPath(); g.arc(r * 0.65, -r * 0.12, r * 0.12, 0, TAU); g.fill(); }
    if (b.kind === 'queen') { g.fillStyle = '#ffe16a'; g.strokeStyle = '#a86c08'; g.beginPath(); g.moveTo(r * 0.1, -r * 0.7); g.lineTo(r * 0.1, -r * 1.15); g.lineTo(r * 0.3, -r * 0.9); g.lineTo(r * 0.45, -r * 1.2); g.lineTo(r * 0.6, -r * 0.88); g.lineTo(r * 0.8, -r * 1.05); g.lineTo(r * 0.72, -r * 0.55); g.closePath(); g.fill(); g.stroke(); }
    if (b.kind === 'dizzy') { g.strokeStyle = '#6a2450'; g.beginPath(); for (let i = 0; i < 16; i++) g.lineTo(-r * 0.1 + Math.cos(i * 0.6 + t * 4) * i * r * 0.02, -r * 1.25 + Math.sin(i * 0.6 + t * 4) * i * r * 0.02); g.stroke(); }
    g.restore();
    if (b.nap) { const k = (t * 0.8 + b.ph) % 1; g.globalAlpha = 1 - k; tx(g, 'z', b.x + r * 0.7 + k * 8, b.y - r - k * 16, 14, '#3b4270', 'center'); g.globalAlpha = 1; }
  }
  // the table: a checked cloth, drawn once
  function cloth() {
    const o = pads(), l = o.l, u = o.t, c = document.createElement('canvas'), w2 = W + o.l + o.r, h2 = H + o.t + o.b; c.width = w2; c.height = h2; const g = c.getContext('2d'); g.translate(l % 80, u % 80); // (K11-W: to every edge of the screen)
    return sew(c, g, w2, h2);
  }
  let pads = () => ({ l: 0, t: 0, r: 0, b: 0 }); // (the room round the picture, whole pixels)
  function sew(c, g, W, H) {
    g.fillStyle = '#f6ecd6'; g.fillRect(-80, -80, W + 80, H + 80); g.fillStyle = 'rgba(214,120,70,.20)'; for (let x = -80; x < W; x += 80) g.fillRect(x, -80, 40, H + 80); for (let y = -80; y < H; y += 80) g.fillRect(-80, y, W + 80, 40);
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; for (let x = -80; x < W; x += 8) { g.beginPath(); g.moveTo(x, -80); g.lineTo(x, H); g.stroke(); }
    return c;
  }
  function comb(g) { g.beginPath(); const s = 17; for (let j = 0, y = B.y - 340; y < B.y + 340; j++, y += s * 1.5) for (let x = B.x - 420 + (j % 2) * s * 0.866; x < B.x + 420; x += s * 1.732) for (let i = 0; i < 3; i++) { const a = i * 1.0472 + 0.5236, b = a + 1.0472; g.moveTo(x + Math.cos(a) * s, y + Math.sin(a) * s); g.lineTo(x + Math.cos(b) * s, y + Math.sin(b) * s); } g.stroke(); }
  // one piece of cake: its side, its top, and the honey on it
  function piece(g, P, stale, low) {
    const D = 22; g.fillStyle = 'rgba(70,35,10,.22)'; path(g, P, 7, D + 9); g.fill();
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; if (b[0] >= a[0]) continue; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(b[0], b[1] + D); g.lineTo(a[0], a[1] + D); g.closePath(); g.fillStyle = stale ? '#a98a5c' : '#d08a3c'; g.fill(); g.beginPath(); g.moveTo(a[0], a[1] + D * 0.45); g.lineTo(b[0], b[1] + D * 0.45); g.lineTo(b[0], b[1] + D * 0.62); g.lineTo(a[0], a[1] + D * 0.62); g.closePath(); g.fillStyle = stale ? '#d9c9a4' : '#fff0cf'; g.fill(); }
    path(g, P); g.fillStyle = stale ? '#cdb487' : '#f8c65a'; g.fill();
    if (!low) { g.save(); path(g, P); g.clip(); g.strokeStyle = stale ? 'rgba(110,80,40,.2)' : 'rgba(205,125,10,.30)'; g.lineWidth = 1.4; comb(g); const gr = g.createRadialGradient(B.x - 90, B.y - 120, 20, B.x, B.y, 380); gr.addColorStop(0, 'rgba(255,255,235,.5)'); gr.addColorStop(1, 'rgba(200,110,10,.12)'); g.fillStyle = gr; g.fillRect(B.x - 420, B.y - 320, 840, 640); g.restore(); }
    path(g, P); g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = stale ? '#7e6238' : '#b8701a'; g.stroke();
  }
  function berry(g, b, t) { g.save(); g.translate(b.x, b.y + Math.sin(t * 3) * 1.5); g.fillStyle = b.gold ? '#ffcf2e' : '#d9303a'; g.strokeStyle = b.gold ? '#a86c08' : '#7d1119'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, 12); g.bezierCurveTo(-13, 3, -11, -9, 0, -7); g.bezierCurveTo(11, -9, 13, 3, 0, 12); g.fill(); g.stroke(); g.fillStyle = '#4f9a3c'; for (const q of [-0.8, 0, 0.8]) { g.save(); g.rotate(q); g.beginPath(); g.ellipse(0, -9, 2.6, 5, 0, 0, TAU); g.fill(); g.restore(); } g.fillStyle = 'rgba(255,245,210,.9)'; for (const [x, y] of [[-4, -1], [3, 0], [0, 5], [-1, -4], [5, -4]]) g.fillRect(x, y, 1.6, 2.4); g.restore(); }

  KP.registerGame({
    id: ID, name: 'Honeycut', kind: 'mini',
    description: 'Bees have landed on the honey cake. Cut away every piece they are not on, and don’t let one touch the knife.',
    howTo: {
      goal: 'Cut the cake down until little enough is left. Pieces with no bee on them are served.',
      steps: [
        'A cut starts where you put it and grows both ways, straight to the rim.',
        'If a bee touches the knife before both ends are there, you lose the knife. You have three.',
        'A piece with no bee on it is served. If there are bees on both sides you now have two pieces, and both count as cake left.',
        'The jar shows how much you have served, and the line on it is how much you need.',
        'Levels: 40 cakes. Three stars each: finish it, lose no knife, and use no more cuts than the par.',
        'Endless: cake after cake, with more and faster bees. Big pieces are worth more. A cake that takes long makes the bees hurry.',
        'Serve a berry for more points. A golden berry (every third cake) gives a knife back.',
      ],
      controls: [
        '[[pad:Press on the cake, drag to point the knife, and let go to cut. A quick press cuts the way the dotted line shows.|Left stick: move the knife. Right stick: point it. {place}: cut.]]',
        '{turnL} / {turnR}, {flip} or {wheel}: turn the knife.',
        '[[pad:Keys only: {up+down+left+right} move the knife, {cut*} cuts.|{cut}: cuts too.]]',
        '{again}: the same cake again (Levels).',
      ],
      tips: [
        'The shorter the cut, the sooner it is done. Cut across corners when a bee is near.',
        'Cut just behind a bee that flies away, not in front of it.',
        'Wasps are small and fast, Queens big and slow. Dozers nap: cut then. Dizzy bees fly in curves. Busy bees get faster with every cut.',
        'On a stale cake the knife is slow.',
      ],
    },
    width: W, height: H, hideHostTitle: true, subtitleBottom: '10%',
    icon: { rows: ['..W...W..', '...W.W...', '..YKYKY..', '.YYKYKYE.', '.YYKYKYY.', '..YKYKY..', 'CCCCCCCCC', 'COCOCOCOC', 'CCCCCCCCC'], palette: { Y: '#f7c331', K: '#3a2410', W: '#cfe6f5', E: '#201208', C: '#e0a04a', O: '#fff0cf' } },
    achievements: [
      { id: 'first', name: 'First Slice', desc: 'Finish a level.' },
      { id: 'ten', name: 'Pastry Cook', desc: 'Finish 10 levels.', goal: 10 },
      { id: 'all', name: 'Master Baker', desc: 'Finish all 40 levels.', goal: 40 },
      { id: 'stars', name: 'Every Crumb', desc: 'Win all 120 stars.', goal: 120 },
      { id: 'half', name: 'Half for Me', desc: 'Serve half a cake or more with one cut.' },
      { id: 'one', name: 'One Clean Cut', desc: 'Finish a cake with a single cut.' },
      { id: 'berry', name: 'Cherry on Top', desc: 'Serve a golden berry in Endless.' },
      { id: 'cakes-5', name: 'Tea Room', desc: 'Finish 5 cakes in one Endless run.', goal: 5 },
      { id: 'cakes-15', name: 'Royal Banquet', desc: 'Finish 15 cakes in one Endless run.', goal: 15, secret: true },
      { id: 'score', name: 'Sweet Ten Thousand', desc: 'Score 10000 in one Endless run.', goal: 10000 },
      { id: 'close', name: 'By a Whisker', desc: 'Finish a cut with a bee less than 3 pixels from the knife.', secret: true },
    ],
    uses: ['up', 'down', 'left', 'right', 'pause'],
    // (K6-D) the left stick moves the knife, the right one points it, A cuts; B goes back in the menus
    cursorStick: 'left', analog: true, moveKeys: [null, null, null, null], padMenu: { 1: 'cancel' },
    pad: { 2: 'cut', 3: 'flip', 4: 'turnL', 5: 'turnR', 6: 'turnL', 7: 'turnR', 8: 'again' },
    actions: [
      { id: 'place', label: 'Place and point the knife / press a button', keys: ['Mouse0', null] },
      { id: 'flip', label: 'Turn the knife a quarter', keys: ['Mouse2', 'KeyF'] },
      { id: 'turnL', label: 'Turn the knife left (hold)', keys: ['KeyQ', null] },
      { id: 'turnR', label: 'Turn the knife right (hold)', keys: ['KeyE', null] },
      { id: 'cut', label: 'Cut (keys) / choose', keys: ['Space', 'Enter'] },
      { id: 'again', label: 'The same cake again', keys: ['KeyR', null] },
      { id: 'cancel', label: 'Go back (menus)', keys: ['Backspace', null] },
    ],
    progress(save) { const P = HC.makeProgress({ get: save.get.bind(save), set() {} }); return P.total() || P.best() ? P.total() + ' of 120 stars' + (P.best() ? ' · Endless ' + P.best() : '') : 'New game'; },

    create(ctx) {
      const inp = ctx.input, P = HC.makeProgress(ctx.save), tone = (f, d, type, v, o) => ctx.audio.tone(Object.assign({ freq: f, dur: d || 0.08, type: type || 'triangle', vol: v || 0.06 }, o));
      const spread = () => { const B = ctx.bleed || {}, f = (v) => Math.ceil(v || 0); pads = () => ({ l: f(B.l), t: f(B.t), r: f(B.r), b: f(B.b) }); at0 = pads(); return cloth(); }; let at0 = { l: 0, t: 0 };
      let bg = spread(), V = { x: 0, y: 0, k: 1 }; // (V: where the table with the cake is drawn, and how big. Upright it is under the score.)
      const tl = () => H > W, TOP = 170, world = (m) => ({ x: (m.x - V.x) / V.k, y: (m.y - V.y) / V.k, inside: m.inside, wheel: m.wheel });
      function view() { if (!tl()) { V = { x: 0, y: 0, k: 1 }; return; } const k = Math.min((W - 8) / 730, (H - TOP - 6) / 580); V = { x: W / 2 - B.x * k, y: TOP + (H - TOP) / 2 - (B.y + 14) * k, k }; }
      let mode = 'menu', t = 0, at = 0, btns = [], Z = null, run = null, lvl = 0, res = null, saved = false, hold = 0, endT = 0, lost = false;
      let ang = 0, drag = null, kx = B.x, ky = B.y, keys = false, mx = -1, my = -1, parts = [], flying = [], pops = [], msg = '', msgT = 0, shake = 0, broken = null, near = 99, shown = 0;
      const met = () => { const a = ctx.save.get('met', []); return Array.isArray(a) ? a : []; };
      const low = () => ctx.quality === 'low', calm = () => !!ctx.reduceMotion;
      const say = (s) => { msg = s; msgT = 1.3; };

      /* ---------- starting and ending ---------- */
      function fresh() { parts = []; flying = []; pops = []; drag = null; broken = null; msgT = 0; near = 99; }
      function begin(o) { // { level } or { endless }
        if (mode === 'play') write(); rematch = o; res = null; saved = false; lost = false; endT = 0; hold = 0.6; shown = 0; mode = 'play'; kx = B.x; ky = B.y; fresh();
        // Start the phone knife on the cake, not on the menu button just tapped.
        if (KP.touch && KP.touch.active()) { keys = true; const m = world(inp.mouse); mx = m.x; my = m.y; }
        if (o.level) { lvl = o.level; run = null; Z = HC.level(lvl); } else { lvl = 0; run = HC.makeRun((Date.now() ^ (Math.random() * 1e9)) >>> 0); Z = run.Z; }
        ctx.audio.play('open'); const L = HC.LEVELS[lvl - 1], kinds = [...new Set(Z.bees.map((b) => b.kind))], news = kinds.filter((k) => !met().includes(k));
        if (news.length) { ctx.save.set('met', [...new Set(met().concat(news))]); const k = HC.BEES[news[news.length - 1]]; if (P.total() || news[0] !== 'bumble') ctx.say(k.name + ': ' + k.tip.toLowerCase() + '.', { speaker: 'Baker' }); }
        if (L && lvl === 1 && !P.total()) ctx.say(kf('[[pad:Press on the cake, drag to point the knife, then let go.|Left stick moves the knife, right stick points it, {place} cuts.]] Don’t let the bee touch it.'), { speaker: 'Baker' });
        if (L && L.stale) ctx.say('This one is stale. The knife goes slowly.', { speaker: 'Baker' });
      }
      function write() { // put it in the save, once
        if (saved || !Z) return null; const st = KP.store.gameStats(ID);
        if (lvl) { if (!Z.over && !lost) return null; saved = true; const bits = HC.stars(lvl, Z), fresh2 = bits ? P.keep(lvl, bits) : 0; if (Z.over) { st.wins++; ctx.achieve('first'); if (Z.cuts === 1) ctx.achieve('one'); ctx.progress('ten', P.cleared()); ctx.progress('all', P.cleared()); ctx.progress('stars', P.total()); } else st.losses++; KP.store.saveSoon(); if (KP.achievements.checkHub) KP.achievements.checkHub(); return { bits, fresh: fresh2 }; }
        saved = true; const best = P.run(run); if (run.score > (st.best || 0)) st.best = run.score; if (run.cakes >= 5) st.wins++; else if (run.over) st.losses++;
        ctx.progress('cakes-5', run.cakes); ctx.progress('cakes-15', run.cakes); ctx.progress('score', run.score); KP.store.saveSoon(); if (KP.achievements.checkHub) KP.achievements.checkHub(); return { best };
      }
      function finish() { res = write() || { bits: 0 }; mode = 'result'; at = 0; layout(); ctx.audio.play(lvl ? (Z.over ? 'win' : 'lose') : res.best ? 'win' : 'lose', { caption: false }); }
      function go(m) { if (mode === 'play') write(); if (m !== 'result') rematch = null; mode = m; at = 0; layout(); if (m === 'levels') at = cl((lvl || P.next()) - 1, 0, HC.LEVELS.length - 1); }

      /* ---------- what happened ---------- */
      const bits = (n, x, y, cols, v) => { if (low()) n = Math.ceil(n / 3); for (let i = 0; i < n && parts.length < 240; i++) parts.push({ x, y, vx: (Math.random() - 0.5) * v, vy: (Math.random() - 0.7) * v, a: 0.5 + Math.random() * 0.5, r: 1.5 + Math.random() * 3, c: cols[i % cols.length] }); };
      function heard(list) {
        for (const e of list) {
          if (e.type === 'start') { ctx.audio.noise({ dur: 0.25, vol: 0.05, filter: 2600 }); near = 99; }
          if (e.type === 'bounce' && Math.random() < 0.25) tone(190 + Math.random() * 50, 0.04, 'triangle', 0.02);
          if (e.type === 'hit') { broken = { c: e.cut, a: 1 }; shake = calm() ? 0 : 6; bits(22, e.b.x, e.b.y, ['#e6ebef', '#8d99a3', '#f7c331'], 300); tone(170, 0.25, 'sawtooth', 0.07, { slide: -80 }); ctx.audio.noise({ dur: 0.2, vol: 0.12, filter: 900 }); say('Bzzt! A bee hit the knife'); ctx.say('[The knife breaks]', { kind: 'sound', duration: 1200 }); if (lvl && Z.hits >= HC.KNIVES) lost = true; drag = null; }
          if (e.type === 'cut') {
            if (near < 3) ctx.achieve('close'); ctx.progress('half', e.pct); if (e.pct >= 50) ctx.achieve('half'); if (e.berry && e.berry.gold) ctx.achieve('berry');
            for (const s of e.off) { const c = HC.center(s), a = Math.atan2(c[1] - B.y, c[0] - B.x); flying.push({ P: s, dx: Math.cos(a), dy: Math.sin(a), t: 0, stale: Z.stale }); bits(Math.min(30, 4 + Math.round(e.pct / 2)), c[0], c[1], ['#f8c65a', '#d08a3c', '#fff0cf'], 220); pops.push({ x: c[0], y: c[1], t: 0, s: run ? '+' + e.points : Math.round(e.pct) + '%', big: e.pct >= 30 }); }
            tone(392 + Math.min(40, e.pct) * 8, 0.12, 'sine', 0.08); if (e.pct >= 30) tone(784, 0.2, 'sine', 0.07, { delay: 0.08 }); if (!e.off.length) { say('Bees on both sides: nothing to serve'); tone(260, 0.1, 'triangle', 0.05); }
            if (e.berry) { pops.push({ x: e.berry.x, y: e.berry.y - 24, t: -0.2, s: e.knife ? 'A knife back!' : e.berry.gold ? 'Golden berry!' : 'Berry!', big: 1 }); tone(1047, 0.2, 'triangle', 0.07, { delay: 0.1 }); }
          }
          if (e.type === 'done') { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, 'triangle', 0.07, { delay: 0.1 + i * 0.09 })); bits(40, B.x, B.y, ['#f8c65a', '#ffffff', '#d9303a', '#4f9a3c'], 420); if (run) { pops.push({ x: B.x, y: B.y - 40, t: -0.4, s: 'Cake done! +' + HC.ENDLESS.bonus, big: 1 }); if (Z.cuts === 1) ctx.achieve('one'); } }
          if (e.type === 'cake') { Z = run.Z; hold = 0.6; fresh(); shown = 0; ctx.audio.play('open'); const k = [...new Set(Z.bees.map((b) => b.kind))].find((q) => !met().includes(q)); if (k) { ctx.save.set('met', met().concat(k)); ctx.say(HC.BEES[k].name + ': ' + HC.BEES[k].tip.toLowerCase() + '.', { speaker: 'Baker' }); } }
          if (e.type === 'end') lost = true;
        }
      }
      function tryCut(x, y) { const why = Z.why(x, y); if (why) { if (why !== 'Wait a moment') { say(why); tone(150, 0.08, 'square', 0.03); } return; } Z.start(x, y, ang); }
      const point = () => (drag ? [drag.x, drag.y] : keys ? [kx, ky] : [world(inp.mouse).x, world(inp.mouse).y]);
      function updPlay(dt) {
        const mo = world(inp.mouse); for (const p of parts) { p.a -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 500 * dt; } parts = parts.filter((p) => p.a > 0); for (const f of flying) f.t += dt; flying = flying.filter((f) => f.t < 0.7); for (const p of pops) p.t += dt; pops = pops.filter((p) => p.t < 1); msgT = Math.max(0, msgT - dt); shake = Math.max(0, shake - dt * 20); if (broken && (broken.a -= dt * 1.6) <= 0) broken = null;
        const served = 100 - Z.left(); shown += (served - shown) * Math.min(1, dt * 7);
        if (lvl && inp.wasPressed('again') && endT < 0.8) { begin({ level: lvl }); return; }
        if (hold > 0) { hold -= dt; return; }
        if (lvl ? Z.over || lost : lost) { endT += dt; if (endT > 1) finish(); return; }
        if (Math.abs(mo.x - mx) + Math.abs(mo.y - my) > 1.5) { keys = false; mx = mo.x; my = mo.y; }
        const kxd = inp.axis('left', 'right'), kyd = inp.axis('up', 'down'); if (kxd || kyd) { if (!keys) { keys = true; if (mo.inside) { kx = mo.x; ky = mo.y; } } const v = 300 * dt; kx = cl(kx + kxd * v, B.x - 350, B.x + 350); ky = cl(ky + kyd * v, B.y - 270, B.y + 270); }
        if (inp.isDown('turnL')) ang -= dt * 2.6; if (inp.isDown('turnR')) ang += dt * 2.6; if (inp.wasPressed('flip')) { ang += Math.PI / 2; tone(520, 0.04); } if (mo.wheel) ang += (mo.wheel > 0 ? 1 : -1) * 0.1309;
        const tilt = inp.sticks && inp.sticks.r; if (tilt && Math.hypot(tilt.x, tilt.y) > 0.4) ang = Math.atan2(tilt.y, tilt.x);
        if (inp.sticks && inp.wasPressed('place')) { keys = false; tryCut(mo.x, mo.y); } else if (inp.wasPressed('place')) { drag = { x: mo.x, y: mo.y, far: false, ang }; keys = false; }
        if (drag) { const dx = mo.x - drag.x, dy = mo.y - drag.y; if (Math.hypot(dx, dy) > 12) { drag.far = true; ang = Math.atan2(dy, dx); } if (!inp.isDown('place')) { const d = drag; drag = null; tryCut(d.x, d.y); } }
        if (inp.wasPressed('cut')) { const [x, y] = point(); tryCut(x, y); }
        if (run) run.step(dt); else Z.step(dt);
        if (Z.cut) for (const b of Z.bees) if (b.piece === Z.cut.piece) near = Math.min(near, HC.toLine(Z.cut, b.x, b.y) - b.r);
        const list = run ? run.events.splice(0) : Z.events.splice(0); heard(list);
      }

      /* ---------- buttons ---------- */
      const button = (label, x, y, w, h, fn, o) => btns.push(Object.assign({ label, x, y, w, h, fn }, o));
      const resY = () => Math.round((H - 430) / 2); // (upright: the top of the result card)
      function layout() {
        btns = [];
        if (tl()) { // (K11-T) held upright: big buttons under each other
          const o = Math.max(0, Math.round((H - 800) / 2)), x = 40, w = W - 80;
          if (mode === 'menu') { button('Levels', x, o + 566, w, 68, () => go('levels'), { big: 1, note: P.total() + ' of 120 stars' }); button('Endless', x, o + 646, w, 68, () => begin({ endless: true }), { big: 1, note: P.best() ? 'best ' + P.best() + ' · ' + P.cakes() + ' cakes' : 'cake after cake' }); button('The bees', x, o + 726, w, 60, () => go('bees'), { note: 'who they are' }); }
          if (mode === 'levels') { const cw = (W - 40) / 5, ch = Math.min(86, (H - 240) / 8); HC.LEVELS.forEach((L, i) => button(String(L.n), 20 + (i % 5) * cw + 3, 76 + Math.floor(i / 5) * ch, cw - 6, ch - 8, () => { if (P.open(L.n)) begin({ level: L.n }); else { tone(150, 0.1, 'square', 0.04); say('Finish the one before first'); } }, { level: L.n, off: !P.open(L.n) })); }
          if (mode === 'levels' || mode === 'bees') button('Back', 24, H - 76, w + 32, 56, () => go('menu'));
          if (mode === 'result') {
            const r = resY(), rx = W / 2 - 150;
            if (lvl) { const n = lvl; if (Z.over && n < HC.LEVELS.length) button('Next cake', rx, r + 280, 300, 60, () => begin({ level: n + 1 }), { big: 1 }); else if (!Z.over) button('Try again', rx, r + 280, 300, 60, () => begin({ level: n }), { big: 1 }); if (Z.over) button('Same again', rx, r + 352, 144, 56, () => begin({ level: n })); button('Levels', Z.over ? rx + 156 : rx, r + 352, Z.over ? 144 : 300, 56, () => go('levels')); }
            else { button('Bake again', rx, r + 280, 300, 60, () => begin({ endless: true }), { big: 1 }); button('Menu', rx, r + 352, 300, 56, () => go('menu')); }
          }
          if (at >= btns.length) at = 0; return;
        }
        if (mode === 'menu') { button('Levels', 60, 270, 270, 62, () => go('levels'), { big: 1, note: P.total() + ' of 120 stars' }); button('Endless', 60, 346, 270, 62, () => begin({ endless: true }), { big: 1, note: P.best() ? 'best ' + P.best() + ' · ' + P.cakes() + ' cakes' : 'cake after cake' }); button('The bees', 60, 422, 270, 50, () => go('bees'), { note: 'who they are' }); }
        if (mode === 'levels') { HC.LEVELS.forEach((L, i) => button(String(L.n), 66 + (i % 8) * 106, 104 + Math.floor(i / 8) * 84, 94, 72, () => { if (P.open(L.n)) begin({ level: L.n }); else { tone(150, 0.1, 'square', 0.04); say('Finish the one before first'); } }, { level: L.n, off: !P.open(L.n) })); button('Back', 66, 540, 120, 40, () => go('menu')); }
        if (mode === 'bees') button('Back', 66, 540, 120, 40, () => go('menu'));
        if (mode === 'result') {
          if (lvl) { const n = lvl; if (Z.over && n < HC.LEVELS.length) button('Next cake', 330, 400, 300, 54, () => begin({ level: n + 1 }), { big: 1 }); else if (!Z.over) button('Try again', 330, 400, 300, 54, () => begin({ level: n }), { big: 1 }); if (Z.over) button('Same again', 330, 464, 144, 42, () => begin({ level: n })); button('Levels', Z.over ? 486 : 330, 464, Z.over ? 144 : 300, 42, () => go('levels')); } else { button('Bake again', 330, 400, 300, 54, () => begin({ endless: true }), { big: 1 }); button('Menu', 330, 464, 300, 42, () => go('menu')); }
        }
        if (at >= btns.length) at = 0;
      }
      function updMenu(dt) {
        const mo = inp.mouse; msgT = Math.max(0, msgT - dt); for (const p of parts) { p.a -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 500 * dt; } parts = parts.filter((p) => p.a > 0);
        if (inp.wasPressed('cancel')) { if (mode !== 'menu') { const m = mode === 'result' && lvl ? 'levels' : 'menu'; go(m); } return; }
        const over = btns.findIndex((b) => mo.inside && mo.x >= b.x && mo.x <= b.x + b.w && mo.y >= b.y && mo.y <= b.y + b.h); if (Math.abs(mo.x - mx) + Math.abs(mo.y - my) > 1.5) { mx = mo.x; my = mo.y; if (over >= 0) at = over; }
        const dx = (inp.wasPressed('right') ? 1 : 0) - (inp.wasPressed('left') ? 1 : 0), dy = (inp.wasPressed('down') ? 1 : 0) - (inp.wasPressed('up') ? 1 : 0);
        if ((dx || dy) && btns[at]) { const a = btns[at], cx = a.x + a.w / 2, cy = a.y + a.h / 2; let best = -1, bs = Infinity; btns.forEach((b, i) => { if (i === at) return; const ox = b.x + b.w / 2 - cx, oy = b.y + b.h / 2 - cy, ahead = ox * dx + oy * dy, off = Math.abs(dx ? oy : ox); if (ahead < 5) return; const s = ahead + off * 2.5; if (s < bs) { bs = s; best = i; } }); if (best >= 0) { at = best; tone(440, 0.04); } }
        if (inp.wasPressed('place') && over >= 0) { at = over; btns[over].fn(); return; }
        if (inp.wasPressed('cut') && btns[at]) { btns[at].fn(); return; }
        if (mode === 'result' && inp.wasPressed('again')) begin(rematch || (lvl ? { level: lvl } : { endless: true }));
      }

      /* ---------- drawing the screens ---------- */
      let g = null; const panel = (x, y, w, h, r) => { g.fillStyle = 'rgba(80,45,15,.16)'; rr(g, x + 3, y + 5, w, h, r || 14); g.fill(); g.fillStyle = CREAM; rr(g, x, y, w, h, r || 14); g.fill(); g.strokeStyle = '#d9a75a'; g.lineWidth = 2.5; g.stroke(); };
      function drawBtns() {
        btns.forEach((b, i) => {
          const on = i === at; g.globalAlpha = b.off ? 0.55 : 1; g.fillStyle = 'rgba(80,45,15,.18)'; rr(g, b.x + 2, b.y + 4, b.w, b.h, 12); g.fill(); g.fillStyle = b.level ? (on ? '#fff3cf' : CREAM) : b.big ? (on ? '#ffbd3d' : HONEY) : on ? '#ffe9b8' : CREAM; rr(g, b.x, b.y, b.w, b.h, 12); g.fill(); g.strokeStyle = on ? RED : '#b8701a'; g.lineWidth = on ? 3.5 : 2; g.stroke();
          if (b.level) { const s = P.stars(b.level); tx(g, b.off ? '–' : b.label, b.x + b.w / 2, b.y + 28, 24, INK, 'center'); if (!b.off) for (let k = 0; k < 3; k++) star(g, b.x + b.w / 2 + (k - 1) * 22, b.y + 54, 9, s >> k & 1); } else { tx(g, b.label, b.x + b.w / 2, b.y + b.h / 2 - (b.note ? 9 : 0), b.big ? 25 : 19, INK, 'center'); if (b.note) tx(g, b.note, b.x + b.w / 2, b.y + b.h / 2 + 15, 13, '#6b431c', 'center', 400); }
          g.globalAlpha = 1;
        });
      }
      const drawParts = () => { for (const p of parts) { g.globalAlpha = Math.min(1, p.a * 2); g.fillStyle = p.c; g.fillRect(p.x, p.y, p.r * 1.6, p.r * 1.6); } g.globalAlpha = 1; };
      let demo = null;
      function drawMenu() {
        const up = tl(), o = up ? Math.max(0, Math.round((H - 800) / 2)) : 0;
        g.drawImage(bg, -at0.l, -at0.t); if (!demo) demo = HC.makeCake({ shape: 'round', bees: 'bwqd', goal: 0, seed: 11 });
        g.save(); if (up) { g.translate(W / 2, o + 352); g.scale(0.66, 0.66); g.translate(-B.x, -B.y - 20); } else g.translate(60, 10); g.fillStyle = '#fffdf6'; g.beginPath(); g.ellipse(B.x, B.y + 26, 300, 285, 0, 0, TAU); g.fill(); g.strokeStyle = '#d8c8a6'; g.lineWidth = 4; g.stroke(); for (const p of demo.pieces) piece(g, p, false, low()); for (const b of demo.bees) bee(g, b, t, calm()); g.restore();
        if (up) { g.textAlign = 'center'; tx(g, 'Honeycut', W / 2, o + 64, 78, '#fff6e2', 'center', 900); g.lineWidth = 8; g.strokeStyle = '#fff6e2'; g.strokeText('Honeycut', W / 2, o + 64); tx(g, 'Honeycut', W / 2, o + 64, 78, '#b5560f', 'center', 900); tx(g, 'Share the cake. Mind the bees.', W / 2, o + 122, 22, INK, 'center', 400); drawBtns(); return; }
        tx(g, 'Honeycut', 62, 120, 78, '#fff6e2', 'left', 900); g.lineWidth = 8; g.strokeStyle = '#fff6e2'; g.strokeText('Honeycut', 62, 120); tx(g, 'Honeycut', 62, 120, 78, '#b5560f', 'left', 900); tx(g, 'Share the cake. Mind the bees.', 66, 184, 21, INK, 'left', 400); drawBtns();
        tx(g, kf('[[pad:{up+down+left+right} and {cut}, or the mouse|Stick or d-pad, and {place}]]'), 62, 560, 14, SOFT, 'left', 400);
      }
      function levelsTall() {
        g.drawImage(bg, -at0.l, -at0.t); panel(8, 8, W - 20, H - 24); tx(g, 'Levels', 26, 44, 34, '#b5560f'); star(g, W - 134, 42, 14, true); tx(g, P.total() + ' / 120', W - 112, 43, 22, INK); drawBtns();
        const b = btns[at] && btns[at].level && !btns[at].off ? btns[at] : btns[P.next() - 1], y = H - 138;
        if (msgT > 0) tx(g, msg, W / 2, y + 22, 20, RED, 'center'); else if (b && b.level) { const L = HC.LEVELS[b.level - 1]; tx(g, L.n + '. ' + L.name, 26, y + 6, 21, INK); tx(g, 'Leave ' + L.goal + '% or less · par ' + HC.PAR[L.n - 1] + ' cuts' + (L.stale ? ' · stale' : ''), 26, y + 36, 17, SOFT, 'left', 400); }
      }
      function beesTall() {
        g.drawImage(bg, -at0.l, -at0.t); panel(8, 8, W - 20, H - 24); tx(g, 'The bees', 26, 44, 34, '#b5560f'); const s = Math.min(122, (H - 170) / 6);
        Object.keys(HC.BEES).forEach((k, i) => { const K = HC.BEES[k], y = 76 + i * s; g.fillStyle = '#fdeecb'; rr(g, 24, y, W - 52, s - 10, 12); g.fill(); bee(g, { kind: k, r: K.r * 1.5, x: 88, y: y + s / 2, a: 0, ph: i, nap: 0 }, t, calm()); tx(g, K.name, 156, y + s / 2 - 22, 25, INK); tx(g, K.tip, 156, y + s / 2 + 12, 19, SOFT, 'left', 400); }); drawBtns();
      }
      function drawLevels() { if (tl()) { levelsTall(); return; } g.drawImage(bg, -at0.l, -at0.t); panel(40, 22, W - 80, 560); tx(g, 'Levels', 66, 62, 36, '#b5560f'); star(g, W - 170, 60, 14, true); tx(g, P.total() + ' / 120', W - 146, 61, 22, INK); drawBtns(); const b = btns[at]; if (b && b.level && !b.off) { const L = HC.LEVELS[b.level - 1]; tx(g, L.n + '. ' + L.name, 210, 550, 20, INK); tx(g, 'Leave ' + L.goal + '% or less · par ' + HC.PAR[L.n - 1] + ' cuts' + (L.stale ? ' · stale' : ''), 210, 572, 14, SOFT, 'left', 400); [...L.bees].forEach((c, i) => { const k = HC.KEYS[c]; bee(g, { kind: k, r: Math.min(15, HC.BEES[k].r * 0.8 + 2), x: 640 + i * 44, y: 556, a: 0, ph: i, nap: 0 }, t, calm()); }); } else if (msgT > 0) tx(g, msg, 210, 560, 18, RED); }
      function drawBees() { if (tl()) { beesTall(); return; } g.drawImage(bg, -at0.l, -at0.t); panel(40, 22, W - 80, 560); tx(g, 'The bees', 66, 62, 36, '#b5560f'); Object.keys(HC.BEES).forEach((k, i) => { const K = HC.BEES[k], x = 66 + (i % 2) * 420, y = 112 + Math.floor(i / 2) * 138; g.fillStyle = '#fdeecb'; rr(g, x, y, 404, 122, 12); g.fill(); bee(g, { kind: k, r: K.r * 1.5, x: x + 70, y: y + 64, a: 0, ph: i, nap: 0 }, t, calm()); tx(g, K.name, x + 140, y + 44, 25, INK); tx(g, K.tip, x + 140, y + 80, 17, SOFT, 'left', 400); }); drawBtns(); }
      function infoTall() { // (K11-T) upright: the same facts, over the table
        const L = HC.LEVELS[lvl - 1], kn = L ? HC.KNIVES - Z.hits : run.knives, need = 100 - Z.goal, x = 26, y = 78, w = W - 52, h = 38;
        panel(8, 8, W - 20, TOP - 24); tx(g, L ? 'Level ' + L.n : 'Endless', 26, 34, 26, '#b5560f'); tx(g, L ? L.name : 'Cake ' + run.n, 26, 61, 18, INK, 'left', 400);
        for (let i = 0; i < HC.KNIVES; i++) knife(g, W - 130 + i * 46, 44, 20, i < kn);
        g.fillStyle = 'rgba(255,255,255,.75)'; rr(g, x, y, w, h, 14); g.fill(); g.save(); g.clip(); g.fillStyle = HONEY; g.fillRect(x, y, w * cl(shown / 100, 0, 1), h); g.restore(); g.strokeStyle = '#a9b8bd'; g.lineWidth = 2.5; rr(g, x, y, w, h, 14); g.stroke();
        const nx = x + w * need / 100; g.strokeStyle = RED; g.lineWidth = 3; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(nx, y - 5); g.lineTo(nx, y + h + 5); g.stroke(); g.setLineDash([]);
        tx(g, 'Served ' + Math.floor(shown + 0.01) + '% of ' + need + '%', x + 14, y + h / 2 + 1, 21, INK);
        if (L) { tx(g, 'Cuts ' + Z.cuts + ' · par ' + HC.PAR[lvl - 1], 26, 132, 19, Z.cuts > HC.PAR[lvl - 1] ? RED : INK); for (let k = 0; k < 3; k++) star(g, W - 106 + k * 34, 131, 13, P.stars(lvl) >> k & 1); }
        else { tx(g, String(run.score), 26, 132, 26, INK, 'left', 900); tx(g, Z.hurry > 1.02 ? 'The bees hurry!' : 'best ' + Math.max(P.best(), run.score), W - 30, 132, 18, Z.hurry > 1.02 ? RED : SOFT, 'right'); }
        if (msgT > 0) { g.globalAlpha = Math.min(1, msgT * 3); g.font = F(19); const mw = g.measureText(msg).width + 36; g.fillStyle = 'rgba(60,30,10,.86)'; rr(g, W / 2 - mw / 2, H - 46, mw, 38, 18); g.fill(); tx(g, msg, W / 2, H - 26, 19, CREAM, 'center'); g.globalAlpha = 1; }
      }
      function drawPlay() {
        g.drawImage(bg, -at0.l, -at0.t); g.save(); if (tl()) { g.translate(V.x, V.y); g.scale(V.k, V.k); } if (shake) g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
        const pop = hold > 0 && !calm() ? 1 - Math.pow(cl(hold / 0.6, 0, 1), 3) * 0.12 : 1; g.translate(B.x, B.y); g.scale(pop, pop); g.translate(-B.x, -B.y);
        g.fillStyle = '#fffdf6'; g.strokeStyle = '#d8c8a6'; g.lineWidth = 4; g.beginPath(); g.ellipse(B.x, B.y + 14, 362, 284, 0, 0, TAU); g.fill(); g.stroke(); g.lineWidth = 1.5; g.beginPath(); g.ellipse(B.x, B.y + 14, 342, 266, 0, 0, TAU); g.stroke();
        for (const f of flying) { const k = f.t / 0.7; g.globalAlpha = 1 - k; g.save(); g.translate(f.dx * k * k * 160, f.dy * k * k * 160 - Math.sin(k * 3.14) * 20); piece(g, f.P, f.stale, true); g.restore(); } g.globalAlpha = 1;
        for (const p of Z.pieces.slice().sort((a, b) => HC.center(a)[1] - HC.center(b)[1])) piece(g, p, Z.stale, low());
        if (Z.berry) berry(g, Z.berry, t);
        const c = Z.cut, live = !Z.over && !lost && hold <= 0;
        if (live && !c) { const [x, y] = point(), i = Z.pieceAt(x, y), ok = !Z.why(x, y); if (i >= 0) { const dx = Math.cos(ang), dy = Math.sin(ang), f = HC.reach(Z.pieces[i], x, y, dx, dy), b = HC.reach(Z.pieces[i], x, y, -dx, -dy); g.setLineDash([7, 7]); g.lineWidth = 2.5; g.strokeStyle = ok ? 'rgba(120,40,20,.75)' : 'rgba(120,90,60,.35)'; g.beginPath(); g.moveTo(x - dx * b, y - dy * b); g.lineTo(x + dx * f, y + dy * f); g.stroke(); g.setLineDash([]); g.fillStyle = ok ? RED : '#a08a70'; g.beginPath(); g.arc(x, y, 4.5, 0, TAU); g.fill(); } else if (keys) { g.strokeStyle = RED; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 7, 0, TAU); g.stroke(); } }
        if (c) { const ax = c.x - c.dx * c.b, ay = c.y - c.dy * c.b, bx = c.x + c.dx * c.f, by = c.y + c.dy * c.f; g.lineCap = 'round'; g.strokeStyle = '#6b3a12'; g.lineWidth = 6; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); g.strokeStyle = '#fff8e6'; g.lineWidth = 2.5; g.stroke(); g.lineCap = 'butt'; for (const [x, y, s, done] of [[bx, by, 1, c.f >= c.F], [ax, ay, -1, c.b >= c.B]]) { if (done) continue; g.save(); g.translate(x, y); g.rotate(c.a + (s < 0 ? Math.PI : 0)); g.fillStyle = '#e6ebef'; g.strokeStyle = '#6f7c87'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(9, 0); g.lineTo(-14, -7); g.lineTo(-14, 5); g.closePath(); g.fill(); g.stroke(); g.restore(); } }
        if (broken) { const q = broken.c; g.globalAlpha = broken.a; g.strokeStyle = RED; g.lineWidth = 4; g.setLineDash([9, 8]); g.beginPath(); g.moveTo(q.x - q.dx * q.b, q.y - q.dy * q.b); g.lineTo(q.x + q.dx * q.f, q.y + q.dy * q.f); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
        for (const b of Z.bees.slice().sort((a, b2) => a.y - b2.y)) bee(g, b, t, calm()); drawParts();
        for (const p of pops) { if (p.t < 0) continue; g.globalAlpha = Math.min(1, (1 - p.t) * 2); const y = p.y - p.t * 34; g.font = F(p.big ? 30 : 22); g.textAlign = 'center'; g.lineWidth = 5; g.strokeStyle = CREAM; g.strokeText(p.s, p.x, y); tx(g, p.s, p.x, y, p.big ? 30 : 22, p.big ? RED : INK, 'center'); } g.globalAlpha = 1; g.restore();
        // the side: what it is, the knives, the jar
        if (tl()) { infoTall(); return; }
        panel(14, 14, 190, 572); const L = HC.LEVELS[lvl - 1]; tx(g, L ? 'Level ' + L.n : 'Endless', 109, 42, 26, '#b5560f', 'center'); tx(g, L ? L.name : 'Cake ' + run.n, 109, 70, 17, INK, 'center', 400);
        const kn = L ? HC.KNIVES - Z.hits : run.knives; for (let i = 0; i < HC.KNIVES; i++) knife(g, 63 + i * 48, 110, 19, i < kn);
        const jx = 49, jy = 180, jw = 120, jh = 260, need = 100 - Z.goal, lv = cl(shown / 100, 0, 1); g.fillStyle = 'rgba(255,255,255,.75)'; rr(g, jx, jy, jw, jh, 22); g.fill(); g.save(); g.clip(); const gr = g.createLinearGradient(jx, 0, jx + jw, 0); gr.addColorStop(0, '#ffc64a'); gr.addColorStop(0.5, '#f2a516'); gr.addColorStop(1, '#c97808'); g.fillStyle = gr; const top = jy + jh * (1 - lv); g.beginPath(); g.moveTo(jx, jy + jh); for (let x = 0; x <= jw; x += 8) g.lineTo(jx + x, top + (calm() ? 0 : Math.sin(x * 0.07 + t * 3) * 2.5)); g.lineTo(jx + jw, jy + jh); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(jx + 12, jy, 12, jh); g.restore(); g.strokeStyle = '#a9b8bd'; g.lineWidth = 3; rr(g, jx, jy, jw, jh, 22); g.stroke(); g.fillStyle = '#b5560f'; rr(g, jx + 8, jy - 22, jw - 16, 22, 6); g.fill();
        const ny = jy + jh * (1 - need / 100); g.strokeStyle = RED; g.lineWidth = 2.5; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(jx - 8, ny); g.lineTo(jx + jw + 8, ny); g.stroke(); g.setLineDash([]); tx(g, need + '%', jx + jw + 4, ny - 11, 14, RED, 'center'); tx(g, Math.floor(shown + 0.01) + '%', 109, jy + jh / 2, 36, INK, 'center', 900); tx(g, 'served', 109, jy + jh / 2 + 28, 15, INK, 'center', 400);
        if (L) { tx(g, 'Cuts ' + Z.cuts, 109, 474, 22, INK, 'center'); tx(g, 'par ' + HC.PAR[lvl - 1], 109, 500, 16, Z.cuts > HC.PAR[lvl - 1] ? RED : SOFT, 'center', 400); for (let k = 0; k < 3; k++) star(g, 109 + (k - 1) * 34, 542, 14, P.stars(lvl) >> k & 1); } else { tx(g, String(run.score), 109, 478, 32, INK, 'center', 900); tx(g, 'best ' + Math.max(P.best(), run.score), 109, 508, 16, SOFT, 'center', 400); if (Z.hurry > 1.02) tx(g, 'The bees hurry!', 109, 548, 17, RED, 'center'); }
        if (msgT > 0) { g.globalAlpha = Math.min(1, msgT * 3); g.font = F(19); const w = g.measureText(msg).width + 36; g.fillStyle = 'rgba(60,30,10,.86)'; rr(g, B.x - w / 2, 548, w, 36, 18); g.fill(); tx(g, msg, B.x, 567, 19, CREAM, 'center'); g.globalAlpha = 1; }
      }
      function drawResult() {
        drawPlay(); g.fillStyle = 'rgba(60,30,10,.45)'; g.fillRect(0, 0, W, H); g.save(); if (tl()) g.translate(W / 2 - 480, resY() - 120); panel(280, 110, 400, tl() ? 440 : 420, 20);
        if (lvl) { const won = Z.over; tx(g, won ? 'Served!' : 'No knives left', 480, 166, 42, won ? '#b5560f' : RED, 'center', 900); tx(g, 'Level ' + lvl + ' · ' + HC.LEVELS[lvl - 1].name, 480, 208, 19, INK, 'center', 400); if (won) { for (let k = 0; k < 3; k++) star(g, 480 + (k - 1) * 76, 270, 30, res.bits >> k & 1); ['done', Z.hits ? 'lost ' + Z.hits : 'no knife lost', Z.cuts + ' / ' + HC.PAR[lvl - 1] + ' cuts'].forEach((s, k) => tx(g, s, 480 + (k - 1) * 104, 320, 15, SOFT, 'center', 400)); if (lvl === HC.LEVELS.length) tx(g, 'That was the last cake!', 480, 360, 18, RED, 'center'); } else tx(g, Math.floor(100 - Z.left()) + '% served, ' + (100 - Z.goal) + '% needed', 480, 280, 21, INK, 'center'); } else { tx(g, res.best ? 'A new best!' : 'The kitchen is closed', 480, 166, 32, res.best ? '#b5560f' : RED, 'center', 900); tx(g, String(run.score), 480, 240, 64, INK, 'center', 900); tx(g, run.cakes + (run.cakes === 1 ? ' cake' : ' cakes') + ' · biggest piece ' + Math.round(run.best) + '%', 480, 300, 18, SOFT, 'center', 400); tx(g, 'best ' + P.best(), 480, 336, 18, SOFT, 'center', 400); }
        g.restore(); drawBtns(); if (!tl()) drawParts();
      }

      layout(); if (rematch) begin(rematch);
      return {
        update(dt) { t += dt; if (mode === 'play') updPlay(dt); else { if (demo && mode === 'menu' && !calm()) { demo.step(dt); demo.events.length = 0; } updMenu(dt); } },
        render() { g = ctx.g; g.globalAlpha = 1; g.setLineDash([]); if (mode === 'menu') drawMenu(); else if (mode === 'levels') drawLevels(); else if (mode === 'bees') drawBees(); else if (mode === 'result') drawResult(); else drawPlay(); },
        touchIdle: () => (mode === 'play' && lvl ? [] : ['again']), // (K11-I: phone buttons that can't do anything now fade out)
        touchCancel(code) { if (drag && (!code || code === '@place')) { ang = drag.ang; drag = null; } },
        tallRows: () => (mode === 'play' && (KP.settings.data().touch || {}).alternate && KP.settings.data().touch.alternate.honeycut ? null : -4), // (K11-W: only Restart under the cake, or the Knife stick when it is picked)
        tallNow: () => (mode === 'play' ? 500 : slimW(880, 500)),
        onResize() { if (!(ctx.width > 0 && ctx.height > 0)) return; W = ctx.width; H = ctx.height; bg = spread(); view(); layout(); const m = world(inp.mouse); mx = m.x; my = m.y; },
        inMatch: () => mode === 'play', back() { const m = lvl ? 'levels' : 'menu'; go(m); }, onPause() { drag = null; }, onResume() { if (mode === 'play') hold = Math.max(hold, 0.4); },
        padSpots: () => (mode === 'play' ? null : btns.map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h }))),
        dev: () => (mode === 'play' ? [
          { label: 'Finish this cake', fn: () => { Z.over = true; if (run) run.events.push({ type: 'done' }), run.cakes++, run.wait = 0.5; return 'Served'; } },
          { label: 'Get all the knives back', fn: () => { Z.hits = 0; if (run) run.knives = HC.KNIVES; return 'Three knives'; } },
          { label: 'Send the bees to sleep', info: 'this cake only', fn: () => { for (const b of Z.bees) b.v = 0; return 'Zzz'; } },
        ] : [{ label: 'Open every level', info: 'one star each', fn: () => { ctx.save.set('levels', P.levels().map((s) => s | 1)); layout(); return 'All 40 open'; } }]),
        get test() { return { get Z() { return Z; }, get run() { return run; }, get mode() { return mode; }, get btns() { return btns; }, get at() { return at; }, get ang() { return ang; }, get res() { return res; }, get hold() { return hold; }, P, begin, go }; },
        destroy() { if (mode === 'play') write(); W = 960; H = 600; },
      };
    },
  });
})();
