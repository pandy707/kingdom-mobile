/* Controller hints (K6-G): while a controller is used, a bar along the bottom shows its buttons as little pictures (Xbox letters or
   PlayStation shapes) and what each does right now: in the hub, its windows, games' menus and every game. The bar has a place
   of its own (the hub and the game are made a little smaller), so it never covers anything. Settings › Controls › Button hints.
   KP.padIcon(b): the picture of one button. b: 0 to 15, or 'ls', 'rs', 'sticks', 'dpad', 'move' (d-pad or left stick). */
(function (KP) {
  'use strict';
  const HEIGHT = 36, TWO = 62, MANY = 11; // (more than MANY things: two lines)
  const svg = (w, body) => '<svg viewBox="0 0 ' + w + ' 28" width="' + w + '" height="28" aria-hidden="true" focusable="false">' + body + '</svg>';
  const word = (s, x, y, px, col) => '<text x="' + x + '" y="' + y + '" font-size="' + px + '" font-family="Arial, sans-serif" font-weight="700" text-anchor="middle" fill="' + col + '">' + s + '</text>';
  const disc = (line) => '<circle cx="14" cy="14" r="12" fill="#23262d" stroke="' + line + '" stroke-width="2"/>';
  const FACE = [['A', '#5fd35f'], ['B', '#ff6a5e'], ['X', '#5aa9ff'], ['Y', '#ffd23f']];
  const SHAPE = ['<path d="M9 9 19 19M19 9 9 19" stroke="#8fb4ff" stroke-width="2.4" stroke-linecap="round"/>', '<circle cx="14" cy="14" r="5.8" fill="none" stroke="#ff7d7d" stroke-width="2.4"/>', '<rect x="8.6" y="8.6" width="10.8" height="10.8" fill="none" stroke="#f0a0d8" stroke-width="2.4"/>', '<path d="M14 7.4 20.4 18.6H7.6Z" fill="none" stroke="#6fe0c0" stroke-width="2.4" stroke-linejoin="round"/>'];
  const pill = (s) => svg(36, '<rect x="1.5" y="5" width="33" height="18" rx="7" fill="#23262d" stroke="#d7dbe2" stroke-width="2"/>' + word(s, 18, 18.6, 12.5, '#fff'));
  const trig = (s) => svg(32, '<path d="M4 25V13Q4 3 14 3H18Q28 3 28 13V25Z" fill="#23262d" stroke="#d7dbe2" stroke-width="2" stroke-linejoin="round"/>' + word(s, 16, 19, 12, '#fff'));
  const stick = (s, press) => svg(28, disc('#d7dbe2') + '<circle cx="14" cy="14" r="8" fill="' + (press ? '#d7dbe2' : '#3a3f4a') + '"/>' + word(s, 14, 18.4, press ? 9.5 : 12, press ? '#16181d' : '#fff') + (press ? '' : '<path d="M14 2.8 16 5.4H12ZM14 25.2 16 22.6H12ZM2.8 14 5.4 12V16ZM25.2 14 22.6 12V16Z" fill="#d7dbe2"/>'));
  const cross = (on) => svg(28, '<path d="M10 2H18V10H26V18H18V26H10V18H2V10H10Z" fill="#23262d" stroke="#d7dbe2" stroke-width="2" stroke-linejoin="round"/>' + ['<rect x="11.5" y="3.5" width="5" height="7" fill="#ffd23f"/>', '<rect x="11.5" y="17.5" width="5" height="7" fill="#ffd23f"/>', '<rect x="3.5" y="11.5" width="7" height="5" fill="#ffd23f"/>', '<rect x="17.5" y="11.5" width="7" height="5" fill="#ffd23f"/>'].filter((_, i) => on === -1 || on === i).join(''));
  const menu3 = (x) => '<path d="M' + x + ' 10H' + (x + 10) + 'M' + x + ' 14H' + (x + 10) + 'M' + x + ' 18H' + (x + 10) + '" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>';
  function draw(b, sony) {
    if (b === 'ls' || b === 'rs') return stick(b === 'ls' ? 'L' : 'R');
    if (b === 'sticks') return stick('L') + stick('R');
    if (b === 'dpad') return cross(-1);
    if (b === 'move') return cross(-1) + stick('L');
    if (b < 4) return svg(28, sony ? disc('#8b92a0') + SHAPE[b] : disc(FACE[b][1]) + word(FACE[b][0], 14, 18.8, 13.5, FACE[b][1]));
    if (b === 4 || b === 5) return pill(sony ? (b === 4 ? 'L1' : 'R1') : b === 4 ? 'LB' : 'RB');
    if (b === 6 || b === 7) return trig(sony ? (b === 6 ? 'L2' : 'R2') : b === 6 ? 'LT' : 'RT');
    if (b === 8) return sony ? svg(28, '<rect x="9" y="3" width="10" height="17" rx="5" fill="#23262d" stroke="#d7dbe2" stroke-width="2"/>' + word('SHARE', 14, 27, 6.5, '#fff')) : svg(28, disc('#d7dbe2') + '<rect x="8" y="9" width="8" height="7" fill="none" stroke="#fff" stroke-width="1.6"/><rect x="12" y="12.5" width="8" height="7" fill="#23262d" stroke="#fff" stroke-width="1.6"/>');
    if (b === 9) return sony ? svg(28, '<rect x="9" y="3" width="10" height="17" rx="5" fill="#23262d" stroke="#d7dbe2" stroke-width="2"/>' + word('OPTIONS', 14, 27, 5.6, '#fff')) : svg(28, disc('#d7dbe2') + menu3(9));
    if (b === 10 || b === 11) return stick(b === 10 ? 'L3' : 'R3', true);
    return cross(b - 12);
  }
  const NAME = { ls: 'Left stick', rs: 'Right stick', sticks: 'Sticks', dpad: 'D-pad', move: 'D-pad or left stick' };
  const nameOf = (b) => NAME[b] || KP.PAD.btn(b);
  KP.padIcon = function (b) { const el = document.createElement('span'); el.className = 'pad-icon'; el.title = nameOf(b); el.innerHTML = draw(b, KP.PAD.sony()); return el; };

  /* ---------- what each action is called, in a word or two ---------- */
  // per game: ls / rs (the sticks in the normal style), and actions. An action that is not here is not shown.
  const WORDS = {
    'banner-war': { ls: 'Camera', rs: 'Cursor', select: 'Select', command: 'Send', attackArea: 'Attack area', defendArea: 'Defend area', keepView: 'My keep', group1: 'Groups', group2: 'Groups', group3: 'Groups', group4: 'Groups', unitMiner: 'Train', unit1: 'Train', unit2: 'Train', unit4: 'Train' },
    claimfield: { ls: 'Walk', rs: 'Cursor', place: 'Pick / place', walkMouse: 'Walk there', defendArea: 'Defend area', selectAll: 'Whole army', multi: 'Several (hold)', sprint: 'Sprint', stance: 'Attack / Defend', recenter: 'Centre', direct: 'Attack area', moveOnly: 'Just walk', build1: 'Build', build2: 'Build', build3: 'Build', buildHouse: 'Build' },
    lightline: { ls: 'Steer', boost: 'Boost', skipRound: 'Skip round', hideHud: 'Hide UI', turnLeft: 'Turn', turnRight: 'Turn', fastForward: 'Fast forward', up: 'Steer', down: 'Steer', left: 'Steer', right: 'Steer' },
    tictactoe: { rs: 'Cursor', pick: 'Mark', again: 'New game', menu: 'Menu' },
    puttsoccer: { rs: 'Cursor', grab: 'Grab disc', cancel: 'Cancel', nextDisc: 'Next disc', clearAims: 'Clear aims', shoot: 'GO!', up: 'Aim', down: 'Aim', left: 'Aim', right: 'Aim' },
    brickslide: { rs: 'Cursor', ls: 'Push', grab: 'Grab', undo: 'Undo', up: 'Push', down: 'Push', left: 'Push', right: 'Push' },
    catabolt: { ls: 'Turn', rs: 'Aim', pull: 'Fire', look: 'Look / cancel', shop: 'Ball shop', fast: 'Fast forward', left: 'Turn', right: 'Turn' },
    tidebound: { ls: 'Sail', rs: 'Cursor', click: 'Pick / fire', cancel: 'Put down / sail fast', fireL: 'Fire left', fireR: 'Fire right', board: 'Board', next: 'Fire / go on', dash: 'Full sail', up: 'Sail', down: 'Sail', left: 'Sail', right: 'Sail' },
    dyeland: { sticks: 'Cursor', place: 'Play (hold: aim)', cancel: 'Take back', drop: 'Play', cardPrev: 'Cards', cardNext: 'Cards', turnL: 'Turn', turnR: 'Turn', info: 'About', card1: 'Pick card', card2: 'Pick card', card3: 'Pick card', card4: 'Pick card' },
    honeycut: { ls: 'Knife', rs: 'Point', place: 'Cut', flip: 'Quarter turn', cut: 'Cut', turnL: 'Turn', turnR: 'Turn', again: 'Again' },
    kindlewyrm: { ls: 'Steer', charm: 'Charm', press: 'Charm', cancel: 'Charm' },
    creasefall: { move: 'Choose', press: 'Pick', cancel: 'Take back', fast: 'Faster (hold)', rally: 'Rally', swap: 'New pages', peek: 'Both books', speed: 'Speed', view: 'View' },
    sandjar: { move: 'Choose', pick: 'Pick / pour', drop: 'Put down', undo: 'Undo', shake: 'Shake', addjar: '+Jar', restart: 'Start again' },
    boltbrigade: { slide: 'Slide / press', march: 'March / next', again: 'March again', back: 'Back', left: 'Slide', right: 'Slide' },
    bilgeblade: { swing: 'Slash / press', heavy: 'Big hit', stab: 'Stab', fire: 'Fire', roll: 'Roll', slow: 'Slow-mo', pick: 'Pick up', again: 'Start again', back: 'Back' },
    galaxyships: { fire: 'Shoot / press', front: 'Special move', boost: 'Boost', dock: 'Dock', map: 'Map', auto: 'Auto-fire', smart: 'Spend a point', br1: 'Ship 1', br2: 'Ship 2', br3: 'Ship 3', br4: 'Ship 4', stay: 'Keep ship', secret2: 'Mastery point', back: 'Back' },
    inkknight: { ls: 'Run', rs: 'Pen', jump: 'Jump', draw: 'Draw', erase: 'Rub out', inkL: 'Ink', inkR: 'Ink', ok: 'Choose', back: 'Back', tabL: 'Tabs', tabR: 'Tabs' },
    reefkeepers: { pick: 'Pick / place / grab', cancel: 'Put card down', net: 'Net', speed: '2x speed', prev: 'Card before', next: 'Card after', back: 'Back' },
    moonblade: { punch: 'Punch', kick: 'Kick', weapon: 'Weapon', throw: 'Grab / throw', art: 'Shadow Art', dojo: 'Dojo menu', ok: 'Choose', back: 'Back' },
    underkeep: { move: 'Choose', press: 'Pick up / put down', melt: 'Melt', quick: 'Quick merge', buy: 'Buy', drop: 'Drop', lookUp: 'Look', lookDown: 'Look' },
  };
  // the games where B goes a screen back in their menus
  const BACK = ['claimfield', 'dyeland', 'honeycut', 'kindlewyrm', 'creasefall', 'sandjar', 'galaxyships', 'reefkeepers', 'moonblade', 'boltbrigade', 'bilgeblade', 'inkknight'];
  const STICKS = ['move', 'ls', 'rs', 'sticks'];
  // a game's hints: [[[buttons], text]]. Buttons that do the same share a hint; swapped buttons show where they really are
  function game(def) {
    const P = KP.PAD, w = WORDS[def.id] || {}, normal = P.styleOf(def.id) === 'normal', cm = P.state.cursor, l = P.layout(def.id), real = (b) => l[b], out = [], add = (b, t) => { const had = out.find((x) => x[1] === t); if (!had) out.push([[b], t]); else if (!had[0].includes(b)) had[0].push(b); };
    if (cm) return [[['sticks'], 'Cursor'], [[0], 'Click'], [[1], 'Right click'], [[4], 'Slow'], [[5], 'Fast'], [[10, 11], 'Cursor mode off'], [[9], 'Pause']];
    if (normal) for (const s of STICKS) if (w[s]) out.push([[s], w[s]]);
    const map = P.map(def, true), wheels = P.wheels(def, true);
    for (let b = 0; b < 16; b++) {
      if (b === 9) continue;
      const a = (map[b] || []).find((x) => x[0] === '@' && w[x.slice(1)]); if (a) add(real(b), w[a.slice(1)]);
      const z = (map[b] || []).find((x) => x.startsWith('wheel:')); if (z && def.id === 'claimfield') add(real(b), 'Zoom'); else if (z) add(real(b), 'Next ball');
      if (wheels[b]) add(real(b), wheels[b].title + '…');
    }
    for (const o of out) if ([12, 13, 14, 15].every((b) => o[0].includes(b))) o[0] = o[0].filter((b) => b < 12).concat('dpad');
    out.push([[9], 'Pause']);
    return out;
  }

  /* ---------- what can be done right now ---------- */
  function now() {
    const P = KP.PAD, d = KP.host.current, s = P.state;
    if (KP.input.capturing() || P.capturing()) return [[[P.capturing() ? 9 : 1], 'Cancel']];
    if (d && !KP.host.paused && !KP.host.ended && !KP.ui.modalOpen()) {
      if (KP.host.inMatch) return game(d);
      const back = BACK.includes(d.id);
      return [KP.host.padSpots ? [['move'], 'Move'] : [['ls'], 'Move'], [['rs'], 'Cursor'], [[0], 'Choose'], ...(back ? [[[1], 'Back']] : []), ...(d.howTo ? [[[8], 'How to play']] : []), [[9], 'Pause']].filter((x) => !(x[0][0] === 8 && KP.settings.data().controls.padCursorBtn === 'view'));
    }
    if (document.body.classList.contains('looking')) return [[[0, 1], 'Back']];
    const ms = document.querySelectorAll('#modal-root .modal'), m = ms[ms.length - 1], el = document.activeElement;
    if (s.cursor) return [[['sticks'], 'Cursor'], [[0], 'Click'], [[1], 'Back'], ...(m || d || !document.querySelector('.card-fav') ? [] : [[[2], 'Favourite']]), [[6, 7], 'Scroll'], ...(m || d ? [] : [[[4, 5], 'Tabs']]), [[10, 11], 'Cursor mode off']];
    const what = !el || !el.matches ? 'Choose' : el.matches('select, input[type=range]') ? null : el.matches('input') ? 'Type' : el.matches('.card') ? 'Play' : el.matches('.toggle') ? 'On / off' : el.matches('.key-btn') ? 'Change' : 'Choose';
    const act = what ? [[[0], what]] : [[[14, 15], 'Change']], move = [['move'], 'Move'];
    if (m && m.querySelector('.howto')) return [[['move', 'rs'], 'Read on'], [[0, 1], 'Close']];
    if (m) return [move, ...act, [[1], 'Close'], [['rs'], 'Scroll']];
    if (d) return KP.host.ended ? [move, ...act] : [move, ...act, [[1, 9], 'Resume'], ...(d.howTo ? [[[3], 'How to play']] : [])];
    const on = el && el.closest && el.closest('.card-wrap');
    const has = (q) => !!on && (typeof on.querySelector !== 'function' || !!on.querySelector(q)); // (K6-S: every game card has a star now, and How to play only when the game has one)
    return [[[4, 5], 'Tabs'], move, ...act, ...(has('.card-help') ? [[[3], 'How to play']] : []), ...(has('.card-fav') ? [[[2], typeof on.querySelector === 'function' && on.querySelector('.card-fav.on') ? 'Unfavourite' : 'Favourite']] : []), [['rs'], 'Scroll'], [[10, 11], 'Cursor mode']].filter((x) => x[1] !== 'Cursor mode' || KP.settings.data().controls.padCursorBtn === 'both');
  }

  /* ---------- the bar ---------- */
  let bar = null, sig = '', wait = 0, shown = false, rows = 1;
  const measure = () => { document.body.classList.toggle('pad-bar2', shown && rows === 2); if (window.dispatchEvent) window.dispatchEvent(new Event('resize')); }; // (the game and the moving background are measured again)
  const on = () => KP.settings.data().controls.padHints !== false && KP.PAD.state.used;
  function show(v) {
    if (v === shown) return; shown = v; sig = '';
    if (v && !bar) { bar = document.createElement('div'); bar.id = 'pad-hints'; bar.setAttribute('aria-hidden', 'true'); document.getElementById('root').append(bar); }
    if (bar) bar.hidden = !v;
    document.body.classList.toggle('pad-bar', v);
    rows = 1; measure();
  }
  // a long list (Claimfield has sixteen) is made smaller until it fits
  let fitW = 0;
  function fitBar() { fitW = window.innerWidth; for (const k of [1, 0.88, 0.76, 0.66, 0.57, 0.5]) { bar.style.setProperty('--k', k); if (!(bar.scrollWidth > bar.clientWidth + 1 || bar.scrollHeight > bar.clientHeight + 1)) break; } }
  function tick(dt) {
    wait -= dt; if (wait > 0) return; wait = 0.1;
    const v = !!on(); show(v);
    for (const el of document.querySelectorAll('.pad-key')) { if (!el.classList) continue; const b = el.classList.contains('view') ? 8 : el.classList.contains('x') ? 2 : 3, k = b + (KP.PAD.sony() ? 's' : 'x') + (b === 8 && KP.settings.data().controls.padCursorBtn === 'view' ? '-' : ''); if (el.dataset.k !== k) { el.dataset.k = k; el.replaceChildren(...(k.endsWith('-') ? [] : [KP.padIcon(b)])); } }
    if (!v) return;
    const list = now(), s = JSON.stringify(list) + KP.PAD.sony(); if (s === sig) { if (fitW !== window.innerWidth) fitBar(); return; } sig = s;
    { const r = list.length > MANY ? 2 : 1; if (r !== rows) { rows = r; measure(); } }
    bar.replaceChildren(...list.map(([bs, text]) => { const el = document.createElement('span'); el.className = 'pad-hint'; el.append(...bs.map((b) => KP.padIcon(b)), text); return el; }));
    fitBar();
  }
  KP.padHints = { tick, now, game, WORDS, draw, off: () => show(false), get height() { return shown ? (rows === 2 ? TWO : HEIGHT) : 0; }, get shown() { return shown; } };
})(globalThis.KP);
