/* Input: keyboard + mouse, named actions with rebindable keys, per-game overrides.
   Games ask about actions ("is jump down?"), never raw keys, so rebinding always works. */
(function (KP) {
  'use strict';

  const down = new Set();
  let pressed = new Set(), released = new Set();
  const mouse = { x: 0, y: 0, dx: 0, dy: 0, wheel: 0, inside: false };

  let canvas = null, logicalW = 1, logicalH = 1, gameId = null, gameActions = [], active = false;
  let capture = null, swallowClick = false;

  const settings = () => KP.settings.data().controls;
  const ALWAYS_PREVENT = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab']);

  /* ---------- bindings ---------- */

  function gameDefault(action, gid) {
    const def = gid && KP.games && KP.games.byId[gid];
    const list = def ? def.actions : (gid === gameId ? gameActions : []);
    const a = (list || []).find((x) => x.id === action);
    return a ? a.keys : null;
  }

  // Order: this game's user override > global user override > this game's default > shared default.
  function keysFor(action, scope) {
    const gid = scope === undefined ? gameId : (scope === 'global' ? null : scope);
    const c = settings();
    if (gid && c.gameBindings[gid] && c.gameBindings[gid][action]) return c.gameBindings[gid][action];
    if (c.bindings[action]) return c.bindings[action];
    const gd = gid ? gameDefault(action, gid) : null;
    if (gd) return gd;
    const shared = KP.ACTIONS_BY_ID[action];
    return shared ? shared.keys : [null, null];
  }

  // The list of actions shown for a scope ('global' or a game id).
  function actionsFor(scope) {
    if (!scope || scope === 'global') return KP.ACTIONS.concat(KP.HUB_ACTIONS || []).map((a) => ({ id: a.id, label: a.label }));
    const def = KP.games.byId[scope];
    const own = (def && def.actions) || [];
    const uses = def && Array.isArray(def.uses) ? def.uses : KP.ACTIONS.map((a) => a.id);
    const out = [];
    for (const id of uses) {
      const shared = KP.ACTIONS_BY_ID[id];
      const o = own.find((x) => x.id === id);
      if (shared || o) out.push({ id, label: (o && o.label) || shared.label });
    }
    for (const o of own) if (!out.some((x) => x.id === o.id)) out.push({ id: o.id, label: o.label });
    return out;
  }

  const samePair = (a, b) => a && b && a[0] === b[0] && a[1] === b[1];

  function setBinding(scope, action, slot, code) {
    const c = KP.clone(settings());
    const pair = keysFor(action, scope).slice();
    pair[slot] = code || null;
    if (pair[0] === pair[1]) pair[1 - slot] = null; // same key twice is pointless
    if (scope === 'global') {
      if (samePair(pair, KP.ACTIONS_BY_ID[action] && KP.ACTIONS_BY_ID[action].keys)) delete c.bindings[action];
      else c.bindings[action] = pair;
    } else {
      const gb = Object.assign({}, c.gameBindings[scope]);
      delete gb[action];
      // Store only if it differs from what this game would use without an override.
      const base = c.bindings[action] || gameDefault(action, scope) || (KP.ACTIONS_BY_ID[action] || {}).keys || [null, null];
      if (!samePair(pair, base)) gb[action] = pair;
      if (Object.keys(gb).length) c.gameBindings[scope] = gb;
      else delete c.gameBindings[scope];
    }
    KP.settings.patch('controls', { bindings: c.bindings, gameBindings: c.gameBindings });
  }

  function resetBindings(scope) {
    if (scope === 'global') KP.settings.patch('controls', { bindings: {} });
    else {
      const gb = Object.assign({}, settings().gameBindings);
      delete gb[scope];
      KP.settings.patch('controls', { gameBindings: gb });
    }
  }

  // Which actions in this scope share a key with another action (shown as a warning).
  function conflicts(scope) {
    const seen = {}, bad = new Set();
    for (const a of actionsFor(scope)) {
      for (const k of keysFor(a.id, scope)) {
        if (!k) continue;
        if (seen[k] && seen[k] !== a.id) { bad.add(a.id); bad.add(seen[k]); }
        else seen[k] = a.id;
      }
    }
    return bad;
  }

  /* ---------- queries for games ---------- */

  const anyIn = (set, action) => set.has('@' + action) || keysFor(action).some((k) => k && set.has(k)); // ('@action': held by a controller, K5-J)
  const isDown = (action) => anyIn(down, action);
  const wasPressed = (action) => anyIn(pressed, action);
  const wasReleased = (action) => anyIn(released, action);
  const axis = (neg, pos) => (isDown(pos) ? 1 : 0) - (isDown(neg) ? 1 : 0);
  const keyDown = (code) => down.has(code);

  function endTick() {
    pressed.clear();
    released.clear();
    mouse.dx = 0; mouse.dy = 0; mouse.wheel = 0;
  }

  function reset() {
    down.clear();
    endTick();
  }

  /* ---------- for the controller (K5-J, core/pad.js) ---------- */
  // Hold or let go of an action ('@jump') or a key ('Enter'). again: it was already held (so it is not a new press).
  function hold(code, on, again) {
    if (on) { if (!down.has(code) && !again) pressed.add(code); down.add(code); } else if (down.delete(code)) released.add(code);
  }
  // An interrupted gesture must not leave a pending press or a release that fires a shot.
  function cancelHold(code) { down.delete(code); pressed.delete(code); released.delete(code); }
  // Put the pointer somewhere, in the game's own units.
  function point(x, y, dx, dy) { mouse.x = x; mouse.y = y; mouse.dx += dx || 0; mouse.dy += dy || 0; mouse.inside = true; }
  let sticks = null; // (K5-Q) the two sticks, while a controller style lets the game read them itself
  const setSticks = (s) => { sticks = s; };
  const away = () => { mouse.inside = false; };
  const wheel = (n) => { mouse.wheel += n; };
  // where a point of the game is on the page
  function toPage(x, y) { if (!canvas) return null; const r = rect(); return { x: r.left + (x / logicalW) * r.width, y: r.top + (y / logicalH) * r.height }; }

  /* ---------- capture for rebinding ---------- */

  // cb(code) on a key/mouse button, cb(null, 'clear') on Backspace/Delete, cb(null, 'cancel') on Esc.
  function captureNext(cb) {
    cancelCapture();
    capture = cb;
  }
  function cancelCapture() {
    const cb = capture;
    capture = null;
    if (cb) cb(null, 'cancel');
  }
  const capturing = () => !!capture;

  /* ---------- DOM listeners ---------- */

  // (K5-P) where the canvas is, measured at most once a frame: asking makes the browser lay the page out again, and a
  // mouse can move many times a frame
  let box = null;
  const rect = () => box || (box = canvas.getBoundingClientRect());
  const forget = () => { box = null; };

  function isBound(code) {
    const ids = new Set(KP.ACTIONS.map((a) => a.id).concat(gameActions.map((a) => a.id)));
    for (const id of ids) if (keysFor(id).includes(code)) return true;
    return false;
  }

  function onKeyDown(e) {
    if (capture) {
      e.preventDefault();
      e.stopPropagation();
      const cb = capture;
      capture = null;
      if (e.code === 'Escape') cb(null, 'cancel');
      else if (e.code === 'Backspace' || e.code === 'Delete') cb(null, 'clear');
      else if (KP.KEY_CODE_RE.test(e.code)) cb(e.code);
      else cb(null, 'cancel');
      return;
    }
    if (!e.repeat) pressed.add(e.code);
    down.add(e.code);
    if (active && !e.ctrlKey && !e.altKey && !e.metaKey && (ALWAYS_PREVENT.has(e.code) || isBound(e.code))) e.preventDefault();
  }

  function onKeyUp(e) {
    if (down.delete(e.code)) released.add(e.code);
  }

  function onMouseDown(e) {
    if (capture) {
      e.preventDefault();
      e.stopPropagation();
      const cb = capture;
      capture = null;
      // A left press is followed by a click we must not pass on. Other buttons fire no click,
      // so only arm this for the left button, and never for long.
      swallowClick = e.button === 0;
      if (swallowClick) setTimeout(() => { swallowClick = false; }, 600);
      cb('Mouse' + e.button);
      return;
    }
    if (active && e.target === canvas) {
      onMove(e); // a click without a mouse move first must still use the right spot
      down.add('Mouse' + e.button);
      pressed.add('Mouse' + e.button);
      e.preventDefault();
    }
  }

  function onMouseUp(e) {
    const code = 'Mouse' + e.button;
    if (down.delete(code)) released.add(code);
  }

  function onClick(e) {
    if (swallowClick) { swallowClick = false; e.preventDefault(); e.stopPropagation(); }
  }

  function onMove(e) {
    const c = settings();
    const sens = c.mouseSensitivity / 100;
    mouse.dx += (e.movementX || 0) * sens;
    mouse.dy += (e.movementY || 0) * sens * (c.invertY ? -1 : 1);
    if (!canvas) return;
    const r = rect();
    if (!r.width || !r.height) return;
    mouse.x = ((e.clientX - r.left) / r.width) * logicalW;
    mouse.y = ((e.clientY - r.top) / r.height) * logicalH;
    mouse.inside = mouse.x >= 0 && mouse.y >= 0 && mouse.x <= logicalW && mouse.y <= logicalH;
  }

  function onWheel(e) {
    if (!active) return;
    onMove(e); // zoom-at-cursor needs the real cursor spot
    mouse.wheel += Math.sign(e.deltaY);
    e.preventDefault();
  }

  function init() {
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('mousedown', onMouseDown, true);
    window.addEventListener('mouseup', onMouseUp, true);
    window.addEventListener('click', onClick, true);
    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('blur', reset);
    for (const ev of ['resize', 'scroll', 'fullscreenchange']) window.addEventListener(ev, forget, true);
    if (KP.loop && KP.loop.early) KP.loop.early(forget);
    window.addEventListener('contextmenu', (e) => { if (capture || (canvas && e.target === canvas)) e.preventDefault(); }, true);
  }

  function attach(c, w, h, id, actions) {
    if (canvas) canvas.removeEventListener('wheel', onWheel);
    forget(); canvas = c; logicalW = w; logicalH = h; gameId = id; gameActions = actions || [];
    canvas.addEventListener('wheel', onWheel, { passive: false });
    reset();
  }

  function detach() {
    if (canvas) canvas.removeEventListener('wheel', onWheel);
    canvas = null; gameId = null; gameActions = []; active = false;
    reset();
  }

  function setActive(on) {
    forget();
    active = !!on;
    reset();
  }

  /* ---------- names for the UI ---------- */
  const NAMES = {
    Space: 'Space', Escape: 'Esc', Enter: 'Enter', NumpadEnter: 'Num Enter', Backspace: 'Backspace', Tab: 'Tab',
    ShiftLeft: 'L Shift', ShiftRight: 'R Shift', ControlLeft: 'L Ctrl', ControlRight: 'R Ctrl',
    AltLeft: 'L Alt', AltRight: 'R Alt', MetaLeft: 'Win', MetaRight: 'R Win', CapsLock: 'Caps Lock',
    ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
    Mouse0: 'Left Click', Mouse1: 'Middle Click', Mouse2: 'Right Click', Mouse3: 'Mouse 4', Mouse4: 'Mouse 5',
    Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';',
    Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', IntlBackslash: '\\',
  };
  function codeName(code) {
    if (!code) return '—';
    if (NAMES[code]) return NAMES[code];
    if (/^Key[A-Z]$/.test(code)) return code.slice(3);
    if (/^Digit\d$/.test(code)) return code.slice(5);
    if (/^Numpad/.test(code)) return 'Num ' + code.slice(6);
    return code;
  }

  // (K5-I) The key an action is really on, for showing on screen ('—' if it has none). short: fits a card's corner.
  const SHORT = { 'Left Click': 'LMB', 'Right Click': 'RMB', 'Middle Click': 'MMB', Backspace: 'Bksp', 'Num Enter': 'NEnt', 'Caps Lock': 'Caps', Space: 'Spc', 'L Shift': 'Shft', 'R Shift': 'RShf', 'L Ctrl': 'Ctrl', 'R Ctrl': 'RCtl' };
  function label(action, scope, short) {
    const p = KP.PAD && KP.PAD.label && KP.PAD.label(action, scope === undefined ? gameId : scope, short); if (p) return p; // (K5-K: a controller is being used)
    const t = KP.touch && KP.touch.label && KP.touch.label(action, scope === undefined ? gameId : scope, short); if (t) return t; // (K11-E: touch controls)
    const k = keysFor(action, scope) || [], n = codeName(k[0] || k[1] || null);
    return short ? SHORT[n] || (n.length > 4 ? n.replace(/^Num /, 'N').slice(0, 4) : n) : n;
  }
  // (K5-N) Also: {wheel} = the mouse wheel (or its buttons), {#ShiftLeft} = a fixed key (or its button), and
  // [[place:Click|Press {place}]] = the first words with a mouse, the second with a controller, or when the action was moved
  // off its mouse button. [[pad:with keys|with a controller]] only asks whether a controller is used. how: for How to Play.
  // 'Press {undo}' -> 'Press Z'. {a+b+c} joins several keys with spaces; a word that is no action is left alone.
  // {boost*} = both its keys ('Space or L Shift').
  function fill(str, scope, how) {
    const gid = scope === undefined ? gameId : scope, v = KP.PAD && KP.PAD.view ? KP.PAD.view(gid, how) : null;
    const tc = !v && KP.touch && KP.touch.on ? KP.touch.on(gid) : false; // (K11-E) touch controls: their names, and tap for click
    if (tc) return KP.touch.words(fillWith(str, scope, gid, null, (a) => label(a, scope)));
    return fillWith(str, scope, gid, v, (a) => (v && KP.PAD.nameOf(a, v.def, v.match, false, how)) || (how && !v ? codeName((keysFor(a, scope) || []).find(Boolean) || null) : label(a, scope)));
  }
  function fillWith(str, scope, gid, v, name) {
    const tc = !v && KP.touch && KP.touch.on && KP.touch.on(gid);
    str = String(str).replace(/\[\[(\w+):([^|\]]*)\|([^\]]*)\]\]/g, (_, id, a, b) => {
      if (id === 'pad') return v ? b : a;
      const d = gameDefault(id, gid), k = keysFor(id, scope) || [];
      return !v && (!d || k[0] === d[0]) ? a : b;
    });
    str = str.replace(/\{(\w+)\*\}/g, (whole, a) => (!known(a, scope) ? whole : v || tc ? name(a) : [...new Set((keysFor(a, scope) || []).filter(Boolean).map(codeName))].join(' or ') || codeName(null)));
    str = str.replace(/\{wheel\}/g, () => (v && KP.PAD.wheelName(v)) || (tc && 'pinch') || 'mouse wheel').replace(/\{#(\w+)\}/g, (_, c) => (v && KP.PAD.keyName(v, c)) || (tc && KP.touch.keyLabel(c, gid)) || codeName(c).replace(/^L /, ''));
    return String(str).replace(/\{([A-Za-z0-9+]+)\}/g, (whole, list) => {
      const acts = list.split('+');
      return acts.every((a) => (keysFor(a, scope) || []).some((k) => k !== undefined)) && acts.every((a) => known(a, scope)) ? together([...new Set(acts.map(name))]) : whole; // (the same name once: 'Left stick', not four times)
    });
  }
  // all four of the d-pad together are just 'D-pad'
  const together = (n) => (['up', 'down', 'left', 'right'].every((d) => n.includes('D-pad ' + d)) ? ['D-pad'].concat(n.filter((x) => !x.startsWith('D-pad '))) : n).join(' ');
  const known = (a, scope) => !!KP.ACTIONS_BY_ID[a] || !!gameDefault(a, scope === undefined ? gameId : scope);

  KP.input = {
    init, attach, detach, setActive, endTick, reset,
    size(w, h) { if (w > 0 && h > 0) { logicalW = w; logicalH = h; } }, // (K11-M: the picture changed shape)
    isDown, wasPressed, wasReleased, axis, keyDown, mouse,
    keysFor, actionsFor, setBinding, resetBindings, conflicts,
    captureNext, cancelCapture, capturing, codeName, label, fill,
    hold, cancelHold, point, away, wheel, toPage, forget,
    setSticks, get sticks() { return active ? sticks : null; },
    get active() { return active; },
  };
})(globalThis.KP);
