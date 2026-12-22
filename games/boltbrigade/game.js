/* Bolt Brigade - the screens: the Muster (upgrades, level, March), the march itself, the gatehouse, the result card, settings.
   Rules: sim.js. Numbers: data.js. Levels: levels.js. Drawings: art.js. */
(function () {
  'use strict';
  const BB = window.BB, A = BB.art, ID = 'boltbrigade';
  let W = 960, H = 600; // (K11-V: taller than wide when a phone is held upright)
  const slimW = (h, min) => Math.max(min, Math.round(h / Math.max(1, (+globalThis.innerHeight - 150) / +globalThis.innerWidth || 1.78))); // (how wide to draw so a page h high fits)
  const onTouch = () => !!(KP.touch && KP.touch.active && KP.touch.active());
  const { rr, txt, poly } = A, kf = (s) => KP.input.fill(s, ID), cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const INK = '#3b2a1a', CREAM = '#efe0bf', EDGE = '#7a5a32', RED = '#8b1e1e', SOFT = '#6e5638', NAVY = '#1c3470';
  // (K6-W) big numbers stay short: 12,345 then 123.5K, 4.50M, 7.25B, 1.20T, then 3.4e15; and the sign for a squad past every number
  const fmt = (n) => (!Number.isFinite(n) ? '∞' : n >= 1e15 ? n.toExponential(1).replace('+', '') : n >= 1e12 ? (n / 1e12).toFixed(2) + 'T' : n >= 1e9 ? (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e5 ? (n / 1e3).toFixed(1) + 'K' : Math.floor(n).toLocaleString('en-GB'));
  let rematch = null; // Restart in the pause menu marches the same level again
  KP.on('game:exit', () => { rematch = null; });

  KP.registerGame({
    id: ID, name: 'Bolt Brigade', kind: 'progressive',
    description: 'March your crossbow knights down the castle causeway. Shoot the rune arches to grow your squad, stop the bog imps, and smash into the gatehouse.',
    howTo: {
      goal: 'Reach the gatehouse at the end of the causeway with at least one knight. 30 levels.',
      steps: [
        'Your squad walks forward by itself, and every knight takes turns to shoot bolts straight ahead. You only slide left and right.',
        'A bigger squad gets wider, and never stops growing. Its bolts cover more of the road, but more things can touch it too.',
        'Rune arches stand across the road, one on each half. Walk through a half to use it: blue (round top) multiplies your knights, amber (square top) adds or takes away.',
        'Every bolt that hits an arch raises its number: an x arch by 0.01, a + or - arch by 1. So you can shoot a minus up into a plus. An arch never takes your last knight.',
        'Hay bales and crates have a number: shoot it down to 0. Knights who walk into one are spent on it. Some bales hold a prize: more knights.',
        'Bog imps run at you. One with no number falls to one hit, and costs a knight if it reaches you. A number over a horde is what each of them has: they take more bolts, and cost more knights the more of it is left. Armoured ones have the biggest.',
        'Powder barrels: shoot one and it blasts every imp, bale and barrel near it. Walk into one, or let it go off at your feet, and you lose a third of the squad.',
        'Turning arches: the two halves change places. The ring over the arch fills up until the next turn; a tick means it will not turn again.',
        'Swinging blades cannot be shot. The red mark on the road is what the blade hits: walk where it is not. Where the road splits, you cannot cross the middle wall, so pick your side before it.',
        'Mud slingers stand still and lob mud at you. A ring shows where it lands: step out. Drummers make the imps run faster until you shoot them.',
        'Road banners stand by the way. Walk through one to lift it: the squad walks slower, but the next arch works twice (a x2 makes x4, but a -10 makes -20 too).',
        'A weapon rack sits on some cartwheel stacks. Shoot the stack down (do not walk into it) and the whole squad gets twin crossbows: wider and harder bolts, for the rest of the run.',
        'On some levels the Moss Ogre waits before the end. It is slow but has a big number. If it reaches you, knights are spent on it, as on a crate.',
        'Reach the gatehouse to win the level. Then the squad crashes on through its rows of cartwheel stacks: every stack you break pays crowns, and so does every knight left at the end.',
        'Lose your last knight before the gatehouse and the run ends, but you keep the crowns you won (also when you leave or start again in the middle).',
        'Spend crowns at the Muster: Fire Rate, Damage, Tithe (more crowns) and +1 Knight at the start.',
      ],
      controls: [
        '[[pad:Hold {slide}: the squad is under the pointer at once. Or {left+right}: slide.|{left+right}: slide the squad.]]',
        '{again}: march the level again at once. {march}: March (at the Muster).',
        '[[pad:Settings (the gear): the squad can follow the pointer without holding.|]]',
      ],
      tips: ['A small ghost number under an arch says how many knights you will have (it counts a banner you carry).', 'At the gatehouse, aim at one stack at a time: a broken one lets the squad through for free.', 'Shoot the hay bales with a prize before you reach them.', 'Behind a bale or an arch, imps are safe from your bolts: they stop at the first thing they hit.', 'Your best distance on each level shows on the bar at the top.'],
    },
    width: 960, height: 600, hideHostTitle: true,
    icon: { rows: ['...YY...', '..YYYY..', '..BBBB..', '.BBYYBB.', '.BBYYBB.', '..BBBB..', '..K..K..', '..K..K..'], palette: { Y: '#f4c542', B: '#2f5fb8', K: '#3b2f2a' } },
    achievements: [
      { id: 'first', name: 'Over the Moat', desc: 'Reach the gatehouse on a level.' },
      { id: 'turn', name: 'Change of Heart', desc: 'Shoot an arch from bad to good.' },
      { id: 'prize', name: 'Hay Day', desc: 'Shoot open a hay bale with a prize.' },
      { id: 'armour', name: 'Tin Opener', desc: 'Drop an armoured imp.' },
      { id: 'hundred', name: 'A Hundred Strong', desc: 'Have 100 knights at once.' },
      { id: 'muster', name: 'Well Drilled', desc: 'Buy 10 pips on one banner.' },
      { id: 'all', name: 'Ten Leagues', desc: 'Win levels 1 to 10.', goal: 10 },
      { id: 'lone', name: 'Last Knight Standing', desc: 'Reach the gatehouse with only one knight.', secret: true },
      { id: 'ogre', name: 'Ogre Toppler', desc: 'Shoot down the Moss Ogre.' },
      { id: 'rack', name: 'Twice Armed', desc: 'Shoot down a weapon rack for twin crossbows.' },
      { id: 'banner', name: 'Banner Bearer', desc: 'Lift a road banner and gain twice at the next arch.' },
      { id: 'gate5', name: 'Battering Ram', desc: 'Break 5 gatehouse stacks in one run.' },
      { id: 'causeway', name: 'The Whole Causeway', desc: 'Win all 30 levels.', goal: 30 },
    ],
    uses: ['left', 'right', 'pause'],
    pad: { 2: 'again', 3: 'march' },
    actions: [
      { id: 'slide', label: 'Move the squad to the pointer (hold) / press a button', keys: ['Mouse0', null] },
      { id: 'march', label: 'March / Next (cards)', keys: ['Space', 'Enter'] },
      { id: 'again', label: 'March again', keys: ['KeyR', null] },
      { id: 'back', label: 'Go back (menus)', keys: ['Mouse2', 'Backspace'] },
    ],
    progress(save) { const P = BB.makeProgress({ get: save.get.bind(save), set() {} }), n = P.cleared(), D = P.data(); return n ? (n >= BB.LEVELS.length ? 'All ' + n + ' levels' : 'Level ' + P.next() + ' of ' + BB.LEVELS.length) + ' · ' + fmt(D.crowns) + ' crowns' : D.runs ? 'Level 1 of ' + BB.LEVELS.length : 'New game'; },

    create(ctx) {
      const inp = ctx.input, P = BB.makeProgress(ctx.save), calm = () => !!ctx.reduceMotion, low = () => ctx.quality === 'low';
      const tl = () => H > W;
      let mode = 'muster', over = null, t = 0, btns = [], at = 0, mx = -1, my = -1, g = ctx.g;
      let lvl = P.next(), R = null, res = null, endT = 0, keys = false, wipe = null, pops = [], puffs = [], booms = [], news = [], shake = 0, fireT = 0, fireN = 0, purseT = 0, seed = 1, said = {};
      const opts = () => P.data().opts;
      const tone = (f, d, type, v, o) => { if (opts().sound) ctx.audio.tone(Object.assign({ freq: f, dur: d || 0.08, type: type || 'triangle', vol: v || 0.06 }, o)); };
      const hiss = (d, v, f) => { if (opts().sound) ctx.audio.noise({ dur: d, vol: v, filter: f }); };
      const sfx = (n) => { if (opts().sound) ctx.audio.play(n, { caption: false }); };
      const music = () => { if (opts().music) ctx.audio.music.play(BB.TUNE); else ctx.audio.music.stop(); };
      const sarge = (s) => ctx.say(s, { speaker: 'Sergeant' });
      const met = (k) => { const m = ctx.save.get('met', []), a = Array.isArray(m) ? m : []; if (a.includes(k)) return true; ctx.save.set('met', a.concat(k)); return false; };
      const maxOpen = () => { let n = 1; for (const L of BB.LEVELS) if (P.open(L.n)) n = L.n; return n; };

      /* ---------- going places ---------- */
      function go(fn) { if (wipe) return; if (calm()) { fn(); return; } wipe = { t: 0, fn, done: false }; }
      // left or restarted in the middle: its crowns are kept, like a lost run. Past the gatehouse it is still a win.
      function abandon() { if (R && !R.over && !res) { res = P.finish(lvl, R); purseT = 0.6; if (res.win) grant(); } }
      function grant() {
        ctx.result({ outcome: 'win' }); ctx.achieve('first'); const ten = BB.LEVELS.slice(0, 10).filter((L) => P.won(L.n)).length;
        ctx.progress('all', ten); if (ten >= 10) ctx.achieve('all');
        ctx.progress('causeway', P.cleared()); if (P.cleared() >= BB.LEVELS.length) ctx.achieve('causeway');
        if (R.stacks >= 5) ctx.achieve('gate5');
      }
      function begin(n) {
        abandon();
        lvl = cl(n, 1, maxOpen()); rematch = lvl; seed = (seed * 7 + lvl * 131 + 17) >>> 0;
        R = BB.makeRun(BB.LEVELS[lvl - 1], P.data().up, seed); mode = 'play'; over = null; res = null; endT = 0; pops = []; puffs = []; booms = []; layout();
        if (lvl === 1 && !met('drag')) sarge(onTouch() ? 'Hold your finger on the road and slide it: the squad follows. They shoot by themselves.' : kf('[[pad:Hold {slide} and the squad goes where you point. Or use {left+right}.|Slide the squad with {left+right}.]] They shoot by themselves.'));
      }
      function toMuster() { abandon(); mode = 'muster'; over = null; R = null; res = null; lvl = Math.min(lvl, maxOpen()); layout(); }
      function finish() {
        res = P.finish(lvl, R); purseT = 1;
        if (res.win) { sfx('win'); grant(); } else { sfx('lose'); ctx.result({ outcome: 'lose' }); }
      }

      /* ---------- buttons ---------- */
      const inR = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
      // (K6-O) the Muster's two sides are drawn smaller, each from its own corner (the user found them cramped). A button in a
      // group keeps its own drawing size (lx, ly, lw, lh); x, y, w, h are where it really is on the screen, for the mouse and pad.
      const GRP = { L: { a: [14, 14], to: [14, 14], s: 0.76 }, R: { a: [948, 86], to: [946, 66], s: 0.7 } };
      const boxOn = () => { GRP.C = { a: [480, 300], to: [W / 2, H / 2], s: Math.min(1.5, (W - 36) / 360) }; return 'C'; }; // (K11-V: upright, the boxes are drawn bigger, in the middle)
      const grpT = (k) => { const G = GRP[k]; g.translate(G.to[0], G.to[1]); g.scale(G.s, G.s); g.translate(-G.a[0], -G.a[1]); };
      const btn = (o) => { if (o.grp) { const G = GRP[o.grp]; Object.assign(o, { lx: o.x, ly: o.y, lw: o.w, lh: o.h, x: G.to[0] + (o.x - G.a[0]) * G.s, y: G.to[1] + (o.y - G.a[1]) * G.s, w: o.w * G.s, h: o.h * G.s }); } btns.push(o); };
      // (K11-V) held upright: the level at the top, the four things to buy and a wide March at the bottom, the squad between them
      const ROW = 92, rowY = (i) => H - 494 + i * (ROW + 6);
      function musterTall() {
        const q = (id) => { const p = P.price(id); return { price: p, off: p == null || p > P.data().crowns }; };
        if (lvl > 1) btn({ x: 28, y: 84, w: 64, h: 76, arrow: -1, fn: () => { lvl--; tone(520, 0.04); layout(); } });
        if (lvl < maxOpen()) btn({ x: W - 92, y: 84, w: 64, h: 76, arrow: 1, fn: () => { lvl++; tone(620, 0.04); layout(); } });
        BB.UP_IDS.slice(0, 3).forEach((id, i) => {
          btn(Object.assign({ x: W - 268, y: rowY(i) + 14, w: 158, h: ROW - 28, up: id, fn: () => buy(id) }, q(id)));
          btn(Object.assign({ x: W - 102, y: rowY(i) + 14, w: 78, h: ROW - 28, label: 'Max', up: id, max: true, fn: () => buy(id, true) }, q(id)));
        });
        btn(Object.assign({ x: 16, y: rowY(3), w: W - 32, h: 84, label: '+1 Knight', up: 'knight', fn: () => buy('knight') }, q('knight')));
        btn({ x: 16, y: H - 106, w: W - 32, h: 90, label: 'March!', big: true, fn: () => go(() => begin(lvl)) });
        btn({ x: W - 66, y: 20, w: 46, h: 46, gear: true, fn: () => { over = 'set'; at = 0; layout(); } });
      }
      function layout() {
        btns = [];
        const grp = tl() && over ? boxOn() : undefined;
        if (over === 'set') {
          const row = (y, label, key) => btn({ grp, x: 330, y, w: 300, h: 48, label: label + ': ' + (opts()[key] ? 'On' : 'Off'), fn: () => { P.setOpt(key, !opts()[key]); if (key === 'music') music(); tone(660, 0.05); layout(); } });
          row(190, 'Sound', 'sound'); row(250, 'Music', 'music'); row(310, 'Follow the pointer', 'follow');
          btn({ grp, x: 380, y: 400, w: 200, h: 50, label: 'Close', main: true, fn: () => { over = null; layout(); } });
        } else if (mode === 'muster' && tl()) musterTall();
        else if (mode === 'muster') {
          if (lvl > 1) btn({ grp: 'L', x: 24, y: 118, w: 40, h: 64, arrow: -1, fn: () => { lvl--; tone(520, 0.04); layout(); } });
          if (lvl < maxOpen()) btn({ grp: 'L', x: 256, y: 118, w: 40, h: 64, arrow: 1, fn: () => { lvl++; tone(620, 0.04); layout(); } });
          btn({ grp: 'L', x: 24, y: 262, w: 272, h: 70, label: 'March!', big: true, fn: () => go(() => begin(lvl)) });
          const kp = P.price('knight');
          btn({ grp: 'L', x: 24, y: 348, w: 272, h: 64, label: '+1 Knight', up: 'knight', price: kp, off: kp == null || kp > P.data().crowns, fn: () => buy('knight') });
          BB.UP_IDS.slice(0, 3).forEach((id, i) => {
            const y = 92 + i * 160, p = P.price(id);
            btn({ grp: 'R', x: 680, y: y + 100, w: 164, h: 38, label: 'Buy', up: id, price: p, off: p == null || p > P.data().crowns, fn: () => buy(id) });
            btn({ grp: 'R', x: 852, y: y + 100, w: 72, h: 38, label: 'Max', up: id, max: true, off: p == null || p > P.data().crowns, fn: () => buy(id, true) });
          });
          btn({ x: 896, y: 14, w: 46, h: 46, gear: true, fn: () => { over = 'set'; at = 0; layout(); } });
        } else if (over === 'card') {
          const won = R && R.over === 'win', last = lvl >= BB.LEVELS.length;
          if (won && !last) btn({ grp, x: 340, y: 360, w: 280, h: 56, label: 'Next level', big: true, fn: () => go(() => begin(lvl + 1)) });
          btn({ grp, x: 340, y: won && !last ? 428 : 360, w: 134, h: 46, label: 'Again', fn: () => go(() => begin(lvl)) });
          btn({ grp, x: 486, y: won && !last ? 428 : 360, w: 134, h: 46, label: 'Muster', fn: () => go(toMuster) });
        }
        at = cl(at, 0, Math.max(0, btns.length - 1));
      }
      function buy(id, max) {
        const before = P.data().up[id], n = max ? P.buyMax(id) : P.buy(id) ? 1 : 0;
        if (n) { sfx('coin'); tone(880, 0.06, 'square', 0.05); purseT = 0.6; const now = P.data().up[id]; if (now >= 10) ctx.achieve('muster'); if (Math.floor(now / 5) > Math.floor(before / 5)) tone(1320, 0.12, 'triangle', 0.06, { delay: 0.06 }); }
        else tone(180, 0.1, 'square', 0.05);
        layout();
      }
      function updButtons() {
        const mo = inp.mouse, o = mo.inside ? btns.findIndex((b) => inR(b, mo.x, mo.y)) : -1;
        if (Math.abs(mo.x - mx) + Math.abs(mo.y - my) > 1.5) { mx = mo.x; my = mo.y; if (o >= 0) at = o; }
        if (inp.wasPressed('slide') && o >= 0) { at = o; if (!btns[o].off || btns[o].up) btns[o].fn(); return true; }
        return false;
      }

      /* ---------- the march ---------- */
      const ZQ = A.zOf(0);
      function updPlay(dt) {
        if (over === 'set') { if (inp.wasPressed('back')) { over = null; layout(); return; } updButtons(); return; }
        if (R.over) {
          endT += dt; if (endT > BB.TIME.card && !over) { over = 'card'; at = 0; layout(); }
          if (over === 'card') { if (inp.wasPressed('again')) { go(() => begin(lvl)); return; } if (inp.wasPressed('march') && btns[0]) { btns[0].fn(); return; } if (inp.wasPressed('back')) { go(toMuster); return; } updButtons(); }
          stepFx(dt); return;
        }
        if (inp.wasPressed('again')) { go(() => begin(lvl)); return; }
        const mo = inp.mouse, ax = (inp.isDown('right') ? 1 : 0) - (inp.isDown('left') ? 1 : 0), [lo, hi] = BB.bounds(R), lim = (x) => cl(x, lo, hi);
        // (K10-A) the mouse: the squad is under the pointer at once (R.snap). Keys and the controller slide, as before.
        if (ax) { keys = true; R.snap = false; R.tx = lim(R.sx + ax * 0.6); }
        else if (inp.isDown('slide') || (!keys && opts().follow && mo.inside)) { keys = false; R.snap = true; R.tx = lim(A.laneOf(mo.x, ZQ)); }
        else if (keys) { R.tx = R.sx; keys = false; }
        BB.step(R, dt);
        for (const e of R.ev) heard(e);
        R.ev.length = 0;
        // the Sergeant's first words about arches and prizes
        const a = BB.next(R); if (a && a.d - R.d < 26 && R.t > 5 && !said.arch && lvl <= 2) { said.arch = 1; if (!met('arch')) sarge('Shoot an arch to raise its number, then walk through the half you want.'); }
        if (!said.prize && R.bales.some((q) => q.prize && !q.dead && !q.passed && q.d - R.d < 24)) { said.prize = 1; if (!met('prize')) sarge('A bale with a prize! Shoot it open for more knights.'); }
        if (!said.banner && R.banners.some((f) => !f.passed && f.d - R.d < 22)) { said.banner = 1; if (!met('banner')) sarge('A road banner! Walk through it: we slow down, but the next arch works twice. Good or bad!'); }
        if (!said.rack && R.bales.some((q) => q.rack && !q.dead && !q.passed && q.d - R.d < 26)) { said.rack = 1; if (!met('rack')) sarge('A weapon rack on that stack! Shoot it down, do not walk into it.'); }
        if (!said.ogre && R.imps.some((m) => m.ogre && m.awake && !m.dead)) { said.ogre = 1; if (!met('ogre')) sarge('The Moss Ogre! Pour bolts into it before it reaches us.'); }
        // (K10-A) the Sergeant says what each new thing is, the first time you ever see one
        const near = (d) => d >= R.d && d - R.d < 34, look = { P: () => R.bales.some((q) => q.powder && !q.dead && near(q.d)), A4: () => R.arches.some((x) => x.turn && !x.passed && near(x.d)), X: () => R.blades.some((b) => !b.passed && near(b.d)), S: () => R.splits.some((s) => near(s.d)), L: () => R.imps.some((m) => m.sling && !m.dead && near(m.d)), D: () => R.imps.some((m) => m.drum && !m.dead && near(m.d)) };
        for (const k in look) if (!said[k] && look[k]()) { said[k] = 1; if (!met('new' + k)) sarge(BB.NEW[k].say); }
        fireT -= dt; if (fireT <= 0 && R.n > 0) { fireT += Math.max(0.11, 1 / (R.n * R.st.fire)); if (fireT < 0) fireT = 0; tone(1560 + (fireN++ % 3) * 70, 0.02, 'square', 0.012); } // (K10-E) an even beat
        stepFx(dt);
      }
      function at3(x, d) { const z = A.zOf(d - R.d); return { x: A.xOf(x, z), y: A.yOf(z), z }; }
      const lost = (n, why) => pops.push({ x: A.xOf(R.sx, ZQ), y: A.yOf(ZQ) - 90, s: (why || '') + '−' + fmt(n), t: 0, bad: true, big: !!why });
      function splash(u) { hiss(0.12, 0.06, 500); for (let i = 0; i < (low() ? 4 : 9); i++) puffs.push({ x: A.xOf(u.x, ZQ), y: A.yOf(ZQ), vx: (Math.random() - 0.5) * 220, vy: -60 - Math.random() * 110, t: 0, c: i % 2 ? '#4b3621' : '#6b4b28' }); }
      function heard(e) {
        if (e.k === 'kill') { const p = at3(e.m.x, e.m.d); pops.push({ x: p.x, y: p.y - 30 * A.sc(p.z), s: '+' + (e.m.armour || e.m.sling || e.m.drum ? BB.worth(e.m.max, 'armour') : BB.PAY.imp), t: 0 }); tone(e.m.armour ? 300 : 520 + Math.random() * 120, 0.06, 'triangle', 0.05); if (e.m.armour) ctx.achieve('armour'); }
        else if (e.k === 'bite') { tone(140, 0.12, 'sawtooth', 0.05); shake = Math.max(shake, 0.12); if (e.n > 1) lost(e.n); }
        else if (e.k === 'boom') { const p = at3(e.q.x, e.q.d); booms.push({ x: p.x, y: p.y, s: A.sc(p.z), t: 0 }); hiss(0.4, 0.14, 420); tone(70, 0.3, 'sawtooth', 0.07); if (R.d > e.q.d - 12) shake = Math.max(shake, 0.2); }
        else if (e.k === 'burn') { lost(e.n, 'Blast '); shake = 0.3; }
        else if (e.k === 'cut') { lost(e.n, 'Blade '); hiss(0.14, 0.1, 3800); tone(170, 0.16, 'square', 0.05); shake = Math.max(shake, 0.22); }
        else if (e.k === 'mud') { lost(e.n, 'Mud '); splash(e.u); tone(120, 0.14, 'sine', 0.08); shake = Math.max(shake, 0.15); }
        else if (e.k === 'splat') splash(e.u);
        else if (e.k === 'lob') tone(330, 0.16, 'sine', 0.05, { slide: -140 });
        else if (e.k === 'turned') { if (e.a.d - R.d < 30) { tone(392, 0.07, 'triangle', 0.05); tone(523, 0.08, 'triangle', 0.05, { delay: 0.06 }); } }
        else if (e.k === 'bale' || e.k === 'stack') { const p = at3(e.q.x, e.q.d), wh = e.q.wheel; for (let i = 0; i < (low() ? 4 : 10); i++) puffs.push({ x: p.x, y: p.y - 14, vx: (Math.random() - 0.5) * 160, vy: -80 - Math.random() * 120, t: 0, c: wh ? (i % 2 ? '#5b3a1e' : '#8a5a2b') : e.q.crate ? '#8a5a2b' : '#d9b24a' }); hiss(0.18, 0.08, wh ? 700 : 1400); if (wh) tone(196, 0.1, 'square', 0.05);
          pops.push({ x: p.x, y: p.y - 50 * A.sc(p.z), s: e.prize ? '+' + e.prize + ' knights' : '+' + BB.worth(e.q.max, wh ? 'stack' : 'bale'), t: 0, big: !!e.prize || e.k === 'stack' }); if (e.prize) { ctx.achieve('prize'); tone(990, 0.1, 'triangle', 0.07); } }
        else if (e.k === 'rack') { ctx.achieve('rack'); tone(880, 0.1, 'triangle', 0.07); tone(1320, 0.14, 'triangle', 0.06, { delay: 0.08 }); pops.push({ x: A.xOf(R.sx, ZQ), y: A.yOf(ZQ) - 130, s: 'Twin crossbows!', t: 0, big: true }); }
        else if (e.k === 'banner') { tone(660, 0.1, 'triangle', 0.06); tone(990, 0.1, 'triangle', 0.05, { delay: 0.06 }); pops.push({ x: A.xOf(R.sx, ZQ), y: A.yOf(ZQ) - 130, s: 'Next arch ×2', t: 0, big: true }); }
        else if (e.k === 'ogre') { const p = at3(e.m.x, e.m.d); ctx.achieve('ogre'); tone(110, 0.3, 'sawtooth', 0.07); tone(784, 0.2, 'triangle', 0.06, { delay: 0.15 }); shake = Math.max(shake, 0.25); pops.push({ x: p.x, y: p.y - 90 * A.sc(p.z), s: '+' + BB.worth(e.m.max, 'ogre'), t: 0, big: true }); }
        else if (e.k === 'gate') { tone(523, 0.12, 'triangle', 0.07); tone(784, 0.16, 'triangle', 0.07, { delay: 0.1 }); pops.push({ x: W / 2, y: 230, s: 'Gatehouse! +' + R.flag, t: 0, big: true }); if (R.n === 1) ctx.achieve('lone'); if (!met('gate')) sarge('The gatehouse! The level is won. Now smash through as many stacks as you can.'); }
        else if (e.k === 'spend') { hiss(0.25, 0.1, 600); shake = Math.max(shake, 0.25); pops.push({ x: A.xOf(R.sx, ZQ), y: A.yOf(ZQ) - 90, s: '−' + e.n, t: 0, bad: true }); }
        else if (e.k === 'arch') { const good = e.to >= e.from; if (e.twice && e.to > e.from) ctx.achieve('banner'); tone(good ? 784 : 220, 0.14, 'triangle', 0.08); if (good) tone(1175, 0.12, 'triangle', 0.06, { delay: 0.07 }); pops.push({ x: A.xOf(R.sx, ZQ), y: A.yOf(ZQ) - 100, s: (e.to >= e.from ? '+' : '−') + fmt(Math.abs(e.to - e.from)), t: 0, bad: !good, big: true }); if (R.n >= 100) ctx.achieve('hundred'); }
        else if (e.k === 'turn') { ctx.achieve('turn'); tone(1046, 0.1, 'sine', 0.06); }
        else if (e.k === 'win' || e.k === 'lose') finish();
      }
      function stepFx(dt) {
        for (const p of pops) p.t += dt; pops = pops.filter((p) => p.t < 1);
        for (const p of puffs) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 400 * dt; } puffs = puffs.filter((p) => p.t < 0.8);
        for (const b of booms) b.t += dt; booms = booms.filter((b) => b.t < 0.45);
        shake = Math.max(0, shake - dt); purseT = Math.max(0, purseT - dt);
        if (pops.length > 40) pops.splice(0, pops.length - 40);
      }

      /* ---------- drawing ---------- */
      function panel(x, y, w, h, r) { g.fillStyle = 'rgba(0,0,0,.35)'; rr(g, x + 4, y + 6, w, h, r); g.fill(); g.fillStyle = CREAM; rr(g, x, y, w, h, r); g.fill(); g.strokeStyle = EDGE; g.lineWidth = 4; g.stroke(); }
      function drawBtns() {
        btns.forEach((b0, i) => { if (!b0.grp) { drawBtn(b0, i); return; } g.save(); grpT(b0.grp); drawBtn(Object.assign({}, b0, { x: b0.lx, y: b0.ly, w: b0.lw, h: b0.lh }), i); g.restore(); });
      }
      function drawBtn(b, i) {
        {
          const hot = i === at; g.globalAlpha = b.off && !b.max ? 0.55 : b.off ? 0.4 : 1;
          if (b.gear) { A.gear(g, b.x + b.w / 2, b.y + b.h / 2, hot); g.globalAlpha = 1; return; }
          if (b.arrow) { g.fillStyle = hot ? '#fff3cf' : CREAM; rr(g, b.x, b.y, b.w, b.h, 10); g.fill(); g.strokeStyle = hot ? '#f4c542' : EDGE; g.lineWidth = 3; g.stroke(); const cx = b.x + b.w / 2, cy = b.y + b.h / 2; poly(g, INK, cx + b.arrow * 9, cy, cx - b.arrow * 7, cy - 11, cx - b.arrow * 7, cy + 11); g.globalAlpha = 1; return; }
          const top = b.big ? ['#ffe08a', '#f4c542', '#6b4a12'] : b.up === 'knight' ? ['#7aa2e8', '#3f6cc8', NAVY] : b.up ? ['#f3e6c8', '#e2cfa3', EDGE] : b.main ? ['#ffe08a', '#f4c542', '#6b4a12'] : ['#f3e6c8', '#e2cfa3', EDGE];
          g.fillStyle = 'rgba(0,0,0,.35)'; rr(g, b.x, b.y + 4, b.w, b.h, 12); g.fill();
          g.fillStyle = hot ? '#fff6d8' : top[0]; rr(g, b.x, b.y, b.w, b.h, 12); g.fill(); g.strokeStyle = hot ? '#fff' : top[2]; g.lineWidth = hot ? 4 : 3; g.stroke();
          const cx = b.x + b.w / 2, cy = b.y + b.h / 2, light = b.up === 'knight' && !hot;
          if (b.up === 'knight' && tl()) { A.knight(g, b.x + 44, b.y + b.h - 14, 1.4, t, 0); txt(g, '+1 Knight', b.x + 88, cy - 13, 26, light ? '#fff' : INK, { w: 900, a: 'left' }); txt(g, 'you start with ' + BB.stats(P.data().up).start, b.x + 88, cy + 17, 17, light ? '#dfe7ff' : SOFT, { w: 700, a: 'left' }); if (b.price == null) txt(g, 'All bought', b.x + b.w - 24, cy, 20, light ? '#e8eeff' : SOFT, { w: 800, a: 'right' }); else { const w = fmt(b.price); txt(g, w, b.x + b.w - 24, cy, 24, light ? '#ffe7a6' : INK, { w: 900, a: 'right' }); A.crown(g, b.x + b.w - 44 - w.length * 14, cy, 12); } g.globalAlpha = 1; return; }
          if (b.up === 'knight') { A.knight(g, b.x + 34, b.y + b.h - 10, 1.05, t, 0); txt(g, '+1 Knight', b.x + 140, cy - 10, 20, light ? '#fff' : INK, { w: 900 }); if (b.price == null) txt(g, 'all bought', b.x + 140, cy + 14, 13, light ? '#e8eeff' : SOFT, { w: 700 }); else { A.crown(g, b.x + 110, cy + 14, 7); txt(g, fmt(b.price), b.x + 122, cy + 14, 15, light ? '#ffe7a6' : INK, { w: 800, a: 'left' }); } txt(g, 'start: ' + BB.stats(P.data().up).start, b.x + b.w - 12, b.y + 14, 11, light ? '#dfe7ff' : SOFT, { w: 700, a: 'right' }); g.globalAlpha = 1; return; }
          if (b.up && !b.max && tl()) { if (b.price == null) txt(g, 'All bought', cx, cy, 20, INK, { w: 800 }); else { txt(g, 'Buy', cx, cy - 13, 20, INK, { w: 900 }); const w = fmt(b.price); A.crown(g, cx - w.length * 5.5 - 6, cy + 14, 9); txt(g, w, cx + 8, cy + 14, 19, INK, { w: 800 }); } g.globalAlpha = 1; return; }
          if (b.up && !b.max) { if (b.price == null) txt(g, 'All bought', cx, cy, 16, INK, { w: 800 }); else { txt(g, 'Buy', b.x + 34, cy, 16, INK, { w: 900 }); A.crown(g, b.x + 76, cy, 8); txt(g, fmt(b.price), b.x + 90, cy, 16, INK, { w: 800, a: 'left' }); } g.globalAlpha = 1; return; }
          txt(g, b.label, cx, cy + 1, (b.big ? 28 : 18) * (tl() && !b.grp ? 1.3 : 1), INK, { w: 900, f: b.big ? A.SER : A.UI });
          g.globalAlpha = 1;
        }
      }
      function purse(x, y) {
        const D = P.data(), run = R ? BB.crowns(R) : 0, pulse = purseT > 0 && !calm() ? 1 + 0.08 * Math.sin(purseT * 20) : 1;
        g.fillStyle = 'rgba(40,26,14,.78)'; rr(g, x, y, 170, 40, 20); g.fill(); A.crown(g, x + 22, y + 20, 12 * pulse);
        txt(g, fmt(D.crowns + (R && !res ? run : 0)), x + 42, y + 21, 18, '#ffe7a6', { w: 900, a: 'left' });
        if (R && run) txt(g, '+' + fmt(run) + ' this run', x + 160, y + 56, 13, '#fff', { w: 800, a: 'right', st: 'rgba(40,26,14,.8)', lw: 4 });
      }
      function bar() {
        const p = R ? BB.pct(R) : 0, best = P.best(lvl) / 100, x = tl() ? 20 : 300, y = tl() ? 76 : 16, w = tl() ? W - 78 : 340;
        g.fillStyle = 'rgba(30,20,10,.6)'; rr(g, x, y, w, 22, 11); g.fill(); g.fillStyle = '#f4c542'; if (p > 0.01) { rr(g, x + 3, y + 3, (w - 6) * p, 16, 8); g.fill(); }
        if (best > 0 && best < 1) { const bx = x + 3 + (w - 6) * best; g.fillStyle = '#fff'; g.fillRect(bx - 1.5, y - 4, 3, 30); txt(g, 'best', bx, y + 36, 10, '#fff', { w: 800, st: 'rgba(0,0,0,.6)', lw: 3 }); }
        txt(g, Math.floor(p * 100 + 1e-9) + '%', x + w / 2, y + 11, 13, '#fff', { w: 900, st: 'rgba(40,20,10,.85)', lw: 4 });
        g.fillStyle = '#5a3b1c'; g.fillRect(x + w + 8, y - 4, 3, 30); poly(g, RED, x + w + 11, y - 4, x + w + 30, y + 3, x + w + 11, y + 10);
        txt(g, 'Level ' + lvl, 24, 26, 24, '#fff', { w: 900, a: 'left', f: A.SER, st: 'rgba(40,20,10,.7)', lw: 5 }); txt(g, BB.LEVELS[lvl - 1].name, 24, 52, 13, '#ffe7c8', { w: 700, a: 'left', st: 'rgba(40,20,10,.7)', lw: 4 });
      }
      // the squad: where BB.spot says each one stands (its bolts start there too)
      function drawSquad(n, sx, flash) {
        const Q = R || { n, sx, side: -1 }, q = BB.ranks(n), sp = BB.span(Q, sx), twin = !!(R && R.weapon > 0), rows = [];
        for (let i = 0; i < q.m; i++) { const p = BB.spot(Q, i, q, sp); rows.push([p[1], p[0], i]); }
        rows.sort((a, b) => b[0] - a[0]); for (const [d, lx, i] of rows) { const z = A.zOf(d), s = A.sc(z) * (0.82 - 0.14 * cl((q.m - 20) / 150, 0, 1)); (q.m > BB.DRAWN ? A.knightPic : A.knight)(g, A.xOf(lx, z), A.yOf(z), s, calm() ? 0 : t, i * 0.7, flash, twin); }
        const z = A.zOf(0.9), x = A.xOf(sx, z), y = A.yOf(z) - 46 * A.sc(z) - 14, s = fmt(n), w = 18 + s.length * 12;
        if (R && R.carry) A.carried(g, x - w / 2 - 10, y + 14, calm() ? 0 : t);
        g.fillStyle = '#2f5fb8'; rr(g, x - w / 2, y - 15, w, 30, 15); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.stroke(); txt(g, s, x, y + 1, 19, '#fff', { w: 900 });
      }
      function drawWorld() {
        const off = R ? R.d : 0, sh = shake > 0 && !calm() ? (Math.random() - 0.5) * 8 * shake / 0.25 : 0;
        g.save(); g.translate(sh, 0);
        A.sky(g, t); A.causeway(g, t, off);
        if (!R) { // the Muster: one squad waiting, and imps far off
          for (let i = 0; i < 8; i++) { const z = A.zOf(34 + (i % 2) * 2); A.imp(g, A.xOf(-0.7 + i * 0.2, z), A.yOf(z), A.sc(z), calm() ? 0 : t, i, i === 3, false); }
          drawSquad(BB.stats(P.data().up).start, 0, false); g.restore(); return;
        }
        const list = [], vis = (d) => d - R.d < A.VIEW - A.BACK && d - R.d > -A.BACK;
        // the gatehouse (seen from far off, behind its rows of stacks), and a chalk line where it is reached
        const gd = R.gateEnd + 3; if (gd - R.d > -A.BACK) list.push([gd, () => A.gatehouse(g, A.zOf(gd - R.d), calm() ? 0 : t)]);
        if (vis(R.L.len) && !R.reached) list.push([R.L.len, () => { const z = A.zOf(R.L.len - R.d), y = A.yOf(z); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = Math.max(1.5, 4 * A.sc(z)); g.beginPath(); g.moveTo(A.xOf(-1, z), y); g.lineTo(A.xOf(1, z), y); g.stroke(); }]);
        for (const f of R.banners) if (!f.taken && vis(f.d) && f.d - R.d > -1) list.push([f.d, () => { const z = A.zOf(f.d - R.d); A.roadBanner(g, A.xOf(f.x, z), A.yOf(z), A.sc(z) * 1.2, calm() ? 0 : t); }]);
        const nx = BB.next(R);
        for (const a of R.arches) if (vis(a.d) && a.d - R.d > -0.6) list.push([a.d, () => { const z = A.zOf(a.d - R.d), fade = a.passed ? cl((a.d - R.d + 0.6) / 1.2, 0, 0.6) : 1; for (const side of [0, 1]) { const h = side ? a.R : a.L; A.arch(g, z, side, BB.archText(h), h.op === 'mul', BB.archGood(h), a.flash[side] > 0 ? (a.flash[side] -= 1 / 60) : 0, fade); }
          if (a === nx && a.d - R.d < 32 && !R.over) { const side = R.sx < 0 ? 0 : 1, n = BB.preview(R, a, side); txt(g, 'you will have ' + fmt(n) + (R.carry ? ' (banner: twice)' : ''), A.xOf(side ? 0.5 : -0.5, z), A.yOf(z) + 14, Math.max(11, 16 * A.sc(z)), R.carry ? '#cfe0ff' : '#fff', { w: 800, st: 'rgba(0,0,0,.55)', lw: 4 }); } }]);
        // (K10-A) the middle wall of a split road, the blades, the sign over a turning arch, and the mud
        for (const s of R.splits) for (let d = s.d; d < s.end; d += 1) { const a0 = Math.max(d, R.d - A.BACK + 0.01), a1 = Math.min(d + 1, s.end); if (a1 <= a0 || !vis(a0)) continue; list.push([d + 0.5, () => A.midWall(g, A.zOf(a0 - R.d), Math.min(1, A.zOf(a1 - R.d)), d === s.d)]); }
        for (const b of R.blades) if (vis(b.d)) list.push([b.d, () => { g.globalAlpha = b.passed ? 0.35 : 1; A.blade(g, A.zOf(b.d - R.d), BB.bladeX(b, R.t), BB.BLADE.w); g.globalAlpha = 1; }]);
        for (const a of R.arches) if (a.turn && !a.passed && vis(a.d)) list.push([a.d - 0.01, () => A.turnSign(g, A.zOf(a.d - R.d), 1 - cl(a.wait / a.turn, 0, 1), a.d - R.d <= BB.TURN.stop, a.wait < BB.TURN.warn)]);
        for (const q of R.bales) if ((!q.dead || q.passed && !q.smashed) && vis(q.d)) list.push([q.d, () => { const z = A.zOf(q.d - R.d), fl = q.flash > 0 ? (q.flash -= 1 / 60) : 0;
          if (q.powder) A.barrel(g, A.xOf(q.x, z), A.yOf(z), A.sc(z) * 1.25, Math.ceil(q.hp), calm() ? 0 : t, fl); else if (q.wheel) A.wheels(g, A.xOf(q.x, z), A.yOf(z), A.sc(z) * 1.25, Math.ceil(q.hp), q.gate, q.rack && R.weapon < 1, fl); else A.bale(g, A.xOf(q.x, z), A.yOf(z), A.sc(z) * 1.25, Math.ceil(q.hp), q.crate, q.prize, fl); }]);
        // (K10-A) a horde says its number once, over its front: "282 each" (hurt imps close by show their own)
        const front = new Map(); for (const m of R.imps) if (m.horde && m.max > 1 && !m.dead && vis(m.d) && m.d > R.d + 2) { const f = front.get(m.horde); if (!f || m.d < f.d) front.set(m.horde, m); }
        for (const m of front.values()) list.push([m.d - 0.02, () => { const z = A.zOf(m.d - R.d), s = A.sc(z); txt(g, fmt(m.max) + ' each', A.xOf(0, z), A.yOf(z) - 50 * s, Math.max(11, 17 * s), '#e6f5c8', { w: 900, st: '#2c3a18', lw: 4 }); }]);
        for (const m of R.imps) if ((!m.dead || (m.gone < 0.4 && !m.bit)) && vis(m.d)) list.push([m.d, () => { const z = A.zOf(m.d - R.d), x = A.xOf(m.x, z), y = A.yOf(z), s = A.sc(z) * (m.armour ? 1.15 : 0.9);
          if (m.ogre) { g.globalAlpha = m.dead ? Math.max(0, 1 - m.gone / 0.4) : 1; A.ogre(g, x, y + (m.dead ? m.gone * 40 * s : 0), A.sc(z) * 1.3, calm() ? 0 : t, Math.ceil(m.hp), m.flash > 0 || m.dead); g.globalAlpha = 1; return; }
          if (m.sling && !m.dead) { A.slinger(g, x, y, s * 1.2, calm() ? 0 : t, Math.ceil(m.hp), cl(1 - m.load / BB.SLING.every, 0, 1), m.flash > 0); return; }
          if (m.drum && !m.dead) { A.drummer(g, x, y, s * 1.2, calm() ? 0 : t, Math.ceil(m.hp), m.flash > 0); return; }
          if (m.dead) { g.globalAlpha = Math.max(0, 1 - m.gone / 0.4); A.imp(g, x, y + m.gone * 30 * s, s, t, 0, m.armour, true, false); g.globalAlpha = 1; return; }
          A.imp(g, x, y, s, calm() ? 0 : t, m.x * 40, m.armour, false, m.flash > 0); if (m.armour || (m.max > 1 && (!m.horde || (m.hp < m.max && m.d - R.d < 14)))) { const z1 = Math.ceil(m.hp); txt(g, z1 > 9999 ? fmt(Math.round(z1 / 100) * 100) : String(z1), x, y - 42 * s, Math.max(m.armour ? 10 : 8, (m.armour ? 15 : 11) * s), m.armour ? '#fff' : '#e6f5c8', { w: 900, st: '#333', lw: 3 }); } }]);
        list.sort((a, b) => b[0] - a[0]).forEach((e) => e[1]());
        // bolts
        g.strokeStyle = 'rgba(255,245,200,.95)'; g.lineWidth = 2; g.beginPath();
        for (const b of R.bolts) { const z0 = A.zOf(b.d - R.d), z1 = A.zOf(b.d - R.d + 1.4); if (z1 > 1) continue; g.moveTo(A.xOf(b.x, z0), A.yOf(z0) - 24 * A.sc(z0)); g.lineTo(A.xOf(b.x, z1), A.yOf(z1) - 24 * A.sc(z1)); }
        g.stroke();
        if (R.n > 0) drawSquad(R.n, R.sx, false);
        for (const u of R.muds) A.mudRing(g, u.x, BB.SLING.w, 1 - cl(u.t / BB.SLING.fly, 0, 1)); // (over the knights, so you can see it)
        for (const u of R.muds) { const f = 1 - cl(u.t / BB.SLING.fly, 0, 1), z0 = cl(A.zOf(u.d - R.d), 0, 1), x0 = A.xOf(u.fx, z0), y0 = A.yOf(z0) - 40 * A.sc(z0), x1 = A.xOf(u.x, ZQ), y1 = A.yOf(ZQ); A.mudBall(g, x0 + (x1 - x0) * f, y0 + (y1 - y0) * f - Math.sin(f * Math.PI) * 90, 5 + 9 * f); }
        for (const b of booms) A.boom(g, b.x, b.y, b.s, b.t / 0.45);
        g.restore();
        for (const p of puffs) { g.globalAlpha = 1 - p.t / 0.8; g.fillStyle = p.c; g.fillRect(p.x - 3, p.y - 3, 6, 6); } g.globalAlpha = 1;
        for (const p of pops) { g.globalAlpha = 1 - p.t; txt(g, p.s, p.x, p.y - p.t * 40, p.big ? 24 : 15, p.bad ? '#ff8a7a' : '#ffe7a6', { w: 900, st: 'rgba(40,20,10,.85)', lw: 4 }); } g.globalAlpha = 1;
      }
      function drawMusterTall() {
        drawWorld();
        const D = P.data(), L = BB.LEVELS[lvl - 1], st = BB.stats(D.up), cx = W / 2;
        panel(14, 12, W - 28, 226, 16);
        txt(g, 'Bolt Brigade', cx, 46, 38, RED, { w: 700, f: A.SER });
        g.fillStyle = 'rgba(122,90,50,.12)'; rr(g, 102, 78, W - 204, 90, 10); g.fill();
        txt(g, 'Level ' + lvl, cx, 100, 30, INK, { w: 900, f: A.SER }); txt(g, L.name, cx, 128, 18, SOFT, { w: 700 });
        txt(g, P.won(lvl) ? 'won · most stacks ' + P.stacks(lvl) + ' of ' + BB.GATE.rows * BB.GATE.xs.length : P.best(lvl) ? 'best ' + P.best(lvl) + '%' : 'not marched yet', cx, 152, 16, P.won(lvl) ? '#2f7a32' : SOFT, { w: 800 });
        if (news[0] !== lvl) news = [lvl, BB.fresh(lvl).map((k) => BB.NEW[k].name).join(', ')];
        if (news[1]) txt(g, 'New here: ' + news[1], cx, 184, 17, RED, { w: 900 });
        { const s = fmt(D.crowns) + ' crowns'; txt(g, s, cx + 14, 214, 24, INK, { w: 900 }); const w = g.measureText(s).width; A.crown(g, cx - w / 2 - 4, 213, 12); }
        g.fillStyle = A.vg(g, H - 508, H, '#6d5c4c', '#3b2a1a'); g.fillRect(0, H - 508, W, 508); g.fillStyle = 'rgba(255,240,200,.25)'; g.fillRect(0, H - 508, W, 3);
        BB.UP_IDS.slice(0, 3).forEach((id, i) => {
          const y = rowY(i), U = BB.UPS[id], pips = D.up[id], col = ['#4f8a3a', '#2f56b8', '#b8862a'][i];
          g.fillStyle = 'rgba(0,0,0,.35)'; rr(g, 16, y + 4, W - 32, ROW, 12); g.fill(); g.fillStyle = col; rr(g, 16, y, W - 32, ROW, 12); g.fill();
          A.bannerIcon(g, id, 54, y + 46); txt(g, U.name, 92, y + 24, 23, '#fff', { w: 900, a: 'left' });
          txt(g, id === 'fire' ? st.fire.toFixed(2) + ' bolts a second' : id === 'dmg' ? 'hits for ' + st.dmg.toFixed(2) : '+' + Math.round((st.tithe - 1) * 100) + '% crowns', 92, y + 49, 17, '#fff', { w: 700, a: 'left' });
          txt(g, 'Rank ' + (Math.floor(pips / 5) + 1), 92, y + 73, 15, '#f3e6c8', { w: 800, a: 'left' });
          for (let k = 0; k < 5; k++) { g.fillStyle = k < pips % 5 || pips >= U.max ? '#f4c542' : 'rgba(0,0,0,.35)'; g.fillRect(160 + k * 21, y + 69, 17, 8); }
        });
        if (!over) drawBtns();
      }
      function drawMuster() {
        if (tl()) { drawMusterTall(); return; }
        drawWorld();
        const D = P.data(), L = BB.LEVELS[lvl - 1], st = BB.stats(D.up);
        g.save(); grpT('L');
        panel(14, 14, 292, 572, 16);
        txt(g, 'Bolt Brigade', 160, 52, 32, RED, { w: 700, f: A.SER }); txt(g, 'The Muster', 160, 84, 14, SOFT, { w: 800 });
        g.fillStyle = 'rgba(122,90,50,.12)'; rr(g, 72, 114, 176, 72, 10); g.fill();
        txt(g, 'Level ' + lvl, 160, 134, 22, INK, { w: 900, f: A.SER }); txt(g, L.name, 160, 158, 13, SOFT, { w: 700 });
        txt(g, P.won(lvl) ? 'won · most stacks ' + P.stacks(lvl) + ' of ' + BB.GATE.rows * BB.GATE.xs.length : P.best(lvl) ? 'best ' + P.best(lvl) + '%' : 'not marched yet', 160, 176, 12, P.won(lvl) ? '#2f7a32' : SOFT, { w: 800 });
        if (news[0] !== lvl) news = [lvl, BB.fresh(lvl).map((k) => BB.NEW[k].name).join(', ')];
        if (news[1]) txt(g, 'New here: ' + news[1], 160, 197, 13, RED, { w: 900 });
        txt(g, 'Crowns', 160, 216, 13, SOFT, { w: 800 }); A.crown(g, 112, 240, 12); txt(g, fmt(D.crowns), 132, 241, 22, INK, { w: 900, a: 'left' });
        txt(g, kf('[[pad:Or press {slide} on the road.|]]'), 160, 432, 12, SOFT, { w: 700 });
        const lines = [st.start + ' knight' + (st.start > 1 ? 's' : '') + ' at the start', st.fire.toFixed(2) + ' bolts a second each', 'each bolt hits for ' + st.dmg.toFixed(2), 'crowns x' + st.tithe.toFixed(2)];
        lines.forEach((s, i) => txt(g, s, 160, 470 + i * 20, 13, INK, { w: 700 }));
        txt(g, kf('{march}: March · {again}: again (in a level)'), 160, 562, 11, SOFT, { w: 700 });
        g.restore(); g.save(); grpT('R');
        BB.UP_IDS.slice(0, 3).forEach((id, i) => {
          const y = 92 + i * 160, U = BB.UPS[id], pips = D.up[id], col = ['#4f8a3a', '#2f56b8', '#b8862a'][i];
          g.fillStyle = 'rgba(0,0,0,.35)'; poly(g, 'rgba(0,0,0,.35)', 676, y + 6, 944, y + 6, 944, y + 150, 810, y + 160, 676, y + 150);
          poly(g, col, 672, y, 940, y, 940, y + 144, 806, y + 154, 672, y + 144); poly(g, 'rgba(255,255,255,.12)', 672, y, 940, y, 940, y + 12, 672, y + 12);
          g.fillStyle = '#5a3b1c'; g.fillRect(664, y - 6, 284, 8);
          A.bannerIcon(g, id, 716, y + 46); txt(g, U.name.toUpperCase(), 760, y + 30, 17, '#fff', { w: 900, a: 'left' });
          txt(g, 'Rank ' + (Math.floor(pips / 5) + 1), 760, y + 52, 12, '#f3e6c8', { w: 800, a: 'left' });
          for (let k = 0; k < 5; k++) { g.fillStyle = k < pips % 5 || pips >= U.max ? '#f4c542' : 'rgba(0,0,0,.35)'; g.fillRect(836 + k * 18, y + 47, 14, 7); }
          const eff = id === 'fire' ? st.fire.toFixed(2) + ' bolts/s' : id === 'dmg' ? 'hits for ' + st.dmg.toFixed(2) : '+' + Math.round((st.tithe - 1) * 100) + '% crowns';
          txt(g, eff, 760, y + 74, 13, '#fff', { w: 700, a: 'left' });
        });
        g.restore(); // (no purse at the top here: the panel shows the crowns)
        if (!over) drawBtns();
      }
      function drawPlay() {
        drawWorld(); bar(); purse(W - 196, 14);
        if (!R.over && R.t < 2.5 && !calm()) { g.globalAlpha = Math.min(1, (2.5 - R.t) / 0.6); txt(g, onTouch() ? 'Hold and slide your finger' : kf('[[pad:Hold {slide} and point|{left+right}]]'), W / 2, tl() ? H - 90 : 560, tl() ? 28 : 20, '#fff', { w: 800, st: 'rgba(0,0,0,.55)', lw: 5 }); g.globalAlpha = 1; }
        if (over === 'card') drawCard(); else if (over === 'set') drawSet();
      }
      function drawCard() {
        g.fillStyle = 'rgba(20,12,6,.55)'; g.fillRect(0, 0, W, H); g.save(); if (tl()) grpT('C');
        const won = R.over === 'win', last = lvl >= BB.LEVELS.length, all = BB.GATE.rows * BB.GATE.xs.length;
        panel(300, 120, 360, won && !last ? 380 : 320, 16);
        txt(g, won ? (R.stacks >= all ? 'Gate broken!' : 'Gatehouse reached!') : 'The squad has fallen', 480, 162, won ? 32 : 28, RED, { w: 700, f: A.SER }); txt(g, 'Level ' + lvl + ' · ' + BB.LEVELS[lvl - 1].name, 480, 196, 14, SOFT, { w: 700 });
        A.crown(g, 420, 240, 18); txt(g, '+' + fmt(res ? res.crowns : 0), 446, 241, 32, INK, { w: 900, a: 'left' });
        if (won) {
          txt(g, R.stacks + ' stack' + (R.stacks === 1 ? '' : 's') + ' broken · best ' + (res ? res.bestStacks : R.stacks) + ' of ' + all, 480, 280, 15, INK, { w: 800 });
          txt(g, 'gate +' + R.flag + (R.left ? ' · ' + fmt(R.n) + ' knight' + (R.n === 1 ? '' : 's') + ' left +' + R.left : ''), 480, 304, 13, SOFT, { w: 700 });
        } else txt(g, 'You got ' + (res ? res.pct : 0) + '% of the way · best ' + (res ? res.best : 0) + '%', 480, 290, 14, INK, { w: 700 });
        txt(g, won ? (last ? 'That was the last level. The causeway is yours!' : res && res.first ? 'Level ' + (lvl + 1) + ' is open.' : '') : 'Crowns are kept. Spend them at the Muster.', 480, won ? 330 : 318, 13, won ? '#2f7a32' : SOFT, { w: 800 });
        g.restore(); drawBtns();
      }
      function drawSet() { g.fillStyle = 'rgba(20,12,6,.55)'; g.fillRect(0, 0, W, H); g.save(); if (tl()) grpT('C'); panel(300, 120, 360, 360, 16); txt(g, 'Settings', 480, 152, 26, INK, { w: 900, f: A.SER }); g.restore(); drawBtns(); }
      function drawWipe() {
        if (!wipe) return; const p = wipe.t / BB.TIME.wipe, r = (p < 0.5 ? 1 - p * 2 : (p - 0.5) * 2) * (tl() ? Math.hypot(W, H) * 0.6 : 620);
        g.fillStyle = '#140c06'; g.beginPath(); g.rect(0, 0, W, H); g.arc(W / 2, H / 2 + 60, Math.max(0, r), 0, Math.PI * 2, true); g.fill();
      }

      // (K11-V) at the Muster the road ends where the things to buy begin
      function sizeRoad() { if (!tl()) A.size(960, 600); else if (mode === 'play') A.size(W, H); else A.size(W, H - 400, 236); }
      layout(); music();
      if (rematch) begin(rematch);
      return {
        update(dt) {
          t += dt;
          if (wipe) { wipe.t += dt; if (!wipe.done && wipe.t >= BB.TIME.wipe / 2) { wipe.done = true; wipe.fn(); } if (wipe.t >= BB.TIME.wipe) wipe = null; return; }
          if (mode === 'play') { updPlay(dt); return; }
          stepFx(dt);
          if (over === 'set') { if (inp.wasPressed('back')) { over = null; layout(); return; } updButtons(); return; }
          if (inp.wasPressed('march')) { go(() => begin(lvl)); return; }
          if (inp.wasPressed('left') && lvl > 1) { lvl--; layout(); } else if (inp.wasPressed('right') && lvl < maxOpen()) { lvl++; layout(); }
          if (updButtons()) return;
          // drag on the road to march
          const mo = inp.mouse; if (inp.wasPressed('slide') && mo.inside && (tl() ? mo.y > 244 && mo.y < H - 512 : mo.x > 260 && mo.x < 730 && mo.y > 200)) go(() => begin(lvl));
        },
        render() { g = ctx.g; sizeRoad(); g.globalAlpha = 1; if (mode === 'play') drawPlay(); else { drawMuster(); if (over === 'set') drawSet(); } drawWipe(); },
        tallNow: () => (mode === 'play' ? 640 : slimW(1040, 560)), tallRows: () => -1, // (K11-V)
        onResize() { if (!(ctx.width > 0 && ctx.height > 0)) return; W = ctx.width; H = ctx.height; sizeRoad(); layout(); },
        inMatch: () => mode === 'play' && R && !R.over && !over,
        touchIdle: () => (mode === 'play' && R && !R.over && !over ? [] : ['again']), // (K11-I: phone buttons that can't do anything now fade out)
        back() { if (over === 'set') { over = null; layout(); } else if (mode === 'play') go(toMuster); },
        padSpots: () => (mode === 'play' && !over ? null : btns.map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h }))),
        dev: () => (mode === 'play' && R && !R.over ? [{ label: 'Reach the gate', info: 'jumps to the gatehouse', fn: () => { R.d = Math.max(R.d, R.L.len - 0.05); return 'Nearly there'; } }, { label: '+50 knights', fn: () => { R.n = Math.min(BB.MAX, R.n + 50); return fmt(R.n) + ' knights'; } }, { label: 'x10 knights', info: 'no limit now', fn: () => { R.n = Math.min(BB.MAX, R.n * 10); return fmt(R.n) + ' knights'; } }]
          : [{ label: 'Give 1000 crowns', fn: () => { P.give(1000); layout(); return 'Rich'; } }]),
        get test() { return { get R() { return R; }, get mode() { return mode; }, get over() { return over; }, get btns() { return btns; }, get res() { return res; }, get lvl() { return lvl; }, get wipe() { return wipe; }, begin, toMuster, P, layout }; },
        destroy() { abandon(); ctx.audio.music.stop(); W = 960; H = 600; A.size(960, 600); },
      };
    },
  });
})();
