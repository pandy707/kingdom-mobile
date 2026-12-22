/* Phone and tablet controls (K11-E).
   - A finger on the game is the mouse: it points, and (Tap = Click) holds the left button while it is down. With Tap = Aim a
     drag only moves the pointer and a quick tap clicks. Two fingers: pinch = the mouse wheel (zoom), a two-finger tap = a
     right click. The Right-click button makes the next touch a right click (hold it to keep it on).
   - The stick holds the game's movement or marker actions independently of the gamepad style.
   - Buttons hold the game's actions through KP.input.hold('@id'), so changed keys never matter. A game's buttons start as its
     game-specific layout (TUNED or STYLES). Players add, remove, move and resize them in the editor.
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
    'banner-war': { drawTall: 960, buttons: ['a:selectAll'], tallButtons: ['a:selectAll', 'a:orderAttack', 'a:orderDefend', 'a:orderRally', 'a:orderRetreat', 'a:clearSel', 'a:upgradeKeep', 'a:speed', 'a:unitMiner', 'a:unit1', 'a:unit2', 'a:unit4', 'a:unit5', 'a:unit6', 'a:unit7', 'a:unit8', 'a:unit9', 'a:unit10', 'a:unit11', 'a:unit12', 'a:unit13'],
      names: { attackArea: 'Target', defendArea: 'Guard', drawArea: 'Outline', keepView: 'Home', 'k:ShiftLeft': 'Add', selectAll: 'Army', command: 'Move', orderAttack: 'Attack', orderDefend: 'Defend', orderRally: 'Rally', orderRetreat: 'Retreat', clearSel: 'Clear', upgradeKeep: 'Keep +', speed: 'Speed', unitMiner: 'Miner', unit1: 'Footman', unit2: 'Archer', unit4: 'Mage', unit5: 'Catapult', unit6: 'Knight', unit7: 'Healer', unit8: 'Horse Archer', unit9: 'Berserker', unit10: 'Crossbow', unit11: 'Bomber', unit12: 'Banner', unit13: 'Golem' } }, // (sideways the orders and unit cards are on screen)
    claimfield: { drawTall: 960, buttons: ['a:sprint', 'a:defendArea', 'a:direct', 'a:selectAll', 'k:Backspace'], tallButtons: ['a:sprint', 'a:defendArea', 'a:direct', 'a:selectAll', 'a:build1', 'a:build2', 'a:build3', 'a:build4', 'a:buildHouse', 'a:buy1', 'a:buy2', 'a:buy3', 'a:buy4', 'a:buy5', 'a:buy6', 'a:buyBuilder', 'a:stance', 'a:clearAll', 'k:Backspace'],
      names: { multi: 'Multi', wallSize: 'Wall size', sprint: 'Sprint', selectAll: 'Army', direct: 'Attack', defendArea: 'Defend', walkMouse: 'Walk to', 'k:Backspace': 'Map', build1: 'Factory', build2: 'Barracks', build3: 'Tower', build4: 'Wall', buildHouse: 'House', buy1: 'Soldier', buy2: 'Archer', buy3: 'Ram', buy4: 'Priest', buy5: 'Scout', buy6: 'Sapper', buyBuilder: 'Builder', stance: 'Stance', clearAll: 'Clear all' } },
    lightline: { drawTall: 480, tap: 'aim', pad: false, buttons: ['a:boost', 'a:turnLeft', 'a:turnRight', 'a:skipRound'], rclick: false, names: { turnLeft: 'Turn ◀', turnRight: 'Turn ▶', skipRound: 'Skip' } },
    tictactoe: { drawTall: 480, stick: false, buttons: [], rclick: false },
    puttsoccer: { drawTall: 500, tallRclick: false, stick: false, buttons: [], names: { cancel: 'Un-aim', nextDisc: 'Disc', shoot: 'GO', clearAims: 'Clear', up: 'Power +', down: 'Power −', left: 'Aim ◀', right: 'Aim ▶' } }, // (GO and Clear are on screen)
    brickslide: { drawTall: 500, stick: false, buttons: [], rclick: false },
    catabolt: { drawTall: 480, tallBare: true, capUnder: true, tallStick: false, tallRclick: false, buttons: [], wheel: false, names: { look: 'Look', fast: 'Fast' } }, // (shop, fast and the ammo slots are on screen)
    tidebound: { drawTall: 960, buttons: ['a:fireL', 'a:fireR', 'a:dash', 'a:board', 'a:next'], tallButtons: ['a:next', 'a:fireL', 'a:fireR', 'a:dash', 'a:board', 'a:pick1', 'a:pick2', 'a:pick3'], rclick: false,
      names: { next: 'Fire both', fireL: 'Fire ◀', fireR: 'Fire ▶', dash: 'Full sail', board: 'Board', pick1: 'Pick 1', pick2: 'Pick 2', pick3: 'Pick 3' } },
    dyeland: { drawTall: 448, tallBare: true, capUnder: true, stick: false, buttons: [], wheel: false, tallStick: true, tallRclick: false, moves: ['@curUp', '@curDown', '@curLeft', '@curRight'], tallButtons: ['a:drop', 'a:turnL', 'a:turnR', 'a:info', 'a:card1', 'a:card2', 'a:card3', 'a:card4', 'a:cardPrev', 'a:cardNext'],
      names: { cancel: 'Info', drop: 'Play', turnL: 'Turn ◀', turnR: 'Turn ▶', info: 'Info', card1: 'Card 1', card2: 'Card 2', card3: 'Card 3', card4: 'Card 4', cardPrev: 'Card ◀', cardNext: 'Card ▶' } }, // (sideways: drag on the cloth; upright: the stick moves the marker)
    honeycut: { drawTall: 500, capUnder: true, moves: ['@up', '@down', '@left', '@right'], stick: false, buttons: ['a:again'], rclick: false, wheel: false, names: { again: 'Restart', cut: 'Cut', flip: '90°', turnL: 'Turn ◀', turnR: 'Turn ▶' } }, // (drag on the cake turns the knife)
    kindlewyrm: { drawTall: 400, stick: false, buttons: ['a:charm'], rclick: false, names: { charm: 'Charm' } },
    creasefall: { drawTall: 600, tallBare: true, capUnder: true, stick: false, buttons: ['a:fast', 'a:cancel', 'a:peek'], rclick: false, tallStick: true, tallButtons: ['a:ok', 'a:rally', 'a:cancel', 'a:fast', 'a:pick1', 'a:pick2', 'a:pick3', 'a:pick4', 'a:lineB', 'a:lineM', 'a:lineF', 'a:swap', 'a:skip', 'a:peek', 'a:speed', 'a:view'],
      names: { fast: 'Faster', cancel: 'Take back', peek: 'Peek', ok: 'Choose', rally: 'Rally', pick1: 'Page 1', pick2: 'Page 2', pick3: 'Page 3', pick4: 'Page 4', lineB: 'Back line', lineM: 'Middle', lineF: 'Front line', swap: 'New pages', skip: 'Skip', speed: 'Speed', view: 'View' } },
    underkeep: { drawTall: 400, tallBare: true, stick: false, buttons: ['a:quick'], tallStick: true, tallButtons: ['a:pick', 'a:melt', 'a:buy', 'a:drop', 'a:up1', 'a:up2', 'a:up3', 'a:quick', 'a:lookUp', 'a:lookDown'],
      names: { quick: 'Quick merge', pick: 'Pick up', melt: 'Melt', buy: 'Buy', drop: 'Drop', up1: 'Shelf', up2: 'Grips', up3: 'Barrow', lookUp: 'Look up', lookDown: 'Look down' } },
    sandjar: { drawTall: 500, stick: false, buttons: [], rclick: false, names: { choose: 'Pour / pick', drop: 'Put down' } }, // (every boost is on screen)
    boltbrigade: { drawTall: 640, tallBare: true, stick: false, buttons: ['a:again'], rclick: false, names: { again: 'Restart' } },
    bilgeblade: { drawTall: 660, tap: 'aim', buttons: ['a:heavy', 'a:stab', 'a:roll', 'a:fire', 'a:pick', 'a:slow'], rclick: false, names: { swing: 'Slash', slow: 'Slow', fire: 'Fire' } }, // (a tap slashes)
    galaxyships: { aimStick: true, drawTall: 540, buttons: ['a:boost', 'a:front', 'a:auto', 'a:smart'], rclick: false, tallButtons: ['a:boost', 'a:front', 'a:auto', 'a:smart', 'a:st1', 'a:st2', 'a:st3', 'a:st4', 'a:st5', 'a:st6', 'a:st7', 'a:st8', 'a:secret2', 'a:br1', 'a:br2', 'a:br3', 'a:br4', 'a:stay', 'a:dock', 'a:map'],
      names: { front: 'Special', secret2: 'Mastery', st1: 'Regen', st2: 'Health', st3: 'Ram', st4: 'Shot speed', st5: 'Power', st6: 'Reload', st7: 'Thrust', st8: 'Capacity', br1: 'Ship 1', br2: 'Ship 2', br3: 'Ship 3', br4: 'Ship 4', stay: 'Keep ship', dock: 'Dock', map: 'Map', info: 'Info' } },
    reefkeepers: { drawTall: 480, tallBare: true, stick: false, buttons: [], rclick: false, tallButtons: ['a:cancel', 'a:net', 'a:speed', 'a:next', 'a:c1', 'a:c2', 'a:c3', 'a:c4', 'a:c5', 'a:c6', 'a:prev'],
      names: { cancel: 'Put down', net: 'Net', speed: '2× speed', next: 'Card ▶', prev: 'Card ◀', c1: 'Card 1', c2: 'Card 2', c3: 'Card 3', c4: 'Card 4', c5: 'Card 5', c6: 'Card 6' } },
    moonblade: { drawTall: 480, capUnder: true, buttons: ['a:punch', 'a:kick', 'a:block', 'a:weapon', 'a:throw', 'a:art'], rclick: false, names: { art: 'Shadow Art' } },
    inkknight: { drawTall: 720, buttons: ['a:jump'], names: { erase: 'Rub out' } }, // (tap a colour at the top to pick ink; Rub out arms the next touch)
  };
  T.TUNED = TUNED;
  // The original layout and its edits stay available when a player tries the other scheme.
  // Arrows are separate from the action cluster so one thumb can steer while the other acts.
  const arrows = ['a:up', 'a:down', 'a:left', 'a:right'], sides = arrows.slice(2);
  const STYLES = {
    'banner-war': {
      labels: ['Army', 'Field orders'], help: 'Drag to select troops. Field orders adds target circles, a drawn guard area and Add for extra flags.',
      buttons: ['a:selectAll', 'a:attackArea', 'a:defendArea', 'a:drawArea', 'a:keepView', 'k:ShiftLeft'],
    },
    claimfield: {
      labels: ['Commander', 'Builder'], help: 'Move and sprint with either layout. Builder puts construction, wall size and multi-placement under your thumb.',
      buttons: ['a:sprint', 'a:defendArea', 'a:multi', 'a:wallSize', 'a:build1', 'a:build2', 'a:build3', 'a:build4', 'a:buildHouse', 'k:Backspace'],
    },
    lightline: {
      labels: ['Compass stick', 'Turn buttons'], help: 'Push the stick in the direction to ride, or turn relative to the bike with two buttons. Hold Boost with the other thumb.',
      stick: false, dirs: ['a:turnLeft', 'a:turnRight'], buttons: ['a:boost', 'a:skipRound'],
    },
    tictactoe: {
      labels: ['Tap board', 'Number pad'], help: 'Tap a square or use the matching keypad. In Kingdom, choose a board first when the next board is open.',
      buttons: [7, 8, 9, 4, 5, 6, 1, 2, 3].map((i) => 'a:k' + i),
    },
    puttsoccer: {
      labels: ['Pull back', 'Aim buttons'], help: 'Pull a disc back to aim, or cycle discs and fine-tune direction and power before GO.',
      dirs: arrows, buttons: ['a:shoot', 'a:nextDisc', 'a:clearAims', 'a:cancel'], rclick: false,
    },
    brickslide: {
      labels: ['Drag', 'Push arrows'], help: 'Slide a brick directly, or tap it and push with the arrows. Undo takes back a move.',
      dirs: arrows, buttons: ['a:undo'],
    },
    catabolt: {
      labels: ['Turn stick', 'Turn buttons'], help: 'Turn the view while lining up a shot. The buttons also give you Look to cancel a pull, Shop and Fast.',
      stick: false, dirs: sides, buttons: ['a:look', 'a:shop', 'a:fast'], rclick: false,
    },
    tidebound: {
      labels: ['Helm stick', 'Helm arrows'], help: 'Steer with the stick or control direction and sail separately. Keep the other thumb free for broadsides.',
      stick: false, dirs: arrows,
    },
    dyeland: {
      labels: ['Cloth', 'Card marker'], help: 'Drag a card onto the cloth. Card marker gives you the stick in both orientations and cycles cards with arrows.',
      stick: true, rclick: false, buttons: ['a:drop', 'a:turnL', 'a:turnR', 'a:info', 'a:cardPrev', 'a:cardNext'],
    },
    honeycut: {
      labels: ['Draw cut', 'Knife stick'], help: 'Drag to set the cut and lift, or position the knife with the stick, rotate and tap Cut.',
      stick: true, buttons: ['a:cut', 'a:turnL', 'a:turnR', 'a:flip', 'a:again'],
    },
    kindlewyrm: {
      labels: ['Hold to steer', 'Steer buttons'], help: 'Hold the lane to guide the wyrm, or steer left and right while keeping Charm free.',
      dirs: sides,
    },
    creasefall: {
      labels: ['Pages', 'Line picker'], help: 'Tap pages and lines directly, or use the marker, Choose and the three line buttons. Rally during battle.',
      stick: true, buttons: ['a:ok', 'a:rally', 'a:cancel', 'a:fast', 'a:lineB', 'a:lineM', 'a:lineF', 'a:peek'],
    },
    underkeep: {
      labels: ['Shelf', 'Shovel marker'], help: 'Drag shovels or move a marker with the stick. Pick up twice to move or merge. Hold Drop to speed up digging.',
      stick: true, buttons: ['a:pick', 'a:buy', 'a:drop', 'a:melt', 'a:quick', 'a:lookUp', 'a:lookDown'],
    },
    sandjar: {
      labels: ['Tap jars', 'Jar picker'], help: 'Tap or drag between jars, or highlight a jar with arrows and pick it up, pour or put it down.',
      dirs: arrows, buttons: ['a:choose', 'a:drop', 'a:undo'],
    },
    boltbrigade: {
      labels: ['Slide squad', 'Lane buttons'], help: 'Drag the squad across lanes or hold left and right for smaller adjustments.',
      dirs: sides,
    },
    bilgeblade: {
      labels: ['Tap to slash', 'Slash button'], help: 'Drag to aim the blade. A separate Slash button lets you keep aiming during a swing.',
      buttons: ['a:swing', 'a:heavy', 'a:roll', 'a:stab', 'a:fire', 'a:pick', 'a:slow'],
    },
    galaxyships: {
      labels: ['Drag to fire', 'Aim and fire'], help: 'Hold on the battlefield to fire, or drag to aim without firing and hold Fire separately. Special uses the ship’s own ability.',
      tap: 'aim', buttons: ['a:fire', 'a:front', 'a:boost', 'a:auto', 'a:smart'],
    },
    reefkeepers: {
      labels: ['Card tray', 'Cycle cards'], help: 'Tap a card or cycle through ready cards you can afford. Tap the reef to place one. Put down cancels the card or net.',
      buttons: ['a:next', 'a:prev', 'a:net', 'a:cancel', 'a:speed'],
    },
    moonblade: {
      labels: ['Fight stick', 'Fight arrows'], help: 'Use the eight-way stick or hold arrows together for diagonals. Combine a direction with an attack or block.',
      stick: false, dirs: arrows,
    },
    inkknight: {
      labels: ['Run stick', 'Run buttons'], help: 'Move with the stick or hold left and right. Jump while drawing. Tap Rub out to erase the next stroke.',
      stick: false, dirs: sides,
    },
  };
  T.styles = STYLES;
  const alt = () => S().alternate[gid] && STYLES[gid];
  const styleKey = () => (alt() ? 'alt-' : '') + gid;
  const listKey = () => (isTall() && (TUNED[gid] || {}).tallButtons ? 'tall-' : '') + styleKey();
  const dirs = () => (alt() && alt().dirs) || [];
  const flag = (id, key, on) => KP.settings.patch('touch', { [key]: { ...S()[key], [id]: on } });
  T.setFlag = flag;
  // Crossing another square, purchase or draft choice should not spend a second turn by accident.
  T.canSlide = (id) => S().slide[id] ?? !['tictactoe', 'sandjar', 'brickslide', 'dyeland', 'creasefall', 'reefkeepers', 'underkeep', 'banner-war', 'claimfield'].includes(id);
  // (a phone gets its smaller hub before anything is drawn)
  if (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) { const de = typeof document !== 'undefined' && document.documentElement; if (de && de.classList) de.classList.add('touched'); }

  let tick = 0, layer = null, def = null, gid = null, built = false, seen = false, editing = false, sel = null, drawer = null, panel = null;
  const els = new Map(); // element key -> { key, kind, el, code, label, original: label }
  const downAt = new Map(), late = new Set(), owners = new Map();
  const touches = new Map(); // pointer id -> HUD control, independent of the original capture target

  /* ---------- when it is on ---------- */
  const coarse = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  T.wanted = () => { const s = S(); if (!s) return false; const m = s.mode; return m === 'on' || (m === 'auto' && (seen || coarse())); };
  T.active = () => !!def && T.wanted() && !document.body.classList.contains('pad-on');

  /* ---------- pressing things (each press lasts at least one game update) ---------- */
  function press(code) {
    if (!code) return;
    if (code.startsWith('wheel:')) { KP.input.wheel(Number(code.slice(6)) || 0); buzz(); return; }
    const n = owners.get(code) || 0;
    owners.set(code, n + 1);
    if (n) return;
    late.delete(code);
    KP.input.hold(code, true);
    downAt.set(code, tick);
    buzz();
  }
  function lift(code, cancel = false) {
    if (!owners.has(code)) return;
    const n = owners.get(code) - 1;
    if (n) { owners.set(code, n); return; }
    owners.delete(code);
    if (cancel) { KP.input.cancelHold(code); KP.host.touchCancel(code); }
    else if (tick === downAt.get(code)) { late.add(code); return; }
    else KP.input.hold(code, false);
    downAt.delete(code); late.delete(code);
  }
  function cancelAll() {
    for (const c of downAt.keys()) { KP.input.cancelHold(c); KP.host.touchCancel(c); }
    if (pendingDrag && !downAt.has(pendingDrag.code)) KP.host.touchCancel(pendingDrag.code);
    downAt.clear(); late.clear(); owners.clear();
    for (const p of touches.values()) { clearTimeout(p.timer); p.it.el.classList.remove('t-down'); }
    touches.clear(); stickOff(); setArmed(0);
    fingers.clear(); pads.clear(); main = gesture = pendingDrag = null;
  }
  T.cancel = cancelAll;
  function buzz(ms) { if (S().haptics && navigator.vibrate) try { navigator.vibrate(ms || 9); } catch (e) { /* not allowed yet */ } }

  /* ---------- what a game has ---------- */
  const actionList = () => KP.input.actionsFor(gid).filter((a) => a.id !== 'pause');
  const actionIds = () => new Set(actionList().map((a) => a.id));
  function moves() {
    // Controller styles can disable an axis or use it for the cursor. They do not change a phone stick.
    const ids = actionIds(), t = TUNED[gid];
    const m = t && t.moves || ['up', 'down', 'left', 'right'].map((id) => '@' + (gid === 'banner-war' ? 'pan' + id[0].toUpperCase() + id.slice(1) : id));
    return m.map((c) => c && ids.has(c.slice(1)) ? c : null);
  }
  function hasStick() {
    const t = TUNED[gid] || {}, a = alt();
    const enabled = a && a.stick != null ? a.stick : (t.tallStick && isTall() && !bare(t)) || (t.stick !== false && !(t.tallStick === false && isTall()));
    return enabled && moves().some(Boolean);
  }
  function hasWheel() {
    return ['banner-war', 'claimfield', 'galaxyships'].includes(gid);
  }
  // Use the registered action, even if the player moved its desktop binding.
  const mouseAction = (key) => def && def.actions.find((a) => a.keys.includes(key));
  const rightAction = () => mouseAction('Mouse2');
  const pointerCode = (right) => {
    const a = mouseAction(right ? 'Mouse2' : 'Mouse0');
    return a ? '@' + a.id : null;
  };
  function hasRclick() {
    const t = TUNED[gid] || {};
    return !(alt() && alt().rclick === false) && !(t.tallRclick === false && isTall()) && t.rclick !== false && tapMode() === 'click' && !!rightAction();
  }
  T.tapMode = tapMode;
  // (in a game's own menus a finger always clicks, and only ❚❚ and ⋯ are on screen)
  let menu = false;
  const fingerMode = () => (menu ? 'click' : tapMode());
  function setMenu(on) {
    if (on === menu) return;
    menu = on;
    if (layer) layer.classList.toggle('t-menu', on);
    document.body.classList.toggle('t-inmenu', on); // (K11-R: upright, a menu's captions go under the picture, off its buttons)
    if (!editing) cancelAll();
    if (!on) resetView();
    idleKey = ''; idleT = -Infinity;
  }
  function tapMode() { return S().tap[styleKey()] || (alt() && alt().tap) || (TUNED[gid] && TUNED[gid].tap) || 'click'; }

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
  const bare = (t) => !!(t.tallBare && isTall() && !alt() && T.tallOk(gid)); // (K11-U) upright this game has every button on its picture
  // (K11-K) upright, a game with small in-picture buttons gets big copies of them under the picture (tallButtons)
  function buttons() {
    const t = TUNED[gid] || {}, a = alt(), ids = actionIds();
    const base = (a && a.buttons) || (bare(t) ? [] : isTall() && t.tallButtons) || defaultButtons();
    const list = S().buttons[listKey()] || dirs().concat(base);
    return list.filter((b) => b.startsWith('a:') ? ids.has(b.slice(2)) : b.startsWith('k:') && KP.KEY_CODE_RE.test(b.slice(2)));
  }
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
    if (gid === 'tictactoe' && /^a:k[1-9]$/.test(b)) return b.slice(3);
    if (dirs().includes(b) && !['puttsoccer', 'lightline'].includes(gid)) return ['▲', '▼', '◀', '▶'][arrows.indexOf(b)];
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
  let G = null; // the screen shape, worked out again on every layout
  T.tallOk = (id) => { const t = TUNED[id || gid]; return !(t && t.tall === false); };
  function isTall() { return !!def && T.active() && innerHeight > innerWidth * 1.05 && def.width >= def.height && T.tallOk(); }
  T.isTall = () => isTall(); // (K11-K: a game can ask, to make its own readouts bigger upright)
  /* (K11-M) the phone's own edges: the notch, the island and the home bar (env(safe-area-inset-*)). T.fakeInsets = {l,r,t,b}
     stands in for them in a browser that has none, to try a phone's shape. */
  let probe = null;
  function insets() {
    if (T.fakeInsets) return Object.assign({ l: 0, r: 0, t: 0, b: 0 }, T.fakeInsets);
    if (typeof document === 'undefined' || !document.body) return { l: 0, r: 0, t: 0, b: 0 };
    if (!probe) { probe = document.createElement('div'); probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'; document.body.append(probe); }
    const cs = getComputedStyle(probe);
    return { l: parseFloat(cs.paddingLeft) || 0, r: parseFloat(cs.paddingRight) || 0, t: parseFloat(cs.paddingTop) || 0, b: parseFloat(cs.paddingBottom) || 0 };
  }
  T.insets = insets;
  T.full = () => !!def && T.active(); // (K11-W) the canvas covers the whole screen, edge to edge
  // the strip under an upright picture that only ❚❚ and ••• need: low, but clear of the round corners and the home bar
  const strip = (I) => (I.b ? 72 : 56);
  const phoneWide = () => innerWidth > innerHeight * 1.05 && innerHeight <= 540; // (a phone on its side; a tablet keeps the old way)
  // a side column's width: wide enough for a button, wider for the keypad and the builder (K11-L)
  const colW = (right) => { const w = Math.round(KP.clamp(BASE * 1.3 * (S().size / 100), 64, 96)), n = dirs().length;
    const sw = Math.round(KP.clamp(BASE * 1.9 * (S().size / 100), 64, 130)); // (K11-N: a column with a stick is wide enough for a big one)
    if (right) return alt() && gid === 'tictactoe' ? 164 : alt() && gid === 'claimfield' ? 120 : TUNED[gid] && TUNED[gid].aimStick && !alt() ? sw : w;
    return n ? Math.max(w, Math.round(Math.min(BASE + 7, 50) * (n === 2 ? 2 : 3) + 8)) : hasStick() ? sw : w; }; // (arrows: the cross, or two side by side, fit in the left column)
  const BAND = 300; // (upright, while a game draws tall: the controls' own space under the picture, without the home bar)
  // (K11-P) upright, a game with many shortcut buttons gets a taller band, 40px a row of them, so they keep their size
  const gridRows = (id) => { const t = TUNED[id] || {}, n = t.aimStick || alt() || !t.tallButtons ? 0 : t.tallButtons.length - (t.tallButtons.length <= 6 ? t.tallButtons.length : 4); return n > 0 ? Math.ceil(n / 5) : 0; };
  // How much room the host keeps for the controls when it sizes the picture: sideways a column each side, past the notch.
  // (K11-W) a short phone: a slightly lower band, so the picture stays taller than wide
  const band = (I) => Math.max(BAND - 34, Math.min(BAND, Math.floor(innerHeight - I.t - I.b - innerWidth * 1.03)));
  T.reserve = (d, tallW, rows) => {
    if (typeof document !== 'undefined' && document.body) document.body.classList.toggle('t-bare', rows === -1 || rows === -4 || !!(d && !tallW && d.width >= d.height) || !!(d && TUNED[d.id] && TUNED[d.id].capUnder && !alt())); /* (a wide picture leaves lots of room under it) */ // (K11-T: a match with no controls: captions go under the picture there too)
    if (!d || d !== def || !T.active() || d.width < d.height) return null;
    const I = insets();
    if (phoneWide()) { const a = colW(false), b = colW(true), [l, r] = S().leftHanded ? [b, a] : [a, b]; return { x: I.l + I.r + l + r, y: 0, l: I.l + l, r: I.r + r }; } // (left-handed: the columns swap sides)
    // (K11-N) in the game's own menus only ❚❚ and ••• show, so the picture takes nearly all the screen
    if (tallW && innerHeight > innerWidth * 1.05 && T.tallOk(d.id) && TUNED[d.id] && TUNED[d.id].drawTall && !(TUNED[d.id].aimStick && alt()) && !(rows < 0 && KP.host.inMatch && alt())) return { x: 0, y: I.t + (KP.host.inMatch && rows !== -1 ? I.b + (TUNED[d.id].aimStick ? BAND + 40 : band(I) + (rows == null ? gridRows(d.id) : rows) * 40) : strip(I)), tallW: typeof tallW === 'number' ? tallW : TUNED[d.id].drawTall };
    return null;
  };
  function geo() {
    const r = layer.getBoundingClientRect(), cs = getComputedStyle(layer), c = document.getElementById('game-canvas');
    const I0 = insets(), pl = Math.max(I0.l, parseFloat(cs.paddingLeft) || 0), pr = Math.max(I0.r, parseFloat(cs.paddingRight) || 0), pt = Math.max(I0.t, parseFloat(cs.paddingTop) || 0), pb = Math.max(I0.b, parseFloat(cs.paddingBottom) || 0);
    const base = { left: r.left, top: r.top };
    if (isTall() && c) {
      const y = Math.max(pt, c.getBoundingClientRect().bottom - r.top + 6), low = r.height - y < 90; // (low: only the corner buttons' strip)
      return Object.assign(base, { mode: 'tall', x: pl, y, w: Math.max(1, r.width - pl - pr - (low && I0.b ? 10 : 0)), h: Math.max(1, r.height - (low ? I0.b ? 18 : 2 : pb) - y) });
    }
    const cr = c ? c.getBoundingClientRect() : null, bl = cr ? cr.left - r.left - pl : 0, br = cr ? r.right - pr - cr.right : 0; // (K11-M: the columns' own widths, past the notch)
    const bar = Math.min(bl, br), [barL, barR] = S().leftHanded ? [br, bl] : [bl, br]; // (barL / barR: the stick's column and the buttons' one, before a left-handed flip)
    return Object.assign(base, { mode: c && (phoneWide() ? bar >= 44 : bar >= 56) ? 'bar' : 'wide', x: pl, y: pt,
      w: Math.max(1, r.width - pl - pr), h: Math.max(1, r.height - pt - pb), bar, barL, barR });
  }
  function safe() { return G || (G = geo()); }
  const pre = () => (alt() ? 'alt:' : '') + (safe().mode === 'wide' ? '' : safe().mode === 'bar' ? 'bar2:' : safe().mode + ':'); // (K11-M: the side columns are new, so spots moved in the old bars start fresh)
  // Work in safe CSS pixels. Store only manual adjustments, in the original 0..1000 units.
  function homesNow(g) {
    const homes = {}, tall = g.mode === 'tall', { w, h } = g;
    const set = (key, x, y, width, height = width) => {
      homes[key] = [x * 1000 / w, y * 1000 / h, 100, 0, width, height];
    };
    const unit = Math.round(BASE * S().size / 100);
    const bar = g.mode === 'bar', aim = els.has('aim'), cap = bar ? g.bar - 6 : Infinity; // (K11-M: in a side column, never wider than it)
    const small = Math.min(cap, KP.clamp(unit, 36, 44)), top = small / 2 + 4, gap = small + 6;
    const edge = tall ? top : KP.clamp(g.bar / 2, top, 64);
    set('pause', w - edge, top, small);
    set('more', w - edge - (tall ? gap : 0), top + (tall ? 0 : gap), small);
    set('zin', edge, top, small);
    set('zout', edge + (tall ? gap : 0), top + (tall ? 0 : gap), small);
    const keys = buttons(), ds = dirs(), list = keys.filter((k) => !ds.includes(k)).map((k) => 'b:' + k);
    if (hasRclick()) list.push('rclick');
    const button = Math.min(cap, tall ? 68 : 58, Math.round(unit * (tall ? 1.2 : 1)));
    const stick = Math.min(Math.round(button * 2.1 * 1.5), w * (tall && aim ? .42 : .45), h * .42); // (K11-N: half as big again; two sticks upright: the buttons go in a row above them)
    const rest = tall || S().stick === 'fixed' ? stick : bar ? Math.min(stick, (g.barL || g.bar) - 4) : Math.min(stick, Math.max(50, g.bar - 8)); // (one size, touched or not)
    const sx = tall ? w * (aim ? .225 : .25) : Math.max(edge, rest / 2 + 4), sy = h - (tall ? Math.min(104, h * .23) : rest / 2 + 14);
    set('stick', sx, sy, rest);
    if (aim) { const ar = bar ? Math.min(stick, (g.barR || g.bar) - 4) : rest; set('aim', tall ? w * .775 : w - Math.max((g.barR || g.bar) / 2, ar / 2 + 4), sy, ar); }
    if (bar) homes.stick[0] = Math.max((g.barL || g.bar) / 2, rest / 2 + 4) * 1000 / w; // (K11-M: the aim stick, bottom right)
    if (ds.length) {
      const side = ds.length === 2;
      const step = Math.min(button + 7, (tall ? w / 2 : bar ? g.barL - 6 : w * .32) / (side ? 2 : 3), (h - 55) / 3);
      const x = bar ? g.barL / 2 : (side ? 1 : 1.5) * step + (tall ? 1 : 4), y = h - (side ? 1 : 1.5) * step - 8; // (K11-M: sideways on a phone, in the middle of the left column)
      const points = side ? [[-.5, 0], [.5, 0]] : [[0, -1], [0, 1], [-1, 0], [1, 0]];
      ds.forEach((key, i) => set('b:' + key, x + step * points[i][0], y + step * points[i][1], step - 5));
    }
    // A keypad always matches the board, including for left-handed players.
    if (gid === 'tictactoe' && alt()) {
      const step = Math.min(button + 8, tall ? 80 : 52, (h - 106) / 3, w / 4);
      const x = tall ? w / 2 : w - 1.5 * step - 6, y = tall ? h * .6 : h - 1.5 * step - 6;
      list.forEach((key, i) => set(key, x + (i % 3 - 1) * step, y + (Math.floor(i / 3) - 1) * step, step - 6));
    } else if (tall && !aim && list.length && list.length <= 2 && h < 230 && h > 100) { // (K11-U) a low strip: one or two wide buttons under the corner ones
      const y0 = small + 10, bh = Math.min(76, h - y0 - 6);
      list.forEach((key, i) => set(key, w * (i + .5) / list.length, y0 + bh / 2, w / list.length - 12, bh));
      g.padStart = 54; g.padEnd = h;
    } else if (tall) {
      // A stable thumb cluster below a grid of unit, upgrade or card shortcuts.
      const main = list.length <= 6 ? list.length : 4;
      const rows = Math.ceil(main / 2), dy = Math.min(button + 10, (h - 60) / Math.max(1, rows), h * (rows > 2 ? .17 : .21));
      const dx = Math.min(w * (aim ? .2 : .23), button + 15), d = Math.min(button, dx - 6, dy - 6);
      const bottom = h - dy / 2 - 8;
      const rowY = sy - stick / 2 - d / 2 - 10; // (K11-N: two sticks: the first buttons in one row, just above them)
      if (aim) list.slice(0, main).forEach((key, i) => set(key, w / 2 + (i + .5 - main / 2) * Math.min(w / main, d + 14), rowY, d));
      else list.slice(0, main).forEach((key, i) => set(key, w * (aim ? .5 : .76) + (i % 2 ? -.5 : .5) * dx, bottom - Math.floor(i / 2) * dy, d)); // (two sticks: the buttons sit between them)
      const extras = list.slice(main).filter((key) => editing || !idleNow.has(key.startsWith('b:k:') ? key.slice(2) : key.slice(4)) || els.get(key)?.el.classList.contains('t-down'));
      const cols = Math.min(5, Math.max(3, Math.floor(w / (extras.length > 12 ? 64 : 69))), Math.max(1, extras.length));
      const n = Math.ceil(extras.length / cols);
      const stop = aim ? rowY - d / 2 - 6 : Math.min(h - dy * rows - 12, hasStick() ? h - Math.min(104, h * .23) - stick / 2 - 6 : h);
      const pitch = Math.min(58, (stop - 54) / Math.max(1, n));
      extras.forEach((key, i) => {
        const row = Math.floor(i / cols), count = Math.min(cols, extras.length - row * cols);
        set(key, w / 2 + (i % cols + .5 - count / 2) * w / cols, 54 + (row + .5) * pitch,
          Math.min(104, w / cols - 6), Math.min(50, pitch - 5));
      });
      g.padStart = 54 + n * pitch;
      g.padEnd = stop - 8;
    } else {
      const builder = gid === 'claimfield' && alt();
      const room = h - 2 * gap - 8, n = Math.min(list.length, Math.max(1, Math.floor(room / (builder ? 42 : 48))));
      const pitch = Math.min(button + 8, room / Math.max(1, n)), d = Math.min(button, pitch - (builder ? 3 : 5));
      if (builder) {
        // The map and walk shortcuts fit above the stick, away from the minimap.
        for (const [i, key] of ['b:k:Backspace', 'rclick'].entries()) {
          if (!list.includes(key)) continue;
          list.splice(list.indexOf(key), 1);
          set(key, edge, 2 * gap + (i + .5) * 50, 44);
        }
      }
      if (bar && !builder) { // (K11-M) sideways on a phone: the right column, then the left one; never a second column on the picture
        const ex = w - Math.max((g.barR || g.bar) / 2, d / 2 + 4), lx = Math.max((g.barL || g.bar) / 2, d / 2 + 4), dTop = ds.length ? h - (ds.length === 2 ? 2 : 3) * Math.min(button + 7, (g.barL - 6) / (ds.length === 2 ? 2 : 3)) - 14 : h;
        const rTop = 2 * gap + 4, rBot = aim ? sy - rest / 2 - 6 : h - 5, lTop = els.has('zin') ? 2 * gap + 4 : 4, lBot = Math.min(dTop, hasStick() ? sy - rest / 2 - 6 : h - 5);
        const p2 = Math.min(button + 8, Math.max(d + 4, 40)), nR = Math.max(0, Math.floor((rBot - rTop) / p2)), nL = Math.max(0, Math.floor((lBot - lTop) / p2));
        list.forEach((key, i) => { if (i < nR) set(key, ex, rBot - (i + .5) * p2, Math.min(d, p2 - 5)); else if (i - nR < nL) set(key, lx, lBot - (i - nR + .5) * p2, Math.min(d, p2 - 5)); else set(key, ex, rBot - (i % Math.max(1, nR) + .5) * p2, Math.min(d, p2 - 5)); });
      } else list.forEach((key, i) => set(key, w - Math.max(edge, d / 2 + 4) - Math.floor(i / n) * (d + 7), h - 5 - (i % n + .5) * pitch, d));
    }
    return homes;
  }
  function place(key) {
    const s = safe(), L = S().layouts[gid] || {};
    const l = L[pre() + key];
    if (!s.homes) s.homes = homesNow(s);
    const p = s.homes[key] || [500, 500, 100, 1, BASE, BASE];
    return l ? l.concat(p.slice(4)) : p;
  }
  function savePlace(key, v) {
    const all = KP.clone(S().layouts), g = Object.assign({}, all[gid]);
    g[pre() + key] = v.slice(0, 4).map((n, i) => (i < 2 ? Math.round(KP.clamp(n, 0, 1000)) : n));
    all[gid] = g;
    KP.settings.patch('touch', { layouts: all });
  }
  const flipX = (x) => (S().leftHanded ? 1000 - x : x);

  function position(it) {
    if ((stk && stk.it === it) || (ast && ast.it === it)) return;
    const s = safe(), p = place(it.key), width = Math.round(p[4] * p[2] / 100), ht = Math.round(p[5] * p[2] / 100);
    const pill = width !== ht, spatial = dirs().includes(it.key.slice(2)) || (gid === 'tictactoe' && it.kind === 'btn');
    let u = flipX(p[0]);
    // Move the group as a whole without reversing left/right or keypad numbers.
    if (spatial && S().leftHanded && !S().layouts[gid]?.[pre() + it.key]) {
      const group = dirs().length ? dirs() : buttons();
      const mid = group.reduce((x, b) => x + s.homes['b:' + b][0], 0) / group.length;
      u = 1000 - mid * 2 + p[0];
    }
    const x = s.x + KP.clamp(u * s.w / 1000, width / 2 + 2, s.w - width / 2 - 2);
    const y = s.y + KP.clamp(p[1] * s.h / 1000, ht / 2 + 2, s.h - ht / 2 - 2);
    Object.assign(it.el.style, { width: width + 'px', height: ht + 'px', left: Math.round(x - width / 2) + 'px',
      top: Math.round(y - ht / 2) + 'px', fontSize: (pill ? 12 : Math.max(width < 46 && /\w{6}/.test(it.label) ? 8 : 9, Math.round(width * (it.kind === 'small' || it.label.length === 1 ? .36 : .19)))) + 'px' });
    it.el.classList.toggle('t-pill', pill);
    it.cx = x; it.cy = y; it.r = width / 2;
    it.el.classList.toggle('t-hidden', !!p[3]);
    if (it.kind === 'stick') it.knob.style.transform = 'translate(-50%,-50%)';
  }
  let builtTall = null;
  function layoutAll() {
    if (!layer || !def || !built) return;
    G = null;
    const tall = isTall();
    if (built && builtTall !== tall) { build(); return; }
    document.body.classList.toggle('t-tall', tall);
    layer.classList.toggle('t-tall', tall);
    layer.style.setProperty('--t-op', String(S().opacity / 100));
    layer.classList.toggle('t-nolabels', !S().labels);
    for (const it of els.values()) position(it);
    if (tall) {
      const s = safe(); if (!s.homes) s.homes = homesNow(s);
      document.body.style.setProperty('--t-picture', s.y + 'px');
      document.body.style.setProperty('--t-cap', (s.padStart > 54 && s.padEnd - s.padStart > 60 ? Math.round(s.padStart + 4) : 4) + 'px'); // (K11-T: a match's captions go under the row of shortcuts, not over its words)
    }
    padBox(tall);
  }

  /* ---------- building the HUD for a game ---------- */
  function add(key, kind, label, code, extra) {
    const el = h('div', { class: 't-el t-' + kind, 'data-key': key, role: 'button', 'aria-label': label });
    if (kind === 'stick') { el.append(extra.knob = h('div', { class: 't-knob' })); }
    else el.append(h('span', { class: 't-lab' }, label));
    const it = Object.assign({ key, kind, el, code, label, original: label }, extra || {});
    els.set(key, it);
    layer.append(el);
    el.addEventListener('pointerdown', (e) => onElDown(e, it));
    return it;
  }
  function build() {
    if (!def || !layer) return;
    cancelAll();
    layer.replaceChildren(); els.clear();
    if (hasStick()) add('stick', 'stick', 'Move stick', null, { knob: null });
    if (TUNED[gid] && TUNED[gid].aimStick && !alt()) add('aim', 'stick', 'Aim stick', null, { knob: null, aim: true }); // (K11-M: push it a way to aim and shoot that way)
    add('pause', 'small', '❚❚', null, { fn: () => { if (KP.host.paused) KP.host.resume(); else KP.host.pause(); } });
    add('more', 'small', '•••', null, { fn: openDrawer });
    if (hasWheel() && !(TUNED[gid] && TUNED[gid].wheel === false)) { const w = TUNED[gid] && TUNED[gid].wheel; if (w) { add('zin', 'btn', w[0], 'wheel:-1'); add('zout', 'btn', w[1], 'wheel:1'); } else { add('zin', 'small', '＋', 'wheel:-1'); add('zout', 'small', '－', 'wheel:1'); } }
    if (hasRclick()) { const ra = rightAction(); add('rclick', 'btn', nameOf('a:' + ra.id), null, { toggle: true }); }
    const bl = buttons(), names = bl.map(nameOf);
    bl.forEach((b, i) => add('b:' + b, 'btn', names.indexOf(names[i]) !== i || names.lastIndexOf(names[i]) !== i ? pretty(b.slice(2)) : names[i], codeOf(b)));
    built = true; idleKey = ''; idleNow.clear(); idleT = -Infinity; builtTall = isTall();
    layoutAll();
    show();
  }
  function show() {
    if (!layer) return;
    const on = T.active();
    if (document.body.classList.contains('touch-on') !== on) {
      document.body.classList.toggle('touch-on', on);
      KP.host.fit();
    }
    layer.hidden = !on || (!editing && (KP.host.paused || KP.host.ended));
    if (!on) document.body.classList.remove('t-tall');
    if (on && !layer.hidden) layoutAll(); // (sizes can only be measured once it shows)
    rotateCheck();
  }

  /* ---------- buttons and the stick ---------- */
  let rArmed = 0; // 0 off, 1 the next touch, 2 kept on
  function setArmed(n) { rArmed = n; const it = els.get('rclick'); if (it) { it.el.classList.toggle('t-on', n > 0); it.el.classList.toggle('t-lock', n === 2); } }

  function onElDown(e, it) {
    e.preventDefault(); e.stopPropagation();
    seen = true;
    if (editing) { editDown(e, it); return; }
    if (KP.host.paused || KP.host.ended || !T.active()) return;
    try { it.el.setPointerCapture(e.pointerId); } catch (err) { /* window listeners still release it */ }
    if (it.kind === 'stick') { if (it.aim) aimDown(e, it); else if (!stk) stickDown(e, it); return; }
    if (it.toggle && [...touches.values()].some((p) => p.it === it)) return;
    const p = { it, armed: rArmed };
    touches.set(e.pointerId, p);
    it.el.classList.add('t-down');
    if (it.fn) { buzz(); it.fn(); return; }
    if (it.toggle) {
      buzz();
      p.timer = setTimeout(() => { p.lock = true; setArmed(2); buzz(25); }, 450);
    } else press(it.code);
  }
  function unhighlight(it) {
    if (![...touches.values()].some((p) => p.it === it)) {
      it.el.classList.remove('t-down');
      if (idleNow.size) idleKey = '';
    }
  }
  function hudMove(e) {
    if (stk && stk.id === e.pointerId) { stickMove(e); return true; }
    if (ast && ast.id === e.pointerId) { aimMove(e); return true; }
    const p = touches.get(e.pointerId);
    if (!p) return false;
    if (!T.canSlide(gid) || !p.it.code || p.it.kind !== 'btn') return true;
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('#touch-layer .t-btn');
    const nx = el && els.get(el.dataset.key);
    if (nx && nx.code && nx !== p.it) {
      const prev = p.it;
      p.it = nx; unhighlight(prev); lift(prev.code);
      nx.el.classList.add('t-down'); press(nx.code);
    }
    return true;
  }
  function hudUp(e, cancel) {
    if (stk && stk.id === e.pointerId) { stickOff(cancel); return true; }
    if (ast && ast.id === e.pointerId) { aimOff(); return true; }
    const p = touches.get(e.pointerId);
    if (!p) return false;
    touches.delete(e.pointerId);
    clearTimeout(p.timer); unhighlight(p.it);
    if (p.it.toggle) {
      if (cancel) setArmed(p.armed);
      else if (!p.lock) setArmed(rArmed ? 0 : 1);
    } else lift(p.it.code, cancel);
    return true;
  }

  let stk = null; // { id, it, ox, oy, held: Set }
  function stickDown(e, it) {
    const float = S().stick === 'float';
    stk = { id: e.pointerId, it, ox: float ? e.clientX : it.cx + safe().left, oy: float ? e.clientY : it.cy + safe().top, held: new Set(), four: -1 };
    if (float) { const s = safe(); it.el.style.left = (e.clientX - s.left - it.r) + 'px'; it.el.style.top = (e.clientY - s.top - it.r) + 'px'; }
    it.el.classList.add('t-down');
    stickMove(e);
  }
  function stickMove(e) {
    const it = stk.it, R = Math.max(it.r * 0.85, 34); // (K11-M: the thumb's travel does not shrink with a small stick)
    let dx = e.clientX - stk.ox, dy = e.clientY - stk.oy;
    const L = Math.hypot(dx, dy);
    if (L > R * 1.6 && S().stick === 'float') { // (K11-I: the floating stick follows a thumb that runs off it, so it never feels stuck)
      const k = (L - R * 1.6) / L; stk.ox += dx * k; stk.oy += dy * k; dx = e.clientX - stk.ox; dy = e.clientY - stk.oy;
      const s = safe(); it.el.style.left = (stk.ox - s.left - it.r) + 'px'; it.el.style.top = (stk.oy - s.top - it.r) + 'px';
    }
    { const l = Math.hypot(dx, dy); if (l > R) { dx *= R / l; dy *= R / l; } }
    it.knob.style.transform = 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px))';
    const x = dx / R, y = dy / R, m = moves(), want = new Set();
    if (def.padStick === 4 || ['creasefall', 'underkeep', 'dyeland'].includes(gid)) { stk.four = KP.PAD.four(x, y, stk.four); if (stk.four >= 0 && m[stk.four]) want.add(m[stk.four]); }
    else { const k = 0.38; if (y < -k && m[0]) want.add(m[0]); if (y > k && m[1]) want.add(m[1]); if (x < -k && m[2]) want.add(m[2]); if (x > k && m[3]) want.add(m[3]); }
    for (const c of stk.held) if (!want.has(c)) { lift(c); stk.held.delete(c); }
    for (const c of want) if (!stk.held.has(c)) { press(c); stk.held.add(c); }
  }
  /* ---------- (K11-M) the aim stick: a second stick, for its own thumb; the game is told the way (inst.touchAim) ---------- */
  let ast = null; // { id, it, ox, oy, on }
  function aimDown(e, it) {
    if (ast) return;
    const float = S().stick === 'float';
    ast = { id: e.pointerId, it, ox: float ? e.clientX : it.cx + safe().left, oy: float ? e.clientY : it.cy + safe().top, on: false };
    if (float) { const s = safe(); it.el.style.left = (e.clientX - s.left - it.r) + 'px'; it.el.style.top = (e.clientY - s.top - it.r) + 'px'; }
    it.el.classList.add('t-down');
    aimMove(e);
  }
  function aimMove(e) {
    const it = ast.it, R = Math.max(it.r * 0.85, 34);
    let dx = e.clientX - ast.ox, dy = e.clientY - ast.oy; const L = Math.hypot(dx, dy);
    if (L > R * 1.6 && S().stick === 'float') { const k = (L - R * 1.6) / L; ast.ox += dx * k; ast.oy += dy * k; dx = e.clientX - ast.ox; dy = e.clientY - ast.oy; const s = safe(); it.el.style.left = (ast.ox - s.left - it.r) + 'px'; it.el.style.top = (ast.oy - s.top - it.r) + 'px'; }
    const l = Math.hypot(dx, dy); if (l > R) { dx *= R / l; dy *= R / l; }
    it.knob.style.transform = 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px))';
    const on = Math.hypot(dx, dy) > R * 0.3; // (a little push aims and shoots; the middle does nothing)
    if (on || ast.on) KP.host.touchAim(dx / R, dy / R, on);
    if (on && !ast.on) buzz(8);
    ast.on = on;
  }
  function aimOff() {
    if (!ast) return;
    const it = ast.it; ast = null;
    KP.host.touchAim(0, 0, false);
    it.el.classList.remove('t-down'); position(it);
  }
  T.aimOff = aimOff;
  function stickOff(cancel = false) {
    aimOff();
    if (!stk) return;
    for (const c of stk.held) lift(c, cancel);
    const it = stk.it; stk = null;
    it.el.classList.remove('t-down');
    position(it);
  }

  /* ---------- a finger on the game ---------- */
  const fingers = new Map(); // pointerId -> { x, y, sx, sy, t }
  let main = null, gesture = null, pendingDrag = null;
  T.pointing = () => !!(main && !main.dead || pendingDrag);
  function toGame(cx, cy) {
    const c = document.getElementById('game-canvas'); if (!c || !def) return null;
    const r = c.getBoundingClientRect();
    const v = (KP.host && KP.host.view) || { w: def.width, h: def.height }; // (K11-M: the picture can change shape)
    return { x: KP.clamp((cx - r.left) / r.width, 0, 1) * v.w, y: KP.clamp((cy - r.top) / r.height, 0, 1) * v.h };
  }
  function aimAt(cx, cy) { const p = toGame(cx, cy); if (!p) return; const m = KP.input.mouse; KP.input.point(p.x, p.y, p.x - m.x, p.y - m.y); }
  const onGame = (t) => !!t && !!def && (t.id === 'game-canvas' || t.classList.contains('game-stage') || t.classList.contains('game-canvas-3d'));

  function gameDown(e) {
    if (!seen && e.pointerType === 'touch') seeTouch();
    if (e.pointerType === 'mouse' || !onGame(e.target) || !T.active() || editing || KP.host.paused || KP.host.ended) return;
    if (layer.hidden) show(); // a paired controller may have just yielded to a finger
    if (safe().mode !== 'wide' && !menu) { // (K11-J: off the picture is the controls' space: upright under it, sideways the bars)
      const c = document.getElementById('game-canvas'), r = c && c.getBoundingClientRect(), tall = safe().mode === 'tall';
      if (r && (tall ? e.clientY > r.bottom : e.clientX < r.left || e.clientX > r.right)) {
        e.preventDefault();
        const g = safe(), padTop = tall && layer.querySelector('.t-pad') && e.clientY >= g.top + g.y + g.padStart && e.clientY < g.top + g.y + g.padEnd;
        if (padTop) { e = padEv(e); pads.add(e.pointerId); } // (upright aim games: the top half of that space is a trackpad for the picture)
        const ai = els.get('aim'), half = ai ? 0.5 : 0.55, onRight = S().leftHanded ? e.clientX < (tall ? innerWidth * 0.5 : r.left) : e.clientX > (tall ? innerWidth * 0.5 : r.right);
        if (!padTop && ai && !ast && onRight && S().stick === 'float' && !ai.el.classList.contains('t-hidden') && (!tall || e.clientY > g.top + g.y + g.h * 0.35)) { try { ai.el.setPointerCapture(e.pointerId); } catch (err) { /* */ } aimDown(e, ai); return; } // (K11-M: a thumb on the right is the aim stick)
        const st = els.get('stick'), lefty = !padTop && S().leftHanded ? e.clientX > (tall ? innerWidth * (1 - half) : r.right) : e.clientX < (tall ? innerWidth * half : r.left);
        if (!padTop && st && !stk && lefty && S().stick === 'float' && !st.el.classList.contains('t-hidden')) { try { st.el.setPointerCapture(e.pointerId); } catch (err) { /* */ } stickDown(e, st); return; } // (a thumb anywhere there is the stick)
        if (!padTop) return;
      }
    }
    e.preventDefault(); // (no copied mouse events after this)
    seen = true;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() });
    try { e.target.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
    if (fingers.size === 1) {
      pendingDrag = null;
      const btn = pointerCode(!!rArmed);
      if (rArmed === 1) setArmed(0);
      main = { id: e.pointerId, btn, pressed: false, t: performance.now(), wait: (hasWheel() || menu) && btn === pointerCode(false) };
      aimAt(e.clientX, e.clientY);
      if (fingerMode() === 'click' && !main.wait) { press(main.btn); main.pressed = true; }
    } else if (fingers.size === 2 && !gesture) {
      if (main && main.pressed) lift(main.btn, true);
      if (main) main.dead = true;
      const [a, b] = [...fingers.values()];
      gesture = { d: Math.hypot(a.x - b.x, a.y - b.y), acc: 0, t: performance.now(), moved: false, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, view: menu };
    }
  }
  function padBox(tall) { // (a faint frame shows where the trackpad is)
    let el = layer.querySelector('.t-pad');
    const want = tall && !!def && tapMode() === 'aim' && (TUNED[gid] || {}).pad !== false && safe().padEnd - safe().padStart >= 80;
    if (!want) { if (el) el.remove(); return; }
    if (!el) { el = h('div', { class: 't-pad' }, h('span', {}, 'Aim here')); layer.prepend(el); }
    const g = safe();
    Object.assign(el.style, { left: '8px', top: (g.y + g.padStart) + 'px', width: (layer.getBoundingClientRect().width - 16) + 'px', height: (g.padEnd - g.padStart) + 'px' });
  }
  // (K11-J) the trackpad: the space under the picture, right of the stick, stands for the whole picture
  const pads = new Set();
  function padEv(e) {
    const c = document.getElementById('game-canvas').getBoundingClientRect(), g = safe(), x0 = g.left + 8, y0 = g.top + g.y + g.padStart, w = innerWidth - 16, hh = g.padEnd - g.padStart; // (the same box the frame shows)
    const u = KP.clamp((e.clientX - x0) / Math.max(1, w), 0, 1), v = KP.clamp((e.clientY - y0) / Math.max(1, hh), 0, 1);
    return { type: e.type, pointerId: e.pointerId, pointerType: e.pointerType, target: e.target, preventDefault: () => e.preventDefault(), clientX: c.left + u * c.width, clientY: c.top + v * c.height };
  }
  function gameMove(e) {
    if (hudMove(e)) return;
    if (pads.has(e.pointerId)) e = padEv(e);
    const f = fingers.get(e.pointerId); if (!f) return;
    f.x = e.clientX; f.y = e.clientY;
    if (gesture && fingers.size >= 2) {
      const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (Math.hypot(f.x - f.sx, f.y - f.sy) > 10) gesture.moved = true;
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
      if (main.wait && !main.pressed && Math.hypot(f.x - f.sx, f.y - f.sy) > 9 && fingerMode() === 'click') {
        press(main.btn); main.pressed = true;
      }
      // Preserve the original grab point until one update has seen it.
      if (main.pressed && downAt.get(main.btn) === tick) { aimAt(f.sx, f.sy); main.move = true; }
      else aimAt(e.clientX, e.clientY);
    }
  }
  function gameUp(e) {
    const cancel = e.type !== 'pointerup';
    if (hudUp(e, cancel)) return;
    if (pads.has(e.pointerId)) { if (!cancel) e = padEv(e); pads.delete(e.pointerId); }
    const f = fingers.get(e.pointerId); if (!f) return;
    fingers.delete(e.pointerId);
    const now = performance.now();
    if (gesture) {
      if (cancel) gesture.moved = true;
      if (!fingers.size) {
        const code = pointerCode(true);
        if (code && !gesture.moved && now - gesture.t < 320) {
          aimAt(gesture.mx, gesture.my);
          press(code); lift(code);
          pendingDrag = { code, x: gesture.mx, y: gesture.my, until: tick + 2 };
        }
        gesture = null; main = null;
      }
      return;
    }
    if (!main || main.id !== e.pointerId) return;
    const quick = now - main.t < 260 && Math.hypot(e.clientX - f.sx, e.clientY - f.sy) < 14;
    if (!cancel && !main.dead && (main.pressed || quick || fingerMode() === 'click')) {
      if (!main.pressed) press(main.btn);
      // If the whole stroke happened between ticks, give the game both endpoints in order.
      const fast = downAt.get(main.btn) === tick;
      aimAt(fast ? f.sx : e.clientX, fast ? f.sy : e.clientY);
      const stroke = fast && Math.hypot(e.clientX - f.sx, e.clientY - f.sy) > 4;
      pendingDrag = { code: main.btn, x: e.clientX, y: e.clientY, until: tick + (fast ? 2 : 1), stroke };
      lift(main.btn);
    } else if (main.pressed) lift(main.btn, true);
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
    if (safe().mode === 'tall' && buttons().length > 6 && (was !== [...ids].sort().join() || ids.size)) layoutAll();
    for (const it of els.values()) {
      const id = it.key.startsWith('b:a:') ? it.key.slice(4) : it.key.startsWith('b:k:') ? it.key.slice(2) : it.key === 'rclick' ? (rightAction() || {}).id : null;
      const label = nm && id && nm[id] || it.original;
      if (label !== it.label) {
        it.label = label; it.el.setAttribute('aria-label', label);
        const lab = it.el.querySelector('.t-lab'); if (lab) lab.textContent = label;
      } // (K11-J: the game can rename a button for the moment)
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
      if (hasStick() && moves().includes('@' + a.id)) continue;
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
    idleKey = ''; layoutAll(); show();
  }
  function editDown(e, it) {
    sel = it.key;
    for (const x of els.values()) x.el.classList.toggle('t-sel', x === it);
    const s = safe(), p = place(it.key).slice(), ox = e.clientX, oy = e.clientY;
    p[0] = flipX((it.cx - s.x) / s.w * 1000);
    try { it.el.setPointerCapture(e.pointerId); } catch (err) { /* */ }
    const mv = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      const nx = p[0] + ((S().leftHanded ? -1 : 1) * (ev.clientX - ox) / s.w) * 1000, ny = p[1] + ((ev.clientY - oy) / s.h) * 1000;
      it._tmp = [KP.clamp(nx, 0, 1000), KP.clamp(ny, 0, 1000), p[2], p[3]];
      it.el.style.left = (it.cx - it.r + ev.clientX - ox) + 'px';
      it.el.style.top = (it.cy - it.el.offsetHeight / 2 + ev.clientY - oy) + 'px';
    };
    const up = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      it.el.removeEventListener('pointermove', mv);
      for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) it.el.removeEventListener(event, up);
      if (editing && it._tmp && ev.type === 'pointerup') savePlace(it.key, it._tmp);
      it._tmp = null; layoutAll(); drawPanel();
    };
    it.el.addEventListener('pointermove', mv);
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) it.el.addEventListener(event, up);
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
    const remove = () => { const l = buttons().filter((b) => 'b:' + b !== it.key); KP.settings.patch('touch', { buttons: Object.assign({}, S().buttons, { [listKey()]: l }) }); sel = null; build(); drawPanel(); };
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
        STYLES[gid] ? seg('Layout', !!alt(), STYLES[gid].labels.map((label, i) => [!!i, label]), (v) => { sel = null; flag(gid, 'alternate', v); }) : null,
        buttons().length > 1 ? seg('Button slides', T.canSlide(gid), [[false, 'Hold first'], [true, 'Switch']], (v) => flag(gid, 'slide', v)) : null,
        hasStick() ? seg('Stick', S().stick, [['float', 'Follows thumb'], ['fixed', 'Stays put']], (v) => set({ stick: v })) : null,
        seg('Finger on game', tapMode(), [['click', 'Clicks'], ['aim', 'Aims (tap clicks)']], (v) => { set({ tap: Object.assign({}, S().tap, { [styleKey()]: v }) }); build(); }),
        seg('Hand', S().leftHanded ? 'l' : 'r', [['r', 'Right'], ['l', 'Left']], (v) => set({ leftHanded: v === 'l' })),
        seg('Labels', S().labels, [[true, 'On'], [false, 'Off']], (v) => set({ labels: v })),
        navigator.vibrate ? seg('Buzz', S().haptics, [[true, 'On'], [false, 'Off']], (v) => set({ haptics: v })) : null),
      h('div', { class: 't-row t-wrap' },
        h('button', { type: 'button', class: 'btn small', onclick: () => addList() }, '＋ Add a button'),
        h('button', { type: 'button', class: 'btn small', onclick: () => { const L = KP.clone(S().layouts), B = KP.clone(S().buttons), P = KP.clone(S().tap); delete L[gid]; for (const k of [gid, 'alt-' + gid]) { delete B[k]; delete B['tall-' + k]; delete P[k]; }
          const { [gid]: a, ...alternate } = S().alternate, { [gid]: s, ...slide } = S().slide;
          KP.settings.patch('touch', { layouts: L, buttons: B, tap: P, alternate, slide }); sel = null; build(); drawPanel(); } }, '↺ Reset this game'),
        seg('Touch controls', S().mode, [['auto', 'Auto'], ['on', 'Always'], ['off', 'Off']], (v) => { set({ mode: v }); show(); if (v === 'off') stopEdit(); })));
    layer.parentNode.append(panel);
  }
  function addList() {
    const limit = listKey().startsWith('tall-') ? 24 : 16;
    const have = new Set(buttons()), mv = new Set(moves().filter(Boolean));
    const list = h('div', { class: 't-grid' });
    for (const a of actionList()) {
      const k = 'a:' + a.id; if (hasStick() && mv.has('@' + a.id)) continue;
      list.append(h('button', { type: 'button', class: 'btn small' + (have.has(k) ? ' primary' : ''), onclick: () => {
        const l = buttons(); const i = l.indexOf(k); if (i >= 0) l.splice(i, 1); else l.push(k);
        KP.settings.patch('touch', { buttons: Object.assign({}, S().buttons, { [listKey()]: l.slice(0, limit) }) });
        build(); addList();
      } }, (have.has(k) ? '✓ ' : '') + a.label));
    }
    if (panel) panel.remove();
    panel = h('div', { class: 't-panel panel' + (panelBottom ? ' t-bottom' : '') },
      h('div', { class: 't-row' }, h('strong', {}, 'Buttons on screen (tap to add or take off, up to ' + limit + ')'), h('button', { type: 'button', class: 'btn small primary', onclick: drawPanel }, '✓ Back')),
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
  function seeTouch() {
    if (seen) return;
    seen = true;
    document.documentElement.classList.add('touched');
    if (def && !built && T.wanted()) build();
    else show();
  }
  T.init = function () {
    const screenEl = document.getElementById('game-screen');
    layer = h('div', { id: 'touch-layer', hidden: true });
    screenEl.append(layer);
    KP.loop.add({ update() {
      tick++;
      if (main && main.move && !main.dead && tick > downAt.get(main.btn) + 1) {
        const point = fingers.get(main.id);
        if (point) aimAt(point.x, point.y);
        main.move = false;
      }
      if (pendingDrag && tick === pendingDrag.until && !main) aimAt(pendingDrag.x, pendingDrag.y);
      if (pendingDrag && tick > pendingDrag.until) pendingDrag = null;
      for (const c of late) {
        if (tick < downAt.get(c) + 2) continue;
        // Continuous drags (e.g. Brickslide) read the end position while still held.
        if (pendingDrag?.stroke && pendingDrag.code === c && tick === pendingDrag.until) continue;
        late.delete(c); KP.input.hold(c, false); downAt.delete(c);
      }
    } });
    KP.loop.early(() => {
      if (!def || editing) return;
      setMenu(!KP.host.inMatch);
      const hide = !T.active() || KP.host.paused || KP.host.ended;
      if (layer.hidden !== hide) { if (hide) { cancelAll(); closeDrawer(); } show(); }
      if (!hide) { waitCheck(); idleCheck(); }
    });
    window.addEventListener('pointerdown', gameDown, { capture: true, passive: false });
    window.addEventListener('pointermove', gameMove, { capture: true, passive: true });
    window.addEventListener('pointerup', gameUp, true);
    window.addEventListener('pointercancel', gameUp, true);
    window.addEventListener('lostpointercapture', gameUp, true);
    window.addEventListener('blur', cancelAll);
    KP.on('hidden', cancelAll);
    // the first touch anywhere turns Auto on, even on a laptop with a touch screen
    window.addEventListener('touchstart', seeTouch, { capture: true, passive: true });
    let wasWide = innerWidth >= innerHeight;
    window.addEventListener('resize', () => {
      const wide = innerWidth >= innerHeight;
      if (wide !== wasWide) { wasWide = wide; cancelAll(); } // (turned the phone mid-match: let go of everything)
      layoutAll(); rotateCheck(); if (editing) drawPanel();
    });
    window.addEventListener('touchstart', hubStart, { capture: true, passive: false });
    window.addEventListener('touchmove', hubMove, { capture: true, passive: false });
    window.addEventListener('touchend', hubEnd, true); window.addEventListener('touchcancel', hubEnd, true);
    for (const ev of ['gesturestart', 'gesturechange']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false }); // (iPhone Safari's own page zoom)
    KP.on('game:start', (d) => { def = d; gid = d.id; menu = false; document.body.classList.remove('t-inmenu'); if (layer) layer.classList.remove('t-menu'); rotOk = false; built = false; editing = false; if (T.wanted()) { build(); goFull(); awake(); } else show(); });
    KP.on('game:exit', () => {
      resetView(); stopEdit(); closeDrawer(); cancelAll();
      def = null; gid = null; built = false; G = null;
      layer.replaceChildren(); layer.hidden = true; els.clear();
      document.body.classList.remove('touch-on', 't-tall', 't-inmenu', 't-bare');
      document.body.style.removeProperty('--t-picture'); document.body.style.removeProperty('--t-cap');
      if (rot) { rot.remove(); rot = null; } sleep();
    });
    KP.on('settings', (e) => {
      if (!def || !e || !/^(touch|controls)(\.|$)|^\*$/.test(e.changed)) return;
      const old = e.prev.touch;
      if (!T.wanted()) { cancelAll(); closeDrawer(); show(); return; }
      if (!old || old.leftHanded !== S().leftHanded || old.size !== S().size || old.alternate[gid] !== S().alternate[gid]) KP.host.fit(); // (K11-M: the side columns follow the size)
      if (!built || !old || old.alternate[gid] !== S().alternate[gid] || e.changed === '*') build();
      else { layoutAll(); show(); }
    });
    KP.on('game:fit', () => { if (def && built) layoutAll(); }); // (K11-M: the picture changed shape or size)
    KP.on('visible', () => awake());
    document.addEventListener('contextmenu', (e) => { if (document.body.classList.contains('touch-on') && e.target && e.target.closest && e.target.closest('#game-screen')) e.preventDefault(); }, true);
    if (coarse()) document.documentElement.classList.add('touched');
  };
  /* ---------- names for hints (KP.input.label / fill ask these while touch controls are on) ---------- */
  // Is the touch HUD what this game's hints should talk about? (also in How to Play opened from the hub)
  T.on = (scope) => !!scope && !!KP.games.byId[scope] && T.wanted() && !document.body.classList.contains('pad-on');
  function withGame(scope, fn) { // (the helpers above work on the game being played; How to Play can ask about another)
    if (scope === gid) return fn();
    const d0 = def, g0 = gid, oldGeo = G; G = null; def = KP.games.byId[scope]; gid = scope;
    try { return fn(); } finally { def = d0; gid = g0; G = oldGeo; }
  }
  const shown = (key) => !place(key)[3];
  // what to press for an action: its button, the stick, a tap, two fingers, a pinch, or the ⋯ menu
  T.label = function (action, scope, isShort) {
    if (!T.on(scope)) return null;
    const n = withGame(scope, () => {
      if (action === 'pause') return '❚❚';
      if (buttons().includes('a:' + action) && shown('b:a:' + action)) return nameOf('a:' + action);
      if (hasStick() && moves().includes('@' + action)) return 'Stick';
      const keys = (def.actions.find((a) => a.id === action) || {}).keys || KP.input.keysFor(action, gid);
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
