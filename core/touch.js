/* Phone and tablet controls (K11-E).
   - A finger on the game is the mouse: it points, and (Tap = Click) holds the left button while it is down. With Tap = Aim a
     drag only moves the pointer and a quick tap clicks. Two fingers: pinch = the mouse wheel (zoom), a two-finger tap = a
     right click. The Right-click button makes the next touch a right click (hold it to keep it on).
   - A stick holds the game's move actions (the same ones a controller's left stick holds, KP.PAD.moves).
   - Buttons hold the game's actions through KP.input.hold('@id'), so changed keys never matter. A game's buttons start as its
     controller layout (pad: {}), or a hand-made list below (TUNED); players add, remove, move and resize them in the editor.
   - The ⋯ drawer has every action of the game, plus the editor and full screen.
   Positions are kept per game in settings.touch.layouts: x and y from 0 to 1000 of the safe part of the screen.
   Also: a "turn your phone" note, the screen kept awake, full screen on Android, a buzz on presses. All numbers PROVISIONAL. */
(function (KP) {
  'use strict';
  const h = KP.h;
  const T = KP.touch = {};
  const S = () => KP.settings.data().touch;
  const BASE = 52; // a button's size in px at 100 %

  // Every game, picked by hand (K11-G): the buttons it starts with (first = under the thumb), their names, whether there is
  // a stick, whether a finger clicks or only aims, the Right-click button and what the two wheel buttons say. Anything else
  // the game has is in the ••• menu, and players can change all of it under Pause > Touch controls.
  // (K11-K) Upright: tallButtons = big copies of a game's small in-picture buttons under the picture; tallStick + moves = the
  // stick drives the game's own marker; tallTap = how a finger works upright. (tall: false would still ask to turn the phone.)
  // (K11-I) A button is only here if the game has nothing on screen to tap for it and a finger can't already do it.
  const TUNED = {
    'banner-war': { buttons: ['a:selectAll'], tallButtons: ['a:selectAll', 'a:orderAttack', 'a:orderDefend', 'a:orderRally', 'a:orderRetreat', 'a:clearSel', 'a:upgradeKeep', 'a:speed', 'a:unitMiner', 'a:unit1', 'a:unit2', 'a:unit4', 'a:unit5', 'a:unit6', 'a:unit7', 'a:unit8', 'a:unit9', 'a:unit10', 'a:unit11', 'a:unit12', 'a:unit13'],
      names: { selectAll: 'Army', command: 'Move', orderAttack: 'Attack', orderDefend: 'Defend', orderRally: 'Rally', orderRetreat: 'Retreat', clearSel: 'Clear', upgradeKeep: 'Keep +', speed: 'Speed', unitMiner: 'Miner', unit1: 'Footman', unit2: 'Archer', unit4: 'Mage', unit5: 'Catapult', unit6: 'Knight', unit7: 'Healer', unit8: 'Horse Archer', unit9: 'Berserker', unit10: 'Crossbow', unit11: 'Bomber', unit12: 'Banner', unit13: 'Golem' } }, // (sideways the orders and unit cards are on screen)
    claimfield: { buttons: ['a:sprint', 'a:defendArea', 'a:direct', 'a:selectAll', 'k:Backspace'], tallButtons: ['a:sprint', 'a:defendArea', 'a:direct', 'a:selectAll', 'a:build1', 'a:build2', 'a:build3', 'a:build4', 'a:buildHouse', 'a:buy1', 'a:buy2', 'a:buy3', 'a:buy4', 'a:buy5', 'a:buy6', 'a:buyBuilder', 'a:stance', 'a:clearAll', 'k:Backspace'],
      names: { sprint: 'Sprint', selectAll: 'Army', direct: 'Attack', defendArea: 'Defend', walkMouse: 'Walk to', 'k:Backspace': 'Map', build1: 'Factory', build2: 'Barracks', build3: 'Tower', build4: 'Wall', buildHouse: 'House', buy1: 'Soldier', buy2: 'Archer', buy3: 'Ram', buy4: 'Priest', buy5: 'Scout', buy6: 'Sapper', buyBuilder: 'Builder', stance: 'Stance', clearAll: 'Clear all' } },
    lightline: { tap: 'aim', buttons: ['a:boost', 'a:turnLeft', 'a:turnRight'], rclick: false, names: { turnLeft: 'Turn ◀', turnRight: 'Turn ▶' } },
    tictactoe: { stick: false, buttons: [], rclick: false },
    puttsoccer: { stick: false, buttons: [], names: { cancel: 'Un-aim' } }, // (GO and Clear are on screen)
    brickslide: { stick: false, buttons: [], rclick: false },
    catabolt: { buttons: [], wheel: false, names: { look: 'Look' } }, // (shop, fast and the ammo slots are on screen)
    tidebound: { buttons: ['a:fireL', 'a:fireR', 'a:dash', 'a:board'], tallButtons: ['a:next', 'a:fireL', 'a:fireR', 'a:dash', 'a:board', 'a:pick1', 'a:pick2', 'a:pick3'], rclick: false,
      names: { next: 'Fire both', fireL: 'Fire ◀', fireR: 'Fire ▶', dash: 'Full sail', board: 'Board', pick1: 'Pick 1', pick2: 'Pick 2', pick3: 'Pick 3' } },
    dyeland: { stick: false, buttons: [], wheel: false, tallStick: true, tallRclick: false, moves: ['@curUp', '@curDown', '@curLeft', '@curRight'], tallButtons: ['a:drop', 'a:turnL', 'a:turnR', 'a:info', 'a:card1', 'a:card2', 'a:card3', 'a:card4', 'a:cardPrev', 'a:cardNext'],
      names: { cancel: 'Info', drop: 'Play', turnL: 'Turn ◀', turnR: 'Turn ▶', info: 'Info', card1: 'Card 1', card2: 'Card 2', card3: 'Card 3', card4: 'Card 4', cardPrev: 'Card ◀', cardNext: 'Card ▶' } }, // (sideways: drag on the cloth; upright: the stick moves the marker)
    honeycut: { stick: false, buttons: ['a:again'], rclick: false, wheel: false, names: { again: 'Restart' } }, // (drag on the cake turns the knife)
    kindlewyrm: { stick: false, buttons: ['a:charm'], rclick: false, names: { charm: 'Charm' } },
    creasefall: { stick: false, buttons: ['a:fast', 'a:cancel', 'a:peek'], rclick: false, tallStick: true, tallButtons: ['a:ok', 'a:rally', 'a:cancel', 'a:fast', 'a:pick1', 'a:pick2', 'a:pick3', 'a:pick4', 'a:lineB', 'a:lineM', 'a:lineF', 'a:swap', 'a:skip', 'a:peek', 'a:speed', 'a:view'],
      names: { fast: 'Faster', cancel: 'Take back', peek: 'Peek', ok: 'Choose', rally: 'Rally', pick1: 'Page 1', pick2: 'Page 2', pick3: 'Page 3', pick4: 'Page 4', lineB: 'Back line', lineM: 'Middle', lineF: 'Front line', swap: 'New pages', skip: 'Skip', speed: 'Speed', view: 'View' } },
    underkeep: { stick: false, buttons: ['a:quick'], tallStick: true, tallButtons: ['a:pick', 'a:melt', 'a:buy', 'a:drop', 'a:up1', 'a:up2', 'a:up3', 'a:quick', 'a:lookUp', 'a:lookDown'],
      names: { quick: 'Quick merge', pick: 'Pick up', melt: 'Melt', buy: 'Buy', drop: 'Drop', up1: 'Shelf', up2: 'Grips', up3: 'Barrow', lookUp: 'Look up', lookDown: 'Look down' } },
    sandjar: { stick: false, buttons: [], rclick: false }, // (every boost is on screen)
    boltbrigade: { stick: false, buttons: ['a:again'], rclick: false, names: { again: 'Restart' } },
    bilgeblade: { tap: 'aim', buttons: ['a:heavy', 'a:stab', 'a:roll', 'a:fire', 'a:pick'], rclick: false, names: { fire: 'Fire' } }, // (a tap slashes)
    galaxyships: { buttons: ['a:boost', 'a:front', 'a:auto', 'a:smart'], rclick: false, tallButtons: ['a:boost', 'a:front', 'a:auto', 'a:smart', 'a:st1', 'a:st2', 'a:st3', 'a:st4', 'a:st5', 'a:st6', 'a:st7', 'a:st8', 'a:br1', 'a:br2', 'a:br3', 'a:br4', 'a:stay', 'a:dock', 'a:map', 'a:info'],
      names: { st1: 'Regen', st2: 'Health', st3: 'Ram', st4: 'Shot speed', st5: 'Power', st6: 'Reload', st7: 'Thrust', st8: 'Capacity', br1: 'Ship 1', br2: 'Ship 2', br3: 'Ship 3', br4: 'Ship 4', stay: 'Keep ship', dock: 'Dock', map: 'Map', info: 'Info' } },
    reefkeepers: { stick: false, buttons: [], rclick: false, tallButtons: ['a:cancel', 'a:net', 'a:speed', 'a:next', 'a:c1', 'a:c2', 'a:c3', 'a:c4', 'a:c5', 'a:c6', 'a:prev'],
      names: { cancel: 'Put down', net: 'Net', speed: '2× speed', next: 'Card ▶', prev: 'Card ◀', c1: 'Card 1', c2: 'Card 2', c3: 'Card 3', c4: 'Card 4', c5: 'Card 5', c6: 'Card 6' } },
    moonblade: { buttons: ['a:punch', 'a:kick', 'a:block', 'a:weapon', 'a:throw', 'a:art'], rclick: false, names: { art: 'Shadow Art' } },
    inkknight: { buttons: ['a:jump'], names: { erase: 'Rub out' } }, // (tap a colour at the top to pick ink; Rub out arms the next touch)
  };
  T.TUNED = TUNED;
  // (a phone gets its smaller hub before anything is drawn)
  if (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) { const de = typeof document !== 'undefined' && document.documentElement; if (de && de.classList) de.classList.add('touched'); }

  // Where the pieces start (x, y out of 1000). Buttons fill SLOTS in order, from the thumb's resting place outward.
  const HOME = { stick: [150, 740], pause: [965, 65], more: [895, 65], rclick: [925, 270], zin: [45, 330], zout: [45, 450] }; // (❚❚ and ⋯ sit where the desktop Pause button was)
  const SLOTS = [[900, 800], [775, 860], [920, 610], [790, 680], [665, 800], [930, 440], [800, 500], [660, 630], [545, 860], [540, 690], [790, 330], [660, 460]];

  let tick = 0, layer = null, def = null, gid = null, built = false, seen = false, editing = false, sel = null, drawer = null, panel = null;
  const els = new Map(); // element key -> { key, kind, el, code, label }
  const downAt = new Map(), late = new Set(); // code -> tick it went down; codes let go too soon (released after the game saw them)

  /* ---------- when it is on ---------- */
  const coarse = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  T.wanted = () => { const s = S(); if (!s) return false; const m = s.mode; return m === 'on' || (m === 'auto' && (seen || coarse())); };
  T.active = () => !!def && T.wanted() && !document.body.classList.contains('pad-on');

  /* ---------- pressing things (each press lasts at least one game update) ---------- */
  function press(code) {
    if (!code) return;
    if (code.startsWith('wheel:')) { KP.input.wheel(Number(code.slice(6)) || 0); buzz(); return; }
    late.delete(code);
    KP.input.hold(code, true);
    downAt.set(code, tick);
    buzz();
  }
  function lift(code) {
    if (!code || code.startsWith('wheel:') || !downAt.has(code)) return;
    if (tick < downAt.get(code) + 1) { late.add(code); return; }
    KP.input.hold(code, false); downAt.delete(code);
  }
  function liftAll() { for (const c of [...downAt.keys()]) { KP.input.hold(c, false); } downAt.clear(); late.clear(); }
  function buzz(ms) { if (S().haptics && navigator.vibrate) try { navigator.vibrate(ms || 9); } catch (e) { /* not allowed yet */ } }

  /* ---------- what a game has ---------- */
  const eff = (d) => (KP.PAD && KP.PAD.eff ? KP.PAD.eff(d) : d);
  const actionList = () => KP.input.actionsFor(gid).filter((a) => a.id !== 'pause');
  const actionIds = () => new Set(actionList().map((a) => a.id));
  function moves() { const t = TUNED[gid], m = t && t.moves && isTall() ? t.moves : KP.PAD && KP.PAD.moves ? KP.PAD.moves(def) : ['@up', '@down', '@left', '@right']; const ids = actionIds(); return m.map((c) => (c && ids.has(c.slice(1)) ? c : null)); }
  function hasStick() { const t = TUNED[gid]; if (t && t.tallStick && isTall()) return moves().some(Boolean); if (t && t.stick === false) return false; return moves().some(Boolean); } // (K11-K: upright, some games use the stick for their marker)
  function hasWheel() {
    const d = eff(def), pads = [d.pad || {}].concat((d.padStyles || []).map((s) => s.pad || {}));
    return actionIds().has('zoomIn') || pads.some((p) => Object.values(p).some((v) => [].concat(v).some((x) => String(x).startsWith('wheel:'))));
  }
  const rightAction = () => actionList().find((a) => KP.input.keysFor(a.id, gid).includes('Mouse2'));
  function hasRclick() { if (TUNED[gid] && TUNED[gid].tallRclick === false && isTall()) return false; const t = TUNED[gid]; return !(t && t.rclick === false) && tapMode() === 'click' && !!rightAction(); }
  T.tapMode = tapMode;
  // (in a game's own menus a finger always clicks, and only ❚❚ and ⋯ are on screen)
  let menu = false;
  const fingerMode = () => (menu ? 'click' : tapMode());
  function setMenu(on) {
    if (on === menu) return;
    menu = on;
    if (layer) layer.classList.toggle('t-menu', on);
    if (on && !editing) { liftAll(); stickOff(); setArmed(0); }
    if (!on) resetView(); // (a match always starts at the normal size)
  }
  function tapMode() { return S().tap[gid] || (TUNED[gid] && TUNED[gid].tap) || 'click'; }

  // the buttons a game starts with: its own controller layout, most-used buttons first
  function defaultButtons() {
    const t = TUNED[gid], ids = actionIds();
    if (t && t.buttons) return t.buttons.filter((b) => !b.startsWith('a:') || ids.has(b.slice(2)));
    const map = KP.PAD.map(def, true), mv = new Set(moves().filter(Boolean)), out = [];
    const rc = hasRclick(), righty = (id) => rc && KP.input.keysFor(id, gid).includes('Mouse2'); // (the Right-click button has it already)
    const clicky = (id) => tapMode() === 'click' && KP.input.keysFor(id, gid).includes('Mouse0'); // (scoped: this runs before the game's input is attached)
    for (const b of [7, 5, 0, 2, 3, 6, 4, 1, 10, 11, 12, 13, 14, 15]) {
      for (const c of map[b] || []) {
        let k = null;
        if (c.startsWith('@')) { const id = c.slice(1); if (id !== 'pause' && ids.has(id) && !mv.has(c) && !clicky(id) && !righty(id)) k = 'a:' + id; }
        else if (!c.startsWith('wheel:') && !/^(Enter|Space|Arrow)/.test(c) && KP.KEY_CODE_RE.test(c)) k = 'k:' + c;
        if (k && !out.includes(k)) out.push(k);
      }
    }
    return out.slice(0, 6);
  }
  // (K11-K) upright, a game with small in-picture buttons gets big copies of them under the picture (tallButtons)
  const tallSet = () => { const t = TUNED[gid]; return t && t.tallButtons && isTall() ? t.tallButtons : null; };
  const buttons = () => (tallSet() || S().buttons[gid] || defaultButtons()).filter((b) => !b.startsWith('a:') || actionIds().has(b.slice(2)));
  function labelOf(b) {
    if (b.startsWith('k:')) return KP.input.codeName(b.slice(2));
    const a = actionList().find((x) => x.id === b.slice(2));
    return a ? a.label : b.slice(2);
  }
  const short = (s) => { s = String(s).split(/\s*\(|\s+or\s+|:\s|,\s/)[0]; return s.length > 11 ? s.slice(0, 10) + '…' : s; };
  // a name that fits on a round button: the action's own name if it is short, else one made from its id (turnL -> Turn ◀)
  function pretty(id) {
    const w = String(id).replace(/([a-z])([A-Z0-9])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase()).split(' ');
    const last = w[w.length - 1];
    if (w.length > 1 && /^(L|Left|Prev)$/.test(last)) w[w.length - 1] = '◀'; else if (w.length > 1 && /^(R|Right|Next)$/.test(last)) w[w.length - 1] = '▶';
    return w.join(' ');
  }
  function nameOf(b) {
    const own = TUNED[gid] && TUNED[gid].names && TUNED[gid].names[b.startsWith('a:') ? b.slice(2) : b];
    if (own) return own;
    const n = short(labelOf(b));
    if (b.startsWith('k:')) return n;
    const twin = actionList().some((a) => a.id !== b.slice(2) && short(a.label) === n); // (inkL and inkR are both "Ink")
    return /…$/.test(n) || twin ? pretty(b.slice(2)) : n;
  }
  const codeOf = (b) => (b.startsWith('k:') ? b.slice(2) : '@' + b.slice(2));

  /* ---------- the layout (K11-J: three shapes of screen) ----------
     wide: the picture fills the screen, the controls sit on it (the old way).
     bar:  a sideways phone wider than the game: the black bars at the sides hold ❚❚ •••, the zoom and the buttons.
     tall: an upright phone: the picture sits at the top and every control lives in the space under it.
     Each shape keeps its own saved layout (keys 'bar:' / 'tall:'), so moving a button upright doesn't move it sideways. */
  const HOME_T = { stick: [235, 790], pause: [935, 70], more: [810, 70], zin: [75, 70], zout: [200, 70] };
  const SLOTS_T = [[830, 850], [615, 935], [855, 665], [645, 750], [870, 480], [670, 565], [470, 700], [465, 945], [480, 470]];
  let G = null; // the screen shape, worked out again on every layout
  T.tallOk = (id) => { const t = TUNED[id || gid]; return !(t && t.tall === false); };
  function isTall() { return !!def && T.active() && innerHeight > innerWidth * 1.05 && def.width >= def.height && T.tallOk(); }
  T.isTall = () => isTall(); // (K11-K: a game can ask, to make its own readouts bigger upright)
  function geo() {
    const r = layer.getBoundingClientRect(), cs = getComputedStyle(layer), c = document.getElementById('game-canvas');
    const pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0, pt = parseFloat(cs.paddingTop) || 0, pb = parseFloat(cs.paddingBottom) || 0;
    const base = { left: r.left, top: r.top };
    if (isTall() && c) {
      const y = Math.max(pt, c.offsetTop + c.offsetHeight + 6);
      return Object.assign(base, { mode: 'tall', x: pl, y, w: Math.max(1, r.width - pl - pr), h: Math.max(1, r.height - pb - y) });
    }
    const bar = c ? (r.width - c.offsetWidth) / 2 : 0;
    if (bar >= 56 && c) return Object.assign(base, { mode: 'bar', x: 0, y: pt, w: Math.max(1, r.width), h: Math.max(1, r.height - pt - pb), bar });
    return Object.assign(base, { mode: 'wide', x: pl, y: pt, w: Math.max(1, r.width - pl - pr), h: Math.max(1, r.height - pt - pb) });
  }
  function safe() { return G || (G = geo()); }
  const pre = () => { const m = safe().mode; return m === 'wide' ? '' : m + ':'; };
  function homesNow() {
    const g = safe();
    if (g.mode === 'tall') return { home: HOME_T, slots: SLOTS_T };
    if (g.mode === 'bar') { // (in the bars: px turned into 0..1000 of the whole screen)
      const X = (px) => (px / g.w) * 1000, Y = (px) => (px / g.h) * 1000, bx = X(g.bar / 2), rx = 1000 - bx, x2 = 1000 - X(g.bar + 36);
      return {
        home: { pause: [rx, Y(26)], more: [rx, Y(72)], zin: [bx, Y(26)], zout: [bx, Y(72)], stick: [bx, 1000 - Y(70)] },
        slots: [[rx, 1000 - Y(42)], [rx, 1000 - Y(108)], [rx, 1000 - Y(174)], [rx, 1000 - Y(240)], [x2, 1000 - Y(42)], [x2, 1000 - Y(108)], [x2, 1000 - Y(174)], [x2, 1000 - Y(240)], [bx, 1000 - Y(170)], [bx, 1000 - Y(236)]], // (the bar's own column first; past that, one row in from it)
      };
    }
    return { home: HOME, slots: SLOTS };
  }
  function homeOf(key) {
    const H = homesNow();
    if (H.home[key]) return H.home[key];
    let bl = buttons();
    if (H.home === HOME_T && bl.length > 6) bl = bl.filter((b, j) => j < 4 || !idleNow.has(b.startsWith('a:') ? b.slice(2) : b)); // (upright rows close up over buttons that are faded out)
    const i = key === 'rclick' ? bl.length : bl.indexOf(key.slice(2)); // (Right-click takes the next free spot after the buttons)
    if (key === 'rclick' && H.home === HOME) return HOME.rclick;
    if (i < 0 && key !== 'rclick') return [500, 500, 0, 1]; // (faded out upright: hidden, its row closed up)
    const n = bl.length + (hasRclick() ? 1 : 0), main = 4;
    if (H.home === HOME_T && n > 6 && i >= main) { // (many buttons upright: the first four under the thumb, the rest in rows at the top of the space)
      const j = i - main, rest = n - main, cols = rest > 12 ? 5 : 4, rows = Math.ceil(rest / cols);
      const r = Math.floor(j / cols), c = j % cols, inRow = Math.min(cols, rest - r * cols), step = Math.min(118, (0.6 * 1000 - 150) / Math.max(1, rows));
      return [((c + 0.5 + (cols - inRow) / 2) / cols) * 1000, 165 + r * step, cols];
    }
    return H.slots[i >= 0 ? i % H.slots.length : 0];
  }
  function place(key) { // [x, y, scale, hidden]
    const L = S().layouts[gid] || {}, l = L[pre() + key] || (safe().mode === 'bar' ? L[key] : null); // (bars: a layout made before them still counts)
    if (l) return l;
    const p = homeOf(key);
    return [p[0], p[1], 100, p[3] ? 1 : 0];
  }
  function savePlace(key, v) {
    const all = KP.clone(S().layouts), g = Object.assign({}, all[gid]);
    g[pre() + key] = v.map((n, i) => (i < 2 ? Math.round(KP.clamp(n, 0, 1000)) : n));
    all[gid] = g;
    KP.settings.patch('touch', { layouts: all });
  }
  const flipX = (x) => (S().leftHanded ? 1000 - x : x);

  function sizeOf(it) {
    const p = place(it.key), k = (S().size / 100) * (p[2] / 100) * (safe().mode === 'tall' && it.kind !== 'small' ? 1.2 : 1); // (upright there is room: a bit bigger)
    if (it.kind === 'stick') { const full = Math.round(BASE * 2.1 * k); return it.rest && safe().mode === 'bar' && S().stick === 'float' ? Math.min(full, Math.round(safe().bar - 10)) : full; } // (K11-J bars: it rests small in the bar, and grows where the thumb lands)
    if (it.kind === 'small') return Math.round(BASE * 0.72 * k);
    return Math.round(BASE * k);
  }
  function position(it) {
    const s = safe(), p = place(it.key), lr = layer.getBoundingClientRect(), hm = it.kind === 'btn' && s.mode === 'tall' ? homeOf(it.key) : null;
    const pill = !!(hm && hm[2]) && (p[0] === hm[0] && p[1] === hm[1]); // (K11-K: a grid button upright is a wide pill, so its name fits)
    const sz = pill ? Math.min(Math.round(s.w / hm[2]) - 8, 96) : sizeOf(it), ht = pill ? Math.round(Math.min(48, sizeOf(it) * 0.8)) : sz;
    const x = KP.clamp(s.x + (flipX(p[0]) / 1000) * s.w, sz / 2 + 2, Math.max(sz / 2 + 2, lr.width - sz / 2 - 2)), y = KP.clamp(s.y + (p[1] / 1000) * s.h, sz / 2 + 2, Math.max(sz / 2 + 2, lr.height - sz / 2 - 2)); // (never off the screen)
    it.el.style.width = sz + 'px'; it.el.style.height = ht + 'px';
    it.el.classList.toggle('t-pill', pill);
    it.el.style.left = Math.round(x - sz / 2) + 'px';
    it.el.style.top = Math.round(y - ht / 2) + 'px';
    it.el.style.fontSize = (pill ? 12 : Math.max(9, Math.round(sz * (it.kind === 'small' ? 0.36 : 0.2)))) + 'px';
    it.cx = x; it.cy = y; it.r = sz / 2;
    it.el.classList.toggle('t-hidden', !!p[3]);
    if (it.kind === 'stick') it.knob.style.transform = 'translate(-50%,-50%)';
  }
  let builtTall = null;
  function layoutAll() { if (!layer) return; G = null; const tall = isTall();
    if (built && builtTall !== null && builtTall !== tall && TUNED[gid] && (TUNED[gid].tallButtons || TUNED[gid].tallStick)) { builtTall = tall; build(); return; } /* (turned the phone: this game has another set) */
    if (document.body.classList.contains('t-tall') !== tall) { document.body.classList.toggle('t-tall', tall); window.dispatchEvent(new Event('resize')); return; } layer.classList.toggle('t-tall', tall); padBox(tall); layer.style.setProperty('--t-op', String(S().opacity / 100)); layer.classList.toggle('t-nolabels', !S().labels); for (const it of els.values()) position(it); }

  /* ---------- building the HUD for a game ---------- */
  function add(key, kind, label, code, extra) {
    const el = h('div', { class: 't-el t-' + kind, 'data-key': key, role: 'button', 'aria-label': label });
    if (kind === 'stick') { el.append(extra.knob = h('div', { class: 't-knob' })); }
    else el.append(h('span', { class: 't-lab' }, label));
    const it = Object.assign({ key, kind, el, code, label }, extra || {});
    els.set(key, it);
    layer.append(el);
    el.addEventListener('pointerdown', (e) => onElDown(e, it));
    return it;
  }
  function build() {
    if (!def || !layer) return;
    liftAll(); stickOff();
    layer.replaceChildren(); els.clear();
    if (hasStick()) add('stick', 'stick', 'Move stick', null, { knob: null, rest: true });
    add('pause', 'small', '❚❚', null, { fn: () => { if (KP.host.paused) KP.host.resume(); else KP.host.pause(); } });
    add('more', 'small', '•••', null, { fn: openDrawer });
    if (hasWheel() && !(TUNED[gid] && TUNED[gid].wheel === false)) { const w = TUNED[gid] && TUNED[gid].wheel; if (w) { add('zin', 'btn', w[0], 'wheel:-1'); add('zout', 'btn', w[1], 'wheel:1'); } else { add('zin', 'small', '＋', 'wheel:-1'); add('zout', 'small', '－', 'wheel:1'); } }
    if (hasRclick()) { const ra = rightAction(); add('rclick', 'btn', nameOf('a:' + ra.id), null, { toggle: true }); }
    const bl = buttons(), names = bl.map(nameOf);
    bl.forEach((b, i) => add('b:' + b, 'btn', names.indexOf(names[i]) !== i || names.lastIndexOf(names[i]) !== i ? pretty(b.slice(2)) : names[i], codeOf(b)));
    built = true; idleKey = ''; builtTall = isTall();
    layoutAll();
    show();
  }
  function show() {
    if (!layer) return;
    const on = T.active();
    document.body.classList.toggle('touch-on', on);
    const was = layer.hidden;
    layer.hidden = !on || (!editing && (KP.host.paused || KP.host.ended));
    if (was && !layer.hidden) layoutAll(); // (sizes can only be measured once it shows)
    rotateCheck();
  }

  /* ---------- buttons and the stick ---------- */
  let rArmed = 0; // 0 off, 1 the next touch, 2 kept on
  function setArmed(n) { rArmed = n; const it = els.get('rclick'); if (it) { it.el.classList.toggle('t-on', n > 0); it.el.classList.toggle('t-lock', n === 2); } }

  function onElDown(e, it) {
    e.preventDefault(); e.stopPropagation();
    seen = true;
    if (editing) { editDown(e, it); return; }
    try { it.el.setPointerCapture(e.pointerId); } catch (err) { /* gone already */ }
    if (it.kind === 'stick') { stickDown(e, it); return; }
    it.el.classList.add('t-down');
    if (it.fn) { buzz(); const up = () => { it.el.classList.remove('t-down'); it.el.removeEventListener('pointerup', up); it.el.removeEventListener('pointercancel', up); }; it.el.addEventListener('pointerup', up); it.el.addEventListener('pointercancel', up); it.fn(); return; }
    if (it.toggle) {
      buzz();
      const t0 = performance.now(), hold = setTimeout(() => { setArmed(2); buzz(25); }, 450);
      const up = () => { clearTimeout(hold); it.el.classList.remove('t-down'); it.el.removeEventListener('pointerup', up); it.el.removeEventListener('pointercancel', up); if (performance.now() - t0 < 450) setArmed(rArmed ? 0 : 1); };
      it.el.addEventListener('pointerup', up); it.el.addEventListener('pointercancel', up);
      return;
    }
    press(it.code);
    // (K11-I: a thumb can slide from one button onto the next, like Punch into Kick, without lifting)
    let cur = it;
    const mv = (ev) => {
      const t = document.elementFromPoint(ev.clientX, ev.clientY), el = t && t.closest && t.closest('#touch-layer .t-btn');
      const nx = el && [...els.values()].find((x) => x.el === el);
      if (!nx || nx === cur || !nx.code || nx.toggle || nx.fn) return;
      cur.el.classList.remove('t-down'); lift(cur.code);
      cur = nx; cur.el.classList.add('t-down'); press(cur.code); buzz();
    };
    const up = () => { cur.el.classList.remove('t-down'); lift(cur.code); it.el.removeEventListener('pointermove', mv); it.el.removeEventListener('pointerup', up); it.el.removeEventListener('pointercancel', up); };
    it.el.addEventListener('pointermove', mv); it.el.addEventListener('pointerup', up); it.el.addEventListener('pointercancel', up);
  }

  let stk = null; // { id, it, ox, oy, held: Set }
  function stickDown(e, it) {
    const float = S().stick === 'float';
    if (float && it.rest) { it.rest = false; const sz = sizeOf(it); it.el.style.width = it.el.style.height = sz + 'px'; it.r = sz / 2; it.rest = true; }
    stk = { id: e.pointerId, it, ox: float ? e.clientX : it.cx + safe().left, oy: float ? e.clientY : it.cy + safe().top, held: new Set(), four: -1 };
    if (float) { const s = safe(); it.el.style.left = (e.clientX - s.left - it.r) + 'px'; it.el.style.top = (e.clientY - s.top - it.r) + 'px'; }
    it.el.classList.add('t-down');
    stickMove(e);
    const mv = (ev) => { if (ev.pointerId === stk.id) stickMove(ev); };
    const up = (ev) => { if (!stk || ev.pointerId !== stk.id) return; it.el.removeEventListener('pointermove', mv); it.el.removeEventListener('pointerup', up); it.el.removeEventListener('pointercancel', up); stickOff(); };
    it.el.addEventListener('pointermove', mv); it.el.addEventListener('pointerup', up); it.el.addEventListener('pointercancel', up);
  }
  function stickMove(e) {
    const it = stk.it, R = it.r * 0.85;
    let dx = e.clientX - stk.ox, dy = e.clientY - stk.oy;
    const L = Math.hypot(dx, dy);
    if (L > R * 1.6 && S().stick === 'float') { // (K11-I: the floating stick follows a thumb that runs off it, so it never feels stuck)
      const k = (L - R * 1.6) / L; stk.ox += dx * k; stk.oy += dy * k; dx = e.clientX - stk.ox; dy = e.clientY - stk.oy;
      const s = safe(); it.el.style.left = (stk.ox - s.left - it.r) + 'px'; it.el.style.top = (stk.oy - s.top - it.r) + 'px';
    }
    { const l = Math.hypot(dx, dy); if (l > R) { dx *= R / l; dy *= R / l; } }
    it.knob.style.transform = 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px))';
    const x = dx / R, y = dy / R, m = moves(), want = new Set();
    if (eff(def).padStick === 4) { stk.four = KP.PAD.four(x, y, stk.four); if (stk.four >= 0 && m[stk.four]) want.add(m[stk.four]); }
    else { const k = 0.38; if (y < -k && m[0]) want.add(m[0]); if (y > k && m[1]) want.add(m[1]); if (x < -k && m[2]) want.add(m[2]); if (x > k && m[3]) want.add(m[3]); }
    for (const c of stk.held) if (!want.has(c)) { lift(c); stk.held.delete(c); }
    for (const c of want) if (!stk.held.has(c)) { press(c); stk.held.add(c); }
  }
  function stickOff() {
    if (!stk) return;
    for (const c of stk.held) lift(c);
    const it = stk.it; stk = null;
    it.el.classList.remove('t-down');
    position(it);
  }

  /* ---------- a finger on the game ---------- */
  const fingers = new Map(); // pointerId -> { x, y, sx, sy, t }
  let main = null, gesture = null, lastTap = 0;
  function toGame(cx, cy) {
    const c = document.getElementById('game-canvas'); if (!c || !def) return null;
    const r = c.getBoundingClientRect();
    return { x: KP.clamp((cx - r.left) / r.width, 0, 1) * def.width, y: KP.clamp((cy - r.top) / r.height, 0, 1) * def.height };
  }
  function aimAt(cx, cy) { const p = toGame(cx, cy); if (!p) return; const m = KP.input.mouse; KP.input.point(p.x, p.y, p.x - m.x, p.y - m.y); }
  const onGame = (t) => !!t && !!def && (t.id === 'game-canvas' || t.classList.contains('game-stage') || t.classList.contains('game-canvas-3d'));

  function gameDown(e) {
    if (e.pointerType === 'mouse' || !onGame(e.target) || !T.active() || editing) return;
    if (safe().mode !== 'wide' && !menu) { // (K11-J: off the picture is the controls' space: upright under it, sideways the bars)
      const c = document.getElementById('game-canvas'), r = c && c.getBoundingClientRect(), tall = safe().mode === 'tall';
      if (r && (tall ? e.clientY > r.bottom : e.clientX < r.left || e.clientX > r.right)) {
        e.preventDefault();
        const g = safe(), padTop = tall && tapMode() === 'aim' && e.clientY < g.top + g.y + g.h * 0.48;
        if (padTop) { e = padEv(e); pads.add(e.pointerId); } // (upright aim games: the top half of that space is a trackpad for the picture)
        const st = els.get('stick'), lefty = !padTop && S().leftHanded ? e.clientX > (tall ? innerWidth * 0.45 : r.right) : e.clientX < (tall ? innerWidth * 0.55 : r.left);
        if (!padTop && st && !stk && lefty && S().stick === 'float' && !st.el.classList.contains('t-hidden')) { try { st.el.setPointerCapture(e.pointerId); } catch (err) { /* */ } stickDown(e, st); return; } // (a thumb anywhere there is the stick)
        if (!padTop) return;
      }
    }
    e.preventDefault(); // (no copied mouse events after this)
    seen = true;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() });
    try { e.target.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
    if (fingers.size === 1) {
      const btn = rArmed ? 'Mouse2' : 'Mouse0';
      if (rArmed === 1) setArmed(0);
      main = { id: e.pointerId, btn, pressed: false, t: performance.now(), wait: (hasWheel() || menu) && btn === 'Mouse0' }; // (a pinch must never click: wait a moment for a second finger)
      aimAt(e.clientX, e.clientY);
      if (fingerMode() === 'click' && !main.wait) { press(main.btn); main.pressed = true; }
    } else if (fingers.size === 2) {
      // a second finger: a pinch or a two-finger tap, never a click
      if (main && main.pressed) { lift(main.btn); }
      if (main) main.dead = true;
      const [a, b] = [...fingers.values()];
      gesture = { d: Math.hypot(a.x - b.x, a.y - b.y), acc: 0, t: performance.now(), moved: false, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, view: menu };
    }
  }
  function padBox(tall) { // (a faint frame shows where the trackpad is)
    let el = layer.querySelector('.t-pad');
    const want = tall && !!def && tapMode() === 'aim';
    if (!want) { if (el) el.remove(); return; }
    if (!el) { el = h('div', { class: 't-pad' }, h('span', {}, 'Aim here')); layer.prepend(el); }
    const g = safe();
    Object.assign(el.style, { left: '8px', top: (g.y + 44) + 'px', width: (layer.getBoundingClientRect().width - 16) + 'px', height: (g.h * 0.48 - 48) + 'px' });
  }
  // (K11-J) the trackpad: the space under the picture, right of the stick, stands for the whole picture
  const pads = new Set();
  function padEv(e) {
    const c = document.getElementById('game-canvas').getBoundingClientRect(), g = safe(), x0 = g.left + 8, y0 = g.top + g.y + 44, w = innerWidth - 16, hh = Math.max(40, g.h * 0.48 - 48); // (the same box the frame shows)
    const u = KP.clamp((e.clientX - x0) / Math.max(1, w), 0, 1), v = KP.clamp((e.clientY - y0) / Math.max(1, hh), 0, 1);
    return { pointerId: e.pointerId, pointerType: e.pointerType, target: e.target, preventDefault: () => e.preventDefault(), clientX: c.left + u * c.width, clientY: c.top + v * c.height };
  }
  function gameMove(e) {
    if (pads.has(e.pointerId)) e = padEv(e);
    const f = fingers.get(e.pointerId); if (!f) return;
    f.x = e.clientX; f.y = e.clientY;
    if (gesture && fingers.size >= 2) {
      const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (gesture.view) { // (in a game's menus: pinch zooms the picture itself, two fingers move it)
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        zoomView(d / Math.max(1, gesture.d), mx, my, mx - gesture.mx, my - gesture.my);
        if (Math.abs(d - gesture.d) > 2 || Math.hypot(mx - gesture.mx, my - gesture.my) > 2) gesture.moved = true;
        gesture.d = d; gesture.mx = mx; gesture.my = my;
        return;
      }
      gesture.acc += d - gesture.d; gesture.d = d;
      if (Math.abs(gesture.acc) > 10) gesture.moved = true;
      while (gesture.acc > 38) { KP.input.wheel(-1); gesture.acc -= 38; }
      while (gesture.acc < -38) { KP.input.wheel(1); gesture.acc += 38; }
      aimAt((a.x + b.x) / 2, (a.y + b.y) / 2);
      return;
    }
    if (main && main.id === e.pointerId && !main.dead) {
      aimAt(e.clientX, e.clientY);
      if (main.wait && !main.pressed && Math.hypot(f.x - f.sx, f.y - f.sy) > 9 && fingerMode() === 'click') { press(main.btn); main.pressed = true; }
    }
  }
  function gameUp(e) {
    if (pads.has(e.pointerId)) { e = padEv(e); pads.delete(e.pointerId); }
    const f = fingers.get(e.pointerId); if (!f) return;
    fingers.delete(e.pointerId);
    const now = performance.now();
    if (gesture) {
      if (fingers.size === 0) {
        if (!gesture.moved && now - gesture.t < 320) { press('Mouse2'); lift('Mouse2'); } // two-finger tap = right click
        gesture = null; main = null;
      }
      return;
    }
    if (!main || main.id !== e.pointerId) return;
    const quick = now - main.t < 260 && Math.hypot(f.x - f.sx, f.y - f.sy) < 14;
    if (main.pressed) lift(main.btn);
    else if (!main.dead && (quick || fingerMode() === 'click')) { press(main.btn); lift(main.btn); } // a tap = a click
    if (quick) lastTap = now;
    main = null;
  }
  // (waiting games: a still finger becomes a held click after a moment, so dragging still works)
  function waitCheck() {
    if (main && main.wait && !main.pressed && !main.dead && !gesture && fingerMode() === 'click' && performance.now() - main.t > 90) { press(main.btn); main.pressed = true; }
  }

  /* ---------- buttons that can't do anything right now fade out (K11-I) ----------
     A game tells which with inst.touchIdle() -> [action ids]. A held button never fades under a thumb. */
  let idleT = 0, idleKey = '', idleNow = new Set();
  function idleCheck() {
    if (!def || !layer || layer.hidden || editing) return;
    const now = performance.now(); if (now - idleT < 150) return; idleT = now;
    const ids = new Set(KP.host.touchIdle() || []), nm = KP.host.touchNames && KP.host.touchNames(), key = [...ids].sort().join() + '|' + (nm ? JSON.stringify(nm) : '');
    if (key === idleKey) return; idleKey = key;
    const was = [...idleNow].sort().join(); idleNow = ids;
    if (safe().mode === 'tall' && buttons().length > 6 && was !== [...ids].sort().join()) layoutAll();
    for (const it of els.values()) {
      const id = it.key.startsWith('b:a:') ? it.key.slice(4) : it.key.startsWith('b:k:') ? it.key.slice(2) : it.key === 'rclick' ? (rightAction() || {}).id : null;
      if (nm && id && nm[id] && it.label !== nm[id]) { it.label = nm[id]; const lab = it.el.querySelector('.t-lab'); if (lab) lab.textContent = nm[id]; } // (K11-J: the game can rename a button for the moment)
      const idle = !!id && ids.has(id) && !it.el.classList.contains('t-down');
      it.el.classList.toggle('t-idle', idle);
    }
  }

  /* ---------- pinch-zoom of the picture in a game's menus (K11-G) ---------- */
  const view = { z: 1, x: 0, y: 0 };
  function applyView() {
    const st = document.querySelector('#game-screen .game-stage'); if (!st) return;
    st.style.transformOrigin = '50% 50%';
    st.style.transform = view.z === 1 ? '' : 'translate(' + view.x + 'px,' + view.y + 'px) scale(' + view.z + ')';
    KP.input.forget();
  }
  // k: how much bigger, around the screen point (cx, cy), then moved by (dx, dy)
  function zoomView(k, cx, cy, dx, dy) {
    const st = document.querySelector('#game-screen .game-stage'); if (!st) return;
    const r = st.getBoundingClientRect(), w = r.width / view.z, hgt = r.height / view.z; // (its size without the zoom)
    const ox = r.left - view.x + (r.width - w) / 2 + w / 2, oy = r.top - view.y + (r.height - hgt) / 2 + hgt / 2; // its middle, unmoved
    const z = KP.clamp(view.z * k, 1, 3), q = z / view.z;
    let x = (cx - ox) - ((cx - ox) - view.x) * q + dx, y = (cy - oy) - ((cy - oy) - view.y) * q + dy;
    const mx = ((z - 1) * w) / 2, my = ((z - 1) * hgt) / 2;
    view.z = z < 1.03 ? 1 : z; view.x = view.z === 1 ? 0 : KP.clamp(x, -mx, mx); view.y = view.z === 1 ? 0 : KP.clamp(y, -my, my);
    applyView();
  }
  function resetView() { if (view.z !== 1 || view.x || view.y) { view.z = 1; view.x = view.y = 0; applyView(); } }
  T.view = view;

  /* ---------- the ⋯ drawer: every action, the editor, full screen ---------- */
  function openDrawer() {
    if (drawer) { closeDrawer(); return; }
    const grid = h('div', { class: 't-grid' });
    for (const a of actionList()) {
      if (moves().includes('@' + a.id)) continue;
      // a tap presses it (the list scrolls with a drag, so nothing fires on touch-down)
      grid.append(h('button', { class: 'btn small t-act', type: 'button', onclick: () => { press('@' + a.id); lift('@' + a.id); } }, a.label));
    }
    drawer = h('div', { class: 't-drawer panel' },
      h('div', { class: 't-row' },
        h('strong', {}, def.name),
        def.howTo ? h('button', { class: 'btn small', type: 'button', onclick: () => { closeDrawer(); KP.host.help(); } }, '? How to play') : null,
        h('button', { class: 'btn small', type: 'button', onclick: () => { closeDrawer(); T.edit(); } }, '✎ Edit controls'),
        fsAble() ? h('button', { class: 'btn small', type: 'button', onclick: () => { goFull(true); closeDrawer(); } }, '⛶ Full screen') : null,
        h('button', { class: 'btn small primary', type: 'button', onclick: closeDrawer }, '✕')),
      h('p', { class: 'dim small' }, 'Tap an action to press it. Drag to scroll.'),
      grid);
    layer.parentNode.append(drawer);
  }
  function closeDrawer() { if (drawer) { drawer.remove(); drawer = null; } }

  /* ---------- the editor ---------- */
  T.edit = function () {
    if (!def) return;
    closeDrawer();
    if (!KP.host.paused) KP.host.pause();
    editing = true; sel = null;
    layer.classList.add('t-editing');
    show(); layoutAll();
    drawPanel();
  };
  function stopEdit() {
    editing = false; sel = null;
    layer.classList.remove('t-editing');
    for (const it of els.values()) it.el.classList.remove('t-sel');
    if (panel) { panel.remove(); panel = null; }
    show();
  }
  function editDown(e, it) {
    sel = it.key;
    for (const x of els.values()) x.el.classList.toggle('t-sel', x === it);
    const s = safe(), p = place(it.key).slice(), ox = e.clientX, oy = e.clientY;
    try { it.el.setPointerCapture(e.pointerId); } catch (err) { /* */ }
    const mv = (ev) => {
      const nx = p[0] + ((S().leftHanded ? -1 : 1) * (ev.clientX - ox) / s.w) * 1000, ny = p[1] + ((ev.clientY - oy) / s.h) * 1000;
      const q = [KP.clamp(nx, 0, 1000), KP.clamp(ny, 0, 1000), p[2], p[3]];
      it._tmp = q; // (shown now, saved on let go) it.el.style.left = (s.x + (flipX(q[0]) / 1000) * s.w - it.r) + 'px'; it.el.style.top = (s.y + (q[1] / 1000) * s.h - it.r) + 'px';
    };
    const up = () => { it.el.removeEventListener('pointermove', mv); it.el.removeEventListener('pointerup', up); it.el.removeEventListener('pointercancel', up); if (it._tmp) { savePlace(it.key, it._tmp); it._tmp = null; } drawPanel(); };
    it.el.addEventListener('pointermove', mv); it.el.addEventListener('pointerup', up); it.el.addEventListener('pointercancel', up);
    drawPanel();
  }
  function seg(label, value, opts, onPick) {
    return h('div', { class: 't-seg' }, h('span', { class: 'dim' }, label),
      ...opts.map(([v, l]) => h('button', { type: 'button', class: 'btn small' + (v === value ? ' primary' : ''), onclick: () => { onPick(v); drawPanel(); } }, l)));
  }
  function slider(label, value, lo, hi, step, onSet) {
    const out = h('span', { class: 't-val' }, value + '%');
    const r = h('input', { type: 'range', min: lo, max: hi, step, value });
    r.addEventListener('input', () => { out.textContent = r.value + '%'; onSet(Number(r.value)); });
    return h('label', { class: 't-slider' }, h('span', { class: 'dim' }, label), r, out);
  }
  let panelBottom = false;
  function drawPanel() {
    if (!editing) return;
    if (panel) panel.remove();
    const set = (o) => { KP.settings.patch('touch', o); layoutAll(); };
    const it = sel && els.get(sel), p = it && place(it.key);
    const scale = (d) => { const q = place(it.key).slice(); q[2] = KP.clamp(q[2] + d, 50, 200); savePlace(it.key, q); layoutAll(); drawPanel(); };
    const hide = () => { const q = place(it.key).slice(); q[3] = q[3] ? 0 : 1; savePlace(it.key, q); layoutAll(); drawPanel(); };
    const remove = () => { const l = buttons().filter((b) => 'b:' + b !== it.key); KP.settings.patch('touch', { buttons: Object.assign({}, S().buttons, { [gid]: l }) }); sel = null; build(); drawPanel(); };
    panel = h('div', { class: 't-panel panel' + (panelBottom ? ' t-bottom' : '') },
      h('div', { class: 't-row' },
        h('strong', {}, '✎ ' + def.name + ' controls'),
        h('button', { type: 'button', class: 'btn small', title: 'Move this box', onclick: () => { panelBottom = !panelBottom; drawPanel(); } }, panelBottom ? '⇡' : '⇣'),
        h('button', { type: 'button', class: 'btn small primary', onclick: stopEdit }, '✓ Done')),
      it
        ? h('div', { class: 't-row' }, h('span', {}, it.kind === 'stick' ? 'Stick' : it.label),
          h('button', { type: 'button', class: 'btn small', onclick: () => scale(-10) }, '− Smaller'),
          h('span', { class: 't-val' }, p[2] + '%'),
          h('button', { type: 'button', class: 'btn small', onclick: () => scale(10) }, '+ Bigger'),
          h('button', { type: 'button', class: 'btn small', onclick: hide }, p[3] ? '👁 Show' : '🚫 Hide'),
          it.key.startsWith('b:') ? h('button', { type: 'button', class: 'btn small danger', onclick: remove }, 'Remove') : null)
        : h('p', { class: 'dim small' }, 'Drag any piece to move it. Tap one to resize or hide it.'),
      h('div', { class: 't-row t-wrap' },
        slider('Size', S().size, 60, 160, 5, (v) => set({ size: v })),
        slider('See-through', S().opacity, 20, 100, 5, (v) => set({ opacity: v }))),
      h('div', { class: 't-row t-wrap' },
        hasStick() ? seg('Stick', S().stick, [['float', 'Follows thumb'], ['fixed', 'Stays put']], (v) => set({ stick: v })) : null,
        seg('Finger on game', tapMode(), [['click', 'Clicks'], ['aim', 'Aims (tap clicks)']], (v) => { set({ tap: Object.assign({}, S().tap, { [gid]: v }) }); build(); }),
        seg('Hand', S().leftHanded ? 'l' : 'r', [['r', 'Right'], ['l', 'Left']], (v) => set({ leftHanded: v === 'l' })),
        seg('Labels', S().labels, [[true, 'On'], [false, 'Off']], (v) => set({ labels: v })),
        navigator.vibrate ? seg('Buzz', S().haptics, [[true, 'On'], [false, 'Off']], (v) => set({ haptics: v })) : null),
      h('div', { class: 't-row t-wrap' },
        h('button', { type: 'button', class: 'btn small', onclick: () => addList() }, '＋ Add a button'),
        h('button', { type: 'button', class: 'btn small', onclick: () => { const L = KP.clone(S().layouts), B = KP.clone(S().buttons), P = KP.clone(S().tap); delete L[gid]; delete B[gid]; delete P[gid]; KP.settings.patch('touch', { layouts: L, buttons: B, tap: P }); sel = null; build(); drawPanel(); } }, '↺ Reset this game'),
        seg('Touch controls', S().mode, [['auto', 'Auto'], ['on', 'Always'], ['off', 'Off']], (v) => { set({ mode: v }); show(); if (v === 'off') stopEdit(); })));
    layer.parentNode.append(panel);
  }
  function addList() {
    const have = new Set(buttons()), mv = new Set(moves().filter(Boolean));
    const list = h('div', { class: 't-grid' });
    for (const a of actionList()) {
      const k = 'a:' + a.id; if (mv.has('@' + a.id)) continue;
      list.append(h('button', { type: 'button', class: 'btn small' + (have.has(k) ? ' primary' : ''), onclick: () => {
        const l = buttons(); const i = l.indexOf(k); if (i >= 0) l.splice(i, 1); else l.push(k);
        KP.settings.patch('touch', { buttons: Object.assign({}, S().buttons, { [gid]: l.slice(0, 16) }) });
        build(); addList();
      } }, (have.has(k) ? '✓ ' : '') + a.label));
    }
    if (panel) panel.remove();
    panel = h('div', { class: 't-panel panel' + (panelBottom ? ' t-bottom' : '') },
      h('div', { class: 't-row' }, h('strong', {}, 'Buttons on screen (tap to add or take off, up to 16)'), h('button', { type: 'button', class: 'btn small primary', onclick: drawPanel }, '✓ Back')),
      list);
    layer.parentNode.append(panel);
  }

  /* ---------- phone comforts ---------- */
  const standalone = () => (typeof matchMedia === 'function' && matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches) || navigator.standalone === true;
  const fsAble = () => !!(document.fullscreenEnabled && !document.fullscreenElement && !standalone());
  function goFull(force) {
    if (!(force || S().fullscreen) || !fsAble()) return;
    try {
      const p = document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      if (p && p.then && !T.tallOk()) p.then(() => { try { screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* not on this phone */ } }, () => {});
    } catch (e) { /* not allowed */ }
  }
  let lock = null;
  async function awake() {
    if (!S().keepAwake || !def || !navigator.wakeLock || document.hidden) return;
    try { if (!lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch (e) { lock = null; }
  }
  function sleep() { if (lock) { try { lock.release(); } catch (e) { /* */ } lock = null; } }

  let rot = null, rotOk = false;
  function rotateCheck() {
    const want = !!def && T.active() && S().rotateHint && !rotOk && innerHeight > innerWidth * 1.05 && (def.width >= def.height) && !T.tallOk(); // (K11-J: only games too small to play upright ask)
    if (want && !rot) {
      rot = h('div', { class: 't-rotate' }, h('div', { class: 'panel' },
        h('div', { class: 't-phone' }, '📱'),
        h('h2', {}, 'Turn your phone sideways'),
        h('p', { class: 'dim' }, def.name + ' is made for a wide screen.'),
        h('button', { type: 'button', class: 'btn', onclick: () => { rotOk = true; rotateCheck(); } }, 'Play tall anyway')));
      document.getElementById('game-screen').append(rot);
    } else if (!want && rot) { rot.remove(); rot = null; }
  }

  /* ---------- pinch the hub to zoom it out or in (K11-H) ----------
     Two fingers anywhere outside a game change the UI size live (60..150 %), and everything flows again to fit. It is the
     same UI size as Settings > Interface, saved when the fingers let go. The browser's own page zoom is kept out of it. */
  let hz = null, pill = null;
  const hubPinch = () => !def || !document.body.classList.contains('in-game');
  function hubStart(e) {
    if (e.touches.length !== 2 || !hubPinch()) return;
    const [a, b] = e.touches, v = document.querySelector('#app .view');
    hz = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), s: KP.settings.data().interface.uiScale, now: KP.settings.data().interface.uiScale,
      v, ratio: v && v.scrollHeight > v.clientHeight ? v.scrollTop / (v.scrollHeight - v.clientHeight) : 0 };
    e.preventDefault();
  }
  function hubMove(e) {
    if (!hz || e.touches.length !== 2) return;
    e.preventDefault();
    const [a, b] = e.touches, d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    const s = Math.round(KP.clamp(hz.s * (d / Math.max(1, hz.d)), KP.UI_SIZE.min, KP.UI_SIZE.max));
    if (s === hz.now) return;
    hz.now = s;
    document.documentElement.style.setProperty('--ui-scale', String(s / 100));
    if (hz.v) hz.v.scrollTop = hz.ratio * (hz.v.scrollHeight - hz.v.clientHeight); // (stay at the same place in the list)
    if (!pill) { pill = h('div', { class: 't-zoom-pill' }); document.body.append(pill); }
    pill.textContent = s + '%';
  }
  function hubEnd(e) {
    if (!hz || e.touches.length) return;
    const s = Math.round(hz.now / 5) * 5; hz = null;
    if (pill) { const p = pill; pill = null; setTimeout(() => p.remove(), 500); }
    if (s !== KP.settings.data().interface.uiScale) KP.settings.patch('interface', { uiScale: s }); else KP.settings.applyAll();
  }

  /* ---------- start up ---------- */
  T.init = function () {
    const screenEl = document.getElementById('game-screen');
    layer = h('div', { id: 'touch-layer', hidden: true });
    screenEl.append(layer);
    KP.loop.add({ update() { tick++; for (const c of [...late]) if (tick >= downAt.get(c) + 2) { late.delete(c); KP.input.hold(c, false); downAt.delete(c); } } });
    KP.loop.early(() => { waitCheck(); idleCheck(); if (def) setMenu(!KP.host.inMatch); if (def && layer && !editing) { const hide = !T.active() || KP.host.paused || KP.host.ended; if (layer.hidden !== hide) { if (hide) { liftAll(); stickOff(); closeDrawer(); } show(); } } });
    window.addEventListener('pointerdown', gameDown, { capture: true, passive: false });
    window.addEventListener('pointermove', gameMove, { capture: true, passive: true });
    window.addEventListener('pointerup', gameUp, true);
    window.addEventListener('pointercancel', gameUp, true);
    // the first touch anywhere turns Auto on, even on a laptop with a touch screen
    window.addEventListener('touchstart', () => { if (!seen) { seen = true; document.documentElement.classList.add('touched'); if (def && !built) build(); show(); } }, { capture: true, passive: true });
    let wasWide = innerWidth >= innerHeight;
    window.addEventListener('resize', () => {
      const wide = innerWidth >= innerHeight;
      if (wide !== wasWide) { wasWide = wide; liftAll(); stickOff(); } // (turned the phone mid-match: let go of everything)
      layoutAll(); rotateCheck(); if (editing) drawPanel();
    });
    window.addEventListener('touchstart', hubStart, { capture: true, passive: false });
    window.addEventListener('touchmove', hubMove, { capture: true, passive: false });
    window.addEventListener('touchend', hubEnd, true); window.addEventListener('touchcancel', hubEnd, true);
    for (const ev of ['gesturestart', 'gesturechange']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false }); // (iPhone Safari's own page zoom)
    KP.on('game:start', (d) => { def = d; gid = d.id; menu = false; if (layer) layer.classList.remove('t-menu'); rotOk = false; built = false; editing = false; if (T.wanted()) { build(); goFull(); awake(); } else show(); });
    KP.on('game:exit', () => { resetView(); stopEdit(); closeDrawer(); liftAll(); stickOff(); setArmed(0); fingers.clear(); main = null; gesture = null; def = null; gid = null; built = false; if (layer) { layer.replaceChildren(); layer.hidden = true; } els.clear(); document.body.classList.remove('touch-on'); if (rot) { rot.remove(); rot = null; } sleep(); });
    KP.on('settings', (e) => { if (!def || (e && e.changed !== 'touch' && e.changed !== '*' && e.changed !== 'controls')) return; if (!built && T.wanted()) build(); else { layoutAll(); show(); } });
    KP.on('visible', () => awake());
    document.addEventListener('contextmenu', (e) => { if (document.body.classList.contains('touch-on') && e.target && e.target.closest && e.target.closest('#game-screen')) e.preventDefault(); }, true);
    if (coarse()) document.documentElement.classList.add('touched');
  };
  /* ---------- names for hints (KP.input.label / fill ask these while touch controls are on) ---------- */
  // Is the touch HUD what this game's hints should talk about? (also in How to Play opened from the hub)
  T.on = (scope) => !!scope && !!KP.games.byId[scope] && T.wanted() && !document.body.classList.contains('pad-on');
  function withGame(scope, fn) { // (the helpers above work on the game being played; How to Play can ask about another)
    if (scope === gid) return fn();
    const d0 = def, g0 = gid; def = KP.games.byId[scope]; gid = scope;
    try { return fn(); } finally { def = d0; gid = g0; }
  }
  const shown = (key) => !place(key)[3];
  // what to press for an action: its button, the stick, a tap, two fingers, a pinch, or the ⋯ menu
  T.label = function (action, scope, isShort) {
    if (!T.on(scope)) return null;
    const n = withGame(scope, () => {
      if (action === 'pause') return '❚❚';
      if (buttons().includes('a:' + action) && shown('b:a:' + action)) return nameOf('a:' + action);
      if (moves().includes('@' + action)) return 'Stick';
      const keys = KP.input.keysFor(action, gid);
      if (keys.includes('Mouse0')) return 'Tap';
      if (keys.includes('Mouse2')) { const ra = rightAction(); return hasRclick() && ra && ra.id === action && shown('rclick') ? nameOf('a:' + action) : 'Two-finger tap'; }
      if (action === 'zoomIn' || action === 'zoomOut') return 'Pinch';
      for (const k of keys) if (k && buttons().includes('k:' + k) && shown('b:k:' + k)) return nameOf('k:' + k);
      return '⋯ ' + nameOf('a:' + action);
    });
    return isShort ? (n === 'Two-finger tap' ? '2-Tap' : n.length > 5 ? n.slice(0, 4) + '.' : n) : n;
  };
  // a fixed key ({#ShiftLeft}): its button if it has one
  T.keyLabel = (code, scope) => (T.on(scope) ? withGame(scope, () => (buttons().includes('k:' + code) ? nameOf('k:' + code) : null)) : null);
  // mouse words into finger words
  T.words = (s) => String(s)
    .replace(/\bright[- ]click(s|ed|ing)?\b/gi, (w) => (w[0] === 'R' ? 'Two-finger tap' : 'two-finger tap'))
    .replace(/\bdouble[- ]click(s|ed|ing)?\b/gi, (w, e) => (w[0] === 'D' ? 'Double-tap' : 'double-tap') + (e || ''))
    .replace(/\bclick(s|ed|ing)?\b/gi, (w, e) => (w[0] === 'C' ? 'Tap' : 'tap') + (e === 'ed' ? 'ped' : e === 'ing' ? 'ping' : e || ''))
    .replace(/\bthe right stick\b/gi, (w) => (w[0] === 'T' ? 'Your finger' : 'your finger'))
    .replace(/\bthe mouse\b/gi, (w) => (w[0] === 'T' ? 'Your finger' : 'your finger'))
    .replace(/\bmouse\b/gi, (w) => (w[0] === 'M' ? 'Finger' : 'finger'));
  T.debug = () => ({ def: def && def.id, active: T.active(), buttons: def ? buttons() : null, stick: def ? hasStick() : null, tap: def ? tapMode() : null, wheel: def ? hasWheel() : null, tick });
})(globalThis.KP);
