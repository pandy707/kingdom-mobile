/* Controller support (K5-J). Two jobs:
   - In a game: the right stick moves a cursor, A clicks, B right-clicks, the left stick moves, the triggers are the mouse
     wheel, Start pauses. Buttons press the game's ACTIONS (through KP.input.hold), never keys, so changed keys don't matter.
   - Everywhere else (the hub, windows, the pause and result boxes): the stick or d-pad moves between buttons, A presses,
     B goes back, the bumpers change tab, the right stick scrolls.
   Buttons are numbered as browsers do for a "standard" pad: 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 8 View, 9 Start,
   10 / 11 stick clicks, 12 up, 13 down, 14 left, 15 right. (PlayStation: Cross, Circle, Square, Triangle, L1, R1...)
   A game can set its own for while a match is on: pad: { 3: 'actionId', 10: 'key:ShiftLeft', 12: 'wheel:-1' }, and button
   wheels (K5-K): padWheels: { 4: { title: 'Train', items: [['unit1', 'Footman'], ...] } } = hold LB, tilt the right stick
   toward one, let go (B cancels).
   Also (K5-L): padStick: 4 = the left stick is one of four directions in a match, never two; padCursor: false = no cursor in a
   match; and its instance may give padSpots() = [{ x, y, w, h }] (in its own units): then the d-pad jumps the cursor between
   them; Cursor mode (K5-P): one press and the controller is a mouse, in games, the hub and every window; and padItems(button) = { title, items } when a wheel's list changes as you play (K5-M). Players may swap a game's buttons (K5-N):
   controls.padMap[gameId] says which real button each of the numbers above is on. It only counts in a match: menus keep
   the usual ones, and Start always pauses. All numbers PROVISIONAL. */
