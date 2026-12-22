/* Moonblade (K8-H) - the screens: the title (pick a duel), the Armory, the settings and a duel. The rules are in sim.js, the
   drawing in art.js. Everything is drawn into a 320 x 180 picture and scaled up 3x. */
(function () {
  'use strict';
  const MB = globalThis.MB, A = MB.art, ID = 'moonblade', W = 960, H = 540, VW = MB.W, VH = MB.H, Z = W / VW;
  const BUF = ['punch', 'kick', 'weapon', 'throw', 'art', 'up'];
  let reopenMap = false; // (K10-B) after a duel, back to the campaign map
  const MAPIMG = []; // (K10-B) the painted maps (mapart.js), loaded when first looked at
  const mapImg = (i) => { if (!MAPIMG[i]) { MAPIMG[i] = new Image(); MAPIMG[i].src = (MB.MAPS || [])[i] || ''; } return MAPIMG[i].complete && MAPIMG[i].naturalWidth ? MAPIMG[i] : null; };
  const ROMAN = ['I', 'II', 'III', 'IV'];
  let again = null; // (K10-Y) the fight to start at once after Restart, or after Play again on a lost one: { duel } or { trial } or { surv } or { rival } or { dojo }
  let reopenTrials = false; // (K9-B) kept from one game window to the next
  const REN = { head: 'ren', band: '#e8302a', belt: '#e8302a', eye: '#ffffff' };

  if (KP.padHints && KP.padHints.WORDS[ID]) KP.padHints.WORDS[ID].block = 'Block'; // (K10-R) the controller bar's word for the new button (the others are in core/padhints.js)
  KP.registerGame({
    id: ID, name: 'Moonblade', kind: 'progressive',
    description: 'Shadow ninjas duel under a giant moon. Punch, kick and slash through twelve duels to reach the Smoke Shogun.',
    progress(save) { const P = MB.makeProgress({ get: save.get.bind(save), set() {} }), n = P.cleared(), D = P.data(); return n ? (n >= MB.FIGHTS.length ? 'All ' + n + ' duels won' : 'Duel ' + P.next() + ' of ' + MB.FIGHTS.length) + ' · ' + D.coins + ' coins' : D.tries ? 'Duel 1 of ' + MB.FIGHTS.length : 'New game'; },
    howTo: {
      goal: 'Win twelve one-on-one duels, four acts with a masked master at the end of each, and beat the Smoke Shogun.',
      steps: [
        'A duel is best of three rounds. Knock the other fighter\'s health to zero, or have more health left when the 60 seconds run out.',
        '{left} and {right} walk. {up} jumps. {down} crouches. For a jump toward or away, hold the direction with {up}, or press it just after {up} (a moment into the jump still works).',
        'Every attack changes with the direction you hold: nothing, toward the enemy, away, {up}, {down}, or in the air. Hold {up} while you attack to aim upward, on the ground or in a jump (pressing {up} just after the button works too). Up attacks knock a jumping enemy out of the air.',
        '{punch}: Jab (goes over a crouching fighter). Toward: your weapon\'s LONG ATTACK (bare hands: Lunge Fist). Away: Spinning Backfist (spins forward into them). {up}: Rising Uppercut. {down}: Low Knuckle. {down} + toward: Low Hook. {down} + away: Spinning Elbow.',
        '{kick}: Front Kick. Toward: Push Kick. Away: Spinning Back Kick (spins forward into them). {up}: High Kick (aims at the head, hops over low blows). {down}: Low Kick. {down} + toward: Leg Sweep (knocks down).',
        'LONG ATTACK: walk toward them and press {punch} once. Every weapon has its own: Moon Rush, Mantis Leap, Pole Star, Wind Blade, Comet Throw, Meteor Fist, Long Snap, Sky Lance or Avalanche. It reaches very far but is slow, so a block or a miss costs you. Enemies can do it too.',
        'SIDE KICK: hold {down} and press {kick} twice. The low kick turns into a long side kick that shoves them away. It works with COMBO ATTACKS off.',
        'Jump attacks: there are two, on any attack button. Hold {left} or {right} (or jump that way) for the Flying Side Kick, that way. Hold nothing, or {up}, in a straight jump for the Rising Moon Kick. No weapons in the air. Miss, and you land heavy.',
        'Kicks on the diagonals: {up} + toward: Tiger Leap. {up} + away: Hammer Heel (comes down from above: breaks a crouching block). {down} + away: Low Spin Kick (spins forward, low).',
        'COMBO ATTACKS are off at first. Turn them on in Settings (or in the Dojo) and a hit can be cut short by your next attack, kicks get second blows, and each weapon has its special. But the same move chains only twice in a row. The hit meter counts your clean hits either way.',
        'Second blows (COMBO ATTACKS on): press the same button again just as a kick strikes. Front Kick > Double Kick. Push Kick > Whirlwind Step (a spinning kick) > Earth Drop. Back Kick > Spinning Heel. High Kick > Twin Moon. Hammer Heel > Moon Flip. Leg Sweep > Reaping Sweep. A blocked first blow has no second.',
        '{weapon} swings your weapon. Every weapon has its own toward, {up}, {down} and {down} + toward moves (the Armory shows them); away is a spin attack that carries you forward, with a long reach: Moon Wheel, Twin Cyclone, River Wheel, Petal Dance, Chain Circle, Tornado Fists, Windmill, Dragon Circle or Millstone.',
        'WEAPON SPECIAL (COMBO ATTACKS on): hold toward and press {weapon} twice ({punch} twice works too). Each weapon has its own: Moon Splitter, Twin Reaper, Typhoon Walk, Gale Burst, Iron Serpent, Iron Storm, Dragon Tail, Dragon Lunge or Rock Splitter.',
        'If the weapon touches the enemy on screen, it hits. A blow that ends on the head is a HEADSHOT (half as much again). Any clean blow can be a CRITICAL.',
        'TIMING: get out of the way of a blow (duck, jump, roll, flip or step back) or raise your guard at the very last moment (PERFECT BLOCK), and your next clean blow within a second is a sure CRITICAL. A gold mark over your head shows it.',
        'CAMPAIGN on the title screen opens the map: gold stars on won fights, a glow on the next one, padlocks on the rest, and a big icon for each boss. Beat the boss to open the next act.',
        'Every attack costs breath, and repeating the same one costs more. Keep mashing and your blows get weak, then you are OUT OF BREATH and cannot attack for a moment. Clean hits give breath back.',
        'Mashing one button will not win. Mix punches, kicks and your blade. A blow that is blocked or misses leaves you open for a moment, and the other fighter will PUNISH it. Block their swing, then hit back.',
        'DODGE: tap toward twice to roll past an attack, away twice to flip back. There is a short wait before the next one. WALL KICK: dodge into a wall and you run up it and spring off, over their head.',
        'HIT METER: clean hits in a row count up under your health bar. Wait too long, or get hit, and it starts again.',
        'GRAB: close up, press {throw} (or walk into them and keep pushing). Then press {left} or {right} to throw them that way. A grab cannot be blocked, so it beats a fighter who only guards. If they grab you, press buttons fast to get free.',
        'Knock an enemy into the wall and they take a little more.',
        'Stand still and you block by yourself: with no button and no direction held, high and middle blows bounce off your guard. Low blows and throws still get through. (With CLASSIC blocking, a blocked weapon still hurts a little.) So wait for their swing, block it, then hit back.',
        'BLOCKING: hold {block} to guard, with {down} for a low guard. Blocks do not cost health. They use the blue bar under your health. When it is empty your guard BREAKS and you are wide open, so do not hide behind it. It fills up again when you stop blocking. Block at the very last moment and it costs nothing, gives some back, and leaves them stuck. Enemies have the same bar, and stop blocking when it runs low. Settings > BLOCKING > CLASSIC brings back the old way.',
        'Holding away from the enemy blocks too. Crouch-block ({down} + away) to stop a sweep.',
        '{throw} is locked at first: buy Throwing Stars (or kunai, or an iron ring) in the Armory\'s RANGED tab. Then it throws them. Right next to someone it always grabs, bought or not.',
        'Every hit fills your Ki bar. When it is full, {art} uses your weapon\'s Shadow Art.',
        'DOJO (on the title screen): a Training Dummy that never breaks. It can stand still, block or swing. Try any weapon for free, as long as you like. {dojo} opens the training menu.',
        'Settings > KEYS changes any key. Settings > HUD ELEMENTS lets you drag the bars and words of a fight anywhere, hide them or make them see-through. Settings > SPEED goes back to the faster fights of before.',
        'SHOW INPUTS (Settings or the Dojo) shows the keys you press at the bottom of the screen.',
        'Win duels for coins. Spend them in the Armory on new weapons (each has its own Shadow Art) and armour. UPGRADE makes your armour, your helm and what you throw better, five steps each. The numbers and the bar show how much.',
        'Beat the master of an act to open its Trial: a side fight with a rule of its own, like no weapons or one hit wins. Play Trials again for a little extra.',
        'MODES also has SURVIVAL (fighter after fighter, your health carries on, coins for every win) and DUELS (a wandering rival for coins: easy, even or hard).',
        'Every duel also gives XP. Levels open new gear in the Armory, and the forge there makes the weapon you hold hit harder.',
        'Each weapon has a rune (Armory, RUNE). It wakes on some clean weapon hits: burning, healing, thunder, frost, venom and more. Helms soften head strikes.',
        'Every level gives a perk point. PERKS on the title screen or the map: two paths, each perk opens the next. Forget them all for free.',
      ],
      controls: ['{left} {right}: walk. {up}: jump. {down}: crouch. {block} (or hold away): block. {punch}: punch. {kick}: kick. {weapon}: weapon. {throw}: grab close up, throw from far. {art}: Shadow Art. {dojo}: training menu in the Dojo. {ok}: choose in menus.'],
      tips: ['Masters block a lot. Mix high and low: a low sweep gets under a standing block, a chop over a crouching one.', 'The Bo Staff\'s long reach is great against the Smoke Shogun.', 'Settings (on the title screen) has Easy, Normal and Hard.', 'Big moments slow time down: the blow that ends a round, a Shadow Art that lands, or a big hit on someone in the middle of an attack (a counter). Settings > SLOW-MO turns it off.'],
    },
    width: W, height: H, pixelated: true, hideHostTitle: true, smallHud: true, /* (K10-B) the map has a top bar of its own */ subtitleBottom: '22%',
    icon: { rows: ['..YYYY..', '.Y....Y.', 'Y.......', 'Y...K...', 'Y..KKK..', '.Y.KRK.Y', '..YKKKY.', '...K.K..'], palette: { Y: '#ffd890', K: '#1a0a10', R: '#e8302a' } },
    achievements: [
      { id: 'first', name: 'First Duel', desc: 'Win a duel.' },
      { id: 'master', name: 'Mask Breaker', desc: 'Beat a masked master.' },
      { id: 'all', name: 'Way of the Shadow', desc: 'Win all 12 duels.', goal: 12 },
      { id: 'flawless', name: 'Untouched', desc: 'Win a round without being hit.' },
      { id: 'art', name: 'Shadow Finish', desc: 'End a round by Shadow Art.' },
      { id: 'stars', name: 'Star Thrower', desc: 'Hit with 50 shuriken.', goal: 50 },
      { id: 'armory', name: 'Full Armory', desc: 'Own all 9 weapons.', goal: 9 },
      { id: 'comeback', name: 'Last Breath', desc: 'Win a round with less than a tenth of your health left.', secret: true },
    ],
    uses: ['up', 'down', 'left', 'right', 'pause'],
    pad: { 2: 'punch', 0: 'kick', 3: 'weapon', 1: 'throw', 5: 'art', 7: 'art', 4: 'dojo', 6: 'block' /* (K10-R) */ }, padMenu: { 0: 'ok', 1: 'back' },
    actions: [
      { id: 'punch', label: 'Punch / press a button', keys: ['Mouse0', 'KeyJ'] }, /* (K8-R) mouse first */
      { id: 'kick', label: 'Kick (hold a direction to change it)', keys: ['Mouse2', 'KeyK'] },
      { id: 'weapon', label: 'Weapon (hold a direction to change it)', keys: ['KeyL', null] },
      { id: 'block', label: 'Block (with down: a low block)', keys: ['KeyF', 'KeyO'] }, /* (K10-R) not Shift: tapping that brings up the Sticky Keys box of Windows */
      { id: 'throw', label: 'Grab close up / throw (stars, kunai, ring)', keys: ['Semicolon', 'KeyU'] },
      { id: 'art', label: 'Shadow Art (Ki bar full)', keys: ['Space', 'KeyI'] },
      { id: 'dojo', label: 'Training menu (in the Dojo)', keys: ['Tab', null] }, /* (K10-I) */
      { id: 'ok', label: 'Choose (menus)', keys: ['Enter', null] },
      { id: 'back', label: 'Go back (menus)', keys: ['Backspace', 'Escape'] },
    ],

    create(ctx) {
      const inp = ctx.input, P = MB.makeProgress(ctx.save), low = () => ctx.quality === 'low', calm = () => !!ctx.reduceMotion;
      const opts = () => P.data().opts;
      const pace = () => MB.PACE[opts().fast ? 'classic' : 'slower']; // (K10-R) GAME SPEED: sim steps for each update, before any slow-mo
      let listen = null, held = false, click = false, dead = false; // (K10-R) KEYS: the box that waits for a new key ([action, slot]); the left mouse button, also when Punch is not on it
      let hud = {}, piece = 'you', drag = null, nudge = 0, fade = 1, demoF = null; // (K10-R) HUD ELEMENTS: where the pieces are (MB.HUD), the one picked, the drag going on, how see-through the piece being drawn is, the fight behind the screen
      let mode = 'menu', over = null, btns = [], sel = 0, t = 0, duel = P.next(), M = null, ended = false, endT = 0, seed = (Date.now() % 100000) + 1;
      let worldOn = false, parts = [], pops = [], banner = null, shake = 0, q = {}, ghost = [1, 1], said = {}, testPlayer = false, boxes = false, msg = '', msgT = 0, puffed = -9;
      // (K8-S) slow-mo: the world runs in whole sim steps; slowNow (0..1) is how many come each update. Off with the setting or Reduce motion.
      let trial = null; // (K9-B) the Trial being played: { T, k (which fighter of a gauntlet), hp carried, dealt, taken, stars, score }
      let mash = false; let tapAt = {}; // (K8-Z) when left / right were last pressed, for double taps
      let calls = [[], []]; // (K9-E) call-outs by the side that hit (0 = Ren): [{ s, col, t }], newest first. (K8-Z's combo count is one.)
      const call = (side, s, col) => { const L = calls[side]; L.unshift({ s, col, t: 0 }); if (L.length > 4) L.pop(); };
      // (K10-I) the Dojo: what is set up (kept while the game is open), and the presses shown by SHOW INPUTS: { d: direction, b: button, f }, newest last
      let dojo = { on: false, dummy: 'still', weapon: null, ki: true, areas: false }, seen = [], lit = {};
      let home = 'title'; // (K10-B) the menu under everything: 'title' or 'map' (the campaign)
      let wPage = -1; /* (K9-K) the Armory's page of weapons (-1: the one with the weapon you hold) */ let shop = 'weapons', sure = '', demo = null; // (K8-V) the Armory tab, the buy waiting for SURE?, the move preview
      let slowT = 0, slowD = 0, slowK = 1, slowE = 0.5, slowNow = 1, acc = 0;
      let drama = 0, slowAt = -9, slowZ = 0, focus = null, snap = null, sparks = [], stepAt = [0, 0]; // (K10-G) how big the moment is (0..1), when the last slow-mo began, its camera pull and where it looks, the fighters one step ago, hit flashes, footsteps
      // (K10-G) how big a blow is, 0..1: its damage for their health, more for the last blow of a round and most for the last of the duel
      const dramaOf = (e) => { const V = e.side ? M.e : M.p, w = e.side ? 0 : 1, last = e.fin && M.wins[w] + (M.phase === 'fight' ? 1 : 0) >= (M.need || 2); return Math.max(0, Math.min(1, e.dmg / V.max * 2.2 + (last ? 0.5 : e.fin ? 0.15 : 0) + (e.crush ? 0.15 : 0) + (e.head ? 0.1 : 0) + (e.counter ? 0.1 : 0))); };
      const slowOn = () => opts().slow !== false && !calm();
      function slowMo(o) { if (!slowOn()) return; const D = MB.SLOW.dyn, d = drama - D.base, k = Math.min(0.9, o.k * (1 - D.depth * d)), dur = o.dur * (1 + D.len * d); // (K10-G) a bigger moment: deeper, longer, closer
        if (o.minor && t - slowAt < D.gap) return; /* small beats do not pile up */ if (slowT > 0 && k > slowK && slowT > slowD * slowE) return; slowK = k; slowD = slowT = dur; slowE = o.ease; slowAt = t; slowZ = (o.zoom == null ? D.zoom : o.zoom) * (0.4 + 0.6 * Math.max(0, d)); tone(98, 0.6, 'sine', 0.07, { slide: -30 }); hiss(0.5, 0.04, 260); }
      const slowRate = () => { if (slowT <= 0) return 1; const easeIn = MB.SLOW.dyn.in, el = slowD - slowT; if (el < easeIn) { const u = el / easeIn; return 1 + (slowK - 1) * u * u * (3 - 2 * u); } /* (K10-G) eased into, not a jolt */ const easeT = slowD * slowE; if (slowT > easeT) return slowK; const u = 1 - slowT / easeT; return slowK + (1 - slowK) * u * u * (3 - 2 * u); };
      // (K8-R) the key an action is really on (it can be changed in Controls). long: 'Left Click', short: 'LMB'
      const key = (a, long) => KP.input.label(a, ID, !long) || '?';
      let keys = [];
      const buf = document.createElement('canvas'); buf.width = VW; buf.height = VH; let b = buf.getContext('2d'); b.imageSmoothingEnabled = false; const screenB = b;
      // (K9-D) the world of a duel is drawn at 1x here, then copied into buf zoomed by the camera (pixels stay sharp)
      const wbuf = document.createElement('canvas'); wbuf.width = VW; wbuf.height = VH; const wb = wbuf.getContext('2d'); wb.imageSmoothingEnabled = false;
      let cam = { z: 1, x: 0, y: 0 }; // the camera: zoom and the top-left corner of what it sees, in world pixels

      /* ---------- sound ---------- */
      const tone = (f, d, type, v, o) => { if (opts().sound) ctx.audio.tone(Object.assign({ freq: f, dur: d || 0.08, type: type || 'triangle', vol: v || 0.05 }, o)); };
      const hiss = (d, v, f, o) => { if (opts().sound) ctx.audio.noise(Object.assign({ dur: d, vol: v, filter: f }, o)); };
      const music = () => { if (opts().music && mode === 'fight' && !ended) ctx.audio.music.play(MB.tuneOf(M && M.def)); else ctx.audio.music.stop(); };
      const bump = (n) => { if (opts().shake && !calm()) shake = Math.max(shake, n); };
      const gong = () => { tone(110, 0.9, 'sine', 0.09); tone(220, 0.6, 'triangle', 0.04); tone(331, 0.5, 'sine', 0.03); };

      /* ---------- buttons (in the 320 x 180 picture) ---------- */
      const btn = (o) => btns.push(o);
      // (K11-W) an upright phone: each screen is cut into pieces of the same picture, stacked and made big (upRender). up(): is it upright?
      const up = () => ctx.width < 900, NOBLEED = { l: 0, t: 0, r: 0, b: 0 };
      let pcs = []; // the pieces on the screen now: { x, y, w, h (in the 320 x 180 picture), X, Y, k (where, and how many times bigger) }
      const under = () => { const X = inp.mouse.x, Y = inp.mouse.y, q = pcs.find((c) => X >= c.X && X <= c.X + c.w * c.k && Y >= c.Y && Y <= c.Y + c.h * c.k); return q ? [q.x + (X - q.X) / q.k, q.y + (Y - q.Y) / q.k] : [-99, -99]; };
      const mx = () => (up() ? under()[0] : inp.mouse.x / Z), my = () => (up() ? under()[1] : inp.mouse.y / Z);
      let mouseOn = false, lastM = '';   // did the mouse move last (then it picks), or the keys (then the highlighted button does)?
      const watchMouse = () => { const k = Math.round(inp.mouse.x) + ',' + Math.round(inp.mouse.y); if (k !== lastM) { if (lastM) mouseOn = true; lastM = k; } };
      const at = () => (inp.mouse.inside ? btns.findIndex((o) => !o.off && mx() >= o.x && mx() <= o.x + o.w && my() >= o.y && my() <= o.y + o.h) : -1);
      function layout() {
        btns = [];
        if (over === 'set') {
          const X = (c) => 24 + c * 138, row = (k, label, c, i, about) => btn({ x: X(c), y: 45 + i * 13, w: 134, h: 12, about, label: label + ': ' + (opts()[k] ? 'ON' : 'OFF'), fn: () => { P.opt(k, !opts()[k]); if (k === 'music') music(); layout(); } });
          const pick = (i, label, fn, about) => btn({ x: X(1), y: 45 + i * 13, w: 134, h: 12, label, about, fn: () => { fn(); layout(); } });
          row('sound', 'SOUND', 0, 0); row('music', 'MUSIC', 0, 1); row('shake', 'SCREEN SHAKE', 0, 2); row('slow', 'SLOW-MO', 0, 3); /* (K8-S) */ row('cam', 'CLOSE CAMERA', 0, 4); /* (K9-D) */ row('inputs', 'SHOW INPUTS', 0, 5); /* (K10-I) */ row('rim', 'MOONLIT EDGES', 0, 6, 'Light edges, so the dark fighters stand out.'); // (K10-Y)
          pick(0, 'DIFFICULTY: ' + opts().diff.toUpperCase(), () => { const L = ['easy', 'normal', 'hard'], i = L.indexOf(opts().diff); P.opt('diff', L[(i + 1) % 3]); });
          pick(1, 'SPEED: ' + (opts().fast ? 'CLASSIC' : 'SLOWER'), () => P.opt('fast', !opts().fast), opts().fast ? 'The old, faster speed.' : 'Fights run a little slower.'); // (K10-R)
          pick(2, 'BLOCKING: ' + (opts().oldBlock ? 'CLASSIC' : 'NEW'), () => P.opt('oldBlock', !opts().oldBlock), opts().oldBlock ? 'Old rules: no Block key, no guard bar.' : 'A Block key and a guard bar.'); // (K10-R)
          row('combo', 'COMBO ATTACKS', 1, 3); // (K10-I)
          pick(4, 'KEYS...', () => { over = 'keys'; sel = 0; }, 'Change what every key does.'); pick(5, 'HUD ELEMENTS...', () => (up() ? say('Turn your phone sideways for this one.') : openHud()), 'Move or hide the bars and words.'); // (K10-R)
          btn({ x: 125, y: 148, w: 70, h: 13, label: 'BACK', fn: () => { over = null; sel = 0; layout(); } });
        } else if (over === 'keys') { // (K10-R) every action with its two keys; the same bindings as the hub's own Controls page (KP.input keeps them)
          const bad = KP.input.conflicts(ID), L = KP.input.actionsFor(ID), half = Math.ceil(L.length / 2);
          L.forEach((a, i) => [0, 1].forEach((slot) => { const k = KP.input.keysFor(a.id, ID)[slot], wait = !!listen && listen[0] === a.id && listen[1] === slot, name = wait ? 'PRESS' : k ? shortKey(k) : '-';
            btn({ x: 22 + (i < half ? 0 : 140) + 58 + slot * 39, y: 32 + (i % half) * 14, w: 38, h: 12, key: a.id, slot, about: a.label, on: wait, small: true, bad: bad.has(a.id), label: name, fn: () => { if (!listen) bindKey(a.id, slot); } }); }));
          btn({ x: 22, y: 148, w: 60, h: 13, label: 'BACK', fn: () => { over = 'set'; sel = 11; layout(); } });
          btn({ x: 90, y: 148, w: 82, h: 13, label: 'RESET ALL', fn: () => { KP.input.resetBindings(ID); tone(300, 0.15, 'triangle', 0.04, { slide: -150 }); say('Keys are reset.'); layout(); } });
        } else if (over === 'hud') { // (K10-R) one row of buttons over a fight; the pieces themselves are dragged (hudStep)
          const E = MB.HUD.find((e) => e.id === piece), o = hudAt(piece), set = (c) => { hud[piece] = Object.assign({}, hudAt(piece), c); hudSave(); layout(); };
          btn({ x: 4, y: 78, w: 112, h: 12, label: E.name, about: 'Pick the next piece.', on: true, fn: () => { piece = MB.HUD[(MB.HUD.indexOf(E) + 1) % MB.HUD.length].id; layout(); } });
          btn({ x: 119, y: 78, w: 54, h: 12, label: o.off ? 'HIDDEN' : 'SHOWN', about: 'Show or hide this piece.', fn: () => set({ off: !o.off }) });
          btn({ x: 176, y: 78, w: 36, h: 12, label: o.see + '%', about: 'How solid this piece is.', fn: () => set({ see: o.see === 100 ? 70 : o.see === 70 ? 40 : 100 }) });
          btn({ x: 215, y: 78, w: 56, h: 12, label: 'RESET ALL', about: 'Everything back in its first place.', fn: () => { hud = {}; hudSave(); layout(); } });
          btn({ x: 274, y: 78, w: 42, h: 12, label: 'DONE', about: 'Back to Settings.', fn: closeHud });
        } else if (over === 'dojo') { // (K10-I) the Dojo: set it up, then train; the same list opens over the training
          const inside = mode === 'fight', J = MB.DOJO.modes, i = J.findIndex((m) => m.id === dojo.dummy), ids = MB.WEAPON_SHELF, w = dojo.weapon || P.data().weapon, onOff = (v) => (v ? 'ON' : 'OFF');
          const row = (k, y, label, right, fn) => btn({ x: 22, y, w: 150, h: 14, dojo: k, label, right, fn: () => { fn(); layout(); } });
          row('dummy', 32, 'DUMMY', J[i].name, () => { dojo.dummy = J[(i + 1) % J.length].id; if (inside) M.dojo.dummy = dojo.dummy; });
          row('weapon', 48, 'WEAPON', MB.WEAPONS[w].name.toUpperCase(), () => { dojo.weapon = ids[(ids.indexOf(w) + 1) % ids.length]; if (inside) enterDojo(true); });
          row('ki', 64, 'KI ALWAYS FULL', onOff(dojo.ki), () => { dojo.ki = !dojo.ki; if (inside) { M.dojo.ki = dojo.ki; if (!dojo.ki) M.p.ki = 0; } });
          row('combo', 80, 'COMBO ATTACKS', onOff(opts().combo), () => { P.opt('combo', !opts().combo); if (inside) M.combos = opts().combo; });
          row('inputs', 96, 'SHOW INPUTS', onOff(opts().inputs), () => P.opt('inputs', !opts().inputs));
          row('lines', 112, 'SHOW HIT AREAS', onOff(dojo.areas), () => { dojo.areas = !dojo.areas; });
          btn({ x: 22, y: 130, w: 150, h: 15, main: true, dojo: 'go', label: inside ? 'KEEP TRAINING' : 'ENTER THE DOJO', fn: () => { if (inside) { over = null; layout(); } else enterDojo(); } });
          btn({ x: 22, y: 148, w: 70, h: 13, dojo: 'go', label: inside ? 'LEAVE' : 'BACK', fn: () => { if (inside) toMenu(); else { over = null; sel = 0; layout(); } } });
        } else if (over === 'ach') { // (K10-B)
          btn({ x: 22, y: 148, w: 60, h: 13, label: 'BACK', fn: () => { over = null; sel = 0; layout(); } });
        } else if (over === 'perks') {
          // (K9-P) the perk tree: two paths side by side, each perk under the one it needs
          MB.PERK_PATHS.forEach((_, path) => MB.PERKS.filter((K) => K.path === path).forEach((K, i) => {
            const have = P.data().perks.includes(K.id), can = P.canLearn(K.id);
            btn({ x: 22 + path * 80, y: 42 + i * 24, w: 76, h: 16, perk: K.id, label: K.short, right: have ? 'ON' : can ? '+' : '-', on: have, poor: !have && !can,
              fn: have ? () => { say(K.name + ' is learned.'); } : () => { const why = P.learn(K.id); if (!why) { tone(660, 0.08, 'triangle', 0.05); tone(990, 0.2, 'triangle', 0.05, { delay: 0.08 }); say('Learned ' + K.name + '!'); } else { tone(180, 0.1, 'square', 0.04); say(why === 'points' ? 'No points left. Level up for more.' : 'Learn the perk above it first.'); } layout(); } });
          }));
          btn({ x: 22, y: 148, w: 60, h: 13, label: 'BACK', fn: () => { over = null; sel = 0; layout(); } });
          btn({ x: 90, y: 148, w: 82, h: 13, label: 'FORGET ALL', fn: () => { P.forget(); tone(300, 0.15, 'triangle', 0.04, { slide: -150 }); say('Perks forgotten. Your points are back.'); layout(); } });
        } else if (over === 'trials') {
          // (K9-B) the Trials: side fights with their own rule
          MB.TRIALS.forEach((T, i) => {
            const open = P.trialOpen(T), won = P.trialWon(T);
            btn({ x: 22, y: 34 + i * 17, w: 150, h: 14, trial: T.id, label: T.name.toUpperCase(), right: !open ? 'LOCKED' : won ? 'DONE' : T.coins + ' C', on: won, poor: !open,
              fn: open ? () => beginTrial(T) : () => { tone(180, 0.1, 'square', 0.04); say('Beat the master of Act ' + T.act + ' first.'); } });
          });
          // (K9-R, K9-S) two more ways to fight
          const so = P.survOpen(), dO = P.duelsOpen();
          btn({ x: 22, y: 106, w: 150, h: 14, mode: 'surv', label: 'SURVIVAL', right: !so ? 'LOCKED' : 'BEST ' + P.data().surv.best, poor: !so, fn: so ? () => beginSurvival() : () => { tone(180, 0.1, 'square', 0.04); say('Beat ' + MB.FIGHTS[MB.SURV.open - 1].name + ' first.'); } });
          btn({ x: 22, y: 123, w: 150, h: 14, mode: 'duels', label: 'DUELS', right: !dO ? 'LOCKED' : 'COINS', poor: !dO, fn: dO ? () => { over = 'duels'; sel = 0; layout(); } : () => { tone(180, 0.1, 'square', 0.04); say('Win your first duel first.'); } });
          btn({ x: 22, y: 148, w: 60, h: 13, label: 'BACK', fn: () => { over = null; sel = 0; layout(); } });
        } else if (over === 'duels') {
          // (K9-S) three rivals at three stakes
          P.rivals().forEach((R, i) => btn({ x: 22, y: 40 + i * 20, w: 150, h: 16, rivalI: i, label: R.name.toUpperCase(), right: ['EASY', 'EVEN', 'HARD'][i] + ' ' + R.coins + ' C', fn: () => beginRival(R) }));
          btn({ x: 22, y: 148, w: 60, h: 13, label: 'BACK', fn: () => { over = 'trials'; sel = 0; layout(); } });
        } else if (over === 'armory') {
          // (K8-V) the Armory: three tabs; buying asks SURE? first
          const d = P.data(), lv = MB.levelOf(d.xp), fail = () => { tone(180, 0.1, 'square', 0.04); say('Not enough coins.'); };
          const tab = (id, label, x) => btn({ x, y: 30, w: 52, h: 11, tab: id, label, on: shop === id, fn: () => { shop = id; sure = ''; sel = 0; layout(); } });
          tab('weapons', 'WEAPONS', 22); tab('armour', 'ARMOUR', 78); tab('helms', 'HELMS', 134); tab('throw', 'RANGED', 190); tab('style', 'STYLE', 246); // (K9-O) five tabs
          const ask = (key, price, buy) => () => { if (sure !== key) { sure = key; tone(520, 0.05, 'square', 0.03); say('Press again to buy.'); layout(); return; } sure = ''; const why = buy(); if (why === 'coins') fail(); layout(); };
          const perPage = 5, pages = Math.ceil(MB.WEAPON_SHELF.length / perPage); if (wPage < 0) wPage = Math.floor(MB.WEAPON_SHELF.indexOf(d.weapon) / perPage);
          if (shop === 'weapons') MB.WEAPON_SHELF.slice(wPage * perPage, (wPage + 1) * perPage).forEach((id, i) => {
            const Wp = MB.WEAPONS[id], own = d.owned.includes(id), on = d.weapon === id, key = 'w:' + id, need = MB.GEAR_LV[id] || 1, up = d.up[id] || 0;
            if (!own && lv < need) { btn({ x: 22, y: 44 + i * 14, w: 150, h: 12, weapon: id, label: Wp.name.toUpperCase(), right: 'LV ' + need, poor: true, fn: () => { sure = ''; tone(180, 0.1, 'square', 0.04); say('Reach level ' + need + ' first.'); layout(); } }); return; } // (K9-A)
            btn({ x: 22, y: 44 + i * 14, w: 150, h: 12, weapon: id, label: Wp.name.toUpperCase() + (up ? ' +' + up : ''), right: on ? 'EQUIPPED' : own ? 'OWNED' : (sure === key ? 'SURE? ' : '') + Wp.price + ' C', on, sure: sure === key, poor: !own && d.coins < Wp.price,
              fn: own ? () => { sure = ''; P.equip(id); tone(700, 0.08, 'triangle', 0.05); layout(); } : ask(key, Wp.price, () => { const why = P.buy(id); if (!why) { tone(880, 0.08, 'triangle', 0.05); tone(1320, 0.12, 'triangle', 0.04, { delay: 0.08 }); say('Bought the ' + Wp.name + '!'); const n = P.data().owned.length; ctx.progress('armory', n); if (n >= MB.WEAPON_IDS.length) ctx.achieve('armory'); } return why; }) });
          });
          if (shop === 'weapons') btn({ x: 22, y: 114, w: 150, h: 12, page: true, label: 'MORE WEAPONS', right: (wPage + 1) + ' OF ' + pages, fn: () => { wPage = (wPage + 1) % pages; sure = ''; tone(520, 0.05, 'square', 0.03); layout(); } }); // (K9-K)
          if (shop === 'weapons') { // (K9-A) the forge: one more step for the weapon you hold
            const id = d.weapon, u = d.up[id] || 0, S = MB.FORGE[u], key = 'f:' + id;
            btn({ x: 22, y: 131, w: 150, h: 13, forge: true, label: 'FORGE ' + MB.WEAPONS[id].name.toUpperCase(), right: !S ? 'MAX' : lv < S.lv ? 'LV ' + S.lv : (sure === key ? 'SURE? ' : '') + S.cost + ' C', sure: sure === key, poor: !!S && (lv < S.lv || d.coins < S.cost),
              fn: !S ? () => { sure = ''; say('Forged as far as it goes.'); layout(); } : lv < S.lv ? () => { sure = ''; tone(180, 0.1, 'square', 0.04); say('Reach level ' + S.lv + ' first.'); layout(); }
                : ask(key, S.cost, () => { const why = P.forge(id); if (!why) { tone(440, 0.08, 'square', 0.04); tone(880, 0.2, 'triangle', 0.05, { delay: 0.1 }); hiss(0.2, 0.05, 3000); say(MB.WEAPONS[id].name + ' +' + (u + 1) + ': hits harder.'); } return why; }) });
          }
          if (shop === 'weapons') { // (K9-N) the rune of the weapon you hold, bought once
            const id = d.weapon, R = MB.RUNES[MB.WEAPONS[id].rune], have = d.runes.includes(id), key = 'r:' + id;
            btn({ x: 86, y: 148, w: 86, h: 13, rune: id, label: 'RUNE', right: have ? 'ON' : lv < MB.RUNE.lv ? 'LV ' + MB.RUNE.lv : (sure === key ? 'SURE? ' : '') + MB.RUNE.cost + ' C', on: have, sure: sure === key, poor: !have && (lv < MB.RUNE.lv || d.coins < MB.RUNE.cost),
              fn: have ? () => { sure = ''; say('The ' + R.name + ' is on.'); layout(); } : lv < MB.RUNE.lv ? () => { sure = ''; tone(180, 0.1, 'square', 0.04); say('Reach level ' + MB.RUNE.lv + ' first.'); layout(); }
                : ask(key, MB.RUNE.cost, () => { const why = P.buyRune(id); if (!why) { tone(660, 0.1, 'triangle', 0.05); tone(990, 0.25, 'triangle', 0.04, { delay: 0.1 }); hiss(0.3, 0.04, 4000); say('Bought the ' + R.name + '!'); } return why; }) });
          }
          if (shop === 'armour') MB.ARMOR.forEach((T, i) => {
            const have = d.armor >= i, next = i === d.armor + 1, key = 'a:' + i;
            if (next && lv < MB.ARMOR_LV[i]) { btn({ x: 22, y: 46 + i * 15, w: 150, h: 13, armor: i, label: T.name.toUpperCase(), right: 'LV ' + MB.ARMOR_LV[i], poor: true, fn: () => { sure = ''; tone(180, 0.1, 'square', 0.04); say('Reach level ' + MB.ARMOR_LV[i] + ' first.'); layout(); } }); return; } // (K9-A)
            btn({ x: 22, y: 46 + i * 15, w: 150, h: 13, armor: i, label: T.name.toUpperCase(), right: have ? (i === d.armor ? 'WORN' : 'OUTGROWN') : next ? (sure === key ? 'SURE? ' : '') + T.price + ' C' : 'LOCKED', on: i === d.armor, sure: sure === key, poor: next && d.coins < T.price,
              fn: next ? ask(key, T.price, () => { const why = P.buyArmor(); if (!why) { tone(660, 0.1, 'triangle', 0.05); say(T.name + ': +' + T.hp + ' health.'); } return why; }) : () => { sure = ''; if (!have) say('Buy ' + MB.ARMOR[d.armor + 1].name + ' first.'); layout(); } });
          });
          if (shop === 'helms') MB.HELMS.forEach((T, i) => { // (K9-O) helms, in order like armour
            if (!i) return;
            const have = d.helm >= i, next = i === d.helm + 1, key = 'h:' + i, y = 46 + (i - 1) * 15;
            if (next && lv < T.lv) { btn({ x: 22, y, w: 150, h: 13, helm: i, label: T.name.toUpperCase(), right: 'LV ' + T.lv, poor: true, fn: () => { sure = ''; tone(180, 0.1, 'square', 0.04); say('Reach level ' + T.lv + ' first.'); layout(); } }); return; }
            btn({ x: 22, y, w: 150, h: 13, helm: i, label: T.name.toUpperCase(), right: have ? (i === d.helm ? 'WORN' : 'OUTGROWN') : next ? (sure === key ? 'SURE? ' : '') + T.price + ' C' : 'LOCKED', on: i === d.helm, sure: sure === key, poor: next && d.coins < T.price,
              fn: next ? ask(key, T.price, () => { const why = P.buyHelm(); if (!why) { tone(500, 0.1, 'triangle', 0.05); tone(250, 0.12, 'square', 0.03, { delay: 0.06 }); say('Bought the ' + T.name + '!'); } return why; }) : () => { sure = ''; if (!have) say('Buy ' + MB.HELMS[d.helm + 1].name + ' first.'); layout(); } });
          });
          if (shop === 'throw') MB.RANGED_IDS.forEach((id, i) => { // (K9-O) things to throw
            const T = MB.RANGED[id], own = d.throws.includes(id), on = d.ranged === id, key = 't:' + id, y = 46 + i * 15;
            if (!own && lv < T.lv) { btn({ x: 22, y, w: 150, h: 13, throwId: id, label: T.name.toUpperCase(), right: 'LV ' + T.lv, poor: true, fn: () => { sure = ''; tone(180, 0.1, 'square', 0.04); say('Reach level ' + T.lv + ' first.'); layout(); } }); return; }
            btn({ x: 22, y, w: 150, h: 13, throwId: id, label: T.name.toUpperCase(), right: on ? 'EQUIPPED' : own ? 'OWNED' : (sure === key ? 'SURE? ' : '') + T.price + ' C', on, sure: sure === key, poor: !own && d.coins < T.price, /* (K9-J) the first one bought unlocks the Throw button */
              fn: own ? () => { sure = ''; P.pickThrow(id); tone(700, 0.08, 'triangle', 0.05); layout(); } : ask(key, T.price, () => { const why = P.buyThrow(id); if (!why) { tone(880, 0.08, 'triangle', 0.05); say(d.throws.length ? 'Bought ' + T.name + '!' : 'Throw unlocked!'); } return why; }) });
          });
          if (['armour', 'helms', 'throw'].includes(shop)) { // (K10-R) better gear for coins: the armour, the helm you wear, the thing you throw (the forge does the weapons)
            const k = shop === 'armour' ? 'armor' : shop === 'helms' ? 'helm' : d.ranged || 'none', have = k === 'helm' ? d.helm > 0 : k !== 'none', u = d.gear[k] || 0, S = (MB.GEAR[k] || MB.GEAR.throw).steps[u], key = 'g:' + k + u;
            const name = k === 'armor' ? 'ARMOUR' : k === 'helm' ? 'HELM' : k === 'none' ? 'THROW' : MB.RANGED[k].name.toUpperCase().replace('THROWING ', '');
            btn({ x: 22, y: 131, w: 150, h: 13, upg: k, label: 'UPGRADE ' + name, right: !have ? 'BUY ONE' : !S ? 'MAX' : lv < S[0] ? 'LV ' + S[0] : (sure === key ? 'SURE? ' : '') + S[1] + ' C', sure: sure === key, poor: !have || (!!S && (lv < S[0] || d.coins < S[1])),
              fn: !have || !S || lv < S[0] ? () => { sure = ''; tone(180, 0.1, 'square', 0.04); say(!have ? 'Buy one first.' : !S ? 'Upgraded as far as it goes.' : 'Reach level ' + S[0] + ' first.'); layout(); }
                : ask(key, S[1], () => { const why = P.upgrade(k); if (!why) { tone(440, 0.08, 'square', 0.04); tone(880, 0.2, 'triangle', 0.05, { delay: 0.1 }); hiss(0.2, 0.05, 3000); say('Upgraded to +' + (u + 1) + '!'); } return why; }) });
          }
          if (shop === 'style') MB.BANDS.forEach((B, i) => {
            const own = d.bands.includes(B.id), on = d.band === B.id, key = 'b:' + B.id;
            btn({ x: 22, y: 46 + i * 15, w: 150, h: 13, band: B.id, label: B.name.toUpperCase(), right: on ? 'WORN' : own ? 'OWNED' : (sure === key ? 'SURE? ' : '') + B.price + ' C', on, sure: sure === key, poor: !own && d.coins < B.price, chip: B.col,
              fn: own ? () => { sure = ''; P.wearBand(B.id); tone(700, 0.08, 'triangle', 0.05); layout(); } : ask(key, B.price, () => { const why = P.buyBand(B.id); if (!why) { tone(880, 0.08, 'triangle', 0.05); say('Now wearing ' + B.name + '.'); } return why; }) });
          });
          btn({ x: 22, y: 148, w: 60, h: 13, label: 'BACK', fn: () => { over = null; sure = ''; sel = 0; layout(); } });
        } else if (mode === 'menu' && home === 'map') { // (K10-B) the campaign map: the painted buttons, the three duels of the act, the arrows to the other acts
          const D = MB.FIGHTS[duel - 1], hit = (x, y, w, h, fn, o) => btn(Object.assign({ x, y, w, h, map: true, label: '', fn }, o)), open2 = (id) => () => { over = id; sel = 0; if (id === 'armory') { shop = 'weapons'; wPage = -1; sure = ''; } layout(); };
          hit(258, 126, 51, 18, P.open(duel) ? begin : lockedMsg, { fight: true, label: P.open(duel) ? 'FIGHT' : 'LOCKED' });
          MB.FIGHTS.filter((F) => F.act === D.act).forEach((F, i) => { const [x, y] = MB.MAP.nodes[i].map((v) => Math.round(v / Z)), r = F.master ? 13 : 10; hit(x - r, y - r, r * 2 + 1, r * 2 + 1, () => { if (duel === F.n && P.open(F.n)) { begin(); return; } duel = F.n; if (!P.open(F.n)) lockedMsg(); layout(); sel = btns.findIndex((q) => q.node === F.n); }, { node: F.n, label: 'DUEL ' + F.n }); });
          if (D.act > 1) hit(9, 26, 9, 11, () => toAct(D.act - 1), { label: '<', arrow: true });
          if (D.act < MB.ACTS.length) hit(87, 26, 9, 11, () => toAct(D.act + 1), { label: '>', arrow: true });
          hit(5, 2, 53, 13, () => { home = 'title'; sel = 0; layout(); }, { label: 'MENU' });
          hit(255, 2, 61, 13, open2('perks'), { label: 'PERKS' });
          hit(1, 161, 102, 17, open2('ach'), { label: 'ACHIEVEMENTS' });
          hit(107, 161, 106, 17, open2('armory'), { label: 'ARMORY' });
          hit(217, 161, 102, 17, open2('set'), { label: 'SETTINGS' });
        } else if (mode === 'menu') {
          btn({ x: 110, y: 118, w: 100, h: 15, label: 'CAMPAIGN', main: true, fn: () => { home = 'map'; duel = P.next(); sel = 0; layout(); } });
          btn({ x: 32, y: 137, w: 48, h: 12, label: 'DOJO', fn: () => { over = 'dojo'; sel = 6; layout(); } }); /* (K10-I) */
          btn({ x: 84, y: 137, w: 48, h: 12, label: 'ARMORY', fn: () => { over = 'armory'; shop = 'weapons'; wPage = -1; sure = ''; sel = 0; layout(); } });
          btn({ x: 136, y: 137, w: 48, h: 12, label: 'MODES', fn: () => { over = 'trials'; sel = 0; layout(); } }); /* (K9-B) Trials; (K9-R, K9-S) Survival and Duels too */
          btn({ x: 188, y: 137, w: 48, h: 12, label: 'PERKS', fn: () => { over = 'perks'; sel = 0; layout(); } }); /* (K9-P) */
          btn({ x: 240, y: 137, w: 54, h: 12, label: 'SETTINGS', fn: () => { over = 'set'; sel = 0; layout(); } });
        }
        if (sel >= btns.length) sel = 0;
      }
      // (K10-R) a key's name, short enough for its little button (6 letters)
      const KEY_SHORT = { 'Left Click': 'L CLK', 'Right Click': 'R CLK', 'Middle Click': 'M CLK', Backspace: 'BKSP', 'Num Enter': 'N ENT', 'Caps Lock': 'CAPS', 'L Shift': 'L SHF', 'R Shift': 'R SHF', 'L Ctrl': 'L CTL', 'R Ctrl': 'R CTL', '\u2191': 'UP', '\u2193': 'DOWN', '\u2190': 'LEFT', '\u2192': 'RIGHT' };
      const shortKey = (code) => { const n = KP.input.codeName(code); return (KEY_SHORT[n] || n).toUpperCase().slice(0, 6); };
      function bindKey(id, slot) {
        listen = [id, slot]; say('Press a key. Esc: leave it. Delete: none.'); layout();
        KP.input.captureNext((code, why) => {
          listen = null; if (dead) return; if (why === 'cancel') { msgT = 0; layout(); return; }
          if (!code && !KP.input.keysFor(id, ID)[1 - slot] && ['ok', 'up', 'down'].includes(id)) { tone(180, 0.1, 'square', 0.04); say('This one needs a key.'); layout(); return; } // (or the menus could not be used any more)
          KP.input.setBinding(ID, id, slot, code); tone(700, 0.08, 'triangle', 0.05); say(KP.input.conflicts(ID).has(id) ? 'Careful: two things share that key.' : 'Saved.'); layout();
        });
      }
      // (K10-R) HUD ELEMENTS: a fight goes on behind the screen, and the pieces of the HUD are dragged to where you want them
      const hudAt = (id) => Object.assign({ x: 0, y: 0, off: false, see: 100 }, hud[id], up() ? { x: 0, y: 0 } : null); // (upright the pieces have their own places)
      // A finger uses the Punch action even if the mouse has been rebound.
      const pointing = () => inp.keyDown('Mouse0') || (inp.keyDown('@punch') && KP.touch && KP.touch.active());
      const hudSave = () => { P.opt('hud', MB.hudOk(hud)); hud = opts().hud; };
      const newDemo = () => { const D = MB.makeMatch({ n: 2, seed: ++seed, weapon: P.data().weapon, guard: !opts().oldBlock, long: true }); D.phase = 'fight'; D.calm = calm(); return D; };
      function openHud() { over = 'hud'; sel = 0; drag = null; hud = opts().hud; demoF = newDemo(); }
      function closeHud() { hudSave(); drag = null; demoF = null; over = 'set'; sel = 12; layout(); }
      const boxOf = (E) => { const o = hudAt(E.id); return [E.box[0] + o.x, E.box[1] + o.y, E.box[2], E.box[3]]; };
      const pieceAt = () => MB.HUD.slice().reverse().find((E) => { const [x, y, w, h] = boxOf(E); return mx() >= x && mx() <= x + w && my() >= y && my() <= y + h; });
      const hudMove = (id, x, y) => { hud = MB.hudOk(Object.assign({}, hud, { [id]: Object.assign(hudAt(id), { x, y }) })); };
      function hudStep(dt) {
        if (demoF.phase === 'over') demoF = newDemo(); for (acc += pace(); acc >= 1; acc--) MB.step(demoF, null, null); demoF.events.length = 0; // (both fight by themselves, no sounds)
        ghost = [demoF.p, demoF.e].map((F) => F.hp / F.max); cam = MB.camAim(demoF, opts().cam !== false && !calm());
        const on = at();
        if (drag) { // follows the mouse every frame; let go and it is kept
          if (pointing()) hudMove(drag.id, drag.x + mx() - drag.mx, drag.y + my() - drag.my); else { drag = null; hudSave(); layout(); }
          return;
        }
        if (click) {
          if (on >= 0) { tone(660, 0.05, 'square', 0.04); btns[on].fn(); return; }
          const E = pieceAt(); if (E) { const o = hudAt(E.id); piece = E.id; drag = { id: E.id, x: o.x, y: o.y, mx: mx(), my: my() }; tone(520, 0.04, 'square', 0.03); layout(); } return;
        }
        if (inp.wasPressed('ok')) { btns[0].fn(); return; } // (no mouse: Choose picks the next piece, the arrows move it, Go back leaves)
        const dx = inp.axis('left', 'right'), dy = inp.axis('up', 'down'), tap = DIRS.some((k) => inp.wasPressed(k));
        if (dx || dy) { if (tap) nudge = 0.3; else nudge -= dt; if (tap || nudge <= 0) { const o = hudAt(piece); hudMove(piece, o.x + dx, o.y + dy); } } else if (DIRS.some((k) => inp.wasReleased(k))) hudSave();
      }
      function pickDuel(d) { duel = ((duel - 1 + d + MB.FIGHTS.length) % MB.FIGHTS.length) + 1; tone(520, 0.04, 'square', 0.03); layout(); }
      const lockedMsg = () => { const D = MB.FIGHTS[duel - 1], B = MB.FIGHTS[duel - 2]; tone(180, 0.1, 'square', 0.04); say(B && B.act < D.act && !P.won(B.n) ? 'Beat the boss of Act ' + ROMAN[B.act - 1] + ' first.' : 'Win fight ' + ((duel - 2) % 3 + 1) + ' first.'); };
      // (K10-B) to another act: its next duel, or its first
      function toAct(a) { const L = MB.FIGHTS.filter((F) => F.act === a); duel = (L.find((F) => !P.won(F.n)) || L[0]).n; tone(440, 0.08, 'triangle', 0.04, { slide: 120 }); const way = a; layout(); sel = Math.max(0, btns.findIndex((q) => q.arrow && (way === 1 ? q.label === '>' : q.label === '<'))); }
      function say(s) { msg = s; msgT = 2.2; }
      function menuKeys() {
        const live = btns.map((o, i) => (o.off ? -1 : i)).filter((i) => i >= 0);
        if (!live.length) return;
        if (!live.includes(sel)) sel = live[0];
        const k = live.indexOf(sel);
        watchMouse();
        if (inp.wasPressed('down')) { mouseOn = false; sel = live[(k + 1) % live.length]; tone(600, 0.03, 'square', 0.02); }
        if (inp.wasPressed('up')) { mouseOn = false; sel = live[(k + live.length - 1) % live.length]; tone(600, 0.03, 'square', 0.02); }
        if (mode === 'menu' && !over && home === 'map') { if (inp.wasPressed('left')) { mouseOn = false; pickDuel(-1); } if (inp.wasPressed('right')) { mouseOn = false; pickDuel(1); } }
        if (over === 'keys' || over === 'set') { // (K10-R) two columns
          const d2 = inp.wasPressed('right') ? 1 : inp.wasPressed('left') ? -1 : 0, c = btns[sel];
          if (d2) { const L = live.filter((i) => Math.abs(btns[i].y - c.y) < 4 && (btns[i].x - c.x) * d2 > 0).sort((i, j) => (btns[i].x - btns[j].x) * d2); if (L.length) { mouseOn = false; sel = L[0]; tone(600, 0.03, 'square', 0.02); } }
        }
        if (inp.wasPressed('ok') || inp.wasPressed('punch') || click /* (K10-R) the left button always works in menus, whatever Punch is on */) { const o = at(), i = o >= 0 ? o : mouseOn ? -1 : sel; if (i >= 0 && btns[i] && !btns[i].off) { tone(660, 0.05, 'square', 0.04); btns[i].fn(); } }
      }

      /* ---------- a duel ---------- */
      function begin() {
        if (!trial && !dojo.on && !P.open(duel)) return;
        const d = P.data(); seed++;
        M = MB.makeMatch(Object.assign({ n: duel, deep: true, /* (K10-G) the wall rule */ weapon: d.weapon, armor: d.armor, seed, diff: d.opts.diff, combos: d.opts.combo === true, /* (K10-I) */ guard: !d.opts.oldBlock, long: true, gear: d.gear, /* (K10-R) the new blocking, long attacks for both, upgraded gear */ up: P.upOf(d.weapon), rune: P.hasRune(d.weapon), helm: d.helm, ranged: d.ranged || 'none', perks: d.perks }, dojo.on ? { def: MB.DUMMY, dojo: { dummy: dojo.dummy, ki: dojo.ki }, weapon: dojo.weapon || d.weapon, up: P.upOf(dojo.weapon || d.weapon), rune: P.hasRune(dojo.weapon || d.weapon), ranged: d.ranged || 'star' } : trial ? trialOpts() : null));
        keys = [['punch', 'PUNCH'], ['kick', 'KICK'], ['weapon', 'WEAPON'], ...(M.guard ? [['block', 'BLOCK']] : []), ['throw', d.ranged ? 'THROW' : 'GRAB'], ['art', 'ART']].map(([a, s]) => [key(a).toUpperCase(), s]); // (K10-Y) Block too
        M.calm = calm(); cam = camAim(); // (K9-D) the camera starts where it wants to be. (K8-T) Reduce motion: no idle sway, the same in the drawing and the hits
        hud = d.opts.hud; mode = 'fight'; over = null; ended = false; endT = 0; parts = []; sparks = []; snap = null; focus = null; drama = 0; slowAt = -9; pops = []; calls = [[], []]; q = {}; ghost = [1, 1]; banner = null; slowT = 0; slowNow = 1; acc = 0; layout(); music();
        if (!said.go) { said.go = true; ctx.say(key('punch', 1) + ' punches, ' + key('kick', 1) + ' kicks, ' + key('weapon', 1) + ' swings your weapon. Hold a direction to change each blow. ' + (M.guard ? key('block', 1) + ' blocks.' : 'Stand still to block.')); }
      }
      // (K10-I) into the Dojo (again: with another weapon, from where you stand). Nothing in it is kept: no coins, no XP, no marks, no end
      function enterDojo(again) { const was = again && M ? [M.p.x, M.e.x, M.dojo] : null; trial = null; dojo.on = true; seen = []; lit = {}; begin(); if (was) { M.p.x = was[0]; M.e.x = was[1]; M.dojo = was[2]; over = 'dojo'; layout(); } }
      // (K9-B) a Trial: the fighter (for a gauntlet the k-th one) and its rule
      const trialOpts = () => {
        if (trial.surv) return { def: MB.survivalFoe(trial.k, trial.seed, MB.FIGHTS.filter((F) => P.won(F.n)).map((F) => F.n)), rule: 'survival', hp0: trial.hp }; // (K9-R)
        if (trial.rival) return { def: trial.rival }; // (K9-S)
        const T = trial.T; return { n: T.foes ? T.foes[trial.k] : T.foe, rule: T.rule, hp0: trial.hp };
      };
      // (K9-R) Survival: fight after fight until you lose; (K9-S) a Duel against a rival for coins
      function beginSurvival() { reopenTrials = false; trial = { surv: true, T: { name: 'Survival' }, k: 0, hp: 0, seed: (P.data().surv.runs * 13 + 7) | 0, dealt: 0, taken: 0, stars: 0, score: 0 }; begin(); }
      function beginRival(R) { reopenTrials = false; trial = { rival: R, T: { name: R.name }, k: 0, hp: 0, dealt: 0, taken: 0, stars: 0, score: 0 }; begin(); }
      function beginTrial(T) { reopenTrials = false; trial = { T, k: 0, hp: 0, dealt: 0, taken: 0, stars: 0, score: 0 }; begin(); }
      // (K10-Y) the fight that is on, for Restart (a fight that is over: only when it was lost, or a Survival run)
      const sameFight = () => (mode !== 'fight' || !M || (ended && M.over === 'win' && !(trial && trial.surv)) ? null : dojo.on ? { dojo } : trial ? (trial.surv ? { surv: true } : trial.rival ? { rival: trial.rival } : { trial: trial.T }) : { duel });
      function startAgain(a) { if (a.dojo) { dojo = Object.assign(a.dojo, { on: false }); enterDojo(); } else if (a.surv) beginSurvival(); else if (a.rival) beginRival(a.rival); else if (a.trial) beginTrial(a.trial); else { duel = a.duel; home = 'map'; begin(); } }
      function toMenu() { if (dojo.on) { dojo.on = false; trial = null; mode = 'menu'; home = 'title'; over = null; sel = 0; M = null; ended = false; ctx.audio.music.stop(); layout(); return; } /* (K10-I) */ if (trial && trial.surv && !ended && trial.k > 0) P.recordSurvival(trial.k); /* (K9-T) leaving a Survival run keeps the fights already won */ const wasT = !!trial; trial = null; reopenTrials = false; mode = 'menu'; over = wasT ? 'trials' : null; if (!wasT) home = 'map'; M = null; /* (K9-B) back from a Trial: the Trials list */ ended = false; duel = Math.min(duel, MB.FIGHTS.length); ctx.audio.music.stop(); layout(); }
      function finish() {
        if (ended || dojo.on) return; // (K10-I: the Dojo has no end and keeps no record)
        if (trial) return trial.surv ? finishSurvival() : trial.rival ? finishRival() : finishTrial();
        ended = true; reopenMap = true;
        const res = MB.result(M), d = P.record(M, res), def = M.def;
        ctx.progress('stars', Math.min(50, d.stars)); if (d.stars >= 50) ctx.achieve('stars');
        if (res.flawless) ctx.achieve('flawless');
        if (res.artFinish) ctx.achieve('art');
        if (res.comeback) ctx.achieve('comeback');
        if (res.win) {
          ctx.achieve('first');
          if (def.master) ctx.achieve('master');
          const n = P.cleared(); ctx.progress('all', n); if (n >= MB.FIGHTS.length) ctx.achieve('all');
          if (duel < MB.FIGHTS.length) duel++;
        }
        ctx.audio.music.stop();
        const last = res.win && def.n === MB.FIGHTS.length;
        ctx.end({ outcome: res.win ? 'win' : 'lose', score: res.score,
          title: last ? 'The Smoke Shogun falls!' : res.win ? 'You beat ' + def.name + '!' : def.name + ' wins this time',
          message: 'Duel ' + def.n + ', rounds ' + res.wins[0] + ' to ' + res.wins[1] + '. You dealt ' + res.dealt + ' damage and took ' + res.taken + '. +' + d.coins + ' coins, +' + d.xp + ' XP.' + (d.lvUp ? ' LEVEL UP: you are level ' + d.lv + '. New gear may be ready in the Armory.' : '') + (last ? ' The dojo is avenged.' : res.win && d.first && def.master ? ' A master is beaten: Act ' + (def.act + 1) + ' is open.' : '') });
      }
      function finishTrial() {
        const T = trial.T, res = MB.result(M);
        trial.dealt += res.dealt; trial.taken += res.taken; trial.stars += res.stars; trial.score += res.score;
        if (T.foes && res.win && trial.k < T.foes.length - 1) { trial.k++; trial.hp = Math.max(1, Math.round(M.p.hp)); begin(); ctx.say('Next: ' + MB.FIGHTS[T.foes[trial.k] - 1].name + '.'); return; } // (a gauntlet goes on)
        ended = true; reopenTrials = true;
        const all = { win: res.win, stars: trial.stars, score: trial.score }, d = P.recordTrial(T, all);
        // (no achievements from Trials: One Strike would make Flawless free)
        ctx.audio.music.stop();
        ctx.end({ outcome: res.win ? 'win' : 'lose', score: trial.score,
          title: res.win ? T.name + ': passed!' : T.name + ': not this time',
          message: 'Trial ' + T.name + '. You dealt ' + trial.dealt + ' damage and took ' + trial.taken + '. +' + d.coins + ' coins, +' + d.xp + ' XP.' + (d.lvUp ? ' LEVEL UP: you are level ' + d.lv + '.' : '') + (res.win && !d.first ? ' (A Trial done before pays a little.)' : '') });
      }
      function finishSurvival() { // (K9-R)
        const res = MB.result(M); trial.dealt += res.dealt; trial.taken += res.taken; trial.score += res.score;
        if (res.win) { const k = trial.k; trial.k++; trial.hp = Math.min(M.p.max, Math.round(M.p.hp + M.p.max * MB.SURV.heal)); begin(); ctx.say('Fight ' + (trial.k + 1) + '. +' + MB.survivalPay(k) + ' coins so far for that one. Health back: some.'); return; }
        ended = true; reopenTrials = true;
        const d = P.recordSurvival(trial.k); ctx.audio.music.stop();
        ctx.end({ outcome: trial.k ? 'win' : 'lose', score: trial.score, title: 'Survival: ' + trial.k + (trial.k === 1 ? ' fight' : ' fights') + ' won' + (d.best ? ' (best yet!)' : ''),
          message: 'You won ' + trial.k + ' in a row and dealt ' + trial.dealt + ' damage. +' + d.coins + ' coins, +' + d.xp + ' XP.' + (d.lvUp ? ' LEVEL UP: you are level ' + d.lv + '.' : '') + ' Best: ' + P.data().surv.best + '.' });
      }
      function finishRival() { // (K9-S)
        const R = trial.rival, res = MB.result(M); ended = true; reopenTrials = true;
        const d = P.recordDuel(R, res.win); ctx.audio.music.stop();
        ctx.end({ outcome: res.win ? 'win' : 'lose', score: res.score, title: res.win ? 'You beat ' + R.name + '!' : R.name + ' wins this time',
          message: 'Duel, rounds ' + res.wins[0] + ' to ' + res.wins[1] + '. +' + d.coins + ' coins, +' + d.xp + ' XP.' + (d.lvUp ? ' LEVEL UP: you are level ' + d.lv + '.' : '') + ' New rivals wait in DUELS.' });
      }
      const puff = (x, y, n, cols, sp, life, up) => { if (low()) n = Math.ceil(n / 2); for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = sp * (0.3 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (up || 0), life: life * (0.6 + Math.random() * 0.6), col: cols[Math.floor(Math.random() * cols.length)] }); } };
      // (K10-Q) a word where a blow met something but did no harm, so a touch never passes in silence
      const SAFE = { dodge: 'DODGE', duck: 'DUCKED', down: 'DOWN', rise: 'GETTING UP', grab: 'HELD' };
      const word = (e, s, col) => pops.push({ x: e.x, y: e.y - 8, s, t: 0, col });
      function noBreath() { // an attack pressed while out of breath: a word over the head instead of nothing at all
        if (M.phase !== 'fight' || !(M.p.winded > 0) || M.p.mv || t - puffed < 0.45 || !['punch', 'kick', 'weapon', 'throw'].some((k) => inp.wasPressed(k))) return;
        puffed = t; word({ x: M.p.x, y: M.p.y - 58 }, 'NO BREATH', '#fff4dc'); hiss(0.12, 0.04, 600);
      }
      function breathBar(F) { // out of breath: a small bar over the head fills up until they can attack again
        if (!(F.winded > 0) || F.mv || M.phase !== 'fight') return; const x = Math.round(F.x) - 9, y = Math.round(F.y) - 60, k = 1 - Math.min(1, F.winded / MB.SPAM.rest);
        A.R(b, x - 1, y - 1, 20, 4, A.INK); A.R(b, x, y, 18, 2, '#3a4458'); A.R(b, x, y, Math.round(18 * k), 2, '#a0d0ff');
      }
      const LONGS = Object.values(MB.LONG).concat('sidethrust', 'lunge'), dashing = (F) => F.st === 'atk' && !!F.mv && LONGS.includes(F.mv.name); // (K10-R)
      function events() {
        for (const e of M.events) {
          if (e.k === 'round') { banner = { s: 'ROUND ' + e.n, t: 0, col: '#fff4dc', big: 2 }; tone(392, 0.12, 'square', 0.03); }
          else if (e.k === 'fight') { banner = { s: 'FIGHT!', t: 0, col: '#ffc030', big: 3 }; gong(); }
          else if (e.k === 'swing') { if (e.weapon) hiss(0.12, 0.05, 2400); else hiss(0.06, 0.03, 1400); const F = e.side ? M.e : M.p; if (dashing(F)) { puff(F.x - F.face * 10, MB.FLOOR - 1, 10, ['#8a6a72', '#4a3038', '#e8d0c0'], 40, 0.35, 8); hiss(0.2, 0.06, 700); } } // (K10-R) a long attack kicks up dust
          else if (e.k === 'art') { const F = e.side ? M.e : M.p; banner = { s: (MB.WEAPONS[F.weapon] || { artName: 'SHADOW ART' }).artName.split(':')[0], t: 0.4, col: '#ff8a2a', big: 1 }; if (e.kind === 'smoke') banner.s = 'SMOKE STEP'; tone(196, 0.4, 'sawtooth', 0.04, { slide: 400 }); hiss(0.4, 0.07, 1200); puff(F.x, F.y - 26, 18, ['#ff8a2a', '#ffc030', '#fff4dc'], 50, 0.5); }
          else if (e.k === 'shot') { if (e.kind === 'star') tone(1600, 0.05, 'square', 0.02, { slide: -600 }); else if (e.kind === 'kunai') hiss(0.08, 0.04, 3000); else if (e.kind === 'ring') tone(500, 0.15, 'triangle', 0.03, { slide: -200 }); }
          else if (e.k === 'hit') { const hv = e.heavy; puff(e.x, e.y, hv ? 22 : 10, hv ? ['#fff4dc', '#ffc030', '#ff6a1a'] : ['#fff4dc', '#ffe0a0'], hv ? 70 : 45, 0.35); tone(hv ? 90 : 140, hv ? 0.2 : 0.08, 'square', 0.05); hiss(hv ? 0.2 : 0.08, hv ? 0.1 : 0.06, hv ? 900 : 1600); bump(hv ? 0.5 : 0.18); drama = dramaOf(e); focus = { x: e.x, y: e.y }; if (hv || e.crush || e.fin || e.head) sparks.push({ x: e.x, y: e.y, t: 0, big: hv || e.crush || e.fin }); /* (K10-G) */ if (e.fin) slowMo(MB.SLOW.fin); else if (e.name === 'art') slowMo(MB.SLOW.art); else if (e.counter && (hv || e.dmg >= MB.SLOW.bigCounter)) slowMo(MB.SLOW.counter); else if (e.crush) slowMo(MB.SLOW.crit); /* (K10-C) */ else if (hv && drama >= MB.SLOW.dyn.launch) slowMo(MB.SLOW.launch); /* (K10-G) */ drama = 0; pops.push({ x: e.x, y: e.y - 8, s: '' + Math.round(e.dmg) + (e.crush ? '!' : ''), t: 0, col: e.crush ? '#ffe060' : e.head ? '#ff8a6a' : e.side ? '#ffc030' : '#ff6a5a', big: e.crush || e.head ? 2 : 1 });
            { const w = e.side ? 0 : 1; if (e.punish) call(w, 'PUNISH', '#ffd060'); else if (e.counter) call(w, 'COUNTER', '#c8e0ff'); /* (K9-U) */ if (e.ground) call(w, 'GROUND STRIKE', '#e8d0c0'); if (e.head) { call(w, 'HEADSHOT', '#ff8a6a'); tone(1500, 0.07, 'square', 0.035, { slide: -500 }); } if (e.crush) { call(w, 'CRITICAL', '#ffe060'); tone(70, 0.3, 'sawtooth', 0.05); puff(e.x, e.y, 14, ['#ffe060', '#ffffff'], 80, 0.4); bump(0.4); } if (e.first) call(w, 'FIRST STRIKE', '#fff4dc'); if (e.light) call(w, 'LAST LIGHT', '#ffe8a0'); /* (K9-P) */ /* (K9-N) */ if (e.rune) { const R = MB.RUNES[e.rune]; call(w, R.name.toUpperCase(), R.col); puff(e.x, e.y, 16, [R.col, '#fff4dc'], 55, 0.5); tone(e.rune === 'thunder' ? 80 : e.rune === 'frost' ? 1400 : 520, 0.22, e.rune === 'thunder' ? 'sawtooth' : 'triangle', 0.045, { slide: e.rune === 'frost' ? -500 : 300 }); if (e.rune === 'thunder') bump(0.4); } if (e.combo >= 2) call(w, e.combo + ' CHAIN' + (e.combo >= 4 ? ' - FIERCE' : e.combo >= 3 ? ' - SHARP' : ''), w ? '#ff8a6a' : '#ffc030'); } } // (K9-E)
          else if (e.k === 'winded') { call(e.side, 'OUT OF BREATH', '#9ab0c8'); hiss(0.4, 0.05, 700); if (!e.side && !said.winded) { said.winded = true; ctx.say('Out of breath! Attack less often and mix your moves. You can still walk, block and jump.'); } } // (K10-B)
          else if (e.k === 'wind') { call(e.side, 'SECOND WIND', '#7ae07a'); puff(e.x, e.y, 14, ['#7ae07a', '#fff4dc'], 35, 0.6, 20); [392, 523, 659].forEach((f, i) => tone(f, 0.15, 'triangle', 0.04, { delay: i * 0.06 })); } // (K9-P)
          else if (e.k === 'burn') { puff(e.x, e.y, 6, ['#ff7a2a', '#ffc030', '#3a1020'], 20, 0.45, 18); tone(300, 0.05, 'sawtooth', 0.02); pops.push({ x: e.x, y: e.y - 6, s: '' + e.dmg, t: 0, col: '#ff7a2a' }); } // (K9-N)
          else if (e.k === 'grab') { call(e.side, 'GRAB', '#ffd060'); if (e.side) banner = { s: 'MASH TO GET FREE!', t: 0.6, col: '#ffc030', big: 1 }; tone(200, 0.08, 'square', 0.04); hiss(0.08, 0.05, 900); } // (K10-I)
          else if (e.k === 'escape') { call(e.side, 'ESCAPED', '#a0e8ff'); tone(700, 0.1, 'triangle', 0.04, { slide: 300 }); puff(e.x, e.y, 8, ['#a0e8ff', '#ffffff'], 45, 0.3); }
          else if (e.k === 'heave') hiss(0.25, 0.05, 700);
          else if (e.k === 'wallkick') { call(e.side, 'WALL KICK', '#a0e8ff'); tone(160, 0.1, 'square', 0.04, { slide: 200 }); puff(e.x, e.y, 10, ['#e8d0c0', '#7a4a52'], 40, 0.35); }
          else if (e.k === 'dodge') { call(e.side, 'DODGED', '#a0e8ff'); tone(900, 0.07, 'triangle', 0.035, { slide: 500 }); } // (K9-J)
          else if (e.k === 'block') { if (e.perfect) { call(e.side, 'PERFECT BLOCK', '#a0e8ff'); tone(3000, 0.12, 'triangle', 0.04); puff(e.x, e.y, 12, ['#a0e8ff', '#ffffff'], 60, 0.35); } puff(e.x, e.y, 14, ['#c8e0ff', '#ffffff', '#7ab8ff'], 60, 0.3); sparks.push({ x: e.x, y: e.y, t: 0, big: false }); if (!e.perfect) word(e, 'BLOCK', '#c8e0ff'); bump(0.1); tone(1800, 0.05, 'square', 0.04); tone(2400, 0.04, 'square', 0.03, { delay: 0.02 }); } // (K10-Q) a guard that held is plain to see
          else if (e.k === 'gbreak') { call(e.side ? 0 : 1, 'GUARD BROKEN', '#7ab8ff'); tone(240, 0.3, 'sawtooth', 0.05, { slide: -170 }); hiss(0.25, 0.09, 1800); puff(e.x, e.y, 24, ['#7ab8ff', '#ffffff', '#c8e0ff'], 85, 0.5); bump(0.5); sparks.push({ x: e.x, y: e.y, t: 0, big: true }); if (!e.side && !said.broke) { said.broke = true; ctx.say('Your guard broke! Blocking uses the blue bar. Let it fill up, or block at the last moment.'); } } // (K10-R)
          else if (e.k === 'safe') { word(e, SAFE[e.why], '#a0e8ff'); hiss(0.07, 0.03, 2000); } // (K10-Q) it touched, but they cannot be hurt just now: say why
          else if (e.k === 'clash') { puff(e.x, e.y, 14, ['#ffffff', '#ffc030'], 60, 0.4); tone(2000, 0.08, 'square', 0.03); }
          else if (e.k === 'smoke') puff(e.x, MB.FLOOR - 20, low() ? 10 : 24, ['#5a4a5a', '#3a2a3a', '#8a7a8a'], 30, 0.7, 10);
          else if (e.k === 'jump') { tone(300, 0.05, 'sine', 0.02, { slide: 200 }); const F = e.side ? M.e : M.p; puff(F.x, MB.FLOOR - 1, 5, ['#7a5a62', '#4a3038'], 28, 0.28, 5); } // (K10-R) dust at the jump
          else if (e.k === 'thud') { tone(60, 0.14, 'square', 0.045); puff(e.x, e.y, 10, ['#7a4a52', '#3a1020', '#e8d0c0'], 35, 0.35); bump(0.2); } // (K9-F) a body hits the floor
          else if (e.k === 'roll' || e.k === 'flip') { hiss(0.14, 0.04, 900); const F = e.side ? M.e : M.p; puff(F.x, MB.FLOOR - 1, 6, ['#6a4a52', '#3a2028'], 25, 0.3, 6); } // (K8-Z)
          else if (e.k === 'throw') { tone(120, 0.25, 'square', 0.05, { slide: -60 }); hiss(0.25, 0.08, 500); call(e.side, 'THROW', '#ffd060'); drama = 0.3; focus = { x: e.x, y: e.y }; slowMo(MB.SLOW.slam); drama = 0; } // (K10-G)
          else if (e.k === 'wall') { call(e.side ? 0 : 1, 'WALL SLAM', '#ffb060'); tone(55, 0.22, 'square', 0.06); hiss(0.2, 0.09, 600); puff(e.x, e.y, 16, ['#fff4dc', '#c8a890', '#7a4a52'], 60, 0.45); bump(0.55); sparks.push({ x: e.x, y: e.y, t: 0, big: true }); if (e.dmg) pops.push({ x: e.x, y: e.y - 8, s: '' + Math.round(e.dmg), t: 0, col: e.side ? '#ffc030' : '#ff6a5a' }); drama = 0.35; focus = { x: e.x, y: e.y }; slowMo(MB.SLOW.wall); drama = 0; } // (K10-G) a body flung into the wall
          else if (e.k === 'ko' || e.k === 'time') { banner = { s: e.k === 'ko' ? (e.w < 0 ? 'DOUBLE K.O.' : 'K.O.') : 'TIME!', t: 0, col: e.w === 0 ? '#ffc030' : '#ff6a5a', big: 3 }; gong(); bump(0.6); }
          else if (e.k === 'over') { banner = { s: e.win ? 'VICTORY' : 'DEFEAT', t: 0, col: e.win ? '#ffc030' : '#ff6a5a', big: 3 }; if (e.win) [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.25, 'triangle', 0.05, { delay: i * 0.12 })); else { tone(220, 0.5, 'sawtooth', 0.04); tone(147, 0.7, 'sawtooth', 0.04, { delay: 0.35 }); } }
        }
        M.events.length = 0;
      }
      // (K10-I) SHOW INPUTS: what is pressed now, and the last presses: the direction held and the button
      const DIRS = ['up', 'down', 'left', 'right'], BTNS = [['punch', 'PUNCH', '#ffc030'], ['kick', 'KICK', '#7ac8ff'], ['weapon', 'WEAPON', '#ff7a5a'], ['throw', 'THROW', '#9ae07a'], ['art', 'ART', '#d08aff']];
      function watchInputs() {
        if (!opts().inputs) return;
        const dx = (inp.isDown('right') ? 1 : 0) - (inp.isDown('left') ? 1 : 0), dy = (inp.isDown('down') ? 1 : 0) - (inp.isDown('up') ? 1 : 0), add = (o) => { seen.push(o); if (seen.length > 8) seen.shift(); }, fresh = DIRS.some((k) => inp.wasPressed(k));
        for (const k of DIRS.concat(BTNS.map((x) => x[0]))) lit[k] = inp.isDown(k) ? 1 : inp.wasPressed(k) ? 1 : Math.max(0, (lit[k] || 0) - 0.12); // (a tap stays lit for a moment)
        const hit = BTNS.filter(([k]) => inp.wasPressed(k)), L = seen[seen.length - 1];
        if (hit.length) hit.forEach(([k]) => { if (L && !L.b && fresh && L.dx === dx && L.dy === dy && L.t === t) L.b = k; else add({ dx, dy, b: k, t }); });
        else if (fresh && (dx || dy)) add({ dx, dy, b: null, t });
      }
      function fightStep(dt) {
        watchInputs();
        if (dojo.on && inp.wasPressed('dojo')) { over = 'dojo'; sel = 6; tone(520, 0.05, 'square', 0.03); layout(); return; } // (K10-I) the training menu
        for (const k of BUF) if (inp.wasPressed(k)) q[k] = 8;
        if (['punch', 'kick', 'weapon', 'throw', 'left', 'right'].some((k) => inp.wasPressed(k))) mash = true; // (K10-I) any of these gets you out of a grab
        noBreath();
        if (inp.wasPressed('throw') && !M.p.ranged && M.phase === 'fight' && M.p.st !== 'held' && M.p.st !== 'hold' && Math.abs(M.e.x - M.p.x) > MB.FIGHT.throwR) { call(0, 'GET CLOSER TO GRAB', '#c8a8a8'); if (!said.lock) { said.lock = true; ctx.say('Get close to grab them. To throw from far away, buy Throwing Stars in the Armory, under RANGED.'); } } // (K9-J)
        // (K8-Z) a double tap (in real time, so slow-mo does not change it): toward rolls, away flips back
        for (const k of ['left', 'right']) if (inp.wasPressed(k)) { if (t - (tapAt[k] || -9) <= MB.FIGHT.tap) { q.tap = 8; q.tapK = k; tapAt[k] = -9; } else tapAt[k] = t; }
        if (M.phase === 'over') { events(); endT += dt; if (endT > 1.8) finish(); return; }
        // (K8-S) slow-mo: fewer sim steps come each second. A press waits in q (counted in steps) until a step uses it.
        if (slowT > 0) slowT = slowOn() ? Math.max(0, slowT - dt) : 0;
        slowNow = slowRate(); acc += slowNow * pace(); // (K10-R) GAME SPEED is not slow-mo: no blue light, no bars
        while (acc >= 1 - 1e-9 && M.phase !== 'over') { acc -= 1; simStep(); }
        events();
        for (const F of [M.p, M.e]) { const n = Math.floor(F.x * F.face / (MB.WALK.cycle / 2)); if (n !== stepAt[F.side] && !F.air && F.stepK > 0.5 && M.phase === 'fight' && !low()) puff(F.x - F.face * 5, MB.FLOOR, 2, ['#6a4a52', '#4a3038'], 10, 0.22, 5); stepAt[F.side] = n; } // (K10-G) a little dust at each step
        for (const i of [0, 1]) { const F = i ? M.e : M.p, f = F.hp / F.max; ghost[i] = ghost[i] > f ? Math.max(f, ghost[i] - dt * 0.35) : f; }
        if (!said.ki && M.p.ki >= 100 && !dojo.on) { said.ki = true; ctx.say('Your Ki bar is full: press ' + key('art', 1) + ' for a Shadow Art.'); }
      }
      // (K9-D) where the camera wants to be: closer when the fighters stand near, always both in view, never past the backdrop
      const camAim = () => {
        const a = MB.camAim(M, opts().cam !== false && !calm()); if (!up()) return a; // (sim.js)
        const d = Math.abs(M.e.x - M.p.x), top = Math.min(M.p.y, M.e.y) - MB.CAM.head, z = Math.max(1, Math.min(2.2, VW / (d + 110), ctx.height / (ctx.width / VW) / (VH - top))), w = VW / z; // (K11-W) a narrow picture: closer, always both in view
        return { z, x: Math.max(0, Math.min(VW - w, (M.p.x + M.e.x) / 2 - w / 2)), y: 0 };
      };
      function camStep(dt) { // eased in real time (slow-mo does not slow it); Reduce motion: it does not move at all
        const a = camAim(); let k = calm() ? 1 : Math.min(1, dt * MB.CAM.speed);
        if (slowNow < 1 && focus && slowZ > 0 && opts().cam !== false && !calm()) { // (K10-G) in slow-mo the camera leans in on the blow
          const u = 1 - slowNow, z = Math.min(Math.max(a.z, MB.SLOW.dyn.zMax), a.z * (1 + slowZ * u)), w = VW / z, h = VH / z;
          a.x += (focus.x - w / 2 - a.x) * Math.min(1, u * 1.4); a.y = MB.FLOOR + MB.CAM.floor - h; a.z = z; k = Math.min(1, k * 2.5); }
        cam.z += (a.z - cam.z) * k; const w = VW / cam.z, h = VH / cam.z;
        cam.x = Math.max(0, Math.min(VW - w, cam.x + (a.x - cam.x) * k)); cam.y = Math.max(0, Math.min(VH - h, cam.y + (a.y - cam.y) * k));
      }
      const between = () => slowNow * pace() < 1; // (K10-R) fewer steps than pictures: the pictures glide from step to step
      function simStep() {
        const I = { left: inp.isDown('left'), right: inp.isDown('right'), down: inp.isDown('down'), up: q.up > 0, upH: inp.isDown('up'), punch: q.punch > 0, kick: q.kick > 0, weapon: q.weapon > 0, throw: q.throw > 0, art: q.art > 0, grab: true, /* (K10-G) walking into them and pushing is a grab */ late: true, auto: true, long: true, side: true, block: inp.isDown('block'), /* (K10-R) toward + Punch: the weapon's long attack; down + Kick twice: the Side Kick; the Block key */ mash: mash ? 1 : 0 }; mash = false; // (K10-C) auto: standing still is a guard // (K9-J) late: a direction pressed just after the button still counts
        if (q.tap > 0) { const fwd = (q.tapK === 'right') === (M.e.x >= M.p.x); I.roll = fwd; I.flip = !fwd; }
        const id = M.p.mvId, air = M.p.air, stopped = M.stop > 0;
        snap = between() && !stopped ? [M.p, M.e].map((F) => { const S = MB.flair(F, MB.poseShown(F, M.f / 60, !!M.calm), M.f / 60, !!M.calm); return { x: F.x, y: F.y, p: S.p, hip: S.hip, f: M.f, st: F.st, id: F.mvId, k: F.mvT, face: F.face }; }) : null; // (K10-G) for the in-between pictures of slow-mo (K10-R: and of the slower game speed)
        MB.step(M, testPlayer ? null : I);
        if (!stopped) for (const k of BUF) if (q[k] > 0) q[k]--; // (K8-Z) a press made during hit-stop waits for it to end
        if (!stopped && q.tap > 0) q.tap--; if (M.p.st === 'roll' || M.p.st === 'flip') q.tap = 0;
        if (M.p.mvId !== id) q.punch = q.kick = q.weapon = q.throw = q.art = q.up = 0;
        if (!air && M.p.air) q.up = 0;
      }

      /* ---------- drawing a duel ---------- */
      function look(F) {
        if (!F.side) return Object.assign({ weapon: F.weapon }, REN, { band: P.bandCol(), belt: P.bandCol(), helm: P.helmId() }); // (K8-V) the headband you wear; (K9-O) your helm
        return { head: F.head, eye: F.eye, belt: F.eye, band: F.eye, weapon: F.weapon };
      }
      function drawFighter(F, O) {
        // (K8-T) the pose of this sim frame (M.f, F.mvT), the same one the hits are tested with
        // (K10-G) MB.flair: looks only (a little life on top of the pose). In slow-mo the world moves in whole steps a few times a second, so the
        // picture glides from the step before (snap) to this one (not a fighter in an attack); a hit-stop still shows exactly the pose that was hit.
        const s1 = snap && between() && !(M.stop > 0) && M.phase !== 'over' && acc < 1 ? snap[F.side] : null, sn = s1 && s1.f === M.f - 1 && s1.face === F.face && Math.abs(F.x - s1.x) < 20 ? s1 : null;
        // (K10-R) an attack glides too, or its steps would show: for this one picture the fighter really is part of the way between the two steps, so the pose, the trail and the chain agree
        if (sn && F.st === 'atk' && sn.st === 'atk' && sn.id === F.mvId && F.mvT > sn.k) { const keep = [F.x, F.y, F.mvT]; F.x = sn.x + (F.x - sn.x) * acc; F.y = sn.y + (F.y - sn.y) * acc; F.mvT = sn.k + (F.mvT - sn.k) * acc; paintFighter(F, O, null); [F.x, F.y, F.mvT] = keep; } else paintFighter(F, O, sn);
      }
      const RIM = { bamboo: ['#7a3644', 24], temple: ['#5c4c86', 24], river: ['#4c4088', 26], fire: ['#8c3418', 50] }; // (K10-Y) the light of each place, and how far over the floor its backdrop is dark
      function paintFighter(F, O, sn) {
        let S0 = MB.poseShown(F, M.f / 60, !!M.calm), fx = F.x, fy = F.y; if (!(M.stop > 0)) S0 = MB.flair(F, S0, M.f / 60, !!M.calm);
        if (sn && !S0.yaw && !S0.spin) { S0 = Object.assign({}, S0, { p: MB.wrapMix(sn.p, S0.p, acc), hip: sn.hip + (S0.hip - sn.hip) * acc }); fx = sn.x + (F.x - sn.x) * acc; fy = sn.y + (F.y - sn.y) * acc; }
        const { p, hip, spin, both, yaw, yawA } = S0, o = Object.assign({ face: F.face }, look(F)); // (K9-J) while a hit holds the world still, the pose it landed on stays
        if (F.flash > 0) o.ink = '#fff4dc'; else if (opts().rim) { const L = RIM[MB.actOf(M.def).look]; if (L) { o.rim = L[0]; o.rimY = MB.FLOOR - L[1]; } }
        if (F.kind === 'dummy') { A.ellipse(b, F.x, MB.FLOOR + 1, 13, 1, 'rgba(0,0,0,.5)'); MB.paint.dummy(b, F, { ink: o.ink }); return; } // (K10-I)
        if (spin) o.spin = spin; if (both) o.both = true; if (yaw) { o.yaw = yaw; o.yawA = yawA; } // (K10-I)
        const ch = MB.chainOf(F, O); if (ch) o.chain = ch;
        const ghostly = F.mv && F.mv.smoke && F.mvT < F.mv.start;
        const air = MB.FLOOR - fy, sw = Math.max(5, 14 - air / 6);
        A.ellipse(b, fx, MB.FLOOR + 1, Math.round(sw), 1, 'rgba(0,0,0,.5)');
        const mv = F.mv; // (K9-H) a swing trail: where the blade (or foot, or fist) went over the last frames, fading
        if (F.st === 'atk' && mv && !mv.proj && !mv.kind && F.mvT >= mv.start - 1 && F.mvT < mv.start + mv.act + MB.ANIM.trail) {
          const k1 = Math.min(F.mvT, mv.start + mv.act), pts = [], fade = 1 - Math.max(0, F.mvT - mv.start - mv.act) / MB.ANIM.trail;
          for (let k = Math.max(mv.start - 1, k1 - 5); k <= k1 + 1e-6; k += 0.5) { const S = MB.strikeSegs(M, F, O, k); if (S.length) pts.push([S[0][0], S[0][1], S[S.length - 1][2], S[S.length - 1][3]]); }
          b.fillStyle = mv.weapon || mv.name === 'art' ? '#fff4dc' : '#ffe0a0';
          for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], c = pts[i]; b.globalAlpha = 0.3 * fade * i / pts.length; b.beginPath(); b.moveTo(a[0], a[1]); b.lineTo(a[2], a[3]); b.lineTo(c[2], c[3]); b.lineTo(c[0], c[1]); b.closePath(); b.fill(); }
          if (pts.length > 1 && fade > 0.99) { const a = pts[pts.length - 1], n = Math.max(1, Math.round(Math.hypot(a[2] - a[0], a[3] - a[1]))); b.globalAlpha = 0.55; for (let i = Math.round(n * 0.55); i <= n; i++) A.P(b, a[0] + (a[2] - a[0]) * i / n, a[1] + (a[3] - a[1]) * i / n, '#ffffff'); } // (K10-R) the edge of a swing shines
          b.globalAlpha = 1;
        }
        if (!low() && !M.calm && !o.ink && ((dashing(F) && F.mvT > mv.start - 3 && F.mvT < mv.start + mv.act + 3) || F.st === 'roll' || F.st === 'flip')) for (const i of [2, 1]) { b.globalAlpha = 0.13 * (3 - i); A.ninja(b, Math.round(fx - Math.sign(F.vx || F.face) * i * 7), Math.round(fy + hip), p, o); } // (K10-R) a blur behind a rush, a roll and a flip
        b.globalAlpha = 1; if (ghostly) b.globalAlpha = 0.25;
        const at2 = A.ninja(b, Math.round(fx), Math.round(fy + hip), p, o);
        b.globalAlpha = 1;
        if (F.edge >= M.f && M.phase === 'fight') { const x = Math.round(at2.head[0]), y = Math.round(at2.head[1]) - 15 - (calm() ? 0 : Math.floor(t * 8) % 2); A.poly(b, [[x, y - 3], [x + 3, y], [x, y + 3], [x - 3, y]], '#ffe060'); A.P(b, x, y - 1, '#ffffff'); } // (K9-J) the edge: the next clean blow is a sure critical
      }
      // (K8-T) Dev: the hit lines. Blue: where a fighter can be hit. Red: what its attack hits with on this frame.
      function drawBoxes() {
        for (const [F, O] of [[M.p, M.e], [M.e, M.p]]) {
          // (K9-J) the very pixels the rules test: blue = the body, red = the weapon or limb while it can hit (gold once it has)
          const pen = (c) => ({ fillStyle: '', fillRect(x, y, w, h) { b.fillStyle = c; b.fillRect(x, y, w, h); } });
          if (F.kind === 'dummy') MB.paintBody(pen('rgb(60,130,230)'), M, F); else { // (K10-I)
          const S = MB.poseShown(F, M.f / 60, !!M.calm); MB.paint.ninja(pen('rgb(60,130,230)'), Math.round(F.x), Math.round(F.y + S.hip), S.p, { face: F.face, head: F.head, helm: F.helm, mask: true, yaw: S.yaw, yawA: S.yawA }); } // the pose on the screen, also while a hit holds it
          if (MB.striking(F)) MB.paintStrike(pen(F.hitDone ? 'rgb(255,200,80)' : 'rgb(255,40,40)'), M, F, O, F.touch && F.touch.f === M.f ? F.touch.k : undefined);
        }
        for (const s of M.shots) A.ellipse(b, s.x, s.y, s.mv.w, s.mv.w, 'rgba(255,40,40,.35)');
      }
      function scenery() {
        const act = MB.actOf(M.def);
        b.drawImage(A.stage(act.n), 0, 0); motes(act);
      }
      function motes(act) { // what drifts in the air of an act (the duel and the map)
        if (calm()) return;
        const n = low() ? 8 : 18;
        for (let i = 0; i < n; i++) {
          const k = i * 97.3;
          if (act.look === 'dojo') { if (i > 9) continue; const x = (k * 3.3 + Math.sin(t * 0.3 + i) * 12) % 320, y = 40 + (k * 1.7 + t * 3) % 106; if (Math.sin(t * 0.8 + i * 2) > -0.2) A.P(b, x, y, '#ffe8b0'); } // (K10-I) dust in the light
          else if (act.look === 'fire') { const y = MB.FLOOR - ((t * 22 + k) % 150), x = (k * 3.1 + Math.sin(t + i) * 8) % 320; A.P(b, x, y, i % 3 ? '#ff8a2a' : '#ffd060'); }
          else if (act.look === 'river') { const x = (k * 3.3 + Math.sin(t * 0.7 + i) * 14) % 320, y = 60 + ((k * 1.7) % 80) + Math.sin(t * 1.3 + i) * 5; if (Math.sin(t * 2 + i) > 0) A.P(b, x, y, '#c8ffb0'); }
          else if (act.look === 'temple') { const x = (((k * 3.3 - t * 9 + Math.sin(t + i) * 6) % 330) + 330) % 330 - 5, y = (k * 1.9 + t * 13) % 150; A.R(b, x, y, i % 4 ? 1 : 2, i % 4 ? 1 : 2, '#f4f0ff'); } // (K10-B) snow
          else { const x = (((k * 3.3 - t * 14) % 330) + 330) % 330 - 5, y = (k * 1.9 + t * 18) % 150; A.P(b, x, y, i % 2 ? '#ff9ab8' : '#ff6a98'); }
        }
      }
      function bar(x, y, w, f, g, right) {
        A.R(b, x - 1, y - 1, w + 2, 9, A.INK); A.R(b, x, y, w, 7, '#3a0c16');
        const gw = Math.round(w * g), fw = Math.round(w * f);
        A.R(b, right ? x + w - gw : x, y, gw, 7, '#fff4dc');
        A.R(b, right ? x + w - fw : x, y, fw, 7, f < 0.25 ? '#ff3a2a' : '#e8302a'); A.R(b, right ? x + w - fw : x, y, fw, 2, '#ff9a7a');
      }
      // (K9-N) small squares beside the Ki bar: a rune's mark, then each effect with a bar of the time left
      function fxIcons(F, x, dir) {
        const L = [], X = F.fx || {}, R = MB.RUNES;
        if (F.heat >= MB.SPAM.tired || F.winded > 0) L.push({ col: F.winded > 0 ? '#6a7a9a' : '#c8d4e8', k: F.winded > 0 ? 1 : F.heat / MB.SPAM.max }); // (K10-B) tired
        if (F.rune) L.push({ col: R[F.rune].col, k: Math.min(1, Math.max(0, 1 - ((F.runeT || 0) - M.f) / MB.RUNE.cool)), ring: true });
        if (X.burn > 0) L.push({ col: R.ember.col, k: X.burn / (R.ember.n * R.ember.every) });
        if (X.frost > 0) L.push({ col: R.frost.col, k: X.frost / R.frost.t });
        if (X.weak > 0) L.push({ col: R.venom.col, k: X.weak / R.venom.t });
        L.forEach((o, i) => { const ix = dir > 0 ? x + i * 11 : x - 9 - i * 11, on = !o.ring || o.k >= 1; A.R(b, ix, 23, 9, 9, A.INK); A.R(b, ix + 1, 24, 7, 7, on ? o.col : '#4a2a32'); if (o.ring) A.R(b, ix + 3, 26, 3, 3, on ? '#fff4dc' : o.col); else { A.R(b, ix + 3, 26, 3, 3, A.INK); A.R(b, ix, 33, 9, 2, A.INK); A.R(b, ix, 33, Math.max(1, Math.round(9 * o.k)), 2, o.col); } });
      }
      // (K10-R) the guard, under the health bar: blue, red when it is about to break, white for a moment when a block takes some
      function guardBar(F, x, right) {
        if (!M.guard) return; const w = Math.round(118 * F.gd / MB.GUARD.max), weak = F.gd < MB.GUARD.low; A.R(b, x - 1, 13, 120, 4, A.INK); A.R(b, x, 14, 118, 2, '#141a30');
        A.R(b, right ? x + 118 - w : x, 14, w, 2, F.gdT > MB.GUARD.rest - 5 ? '#ffffff' : weak && Math.floor(t * 6) % 2 ? '#ff8a6a' : '#7ab8ff');
      }
      function kiBar(x, y, w, k, right) {
        A.R(b, x - 1, y - 1, w + 2, 5, A.INK); A.R(b, x, y, w, 3, '#1a0610');
        const fw = Math.round(w * k / 100), full = k >= 100, col = full ? (Math.floor(t * 8) % 2 ? '#fff4c0' : '#ffc030') : '#ff8a2a';
        A.R(b, right ? x + w - fw : x, y, fw, 3, col);
      }
      // (K10-I) the combo meter: clean hits in a row, the harm they did, and how long is left to land the next one
      let mh0 = 0; // (K10-R) HUD ELEMENTS shows the meter with at least this many hits
      function meter(F, right) {
        const N = Math.max(F.cmN, mh0); if (N < 2) return 0; const x = right ? 312 : 8, n = '' + N, w = A.tw(n, 2), col = N >= 8 ? '#ff5a3a' : N >= 5 ? '#ff9a3a' : '#ffc030', a = right ? 'r' : null;
        A.say(b, n, x, 39, col, { s: 2, ol: A.INK, a }); A.say(b, 'HITS', right ? x - w - 4 : x + w + 4, 38, '#fff4dc', { ol: A.INK, a }); A.say(b, Math.round(F.cmD) + ' DMG', right ? x - w - 4 : x + w + 4, 47, '#e8d0c0', { ol: A.INK, a });
        const W2 = 58, k = Math.round(W2 * (F.cmN < 2 ? 0.7 : F.cmT / MB.METER.t)); A.R(b, right ? x - W2 - 1 : x - 1, 56, W2 + 2, 4, A.INK); A.R(b, right ? x - k : x, 57, k, 2, col); return 22;
      }
      // (K10-I) SHOW INPUTS: the four directions and the five buttons (lit while pressed), then the last eight presses, newest on the right
      const ARROW = { '0,-1': ['..#..', '.###.', '#.#.#', '..#..', '..#..'], '1,-1': ['.####', '...##', '..#.#', '.#..#', '#....'] };
      function arrow(x, y, dx, dy, col) { // a 5 x 5 arrow, any of the eight ways
        if (!dx && !dy) { A.R(b, x + 1, y + 2, 3, 1, col); return; }
        const diag = dx && dy, rows = ARROW[diag ? '1,-1' : '0,-1'];
        rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '#') return; const [u, v] = diag ? [dx > 0 ? i : 4 - i, dy < 0 ? j : 4 - j] : dx ? [dx < 0 ? j : 4 - j, i] : [i, dy < 0 ? j : 4 - j]; A.P(b, x + u, y + v, col); }));
      }
      function drawInputs() {
        const y0 = 152, cap = (x, y, w, h, on, col) => { A.R(b, x, y, w, h, A.INK); A.R(b, x + 1, y + 1, w - 2, h - 2, on > 0.05 ? col : '#3a1820'); if (on <= 0.05) A.R(b, x + 1, y + 1, w - 2, 1, '#5a2a34'); };
        A.R(b, 0, y0 - 2, 320, 30, 'rgba(10,3,6,.72)');
        for (const [k, x, y, dx, dy] of [['up', 14, 0, 0, -1], ['left', 3, 12, -1, 0], ['down', 14, 12, 0, 1], ['right', 25, 12, 1, 0]]) { cap(x, y0 + y, 11, 11, lit[k] || 0, '#fff4dc'); arrow(x + 3, y0 + y + 3, dx, dy, (lit[k] || 0) > 0.05 ? '#2a0a08' : '#c8a8a8'); }
        if (M.guard) { const on = inp.isDown('block') ? 1 : 0; cap(3, y0, 11, 11, on, '#7ab8ff'); A.say(b, 'B', 6, y0 + 2, on ? '#2a0a08' : '#7ab8ff', { sh: null }); } // (K10-R) Block
        BTNS.forEach(([k, name, col], i) => { const x = 40 + i * 39, on = lit[k] || 0, ink = on > 0.05 ? '#2a0a08' : '#e8d0c0'; cap(x, y0, 38, 23, on, col); A.say(b, key(k).slice(0, 6), x + 19, y0 + 3, on > 0.05 ? ink : col, { a: 'c', sh: null }); A.say(b, name, x + 19, y0 + 13, ink, { a: 'c', sh: null }); });
        A.R(b, 237, y0, 80, 23, A.INK); seen.forEach((s, i) => { const x = 239 + (8 - seen.length + i) * 10, B = BTNS.find((q) => q[0] === s.b); if (i === seen.length - 1) A.R(b, x - 1, y0 + 1, 9, 21, '#3a1820'); if (s.dx || s.dy || !B) arrow(x + 1, y0 + 4, s.dx, s.dy, '#fff4dc'); if (B) { A.R(b, x, y0 + 11, 7, 9, B[2]); A.say(b, B[1][0], x + 1, y0 + 12, '#2a0a08', { sh: null }); } });
      }
      function drawKeyLine() { // (K10-Y) the keys of a fight in one line: the key bright, its word dim; a line too long loses its last words
        let L = keys.length ? keys : [['THE KEYS', 'ARE SHOWN HERE']], gap = 8; const wide = () => L.reduce((n, [k, s]) => n + A.tw(k + ' ' + s), 0) + gap * (L.length - 1);
        while (wide() > 314 && gap > 4) gap--; while (wide() > 314 && L.length > 1) L = L.slice(0, -1);
        let x = 160 - wide() / 2; for (const [k, s] of L) { A.say(b, k, x, 168, '#e8c8a0', { sh: null }); A.say(b, s, x + A.tw(k + ' ') + 1, 168, '#a06a70', { sh: null }); x += A.tw(k + ' ' + s) + gap; }
      }
      function drawDuel() {
        b = wb; // (K9-D) the world first, into its own picture
        scenery();
        for (const s0 of M.shots) { const s = snap && between() && !(M.stop > 0) && acc < 1 ? Object.assign({}, s0, { x: s0.x - s0.vx * (1 - acc) }) : s0; /* (K10-R) what flies glides too */ if (s.mv.kind === 'star') A.star(b, s.x, s.y, t); else if (s.mv.kind === 'kunai') A.kunai(b, s.x, s.y, Math.sign(s.vx)); else if (s.mv.kind === 'ring') A.ring(b, s.x, s.y, t); /* (K9-O) */ else if (s.mv.kind === 'wave') A.wave(b, s.x, s.y, Math.sign(s.vx), t); else if (s.mv.kind === 'quake') A.quake(b, s.x, s.y, Math.sign(s.vx), t); /* (K9-K) */ else A.gust(b, s.x, s.y, Math.sign(s.vx), t); }
        const first = M.p.st === 'atk' ? M.e : M.p, second = first === M.p ? M.e : M.p;
        drawFighter(first, first === M.p ? M.e : M.p); drawFighter(second, second === M.p ? M.e : M.p);
        for (const p of parts) A.R(b, p.x, p.y, 1, 1, p.col);
        for (const s of sparks) { const u = s.t / 0.12, r = (s.big ? 5 : 3) + (s.big ? 9 : 5) * u, x = Math.round(s.x), y = Math.round(s.y); b.globalAlpha = Math.max(0, 1 - u * u); // (K10-G) a white flash where a big blow lands
          for (let i = Math.round(r * 0.35); i <= r; i++) { A.P(b, x + i, y, '#ffffff'); A.P(b, x - i, y, '#ffffff'); A.P(b, x, y + i, '#ffffff'); A.P(b, x, y - i, '#ffffff'); if (i <= r * 0.7) { A.P(b, x + i, y + i, '#fff4dc'); A.P(b, x - i, y - i, '#fff4dc'); A.P(b, x + i, y - i, '#fff4dc'); A.P(b, x - i, y + i, '#fff4dc'); } }
          b.globalAlpha = 1; }
        if (boxes || (dojo.on && dojo.areas)) drawBoxes();
        breathBar(M.p); breathBar(M.e); // (K10-Q)
        for (const p of pops) { b.globalAlpha = Math.max(0, 1 - p.t / 0.8); A.say(b, p.s, p.x, p.y - p.t * 16, p.col, p.big > 1 ? { a: 'c', s: 2, ol: A.INK } : { a: 'c' }); b.globalAlpha = 1; }
        b = screenB; b.clearRect(0, 0, VW, VH); worldOn = true; // (K9-T) the camera's view of the world is copied once, straight to the screen, in render(): squeezing it into
        // the small picture first made 1-pixel blades and limbs flicker as the camera eased. Here only the top bar and the like go over it.
        if (slowNow < 1 && !up()) { // (K8-S) slow-mo: cold moonlight and black bars
          const k = Math.min(1, (1 - slowNow) / 0.6);
          b.fillStyle = 'rgba(150,170,255,' + (0.16 * k).toFixed(3) + ')'; b.fillRect(0, 0, VW, VH);
          const bh = Math.round(16 * k); A.R(b, 0, 0, VW, bh, A.INK); A.R(b, 0, VH - bh, VW, bh, A.INK);
        }
        // (K10-R) each piece of the HUD is drawn where the player put it (HUD ELEMENTS; MB.HUD has the first places)
        const part = (id, draw) => { const o = hudAt(id); if (o.off) return; b.save(); b.translate(o.x, o.y); fade = o.see / 100; b.globalAlpha = fade; draw(); b.restore(); fade = 1; };
        const marks = (w, x, dir, col) => { if (!M.dojo) for (let i = 0; i < 2; i++) { A.disc(b, x + dir * i * 7, 10, 2, A.INK); if (M.wins[w] > i) A.P(b, x + dir * i * 7, 10, col); } }; // rounds won
        if (slowNow >= 1 && !up() && M.dojo && !['you', 'foe', 'clock'].some((id) => hud[id])) A.R(b, 0, 0, 320, 36, 'rgba(20,6,10,.55)');
        part('you', () => {
          bar(8, 6, 118, M.p.hp / M.p.max, ghost[0], false); guardBar(M.p, 8, false);
          A.say(b, 'REN', 8, M.guard ? 18 : 16, '#fff4dc', { ol: A.INK }); kiBar(8, 27, 70, M.p.ki, false); fxIcons(M.p, 82, 1); // (K9-N) what is on each fighter: burning, chilled, sapped (and a rune they carry)
          if (M.p.ki >= 100 && Math.floor(t * 3) % 2) A.say(b, key('art') + ': ART!', 8, 32, '#ffc030', { ol: A.INK });
        });
        part('foe', () => { bar(194, 6, 118, M.e.hp / M.e.max, ghost[1], true); guardBar(M.e, 194, true); A.say(b, M.def.name, 312, M.guard ? 18 : 16, M.def.master ? '#ffc030' : '#fff4dc', { a: 'r', ol: A.INK }); kiBar(242, 27, 70, M.e.ki, true); fxIcons(M.e, 238, -1); });
        part('clock', () => {
          marks(0, 140, -1, '#e8302a'); marks(1, 180, 1, M.e.eye); // (K10-R: clear of the bars)
          if (M.dojo) { const J = M.dojo; A.panel(b, 134, 3, 52, 15); A.say(b, 'DOJO', 160, 7, '#ffc030', { a: 'c', sh: null }); A.say(b, J.last ? (MB.MOVE_NAMES[J.last] || 'SHADOW ART').toUpperCase() + ' ' + Math.round(J.lastD) : 'HIT THE DUMMY', 160, 21, '#fff4dc', { a: 'c' }); if (J.best > 1) A.say(b, 'BEST ' + J.best + ' HITS', 160, 30, '#ffc030', { a: 'c' }); return; } // (K10-I)
          A.disc(b, 160, 11, 10, A.INK); A.disc(b, 160, 11, 8, '#3a1020');
          A.say(b, '' + Math.max(0, Math.ceil(M.clock / 60)), 160, 8, M.clock < 600 ? '#ff6a5a' : '#ffc030', { a: 'c', sh: null });
          A.say(b, trial && trial.surv ? 'SURVIVAL  FIGHT ' + (trial.k + 1) : trial && trial.rival ? 'DUEL FOR ' + trial.rival.coins + ' COINS' : trial ? trial.T.name.toUpperCase() + (trial.T.foes ? ' ' + (trial.k + 1) + '/' + trial.T.foes.length : '') + '  ROUND ' + M.round : 'DUEL ' + M.n + '  ROUND ' + M.round, 160, 24, '#fff4dc', { a: 'c', ol: A.INK });
        });
        // keys, small, on the floor
        part('keys', () => {
          if (M.dojo && over !== 'dojo') A.say(b, key('dojo').toUpperCase() + ': TRAINING MENU', 312, opts().inputs ? 140 : 168, opts().inputs ? '#fff4dc' : '#c8988a', { a: 'r', ol: opts().inputs ? A.INK : null });
          if (opts().inputs) drawInputs();
          else if (M.dojo) A.say(b, MB.WEAPONS[M.p.weapon].name, 8, 168, '#e8c8a0');
          else if (M.n <= 3) drawKeyLine();
          else A.say(b, (MB.WEAPONS[M.p.weapon] || {}).name || '', 8, 168, '#7a4a52', { sh: null });
        });
        // (K10-I) the hit meters, and (K9-E) the call-outs under them, newest on top
        for (const w of [0, 1]) part(w ? 'ehits' : 'hits', () => { const h = meter(w ? M.e : M.p, !!w); calls[w].forEach((c, i) => { if (c.t >= 1.4) return; b.globalAlpha = fade * Math.min(1, (1.4 - c.t) * 3); A.say(b, c.s, w ? 312 : 8, 40 + h + i * 10 - Math.round(Math.max(0, 0.1 - c.t) * 40), c.col, { ol: A.INK, a: w ? 'r' : null }); b.globalAlpha = fade; }); });
        if (banner && banner.t < 1.6 && !up()) {
          const a = Math.min(1, (1.6 - banner.t) * 3), sc = banner.big || 2, y = 64 - Math.round(Math.max(0, 0.15 - banner.t) * 60);
          b.globalAlpha = a; A.say(b, banner.s, 160, y, banner.col, { a: 'c', s: sc, ol: A.INK }); b.globalAlpha = 1;
        }
      }

      /* ---------- the title, the Armory and the settings ---------- */
      const wrap = (str, n) => { const out = []; let line = ''; for (const w of String(str).toUpperCase().split(' ')) { if (line && (line + ' ' + w).length > n) { out.push(line); line = w; } else line = line ? line + ' ' + w : w; } if (line) out.push(line); return out; };
      const hot = (i) => { const o = mouseOn ? at() : -1; return o >= 0 ? o === i : !mouseOn && i === sel; };
      function drawBtn(o, i) {
        const h = hot(i);
        if (o.main) { A.R(b, o.x - 1, o.y - 1, o.w + 2, o.h + 2, A.INK); A.R(b, o.x, o.y, o.w, o.h, h ? '#ffd890' : '#ffc030'); A.R(b, o.x, o.y + o.h - 2, o.w, 2, '#c87a10'); A.say(b, o.label, o.x + o.w / 2, o.y + 4, '#2a0a08', { a: 'c', sh: null }); return; }
        if (o.tab) { A.R(b, o.x, o.y, o.w, o.h, A.INK); A.R(b, o.x + 1, o.y + 1, o.w - 2, o.h - 1, o.on ? '#5a1a24' : h ? '#3a1020' : '#200810'); if (o.on) A.R(b, o.x + 1, o.y + 1, o.w - 2, 1, '#ffc030'); A.say(b, o.label, o.x + o.w / 2, o.y + 2, o.on ? '#ffc030' : '#c8a8a8', { a: 'c', sh: null }); return; } // (K8-V)
        A.panel(b, o.x, o.y, o.w, o.h, h && !o.off);
        if (o.chip) { A.R(b, o.x + 3, o.y + 3, 7, o.h - 6, A.INK); A.R(b, o.x + 4, o.y + 4, 5, o.h - 8, o.chip); }
        if (o.small) { A.say(b, o.label, o.x + o.w / 2, o.y + 3, o.on ? '#ffffff' : o.bad ? '#ff8a6a' : h ? '#ffffff' : '#ffc030', { a: 'c', sh: null }); return; } // (K10-R) a key
        if (o.right != null) { A.say(b, o.label, o.x + (o.chip ? 13 : 4), o.y + Math.floor((o.h - 7) / 2), o.on ? '#ffc030' : '#fff4dc'); A.say(b, o.right, o.x + o.w - 4, o.y + Math.floor((o.h - 7) / 2), o.sure ? '#ffffff' : o.poor ? '#a85a5a' : o.on ? '#ffc030' : '#e8d0c0', { a: 'r' }); return; }
        A.say(b, o.label, o.x + o.w / 2, o.y + Math.floor((o.h - 7) / 2), o.off ? '#6a4a52' : h ? '#ffffff' : '#e8d0c0', { a: 'c' });
      }
      function drawMenu() {
        if (up()) b.clearRect(0, 0, VW, VH); else b.drawImage(A.title(), 0, 0);
        // two ninjas face off on the roof
        const g = A.poseOf({ st: 'idle' }, t, calm()).p;
        A.ninja(b, 52, 104, g, Object.assign({ face: 1, weapon: P.data().weapon }, REN, { band: P.bandCol(), belt: P.bandCol(), helm: P.helmId() }));
        A.ninja(b, 268, 104, g, { face: -1, head: 'shogun', eye: '#ffc030', weapon: 'katana' });
        A.big(b, 'MOONBLADE', 160, 12, 3, ['#fff4d0', '#ffe0a0', '#ffc060', '#ff9a40', '#f06a2a', '#d0402a', '#a82020']);
        A.say(b, 'WAY OF THE SHADOW', 160, 38, '#fff0d8', { a: 'c' });
        const D = MB.FIGHTS[duel - 1], act = MB.ACTS[D.act - 1], won = P.won(duel), open = P.open(duel);
        A.R(b, 78, 54, 164, 58, 'rgba(10,4,8,.82)'); A.R(b, 78, 54, 164, 1, '#a83a3a');
        A.say(b, 'DUEL ' + duel + '/' + MB.FIGHTS.length + ' - ' + act.name.toUpperCase(), 160, 58, '#e8d0c0', { a: 'c', sh: null });
        A.say(b, open ? D.name : '???', 160, 69, D.master ? '#ffc030' : '#ffffff', { a: 'c' });
        if (D.master) A.say(b, open ? 'MASKED MASTER' : '', 160, 79, '#ff8a2a', { a: 'c', sh: null });
        wrap(open ? D.about : 'Win duel ' + (duel - 1) + ' first.', 25).slice(0, 2).forEach((s, k) => A.say(b, s, 160, (D.master ? 88 : 81) + k * 8, open ? '#c8a8a8' : '#ff8a7a', { a: 'c', sh: null }));
        if (won) A.say(b, 'WON  BEST ' + P.data().won[duel].best, 160, 104, '#ffc030', { a: 'c', sh: null });
        else if (open && P.level() < D.lv) A.say(b, 'SUGGESTED LV ' + D.lv, 160, 104, '#ff8a2a', { a: 'c', sh: null }); // (K9-A)
        btns.forEach((o, i) => drawBtn(o, i));
        const d = P.data();
        A.say(b, 'COINS ' + d.coins, 4, 4, '#ffc030');
        { const L = MB.levelOf(d.xp), a = MB.LV_XP[L - 1], z = MB.LV_XP[L]; A.say(b, 'LV ' + L, 4, 14, '#7ae07a'); A.R(b, 36, 16, 40, 3, A.INK); A.R(b, 36, 16, z ? Math.round(40 * (d.xp - a) / (z - a)) : 40, 3, '#7ae07a'); } // (K9-A)
        A.say(b, P.cleared() + '/' + MB.FIGHTS.length + ' WON', 316, 4, '#fff4dc', { a: 'r' });
        A.say(b, 'WEAPON: ' + MB.WEAPONS[d.weapon].name + '   ARMOUR ' + d.armor, 160, 156, '#e8d0c0', { a: 'c' });
        A.say(b, 'ARROWS / WASD AND ENTER, OR THE MOUSE', 160, 168, '#7a4a52', { a: 'c', sh: null });
      }
      // (K8-V) the preview: Ren tries the weapon's moves on his own (K9-J: the special too: ff, toward then the button twice; df: down-toward), one after another, with the name of each
      const DEMO_ALL = ['n', 'f', 'ff', 'b', 'u', 'd', 'df'], DEMO_IN = { n: {}, f: { right: true }, ff: { right: true }, b: { left: true }, u: { upH: true }, d: { down: true }, df: { down: true, right: true } };
      function demoStep(id) {
        if (!demo || demo.id !== id) { const M2 = MB.makeMatch({ n: 1, weapon: id, seed: 7 }); M2.phase = 'fight'; M2.p.x = 60; M2.e.x = 300; demo = { id, M: M2, k: 0, t: 0, name: '' }; }
        const D = demo, M2 = D.M, F = M2.p, DEMO = opts().combo ? DEMO_ALL : DEMO_ALL.filter((q) => q !== 'ff') /* (K10-I) */, dir = D.dirNow && D.t ? D.dirNow : (D.dirNow = DEMO[D.k % DEMO.length]), I = Object.assign({}, MB.NONE);
        D.t++;
        if (D.t === 1) { Object.assign(I, DEMO_IN[dir], { weapon: true }); D.name = MB.MOVE_NAMES[MB.moveFor(F, 'weapon', dir === 'ff' ? 'f' : dir)]; D.dir = dir === 'ff' ? 'f' : dir; }
        if (dir === 'ff' && D.t === 8) { I.weapon = true; D.name = MB.MOVE_NAMES[MB.WEAPONS[id].special]; D.dir = 'ff'; }
        M2.e.x = 300; M2.clock = MB.FIGHT.round; MB.step(M2, I, MB.NONE); M2.events.length = 0; M2.e.hp = M2.e.max;
        if (D.t > 60 && F.st === 'idle' && !F.air) { D.t = 0; D.k++; F.x = 60; F.vx = 0; }
      }
      const DIR_WORD = { n: '', f: 'FWD+ ', ff: 'FWDx2 ', b: 'BACK+ ', u: 'UP+ ', d: 'DOWN+ ', df: 'DN-FWD ' };
      function stage(x, y, w, h) { A.R(b, x, y, w, h, '#3a1020'); A.R(b, x, y + h - 6, w, 6, '#1e0a12'); A.R(b, x, y + h - 6, w, 1, '#5a2030'); }
      const pips = (x, y, u, n) => { for (let i = 0; i < n; i++) { A.R(b, x + i * 11, y, 10, 6, A.INK); A.R(b, x + 1 + i * 11, y + 1, 8, 4, i < u ? '#ffc030' : '#3a1820'); } }; // (K10-R) steps bought, of how many
      function statBar(label, x, y, v, mine, n) { // (K10-R) n: the number itself, at the end of a shorter bar
        const w = n == null ? 68 : 42; if (n != null) A.say(b, n, x + 111, y, '#ffffff', { a: 'r', sh: null });
        A.say(b, label, x, y, '#c8a8a8', { sh: null });
        A.R(b, x + 40, y + 1, w + 2, 5, A.INK); A.R(b, x + 41, y + 2, Math.round(w * Math.min(1, v)), 3, v > mine + 0.01 ? '#7ae07a' : v < mine - 0.01 ? '#ff8a6a' : '#ffc030');
        A.R(b, x + 41 + Math.round(w * Math.min(1, mine)), y, 1, 7, '#ffffff'); // (what you hold now)
      }
      const statsOf = (id) => { const W = MB.WEAPONS[id], all = MB.WEAPON_IDS.map((k) => MB.WEAPONS[k]), fast = Math.min(...all.map((x) => x.start + x.act + x.rec)), far = Math.max(...MB.WEAPON_IDS.map((k) => MB.moveReach({ weapon: k }, 'slash'))); const dmg = W.dmg * (1 + ((MB.FORGE[(P.data().up[id] || 0) - 1] || {}).dmg || 0)), reach = MB.moveReach({ weapon: id }, 'slash'); return [dmg / 18 /* (K10-R: room for five forge steps) */, reach / far, fast / (W.start + W.act + W.rec), dmg, Math.round(reach)]; };
      function drawArmory() {
        A.R(b, 0, 0, VW, VH, 'rgba(8,2,6,.82)'); A.panel(b, 14, 14, 292, 152);
        A.say(b, 'ARMORY', 22, 19, '#ffc030'); A.say(b, 'COINS ' + P.data().coins, 298, 19, '#ffc030', { a: 'r' });
        btns.forEach((o, i) => drawBtn(o, i));
        const o = at(), i = o >= 0 ? o : sel, hov = btns[i] || {}, d = P.data();
        const q = hov.upg || hov.weapon || hov.armor != null || hov.band || hov.helm != null || hov.throwId ? hov : hov.forge || hov.rune ? Object.assign({ weapon: d.weapon }, hov) : btns.find((x) => x.on && !x.tab && !x.rune) || btns.find((x) => x.throwId) || (shop === 'weapons' ? { weapon: d.weapon } : {});
        A.R(b, 180, 44, 118, 116, '#14060c');
        const num = (v) => String(Math.round(v * 10) / 10);
        if (q.upg) { // (K10-R) what an upgrade does, in numbers, with a square for each step
          const k = q.upg, G = MB.GEAR[k] || MB.GEAR.throw, u = d.gear[k] || 0, n = G.steps.length, more = u < n, lines = [];
          const val = (label, f, unit) => lines.push([label, num(f(u)) + unit + (more ? ' > ' + num(f(u + 1)) + unit : ''), f(u) / f(n), more ? f(u + 1) / f(n) : 0]);
          if (k === 'armor') val('HEALTH', (i) => 100 + MB.ARMOR[d.armor].hp + i * G.hp, ''); else if (k === 'helm' && d.helm) { val('HEALTH', (i) => MB.HELMS[d.helm].hp + i * G.hp, ''); val('GUARD', (i) => Math.min(1, MB.HELMS[d.helm].guard + i * G.guard) * 100, '%'); } else if (MB.RANGED[k]) val('DAMAGE', (i) => MB.RANGED[k].proj.dmg * (1 + i * G.dmg), '');
          A.say(b, k === 'armor' ? MB.ARMOR[d.armor].name : k === 'helm' ? MB.HELMS[d.helm].name : MB.RANGED[k] ? MB.RANGED[k].name : 'Nothing to throw', 184, 48, '#ffffff'); A.say(b, 'UPGRADE +' + u + ' OF ' + n, 184, 60, '#ffc030', { sh: null }); pips(184, 70, u, n);
          lines.forEach(([label, words, now, next], i) => { const y = 86 + i * 23; A.say(b, label, 184, y, '#c8a8a8', { sh: null }); A.say(b, words, 295, y, '#7ae07a', { a: 'r', sh: null }); A.R(b, 184, y + 10, 111, 6, A.INK); A.R(b, 185, y + 11, Math.round(109 * next), 4, '#3a7a3a'); A.R(b, 185, y + 11, Math.round(109 * now), 4, '#ffc030'); });
          wrap(!lines.length ? 'Buy one first. Then you can make it better here.' : k === 'armor' || k === 'helm' ? 'Kept when you buy the next piece.' : 'Each thing you throw has its own upgrades.', 18).slice(0, 3).forEach((w, i) => A.say(b, w, 184, 133 + i * 9, '#a88a90', { sh: null }));
        } else if (shop === 'weapons' && q.rune) { // (K9-N)
          const R = MB.RUNES[MB.WEAPONS[q.rune].rune];
          A.say(b, R.name, 184, 48, R.col);
          A.say(b, 'FOR THE ' + MB.WEAPONS[q.rune].name.toUpperCase(), 184, 58, '#e8d0c0', { sh: null });
          wrap(R.about, 18).forEach((s, k) => A.say(b, s, 184, 70 + k * 9, '#c8a8a8', { sh: null }));
          wrap('Wakes on ' + Math.round(R.chance * 100) + '% of clean weapon hits, then rests.', 18).forEach((s, k) => A.say(b, s, 184, 106 + k * 9, '#ffc030', { sh: null }));
          wrap('Some masters have one too.', 18).forEach((s, k) => A.say(b, s, 184, 140 + k * 9, '#7a4a52', { sh: null }));
        } else if (shop === 'weapons' && q.weapon) {
          const Wp = MB.WEAPONS[q.weapon], F = demo && demo.id === q.weapon ? demo.M.p : null;
          stage(182, 46, 114, 66);
          if (F) {
            const { p, hip, spin, both, yaw, yawA } = MB.poseOf(F, demo.M.f / 60, false), o2 = { yaw, yawA, face: 1, head: 'ren', band: P.bandCol(), belt: P.bandCol(), eye: '#ffffff', weapon: q.weapon, helm: P.helmId() };
            if (spin) o2.spin = spin; if (both) o2.both = true; const ch = MB.chainOf(F, demo.M.e); if (ch) o2.chain = ch;
            b.save(); b.beginPath(); b.rect(182, 46, 114, 66); b.clip();
            A.ninja(b, Math.round(F.x + 166), Math.round(F.y + hip - 44), p, o2); b.restore();
            if (!q.forge) A.say(b, DIR_WORD[demo.dir || 'n'] + (demo.name || ''), 184, 115, '#ffffff');
          }
          const v = statsOf(q.weapon), m = statsOf(d.weapon);
          if (q.forge) { const u = d.up[d.weapon] || 0, S = MB.FORGE[u]; A.say(b, 'FORGE +' + u + (S ? ' > +' + (u + 1) : ''), 184, 115, '#ffc030'); }
          statBar('DAMAGE', 184, 124, v[0], m[0], num(v[3])); statBar('REACH', 184, 132, v[1], m[1], v[4]); statBar('SPEED', 184, 140, v[2], m[2], Math.round(v[2] * 100) + '%'); // (K10-R) with numbers
          if (q.forge) { const u = d.up[d.weapon] || 0, hit = (i) => Wp.dmg * (1 + ((MB.FORGE[i - 1] || {}).dmg || 0)); pips(184, 150, u, MB.FORGE.length); if (MB.FORGE[u]) A.say(b, num(hit(u)) + '>' + num(hit(u + 1)), 295, 149, '#7ae07a', { a: 'r', sh: null }); } // (K10-R)
          else ['ART: ' + Wp.artName.split(':')[0]].forEach((s, k) => A.say(b, s, 184, 149 + k * 8, '#ff8a2a', { sh: null }));
        } else if (shop === 'armour' && q.armor != null) {
          const T = MB.ARMOR[q.armor];
          A.say(b, T.name, 184, 48, '#ffffff');
          const more = (d.gear.armor || 0) * MB.GEAR.armor.hp; A.say(b, 'HEALTH ' + (100 + T.hp + more), 184, 60, '#ffc030'); // (K10-R) with its upgrades
          if (q.armor > d.armor) A.say(b, 'NOW ' + (100 + MB.ARMOR[d.armor].hp + more) + '  +' + (T.hp - MB.ARMOR[d.armor].hp), 184, 70, '#7ae07a', { sh: null });
          wrap('Armour gives you more health in every duel. Each piece is better than the one before, so buy them in order.', 18).forEach((s, k) => A.say(b, s, 184, 84 + k * 9, '#c8a8a8', { sh: null }));
        } else if (shop === 'helms' && q.helm != null) { // (K9-O)
          const T = MB.HELMS[q.helm];
          stage(182, 46, 114, 66);
          A.ninja(b, 239, 81, MB.poseOf({ st: 'idle' }, t, calm()).p, { face: 1, head: 'ren', band: P.bandCol(), belt: P.bandCol(), eye: '#ffffff', weapon: d.weapon, helm: T.id });
          A.say(b, T.name, 184, 116, '#ffffff');
          A.say(b, 'HP +' + T.hp + '  HEAD ' + Math.round(T.guard * 100) + '%', 184, 126, '#ffc030', { sh: null });
          wrap('Stops that much of the extra hurt of a head strike.', 19).forEach((s, k) => A.say(b, s, 184, 137 + k * 8, '#c8a8a8', { sh: null }));
        } else if (shop === 'throw' && q.throwId) { // (K9-O)
          const T = MB.RANGED[q.throwId], pj = T.proj, all = MB.RANGED_IDS.map((k) => MB.RANGED[k]), mine = MB.RANGED[d.ranged] || { proj: { dmg: 0, v: 0 }, cool: 1e9 }; // (K9-J) none yet
          stage(182, 46, 114, 66);
          const x = 200 + ((t * 60) % 90); if (pj.kind === 'star') A.star(b, x, 76, t); else if (pj.kind === 'kunai') A.kunai(b, x, 82, 1); else A.ring(b, x, 88, t);
          A.say(b, T.name, 184, 115, '#ffffff');
          const mx = (k) => Math.max(...all.map((o) => k(o)));
          const dm = (id2, o) => o.proj.dmg * (1 + (d.gear[id2] || 0) * MB.GEAR.throw.dmg), top = mx((o) => o.proj.dmg) * (1 + MB.GEAR.throw.steps.length * MB.GEAR.throw.dmg); // (K10-R) with its upgrades, and numbers
          statBar('DAMAGE', 184, 124, dm(q.throwId, T) / top, dm(d.ranged, mine) / top, num(dm(q.throwId, T))); statBar('SPEED', 184, 132, pj.v / mx((o) => o.proj.v), mine.proj.v / mx((o) => o.proj.v), num(pj.v)); statBar('RELOAD', 184, 140, 60 / T.cool, 60 / mine.cool, num(T.cool / 60) + 'S');
          wrap(T.about, 19).slice(0, 2).forEach((s, k) => A.say(b, s, 184, 149 + k * 8, '#c8a8a8', { sh: null }));
        } else if (shop === 'style' && q.band) {
          const B = MB.BANDS.find((x) => x.id === q.band);
          stage(182, 46, 114, 66);
          A.ninja(b, 239, 81, MB.poseOf({ st: 'idle' }, t, calm()).p, { face: 1, head: 'ren', band: B.col, belt: B.col, eye: '#ffffff', weapon: d.weapon, helm: P.helmId() });
          A.say(b, B.name, 184, 116, '#ffffff');
          wrap('Only for looks. It changes nothing in a duel.', 18).forEach((s, k) => A.say(b, s, 184, 128 + k * 9, '#c8a8a8', { sh: null }));
        }
        if (msgT > 0 && !up()) A.say(b, msg, 160, 19, '#ffffff', { a: 'c' });
      }
      function drawPerks() { // (K9-P)
        A.R(b, 0, 0, VW, VH, 'rgba(8,2,6,.82)'); A.panel(b, 14, 14, 292, 152);
        A.say(b, 'PERKS', 22, 19, '#ffc030'); A.say(b, 'POINTS ' + Math.max(0, P.points()) + '  LV ' + P.level(), 298, 19, '#ffc030', { a: 'r' });
        MB.PERK_PATHS.forEach((s, path) => { A.say(b, s, 60 + path * 80, 32, path ? '#b090ff' : '#ff8a6a', { a: 'c', sh: null }); for (let i = 0; i < 3; i++) A.R(b, 59 + path * 80, 58 + i * 24, 2, 8, P.data().perks.includes(MB.PERKS.filter((K) => K.path === path)[i].id) ? '#ffc030' : '#3a1020'); });
        btns.forEach((o, i) => drawBtn(o, i));
        const o = at(), hov = btns[o >= 0 ? o : sel] || {}, K = MB.PERKS.find((k) => k.id === hov.perk) || MB.PERKS[0];
        A.R(b, 180, 30, 118, 112, '#14060c');
        A.say(b, K.name, 184, 34, K.path ? '#b090ff' : '#ff8a6a');
        A.say(b, MB.PERK_PATHS[K.path] + ' PATH', 184, 44, '#7a4a52', { sh: null });
        wrap(K.about, 18).forEach((s, k) => A.say(b, s, 184, 58 + k * 9, '#c8a8a8', { sh: null }));
        const have = P.data().perks.includes(K.id);
        A.say(b, have ? 'LEARNED' : P.canLearn(K.id) ? 'LEARN: 1 POINT' : P.points() < 1 ? 'NEEDS A POINT' : 'LEARN THE ONE ABOVE', 184, 128, have ? '#7ae07a' : '#ffc030', { sh: null });
        wrap('One point a level. Forget all is free.', 19).forEach((s, k) => A.say(b, s, 184, 147 + k * 8, '#7a4a52', { sh: null }));
        if (msgT > 0) wrap(msg, 18).slice(0, 2).forEach((s, k) => A.say(b, s, 184, 102 + k * 9, '#ffffff', { sh: null }));
      }
      function drawTrials() { // (K9-B)
        A.R(b, 0, 0, VW, VH, 'rgba(8,2,6,.82)'); A.panel(b, 14, 14, 292, 152);
        A.say(b, 'MODES', 22, 19, '#ffc030'); A.say(b, 'COINS ' + P.data().coins + '  LV ' + P.level(), 298, 19, '#ffc030', { a: 'r' });
        A.R(b, 22, 102, 150, 1, '#3a1020'); // (K9-R) a line between the Trials and the other modes
        btns.forEach((o, i) => drawBtn(o, i));
        const o = at(), hov = btns[o >= 0 ? o : sel] || {}, T = MB.TRIALS.find((x) => x.id === hov.trial) || MB.TRIALS[0];
        A.R(b, 180, 30, 118, 130, '#14060c');
        if (hov.mode) { // (K9-R, K9-S)
          const surv = hov.mode === 'surv', d = P.data();
          A.say(b, surv ? 'Survival' : 'Duels', 184, 34, '#ffffff');
          const words = surv ? 'One round against fighter after fighter, each a little stronger. Your health carries on, with a little back between fights.' : 'Fight a wandering rival for coins. Pick the stake: easy, even or hard. New rivals after each duel.';
          let y = 46; for (const s of wrap(words, 18)) { A.say(b, s, 184, y, '#c8a8a8', { sh: null }); y += 9; }
          y += 4; A.say(b, surv ? 'EACH WIN: ' + MB.survivalPay(0) + '+ C' : 'WON SO FAR: ' + d.duels.won, 184, y, '#ffc030', { sh: null });
          if (surv) A.say(b, 'BEST RUN: ' + d.surv.best, 184, y + 9, '#ff8a2a', { sh: null });
          if (msgT > 0 && !up()) A.say(b, msg, 160, 19, '#ffffff', { a: 'c' });
          return;
        }
        A.say(b, T.name, 184, 34, '#ffffff');
        const foes = (T.foes || [T.foe]).map((n) => MB.FIGHTS[n - 1].name);
        let y = 46; for (const s of wrap(T.about, 18)) { A.say(b, s, 184, y, '#c8a8a8', { sh: null }); y += 9; }
        y += 4; A.say(b, 'AGAINST', 184, y, '#ff8a2a', { sh: null }); y += 9; for (const s of foes) { A.say(b, s, 184, y, '#e8d0c0', { sh: null }); y += 9; }
        y += 4; A.say(b, P.trialOpen(T) ? (P.trialWon(T) ? 'AGAIN: +' + MB.TRIAL_REPEAT.coins + ' C' : 'FIRST WIN: +' + T.coins + ' C') : 'OPENS AFTER ACT ' + T.act, 184, y, '#ffc030', { sh: null });
        if (msgT > 0 && !up()) A.say(b, msg, 160, 19, '#ffffff', { a: 'c' });
      }
      function drawDuels() { // (K9-S)
        A.R(b, 0, 0, VW, VH, 'rgba(8,2,6,.82)'); A.panel(b, 14, 14, 292, 152);
        A.say(b, 'DUELS', 22, 19, '#ffc030'); A.say(b, 'COINS ' + P.data().coins + '  LV ' + P.level(), 298, 19, '#ffc030', { a: 'r' });
        btns.forEach((o, i) => drawBtn(o, i));
        const o = at(), hov = btns[o >= 0 ? o : sel] || {}, R = P.rivals()[hov.rivalI || 0];
        A.R(b, 180, 30, 118, 130, '#14060c'); stage(182, 32, 114, 60);
        A.ninja(b, 239, 63, MB.poseOf({ st: 'idle' }, t, calm()).p, { face: -1, head: R.head, eye: R.eye, band: R.eye, belt: R.eye, weapon: R.weapon });
        A.say(b, R.name, 184, 96, '#ffffff');
        A.say(b, MB.WEAPONS[R.weapon].name.toUpperCase() + (R.rune ? ' + RUNE' : ''), 184, 106, R.rune ? MB.RUNES[MB.WEAPONS[R.weapon].rune].col : '#e8d0c0', { sh: null });
        A.say(b, 'THROWS ' + MB.RANGED[R.ranged].name.toUpperCase(), 184, 115, '#c8a8a8', { sh: null });
        A.say(b, 'HEALTH ' + R.hp, 184, 125, '#c8a8a8', { sh: null }); statBar('SKILL', 184, 134, R.skill, R.skill);
        A.say(b, 'WIN: ' + R.coins + ' C  ' + Math.round(R.coins / 2) + ' XP', 184, 146, '#ffc030', { sh: null });
        if (msgT > 0 && !up()) A.say(b, msg, 160, 19, '#ffffff', { a: 'c' });
      }
      /* ---------- (K10-B) the campaign map ---------- */
      const shot = document.createElement('canvas'); shot.width = 110; shot.height = 86; const sg = shot.getContext('2d'); sg.imageSmoothingEnabled = false;
      const BUST = Object.assign({}, MB.POSE.guard, { torso: -90, bua: 100, bfa: 95, fua: 80, ffa: 85 }); // arms down: a portrait
      const MINI = ['....##.....', '....##...#.', '...####.#..', '..######...', '..####.....', '.#.###.....', '#..####....', '..##.##....', '.##...##...', '.#.....#...'];
      const DARK = '#2a0a14', NOSH = { sh: null };
      // straight on the screen (960 x 540): the painting, the path, the words on the scrolls and bars
      function drawMapBack(g) {
        const D = MB.FIGHTS[duel - 1], act = MB.ACTS[D.act - 1], d = P.data(), im = mapImg(D.act - 1), open = P.open(duel), won = P.won(duel), say2 = (s, x, y, col, s2, a) => A.say(g, s, x, y, col, { a: a || 'c', s: s2 || 2, sh: null });
        if (im) g.drawImage(im, 0, 0, W, H); else { g.fillStyle = '#14060c'; g.fillRect(0, 0, W, H); }
        const L = MB.FIGHTS.filter((F) => F.act === D.act);
        MB.MAP.path.forEach((p, i) => { const on = P.won(L[i].n); for (const [x, y] of p) { A.R(g, x - 2, y - 3, 4, 6, on ? '#ffd860' : act.dot); A.R(g, x - 3, y - 2, 6, 4, on ? '#ffd860' : act.dot); } });
        // the two scrolls
        const here = P.open(L[0].n); say2('ACT ' + ROMAN[act.n - 1] + (here ? '' : ' - LOCKED'), 157, 77, here ? DARK : '#8a1a24'); say2(act.map || act.name, 157, 98, DARK);
        say2(D.master ? 'BOSS FIGHT' : 'FIGHT ' + ((duel - 1) % 3 + 1), 850, 84, D.master ? '#a01020' : DARK); say2(open ? D.name.length > 15 ? D.name.replace(/^The /, '') : D.name : '???', 850, 106, DARK);
        sg.drawImage(A.stage(D.act), -[165, 105, 150, 105][D.act - 1], -80);
        const pose = MB.poseOf({ st: 'idle' }, t, calm()).p;
        A.ninja(sg, 30, 45, pose, Object.assign({ face: 1, weapon: d.weapon }, REN, { band: P.bandCol(), belt: P.bandCol(), helm: P.helmId() }));
        A.ninja(sg, 80, 45, pose, open ? { face: -1, head: D.head, eye: D.eye, belt: D.eye, band: D.eye, weapon: D.weapon } : { face: -1, head: 'hood', eye: A.INK });
        g.imageSmoothingEnabled = false; g.drawImage(shot, 767, 130, 166, 128);
        say2('REWARD:', 850, 273, DARK); const pay = won ? Math.ceil(D.coins / 2) : D.coins; say2(pay, 850, 306, DARK, 2, 'l'); say2(pay + ' XP', 850, 339, DARK, 2, 'l');
        if (won) say2('WON!', 850, 241, '#ffc030'); else if (open && P.level() < D.lv) say2('TRY LEVEL ' + D.lv, 850, 241, '#ff8a70');
        say2(open ? won ? 'AGAIN' : 'FIGHT' : 'LOCKED', 850, 395, open ? '#ffe8b8' : '#c87a80', 3);
        // the top bar: level and XP, coins, perk points
        const V = MB.levelOf(d.xp), a = MB.LV_XP[V - 1], z = MB.LV_XP[V], f = z ? (d.xp - a) / (z - a) : 1;
        say2(V, 333, 20, '#fff4dc'); A.R(g, 351, 22, Math.round(163 * f), 10, '#e83a50'); A.R(g, 351, 22, Math.round(163 * f), 3, '#ff8a80');
        say2(d.coins, 616, 17, '#ffd080', 3, 'l'); say2(Math.max(0, P.points()), 820, 17, '#c88af0', 3, 'l'); say2('PERKS', 848, 20, '#8a5aa8', 2, 'l');
      }
      // in the 320 x 180 picture over it: the drifting air, the marks and what is picked
      function drawMap() {
        const D = MB.FIGHTS[duel - 1], act = MB.ACTS[D.act - 1], next = P.next(), all = P.cleared() >= MB.FIGHTS.length;
        b.save(); b.beginPath(); b.rect(0, 19, 246, 140); b.clip(); motes(act); b.restore();
        MB.FIGHTS.filter((F) => F.act === D.act).forEach((F, i) => {
          const [x, y] = MB.MAP.nodes[i].map((v) => Math.round(v / Z)), boss = !!F.master, r = boss ? 12 : 8, open = P.open(F.n), won = P.won(F.n), glow = open && !won && F.n === next && !all;
          if (glow) { const k = calm() ? 0.5 : 0.5 + 0.5 * Math.sin(t * 4); for (let q = 5; q >= 1; q--) { b.globalAlpha = (0.14 + 0.16 * k) * (1.1 - q / 6); A.disc(b, x, y, r + 1 + q, '#ffe060'); } b.globalAlpha = 1; } // the next fight glows
          if (boss) for (let q = 0; q < 8; q++) { const an = q * Math.PI / 4 + Math.PI / 8, c = Math.cos(an), s = Math.sin(an), w = 3; A.poly(b, [[x + c * (r + 5), y + s * (r + 5)], [x + c * r - s * w, y + s * r + c * w], [x + c * r + s * w, y + s * r - c * w]], open ? (won ? '#c89030' : '#e8302a') : '#4a2030'); } // a spiked ring: a boss
          A.disc(b, x, y, r + 1, A.INK); A.disc(b, x, y, r, won ? '#ffc030' : glow ? '#fff0a0' : open ? '#ffb070' : '#a85a68'); A.disc(b, x, y, r - 1, A.INK);
          A.inDisc(b, x, y, r - 2, () => {
            A.R(b, x - r, y - r, r * 2 + 1, r * 2 + 1, open ? '#f09040' : '#1a060e'); if (open) A.R(b, x - r, y + 3, r * 2 + 1, r, '#d05a30');
            const o = { face: -1, head: F.head, eye: open ? F.eye : '#6a3040', belt: F.eye, band: F.eye };
            if (boss) A.ninja(b, x + (F.head === 'viper' ? -3 : -1), y + (F.head === 'oni' || F.head === 'shogun' ? 28 : 26), BUST, Object.assign(o, open ? {} : { ink: '#4a2232' }));
            else if (open) MINI.forEach((row, j) => [...row].forEach((c, q) => { if (c === '#') A.P(b, x - 5 + q, y - 5 + j, A.INK); }));
          });
          if (!open) { if (boss) { A.disc(b, x, y + r, 6, A.INK); A.lock(b, x, y + r - 1, '#f08a88'); } else A.lock(b, x, y - 1, '#f08a88'); }
          if (won) A.vstar(b, x + r - 2, y - r + 3); // a victory star
          if (F.n === duel) { const ay = y - r - (boss ? 9 : 6) - (calm() ? 0 : Math.round(Math.abs(Math.sin(t * 3)) * 2)); A.poly(b, [[x - 5, ay - 5], [x + 6, ay - 5], [x + 0.5, ay + 2]], A.INK); A.poly(b, [[x - 3, ay - 4], [x + 4, ay - 4], [x + 0.5, ay]], '#fff4dc'); }
        });
        if (over) return;
        btns.forEach((o, i) => { const h = hot(i);
          if (o.arrow) A.say(b, o.label, o.x + 2, o.y + 2, h ? '#e8302a' : DARK, NOSH);
          if (!h || o.node) return; const c = '#ffe8a0'; A.R(b, o.x, o.y, o.w, 1, c); A.R(b, o.x, o.y + o.h - 1, o.w, 1, c); A.R(b, o.x, o.y, 1, o.h, c); A.R(b, o.x + o.w - 1, o.y, 1, o.h, c); });
        const hn = btns.findIndex((o, i) => o.node && hot(i)); if (hn >= 0) { const o = btns[hn], x = o.x + (o.w >> 1), F = MB.FIGHTS[o.node - 1]; A.say(b, P.open(F.n) ? F.name : 'LOCKED', Math.max(50, Math.min(196, x)), o.y + o.h + 4, '#fff4dc', { a: 'c', ol: A.INK }); }
        if (msgT > 0 && !up()) A.say(b, msg, 123, 148, '#ffffff', { a: 'c', ol: A.INK });
      }
      function drawAch() {
        const L = KP.achievements.defs(ID), got = (a) => KP.achievements.isUnlocked(ID, a.id);
        A.R(b, 0, 0, VW, VH, 'rgba(8,2,6,.82)'); A.panel(b, 14, 14, 292, 152);
        A.say(b, 'ACHIEVEMENTS', 22, 19, '#ffc030'); A.say(b, L.filter(got).length + ' OF ' + L.length, 298, 19, '#ffc030', { a: 'r' });
        L.forEach((a, i) => { const y = 32 + i * 14, on = got(a), hid = a.secret && !on; A.R(b, 22, y, 276, 12, on ? '#4a2410' : '#1a0810'); if (on) A.vstar(b, 30, y + 5); else A.lock(b, 30, y + 6, '#6a3a48'); A.say(b, hid ? 'SECRET' : a.name, 42, y + 3, on ? '#ffc030' : '#a88a90', NOSH); A.say(b, hid ? '???' : a.desc, 296, y + 3, on ? '#e8d0c0' : '#7a5a62', { a: 'r', sh: null }); });
        btns.forEach((o, i) => drawBtn(o, i));
      }
      const MOVE_WAYS = [['n', 'STAND'], ['f', 'TOWARD'], ['b', 'AWAY'], ['u', 'UP'], ['d', 'DOWN'], ['df', 'LOW TOWARD']];
      function drawDojo() { // (K10-I)
        A.R(b, 0, 0, VW, VH, mode === 'fight' ? 'rgba(8,2,6,.6)' : 'rgba(8,2,6,.82)'); A.panel(b, 14, 14, 292, 152);
        A.say(b, 'DOJO', 22, 19, '#ffc030'); A.say(b, 'TRAIN AS LONG AS YOU LIKE', 298, 19, '#e8d0c0', { a: 'r', sh: null });
        btns.forEach((o, i) => drawBtn(o, i));
        const o = at(), hov = (btns[o >= 0 ? o : sel] || {}).dojo, w = dojo.weapon || P.data().weapon; A.R(b, 180, 30, 118, 130, '#14060c');
        if (hov === 'weapon') {
          A.say(b, MB.WEAPONS[w].name, 184, 34, '#ffffff'); A.say(b, 'ANY WEAPON, FREE', 184, 44, '#7ae07a', { sh: null });
          MOVE_WAYS.forEach(([dir, word], i) => { A.say(b, word, 184, 56 + i * 16, '#ff8a2a', { sh: null }); A.say(b, MB.MOVE_NAMES[MB.moveFor({ weapon: w }, 'weapon', dir)], 188, 64 + i * 16, '#e8d0c0', { sh: null }); }); return;
        }
        A.R(b, 182, 32, 114, 60, '#e0aa70'); A.R(b, 182, 32, 114, 8, '#4a2018'); A.R(b, 182, 84, 114, 8, '#4a2018'); A.R(b, 182, 84, 114, 1, '#a05c38'); for (let x = 190; x < 296; x += 14) A.R(b, x, 40, 1, 44, '#c88a56');
        const k = (t * 60) % 110, sw = dojo.dummy === 'swing' ? { st: 'atk', mv: MB.move({ weapon: null }, 'dummyswing'), mvT: k } : { st: 'idle' }, F = Object.assign({ x: 258, y: 85, face: -1, tilt: 0 }, sw.mv && k >= sw.mv.start + sw.mv.act + sw.mv.rec ? { st: 'idle' } : sw);
        A.ninja(b, 212, 60, MB.poseOf({ st: dojo.dummy === 'swing' ? 'block' : 'idle', x: 0, face: 1 }, calm() ? 0 : t, calm()).p, Object.assign({ face: 1, weapon: w }, REN, { band: P.bandCol(), belt: P.bandCol(), helm: P.helmId() })); MB.paint.dummy(b, F, {});
        const J = MB.DOJO.modes.find((m) => m.id === dojo.dummy), words = hov === 'ki' ? 'A full Ki bar all the time, to practise Shadow Arts.' : hov === 'combo' ? 'On: cut a hit short with the next one, second blows, and weapon specials.' : hov === 'inputs' ? 'Shows the keys you press at the bottom of the screen, in every fight.' : hov === 'lines' ? 'Blue is what can be hit. Red is what hits.' : hov === 'go' ? 'No clock, no coins, no losing. Health comes back by itself.' : J.about;
        A.say(b, hov === 'dummy' || !hov ? 'DUMMY ' + J.name : 'TRAINING', 184, 97, '#ffffff'); wrap(words, 18).forEach((s, i) => A.say(b, s, 184, 109 + i * 9, '#c8a8a8', { sh: null }));
      }
      const about = () => { const o = at(), q = btns[o >= 0 ? o : sel] || {}; return msgT > 0 ? msg : q.about || ''; }; // (K10-R) a line about the button pointed at
      function drawSettings() {
        A.R(b, 0, 0, VW, VH, 'rgba(8,2,6,.8)'); A.panel(b, 14, 14, 292, 152);
        A.say(b, 'SETTINGS', 160, 20, '#ffc030', { a: 'c' }); A.say(b, 'GAME', 91, 35, '#ff8a2a', { a: 'c', sh: null }); A.say(b, 'FIGHT', 229, 35, '#ff8a2a', { a: 'c', sh: null });
        btns.forEach((o, i) => drawBtn(o, i));
        A.say(b, about(), 160, 138, '#c8a8a8', { a: 'c', sh: null });
      }
      // (K10-R)
      const KEY_NAMES = { up: 'JUMP / UP', down: 'CROUCH', left: 'LEFT', right: 'RIGHT', pause: 'PAUSE', punch: 'PUNCH', kick: 'KICK', weapon: 'WEAPON', block: 'BLOCK', throw: 'THROW', art: 'ART', dojo: 'DOJO MENU', ok: 'CHOOSE', back: 'GO BACK' };
      function drawKeys() {
        A.R(b, 0, 0, VW, VH, 'rgba(8,2,6,.82)'); A.panel(b, 14, 14, 292, 152);
        A.say(b, 'KEYS', 22, 19, '#ffc030'); A.say(b, 'CLICK ONE, THEN PRESS A KEY', 298, 19, '#e8d0c0', { a: 'r', sh: null });
        btns.forEach((o, i) => { drawBtn(o, i); if (o.key && !o.slot) A.say(b, KEY_NAMES[o.key] || o.key, o.x - 58, o.y + 3, o.bad ? '#ff8a6a' : '#c8a8a8', { sh: null }); });
        A.say(b, about(), 22, 135, '#e8d0c0', { sh: null });
      }
      function drawHud() { // the fight, its HUD, and a frame round each piece
        const keep = [M, mh0, calls]; M = demoF; calls = [[{ s: 'CRITICAL', col: '#ffe060', t: 0.5 }], [{ s: 'HEADSHOT', col: '#ff8a6a', t: 0.5 }]]; mh0 = 5; drawDuel(); [M, mh0, calls] = keep;
        const over2 = drag ? null : pieceAt();
        for (const E of MB.HUD) { const [x, y, w, h] = boxOf(E), on = E.id === piece, c = on ? '#ffe060' : over2 === E ? '#ffffff' : 'rgba(255,244,220,.35)'; if (on) A.R(b, x, y, w, h, 'rgba(255,224,96,.10)'); A.R(b, x, y, w, 1, c); A.R(b, x, y + h - 1, w, 1, c); A.R(b, x, y, 1, h, c); A.R(b, x + w - 1, y, 1, h, c); if (hudAt(E.id).off) A.say(b, 'HIDDEN', x + w / 2, y + (h >> 1) - 3, '#ff8a6a', { a: 'c', ol: A.INK }); }
        btns.forEach((o, i) => drawBtn(o, i));
        const o = at(); A.say(b, (o >= 0 && btns[o].about) || 'Drag a piece, or use the arrow keys.', 160, 94, '#fff4dc', { a: 'c', ol: A.INK });
      }

      let first = again; again = null; if (first) { reopenTrials = reopenMap = false; } // (K10-Y)
      if (reopenTrials) { reopenTrials = false; over = 'trials'; } // (K9-B) Play again after a Trial opens the Trials list
      if (reopenMap) { reopenMap = false; if (!over) home = 'map'; } // (K10-B)
      /* ---------- (K11-W) upright on a phone ----------
         The same 320 x 180 picture (and the painted map under it) is made first. Then its parts are put on the tall screen in rows, each as big as fits. */
      const whole = document.createElement('canvas'); whole.width = W; whole.height = H; const wg = whole.getContext('2d'); wg.imageSmoothingEnabled = false;
      const skyC = document.createElement('canvas'); skyC.width = 6; skyC.height = 1; const skyG = skyC.getContext('2d');
      const P4 = (x, y, w, h, wide, o) => Object.assign({ x, y, w, h, wide }, o); // a piece of the picture and how wide it is drawn
      function rowsNow(onMap) { // the rows from top to bottom; each: [pieces side by side]
        const of = (f, wide, m) => { const o = btns.find(f), e = m || 0; return o ? P4(o.x - e, o.y - e, o.w + e * 2, o.h + e * 2, wide) : null; };
        const is = (l) => (o) => o.label === l;
        if (over === 'set' || over === 'keys' || over === 'ach') { const foot = over === 'set' ? 136 : over === 'keys' ? 131 : 146; return [[P4(16, 16, 288, 14, 468)], [P4(20, 30, 140, foot - 30, 468)], [P4(160, 30, 140, foot - 30, 468)], [P4(16, foot, 288, 147 - foot, 468)], btns.filter((o) => o.y >= 146).map((o) => P4(o.x, o.y, o.w, o.h, 220))].filter((r) => r.length && r[0].h > 0); }
        if (over) { // a list on the left, what it says on the right: one over the other
          const tabs = btns.filter((o) => o.tab), y0 = tabs.length ? Math.max(...tabs.map((o) => o.y + o.h)) : 28, L = [[P4(16, 16, 100, 12, 230), P4(176, 16, 128, 12, 240)]];
          if (tabs.length) { L.push(tabs.slice(0, 3).map((o) => P4(o.x, o.y, o.w, o.h, 154))); L.push(tabs.slice(3).map((o) => P4(o.x, o.y, o.w, o.h, 154))); }
          L.push([P4(19, y0, 157 + (over === 'perks' ? 3 : 0), 164 - y0, 470)]); L.push([P4(179, y0, 122, 164 - y0, 366)]); return L;
        }
        if (onMap) return [[P4(0, 0, 64, 17, 200), P4(250, 0, 70, 17, 220)], [P4(88, 0, 92, 17, 260), P4(184, 0, 54, 17, 152)], [P4(0, 17, 246, 142, 480)], [P4(246, 19, 74, 139, 204)], [P4(0, 160, 106, 20, 234), P4(107, 160, 106, 20, 234)], [P4(214, 160, 106, 20, 234)]];
        return [[P4(0, 2, 110, 18, 220), P4(236, 2, 84, 18, 168)], [P4(62, 10, 196, 37, 474)], [P4(26, 52, 52, 60, 170), P4(242, 52, 52, 60, 170)], [P4(78, 54, 164, 58, 456)], [of(is('CAMPAIGN'), 456, 1)],
          [of(is('DOJO'), 224), of(is('ARMORY'), 224)], [of(is('MODES'), 224), of(is('PERKS'), 224)], [of(is('SETTINGS'), 224)], [P4(60, 154, 200, 11, 440)]];
      }
      function upRender(g, onMap) {
        const TW = ctx.width, TH = ctx.height, B = ctx.bleed || NOBLEED, fight = mode === 'fight' && M, sh = () => (shake > 0 ? Math.round((Math.random() - 0.5) * shake * 7) : 0), sx = sh(), sy = sh();
        const all = (c) => { g.fillStyle = c; g.fillRect(-B.l, -B.t, TW + B.l + B.r, TH + B.t + B.b); };
        const cover = (im, iw, ih, y0) => { const w = TW + B.l + B.r, h = TH + B.t + B.b, k = Math.max(w / iw, h / ih); g.drawImage(im, (iw - w / k) / 2, (y0 || 0) + (ih - h / k) / 2, w / k, h / k, -B.l, -B.t, w, h); };
        g.imageSmoothingEnabled = false; all('#14060c'); pcs = [];
        if (fight) { // the world: the floor near the bottom, the sky (or the roof) drawn on up to the top edge
          const w = VW / cam.z, k = TW / w, y = TH - VH * k; skyG.drawImage(wbuf, cam.x, 0, w, 3, 0, 0, 6, 1);
          g.imageSmoothingEnabled = true; if (y > -B.t) g.drawImage(skyC, 0, 0, 6, 1, 0, -B.t, TW, y + B.t + 2);
          skyG.drawImage(wbuf, cam.x, VH - 2, w, 2, 0, 0, 6, 1); if (B.b > 0) { g.drawImage(skyC, 0, 0, 6, 1, 0, TH - 1, TW, B.b + 2); const q = g.createLinearGradient(0, TH, 0, TH + B.b); q.addColorStop(0, 'rgba(110,30,48,0)'); q.addColorStop(1, 'rgba(110,30,48,.55)'); g.fillStyle = q; g.fillRect(-B.l, TH, TW + B.l + B.r, B.b); }
          g.imageSmoothingEnabled = false; g.drawImage(wbuf, cam.x, 0, w, VH, sx, y + sy, TW, VH * k);
          if (slowNow < 1) all('rgba(150,170,255,' + (0.16 * Math.min(1, (1 - slowNow) / 0.6)).toFixed(3) + ')');
        }
        worldOn = false;
        if (fight && !over) { // the bars side by side, the clock and the round under them, then the hits
          const put = (x, y, w, h, X, Y, k) => g.drawImage(buf, x, y, w, h, X, Y, w * k, h * k);
          put(4, 3, 124, 21, 4, 4, 1.86); put(192, 3, 124, 21, 246, 4, 1.86); put(4, 24, 90, 16, 4, 43, 1.86); put(226, 24, 90, 16, 309, 43, 1.86);
          put(132, 0, 56, 23, 184, 42, 2); put(95, 23, 130, 17, 110, 90, 2); put(4, 38, 135, 80, 4, 128, 1.74); put(181, 38, 135, 80, 241, 128, 1.74);
          if (opts().inputs) put(4, 128, 312, 52, 6, TH - 80, 1.5);
          if (banner && banner.t < 1.6) { let q = (banner.big || 2) + 1; while (q > 2 && A.tw(banner.s, q) > TW - 20) q--; g.globalAlpha = Math.min(1, (1.6 - banner.t) * 3); A.say(g, banner.s, TW / 2, 168 - Math.round(Math.max(0, 0.15 - banner.t) * 90), banner.col, { a: 'c', s: q, ol: A.INK }); g.globalAlpha = 1; }
          return;
        }
        wg.clearRect(0, 0, W, H); if (onMap) { drawMapBack(wg); wg.imageSmoothingEnabled = false; } wg.drawImage(buf, 0, 0, W, H);
        if (over) { if (fight) all('rgba(8,2,6,.6)'); else all('#2a0a14'); }
        else if (onMap) { const im = mapImg(MB.FIGHTS[duel - 1].act - 1); if (im) cover(im, im.width * 0.76, im.height * 0.74, im.height * 0.13); all('rgba(20,4,10,.6)'); }
        else { cover(A.title(), VW, VH); g.fillStyle = 'rgba(58,16,30,.82)'; g.fillRect(-B.l, -B.t, TW + B.l + B.r, B.t + 42); const k = g.createLinearGradient(0, TH * 0.6, 0, TH + B.b); k.addColorStop(0, 'rgba(110,30,48,0)'); k.addColorStop(1, 'rgba(110,30,48,.6)'); g.fillStyle = k; g.fillRect(-B.l, TH * 0.6, TW + B.l + B.r, TH * 0.4 + B.b); }
        const rows = rowsNow(onMap).map((r) => r.filter(Boolean)).filter((r) => r.length), high = rows.map((r) => Math.max(...r.map((c) => c.h * c.wide / c.w))), sum = high.reduce((a, c) => a + c, 0);
        const room = TH - 8, f = Math.min(1, (room - (rows.length - 1) * 4) / sum), gap = Math.min(16, (room - sum * f) / Math.max(1, rows.length - 1)); let Y = 4 + (room - sum * f - gap * (rows.length - 1)) / 2;
        rows.forEach((r, i) => {
          const wide = r.reduce((a, c) => a + c.wide * f, 0), spare = (TW - wide) / (r.length + 1); let X = spare;
          for (const c of r) { const k = c.wide * f / c.w, y = Y + (high[i] * f - c.h * k) / 2; pcs.push({ x: c.x, y: c.y, w: c.w, h: c.h, X, Y: y, k }); g.drawImage(whole, c.x * Z, c.y * Z, c.w * Z, c.h * Z, X, y, c.w * k, c.h * k); X += c.wide * f + spare; }
          Y += high[i] * f + gap;
        });
        if (msgT > 0 && over !== 'armory') { const L = wrap(msg, 34); A.R(g, 10, TH - 14 - L.length * 20, TW - 20, L.length * 20 + 10, 'rgba(10,3,6,.92)'); L.forEach((q, i) => A.say(g, q, TW / 2, TH - 8 - (L.length - i) * 20, '#ffffff', { a: 'c', s: 2 })); }
      }
      layout(); MB.ACTS.forEach((_, i) => mapImg(i)); // (K10-Y) the painted maps are ready before they are opened
      return {
        update(dt) {
          if (first) { const a = first; first = null; startAgain(a); } // (K10-Y) Restart: the same fight from the start
          const down = pointing();
          click = !held && (down || (inp.wasPressed('punch') && KP.input.keysFor('punch', ID).includes('Mouse0'))); held = down; // (K10-R)
          t += dt; shake = Math.max(0, shake - dt * 1.6); msgT = Math.max(0, msgT - dt);
          const wd = dt * (mode === 'fight' && !ended ? slowNow : 1); /* (K8-S) sparks slow down with the world */
          for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.x += p.vx * wd; p.y += p.vy * wd; p.vy += 60 * wd; p.vx *= Math.pow(0.9, wd * 60); p.life -= wd; if (p.life <= 0) parts.splice(i, 1); }
          if (parts.length > 400) parts.splice(0, parts.length - 400);
          for (let i = sparks.length - 1; i >= 0; i--) { sparks[i].t += wd; if (sparks[i].t > 0.12) sparks.splice(i, 1); }
          for (let i = pops.length - 1; i >= 0; i--) { pops[i].t += dt; if (pops[i].t > 0.8) pops.splice(i, 1); }
          if (banner) banner.t += dt;
          for (const L of calls) { for (const c of L) c.t += dt; while (L.length && L[L.length - 1].t >= 1.4) L.pop(); }
          if (over === 'armory') { const o = at(), q = btns[o >= 0 ? o : sel] || {}, eq = P.data().weapon; demoStep(q.weapon || eq); }
          if (over === 'dojo' && mode === 'fight' && inp.wasPressed('dojo')) { over = null; layout(); return; } // (K10-I)
          if (over === 'keys' && listen) return; // (K10-R) the next key is for the box
          if (over === 'hud') { if (inp.wasPressed('back')) closeHud(); else hudStep(dt); return; }
          if (over === 'keys' && inp.wasPressed('back')) { over = 'set'; sel = 11; layout(); return; }
          if (over) { if (inp.wasPressed('back')) { over = over === 'duels' ? 'trials' : null; /* (K10-Y) one menu back, like its button */ sure = ''; sel = 0; layout(); return; } menuKeys(); return; }
          if (mode === 'menu') { if (home === 'map' && inp.wasPressed('back')) { home = 'title'; sel = 0; layout(); return; } layout(); menuKeys(); return; }
          if (mode === 'fight' && !ended) fightStep(dt);
          if (mode === 'fight' && M) camStep(dt);
        },
        render() {
          const g = ctx.g;
          const onMap = mode === 'menu' && home === 'map';
          if (mode === 'menu') { if (onMap) { b.clearRect(0, 0, VW, VH); drawMap(); } else drawMenu(); if (over === 'ach') drawAch(); if (over === 'armory') drawArmory(); if (over === 'set') drawSettings(); if (over === 'keys') drawKeys(); if (over === 'hud') drawHud(); if (over === 'trials') drawTrials(); if (over === 'perks') drawPerks(); if (over === 'duels') drawDuels(); }
          else if (M) drawDuel();
          if (over === 'dojo') drawDojo(); // (K10-I)
          if (up()) { upRender(g, onMap); return; } // (K11-W)
          const sx = shake > 0 ? Math.round((Math.random() - 0.5) * shake * 8) : 0, sy = shake > 0 ? Math.round((Math.random() - 0.5) * shake * 6) : 0;
          g.imageSmoothingEnabled = false; g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
          if (worldOn) { const cw = VW / cam.z, ch = VH / cam.z; g.drawImage(wbuf, cam.x, cam.y, cw, ch, sx, sy, W, H); } // (K9-T) zoomed once, at full size
          if (onMap && over !== 'hud') drawMapBack(g);
          worldOn = false; g.drawImage(buf, sx, sy, W, H);
        },
        tallNow: () => over !== 'hud', // (K11-W: placing the bars is done on the wide picture)
        padSpots: () => (up() ? btns.filter((o) => !o.off).map((o) => { const X = o.x + o.w / 2, Y = o.y + o.h / 2, q = pcs.find((c) => X >= c.x && X <= c.x + c.w && Y >= c.y && Y <= c.y + c.h); return q && { x: q.X + (o.x - q.x) * q.k, y: q.Y + (o.y - q.y) * q.k, w: o.w * q.k, h: o.h * q.k }; }).filter(Boolean) : btns.filter((o) => !o.off)).map((o) => up() ? o : ({ x: o.x * Z, y: o.y * Z, w: o.w * Z, h: o.h * Z })),
        touchCancel(code) { if (drag && (!code || code === '@punch')) { hudMove(drag.id, drag.x, drag.y); drag = null; layout(); } },
        touchIdle: () => [...(M && M.p.ki >= 100 ? [] : ['art']), ...(M && !M.guard ? ['block'] : []), ...(dojo.on ? [] : ['dojo'])],
        touchNames: () => ({ throw: M && M.p.ranged ? 'Throw' : 'Grab' }),
        inMatch: () => mode === 'fight' && !over, // (K10-I: the training menu is a menu)
        back: toMenu,
        dev: () => {
          const live = () => mode === 'fight' && M && M.phase !== 'over';
          return [
            { label: 'Test player on / off', info: 'In a duel: Ren fights by himself (the same fighter the checks use).', fn: () => { testPlayer = !testPlayer; return testPlayer ? 'Test player on.' : 'Test player off.'; } },
            { label: 'Show hit lines on / off', info: 'In a duel: blue = where a fighter can be hit, red = what its attack hits with (K8-T).', fn: () => { boxes = !boxes; return boxes ? 'Hit lines on.' : 'Hit lines off.'; } },
            { label: 'Win this duel now', info: 'In a duel.', fn: () => { if (!live()) return 'Start a duel first.'; M.wins[0] = 1; M.phase = 'fight'; M.e.hp = 0; return 'Winning...'; } },
            { label: 'Full Ki', info: 'In a duel.', fn: () => (live() ? ((M.p.ki = 100), 'Ki full.') : 'Start a duel first.') },
            { label: '+1 level', info: 'XP up to the next level (Dev save only, K9-A).', fn: () => { const d = P.data(), L = MB.levelOf(d.xp); if (L < MB.LV_XP.length) d.xp = MB.LV_XP[L]; ctx.save.set('mb', d); layout(); return 'Level ' + MB.levelOf(d.xp) + '.'; } },
            { label: '+500 coins', info: 'For the Armory (Dev save only).', fn: () => { const d = P.data(); d.coins += 500; ctx.save.set('mb', d); layout(); return d.coins + ' coins.'; } },
            { label: 'Open every duel', info: 'Marks duels 1 to 11 as won (Dev save only).', fn: () => { const d = P.data(); for (let n = 1; n < MB.FIGHTS.length; n++) if (!d.won[n]) d.won[n] = { best: 1 }; ctx.save.set('mb', d); layout(); return 'Duels open.'; } },
          ];
        },
        debug: () => ({ home, mode, M, btns, ended, over, duel, sel, slowNow, slowT, dojo, seen }),
        onPause() {}, onResume() {}, onResize() {},
        destroy() { dead = true; if (mode === 'fight' && trial && trial.surv && !ended && trial.k > 0) P.recordSurvival(trial.k); /* (K10-Y) leaving for the hub keeps the fights already won too */ again = sameFight(); if (again) { const a = again; setTimeout(() => { if (again === a) again = null; }, 0); } /* (Restart opens the game again at once; anything later is a new visit) */ if (listen) KP.input.cancelCapture(); ctx.audio.music.stop(); },
      };
    },
  });
})();
