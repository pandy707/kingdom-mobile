/* Putt Soccer - the screen: start card (Normal / Ability Match, Bot / Friend, bot level, pitch, field), the pitch,
   aiming every disc with the mouse (or keys) and launching them together, abilities, score, turns and sounds. Rules, physics and bots live in sim.js. */
(function () {
  'use strict';
  const kl = (a, short) => KP.input.label(a, 'puttsoccer', short), kf = (str) => KP.input.fill(str, 'puttsoccer'); // (K5-I: the keys you really play with)
  const PS = window.PS;
  const F = PS.FIELD;
  let W = 960, H = 540; // (K11-T: taller than wide when a phone is held upright)
  const slimW = (h, min) => Math.max(min, Math.round(h / Math.max(1, (+globalThis.innerHeight - 150) / +globalThis.innerWidth || 1.78))); // (how wide to draw so a page h high fits)
  const RED = '#e5484d', BLUE = '#2fa7e8', INK = '#3b2a1a';
  const FONT = (px, w) => (w || 800) + ' ' + px + 'px "Segoe UI", system-ui, sans-serif';
  const LEVEL_NAME = { easy: 'Easy', medium: 'Medium', hard: 'Hard' }, LEVEL_COL = { easy: '#3aa655', medium: '#e8930c', hard: RED };
  const PULL = 130; // px of pull for a full-power flick
  // Field layout. 'vertical' (the default) turns the pitch so the goals are at the top and bottom of the screen
  // (yours at the bottom). The rules still use the same left-to-right field; only the picture is turned.
  let VK = 0.56, CX = 480, CY = 270; // how big the turned pitch is drawn (it has to fit the screen's height)
  const LAYOUTS = ['vertical', 'horizontal'];

  function text(g, s, x, y, font, col, align) { g.font = font; g.fillStyle = col; g.textAlign = align || 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  KP.registerGame({
    id: 'puttsoccer',
    name: 'Putt Soccer',
    kind: 'mini',
    description: 'Flick-disc football: aim your discs like slingshots, launch them all at once, knock the ball in. First to 3.',
    howTo: {
      goal: 'Score 3 goals first.',
      steps: [
        'You play the red discs. The ball is the small white one.',
        'On your turn, press on one of your discs and pull back, like a slingshot. Let go to set its aim.',
        'Aim as many of your discs as you like. Pull further for more power.',
        'Press GO and all your aimed discs fly at the same time.',
        'Normally both sides play at once: you and the bot aim at the same time, then every disc flies together. Against a friend, Red aims first, then Blue (without seeing Red\u2019s aims). Prefer taking turns? Switch it on the start card or in Settings \u203a Gameplay \u203a Putt Soccer.',
        'Knock the ball into the other goal. If nobody gets 3 goals, the most goals wins after 16 rounds (playing together) or 10 turns each (taking turns).',
        'Ability Match: once a turn you can also use an ability. After you use one, it needs a few turns to come back. When both sides play at once, abilities last one round.',
      ],
      controls: [
        '{grab}: press it on your disc, pull back, let go to aim it. Do it again to change the aim.',
        '{cancel} on an aimed disc: take its aim away. {clearAims} clears every aim.',
        '{shoot*}, or the GO button: launch.',
        'Without pulling: {nextDisc*} picks a disc, {left} / {right} aim it, {up} / {down} set its power.',
        'Ability Match: [[pad:{ability1} Power Shot, {ability2} Anchor, {ability3} Giant, {ability4} Freeze|{ability1}: Power Shot, Anchor, Giant or Freeze]], then [[grab:click|press {grab} on]] the disc to use it on.',
        'The start card has a Field button: goals top and bottom, or left and right.',
      ],
      tips: [
        'Power Shot only works on a disc you have aimed. Anchor makes a great goalkeeper.',
        'Your discs can bump into each other. Watch the aim lines.',
        'Leave a disc near your own goal as a keeper.',
      ],
    },
    width: W, height: H,
    hideHostTitle: true,
    icon: {
      rows: ['GGGGGGGGG', 'GRGGGGGBG', 'GGGGWGGGG', 'GRGWKWGBG', 'GGGGWGGGG', 'GRGGGGGBG', 'GGGGGGGGG'],
      palette: { G: '#4fae45', R: RED, B: BLUE, W: '#ffffff', K: '#222222' },
    },
    achievements: [
      {"id":"goal","name":"Goal!","desc":"Score a goal against a bot."},
      {"id":"first-win","name":"Match Winner","desc":"Beat a bot."},
      {"id":"clean-sheet","name":"Clean Sheet","desc":"Beat a bot without letting a goal in."},
      {"id":"pro","name":"Pro","desc":"Beat the Hard bot."},
      {"id":"ability-win","name":"Super Powers","desc":"Win an Ability Match against a bot."},
      {"id":"oops","name":"Oops","desc":"Knock the ball into your own goal.","secret":true},
    ],
    uses: ['left', 'right', 'up', 'down', 'pause'],
    // (K5-L) controller: X picks the next disc, the stick or d-pad aims it (left / right) and sets its power (up / down), RT
    // is GO, Y takes your aims back, LB holds the abilities. Or pull a disc back with the cursor: A, right stick, let go.
    pad: { 2: 'nextDisc', 3: 'clearAims', 7: 'shoot', 12: 'up', 13: 'down', 14: 'left', 15: 'right' },
    padWheels: { 4: { title: 'Ability', items: PS.ABILITY_LIST.slice(0, 4).map((k, i) => ['ability' + (i + 1), PS.ABILITIES[k].name]) } },
    padNormal: 'Pick a disc, aim it with the left stick or d-pad; or pull it back with the cursor (right stick).',
    padStyles: [ // (K5-Q)
      { id: 'sling', name: 'Slingshot stick', info: 'Pull the right stick back and the disc you picked aims the other way; further = harder, let go and it stays. {2} or {5} picks the next disc, {7} is GO, the left stick is the cursor.', analog: true, cursorStick: 'left', moveKeys: [null, null, null, null],
        pad: { 2: 'nextDisc', 3: 'clearAims', 5: 'nextDisc', 7: 'shoot', 12: 'up', 13: 'down', 14: 'left', 15: 'right' } },
    ],
    actions: [
      { id: 'grab', label: 'Press on your disc and pull back to aim it (or press buttons)', keys: ['Mouse0', null] },
      { id: 'cancel', label: 'Cancel the pull, or take a disc’s aim away', keys: ['Mouse2', null] },
      { id: 'nextDisc', label: 'Pick the next disc', keys: ['Tab', 'KeyQ'] },
      { id: 'shoot', label: 'GO: launch every aimed disc (aim with left / right, power with up / down)', keys: ['Space', 'Enter'] },
      { id: 'clearAims', label: 'Clear every aim this turn', keys: ['KeyX', null] },
      { id: 'ability1', label: 'Ability Match: Power Shot', keys: ['Digit1', null] },
      { id: 'ability2', label: 'Ability Match: Anchor', keys: ['Digit2', null] },
      { id: 'ability3', label: 'Ability Match: Giant', keys: ['Digit3', null] },
      { id: 'ability4', label: 'Ability Match: Freeze', keys: ['Digit4', null] },
    ],

    create(ctx) {
      const inp = ctx.input;
      let screen = 'card', t = 0, ended = false, hits = [], hover = null;
      let vs = 'bot', level = PS.LEVELS.includes(ctx.save.get('level')) ? ctx.save.get('level') : 'medium';
      let pitch = PS.PITCHES[ctx.save.get('pitch')] ? ctx.save.get('pitch') : 'meadow';
      const rec = Object.assign({}, ctx.save.get('rec', {}));
      let layout = LAYOUTS.includes(ctx.save.get('layout')) ? ctx.save.get('layout') : 'vertical';
      const tl = () => H > W, vert = () => tl() || layout === 'vertical'; // (held upright, the pitch always stands up too)
      const under = () => (mode === 'ability' ? 138 : 74); // (upright: the room under the pitch for GO, Clear and the abilities)
      function view() { if (!tl()) { VK = 0.56; CX = 480; CY = 270; return; } const h = H - 100 - under(); VK = Math.min(h / 910, (W - 12) / 468); CX = W / 2; CY = 100 + h / 2; }
      // screen point -> field point (the mouse), and the turn used when drawing the field
      let stickPull = 0; // (K5-Q) how far the right stick was pulled
      const toWorld = (x, y) => (vert() ? { x: 480 - (y - CY) / VK, y: 278 + (x - CX) / VK } : { x, y });
      function worldView(gx) { if (vert()) { gx.translate(CX, CY); gx.rotate(-Math.PI / 2); gx.scale(VK, VK); gx.translate(-480, -278); } }
      let mode = PS.MODES.includes(ctx.save.get('mode')) ? ctx.save.get('mode') : 'normal';
      let g = null, grab = null, sel = null, botPlan = null, botT = 0, banner = null, nextFirst = 'red';
      // play together (both sides at once) or take turns: Settings \u203a Gameplay \u203a Putt Soccer (K2-M)
      const playStyle = () => (KP.settings.get('gameplay.psPlay') === 'turns' ? 'turns' : 'together');
      let redPlan = null; // together vs a friend: Red's plan, kept hidden while Blue aims
      // this turn's plan: aims per disc id, the ability picked, and an ability waiting for you to click its disc
      const plans = new Map();
      let abil = null, armed = null;
      const clearPlan = () => { plans.clear(); abil = null; armed = null; grab = null; sel = null; };
      const fx = [];
      const human = (team) => vs === 'friend' || team === 'red';
      const tone = (f, d, type, v) => ctx.audio.tone({ freq: f, type: type || 'triangle', dur: d || 0.08, vol: v || 0.07 });

      // discs a side (K3-I): you (Red) and them (the bot, or Blue for a friend), 1 to 5 each; remembered
      const sizes = { red: PS.SIZES.includes(+ctx.save.get('sizeRed', 5)) ? +ctx.save.get('sizeRed', 5) : 5, blue: PS.SIZES.includes(+ctx.save.get('sizeBlue', 5)) ? +ctx.save.get('sizeBlue', 5) : 5 };
      function setSize(team, d) { const v = Math.max(1, Math.min(5, sizes[team] + d)); if (v === sizes[team]) return; sizes[team] = v; ctx.save.set(team === 'red' ? 'sizeRed' : 'sizeBlue', v); tone(team === 'red' ? 520 + v * 40 : 440 + v * 40); }
      function start(withWhom) {
        vs = withWhom; ctx.save.set('level', level); ctx.save.set('pitch', pitch); ctx.save.set('layout', layout);
        ctx.save.set('mode', mode);
        const together = playStyle() === 'together';
        g = PS.create({ size: { red: sizes.red, blue: sizes.blue }, pitch, mode, play: playStyle(), first: together ? 'red' : nextFirst }); if (!together) nextFirst = PS.other(nextFirst);
        screen = 'play'; view(); clearPlan(); botPlan = null; botT = 1.1; redPlan = null;
        banner = together ? { s: 'Both sides play at once!', t: 0, life: 1.6 } : { s: (g.turn === 'red' ? (vs === 'bot' ? 'You' : 'Red') : vs === 'bot' ? 'The bot' : 'Blue') + ' kick off', t: 0, life: 1.4 };
        ctx.say('First to ' + PS.RULES.goals + ' goals! Aim your discs, then press GO.' + (mode === 'ability' ? ' Abilities are on.' : ''), { speaker: 'Ref' });
      }
      const recKey = () => level + '-' + pitch + (mode === 'ability' ? '-ab' : '');
      function finish() {
        if (ended) return;
        ended = true;
        const w = g.over.winner, sc = g.over.score;
        if (vs === 'bot' && w === 'red') {
          ctx.achieve('first-win');
          if (sc.blue === 0) ctx.achieve('clean-sheet');
          if (level === 'hard') ctx.achieve('pro');
          if (mode === 'ability') ctx.achieve('ability-win');
        }
        if (vs === 'bot') {
          const k = recKey(), r = rec[k] || { w: 0, l: 0, d: 0 };
          if (w === 'red') r.w++; else if (w === 'blue') r.l++; else r.d++;
          rec[k] = r; ctx.save.set('rec', rec);
        }
        ctx.end({
          outcome: vs === 'friend' ? 'done' : w === 'red' ? 'win' : w === 'blue' ? 'lose' : 'draw',
          score: vs === 'bot' ? sc.red * 100 + (w === 'red' ? 200 : 0) : sc.red + sc.blue, // (never below zero)
          message: '[' + (mode === 'ability' ? 'Ability Match · ' : '') + (vs === 'bot' ? LEVEL_NAME[level] + ' bot · ' : '') + PS.PITCHES[pitch].name + '] ' +
            (w ? (w === 'red' ? (vs === 'bot' ? 'You win ' : 'Red wins ') : vs === 'bot' ? 'The bot wins ' : 'Blue wins ') : 'A draw, ') + sc.red + '-' + sc.blue + '.',
        });
      }

      /* ---------- input ---------- */
      const hitAt = (x, y) => { for (const h of hits) if (x >= h.x && y >= h.y && x < h.x + h.w && y < h.y + h.h) return h; return null; };
      function go() {
        if (!plans.size && !abil) { banner = { s: 'Aim a disc first', t: 0, life: 0.9 }; tone(160, 0.08, 'square'); return; }
        if (abil && abil.kind === 'power' && !plans.has(abil.id)) { banner = { s: 'Aim the Power Shot disc first', t: 0, life: 1.1 }; tone(160, 0.08, 'square'); return; }
        const shots = [...plans].map(([id, p]) => ({ id, angle: p.angle, power: p.power }));
        if (g.play === 'together') {
          const mine = { shots, ability: abil };
          if (vs === 'friend' && g.turn === 'red') {
            // Red is done: hide Red's aims, Blue aims next
            redPlan = mine; clearPlan(); g.turn = 'blue';
            banner = { s: 'Blue: your aim', t: 0, life: 1.1, col: BLUE }; tone(520);
            return;
          }
          let plans2;
          if (vs === 'friend') plans2 = { red: redPlan, blue: mine };
          else {
            // the bot aims at the same moment, from the same field (it can't see your aims)
            g.turn = 'blue'; const bp = PS.botMove(g, level); g.turn = 'red';
            plans2 = { red: mine, blue: bp };
          }
          if (PS.launchTogether(g, plans2)) { clearPlan(); redPlan = null; lastPlans = plans2; showT = 0.9; }
          return;
        }
        if (PS.launch(g, shots, abil)) clearPlan();
      }
      let lastPlans = null, showT = 0; // (together: both sides' aims stay on screen for a moment as they fly)
      const ABKEY = PS.ABILITY_LIST;
      function arm(kind) {
        if (!PS.canUse(g, kind)) { tone(160, 0.08, 'square'); return; }
        armed = armed === kind ? null : kind; tone(armed ? 620 : 300);
      }
      // The turned pitch can make a disc less than 10 CSS pixels wide. Use the
      // nearest disc within a thumb target, keeping the mouse's original hit test.
      function discAt(wm, finger) {
        if (!finger) return g.discs.find((k) => Math.hypot(k.x - wm.x, k.y - wm.y) < k.r + 6);
        const scale = ctx.canvas.getBoundingClientRect().width / W * (vert() ? VK : 1);
        let best = null, dist = Infinity;
        for (const d of g.discs) {
          const r = Math.hypot(d.x - wm.x, d.y - wm.y);
          if (r < dist && r < Math.max(d.r + 6, 18 / scale)) { best = d; dist = r; }
        }
        return best;
      }
      function update(dt) {
        t += dt;
        for (let i = fx.length - 1; i >= 0; i--) { const p = fx[i]; p.life -= dt; if (p.life <= 0) fx.splice(i, 1); else { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.95; p.vy *= 0.95; } }
        if (banner && (banner.t += dt) > banner.life) banner = null;
        if (showT > 0) showT -= dt;
        if (ended) return;
        const mo = inp.mouse;
        hover = mo.inside ? hitAt(mo.x, mo.y) : null;
        if (inp.wasPressed('grab') && hover && hover.fn) { hover.fn(); return; }
        if (screen === 'card') { if (inp.wasPressed('shoot')) start('bot'); return; }
        PS.step(g, dt);
        handleEvents();
        if (g.over) { finish(); return; }
        if (g.state !== 'aim') return;
        if (!human(g.turn)) {
          // the bot "thinks", shows all its pulls, then launches
          if (!botPlan) botPlan = PS.botMove(g, level);
          botT -= dt;
          if (botT <= 0) { PS.launch(g, botPlan.shots, botPlan.ability); botPlan = null; botT = 1.1; }
          return;
        }
        const wm = toWorld(mo.x, mo.y);
        for (let i = 0; i < 4; i++) if (inp.wasPressed('ability' + (i + 1))) arm(ABKEY[i]);
        if (inp.wasPressed('clearAims')) { clearPlan(); tone(240); }
        // mouse: with an ability ready, click the disc to use it on; otherwise press on your disc, pull back, let go
        if (inp.wasPressed('grab') && mo.inside && !grab) {
          const finger = KP.touch && KP.touch.pointing(), d = discAt(wm, finger);
          if (armed) {
            if (d && PS.canTarget(g, armed, d)) {
              abil = { kind: armed, id: d.id }; armed = null; tone(760);
              if (abil.kind === 'anchor') plans.delete(d.id);
            } else tone(160, 0.08, 'square');
          } else if (d && PS.canFlick(g, d)) {
            // Pull from the first touch, so a tap near a disc doesn't set an aim.
            grab = { id: d.id, x: finger ? wm.x : d.x, y: finger ? wm.y : d.y }; sel = d.id;
          }
        }
        if (grab && inp.wasPressed('cancel')) { grab = null; tone(200, 0.06); }
        else if (!grab && inp.wasPressed('cancel')) {
          if (armed) armed = null;
          else {
            // The phone's Un-aim shortcut has no pointer of its own. Use the
            // selected disc; a right tap or mouse click still names a position.
            const finger = KP.touch && KP.touch.pointing();
            const shortcut = !finger && KP.touch && KP.touch.active() && inp.keyDown('@cancel');
            const d = shortcut ? g.discs.find((k) => k.id === sel) : discAt(wm, finger);
            if (d && plans.delete(d.id)) tone(240);
            else if (d && abil && abil.id === d.id) { abil = null; tone(240); }
          }
        }
        if (grab && !inp.isDown('grab')) {
          const d = grab, dx = d.x - wm.x, dy = d.y - wm.y, L = Math.hypot(dx, dy);
          if (L > 10) { plans.set(d.id, { angle: Math.atan2(dy, dx), power: Math.min(1, L / PULL) }); tone(330 + Math.min(1, L / PULL) * 300, 0.05); if (abil && abil.kind === 'anchor' && abil.id === d.id) abil = null; }
          grab = null;
        }
        // keys: Tab picks a disc (and aims it at the ball the first time), left/right aims, up/down power, Space = GO
        if (inp.wasPressed('nextDisc')) {
          const mine = g.discs.filter((d) => PS.canFlick(g, d)), i = sel ? mine.findIndex((d) => d.id === sel) : -1, d = mine[(i + 1) % mine.length];
          if (d) { sel = d.id; if (!plans.has(d.id)) plans.set(d.id, { angle: Math.atan2(g.ball.y - d.y, g.ball.x - d.x), power: 0.7 }); }
        }
        // (K5-Q) Slingshot stick: the right stick is the band. The last pull before you let go is the one that counts.
        const st = inp.sticks && inp.sticks.r, pl = st ? Math.hypot(st.x, st.y) : 0;
        if (pl > 0.3 && !grab && !armed) {
          let d = g.discs.find((k) => k.id === sel && PS.canFlick(g, k)); if (!d) { d = g.discs.find((k) => PS.canFlick(g, k)); if (d) sel = d.id; }
          if (d && pl >= stickPull - 0.04) { const wx = vert() ? -st.y : st.x, wy = vert() ? st.x : st.y; plans.set(d.id, { angle: Math.atan2(-wy, -wx), power: Math.max(0.1, Math.min(1, (pl - 0.2) / 0.8)) }); if (abil && abil.kind === 'anchor' && abil.id === d.id) abil = null; }
          stickPull = Math.max(pl, stickPull - dt * 0.5); // (a stick that flies back to the middle does not weaken the shot; easing it back slowly does)
        } else stickPull = 0;
        const p = sel && plans.get(sel);
        if (p) {
          p.angle += inp.axis('left', 'right') * dt * 1.6;
          p.power = Math.max(0.1, Math.min(1, p.power - inp.axis('up', 'down') * dt * 0.8));
        }
        if (inp.wasPressed('shoot')) go();
      }
      function handleEvents() {
        for (const e of g.events) {
          switch (e.type) {
            case 'hit': if (e.ball) tone(700 + e.power * 300, 0.05, 'square', 0.04 + e.power * 0.04); else ctx.audio.noise({ dur: 0.04, vol: 0.04, filter: 2500 }); break;
            case 'wall': ctx.audio.noise({ dur: 0.03, vol: 0.03, filter: 1500 }); break;
            case 'goal': {
              if (vs === 'bot' && e.team === 'red' && !e.own) ctx.achieve('goal');
              if (vs === 'bot' && e.team === 'blue' && e.own) ctx.achieve('oops');
              const who = e.team === 'red' ? (vs === 'bot' ? 'YOU SCORE!' : 'RED SCORES!') : vs === 'bot' ? 'THE BOT SCORES' : 'BLUE SCORES!';
              banner = { s: (e.own ? 'OWN GOAL! ' : '') + who, t: 0, life: 1.6, col: e.team === 'red' ? RED : BLUE };
              const gx = e.team === 'red' ? F.x1 + 20 : F.x0 - 20;
              for (let i = 0; i < 40; i++) { const a = Math.random() * 6.283, v = 80 + Math.random() * 260; fx.push({ x: gx, y: 278, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.8 + Math.random() * 0.5, c: ['#ffd23f', '#fff', e.team === 'red' ? RED : BLUE][i % 3] }); }
              if (e.team === 'red' || vs === 'friend') ctx.audio.play('win', { caption: false }); else ctx.audio.play('lose', { caption: false });
              ctx.say((e.own ? 'Own goal! ' : 'Goal! ') + 'Red ' + e.score.red + ', Blue ' + e.score.blue + '.', { speaker: 'Ref' });
              break;
            }
            case 'launch': {
              tone(260 + e.power * 300, 0.08, 'square', 0.06);
              const used = e.abilities || (e.ability ? [{ team: e.team, kind: e.ability.kind }] : []);
              for (const u of used) {
                const A = PS.ABILITIES[u.kind], who = u.team === 'red' ? (vs === 'bot' ? 'You use ' : 'Red uses ') : vs === 'bot' ? 'The bot uses ' : 'Blue uses ';
                banner = { s: used.length > 1 ? 'TWO ABILITIES!' : A.name.toUpperCase() + '!', t: 0, life: 1.0, col: used.length > 1 ? '#ffb02e' : u.team === 'red' ? RED : BLUE };
                ctx.say(who + A.name + '.', { speaker: 'Ref' }); tone(880, 0.12, 'sine', 0.07);
              }
              break;
            }
            case 'turn': clearPlan(); redPlan = null; if (g.play === 'together') { if (vs === 'friend') banner = { s: 'Red: your aim', t: 0, life: 0.9, col: RED }; break; } if (human(e.team) && vs === 'friend') banner = { s: (e.team === 'red' ? 'Red' : 'Blue') + '’s turn', t: 0, life: 0.9, col: e.team === 'red' ? RED : BLUE }; break;
          }
        }
        g.events.length = 0;
      }

      /* ---------- drawing ---------- */
      function pitchArt(gx) {
        const P = PS.PITCHES[g ? g.pitch : pitch], ice = (g ? g.pitch : pitch) === 'ice';
        gx.fillStyle = ice ? '#7fa7c2' : '#5ea9cf'; gx.fillRect(-960, -540, 2880, 1620);
        gx.fillStyle = '#fff'; rr(gx, F.x0 - 12, F.y0 - 12, F.x1 - F.x0 + 24, F.y1 - F.y0 + 24, 8); gx.fill();
        for (let i = 0; i < 10; i++) { gx.fillStyle = ice ? (i % 2 ? '#dff1fb' : '#e9f7ff') : i % 2 ? '#4fae45' : '#56b84b'; gx.fillRect(F.x0 + (i * (F.x1 - F.x0)) / 10, F.y0, (F.x1 - F.x0) / 10 + 1, F.y1 - F.y0); }
        gx.strokeStyle = ice ? '#c2564f' : '#fff'; gx.lineWidth = 4;
        gx.beginPath(); gx.moveTo(480, F.y0); gx.lineTo(480, F.y1); gx.stroke();
        gx.beginPath(); gx.arc(480, 278, 46, 0, 6.283); gx.stroke();
        gx.strokeRect(F.x0, 168, 110, 220); gx.strokeRect(F.x1 - 110, 168, 110, 220);
        for (const [gxx, col, dir] of [[F.x0, RED, -1], [F.x1, BLUE, 1]]) {
          const x = dir < 0 ? gxx - F.depth : gxx;
          gx.fillStyle = '#fff'; gx.fillRect(x - (dir < 0 ? 4 : 0), F.mouth[0] - 6, F.depth + 4, F.mouth[1] - F.mouth[0] + 12);
          gx.fillStyle = col; gx.fillRect(x + (dir < 0 ? 0 : 4), F.mouth[0] - 2, F.depth - 4, F.mouth[1] - F.mouth[0] + 4);
          gx.strokeStyle = 'rgba(255,255,255,.5)'; gx.lineWidth = 1;
          for (let y = F.mouth[0]; y < F.mouth[1]; y += 8) { gx.beginPath(); gx.moveTo(x + 4, y); gx.lineTo(x + F.depth - 4, y); gx.stroke(); }
        }
        for (const [px, py, pr] of P.posts) {
          gx.fillStyle = 'rgba(0,0,0,.25)'; gx.beginPath(); gx.ellipse(px + 3, py + 5, pr, pr * 0.9, 0, 0, 6.283); gx.fill();
          gx.fillStyle = '#8f8a80'; gx.beginPath(); gx.arc(px, py, pr, 0, 6.283); gx.fill();
          gx.fillStyle = '#b7b1a5'; gx.beginPath(); gx.arc(px - 3, py - 3, pr * 0.65, 0, 6.283); gx.fill();
        }
      }
      function disc(gx, o, ring, picked) {
        gx.fillStyle = 'rgba(0,0,0,.22)'; gx.beginPath(); gx.ellipse(o.x + 3, o.y + 5, o.r, o.r * 0.9, 0, 0, 6.283); gx.fill();
        gx.fillStyle = '#1b1b22'; gx.beginPath(); gx.arc(o.x, o.y, o.r, 0, 6.283); gx.fill();
        gx.fillStyle = o.team === 'red' ? RED : BLUE; gx.beginPath(); gx.arc(o.x, o.y, o.r - 3.5, 0, 6.283); gx.fill();
        gx.fillStyle = 'rgba(255,255,255,.95)';
        const up = vert() && !o.flat; if (up) { gx.save(); gx.translate(o.x, o.y); gx.rotate(Math.PI / 2); gx.translate(-o.x, -o.y); }
        if (o.team === 'red') { gx.beginPath(); gx.moveTo(o.x - 8, o.y + 5); gx.lineTo(o.x - 8, o.y - 4); gx.lineTo(o.x - 4, o.y); gx.lineTo(o.x, o.y - 7); gx.lineTo(o.x + 4, o.y); gx.lineTo(o.x + 8, o.y - 4); gx.lineTo(o.x + 8, o.y + 5); gx.closePath(); gx.fill(); }
        else { gx.beginPath(); gx.moveTo(o.x - 7, o.y - 7); gx.lineTo(o.x + 7, o.y - 7); gx.lineTo(o.x + 7, o.y); gx.quadraticCurveTo(o.x + 6, o.y + 6, o.x, o.y + 9); gx.quadraticCurveTo(o.x - 6, o.y + 6, o.x - 7, o.y); gx.closePath(); gx.fill(); }
        if (up) gx.restore();
        if (o.frozen) { gx.fillStyle = 'rgba(190,235,255,.6)'; gx.beginPath(); gx.arc(o.x, o.y, o.r, 0, 6.283); gx.fill(); gx.strokeStyle = '#e9fbff'; gx.lineWidth = 2; for (let k = 0; k < 3; k++) { const a = k * 1.047; gx.beginPath(); gx.moveTo(o.x - Math.cos(a) * (o.r - 4), o.y - Math.sin(a) * (o.r - 4)); gx.lineTo(o.x + Math.cos(a) * (o.r - 4), o.y + Math.sin(a) * (o.r - 4)); gx.stroke(); } }
        if (o.anchor) { gx.strokeStyle = '#3b2a1a'; gx.lineWidth = 4; gx.beginPath(); gx.arc(o.x, o.y, o.r + 3, 0, 6.283); gx.stroke(); for (let k = 0; k < 4; k++) { const a = k * 1.571 + 0.785; gx.fillStyle = '#3b2a1a'; gx.fillRect(o.x + Math.cos(a) * (o.r + 3) - 3, o.y + Math.sin(a) * (o.r + 3) - 3, 6, 6); } }
        if (o.power && g && g.state === 'roll') { gx.strokeStyle = 'rgba(255,170,40,.9)'; gx.lineWidth = 4; gx.beginPath(); gx.arc(o.x, o.y, o.r + 4 + Math.sin(t * 20) * 2, 0, 6.283); gx.stroke(); }
        if (ring) { gx.save(); gx.setLineDash([5, 4]); gx.lineDashOffset = -t * 16; gx.strokeStyle = picked ? '#ffd23f' : '#1b1b22'; gx.lineWidth = picked ? 3.5 : 2.5; gx.beginPath(); gx.arc(o.x, o.y, o.r + 7, 0, 6.283); gx.stroke(); gx.restore(); }
      }
      // the aim: a dotted line ahead (longer = harder) and the pull-back band behind the disc
      function aimLine(gx, d, angle, power) {
        const L = 40 + power * 180;
        gx.save(); gx.setLineDash([3, 7]); gx.lineWidth = 3; gx.strokeStyle = 'rgba(255,255,255,.95)';
        gx.beginPath(); gx.moveTo(d.x, d.y); gx.lineTo(d.x + Math.cos(angle) * L, d.y + Math.sin(angle) * L); gx.stroke(); gx.restore();
        gx.fillStyle = '#fff'; gx.beginPath(); const tx = d.x + Math.cos(angle) * L, ty = d.y + Math.sin(angle) * L;
        gx.moveTo(tx + Math.cos(angle) * 10, ty + Math.sin(angle) * 10); gx.lineTo(tx + Math.cos(angle + 2.5) * 9, ty + Math.sin(angle + 2.5) * 9); gx.lineTo(tx + Math.cos(angle - 2.5) * 9, ty + Math.sin(angle - 2.5) * 9); gx.fill();
        gx.strokeStyle = 'rgba(30,30,30,.45)'; gx.lineWidth = 4; gx.beginPath(); gx.moveTo(d.x, d.y); gx.lineTo(d.x - Math.cos(angle) * power * PULL, d.y - Math.sin(angle) * power * PULL); gx.stroke();
        // power meter
        rr(gx, d.x - 26, d.y + d.r + 10, 52, 7, 3); gx.fillStyle = 'rgba(0,0,0,.4)'; gx.fill();
        rr(gx, d.x - 26, d.y + d.r + 10, 52 * power, 7, 3); gx.fillStyle = power > 0.85 ? '#ff5d5d' : '#ffd23f'; gx.fill();
      }
      function button(gx, x, y, w, h, label, col, fn, sub, on) {
        const hov = hover && hover.label === label;
        rr(gx, x, y + 4, w, h, 12); gx.fillStyle = 'rgba(0,0,0,.18)'; gx.fill();
        rr(gx, x, y, w, h, 12); gx.fillStyle = on === false ? '#eadbc8' : col; gx.fill();
        if (hov) { gx.lineWidth = 3; gx.strokeStyle = on === false ? INK : '#fff'; gx.stroke(); }
        const tc = on === false ? INK : '#fff';
        if (sub) { text(gx, sub, x + w / 2, y + h / 2 - 11, FONT(tl() ? 13 : 11, 800), on === false ? '#8a7356' : 'rgba(255,255,255,.85)'); text(gx, label, x + w / 2, y + h / 2 + 9, FONT(20, 900), tc); }
        else text(gx, label, x + w / 2, y + h / 2, FONT(15, 900), tc);
        hits.push({ x, y, w, h, label, fn });
      }
      function face(gx, x, y, k) {
        gx.save(); gx.translate(x, y); gx.scale(k, k);
        gx.fillStyle = INK; gx.beginPath(); gx.arc(0, 0, 46, 0, 6.283); gx.fill();
        gx.fillStyle = LEVEL_COL[level]; gx.beginPath(); gx.arc(0, 0, 40, 0, 6.283); gx.fill();
        gx.fillStyle = INK; gx.beginPath(); gx.arc(-13, -6, 6, 0, 6.283); gx.arc(13, -6, 6, 0, 6.283); gx.fill();
        gx.strokeStyle = INK; gx.lineWidth = 4; gx.lineCap = 'round'; gx.beginPath();
        if (level === 'easy') gx.arc(0, 5, 13, 0.25, Math.PI - 0.25); else if (level === 'medium') { gx.moveTo(-11, 15); gx.lineTo(11, 15); } else { gx.arc(0, 24, 13, Math.PI + 0.35, -0.35); gx.moveTo(-22, -20); gx.lineTo(-8, -14); gx.moveTo(22, -20); gx.lineTo(8, -14); }
        gx.stroke(); gx.restore();
      }
      const steps = (gx, x, y, s, team, label, col, w) => { // discs a side: - n +
        text(gx, label, x + w / 2, y - 10, FONT(13, 900), '#8a7356');
        button(gx, x, y, s, s, '−' + (team === 'red' ? '' : '\u200b'), col, () => setSize(team, -1), null, sizes[team] > 1);
        text(gx, sizes[team] + (sizes[team] === 1 ? ' disc' : ' discs'), x + w / 2, y + s / 2, FONT(17, 900), INK);
        button(gx, x + w - s, y, s, s, '+' + (team === 'red' ? '' : '\u200b'), col, () => setSize(team, 1), null, sizes[team] < 5);
      };
      function cardTall(gx) { // (K11-T) held upright: the same card, in one column
        const o = Math.max(0, Math.round((H - 858) / 2)), c = W / 2, x = 24, w = W - 48, two = (w - 10) / 2, three = (w - 20) / 3, head = (s, y) => text(gx, s, c, o + y, FONT(13, 900), '#8a7356'), note = (s, y) => text(gx, s, c, o + y, FONT(14, 700), '#6e5638');
        text(gx, 'PUTT SOCCER', c, o + 34, FONT(42, 900), '#fff'); text(gx, 'Pull back your discs like slingshots, then press GO.', c, o + 72, FONT(16, 700), '#fff');
        text(gx, 'First to ' + PS.RULES.goals + ' goals (or the most after ' + (playStyle() === 'together' ? PS.RULES.rounds + ' rounds).' : PS.RULES.turns + ' turns each).'), c, o + 98, FONT(15, 700), '#ffe58a');
        rr(gx, 10, o + 118, W - 20, 732, 22); gx.fillStyle = '#fbe9d7'; gx.fill();
        head('MATCH', 138); button(gx, x, o + 150, two, 50, 'Normal', '#3aa655', () => { mode = 'normal'; ctx.save.set('mode', mode); tone(520); }, null, mode === 'normal'); button(gx, x + two + 10, o + 150, two, 50, 'Ability', '#8e5bb5', () => { mode = 'ability'; ctx.save.set('mode', mode); tone(660); }, null, mode === 'ability');
        note(mode === 'ability' ? 'Power Shot, Anchor, Giant and Freeze.' : 'Just discs and a ball.', 217);
        button(gx, x, o + 232, two, 50, 'Together', '#d0702a', () => { KP.settings.set('gameplay.psPlay', 'together'); tone(520); }, null, playStyle() === 'together'); button(gx, x + two + 10, o + 232, two, 50, 'Take turns', '#d0702a', () => { KP.settings.set('gameplay.psPlay', 'turns'); tone(620); }, null, playStyle() === 'turns');
        head('PITCH', 306); PS.PITCH_LIST.forEach((id, i) => button(gx, x + i * (three + 10), o + 318, three, 50, PS.PITCHES[id].name, INK, () => { pitch = id; tone(520); }, null, pitch === id));
        note(pitch === 'castle' ? 'Stone posts to bounce off.' : pitch === 'ice' ? 'Very slippery: everything slides far.' : 'A plain green pitch.', 386);
        face(gx, c - 96, o + 434, 0.72); text(gx, 'BOT: ' + LEVEL_NAME[level].toUpperCase(), c - 46, o + 435, FONT(25, 900), LEVEL_COL[level], 'left');
        PS.LEVELS.forEach((lv, i) => button(gx, x + i * (three + 10), o + 478, three, 50, LEVEL_NAME[lv], LEVEL_COL[lv], () => { level = lv; tone(440 + i * 110); }, null, level === lv));
        steps(gx, x, o + 566, 52, 'red', 'YOUR DISCS', RED, two); steps(gx, x + two + 10, o + 566, 52, 'blue', 'THEIR DISCS', BLUE, two);
        const r = rec[recKey()]; note(r ? 'Your record here: ' + r.w + ' won · ' + r.l + ' lost · ' + r.d + ' drawn' : 'No games against this bot here yet', 648);
        button(gx, x, o + 670, w, 78, 'BOT', '#f0a020', () => start('bot'), 'PLAY vs'); button(gx, x, o + 762, w, 74, 'FRIEND', '#8e5bb5', () => start('friend'), 'PLAY vs (same phone)');
      }
      function drawCard(gx) {
        gx.save(); worldView(gx); pitchArt(gx); gx.restore();
        gx.fillStyle = tl() ? 'rgba(20,50,75,.82)' : 'rgba(20,40,60,.45)'; gx.fillRect(0, 0, W, H);
        if (tl()) { cardTall(gx); return; }
        text(gx, 'PUTT SOCCER', 250, 130, FONT(46, 900), '#fff');
        text(gx, 'Aim your discs like slingshots, press GO,', 250, 176, FONT(16, 700), '#fff');
        text(gx, 'and knock the ball into the other goal.', 250, 198, FONT(16, 700), '#fff');
        text(gx, 'First to ' + PS.RULES.goals + ' goals (or the most after ' + (playStyle() === 'together' ? PS.RULES.rounds + ' rounds).' : PS.RULES.turns + ' turns each).'), 250, 232, FONT(14, 700), '#ffe58a');
        text(gx, 'MATCH', 250, 268, FONT(12, 900), '#fff');
        button(gx, 120, 282, 126, 40, 'Normal', '#3aa655', () => { mode = 'normal'; ctx.save.set('mode', mode); tone(520); }, null, mode === 'normal');
        button(gx, 254, 282, 126, 40, 'Ability', '#8e5bb5', () => { mode = 'ability'; ctx.save.set('mode', mode); tone(660); }, null, mode === 'ability');
        text(gx, mode === 'ability' ? 'Power Shot, Anchor, Giant and Freeze.' : 'Just discs and a ball.', 250, 338, FONT(12, 700), '#fff');
        text(gx, 'FIELD', 250, 380, FONT(12, 900), '#fff');
        button(gx, 120, 394, 126, 40, 'Top & bottom', '#3f6fb0', () => { layout = 'vertical'; ctx.save.set('layout', layout); tone(520); }, null, layout === 'vertical');
        button(gx, 254, 394, 126, 40, 'Left & right', '#3f6fb0', () => { layout = 'horizontal'; ctx.save.set('layout', layout); tone(620); }, null, layout === 'horizontal');
        text(gx, vert() ? 'Your goal is at the bottom.' : 'Your goal is on the left.', 250, 446, FONT(12, 700), '#fff');
        text(gx, 'PLAY', 250, 472, FONT(12, 900), '#fff');
        button(gx, 120, 484, 126, 36, 'Together', '#d0702a', () => { KP.settings.set('gameplay.psPlay', 'together'); tone(520); }, null, playStyle() === 'together');
        button(gx, 254, 484, 126, 36, 'Take turns', '#d0702a', () => { KP.settings.set('gameplay.psPlay', 'turns'); tone(620); }, null, playStyle() === 'turns');
        const X = 520, Y = 30, CW = 380, CH = 480;
        rr(gx, X, Y, CW, CH, 24); gx.fillStyle = '#fbe9d7'; gx.fill();
        text(gx, 'PITCH', X + CW / 2, Y + 26, FONT(12, 900), '#8a7356');
        PS.PITCH_LIST.forEach((id, i) => button(gx, X + 22 + i * 115, Y + 40, 107, 36, PS.PITCHES[id].name, INK, () => { pitch = id; tone(520); }, null, pitch === id));
        text(gx, pitch === 'castle' ? 'Stone posts to bounce off.' : pitch === 'ice' ? 'Very slippery: everything slides far.' : 'A plain green pitch.', X + CW / 2, Y + 92, FONT(12, 700), '#6e5638');
        const lc = LEVEL_COL[level], fx2 = X + CW / 2, fy = Y + 158;
        gx.fillStyle = INK; gx.beginPath(); gx.arc(fx2, fy, 46, 0, 6.283); gx.fill();
        gx.fillStyle = lc; gx.beginPath(); gx.arc(fx2, fy, 40, 0, 6.283); gx.fill();
        gx.fillStyle = INK; gx.beginPath(); gx.arc(fx2 - 13, fy - 6, 6, 0, 6.283); gx.arc(fx2 + 13, fy - 6, 6, 0, 6.283); gx.fill();
        gx.strokeStyle = INK; gx.lineWidth = 4; gx.lineCap = 'round'; gx.beginPath();
        if (level === 'easy') gx.arc(fx2, fy + 5, 13, 0.25, Math.PI - 0.25); else if (level === 'medium') { gx.moveTo(fx2 - 11, fy + 15); gx.lineTo(fx2 + 11, fy + 15); } else { gx.arc(fx2, fy + 24, 13, Math.PI + 0.35, -0.35); gx.moveTo(fx2 - 22, fy - 20); gx.lineTo(fx2 - 8, fy - 14); gx.moveTo(fx2 + 22, fy - 20); gx.lineTo(fx2 + 8, fy - 14); }
        gx.stroke();
        text(gx, 'BOT: ' + LEVEL_NAME[level].toUpperCase(), fx2, Y + 226, FONT(24, 900), lc);
        PS.LEVELS.forEach((lv, i) => button(gx, X + 40 + i * 104, Y + 246, 96, 32, LEVEL_NAME[lv], LEVEL_COL[lv], () => { level = lv; tone(440 + i * 110); }, null, level === lv));
        // discs a side: − n +
        const stepper = (x, team, label, col) => {
          text(gx, label, x + 70, Y + 298, FONT(11, 900), '#8a7356');
          button(gx, x, Y + 308, 34, 30, '−' + (team === 'red' ? '' : '\u200b' /* (an invisible mark so Them's buttons differ from yours) */), col, () => setSize(team, -1), null, sizes[team] > 1);
          text(gx, sizes[team] + (sizes[team] === 1 ? ' disc' : ' discs'), x + 70, Y + 323, FONT(15, 900), INK);
          button(gx, x + 106, Y + 308, 34, 30, '+' + (team === 'red' ? '' : '\u200b' /* (an invisible mark so Them's buttons differ from yours) */), col, () => setSize(team, 1), null, sizes[team] < 5);
        };
        stepper(X + 30, 'red', 'YOUR DISCS', RED); stepper(X + CW - 170, 'blue', 'THEIR DISCS', BLUE);
        const r = rec[recKey()];
        text(gx, r ? 'Your record here: ' + r.w + ' won · ' + r.l + ' lost · ' + r.d + ' drawn' : 'No games against this bot on this pitch yet', fx2, Y + 354, FONT(12, 700), '#6e5638');
        button(gx, X + 40, Y + 368, CW - 80, 46, 'BOT', '#f0a020', () => start('bot'), 'PLAY vs');
        button(gx, X + 40, Y + 422, CW - 80, 46, 'FRIEND', '#8e5bb5', () => start('friend'), 'PLAY vs (same computer)');
      }
      const wrap = (s, n) => { const rows = ['']; for (const w of s.split(' ')) { const r = rows[rows.length - 1]; if ((r + ' ' + w).length > n && r) rows.push(w); else rows[rows.length - 1] = r ? r + ' ' + w : w; } return rows; };
      function drawPlay(gx) {
        gx.save(); worldView(gx);
        pitchArt(gx);
        const aimingHuman = g.state === 'aim' && human(g.turn);
        const mo = inp.mouse;
        for (const d of g.discs) disc(gx, d, aimingHuman && PS.canFlick(g, d), (grab && grab.id === d.id) || sel === d.id);
        // ball
        const b = g.ball;
        gx.fillStyle = 'rgba(0,0,0,.25)'; gx.beginPath(); gx.ellipse(b.x + 2, b.y + 4, b.r, b.r * 0.8, 0, 0, 6.283); gx.fill();
        gx.fillStyle = '#fff'; gx.beginPath(); gx.arc(b.x, b.y, b.r, 0, 6.283); gx.fill(); gx.strokeStyle = '#222'; gx.lineWidth = 1.5; gx.stroke();
        gx.fillStyle = '#222'; gx.beginPath(); gx.arc(b.x, b.y, 3.5, 0, 6.283); gx.fill();
        // aims: every disc you've aimed, the one you're pulling, or the bot's whole plan as it "thinks"
        const find = (id) => g.discs.find((k) => k.id === id);
        if (aimingHuman) {
          for (const [id, p] of plans) if (!grab || grab.id !== id) aimLine(gx, find(id), p.angle, p.power);
          if (grab) { const d = find(grab.id), wm = toWorld(mo.x, mo.y), dx = grab.x - wm.x, dy = grab.y - wm.y, L = Math.hypot(dx, dy); if (L > 10) aimLine(gx, d, Math.atan2(dy, dx), Math.min(1, L / PULL)); }
          if (abil) abilityTag(gx, find(abil.id), abil.kind);
          if (armed) for (const d of g.discs) if (PS.canTarget(g, armed, d)) { gx.save(); gx.strokeStyle = '#ffb02e'; gx.lineWidth = 3; gx.globalAlpha = 0.6 + Math.sin(t * 8) * 0.3; gx.beginPath(); gx.arc(d.x, d.y, d.r + 10, 0, 6.283); gx.stroke(); gx.restore(); }
        } else if (g.state === 'aim' && !human(g.turn) && botPlan) {
          const k = Math.min(1, (1.1 - botT) / 0.6);
          if (k > 0) for (const sh of botPlan.shots) { const d = find(sh.id); if (d) aimLine(gx, d, sh.angle, sh.power * k); }
          if (k > 0.5 && botPlan.ability) abilityTag(gx, find(botPlan.ability.id), botPlan.ability.kind);
        }
        if (g.play === 'together' && showT > 0 && lastPlans && g.state === 'roll') { gx.save(); gx.globalAlpha = Math.min(1, showT * 2); for (const t2 of ['red', 'blue']) for (const sh of (lastPlans[t2] && lastPlans[t2].shots) || []) { const d = find(sh.id); if (d) aimLine(gx, d, sh.angle, sh.power * 0.6); } gx.restore(); }
        for (const p of fx) { gx.globalAlpha = Math.min(1, p.life * 2); gx.fillStyle = p.c; gx.fillRect(p.x - 2, p.y - 2, 4, 4); gx.globalAlpha = 1; }
        gx.restore();
        // score bar (top middle; on the turned field it sits at the top left instead)
        gx.save(); if (tl()) gx.translate(W / 2 - 480, 4); else if (vert()) gx.translate(-300, 16);
        const nm = (team) => (vs === 'bot' ? (team === 'red' ? 'YOU' : 'BOT') : team === 'red' ? 'RED' : 'BLUE');
        rr(gx, 320, 2, 320, 50, 10); gx.fillStyle = 'rgba(30,30,40,.88)'; gx.fill();
        text(gx, nm('red') + ' ' + g.score.red, 400, 21, FONT(20, 900), '#ff8a8e'); text(gx, 'VS', 480, 21, FONT(15, 900), '#fff'); text(gx, g.score.blue + ' ' + nm('blue'), 560, 21, FONT(20, 900), '#8fd6ff');
        text(gx, (g.play === 'together' ? 'round ' + Math.min(PS.limit(g), g.turns.red + (g.state === 'aim' ? 1 : 0)) : 'turn ' + Math.min(PS.limit(g), g.turns.red + (g.turn === 'red' && g.state === 'aim' ? 1 : 0))) + '/' + PS.limit(g), 334, 41, FONT(10, 700), '#cfd8e3', 'left');
        text(gx, (vs === 'bot' ? LEVEL_NAME[level] + ' bot · ' : '') + PS.PITCHES[g.pitch].name, 626, 41, FONT(10, 700), '#cfd8e3', 'right');
        gx.restore();
        if (tl()) { const e = 455 * VK - 18, s = 66 * VK + 8; text(gx, nm('blue') + ' goal', CX + s, CY - e, FONT(14, 900), '#fff', 'left'); text(gx, (vs === 'bot' ? 'YOUR' : 'RED') + ' goal', CX + s, CY + e, FONT(14, 900), '#fff', 'left'); }
        else if (vert()) { text(gx, '▲ ' + nm('blue') + ' goal', 480 + 160, 26, FONT(12, 900), '#8fd6ff', 'left'); text(gx, '▼ ' + nm('red') + ' goal', 480 + 160, 518, FONT(12, 900), '#ff8a8e', 'left'); }
        // whose turn / what to do
        let line;
        if (g.state === 'roll') line = 'Rolling…';
        else if (g.state === 'goal') line = '';
        else if (!human(g.turn)) line = 'The bot is lining up a shot…';
        else if (g.play === 'together' && !armed) line = vs === 'bot' ? kf('Aim your discs, then GO: the bot aims at the same time and everything flies together · [[cancel:right-click|{cancel}]] removes an aim')
          : g.turn === 'red' ? 'Red: aim your discs (Blue, look away!), then GO' : 'Blue: aim your discs, then GO: both sides fly together';
        else if (armed) line = PS.ABILITIES[armed].name + kf(': [[grab:click|press {grab} on]] ') + (PS.ABILITIES[armed].target === 'enemy' ? 'an enemy disc' : 'one of your discs') + kf(' · [[cancel:right-click|{cancel}]] cancels');
        else line = (vs === 'friend' ? (g.turn === 'red' ? 'Red' : 'Blue') + ': ' : 'Your turn: ') + kf('pull back any of your discs to aim them, then GO ({shoot}) · [[cancel:right-click|{cancel}]] removes an aim');
        if (g.state === 'aim' && human(g.turn)) turnButtons(gx);
        if (line && tl()) wrap(line, 58).slice(0, 2).forEach((r, i, a) => text(gx, r, W / 2, (a.length > 1 ? 70 : 79) + i * 19, FONT(14, 800), '#fff'));
        else if (line && !vert()) text(gx, line, 480, 524, FONT(13, 800), '#fff');
        else if (line) {
          // the help line goes down the left side, a few words per row
          wrap(line, 34).forEach((r, i) => text(gx, r, 30, 110 + i * 20, FONT(13, 800), '#fff', 'left'));
        }
        if (banner) {
          gx.save(); gx.globalAlpha = Math.min(1, banner.t * 5, (banner.life - banner.t) * 4);
          gx.lineWidth = 6; gx.strokeStyle = 'rgba(0,0,0,.35)'; const bs = tl() ? 34 : 48, bx = tl() ? CX : 480, by = tl() ? CY : 270; gx.font = FONT(bs, 900); gx.textAlign = 'center'; gx.textBaseline = 'middle'; gx.strokeText(banner.s, bx, by);
          text(gx, banner.s, bx, by, FONT(bs, 900), banner.col || '#fff'); gx.restore();
        }
      }
      // a small badge on the disc an ability is going on
      function abilityTag(gx, d, kind) {
        if (!d) return;
        const A = PS.ABILITIES[kind];
        gx.save(); gx.translate(d.x, d.y); if (vert()) gx.rotate(Math.PI / 2);
        rr(gx, -24, -d.r - 22, 48, 16, 6); gx.fillStyle = '#ffb02e'; gx.fill();
        text(gx, A.name.split(' ')[0].toUpperCase(), 0, -d.r - 14, FONT(10, 900), INK); gx.restore();
      }
      // GO, Clear and (Ability Match) the four ability buttons
      function turnButtons(gx) {
        const ready = plans.size > 0 || !!abil;
        const abBtn = (kind, i, x, y, w, h, long) => {
          const A = PS.ABILITIES[kind], wait = g.cool[g.turn][kind] || 0, on = PS.canUse(g, kind), picked = armed === kind || (abil && abil.kind === kind);
          button(gx, x, y, w, h, (KP.touch && KP.touch.active && KP.touch.active() ? '' : kl('ability' + (i + 1), true) + ' ') + (long ? A.name : A.name.split(' ')[0]), picked ? '#e8930c' : '#6b4fa0', () => arm(kind),
            long ? (wait ? 'ready in ' + wait + (wait === 1 ? ' turn' : ' turns') : A.target === 'enemy' ? 'on an enemy disc' : 'on your disc') : null, !!(on || picked));
        };
        if (tl()) { // (K11-T) under the pitch, big enough for a thumb
          const y = H - 66, qw = (W - 20 - 18) / 4;
          if (g.mode === 'ability') PS.ABILITY_LIST.forEach((k, i) => { const A = PS.ABILITIES[k], wait = g.cool[g.turn][k] || 0, picked = armed === k || (abil && abil.kind === k); button(gx, 10 + i * (qw + 6), y - 64, qw, 54, A.name.split(' ')[0], picked ? '#e8930c' : '#6b4fa0', () => arm(k), wait ? 'in ' + wait + (wait === 1 ? ' turn' : ' turns') : A.target === 'enemy' ? 'enemy disc' : 'your disc', !!(PS.canUse(g, k) || picked)); });
          button(gx, 10, y, 150, 56, 'Clear', '#7a6a58', () => { clearPlan(); tone(240); }, null, ready); button(gx, 170, y, W - 180, 56, 'GO ▶  (' + plans.size + ')', '#f0a020', go, null, ready);
        } else if (vert()) {
          if (g.mode === 'ability') { text(gx, 'ABILITIES (one a turn)', 795, 62, FONT(12, 900), '#fff'); PS.ABILITY_LIST.forEach((k, i) => abBtn(k, i, 660, 76 + i * 64, 270, 54, true)); }
          button(gx, 660, 352, 130, 40, 'Clear', '#7a6a58', () => { clearPlan(); tone(240); }, null, ready);
          button(gx, 800, 352, 130, 40, 'GO ▶', '#f0a020', go, null, ready);
          text(gx, plans.size + (plans.size === 1 ? ' disc aimed' : ' discs aimed'), 795, 410, FONT(13, 800), '#fff');
        } else {
          if (g.mode === 'ability') PS.ABILITY_LIST.forEach((k, i) => abBtn(k, i, 6 + i * 78, 4, 74, 36, false));
          button(gx, 660, 4, 90, 36, 'Clear', '#7a6a58', () => { clearPlan(); tone(240); }, null, ready);
          button(gx, 758, 4, 196, 36, 'GO ▶  (' + plans.size + ')', '#f0a020', go, null, ready);
        }
      }
      function render() {
        const gx = ctx.g;
        hits = [];
        if (screen === 'card') drawCard(gx); else drawPlay(gx);
      }

      PS.debug = { get game() { return g; }, get screen() { return screen; }, start, toWorld, get layout() { return layout; }, set layout(v) { layout = v; }, get mode() { return mode; }, set mode(v) { mode = v; }, plans, get abil() { return abil; }, go, arm, set level(v) { level = v; }, set pitch(v) { pitch = v; } };
      // Quit (pause menu) goes back to the pick-your-match card first (K2-K)
      const inMatch = () => screen !== 'card';
      function back() { screen = 'card'; ended = false; clearPlan(); botPlan = null; banner = null; }
      // Dev Mode tools (K3-L): shown in the pause menu when Dev Mode is on. Each returns a message.
      function devTools() {
        if (screen !== 'play' || !g || g.over || g.state !== 'aim') return [];
        // the ball rolls into the other goal (Red scores on the right)
        const goal = () => { const b = g.ball; b.x = PS.FIELD.x1 + b.r + 2; b.y = 278; b.vx = 60; b.vy = 0; g.shooter = g.play === 'together' ? 'both' : 'red'; g.state = 'roll'; g.rollT = 0; clearPlan(); };
        return [
          { label: 'Score a goal for ' + (vs === 'bot' ? 'you' : 'Red'), fn: () => { goal(); return 'Goal!'; } },
          { label: 'Win the match', fn: () => { g.score.red = Math.max(g.score.red, PS.RULES.goals - 1); goal(); return 'The winning goal!'; } },
        ];
      }
      const padSpots = () => (screen === 'card' ? hits : null); // (K5-L: in a match the d-pad aims)
      const touchIdle = () => (screen === 'play' && g && !g.over && g.state === 'aim' ? [] : ['cancel']); // (K11-I: phone buttons that can't do anything now fade out)
      return { dev: devTools, update, render, inMatch, back, padSpots, touchIdle, touchCancel(code) { if (!code || code === '@grab') grab = null; },
        tallNow: () => (screen === 'card' ? slimW(858, 480) : 500), tallRows: () => -1,
        onResize() { if (ctx.width > 0 && ctx.height > 0) { W = ctx.width; H = ctx.height; view(); } }, destroy() { W = 960; H = 540; VK = 0.56; CX = 480; CY = 270; } };
    },
  });
})();