(function (KP) {
  'use strict';
  const PAD = KP.PAD = { trigger: 0.4, cursor: 680, curve: 1.4, first: 0.24, again: 0.075, rim: 0.94, ease: 34, wheel: 0.11, scroll: 900,
    together: 0.07, slow: 0.35, fast: 1.8, nudge: 2, sticky: 0.72 }; // (K5-P: L3 + R3 within this; Cursor mode's LB, RB, d-pad; over buttons)
  const A = 0, B = 1, LB = 4, RB = 5, LT = 6, RT = 7, START = 9, UP = 12, DOWN = 13, LEFT = 14, RIGHT = 15;
  const MOVE = [['up', 'panUp'], ['down', 'panDown'], ['left', 'panLeft'], ['right', 'panRight']];

  let was = [], held = new Set(), block = false, mode = '', used = false, index = -1, name = '';
  let wheelOff = -1, four = -1, off = null; // (off: how far the cursor is from its home, K5-Q)
  const GRID = { 0: 1, 1: 2, 2: 5, 3: 8, 4: 7, 5: 6, 6: 3, 7: 0 };
  let cmode = false, pcur = null, drag = null, stickT = { 10: 0, 11: 0 }, mute = {}; // (K5-P) Cursor mode, its place on the page
  let cur = { x: 0, y: 0 }, cursorEl = null, rep = { dir: null, t: 0 }, wheelT = 0, lastRect = null, lastGame = null;
  const C = () => KP.settings.data().controls;

  // A stick as { x, y } from 0 to 1 long: nothing inside the dead zone, then growing smoothly from 0.
  PAD.stick = function (x, y, dead) {
    const L = Math.hypot(x || 0, y || 0);
    if (!(L > dead)) return { x: 0, y: 0 };
    const k = Math.min(1, (L - dead) / (PAD.rim - dead)) / L; // (K6-D: a stick that does not quite reach its rim still goes full speed)
    return { x: x * k, y: y * k };
  };
  // What each button does in a game: the defaults, then whatever the game's own pad: {} changes.
  // '@id' = hold that action, 'KeyX' = hold that key.
  // match: a match is on (the game's own buttons only count then; its menus keep the usual ones)
  /* ---------- controller styles (K5-Q) ----------
     A game may offer more than one way to play with a controller: padStyles: [{ id, name, info, ... }]. A style may replace pad,
     padWheels, padStick and padCursor, and may have:
       moveKeys: [up, down, left, right]  the actions the left stick holds (null = none)
       cursorStick: 'left' | 'both'       the left stick (or either one) moves the cursor
       (a game itself may have these too, and padMenu: { 1: 'cancel' } = buttons in its menus, padHop: true = the left stick
       jumps between padSpots in a match as well)
       home: 'spring' | 'keep'            the cursor rests at inst.padAim() = { x, y, rx, ry }; the right stick reaches out from
                                          there, and lets it spring back or leaves it where it is
       analog: true | 'left'              the game reads the sticks itself (KP.input.sticks = { l, r }); true: the right one moves no cursor
       grid: { button, items }            that button holds one of nine actions, by where the left stick points (middle = the
                                          5th); inst.padCell(i) = { x, y } shows which
     inst.padFollow() = { x, y } (or null) puts the cursor there, in any style but Normal.
     The style you picked is controls.padStyle[gameId]; 'normal' is the game's own pad. In info, {7} is button 7's name. */
  const STYLE_KEYS = ['pad', 'padWheels', 'padStick', 'padCursor', 'moveKeys', 'cursorStick', 'home', 'analog', 'grid'], styled = new Map();
  PAD.styles = (def) => [{ id: 'normal', name: 'Normal', info: (def && def.padNormal) || 'The usual layout.' }].concat((def && def.padStyles) || []);
  PAD.styleOf = (gid) => { const d = KP.games.byId[gid], s = (C().padStyle || {})[gid]; return d && (d.padStyles || []).some((x) => x.id === s) ? s : 'normal'; };
  PAD.setStyle = function (gid, id) { const m = KP.clone(C().padStyle || {}); if (id === 'normal') delete m[gid]; else m[gid] = id; KP.settings.patch('controls', { padStyle: m }); };
  PAD.styleInfo = (def, st) => { const l = PAD.layout(def.id, st.id); return st.info.replace(/\{(\d+)\}/g, (_, b) => PAD.btn(l[b])); };
  // the game as it is with the style picked
  PAD.eff = function (def) {
    if (!def || def._styled || !def.padStyles) return def;
    const id = PAD.styleOf(def.id), st = def.padStyles.find((x) => x.id === id);
    if (!st) return def;
    let m = styled.get(def); if (!m) styled.set(def, m = {});
    if (!m[id]) { const o = Object.create(def); o._styled = id; for (const k of STYLE_KEYS) if (st[k] !== undefined) o[k] = st[k]; m[id] = o; }
    return m[id];
  };
  PAD.map = function (def, match) {
    def = PAD.eff(def);
    const acts = (def && def.actions) || [], on = (code) => acts.filter((a) => a.keys.includes(code)).map((a) => '@' + a.id);
    const m = { 0: on('Mouse0'), 1: on('Mouse2'), 2: ['Enter'], 3: ['Space'], 12: ['ArrowUp'], 13: ['ArrowDown'], 14: ['ArrowLeft'], 15: ['ArrowRight'] };
    if (def && def.pad && match !== false) for (const k of [2, 3, 12, 13, 14, 15]) m[k] = [];
    for (const [k, v] of Object.entries((match !== false ? def && def.pad : def && def.padMenu) || {})) m[k] = (Array.isArray(v) ? v : [v]).map((x) => (x.startsWith('key:') ? x.slice(4) : x.startsWith('wheel:') ? x : '@' + x));
    return m;
  };
  // the left stick as one of four directions (-1 = none): it keeps the one it is on until another is clearly stronger
  PAD.four = function (x, y, now) {
    const s = [-y, y, -x, x]; let best = 0; for (let i = 1; i < 4; i++) if (s[i] > s[best]) best = i;
    if (s[best] <= 0.35) return -1;
    return now >= 0 && s[now] > 0.35 && s[best] < s[now] * 1.3 ? now : best;
  };
  // the actions the left stick holds: the shared up / down / left / right, or the game's own pan actions
  PAD.moves = (d0) => { const def = PAD.eff(d0); return def && def.moveKeys ? def.moveKeys.map((a) => (a ? '@' + a : null)) : MOVE.map(([a, b]) => '@' + (((def && def.actions) || []).some((x) => x.id === b) ? b : a)); };

  /* ---------- button wheels and names (K5-K) ---------- */
  PAD.wheels = (def, match) => (match !== false && def && PAD.eff(def).padWheels) || {};
  // which of n items a stick points at (0 = straight up, going clockwise), or -1 if it hardly points anywhere
  PAD.slice = (x, y, n) => (Math.hypot(x, y) < 0.45 ? -1 : Math.round(((Math.atan2(x, -y) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2 / n)) % n);
  const XBOX = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Start', 'L3', 'R3', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right'], TINY = { 12: 'D↑', 13: 'D↓', 14: 'D←', 15: 'D→' };
  const SONY = ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options'].concat(XBOX.slice(10)), SONY_TINY = { 0: '✕', 1: '○', 2: '□', 3: '△', 8: 'Shr', 9: 'Opt' };
  // a PlayStation controller, going by what the browser calls it (Sony's number is 054c)
  PAD.isSony = (id) => /054c|playstation|dual ?shock|dual ?sense/i.test(id || '') || (/^wireless controller/i.test(id || ''));
  PAD.sony = () => { const n = C().padNames; return n === 'playstation' || (n !== 'xbox' && PAD.isSony(name)); };
  // what button number b is called
  PAD.btn = (b, short) => (PAD.sony() ? (short && (SONY_TINY[b] || TINY[b])) || SONY[b] : (short && TINY[b]) || XBOX[b]);

  /* ---------- swapped buttons (K5-N) ---------- */
  const PLAIN = XBOX.map((_, i) => i);
  const slotKey = (gid, style) => { const s = style || PAD.styleOf(gid); return s === 'normal' ? gid : gid + '--' + s; }; // (each style keeps its own swaps)
  PAD.layout = (gid, style) => { const m = C().padMap; return (m && m[slotKey(gid, style)]) || PLAIN; };
  const real = (b, def, match) => (match === false || !def ? +b : PAD.layout(def.id)[b]);
  // Put slot on a button. Whatever was on that button goes where slot was, so nothing is ever lost.
  PAD.setButton = function (gid, slot, b) {
    if (slot === START || b === START || !(b >= 0 && b < 16) || !(slot >= 0 && slot < 16)) return false;
    const l = PAD.layout(gid).slice(), m = KP.clone(C().padMap || {}); l[l.indexOf(b)] = l[slot]; l[slot] = b;
    const k = slotKey(gid); if (l.every((x, i) => x === i)) delete m[k]; else m[k] = l;
    KP.settings.patch('controls', { padMap: m });
    return true;
  };
  PAD.resetButtons = function (gid) { const m = KP.clone(C().padMap || {}); delete m[slotKey(gid)]; KP.settings.patch('controls', { padMap: m }); };
  // what each button does in a game's matches: [{ slot, label }] (only the ones that do something)
  PAD.slots = function (def) {
    def = PAD.eff(def);
    const out = [], map = PAD.map(def, true), wheels = PAD.wheels(def, true), own = (def && def.pad) || {}, act = (id) => { const a = KP.input.actionsFor(def.id).find((x) => x.id === id) || (KP.ACTIONS_BY_ID[id]); return a ? a.label : id; };
    for (let b = 0; b < 16; b++) {
      if (b === START) continue;
      const list = (map[b] || []).map((c) => (c[0] === '@' ? act(c.slice(1)) : c.startsWith('wheel:') ? (+c.slice(6) < 0 ? 'Wheel up' : 'Wheel down') : KP.input.codeName(c).replace(/^L /, '') + ' (hold)'));
      if (wheels[b]) list.push(wheels[b].title + ': button wheel (hold, then the right stick)');
      if ((b === LT || b === RT) && !own[b]) list.push(b === RT ? 'Wheel up' : 'Wheel down');
      if (def && def.grid && def.grid.button === b) list.push('The square the left stick points at');
      if (list.length) out.push({ slot: b, label: list.join(', ') });
    }
    return out;
  };
  let capture = null;
  PAD.captureNext = (cb) => { if (capture) capture(-1); capture = cb; };
  PAD.cancelCapture = () => { const cb = capture; capture = null; if (cb) cb(-1); };
  PAD.capturing = () => !!capture;
  // the button an action is on (for showing on screen), or null: its own button, the wheel it is in, or the left stick
  PAD.nameOf = function (action, def, match, short, how) {
    for (const [b, codes] of Object.entries(PAD.map(def, match))) if (codes.includes('@' + action)) return PAD.btn(real(b, def, match), short);
    for (const [b, w] of Object.entries(PAD.wheels(def, match))) if (w.items.some((i) => i[0] === action)) return PAD.btn(real(b, def, match), short) + (how ? ' wheel' : '');
    if (action === 'pause') return PAD.btn(START, short);
    if (cmode && match === false && !how) return null; // (Cursor mode: the left stick is not for moving)
    const e = PAD.eff(def); if (e && e.grid && match !== false && e.grid.items.includes(action)) return PAD.btn(real(e.grid.button, def, match), short);
    const alt = C().padSwap; return PAD.moves(def).includes('@' + action) ? (short ? (alt ? 'RS' : 'LS') : alt ? 'Right stick' : 'Left stick') : null;
  };
  // what to show for an action of the game being played, while the controller is what is being used
  const inMatch = () => (cmode ? false : KP.host.inMatch); // (K5-P: in Cursor mode the buttons are the plain ones)
  PAD.label = (action, gid, short) => { const d = KP.host && KP.host.current; if (!used || !d || (gid !== undefined && gid !== d.id)) return null; return cmode && PAD.moves(d).includes('@' + action) ? null : PAD.nameOf(action, d, inMatch(), short); };
  // (K5-N) the game whose buttons to name, as { def, match }, or null when the keyboard and mouse are being used. how: for its
  // How to Play (open anywhere, and always about its matches).
  PAD.view = function (gid, how) {
    if (!used) return null;
    const d = KP.host && KP.host.current;
    if (how) { const g = KP.games.byId[gid]; return g ? { def: g, match: true } : null; }
    return d && (gid === undefined || gid === d.id) ? { def: d, match: inMatch() } : null;
  };
  // the buttons that are the mouse wheel, and the button that is a key ('ShiftLeft') in a game
  PAD.wheelName = function (v) {
    const own = (v.match !== false && PAD.eff(v.def).pad) || {}, map = PAD.map(v.def, v.match), bs = Object.keys(map).filter((b) => map[b].some((x) => x.startsWith('wheel:'))).map(Number);
    if (!bs.length) for (const b of [LT, RT]) if (!own[b]) bs.push(b);
    const names = bs.map((b) => PAD.btn(real(b, v.def, v.match)));
    return names.includes('D-pad up') && names.includes('D-pad down') ? 'D-pad up / down' : names.join(' / ') || null;
  };
  PAD.keyName = function (v, code) { const p = /^Pad(\d+)$/.exec(code); if (p) return PAD.btn(+p[1]); for (const [b, codes] of Object.entries(PAD.map(v.def, v.match))) if (codes.includes(code)) return PAD.btn(real(b, v.def, v.match)); return null; };
  let wheel = null, wheelEl = null; // the open wheel: { b, items, i }
  // (K5-S) a wheel with more than eight things has pages
  PAD.perPage = 8;
  function turnPage(w, d) { const n = Math.ceil(w.all.length / PAD.perPage); w.page = (w.page + d) % n; w.items = w.all.slice(w.page * PAD.perPage, (w.page + 1) * PAD.perPage); w.i = -1; w.title = w.name + (n > 1 ? ' ' + (w.page + 1) + '/' + n + ' · ' + PAD.btn(real(2, KP.host.current, inMatch())) + ': more' : ''); }
  function closeWheel() { wheel = null; if (wheelEl) wheelEl.hidden = true; }
  function drawWheel(w) {
    if (!wheelEl) { wheelEl = KP.h('div', { id: 'pad-wheel', 'aria-hidden': 'true' }); document.getElementById('root').append(wheelEl); }
    wheelEl.hidden = false;
    const n = w.items.length;
    wheelEl.replaceChildren(KP.h('b', {}, w.title), ...w.items.map(([, text], i) => { const a = (i / n) * Math.PI * 2; return KP.h('span', { class: i === w.i ? 'on' : null, style: 'left:' + (50 + Math.sin(a) * 38) + '%;top:' + (50 - Math.cos(a) * 38) + '%' }, text); }));
  }

  /* ---------- menus: which button is next in a direction ---------- */
  // from, to: { x, y, w, h }. Smaller is better; Infinity = not in that direction.
  PAD.score = function (from, to, dir) {
    const fx = from.x + from.w / 2, fy = from.y + from.h / 2, tx = to.x + to.w / 2, ty = to.y + to.h / 2;
    const side = dir === 'left' || dir === 'right', sign = dir === 'left' || dir === 'up' ? -1 : 1;
    const ahead = (side ? tx - fx : ty - fy) * sign;
    const gap = side ? (sign > 0 ? to.x - (from.x + from.w) : from.x - (to.x + to.w)) : (sign > 0 ? to.y - (from.y + from.h) : from.y - (to.y + to.h));
    if (ahead <= 1 || gap < -Math.min(side ? from.w : from.h, side ? to.w : to.h) * 0.6) return Infinity;
    const off = side ? Math.max(0, to.y - (from.y + from.h), from.y - (to.y + to.h)) : Math.max(0, to.x - (from.x + from.w), from.x - (to.x + to.w));
    return Math.max(0, gap) + off * 3 + (side ? Math.abs(ty - fy) : Math.abs(tx - fx)) * 0.25;
  };
  PAD.pick = function (from, list, dir) {
    let best = -1, bs = Infinity;
    list.forEach((r, i) => { const s = PAD.score(from, r, dir); if (s < bs) { bs = s; best = i; } });
    return best;
  };
  // which of four ways a stick is clearly pushed
  const way = (v) => (Math.hypot(v.x, v.y) < 0.5 ? null : Math.abs(v.x) > Math.abs(v.y) ? (v.x > 0 ? 'right' : 'left') : v.y > 0 ? 'down' : 'up');
  const rect = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
  function menuRoot() {
    const modals = document.querySelectorAll('#modal-root .modal');
    if (modals.length) return modals[modals.length - 1];
    if (KP.host.current) return document.querySelector('.game-overlay:not([hidden])') || document.querySelector('.game-hud');
    return document.getElementById('app');
  }
  const items = (root) => [...root.querySelectorAll('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
    .filter((el) => !el.disabled && el.type !== 'file' && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
  function focus(el) {
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    lastRect = rect(el);
  }
  // the focused button, or (if the screen was redrawn and it is gone) the one nearest to where it was
  function current(root, list) {
    const el = document.activeElement;
    if (el && el !== document.body && root.contains(el) && list.includes(el)) return el;
    return null;
  }
  function settle(root, list) {
    if (!list.length) return null;
    let best = list.find((el) => el.matches('.btn.primary, .tab[aria-selected="true"]')) || list[0];
    if (lastRect) { let bd = Infinity; for (const el of list) { const r = rect(el), d = Math.hypot(r.x - lastRect.x, r.y - lastRect.y); if (d < bd) { bd = d; best = el; } } }
    focus(best);
    return best;
  }
  const fire = (el, type) => el.dispatchEvent(new Event(type, { bubbles: true }));
  // left / right on a slider, a list or a number box changes it instead of moving on
  function nudge(el, d) {
    if (el.tagName === 'SELECT') {
      let i = el.selectedIndex + d; while (el.options[i] && el.options[i].disabled) i += d;
      if (el.options[i]) { el.selectedIndex = i; fire(el, 'input'); fire(el, 'change'); }
      return true;
    }
    if (el.tagName === 'INPUT' && (el.type === 'range' || el.type === 'number')) {
      const v = el.value; if (d > 0) el.stepUp(); else el.stepDown();
      if (el.value !== v) { fire(el, 'input'); fire(el, 'change'); }
      return true;
    }
    return false;
  }
  function menuMove(dir) {
    const root = menuRoot(); if (!root) return;
    const list = items(root), el = current(root, list);
    if (!el) { settle(root, list); return; }
    lastRect = rect(el);
    if ((dir === 'left' || dir === 'right') && nudge(el, dir === 'left' ? -1 : 1)) return;
    const others = list.filter((x) => x !== el && !el.contains(x) && !x.contains(el)), i = PAD.pick(rect(el), others.map(rect), dir);
    if (i >= 0) focus(others[i]);
  }
  // (K6-D) a field to type in: the keys on the screen
  function typed(el) {
    if (el.tagName !== 'INPUT' || !/^(text|search|password)$/.test(el.type) || !KP.ui.keys) return false;
    KP.ui.keys(el, () => { if (el.isConnected) focus(el); });
    return true;
  }
  function menuPress() {
    const root = menuRoot(); if (!root) return;
    const list = items(root), el = current(root, list);
    if (!el) { settle(root, list); return; }
    lastRect = rect(el);
    if (el.tagName === 'SELECT') { nudge(el, el.selectedIndex === el.options.length - 1 ? -el.selectedIndex : 1); return; }
    if (typed(el)) return;
    if (el.tagName === 'SPAN') el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true })); else el.click();
  }
  function menuBack() {
    const root = menuRoot(); if (!root) return;
    const x = root.matches('.modal') && root.querySelector('.modal-head .icon-btn');
    if (x) x.click(); else if (KP.host.current && KP.host.paused) KP.host.resume();
  }
  function menuTab(d) {
    if (KP.host.current || KP.ui.modalOpen()) return;
    const tabs = [...document.querySelectorAll('#app .tabs .tab')], i = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true'), n = tabs[(Math.max(0, i) + d + tabs.length) % tabs.length];
    if (n) { n.click(); focus(n); }
  }
  // (K5-Z) How to play, one press away: Y (or View) opens it for the game you are on in the hub, and in the pause menu.
  // The same button closes it.
  let backTo = null; // (the card it was opened from: that is where you are again once it closes)
  function menuHelp() {
    const root = menuRoot(); if (!root) return;
    if (root.querySelector('.howto')) { menuBack(); return; }
    if (root.matches('.modal')) return;
    if (KP.host.current) { if (KP.host.paused && !KP.host.ended) KP.host.help(); return; }
    const el = document.activeElement, wrap = el && el.closest && el.closest('.card-wrap'), b = wrap && wrap.querySelector('.card-help');
    if (b) { backTo = el; b.click(); } else if (root.querySelector('.card-help')) KP.ui.toast('Move to a game first, then press ' + PAD.btn(3) + '.', '', 1800);
  }
  // (K6-S) X makes the game you are on (or under the cursor) a favourite, or not
  function menuFav(t) {
    if (KP.host.current || KP.ui.modalOpen() || !KP.favs) return;
    const el = t || document.activeElement, wrap = el && el.closest && el.closest('.card-wrap'), star = wrap && wrap.querySelector('.card-fav');
    if (star) { const had = document.activeElement && wrap.contains(document.activeElement); star.click(); if (had || !t) { const s = document.querySelector('[data-key="' + wrap.dataset.key + '"] .card-fav'); if (s && !pcur) focus(s); } }
    else if (document.querySelector('.card-fav')) KP.ui.toast('Move to a game first, then press ' + PAD.btn(2) + '.', '', 1800);
  }
  // the names of those buttons, for the little labels on the screen
  function names() {
    const st = document.body && document.body.style; if (!st || !st.setProperty) return;
    st.setProperty('--pad-y', JSON.stringify(PAD.btn(3, true))); st.setProperty('--pad-view', C().padCursorBtn === 'view' ? 'none' : JSON.stringify(PAD.btn(8, true)));
  }
  const reading = () => { const r = menuRoot(); return !!(r && r.matches && r.matches('.modal') && r.querySelector('.howto')); };
  function menuScroll(y, dt) {
    const root = menuRoot(); if (!root || !y) return;
    const on = document.activeElement; let el = on && on !== document.body && root.contains(on) ? on : root;
    while (el && el.nodeType === 1 && !(el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY))) el = el.parentElement;
    (el || document.scrollingElement).scrollTop += y * PAD.scroll * dt;
  }

  /* ---------- the cursor ---------- */
  // how the cursor looks (K5-P): a small picture, the same for the controller and (if you want) the mouse
  const INK = { white: '#ffffff', yellow: '#ffd84a', red: '#ff4b4b', green: '#58e06a', cyan: '#4fe3ff', pink: '#ff7ad1', black: '#111111' };
  PAD.cross = function (c) {
    const col = INK[c.crossColor] || INK.white, edge = c.crossColor === 'black' ? '#ffffff' : '#000000', k = (c.crossSize || 100) / 100, size = Math.round(28 * k), arrow = c.cross === 'arrow';
    const shape = {
      ring: '<circle cx="14" cy="14" r="9.5" fill="none" W3/><circle cx="14" cy="14" r="2" F/>',
      cross: '<path d="M14 3V10M14 18V25M3 14H10M18 14H25" fill="none" W3/><circle cx="14" cy="14" r="1.3" F/>',
      dot: '<circle cx="14" cy="14" r="4" F/>',
      target: '<circle cx="14" cy="14" r="8" fill="none" W2/><path d="M14 1.5V8M14 20V26.5M1.5 14H8M20 14H26.5" fill="none" W2/>',
      arrow: '<path d="M3 2L3 21L8.4 16.2L12 24.5L15.4 23L11.8 15L19 14.6Z" F/>',
    }[c.cross] || '';
    const draw = (color, extra) => shape.replace(/W(\d)/g, (_, n) => 'stroke="' + color + '" stroke-linecap="round" stroke-width="' + (+n + extra) + '"').replace(/ F\//g, ' fill="' + color + '"' + (extra ? ' stroke="' + color + '" stroke-width="' + extra + '"' : '') + '/');
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '" viewBox="0 0 28 28">' + (c.crossOutline === false ? '' : draw(edge, 2.6)) + draw(col, 0) + '</svg>';
    return { url: 'data:image/svg+xml,' + encodeURIComponent(svg), size, hot: arrow ? Math.round(3 * k) : Math.round(size / 2) };
  };
  PAD.applyCross = function () {
    names();
    const c = C(), x = PAD.cross(c), html = document.documentElement;
    if (!html || !html.style.setProperty) return;
    html.style.setProperty('--cross', 'url("' + x.url + '")'); html.style.setProperty('--cross-size', x.size + 'px'); html.style.setProperty('--cross-hot', -x.hot + 'px');
    // (the mouse's is drawn by the system itself, so it costs no time at all)
    html.style.setProperty('--cross-mouse', 'url("' + x.url + '") ' + x.hot + ' ' + x.hot + ', auto'); html.dataset.crossMouse = c.crossMouse;
  };
  function showCursor(on, at) {
    if (!cursorEl) { if (!on) return; cursorEl = KP.h('div', { id: 'pad-cursor', 'aria-hidden': 'true' }); document.getElementById('root').append(cursorEl); }
    cursorEl.hidden = !on;
    if (on) { const p = at || KP.input.toPage(cur.x, cur.y); if (p) cursorEl.style.transform = 'translate3d(' + p.x + 'px,' + p.y + 'px,0)'; }
  }
  // the mouse or keyboard was used: the pad's cursor and focus ring go away
  function otherDevice() { if (capture) PAD.cancelCapture(); if (!used) return; used = false; if (KP.padHints) KP.padHints.off(); document.body.classList.remove('pad-on'); showCursor(false); closeWheel(); letGo(); }
  function letGo() { KP.input.setSticks(null); off = null; for (const c of held) KP.input.hold(c, false); held = new Set(); }

  /* ---------- every frame ---------- */
  const playing = () => !!KP.host.current && !KP.host.paused && !KP.host.ended && !KP.ui.modalOpen();
  // gp: a Gamepad (or a made-up one, in tests). dt: seconds since the last poll.
  PAD.poll = function (gp, dt) {
    if (gp.id) name = gp.id;
    const c = C(), dead = c.padDead / 100;
    let L = PAD.stick(gp.axes[0], gp.axes[1], dead), R = PAD.stick(gp.axes[2], gp.axes[3], dead);
    if (c.padSwap) [L, R] = [R, L];
    const down = []; for (let i = 0; i < 16; i++) { const b = gp.buttons[i]; down[i] = !!b && (i === LT || i === RT ? b.value > PAD.trigger : b.pressed); }
    const toggled = used && !capture && cursorButton(down, dt, c);
    const hit = (i) => down[i] && !was[i] && !block, any = down.some(Boolean) || L.x || L.y || R.x || R.y;
    if (any && !used) { used = true; names(); document.body.classList.add('pad-on'); const m = KP.input.mouse; cur = { x: m.x, y: m.y }; }
    if (!used) { was = down; return; }
    if (capture) { // (waiting for a button: Start cancels; the press does nothing else)
      const b = down.findIndex((d, i) => d && !was[i]); was = down;
      if (b >= 0) { const cb = capture; capture = null; block = true; cb(b === START ? -1 : b); }
      return;
    }
    const m2 = !playing() ? 'menu' : KP.host.inMatch === false ? 'game menu' : 'game';
    if (m2 !== mode) { mode = m2; block = down.some(Boolean); closeWheel(); letGo(); rep.dir = null; lastRect = mode === 'menu' ? null : lastRect; } // (a press that changed the screen does nothing on the new one)
    if (toggled) { cmode = !cmode; closeWheel(); letGo(); drag = null; pcur = null; block = true; rep.dir = null; document.body.classList.toggle('pad-cursor-mode', cmode); KP.ui.toast(cmode ? 'Cursor mode: on' : 'Cursor mode: off', 'ok', 1400); }
    if (block && !down.some(Boolean)) block = false;
    if (mode === 'game' && !cmode) { const l = PAD.layout(KP.host.current.id); game(l.map((b) => down[b]), (i) => hit(l[i]), L, R, dt, c); } else if (mode !== 'menu') game(down, hit, L, R, dt, c); else if (cmode) menuCursor(hit, down, L, R, dt, c); else menu(hit, down, L, R, dt);
    was = down; if (KP.padHints) KP.padHints.tick(dt);
  };
  // the button (or L3 and R3 together) that turns Cursor mode on and off. True when it was just pressed. down is changed: a
  // press that is (or may yet be) for this does nothing else.
  function cursorButton(down, dt, c) {
    const w = c.padCursorBtn; let hit = false;
    if (w === 'both') {
      if (down[10] && down[11] && !(mute[10] && mute[11])) { hit = true; mute[10] = mute[11] = true; }
      for (const i of [10, 11]) {
        const on = down[i];
        if (mute[i]) { down[i] = false; if (!on) mute[i] = false; stickT[i] = 0; continue; }
        if (on) { stickT[i] += dt; if (stickT[i] < PAD.together) down[i] = false; } else { if (stickT[i] > 0 && stickT[i] < PAD.together) down[i] = true; stickT[i] = 0; } // (wait a moment for the other one; a quick tap still counts)
      }
    } else {
      const i = { r3: 11, l3: 10, view: 8 }[w];
      if (i !== undefined) { if (down[i] && !mute[i]) hit = true; mute[i] = down[i]; down[i] = false; }
    }
    return hit;
  }
  const accel = (c) => (c.padAccel === undefined ? PAD.curve : 1 + c.padAccel * 0.008); // (K6-D: was 0.014: small pushes were squashed so much that the cursor seemed to start late)
  // a stick as a speed: 0 to 1, slow near the middle
  const push = (v, c) => { const len = Math.hypot(v.x, v.y), k = len ? Math.pow(len, accel(c)) / len : 0; return { x: v.x * k, y: v.y * k }; };
  function game(down, hit, L, R, dt, c) {
    const match = inMatch(), def = match === false ? KP.host.current : PAD.eff(KP.host.current), W = def.width, H = def.height, play = match !== false; // (a style only counts in a match)
    if (lastGame !== KP.host.current) { lastGame = KP.host.current; off = null; cur = { x: W / 2, y: H / 2 }; }
    if (hit(START)) { closeWheel(); letGo(); KP.host.pause(); return; }
    if (mode === 'game menu' && hit(8) && def.howTo) { closeWheel(); letGo(); KP.host.help(); return; } // (K5-O: View in a game's menus)
    let sp = PAD.cursor * (c.padSpeed / 100) * (W / 960);
    const want = new Set();
    // a button wheel: hold its button, tilt the right stick, let go
    const wheels = PAD.wheels(def, match);
    if (!wheel) for (const b of Object.keys(wheels)) if (hit(+b)) { const now = KP.host.padItems && KP.host.padItems(+b) || wheels[b]; wheel = { b: +b, name: now.title, all: now.items, page: 0, i: -1 }; turnPage(wheel, 0); drawWheel(wheel); break; }
    if (wheel) {
      if (hit(2) && wheel.all.length > PAD.perPage) { turnPage(wheel, 1); drawWheel(wheel); } // (K5-S: X = the next page of a long wheel)
      const i = PAD.slice(R.x, R.y, wheel.items.length);
      if (i >= 0 && i !== wheel.i) { wheel.i = i; drawWheel(wheel); }
      if (hit(B)) { const b = wheel.b; closeWheel(); wheelOff = b; } else if (!down[wheel.b]) { if (wheel.i >= 0) want.add('@' + wheel.items[wheel.i][0]); closeWheel(); }
    }
    const open = !!wheel || (wheelOff >= 0 && down[wheelOff]); if (!open) wheelOff = -1;
    if (wheel) R = { x: 0, y: 0 };
    const spots = !wheel && !block ? KP.host.padSpots : null, hop = !!spots && !cmode && (!play || def.padHop === true); // (K6-D: hop = the left stick jumps too: in a game's menus, and where a game says so with padHop)
    // // (K5-L: the d-pad jumps the cursor between a game's own spots)
    if (spots) {
      const d = down[UP] ? 'up' : down[DOWN] ? 'down' : down[LEFT] ? 'left' : down[RIGHT] ? 'right' : hop ? way(L) : null;
      if (!d) rep.dir = null;
      else if (d !== rep.dir || (rep.t -= dt) <= 0) { rep = { dir: d, t: d !== rep.dir ? PAD.first : PAD.again }; jump(spots, d); }
    }
    KP.input.setSticks(play && def.analog && !cmode && !block ? { l: { x: L.x, y: L.y }, r: { x: R.x, y: R.y } } : null);
    const v = play && def.analog === true ? { x: 0, y: 0 } : push(R, c);
    if (play && def.cursorStick === 'left') { const l = push(L, c); v.x = l.x; v.y = l.y; }
    if (play && def.cursorStick === 'both' && !cmode) { const l = push(L, c); v.x += l.x; v.y += l.y; const n = Math.hypot(v.x, v.y); if (n > 1) { v.x /= n; v.y /= n; } } // (K6-D)
    if (cmode) { // both sticks move it, LB is slow and exact, RB fast, the d-pad nudges
      const l = push(L, c); v.x += l.x; v.y += l.y; const n = Math.hypot(v.x, v.y); if (n > 1) { v.x /= n; v.y /= n; }
      sp *= down[LB] ? PAD.slow : down[RB] ? PAD.fast : 1;
      const d = spots ? null : down[UP] ? 'up' : down[DOWN] ? 'down' : down[LEFT] ? 'left' : down[RIGHT] ? 'right' : null;
      if (!spots && !block) {
        if (!d) rep.dir = null;
        else if (d !== rep.dir || (rep.t -= dt) <= 0) { rep = { dir: d, t: d !== rep.dir ? PAD.first : 0.03 }; const s = PAD.nudge * (W / 960); cur.x += (d === 'right') * s - (d === 'left') * s; cur.y += (d === 'down') * s - (d === 'up') * s; }
      }
    }
    // (it slows down over what can be pressed)
    if (c.padSticky && spots && spots.some((s) => cur.x >= s.x && cur.x <= s.x + s.w && cur.y >= s.y && cur.y <= s.y + s.h)) sp *= PAD.sticky;
    const x0 = cur.x, y0 = cur.y;
    let home = false;
    if (play && def.home && !cmode && !wheel) {
      const a = KP.host.padAim || { x: W / 2, y: H / 2, rx: W * 0.45, ry: H * 0.45 }, tilt = Math.hypot(R.x, R.y);
      if (!off) off = { x: 0, y: 0 };
      if (tilt > 0 || def.home === 'spring') { const k = Math.min(1, dt * PAD.ease); off.x += (R.x - off.x) * k; off.y += (R.y - off.y) * k; }
      cur.x = a.x + off.x * a.rx; cur.y = a.y + off.y * a.ry; v.x = v.y = 0; home = true;
    }
    { const p = play && def._styled && !cmode && KP.host.padFollow; if (p) { cur.x = p.x; cur.y = p.y; v.x = v.y = 0; } } // (what the stick slid takes the cursor along)
    if (play && def.grid && !cmode) { const i = GRID[PAD.slice(L.x, L.y, 8)], p = i !== undefined && KP.host.padCell(i); if (p) { cur.x = p.x; cur.y = p.y; } }
    cur.x = Math.max(0, Math.min(W, cur.x + v.x * sp * dt)); cur.y = Math.max(0, Math.min(H, cur.y + v.y * sp * dt));
    const cursor = match === false || def.padCursor !== false;
    if (cursor) KP.input.point(cur.x, cur.y, home ? cur.x - x0 : v.x * sp * dt, home ? cur.y - y0 : v.y * sp * dt); else KP.input.away(); // (no cursor: nothing is pointed at either)
    showCursor(cursor);
    if (!block) {
      const map = PAD.map(def, match), mv = PAD.moves(def);
      for (const [b, codes] of Object.entries(map)) if (down[b] && !(open && b < 4) && !((spots || cmode) && b >= UP)) codes.forEach((x) => want.add(x)); // (A B X Y wait while a wheel is open)
      if (play && def.grid && !cmode && down[def.grid.button]) { const i = GRID[PAD.slice(L.x, L.y, 8)], id = '@' + def.grid.items[i === undefined ? 4 : i], now = [...held].find((x) => def.grid.items.includes(x.slice(1))); want.add(now || id); } // (held: it stays the one it was pressed on)
      if (cmode || hop) { /* (the left stick is the cursor too, or jumps) */ } else if (def.padStick === 4 && match !== false) { four = PAD.four(L.x, L.y, four); if (four >= 0 && mv[four]) want.add(mv[four]); } else {
      const tilt = [L.y < -0.35, L.y > 0.35, L.x < -0.35, L.x > 0.35]; tilt.forEach((on, i) => { if (on && mv[i]) want.add(mv[i]); }); }
      const own = (match !== false && def.pad) || {};
      let wh = (down[RT] && !own[RT] ? -1 : 0) + (down[LT] && !own[LT] ? 1 : 0);
      for (const x of [...want]) if (x.startsWith('wheel:')) { wh = +x.slice(6); want.delete(x); }
      wheelT = wh ? wheelT - dt : 0;
      if (wh && wheelT <= 0) { KP.input.wheel(wh); wheelT = PAD.wheel; }
    }
    for (const x of held) if (!want.has(x)) KP.input.hold(x, false);
    for (const x of want) KP.input.hold(x, true, held.has(x));
    held = want;
  }
  function jump(spots, dir) {
    // the spot the cursor is on now (the smallest, if it is on several); from anywhere else, just the point it is at
    const on = spots.filter((s) => cur.x >= s.x && cur.x <= s.x + s.w && cur.y >= s.y && cur.y <= s.y + s.h).sort((a, b) => a.w * a.h - b.w * b.h)[0];
    const from = on || { x: cur.x, y: cur.y, w: 0, h: 0 }, list = spots.filter((s) => s !== on), i = PAD.pick(from, list, dir);
    if (i < 0) return;
    cur.x = list[i].x + list[i].w / 2; cur.y = list[i].y + list[i].h / 2;
  }
  /* ---------- Cursor mode outside a game (K5-P): a pointer over the hub, windows and the pause menu ---------- */
  function under() {
    const el = document.elementFromPoint(pcur.x, pcur.y), t = el && el.closest('button, a[href], input, select, textarea, label, [tabindex]:not([tabindex="-1"])');
    return t && !t.disabled && t.tagName !== 'CANVAS' && t.type !== 'file' ? t : null;
  }
  function slide(el) {
    const r = el.getBoundingClientRect(), lo = +el.min || 0, hi = el.max === '' ? 100 : +el.max, step = +el.step || 1, k = Math.max(0, Math.min(1, (pcur.x - r.left) / (r.width || 1)));
    const v = String(Math.round((lo + k * (hi - lo)) / step) * step); if (el.value !== v) { el.value = v; fire(el, 'input'); }
  }
  function menuCursor(hit, down, L, R, dt, c) {
    const W = window.innerWidth, H = window.innerHeight;
    if (!pcur) { const el = document.activeElement, r = el && el !== document.body && el.getBoundingClientRect ? el.getBoundingClientRect() : null; pcur = r && r.width && el.tagName !== 'CANVAS' ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: W / 2, y: H / 2 }; }
    if (KP.input.capturing()) { showCursor(true, pcur); if (hit(B)) KP.input.cancelCapture(); return; }
    const a = push(L, c), v = push(R, c); v.x += a.x; v.y += a.y; const n = Math.hypot(v.x, v.y); if (n > 1) { v.x /= n; v.y /= n; }
    let t = under(), sp = PAD.cursor * (c.padSpeed / 100) * (W / 960) * (c.padSticky && t && !drag ? PAD.sticky : 1);
    pcur.x = Math.max(0, Math.min(W - 1, pcur.x + v.x * sp * dt)); pcur.y = Math.max(0, Math.min(H - 1, pcur.y + v.y * sp * dt));
    const dir = down[UP] ? 'up' : down[DOWN] ? 'down' : down[LEFT] ? 'left' : down[RIGHT] ? 'right' : null;
    if (!dir || block) rep.dir = null;
    else if (dir !== rep.dir || (rep.t -= dt) <= 0) { // the d-pad still jumps from button to button, and takes the cursor along
      rep = { dir, t: dir !== rep.dir ? PAD.first : PAD.again }; menuMove(dir);
      const el = document.activeElement; if (el && el !== document.body && el.tagName !== 'CANVAS') { const r = el.getBoundingClientRect(); pcur = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
    }
    showCursor(true, pcur);
    if (drag) { if (down[A] && drag.isConnected) { slide(drag); return; } if (drag.isConnected) fire(drag, 'change'); drag = null; }
    t = under();
    if ((v.x || v.y) && t && t !== document.activeElement && t.tagName !== 'LABEL') { t.focus({ preventScroll: true }); lastRect = rect(t); }
    menuScroll((down[LT] ? 1 : 0) - (down[RT] ? 1 : 0), dt);
    if (hit(A)) {
      if (!t) return;
      if (typed(t)) { /* (the keys are on the screen now) */ } else if (t.tagName === 'INPUT' && t.type === 'range') { drag = t; slide(t); } else if (t.tagName === 'SELECT') { t.focus({ preventScroll: true }); nudge(t, t.selectedIndex === t.options.length - 1 ? -t.selectedIndex : 1); }
      else if (t.tagName === 'SPAN') t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true })); else t.click();
    } else if (hit(3) || hit(8)) menuHelp(); else if (hit(2)) menuFav(t); else if (hit(B)) menuBack(); else if (hit(LB)) menuTab(-1); else if (hit(RB)) menuTab(1);
    else if (hit(START) && KP.host.current && KP.host.paused && !KP.ui.modalOpen()) KP.host.resume();
  }
  function menu(hit, down, L, R, dt) {
    showCursor(false);
    const dir = down[UP] || L.y < -0.55 ? 'up' : down[DOWN] || L.y > 0.55 ? 'down' : down[LEFT] || L.x < -0.55 ? 'left' : down[RIGHT] || L.x > 0.55 ? 'right' : null;
    if (KP.input.capturing()) { if (hit(B)) KP.input.cancelCapture(); return; } // (waiting for a key: B cancels)
    if (!dir || block) rep.dir = null;
    else if (reading() && (dir === 'up' || dir === 'down')) rep = { dir, t: PAD.first };
    else if (dir !== rep.dir) { rep = { dir, t: PAD.first }; menuMove(dir); } else if ((rep.t -= dt) <= 0) { rep.t = PAD.again; menuMove(dir); }
    if (reading() && (dir === 'up' || dir === 'down')) { menuScroll(dir === 'up' ? -0.8 : 0.8, dt); } // (K5-Z: in How to play, up and down read on)
    menuScroll(R.y, dt);
    if (backTo && !KP.ui.modalOpen()) { if (backTo.isConnected && !KP.host.current) focus(backTo); backTo = null; }
    // the button you were on was redrawn (a list was changed, something was bought): go to the one now in its place
    if (lastRect) { const root = menuRoot(), on = document.activeElement; if (root && !(on && on !== document.body && root.contains(on) && on !== root && !on.disabled && on.getClientRects().length)) { const list = items(root); if (list.length) settle(root, list); } } // (K6-D: only when you really are nowhere: it used to measure every button on the page on every frame)
    if (hit(A)) menuPress(); else if (hit(3) || hit(8)) menuHelp(); else if (hit(2)) menuFav(); else if (hit(B)) menuBack(); else if (hit(LB)) menuTab(-1); else if (hit(RB)) menuTab(1);
    else if (hit(START) && KP.host.current && KP.host.paused && !KP.ui.modalOpen()) KP.host.resume();
  }
  let last = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!C().padOn || !document.hasFocus()) { if (held.size) letGo(); return; }
    const pads = [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter((p) => p && p.connected);
    const p = pads.find((q) => q.buttons.some((b) => b.pressed) || q.axes.some((a) => Math.abs(a) > 0.5)) || pads.find((q) => q.index === index) || pads[0];
    if (!p) return;
    if (p.index !== index || p.id !== name) { index = p.index; name = p.id; was = []; block = true; }
    try { PAD.poll(p, dt); } catch (e) { console.error('[KP] controller', e); }
  }
  PAD.init = function () {
    window.addEventListener('gamepadconnected', (e) => { KP.ui.toast('🎮 Controller connected' + (e.gamepad.mapping === 'standard' ? '' : ' (an unusual one: its buttons may be mixed up)'), 'ok', 4000); });
    window.addEventListener('gamepaddisconnected', (e) => { if (e.gamepad.index !== index) return; index = -1; letGo(); if (used && playing()) KP.host.pause(); otherDevice(); KP.ui.toast('🎮 Controller disconnected', 'warn', 4000); });
    window.addEventListener('mousemove', (e) => { if (e.isTrusted && (e.movementX || e.movementY)) otherDevice(); }, { passive: true });
    window.addEventListener('pointerdown', (e) => { if (used && e.isTrusted && e.pointerType === 'touch') otherDevice(); }, true);
    window.addEventListener('keydown', (e) => { if (e.isTrusted) otherDevice(); }, true);
    // (K5-P) read just before the game's updates, every screen frame, whatever the FPS limit: it used to be read after them, a frame late
    if (KP.loop && KP.loop.early) KP.loop.early(frame); else { const loop = (n) => { requestAnimationFrame(loop); frame(n); }; requestAnimationFrame(loop); }
    if (KP.on) KP.on('settings', PAD.applyCross);
    PAD.applyCross();
  };
  Object.defineProperty(PAD, 'state', { get: () => ({ used, mode, cursor: cmode, at: pcur, block, wheel: wheel && { title: wheel.title, i: wheel.i, items: wheel.items.map((x) => x[0]) }, held: [...held], x: cur.x, y: cur.y }) });
})(globalThis.KP);
