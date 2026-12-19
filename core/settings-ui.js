/* Settings screens: Video, Audio, Controls, Interface, Save Data. Used on the Settings tab and in the pause menu. */
(function (KP) {
  'use strict';
  const h = KP.h;

  const SECTIONS = [
    { id: 'video', label: 'Video' },
    { id: 'audio', label: 'Audio' },
    { id: 'controls', label: 'Controls' },
    { id: 'gameplay', label: 'Gameplay' },
    { id: 'interface', label: 'Interface' },
    { id: 'save', label: 'Save Data' }, // (K9-Z: in games too; a big change leaves the game first)
    { id: 'dev', label: 'Dev Mode' }, // (K5-Z: in games too)
  ];

  const THEMES = KP.THEMES; // (the list lives in core/settings.js)

  /* ---------- small controls ---------- */

  function row(label, help, ...controls) {
    return h('div', { class: 'set-row' },
      h('div', { class: 'set-label' }, h('span', { class: 'set-name' }, label), help ? h('span', { class: 'set-help' }, help) : null),
      h('div', { class: 'set-control' }, controls));
  }

  function segmented(path, options, onChange) {
    const cur = KP.settings.get(path);
    const btns = options.map((o) => h('button', {
      class: 'seg-btn', role: 'radio', 'aria-checked': String(o.value === cur), 'data-sound': 'toggle',
      onclick: () => {
        KP.settings.set(path, o.value);
        btns.forEach((b, i) => b.setAttribute('aria-checked', String(options[i].value === o.value)));
        if (onChange) onChange(o.value);
      },
    }, o.label));
    return h('div', { class: 'seg', role: 'radiogroup' }, btns);
  }

  function toggle(path, onChange) {
    const b = h('button', { class: 'toggle', role: 'switch', 'data-sound': 'toggle' });
    const draw = () => {
      const v = !!KP.settings.get(path);
      b.setAttribute('aria-checked', String(v));
      b.replaceChildren(h('span', { class: 'knob' }), h('span', { class: 'toggle-text' }, v ? 'On' : 'Off'));
    };
    b.onclick = () => { KP.settings.set(path, !KP.settings.get(path)); draw(); if (onChange) onChange(KP.settings.get(path)); };
    draw();
    return b;
  }

  function slider(path, min, max, step, label, fmt) {
    fmt = fmt || ((v) => v + '%');
    const v0 = KP.settings.get(path);
    const out = h('output', { class: 'slider-val' }, fmt(v0));
    const inp = h('input', { type: 'range', min, max, step, value: v0, 'aria-label': label });
    inp.addEventListener('input', () => { out.textContent = fmt(KP.settings.set(path, Number(inp.value))); });
    return h('div', { class: 'slider' }, inp, out);
  }

  const button = (label, onclick, kind) => h('button', { class: 'btn ' + (kind || ''), onclick }, label);

  // (K4-X) Run fn, then scroll so that el is exactly where it was on the screen. A change of UI size moves everything
  // on the page; this keeps the button you just pressed under the mouse, so you can press it again.
  function stay(el, fn) {
    const top = el.getBoundingClientRect().top;
    fn();
    let box = el.parentNode;
    while (box && box.nodeType === 1 && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentNode;
    const row = el.closest('.set-row') || el, at = () => el.getBoundingClientRect().top;
    // it moved down and an earlier push is still there: take the push back first
    let push = parseFloat(row.style.marginTop) || 0;
    if (at() > top && push > 0) { push = Math.max(0, push - (at() - top)); row.style.marginTop = push ? push + 'px' : ''; }
    const d = at() - top;
    if (box && box.nodeType === 1) box.scrollTop += d; else window.scrollBy(0, d);
    // at the very top of the page there is nothing to scroll back: push the row down by what is left
    const left = top - at();
    if (Math.abs(left) > 0.5) { push = Math.max(0, push + left); row.style.marginTop = push ? push + 'px' : ''; }
  }
  // (K4-X) UI size: named sizes to click, and - / + for steps of 5%. It was a slider, and dragging a slider that
  // resizes the page (and itself) under the mouse was fiddly.
  function uiSize() {
    const path = 'interface.uiScale', L = KP.UI_SIZE, PRE = KP.UI_SIZES;
    const out = h('output', { class: 'size-val', 'aria-live': 'polite' });
    const pre = PRE.map((p) => h('button', { class: 'seg-btn', role: 'radio', 'data-sound': 'toggle', title: p.value + '%', onclick: () => set(p.value) }, p.label));
    const minus = h('button', { class: 'btn size-step', 'aria-label': 'Smaller', title: 'A little smaller', onclick: () => set(KP.settings.get(path) - L.step) }, '\u2212');
    const plus = h('button', { class: 'btn size-step', 'aria-label': 'Bigger', title: 'A little bigger', onclick: () => set(KP.settings.get(path) + L.step) }, '+');
    const wrap = h('div', { class: 'size-pick' },
      h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'UI size' }, pre),
      h('div', { class: 'size-fine' }, minus, out, plus));
    const draw = () => {
      const v = KP.settings.get(path);
      out.textContent = v + '%';
      pre.forEach((b, i) => b.setAttribute('aria-checked', String(PRE[i].value === v)));
      minus.disabled = v <= L.min; plus.disabled = v >= L.max;
    };
    function set(v) { stay(wrap, () => { KP.settings.set(path, Math.max(L.min, Math.min(L.max, v))); draw(); }); }
    draw();
    return wrap;
  }

  /* ---------- sections ---------- */

  function video() {
    const preview = h('div', { class: 'cb-preview' });
    const drawPreview = () => {
      const p = KP.palette();
      const sw = (c, name) => h('span', { class: 'swatch' }, h('i', { style: 'background:' + c }), name);
      preview.replaceChildren(
        sw(p.good, 'Good'), sw(p.bad, 'Bad'), sw(p.warn, 'Warning'), sw(p.info, 'Info'),
        ...p.team.map((c, i) => sw(c, 'Team ' + (i + 1))));
    };
    drawPreview();
    return [
      h('h3', {}, 'Video'),
      row('FPS limit', 'How many frames a second are drawn. "Screen max" follows your monitor, and reacts fastest on a screen above 60 Hz.',
        segmented('video.fpsCap', [{ value: 30, label: '30' }, { value: 60, label: '60' }, { value: 120, label: '120' }, { value: 144, label: '144' }, { value: 0, label: 'Screen max' }])),
      row('Show FPS counter', 'Shows the frame rate in the top-left corner.', toggle('video.showFps')),
      row('Brightness', 'Makes everything lighter or darker.', slider('video.brightness', 50, 150, 5, 'Brightness'),
        button('Reset', () => { KP.settings.set('video.brightness', 100); rerender(); })),
      row('Graphics', 'Low: no menu effects and a lower game resolution (fastest). High: all effects, sharpest picture.',
        segmented('video.quality', [{ value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' }, { value: 'high', label: 'High' }])),
      row('Reduce motion', 'Stops moving backgrounds and menu animations.', toggle('video.reduceMotion')),
      row('Colorblind mode', 'Swaps the colors games use for good, bad, warnings and teams to ones that are easier to tell apart.',
        segmented('video.colorblind', [
          { value: 'off', label: 'Off' },
          { value: 'protanopia', label: 'Protanopia (red-weak)' },
          { value: 'deuteranopia', label: 'Deuteranopia (green-weak)' },
          { value: 'tritanopia', label: 'Tritanopia (blue-weak)' },
        ], drawPreview)),
      h('div', { class: 'set-row column' }, h('span', { class: 'set-help' }, 'Colors games will use:'), preview),
    ];
  }

  function audio() {
    const a = KP.settings.data().audio;
    const perGame = [];
    if (a.subtitles === 'perGame') {
      if (!KP.games.list.length) perGame.push(h('p', { class: 'set-help indent' }, 'No games yet. Each game will show up here with its own switch.'));
      for (const g of KP.games.list) {
        const b = h('button', { class: 'toggle', role: 'switch', 'data-sound': 'toggle' });
        const draw = () => {
          const on = KP.subtitles.enabledFor(g.id);
          b.setAttribute('aria-checked', String(on));
          b.replaceChildren(h('span', { class: 'knob' }), h('span', { class: 'toggle-text' }, on ? 'On' : 'Off'));
        };
        b.onclick = () => { KP.subtitles.setForGame(g.id, !KP.subtitles.enabledFor(g.id)); draw(); };
        draw();
        perGame.push(row('↳ ' + g.name, null, b));
      }
    }
    return [
      h('h3', {}, 'Audio'),
      row('Master volume', null, slider('audio.master', 0, 100, 1, 'Master volume')),
      row('Mute all sound', 'Quick way to silence everything without moving the sliders.', toggle('audio.muted')),
      row('Music', 'Menu music and game music.', slider('audio.music', 0, 100, 1, 'Music volume')),
      row('Sound effects', null, slider('audio.sfx', 0, 100, 1, 'Sound effects volume'),
        button('Test', () => KP.audio.play('coin', { caption: false }))),
      h('h3', {}, 'Subtitles'),
      row('Subtitles', 'Show what characters say as text. Pick all games, or choose game by game. You can also switch them in any game\'s pause menu.',
        segmented('audio.subtitles', [{ value: 'off', label: 'Off' }, { value: 'all', label: 'All games' }, { value: 'perGame', label: 'Choose per game' }], rerender)),
      perGame,
      row('Sound captions', 'Also show important sounds as text, like [Coin] or [Victory fanfare].', toggle('audio.soundCaptions')),
      row('Subtitle size', null, segmented('audio.subtitleSize', [{ value: 'small', label: 'Small' }, { value: 'medium', label: 'Medium' }, { value: 'large', label: 'Large' }])),
      row('Subtitle background', 'A dark box behind the text makes it easier to read.', toggle('audio.subtitleBackground')),
      row('Preview', null, button('Show a sample subtitle', () => KP.subtitles.show('This is how subtitles will look.', { speaker: 'Sample', force: true }))),
    ];
  }

  function touchControls(scope) {
    const T = KP.touch, style = T && T.styles[scope], s = KP.settings.data().touch;
    if (!T) return [];
    const pick = (field, labels, on) => h('div', { class: 'seg', role: 'radiogroup', 'data-touch': field },
      labels.map((label, i) => h('button', { class: 'seg-btn', role: 'radio', 'aria-checked': String(!!i === on),
        onclick: () => { T.setFlag(scope, field, !!i); rerender(); } }, label)));
    return [
      row('Touch controls', 'Auto shows controls on a touchscreen. Pick a game above to change its layout.',
        segmented('touch.mode', [{ value: 'auto', label: 'Auto' }, { value: 'on', label: 'Always' }, { value: 'off', label: 'Off' }])),
      ...(style ? [
        row('Touch layout', style.help, pick('alternate', style.labels, !!s.alternate[scope])),
        row('Button slides', 'Keep holding the first button or switch actions as your thumb slides. Applies to on-screen buttons in this game.',
          pick('slide', ['Hold first', 'Switch'], T.canSlide(scope))),
      ] : []),
      row('Left-handed touch', 'Mirror the stick and action buttons in all games.', toggle('touch.leftHanded')),
    ];
  }

  function controls(st) {
    const scope = st.scope && (st.scope === 'global' || KP.games.byId[st.scope]) ? st.scope : 'global';
    const sel = h('select', { class: 'select', 'aria-label': 'Controls for' },
      h('option', { value: 'global' }, 'All games (default)'),
      KP.games.list.map((g) => h('option', { value: g.id }, g.name)));
    sel.value = scope;
    sel.addEventListener('change', () => { st.scope = sel.value; rerender(); });

    const bad = KP.input.conflicts(scope);
    const rows = KP.input.actionsFor(scope).map((a) => {
      const keys = KP.input.keysFor(a.id, scope);
      const keyBtn = (slot) => {
        const b = h('button', { class: 'key-btn', title: 'Click, then press a key or mouse button' }, KP.input.codeName(keys[slot]));
        b.onclick = () => {
          b.textContent = 'Press a key…';
          b.classList.add('listening');
          KP.input.captureNext((code, reason) => {
            if (reason === 'cancel') { if (b.isConnected) { b.classList.remove('listening'); b.textContent = KP.input.codeName(keys[slot]); } return; }
            KP.input.setBinding(scope, a.id, slot, code);
            rerender();
          });
        };
        return b;
      };
      return h('div', { class: 'bind-row' + (bad.has(a.id) ? ' conflict' : '') },
        h('span', { class: 'bind-name' }, a.label, bad.has(a.id) ? h('span', { class: 'bind-warn', title: 'Another action uses the same key' }, ' ⚠ shared key') : null),
        keyBtn(0), keyBtn(1));
    });

    // (K5-N) the controller's buttons in this game
    const P = KP.PAD, def = scope === 'global' ? null : KP.games.byId[scope];
    const padRows = def ? P.slots(def).map(({ slot, label }) => {
      const now = P.layout(scope)[slot], b = h('button', { class: 'key-btn', title: 'Click, then press a controller button' }, P.btn(now));
      b.onclick = () => {
        if (P.capturing()) { P.cancelCapture(); return; }
        b.textContent = 'Press a button…'; b.classList.add('listening');
        P.captureNext((n) => {
          if (!b.isConnected) return;
          if (n < 0) { b.classList.remove('listening'); b.textContent = P.btn(now); return; }
          P.setButton(scope, slot, n); rerender();
        });
      };
      return h('div', { class: 'bind-row pad' }, h('span', { class: 'bind-name' }, label), b);
    }) : null;
    return [
      h('h3', {}, 'Controls'),
      row('Controls for', scope === 'global' ? 'These are used by every game unless a game has its own.' : 'Changes here only affect this game.', sel),
      ...touchControls(scope),
      h('div', { class: 'bind-table' },
        h('div', { class: 'bind-row head' }, h('span', {}, 'Action'), h('span', {}, 'Key 1'), h('span', {}, 'Key 2')),
        rows),
      h('p', { class: 'set-help' }, 'Click a key, then press the new key or mouse button. Esc cancels. Backspace clears it. Esc always pauses a game, whatever you set.'),
      h('div', { class: 'btn-row' }, button(scope === 'global' ? 'Reset all controls' : 'Reset this game\'s controls', async () => {
        if (await KP.ui.confirm('Reset controls?', 'Put these controls back to how they started?', { okLabel: 'Reset' })) { KP.input.resetBindings(scope); rerender(); }
      })),
      h('h3', {}, 'Mouse'),
      row('Mouse sensitivity', 'For games that turn or aim with the mouse.', slider('controls.mouseSensitivity', 25, 300, 5, 'Mouse sensitivity')),
      row('Invert mouse Y', 'Moving the mouse up looks down.', toggle('controls.invertY')),
      h('h3', {}, 'Controller'),
      row('Use a controller', 'Plug one in and press any button. In a game: left stick moves, right stick moves the cursor, ' + P.btn(0) + ' clicks, ' + P.btn(1) + ' right-clicks, the triggers are the mouse wheel, ' + P.btn(9) + ' pauses. In menus: stick or d-pad moves, ' + P.btn(0) + ' presses, ' + P.btn(1) + ' goes back, ' + P.btn(4) + ' / ' + P.btn(5) + ' change tab, ' + P.btn(3) + ' opens How to play (on a game, or when paused), right stick scrolls.', toggle('controls.padOn')),
      row('Dead zone', 'How far a stick must move before it counts. Make it bigger if the cursor drifts by itself.', slider('controls.padDead', 5, 50, 5, 'Controller dead zone')),
      row('Swap the sticks', 'The right stick moves and the left one is the cursor, in every game.', toggle('controls.padSwap')),
      row('Button hints', 'While you use a controller, a bar along the bottom shows what its buttons do right now, in the hub and in every game.', toggle('controls.padHints')),
      row('Button names', 'What to call its buttons. Auto looks at the controller you plugged in.', segmented('controls.padNames', [{ value: 'auto', label: 'Auto' }, { value: 'xbox', label: 'Xbox (A B X Y)' }, { value: 'playstation', label: 'PlayStation (✕ ○ □ △)' }], rerender)),
      h('h3', {}, 'Cursor'),
      row('Cursor mode button', 'Turns the controller into a mouse, in games and in the hub: both sticks move the cursor, ' + P.btn(0) + ' clicks, ' + P.btn(1) + ' right-clicks (or goes back), the triggers scroll. In a game, hold ' + P.btn(4) + ' to go slow or ' + P.btn(5) + ' to go fast, and the d-pad nudges it. Press it again to stop. A button you pick here does nothing else.', segmented('controls.padCursorBtn', [{ value: 'both', label: 'L3 + R3' }, { value: 'r3', label: 'R3' }, { value: 'l3', label: 'L3' }, { value: 'view', label: P.btn(8) }, { value: 'off', label: 'Off' }])),
      row('Cursor sensitivity', 'How fast the sticks move the cursor.', slider('controls.padSpeed', 40, 250, 10, 'Controller cursor sensitivity')),
      row('Cursor acceleration', 'Low: even speed. High: small pushes are slow and exact, big pushes are fast.', slider('controls.padAccel', 0, 100, 5, 'Controller cursor acceleration')),
      row('Slow down over buttons', 'Makes buttons easier to stop on with a controller (in the hub, and in games’ menus).', toggle('controls.padSticky')),
      row('Crosshair', 'How the cursor looks.', segmented('controls.cross', [{ value: 'ring', label: 'Ring' }, { value: 'cross', label: 'Cross' }, { value: 'dot', label: 'Dot' }, { value: 'target', label: 'Target' }, { value: 'arrow', label: 'Arrow' }]), h('div', { class: 'cross-preview', 'aria-label': 'Crosshair preview' })),
      row('Crosshair size', null, slider('controls.crossSize', 50, 200, 10, 'Crosshair size')),
      row('Crosshair colour', null, segmented('controls.crossColor', ['white', 'yellow', 'red', 'green', 'cyan', 'pink', 'black'].map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) })))),
      row('Crosshair outline', 'A dark edge (light, for black), so it shows on any background.', toggle('controls.crossOutline')),
      row('Use it for the mouse too', 'The system draws it, so it is as quick as your normal pointer.', segmented('controls.crossMouse', [{ value: 'off', label: 'Off' }, { value: 'game', label: 'In games' }, { value: 'all', label: 'Everywhere' }])),
      ...(def ? [
        ...(def.padStyles ? [
          h('h3', {}, 'Controller style: ' + def.name),
          h('div', { class: 'style-cards', role: 'radiogroup', 'aria-label': 'Controller style' }, P.styles(def).map((s) => h('button', {
            class: 'theme-card style-card', role: 'radio', 'aria-checked': String(s.id === P.styleOf(scope)), 'aria-pressed': String(s.id === P.styleOf(scope)), 'data-sound': 'toggle', onclick: () => { P.setStyle(scope, s.id); rerender(); },
          }, h('b', {}, s.name), h('span', {}, P.styleInfo(def, s))))),
        ] : []),
        h('h3', {}, 'Controller buttons: ' + def.name),
        h('div', { class: 'bind-table' }, h('div', { class: 'bind-row head pad' }, h('span', {}, 'What it does'), h('span', {}, 'Button')), padRows),
        h('p', { class: 'set-help' }, 'Press a button in this list, then press the controller button you want. The two swap places, so nothing gets lost. ' + P.btn(9) + ' (or Esc) cancels. Menus keep the usual buttons, and ' + P.btn(9) + ' always pauses.'),
        h('div', { class: 'btn-row' }, button('Reset this game\'s controller buttons', () => { P.resetButtons(scope); rerender(); })),
      ] : [h('p', { class: 'set-help' }, 'To change what the controller’s buttons do, pick a game in “Controls for” above.')]),
    ];
  }

  // A small picture of a theme (its colours) used on pack cards.
  const themeArt = (id) => h('span', { class: 'theme-art', 'data-theme': id },
    h('span', { class: 'theme-bar' }),
    h('span', { class: 'theme-panel' }, h('span', { class: 'theme-btn' }), h('span', { class: 'theme-btn accent' })));
  function iface() {
    const cur = KP.settings.data().interface.theme;
    const I = () => KP.settings.data().interface;
    let packCards = [], bgCards = [], cards = [];
    const mark = () => {
      packCards.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.theme === I().theme && c.dataset.bg === I().background)));
      cards.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.theme === I().theme)));
      bgCards.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.bg === I().background)));
    };
    // packs: one click sets the theme and the background together
    // (K3-W) a look you don't own shows a lock and where to get it; clicking it says so
    const lockOf = (p) => (!p ? 'Not in any pack' : p.price ? 'Shop \u00B7 ' + p.price + ' Bread' : p.loot ? 'Loot Box \u00B7 ' + KP.shop.rarity(p.id).name : p.by ? '\uD83C\uDFC6 ' + ((KP.shop.giver(p) || {}).a || {}).name : '');
    const locked = (b, why) => { b.classList.add('locked'); b.append(h('span', { class: 'lock-tag' }, '\uD83D\uDD12 ' + why)); b.onclick = () => KP.ui.toast('Locked: ' + why + '. See the Shop tab.', 'warn'); return b; };
    packCards = KP.PACKS.map((p) => {
      const b = h('button', { class: 'theme-card pack-card', 'data-theme': p.theme, 'data-bg': p.background, 'data-sound': 'toggle' },
        themeArt(p.theme),
        h('span', { class: 'theme-name' }, p.name),
        h('span', { class: 'theme-text' }, (THEMES.find((t) => t.id === p.theme) || {}).name + ' + ' + (KP.BACKGROUNDS.find((x) => x.id === p.background) || {}).name));
      if (!KP.shop.owns(p)) return locked(b, lockOf(p));
      b.onclick = () => { KP.settings.patch('interface', { theme: p.theme, background: p.background }); mark(); };
      return b;
    });
    // backgrounds on their own
    bgCards = KP.BACKGROUNDS.map((x) => {
      const b = h('button', { class: 'bg-card', 'data-bg': x.id, 'data-sound': 'toggle' },
        x.id === 'none' ? null : h('span', { class: 'bg-card-art' }, KP.bgPicture(x.id, I().theme)), // (K5-T)
        h('span', { class: 'theme-name' }, x.name), h('span', { class: 'theme-text' }, x.text));
      if (!KP.shop.bgOwned(x.id)) return locked(b, 'comes with ' + ((KP.shop.packFor('bg', x.id) || {}).name || 'a pack'));
      b.onclick = () => { KP.settings.set('interface.background', x.id); mark(); };
      return b;
    });
    cards = THEMES.map((t) => {
      const b = h('button', { class: 'theme-card', 'data-theme': t.id, 'aria-pressed': String(t.id === cur), 'data-sound': 'toggle' },
        h('span', { class: 'theme-art' },
          h('span', { class: 'theme-bar' }),
          h('span', { class: 'theme-panel' }, h('span', { class: 'theme-btn' }), h('span', { class: 'theme-btn accent' }))),
        h('span', { class: 'theme-name' }, t.name),
        h('span', { class: 'theme-text' }, t.text));
      if (!KP.shop.themeOwned(t.id)) return locked(b, 'comes with ' + ((KP.shop.packFor('theme', t.id) || {}).name || 'a pack'));
      b.onclick = () => { KP.settings.set('interface.theme', t.id); mark(); };
      return b;
    });
    mark();
    return [
      h('h3', {}, 'Interface'),
      // (its own line, under its label: beside the label it re-wrapped at bigger sizes and jumped sideways)
      h('div', { class: 'set-row column ui-size-row' },
        h('div', { class: 'set-label' }, h('span', { class: 'set-name' }, 'UI size'), h('span', { class: 'set-help' }, 'Makes menus and text bigger or smaller. Pick a size, or use \u2212 and + for small steps.')),
        h('div', { class: 'set-control' }, uiSize())),
      row('Button sounds', 'Little clicks when you press buttons.', toggle('interface.buttonSounds')),
      row('Menu music', 'Each theme has its own tune.', toggle('interface.menuMusic')),
      h('h3', {}, 'Packs'),
      h('p', { class: 'set-help' }, 'A theme and a background that go together. Or pick each one yourself below. Locked ones come from the Shop tab (Bread) or from achievements.'),
      h('div', { class: 'theme-grid' }, packCards),
      h('h3', {}, 'Menu theme'),
      h('p', { class: 'set-help' }, 'The colours, fonts and music of the menus.'),
      h('div', { class: 'theme-grid' }, cards),
      h('h3', {}, 'Menu background'),
      h('p', { class: 'set-help' }, 'The moving picture behind the menus. It takes its colours from the theme. (Off when Graphics quality is Low; still with Reduce motion.)'),
      h('div', { class: 'bg-grid' }, bgCards),
    ];
  }

  // (K9-Z) Inside a game, a change that swaps your progress leaves the game first, so the game saves what it has and
  // cannot write its old save back over the new one afterwards. playing(): the words to add to the question.
  const playing = () => (KP.host && KP.host.current ? ' This leaves ' + KP.host.current.name + ' first (it saves as it goes).' : '');
  function leaveGame() {
    if (!(KP.host && KP.host.current)) return;
    KP.host.quit();
    if (KP.ui.closeAll) KP.ui.closeAll();
  }

  function save() {
    const d = KP.store.data;
    const fileInput = h('input', { type: 'file', accept: '.json,application/json', hidden: true });
    fileInput.addEventListener('change', async () => {
      const f = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      if (!f) return;
      if (!(await KP.ui.confirm('Load this save?', 'This replaces your current progress and settings with the ones in "' + f.name + '". Your current save is kept as a backup.' + playing(), { okLabel: 'Load save' }))) return;
      const text = await f.text();
      leaveGame();
      const r = KP.store.importString(text);
      if (!r.ok) { KP.audio.ui('error'); KP.ui.alert('Could not load', r.error); return; }
      afterBigChange('Save loaded.');
    });

    return [
      h('h3', {}, 'Save Data'),
      h('div', { class: 'info-list' },
        info('Saving', KP.store.canStore ? 'On — saved on this computer' : 'OFF — this browser blocked saving, so progress is lost when you close it', KP.store.canStore ? 'good' : 'bad'),
        info('Last saved', d.savedAt ? new Date(d.savedAt).toLocaleString() : 'Not yet'),
        info('Total play time', KP.formatTime(d.stats.playTimeMs)),
        info('Games played', String(d.stats.gamesPlayed))),
      row('Back up your save', 'Download your progress and settings as a file you can keep or move to another computer.',
        button('Export save', () => {
          const blob = new Blob([KP.store.exportString()], { type: 'application/json' });
          const a = h('a', { href: URL.createObjectURL(blob), download: 'kingdom-projects-save-' + new Date().toISOString().slice(0, 10) + '.json' });
          document.body.append(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(a.href), 2000);
          KP.ui.toast('Save file downloaded.', 'good');
        })),
      row('Load a save file', 'Load a file you exported before.', button('Import save', () => fileInput.click()), fileInput),
      row('Undo last load or reset', KP.store.hasBackup() ? 'Swaps back to the save from before your last import or reset.' : 'There is nothing to undo yet.',
        h('button', { class: 'btn', disabled: !KP.store.hasBackup(), onclick: async () => {
          if (!(await KP.ui.confirm('Undo?', 'Go back to the save from before your last import or reset?' + playing(), { okLabel: 'Undo' }))) return;
          leaveGame();
          const r = KP.store.restoreBackup();
          if (!r.ok) { KP.ui.alert('Could not undo', r.error); return; }
          afterBigChange('Backup restored.');
        } }, 'Restore backup')),
      h('h3', {}, 'Danger zone'),
      row('Reset settings', 'Puts every setting back to default. Your progress is kept.',
        button('Reset settings', async () => {
          if (!(await KP.ui.confirm('Reset all settings?', 'Every setting goes back to default. Progress is kept.', { okLabel: 'Reset settings', danger: true }))) return;
          KP.settings.resetAll();
          afterBigChange('Settings reset.');
        }, 'danger')),
      eraseOneGame(),
      row('Reset all progress', 'Deletes progress, scores and stats in every game. Settings are kept.',
        button('Reset progress', async () => {
          if (!(await KP.ui.confirm('Reset all progress?', 'This deletes progress, scores and stats in every game.', { okLabel: 'Yes, reset', danger: true }))) return;
          if (!(await KP.ui.confirm('Are you really sure?', 'Last check. You can undo this once with "Restore backup".' + playing(), { okLabel: 'Reset everything', danger: true }))) return;
          leaveGame();
          KP.store.resetProgress();
          afterBigChange('Progress reset.');
        }, 'danger')),
    ];
  }

  // (K5-Z) Dev Mode has a page of its own, so it is there inside a game too
  function devMode() {
    const inGame = !!(KP.host && KP.host.current), gone = inGame ? ' Switching leaves this game: a match you are in ends.' : '';
    return [
      h('h3', {}, 'Dev Mode'),
      row('Dev Mode', KP.store.dev ? 'On: you are using the Dev save. Every game\u2019s pause menu has Dev tools (game speed, gold, unlock everything, win now…). Your real save is untouched.' + gone : 'For testing: switches to a separate Dev save and adds Dev tools to every game\u2019s pause menu. Your real progress is kept safe and comes back when you turn it off.' + gone,
        button(KP.store.dev ? 'Turn Dev Mode off' : 'Turn Dev Mode on', async () => {
          const on = !KP.store.dev;
          // (K5-Y) turning it on takes a code; turning it off does not
          if (on) { if ((await KP.ui.ask('Turn on Dev Mode?', 'Type the developer code. The hub then restarts on a separate Dev save; your real progress is saved and kept as it is.', { label: 'Developer code', okLabel: 'Turn on', check: (s) => (KP.store.devCodeOk(s) ? '' : s.trim() ? 'That is not the code. Dev Mode stays off.' : 'Type the code first.') })) == null) return; }
          else if (!(await KP.ui.confirm('Turn off Dev Mode?', 'The hub restarts on your real save, just as you left it. The Dev save is kept for next time.', { okLabel: 'Turn off' }))) return;
          if (KP.host && KP.host.current) KP.host.quit(); // (leave the game properly first, so it saves into the save it was playing on)
          if (KP.store.setDev(on)) location.reload(); else KP.ui.alert('Could not switch', 'This browser blocked saving.');
        }, KP.store.dev ? 'danger' : ''),
        KP.store.dev ? button('Clear the Dev save', async () => { if (await KP.ui.confirm('Clear the Dev save?', 'Starts the Dev save from nothing (your settings are kept). Your real save is not touched.' + playing(), { okLabel: 'Clear', danger: true })) { leaveGame(); KP.store.resetDev(); afterBigChange('Dev save cleared.'); } }) : null),
      // (K6-Z) every concept page, in one gallery (concepts/gallery.html)
      KP.store.dev ? row('Concept art', 'Every game idea drawn so far, in one gallery: the screens, units and worlds. Some are games now, some are only ideas.', button('\ud83c\udfa8 Open concept art', () => openConcepts())) : null,
    ];
  }

  // (K3-T) Erase one game's data: pick the game, then Erase (asks first; Restore backup undoes it).
  function eraseOneGame() {
    const has = (id) => !!(KP.store.data.games[id] || KP.store.data.stats.perGame[id]);
    const sel = h('select', { class: 'select', 'aria-label': 'Game to erase' },
      KP.games.list.map((g) => h('option', { value: g.id }, g.name + (has(g.id) ? '' : ' (nothing saved)'))));
    return row('Erase one game\u2019s data', 'Deletes the progress, scores and stats of just the game you pick. Every other game, your achievements and your settings are kept.',
      sel,
      button('Erase', async () => {
        const g = KP.games.byId[sel.value];
        if (!g) return;
        if (!has(g.id)) { KP.ui.toast(g.name + ' has nothing saved yet.'); return; }
        if (!(await KP.ui.confirm('Erase ' + g.name + '?', 'This deletes ' + g.name + '\u2019s progress, scores and stats. Other games are not touched. You can undo this once with "Restore backup".' + playing(), { okLabel: 'Erase ' + g.name, danger: true }))) return;
        leaveGame();
        KP.store.resetGame(g.id);
        afterBigChange(g.name + ' data erased.');
      }, 'danger'));
  }

  function info(k, v, kind) {
    return h('div', { class: 'info-item' }, h('span', { class: 'dim' }, k), h('span', { class: kind ? 'text-' + kind : '' }, v));
  }

  function afterBigChange(msg) {
    KP.settings.applyAll();
    // Empty "prev" sections make every listener treat everything as changed.
    KP.emit('settings', { settings: KP.settings.data(), prev: { video: {}, audio: {}, controls: {}, interface: {} }, changed: '*' });
    KP.ui.refresh();
    KP.ui.toast(msg, 'good');
  }

  // Settings that belong to one game. In a game you only see that game's; on the Settings tab you pick a game (or
  // press "Show all"). To give a game settings: add it here (keys live in core/settings.js, under gameplay).
  const LL_BORDER_TIME = () => (window.LL && LL.BORDER ? LL.BORDER.time : 20);
  const GAME_SETTINGS = {
    claimfield: { name: 'Claimfield', rows: () => [
      row('HUD look', 'Modern: dark panels with a build/army dock. Classic: the light bar it had before.',
        segmented('gameplay.claimfieldHud', [{ value: 'modern', label: 'Modern' }, { value: 'classic', label: 'Classic' }])),
      row('HUD size', 'How big the panels, buttons and text are in a match. Smaller shows more of the map. (The Classic look does not go above Normal.)',
        segmented('gameplay.cfHudScale', KP.CF_HUD_SIZES)),
      row('Build bar position', 'Modern look: where the build and army bar sits. (U hides the whole HUD in a match.)',
        segmented('gameplay.cfDock', [{ value: 'left', label: 'Left' }, { value: 'center', label: 'Middle' }])),
      row('Glow on buttons you can use', 'Buy and build buttons you can afford (and use) right now get a pulsing green edge, and flash when they first become ready.', toggle('gameplay.cfGlow')),
      row('Land race bar', 'Modern look: everyone\u2019s share of the map, under the timer.', toggle('gameplay.cfRace')),
      row('Enemy arrows', 'Red arrows at the screen edge pointing at enemies on your land.', toggle('gameplay.cfArrows')),
      row('Power-up timers', 'How long your power-ups have left.', toggle('gameplay.cfTimers')),
      row('Training bars', 'Little bars over Barracks and the keep while units train.', toggle('gameplay.cfTrainBars')),
      row('Gold pops', 'A little "+gold" over your working Factories and for kills.', toggle('gameplay.cfCoinPops')),
      row('Way-home line', 'A dotted white line to your nearest land while your rope is out.', toggle('gameplay.homeLine')),
      row("Show where you can't build", 'While placing, red squares mark spots you cannot build on (near other buildings, off your land).', toggle('gameplay.buildZones')),
    ] },
    puttsoccer: { name: 'Putt Soccer', rows: () => [
      row('How a round is played', 'Together: both sides aim at the same time, then every disc flies at once (vs a friend, Red aims first, then Blue, without seeing Red’s aims). Take turns: one side flies, then the other (the old way).',
        segmented('gameplay.psPlay', [{ value: 'together', label: 'Together' }, { value: 'turns', label: 'Take turns' }])),
    ] },
    catabolt: { name: 'Catabolt', rows: () => [
      row('How you fire', 'Point: the ring follows your mouse; click where the orb should land (easiest, and it can hit close to you). Pull: press, pull back and let go (the old way). Charge: hold the button to build power, aim with the mouse, let go.',
        segmented('gameplay.cbControl', [{ value: 'point', label: 'Point' }, { value: 'pull', label: 'Pull' }, { value: 'charge', label: 'Charge' }])),
      row('Turn at screen edge', 'The view also turns when your mouse touches the left or right edge (A / D and right-drag still work).', toggle('gameplay.cbEdge')),
      row('Pull direction', 'Only for Pull. Slingshot: pull the mouse right to shoot left (like pulling back a band). Direct: pull right to shoot right.',
        segmented('gameplay.cbAim', [{ value: 'slingshot', label: 'Slingshot' }, { value: 'direct', label: 'Direct' }])),
      row('Look speed', 'How fast A / D and right-drag turn the view.', slider('gameplay.cbLook', 25, 300, 5, 'Look speed')),
      row('Aim arc', 'The dotted line and ring that show where your orb will land.', toggle('gameplay.cbArc')),
      row('Screen shake', 'The view shakes a little on shots, breaks and blasts.', toggle('gameplay.cbShake')),
      row('Camera', 'Back: a little further back, so you see the whole catapult wind up and fire. Close: the old view, nearer the ground, with more of the courtyard.',
        segmented('gameplay.cbCam', [{ value: 'back', label: 'Back' }, { value: 'close', label: 'Close' }])),
    ] },
    lightline: { name: 'Lightline', rows: () => [
      row('Border', 'What the edge of the arena does, for every rider. Timed: it is safe (you turn along it) for the first ' + LL_BORDER_TIME() + ' s of each round, then it crashes you. Full: always safe. None: it always crashes you, and glows red as you head at it.',
        segmented('gameplay.llBorder', [{ value: 'timed', label: 'Timed' }, { value: 'full', label: 'Full' }, { value: 'off', label: 'None' }])),
    ] },
    brickslide: { name: 'Brickslide', rows: () => [
      row('Helpers in the levels', 'Hammer, Swap and Hourglass. Off: the levels are pure puzzles (no helper buttons or keys).', toggle('gameplay.bsHelpers')),
      row('Helpers in Endless', 'The same helpers in Endless mode.', toggle('gameplay.bsEndlessHelpers')),
    ] },
    'banner-war': { name: 'Banner War', rows: () => [
      row('Look', 'Pixel: a pixel-art font, blocky panels and icons to match the battlefield. Classic: the smooth look it had before.',
        segmented('gameplay.bannerWarLook', [{ value: 'pixel', label: 'Pixel' }, { value: 'classic', label: 'Classic' }])),
    ] },
  };
  const gameName = (id) => (GAME_SETTINGS[id] && GAME_SETTINGS[id].name) || ((KP.games && KP.games.byId && KP.games.byId[id] && KP.games.byId[id].name) || id);

  function gameplay(st) {
    const ui = KP.store.data.ui;
    // which game's settings to show: the game you are in, or (on the Settings tab) the one you picked last
    const ids = Object.keys(GAME_SETTINGS);
    const pick = st.game || (GAME_SETTINGS[ui.settingsGame] ? ui.settingsGame : ids[0]);
    const showAll = !!st.showAll;
    const groups = showAll ? ids : [pick];
    const out = [
      h('h3', {}, 'Gameplay'),
      h('p', { class: 'set-help' }, st.game
        ? 'Settings for every game, then the ones for ' + gameName(st.game) + '.'
        : 'Settings for every game, then the ones for one game at a time (pick it below).'),
      h('h3', {}, 'All games'),
      row('HUD see-through', 'Lower it to see more of the game behind the buttons and panels.', slider('gameplay.hudOpacity', 40, 100, 5, 'HUD opacity')),
      row('Minimap', 'Show the small map in the corner. Press M in a game to hide or show it.', toggle('gameplay.minimap')),
      row('Tooltips', 'Show help text when you point at a button.', toggle('gameplay.tooltips')),
      row('Start-of-game hints', 'Show a short how-to line when a game starts.', toggle('gameplay.hints')),
      row('Camera follow', 'Smooth glides after you. Snappy stays right on you.',
        segmented('gameplay.cameraFollow', [{ value: 'smooth', label: 'Smooth' }, { value: 'snappy', label: 'Snappy' }])),
      row('Pause when the window loses focus', 'Clicking another window pauses the game.', toggle('gameplay.pauseOnBlur')),
      row('Ask before quitting', '"Quit to menu" asks first, so you don\'t lose a match by accident.', toggle('gameplay.confirmQuit')),
    ];
    // the game bar: pick a game (Settings tab only) and Show all / Show less
    const bar = h('div', { class: 'seg game-pick', role: 'radiogroup' });
    if (!st.game) for (const id of ids) bar.appendChild(h('button', {
      class: 'seg-btn', role: 'radio', 'aria-checked': String(!showAll && id === pick), 'data-sound': 'toggle',
      onclick: () => { ui.settingsGame = id; KP.store.saveSoon(); st.showAll = false; rerender(); },
    }, GAME_SETTINGS[id].name));
    out.push(h('div', { class: 'set-row game-bar' },
      h('div', { class: 'set-label' }, h('span', { class: 'set-name' }, showAll ? 'Every game' : st.game ? 'This game' : 'Game'),
        h('span', { class: 'set-help' }, showAll ? 'Showing the settings of every game.' : st.game ? 'Only ' + gameName(st.game) + '\u2019s settings are shown.' : 'Pick a game to see its settings.')),
      h('div', { class: 'set-control' }, st.game ? null : bar,
        button(showAll ? 'Show less' : 'Show all settings', () => { st.showAll = !showAll; rerender(); }, 'small show-all'))));
    for (const id of groups) {
      if (!GAME_SETTINGS[id]) { out.push(h('p', { class: 'set-help' }, gameName(id) + ' has no settings of its own yet. Press \u201cShow all settings\u201d to see the other games\u2019.')); continue; }
      out.push(h('h3', {}, GAME_SETTINGS[id].name), ...GAME_SETTINGS[id].rows());
    }
    return out;
  }

  // (K6-Z) the concept art gallery, over the whole window. Close with the button or Escape
  function openConcepts(page) {
    if (!KP.store.dev || document.querySelector('.concepts-view')) return null;
    const close = () => { back.remove(); document.removeEventListener('keydown', onKey, true); window.removeEventListener('message', onMsg); if (was && was.focus) was.focus(); };
    const onMsg = (e) => { if (e.source === frame.contentWindow && e.data && e.data.kp === 'concepts-close') close(); }; // (Escape pressed inside the gallery)
    const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
    const was = document.activeElement, shut = h('button', { class: 'btn concepts-close', onclick: close, 'aria-label': 'Close concept art' }, '\u2715 Close');
    const frame = h('iframe', { class: 'concepts-frame', src: 'concepts/gallery.html' + (page ? '#' + page : ''), title: 'Concept art', allow: 'clipboard-write' });
    const back = h('div', { class: 'concepts-view', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Concept art' }, h('div', { class: 'concepts-bar' }, h('b', {}, '\ud83c\udfa8 Concept art'), h('span', {}, 'Dev Mode only'), shut), frame);
    document.body.append(back); document.addEventListener('keydown', onKey, true); window.addEventListener('message', onMsg); shut.focus();
    return { close, frame };
  }
  KP.concepts = { open: openConcepts };

  const BUILDERS = { video, audio, controls, gameplay, interface: iface, save, dev: devMode };

  /* ---------- search (K5-Z) ---------- */
  // Everything that can be found, as { el, box, section, name, text }: a row, a key, a card. box = the list it belongs in.
  const BOXES = ['bind-table', 'theme-grid', 'bg-grid', 'style-cards'];
  const clean = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const nameOf = (el) => { const n = el.querySelector('.set-name, .bind-name, .theme-name, b'); return (n || el).textContent; };
  function collect(sections, st) {
    const out = [];
    for (const s of sections) {
      let head = s.label;
      for (const el of BUILDERS[s.id](st).flat(Infinity)) {
        if (!el || !el.classList) continue;
        const c = el.classList, put = (x, box) => out.push({ el: x, box, section: s, head, name: clean(nameOf(x)), text: clean(s.label + ' ' + head + ' ' + [...x.querySelectorAll('*')].filter((n) => !n.children.length).map((n) => n.textContent).join(' ') + ' ' + x.textContent) });
        if (el.tagName === 'H3') head = el.textContent;
        else if (c.contains('game-bar')) continue;
        else if (BOXES.some((b) => c.contains(b))) { for (const x of [...el.children]) if (!x.classList.contains('head')) put(x, el); }
        else if (c.contains('set-row') || c.contains('info-list') || c.contains('btn-row')) put(el, null);
      }
    }
    return out;
  }
  // The ones that have every word of q: 2 = in its name, 1 = in its help text, its choices or its heading.
  // (the same state, with every game's settings shown; what a row changes is kept)
  const searching = (st) => Object.create(st, { showAll: { value: true }, scope: { get: () => st.scope, set: (v) => { st.scope = v; } } });
  const score = (x, q) => { const w = clean(q).split(' ').filter(Boolean); return !w.length ? 0 : w.every((p) => x.name.includes(p)) ? 2 : w.every((p) => x.text.includes(p)) ? 1 : 0; };
  function found(list, q) {
    const hits = list.map((x) => ({ x, n: score(x, q) })).filter((r) => r.n), groups = [];
    for (const r of hits) { let g = groups.find((y) => y.section === r.x.section); if (!g) groups.push(g = { section: r.x.section, best: 0, rows: [] }); g.best = Math.max(g.best, r.n); g.rows.push(r); }
    groups.sort((p, q2) => q2.best - p.best);
    for (const g of groups) g.rows.sort((p, q2) => q2.n - p.n);
    return { count: hits.length, groups };
  }

  /* ---------- panel ---------- */

  let rerender = () => {};

  function build(opts) {
    opts = opts || {};
    const sections = SECTIONS.filter((s) => !(opts.inGame && s.menuOnly));
    const st = {
      section: opts.section || KP.store.data.ui.lastSettings,
      scope: opts.scope || (opts.inGame && opts.game) || 'global', // (K5-U: the game you are playing)
      game: opts.game || null, showAll: false, // (Gameplay: the game you are in, and whether to show every game's settings)
    };
    if (!sections.some((s) => s.id === st.section)) st.section = 'video';

    const nav = h('div', { class: 'settings-nav', role: 'tablist' });
    const panel = h('div', { class: 'settings-panel' });
    // (K5-Z) the search bar: finds settings on every page at once
    let things = null;
    const field = h('input', { type: 'search', class: 'ask-field set-search', placeholder: 'Search settings', 'aria-label': 'Search settings', autocomplete: 'off', spellcheck: 'false', maxlength: '60' });
    const clear = h('button', { class: 'icon-btn', hidden: true, title: 'Clear the search', 'aria-label': 'Clear the search', onclick: () => { field.value = ''; typed(); field.focus(); } }, '✕');
    const typed = () => { const q = !!clean(field.value); clear.hidden = !field.value; if (!q) { if (things) { things = null; render(); } return; } if (!things) things = collect(sections, searching(st)); results(); };
    field.addEventListener('input', typed);
    field.addEventListener('keydown', (e) => { if (KP.input.capturing()) return; if (e.key === 'Escape' && field.value) { field.value = ''; typed(); e.preventDefault(); e.stopPropagation(); } else if (e.key !== 'Escape') e.stopPropagation(); });
    const wrap = h('div', { class: 'settings' }, h('div', { class: 'set-find' }, field, clear), nav, panel);

    function results() {
      const r = found(things, field.value), out = [h('p', { class: 'set-help set-found', role: 'status' }, r.count ? r.count + (r.count === 1 ? ' setting' : ' settings') + ' found.' : 'Nothing found for “' + field.value.trim() + '”. Try another word.')];
      for (const g of r.groups) {
        out.push(h('h3', {}, g.section.label));
        let box = null, from = null, head = '';
        for (const { x } of g.rows) {
          if (x.head !== head) { head = x.head; from = null; if (head !== g.section.label) out.push(h('p', { class: 'set-help set-where' }, head)); }
          if (!x.box) { out.push(x.el); from = null; continue; }
          if (x.box !== from) { from = x.box; box = x.box.cloneNode(false); out.push(box); }
          box.append(x.el);
        }
      }
      for (const b of nav.children) { b.classList.remove('active'); b.setAttribute('aria-selected', 'false'); }
      panel.replaceChildren(...out);
    }

    function render() {
      KP.input.cancelCapture();
      rerender = render;
      const looking = !!clean(field.value);
      const draw = () => {
      nav.replaceChildren(...sections.map((s) => h('button', {
        class: 'subtab' + (s.id === st.section ? ' active' : ''), role: 'tab', 'aria-selected': String(s.id === st.section),
        onclick: () => {
          st.section = s.id; field.value = ''; clear.hidden = true; things = null;
          if (!opts.inGame) { KP.store.data.ui.lastSettings = s.id; KP.store.saveSoon(); }
          render();
        },
      }, s.label)));
      if (looking) { things = collect(sections, searching(st)); results(); } else panel.replaceChildren(...[].concat(BUILDERS[st.section](st)).filter((x) => x != null && x !== false));
      };
      // (K4-N) a click that redraws the panel keeps your place: the page doesn't jump back up
      if (KP.ui && KP.ui.keepScroll) KP.ui.keepScroll(wrap, draw); else draw();
    }
    // Clicking inside this panel makes it the one that re-renders (menu tab vs pause-menu modal).
    wrap.addEventListener('pointerdown', () => { rerender = render; }, true);
    render();
    return wrap;
  }

  KP.settingsUI = { build, THEMES, GAME_SETTINGS, search: { collect, found, score, clean } };
})(globalThis.KP);
