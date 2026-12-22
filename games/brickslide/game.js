/* Brickslide - the screen: level map (stars, coins, helper shop), the castle yard, dragging bricks,
   helpers (Hammer, Swap, Hourglass), undo, timer and sounds. Rules live in sim.js; levels in levels.js. */
(function () {
  'use strict';
  const kl = (a, short) => KP.input.label(a, 'brickslide', short), kf = (str) => KP.input.fill(str, 'brickslide'); // (K5-I: the keys you really play with)
  const BS = window.BS;
  let W = 960, H = 540; // (K11-U: taller than wide when a phone is held upright)
  const slimW = (h, min) => Math.max(min, Math.round(h / Math.max(1, (+globalThis.innerHeight - 150) / +globalThis.innerWidth || 1.78))); // (how wide to draw so a page h high fits)
  const COL = { red: '#e23b3b', blue: '#2f6fe0', yellow: '#f2b51d', white: '#eef0f4', green: '#3fb04f', purple: '#9b59d0' };
  const DARK = { red: '#9e2222', blue: '#1f4a99', yellow: '#b07f0c', white: '#a9aebb', green: '#267a33', purple: '#673a8f' };
  const FONT = (px, w) => (w || 800) + ' ' + px + 'px "Segoe UI", system-ui, sans-serif';
  function text(g, s, x, y, font, col, align) { g.font = font; g.fillStyle = col; g.textAlign = align || 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  // Stars belong to one set of levels: when the levels are remade (K2-L: set 2), old stars are cleared, but coins and
  // helpers are kept.
  const loadProg = (save) => {
    const p = save.get('prog', null) || {};
    const sameSet = (p.set || 1) === (BS.LEVEL_SET || 1);
    return { set: BS.LEVEL_SET || 1, stars: sameSet && Array.isArray(p.stars) ? p.stars.map((n) => Math.max(0, Math.min(3, n | 0))) : [], coins: Math.max(0, p.coins | 0), endlessBest: Math.max(0, p.endlessBest | 0),
      helpers: { hammer: BS.ECON.startHelpers, swap: BS.ECON.startHelpers, glass: BS.ECON.startHelpers, ...(p.helpers || {}) } };
  };

  KP.registerGame({
    id: 'brickslide',
    name: 'Brickslide',
    kind: 'mini', // (a Minigame since K2-L)
    description: 'Slide toy bricks out of the castle yard through the door of their own colour. Beat the timer for stars.',
    howTo: {
      "goal": "Slide every brick out through a door of its own colour.",
      "steps": [
        "[[grab:Drag|Hold {grab} and move]] a brick anywhere it fits, in any direction (it isn’t stuck to the grid). It can’t go through other bricks, stones or holes.",
        "Push a brick into a door of its colour that it fits through, and it leaves. Nearly lined up is close enough.",
        "Stones never move. Ice bricks melt after enough other bricks leave.",
        "Clear the yard before the timer runs out. More time left means more stars.",
        "Stars give coins. Coins buy helpers (if helpers are on).",
        "Endless: yard after yard on one timer. Clearing a yard adds time; how many can you clear before it runs out? The yards get harder as you go.",
        "Helpers (Hammer, Swap, Hourglass) are off in the levels and on in Endless. Switch either on the level map, or in Settings › Gameplay › Brickslide."
      ],
      "controls": [
        "[[grab:Drag|Hold {grab} and move]] a brick: slide it. [[grab:Click|Press {grab} on]] a brick, then {up+left+down+right}: push it all the way that way.",
        "{undo*}: undo the last slide (once a level). {restart}: restart. {map}: level map.",
        "With helpers on[[pad:| ({helper1})]]: [[pad:{helper1}: |]]Hammer breaks a brick or stone. [[pad:{helper2}: |]]Swap two same-size bricks. [[pad:{helper3}: |]]Hourglass stops the timer."
      ],
      "tips": [
        "Look at the doors first. Then work out which brick has to move first.",
        "The yards are packed: some bricks must step aside (or wait in a corner) before others can get out. Each level has a best number of drags; can you match it?"
      ]
    },
    width: W, height: H,
    hideHostTitle: true,
    icon: {
      rows: ['PPPPPPPPP', 'PRRYYBBBP', 'PRRYY.BBP', 'P..WW...P', 'PGGWW.SSP', 'PGG...SSP', 'PPPP.PPPP'],
      palette: { P: '#6f7496', R: COL.red, Y: COL.yellow, B: COL.blue, W: COL.white, G: COL.green, S: '#4c4f58' },
    },
    achievements: [
      {"id":"first-clear","name":"Yard Sweeper","desc":"Clear a level."},
      {"id":"three-stars","name":"Star Student","desc":"Get 3 stars on a level."},
      {"id":"no-help","name":"No Help Needed","desc":"Clear level 10 or later without using a helper."},
      {"id":"halfway","name":"Halfway There","desc":"Clear level 15."},
      {"id":"stars","name":"Star Collector","desc":"Have 60 stars in all.","goal":60},
      {"id":"master","name":"Brick Master","desc":"Clear all 30 levels."},
      {"id":"endless-10","name":"Ten Yards","desc":"Clear 10 yards in one Endless run."},
      {"id":"endless-25","name":"Yard Marathon","desc":"Clear 25 yards in one Endless run.","secret":true},
    ],
    uses: ['up', 'down', 'left', 'right', 'pause'],
    // (K5-L) controller: A grabs the brick under the cursor (or marks it), the stick or d-pad slides the marked one, X undoes,
    // LB holds the helpers, View has Restart and Map (never one press)
    pad: { 2: 'undo', 12: 'up', 13: 'down', 14: 'left', 15: 'right' },
    padWheels: { 4: { title: 'Helper', items: [['helper1', 'Hammer'], ['helper2', 'Swap'], ['helper3', 'Glass']] }, 8: { title: 'Level', items: [['restart', 'Restart'], ['map', 'Map']] } },
    padNormal: 'The right stick points, {0} grabs or marks a brick, the left stick or d-pad slides the marked one.',
    padStyles: [ // (K5-Q)
      { id: 'hop', name: 'Hop and push', info: 'The d-pad hops from brick to brick, the left stick pushes the one you are on all the way. No grabbing needed.', padStick: 4, pad: { 2: 'undo' } },
      { id: 'glide', name: 'Glide', info: 'The d-pad hops from brick to brick, and the left stick slides the one you are on freely, as far as you push it.', analog: 'left', moveKeys: [null, null, null, null], pad: { 2: 'undo' } },
    ],
    actions: [
      { id: 'grab', label: 'Grab a brick to slide it (or press buttons)', keys: ['Mouse0', null] },
      { id: 'undo', label: 'Undo the last slide (once per level)', keys: ['KeyZ', 'Backspace'] },
      { id: 'restart', label: 'Restart the level', keys: ['KeyR', null] },
      { id: 'map', label: 'Back to the level map', keys: ['KeyM', null] },
      { id: 'helper1', label: 'Helper: Hammer', keys: ['Digit1', null] },
      { id: 'helper2', label: 'Helper: Swap', keys: ['Digit2', null] },
      { id: 'helper3', label: 'Helper: Hourglass', keys: ['Digit3', null] },
    ],
    progress(save) {
      const p = loadProg(save), done = p.stars.filter((n) => n > 0).length;
      if (p.endlessBest && done >= BS.LEVELS.length) return 'All levels cleared · Endless best ' + p.endlessBest;
      return done >= BS.LEVELS.length ? 'All ' + done + ' levels cleared! ★' + p.stars.reduce((a, b) => a + b, 0) : 'Level ' + (done + 1) + ' of ' + BS.LEVELS.length + ' · ★' + p.stars.reduce((a, b) => a + b, 0) + ' · ' + p.coins + ' coins';
    },

    create(ctx) {
      const inp = ctx.input;
      const prog = loadProg(ctx.save);
      const save = () => ctx.save.set('prog', prog);
      let screen = 'map', t = 0, hits = [], hover = null, lvlIdx = 0, g = null, layout = null;
      let drag = null, sel = null, mode = null, undoLeft = 1, anim = [], pop = [], result = null, page = 0;
      // (K3-V) the yard being played (a level, or an Endless yard), the Endless run, and the helpers switches
      let cur = null, endless = null;
      const helpersOn = () => !!KP.settings.get(endless ? 'gameplay.bsEndlessHelpers' : 'gameplay.bsHelpers');
      const tone = (f, d, type, v) => ctx.audio.tone({ freq: f, type: type || 'triangle', dur: d || 0.08, vol: v || 0.07 });
      const unlocked = (i) => i === 0 || (prog.stars[i - 1] || 0) > 0;

      let helpStart = 0;
      function open(i) {
        helpStart = prog.helpers.hammer + prog.helpers.swap + prog.helpers.glass; // (to see if a helper gets used)
        endless = null; lvlIdx = i; load(BS.LEVELS[i]);
        tone(520, 0.08);
        if (i === 0) ctx.say(kf('[[grab:Drag|Hold {grab} and move]] a brick anywhere it fits. Get each one out through the door of its own colour. Some must step aside first!'), { speaker: 'Builder' });
      }
      function load(L) {
        cur = L; g = BS.start(L); screen = 'play'; undoLeft = 1; drag = null; sel = null; mode = null; anim = []; pop = []; result = null;
        placeYard();
      }
      const tl = () => H > W;
      function placeYard() {
        const L = cur; if (!L) return;
        if (tl()) { const room = H - 400, S = Math.floor(Math.min((W - 60) / L.w, room / L.h, 100)); layout = { S, ox: Math.round(W / 2 - (L.w * S) / 2), oy: Math.round(132 + (room - L.h * S) / 2) }; return; }
        const S = Math.floor(Math.min(520 / L.w, 296 / L.h, 72)); // (the yard and its frame fit between the top HUD and the hint line)
        layout = { S, ox: Math.round(W / 2 - (L.w * S) / 2), oy: Math.round(108 + (296 - L.h * S) / 2) };
      }
      /* ---------- Endless (K3-V) ---------- */
      function startEndless() {
        endless = { n: 0, pool: BS.ENDLESS.start, cleared: 0, coins: 0, R: BS.rng((Date.now() % 1e9) | 0), over: false };
        nextYard();
        tone(620, 0.1);
        ctx.say('Endless! Clear yard after yard. Each one you clear adds time.', { speaker: 'Builder' });
      }
      function nextYard() {
        const E = endless;
        load(BS.endlessLevel(E.n, E.R));
        g.timeLeft = g.time = E.pool;
        helpStart = prog.helpers.hammer + prog.helpers.swap + prog.helpers.glass;
      }
      // R in Endless: the same yard again, but the clock keeps running (no free time)
      function restartYard() { const left = g.timeLeft, all = g.time; load(cur); g.timeLeft = left; g.time = all; }
      function endRun() {
        if (!endless || endless.over) return;
        endless.over = true;
        if (endless.cleared > prog.endlessBest) prog.endlessBest = endless.cleared;
        save();
      }
      // the exact spot in the yard under the mouse, in cells (with fractions)
      let glide = null, glideNote = 0, follow = 0; // (K5-Q) the brick the stick is sliding
      const spotAt = (mx, my) => [(mx - layout.ox) / layout.S, (my - layout.oy) / layout.S];
      const hitAt = (x, y) => { for (const h of hits) if (x >= h.x && y >= h.y && x < h.x + h.w && y < h.y + h.h) return h; return null; };

      function finishLevel() {
        const o = g.over;
        if (endless) {
          const E = endless;
          if (o.won) {
            const bonus = Math.max(BS.ENDLESS.minBonus, Math.round(cur.time * BS.ENDLESS.bonus));
            E.cleared++; E.n++; E.pool = g.timeLeft + bonus; E.coins += BS.ENDLESS.coins; prog.coins += BS.ENDLESS.coins;
            if (E.cleared > prog.endlessBest) prog.endlessBest = E.cleared;
            save();
            if (E.cleared >= 10) ctx.achieve('endless-10');
            if (E.cleared >= 25) ctx.achieve('endless-25'); // (K3-W)
            ctx.achieve('first-clear');
            result = { won: true, endless: true, bonus, cleared: E.cleared };
            ctx.audio.play('coin', { caption: false });
          } else {
            endRun();
            result = { won: false, endless: true, cleared: E.cleared, best: E.cleared >= prog.endlessBest && E.cleared > 0 };
            ctx.audio.play('lose', { caption: false });
            ctx.say('Out of time! You cleared ' + E.cleared + (E.cleared === 1 ? ' yard.' : ' yards.'), { speaker: 'Builder' });
          }
          return;
        }
        if (o.won) {
          const before = prog.stars[lvlIdx] || 0, coins = BS.ECON.coins[o.stars - 1];
          prog.stars[lvlIdx] = Math.max(before, o.stars); prog.coins += coins; save();
          result = { won: true, stars: o.stars, coins, best: o.stars > before };
          ctx.achieve('first-clear');
          if (o.stars === 3) ctx.achieve('three-stars');
          if (lvlIdx >= 9 && prog.helpers.hammer + prog.helpers.swap + prog.helpers.glass >= helpStart) ctx.achieve('no-help');
          if (lvlIdx >= 14) ctx.achieve('halfway');
          ctx.progress('stars', prog.stars.reduce((a, b) => a + (b || 0), 0));
          if (BS.LEVELS.every((_, k) => (prog.stars[k] || 0) > 0)) ctx.achieve('master');
          ctx.audio.play('win', { caption: false });
          ctx.say('Yard clear! ' + o.stars + (o.stars === 1 ? ' star' : ' stars') + ', +' + coins + ' coins.', { speaker: 'Builder' });
        } else {
          result = { won: false };
          ctx.audio.play('lose', { caption: false });
          ctx.say('Out of time! Try again.', { speaker: 'Builder' });
        }
      }
      function useHelper(k) {
        if (!g || g.over) return;
        if (!helpersOn()) { tone(160, 0.1, 'square'); pop.push({ s: 'Helpers are off · switch them on on the level map', t: 0 }); return; }
        if (prog.helpers[k] <= 0) { tone(160, 0.1, 'square'); pop.push({ s: 'No ' + BS.HELPERS[k].name + 's left · buy more on the map', t: 0 }); return; }
        if (k === 'glass') { if (BS.freeze(g)) { prog.helpers.glass--; save(); tone(880, 0.2, 'sine'); pop.push({ s: 'Timer stopped for ' + BS.ECON.glassTime + ' s', t: 0 }); } return; }
        mode = mode === k ? null : k; sel = null;
      }

      /* ---------- input ---------- */
      // drawn positions glide after the real ones, so a dragged brick moves smoothly instead of jumping (K3-I)
      function glideBricks(dt) {
        if (!g) return;
        const k = 1 - Math.exp(-dt * 28);
        for (const b of g.bricks) {
          if (b.rx == null || Math.hypot(b.x - b.rx, b.y - b.ry) > 3) { b.rx = b.x; b.ry = b.y; continue; } // (undo or a big jump: no glide)
          b.rx += (b.x - b.rx) * k; b.ry += (b.y - b.ry) * k;
          if (Math.abs(b.x - b.rx) < 0.002) b.rx = b.x; if (Math.abs(b.y - b.ry) < 0.002) b.ry = b.y;
        }
      }
      function update(dt) {
        glideBricks(dt);
        t += dt;
        for (let i = anim.length - 1; i >= 0; i--) { anim[i].t += dt; if (anim[i].t > anim[i].dur) anim.splice(i, 1); }
        for (let i = pop.length - 1; i >= 0; i--) { pop[i].t += dt; if (pop[i].t > 2) pop.splice(i, 1); }
        const mo = inp.mouse;
        hover = mo.inside ? hitAt(mo.x, mo.y) : null;
        if (inp.wasPressed('grab') && hover && hover.fn) { hover.fn(); return; }
        if (screen === 'map') return;
        if (inp.wasPressed('map')) { goMap(); return; }
        if (inp.wasPressed('restart')) { if (endless) { if (!endless.over) restartYard(); else startEndless(); } else open(lvlIdx); return; }
        if (result) return;
        BS.tick(g, dt);
        for (const e of g.events) {
          if (e.type === 'exit') { anim.push({ kind: 'exit', id: e.id, dir: e.dir, x: e.x, y: e.y, fx: e.fromX, fy: e.fromY, t: 0, dur: 0.45 }); tone(660, 0.06); tone(990, 0.1, 'triangle', 0.06); }
          if (e.type === 'slide') { anim.push({ kind: 'slide', id: e.id, fx: e.fromX, fy: e.fromY, x: e.x, y: e.y, t: 0, dur: Math.min(0.3, 0.06 + e.dist * 0.04) }); ctx.audio.noise({ dur: 0.05, vol: 0.04, filter: 1200 }); }
          if (e.type === 'smash') { tone(140, 0.15, 'square', 0.08); ctx.audio.noise({ dur: 0.2, vol: 0.12, filter: 600 }); }
        }
        g.events.length = 0;
        if (g.over && !anim.some((a) => a.kind === 'exit' && a.t < a.dur)) { finishLevel(); return; }
        if (inp.wasPressed('undo')) { if (undoLeft > 0 && BS.undo(g)) { undoLeft--; anim = []; tone(400, 0.08); } else tone(160, 0.08, 'square'); }
        if (helpersOn()) for (let i = 0; i < 3; i++) if (inp.wasPressed('helper' + (i + 1))) useHelper(['hammer', 'swap', 'glass'][i]);
        // pointing at a brick
        if (inp.wasPressed('grab') && mo.inside) {
          const [cx, cy] = spotAt(mo.x, mo.y), p = BS.pieceAt(g, cx, cy);
          if (mode === 'hammer') { if (p && BS.hammer(g, p)) { prog.helpers.hammer--; save(); mode = null; } }
          else if (mode === 'swap') {
            if (p && !p.stone) {
              if (!sel) sel = p;
              else if (BS.swap(g, sel, p)) { prog.helpers.swap--; save(); mode = null; sel = null; tone(700, 0.1); }
              else { pop.push({ s: 'Swap needs two bricks of the same size', t: 0 }); tone(160, 0.08, 'square'); sel = null; }
            }
          } else {
            // grab the brick right under the mouse (not just its cell) and hold on to the spot you grabbed
            const [fx, fy] = spotAt(mo.x, mo.y), q = BS.pieceAt(g, fx, fy);
            if (q && !q.stone) {
              sel = q;
              if (q.ice > 0) { pop.push({ s: 'Frozen! It melts after ' + q.ice + ' more brick' + (q.ice === 1 ? '' : 's') + ' leave', t: 0 }); tone(150, 0.07, 'square', 0.05); }
              else { BS.grab(g); drag = { id: q.id, ox: fx - q.x, oy: fy - q.y, moved: 0, bump: 0, before: g.history[g.history.length - 1] }; }
            }
          }
        }
        // while you hold it, the brick follows the mouse as far as it fits: any direction, not on the grid
        if (drag && inp.isDown('grab')) {
          const b = g.bricks.find((k) => k.id === drag.id);
          const [fx, fy] = spotAt(mo.x, mo.y);
          const r = BS.moveFree(g, drag.id, fx - drag.ox, fy - drag.oy);
          if (r.ok || r.exit) drag.moved += r.moved || 0;
          // a soft knock when it is pushed against something it can't pass
          const want = Math.hypot(fx - drag.ox - b.x, fy - drag.oy - b.y);
          if (!b.gone && want > 0.4 && t > drag.bump) { drag.bump = t + 0.35; ctx.audio.noise({ dur: 0.03, vol: 0.03, filter: 900 }); }
          if (r.exit) { BS.release(g, true); drag = null; sel = null; }
        }
        if (drag && !inp.isDown('grab')) { BS.release(g, drag.moved > 0.01, drag.id); drag = null; }
        // (K5-Q) Hop and Glide: the brick under the cursor is the marked one
        const style = KP.PAD.state.used && !KP.PAD.state.cursor ? KP.PAD.styleOf('brickslide') : 'normal';
        if (style !== 'normal' && !drag && !glide && !mode && mo.inside) { const [cx, cy] = spotAt(mo.x, mo.y), q = BS.pieceAt(g, cx, cy); if (q && !q.stone) sel = q; }
        const ls = inp.sticks && inp.sticks.l, tilt = ls ? Math.hypot(ls.x, ls.y) : 0;
        if (glide && (tilt < 0.15 || style !== 'glide')) { BS.release(g, glide.moved > 0.01, glide.id); glide = null; }
        if (style === 'glide' && !drag && !mode && tilt > 0.25 && sel && !sel.stone) {
          const b = g.bricks.find((k) => k.id === sel.id && !k.gone);
          if (b && b.ice > 0) { if (t > glideNote) { glideNote = t + 1; pop.push({ s: 'Frozen! It melts after ' + b.ice + ' more brick' + (b.ice === 1 ? '' : 's') + ' leave', t: 0 }); tone(150, 0.07, 'square', 0.05); } }
          else if (b) {
            if (!glide) { BS.grab(g); glide = { id: b.id, moved: 0 }; }
            const r = BS.moveFree(g, b.id, b.x + ls.x * dt * 7, b.y + ls.y * dt * 7); if (r.ok || r.exit) glide.moved += r.moved || 0;
            follow = t + 0.15;
            if (r.exit) { BS.release(g, true); glide = null; sel = null; }
          }
        }
        // keys: arrows move the brick you clicked last
        if (sel && !sel.stone && !mode) for (const [act, dir] of [['left', 'left'], ['right', 'right'], ['up', 'up'], ['down', 'down']]) if (inp.wasPressed(act)) { tryMove(sel.id, dir); follow = t + 0.15; }
      }
      function goMap() { if (endless) endRun(); endless = null; screen = 'map'; drag = null; sel = null; result = null; }
      function tryMove(id, dir) {
        const b = g.bricks.find((k) => k.id === id);
        const r = BS.push(g, id, dir); // (keys: push it all the way that way)
        if (!r.ok) { tone(150, 0.07, 'square', 0.05); if (b && b.ice > 0) pop.push({ s: 'Frozen! It melts after ' + b.ice + ' more brick' + (b.ice === 1 ? '' : 's') + ' leave', t: 0 }); }
        if (b && b.gone) sel = null;
      }

      /* ---------- drawing ---------- */
      function bg(gx) {
        const gr = gx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#2b2350'); gr.addColorStop(1, '#1b1636'); gx.fillStyle = gr; gx.fillRect(0, 0, W, H);
      }
      function brick(gx, c, px, py, w, h, alpha) {
        gx.save(); gx.globalAlpha *= alpha == null ? 1 : alpha;
        gx.fillStyle = 'rgba(0,0,0,.3)'; rr(gx, px + 2, py + 5, w, h, 9); gx.fill();
        gx.fillStyle = COL[c] || '#4c4f58'; rr(gx, px, py, w, h, 9); gx.fill();
        gx.strokeStyle = DARK[c] || '#33353c'; gx.lineWidth = 2; gx.stroke();
        gx.fillStyle = 'rgba(255,255,255,.18)'; rr(gx, px + 3, py + 3, w - 6, h * 0.3, 7); gx.fill();
        const n = Math.max(1, Math.round(w / (layout.S / 2))), m = Math.max(1, Math.round(h / (layout.S / 2))), r = Math.min(w / n, h / m) * 0.28;
        for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
          const cx = px + (i + 0.5) * (w / n), cy = py + (j + 0.5) * (h / m);
          gx.fillStyle = 'rgba(0,0,0,.22)'; gx.beginPath(); gx.arc(cx + 1, cy + 2, r, 0, 6.283); gx.fill();
          gx.fillStyle = COL[c] || '#5c606a'; gx.beginPath(); gx.arc(cx, cy, r, 0, 6.283); gx.fill();
          gx.fillStyle = 'rgba(255,255,255,.35)'; gx.beginPath(); gx.arc(cx - r * 0.25, cy - r * 0.3, r * 0.45, 0, 6.283); gx.fill();
        }
        gx.restore();
      }
      function drawYard(gx) {
        const L = cur, { S, ox, oy } = layout;
        rr(gx, ox - 26, oy - 26, L.w * S + 52, L.h * S + 52, 22); gx.fillStyle = '#8a8fb0'; gx.fill();
        rr(gx, ox - 18, oy - 18, L.w * S + 36, L.h * S + 36, 16); gx.fillStyle = '#6f7496'; gx.fill();
        for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) {
          if (L.rows[y][x] !== '#') { gx.fillStyle = '#6f7496'; gx.fillRect(ox + x * S, oy + y * S, S, S); continue; }
          gx.fillStyle = (x + y) % 2 ? '#3a3266' : '#352e5e'; gx.fillRect(ox + x * S, oy + y * S, S, S);
        }
        for (const d of g.doors) {
          let x, y, w, h;
          if (d.side === 'left') { x = ox - 22; y = oy + d.at * S + 5; w = 18; h = d.len * S - 10; }
          if (d.side === 'right') { x = ox + L.w * S + 4; y = oy + d.at * S + 5; w = 18; h = d.len * S - 10; }
          if (d.side === 'top') { x = ox + d.at * S + 5; y = oy - 22; w = d.len * S - 10; h = 18; }
          if (d.side === 'bottom') { x = ox + d.at * S + 5; y = oy + L.h * S + 4; w = d.len * S - 10; h = 18; }
          gx.fillStyle = COL[d.c]; rr(gx, x, y, w, h, 5); gx.fill(); gx.strokeStyle = DARK[d.c]; gx.lineWidth = 2; gx.stroke();
          const cx = x + w / 2, cy = y + h / 2; gx.fillStyle = 'rgba(255,255,255,.9)'; gx.beginPath();
          if (d.side === 'left') { gx.moveTo(cx + 4, cy - 6); gx.lineTo(cx - 5, cy); gx.lineTo(cx + 4, cy + 6); }
          if (d.side === 'right') { gx.moveTo(cx - 4, cy - 6); gx.lineTo(cx + 5, cy); gx.lineTo(cx - 4, cy + 6); }
          if (d.side === 'top') { gx.moveTo(cx - 6, cy + 4); gx.lineTo(cx, cy - 5); gx.lineTo(cx + 6, cy + 4); }
          if (d.side === 'bottom') { gx.moveTo(cx - 6, cy - 4); gx.lineTo(cx, cy + 5); gx.lineTo(cx + 6, cy - 4); }
          gx.fill();
        }
        gx.save(); gx.beginPath(); gx.rect(ox - 22, oy - 22, L.w * S + 44, L.h * S + 44); gx.clip();
        const animOf = (id) => anim.find((a) => a.id === id);
        for (const s of g.stones) if (!s.gone) brick(gx, 'stone', ox + s.x * S + 3, oy + s.y * S + 3, s.w * S - 6, s.h * S - 6);
        const all = g.bricks.filter((b) => !b.gone || animOf(b.id));
        for (const b of all) {
          let x = b.rx != null ? b.rx : b.x, y = b.ry != null ? b.ry : b.y, alpha = 1;
          const a = animOf(b.id);
          if (a) {
            const k = Math.min(1, a.t / a.dur), e = 1 - (1 - k) * (1 - k);
            if (a.kind === 'slide') { x = a.fx + (a.x - a.fx) * e; y = a.fy + (a.y - a.fy) * e; }
            else { const [dx, dy] = BS.DIRS[a.dir]; const out = Math.max(b.w, b.h) + 0.6; x = a.fx + (a.x - a.fx + dx * out) * e; y = a.fy + (a.y - a.fy + dy * out) * e; alpha = 1 - k * 0.4; }
          }
          const px = ox + x * S + 3, py = oy + y * S + 3, w = b.w * S - 6, h = b.h * S - 6;
          brick(gx, b.c, px, py, w, h, alpha);
          if (b.ice > 0 && !b.gone) {
            gx.fillStyle = 'rgba(190,235,255,.78)'; rr(gx, px - 2, py - 2, w + 4, h + 4, 10); gx.fill(); gx.strokeStyle = '#fff'; gx.lineWidth = 2; gx.stroke();
            text(gx, String(b.ice), px + w / 2, py + h / 2, FONT(Math.round(S * 0.42), 900), '#2a4a7a');
          }
          if (drag && drag.id === b.id && !b.gone) { gx.save(); gx.shadowColor = 'rgba(255,229,138,.8)'; gx.shadowBlur = 14; gx.strokeStyle = '#fff6c8'; gx.lineWidth = 2; rr(gx, px - 2, py - 2, w + 4, h + 4, 10); gx.stroke(); gx.restore(); }
          if (sel === b && !b.gone) { gx.strokeStyle = mode === 'swap' ? '#7dff8a' : '#ffe58a'; gx.lineWidth = 3; rr(gx, px - 3, py - 3, w + 6, h + 6, 11); gx.stroke(); }
        }
        gx.restore();
        // hammer / swap: show what you point at
        if (mode && inp.mouse.inside) {
          const [cx, cy] = spotAt(inp.mouse.x, inp.mouse.y), p = BS.pieceAt(g, cx, cy);
          if (p) { gx.strokeStyle = mode === 'hammer' ? '#ff5d5d' : '#7dff8a'; gx.lineWidth = 3; gx.setLineDash([6, 4]); rr(gx, ox + p.x * S, oy + p.y * S, p.w * S, p.h * S, 10); gx.stroke(); gx.setLineDash([]); }
        }
      }
      function button(gx, x, y, w, h, label, col, fn, opts) {
        opts = opts || {};
        const hov = hover && hover.label === label;
        rr(gx, x, y + 4, w, h, 14); gx.fillStyle = 'rgba(0,0,0,.3)'; gx.fill();
        rr(gx, x, y, w, h, 14); gx.fillStyle = opts.off ? '#3b3560' : col; gx.fill();
        gx.lineWidth = hov || opts.on ? 3 : 1.5; gx.strokeStyle = opts.on ? '#ffe58a' : hov ? '#fff' : 'rgba(0,0,0,.25)'; gx.stroke();
        if (opts.draw) opts.draw(x + w / 2, y + h / 2); else text(gx, label, x + w / 2, y + h / 2, FONT(opts.size || 15, 900), opts.off ? '#8d86b8' : '#fff');
        hits.push({ x, y, w, h, label, fn });
      }
      function helperIcon(gx, k, cx, cy) {
        gx.save(); gx.translate(cx, cy); gx.strokeStyle = '#fff'; gx.lineWidth = 3;
        if (k === 'hammer') { gx.fillStyle = '#e05555'; gx.fillRect(-14, -12, 22, 10); gx.fillStyle = '#8b5a2b'; gx.fillRect(-4, -2, 5, 16); }
        if (k === 'swap') { gx.beginPath(); gx.arc(0, 0, 11, 0.4, Math.PI); gx.stroke(); gx.beginPath(); gx.arc(0, 0, 11, Math.PI + 0.4, 0); gx.stroke(); }
        if (k === 'glass') { gx.fillStyle = '#3b8de0'; gx.beginPath(); gx.moveTo(-9, -13); gx.lineTo(9, -13); gx.lineTo(-9, 13); gx.lineTo(9, 13); gx.closePath(); gx.fill(); }
        gx.restore();
      }
      const wrap = (s, n) => s.split(' ').reduce((a, w) => { if (a.length && (a[a.length - 1] + ' ' + w).length <= n) a[a.length - 1] += ' ' + w; else a.push(w); return a; }, []);
      const undoNow = () => { if (undoLeft > 0 && BS.undo(g)) { undoLeft--; anim = []; tone(400, 0.08); } };
      function hudTall(gx) { // (K11-U) held upright: the facts on top, big buttons under the yard
        const w = (W - 40) / 3, x = (i) => 10 + i * (w + 10), left = Math.ceil(g.timeLeft), low = g.timeLeft < 15;
        for (let i = 0; i < 3; i++) { rr(gx, x(i), 10, w, 46, 12); gx.fillStyle = i === 1 && g.frozenT > 0 ? '#1f4a7a' : '#16122c'; gx.fill(); }
        gx.fillStyle = '#f4c542'; gx.beginPath(); gx.arc(x(0) + 26, 33, 13, 0, 6.283); gx.fill(); text(gx, String(prog.coins), x(0) + w / 2 + 14, 34, FONT(22, 900), '#fff');
        text(gx, (g.frozenT > 0 ? '⏸ ' : '⏱ ') + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'), W / 2, 34, FONT(23, 900), low && !g.frozenT ? '#ff7a7a' : '#fff');
        text(gx, endless ? 'Yard ' + (endless.cleared + 1) : 'Level ' + (lvlIdx + 1), x(2) + w / 2, 34, FONT(21, 900), endless ? '#ffe58a' : '#cfc8ff');
        text(gx, BS.left(g) + ' brick' + (BS.left(g) === 1 ? '' : 's') + ' to go · drags ' + g.moves + (cur.par ? ' (best ' + cur.par + ')' : '') + (endless ? ' · best run ' + prog.endlessBest : ''), W / 2, 80, FONT(17, 700), '#cfc8ff');
        const tip = mode === 'hammer' ? 'Hammer: tap a brick or stone to break it' : mode === 'swap' ? (sel ? 'Swap: now tap a second brick of the same size' : 'Swap: tap the first brick') : 'Slide a brick anywhere it fits, then out of the door of its colour';
        wrap(tip, 48).forEach((s, i, a) => text(gx, s, W / 2, H - (a.length > 1 ? 226 : 216) + i * 22, FONT(17, 700), '#cfc8ff'));
        if (helpersOn()) ['hammer', 'swap', 'glass'].forEach((k, i) => {
          button(gx, x(i), H - 182, w, 80, BS.HELPERS[k].name, '#4fc35a', () => useHelper(k), { on: mode === k, off: prog.helpers[k] <= 0, draw: (cx, cy) => { helperIcon(gx, k, cx, cy - 12); text(gx, BS.HELPERS[k].name, cx, cy + 24, FONT(15, 900), '#fff'); } });
          gx.fillStyle = prog.helpers[k] > 0 ? '#e23b3b' : '#555'; gx.beginPath(); gx.arc(x(i) + w - 18, H - 162, 15, 0, 6.283); gx.fill(); text(gx, String(prog.helpers[k]), x(i) + w - 18, H - 161, FONT(17, 900), '#fff');
        }); else text(gx, 'Helpers off', W / 2, H - 142, FONT(16, 700), '#8d86b8');
        button(gx, x(0), H - 84, w, 66, undoLeft ? 'Undo' : 'Undo used', '#6b5bd6', undoNow, { off: !undoLeft || !g.history.length, size: 19 });
        button(gx, x(1), H - 84, w, 66, 'Restart', '#8a6bd6', () => (endless ? restartYard() : open(lvlIdx)), { size: 19 }); button(gx, x(2), H - 84, w, 66, 'Map', '#5b5596', goMap, { size: 19 });
        pop.forEach((p, i) => { gx.save(); gx.globalAlpha = Math.min(1, 2 - p.t); gx.font = FONT(17, 800); const pw = gx.measureText(p.s).width + 28; rr(gx, W / 2 - pw / 2, 96 + i * 38, pw, 32, 14); gx.fillStyle = 'rgba(15,12,30,.92)'; gx.fill(); text(gx, p.s, W / 2, 112 + i * 38, FONT(17, 800), '#ffe58a'); gx.restore(); });
        if (result) resultTall(gx);
      }
      function resultTall(gx) {
        const c = W / 2, y = Math.round((H - 380) / 2), won = result.won; gx.fillStyle = 'rgba(10,8,25,.6)'; gx.fillRect(0, 0, W, H); hits = []; /* (only the card's own buttons can be tapped) */
        rr(gx, 30, y, W - 60, 380, 22); gx.fillStyle = '#2f2858'; gx.fill(); gx.strokeStyle = '#8a8fb0'; gx.lineWidth = 3; gx.stroke();
        text(gx, won ? (result.endless ? 'YARD ' + result.cleared + ' CLEAR!' : 'YARD CLEAR!') : 'OUT OF TIME', c, y + 52, FONT(42, 900), won ? '#ffe58a' : '#ff8a8a');
        let main = ['Try again', () => open(lvlIdx)];
        if (result.endless && won) { text(gx, '+' + result.bonus + ' s', c, y + 116, FONT(46, 900), '#7dff8a'); text(gx, Math.ceil(endless.pool) + ' s for the next yard · +' + BS.ENDLESS.coins + ' coins', c, y + 176, FONT(19, 800), '#fff'); main = ['Next yard', () => nextYard()]; }
        else if (result.endless) { text(gx, result.cleared + (result.cleared === 1 ? ' yard' : ' yards') + ' cleared' + (result.best ? ' · a new best!' : ' · best ' + prog.endlessBest), c, y + 118, FONT(22, 800), '#ffe58a'); text(gx, '+' + endless.coins + ' coins this run', c, y + 160, FONT(19, 700), '#fff'); main = ['Play again', () => startEndless()]; }
        else if (won) {
          for (let i = 0; i < 3; i++) text(gx, '★', c - 76 + i * 76, y + 122, FONT(66, 900), i < result.stars ? '#ffd23f' : '#4b4580');
          text(gx, '+' + result.coins + ' coins' + (result.best ? ' · new best!' : ''), c, y + 186, FONT(20, 800), '#fff');
          main = lvlIdx + 1 < BS.LEVELS.length ? ['Next level', () => open(lvlIdx + 1)] : ['Finish', () => ctx.end({ outcome: 'win', score: prog.stars.reduce((a, b) => a + b, 0), message: 'Every yard cleared! ' + prog.stars.reduce((a, b) => a + b, 0) + ' stars in all.' })];
        } else wrap('Try again — or use an Hourglass next time.', 30).forEach((s, i) => text(gx, s, c, y + 118 + i * 28, FONT(20, 700), '#fff'));
        button(gx, 60, y + 220, W - 120, 64, main[0], '#3aa655', main[1], { size: 22 }); button(gx, 60, y + 298, W - 120, 58, 'Level map', '#5b5596', () => (result.endless ? goMap() : (screen = 'map')), { size: 19 });
      }
      function mapTall(gx) {
        const w = W - 20, half = (w - 10) / 2, per = 30, pages = Math.ceil(BS.LEVELS.length / per), cw = (w + 8) / 5, o = Math.max(0, Math.round((H - 880) / 2));
        page = Math.max(0, Math.min(pages - 1, page));
        text(gx, 'BRICKSLIDE', W / 2, o + 38, FONT(44, 900), '#ffe58a'); text(gx, 'Slide every brick out of the door of its own colour.', W / 2, o + 76, FONT(17, 700), '#cfc8ff');
        button(gx, 10, o + 96, w, 60, 'Endless', '#c0822a', startEndless, { draw: (cx, cy) => { text(gx, 'ENDLESS', cx, cy - 10, FONT(23, 900), '#fff'); text(gx, prog.endlessBest ? 'best ' + prog.endlessBest + ' yards' : 'one clock, no end', cx, cy + 15, FONT(15, 700), '#ffe9c4'); } });
        for (let k = 0; k < per; k++) {
          const i = page * per + k; if (i >= BS.LEVELS.length) break;
          const open_ = unlocked(i), st = prog.stars[i] || 0;
          button(gx, 10 + (k % 5) * cw, o + 170 + Math.floor(k / 5) * 80, cw - 8, 70, 'L' + (i + 1), open_ ? (st ? '#3d5aa8' : '#6b5bd6') : '#3b3560', open_ ? () => open(i) : () => tone(160, 0.08, 'square'), { off: !open_, draw: (cx, cy) => { text(gx, open_ ? String(i + 1) : '🔒', cx, cy - 9, FONT(open_ ? 26 : 20, 900), open_ ? '#fff' : '#8d86b8'); if (open_) for (let s = 0; s < 3; s++) text(gx, '★', cx - 22 + s * 22, cy + 20, FONT(17, 900), s < st ? '#ffd23f' : 'rgba(255,255,255,.25)'); } });
        }
        if (pages > 1) { button(gx, 10, o + 652, 110, 52, '‹', '#5b5596', () => { page--; }, { off: page === 0, size: 32 }); button(gx, W - 120, o + 652, 110, 52, '›', '#5b5596', () => { page++; }, { off: page >= pages - 1, size: 32 }); text(gx, 'Page ' + (page + 1) + ' of ' + pages, W / 2, o + 678, FONT(18, 700), '#cfc8ff'); }
        const lv = !!KP.settings.get('gameplay.bsHelpers'), en = !!KP.settings.get('gameplay.bsEndlessHelpers'), can = prog.coins >= BS.ECON.helperCost;
        rr(gx, 10, o + 714, w, 100, 16); gx.fillStyle = '#16122c'; gx.fill(); gx.fillStyle = '#f4c542'; gx.beginPath(); gx.arc(32, o + 732, 10, 0, 6.283); gx.fill();
        text(gx, prog.coins + ' coins · ' + (lv || en ? 'a helper costs ' + BS.ECON.helperCost : 'helpers are off, switch them on below'), 50, o + 733, FONT(16, 800), '#fff', 'left');
        if (lv || en) ['hammer', 'swap', 'glass'].forEach((k, i) => { const bw = (w - 32) / 3; button(gx, 18 + i * (bw + 8), o + 750, bw, 56, 'Buy ' + BS.HELPERS[k].name, '#3aa655', () => { if (prog.coins < BS.ECON.helperCost) { tone(160, 0.08, 'square'); return; } prog.coins -= BS.ECON.helperCost; prog.helpers[k]++; save(); tone(880, 0.1); }, { off: !can, draw: (cx, cy) => { helperIcon(gx, k, cx - bw / 2 + 24, cy); text(gx, BS.HELPERS[k].name, cx + 17, cy - 9, FONT(16, 900), can ? '#fff' : '#8d86b8'); text(gx, 'have ' + prog.helpers[k], cx + 17, cy + 13, FONT(15, 700), can ? '#e7ffe9' : '#8d86b8'); } }); });
        button(gx, 10, o + 822, half, 52, 'Helpers in levels: ' + (lv ? 'On' : 'Off'), lv ? '#3aa655' : '#3b3560', () => { KP.settings.set('gameplay.bsHelpers', !lv); tone(lv ? 420 : 620, 0.06); }, { size: 17 });
        button(gx, 20 + half, o + 822, half, 52, 'Helpers in Endless: ' + (en ? 'On' : 'Off'), en ? '#3aa655' : '#3b3560', () => { KP.settings.set('gameplay.bsEndlessHelpers', !en); tone(en ? 420 : 620, 0.06); }, { size: 17 });
      }
      const onTouch = () => !!(KP.touch && KP.touch.active && KP.touch.active()); // (no key names on a phone)
      function hud(gx) {
        if (H > W) { hudTall(gx); return; }
        rr(gx, 20, 14, 150, 40, 12); gx.fillStyle = '#16122c'; gx.fill();
        gx.fillStyle = '#f4c542'; gx.beginPath(); gx.arc(44, 34, 12, 0, 6.283); gx.fill(); text(gx, String(prog.coins), 105, 34, FONT(20, 900), '#fff');
        const tl = Math.ceil(g.timeLeft), low = g.timeLeft < 15;
        rr(gx, 400, 14, 160, 40, 12); gx.fillStyle = g.frozenT > 0 ? '#1f4a7a' : '#16122c'; gx.fill();
        text(gx, (g.frozenT > 0 ? '⏸ ' : '⏱ ') + Math.floor(tl / 60) + ':' + String(tl % 60).padStart(2, '0'), 480, 34, FONT(20, 900), low && !g.frozenT ? '#ff7a7a' : '#fff');
        rr(gx, 790, 14, 150, 40, 12); gx.fillStyle = '#16122c'; gx.fill(); text(gx, endless ? 'Endless · yard ' + (endless.cleared + 1) : 'Level ' + (lvlIdx + 1), 865, 34, FONT(endless ? 14 : 18, 900), endless ? '#ffe58a' : '#cfc8ff');
        text(gx, BS.left(g) + ' brick' + (BS.left(g) === 1 ? '' : 's') + ' to go · drags ' + g.moves + (cur.par ? ' (best ' + cur.par + ')' : '') + (endless ? ' · cleared ' + endless.cleared + ' · best ' + prog.endlessBest : ''), 480, 66, FONT(13, 700), '#cfc8ff');
        // helpers
        if (helpersOn()) ['hammer', 'swap', 'glass'].forEach((k, i) => {
          const x = 330 + i * 104, y = 460;
          button(gx, x, y, 84, 60, BS.HELPERS[k].name, '#4fc35a', () => useHelper(k), { on: mode === k, off: prog.helpers[k] <= 0, draw: (cx, cy) => helperIcon(gx, k, cx, cy) });
          gx.fillStyle = prog.helpers[k] > 0 ? '#e23b3b' : '#555'; gx.beginPath(); gx.arc(x + 78, y + 54, 12, 0, 6.283); gx.fill(); text(gx, String(prog.helpers[k]), x + 78, y + 54, FONT(13, 900), '#fff');
          if (!onTouch()) text(gx, kl('helper' + (i + 1), true), x + 12, y + 12, FONT(10, 900), 'rgba(255,255,255,.7)');
        });
        button(gx, 30, 470, 110, 44, undoLeft ? (onTouch() ? 'Undo' : kf('Undo ({undo})')) : 'Undo used', '#6b5bd6', () => { if (undoLeft > 0 && BS.undo(g)) { undoLeft--; anim = []; tone(400, 0.08); } }, { off: !undoLeft || !g.history.length, size: onTouch() ? 17 : 14 });
        button(gx, 150, 470, 110, 44, onTouch() ? 'Restart' : kf('Restart ({restart})'), '#8a6bd6', () => (endless ? restartYard() : open(lvlIdx)), { size: onTouch() ? 17 : 14 });
        button(gx, 820, 470, 110, 44, onTouch() ? 'Map' : kf('Map ({map})'), '#5b5596', goMap, { size: onTouch() ? 17 : 14 });
        if (!helpersOn()) text(gx, 'Helpers off', 480, 492, FONT(12, 700), '#6f6a99');
        const hopTip = KP.PAD.state.used && !KP.PAD.state.cursor && KP.PAD.styleOf('brickslide') !== 'normal' ? 'D-pad: go to a brick · stick: ' + (KP.PAD.styleOf('brickslide') === 'hop' ? 'push it' : 'slide it') + ' (through the door of its colour)' : null;
        const tip = hopTip && !mode ? hopTip : mode === 'hammer' ? kf('Hammer: [[grab:click|press {grab} on]] a brick or stone to break it') : mode === 'swap' ? (sel ? kf('Swap: now [[grab:click|press {grab} on]] a second brick of the same size') : kf('Swap: [[grab:click|press {grab} on]] the first brick')) : onTouch() ? 'Slide a brick anywhere it fits, then out of the door of its colour' : kf('[[grab:Drag|Hold {grab} and move]] a brick anywhere it fits, then push it into its door (or [[grab:click|press {grab} on]] it and use [[pad:the arrow keys|the d-pad]])');
        text(gx, tip, 480, 445, FONT(onTouch() ? 15 : 12, 700), '#cfc8ff');
        pop.forEach((p, i) => { gx.save(); gx.globalAlpha = Math.min(1, 2 - p.t); gx.font = FONT(14, 800); const w = gx.measureText(p.s).width + 28; rr(gx, 480 - w / 2, 96 + i * 32, w, 26, 13); gx.fillStyle = 'rgba(15,12,30,.9)'; gx.fill(); text(gx, p.s, 480, 109 + i * 32, FONT(14, 800), '#ffe58a'); gx.restore(); });
        if (result) {
          gx.fillStyle = 'rgba(10,8,25,.6)'; gx.fillRect(0, 0, W, H);
          rr(gx, 300, 140, 360, 250, 22); gx.fillStyle = '#2f2858'; gx.fill(); gx.strokeStyle = '#8a8fb0'; gx.lineWidth = 3; gx.stroke();
          if (result.endless) {
            if (result.won) {
              text(gx, 'YARD ' + result.cleared + ' CLEAR!', 480, 186, FONT(32, 900), '#ffe58a');
              text(gx, '+' + result.bonus + ' s', 480, 236, FONT(40, 900), '#7dff8a');
              text(gx, Math.ceil(endless.pool) + ' s on the clock for the next yard · +' + BS.ENDLESS.coins + ' coins', 480, 280, FONT(14, 800), '#fff');
              button(gx, 330, 316, 140, 50, 'Next yard', '#3aa655', () => nextYard());
            } else {
              text(gx, 'OUT OF TIME', 480, 190, FONT(34, 900), '#ff8a8a');
              text(gx, result.cleared + (result.cleared === 1 ? ' yard' : ' yards') + ' cleared' + (result.best ? ' · a new best!' : ' · best ' + prog.endlessBest), 480, 238, FONT(18, 800), '#ffe58a');
              text(gx, '+' + endless.coins + ' coins this run', 480, 270, FONT(14, 700), '#fff');
              button(gx, 330, 316, 140, 50, 'Play again', '#3aa655', () => startEndless());
            }
            button(gx, 490, 316, 140, 50, 'Level map', '#5b5596', goMap);
            return;
          }
          if (result.won) {
            text(gx, 'YARD CLEAR!', 480, 186, FONT(34, 900), '#ffe58a');
            for (let i = 0; i < 3; i++) text(gx, '★', 420 + i * 60, 240, FONT(50, 900), i < result.stars ? '#ffd23f' : '#4b4580');
            text(gx, '+' + result.coins + ' coins' + (result.best ? ' · new best!' : ''), 480, 284, FONT(16, 800), '#fff');
            if (lvlIdx + 1 < BS.LEVELS.length) button(gx, 330, 316, 140, 50, 'Next level', '#3aa655', () => open(lvlIdx + 1));
            else button(gx, 330, 316, 140, 50, 'Finish', '#3aa655', () => ctx.end({ outcome: 'win', score: prog.stars.reduce((a, b) => a + b, 0), message: 'Every yard cleared! ' + prog.stars.reduce((a, b) => a + b, 0) + ' stars in all.' }));
          } else {
            text(gx, 'OUT OF TIME', 480, 196, FONT(34, 900), '#ff8a8a');
            text(gx, 'Try again — or use an Hourglass next time.', 480, 250, FONT(15, 700), '#fff');
            button(gx, 330, 316, 140, 50, 'Try again', '#3aa655', () => open(lvlIdx));
          }
          button(gx, 490, 316, 140, 50, 'Level map', '#5b5596', () => { screen = 'map'; });
        }
      }
      function drawMap(gx) {
        if (tl()) { mapTall(gx); return; }
        text(gx, 'BRICKSLIDE', 480, 50, FONT(40, 900), '#ffe58a');
        text(gx, 'Slide every brick out through the door of its own colour. Faster = more stars.', 480, 86, FONT(14, 700), '#cfc8ff');
        const per = 15, pages = Math.ceil(BS.LEVELS.length / per);
        page = Math.max(0, Math.min(pages - 1, page));
        for (let k = 0; k < per; k++) {
          const i = page * per + k; if (i >= BS.LEVELS.length) break;
          const x = 150 + (k % 5) * 136, y = 116 + Math.floor(k / 5) * 96, open_ = unlocked(i), st = prog.stars[i] || 0;
          button(gx, x, y, 116, 78, 'L' + (i + 1), open_ ? (st ? '#3d5aa8' : '#6b5bd6') : '#3b3560', open_ ? () => open(i) : () => tone(160, 0.08, 'square'), {
            off: !open_, draw: (cx, cy) => {
              text(gx, open_ ? String(i + 1) : '🔒', cx, cy - 10, FONT(open_ ? 26 : 20, 900), open_ ? '#fff' : '#8d86b8');
              if (open_) for (let s = 0; s < 3; s++) text(gx, '★', cx - 22 + s * 22, cy + 22, FONT(16, 900), s < st ? '#ffd23f' : 'rgba(255,255,255,.25)');
            } });
        }
        if (pages > 1) {
          button(gx, 60, 236, 60, 60, '‹', '#5b5596', () => { page--; }, { off: page === 0, size: 30 });
          button(gx, 840, 236, 60, 60, '›', '#5b5596', () => { page++; }, { off: page >= pages - 1, size: 30 });
          text(gx, 'Page ' + (page + 1) + ' of ' + pages, 480, 408, FONT(12, 700), '#cfc8ff');
        }
        // (K3-V) Endless, and the helpers switches (also in Settings › Gameplay › Brickslide)
        button(gx, 790, 22, 150, 54, 'Endless', '#c0822a', startEndless, { draw: (cx, cy) => { text(gx, 'ENDLESS', cx, cy - 8, FONT(17, 900), '#fff'); text(gx, prog.endlessBest ? 'best ' + prog.endlessBest + ' yards' : 'one clock, no end', cx, cy + 12, FONT(11, 700), '#ffe9c4'); } });
        const lv = !!KP.settings.get('gameplay.bsHelpers'), en = !!KP.settings.get('gameplay.bsEndlessHelpers');
        button(gx, 20, 22, 150, 26, 'Helpers in levels: ' + (lv ? 'On' : 'Off'), lv ? '#3aa655' : '#3b3560', () => { KP.settings.set('gameplay.bsHelpers', !lv); tone(lv ? 420 : 620, 0.06); }, { size: 11 });
        button(gx, 20, 52, 150, 26, 'Helpers in Endless: ' + (en ? 'On' : 'Off'), en ? '#3aa655' : '#3b3560', () => { KP.settings.set('gameplay.bsEndlessHelpers', !en); tone(en ? 420 : 620, 0.06); }, { size: 11 });
        if (!lv && !en) { rr(gx, 150, 424, 660, 100, 18); gx.fillStyle = '#16122c'; gx.fill(); gx.fillStyle = '#f4c542'; gx.beginPath(); gx.arc(186, 474, 14, 0, 6.283); gx.fill(); text(gx, String(prog.coins), 230, 474, FONT(22, 900), '#fff'); text(gx, 'Helpers are off everywhere: switch them on (top left) to use and buy them', 520, 474, FONT(13, 700), '#cfc8ff'); return; }
        // the helper shop
        rr(gx, 150, 424, 660, 100, 18); gx.fillStyle = '#16122c'; gx.fill();
        gx.fillStyle = '#f4c542'; gx.beginPath(); gx.arc(186, 474, 14, 0, 6.283); gx.fill(); text(gx, String(prog.coins), 230, 474, FONT(22, 900), '#fff');
        text(gx, 'Buy helpers · ' + BS.ECON.helperCost + ' coins each', 360, 446, FONT(12, 800), '#cfc8ff');
        ['hammer', 'swap', 'glass'].forEach((k, i) => {
          const x = 300 + i * 165, can = prog.coins >= BS.ECON.helperCost;
          button(gx, x, 460, 150, 52, 'Buy ' + BS.HELPERS[k].name, '#3aa655', () => { if (prog.coins < BS.ECON.helperCost) { tone(160, 0.08, 'square'); return; } prog.coins -= BS.ECON.helperCost; prog.helpers[k]++; save(); tone(880, 0.1); }, {
            off: !can, draw: (cx, cy) => { helperIcon(gx, k, cx - 46, cy); text(gx, BS.HELPERS[k].name, cx + 14, cy - 8, FONT(13, 900), can ? '#fff' : '#8d86b8'); text(gx, 'have ' + prog.helpers[k], cx + 14, cy + 11, FONT(11, 700), can ? '#e7ffe9' : '#8d86b8'); } });
        });
      }
      function render() {
        const gx = ctx.g;
        hits = [];
        bg(gx);
        if (screen === 'map') drawMap(gx);
        else { drawYard(gx); hud(gx); }
      }

      BS.debug = { get game() { return g; }, get screen() { return screen; }, open, prog, get layout() { return layout; }, get result() { return result; }, startEndless: () => startEndless(), nextYard: () => nextYard(), get endless() { return endless; }, get cur() { return cur; }, goMap: () => goMap() };
      // Quit (pause menu) goes back to the level map first (K2-K)
      const inMatch = () => screen !== 'map';
      function back() { goMap(); }
      // Dev Mode tools (K3-L): shown in the pause menu when Dev Mode is on. Each returns a message.
      function devTools() {
        const out = [];
        if (screen === 'play' && g && !g.over) out.push({ label: 'Clear this level', info: 'every brick leaves', fn: () => { for (const b of g.bricks) if (!b.gone) { b.gone = true; g.exited++; } g.over = { won: true, timeLeft: g.timeLeft, stars: BS.stars(g) }; g.events.push({ type: 'won' }); return 'Level cleared!'; } });
        out.push({ label: '+500 coins', fn: () => { prog.coins += 500; save(); return '+500 coins'; } });
        out.push({ label: '+3 of each helper', fn: () => { for (const k of Object.keys(prog.helpers)) prog.helpers[k] += 3; save(); return '+3 Hammers, Swaps and Hourglasses'; } });
        out.push({ label: 'Unlock every level', fn: () => { BS.LEVELS.forEach((_, i) => { if (!(prog.stars[i] > 0)) prog.stars[i] = 1; }); save(); return 'Every level unlocked (1 star where you had none)'; } });
        return out;
      }
      // (K5-L: in a level the d-pad slides the marked brick; K5-Q: or hops between them)
      const padSpots = () => (screen === 'map' || result ? hits : KP.PAD.styleOf('brickslide') === 'normal' || !g ? null : g.bricks.filter((b) => !b.gone && !b.stone).map((b) => ({ x: layout.ox + b.x * layout.S, y: layout.oy + b.y * layout.S, w: b.w * layout.S, h: b.h * layout.S })).concat(hits));
      // (K5-Q) the cursor goes along with the brick the stick moved
      const padFollow = () => { const b = g && sel && t < follow && screen !== 'map' && !result ? g.bricks.find((k) => k.id === sel.id && !k.gone) : null; return b ? { x: layout.ox + (b.x + b.w / 2) * layout.S, y: layout.oy + (b.y + b.h / 2) * layout.S } : null; };
      function touchCancel(code) {
        if (code && code !== '@grab') return;
        // Return an unfinished slide to its grab point without using the one undo.
        // A completed exit or a later push owns its own history and stays put.
        if (drag && !g.over && drag.before && drag.before === g.history[g.history.length - 1]) {
          const start = drag.before.bricks.find((b) => b.id === drag.id), brick = g.bricks.find((b) => b.id === drag.id);
          brick.x = start.x; brick.y = start.y;
          BS.release(g, false);
        }
        drag = null;
      }
      return { dev: devTools, update, render, inMatch, back, padSpots, padFollow, touchCancel, tallNow: () => slimW(880, 500), tallRows: () => -1,
        onResize() { if (ctx.width > 0 && ctx.height > 0) { if (drag) touchCancel(); W = ctx.width; H = ctx.height; placeYard(); } }, destroy() { W = 960; H = 540; } };
    },
  });
})();
