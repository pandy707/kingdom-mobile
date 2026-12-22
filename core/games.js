/* Game registry + game host (the screen a game runs in: canvas, pause menu, end screen).
   Adding a game = one file in games/ that calls KP.registerGame({...}). See games/_TEMPLATE.js. */
(function (KP) {
  'use strict';
  const h = KP.h;

  /* ================= Registry ================= */

  const registry = { list: [], byId: {}, errors: [] };

  function register(def) {
    const fail = (msg) => {
      const err = 'Game "' + ((def && (def.id || def.name)) || '?') + '": ' + msg;
      registry.errors.push(err);
      console.error('[KP] ' + err);
      return false;
    };
    if (!KP.isObj(def)) return fail('registerGame needs an object.');
    if (typeof def.id !== 'string' || !KP.ID_RE.test(def.id)) return fail('id must be letters, numbers, - or _.');
    if (registry.byId[def.id]) return fail('another game already uses this id.');
    if (typeof def.name !== 'string' || !def.name.trim()) return fail('name is missing.');
    if (def.kind !== 'mini' && def.kind !== 'progressive' && def.kind !== 'app') return fail('kind must be "mini", "progressive" or "app".'); // (K9-Z: app = the Applications tab)
    if (typeof def.create !== 'function') return fail('create(ctx) function is missing.');
    const actions = Array.isArray(def.actions) ? def.actions.filter((a) =>
      KP.isObj(a) && KP.ID_RE.test(a.id || '') && typeof a.label === 'string' && Array.isArray(a.keys)) : [];
    const clean = Object.assign({}, def, {
      actions: actions.map((a) => ({ id: a.id, label: a.label, keys: [a.keys[0] || null, a.keys[1] || null] })),
      width: Number(def.width) > 0 ? Number(def.width) : 960,
      height: Number(def.height) > 0 ? Number(def.height) : 540,
      description: typeof def.description === 'string' ? def.description : '',
      howTo: cleanHowTo(def.howTo),
      achievements: KP.achievements ? KP.achievements.clean(def.achievements) : [],
    });
    registry.list.push(clean);
    registry.byId[clean.id] = clean;
    KP.emit('games:changed');
    return true;
  }

  // "How to play": { goal: 'one line', steps: [...], controls: [...], tips: [...] } (all optional text).
  function cleanHowTo(o) {
    if (!KP.isObj(o)) return null;
    const list = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim().slice(0, 1600)).slice(0, 80) : []); // (K5-I: was 14, K10-V: was 40, which silently dropped lines)
    const out = { goal: typeof o.goal === 'string' ? o.goal.trim().slice(0, 300) : '', steps: list(o.steps), controls: list(o.controls), tips: list(o.tips) };
    return out.goal || out.steps.length || out.controls.length ? out : null;
  }
  // Open the How to play window for a game. onClose runs when it's closed.
  KP.showHowTo = function (def, onClose, okLabel) {
    const H = def && def.howTo;
    if (!H) return null;
    if (KP.achievements) KP.achievements.unlock(KP.achievements.HUB, 'bookworm');
    const sect = (title, items, numbered) => (items.length ? [h('h3', {}, title), h(numbered ? 'ol' : 'ul', { class: 'howto-list' }, items.map((x) => h('li', {}, KP.input.fill(x, def.id, true))))] : []);
    const body = h('div', { class: 'howto' },
      H.goal ? h('p', { class: 'howto-goal' }, KP.input.fill(H.goal, def.id, true)) : null,
      ...sect('How it works', H.steps, true),
      ...sect('Controls', H.controls),
      ...sect('Tips', H.tips),
      KP.PAD && KP.PAD.state.used && def.padStyles ? h('p', { class: 'howto-style' }, (() => { const st = KP.PAD.styles(def).find((s) => s.id === KP.PAD.styleOf(def.id)); return 'Controller style: ' + st.name + '. ' + KP.PAD.styleInfo(def, st) + ' (' + KP.PAD.styles(def).length + ' to pick from, in Settings › Controls.)'; })()) : null,
      h('p', { class: 'dim small' }, 'You can change every key, and every controller button, in Settings › Controls.'));
    return KP.ui.modal({ title: 'How to play — ' + def.name, body, wide: true, buttons: [{ label: okLabel || 'Got it', kind: 'primary' }], onClose });
  };

  // (K4-X) A game of one kind ('mini' or 'progressive') picked at random, or null when there is none. avoid: an id
  // not to pick (when there is another to pick instead), so "Random" twice in a row is never the same game. rnd: a
  // function giving 0 up to 1 (Math.random when left out; tests pass their own).
  registry.random = function (kind, avoid, rnd) {
    let list = registry.list.filter((g) => g.kind === kind);
    if (list.length > 1 && avoid) list = list.filter((g) => g.id !== avoid);
    if (!list.length) return null;
    return list[Math.min(list.length - 1, Math.floor((typeof rnd === 'function' ? rnd : Math.random)() * list.length))];
  };
  KP.games = registry;
  KP.registerGame = register;

  /* ================= Host ================= */

  const S = {
    def: null, inst: null, ctx: null, g: null, canvas: null,
    paused: false, ended: false, removeSub: null, sessionMs: 0, scale: 1,
  };
  let screen, stage, pauseBox, endBox, hud, titleEl, pauseBtn, showBtn, helpBtn;

  function buildDom() {
    screen = document.getElementById('game-screen');
    S.canvas = h('canvas', { id: 'game-canvas', tabindex: '0' });
    stage = h('div', { class: 'game-stage' }, S.canvas);
    titleEl = h('span', { class: 'game-title' });
    hud = h('div', { class: 'game-hud' },
      titleEl,
      // (K5-O) in a game's own menus, How to Play is one press away (F1 anywhere, or View on a controller in the menus)
      helpBtn = h('button', { class: 'btn small hud-help', hidden: true, onclick: () => help(), title: 'How to play (F1)' }, h('span', { class: 'pad-key view' }), '? How to play'),
      pauseBtn = h('button', { class: 'btn small hud-pause', onclick: () => pause(), title: 'Pause (Esc)' }, '❚❚ Pause'),
      // (K5-B) the result box can be hidden to look at the game behind it; this brings it back
      showBtn = h('button', { class: 'btn small primary', hidden: true, onclick: () => showEnd(true), title: 'Show the results again' }, '▣ Show results'));
    pauseBox = h('div', { class: 'game-overlay', hidden: true });
    endBox = h('div', { class: 'game-overlay', hidden: true });
    screen.append(stage, hud, pauseBox, endBox);
    S.g = S.canvas.getContext('2d');
    // (K11-W) on a phone the canvas is the whole screen and the game's own picture is a box in it: everybody who asks where
    // the canvas is (the mouse, the fingers, the games) gets that box, so taps land where they did
    const real = S.canvas.getBoundingClientRect.bind(S.canvas);
    S.canvas.getBoundingClientRect = () => { const r = real(), b = S.box; return b ? new DOMRect(r.left + b.x, r.top + b.y, b.w, b.h) : r; };
    bleedInto(S.g);
  }

  /* ---------- (K11-W) no black edges on a phone ----------
     The picture is laid out in a box clear of the notch and the controls, but what is behind it goes on to every edge of the
     screen. A game's own backdrop (a fill as big as the picture, or a bar right across it) is simply made longer; a picture
     as big as the box has its outermost line drawn out, soft, to the edges. ctx.bleed says how far the screen goes on each side,
     in the game's own units, for a game that draws more of its world there. */
  function bleedInto(g) {
    const fill = g.fillRect.bind(g), clear = g.clearRect.bind(g), image = g.drawImage.bind(g), E = 1.5;
    // the rectangle, made longer where it touches the box's edges (null: leave it as it is)
    const longer = (x, y, w, h) => {
      const B = S.bleed; if (!B || w < 0 || h < 0) return null;
      const m = g.getTransform(); if (m.b || m.c || !(m.a > 0 && m.d > 0)) return null;
      const V = S.view, k = S.scale, kx = m.a / k, ky = m.d / k, X = (m.e - S.ox) / k + x * kx, Y = (m.f - S.oy) / k + y * ky, X2 = X + w * kx, Y2 = Y + h * ky;
      const near = S.bleedSlack || E, L = X <= near, R = X2 >= V.w - near, T = Y <= near, D = Y2 >= V.h - near && (Y <= near || B.b * k < 120 * (window.devicePixelRatio || 1)); // (a bar at the bottom is not drawn out over the whole room of the controls)
      if (!(L && R) && !(T && D)) return null;
      const l = L && (X2 > near) ? Math.max(0, X + B.l) : 0, r = R ? Math.max(0, V.w + B.r - X2) : 0, t = T ? Math.max(0, Y + B.t) : 0, b = D ? Math.max(0, V.h + B.b - Y2) : 0;
      return { x: x - l / kx, y: y - t / ky, w: w + (l + r) / kx, h: h + (t + b) / ky, l, r, t, b, all: L && R && T && D };
    };
    g.fillRect = (x, y, w, h) => { const q = S.bleed && longer(x, y, w, h); if (!q) return fill(x, y, w, h); if (q.all && g.fillStyle !== '#000000' && !/^rgba/.test(g.fillStyle)) S.painted = true; /* (plain black is only the paper under a picture, a see-through colour only a shade over it) */ fill(q.x, q.y, q.w, q.h); };
    g.clearRect = (x, y, w, h) => { const q = S.bleed && longer(x, y, w, h); if (!q) return clear(x, y, w, h); if (q.all && S.layer3d) S.painted = true; clear(q.x, q.y, q.w, q.h); };
    g.drawImage = (...a) => {
      image(...a);
      if (!S.bleed || a.length === 3 && !a[0].width) return;
      const [x, y, w, h] = a.length === 9 ? a.slice(5) : a.length === 5 ? a.slice(1) : [a[1], a[2], a[0].width, a[0].height];
      const q = longer(x, y, w, h); if (q && q.all && !S.painted && g.globalAlpha === 1) { S.painted = true; if (q.l + q.r + q.t + q.b > 1) carryOn(image, fill); } // (nothing to add when the game's own picture is big enough)
    };
    S.carryOn = () => carryOn(image, fill);
  }
  let small = null; // (a little copy of the picture, so the carried-on edges come out soft)
  function carryOn(image, fill) {
    const g = S.g, c = S.canvas, x = S.ox, y = S.oy, w = Math.round(S.view.w * S.scale), h = Math.round(S.view.h * S.scale), l = x, r = c.width - x - w, t = y, b = c.height - y - h;
    if (!(l > 0 || r > 0 || t > 0 || b > 0)) return;
    if (!small) small = document.createElement('canvas');
    const N = 14, sw = Math.max(8, Math.round(w / N)), sh = Math.max(8, Math.round(h / N));
    if (small.width !== sw || small.height !== sh) { small.width = sw; small.height = sh; }
    const q = small.getContext('2d'); q.imageSmoothingEnabled = true; q.drawImage(c, x, y, w, h, 0, 0, sw, sh);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = true;
    g.beginPath(); g.rect(0, 0, c.width, c.height); g.rect(x, y, w, h); g.clip('evenodd');
    // (squeezed along the edge too, so letters and stars near it do not leave stripes)
    const soft = (sx, sy, sW, sH) => { if (sW === 1 && sH === 1) return; const n = 5; if (sH === 1) { q.drawImage(small, 0, sy, sw, 1, 0, sy, n, 1); q.drawImage(small, 0, sy, n, 1, 0, sy, sw, 1); } else { q.drawImage(small, sx, 0, 1, sh, sx, 0, 1, n); q.drawImage(small, sx, 0, 1, n, sx, 0, 1, sh); } };
    if (t > 0) soft(0, 0, sw, 1); if (b > 0) soft(0, sh - 1, sw, 1); if (l > 0) soft(0, 0, 1, sh); if (r > 0) soft(sw - 1, 0, 1, sh);
    // each side is the picture's own outermost line, drawn out softly to the edge of the screen (a mirror would show its words backwards)
    const xs = [[0, x, 0, 1], [x, w, 0, sw], [x + w, r, sw - 1, 1]], ys = [[0, y, 0, 1], [y, h, 0, sh], [y + h, b, sh - 1, 1]];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      if (i === 1 && j === 1) continue;
      const [dx, dw, sx, sW] = xs[i], [dy, dh, sy, sH] = ys[j]; if (dw > 0 && dh > 0) image(small, sx, sy, sW, sH, dx, dy, dw, dh);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    // a wide gap fades to the line's one plain colour, so nothing in it leaves a long streak
    const far = Math.round(90 * res0());
    if (b > far || t > far) {
      if (!fade1) { fade1 = document.createElement('canvas'); fade1.width = 1; fade1.height = 4; }
      const f = fade1.getContext('2d'); f.clearRect(0, 0, 1, 4); f.imageSmoothingEnabled = true;
      const sy = b > far ? sh - 1 : 0; q.drawImage(small, 0, sy, sw, 1, 0, sy, 2, 1); q.drawImage(small, 0, sy, 2, 1, 0, sy, 1, 1); f.drawImage(small, 0, sy, 1, 1, 0, 1, 1, 3); f.globalCompositeOperation = 'source-over';
      if (b > far) image(fade1, 0, 0, 1, 2, 0, y + h, c.width, far * 1.2); if (b > far * 1.2) image(fade1, 0, 2, 1, 1, 0, y + h + far * 1.2 - 1, c.width, b - far * 1.2 + 1);
    }
    g.restore();
  }
  // a dark game's edges get a soft glow of its own colour, so on a phone they never look like black bars. [r,g,b, only in its menus]
  const GLOW = { 'banner-war': [52, 34, 18, 1], lightline: [6, 34, 58], underkeep: [48, 28, 26], bilgeblade: [18, 34, 58], inkknight: [54, 38, 22, 1], galaxyships: [20, 12, 40], moonblade: [52, 16, 24], dyeland: [18, 26, 20] };
  function glow() {
    const c = GLOW[S.def.id]; if (!c || (c[3] && inMatch())) return;
    const g = S.g, W = S.canvas.width, H = S.canvas.height, x = S.ox, y = S.oy, x2 = Math.round(x + S.view.w * S.scale), y2 = Math.round(y + S.view.h * S.scale), n = Math.round(44 * res0()), rgb = c[0] + ',' + c[1] + ',' + c[2];
    const paint = (k, a, b, w, h) => { if (w <= 0 || h <= 0) return; k.addColorStop(0, 'rgba(' + rgb + ',0)'); k.addColorStop(1, 'rgba(' + rgb + ',1)'); g.fillStyle = k; g.fillRect(a, b, w, h); };
    const keep = S.bleed; S.bleed = null; // (these are already real screen pixels)
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'lighter';
    paint(g.createLinearGradient(0, y, 0, y - n), x, 0, x2 - x, y); paint(g.createLinearGradient(0, y2, 0, y2 + n), x, y2, x2 - x, H - y2);
    paint(g.createLinearGradient(x, 0, x - n, 0), 0, y, x, y2 - y); paint(g.createLinearGradient(x2, 0, x2 + n, 0), x2, y, W - x2, y2 - y);
    for (const [cx, cy, a, b, w, h] of [[x, y, 0, 0, x, y], [x2, y, x2, 0, W - x2, y], [x, y2, 0, y2, x, H - y2], [x2, y2, x2, y2, W - x2, H - y2]]) paint(g.createRadialGradient(cx, cy, 0, cx, cy, n), a, b, w, h);
    g.restore(); S.bleed = keep;
  }
  let fade1 = null; const res0 = () => S.scale * S.view.w / Math.max(1, S.box ? S.box.w : S.view.w);

  function fit() {
    KP.input.forget();
    if (!S.def) return;
    let W = S.def.width, H = S.def.height, aw = window.innerWidth, ah = window.innerHeight - (KP.padHints ? KP.padHints.height : 0); // (K6-G: the controller hints have a place of their own)
    // (K11-M) on a phone the touch controls keep room of their own: sideways a column each side (rv.l / rv.r px, past the notch),
    // and a game that draws tall (inst.tallNow) gets a picture rv.tallW wide and as tall as fits, while it plays upright
    const rv = KP.touch && KP.touch.reserve ? KP.touch.reserve(S.def, tallWanted(), tallRows()) : null;
    if (rv) { aw = Math.max(80, aw - (rv.x || 0)); ah = Math.max(80, ah - (rv.y || 0)); if (rv.tallW) { W = rv.tallW; H = Math.max(6, Math.round((rv.tallW * ah) / aw / 6) * 6); } }
    const full = !!(KP.touch && KP.touch.full && KP.touch.full()); // (K11-W: a phone: the canvas is the whole screen)
    stage.style.paddingLeft = (rv && rv.l || 0) + 'px'; stage.style.paddingRight = (rv && rv.r || 0) + 'px'; // (K11-L: the picture sits between the columns)
    S.tallOn = !!(rv && rv.tallW); S.view = { w: W, h: H };
    if (KP.input.size) KP.input.size(W, H);
    const s = Math.min(aw / W, ah / H);
    const cw = Math.max(1, Math.floor(W * s)), ch = Math.max(1, Math.floor(H * s));
    const q = KP.settings.data().video.quality;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const res = q === 'low' ? 0.6 : q === 'medium' ? Math.min(dpr, 1.25) : dpr;
    const iw = window.innerWidth, ih = window.innerHeight;
    if (full) { // the box: between the columns and in the middle sideways, under the notch upright
      const I = KP.touch.insets(), tall = KP.touch.isTall && KP.touch.isTall();
      stage.style.paddingLeft = stage.style.paddingRight = '0px';
      S.box = { x: Math.round(tall ? (iw - cw) / 2 : (rv && rv.l || 0) + (aw - cw) / 2), y: Math.round(tall ? I.t : Math.max(0, (ah - ch) / 2)), w: cw, h: ch };
      S.scale = Math.round(cw * res) / W; S.ox = Math.round(S.box.x * res); S.oy = Math.round(S.box.y * res);
      const u = cw / W; S.bleed = { l: S.box.x / u, t: S.box.y / u, r: Math.max(0, iw - S.box.x - cw) / u, b: Math.max(0, ih - S.box.y - ch) / u };
    } else { S.box = S.bleed = null; S.ox = S.oy = 0; }
    stage.classList.toggle('full', full);
    const pw = full ? iw : cw, ph = full ? ih : ch;
    S.canvas.style.width = pw + 'px';
    S.canvas.style.height = ph + 'px';
    S.canvas.width = Math.max(1, Math.round(pw * res));
    S.canvas.height = Math.max(1, Math.round(ph * res));
    if (!full) S.scale = S.canvas.width / W;
    S.canvas.style.imageRendering = S.def.pixelated || q === 'low' ? 'pixelated' : 'auto';
    if (S.layer3d) { // the 3D layer (if the game asked for one) sits under the game canvas, same size
      S.layer3d.style.width = pw + 'px'; S.layer3d.style.height = ph + 'px';
      S.layer3d.width = Math.max(1, Math.round(pw * res)); S.layer3d.height = Math.max(1, Math.round(ph * res));
    }
    if (S.inst && S.inst.onResize) safe('onResize');
    { const sub = document.getElementById('subtitles'); // (K11-M: upright on a phone the captions sit on the picture, not on the controls under it)
      if (sub) { if (KP.touch && KP.touch.isTall && KP.touch.isTall()) { const r = S.canvas.getBoundingClientRect(); sub.style.bottom = Math.max(0, Math.round(window.innerHeight - r.bottom + 8)) + 'px'; } else sub.style.bottom = typeof S.def.subtitleBottom === 'string' ? S.def.subtitleBottom : ''; } }
    KP.emit('game:fit', S.view);
  }
  // (K11-N) a game may say how wide to draw tall (a number, its picture's width), or just true for its usual width
  function tallWanted() { try { const v = S.inst && typeof S.inst.tallNow === 'function' && S.inst.tallNow(); return v ? (typeof v === 'number' ? v : true) : false; } catch (e) { return false; } }

  // (K11-R) how many rows of shortcut buttons a tall game needs room for on this screen (inst.tallRows; nothing said: all of them)
  function tallRows() { try { const n = S.inst && typeof S.inst.tallRows === 'function' ? S.inst.tallRows() : null; return Number.isFinite(n) ? Math.max(-4, n) : null; /* (K11-T: -1 is no controls at all, only the two corner buttons; K11-U: -4 is one wide button under those) */ } catch (e) { return null; } }

  function safe(fn, a, b) {
    if (!S.inst || typeof S.inst[fn] !== 'function') return;
    try { S.inst[fn](a, b); } catch (e) { crash(e); }
  }

  const NO_BLEED = Object.freeze({ l: 0, t: 0, r: 0, b: 0 });
  function makeCtx(def) {
    return {
      id: def.id,
      def,
      canvas: S.canvas,
      get g() { return S.g; },
      get width() { return S.view ? S.view.w : def.width; }, // (K11-M: can change while a game draws tall)
      get height() { return S.view ? S.view.h : def.height; },
      get bleed() { return S.bleed || NO_BLEED; }, // (K11-W: how much further the screen goes past the picture, each side, in game units)
      get quality() { return KP.settings.data().video.quality; },
      get reduceMotion() { return KP.settings.data().video.reduceMotion; },
      palette: () => KP.palette(),
      input: KP.input,
      audio: {
        play: (name, o) => KP.audio.play(name, Object.assign({}, o, { gameId: def.id })),
        tone: KP.audio.tone,
        noise: KP.audio.noise,
        music: KP.audio.music,
      },
      say: (text, o) => KP.subtitles.show(text, Object.assign({}, o, { gameId: def.id })),
      save: KP.store.game(def.id),
      stats: () => Object.assign({}, KP.store.gameStats(def.id)),
      end: (result) => end(result),
      // for games with their own end card: count a win or a loss without the hub's end box. Call it once for each level or battle.
      result: (result) => { recordResult(def, result); },
      // achievements: unlock one, or count toward one (progress keeps the best value, addProgress adds)
      achieve: (id) => KP.achievements.unlock(def.id, id),
      progress: (id, value) => KP.achievements.progress(def.id, id, value, false),
      addProgress: (id, n) => KP.achievements.progress(def.id, id, n == null ? 1 : n, true),
      pause: () => pause(),
      // A 3D game (K3-A) asks for a WebGL canvas under the normal one: the 3D world is drawn there, the HUD on
      // ctx.g above it (clear ctx.g each frame). The hub keeps it sized with the game canvas and removes it on exit.
      layer3d: () => {
        if (!S.layer3d) { S.layer3d = h('canvas', { class: 'game-canvas-3d' }); stage.prepend(S.layer3d); fit(); }
        return S.layer3d;
      },
    };
  }

  // Load extra script files once (e.g. a 3D game's engine) only when a game needs them. Resolves when all are in.
  const loaded = {};
  KP.loadScripts = function (srcs) {
    return Promise.all(srcs.map((src) => loaded[src] || (loaded[src] = new Promise((ok, no) => {
      const el = document.createElement('script');
      el.src = src; el.async = false;
      el.onload = () => ok(); el.onerror = () => { delete loaded[src]; no(new Error('could not load ' + src)); };
      document.head.append(el);
    }))));
  };

  function start(id) {
    const def = registry.byId[id];
    if (!def) return;
    if (S.def) close();
    S.def = def;
    S.paused = false;
    S.ended = false;
    S.sessionMs = 0;
    titleEl.textContent = def.name;
    hud.classList.toggle('tiny', def.smallHud === true); // (K5-Z)
    titleEl.hidden = def.hideHostTitle === true; // games with their own top bar can hide it
    // games with a bottom HUD can lift subtitles above it, e.g. subtitleBottom: '19%'
    document.getElementById('subtitles').style.bottom = typeof def.subtitleBottom === 'string' ? def.subtitleBottom : '';
    pauseBtn.hidden = false; showHelp();
    pauseBox.hidden = true;
    endBox.hidden = true; showBtn.hidden = true;
    document.getElementById('app').hidden = true;
    screen.hidden = false;
    S.view = null; S.wantTall = false; S.tallOn = false;
    KP.emit('game:start', def);
    fit();
    KP.input.attach(S.canvas, def.width, def.height, def.id, def.actions);
    if (S.view) KP.input.size(S.view.w, S.view.h);
    S.ctx = makeCtx(def);

    const st = KP.store.gameStats(def.id);
    st.plays++;
    KP.store.data.stats.gamesPlayed++;
    KP.store.saveSoon();

    try {
      S.inst = def.create(S.ctx) || {};
    } catch (e) {
      crash(e);
      return;
    }
    S.removeSub = KP.loop.add({
      update(dt) {
        if (S.paused || S.ended || !S.inst) return;
        S.sessionMs += dt * 1000;
        if (S.inst.update) S.inst.update(dt);
      },
      render(alpha, dt) {
        if (!S.inst || !S.inst.render) return;
        if (KP.touch && KP.touch.reserve && (tallWanted() !== S.wantTall || (S.tallOn && inMatch() !== S.tallMatch))) { S.wantTall = tallWanted(); S.tallMatch = inMatch(); fit(); } // (K11-O: the controls' space is bigger in a match, so a tall picture is fitted again when one starts or ends) // (K11-M: a game drawing tall only while it plays)
        S.g.setTransform(S.scale, 0, 0, S.scale, S.ox || 0, S.oy || 0);
        S.g.imageSmoothingEnabled = !S.def.pixelated;
        S.painted = false;
        S.inst.render(alpha, dt);
        if (S.bleed && !S.painted && !S.layer3d) S.carryOn(); // (K11-W: a game that drew no backdrop of its own)
        if (S.bleed && !S.layer3d) glow();
      },
      onError: crash,
    });
    KP.input.setActive(true);
    S.canvas.focus();
    // The first time you play a game, its How to play opens first (the game waits until you close it).
    const seen = KP.store.game(def.id);
    if (def.howTo && !seen.get('_howToSeen')) {
      seen.set('_howToSeen', true);
      S.paused = true;
      KP.showHowTo(def, () => { if (S.def === def && S.paused && pauseBox.hidden) { S.paused = false; S.canvas.focus(); } }, 'Let’s play!');
    }
  }

  function recordTime() {
    if (!S.def) return;
    const st = KP.store.gameStats(S.def.id);
    st.playTimeMs += S.sessionMs;
    KP.store.data.stats.playTimeMs += S.sessionMs;
    S.sessionMs = 0;
    KP.store.saveSoon();
  }

  function pause() {
    if (!S.def || S.paused || S.ended) return;
    if (KP.touch) KP.touch.cancel();
    S.paused = true;
    KP.input.setActive(false);
    safe('onPause');
    showPause();
  }

  // (K5-O) How to Play, from anywhere in a game: it waits, and goes on when you close it
  function help() {
    const def = S.def;
    if (!def || !def.howTo || S.ended || KP.ui.modalOpen()) return;
    if (S.paused) { KP.showHowTo(def, () => { if (S.paused && S.def === def) showPause(); }); return; }
    if (KP.touch) KP.touch.cancel();
    S.paused = true;
    KP.input.setActive(false);
    safe('onPause');
    KP.showHowTo(def, () => { if (S.def === def && S.paused && pauseBox.hidden) resume(); });
  }
  function showHelp() {
    const on = !!(S.def && S.def.howTo && !S.ended && S.inst && typeof S.inst.inMatch === 'function' && !inMatch());
    helpBtn.hidden = !on;
    document.body.classList.toggle('has-help', on);
  }

  function resume() {
    if (!S.def || !S.paused) return;
    S.paused = false;
    pauseBox.hidden = true;
    KP.input.setActive(true);
    safe('onResume');
    S.canvas.focus();
  }

  function subtitleToggle() {
    const id = S.def.id;
    const b = h('button', { class: 'btn' });
    const label = () => { b.textContent = 'Subtitles in this game: ' + (KP.subtitles.enabledFor(id) ? 'On' : 'Off'); };
    b.onclick = () => { KP.subtitles.setForGame(id, !KP.subtitles.enabledFor(id)); label(); };
    label();
    return b;
  }

  // (K7-V) a game can add its own buttons to the Pause menu: pauseItems() -> [{ label, fn }]. A press resumes, then runs fn.
  function pauseItems() {
    let a = null; try { a = S.inst && typeof S.inst.pauseItems === 'function' ? S.inst.pauseItems() : null; } catch (e) { a = null; }
    return (Array.isArray(a) ? a : []).filter((q) => q && typeof q.label === 'string' && typeof q.fn === 'function').slice(0, 3)
      .map((q) => h('button', { class: 'btn', onclick: () => { resume(); try { q.fn(); } catch (e) { crash(e); } } }, q.label));
  }

  function showPause() {
    pauseBox.replaceChildren(h('div', { class: 'overlay-box panel' },
      h('h2', {}, 'Paused'),
      h('p', { class: 'dim' }, S.def.name),
      h('button', { class: 'btn primary', onclick: resume }, '▶ Resume'),
      h('button', { class: 'btn', onclick: restart }, '↻ Restart'),
      S.def.howTo ? h('button', { class: 'btn', onclick: () => help() }, h('span', { class: 'pad-key y' }), '? How to play') : null,
      subtitleToggle(),
      ...pauseItems(),
      KP.store.dev ? h('button', { class: 'btn dev-btn', onclick: openDev }, '🛠 Dev tools') : null,
      KP.touch && KP.touch.active() ? h('button', { class: 'btn', onclick: () => KP.touch.edit() }, '📱 Touch controls') : null, // (K11-E)
      h('button', { class: 'btn', onclick: () => openSettings('controls') }, 'Controls'),
      h('button', { class: 'btn', onclick: () => openSettings('video') }, 'Settings'),
      inMatch() ? h('button', { class: 'btn', onclick: askQuit }, '⟵ Back to ' + S.def.name + ' menu') : null,
      h('button', { class: 'btn danger', onclick: askExit }, '⌂ Exit to Hub'),
      h('p', { class: 'dim small' }, KP.touch && KP.touch.active() ? 'The ❚❚ button pauses. ⋯ has every action.' : 'Esc always pauses and resumes.')));
    pauseBox.hidden = false;
  }

  /* ---------- Dev Mode tools (K3-L) ---------- */
  // Shared: game speed. Each game adds its own tools with inst.dev() -> [{ label, info, fn }] (fn returns a message).
  // (K11-A) keep: true = the box stays open and shows the message in it, so the tool can be pressed again; changing the speed keeps it open too.
  const SPEEDS = [0.25, 0.5, 1, 2, 4];
  function devTools() {
    let list = [];
    try { list = S.inst && typeof S.inst.dev === 'function' ? S.inst.dev() || [] : []; } catch (e) { console.error('[KP] dev tools failed', e); }
    return list.filter((x) => x && typeof x.label === 'string' && typeof x.fn === 'function');
  }
  function openDev() {
    if (!KP.store.dev || !S.def) return;
    const speedRow = () => h('div', { class: 'dev-speed' }, h('span', {}, 'Game speed'), SPEEDS.map((v) => h('button', {
      class: 'seg-btn', 'aria-checked': String(KP.loop.timeScale === v), role: 'radio',
      onclick: (e) => { KP.loop.timeScale = v; for (const q of e.currentTarget.parentNode.querySelectorAll('button')) q.setAttribute('aria-checked', String(q === e.currentTarget)); told.textContent = 'Game speed ' + v + '×'; } }, v + '×')));
    const tools = devTools(), told = h('p', { class: 'dev-told', role: 'status' }, '');
    const body = h('div', { class: 'dev-tools' },
      h('p', { class: 'dim' }, 'Dev Mode: you are on the Dev save, so nothing here touches your real progress.'),
      told, speedRow(),
      tools.length ? tools.map((x) => h('button', { class: 'btn', title: x.info || '', onclick: () => {
        let out = '';
        try { out = x.fn() || 'Done'; } catch (e) { console.error(e); out = 'That tool failed: ' + e.message; }
        if (x.keep) { told.textContent = x.label + ': ' + out; return; }
        box.close(); KP.ui.toast(out, 'good'); resume();
      } }, x.label, x.info ? h('small', { class: 'dim' }, ' — ' + x.info) : null))
        : h('p', { class: 'dim' }, S.def.name + ' has no tools of its own on this screen. Start a match to see more.'));
    const box = KP.ui.modal({ title: '🛠 Dev tools — ' + S.def.name, body, onClose: () => { if (S.paused) showPause(); } });
  }
  KP.dev = { get on() { return !!KP.store.dev; }, tools: () => devTools(), SPEEDS };

  function openSettings(section) {
    KP.ui.modal({
      title: section === 'controls' ? 'Controls — ' + S.def.name : 'Settings',
      body: KP.settingsUI.build({ inGame: true, section, game: S.def.id, scope: section === 'controls' ? S.def.id : undefined }),
      wide: true,
      onClose: () => { KP.input.cancelCapture(); fit(); if (S.paused) showPause(); },
    });
  }

  // The one place a result goes into the save: wins, losses, the best score, and the hub's achievements
  function recordResult(def, result) {
    result = KP.isObj(result) ? result : {};
    const st = KP.store.gameStats(def.id);
    const outcome = ['win', 'lose', 'draw'].includes(result.outcome) ? result.outcome : 'done';
    if (outcome === 'win') st.wins++;
    if (outcome === 'lose') st.losses++;
    let newBest = false;
    if (Number.isFinite(result.score)) {
      const higherIsBetter = def.lowerScoreIsBetter !== true;
      if (st.best === null || (higherIsBetter ? result.score > st.best : result.score < st.best)) { st.best = result.score; newBest = true; }
    }
    KP.store.saveSoon();
    KP.achievements.checkHub();
    return { st, outcome, newBest };
  }

  function end(result) {
    if (!S.def || S.ended) return;
    result = KP.isObj(result) ? result : {};
    S.ended = true;
    pauseBtn.hidden = true;
    KP.input.setActive(false);
    recordTime();
    const { st, outcome, newBest } = recordResult(S.def, result);
    if (outcome === 'win') KP.audio.play('win', { gameId: S.def.id });
    if (outcome === 'lose') KP.audio.play('lose', { gameId: S.def.id });

    const titles = { win: 'Victory!', lose: 'Defeat', draw: 'Draw', done: 'Finished' };
    endBox.replaceChildren(h('div', { class: 'overlay-box panel' },
      h('h2', { class: 'end-' + outcome }, typeof result.title === 'string' ? result.title : titles[outcome]),
      result.message ? h('p', {}, String(result.message)) : null,
      Number.isFinite(result.score) ? h('p', { class: 'big' }, 'Score: ' + result.score + (newBest ? '  ★ New best!' : '')) : null,
      st.best !== null ? h('p', { class: 'dim' }, 'Best: ' + st.best) : null,
      h('button', { class: 'btn primary', onclick: restart }, '↻ Play again'),
      inMatch() ? h('button', { class: 'btn', onclick: goBack }, '⟵ Back to ' + S.def.name + ' menu') : null,
      h('button', { class: 'btn', onclick: quit }, '⌂ Exit to Hub'),
      h('button', { class: 'btn', onclick: () => showEnd(false), title: 'Hide this box to see the game behind it' }, '◌ Hide this box')));
    endBox.hidden = false;
  }
  function showEnd(on) { if (!S.ended) return; endBox.hidden = !on; showBtn.hidden = !!on; }

  function close() {
    if (!S.def) return;
    if (KP.touch) KP.touch.cancel();
    KP.loop.timeScale = 1; // (Dev Mode speed never outlives the game)
    recordTime();
    if (S.removeSub) S.removeSub();
    S.removeSub = null;
    const inst = S.inst;
    S.inst = null;
    if (inst && inst.destroy) { try { inst.destroy(); } catch (e) { console.error('[KP] destroy failed', e); } }
    KP.input.detach();
    KP.subtitles.clear();
    if (S.layer3d) { S.layer3d.remove(); S.layer3d = null; }
    S.def = null;
    S.ctx = null;
  }

  function restart() {
    const id = S.def && S.def.id;
    if (!id) return;
    close();
    start(id);
  }

  // Quit goes back ONE menu (K2-K): from a match to the game's own menu (start screen, level map...), and from there
  // to the hub. A game says it is in a match with inst.inMatch(), and goes back to its menu with inst.back().
  function inMatch() {
    try { return !!(S.inst && typeof S.inst.back === 'function' && typeof S.inst.inMatch === 'function' && S.inst.inMatch()); } catch (e) { return false; }
  }
  function goBack() {
    if (!inMatch()) { quit(); return; }
    try { S.inst.back(); } catch (e) { crash(e); return; }
    endBox.hidden = true; showBtn.hidden = true;
    if (S.ended) { S.ended = false; pauseBtn.hidden = false; KP.input.setActive(true); }
    resume();
    if (S.canvas) S.canvas.focus();
  }
  // Settings > Gameplay > "Ask before quitting" (only when a match would be lost)
  async function askQuit() {
    const back = inMatch();
    if (KP.settings.get('gameplay.confirmQuit') && back &&
        !(await KP.ui.confirm('Leave this match?', 'You go back to the ' + S.def.name + ' menu. This match will end and its progress will be lost.', { okLabel: 'Leave', danger: true }))) return;
    goBack();
  }

  // Exit to Hub (K3-E): straight out of the game from anywhere in it (asks first when a match would be lost)
  async function askExit() {
    if (KP.settings.get('gameplay.confirmQuit') && inMatch() &&
        !(await KP.ui.confirm('Exit to the Hub?', 'This match will end and its progress will be lost.', { okLabel: 'Exit', danger: true }))) return;
    quit();
  }

  function quit() {
    close();
    S.paused = false; // (K9-Z: nothing reopens the pause menu over the hub)
    screen.hidden = true;
    pauseBox.hidden = true;
    endBox.hidden = true; showBtn.hidden = true;
    document.getElementById('app').hidden = false;
    document.getElementById('subtitles').style.bottom = '';
    KP.emit('game:exit');
  }

  function crash(e) {
    const name = S.def ? S.def.name : 'The game';
    console.error('[KP] game crashed:', e);
    quit();
    KP.audio.ui('error');
    KP.ui.alert('Something went wrong', '"' + name + '" stopped because of an error: ' + ((e && e.message) || e) +
      '. Your saves are safe. (Details are in the console: press F12.)');
  }

  function init() {
    buildDom();
    window.addEventListener('resize', fit);
    KP.on('settings', ({ settings, prev }) => { if (settings.video.quality !== prev.video.quality) fit(); });
    KP.on('hidden', () => pause());
    // Settings > Gameplay > "Pause when the window loses focus"
    window.addEventListener('blur', () => { if (KP.settings.get('gameplay.pauseOnBlur')) pause(); });
    // The FPS counter moves next to the Pause button while a game runs, so it doesn't cover game panels.
    setInterval(showHelp, 200);
    KP.on('game:start', () => document.body.classList.add('in-game'));
    KP.on('game:exit', () => document.body.classList.remove('in-game'));
    window.addEventListener('keydown', (e) => {
      if (!S.def || S.ended || KP.ui.modalOpen() || KP.input.capturing()) return;
      if (e.code === 'F1' && S.def.howTo && !KP.input.actionsFor(S.def.id).some((a) => KP.input.keysFor(a.id, S.def.id).includes('F1'))) { e.preventDefault(); if (!e.repeat) help(); return; }
      const isPause = e.code === 'Escape' || KP.input.keysFor('pause').includes(e.code);
      if (!isPause || e.repeat) return;
      e.preventDefault();
      if (S.paused) resume(); else pause();
    });
  }

  KP.host = {
    init, start, pause, resume, quit, restart, help, fit,
    get current() { return S.def; },
    get view() { return S.def ? S.view || { w: S.def.width, h: S.def.height } : null; }, // (K11-M) the picture's size now, in game units
    get tallOn() { return !!S.tallOn; },
    fit() { if (S.def) fit(); },
    touchAim(x, y, on) { try { if (S.inst && typeof S.inst.touchAim === 'function') { S.inst.touchAim(x, y, on); return true; } } catch (e) { /* */ } return false; },
    get canTouchAim() { return !!(S.inst && typeof S.inst.touchAim === 'function'); },
    get paused() { return S.paused; },
    get ended() { return S.ended; },
    get padSpots() { try { const a = S.inst && S.inst.padSpots ? S.inst.padSpots() : null; return Array.isArray(a) && a.length ? a : null; } catch (e) { return null; } }, // (K5-L)
    get padAim() { try { const a = S.inst && S.inst.padAim ? S.inst.padAim() : null; return a && [a.x, a.y, a.rx, a.ry].every(Number.isFinite) ? a : null; } catch (e) { return null; } }, // (K5-Q)
    get padFollow() { try { const p = S.inst && S.inst.padFollow ? S.inst.padFollow() : null; return p && Number.isFinite(p.x) && Number.isFinite(p.y) ? p : null; } catch (e) { return null; } },
    padCell(i) { try { const p = S.inst && S.inst.padCell ? S.inst.padCell(i) : null; return p && Number.isFinite(p.x) && Number.isFinite(p.y) ? p : null; } catch (e) { return null; } },
    padItems(b) { try { const w = S.inst && S.inst.padItems ? S.inst.padItems(b) : null; return w && Array.isArray(w.items) && w.items.length ? w : null; } catch (e) { return null; } }, // (K5-M)
    get inMatch() { return !S.inst || typeof S.inst.inMatch !== 'function' || inMatch(); }, // (K5-K: a game without menus of its own is always in one)
    // (K11-I) the actions that can't do anything this moment, so a phone can fade their buttons: inst.touchIdle() -> [ids]
    touchCancel(code) { safe('touchCancel', code); },
    touchNames() { try { const r = S.inst && typeof S.inst.touchNames === 'function' ? S.inst.touchNames() : null; return r && typeof r === 'object' ? r : null; } catch (e) { return null; } },
    touchIdle() { try { const r = S.inst && typeof S.inst.touchIdle === 'function' ? S.inst.touchIdle() : null; return Array.isArray(r) ? r : null; } catch (e) { return null; } },
  };
})(globalThis.KP);
